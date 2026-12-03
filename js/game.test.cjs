const { test } = require('node:test');
const assert = require('node:assert/strict');
const { PoolGame, route, crossesPool, BRANDS, DINING_ROOM } = require('./game.js');

function seededRandom(seed) {
  return () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

function advance(game, seconds) {
  for (let time = 0; time < seconds; time += .05) game.update(.05);
}

function isolate(game) {
  game.players.slice(1).forEach((player) => { player.wait = 100000; });
}

function bedCorners(bed) {
  return [[-21, -32], [21, -32], [21, 32], [-21, 32]].map(([x, y]) => ({
    x: bed.x + x * Math.cos(bed.angle) - y * Math.sin(bed.angle),
    y: bed.y + x * Math.sin(bed.angle) + y * Math.cos(bed.angle)
  }));
}

function overlap(a, b) {
  for (const bed of [a, b]) {
    for (const angle of [bed.angle, bed.angle + Math.PI / 2]) {
      const projection = (item) => bedCorners(item).map((point) => point.x * Math.cos(angle) + point.y * Math.sin(angle));
      const pa = projection(a);
      const pb = projection(b);
      if (Math.max(...pa) <= Math.min(...pb) || Math.max(...pb) <= Math.min(...pa)) return false;
    }
  }
  return true;
}

test('35 randomized non-overlapping beds, six players and distinct towel brands', () => {
  const first = new PoolGame(seededRandom(1));
  const second = new PoolGame(seededRandom(2));
  assert.equal(first.beds.length, 35);
  assert.equal(first.players.length, 6);
  assert.ok(first.players.every((player) => player.x > DINING_ROOM.x + DINING_ROOM.width));
  assert.equal(new Set(BRANDS.map((brand) => brand.towel)).size, 6);
  assert.equal(BRANDS[0].towel, '#ffffff');
  assert.equal(BRANDS[0].ink, '#ef7822');
  assert.deepEqual(BRANDS.slice(1).map((brand) => brand.name), ['Fortnox', 'Visma', 'Exact', 'SnelStart', 'AFAS']);
  assert.equal(new Set(BRANDS.map((brand) => brand.logo)).size, 6);
  for (const brand of BRANDS) {
    assert.ok(require('node:fs').statSync(require('node:path').join(__dirname, '..', brand.logo)).size > 0);
  }
  assert.notDeepEqual(first.beds, second.beds);
  for (let seed = 1; seed <= 50; seed++) {
    const game = new PoolGame(seededRandom(seed));
    for (const bed of game.beds) {
      assert.equal(crossesPool(bed.approach, bed.approach), false);
      for (const other of game.beds) {
        if (bed.id === other.id) continue;
        assert.equal(overlap(bed, other), false, `Beds ${bed.id} and ${other.id} overlap for seed ${seed}`);
      }
    }
  }
});

test('all bed-to-bed paths avoid the pool', () => {
  const game = new PoolGame(seededRandom(42));
  for (const start of [...game.beds.map((bed) => bed.approach), ...game.players]) {
    for (const bed of game.beds) {
      let previous = start;
      for (const point of route(start, bed.approach)) {
        assert.equal(crossesPool(previous, point), false);
        previous = point;
      }
      assert.deepEqual(previous, bed.approach);
    }
  }
});

test('Start gates play; clicking walks without reserving; six claims unlock Breakfast', () => {
  const game = new PoolGame(seededRandom(4));
  assert.equal(game.select(0), false);
  assert.equal(game.goBreakfast(), false);
  advance(game, 20);
  assert.equal(game.available.length, 35);
  game.start();
  isolate(game);
  assert.equal(game.start(), false);
  for (let id = 0; id < 6; id++) {
    assert.equal(game.select(id), true);
    assert.equal(game.beds[id].owner, null);
    assert.ok(game.players[0].path.length > 0);
    advance(game, 20);
    assert.equal(game.beds[id].owner, 0);
    assert.equal(game.players[0].placed, id + 1);
    if (id < 5) assert.equal(game.goBreakfast(), false);
  }
  assert.equal(game.select(6), false);
  assert.equal(game.goBreakfast(), true);
  assert.equal(game.goBreakfast(), false);
  assert.equal(game.select(6), false);
  advance(game, 5);
  assert.equal(game.phase, 'breakfast');
  assert.equal(game.staff, null);
});

test('first arrival wins even if the rival is later in the player list', () => {
  const game = new PoolGame(seededRandom(5));
  game.start();
  isolate(game);
  const bed = game.beds[0];
  const human = game.players[0];
  const rival = game.players[1];
  Object.assign(human, { x: bed.approach.x - 4, y: bed.approach.y, speed: 100 });
  Object.assign(rival, { x: bed.approach.x - 1, y: bed.approach.y, speed: 100 });
  game.select(bed.id);
  rival.target = bed.id;
  rival.path = route(rival, bed.approach);
  game.update(.05);
  assert.equal(bed.owner, 1);
  assert.equal(human.placed, 0);
  assert.equal(human.target, null);
  assert.match(game.message, /Too late/);
  assert.equal(game.select(1), true);
  assert.equal(game.select(0), false);
});

test('a target claimed during the walk cancels the walk and requests another bed', () => {
  const game = new PoolGame(seededRandom(6));
  game.start();
  isolate(game);
  game.select(0);
  game.beds[0].owner = 1;
  game.players[1].placed = 1;
  game.update(.05);
  assert.equal(game.players[0].target, null);
  assert.equal(game.players[0].path.length, 0);
  assert.match(game.message, /Choose another/);
});

test('five rivals autonomously walk, claim no more than six, and leave a losing round retryable', () => {
  const game = new PoolGame(seededRandom(8));
  game.start();
  advance(game, 250);
  assert.equal(game.available.length, 5);
  assert.ok(game.players.slice(1).every((player) => player.placed === 6));
  for (const player of game.players.slice(1)) {
    assert.equal(player.dining, true);
    assert.equal(player.target, null);
    assert.equal(player.path.length, 0);
    assert.equal(player.x, DINING_ROOM.seats[player.id].x);
    assert.equal(player.y, DINING_ROOM.seats[player.id].y);
  }
  for (const bed of [...game.available]) {
    game.select(bed.id);
    advance(game, 15);
  }
  assert.equal(game.players[0].placed, 5);
  assert.equal(game.phase, 'lost');
  assert.equal(game.goBreakfast(), false);
  assert.equal(game.staff, null);
  assert.equal(game.start(), true);
  assert.equal(game.phase, 'playing');
  assert.equal(game.available.length, 35);
  assert.ok(game.players.every((player) => player.placed === 0));
  assert.ok(game.players.every((player) => !player.dining));
});

test('full deck waits for Breakfast; staff throws all 35 towels then starts a fresh round', () => {
  const game = new PoolGame(seededRandom(10));
  game.start();
  // A legal full deck: the human and four rivals have six, the last rival has five.
  game.beds.forEach((bed, id) => { bed.owner = Math.floor(id / 6); });
  game.players.forEach((player, id) => { player.placed = id === 5 ? 5 : 6; });
  game.update(.05);
  assert.equal(game.phase, 'playing');
  assert.equal(game.staff, null);
  game.goBreakfast();
  game.update(.05);
  assert.equal(game.phase, 'cleaning');
  let steps = 0;
  while (game.throws.length < 35 && steps++ < 5000) {
    game.update(.05);
    assert.equal(game.phase, 'cleaning');
  }
  assert.equal(game.throws.length, 35);
  assert.equal(game.available.length, 35);
  assert.equal(game.round, 1);
  assert.ok(game.throws.every((towel) => towel.endX >= 390 && towel.endX <= 810 && towel.endY >= 280 && towel.endY <= 500));
  advance(game, 5);
  assert.equal(game.round, 2);
  assert.equal(game.phase, 'playing');
  assert.equal(game.breakfast, false);
  assert.equal(game.staff, null);
  assert.equal(game.throws.length, 0);
  assert.ok(game.players.every((player) => player.placed === 0));
});

test('AI keeps claiming while the human is at Breakfast', () => {
  const game = new PoolGame(seededRandom(12));
  game.start();
  for (let i = 0; i < 6; i++) game.beds[i].owner = 0;
  game.players[0].placed = 6;
  game.goBreakfast();
  advance(game, 10);
  assert.ok(game.players.slice(1).some((player) => player.placed > 0));
  assert.equal(game.phase, 'breakfast');
});

test('sixth rival claim routes to a unique dining seat, never claims again, and walks during cleanup', () => {
  const game = new PoolGame(seededRandom(14));
  game.start();
  isolate(game);
  const rival = game.players[1];
  const bed = game.beds[5];
  game.beds.slice(0, 5).forEach((item) => { item.owner = 1; });
  Object.assign(rival, { placed: 5, x: bed.approach.x, y: bed.approach.y, target: bed.id, path: [] });
  game.update(.05);
  assert.equal(rival.placed, 6);
  assert.equal(rival.dining, true);
  assert.equal(rival.target, null);
  assert.deepEqual(rival.path.at(-1), DINING_ROOM.seats[1]);
  let previous = rival;
  for (const point of rival.path) {
    assert.equal(crossesPool(previous, point), false);
    previous = point;
  }
  game.phase = 'cleaning';
  game.beds.slice(6).forEach((item, index) => { item.owner = index < 6 ? 0 : 2 + Math.floor((index - 6) / 6); });
  game.staff = { x: 1120, y: 720, speed: 300, target: null, path: [], walking: false };
  advance(game, 20);
  assert.equal(rival.x, DINING_ROOM.seats[1].x);
  assert.equal(rival.y, DINING_ROOM.seats[1].y);
  assert.equal(rival.placed, 6);
  assert.equal(rival.target, null);
  assert.equal(new Set(DINING_ROOM.seats.map((seat) => `${seat.x},${seat.y}`)).size, 6);
});

test('human still needs Breakfast; diners finish walking after a loss', () => {
  const game = new PoolGame(seededRandom(16));
  game.start();
  isolate(game);
  game.players[0].placed = 6;
  game.update(.05);
  assert.equal(game.players[0].dining, false);
  game.goBreakfast();
  assert.equal(game.players[0].dining, true);
  assert.deepEqual(game.players[0].path.at(-1), DINING_ROOM.seats[0]);
  advance(game, 15);
  assert.equal(game.players[0].x, DINING_ROOM.seats[0].x);
  assert.equal(game.players[0].y, DINING_ROOM.seats[0].y);
  game.headToDiningRoom(game.players[1]);
  game.phase = 'lost';
  advance(game, 15);
  assert.equal(game.players[1].x, DINING_ROOM.seats[1].x);
  assert.equal(game.players[1].y, DINING_ROOM.seats[1].y);
  game.start();
  assert.ok(game.players.every((player) => !player.dining));
});

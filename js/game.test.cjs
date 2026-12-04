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

function fillDeck(game) {
  game.beds.forEach((bed) => { bed.owner = bed.id % 6; });
  game.players.forEach((player) => { player.placed = 6; });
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

test('36 randomized non-overlapping beds, six players and distinct towel brands', () => {
  const first = new PoolGame(seededRandom(1));
  const second = new PoolGame(seededRandom(2));
  assert.equal(first.beds.length, 36);
  assert.deepEqual(['top', 'bottom', 'left', 'right'].map((side) => first.beds.filter((bed) => bed.side === side).length), [12, 11, 6, 7]);
  assert.equal(first.players.length, 6);
  assert.ok(first.players.every((player) => player.x > DINING_ROOM.x + DINING_ROOM.width));
  assert.equal(new Set(BRANDS.map((brand) => brand.towel)).size, 6);
  assert.equal(BRANDS[0].towel, '#f6d863');
  assert.equal(BRANDS[2].towel, '#ffffff');
  assert.equal(BRANDS[0].ink, '#ef7822');
  assert.equal(BRANDS[0].color, '#e4b52d');
  assert.equal(BRANDS[2].color, '#ef7822');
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
  assert.equal(game.available.length, 36);
  game.start();
  isolate(game);
  assert.equal(game.start(), false);
  for (const [index, id] of [0, 2, 12, 14, 23, 25].entries()) {
    assert.equal(game.select(id), true);
    assert.equal(game.beds[id].owner, null);
    assert.ok(game.players[0].path.length > 0);
    advance(game, 20);
    assert.equal(game.beds[id].owner, 0);
    assert.equal(game.players[0].placed, index + 1);
    if (index < 5) assert.equal(game.goBreakfast(), false);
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
  assert.equal(game.select(0), true);
  assert.equal(game.denial, null);
  advance(game, 20);
  assert.equal(game.beds[0].owner, 1);
  assert.ok(game.denial || game.message.includes('Too late'));
});

test('a target claimed during the walk is rejected only after arrival', () => {
  const game = new PoolGame(seededRandom(6));
  game.start();
  isolate(game);
  game.select(0);
  game.beds[0].owner = 1;
  game.players[1].placed = 1;
  game.update(.05);
  assert.equal(game.players[0].target, 0);
  assert.equal(game.denial, null);
  while (game.players[0].target !== null) game.update(.05);
  assert.equal(game.players[0].target, null);
  assert.equal(game.players[0].path.length, 0);
  assert.match(game.message, /Choose another/);
  assert.ok(game.denial);
});

test('rivals obey placement rules, dine when finished, and a blocked round automatically clears and restarts', () => {
  const game = new PoolGame(seededRandom(8));
  game.start();
  advance(game, 250);
  assert.ok(game.players.every((player) => player.placed <= 6));
  for (const bed of game.beds.filter((bed) => bed.owner !== null)) {
    assert.ok(!game.beds.some((other) => other.side === bed.side && Math.abs(other.id - bed.id) === 1 && other.owner === bed.owner));
    assert.ok(game.beds.filter((other) => other.side === bed.side && other.owner === bed.owner).length <= 2);
  }
  for (const player of game.players.slice(1).filter((player) => player.placed === 6)) {
    assert.equal(player.dining, true);
    assert.equal(player.target, null);
    assert.equal(player.path.length, 0);
    assert.equal(player.x, DINING_ROOM.seats[player.id].x);
    assert.equal(player.y, DINING_ROOM.seats[player.id].y);
  }
  let attempts = 0;
  while (game.phase === 'playing' && attempts++ < 36 && game.legalBeds(game.players[0]).length) {
    const bed = game.legalBeds(game.players[0])[0];
    game.select(bed.id);
    advance(game, 15);
  }
  // A legal layout leaves Exact with five towels and no eligible bed for its sixth.
  const owners = [0, 4, 0, 3, 1, 2, 5, 3, null, 2, 1, 5, 0, 5, 0, 3, 4, 1, 2, 3, 5, 2, 1, 0, 4, 0, 2, 4, 2, 1, 4, 3, 4, 5, 1, 5];
  game.beds.forEach((bed, id) => { bed.owner = owners[id]; });
  game.players.forEach((player) => {
    player.placed = owners.filter((owner) => owner === player.id).length;
    player.target = null;
    player.path = [];
  });
  game.phase = 'playing';
  game.staff = null;
  game.throws = [];
  game.update(0);
  assert.equal(game.phase, 'cleanup-wait');
  assert.match(game.message, /No legal moves/);
  assert.equal(game.breakfast, true);
  assert.ok(game.players.every((player) => player.dining));
  assert.equal(game.players[3].placed, 5);
  assert.equal(game.available.length, 1);
  assert.equal(game.start(), false);
  game.update(9.5);
  assert.equal(game.staff, null);
  assert.equal(game.throws.length, 0);
  game.update(.5);
  assert.equal(game.phase, 'cleaning');
  let steps = 0;
  while (game.throws.length < 35 && steps++ < 5000) game.update(.05);
  assert.equal(game.throws.length, 35);
  assert.equal(game.available.length, 36);
  assert.equal(game.round, 1);
  while (game.phase === 'cleaning') game.update(.05);
  assert.equal(game.phase, 'finished');
  assert.equal(game.message, 'Everything unclaimed!');
  game.update(4.5);
  assert.equal(game.phase, 'finished');
  assert.equal(game.round, 1);
  game.update(.5);
  assert.equal(game.round, 2);
  assert.equal(game.phase, 'playing');
  assert.ok(game.players.every((player) => player.placed === 0));
  assert.ok(game.players.every((player) => !player.dining));
});

test('full deck waits for Breakfast and exactly ten seconds before collecting all 36 towels', () => {
  const game = new PoolGame(seededRandom(10));
  game.start();
  fillDeck(game);
  game.update(.05);
  assert.equal(game.phase, 'playing');
  assert.equal(game.staff, null);
  game.goBreakfast();
  game.update(0);
  assert.equal(game.phase, 'cleanup-wait');
  game.update(9.5);
  assert.equal(game.phase, 'cleanup-wait');
  assert.equal(game.staff, null);
  assert.equal(game.throws.length, 0);
  assert.equal(game.available.length, 0);
  game.update(.5);
  assert.equal(game.phase, 'cleaning');
  assert.equal(game.throws.length, 0);
  let steps = 0;
  while (game.throws.length < 36 && steps++ < 5000) {
    game.update(.05);
    assert.equal(game.phase, 'cleaning');
  }
  assert.equal(game.throws.length, 36);
  assert.equal(game.available.length, 36);
  assert.equal(game.round, 1);
  assert.ok(game.throws.every((towel) => towel.endX >= 390 && towel.endX <= 810 && towel.endY >= 280 && towel.endY <= 500));
  while (game.phase === 'cleaning') game.update(.05);
  assert.equal(game.phase, 'finished');
  assert.equal(game.message, 'Everything unclaimed!');
  assert.equal(game.finishTimer, 0);
  assert.equal(game.staff.walking, false);
  game.update(4.999);
  assert.equal(game.phase, 'finished');
  assert.equal(game.round, 1);
  assert.equal(game.select(0), false);
  assert.equal(game.goBreakfast(), false);
  game.update(.0011);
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
  for (const id of [0, 2, 12, 14, 23, 25]) game.beds[id].owner = 0;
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
  const bed = game.beds[26];
  for (const id of [1, 3, 13, 15, 24]) game.beds[id].owner = 1;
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
  game.beds.filter((item) => item.owner === null).forEach((item) => { item.owner = item.id % 6; });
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

test('neighbours on the same side are forbidden, but corners are not adjacent', () => {
  const game = new PoolGame(seededRandom(18));
  game.start();
  isolate(game);
  game.beds[11].owner = 0;
  game.players[0].placed = 1;
  assert.equal(game.select(10), true);
  assert.equal(game.denial, null);
  while (game.players[0].target !== null) game.update(.05);
  assert.match(game.message, /Adjacent/);
  assert.ok(game.denial);
  assert.equal(game.beds[10].owner, null);
  assert.equal(game.select(12), true);
  assert.equal(game.denial, null);
  assert.equal(game.claimReason(game.players[0], game.beds[9]), null);
});

test('third towel on a side is forbidden for all players; another side remains legal', () => {
  for (let playerId = 0; playerId < 6; playerId++) {
    const game = new PoolGame(seededRandom(20));
    const player = game.players[playerId];
    for (const id of [0, 2]) game.beds[id].owner = playerId;
    player.placed = 2;
    assert.match(game.claimReason(player, game.beds[4]), /Only two/);
    assert.ok(!game.legalBeds(player).some((bed) => bed.side === 'top'));
    assert.equal(game.claimReason(player, game.beds[12]), null);
  }
});

test('arrival rechecks adjacency and side limits when claims change during a walk', () => {
  for (const rule of ['adjacency', 'limit']) {
    const game = new PoolGame(seededRandom(22));
    game.start();
    isolate(game);
    const human = game.players[0];
    game.select(4);
    for (const id of rule === 'adjacency' ? [3] : [0, 2]) game.beds[id].owner = 0;
    human.placed = rule === 'adjacency' ? 1 : 2;
    Object.assign(human, { x: game.beds[4].approach.x, y: game.beds[4].approach.y, path: [] });
    game.update(.05);
    assert.equal(game.beds[4].owner, null);
    assert.equal(human.target, null);
    assert.match(game.message, rule === 'adjacency' ? /Adjacent/ : /Only two/);
    assert.ok(game.denial);
    game.update(3);
    assert.equal(game.denial, null);
  }
});

test('a bed already forbidden on selection is approached before showing the prohibition', () => {
  const game = new PoolGame(seededRandom(26));
  game.start();
  isolate(game);
  for (const id of [0, 2]) game.beds[id].owner = 0;
  game.players[0].placed = 2;
  assert.equal(game.select(4), true);
  assert.equal(game.denial, null);
  game.update(.05);
  assert.equal(game.players[0].target, 4);
  assert.equal(game.denial, null);
  while (game.players[0].target !== null) game.update(.05);
  assert.match(game.message, /Only two/);
  assert.equal(game.players[0].placed, 2);
  assert.equal(game.beds[4].owner, null);
  assert.equal(game.denial.x, game.beds[4].x);
  assert.equal(game.players[0].x, game.beds[4].approach.x);
  assert.equal(game.players[0].y, game.beds[4].approach.y);
});

test('a legal full deck is achievable with six towels per company', () => {
  const game = new PoolGame(seededRandom(24));
  for (const bed of game.beds) {
    const player = game.players[bed.id % 6];
    assert.equal(game.claimReason(player, bed), null);
    bed.owner = player.id;
    player.placed++;
  }
  assert.equal(game.available.length, 0);
  assert.ok(game.players.every((player) => player.placed === 6));
});

test('elapsed time starts with Start and stops exactly at the human dining seat', () => {
  const game = new PoolGame(seededRandom(28));
  game.update(10);
  assert.equal(game.elapsedTime, 0);
  assert.equal(game.timerRunning, false);
  game.start();
  isolate(game);
  game.update(12);
  assert.equal(game.elapsedTime, 12);
  game.players[0].placed = 6;
  game.goBreakfast();
  assert.equal(game.timerRunning, true);
  const player = game.players[0];
  const seat = DINING_ROOM.seats[0];
  player.x = seat.x + player.speed * .25;
  player.y = seat.y;
  player.path = [{ ...seat }];
  game.update(1);
  assert.equal(game.elapsedTime, 12.25);
  assert.equal(game.timerRunning, false);
  assert.equal(player.x, seat.x);
  game.update(20);
  assert.equal(game.elapsedTime, 12.25);
  game.reset(true);
  assert.equal(game.elapsedTime, 0);
  assert.equal(game.timerRunning, true);
  game.update(1);
  assert.equal(game.elapsedTime, 1);
});

test('forced breakfast in a blocked round keeps the timer running until arrival', () => {
  const game = new PoolGame(seededRandom(30));
  game.start();
  game.beginCleanup('No legal moves remain.');
  game.update(.1);
  assert.equal(game.timerRunning, true);
  assert.equal(game.elapsedTime, .1);
  advance(game, 10);
  assert.equal(game.timerRunning, false);
  const finalTime = game.elapsedTime;
  game.update(1);
  assert.equal(game.elapsedTime, finalTime);
});

test('NPC decision waits decrease cumulatively by 10% per round', () => {
  for (const round of [1, 2, 3, 10]) {
    const game = new PoolGame(() => .5);
    game.round = round;
    game.reset(true);
    const multiplier = .9 ** (round - 1);
    assert.equal(game.npcWaitMultiplier, multiplier);
    assert.equal(game.players[0].wait, 2.5);
    assert.ok(game.players.slice(1).every((player) => player.wait === 2.5 * multiplier));
    const npc = game.players[1];
    const bed = game.beds[0];
    Object.assign(npc, { target: bed.id, path: [], x: bed.approach.x, y: bed.approach.y });
    game.update(0);
    assert.equal(npc.placed, 1);
    assert.equal(npc.wait, 3 * multiplier);
    npc.target = 1;
    npc.path = route(npc, game.beds[1].approach);
    game.beds[1].owner = 2;
    game.update(0);
    assert.equal(npc.target, null);
    assert.equal(npc.wait, multiplier);
    game.phase = 'finished';
    game.finishTimer = 0;
    game.update(5);
    assert.equal(game.round, round + 1);
    assert.equal(game.npcWaitMultiplier, .9 ** round);
    assert.equal(game.players[1].wait, 2.5 * .9 ** round);
  }
});

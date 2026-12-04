/* Shared simulation, independent of rendering and browser timing. */
(() => {
  'use strict';

  const BRANDS = [
    { name: 'Bjorn Lunden', logo: 'img/logos/bjorn-lunden.svg', logoBackground: '#ffffff', color: '#e4b52d', towel: '#ffffff', ink: '#ffbb00' },
    { name: 'Fortnox', logo: 'img/logos/fortnox.svg', logoBackground: '#124734', color: '#309b7c', towel: '#309b7c', ink: '#ffffff' },
    { name: 'Visma', logo: 'img/logos/visma.svg', logoBackground: '#ffffff', color: '#ef7822', towel: '#ffffff', ink: '#664c10' },
    { name: 'Exact', logo: 'img/logos/exact.svg', logoBackground: '#ffffff', color: '#df3c43', towel: '#df3c43', ink: '#ffffff' },
    { name: 'SnelStart', logo: 'img/logos/snelstart.svg', logoBackground: '#ffffff', color: '#7c4ec4', towel: '#7c4ec4', ink: '#ffffff' },
    { name: 'AFAS', logo: 'img/logos/afas.png', logoBackground: '#ffffff', color: '#286ec6', towel: '#286ec6', ink: '#ffffff' }
  ];
  const BLOCK = { left: 315, top: 210, right: 885, bottom: 570 };
  const CORNERS = [
    { x: 305, y: 200 }, { x: 895, y: 200 },
    { x: 895, y: 580 }, { x: 305, y: 580 }
  ];
  const DINING_ROOM = {
    x: 50, y: 702, width: 260, height: 73,
    entrance: { x: 320, y: 742 },
    seats: [
      { x: 120, y: 733 }, { x: 120, y: 761 },
      { x: 193, y: 733 }, { x: 193, y: 761 },
      { x: 266, y: 733 }, { x: 266, y: 761 }
    ]
  };
  const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

  function crossesPool(a, b) {
    // Slab intersection avoids routes through the pool, including diagonal shortcuts.
    let enter = 0;
    let exit = 1;
    for (const [axis, low, high] of [['x', BLOCK.left, BLOCK.right], ['y', BLOCK.top, BLOCK.bottom]]) {
      const delta = b[axis] - a[axis];
      if (Math.abs(delta) < 0.000001) {
        if (a[axis] <= low || a[axis] >= high) return false;
      } else {
        const t1 = (low - a[axis]) / delta;
        const t2 = (high - a[axis]) / delta;
        enter = Math.max(enter, Math.min(t1, t2));
        exit = Math.min(exit, Math.max(t1, t2));
        if (enter >= exit) return false;
      }
    }
    return enter < exit;
  }

  function route(start, end) {
    const nodes = [start, ...CORNERS, end];
    const costs = nodes.map(() => Infinity);
    const previous = nodes.map(() => -1);
    const visited = new Set();
    costs[0] = 0;
    for (let step = 0; step < nodes.length; step++) {
      let current = -1;
      nodes.forEach((node, i) => {
        if (!visited.has(i) && (current === -1 || costs[i] < costs[current])) current = i;
      });
      if (current === -1 || costs[current] === Infinity) break;
      visited.add(current);
      if (current === nodes.length - 1) break;
      nodes.forEach((node, i) => {
        if (visited.has(i) || crossesPool(nodes[current], node)) return;
        const cost = costs[current] + distance(nodes[current], node);
        if (cost < costs[i]) {
          costs[i] = cost;
          previous[i] = current;
        }
      });
    }
    const path = [];
    let index = nodes.length - 1;
    if (previous[index] === -1) throw new Error('No safe route across the pool deck.');
    while (index !== 0) {
      path.unshift({ x: nodes[index].x, y: nodes[index].y });
      index = previous[index];
    }
    return path;
  }

  class PoolGame {
    constructor(random = Math.random) {
      this.random = random;
      this.round = 1;
      this.reset(false);
    }

    reset(autoStart) {
      this.phase = autoStart ? 'playing' : 'ready';
      this.breakfast = false;
      this.time = 0;
      this.elapsedTime = 0;
      this.timerRunning = autoStart;
      this.staff = null;
      this.throws = [];
      this.finishTimer = 0;
      this.cleanupDelay = 0;
      this.denial = null;
      this.npcWaitMultiplier = .9 ** (this.round - 1);
      this.beds = [];
      const jitter = (amount) => (this.random() - .5) * amount;
      const add = (x, y, angle, approach, side) => this.beds.push({
        id: this.beds.length, x, y, angle, approach, side, owner: null
      });
      for (let i = 0; i < 12; i++) {
        const x = 170 + i * 78 + jitter(20);
        const y = 125 + jitter(28);
        add(x, y, jitter(.2), { x, y: y + 58 }, 'top');
      }
      for (let i = 0; i < 11; i++) {
        const x = 170 + i * 86 + jitter(20);
        const y = 655 + jitter(28);
        add(x, y, Math.PI + jitter(.2), { x, y: y - 58 }, 'bottom');
      }
      for (let i = 0; i < 6; i++) {
        const x = 160 + jitter(24);
        const y = 255 + i * 54 + jitter(6);
        add(x, y, -Math.PI / 2 + jitter(.1), { x: x + 58, y }, 'left');
      }
      for (let i = 0; i < 7; i++) {
        const x = 1040 + jitter(24);
        const y = 230 + i * 52 + jitter(6);
        add(x, y, Math.PI / 2 + jitter(.1), { x: x - 58, y }, 'right');
      }
      this.players = BRANDS.map((brand, id) => ({
        id, brand, x: 350 + id * 90, y: 720, placed: 0,
        target: null, path: [], wait: (1 + this.random() * 3) * (id === 0 ? 1 : this.npcWaitMultiplier),
        speed: id === 0 ? 185 : 105 + this.random() * 30,
        walking: false, dining: false
      }));
      this.message = autoStart ? 'New round! Every player has six fresh towels.' : 'Ready to race? Press Start.';
    }

    get available() {
      return this.beds.filter((bed) => bed.owner === null);
    }

    claimReason(player, bed) {
      if (!bed) return 'Choose an existing lounger.';
      if (bed.owner !== null) return 'This lounger is already claimed. Choose a free one.';
      if (player.placed >= 6) return 'You have placed all six towels.';
      if (this.beds.some((other) => other.side === bed.side && Math.abs(other.id - bed.id) === 1 && other.owner === player.id)) {
        return 'Adjacent loungers on the same side cannot have towels from the same company. Choose another lounger.';
      }
      if (this.beds.filter((other) => other.side === bed.side && other.owner === player.id).length >= 2) {
        return 'Only two towels per company are allowed on each pool side. Choose a different side.';
      }
      return null;
    }

    legalBeds(player) {
      return this.available.filter((bed) => this.claimReason(player, bed) === null);
    }

    start() {
      if (this.phase === 'lost') this.reset(false);
      if (this.phase !== 'ready') return false;
      this.phase = 'playing';
      this.timerRunning = true;
      this.message = 'Choose a free lounger. You are yellow; your towel is yellow with the orange Bjorn Lunden bear logo.';
      return true;
    }

    select(id) {
      const bed = this.beds[id];
      const player = this.players[0];
      if (this.phase !== 'playing' || player.placed === 6) return false;
      if (!bed) {
        this.message = 'Choose an existing lounger.';
        return false;
      }
      this.denial = null;
      player.target = id;
      player.path = route(player, bed.approach);
      this.message = `You are walking to lounger ${id + 1}. It is only yours when you arrive!`;
      return true;
    }

    goBreakfast() {
      if (this.phase !== 'playing' || this.players[0].placed !== 6) return false;
      this.phase = 'breakfast';
      this.breakfast = true;
      this.headToDiningRoom(this.players[0]);
      this.message = 'Enjoy breakfast! The poolmaster will arrive once every lounger is claimed.';
      return true;
    }

    headToDiningRoom(player) {
      player.dining = true;
      player.target = null;
      player.path = [...route(player, DINING_ROOM.entrance), { ...DINING_ROOM.seats[player.id] }];
    }

    beginCleanup(message) {
      this.phase = 'cleanup-wait';
      this.cleanupDelay = 10;
      this.breakfast = true;
      this.players.filter((player) => !player.dining).forEach((player) => this.headToDiningRoom(player));
      this.message = `${message} The poolmaster will collect the towels in 10 seconds.`;
    }

    move(actor, dt) {
      actor.walking = actor.path.length > 0;
      let remaining = actor.speed * dt;
      while (actor.path.length && remaining > 0) {
        const next = actor.path[0];
        const length = distance(actor, next);
        if (length <= remaining) {
          actor.x = next.x;
          actor.y = next.y;
          actor.path.shift();
          remaining -= length;
        } else {
          actor.x += (next.x - actor.x) / length * remaining;
          actor.y += (next.y - actor.y) / length * remaining;
          remaining = 0;
        }
      }
    }

    update(dt) {
      if (!Number.isFinite(dt) || dt < 0) throw new Error('Invalid time step.');
      if (this.phase === 'ready') return;
      if (this.timerRunning) {
        const player = this.players[0];
        if (player.dining) {
          let previous = player;
          let remainingDistance = 0;
          for (const point of player.path) {
            remainingDistance += distance(previous, point);
            previous = point;
          }
          const arrivalTime = remainingDistance / player.speed;
          this.elapsedTime += Math.min(dt, arrivalTime);
          if (arrivalTime <= dt) this.timerRunning = false;
        } else {
          this.elapsedTime += dt;
        }
      }
      this.time += dt;
      if (this.denial && this.time >= this.denial.until) this.denial = null;
      if (this.phase === 'lost') {
        this.players.filter((player) => player.dining).forEach((player) => this.move(player, dt));
        return;
      }
      if (this.phase === 'finished') {
        this.finishTimer += dt;
        if (this.finishTimer >= 5) {
          this.round++;
          this.reset(true);
        }
        return;
      }
      if (this.phase === 'cleanup-wait') {
        this.players.filter((player) => player.dining).forEach((player) => this.move(player, dt));
        this.cleanupDelay = Math.max(0, this.cleanupDelay - dt);
        this.message = `The poolmaster will collect the towels in ${Math.ceil(this.cleanupDelay)} seconds.`;
        if (this.cleanupDelay === 0) {
          this.phase = 'cleaning';
          this.staff = { x: 1120, y: 720, speed: 300, target: null, path: [], walking: false };
          this.message = `No reserving loungers with towels! The poolmaster is collecting ${this.beds.length - this.available.length} towels.`;
        }
        return;
      }
      if (this.phase === 'cleaning') {
        this.players.filter((player) => player.dining).forEach((player) => this.move(player, dt));
        this.clean(dt);
        return;
      }
      for (const player of this.players) {
        if (player.id !== 0 && player.target !== null && this.claimReason(player, this.beds[player.target])) {
          const bed = this.beds[player.target];
          const reason = this.claimReason(player, bed);
          player.target = null;
          player.path = [];
          player.wait = (.5 + this.random()) * this.npcWaitMultiplier;
          if (player.id === 0) this.message = bed.owner !== null
            ? 'Too late! Someone else reached the lounger first. Choose another free one.' : reason;
        }
        if (player.id !== 0 && player.target === null && player.placed < 6) {
          player.wait -= dt;
          const free = this.legalBeds(player);
          if (player.wait <= 0 && free.length) {
            const bed = free[Math.floor(this.random() * free.length)];
            player.target = bed.id;
            player.path = route(player, bed.approach);
          }
        }
      }
      // Resolve arrivals by travel time, not by player order, when a frame contains a race.
      const arrivals = this.players.map((player) => {
        let point = player;
        let length = 0;
        for (const next of player.path) {
          length += distance(point, next);
          point = next;
        }
        return { player, arrival: length / player.speed };
      }).sort((a, b) => a.arrival - b.arrival);
      for (const { player } of arrivals) {
        this.move(player, dt);
        if (player.target !== null && player.path.length === 0) {
          const bed = this.beds[player.target];
          const reason = this.claimReason(player, bed);
          if (reason === null) {
            bed.owner = player.id;
            player.placed++;
            if (player.id === 0) this.message = player.placed === 6
              ? 'Six towels placed! Click the Breakfast Bistro dining room to head to breakfast.'
              : `Lounger ${bed.id + 1} is yours! Choose your next one (${player.placed}/6).`;
          } else if (player.id === 0) {
            this.denial = { x: bed.x, y: bed.y, until: this.time + 3 };
            this.message = bed.owner !== null
              ? 'Too late! Someone else reached the lounger first. Choose another free one.' : reason;
          }
          player.target = null;
          player.wait = (1.5 + this.random() * 3) * (player.id === 0 ? 1 : this.npcWaitMultiplier);
          if (player.id !== 0 && player.placed === 6) this.headToDiningRoom(player);
        }
      }
      if (this.available.length === 0 && this.players[0].target === null) {
        if (this.players[0].placed < 6) {
          this.beginCleanup('All loungers are claimed. Everyone is heading to breakfast.');
        } else if (this.breakfast) {
          this.beginCleanup('All loungers are claimed.');
        } else {
          this.message = 'All loungers are claimed and your six towels are in place. Click the Breakfast Bistro dining room!';
        }
      } else if (this.players[0].target === null && !this.players.some((player) => this.legalBeds(player).length > 0)) {
        this.beginCleanup('No legal moves remain. Everyone is heading to breakfast.');
      }
    }

    clean(dt) {
      this.throws.forEach((towel) => { towel.age += dt; });
      const occupied = this.beds.filter((bed) => bed.owner !== null);
      if (this.staff.target === null && occupied.length) {
        occupied.sort((a, b) => distance(this.staff, a.approach) - distance(this.staff, b.approach));
        this.staff.target = occupied[0].id;
        this.staff.path = route(this.staff, occupied[0].approach);
      }
      this.move(this.staff, dt);
      if (this.staff.target !== null && this.staff.path.length === 0) {
        const bed = this.beds[this.staff.target];
        this.throws.push({
          x: bed.x, y: bed.y, endX: 390 + this.random() * 420,
          endY: 280 + this.random() * 220, owner: bed.owner, age: 0
        });
        bed.owner = null;
        this.staff.target = null;
      }
      if (!this.beds.some((bed) => bed.owner !== null) && this.throws.every((towel) => towel.age >= 1)) {
        this.phase = 'finished';
        this.finishTimer = 0;
        this.staff.walking = false;
        this.message = 'No lounger reservations allowed,\n everything unclaimed!';
      }
    }
  }

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { PoolGame, route, crossesPool, BRANDS, DINING_ROOM };
  } else {
    window.PoolGame = PoolGame;
    window.PoolDiningRoom = DINING_ROOM;
  }
})();

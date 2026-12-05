// STARLIGHT SURVEY — the simulation. Pure logic, no DOM: a headless test can import this
// module and fly the ship, scan planets and reach the win and loss paths.
//
// The loop: fly the survey ship across the Helios system, hold SCAN near a planet to survey
// it (the scan beam only locks while you are slow and close), collect the resource caches a
// surveyed planet releases, mind fuel and hull, dodge asteroids and solar flares, survey all
// 8 worlds, then dock at Meridian Station to complete the mission.

import { ASTEROIDS, CACHE, FLARE, PLANETS, RANKS, SCAN, SCORE, SHIP, SPAWN, STAR, STATION, WORLD } from './config.js';

export const EVENT_SCAN = 1;
export const EVENT_PICKUP = 2;
export const EVENT_HIT = 4;
export const EVENT_FLARE_WARN = 8;
export const EVENT_FLARE = 16;
export const EVENT_DOCK = 32;
export const EVENT_WIN = 64;
export const EVENT_OVER = 128;

const TAU = Math.PI * 2;

function dist(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function angleDiff(a, b) {
  let d = a - b;
  while (d > Math.PI) d -= TAU;
  while (d < -Math.PI) d += TAU;
  return d;
}

export function rankFor(discoveries) {
  let rank = RANKS[0];
  for (const r of RANKS) if (discoveries >= r.at) rank = r;
  return rank;
}

export function createWorld(random) {
  const state = {
    time: 0,
    ship: { x: SPAWN.x, y: SPAWN.y, vx: 0, vy: 0, angle: SPAWN.angle, fuel: SHIP.fuelMax, hull: SHIP.hullMax, invuln: 0, thrusting: false },
    planets: [],
    asteroids: [],
    caches: [],
    particles: [],
    log: [],
    resources: { ore: 0, he3: 0, data: 0 },
    discoveries: 0,
    score: 0,
    pickups: 0,
    hits: 0,
    scans: 0,
    scanTarget: null,
    docked: false,
    flare: { timer: FLARE.cycle, phase: 'calm', t: 0 },
    flareWarned: false,
    won: false,
    over: false,
    overReason: '',
    shake: 0,
    toast: '',
    toastT: 0,
    nav: null,
  };

  function log(kind, text) {
    state.log.push({ time: state.time, kind, text });
    if (state.log.length > 40) state.log.shift();
  }

  function burst(x, y, color, n, speed) {
    for (let i = 0; i < n; i += 1) {
      if (state.particles.length > 320) return;
      const a = random.next() * TAU;
      const s = random.range(speed * 0.3, speed);
      state.particles.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: random.range(0.4, 0.9), max: 0.9, color, size: random.range(1.5, 3.5) });
    }
  }

  function reset() {
    state.time = 0;
    Object.assign(state.ship, { x: SPAWN.x, y: SPAWN.y, vx: 0, vy: 0, angle: SPAWN.angle, fuel: SHIP.fuelMax, hull: SHIP.hullMax, invuln: 0, thrusting: false });
    state.planets = PLANETS.map((p) => ({ ...p, scanned: false, progress: 0 }));
    state.asteroids = [];
    for (let i = 0; i < ASTEROIDS.count; i += 1) {
      // Two belts: a ring around the star, and scattered rocks elsewhere — never near spawn.
      let x; let y;
      if (i % 2 === 0) {
        const a = random.next() * TAU;
        const r = random.range(560, 980);
        x = STAR.x + Math.cos(a) * r;
        y = STAR.y + Math.sin(a) * r;
      } else {
        x = random.range(200, WORLD.width - 200);
        y = random.range(200, WORLD.height - 200);
      }
      if (dist(x, y, SPAWN.x, SPAWN.y) < 320) { x += 700; y += 500; }
      const a = random.next() * TAU;
      const s = random.range(8, ASTEROIDS.maxSpeed);
      state.asteroids.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, radius: random.range(ASTEROIDS.minRadius, ASTEROIDS.maxRadius), rot: random.next() * TAU, spin: random.range(-0.5, 0.5), seed: random.next() });
    }
    state.caches = [];
    state.particles = [];
    state.log = [];
    state.resources = { ore: 0, he3: 0, data: 0 };
    state.discoveries = 0;
    state.score = 0;
    state.pickups = 0;
    state.hits = 0;
    state.scans = 0;
    state.scanTarget = null;
    state.docked = false;
    state.flare = { timer: FLARE.cycle, phase: 'calm', t: 0 };
    state.flareWarned = false;
    state.won = false;
    state.over = false;
    state.overReason = '';
    state.shake = 0;
    state.toast = '';
    state.toastT = 0;
    state.nav = null;
    state.lastDockLog = -1000;
    log('info', 'Mission start: survey all 8 worlds, then dock at Meridian Station.');
    log('info', 'Hold E / SPACE / mouse near a planet to scan it.');
  }

  function nearestUnscanned(x, y) {
    let best = null;
    let bestD = Infinity;
    for (const p of state.planets) {
      if (p.scanned) continue;
      const d = dist(x, y, p.x, p.y) - p.radius;
      if (d < bestD) { bestD = d; best = p; }
    }
    return best;
  }

  function scanRange(planet) {
    return planet.radius + SCAN.baseRange + rankFor(state.discoveries).scanRangeBonus;
  }

  function completeScan(planet) {
    planet.scanned = true;
    planet.progress = 1;
    state.discoveries += 1;
    state.scans += 1;
    state.resources[planet.resource] += planet.yield;
    state.resources.data += planet.data;
    state.score += SCORE.scan;
    const rank = rankFor(state.discoveries);
    log('scan', `SURVEYED ${planet.name} — ${planet.type}. +${planet.yield} ${planet.resource.toUpperCase()}, +${planet.data} DATA.`);
    log('scan', planet.blurb);
    if (state.discoveries === 2 || state.discoveries === 4 || state.discoveries === 6) {
      log('rank', `Rank up: ${rank.name}. Scanner faster, range wider.`);
      state.toast = `RANK UP — ${rank.name}`;
      state.toastT = 3;
    } else {
      state.toast = `${planet.name} SURVEYED`;
      state.toastT = 2.5;
    }
    for (let i = 0; i < CACHE.perPlanet; i += 1) {
      const a = random.next() * TAU;
      const r = planet.radius + random.range(70, 150);
      state.caches.push({ x: planet.x + Math.cos(a) * r, y: planet.y + Math.sin(a) * r, vx: random.range(-8, 8), vy: random.range(-8, 8), kind: planet.resource, amount: CACHE.bonus, life: 60 });
    }
    burst(planet.x, planet.y, '#6fe3d8', 26, 120);
  }

  function damage(amount, cause) {
    if (state.ship.invuln > 0 && cause === 'asteroid') return false;
    state.ship.hull -= amount;
    state.shake = Math.max(state.shake, 10);
    if (cause === 'asteroid') {
      state.ship.invuln = 1.2;
      state.hits += 1;
    }
    if (state.ship.hull <= 0) {
      state.ship.hull = 0;
      state.over = true;
      state.overReason = cause === 'asteroid' ? 'Hull breached by an asteroid.' : cause === 'star' ? 'Lost to the star’s radiation.' : 'Life support failed — out of fuel, out of time.';
      burst(state.ship.x, state.ship.y, '#ff7b72', 60, 220);
      burst(state.ship.x, state.ship.y, '#f2c94c', 40, 160);
      log('bad', state.overReason);
    }
    return true;
  }

  function step(dt, input, attract) {
    if (state.won || state.over) {
      // Keep the scene alive behind the end screen: asteroids drift, particles fade.
      for (const a of state.asteroids) {
        a.x += a.vx * dt; a.y += a.vy * dt; a.rot += a.spin * dt;
        if (a.x < 0) a.x += WORLD.width; if (a.x > WORLD.width) a.x -= WORLD.width;
        if (a.y < 0) a.y += WORLD.height; if (a.y > WORLD.height) a.y -= WORLD.height;
      }
      updateParticles(dt);
      return 0;
    }
    state.time += dt;
    const ship = state.ship;
    let events = 0;

    // --- solar flare cycle ---
    const flare = state.flare;
    flare.timer -= dt;
    if (flare.phase === 'calm' && flare.timer <= FLARE.warn) {
      flare.phase = 'warn';
      if (!state.flareWarned) {
        state.flareWarned = true;
        events |= EVENT_FLARE_WARN;
        log('warn', 'SOLAR FLARE INCOMING — radiation zone expanding. Keep clear of the star.');
      }
    } else if (flare.phase === 'warn' && flare.timer <= 0) {
      flare.phase = 'flare';
      flare.t = FLARE.duration;
      events |= EVENT_FLARE;
      log('warn', 'Solar flare! Radiation zone is lethal — stay clear of Helios Prime.');
    } else if (flare.phase === 'flare') {
      flare.t -= dt;
      if (flare.t <= 0) {
        flare.phase = 'calm';
        flare.timer = FLARE.cycle;
        state.flareWarned = false;
        log('info', 'Flare passed. Radiation back to normal.');
      }
    }

    // --- steering ---
    ship.thrusting = false;
    if (!attract) {
      let turn = input.turn || 0;
      let thrust = input.thrust || 0;
      if (input.nav) {
        // Click-to-fly: turn toward the beacon and thrust when roughly facing it.
        const want = Math.atan2(input.nav.y - ship.y, input.nav.x - ship.x);
        const d = angleDiff(want, ship.angle);
        turn = clamp(d * 2.2, -1, 1);
        thrust = Math.abs(d) < 0.9 && dist(ship.x, ship.y, input.nav.x, input.nav.y) > 60 ? 1 : 0;
        if (dist(ship.x, ship.y, input.nav.x, input.nav.y) < 50) state.nav = null;
      }
      ship.angle += turn * SHIP.turnSpeed * dt;
      if (input.brake) {
        ship.vx *= Math.max(0, 1 - 3.2 * dt);
        ship.vy *= Math.max(0, 1 - 3.2 * dt);
      }
      if (thrust > 0 && ship.fuel > 0) {
        ship.vx += Math.cos(ship.angle) * SHIP.accel * thrust * dt;
        ship.vy += Math.sin(ship.angle) * SHIP.accel * thrust * dt;
        ship.fuel = Math.max(0, ship.fuel - SHIP.thrustFuel * thrust * dt);
        ship.thrusting = true;
        if (random.next() < 0.6) {
          state.particles.push({ x: ship.x - Math.cos(ship.angle) * 16, y: ship.y - Math.sin(ship.angle) * 16, vx: -Math.cos(ship.angle) * 90 + random.range(-20, 20), vy: -Math.sin(ship.angle) * 90 + random.range(-20, 20), life: random.range(0.25, 0.5), max: 0.5, color: random.pick(['#ffb347', '#ff7b3d', '#ffe08a']), size: random.range(1.5, 3) });
        }
      }
    } else {
      // Title-screen drift: gentle station-keeping burn, no fuel cost.
      ship.angle += 0.12 * dt;
    }

    // Drag + speed cap + move.
    const dragF = Math.max(0, 1 - SHIP.drag * dt);
    ship.vx *= dragF;
    ship.vy *= dragF;
    const speed = Math.hypot(ship.vx, ship.vy);
    if (speed > SHIP.maxSpeed) {
      ship.vx = (ship.vx / speed) * SHIP.maxSpeed;
      ship.vy = (ship.vy / speed) * SHIP.maxSpeed;
    }
    ship.x += ship.vx * dt;
    ship.y += ship.vy * dt;
    ship.x = clamp(ship.x, 30, WORLD.width - 30);
    ship.y = clamp(ship.y, 30, WORLD.height - 30);
    if (ship.invuln > 0) ship.invuln -= dt;
    if (state.shake > 0) state.shake = Math.max(0, state.shake - 30 * dt);
    if (state.toastT > 0) state.toastT -= dt;

    // --- docking / refuel / repair ---
    const stationD = dist(ship.x, ship.y, STATION.x, STATION.y);
    const wasDocked = state.docked;
    state.docked = stationD < SHIP.dockRadius && Math.hypot(ship.vx, ship.vy) < SHIP.dockSpeed;
    if (state.docked) {
      ship.fuel = Math.min(SHIP.fuelMax, ship.fuel + 30 * dt);
      ship.hull = Math.min(SHIP.hullMax, ship.hull + 10 * dt);
      if (!wasDocked) {
        events |= EVENT_DOCK;
        // One dock note per visit, not one per wobble across the dock edge.
        if (state.time - state.lastDockLog > 20) {
          state.lastDockLog = state.time;
          log('info', 'Docked at Meridian Station — refuelling and repairs.');
        }
      }
      if (state.discoveries >= 8) {
        state.won = true;
        state.score += SCORE.winBonus + Math.max(0, Math.floor(900 - state.time));
        events |= EVENT_WIN;
        log('scan', 'MISSION COMPLETE — all 8 worlds surveyed. The Helios atlas is yours.');
        return events;
      }
    }

    // --- scanning: hold the scan key near an unscanned planet, slow and close ---
    state.scanTarget = null;
    if (!attract && input.scan && ship.fuel > 0) {
      const planet = nearestUnscanned(ship.x, ship.y);
      if (planet) {
        const d = dist(ship.x, ship.y, planet.x, planet.y);
        const range = scanRange(planet);
        if (d < range) {
          state.scanTarget = planet;
          const spd = Math.hypot(ship.vx, ship.vy);
          const speedFactor = clamp(1.15 - spd / 420, 0.3, 1.15);
          planet.progress += (dt / planet.scanTime) * rankFor(state.discoveries).scanMult * speedFactor;
          ship.fuel = Math.max(0, ship.fuel - SHIP.scanFuel * dt);
          if (random.next() < 0.5) {
            const a = random.next() * TAU;
            state.particles.push({ x: planet.x + Math.cos(a) * planet.radius * 0.9, y: planet.y + Math.sin(a) * planet.radius * 0.9, vx: 0, vy: -20, life: 0.5, max: 0.5, color: '#6fe3d8', size: 2 });
          }
          if (planet.progress >= 1) {
            completeScan(planet);
            events |= EVENT_SCAN;
          }
        }
      }
    }

    // --- resource caches ---
    for (let i = state.caches.length - 1; i >= 0; i -= 1) {
      const c = state.caches[i];
      c.x += c.vx * dt; c.y += c.vy * dt; c.life -= dt;
      if (c.life <= 0 || dist(ship.x, ship.y, c.x, c.y) < CACHE.pickupRadius) {
        if (c.life > 0) {
          state.resources[c.kind] += c.amount;
          state.score += SCORE.pickup;
          state.pickups += 1;
          events |= EVENT_PICKUP;
          burst(c.x, c.y, '#f2c94c', 10, 80);
        }
        state.caches.splice(i, 1);
      }
    }

    // --- asteroids ---
    for (const a of state.asteroids) {
      a.x += a.vx * dt; a.y += a.vy * dt; a.rot += a.spin * dt;
      if (a.x < -40) a.x += WORLD.width + 80; if (a.x > WORLD.width + 40) a.x -= WORLD.width + 80;
      if (a.y < -40) a.y += WORLD.height + 80; if (a.y > WORLD.height + 40) a.y -= WORLD.height + 80;
      if (!attract && dist(ship.x, ship.y, a.x, a.y) < a.radius + SHIP.radius - 2) {
        if (damage(ASTEROIDS.hitDamage, 'asteroid')) {
          events |= EVENT_HIT;
          log('bad', `Asteroid strike! Hull -${ASTEROIDS.hitDamage}.`);
          const push = Math.atan2(ship.y - a.y, ship.x - a.x);
          ship.vx += Math.cos(push) * 160;
          ship.vy += Math.sin(push) * 160;
          burst(ship.x, ship.y, '#c9a37e', 18, 140);
        }
      }
    }

    // --- star radiation ---
    const starD = dist(ship.x, ship.y, STAR.x, STAR.y);
    const rad = flare.phase === 'flare' ? STAR.flareRadiation : STAR.radiation;
    if (starD < rad) {
      const drain = flare.phase === 'flare' ? FLARE.drain : 4;
      ship.hull -= drain * dt;
      if (random.next() < dt * 2) burst(ship.x, ship.y, '#ff9d5c', 3, 60);
      if (ship.hull <= 0) {
        damage(0, 'star');
        events |= EVENT_OVER;
        return events;
      }
    }

    // --- out of fuel: life support drains the hull ---
    if (ship.fuel <= 0 && !state.docked) {
      ship.hull -= 2 * dt;
      if (Math.floor(state.time * 2) !== Math.floor((state.time - dt) * 2) && random.next() < 0.3) {
        log('warn', 'Fuel empty — life support draining hull. Reach the station!');
      }
      if (ship.hull <= 0) {
        damage(0, 'fuel');
        events |= EVENT_OVER;
        return events;
      }
    }

    if (state.over) events |= EVENT_OVER;
    updateParticles(dt);
    return events;
  }

  function updateParticles(dt) {
    for (let i = state.particles.length - 1; i >= 0; i -= 1) {
      const p = state.particles[i];
      p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt;
      if (p.life <= 0) state.particles.splice(i, 1);
    }
  }

  reset();
  return { state, reset, step, nearestUnscanned, scanRange, rankFor };
}

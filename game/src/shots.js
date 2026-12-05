// The screenshot scenes behind ?shot=start|play|scan|end. Each one plays the real rules
// forward from a fresh world, steered by a simple autopilot (fly to the nearest unscanned
// planet, hold still and scan, collect caches, refuel at the station when low), so the frame
// is what a real game looks like and the same seed always gives the same frame.
import { CACHE, SHIP, STAR, STEP } from './config.js';
import { EVENT_OVER, EVENT_WIN } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE, SCREEN_WIN } from './render.js';

const SAMPLE = STEP;
const START_SECONDS = 6;
const PLAY_SECONDS = 75;
const SCAN_SECONDS = 120;
const END_LIMIT_SECONDS = 900;

function dist(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function angleDiff(a, b) {
  let d = a - b;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

/**
 * Steer the ship toward `target` with arrive behaviour, or hold position near a planet while
 * scanning. Returns the input object the world's step() takes. Dodges asteroids that are
 * close and ahead by adding a sideways bias.
 */
function autopilot(state, target, scanning) {
  const ship = state.ship;
  let tx; let ty;
  if (scanning && target) {
    // Hold a standoff orbit just outside the planet, not its centre: the scan beam
    // reaches from there, and the ship stays visible beside the world.
    const away = Math.atan2(ship.y - target.y, ship.x - target.x);
    tx = target.x + Math.cos(away) * (target.radius + 75);
    ty = target.y + Math.sin(away) * (target.radius + 75);
  } else if (target) { tx = target.x; ty = target.y; }
  else { tx = ship.x; ty = ship.y; }
  const dx = tx - ship.x;
  const dy = ty - ship.y;
  const d = Math.hypot(dx, dy);
  // Desired velocity: arrive gently when scanning, briskly otherwise.
  const cruise = scanning ? 0 : 300;
  const wantSpeed = scanning ? clamp(d * 1.2, 0, 60) : clamp(d * 0.9, 0, cruise);
  let wantVx = d > 1 ? (dx / d) * wantSpeed : 0;
  let wantVy = d > 1 ? (dy / d) * wantSpeed : 0;
  // Keep clear of the star: route around its radiation zone, never through it.
  const starD = dist(ship.x, ship.y, STAR.x, STAR.y);
  if (starD < STAR.radiation + 240) {
    const away = Math.atan2(ship.y - STAR.y, ship.x - STAR.x);
    const push = 420 * (1 - starD / (STAR.radiation + 240));
    wantVx += Math.cos(away) * push;
    wantVy += Math.sin(away) * push;
  }
  // Dodge: if an asteroid is close, push sideways.
  for (const a of state.asteroids) {
    const ad = dist(ship.x, ship.y, a.x, a.y);
    if (ad < a.radius + 200) {
      const away = Math.atan2(ship.y - a.y, ship.x - a.x);
      wantVx += Math.cos(away) * 260;
      wantVy += Math.sin(away) * 260;
    }
  }
  const ax = wantVx - ship.vx;
  const ay = wantVy - ship.vy;
  const wantAngle = Math.atan2(ay, ax);
  const ad = angleDiff(wantAngle, ship.angle);
  const turn = clamp(ad * 2.5, -1, 1);
  const thrust = Math.hypot(ax, ay) > 24 && Math.abs(ad) < 1.1 ? 1 : 0;
  // Scan only when actually close to the planet's centre (the world's scan range).
  const planetD = target && target.radius ? dist(ship.x, ship.y, target.x, target.y) : Infinity;
  const scan = Boolean(scanning && target && target.radius && planetD < target.radius + 100);
  return { turn, thrust, brake: false, scan, nav: null };
}

function nearestUnscannedPlanet(state) {
  let best = null;
  let bestD = Infinity;
  for (const p of state.planets) {
    if (p.scanned) continue;
    const d = dist(state.ship.x, state.ship.y, p.x, p.y);
    if (d < bestD) { bestD = d; best = p; }
  }
  return best;
}

function stepPlay(world, seconds, mode) {
  const state = world.state;
  let events = 0;
  const steps = Math.floor(seconds / SAMPLE);
  for (let i = 0; i < steps; i += 1) {
    // Refuel when low: head for the station.
    const lowFuel = state.ship.fuel < 28;
    let target = null;
    let scanning = false;
    if (lowFuel && !state.docked) {
      target = { x: 430, y: 430, radius: 46 };
    } else if (mode === 'scan') {
      // Scan shot: fly to the big gas giant THRENODY at cruise speed, then hold a
      // standoff orbit and scan it, stopping mid-scan.
      target = state.planets.find((p) => p.name === 'THRENODY');
      scanning = target ? dist(state.ship.x, state.ship.y, target.x, target.y) < target.radius + 105 : false;
      if (target && target.progress >= 0.62) break;
    } else {
      target = nearestUnscannedPlanet(state);
      if (target) {
        const d = dist(state.ship.x, state.ship.y, target.x, target.y);
        scanning = d < target.radius + 105;
      }
    }
    // End shot: when everything is surveyed, the station is the target.
    if (mode === 'end' && state.discoveries >= 8) {
      target = { x: 430, y: 430, radius: 46 };
      scanning = false;
    }
    events = world.step(SAMPLE, autopilot(state, target, scanning), false);
    if (events & EVENT_WIN) break;
    if (events & EVENT_OVER) break;
    // Play shot: freeze the frame right after the third survey, while the ship is still
    // beside that planet, its caches drifting out and the toast up.
    if (mode === 'play' && state.discoveries >= 3) break;
  }
  return events;
}

/**
 * Set `world` to the named scene (start, play, scan or end; any other name is start) and
 * return the screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  world.reset();
  if (name !== 'play' && name !== 'scan' && name !== 'end') {
    // Title: drift in open space with the star's glow at the corner, no planet labels
    // under the title text.
    world.state.ship.x = 1350;
    world.state.ship.y = 1000;
    world.state.ship.angle = -2.4;
    for (let i = 0; i < START_SECONDS / STEP; i += 1) world.step(STEP, { turn: 0, thrust: 0, brake: false, scan: false, nav: null }, true);
    return { screen: SCREEN_TITLE, best: 0 };
  }
  if (name === 'play') {
    stepPlay(world, PLAY_SECONDS, 'play');
    return { screen: SCREEN_PLAY, best: world.state.score };
  }
  if (name === 'scan') {
    stepPlay(world, SCAN_SECONDS, 'scan');
    return { screen: SCREEN_PLAY, best: world.state.score };
  }
  // end: survey everything, dock, win.
  stepPlay(world, END_LIMIT_SECONDS, 'end');
  const won = world.state.won;
  return { screen: won ? SCREEN_WIN : SCREEN_OVER, best: world.state.score };
}

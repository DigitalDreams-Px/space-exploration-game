// The screenshot scenes behind ?shot=start|play|survey|end. Each one plays the real
// rules forward from a fresh seeded world for a fixed number of steps, steered by a
// simple autopilot (fly to the nearest unsurveyed site, hold still to scan, detour to
// the station when fuel runs low, shy away from rocks and storms), so the frame is what
// a short game really looks like and the same seed always gives the same frame.
import { SCAN, SHIP, STEP } from './config.js';
import { EVENT_OVER, EVENT_WIN } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE, SCREEN_WIN } from './render.js';

const START_SECONDS = 5;
const PLAY_SECONDS = 30;
const SURVEY_SECONDS = 120;
const END_LIMIT_SECONDS = 600;
const SAMPLE = STEP;

/** Pick where the autopilot wants to go: the station when fuel is low, a close ore node
 *  worth a detour, else the nearest unsurveyed site. */
function pickTarget(state) {
  if (state.fuel < 50) return { x: state.station.x, y: state.station.y, kind: 'station' };
  let oreTarget = null;
  let oreBest = 350;
  for (const node of state.oreNodes) {
    if (node.taken) continue;
    const d = Math.hypot(node.x - state.ship.x, node.y - state.ship.y);
    if (d < oreBest) {
      oreBest = d;
      oreTarget = node;
    }
  }
  if (oreTarget) return { x: oreTarget.x, y: oreTarget.y, kind: 'ore' };
  let target = null;
  let best = Infinity;
  for (const site of state.sites) {
    if (site.surveyed) continue;
    const d = Math.hypot(site.x - state.ship.x, site.y - state.ship.y);
    if (d < best) {
      best = d;
      target = site;
    }
  }
  if (!target) return { x: state.station.x, y: state.station.y, kind: 'station' };
  return { ...target, kind: 'site' };
}

/** Thrust vector for one step: velocity steering toward the target, with repulsion from nearby rocks and storms. */
function autopilot(state) {
  const ship = state.ship;
  const target = pickTarget(state);
  const dx = target.x - ship.x;
  const dy = target.y - ship.y;
  const dist = Math.hypot(dx, dy) || 1;
  let wantSpeed;
  if (target.kind === 'site' && dist < target.radius + SCAN.range + 30) wantSpeed = 0; // hold still and scan
  else if (target.kind === 'station' && dist < 70 && state.fuel < 95) wantSpeed = 0; // sit docked until full
  else wantSpeed = Math.min(SHIP.maxSpeed, dist * 1.0);
  let dvx = (dx / dist) * wantSpeed - ship.vx;
  let dvy = (dy / dist) * wantSpeed - ship.vy;
  // Shy away from close asteroids.
  for (const rock of state.asteroids) {
    const rx = ship.x - rock.x;
    const ry = ship.y - rock.y;
    const rd = Math.hypot(rx, ry) || 1;
    if (rd < rock.r + 150) {
      const push = ((rock.r + 150 - rd) / (rock.r + 150)) * 260;
      dvx += (rx / rd) * push;
      dvy += (ry / rd) * push;
    }
  }
  // Shy away from storms.
  for (const storm of state.storms) {
    const rx = ship.x - storm.x;
    const ry = ship.y - storm.y;
    const rd = Math.hypot(rx, ry) || 1;
    if (rd < storm.r + 130) {
      const push = ((storm.r + 130 - rd) / (storm.r + 130)) * 300;
      dvx += (rx / rd) * push;
      dvy += (ry / rd) * push;
    }
  }
  const mag = Math.hypot(dvx, dvy);
  if (mag < 1) return { x: 0, y: 0 };
  return { x: dvx / mag, y: dvy / mag };
}

/**
 * Set `world` to the named scene (start, play, survey or end; any other name is start)
 * and return the screen to draw over it and the best credits to show.
 */
export function stageShot(name, world) {
  world.reset();
  if (name !== 'play' && name !== 'survey' && name !== 'end') {
    // Title backdrop: park the ship where a colourful planet fills the frame behind the title.
    const first = world.state.sites[0];
    if (first) {
      world.state.ship.x = first.x - 320;
      world.state.ship.y = first.y + 140;
    }
    for (let i = 0; i < START_SECONDS / STEP; i += 1) world.step(STEP, { x: 0, y: 0 }, false);
    return { screen: SCREEN_TITLE, best: 0 };
  }
  const limit = name === 'end' ? END_LIMIT_SECONDS : name === 'survey' ? SURVEY_SECONDS : PLAY_SECONDS;
  for (let i = 0; i < limit / STEP; i += 1) {
    const events = world.step(STEP, autopilot(world.state), false);
    if (events & (EVENT_OVER | EVENT_WIN)) break;
  }
  if (world.state.won) return { screen: SCREEN_WIN, best: Math.round(world.state.credits) };
  if (world.state.over) return { screen: SCREEN_OVER, best: Math.round(world.state.credits) };
  return { screen: SCREEN_PLAY, best: Math.round(world.state.credits) };
}

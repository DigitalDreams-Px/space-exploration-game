// The sector: generation from a seed, and the fixed-step simulation. The ship flies a
// top-down star map, surveys sites, mines floating ore, dodges asteroid belts and solar
// storms, and docks at the home station to refuel, repair and sell ore.
import { SCAN, SHIP, SITES_TO_WIN, STATION, WORLD } from './config.js';
import { randFloat, randInt, randPick } from './random.js';

export const EVENT_SCAN = 1;
export const EVENT_PICKUP = 2;
export const EVENT_HIT = 4;
export const EVENT_OVER = 8;
export const EVENT_WIN = 16;
export const EVENT_DOCK = 32;

const SITE_DEFS = [
  { name: 'Verdant Prime', kind: 'planet', color: '#3fae6a', color2: '#1d6b3c', detail: 'Lush world, rivers of liquid water.', value: 40, radius: 64 },
  { name: 'Ember Wastes', kind: 'planet', color: '#e07840', color2: '#8a3a1a', detail: 'Volcanic plains, rich in rare metals.', value: 35, radius: 56 },
  { name: 'Frostfall', kind: 'planet', color: '#a8d8f0', color2: '#5b8fb0', detail: 'Ice caps hide a subsurface ocean.', value: 35, radius: 58 },
  { name: 'Rustmoon', kind: 'moon', color: '#c9a37e', color2: '#7a5c40', detail: 'Cratered moon, old mining scars.', value: 25, radius: 38 },
  { name: 'Derelict Kestrel', kind: 'derelict', color: '#9aa5b1', color2: '#5a6572', detail: 'Silent colony ship, logs intact.', value: 50, radius: 40 },
  { name: 'The Shimmer', kind: 'anomaly', color: '#c084fc', color2: '#6d28d9', detail: 'A spatial anomaly that hums.', value: 60, radius: 46 },
  { name: 'Belt Claim 7', kind: 'mine', color: '#e8c15a', color2: '#8a6d1f', detail: 'Abandoned ore rig, tanks still full.', value: 45, radius: 44 },
];

const PLANET_NAMES = ['Verdant Prime', 'Ember Wastes', 'Frostfall', 'Rustmoon', 'Derelict Kestrel', 'The Shimmer', 'Belt Claim 7'];

function distance(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

/** Build a fresh sector from the stream: sites spread out, ore scattered, two asteroid belts, two drifting storms. */
function generate(rng) {
  const sites = [];
  const placed = [{ x: WORLD.width / 2, y: WORLD.height / 2, r: 220 }]; // keep clear of the station
  for (const def of SITE_DEFS) {
    let x = 0;
    let y = 0;
    let ok = false;
    for (let tries = 0; tries < 200 && !ok; tries += 1) {
      x = randFloat(rng, 260, WORLD.width - 260);
      y = randFloat(rng, 260, WORLD.height - 260);
      ok = placed.every((p) => distance(x, y, p.x, p.y) > p.r + def.radius + 520);
    }
    placed.push({ x, y, r: def.radius });
    sites.push({ ...def, x, y, surveyed: false, scan: 0 });
  }

  const ore = [];
  for (let i = 0; i < 26; i += 1) {
    ore.push({
      x: randFloat(rng, 120, WORLD.width - 120),
      y: randFloat(rng, 120, WORLD.height - 120),
      r: randFloat(rng, 5, 9),
      spin: randFloat(rng, 0, Math.PI * 2),
      taken: false,
      value: randInt(rng, 2, 4),
    });
  }

  // Two asteroid belts: bands of drifting rock the ship must thread through.
  const asteroids = [];
  const belts = [
    { cx: WORLD.width * 0.3, cy: WORLD.height * 0.45, rx: 620, ry: 180, count: 22 },
    { cx: WORLD.width * 0.72, cy: WORLD.height * 0.62, rx: 560, ry: 200, count: 20 },
  ];
  for (const belt of belts) {
    for (let i = 0; i < belt.count; i += 1) {
      const a = randFloat(rng, 0, Math.PI * 2);
      const d = Math.sqrt(rng());
      asteroids.push({
        x: belt.cx + Math.cos(a) * d * belt.rx,
        y: belt.cy + Math.sin(a) * d * belt.ry,
        r: randFloat(rng, 12, 30),
        vx: randFloat(rng, -8, 8),
        vy: randFloat(rng, -6, 6),
        rot: randFloat(rng, 0, Math.PI * 2),
        spin: randFloat(rng, -0.4, 0.4),
        verts: Array.from({ length: 8 }, () => randFloat(rng, 0.7, 1.15)),
      });
    }
  }

  const storms = [
    { x: WORLD.width * 0.55, y: WORLD.height * 0.3, r: 150, vx: 14, vy: 9 },
    { x: WORLD.width * 0.25, y: WORLD.height * 0.75, r: 170, vx: -11, vy: 12 },
  ];

  // Three parallax star layers and a few soft nebulae, all seeded.
  const stars = [];
  for (let layer = 0; layer < 3; layer += 1) {
    const count = [150, 110, 70][layer];
    for (let i = 0; i < count; i += 1) {
      stars.push({
        x: randFloat(rng, 0, WORLD.width),
        y: randFloat(rng, 0, WORLD.height),
        layer,
        size: randFloat(rng, 0.6, 1.4 + layer * 0.5),
        twinkle: randFloat(rng, 0, Math.PI * 2),
      });
    }
  }
  const nebulae = [];
  const nebColors = ['#3b2d6e', '#173a4d', '#4d2a3a', '#1d4d33'];
  for (let i = 0; i < 6; i += 1) {
    nebulae.push({
      x: randFloat(rng, 0, WORLD.width),
      y: randFloat(rng, 0, WORLD.height),
      r: randFloat(rng, 280, 520),
      color: nebColors[i % nebColors.length],
    });
  }

  return { sites, ore, asteroids, storms, stars, nebulae };
}

export function createWorld(rng) {
  const gen = generate(rng);
  const state = {
    time: 0,
    ship: { x: WORLD.width / 2, y: WORLD.height / 2 + 210, vx: 0, vy: 0, angle: -Math.PI / 2, thrusting: false },
    station: { x: WORLD.width / 2, y: WORLD.height / 2, radius: 52 },
    fuel: SHIP.fuelMax,
    hull: SHIP.hullMax,
    ore: 0,
    oreMined: 0,
    credits: 0,
    surveyed: 0,
    log: [],
    sites: gen.sites,
    oreNodes: gen.ore,
    asteroids: gen.asteroids,
    storms: gen.storms,
    stars: gen.stars,
    nebulae: gen.nebulae,
    navTarget: null,
    docked: false,
    hitCooldown: 0,
    over: false,
    won: false,
    overReason: '',
    trail: [],
  };

  function log(message) {
    const mins = Math.floor(state.time / 60);
    const secs = Math.floor(state.time % 60).toString().padStart(2, '0');
    state.log.unshift(`T+${mins}:${secs}  ${message}`);
    if (state.log.length > 8) state.log.length = 8;
  }

  function reset() {
    const fresh = generate(rng);
    state.time = 0;
    state.ship = { x: WORLD.width / 2, y: WORLD.height / 2 + 210, vx: 0, vy: 0, angle: -Math.PI / 2, thrusting: false };
    state.fuel = SHIP.fuelMax;
    state.hull = SHIP.hullMax;
    state.ore = 0;
    state.oreMined = 0;
    state.credits = 0;
    state.surveyed = 0;
    state.log = [];
    state.sites = fresh.sites;
    state.oreNodes = fresh.ore;
    state.asteroids = fresh.asteroids;
    state.storms = fresh.storms;
    state.stars = fresh.stars;
    state.nebulae = fresh.nebulae;
    state.navTarget = null;
    state.docked = false;
    state.hitCooldown = 0;
    state.over = false;
    state.won = false;
    state.overReason = '';
    state.trail = [];
    log('Survey launched from Aurora Station. 7 sites to chart.');
  }

  /**
   * Advance the world one fixed step. `thrust` is {x, y} in [-1, 1] — from the keys, or
   * from the nav autopilot — and `autoNav` lets the ship steer itself to navTarget.
   */
  function step(dt, thrust, autoNav) {
    if (state.over || state.won) return 0;
    let events = 0;
    state.time += dt;
    const ship = state.ship;
    state.hitCooldown = Math.max(0, state.hitCooldown - dt);

    // Steering: manual thrust, or the nav computer driving toward the clicked target.
    let tx = thrust.x;
    let ty = thrust.y;
    if (autoNav && state.navTarget && tx === 0 && ty === 0) {
      const dx = state.navTarget.x - ship.x;
      const dy = state.navTarget.y - ship.y;
      const dist = Math.hypot(dx, dy);
      if (dist < 26) {
        state.navTarget = null;
      } else {
        // Desired velocity scales down as we arrive, so the ship brakes instead of overshooting.
        const want = Math.min(SHIP.maxSpeed, dist * 1.1);
        const dvx = (dx / dist) * want - ship.vx;
        const dvy = (dy / dist) * want - ship.vy;
        const mag = Math.hypot(dvx, dvy);
        if (mag > 1) {
          tx = dvx / mag;
          ty = dvy / mag;
        }
      }
    }
    const thrustMag = Math.min(1, Math.hypot(tx, ty));
    ship.thrusting = thrustMag > 0.05 && state.fuel > 0;
    if (ship.thrusting) {
      ship.vx += (tx / (thrustMag || 1)) * SHIP.thrust * thrustMag * dt;
      ship.vy += (ty / (thrustMag || 1)) * SHIP.thrust * thrustMag * dt;
      state.fuel = Math.max(0, state.fuel - SHIP.fuelDrain * thrustMag * dt);
      const speed = Math.hypot(ship.vx, ship.vy);
      if (speed > 0.1) ship.angle = Math.atan2(ship.vy, ship.vx);
    }
    // Drag and speed cap.
    const drag = Math.max(0, 1 - SHIP.drag * dt);
    ship.vx *= drag;
    ship.vy *= drag;
    const speed = Math.hypot(ship.vx, ship.vy);
    if (speed > SHIP.maxSpeed) {
      ship.vx = (ship.vx / speed) * SHIP.maxSpeed;
      ship.vy = (ship.vy / speed) * SHIP.maxSpeed;
    }
    ship.x = Math.max(30, Math.min(WORLD.width - 30, ship.x + ship.vx * dt));
    ship.y = Math.max(30, Math.min(WORLD.height - 30, ship.y + ship.vy * dt));

    // Thruster trail.
    if (ship.thrusting) {
      state.trail.push({ x: ship.x - Math.cos(ship.angle) * 16, y: ship.y - Math.sin(ship.angle) * 16, life: 0.4 });
    }
    for (let i = state.trail.length - 1; i >= 0; i -= 1) {
      state.trail[i].life -= dt;
      if (state.trail[i].life <= 0) state.trail.splice(i, 1);
    }

    // Asteroids drift and spin.
    for (const rock of state.asteroids) {
      rock.x += rock.vx * dt;
      rock.y += rock.vy * dt;
      rock.rot += rock.spin * dt;
      if (rock.x < 20 || rock.x > WORLD.width - 20) rock.vx *= -1;
      if (rock.y < 20 || rock.y > WORLD.height - 20) rock.vy *= -1;
      // Collision with the ship.
      if (state.hitCooldown <= 0 && distance(ship.x, ship.y, rock.x, rock.y) < rock.r + SHIP.radius - 2) {
        state.hull = Math.max(0, state.hull - 9);
        state.hitCooldown = 0.6;
        // Bounce away from the rock.
        const nx = (ship.x - rock.x) / (distance(ship.x, ship.y, rock.x, rock.y) || 1);
        const ny = (ship.y - rock.y) / (distance(ship.x, ship.y, rock.x, rock.y) || 1);
        ship.vx = nx * 220;
        ship.vy = ny * 220;
        log(`Hull strike on an asteroid! Hull ${Math.round(state.hull)}%.`);
        events |= EVENT_HIT;
      }
    }

    // Solar storms drift and chew hull inside them.
    for (const storm of state.storms) {
      storm.x += storm.vx * dt;
      storm.y += storm.vy * dt;
      if (storm.x < storm.r || storm.x > WORLD.width - storm.r) storm.vx *= -1;
      if (storm.y < storm.r || storm.y > WORLD.height - storm.r) storm.vy *= -1;
      if (distance(ship.x, ship.y, storm.x, storm.y) < storm.r) {
        state.hull = Math.max(0, state.hull - 4 * dt);
        if (state.hitCooldown <= 0) {
          state.hitCooldown = 2;
          log('Solar storm! Radiation is eating the hull.');
        }
      }
    }

    // Docking at Aurora Station: refuel, repair, sell ore.
    const stationDist = distance(ship.x, ship.y, state.station.x, state.station.y);
    const wasDocked = state.docked;
    state.docked = stationDist < state.station.radius + STATION.dockRange;
    if (state.docked) {
      const beforeFuel = state.fuel;
      state.fuel = Math.min(SHIP.fuelMax, state.fuel + STATION.refuelRate * dt);
      state.hull = Math.min(SHIP.hullMax, state.hull + STATION.repairRate * dt);
      if (state.ore > 0) {
        const sold = Math.min(state.ore, 12 * dt);
        state.ore -= sold;
        state.credits += sold * STATION.orePrice;
      }
      if (!wasDocked) {
        log('Docked at Aurora Station. Refuelling, repairs, ore sold.');
        events |= EVENT_DOCK;
      }
      if (state.fuel >= SHIP.fuelMax && beforeFuel < SHIP.fuelMax) log('Tanks full.');
    }

    // Ore pickups.
    for (const node of state.oreNodes) {
      if (!node.taken && distance(ship.x, ship.y, node.x, node.y) < SHIP.radius + node.r + 26) {
        node.taken = true;
        state.ore += node.value;
        state.oreMined += node.value;
        log(`Mined ${node.value} ore from a drifting rock.`);
        events |= EVENT_PICKUP;
      }
    }

    // Survey scanning: hold still-ish inside a site's scan ring and the lock fills.
    for (const site of state.sites) {
      if (site.surveyed) continue;
      const d = distance(ship.x, ship.y, site.x, site.y);
      if (d < site.radius + SCAN.range && speed < SCAN.maxSpeed) {
        site.scan += dt / SCAN.time;
        if (site.scan >= 1) {
          site.surveyed = true;
          site.scan = 1;
          state.surveyed += 1;
          state.credits += site.value;
          log(`Surveyed ${site.name} — ${site.detail} (+${site.value} cr)`);
          events |= EVENT_SCAN;
          if (state.surveyed >= SITES_TO_WIN) {
            state.won = true;
            log(`All ${SITES_TO_WIN} sites charted. Sector survey complete!`);
            events |= EVENT_WIN;
          }
        }
      } else {
        site.scan = Math.max(0, site.scan - dt * 0.4);
      }
    }

    // Losing: hull gone, or out of fuel away from the station.
    if (state.hull <= 0) {
      state.over = true;
      state.overReason = 'Hull destroyed';
      events |= EVENT_OVER;
    } else if (state.fuel <= 0 && !state.docked && speed < 5) {
      state.over = true;
      state.overReason = 'Out of fuel — stranded in deep space';
      events |= EVENT_OVER;
    }
    return events;
  }

  log('Survey launched from Aurora Station. 7 sites to chart.');
  return { state, reset, step };
}

export { PLANET_NAMES };

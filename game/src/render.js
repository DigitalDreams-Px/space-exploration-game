// Canvas painting for Starlight Survey: a camera that follows the ship over a seeded
// starfield, colourful planets, the station, storms and rocks, plus the HUD, the
// discovery log, and the title / pause / win / game-over screens.
import { SCAN, SHIP, SITES_TO_WIN, VIEW, WORLD } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';
export const SCREEN_WIN = 'win';

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  canvas.width = VIEW.width;
  canvas.height = VIEW.height;

  function camera(state) {
    const cx = clamp(state.ship.x - VIEW.width / 2, 0, Math.max(0, WORLD.width - VIEW.width));
    const cy = clamp(state.ship.y - VIEW.height / 2, 0, Math.max(0, WORLD.height - VIEW.height));
    return { x: cx, y: cy };
  }

  function screenToWorld(state, sx, sy) {
    const cam = camera(state);
    return { x: sx + cam.x, y: sy + cam.y };
  }

  function drawBackground(state, cam) {
    ctx.fillStyle = '#04060f';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    // Nebulae, far layer.
    for (const neb of state.nebulae) {
      const x = neb.x - cam.x * 0.15 - VIEW.width * 0.0;
      const y = neb.y - cam.y * 0.15;
      const grad = ctx.createRadialGradient(x, y, 0, x, y, neb.r);
      grad.addColorStop(0, neb.color + '55');
      grad.addColorStop(1, neb.color + '00');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(x, y, neb.r, 0, Math.PI * 2);
      ctx.fill();
    }
    // Stars, three parallax layers.
    for (const star of state.stars) {
      const depth = [0.25, 0.5, 0.8][star.layer];
      const x = ((star.x - cam.x * depth) % WORLD.width + WORLD.width) % WORLD.width;
      const y = ((star.y - cam.y * depth) % WORLD.height + WORLD.height) % WORLD.height;
      if (x < -4 || x > VIEW.width + 4 || y < -4 || y > VIEW.height + 4) continue;
      const tw = 0.65 + 0.35 * Math.sin(state.time * 1.5 + star.twinkle);
      ctx.globalAlpha = tw * (0.5 + star.layer * 0.25);
      ctx.fillStyle = star.layer === 2 ? '#cfe4ff' : '#ffffff';
      ctx.fillRect(x, y, star.size, star.size);
    }
    ctx.globalAlpha = 1;
  }

  function drawSite(state, site, cam) {
    const x = site.x - cam.x;
    const y = site.y - cam.y;
    if (x < -220 || x > VIEW.width + 220 || y < -220 || y > VIEW.height + 220) return;
    const r = site.radius;
    // Scan ring while a lock is building.
    if (!site.surveyed && site.scan > 0) {
      ctx.strokeStyle = 'rgba(90, 220, 255, 0.9)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(x, y, r + 26, -Math.PI / 2, -Math.PI / 2 + site.scan * Math.PI * 2);
      ctx.stroke();
    }
    // Surveyed marker.
    if (site.surveyed) {
      ctx.strokeStyle = 'rgba(120, 255, 170, 0.85)';
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 6]);
      ctx.beginPath();
      ctx.arc(x, y, r + 18, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    const grad = ctx.createRadialGradient(x - r * 0.35, y - r * 0.35, r * 0.1, x, y, r);
    grad.addColorStop(0, site.color);
    grad.addColorStop(1, site.color2);
    ctx.fillStyle = grad;
    if (site.kind === 'derelict') {
      // A broken ship: grey hull, dark gash, blinking light.
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(0.6);
      ctx.fillStyle = site.color2;
      ctx.fillRect(-r * 1.1, -r * 0.35, r * 2.2, r * 0.7);
      ctx.fillStyle = site.color;
      ctx.fillRect(-r * 0.7, -r * 0.6, r * 1.4, r * 0.35);
      ctx.fillStyle = '#2c3440';
      ctx.fillRect(-r * 0.2, -r * 0.3, r * 0.5, r * 0.55);
      ctx.fillStyle = Math.sin(Date.now() / 300) > 0 ? '#ff5a5a' : '#7a2020';
      ctx.beginPath();
      ctx.arc(r * 0.8, -r * 0.2, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    } else if (site.kind === 'anomaly') {
      // A pulsing violet rift.
      const pulse = 1 + 0.12 * Math.sin(state.time * 2);
      ctx.save();
      ctx.globalAlpha = 0.5;
      ctx.fillStyle = site.color2;
      ctx.beginPath();
      ctx.arc(x, y, r * pulse * 1.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      ctx.beginPath();
      ctx.arc(x, y, r * pulse, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#e9d5ff';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(x, y, r * 0.55 * pulse, 0, Math.PI * 2);
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
      // Surface bands and craters for character.
      ctx.save();
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.clip();
      ctx.globalAlpha = 0.25;
      ctx.fillStyle = site.color2;
      ctx.fillRect(x - r, y - r * 0.3, r * 2, r * 0.35);
      ctx.fillRect(x - r, y + r * 0.45, r * 2, r * 0.3);
      ctx.globalAlpha = 0.35;
      ctx.fillStyle = '#ffffff';
      for (let i = 0; i < 3; i += 1) {
        ctx.beginPath();
        ctx.arc(x - r * 0.5 + i * r * 0.45, y - r * 0.55 + (i % 2) * r, r * 0.14, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
      // Atmosphere glow.
      ctx.strokeStyle = site.color + '88';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(x, y, r + 3, 0, Math.PI * 2);
      ctx.stroke();
      if (site.kind === 'planet' && site.name === 'Frostfall') {
        // Ringed ice world.
        ctx.strokeStyle = 'rgba(200, 225, 255, 0.55)';
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.ellipse(x, y, r * 1.7, r * 0.45, -0.35, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
    // Label.
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = site.surveyed ? '#7dffab' : '#ffffff';
    ctx.fillText(site.surveyed ? `✓ ${site.name}` : site.name, x, y + r + 22);
    if (!site.surveyed) {
      ctx.font = '11px system-ui, sans-serif';
      ctx.fillStyle = '#9fb4d8';
      ctx.fillText('fly close & hold still to scan', x, y + r + 38);
    }
  }

  function drawStation(state, cam) {
    const s = state.station;
    const x = s.x - cam.x;
    const y = s.y - cam.y;
    if (x < -200 || x > VIEW.width + 200 || y < -200 || y > VIEW.height + 200) return;
    ctx.save();
    ctx.translate(x, y);
    // Docking ring.
    ctx.strokeStyle = state.docked ? '#7dffab' : '#5adcff';
    ctx.lineWidth = 3;
    ctx.setLineDash([10, 8]);
    ctx.beginPath();
    ctx.arc(0, 0, s.radius + STATION_DOCK_HINT, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    // Rotating station body.
    ctx.rotate(state.time * 0.25);
    ctx.fillStyle = '#8b98a8';
    ctx.beginPath();
    ctx.arc(0, 0, s.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#3a4552';
    ctx.beginPath();
    ctx.arc(0, 0, s.radius * 0.55, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffd166';
    for (let i = 0; i < 4; i += 1) {
      ctx.save();
      ctx.rotate((i * Math.PI) / 2);
      ctx.fillRect(s.radius * 0.55, -5, s.radius * 0.6, 10);
      ctx.restore();
    }
    ctx.restore();
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd166';
    ctx.fillText('AURORA STATION — dock to refuel & sell ore', x, y + s.radius + 34);
  }

  // Docking ring radius, kept beside the station drawing.
  const STATION_DOCK_HINT = 78;

  function drawWorld(state) {
    const cam = camera(state);
    drawBackground(state, cam);
    // Solar storms: hazy orange danger zones.
    for (const storm of state.storms) {
      const x = storm.x - cam.x;
      const y = storm.y - cam.y;
      const grad = ctx.createRadialGradient(x, y, 0, x, y, storm.r);
      grad.addColorStop(0, 'rgba(255, 120, 40, 0.30)');
      grad.addColorStop(0.7, 'rgba(255, 90, 30, 0.14)');
      grad.addColorStop(1, 'rgba(255, 90, 30, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(x, y, storm.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 150, 60, 0.5)';
      ctx.setLineDash([8, 8]);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(x, y, storm.r * 0.92, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.font = 'bold 12px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#ffb37a';
      ctx.fillText('⚠ SOLAR STORM', x, y - storm.r * 0.6);
    }
    // Ore nodes: golden glinting rocks.
    for (const node of state.oreNodes) {
      if (node.taken) continue;
      const x = node.x - cam.x;
      const y = node.y - cam.y;
      if (x < -20 || x > VIEW.width + 20 || y < -20 || y > VIEW.height + 20) continue;
      const tw = 0.7 + 0.3 * Math.sin(state.time * 3 + node.spin);
      ctx.globalAlpha = tw;
      ctx.fillStyle = '#ffd166';
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(node.spin);
      ctx.beginPath();
      ctx.moveTo(0, -node.r);
      ctx.lineTo(node.r * 0.8, 0);
      ctx.lineTo(0, node.r);
      ctx.lineTo(-node.r * 0.8, 0);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
      ctx.globalAlpha = 1;
    }
    // Asteroids.
    for (const rock of state.asteroids) {
      const x = rock.x - cam.x;
      const y = rock.y - cam.y;
      if (x < -60 || x > VIEW.width + 60 || y < -60 || y > VIEW.height + 60) continue;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(rock.rot);
      ctx.fillStyle = '#6b7280';
      ctx.strokeStyle = '#4b5563';
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let i = 0; i < 8; i += 1) {
        const a = (i / 8) * Math.PI * 2;
        const rr = rock.r * rock.verts[i];
        if (i === 0) ctx.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
        else ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
    for (const site of state.sites) drawSite(state, site, cam);
    drawStation(state, cam);
    // Nav target marker.
    if (state.navTarget) {
      const x = state.navTarget.x - cam.x;
      const y = state.navTarget.y - cam.y;
      ctx.strokeStyle = 'rgba(90, 220, 255, 0.9)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(x, y, 14 + 3 * Math.sin(state.time * 5), 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(x - 20, y);
      ctx.lineTo(x - 8, y);
      ctx.moveTo(x + 8, y);
      ctx.lineTo(x + 20, y);
      ctx.moveTo(x, y - 20);
      ctx.lineTo(x, y - 8);
      ctx.moveTo(x, y + 8);
      ctx.lineTo(x, y + 20);
      ctx.stroke();
    }
    // Thruster trail.
    for (const p of state.trail) {
      ctx.globalAlpha = p.life / 0.4;
      ctx.fillStyle = '#ff9f43';
      ctx.beginPath();
      ctx.arc(p.x - cam.x, p.y - cam.y, 4 * (p.life / 0.4) + 1, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    drawShip(state, cam);
    drawOffscreenArrow(state, cam);
  }

  function drawShip(state, cam) {
    const ship = state.ship;
    const x = ship.x - cam.x;
    const y = ship.y - cam.y;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(ship.angle);
    // Thruster flame.
    if (ship.thrusting) {
      const flick = 14 + Math.random() * 8;
      ctx.fillStyle = '#ff9f43';
      ctx.beginPath();
      ctx.moveTo(-12, -6);
      ctx.lineTo(-12 - flick, 0);
      ctx.lineTo(-12, 6);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#ffe08a';
      ctx.beginPath();
      ctx.moveTo(-12, -3);
      ctx.lineTo(-12 - flick * 0.55, 0);
      ctx.lineTo(-12, 3);
      ctx.closePath();
      ctx.fill();
    }
    // Hull: a survey skiff.
    ctx.fillStyle = '#e8eef7';
    ctx.beginPath();
    ctx.moveTo(18, 0);
    ctx.lineTo(-10, -11);
    ctx.lineTo(-6, 0);
    ctx.lineTo(-10, 11);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#5adcff';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = '#5adcff';
    ctx.beginPath();
    ctx.arc(4, 0, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    // Low-fuel / low-hull warning ring.
    if (state.fuel / SHIP.fuelMax < 0.2 || state.hull < 25) {
      ctx.strokeStyle = Math.sin(state.time * 6) > 0 ? 'rgba(255, 80, 80, 0.9)' : 'rgba(255, 80, 80, 0.25)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(x, y, 26, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  function drawOffscreenArrow(state, cam) {
    // Point at the nearest unsurveyed site when it is off screen.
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
    if (!target) return;
    const sx = target.x - cam.x;
    const sy = target.y - cam.y;
    if (sx > 40 && sx < VIEW.width - 40 && sy > 40 && sy < VIEW.height - 40) return;
    const cx = VIEW.width / 2;
    const cy = VIEW.height / 2;
    const ang = Math.atan2(sy - cy, sx - cx);
    const ax = cx + Math.cos(ang) * 300;
    const ay = cy + Math.sin(ang) * 200;
    ctx.save();
    ctx.translate(ax, ay);
    ctx.rotate(ang);
    ctx.fillStyle = '#ffd166';
    ctx.beginPath();
    ctx.moveTo(16, 0);
    ctx.lineTo(-8, -10);
    ctx.lineTo(-8, 10);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd166';
    ctx.fillText(`${target.name}  ${Math.round(best)}m`, ax, ay + 26);
  }

  function bar(x, y, w, h, frac, fill, label, text) {
    ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
    ctx.fillRect(x - 2, y - 2, w + 4, h + 4);
    ctx.fillStyle = '#1c2433';
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = fill;
    ctx.fillRect(x, y, w * clamp(frac, 0, 1), h);
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillStyle = '#ffffff';
    ctx.fillText(label, x, y - 6);
    ctx.textAlign = 'right';
    ctx.fillText(text, x + w, y - 6);
  }

  function drawHud(state) {
    // Top bar.
    ctx.fillStyle = 'rgba(4, 8, 18, 0.72)';
    ctx.fillRect(0, 0, VIEW.width, 64);
    bar(16, 26, 200, 12, state.fuel / SHIP.fuelMax, state.fuel / SHIP.fuelMax < 0.25 ? '#ff5a5a' : '#ffb020', 'FUEL', `${Math.round((state.fuel / SHIP.fuelMax) * 100)}%`);
    bar(232, 26, 200, 12, state.hull / SHIP.hullMax, state.hull < 25 ? '#ff5a5a' : '#3ddc84', 'HULL', `${Math.round(state.hull)}%`);
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillStyle = '#ffd166';
    ctx.fillText(`⛏ ORE ${state.ore}`, 460, 34);
    ctx.fillStyle = '#7dd3fc';
    ctx.fillText(`◈ ${Math.round(state.credits)} cr`, 560, 34);
    ctx.fillStyle = '#7dffab';
    ctx.fillText(`SITES ${state.surveyed}/${SITES_TO_WIN}`, 680, 34);
    ctx.fillStyle = '#9fb4d8';
    ctx.font = '13px system-ui, sans-serif';
    ctx.fillText(`T+${Math.floor(state.time / 60)}:${Math.floor(state.time % 60).toString().padStart(2, '0')}`, 800, 34);
    if (state.docked) {
      ctx.fillStyle = '#7dffab';
      ctx.font = 'bold 13px system-ui, sans-serif';
      ctx.fillText('DOCKED — refuelling & selling ore', 900, 34);
    }
    // Discovery log, right side.
    const lx = VIEW.width - 300;
    const ly = 78;
    ctx.fillStyle = 'rgba(4, 8, 18, 0.72)';
    ctx.fillRect(lx, ly, 284, 196);
    ctx.strokeStyle = 'rgba(125, 211, 252, 0.4)';
    ctx.lineWidth = 1;
    ctx.strokeRect(lx, ly, 284, 196);
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillStyle = '#7dd3fc';
    ctx.fillText('▸ DISCOVERY LOG', lx + 10, ly + 20);
    ctx.font = '12px system-ui, sans-serif';
    ctx.fillStyle = '#dbe7ff';
    let logY = ly + 42;
    for (let i = 0; i < state.log.length && logY < ly + 188; i += 1) {
      ctx.globalAlpha = 1 - i * 0.11;
      logY = wrapText(state.log[i], lx + 10, logY, 264, 14) + 5;
    }
    ctx.globalAlpha = 1;
    // Bottom hint.
    ctx.fillStyle = 'rgba(4, 8, 18, 0.6)';
    ctx.fillRect(0, VIEW.height - 30, VIEW.width, 30);
    ctx.font = '12px system-ui, sans-serif';
    ctx.fillStyle = '#9fb4d8';
    ctx.textAlign = 'center';
    ctx.fillText('WASD / arrows — thrust    •    click — set nav target    •    fly close to a site & hold still to scan    •    dock at Aurora Station to refuel    •    P — pause', VIEW.width / 2, VIEW.height - 11);
  }

  function wrapText(text, x, y, maxWidth, lineHeight) {
    const words = text.split(' ');
    let line = '';
    let yy = y;
    for (const word of words) {
      const test = line ? `${line} ${word}` : word;
      if (ctx.measureText(test).width > maxWidth && line) {
        ctx.fillText(line, x, yy);
        line = word;
        yy += lineHeight;
      } else {
        line = test;
      }
    }
    ctx.fillText(line, x, yy);
    return yy + lineHeight;
  }

  function overlay(title, lines, accent, alpha = 0.78) {
    ctx.fillStyle = `rgba(3, 5, 12, ${alpha})`;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = accent;
    ctx.font = 'bold 52px system-ui, sans-serif';
    ctx.fillText(title, VIEW.width / 2, 190);
    ctx.font = '18px system-ui, sans-serif';
    ctx.fillStyle = '#dbe7ff';
    lines.forEach((line, i) => {
      ctx.fillText(line, VIEW.width / 2, 250 + i * 30);
    });
  }

  function draw(state, screen, best) {
    drawWorld(state);
    if (screen === SCREEN_PLAY || screen === SCREEN_PAUSED) drawHud(state);
    if (screen === SCREEN_TITLE) {
      overlay('STARLIGHT SURVEY', [
        'Chart a whole sector, one strange world at a time.',
        `Survey all ${SITES_TO_WIN} sites — planets, a derelict, an anomaly — and bring the ore home.`,
        'Thrust with WASD or arrows. Click anywhere to set a nav target.',
        'Hold still near a site to scan it. Dock at Aurora Station to refuel, repair and sell ore.',
        'Beware asteroid belts and solar storms — they eat hull.',
        '',
        'Press SPACE or click to launch',
      ], '#7dd3fc', 0.6);
    } else if (screen === SCREEN_PAUSED) {
      overlay('PAUSED', ['Press P or SPACE to keep flying.'], '#ffd166');
    } else if (screen === SCREEN_WIN) {
      overlay('SECTOR SURVEYED!', [
        `All ${SITES_TO_WIN} sites charted. Final credits: ${Math.round(state.credits)}   •   Best: ${Math.round(Math.max(best, state.credits))} cr`,
        `Mission time T+${Math.floor(state.time / 60)}:${Math.floor(state.time % 60).toString().padStart(2, '0')}   •   Ore mined: ${state.oreMined}`,
        '',
        'Press SPACE or click to fly another sector',
      ], '#7dffab', 0.62);
    } else if (screen === SCREEN_OVER) {
      overlay('MISSION LOST', [
        `${state.overReason}.`,
        `Sites surveyed: ${state.surveyed}/${SITES_TO_WIN}   •   Credits: ${Math.round(state.credits)}   •   Best: ${Math.round(best)} cr`,
        '',
        'Press SPACE or click to try again',
      ], '#ff6b6b', 0.62);
    }
  }

  return { draw, screenToWorld };
}

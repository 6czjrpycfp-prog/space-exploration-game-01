// STARLIGHT SURVEY — the renderer. One canvas, one logical 1280 x 720 frame, scaled to the
// window; the camera follows the ship across the star system. Everything is drawn in code:
// gradients, shapes and text — no image files, no network.
import { CACHE, FONT, PALETTE, PLANETS, SHIP, STAR, STATION, VIEW, WORLD } from './config.js';
import { createRandom } from './random.js';
import { rankFor } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_WIN = 'win';
export const SCREEN_OVER = 'over';

const FAR_STARS = [];
{
  const r = createRandom(20261204);
  for (let i = 0; i < 220; i += 1) FAR_STARS.push({ x: r.next() * VIEW.width, y: r.next() * VIEW.height, s: r.range(0.5, 1.6), tw: r.next() * 6.28 });
}
const NEAR_STARS = [];
{
  const r = createRandom(777);
  for (let i = 0; i < 260; i += 1) NEAR_STARS.push({ x: r.next() * WORLD.width, y: r.next() * WORLD.height, s: r.range(0.6, 2), tw: r.next() * 6.28 });
}

function wrapText(ctx, text, maxWidth) {
  const words = text.split(' ');
  const lines = [];
  let line = '';
  for (const w of words) {
    const test = line ? `${line} ${w}` : w;
    if (ctx.measureText(test).width > maxWidth && line) { lines.push(line); line = w; }
    else line = test;
  }
  if (line) lines.push(line);
  return lines;
}

function bar(ctx, x, y, w, h, frac, color, label) {
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = color;
  ctx.fillRect(x + 1, y + 1, Math.max(0, (w - 2) * Math.min(1, Math.max(0, frac))), h - 2);
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 1;
  ctx.strokeRect(x + 0.5, y + 0.5, w, h);
  if (label) {
    ctx.fillStyle = '#fff';
    ctx.font = `bold 10px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, x + 5, y + h / 2 + 0.5);
  }
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  let scale = 1;
  let offsetX = 0;
  let offsetY = 0;

  function resize() {
    const w = canvas.clientWidth || window.innerWidth;
    const h = canvas.clientHeight || window.innerHeight;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    scale = Math.min(canvas.width / VIEW.width, canvas.height / VIEW.height);
    offsetX = (canvas.width - VIEW.width * scale) / 2;
    offsetY = (canvas.height - VIEW.height * scale) / 2;
  }
  window.addEventListener('resize', resize);
  resize();

  function camera(state) {
    const s = state.ship;
    let cx = s.x - VIEW.width / 2;
    let cy = s.y - VIEW.height / 2;
    cx = Math.max(0, Math.min(WORLD.width - VIEW.width, cx));
    cy = Math.max(0, Math.min(WORLD.height - VIEW.height, cy));
    if (state.shake > 0) {
      cx += (Math.random() - 0.5) * state.shake;
      cy += (Math.random() - 0.5) * state.shake;
    }
    return { x: cx, y: cy };
  }

  function drawStarfield(cam, time) {
    ctx.fillStyle = PALETTE.backdrop;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    // Far layer: tiled in screen space, drifts slowly with the camera (parallax).
    for (const st of FAR_STARS) {
      const x = (((st.x - cam.x * 0.15) % VIEW.width) + VIEW.width) % VIEW.width;
      const y = (((st.y - cam.y * 0.15) % VIEW.height) + VIEW.height) % VIEW.height;
      ctx.globalAlpha = 0.35 + 0.3 * Math.sin(time * 1.5 + st.tw);
      ctx.fillStyle = '#cdd8ff';
      ctx.fillRect(x, y, st.s, st.s);
    }
    // Near layer: fixed in world space.
    for (const st of NEAR_STARS) {
      const x = st.x - cam.x;
      const y = st.y - cam.y;
      if (x < -4 || x > VIEW.width + 4 || y < -4 || y > VIEW.height + 4) continue;
      ctx.globalAlpha = 0.5 + 0.5 * Math.sin(time * 2 + st.tw);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(x, y, st.s, st.s);
    }
    ctx.globalAlpha = 1;
  }

  function drawStar(cam, flare) {
    const x = STAR.x - cam.x;
    const y = STAR.y - cam.y;
    if (x < -700 || x > VIEW.width + 700 || y < -700 || y > VIEW.height + 700) return;
    const glow = ctx.createRadialGradient(x, y, 10, x, y, STAR.radius * 3.2);
    glow.addColorStop(0, 'rgba(255, 214, 120, 0.9)');
    glow.addColorStop(0.35, 'rgba(255, 150, 60, 0.35)');
    glow.addColorStop(1, 'rgba(255, 120, 40, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(x, y, STAR.radius * 3.2, 0, Math.PI * 2); ctx.fill();
    const body = ctx.createRadialGradient(x - 30, y - 30, 10, x, y, STAR.radius);
    body.addColorStop(0, '#fff3c4');
    body.addColorStop(0.55, '#ffc94d');
    body.addColorStop(1, '#ff7a2e');
    ctx.fillStyle = body;
    ctx.beginPath(); ctx.arc(x, y, STAR.radius, 0, Math.PI * 2); ctx.fill();
    // Radiation zone.
    const rad = flare.phase === 'flare' ? STAR.flareRadiation : STAR.radiation;
    ctx.strokeStyle = flare.phase === 'flare' ? 'rgba(255, 80, 60, 0.75)' : 'rgba(255, 150, 80, 0.28)';
    ctx.setLineDash([10, 8]);
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(x, y, rad, 0, Math.PI * 2); ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = 'rgba(255, 190, 120, 0.85)';
    ctx.font = `bold 12px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText('HELIOS PRIME', x, y + STAR.radius + 20);
  }

  function drawPlanet(cam, p, time) {
    const x = p.x - cam.x;
    const y = p.y - cam.y;
    if (x < -p.radius - 120 || x > VIEW.width + p.radius + 120 || y < -p.radius - 120 || y > VIEW.height + p.radius + 120) return;
    if (p.ring) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(-0.35);
      ctx.strokeStyle = 'rgba(216, 162, 74, 0.75)';
      ctx.lineWidth = 7;
      ctx.beginPath(); ctx.ellipse(0, 0, p.radius * 1.7, p.radius * 0.42, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
    }
    const g = ctx.createRadialGradient(x - p.radius * 0.35, y - p.radius * 0.35, p.radius * 0.1, x, y, p.radius);
    g.addColorStop(0, p.color);
    g.addColorStop(1, p.color2);
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(x, y, p.radius, 0, Math.PI * 2); ctx.fill();
    // Surface detail: a few darker patches that drift slowly.
    ctx.fillStyle = 'rgba(0, 0, 0, 0.18)';
    for (let i = 0; i < 3; i += 1) {
      const a = time * 0.05 + i * 2.1;
      ctx.beginPath();
      ctx.arc(x + Math.cos(a) * p.radius * 0.45, y + Math.sin(a * 1.3) * p.radius * 0.4, p.radius * 0.28, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = p.scanned ? 'rgba(111, 227, 216, 0.9)' : 'rgba(255, 255, 255, 0.35)';
    ctx.lineWidth = p.scanned ? 2.5 : 1.5;
    ctx.beginPath(); ctx.arc(x, y, p.radius + 3, 0, Math.PI * 2); ctx.stroke();
    // Scan range ring while this planet is the scan target.
    ctx.fillStyle = '#fff';
    ctx.font = `bold 13px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText(p.name, x, y + p.radius + 18);
    ctx.font = `11px ${FONT}`;
    ctx.fillStyle = p.scanned ? PALETTE.accent : PALETTE.gold;
    ctx.fillText(p.scanned ? '✓ SURVEYED' : `${p.type.toUpperCase()} — UNSURVEYED`, x, y + p.radius + 34);
  }

  function drawStation(cam, time) {
    const x = STATION.x - cam.x;
    const y = STATION.y - cam.y;
    if (x < -120 || x > VIEW.width + 120 || y < -120 || y > VIEW.height + 120) return;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(time * 0.15);
    ctx.strokeStyle = PALETTE.station;
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(0, 0, STATION.radius, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.arc(0, 0, STATION.radius * 0.55, 0, Math.PI * 2); ctx.stroke();
    for (let i = 0; i < 4; i += 1) {
      const a = (i * Math.PI) / 2;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * STATION.radius * 0.55, Math.sin(a) * STATION.radius * 0.55);
      ctx.lineTo(Math.cos(a) * STATION.radius, Math.sin(a) * STATION.radius);
      ctx.stroke();
    }
    ctx.restore();
    ctx.fillStyle = '#fff';
    ctx.font = `bold 13px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText('MERIDIAN STATION', x, y + STATION.radius + 18);
    ctx.font = `11px ${FONT}`;
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText('DOCK TO REFUEL + REPAIR', x, y + STATION.radius + 34);
  }

  function drawShip(cam, state) {
    const s = state.ship;
    const x = s.x - cam.x;
    const y = s.y - cam.y;
    ctx.save();
    ctx.translate(x, y);
    if (s.invuln > 0 && Math.floor(state.time * 12) % 2 === 0) ctx.globalAlpha = 0.35;
    ctx.rotate(s.angle);
    if (s.thrusting) {
      const f = 14 + Math.random() * 10;
      ctx.fillStyle = '#ffb347';
      ctx.beginPath();
      ctx.moveTo(-12, -6); ctx.lineTo(-12 - f, 0); ctx.lineTo(-12, 6); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#ffe08a';
      ctx.beginPath();
      ctx.moveTo(-12, -3.5); ctx.lineTo(-12 - f * 0.55, 0); ctx.lineTo(-12, 3.5); ctx.closePath(); ctx.fill();
    }
    ctx.fillStyle = '#dfe9ff';
    ctx.strokeStyle = '#5d7ea6';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(18, 0); ctx.lineTo(-12, -11); ctx.lineTo(-7, 0); ctx.lineTo(-12, 11); ctx.closePath();
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#6fe3d8';
    ctx.beginPath(); ctx.arc(4, 0, 4, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    // Scan beam + progress ring on the target planet.
    const t = state.scanTarget;
    if (t) {
      const px = t.x - cam.x;
      const py = t.y - cam.y;
      ctx.strokeStyle = 'rgba(111, 227, 216, 0.55)';
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 6]);
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(px, py); ctx.stroke();
      ctx.setLineDash([]);
      ctx.strokeStyle = PALETTE.accent;
      ctx.lineWidth = 5;
      ctx.beginPath(); ctx.arc(px, py, t.radius + 12, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * t.progress); ctx.stroke();
      ctx.fillStyle = PALETTE.accent;
      ctx.font = `bold 14px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillText(`SCANNING ${t.name} — ${Math.floor(t.progress * 100)}%`, px, py - t.radius - 22);
    }
  }

  function drawAsteroid(cam, a) {
    const x = a.x - cam.x;
    const y = a.y - cam.y;
    if (x < -60 || x > VIEW.width + 60 || y < -60 || y > VIEW.height + 60) return;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(a.rot);
    ctx.fillStyle = '#8a7a68';
    ctx.strokeStyle = '#5d5044';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = 0; i < 8; i += 1) {
      const ang = (i / 8) * Math.PI * 2;
      const r = a.radius * (0.8 + 0.25 * Math.sin(a.seed * 20 + i * 2.7));
      if (i === 0) ctx.moveTo(Math.cos(ang) * r, Math.sin(ang) * r);
      else ctx.lineTo(Math.cos(ang) * r, Math.sin(ang) * r);
    }
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath(); ctx.arc(-a.radius * 0.25, -a.radius * 0.2, a.radius * 0.25, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  function drawCaches(cam, state) {
    for (const c of state.caches) {
      const x = c.x - cam.x;
      const y = c.y - cam.y;
      if (x < -30 || x > VIEW.width + 30 || y < -30 || y > VIEW.height + 30) continue;
      const pulse = 1 + 0.15 * Math.sin(state.time * 5 + c.x);
      ctx.fillStyle = c.kind === 'ore' ? PALETTE.ore : c.kind === 'he3' ? PALETTE.he3 : PALETTE.data;
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 1.5;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(Math.PI / 4);
      ctx.fillRect(-7 * pulse, -7 * pulse, 14 * pulse, 14 * pulse);
      ctx.strokeRect(-7 * pulse, -7 * pulse, 14 * pulse, 14 * pulse);
      ctx.restore();
      ctx.fillStyle = '#fff';
      ctx.font = `bold 10px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillText(`+${c.amount}`, x, y - 14);
    }
  }

  function drawParticles(cam, state) {
    for (const p of state.particles) {
      const x = p.x - cam.x;
      const y = p.y - cam.y;
      if (x < 0 || x > VIEW.width || y < 0 || y > VIEW.height) continue;
      ctx.globalAlpha = Math.max(0, p.life / p.max);
      ctx.fillStyle = p.color;
      ctx.beginPath(); ctx.arc(x, y, p.size, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function drawNav(cam, state) {
    if (!state.nav) return;
    const x = state.nav.x - cam.x;
    const y = state.nav.y - cam.y;
    ctx.strokeStyle = 'rgba(111, 227, 216, 0.8)';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(x, y, 12 + 3 * Math.sin(state.time * 4), 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x - 18, y); ctx.lineTo(x - 6, y);
    ctx.moveTo(x + 6, y); ctx.lineTo(x + 18, y);
    ctx.moveTo(x, y - 18); ctx.lineTo(x, y - 6);
    ctx.moveTo(x, y + 6); ctx.lineTo(x, y + 18);
    ctx.stroke();
  }

  function drawHud(state, screen) {
    const s = state.ship;
    const rank = rankFor(state.discoveries);
    // Top bar.
    ctx.fillStyle = PALETTE.panel;
    ctx.fillRect(0, 0, VIEW.width, 54);
    ctx.strokeStyle = PALETTE.panelBorder;
    ctx.beginPath(); ctx.moveTo(0, 54.5); ctx.lineTo(VIEW.width, 54.5); ctx.stroke();
    ctx.fillStyle = PALETTE.accent;
    ctx.font = `bold 17px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('STARLIGHT SURVEY', 14, 18);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `11px ${FONT}`;
    ctx.fillText(`${rank.name}  ·  SURVEY ${state.discoveries}/8`, 14, 40);
    // Resources.
    const res = [
      { label: 'ORE', value: state.resources.ore, color: PALETTE.ore },
      { label: 'HE-3', value: state.resources.he3, color: PALETTE.he3 },
      { label: 'DATA', value: state.resources.data, color: PALETTE.data },
    ];
    let rx = 330;
    for (const r of res) {
      ctx.fillStyle = r.color;
      ctx.beginPath(); ctx.arc(rx + 6, 27, 6, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = PALETTE.text;
      ctx.font = `bold 15px ${FONT}`;
      ctx.fillText(`${r.label} ${r.value}`, rx + 18, 27);
      rx += 118;
    }
    ctx.fillStyle = PALETTE.gold;
    ctx.font = `bold 15px ${FONT}`;
    ctx.fillText(`SCORE ${state.score}`, rx + 8, 27);
    // Fuel + hull bars.
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `bold 11px ${FONT}`;
    ctx.fillText('FUEL', 1010, 18);
    bar(ctx, 1050, 10, 150, 14, s.fuel / SHIP.fuelMax, s.fuel < 25 ? PALETTE.danger : PALETTE.fuel, s.fuel < 25 && Math.floor(state.time * 4) % 2 === 0 ? 'LOW!' : '');
    ctx.fillText('HULL', 1010, 40);
    bar(ctx, 1050, 32, 150, 14, s.hull / SHIP.hullMax, s.hull < 30 ? PALETTE.danger : PALETTE.hull, '');
    // Rank progress bar.
    const next = rankFor(state.discoveries + 1) === rank ? null : rank;
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `11px ${FONT}`;
    ctx.textAlign = 'left';
    // Objective line.
    ctx.fillStyle = state.discoveries >= 8 ? PALETTE.accent : PALETTE.text;
    ctx.font = `bold 13px ${FONT}`;
    ctx.fillText(state.discoveries >= 8 ? 'ALL WORLDS SURVEYED — DOCK AT MERIDIAN STATION TO COMPLETE THE MISSION' : `OBJECTIVE: SURVEY ALL 8 WORLDS — ${state.discoveries}/8 DONE`, 14, 72);
    // Flare banner.
    if (state.flare.phase === 'warn' || state.flare.phase === 'flare') {
      const warn = state.flare.phase === 'warn';
      ctx.fillStyle = warn ? 'rgba(242, 201, 76, 0.9)' : 'rgba(255, 93, 93, 0.92)';
      ctx.fillRect(VIEW.width / 2 - 260, 62, 520, 26);
      ctx.fillStyle = '#1a1206';
      ctx.font = `bold 13px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillText(warn ? '⚠ SOLAR FLARE INCOMING — CLEAR OF THE STAR ⚠' : '☀ SOLAR FLARE — RADIATION ZONE LETHAL ☀', VIEW.width / 2, 75);
      ctx.textAlign = 'left';
    }
    // Toast.
    if (state.toastT > 0) {
      ctx.globalAlpha = Math.min(1, state.toastT);
      ctx.fillStyle = PALETTE.gold;
      ctx.font = `bold 22px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillText(state.toast, VIEW.width / 2, 130);
      ctx.textAlign = 'left';
      ctx.globalAlpha = 1;
    }
    // Docked note.
    if (state.docked && screen === SCREEN_PLAY) {
      ctx.fillStyle = PALETTE.accent;
      ctx.font = `bold 14px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillText('DOCKED — REFUELLING + REPAIRING', VIEW.width / 2, VIEW.height - 170);
      ctx.textAlign = 'left';
    }
    drawLog(state);
    drawMinimap(state);
  }

  function drawLog(state) {
    const x = 984;
    const y = 96;
    const w = 282;
    ctx.fillStyle = PALETTE.panel;
    ctx.fillRect(x, y, w, 296);
    ctx.strokeStyle = PALETTE.panelBorder;
    ctx.strokeRect(x + 0.5, y + 0.5, w, 296);
    ctx.fillStyle = PALETTE.accent;
    ctx.font = `bold 13px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('DISCOVERY LOG', x + 12, y + 16);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `11px ${FONT}`;
    ctx.fillText(`${state.discoveries}/8 WORLDS  ·  ${state.pickups} CACHES`, x + 12, y + 34);
    const entries = state.log.slice(-6);
    let ly = y + 52;
    ctx.font = `12px ${FONT}`;
    for (const e of entries) {
      const color = e.kind === 'scan' ? PALETTE.accent : e.kind === 'bad' ? PALETTE.danger : e.kind === 'warn' ? PALETTE.gold : e.kind === 'rank' ? PALETTE.gold : PALETTE.text;
      ctx.fillStyle = color;
      const lines = wrapText(ctx, e.text, w - 24);
      for (const line of lines.slice(0, 2)) {
        ctx.fillText(line, x + 12, ly);
        ly += 15;
      }
      ly += 5;
      if (ly > y + 288) break;
    }
    ctx.textBaseline = 'alphabetic';
  }

  function drawMinimap(state) {
    const x = VIEW.width - 220;
    const y = VIEW.height - 158;
    const w = 208;
    const h = 146;
    ctx.fillStyle = PALETTE.panel;
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = PALETTE.panelBorder;
    ctx.strokeRect(x + 0.5, y + 0.5, w, h);
    const sx = w / WORLD.width;
    const sy = h / WORLD.height;
    const px = (wx) => x + wx * sx;
    const py = (wy) => y + wy * sy;
    // Star.
    ctx.fillStyle = '#ffc94d';
    ctx.beginPath(); ctx.arc(px(STAR.x), py(STAR.y), 6, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(255,150,80,0.4)';
    ctx.beginPath(); ctx.arc(px(STAR.x), py(STAR.y), STAR.radiation * sx, 0, Math.PI * 2); ctx.stroke();
    // Station.
    ctx.fillStyle = PALETTE.station;
    ctx.fillRect(px(STATION.x) - 4, py(STATION.y) - 4, 8, 8);
    // Planets.
    for (const p of state.planets) {
      ctx.fillStyle = p.scanned ? p.color : '#22304a';
      ctx.strokeStyle = p.scanned ? '#fff' : p.color;
      ctx.lineWidth = 1;
      ctx.beginPath(); ctx.arc(px(p.x), py(p.y), p.scanned ? 5 : 4, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    }
    // Ship + view rect.
    const s = state.ship;
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.arc(px(s.x), py(s.y), 3.5, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.strokeRect(px(s.x - VIEW.width / 2), py(s.y - VIEW.height / 2), VIEW.width * sx, VIEW.height * sy);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `10px ${FONT}`;
    ctx.fillText('HELIOS SYSTEM', x + 6, y + h - 6);
  }

  function overlay(title, lines, accent) {
    ctx.fillStyle = 'rgba(3, 6, 14, 0.82)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    // A solid card behind the text, so the world behind (station, planets) never
    // shows through the words.
    const cardW = 820;
    const cardH = 150 + lines.length * 28;
    const cardX = (VIEW.width - cardW) / 2;
    const cardY = 190;
    ctx.fillStyle = 'rgba(8, 14, 28, 0.95)';
    ctx.fillRect(cardX, cardY, cardW, cardH);
    ctx.strokeStyle = PALETTE.panelBorder;
    ctx.lineWidth = 1.5;
    ctx.strokeRect(cardX + 0.5, cardY + 0.5, cardW, cardH);
    ctx.fillStyle = accent || PALETTE.text;
    ctx.font = `bold 44px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText(title, VIEW.width / 2, cardY + 66);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `17px ${FONT}`;
    let y = cardY + 112;
    for (const line of lines) {
      ctx.fillText(line, VIEW.width / 2, y);
      y += 28;
    }
    ctx.textAlign = 'left';
  }

  function draw(state, screen, best) {
    resize();
    ctx.setTransform(scale, 0, 0, scale, offsetX, offsetY);
    const cam = camera(state);
    drawStarfield(cam, state.time);
    drawStar(cam, state.flare);
    for (const p of state.planets) drawPlanet(cam, p, state.time);
    drawStation(cam, state.time);
    for (const a of state.asteroids) drawAsteroid(cam, a);
    drawCaches(cam, state);
    drawNav(cam, state);
    drawShip(cam, state);
    drawParticles(cam, state);

    if (screen === SCREEN_PLAY || screen === SCREEN_PAUSED) drawHud(state, screen);

    if (screen === SCREEN_TITLE) {
      ctx.fillStyle = 'rgba(3, 6, 14, 0.55)';
      ctx.fillRect(0, 0, VIEW.width, VIEW.height);
      ctx.fillStyle = PALETTE.accent;
      ctx.font = `bold 56px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillText('STARLIGHT SURVEY', VIEW.width / 2, 210);
      ctx.fillStyle = PALETTE.text;
      ctx.font = `19px ${FONT}`;
      ctx.fillText('Chart the Helios system. Survey all 8 worlds. Come home.', VIEW.width / 2, 252);
      ctx.font = `16px ${FONT}`;
      ctx.fillStyle = PALETTE.muted;
      const lines = [
        'W A S D / ← ↑ ↓ → — thrust & steer      Click — set a nav beacon',
        'Hold E, SPACE or mouse — SCAN a planet when close and slow',
        'Collect glowing caches · Dock at Meridian Station to refuel & repair',
        'Beware asteroids and solar flares — the star bites.',
      ];
      let y = 310;
      for (const line of lines) { ctx.fillText(line, VIEW.width / 2, y); y += 28; }
      ctx.fillStyle = PALETTE.gold;
      ctx.font = `bold 20px ${FONT}`;
      ctx.fillText('PRESS SPACE OR CLICK TO LAUNCH', VIEW.width / 2, 470);
      if (best > 0) {
        ctx.fillStyle = PALETTE.muted;
        ctx.font = `15px ${FONT}`;
        ctx.fillText(`BEST SCORE ${best}`, VIEW.width / 2, 505);
      }
      ctx.textAlign = 'left';
    } else if (screen === SCREEN_PAUSED) {
      overlay('PAUSED', ['P or Esc — resume', 'M — sound on/off', 'R — restart mission'], PALETTE.text);
    } else if (screen === SCREEN_WIN) {
      const mins = Math.floor(state.time / 60);
      const secs = Math.floor(state.time % 60);
      overlay('MISSION COMPLETE', [
        `All 8 worlds surveyed in ${mins}:${String(secs).padStart(2, '0')} — the Helios atlas is yours.`,
        `ORE ${state.resources.ore}   HE-3 ${state.resources.he3}   DATA ${state.resources.data}   CACHES ${state.pickups}`,
        `SCORE ${state.score}   ·   BEST ${Math.max(best, state.score)}`,
        'Press R or SPACE to fly again',
      ], PALETTE.accent);
    } else if (screen === SCREEN_OVER) {
      overlay('SHIP LOST', [
        state.overReason,
        `Surveyed ${state.discoveries}/8 worlds  ·  Score ${state.score}  ·  Best ${Math.max(best, state.score)}`,
        'Press R or SPACE to try again',
      ], PALETTE.danger);
    }
  }

  return { draw, camera };
}

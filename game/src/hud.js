// In-flight HUD and the brass-and-ink instrument panel. No bitmaps: every dial, tick, heart and
// keycap is drawn here so the whole interface stays in the same hand-made palette as the world.
import { HULL_MAX, RING_COUNT, RUNWAY, SPEED, WIDTH, HEIGHT } from './config.js';
import { project } from './camera.js';
import { clamp } from './world.js';

const SERIF = '"Palatino Linotype", "Book Antiqua", Georgia, serif';
const UI = '"Trebuchet MS", "Segoe UI", sans-serif';
const MONO = 'Consolas, "Cascadia Mono", monospace';

const CREAM = '#fff1d6';
const GOLD = '#f4c66d';
const CORAL = '#ff8566';
const TEAL = '#7fe0d3';

function font(ctx, weight, size, family, spacing) {
  ctx.font = `${weight} ${size}px ${family}`;
  if (spacing !== undefined) {
    try { ctx.letterSpacing = `${spacing}px`; } catch (e) { /* older canvas */ }
  }
}

function text(ctx, str, x, y, { weight = 600, size = 12, family = UI, color = CREAM, align = 'left', spacing = 0, alpha = 1, stroke } = {}) {
  ctx.save();
  font(ctx, weight, size, family, spacing);
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  if (stroke) {
    ctx.lineWidth = stroke;
    ctx.strokeStyle = 'rgba(10,8,12,0.75)';
    ctx.lineJoin = 'round';
    ctx.strokeText(str, x, y);
  }
  ctx.fillStyle = color;
  ctx.globalAlpha *= alpha;
  ctx.fillText(str, x, y);
  ctx.restore();
}

function line(ctx, x0, y0, x1, y1, color, lw = 1) {
  ctx.strokeStyle = color;
  ctx.lineWidth = lw;
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.lineTo(x1, y1);
  ctx.stroke();
}

function heart(ctx, x, y, s, filled, alpha = 1) {
  ctx.save();
  ctx.translate(x, y);
  ctx.globalAlpha = alpha;
  ctx.beginPath();
  ctx.moveTo(0, s * 0.42);
  ctx.bezierCurveTo(-s * 0.62, s * 0.02, -s * 0.58, -s * 0.58, -s * 0.24, -s * 0.58);
  ctx.bezierCurveTo(-s * 0.08, -s * 0.58, 0, -s * 0.44, 0, -s * 0.3);
  ctx.bezierCurveTo(0, -s * 0.44, s * 0.08, -s * 0.58, s * 0.24, -s * 0.58);
  ctx.bezierCurveTo(s * 0.58, -s * 0.58, s * 0.62, s * 0.02, 0, s * 0.42);
  ctx.closePath();
  if (filled) {
    ctx.fillStyle = '#ff7261';
    ctx.shadowColor = 'rgba(255,100,80,0.75)';
    ctx.shadowBlur = 9;
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = 'rgba(60,20,22,0.55)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,220,190,0.55)';
    ctx.beginPath();
    ctx.ellipse(-s * 0.26, -s * 0.3, s * 0.13, s * 0.2, -0.5, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.strokeStyle = 'rgba(255,236,208,0.32)';
    ctx.lineWidth = 1.4;
    ctx.stroke();
  }
  ctx.restore();
}

function lantern(ctx, x, y, s, alpha = 1) {
  ctx.save();
  ctx.translate(x, y);
  ctx.globalAlpha = alpha;
  ctx.strokeStyle = GOLD;
  ctx.lineWidth = 1.7;
  ctx.beginPath();
  ctx.arc(0, 0, s, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = CORAL;
  ctx.beginPath();
  ctx.arc(0, 0, s * 0.44, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffe0a0';
  ctx.beginPath();
  ctx.arc(0, -s * 0.08, s * 0.18, 0, Math.PI * 2);
  ctx.fill();
  for (let i = 0; i < 4; i++) {
    const a = i * Math.PI / 2 + Math.PI / 4;
    ctx.strokeStyle = 'rgba(244,198,109,0.75)';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * s * 1.45, Math.sin(a) * s * 1.45);
    ctx.lineTo(Math.cos(a) * s * 1.85, Math.sin(a) * s * 1.85);
    ctx.stroke();
  }
  ctx.restore();
}

// ---------------------------------------------------------------- top strip
function drawTop(ctx, flight, world, t, best) {
  // A soft ink veil under the top strip keeps the timer and score legible when a bright gate hoop
  // sweeps behind them.
  ctx.save();
  const veil = ctx.createLinearGradient(0, 0, 0, 118);
  veil.addColorStop(0, 'rgba(6,7,11,0.58)');
  veil.addColorStop(0.62, 'rgba(6,7,11,0.3)');
  veil.addColorStop(1, 'rgba(6,7,11,0)');
  ctx.fillStyle = veil;
  ctx.fillRect(0, 0, WIDTH, 118);
  // A focused pool of shade behind the clock keeps it crisp when a bright hoop or the low sun
  // passes directly behind the top-centre strip.
  const pool = ctx.createRadialGradient(WIDTH / 2, 58, 8, WIDTH / 2, 58, 235);
  pool.addColorStop(0, 'rgba(6,7,11,0.62)');
  pool.addColorStop(0.45, 'rgba(6,7,11,0.4)');
  pool.addColorStop(1, 'rgba(6,7,11,0)');
  ctx.fillStyle = pool;
  ctx.fillRect(WIDTH / 2 - 235, 0, 470, 168);
  ctx.restore();

  // Brand.
  lantern(ctx, 62, 45, 8.5);
  text(ctx, 'EMBERLINE', 82, 51, { weight: 700, size: 19, family: UI, spacing: 5, color: CREAM });
  text(ctx, 'THE LAST MAIL RUN', 83, 66, { weight: 600, size: 8.5, spacing: 3.2, color: 'rgba(244,198,109,0.8)' });

  // Score.
  text(ctx, 'SCORE', 60, 98, { size: 9, spacing: 2.6, color: 'rgba(255,241,214,0.55)' });
  const scoreStr = String(Math.round(flight.score)).padStart(5, '0');
  text(ctx, scoreStr, 58, 134, { weight: 700, size: 43, family: SERIF, color: CREAM, stroke: 5 });
  text(ctx, 'BEST', 61, 155, { size: 8.5, spacing: 2.2, color: 'rgba(255,241,214,0.48)' });
  text(ctx, String(Math.max(best, Math.round(flight.score))).padStart(5, '0'), 99, 155, { size: 10.5, family: MONO, color: 'rgba(255,241,214,0.78)' });

  // Gate pips.
  const next = world.rings.find((r) => !r.result);
  const py = 170;
  for (let i = 0; i < world.rings.length; i++) {
    const ring = world.rings[i];
    const x = 60 + i * 16;
    let c = 'rgba(255,241,214,0.16)';
    if (ring.result === 'perfect') c = GOLD;
    else if (ring.result === 'good') c = '#e8b46c';
    else if (ring.result === 'edge') c = '#e08a5c';
    else if (ring.result === 'graze') c = '#b96a54';
    else if (ring.result === 'missed') c = '#57404a';
    else if (ring === next) c = `rgba(255,241,214,${0.55 + 0.35 * Math.sin(t * 3.2)})`;
    ctx.fillStyle = c;
    ctx.beginPath();
    ctx.roundRect(x, py, 11, 4, 2);
    ctx.fill();
  }
  text(ctx, `GATES ${flight.ringsPassed}/${RING_COUNT}`, 60, 194, { size: 9, spacing: 2.4, color: 'rgba(255,241,214,0.62)' });
  if (flight.combo > 0) {
    const mult = 1 + 0.25 * Math.min(flight.combo - 1, 4);
    text(ctx, `CHAIN ×${mult.toFixed(2)}`, 60, 214, { weight: 700, size: 11, spacing: 1.6, color: GOLD });
  }

  // Timer, top centre.
  const time = Math.max(0, flight.timeLeft);
  const mm = Math.floor(time / 60), ss = Math.floor(time % 60);
  const urgent = time < 12;
  text(ctx, 'DUSK REMAINING', WIDTH / 2, 45, { size: 9, spacing: 3, align: 'center', color: 'rgba(255,241,214,0.55)' });
  text(ctx, `${mm}:${String(ss).padStart(2, '0')}`, WIDTH / 2, 80, {
    weight: 600, size: 34, family: MONO, align: 'center',
    color: urgent ? CORAL : CREAM, stroke: 4,
  });
  // Thin time bar.
  const bw = 150, bx = WIDTH / 2 - bw / 2, by = 92;
  ctx.fillStyle = 'rgba(255,241,214,0.14)';
  ctx.beginPath(); ctx.roundRect(bx, by, bw, 3, 1.5); ctx.fill();
  const frac = clamp(time / 86, 0, 1);
  const bg = ctx.createLinearGradient(bx, 0, bx + bw, 0);
  bg.addColorStop(0, CORAL);
  bg.addColorStop(0.55, GOLD);
  bg.addColorStop(1, '#ffe8b8');
  ctx.fillStyle = bg;
  ctx.beginPath(); ctx.roundRect(bx, by, Math.max(2, bw * frac), 3, 1.5); ctx.fill();
  // Tiny end ticks.
  for (const tx of [bx - 6, bx + bw + 6]) {
    ctx.strokeStyle = 'rgba(255,241,214,0.3)';
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(tx, by - 3); ctx.lineTo(tx, by + 6); ctx.stroke();
  }

  // Hull, top right.
  text(ctx, 'HULL', 1116, 49, { size: 9, spacing: 2.6, align: 'right', color: 'rgba(255,241,214,0.55)' });
  for (let i = 0; i < HULL_MAX; i++) {
    heart(ctx, 1148 + i * 29, 53, 9.5, i < flight.health, 1);
  }
  if (flight.combo > 0) {
    const mult = 1 + 0.25 * Math.min(flight.combo - 1, 4);
    text(ctx, `CHAIN ×${mult.toFixed(2)}`, 1196, 86, { weight: 700, size: 11, spacing: 1.6, align: 'right', color: GOLD });
    text(ctx, flight.combo >= 2 ? `${flight.combo} CLEAN GATES` : 'CLEAN GATE', 1196, 102, { size: 8, spacing: 2, align: 'right', color: 'rgba(255,241,214,0.5)' });
  }
}

// ---------------------------------------------------------------- target lock / reticle
function drawReticle(ctx, flight, world, view, t) {
  const next = world.rings.find((r) => !r.result);
  const target = next || { x: RUNWAY.x, y: 2.4, z: RUNWAY.z0 };
  const dx = target.x - flight.x, dz = target.z - flight.z;
  const dist = Math.hypot(dx, dz);
  const isField = !next;
  const label = isField ? 'LANTERN FIELD' : `GATE ${String(next.index + 1).padStart(2, '0')}`;

  let p = project(view, target.x, target.y, target.z);
  let onScreen = p && p.x > 90 && p.x < WIDTH - 90 && p.y > 96 && p.y < 560;
  let sx, sy;
  let edge = null;
  if (onScreen) {
    sx = p.x; sy = p.y;
  } else {
    // Direction on screen, clamped to a comfortable ring around the centre.
    let vx, vy;
    if (p) {
      vx = p.x - WIDTH / 2; vy = p.y - HEIGHT * 0.46;
    } else {
      const bearing = Math.atan2(dx, dz) - view.yaw;
      const elev = Math.atan2(target.y - flight.y, Math.max(1, Math.hypot(dx, dz)));
      vx = Math.tan(bearing) * 600;
      vy = -Math.tan(elev - view.pitch) * 600;
    }
    const len = Math.hypot(vx, vy) || 1;
    const maxR = 230;
    const k = Math.min(1, maxR / len);
    sx = WIDTH / 2 + vx * k;
    sy = HEIGHT * 0.46 + vy * k;
    if (len <= maxR) { sx = WIDTH / 2 + vx; sy = HEIGHT * 0.46 + vy; }
    edge = Math.atan2(vy, vx);
  }

  const color = isField ? '#9ff0d8' : 'rgba(255,241,214,0.82)';
  ctx.save();
  ctx.translate(sx, sy);
  if (edge === null) {
    // Corner brackets with a slow breathing.
    const r = 34 + Math.sin(t * 2.2) * 2;
    const len = 9;
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.6;
    ctx.lineCap = 'round';
    for (const [ox, oy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      ctx.beginPath();
      ctx.moveTo(ox * r, oy * r - oy * len);
      ctx.lineTo(ox * r, oy * r);
      ctx.lineTo(ox * r - ox * len, oy * r);
      ctx.stroke();
    }
    // tiny centre cross
    ctx.strokeStyle = 'rgba(255,241,214,0.45)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(-4, 0); ctx.lineTo(4, 0);
    ctx.moveTo(0, -4); ctx.lineTo(0, 4);
    ctx.stroke();
  } else {
    // Edge chevron pointing toward the target.
    ctx.rotate(edge);
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(14, 0); ctx.lineTo(-6, -7); ctx.lineTo(-2, 0); ctx.lineTo(-6, 7);
    ctx.closePath();
    ctx.fill();
    ctx.rotate(-edge);
  }
  ctx.restore();

  // Target label above the lock (or below the chevron for the field).
  const ly = edge === null ? sy - (isField ? 80 : 50) : sy - 13;
  text(ctx, `${label}  ·  ${Math.round(dist)} m`, sx, ly, {
    size: 10, spacing: 2.2, align: 'center', color, stroke: 3,
  });
  if (isField && edge === null) {
    text(ctx, flight.gear ? 'GEAR DOWN — FOLLOW THE LAMPS' : 'GEAR UP — PRESS G', sx, sy + 52, {
      size: 9.5, spacing: 2, align: 'center',
      color: flight.gear ? '#a8f0da' : `rgba(255,170,120,${0.65 + 0.35 * Math.sin(t * 5)})`, stroke: 3,
    });
  }
}

// ---------------------------------------------------------------- instrument panel
function drawDialBezel(ctx, cx, cy, r) {
  ctx.save();
  const g = ctx.createLinearGradient(cx - r, cy - r, cx + r, cy + r);
  g.addColorStop(0, '#3b3239');
  g.addColorStop(0.45, '#241e26');
  g.addColorStop(1, '#151118');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(cx, cy, r + 5.5, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(244,198,109,0.55)';
  ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.arc(cx, cy, r + 5, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = 'rgba(0,0,0,0.6)';
  ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.arc(cx, cy, r + 1.5, 0, Math.PI * 2); ctx.stroke();

  const face = ctx.createRadialGradient(cx - r * 0.35, cy - r * 0.4, 2, cx, cy, r);
  face.addColorStop(0, '#27212b');
  face.addColorStop(0.7, '#1a161e');
  face.addColorStop(1, '#0f0d13');
  ctx.fillStyle = face;
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();
  // Glass glare.
  const glare = ctx.createLinearGradient(cx - r, cy - r, cx + r * 0.2, cy);
  glare.addColorStop(0, 'rgba(255,240,214,0.09)');
  glare.addColorStop(0.5, 'rgba(255,240,214,0.015)');
  glare.addColorStop(1, 'rgba(255,240,214,0)');
  ctx.fillStyle = glare;
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

const gaugeAngle = (v, max) => (150 + (clamp(v, 0, max) / max) * 240) * Math.PI / 180;

function drawAirspeed(ctx, cx, cy, r, speed, t) {
  drawDialBezel(ctx, cx, cy, r);
  // Colour arcs.
  ctx.save();
  ctx.lineCap = 'round';
  ctx.strokeStyle = 'rgba(255,120,96,0.55)';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(cx, cy, r - 8, gaugeAngle(42, 200), gaugeAngle(SPEED.stall, 200)); ctx.stroke();
  ctx.strokeStyle = 'rgba(127,224,211,0.6)';
  ctx.beginPath(); ctx.arc(cx, cy, r - 8, gaugeAngle(SPEED.stall, 200), gaugeAngle(150, 200)); ctx.stroke();
  ctx.restore();

  // Ticks and numerals.
  for (let v = 0; v <= 200; v += 10) {
    const a = gaugeAngle(v, 200);
    const major = v % 40 === 0;
    const len = major ? 7 : 3.6;
    const r0 = r - 4, r1 = r - 4 - len;
    line(ctx, cx + Math.cos(a) * r0, cy + Math.sin(a) * r0, cx + Math.cos(a) * r1, cy + Math.sin(a) * r1,
      major ? 'rgba(255,241,214,0.85)' : 'rgba(255,241,214,0.38)', major ? 1.5 : 1);
    if (major && v > 0 && v < 200) {
      const lr = r - 19;
      text(ctx, String(v), cx + Math.cos(a) * lr, cy + Math.sin(a) * lr + 3.4, {
        size: 8.5, family: MONO, align: 'center', color: 'rgba(255,241,214,0.62)',
      });
    }
  }
  // Needle.
  const a = gaugeAngle(speed, 200);
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(a);
  ctx.strokeStyle = '#ffe9c4';
  ctx.lineWidth = 2.2;
  ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-8, 0); ctx.lineTo(r - 15, 0); ctx.stroke();
  ctx.strokeStyle = CORAL;
  ctx.lineWidth = 2.2;
  ctx.beginPath(); ctx.moveTo(r - 26, 0); ctx.lineTo(r - 15, 0); ctx.stroke();
  ctx.restore();
  ctx.fillStyle = '#2a232c';
  ctx.beginPath(); ctx.arc(cx, cy, 5.2, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = GOLD;
  ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.arc(cx, cy, 5.2, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = GOLD;
  ctx.beginPath(); ctx.arc(cx, cy, 1.6, 0, Math.PI * 2); ctx.fill();

  // Digital readout with a dark backing.
  text(ctx, String(Math.round(speed)), cx, cy + 24, { weight: 600, size: 23, family: MONO, align: 'center', color: CREAM, stroke: 4 });
  text(ctx, 'KNOTS', cx, cy + 37, { size: 7.5, spacing: 2.2, align: 'center', color: 'rgba(255,241,214,0.55)' });
  text(ctx, 'AIRSPEED', cx, HEIGHT - 5, { size: 7.5, spacing: 2.4, align: 'center', color: 'rgba(255,241,214,0.42)' });
}

function drawAltimeter(ctx, cx, cy, r, flight, t) {
  drawDialBezel(ctx, cx, cy, r);
  const alt = Math.max(0, flight.y * 3.28084);
  const maxFt = 600;
  ctx.save();
  ctx.strokeStyle = 'rgba(127,224,211,0.5)';
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  ctx.beginPath(); ctx.arc(cx, cy, r - 8, gaugeAngle(0, maxFt), gaugeAngle(80, maxFt)); ctx.stroke();
  ctx.restore();
  for (let v = 0; v <= maxFt; v += 50) {
    const a = gaugeAngle(v, maxFt);
    const major = v % 100 === 0;
    const len = major ? 7 : 3.6;
    const r0 = r - 4, r1 = r - 4 - len;
    line(ctx, cx + Math.cos(a) * r0, cy + Math.sin(a) * r0, cx + Math.cos(a) * r1, cy + Math.sin(a) * r1,
      major ? 'rgba(255,241,214,0.85)' : 'rgba(255,241,214,0.38)', major ? 1.5 : 1);
    if (major) {
      const lr = r - 19;
      text(ctx, v === 0 ? '0' : `${v / 100}`, cx + Math.cos(a) * lr, cy + Math.sin(a) * lr + 3.4, {
        size: 8.5, family: MONO, align: 'center', color: 'rgba(255,241,214,0.62)',
      });
    }
  }
  const a = gaugeAngle(alt, maxFt);
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(a);
  ctx.strokeStyle = '#ffe9c4';
  ctx.lineWidth = 2.2;
  ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-8, 0); ctx.lineTo(r - 15, 0); ctx.stroke();
  ctx.strokeStyle = CORAL;
  ctx.lineWidth = 2.2;
  ctx.beginPath(); ctx.moveTo(r - 26, 0); ctx.lineTo(r - 15, 0); ctx.stroke();
  ctx.restore();
  ctx.fillStyle = '#2a232c';
  ctx.beginPath(); ctx.arc(cx, cy, 5.2, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = GOLD;
  ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.arc(cx, cy, 5.2, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = GOLD;
  ctx.beginPath(); ctx.arc(cx, cy, 1.6, 0, Math.PI * 2); ctx.fill();

  text(ctx, String(Math.round(alt)).padStart(3, '0'), cx, cy + 24, { weight: 600, size: 23, family: MONO, align: 'center', color: CREAM, stroke: 4 });
  text(ctx, 'FEET', cx, cy + 37, { size: 7.5, spacing: 2.2, align: 'center', color: 'rgba(255,241,214,0.55)' });
  text(ctx, 'ALTITUDE', cx, HEIGHT - 5, { size: 7.5, spacing: 2.4, align: 'center', color: 'rgba(255,241,214,0.42)' });
  // VSI readout, tucked under the dial.
  const vs = flight.vy || 0;
  const vsStr = `${vs >= 0 ? '▲' : '▼'} ${Math.abs(vs).toFixed(1)} m/s`;
  text(ctx, vsStr, cx - 2, cy - 37, { size: 9, family: MONO, align: 'center', color: vs < -4.5 ? CORAL : 'rgba(255,241,214,0.7)' });
}

function drawAttitude(ctx, cx, cy, r, flight) {
  ctx.save();
  // Bezel.
  const bg = ctx.createLinearGradient(cx - r, cy - r, cx + r, cy + r);
  bg.addColorStop(0, '#3b3239');
  bg.addColorStop(0.5, '#221c24');
  bg.addColorStop(1, '#141017');
  ctx.fillStyle = bg;
  ctx.beginPath(); ctx.arc(cx, cy, r + 5.5, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(244,198,109,0.5)';
  ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.arc(cx, cy, r + 5, 0, Math.PI * 2); ctx.stroke();

  // Ball.
  ctx.save();
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.clip();
  ctx.translate(cx, cy);
  ctx.rotate(-flight.roll);
  ctx.translate(0, flight.pitch * 120);
  const sky = ctx.createLinearGradient(0, -r * 1.8, 0, 4);
  sky.addColorStop(0, '#233a5a');
  sky.addColorStop(0.65, '#5f6785');
  sky.addColorStop(1, '#f2a06b');
  ctx.fillStyle = sky;
  ctx.fillRect(-r * 2, -r * 3, r * 4, r * 3 + 2);
  const gnd = ctx.createLinearGradient(0, 0, 0, r * 2.4);
  gnd.addColorStop(0, '#6b4a3e');
  gnd.addColorStop(0.4, '#3c2c2e');
  gnd.addColorStop(1, '#1b161e');
  ctx.fillStyle = gnd;
  ctx.fillRect(-r * 2, 2, r * 4, r * 3);
  // Horizon glow.
  ctx.fillStyle = 'rgba(255,190,130,0.45)';
  ctx.fillRect(-r * 2, -1, r * 4, 3);
  ctx.strokeStyle = 'rgba(255,244,220,0.85)';
  ctx.lineWidth = 1.3;
  ctx.beginPath(); ctx.moveTo(-r * 2, 0); ctx.lineTo(r * 2, 0); ctx.stroke();
  // Pitch ladder.
  ctx.strokeStyle = 'rgba(255,241,214,0.4)';
  ctx.lineWidth = 1;
  for (const yy of [-26, -13, 13, 26]) {
    ctx.beginPath();
    ctx.moveTo(-r * 0.34, yy);
    ctx.lineTo(r * 0.34, yy);
    ctx.stroke();
  }
  ctx.restore();

  // Fixed aircraft symbol in amber.
  ctx.strokeStyle = GOLD;
  ctx.lineWidth = 2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx - 17, cy + 1); ctx.lineTo(cx - 6, cy + 1); ctx.lineTo(cx - 3, cy + 5);
  ctx.moveTo(cx + 17, cy + 1); ctx.lineTo(cx + 6, cy + 1); ctx.lineTo(cx + 3, cy + 5);
  ctx.stroke();
  ctx.fillStyle = GOLD;
  ctx.beginPath(); ctx.arc(cx, cy + 1, 2, 0, Math.PI * 2); ctx.fill();

  // Ring ticks.
  for (let i = 0; i < 12; i++) {
    const a = i * Math.PI / 6;
    ctx.strokeStyle = 'rgba(255,241,214,0.28)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * (r + 1), cy + Math.sin(a) * (r + 1));
    ctx.lineTo(cx + Math.cos(a) * (r + 4), cy + Math.sin(a) * (r + 4));
    ctx.stroke();
  }
  ctx.restore();
  text(ctx, 'ATTITUDE', cx, HEIGHT - 5, { size: 7.5, spacing: 2.4, align: 'center', color: 'rgba(255,241,214,0.42)' });
}

function drawCompass(ctx, cx, y, flight) {
  const hdg = ((flight.yaw * 180 / Math.PI) % 360 + 360) % 360;
  text(ctx, 'HEADING', cx, y - 24, { size: 8, spacing: 3, align: 'center', color: 'rgba(255,241,214,0.5)' });
  text(ctx, `${String(Math.round(hdg) % 360).padStart(3, '0')}°`, cx, y + 6, { weight: 600, size: 27, family: MONO, align: 'center', color: CREAM, stroke: 3 });

  // Tape.
  const halfW = 84, span = 40; // degrees each side
  ctx.save();
  ctx.beginPath();
  ctx.rect(cx - halfW, y + 14, halfW * 2, 34);
  ctx.clip();
  for (let d = -span; d <= span; d += 5) {
    let deg = Math.round(hdg / 5) * 5 + d;
    if (Math.abs(deg - hdg) > span) continue;
    const px = cx + ((deg - hdg) / span) * halfW;
    const norm = ((deg % 360) + 360) % 360;
    const major = norm % 30 === 0;
    const alpha = 1 - Math.abs(deg - hdg) / span * 0.7;
    ctx.strokeStyle = `rgba(255,241,214,${(major ? 0.75 : 0.32) * alpha})`;
    ctx.lineWidth = major ? 1.5 : 1;
    ctx.beginPath();
    ctx.moveTo(px, y + 18);
    ctx.lineTo(px, y + (major ? 27 : 23));
    ctx.stroke();
    if (major) {
      const card = norm === 0 ? 'N' : norm === 90 ? 'E' : norm === 180 ? 'S' : norm === 270 ? 'W' : String(norm / 10).padStart(2, '0');
      text(ctx, card, px, y + 41, { size: 8.5, family: MONO, align: 'center', color: `rgba(255,241,214,${0.8 * alpha})` });
    }
  }
  ctx.restore();
  // Center pointer.
  ctx.fillStyle = GOLD;
  ctx.beginPath();
  ctx.moveTo(cx, y + 13);
  ctx.lineTo(cx - 4.5, y + 7);
  ctx.lineTo(cx + 4.5, y + 7);
  ctx.closePath();
  ctx.fill();
  // Fade at the tape edges.
  const lf = ctx.createLinearGradient(cx - halfW, 0, cx - halfW + 20, 0);
  lf.addColorStop(0, 'rgba(14,12,17,1)'); lf.addColorStop(1, 'rgba(14,12,17,0)');
  ctx.fillStyle = lf; ctx.fillRect(cx - halfW, y + 12, 20, 38);
  const rf = ctx.createLinearGradient(cx + halfW, 0, cx + halfW - 20, 0);
  rf.addColorStop(0, 'rgba(14,12,17,1)'); rf.addColorStop(1, 'rgba(14,12,17,0)');
  ctx.fillStyle = rf; ctx.fillRect(cx + halfW - 20, y + 12, 20, 38);
  text(ctx, 'MAGNETIC', cx, HEIGHT - 5, { size: 7.5, spacing: 2.4, align: 'center', color: 'rgba(255,241,214,0.42)' });
}

function drawPanel(ctx, flight, world, t) {
  const y0 = 612;
  const g = ctx.createLinearGradient(0, y0, 0, HEIGHT);
  g.addColorStop(0, 'rgba(26,21,26,0.9)');
  g.addColorStop(0.28, 'rgba(17,14,19,0.97)');
  g.addColorStop(1, 'rgba(9,8,12,0.995)');
  ctx.fillStyle = g;
  ctx.fillRect(0, y0, WIDTH, HEIGHT - y0);

  // Warm lip on the top edge, brighter toward the centre.
  const edge = ctx.createLinearGradient(0, 0, WIDTH, 0);
  edge.addColorStop(0, 'rgba(244,198,109,0.06)');
  edge.addColorStop(0.26, 'rgba(244,198,109,0.5)');
  edge.addColorStop(0.55, 'rgba(255,230,190,0.42)');
  edge.addColorStop(0.82, 'rgba(244,198,109,0.45)');
  edge.addColorStop(1, 'rgba(244,198,109,0.06)');
  ctx.strokeStyle = edge;
  ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(0, y0 + 0.5); ctx.lineTo(WIDTH, y0 + 0.5); ctx.stroke();
  // Soft shadow above the lip.
  const sh = ctx.createLinearGradient(0, y0 - 16, 0, y0);
  sh.addColorStop(0, 'rgba(8,8,14,0)');
  sh.addColorStop(1, 'rgba(8,8,14,0.42)');
  ctx.fillStyle = sh;
  ctx.fillRect(0, y0 - 16, WIDTH, 16);

  // Rivets along the lip.
  for (let x = 24; x < WIDTH; x += 44) {
    ctx.fillStyle = 'rgba(244,198,109,0.22)';
    ctx.beginPath(); ctx.arc(x, y0 + 9, 1.3, 0, Math.PI * 2); ctx.fill();
  }

  drawAirspeed(ctx, 108, 660, 46, flight.speed, t);
  drawAttitude(ctx, 512, 660, 35, flight);
  drawCompass(ctx, 640, 648, flight);
  drawAltimeter(ctx, 1168, 660, 46, flight, t);

  // Throttle bar.
  const tx = 762, ty0 = 636, ty1 = 686;
  text(ctx, 'THROTTLE', tx + 22, 630, { size: 7.5, spacing: 2.4, align: 'center', color: 'rgba(255,241,214,0.5)' });
  ctx.fillStyle = 'rgba(255,241,214,0.1)';
  ctx.beginPath(); ctx.roundRect(tx, ty0, 9, ty1 - ty0, 4.5); ctx.fill();
  const fillH = (ty1 - ty0 - 4) * flight.throttle;
  const tg = ctx.createLinearGradient(0, ty1, 0, ty0);
  tg.addColorStop(0, '#ff8a58');
  tg.addColorStop(0.6, '#ffc070');
  tg.addColorStop(1, '#fff0cc');
  ctx.fillStyle = tg;
  ctx.beginPath(); ctx.roundRect(tx + 2, ty1 - 2 - fillH, 5, fillH, 2.5); ctx.fill();
  for (const p of [0, 0.5, 1]) {
    const yy = ty1 - 2 - (ty1 - ty0 - 4) * p;
    line(ctx, tx + 12, yy, tx + 17, yy, 'rgba(255,241,214,0.5)', 1);
  }
  text(ctx, `${Math.round(flight.throttle * 100)}%`, tx + 24, ty0 + 20, { weight: 600, size: 17, family: MONO, color: CREAM });
  text(ctx, 'POWER', tx + 24, ty0 + 34, { size: 7.5, spacing: 2.2, color: 'rgba(255,241,214,0.46)' });

  // Gear lamp.
  const gx = 846;
  text(ctx, 'GEAR', gx, 635, { size: 7.5, spacing: 2.4, color: 'rgba(255,241,214,0.5)' });
  const down = !!flight.gear;
  ctx.save();
  if (down) {
    const gg = ctx.createRadialGradient(gx + 7, 648, 0, gx + 7, 648, 13);
    gg.addColorStop(0, 'rgba(255,196,110,0.9)');
    gg.addColorStop(0.35, 'rgba(255,160,80,0.42)');
    gg.addColorStop(1, 'rgba(255,150,70,0)');
    ctx.fillStyle = gg;
    ctx.beginPath(); ctx.arc(gx + 7, 648, 13, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
  ctx.fillStyle = down ? '#ffd18a' : '#3a3038';
  ctx.strokeStyle = down ? 'rgba(255,240,206,0.8)' : 'rgba(255,241,214,0.25)';
  ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.arc(gx + 7, 648, 4.4, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  text(ctx, down ? 'DOWN' : 'UP', gx + 18, 653, { weight: 700, size: 14, spacing: 1.6, color: down ? '#ffcf8a' : 'rgba(255,241,214,0.7)' });

  // VSI + stall warning between gear and altimeter.
  const vx = 950;
  text(ctx, 'VERT SPEED', vx, 635, { size: 7.5, spacing: 2.4, color: 'rgba(255,241,214,0.5)' });
  const vs = flight.vy || 0;
  text(ctx, `${vs >= 0 ? '+' : '−'}${Math.abs(vs).toFixed(1)}`, vx, 658, { weight: 600, size: 20, family: MONO, color: vs < -4.5 ? CORAL : CREAM });
  text(ctx, 'm/s', vx + 48, 658, { size: 9, color: 'rgba(255,241,214,0.55)' });
  // Stall lamp.
  const stalling = flight.speed < SPEED.stall && flight.phase === 'air';
  ctx.save();
  const on = stalling && Math.sin(t * 16) > -0.2;
  ctx.fillStyle = on ? '#ff7c5e' : 'rgba(255,124,94,0.09)';
  ctx.beginPath(); ctx.roundRect(vx, 670, 74, 18, 3); ctx.fill();
  ctx.strokeStyle = on ? 'rgba(255,220,190,0.8)' : 'rgba(255,124,94,0.22)';
  ctx.lineWidth = 1;
  ctx.beginPath(); ctx.roundRect(vx, 670, 74, 18, 3); ctx.stroke();
  text(ctx, 'STALL', vx + 37, 683, { weight: 700, size: 9, spacing: 2.4, align: 'center', color: on ? '#231418' : 'rgba(255,170,140,0.38)' });
  ctx.restore();

  // Landing cue near the strip; the target label above the lock already names the next gate,
  // so the centre keeps clear of the aircraft tail during the canyon run.
  const next = world.rings.find((r) => !r.result);
  if (!next) {
    const hint = flight.phase === 'landed' || flight.phase === 'scored'
      ? 'TOUCHDOWN'
      : (flight.gear ? 'LANTERN FIELD — LAND ON THE STRIP' : 'LANTERN FIELD — LOWER THE GEAR');
    text(ctx, hint, 640, 610, {
      size: 9, spacing: 2.6, align: 'center', color: flight.gear ? '#a8f0da' : '#ffc07a', stroke: 3,
    });
  }
}

// Contextual hint just above the panel.
function drawHints(ctx, flight, world, t) {
  if (flight.phase === 'ready') {
    if (flight.speed < 62) {
      text(ctx, 'HOLD SHIFT TO OPEN THE THROTTLE', 640, 610, { size: 10, spacing: 2.8, align: 'center', color: 'rgba(255,241,214,0.75)', stroke: 3 });
    } else {
      text(ctx, 'EASE BACK TO LIFT OFF', 640, 610, { size: 10, spacing: 2.8, align: 'center', color: 'rgba(255,241,214,0.9)', stroke: 3 });
    }
    return;
  }
  if (flight.phase !== 'air') return;
  if (flight.speed < SPEED.stall) {
    text(ctx, 'STALL — ADD THROTTLE, LOWER THE NOSE', 640, 610, {
      size: 10, spacing: 2.4, align: 'center',
      color: `rgba(255,150,120,${0.7 + 0.3 * Math.sin(t * 10)})`, stroke: 3,
    });
    return;
  }
  const next = world.rings.find((r) => !r.result);
  if (!next && !flight.gear) {
    text(ctx, 'LOWER THE GEAR TO LAND  [G]', 640, 610, {
      size: 10, spacing: 2.6, align: 'center',
      color: `rgba(255,190,130,${0.7 + 0.3 * Math.sin(t * 6)})`, stroke: 3,
    });
  }
}

export function drawHud(ctx, state) {
  const { screen, flight, world, view, t, best, effects } = state;
  if (screen === 'title') {
    drawPanel(ctx, flight, world, t);
    return;
  }
  if (screen === 'result') {
    drawPanel(ctx, flight, world, t);
    return;
  }
  drawTop(ctx, flight, world, t, best);
  drawReticle(ctx, flight, world, view, t);
  drawHints(ctx, flight, world, t);
  drawPanel(ctx, flight, world, t);
}

// The hero: a hand-illustrated cream-and-vermilion low-wing courier, "Kestrel E-07", drawn from
// behind in the chase camera. Wing roundels are little lanterns; the V-tail carries the evening's
// last ember. All shapes are vector paths so the craft stays crisp at any size.
import { project } from './camera.js';
import { clamp, groundH } from './world.js';

const INK = '#1f1922';
const CREAM = '#fff4de';
const VERMILION = '#d54a2e';
const TEAL = '#2f7d7a';
const GOLD = '#f4c66d';

function path(ctx, build) {
  ctx.beginPath();
  build(ctx);
}

function finish(ctx, fill, stroke = INK, lw = 2.4) {
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lw;
    ctx.lineJoin = 'round';
    ctx.stroke();
  }
}

function glowDot(ctx, x, y, r, color, alpha = 1) {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const g = ctx.createRadialGradient(x, y, 0, x, y, r * 4.2);
  g.addColorStop(0, color);
  g.addColorStop(0.25, color);
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.globalAlpha = alpha;
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, r * 4.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawVapor(ctx, flight, t) {
  const bank = Math.abs(flight.roll);
  const speedT = clamp((flight.speed - 60) / 90, 0, 1);
  const a = (0.05 + 0.34 * bank) * (0.45 + 0.55 * speedT);
  if (a < 0.035) return;
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.lineCap = 'round';
    for (let k = 0; k < 3; k++) {
      const off = k * 4.5;
      const g = ctx.createLinearGradient(side * 188, 10, side * (200 + k * 10), 140);
      g.addColorStop(0, `rgba(255,238,214,${a})`);
      g.addColorStop(0.55, `rgba(255,220,190,${a * 0.45})`);
      g.addColorStop(1, 'rgba(255,220,190,0)');
      ctx.strokeStyle = g;
      ctx.lineWidth = 2.4 - k * 0.5;
      ctx.beginPath();
      ctx.moveTo(side * (186 + k * 2), 10 + k * 2);
      ctx.bezierCurveTo(
        side * (196 + off), 42 + k * 8,
        side * (214 + off) + Math.sin(t * 1.8 + k) * 6, 82 + k * 10,
        side * (220 + off * 2), 150 + k * 12,
      );
      ctx.stroke();
    }
    ctx.restore();
  }
}

function drawSmoke(ctx, flight, t) {
  const speedT = clamp((flight.speed - 50) / 100, 0, 1);
  if (speedT < 0.05) return;
  ctx.save();
  for (let k = 0; k < 7; k++) {
    const p = (t * 1.15 + k * 0.13) % 1;
    const life = 1 - p;
    const y = 86 + p * 120;
    const x = Math.sin(k * 2.3 + p * 0.7) * (10 + p * 18);
    const r = 9 + p * 28;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, `rgba(255,196,140,${0.085 * life * speedT})`);
    g.addColorStop(0.5, `rgba(226,172,150,${0.06 * life * speedT})`);
    g.addColorStop(1, 'rgba(180,140,150,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawTail(ctx, side, flight, t) {
  const lit = side < 0;
  ctx.save();
  // Swept V-tail fin, root at the tail cone and tip up-and-out.
  const g = ctx.createLinearGradient(side * 6, 80, side * 52, 34);
  if (lit) { g.addColorStop(0, '#e9cfae'); g.addColorStop(0.45, '#fbeacd'); g.addColorStop(1, '#f6d9b4'); }
  else { g.addColorStop(0, '#a98a80'); g.addColorStop(0.5, '#d9b79b'); g.addColorStop(1, '#c9a48d'); }
  path(ctx, (c) => {
    c.moveTo(side * 5, 72);
    c.bezierCurveTo(side * 18, 58, side * 34, 43, side * 47, 32);
    c.lineTo(side * 55, 37);
    c.bezierCurveTo(side * 42, 52, side * 24, 74, side * 12, 92);
    c.closePath();
  });
  finish(ctx, g, INK, 2.3);

  // Warm rim along the leading edge.
  ctx.strokeStyle = lit ? 'rgba(255,244,214,0.85)' : 'rgba(255,226,190,0.35)';
  ctx.lineWidth = 1.5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(side * 8, 72);
  ctx.bezierCurveTo(side * 20, 59, side * 34, 45, side * 46, 34);
  ctx.stroke();

  // Vermilion tip band, clipped to the fin.
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(side * 5, 72);
  ctx.bezierCurveTo(side * 18, 58, side * 34, 43, side * 47, 32);
  ctx.lineTo(side * 55, 37);
  ctx.bezierCurveTo(side * 42, 52, side * 24, 74, side * 12, 92);
  ctx.closePath();
  ctx.clip();
  ctx.fillStyle = lit ? VERMILION : '#b23a2b';
  ctx.beginPath();
  ctx.moveTo(side * 34, 40);
  ctx.lineTo(side * 62, 30);
  ctx.lineTo(side * 66, 56);
  ctx.lineTo(side * 40, 58);
  ctx.closePath();
  ctx.fill();
  // thin cream stripe beside the band
  ctx.strokeStyle = 'rgba(255,240,214,0.65)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(side * 34, 42);
  ctx.lineTo(side * 38, 55);
  ctx.stroke();
  ctx.restore();

  // Small lantern roundel on the fin root.
  ctx.fillStyle = GOLD;
  ctx.beginPath();
  ctx.arc(side * 21, 68, 3.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ff9a52';
  ctx.beginPath();
  ctx.arc(side * 21, 68, 1.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawFuselage(ctx, flight, t) {
  // Main body: nose high on screen, tail cone low.
  const body = (c) => {
    c.moveTo(-8, -78);
    c.bezierCurveTo(-17, -62, -25, -32, -25, -4);
    c.bezierCurveTo(-26, 26, -22, 56, -11, 94);
    c.lineTo(11, 94);
    c.bezierCurveTo(22, 56, 26, 26, 25, -4);
    c.bezierCurveTo(25, -32, 17, -62, 8, -78);
    c.closePath();
  };
  const g = ctx.createLinearGradient(-25, 0, 25, 0);
  g.addColorStop(0, '#fff6e2');
  g.addColorStop(0.14, '#f7e3c3');
  g.addColorStop(0.42, '#edd3af');
  g.addColorStop(0.66, '#d2b194');
  g.addColorStop(0.86, '#a98a7c');
  g.addColorStop(1, '#75625f');
  path(ctx, body);
  finish(ctx, g, INK, 2.5);

  // Panel seams across the spine.
  ctx.save();
  path(ctx, body);
  ctx.clip();
  ctx.strokeStyle = 'rgba(45,32,34,0.28)';
  ctx.lineWidth = 1.1;
  for (const yy of [-2, 40, 60, 84]) {
    ctx.beginPath();
    ctx.moveTo(-30, yy);
    ctx.quadraticCurveTo(0, yy + 4.5, 30, yy);
    ctx.stroke();
  }
  for (const xx of [-9, 9]) {
    ctx.beginPath();
    ctx.moveTo(xx, -70);
    ctx.lineTo(xx * 1.15, 92);
    ctx.stroke();
  }
  // Soft top highlight down the spine.
  const spine = ctx.createLinearGradient(-6, 0, 8, 0);
  spine.addColorStop(0, 'rgba(255,250,235,0.55)');
  spine.addColorStop(1, 'rgba(255,250,235,0)');
  ctx.fillStyle = spine;
  ctx.beginPath();
  ctx.moveTo(-5, -70);
  ctx.lineTo(2, -70);
  ctx.lineTo(5, 90);
  ctx.lineTo(-2, 90);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // Tail flash: vermilion band wrapped around the rear fuselage.
  ctx.save();
  path(ctx, body);
  ctx.clip();
  ctx.fillStyle = VERMILION;
  ctx.beginPath();
  ctx.moveTo(-30, 64);
  ctx.quadraticCurveTo(0, 69, 30, 64);
  ctx.lineTo(30, 78);
  ctx.quadraticCurveTo(0, 83, -30, 78);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(255,240,214,0.75)';
  ctx.fillRect(-30, 79.5, 60, 2.2);
  ctx.restore();

  // Canopy: dark glass with a sunset streak and a small pilot silhouette.
  const glass = (c) => {
    c.moveTo(-13, -10);
    c.bezierCurveTo(-24, -26, -20, -46, -7, -56);
    c.bezierCurveTo(4, -62, 18, -54, 20, -36);
    c.bezierCurveTo(22, -22, 17, -10, 8, -5);
    c.bezierCurveTo(1, -2, -7, -4, -13, -10);
    c.closePath();
  };
  const gg = ctx.createLinearGradient(-18, -56, 18, -6);
  gg.addColorStop(0, '#3b6a72');
  gg.addColorStop(0.32, '#1e3f4c');
  gg.addColorStop(0.68, '#122a36');
  gg.addColorStop(1, '#0b1c27');
  path(ctx, glass);
  finish(ctx, gg, '#2a222b', 2.3);

  // Glass reflections.
  ctx.save();
  path(ctx, glass);
  ctx.clip();
  const streak = ctx.createLinearGradient(-20, -56, 2, -12);
  streak.addColorStop(0, 'rgba(255,224,178,0.7)');
  streak.addColorStop(0.35, 'rgba(255,196,140,0.22)');
  streak.addColorStop(1, 'rgba(255,196,140,0)');
  ctx.fillStyle = streak;
  ctx.beginPath();
  ctx.moveTo(-22, -40);
  ctx.lineTo(-2, -62);
  ctx.lineTo(4, -58);
  ctx.lineTo(-15, -30);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(138,214,210,0.32)';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(11, -52);
  ctx.bezierCurveTo(18, -42, 19, -28, 15, -14);
  ctx.stroke();
  // Pilot: a soft helmet shape and a hint of scarf.
  ctx.fillStyle = '#181f28';
  ctx.beginPath();
  ctx.ellipse(-2, -27, 7.6, 8.8, -0.15, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(244,198,109,0.9)';
  ctx.beginPath();
  ctx.ellipse(2.4, -27.5, 2.2, 1.9, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(213,74,46,0.9)';
  ctx.lineWidth = 2.6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-6, -19);
  ctx.bezierCurveTo(-14, -16, -19, -8, -24, -3);
  ctx.stroke();
  ctx.restore();

  // Canopy frame arc.
  ctx.strokeStyle = 'rgba(255,244,222,0.5)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(-12, -12);
  ctx.bezierCurveTo(-22, -27, -19, -45, -7, -54);
  ctx.stroke();

  // Nose lantern badge.
  ctx.save();
  ctx.translate(0, -68);
  ctx.strokeStyle = GOLD;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(0, 0, 3.2, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#ffb26a';
  ctx.beginPath();
  ctx.arc(0, 0, 1.7, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawWing(ctx, side, flight, t) {
  const lit = side < 0;
  const rootX = side * 23, tipX = side * 194;
  const wingPath = (c) => {
    c.moveTo(rootX, -6);
    c.bezierCurveTo(side * 66, -6, side * 146, -2, side * 183, 4);
    c.bezierCurveTo(side * 191, 5, side * 196, 8, side * 195, 12);
    c.bezierCurveTo(side * 194, 17, side * 190, 21, side * 183, 22);
    c.bezierCurveTo(side * 146, 25, side * 72, 29, side * 32, 34);
    c.lineTo(rootX, 34);
    c.closePath();
  };
  const g = ctx.createLinearGradient(side * 24, 0, side * 196, 22);
  if (lit) {
    g.addColorStop(0, '#fff8e6');
    g.addColorStop(0.3, '#fbeacb');
    g.addColorStop(0.72, '#f4d4ac');
    g.addColorStop(1, '#efbf96');
  } else {
    g.addColorStop(0, '#e8c8a8');
    g.addColorStop(0.35, '#c9a28d');
    g.addColorStop(0.72, '#a9807d');
    g.addColorStop(1, '#8e6a70');
  }
  path(ctx, wingPath);
  finish(ctx, g, INK, 2.5);

  // Upper-surface light wash along the leading edge.
  ctx.save();
  path(ctx, wingPath);
  ctx.clip();
  const wash = ctx.createLinearGradient(side * 30, 0, side * 180, 6);
  wash.addColorStop(0, 'rgba(255,250,232,0.55)');
  wash.addColorStop(0.5, 'rgba(255,246,220,0.28)');
  wash.addColorStop(1, 'rgba(255,230,196,0.05)');
  ctx.strokeStyle = wash;
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(side * 30, 1);
  ctx.bezierCurveTo(side * 74, 1, side * 148, 4, side * 188, 10);
  ctx.stroke();

  // Control-surface seams: flap inboard, aileron outboard.
  ctx.strokeStyle = 'rgba(52,36,38,0.34)';
  ctx.lineWidth = 1.15;
  for (const [x0, x1] of [[84, 88], [150, 156]]) {
    ctx.beginPath();
    ctx.moveTo(side * x0, 2);
    ctx.quadraticCurveTo(side * (x0 + 2), 16, side * (x0 + 3), 29);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(side * 86, 8.5);
  ctx.bezierCurveTo(side * 116, 8, side * 140, 9, side * 156, 10.5);
  ctx.stroke();

  // Vermilion wingtip.
  ctx.fillStyle = lit ? VERMILION : '#b23a2b';
  ctx.beginPath();
  ctx.moveTo(side * 170, 2.5);
  ctx.bezierCurveTo(side * 180, 3.5, side * 191, 7, side * 195, 12);
  ctx.bezierCurveTo(side * 194, 17, side * 190, 21, side * 183, 22);
  ctx.lineTo(side * 166, 23);
  ctx.lineTo(side * 170, 2.5);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,238,210,0.55)';
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.moveTo(side * 170, 4.5);
  ctx.lineTo(side * 168, 22);
  ctx.stroke();

  // Lantern roundel: a small gold gate-ring with an ember at its heart.
  const rx = side * 108, ry = 13;
  ctx.strokeStyle = lit ? '#b8863c' : '#8e6638';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.arc(rx, ry, 10.5, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = lit ? 'rgba(255,226,170,0.85)' : 'rgba(230,190,140,0.5)';
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.arc(rx, ry, 8.7, -2.2, -0.5);
  ctx.stroke();
  ctx.fillStyle = lit ? '#d54a2e' : '#a53a2c';
  ctx.beginPath();
  ctx.arc(rx, ry, 4.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,196,110,0.9)';
  ctx.beginPath();
  ctx.arc(rx + 0.6, ry - 0.6, 1.7, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Root shadow where the wing meets the body.
  ctx.strokeStyle = 'rgba(40,28,32,0.45)';
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.moveTo(side * 27, 6);
  ctx.lineTo(side * 30, 30);
  ctx.stroke();

  // Navigation light on the tip (red port, green starboard).
  const lx = side * 189, ly = 11;
  glowDot(ctx, lx, ly, 3.4, side < 0 ? '#ff6a55' : '#5df0b8', 0.9);
  ctx.fillStyle = side < 0 ? '#ffd2c6' : '#d6ffef';
  ctx.beginPath();
  ctx.arc(lx, ly, 2.2, 0, Math.PI * 2);
  ctx.fill();
}

function drawGear(ctx, flight) {
  if (!flight.gear) return;
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.translate(side * 58, 0);
    // Strut.
    ctx.strokeStyle = '#2b252e';
    ctx.lineWidth = 5.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, 30);
    ctx.lineTo(side * 3, 56);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,240,214,0.55)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-1.2, 33);
    ctx.lineTo(side * 1.2, 55);
    ctx.stroke();
    // Tire.
    const g = ctx.createLinearGradient(-10, 58, 10, 76);
    g.addColorStop(0, '#3a3440');
    g.addColorStop(0.5, '#221d27');
    g.addColorStop(1, '#141018');
    ctx.fillStyle = g;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.ellipse(0, 66, 10.5, 8.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Hub.
    ctx.fillStyle = '#e9d2ac';
    ctx.beginPath();
    ctx.arc(0, 66, 3.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(30,24,30,0.7)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(0, 66, 6.4, Math.PI * 1.05, Math.PI * 1.7);
    ctx.stroke();
    ctx.restore();
  }
}

function drawExhaust(ctx, flight, t) {
  for (const side of [-1, 1]) {
    const ex = side * 20, ey = 62;
    // Pipe.
    ctx.save();
    ctx.translate(ex, ey);
    ctx.rotate(side * 0.18);
    const pg = ctx.createLinearGradient(-6, 0, 6, 0);
    pg.addColorStop(0, '#4a3a38');
    pg.addColorStop(0.45, '#241c20');
    pg.addColorStop(1, '#141014');
    ctx.fillStyle = pg;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(0, 0, 6.6, 4.6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#0b090c';
    ctx.beginPath();
    ctx.ellipse(0, 0.6, 3.8, 2.5, 0, 0, Math.PI * 2);
    ctx.fill();
    // Hot core.
    const pulse = 0.72 + 0.28 * Math.sin(t * 11 + side * 1.3);
    glowDot(ctx, 0, 1, 3.2, '#ffb15e', 0.55 + 0.25 * pulse);
    ctx.fillStyle = '#fff0c8';
    ctx.beginPath();
    ctx.ellipse(0, 1, 2.0, 1.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  // Embers trailing toward the camera.
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let side = -1; side <= 1; side += 2) {
    for (let k = 0; k < 6; k++) {
      const p = (t * 1.7 + k * 0.17 + (side > 0 ? 0.4 : 0)) % 1;
      const ex = side * (23 + k * 2.5) + Math.sin(k * 4.1 + t * 3.4) * 5;
      const ey = 68 + p * 58;
      const alpha = (1 - p) * 0.85;
      ctx.fillStyle = `rgba(255,${150 + k * 10},${80 + k * 6},${alpha})`;
      ctx.beginPath();
      ctx.arc(ex, ey, 1.9 - p * 0.9, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

export function drawAircraft(ctx, flight, view, t) {
  const p = project(view, flight.x, flight.y, flight.z);
  if (!p) return null;
  const depth = Math.max(8, p.depth);
  const scale = clamp((view.focal / depth) / 41, 0.8, 1.2);
  const cx = p.x, cy = p.y + 8 * scale;

  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(flight.roll * 0.78);
  ctx.scale(scale, scale);

  // A soft drop shadow under the craft gives it weight against the bright canyon.
  ctx.save();
  ctx.globalAlpha = 0.28;
  ctx.fillStyle = '#0b0a14';
  ctx.beginPath();
  ctx.ellipse(0, 38, 176, 48, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  drawSmoke(ctx, flight, t);
  drawVapor(ctx, flight, t);
  drawTail(ctx, -1, flight, t);
  drawTail(ctx, 1, flight, t);
  drawGear(ctx, flight);
  drawFuselage(ctx, flight, t);
  drawWing(ctx, -1, flight, t);
  drawWing(ctx, 1, flight, t);
  drawExhaust(ctx, flight, t);

  ctx.restore();

  return {
    x: cx, y: cy, scale,
    tipL: { x: cx - 190 * scale, y: cy + 8 * scale },
    tipR: { x: cx + 190 * scale, y: cy + 8 * scale },
  };
}

// A simple soft shadow projected onto the ground below the plane; drawn after the terrain.
export function drawPlaneShadow(ctx, flight, view) {
  const gy = groundH(flight.x, flight.z) + 0.05;
  const p = project(view, flight.x, gy, flight.z + 2);
  if (!p) return;
  const h = Math.max(0, flight.y - 2 - gy);
  if (h > 55) return;
  const alpha = 0.34 * (1 - h / 55);
  const w = Math.min(220, Math.max(40, p.s * 12));
  ctx.save();
  ctx.translate(p.x, p.y);
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, w);
  g.addColorStop(0, `rgba(16,12,20,${alpha})`);
  g.addColorStop(0.6, `rgba(16,12,20,${alpha * 0.55})`);
  g.addColorStop(1, 'rgba(16,12,20,0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.ellipse(0, 0, w, w * 0.3, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

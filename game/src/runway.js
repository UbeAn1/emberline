// Two pieces of tarmac: the apron strip where the Kestrel wakes up, and Lantern Field at the far
// end of the canyon, lit by oil lamps, marked with threshold bars and a hand-painted banner arch.
import { RUNWAY } from './config.js';
import { project } from './camera.js';
import { clamp } from './world.js';

const START_STRIP = { x: 0, z0: -46, z1: 76, width: 20 };
const ASPHALT = [42, 40, 50];
const ASPHALT_FAR = [74, 62, 68];
const CREAM = [255, 240, 214];

function quad(ctx, view, pts, fill, alpha = 1) {
  const ps = [];
  for (const [x, y, z] of pts) {
    const p = project(view, x, y, z);
    if (!p) return false;
    ps.push(p);
  }
  ctx.globalAlpha = alpha;
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.moveTo(ps[0].x, ps[0].y);
  for (let i = 1; i < ps.length; i++) ctx.lineTo(ps[i].x, ps[i].y);
  ctx.closePath();
  ctx.fill();
  ctx.globalAlpha = 1;
  return true;
}

function drawStripBase(ctx, view, strip, far) {
  const { x, z0, z1, width } = strip;
  const w = width / 2;
  const fog = clamp((view.cz - 1500) / 600, 0, 1);
  const c0 = ASPHALT, c1 = ASPHALT_FAR;
  const rr = Math.round(c0[0] + (c1[0] - c0[0]) * (0.35 + 0.45 * fog));
  const gg = Math.round(c0[1] + (c1[1] - c0[1]) * (0.35 + 0.45 * fog));
  const bb = Math.round(c0[2] + (c1[2] - c0[2]) * (0.35 + 0.45 * fog));
  quad(ctx, view, [
    [x - w, 0.06, z0], [x + w, 0.06, z0], [x + w, 0.06, z1], [x - w, 0.06, z1],
  ], `rgb(${rr},${gg},${bb})`);

  // Warm light grazing the left edge and a darker seam on the right.
  quad(ctx, view, [
    [x - w, 0.07, z0], [x - w + 2.2, 0.07, z0], [x - w + 2.2, 0.07, z1], [x - w, 0.07, z1],
  ], 'rgba(255,190,130,0.16)');
  quad(ctx, view, [
    [x + w - 1.5, 0.07, z0], [x + w, 0.07, z0], [x + w, 0.07, z1], [x + w - 1.5, 0.07, z1],
  ], 'rgba(10,10,18,0.32)');

  // Side edge lines.
  for (const sx of [-1, 1]) {
    quad(ctx, view, [
      [x + sx * (w - 0.9), 0.085, z0 + 2], [x + sx * (w - 0.1), 0.085, z0 + 2],
      [x + sx * (w - 0.1), 0.085, z1 - 2], [x + sx * (w - 0.9), 0.085, z1 - 2],
    ], 'rgba(255,240,214,0.62)');
  }

  // Centreline dashes.
  const startZ = far ? z0 + 20 : z0 + 8;
  for (let z = startZ; z < z1 - 12; z += 22) {
    quad(ctx, view, [
      [x - 0.42, 0.09, z], [x + 0.42, 0.09, z], [x + 0.42, 0.09, z + 11], [x - 0.42, 0.09, z + 11],
    ], 'rgba(255,240,214,0.78)');
  }

  // Threshold piano keys at the approach end.
  const tz = far ? z0 + 3 : z1 - 13;
  for (let i = -4; i <= 4; i++) {
    if (i === 0) continue;
    const bx = x + i * 2.0;
    quad(ctx, view, [
      [bx - 0.7, 0.09, tz], [bx + 0.7, 0.09, tz], [bx + 0.7, 0.09, tz + 9], [bx - 0.7, 0.09, tz + 9],
    ], 'rgba(255,240,214,0.72)');
  }

  if (far) {
    // Aiming blocks.
    for (const sx of [-1, 1]) {
      quad(ctx, view, [
        [x + sx * 4.2 - 1.2, 0.09, z0 + 36], [x + sx * 4.2 + 1.2, 0.09, z0 + 36],
        [x + sx * 4.2 + 1.2, 0.09, z0 + 50], [x + sx * 4.2 - 1.2, 0.09, z0 + 50],
      ], 'rgba(255,240,214,0.8)');
    }
  } else {
    // A simple starting bar and chevron on the apron.
    quad(ctx, view, [
      [x - 8, 0.09, z1 - 22], [x + 8, 0.09, z1 - 22], [x + 8, 0.09, z1 - 20.4], [x - 8, 0.09, z1 - 20.4],
    ], 'rgba(255,240,214,0.7)');
  }
}

function drawLamps(ctx, view, strip, t) {
  const { x, z0, z1, width } = strip;
  const w = width / 2 + 4.2;
  for (const side of [-1, 1]) {
    for (let z = z0 + 4; z <= z1 - 2; z += 24) {
      const base = project(view, x + side * w, 0.05, z);
      const top = project(view, x + side * w, 3.0, z);
      if (!base || !top) continue;
      if (base.depth > 620) continue;
      const fog = clamp(1 - (base.depth - 120) / 500, 0, 1);
      // Pole.
      ctx.strokeStyle = `rgba(28,22,30,${0.85 * (0.35 + 0.65 * fog)})`;
      ctx.lineWidth = Math.max(1.2, top.s * 0.11);
      ctx.beginPath();
      ctx.moveTo(base.x, base.y);
      ctx.lineTo(top.x, top.y);
      ctx.stroke();
      // Cap.
      ctx.fillStyle = '#251d24';
      ctx.beginPath();
      ctx.arc(top.x, top.y, Math.max(1.6, top.s * 0.22), 0, Math.PI * 2);
      ctx.fill();
      // Lantern.
      const lx = top.x, ly = top.y - Math.max(2, top.s * 0.34);
      const flick = 0.78 + 0.22 * Math.sin(t * 5.5 + z * 0.7 + side * 2.1);
      const rad = Math.max(5, top.s * 1.1) * (0.85 + 0.15 * flick);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const g = ctx.createRadialGradient(lx, ly, 0, lx, ly, rad * 3.6);
      g.addColorStop(0, `rgba(255,214,140,${0.8 * fog * flick})`);
      g.addColorStop(0.22, `rgba(255,166,86,${0.42 * fog * flick})`);
      g.addColorStop(1, 'rgba(255,140,70,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(lx, ly, rad * 3.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      ctx.fillStyle = `rgba(255,244,206,${0.95 * fog})`;
      ctx.beginPath();
      ctx.arc(lx, ly, Math.max(1.4, top.s * 0.25), 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawArch(ctx, view, t) {
  const z = 1908;
  const half = 23.5;
  const topY = 12.2;
  const left = project(view, -half, 0, z), right = project(view, half, 0, z);
  const topL = project(view, -half, topY, z), topR = project(view, half, topY, z);
  if (!left || !right || !topL || !topR) return;
  const fog = clamp(1 - (left.depth - 100) / 420, 0, 1);
  if (left.depth > 620) return;

  // Posts.
  for (const [base, top] of [[left, topL], [right, topR]]) {
    ctx.strokeStyle = `rgba(30,25,32,${0.92 * (0.3 + 0.7 * fog)})`;
    ctx.lineWidth = Math.max(3, top.s * 0.34);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(base.x, base.y);
    ctx.lineTo(top.x, top.y);
    ctx.stroke();
    ctx.strokeStyle = `rgba(255,190,120,${0.35 * fog})`;
    ctx.lineWidth = Math.max(1, top.s * 0.09);
    ctx.beginPath();
    ctx.moveTo(base.x - 1, base.y);
    ctx.lineTo(top.x - 1, top.y);
    ctx.stroke();
  }

  // Crossbeam and hanging banner.
  const bannerTopL = project(view, -20.5, topY - 0.6, z), bannerTopR = project(view, 20.5, topY - 0.6, z);
  const bannerBotL = project(view, -20.5, topY - 4.0, z), bannerBotR = project(view, 20.5, topY - 4.0, z);
  if (bannerTopL && bannerTopR && bannerBotL && bannerBotR) {
    // Beam.
    ctx.strokeStyle = `rgba(36,28,34,${0.95 * fog})`;
    ctx.lineWidth = Math.max(4, topL.s * 0.3);
    ctx.beginPath();
    ctx.moveTo(topL.x, topL.y - Math.max(2, topL.s * 0.2));
    ctx.lineTo(topR.x, topR.y - Math.max(2, topR.s * 0.2));
    ctx.stroke();

    // Banner cloth.
    const grad = ctx.createLinearGradient(bannerBotL.x, bannerBotL.y, bannerTopR.x, bannerTopR.y);
    grad.addColorStop(0, `rgba(18,48,52,${0.92 * (0.35 + 0.65 * fog)})`);
    grad.addColorStop(1, `rgba(30,72,70,${0.92 * (0.35 + 0.65 * fog)})`);
    ctx.fillStyle = grad;
    ctx.strokeStyle = `rgba(244,198,109,${0.85 * fog})`;
    ctx.lineWidth = Math.max(1.5, bannerTopL.s * 0.12);
    ctx.beginPath();
    ctx.moveTo(bannerTopL.x, bannerTopL.y);
    ctx.lineTo(bannerTopR.x, bannerTopR.y);
    ctx.lineTo(bannerBotR.x, bannerBotR.y);
    ctx.lineTo(bannerBotL.x, bannerBotL.y);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Lettering, billboarded along the cloth.
    const mx = (bannerTopL.x + bannerTopR.x + bannerBotL.x + bannerBotR.x) / 4;
    const my = (bannerTopL.y + bannerTopR.y + bannerBotL.y + bannerBotR.y) / 4;
    const wpx = Math.hypot(bannerTopR.x - bannerTopL.x, bannerTopR.y - bannerTopL.y);
    const angle = Math.atan2(bannerTopR.y - bannerTopL.y, bannerTopR.x - bannerTopL.x);
    if (wpx > 60) {
      ctx.save();
      ctx.translate(mx, my);
      ctx.rotate(angle);
      ctx.font = `700 ${Math.max(11, wpx * 0.088)}px "Trebuchet MS", "Segoe UI", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = `rgba(255,238,204,${0.95 * fog})`;
      try { ctx.letterSpacing = `${Math.max(1, wpx * 0.012)}px`; } catch (e) { /* older canvas */ }
      ctx.fillText('LANTERN FIELD', 0, 0);
      ctx.restore();
    }
  }

  // A lantern on each post top.
  for (const [top, side] of [[topL, -1], [topR, 1]]) {
    const lx = top.x, ly = top.y - Math.max(4, top.s * 0.55);
    const flick = 0.8 + 0.2 * Math.sin(t * 4.2 + side);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const g = ctx.createRadialGradient(lx, ly, 0, lx, ly, Math.max(16, top.s * 4.2));
    g.addColorStop(0, `rgba(255,220,150,${0.9 * fog * flick})`);
    g.addColorStop(0.3, `rgba(255,160,84,${0.42 * fog * flick})`);
    g.addColorStop(1, 'rgba(255,140,70,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(lx, ly, Math.max(16, top.s * 4.2), 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    ctx.fillStyle = `rgba(255,244,210,${0.95 * fog})`;
    ctx.beginPath();
    ctx.arc(lx, ly, Math.max(3, top.s * 0.42), 0, Math.PI * 2);
    ctx.fill();
  }
}

export function drawRunways(ctx, view, t) {
  // Flight order: apron strip, then the field (far), then its arch.
  drawStripBase(ctx, view, START_STRIP, false);
  drawLamps(ctx, view, START_STRIP, t);
  drawStripBase(ctx, view, RUNWAY, true);
  drawLamps(ctx, view, RUNWAY, t);
  drawArch(ctx, view, t);
}

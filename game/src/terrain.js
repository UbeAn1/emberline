// Painter's-algorithm canyon: a 10 m heightfield mesh drawn far-to-near, a teal river threaded
// through the trench, and a few warm glints riding the current. No textures, no dependencies.
import { HEIGHT, WIDTH } from './config.js';
import { project } from './camera.js';
import { terrainH, riverX, clamp, smoothstep } from './world.js';

const CELL = 10;
const COLS = 66;
const ROWS = 72;
const X_BACK = -340;
const X_FWD = 320;
const Z_BACK = -30;
const Z_FWD = 690;

// height -> base albedo: olive shelves, ochre cliffs, cream rimrock, mauve distance.
const STOPS = [
  [0, [60, 72, 54]],
  [5, [100, 96, 60]],
  [14, [164, 110, 72]],
  [27, [202, 130, 82]],
  [42, [226, 160, 108]],
  [56, [238, 188, 138]],
  [74, [228, 176, 146]],
  [104, [176, 134, 140]],
];
const FOG = [176, 126, 118];
const LIGHT = (() => { const l = [0.55, 0.42, 0.72]; const n = Math.hypot(...l); return l.map((v) => v / n); })();

const TERRAIN_STOPS = mapStops();
function mapStops() {
  return STOPS.map(([h, c]) => ({ h, c }));
}

function heightColor(h, out) {
  const stops = TERRAIN_STOPS;
  if (h <= stops[0].h) { out[0] = stops[0].c[0]; out[1] = stops[0].c[1]; out[2] = stops[0].c[2]; return; }
  for (let i = 1; i < stops.length; i++) {
    if (h <= stops[i].h) {
      const a = stops[i - 1], b = stops[i];
      const t = (h - a.h) / (b.h - a.h);
      out[0] = a.c[0] + (b.c[0] - a.c[0]) * t;
      out[1] = a.c[1] + (b.c[1] - a.c[1]) * t;
      out[2] = a.c[2] + (b.c[2] - a.c[2]) * t;
      return;
    }
  }
  const last = stops[stops.length - 1].c;
  out[0] = last[0]; out[1] = last[1]; out[2] = last[2];
}

const heights = new Float32Array((COLS + 1) * (ROWS + 1));
const col = [0, 0, 0];
const c00 = { x: 0, y: 0 }, c10 = { x: 0, y: 0 }, c01 = { x: 0, y: 0 }, c11 = { x: 0, y: 0 };

export function drawTerrain(ctx, view, t) {
  const camZ = view.cz, camX = view.cx;
  const gx = Math.floor(camX / CELL) * CELL + X_BACK;
  const gz = Math.floor(camZ / CELL) * CELL + Z_BACK;
  const W1 = COLS + 1;

  // Sample the heightfield once per vertex.
  for (let r = 0; r <= ROWS; r++) {
    const z = gz + r * CELL;
    const row = r * W1;
    for (let c = 0; c <= COLS; c++) heights[row + c] = terrainH(gx + c * CELL, z);
  }

  const cx = WIDTH / 2, cy = HEIGHT / 2;
  ctx.lineJoin = 'round';

  for (let r = ROWS - 1; r >= 0; r--) {
    const z0 = gz + r * CELL, z1 = z0 + CELL;
    const row0 = r * W1, row1 = row0 + W1;
    const depthRow = z0 - camZ;
    if (depthRow > 760) continue;
    const fog = smoothstep(190, 760, Math.max(0, depthRow));
    const farTint = smoothstep(950, 1750, z0) * 0.4; // the far canyon cools toward mauve
    const zWarm = 1 - smoothstep(60, 320, z0); // the apron catches a little more of the sunset

    for (let c = 0; c < COLS; c++) {
      const x0 = gx + c * CELL, x1 = x0 + CELL;
      const h00 = heights[row0 + c], h10 = heights[row0 + c + 1];
      const h01 = heights[row1 + c], h11 = heights[row1 + c + 1];

      // Project the four corners.
      const p00 = project(view, x0, h00, z0), p10 = project(view, x1, h10, z0);
      const p01 = project(view, x0, h01, z1), p11 = project(view, x1, h11, z1);
      if (!p00 || !p10 || !p01 || !p11) continue;
      let minX = p00.x, maxX = p00.x, minY = p00.y, maxY = p00.y;
      if (p10.x < minX) minX = p10.x; if (p10.x > maxX) maxX = p10.x;
      if (p01.x < minX) minX = p01.x; if (p01.x > maxX) maxX = p01.x;
      if (p11.x < minX) minX = p11.x; if (p11.x > maxX) maxX = p11.x;
      if (p10.y < minY) minY = p10.y; if (p10.y > maxY) maxY = p10.y;
      if (p01.y < minY) minY = p01.y; if (p01.y > maxY) maxY = p01.y;
      if (p11.y < minY) minY = p11.y; if (p11.y > maxY) maxY = p11.y;
      if (maxX < -40 || minX > WIDTH + 40 || maxY < -40 || minY > HEIGHT + 60) continue;

      const hAvg = (h00 + h10 + h01 + h11) * 0.25;

      // Face normal from the corner heights; canyon walls catch the low sun on the left bank.
      const gxs = ((h10 - h00) + (h11 - h01)) * 0.5 / CELL;
      const gzs = ((h01 - h00) + (h11 - h10)) * 0.5 / CELL;
      const inv = 1 / Math.sqrt(gxs * gxs + gzs * gzs + 1);
      const nx = -gxs * inv, ny = inv, nz = -gzs * inv;
      const ndl = nx * LIGHT[0] + ny * LIGHT[1] + nz * LIGHT[2];
      let shade = 0.34 + 0.68 * Math.max(0, ndl) + 0.10 * Math.max(0, -ndl * 0.5 + 0.2);
      shade *= 0.9 + 0.22 * Math.min(1, Math.max(0, hAvg) / 58);

      heightColor(hAvg, col);
      // Stratified banding + per-cell grain keep the mesh from reading as tiles.
      const band = 0.955 + 0.05 * Math.sin(hAvg * 0.62 + z0 * 0.021 + x0 * 0.008);
      const grain = 1 + (Math.sin(x0 * 12.9898 + z0 * 78.233) * 43758.5453 % 1) * 0.035;
      let rr = col[0] * shade * band * grain;
      let gg = col[1] * shade * band * grain;
      let bb = col[2] * shade * band * grain;
      // Warm sunset wash; the right bank falls into violet shadow.
      rr = rr * (1 + 0.16 * zWarm) + 14 * zWarm;
      gg = gg * (1 + 0.08 * zWarm) + 7 * zWarm;
      bb = bb * (1 - 0.05 * zWarm);
      if (farTint > 0) {
        rr = rr + (156 - rr) * farTint;
        gg = gg + (116 - gg) * farTint;
        bb = bb + (132 - bb) * farTint;
      }
      if (fog > 0) {
        rr = rr + (FOG[0] - rr) * fog;
        gg = gg + (FOG[1] - gg) * fog;
        bb = bb + (FOG[2] - bb) * fog;
      }
      const fill = `rgb(${clamp(rr, 0, 255) | 0},${clamp(gg, 0, 255) | 0},${clamp(bb, 0, 255) | 0})`;
      ctx.fillStyle = fill;
      ctx.strokeStyle = fill;
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      // Inflate by a hair so neighbouring cells overlap instead of showing seams.
      ctx.moveTo(p00.x, p00.y);
      ctx.lineTo(p10.x, p10.y);
      ctx.lineTo(p11.x, p11.y);
      ctx.lineTo(p01.x, p01.y);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    // River strip for this row (between z0 and z1), sitting a hand above the bed.
    if (z0 > 90 && z0 < 1850) {
      drawWaterRow(ctx, view, z0, z1, r, t);
    }
  }
}

function drawWaterRow(ctx, view, z0, z1, r, t) {
  const w0 = 11.0 + 2.0 * Math.sin(z0 * 0.011 + 0.8);
  const w1 = 11.0 + 2.0 * Math.sin(z1 * 0.011 + 0.8);
  const rx0 = riverX(z0), rx1 = riverX(z1);
  const a = project(view, rx0 - w0, 0.32, z0), b = project(view, rx0 + w0, 0.32, z0);
  const c = project(view, rx1 + w1, 0.32, z1), d = project(view, rx1 - w1, 0.32, z1);
  if (!a || !b || !c || !d) return;
  const depth = Math.max(0, z0 - view.cz);
  const fog = smoothstep(190, 760, depth);
  // Near water is deep teal; far water turns to the colour of the sky.
  const near = [16, 54, 64], far = [118, 104, 112];
  const rr = near[0] + (far[0] - near[0]) * fog;
  const gg = near[1] + (far[1] - near[1]) * fog;
  const bb = near[2] + (far[2] - near[2]) * fog;
  ctx.fillStyle = `rgb(${rr | 0},${gg | 0},${bb | 0})`;
  ctx.beginPath();
  ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.lineTo(c.x, c.y); ctx.lineTo(d.x, d.y);
  ctx.closePath();
  ctx.fill();

  // Warm reflection lane down the middle of the current.
  const mid0 = riverX(z0) + Math.sin(z0 * 0.05 + t * 0.5) * 2.2;
  const mid1 = riverX(z1) + Math.sin(z1 * 0.05 + t * 0.5) * 2.2;
  const m = project(view, mid0 - 2.0, 0.34, z0), n = project(view, mid0 + 2.0, 0.34, z0);
  const o = project(view, mid1 + 2.0, 0.34, z1), p = project(view, mid1 - 2.0, 0.34, z1);
  if (m && n && o && p) {
    ctx.fillStyle = `rgba(255,178,116,${0.10 + 0.22 * fog})`;
    ctx.beginPath();
    ctx.moveTo(m.x, m.y); ctx.lineTo(n.x, n.y); ctx.lineTo(o.x, o.y); ctx.lineTo(p.x, p.y);
    ctx.closePath();
    ctx.fill();
  }

  // Sparkles: a couple of short bright dashes on rows that face the sun.
  if (r % 2 === 0 && z0 < 1500) {
    for (let k = 0; k < 2; k++) {
      const zz = z0 + (k === 0 ? 2.2 : 7.1);
      const ph = Math.sin(zz * 0.37 + t * 1.6 + k * 2.1);
      const alpha = 0.18 + 0.42 * Math.max(0, ph);
      const xx = riverX(zz) + Math.sin(zz * 0.13 + k * 2.4 + t * 0.7) * 6.5;
      const q1 = project(view, xx - 1.3, 0.36, zz), q2 = project(view, xx + 1.3, 0.36, zz);
      if (q1 && q2) {
        ctx.strokeStyle = `rgba(255,224,170,${alpha})`;
        ctx.lineWidth = Math.max(0.8, Math.min(2.6, q1.s * 1.1));
        ctx.beginPath();
        ctx.moveTo(q1.x, q1.y);
        ctx.lineTo(q2.x, q2.y);
        ctx.stroke();
      }
    }
  }
}

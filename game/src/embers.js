// Drifting embers: warm motes of dusk light and woodsmoke that ride the valley wind.
// They give the canyon depth and a felt sense of speed at the edges of the frame without
// competing with the rings or the aircraft.
import { HEIGHT, WIDTH } from './config.js';
import { project } from './camera.js';
import { hash2 } from './random.js';
import { groundH } from './world.js';

const COUNT = 56;
const SPAN = 130;
const SIDE = 52;
const TAU = Math.PI * 2;

export function drawEmbers(ctx, view, flight, t, seed = 1) {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < COUNT; i++) {
    // Four hashes per ember: lane, lateral offset, height and drift speed.
    const h1 = hash2(i * 17 + 3, seed + 11);
    const h2 = hash2(i * 31 + 7, seed + 23);
    const h3 = hash2(i * 53 + 19, seed + 37);
    const h4 = hash2(i * 71 + 29, seed + 41);

    // The ember field slides against the aircraft and wraps ahead of it; fading at both ends of
    // the loop keeps the recycle invisible.
    const travel = (h1 * SPAN + t * (3.5 + h4 * 5.5)) % SPAN;
    const z = flight.z - 14 + travel;
    const x = flight.x + (h2 - 0.5) * SIDE * 2 + Math.sin(t * 0.62 + i * 1.9) * 3.4;
    // Keep the motes above the valley floor and loosely around the aircraft's altitude.
    const y = Math.max(
      groundH(x, z) + 1.2,
      flight.y + (h3 - 0.38) * 24 + Math.sin(t * 0.83 + i * 2.4) * 1.7,
    );
    const p = project(view, x, y, z);
    if (!p) continue;
    if (p.x < -24 || p.x > WIDTH + 24 || p.y < -24 || p.y > HEIGHT + 24) continue;

    const edge = Math.min(1, travel / 16) * Math.min(1, (SPAN - travel) / 24);
    if (edge <= 0.01) continue;

    const twinkle = 0.55 + 0.45 * Math.sin(t * 2.3 + i * 2.9 + h4 * TAU);
    const near = Math.min(1, p.depth / 24);
    const alpha = edge * (0.2 + 0.5 * twinkle) * (0.35 + 0.65 * near);
    const size = Math.max(0.7, Math.min(3.2, 0.05 * p.s * (0.7 + h3 * 0.9)));
    const color = i % 6 === 0 ? '#ffe3b0' : i % 3 === 0 ? '#ff9a5c' : '#ffbb72';

    // Soft halo plus a bright core: cheap additive glow without per-mote shadow blur.
    ctx.fillStyle = color;
    ctx.globalAlpha = alpha * 0.36;
    ctx.beginPath();
    ctx.arc(p.x, p.y, size * 2.6, 0, TAU);
    ctx.fill();
    ctx.globalAlpha = Math.min(1, alpha * 1.7);
    ctx.beginPath();
    ctx.arc(p.x, p.y, size, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
}

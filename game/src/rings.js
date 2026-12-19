// Lantern gates: warm gold hoops strung above the river, each hung with eight little lamps.
// The next gate burns brightest and breathes; passed gates cool to embers, missed ones to ash.
import { project } from './camera.js';
import { clamp } from './world.js';

const GOLD = [255, 208, 138];
const EMBER = [255, 130, 82];

function rgba(c, a) { return `rgba(${c[0]},${c[1]},${c[2]},${a})`; }

function drawGate(ctx, view, ring, flight, t, isNext) {
  const p = project(view, ring.x, ring.y, ring.z);
  if (!p) return;
  const r = ring.radius * p.s;
  if (r < 2) return;
  if (p.x + r < -80 || p.x - r > 1360) return;
  if (p.y + r < -80 || p.y - r > 800) return;

  const far = clamp((p.depth - 260) / 480, 0, 1);
  const fogA = 1 - far * 0.55;
  const passed = ring.result && ring.result !== 'missed';
  const missed = ring.result === 'missed';
  const pulse = 0.72 + 0.28 * Math.sin(t * 2.6 + ring.index * 0.8);

  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(-view.roll * 0.92);

  if (missed) {
    ctx.strokeStyle = `rgba(70,58,62,${0.34 * fogA})`;
    ctx.lineWidth = Math.max(2, r * 0.045);
    ctx.setLineDash([r * 0.5, r * 0.35]);
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
    return;
  }

  if (passed) {
    // The chase camera sits behind the Kestrel, so a passed hoop is already within a few
    // metres of the lens and would smear a giant ghost across the HUD. Let the flash and the
    // ember burst carry the moment; skip the already-threaded hoop.
    ctx.restore();
    return;
  }

  // ---- Live gate ----
  const hero = isNext ? 1 : 0.55;
  // As the hoop fills the view, cap its halo so it does not wash out the HUD beneath it.
  const near = clamp((p.depth - 16) / 42, 0.32, 1);
  const glowA = (isNext ? 0.9 : 0.5) * fogA * near;

  ctx.globalCompositeOperation = 'lighter';

  // Wide soft halo, then the body of the hoop.
  ctx.strokeStyle = rgba([255, 156, 82], 0.10 * glowA * (isNext ? pulse : 1));
  ctx.lineWidth = Math.min(r * 0.34, 104);
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = rgba(GOLD, 0.18 * glowA * (isNext ? pulse : 1));
  ctx.lineWidth = Math.min(r * 0.14, 42);
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = rgba(GOLD, (isNext ? 0.95 : 0.62) * fogA);
  ctx.lineWidth = Math.min(Math.max(2.2, r * 0.05), 16);
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = `rgba(255,246,218,${(isNext ? 0.9 : 0.55) * fogA})`;
  ctx.lineWidth = Math.min(Math.max(1.1, r * 0.017), 6);
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.stroke();

  // Fine inner ring, like the rim of a lantern.
  ctx.strokeStyle = rgba([255, 220, 170], 0.28 * fogA * hero);
  ctx.lineWidth = Math.min(Math.max(1, r * 0.012), 5);
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.93, 0, Math.PI * 2);
  ctx.stroke();

  // Hanging lamps around the hoop.
  const lamps = isNext ? 12 : 8;
  for (let i = 0; i < lamps; i++) {
    const a = (i / lamps) * Math.PI * 2 + 0.3 + ring.index * 0.37;
    const lx = Math.cos(a) * r, ly = Math.sin(a) * r;
    const big = i % (isNext ? 3 : 4) === 0;
    const lr = big ? Math.max(2.4, r * 0.055) : Math.max(1.4, r * 0.03);
    const lglow = big ? 0.34 * pulse : 0.18 * pulse;
    ctx.fillStyle = rgba([255, 170, 96], 0.22 * glowA);
    ctx.beginPath();
    ctx.arc(lx, ly, lr * 2.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = rgba([255, 236, 190], (big ? 0.95 : 0.7) * fogA);
    ctx.beginPath();
    ctx.arc(lx, ly, lr, 0, Math.PI * 2);
    ctx.fill();
    if (big) {
      ctx.fillStyle = rgba([255, 160, 86], lglow);
      ctx.beginPath();
      ctx.arc(lx, ly, lr * 1.7, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // A faint inner wash so the opening reads as lit air.
  const wash = ctx.createRadialGradient(0, 0, r * 0.1, 0, 0, r);
  wash.addColorStop(0, 'rgba(255,190,120,0)');
  wash.addColorStop(0.8, rgba([255, 178, 108], 0.035 * glowA));
  wash.addColorStop(1, rgba([255, 178, 108], 0.09 * glowA));
  ctx.fillStyle = wash;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();

  // A tiny twinkle drift around the next gate, so it reads as the live target at distance.
  if (isNext && r > 24) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 5; i++) {
      const a = t * 0.5 + i * 1.26 + ring.index;
      const rr = r * (1.08 + 0.07 * Math.sin(t * 1.3 + i));
      const sx = p.x + Math.cos(a) * rr;
      const sy = p.y + Math.sin(a) * rr * 0.96;
      const al = 0.3 + 0.4 * Math.max(0, Math.sin(t * 2.2 + i * 1.7));
      ctx.fillStyle = `rgba(255,224,170,${al * fogA})`;
      ctx.beginPath();
      ctx.arc(sx, sy, 1.6, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}

export function drawRings(ctx, view, world, flight, t) {
  const next = world.rings.find((r) => !r.result);
  const ordered = world.rings
    .map((ring) => ({ ring, depth: ring.z - view.cz }))
    .sort((a, b) => b.depth - a.depth);
  for (const { ring } of ordered) {
    if (ring.z - view.cz < -4) continue;
    drawGate(ctx, view, ring, flight, t, next === ring);
  }
}

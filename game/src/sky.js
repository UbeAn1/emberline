// The last light: a dusk gradient, a low sun hanging ahead-right, stacked cloud bars, and two
// hazy ridgelines behind the canyon. Everything is anchored to the projected horizon so the
// whole scene tilts with the bank.
import { HEIGHT, WIDTH } from './config.js';

const SUN_AZ = 0.34;
const SUN_EL = 0.105;

function ridgePath(ctx, spread, base, amp, seed, color) {
  ctx.beginPath();
  ctx.moveTo(-1600, 400);
  for (let x = -1600; x <= 1600; x += 28) {
    const y = base
      + Math.sin(x * 0.0042 + seed) * amp
      + Math.sin(x * 0.011 + seed * 2.3) * amp * 0.45
      + Math.sin(x * 0.027 + seed * 4.1) * amp * 0.18;
    ctx.lineTo(x, y);
  }
  ctx.lineTo(1600, 400);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
}

export function drawSky(ctx, view, t) {
  const { horizon, focal, roll, yaw, pitch } = view;
  const hz = Math.max(140, Math.min(980, horizon));

  // Sky gradient, anchored so the warm band always sits at the horizon.
  const grad = ctx.createLinearGradient(0, 0, 0, hz);
  grad.addColorStop(0, '#0b1528');
  grad.addColorStop(0.3, '#182a4a');
  grad.addColorStop(0.56, '#3a4a70');
  grad.addColorStop(0.74, '#7c617c');
  grad.addColorStop(0.87, '#c97b62');
  grad.addColorStop(1, '#ffc07a');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  // Everything below is drawn in the horizon frame: origin on the horizon line, tilted by bank.
  ctx.save();
  ctx.translate(WIDTH / 2, horizon);
  ctx.rotate(-roll);

  // Sun: azimuth relative to the camera heading; elevation fixed above the horizon.
  let az = SUN_AZ - yaw;
  while (az > Math.PI) az -= Math.PI * 2;
  while (az < -Math.PI) az += Math.PI * 2;
  const sunX = focal * Math.tan(az);
  const sunY = -focal * Math.tan(SUN_EL) - 26;

  // Wide warm wash across the horizon.
  const wash = ctx.createLinearGradient(0, -280, 0, 60);
  wash.addColorStop(0, 'rgba(255,170,110,0)');
  wash.addColorStop(0.62, 'rgba(255,158,100,0.18)');
  wash.addColorStop(1, 'rgba(255,196,130,0.42)');
  ctx.fillStyle = wash;
  ctx.fillRect(-1400, -300, 2800, 380);

  if (Math.abs(az) < 1.5) {
    const halo = ctx.createRadialGradient(sunX, sunY, 8, sunX, sunY, 620);
    halo.addColorStop(0, 'rgba(255,240,205,0.92)');
    halo.addColorStop(0.12, 'rgba(255,214,150,0.62)');
    halo.addColorStop(0.38, 'rgba(255,150,92,0.26)');
    halo.addColorStop(0.72, 'rgba(255,120,80,0.08)');
    halo.addColorStop(1, 'rgba(255,110,80,0)');
    ctx.fillStyle = halo;
    ctx.fillRect(sunX - 700, sunY - 700, 1400, 1400);

    const disc = ctx.createRadialGradient(sunX - 8, sunY - 8, 4, sunX, sunY, 46);
    disc.addColorStop(0, '#fff8e4');
    disc.addColorStop(0.55, '#ffe0a8');
    disc.addColorStop(1, 'rgba(255,190,120,0)');
    ctx.fillStyle = disc;
    ctx.beginPath();
    ctx.arc(sunX, sunY, 48, 0, Math.PI * 2);
    ctx.fill();
  }

  // Cloud bars: long, flat, underlit by the sun.
  const bars = [
    [-520, -160, 440, 15, 0.34, 0], [110, -212, 300, 11, 0.28, 1],
    [430, -132, 380, 13, 0.36, 2], [-140, -84, 520, 9, 0.24, 3],
    [770, -196, 300, 10, 0.24, 4], [-760, -244, 340, 9, 0.2, 5],
  ];
  for (const [bx, by, bw, bh, ba, bi] of bars) {
    const drift = Math.sin(t * 0.012 + bi * 1.7) * 26;
    const cx = bx + drift + focal * Math.tan(az) * 0.22;
    const g = ctx.createLinearGradient(0, by - bh, 0, by + bh);
    g.addColorStop(0, 'rgba(34,42,74,0)');
    g.addColorStop(0.3, `rgba(52,54,88,${ba})`);
    g.addColorStop(0.72, `rgba(255,158,116,${ba * 0.95})`);
    g.addColorStop(1, 'rgba(255,190,140,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(cx, by, bw / 2, bh, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Distant ridges: two receding layers in violet haze.
  ridgePath(ctx, 0, -54, 26, 1.3, 'rgba(92,72,104,0.62)');
  ridgePath(ctx, 0, -30, 18, 3.7, 'rgba(120,82,98,0.72)');
  ridgePath(ctx, 0, -10, 10, 6.1, 'rgba(158,98,96,0.7)');

  // Warm dust band right on the horizon.
  const dust = ctx.createLinearGradient(0, -38, 0, 26);
  dust.addColorStop(0, 'rgba(255,170,112,0)');
  dust.addColorStop(0.7, 'rgba(255,176,118,0.35)');
  dust.addColorStop(1, 'rgba(255,190,130,0)');
  ctx.fillStyle = dust;
  ctx.fillRect(-1600, -38, 3200, 64);
  ctx.restore();
}

// Soft warm vignette, called last by the renderer.
export function drawVignette(ctx) {
  const g = ctx.createRadialGradient(WIDTH / 2, HEIGHT * 0.46, HEIGHT * 0.3, WIDTH / 2, HEIGHT * 0.5, WIDTH * 0.74);
  g.addColorStop(0, 'rgba(8,10,20,0)');
  g.addColorStop(0.72, 'rgba(8,10,20,0.08)');
  g.addColorStop(1, 'rgba(6,8,16,0.52)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
}

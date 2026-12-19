// Lightweight feedback layer: grade toasts, combo lines, screen flashes, ember sparks.
import { HEIGHT, WIDTH } from './config.js';
import { createRandom } from './random.js';

const SERIF = '"Palatino Linotype", "Book Antiqua", Georgia, serif';
const UI = '"Trebuchet MS", "Segoe UI", sans-serif';

export function createEffects() {
  return { toasts: [], flash: 0, flashColor: '255,240,214', sparks: [], shake: 0, rng: createRandom(0x51ee7) };
}

export function clearEffects(fx) {
  fx.toasts.length = 0;
  fx.sparks.length = 0;
  fx.flash = 0;
  fx.shake = 0;
  fx.rng = createRandom(0x51ee7);
}

const GRADE_STYLE = {
  perfect: { color: '#ffd88a', glow: '255,196,100', sub: 'dead centre' },
  good: { color: '#ffe3b6', glow: '255,214,150', sub: 'through the gate' },
  edge: { color: '#ffc08a', glow: '255,150,90', sub: 'clipped the hoop' },
  graze: { color: '#e6a07c', glow: '210,120,80', sub: 'grazed it' },
  missed: { color: '#c98a86', glow: '160,80,80', sub: 'gate missed' },
};

export function addToast(fx, grade, points, combo, mult) {
  const st = GRADE_STYLE[grade] || GRADE_STYLE.good;
  fx.toasts.push({
    grade,
    label: grade === 'perfect' ? 'PERFECT' : grade === 'good' ? 'GOOD' : grade === 'edge' ? 'EDGE' : grade === 'graze' ? 'GRAZE' : 'MISSED',
    points,
    combo,
    mult,
    sub: st.sub,
    color: st.color,
    glow: st.glow,
    age: 0,
    ttl: grade === 'missed' ? 2.0 : 2.4,
  });
  if (fx.toasts.length > 3) fx.toasts.shift();
  if (grade === 'perfect') { flashEffect(fx, 0.16, '255,214,150'); fx.shake = Math.max(fx.shake, 0.35); }
  else if (grade === 'good') { flashEffect(fx, 0.08, '255,230,190'); fx.shake = Math.max(fx.shake, 0.2); }
  else if (grade === 'missed') { flashEffect(fx, 0.1, '190,90,80'); }
}

export function flashEffect(fx, amount, rgb = '255,240,214') {
  fx.flash = Math.max(fx.flash, amount);
  fx.flashColor = rgb;
}

export function addSparks(fx, n, x, y, z, color = '255,200,120') {
  for (let i = 0; i < n; i++) {
    const a = fx.rng() * Math.PI * 2;
    const sp = 2 + fx.rng() * 5;
    fx.sparks.push({
      x, y, z,
      vx: Math.cos(a) * sp * 0.6,
      vy: 0.6 + fx.rng() * 1.8,
      vz: Math.sin(a) * sp * 0.6,
      age: 0,
      ttl: 0.5 + fx.rng() * 0.7,
      color,
    });
  }
}

export function updateEffects(fx, dt) {
  fx.flash = Math.max(0, fx.flash - dt * 2.6);
  fx.shake = Math.max(0, fx.shake - dt * 2.4);
  for (const t of fx.toasts) t.age += dt;
  while (fx.toasts.length && fx.toasts[0].age > fx.toasts[0].ttl) fx.toasts.shift();
  for (const s of fx.sparks) {
    s.age += dt;
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    s.z += s.vz * dt;
    s.vy -= 2.4 * dt;
  }
  fx.sparks = fx.sparks.filter((s) => s.age < s.ttl);
}

function drawToast(ctx, toast, i) {
  const { age, ttl, color, glow, label, points, sub, mult, grade, combo } = toast;
  const inT = Math.min(1, age / 0.18);
  const outT = Math.max(0, Math.min(1, (age - (ttl - 0.45)) / 0.45));
  const alpha = inT * (1 - outT);
  if (alpha <= 0) return;
  const pop = 1 + 0.16 * Math.exp(-age * 9) * Math.sin(age * 26);
  const y = 158 - i * 54 - (1 - inT) * 10 - outT * 12;

  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(WIDTH / 2, y);
  ctx.scale(pop, pop);

  // Glow wash behind the text.
  const wash = ctx.createRadialGradient(0, 2, 4, 0, 2, 210);
  wash.addColorStop(0, `rgba(${glow},0.2)`);
  wash.addColorStop(0.55, `rgba(${glow},0.06)`);
  wash.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = wash;
  ctx.fillRect(-260, -50, 520, 88);

  // Hairline rules with diamonds.
  ctx.strokeStyle = `rgba(${glow},0.55)`;
  ctx.lineWidth = 1;
  for (const sgn of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(sgn * 132, 2);
    ctx.lineTo(sgn * 250, 2);
    ctx.stroke();
    ctx.fillStyle = `rgba(${glow},0.85)`;
    ctx.save();
    ctx.translate(sgn * 126, 2);
    ctx.rotate(Math.PI / 4);
    ctx.fillRect(-2.1, -2.1, 4.2, 4.2);
    ctx.restore();
  }

  // Label.
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `700 45px ${SERIF}`;
  try { ctx.letterSpacing = '8px'; } catch (e) { /* ignore */ }
  ctx.shadowColor = `rgba(${glow},0.7)`;
  ctx.shadowBlur = 22;
  ctx.fillStyle = color;
  ctx.fillText(label, 0, -2);
  ctx.shadowBlur = 0;

  // Points.
  if (grade !== 'missed') {
    ctx.font = `700 27px ${SERIF}`;
    try { ctx.letterSpacing = '1px'; } catch (e) { /* ignore */ }
    ctx.fillStyle = color;
    ctx.fillText(`+${points}`, 0, 34);
  } else {
    ctx.font = `600 12px ${UI}`;
    try { ctx.letterSpacing = '4px'; } catch (e) { /* ignore */ }
    ctx.fillStyle = 'rgba(255,210,190,0.8)';
    ctx.fillText('CHAIN LOST', 0, 32);
  }

  // Sub line: chain multiplier or a small note.
  let note = sub;
  if (grade !== 'missed' && grade !== 'graze') note = `chain ×${mult.toFixed(2)}  ·  +${combo > 1 ? Math.round((mult - 1) * 100) : 0}%`;
  ctx.font = `600 9.5px ${UI}`;
  try { ctx.letterSpacing = '2.8px'; } catch (e) { /* ignore */ }
  ctx.fillStyle = 'rgba(255,236,210,0.62)';
  ctx.fillText(note.toUpperCase(), 0, 55);
  ctx.restore();
}

export function drawEffects(ctx, fx, view, project) {
  // World-space embers.
  if (fx.sparks.length) {
    ctx.save();
    for (const s of fx.sparks) {
      const p = project(view, s.x, s.y, s.z);
      if (!p) continue;
      const k = 1 - s.age / s.ttl;
      const r = Math.max(0.6, p.s * 0.16 * k);
      ctx.fillStyle = `rgba(${s.color},${0.75 * k})`;
      ctx.beginPath();
      ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // Screen flash: soft edge glow for good gates, full wash for hard hits.
  if (fx.flash > 0.001) {
    ctx.save();
    const edge = ctx.createRadialGradient(WIDTH / 2, HEIGHT * 0.45, 200, WIDTH / 2, HEIGHT * 0.45, 760);
    edge.addColorStop(0, `rgba(${fx.flashColor},0)`);
    edge.addColorStop(0.62, `rgba(${fx.flashColor},${fx.flash * 0.25})`);
    edge.addColorStop(1, `rgba(${fx.flashColor},${fx.flash})`);
    ctx.fillStyle = edge;
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
    ctx.restore();
  }

  for (let i = fx.toasts.length - 1; i >= 0; i--) drawToast(ctx, fx.toasts[i], fx.toasts.length - 1 - i);
}

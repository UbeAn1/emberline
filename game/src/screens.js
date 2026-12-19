// Title, pause and debrief overlays. Everything is drawn on the canvas so the game needs no DOM UI.
import { HEIGHT, RING_COUNT, WIDTH, DUSK_SECONDS } from './config.js';

const SERIF = '"Palatino Linotype", "Book Antiqua", Georgia, serif';
const UI = '"Trebuchet MS", "Segoe UI", sans-serif';
const MONO = 'Consolas, "Cascadia Mono", monospace';

const CREAM = '#fff1d6';
const GOLD = '#f4c66d';
const CORAL = '#ff8566';
const TEAL = '#8fe6d8';

function font(ctx, weight, size, family, spacing) {
  ctx.font = `${weight} ${size}px ${family}`;
  if (spacing !== undefined) {
    try { ctx.letterSpacing = `${spacing}px`; } catch (e) { /* older canvas */ }
  }
}

function text(ctx, str, x, y, { weight = 600, size = 12, family = UI, color = CREAM, align = 'left', spacing = 0, alpha = 1, stroke, shadow, italic = false } = {}) {
  ctx.save();
  font(ctx, weight, size, family, spacing);
  if (italic) ctx.font = `italic ${weight} ${size}px ${family}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  if (stroke) {
    ctx.lineWidth = stroke;
    ctx.strokeStyle = 'rgba(10,8,12,0.72)';
    ctx.lineJoin = 'round';
    ctx.strokeText(str, x, y);
  }
  if (shadow) {
    ctx.shadowColor = shadow.color;
    ctx.shadowBlur = shadow.blur || 18;
    ctx.shadowOffsetY = shadow.offsetY || 0;
  }
  ctx.fillStyle = color;
  ctx.globalAlpha *= alpha;
  ctx.fillText(str, x, y);
  ctx.restore();
}

function diamond(ctx, x, y, r, color) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(Math.PI / 4);
  ctx.fillStyle = color;
  ctx.fillRect(-r, -r, r * 2, r * 2);
  ctx.restore();
}

function rule(ctx, x0, x1, y, alpha = 0.45) {
  const g = ctx.createLinearGradient(x0, 0, x1, 0);
  g.addColorStop(0, 'rgba(244,198,109,0)');
  g.addColorStop(0.15, `rgba(244,198,109,${alpha})`);
  g.addColorStop(0.85, `rgba(244,198,109,${alpha})`);
  g.addColorStop(1, 'rgba(244,198,109,0)');
  ctx.strokeStyle = g;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(x0, y + 0.5);
  ctx.lineTo(x1, y + 0.5);
  ctx.stroke();
}

function card(ctx, x, y, w, h, { fill = 'rgba(14,12,18,0.86)', border = 'rgba(244,198,109,0.28)' } = {}) {
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.55)';
  ctx.shadowBlur = 40;
  ctx.shadowOffsetY = 14;
  const g = ctx.createLinearGradient(x, y, x + w * 0.7, y + h);
  g.addColorStop(0, 'rgba(28,22,28,0.94)');
  g.addColorStop(0.5, fill);
  g.addColorStop(1, 'rgba(10,9,13,0.92)');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 5); ctx.fill();
  ctx.restore();

  // Double border, warm top light.
  ctx.strokeStyle = border;
  ctx.lineWidth = 1;
  ctx.beginPath(); ctx.roundRect(x + 0.5, y + 0.5, w - 1, h - 1, 5); ctx.stroke();
  ctx.strokeStyle = 'rgba(244,198,109,0.09)';
  ctx.beginPath(); ctx.roundRect(x + 6.5, y + 6.5, w - 13, h - 13, 3); ctx.stroke();
  const topGlow = ctx.createLinearGradient(x, 0, x + w, 0);
  topGlow.addColorStop(0, 'rgba(244,198,109,0)');
  topGlow.addColorStop(0.28, 'rgba(244,198,109,0.5)');
  topGlow.addColorStop(0.7, 'rgba(255,235,200,0.4)');
  topGlow.addColorStop(1, 'rgba(244,198,109,0)');
  ctx.strokeStyle = topGlow;
  ctx.lineWidth = 1.4;
  ctx.beginPath(); ctx.moveTo(x + 12, y + 0.7); ctx.lineTo(x + w - 12, y + 0.7); ctx.stroke();
  // Corner ornaments.
  for (const [cx, cy, sx, sy] of [[x + 14, y + 14, 1, 1], [x + w - 14, y + 14, -1, 1], [x + 14, y + h - 14, 1, -1], [x + w - 14, y + h - 14, -1, -1]]) {
    ctx.strokeStyle = 'rgba(244,198,109,0.52)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(cx + sx * 10, cy);
    ctx.lineTo(cx, cy);
    ctx.lineTo(cx, cy + sy * 10);
    ctx.stroke();
  }
}

function keycap(ctx, x, y, label, minW = 24) {
  ctx.save();
  font(ctx, 700, 10, MONO, 0);
  const tw = ctx.measureText(label).width;
  const w = Math.max(minW, tw + 14);
  const h = 20;
  const g = ctx.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, 'rgba(255,241,214,0.16)');
  g.addColorStop(1, 'rgba(255,241,214,0.06)');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 4); ctx.fill();
  ctx.strokeStyle = 'rgba(255,241,214,0.42)';
  ctx.lineWidth = 1;
  ctx.beginPath(); ctx.roundRect(x + 0.5, y + 0.5, w - 1, h - 1, 4); ctx.stroke();
  ctx.strokeStyle = 'rgba(0,0,0,0.5)';
  ctx.beginPath(); ctx.moveTo(x + 4, y + h); ctx.lineTo(x + w - 4, y + h); ctx.stroke();
  ctx.fillStyle = CREAM;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x + w / 2, y + h / 2 + 0.5);
  ctx.restore();
  return w;
}

function keycapWidth(ctx, label, minW = 24) {
  ctx.save();
  font(ctx, 700, 10, MONO, 0);
  const w = Math.max(minW, ctx.measureText(label).width + 14);
  ctx.restore();
  return w;
}

function spark(ctx, t, x, y) {
  // Slow drifting embers at the card edge.
  ctx.save();
  for (let i = 0; i < 7; i++) {
    const px = x + ((i * 137.5) % 220) - 110 + Math.sin(t * 0.35 + i) * 14;
    const py = y - ((t * (7 + i * 1.7) + i * 41) % 180);
    const a = 0.16 + 0.14 * Math.sin(t * 1.3 + i * 2);
    ctx.fillStyle = `rgba(255,176,110,${Math.max(0, a)})`;
    ctx.beginPath(); ctx.arc(px, py, 1.2 + (i % 3) * 0.5, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

function soundLabel(state) {
  return state.muted ? 'M  ·  SOUND OFF' : 'M  ·  SOUND ON';
}

// ------------------------------------------------------------------- title
export function drawTitle(ctx, state) {
  const { t, best, seed = 1 } = state;
  // Left-hand dusk wash so the card sits on the valley.
  const wash = ctx.createLinearGradient(0, 0, 860, 0);
  wash.addColorStop(0, 'rgba(7,8,14,0.82)');
  wash.addColorStop(0.55, 'rgba(8,9,15,0.42)');
  wash.addColorStop(1, 'rgba(8,9,15,0)');
  ctx.fillStyle = wash;
  ctx.fillRect(0, 0, 860, HEIGHT);
  const top = ctx.createLinearGradient(0, 0, 0, 220);
  top.addColorStop(0, 'rgba(7,8,14,0.55)');
  top.addColorStop(1, 'rgba(7,8,14,0)');
  ctx.fillStyle = top; ctx.fillRect(0, 0, WIDTH, 220);

  const x = 56, y = 70, w = 612, h = 528;
  spark(ctx, t, x + w - 40, y + 120);
  card(ctx, x, y, w, h);

  const L = x + 40;
  text(ctx, 'DUSK VALLEY  ·  MISSION 01', L, y + 52, { weight: 600, size: 10, spacing: 3.8, color: GOLD });
  diamond(ctx, x + w - 40, y + 48, 3.4, 'rgba(244,198,109,0.8)');

  // Title in warm brass-to-cream.
  ctx.save();
  font(ctx, 700, 77, SERIF, 4.5);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.shadowColor = 'rgba(255,150,70,0.4)';
  ctx.shadowBlur = 34;
  const tg = ctx.createLinearGradient(0, y + 82, 0, y + 150);
  tg.addColorStop(0, '#fff4dc');
  tg.addColorStop(0.55, '#ffe1ae');
  tg.addColorStop(1, '#eeb268');
  ctx.fillStyle = tg;
  ctx.fillText('EMBERLINE', L - 2, y + 144);
  ctx.restore();
  text(ctx, 'The Last Mail Run', L + 2, y + 184, { weight: 400, size: 25, family: SERIF, italic: true, color: 'rgba(255,214,160,0.92)' });
  rule(ctx, L, x + w - 40, y + 204);

  text(ctx, 'Lift off the valley strip, thread twelve ember gates, and set your', L, y + 236, { weight: 400, size: 13, color: 'rgba(255,241,214,0.8)' });
  text(ctx, 'courier down at Lantern Field before the last light leaves the ridge.', L, y + 256, { weight: 400, size: 13, color: 'rgba(255,241,214,0.8)' });

  // Controls, two columns.
  text(ctx, 'CONTROLS', L, y + 292, { size: 8.5, spacing: 3, color: 'rgba(255,241,214,0.44)' });
  const rowsL = [['W / S', 'throttle'], ['↑ / ↓', 'climb and dive'], ['← / →', 'bank the wings'], ['A / D', 'rudder']];
  const rowsR = [['SHIFT', 'full power'], ['G', 'landing gear'], ['R', 'restart run'], ['P', 'pause']];
  for (let i = 0; i < 4; i++) {
    const ry = y + 304 + i * 27;
    const kw = keycap(ctx, L, ry, rowsL[i][0]);
    text(ctx, rowsL[i][1], L + Math.max(kw + 10, 54), ry + 14, { weight: 400, size: 11, color: 'rgba(255,241,214,0.82)' });
    const rx = x + 328;
    const kw2 = keycap(ctx, rx, ry, rowsR[i][0]);
    text(ctx, rowsR[i][1], rx + Math.max(kw2 + 10, 54), ry + 14, { weight: 400, size: 11, color: 'rgba(255,241,214,0.82)' });
  }
  // Mouse / touch alternative, so the game is playable with one hand on the pointer.
  keycap(ctx, L, y + 412, 'MOUSE');
  text(ctx, 'move to steer  ·  hold button for power', L + 68, y + 426, { weight: 400, size: 11, color: 'rgba(255,241,214,0.82)' });

  // Start prompt.
  const pulse = 0.72 + 0.28 * Math.sin(t * 2.6);
  const sy = y + h - 66;
  rule(ctx, L, x + w - 40, sy - 12, 0.28);
  ctx.save();
  ctx.globalAlpha = pulse;
  text(ctx, 'PRESS ENTER OR CLICK TO FLY', L, sy + 20, { weight: 700, size: 13, spacing: 3.2, color: '#ffe7b8', shadow: { color: 'rgba(255,170,90,0.55)', blur: 14 } });
  ctx.restore();
  // Small arrow.
  ctx.save();
  ctx.globalAlpha = pulse;
  ctx.fillStyle = GOLD;
  ctx.beginPath();
  ctx.moveTo(x + w - 44, sy + 15);
  ctx.lineTo(x + w - 32, sy + 15);
  ctx.lineTo(x + w - 38, sy + 9);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  text(ctx, `BEST ${String(best).padStart(5, '0')}   ·   SEED ${seed}`, L, y + h - 20, { size: 9, family: MONO, spacing: 1.6, color: 'rgba(255,241,214,0.55)' });
  text(ctx, soundLabel(state), x + w - 40, y + h - 20, { size: 9, family: MONO, spacing: 1.6, align: 'right', color: 'rgba(255,241,214,0.55)' });

  // Tiny lantern mark on the card.
  ctx.save();
  ctx.translate(x + w - 54, y + 48);
  ctx.strokeStyle = 'rgba(244,198,109,0.65)';
  ctx.lineWidth = 1.4;
  ctx.beginPath(); ctx.arc(0, 0, 7, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = '#ff9a66';
  ctx.beginPath(); ctx.arc(0, 0, 3.1, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

// ------------------------------------------------------------------- pause
export function drawPause(ctx, state) {
  ctx.fillStyle = 'rgba(6,7,11,0.68)';
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  const w = 540, h = 300, x = WIDTH / 2 - w / 2, y = 176;
  card(ctx, x, y, w, h, { fill: 'rgba(13,11,17,0.9)' });
  text(ctx, 'THE DUSK WAITS', WIDTH / 2, y + 48, { size: 9.5, spacing: 4, align: 'center', color: GOLD });
  text(ctx, 'PAUSED', WIDTH / 2, y + 112, { weight: 700, size: 56, family: SERIF, spacing: 5, align: 'center', color: CREAM, shadow: { color: 'rgba(255,170,90,0.35)', blur: 26 } });
  rule(ctx, x + 80, x + w - 80, y + 134, 0.35);
  text(ctx, 'A breath above the valley. The mail can wait a moment.', WIDTH / 2, y + 164, { weight: 400, size: 12.5, align: 'center', color: 'rgba(255,241,214,0.74)' });

  const rowY = y + 196;
  const items = [['P  /  ESC', 'resume'], ['R', 'restart'], ['M', 'sound']];
  let total = 0;
  const widths = items.map(([k, l]) => keycapWidth(ctx, k) + 10 + (l.length * 5.6));
  total = widths.reduce((a, b) => a + b, 0) + 22 * (items.length - 1);
  let cx = WIDTH / 2 - total / 2;
  for (let i = 0; i < items.length; i++) {
    const kw = keycap(ctx, cx, rowY, items[i][0]);
    text(ctx, items[i][1], cx + kw + 9, rowY + 14, { size: 11, color: 'rgba(255,241,214,0.75)' });
    cx += widths[i] + 22;
  }
  text(ctx, 'PRESS P OR ESC TO RESUME', WIDTH / 2, y + h - 26, { size: 8.5, spacing: 3.2, align: 'center', color: 'rgba(255,241,214,0.45)' });
}

// ------------------------------------------------------------------- result
function outcomeCopy(outcome, flight) {
  if (outcome === 'landed') {
    if (flight.ringsPassed === RING_COUNT && flight.health === 3) {
      return { eyebrow: 'A CLEAN RUN  ·  DUSK VALLEY', title: 'LANTERN FIELD', sub: 'Every gate, every ember, every lantern. The valley will sing about this one.' };
    }
    return { eyebrow: 'MISSION COMPLETE  ·  DUSK VALLEY', title: 'LANTERN FIELD', sub: 'The evening mail is in the keeper\'s hands. The lamps are lit for you.' };
  }
  if (outcome === 'crashed') {
    return { eyebrow: 'FLIGHT LOST  ·  DUSK VALLEY', title: 'DUSK CLAIMED', sub: 'The ridge keeps what it catches. The mail waits for the next lantern.' };
  }
  return { eyebrow: 'OUT OF TIME  ·  DUSK VALLEY', title: 'NIGHT FELL', sub: 'The last light left the ridge before the strip came into view.' };
}

export function drawResult(ctx, state) {
  const { flight, best, newBest, outcome, t } = state;
  ctx.fillStyle = 'rgba(6,7,11,0.7)';
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
  const topShade = ctx.createLinearGradient(0, 0, 0, 160);
  topShade.addColorStop(0, 'rgba(6,7,11,0.65)');
  topShade.addColorStop(1, 'rgba(6,7,11,0)');
  ctx.fillStyle = topShade; ctx.fillRect(0, 0, WIDTH, 160);

  const x = 206, y = 34, w = 868, h = 570;
  spark(ctx, t, x + w - 30, y + 140);
  card(ctx, x, y, w, h, { fill: 'rgba(13,11,17,0.93)' });

  const copy = outcomeCopy(outcome, flight);
  const L = x + 42, R = x + w - 42;

  text(ctx, copy.eyebrow, L, y + 50, { size: 9.5, spacing: 3.6, color: outcome === 'landed' ? GOLD : '#e8a98f' });
  diamond(ctx, R, y + 46, 3.2, 'rgba(244,198,109,0.75)');
  const landed = outcome === 'landed';
  text(ctx, copy.title, L - 2, y + 112, {
    weight: 700, size: 58, family: SERIF, spacing: 3.5,
    color: landed ? CREAM : '#f0d7cb',
    shadow: { color: landed ? 'rgba(255,150,70,0.38)' : 'rgba(180,80,60,0.35)', blur: 28 },
  });
  text(ctx, copy.sub, L + 1, y + 146, { weight: 400, size: 13, family: SERIF, italic: true, color: 'rgba(255,241,214,0.72)' });
  rule(ctx, L, R, y + 166);

  // ---- left column: flight record
  const colL = L, colR = x + 468;
  text(ctx, 'FLIGHT RECORD', colL, y + 198, { size: 8.5, spacing: 3, color: 'rgba(255,241,214,0.44)' });
  let ry = y + 228;
  const row = (label, value, color = CREAM, mono = false) => {
    text(ctx, label, colL, ry, { weight: 400, size: 11.5, color: 'rgba(255,241,214,0.68)' });
    text(ctx, value, colR - 26, ry, { weight: 700, size: 11.5, family: mono ? MONO : UI, color, align: 'right', spacing: 0.6 });
    ry += 25;
  };
  row('Ember gates threaded', `${flight.ringsPassed} / ${RING_COUNT}`, flight.ringsPassed === RING_COUNT ? GOLD : CREAM, true);
  row('Perfect  ·  Good', `${flight.perfects}  ·  ${flight.goods}`);
  row('Edge  ·  Graze  ·  Missed', `${flight.edges}  ·  ${flight.grazes}  ·  ${flight.misses}`, 'rgba(255,241,214,0.86)');
  row('Best chain', flight.bestCombo > 0 ? `${flight.bestCombo} clean gate${flight.bestCombo > 1 ? 's' : ''}` : '—');
  row('Hull remaining', `${flight.health} / 3`, flight.health > 0 ? CREAM : CORAL);
  if (landed && flight.landing) {
    const ld = flight.landing;
    row('Touchdown speed', `${Math.round(ld.speed)} kt`, 'rgba(255,241,214,0.88)', true);
    row('Sink rate', `${ld.sink.toFixed(1)} m/s`, 'rgba(255,241,214,0.88)', true);
    row('Strip centre', `${Math.round(ld.center * 100)}%`, ld.center > 0.7 ? TEAL : CREAM, true);
    row('Dusk left', `${flight.timeLeft.toFixed(1)} s`, 'rgba(255,241,214,0.88)', true);
  } else {
    row('Dusk left', `${Math.max(0, flight.timeLeft).toFixed(1)} s`, 'rgba(255,241,214,0.88)', true);
  }

  // ---- right column: score breakdown
  text(ctx, 'SCORE', colR, y + 198, { size: 8.5, spacing: 3, color: 'rgba(255,241,214,0.44)' });
  let sy = y + 234;
  const scoreRow = (label, value, color = 'rgba(255,241,214,0.86)') => {
    text(ctx, label, colR, sy, { weight: 400, size: 11.5, color: 'rgba(255,241,214,0.66)' });
    text(ctx, value, R, sy, { weight: 600, size: 12.5, family: MONO, color, align: 'right' });
    sy += 27;
  };
  scoreRow('Ember gates', `+${flight.ringScore}`, GOLD);
  scoreRow('Lantern Field bonus', flight.landingBonus > 0 ? `+${flight.landingBonus}` : '—', flight.landingBonus > 0 ? GOLD : 'rgba(255,241,214,0.4)');
  scoreRow('Dusk time bonus', flight.timeBonus > 0 ? `+${flight.timeBonus}` : '—', flight.timeBonus > 0 ? GOLD : 'rgba(255,241,214,0.4)');
  // Divider.
  const dy = sy + 4;
  const dg = ctx.createLinearGradient(colR, 0, R, 0);
  dg.addColorStop(0, 'rgba(244,198,109,0.05)');
  dg.addColorStop(0.5, 'rgba(244,198,109,0.45)');
  dg.addColorStop(1, 'rgba(244,198,109,0.05)');
  ctx.strokeStyle = dg; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(colR, dy + 0.5); ctx.lineTo(R, dy + 0.5); ctx.stroke();

  text(ctx, 'TOTAL', colR, dy + 42, { size: 9, spacing: 3.2, color: 'rgba(255,241,214,0.5)' });
  text(ctx, String(Math.round(flight.score)).padStart(5, '0'), R, dy + 88, {
    weight: 700, size: 58, family: MONO, align: 'right', color: CREAM,
    shadow: { color: 'rgba(255,160,80,0.32)', blur: 24 },
  });

  if (newBest) {
    // Small brass stamp.
    ctx.save();
    ctx.translate(colR + 44, dy + 90);
    ctx.rotate(-0.08);
    ctx.strokeStyle = 'rgba(244,198,109,0.8)';
    ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.roundRect(-40, -13, 80, 26, 3); ctx.stroke();
    ctx.fillStyle = 'rgba(244,198,109,0.12)';
    ctx.beginPath(); ctx.roundRect(-40, -13, 80, 26, 3); ctx.fill();
    text(ctx, 'NEW BEST', 0, 3.5, { weight: 700, size: 9, spacing: 2.2, align: 'center', color: GOLD });
    ctx.restore();
  }
  text(ctx, `BEST  ${String(Math.max(best, Math.round(flight.score))).padStart(5, '0')}`, R, dy + 112, { size: 9, family: MONO, align: 'right', spacing: 1.6, color: 'rgba(255,241,214,0.52)' });

  // ---- footer
  const fy = y + h - 62;
  rule(ctx, L, R, fy - 14, 0.26);
  const pulse = 0.72 + 0.28 * Math.sin(t * 2.6);
  ctx.save();
  ctx.globalAlpha = pulse;
  text(ctx, 'ENTER / CLICK  —  FLY AGAIN', L, fy + 16, { weight: 700, size: 12, spacing: 3, color: '#ffe7b8', shadow: { color: 'rgba(255,170,90,0.5)', blur: 12 } });
  ctx.restore();
  text(ctx, 'ESC  —  TITLE      M  —  SOUND', R, fy + 16, { size: 9, spacing: 2.2, align: 'right', color: 'rgba(255,241,214,0.52)' });
  text(ctx, `DUSK VALLEY  ·  ${DUSK_SECONDS}-SECOND DUSK  ·  SEED ${state.seed ?? 1}`, L, y + h - 18, { size: 8, spacing: 2.2, color: 'rgba(255,241,214,0.34)' });
}

export function drawStageText(ctx, state) {
  // Small intro caption shown for the first moments of a run.
  const { flight, t, stageAge } = state;
  void flight; void t; void stageAge;
}

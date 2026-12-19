// Arcade flight model for the Kestrel: forgiving bank-to-turn handling, a throttle that matters,
// a forgiving 3-heart hull and a single clean landing strip at Lantern Field.
import {
  DUSK_SECONDS, HULL_MAX, KNOTS_TO_MPS, RING_RADIUS, RUNWAY, SPEED, START,
} from './config.js';
import { clamp, groundH, withinRunway } from './world.js';

const ANGLE = Math.PI * 2;
const wrap = (a) => { while (a > Math.PI) a -= ANGLE; while (a < -Math.PI) a += ANGLE; return a; };
const dampTo = (v, target, rate, dt) => v + (target - v) * (1 - Math.exp(-rate * dt));

export const RING_GRADES = [
  { key: 'perfect', label: 'PERFECT', error: 0.32, base: 240, clean: true, add: 2 },
  { key: 'good', label: 'GOOD', error: 0.68, base: 140, clean: true, add: 1 },
  { key: 'edge', label: 'EDGE', error: 1.0, base: 70, clean: false, add: 0 },
  { key: 'graze', label: 'GRAZE', error: 1.38, base: 40, clean: false, add: 0 },
];

export function createFlight(world, best = 0) {
  const f = {
    world, best,
    x: START.x, y: START.y, z: START.z,
    yaw: 0, pitch: 0, roll: 0,
    speed: 0, throttle: 0.7, gear: 1,
    vy: 0, yawRate: 0,
    onGround: true, invuln: 0, landT: 0, finishT: 0,
    phase: 'ready', // ready | air | landed | crashed | timeup
    health: HULL_MAX, timeLeft: DUSK_SECONDS, elapsed: 0,
    score: 0, ringScore: 0, landingBonus: 0, timeBonus: 0,
    combo: 0, bestCombo: 0, ringsPassed: 0, perfects: 0, goods: 0, edges: 0, grazes: 0, misses: 0,
    hits: 0, landing: null,
    forward: { x: 0, y: 0, z: 1 },
    events: [],
  };
  return f;
}

export function resetFlight(f, world, best = f.best) {
  const fresh = createFlight(world, best);
  for (const k of Object.keys(f)) delete f[k];
  Object.assign(f, fresh);
  return f;
}

function setForward(f) {
  const cp = Math.cos(f.pitch), sp = Math.sin(f.pitch), sy = Math.sin(f.yaw), cy = Math.cos(f.yaw);
  f.forward.x = sy * cp;
  f.forward.y = sp;
  f.forward.z = cy * cp;
}

function crossRing(f, ring, x, y) {
  const dx = (x - ring.x) / RING_RADIUS;
  const dy = (y - ring.y) / RING_RADIUS;
  const error = Math.hypot(dx, dy);
  const grade = RING_GRADES.find((g) => error <= g.error);
  if (!grade) {
    ring.result = 'missed';
    f.misses++;
    f.combo = 0;
    f.events.push({ type: 'miss', ring: ring.index, error });
    return;
  }
  ring.result = grade.key;
  ring.lit = true;
  f.ringsPassed++;
  if (grade.key === 'perfect') f.perfects++;
  else if (grade.key === 'good') f.goods++;
  else if (grade.key === 'edge') f.edges++;
  else f.grazes++;
  let mult = 1;
  if (grade.clean) {
    f.combo++;
    f.bestCombo = Math.max(f.bestCombo, f.combo);
    mult = 1 + 0.25 * Math.min(f.combo - 1, 4);
  } else {
    f.combo = 0;
  }
  const points = Math.round(grade.base * mult);
  f.ringScore += points;
  f.score += points;
  f.timeLeft = Math.min(DUSK_SECONDS, f.timeLeft + 3 + grade.add);
  f.events.push({
    type: 'ring', ring: ring.index, grade: grade.key, label: grade.label,
    points, mult, error, errorX: dx, errorY: dy,
  });
}

export function updateFlight(f, input, dt, world) {
  f.events.length = 0;
  f.elapsed += dt;
  const climb = clamp(input.climb || 0, -1, 1);
  const bank = clamp(input.bank || 0, -1, 1);
  const thr = clamp(input.throttle ?? f.throttle, 0, 1);
  const wantGear = (input.gear ?? f.gear) ? 1 : 0;
  f.gear = wantGear;
  f.throttle = thr;
  if (f.invuln > 0) f.invuln = Math.max(0, f.invuln - dt);

  if (f.phase === 'crashed' || f.phase === 'timeup') {
    setForward(f);
    return f;
  }

  if (f.phase === 'landed') {
    // Roll out on the strip, then the run is scored.
    f.landT += dt;
    f.speed = Math.max(0, f.speed - 26 * dt);
    f.roll = dampTo(f.roll, 0, 7, dt);
    f.pitch = dampTo(f.pitch, 0, 7, dt);
    f.yaw = dampTo(f.yaw, 0, 3.5, dt);
    f.x = dampTo(f.x, RUNWAY.x, 2.2, dt);
    f.y = 2.0;
    const ms = f.speed * KNOTS_TO_MPS;
    f.z += Math.cos(f.yaw) * ms * dt;
    setForward(f);
    if (f.landT > 1.5) {
      f.phase = 'scored';
      f.timeBonus = Math.round(f.timeLeft) * 15;
      f.score += f.landingBonus + f.timeBonus;
      f.events.push({ type: 'scored' });
    }
    return f;
  }

  const onGround = f.phase === 'ready';
  const targetSpeed = SPEED.idle + (SPEED.full - SPEED.idle) * thr;
  const prevZ = f.z, prevY = f.y;

  if (onGround) {
    // Take-off roll on the apron strip: throttle up, ease back on the stick, lift off.
    f.y = 2.0;
    f.x = START.x;
    f.yaw = 0;
    f.roll = 0;
    f.speed += (targetSpeed - f.speed) * 0.95 * dt;
    f.pitch = dampTo(f.pitch, climb > 0.15 ? 0.15 : 0, 5.0, dt);
    const ms = f.speed * KNOTS_TO_MPS;
    f.z += ms * dt;
    if (f.z > 46 || (!(climb > 0.15) && f.speed > 95)) {
      // Past the strip or rolling too fast: the Kestrel unsticks on its own.
    }
    if (f.speed >= SPEED.lift || (f.speed >= SPEED.rotate && f.pitch > 0.055)) {
      f.phase = 'air';
      f.onGround = false;
      f.pitch = Math.max(f.pitch, 0.1);
      f.y = 2.0;
      f.events.push({ type: 'takeoff' });
    }
    setForward(f);
    f.vy = 0;
    f.yawRate = 0;
    return f;
  }

  // ---- Airborne ----
  const spdFactor = clamp(f.speed / 95, 0.5, 1.4);
  const stall = clamp((SPEED.stall - f.speed) / 18, 0, 1);
  const pitchTarget = climb * 0.34 - stall * 0.1;
  const rollTarget = bank * 0.92;
  f.pitch = dampTo(f.pitch, pitchTarget, 4.8, dt);
  f.roll = dampTo(f.roll, rollTarget, 4.4, dt);
  const yawRate = Math.sin(f.roll) * 1.02 * spdFactor;
  const rudder = clamp(input.rudder || 0, -1, 1);
  f.yaw += (yawRate + rudder * 0.62) * dt;
  f.yawRate = yawRate + rudder * 0.62;

  // Throttle chases its target; climbing bleeds speed, diving builds it.
  f.speed += ((targetSpeed - f.speed) * 0.62 - f.pitch * 20 - Math.abs(f.roll) * 5.5) * dt;
  f.speed = clamp(f.speed, 36, 168);

  setForward(f);
  const ms = f.speed * KNOTS_TO_MPS;
  f.x += f.forward.x * ms * dt;
  f.y += f.forward.y * ms * dt;
  f.z += f.forward.z * ms * dt;
  // A stalled wing sinks; it does not break the controls.
  if (f.speed < SPEED.stall) f.y -= (SPEED.stall - f.speed) * 0.16 * dt;
  f.vy = (f.y - prevY) / dt;

  // Keep the craft inside the canyon's outer rim so the chase camera never leaves the world.
  const hi = 172;
  if (f.y > hi) { f.y = hi; if (f.pitch > 0) f.pitch = dampTo(f.pitch, 0, 4, dt); }

  // Gate crossings, interpolated across this step.
  if (f.z > prevZ) {
    for (const ring of world.rings) {
      if (ring.lit || ring.result) continue;
      if (prevZ < ring.z && f.z >= ring.z) {
        const t = (ring.z - prevZ) / (f.z - prevZ);
        crossRing(f, ring, f.x - f.forward.x * ms * dt * (1 - t), f.y - f.forward.y * ms * dt * (1 - t));
      }
    }
  }

  // The clock only runs while airborne.
  if (f.phase === 'air') {
    f.timeLeft -= dt;
    if (f.timeLeft <= 0) {
      f.timeLeft = 0;
      f.phase = 'timeup';
      f.events.push({ type: 'timeup' });
      return f;
    }
  }

  // ---- Meeting the ground ----
  const ground = groundH(f.x, f.z);
  const touch = ground + 2.0;
  if (f.y <= touch) {
    const overStrip = withinRunway(f.x, f.z, -1.5) || (f.z > RUNWAY.z0 - 18 && f.z < RUNWAY.z1 + 14 && Math.abs(f.x - RUNWAY.x) < 11);
    const gentle = f.vy > -5.5 && f.speed < 118 && Math.abs(f.roll) < 0.38 && f.yaw > -0.35 && f.yaw < 0.35;
    if (overStrip && f.gear === 1 && gentle) {
      f.y = 2.0;
      f.phase = 'landed';
      f.landT = 0;
      f.onGround = true;
      const sink = Math.max(0, -f.vy);
      const center = clamp(1 - Math.abs(f.x - RUNWAY.x) / 11, 0, 1);
      const soft = clamp(1 - Math.max(0, sink - 1.0) / 5.0, 0, 1);
      const pace = clamp(1 - Math.abs(f.speed - 68) / 42, 0, 1);
      const allRings = f.ringsPassed === world.rings.length;
      f.landingBonus = 400 + Math.round(150 * center) + Math.round(150 * soft) + Math.round(100 * pace) + (allRings ? 200 : 0);
      f.landing = { sink, center, soft, pace, speed: f.speed, allRings, bonus: f.landingBonus };
      f.events.push({ type: 'landed', landing: f.landing });
      return f;
    }
    // Not a landing: a bounce off the canyon and a bruised hull.
    if (f.invuln <= 0) {
      f.health--;
      f.hits++;
      f.invuln = 1.5;
      f.combo = 0;
      f.events.push({ type: 'hit', health: f.health, x: f.x, y: f.y, z: f.z });
      if (f.health <= 0) {
        f.phase = 'crashed';
        f.y = touch;
        f.events.push({ type: 'crash' });
        return f;
      }
    }
    f.y = touch + 0.4;
    f.pitch = 0.14;
    f.roll = 0;
    f.speed = Math.max(58, f.speed * 0.78);
    f.vy = 0;
  }

  return f;
}

export function autopilotInput(f, world) {
  // Dev helper: steer for the next unlit gate, then for the runway centreline.
  if (f.phase === 'ready') return { climb: f.speed > 62 ? 1 : 0, bank: 0, throttle: 1, gear: 1 };
  if (f.phase === 'landed' || f.phase === 'scored') return { climb: 0, bank: 0, throttle: 0, gear: 1 };
  let tx, ty, tz;
  const next = world.rings.find((r) => !r.result);
  if (next) {
    tx = next.x; ty = next.y; tz = next.z;
  } else {
    // Final leg: aim for the touchdown zone, then roll out toward the far end of the strip.
    tx = RUNWAY.x; ty = 0.8;
    tz = f.z < RUNWAY.z0 + 22 ? RUNWAY.z0 + 55 : RUNWAY.z1;
  }
  const dx = tx - f.x, dz = tz - f.z;
  const wantYaw = Math.atan2(dx, dz);
  const dyaw = wrap(wantYaw - f.yaw);
  // Negative roll feedback levels the wings as the nose comes onto the target; the old
  // positive term chased the bank and made the final approach circle the field.
  const bank = clamp(dyaw * 2.4 - f.roll * 1.15 - f.yawRate * 0.35, -1, 1);
  const dist = Math.hypot(dx, dz);
  const glideY = next ? ty : 0.8 + Math.min(4, Math.max(0, RUNWAY.z0 + 35 - f.z) * 0.04);
  // Aim a little ahead of the target in altitude, then close the loop on vertical speed.
  const wantVy = clamp((glideY - f.y) * 0.55, -9, 9);
  const wantPitch = clamp(Math.asin(clamp(wantVy / Math.max(1, f.speed * KNOTS_TO_MPS), -0.72, 0.72)), -0.5, 0.42);
  const climb = clamp((wantPitch - f.pitch) * 7.2, -1, 1);
  const gear = next ? 0 : 1;
  const throttle = next ? 0.9 : 0.4;
  return { climb, bank, throttle, gear };
}

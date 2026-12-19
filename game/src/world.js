// The Verdigris Canyon: a winding river between two sandstone walls, twelve lantern gates strung
// above the water, and Lantern Field laid out on the flat at the far end. Pure geometry, no drawing.
import { RING_COUNT, RING_FIRST_Z, RING_SPACING, RING_RADIUS, RUNWAY } from './config.js';
import { createRandom, range } from './random.js';

export const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export function smoothstep(a, b, v) {
  const t = clamp((v - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
}

// The river drifts in from the right of the runway, swings through the canyon and meets the field.
export function riverX(z) {
  const head = smoothstep(140, 360, z);
  const tail = 1 - smoothstep(1500, 1880, z);
  const meander = 42 * Math.sin((z - 200) * 0.0032 + 0.6) + 14 * Math.sin(z * 0.0083 + 1.7);
  return 55 * (1 - head) + head * meander * tail;
}

// Height of the ground in metres. The river bed sits just under the waterline; the walls climb
// quickly outside the river shelf and flatten out into the field and the runway.
export function terrainH(x, z) {
  const rx = riverX(z);
  const d = Math.abs(x - rx);
  const shelf = 20;
  const t = Math.max(0, (d - shelf) / 78);
  const rise = 1 - Math.exp(-t * 3.1);
  const side = x < rx ? 1.0 : 0.88;
  const wallH = 64 + 26 * Math.sin(z * 0.0052 + 0.7) + 13 * Math.sin(z * 0.0135 + 2.0) + 9 * Math.sin(z * 0.027 + 1.0);
  let h = -1.4 + rise * (wallH * side + 7);
  h += rise * 3.2 * Math.sin(x * 0.11 + z * 0.06) * Math.sin(z * 0.08 + x * 0.03);
  const far = smoothstep(95, 190, d);
  h += far * (22 + 12 * Math.sin(z * 0.013 + x * 0.006 + 1.2));
  if (d < shelf) h = -1.4 + 0.9 * (d / shelf);

  // A broad, flat apron around the runway at both ends of the sortie.
  const runwayFlat = smoothstep(1830, 1918, z) * (1 - smoothstep(44, 98, Math.abs(x)));
  const startFlat = (1 - smoothstep(200, 272, z)) * (1 - smoothstep(38, 70, Math.abs(x - 22)));
  h *= 1 - Math.max(runwayFlat, startFlat);
  return h;
}

// Ground height the aircraft may rest on: the strip itself is always level.
export function groundH(x, z) {
  if (z > 160 && withinRunway(x, z, 4)) return 0;
  return terrainH(x, z);
}

export function withinRunway(x, z, margin = 0) {
  return Math.abs(x - RUNWAY.x) <= RUNWAY.width / 2 + margin && z >= RUNWAY.z0 - 42 && z <= RUNWAY.z1 + 12;
}

export function ringPose(i, seed, rng) {
  const z = RING_FIRST_Z + i * RING_SPACING;
  const x = riverX(z) + (rng ? range(rng, -4.5, 4.5) : 0);
  const base = [31, 35, 39, 34, 41, 37, 33, 38, 34, 30, 27, 23];
  const y = (base[i] ?? 32) + (rng ? range(rng, -1.2, 1.2) : 0);
  return { x, y, z };
}

export function makeWorld(seed) {
  const rng = createRandom((seed ^ 0x5eedf11) >>> 0);
  const rings = [];
  for (let i = 0; i < RING_COUNT; i++) {
    const p = ringPose(i, seed, rng);
    rings.push({ ...p, radius: RING_RADIUS, index: i, lit: false, result: null });
  }
  // Low clouds drifting between the walls, seen far down the canyon.
  const clouds = [];
  for (let i = 0; i < 14; i++) {
    clouds.push({
      x: range(rng, -230, 250),
      y: range(rng, 88, 148),
      z: 260 + i * 128 + range(rng, -40, 40),
      w: range(rng, 46, 110),
      h: range(rng, 8, 20),
      a: range(rng, 0.16, 0.34),
      warm: rng(),
    });
  }
  // Dust motes that hang in the last light near the camera.
  const dust = [];
  for (let i = 0; i < 46; i++) {
    dust.push({
      x: range(rng, 0, 1), y: range(rng, 0, 1),
      size: range(rng, 0.8, 2.6), speed: range(rng, 0.4, 1.5), phase: range(rng, 0, 6.28),
      warm: rng(),
    });
  }
  // A few birds wheeling over the river: a living landmark on the cruise.
  const birds = [];
  for (let i = 0; i < 9; i++) {
    birds.push({
      z: 380 + i * 140 + range(rng, -30, 30),
      x: riverX(0) + range(rng, -26, 26),
      y: range(rng, 46, 74),
      phase: range(rng, 0, 6.28),
      speed: range(rng, 0.5, 1.1),
    });
  }
  return { seed, rings, clouds, dust, birds, runway: RUNWAY };
}

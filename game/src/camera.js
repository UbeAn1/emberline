// Chase camera: trails the Kestrel on a smoothed heading, looks a little ahead of the nose and
// rolls part of the way into a bank so the horizon tilts and the aircraft reads as alive.
import { CAMERA, HEIGHT, WIDTH } from './config.js';
import { clamp, terrainH } from './world.js';

const damp = (rate, dt) => 1 - Math.exp(-rate * dt);

function angleDelta(a, b) {
  let d = b - a;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

export function createCamera(plane) {
  const cam = {
    x: 0, y: 0, z: 0,
    yaw: plane.yaw, lookYaw: plane.yaw, pitch: -0.09, roll: 0,
    focal: CAMERA.focal,
    horizon: HEIGHT / 2,
    shake: 0, shakeT: 0,
    view: null,
  };
  place(cam, plane, 0, true);
  return cam;
}

function place(cam, plane, dt, snap) {
  const back = CAMERA.back;
  const targetYaw = plane.yaw;
  if (snap) cam.yaw = targetYaw;
  else cam.yaw += angleDelta(cam.yaw, targetYaw) * damp(4.4, dt);

  const tx = plane.x - Math.sin(cam.yaw) * back;
  const tz = plane.z - Math.cos(cam.yaw) * back;
  const ty = plane.y + CAMERA.up;
  if (snap) {
    cam.x = tx; cam.z = tz; cam.y = ty;
    cam.roll = plane.roll * CAMERA.maxRollShare;
  } else {
    cam.x = tx; cam.z = tz;
    cam.y += (ty - cam.y) * damp(6.5, dt);
    cam.roll += (plane.roll * CAMERA.maxRollShare - cam.roll) * damp(5.0, dt);
  }
  const floor = terrainH(cam.x, cam.z) + 3.0;
  if (cam.y < floor) cam.y = floor;

  // Aim point slightly ahead of the nose; this makes the aircraft sit low-centre and leaves the
  // view ahead clear for the next gate.
  const f = plane.forward;
  const ax = plane.x + f.x * CAMERA.lookAhead;
  // Follow only part of the climb in the camera's pitch. Chasing the full nose vector pushed
  // the Kestrel down behind the instrument panel whenever the player pulled back on the stick.
  const ay = plane.y + f.y * CAMERA.lookAhead * 0.35 + CAMERA.lookUp;
  const az = plane.z + f.z * CAMERA.lookAhead;
  const dx = ax - cam.x, dy = ay - cam.y, dz = az - cam.z;
  const aimYaw = Math.atan2(dx, dz);
  const aimPitch = Math.atan2(dy, Math.hypot(dx, dz));
  if (snap) {
    cam.lookYaw = aimYaw;
    cam.pitch = aimPitch;
  } else {
    cam.lookYaw += angleDelta(cam.lookYaw, aimYaw) * damp(8.5, dt);
    cam.pitch += (aimPitch - cam.pitch) * damp(8.0, dt);
  }
  cam.pitch = clamp(cam.pitch, -0.75, 0.7);
  cam.horizon = HEIGHT / 2 + cam.focal * Math.tan(cam.pitch);

  // Impact shake, decaying quickly.
  if (cam.shake > 0) {
    cam.shake = Math.max(0, cam.shake - dt * 2.8);
    cam.shakeT += dt * 38;
  }
}

export function updateCamera(cam, plane, dt) {
  place(cam, plane, dt, false);
  cam.view = buildView(cam);
  return cam.view;
}

export function buildView(cam) {
  const cp = Math.cos(cam.pitch), sp = Math.sin(cam.pitch);
  const cy = Math.cos(cam.lookYaw), sy = Math.sin(cam.lookYaw);
  // Forward, right and up before roll.
  const fx = sy * cp, fy = sp, fz = cy * cp;
  const rx0 = cy, ry0 = 0, rz0 = -sy;
  const ux0 = -sp * sy, uy0 = cp, uz0 = -sp * cy;
  const cr = Math.cos(cam.roll), sr = Math.sin(cam.roll);
  // Roll the camera with the bank: right axis dips, up axis tips toward the right.
  const rx = rx0 * cr - ux0 * sr, ry = ry0 * cr - uy0 * sr, rz = rz0 * cr - uz0 * sr;
  const ux = ux0 * cr + rx0 * sr, uy = uy0 * cr + ry0 * sr, uz = uz0 * cr + rz0 * sr;
  return {
    cx: cam.x, cy: cam.y, cz: cam.z,
    fx, fy, fz, rx, ry, rz, ux, uy, uz,
    focal: cam.focal,
    shakeX: cam.shake > 0 ? Math.sin(cam.shakeT * 1.7) * cam.shake * 0.09 : 0,
    shakeY: cam.shake > 0 ? Math.cos(cam.shakeT * 2.3) * cam.shake * 0.11 : 0,
    horizon: cam.horizon,
    roll: cam.roll,
    yaw: cam.lookYaw,
    pitch: cam.pitch,
  };
}

// Project a world point. Returns null when it is behind the near plane.
export function project(view, x, y, z) {
  const dx = x - view.cx, dy = y - view.cy, dz = z - view.cz;
  const vx = dx * view.rx + dy * view.ry + dz * view.rz;
  const vy = dx * view.ux + dy * view.uy + dz * view.uz;
  const vz = dx * view.fx + dy * view.fy + dz * view.fz;
  if (vz < 0.6) return null;
  const s = view.focal / vz;
  return {
    x: WIDTH / 2 + vx * s + view.shakeX * WIDTH * 0.5,
    y: HEIGHT / 2 - vy * s + view.shakeY * HEIGHT * 0.5,
    s, depth: vz,
  };
}

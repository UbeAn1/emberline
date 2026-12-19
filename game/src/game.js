// EMBERLINE — state machine, input, staging for screenshots and the debug hooks used by tools/shots.mjs.
import {
  DUSK_SECONDS, HEIGHT, RING_COUNT, RING_RADIUS, RUNWAY, SEED, WIDTH,
} from './config.js';
import {
  clamp, groundH, makeWorld,
} from './world.js';
import {
  autopilotInput, createFlight, resetFlight, updateFlight,
} from './flight.js';
import {
  buildView, createCamera, project, updateCamera,
} from './camera.js';
import { drawSky, drawVignette } from './sky.js';
import { drawTerrain } from './terrain.js';
import { drawRunways } from './runway.js';
import { drawRings } from './rings.js';
import { drawEmbers } from './embers.js';
import { drawAircraft, drawPlaneShadow } from './aircraft.js';
import { drawHud } from './hud.js';
import {
  addSparks, addToast, clearEffects, createEffects, drawEffects, flashEffect, updateEffects,
} from './effects.js';
import { drawPause, drawResult, drawTitle } from './screens.js';
import { createAudio } from './audio.js';

const BEST_KEY = 'emberline.best.v1';
const STEP = 1 / 120;

function readBest() {
  try {
    const v = parseInt(localStorage.getItem(BEST_KEY), 10);
    return Number.isFinite(v) && v > 0 ? v : 0;
  } catch (e) {
    return 0;
  }
}

function saveBest(v) {
  try { localStorage.setItem(BEST_KEY, String(v)); } catch (e) { /* private mode */ }
}

export function createGame(canvas, opts = {}) {
  const ctx = canvas.getContext('2d', { alpha: false });
  const seed = opts.seed ?? SEED;
  const audio = createAudio();

  let world = makeWorld(seed);
  let flight = createFlight(world);
  let camera = createCamera(flight);
  let effects = createEffects();
  let best = readBest();
  let screen = 'title';
  let outcome = null;
  let newBest = false;
  let t = 0;
  let stageAge = 0;
  let resultT = 0;
  let acc = 0;
  let last = 0;
  let frozen = false;
  let autopilot = false;
  let muted = false;
  let pendingEnd = null;
  let baseThrottle = 0.62;
  let gearDown = 1;
  let raf = 0;
  let disposed = false;
  const keys = new Set();
  const mouse = { active: false, down: false, x: 0, y: 0 };
  const runLog = [];

  // Cover shot pose: the Kestrel 34 m short of gate 5, banked into the canyon.
  const titleCam = {
    x: 0, y: 0, z: 0, yaw: 0.06, lookYaw: 0.06, pitch: -0.14, roll: 0.012,
    focal: 860, horizon: 360, shake: 0, shakeT: 0,
    view: null,
  };
  let titleBase = { x: 0, y: 0, z: 0 };

  // ------------------------------------------------------------- staging
  function setupTitle() {
    world = makeWorld(seed);
    resetFlight(flight, world, best);
    for (let i = 0; i < 4 && i < world.rings.length; i++) {
      world.rings[i].lit = true;
      world.rings[i].result = i === 0 ? 'good' : 'perfect';
    }
    const r = world.rings[4] || world.rings[0];
    Object.assign(flight, {
      x: r.x - 1.0, y: r.y - 2.4, z: r.z - 34,
      yaw: 0.03, pitch: 0.045, roll: -0.22,
      speed: 104, throttle: 0.8, gear: 0, vy: 0.4,
      phase: 'air', onGround: false, invuln: 0,
      timeLeft: 64.2, elapsed: 11.2,
      score: 1220, ringScore: 1220,
      ringsPassed: 4, perfects: 3, goods: 1, combo: 4, bestCombo: 4,
      health: 3,
    });
    titleBase = { x: r.x - 8.2, y: r.y + 3.3, z: r.z - 52 };
    titleCam.x = titleBase.x;
    titleCam.y = titleBase.y;
    titleCam.z = titleBase.z;
    titleCam.yaw = 0.06;
    titleCam.lookYaw = 0.06;
    titleCam.pitch = -0.14;
    titleCam.roll = 0.012;
    titleCam.focal = 860;
    titleCam.shake = 0;
    titleCam.horizon = HEIGHT / 2 + titleCam.focal * Math.tan(titleCam.pitch);
    screen = 'title';
    outcome = null;
    newBest = false;
    pendingEnd = null;
    frozen = false;
    autopilot = false;
    stageAge = 0;
    clearEffects(effects);
    keys.clear();
  }

  function updateTitle(dt) {
    // Very slow drift so the cover breathes without distracting from the title.
    titleCam.x = titleBase.x + Math.sin(t * 0.17) * 0.9;
    titleCam.y = titleBase.y + Math.sin(t * 0.23 + 1.1) * 0.25;
    titleCam.yaw = 0.06 + Math.sin(t * 0.19) * 0.012;
    titleCam.lookYaw = titleCam.yaw;
    titleCam.pitch = -0.14 + Math.sin(t * 0.27) * 0.004;
    titleCam.horizon = HEIGHT / 2 + titleCam.focal * Math.tan(titleCam.pitch);
    flight.roll = -0.22 + Math.sin(t * 0.55) * 0.025;
    flight.pitch = 0.045 + Math.sin(t * 0.43) * 0.008;
    flight.y = (world.rings[4] ? world.rings[4].y : 40) - 2.4 + Math.sin(t * 0.5) * 0.18;
    stageAge += dt;
  }

  // ------------------------------------------------------------- run control
  function startRun(runOpts = {}) {
    world = makeWorld(seed);
    resetFlight(flight, world, best);
    camera = createCamera(flight);
    updateCamera(camera, flight, 1 / 60);
    clearEffects(effects);
    keys.clear();
    baseThrottle = 0.1;
    gearDown = 1;
    pendingEnd = null;
    outcome = null;
    newBest = false;
    resultT = 0;
    stageAge = 0;
    acc = 0;
    runLog.length = 0;
    autopilot = !!runOpts.autopilot;
    frozen = false;
    screen = 'playing';
    if (!runOpts.silent) audio.unlock();
    audio.update(flight, false, 'playing');
  }

  function goTitle() {
    setupTitle();
  }

  function pause() {
    if (screen !== 'playing' || pendingEnd) return;
    screen = 'paused';
    keys.clear();
    mouse.down = false;
    mouse.active = false;
    audio.cue('ui');
  }

  function resume() {
    if (screen !== 'paused') return;
    screen = 'playing';
    keys.clear();
    mouse.down = false;
    mouse.active = false;
    audio.unlock();
    audio.cue('ui');
  }

  function toggleMute() {
    muted = !muted;
    audio.setMuted(muted);
    audio.cue('ui');
  }

  function endRun(which) {
    if (screen === 'result') return;
    outcome = which;
    const final = Math.round(flight.score);
    newBest = final > best;
    if (newBest) {
      best = final;
      saveBest(best);
    }
    screen = 'result';
    resultT = 0;
    pendingEnd = null;
    frozen = false;
    clearEffects(effects);
    keys.clear();
    audio.update(flight, false, 'result');
  }

  // ------------------------------------------------------------- events
  function processEvents() {
    for (const ev of flight.events) {
      if (ev.type === 'ring') {
        const ring = world.rings[ev.ring];
        addToast(effects, ev.grade, ev.points, flight.combo, ev.mult);
        audio.cue(ev.grade);
        if (ring) {
          const ex = (ev.errorX || 0) * RING_RADIUS;
          const ey = (ev.errorY || 0) * RING_RADIUS;
          addSparks(effects, ev.grade === 'perfect' ? 20 : 12, ring.x + ex, ring.y + ey, ring.z,
            ev.grade === 'perfect' ? '255,214,150' : '255,182,120');
        }
        if (camera) camera.shake = Math.max(camera.shake, ev.grade === 'perfect' ? 0.36 : 0.16);
        runLog.push({ type: 'ring', grade: ev.grade, points: ev.points, combo: flight.combo });
      } else if (ev.type === 'miss') {
        addToast(effects, 'missed', 0, 0, 1);
        audio.cue('miss');
        runLog.push({ type: 'miss', ring: ev.ring });
      } else if (ev.type === 'hit') {
        flashEffect(effects, 0.28, '255,110,82');
        audio.cue('hit');
        if (camera) camera.shake = Math.max(camera.shake, 1.1);
        addSparks(effects, 18, ev.x, ev.y, ev.z, '255,150,90');
        runLog.push({ type: 'hit', health: ev.health });
      } else if (ev.type === 'takeoff') {
        audio.cue('takeoff');
        if (!autopilot) gearDown = 0;
        runLog.push({ type: 'takeoff', t: +flight.elapsed.toFixed(2) });
      } else if (ev.type === 'landed') {
        audio.cue('landed');
        flashEffect(effects, 0.2, '255,236,204');
        if (camera) camera.shake = Math.max(camera.shake, 0.3);
        addSparks(effects, 16, RUNWAY.x, 2.3, flight.z, '255,228,170');
        runLog.push({ type: 'landed', landing: ev.landing });
      } else if (ev.type === 'scored') {
        runLog.push({ type: 'scored', score: Math.round(flight.score) });
        endRun('landed');
      } else if (ev.type === 'crash') {
        audio.cue('crash');
        pendingEnd = { outcome: 'crashed', t: 1.1 };
        runLog.push({ type: 'crash', score: Math.round(flight.score) });
      } else if (ev.type === 'timeup') {
        audio.cue('miss');
        pendingEnd = { outcome: 'timeup', t: 0.9 };
        runLog.push({ type: 'timeup', score: Math.round(flight.score) });
      }
    }
  }

  // ------------------------------------------------------------- simulation step
  function step(dt) {
    stageAge += dt;
    if (screen !== 'playing') return;

    if (pendingEnd) {
      pendingEnd.t -= dt;
      if (pendingEnd.t <= 0) {
        const which = pendingEnd.outcome;
        pendingEnd = null;
        endRun(which);
        return;
      }
    }

    let input;
    if (autopilot) {
      input = autopilotInput(flight, world);
    } else {
      if (flight.phase === 'ready') gearDown = 1;
      // Mouse/touch flying: hold the pointer for power, move it away from the centre to bank and
      // climb. Keyboard axes win whenever they are held, so the two schemes share one stick.
      const pointerPower = mouse.active && mouse.down;
      if (keys.has('KeyW') || pointerPower) baseThrottle = Math.min(1, baseThrottle + 0.85 * dt);
      if (keys.has('KeyS')) baseThrottle = Math.max(0, baseThrottle - 1.1 * dt);
      const full = keys.has('ShiftLeft') || keys.has('ShiftRight') || pointerPower;
      const kbClimb = (keys.has('ArrowUp') ? 1 : 0) - (keys.has('ArrowDown') ? 1 : 0);
      const kbBank = (keys.has('ArrowRight') ? 1 : 0) - (keys.has('ArrowLeft') ? 1 : 0);
      let mClimb = 0;
      let mBank = 0;
      if (mouse.active) {
        const dz = 0.16;
        const ax = Math.abs(mouse.x), ay = Math.abs(mouse.y);
        if (ax > dz) mBank = Math.sign(mouse.x) * ((ax - dz) / (1 - dz));
        if (ay > dz) mClimb = -Math.sign(mouse.y) * ((ay - dz) / (1 - dz));
      }
      input = {
        climb: kbClimb !== 0 ? kbClimb : mClimb,
        bank: kbBank !== 0 ? kbBank : mBank,
        rudder: (keys.has('KeyD') ? 1 : 0) - (keys.has('KeyA') ? 1 : 0),
        throttle: full ? 1 : baseThrottle,
        gear: gearDown,
      };
    }
    updateFlight(flight, input, dt, world);
    processEvents();
    if (screen !== 'playing') return;
    updateEffects(effects, dt);
    if (camera) updateCamera(camera, flight, dt);
    audio.update(flight, flight.phase === 'air', 'playing');
  }

  function update(dt) {
    t += dt;
    if (screen === 'title') {
      updateTitle(dt);
      audio.update(flight, false, 'title');
      return;
    }
    if (screen === 'result') {
      resultT += dt;
      audio.update(flight, false, 'result');
      return;
    }
    if (screen === 'paused') {
      audio.update(flight, false, 'paused');
      return;
    }
    if (frozen) {
      // Staged screenshot: animate the HUD only.
      t += 0;
      return;
    }
    acc += dt;
    let guard = 0;
    while (acc >= STEP && guard < 8) {
      step(STEP);
      acc -= STEP;
      guard++;
      if (screen !== 'playing') break;
    }
    if (guard >= 8) acc = 0;
  }

  // ------------------------------------------------------------- render
  function drawWorld(view) {
    drawSky(ctx, view, t);
    drawTerrain(ctx, view, t);
    drawRunways(ctx, view, t);
    drawRings(ctx, view, world, flight, t);
    drawEmbers(ctx, view, flight, t, seed);
    drawPlaneShadow(ctx, flight, view);
    drawAircraft(ctx, flight, view, t);
    drawVignette(ctx);
    drawEffects(ctx, effects, view, project);
  }

  function render() {
    ctx.save();
    if (screen === 'title') {
      const view = buildView(titleCam);
      titleCam.view = view;
      drawWorld(view);
      drawTitle(ctx, { t, best, seed, muted });
      ctx.restore();
      return;
    }
    const view = camera.view || updateCamera(camera, flight, 0);
    if (screen === 'result') {
      drawWorld(view);
      drawResult(ctx, {
        flight, best, newBest, outcome, outcomeT: resultT, t, seed, muted,
      });
    } else {
      drawWorld(view);
      drawHud(ctx, {
        screen, flight, world, view, t,
        best: Math.max(best, Math.round(flight.score)),
        effects,
      });
      if (screen === 'paused') drawPause(ctx, { flight, t, muted, best });
      else if (pendingEnd) {
        // Hold the last HUD frame for a beat before the debrief.
        ctx.fillStyle = `rgba(8,7,12,${clamp((pendingEnd.t < 0.6 ? (0.6 - pendingEnd.t) / 0.6 : 0) * 0.45, 0, 0.45)})`;
        ctx.fillRect(0, 0, WIDTH, HEIGHT);
      }
    }
    ctx.restore();
  }

  function frame(now) {
    if (disposed) return;
    if (!last) last = now;
    const raw = Math.min(0.1, Math.max(0, (now - last) / 1000));
    last = now;
    update(raw);
    render();
    raf = requestAnimationFrame(frame);
  }

  function loop() {
    if (disposed) return;
    last = 0;
    raf = requestAnimationFrame(frame);
  }

  // ------------------------------------------------------------- input
  function onKeyDown(e) {
    const code = e.code;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(code)) e.preventDefault();
    if (e.repeat) return;
    audio.unlock();
    if (code === 'KeyM') { toggleMute(); return; }
    if (code === 'Enter' || code === 'Space') {
      if (screen === 'title') { startRun(); return; }
      if (screen === 'result') { startRun(); return; }
      if (screen === 'paused') { resume(); return; }
      return;
    }
    if (code === 'Escape') {
      if (screen === 'playing') { pause(); return; }
      if (screen === 'paused') { resume(); return; }
      if (screen === 'result') { goTitle(); return; }
      return;
    }
    if (code === 'KeyP') {
      if (screen === 'playing') pause();
      else if (screen === 'paused') resume();
      return;
    }
    if (code === 'KeyR') {
      if (screen === 'title' || screen === 'result' || screen === 'paused' || screen === 'playing') startRun();
      return;
    }
    if (code === 'KeyG') {
      if (screen === 'playing' && flight.phase === 'air' && !pendingEnd) gearDown = gearDown ? 0 : 1;
      return;
    }
    if (screen === 'playing' && !pendingEnd) keys.add(code);
  }

  function onKeyUp(e) {
    keys.delete(e.code);
  }

  function readPointer(e) {
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    mouse.x = clamp(((e.clientX - rect.left) / rect.width) * 2 - 1, -1, 1);
    mouse.y = clamp(((e.clientY - rect.top) / rect.height) * 2 - 1, -1, 1);
    mouse.active = true;
  }

  function onPointerMove(e) {
    readPointer(e);
  }

  function onPointerDown(e) {
    e.preventDefault();
    audio.unlock();
    readPointer(e);
    mouse.down = true;
    try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* old browsers */ }
    if (screen === 'title') { startRun(); return; }
    if (screen === 'result') { startRun(); return; }
    if (screen === 'paused') { resume(); return; }
  }

  function onPointerUp() {
    mouse.down = false;
  }

  function onPointerLeave() {
    if (!mouse.down) mouse.active = false;
  }

  function onPointerCancel() {
    mouse.down = false;
    mouse.active = false;
  }

  function onBlur() {
    keys.clear();
    mouse.down = false;
    mouse.active = false;
  }

  // ------------------------------------------------------------- debug / staging
  function stage(name) {
    frozen = false;
    pendingEnd = null;
    autopilot = false;
    if (name === 'title') {
      setupTitle();
      return debugState();
    }
    world = makeWorld(seed);
    resetFlight(flight, world, best);
    clearEffects(effects);
    keys.clear();
    baseThrottle = 0.7;
    gearDown = 0;
    mouse.down = false;
    mouse.active = false;
    outcome = null;
    newBest = false;
    stageAge = 0;

    if (name === 'cruise') {
      const r = world.rings[4];
      for (let i = 0; i < 4; i++) {
        world.rings[i].lit = true;
        world.rings[i].result = i === 0 ? 'good' : 'perfect';
      }
      Object.assign(flight, {
        x: r.x - 1.2, y: r.y - 3.2, z: r.z - 92,
        yaw: 0.02, pitch: 0.05, roll: -0.2,
        speed: 103, throttle: 0.85, gear: 0, vy: 0.5,
        phase: 'air', onGround: false, invuln: 0,
        timeLeft: 62.4, elapsed: 32.6,
        score: 1220, ringScore: 1220,
        ringsPassed: 4, perfects: 3, goods: 1, combo: 4, bestCombo: 4,
        health: 3,
      });
      camera = createCamera(flight);
      updateCamera(camera, flight, 0.05);
      updateCamera(camera, flight, 0.05);
      camera.roll = flight.roll * 0.36;
      camera.view = buildView(camera);
      addToast(effects, 'perfect', 420, 4, 1.75);
      if (effects.toasts.length) effects.toasts[0].age = 0.42;
      effects.flash = 0.1;
      effects.flashColor = '255,214,150';
      screen = 'playing';
      frozen = true;
      return debugState();
    }

    if (name === 'cover') {
      // Cover frame: five clean gates behind the Kestrel, gate 06 filling the windscreen.
      const r = world.rings[5];
      for (let i = 0; i < 5; i++) {
        world.rings[i].lit = true;
        world.rings[i].result = 'perfect';
      }
      Object.assign(flight, {
        x: r.x - 0.8, y: r.y - 2.6, z: r.z - 54,
        yaw: 0.02, pitch: 0.055, roll: -0.26,
        speed: 138, throttle: 0.9, gear: 0, vy: 0.8,
        phase: 'air', onGround: false, invuln: 0,
        timeLeft: 82.4, elapsed: 21.8,
        score: 1800, ringScore: 1800,
        ringsPassed: 5, perfects: 5, goods: 0, edges: 0, grazes: 0, misses: 0,
        hits: 0, combo: 5, bestCombo: 5, health: 3,
      });
      best = Math.max(best, 1800);
      camera = createCamera(flight);
      updateCamera(camera, flight, 0.05);
      updateCamera(camera, flight, 0.05);
      camera.roll = flight.roll * 0.36;
      camera.view = buildView(camera);
      addToast(effects, 'perfect', 480, 5, 2.0);
      if (effects.toasts.length) effects.toasts[0].age = 0.36;
      effects.flash = 0.12;
      effects.flashColor = '255,214,150';
      screen = 'playing';
      frozen = true;
      return debugState();
    }

    if (name === 'landing') {
      const results = ['perfect', 'perfect', 'good', 'perfect', 'good', 'perfect', 'perfect', 'edge', 'good', 'perfect', 'good', 'perfect'];
      let perfects = 0, goods = 0, edges = 0;
      world.rings.forEach((ring, i) => {
        ring.lit = true;
        ring.result = results[i] || 'good';
        if (ring.result === 'perfect') perfects++;
        else if (ring.result === 'good') goods++;
        else if (ring.result === 'edge') edges++;
      });
      Object.assign(flight, {
        x: RUNWAY.x, y: 10.5, z: RUNWAY.z0 - 105,
        yaw: 0, pitch: -0.07, roll: -0.12,
        speed: 82, throttle: 0.55, gear: 1, vy: -2.1,
        phase: 'air', onGround: false, invuln: 0,
        timeLeft: 18.6, elapsed: 51.4,
        score: 3040, ringScore: 3040,
        ringsPassed: 12, perfects, goods, edges, grazes: 0, misses: 0,
        combo: 0, bestCombo: 7, health: 3,
        landing: null, landingBonus: 0, timeBonus: 0,
      });
      camera = createCamera(flight);
      updateCamera(camera, flight, 0.04);
      updateCamera(camera, flight, 0.04);
      camera.roll = flight.roll * 0.36;
      camera.view = buildView(camera);
      screen = 'playing';
      frozen = true;
      return debugState();
    }

    if (name === 'result') {
      const results = ['perfect', 'perfect', 'good', 'perfect', 'good', 'perfect', 'perfect', 'edge', 'good', 'perfect', 'good', 'perfect'];
      let perfects = 0, goods = 0, edges = 0;
      world.rings.forEach((ring, i) => {
        ring.lit = true;
        ring.result = results[i] || 'good';
        if (ring.result === 'perfect') perfects++;
        else if (ring.result === 'good') goods++;
        else if (ring.result === 'edge') edges++;
      });
      Object.assign(flight, {
        x: RUNWAY.x, y: 2.0, z: RUNWAY.z0 + 74,
        yaw: 0, pitch: 0, roll: 0,
        speed: 20, throttle: 0, gear: 1, vy: 0,
        phase: 'scored', onGround: true, invuln: 0,
        timeLeft: 16.4, elapsed: 66.2,
        score: 4928, ringScore: 3720, landingBonus: 962, timeBonus: 246,
        ringsPassed: 12, perfects, goods, edges, grazes: 0, misses: 0,
        combo: 0, bestCombo: 8, health: 3,
        landing: { sink: 1.6, center: 0.9, soft: 0.94, pace: 0.86, speed: 68, allRings: true, bonus: 962 },
      });
      flight.forward = { x: 0, y: 0, z: 1 };
      camera = createCamera(flight);
      updateCamera(camera, flight, 0.05);
      updateCamera(camera, flight, 0.05);
      camera.roll = 0;
      camera.view = buildView(camera);
      outcome = 'landed';
      best = 4928;
      newBest = true;
      screen = 'result';
      resultT = 0;
      frozen = true;
      return debugState();
    }

    throw new Error(`unknown stage: ${name}`);
  }

  function debugState() {
    return {
      screen, phase: flight.phase, outcome, frozen, autopilot,
      score: Math.round(flight.score), ringScore: Math.round(flight.ringScore),
      landingBonus: Math.round(flight.landingBonus), timeBonus: Math.round(flight.timeBonus),
      rings: flight.ringsPassed, perfects: flight.perfects, goods: flight.goods,
      edges: flight.edges, grazes: flight.grazes, misses: flight.misses, hits: flight.hits,
      bestCombo: flight.bestCombo, health: flight.health,
      timeLeft: +flight.timeLeft.toFixed(2), elapsed: +flight.elapsed.toFixed(2),
      x: +flight.x.toFixed(2), y: +flight.y.toFixed(2), z: +flight.z.toFixed(2),
      speed: Math.round(flight.speed), gear: flight.gear, vy: +flight.vy.toFixed(2),
      newBest, best, muted, soundReady: audio.debugReady ? audio.debugReady() : false,
      log: runLog.slice(),
    };
  }

  // Fast deterministic autopilot run; used by tools/shots.mjs and the smoke test.
  function autoplay(seconds = 120) {
    startRun({ autopilot: true, silent: true });
    const dt = STEP;
    let simulated = 0;
    let guard = 0;
    while (simulated < seconds && screen === 'playing' && guard < 200000) {
      step(dt);
      simulated += dt;
      guard++;
      if (pendingEnd) {
        // Keep stepping through the short end beat.
        while (pendingEnd && simulated < seconds && guard < 200000) {
          step(dt);
          simulated += dt;
          guard++;
        }
      }
    }
    return { simulated: +simulated.toFixed(2), state: debugState() };
  }

  function bind() {
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerup', onPointerUp);
    canvas.addEventListener('pointercancel', onPointerCancel);
    canvas.addEventListener('pointerleave', onPointerLeave);
  }

  function unbind() {
    window.removeEventListener('keydown', onKeyDown);
    window.removeEventListener('keyup', onKeyUp);
    window.removeEventListener('blur', onBlur);
    canvas.removeEventListener('pointerdown', onPointerDown);
    canvas.removeEventListener('pointermove', onPointerMove);
    canvas.removeEventListener('pointerup', onPointerUp);
    canvas.removeEventListener('pointercancel', onPointerCancel);
    canvas.removeEventListener('pointerleave', onPointerLeave);
  }

  const game = {
    start() {
      bind();
      setupTitle();
      loop();
    },
    stop() {
      disposed = true;
      cancelAnimationFrame(raf);
      unbind();
    },
    render,
    debug: {
      stage,
      state: debugState,
      autoplay,
      pause,
      resume,
      goTitle,
      startRun,
      toggleMute,
      freeze(v = true) { frozen = !!v; },
      setAutopilot(v) { autopilot = !!v; },
      key(code, down = true) {
        if (down) keys.add(code); else keys.delete(code);
      },
      render,
      world: () => world,
      flight: () => flight,
      camera: () => camera,
      effects: () => effects,
    },
  };
  return game;
}

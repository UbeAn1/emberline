// Everything you hear is synthesised: a two-voice engine, wind, a small bell for the gates and
// a low thud for the canyon walls. The context is created on the first gesture so autoplay
// policies never block the game.
export function createAudio() {
  const state = {
    ctx: null, master: null, engine: null, engine2: null, engineGain: null,
    wind: null, windGain: null, filter: null, muted: false, ready: false,
  };

  function makeNoise(ctx) {
    const len = Math.floor(ctx.sampleRate * 2);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    let last = 0;
    let noiseState = 0x9e3779b9;
    for (let i = 0; i < len; i++) {
      noiseState = (Math.imul(noiseState, 1664525) + 1013904223) >>> 0;
      const white = (noiseState / 4294967296) * 2 - 1;
      last = (last + 0.02 * white) / 1.02;
      data[i] = last * 3.2;
    }
    return buf;
  }

  function unlock() {
    if (state.ctx) {
      if (state.ctx.state === 'suspended') state.ctx.resume().catch(() => {});
      return;
    }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      const ctx = new AC();
      state.ctx = ctx;
      const master = ctx.createGain();
      master.gain.value = state.muted ? 0 : 0.55;
      master.connect(ctx.destination);
      state.master = master;

      // Engine: a warm saw through a low-pass, plus a fifth above for body.
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 320;
      filter.Q.value = 1.3;
      const eg = ctx.createGain();
      eg.gain.value = 0;
      filter.connect(eg);
      eg.connect(master);
      const o1 = ctx.createOscillator();
      o1.type = 'sawtooth';
      o1.frequency.value = 58;
      o1.connect(filter);
      o1.start();
      const o2 = ctx.createOscillator();
      o2.type = 'triangle';
      o2.frequency.value = 87;
      o2.connect(filter);
      o2.start();
      state.engine = o1;
      state.engine2 = o2;
      state.engineGain = eg;
      state.filter = filter;

      // Wind: filtered noise, mostly air around the canopy.
      const src = ctx.createBufferSource();
      src.buffer = makeNoise(ctx);
      src.loop = true;
      const wf = ctx.createBiquadFilter();
      wf.type = 'bandpass';
      wf.frequency.value = 720;
      wf.Q.value = 0.7;
      const wg = ctx.createGain();
      wg.gain.value = 0;
      src.connect(wf);
      wf.connect(wg);
      wg.connect(master);
      src.start();
      state.wind = wf;
      state.windGain = wg;
      state.ready = true;
    } catch (e) {
      state.ready = false;
    }
  }

  function setMuted(m) {
    state.muted = !!m;
    if (state.master && state.ctx) {
      state.master.gain.setTargetAtTime(state.muted ? 0 : 0.55, state.ctx.currentTime, 0.04);
    }
  }

  function update(flight, active, screen) {
    if (!state.ready || !state.ctx) return;
    const now = state.ctx.currentTime;
    const speedT = Math.max(0, Math.min(1, (flight.speed - 30) / 130));
    const flying = active && screen === 'playing';
    const eg = flying ? 0.07 + speedT * 0.08 : 0.0;
    state.engineGain.gain.setTargetAtTime(eg, now, 0.08);
    state.engine.frequency.setTargetAtTime(46 + flight.speed * 0.82, now, 0.09);
    state.engine2.frequency.setTargetAtTime(69 + flight.speed * 1.22, now, 0.09);
    state.filter.frequency.setTargetAtTime(240 + speedT * 760, now, 0.12);
    state.windGain.gain.setTargetAtTime(flying ? 0.018 + speedT * 0.065 : 0, now, 0.12);
    state.wind.frequency.setTargetAtTime(480 + speedT * 900, now, 0.15);
  }

  function tone(freq, start, dur, type, gain, slideTo) {
    const ctx = state.ctx;
    if (!ctx || !state.master || state.muted) return;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type || 'sine';
    o.frequency.setValueAtTime(freq, start);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, start + dur);
    g.gain.setValueAtTime(0, start);
    g.gain.linearRampToValueAtTime(gain, start + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0008, start + dur);
    o.connect(g);
    g.connect(state.master);
    o.start(start);
    o.stop(start + dur + 0.04);
  }

  function cue(name) {
    if (!state.ready || !state.ctx || state.muted) return;
    const t = state.ctx.currentTime + 0.01;
    switch (name) {
      case 'perfect':
        tone(880, t, 0.28, 'sine', 0.16);
        tone(1318.5, t + 0.07, 0.34, 'sine', 0.13);
        tone(1760, t + 0.14, 0.4, 'triangle', 0.07);
        break;
      case 'good':
        tone(784, t, 0.26, 'sine', 0.13);
        tone(1046.5, t + 0.07, 0.3, 'sine', 0.1);
        break;
      case 'edge':
        tone(587.3, t, 0.22, 'sine', 0.11);
        break;
      case 'graze':
        tone(440, t, 0.2, 'triangle', 0.09);
        break;
      case 'miss':
        tone(220, t, 0.34, 'sine', 0.12, 150);
        break;
      case 'hit':
        tone(90, t, 0.4, 'sawtooth', 0.2, 42);
        tone(160, t, 0.22, 'square', 0.07, 60);
        break;
      case 'takeoff':
        tone(392, t, 0.3, 'triangle', 0.09);
        tone(587.3, t + 0.12, 0.36, 'sine', 0.08);
        break;
      case 'landed':
        tone(523.3, t, 0.3, 'sine', 0.13);
        tone(659.3, t + 0.12, 0.3, 'sine', 0.12);
        tone(784, t + 0.24, 0.36, 'sine', 0.12);
        tone(1046.5, t + 0.36, 0.55, 'sine', 0.1);
        break;
      case 'crash':
        tone(70, t, 0.6, 'sawtooth', 0.22, 32);
        tone(110, t, 0.35, 'square', 0.08, 40);
        break;
      case 'ui':
        tone(660, t, 0.14, 'sine', 0.07);
        break;
      default:
        break;
    }
  }

  return { unlock, setMuted, update, cue, state };
}

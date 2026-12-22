// =========================================================
// AUDIO.JS - synthesised V8, tyre squeal, boost whoosh, wall thumps (Web Audio, no files)
// =========================================================
const Sound = (function () {
  let ctx = null, master, eng = [], engGain, engFilter, squeal, squealGain, squealFilt, wind, windGain;
  const cfg = Object.assign({ vol: 0.7, on: true, engine: 'vtwin' }, Store.get('audio', {}));
  let twin = null, twinGain, twinFilt, v8Gain;
  function noiseBuffer() {
    const b = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return b;
  }
  function start() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
    try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return; }
    master = ctx.createGain(); master.gain.value = cfg.on ? cfg.vol : 0; master.connect(ctx.destination);
    engFilter = ctx.createBiquadFilter(); engFilter.type = 'lowpass'; engFilter.frequency.value = 900; engFilter.Q.value = 2.5;
    engGain = ctx.createGain(); engGain.gain.value = 0.0; engFilter.connect(engGain); engGain.connect(master);
    // V8 burble: firing frequency + a sub-harmonic + a lumpy square for the cam
    [[1, 'sawtooth', 0.5], [0.5, 'square', 0.25], [2, 'sawtooth', 0.12]].forEach(([mul, type, g]) => {
      const o = ctx.createOscillator(), gg = ctx.createGain(); o.type = type; gg.gain.value = g; o.connect(gg); gg.connect(engFilter); o.start(); eng.push({ o, mul });
    });
    // V-twin: one 720 degree cycle with its two uneven firing pulses (a 45 degree twin: 315 + 405 degrees),
    // looped and pitched by the revs - the lumpy potato-potato. Distorted a little for the grit.
    v8Gain = ctx.createGain(); v8Gain.gain.value = cfg.engine === 'v8' ? 1 : 0; engGain.disconnect(); engGain.connect(v8Gain); v8Gain.connect(master);
    {
      const base = 1000, cyc = 2 * 60 / base, sr = ctx.sampleRate, N = Math.round(cyc * sr), b = ctx.createBuffer(1, N, sr), d = b.getChannelData(0);
      const pulse = (t0, amp) => { for (let k = 0; k < N; k++) { let t = (k / sr - t0); if (t < 0) t += cyc; const env = Math.exp(-t * 55), env2 = Math.exp(-t * 160);
        d[k] += amp * (env * Math.sin(2 * Math.PI * 52 * t) * 0.9 + env2 * Math.sin(2 * Math.PI * 140 * t) * 0.45 + env2 * (Math.random() * 2 - 1) * 0.35); } };
      pulse(0, 1); pulse(cyc * 315 / 720, 0.92);
      for (let k = 0; k < N; k++) d[k] += Math.sin(2 * Math.PI * k / N) * 0.05;
      twin = ctx.createBufferSource(); twin.buffer = b; twin.loop = true;
      const shaper = ctx.createWaveShaper(), cv = new Float32Array(1024); for (let k = 0; k < 1024; k++) { const x = k / 512 - 1; cv[k] = Math.tanh(x * 2.6); } shaper.curve = cv;
      twinFilt = ctx.createBiquadFilter(); twinFilt.type = 'lowpass'; twinFilt.frequency.value = 900; twinFilt.Q.value = 1.2;
      twinGain = ctx.createGain(); twinGain.gain.value = 0;
      twin.connect(shaper); shaper.connect(twinFilt); twinFilt.connect(twinGain); twinGain.connect(master); twin.start();
    }
    // tyres
    squeal = ctx.createBufferSource(); squeal.buffer = noiseBuffer(); squeal.loop = true;
    squealFilt = ctx.createBiquadFilter(); squealFilt.type = 'bandpass'; squealFilt.frequency.value = 1100; squealFilt.Q.value = 6;
    squealGain = ctx.createGain(); squealGain.gain.value = 0; squeal.connect(squealFilt); squealFilt.connect(squealGain); squealGain.connect(master); squeal.start();
    wind = ctx.createBufferSource(); wind.buffer = noiseBuffer(); wind.loop = true;
    const wf = ctx.createBiquadFilter(); wf.type = 'lowpass'; wf.frequency.value = 500;
    windGain = ctx.createGain(); windGain.gain.value = 0; wind.connect(wf); wf.connect(windGain); windGain.connect(master); wind.start();
  }
  function update(rpm, throttle, slip, speed, boosting) {
    if (!ctx) return;
    const t = ctx.currentTime, fire = rpm / 60 * 4;          // V8: 4 firings per rev
    for (const e of eng) e.o.frequency.setTargetAtTime(fire * e.mul * (1 + (Math.random() - 0.5) * 0.01), t, 0.02);
    engFilter.frequency.setTargetAtTime(400 + rpm * 0.35 + throttle * 1600, t, 0.05);
    engGain.gain.setTargetAtTime(0.10 + 0.22 * throttle + 0.05 * rpm / 7000, t, 0.05);
    if (twin) {
      twin.playbackRate.setTargetAtTime(Math.max(0.6, rpm / 1000), t, 0.03);
      twinFilt.frequency.setTargetAtTime(500 + rpm * 0.25 + throttle * 1400, t, 0.05);
      twinGain.gain.setTargetAtTime(cfg.engine === 'vtwin' ? (0.16 + 0.3 * throttle) : 0, t, 0.05);
      v8Gain.gain.setTargetAtTime(cfg.engine === 'v8' ? 1 : 0, t, 0.05);
    }
    squealGain.gain.setTargetAtTime(clamp((slip - 2.5) / 9, 0, 1) * 0.35, t, 0.04);
    squealFilt.frequency.setTargetAtTime(900 + clamp(slip, 0, 20) * 25, t, 0.05);
    windGain.gain.setTargetAtTime(clamp(speed / 60, 0, 1) * 0.12 + (boosting ? 0.12 : 0), t, 0.1);
  }
  function thump(p) {
    if (!ctx) return;
    const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'sine'; o.frequency.value = 70;
    g.gain.value = 0.5 * clamp(p, 0, 1); g.gain.setTargetAtTime(0, ctx.currentTime + 0.02, 0.07);
    o.connect(g); g.connect(master); o.start(); o.stop(ctx.currentTime + 0.4);
  }
  function whoosh(lvl) {
    if (!ctx) return;
    const s = ctx.createBufferSource(); s.buffer = noiseBuffer();
    const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 1; f.frequency.setValueAtTime(400, ctx.currentTime); f.frequency.linearRampToValueAtTime(2400 + 600 * lvl, ctx.currentTime + 0.5);
    const g = ctx.createGain(); g.gain.value = 0.35; g.gain.setTargetAtTime(0, ctx.currentTime + 0.35, 0.15);
    s.connect(f); f.connect(g); g.connect(master); s.start(); s.stop(ctx.currentTime + 1.2);
  }
  // exhaust crackle: a short sharp pop (lift-off at high revs, shifts, the limiter)
  function pop(p) {
    if (!ctx) return;
    const s = ctx.createBufferSource(), len = Math.round(ctx.sampleRate * 0.06), b = ctx.createBuffer(1, len, ctx.sampleRate), d = b.getChannelData(0);
    for (let k = 0; k < len; k++) d[k] = (Math.random() * 2 - 1) * Math.exp(-k / len * 9) + Math.sin(k / ctx.sampleRate * 2 * Math.PI * (90 + Math.random() * 60)) * Math.exp(-k / len * 6) * 0.8;
    s.buffer = b; const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 600 + Math.random() * 900; f.Q.value = 0.8;
    const g = ctx.createGain(); g.gain.value = 0.55 * clamp(p, 0.2, 1); s.connect(f); f.connect(g); g.connect(master); s.start();
  }
  function set(k, v) { cfg[k] = v; Store.set('audio', cfg); if (master) master.gain.value = cfg.on ? cfg.vol : 0; }
  function pause(on) { if (ctx) on ? ctx.suspend() : ctx.resume(); }
  return { start, update, thump, whoosh, pop, set, pause, cfg };
})();

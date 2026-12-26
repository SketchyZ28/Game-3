// =========================================================
// MUSIC-SONGS.JS - the arranged songs (Arcade Funk, Midnight Drive, Scrapyard Groove, Brain Drain)
// makeEngine(ctx, dest, lite) builds the instruments; each song plays one bar at a time.
// loop: [from, to) bars the game repeats (skips the intro and the ending hit)
// hot: first bar of the chorus - the music jumps there when a boss shows up
// music.js decides which song plays where.
// =========================================================
(function (root) {
  const mtof = m => 440 * Math.pow(2, (m - 69) / 12);
  const NOTE = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  function n2m(s) { // "C#5" -> 73
    const m = /^([A-G])([#b]?)(-?\d)$/.exec(s);
    if (!m) throw new Error('bad note ' + s);
    return 12 * (parseInt(m[3]) + 1) + NOTE[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0);
  }
  // phrase string: "step:Note:len ..." per bar, bars separated by "|"
  function phrase(str, shift = 0) {
    return str.split('|').map(b => b.trim() ? b.trim().split(/\s+/).map(ev => {
      const [s, n, l] = ev.split(':');
      return [parseInt(s), n2m(n) + shift, parseFloat(l)];
    }) : []);
  }

  // ---- chords ----
  const QUAL = {
    '': [0, 4, 7], 'm': [0, 3, 7], 'maj7': [0, 4, 7, 11], 'm7': [0, 3, 7, 10], 'm9': [0, 3, 7, 10, 14],
    '7': [0, 4, 7, 10], '9': [0, 4, 7, 10, 14], '13': [0, 4, 10, 14, 21], '6': [0, 4, 7, 9], 'm6': [0, 3, 7, 9],
    'sus': [0, 5, 7], '7sus': [0, 5, 7, 10], 'maj9': [0, 4, 7, 11, 14], '7b9': [0, 4, 7, 10, 13]
  };
  function chord(sym, shift = 0) {
    const m = /^([A-G][#b]?)(.*)$/.exec(sym);
    const pc = ((n2m(m[1] + '3') + shift) % 12 + 12) % 12;
    const iv = QUAL[m[2]];
    if (!iv) throw new Error('bad chord ' + sym);
    const rootM = 36 + pc;                 // bass register C2..B2
    const third = iv.includes(3) ? 3 : iv.includes(4) ? 4 : iv.includes(5) ? 5 : 4;
    const seventh = iv.includes(10) ? 10 : iv.includes(11) ? 11 : iv.includes(9) ? 9 : 7;
    // upper voicing: everything but the root, folded into 55..76
    let up = iv.filter(i => i !== 0).map(i => { let n = rootM + i; while (n < 55) n += 12; while (n > 76) n -= 12; return n; });
    up = [...new Set(up)].sort((a, b) => a - b);
    return { root: rootM, up, third, seventh, minor: iv.includes(3) };
  }
  // bass pattern in degrees: r root, o octave, 3 third, 5 fifth, 7 seventh, 4 fourth, 6 sixth
  function degree(c, d) {
    return c.root + ({ r: 0, o: 12, '3': c.third, '5': 7, '7': c.seventh, '4': 5, '6': 9, '2': 2 })[d];
  }

  // =========================================================
  function makeEngine(ctx, dest, lite) {
    const E = { lite: !!lite };
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -16; comp.knee.value = 8; comp.ratio.value = 3.5; comp.attack.value = 0.008; comp.release.value = 0.18;
    const master = ctx.createGain(); master.gain.value = 0.19;   // level-matched to the current game music
    const out = ctx.createGain(); out.gain.value = 0.95;
    master.connect(comp); comp.connect(out); out.connect(dest || ctx.destination);
    E.out = out;

    // stereo reverb (generated hall)
    const len = Math.floor(ctx.sampleRate * 2.4), ir = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = ir.getChannelData(ch); let lp = 0;
      for (let i = 0; i < len; i++) { lp = lp * 0.55 + (Math.random() * 2 - 1) * 0.45; d[i] = lp * Math.pow(1 - i / len, 3.2); }
    }
    const conv = ctx.createConvolver(); conv.buffer = ir;
    const revIn = ctx.createGain(), revHP = ctx.createBiquadFilter(), revOut = ctx.createGain();
    revHP.type = 'highpass'; revHP.frequency.value = 280; revOut.gain.value = 0.55;
    revIn.connect(revHP); revHP.connect(conv); conv.connect(revOut); revOut.connect(master);

    // tempo delay (set per song)
    const delay = ctx.createDelay(2), fb = ctx.createGain(), dlp = ctx.createBiquadFilter(), dlyIn = ctx.createGain(), dlyOut = ctx.createGain();
    fb.gain.value = 0.32; dlp.type = 'lowpass'; dlp.frequency.value = 2600; dlyOut.gain.value = 0.45;
    dlyIn.connect(delay); delay.connect(dlp); dlp.connect(fb); fb.connect(delay); dlp.connect(dlyOut); dlyOut.connect(master); dlyOut.connect(revIn);
    E.setDelay = s => { delay.delayTime.value = s; };

    const noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    { const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }

    // route a voice: dry + sends + pan
    function route(node, o = {}) {
      let last = node;
      if (o.pan && ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = o.pan; node.connect(p); last = p; }
      last.connect(master);
      if (o.rev) { const g = ctx.createGain(); g.gain.value = o.rev; last.connect(g); g.connect(revIn); }
      if (o.dly) { const g = ctx.createGain(); g.gain.value = o.dly; last.connect(g); g.connect(dlyIn); }
    }
    function env(g, t, vol, atk, hold, rel) {
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(vol, t + atk);
      g.gain.setValueAtTime(vol, t + Math.max(atk, hold));
      g.gain.exponentialRampToValueAtTime(0.0001, t + Math.max(atk, hold) + rel);
      return t + Math.max(atk, hold) + rel + 0.03;
    }
    function osc(type, f, t, stop, detune) {
      const o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t);
      if (detune) o.detune.value = detune; o.start(t); o.stop(stop); return o;
    }
    function noiseSrc(t, stop) { const s = ctx.createBufferSource(); s.buffer = noiseBuf; s.loop = true; s.start(t, Math.random() * 0.5); s.stop(stop); return s; }
    function filt(type, f, q) { const b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; if (q) b.Q.value = q; return b; }

    // ---------- melodic instruments ----------
    // Electric piano: 2-op FM (warm tine) with a quick "bark" on the attack
    E.epiano = (t, m, dur, v = 0.5, o = {}) => {
      const f = mtof(m), end = t + dur + 0.9;
      const c = osc('sine', f, t, end);
      const mod = osc('sine', f, t, end), mg = ctx.createGain();
      mg.gain.setValueAtTime(f * 1.6 * v + 40, t); mg.gain.exponentialRampToValueAtTime(f * 0.12 + 1, t + 0.7);
      mod.connect(mg); mg.connect(c.frequency);
      const bark = osc('sine', f * 14, t, t + 0.12), bg = ctx.createGain();
      bg.gain.setValueAtTime(f * 1.2, t); bg.gain.exponentialRampToValueAtTime(1, t + 0.08);
      bark.connect(bg); bg.connect(c.frequency);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.16 * v, t + 0.004);
      g.gain.exponentialRampToValueAtTime(0.09 * v, t + 0.25);
      g.gain.setValueAtTime(0.09 * v, t + Math.max(0.25, dur));
      g.gain.exponentialRampToValueAtTime(0.0001, t + Math.max(0.25, dur) + 0.6);
      c.connect(g); route(g, { pan: o.pan ?? 0, rev: o.rev ?? 0.25, dly: o.dly || 0 });
    };
    // Warm pad: three detuned saws, soft lowpass, slow swell
    E.pad = (t, m, dur, v = 0.5, o = {}) => {
      const f = mtof(m), cut = o.cut || 1400;
      const lp = filt('lowpass', cut, 0.7), g = ctx.createGain();
      const end = env(g, t, 0.045 * v, o.atk ?? 0.5, dur, o.rel ?? 0.9);
      (lite ? [-10, 10] : [-11, 0, 11]).forEach((dt, i) => { const s = osc('sawtooth', f, t, end, dt); s.connect(lp); });
      lp.connect(g); route(g, { pan: o.pan ?? 0, rev: o.rev ?? 0.5 });
    };
    // String ensemble: like pad but brighter with gentle vibrato
    E.strings = (t, m, dur, v = 0.5, o = {}) => {
      const f = mtof(m);
      const lp = filt('lowpass', o.cut || 2600, 0.5), g = ctx.createGain();
      const end = env(g, t, 0.035 * v, o.atk ?? 0.28, dur, o.rel ?? 0.7);
      const lfo = osc('sine', 5.2, t, end), lg = ctx.createGain(); lg.gain.value = 9; lfo.connect(lg);
      (lite ? [0] : [-8, 12]).forEach(dt => { const s = osc('sawtooth', f, t, end, dt); lg.connect(s.detune); s.connect(lp); });
      lp.connect(g); route(g, { pan: o.pan ?? 0, rev: o.rev ?? 0.6 });
    };
    // Lead: square + saw, rounded off, vibrato that fades in, slight glide up
    E.lead = (t, m, dur, v = 0.5, o = {}) => {
      const f = mtof(m), end = t + dur + 0.25;
      const lp = filt('lowpass', o.cut || 2400, 1.2), g = ctx.createGain();
      env(g, t, 0.075 * v, 0.015, dur, 0.18);
      const a = osc(o.wave || 'square', f, t, end), b = osc('sawtooth', f, t, end, 7);
      const bg = ctx.createGain(); bg.gain.value = 0.55; b.connect(bg);
      if (o.glide) { a.frequency.setValueAtTime(f * 0.94, t); a.frequency.exponentialRampToValueAtTime(f, t + 0.06); b.frequency.setValueAtTime(f * 0.94, t); b.frequency.exponentialRampToValueAtTime(f, t + 0.06); }
      if (dur > 0.25) {
        const lfo = osc('sine', 5.6, t, end), lg = ctx.createGain();
        lg.gain.setValueAtTime(0, t); lg.gain.linearRampToValueAtTime(18, t + Math.min(0.5, dur));
        lfo.connect(lg); lg.connect(a.detune); lg.connect(b.detune);
      }
      a.connect(lp); bg.connect(lp); lp.connect(g);
      route(g, { pan: o.pan ?? 0, rev: o.rev ?? 0.25, dly: o.dly ?? 0.35 });
    };
    // Brass stab: filter-swept saws (the 90s arcade "hit")
    E.brass = (t, m, dur, v = 0.5, o = {}) => {
      const f = mtof(m), lp = filt('lowpass', 400, 2), g = ctx.createGain();
      const end = env(g, t, 0.05 * v, 0.02, dur, 0.15);
      lp.frequency.setValueAtTime(500, t); lp.frequency.exponentialRampToValueAtTime(3600, t + 0.05); lp.frequency.exponentialRampToValueAtTime(1300, t + 0.3);
      (lite ? [-6, 6] : [-9, 0, 10]).forEach(dt => osc('sawtooth', f, t, end, dt).connect(lp));
      lp.connect(g); route(g, { pan: o.pan ?? 0, rev: o.rev ?? 0.3 });
    };
    // Bell / mallet: bright FM with a long tail
    E.bell = (t, m, dur, v = 0.5, o = {}) => {
      const f = mtof(m), end = t + dur + 1.6;
      const c = osc('sine', f, t, end), mod = osc('sine', f * 3.5, t, end), mg = ctx.createGain();
      mg.gain.setValueAtTime(f * 2.2, t); mg.gain.exponentialRampToValueAtTime(f * 0.05, t + 1.2);
      mod.connect(mg); mg.connect(c.frequency);
      const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.07 * v, t + 0.003); g.gain.exponentialRampToValueAtTime(0.0001, t + dur + 1.5);
      c.connect(g); route(g, { pan: o.pan ?? 0, rev: o.rev ?? 0.5, dly: o.dly ?? 0.3 });
    };
    // Clav / pluck: bright pulse with a fast filter snap
    E.clav = (t, m, dur, v = 0.5, o = {}) => {
      const f = mtof(m), end = t + dur + 0.12;
      const hp = filt('highpass', 300), lp = filt('lowpass', 5000, 4), g = ctx.createGain();
      lp.frequency.setValueAtTime(5000, t); lp.frequency.exponentialRampToValueAtTime(700, t + 0.12);
      env(g, t, 0.06 * v, 0.002, dur * 0.6, 0.08);
      osc('square', f, t, end).connect(hp); osc('sawtooth', f * 2, t, end, 4).connect(hp);
      hp.connect(lp); lp.connect(g); route(g, { pan: o.pan ?? 0, rev: o.rev ?? 0.12, dly: o.dly || 0 });
    };
    // Arp pluck for synthwave
    E.pluck = (t, m, dur, v = 0.5, o = {}) => {
      const f = mtof(m), end = t + dur + 0.2, lp = filt('lowpass', 3000, 3), g = ctx.createGain();
      lp.frequency.setValueAtTime(o.cut || 3200, t); lp.frequency.exponentialRampToValueAtTime(500, t + 0.18);
      env(g, t, 0.05 * v, 0.003, dur * 0.5, 0.15);
      osc('sawtooth', f, t, end, -5).connect(lp); osc('square', f, t, end, 5).connect(lp);
      lp.connect(g); route(g, { pan: o.pan ?? 0, rev: o.rev ?? 0.3, dly: o.dly ?? 0.45 });
    };
    // Basses
    E.bass = (t, m, dur, v = 0.5, o = {}) => {
      const f = mtof(m), kind = o.kind || 'slap', end = t + dur + 0.1;
      const lp = filt('lowpass', 400, kind === 'slap' ? 4.5 : 3), g = ctx.createGain();
      if (kind === 'slap') { lp.frequency.setValueAtTime(1700, t); lp.frequency.exponentialRampToValueAtTime(380, t + 0.14); v *= 0.6; }   // tamed: was startling
      else if (kind === 'finger') { lp.frequency.setValueAtTime(1100, t); lp.frequency.exponentialRampToValueAtTime(300, t + 0.2); v *= 0.75; }
      else if (kind === 'pulse') { lp.frequency.setValueAtTime(o.cut || 900, t); lp.frequency.exponentialRampToValueAtTime(220, t + dur); }
      else { lp.frequency.setValueAtTime(1400, t); lp.frequency.exponentialRampToValueAtTime(260, t + 0.25); }
      env(g, t, 0.2 * v, 0.004, dur * 0.85, 0.07);
      osc('sawtooth', f, t, end).connect(lp);
      osc(kind === 'growl' ? 'square' : 'sawtooth', f, t, end, kind === 'pulse' ? 12 : -6).connect(lp);
      const sub = osc('sine', f / 2 < 30 ? f : f / 2, t, end), sg = ctx.createGain(); sg.gain.value = 0.6; sub.connect(sg); sg.connect(g);
      lp.connect(g); route(g, {});
    };

    // ---------- drums ----------
    E.kick = (t, v = 1, o = {}) => {
      const end = t + (o.long ? 0.7 : 0.4), k = osc('sine', 160, t, end), g = ctx.createGain();
      k.frequency.setValueAtTime(o.long ? 130 : 165, t); k.frequency.exponentialRampToValueAtTime(o.long ? 38 : 46, t + 0.13);
      g.gain.setValueAtTime(0.9 * v, t); g.gain.exponentialRampToValueAtTime(0.0001, end - 0.02);
      k.connect(g); route(g, {});
      const c = noiseSrc(t, t + 0.02), cf = filt('highpass', 2500), cg = ctx.createGain();
      cg.gain.setValueAtTime(0.25 * v, t); cg.gain.exponentialRampToValueAtTime(0.0001, t + 0.012);
      c.connect(cf); cf.connect(cg); route(cg, {});
    };
    E.snare = (t, v = 1, o = {}) => {
      const gated = o.gated, len = gated ? 0.24 : 0.17;
      const n = noiseSrc(t, t + len + 0.05), bp = filt('bandpass', 1900, 0.6), hp = filt('highpass', 500), g = ctx.createGain();
      g.gain.setValueAtTime(0.38 * v, t);
      if (gated) { g.gain.setValueAtTime(0.3 * v, t + 0.17); g.gain.linearRampToValueAtTime(0.0001, t + len); }
      else g.gain.exponentialRampToValueAtTime(0.0001, t + len);
      n.connect(bp); bp.connect(hp); hp.connect(g); route(g, { rev: gated ? 0.5 : (o.rev ?? 0.22) });
      const b = osc('triangle', 200, t, t + 0.12), bg = ctx.createGain();
      b.frequency.exponentialRampToValueAtTime(150, t + 0.08);
      bg.gain.setValueAtTime(0.35 * v, t); bg.gain.exponentialRampToValueAtTime(0.0001, t + 0.1);
      b.connect(bg); route(bg, {});
    };
    E.clap = (t, v = 1) => {
      const n = noiseSrc(t, t + 0.25), bp = filt('bandpass', 1300, 1.2), g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      [0, 0.011, 0.022].forEach(d => { g.gain.setValueAtTime(0.3 * v, t + d); g.gain.exponentialRampToValueAtTime(0.03 * v, t + d + 0.009); });
      g.gain.setValueAtTime(0.25 * v, t + 0.033); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.2);
      n.connect(bp); bp.connect(g); route(g, { rev: 0.35, pan: 0.05 });
    };
    E.hat = (t, v = 1, open = false, pan = 0.25) => {
      const len = open ? 0.2 : 0.035, n = noiseSrc(t, t + len + 0.03), hp = filt('highpass', 7500), g = ctx.createGain();
      g.gain.setValueAtTime(0.12 * v, t); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
      n.connect(hp); hp.connect(g); route(g, { pan, rev: 0.08 });
    };
    E.shaker = (t, v = 1) => {
      const n = noiseSrc(t, t + 0.08), bp = filt('bandpass', 6000, 1.5), g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.06 * v, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.07);
      n.connect(bp); bp.connect(g); route(g, { pan: -0.3 });
    };
    E.tom = (t, m, v = 1) => {
      const f = mtof(m), o1 = osc('sine', f * 1.6, t, t + 0.4), g = ctx.createGain();
      o1.frequency.exponentialRampToValueAtTime(f, t + 0.1);
      g.gain.setValueAtTime(0.5 * v, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.35);
      o1.connect(g); route(g, { rev: 0.25, pan: (m - 50) / 40 });
    };
    E.crash = (t, v = 1) => {
      const n = noiseSrc(t, t + 2), hp = filt('highpass', 4500), g = ctx.createGain();
      g.gain.setValueAtTime(0.13 * v, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 1.8);
      n.connect(hp); hp.connect(g); route(g, { rev: 0.4, pan: -0.2 });
    };
    // Scrapyard metal hit: tuned so it sits in the key (no clashing gong partials)
    E.clank = (t, m, v = 1) => {
      const f = mtof(m), g = ctx.createGain(), bp = filt('bandpass', f * 2, 3);
      g.gain.setValueAtTime(0.09 * v, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.18);
      [1, 2, 3, 4.01].forEach(r => osc('square', f * r, t, t + 0.2).connect(bp));
      bp.connect(g); route(g, { rev: 0.3, pan: 0.35 });
    };
    E.riser = (t, dur, v = 1) => {
      const n = noiseSrc(t, t + dur + 0.05), bp = filt('bandpass', 400, 2), g = ctx.createGain();
      bp.frequency.setValueAtTime(400, t); bp.frequency.exponentialRampToValueAtTime(7000, t + dur);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.1 * v, t + dur);
      g.gain.linearRampToValueAtTime(0.0001, t + dur + 0.04);
      n.connect(bp); bp.connect(g); route(g, { rev: 0.4 });
    };

    return E;
  }

  // =========================================================
  // SONGS. Each: bpm, swing, bars, sections [[startBar, name]], chords per bar, play(bar, T, E)
  // T(step) = time of a 16th step in this bar (swing applied)
  // =========================================================
  const SONGS = [];

  // ---------- 1: ARCADE FUNK - E dorian, 90s beat-em-up groove ----------
  {
    const CH = ['Em9', 'A13', 'Em9', 'A13',
      'Em9', 'A13', 'Em9', 'A13', 'Cmaj7', 'D6', 'Bm7', 'B7',
      'Cmaj7', 'D6', 'Bm7', 'Em9', 'Cmaj7', 'D6', 'B7sus', 'B7',
      'Em9', 'A13', 'Em9', 'A13',
      'Cmaj7', 'D6', 'B7', 'Em9'].map(c => chord(c));
    const BASS_MIN = 'r:0:2 o:3:1 r:4:1 7:6:1 o:7:1 5:10:1 7:11:1 r:12:2 5:14:1 7:15:1';
    const BASS_MAJ = 'r:0:2 o:3:1 r:4:1 5:6:1 o:7:1 5:10:1 6:11:1 r:12:2 5:14:1 o:15:1';
    const parseB = s => s.split(' ').map(e => { const [d, st, l] = e.split(':'); return [d, +st, +l]; });
    const BMIN = parseB(BASS_MIN), BMAJ = parseB(BASS_MAJ);
    const VERSE = phrase(
      '0:E5:2 3:G5:1 4:A5:2 6:B5:3 10:A5:1 11:G5:1 12:E5:3 |' +
      '6:F#5:2 8:E5:2 10:D5:2 12:E5:4 |' +
      '0:E5:2 3:G5:1 4:A5:2 6:B5:2 8:D6:3 11:B5:1 12:A5:2 14:G5:2 |' +
      '0:A5:6 8:F#5:2 10:E5:2 12:C#5:4 |' +
      '0:B5:4 4:G5:2 6:E5:2 8:G5:2 10:B5:2 12:C6:4 |' +
      '0:B5:2 2:A5:2 4:F#5:4 8:A5:2 10:B5:2 12:D6:4 |' +
      '0:F#5:3 3:E5:1 4:D5:2 6:B4:2 8:D5:2 10:F#5:2 12:A5:4 |' +
      '0:B5:4 4:A5:2 6:F#5:2 8:D#5:4 12:F#5:2 14:A5:2');
    const HOOK = phrase(
      '0:G5:2 2:B5:2 4:E6:4 8:D6:2 10:B5:2 12:C6:2 14:B5:2 |' +
      '0:A5:6 6:F#5:2 8:A5:2 10:B5:2 12:D6:4 |' +
      '0:D6:3 3:C#6:1 4:B5:4 8:A5:2 10:F#5:2 12:A5:4 |' +
      '0:G5:2 2:F#5:2 4:E5:8 |' +
      '0:G5:2 2:B5:2 4:E6:4 8:D6:2 10:B5:2 12:C6:2 14:B5:2 |' +
      '0:A5:6 6:F#5:2 8:A5:2 10:D6:2 12:F#6:4 |' +
      '0:E6:6 6:D6:2 8:C#6:2 10:B5:2 12:A5:4 |' +
      '0:D#6:4 4:B5:4 8:A5:2 10:F#5:2 12:D#5:4');
    const FINAL = [HOOK[0], HOOK[1], HOOK[7], phrase('0:E6:14')[0]];
    SONGS.push({
      id: 'funk', loop: [4, 27], hot: 12, title: 'A: Arcade Funk', tag: '90s beat-em-up groove: slap bass, electric piano, brass hits, a hummable hook',
      bpm: 112, swing: 0.08, bars: 28, chords: CH,
      sections: [[0, 'Intro'], [4, 'Verse'], [12, 'Chorus'], [20, 'Breakdown'], [24, 'Final chorus']],
      play(bar, T, E) {
        const c = CH[bar], st = 60 / this.bpm / 4;
        const sec = bar < 4 ? 'intro' : bar < 12 ? 'verse' : bar < 20 ? 'chorus' : bar < 24 ? 'break' : 'final';
        const last = bar === 27;
        // bass
        if (!last && (sec !== 'intro' || bar >= 2)) (c.minor || c.seventh === 10 ? BMIN : BMAJ).forEach(([d, s, l]) => E.bass(T(s), degree(c, d), l * st * 0.9, s % 4 === 0 ? 0.95 : 0.7, { kind: 'slap' }));
        if (last) E.bass(T(0), c.root, st * 14, 1, { kind: 'slap' });
        // electric piano comping
        if (sec === 'chorus' || sec === 'final') c.up.forEach(n => E.epiano(T(0), n, st * (last ? 16 : 7), 0.6, { pan: -0.2 }));
        if (sec === 'chorus' || sec === 'final') if (!last) c.up.forEach(n => E.epiano(T(8), n, st * 7, 0.5, { pan: -0.2 }));
        if (sec !== 'chorus' && sec !== 'final') [[2, 2], [7, 1], [10, 3], [14, 1]].forEach(([s, l]) => c.up.forEach(n => E.epiano(T(s), n, st * l, s === 10 ? 0.7 : 0.55, { pan: -0.25 })));
        // brass + strings in the chorus
        if (sec === 'chorus' || sec === 'final') {
          const hits = last ? [[0, 12]] : [[0, 2], [6, 1], [10, 1]];
          hits.forEach(([s, l]) => c.up.slice(-3).forEach(n => E.brass(T(s), n + 12, st * l, 0.7, { pan: 0.3 })));
          c.up.forEach(n => E.strings(T(0), n, st * 15, 0.5, { pan: 0.4 }));
        }
        // lead
        const mel = sec === 'verse' ? VERSE[bar - 4] : sec === 'chorus' ? HOOK[bar - 12] : sec === 'final' ? FINAL[bar - 24] : null;
        if (mel) mel.forEach(([s, m, l]) => E.lead(T(s), m, l * st * 0.92, sec === 'verse' ? 0.75 : 1, { cut: sec === 'verse' ? 1700 : 2600, glide: l >= 3, pan: 0.05 }));
        if (sec === 'break' && bar % 2 === 1) [[4, 'B5'], [6, 'D6'], [7, 'E6']].forEach(([s, nn]) => E.clav(T(s), n2m(nn), st, 0.8, { pan: 0.4, dly: 0.3 }));
        // drums
        if (last) { E.kick(T(0), 1); E.crash(T(0), 1.2); E.clap(T(0)); return; }
        if (bar === 0 || bar === 1) { for (let s = 0; s < 16; s += 2) E.hat(T(s), s % 4 === 2 ? 0.8 : 0.45); return; }
        if ([4, 12, 20, 24].includes(bar)) E.crash(T(0));
        const fill = bar === 3 || bar === 11 || bar === 19 || bar === 23;
        if (sec === 'break') {
          if (bar !== 23) { E.kick(T(0)); E.kick(T(10), 0.8); E.snare(T(12), 0.7); for (let s = 0; s < 16; s++) E.hat(T(s), s % 2 ? 0.35 : 0.7, s === 14); }
        } else {
          const K = sec === 'chorus' || sec === 'final' ? [0, 3, 8, 10] : [0, 6, 10];
          K.forEach(s => E.kick(T(s), s === 0 ? 1 : 0.85));
          E.snare(T(4)); if (!fill) E.snare(T(12));
          if (sec === 'chorus' || sec === 'final') { E.clap(T(4), 0.7); if (!fill) E.clap(T(12), 0.7); }
          E.snare(T(7), 0.18); E.snare(T(15), 0.15);                         // ghost notes
          for (let s = 0; s < (fill ? 12 : 16); s++) E.hat(T(s), s % 2 ? 0.35 : 0.75, s === 14);
        }
        if (fill) { [12, 13, 14, 15].forEach((s, i) => E.tom(T(s), [55, 52, 48, 45][i], 0.8)); E.snare(T(12), 0.6); E.snare(T(14), 0.8); }
        if (bar === 23) E.riser(T(0), st * 16, 1);
      }
    });
  }

  // ---------- 2: MIDNIGHT DRIVE - F minor synthwave, with a key change ----------
  {
    const CH_SYM = ['Fm9', 'Dbmaj7', 'Abmaj7', 'Eb6',
      'Fm9', 'Dbmaj7', 'Abmaj7', 'Eb6', 'Fm9', 'Dbmaj7', 'Abmaj7', 'Eb6',
      'Dbmaj7', 'Eb', 'Cm7', 'Fm9', 'Dbmaj7', 'Eb', 'Gbmaj7', 'C7',
      'Bbm9', 'Gbmaj7', 'Abmaj7', 'D7sus|D7',
      'Dbmaj7', 'Eb', 'Cm7', 'Fm9'];
    const KEYUP = b => b >= 24 ? 2 : 0;
    const CH = CH_SYM.map((s, b) => s.split('|').map(x => chord(x, KEYUP(b))));
    const VERSE = phrase(
      '0:C5:4 4:Eb5:2 6:F5:2 8:G5:6 14:F5:2 |' +
      '0:F5:4 4:Eb5:2 6:C5:2 8:Ab4:8 |' +
      '0:Ab4:2 2:C5:2 4:Eb5:4 8:G5:4 12:F5:2 14:Eb5:2 |' +
      '0:Eb5:6 6:C5:2 8:Bb4:8 |' +
      '0:C5:4 4:Eb5:2 6:F5:2 8:Ab5:6 14:G5:2 |' +
      '0:F5:4 4:Ab5:2 6:C6:2 8:Ab5:4 12:F5:4 |' +
      '0:G5:4 4:Eb5:4 8:C5:4 12:Eb5:4 |' +
      '0:Bb5:8 8:G5:4 12:Bb5:4');
    const HOOK_STR =
      '0:F5:2 2:Ab5:2 4:C6:6 10:Bb5:2 12:Ab5:4 |' +
      '0:G5:6 6:Bb5:2 8:Eb6:4 12:Bb5:4 |' +
      '0:G5:2 2:Bb5:2 4:C6:4 8:Eb6:4 12:Bb5:4 |' +
      '0:C6:2 2:Ab5:2 4:G5:4 8:F5:8 |' +
      '0:F5:2 2:Ab5:2 4:C6:6 10:Bb5:2 12:Ab5:4 |' +
      '0:G5:4 4:Bb5:4 8:Eb6:4 12:F6:4 |' +
      '0:F6:6 6:Db6:2 8:Bb5:4 12:Db6:4 |' +
      '0:E6:4 4:C6:4 8:Bb5:4 12:G5:4';
    const HOOK = phrase(HOOK_STR), HOOK_UP = phrase(HOOK_STR, 2);
    HOOK_UP[3] = phrase('0:D6:2 2:Bb5:2 4:A5:4 8:G5:16', 0)[0];
    const BELLS = phrase('0:F6:8 8:Db6:8 | 0:Bb5:8 8:F6:8 | 0:Eb6:8 8:C6:8 | 0:G6:8 8:F#6:8');
    const ARP = [0, 1, 2, 3, 2, 1, 2, 3];
    SONGS.push({
      id: 'drive', loop: [4, 27], hot: 12, title: 'B: Midnight Drive', tag: 'Synthwave grown up: richer chords, a melody that answers itself, a key change lift',
      bpm: 100, swing: 0, bars: 28, chords: CH,
      sections: [[0, 'Intro'], [4, 'Verse'], [12, 'Chorus'], [20, 'Bridge'], [24, 'Key-change chorus']],
      play(bar, T, E) {
        const halves = CH[bar], st = 60 / this.bpm / 4;
        const sec = bar < 4 ? 'intro' : bar < 12 ? 'verse' : bar < 20 ? 'chorus' : bar < 24 ? 'bridge' : 'final';
        const last = bar === 27;
        halves.forEach((c, hi) => {
          const s0 = hi * (16 / halves.length), span = 16 / halves.length;
          // pad (always), strings in choruses
          c.up.forEach(n => E.pad(T(s0), n, st * (last ? 20 : span - 1), sec === 'intro' ? 0.7 : 0.55, { cut: sec === 'intro' ? 700 + bar * 250 : 1500, pan: (n % 3 - 1) * 0.3 }));
          if (sec === 'chorus' || sec === 'final') c.up.forEach(n => E.strings(T(s0), n + 12, st * (last ? 20 : span - 1), 0.45, { pan: 0.35 }));
          // arp
          if (sec !== 'bridge' && !last) for (let s = s0; s < s0 + span; s++) {
            if (sec === 'intro' && bar < 2 && s % 2) continue;
            const tones = c.up.concat(c.up.map(n => n + 12));
            E.pluck(T(s), tones[ARP[s % 8]] + 12, st * 0.9, s % 4 === 0 ? 0.8 : 0.55, { cut: sec === 'intro' ? 1600 + bar * 500 : 3000, pan: s % 2 ? 0.35 : -0.35 });
          }
          // bass pulse
          if (sec !== 'intro' || bar === 3) {
            if (last) { if (hi === 0) E.bass(T(0), c.root, st * 14, 1, { kind: 'pulse' }); }
            else if (sec === 'bridge') { E.bass(T(s0), c.root, st * (span - 1), 0.8, { kind: 'synth' }); }
            else for (let s = s0; s < s0 + span; s += 2) {
              const d = ['r', 'r', 'o', 'r', 'r', 'r', 'o', '5'][(s / 2) % 8];
              E.bass(T(s), degree(c, d), st * 1.6, s % 4 === 0 ? 0.9 : 0.65, { kind: 'pulse', cut: sec === 'verse' ? 700 : 1100 });
            }
          }
        });
        // melody
        const mel = sec === 'verse' ? VERSE[bar - 4] : sec === 'chorus' ? HOOK[bar - 12] : sec === 'final' ? HOOK_UP[bar - 24] : null;
        if (mel) mel.forEach(([s, m, l]) => E.lead(T(s), m, l * st * 0.95, sec === 'verse' ? 0.7 : 1, { wave: 'sawtooth', cut: sec === 'verse' ? 1600 : 2400, glide: true, rev: 0.4, dly: 0.4 }));
        if (sec === 'bridge') BELLS[bar - 20].forEach(([s, m, l]) => E.bell(T(s), m, l * st, 0.9, { pan: 0.2 }));
        if (sec === 'chorus' && bar % 2 === 1) E.bell(T(14), (HOOK[bar - 12].slice(-1)[0] || [0, 72])[1] + 12, st * 2, 0.5);
        // drums
        if (last) { E.kick(T(0), 1, { long: true }); E.crash(T(0), 1.2); E.snare(T(0), 1, { gated: true }); return; }
        if (sec === 'intro') { if (bar === 3) { E.snare(T(8), 0.5, { gated: true }); E.snare(T(12), 0.7, { gated: true }); E.snare(T(14), 0.9, { gated: true }); E.riser(T(0), st * 16, 0.8); } return; }
        if ([4, 12, 24].includes(bar)) E.crash(T(0));
        if (sec === 'bridge') {
          E.kick(T(0), 0.8, { long: true }); if (bar < 23) E.snare(T(8), 0.8, { gated: true });
          for (let s = 2; s < 16; s += 4) E.hat(T(s), 0.5, true);
          if (bar === 23) { [8, 10, 12, 13, 14, 15].forEach((s, i) => E.tom(T(s), [57, 55, 52, 50, 48, 45][i], 0.9)); E.riser(T(0), st * 16, 1); }
          return;
        }
        const K = sec === 'verse' ? [0, 8, 11] : [0, 4, 8, 12];
        K.forEach(s => E.kick(T(s), 1, { long: true }));
        E.snare(T(4), 1, { gated: true }); E.snare(T(12), 1, { gated: true });
        for (let s = 0; s < 16; s++) { if (s % 4 === 2) E.hat(T(s), 0.7, sec !== 'verse'); else if (s % 2 === 0 || sec !== 'verse') E.hat(T(s), 0.3); }
        if (bar === 11 || bar === 19) { E.snare(T(14), 0.6, { gated: true }); E.snare(T(15), 0.8, { gated: true }); }
      }
    });
  }

  // ---------- 3: SCRAPYARD GROOVE - D minor, swung, darker; tuned metal hits, no gong ----------
  {
    const CH = ['Dm7', 'Dm7', 'Dm7', 'Dm7',
      'Dm7', 'Bbmaj7', 'Gm7', 'A7', 'Dm7', 'Bbmaj7', 'Gm7', 'A7',
      'Gm9', 'Am7', 'Bbmaj7', 'A7', 'Gm9', 'Am7', 'Bbmaj7', 'A7',
      'Dm7', 'Bbmaj7', 'Gm7', 'A7', 'Dm9'].map(c => chord(c));
    const parseB = s => s.split(' ').map(e => { const [d, st, l] = e.split(':'); return [d, +st, +l]; });
    const BASS = parseB('r:0:3 r:3:1 o:6:1 7:7:1 5:8:2 r:10:1 3:11:2 4:14:1 5:15:1');
    const BASS_MAJ = parseB('r:0:3 r:3:1 o:6:1 7:7:1 5:8:2 r:10:1 3:11:2 2:14:1 3:15:1');
    const A = phrase(
      '0:D5:2 3:F5:1 4:A5:3 7:G5:1 8:F5:2 10:E5:2 12:D5:4 |' +
      '4:F5:2 6:D5:2 8:Bb4:2 10:C5:2 12:D5:4 |' +
      '0:G5:2 3:Bb5:1 4:A5:3 7:G5:1 8:F5:2 10:D5:2 12:Bb4:4 |' +
      '0:C#5:4 4:E5:2 6:G5:2 8:Bb5:4 12:A5:4 |' +
      '0:D5:2 3:F5:1 4:A5:3 7:C6:1 8:A5:2 10:G5:2 12:F5:4 |' +
      '0:D5:2 2:F5:2 4:A5:4 8:G5:2 10:F5:2 12:D5:4 |' +
      '0:Bb5:3 3:A5:1 4:G5:4 8:F5:2 10:G5:2 12:Bb5:4 |' +
      '0:A5:2 2:G5:2 4:F5:2 6:E5:2 8:C#5:4 12:E5:4');
    const B = phrase(
      '0:D6:4 4:Bb5:2 6:A5:2 8:G5:4 12:A5:4 |' +
      '0:C6:4 4:E6:4 8:D6:2 10:C6:2 12:A5:4 |' +
      '0:D6:2 2:F6:2 4:A6:4 8:G6:2 10:F6:2 12:D6:4 |' +
      '0:E6:4 4:C#6:4 8:A5:4 12:E5:4 |' +
      '0:D6:4 4:Bb5:2 6:A5:2 8:G5:4 12:A5:4 |' +
      '0:C6:4 4:E6:4 8:D6:2 10:C6:2 12:A5:4 |' +
      '0:F6:4 4:D6:4 8:A6:6 14:G6:2 |' +
      '0:E6:2 2:F6:2 4:E6:4 8:C#6:4 12:A5:4');
    const OUT = [A[0], A[1], A[2], phrase('0:C#5:4 4:E5:4 8:G5:4 12:A5:4')[0], phrase('0:D6:16')[0]];
    SONGS.push({
      id: 'scrap', loop: [4, 24], hot: 12, title: 'C: Scrapyard Groove', tag: 'Darker swung beat with tuned metal clanks, clav and strings. Moodier, still catchy',
      bpm: 94, swing: 0.17, bars: 25, chords: CH,
      sections: [[0, 'Intro'], [4, 'Groove'], [12, 'Lift'], [20, 'Outro']],
      play(bar, T, E) {
        const c = CH[bar], st = 60 / this.bpm / 4;
        const sec = bar < 4 ? 'intro' : bar < 12 ? 'groove' : bar < 20 ? 'lift' : 'outro';
        const last = bar === 24;
        // bass
        if (last) E.bass(T(0), c.root, st * 14, 1, { kind: 'growl' });
        else if (bar >= 1) (c.minor || c.seventh === 10 ? BASS : BASS_MAJ).forEach(([d, s, l]) => E.bass(T(s), degree(c, d), l * st * 0.85, s % 8 === 0 ? 1 : 0.75, { kind: 'growl' }));
        // metal clanks tuned to the chord (root/fifth), stereo
        if (!last) [[2, 'o'], [9, '5'], [13, 'o']].forEach(([s, d], i) => E.clank(T(s), degree(c, d) + 24, i === 1 ? 0.6 : 0.9));
        // chords: clav stabs; strings in lift and on the last hit
        if (sec !== 'intro' && !last) [[3, 1], [6, 1], [11, 1], [14, 1]].forEach(([s, l]) => c.up.forEach(n => E.clav(T(s), n, st * l, 0.7, { pan: -0.35 })));
        if (sec === 'intro') c.up.forEach(n => E.strings(T(0), n, st * 15, 0.35 + bar * 0.08, { atk: 1.2 }));
        if (sec === 'lift' || last) c.up.forEach(n => E.strings(T(0), n + 12, st * (last ? 20 : 15), 0.55, { pan: 0.3 }));
        if (sec === 'lift' && !last) [[0, 2], [10, 1]].forEach(([s, l]) => c.up.slice(-3).forEach(n => E.brass(T(s), n, st * l, 0.6, { pan: 0.2 })));
        if (last) c.up.forEach(n => { E.epiano(T(0), n, st * 16, 0.6); E.brass(T(0), n, st * 8, 0.6); });
        // lead
        const mel = sec === 'groove' ? A[bar - 4] : sec === 'lift' ? B[bar - 12] : sec === 'outro' || last ? OUT[bar - 20] : null;
        if (mel) mel.forEach(([s, m, l]) => E.lead(T(s), m, l * st * 0.9, sec === 'lift' ? 1 : 0.8, { wave: 'square', cut: sec === 'lift' ? 2600 : 1800, glide: l >= 3, dly: 0.25 }));
        // drums: boom-bap with swing
        if (last) { E.kick(T(0), 1, { long: true }); E.crash(T(0), 1.1); E.clap(T(0)); return; }
        if (bar < 2) { for (let s = 0; s < 16; s += 2) E.shaker(T(s), s % 4 ? 0.6 : 1); return; }
        if ([4, 12, 20].includes(bar)) E.crash(T(0), 0.9);
        const fill = bar === 3 || bar === 11 || bar === 19;
        [0, 7, 10].forEach(s => E.kick(T(s), s === 0 ? 1 : 0.85, { long: true }));
        if (sec === 'lift') E.kick(T(14), 0.6, { long: true });
        E.snare(T(4), 1, { rev: 0.3 }); if (!fill) E.snare(T(12), 1, { rev: 0.3 });
        E.snare(T(9), 0.15);
        for (let s = 0; s < 16; s += 2) E.hat(T(s), s % 4 ? 0.5 : 0.85, s === 6, -0.2);
        for (let s = 1; s < 16; s += 2) E.shaker(T(s), 0.5);
        if (fill) { E.snare(T(12), 0.6); E.snare(T(13), 0.5); E.snare(T(14), 0.8); E.snare(T(15), 0.9); }
      }
    });
  }

  // ---------- 4: BRAIN DRAIN - C harmonic minor boss theme ----------
  {
    const CH = ['Cm', 'Cm', 'Abmaj7', 'G7b9',
      'Cm', 'Abmaj7', 'Fm7', 'G7b9', 'Cm', 'Abmaj7', 'Fm7', 'G7b9',
      'Abmaj7', 'Bb', 'Cm', 'Cm', 'Abmaj7', 'Bb', 'G7sus', 'G7b9',
      'Cm', 'Db', 'Cm', 'G7b9',
      'Abmaj7', 'Bb', 'Cm', 'Cm'].map(c => chord(c));
    const A = phrase(
      '0:G5:2 2:G5:1 3:Ab5:1 4:G5:2 6:Eb5:2 8:C5:4 12:D5:2 14:Eb5:2 |' +
      '0:C6:4 4:Bb5:2 6:Ab5:2 8:G5:4 12:Eb5:4 |' +
      '0:F5:2 2:F5:1 3:G5:1 4:Ab5:2 6:C6:2 8:Eb6:4 12:D6:2 14:C6:2 |' +
      '0:B5:4 4:D6:2 6:F6:2 8:Ab6:4 12:G6:4 |' +
      '0:G5:2 2:G5:1 3:Ab5:1 4:G5:2 6:Eb5:2 8:C5:4 12:D5:2 14:Eb5:2 |' +
      '0:C6:2 2:Eb6:2 4:G6:4 8:F6:2 10:Eb6:2 12:C6:4 |' +
      '0:F5:2 2:F5:1 3:G5:1 4:Ab5:2 6:C6:2 8:Eb6:4 12:D6:2 14:C6:2 |' +
      '0:G6:2 2:F6:2 4:D6:2 6:B5:2 8:Ab5:4 12:B5:4');
    const B = phrase(
      '0:Eb6:6 6:C6:2 8:G6:6 14:F6:2 |' +
      '0:F6:6 6:D6:2 8:Bb5:4 12:D6:4 |' +
      '0:Eb6:4 4:D6:2 6:C6:2 8:G5:8 |' +
      '8:G5:2 10:Ab5:2 12:B5:2 14:D6:2 |' +
      '0:Eb6:6 6:C6:2 8:G6:6 14:F6:2 |' +
      '0:F6:4 4:G6:4 8:Ab6:4 12:Bb6:4 |' +
      '0:C6:6 6:D6:2 8:F6:8 |' +
      '0:B5:4 4:D6:4 8:F6:4 12:Ab6:4');
    const FINAL = [B[0], B[1], B[2], phrase('0:C6:14')[0]];
    const OST = [0, 2, 1, 2, 0, 2, 1, 2];
    SONGS.push({
      id: 'boss', loop: [4, 27], hot: 12, title: 'E: Brain Drain (boss theme)', tag: 'Menacing but catchy: driving bass, staccato strings, brass hits and a dark melody with a sinister twist',
      bpm: 128, swing: 0, bars: 28, chords: CH, gain: 0.72,   // level-matched
      sections: [[0, 'Intro'], [4, 'Threat'], [12, 'Boss hook'], [20, 'Heavy breakdown'], [24, 'Final hook']],
      play(bar, T, E) {
        const c = CH[bar], st = 60 / this.bpm / 4;
        const sec = bar < 4 ? 'intro' : bar < 12 ? 'threat' : bar < 20 ? 'hook' : bar < 24 ? 'break' : 'final';
        const last = bar === 27, big = sec === 'hook' || sec === 'final';
        // dark pad underneath everything
        c.up.forEach(n => E.pad(T(0), n - 12, st * (last ? 20 : 15), sec === 'intro' || sec === 'break' ? 0.8 : 0.5, { cut: 900, atk: 0.3 }));
        // staccato string ostinato on 8ths
        if (sec !== 'intro' && !last) for (let s = 0; s < 16; s += 2) {
          if (sec === 'break' && s % 4) continue;
          E.strings(T(s), c.up[OST[s / 2] % c.up.length], st * 0.8, s % 4 === 0 ? 0.9 : 0.65, { atk: 0.01, rel: 0.1, pan: s % 4 ? 0.4 : -0.4, rev: 0.3 });
        }
        if (sec === 'intro' && bar >= 2) for (let s = 0; s < 16; s += 4) E.strings(T(s), c.up[0], st * 0.8, 0.7, { atk: 0.01, rel: 0.1, pan: -0.3 });
        // driving bass: 8ths, octave pops, heavier half-time in the breakdown
        if (last) E.bass(T(0), c.root, st * 14, 1, { kind: 'growl' });
        else if (sec === 'break') [0, 3, 6, 10].forEach(s => E.bass(T(s), c.root, st * 2.5, 0.9, { kind: 'growl' }));
        else if (sec !== 'intro' || bar >= 2) for (let s = 0; s < 16; s += 2) E.bass(T(s), c.root + (s % 8 === 6 ? 12 : 0), st * 1.5, s % 4 === 0 ? 0.85 : 0.6, { kind: 'synth' });
        // brass power hits
        if (big || sec === 'break' || last) (last ? [[0, 12]] : sec === 'break' ? [[0, 8]] : [[0, 3], [6, 1], [10, 2]]).forEach(([s, l]) => c.up.slice(-3).forEach(n => E.brass(T(s), n, st * l, 0.6, { pan: 0.2 })));
        if (bar === 3) c.up.slice(-3).forEach(n => E.brass(T(8), n, st * 8, 0.5));
        // melody
        const mel = sec === 'threat' ? A[bar - 4] : sec === 'hook' ? B[bar - 12] : sec === 'final' ? FINAL[bar - 24] : null;
        if (mel) mel.forEach(([s, m, l]) => E.lead(T(s), m, l * st * 0.92, sec === 'threat' ? 0.75 : 1, { wave: 'square', cut: sec === 'threat' ? 1800 : 2600, glide: l >= 4, dly: 0.25 }));
        if (sec === 'break' && bar % 2 === 1) E.bell(T(8), c.up[c.up.length - 1] + 12, st * 6, 0.6);
        // drums
        if (last) { E.kick(T(0), 1, { long: true }); E.crash(T(0), 1.2); E.snare(T(0), 1, { gated: true }); E.tom(T(0), 40, 1); return; }
        if (sec === 'intro') { if (bar >= 2) for (let s = 0; s < 16; s += 2) E.hat(T(s), 0.45); if (bar === 3) { E.riser(T(0), st * 16, 0.9); [8, 10, 12, 13, 14, 15].forEach((s, i) => E.tom(T(s), [55, 52, 50, 48, 45, 43][i], 0.8)); } return; }
        if ([4, 12, 16, 24].includes(bar)) E.crash(T(0));
        const fill = bar === 11 || bar === 19;
        if (sec === 'break') {
          E.kick(T(0), 1, { long: true }); E.kick(T(3), 0.7, { long: true }); if (bar < 23) E.snare(T(8), 1, { gated: true });
          for (let s = 0; s < 16; s += 4) E.hat(T(s + 2), 0.5, true);
          if (bar === 23) { E.riser(T(0), st * 16, 1); for (let s = 8; s < 16; s++) E.snare(T(s), 0.3 + (s - 8) * 0.08); }
          return;
        }
        [0, 4, 8, 10, 12].forEach(s => E.kick(T(s), s === 10 ? 0.7 : 0.9, { long: true }));
        E.snare(T(4), 0.9); if (!fill) E.snare(T(12), 0.9);
        if (big) { E.clap(T(4), 0.6); if (!fill) E.clap(T(12), 0.6); }
        for (let s = 0; s < 16; s++) E.hat(T(s), s % 4 === 2 ? 0.6 : 0.25, s % 4 === 2 && big);
        if (fill) { [12, 13, 14, 15].forEach((s, i) => E.tom(T(s), [55, 52, 48, 45][i], 0.8)); E.snare(T(14), 0.8); }
      }
    });
  }

  // timing helper: absolute time of step s in a bar starting at t0
  function stepTimer(song, t0, bpmOverride) {
    const st = 60 / (bpmOverride || song.bpm) / 4;
    return s => t0 + s * st + (s % 2 === 1 ? song.swing * st : 0);
  }
  const api = { makeEngine, SONGS, stepTimer, chord, phrase, n2m };
  if (typeof module !== 'undefined') module.exports = api; else root.MusicSongs = api;
})(typeof window !== 'undefined' ? window : globalThis);

// =========================================================
// MUSIC.JS - PROCEDURAL SOUNDTRACK (no mp3 needed)
// One track per stage: 0 = Neon City, 1 = Scrapyard Foundry, 2 = Orbital Station
// Tracks with `song:` are full arranged songs from music-songs.js (intro, verse, chorus, breakdown);
// the rest are the original loop tracks below.
// =========================================================

// (THROTTLE BOTS: copied from Spare Parts Smash. Everything goes through `out`, the music fader of the mixer.)
window.Game = window.Game || {};
window.Game.Music = (function () {
  let out = null, vol = 0.3;
  let ctx = null, master = null, delaySend = null, noiseBuf = null;
  let playing = false, muted = false, timerId = null;
  let track = 0, step = 0, nextTime = 0;
  let gongSteps = 0, gongIdx = 0;
  let songE = null, songBus = null, songBar = 0;           // arranged-song player state

  // The original Spare Parts Smash drum & gong beat (by the game's creator), used as a boss-entrance stinger
  const GONG = {
    bpm: 142,
    kick:  [1,0,1,1,0,1,0,1,1,1,0,1,0,1,1,0],
    pedal: [0,1,1,0,1,0,1,1,0,1,1,0,1,1,0,1],
    gong:  [1,0,0,0,0,0,0,0,0,0,0,0,0,1,0,1]
  };

  // Chords: [root MIDI note, 'm' minor | 'M' major]. Lead: per 16th-step chord-tone index (0..4) or -1 for rest.
  const TRACKS = [
    { // NEON CITY - classic outrun, A minor
      bpm: 104, chords: [[57, 'm'], [53, 'M'], [48, 'M'], [55, 'M']],
      lead: [4, -1, -1, 3, -1, -1, 2, -1, 3, -1, 4, -1, 2, -1, 1, -1],
      arp: [0, 1, 2, 3, 2, 1, 0, 1], drums: 'drive', leadWave: 'sawtooth', cutoff: 1500,
      leadUp: 12   // melody one octave lower than the other tracks (it was shrill at the finish)
    },
    { // SCRAPYARD FOUNDRY - darker, harder, D minor
      bpm: 118, chords: [[50, 'm'], [46, 'M'], [43, 'm'], [45, 'M']],
      lead: [0, -1, 0, 2, -1, 3, -1, 2, 0, -1, -1, 1, 2, -1, 1, 0],
      arp: [0, 2, 0, 3, 0, 2, 0, 1], drums: 'heavy', leadWave: 'square', cutoff: 1100
    },
    { song: 'funk' },   // ORBITAL STATION, training dojo, Orbital Ring battle: ARCADE FUNK
    { // NEON HIGHWAY - fast night-drive outrun, F# minor
      bpm: 126, chords: [[54, 'm'], [50, 'M'], [45, 'M'], [52, 'M']],
      lead: [4, -1, 3, -1, 2, -1, 3, 4, -1, -1, 4, -1, 3, 2, 1, -1],
      arp: [0, 1, 2, 3, 4, 3, 2, 1], drums: 'drive', leadWave: 'sawtooth', cutoff: 1800
    },
    { // ARCADE GRAVEYARD - spooky minor, C minor
      bpm: 100, chords: [[48, 'm'], [44, 'M'], [41, 'm'], [43, 'M']],
      lead: [0, -1, -1, 1, -1, -1, 0, -1, 4, -1, -1, 3, -1, 1, -1, -1],
      arp: [0, 3, 1, 4, 0, 3, 1, 2], drums: 'heavy', leadWave: 'square', cutoff: 1300
    },
    { // ICE MOON BASE - glassy and slow, B minor
      bpm: 88, chords: [[47, 'm'], [43, 'M'], [50, 'M'], [45, 'M']],
      lead: [4, -1, -1, -1, -1, -1, 3, -1, 2, -1, -1, -1, 3, -1, -1, -1],
      arp: [0, 2, 4, 2, 3, 2, 4, 1], drums: 'chill', leadWave: 'triangle', cutoff: 2600
    },
    { song: 'scrap' },  // ROBOT FACTORY LINE, Crusher Factory battle: SCRAPYARD GROOVE
    { // TITLE THEME - heroic, G major
      bpm: 100, chords: [[55, 'M'], [52, 'm'], [48, 'M'], [50, 'M']],
      lead: [2, -1, -1, 3, 4, -1, 3, -1, 2, -1, 1, -1, 0, -1, -1, -1],
      arp: [0, 2, 1, 3, 2, 4, 3, 2], drums: 'drive', leadWave: 'sawtooth', cutoff: 2000
    },
    { song: 'drive' },  // JETPACK FLIGHT: MIDNIGHT DRIVE
    { song: 'boss' }    // CORTEX CORE level + the Cortex boss: BRAIN DRAIN
  ];
  const NAMES = ['NEON NIGHTS', 'RUST & EMBERS', 'ARCADE FUNK', 'MIDNIGHT HIGHWAY', 'GAME OVER FOREVER', 'AURORA DRIFT', 'SCRAPYARD GROOVE', 'SPARE PARTS SMASH (TITLE)', 'MIDNIGHT DRIVE', 'BRAIN DRAIN (THE CORTEX)'];
  const songOf = i => { const t = TRACKS[i]; return t && t.song && window.MusicSongs ? window.MusicSongs.SONGS.find(s => s.id === t.song) : null; };
  const bpmOf = i => { const s = songOf(i); return s ? s.bpm : (TRACKS[i].bpm || 110); };

  // ---- mood engine: tempo + layers follow the action ----
  let mood = 'normal', moodCheck = 0, tempoMult = 1;
  const MOOD_TEMPO = { calm: 0.93, normal: 1, boss: 1.08, overdrive: 1.16 };
  let keyShift = 0;
  const S = () => window.Game.Settings ? window.Game.Settings.get() : null;
  const pace = () => { const s = S(); return s && (window.Game.mode === 'arena' || window.Game.mode === 'battle') ? s.pace : 1; };
  const levelVariety = () => { const s = S(); return !s || s.musicVariety; };
  // each zone of a level pushes a little faster, and the last zone jumps up a key
  function zoneTempo() {
    if (!levelVariety() || window.Game.mode !== 'arena' || typeof zoneIndex !== 'number') { keyShift = 0; return 1; }
    keyShift = zoneIndex >= (window.Game.ZONES || 3) - 1 ? 2 : 0;
    return 1 + zoneIndex * 0.035;
  }
  function readMood() {
    if (window.Game.mode === 'hangar' || window.Game.mode === 'practice') return 'calm';
    try { return (window.Game.getMusicIntensity && window.Game.getMusicIntensity()) || 'normal'; } catch (e) { return 'normal'; }
  }

  const mtof = m => 440 * Math.pow(2, (m - 69) / 12);
  const chordTones = (root, q) => [root, root + (q === 'm' ? 3 : 4), root + 7, root + 12, root + (q === 'm' ? 15 : 16)];

  function init() {
    if (ctx) return true;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    // 'playback' = a roomy audio buffer: music doesn't need split-second timing, and on phones the default tiny
    // buffer makes the synth break up whenever the audio engine falls a little behind
    try { ctx = new AC({ latencyHint: 'playback' }); } catch (e) { ctx = new AC(); }
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -18; comp.ratio.value = 4;
    master = ctx.createGain(); master.gain.value = 0.32;
    out = ctx.createGain(); out.gain.value = vol; out.connect(ctx.destination);
    master.connect(comp); comp.connect(out);

    // Dotted-eighth echo, the signature synthwave sound
    const delay = ctx.createDelay(1.5);
    const fb = ctx.createGain(); fb.gain.value = 0.38;
    const tone = ctx.createBiquadFilter(); tone.type = 'lowpass'; tone.frequency.value = 2400;
    delaySend = ctx.createGain(); delaySend.gain.value = 0.5;
    delaySend.connect(delay); delay.connect(tone); tone.connect(fb); fb.connect(delay); tone.connect(master);
    delaySend._delay = delay;

    noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return true;
  }

  // Phones/tablets: keep the synth lighter - at most 12 notes ringing at once (drums and bass always play,
  // extra layers drop out when it's crowded) and no vibrato (each one is an extra oscillator)
  const LITE = (() => { try { return matchMedia('(pointer: coarse)').matches; } catch (e) { return false; } })();
  const LITE_CAP = 12;
  const ends = [];
  function ringingAt(t) { for (let i = ends.length - 1; i >= 0; i--) if (ends[i] <= t) ends.splice(i, 1); return ends.length; }
  function ring(end) { if (LITE) ends.push(end); }

  function voice(type, freq, t, dur, vol, cutoff, opts = {}) {
    const end = t + dur + (opts.release || 0.05);
    if (LITE) { if (freq > 200 && ringingAt(t) >= LITE_CAP) return; ends.push(end); }
    const o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(freq, t);
    if (opts.detune) o.detune.value = opts.detune;
    if (opts.vibrato && !LITE) {
      const lfo = ctx.createOscillator(); const lg = ctx.createGain();
      lfo.frequency.value = 5.5; lg.gain.value = freq * 0.012;
      lfo.connect(lg); lg.connect(o.frequency); lfo.start(t + 0.12); lfo.stop(t + dur + 0.1);
    }
    const f = ctx.createBiquadFilter(); f.type = 'lowpass';
    f.frequency.setValueAtTime(cutoff * (opts.pluck ? 2.2 : 1), t);
    if (opts.pluck) f.frequency.exponentialRampToValueAtTime(cutoff * 0.4, t + dur);
    const g = ctx.createGain();
    const atk = opts.attack || 0.005;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + atk);
    g.gain.setValueAtTime(vol, t + Math.max(atk, dur * 0.6));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur + (opts.release || 0.05));
    o.connect(f); f.connect(g); g.connect(master);
    if (opts.echo) g.connect(delaySend);
    o.start(t); o.stop(t + dur + (opts.release || 0.05) + 0.02);
  }

  function noise(t, dur, vol, type, freq) {
    ring(t + dur);
    const s = ctx.createBufferSource(); s.buffer = noiseBuf;
    const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq;
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(master);
    s.start(t); s.stop(t + dur + 0.02);
  }

  function kick(t, hard) {
    ring(t + 0.4);
    const o = ctx.createOscillator(); const g = ctx.createGain();
    o.frequency.setValueAtTime(hard ? 170 : 140, t); o.frequency.exponentialRampToValueAtTime(42, t + 0.22);
    g.gain.setValueAtTime(hard ? 0.95 : 0.8, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.35);
    o.connect(g); g.connect(master); o.start(t); o.stop(t + 0.4);
  }
  function snare(t) { // big 80s gated snare
    noise(t, 0.26, 0.42, 'bandpass', 1700);
    voice('triangle', 190, t, 0.08, 0.25, 3000);
    const s = ctx.createBufferSource(); s.buffer = noiseBuf;
    const f = ctx.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 900;
    const g = ctx.createGain(); g.gain.setValueAtTime(0.16, t); g.gain.setValueAtTime(0.16, t + 0.18); g.gain.linearRampToValueAtTime(0, t + 0.2);
    s.connect(f); f.connect(g); g.connect(delaySend); s.start(t); s.stop(t + 0.22);
  }
  const hat = (t, open) => noise(t, open ? 0.14 : 0.04, open ? 0.08 : 0.06, 'highpass', 8000);

  function playStep(s, t) {
    const tr = TRACKS[track];
    const sixteenth = 60 / tr.bpm / 4;
    const bar = Math.floor(s / 16) % 32;
    const pos = s % 16;
    const [root0, q] = tr.chords[bar % tr.chords.length];
    const root = root0 + keyShift;                  // final zone of a level: key change up!
    const tones = chordTones(root, q);
    const breakdown = levelVariety() && mood === 'normal' && bar % 32 >= 24 && bar % 32 < 27;  // half-time breather
    if (levelVariety() && bar % 8 === 7 && pos >= 12 && mood !== 'calm') snare(t + (pos % 2) * sixteenth * 0.5); // drum fill into the next section
    let section = Math.floor(bar / 8) % 4; // 0 intro, 1 groove, 2 lead, 3 lead + full
    if (mood === 'overdrive') section = 3;                   // everything playing
    else if (mood === 'boss' && section < 2) section = 2;    // lead melody kicks in
    else if (mood === 'calm' && section > 1) section = 1;    // stripped back

    // Pads: lush detuned chord at the start of each bar
    if (pos === 0) {
      [tones[0] + 12, tones[1] + 12, tones[2] + 12].forEach(n => {
        voice('sawtooth', mtof(n), t, sixteenth * 15, 0.035, 900, { attack: 0.35, release: 0.6, detune: -9 });
        voice('sawtooth', mtof(n), t, sixteenth * 15, 0.035, 900, { attack: 0.35, release: 0.6, detune: 9 });
      });
    }

    // Driving octave bass on eighths
    if (section > 0 || bar % 2 === 1) {
      if (pos % 2 === 0) {
        const n = tones[0] - 12 + (pos % 4 === 2 ? 12 : 0);
        voice('sawtooth', mtof(n), t, sixteenth * 1.6, 0.16, tr.drums === 'heavy' ? 500 : 380, { pluck: true });
      }
    }

    // Arpeggio with echo
    if (section !== 0 || bar >= 4) {
      if (pos % 2 === 0) {
        const n = tones[tr.arp[(pos / 2) % tr.arp.length]] + 12;
        voice('square', mtof(n), t, sixteenth * 1.2, 0.035, tr.cutoff, { pluck: true, echo: true });
      }
    }

    // Lead melody on later sections
    if (section >= 2) {
      const li = tr.lead[pos];
      if (li >= 0) {
        let len = 1; while (pos + len < 16 && tr.lead[pos + len] === -1 && len < 4) len++;
        const n = tones[li] + (tr.leadUp ?? 24);
        voice(tr.leadWave, mtof(n), t, sixteenth * len * 0.95, 0.06, 2600, { vibrato: len > 1, echo: true, attack: 0.02, release: 0.15 });
        voice('sawtooth', mtof(n), t, sixteenth * len * 0.95, 0.025, 1800, { detune: 7, attack: 0.02, release: 0.15 });
      }
    }

    // Drums
    if (bar < 2 && section === 0 && Math.floor(s / 16) < 2) return; // gentle intro
    if (breakdown) { if (pos === 0) kick(t); if (pos === 8) snare(t); if (pos % 4 === 2) hat(t, true); return; }
    const d = mood === 'boss' || mood === 'overdrive' ? (tr.drums === 'chill' ? 'drive' : 'heavy') : tr.drums;
    if (mood === 'calm' && !(pos % 8 === 0 || pos === 12)) { if (pos % 4 === 2) hat(t, false); return; }  // calm: just a soft pulse
    if (mood === 'overdrive' && pos % 2 === 1) hat(t, false);                                            // overdrive: driving 16th hats
    if (d === 'drive') {
      if (pos % 4 === 0) kick(t);
      if (pos === 4 || pos === 12) snare(t);
      if (pos % 2 === 1) hat(t, pos === 15);
    } else if (d === 'heavy') {
      if (pos % 4 === 0 || pos === 10) kick(t, true);
      if (pos === 4 || pos === 12) snare(t);
      hat(t, pos % 4 === 2);
    } else {
      if (pos === 0 || pos === 10) kick(t);
      if (pos === 8) snare(t);
      if (pos % 4 === 2) hat(t, true);
    }
  }

  function tone(f1, f2, t, dur, type, vol) {
    const o = ctx.createOscillator(); const g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(f1, t);
    if (f2 !== f1) o.frequency.exponentialRampToValueAtTime(Math.max(20, f2), t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g); g.connect(master); o.start(t); o.stop(t + dur + 0.02);
  }
  function playGongStep(i, t) {
    if (GONG.kick[i]) tone(39 * 2.2, 39, t, 0.14, 'sine', 0.9);
    if (GONG.pedal[i]) tone(83, 83 * 0.85, t, 0.16, 'sawtooth', 0.5);
    if (GONG.gong[i]) {
      tone(218, 218 * 0.96, t, 0.85, 'triangle', 0.3);
      tone(218 * 1.41, 218 * 1.38, t, 0.65, 'sine', 0.18);
    }
  }

  // Arranged songs: one bar at a time, looping past the intro; when a boss shows up (or overdrive)
  // the music jumps to the chorus at the next 4-bar phrase and keeps it going while the fight lasts
  function songScheduler(song) {
    while (nextTime < ctx.currentTime + 0.35) {
      mood = readMood();
      const target = (MOOD_TEMPO[mood] || 1) * pace() * zoneTempo();
      tempoMult += (target - tempoMult) * 0.6;                       // same glide as the loop tracks, per bar
      const hot = mood === 'boss' || mood === 'overdrive';
      if (hot && (songBar < song.hot || songBar >= song.hot + 8) && (songBar - song.loop[0]) % 4 === 0) songBar = song.hot;
      const bpm = song.bpm * tempoMult;
      try { song.play(songBar, window.MusicSongs.stepTimer(song, nextTime, bpm), songE); } catch (e) { console.error(e); }
      nextTime += 60 / bpm * 4;
      if (++songBar >= song.loop[1]) songBar = song.loop[0];
    }
  }

  function scheduler() {
    if (!playing) return;
    const song = gongSteps > 0 ? null : songOf(track);
    if (song) { songScheduler(song); return; }
    while (nextTime < ctx.currentTime + 0.35) {   // queue a bit further ahead so short hiccups don't leave gaps
      if (gongSteps > 0) {
        playGongStep(gongIdx % 16, nextTime);
        gongIdx++; gongSteps--;
        nextTime += 60 / GONG.bpm / 4;
        if (gongSteps === 0) step = 0; // synthwave comes back in from the top
        continue;
      }
      if (++moodCheck % 16 === 0) mood = readMood();
      tempoMult += ((MOOD_TEMPO[mood] || 1) * pace() * zoneTempo() - tempoMult) * 0.06;   // glide to the new tempo
      playStep(step, nextTime);
      nextTime += 60 / (bpmOf(track) * tempoMult) / 4;
      step++;
    }
  }

  function start(trackIdx) {
    if (muted || !init()) return;
    if (ctx.state === 'suspended') ctx.resume();
    const want = Math.max(0, Math.min(TRACKS.length - 1, trackIdx ?? track));
    if (playing && want === track) return;
    track = want; step = 0; songBar = 0;
    fadeSong();
    const song = songOf(track);
    if (song) {   // fresh engine on its own bus, so switching tracks can fade the old one out
      songBus = ctx.createGain(); songBus.gain.value = song.gain || 1; songBus.connect(out);
      songE = window.MusicSongs.makeEngine(ctx, songBus, LITE);
      songE.setDelay(60 / song.bpm * 0.75);
    }
    if (typeof addPopup === 'function' && window.Game.mode !== 'hangar') addPopup((typeof cameraX === 'number' ? cameraX : 0) + 480, 128, `♪ NOW PLAYING: ${NAMES[track] || ''}`, '#b388ff');
    window.Game.nowPlaying = NAMES[track] || '';
    if (!song) delaySend._delay.delayTime.value = (60 / TRACKS[track].bpm) * 0.75; // dotted eighth
    nextTime = ctx.currentTime + 0.08;
    playing = true;
    if (!timerId) timerId = setInterval(scheduler, 25);
  }

  function fadeSong() {
    if (!songBus) return;
    const g = songBus, now = ctx.currentTime;
    g.gain.cancelScheduledValues(now); g.gain.setValueAtTime(g.gain.value, now); g.gain.linearRampToValueAtTime(0, now + 0.3);
    setTimeout(() => { try { g.disconnect(); } catch (e) {} }, 2600);
    songBus = null; songE = null;
  }

  function stop() {
    playing = false;
    if (ctx) fadeSong();
    if (timerId) { clearInterval(timerId); timerId = null; }
  }

  // Play the gong beat for a few bars, then drop back into the synthwave
  function gongStinger(bars = 4) {
    if (muted || !playing || songOf(track)) return;   // the arranged songs jump to their chorus instead
    gongSteps = bars * 16; gongIdx = 0;
  }

  return {
    start, stop, gongStinger,
    setVolume(v) { vol = v; if (out) out.gain.setTargetAtTime(v, ctx.currentTime, 0.05); if (v <= 0.001) stop(); },
    get playing() { return playing; },
    setMuted(m) { muted = m; if (m) stop(); else start(track); },
    get track() { return track; }, get mood() { return mood; }, NAMES
  };
})();

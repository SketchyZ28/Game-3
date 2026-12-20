// =========================================================
// SOUND.JS - RETRO 80S SYNTH SFX & DYNAMIC-BPM GONG LOOP
// =========================================================

window.Game.Sound = (function () {
  let audioCtx = null;
  let muted = false;

  function ensureCtx() {
    if (!audioCtx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) audioCtx = new AC();
    }
    if (audioCtx && audioCtx.state === 'suspended') audioCtx.resume();
  }

  function playTone(f1, f2, dur, type = 'square', vol = 0.14) {
    if (muted) return;
    ensureCtx();
    if (!audioCtx) return;
    const now = audioCtx.currentTime;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(f1, now);
    if (f2 !== f1) osc.frequency.exponentialRampToValueAtTime(Math.max(20, f2), now + dur);
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start(now);
    osc.stop(now + dur);
  }

  // Background music: procedural synthwave from music.js (one track per stage)
  const Music = () => window.Game.Music;
  let musicOn = false;
  function stageTrack() {
    if (window.Game.mode === 'practice') return 2;
    return window.Game.currentStageIdx ? window.Game.currentStageIdx() : 0;
  }

  document.addEventListener('click', (e) => {
    const btn = e.target.closest('button');
    if (btn && btn.id === 'muteBtn') {
      muted = !muted;
      btn.textContent = muted ? 'AUDIO: OFF' : 'AUDIO: ON';
      if (Music()) Music().setMuted(muted);
    }
  });

  // Title-screen music kicks in on the first click (browsers block audio until then)
  document.addEventListener('pointerdown', () => {
    if (!musicOn && !muted && Music()) { musicOn = true; Music().start(7); }
  }, { once: true });

  return {
    startMusic(trackIdx) { if (!muted && Music()) { musicOn = true; Music().start(trackIdx ?? stageTrack()); } },
    stopMusic() { if (Music()) Music().start(7); }, // back to the title theme in the hangar
    saw(hit) { if (hit) { playTone(1400, 900, 0.07, 'sawtooth', 0.05); playTone(220, 180, 0.07, 'square', 0.04); } else playTone(520, 500, 0.06, 'sawtooth', 0.025); },
    jet() { playTone(120, 70, 0.07, 'sawtooth', 0.035); },
    melee() { playTone(210, 75, 0.09, 'sawtooth', 0.15); },
    sweep() { playTone(320, 95, 0.14, 'triangle', 0.18); },
    laser() { playTone(1150, 240, 0.12, 'square', 0.12); },
    star() { playTone(680, 1280, 0.14, 'triangle', 0.13); },
    balloon() { playTone(380, 620, 0.11, 'sine', 0.16); },
    hit() { playTone(145, 45, 0.11, 'square', 0.18); },
    boom() { playTone(110, 28, 0.35, 'sawtooth', 0.25); },
    rip() {
      playTone(180, 55, 0.22, 'sawtooth', 0.2);
      setTimeout(() => playTone(660, 1220, 0.16, 'square', 0.14), 90);
    },
    slam() { playTone(130, 32, 0.28, 'square', 0.24); },
    throwWhoosh() { playTone(460, 160, 0.16, 'triangle', 0.15); },
    jump() { playTone(220, 520, 0.12, 'square', 0.11); },
    dash() { playTone(520, 180, 0.11, 'sawtooth', 0.12); },
    trapZap() { playTone(880, 190, 0.16, 'sawtooth', 0.16); },
    missileWarn() { playTone(980, 980, 0.09, 'square', 0.12); },
    powerup() {
      playTone(523, 659, 0.1, 'square', 0.14);
      setTimeout(() => playTone(784, 1046, 0.16, 'square', 0.14), 90);
    },
    bossAlarm() {
      if (Music()) Music().gongStinger(4);
      playTone(190, 140, 0.22, 'sawtooth', 0.2);
      setTimeout(() => playTone(190, 140, 0.22, 'sawtooth', 0.2), 250);
    },
    overdrive() {
      playTone(330, 1320, 0.45, 'sawtooth', 0.22);
      setTimeout(() => playTone(440, 1760, 0.45, 'square', 0.18), 120);
    }
  };
})();

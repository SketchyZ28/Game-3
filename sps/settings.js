// =========================================================
// SETTINGS.JS - DIFFICULTY + CHAOS DIAL
// Presets (EASY / NORMAL / HARD / CHAOS) plus sliders for each knob:
// enemy count, toughness, damage, speed, aggression, flying drones,
// game pace (slows EVERYTHING incl. music), special meter fill, easy specials.
// Also: hover drones that attack inside normal levels, and friendlier
// special-move feedback ("SPECIAL READY!", "SPECIAL 60%").
// Load LAST.
// =========================================================

window.Game.Settings = (function () {
  const KEY = 'labSPS_settings_v1';
  const PRESETS = {
    EASY:   { enemyCount: 0.6, enemyHp: 0.65, enemyDmg: 0.5, enemySpeed: 0.75, aggro: 0.55, drones: 0, pace: 0.8,  specialRate: 2.2, easySpecial: true, lives: 7, playerHp: 1.5 },
    NORMAL: { enemyCount: 1,   enemyHp: 1,    enemyDmg: 1,   enemySpeed: 1,    aggro: 1,    drones: 1, pace: 0.85,    specialRate: 1.3, easySpecial: true, lives: 5, playerHp: 1.25 },
    HARD:   { enemyCount: 1.4, enemyHp: 1.3,  enemyDmg: 1.35, enemySpeed: 1.15, aggro: 1.45, drones: 2, pace: 0.9,   specialRate: 1,   easySpecial: false, lives: 3, playerHp: 1 },
    CHAOS:  { enemyCount: 2.2, enemyHp: 1.15, enemyDmg: 1.25, enemySpeed: 1.35, aggro: 2.2, drones: 3, pace: 1,    specialRate: 1.6, easySpecial: false, lives: 4, playerHp: 1.1 }
  };
  const KNOBS = [
    { k: 'enemyCount', label: 'ENEMY COUNT',     min: 0.4, max: 2.5, step: 0.1, fmt: v => '×' + v.toFixed(1) },
    { k: 'enemyHp',    label: 'ENEMY TOUGHNESS', min: 0.4, max: 2,   step: 0.05, fmt: v => Math.round(v * 100) + '%' },
    { k: 'enemyDmg',   label: 'ENEMY DAMAGE',    min: 0.3, max: 2,   step: 0.05, fmt: v => Math.round(v * 100) + '%' },
    { k: 'enemySpeed', label: 'ENEMY SPEED',     min: 0.5, max: 1.6, step: 0.05, fmt: v => Math.round(v * 100) + '%' },
    { k: 'aggro',      label: 'ENEMY AGGRESSION',min: 0.3, max: 2.5, step: 0.05, fmt: v => Math.round(v * 100) + '%' },
    { k: 'drones',     label: 'FLYING DRONES',   min: 0,   max: 3,   step: 1,    fmt: v => ['OFF', 'A FEW', 'LOTS', 'SWARM!'][v] },
    { k: 'pace',       label: 'GAME PACE',       min: 0.6, max: 1,   step: 0.05, fmt: v => v >= 1 ? 'FULL SPEED' : Math.round(v * 100) + '% (slow-mo)' },
    { k: 'specialRate',label: 'SPECIAL METER FILL', min: 0.5, max: 3, step: 0.1, fmt: v => '×' + v.toFixed(1) },
    { k: 'lives',      label: 'LIVES (each player)', min: 1, max: 9, step: 1, fmt: v => v + (v === 1 ? ' LIFE' : ' LIVES') },
    { k: 'playerHp',   label: 'PLAYER HEALTH',   min: 0.75, max: 2, step: 0.05, fmt: v => Math.round(v * 100) + '%' }
  ];
  let s = load();
  function load() {
    try { const d = JSON.parse(localStorage.getItem(KEY)); if (d && d.preset) { if (!d.paceV) { if (d.pace >= 1 && PRESETS[d.preset] && d.preset !== 'CHAOS') d.pace = PRESETS[d.preset].pace; d.paceV = 2; } const base = PRESETS[d.preset] || PRESETS.NORMAL; if (d.lives === undefined) d.lives = base.lives; if (d.playerHp === undefined) d.playerHp = base.playerHp; return { ...PRESETS.NORMAL, musicVariety: true, popText: 'TIDY', deadzone: 0.35, ...d }; } } catch (e) {}
    return { preset: 'NORMAL', ...PRESETS.NORMAL, musicVariety: true, popText: 'TIDY', paceV: 2, deadzone: 0.35 };
  }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) {} };
  const inPlay = () => window.Game.mode === 'arena';

  // ---------- game pace: skip update frames to slow the whole game down ----------
  let acc = 0;
  const baseLoop = gameLoop;
  // eslint-disable-next-line no-func-assign
  // 90/120 Hz screens call this up to twice as often: keep the game to a steady 60 steps a second on any screen
  // Slow PCs: when the screen can't keep up, run the missed game steps without drawing them (into a do-nothing
  // canvas) so the game keeps full speed and only the picture gets choppier. FAST graphics also draws only every
  // other step (30 fps on screen, game still 60 steps a second) and turns off the glow effects.
  let budget = 1, lastT = 0, drawTick = 0;
  const realRaf = window.requestAnimationFrame.bind(window), noRaf = () => 0;
  const NOOP = () => {}, GRAD = { addColorStop: NOOP };
  const nullCtx = new Proxy({}, {
    get(t, k) {
      if (k in t) return t[k];
      if (k === 'canvas') return canvas;
      if (k === 'measureText') return () => ({ width: 0 });
      if (k === 'createLinearGradient' || k === 'createRadialGradient' || k === 'createConicGradient' || k === 'createPattern') return () => GRAD;
      if (k === 'getImageData') return () => ({ data: new Uint8ClampedArray(4) });
      if (k === 'isPointInPath' || k === 'isPointInStroke') return () => false;
      if (k === 'getTransform') return () => new DOMMatrix();
      return NOOP;
    },
    set(t, k, v) { t[k] = v; return true; }
  });
  function oneStep(time, draw) {
    let p = (window.Game.mode === 'arena' || window.Game.mode === 'battle') && !isPaused ? s.pace : 1;
    if (window.Game.slowMoT > 0 && !isPaused) { window.Game.slowMoT--; p *= 0.3; }   // limb-rip slow-mo beat
    acc += p;
    if (acc < 1) return false;
    acc -= 1;
    if (draw) baseLoop(time);
    else {
      const real = ctx; ctx = nullCtx; window.requestAnimationFrame = noRaf;
      try { baseLoop(time); } finally { ctx = real; window.requestAnimationFrame = realRaf; }
    }
    afterFrame();
    return true;
  }
  gameLoop = function (time) {
    const dt = lastT ? Math.min(100, time - lastT) : 16.7; lastT = time;
    budget = Math.min(4, budget + dt * 0.06);
    if (budget < 0.92) { requestAnimationFrame(gameLoop); return; }
    let steps = Math.max(1, Math.min(3, Math.floor(budget + 0.08)));
    budget = Math.max(0, budget - steps);
    // FAST graphics: on 60 Hz screens draw every other step (the skipped one still runs, just undrawn)
    if (s.gfx === 'FAST' && steps === 1 && !isPaused && window.Game.mode !== 'hangar' && (drawTick++ & 1) === 0) { oneStep(time, false); requestAnimationFrame(gameLoop); return; }
    for (let i = 0; i < steps - 1; i++) oneStep(time, false);
    if (!oneStep(time, true)) requestAnimationFrame(gameLoop);   // a pace-skipped step drew nothing: keep the loop going
  };
  // FAST graphics also drops the glow (shadow blur) on the game canvas
  function applyGfx() {
    const real = canvas.getContext('2d');
    if (s.gfx === 'FAST') Object.defineProperty(real, 'shadowBlur', { configurable: true, get() { return 0; }, set(v) {} });
    else delete real.shadowBlur;
  }
  applyGfx();

  // ---------- enemy toughness + hover drones on spawn ----------
  const baseSpawn = spawnZoneEnemies;
  // eslint-disable-next-line no-func-assign
  spawnZoneEnemies = function (zIdx) {
    const before = enemies.length;
    baseSpawn(zIdx);
    const fresh = enemies.slice(before);
    fresh.forEach(e => { e.maxHp = Math.max(10, Math.round(e.maxHp * s.enemyHp)); e.hp = e.maxHp; });
    const boss = fresh.some(e => e.isBoss);
    const n = s.drones === 0 ? 0 : Math.max(0, Math.round([0, 0.5, 1.4, 2.6][s.drones] + (wave - 1) * [0, 0.25, 0.4, 0.6][s.drones] - (boss ? 1 : 0)));
    for (let i = 0; i < Math.min(n, 6); i++) spawnHoverDrone(zIdx * 960 + 700 + i * 60);
  };

  function spawnHoverDrone(x) {
    const d = createFighter({ isSquad: false, x, y: 280 + Math.random() * 190, headId: 'visor', armId: 'laserBlaster', torsoId: 'synth', legId: 'hover', neonColor: '#ff1744' });
    Object.assign(d, { isDrone: true, hover: true, z: 110 + Math.random() * 40, vz: 0, facing: -1, shootT: 90 + Math.random() * 90, bob: Math.random() * 6, diveT: 200 + Math.random() * 200, side: Math.random() < 0.5 ? -1 : 1 });
    d.maxHp = d.hp = Math.round((22 + wave * 3) * s.enemyHp);
    enemies.push(d);
  }

  // hover drones get their own AI (flight drones keep the jetpack-level AI)
  const Fl = window.Game.Flight;
  const baseDrone = Fl.updateDrone;
  Fl.updateDrone = function (e) {
    if (!e.hover) return baseDrone(e);
    e.bob += 0.06;
    if (e.hitFlash > 0) e.hitFlash--;
    if (e.stunned > 0) { e.stunned--; e.z = Math.max(24, e.z - 2); return true; }
    if (e.knockdownTimer > 0) { e.knockdownTimer--; e.z = Math.max(24, e.z - 3); return true; }
    const living = squad.filter(p => p.hp > 0 && !p.downed);
    const tg = living.sort((a, b) => Math.hypot(a.x - e.x, a.y - e.y) - Math.hypot(b.x - e.x, b.y - e.y))[0];
    if (!tg) return true;
    const sp = 1.4 * s.enemySpeed;
    if (e.diving > 0) {
      // swoop down and ram
      e.diving--;
      e.x += Math.sign(tg.x - e.x) * sp * 2.6; e.y += Math.sign(tg.y - e.y) * sp * 1.4; e.z = Math.max(26, e.z - 4);
      if (Math.abs(tg.x - e.x) < 34 && Math.abs(tg.y - e.y) < 26 && !e.rammed) { e.rammed = true; damageFighter(tg, 9, Math.sign(tg.x - e.x || 1) * 18, '#ff1744', e); window.Game.Sound.melee(); }
      if (e.diving === 0) { e.diveT = 260 + Math.random() * 240; e.rammed = false; }
    } else {
      const wantX = tg.x + e.side * 150, wantZ = 52 + Math.sin(e.bob) * 10;  // low enough for lasers & jumps to reach
      e.x += Math.max(-sp, Math.min(sp, (wantX - e.x) * 0.04));
      e.y += Math.sign(tg.y - e.y) * Math.min(Math.abs(tg.y - e.y), sp * 0.6);
      e.z += (wantZ - e.z) * 0.05;
      if (--e.diveT <= 0) { e.diving = 46; window.Game.Sound.laser(); addPopup(e.x, e.y - e.z - 60, '!!', '#ff1744'); }
      if (Math.random() < 0.003) e.side *= -1;
    }
    e.x = Math.max(cameraX + 30, Math.min(zoneLockX - 30, e.x));
    e.y = Math.max(250, Math.min(490, e.y));
    e.facing = tg.x < e.x ? -1 : 1;
    if (--e.shootT <= 0) {
      e.shootT = (150 + Math.random() * 110) / s.aggro;
      window.Game.Sound.laser();
      const sy = e.y - e.z - 22, ty = tg.y - (tg.z || 0) - 42, frames = Math.max(8, Math.abs(tg.x - e.x) / 7);
      projectiles.push({ fromSquad: false, owner: e, kind: 'laser', isHigh: false, x: e.x + e.facing * 26, y: sy, vx: e.facing * 7, vy: (ty - sy) / frames, dmg: 6, color: '#ff1744', life: 90 });
    }
    return true;
  };

  // ---------- damage + special meter scaling ----------
  const baseDamage = damageFighter;
  // eslint-disable-next-line no-func-assign
  damageFighter = function (target, dmg, knockX, sparkColor, attacker = null) {
    if (inPlay() && target && target.isSquad && attacker && !attacker.isSquad) dmg *= s.enemyDmg;
    const ca = attacker ? attacker.specialCharge || 0 : 0, ct = target ? target.specialCharge || 0 : 0;
    baseDamage(target, dmg, knockX, sparkColor, attacker);
    const scale = (f, before) => {
      if (!f || !(f.isSquad || (window.Game.mode === 'battle' && f.slotHuman))) return;
      const d = (f.specialCharge || 0) - before;
      if (d > 0) f.specialCharge = Math.min(100, before + d * s.specialRate);
    };
    if (attacker && attacker !== target) scale(attacker, ca);
    scale(target, ct);
  };

  // ---------- friendlier special-move feedback ----------
  const Sp = window.Game.Specials;
  const baseTrigger = Sp.trigger;
  Sp.trigger = function (f) {
    const ok = baseTrigger(f);
    const human = f && !f.isCpu && (f.isSquad || f.slotHuman);
    if (!ok && human && (f.specialCharge || 0) < 100 && (f._nag || 0) < performance.now()) {
      f._nag = performance.now() + 900;
      addPopup(f.x, f.y - (f.z || 0) - 120, `SPECIAL ${Math.floor(f.specialCharge || 0)}% — KEEP HITTING!`, '#b39ddb');
    }
    return ok;
  };
  function afterFrame() {
    if (!(window.Game.mode === 'arena' || window.Game.mode === 'battle')) return;
    squad.forEach(f => {
      const full = (f.specialCharge || 0) >= 100;
      if (full && !f._readyShown && !f.isCpu && f.hp > 0) {
        f._readyShown = true;
        addPopup(f.x, f.y - (f.z || 0) - 130, s.easySpecial ? 'SPECIAL READY! PRESS SPECIAL (or ATTACK+JUMP)' : 'SPECIAL READY! PRESS SPECIAL', '#ffd740');
        window.Game.Sound.powerup();
      }
      if (!full) f._readyShown = false;
    });
  }

  // ---------- menu ----------
  function css() {
    if (document.getElementById('setCss')) return;
    const st = document.createElement('style'); st.id = 'setCss';
    st.textContent = `
      #setModal { display:none; position:absolute; inset:4% 12%; z-index:46; background:linear-gradient(180deg, rgba(14,8,34,0.98), rgba(5,3,13,0.98)); border:2px solid #00e676;
        padding:12px 22px; color:#fff; font-family:'Courier New', monospace; flex-direction:column; gap:8px; overflow:auto; }
      #setModal h2 { margin:0; text-align:center; color:#00e676; letter-spacing:5px; font-size:22px; text-shadow:0 0 12px #00e676; }
      #setModal .presets { display:grid; grid-template-columns:repeat(4, 1fr); gap:8px; }
      #setModal .presets button { padding:10px 4px; font-size:14px; letter-spacing:2px; }
      #setModal .presets button small { display:block; font-size:9px; letter-spacing:0; font-weight:normal; margin-top:3px; opacity:0.85; }
      #setModal .presets button.on { color:#05030d !important; }
      #setModal .row { display:grid; grid-template-columns:190px 1fr 140px; gap:10px; align-items:center; font-size:12px; border-bottom:1px solid #1f1638; padding:3px 0; }
      #setModal .row b { color:#ffd740; text-align:right; }
      #setModal input[type=range] { width:100%; accent-color:#00e676; }
      #setModal .tog { display:flex; gap:18px; justify-content:center; font-size:12px; flex-wrap:wrap; }
      #setModal .tog label { cursor:pointer; }
      #setModal .note { color:#9b8fc4; font-size:10px; text-align:center; }
      #setModal .foot { display:flex; justify-content:center; gap:10px; }
      #setModal .foot button { padding:8px 22px; font-size:12px; }
    `;
    document.head.appendChild(st);
  }
  const COL = { EASY: '#00e676', NORMAL: '#00e5ff', HARD: '#ff9100', CHAOS: '#ff1744', CUSTOM: '#b388ff' };
  const BLURB = { EASY: 'fewer, softer foes · slow-mo · fast specials', NORMAL: 'the classic arcade mix', HARD: 'more foes, hit harder, drones', CHAOS: 'swarms + drone swarms!' };
  let modal = null;
  function open() {
    css();
    if (!modal) {
      modal = document.createElement('div'); modal.id = 'setModal';
      (document.getElementById('gameWrap') || document.body).appendChild(modal);
      modal.addEventListener('click', e => {
        const b = e.target.closest('button'); if (!b) return;
        if (b.dataset.preset) { s = { ...s, ...PRESETS[b.dataset.preset], preset: b.dataset.preset }; save(); render(); updateBtn(); }
        if (b.dataset.pop) { s.popText = b.dataset.pop; save(); render(); }
        if (b.dataset.gfx) { s.gfx = b.dataset.gfx; save(); applyGfx(); render(); }
        if (b.dataset.close) modal.style.display = 'none';
      });
      modal.addEventListener('input', e => {
        const el = e.target;
        if (el.dataset.k) { s[el.dataset.k] = parseFloat(el.value); s.preset = 'CUSTOM'; el.closest('.row').querySelector('b').textContent = KNOBS.find(k => k.k === el.dataset.k).fmt(s[el.dataset.k]); markPreset(); }
        if (el.dataset.t) { s[el.dataset.t] = el.checked; }
        if (el.dataset.dz) { s.deadzone = parseFloat(el.value); el.closest('.row').querySelector('b').firstChild.textContent = Math.round(s.deadzone * 100) + '%'; }
        save(); updateBtn();
      });
    }
    render(); modal.style.display = 'flex';
  }
  function markPreset() {
    modal.querySelectorAll('[data-preset]').forEach(b => { const on = b.dataset.preset === s.preset; b.classList.toggle('on', on); b.style.background = on ? COL[b.dataset.preset] : ''; });
    const t = modal.querySelector('#presetName'); if (t) { t.textContent = s.preset; t.style.color = COL[s.preset]; }
  }
  function render() {
    modal.innerHTML = `<h2>DIFFICULTY &amp; CHAOS</h2>
      <div class="presets">${Object.keys(PRESETS).map(p => `<button class="cyberBtn" data-preset="${p}" style="border-color:${COL[p]};color:${COL[p]}">${p}<small>${BLURB[p]}</small></button>`).join('')}</div>
      <div class="note">Current: <b id="presetName"></b> — pick a preset, then fine-tune any slider (that makes it CUSTOM).</div>
      ${KNOBS.map(k => `<div class="row"><span>${k.label}</span><input type="range" data-k="${k.k}" min="${k.min}" max="${k.max}" step="${k.step}" value="${s[k.k]}"><b>${k.fmt(s[k.k])}</b></div>`).join('')}
      <div class="tog">
        <label><input type="checkbox" data-t="easySpecial" ${s.easySpecial ? 'checked' : ''}> EASY SPECIALS: ATTACK + JUMP together fires your special</label>
        <label><input type="checkbox" data-t="musicVariety" ${s.musicVariety ? 'checked' : ''}> MUSIC CHANGES DURING LEVELS (speed-ups, breakdowns, key change)</label>
      </div>
      <div class="row"><span>STICK DEADZONE</span><input type="range" data-dz="1" min="0.15" max="0.55" step="0.05" value="${s.deadzone ?? 0.3}"><b>${Math.round((s.deadzone ?? 0.35) * 100)}%<small id="dzLive" style="display:block;font-size:10px;color:#9ad7ff"></small></b></div>
      <div class="note">Robot creeping on its own? Hold your stick still and watch the drift number - set the deadzone a bit above it. Light tilt = walk, full push = run.</div>
      <div class="row"><span>GRAPHICS</span><span style="display:flex;gap:6px">${['FULL', 'FAST'].map(m => `<button class="cyberBtn" data-gfx="${m}" style="padding:6px 10px;font-size:11px;${(s.gfx || 'FULL') === m ? 'background:#00e5ff;color:#05030d;' : ''}">${m}</button>`).join('')}</span><b>${(s.gfx || 'FULL') === 'FAST' ? 'no glow, 30 fps picture' : 'all effects'}</b></div>
      <div class="note">Old or slow computer? FAST draws half as often and skips the glow effects. Either way the game keeps full speed even if the picture gets choppy.</div>
      <div class="row"><span>POP-UP TEXT</span><span style="display:flex;gap:6px">${['FULL', 'TIDY', 'MINIMAL'].map(m => `<button class="cyberBtn" data-pop="${m}" style="padding:6px 10px;font-size:11px;${s.popText === m ? 'background:#00e5ff;color:#05030d;' : ''}">${m}</button>`).join('')}</span><b>${{ FULL: 'every message', TIDY: 'combined, less spam', MINIMAL: 'big moments only' }[s.popText] || ''}</b></div>
      <div class="note">GAME PACE slows the whole game and the music together — great for little players. These apply to the campaign; Stadium Battle has its own CPU levels.</div>
      <div class="foot"><button class="cyberBtn" data-close="1" style="border-color:#00e676;color:#00e676">DONE</button></div>`;
    markPreset();
    // live readout: how far each connected stick sits off centre right now
    clearInterval(render._dz);
    render._dz = setInterval(() => {
      const el = document.getElementById('dzLive');
      if (!el || modal.style.display === 'none') { clearInterval(render._dz); return; }
      const I = window.Game.Input, pads = typeof getValidGamepads === 'function' ? getValidGamepads() : [];
      if (!pads.length || !I || !I.axis) { el.textContent = 'no controller connected'; return; }
      el.textContent = pads.map((pd, i) => `P${i + 1} stick: ${Math.round(Math.min(1, Math.hypot(I.axis(pd, 0), I.axis(pd, 1))) * 100)}%`).join('  ');
    }, 150);
  }
  function updateBtn() { const b = document.getElementById('setBtn'); if (b) { b.textContent = 'DIFFICULTY: ' + s.preset; b.style.borderColor = b.style.color = COL[s.preset]; } }
  (function addButton() {
    const mute = document.getElementById('muteBtn');
    if (!mute || document.getElementById('setBtn')) return;
    const b = document.createElement('button');
    b.id = 'setBtn'; b.className = 'cyberBtn'; b.style.cssText = 'padding:10px 14px; font-size:12px;';
    b.addEventListener('click', open);
    mute.parentNode.insertBefore(b, mute);
    updateBtn();
  })();

  return { get: () => s, open, PRESETS };
})();

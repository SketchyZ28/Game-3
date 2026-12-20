// =========================================================
// TOUCH.JS - play on a phone or iPad (controls P1)
// * MOVE: TILT the device (default) - tilt right/left to walk that way, a
//   little = walk, more = run (same walk/jog/run as a stick). Tilt toward /
//   away from you to move up / down the lanes. Or switch to an on-screen
//   STICK (thumb anywhere on the left half).
// * BUTTONS (right side): ATTACK, KICK, JUMP, GRAB, SPECIAL, DASH. During
//   dirtbike rides they turn into GAS and BRAKE (tilt leans the bike).
// * Top: PAUSE, TILT/STICK switch, and RE-CENTRE (sets "level" to how you're
//   holding it right now).
// Only shows on touch screens, and only while playing. Load AFTER input.js.
// =========================================================
window.Game = window.Game || {};

window.Game.Touch = (function () {
  const touchy = ('ontouchstart' in window) || (navigator.maxTouchPoints > 0 && matchMedia('(pointer: coarse)').matches);
  const KEY = 'labSPS_touch_v1';
  let opts = { mode: 'tilt' };
  try { opts = { ...opts, ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch (e) {}
  const saveOpts = () => { try { localStorage.setItem(KEY, JSON.stringify(opts)); } catch (e) {} };

  const held = {};                    // action -> held this frame
  const prev = {};
  let stick = { id: null, ox: 0, oy: 0, x: 0, y: 0 };
  let tilt = { lr: 0, fb: 0, ok: false, base: null, raw: null };
  let used = false;                   // has anyone touched the controls yet

  // ---------------- tilt ----------------
  const TILT_FULL = 24, PITCH_FULL = 20;    // degrees for a full push
  function readTilt(e) {
    if (e.beta == null || e.gamma == null) return;
    const ang = (screen.orientation && screen.orientation.angle) ?? window.orientation ?? 0;
    let lr, fb;
    if (ang === 90) { lr = e.beta; fb = -e.gamma; }
    else if (ang === -90 || ang === 270) { lr = -e.beta; fb = e.gamma; }
    else { lr = e.gamma; fb = e.beta; }
    tilt.raw = { lr, fb };
    if (!tilt.base) tilt.base = { lr, fb };
    tilt.lr = Math.max(-1, Math.min(1, (lr - tilt.base.lr) / TILT_FULL));
    tilt.fb = Math.max(-1, Math.min(1, (fb - tilt.base.fb) / PITCH_FULL));
    tilt.ok = true;
  }
  function recentre() { if (tilt.raw) tilt.base = { ...tilt.raw }; flash('LEVEL SET'); }
  async function enableTilt() {
    try {
      if (typeof DeviceOrientationEvent !== 'undefined' && typeof DeviceOrientationEvent.requestPermission === 'function') {
        const r = await DeviceOrientationEvent.requestPermission();   // iPhone / iPad ask once
        if (r !== 'granted') { opts.mode = 'stick'; saveOpts(); label(); flash('TILT NOT ALLOWED - USING STICK'); return; }
      }
    } catch (e) {}
    addEventListener('deviceorientation', readTilt);
    tilt.base = null;
  }

  // ---------------- the overlay ----------------
  const css = document.createElement('style');
  css.textContent = `
    #touchUi { position:fixed; inset:0; z-index:30; pointer-events:none; display:none; touch-action:none; user-select:none; -webkit-user-select:none; font-family:'Courier New', monospace; }
    #touchUi .tb { position:absolute; pointer-events:auto; border-radius:50%; display:flex; align-items:center; justify-content:center; font-weight:bold; color:#fff;
      background:rgba(10,8,28,0.45); border:3px solid currentColor; text-shadow:0 0 6px #000; letter-spacing:1px; touch-action:none; }
    #touchUi .tb.on { background:rgba(255,255,255,0.35); transform:scale(0.94); }
    #touchUi .small { border-radius:12px; font-size:11px; padding:0 10px; height:34px; min-width:60px; border-width:2px; }
    #touchUi #tStickZone { position:absolute; left:0; top:12%; width:48%; bottom:0; pointer-events:auto; touch-action:none; }
    #touchUi .knob { position:absolute; width:64px; height:64px; margin:-32px 0 0 -32px; border-radius:50%; background:rgba(0,229,255,0.35); border:3px solid #00e5ff; display:none; pointer-events:none; }
    #touchUi .ring { position:absolute; width:150px; height:150px; margin:-75px 0 0 -75px; border-radius:50%; border:2px dashed rgba(0,229,255,0.5); display:none; pointer-events:none; }
    #touchUi #tFlash { position:absolute; left:50%; top:16%; transform:translateX(-50%); color:#ffd740; font-size:16px; font-weight:bold; text-shadow:0 0 6px #000; opacity:0; transition:opacity .3s; }
    #touchUi #tTiltDot { position:absolute; left:28px; bottom:26px; width:90px; height:90px; border-radius:50%; border:2px solid rgba(0,229,255,0.5); background:rgba(10,8,28,0.35); pointer-events:none; }
    #touchUi #tTiltDot i { position:absolute; width:18px; height:18px; margin:-9px 0 0 -9px; border-radius:50%; background:#00e5ff; left:50%; top:50%; }
  `;
  document.head.appendChild(css);
  const ui = document.createElement('div');
  ui.id = 'touchUi';
  // big face buttons in a diamond on the right, like a controller (A bottom, B right, X left, Y top)
  const BTN = [
    { a: 'jump',    t: 'JUMP',   c: '#ffd740', r: 'calc(100vmin * 0.135)', b: 'calc(100vmin * 0.29)', s: 'calc(100vmin * 0.155)' },
    { a: 'attack',  t: 'ATTACK', c: '#00e5ff', r: 'calc(100vmin * 0.29)',  b: 'calc(100vmin * 0.15)', s: 'calc(100vmin * 0.155)' },
    { a: 'grab',    t: 'GRAB',   c: '#ff4081', r: 'calc(100vmin * 0.02)',  b: 'calc(100vmin * 0.15)', s: 'calc(100vmin * 0.145)' },
    { a: 'kick',    t: 'KICK',   c: '#76ff03', r: 'calc(100vmin * 0.155)', b: 'calc(100vmin * 0.02)', s: 'calc(100vmin * 0.145)' },
    { a: 'special', t: 'SPECIAL',c: '#b388ff', r: 'calc(100vmin * 0.33)',  b: 'calc(100vmin * 0.37)', s: 'calc(100vmin * 0.12)' },
    { a: 'dash',    t: 'DASH',   c: '#ff9100', r: 'calc(100vmin * 0.04)',  b: 'calc(100vmin * 0.40)', s: 'calc(100vmin * 0.11)' },
    { a: 'somersault', t: 'FLIP', c: '#e0e0e0', r: 'calc(100vmin * 0.19)', b: 'calc(100vmin * 0.47)', s: 'calc(100vmin * 0.11)' }
  ];
  ui.innerHTML = `
    <div id="tStickZone"></div><div class="ring" id="tRing"></div><div class="knob" id="tKnob"></div>
    <div id="tTiltDot"><i></i></div>
    ${BTN.map(b => `<div class="tb" data-a="${b.a}" style="color:${b.c}; right:${b.r}; bottom:${b.b}; width:${b.s}; height:${b.s}; font-size:calc(${b.s} * 0.17);">${b.t}</div>`).join('')}
    <div class="tb small" data-a="pause" style="color:#fff; right:10px; top:10px;">❚❚ PAUSE</div>
    <div class="tb small" data-a="moonwalk" style="color:#ff4081; right:118px; top:10px;">🕺 MOONWALK</div>
    <div class="tb small" data-a="overdrive" style="color:#ffd740; right:262px; top:10px;">⚡ OVERDRIVE</div>
    <div class="tb small" id="tMode" style="color:#00e5ff; left:calc(50% - 150px); bottom:8px;"></div>
    <div class="tb small" id="tLevel" style="color:#9fb0c8; left:calc(50% - 10px); bottom:8px;">RE-CENTRE</div>
    <div id="tFlash"></div>`;
  document.body.appendChild(ui);
  const $ = sel => ui.querySelector(sel);

  let flashT = 0;
  function flash(txt) { const f = $('#tFlash'); f.textContent = txt; f.style.opacity = 1; clearTimeout(flashT); flashT = setTimeout(() => { f.style.opacity = 0; }, 1300); }
  function label() {
    $('#tMode').textContent = opts.mode === 'tilt' ? 'MOVE: TILT ▸' : 'MOVE: STICK ▸';
    $('#tLevel').style.display = opts.mode === 'tilt' ? 'flex' : 'none';
    $('#tTiltDot').style.display = opts.mode === 'tilt' ? 'block' : 'none';
  }

  // buttons: hold while the finger is on them (each finger tracked separately)
  ui.querySelectorAll('.tb[data-a]').forEach(el => {
    const a = el.dataset.a;
    const down = e => { e.preventDefault(); try { el.setPointerCapture(e.pointerId); } catch (err) {} held[a] = true; el.classList.add('on'); used = true; if (navigator.vibrate) navigator.vibrate(8); };
    const up = e => { e.preventDefault(); held[a] = false; el.classList.remove('on'); };
    el.addEventListener('pointerdown', down);
    el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up); el.addEventListener('lostpointercapture', up);
  });
  $('#tMode').addEventListener('pointerdown', e => {
    e.preventDefault();
    opts.mode = opts.mode === 'tilt' ? 'stick' : 'tilt'; saveOpts(); label();
    if (opts.mode === 'tilt') { enableTilt(); flash('TILT TO MOVE'); } else flash('THUMB ON THE LEFT TO MOVE');
  });
  $('#tLevel').addEventListener('pointerdown', e => { e.preventDefault(); recentre(); });

  // on-screen stick: put a thumb anywhere on the left half (works in TILT mode too, and wins while touched)
  const zone = $('#tStickZone'), knob = $('#tKnob'), ring = $('#tRing');
  zone.addEventListener('pointerdown', e => {
    e.preventDefault(); if (stick.id !== null) return;
    try { zone.setPointerCapture(e.pointerId); } catch (err) {}
    stick = { id: e.pointerId, ox: e.clientX, oy: e.clientY, x: 0, y: 0 }; used = true;
    ring.style.left = knob.style.left = e.clientX + 'px'; ring.style.top = knob.style.top = e.clientY + 'px';
    ring.style.display = knob.style.display = 'block';
  });
  zone.addEventListener('pointermove', e => {
    if (e.pointerId !== stick.id) return;
    const R = 70, dx = e.clientX - stick.ox, dy = e.clientY - stick.oy, d = Math.hypot(dx, dy), k = d > R ? R / d : 1;
    stick.x = dx * k / R; stick.y = dy * k / R;
    knob.style.left = (stick.ox + dx * k) + 'px'; knob.style.top = (stick.oy + dy * k) + 'px';
  });
  const stickUp = e => { if (e.pointerId !== stick.id) return; stick = { id: null, ox: 0, oy: 0, x: 0, y: 0 }; ring.style.display = knob.style.display = 'none'; };
  zone.addEventListener('pointerup', stickUp); zone.addEventListener('pointercancel', stickUp); zone.addEventListener('lostpointercapture', stickUp);

  // ---------------- feed P1 every frame ----------------
  const I = window.Game.Input;
  if (I && I.newFrame) {
    const baseFrame = I.newFrame;
    I.newFrame = function () {
      baseFrame.apply(this, arguments);
      if (!touchy || ui.style.display === 'none') return;
      const st = I.state(0); if (!st) return;
      let mx = 0, my = 0;
      if (stick.id !== null) { mx = stick.x; my = stick.y; }
      else if (opts.mode === 'tilt' && tilt.ok) { mx = tilt.lr; my = tilt.fb; }
      if (Math.abs(mx) > 0.05 || Math.abs(my) > 0.05) { st.mx = mx; st.my = my; st.smx = mx; st.smy = my; }
      st.hasPad = true;                                         // analog movement: walk / jog / run by how far you tilt
      ['attack', 'kick', 'grab', 'jump', 'special', 'dash', 'somersault', 'overdrive', 'moonwalk', 'pause'].forEach(a => {
        const h = !!held[a];
        if (h) st.held[a] = true;
        if (h && !prev[a]) st[a] = true;
        prev[a] = h;
      });
      st.jumpHeld = !!st.held.jump;
    };
  }

  // dirtbike rides: relabel for the bike (KICK = GAS, GRAB = BRAKE; tilt leans)
  let lastRide = null;
  function relabel() {
    const ride = !!(window.Game.Trail && window.Game.Trail.active);
    if (ride === lastRide) return; lastRide = ride;
    const set = (a, t) => { const el = ui.querySelector(`.tb[data-a="${a}"]`); if (el) el.textContent = t; };
    set('kick', ride ? 'GAS' : 'KICK'); set('grab', ride ? 'BRAKE' : 'GRAB'); set('jump', ride ? 'CHECK-POINT' : 'JUMP');
    ['attack', 'special', 'dash', 'somersault'].forEach(a => { const el = ui.querySelector(`.tb[data-a="${a}"]`); if (el) el.style.opacity = ride ? 0.25 : 1; });
  }

  // show only while playing on a touch screen
  function tick() {
    const playing = touchy && window.Game.mode && window.Game.mode !== 'hangar' && !document.querySelector('#hangarOverlay[style*="flex"]');
    const want = playing ? 'block' : 'none';
    if (ui.style.display !== want) { ui.style.display = want; if (playing) { label(); if (opts.mode === 'tilt' && !tilt.ok) enableTilt(); } }
    if (playing) {
      relabel();
      const d = $('#tTiltDot i'); if (d) { d.style.left = (50 + tilt.lr * 40) + '%'; d.style.top = (50 + tilt.fb * 40) + '%'; }
    }
    requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
  // iPhone needs the tilt permission from a tap: ask on the first touch anywhere
  addEventListener('pointerdown', () => { if (touchy && opts.mode === 'tilt' && !tilt.ok) enableTilt(); }, { once: true, capture: true });

  return { get opts() { return { ...opts }; }, recentre, touchy, _state: () => ({ held: { ...held }, stick: { ...stick }, tilt: { ...tilt } }), _tilt: (lr, fb) => { tilt.lr = lr; tilt.fb = fb; tilt.ok = true; } };
})();

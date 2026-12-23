// =========================================================
// INPUT.JS - keyboard, controllers, sim wheels + pedals, phone touch / tilt.
// Whichever device you touched last drives (so a sim wheel and an Xbox pad
// plugged in together don't fight). Buttons/triggers that already read
// "pressed" when a controller first shows up are ignored until released
// (some Bluetooth pads report stuck triggers), like Throttle Bots.
//
// Output each frame: { steer -1..1 (left +), throttle, brake, handbrake 0..1,
//   steerMode 'pad' | 'wheel', taps: {reset, camera, pause, up, down, menu...}, device }
// =========================================================
const Input = (function () {
  // ---------------- keyboard ----------------
  const keys = {}, tapped = new Set();
  addEventListener('keydown', e => {
    keys[e.code] = true; if (!e.repeat) tapped.add(e.code);
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
    if (/^(Arrow(Up|Down|Left|Right)|Key[WASD]|Space)$/.test(e.code)) last = 'keyboard';      // only driving keys take over: Esc to pause keeps the wheel in charge
  });
  addEventListener('keyup', e => { keys[e.code] = false; });
  let kSteer = 0;

  // ---------------- gamepads / wheels ----------------
  const WHEEL_RE = /wheel|g29|g27|g25|g920|g923|dfgt|driving force|thrustmaster|t300|t150|t248|tmx|fanatec|moza|simagic|logitech racing|t500|tx racing|csl/i;
  const wheelMaps = Store.get('wheelMaps', {});             // per device id
  const stuck = {};                                          // pad index -> set of buttons/axes held at connect
  const prev = {};
  let last = 'keyboard', lastPadIndex = -1;
  function pads() { return Array.from(navigator.getGamepads ? navigator.getGamepads() : []).filter(Boolean); }
  addEventListener('gamepadconnected', e => {
    const g = e.gamepad, s = new Set();
    g.buttons.forEach((b, i) => { if (b.pressed || b.value > 0.5) s.add('b' + i); });
    stuck[g.index] = s;
  });
  const isWheel = g => !!wheelMaps[g.id] || WHEEL_RE.test(g.id);
  function btn(g, i) {
    const b = g.buttons[i]; if (!b) return 0;
    const v = typeof b === 'object' ? (b.value || (b.pressed ? 1 : 0)) : b;
    const s = stuck[g.index];
    if (s && s.has('b' + i)) { if (v < 0.1) s.delete('b' + i); return 0; }
    return v;
  }
  const dz = (x, d) => Math.abs(x) < d ? 0 : (x - Math.sign(x) * d) / (1 - d);

  // read a mapped wheel axis/button into 0..1 (pedal) or -1..1 (steer)
  function readAxis(g, m) {
    if (!m) return 0;
    if (m.type === 'button') return btn(g, m.i);
    const raw = g.axes[m.i]; if (raw == null) return 0;
    if (m.steer) { const c = (m.min + m.max) / 2, h = (m.max - m.min) / 2 || 1; return clamp((raw - c) / h, -1, 1); }
    const t = (raw - m.rest) / ((m.full - m.rest) || 1); return clamp(t, 0, 1);
  }

  // ---------------- touch (phones / tablets) ----------------
  const isTouch = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
  const touch = { steer: 0, gas: 0, brake: 0, hb: 0, active: false };
  let touchEl = null;
  const tset = Object.assign({ mode: 'drag', sens: 110 }, Store.get('touch', {}));
  function buildTouch(rootEl) {
    if (touchEl) return;
    touchEl = document.createElement('div');
    touchEl.id = 'touchUI';
    touchEl.innerHTML = `
      <div class="tz" id="tzSteer"><div id="tzKnob"></div><span>STEER</span></div>
      <div class="tb" id="tbBrake">BRAKE</div>
      <div class="tb" id="tbHB">E-BRAKE</div>
      <div class="tb" id="tbGas">GAS</div>`;
    const badge = document.createElement('div'); badge.id = 'tzTilt'; badge.textContent = 'TILT';
    badge.style.cssText = 'display:none;position:absolute;left:14px;bottom:150px;padding:3px 8px;border-radius:8px;font:700 12px system-ui;color:#0b1520;background:#7fe0d0;pointer-events:none';
    touchEl.appendChild(badge);
    rootEl.appendChild(touchEl);
    const zone = touchEl.querySelector('#tzSteer'), knob = touchEl.querySelector('#tzKnob');
    let sid = null, x0 = 0;
    zone.addEventListener('touchstart', e => { const t = e.changedTouches[0]; sid = t.identifier; x0 = t.clientX; touch.active = true; touch.held = true; last = 'touch'; e.preventDefault(); }, { passive: false });
    zone.addEventListener('touchmove', e => { for (const t of e.changedTouches) if (t.identifier === sid) { touch.steer = clamp(-(t.clientX - x0) / tset.sens, -1, 1); knob.style.transform = `translateX(${-touch.steer * 60}px)`; } e.preventDefault(); }, { passive: false });
    const end = e => { for (const t of e.changedTouches) if (t.identifier === sid) { sid = null; touch.steer = 0; touch.held = false; knob.style.transform = ''; } };
    zone.addEventListener('touchend', end); zone.addEventListener('touchcancel', end);
    const hold = (id, k) => {
      const el = touchEl.querySelector(id);
      el.addEventListener('touchstart', e => { touch[k] = 1; el.classList.add('on'); last = 'touch'; touch.active = true; e.preventDefault(); }, { passive: false });
      const up = () => { touch[k] = 0; el.classList.remove('on'); };
      el.addEventListener('touchend', up); el.addEventListener('touchcancel', up);
    };
    hold('#tbGas', 'gas'); hold('#tbBrake', 'brake'); hold('#tbHB', 'hb');
  }
  function showTouch(on) { if (touchEl) touchEl.style.display = on ? 'block' : 'none'; }

  // ---------------- tilt steering (turn the phone like a wheel) ----------------
  const tilt = Object.assign({ on: false, range: 35 }, Store.get('tilt', {}));
  let tiltA = null, tiltZero = null, tiltT = 0;
  function screenAngle() { const o = screen.orientation; return o && typeof o.angle === 'number' ? o.angle : (window.orientation || 0); }
  addEventListener('devicemotion', e => {
    const g = e.accelerationIncludingGravity; if (!g || g.x == null) return;
    const a = screenAngle() * Math.PI / 180, sx = g.x * Math.cos(a) - g.y * Math.sin(a), sy = g.x * Math.sin(a) + g.y * Math.cos(a);
    if (Math.hypot(sx, sy) < 2.5) return;
    tiltA = Math.atan2(sx, sy); tiltT = performance.now(); if (tiltZero == null) tiltZero = tiltA;
  });
  async function tiltEnable() {
    try { if (typeof DeviceMotionEvent !== 'undefined' && typeof DeviceMotionEvent.requestPermission === 'function') { const r = await DeviceMotionEvent.requestPermission(); if (r !== 'granted') return false; } } catch (e) { return false; }
    tilt.on = true; Store.set('tilt', tilt); tiltZero = null; return true;
  }
  function tiltOff() { tilt.on = false; Store.set('tilt', tilt); }
  function tiltCenter() { tiltZero = tiltA; }
  function tiltLive() { return tilt.on && tiltA != null && performance.now() - tiltT < 600; }   // sensor actually sending?
  function tiltSteer() {
    if (!tiltLive()) return 0;
    let d = tiltA - tiltZero; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI;
    return clamp(-(d * 180 / Math.PI) / tilt.range, -1, 1);
  }

  // ---------------- wheel / rig setup wizard ----------------
  // A "rig" can be several USB devices: e.g. wheel base + separate pedals + a USB e-brake.
  // Each step watches EVERY connected device and remembers which one (and which axis / button) moved.
  // Pedals and e-brakes also learn where they REST: each step waits for you to let go, so releasing one
  // pedal can't be mistaken for pressing the next one.
  // map: { steer:{dev,i,left,right,min,max,inv}, gas:{dev,type,i,rest,full}, brake, hb, clutch, degrees,
  //        up/down:{dev,i} sequential shifter or paddles, gears:{1..6,R:{dev,i}} H-pattern, shift:'auto'|'seq'|'h' }
  const PEDALS = ['gas', 'brake', 'hb', 'clutch'];
  // older setups could store "letting go of the brake" as the e-brake or clutch: drop those
  function heal(m) {
    if (!m) return m;
    PEDALS.forEach((k, n) => {
      const q = m[k]; if (!q || q.type !== 'axis') return;
      for (const j of PEDALS.slice(0, n)) { const o = m[j];
        if (o && o.type === 'axis' && o.dev === q.dev && o.i === q.i && Math.abs(q.rest - o.full) < 0.3) { delete m[k]; m.healed = true; return; } }
    });
    return m;
  }
  let rigMap = heal(Store.get('rig', null));
  let wiz = null;
  const bv = b => b ? (b.value || (b.pressed ? 1 : 0)) : 0;
  const snap = () => { const o = {}; for (const g of pads()) o[g.id + '#' + g.index] = { id: g.id, axes: g.axes.slice(), b: g.buttons.map(bv) }; return o; };
  const SHIFT_STEPS = [
    ['up', 'Shift UP one gear (stick or paddle)'],
    ['down', 'Shift DOWN one gear'],
  ];
  const WIZ = {
    rig: [
      ['steerL', 'Turn the WHEEL all the way LEFT and hold it'],
      ['steerR', 'Now all the way RIGHT and hold it'],
      ['gas', 'Press the GAS pedal all the way down'],
      ['brake', 'Press the BRAKE pedal all the way down'],
      ['hb', 'Pull the E-BRAKE (or press the button you want for it)'],
      ['clutch', 'Press the CLUTCH pedal (or a button). Skip if you have none'],
    ],
    seq: SHIFT_STEPS,
    h: [1, 2, 3, 4, 5, 6].map(n => ['g' + n, (n === 1 ? 'Start in neutral, then put' : 'Put') + ' the shifter in gear ' + n]).concat([['gR', 'Put the shifter in REVERSE (G25: push the stick down, then into 6th)']]),
  };
  function wizardStart(kind) {
    if (!pads().length) return null;
    kind = WIZ[kind] ? kind : 'rig';
    wiz = { kind, steps: WIZ[kind], step: 0, base: snap(), map: Object.assign({ degrees: 900 }, JSON.parse(JSON.stringify(rigMap || {}))), hold: 0, cand: null, wait: null, used: [] };
    delete wiz.map.healed;
    return wiz;
  }
  function nextStep() {
    wiz.step++; wiz.hold = 0; wiz.cand = null; wiz.wait = null; wiz.base = snap();
    return wiz.step >= wiz.steps.length ? finish() : wiz;
  }
  // after a pedal / button is learned: wait for it to be let go, and learn its true resting position
  function waitRelease() {
    const w = wiz.wait, g = pads().find(p => p.id === w.dev); if (!g) return wiz;
    if (w.btn) { w.n = bv(g.buttons[w.i]) < 0.3 ? w.n + 1 : 0; return w.n > 2 ? nextStep() : wiz; }
    const m = w.m, v = g.axes[w.i];
    if ((v - m.full) * (m.full - m.rest) > 0) m.full = v;            // pressed further than we first saw
    const away = Math.abs(v - m.full) > 0.4 * Math.abs(m.full - m.rest);
    w.n = away && Math.abs(v - w.v) < 0.02 ? w.n + 1 : 0; w.v = v;
    if (w.n > 15) { m.rest = v; return nextStep(); }
    return wiz;
  }
  function wizardTick() {
    if (!wiz) return null;
    if (wiz.wait) return waitRelease();
    const [key] = wiz.steps[wiz.step], m = wiz.map, isShift = wiz.kind !== 'rig', isSteer = key === 'steerL' || key === 'steerR';
    let best = 0, hit = null;
    for (const g of pads()) {
      const k = g.id + '#' + g.index, base = wiz.base[k]; if (!base) { wiz.base[k] = { id: g.id, axes: g.axes.slice(), b: g.buttons.map(bv) }; continue; }
      if (!isShift) g.axes.forEach((v, i) => {
        if (!isSteer && m.steer && m.steer.dev === g.id && m.steer.i === i) return;       // the wheel turning back isn't a pedal
        const d = Math.abs(v - base.axes[i]); if (d > best) { best = d; hit = { dev: g.id, i, v, rest: base.axes[i], btn: false }; }
      });
      if (!isSteer) g.buttons.forEach((x, i) => {
        const v = bv(x); base.b[i] = Math.min(base.b[i], v);
        if (wiz.used.includes(g.id + '|' + i)) return;
        if (v - base.b[i] > 0.6 && best < 0.9) { best = 0.9; hit = { dev: g.id, i, v, btn: true }; }
      });
    }
    if (!hit || best <= 0.45) { wiz.hold = 0; wiz.cand = null; return wiz; }
    if (wiz.cand && wiz.cand.dev === hit.dev && wiz.cand.i === hit.i && wiz.cand.btn === hit.btn
      && (hit.btn || Math.abs(hit.v - wiz.cand.v) < (isSteer ? 0.01 : 0.03))) wiz.hold++;       // must be held STILL: a 900 degree wheel takes a while to reach its stop
    else { wiz.cand = hit; wiz.hold = 0; }
    if (wiz.hold < (wiz.kind === 'seq' ? 0 : wiz.kind === 'h' ? 8 : 45)) return wiz;       // a sequential stick only taps its button
    if (key === 'steerL') { m.steer = { dev: hit.dev, i: hit.i, left: hit.v }; return nextStep(); }
    if (key === 'steerR') { const st = m.steer && m.steer.dev === hit.dev && m.steer.i === hit.i ? m.steer : { dev: hit.dev, i: hit.i, left: -hit.v }; st.right = hit.v; st.min = Math.min(st.left, st.right); st.max = Math.max(st.left, st.right); st.inv = st.left > st.right; m.steer = st; return nextStep(); }
    if (hit.btn) wiz.used.push(hit.dev + '|' + hit.i);
    if (wiz.kind === 'h') { m.gears = m.gears || {}; m.gears[key.slice(1)] = { dev: hit.dev, i: hit.i }; m.shift = 'h'; }
    else if (wiz.kind === 'seq') { m[key] = { dev: hit.dev, i: hit.i }; m.shift = 'seq'; }
    else m[key] = hit.btn ? { dev: hit.dev, type: 'button', i: hit.i } : { dev: hit.dev, type: 'axis', i: hit.i, rest: hit.rest, full: hit.v };
    wiz.wait = { dev: hit.dev, i: hit.i, btn: hit.btn, m: m[key], v: hit.v, n: 0 };
    return wiz;
  }
  function finish() { rigMap = wiz.map; Store.set('rig', rigMap); const d = wiz; wiz = null; d.done = true; return d; }
  // skipping means "I don't have this one", so an old (maybe wrong) mapping goes away too
  function wizardSkip() {
    if (!wiz) return null; const [key] = wiz.steps[wiz.step];
    if (!wiz.wait) { if (wiz.kind === 'h') { if (wiz.map.gears) delete wiz.map.gears[key.slice(1)]; } else if (!key.startsWith('steer')) delete wiz.map[key]; }
    return nextStep();
  }
  function wizardCancel() { wiz = null; }
  function wizardText() { return !wiz ? '' : (wiz.wait ? (wiz.kind === 'h' ? 'Got it! Back to neutral' : 'Got it! Now let go') : wiz.steps[wiz.step][1]) + `  (${wiz.step + 1} of ${wiz.steps.length})`; }
  function rigSetting(k, v) { if (!rigMap) rigMap = {}; if (v === undefined) return rigMap[k]; rigMap[k] = v; Store.set('rig', rigMap); }
  const hasGears = () => !!(rigMap && rigMap.gears && Object.keys(rigMap.gears).length);
  const hasSeq = () => !!(rigMap && rigMap.up && rigMap.down);
  const rigParts = () => rigMap ? ['steer', 'gas', 'brake', 'hb', 'clutch', 'up', 'down'].map(k => rigMap[k]).concat(Object.values(rigMap.gears || {})).filter(Boolean) : [];
  const rigDevs = () => new Set(rigParts().map(m => m.dev));
  const seen = {};                                              // axes read exactly 0 until a device sends its first report
  function readRig() {
    const byId = {}; for (const g of pads()) if (!byId[g.id]) byId[g.id] = g;
    const val = m => {
      if (!m) return 0; const g = byId[m.dev]; if (!g) return 0;
      if (m.type === 'button') return bv(g.buttons[m.i]);
      const raw = g.axes[m.i]; if (raw == null) return 0;
      const k = m.dev + '|' + m.i; if (raw !== 0) seen[k] = 1; else if (!seen[k]) return 0;
      return clamp(((raw - m.rest) / ((m.full - m.rest) || 1) - 0.03) / 0.94, 0, 1);
    };
    let st = 0;
    const s = rigMap.steer, gs = s && byId[s.dev];
    if (gs && gs.axes[s.i] != null) {
      const raw = gs.axes[s.i]; let c = (s.min + s.max) / 2, h = (s.max - s.min) / 2 || 1;
      if (Math.abs(c) < 0.35) {                                  // wheels centre at 0: use the furthest it has ever turned, both ways
        const far = Math.max(Math.abs(s.min), Math.abs(s.max));
        if (Math.abs(raw) > far + 0.01) { s.min = -Math.abs(raw); s.max = Math.abs(raw); Store.set('rig', rigMap); }   // turned past what setup learned: grow to fit
        c = 0; h = Math.max(far, Math.abs(raw)) || 1;
      }
      st = clamp((raw - c) / h, -1, 1); if (!s.inv) st = -st;
    }
    // H-pattern: the gear is wherever the stick is; between gates = neutral. Shifter unplugged = null (no H-pattern).
    let gearSel = null;
    if (rigMap.shift === 'h' && hasGears()) for (const [k, m] of Object.entries(rigMap.gears)) {
      const g = byId[m.dev]; if (!g) continue;
      if (gearSel === null) gearSel = 0;
      if (bv(g.buttons[m.i]) > 0.5) gearSel = k === 'R' ? -1 : +k;
    }
    const manual = rigMap.shift === 'auto' ? false : rigMap.shift === 'seq' && hasSeq() ? true : null;     // null = the Settings switch decides
    return { steer: st, throttle: val(rigMap.gas), brake: val(rigMap.brake), handbrake: val(rigMap.hb), clutch: val(rigMap.clutch), gearSel, manual, wheel: true, id: 'rig', deg: rigMap.degrees || 900 };
  }

  // ---------------- per-frame poll ----------------
  const out = { steer: 0, throttle: 0, brake: 0, handbrake: 0, steerMode: 'pad', taps: {}, device: 'keyboard', wheelDeg: 0 };
  function poll(dt) {
    const taps = Object.assign({}, queued); for (const k in queued) delete queued[k];   // on-screen buttons (phone pause etc.)
    const tap = c => tapped.has(c);
    // keyboard
    const kl = keys.ArrowLeft || keys.KeyA, kr = keys.ArrowRight || keys.KeyD;
    const kt = (kl ? 1 : 0) - (kr ? 1 : 0);
    kSteer += (kt - kSteer) * Math.min(1, dt * (kt === 0 ? 7 : 4.5));    // keys ease in like a stick
    const kb = { steer: kSteer, throttle: (keys.ArrowUp || keys.KeyW) ? 1 : 0, brake: (keys.ArrowDown || keys.KeyS) ? 1 : 0, handbrake: keys.Space ? 1 : 0, clutch: keys.KeyX ? 1 : 0, trick: keys.KeyF ? 1 : 0 };
    if (tap('KeyR')) taps.reset = 1; if (tap('KeyC')) taps.camera = 1; if (tap('Escape') || tap('KeyP')) taps.pause = 1;
    if (tap('KeyE') || tap('ShiftLeft') || tap('ShiftRight')) taps.up = 1; if (tap('KeyQ') || tap('ControlLeft')) taps.down = 1;
    if (tap('Enter')) taps.ok = 1; if (tap('KeyT')) taps.telemetry = 1; if (tap('KeyG')) taps.garage = 1;
    tapped.clear();

    // gamepads + wheels
    let pad = null, padSrc = null;
    const rd = rigDevs(); let rigAct = false;
    for (const g of pads()) {
      if (rd.has(g.id)) {                                   // part of the wheel rig: read together below
        const p = prev[g.index] || (prev[g.index] = { axes: g.axes.slice(), b: g.buttons.map(() => 0) });
        g.axes.forEach((v, i) => { if (Math.abs(v - (p.axes[i] || 0)) > 0.03) { rigAct = true; p.axes[i] = v; } });      // since it last counted, so slow turning takes over too
        g.buttons.forEach((b, i) => { const v = b.value || (b.pressed ? 1 : 0); if (v > 0.5 && p.b[i] <= 0.5) { rigAct = true;
          const is = m => m && m.dev === g.id && m.i === i;
          if (!wiz) {
            if (rigMap.shift === 'seq' && is(rigMap.up)) taps.up = 1;
            else if (rigMap.shift === 'seq' && is(rigMap.down)) taps.down = 1;
            // pause only from the steering wheel itself: a G25 shifter's 1st and 2nd are buttons 8 and 9
            else if ((i === 9 || i === 8) && rigMap.steer && rigMap.steer.dev === g.id && !rigParts().some(m => m.type !== 'axis' && m !== rigMap.steer && is(m))) taps.pause = 1;
          }
        } p.b[i] = v; });
        continue;
      }
      const p = prev[g.index] || (prev[g.index] = { axes: g.axes.slice(), b: g.buttons.map(() => 0) });
      let act = 0;
      g.axes.forEach((v, i) => { act = Math.max(act, Math.abs(v - (p.axes[i] || 0))); });
      const wheel = isWheel(g);
      let r;
      if (wheel) {
        const m = wheelMaps[g.id] || {};
        let st = m.steer ? readAxis(g, m.steer) : clamp(g.axes[0] || 0, -1, 1);
        if (m.steer && m.steer.inv === false) st = -st;   // left must be +
        else if (!m.steer) st = -st;
        r = { steer: st, throttle: m.gas ? readAxis(g, m.gas) : 0, brake: m.brake ? readAxis(g, m.brake) : 0, handbrake: m.hb ? readAxis(g, m.hb) : 0, wheel: true, id: g.id, deg: m.degrees || 900 };
        if (act < 0.02) act = 0;                          // pedal/wheel noise doesn't steal focus
      } else {
        const lx = dz(g.axes[0] || 0, 0.08);
        r = { steer: -Math.sign(lx) * Math.pow(Math.abs(lx), 1.35), throttle: btn(g, 7), brake: btn(g, 6), handbrake: Math.max(btn(g, 0), btn(g, 5)), clutch: btn(g, 1), trick: btn(g, 4), lean: dz(g.axes[1] || 0, 0.15), wheel: false, id: g.id };
      }
      g.buttons.forEach((b, i) => { const v = btn(g, i); if (v > 0.5 && p.b[i] <= 0.5) { act = 1;
        if (wiz && g.mapping !== 'standard') { /* being set up: don't press menu buttons */ }
        else if (!wheel) { if (i === 3) taps.camera = 1; if (i === 2) taps.reset = 1; if (i === 9) taps.pause = 1; if (i === 8) taps.telemetry = 1; if (i === 4) taps.down = 1; if (i === 5 && false) taps.up = 1; if (i === 1) taps.back = 1; if (i === 0) taps.ok = 1; if (i === 12) taps.uiUp = 1; if (i === 13) taps.uiDown = 1; if (i === 14) taps.uiLeft = 1; if (i === 15) taps.uiRight = 1; }
        else { const m = wheelMaps[g.id] || {}; if (m.reset && m.reset.i === i) taps.reset = 1; if (i === 9 || i === 8) taps.pause = 1; if (i === 4) taps.up = 1; if (i === 5) taps.down = 1; }
      } p.b[i] = v; });
      p.axes = g.axes.slice();
      if (act > 0.25 || r.throttle > 0.3 || r.brake > 0.3) { last = 'pad' + g.index; }
      if (last === 'pad' + g.index) { pad = r; padSrc = g; }
    }
    if (rigAct) last = 'rig';
    if (last === 'rig' && rigMap) { pad = readRig(); }
    let src;
    if (pad) { src = pad; out.device = pad.wheel ? 'wheel' : 'pad'; out.padId = pad.id; }
    else if (last === 'touch') {
      // the stick always wins while you're touching it; tilt only steers when its sensor is really sending data
      const useTilt = tiltLive() && !touch.held;
      src = { steer: useTilt ? tiltSteer() : touch.steer, throttle: touch.gas, brake: touch.brake, handbrake: touch.hb }; out.device = 'touch';
      if (touchEl) { const bd = touchEl.querySelector('#tzTilt'); if (bd) bd.style.display = useTilt ? 'block' : 'none'; }
    }
    else { src = kb; out.device = 'keyboard'; }
    // keyboard always works on top of everything for menus/reset
    out.steer = src.steer; out.throttle = src.throttle; out.brake = src.brake; out.handbrake = src.handbrake; out.clutch = src.clutch || 0; out.lean = src.lean || 0; out.trick = src.trick || kb.trick || 0;
    out.gearSel = src.gearSel == null ? null : src.gearSel; out.manual = src.manual == null ? null : src.manual;
    out.steerMode = src.wheel ? 'wheel' : 'pad';
    out.wheelDeg = src.deg || 0;
    out.taps = taps;
    return out;
  }

  const queued = {};
  function queueTap(k) { queued[k] = 1; }
  return { queueTap, poll, pads, isWheel, buildTouch, showTouch, isTouch, tilt, tiltEnable, tiltOff, tiltCenter, tiltLive, touchSettings: tset,
           wizardStart, wizardTick, wizardSkip, wizardCancel, wizardText, wheelMaps, rigSetting, hasGears, hasSeq, readRig: () => rigMap ? readRig() : null, get rig() { return rigMap; }, rigDevs, get last() { return last; } };
})();

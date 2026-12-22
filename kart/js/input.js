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
    last = 'keyboard';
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
    rootEl.appendChild(touchEl);
    const zone = touchEl.querySelector('#tzSteer'), knob = touchEl.querySelector('#tzKnob');
    let sid = null, x0 = 0;
    zone.addEventListener('touchstart', e => { const t = e.changedTouches[0]; sid = t.identifier; x0 = t.clientX; touch.active = true; last = 'touch'; e.preventDefault(); }, { passive: false });
    zone.addEventListener('touchmove', e => { for (const t of e.changedTouches) if (t.identifier === sid) { touch.steer = clamp(-(t.clientX - x0) / tset.sens, -1, 1); knob.style.transform = `translateX(${-touch.steer * 60}px)`; } e.preventDefault(); }, { passive: false });
    const end = e => { for (const t of e.changedTouches) if (t.identifier === sid) { sid = null; touch.steer = 0; knob.style.transform = ''; } };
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
  let tiltA = null, tiltZero = null;
  function screenAngle() { const o = screen.orientation; return o && typeof o.angle === 'number' ? o.angle : (window.orientation || 0); }
  addEventListener('devicemotion', e => {
    const g = e.accelerationIncludingGravity; if (!g || g.x == null) return;
    const a = screenAngle() * Math.PI / 180, sx = g.x * Math.cos(a) - g.y * Math.sin(a), sy = g.x * Math.sin(a) + g.y * Math.cos(a);
    if (Math.hypot(sx, sy) < 2.5) return;
    tiltA = Math.atan2(sx, sy); if (tiltZero == null) tiltZero = tiltA;
  });
  async function tiltEnable() {
    try { if (typeof DeviceMotionEvent !== 'undefined' && typeof DeviceMotionEvent.requestPermission === 'function') { const r = await DeviceMotionEvent.requestPermission(); if (r !== 'granted') return false; } } catch (e) { return false; }
    tilt.on = true; Store.set('tilt', tilt); tiltZero = null; return true;
  }
  function tiltOff() { tilt.on = false; Store.set('tilt', tilt); }
  function tiltCenter() { tiltZero = tiltA; }
  function tiltSteer() {
    if (!tilt.on || tiltA == null) return 0;
    let d = tiltA - tiltZero; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI;
    return clamp(-(d * 180 / Math.PI) / tilt.range, -1, 1);
  }

  // ---------------- wheel setup wizard ----------------
  // steps: steer left, steer right, gas, brake, e-brake (axis or button), clutch (optional)
  let wiz = null;
  function wizardStart(padIndex) {
    const g = pads().find(p => p.index === padIndex) || pads().find(isWheel) || pads()[0];
    if (!g) return null;
    wiz = { id: g.id, index: g.index, step: 0, base: g.axes.slice(), bbase: g.buttons.map(b => b.value || 0), map: Object.assign({ degrees: 900 }, wheelMaps[g.id] || {}), hold: 0, cand: null };
    return wiz;
  }
  const WIZ = [
    ['steerL', 'Turn the wheel all the way LEFT and hold it'],
    ['steerR', 'Now all the way RIGHT and hold it'],
    ['gas', 'Press the GAS pedal all the way down'],
    ['brake', 'Press the BRAKE pedal all the way down'],
    ['hb', 'Pull the E-BRAKE (or press the button you want for it)'],
  ];
  function wizardTick() {
    if (!wiz) return null;
    const g = pads().find(p => p.index === wiz.index); if (!g) return wiz;
    const [key] = WIZ[wiz.step];
    // biggest move from the starting position
    let best = -1, bi = -1, bv = 0, isBtn = false;
    g.axes.forEach((v, i) => { const d = Math.abs(v - wiz.base[i]); if (d > best) { best = d; bi = i; bv = v; } });
    g.buttons.forEach((b, i) => { const v = b.value || (b.pressed ? 1 : 0); if (v - wiz.bbase[i] > 0.6 && 0.9 > best) { best = 0.9; bi = i; bv = v; isBtn = true; } });
    const need = key === 'hb' ? 0.5 : 0.45;
    if (best > need) {
      if (wiz.cand && wiz.cand.i === bi && wiz.cand.btn === isBtn) wiz.hold++; else { wiz.cand = { i: bi, btn: isBtn }; wiz.hold = 0; }
      if (wiz.hold > 30) {                    // held ~0.5 s
        if (key === 'steerL') wiz.map.steer = { i: bi, steer: true, left: bv, center: wiz.base[bi] };
        else if (key === 'steerR') { const s = wiz.map.steer || { i: bi, steer: true, left: -1 }; s.right = bv; s.min = Math.min(s.left, bv); s.max = Math.max(s.left, bv); s.inv = s.left > bv; wiz.map.steer = s; }
        else if (isBtn) wiz.map[key] = { type: 'button', i: bi };
        else wiz.map[key] = { type: 'axis', i: bi, rest: wiz.base[bi], full: bv };
        wiz.step++; wiz.hold = 0; wiz.cand = null;
        wiz.base = g.axes.slice(); wiz.bbase = g.buttons.map(b => b.value || 0);
        if (wiz.step >= WIZ.length) { wheelMaps[wiz.id] = wiz.map; Store.set('wheelMaps', wheelMaps); const done = wiz; wiz = null; done.done = true; return done; }
      }
    } else { wiz.hold = 0; wiz.cand = null; }
    return wiz;
  }
  function wizardSkip() { if (!wiz) return; wiz.step++; wiz.hold = 0; if (wiz.step >= WIZ.length) { wheelMaps[wiz.id] = wiz.map; Store.set('wheelMaps', wheelMaps); wiz = null; } }
  function wizardCancel() { wiz = null; }
  function wizardText() { return wiz ? WIZ[wiz.step][1] : ''; }
  function wheelSetting(id, k, v) { const m = wheelMaps[id] || (wheelMaps[id] = {}); if (v === undefined) return m[k]; m[k] = v; Store.set('wheelMaps', wheelMaps); }

  // ---------------- per-frame poll ----------------
  const out = { steer: 0, throttle: 0, brake: 0, handbrake: 0, steerMode: 'pad', taps: {}, device: 'keyboard', wheelDeg: 0 };
  function poll(dt) {
    const taps = {};
    const tap = c => tapped.has(c);
    // keyboard
    const kl = keys.ArrowLeft || keys.KeyA, kr = keys.ArrowRight || keys.KeyD;
    const kt = (kl ? 1 : 0) - (kr ? 1 : 0);
    kSteer += (kt - kSteer) * Math.min(1, dt * (kt === 0 ? 7 : 4.5));    // keys ease in like a stick
    const kb = { steer: kSteer, throttle: (keys.ArrowUp || keys.KeyW) ? 1 : 0, brake: (keys.ArrowDown || keys.KeyS) ? 1 : 0, handbrake: keys.Space ? 1 : 0 };
    if (tap('KeyR')) taps.reset = 1; if (tap('KeyC')) taps.camera = 1; if (tap('Escape') || tap('KeyP')) taps.pause = 1;
    if (tap('KeyE') || tap('ShiftLeft') || tap('ShiftRight')) taps.up = 1; if (tap('KeyQ') || tap('ControlLeft')) taps.down = 1;
    if (tap('Enter')) taps.ok = 1; if (tap('KeyT')) taps.telemetry = 1; if (tap('KeyG')) taps.garage = 1;
    tapped.clear();

    // gamepads + wheels
    let pad = null, padSrc = null;
    for (const g of pads()) {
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
        r = { steer: -Math.sign(lx) * Math.pow(Math.abs(lx), 1.35), throttle: btn(g, 7), brake: btn(g, 6), handbrake: Math.max(btn(g, 0), btn(g, 5)), wheel: false, id: g.id };
      }
      g.buttons.forEach((b, i) => { const v = btn(g, i); if (v > 0.5 && p.b[i] <= 0.5) { act = 1;
        if (!wheel) { if (i === 3) taps.camera = 1; if (i === 2) taps.reset = 1; if (i === 9) taps.pause = 1; if (i === 8) taps.telemetry = 1; if (i === 4) taps.down = 1; if (i === 5 && false) taps.up = 1; if (i === 1) taps.back = 1; if (i === 0) taps.ok = 1; if (i === 12) taps.uiUp = 1; if (i === 13) taps.uiDown = 1; if (i === 14) taps.uiLeft = 1; if (i === 15) taps.uiRight = 1; }
        else { const m = wheelMaps[g.id] || {}; if (m.reset && m.reset.i === i) taps.reset = 1; if (i === 9 || i === 8) taps.pause = 1; if (i === 4) taps.up = 1; if (i === 5) taps.down = 1; }
      } p.b[i] = v; });
      p.axes = g.axes.slice();
      if (act > 0.25 || r.throttle > 0.3 || r.brake > 0.3) { last = 'pad' + g.index; }
      if (last === 'pad' + g.index) { pad = r; padSrc = g; }
    }
    let src;
    if (pad) { src = pad; out.device = pad.wheel ? 'wheel' : 'pad'; out.padId = pad.id; }
    else if (last === 'touch') { src = { steer: tilt.on ? tiltSteer() : touch.steer, throttle: touch.gas, brake: touch.brake, handbrake: touch.hb }; out.device = 'touch'; }
    else { src = kb; out.device = 'keyboard'; }
    // keyboard always works on top of everything for menus/reset
    out.steer = src.steer; out.throttle = src.throttle; out.brake = src.brake; out.handbrake = src.handbrake;
    out.steerMode = src.wheel ? 'wheel' : 'pad';
    out.wheelDeg = src.deg || 0;
    out.taps = taps;
    return out;
  }

  return { poll, pads, isWheel, buildTouch, showTouch, isTouch, tilt, tiltEnable, tiltOff, tiltCenter, touchSettings: tset,
           wizardStart, wizardTick, wizardSkip, wizardCancel, wizardText, wheelMaps, wheelSetting, WIZ, get last() { return last; } };
})();

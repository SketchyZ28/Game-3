// =========================================================
// INPUT.JS - keyboard, touch and controllers.
// The game only needs: GAS, BRAKE, LEAN FORWARD, LEAN BACK, CHECKPOINT
// (+ PAUSE). Every controller can be set up by pressing the buttons
// you want for each one; that's saved per controller type.
// Buttons that already read "pressed" when a controller first shows
// up (some Bluetooth pads report stuck triggers) are ignored until
// they're actually released.
// =========================================================

const Input = (function () {
  const keys = {}, keyPrev = {};
  const tapped = new Set();   // keys pressed since the last poll (so a very quick tap is never missed)
  addEventListener('keydown', e => { keys[e.code] = true; if (!e.repeat) tapped.add(e.code); if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault(); wake(); });
  addEventListener('keyup', e => { keys[e.code] = false; });
  const wakeHooks = []; function wake() { wakeHooks.forEach(f => f()); }

  // ---- tilt: lean by turning the tablet/phone like a steering wheel ----
  // Uses the direction of gravity across the screen, so it works however the device is held
  // (flat-ish or upright, either landscape way). It's measured from a "centre" angle that's
  // set when a ride starts, so whatever angle you hold it at is "no lean".
  const tilt = Object.assign({ on: false, sens: 25, invert: false, mode: 'pitch' }, Store.get('tilt', {}));
  if (!Store.get('tilt', {}).mode) tilt.mode = 'pitch';   // front/back is the default now
  let tiltRaw = null, tiltZero = null, tiltVal = 0, tiltOK = false, tiltStrength = 0, wheelA = null, pitchA = null;
  function screenAngle() { const o = window.screen && window.screen.orientation; return o && typeof o.angle === 'number' ? o.angle : (window.orientation || 0); }
  addEventListener('devicemotion', e => {
    const g = e.accelerationIncludingGravity; if (!g || g.x == null) return;
    const a = screenAngle() * Math.PI / 180, ca = Math.cos(a), sa = Math.sin(a);
    const sx = g.x * ca - g.y * sa, sy = g.x * sa + g.y * ca, sz = g.z || 0;   // gravity in screen directions (z = out of the screen)
    // steering wheel: gravity's direction across the screen.  front/back: how far the top edge tips toward / away from you
    wheelA = Math.hypot(sx, sy) > 2.5 ? Math.atan2(sy, sx) : null;
    pitchA = Math.hypot(sy, sz) > 2.5 ? Math.atan2(sz, sy) : null;
    const v = tilt.mode === 'wheel' ? wheelA : pitchA;
    tiltStrength = tilt.mode === 'wheel' ? Math.hypot(sx, sy) : Math.hypot(sy, sz);
    if (v == null) return;
    tiltRaw = v; tiltOK = true;
    if (tiltZero == null) tiltZero = tiltRaw;
  });
  function tiltLean() {
    if (!tilt.on || tiltRaw == null || tiltZero == null) return 0;
    let d = tiltRaw - tiltZero; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI;
    let deg = d * 180 / Math.PI * (tilt.invert ? -1 : 1);
    const dead = 2.5; deg = Math.abs(deg) < dead ? 0 : deg - Math.sign(deg) * dead;
    const target = clamp(deg / (tilt.sens - dead), -1, 1);
    tiltVal += (target - tiltVal) * 0.35;   // a little smoothing
    return tiltVal;
  }
  function tiltCenter() { tiltZero = tiltRaw; tiltVal = 0; }
  // iPhone / iPad need permission, asked from a tap
  async function tiltEnable() {
    try {
      if (typeof DeviceMotionEvent !== 'undefined' && typeof DeviceMotionEvent.requestPermission === 'function') {
        const r = await DeviceMotionEvent.requestPermission(); if (r !== 'granted') return 'denied';
      }
    } catch (e) { return 'denied'; }
    tilt.on = true; Store.set('tilt', tilt); tiltZero = null;
    return 'ok';
  }
  function tiltSet(k, v) { tilt[k] = v; Store.set('tilt', tilt); if (k === 'mode') { tiltRaw = (v === 'wheel' ? wheelA : pitchA); tiltZero = tiltRaw; tiltVal = 0; } }

  // ---- touch (ride buttons are laid out by touchButtons) ----
  const touch = { gas: 0, brake: 0, back: 0, fwd: 0, cp: 0, pause: 0 }, touchPrev = {};
  let touchList = [];
  const isTouch = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
  let usedTouch = false;
  function touchButtons() { return touchButtonsRaw().map(b => Object.assign(b, { x: b.x + (b.x < W / 2 - 60 ? SAFE.l : (b.x > W / 2 + 60 ? -SAFE.r : 0)), y: b.y - SAFE.b * (b.id === 'pause' ? 0 : 1) + (b.id === 'pause' ? SAFE.t : 0) })); }
  function touchButtonsRaw() {
    const s = Math.min(92, Math.max(64, H * 0.17)), pad = 14, y = H - s - pad;
    if (tilt.on) {   // tilt steers, so the thumbs only need big GAS and BRAKE
      const bw = Math.min(170, W * 0.2), bh = Math.min(150, H * 0.3), by = H - bh - pad;
      return [
        { id: 'brake', x: pad, y: by, w: bw, h: bh, label: '■', sub: 'BRAKE' },
        { id: 'gas', x: W - pad - bw, y: by, w: bw, h: bh, label: '▶', sub: 'GAS' },
        { id: 'cp', x: W / 2 - 46, y: H - 46, w: 92, h: 34, label: '⟲ CHECKPOINT', sub: '' },
        { id: 'pause', x: W - 58, y: 112, w: 44, h: 36, label: 'II', sub: '' }
      ];
    }
    return [
      { id: 'back', x: pad, y, w: s, h: s, label: '↺', sub: 'LEAN BACK' },
      { id: 'fwd', x: pad * 2 + s, y, w: s, h: s, label: '↻', sub: 'LEAN FWD' },
      { id: 'brake', x: W - pad * 2 - s * 2.1, y, w: s, h: s, label: '■', sub: 'BRAKE' },
      { id: 'gas', x: W - pad - s * 1.1, y: y - 6, w: s * 1.1, h: s + 6, label: '▶', sub: 'GAS' },
      { id: 'cp', x: W / 2 - 46, y: H - 46, w: 92, h: 34, label: '⟲ CHECKPOINT', sub: '' },
      { id: 'pause', x: W - 58, y: 112, w: 44, h: 36, label: 'II', sub: '' }
    ];
  }
  function readTouches() {
    for (const k in touch) touch[k] = 0;
    const bs = touchButtons();
    for (const t of touchList) for (const b of bs) if (t.clientX > b.x - 10 && t.clientX < b.x + b.w + 10 && t.clientY > b.y - 10 && t.clientY < b.y + b.h + 10) touch[b.id] = 1;
  }
  const tl = e => { touchList = [...e.touches]; usedTouch = true; readTouches(); };
  const downs = {}; let lastTouch = 0;
  cv.addEventListener('touchstart', e => { e.preventDefault(); tl(e); wake(); lastTouch = Date.now(); for (const t of e.changedTouches) downs[t.identifier] = { x: t.clientX, y: t.clientY }; }, { passive: false });
  cv.addEventListener('touchmove', e => { e.preventDefault(); tl(e); }, { passive: false });
  cv.addEventListener('touchend', e => {
    e.preventDefault(); tl(e); lastTouch = Date.now();
    for (const t of e.changedTouches) { const d = downs[t.identifier]; delete downs[t.identifier]; if (d && Math.hypot(t.clientX - d.x, t.clientY - d.y) < 24) taps.push({ x: d.x, y: d.y }); }
  }, { passive: false });
  cv.addEventListener('touchcancel', e => { tl(e); });
  // mouse clicks work as taps (menus on a computer)
  const taps = [];
  cv.addEventListener('mousedown', e => { if (Date.now() - lastTouch < 1000) return; taps.push({ x: e.clientX, y: e.clientY }); wake(); });

  // ---- controllers ----
  const DEFAULT_MAP = {
    gas: [{ t: 'b', i: 7 }, { t: 'b', i: 0 }],
    brake: [{ t: 'b', i: 6 }, { t: 'b', i: 1 }],
    fwd: [{ t: 'a', i: 0, s: 1 }, { t: 'a', i: 1, s: -1 }, { t: 'b', i: 15 }, { t: 'b', i: 12 }],
    back: [{ t: 'a', i: 0, s: -1 }, { t: 'a', i: 1, s: 1 }, { t: 'b', i: 14 }, { t: 'b', i: 13 }],
    cp: [{ t: 'b', i: 2 }, { t: 'b', i: 3 }, { t: 'b', i: 4 }, { t: 'b', i: 5 }],
    pause: [{ t: 'b', i: 9 }]
  };
  let maps = Store.get('padmaps', {});   // controller name -> map
  // ---- stick drift ----
  // Every stick is read relative to where it RESTS (not the true centre), then a dead zone is cut out
  // around that. The rest point comes from: a calibration you saved, what the stick read when the
  // controller connected, and it keeps learning while you're not touching anything.
  let cals = Store.get('padcal', {});                 // controller name -> { rest: [], noise: [] }
  let DZ = Store.get('stickDZ', 0.25);                // dead zone (0..1 of the throw)
  let stickLean = Store.get('stickLean', true);       // sticks lean (off = d-pad / buttons only)
  const padState = {};   // per gamepad index: rest values, stuck buttons, previous presses
  function ps(gp) {
    let s = padState[gp.index];
    if (!s || s.id !== gp.id) {
      const c = cals[gp.id];
      s = padState[gp.index] = { id: gp.id, stuck: new Set(), prev: {},
        restA: c ? c.rest.slice() : gp.axes.slice(),   // wherever every axis sits when we first see it is its rest (pedals rest at the END of their travel)
        noise: c ? c.noise.slice() : gp.axes.map(() => 0), hist: gp.axes.map(() => []), still: 0 };
      gp.buttons.forEach((b, i) => { if (b.pressed || b.value > 0.5) s.stuck.add(i); });
    }
    // a stuck button that's released starts working normally
    for (const i of [...s.stuck]) { const b = gp.buttons[i]; if (b && !b.pressed && b.value < 0.2) s.stuck.delete(i); }
    return s;
  }
  // keeps learning the rest point: when no button is pressed and the sticks sit still (not pushed to the edge)
  // for 2.5 seconds, wherever they sit is the new "centre"
  function learnRest(gp, s) {
    if (s.calib) return;
    const anyBtn = gp.buttons.some((b, i) => !s.stuck.has(i) && (b.pressed || b.value > 0.15));
    gp.axes.forEach((a, i) => { const h = s.hist[i] || (s.hist[i] = []); h.push(a); if (h.length > 150) h.shift(); });
    if (anyBtn) { s.hist.forEach(h => h.length = 0); return; }
    if (!s.hist.length || s.hist[0].length < 150) return;
    const ok = s.hist.every(h => { let lo = 1, hi = -1; for (const v of h) { lo = Math.min(lo, v); hi = Math.max(hi, v); } return hi - lo < 0.06; });
    if (!ok) return;
    s.hist.forEach((h, i) => { let m = 0, lo = 1, hi = -1; for (const v of h) { m += v; lo = Math.min(lo, v); hi = Math.max(hi, v); } s.restA[i] = m / h.length; s.noise[i] = Math.max(s.noise[i] * 0.8, (hi - lo) / 2 + 0.04); h.length = 0; });
  }
  addEventListener('gamepaddisconnected', e => { delete padState[e.gamepad.index]; });
  function btnVal(gp, s, i) { if (s.stuck.has(i)) return 0; const b = gp.buttons[i]; return b ? (b.value || (b.pressed ? 1 : 0)) : 0; }
  // a stick axis: -1..1 measured from its rest point, scaled so the full throw still reaches 1, with the dead zone removed
  function axisN(gp, s, i) {
    const r = s.restA[i] || 0, a = gp.axes[i] || 0; let d = a - r;
    d = d > 0 ? d / Math.max(0.2, 1 - r) : d / Math.max(0.2, 1 + r);
    const dz = Math.min(0.8, Math.max(DZ, (s.noise[i] || 0) * 1.5));
    const m = Math.abs(d); return m < dz ? 0 : Math.sign(d) * Math.min(1, (m - dz) / (1 - dz));
  }
  function axisVal(gp, s, i, sign) { return Math.max(0, axisN(gp, s, i) * sign); }
  function bindVal(gp, s, bd) {
    if (bd.t === 'b') return btnVal(gp, s, bd.i);
    return Math.min(1, axisVal(gp, s, bd.i, bd.s) / 0.8);
  }
  // CALIBRATE: hands off for a second; records where each stick rests and how much it wobbles
  function calibrate(gp) { const s = ps(gp); s.calib = { n: 0, sum: gp.axes.map(() => 0), lo: gp.axes.map(() => 1), hi: gp.axes.map(() => -1) }; }
  function calibStep(gp) {
    const s = ps(gp), c = s.calib; if (!c) return 1;
    gp.axes.forEach((a, i) => { c.sum[i] += a; c.lo[i] = Math.min(c.lo[i], a); c.hi[i] = Math.max(c.hi[i], a); });
    if (++c.n < 75) return c.n / 75;
    s.restA = c.sum.map(v => v / c.n); s.noise = c.hi.map((h, i) => (h - c.lo[i]) / 2 + 0.04); s.calib = null;
    cals[gp.id] = { rest: s.restA.slice(), noise: s.noise.slice() }; Store.set('padcal', cals);
    return 1;
  }
  function stickInfo(gp) { const s = ps(gp); return { rest: s.restA.slice(0, 4), raw: gp.axes.slice(0, 4), out: [0, 1, 2, 3].map(i => axisN(gp, s, i)) }; }
  function mapFor(gp) { return maps[gp.id] || DEFAULT_MAP; }
  function act(gp, s, name) { let m = 0; for (const bd of mapFor(gp)[name] || []) if (bd.t === 'b' || sticksOK(gp)) m = Math.max(m, bindVal(gp, s, bd)); return m; }
  // real game controllers first (wheels, pedals and flight sticks report a non-standard layout)
  function pads() { return (navigator.getGamepads ? [...navigator.getGamepads()] : []).filter(g => g && g.connected !== false).sort((a, b) => (b.mapping === 'standard') - (a.mapping === 'standard')); }
  const sticksOK = gp => gp.mapping === 'standard' || !!maps[gp.id];   // only trust the sticks of a real gamepad, or a device you set up yourself

  // ---- capture (controller setup): returns the next fresh press on that pad ----
  function captureFrom(gp) {
    const s = ps(gp);
    if (!s.capBase) { s.capBase = { b: gp.buttons.map((b, i) => btnVal(gp, s, i) > 0.4), a: gp.axes.map((a, i) => axisN(gp, s, i)) }; return null; }
    for (let i = 0; i < gp.buttons.length; i++) { const v = btnVal(gp, s, i) > 0.5; if (v && !s.capBase.b[i]) return { t: 'b', i }; if (!v) s.capBase.b[i] = false; }
    for (let i = 0; i < gp.axes.length; i++) { const d = axisN(gp, s, i); if (Math.abs(d) > 0.6 && Math.abs(s.capBase.a[i] || 0) < 0.3) return { t: 'a', i, s: Math.sign(d) }; }
    return null;
  }
  function resetCapture(gp) { const s = ps(gp); s.capBase = null; }
  function anyHeld(gp) { const s = ps(gp); return gp.buttons.some((b, i) => btnVal(gp, s, i) > 0.4) || gp.axes.some((a, i) => Math.abs(axisN(gp, s, i)) > 0.4); }
  function saveMap(id, m) { maps[id] = m; Store.set('padmaps', maps); }
  function clearMap(id) { delete maps[id]; Store.set('padmaps', maps); }

  // ---- one poll per frame ----
  // ---- COUCH: every device on its own instead of all mixed together ----
  let fresh = new Set();
  const SETS = [['keys1', 'KeyW', 'KeyS', 'KeyA', 'KeyD', 'KeyQ'], ['keys2', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Slash'], ['keys3', 'KeyI', 'KeyK', 'KeyJ', 'KeyL', 'KeyU']];
  function players() {
    const h = c => !!keys[c] || fresh.has(c), out = SETS.map(([key, g, b, l, r, c]) => ({ key, kind: key, gas: h(g) ? 1 : 0, brake: h(b) ? 1 : 0, lean: (h(r) ? 1 : 0) - (h(l) ? 1 : 0), l: h(l), r: h(r), u: false, d: false, cp: h(c), pause: false }));
    for (const gp of pads()) {
      if (!sticksOK(gp)) continue;   // wheels, pedals and shifters don't get a seat
      const s = ps(gp), b = i => btnVal(gp, s, i) > 0.5, ax = axisN(gp, s, 0), ay = axisN(gp, s, 1);
      out.push({ key: 'pad' + gp.index, kind: 'pad', gas: Math.min(1, act(gp, s, 'gas')), brake: Math.min(1, act(gp, s, 'brake')), lean: clamp(act(gp, s, 'fwd') - act(gp, s, 'back'), -1, 1), l: ax < -0.6 || b(14), r: ax > 0.6 || b(15), u: ay < -0.6 || b(12), d: ay > 0.6 || b(13), cp: act(gp, s, 'cp') > 0.5, pause: act(gp, s, 'pause') > 0.5 });
    }
    out.push({ key: 'touch', kind: 'touch', gas: touch.gas, brake: touch.brake, lean: clamp(touch.fwd - touch.back + tiltLean(), -1, 1), l: false, r: false, u: false, d: false, cp: !!touch.cp, pause: !!touch.pause });
    return out;
  }
  let navHold = {}, lastPadName = '';
  function poll() {
    const k = c => !!keys[c] || tapped.has(c);
    const ride = {
      gas: k('ArrowUp') || k('KeyW') ? 1 : 0, brake: k('ArrowDown') || k('KeyS') ? 1 : 0,
      lean: ((k('ArrowRight') || k('KeyD')) ? 1 : 0) - ((k('ArrowLeft') || k('KeyA')) ? 1 : 0), cp: false, pause: false
    };
    const nav = { up: k('ArrowUp') || k('KeyW'), down: k('ArrowDown') || k('KeyS'), left: k('ArrowLeft') || k('KeyA'), right: k('ArrowRight') || k('KeyD'),
      ok: k('Enter') || k('Space'), back: k('Escape') || k('Backspace'), pause: k('Escape') || k('KeyP'), cp: k('KeyR') };
    ride.gas = Math.max(ride.gas, touch.gas); ride.brake = Math.max(ride.brake, touch.brake); ride.lean += touch.fwd - touch.back;
    ride.lean += tiltLean();
    nav.cp = nav.cp || !!touch.cp; nav.pause = nav.pause || !!touch.pause;
    for (const gp of pads()) {
      const s = ps(gp), b = i => btnVal(gp, s, i) > 0.5;
      learnRest(gp, s);
      ride.gas = Math.max(ride.gas, act(gp, s, 'gas')); ride.brake = Math.max(ride.brake, act(gp, s, 'brake'));
      const onlyBtn = bd => bd.t === 'b' || (stickLean && sticksOK(gp));
      const lean = name => { let m = 0; for (const bd of mapFor(gp)[name] || []) if (onlyBtn(bd)) m = Math.max(m, bindVal(gp, s, bd)); return m; };
      ride.lean += lean('fwd') - lean('back');
      if (act(gp, s, 'cp') > 0.5) nav.cp = true;
      if (act(gp, s, 'pause') > 0.5) nav.pause = true;
      // menus: any stick / d-pad moves, A or GAS = ok, B or BRAKE = back, START = ok too
      const ax = sticksOK(gp) ? axisN(gp, s, 0) : 0, ay = sticksOK(gp) ? axisN(gp, s, 1) : 0;
      if (ay < -0.6 || b(12)) nav.up = true; if (ay > 0.6 || b(13)) nav.down = true;
      if (ax < -0.6 || b(14)) nav.left = true; if (ax > 0.6 || b(15)) nav.right = true;
      if (b(0) || b(9) || act(gp, s, 'gas') > 0.6) nav.ok = true;
      if (b(1) || act(gp, s, 'brake') > 0.6) nav.back = true;
      lastPadName = gp.id;
    }
    ride.lean = clamp(ride.lean, -1, 1); ride.gas = Math.min(1, ride.gas); ride.brake = Math.min(1, ride.brake);
    // edges: a press counts once; holding a direction repeats slowly in menus
    const edge = {};
    for (const n of ['up', 'down', 'left', 'right', 'ok', 'back', 'pause', 'cp']) {
      if (nav[n]) { navHold[n] = (navHold[n] || 0) + 1; edge[n] = navHold[n] === 1 || (['up', 'down', 'left', 'right'].includes(n) && navHold[n] > 22 && navHold[n] % 7 === 0); }
      else { navHold[n] = 0; edge[n] = false; }
    }
    ride.cp = edge.cp; ride.pause = edge.pause;
    const t = taps.splice(0); fresh = new Set(tapped); tapped.clear();
    return { ride, nav: edge, held: nav, taps: t };
  }

  return {
    poll, players, pressed: c => fresh.has(c), pads, captureFrom, calibrate, calibStep, stickInfo,
    get deadZone() { return DZ; }, setDeadZone(v) { DZ = clamp(v, 0.1, 0.6); Store.set('stickDZ', DZ); },
    get stickLean() { return stickLean; }, setStickLean(v) { stickLean = v; Store.set('stickLean', v); }, resetCapture, anyHeld, saveMap, clearMap, touchButtons, wakeHooks,
    tilt, tiltEnable, tiltSet, tiltCenter, tiltLean, get tiltOK() { return tiltOK; }, get tiltStrength() { return tiltStrength; },
    get touch() { return touch; }, get isTouch() { return isTouch; }, get usedTouch() { return usedTouch; },
    hasCustom: id => !!maps[id], get padName() { return lastPadName; },
    describe(bd) { return !bd ? '—' : bd.t === 'b' ? 'button ' + bd.i : 'stick ' + bd.i + (bd.s > 0 ? '+' : '−'); }
  };
})();

// =========================================================
// HAPTICS.JS - vibration on phones and rumble on controllers.
//   Android phones: navigator.vibrate (on/off only, so strength = pulse length)
//   iPhone / iPad:  no vibrate API in any browser; Safari 17.4+ gives a short haptic
//                   "tick" when a switch-style checkbox is toggled, so taps only
//   Controllers:    dual-rumble (two motors, with strength) where the browser allows it
//                   (Chrome on Android / computers, Safari on Mac; not on iPhone/iPad)
// The game calls Haptics.hit(kind, power) for one-off bumps and
// Haptics.hold(level) every frame for continuous buzz (locked brakes, jetpack...).
// =========================================================
const Haptics = (function () {
  const cfg = Object.assign({ on: true, strength: 2 }, Store.get('haptics', {}));
  const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const canVibrate = !isIOS && typeof navigator.vibrate === 'function';
  // the iOS switch trick
  let iosLabel = null;
  if (isIOS) {
    try {
      const inp = document.createElement('input'); inp.type = 'checkbox'; inp.setAttribute('switch', ''); inp.id = 'hapticSwitch';
      iosLabel = document.createElement('label'); iosLabel.htmlFor = 'hapticSwitch';
      const box = document.createElement('div'); box.style.cssText = 'position:fixed;left:-100px;top:-100px;width:1px;height:1px;overflow:hidden;opacity:0;pointer-events:none';
      box.appendChild(inp); box.appendChild(iosLabel); document.body.appendChild(box);
    } catch (e) { iosLabel = null; }
  }
  const mul = () => [0, 0.55, 1, 1.5][cfg.strength] || 1;
  let lastIOS = 0, lastPhone = 0, lastPad = 0, holdT = 0;

  function padsWithRumble() { return Input.pads().filter(g => g.vibrationActuator && typeof g.vibrationActuator.playEffect === 'function'); }
  function rumble(strong, weak, ms) {
    for (const g of padsWithRumble()) { try { g.vibrationActuator.playEffect('dual-rumble', { startDelay: 0, duration: ms, strongMagnitude: clamp(strong * mul(), 0, 1), weakMagnitude: clamp(weak * mul(), 0, 1) }).catch(() => {}); } catch (e) {} }
  }
  function phone(ms) {
    const now = performance.now();
    if (canVibrate) { if (now - lastPhone < 30) return; lastPhone = now; try { navigator.vibrate(Math.round(ms * mul())); } catch (e) {} }
    else if (iosLabel) { if (now - lastIOS < 70) return; lastIOS = now; try { iosLabel.click(); } catch (e) {} }
  }
  // one-off effects
  const KINDS = {
    crash: () => { phone(260); rumble(1, 1, 380); if (isIOS) setTimeout(() => phone(1), 90); },
    land: p => { phone(25 + 70 * p); rumble(0.3 + 0.7 * p, 0.2 + 0.4 * p, 90 + 120 * p); },
    bottom: () => { phone(60); rumble(0.9, 0.3, 140); },
    tap: () => { phone(15); rumble(0, 0.45, 60); },
    big: () => { phone(40); rumble(0.4, 0.8, 160); if (isIOS) setTimeout(() => phone(1), 100); }
  };
  function hit(kind, p = 1) { if (!cfg.on || !KINDS[kind]) return; KINDS[kind](clamp(p, 0, 1)); }
  // continuous buzz: call every frame with 0..1 (0 = nothing)
  function hold(level, kind) {
    if (!cfg.on || level <= 0.02) { holdT = 0; return; }
    holdT++;
    const now = performance.now();
    if (now - lastPad > 90) { lastPad = now; rumble(kind === 'brake' ? level * 0.8 : level * 0.3, kind === 'brake' ? level * 0.3 : level * 0.7, 120); }
    // phones: pulse faster when it's stronger (on/off motors can't do "half")
    const every = Math.round(12 - 8 * level);
    if (holdT % every === 1 && !isIOS) phone(8 + 14 * level);
  }
  function stopAll() { if (canVibrate) try { navigator.vibrate(0); } catch (e) {} for (const g of padsWithRumble()) try { g.vibrationActuator.reset && g.vibrationActuator.reset(); } catch (e) {} }
  function set(k, v) { cfg[k] = v; Store.set('haptics', cfg); if (!cfg.on) stopAll(); }
  function status() {
    const p = canVibrate ? 'phone: vibrates' : isIOS ? 'iPhone/iPad: light taps only' : 'this device: no vibration';
    const pads = Input.pads(), r = padsWithRumble();
    const c = !pads.length ? 'no controller connected' : r.length ? `controller rumble: yes (${r.length})` : 'controller rumble: not available here';
    return p + ' · ' + c;
  }
  function test() { KINDS.tap(); setTimeout(() => KINDS.land(0.6), 350); setTimeout(() => KINDS.crash(), 850); }   // plays even if switched off, so you can feel it
  return { hit, hold, stopAll, set, status, test, cfg, isIOS, canVibrate };
})();

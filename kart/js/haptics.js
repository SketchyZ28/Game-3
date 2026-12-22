// =========================================================
// HAPTICS.JS - rumble on controllers, vibration on phones (same approach as Throttle Bots).
// Controllers get a continuous "steering feel": the weak motor follows the
// self-aligning torque at the kingpins (how hard the wheels want to pull back),
// the strong motor follows tyre scrub, kerbs and hits.
// =========================================================
const Haptics = (function () {
  const cfg = Object.assign({ on: true, strength: 2, feel: true }, Store.get('haptics', {}));
  const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const canVibrate = !isIOS && typeof navigator.vibrate === 'function';
  const mul = () => [0, 0.55, 1, 1.5][cfg.strength] || 1;
  let lastPad = 0, lastPhone = 0;
  const padsWithRumble = () => Input.pads().filter(g => g.vibrationActuator && typeof g.vibrationActuator.playEffect === 'function' && !Input.isWheel(g));
  function rumble(strong, weak, ms) {
    for (const g of padsWithRumble()) { try { g.vibrationActuator.playEffect('dual-rumble', { startDelay: 0, duration: ms, strongMagnitude: clamp(strong * mul(), 0, 1), weakMagnitude: clamp(weak * mul(), 0, 1) }).catch(() => {}); } catch (e) {} }
  }
  function phone(ms) { if (!canVibrate) return; const now = performance.now(); if (now - lastPhone < 40) return; lastPhone = now; try { navigator.vibrate(Math.round(ms * mul())); } catch (e) {} }
  function hit(kind, p = 1) {
    if (!cfg.on) return; p = clamp(p, 0, 1);
    if (kind === 'wall') { rumble(0.5 + 0.5 * p, 0.6, 120 + 160 * p); phone(30 + 80 * p); }
    else if (kind === 'boost') { rumble(0.2, 0.9, 260); phone(35); }
    else if (kind === 'land') { rumble(0.4 + 0.6 * p, 0.3, 100 + 100 * p); phone(20 + 50 * p); }
    else if (kind === 'shift') { rumble(0.25, 0, 50); }
  }
  // every frame: feel 0..1 (aligning torque), scrub 0..1 (tyres sliding), kerb 0..1
  function feel(align, scrub, kerb, device) {
    if (!cfg.on || !cfg.feel) return;
    const now = performance.now();
    if (device === 'pad' && now - lastPad > 70) {
      lastPad = now;
      const s = clamp(scrub * 0.45 + kerb * 0.6, 0, 1), w = clamp(align * 0.55 + scrub * 0.25, 0, 1);
      if (s > 0.03 || w > 0.03) rumble(s, w, 110);
    }
    if (device === 'touch' && kerb > 0.3) phone(12);
  }
  function set(k, v) { cfg[k] = v; Store.set('haptics', cfg); }
  return { hit, feel, set, cfg, canVibrate, isIOS };
})();

// =========================================================
// FFB.JS - real force feedback for sim wheels (BETA).
// Browsers have no general force-feedback API for wheels, so this talks to
// the wheel directly with WebHID (Chrome / Edge on a computer, after you
// click "Connect wheel" and pick it). Supported: Logitech wheels that use the
// classic Logitech protocol (G25, G27, G29, Driving Force GT / Pro).
// Others (G920/G923 Xbox, Thrustmaster, Fanatec, Moza...) use different
// protocols and won't move yet; the game still reads them as normal wheels.
//
// The force sent is the real steering-column torque from the physics:
// the kingpin torque (tyre forces + pneumatic trail + jacking load) divided by
// the steering ratio, plus a little kerb texture and wall jolts.
// =========================================================
const FFB = (function () {
  const cfg = Object.assign({ gain: 0.7, invert: false }, Store.get('ffb', {}));
  // No power steering: steady cornering is about 25-50 N·m at the column (tested), far more than any wheel base makes.
  // This much column torque = full force, so the feel scales down instead of sitting pinned at maximum.
  const FULL_NM = 55;
  const LOGI = 0x046d, PIDS = [0xc24f, 0xc29b, 0xc299, 0xc29a, 0xc298, 0xc294, 0xc262];
  let dev = null, lastByte = -1, lastSend = 0, status = 'not connected';
  const supported = typeof navigator !== 'undefined' && 'hid' in navigator;
  async function send(bytes) { if (!dev) return; try { await dev.sendReport(0, new Uint8Array(bytes)); } catch (e) { status = 'send failed: ' + e.message; } }
  async function connect() {
    if (!supported) { status = 'this browser has no WebHID (use Chrome or Edge on a computer)'; return false; }
    try {
      const list = await navigator.hid.requestDevice({ filters: PIDS.map(p => ({ vendorId: LOGI, productId: p })) });
      if (!list.length) { status = 'no wheel picked'; return false; }
      dev = list[0]; if (!dev.opened) await dev.open();
      await send([0xf5, 0, 0, 0, 0, 0, 0]);                 // autocentre spring off: the game makes the centring force
      await send([0x11, 0x08, 0x80, 0x80, 0, 0, 0]);        // constant force slot, zero
      status = 'connected: ' + dev.productName; return true;
    } catch (e) { status = 'could not connect: ' + e.message; dev = null; return false; }
  }
  // read-only: save the HID description of a Moza base (nothing is sent to the wheel)
  async function saveInfo() {
    if (!supported) return 'Needs Chrome or Edge on a computer';
    try {
      const list = await navigator.hid.requestDevice({ filters: [{ vendorId: 0x346e }] });
      if (!list.length) return 'No Moza picked';
      const info = list.map(x => ({ name: x.productName, vid: x.vendorId, pid: x.productId, collections: x.collections }));
      const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(info, null, 1)], { type: 'application/json' }));
      a.download = 'moza-r9.json'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
      return 'Saved moza-r9.json to Downloads';
    } catch (e) { return 'Could not read it: ' + e.message; }
  }
  // torqueNm: steering-column torque (+ = pulling to the left)
  function update(torqueNm, extra) {
    if (!dev) return;
    const now = performance.now(); if (now - lastSend < 8) return; lastSend = now;
    let f = clamp((torqueNm / FULL_NM) * cfg.gain + (extra || 0), -1, 1);
    if (cfg.invert) f = -f;
    const b = clamp(Math.round(0x80 - f * 127), 0, 255);
    if (b === lastByte) return; lastByte = b;
    send([0x11, 0x08, b, 0x80, 0, 0, 0]);
  }
  async function stop() { if (dev) await send([0x13, 0, 0, 0, 0, 0, 0]); }
  function set(k, v) { cfg[k] = v; Store.set('ffb', cfg); }
  return { connect, saveInfo, update, stop, set, cfg, supported, get status() { return status; }, get on() { return !!dev; } };
})();

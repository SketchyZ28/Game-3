// =========================================================
// FFB.JS - real force feedback for sim wheels (BETA).
// Browsers have no force-feedback API for wheels, so this talks to the wheel
// directly with WebHID (Chrome / Edge on a computer, after you click
// "Connect wheel" and pick it). Two kinds of wheel:
//   Logitech classic protocol: G25, G27, G29, Driving Force GT / Pro
//   USB PID standard ("DirectInput" wheels): Moza R9 (others from Moza should match)
//
// The force sent is the real steering-column torque from the physics:
// the kingpin torque (tyre forces + trail + jacking load) divided by the
// steering ratio, plus kerb texture and a little damping.
//
// Safety: PID wheels stay force-free until the direction test has been answered,
// forces are capped (Max force), ramp in, change at a limited rate, and drop to
// zero in menus, when the tab is hidden, or if the game stops sending updates.
// =========================================================
const FFB = (function () {
  const cfg = Object.assign({ gain: 0.7, invert: false, limit: 0.3, damp: 0.5, pidInvert: false, pidOk: false }, Store.get('ffb', {}));
  // No power steering: steady cornering is about 25-60 N·m at the column, far more than any wheel base makes.
  // This much column torque = full force, so the feel scales down instead of sitting pinned at maximum.
  const FULL_NM = 55, DAMP = 0.008;
  const LOGI = 0x046d, PIDS = [0xc24f, 0xc29b, 0xc299, 0xc29a, 0xc298, 0xc294, 0xc262], MOZA = 0x346e;
  let wheel = null, status = 'not connected';
  const supported = typeof navigator !== 'undefined' && 'hid' in navigator;
  const wait = ms => new Promise(r => setTimeout(r, ms));

  // ---------------- Logitech classic ----------------
  async function logitech(dev) {
    let lastByte = -1;
    const send = b => dev.sendReport(0, new Uint8Array(b));
    await send([0xf5, 0, 0, 0, 0, 0, 0]);                 // autocentre spring off: the game makes the centring force
    await send([0x11, 0x08, 0x80, 0x80, 0, 0, 0]);        // constant force slot, zero
    return { kind: 'logitech', dev,
      force: async f => { const b = clamp(Math.round(0x80 - f * 127), 0, 255); if (b === lastByte) return; lastByte = b; await send([0x11, 0x08, b, 0x80, 0, 0, 0]); },
      close: () => send([0x13, 0, 0, 0, 0, 0, 0]) };
  }

  // ---------------- USB PID (physical interface device) ----------------
  // Reports are packed from the wheel's own description, so nothing here is a hard-coded byte offset.
  const U = { block: 0xf0022, type: 0xf0025, constant: 0xf0026, duration: 0xf0050, gain: 0xf0052, dirOn: 0xf0056, dirX: 0xa0001, magnitude: 0xf0070,
    start: 0xf0079, stop: 0xf007b, loops: 0xf007c, devGain: 0xf007e, actOn: 0xf0097, stopAll: 0xf0099, reset: 0xf009a };
  function layout(rep) {
    const f = {}; let bit = 0;
    for (const it of rep.items) {
      for (let n = 0; n < it.reportCount; n++) {
        if (it.isArray && it.usages && it.usages.length) {        // a list to choose from: value = position in the list
          const rev = it.logicalMinimum > it.logicalMaximum;       // Windows hands these lists over back to front
          it.usages.forEach((u, i) => { if (!f[u]) f[u] = { bit, size: it.reportSize, pick: rev ? it.usages.length - i : it.logicalMinimum + i }; });
        } else if (it.usages) { const u = it.usages[Math.min(n, it.usages.length - 1)]; if (u && !f[u]) f[u] = { bit, size: it.reportSize }; }
        bit += it.reportSize;
      }
    }
    return { id: rep.reportId, bytes: Math.ceil(bit / 8), f };
  }
  function pack(l, vals) {
    const out = new Uint8Array(l.bytes);
    for (const [u, v] of vals) { const f = l.f[u]; if (!f) continue; let x = v === undefined ? f.pick : v; if (x < 0) x += 2 ** f.size;
      for (let i = 0; i < f.size; i++) if (Math.floor(x / 2 ** i) % 2) out[(f.bit + i) >> 3] |= 1 << ((f.bit + i) & 7); }
    return out;
  }
  async function pid(dev) {
    const col = dev.collections.find(c => c.outputReports.some(r => r.items.some(i => (i.usages || []).includes(U.magnitude)))) || dev.collections[0];
    const outs = col.outputReports.map(layout), feats = col.featureReports.map(layout);
    const need = (list, ...us) => { const l = list.find(x => us.every(u => x.f[u])); if (!l) throw new Error('this wheel is missing a force feedback command'); return l; };
    const R = { effect: need(outs, U.block, U.duration, U.constant), mag: outs.filter(l => l.f[U.block] && l.f[U.magnitude]).sort((a, b) => Object.keys(a.f).length - Object.keys(b.f).length)[0],
      op: need(outs, U.start, U.stop), ctl: need(outs, U.actOn, U.stopAll), gain: need(outs, U.devGain), create: need(feats, U.constant), load: need(feats, U.block) };
    if (!R.mag) throw new Error('this wheel has no constant force');
    const send = (l, vals) => dev.sendReport(l.id, pack(l, vals));
    // same start-up order as the Linux driver that supports these bases
    // Ask for a slot for one constant force, then read back which slot (1-10) we were given. The reply may or may not
    // start with its own report number (and on Windows can lose its last byte), so go by the first byte, not the length.
    let block = 0, reply = 'none', note = '';
    const maxBlock = 40;
    const ask = async pause => {
      await dev.sendFeatureReport(R.create.id, pack(R.create, [[U.constant]]));
      for (let i = 0; i < 12 && !block; i++) {
        await wait(pause);
        let b; try { const d = await dev.receiveFeatureReport(R.load.id); b = new Uint8Array(d.buffer, d.byteOffset, d.byteLength); } catch (e) { reply = e.message; continue; }
        reply = Array.from(b.slice(0, 5)).map(x => x.toString(16).padStart(2, '0')).join(' ') + ' (' + b.length + ')';
        const v = b[0] === R.load.id ? b[1] : b[0];
        if (v >= 1 && v <= maxBlock) block = v;
      }
    };
    await send(R.ctl, [[U.reset, 1]]); await wait(100);
    await send(R.ctl, [[U.stopAll, 1]]); await wait(20);
    await send(R.ctl, [[U.actOn, 1]]); await wait(20);
    await ask(15);
    if (!block) { await send(R.ctl, [[U.actOn, 1]]); await wait(300); await ask(40); }      // some bases need a moment after the reset
    // No answer we can read: these bases number their slots from 1 and we just cleared them, so use slot 1. Harmless if
    // wrong (nothing moves), and the nudge test shows whether it worked.
    if (!block) { block = 1; note = ' [slot reply: ' + reply + ']'; }
    const mag = v => send(R.mag, [[U.block, block], [U.magnitude, v]]);
    await mag(0);
    await send(R.effect, [[U.block, block], [U.constant], [U.duration, 0xffff], [U.gain, 255], [U.dirOn, 1], [U.dirX, 9000]]);   // endless, along the wheel's axis
    await mag(0);
    await send(R.gain, [[U.devGain, 255]]);
    await send(R.op, [[U.block, block], [U.start], [U.loops, 1]]);
    let last = 0;
    return { kind: 'pid', dev, note,
      force: async f => { const v = clamp(Math.round(f * 32767), -32767, 32767); if (v === last) return; last = v; await mag(v); },
      close: async () => { await mag(0); await send(R.op, [[U.block, block], [U.stop]]); await send(R.ctl, [[U.stopAll, 1]]); } };
  }

  async function connect() {
    if (!supported) { status = 'this browser has no WebHID (use Chrome or Edge on a computer)'; return false; }
    let dev = null;
    try {
      if (wheel) await disconnect();
      const list = await navigator.hid.requestDevice({ filters: [{ vendorId: MOZA }].concat(PIDS.map(p => ({ vendorId: LOGI, productId: p }))) });
      if (!list.length) { status = 'no wheel picked'; return false; }
      dev = list[0]; if (!dev.opened) await dev.open();
      out = 0; ramp = 0; wheel = dev.vendorId === LOGI ? await logitech(dev) : await pid(dev);
      status = 'connected: ' + dev.productName + (wheel.note || ''); return true;
    } catch (e) { status = 'could not connect: ' + e.message; wheel = null; try { if (dev && dev.opened) await dev.close(); } catch (e2) {} return false; }
  }
  async function disconnect() { const w = wheel; wheel = null; out = 0; status = 'not connected'; if (w) { try { await w.close(); } catch (e) {} try { await w.dev.close(); } catch (e) {} } }
  if (supported && navigator.hid.addEventListener) navigator.hid.addEventListener('disconnect', e => { if (wheel && e.device === wheel.dev) { wheel = null; status = 'wheel unplugged'; } });

  // ---------------- output: one write at a time, always the newest value ----------------
  let out = 0, ramp = 0, lastT = 0, lastUp = 0, busy = false, queued = null, testing = false, prevDeg = null, rate = 0;
  function write(f) {
    if (!wheel) return; if (busy) { queued = f; return; }
    busy = true; const w = wheel;
    w.force(f).catch(e => { status = 'send failed: ' + e.message; }).then(() => { busy = false; if (queued !== null) { const q = queued; queued = null; write(q); } });
  }
  const isPid = () => !!wheel && wheel.kind === 'pid';
  const ready = () => !!wheel && (!isPid() || cfg.pidOk);

  // torqueNm: steering-column torque (+ = pulling to the left). wheelDeg: the wheel's angle (+ = left). slide: 0 grip .. 1 drifting. speed: m/s
  function update(torqueNm, extra, wheelDeg, slide, speed) {
    if (!wheel) return; if (testing) { testing = false; return; }                // driving cancels a test nudge
    const now = performance.now(); if (now - lastT < 6) return;
    const dt = Math.min(0.05, (now - lastT) / 1000); lastT = lastUp = now;
    if (!ready()) return;
    ramp = Math.min(1, ramp + dt / 1.5);                                    // ease in after a menu or a fresh connect
    if (wheelDeg != null) { if (prevDeg != null) rate += (clamp((wheelDeg - prevDeg) / dt, -3000, 3000) - rate) * Math.min(1, dt * 60); prevDeg = wheelDeg; }
    let f = 0;
    if (isFinite(torqueNm)) {
      f = (torqueNm / FULL_NM) * cfg.gain;
    }
    // direct drive has no friction of its own: damping stops it weaving hands-off at speed. In a real slide it eases
    // off so the wheel can spin itself into the counter-steer, and at low speed it would only hide the feel.
    if (isPid()) f = clamp(f, -1, 1) - rate * cfg.damp * DAMP * clamp((speed == null ? 27 : speed) / 27, 0.12, 1) * (1 - 0.6 * clamp(slide || 0, 0, 1)) + (extra || 0); else f += extra || 0;
    f = clamp(f, -1, 1) * ramp * (isPid() ? cfg.limit : 1);
    const step = (isPid() ? 12 : 40) * dt; out += clamp(f - out, -step, step);
    const inv = isPid() ? cfg.pidInvert : cfg.invert;
    write(inv ? -out : out);
  }
  // not driving (menus, replays, keyboard driving, hidden tab): no force
  function idle() { ramp = 0; prevDeg = null; rate = 0; if (!wheel || testing || out === 0) return; out = 0; write(0); }
  if (typeof document !== 'undefined' && document.addEventListener) {
    document.addEventListener('visibilitychange', () => { if (document.hidden) { testing = false; idle(); } });
    addEventListener('pagehide', () => { if (wheel) { out = 0; wheel.force(0).catch(() => {}); wheel.close().catch(() => {}); } });
    setInterval(() => { if (out !== 0 && !testing && performance.now() - lastUp > 250) idle(); }, 100);
  }

  // direction test: a gentle nudge that should turn the wheel LEFT
  let testLevel = 0.12;
  async function nudge() {
    if (!wheel || testing) return; testing = true;
    const s = isPid() ? (cfg.pidInvert ? -1 : 1) : (cfg.invert ? -1 : 1);
    const t0 = performance.now(); let t = 0;
    try { while (testing && (t = performance.now() - t0) < 350) { write(s * testLevel * Math.min(1, t / 200)); await wait(15); } } finally { write(0); out = 0; testing = false; }
  }
  function answer(a) {                          // 'left' | 'right' | 'none'
    if (a === 'none') { testLevel = Math.min(0.24, testLevel + 0.06); return; }
    if (a === 'right') { if (isPid()) cfg.pidInvert = !cfg.pidInvert; else cfg.invert = !cfg.invert; }
    if (isPid()) { if (!cfg.pidOk) { cfg.gain = 0.7; cfg.limit = 0.3; } cfg.pidOk = true; }      // first time force comes on: start gentle, whatever the sliders say
    ramp = 0; Store.set('ffb', cfg);
  }

  // read-only: save the HID description of a Moza base (nothing is sent to the wheel)
  async function saveInfo() {
    if (!supported) return 'Needs Chrome or Edge on a computer';
    try {
      const list = await navigator.hid.requestDevice({ filters: [{ vendorId: MOZA }] });
      if (!list.length) return 'No Moza picked';
      const info = list.map(x => ({ name: x.productName, vid: x.vendorId, pid: x.productId, collections: x.collections }));
      const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(info, null, 1)], { type: 'application/json' }));
      a.download = 'moza-r9.json'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
      return 'Saved moza-r9.json to Downloads';
    } catch (e) { return 'Could not read it: ' + e.message; }
  }
  function set(k, v) { cfg[k] = v; Store.set('ffb', cfg); }
  return { connect, disconnect, saveInfo, update, idle, nudge, answer, set, cfg, supported, get status() { return status; }, get on() { return !!wheel; }, get isPid() { return isPid(); }, get ready() { return ready(); }, get out() { return out; },
    get note() { return !wheel ? 'FFB off: not connected' : !ready() ? 'FFB off: direction test needed (Controls)' : 'FFB ' + Math.round(Math.abs(out) * 100) + '%'; } };
})();

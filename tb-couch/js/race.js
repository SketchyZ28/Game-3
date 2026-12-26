// =========================================================
// RACE.JS - RACE FRIENDS: everyone rides the same track at the same time, each on their own device, anywhere.
// Your own bike runs only on your device, so it never waits for the internet. 15 times a second each device
// says where its rider is, and the others draw them a moment (0.13 s) behind. Riders pass through each other.
// The host's device passes the messages around. Flow: RACE FRIENDS -> LOBBY -> 3 2 1 GO -> RESULTS -> rematch
// =========================================================
const Race = (() => {
  // A web address that hands out temporary relay passes (Cloudflare, once it is set up). Empty = straight links only.
  const PASS_URL = '';
  const MAX = 6, LAG = 130, L = 'BCDFGHJKLMNPRSTVWXZ', PRE = 'tbots-';
  const me = { id: Math.random().toString(36).slice(2, 12), name: Store.get('raceName', '') };
  let on = false, host = false, code = '', peer = null, con = null, slot = -1, list = [], msg = '', blocked = false, fixed = false, tries = 0, run = null;
  let riding = false, goAt = 0, went = 0, lastBeat = 0, heard = 0, sentF = 0, finW = 0, armed = 0, raceNo = 0, retry = 0, wait = 0;
  const now = () => performance.now();
  const clean = s => String(s || '').toUpperCase().replace(/[^A-Z0-9 ]/g, '').trim().slice(0, 10);
  const num = v => typeof v === 'number' && isFinite(v);
  const mine = () => ({ name: me.name || RIDERS[riderIdx].name.slice(0, 10), r: riderIdx, b: bikeIdx, as: assist ? 1 : 0 });
  const tracks = () => TRACKS.slice(0, BASE_TRACKS).filter(t => !t.mode);   // the two practice parks aren't races
  const inMenu = () => state.startsWith('race') && state !== 'racepause';

  // ================= getting connected =================
  const lib = () => window.Peer ? Promise.resolve() : new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'js/lib/peerjs.min.js'; s.onload = ok; s.onerror = no; document.head.append(s); });
  async function opts() {
    const o = Object.assign({}, window.TB_PEER || {});
    if (PASS_URL) try { const j = await (await fetch(PASS_URL)).json(); if (j.iceServers) o.config = { iceServers: [].concat(j.iceServers) }; } catch (e) {}   // no pass: the straight link may still work
    return o;
  }
  function close() { clearTimeout(retry); clearTimeout(wait); const p = peer; peer = null; con = null; if (p) try { p.destroy(); } catch (e) {} }
  function leave(to = 'race', why = '') {
    if (on) { if (host) all({ k: 'end' }); else tell({ k: 'bye' }); }
    const p = peer; peer = null; con = null; run = null; clearTimeout(retry); clearTimeout(wait); if (p) setTimeout(() => { try { p.destroy(); } catch (e) {} }, 300);   // a moment for the goodbye to get out
    on = host = riding = blocked = false; list = []; slot = -1; code = ''; if (to) openScreen(to); if (why) addPop(why, '#ff8a65', 200, 0.7);
  }
  const say = m => { msg = m; };
  const send = (c, o) => { try { if (c && c.open) c.send(o); } catch (e) {} };
  const tell = o => send(con, o), all = o => { for (const p of list) if (p.c && p.on) send(p.c, o); };

  async function open() {   // host a race
    on = host = true; slot = 0; fixed = await allowed(); say('GETTING A CODE...'); list = [Object.assign({ slot: 0, id: me.id, on: true, buf: [] }, mine())]; if (!tracks().includes(trackDef)) loadTrack(TRACKS.indexOf(tracks()[0])); openScreen('racelobby');
    try { await lib(); } catch (e) { return leave('race', 'NO INTERNET?'); } if (on && host) hostPeer(0, await opts());
  }
  function hostPeer(n, o) {
    const cd = Array.from({ length: 4 }, () => L[Math.floor(Math.random() * L.length)]).join(''), p = peer = new Peer(PRE + cd.toLowerCase(), o);
    p.on('open', () => { if (peer !== p) return; code = cd; say(''); });
    p.on('connection', c => {
      setTimeout(() => { if (peer === p && !c.open) { blocked = true; refresh(); } }, 12000);
      c.on('open', () => { blocked = false; }); c.on('data', d => fromGuest(c, d));
      c.on('close', () => { const q = list.find(x => x.c === c); if (q) gone(q); });
    });
    p.on('disconnected', () => { if (peer === p && !p.destroyed) setTimeout(() => { try { if (!p.destroyed) p.reconnect(); } catch (e) {} }, 1500); });
    p.on('error', e => { if (peer !== p || code) return; if (e.type === 'unavailable-id' && n < 4) { p.destroy(); hostPeer(n + 1, o); } else leave('race', 'COULD NOT GET A CODE. CHECK THE INTERNET'); });
  }
  async function join(cd) {
    cd = (cd || '').toUpperCase().replace(/[^A-Z]/g, ''); if (cd.length !== 4) { addPop('THE CODE IS 4 LETTERS', '#ff8a65', 120, 0.8); return; }
    on = true; host = false; code = cd; tries = 0; blocked = false; say('LOOKING FOR ' + cd + '...'); openScreen('racejoin'); fixed = await allowed();
    try { await lib(); } catch (e) { return leave('race', 'NO INTERNET?'); } dial();
  }
  async function dial() {
    if (!on || host) return; close(); const r = run = {}, live = () => run === r && on, o = await opts(); if (!live()) return; let found = false;
    const again = (m, ms = 3000) => { if (!live()) return; run = null; close(); say(m); if (++tries > 5 && riding) { leave(null, 'LOST YOUR FRIENDS. RIDING SOLO'); return; } retry = setTimeout(dial, ms); };
    const stuck = () => { if (!live()) return; if (found) { blocked = true; refresh(); } again(found ? 'FOUND THE RACE, BUT THE LINK IS BLOCKED. TRYING AGAIN...' : 'CAN\'T LOOK UP THE CODE. CHECK THE INTERNET...', 6000); };
    dial.lost = () => again('LOST THE HOST. RECONNECTING...', 800); wait = setTimeout(stuck, 15000);
    const p = peer = new Peer(o);
    p.on('open', () => {
      if (!live()) return; found = true; const c = p.connect(PRE + code.toLowerCase(), { reliable: true, serialization: 'json' });
      c.on('open', () => { if (!live()) return; clearTimeout(wait); con = c; heard = now(); tries = 0; blocked = false; say('CONNECTED...'); send(c, Object.assign({ k: 'hi', build: BUILD, id: me.id }, mine())); });
      c.on('data', d => { if (con === c) fromHost(d); }); c.on('close', () => { if (con === c) dial.lost(); else stuck(); });
    });
    p.on('error', e => { if (!live() || con) return; if (e.type === 'peer-unavailable') again('NO RACE WITH THE CODE ' + code + '. TRYING AGAIN...'); else stuck(); });
  }
  // FIX CONNECTION: browsers hide a device's home address unless the page may use the microphone. Ask, then switch it straight off.
  async function allowed() { try { return (await navigator.permissions.query({ name: 'microphone' })).state === 'granted'; } catch (e) { return false; } }
  async function fix() {
    try { const s = await navigator.mediaDevices.getUserMedia({ audio: true }); s.getTracks().forEach(t => t.stop()); fixed = true; }
    catch (e) { fixed = await allowed(); if (!fixed) { addPop('ALLOW THE MICROPHONE IN THIS SITE\'S SETTINGS, THEN RELOAD', '#ff8a65', 260, 0.6); return; } }
    addPop('DONE. NOW DO IT ON THE OTHER DEVICE', '#76ff03', 200, 0.7); refresh(); if (!host) { say('TRYING AGAIN...'); dial(); }
  }

  // ================= messages =================
  const face = p => ({ s: p.slot, name: p.name, r: p.r, b: p.b, as: p.as, on: p.on ? 1 : 0, in: p.in ? 1 : 0, fin: p.fin || 0 });
  const lobby = () => ({ k: 'lobby', track: trackDef.id, no: raceNo, list: list.map(face) });
  const tellAll = () => { const o = lobby(); for (const p of list) if (p.c && p.on) send(p.c, Object.assign({ you: p.slot }, o)); };
  function setLook(p, d) { p.name = clean(d.name) || 'RIDER'; p.r = RIDERS[d.r] ? d.r : 0; p.b = BIKES[d.b] ? d.b : 0; p.as = d.as ? 1 : 0; }
  function gone(p) { if (!p.on) return; p.on = false; p.c = null; p.goneAt = now(); addPop(p.name + ' LEFT', '#ff8a65', 90, 0.7); tellAll(); }
  function fromGuest(c, d) {
    if (!d || typeof d !== 'object') return; let p = list.find(q => q.c === c);
    if (d.k === 'hi') {
      if (d.build !== BUILD) { send(c, { k: 'no', why: 'YOU HAVE DIFFERENT VERSIONS. RELOAD THE GAME ON BOTH' }); return; }
      p = list.find(q => q.id === d.id && q.slot > 0);   // someone coming back gets their old place
      if (!p) { if (list.filter(q => q.on).length >= MAX) { send(c, { k: 'no', why: 'THE RACE IS FULL' }); return; } let s = 1; while (list.some(q => q.slot === s)) s++; p = { slot: s, id: String(d.id).slice(0, 12), buf: [] }; list.push(p); }
      const back = p.on === false; p.c = c; p.on = true; p.heard = now(); setLook(p, d); addPop(p.name + (back ? ' IS BACK' : ' JOINED!'), '#76ff03', 90, 0.8); Sound.blip(880, 0.1); tellAll(); return;
    }
    if (!p) return; p.heard = now();
    if (d.k === 'me') { setLook(p, d); tellAll(); }
    else if (d.k === 'p') sample(p, d.s);
    else if (d.k === 'fin' && d.no === raceNo && num(d.w) && num(d.f)) finished(p, d.w, d.f);
    else if (d.k === 'quit') { p.in = false; tellAll(); }
    else if (d.k === 'bye') gone(p);
  }
  function fromHost(d) {
    if (!d || typeof d !== 'object') return; heard = now();
    if (d.k === 'no') return leave('race', String(d.why).slice(0, 70));
    if (d.k === 'end') { riding ? leave(null, 'THE HOST LEFT. RIDING SOLO') : leave('race', 'THE HOST CLOSED THE RACE'); return; }
    if (d.k === 'ps' && Array.isArray(d.p)) { for (const [s, a] of d.p) { const p = list.find(q => q.slot === s); if (p && s !== slot) sample(p, a); } return; }
    if ((d.k === 'lobby' || d.k === 'go') && Array.isArray(d.list)) {
      if (num(d.you)) slot = d.you;
      const was = list; list = d.list.slice(0, 20).map(q => { const p = was.find(x => x.slot === q.s) || { slot: q.s, buf: [] }; setLook(p, q); p.on = !!q.on; p.in = !!q.in; if (q.fin && num(q.fin.w) && num(q.fin.f)) { if (!p.fin) p.fin = q.fin; } else if (!(p.slot === slot && riding)) p.fin = 0; return p; });
      const i = TRACKS.findIndex(t => t.id === d.track); if (i >= 0 && i !== trackIdx && inMenu()) loadTrack(i);
      if (d.k === 'go') { raceNo = d.no; go(i); } else { if (state === 'racejoin') openScreen('racelobby'); }
    }
  }

  // ================= the race =================
  const GO_MS = 3400;
  function start() {
    if (list.filter(p => p.on).length < 2) { addPop('WAITING FOR SOMEONE TO JOIN', '#ffd740', 100, 0.8); return; }
    if (list.some(p => p.on && p.in && !p.fin && p.slot !== slot) && now() - armed > 4000) { armed = now(); addPop('SOME ARE STILL RIDING. PRESS AGAIN TO RESTART', '#ffd740', 160, 0.7); return; }
    raceNo++; list = list.filter(p => p.on); for (const p of list) { p.in = true; p.fin = 0; }
    for (const p of list) if (p.c) send(p.c, Object.assign(lobby(), { k: 'go', you: p.slot })); go(trackIdx);
  }
  function go(i) {
    if (i < 0) return; if (i !== trackIdx) loadTrack(i); for (const p of list) { p.buf = []; p.off = null; p.seen = 0; p.crash = false; }
    riding = true; went = 0; finW = 0; editingTest = false; startRide(); ghosts = []; ghost = null; popups = []; intro = null; state = 'ride'; goAt = now() + GO_MS; addPop(trackDef.name, '#ffd740', 90, 1.2);
  }
  function sample(p, a) {   // [the sender's race clock in ms, then the same 9 numbers a ghost stores]
    if (!Array.isArray(a) || a.length !== 10 || !a.every(num)) return; const b = p.buf, last = b[b.length - 1]; if (last && a[0] <= last[0]) return;
    if (last) { while (a[7] - last[7] > 3142) a[7] -= 6283; while (a[7] - last[7] < -3142) a[7] += 6283; }   // the short way round through a flip
    b.push(a); if (b.length > 24) b.shift(); p.seen = now(); p.fresh = true; const o = p.seen - a[0]; p.off = p.off == null || Math.abs(o - p.off) > 3000 ? o : Math.min(p.off + 0.4, o);
  }
  function view(p) {   // where to draw them now, blended between two reports
    const b = p.buf; if (!b.length || now() - p.seen > 2500) return null; const t = now() - p.off - LAG; let i = b.length - 1; while (i > 0 && b[i][0] > t) i--;
    const x = b[i], y = b[i + 1] || x, u = y === x ? 0 : clamp((t - x[0]) / (y[0] - x[0]), 0, 1), jump = Math.hypot(y[1] - x[1], y[2] - x[2]) > 900;   // (put back at a checkpoint: don't slide there)
    const v = ghostView({ bike: BIKES[p.b].id, frames: jump ? x.slice(1).concat(x.slice(1)) : x.slice(1).concat(y.slice(1)) }, u * 2); v.done = false; return v;
  }
  function ride(inp) {   // called every step of a race ride; true = hold the bike still
    if (inp.ride.pause) { openScreen('racepause'); return true; }
    const left = goAt - now();
    if (left > 0) { const n = Math.ceil(left / 1000); if (n !== went && n <= 3) { went = n; addPop(String(n), '#ffffff', 45, 2.4); Sound.blip(440, 0.15); } return true; }
    if (went !== 'go') { went = 'go'; popups = []; addPop('GO!', '#76ff03', 60, 2.4); Sound.blip(880, 0.35); Haptics.hit('big'); if (M.airStart) sim.launch(M.airStart.dy, M.airStart.vx, M.airStart.vy); else sim.started = true; }
    return false;
  }
  function finished(p, w, f) { if (p.fin || !p.in) return; p.fin = { w: Math.round(w), f }; if (host) tellAll(); if (p.slot !== slot && riding && state === 'ride') addPop(p.name + ' FINISHED!', '#ffd740', 80, 0.8); }
  function crossed() { if (finW) return; finW = now() - goAt; const p = list.find(q => q.slot === slot); if (!p) return; finished(p, finW, sim.faults); if (!host) tell({ k: 'fin', no: raceNo, w: p.fin.w, f: p.fin.f }); addPop(nth(place()) + ' PLACE!', '#76ff03', 110, 1.3); }
  function done() { riding = false; openScreen('raceres'); }
  function quit() { const p = list.find(q => q.slot === slot); if (p) p.in = false; if (host) tellAll(); else tell({ k: 'quit' }); riding = false; openScreen('racelobby'); }
  function tick() {   // every frame, whatever screen you're on
    if (!on) return; const t = now(), my = list.find(q => q.slot === slot);
    if (++sentF % 4 === 0) {
      if (riding && sim) {
        const [R, F] = sim.p, fr = sim.frame(), air = !sim.contact[0] && !sim.contact[1], s = [Math.round(t - goAt), Math.round(R.x * 2), Math.round(R.y * 2), Math.round(F.x * 2), Math.round(F.y * 2), Math.round(fr.ox * 2), Math.round(fr.oy * 2), Math.round(sim.angle() * 1000), Math.round(sim.body * 100), (sim.gas && !sim.crashed ? 1 : 0) | (air ? 2 : 0) | (sim.crashed ? 4 : 0)];
        if (host) { my.buf = [s]; my.fresh = true; } else tell({ k: 'p', s });
      }
      if (host) { const ps = []; for (const p of list) if (p.fresh) { p.fresh = false; ps.push([p.slot, p.buf[p.buf.length - 1]]); } if (ps.length) all({ k: 'ps', p: ps }); }
    }
    if (t - lastBeat > 1500) {
      lastBeat = t;
      if (host) { for (const p of list) if (p.c && t - p.heard > 9000) gone(p); list = list.filter(p => p.on || p.in && riding || t - p.goneAt < 30000); tellAll(); }
      else if (con) { if (t - heard > 9000) dial.lost(); else tell({ k: 'hb' }); }
    }
  }
  // ---- places ----
  const nth = n => n + (['TH', 'ST', 'ND', 'RD'][n % 10 > 3 || Math.floor(n / 10) === 1 ? 0 : n % 10]);
  const xOf = p => p.slot === slot && sim ? sim.mid().x : p.buf.length ? p.buf[p.buf.length - 1][1] / 2 : M.start;
  const order = () => list.filter(p => p.in).sort((a, b) => a.fin && b.fin ? a.fin.w - b.fin.w : a.fin ? -1 : b.fin ? 1 : (b.on ? 1 : 0) - (a.on ? 1 : 0) || xOf(b) - xOf(a));
  const place = () => order().findIndex(p => p.slot === slot) + 1;
  const clock = ms => fmt(ms * 0.06);

  // ================= drawing =================
  function draw(frame) {   // the other riders, inside the world
    if (!riding) return;
    for (const p of list) { if (p.slot === slot) continue; const v = view(p); if (!v) continue;
      if (v.crashed) { if (!p.crash) { p.crash = true; puff((v.R.x + v.F.x) / 2, v.R.y - 30, RIDERS[p.r].color, 18, 3, 3, 40, 4); addPop(p.name + ' CRASHED!', '#ff8a65', 60, 0.7); } continue; } p.crash = false;
      drawRig(v, RIDERS[p.r], BIKES[p.b], frame, { groundY, tag: p.name + (p.as ? ' ★' : '') }); }
  }
  function hud(w, P, bx, bw, by) {   // place + dots on the progress bar
    const o = order(), n = o.length; if (n < 1) return;
    if (bw > 80) for (const p of o) if (p.slot !== slot) { ctx.fillStyle = RIDERS[p.r].color; ctx.beginPath(); ctx.arc(bx + bw * P(p.fin ? 1e9 : xOf(p)), by + 7, 5, 0, 7); ctx.fill(); ctx.strokeStyle = '#0b0614'; ctx.lineWidth = 1.5; ctx.stroke(); }
    const x = 270, y = bx < 390 ? 48 : 14; panel(x, y, 104, 34, '#76ff03'); text(nth(Math.max(1, place())), x + 10, y + 24, 19, '#76ff03', 'left'); text('of ' + n, x + 96, y + 23, 12, '#e0e0e0', 'right');
  }
  function drawList(x, y, w, h) {
    const res = state === 'raceres', a = res ? order() : list.filter(p => p.on), lh = Math.min(26, (h - (blocked && !res ? 72 : 40)) / Math.max(4, a.length));
    text(res ? trackDef.name : code ? 'CODE  ' + code : msg, x + w / 2, y + 26, res || !code ? 15 : 24, '#ffd740');
    if (!res && blocked && !fixed) FIX_WHY.forEach((l, i) => text(i ? l : 'A FRIEND\'S LINK IS BLOCKED. ' + l, x + w / 2, y + h - 24 + i * 15, Math.min(11, (w - 16) / 84 / 0.61), i ? '#e0e0e0' : '#ff8a65', 'center', false));
    a.forEach((p, i) => { const ly = y + 34 + lh * (i + 0.75), sz = Math.min(14, lh * 0.72), my = p.slot === slot;
      if (my) { ctx.fillStyle = 'rgba(255,145,0,0.16)'; ctx.fillRect(x + 8, ly - lh * 0.72, w - 16, lh); }
      text(res ? nth(i + 1) : (i + 1) + '.', x + 20, ly, sz, '#ffd740', 'left'); text(p.name + (p.as ? ' ★' : ''), x + 72, ly, sz, RIDERS[p.r].color, 'left'); text(RIDERS[p.r].name + ' · ' + BIKES[p.b].name, x + w * 0.36, ly, sz * 0.78, '#b0bec5', 'left', false);
      text(res ? (p.fin ? clock(p.fin.w) + '  ' + p.fin.f + 'F' : !p.on ? 'LEFT' : 'RIDING ' + Math.round(100 * clamp((xOf(p) - M.start) / (M.finish - M.start), 0, 1)) + '%') : p.slot === 0 ? 'HOST' : p.in && !p.fin && riderBusy() ? 'RIDING' : 'IN', x + w - 20, ly, sz, '#e0e0e0', 'right'); });
  }
  const FIX_WHY = ['On the same Wi-Fi? Tap FIX CONNECTION on both devices.', 'It asks for the microphone, then turns it straight off: no sound is used.'];
  function drawJoin(x, y, w, h) {
    text(msg, x + w / 2, y + 40, Math.min(16, (w - 24) / Math.max(1, msg.length) / 0.61), blocked ? '#ff8a65' : '#ffd740');
    if (blocked && !fixed) FIX_WHY.forEach((l, i) => text(l, x + w / 2, y + 70 + i * 20, Math.min(12, (w - 24) / l.length / 0.61), '#e0e0e0', 'center', false));
  }
  const riderBusy = () => list.some(p => p.in && !p.fin && now() - (p.seen || 0) < 3000);

  // ================= screens =================
  function refresh() { if (on && (state === 'racelobby' || state === 'racejoin')) { const f = focus; screen = SCREENS[state](); focus = Math.min(f, screen.rows.length - 1); } }
  function look() { const p = list.find(q => q.slot === slot); if (p) setLook(p, mine()); Store.set('rider', riderIdx); Store.set('bike', bikeIdx); Store.set('assist', assist); if (host) tellAll(); else tell(Object.assign({ k: 'me' }, mine())); }
  const stepR = d => { riderIdx = (riderIdx + d + RIDERS.length) % RIDERS.length; look(); }, stepB = d => { bikeIdx = (bikeIdx + d + BIKES.length) % BIKES.length; look(); }, flipA = () => { assist = !assist; look(); };
  const stepT = d => { const a = tracks(), i = a.indexOf(trackDef); loadTrack(TRACKS.indexOf(a[(i + d + a.length) % a.length])); tellAll(); };
  const spin = (label, f) => ({ label: () => label() + '  ◀ ▶', left: () => f(-1), right: () => f(1), ok: () => f(1), halves: true });
  async function invite() {
    if (!code) return; const url = location.origin + location.pathname + '?race=' + code;
    try { if (navigator.share && Input.isTouch) { await navigator.share({ title: 'Throttle Bots', text: 'Race me in Throttle Bots! Code ' + code, url }); return; } } catch (e) { if (e.name === 'AbortError') return; }
    try { await navigator.clipboard.writeText(url); addPop('LINK COPIED. SEND IT TO YOUR FRIENDS', '#76ff03', 140, 0.8); } catch (e) { prompt('Send this link to your friends:', url); }
  }
  const askName = () => { const n = prompt('Your name in races (10 letters or numbers):', me.name); if (n != null) { me.name = clean(n); Store.set('raceName', me.name); } };
  const out = () => { if (host && list.filter(p => p.on).length > 1 && now() - armed > 4000) { armed = now(); addPop('PRESS AGAIN TO CLOSE THE RACE FOR EVERYONE', '#ffd740', 160, 0.7); return; } leave('race'); };
  const fixRow = () => blocked && !fixed ? [{ label: 'FIX CONNECTION', ok: fix }] : [];
  Object.assign(SCREENS, {
    race: () => ({ title: 'RACE FRIENDS', sub: 'everyone on their own device, at home or far away', back: () => openScreen('title'), rows: [
      { label: 'HOST A RACE', ok: open }, { label: 'JOIN WITH A CODE', ok: () => { const c = prompt('4-letter race code:'); if (c) join(c); } },
      { label: () => 'YOUR NAME: ' + (me.name || '(RIDER\'S NAME)'), ok: askName }, { label: 'BACK', ok: () => openScreen('title') } ] }),
    racejoin: () => ({ title: 'JOINING ' + code, preview: drawJoin, back: () => leave('race'), rows: [...fixRow(), { label: 'CANCEL', ok: () => leave('race') }] }),
    racelobby: () => ({ title: 'RACE LOBBY', compact: true, sub: () => host ? 'up to ' + MAX + ' riders · send the code or the link' : riderBusy() ? 'a race is running: you\'re in the next one' : 'the host starts the race · ' + trackDef.name, preview: drawList, back: out, rows: [
      ...fixRow(), ...(host ? [spin(() => 'TRACK: ' + trackDef.name, stepT)] : []), spin(() => 'RIDER: ' + RIDERS[riderIdx].name, stepR), spin(() => 'BIKE: ' + BIKES[bikeIdx].name, stepB), spin(() => 'KID ASSIST: ' + (assist ? 'ON' : 'OFF'), flipA),
      ...(host ? [{ label: 'SEND AN INVITE', ok: invite }, { label: 'START THE RACE ➜', ok: start }] : [{ label: 'LEAVE', ok: out }]) ] }),
    raceres: () => ({ title: 'RACE RESULTS', compact: true, sub: () => host ? '' : 'waiting for the host to start the next one', preview: drawList, back: () => openScreen('racelobby'), rows: [
      ...(host ? [{ label: 'REMATCH ➜', ok: start }, { label: 'NEXT TRACK', ok: () => { stepT(1); openScreen('racelobby'); } }] : []), { label: 'LOBBY', ok: () => openScreen('racelobby') }, { label: 'LEAVE', ok: out } ] }),
    racepause: () => ({ title: 'THE RACE IS STILL RUNNING', back: () => { state = 'ride'; }, rows: [{ label: 'KEEP RIDING', ok: () => { state = 'ride'; } }, { label: 'GIVE UP THIS RACE', ok: quit }, { label: 'LEAVE YOUR FRIENDS', ok: out }] })
  });
  addEventListener('pagehide', () => { if (on) host ? all({ k: 'end' }) : tell({ k: 'bye' }); });
  { const c = new URLSearchParams(location.search).get('race'); if (c) { history.replaceState(null, '', location.pathname); addEventListener('load', () => join(c)); } }
  return { get riding() { return riding; }, get on() { return on; }, get code() { return code; }, get list() { return list; }, get msg() { return msg; }, get slot() { return slot; }, get name() { return mine().name; }, get blocked() { return blocked; }, get left() { return goAt - now(); }, view, join, open, start, leave, ride, crossed, done, tick, draw, hud, place, order };
})();

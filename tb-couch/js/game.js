// =========================================================
// GAME.JS - THROTTLE BOTS: menus, the ride, ghosts, the leaderboard, the HUD.
// Flow: TITLE -> TRACK -> RIDER -> BIKE -> RIDE -> RESULTS
// Taking turns: after a ride, NEXT RIDER goes back to rider select,
// and everyone races the best run's ghost.
// =========================================================

// ---------------- world state ----------------
let trackIdx = Store.get('track', 0) % TRACKS.length, riderIdx = Store.get('rider', 0) % RIDERS.length, bikeIdx = Store.get('bike', 0) % BIKES.length;
let assist = Store.get('assist', false);
let trackDef, track, M, theme, world, groundY;
let sim = null, debris = [], popups = [], ghost = null, ghosts = [], rec = null, lastResult = null, wh = null;
const cam = { x: 0, y: -200 };
let state = 'title', frame = 0;

function loadTrack(i) {
  trackIdx = i; trackDef = TRACKS[i];
  track = trackDef.built || (trackDef.built = trackDef.build());
  M = track.M; theme = THEMES[trackDef.theme];
  world = createSim(track); groundY = x => world.groundY(x);
  buildTerrainPath();
}

// ---------------- leaderboard + ghosts ----------------
const score = r => r.t + r.f * 300;   // every fault costs 5 seconds
function board(id) { const d = TRACKS.find(t => t.id === id), rv = (d && d.rev) || 1; return Store.get('lb_' + id, []).filter(e => (e.rev || 1) === rv && e.t > 0); }   // (t > 0: drops bogus instant finishes from an old bug)
// what "better" means on this track: longest wheelie, most trick points, or the quickest time with faults added
const boardOrder = id => (a, c) => (id === 'wheelie' ? (c.wh || 0) - (a.wh || 0) : 0) || (id === 'flips' ? (c.pts || 0) - (a.pts || 0) : 0) || score(a) - score(c);
const bikeBoard = (id, bike) => board(id).filter(e => !bike || e.bike === bike);
const saveFull = what => addPop('STORAGE FULL: ' + what + ' NOT SAVED. CLEAR SOME GHOSTS', '#ff5252', 260, 0.7);
function addToBoard(id, entry) {
  entry.rev = trackRev(); Scores.stamp(entry, BUILD, PHYS);
  const b = Scores.add(board(id), entry, boardOrder(id), 'bike');
  if (!Store.set('lb_' + id, b)) saveFull('TIME');
  const at = b.indexOf(entry); return at < 10 ? at : -1;
}
const GS = 9;   // numbers stored per ghost sample
const trackRev = () => trackDef.rev || 1;
const okGhost = g => g && g.v === 2 && g.frames && g.frames.length && (g.rev || 1) === trackRev() ? g : null;   // ghosts from an older track shape would ride through the ground
function loadGhost(id) { return okGhost(Store.get('ghost_' + id, null)); }               // the track record
function riderGhost(id, rider) { const g = okGhost(Store.get('ghost_' + id + '_' + rider, null)); if (g) return g; const best = loadGhost(id); return best && best.rider === rider ? best : null; }
function allGhosts(id) { return RIDERS.map(r => riderGhost(id, r.id)).filter(Boolean); }
// how many ghosts ride along: everyone's best, the fastest 5 or 3, the track record only, or none
const GHOST_STEPS = [99, 5, 3, 1, 0];
let ghostN = Store.get('ghostN', null);
if (ghostN === null) ghostN = { all: 99, best: 1, off: 0 }[Store.get('ghostMode', 'all')] ?? 99;   // carry over the old setting
function cycleGhosts(d) { const i = Math.max(0, GHOST_STEPS.indexOf(ghostN)); ghostN = GHOST_STEPS[(i + d + GHOST_STEPS.length) % GHOST_STEPS.length]; Store.set('ghostN', ghostN); }
const ghostLabel = () => ghostN >= 99 ? 'EVERYONE\'S BEST' : ghostN === 0 ? 'OFF' : ghostN === 1 ? 'TRACK RECORD ONLY' : 'FASTEST ' + ghostN;
function pickGhosts(id) {
  if (!ghostN) return [];
  const best = loadGhost(id); if (ghostN === 1) return best ? [best] : [];
  return allGhosts(id).sort((a, b) => score(a) - score(b)).slice(0, ghostN);
}
// delete ghosts (times and medals stay): one track, or every track
function clearGhosts(id) {
  const keys = []; for (let i = 0; i < localStorage.length; i++) keys.push(localStorage.key(i));
  let n = 0;
  for (const k of keys) if (k && (id ? (k === 'labcouch_ghost_' + id || k.startsWith('labcouch_ghost_' + id + '_')) : k.startsWith('labcouch_ghost_'))) { localStorage.removeItem(k); n++; }
  return n;
}
function ghostView(g, tFrame) {
  const n = g.frames.length / GS, k = Math.min(n - 1, tFrame / 2), i = Math.floor(k), j = Math.min(n - 1, i + 1), u = k - i;
  const at = (ix, o) => g.frames[ix * GS + o];
  const L = (o, d = 2) => (at(i, o) + (at(j, o) - at(i, o)) * u) / d;
  const R = { x: L(0), y: L(1) }, F = { x: L(2), y: L(3) }, O = { x: L(4), y: L(5) }, fl = at(i, 8), bk = BIKES.find(b => b.id === g.bike) || BIKES[0];
  const dist = R.x / (bk.wr || 18);
  return { R, F, O, a: L(6, 1000), spin: [dist, dist], body: at(i, 7) / 100, speed: 3, air: !!(fl & 2), airF: 0, gas: fl & 1, crashed: !!(fl & 4), done: k >= n - 1 };
}

// ---------------- replays: play a recorded run back as a solid rider ----------------
// (the same recording the ghosts use, so any saved ghost can be watched too)
let replay = null, lastRun = null, rpHits = [];
const RP_SPEEDS = [-2, -1, 0, 0.25, 0.5, 1, 2];
const RP_NAMES = ['◀◀ REWIND ×2', '◀ REWIND', '❚❚ PAUSED', 'SLOW-MO ¼', 'SLOW-MO ½', '▶ PLAY', '▶▶ FAST ×2'];
function startReplay(g, label, back) {
  HAND_EASY = trackDef.mode === 'wheelie' || trackDef.id === 'charm';
  replay = { g, label, back, t: 0, sp: 5, handT: 0, endHold: 0, end: (g.frames.length / GS - 1) * 2, rider: RIDERS.find(r => r.id === g.rider) || RIDERS[0], bike: BIKES.find(b => b.id === g.bike) || BIKES[0] };
  popups = []; parts = []; debris = []; wakes = [];
  rpStep(0);
  const v = replay.view; cam.x = (v.R.x + v.F.x) / 2 - W / SC * 0.36; cam.y = (v.R.y + v.F.y) / 2 - H / SC * 0.56;
  state = 'replay'; Haptics.hold(0);
}
function rpStep(dt) {
  const rp = replay, v = ghostView(rp.g, rp.t), nx = ghostView(rp.g, Math.min(rp.end, rp.t + 2));
  v.done = false;
  const wr = rp.bike.wr || 18, speed = Math.abs(nx.R.x - v.R.x) / 2;
  // the hand off the bars on a big wheelie: worked out from the bike's angle while only the back wheel is down
  const gyR = groundY(v.R.x), gyF = groundY(v.F.x), frontUp = !v.air && isFinite(gyF) && v.F.y < gyF - wr - 6 && isFinite(gyR) && v.R.y > gyR - wr - 6;
  const sl = Math.atan2(groundY(v.R.x + 30) - groundY(v.R.x - 30), 60), up = frontUp ? Math.max(0, (isFinite(sl) ? sl : 0) - v.a) : 0;
  const hold = up > (HAND_EASY ? 0.5 : 1.24) && speed > 1 && !v.crashed, a = Math.abs(dt);
  rp.handT = hold ? Math.min(45, rp.handT + a) : Math.max(0, rp.handT - a * (up > 0.2 ? 0.7 : 3));
  Object.assign(v, { speed, up, hand: clamp((rp.handT - 25) / 12, 0, 1), vx: (nx.R.x - v.R.x) / 2 });
  rp.view = v;
}
function replayUpdate(inp) {
  const rp = replay, n = inp.nav;
  const exit = () => { state = 'results'; replay = null; rp.back(); };
  if (n.left) { rp.sp = Math.max(0, rp.sp - 1); Sound.blip(520, 0.05); }
  if (n.right) { rp.sp = Math.min(RP_SPEEDS.length - 1, rp.sp + 1); Sound.blip(620, 0.05); }
  if (n.ok && frame > menuLock) { menuLock = frame + 12; rp.sp = RP_SPEEDS[rp.sp] === 0 ? 5 : 2; Sound.blip(780, 0.06); }
  if (n.up && frame > menuLock) { menuLock = frame + 12; rp.t = 0; rp.handT = 0; rp.sp = 5; }
  if (n.back || inp.ride.pause) { Sound.blip(300, 0.06); exit(); return; }
  for (const tp of inp.taps) for (const h of rpHits) if (tp.x >= h.x && tp.x <= h.x + h.w && tp.y >= h.y && tp.y <= h.y + h.h) { Sound.blip(700, 0.05); if (h.fn === 'exit') { exit(); return; } h.fn(); break; }
  const s = RP_SPEEDS[rp.sp];
  rp.t = clamp(rp.t + s, 0, rp.end);
  if (rp.t >= rp.end && s > 0) { if (++rp.endHold > 100) { rp.t = 0; rp.handT = 0; rp.endHold = 0; } }   // a moment at the finish, then it plays again
  else rp.endHold = 0;
  rpStep(s);
  if (s > 0 && rp.view.gas && !rp.view.air && Math.random() < 0.35 * s) { const R = rp.view.R; parts.push({ x: R.x - 10, y: R.y + (rp.bike.wr || 18) - 2, vx: -1 - Math.random() * 2, vy: -Math.random() * 1.5, life: 26, max: 26, col: 'rgba(200,170,130,0.5)', sz: 3, g: 0.05 }); }
}
function drawReplayHUD() {
  const rp = replay; rpHits = [];
  const s = uiScale(), w = W / s;
  ctx.save(); ctx.scale(s, s);
  // letterbox bars, so it reads like a replay
  ctx.fillStyle = 'rgba(0,0,0,0.55)'; ctx.fillRect(0, 0, w, SAFE.t / s + 46); ctx.fillRect(0, H / s - SAFE.b / s - 64, w, SAFE.b / s + 64);
  const top = SAFE.t / s + 30;
  text('● REPLAY', SAFE.l / s + 16, top, 16, Math.floor(frame / 30) % 2 ? '#ff5252' : '#ff8a80', 'left');
  text(rp.label + ' · ' + rp.rider.name + ' · ' + rp.bike.name, w / 2, top, 14, '#ffffff');
  text(fmt(Math.min(rp.t, rp.g.t || rp.t)), w - SAFE.r / s - 16, top, 16, '#ffd740', 'right');
  // progress bar
  const by = H / s - SAFE.b / s - 58, bx = SAFE.l / s + 20, bw = w - SAFE.l / s - SAFE.r / s - 40;
  ctx.fillStyle = '#2a2140'; ctx.fillRect(bx, by, bw, 5); ctx.fillStyle = '#ffd740'; ctx.fillRect(bx, by, bw * (rp.t / Math.max(1, rp.end)), 5);
  // buttons (tap) - and the controller: ◀ ▶ speed · OK pause · UP restart · BACK exit
  const btns = [['◀', () => { rp.sp = Math.max(0, rp.sp - 1); }], [RP_SPEEDS[rp.sp] === 0 ? '▶' : '❚❚', () => { rp.sp = RP_SPEEDS[rp.sp] === 0 ? 5 : 2; }], ['▶', () => { rp.sp = Math.min(RP_SPEEDS.length - 1, rp.sp + 1); }], ['⟲', () => { rp.t = 0; rp.handT = 0; rp.sp = 5; }], ['EXIT', 'exit']];
  const bwid = 62, gap = 10, total = btns.length * bwid + (btns.length - 1) * gap; let x = w / 2 - total / 2; const yb = by + 14;
  for (const [lab, fn] of btns) {
    ctx.fillStyle = 'rgba(20,12,40,0.9)'; rr(x, yb, bwid, 34, 8); ctx.fill(); ctx.strokeStyle = '#80deea'; ctx.lineWidth = 2; ctx.stroke();
    text(lab, x + bwid / 2, yb + 23, lab.length > 2 ? 13 : 17, '#80deea');
    rpHits.push({ x: x * s, y: yb * s, w: bwid * s, h: 34 * s, fn }); x += bwid + gap;
  }
  text(RP_NAMES[rp.sp], SAFE.l / s + 20, yb + 23, 14, '#ffffff', 'left');
  if (!Input.isTouch) text('◀ ▶ SPEED · OK PAUSE · UP RESTART · BACK EXIT', w - SAFE.r / s - 20, yb + 23, 10, '#8a8fa8', 'right', false);
  ctx.restore();
}

// ---------------- suspension tuning (saved per bike) ----------------
const TUNE_KEYS = [['springF', 'FRONT SPRING', 'soft', 'stiff'], ['dampF', 'FRONT DAMPING', 'bouncy', 'slow'], ['springR', 'REAR SPRING', 'soft', 'stiff'], ['dampR', 'REAR DAMPING', 'bouncy', 'slow']];
let tunes = Store.get('tune', {});
function tuneOf(id) { return Object.assign({ springF: 5, dampF: 5, springR: 5, dampR: 5 }, tunes[id] || {}); }
function setTune(id, k, v) { const t = tuneOf(id); t[k] = clamp(v, 1, 9); tunes[id] = t; Store.set('tune', tunes); tuneDemo = null; }
function tunedBike(b) { return Object.assign({}, b, { sus: Object.assign({}, b.sus || {}, tuneOf(b.id)) }); }
let tuneDemo = null, demoTrack = null;
function demoStep() {
  if (!demoTrack) { const b = makeTrackBuilder(); b.flat(1400, 'dirt'); demoTrack = b.finish(400); }
  if (!tuneDemo || tuneDemo.t > 170) {
    const s = createSim(demoTrack, tunedBike(BIKES[bikeIdx])); s.place(600);
    for (const q of s.p) { q.y -= 70; q.py = q.y - 1.5; }   // lift it up and let it drop
    tuneDemo = { sim: s, t: 0 };
  }
  tuneDemo.sim.step({ gas: 0, brake: 1, lean: 0 }); tuneDemo.t++;
}

// ---------------- ride ----------------
function startRide() {
  Sound.music(trackDef.theme); Sound.init();
  HAND_EASY = trackDef.mode === 'wheelie' || trackDef.id === 'charm';
  Store.set('track', trackIdx); Store.set('rider', riderIdx); Store.set('bike', bikeIdx); Store.set('assist', assist);
  sim = createSim(track, tunedBike(BIKES[bikeIdx])); sim.kid = assist;
  ghost = loadGhost(trackDef.id);
  ghosts = pickGhosts(trackDef.id);
  rec = { frames: [], cpT: [] };
  wh = { on: false, f: 0, x0: 0, grace: 0, best: 0, bestM: 0, hi: 0, bestHi: 0, ang: 0 };
  tricks = { pts: 0, perfect: 0, pending: 0 };
  debris = []; popups = []; parts = []; wakes = [];
  climbTop = 0; finishAt = 0;   // a finish from a ride you quit during the finish celebration must not end this one
  state = 'ride';
  if (Input.tilt.on) { Input.tiltCenter(); addPop('TILT CENTRED: HOLD HOW YOU LIKE', '#80deea', 90, 0.7); }
  try { if (navigator.wakeLock && !wakeLock) navigator.wakeLock.request('screen').then(l => { wakeLock = l; l.addEventListener('release', () => { wakeLock = null; }); }).catch(() => {}); } catch (e) {}
  sceneRef = null;
  if (M.airStart) { state = 'intro'; intro = { f: 0 }; zoom = 1; Sound.noise(3.2, 0.06, 110); return; }   // Drop Zone: the cargo plane first
  addPop(trackDef.name, '#ffd740', 90, 1.3);
  addPop('HOLD GAS TO GO!', '#ffffff', 90, 0.8);
}
function addPop(text, col, life = 70, size = 1) { popups.push({ text, col, life, max: life, size }); if (popups.length > 4) popups.shift(); }
const CRASH_LINES = { saw: ['SAWED IN HALF!', 'DRONE STRIKE!', 'BZZZT!'], head: ['FACEPLANT!', 'ARM POPPED OFF!', 'HEAD OVER HEELS!', 'SPARE PARTS EVERYWHERE!', 'OOF!'], water: ['SPLASHDOWN!', 'RUST ALERT!', 'GLUG GLUG!'] };

function medalFor(t, f) {
  const d = trackDef; if (!d.gold) return null;
  if (f === 0 && t <= d.gold) return ['GOLD', '#ffd740'];
  if (t <= d.silver && f <= 3) return ['SILVER', '#cfd8dc'];
  return ['BRONZE', '#d4884a'];
}
function finishRide() {
  if (!sim || !sim.finished || sim.t <= 0) return;   // only a real finish counts
  const wm = trackDef.mode === 'wheelie';
  endWheelie();
  const entry = { rider: RIDERS[riderIdx].id, bike: BIKES[bikeIdx].id, t: sim.t, f: sim.faults, kid: assist, flips: sim.flips, wh: +(wh.best / 60).toFixed(2), whm: Math.round(wh.bestM), perf: tricks.perfect, pts: tricks.pts, twelve: +(Math.max(wh.bestHi || 0, wh.hi || 0) / 60).toFixed(1) };
  if (trackDef.custom && !sim.faults) {   // MY LEVELS: your own best time sets the medals (gold = your best, silver = a bit slower)
    const l = myLevels().find(x => x.id === trackDef.custom.id);
    if (l && (!l.best || sim.t < l.best)) { l.best = sim.t; l.gold = Math.round(sim.t * 1.03); l.silver = Math.round(sim.t * 1.35); storeLevel(l); trackDef.gold = l.gold; trackDef.silver = l.silver; trackDef.custom = l; }
  }
  const prevBest = board(trackDef.id)[0], prevBike = bikeBoard(trackDef.id, entry.bike)[0];
  const place = addToBoard(trackDef.id, entry);
  const fm = trackDef.mode === 'flips';
  const isRecord = !prevBest || (wm ? entry.wh > prevBest.wh : fm ? entry.pts > (prevBest.pts || 0) : score(entry) < score(prevBest));
  const ghostData = { v: 2, rev: trackRev(), rider: entry.rider, bike: entry.bike, t: entry.t, f: entry.f, frames: rec.frames, cpT: rec.cpT };
  // every rider keeps their own best run as a ghost (checked before the record is overwritten)
  const pb = okGhost(Store.get('ghost_' + trackDef.id + '_' + entry.rider, null)), isPB = !pb || score(entry) < score(pb);
  const isBikeRec = !isRecord && (!prevBike || boardOrder(trackDef.id)(entry, prevBike) < 0);
  let kept = true;
  if (isRecord) kept = Store.set('ghost_' + trackDef.id, ghostData);
  if (isPB) kept = Store.set('ghost_' + trackDef.id + '_' + entry.rider, ghostData) && kept;
  if (!kept) saveFull('GHOST');
  lastRun = ghostData;
  lastResult = { entry, place, isRecord, isPB: isPB && !isRecord && kept, isBikeRec, medal: wm || fm ? null : medalFor(entry.t, entry.f), wm, fm };
  if (Race.riding) Race.done(); else openScreen('results');
}

// ---- wheelie meter: rear wheel down, front wheel up, nose above the ground's slope ----
const PX_TO_M = 0.028;
function wheelieUpdate() {
  if (!sim.started || sim.finished) return;
  const m = sim.mid(), slope = Math.atan2(groundY(m.x + 30) - groundY(m.x - 30), 60);
  const up = sim.contact[0] && !sim.contact[1] && !sim.crashed && sim.angle() - (isFinite(slope) ? slope : 0) < -0.12;
  if (up) { if (!wh.on) { wh.on = true; wh.f = 0; wh.x0 = m.x; } wh.f++; wh.grace = 10; }
  // 12 o'clock: the front way up (over 75 degrees)
  wh.ang = up ? wheelieUp(sim) : 0;
  if (up && wh.ang > 1.31) { wh.hi = (wh.hi || 0) + 1; if (wh.hi === 30) { addPop("12 O'CLOCK!", '#ff5252', 70, 1.2); Haptics.hit('tap'); } }
  else if (wh.hi) { if (wh.hi >= 30) addPop(`12 O'CLOCK ${(wh.hi / 60).toFixed(1)}s`, '#ffd740', 80, 0.9); wh.bestHi = Math.max(wh.bestHi || 0, wh.hi); wh.hi = 0; }
  else if (wh.on) { if (sim.crashed || sim.contact[1] || --wh.grace <= 0) endWheelie(); else wh.f++; }   // little hops off the back wheel don't end it
}
function endWheelie() {
  if (!wh || !wh.on) return;
  wh.on = false;
  const meters = (sim.mid().x - wh.x0) * PX_TO_M;
  if (wh.f > wh.best) { wh.best = wh.f; wh.bestM = meters; }
  const key = 'wh_' + trackDef.id, rec2 = Store.get(key, 0);
  if (wh.f >= 60 && !sim.crashed) {
    const isRec = wh.f / 60 > rec2; if (isRec) Store.set(key, +(wh.f / 60).toFixed(2));
    addPop(`WHEELIE ${(wh.f / 60).toFixed(1)}s · ${Math.round(meters)} m${isRec ? '  NEW BEST!' : ''}`, isRec ? '#76ff03' : '#ffd740', 90, 0.9);
  }
}

function rideUpdate(inp) {
  if (Race.riding && Race.ride(inp)) return;   // racing friends: the countdown, and no freezing the clock
  if (inp.ride.pause) { openScreen('pause'); return; }
  const r = inp.ride;
  sim.step({ gas: r.gas, brake: r.brake, lean: r.lean, reset: r.cp });
  // record the run for the ghost (every 2nd frame once the clock is running)
  if (sim.started && !sim.finished && sim.t % 2 === 0) {
    const [R, F] = sim.p, air = !sim.contact[0] && !sim.contact[1];
    const fr = sim.frame();
    rec.frames.push(Math.round(R.x * 2), Math.round(R.y * 2), Math.round(F.x * 2), Math.round(F.y * 2), Math.round(fr.ox * 2), Math.round(fr.oy * 2), Math.round(sim.angle() * 1000), Math.round(sim.body * 100), (sim.gas && !sim.crashed ? 1 : 0) | (air ? 2 : 0) | (sim.crashed ? 4 : 0));
  }
  if (!airTipShown && sim.airF === 12 && !sim.crashed) { airTipShown = true; addPop('TIP: GAS IN THE AIR = NOSE UP', '#80deea', 150, 0.75); addPop('LET OFF / BRAKE = NOSE DOWN', '#80deea', 150, 0.75); }
  wheelieUpdate();
  for (const e of sim.events) {
    if (e.k === 'zap') { addPop(['ZAPPED!', 'ZZZAP! -FUEL', 'SHOCKING!'][Math.floor(Math.random() * 3)], '#ffd740', 50, 0.9); Haptics.hit('bottom'); Sound.noise(0.2, 0.12, 3200); }
    if (e.k === 'crash') { tricks.pending = 0; Haptics.hit('crash'); const l = CRASH_LINES[e.why] || CRASH_LINES.head; addPop(l[Math.floor(Math.random() * l.length)], '#ff5252', 80, 1.1); debris = makeDebris(sim, RIDERS[riderIdx], e.why); Sound.noise(0.35, 0.18, e.why === 'water' ? 600 : 1800); Sound.blip(90, 0.4, 'sawtooth', 0.08); }
    if (e.k === 'respawn') { debris = []; addPop('REBUILT! GO GO GO', '#76ff03', 50, 0.9); Sound.blip(660, 0.08); setTimeout(() => Sound.blip(880, 0.1), 80); const m = sim.mid(); for (let k = 0; k < 16; k++) parts.push({ x: m.x + (Math.random() - 0.5) * 60, y: m.y - 40 + (Math.random() - 0.5) * 60, vx: 0, vy: -1, life: 30, max: 30, col: RIDERS[riderIdx].color, sz: 3, g: 0 }); }
    if (e.k === 'splash' && e.big) { const pd = sim.pondAt(e.x, sim.mid().y), v = sim.speed; if (pd && v > 6) { for (let k = 0; k < 46; k++) { const a = -0.3 - Math.random() * 1.2; parts.push({ x: e.x, y: pd.y, vx: Math.cos(a) * (3 + Math.random() * 8) + v * 0.3, vy: Math.sin(a) * (5 + Math.random() * 9), life: 55, max: 55, col: 'rgba(235,250,255,0.9)', sz: 3 + Math.random() * 3, g: 0.2 }); } for (let k = 0; k < 14; k++) parts.push({ x: e.x + (Math.random() - 0.5) * 60, y: pd.y - 10, vx: v * 0.15 + (Math.random() - 0.5) * 2, vy: -0.5 - Math.random(), life: 80, max: 80, col: 'rgba(255,255,255,0.3)', sz: 12 + Math.random() * 10, g: -0.005 }); addPop('SPLASHDOWN!', '#80d8ff', 60, 1); } }
    if (e.k === 'splash') { Haptics.hit('land', e.big ? 0.5 : 0.2); const pd = sim.pondAt(e.x, sim.mid().y); if (pd) for (let k = 0; k < (e.big ? 30 : 16); k++) parts.push({ x: e.x, y: pd.y, vx: (Math.random() - 0.3) * 6, vy: -Math.random() * (e.big ? 7 : 4), life: 40, max: 40, col: 'rgba(225,245,255,0.9)', sz: 3.5, g: 0.22 }); Sound.noise(0.25, 0.1, 2500); }
    if (e.k === 'skip') {   // stone skipping: count them up, each one a burst of spray
      const pd = sim.pondAt(e.x, sim.mid().y), n = e.n;
      addPop(n === 1 ? 'SKIP!' : 'SKIP ×' + n + '!', n >= 3 ? '#ffd740' : '#80d8ff', 60, 0.9 + Math.min(0.6, n * 0.12));
      if (pd) for (let k = 0; k < 22; k++) parts.push({ x: e.x + (Math.random() - 0.5) * 30, y: pd.y, vx: (Math.random() - 0.2) * 7, vy: -2 - Math.random() * 6, life: 36, max: 36, col: 'rgba(230,248,255,0.95)', sz: 3, g: 0.24 });
      Sound.blip(500 + n * 140, 0.08, 'triangle', 0.07); Haptics.hit('land', 0.3);
      if (n >= 3) tricks.pts += 50 * n;
    }
    if (e.k === 'sink') { addPop('TOO SLOW! SINKING!', '#40c4ff', 70, 0.9); Sound.blip(160, 0.3, 'sine', 0.08); }
    if (e.k === 'jetpack') { Haptics.hit('big'); addPop(e.had ? 'JETPACK REFUELLED!' : 'JETPACK!', '#00e5ff', 90, 1.3); if (!e.had) addPop('LEAN BACK + GAS TO FLY', '#ffffff', 120, 0.8); Sound.blip(660, 0.1, 'triangle'); setTimeout(() => Sound.blip(990, 0.2, 'triangle'), 100); }
    if (e.k === 'ring') { Haptics.hit('tap'); addPop('+ FUEL', '#ffd740', 45, 0.9); Sound.blip(1200, 0.08, 'triangle'); }
    if (e.k === 'flip') { tricks.pending += e.n * 100 * (e.n > 1 ? e.n : 1); addPop(`${e.n > 1 ? e.n + 'x ' : ''}${e.back ? 'BACKFLIP' : 'FRONTFLIP'}!`, '#ea80fc', 70, 1); Sound.blip(520, 0.12, 'triangle'); setTimeout(() => Sound.blip(780, 0.15, 'triangle'), 90); }
    if (e.k === 'air') { tricks.pts += Math.round(e.f / 6); addPop(`BIG AIR ${(e.f / 60).toFixed(1)}s`, '#40c4ff', 55, 0.8); }
    if (e.k === 'land') {
      Haptics.hit(e.d < 0.14 ? 'big' : 'land', Math.min(1, e.f / 100) * (e.d > 0.38 ? 1.3 : 0.8));
      // how well you matched the landing slope (degrees off)
      const deg = Math.round(e.d * 180 / Math.PI);
      if (e.d < 0.14) { tricks.perfect++; tricks.pts += 50 + tricks.pending; tricks.pending = 0; addPop(`PERFECT LANDING · ${deg}°`, '#76ff03', 70, 0.85); Sound.blip(1320, 0.1, 'triangle'); }
      else if (e.d < 0.38) { tricks.pts += tricks.pending; tricks.pending = 0; addPop(`NICE LANDING · ${deg}° ${e.nose ? 'nose low' : 'nose high'}`, '#ffd740', 60, 0.75); }
      else { tricks.pts += Math.round(tricks.pending / 2); tricks.pending = 0; addPop(`SKETCHY! ${deg}° ${e.nose ? 'NOSE DOWN' : 'NOSE UP'}`, '#ff8a65', 60, 0.75); }
    }
    if (e.k === 'cp') { Haptics.hit('tap');
      if (e.n !== 'SKY') rec.cpT[e.n - 1] = sim.t;
      const gt = e.n !== 'SKY' && ghost && ghost.cpT && ghost.cpT[e.n - 1];
      if (gt) { const d = (sim.t - gt) / 60; addPop(`CHECKPOINT ${e.n}  ${d <= 0 ? '−' : '+'}${Math.abs(d).toFixed(2)}`, d <= 0 ? '#76ff03' : '#ff8a65', 70, 0.9); }
      else addPop(e.n === 'SKY' ? 'SKY CHECKPOINT' : `CHECKPOINT ${e.n}`, e.n === 'SKY' ? '#00e5ff' : '#76ff03', 55, 0.9);
      Sound.blip(990, 0.1, 'square', 0.05);
    }
    if (e.k === 'finish') { if (Race.riding) Race.crossed(); addPop('FINISH!', '#ffd740', 120, 1.5); Sound.blip(523, 0.15); setTimeout(() => Sound.blip(659, 0.15), 140); setTimeout(() => Sound.blip(784, 0.3), 280); finishAt = frame + 90; }
  }
  if (finishAt && frame >= finishAt) { finishAt = 0; finishRide(); return; }
  // TEMPLE TIERS: touch the ground under the tiers and you're back at the bottom; pop-ups for each new tier
  if (M.climb && !sim.finished) {
    const m = sim.mid();
    if (!sim.crashed && ((sim.contact[0] && sim.onSurf[0] === 'pit') || (sim.contact[1] && sim.onSurf[1] === 'pit'))) {
      sim.place(M.climb.x); sim.lastCp = M.checkpoints[0] || null; climbTop = 0;
      addPop('SPLASH! BACK TO THE BOTTOM', '#ff5252', 80, 1); Haptics.hit('crash'); Sound.blip(160, 0.25, 'sawtooth');
    }
    (M.tiers || []).forEach((q, i) => { if (i + 1 > climbTop && sim.contact[0] && m.x > q.x1 + 20 && m.x < q.x2 && Math.abs(m.y - q.y) < 60) { climbTop = i + 1; addPop(`TIER ${i + 1} / ${M.tiers.length}`, '#ffd740', 50, 0.8); Sound.blip(500 + i * 60, 0.08); } });
    if (M.summit && climbTop < 99 && sim.contact[0] && m.x > M.summit.x + 30 && Math.abs(m.y - M.summit.y) < 60) { climbTop = 99; addPop('THE SUMMIT!', '#76ff03', 80, 1.1); }
  }
  // dust, roost, wind streaks
  const [R] = sim.p, dustCol = { road: 'rgba(160,160,170,0.5)', grave: 'rgba(150,110,200,0.5)', sand: 'rgba(235,215,170,0.6)', grass: 'rgba(120,170,80,0.5)', terrace: 'rgba(160,220,255,0.6)', snow: 'rgba(255,255,255,0.9)', ice: 'rgba(215,240,255,0.8)', moon: 'rgba(200,200,206,0.6)', hwy: 'rgba(160,160,170,0.5)', street: 'rgba(160,160,170,0.5)' }[sim.onSurf[0]] || 'rgba(170,110,70,0.55)';
  if (sim.contact[0] && sim.speed > 3 && Math.random() < 0.5) puff(R.x - 10, R.y + 16, dustCol, 1, 1, 0.8, 30, 5);
  if (sim.contact[0] && sim.gas && sim.speed < 2.5 && Math.random() < 0.6) puff(R.x - 8, R.y + 14, dustCol, 2, 2, 2, 25, 4);
  if (sim.inWind && Math.random() < 0.6) parts.push({ x: cam.x + W / SC + 20, y: cam.y + Math.random() * H / SC, vx: -9 - Math.random() * 6, vy: 0.3, life: 80, max: 80, col: 'rgba(255,255,255,0.35)', sz: 0, streak: 1, g: 0 });
  for (let i = 0; i < 2; i++) if (sim.skim[i] && sim.contact[i]) {   // skimming: spray rooster-tail + a wake on the water
    const q = sim.p[i], pd = sim.pondAt(q.x, q.y);
    if (pd) { if (frame % 3 === 0) wakes.push({ x: q.x, y: pd.y, life: 70, max: 70 }); if (i === 0) for (let k = 0; k < 3; k++) parts.push({ x: q.x - 12, y: pd.y - 2, vx: -2 - Math.random() * 4, vy: -1.5 - Math.random() * 3.5, life: 30, max: 30, col: 'rgba(230,248,255,0.85)', sz: 3, g: 0.2 }); if (frame % 8 === 0) Sound.noise(0.12, 0.035, 3200); }
  }
  if (sim.jetOn) { const f = sim.frame(); for (let k = 0; k < 2; k++) parts.push({ x: f.ox - f.ux * 18 + f.nx * 30, y: f.oy - f.uy * 18 + f.ny * 30 - 40, vx: f.nx * 4 + (Math.random() - 0.5), vy: f.ny * 4 + Math.random(), life: 22, max: 22, col: Math.random() < 0.5 ? '#ff9100' : '#ffd740', sz: 3.5, g: 0 }); if (frame % 5 === 0) Sound.noise(0.1, 0.05, 900); }
  wakes.forEach(w => w.life--); wakes = wakes.filter(w => w.life > 0);
  if (sim.inLift && !sim._liftWas) { addPop(trackDef.id === 'bigair' ? 'CANYON WIND!' : 'SEA WIND!', '#ffe0b2', 80, 1.2); Haptics.hit('land', 0.25); Sound.noise(1.6, 0.07, 400); }   // the updraft catches you
  sim._liftWas = sim.inLift;
  // continuous buzz: locked brakes on the ground, jetpack thrust, skimming water
  const onGround = sim.contact[0] || sim.contact[1];
  if (sim.bottomed === 7) Haptics.hit('bottom');
  if (!sim.crashed && !sim.finished && r.brake > 0.5 && onGround && sim.speed > 1.2) Haptics.hold(0.55 * Math.min(1, sim.speed / 4), 'brake');
  else if (sim.jetOn) Haptics.hold(0.35, 'jet');
  else if ((sim.skim[0] && sim.contact[0]) || (sim.skim[1] && sim.contact[1])) Haptics.hold(0.3, 'water');
  else Haptics.hold(0);
  if (sim.crashed) updateDebris(debris, groundY);
  Sound.engine(sim.speed, sim.crashed || sim.finished ? 0 : sim.gas, sim.airF > 0, BIKES[bikeIdx].style === 'electric', true);
}
let myPage = 0, myLevel = null;
let climbTop = 0, finishAt = 0, airTipShown = false, wakeLock = null, wakes = [], tricks = { pts: 0, perfect: 0, pending: 0 };

// ---------------- menus ----------------
// a screen = rows the stick / arrows move between. Every row can be tapped too.
let screen = null, focus = 0, hits = [], setup = null, calib = null;
function openScreen(name) {
  state = name; focus = 0; screen = SCREENS[name](); setup = null; Haptics.hold(0); Haptics.stopAll();
  if (name !== 'ride') Sound.engine(0, 0, false, false, false);
  if (name === 'title') Sound.music(null);
}
let recBike = null;   // the RECORDS screen: one bike's board, or all of them
function stepRecBike(d) { const ids = [null, ...BIKES.map(b => b.id)]; recBike = ids[(ids.indexOf(recBike) + d + ids.length) % ids.length]; }
const SCREENS = {
  title: () => ({ title: 'THROTTLE BOTS', sub: 'BETA · BUILD ' + BUILD, rows: [
    { label: 'RIDE', ok: () => openScreen('track') },
    { label: 'COUCH RACE (1 SCREEN, 4 RIDERS)', ok: () => Couch.open() },
    { label: 'RACE FRIENDS', ok: () => openScreen('race') },
    { label: 'MY LEVELS & EDITOR', ok: () => { myPage = 0; openScreen('mylevels'); } },
    { label: 'CONTROLLER SETUP', ok: () => openScreen('setup') },
    { label: 'TOUCH & TILT (iPad / phone)', ok: () => openScreen('tilt') },
    { label: 'VIBRATION & RUMBLE', ok: () => openScreen('haptics') },
    { label: 'RECORDS', ok: () => openScreen('records') },
    { label: () => 'SOUND MIXER' + (Sound.muted ? ': OFF' : ''), ok: () => openScreen('mixer') },
    { label: () => 'SKY: ' + (window.SKYFX && SKYFX.on ? 'SHADER' : 'CLASSIC'), ok: () => window.SKYFX && SKYFX.set(!SKYFX.on) }
  ] }),
  track: () => ({ title: 'PICK A TRACK', back: () => openScreen('title'), rows: [
    { carousel: 'track', label: () => TRACKS[trackIdx].name, left: () => { loadTrack(trackIdx >= BASE_TRACKS ? 0 : (trackIdx + BASE_TRACKS - 1) % BASE_TRACKS); }, right: () => { loadTrack(trackIdx >= BASE_TRACKS ? 0 : (trackIdx + 1) % BASE_TRACKS); }, ok: () => openScreen('rider') },
    { label: 'NEXT ➜', ok: () => openScreen('rider') }
  ] }),
  rider: () => ({ title: 'WHO\'S RIDING?', back: () => openScreen('track'), rows: [
    { carousel: 'rider', label: () => RIDERS[riderIdx].name, left: () => { riderIdx = (riderIdx + RIDERS.length - 1) % RIDERS.length; }, right: () => { riderIdx = (riderIdx + 1) % RIDERS.length; }, ok: () => openScreen('bike') },
    { label: 'NEXT ➜', ok: () => openScreen('bike') }
  ] }),
  bike: () => ({ title: 'PICK A BIKE', back: () => openScreen('rider'), rows: [
    { carousel: 'bike', label: () => BIKES[bikeIdx].name, left: () => { bikeIdx = (bikeIdx + BIKES.length - 1) % BIKES.length; }, right: () => { bikeIdx = (bikeIdx + 1) % BIKES.length; }, ok: () => startRide() },
    { label: 'TUNE SUSPENSION', ok: () => openScreen('tune') },
    { label: () => 'GHOSTS & REPLAYS (' + ghostLabel() + ')', ok: () => openScreen('ghostmenu'), left: () => cycleGhosts(-1), right: () => cycleGhosts(1) },
    { label: () => 'KID ASSIST: ' + (assist ? 'ON (stays upright)' : 'OFF'), ok: () => { assist = !assist; }, left: () => { assist = !assist; }, right: () => { assist = !assist; } },
    { label: 'RIDE! ➜', ok: () => startRide() }
  ] }),
  tune: () => ({ title: 'TUNE SUSPENSION', sub: () => BIKES[bikeIdx].name, back: () => openScreen('bike'), compact: true, preview: drawTunePreview, rows: [
    ...TUNE_KEYS.map(([k, n, lo, hi]) => ({ label: () => { const v = tuneOf(BIKES[bikeIdx].id)[k]; return `${n}  ◀ ${'▮'.repeat(v)}${'▯'.repeat(9 - v)} ▶`; },
      left: () => setTune(BIKES[bikeIdx].id, k, tuneOf(BIKES[bikeIdx].id)[k] - 1), right: () => setTune(BIKES[bikeIdx].id, k, tuneOf(BIKES[bikeIdx].id)[k] + 1),
      ok: () => setTune(BIKES[bikeIdx].id, k, tuneOf(BIKES[bikeIdx].id)[k] % 9 + 1), lo, hi })),
    { label: 'RESET TO STOCK', ok: () => { delete tunes[BIKES[bikeIdx].id]; Store.set('tune', tunes); tuneDemo = null; addPop('STOCK SETTINGS', '#80deea', 50, 0.8); } },
    { label: 'TEST RIDE ➜', ok: () => startRide() }
  ] }),
  ghostmenu: () => { let armed = null; const tn = () => TRACKS[trackIdx].name; return { title: 'REPLAYS & GHOSTS', sub: () => tn() + ' · clearing ghosts keeps your times and medals', back: () => openScreen('bike'), rows: [
    { label: () => 'GHOSTS RIDING: ◀ ' + ghostLabel() + ' ▶', ok: () => cycleGhosts(1), left: () => cycleGhosts(-1), right: () => cycleGhosts(1) },
    { label: () => 'WATCH THE TRACK RECORD' + (loadGhost(trackDef.id) ? ' ▶' : ' (none yet)'), ok: () => { const g = loadGhost(trackDef.id); if (g) startReplay(g, 'TRACK RECORD', () => openScreen('ghostmenu')); } },
    { label: () => 'WATCH ' + RIDERS[riderIdx].name + '\'S BEST' + (riderGhost(trackDef.id, RIDERS[riderIdx].id) ? ' ▶' : ' (none yet)'), ok: () => { const g = riderGhost(trackDef.id, RIDERS[riderIdx].id); if (g) startReplay(g, RIDERS[riderIdx].name + '\'S BEST', () => openScreen('ghostmenu')); } },
    { label: () => armed === 'one' ? 'PRESS AGAIN TO DELETE ' + tn() + ' GHOSTS' : 'CLEAR GHOSTS ON ' + tn(), ok: () => { if (armed !== 'one') { armed = 'one'; return; } armed = null; clearGhosts(trackDef.id); addPop('GHOSTS CLEARED: ' + tn(), '#76ff03', 80, 0.8); } },
    { label: () => armed === 'all' ? 'PRESS AGAIN TO DELETE EVERY GHOST' : 'CLEAR GHOSTS ON EVERY TRACK', ok: () => { if (armed !== 'all') { armed = 'all'; return; } armed = null; clearGhosts(null); addPop('ALL GHOSTS CLEARED', '#76ff03', 80, 0.8); } },
    { label: 'BACK', ok: () => openScreen('bike') }
  ] }; },
  mylevels: () => {
    const all = myLevels().sort((a, b) => b.made - a.made), per = 5, pages = Math.max(1, Math.ceil(all.length / per)); myPage = Math.min(myPage, pages - 1);
    const shown = all.slice(myPage * per, myPage * per + per);
    return { title: 'MY LEVELS', sub: all.length ? (all.length + ' LEVEL' + (all.length > 1 ? 'S' : '') + (pages > 1 ? ' · PAGE ' + (myPage + 1) + '/' + pages : '')) : 'BUILD YOUR OWN TRACK', back: () => openScreen('title'), rows: [
      { label: '+ NEW LEVEL', ok: () => openEditor(newLevel()) },
      ...shown.map(L => ({ label: L.name + (L.gold ? '  ·  ' + fmt(L.gold) : ''), ok: () => { myLevel = L.id; openScreen('mylevel'); } })),
      { label: 'IMPORT A SHARE CODE', ok: () => { const c = prompt('Paste a level share code:'); if (!c) return; const L = levelFromCode(c); if (!L) { addPop('THAT CODE DIDN\'T WORK', '#ff8a80', 90, 0.9); return; } storeLevel(L); addPop('IMPORTED: ' + L.name, '#76ff03', 90, 0.9); openScreen('mylevels'); } },
      ...(pages > 1 ? [{ label: '◀ PAGE ' + (myPage + 1) + ' / ' + pages + ' ▶', ok: () => { myPage = (myPage + 1) % pages; openScreen('mylevels'); }, left: () => { myPage = (myPage + pages - 1) % pages; openScreen('mylevels'); }, right: () => { myPage = (myPage + 1) % pages; openScreen('mylevels'); } }] : []),
      { label: 'BACK', ok: () => openScreen('title') }
    ] };
  },
  mylevel: () => {
    const L = () => myLevels().find(x => x.id === myLevel); let armed = false;
    return { title: L() ? L().name : 'LEVEL', sub: () => { const l = L(); return l ? l.pieces.length + ' PIECES' + (l.gold ? ' · GOLD ' + fmt(l.gold) : ' · RIDE IT TO SET THE MEDALS') : ''; }, back: () => openScreen('mylevels'), rows: [
      { label: 'RIDE ➜', ok: () => { const l = L(); if (!l) return; loadCustom(l); editingTest = false; openScreen('rider'); } },
      { label: 'EDIT', ok: () => { const l = L(); if (l) openEditor(l); } },
      { label: 'COPY SHARE CODE', ok: () => { const l = L(); if (!l) return; const c = levelCode(l); if (copyText(c)) addPop('SHARE CODE COPIED', '#76ff03', 80, 0.9); else prompt('Share code (copy it):', c); } },
      { label: 'DUPLICATE', ok: () => { const l = L(); if (!l) return; const c = JSON.parse(JSON.stringify(l)); c.id = Date.now().toString(36); c.name = (l.name + ' COPY').slice(0, 28); delete c.gold; delete c.silver; storeLevel(c); addPop('DUPLICATED', '#76ff03', 70, 0.9); openScreen('mylevels'); } },
      { label: () => armed ? 'PRESS AGAIN TO DELETE IT' : 'DELETE', ok: () => { if (!armed) { armed = true; return; } saveLevels(myLevels().filter(x => x.id !== myLevel)); clearGhosts('my_' + myLevel); openScreen('mylevels'); } },
      { label: 'BACK', ok: () => openScreen('mylevels') }
    ] };
  },
  pause: () => ({ title: 'PAUSED', back: () => { state = 'ride'; }, rows: [
    { label: 'RESUME', ok: () => { state = 'ride'; } },
    { label: 'RESTART', ok: () => startRide() },
    ...(editingTest && ED ? [{ label: '✎ BACK TO EDITOR', ok: () => { state = 'editor'; editingTest = false; edRebuild(false); } }] : []),
    { label: 'CHANGE RIDER', ok: () => openScreen('rider') },
    { label: 'QUIT TO MENU', ok: () => openScreen('title') }
  ] }),
  results: () => ({ title: 'RESULTS', back: () => openScreen('title'), rows: [
    ...(editingTest && ED ? [{ label: '✎ BACK TO EDITOR', ok: () => { state = 'editor'; editingTest = false; edRebuild(false); } }] : []),
    { label: 'NEXT RIDER ➜', ok: () => openScreen('rider') },
    { label: 'WATCH REPLAY ▶', ok: () => lastRun && startReplay(lastRun, 'YOUR RUN', () => openScreen('results')) },
    { label: 'RIDE AGAIN', ok: () => startRide() },
    { label: 'CHANGE TRACK', ok: () => openScreen('track') },
    { label: 'MENU', ok: () => openScreen('title') }
  ] }),
  records: () => ({ title: 'RECORDS', back: () => openScreen('title'), rows: [
    { carousel: 'records', label: () => TRACKS[trackIdx].name, left: () => loadTrack(trackIdx >= BASE_TRACKS ? 0 : (trackIdx + BASE_TRACKS - 1) % BASE_TRACKS), right: () => loadTrack(trackIdx >= BASE_TRACKS ? 0 : (trackIdx + 1) % BASE_TRACKS) },
    { label: () => 'BIKE: ◀ ' + (recBike ? BIKES.find(b => b.id === recBike).name : 'ALL BIKES') + ' ▶', left: () => stepRecBike(-1), right: () => stepRecBike(1), ok: () => stepRecBike(1) },
    { label: 'BACK', ok: () => openScreen('title') }
  ] }),
  haptics: () => ({ title: 'VIBRATION & RUMBLE', sub: () => Haptics.status(), back: () => openScreen('title'), rows: [
    { label: () => 'VIBRATION: ' + (Haptics.cfg.on ? 'ON' : 'OFF'), ok: () => Haptics.set('on', !Haptics.cfg.on), left: () => Haptics.set('on', !Haptics.cfg.on), right: () => Haptics.set('on', !Haptics.cfg.on) },
    { label: () => 'STRENGTH: ' + ['', 'LIGHT', 'MEDIUM', 'STRONG'][Haptics.cfg.strength] + '  ◀ ▶', left: () => Haptics.set('strength', Math.max(1, Haptics.cfg.strength - 1)), right: () => Haptics.set('strength', Math.min(3, Haptics.cfg.strength + 1)), ok: () => Haptics.set('strength', Haptics.cfg.strength % 3 + 1) },
    { label: 'TEST IT', ok: () => Haptics.test() },
    { label: 'BACK', ok: () => openScreen('title') }
  ] }),
  tilt: () => ({ title: 'TOUCH & TILT', sub: () => Input.tilt.mode === 'wheel' ? 'turn the iPad like a steering wheel to lean' : 'tip the top of the iPad away to lean forward, toward you to lean back', back: () => openScreen('title'), compact: true, preview: drawTiltPreview, rows: [
    { label: () => 'TILT TO LEAN: ' + (Input.tilt.on ? 'ON' : 'OFF'), ok: () => toggleTilt(), left: () => toggleTilt(), right: () => toggleTilt() },
    { label: () => 'STYLE: ' + (Input.tilt.mode === 'wheel' ? 'STEERING WHEEL' : 'TIP FRONT / BACK'), ok: () => Input.tiltSet('mode', Input.tilt.mode === 'wheel' ? 'pitch' : 'wheel'), left: () => Input.tiltSet('mode', Input.tilt.mode === 'wheel' ? 'pitch' : 'wheel'), right: () => Input.tiltSet('mode', Input.tilt.mode === 'wheel' ? 'pitch' : 'wheel') },
    { label: () => `FULL LEAN AT ${Input.tilt.sens}°  ◀ ▶`, left: () => Input.tiltSet('sens', clamp(Input.tilt.sens - 5, 10, 45)), right: () => Input.tiltSet('sens', clamp(Input.tilt.sens + 5, 10, 45)), ok: () => Input.tiltSet('sens', Input.tilt.sens >= 45 ? 10 : Input.tilt.sens + 5), lo: 'twitchy', hi: 'gentle' },
    { label: () => 'DIRECTION: ' + (Input.tilt.invert ? 'FLIPPED' : 'NORMAL'), ok: () => Input.tiltSet('invert', !Input.tilt.invert), left: () => Input.tiltSet('invert', !Input.tilt.invert), right: () => Input.tiltSet('invert', !Input.tilt.invert) },
    { label: 'CENTRE HERE', ok: () => { Input.tiltCenter(); addPop('CENTRED', '#76ff03', 40, 0.8); } },
    { label: 'TEST RIDE: WHEELIE PARK ➜', ok: () => { loadTrack(TRACKS.findIndex(t => t.mode === 'wheelie')); startRide(); } }
  ] }),
  mixer: () => ({ title: 'SOUND MIXER', back: () => openScreen('title'), rows: [
    { label: () => `MUSIC    ${'▮'.repeat(Sound.mix.music)}${'▯'.repeat(10 - Sound.mix.music)}  ◀ ▶`, left: () => { Sound.setMix('music', Sound.mix.music - 1); mixTest('music'); }, right: () => { Sound.setMix('music', Sound.mix.music + 1); mixTest('music'); }, ok: () => { Sound.setMix('music', Sound.mix.music >= 10 ? 0 : Sound.mix.music + 1); mixTest('music'); }, lo: 'off', hi: 'loud' },
    { label: () => `ENGINE   ${'▮'.repeat(Sound.mix.engine)}${'▯'.repeat(10 - Sound.mix.engine)}  ◀ ▶`, left: () => { Sound.setMix('engine', Sound.mix.engine - 1); mixTest('engine'); }, right: () => { Sound.setMix('engine', Sound.mix.engine + 1); mixTest('engine'); }, ok: () => { Sound.setMix('engine', Sound.mix.engine >= 10 ? 0 : Sound.mix.engine + 1); mixTest('engine'); }, lo: 'off', hi: 'loud' },
    { label: () => `EFFECTS  ${'▮'.repeat(Sound.mix.fx)}${'▯'.repeat(10 - Sound.mix.fx)}  ◀ ▶`, left: () => { Sound.setMix('fx', Sound.mix.fx - 1); mixTest('fx'); }, right: () => { Sound.setMix('fx', Sound.mix.fx + 1); mixTest('fx'); }, ok: () => { Sound.setMix('fx', Sound.mix.fx >= 10 ? 0 : Sound.mix.fx + 1); mixTest('fx'); }, lo: 'off', hi: 'loud' },
    { label: () => 'ALL SOUND: ' + (Sound.muted ? 'OFF' : 'ON'), ok: () => Sound.toggle() },
    { label: 'BACK', ok: () => openScreen('title') }
  ] }),
  setup: () => ({ title: 'CONTROLLER SETUP', back: () => openScreen('title'), rows: [
    { label: 'START SETUP', ok: () => beginSetup() },
    { label: 'FIX STICK DRIFT (hands off!)', ok: () => { const p = Input.pads()[0]; if (!p) { addPop('NO CONTROLLER FOUND', '#ff5252', 70, 0.8); return; } Input.calibrate(p); calib = { pad: p.index, done: 0 }; } },
    { label: () => `STICK DEAD ZONE: ${Math.round(Input.deadZone * 100)}%  ◀ ▶`, left: () => Input.setDeadZone(Input.deadZone - 0.05), right: () => Input.setDeadZone(Input.deadZone + 0.05), ok: () => Input.setDeadZone(Input.deadZone >= 0.6 ? 0.1 : Input.deadZone + 0.05), lo: 'twitchy', hi: 'steady' },
    { label: () => 'LEAN WITH: ' + (Input.stickLean ? 'STICK + D-PAD' : 'D-PAD ONLY'), ok: () => Input.setStickLean(!Input.stickLean), left: () => Input.setStickLean(!Input.stickLean), right: () => Input.setStickLean(!Input.stickLean) },
    { label: 'RESET TO DEFAULT', ok: () => { const p = Input.pads()[0]; if (p) { Input.clearMap(p.id); addPop('CONTROLLER RESET', '#80deea', 60, 0.8); } } },
    { label: 'BACK', ok: () => openScreen('title') }
  ] })
};

// a little taste of the channel you just changed: a rev for the engine, a blip for effects
function mixTest(k) {
  Sound.init();
  if (k === 'fx') Sound.blip(880, 0.12, 'triangle', 0.08);
  if (k === 'engine') { mixRev = 50; }
}
let mixRev = 0;
async function toggleTilt() {
  if (Input.tilt.on) { Input.tiltSet('on', false); return; }
  const r = await Input.tiltEnable();
  if (r !== 'ok') addPop('TILT NOT ALLOWED: CHECK SAFARI MOTION SETTINGS', '#ff5252', 140, 0.7);
  else setTimeout(() => { if (!Input.tiltOK) addPop('NO TILT SENSOR FOUND ON THIS DEVICE', '#ff8a65', 140, 0.7); }, 1500);
}
function drawTiltPreview(x, y, w, h) {
  const cx = x + w / 2, cy = y + h / 2 + 6, on = Input.tilt.on, v = on ? Input.tiltLean() : 0;
  // a little iPad that turns with the lean
  ctx.save(); ctx.translate(cx - w * 0.22, cy);
  if (Input.tilt.mode === 'wheel') {
    ctx.rotate(v * Input.tilt.sens * Math.PI / 180);
    ctx.fillStyle = '#263238'; rr(-52, -34, 104, 68, 9); ctx.fill(); ctx.strokeStyle = '#80deea'; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = '#4fb3d9'; rr(-44, -27, 88, 54, 4); ctx.fill();
  } else {   // side view: the iPad tipping, with you on the left
    text('YOU', -70, 6, 11, '#8a8fa8');
    ctx.rotate(v * Input.tilt.sens * Math.PI / 180);
    ctx.fillStyle = '#263238'; rr(-5, -40, 10, 80, 4); ctx.fill(); ctx.strokeStyle = '#80deea'; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = '#4fb3d9'; ctx.fillRect(-7, -34, 3, 68);
  }
  ctx.restore();
  text('BACK', cx + 20, cy - 26, 11, '#8a8fa8', 'left'); text('FWD', cx + w * 0.42, cy - 26, 11, '#8a8fa8', 'right');
  const bx = cx + 20, bw = w * 0.42 - 20;
  ctx.fillStyle = '#2a2140'; ctx.fillRect(bx, cy - 6, bw, 10); ctx.fillStyle = '#5a4a7a'; ctx.fillRect(bx + bw / 2 - 1, cy - 12, 2, 22);
  ctx.fillStyle = Math.abs(v) > 0.98 ? '#ffd740' : '#76ff03'; ctx.beginPath(); ctx.arc(bx + bw / 2 + v * bw / 2, cy - 1, 8, 0, 7); ctx.fill();
  text(!on ? 'tilt is off: tap TILT TO LEAN' : (Input.tiltOK ? 'move it: the dot should follow. Wrong way? flip DIRECTION' : 'waiting for the motion sensor...'), cx, y + h - 12, 11, on && Input.tiltOK ? '#e0e0e0' : '#ff8a65', 'center', false);
}

// ---- controller setup: press the button you want for each action ----
const SETUP_STEPS = [['gas', 'GAS'], ['brake', 'BRAKE'], ['fwd', 'LEAN FORWARD'], ['back', 'LEAN BACK'], ['cp', 'BACK TO CHECKPOINT'], ['pause', 'PAUSE']];
function beginSetup() {
  const p = Input.pads()[0];
  if (!p) { addPop('NO CONTROLLER FOUND', '#ff5252', 90, 0.8); addPop('PRESS A BUTTON ON IT FIRST', '#ffffff', 90, 0.7); return; }
  setup = { pad: p.index, id: p.id, step: 0, map: {}, wait: 20 }; Input.resetCapture(p);
}
function setupUpdate() {
  const gp = Input.pads().find(g => g.index === setup.pad);
  if (!gp) { setup = null; addPop('CONTROLLER DISCONNECTED', '#ff5252', 90, 0.8); return; }
  if (setup.wait > 0) { setup.wait--; if (setup.wait === 0) Input.resetCapture(gp); return; }
  if (setup.release) { if (!Input.anyHeld(gp)) { setup.release = false; Input.resetCapture(gp); } return; }
  const got = Input.captureFrom(gp);
  if (!got) return;
  const [key] = SETUP_STEPS[setup.step];
  setup.map[key] = [got];
  Sound.blip(880, 0.08);
  setup.step++; setup.release = true;
  if (setup.step >= SETUP_STEPS.length) {
    // keep the d-pad as a backup for leaning, and the stick as a backup if they picked buttons
    const m = setup.map;
    m.fwd.push({ t: 'b', i: 15 }); m.back.push({ t: 'b', i: 14 });
    Input.saveMap(setup.id, m); setup.done = 90;
  }
}

function menuUpdate(inp) {
  if (calib) {
    const gp = Input.pads().find(g => g.index === calib.pad);
    if (!gp) { calib = null; addPop('CONTROLLER DISCONNECTED', '#ff5252', 90, 0.8); return; }
    calib.k = Input.calibStep(gp); if (calib.k >= 1) { calib = null; addPop('STICKS CALIBRATED: DRIFT IGNORED', '#76ff03', 100, 0.9); Haptics.hit('tap'); }
    return;
  }
  if (setup && !setup.done) { setupUpdate(); if (inp.nav.back && Input.isTouch) setup = null; return; }
  if (setup && setup.done) { if (--setup.done <= 0) { setup = null; addPop('CONTROLLER SAVED!', '#76ff03', 80, 1); } return; }
  const rows = screen.rows, n = inp.nav;
  if (n.up) { focus = (focus + rows.length - 1) % rows.length; Sound.blip(440, 0.04); }
  if (n.down) { focus = (focus + 1) % rows.length; Sound.blip(440, 0.04); }
  const row = rows[focus];
  if (n.left && row.left) { row.left(); Sound.blip(520, 0.05); }
  if (n.right && row.right) { row.right(); Sound.blip(620, 0.05); }
  if (mixRev > 0) { mixRev--; Sound.engine(2 + (50 - mixRev) * 0.08, mixRev > 10 ? 1 : 0, false, false, mixRev > 0); }
  if (n.ok && row.ok && frame > menuLock) { menuLock = frame + 12; Sound.init(); Sound.blip(780, 0.07); row.ok(); }
  if (n.back && screen.back) { Sound.blip(300, 0.06); screen.back(); }
  for (const tp of inp.taps) {
    for (const h of hits) if (tp.x >= h.x && tp.x <= h.x + h.w && tp.y >= h.y && tp.y <= h.y + h.h) { Sound.init(); Sound.blip(700, 0.05); h.fn(); break; }
  }
}
let menuLock = 0;

// how far up the background layers sit. Normally straight from the camera height; on a giant descent (Drop Zone)
// the scenery mostly follows the slope you're on, so the mountains stay in view all the way down
let sceneRef = null;
function camYP() {
  if (!M || !(M.vterm || M.lips)) return -cam.y - 200;   // (tracks built with big landers drop a long way too)
  const gx = cam.x + W / SC * 0.4, gy = groundY(gx);
  if (isFinite(gy)) sceneRef = sceneRef == null ? gy : sceneRef + (gy - sceneRef) * 0.02;
  return clamp(-(cam.y - (sceneRef || 0)) - 200, -250, 520);   // (a little rise and fall as you swoop, never off the screen)
}

// ---------------- the cargo plane drop (Drop Zone's intro) ----------------
// The plane flies left; its rear ramp is on the right. Your rider rolls out the back and leaves at exactly
// where (and how fast) the real ride starts, so the hand-over is seamless. Any button skips it.
let intro = null;
const IN_EXIT = 210, PLANE_V = 8;   // frames until you leave the ramp; the plane's own speed (to the left)
function introPos() {
  const a = M.airStart, exitX = M.start + 4, my = groundY(M.start) - (BIKES[bikeIdx].wr || 18) - 1 - a.dy;   // the bike's middle when the ride takes over
  const f = intro.f, doorX = exitX - PLANE_V * (f - IN_EXIT), floorY = my + (BIKES[bikeIdx].wr || 18) + 1;
  // on the cargo floor: parked, then a hard launch down the bay (relative speed ends at the launch speed + the plane's)
  const RUN = 280, D = Math.round(2 * RUN / (M.airStart.vx + PLANE_V)), go = Math.max(0, f - (IN_EXIT - D)), rel = -RUN + Math.min(1, go / D) ** 2 * RUN;   // hits launch speed right at the door
  return { exitX, my, doorX, floorY, bikeX: doorX + rel, ramp: clamp((f - 70) / 50, 0, 1) };
}
function introUpdate(inp) {
  intro.f++;
  const n = inp.nav, P = introPos();
  if (intro.f === 120) addPop('GREEN LIGHT!', '#76ff03', 70, 1.2);
  if (intro.f > 150 && intro.f < IN_EXIT) Sound.engine(6, 1, false, BIKES[bikeIdx].style === 'electric', true);
  const skip = intro.f > 20 && (n.ok || n.back || inp.taps.length);
  if (intro.f >= IN_EXIT || skip) {
    const a = M.airStart; sim.launch(a.dy, a.vx, a.vy); state = 'ride'; intro = null;
    addPop('SEND IT!', '#ffd740', 70, 1.3); Sound.noise(0.6, 0.16, 900); Haptics.hit('big');
  }
}
function drawPlane(P, t) {
  const x = P.doorX, y = P.floorY;
  ctx.save(); ctx.translate(x, y);
  // wing + engines behind the fuselage
  ctx.fillStyle = '#5d6670'; ctx.beginPath(); ctx.moveTo(-330, -100); ctx.lineTo(-170, -110); ctx.lineTo(-120, -96); ctx.lineTo(-300, -88); ctx.closePath(); ctx.fill();
  for (const ex of [-300, -220]) { ctx.fillStyle = '#4a525b'; rr(ex - 22, -122, 52, 18, 6); ctx.fill(); ctx.fillStyle = 'rgba(220,230,240,0.35)'; ctx.beginPath(); ctx.ellipse(ex - 24, -113, 3, 30 + 8 * Math.sin(t * 0.9 + ex), 0, 0, 7); ctx.fill(); }
  // fuselage (nose on the left, the tail sweeping up over the open rear)
  const g = ctx.createLinearGradient(0, -150, 0, 26); g.addColorStop(0, '#9aa4ae'); g.addColorStop(0.6, '#6f7983'); g.addColorStop(1, '#4b535c');
  ctx.fillStyle = g; ctx.beginPath();
  ctx.moveTo(-520, -40); ctx.quadraticCurveTo(-540, -120, -470, -138); ctx.lineTo(-60, -140); ctx.lineTo(60, -150); ctx.lineTo(150, -250); ctx.lineTo(190, -250);
  ctx.lineTo(170, -140); ctx.lineTo(20, -96); ctx.lineTo(8, 0); ctx.lineTo(0, 26); ctx.lineTo(-440, 26); ctx.quadraticCurveTo(-505, 20, -520, -40); ctx.closePath(); ctx.fill();
  // the open cargo bay (dark, lit red), cut into the back of the fuselage
  ctx.fillStyle = '#16121c'; ctx.beginPath(); ctx.moveTo(-300, -92); ctx.lineTo(4, -92); ctx.lineTo(8, 0); ctx.lineTo(-300, 0); ctx.closePath(); ctx.fill();
  ctx.fillStyle = `rgba(255,40,40,${0.25 + 0.15 * Math.sin(t * 0.15)})`; ctx.fillRect(-300, -92, 304, 92);
  ctx.fillStyle = t % 40 < 20 && intro && intro.f > 120 ? '#76ff03' : '#ff1744'; ctx.beginPath(); ctx.arc(-20, -80, 5, 0, 7); ctx.fill();   // jump light: red, then green
  ctx.fillStyle = '#2b2f36'; ctx.fillRect(-300, 0, 308, 5);   // the cargo floor
  // cockpit windows, a stripe, the tail beacon
  ctx.fillStyle = '#1d2a36'; for (let k = 0; k < 3; k++) { ctx.beginPath(); ctx.moveTo(-505 + k * 22, -100); ctx.lineTo(-486 + k * 22, -116); ctx.lineTo(-470 + k * 22, -116); ctx.lineTo(-480 + k * 22, -100); ctx.fill(); }
  ctx.fillStyle = 'rgba(255,255,255,0.12)'; ctx.fillRect(-440, -60, 140, 6);
  ctx.fillStyle = t % 50 < 6 ? '#ff5252' : '#5a2020'; ctx.beginPath(); ctx.arc(180, -254, 5, 0, 7); ctx.fill();
  // the rear ramp, hinged at the floor: swings from shut (up) to open (sloping down behind)
  const a = -Math.PI / 2 * (1 - P.ramp) + 0.32 * P.ramp;
  ctx.save(); ctx.translate(8, 2); ctx.rotate(a); ctx.fillStyle = '#5a636c'; ctx.fillRect(0, -4, 110, 10); ctx.fillStyle = '#ffd740'; for (let k = 10; k < 110; k += 24) ctx.fillRect(k, -4, 10, 3); ctx.restore();
  ctx.restore();
}

// ---------------- weather: each tropical track gets its own time of day ----------------
// sky = which shader sky; tint = a wash over the scenery (only where something is drawn); rain = 0..1; bolts = lightning chance per frame
const WEATHER = {
  palm:    { sky: 'morning',   tint: 'rgba(255,225,195,0.10)' },
  terrace: { sky: 'rain',      tint: 'rgba(55,65,80,0.24)', rain: 0.55 },
  rock:    { sky: 'golden',    tint: 'rgba(255,160,70,0.13)' },
  water:   { sky: 'storm',     tint: 'rgba(28,34,52,0.30)', rain: 0.35, bolts: 0.0035 },
  jet:     { sky: 'storm',     tint: 'rgba(22,26,44,0.36)', rain: 0.9, bolts: 0.007 },
  tiers:   { sky: 'afterrain', tint: 'rgba(255,140,110,0.12)' },
  drop:    { sky: 'snownight', tint: 'rgba(25,40,90,0.42)' },
  skip:    { sky: 'sunset', tint: 'rgba(255,130,90,0.13)', glitter: true }
};
const wx = () => WEATHER[trackDef.id] || trackDef.wx || null;
window.SKYFX_THEME = () => (wx() && wx().sky) || trackDef.theme;
let flash = 0, boltX = 0.5, drops = [];
window.SKYFX_FLASH = [0, 0.5];
function weatherUpdate() {
  const w = wx();
  if (w && w.bolts && flash < 0.05 && Math.random() < w.bolts) {
    flash = 1; boltX = 0.15 + Math.random() * 0.7;
    const far = 250 + Math.random() * 900;   // thunder rolls in a moment later
    setTimeout(() => { if (state === 'ride' || state === 'replay') Sound.noise(1.4, 0.22, 150); }, far);
  }
  flash = flash > 0.05 ? flash * (Math.random() < 0.12 ? 1.25 : 0.88) : 0;   // decays with a flicker or two
  flash = Math.min(1, flash);
  window.SKYFX_FLASH[0] = flash; window.SKYFX_FLASH[1] = boltX;
}
function drawWeather() {
  const w = wx(); if (!w) return;
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  if (w.tint) { ctx.globalCompositeOperation = 'source-atop'; ctx.fillStyle = w.tint; ctx.fillRect(0, 0, W, H); ctx.globalCompositeOperation = 'source-over'; }
  if (w.rain) {
    const want = Math.round(w.rain * 170);
    while (drops.length < want) drops.push({ x: Math.random() * W, y: Math.random() * H, l: 10 + Math.random() * 14, v: 13 + Math.random() * 7 });
    drops.length = want;
    ctx.strokeStyle = 'rgba(210,225,245,0.35)'; ctx.lineWidth = 1.2; ctx.beginPath();
    for (const d of drops) {
      d.y += d.v; d.x -= d.v * 0.22;
      if (d.y > H) { d.y = -20; d.x = Math.random() * (W + 80); }
      ctx.moveTo(d.x, d.y); ctx.lineTo(d.x + d.l * 0.22, d.y - d.l);
    }
    ctx.stroke();
  }
  if (flash > 0.05) { ctx.fillStyle = `rgba(215,225,255,${flash * 0.28})`; ctx.fillRect(0, 0, W, H); }
}

// ---------------- drawing ----------------
function drawWorld(followSim) {
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  const rv = state === 'replay' && replay ? replay.view : null;
  if (Couch.shot) { cam.x = Couch.shot.x; cam.y = Couch.shot.y; }
  else if (state === 'editor' && ED) { cam.x = ED.cx; cam.y = ED.cy; }   // the level editor drives the camera itself
  else if (state === 'intro' && intro) {
    const P = introPos(); cam.x += (P.doorX - W / SC * 0.6 - cam.x) * (intro.f < 2 ? 1 : 0.12); cam.y += (P.my - H / SC * 0.5 - cam.y) * (intro.f < 2 ? 1 : 0.12);
  } else if (rv) {
    const mx = (rv.R.x + rv.F.x) / 2, my = (rv.R.y + rv.F.y) / 2;
    const tx = mx - W / SC * 0.36 + Math.max(-60, Math.min(160, (rv.vx || 0) * 22)), ty = my - H / SC * 0.56;
    cam.x += (tx - cam.x) * 0.1; cam.y += (ty - cam.y) * 0.08;
  } else if (followSim) {
    const m = sim.mid(), vx = sim.p[0].x - sim.p[0].px;
    const tx = m.x - W / SC * 0.36 + Math.max(-60, Math.min(160, vx * 22)), ty = m.y - H / SC * 0.56;
    cam.x += (tx - cam.x) * 0.1; cam.y += (ty - cam.y) * 0.08;
  } else {
    // menus: slow scenic pan along the track
    const span = M.finish + 400, x = (frame * 0.7) % span - 300, gy = groundY(x + W / SC * 0.4);
    cam.x = x; cam.y += ((isFinite(gy) ? gy : 0) - H / SC * 0.6 - cam.y) * 0.03;
  }
  theme.sky(frame); theme.far(frame); theme.mid(frame); if (theme.near) theme.near(frame);
  ctx.save(); ctx.scale(SC, SC); ctx.translate(-cam.x, -cam.y);
  for (const g of M.gaps) if (g.x2 > cam.x - 300 && g.x1 < cam.x + W / SC + 300) drawWaterfall(g, frame);
  drawPonds(frame);
  drawTerrain(frame); drawDecor(frame); drawLandmarks(frame, sim && followSim ? sim.cpIdx : 0);
  drawSkyRoute(frame, sim && followSim ? sim.t : frame, sim && followSim ? sim.ringsGot : null);
  drawProps(frame);
  drawLift(frame);
  drawWakes(wakes);
  for (const p of parts) { if (p.streak) { ctx.strokeStyle = p.col; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x + 30, p.y); ctx.stroke(); continue; } ctx.globalAlpha = Math.max(0, p.life / p.max); ctx.fillStyle = p.col; ctx.beginPath(); ctx.arc(p.x, p.y, p.sz * (1.6 - p.life / p.max * 0.6), 0, 7); ctx.fill(); }
  ctx.globalAlpha = 1;
  if (followSim) {
    for (const gh of ghosts) {
      const gv = ghostView(gh, sim.t), gr = RIDERS.find(r => r.id === gh.rider) || RIDERS[0], gb = BIKES.find(b => b.id === gh.bike) || BIKES[0];
      const lead = ghost && gh.rider === ghost.rider && gh.t === ghost.t, mine = gh.rider === RIDERS[riderIdx].id;
      if (!gv.crashed && !gv.done) drawRig(gv, gr, gb, frame, { ghost: true, tag: (lead ? '★ ' : '') + gr.name + (mine ? ' (YOUR BEST)' : '') });
    }
    Race.draw(frame);
    drawRig(simView(sim), RIDERS[riderIdx], BIKES[bikeIdx], frame, { groundY, tag: (Race.riding ? Race.name : RIDERS[riderIdx].name) + (assist ? ' ★' : '') });
    if (sim.crashed) drawDebris(debris, RIDERS[riderIdx]);
  }
  if (Couch.shot) Couch.riders(frame);
  if (rv) drawRig(rv, replay.rider, replay.bike, frame, { groundY, tag: replay.rider.name });
  if (state === 'intro' && intro) {
    const P = introPos(), b = BIKES[bikeIdx], wb = b.wb || 70, wr = b.wr || 18, yy = P.floorY - wr - 1;
    drawPlane(P, frame);
    drawRig({ R: { x: P.bikeX - wb / 2, y: yy }, F: { x: P.bikeX + wb / 2, y: yy }, a: 0, spin: [P.bikeX / wr, P.bikeX / wr], body: 0.35, speed: 3, air: false, airF: 0, gas: intro.f > 140 ? 1 : 0, crashed: false }, RIDERS[riderIdx], b, frame, { tag: RIDERS[riderIdx].name });
  }
  if (Couch.shot) Couch.front(frame); else drawPondFront(frame);
  ctx.restore();
}
function updateFx() {
  for (const p of parts) { p.x += p.vx; p.y += p.vy; p.vy += p.g; p.life--; }
  parts = parts.filter(p => p.life > 0); if (parts.length > 500) parts.splice(0, parts.length - 500);
  popups.forEach(p => p.life--); popups = popups.filter(p => p.life > 0);
}

function uiScale() { return clamp(Math.min((H - SAFE.t - SAFE.b) / 560, (W - SAFE.l - SAFE.r) / 700), 0.7, 1.5); }
function panel(x, y, w, h, col = '#ff9100') { ctx.fillStyle = 'rgba(10,6,20,0.96)'; rr(x, y, w, h, 10); ctx.fill(); ctx.strokeStyle = col; ctx.lineWidth = 2; ctx.stroke(); }
function text(s, x, y, size, col, align = 'center', bold = true) { ctx.font = `${bold ? 'bold ' : ''}${size}px monospace`; ctx.textAlign = align; ctx.fillStyle = col; ctx.fillText(s, x, y); }
function stars(x, y, n, col) { for (let i = 0; i < 5; i++) { ctx.fillStyle = i < n ? col : '#2a2140'; rr(x + i * 22, y, 18, 9, 3); ctx.fill(); } }

function drawPreviewRig(cx, cy, s, rider, bike) {
  ctx.save(); ctx.translate(cx, cy); ctx.scale(s, s);
  const wb = bike.wb || 70, wr = bike.wr || 18;
  ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.beginPath(); ctx.ellipse(0, wr + 1, wb * 0.8, 6, 0, 0, 7); ctx.fill();
  drawRig({ R: { x: -wb / 2, y: 0 }, F: { x: wb / 2, y: 0 }, a: 0, spin: [frame * 0.05, frame * 0.05], body: Math.sin(frame * 0.03) * 0.15, speed: 2, air: false, airF: 0, gas: 1, crashed: false }, rider, bike, frame, {});
  ctx.restore();
}

function drawMenu() {
  hits = [];
  const s = uiScale(), w = (W - SAFE.l - SAFE.r) / s, h = (H - SAFE.t - SAFE.b) / s;
  ctx.save(); ctx.translate(SAFE.l, SAFE.t); ctx.scale(s, s);
  const addHit = (x, y, ww, hh, fn) => hits.push({ x: x * s + SAFE.l, y: y * s + SAFE.t, w: ww * s, h: hh * s, fn });
  // title strip
  text(screen.title, w / 2, 52, 30, '#ffd740');
  if (screen.sub) text(typeof screen.sub === 'function' ? screen.sub() : screen.sub, w / 2, 74, 11, '#ff9100');
  if (state === 'title') text('dirtbike trials starring the Spare Parts Smash robots', w / 2, 92, 12, '#e0e0e0', 'center', false);
  const pw = Math.min(640, w - 30), px = (w - pw) / 2;
  let y = state === 'title' ? 118 : (state === 'results' ? 282 : 96);
  // big preview area for picker screens
  if (screen.preview) { const ph = Math.max(110, Math.min(170, h - y - (Input.isTouch ? 64 : 50) * screen.rows.length - 30)); panel(px, y, pw, ph, '#5a4a7a'); screen.preview(px, y, pw, ph); y += ph + 10; }
  const car = screen.rows.find(r => r.carousel);
  if (car) {
    const ph = Math.max(130, Math.min(250, h - y - (Input.isTouch ? 66 : 54) * (screen.rows.length - 1) - 40));
    panel(px, y, pw, ph, focus === 0 ? '#ffd740' : '#5a4a7a');
    drawCarousel(car.carousel, px, y, pw, ph);
    // arrows
    for (const [dir, ax] of [[-1, px + 6], [1, px + pw - 46]]) {
      text(dir < 0 ? '◀' : '▶', ax + 20, y + ph / 2 + 10, 28, '#ffd740');
      addHit(ax, y, 40, ph, () => { focus = 0; dir < 0 ? car.left() : car.right(); });
    }
    addHit(px + 46, y, pw - 92, ph, () => { if (car.ok) car.ok(); });
    y += ph + 12;
  }
  const nRows = screen.rows.filter(r => !r.carousel).length, gap = Input.isTouch ? 12 : (screen.compact ? 8 : 10);
  const want = Input.isTouch ? (screen.compact ? 52 : 60) : (screen.compact ? 38 : 44);
  const rowH = clamp(Math.floor((h - y - 30) / Math.max(1, nRows) - gap), 36, want);
  screen.rows.forEach((row, i) => {
    if (row.carousel) return;
    const bw = Math.min(screen.compact ? 460 : 400, pw), bx = (w - bw) / 2, bh = rowH, on = focus === i;
    ctx.fillStyle = on ? '#ff9100' : 'rgba(20,12,36,0.85)'; rr(bx, y, bw, bh, 8); ctx.fill();
    ctx.strokeStyle = on ? '#ffd740' : '#5a4a7a'; ctx.lineWidth = 2; ctx.stroke();
    const label = typeof row.label === 'function' ? row.label() : row.label;
    text(label, w / 2, y + bh / 2 + 6, Math.min(20, Math.round(bh * 0.36)), on ? '#120a00' : '#e0e0e0');
    if (row.lo) { text(row.lo, bx + 10, y + bh / 2 + 4, 10, on ? '#3e2723' : '#8a8fa8', 'left', false); text(row.hi, bx + bw - 10, y + bh / 2 + 4, 10, on ? '#3e2723' : '#8a8fa8', 'right', false); }
    if (row.left && (row.lo || row.halves)) { addHit(bx, y, bw / 2, bh, () => { focus = i; row.left(); }); addHit(bx + bw / 2, y, bw / 2, bh, () => { focus = i; row.right(); }); }
    else addHit(bx, y, bw, bh, () => { focus = i; row.ok && row.ok(); });
    y += bh + gap;
  });
  // hints
  const hint = Input.isTouch && Input.usedTouch ? 'TAP to choose' : '◀ ▶ change · ▲ ▼ move · A / GAS ok · B / BRAKE back';
  text(hint, w / 2, h - 14, 11, '#b0a8c8', 'center', false);
  if (screen.back && Input.usedTouch) { text('◀ BACK', 56, 30, 14, '#80deea'); addHit(0, 0, 120, 50, () => screen.back()); }
  if (state === 'results') drawResultsCard(w, h);
  if (state === 'setup') drawSetupCard(w, h);
  ctx.restore();
}

function drawCarousel(kind, x, y, w, h) {
  const cx = x + w / 2;
  if (kind === 'track' || kind === 'records') {
    const d = TRACKS[trackIdx];
    text(d.name, cx, y + 40, 26, '#ffd740'); text(d.sub, cx, y + 62, 12, '#80deea');
    text(`${trackIdx + 1} / ${TRACKS.length}`, cx, y + 82, 11, '#8a8fa8');
    const b = kind === 'records' ? bikeBoard(d.id, recBike) : board(d.id);
    if (kind === 'track') {
      if (d.mode === 'flips') text(b.length ? `BEST TRICK SCORE: ${b[0].pts || 0} · ${(RIDERS.find(r => r.id === b[0].rider) || {}).name || ''}` : 'LEAN BACK OR FORWARD IN THE AIR TO FLIP', cx, y + h - 30, 13, '#e0e0e0');
      else       if (d.mode === 'wheelie') text(b.length ? `LONGEST WHEELIE: ${(b[0].wh || 0).toFixed(1)}s · ${(RIDERS.find(r => r.id === b[0].rider) || {}).name || ''}` : 'PRACTISE WHEELIES AND TABLETOPS', cx, y + h - 30, 13, '#e0e0e0');
      else       text(b.length ? `BEST: ${fmt(b[0].t)} · ${b[0].f} faults · ${(RIDERS.find(r => r.id === b[0].rider) || {}).name || ''}` : 'NO RECORD YET — BE THE FIRST!', cx, y + h - 30, 13, '#e0e0e0');
      text(d.mode === 'flips' ? '5 kickers, each bigger · land on the downslope' : d.mode === 'wheelie' ? 'long straights · rollers · 3 tabletops' : [M.checkpoints.length + ' checkpoints', M.gaps.length ? M.gaps.length + ' waterfall jump' + (M.gaps.length === 1 ? '' : 's') : '', M.ponds.length ? M.ponds.length + ' water skim' + (M.ponds.length === 1 ? '' : 's') : '', M.jetpacks.length ? 'secret jetpacks' : ''].filter(Boolean).join(' · '), cx, y + h - 12, 11, '#8a8fa8', 'center', false);
    } else {
      if (!b.length) text(recBike ? 'NO RUNS ON THIS BIKE YET' : 'NO RECORDS YET', cx, y + 130, 14, '#8a8fa8');
      b.slice(0, Math.max(3, Math.min(6, Math.floor((h - 100) / 22)))).forEach((e, i) => {
        const r = RIDERS.find(q => q.id === e.rider) || RIDERS[0], bk = BIKES.find(q => q.id === e.bike) || BIKES[0];
        const ly = y + 108 + i * 22;
        text(`${i + 1}.`, x + 60, ly, 13, '#ffd740', 'left'); text(r.name, x + 90, ly, 13, r.color, 'left');
        text(bk.name, x + 190, ly, 11, '#b0bec5', 'left', false);
        text(d.mode === 'flips' ? `${e.pts || 0} pts · ${e.flips || 0} flips` : d.mode === 'wheelie' ? `${(e.wh || 0).toFixed(1)}s · ${e.whm || 0}m` : `${fmt(e.t)}  ${e.f}F${e.kid ? ' ★' : ''}`, x + w - 60, ly, 13, '#e0e0e0', 'right');
      });
    }
  } else if (kind === 'rider') {
    const r = RIDERS[riderIdx];
    text(r.name, cx, y + 38, 26, r.color); text(r.line, cx, y + 58, 12, '#e0e0e0', 'center', false);
    drawPreviewRig(cx, y + h - 40, Math.min(1.5, (h - 80) / 125), r, BIKES[bikeIdx]);
    text(`${riderIdx + 1} / ${RIDERS.length}`, cx, y + h - 8, 11, '#8a8fa8');
  } else if (kind === 'bike') {
    const b = BIKES[bikeIdx];
    text(b.name, cx, y + 36, 24, b.plastic); text(b.line, cx, y + 56, 11, '#e0e0e0', 'center', false);
    const wide = w > 520;
    drawPreviewRig(wide ? x + w * 0.3 : cx, y + h - (wide ? 40 : 108), wide ? Math.min(1.4, (h - 80) / 125) : Math.min(1, (h - 200) / 90), RIDERS[riderIdx], b);
    const sx = wide ? x + w * 0.56 : cx - 110, sy = wide ? y + 84 : y + h - 92;
    STAT_NAMES.forEach(([k, n], i) => { text(n, sx, sy + i * 17 + 8, 11, '#80deea', 'left'); stars(sx + 92, sy + i * 17, b[k], b.plastic); });
  }
}

function drawTunePreview(x, y, w, h) {
  const s = tuneDemo && tuneDemo.sim; if (!s) return;
  const v = simView(s), sc = Math.min(1.3, (h - 30) / 110), cx = x + w * 0.36, gy = y + h - 16;
  ctx.save(); ctx.beginPath(); ctx.rect(x + 2, y + 2, w - 4, h - 4); ctx.clip();
  ctx.translate(cx, gy); ctx.scale(sc, sc); ctx.translate(-600, -s.groundY(600));
  ctx.fillStyle = '#5d3a24'; ctx.fillRect(200, s.groundY(600), 800, 60); ctx.fillStyle = '#7cc142'; ctx.fillRect(200, s.groundY(600) - 2, 800, 4);
  drawRig(v, RIDERS[riderIdx], BIKES[bikeIdx], frame, {});
  ctx.restore();
  // compression meters
  const mx = x + w * 0.68;
  text('DROP TEST', mx + 60, y + 24, 12, '#ffd740');
  [['FRONT', s.comp[1]], ['REAR', s.comp[0]]].forEach(([n, c], i) => {
    const yy = y + 36 + i * 24; text(n, mx, yy + 10, 11, '#80deea', 'left');
    ctx.fillStyle = '#2a2140'; ctx.fillRect(mx + 50, yy, 100, 12);
    ctx.fillStyle = c > 0.97 ? '#ff5252' : '#76ff03'; ctx.fillRect(mx + 50, yy, 100 * c, 12);
  });
  if (s.bottomed) text('BOTTOMED OUT!', mx + 60, y + 96, 12, '#ff5252');
  else text('stiffer spring = less squish', mx + 60, y + 96, 10, '#8a8fa8', 'center', false);
  text('more damping = less bounce', mx + 60, y + 111, 10, '#8a8fa8', 'center', false);
}
function drawResultsCard(w, h) {
  const R = lastResult; if (!R) return;
  const r = RIDERS.find(q => q.id === R.entry.rider), cw = Math.min(380, w - 30), cx = (w - cw) / 2, cy = 96, ch = 170;
  // shift the buttons down: results sit above them
  panel(cx, cy - 4, cw, ch, R.isRecord || R.isBikeRec ? '#76ff03' : '#ff9100');
  text(R.isRecord ? '★ NEW TRACK RECORD ★' : R.isBikeRec ? '★ BEST ON THE ' + (BIKES.find(b => b.id === R.entry.bike) || BIKES[0]).name + ' ★' : (R.place >= 0 ? `#${R.place + 1} ON THE BOARD` : 'FINISHED!'), w / 2, cy + 22, 16, R.isRecord || R.isBikeRec ? '#76ff03' : '#ffd740');
  text(r.name, w / 2, cy + 46, 20, r.color);
  text(`TIME ${fmt(R.entry.t)}   FAULTS ${R.entry.f}`, w / 2, cy + 74, 16, '#e0e0e0');
  text(`FLIPS ${R.entry.flips}${R.entry.twelve >= 0.5 ? `   12 O'CLOCK ${R.entry.twelve}s` : ''}${R.entry.kid ? '   ★ KID ASSIST' : ''}`, w / 2, cy + 96, 12, '#ea80fc');
  if (R.wm) text(`LONGEST WHEELIE ${R.entry.wh.toFixed(1)}s · ${R.entry.whm} m`, w / 2, cy + 126, 17, '#76ff03');
  else if (R.fm) text(`TRICK SCORE ${R.entry.pts} · ${R.entry.perf} PERFECT LANDINGS`, w / 2, cy + 126, 15, '#ea80fc');
  else if (R.medal) text(R.medal[0] + ' MEDAL', w / 2, cy + 126, 20, R.medal[1]);
  else text('(every fault adds 5 seconds on the board)', w / 2, cy + 126, 11, '#8a8fa8', 'center', false);
  text(R.isPB ? '★ NEW PERSONAL BEST: your new ghost is saved' : 'every rider\'s best run rides along as a ghost', w / 2, cy + 150, 11, R.isPB ? '#76ff03' : '#8a8fa8', 'center', false);
}
function drawSetupCard(w, h) {
  const cw = Math.min(460, w - 30), cx = (w - cw) / 2, cy = 300, pads = Input.pads();
  if (calib) {
    ctx.fillStyle = 'rgba(5,3,13,0.9)'; ctx.fillRect(0, 0, w, h);
    panel(cx, h / 2 - 70, cw, 140, '#ffd740');
    text('LET GO OF THE STICKS', w / 2, h / 2 - 24, 24, '#ffd740');
    text('measuring where they rest…', w / 2, h / 2 + 6, 12, '#e0e0e0', 'center', false);
    ctx.fillStyle = '#2a2140'; ctx.fillRect(cx + 40, h / 2 + 30, cw - 80, 12); ctx.fillStyle = '#76ff03'; ctx.fillRect(cx + 40, h / 2 + 30, (cw - 80) * (calib.k || 0), 12);
    return;
  }
  if (!setup) {
    const yy = h - 118, pw = Math.min(600, w - 20), px = (w - pw) / 2;
    panel(px, yy - 24, pw, 100, '#5a4a7a');
    if (pads.length) {   // live sticks: grey = where it really is, green = what the game uses, ring = dead zone
      const si = Input.stickInfo(pads[0]), R = 26;
      [[0, 1, 'LEFT'], [2, 3, 'RIGHT']].forEach(([ix, iy, nm], k) => {
        const sx = px + 40 + k * 70, sy = yy + 18;
        ctx.strokeStyle = '#5a4a7a'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(sx, sy, R, 0, 7); ctx.stroke();
        ctx.strokeStyle = 'rgba(255,215,64,0.5)'; ctx.setLineDash([3, 3]); ctx.beginPath(); ctx.arc(sx + (si.rest[ix] || 0) * R, sy + (si.rest[iy] || 0) * R, Input.deadZone * R, 0, 7); ctx.stroke(); ctx.setLineDash([]);
        ctx.fillStyle = '#90a4ae'; ctx.beginPath(); ctx.arc(sx + (si.raw[ix] || 0) * R, sy + (si.raw[iy] || 0) * R, 4, 0, 7); ctx.fill();
        ctx.fillStyle = '#76ff03'; ctx.beginPath(); ctx.arc(sx + (si.out[ix] || 0) * R, sy + (si.out[iy] || 0) * R, 5, 0, 7); ctx.fill();
        text(nm, sx, sy + R + 12, 9, '#8a8fa8', 'center', false);
      });
      const drift = Math.max(...[0, 1, 2, 3].map(i => Math.abs(si.raw[i] || 0)));
      const tx = px + 190;
      text(pads[0].id.replace(/\s*\(.*$/, '').slice(0, 34) + (Input.hasCustom(pads[0].id) ? ' · your buttons' : ' · standard buttons'), tx, yy - 4, 11, '#76ff03', 'left', false);
      text('grey dot = the stick, green dot = what the game uses', tx, yy + 16, 11, '#8a8fa8', 'left', false);
      text(drift > 0.08 ? `stick drifting ${Math.round(drift * 100)}%: hands off, green should sit centred` : 'sticks centred', tx, yy + 36, 11, drift > 0.08 ? '#ffd740' : '#8a8fa8', 'left', false);
      text('Still moving? FIX STICK DRIFT or raise the DEAD ZONE', tx, yy + 56, 11, '#8a8fa8', 'left', false);
      return;
    }
    text(pads.length ? '🎮 ' + pads[0].id.slice(0, 44) : 'No controller yet: press any button on it to wake it up', w / 2, yy + 26, 12, pads.length ? '#76ff03' : '#ff8a65', 'center', false);
    text(pads.length ? (Input.hasCustom(pads[0].id) ? 'Using your saved buttons' : 'Using standard buttons') : 'Then choose START SETUP', w / 2, yy + 48, 12, '#e0e0e0', 'center', false);
    text('Setup asks you to press the button you want for each action,', w / 2, yy + 70, 11, '#8a8fa8', 'center', false);
    text('so any controller works, whatever mode it is in.', w / 2, yy + 86, 11, '#8a8fa8', 'center', false);
    return;
  }
  ctx.fillStyle = 'rgba(5,3,13,0.9)'; ctx.fillRect(0, 0, w, h);
  panel(cx, h / 2 - 90, cw, 180, '#ffd740');
  if (setup.done) { text('ALL SET!', w / 2, h / 2, 30, '#76ff03'); return; }
  const [, name] = SETUP_STEPS[setup.step];
  text(`STEP ${setup.step + 1} OF ${SETUP_STEPS.length}`, w / 2, h / 2 - 56, 12, '#80deea');
  text('PRESS THE BUTTON FOR', w / 2, h / 2 - 22, 16, '#e0e0e0');
  text(name, w / 2, h / 2 + 18, 30, '#ffd740');
  text(setup.release ? '(let go…)' : (name.startsWith('LEAN') ? 'a stick direction or a button' : 'a button, trigger or stick'), w / 2, h / 2 + 50, 12, '#8a8fa8', 'center', false);
  SETUP_STEPS.forEach(([k], i) => { ctx.fillStyle = i < setup.step ? '#76ff03' : (i === setup.step ? '#ffd740' : '#2a2140'); ctx.beginPath(); ctx.arc(w / 2 - 50 + i * 20, h / 2 + 72, 5, 0, 7); ctx.fill(); });
}

function drawHUD() {
  const s = clamp(H / 560, 0.75, 1.25), w = (W - SAFE.l - SAFE.r) / s;
  ctx.save(); ctx.translate(SAFE.l, SAFE.t); ctx.scale(s, s);
  panel(10, 10, 250, 54);
  text(fmt(sim.t), 20, 36, 20, '#ffd740', 'left');
  text(`FAULTS ${sim.faults}`, 150, 30, 12, sim.faults ? '#ff5252' : '#80deea', 'left');
  text(`FLIPS ${sim.flips}`, 150, 48, 12, '#ea80fc', 'left');
  text(RIDERS[riderIdx].name + (assist ? ' ★' : ''), 20, 56, 12, RIDERS[riderIdx].color, 'left');
  // progress bar
  const bw = Math.min(360, w - 300), bx = w - bw - 16, by = 20;
  if (bw > 80) {
    ctx.fillStyle = 'rgba(10,6,20,0.72)'; rr(bx - 8, by - 8, bw + 16, 30, 6); ctx.fill();
    ctx.fillStyle = '#2a2140'; ctx.fillRect(bx, by + 4, bw, 6);
    const P = x => Math.max(0, Math.min(1, (x - M.start) / (M.finish - M.start)));
    ctx.fillStyle = '#ff9100'; ctx.fillRect(bx, by + 4, bw * P(sim.mid().x), 6);
    for (const gh of ghosts) { const gv = ghostView(gh, sim.t); ctx.fillStyle = (RIDERS.find(r => r.id === gh.rider) || RIDERS[0]).color; ctx.fillRect(bx + bw * P((gv.R.x + gv.F.x) / 2) - 1.5, by - 1, 3, 16); }
    M.checkpoints.forEach((c, i) => { const cx = bx + bw * P(c.x); ctx.fillStyle = sim.cpIdx > i ? '#76ff03' : '#5a4a7a'; ctx.fillRect(cx - 1.5, by, 3, 14); });
    M.gaps.forEach(g => { ctx.fillStyle = '#40c4ff'; ctx.fillRect(bx + bw * P(g.x1), by + 11, 6, 3); });
    ctx.fillStyle = '#ffd740'; ctx.fillRect(bx + bw - 2, by - 2, 4, 18);
    if (Race.riding) Race.hud(w, P, bx, bw, by);
  }
  // lean meter + speed
  ctx.fillStyle = 'rgba(10,6,20,0.72)'; rr(126, 70, 134, 24, 5); ctx.fill();
  ctx.fillStyle = '#2a2140'; ctx.fillRect(136, 81, 114, 3); ctx.fillStyle = '#5a4a7a'; ctx.fillRect(192, 76, 2, 13);
  ctx.fillStyle = Math.abs(sim.lean) > 0.05 ? '#ffd740' : '#80deea'; ctx.beginPath(); ctx.arc(193 + sim.lean * 54, 82.5, 5, 0, 7); ctx.fill();
  text('BACK', 136, 92, 8, '#8a8fa8', 'left'); text('FWD', 250, 92, 8, '#8a8fa8', 'right');
  ctx.fillStyle = 'rgba(10,6,20,0.72)'; rr(10, 70, 110, 24, 5); ctx.fill();
  text(`${Math.round(sim.speed * 6)} KM/H`, 20, 87, 12, '#80deea', 'left');
  ctx.fillStyle = 'rgba(10,6,20,0.72)'; rr(126, 98, 134, 24, 5); ctx.fill();   // rev meter (the rear wheel's spin)
  text('RPM', 134, 114, 9, '#8a8fa8', 'left'); ctx.fillStyle = '#2a2140'; ctx.fillRect(160, 105, 92, 9);
  ctx.fillStyle = sim.rev > 0.97 ? '#ff5252' : (sim.rev > 0.75 ? '#ffd740' : '#40c4ff'); ctx.fillRect(160, 105, 92 * clamp(sim.rev, 0, 1), 9);
  ctx.fillStyle = 'rgba(10,6,20,0.72)'; rr(10, 98, 110, 24, 5); ctx.fill();
  text('F', 18, 114, 9, '#8a8fa8', 'left'); text('R', 64, 114, 9, '#8a8fa8', 'left');
  [[1, 27], [0, 73]].forEach(([k, xx]) => { ctx.fillStyle = '#2a2140'; ctx.fillRect(xx, 105, 38, 9); ctx.fillStyle = sim.comp[k] > 0.97 ? '#ff5252' : '#76ff03'; ctx.fillRect(xx, 105, 38 * sim.comp[k], 9); });
  if (sim.airF > 15 && !sim.crashed) {   // live spin counter (for dialling in flips)
    const deg = Math.round(-sim.flipAcc * 180 / Math.PI), sgn = deg > 0 ? '↺' : '↻';
    ctx.font = 'bold 22px monospace'; ctx.textAlign = 'center'; ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(5,3,13,0.85)';
    const lbl = `${sgn} ${Math.abs(deg)}°  ·  AIR ${(sim.airF / 60).toFixed(1)}s`; ctx.strokeText(lbl, w / 2, 290); ctx.fillStyle = Math.abs(deg) >= 300 ? '#ea80fc' : '#e0e0e0'; ctx.fillText(lbl, w / 2, 290);
  }
  if (trackDef.mode === 'flips') {
    ctx.fillStyle = 'rgba(10,6,20,0.72)'; rr(10, 126, 250, 24, 5); ctx.fill();
    text(`TRICKS ${tricks.pts}${tricks.pending ? ' +' + tricks.pending + '?' : ''}`, 18, 142, 12, '#ea80fc', 'left'); text(`PERFECT ${tricks.perfect}`, 252, 142, 11, '#76ff03', 'right');
  }
  if (sim.jet > 0) {
    ctx.fillStyle = 'rgba(10,6,20,0.72)'; rr(10, 154, 250, 24, 5); ctx.fill();
    text('JET FUEL', 18, 170, 11, '#00e5ff', 'left'); ctx.fillStyle = '#2a2140'; ctx.fillRect(90, 161, 160, 10);
    const fu = sim.jet / sim.JET_MAX; ctx.fillStyle = fu < 0.25 ? '#ff5252' : '#00e5ff'; ctx.fillRect(90, 161, 160 * fu, 10);
  }
  if (wh && (wh.on && wh.f > 20 || trackDef.mode === 'wheelie' || trackDef.id === 'charm')) {
    const live = wh.on ? wh.f : 0, bestS = Math.max(wh.best, 0) / 60, rec2 = Store.get('wh_' + trackDef.id, 0);
    ctx.fillStyle = 'rgba(10,6,20,0.72)'; rr(10, 126, 250, 24, 5); ctx.fill();
    const deg = Math.round((wh.ang || 0) * 57.3), twelve = deg >= 75;
    text(`WHEELIE ${(live / 60).toFixed(1)}s ${wh.on ? (deg >= 30 ? deg + '°' : Math.round((sim.mid().x - wh.x0) * PX_TO_M) + 'm') : ''}`, 18, 142, 12, twelve ? `rgba(255,82,82,${0.7 + 0.3 * Math.sin(frame * 0.4)})` : (wh.on ? '#76ff03' : '#8a8fa8'), 'left');
    text(`BEST ${bestS.toFixed(1)}s · REC ${(+rec2).toFixed(1)}s`, 252, 142, 10, '#ffd740', 'right');
  }
  if (sim.inWind && windStrength(frame) > 0.55 && !sim.crashed) text('⟵ GUST! LEAN INTO IT', w / 2, 92, 16, `rgba(255,255,255,${0.6 + 0.4 * Math.sin(frame * 0.3)})`);
  popups.forEach((p, i) => {
    const k = p.life / p.max; ctx.globalAlpha = Math.min(1, k * 2.5);
    const py = 140 + i * 34 - (1 - k) * 20; ctx.font = `bold ${Math.round(26 * p.size)}px monospace`; ctx.textAlign = 'center';
    ctx.lineJoin = 'round'; ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(5,3,13,0.85)'; ctx.strokeText(p.text, w / 2, py); ctx.fillStyle = p.col; ctx.fillText(p.text, w / 2, py);
  });
  ctx.globalAlpha = 1;
  ctx.restore();
  drawTouchButtons();
}
function drawTouchButtons() {
  // touch buttons (only once someone has touched the screen)
  if (Input.usedTouch || Input.tilt.on) {
    for (const b of Input.touchButtons()) {
      const on = Input.touch[b.id];
      ctx.fillStyle = on ? 'rgba(255,145,0,0.55)' : 'rgba(20,12,36,0.45)'; rr(b.x, b.y, b.w, b.h, 12); ctx.fill();
      ctx.strokeStyle = b.id === 'gas' ? '#76ff03' : (b.id === 'brake' ? '#ff5252' : '#80deea'); ctx.lineWidth = 2; ctx.stroke();
      ctx.font = `bold ${b.id === 'cp' ? 11 : (b.id === 'pause' ? 16 : Math.round(b.h * 0.38))}px monospace`; ctx.textAlign = 'center'; ctx.fillStyle = '#fff';
      ctx.fillText(b.label, b.x + b.w / 2, b.y + b.h * (b.sub ? 0.55 : 0.66));
      if (b.sub) { ctx.font = 'bold 9px monospace'; ctx.fillStyle = 'rgba(255,255,255,0.7)'; ctx.fillText(b.sub, b.x + b.w / 2, b.y + b.h - 8); }
    }
  }
}
function drawPopupsOnly() {
  const s = uiScale(), w = W / s; ctx.save(); ctx.scale(s, s);
  popups.forEach((p, i) => { const k = p.life / p.max; ctx.globalAlpha = Math.min(1, k * 2.5); text(p.text, w / 2, H / s - 60 - i * 26, Math.round(20 * p.size), p.col); });
  ctx.globalAlpha = 1; ctx.restore();
}

// ---------------- main loop ----------------
let last = performance.now(), acc = 0;
function update() {
  frame++;
  const inp = Input.poll();
  if (state === 'tune') demoStep();
  if (Couch.on) { Couch.update(inp); updateFx(); weatherUpdate(); return; }
  if (state === 'ride') rideUpdate(inp);
  else if (state === 'replay') replayUpdate(inp);
  else if (state === 'intro') introUpdate(inp);
  else if (state === 'editor') editorUpdate(inp);
  else menuUpdate(inp);
  Race.tick();
  updateFx(); weatherUpdate();
}
let zoom = 1;
function render() {
  if (Couch.on) { Couch.render(); return; }
  if (state === 'editor' && ED) { editorRender(); return; }
  const riding = state === 'ride' || state === 'pause' || state === 'racepause';
  // big air: the camera pulls back so you can see the whole fall (and where you'll land)
  let zt = 1;
  if (riding && sim && !sim.crashed) { const m = sim.mid(), hgt = groundY(m.x) - m.y, v = Math.hypot(sim.p[0].x - sim.p[0].px, sim.p[0].y - sim.p[0].py) * 2; if (isFinite(hgt)) zt = clamp(1 - Math.max(0, hgt - 160) / 1400 - Math.max(0, v - 16) / 50, 0.55, 1); }
  if (state === 'intro') zt = 0.8;
  zoom += (zt - zoom) * (zt < zoom ? 0.04 : 0.025);
  const SC0 = SC; SC = SC0 * zoom;
  drawWorld(riding && sim);
  SC = SC0;
  drawWeather();
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  if (riding) drawHUD();
  if (state === 'replay') { drawReplayHUD(); drawPopupsOnly(); return; }
  if (state === 'intro') { drawPopupsOnly(); return; }
  if (state !== 'ride') {
    ctx.fillStyle = state === 'pause' || state === 'racepause' ? 'rgba(5,3,13,0.55)' : 'rgba(5,3,13,0.25)'; ctx.fillRect(0, 0, W, H);
    drawMenu(); drawPopupsOnly();
  }
}
function tick(now) {
  acc += Math.min(100, now - last); last = now;
  while (acc >= 1000 / 60) { acc -= 1000 / 60; update(); }
  render();
  requestAnimationFrame(tick);
}
Input.wakeHooks.push(() => Sound.init());
resize();
loadTrack(trackIdx);
openScreen('title');
addEventListener('load', () => { last = performance.now(); requestAnimationFrame(tick); });   // wait for every file: the loop uses the ones loaded after this

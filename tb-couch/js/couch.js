// =========================================================
// COUCH.JS (LAB) - up to 4 riders on ONE screen.
// Every controller, half of the keyboard, and the touch screen is its own player. Robots can fill empty seats.
// Two views to compare: SHARED (one camera, fall too far behind and you're pulled back to the pack)
// and SPLIT (everyone gets their own window).
// =========================================================
const Couch = (() => {
  const COL = ['#ffd740', '#ff6b5e', '#40c4ff', '#76ff03'], MAXP = 4, PULL = 2;   // PULL = seconds added each time you're pulled forward
  let P = [], view = null, split = Store.get('couchSplit', false), prev = {}, count = 0, clock = 0, endAt = 0, limit = 0, trail = [], z = 1, tap = [], robots = 0;
  // ---- 2.5D: the track gets a real width and everyone rides in their own lane. Only the drawing changes, the physics don't. ----
  const DEPTHS = [0, 36, 60, 90], DN = ['FLAT', 'LOW', 'MEDIUM', 'HIGH'], SKEW = 0.34; let di = Store.get('couchDepth', 2);
  const D = () => DEPTHS[di], lane = p => { const t = (P.indexOf(p) + 0.5) / P.length; return D() ? { x: D() * SKEW * t, y: D() * t } : { x: 0, y: (p.i - 1.5) * 4 }; };
  const deeper = (d = 1) => { di = (di + d + DEPTHS.length) % DEPTHS.length; Store.set('couchDepth', di); };
  const TOPS = { tire: '#2b2b31', metal: '#737a86', boulder: '#8b8d94', wood: '#8d6e63', pipe: '#b0aaa0', log: '#8d6e63' };
  function quad(x1, y1, x2, y2, a = 0, b = 1) { const d = D(), k = d * SKEW; ctx.beginPath(); ctx.moveTo(x1 + k * a, y1 + d * a); ctx.lineTo(x2 + k * a, y2 + d * a); ctx.lineTo(x2 + k * b, y2 + d * b); ctx.lineTo(x1 + k * b, y1 + d * b); ctx.closePath(); }
  function chequer(x) { for (let r = 0; r < 8; r++) for (let c = 0; c < 2; c++) { ctx.fillStyle = (r + c) % 2 ? '#ffffff' : '#111111'; const a = x + c * 9; quad(a, groundY(a), a + 9, groundY(a + 9), r / 8, (r + 1) / 8); ctx.fill(); } }
  function deck(t) {   // the top of the track, from the back edge (the real ground line) to the front edge
    const Q = track.pts, d = D(), k = d * SKEW, vl = cam.x - 120, vr = cam.x + W / SC + 120, n = P.length;
    for (let i = 0; i < Q.length - 1; i++) {
      const [x1, y1] = Q[i], [x2, y2] = Q[i + 1]; if (x2 < vl || x1 > vr) continue; const ty = track.surf[i]; if (ty === 'pit' || ty === 'water' || (x2 - x1) * d - (y2 - y1) * k <= 0) continue;   // (faces turned away from us are skipped)
      const col = ty === 'cliff' ? theme.body[0] : TOPS[ty] || (theme.surf[ty] || theme.surf.dirt).top, up = (y1 - y2) / (Math.hypot(x2 - x1, y2 - y1) || 1);
      quad(x1, y1, x2, y2); ctx.fillStyle = ctx.strokeStyle = col; ctx.lineWidth = 1; ctx.fill(); ctx.stroke();
      ctx.fillStyle = up > 0 ? `rgba(255,255,255,${up * 0.2})` : `rgba(0,0,0,${-up * 0.32})`; ctx.fill();   // climbs catch the light, drops fall into shade
      if (ty !== 'cliff' && !TOPS[ty] && ty !== 'pond') { ctx.strokeStyle = 'rgba(0,0,0,0.16)'; ctx.lineWidth = 2; if (Math.floor(x1 / 70) % 2 === 0) for (let l = 1; l < n; l++) { const u = l / n; ctx.beginPath(); ctx.moveTo(x1 + k * u, y1 + d * u); ctx.lineTo(x2 + k * u, y2 + d * u); ctx.stroke(); } }
    }
    for (const p of M.ponds) { if (p.sky || p.x2 < vl || p.x1 > vr) continue; const [c1, c2, gl] = pondColors(); quad(p.x1, p.y, p.x2, p.y); const g = ctx.createLinearGradient(0, p.y, 0, p.y + d); g.addColorStop(0, c2); g.addColorStop(0.35, c1); g.addColorStop(1, c1); ctx.fillStyle = g; ctx.fill();
      ctx.strokeStyle = gl; ctx.lineWidth = 1.5; for (let q = 0; q < (p.x2 - p.x1) / 34; q++) { const u = (q * 0.37) % 1, x = p.x1 + ((q * 61 + t * 0.5) % (p.x2 - p.x1 - 22)); ctx.beginPath(); ctx.moveTo(x + k * u, p.y + d * u); ctx.lineTo(x + k * u + 20, p.y + d * u); ctx.stroke(); } }
    if (M.finishY == null) chequer(M.finish); if (!M.airStart) chequer(M.start + 70);
    ctx.save(); ctx.translate(k, d); drawPonds(t); drawTerrain(t); drawProps(t); ctx.restore();   // the front side
  }
  function front(t) {   // over the riders
    const d = D(), k = d * SKEW; ctx.save(); ctx.translate(k, d); drawPondFront(t); ctx.restore(); if (!d) return;
    const fx = M.finish, fy = M.finishY != null ? M.finishY : groundY(fx); if (fx > cam.x - 200 && fx < cam.x + W / SC + 100) { ctx.fillStyle = '#37474f'; ctx.strokeStyle = '#37474f'; ctx.lineWidth = 7; for (const o of [0, 100]) { ctx.fillRect(fx + o - 4 + k, fy - 150 + d, 8, 150); ctx.beginPath(); ctx.moveTo(fx + o, fy - 147); ctx.lineTo(fx + o + k, fy - 147 + d); ctx.stroke(); } }
  }
  const tracks = () => TRACKS.slice(0, BASE_TRACKS).filter(t => !t.mode && t.id !== 'tiers');
  const nth = n => ['1ST', '2ND', '3RD', '4TH'][n - 1];
  const say = (p, t, col = COL[p.i], life = 60) => { p.bub = { t, col, life }; };
  const time = p => p.fin + p.pulls * PULL * 60;

  // ---------------- lobby ----------------
  function open() { P = []; robots = 0; prev = {}; if (!tracks().includes(trackDef)) loadTrack(0); state = 'couch'; Sound.music(null); }
  function seat() { for (let i = 0; i < MAXP; i++) if (!P.some(p => p.i === i)) return i; return -1; }
  function join(key, kind) {
    const i = seat(); if (i < 0) return; const used = P.map(p => p.r); let r = Math.floor(Math.random() * RIDERS.length); while (used.includes(r)) r = (r + 1) % RIDERS.length;
    P.push({ i, key, kind, r, b: kind === 'robot' ? Math.floor(Math.random() * BIKES.length) : 0, as: false, ready: kind === 'robot', wins: 0, skill: 0.72 + Math.random() * 0.28 }); P.sort((a, b) => a.i - b.i); Sound.init(); Sound.blip(700 + i * 120, 0.1);
  }
  const drop = p => { P = P.filter(q => q !== p); Sound.blip(300, 0.08); };
  const stepTrack = d => { const a = tracks(), i = a.indexOf(trackDef); loadTrack(TRACKS.indexOf(a[(i + d + a.length) % a.length])); };
  const flip = () => { split = !split; Store.set('couchSplit', split); };
  const rider = (p, d) => { p.r = (p.r + d + RIDERS.length) % RIDERS.length; p.ready = false; }, bike = (p, d = 1) => { p.b = (p.b + d + BIKES.length) % BIKES.length; p.ready = false; };
  function begin() { if (P.length < 2) { addPop('ADD A FRIEND OR A ROBOT', '#ffd740', 110, 0.9); return; } start(); }
  // turns held buttons into single presses, per device
  function edges(d) {
    const w = prev[d.key] || {}, n = { gas: d.gas > 0.5, brake: d.brake > 0.5, l: d.l, r: d.r, u: d.u, d: d.d, cp: d.cp, pause: d.pause }, e = {}; for (const k in n) e[k] = n[k] && w[k] === false; prev[d.key] = n; return e;   // (=== false: something already held when we first look doesn't count)
  }
  function lobby(inp) {
    for (const d of Input.players()) {
      const e = edges(d), p = P.find(q => q.key === d.key); if (d.kind === 'touch') continue;
      if (!p) { if (e.gas) join(d.key, d.kind); continue; }
      if (e.l) rider(p, -1); if (e.r) rider(p, 1); if (e.brake) bike(p); if (e.cp) p.as = !p.as; if (e.u) stepTrack(-1); if (e.d) stepTrack(1); if (e.pause) { drop(p); continue; }
      if (e.gas) { p.ready = !p.ready; Sound.blip(p.ready ? 880 : 440, 0.08); }
    }
    if (Input.pressed('KeyG')) deeper(); if (Input.pressed('KeyT')) stepTrack(1); if (Input.pressed('KeyV')) flip(); if (Input.pressed('KeyB')) join('bot' + ++robots, 'robot'); if (Input.pressed('Enter')) begin();
    if (Input.pressed('Escape')) { P = []; openScreen('title'); return; }
    taps(inp); if (state !== 'couch') return;
    if (P.length > 1 && P.every(p => p.ready) && P.some(p => p.kind !== 'robot')) begin();
  }
  function taps(inp) { for (const t of inp.taps) for (const h of tap) if (t.x >= h.x && t.x <= h.x + h.w && t.y >= h.y && t.y <= h.y + h.h) { Sound.init(); Sound.blip(700, 0.05); h.fn(); break; } }

  // ---------------- the race ----------------
  function start() {
    Sound.music(trackDef.theme); HAND_EASY = trackDef.id === 'charm'; ghosts = []; ghost = null; popups = []; parts = []; wakes = []; debris = []; sim = null; sceneRef = null; trail = [];
    for (const p of P) { p.sim = createSim(track, tunedBike(BIKES[p.b])); p.sim.kid = p.as; Object.assign(p, { deb: [], bub: null, fin: 0, out: false, pulls: 0, off: 0, blink: 0, z: 1, scene: null, cam: null, stuck: 0, far: 0 }); }
    count = 200; clock = 0; endAt = 0; limit = 0; z = 1; view = null; state = 'couchrun'; prev = {}; frameCams(true);
  }
  function robot(p) {   // a simple rider: gas, keep the bike lined up with the ground ahead, back off when the nose comes up
    const s = p.sim, m = s.mid(), vx = s.p[0].x - s.p[0].px, ahead = m.x + 30 + vx * (s.airF > 3 ? 45 : 8), sl = Math.atan2(groundY(ahead + 30) - groundY(ahead - 30), 60), want = isFinite(sl) ? sl : 0.1, err = want - s.angle();
    if (m.x > p.far + 25) { p.far = m.x; p.stuck = 0; } else p.stuck++;
    const reset = p.stuck > 240; if (reset) { p.stuck = 0; p.far = -1e9; }
    return { gas: err > 0.55 || (s.airF < 3 && s.speed > 14 * p.skill) ? 0 : 1, brake: err > 0.9 ? 0.6 : 0, lean: clamp(err * 1.5, -1, 1), reset };
  }
  function run(inp) {
    if (Input.pressed('KeyG')) deeper(); if (Input.pressed('KeyV')) { flip(); frameCams(true); }
    if (Input.pressed('Escape') || inp.ride.pause) { openScreen('couchpause'); return; }
    const dev = Input.players(), press = {}; for (const d of dev) press[d.key] = edges(d);
    if (count > 0) { count--; if (count % 60 === 19 && count < 200) { const n = Math.floor(count / 60) + 1; if (n <= 3) { popups = []; addPop(String(n), '#ffffff', 45, 2.4); Sound.blip(440, 0.15); } }
      if (count === 0) { popups = []; addPop('GO!', '#76ff03', 60, 2.4); Sound.blip(880, 0.35); for (const p of P) { if (M.airStart) p.sim.launch(M.airStart.dy, M.airStart.vx, M.airStart.vy); else p.sim.started = true; } } frameCams(); return; }
    clock++;
    let loud = null;
    for (const p of P) {
      const s = p.sim, d = dev.find(q => q.key === p.key), h = p.fin || p.out ? { gas: 0, brake: 0.5, lean: 0, reset: false } : p.kind === 'robot' ? robot(p) : d ? { gas: d.gas, brake: d.brake, lean: d.lean, reset: press[p.key].cp } : { gas: 0, brake: 0, lean: 0, reset: false };
      s.step(h); if (p.blink > 0) p.blink--; if (p.bub && --p.bub.life <= 0) p.bub = null;
      for (const e of s.events) event(p, e);
      if (s.crashed) updateDebris(p.deb, groundY); else dust(p);
      if (p.kind !== 'robot' && (!loud || s.speed > loud.sim.speed)) loud = p;
    }
    if (loud) Sound.engine(loud.sim.speed, loud.sim.crashed || loud.fin ? 0 : loud.sim.gas, loud.sim.airF > 0, BIKES[loud.b].style === 'electric', true);
    wakes.forEach(w => w.life--); wakes = wakes.filter(w => w.life > 0);
    if (!split) together();
    const hum = P.filter(p => p.kind !== 'robot'); if (hum.length && hum.every(p => p.fin) && (!limit || limit > 600)) limit = 600;   // everybody on the couch is home: don't make them watch robots
    if (limit && --limit === 0) for (const p of P) if (!p.fin) { p.out = true; say(p, 'TIME!', '#ff5252', 90); }
    if (!endAt && P.every(p => p.fin || p.out)) endAt = clock + 100;
    if (endAt && clock >= endAt) finish();
    frameCams();
  }
  function event(p, e) {
    const s = p.sim, m = s.mid();
    if (e.k === 'crash') { say(p, ['OOF!', 'CRUNCH!', 'FACEPLANT!', 'SPARE PARTS!'][Math.floor(Math.random() * 4)], '#ff5252'); p.deb = makeDebris(s, RIDERS[p.r], e.why); Sound.noise(0.3, 0.14, e.why === 'water' ? 600 : 1800); }
    if (e.k === 'respawn') { p.deb = []; p.blink = 40; }
    if (e.k === 'cp') Sound.blip(990, 0.06, 'square', 0.03);
    if (e.k === 'flip') say(p, (e.n > 1 ? e.n + 'x ' : '') + (e.back ? 'BACKFLIP!' : 'FRONTFLIP!'), '#ea80fc');
    if (e.k === 'land' && e.d < 0.14) say(p, 'PERFECT!', '#76ff03', 45);
    if (e.k === 'jetpack') say(p, 'JETPACK!', '#00e5ff');
    if (e.k === 'skip') say(p, 'SKIP ×' + e.n, '#80d8ff', 45);
    if (e.k === 'splash') { const pd = s.pondAt(e.x, m.y); if (pd) for (let k = 0; k < 14; k++) parts.push({ x: e.x, y: pd.y, vx: (Math.random() - 0.3) * 6, vy: -Math.random() * 5, life: 36, max: 36, col: 'rgba(225,245,255,0.9)', sz: 3.5, g: 0.22 }); }
    if (e.k === 'finish' && !p.fin && !p.out) { p.fin = clock; const n = P.filter(q => q.fin).length; say(p, n === 1 ? 'FIRST ACROSS!' : 'FINISHED!', '#ffd740', 100); Sound.blip(523 + n * 80, 0.2); if (n === 1) limit = 60 * 30; }
  }
  function dust(p) { const s = p.sim, R = s.p[0], o = lane(p); if (s.contact[0] && s.speed > 3 && Math.random() < 0.3) puff(R.x - 10 + o.x, R.y + 16 + o.y, 'rgba(190,150,110,0.5)', 1, 1, 0.8, 26, 4); }

  // SHARED view: remember where the leader rode cleanly, and bring anyone left off the screen back onto that line
  function together() {
    const act = P.filter(p => !p.fin && !p.out), lead = act.filter(p => !p.sim.crashed).sort((a, b) => b.sim.mid().x - a.sim.mid().x)[0]; if (!lead || !view) return;
    const s = lead.sim, m = s.mid(); if (clock % 5 === 0 && s.contact[0] && s.contact[1] && !s.skim[0] && !s.skim[1] && Math.abs(s.angle()) < 0.9 && (!trail.length || m.x > trail[trail.length - 1].x + 20)) { trail.push({ x: m.x, y: m.y, vx: (s.p[0].x - s.p[0].px) * 2, vy: (s.p[0].y - s.p[0].py) * 2, cp: s.lastCp, idx: s.cpIdx }); if (trail.length > 400) trail.shift(); }
    const vw = W / (view.sc), vh = H / (view.sc);
    for (const p of act) {
      const q = p.sim.mid(), gone = q.x < view.x - 30 || q.y < view.y - 260 || q.y > view.y + vh + 120; p.off = gone && p !== lead ? p.off + 1 : 0; if (p.off < 80) continue;
      const ok = trail.filter(t => t.x > view.x + vw * 0.12 && t.x < m.x - 60 && t.x > q.x), t = ok[Math.min(ok.length - 1, Math.floor(ok.length * 0.35))]; if (!t) continue;
      p.sim.place(t.x); const dy = p.sim.mid().y - t.y; p.sim.launch(Math.abs(dy) > 30 ? dy : 2, t.vx * 0.9, t.vy * 0.9); p.sim.lastCp = t.cp; p.sim.cpIdx = t.idx; p.deb = []; p.off = 0; p.pulls++; p.blink = 60; say(p, 'CATCH UP! +' + PULL + 's', '#ffd740', 80);
    }
  }

  // ---------------- cameras ----------------
  const base = h => Math.max(0.42, Math.min(1.6, h / 560));
  const keep = (c, q, vw, vh) => { c.x = clamp(c.x, q.x - vw * 0.74, q.x - vw * 0.1); c.y = clamp(c.y, q.y - vh * 0.7 + D() * 0.5, q.y - vh * 0.36); };
  function frameCams(snap) {
    if (!split) {
      let a = P.filter(p => !p.out && (!p.fin || clock - p.fin < 60)); if (!a.length) a = P; const pts = a.map(p => p.sim.mid()), lead = pts.reduce((b, q) => q.x > b.x ? q : b), sc0 = base(H), near = pts.filter(q => lead.x - q.x < W / sc0 * 1.25);
      const x1 = Math.min(...near.map(q => q.x)), y1 = Math.min(...near.map(q => q.y)), y2 = Math.max(...near.map(q => q.y)), hgt = Math.max(0, groundY(lead.x) - lead.y);
      const want = clamp(Math.min(W / sc0 / (lead.x - x1 + 760), H / sc0 / (y2 - y1 + 420), 1 - Math.max(0, (isFinite(hgt) ? hgt : 0) - 160) / 1400), 0.5, 1); z += (want - z) * (snap ? 1 : want < z ? 0.05 : 0.02);
      const sc = sc0 * z, vw = W / sc, vh = H / sc, tx = Math.max((x1 + lead.x) / 2 - vw * 0.42, lead.x - vw * 0.66), ty = Math.min(Math.max((y1 + y2) / 2 - vh * 0.54, lead.y - vh * 0.68), lead.y - vh * 0.3);
      if (!view || snap) view = { x: tx, y: ty, sc }; const k = view; k.x += (tx - k.x) * 0.1; k.y += (ty - k.y) * 0.1; k.sc = sc; keep(k, lead, vw, vh);
    } else for (const p of P) {
      const g = pane(p), m = p.sim.mid(), vx = p.sim.p[0].x - p.sim.p[0].px, hgt = groundY(m.x) - m.y, want = isFinite(hgt) ? clamp(1 - Math.max(0, hgt - 140) / 1300, 0.55, 1) : 1; p.z += (want - p.z) * 0.04;
      const sc = base(g.h * 1.25) * p.z, tx = m.x - g.w / sc * 0.36 + clamp(vx * 22, -60, 160), ty = m.y - g.h / sc * 0.58; if (!p.cam || snap) p.cam = { x: tx, y: ty, sc }; p.cam.x += (tx - p.cam.x) * 0.12; p.cam.y += (ty - p.cam.y) * 0.1; p.cam.sc = sc; keep(p.cam, m, g.w / sc, g.h / sc);
    }
  }
  function pane(p) { const n = P.length, i = P.indexOf(p); return n <= 2 ? { x: 0, y: i * H / 2, w: W, h: H / 2 } : { x: (i % 2) * W / 2, y: Math.floor(i / 2) * H / 2, w: W / 2, h: H / 2 }; }
  let shot = null;   // the camera being drawn right now (game.js reads it)
  function world(c, g) {
    const keep = [W, H, SC, sceneRef], real = ctx.setTransform; shot = c; W = g.w; H = g.h; SC = c.sc; sceneRef = g.p ? g.p.scene : keep[3];
    ctx.save(); real.call(ctx, DPR, 0, 0, DPR, 0, 0); ctx.beginPath(); ctx.rect(g.x, g.y, g.w, g.h); ctx.clip();
    ctx.setTransform = (a, b, cc, d, e, f) => real.call(ctx, a, b, cc, d, e + g.x * DPR, f + g.y * DPR);   // everything that resets the picture lands in this window instead of the whole screen
    try { drawWorld(false); drawWeather(); } finally { delete ctx.setTransform; ctx.restore(); if (g.p) { g.p.scene = sceneRef; sceneRef = keep[3]; } [W, H, SC] = keep; shot = null; }
  }
  const order = () => [...P].sort((a, b) => a.fin && b.fin ? time(a) - time(b) : a.fin ? -1 : b.fin ? 1 : a.sim && b.sim ? b.sim.mid().x - a.sim.mid().x : 0);
  function riders(frame) {
    const far = [...P].reverse();
    if (D()) deck(frame);
    for (const p of D() ? P : far) { const o = lane(p); ctx.save(); ctx.translate(o.x, o.y);
      if (p.sim.crashed) drawDebris(p.deb, RIDERS[p.r]); else if (!(p.blink % 8 > 4)) drawRig(simView(p.sim), RIDERS[p.r], BIKES[p.b], frame, { groundY });
      const m = p.sim.mid(); ctx.textAlign = 'center'; ctx.lineJoin = 'round'; ctx.strokeStyle = 'rgba(5,3,13,0.9)'; const k = clamp(0.7 / SC, 1, 1.9);
      ctx.font = `bold ${Math.round(15 * k)}px monospace`; ctx.lineWidth = 4 * k; const lab = 'P' + (p.i + 1), ly = m.y - 100 - (P.some(q => q !== p && Math.abs(q.sim.mid().x - m.x) < 90) ? (P.length - 1 - P.indexOf(p)) * 14 * k : 0); ctx.strokeText(lab, m.x, ly); ctx.fillStyle = COL[p.i]; ctx.fillText(lab, m.x, ly);
      if (p.bub) { ctx.globalAlpha = Math.min(1, p.bub.life / 15); ctx.font = `bold ${Math.round(17 * k)}px monospace`; const by = ly - (P.length > 1 ? 18 : 20) * k; ctx.strokeText(p.bub.t, m.x, by); ctx.fillStyle = p.bub.col; ctx.fillText(p.bub.t, m.x, by); }
      ctx.restore(); }
  }

  // ---------------- drawing ----------------
  function render() {
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    if (state === 'couch') { drawWorld(false); drawWeather(); drawLobby(); drawPopupsOnly(); return; }
    if (split) { for (const p of P) world(p.cam, Object.assign(pane(p), { p })); } else world(view, { x: 0, y: 0, w: W, h: H });
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    if (split) { ctx.fillStyle = '#0b0614'; ctx.fillRect(0, H / 2 - 2, W, 4); if (P.length > 2) ctx.fillRect(W / 2 - 2, 0, 4, H); if (P.length === 3) { ctx.fillStyle = '#120a24'; ctx.fillRect(W / 2 + 2, H / 2 + 2, W / 2, H / 2); } }
    hud();
    if (state === 'couchrun') { if (P.some(p => p.kind === 'touch')) drawTouchButtons(); bigPops(); } else { ctx.fillStyle = 'rgba(5,3,13,0.45)'; ctx.fillRect(0, 0, W, H); drawMenu(); drawPopupsOnly(); }
  }
  function bigPops() { const s = uiScale(); popups.forEach((p, i) => { ctx.globalAlpha = Math.min(1, p.life / p.max * 2.5); ctx.font = `bold ${Math.round(30 * p.size * s)}px monospace`; ctx.textAlign = 'center'; ctx.lineWidth = 7; ctx.lineJoin = 'round'; ctx.strokeStyle = 'rgba(5,3,13,0.9)'; const y = H * 0.36 + i * 40 * s; ctx.strokeText(p.text, W / 2, y); ctx.fillStyle = p.col; ctx.fillText(p.text, W / 2, y); }); ctx.globalAlpha = 1; }
  const prog = p => clamp((p.sim.mid().x - M.start) / (M.finish - M.start), 0, 1);
  function chip(p, x, y, w) { panel(x, y, w, 38, COL[p.i]); text('P' + (p.i + 1), x + 9, y + 25, 17, COL[p.i], 'left'); text(RIDERS[p.r].name + (p.as ? ' ★' : ''), x + 38, y + 16, 10, '#e0e0e0', 'left'); text((p.fin ? fmt(time(p)) : p.out ? 'OUT' : p.sim.faults + 'F') + (p.pulls && !p.fin ? ' +' + p.pulls * PULL + 's' : ''), x + 38, y + 31, 11, '#80deea', 'left'); text(nth(order().indexOf(p) + 1), x + w - 8, y + 25, 14, '#ffffff', 'right'); }
  function hud() {
    const s = clamp(H / 560, 0.7, 1.25), w = (W - SAFE.l - SAFE.r) / s; ctx.save(); ctx.translate(SAFE.l, SAFE.t); ctx.scale(s, s);
    if (split) for (const p of P) { const g = pane(p); chip(p, g.x / s + 8, g.y / s + 8, Math.min(190, g.w / s - 16)); } else { const cw = Math.min(190, (w - 16) / P.length - 8); P.forEach((p, i) => chip(p, 8 + i * (cw + 8), 8, cw)); }
    const bw = Math.min(split ? 300 : 460, w * 0.5), bx = w / 2 - bw / 2, by = split ? H / s / 2 - 3 : 58; ctx.fillStyle = 'rgba(10,6,20,0.85)'; rr(bx - 8, by - 7, bw + 16, 20, 6); ctx.fill(); ctx.fillStyle = '#5a4a7a'; ctx.fillRect(bx, by + 1, bw, 4);
    for (const p of [...order()].reverse()) { ctx.fillStyle = COL[p.i]; ctx.beginPath(); ctx.arc(bx + bw * prog(p), by + 3, 6, 0, 7); ctx.fill(); ctx.strokeStyle = '#0b0614'; ctx.lineWidth = 2; ctx.stroke(); }
    if (limit && limit < 60 * 15) text('TIME LEFT ' + Math.ceil(limit / 60), w / 2, by + 34, 16, '#ff5252');
    ctx.restore();
  }
  const HOW = { keys1: 'W A S D · Q', keys2: 'ARROWS · /', keys3: 'I J K L · U', touch: 'TOUCH', robot: 'ROBOT', pad: 'CONTROLLER' };
  function drawLobby() {
    tap = []; ctx.setTransform(DPR, 0, 0, DPR, 0, 0); ctx.fillStyle = 'rgba(5,3,13,0.35)'; ctx.fillRect(0, 0, W, H);
    const s = uiScale(), w = (W - SAFE.l - SAFE.r) / s, h = (H - SAFE.t - SAFE.b) / s; ctx.save(); ctx.translate(SAFE.l, SAFE.t); ctx.scale(s, s);
    const hit = (x, y, ww, hh, fn) => tap.push({ x: x * s + SAFE.l, y: y * s + SAFE.t, w: ww * s, h: hh * s, fn });
    const btn = (l, x, y, ww, hh, fn, hot) => { ctx.fillStyle = hot ? '#ff9100' : 'rgba(20,12,36,0.94)'; rr(x, y, ww, hh, 8); ctx.fill(); ctx.strokeStyle = hot ? '#ffd740' : '#5a4a7a'; ctx.lineWidth = 2; ctx.stroke(); text(l, x + ww / 2, y + hh / 2 + 5, Math.min(15, (ww - 8) / l.length / 0.61), hot ? '#120a00' : '#e0e0e0'); if (fn) hit(x, y, ww, hh, fn); };
    text('COUCH RACE', w / 2, 40, 28, '#ffd740'); btn('◀ BACK', 10, 12, 84, 36, () => { P = []; openScreen('title'); });
    const cw = Math.min(230, (w - 50) / 4), x0 = (w - cw * 4 - 30) / 2, cy = 58, ch = Math.min(300, h - 190), hasTouch = P.some(p => p.kind === 'touch');
    for (let i = 0; i < MAXP; i++) {
      const p = P.find(q => q.i === i), x = x0 + i * (cw + 10); panel(x, cy, cw, ch, p ? COL[i] : '#5a4a7a'); const mx = x + cw / 2;
      if (!p) { text('PLAYER ' + (i + 1), mx, cy + ch * 0.4, 15, '#8a8fa8'); const l = Input.isTouch && !hasTouch ? 'TAP TO JOIN' : 'PRESS GAS'; text(l, mx, cy + ch * 0.4 + 24, 13, frame % 60 < 40 ? '#ffd740' : '#8a7a3a'); if (Input.isTouch && !hasTouch) hit(x, cy, cw, ch, () => join('touch', 'touch')); continue; }
      const r = RIDERS[p.r], b = BIKES[p.b]; text('P' + (i + 1), x + 10, cy + 22, 16, COL[i], 'left'); text(HOW[p.kind] || HOW.pad, x + cw - 10, cy + 20, 9, '#8a8fa8', 'right', false);
      drawPreviewRig(mx, cy + ch * 0.55, Math.min(1.15, cw / 150, ch / 230), r, b);
      text(r.name, mx, cy + ch - 72, Math.min(15, (cw - 50) / r.name.length / 0.61), r.color); text(b.name + (p.as ? ' ★' : ''), mx, cy + ch - 54, 10, b.plastic);
      const easy = p.kind === 'touch' || p.kind === 'robot';
      if (easy) { text('◀', x + 14, cy + ch - 70, 18, '#ffd740'); text('▶', x + cw - 14, cy + ch - 70, 18, '#ffd740'); hit(x, cy + ch * 0.3, cw / 2, ch * 0.7 - 46, () => rider(p, -1)); hit(mx, cy + ch * 0.3, cw / 2, ch * 0.7 - 46, () => rider(p, 1)); hit(x, cy, cw, ch * 0.3, () => bike(p)); }
      if (p.kind === 'robot') { p.ready = true; btn('REMOVE', x + 8, cy + ch - 42, cw - 16, 34, () => drop(p)); }
      else if (easy) { btn('KIDS ★', x + 8, cy + ch - 42, cw * 0.4 - 10, 34, () => { p.as = !p.as; }, p.as); btn(p.ready ? 'READY!' : 'READY?', x + cw * 0.4 + 2, cy + ch - 42, cw * 0.6 - 10, 34, () => { p.ready = !p.ready; }, p.ready); }
      else btn(p.ready ? 'READY!' : 'GAS = READY', x + 8, cy + ch - 42, cw - 16, 34, null, p.ready);
    }
    const by = cy + ch + 12, bh = 42, bw = Math.min(980, w - 20), bx = (w - bw) / 2, u = bw / 100;
    btn('◀', bx, by, u * 5, bh, () => stepTrack(-1)); btn(trackDef.name, bx + u * 6, by, u * 20, bh, () => stepTrack(1)); btn('▶', bx + u * 27, by, u * 5, bh, () => stepTrack(1));
    btn('VIEW: ' + (split ? 'SPLIT SCREEN' : 'ONE CAMERA'), bx + u * 33.5, by, u * 18, bh, flip); btn('DEPTH: ' + DN[di], bx + u * 53, by, u * 16, bh, () => deeper()); btn('+ ROBOT', bx + u * 70.5, by, u * 12, bh, () => join('bot' + ++robots, 'robot')); btn('START ➜', bx + u * 84, by, u * 16, bh, begin, P.length > 1);
    text('LEAN = rider · BRAKE = bike · CHECKPOINT = kid assist ★ · GAS = ready', w / 2, by + bh + 20, 11, '#d0c8e8', 'center', false); if (h - by - bh > 44) text('keyboard: T track · V view · G depth · B robot · ENTER start', w / 2, by + bh + 37, 10, '#a098b8', 'center', false);
    ctx.restore();
  }
  function finish() { const o = order(); if (o[0] && o[0].fin) o[0].wins++; Sound.engine(0, 0, false, false, false); openScreen('couchend'); menuLock = frame + 50; }
  function drawEnd(x, y, w, h) { const lh = Math.min(28, (h - 16) / 4); order().forEach((p, i) => { const ly = y + 6 + lh * (i + 0.8), z = lh * 0.6; text(nth(i + 1), x + 20, ly, z, '#ffd740', 'left'); text('P' + (p.i + 1) + ' ' + RIDERS[p.r].name, x + 76, ly, z, COL[p.i], 'left'); text(p.fin ? fmt(time(p)) + (p.pulls ? ' (+' + p.pulls * PULL + 's)' : '') : 'DID NOT FINISH', x + w * 0.76, ly, z * 0.9, '#e0e0e0', 'right'); text(p.wins + (p.wins === 1 ? ' WIN' : ' WINS'), x + w - 18, ly, z * 0.85, '#76ff03', 'right'); }); }
  const toLobby = () => { for (const p of P) p.ready = p.kind === 'robot'; prev = {}; Sound.engine(0, 0, false, false, false); state = 'couch'; };
  Object.assign(SCREENS, {
    couchpause: () => ({ title: 'PAUSED', back: () => { state = 'couchrun'; }, rows: [{ label: 'RESUME', ok: () => { state = 'couchrun'; } }, { label: 'RESTART', ok: start }, { label: () => 'DEPTH: ' + DN[di] + '  ◀ ▶', left: () => deeper(-1), right: () => deeper(1), ok: () => deeper(), halves: true }, { label: () => 'VIEW: ' + (split ? 'SPLIT SCREEN' : 'ONE CAMERA'), ok: () => { flip(); frameCams(true); } }, { label: 'LOBBY', ok: toLobby }] }),
    couchend: () => ({ title: trackDef.name, compact: true, preview: drawEnd, rows: [{ label: 'REMATCH ➜', ok: start }, { label: 'NEXT TRACK ➜', ok: () => { stepTrack(1); start(); } }, { label: () => 'VIEW: ' + (split ? 'SPLIT SCREEN' : 'ONE CAMERA'), ok: () => { flip(); frameCams(true); } }, { label: 'LOBBY', ok: toLobby }] })
  });
  return { get on() { return state.startsWith('couch'); }, get shot() { return shot; }, get P() { return P; }, get split() { return split; }, get view() { return view; }, get count() { return count; }, open, join, start, flip, front, deeper, get depth() { return di; }, riders, render, order,
    update(inp) { if (state === 'couch') lobby(inp); else if (state === 'couchrun') run(inp); else menuUpdate(inp); } };
})();

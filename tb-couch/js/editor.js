// =====================================================================
// LEVEL EDITOR — build your own tracks from the same pieces the real tracks use,
// test-ride them with the real physics, save them to MY LEVELS and share them as codes.
// Computer first: mouse to select / drag / pan, wheel to zoom, keyboard shortcuts.
// =====================================================================
'use strict';

// ---- the pieces (each one maps onto a track-builder call) ----
const SURFS = ['dirt', 'grass', 'sand', 'road', 'rock', 'snow', 'ice', 'mud'];
const PIECES = {
  flat:    { name: 'FLAT',        key: '1', p: { len: [400, 40, 3000, 20] }, t: 'dirt' },
  slope:   { name: 'SLOPE',       key: '2', p: { len: [500, 80, 4000, 20], dy: [150, -1500, 2500, 10] }, t: 'dirt', hint: 'dy: + goes down, − climbs' },
  kicker:  { name: 'KICKER',      key: '3', p: { len: [200, 60, 700, 10], h: [80, 10, 260, 5] }, t: 'dirt' },
  landing: { name: 'LANDING',     key: '4', p: { hang: [90, 30, 400, 5], clear: [130, 40, 400, 10], out: [900, 300, 3500, 50], lift: [0, 0, 0.85, 0.05], floor: [0, 0, 1500, 50] }, t: 'dirt', hint: 'shaped to your jump: AUTO LANDINGS (L) fits it' },
  rollers: { name: 'ROLLERS',     key: '5', p: { len: [600, 120, 3000, 20], dy: [0, -1500, 1500, 10], h: [26, 6, 120, 2], n: [3, 1, 12, 1] }, t: 'grass', hint: 'drag the handle up/down to run them up or down a hill' },
  gap:     { name: 'GAP',         key: '6', p: { w: [240, 60, 900, 10], fall: [60, -150, 600, 10] }, hint: 'fall: how much lower the far side is' },
  drop:    { name: 'CLIFF DROP',  key: '7', p: { h: [120, 20, 600, 10] }, t: 'rock' },
  lake:    { name: 'LAKE',        key: '8', p: { len: [600, 120, 3000, 20] }, hint: 'hit it fast to skim (and skip)' },
  bumps:   { name: 'ROCK GARDEN', key: '9', p: { len: [300, 80, 1500, 20], dy: [0, -1000, 1000, 10] }, hint: 'drag the handle up/down to tilt it' },
  logs:    { name: 'LOG',         key: '0', p: { h: [16, 8, 60, 2] } },
  stairs:  { name: 'STAIRS',      key: '', p: { n: [4, 1, 12, 1], rise: [24, -80, 80, 2], run: [60, 20, 200, 5] }, hint: 'rise: + steps down, − steps up' },
  bridge:  { name: 'BRIDGE',      key: '', p: { len: [400, 120, 1500, 20] } },
  tires:   { name: 'TIRES',       key: '', p: { cols: [1, 1, 6, 1], rows: [1, 1, 5, 1] }, hint: 'a stack of tires: grippy, 21 high a row' },
  car:     { name: 'WRECKED CAR', key: '', p: { crushed: [0, 0, 1, 1] }, hint: 'crushed: 1 = flattened' },
  boulder: { name: 'BOULDER',     key: '', p: { r: [36, 14, 90, 2] } },
  pipe:    { name: 'PIPE',        key: '', p: { r: [18, 10, 50, 2] }, hint: 'big pipes can beach the bike: under 20 rolls' },
  beam:    { name: 'I-BEAM',      key: '', p: { len: [260, 80, 900, 10], h: [40, 10, 120, 2], plank: [100, 0, 300, 10] }, hint: 'plank: boards up and down (0 = sheer sides)' },
  crate:   { name: 'CRATE',       key: '', p: { w: [50, 30, 160, 5], h: [30, 10, 100, 2] } },
  stump:   { name: 'STUMP',       key: '', p: { h: [18, 8, 50, 2] } },
  logpile: { name: 'LOG PILE',    key: '', p: { n: [2, 1, 5, 1], plank: [90, 0, 250, 10] }, hint: 'plank: a board leaning up onto it' },
  cp:      { name: 'CHECKPOINT',  key: 'C', p: {} },
  sign:    { name: 'SIGN',        key: '', p: {}, text: true }
};
const PIECE_ORDER = ['flat', 'slope', 'kicker', 'landing', 'rollers', 'gap', 'drop', 'lake', 'bumps', 'logs', 'stairs', 'bridge', 'cp', 'sign'];
const OBJECT_ORDER = ['tires', 'car', 'boulder', 'pipe', 'beam', 'crate', 'stump', 'logpile'];
const ED_SKIES = [['default', 'THEME SKY'], ['morning', 'MORNING'], ['golden', 'GOLDEN HOUR'], ['sunset', 'SUNSET'], ['afterrain', 'RAINBOW'], ['rain', 'RAIN'], ['storm', 'THUNDERSTORM'], ['snownight', 'AURORA NIGHT']];
const ED_SKY_WX = {
  morning: { sky: 'morning', tint: 'rgba(255,225,195,0.10)' }, golden: { sky: 'golden', tint: 'rgba(255,160,70,0.13)' },
  sunset: { sky: 'sunset', tint: 'rgba(255,130,90,0.13)', glitter: true }, afterrain: { sky: 'afterrain', tint: 'rgba(255,140,110,0.12)' },
  rain: { sky: 'rain', tint: 'rgba(55,65,80,0.24)', rain: 0.55 }, storm: { sky: 'storm', tint: 'rgba(22,26,44,0.36)', rain: 0.9, bolts: 0.006 },
  snownight: { sky: 'snownight', tint: 'rgba(25,40,90,0.42)' }
};
const pieceDefaults = type => { const d = PIECES[type], o = { type }; for (const k in d.p) o[k] = d.p[k][0]; if (d.t) o.t = d.t; if (d.text) o.text = 'YOUR TEXT'; return o; };

// ---- levels: saved in MY LEVELS ----
const myLevels = () => Store.get('mylevels', []);
const saveLevels = a => Store.set('mylevels', a);
function newLevel() {
  const L = { id: Date.now().toString(36) + Math.floor(Math.random() * 1e4).toString(36), name: 'MY LEVEL ' + (myLevels().length + 1), theme: 'tropic', sky: 'default',
    pieces: [pieceDefaults('flat'), Object.assign(pieceDefaults('slope'), { dy: 120 }), pieceDefaults('kicker'), Object.assign(pieceDefaults('landing'), { vx: 12, vy: -8 }), pieceDefaults('flat')], made: Date.now() };
  const a = myLevels(); a.push(L); saveLevels(a); return L;
}
function storeLevel(L) { const a = myLevels(), i = a.findIndex(x => x.id === L.id); L.made = Date.now(); if (i >= 0) a[i] = L; else a.push(L); saveLevels(a); }
function levelHash(L) { const s = JSON.stringify([L.theme, L.pieces.map(p => Object.assign({}, p, { vx: undefined, vy: undefined }))]); let h = 7; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; return Math.abs(h) % 1e6 + 2; }

// build a level into a real track. `spans` (optional) collects where each piece sits.
function buildLevel(L, spans) {
  const b = makeTrackBuilder();
  b.flat(360, 'road').sign(L.name, 'MY LEVEL ➜');
  let last = 'dirt';
  L.pieces.forEach((p, i) => {
    const a = b.pos(), t = p.t || last;
    switch (p.type) {
      case 'flat': b.flat(p.len, t); break;
      case 'slope': b.slope(p.len, p.dy, t); break;
      case 'kicker': b.ramp(p.len, -p.h, t); break;
      case 'landing': {
        // until AUTO LANDINGS measures it, guess the take-off from the piece before (a kicker's angle at a medium speed)
        const prev = L.pieces[i - 1], ang = prev && prev.type === 'kicker' ? Math.atan(2 * prev.h / prev.len) : 0.5;
        const vx = p.vx || 13 * Math.cos(ang), vy = p.vy ?? -13 * Math.sin(ang);
        b.lander(vx, vy, p.hang, p.clear, p.out, t, 0, 0, p.lift || 0, p.floor || 0); break;
      }
      case 'rollers': b.hills(p.len, p.h, p.n, t, p.dy || 0); break;
      case 'gap': b.gap(p.w, 300 + Math.max(0, p.fall), p.fall, false); break;
      case 'drop': b.drop(p.h, t); break;
      case 'lake': b.flat(30, 'sand').pond(p.len).flat(30, 'sand'); break;
      case 'bumps': b.bumps(p.len, 'rock', p.dy || 0); break;
      case 'logs': b.flat(60, t).log(p.h).flat(60, t); break;
      case 'stairs': b.stairs(p.n, p.rise, p.run); break;
      case 'bridge': b.bridge(p.len); break;
      case 'tires': b.tires(p.cols, p.rows); break;
      case 'car': b.car(!!p.crushed); break;
      case 'boulder': b.boulder(p.r); break;
      case 'pipe': b.pipe(p.r); break;
      case 'beam': b.beam(p.len, p.h, p.plank); break;
      case 'crate': b.crate(p.w, p.h); break;
      case 'stump': b.stump(p.h); break;
      case 'logpile': b.logpile(p.n, p.plank); break;
      case 'cp': b.flat(60, t).cp().flat(60, t); break;
      case 'sign': b.flat(80, t).sign(p.text || '', '').flat(60, t); break;
    }
    if (p.t) last = p.t;
    if (spans) { const e = b.pos(); spans[i] = { x0: a.x, y0: a.y, x1: e.x, y1: e.y }; }
  });
  return b.finish(800, last);
}
const BASE_TRACKS = TRACKS.length;
function customDef(L) {
  return { id: 'my_' + L.id, name: L.name, sub: 'MY LEVEL', theme: L.theme, custom: L, rev: levelHash(L), build: () => buildLevel(L),
    gold: L.gold || 0, silver: L.silver || 0, wx: L.sky && L.sky !== 'default' ? ED_SKY_WX[L.sky] : null };
}
// a custom level rides as an extra entry at the end of TRACKS (the track picker only cycles the real ones)
function loadCustom(L) { TRACKS.length = BASE_TRACKS; TRACKS.push(customDef(L)); loadTrack(BASE_TRACKS); }

// ---- share codes ----
function levelCode(L) {
  const s = JSON.stringify({ n: L.name, th: L.theme, sk: L.sky, p: L.pieces });
  return 'TB1-' + btoa(unescape(encodeURIComponent(s))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
function levelFromCode(code) {
  try {
    const c = code.trim().replace(/^TB1-/, '').replace(/-/g, '+').replace(/_/g, '/');
    const o = JSON.parse(decodeURIComponent(escape(atob(c + '==='.slice((c.length + 3) % 4)))));
    if (!o || !Array.isArray(o.p)) return null;
    const pieces = o.p.filter(p => p && PIECES[p.type]).slice(0, 400);
    return { id: Date.now().toString(36) + Math.floor(Math.random() * 1e4).toString(36), name: String(o.n || 'SHARED LEVEL').slice(0, 28).toUpperCase(), theme: THEMES[o.th] ? o.th : 'tropic', sky: ED_SKY_WX[o.sk] ? o.sk : 'default', pieces, made: Date.now() };
  } catch (e) { return null; }
}
function copyText(s) { try { navigator.clipboard.writeText(s); return true; } catch (e) { return false; } }

// ---- AUTO LANDINGS: a test rider rides the level and every landing is reshaped to the speed it really takes off at ----
function autoLandings(L) {
  const lands = L.pieces.filter(p => p.type === 'landing'); if (!lands.length) return 'NO LANDINGS TO SHAPE';
  let air = [];
  for (let pass = 0; pass < 5; pass++) {
    const t = buildLevel(L), s = createSim(t, BIKES[bikeIdx]), lips = t.M.lips || [], got = [];
    let lx = -1e9, a = 0; air = [];
    for (let f = 0; f < 60 * 150 && !s.finished && !s.crashed; f++) {
      const m = s.mid(), g1 = s.groundY(m.x + 60), g0 = s.groundY(m.x - 60), sl = isFinite(g1) && isFinite(g0) ? Math.atan2(g1 - g0, 120) : 0;
      s.step({ gas: 1, brake: 0, lean: -Math.max(-1, Math.min(1, (s.angle() - sl) * 3)) });
      for (let k = 0; k < lips.length; k++) if (!got[k] && lx < lips[k] && s.p[0].x >= lips[k]) got[k] = [(s.p[0].x - s.p[0].px) * 2, (s.p[0].y - s.p[0].py) * 2];
      lx = s.p[0].x;
      if (!s.contact[0] && !s.contact[1]) a++; else { if (a > 30) air.push((a / 60).toFixed(1) + 's'); a = 0; }
    }
    lands.forEach((p, k) => { if (got[k]) { p.vx = +(p.vx ? 0.5 * p.vx + 0.5 * got[k][0] : got[k][0]).toFixed(2); p.vy = +(p.vy != null ? 0.5 * p.vy + 0.5 * got[k][1] : got[k][1]).toFixed(2); } });
  }
  return 'LANDINGS SHAPED' + (air.length ? ' · AIR ' + air.join(' ') : '');
}

// ---- the editor itself ----
let ED = null;
function openEditor(L) {
  ED = { L, sel: Math.max(0, L.pieces.length - 1), zoom: 0.55, cx: 0, cy: 0, spans: [], undo: [], redo: [], hits: [], msg: '', msgT: 0, drag: null, mouse: { x: 0, y: 0 }, help: false, dirty: false };
  edRebuild(true);
  state = 'editor'; ghosts = []; popups = []; parts = []; debris = []; wakes = [];
}
function edRebuild(center) {
  ED.spans = []; const L = ED.L;
  TRACKS.length = BASE_TRACKS; const d = customDef(L); d.built = buildLevel(L, ED.spans); TRACKS.push(d); loadTrack(BASE_TRACKS);
  if (center) { const s = ED.spans[ED.sel] || { x0: 0, y0: 0 }; edLook(s.x0, s.y0); }
}
function edLook(x, y) { const z = SC * ED.zoom; ED.cx = x - W / z * 0.45; ED.cy = y - H / z * 0.55; }
function edSnap() { ED.undo.push(JSON.stringify(ED.L.pieces)); if (ED.undo.length > 80) ED.undo.shift(); ED.redo = []; }
function edChanged(msg) { ED.dirty = true; storeLevel(ED.L); edRebuild(false); if (msg) edMsg(msg); }
function edMsg(m) { ED.msg = m; ED.msgT = 150; }
function edAdd(type) {
  edSnap(); const p = pieceDefaults(type), at = Math.min(ED.L.pieces.length, ED.sel + 1);
  const prev = ED.L.pieces[at - 1]; if (PIECES[type].t && prev && prev.t && type !== 'kicker' && type !== 'landing') p.t = prev.t;
  ED.L.pieces.splice(at, 0, p); ED.sel = at; edChanged(PIECES[type].name + ' ADDED');
  const s = ED.spans[at]; if (s) { const z = SC * ED.zoom, sx = (s.x1 - ED.cx) * z, sy = (s.y1 - ED.cy) * z; if (sx > W * 0.72 || sx < 0 || sy > H * 0.8 || sy < 60) edLook((s.x0 + s.x1) / 2, (s.y0 + s.y1) / 2); }
}
function edDelete() { if (!ED.L.pieces.length) return; edSnap(); ED.L.pieces.splice(ED.sel, 1); ED.sel = Math.max(0, Math.min(ED.sel, ED.L.pieces.length - 1)); edChanged('PIECE DELETED'); }
function edMove(d) { const i = ED.sel, j = i + d, P = ED.L.pieces; if (j < 0 || j >= P.length) return; edSnap(); [P[i], P[j]] = [P[j], P[i]]; ED.sel = j; edChanged(); }
function edUndo(redo) { const from = redo ? ED.redo : ED.undo, to = redo ? ED.undo : ED.redo; if (!from.length) return; to.push(JSON.stringify(ED.L.pieces)); ED.L.pieces = JSON.parse(from.pop()); ED.sel = Math.min(ED.sel, ED.L.pieces.length - 1); edChanged(redo ? 'REDO' : 'UNDO'); }
function edParam(k, dir, big) {
  const p = ED.L.pieces[ED.sel]; if (!p) return; const d = PIECES[p.type].p[k]; if (!d) return;
  edSnap(); p[k] = +Math.max(d[1], Math.min(d[2], (p[k] ?? d[0]) + dir * d[3] * (big ? 5 : 1))).toFixed(2); edChanged();
}
function edSurf(dir) { const p = ED.L.pieces[ED.sel]; if (!p || !PIECES[p.type].t) return; edSnap(); p.t = SURFS[(SURFS.indexOf(p.t) + dir + SURFS.length) % SURFS.length]; edChanged(); }
function edTheme(dir) { const k = Object.keys(THEMES); ED.L.theme = k[(k.indexOf(ED.L.theme) + dir + k.length) % k.length]; edChanged('THEME: ' + ED.L.theme.toUpperCase()); }
function edSky(dir) { const i = ED_SKIES.findIndex(s => s[0] === ED.L.sky); ED.L.sky = ED_SKIES[(Math.max(0, i) + dir + ED_SKIES.length) % ED_SKIES.length][0]; edChanged('SKY: ' + ED_SKIES.find(s => s[0] === ED.L.sky)[1]); }
function edRename() { const n = prompt('Level name:', ED.L.name); if (n && n.trim()) { ED.L.name = n.trim().slice(0, 28).toUpperCase(); edChanged('RENAMED'); } }
function edSignText() { const p = ED.L.pieces[ED.sel]; if (!p || p.type !== 'sign') return; const n = prompt('Sign text:', p.text); if (n != null) { edSnap(); p.text = n.slice(0, 24).toUpperCase(); edChanged(); } }
function edTest(fromHere) {
  storeLevel(ED.L);
  if (ED.L.pieces.some(p => p.type === 'landing' && p.vx == null)) edMsg(autoLandings(ED.L));   // shape any brand-new landings before riding
  ED.testFrom = fromHere && ED.spans[ED.sel] ? ED.spans[ED.sel].x0 : null;
  loadCustom(ED.L); editingTest = true; startRide();
  if (ED.testFrom != null && sim) { sim.place(Math.max(M.start, ED.testFrom)); sim.started = true; }
}
function edBack() { storeLevel(ED.L); state = 'title'; ED = null; editingTest = false; TRACKS.length = BASE_TRACKS; loadTrack(0); openScreen('mylevels'); }
function edShare() { const c = levelCode(ED.L); edMsg(copyText(c) ? 'SHARE CODE COPIED TO CLIPBOARD' : 'SHARE CODE: ' + c.slice(0, 40) + '…'); if (!navigator.clipboard) prompt('Share code (copy it):', c); }
let editingTest = false;

// world <-> screen
const edZ = () => SC * ED.zoom;
const edToWorld = (sx, sy) => ({ x: ED.cx + sx / edZ(), y: ED.cy + sy / edZ() });
function edPieceAt(wx) { for (let i = 0; i < ED.spans.length; i++) { const s = ED.spans[i]; if (s && wx >= s.x0 && wx <= s.x1) return i; } return -1; }
// the drag handle: the end of the selected piece (moves its length and height)
function edHandle() { const s = ED.spans[ED.sel], p = ED.L.pieces[ED.sel]; if (!s || !p) return null; const d = PIECES[p.type].p; if (!d.len && !d.w && !d.h && !d.dy && !d.hang && !d.rise && !d.r && !d.rows && !d.n) return null; return { x: s.x1, y: s.y1 }; }

function edMouseDown(e) {
  if (state !== 'editor') return;
  const mx = e.clientX, my = e.clientY; ED.mouse = { x: mx, y: my };
  for (const h of ED.hits) if (mx >= h.x && mx <= h.x + h.w && my >= h.y && my <= h.y + h.h) { h.fn(e); Sound.blip(640, 0.04); e.preventDefault(); return; }
  const hd = edHandle(), z = edZ();
  if (hd && Math.hypot((hd.x - ED.cx) * z - mx, (hd.y - ED.cy) * z - my) < (ED.touch ? 34 : 16)) { edSnap(); ED.drag = { kind: 'handle', sx: mx, sy: my, p0: JSON.parse(JSON.stringify(ED.L.pieces[ED.sel])) }; return; }
  const w = edToWorld(mx, my), i = edPieceAt(w.x);
  ED.drag = { kind: 'pan', sx: mx, sy: my, cx: ED.cx, cy: ED.cy, moved: false, pick: i };
}
function edMouseMove(e) {
  if (state !== 'editor') return;
  ED.mouse = { x: e.clientX, y: e.clientY }; const D = ED.drag; if (!D) return;
  const z = edZ(), dx = (e.clientX - D.sx) / z, dy = (e.clientY - D.sy) / z;
  if (D.kind === 'pan') { if (Math.abs(e.clientX - D.sx) + Math.abs(e.clientY - D.sy) > 4) D.moved = true; ED.cx = D.cx - dx; ED.cy = D.cy - dy; return; }
  // handle: drag right = longer, drag down/up = height (whatever that piece's height is)
  const p = ED.L.pieces[ED.sel], d = PIECES[p.type].p, q = D.p0, lim = (k, v) => d[k] ? +Math.max(d[k][1], Math.min(d[k][2], Math.round(v / d[k][3]) * d[k][3])).toFixed(2) : undefined;
  if (d.len) p.len = lim('len', q.len + dx);
  if (d.w) p.w = lim('w', q.w + dx);
  if (d.dy) p.dy = lim('dy', q.dy + dy);
  if (d.h && p.type !== 'rollers') p.h = lim('h', q.h + (p.type === 'kicker' ? -dy : dy));
  if (d.fall) p.fall = lim('fall', q.fall + dy);
  if (p.type === 'landing') { p.out = lim('out', q.out + dx); }
  if (d.r) p.r = lim('r', q.r - dy / 2);
  if (d.rows) { p.rows = lim('rows', q.rows - dy / 21); p.cols = lim('cols', q.cols + dx / 46); }
  if (p.type === 'logpile') p.n = lim('n', q.n - dy / 26);
  if (p.type === 'stairs') { p.run = lim('run', q.run + dx / q.n); p.rise = lim('rise', q.rise + dy / q.n); }
  ED.dragMoved = true; edRebuild(false);
}
function edMouseUp(e) {
  if (state !== 'editor' || !ED.drag) return;
  const D = ED.drag; ED.drag = null;
  if (D.kind === 'handle') { if (ED.dragMoved) edChanged(); else ED.undo.pop(); ED.dragMoved = false; return; }
  if (!D.moved && D.pick >= 0) ED.sel = D.pick;
}
function edWheel(e) {
  if (state !== 'editor') return; e.preventDefault();
  const before = edToWorld(e.clientX, e.clientY);
  ED.zoom = Math.max(0.12, Math.min(2.2, ED.zoom * (e.deltaY > 0 ? 0.88 : 1.14)));
  const z = edZ(); ED.cx = before.x - e.clientX / z; ED.cy = before.y - e.clientY / z;
}
function edKey(e) {
  if (state !== 'editor') return;
  const k = e.key, ctrl = e.ctrlKey || e.metaKey, P = ED.L.pieces;
  if (ctrl && (k === 'z' || k === 'Z')) { edUndo(e.shiftKey); e.preventDefault(); return; }
  if (ctrl && (k === 'y' || k === 'Y')) { edUndo(true); e.preventDefault(); return; }
  if (ctrl && (k === 's' || k === 'S')) { storeLevel(ED.L); edMsg('SAVED'); e.preventDefault(); return; }
  if (ctrl) return;
  const sp = 40 / edZ() * (e.shiftKey ? 4 : 1);
  if (k === 'ArrowLeft') ED.cx -= sp; else if (k === 'ArrowRight') ED.cx += sp; else if (k === 'ArrowUp') ED.cy -= sp; else if (k === 'ArrowDown') ED.cy += sp;
  else if (k === 'Tab') { ED.sel = (ED.sel + (e.shiftKey ? -1 : 1) + P.length) % Math.max(1, P.length); const s = ED.spans[ED.sel]; if (s) edLook(s.x0, s.y0); }
  else if (k === 'Delete' || k === 'Backspace') edDelete();
  else if (k === ',' || k === '<') edMove(-1); else if (k === '.' || k === '>') edMove(1);
  else if (k === '[') edSurf(-1); else if (k === ']') edSurf(1);
  else if (k === 't' || k === 'T') edTest(e.shiftKey);
  else if (k === 'r' || k === 'R') edTest(true);
  else if (k === 'l' || k === 'L') { edMsg(autoLandings(ED.L)); edChanged(); }
  else if (k === 'h' || k === 'H' || k === '?') ED.help = !ED.help;
  else if (k === 'Escape') edBack();
  else if (k === 'Home') { const s = ED.spans[0]; if (s) edLook(s.x0, s.y0); }
  else if (k === 'End') { const s = ED.spans[P.length - 1]; if (s) edLook(s.x1, s.y1); }
  else if (k === 'c' || k === 'C') edAdd('cp');
  else { const t = PIECE_ORDER.find(t => PIECES[t].key && PIECES[t].key === k); if (t) edAdd(t); else return; }
  e.preventDefault(); e.stopPropagation();
}
(function () {
  const cv = document.getElementById('game') || document.querySelector('canvas');
  addEventListener('mousedown', e => { if (state === 'editor') edMouseDown(e); }, true);
  addEventListener('mousemove', e => { if (state === 'editor') edMouseMove(e); });
  addEventListener('mouseup', e => { if (state === 'editor') edMouseUp(e); });
  addEventListener('wheel', e => { if (state === 'editor') edWheel(e); }, { passive: false });
  addEventListener('keydown', e => { if (state === 'editor') edKey(e); }, true);
  // touch (the game blocks the browser's fake mouse clicks on phones, so the editor listens to the fingers itself)
  let pinch = null;
  const one = t => ({ clientX: t.clientX, clientY: t.clientY, preventDefault() {}, shiftKey: false });
  const two = e => { const a = e.touches[0], b = e.touches[1]; return { d: Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY), x: (a.clientX + b.clientX) / 2, y: (a.clientY + b.clientY) / 2 }; };
  addEventListener('touchstart', e => {
    if (state !== 'editor' || !ED) return; ED.touch = true; e.preventDefault();
    if (e.touches.length >= 2) { if (ED.drag && ED.drag.kind === 'handle') { if (!ED.dragMoved) ED.undo.pop(); ED.dragMoved = false; } ED.drag = null; const g = two(e); pinch = { d: g.d, x: g.x, y: g.y, zoom: ED.zoom, w: edToWorld(g.x, g.y) }; return; }
    edMouseDown(one(e.touches[0]));
  }, { capture: true, passive: false });
  addEventListener('touchmove', e => {
    if (state !== 'editor' || !ED) return; e.preventDefault();
    if (pinch && e.touches.length >= 2) { const g = two(e); ED.zoom = Math.max(0.12, Math.min(2.2, pinch.zoom * g.d / Math.max(20, pinch.d))); const z = edZ(); ED.cx = pinch.w.x - g.x / z; ED.cy = pinch.w.y - g.y / z; return; }
    if (e.touches.length === 1) edMouseMove(one(e.touches[0]));
  }, { capture: true, passive: false });
  addEventListener('touchend', e => {
    if (state !== 'editor' || !ED) return; e.preventDefault();
    if (pinch) { if (!e.touches.length) pinch = null; return; }
    if (!e.touches.length) edMouseUp(one(e.changedTouches[0]));
  }, { capture: true, passive: false });
})();

function editorUpdate() { if (ED && ED.msgT > 0) ED.msgT--; }

// ---- drawing ----
function edBtn(x, y, w, h, label, fn, o = {}) {
  ctx.fillStyle = o.on ? 'rgba(255,215,64,0.95)' : o.dim ? 'rgba(20,14,36,0.75)' : 'rgba(30,20,52,0.92)';
  rr(x, y, w, h, 7); ctx.fill(); ctx.strokeStyle = o.on ? '#fff3c4' : o.col || '#80deea'; ctx.lineWidth = 1.5; ctx.stroke();
  text(label, x + w / 2, y + h / 2 + (o.size || 12) * 0.36, o.size || 12, o.on ? '#1a1030' : o.col || '#e8f7ff');
  const u = ED.u || 1, pad = ED.touch ? 6 : 0; ED.hits.push({ x: x * u - pad, y: y * u - pad, w: w * u + pad * 2, h: h * u + pad * 2, fn });
}
function editorRender() {
  ED.hits = [];
  const SC0 = SC; SC = SC0 * ED.zoom; cam.x = ED.cx; cam.y = ED.cy;
  drawWorld(false);
  // piece outlines on the world: a band under each piece, the selected one lit up, and its drag handle
  ctx.save(); ctx.setTransform(DPR, 0, 0, DPR, 0, 0); ctx.scale(SC, SC); ctx.translate(-cam.x, -cam.y);
  ED.spans.forEach((s, i) => {
    if (!s || s.x1 < cam.x - 50 || s.x0 > cam.x + W / SC + 50) return;
    const on = i === ED.sel, top = Math.min(s.y0, s.y1) - 260 / ED.zoom * 0.5;
    if (on) { ctx.fillStyle = 'rgba(255,215,64,0.12)'; ctx.fillRect(s.x0, top, s.x1 - s.x0, 2000); }
    ctx.strokeStyle = on ? 'rgba(255,215,64,0.9)' : 'rgba(255,255,255,0.25)'; ctx.lineWidth = 2 / SC; ctx.setLineDash([8 / SC, 6 / SC]);
    ctx.beginPath(); ctx.moveTo(s.x0, s.y0 - 220 / SC); ctx.lineTo(s.x0, s.y0 + 30 / SC); ctx.stroke(); ctx.setLineDash([]);
    ctx.save(); ctx.translate(s.x0 + 6 / SC, s.y0 - 200 / SC); ctx.scale(1 / SC, 1 / SC); text((i + 1) + ' ' + PIECES[ED.L.pieces[i].type].name, 0, 0, 11, on ? '#ffd740' : 'rgba(255,255,255,0.6)', 'left'); ctx.restore();
  });
  const hd = edHandle();
  if (hd) { ctx.fillStyle = '#ffd740'; ctx.strokeStyle = '#1a1030'; ctx.lineWidth = 3 / SC; ctx.beginPath(); ctx.arc(hd.x, hd.y, 9 / SC, 0, 7); ctx.fill(); ctx.stroke(); }
  for (const L of M.lift || []) { ctx.strokeStyle = 'rgba(180,230,255,0.5)'; ctx.setLineDash([10 / SC, 8 / SC]); ctx.strokeRect(L.x1, L.top, L.x2 - L.x1, L.bot - L.top); ctx.setLineDash([]); }
  ctx.restore();
  SC = SC0;
  // ---- panels (screen space), scaled down to fit small screens (phones) ----
  const u = ED.u = Math.max(0.62, Math.min(1, W / 1250, H / 640)), W0 = W, H0 = H;
  ctx.setTransform(DPR * u, 0, 0, DPR * u, 0, 0);
  W = W0 / u; H = H0 / u;   // lay the panels out in the scaled space (restored at the end)
  const L = ED.L;
  // top bar
  ctx.fillStyle = 'rgba(12,8,24,0.82)'; ctx.fillRect(0, 0, W, 48);
  text('LEVEL EDITOR', 14, 30, 15, '#ffd740', 'left');
  edBtn(140, 8, 210, 32, L.name, edRename, { col: '#ffffff' });
  edBtn(358, 8, 26, 32, '◀', () => edTheme(-1)); edBtn(386, 8, 120, 32, 'THEME: ' + L.theme.toUpperCase(), () => edTheme(1), { size: 11 }); edBtn(508, 8, 26, 32, '▶', () => edTheme(1));
  const skyName = (ED_SKIES.find(s => s[0] === L.sky) || ED_SKIES[0])[1];
  edBtn(542, 8, 26, 32, '◀', () => edSky(-1)); edBtn(570, 8, 140, 32, 'SKY: ' + skyName, () => edSky(1), { size: 11 }); edBtn(712, 8, 26, 32, '▶', () => edSky(1));
  const rx = W - 10;
  edBtn(rx - 70, 8, 70, 32, 'EXIT', edBack, { col: '#ff8a80' });
  edBtn(rx - 148, 8, 72, 32, 'SHARE', edShare);
  edBtn(rx - 268, 8, 114, 32, 'AUTO LANDINGS', () => { edMsg(autoLandings(ED.L)); edChanged(); }, { size: 11 });
  edBtn(rx - 386, 8, 112, 32, '▶ TEST RIDE', () => edTest(false), { on: true });
  edBtn(rx - 444, 8, 52, 32, 'UNDO', () => edUndo(false), { size: 10, dim: !ED.undo.length });
  // palette (bottom)
  const ph = 92; ctx.fillStyle = 'rgba(12,8,24,0.82)'; ctx.fillRect(0, H - ph, W, ph);
  const bw = Math.min(104, (W - 20) / PIECE_ORDER.length - 4); let x = 10;
  text('ADD AFTER SELECTED:', 10, H - ph - 6, 10, 'rgba(255,255,255,0.7)', 'left');
  for (const t of PIECE_ORDER) { const d = PIECES[t]; edBtn(x, H - ph + 8, bw, 34, (d.key ? d.key + ' ' : '') + d.name, () => edAdd(t), { size: bw < 80 ? 9 : 10 }); x += bw + 4; }
  x = 10; text('OBSTACLES', x, H - 20, 10, '#ffd740', 'left'); x += 78;
  for (const t of OBJECT_ORDER) { const d = PIECES[t]; edBtn(x, H - 44, Math.min(118, bw * 1.2), 34, d.name, () => edAdd(t), { size: 10, col: '#ffcc80' }); x += Math.min(118, bw * 1.2) + 4; }
  // selected piece panel (right)
  const p = L.pieces[ED.sel];
  if (p) {
    const d = PIECES[p.type], keys = Object.keys(d.p), pw = 250, phh = 92 + keys.length * 32 + (d.t ? 34 : 0) + (d.text ? 34 : 0) + (d.hint ? 18 : 0), px = W - pw - 10, py = 58;
    ctx.fillStyle = 'rgba(12,8,24,0.86)'; rr(px, py, pw, phh, 10); ctx.fill(); ctx.strokeStyle = '#ffd740'; ctx.lineWidth = 1.5; ctx.stroke();
    text((ED.sel + 1) + ' / ' + L.pieces.length + '  ' + d.name, px + 12, py + 24, 14, '#ffd740', 'left');
    let y = py + 38;
    if (d.hint) { text(d.hint, px + 12, y + 8, 9, 'rgba(255,255,255,0.65)', 'left', false); y += 18; }
    for (const k of keys) {
      const v = p[k] ?? d.p[k][0];
      text(k.toUpperCase(), px + 12, y + 20, 11, '#cfd8dc', 'left');
      edBtn(px + 96, y + 4, 28, 26, '−', e => edParam(k, -1, e.shiftKey)); text(String(v), px + 160, y + 22, 13, '#ffffff'); edBtn(px + 196, y + 4, 28, 26, '+', e => edParam(k, 1, e.shiftKey));
      y += 32;
    }
    if (d.t) { text('SURFACE', px + 12, y + 20, 11, '#cfd8dc', 'left'); edBtn(px + 96, y + 4, 128, 26, '◀ ' + (p.t || '').toUpperCase() + ' ▶', e => edSurf(e.shiftKey ? -1 : 1), { size: 11 }); y += 34; }
    if (d.text) { edBtn(px + 12, y + 4, pw - 24, 26, 'EDIT TEXT: ' + p.text, edSignText, { size: 10 }); y += 34; }
    edBtn(px + 12, y + 6, 54, 28, '◀ MOVE', () => edMove(-1), { size: 9 }); edBtn(px + 70, y + 6, 54, 28, 'MOVE ▶', () => edMove(1), { size: 9 });
    edBtn(px + 128, y + 6, 54, 28, 'RIDE ▶', () => edTest(true), { size: 9 }); edBtn(px + 186, y + 6, 52, 28, 'DELETE', edDelete, { size: 9, col: '#ff8a80' });
  }
  // help + message
  if (ED.help) {
    const lines = ['MOUSE: click a piece to select it · drag the yellow handle to stretch it · drag to pan · wheel to zoom',
      'KEYS: 1-9, 0, C add pieces · Del delete · , . move · [ ] surface · Tab next piece · Home / End',
      'T test ride from the start · R ride from the selected piece · L auto-shape landings · Ctrl+Z undo · Ctrl+S save · Esc exit',
      'Each piece is added after the selected one. Landings fit the jump before them: press L after changing a jump.'];
    ctx.fillStyle = 'rgba(12,8,24,0.9)'; rr(10, 58, Math.min(W - 280, 760), 24 + lines.length * 20, 10); ctx.fill();
    lines.forEach((l, i) => text(l, 22, 80 + i * 20, 11, '#e8f7ff', 'left', false));
  } else text('H: HELP & KEYS', 14, 70, 10, 'rgba(255,255,255,0.55)', 'left');
  if (ED.msgT > 0) { ctx.globalAlpha = Math.min(1, ED.msgT / 30); text(ED.msg, W / 2, H - ph - 26, 15, '#ffd740'); ctx.globalAlpha = 1; }
  W = W0; H = H0;
}

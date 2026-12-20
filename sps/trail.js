// =========================================================
// TRAIL.JS - THE COASTAL TRAIL DIRTBIKE RIDE
// The trip from NEON HIGHWAY to the ARCADE GRAVEYARD is a 4-player
// side-view dirtbike race instead of a jetpack flight.
//   Gas = ZR / RT (or A)   Brake = ZL / LT (or B)
//   Lean = left stick (left/right or up/down) - your weight slides over the bike
//   Back to checkpoint = Y   Kid mode (keeps the bike upright) = RB
//   Keyboard: up = gas, down = brake, left/right = lean, jump = checkpoint, dash = kid mode
// Bike physics: bike-physics.js, shared with THROTTLE BOTS (suspension, flips,
// landing grades, 12 o'clock wheelies held on the rear brake, ice).
// Load AFTER flight.js and bike-physics.js.
// =========================================================
window.Game = window.Game || {};

window.Game.Trail = (function () {
  const isTrip = nw => !!nw && !!window.Game.stageForWave && window.Game.stageForWave(nw) === 4 && window.Game.stageForWave(nw - 1) === 3;

  // ================= PHYSICS (same as the preview) =================
  // ================= TRACK =================
  function buildTrack(kind) {
    const pts = [[-600, 0], [0, 0]], surf = ['road'], extra = [];
    const M = { checkpoints: [], gaps: [], wind: [], bridges: [], finish: 0, drop: null, start: 120, gears: [], secret: null };
    let x = 0, y = 0;
    const push = (nx, ny, t) => { pts.push([nx, ny]); surf.push(t); };
    const flat = (len, t) => { const n = Math.max(1, Math.round(len / 40)); for (let i = 1; i <= n; i++) push(x + len * i / n, y, t); x += len; };
    const slope = (len, dy, t) => { const n = Math.max(2, Math.round(len / 20)), y0 = y; for (let i = 1; i <= n; i++) { const k = i / n; push(x + len * k, y0 + dy * (1 - Math.cos(Math.PI * k)) / 2, t); } x += len; y = y0 + dy; };
    const ramp = (len, dy, t) => { const n = Math.max(2, Math.round(len / 20)), y0 = y; for (let i = 1; i <= n; i++) { const k = i / n; push(x + len * k, y0 + dy * k * k, t); } x += len; y = y0 + dy; };
    const hills = (len, amp, waves, t) => { const n = Math.max(2, Math.round(len / 20)), y0 = y; for (let i = 1; i <= n; i++) { const k = i / n; push(x + len * k, y0 - amp * Math.sin(Math.PI * 2 * waves * k), t); } x += len; };
    const bumps = (len) => { const n = Math.round(len / 34); for (let i = 1; i <= n; i++) push(x + len * i / n, y - (i % 2 ? 7 + (i * 37 % 6) : 0), 'rock'); x += len; };
    const gap = (w, depth, landDy, windy) => {
      const top = y, g = { x1: x, x2: x + w, top, land: y + landDy, water: top + depth, windy };
      M.gaps.push(g);
      if (windy) M.wind.push({ x1: x - 260, x2: x + w + 120, top });
      push(x + 2, top + depth, 'cliff'); push(x + w - 2, top + depth, 'water'); push(x + w, y + landDy, 'cliff');
      x += w; y += landDy;
    };
    const cp = () => M.checkpoints.push({ x: x - 40, y });
    const stepDown = (h, t) => { push(x + 2, y + h, t); x += 2; y += h; };   // a little ledge to drop off (the suspension soaks it up)

    if (kind === 'trial') {
      // MOON TRIALS (bonus, unlocked by beating the Colossus): the Throttle Bots MOON BASE layout.
      // Extra-low gravity: long kickers into crater bowls, a rolling crater field and one giant moon jump.
      M.grav = 0.4;
      surf[0] = 'road';
      flat(480, 'road'); flat(400, 'moon');
      ramp(170, -70, 'moon'); slope(900, 300, 'moon'); flat(200, 'moon');           // the first float, down into a crater
      slope(600, -230, 'moon'); ramp(150, -60, 'moon'); slope(1000, 330, 'moon'); flat(200, 'moon');   // climb out and kick off the rim
      cp();
      hills(1200, 40, 3, 'moon'); flat(120, 'moon'); bumps(360); flat(200, 'moon');   // the crater field
      ramp(190, -95, 'moon'); slope(1200, 380, 'moon'); flat(300, 'moon');           // the giant moon jump: room for doubles
      cp();
      slope(500, -180, 'moon'); flat(100, 'moon'); ramp(140, -50, 'moon'); slope(700, 230, 'moon'); flat(200, 'moon');
      cp();
      hills(700, 26, 2, 'moon'); ramp(160, -70, 'moon'); slope(800, 280, 'moon');
      M.finish = x; flat(900, 'moon');
      M.end = x;
      return { pts, surf, M, extra };
    }
    if (kind === 'moon') {
      // ICE MOON BASE boss chase: low gravity, ice crevasses, a canyon in the middle, a crater wall at the end.
      // Reworked for the suspension bike: every crevasse lands on a long downslope, smooth rollers, slick ice sheets.
      M.grav = 0.7; M.finish = Infinity;
      surf[0] = 'base';
      flat(620, 'base');
      cp();
      hills(700, 26, 1.5, 'moon');
      flat(220, 'moon'); ramp(160, -46, 'moon'); gap(185, 280, 30, false); slope(420, 150, 'moon'); flat(160, 'moon');
      cp();
      hills(520, 20, 1, 'moon'); flat(260, 'ice'); flat(80, 'moon');       // a sheet of ice: ease off the gas or spin up
      slope(380, -160, 'moon'); flat(200, 'moon');
      ramp(170, -52, 'moon'); gap(205, 320, 40, false); slope(460, 170, 'moon'); flat(220, 'moon');
      cp();
      hills(620, 30, 1, 'moon'); flat(160, 'moon'); stepDown(50, 'moon'); slope(260, 40, 'moon'); flat(160, 'moon');   // a ledge to drop off
      // THE CANYON: phase 1 ends here
      ramp(230, -72, 'moon');
      M.canyon = { x1: x, x2: x + 380 };
      gap(380, 560, 70, false);
      slope(520, 190, 'moon'); flat(220, 'moon');
      cp();
      hills(700, 26, 1.5, 'moon'); flat(200, 'ice'); flat(60, 'moon');
      ramp(150, -46, 'moon'); gap(185, 280, 30, false); slope(420, 150, 'moon'); flat(160, 'moon');
      cp();
      hills(600, 24, 1.5, 'moon'); slope(300, -120, 'moon'); flat(220, 'moon'); slope(320, 140, 'moon');
      cp();
      // LONGER CHASE: two big low-gravity long jumps over wide crevasses (land on the long downslope),
      // with room in between to catch it and smash it before it reaches the crater wall
      flat(260, 'moon'); ramp(240, -82, 'moon'); gap(420, 560, 92, false); slope(560, 200, 'moon'); flat(200, 'moon');
      cp();
      hills(560, 22, 1.2, 'moon'); flat(260, 'ice'); flat(120, 'moon'); slope(320, -120, 'moon'); flat(240, 'moon');
      cp();
      flat(260, 'moon'); ramp(270, -110, 'moon'); gap(450, 620, 130, false); slope(640, 240, 'moon'); flat(240, 'moon');
      cp();
      hills(520, 20, 1, 'moon'); slope(300, -110, 'moon'); flat(200, 'moon'); slope(320, 120, 'moon');
      cp();
      flat(500, 'moon'); flat(240, 'ice'); flat(360, 'moon');
      M.wall = x;
      slope(260, -440, 'moon'); flat(500, 'moon');
      M.end = x;
      return { pts, surf, M, extra };
    }

    // highway off-ramp: a long straight to pop a wheelie (ride the brake to hold it way up: 12 O'CLOCK!)
    flat(900, 'road'); slope(240, 50, 'road');
    cp();
    hills(760, 30, 1.5, 'dirt');
    slope(420, -170, 'dirt'); flat(140, 'dirt');
    // waterfall gap #1: a kicker, and a long downhill to land on
    ramp(170, -56, 'dirt'); gap(220, 300, 40, false); slope(460, 150, 'dirt'); flat(140, 'dirt');
    cp();
    bumps(420);
    flat(60, 'dirt');
    M.bridges.push({ x1: x, x2: x + 380 }); hills(380, -14, 0.5, 'bridge');
    flat(100, 'dirt');
    // rhythm section: three doubles, land each one on its downslope
    for (let k = 0; k < 3; k++) { ramp(110, -42, 'dirt'); slope(230, 42, 'dirt'); }
    flat(120, 'dirt'); stepDown(60, 'dirt'); slope(260, 50, 'dirt'); flat(120, 'dirt');   // a step-down: soak it up
    cp();
    // the big climb - with a hidden kicker on top: hit it flat out and you fly up onto the secret cliff-top route
    slope(460, -280, 'dirt');
    cp();
    ramp(90, -30, 'dirt');
    const kx = x, ky = y;
    slope(280, 180, 'dirt'); flat(110, 'dirt');
    {
      // the secret ledge: a high shelf over the windy waterfall, with spare parts to grab; it drops you back on the trail past the gap
      // the lip sits where a flat-out rider's wheels pass above it but a slower rider's head passes below it
      const lp = [], ls = [], L0 = kx + +(globalThis.__L0 ?? 240), L1 = kx + 985, LIP = +(globalThis.__LIP ?? 20), TOP = +(globalThis.__TOP ?? -75);
      for (let lx = L0; lx <= L1; lx += 20) {
        const k = (lx - L0) / (L1 - L0), up = Math.min(1, (lx - L0) / 320);
        lp.push([lx, ky + LIP + (TOP - LIP) * (1 - Math.cos(Math.PI * up)) / 2 + 5 * Math.sin(k * 17) * up - (k > 0.88 ? 16 * Math.sin(Math.PI / 2 * Math.min(1, (k - 0.88) / 0.12)) : 0)]);   // a little lip at the end so you leave it level and land on the long downhill
        ls.push('secret');
      }
      ls.pop();
      extra.push({ pts: lp, surf: ls });
      M.secret = { x1: L0, x2: L1, pts: lp, kick: kx };
      M.gears = [];
      for (let gx = L0 + 50; gx < L1 - 20; gx += 64) { const i = Math.round((gx - L0) / 20); M.gears.push({ x: gx, y: lp[Math.min(lp.length - 1, i)][1] - 34 }); }
    }
    // windy waterfall gap #2
    ramp(190, -64, 'dirt'); gap(235, 360, 120, true); slope(640, 250, 'dirt'); flat(160, 'dirt');
    cp();
    flat(120, 'dirt'); hills(520, 28, 1.5, 'dirt'); flat(80, 'dirt');
    // last climb, then the cliff drop into the graveyard
    slope(320, -130, 'dirt'); ramp(90, -30, 'dirt');
    M.drop = { x, top: y };
    push(x + 2, y + 200, 'cliff'); x += 2; y += 200;
    slope(460, 150, 'grave'); flat(260, 'grave');
    M.finish = x; flat(1600, 'grave');
    M.end = x;
    return { pts, surf, M, extra };
  }

  // ================= PHYSICS =================
  // the bike: the shared Throttle Bots physics (bike-physics.js). Everyone rides the all-rounder.
  const BIKE = window.Game.BikePhysics.BIKES.scrapper;
  function createSim(track) { return window.Game.BikePhysics.createSim(track, BIKE); }
  // how high the front is up in a wheelie (radians above the ground's slope), 0 when not wheelieing
  function wheelieUp(sim) {
    if (!sim.contact[0] || sim.contact[1]) return 0;
    const m = sim.mid(), a = sim.groundY(m.x - 30, m.y), b = sim.groundY(m.x + 30, m.y), sl = isFinite(a) && isFinite(b) ? Math.atan2(b - a, 60) : 0;
    return Math.max(0, sl - sim.angle());
  }
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  // send a rider to checkpoint idx (1 = the first one, 0 = the start) and drop them in there
  function toCp(sim, idx) { sim.cpIdx = idx; sim.lastCp = sim.T.M.checkpoints[idx - 1] || null; sim.respawn(); }

  // ---------------- shared state ----------------
  const W = 960, H = 520; const SC = 0.86;
  const cam = { x: 0, y: -200 };
  const TRACKS = { coastal: buildTrack('coastal'), moon: buildTrack('moon'), trial: buildTrack('trial') };
  const WORLDS = { coastal: createSim(TRACKS.coastal), moon: createSim(TRACKS.moon), trial: createSim(TRACKS.trial) };
  let kind = 'coastal', track = TRACKS.coastal, M = track.M, world = WORLDS.coastal;
  function useTrack(k) { kind = k; track = TRACKS[k]; M = track.M; world = WORLDS[k]; buildTerrainPath(); }
  let parts = [], popups = [];
  let riders = [], active = false, T = 0, nextWave = 0, phase = 'ride', firstFinishT = 0, resultsT = 0, order = [];
  const leadCp = () => riders.reduce((a, r) => Math.max(a, r.sim.cpIdx), 0);

  // ---------- particles ----------
  function puff(x, y, col, n, spread = 1.5, up = 1.2, life = 40, sz = 4) {
    for (let i = 0; i < n; i++) parts.push({ x, y, vx: (Math.random() - 0.5) * spread * 2, vy: -Math.random() * up, life: life * (0.6 + Math.random() * 0.6), max: life, col, sz: sz * (0.6 + Math.random() * 0.8), g: 0.02 });
  }

  // ---------- drawing helpers ----------
  function capsule(x1, y1, x2, y2, w, fill, edge = '#15171c') {
    ctx.lineCap = 'round';
    ctx.strokeStyle = edge; ctx.lineWidth = w + 3; ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
    ctx.strokeStyle = fill; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
    // highlight
    const dx = x2 - x1, dy = y2 - y1, L = Math.hypot(dx, dy) || 1, ox = -dy / L * w * 0.22, oy = dx / L * w * 0.22;
    ctx.strokeStyle = 'rgba(255,255,255,0.22)'; ctx.lineWidth = Math.max(1, w * 0.22); ctx.beginPath(); ctx.moveTo(x1 - ox, y1 - oy); ctx.lineTo(x2 - ox, y2 - oy); ctx.stroke();
  }
  function servo(x, y, r, col = '#546e7a') {
    ctx.fillStyle = '#15171c'; ctx.beginPath(); ctx.arc(x, y, r + 1.5, 0, 7); ctx.fill();
    ctx.fillStyle = col; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
    ctx.fillStyle = '#cfd8dc'; ctx.beginPath(); ctx.arc(x, y, r * 0.35, 0, 7); ctx.fill();
  }
  function ik(ax, ay, bx, by, l1, l2, bend) {
    const dx = bx - ax, dy = by - ay, d = Math.min(l1 + l2 - 0.01, Math.hypot(dx, dy)) || 0.01;
    const a = Math.acos(Math.max(-1, Math.min(1, (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d))));
    const base = Math.atan2(dy, dx) + a * bend;
    return [ax + Math.cos(base) * l1, ay + Math.sin(base) * l1];
  }
  function rr(x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }

  function drawWheel(x, y, r, spin) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(spin);
    // knobby tire
    ctx.fillStyle = '#121316';
    ctx.beginPath(); for (let k = 0; k < 28; k++) { const a = k / 28 * Math.PI * 2, rr2 = r + (k % 2 ? 0 : 2.4); ctx.lineTo(Math.cos(a) * rr2, Math.sin(a) * rr2); } ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#2b2e35'; ctx.beginPath(); ctx.arc(0, 0, r - 3, 0, 7); ctx.fill();
    ctx.fillStyle = '#0d0e11'; ctx.beginPath(); ctx.arc(0, 0, r - 6, 0, 7); ctx.fill();
    // spokes + rim
    ctx.strokeStyle = '#90a4ae'; ctx.lineWidth = 1.2;
    for (let k = 0; k < 12; k++) { const a = k / 12 * Math.PI * 2; ctx.beginPath(); ctx.moveTo(Math.cos(a) * 3, Math.sin(a) * 3); ctx.lineTo(Math.cos(a + 0.3) * (r - 6), Math.sin(a + 0.3) * (r - 6)); ctx.stroke(); }
    ctx.strokeStyle = '#b0bec5'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, 0, r - 6, 0, 7); ctx.stroke();
    servo(0, 0, 4, '#ff9100');
    ctx.restore();
  }

  // ---------- scenery ----------
  function seeded(i) { const v = Math.sin(i * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); }
  const farPeaks = [], midHills = [];
  for (let i = 0; i < 80; i++) farPeaks.push({ x: i * 260 + seeded(i) * 120, h: 140 + seeded(i + 9) * 170, w: 200 + seeded(i + 3) * 160, fall: seeded(i + 5) < 0.3 });
  for (let i = 0; i < 140; i++) midHills.push({ x: i * 170 + seeded(i + 40) * 80, h: 60 + seeded(i + 41) * 90, tree: seeded(i + 42) });

  function drawSky(t) {
    // shader sky (sky.js) draws the gradient, Milky Way and stars behind the game; we keep the striped synthwave sun
    const fx = window.SKYFX && SKYFX.on && SKYFX.ready;
    if (fx) ctx.clearRect(0, 0, W, H);
    else {
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#120624'); g.addColorStop(0.45, '#3a0f4a'); g.addColorStop(0.72, '#a8326a'); g.addColorStop(0.9, '#ff7a45'); g.addColorStop(1, '#ffb347');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    // stars
    ctx.fillStyle = '#fff';
    for (let i = 0; i < 60; i++) { const sx = (seeded(i) * W * 1.3 - cam.x * 0.02) % W, sy = seeded(i + 99) * H * 0.4; ctx.globalAlpha = 0.25 + 0.5 * Math.abs(Math.sin(t * 0.02 + i)); ctx.fillRect((sx + W) % W, sy, 1.5, 1.5); }
    ctx.globalAlpha = 1;
    }
    // striped sunset sun
    const sx = W * 0.62 - cam.x * 0.01 % 40, sy = H * 0.66, r = Math.min(W, H) * 0.2;
    const sg = ctx.createLinearGradient(0, sy - r, 0, sy + r); sg.addColorStop(0, '#ffe57f'); sg.addColorStop(1, '#ff4081');
    ctx.save(); ctx.beginPath(); ctx.arc(sx, sy, r, 0, 7); ctx.clip(); ctx.fillStyle = sg; ctx.fillRect(sx - r, sy - r, r * 2, r * 2);
    ctx.fillStyle = '#a8326a'; for (let k = 0; k < 6; k++) { const yy = sy + r * (0.15 + k * 0.15); ctx.fillRect(sx - r, yy, r * 2, 2 + k * 1.3); }
    ctx.restore();
    ctx.fillStyle = 'rgba(255,200,120,0.12)'; ctx.beginPath(); ctx.arc(sx, sy, r * 1.5, 0, 7); ctx.fill();
  }
  function drawFar(t) {
    const base = H * 0.78 + (-cam.y - 200) * SC * 0.05;
    ctx.fillStyle = '#2a0f3d';
    for (const p of farPeaks) {
      const x = (p.x - cam.x * 0.12) * SC; if (x < -400 * SC || x > W + 400 * SC) continue;
      ctx.beginPath(); ctx.moveTo(x - p.w * SC, base); ctx.lineTo(x - p.w * 0.2 * SC, base - p.h * SC); ctx.lineTo(x, base - p.h * 1.08 * SC); ctx.lineTo(x + p.w * 0.25 * SC, base - p.h * 0.9 * SC); ctx.lineTo(x + p.w * SC, base); ctx.fill();
      if (p.fall) {
        // far-off waterfall down the face
        const fx = x - p.w * 0.05 * SC, top = base - p.h * 0.9 * SC;
        ctx.fillStyle = 'rgba(190,225,255,0.35)'; ctx.fillRect(fx, top, 4 * SC, base - top);
        ctx.fillStyle = 'rgba(255,255,255,0.5)'; for (let k = 0; k < 4; k++) { const yy = top + ((t * 1.5 + k * 40) % (base - top)); ctx.fillRect(fx, yy, 4 * SC, 6); }
        ctx.fillStyle = '#2a0f3d';
      }
    }
    ctx.fillRect(0, base - 1, W, H);
    // ocean glint on the horizon (it's the coast!)
    const og = ctx.createLinearGradient(0, base, 0, H); og.addColorStop(0, '#5c2a6a'); og.addColorStop(1, '#1a0a2a');
    ctx.fillStyle = og; ctx.fillRect(0, base, W, H - base);
    ctx.fillStyle = 'rgba(255,180,120,0.35)'; for (let k = 0; k < 14; k++) { const yy = base + 4 + k * 6; ctx.fillRect(W * 0.62 - 60 + Math.sin(t * 0.03 + k) * 20 - k * 4, yy, 120 + k * 8, 1.5); }
  }
  function drawMid(t) {
    const base = H * 0.86 + (-cam.y - 200) * SC * 0.18;
    for (const p of midHills) {
      const x = (p.x - cam.x * 0.38) * SC; if (x < -300 || x > W + 300) continue;
      ctx.fillStyle = '#1d0b2a'; ctx.beginPath(); ctx.ellipse(x, base, 130 * SC, p.h * SC, 0, Math.PI, 0); ctx.fill();
      if (p.tree < 0.55) {   // pines
        ctx.fillStyle = '#140720';
        for (let k = 0; k < 3; k++) { const tx = x - 40 * SC + k * 34 * SC, ty = base - p.h * SC * (0.75 - Math.abs(k - 1) * 0.25); ctx.beginPath(); ctx.moveTo(tx, ty - 34 * SC); ctx.lineTo(tx + 11 * SC, ty); ctx.lineTo(tx - 11 * SC, ty); ctx.fill(); }
      } else if (p.tree < 0.7) {   // power pylon with a blinking light
        const ty = base - p.h * SC * 0.8; ctx.strokeStyle = '#140720'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(x - 10 * SC, ty + 30 * SC); ctx.lineTo(x, ty - 40 * SC); ctx.lineTo(x + 10 * SC, ty + 30 * SC); ctx.moveTo(x - 16 * SC, ty - 22 * SC); ctx.lineTo(x + 16 * SC, ty - 22 * SC); ctx.stroke();
        ctx.fillStyle = Math.floor(t / 40 + p.x) % 2 ? '#ff1744' : '#3d0a14'; ctx.beginPath(); ctx.arc(x, ty - 42 * SC, 2.5, 0, 7); ctx.fill();
      }
    }
    ctx.fillStyle = '#1d0b2a'; ctx.fillRect(0, base, W, H);
  }

  // ---------- world (terrain etc.), drawn in world coords ----------
  const SURF = {
    road: { top: '#3a3d46', body: '#24262d', edge: '#55596a' },
    dirt: { top: '#7a4a2a', body: '#3a2216', edge: '#a0653a' },
    rock: { top: '#6b6f78', body: '#34363d', edge: '#8a8f9a' },
    bridge: { top: '#6d4c41', body: '#3a2216', edge: '#8d6e63' },
    grave: { top: '#3b2a52', body: '#1b1028', edge: '#5e4a80' },
    cliff: { top: '#4a2e1e', body: '#2a1810', edge: '#4a2e1e' },
    water: { top: '#1e88e5', body: '#0d47a1', edge: '#64b5f6' }
  };
  let terrainPath = null;
  function buildTerrainPath() {
    terrainPath = new Path2D();
    const P = track.pts; terrainPath.moveTo(P[0][0], 3000);
    for (const [x, y] of P) terrainPath.lineTo(x, y);
    terrainPath.lineTo(P[P.length - 1][0], 3000); terrainPath.closePath();
  }
  buildTerrainPath();

  function drawWaterfall(g, t) {
    const x1 = g.x1, x2 = g.x2, top = g.top - 130, bot = g.water;
    // back rock lip the river pours over
    ctx.fillStyle = '#2a1810';
    ctx.beginPath(); ctx.moveTo(x1 - 30, g.top + 40); ctx.lineTo(x1 - 10, top + 10); ctx.lineTo(x1 + 40, top - 10); ctx.lineTo(x2 - 40, top - 14); ctx.lineTo(x2 + 10, top + 6); ctx.lineTo(x2 + 30, g.top + 40); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fillRect(x1, g.top, x2 - x1, bot - g.top);
    // the falling water
    const fx1 = x1 + 26, fx2 = x2 - 26, wg = ctx.createLinearGradient(0, top, 0, bot);
    wg.addColorStop(0, 'rgba(120,200,255,0.85)'); wg.addColorStop(1, 'rgba(60,140,230,0.75)');
    ctx.fillStyle = wg; ctx.fillRect(fx1, top, fx2 - fx1, bot - top);
    ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = 2;
    for (let k = 0; k < 26; k++) {
      const lx = fx1 + ((k * 37) % (fx2 - fx1)), len = 30 + (k * 13) % 50, yy = top + ((t * (4 + (k % 3)) + k * 61) % (bot - top));
      ctx.beginPath(); ctx.moveTo(lx, yy); ctx.lineTo(lx, Math.min(bot, yy + len)); ctx.stroke();
    }
    ctx.fillStyle = 'rgba(255,255,255,0.7)'; ctx.fillRect(fx1 - 4, top - 2, fx2 - fx1 + 8, 5);   // white lip
    // pool + foam
    ctx.fillStyle = '#0d47a1'; ctx.fillRect(x1, bot - 30, x2 - x1, 60);
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    for (let k = 0; k < 18; k++) { const bx = fx1 - 10 + ((k * 29) % (fx2 - fx1 + 20)), by = bot - 30 + Math.sin(t * 0.1 + k) * 4; ctx.beginPath(); ctx.arc(bx, by, 6 + (k % 3) * 3, 0, 7); ctx.fill(); }
    // faint rainbow in the mist
    ctx.save(); ctx.globalAlpha = 0.16; ['#ff1744', '#ffd740', '#76ff03', '#00e5ff', '#d500f9'].forEach((c, i) => { ctx.strokeStyle = c; ctx.lineWidth = 5; ctx.beginPath(); ctx.arc((x1 + x2) / 2, bot + 40, (x2 - x1) * 0.55 + i * 5, Math.PI * 1.15, Math.PI * 1.85); ctx.stroke(); }); ctx.restore();
    if (Math.random() < 0.5) puff(fx1 + Math.random() * (fx2 - fx1), bot - 30, 'rgba(255,255,255,0.5)', 1, 0.6, 1.4, 70, 10);
  }

  function drawTerrain(t) {
    const P = track.pts, viewL = cam.x - 80, viewR = cam.x + W / SC + 80;
    // body
    const bg = ctx.createLinearGradient(0, -600, 0, 900); bg.addColorStop(0, '#4a2a18'); bg.addColorStop(1, '#170c07');
    ctx.fillStyle = bg; ctx.fill(terrainPath);
    // strata lines inside the dirt
    ctx.save(); ctx.clip(terrainPath);
    ctx.strokeStyle = 'rgba(0,0,0,0.18)'; ctx.lineWidth = 3;
    for (let k = 1; k < 7; k++) { ctx.beginPath(); let started = false; for (const [x, y] of P) { if (x < viewL || x > viewR) continue; started ? ctx.lineTo(x, y + k * 26 + Math.sin(x * 0.01 + k) * 6) : ctx.moveTo(x, y + k * 26); started = true; } ctx.stroke(); }
    // the graveyard ground is purple
    const gx = M.drop.x; const gg = ctx.createLinearGradient(0, M.drop.top + 150, 0, M.drop.top + 700); gg.addColorStop(0, '#2b1d40'); gg.addColorStop(1, '#0e0818');
    ctx.fillStyle = gg; ctx.fillRect(gx + 2, -3000, 99999, 6000);
    // the bridge ravine: under the planks it's a drop with a creek
    for (const b of M.bridges) {
      const y0 = world.groundY(b.x1), rg = ctx.createLinearGradient(0, y0, 0, y0 + 240); rg.addColorStop(0, '#0c0610'); rg.addColorStop(1, '#05030a');
      ctx.fillStyle = rg; ctx.beginPath(); ctx.moveTo(b.x1 + 10, y0 + 6); ctx.lineTo(b.x2 - 10, y0 + 6); ctx.lineTo(b.x2 - 60, y0 + 260); ctx.lineTo(b.x1 + 60, y0 + 260); ctx.fill();
      ctx.fillStyle = '#1e88e5'; ctx.fillRect(b.x1 + 70, y0 + 230, b.x2 - b.x1 - 140, 14);
      ctx.fillStyle = 'rgba(255,255,255,0.6)'; for (let k = 0; k < 8; k++) ctx.fillRect(b.x1 + 80 + ((t * 2 + k * 40) % (b.x2 - b.x1 - 170)), y0 + 234, 12, 2);
    }
    ctx.restore();
    // surface stripes by type
    for (let i = 0; i < P.length - 1; i++) {
      const [x1, y1] = P[i], [x2, y2] = P[i + 1]; if (x2 < viewL || x1 > viewR) continue;
      const ty = track.surf[i], s = SURF[ty] || SURF.dirt;
      if (ty === 'cliff' || ty === 'water') continue;
      ctx.lineCap = 'round';
      ctx.strokeStyle = s.top; ctx.lineWidth = ty === 'bridge' ? 9 : 12; ctx.beginPath(); ctx.moveTo(x1, y1 + 5); ctx.lineTo(x2, y2 + 5); ctx.stroke();
      ctx.strokeStyle = s.edge; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
      if (ty === 'dirt' && (i % 3 === 0)) {   // grass tufts
        ctx.strokeStyle = '#5d7a2a'; ctx.lineWidth = 1.5; const mx = (x1 + x2) / 2, my = (y1 + y2) / 2;
        ctx.beginPath(); ctx.moveTo(mx, my); ctx.lineTo(mx - 3, my - 7); ctx.moveTo(mx + 2, my); ctx.lineTo(mx + 4, my - 8); ctx.stroke();
      }
      if (ty === 'rock') { ctx.fillStyle = '#4a4d55'; ctx.beginPath(); ctx.arc(x2, y2 + 4, 9, Math.PI, 0); ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,0.15)'; ctx.fillRect(x2 - 4, y2 - 3, 5, 2); }
      if (ty === 'road' && i % 2 === 0) { ctx.strokeStyle = '#ffd740'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x1, y1 + 9); ctx.lineTo(x1 + (x2 - x1) * 0.5, y1 + (y2 - y1) * 0.5 + 9); ctx.stroke(); }
      if (ty === 'grave' && i % 4 === 0) { ctx.strokeStyle = '#d500f9'; ctx.globalAlpha = 0.5; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(x1, y1 + 1); ctx.lineTo(x2, y2 + 1); ctx.stroke(); ctx.globalAlpha = 1; }
    }
    // bridges: planks, posts and rope rails
    for (const b of M.bridges) {
      const Y = x => world.groundY(x);
      ctx.fillStyle = '#3e2723'; [b.x1 + 8, b.x2 - 8].forEach(px => { ctx.fillRect(px - 5, Y(px) - 46, 10, 60); ctx.fillStyle = '#ffd740'; ctx.fillRect(px - 5, Y(px) - 48, 10, 4); ctx.fillStyle = '#3e2723'; });
      for (let x = b.x1 + 4; x < b.x2 - 4; x += 14) { const y = Y(x); ctx.fillStyle = (x / 14 | 0) % 3 ? '#8d6e63' : '#6d4c41'; ctx.fillRect(x, y - 1, 12, 7); }
      ctx.strokeStyle = '#a1887f'; ctx.lineWidth = 2; for (const off of [30, 18]) { ctx.beginPath(); ctx.moveTo(b.x1 + 8, Y(b.x1) - 44 + (30 - off)); ctx.quadraticCurveTo((b.x1 + b.x2) / 2, Y((b.x1 + b.x2) / 2) - off + 6, b.x2 - 8, Y(b.x2) - 44 + (30 - off)); ctx.stroke(); }
    }
    // cliff walls (the gap sides) get strata
    for (const g of M.gaps) {
      for (const [wx, dir] of [[g.x1, 1], [g.x2, -1]]) {
        const top = dir > 0 ? g.top : g.land;
        ctx.fillStyle = '#5d3a24'; ctx.fillRect(dir > 0 ? wx - 8 : wx, top, 8, g.water - top);
        ctx.fillStyle = 'rgba(0,0,0,0.3)'; for (let k = 0; k < 8; k++) ctx.fillRect(dir > 0 ? wx - 8 : wx, top + 20 + k * 36, 8, 4);
      }
      // warning posts on the lip
      ctx.fillStyle = '#263238'; ctx.fillRect(g.x1 - 50, g.top - 52, 4, 52);
      ctx.fillStyle = '#ffc400'; ctx.beginPath(); ctx.moveTo(g.x1 - 48, g.top - 72); ctx.lineTo(g.x1 - 35, g.top - 50); ctx.lineTo(g.x1 - 61, g.top - 50); ctx.fill();
      ctx.fillStyle = '#000'; ctx.font = 'bold 13px monospace'; ctx.textAlign = 'center'; ctx.fillText('!', g.x1 - 48, g.top - 54);
    }
    // wind zones: windsock + streaks
    for (const w of M.wind) {
      const g = M.gaps.find(g => g.windy), sx = g.x1 - 90, sy = g.top - 70 + (world.groundY(g.x1 - 90) - g.top);
      const str = Math.abs(windStrength(t));
      ctx.fillStyle = '#263238'; ctx.fillRect(sx - 2, sy, 4, 70);
      ctx.save(); ctx.translate(sx, sy + 4); ctx.rotate(-Math.PI / 2 + (Math.PI / 2) * Math.min(1, 0.25 + str * 0.75) + Math.sin(t * 0.3) * 0.08);
      for (let k = 0; k < 4; k++) { ctx.fillStyle = k % 2 ? '#fff' : '#ff3d00'; ctx.beginPath(); ctx.moveTo(-k * 7, -5 + k * 0.8); ctx.lineTo(-k * 7 - 7, -4.2 + k * 0.8); ctx.lineTo(-k * 7 - 7, 4.2 - k * 0.8); ctx.lineTo(-k * 7, 5 - k * 0.8); ctx.fill(); }
      ctx.restore();
    }
    if (M.secret) drawSecret(t);
  }
  function drawSecret(t) {
    const S = M.secret, P = S.pts, ky = world.groundY(S.kick);
    // two scraggly bushes hide the kicker at the top of the climb
    [[-60, 1], [-18, 0.8]].forEach(([dx, k]) => { const bx = S.kick + dx, by = world.groundY(bx); ctx.fillStyle = '#2e4a1c'; for (let j = 0; j < 4; j++) { ctx.beginPath(); ctx.arc(bx + (j - 1.5) * 9 * k, by - 8 - (j % 2) * 6 * k, 11 * k, 0, 7); ctx.fill(); } ctx.fillStyle = '#4a6b2a'; ctx.beginPath(); ctx.arc(bx, by - 16 * k, 7 * k, 0, 7); ctx.fill(); });
    // the shelf: a mossy slab of rock with dripping crystals underneath
    ctx.beginPath(); ctx.moveTo(P[0][0], P[0][1]);
    for (const [x, y] of P) ctx.lineTo(x, y);
    for (let i = P.length - 1; i >= 0; i--) { const [x, y] = P[i], th = 26 + 34 * Math.sin(Math.PI * i / (P.length - 1)) + (i % 3) * 9; ctx.lineTo(x + (i % 2 ? 4 : -4), y + th); }
    ctx.closePath();
    const lg = ctx.createLinearGradient(0, S.pts[0][1] - 80, 0, S.pts[0][1] + 90); lg.addColorStop(0, '#4a3326'); lg.addColorStop(1, '#1a0f0a');
    ctx.fillStyle = lg; ctx.fill(); ctx.strokeStyle = '#120a06'; ctx.lineWidth = 2; ctx.stroke();
    for (let i = 3; i < P.length - 2; i += 4) { const [x, y] = P[i], th = 30 + 30 * Math.sin(Math.PI * i / (P.length - 1)); ctx.fillStyle = i % 8 ? '#7c4dff' : '#18ffff'; ctx.globalAlpha = 0.75; ctx.beginPath(); ctx.moveTo(x - 5, y + th - 6); ctx.lineTo(x, y + th + 16 + (i % 5) * 3); ctx.lineTo(x + 5, y + th - 6); ctx.fill(); ctx.globalAlpha = 1; }
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#6b8f3a'; ctx.lineWidth = 7; ctx.beginPath(); P.forEach(([x, y], i) => i ? ctx.lineTo(x, y + 3) : ctx.moveTo(x, y + 3)); ctx.stroke();
    ctx.strokeStyle = '#a5d66b'; ctx.lineWidth = 2; ctx.beginPath(); P.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); ctx.stroke();
    // spare parts: first robot to touch one gets it
    for (const g of M.gears) {
      if (g.got) continue;
      const bob = Math.sin(t * 0.08 + g.x) * 4;
      ctx.save(); ctx.translate(g.x, g.y + bob); ctx.rotate(t * 0.05);
      ctx.fillStyle = '#ffd740'; ctx.strokeStyle = '#5d4037'; ctx.lineWidth = 1.5;
      ctx.beginPath(); for (let k = 0; k < 16; k++) { const a = k / 16 * Math.PI * 2, r = k % 2 ? 9 : 12; ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r); } ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#5d4037'; ctx.beginPath(); ctx.arc(0, 0, 3.5, 0, 7); ctx.fill();
      ctx.restore();
    }
  }
  function windStrength(t) { return 0.5 + 0.5 * Math.sin(t * 0.021) * Math.sin(t * 0.0073 + 1); }

  function drawLandmarks(t) {
    // highway off-ramp start: guard rail + exit sign
    ctx.strokeStyle = '#90a4ae'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(-600, -26); ctx.lineTo(520, -26); ctx.stroke();
    for (let x = -580; x < 520; x += 60) { ctx.fillStyle = '#546e7a'; ctx.fillRect(x, -26, 4, 26); }
    ctx.fillStyle = '#263238'; ctx.fillRect(250, -160, 6, 160); ctx.fillRect(390, -160, 6, 160);
    rr(220, -210, 210, 64, 6); ctx.fillStyle = '#00695c'; ctx.fill(); ctx.strokeStyle = '#e0f2f1'; ctx.lineWidth = 3; ctx.stroke();
    ctx.fillStyle = '#e0f2f1'; ctx.font = 'bold 18px monospace'; ctx.textAlign = 'center'; ctx.fillText('EXIT 88', 325, -186); ctx.font = 'bold 13px monospace'; ctx.fillText('COASTAL TRAIL ➜', 325, -164);
    // checkpoint gates
    M.checkpoints.forEach((c, i) => {
      const gy = world.groundY(c.x), on = leadCp() > i;
      ctx.fillStyle = '#37474f'; ctx.fillRect(c.x - 2, gy - 92, 4, 92);
      ctx.fillStyle = on ? '#76ff03' : '#ff9100'; ctx.beginPath(); ctx.moveTo(c.x + 2, gy - 92); ctx.lineTo(c.x + 34, gy - 84 + Math.sin(t * 0.15 + i) * 2); ctx.lineTo(c.x + 2, gy - 74); ctx.fill();
      ctx.fillStyle = '#120a00'; ctx.font = 'bold 9px monospace'; ctx.textAlign = 'left'; ctx.fillText('CP' + (i + 1), c.x + 6, gy - 80);
    });
    // arcade graveyard: CRT tombstones + broken cabinets + neon sign
    const base = world.groundY(M.finish + 200);
    for (let k = 0; k < 14; k++) {
      const x = M.drop.x + 120 + k * 80 + seeded(k) * 30, y = world.groundY(x);
      if (!isFinite(y)) continue;
      if (k % 3 === 2) {   // tilted dead arcade cabinet
        ctx.save(); ctx.translate(x, y + 4); ctx.rotate((seeded(k + 4) - 0.5) * 0.3);
        ctx.fillStyle = '#1a1226'; ctx.fillRect(-16, -70, 32, 70); ctx.fillStyle = '#0a0a12'; ctx.fillRect(-11, -60, 22, 18);
        ctx.fillStyle = Math.random() < 0.05 ? '#76ff03' : '#16301a'; ctx.fillRect(-9, -58, 18, 14); ctx.fillStyle = '#d500f9'; ctx.fillRect(-16, -72, 32, 4); ctx.restore();
      } else {   // CRT tombstone
        ctx.fillStyle = '#2a2236'; rr(x - 14, y - 34, 28, 36, 8); ctx.fill();
        ctx.fillStyle = '#0d1a14'; rr(x - 9, y - 28, 18, 14, 3); ctx.fill();
        ctx.fillStyle = `rgba(118,255,3,${0.25 + 0.25 * Math.sin(t * 0.08 + k)})`; ctx.font = 'bold 7px monospace'; ctx.textAlign = 'center'; ctx.fillText('RIP', x, y - 18);
      }
    }
    // finish arch
    const fx = M.finish, fy = world.groundY(fx);
    ctx.fillStyle = '#263238'; ctx.fillRect(fx - 4, fy - 150, 8, 150); ctx.fillRect(fx + 96, fy - 150, 8, 150);
    for (let r = 0; r < 2; r++) for (let k = 0; k < 13; k++) { ctx.fillStyle = (k + r) % 2 ? '#fff' : '#111'; ctx.fillRect(fx - 4 + k * 8.3, fy - 150 + r * 8, 8.3, 8); }
    ctx.save(); ctx.shadowColor = '#d500f9'; ctx.shadowBlur = 14; ctx.fillStyle = '#ea80fc'; ctx.font = 'bold 22px monospace'; ctx.textAlign = 'center';
    ctx.fillText('ARCADE', fx + 50, fy - 190); ctx.fillStyle = '#76ff03'; ctx.shadowColor = '#76ff03'; ctx.fillText(Math.floor(t / 50) % 7 ? 'GRAVEYARD' : 'GRAV YARD', fx + 50, fy - 164); ctx.restore();
  }


  // ---------------- the robot on its bike ----------------
  // each robot rides in its own colours, with its own head and P-number
  function drawHead(p, air, scared, hype, gas, speed, t) {
    const neon = p.neonColor || '#00e5ff';
    const metal = '#b0bec5', edge = '#15171c';
    if (p.headId === 'cube') {
      ctx.fillStyle = metal; ctx.fillRect(-10, -10, 20, 18); ctx.strokeStyle = edge; ctx.lineWidth = 2; ctx.strokeRect(-10, -10, 20, 18);
      ctx.fillStyle = '#4fc3f7'; ctx.beginPath(); ctx.moveTo(1, -6); ctx.lineTo(11, -6); ctx.lineTo(11, 1); ctx.lineTo(4, 1); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#80d8ff'; ctx.beginPath(); ctx.moveTo(-3, -10); ctx.lineTo(0, -16); ctx.lineTo(3, -10); ctx.closePath(); ctx.fill();
      return;
    }
    rr(-10, -9, 21, 17, 5); ctx.fillStyle = metal; ctx.fill(); ctx.strokeStyle = edge; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = '#90a4ae'; ctx.fillRect(-10, 2, 21, 3);
    if (p.headId === 'hound') {
      ctx.fillStyle = '#90a4ae'; ctx.strokeStyle = edge; ctx.lineWidth = 1.2;
      [[-8, -8, -11, -21, -2, -9], [0, -9, 2, -22, 8, -8]].forEach(([a, b, c, d, e, f]) => { ctx.beginPath(); ctx.moveTo(a, b); ctx.lineTo(c, d); ctx.lineTo(e, f); ctx.closePath(); ctx.fill(); ctx.stroke(); });
      ctx.fillStyle = '#90a4ae'; ctx.fillRect(10, -2, 6, 6); ctx.fillStyle = edge; ctx.beginPath(); ctx.arc(15, -1, 1.4, 0, 7); ctx.fill();
    } else if (p.headId === 'beanie') {
      ctx.fillStyle = '#ff4081'; ctx.beginPath(); ctx.arc(0, -7, 11, Math.PI, 0); ctx.fill();
      ctx.fillStyle = '#ffd740'; ctx.fillRect(-11.5, -9, 23, 4); ctx.beginPath(); ctx.arc(0, -20, 4, 0, 7); ctx.fill();
    } else {
      // visor head: antenna that streams back with speed
      ctx.strokeStyle = edge; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(-5, -9); ctx.lineTo(-9 - speed * 0.5, -17); ctx.stroke();
      ctx.fillStyle = neon; ctx.beginPath(); ctx.arc(-9 - speed * 0.5, -17, 2, 0, 7); ctx.fill();
    }
    // visor + expressive eye
    rr(0, -5, 10, 8, 2); ctx.fillStyle = '#0b1a22'; ctx.fill();
    ctx.fillStyle = neon; ctx.shadowColor = neon; ctx.shadowBlur = 6;
    if (scared) { ctx.beginPath(); ctx.arc(5.5, -1, 3.2, 0, 7); ctx.fill(); ctx.fillStyle = '#0b1a22'; ctx.beginPath(); ctx.arc(5.5, -1, 1.2, 0, 7); ctx.fill(); }
    else if (hype) { ctx.beginPath(); ctx.moveTo(2, 0); ctx.lineTo(5.5, -4); ctx.lineTo(9, 0); ctx.lineWidth = 2; ctx.strokeStyle = neon; ctx.stroke(); }
    else if (gas) { rr(2.5, -2.5, 6, 2.8, 1); ctx.fill(); }
    else { rr(2.5, -3.5, 6, 4.2, 1.5); ctx.fill(); }
    ctx.shadowBlur = 0;
    servo(-5, 0, 2.6);
  }

  function drawBike(r, t, lane) {
      const sim = r.sim, p = r.p, f = sim.frame(), [R0, F0] = sim.p, bike = BIKE;
      const v = { R: { x: R0.x, y: R0.y + lane }, F: { x: F0.x, y: F0.y + lane }, O: { x: f.ox, y: f.oy + lane }, a: sim.angle(), spin: sim.spin, body: sim.body, speed: sim.speed,
        air: !sim.contact[0] && !sim.contact[1], airF: sim.airF, gas: sim.gas && !sim.crashed ? 1 : 0, crashed: !!sim.crashed, brake: sim.brakeIn || 0, up: wheelieUp(sim) };
      const opts = { ghost: r.ghost };
      const plasticCol = p.neonColor || '#ff6d00', tagCol = p.neonColor || '#00e5ff';
    const { R, F, a } = v, O = v.O || { x: (R.x + F.x) / 2, y: (R.y + F.y) / 2 }, mx = O.x, my = O.y, L = v.body;
    const plastic = plasticCol, neon = p.accentColor || '#00e5ff', st = bike.style;
    ctx.save(); if (opts.ghost) ctx.globalAlpha = 0.38;
    // shadow on the ground (shrinks as you fly higher)
    { const gy = world.groundY(mx, my - 30); if (isFinite(gy) && gy - my < 600) { const k = Math.max(0.35, 1 - (gy - my) / 500); ctx.save(); ctx.globalAlpha *= 0.5 * k + 0.15; ctx.fillStyle = tagCol; ctx.beginPath(); ctx.ellipse(mx, gy + 2, 52 * k, 7 * k, 0, 0, 7); ctx.fill(); ctx.restore(); } }
    const wr = bike.wr || 18, sx = Math.hypot(F.x - R.x, F.y - R.y) / 70, sy = 1 + (sx - 1) * 0.45;
    drawWheel(R.x, R.y, wr, v.spin[0]); drawWheel(F.x, F.y, wr, v.spin[1]);
    ctx.save(); ctx.translate(mx, my); ctx.rotate(a);
    ctx.save(); ctx.scale(sx, sy);   // the bike frame stretches to the wheelbase
    // where the wheels really are (in this drawing's coordinates): the suspension moves them
    const ca = Math.cos(a), sa = Math.sin(a), loc = P => [((P.x - mx) * ca + (P.y - my) * sa) / sx, (-(P.x - mx) * sa + (P.y - my) * ca) / sy];
    const [arx, ary] = loc(R), [afx, afy] = loc(F);
    // swingarm + rear shock
    // swingarm: pivots on the frame
    capsule(arx, ary, -6, -13, st === 'electric' ? 3.5 : 5.5, '#37474f');
    servo(-6, -13, 3, '#78909c');

    // engine
    const eng = st === 'rocket' ? 1.25 : (st === 'electric' ? 0.7 : 1);
    ctx.save(); ctx.translate(-3, -16); ctx.scale(eng, eng);
    rr(-11, -8, 22, 15, 3); ctx.fillStyle = '#263238'; ctx.fill(); ctx.strokeStyle = '#15171c'; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = '#455a64'; for (let k = 0; k < 4; k++) ctx.fillRect(-8 + k * 5, -6, 3, 11);
    ctx.restore();
    servo(-3, -12, 3.5, '#607d8b');
    // exhaust (rocket: twin pipes with flame; electric: none)
    if (st !== 'electric') { ctx.strokeStyle = '#15171c'; ctx.lineWidth = 6; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(4, -18); ctx.quadraticCurveTo(-10, -6, -30, -24); ctx.stroke();
    ctx.strokeStyle = '#b0bec5'; ctx.lineWidth = 4; ctx.stroke(); }
    else { rr(-16, -26, 26, 16, 3); ctx.fillStyle = '#212121'; ctx.fill(); ctx.strokeStyle = '#15171c'; ctx.lineWidth = 2; ctx.stroke(); ctx.fillStyle = v.gas ? '#76ff03' : '#33691e'; ctx.fillRect(-12, -21, 4, 6); ctx.fillStyle = '#ffd740'; ctx.beginPath(); ctx.moveTo(2, -24); ctx.lineTo(-2, -17); ctx.lineTo(1, -17); ctx.lineTo(-1, -12); ctx.lineTo(4, -19); ctx.lineTo(1, -19); ctx.closePath(); ctx.fill(); }
    if (st === 'rocket') {
      ctx.strokeStyle = '#15171c'; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(4, -20); ctx.quadraticCurveTo(-10, -10, -32, -30); ctx.stroke(); ctx.strokeStyle = '#ffcc80'; ctx.lineWidth = 4; ctx.stroke();
      if (v.gas && !opts.ghost) { const f = 6 + Math.random() * 8; ctx.fillStyle = 'rgba(255,145,0,0.85)'; ctx.beginPath(); ctx.moveTo(-31, -33); ctx.lineTo(-31 - f, -31 - f * 0.4); ctx.lineTo(-30, -27); ctx.fill(); ctx.fillStyle = 'rgba(255,235,59,0.9)'; ctx.beginPath(); ctx.moveTo(-31, -31); ctx.lineTo(-31 - f * 0.5, -30 - f * 0.2); ctx.lineTo(-30, -28); ctx.fill(); }
    }
    // frame + forks
    const fw = st === 'electric' ? 3 : 4;
    capsule(-8, -14, 20, -32, fw, '#455a64'); capsule(-26, -30, 20, -32, fw, '#455a64'); capsule(-8, -14, -26, -30, fw - 0.5, '#455a64');
    // forks: silver tubes fixed to the frame, the yellow legs (holding the axle) slide up over them
    { const fdx = 15 / Math.hypot(15, 34), fdy = 34 / Math.hypot(15, 34);
      capsule(20, -34, 20 + fdx * 30, -34 + fdy * 30, 5, '#cfd8dc');
      capsule(afx - fdx * 22, afy - fdy * 22, afx, afy, st === 'goat' ? 8 : 7, st === 'electric' ? '#4fc3f7' : '#ffb300', '#3e2723');
      ctx.fillStyle = '#263238'; ctx.fillRect(afx - fdx * 22 - 3.5, afy - fdy * 22 - 1, 7, 2.5); }   // fork seal
    // rear shock: a coil-over from the frame down to the swingarm. The damper body is a fixed length;
    // the chrome shaft slides out of it, and the coil spring (top collar to the bottom perch) squashes as it compresses.
    { const sbx = -6 + (arx + 6) * 0.38, sby = -13 + (ary + 13) * 0.38, stx = -11.5, sty = -29;
      const L = Math.hypot(sbx - stx, sby - sty), ux = (sbx - stx) / L, uy = (sby - sty) / L, nx = -uy, ny = ux;
      const P = (u, s) => [stx + ux * u + nx * s, sty + uy * u + ny * s];
      const springCol = st === 'electric' ? '#4fc3f7' : (st === 'rocket' ? '#ff5252' : '#ffb300');
      // lengths are set at normal ride height, so the spring covers the lower 5/8 there and squashes from it
      const Lr = Math.hypot(-6 + (-35 + 6) * 0.38 - stx, -13 + 13 * 0.38 - sty);
      const BODY = Math.min(L - 2.5, Lr * 0.6), R = 2.3, c0 = Lr * 0.375, c1 = L - 1.8, n = 5, pitch = (c1 - c0) / n;
      // piggyback reservoir, tucked behind the shock
      { const [r0x, r0y] = P(1.2, 3.1), [r1x, r1y] = P(c0 - 1, 3.1); capsule(r0x, r0y, r1x, r1y, 1.7, '#455a64'); ctx.fillStyle = '#cfd8dc'; ctx.beginPath(); ctx.arc(r0x, r0y, 1, 0, 7); ctx.fill(); }
      // back half of each coil (dark, behind the body)
      ctx.lineCap = 'round'; ctx.strokeStyle = 'rgba(20,20,24,0.9)'; ctx.lineWidth = 1.5;
      for (let k = 0; k < n; k++) { const u = c0 + k * pitch; const [ax, ay] = P(u + pitch * 0.5, R), [bx, by] = P(u + pitch, -R); ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.stroke(); }
      capsule(...P(BODY - 1, 0), sbx, sby, 1.4, '#e0e6ea');                 // chrome shaft
      capsule(stx, sty, ...P(BODY, 0), 3.4, '#2b3238', '#111');            // damper body
      { const [hx, hy] = P(1.6, 0); ctx.strokeStyle = '#90a4ae'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(hx + nx * 2.2, hy + ny * 2.2); ctx.lineTo(hx - nx * 2.2, hy - ny * 2.2); ctx.stroke(); }
      // spring collars: the threaded preload collar at the top, the perch at the bottom
      for (const [u, w] of [[c0 - 0.6, R + 0.7], [c1 + 0.5, R + 0.4]]) { const [ax, ay] = P(u, w), [bx, by] = P(u, -w); ctx.strokeStyle = '#111'; ctx.lineWidth = 2.6; ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.stroke(); ctx.strokeStyle = '#b0bec5'; ctx.lineWidth = 1.4; ctx.stroke(); }
      // front half of each coil (bright, over the body)
      for (let k = 0; k < n; k++) { const u = c0 + k * pitch; const [ax, ay] = P(u, -R), [bx, by] = P(u + pitch * 0.5, R);
        ctx.strokeStyle = '#15171c'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.stroke();
        ctx.strokeStyle = springCol; ctx.lineWidth = 1.2; ctx.stroke(); }
      servo(stx, sty, 1.8, '#78909c'); servo(sbx, sby, 1.8, '#607d8b'); }   // mounting eyes
    // plastics: tank, rear fender, front fender
    ctx.fillStyle = plastic; ctx.strokeStyle = '#15171c'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(-6, -30); ctx.quadraticCurveTo(6, st === 'rocket' ? -45 : -42, 18, -34); ctx.lineTo(12, -24); ctx.lineTo(-6, -24); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-28, -33); ctx.lineTo(-52, -38); ctx.lineTo(-48, -32); ctx.lineTo(-24, -27); ctx.closePath(); ctx.fill(); ctx.stroke();
    { const ox = afx - 35, oy = afy; ctx.beginPath(); ctx.moveTo(28 + ox, -24 + oy); ctx.quadraticCurveTo(40 + ox, -28 + oy, 50 + ox, -20 + oy); ctx.lineTo(46 + ox, -17 + oy); ctx.quadraticCurveTo(38 + ox, -22 + oy, 30 + ox, -19 + oy); ctx.closePath(); ctx.fill(); ctx.stroke(); }   // front fender rides on the fork legs
    // racing stripe on the tank in the rider's colour
    ctx.strokeStyle = neon; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-3, -29); ctx.quadraticCurveTo(6, -37, 15, -32); ctx.stroke();
    if (st === 'goat') { ctx.fillStyle = '#5d4037'; ctx.fillRect(-50, -44, 20, 4); ctx.strokeStyle = '#3e2723'; ctx.lineWidth = 1.5; ctx.strokeRect(-50, -44, 20, 4); }   // luggage rack
    ctx.fillStyle = '#1b1c20'; rr(-30, -37, 28, 6, 3); ctx.fill();
    // number plate
    ctx.fillStyle = '#eceff1'; ctx.strokeStyle = '#15171c'; ctx.lineWidth = 2; rr(19, -46, 11, 11, 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = neon; ctx.font = 'bold 8px monospace'; ctx.textAlign = 'center'; ctx.fillText(String((p.slot ?? 0) + 1), 24.5, -37.5);
    capsule(17, -36, 15, -46, 3, '#90a4ae');
    ctx.fillStyle = '#15171c'; ctx.fillRect(11, -49, 8, 4);
    ctx.restore();
    if (!v.crashed) {
      const crouch = v.air ? 3 : (v.speed > 6 ? 2 : 0);
      let hip = [-13 * sx + L * 12, -38 * sy + crouch + Math.abs(L) * 2], sh = [-2 * sx + L * 21, -58 * sy + Math.abs(L) * 7 + crouch];
      const grip = [15 * sx, -47 * sy], peg = [-5 * sx, -13 * sy];
      // wheelies: the torso stays fairly upright in the WORLD (reclined back a bit) while the bike rises under it,
      // and the hips slide back along the seat the higher the nose goes (like the 12 O'Clock riders)
      const upA = v.up || 0, hi = clamp((upA - 0.9) / 0.4, 0, 1);
      if (upA > 0.15) {
        const hb = clamp((upA - 0.15) / 0.35, 0, 1), slide = clamp((upA - 0.3) / 1.0, 0, 1);
        const hipT = [(-13 - 15 * slide) * sx, (-38 - 2 * slide) * sy];
        const rec = 0.3 + 0.25 * slide, wdx = -Math.sin(rec), wdy = -Math.cos(rec);
        const ca2 = Math.cos(-a), sa2 = Math.sin(-a), bdx = wdx * ca2 - wdy * sa2, bdy = wdx * sa2 + wdy * ca2;
        const shT = [hipT[0] + bdx * 24, hipT[1] + bdy * 24];
        hip = [hip[0] + (hipT[0] - hip[0]) * hb, hip[1] + (hipT[1] - hip[1]) * hb];
        sh = [sh[0] + (shT[0] - sh[0]) * hb, sh[1] + (shT[1] - sh[1]) * hb];
      }
      // rear brake pedal (left foot, the side we see): the boot always covers it and presses it when you brake
      const brk = clamp(v.brake || 0, 0, 1), pedalPiv = [-3 * sx, -11 * sy], pedalTip = [pedalPiv[0] + 9 * Math.cos(0.15 + brk * 0.45), pedalPiv[1] + 9 * Math.sin(0.15 + brk * 0.45)];
      const nearFoot = [pedalTip[0] - 2, pedalTip[1] - 2];
      const k2 = ik(hip[0], hip[1], peg[0] + 2, peg[1], 16, 17, -1); capsule(hip[0], hip[1], k2[0], k2[1], 6, '#37474f'); capsule(k2[0], k2[1], peg[0] + 2, peg[1], 5, '#37474f');
      const e2 = ik(sh[0], sh[1], grip[0] - 2, grip[1], 15, 15, 1); capsule(sh[0], sh[1], e2[0], e2[1], 5, '#37474f'); capsule(e2[0], e2[1], grip[0] - 2, grip[1], 4.5, '#37474f');
      const tx = sh[0] - hip[0], ty = sh[1] - hip[1], ta = Math.atan2(ty, tx), tl = Math.hypot(tx, ty);
      ctx.save(); ctx.translate(hip[0], hip[1]); ctx.rotate(ta);
      rr(-2, -8, tl + 4, 16, 4); ctx.fillStyle = '#78909c'; ctx.fill(); ctx.strokeStyle = '#15171c'; ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = '#546e7a'; rr(4, -6, tl - 8, 6, 2); ctx.fill();
      ctx.fillStyle = neon; ctx.fillRect(5, 3.5, tl - 10, 1.6);
      ctx.fillStyle = '#cfd8dc'; [[4, -4], [tl - 4, -4], [4, 5], [tl - 4, 5]].forEach(([bx, by]) => { ctx.beginPath(); ctx.arc(bx, by, 1.2, 0, 7); ctx.fill(); });
      ctx.restore();
      servo(hip[0], hip[1], 4.5);
      capsule(pedalPiv[0], pedalPiv[1], pedalTip[0], pedalTip[1], 2.5, brk > 0.1 ? '#ff5252' : '#b0bec5');   // brake pedal
      const k1 = ik(hip[0], hip[1], nearFoot[0], nearFoot[1], 16 + hi * 2, 17 + hi * 2, -1);
      capsule(hip[0], hip[1], k1[0], k1[1], 7, '#90a4ae'); capsule(k1[0], k1[1], nearFoot[0], nearFoot[1], 6, '#90a4ae');
      capsule(k1[0] - 1, k1[1] + 2, nearFoot[0] - 1, nearFoot[1] - 3, 2.5, '#ffb300', '#3e2723');
      servo(k1[0], k1[1], 3.6);
      ctx.fillStyle = '#263238'; rr(nearFoot[0] - 4, nearFoot[1] - 2, 11, 5, 2); ctx.fill();   // boot
      const tdx = sh[0] - hip[0], tdy = sh[1] - hip[1], tdl = Math.hypot(tdx, tdy) || 1;
      const hu = clamp(((v.up || 0) - 0.15) / 0.35, 0, 1);   // in a wheelie the head sits on top of the (world-upright) torso
      const hd = [sh[0] + (4 + L * 4) * (1 - hu) + tdx / tdl * 13 * hu, sh[1] - 13 * (1 - hu) + tdy / tdl * 13 * hu];
      capsule(sh[0], sh[1], hd[0] - 1, hd[1] + 6, 4, '#546e7a');
      ctx.save(); ctx.translate(hd[0], hd[1]); ctx.rotate(L * 0.15 - (v.air ? 0.08 : 0));
      drawHead(p, v.air, Math.abs(v.a) > 1.2 && v.air, v.air && v.airF > 30, v.gas, v.speed, t);
      ctx.restore();
      // near hand: on the bars, or (way up high, holding steady) off the bars waving, like the riders in the photos
      let hand = grip;
      if (hi > 0.85 && (v.speed || 0) > 1) {
        const wave = Math.sin(t * 0.12) * 0.5, ww = [-Math.sin(0.9 + wave), -Math.cos(0.9 + wave) * 0.4 + 0.6];   // out to the side and down-ish, swinging
        const ca2 = Math.cos(-a), sa2 = Math.sin(-a); hand = [sh[0] + (ww[0] * ca2 - ww[1] * sa2) * 28, sh[1] + (ww[0] * sa2 + ww[1] * ca2) * 28];
      }
      const e1 = ik(sh[0], sh[1], hand[0], hand[1], 15, 15, 1);
      servo(sh[0], sh[1], 4.5);
      capsule(sh[0], sh[1], e1[0], e1[1], 6, '#90a4ae'); capsule(e1[0], e1[1], hand[0], hand[1], 5.5, '#90a4ae');
      capsule(e1[0] + 1, e1[1] + 1.5, hand[0] - 1, hand[1] + 1.5, 1.2, neon, 'rgba(0,0,0,0)');
      servo(e1[0], e1[1], 3.4);
      ctx.fillStyle = hand === grip ? '#263238' : neon; ctx.beginPath(); ctx.arc(hand[0], hand[1], 3.4, 0, 7); ctx.fill();
    }
    ctx.restore();
    if (!v.crashed) {   // name tag
      ctx.font = 'bold 12px monospace'; ctx.textAlign = 'center'; ctx.lineWidth = 3; ctx.strokeStyle = '#05030d';
      const tag = p.label + (r.kid ? ' ★' : '') + (p.isCpu || p.autoCpu ? ' CPU' : '');
      ctx.strokeText(tag, mx, my - 110); ctx.fillStyle = tagCol; ctx.fillText(tag, mx, my - 110);
    }
    ctx.restore();
  }

  // ---------------- crash debris (the robot comes apart!) ----------------
  function spawnDebris(r, why) {
    const Hd = r.sim.p[2], vx = (Hd.x - Hd.px) * 2, vy = (Hd.y - Hd.py) * 2;
    r.debris = [
      { kind: 'head', x: Hd.x, y: Hd.y - 20, vx: vx + 1, vy: vy - 5, a: 0, va: 0.3 },
      { kind: 'torso', x: Hd.x - 4, y: Hd.y, vx: vx * 0.7, vy: vy - 3, a: 0, va: -0.12 },
      { kind: 'arm', x: Hd.x + 8, y: Hd.y + 4, vx: vx + 3, vy: vy - 6, a: 0, va: 0.45 },
      { kind: 'leg', x: Hd.x - 2, y: Hd.y + 18, vx: vx * 0.5 - 1, vy: vy - 2, a: 0, va: -0.3 }
    ];
    for (let k = 0; k < 6; k++) r.debris.push({ kind: 'bolt', x: Hd.x, y: Hd.y, vx: (Math.random() - 0.5) * 8, vy: -Math.random() * 7, a: 0, va: Math.random() });
    for (let k = 0; k < 18; k++) parts.push({ x: Hd.x, y: Hd.y, vx: (Math.random() - 0.5) * 7, vy: -Math.random() * 6, life: 30, max: 30, col: Math.random() < 0.5 ? '#ffd740' : '#ff6d00', sz: 2.5, g: 0.25 });
    if (why === 'water') for (let k = 0; k < 26; k++) parts.push({ x: Hd.x, y: Hd.y, vx: (Math.random() - 0.5) * 6, vy: -Math.random() * 8, life: 45, max: 45, col: 'rgba(200,235,255,0.9)', sz: 4, g: 0.25 });
  }
  function updateDebris(r) {
    for (const d of r.debris) {
      d.vy += 0.3; d.x += d.vx; d.y += d.vy; d.a += d.va;
      const gy = world.groundY(d.x, d.y - 30);
      if (isFinite(gy) && d.y > gy - 4 && d.y < gy + 40) { d.y = gy - 4; d.vy *= -0.4; d.vx *= 0.75; d.va *= 0.7; }
    }
  }
  function drawDebris(r, t) {
    const p = r.p, neon = p.neonColor || '#00e5ff';
    for (const d of r.debris) {
      ctx.save(); ctx.translate(d.x, d.y); ctx.rotate(d.a);
      if (d.kind === 'head') {
        rr(-10, -9, 21, 17, 4); ctx.fillStyle = '#b0bec5'; ctx.fill(); ctx.strokeStyle = '#15171c'; ctx.lineWidth = 2; ctx.stroke();
        rr(0, -5, 10, 8, 2); ctx.fillStyle = '#0b1a22'; ctx.fill();
        ctx.strokeStyle = neon; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(2.5, -3); ctx.lineTo(8, 2); ctx.moveTo(8, -3); ctx.lineTo(2.5, 2); ctx.stroke();
      } else if (d.kind === 'torso') { rr(-7, -14, 14, 28, 4); ctx.fillStyle = '#78909c'; ctx.fill(); ctx.strokeStyle = '#15171c'; ctx.lineWidth = 2; ctx.stroke(); ctx.fillStyle = neon; ctx.fillRect(3, -10, 1.6, 20); }
      else if (d.kind === 'arm') { capsule(0, -12, 0, 0, 6, '#90a4ae'); capsule(0, 0, 4, 12, 5.5, '#90a4ae'); servo(0, 0, 3.4); servo(0, -12, 4); }
      else if (d.kind === 'leg') { capsule(0, -14, 0, 0, 7, '#90a4ae'); capsule(0, 0, 0, 14, 6, '#90a4ae'); servo(0, 0, 3.6); ctx.fillStyle = '#263238'; rr(-5, 12, 11, 5, 2); ctx.fill(); }
      else { ctx.fillStyle = '#cfd8dc'; ctx.fillRect(-2, -2, 4, 4); }
      ctx.restore();
    }
  }


  // =========================================================
  // ICE MOON BOSS CHASE: COLOSSUS OVERLORD
  //   phase 1 RUN   - it stomps after the squad lobbing flaming scrap; get across the canyon
  //   the LEAP      - it rockets over everyone and lands ahead, smoking
  //   phase 2 CHASE - it flees dropping mines; slam its back thrusters or land on its head
  // =========================================================
  let boss = null;
  const BOSS_NAME = 'COLOSSUS OVERLORD';
  function bossGround(x) {
    for (const g of M.gaps) if (x > g.x1 - 10 && x < g.x2 + 10) return g.top + (g.land - g.top) * Math.max(0, Math.min(1, (x - g.x1) / (g.x2 - g.x1)));
    const y = world.groundY(x);
    return isFinite(y) ? y : 0;
  }
  function newBoss() {
    return { x: M.start - 700, y: 0, vx: 0, vy: 0, z: 0, phase: 'intro', hp: 4 + riders.length, maxHp: 4 + riders.length, t: 0, atk: 90, mineT: 60, bombs: [], mines: [], flash: 0, hitCD: 0, stepPh: 0, face: 1, leap: null, smoke: 0, deathT: 0, parts: [] };
  }
  const ridersAlive = () => riders.filter(r => !r.sim.crashed);
  function knock(r, why, spawnX) {
    if (r.sim.crashed) return;
    r.sim.crash(why);
    spawnDebris(r, why);
    r.spawnAt = spawnX;
    const lines = { caught: ['STOMPED!', 'SQUASHED FLAT!', 'CAUGHT!'], blast: ['KABOOM!', 'SCRAP ATTACK!'], mine: ['MINE!', 'BOOM!'], swat: ['SWATTED!', 'GET BEHIND IT!'] }[why] || ['CRASH!'];
    pop(`${r.p.label}: ${lines[Math.floor(Math.random() * lines.length)]}`, '#ff5252', 80, 0.85);
    if (window.Game.Sound && window.Game.Sound.boom) window.Game.Sound.boom();
  }
  function blast(x, y, big) {
    for (let k = 0; k < (big ? 40 : 22); k++) parts.push({ x, y, vx: (Math.random() - 0.5) * (big ? 12 : 8), vy: -Math.random() * (big ? 9 : 6), life: 40, max: 40, col: ['#ffd740', '#ff6d00', '#ff3d00', '#fff'][k % 4], sz: big ? 5 : 3.5, g: 0.18 });
    for (let k = 0; k < 8; k++) parts.push({ x: x + (Math.random() - 0.5) * 40, y: y - 10, vx: (Math.random() - 0.5) * 1.5, vy: -0.6 - Math.random(), life: 70, max: 70, col: 'rgba(120,130,150,0.55)', sz: 10, g: -0.005 });
    if (window.Game.Sound && window.Game.Sound.boom) window.Game.Sound.boom();
    if (typeof shakeTimer !== 'undefined') shakeTimer = Math.max(shakeTimer, big ? 22 : 10);
  }

  function updateBoss() {
    const B = boss; if (!B) return;
    B.t++; if (B.flash > 0) B.flash--; if (B.hitCD > 0) B.hitCD--;
    const live = ridersAlive(), all = riders.map(r => r.sim.mid());
    const lastX = (live.length ? live : riders).reduce((a, r) => Math.min(a, r.sim.mid().x), Infinity);
    const leadX = riders.reduce((a, r) => Math.max(a, r.sim.mid().x), -Infinity);
    if (B.phase === 'intro') {
      B.vx = 6; B.x += B.vx;
      if (B.x > M.start - 420) { B.vx = 0; B.x = M.start - 420; }
      if (B.t === 40) { pop(`${BOSS_NAME} IS AFTER YOU!`, '#ff4081', 110, 1.1); if (window.Game.Sound && window.Game.Sound.bossAlarm) window.Game.Sound.bossAlarm(); }
      if (B.t > 150) { B.phase = 'run'; pop('RIDE! GET TO THE CANYON!', '#ffd740', 90, 1); }
    } else if (B.phase === 'run') {
      B.vx = Math.max(4.5, Math.min(11.5, 5.4 + (lastX - B.x - 330) * 0.015));
      B.x += B.vx;
      // anyone it reaches gets stomped (and dropped back in ahead of it)
      riders.forEach(r => { if (!r.sim.crashed && !r.place && r.sim.mid().x < B.x + 120) knock(r, 'caught', B.x + 560); });
      // lob flaming scrap at whoever is ahead (the red ring shows where it lands)
      if (--B.atk <= 0 && live.length) {
        B.atk = 120 + Math.floor(Math.random() * 60);
        const tgt = live[Math.floor(Math.random() * live.length)], m = tgt.sim.mid();
        const X = m.x + Math.min(12, tgt.sim.speed) * 50 + (Math.random() - 0.5) * 60, Y = bossGround(X), sx = B.x + 70, sy = B.y - 215, n = 55, g = 0.35;
        B.bombs.push({ x: sx, y: sy, vx: (X - sx) / n, vy: (Y - sy - 0.5 * g * n * n) / n, g, t: 0, n, X, Y });
        B.throwT = 18;
      }
      // reach the canyon and it leaps right over the squad
      if (B.x > M.canyon.x1 - 520 || (lastX > M.canyon.x2 + 200 && B.x > M.canyon.x1 - 1100)) {
        const land = Math.max(leadX + 700, M.canyon.x2 + 700);
        B.leap = { x0: B.x, y0: B.y, x1: land, t: 0, n: 110 };
        B.phase = 'leap'; B.bombs = [];
        pop('IT\'S USING ITS ROCKETS!', '#ff9100', 90, 1);
      }
    } else if (B.phase === 'leap') {
      const L = B.leap; L.t++;
      if (L.t < L.n * 0.7) L.x1 = Math.max(L.x1, leadX + 520);   // steer the landing so it comes down ahead of everyone
      const k = Math.min(1, L.t / L.n);
      B.x = L.x0 + (L.x1 - L.x0) * k;
      B.z = Math.sin(Math.PI * k) * 520;
      B.smoke = 1;
      if (k >= 1) {
        B.z = 0; B.phase = 'flee'; B.mineT = 70;
        blast(B.x, bossGround(B.x), true);
        pop('ITS ROCKETS ARE FRIED! CHASE IT DOWN!', '#76ff03', 120, 1.05);
        pop('SLAM ITS THRUSTERS  •  LAND ON ITS HEAD', '#ffd740', 150, 0.8);
        if (window.Game.Sound) window.Game.Sound.powerup();
      }
    } else if (B.phase === 'flee' || B.phase === 'cornered') {
      if (B.phase === 'flee') {
        B.vx = B.stagger > 0 ? 2.5 : Math.max(4.6, Math.min(8.3, 6.2 + (leadX + 230 - B.x) * 0.02));   // reeling after a hit: catch it again!
        if (B.stagger > 0) B.stagger--;
        B.x += B.vx;
        if (B.x > M.wall - 180) { B.x = M.wall - 180; B.vx = 0; B.phase = 'cornered'; pop('IT\'S CORNERED! FINISH IT!', '#ff4081', 100, 1); }
        // mines: fewer when there are fewer riders to split them, never point-blank on someone right behind it,
        // and none while it's reeling from a hit (that's your window to land the next one)
        const mineGap = riders.length <= 1 ? 2.5 : riders.length === 2 ? 1.55 : 1;
        const tooClose = riders.some(r => { const dx = B.x - r.sim.mid().x; return dx > 0 && dx < 270; });
        if (--B.mineT <= 0 && !(B.stagger > 0) && !tooClose) { B.mineT = Math.round((100 + Math.floor(Math.random() * 50)) * mineGap); B.mines.push({ x: B.x - 70, y: bossGround(B.x - 70), t: 0 }); }
        else if (B.mineT < 0) B.mineT = 20;
      }
      riders.forEach(r => {
        if (r.sim.crashed) return;
        r.hitCD = Math.max(0, (r.hitCD || 0) - 1);
        const [R, F] = r.sim.p, m = r.sim.mid(), rvx = (R.x - R.px + F.x - F.px);   // px per frame
        // got in front of it? it swats you back behind it
        if (m.x > B.x + 70) { knock(r, 'swat', B.x - 420); return; }
        if (r.hitCD || B.hitCD) return;
        const gy = B.y;
        // ram the thrusters on its back
        const ram = [F, R].some(q => q.x > B.x - 112 && q.x < B.x - 30 && q.y > gy - 175 && q.y < gy - 8) && rvx - B.vx > 0.8;
        // or come down on its head
        const stomp = [F, R].some(q => q.x > B.x - 60 && q.x < B.x + 55 && q.y > gy - 285 && q.y < gy - 215) && (R.y - R.py) > 0;
        if (ram || stomp) {
          B.hp--; B.flash = 14; B.hitCD = 18; r.hitCD = 45; B.stagger = 50;
          r.hits = (r.hits || 0) + 1; if (stomp) r.stomps = (r.stomps || 0) + 1;
          award(r, stomp ? 400 : 300);
          blast(stomp ? B.x : B.x - 80, stomp ? gy - 250 : gy - 110, false);
          pop(`${r.p.label}: ${stomp ? 'HEAD STOMP!' : 'THRUSTER SMASH!'} +${stomp ? 400 : 300}`, r.p.neonColor || '#fff', 70, 0.85);
          // bounce off
          const back = (B.vx - (stomp ? 1 : 5)) / 2;
          for (const q of r.sim.p) { q.px = q.x - back; if (stomp) q.py = q.y + 3.2; }
          if (B.hp <= 0) { B.phase = 'dying'; B.deathT = 0; B.vx = 0; B.mines = []; pop(`${BOSS_NAME} IS GOING DOWN!`, '#ffd740', 120, 1.1); }
        }
      });
    } else if (B.phase === 'dying') {
      B.deathT++;
      if (B.deathT % 9 === 0) blast(B.x + (Math.random() - 0.5) * 150, B.y - 60 - Math.random() * 200, B.deathT > 90);
      if (B.deathT === 110) {
        blast(B.x, B.y - 150, true); blast(B.x - 60, B.y - 80, true);
        B.parts = [['head', 0, -250], ['arm', 70, -190], ['leg', -30, -60], ['torso', 0, -170], ['thruster', -90, -170]].map(([k, dx, dy]) => ({ k, x: B.x + dx, y: B.y + dy, vx: (Math.random() - 0.3) * 9, vy: -6 - Math.random() * 8, a: 0, va: (Math.random() - 0.5) * 0.3 }));
        B.phase = 'dead'; teamScore += 1000;
        pop(`${BOSS_NAME} DESTROYED! +1000`, '#ffd740', 160, 1.15);
      }
    } else if (B.phase === 'dead') {
      for (const q of B.parts) { q.vy += 0.25; q.x += q.vx; q.y += q.vy; q.a += q.va; const gy = bossGround(q.x); if (q.y > gy - 10) { q.y = gy - 10; q.vy *= -0.35; q.vx *= 0.7; q.va *= 0.6; } }
      if (++B.deathT > 230 && phase === 'ride') bossResults();
    }
    // walking: feet follow the ground, legs swing with speed
    if (B.phase !== 'leap') B.y = bossGround(B.x);
    else B.y = bossGround(B.x);
    B.stepPh += Math.abs(B.vx) * 0.018 + (B.phase === 'intro' ? 0.1 : 0);
    if (B.throwT) B.throwT--;
    // scrap bombs
    B.bombs = B.bombs.filter(b => {
      b.t++; b.x += b.vx; b.y += b.vy; b.vy += b.g;
      if (Math.random() < 0.7) parts.push({ x: b.x, y: b.y, vx: -b.vx * 0.1, vy: -0.5, life: 22, max: 22, col: 'rgba(255,145,0,0.8)', sz: 4, g: -0.02 });
      if (b.t >= b.n) {
        blast(b.X, b.Y - 10, false);
        riders.forEach(r => { if (r.sim.crashed) return; const [R, F] = r.sim.p; if ([R, F].some(q => Math.abs(q.x - b.X) < 70 && q.y > b.Y - 60)) knock(r, 'blast', Math.max(B.x + 520, b.X - 100)); });
        return false;
      }
      return true;
    });
    // mines dropped while it runs
    B.mines = B.mines.filter(mn => {
      mn.t++;
      if (mn.t < 25) return true;   // arming
      for (const r of riders) { if (r.sim.crashed) continue; const [R, F] = r.sim.p; if ([R, F].some(q => Math.abs(q.x - mn.x) < 26 && Math.abs(q.y - (mn.y - 18)) < 26)) { blast(mn.x, mn.y - 8, false); knock(r, 'mine', mn.x - 150); return false; } }
      return mn.t < 1500;
    });
  }

  function bossResults() {
    phase = 'results'; resultsT = 0;
    order = riders.slice().sort((a, b) => (b.hits || 0) - (a.hits || 0) || a.sim.faults - b.sim.faults);
    order.forEach((r, i) => { const b = i === 0 && (r.hits || 0) > 0 ? 500 : 100; r.bonus = b; award(r, b); });
    if (window.Game.Sound) window.Game.Sound.powerup();
  }

  // ---------------- drawing the Colossus ----------------
  function drawColossus(t) {
    const B = boss; if (!B || B.phase === 'dead') return;
    const x = B.x, gy = B.y - B.z, hot = B.flash > 0 && (B.flash >> 1) % 2 === 0, dmg = 1 - B.hp / B.maxHp;
    const shake = B.phase === 'dying' ? (Math.random() - 0.5) * 6 : 0;
    const yel = hot ? '#ffffff' : '#ffd740', dark = '#263238', steel = hot ? '#ffffff' : '#78909c', edge = '#15171c';
    ctx.save(); ctx.translate(x + shake, 0);
    if (B.phase === 'dying') ctx.rotate(Math.min(0.25, B.deathT * 0.002));
    // shadow on the ground
    ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.beginPath(); ctx.ellipse(0, B.y + 4, 120 * Math.max(0.3, 1 - B.z / 700), 14, 0, 0, 7); ctx.fill();
    // legs: hydraulic stompers
    const lift = B.z > 0 ? 0 : 1;
    [[-34, 0], [34, Math.PI]].forEach(([hx, ph], i) => {
      const sw = Math.sin(B.stepPh + ph), up = Math.max(0, Math.cos(B.stepPh + ph)) * 26 * lift;
      const hip = [hx * 0.6, gy - 118], foot = [hx + sw * 34, gy - up], knee = [(hip[0] + foot[0]) / 2 + 22, (hip[1] + foot[1]) / 2 - 8];
      const c = i === 0 ? '#546e7a' : steel;
      capsule(hip[0], hip[1], knee[0], knee[1], 22, c, edge); capsule(knee[0], knee[1], foot[0], foot[1] - 14, 18, c, edge);
      capsule(knee[0] - 8, knee[1] + 6, foot[0] - 8, foot[1] - 26, 7, '#ffb300', '#3e2723');
      servo(knee[0], knee[1], 10, '#455a64');
      ctx.fillStyle = dark; rr(foot[0] - 34, foot[1] - 18, 70, 20, 5); ctx.fill(); ctx.strokeStyle = edge; ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = '#ffd740'; ctx.fillRect(foot[0] - 30, foot[1] - 6, 62, 3);
    });
    // back thrusters (the weak point once it's fleeing)
    const thrust = B.phase === 'leap' ? 1 : B.phase === 'flee' || B.phase === 'cornered' ? 0.5 : 0.2;
    [[gy - 200], [gy - 150]].forEach(([ty]) => {
      ctx.fillStyle = steel; rr(-112, ty - 16, 34, 32, 6); ctx.fill(); ctx.strokeStyle = edge; ctx.lineWidth = 2; ctx.stroke();
      const fl = (18 + Math.random() * 10) * (0.4 + thrust) * (B.phase === 'leap' ? 2.6 : 1);
      const fx = B.phase === 'leap' ? 0 : -1;
      ctx.fillStyle = B.phase === 'leap' ? '#ffab40' : (dmg > 0.5 ? '#ff6d00' : '#40c4ff');
      ctx.beginPath();
      if (B.phase === 'leap') { ctx.moveTo(-108, ty + 14); ctx.lineTo(-95, ty + 14 + fl); ctx.lineTo(-82, ty + 14); }
      else { ctx.moveTo(-112, ty - 9); ctx.lineTo(-112 - fl, ty); ctx.lineTo(-112, ty + 9); }
      ctx.fill();
    });
    if ((B.phase === 'flee' || B.phase === 'cornered') && Math.floor(t / 15) % 2) { ctx.strokeStyle = '#ff1744'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(-96, gy - 175, 42, 0, 7); ctx.stroke(); }
    // torso: armoured cab with hazard stripes
    ctx.fillStyle = yel; rr(-80, gy - 235, 158, 120, 12); ctx.fill(); ctx.strokeStyle = edge; ctx.lineWidth = 3; ctx.stroke();
    ctx.save(); rr(-80, gy - 150, 158, 20, 4); ctx.clip(); for (let k = -10; k < 12; k++) { ctx.fillStyle = k % 2 ? '#15171c' : (hot ? '#fff' : '#ffd740'); ctx.beginPath(); ctx.moveTo(-80 + k * 16, gy - 150); ctx.lineTo(-64 + k * 16, gy - 150); ctx.lineTo(-80 + k * 16, gy - 130); ctx.lineTo(-96 + k * 16, gy - 130); ctx.fill(); } ctx.restore();
    ctx.fillStyle = '#cfd8dc'; [[-70, -225], [68, -225], [-70, -158], [68, -158]].forEach(([bx, by]) => { ctx.beginPath(); ctx.arc(bx, gy + by + 70 - 70, 3.5, 0, 7); ctx.fill(); });
    ctx.fillStyle = dark; ctx.font = 'bold 14px monospace'; ctx.textAlign = 'center'; ctx.fillText('C-0', 0, gy - 172);
    // damage: cracks and sparks as it loses health
    if (dmg > 0.2) { ctx.strokeStyle = edge; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-40, gy - 235); ctx.lineTo(-30, gy - 205); ctx.lineTo(-44, gy - 190); ctx.stroke(); }
    if (dmg > 0.5) { ctx.beginPath(); ctx.moveTo(40, gy - 120); ctx.lineTo(28, gy - 150); ctx.lineTo(44, gy - 170); ctx.stroke(); if (Math.random() < 0.3) parts.push({ x: x + 30, y: gy - 160, vx: (Math.random() - 0.5) * 4, vy: -2, life: 14, max: 14, col: '#ffd740', sz: 2, g: 0.2 }); }
    if (dmg > 0.7 && Math.random() < 0.5) parts.push({ x: x - 20 + Math.random() * 40, y: gy - 235, vx: -0.5, vy: -1, life: 60, max: 60, col: 'rgba(60,60,70,0.6)', sz: 9, g: -0.01 });
    // head: visor with an angry red eye
    ctx.fillStyle = steel; rr(-26, gy - 286, 64, 52, 10); ctx.fill(); ctx.strokeStyle = edge; ctx.lineWidth = 3; ctx.stroke();
    ctx.fillStyle = '#0b1a22'; rr(4, gy - 274, 32, 18, 4); ctx.fill();
    ctx.fillStyle = '#ff1744'; ctx.beginPath(); ctx.moveTo(8, gy - 270); ctx.lineTo(34, gy - 266); ctx.lineTo(34, gy - 260); ctx.lineTo(8, gy - 262); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = edge; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(-10, gy - 286); ctx.lineTo(-16, gy - 306); ctx.stroke(); ctx.fillStyle = '#ff1744'; ctx.beginPath(); ctx.arc(-16, gy - 308, 4, 0, 7); ctx.fill();
    // arms: scrap-lobbing claw behind, flamethrower in front
    const wind = B.throwT ? -1.2 * (B.throwT / 18) : Math.sin(B.stepPh) * 0.2;
    ctx.save(); ctx.translate(-50, gy - 215); ctx.rotate(-0.9 + wind); capsule(0, 0, 0, 70, 20, '#546e7a', edge); servo(0, 0, 10, '#455a64'); ctx.fillStyle = dark; ctx.beginPath(); ctx.moveTo(-14, 70); ctx.lineTo(14, 70); ctx.lineTo(18, 92); ctx.lineTo(-18, 92); ctx.fill(); ctx.restore();
    ctx.save(); ctx.translate(62, gy - 205); ctx.rotate(-0.15 + Math.sin(B.stepPh + 1) * 0.12);
    capsule(0, 0, 30, 40, 22, steel, edge); servo(0, 0, 10, '#455a64');
    ctx.fillStyle = dark; rr(22, 30, 60, 22, 6); ctx.fill(); ctx.fillStyle = '#ff6d00'; ctx.beginPath(); ctx.arc(84, 41, 5 + Math.random() * 3, 0, 7); ctx.fill();
    ctx.restore();
    ctx.restore();
    // bombs + their landing rings, and mines
    for (const b of boss.bombs) {
      const k = b.t / b.n; ctx.strokeStyle = `rgba(255,23,68,${0.4 + 0.5 * Math.sin(t * 0.5)})`; ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(b.X, b.Y - 2, 60 * (0.5 + k * 0.5), 10, 0, 0, 7); ctx.stroke();
      ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(b.t * 0.3); ctx.fillStyle = '#5d4037'; ctx.fillRect(-10, -8, 20, 16); ctx.fillStyle = '#ff6d00'; ctx.fillRect(-6, -4, 12, 8); ctx.restore();
    }
    for (const mn of boss.mines) {
      ctx.fillStyle = '#263238'; ctx.beginPath(); ctx.arc(mn.x, mn.y - 8, 11, Math.PI, 0); ctx.fill(); ctx.fillRect(mn.x - 13, mn.y - 9, 26, 5);
      ctx.fillStyle = mn.t < 25 || Math.floor(t / 8) % 2 ? '#ff1744' : '#4a0010'; ctx.beginPath(); ctx.arc(mn.x, mn.y - 16, 3.5, 0, 7); ctx.fill();
    }
  }
  function drawTrialGates(t) {
    [[M.start + 60, 'START', '#76ff03'], [M.finish, 'FINISH', '#ffd740']].forEach(([gx, label, col]) => {
      const gy = world.groundY(gx); if (!isFinite(gy)) return;
      ctx.fillStyle = '#37474f'; ctx.fillRect(gx - 70, gy - 150, 10, 150); ctx.fillRect(gx + 60, gy - 150, 10, 150);
      ctx.fillStyle = 'rgba(10,8,24,0.9)'; ctx.fillRect(gx - 74, gy - 182, 148, 36);
      ctx.strokeStyle = col; ctx.lineWidth = 3; ctx.strokeRect(gx - 74, gy - 182, 148, 36);
      ctx.fillStyle = Math.floor(t / 20) % 2 && label === 'FINISH' ? '#ffffff' : col;
      ctx.font = 'bold 22px monospace'; ctx.textAlign = 'center'; ctx.fillText(label, gx, gy - 157);
      if (label === 'FINISH') for (let k = 0; k < 6; k++) { ctx.fillStyle = k % 2 ? '#fff' : '#111'; ctx.fillRect(gx - 60 + k * 20, gy - 146, 20, 8); }
    });
  }
  function drawBossWreck() {
    const B = boss; if (!B || B.phase !== 'dead') return;
    ctx.fillStyle = 'rgba(30,30,40,0.8)'; ctx.beginPath(); ctx.ellipse(B.x, B.y, 90, 16, 0, 0, 7); ctx.fill();
    for (const q of B.parts) {
      ctx.save(); ctx.translate(q.x, q.y); ctx.rotate(q.a);
      if (q.k === 'head') { ctx.fillStyle = '#78909c'; rr(-32, -26, 64, 52, 10); ctx.fill(); ctx.fillStyle = '#0b1a22'; rr(-2, -14, 32, 18, 4); ctx.fill(); ctx.strokeStyle = '#ff1744'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(4, -10); ctx.lineTo(16, 0); ctx.moveTo(16, -10); ctx.lineTo(4, 0); ctx.stroke(); }
      else if (q.k === 'torso') { ctx.fillStyle = '#ffd740'; rr(-60, -40, 120, 80, 10); ctx.fill(); ctx.strokeStyle = '#15171c'; ctx.lineWidth = 3; ctx.stroke(); }
      else if (q.k === 'thruster') { ctx.fillStyle = '#78909c'; rr(-17, -16, 34, 32, 6); ctx.fill(); }
      else { capsule(0, -40, 0, 40, 20, '#546e7a', '#15171c'); servo(0, 0, 9, '#455a64'); }
      ctx.restore();
    }
  }

  // ---------------- moon scenery ----------------
  function drawMoonSky(t) {
    if (window.SKYFX && SKYFX.on && SKYFX.ready) ctx.clearRect(0, 0, W, H);   // shader sky behind; we keep the Earth
    else {
    const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#01020a'); g.addColorStop(0.6, '#0a1030'); g.addColorStop(1, '#1c2a58');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    for (let i = 0; i < 130; i++) { const sx = ((seeded(i) * W * 1.6 - cam.x * 0.02 * (1 + i % 3)) % W + W) % W, sy = seeded(i + 77) * H * 0.75; ctx.globalAlpha = 0.35 + 0.6 * Math.abs(Math.sin(t * 0.015 + i * 1.7)); ctx.fillStyle = i % 9 ? '#fff' : '#80d8ff'; ctx.fillRect(sx, sy, i % 7 ? 1.4 : 2.4, i % 7 ? 1.4 : 2.4); }
    ctx.globalAlpha = 1;
    }
    // the Earth hanging in the sky
    const ex = W * 0.8 - (cam.x * 0.008) % 60, ey = H * 0.2, er = 58;
    ctx.save(); ctx.beginPath(); ctx.arc(ex, ey, er, 0, 7); ctx.clip();
    ctx.fillStyle = '#1565c0'; ctx.fillRect(ex - er, ey - er, er * 2, er * 2);
    ctx.fillStyle = '#43a047'; [[-20, -18, 22, 14], [14, 6, 18, 22], [-8, 26, 14, 8], [26, -26, 10, 8]].forEach(([dx, dy, rx, ry]) => { ctx.beginPath(); ctx.ellipse(ex + dx, ey + dy, rx, ry, 0.4, 0, 7); ctx.fill(); });
    ctx.fillStyle = 'rgba(255,255,255,0.7)'; [[-30, 0, 26, 5], [10, -30, 30, 4], [0, 18, 34, 4]].forEach(([dx, dy, rx, ry]) => { ctx.beginPath(); ctx.ellipse(ex + dx, ey + dy, rx, ry, -0.2, 0, 7); ctx.fill(); });
    const sh = ctx.createLinearGradient(ex - er, 0, ex + er, 0); sh.addColorStop(0, 'rgba(0,0,10,0)'); sh.addColorStop(0.55, 'rgba(0,0,10,0)'); sh.addColorStop(1, 'rgba(0,0,10,0.85)');
    ctx.fillStyle = sh; ctx.fillRect(ex - er, ey - er, er * 2, er * 2);
    ctx.restore();
    ctx.strokeStyle = 'rgba(128,216,255,0.35)'; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(ex, ey, er + 3, 0, 7); ctx.stroke();
  }
  const moonPeaks = []; for (let i = 0; i < 90; i++) moonPeaks.push({ x: i * 230 + seeded(i + 300) * 110, h: 90 + seeded(i + 301) * 150, w: 160 + seeded(i + 302) * 140 });
  const moonBase = []; for (let i = 0; i < 160; i++) moonBase.push({ x: i * 150 + seeded(i + 500) * 70, k: seeded(i + 501), h: 30 + seeded(i + 502) * 40 });
  function drawMoonFar(t) {
    const base = H * 0.76 + (-cam.y - 200) * SC * 0.05;
    for (const p of moonPeaks) {
      const x = (p.x - cam.x * 0.12) * SC; if (x < -400 * SC || x > W + 400 * SC) continue;
      ctx.fillStyle = '#2c3a66'; ctx.beginPath(); ctx.moveTo(x - p.w * SC, base); ctx.lineTo(x - p.w * 0.3 * SC, base - p.h * 0.8 * SC); ctx.lineTo(x, base - p.h * SC); ctx.lineTo(x + p.w * 0.4 * SC, base - p.h * 0.7 * SC); ctx.lineTo(x + p.w * SC, base); ctx.fill();
      ctx.fillStyle = '#b3c7ff'; ctx.beginPath(); ctx.moveTo(x - p.w * 0.12 * SC, base - p.h * 0.9 * SC); ctx.lineTo(x, base - p.h * SC); ctx.lineTo(x + p.w * 0.14 * SC, base - p.h * 0.88 * SC); ctx.lineTo(x + p.w * 0.02 * SC, base - p.h * 0.84 * SC); ctx.fill();
    }
    ctx.fillStyle = '#2c3a66'; ctx.fillRect(0, base - 1, W, H);
  }
  function drawMoonMid(t) {
    const base = H * 0.86 + (-cam.y - 200) * SC * 0.18;
    ctx.fillStyle = '#18213f'; ctx.fillRect(0, base, W, H);
    for (const b of moonBase) {
      const x = (b.x - cam.x * 0.38) * SC; if (x < -200 || x > W + 200) continue;
      ctx.fillStyle = '#18213f';
      if (b.k < 0.35) {   // dome with lit windows
        ctx.beginPath(); ctx.arc(x, base, b.h * 1.3 * SC, Math.PI, 0); ctx.fill();
        ctx.fillStyle = 'rgba(128,216,255,0.6)'; for (let w = -2; w <= 2; w++) ctx.fillRect(x + w * 9 * SC - 2, base - b.h * 0.6 * SC, 4, 3);
      } else if (b.k < 0.55) {   // antenna mast with a blinking light
        ctx.fillRect(x - 2, base - b.h * 2.4 * SC, 4, b.h * 2.4 * SC); ctx.fillRect(x - 12 * SC, base - b.h * 2 * SC, 24 * SC, 3);
        ctx.fillStyle = Math.floor(t / 35 + b.x) % 2 ? '#ff1744' : '#3d0a14'; ctx.beginPath(); ctx.arc(x, base - b.h * 2.4 * SC, 3, 0, 7); ctx.fill();
      } else if (b.k < 0.7) {   // fuel tank on legs
        ctx.beginPath(); ctx.ellipse(x, base - b.h * SC, 20 * SC, b.h * 0.6 * SC, 0, 0, 7); ctx.fill(); ctx.fillRect(x - 16 * SC, base - b.h * 0.6 * SC, 3, b.h * 0.6 * SC); ctx.fillRect(x + 13 * SC, base - b.h * 0.6 * SC, 3, b.h * 0.6 * SC);
      }
    }
  }
  function drawMoonTerrain(t) {
    const P = track.pts, viewL = cam.x - 80, viewR = cam.x + W / SC + 80;
    const bg = ctx.createLinearGradient(0, -600, 0, 900); bg.addColorStop(0, '#7d93bf'); bg.addColorStop(0.45, '#3a4a78'); bg.addColorStop(1, '#0e1430');
    ctx.fillStyle = bg; ctx.fill(terrainPath);
    ctx.save(); ctx.clip(terrainPath);
    // craters pocking the ground
    for (let i = 0; i < P.length - 1; i += 5) {
      const [x, y] = P[i]; if (x < viewL || x > viewR || seeded(i) < 0.45) continue;
      const r = 14 + seeded(i + 3) * 26, cy = y + 18 + seeded(i + 4) * 40;
      ctx.fillStyle = 'rgba(14,20,48,0.45)'; ctx.beginPath(); ctx.ellipse(x, cy, r, r * 0.4, 0, 0, 7); ctx.fill();
      ctx.strokeStyle = 'rgba(207,224,255,0.35)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(x, cy, r, r * 0.4, 0, Math.PI * 0.1, Math.PI * 0.9); ctx.stroke();
    }
    ctx.restore();
    for (let i = 0; i < P.length - 1; i++) {
      const [x1, y1] = P[i], [x2, y2] = P[i + 1]; if (x2 < viewL || x1 > viewR) continue;
      const ty = track.surf[i]; if (ty === 'cliff' || ty === 'water') continue;
      ctx.lineCap = 'round';
      if (ty === 'ice') { ctx.fillStyle = 'rgba(120,200,245,0.5)'; ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.lineTo(x2, y2 + 14); ctx.lineTo(x1, y1 + 14); ctx.fill(); }
      ctx.strokeStyle = ty === 'base' ? '#455a64' : (ty === 'ice' ? '#4fa8de' : '#c5d7f5'); ctx.lineWidth = 10; ctx.beginPath(); ctx.moveTo(x1, y1 + 5); ctx.lineTo(x2, y2 + 5); ctx.stroke();
      ctx.strokeStyle = ty === 'base' ? '#ffd740' : '#ffffff'; ctx.lineWidth = ty === 'base' ? 2 : 2.5; ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
      if (ty === 'ice') { const gl = ((t * 3 + x1 * 0.5) % 600) / 600; if (gl < 0.15) { ctx.fillStyle = `rgba(255,255,255,${0.9 - gl * 6})`; ctx.fillRect(x1 + (x2 - x1) * gl * 6, y1 + 1, 6, 2); } }
      if (ty === 'moon' && i % 6 === 0 && Math.sin(t * 0.05 + i) > 0.6) { ctx.fillStyle = '#e1f5fe'; ctx.fillRect((x1 + x2) / 2, (y1 + y2) / 2 - 2, 2, 2); }   // ice glints
    }
    // crevasses: glowing ice walls dropping into the dark
    for (const g of M.gaps) {
      if (g.x2 < viewL || g.x1 > viewR) continue;
      const cg = ctx.createLinearGradient(0, g.top, 0, g.water); cg.addColorStop(0, 'rgba(77,208,225,0.0)'); cg.addColorStop(1, 'rgba(77,208,225,0.35)');
      ctx.fillStyle = cg; ctx.fillRect(g.x1, g.top, g.x2 - g.x1, g.water - g.top);
      ctx.fillStyle = '#4dd0e1'; ctx.fillRect(g.x1 - 6, g.top, 6, g.water - g.top); ctx.fillRect(g.x2, g.land, 6, g.water - g.land);
      ctx.fillStyle = 'rgba(255,255,255,0.5)'; for (let k = 0; k < 6; k++) { ctx.fillRect(g.x1 - 5, g.top + 20 + k * 40, 3, 16); ctx.fillRect(g.x2 + 2, g.land + 30 + k * 40, 3, 16); }
    }
  }
  function drawMoonLandmarks(t) {
    // the base airlock you ride out of
    ctx.fillStyle = '#263238'; ctx.fillRect(-560, -230, 380, 230); ctx.fillStyle = '#37474f'; ctx.fillRect(-520, -190, 300, 190);
    for (let k = 0; k < 10; k++) { ctx.fillStyle = k % 2 ? '#15171c' : '#ffd740'; ctx.fillRect(-560 + k * 38, -240, 38, 10); }
    ctx.fillStyle = '#80d8ff'; ctx.font = 'bold 18px monospace'; ctx.textAlign = 'center'; ctx.fillText('ICE MOON BASE', -370, -205);
    ctx.fillStyle = '#ff1744'; ctx.fillText(Math.floor(t / 30) % 2 ? '⚠ BREACH ⚠' : '', -370, -100);
    M.checkpoints.forEach((c, i) => {
      const gy = world.groundY(c.x), on = leadCp() > i;
      ctx.fillStyle = '#37474f'; ctx.fillRect(c.x - 2, gy - 92, 4, 92);
      ctx.fillStyle = on ? '#76ff03' : '#40c4ff'; ctx.beginPath(); ctx.moveTo(c.x + 2, gy - 92); ctx.lineTo(c.x + 34, gy - 84 + Math.sin(t * 0.05 + i) * 2); ctx.lineTo(c.x + 2, gy - 74); ctx.fill();
    });
    // canyon warning
    const cx = M.canyon.x1 - 300, cy = world.groundY(cx);
    ctx.fillStyle = '#263238'; ctx.fillRect(cx - 3, cy - 110, 6, 110);
    ctx.fillStyle = '#ffc400'; rr(cx - 70, cy - 150, 140, 44, 6); ctx.fill(); ctx.strokeStyle = '#15171c'; ctx.lineWidth = 3; ctx.stroke();
    ctx.fillStyle = '#15171c'; ctx.font = 'bold 14px monospace'; ctx.fillText('CANYON AHEAD', cx, cy - 131); ctx.fillText('FULL THROTTLE!', cx, cy - 114);
    // dead end at the crater wall
    const wx = M.wall - 60, wy = world.groundY(wx);
    ctx.fillStyle = '#263238'; ctx.fillRect(wx - 3, wy - 100, 6, 100); ctx.fillStyle = '#ff1744'; rr(wx - 50, wy - 132, 100, 34, 6); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.font = 'bold 14px monospace'; ctx.fillText('DEAD END', wx, wy - 110);
  }

  // ---------------- inputs ----------------
  function humanInput(r) {
    const In = window.Game.Input, st = In && In.state ? In.state(r.p.slot) : null;
    if (!st) return { gas: 0, brake: 0, lean: 0 };
    const h = st.held || {};
    let gas = 0, brake = 0, lean = 0;
    if (st.hasPad) {
      gas = (h.special || h.kick) ? 1 : 0;              // ZR / RT, or A
      brake = (h.somersault || h.grab) ? 1 : 0;         // ZL / LT, or B
      const s = Math.abs(st.mx) >= Math.abs(st.my) ? st.mx : -st.my;   // stick right OR up = lean forward
      lean = Math.abs(s) > 0.2 ? Math.sign(s) * Math.min(1, (Math.abs(s) - 0.2) / 0.7) : 0;
    } else {
      gas = (st.my < -0.5 || h.kick) ? 1 : 0; brake = st.my > 0.5 ? 1 : 0; lean = st.mx;
    }
    return { gas, brake, lean: Math.max(-1, Math.min(1, lean)), reset: !!st.jump, kidT: !!st.dash };
  }
  function cpuInput(r) {
    const s = r.sim, m = s.mid(), air = !s.contact[0] && !s.contact[1];
    const sl = Math.atan2(world.groundY(m.x + 40, m.y) - world.groundY(m.x - 40, m.y), 80);
    let want = isFinite(sl) ? sl : 0;
    if (air) want = Math.max(-0.4, Math.min(0.5, want * 0.6 + 0.1));
    // judge wheelies against the slope under the back wheel (sampling ahead would see a jump's gap as a drop and cut the gas at the lip)
    const [R, F] = s.p, gR = world.groundY(R.x, R.y), gF = world.groundY(F.x, F.y), n = s.normals[0];
    let under = isFinite(gR) && isFinite(gF) && gF - F.y < 80 ? Math.atan2(gF - gR, F.x - R.x) : (s.contact[0] && n ? Math.atan2(n[0], -n[1]) : (isFinite(sl) ? sl : 0));
    const up = under - s.angle(), stalled = s.speed < 1.5;
    const lean = Math.max(-1, Math.min(1, (want - s.angle()) * r.skill + r.bias));
    // CPUs don't know the secret: they roll gently over the hidden kicker and stay on the main trail
    const sec = M.secret, nearKick = sec && m.x > sec.kick - 170 && m.x < sec.kick + 10 && m.y > sec.kick * 0 - 400;
    if (nearKick) return { gas: s.speed > 4 ? 0 : 1, brake: s.speed > 6 ? 0.6 : 0, lean: Math.max(lean, 0.3), reset: false };
    return { gas: (!air && up > 0.35 && !stalled) ? 0 : 1, brake: 0, lean, reset: false };
  }

  // ---------------- start / end ----------------
  function makeRider(p, i) {
    const sim = createSim(track);
    const r = { p, sim, debris: [], kid: false, place: 0, time: 0, catchups: 0, skill: 4 + Math.random() * 3, bias: (Math.random() - 0.5) * 0.15, lane: (i - 1.5) * 5 };
    sim.place(M.start - i * 85);
    sim.started = true;
    return r;
  }
  function start(nw, chase) {
    useTrack(chase === 'trial' ? 'trial' : chase ? 'moon' : 'coastal');
    M.gears.forEach(g => { g.got = null; });
    nextWave = nw; active = true; T = 0; phase = 'ride'; firstFinishT = 0; resultsT = 0; order = []; parts = []; popups = [];
    enemies = []; projectiles = []; powerups = []; barrels = []; pitGaps = []; floorTraps = []; droppedLimbs = []; incomingMissiles = [];
    missileTimer = 9999;
    const F = window.Game.Flight;
    if (F && F.state) { F.state.prep = null; F.state.active = false; }
    riders = squad.filter(p => p.hp > 0 || p.downed).map((p, i) => {
      if (F) F.take(p);
      p.downed = false; if (p.hp <= 0) p.hp = Math.round(p.maxHp * 0.5);
      p.carrying = null; p.carryingItem = null; if (p.ridingTarget) { p.ridingTarget.headRider = null; p.ridingTarget = null; }
      return makeRider(p, i);
    });
    const lead = riders[0] ? riders[0].sim.mid() : { x: M.start, y: 0 };
    cam.x = lead.x - W / SC * 0.36; cam.y = lead.y - H / SC * 0.56;
    boss = null;
    if (chase === 'trial') {
      pop('MOON TRIALS — BEAT THE CLOCK!', '#b388ff', 160, 1.1);
      pop(`GOLD: ${(TRIAL_GOLD / 60).toFixed(1)}s WITH NO FAULTS  ·  LEAN TO LAND THE FLOATS`, '#80deea', 180, 0.7);
      if (window.Game.Sound) window.Game.Sound.startMusic(5);
      return;
    }
    if (chase) { boss = newBoss(); cam.x = boss.x - 100; return; }
    pop('COASTAL TRAIL — RACE TO THE ARCADE GRAVEYARD!', '#ffd740', 150, 1);
    pop('LAND ON THE DOWNSLOPES · WHEELIE + BRAKE = 12 O\'CLOCK!', '#80deea', 170, 0.7);
    if (window.Game.Sound) { window.Game.Sound.startMusic(8); window.Game.Sound.overdrive && window.Game.Sound.overdrive(); }
  }
  function startChase() { start(0, true); }
  // MOON TRIALS: a bonus time trial from LEVEL SELECT (medals: GOLD = no faults under TRIAL_GOLD, SILVER = 3 faults max under TRIAL_SILVER)
  const TRIAL_GOLD = 1380, TRIAL_SILVER = 1860, BEST_KEY = 'labSPS_moonTrialBest_v1';
  let trialBest = 0; try { trialBest = +localStorage.getItem(BEST_KEY) || 0; } catch (e) {}
  const medal = r => r.dnf ? null : (r.sim.faults === 0 && r.time <= TRIAL_GOLD) ? ['GOLD', '#ffd740'] : (r.time <= TRIAL_SILVER && r.sim.faults <= 3) ? ['SILVER', '#cfd8dc'] : ['BRONZE', '#ff9e6e'];
  function startTrial() { start(0, 'trial'); }
  const isChaseLevel = w => !!w && !!window.Game.stageForWave && window.Game.stageForWave(w) === 5;
  const BONUS = [500, 300, 200, 100];
  let r_newBest = false;
  function finishRace() {
    phase = 'results'; resultsT = 0;
    // anyone still riding is placed by how far they got
    const rest = riders.filter(r => !r.place).sort((a, b) => b.sim.mid().x - a.sim.mid().x);
    rest.forEach(r => { r.place = order.length + 1; r.dnf = true; order.push(r); });
    order.forEach((r, i) => {
      const md = kind === 'trial' ? medal(r) : null;
      const b = r.dnf ? 50 : md ? ({ GOLD: 500, SILVER: 300, BRONZE: 150 }[md[0]]) : (BONUS[i] || 50);
      r.bonus = b; teamScore += b; r.p.points = (r.p.points || 0) + b;
    });
    if (kind === 'trial') {
      const best = order.filter(r => !r.dnf).reduce((a, r) => Math.min(a, r.time), Infinity);
      r_newBest = isFinite(best) && (!trialBest || best < trialBest);
      if (r_newBest) { trialBest = best; try { localStorage.setItem(BEST_KEY, String(best)); } catch (e) {} }
    }
    if (window.Game.Sound) window.Game.Sound.powerup();
  }
  // results screen: A/KICK (or attack / START) = carry on, Y/JUMP = race it again. Needs a FRESH press
  // (you're probably still holding the gas when you cross the line). Moves on by itself after a while.
  const AUTO_GO = 720;
  function resultsChoice() {
    const In = window.Game.Input;
    const humans = riders.filter(r => !r.p.isCpu && In && In.state);
    if (!humans.length) return resultsT > 200 ? 'go' : null;
    let out = null;
    humans.forEach(r => {
      const h = (In.state(r.p.slot) || {}).held || {}, prev = r._held || {};
      const fresh = k => h[k] && !prev[k];
      if (resultsT > 40 && !out) {
        if (fresh('jump')) out = 'retry';
        else if (fresh('kick') || fresh('attack') || fresh('pause')) out = 'go';
      }
      r._held = { jump: !!h.jump, kick: !!h.kick, attack: !!h.attack, pause: !!h.pause };
    });
    return out;
  }
  function retryRace() {
    order.forEach(r => { teamScore -= r.bonus || 0; r.p.points = (r.p.points || 0) - (r.bonus || 0); });   // no farming the place bonus
    start(nextWave, kind === 'trial' ? 'trial' : false);
    pop('RETRY!', '#76ff03', 70, 1);
  }
  function end() {
    if (kind === 'moon') return endChase();
    if (kind === 'trial') {   // bonus track: back to the hangar
      active = false; enemies = []; projectiles = [];
      const F = window.Game.Flight; squad.forEach(p => { if (F) F.take(p); });
      useTrack('coastal');
      const overlay = document.getElementById('hangarOverlay');
      if (overlay) { overlay.style.display = 'flex'; window.Game.mode = 'hangar'; if (window.Game.Sound) window.Game.Sound.stopMusic(); }
      return;
    }
    active = false;
    enemies = []; projectiles = [];
    const F = window.Game.Flight;
    squad.forEach(p => { if (F) F.take(p); });
    setupLevel(nextWave);
    squad.forEach((p, i) => { if (p.hp > 0 || p.downed) { p.x = 140 + (i % 2) * 75; p.y = 280 + i * 52; p.z = 200; p.vz = 0; p.invulnTimer = Math.max(p.invulnTimer || 0, 90); } });
    if (window.Game.Sound) window.Game.Sound.slam();
  }

  // back to the arena with the boss beaten: the empty boss zone clears the stage like any boss kill
  function endChase() {
    active = false; boss = null;
    enemies = []; projectiles = [];
    const F = window.Game.Flight;
    squad.forEach((p, i) => { if (F) F.take(p); if (p.hp > 0 || p.downed) { p.x = cameraX + 200 + (i % 2) * 80; p.y = 290 + i * 50; p.z = 0; p.vz = 0; p.vx = 0; p.vy = 0; p.invulnTimer = Math.max(p.invulnTimer || 0, 90); } });
    addPopup(cameraX + canvas.width / 2, 150, `${BOSS_NAME} DESTROYED!`, '#ffd740');
    useTrack('coastal');
    if (window.Game.Sound) window.Game.Sound.slam();
  }
  function award(r, pts) { teamScore += pts; r.p.points = (r.p.points || 0) + pts; }
  function pop(text, col, life = 70, size = 1) { popups.push({ text, col, life, max: life, size }); if (popups.length > 4) popups.shift(); }
  const ordinal = n => n + (n === 1 ? 'ST' : n === 2 ? 'ND' : n === 3 ? 'RD' : 'TH');

  // ---------------- update ----------------
  function update() {
    if (phase === 'ride') T++;
    // riders follow the squad: a robot who joins mid-ride gets a bike, one who bails leaves
    squad.forEach(p => { if ((p.hp > 0 || p.downed) && !p.out && !riders.some(r => r.p === p)) { const r = makeRider(p, riders.length); toCp(r.sim, Math.max(0, leadCp())); riders.push(r); } });
    riders = riders.filter(r => squad.includes(r.p) && !r.p.out);
    if (!riders.length) { end(); return; }
    for (const r of riders) {
      if (r.place || phase === 'results') {   // over the line: roll to a stop
        r.sim.step({ gas: 0, brake: 1, lean: 0 });
        for (const q of r.sim.p) { q.px = q.x - (q.x - q.px) * 0.9; q.py = q.y - (q.y - q.py) * 0.97; }
        continue;
      }
      const cpu = r.p.isCpu || r.p.autoCpu;
      let inp = phase === 'results' ? { gas: 0, brake: 1, lean: 0 } : (cpu ? cpuInput(r) : humanInput(r));
      if (boss && boss.phase === 'intro') inp = { gas: 0, brake: 1, lean: 0, kidT: inp.kidT };   // engines revving while it stomps in
      if (inp.kidT) { r.kid = !r.kid; pop(`${r.p.label}: KID MODE ${r.kid ? 'ON' : 'OFF'}`, r.p.neonColor, 60, 0.7); }
      r.sim.kid = r.kid;
      r.sim.step(inp);
      for (const e of r.sim.events) {
        const at = r.sim.mid();
        if (e.k === 'crash') {
          spawnDebris(r, e.why);
          const lines = e.why === 'water' ? (kind === 'moon' ? ['LOST IN THE CREVASSE!', 'ICE-COLD DROP!'] : ['SPLASHDOWN!', 'RUST ALERT!', 'GLUG GLUG!']) : ['FACEPLANT!', 'ARM POPPED OFF!', 'SPARE PARTS EVERYWHERE!', 'HEAD OVER HEELS!'];
          pop(`${r.p.label}: ${lines[Math.floor(Math.random() * lines.length)]}`, '#ff5252', 80, 0.85);
          if (window.Game.Sound) window.Game.Sound.boom && window.Game.Sound.boom();
        }
        if (e.k === 'respawn' && boss) {   // drop back in somewhere fair: ahead of it while it chases you, behind it once it runs
          let x = r.sim.mid().x;
          if (boss.phase === 'flee' || boss.phase === 'cornered' || boss.phase === 'dying' || boss.phase === 'dead') x = Math.min(boss.x - 380, Math.max(x, boss.x - 900));
          else x = Math.max(x, boss.x + 560);
          for (const g of M.gaps) if (x > g.x1 - 160 && x < g.x2 + 40) x = g.x2 + 90;
          r.sim.place(x);
        }
        if (e.k === 'respawn') { r.debris = []; for (let k = 0; k < 14; k++) parts.push({ x: at.x + (Math.random() - 0.5) * 60, y: at.y - 40 + (Math.random() - 0.5) * 60, vx: 0, vy: -1, life: 30, max: 30, col: r.p.neonColor || '#80deea', sz: 3, g: 0 }); }
        if (e.k === 'flip') { pop(`${r.p.label}: ${e.n > 1 ? e.n + 'x ' : ''}${e.back ? 'BACKFLIP' : 'FRONTFLIP'}!`, '#ea80fc', 70, 0.85); teamScore += 100 * e.n; r.p.points = (r.p.points || 0) + 100 * e.n; if (window.Game.Sound) window.Game.Sound.powerup(); }
        if (e.k === 'land' && !cpu && e.f > 24) {   // how well you matched the landing slope
          const deg = Math.round(e.d * 180 / Math.PI);
          if (e.d < 0.14) { award(r, 50); pop(`${r.p.label}: PERFECT LANDING +50`, '#76ff03', 60, 0.75); }
          else if (e.d < 0.38) pop(`${r.p.label}: NICE LANDING`, '#ffd740', 50, 0.65);
          else pop(`${r.p.label}: SKETCHY! ${deg}° ${e.nose ? 'NOSE DOWN' : 'NOSE UP'}`, '#ff8a65', 50, 0.65);
        }
        if (e.k === 'cp' && !cpu) { if (window.Game.Sound) window.Game.Sound.melee && window.Game.Sound.melee(); }
        if (e.k === 'finish' && !r.place) {
          r.place = order.length + 1; r.time = T; order.push(r);
          pop(`${r.p.label} FINISHES ${ordinal(r.place)}!`, r.p.neonColor || '#ffd740', 100, 1);
          if (!firstFinishT) firstFinishT = T;
          if (window.Game.Sound) window.Game.Sound.powerup();
        }
      }
      { const up = wheelieUp(r.sim);   // 12 O'CLOCK: hold the front way up (over 75 degrees), riding the rear brake
        if (!cpu && up > 1.31 && !r.sim.crashed) { r.hi = (r.hi || 0) + 1; if (r.hi === 30) { award(r, 100); pop(`${r.p.label}: 12 O'CLOCK! +100`, '#ff5252', 70, 0.9); } }
        else r.hi = 0; }
      if (r.sim.crashed) updateDebris(r);
      if (M.secret && !r.sim.crashed) {
        if (!r.secret && [0, 1].some(i => r.sim.contact[i] && r.sim.onSurf[i] === 'secret' && r.sim.normals[i] && r.sim.normals[i][1] < -0.5)) {   // riding on top of it, not bonking it from below
          r.secret = true; award(r, 250);
          pop(`${r.p.label} FOUND THE SECRET ROUTE! +250`, '#76ff03', 110, 0.95);
          if (window.Game.Sound) window.Game.Sound.powerup();
        }
        const m = r.sim.mid();
        for (const g of M.gears) if (!g.got && Math.hypot(g.x - m.x, g.y - (m.y - 22)) < 46) {
          g.got = r; r.gears = (r.gears || 0) + 1; award(r, 50);
          for (let k = 0; k < 10; k++) parts.push({ x: g.x, y: g.y, vx: (Math.random() - 0.5) * 5, vy: -Math.random() * 4, life: 26, max: 26, col: '#ffd740', sz: 2.5, g: 0.15 });
          if (window.Game.Sound && window.Game.Sound.melee) window.Game.Sound.melee();
        }
      }
      // dust off the back wheel
      const [R] = r.sim.p;
      if (r.sim.contact[0] && r.sim.speed > 3 && Math.random() < 0.35) puff(R.x - 10, R.y + 16, r.sim.onSurf[0] === 'road' ? 'rgba(160,160,170,0.5)' : (r.sim.onSurf[0] === 'grave' ? 'rgba(150,110,200,0.5)' : 'rgba(170,110,70,0.55)'), 1, 1, 0.8, 30, 5);
    }
    if (kind === 'moon') updateBoss();
    // nobody gets left off-screen: a rider far behind the leader is pulled up to a checkpoint near them
    if (phase === 'ride' && !(boss && (boss.phase === 'intro' || boss.phase === 'run'))) {
      const lead = riders.reduce((a, r) => r.sim.mid().x > a.sim.mid().x ? r : a, riders[0]);
      const lx = lead.sim.mid().x;
      riders.forEach(r => {
        if (r === lead || r.place || r.sim.crashed) return;
        if (lx - r.sim.mid().x > W / SC * 0.95) {
          let idx = 0; M.checkpoints.forEach((c, i) => { if (c.x < lx - 260) idx = i + 1; });
          if (boss && M.checkpoints[idx - 1] && M.checkpoints[idx - 1].x > boss.x - 300) idx = 0;
          if (idx > r.sim.cpIdx) { toCp(r.sim, idx); r.catchups++; pop(`${r.p.label}: CATCH UP!`, r.p.neonColor || '#80deea', 50, 0.7); }
        }
      });
    }
    // end of the race: everyone home, or 10 s after the winner
    if ((kind === 'coastal' || kind === 'trial') && phase === 'ride' && riders.length && (riders.every(r => r.place) || (firstFinishT && T - firstFinishT > 360))) finishRace();
    if (phase === 'results') {
      resultsT++;
      if (kind === 'moon') { if (resultsT > 330) { end(); return; } }
      else {
        const c = resultsChoice();
        if (c === 'retry') { retryRace(); return; }
        if (c === 'go' || resultsT > AUTO_GO) { end(); return; }
      }
    }
    if (riders.some(r => r.sim.inWind) && Math.random() < 0.6) parts.push({ x: cam.x + W / SC + 20, y: cam.y + Math.random() * H / SC, vx: -9 - Math.random() * 6, vy: 0.3, life: 80, max: 80, col: 'rgba(255,255,255,0.35)', sz: 0, streak: 1, g: 0 });
    for (const q of parts) { q.x += q.vx; q.y += q.vy; q.vy += q.g; q.life--; }
    parts = parts.filter(q => q.life > 0); if (parts.length > 500) parts.splice(0, parts.length - 500);
    popups.forEach(q => q.life--); popups = popups.filter(q => q.life > 0);
  }

  // ---------------- draw ----------------
  function draw(t) {
    // camera: keep the leader ahead and as many riders in view as fit
    const ms = riders.map(r => r.sim.mid()), lead = ms.reduce((a, m) => m.x > a.x ? m : a, ms[0] || { x: M.start, y: 0 });
    const back = ms.reduce((a, m) => Math.min(a, m.x), lead.x), span = W / SC;
    let tx = lead.x - span * 0.62;
    if (back < tx + span * 0.08) tx = Math.max(back - span * 0.08, lead.x - span * 0.85);   // pull back to fit stragglers, but never lose the leader
    if (boss && boss.phase !== 'dead') {
      if (boss.phase === 'flee' || boss.phase === 'cornered' || boss.phase === 'dying') tx = Math.min(lead.x - span * 0.25, Math.max(lead.x - span * 0.8, boss.x + 220 - span));   // keep it ahead in frame
      else if (boss.phase !== 'leap') tx = Math.max(Math.min(tx, boss.x - 60), lead.x - span * 0.86);   // let it loom in from the left
    }
    let ty = lead.y - H / SC * 0.6;
    const high = ms.filter(m => m.x > cam.x - 50 && m.x < cam.x + span + 50).reduce((a, m) => Math.min(a, m.y), Infinity);
    if (isFinite(high)) ty = Math.min(ty, high - 150);   // keep a rider up on a ledge in the shot
    if (boss && boss.phase === 'leap') ty = Math.min(ty, boss.y - boss.z - 330);
    cam.x += (tx - cam.x) * 0.1; cam.y += (ty - cam.y) * 0.08;
    ctx.save();
    ctx.fillStyle = '#0b0614'; ctx.fillRect(0, 0, W, H);
    if (kind === 'moon' || kind === 'trial') { drawMoonSky(t); drawMoonFar(t); drawMoonMid(t); } else { drawSky(t); drawFar(t); drawMid(t); }
    ctx.save(); ctx.scale(SC, SC); ctx.translate(-cam.x, -cam.y);
    if (kind === 'moon') { drawMoonTerrain(t); drawMoonLandmarks(t); drawBossWreck(); drawColossus(t); }
    else if (kind === 'trial') { drawMoonTerrain(t); drawTrialGates(t); }
    else {
      for (const g of M.gaps) if (g.x2 > cam.x - 300 && g.x1 < cam.x + W / SC + 300) drawWaterfall(g, t);
      drawTerrain(t); drawLandmarks(t);
    }
    for (const q of parts) { if (q.streak) { ctx.strokeStyle = q.col; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(q.x, q.y); ctx.lineTo(q.x + 30, q.y); ctx.stroke(); continue; } ctx.globalAlpha = Math.max(0, q.life / q.max); ctx.fillStyle = q.col; ctx.beginPath(); ctx.arc(q.x, q.y, q.sz * (1.6 - q.life / q.max * 0.6), 0, 7); ctx.fill(); }
    ctx.globalAlpha = 1;
    // back lanes first; the leader's bike on top
    riders.slice().sort((a, b) => a.lane - b.lane).forEach(r => { drawBike(r, t, r.lane); if (r.sim.crashed) drawDebris(r, t); });
    ctx.restore();
    drawHUD(t);
    if (phase === 'results') drawResults();
    ctx.restore();
  }

  function drawHUD(t) {
    ctx.textAlign = 'left';
    // one chip per rider: place, name, faults
    const live = riders.slice().sort(boss ? (a, b) => (b.hits || 0) - (a.hits || 0) || b.sim.mid().x - a.sim.mid().x : (a, b) => (a.place || 99) - (b.place || 99) || b.sim.mid().x - a.sim.mid().x);
    live.forEach((r, i) => {
      const x = 10 + i * 152, y = 8, c = r.p.neonColor || '#00e5ff';
      ctx.fillStyle = 'rgba(10,6,20,0.78)'; ctx.fillRect(x, y, 146, 36); ctx.strokeStyle = c; ctx.lineWidth = 2; ctx.strokeRect(x, y, 146, 36);
      ctx.fillStyle = c; ctx.font = 'bold 16px monospace'; ctx.fillText(ordinal(i + 1), x + 6, y + 23);
      ctx.font = 'bold 11px monospace'; ctx.fillStyle = '#fff'; ctx.fillText(r.p.label + (r.p.isCpu || r.p.autoCpu ? ' CPU' : '') + (r.kid ? ' ★' : ''), x + 50, y + 15);
      ctx.fillStyle = r.sim.faults ? '#ff8a80' : '#80deea'; ctx.font = 'bold 10px monospace';
      ctx.fillText(boss ? `HITS ${r.hits || 0} · ✗${r.sim.faults}` : r.dnf ? 'DNF' : r.place ? `DONE ${(r.time / 60).toFixed(1)}s` : `FAULTS ${r.sim.faults}`, x + 50, y + 29);
    });
    // timer
    ctx.fillStyle = 'rgba(10,6,20,0.78)'; ctx.fillRect(W - 116, 8, 106, 36); ctx.strokeStyle = '#ff9100'; ctx.lineWidth = 2; ctx.strokeRect(W - 116, 8, 106, 36);
    ctx.fillStyle = '#ffd740'; ctx.font = 'bold 18px monospace'; ctx.textAlign = 'center'; ctx.fillText(`${Math.floor(T / 3600)}:${((T / 60) % 60).toFixed(1).padStart(4, '0')}`, W - 63, 32);
    // progress bar with a dot per rider
    const bx = 120, bw = W - 240, by = 56, span = (isFinite(M.finish) ? M.finish : M.wall) - M.start;
    ctx.fillStyle = 'rgba(10,6,20,0.7)'; ctx.fillRect(bx - 8, by - 6, bw + 16, 18);
    ctx.fillStyle = '#2a2140'; ctx.fillRect(bx, by + 1, bw, 4);
    M.checkpoints.forEach(c => { ctx.fillStyle = '#5a4a7a'; ctx.fillRect(bx + bw * (c.x - M.start) / span - 1, by - 3, 2, 12); });
    M.gaps.forEach(g => { ctx.fillStyle = '#40c4ff'; ctx.fillRect(bx + bw * (g.x1 - M.start) / span, by + 6, 6, 3); });
    ctx.fillStyle = '#ffd740'; ctx.fillRect(bx + bw - 2, by - 4, 4, 14);
    riders.forEach(r => { const k = Math.max(0, Math.min(1, (r.sim.mid().x - M.start) / span)); ctx.fillStyle = r.p.neonColor || '#fff'; ctx.beginPath(); ctx.arc(bx + bw * k, by + 3, 5, 0, 7); ctx.fill(); ctx.strokeStyle = '#05030d'; ctx.lineWidth = 1.5; ctx.stroke(); });
    if (boss) {
      const bw = 360, bx = W / 2 - bw / 2, by = 76, k = Math.max(0, boss.hp / boss.maxHp);
      ctx.fillStyle = 'rgba(10,6,20,0.82)'; ctx.fillRect(bx - 6, by - 16, bw + 12, 34);
      ctx.fillStyle = '#3a0a14'; ctx.fillRect(bx, by, bw, 10); ctx.fillStyle = boss.flash ? '#fff' : '#ff1744'; ctx.fillRect(bx, by, bw * k, 10);
      ctx.fillStyle = '#ffd740'; ctx.font = 'bold 11px monospace'; ctx.textAlign = 'center';
      const tag = { intro: 'INCOMING!', run: 'OUTRUN IT TO THE CANYON!', leap: 'IT\'S FLYING!', flee: 'CHASE IT! HIT ITS THRUSTERS OR HEAD', cornered: 'CORNERED! FINISH IT!', dying: 'GOING DOWN!', dead: 'DESTROYED!' }[boss.phase] || '';
      ctx.fillText(`${BOSS_NAME}  —  ${tag}`, W / 2, by - 4);
      // it's somewhere behind you: show how close
      const sx = (boss.x - cam.x) * SC;
      if ((boss.phase === 'run' || boss.phase === 'intro') && sx < -10) {
        const d = Math.round((riders.reduce((a, r) => Math.min(a, r.sim.mid().x), Infinity) - boss.x) / 10);
        ctx.fillStyle = `rgba(255,23,68,${0.6 + 0.4 * Math.sin(t * 0.3)})`; ctx.font = 'bold 16px monospace'; ctx.textAlign = 'left';
        ctx.fillText(`◀ COLOSSUS ${Math.max(0, d)}m`, 12, H / 2);
      }
    }
    // controls reminder for the first few seconds
    if (T < 420 && phase === 'ride') {
      ctx.globalAlpha = Math.min(1, (420 - T) / 60);
      ctx.fillStyle = 'rgba(10,6,20,0.78)'; ctx.fillRect(W / 2 - 300, H - 40, 600, 28);
      ctx.fillStyle = '#d8dbe6'; ctx.font = 'bold 12px monospace'; ctx.textAlign = 'center';
      ctx.fillText('ZR GAS · ZL BRAKE · STICK = LEAN (FWD KEEPS THE FRONT DOWN) · Y CHECKPOINT · RB KID MODE', W / 2, H - 21);
      ctx.globalAlpha = 1;
    }
    if (riders.some(r => r.sim.inWind) && windStrength(t) > 0.55 && phase === 'ride') { ctx.fillStyle = `rgba(255,255,255,${0.6 + 0.4 * Math.sin(t * 0.3)})`; ctx.font = 'bold 15px monospace'; ctx.textAlign = 'center'; ctx.fillText('⟵ GUST! LEAN INTO IT', W / 2, 96); }
    popups.forEach((q, i) => {
      const k = q.life / q.max; ctx.globalAlpha = Math.min(1, k * 2.5);
      ctx.font = `bold ${Math.round(22 * q.size)}px monospace`; ctx.textAlign = 'center';
      const y = 130 + i * 30 - (1 - k) * 14;
      ctx.fillStyle = '#000'; ctx.fillText(q.text, W / 2 + 2, y + 2); ctx.fillStyle = q.col; ctx.fillText(q.text, W / 2, y);
    });
    ctx.globalAlpha = 1;
  }

  function drawResults() {
    const k = Math.min(1, resultsT / 20), w = 560, h = 70 + order.length * (kind === 'trial' ? 48 : 40) + (kind === 'moon' ? 0 : kind === 'trial' ? 70 : 44), x = W / 2 - w / 2, y = 120;
    ctx.globalAlpha = k;
    ctx.fillStyle = 'rgba(8,4,18,0.92)'; ctx.fillRect(x, y, w, h); ctx.strokeStyle = '#ffd740'; ctx.lineWidth = 3; ctx.strokeRect(x, y, w, h);
    ctx.textAlign = 'center'; ctx.font = 'italic 900 28px sans-serif'; ctx.lineWidth = 6; ctx.strokeStyle = '#14141c';
    const title = kind === 'moon' ? 'COLOSSUS OVERLORD DESTROYED!' : kind === 'trial' ? 'MOON TRIALS RESULTS' : 'COASTAL TRAIL RESULTS';
    ctx.strokeText(title, W / 2, y + 40); ctx.fillStyle = '#ffd740'; ctx.fillText(title, W / 2, y + 40);
    order.forEach((r, i) => {
      const yy = y + 80 + i * (kind === 'trial' ? 48 : 40), c = r.p.neonColor || '#fff';
      ctx.textAlign = 'left'; ctx.font = 'bold 20px monospace'; ctx.fillStyle = i === 0 ? '#ffd740' : c; ctx.fillText(ordinal(i + 1), x + 24, yy);
      ctx.fillStyle = '#fff'; ctx.font = 'bold 16px monospace'; ctx.fillText(r.p.label, x + 90, yy);
      ctx.fillStyle = '#9fb0c8'; ctx.font = 'bold 13px monospace';
      if (kind === 'moon') ctx.fillText(`${r.hits || 0} HIT${r.hits === 1 ? '' : 'S'}${r.stomps ? ` (${r.stomps} STOMP${r.stomps === 1 ? '' : 'S'})` : ''}${i === 0 && r.hits ? '  MVP!' : ''}`, x + 150, yy);
      else ctx.fillText(r.dnf ? 'STILL RIDING' : `${(r.time / 60).toFixed(2)}s`, x + 210, yy);
      ctx.fillText(`${r.sim.faults} FAULT${r.sim.faults === 1 ? '' : 'S'}${kind === 'moon' ? '' : ` · ${r.sim.flips} FLIP${r.sim.flips === 1 ? '' : 'S'}`}`, x + (kind === 'moon' ? 380 : 300), yy);
      if (kind === 'trial') { const md = medal(r); if (md) { ctx.fillStyle = md[1]; ctx.font = 'bold 15px monospace'; ctx.fillText(`★ ${md[0]}`, x + 300, yy + 16); ctx.font = 'bold 13px monospace'; } }
      if (r.secret) { ctx.fillStyle = '#76ff03'; ctx.fillText(`SECRET! ⚙${r.gears || 0}`, x + 300, yy + 15); }
      ctx.textAlign = 'right'; ctx.fillStyle = '#76ff03'; ctx.fillText(`+${r.bonus}`, x + w - 20, yy);
    });
    if (kind !== 'moon') {
      const yy = y + h - 18, blink = resultsT > 40 && Math.floor(resultsT / 25) % 2 === 0;
      ctx.textAlign = 'center'; ctx.font = 'bold 15px monospace';
      ctx.fillStyle = blink ? '#ffffff' : '#ffd740';
      ctx.fillText(kind === 'trial' ? 'A / KICK = BACK TO HANGAR     ·     Y / JUMP = RETRY' : 'A / KICK = CONTINUE     ·     Y / JUMP = RETRY RACE', W / 2, yy);
      if (kind === 'trial' && trialBest) { ctx.fillStyle = r_newBest ? '#76ff03' : '#b388ff'; ctx.font = 'bold 13px monospace'; ctx.fillText(`${r_newBest ? 'NEW BEST! ' : 'BEST: '}${(trialBest / 60).toFixed(2)}s`, W / 2, y + h - 44); }
      ctx.fillStyle = '#6f7a8a'; ctx.font = 'bold 11px monospace';
      ctx.fillText(`continuing in ${Math.max(0, Math.ceil((AUTO_GO - resultsT) / 60))}s`, W / 2, yy + 14);
    }
    ctx.globalAlpha = 1;
  }

  // called by the game loop instead of the normal fight while the ride is on
  function frame(time) {
    if (window.Game.mode !== 'arena') { active = false; return; }
    if (!isPaused) update();
    if (active) draw(T);
  }

  // which shader sky to draw behind the trail (sky.js), or none outside the trail
  window.SKYFX_THEME = () => active ? (kind === 'moon' || kind === 'trial' ? 'moon' : 'synth') : null;
  return { startChase, startTrial, isChaseLevel, get boss() { return boss; }, _test: { track, TRACKS, WORLDS, createSim, cpuInput, world, useTrack: k => useTrack(k) }, isTrip, start, frame, get active() { return active; }, get riders() { return riders; }, finishNow: () => { riders.forEach(r => { if (!r.place) { r.place = order.length + 1; r.time = T; order.push(r); } }); finishRace(); } };
})();

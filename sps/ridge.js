// =========================================================
// RIDGE.JS - WHITEOUT RIDGE (stage 8) + OIL SLICKS + SKIDS
// * WHITEOUT RIDGE: a snowy mountaintop in a blizzard. Patches of sheer ice
//   (slide and keep your momentum), and blizzard GUSTS that shove everyone
//   sideways (warning first). Far off through the snow: a castle on a cliff,
//   with a giant brain glowing in a tube on its tallest tower...
// * OIL SLICKS on the Scrapyard, the Highway and the Factory: step on one and
//   you slide. Hit one with fire (flamethrower, TNT) and it BURNS for a while.
// * SKIDS: sliding on ice or oil with no grip (stick let go, or pushing the
//   other way) shows the skid pose + spray.
// Load AFTER levels.js, flight.js and pits.js.
// =========================================================
window.Game = window.Game || {};

window.Game.Ridge = (function () {
  const L = window.Game.Levels, S = window.Game.Scenery;
  const HZ = S.HORIZON;
  const STAGE = 8;
  const OIL_STAGES = [1, 3, 6];
  let stage = -1;
  let patches = [], slicks = [], flakes = [];
  let gust = { phase: 'calm', t: 400, dir: 1 };
  let bolt = 0, boltT = 300;
  const prev = new Map();

  const inEll = (f, e, pad = 0) => { const dx = (f.x - e.x) / (e.rx + pad), dy = (f.y - e.y) / (e.ry + pad * 0.4); return dx * dx + dy * dy < 1; };
  const grounded = f => (f.z || 0) < 3 && !f.ridingTarget && !(f.knockdownTimer > 0) && !squad.some(q => q.carrying === f);
  const fighters = () => squad.concat(enemies).filter(f => f && f.hp > 0 && !f.downed && !f.isDrone);
  const onIce = f => stage === STAGE && patches.some(p => inEll(f, p));
  const calm = () => (window.Game.Flight && (window.Game.Flight.preparing || window.Game.Flight.active)) || window.Game.mode !== 'arena';

  // ---------------- setup ----------------
  function setup(stageIdx, width) {
    stage = stageIdx; patches = []; slicks = []; prev.clear();
    gust = { phase: 'calm', t: 420, dir: 1 }; bolt = 0; boltT = 240;
    const W = width || 0;
    if (W < 1500) return;                       // Stadium Battle arenas / flights: no slicks or patches
    let seed = 4242 + (typeof wave === 'number' ? wave : 1) * 61;
    const r = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    const zones = Math.round(W / 960);
    if (stage === STAGE) {
      for (let z = 0; z < zones; z++) for (let k = 0; k < 2; k++) {
        const x = z * 960 + 300 + k * 330 + r() * 160;
        if (x > W - 200) continue;
        patches.push({ x, y: 300 + r() * 160, rx: 120 + r() * 80, ry: 34 + r() * 16, seed: Math.floor(r() * 999) });
      }
      if (flakes.length === 0) for (let i = 0; i < 160; i++) flakes.push({ x: Math.random() * 960, y: Math.random() * 520, s: 1 + Math.random() * 2.6, v: 0.6 + Math.random() * 1.4, ph: Math.random() * 6 });
    }
    if (OIL_STAGES.includes(stage)) {
      for (let z = 0; z < zones; z++) {
        const x = z * 960 + 380 + r() * 420;
        if (x > W - 200 || (z === 0 && x < 520)) continue;
        slicks.push({ x, y: 300 + r() * 170, rx: 62 + r() * 30, ry: 20 + r() * 8, fire: 0, seed: Math.floor(r() * 999) });
      }
    }
  }
  // drop anything that ended up over a pit or floor trap (those are laid out after us)
  function tidy() {
    const bad = e => pitGaps.some(g => e.x + e.rx > g.x - 30 && e.x - e.rx < g.x + g.w + 30) || floorTraps.some(t => Math.abs(t.x - e.x) < e.rx + 40 && Math.abs(t.y - e.y) < 50) || (L.dangerAtBase && L.dangerAtBase(e.x, e.y));
    // try shuffling it along the floor before giving up on it
    const place = e => { if (!bad(e)) return true; const x0 = e.x; for (const d of [260, -260, 420, -420]) { e.x = x0 + d; if (e.x > 400 && e.x < levelWidth - 200 && !bad(e)) return true; } return false; };
    patches = patches.filter(place); slicks = slicks.filter(place);
  }
  let tidied = false;

  // ---------------- per frame ----------------
  function before() {
    prev.clear();
    if (stage !== STAGE && stage !== 5 && !slicks.length) return;
    fighters().forEach(f => prev.set(f, { x: f.x, y: f.y }));
  }

  function after(time) {
    if (!tidied) { tidy(); tidied = true; }
    const quiet = calm();
    fighters().forEach(f => {
      const p = prev.get(f); if (!p) return;
      const dx = f.x - p.x, dy = f.y - p.y;
      const g = grounded(f);
      // which surface is it on?
      let grip = 1, oil = false;
      if (g && slicks.some(s => !s.fire && inEll(f, s))) { grip = 0.045; oil = true; }
      else if (g && stage === STAGE && patches.some(pt => inEll(f, pt)) && f.legId !== 'iceSkates' && f.legId !== 'rollerSkates') grip = 0.08;
      if (grip < 1 && Math.abs(dx) < 30) {
        f._ivx = (f._ivx ?? dx) + (dx - (f._ivx ?? dx)) * grip;
        f._ivy = (f._ivy ?? dy) + (dy - (f._ivy ?? dy)) * grip;
        f.x = p.x + f._ivx; f.y = Math.max(245, Math.min(495, p.y + f._ivy));
        if (oil && !f._oilMsg && f.isSquad && Math.hypot(f._ivx, f._ivy) > 2) { f._oilMsg = 1; addPopup(f.x, f.y - 110, 'OIL SLICK!', '#b388ff'); }
      } else if (stage !== 5) { f._ivx = dx; f._ivy = dy; }
      // skid: really sliding, but not steering with it
      const sx = stage === 5 && grip === 1 ? (f._ivx || 0) : (grip < 1 ? f._ivx : 0), sy = stage === 5 && grip === 1 ? (f._ivy || 0) : (grip < 1 ? f._ivy : 0);
      const slide = Math.hypot(sx, sy), want = Math.hypot(f.vx || 0, f.vy || 0);
      const slippery = grip < 1 || (stage === 5 && g && f.legId !== 'iceSkates' && f.legId !== 'rollerSkates');
      if (slippery && g && slide > 1.5 && (want < 0.5 || (f.vx || 0) * sx < 0)) {
        f._skidT = 6;
        if (Math.random() < 0.45) addSparks(f.x - Math.sign(sx || 1) * 10, f.y - 2, oil ? '#4a3a5c' : '#e1f5fe', 1);
      } else if (f._skidT > 0) f._skidT--;
    });

    // ---- oil fires ----
    slicks.forEach(s => {
      if (quiet) { s.fire = 0; return; }
      if (s.fire > 0) {
        s.fire--;
        if (s.fire % 16 === 0) fighters().forEach(f => { if ((f.z || 0) < 20 && inEll(f, s, 6) && !(f.invulnTimer > 0)) damageFighter(f, 5, (Math.sign(f.x - s.x) || 1) * 8, '#ff6d00', null); });
        if (s.fire === 0) s.gone = true;     // burned away
        return;
      }
      const lit = projectiles.some(pr => (pr.kind === 'flame' || pr.kind === 'thrownBarrel' || pr.kind === 'fireball') && Math.abs(pr.x - s.x) < s.rx + 10 && Math.abs((pr.y + 55) - s.y) < s.ry + 30);
      if (lit) { s.fire = 300; addPopup(s.x, s.y - 70, 'OIL FIRE!', '#ff6d00'); window.Game.Sound.boom && window.Game.Sound.boom(); addSparks(s.x, s.y - 10, '#ff9100', 30); }
    });
    slicks = slicks.filter(s => !s.gone);

    if (stage !== STAGE) return;
    // ---- blizzard gusts ----
    if (quiet) { gust.phase = 'calm'; gust.t = Math.max(gust.t, 300); return; }
    if (--gust.t <= 0) {
      if (gust.phase === 'calm') { gust.phase = 'warn'; gust.t = 110; gust.dir = Math.random() < 0.5 ? -1 : 1; window.Game.Sound.missileWarn && window.Game.Sound.missileWarn(); }
      else if (gust.phase === 'warn') { gust.phase = 'blow'; gust.t = 190; }
      else { gust.phase = 'calm'; gust.t = 560 + Math.random() * 260; }
    }
    if (gust.phase === 'blow') {
      const ramp = Math.min(1, (190 - gust.t) / 30) * Math.min(1, gust.t / 30);
      fighters().forEach(f => {
        if (f.isBoss || f.ridingTarget) return;
        const push = (f.z || 0) > 3 ? 1.9 : (onIce(f) ? 2.4 : 1.05);
        f.x = Math.max(cameraX + 35, Math.min(zoneLockX - 35, f.x + gust.dir * push * ramp));
      });
    }
    // lightning over the castle
    if (--boltT <= 0) { bolt = 14; boltT = 360 + Math.random() * 300; }
    if (bolt > 0) bolt--;
  }

  // ---------------- the castle on the cliff (also used by the flight routes) ----------------
  // x = centre, base = where the cliff meets the ground, s = scale, vis = 0..1 (blizzard haze)
  function drawCastle(x, base, s, time, vis = 1) {
    const flash = bolt > 0 ? bolt / 14 : 0;
    ctx.save(); ctx.translate(x, base); ctx.scale(s, s);
    ctx.globalAlpha = Math.min(1, 0.55 + vis * 0.45);
    // the cliff
    ctx.fillStyle = flash ? '#4b5566' : '#1e2430';
    ctx.beginPath(); ctx.moveTo(-230, 0); ctx.lineTo(-170, -120); ctx.lineTo(-150, -150); ctx.lineTo(-110, -230); ctx.lineTo(-60, -250); ctx.lineTo(70, -255); ctx.lineTo(110, -225); ctx.lineTo(140, -160); ctx.lineTo(190, -90); ctx.lineTo(240, 0); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(235,242,250,0.8)';   // snow on the ledges
    ctx.beginPath(); ctx.moveTo(-110, -230); ctx.lineTo(-60, -250); ctx.lineTo(70, -255); ctx.lineTo(110, -225); ctx.lineTo(60, -240); ctx.lineTo(-50, -238); ctx.closePath(); ctx.fill();
    ctx.fillRect(-168, -122, 30, 4); ctx.fillRect(150, -120, 26, 4);
    // the castle
    const stone = flash ? '#5d6878' : '#252b38';
    ctx.fillStyle = stone;
    ctx.fillRect(-80, -330, 160, 80);                                  // keep
    [-95, 75].forEach(tx => { ctx.fillRect(tx, -370, 20, 120); ctx.beginPath(); ctx.moveTo(tx - 4, -370); ctx.lineTo(tx + 10, -400); ctx.lineTo(tx + 24, -370); ctx.fill(); });
    for (let k = 0; k < 8; k++) ctx.fillRect(-80 + k * 21, -340, 12, 10);   // battlements
    ctx.fillRect(-18, -440, 36, 110);                                  // the tall central tower
    for (let k = 0; k < 3; k++) ctx.fillRect(-18 + k * 14, -450, 8, 10);
    // lit windows
    ctx.fillStyle = Math.sin(time * 0.003) > -0.6 ? '#ff4fd8' : '#7a2a6a';
    [[-60, -305], [-30, -305], [22, -305], [52, -305], [-6, -400], [-6, -370]].forEach(([wx, wy]) => ctx.fillRect(wx, wy, 8, 12));
    // THE BRAIN, in its tube on top
    const pulse = 0.75 + Math.sin(time * 0.004) * 0.25 + (zoneIndex === window.Game.ZONES - 1 && stage === STAGE ? Math.sin(time * 0.02) * 0.2 : 0);
    const glow = ctx.createRadialGradient(0, -490, 4, 0, -490, 90);
    glow.addColorStop(0, `rgba(255,79,216,${0.55 * pulse})`); glow.addColorStop(0.5, `rgba(118,255,3,${0.15 * pulse})`); glow.addColorStop(1, 'rgba(255,79,216,0)');
    ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(0, -490, 90, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(190,240,255,0.25)'; ctx.strokeStyle = 'rgba(200,250,255,0.85)'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(-24, -452); ctx.lineTo(-24, -515); ctx.quadraticCurveTo(-24, -536, 0, -536); ctx.quadraticCurveTo(24, -536, 24, -515); ctx.lineTo(24, -452); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#ff80d6'; ctx.beginPath(); ctx.ellipse(-7, -490, 13, 17, -0.2, 0, Math.PI * 2); ctx.ellipse(7, -490, 13, 17, 0.2, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#c2185b'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(0, -506); ctx.lineTo(0, -474); ctx.moveTo(-14, -496); ctx.quadraticCurveTo(-6, -490, -14, -482); ctx.moveTo(14, -496); ctx.quadraticCurveTo(6, -490, 14, -482); ctx.stroke();
    ctx.fillStyle = '#76ff03'; for (let k = 0; k < 3; k++) { const by = -460 - ((time * 0.04 + k * 25) % 70); ctx.beginPath(); ctx.arc(-10 + k * 10, by, 2.5, 0, Math.PI * 2); ctx.fill(); }
    ctx.fillStyle = '#37474f'; ctx.fillRect(-28, -456, 56, 8);
    ctx.restore();
    // lightning bolt onto the tower
    if (bolt > 6) {
      ctx.save(); ctx.strokeStyle = '#f3e5f5'; ctx.lineWidth = 3 * s; ctx.globalCompositeOperation = 'lighter';
      let bx = x + 40 * s, by = 0; ctx.beginPath(); ctx.moveTo(bx, by);
      const ty = base - 536 * s;
      while (by < ty) { by += 22; bx += (Math.random() - 0.5) * 26; ctx.lineTo(bx, Math.min(by, ty)); }
      ctx.stroke(); ctx.restore();
    }
  }

  // ---------------- stage 8 art ----------------
  function ridgeBg(t) {
    const flash = bolt > 0 ? bolt / 14 : 0;
    const sky = ctx.createLinearGradient(0, 0, 0, HZ);
    sky.addColorStop(0, flash ? '#4a5568' : '#151b26'); sky.addColorStop(1, flash ? '#c5d3e3' : '#6b7d92');
    ctx.fillStyle = sky; ctx.fillRect(0, 0, canvas.width, HZ);
    // jagged near peaks
    for (let layer = 0; layer < 2; layer++) {
      if (layer === 1) {
        // the castle on its cliff, far away across the valley (barely moves as you walk), rising out of the far range
        drawCastle(470 - cameraX * 0.02, HZ + 4, 0.305, t, 0.7);
        ctx.fillStyle = 'rgba(200,214,230,0.16)'; ctx.fillRect(0, 0, canvas.width, HZ);   // blizzard haze
      }
      const f = 0.12 + layer * 0.18, base = HZ - (layer ? 0 : 20), r = S.seeded(880 + layer);
      for (let rep = -1; rep < 2; rep++) {
        const ox = S.wrap(0, f, 1100, 0) + rep * 1100;
        ctx.fillStyle = layer ? '#46566b' : '#2c3747';
        ctx.beginPath(); ctx.moveTo(ox, base);
        const peaks = [];
        for (let i = 0; i <= 8; i++) { const px = ox + i * 137.5, ph = 30 + r() * (layer ? 60 : 50) + (i % 3 === 1 && !layer ? 30 : 0); peaks.push([px, base - ph]); ctx.lineTo(px - 50, base - ph * 0.45); ctx.lineTo(px, base - ph); }
        ctx.lineTo(ox + 1100, base); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#eef4fa';
        peaks.forEach(([x, y]) => { ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - 16, y + 20); ctx.lineTo(x + 14, y + 17); ctx.closePath(); ctx.fill(); });
      }
    }
    // snow-loaded pines + an old watchtower
    for (let k = 0; k < 9; k++) {
      const tx = S.wrap(k * 150 + 40, 0.5, 1350, 120), th = 46 + (k * 17) % 34;
      ctx.fillStyle = '#1f3a33'; ctx.beginPath(); ctx.moveTo(tx - 16, HZ); ctx.lineTo(tx, HZ - th); ctx.lineTo(tx + 16, HZ); ctx.fill();
      ctx.fillStyle = '#f4f8fc'; ctx.beginPath(); ctx.moveTo(tx - 9, HZ - th * 0.5); ctx.lineTo(tx, HZ - th); ctx.lineTo(tx + 8, HZ - th * 0.5); ctx.lineTo(tx, HZ - th * 0.6); ctx.fill();
    }
    const wx = S.wrap(520, 0.5, 1500, 200);
    ctx.fillStyle = '#3a3f4b'; ctx.fillRect(wx, HZ - 92, 34, 92); ctx.fillStyle = '#eef4fa'; ctx.fillRect(wx - 4, HZ - 96, 42, 6);
    ctx.fillStyle = Math.sin(t * 0.005) > 0 ? '#ffd740' : '#5d4037'; ctx.fillRect(wx + 12, HZ - 74, 10, 12);
    // packed snow floor
    const fl = ctx.createLinearGradient(0, HZ, 0, 520);
    fl.addColorStop(0, '#f2f6fa'); fl.addColorStop(1, '#a3b5c9');
    ctx.fillStyle = fl; ctx.fillRect(0, HZ, canvas.width, 300);
    ctx.fillStyle = '#ffffff'; ctx.fillRect(0, HZ, canvas.width, 6);
    drawFloorGrid('rgba(90, 110, 140, 0.12)');
    // wind-blown drifts
    ctx.fillStyle = 'rgba(255,255,255,0.6)';
    for (let k = 0; k < 7; k++) { const dx = ((k * 230 - cameraX) % 1610 + 1610) % 1610 - 150, dy = 290 + (k * 47) % 200; ctx.beginPath(); ctx.ellipse(dx, dy, 70, 8, -0.05, 0, Math.PI * 2); ctx.fill(); }
    if (flash) { ctx.fillStyle = `rgba(230,235,255,${flash * 0.25})`; ctx.fillRect(0, 0, canvas.width, 520); }
  }
  function ridgeFg(t) {
    const blowing = gust.phase === 'blow' ? 1 : gust.phase === 'warn' ? 0.35 : 0;
    const wind = 0.5 + blowing * 7 * gust.dir;
    flakes.forEach(f => {
      f.y += f.v * (1 + blowing * 0.4); f.x += Math.sin(t * 0.001 + f.ph) * 0.5 + wind;
      if (f.y > 520) { f.y = -5; f.x = Math.random() * 960; }
      const sx = (((f.x - cameraX * 0.35) % 960) + 960) % 960;
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      if (blowing > 0.5) ctx.fillRect(sx, f.y, f.s * 5, f.s * 0.8); else ctx.fillRect(sx, f.y, f.s, f.s);
    });
    if (blowing > 0.5) { ctx.fillStyle = 'rgba(230,238,248,0.14)'; ctx.fillRect(0, 0, canvas.width, 520); }
    if (gust.phase === 'warn' && Math.floor(t / 160) % 2 === 0) {
      ctx.save(); ctx.textAlign = 'center'; ctx.font = 'italic 900 26px sans-serif'; ctx.lineWidth = 6; ctx.strokeStyle = '#14141c';
      const txt = gust.dir > 0 ? '❄ BLIZZARD GUST ❄  >>>' : '<<<  ❄ BLIZZARD GUST ❄';
      ctx.strokeText(txt, canvas.width / 2, 210); ctx.fillStyle = '#b3e5fc'; ctx.fillText(txt, canvas.width / 2, 210); ctx.restore();
    }
  }

  // ice patches + oil slicks on the floor
  function drawFloor(t) {
    patches.forEach(p => {
      const sx = p.x - cameraX; if (sx < -p.rx - 40 || sx > canvas.width + p.rx + 40) return;
      ctx.save();
      const g = ctx.createLinearGradient(sx - p.rx, p.y - p.ry, sx + p.rx, p.y + p.ry);
      g.addColorStop(0, '#d6f2ff'); g.addColorStop(0.5, '#7fcbf0'); g.addColorStop(1, '#4fa3d1');
      ctx.fillStyle = g; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(sx, p.y, p.rx, p.ry, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.55)';
      ctx.beginPath(); ctx.moveTo(sx - p.rx * 0.5, p.y - p.ry * 0.5); ctx.lineTo(sx - p.rx * 0.2, p.y - p.ry * 0.6); ctx.lineTo(sx - p.rx * 0.45, p.y + p.ry * 0.5); ctx.lineTo(sx - p.rx * 0.65, p.y + p.ry * 0.4); ctx.fill();
      ctx.fillRect(sx + p.rx * 0.15, p.y - p.ry * 0.3, p.rx * 0.3, 2);
      ctx.strokeStyle = 'rgba(30,80,120,0.35)'; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.moveTo(sx + p.rx * 0.3, p.y - 6); ctx.lineTo(sx + p.rx * 0.45, p.y + 4); ctx.lineTo(sx + p.rx * 0.38, p.y + 14); ctx.stroke();
      ctx.restore();
    });
    slicks.forEach(s => {
      const sx = s.x - cameraX; if (sx < -s.rx - 60 || sx > canvas.width + s.rx + 60) return;
      ctx.save();
      ctx.fillStyle = s.fire ? '#1a0d05' : '#14101c';
      ctx.beginPath(); ctx.ellipse(sx, s.y, s.rx, s.ry, 0, 0, Math.PI * 2); ctx.ellipse(sx + s.rx * 0.5, s.y + 4, s.rx * 0.45, s.ry * 0.8, 0.2, 0, Math.PI * 2); ctx.fill();
      if (!s.fire) {   // rainbow sheen
        ['rgba(255,64,129,0.35)', 'rgba(0,229,255,0.3)', 'rgba(118,255,3,0.25)'].forEach((c, i) => {
          ctx.strokeStyle = c; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.ellipse(sx - 8 + i * 6 + Math.sin(t * 0.002 + i) * 4, s.y - 2, s.rx * (0.55 - i * 0.12), s.ry * (0.45 - i * 0.08), 0, 0, Math.PI * 2); ctx.stroke();
        });
      } else {         // flames
        for (let k = 0; k < 9; k++) {
          const fx = sx + (k / 8 - 0.5) * s.rx * 1.6, h = 26 + Math.sin(t * 0.03 + k * 1.7) * 12 + (k % 3) * 6;
          const fg = ctx.createLinearGradient(0, s.y, 0, s.y - h);
          fg.addColorStop(0, '#ffd740'); fg.addColorStop(0.5, '#ff6d00'); fg.addColorStop(1, 'rgba(255,23,68,0)');
          ctx.fillStyle = fg; ctx.beginPath(); ctx.moveTo(fx - 9, s.y + 2); ctx.quadraticCurveTo(fx - 4, s.y - h * 0.6, fx + Math.sin(t * 0.05 + k) * 4, s.y - h); ctx.quadraticCurveTo(fx + 6, s.y - h * 0.5, fx + 9, s.y + 2); ctx.fill();
        }
        if (s.fire < 60) ctx.globalAlpha = s.fire / 60;
      }
      ctx.restore();
    });
  }

  // ---------------- hooks ----------------
  const baseSetup = L.setup, baseBefore = L.beforeUpdate, baseUpdate = L.update, baseUnder = L.drawUnder, baseDanger = L.dangerAt;
  L.dangerAtBase = baseDanger;
  L.setup = function (stageIdx, width, opts = {}) { baseSetup.apply(this, arguments); tidied = false; setup(opts.hazards === false ? -1 : stageIdx, width); if (opts.hazards === false) stage = stageIdx; };
  L.beforeUpdate = function () { baseBefore.apply(this, arguments); if (window.Game.mode === 'arena' || window.Game.mode === 'practice') before(); };
  L.update = function (t) { baseUpdate.apply(this, arguments); if ((window.Game.mode === 'arena' || window.Game.mode === 'practice') && !(window.Game.Flight && window.Game.Flight.active)) after(t); };
  L.drawUnder = function (t) { if (!(window.Game.Flight && window.Game.Flight.active)) drawFloor(t); baseUnder.apply(this, arguments); };
  L.dangerAt = function (x, y) { return baseDanger(x, y) || slicks.some(s => s.fire > 0 && Math.abs(s.x - x) < s.rx + 30 && Math.abs(s.y - y) < s.ry + 30); };
  S.register(STAGE, ridgeBg, ridgeFg);

  return { onIce, drawCastle, state: () => ({ stage, patches, slicks, gust }), forceGust: () => { gust.phase = 'warn'; gust.t = 2; } };
})();

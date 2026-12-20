// =========================================================
// JOURNEY.JS - the jetpack flight between stages becomes a real trip
// * Every trip has its own route with an altitude profile: climb up and over
//   things, or drop down from a great height. The ground, water, clouds and
//   scenery move up and down with your altitude.
// * The stage you just left falls away behind you, and the next stage's
//   landmark comes into view as you come in to land.
// * Obstacles to fly around: towers and stacks (climb over), pipes and
//   satellites (over or under), hanging cables (stay low). Hitting one = CLANG!
// Load AFTER flight.js and scenery.js.
// =========================================================
window.Game = window.Game || {};

window.Game.Journey = (function () {
  const F = window.Game.Flight, Sc = window.Game.Scenery;
  const GROUND = 505;                 // screen y of the ground when altitude is 0
  const MID = 0.6;                    // parallax of the middle scenery layer
  const smooth = k => k * k * (3 - 2 * k);
  const clamp01 = k => Math.max(0, Math.min(1, k));
  const N = idx => ((idx % 8) + 8) % 8;
  const stageOf = nw => (window.Game.stageForWave ? window.Game.stageForWave(nw) : N(nw - 1));

  // ---------- the routes, keyed by the stage you're flying TO ----------
  // keys: [progress 0..1, altitude]. Obstacles: f = when they pass the squad, top/bottom = where they sit on screen then.
  const ROUTES = {
    0: { title: 'DOWNTOWN DROP', sub: 'DIVE INTO NEON CITY', keys: [[0, 900], [0.55, 330], [1, 0]], ground: 'city', far: 'skyline', clouds: [1000, 1250],
      decor: [['scraper', 0.1, 620], ['scraper', 0.22, 760], ['scraper', 0.34, 540], ['scraper', 0.47, 700], ['sign', 0.58, 380], ['scraper', 0.7, 480], ['scraper', 0.82, 600]],
      obstacles: [{ kind: 'spire', f: 0.42, top: 285 }, { kind: 'billboard', f: 0.6, top: 270, bottom: 330 }, { kind: 'spire', f: 0.76, top: 300 }, { kind: 'billboard', f: 0.9, top: 290, bottom: 345 }] },
    1: { title: 'SMELTER STACKS', sub: 'UP AND OVER THE FOUNDRY', keys: [[0, 0], [0.3, 170], [0.5, 60], [0.75, 200], [1, 0]], ground: 'molten', far: 'stacks', clouds: [560],
      decor: [['cooling', 0.12, 260], ['scrap', 0.26, 120], ['crane', 0.4, 340], ['cooling', 0.55, 300], ['scrap', 0.68, 140], ['cooling', 0.84, 240]],
      obstacles: [{ kind: 'stack', f: 0.22, top: 300 }, { kind: 'stack', f: 0.33, top: 268 }, { kind: 'pipe', f: 0.48, top: 255, bottom: 300 }, { kind: 'stack', f: 0.62, top: 285 }, { kind: 'jib', f: 0.74, top: 232, bottom: 262 }, { kind: 'stack', f: 0.87, top: 300 }] },
    2: { title: 'LAUNCH TO ORBIT', sub: 'ALL THE WAY UP TO THE STATION', keys: [[0, 0], [0.15, 90], [0.6, 900], [1, 1500]], ground: 'earth', far: 'hills', clouds: [320, 620, 900], space: true,
      decor: [['gantry', 0.08, 330], ['scrap', 0.2, 110]],
      obstacles: [{ kind: 'gantry', f: 0.24, top: 290 }, { kind: 'satellite', f: 0.55, top: 240, bottom: 290 }, { kind: 'satellite', f: 0.7, top: 300, bottom: 345 }, { kind: 'debris', f: 0.82, top: 220, bottom: 262 }, { kind: 'satellite', f: 0.92, top: 280, bottom: 325 }] },
    3: { title: 'SKYLINE DIVE', sub: 'DROP DOWN TO THE NEON HIGHWAY', keys: [[0, 1300], [0.5, 600], [0.85, 120], [1, 0]], ground: 'city', far: 'skyline', clouds: [1420, 1700],
      decor: [['scraper', 0.15, 900], ['scraper', 0.3, 1050], ['scraper', 0.45, 800], ['overpass', 0.62, 90], ['scraper', 0.72, 640], ['overpass', 0.88, 90]],
      obstacles: [{ kind: 'spire', f: 0.55, top: 280 }, { kind: 'billboard', f: 0.66, top: 265, bottom: 325 }, { kind: 'spire', f: 0.78, top: 295 }, { kind: 'billboard', f: 0.9, top: 285, bottom: 340 }] },
    4: { title: 'THE PIXEL SEA', sub: 'SKIM THE WAVES, CLEAR THE CLIFFS', keys: [[0, 60], [0.45, 30], [0.62, 45], [0.75, 220], [0.9, 120], [1, 0]], ground: 'water', far: 'hills', clouds: [500],
      decor: [['ship', 0.14, 0], ['rock', 0.28, 0], ['ship', 0.46, 0], ['rock', 0.58, 0], ['ship', 0.86, 0]],
      obstacles: [{ kind: 'cabinet', f: 0.24, top: 300 }, { kind: 'cabinet', f: 0.36, top: 278 }, { kind: 'lighthouse', f: 0.52, top: 262 }, { kind: 'cliff', f: 0.73, top: 300, w: 460 }, { kind: 'cabinet', f: 0.9, top: 305 }] },
    5: { title: 'GLACIER PASS', sub: 'OVER THE FROZEN PEAKS', keys: [[0, 0], [0.35, 220], [0.6, 120], [0.85, 240], [1, 0]], ground: 'ice', far: 'mountains', clouds: [520], aurora: true,
      decor: [['icefall', 0.16, 300], ['dome', 0.3, 60], ['icefall', 0.48, 340], ['dome', 0.7, 60], ['icefall', 0.84, 260]],
      obstacles: [{ kind: 'icespire', f: 0.22, top: 300 }, { kind: 'icespire', f: 0.34, top: 268 }, { kind: 'icespire', f: 0.5, top: 288 }, { kind: 'icespire', f: 0.66, top: 276 }, { kind: 'icespire', f: 0.8, top: 262 }, { kind: 'icespire', f: 0.91, top: 300 }] },
    6: { title: 'REFINERY RUN', sub: 'WEAVE THROUGH THE INDUSTRIAL GIANTS', keys: [[0, 40], [0.5, 120], [0.8, 60], [1, 0]], ground: 'factory', far: 'stacks', clouds: [600],
      decor: [['refinery', 0.1, 700], ['refinery', 0.27, 820], ['cooling', 0.4, 320], ['refinery', 0.55, 760], ['crane', 0.7, 380], ['refinery', 0.85, 680]],
      obstacles: [{ kind: 'pipe', f: 0.25, top: 250, bottom: 296 }, { kind: 'stack', f: 0.35, top: 292 }, { kind: 'pipe', f: 0.46, top: 272, bottom: 318 }, { kind: 'stack', f: 0.58, top: 278 }, { kind: 'pipe', f: 0.7, top: 242, bottom: 288 }, { kind: 'stack', f: 0.86, top: 300 }] },
    7: { title: 'THE DESCENT', sub: 'FALL INTO THE CORTEX CORE', keys: [[0, 1600], [0.8, 250], [1, 0]], ground: 'chasm', far: 'strata', clouds: [],
      decor: [['crystal', 0.2, 200], ['crystal', 0.45, 260], ['crystal', 0.7, 220]],
      obstacles: [{ kind: 'cable', f: 0.3, bottom: 185 }, { kind: 'cable', f: 0.44, bottom: 172 }, { kind: 'pylon', f: 0.55, top: 262, bottom: 306 }, { kind: 'cable', f: 0.66, bottom: 190 }, { kind: 'pylon', f: 0.78, top: 238, bottom: 280 }, { kind: 'spire', f: 0.92, top: 300 }] },
    8: { title: 'WHITEOUT CLIMB', sub: 'UP INTO THE BLIZZARD', keys: [[0, 40], [0.3, 260], [0.55, 420], [0.8, 560], [1, 640]], ground: 'ice', far: 'mountains', clouds: [700, 900],
      decor: [['icefall', 0.14, 320], ['icefall', 0.32, 380], ['icefall', 0.5, 300], ['icefall', 0.7, 420], ['icefall', 0.86, 360]],
      obstacles: [{ kind: 'icespire', f: 0.2, top: 300 }, { kind: 'cable', f: 0.33, bottom: 178 }, { kind: 'icespire', f: 0.46, top: 272 }, { kind: 'icespire', f: 0.6, top: 290 }, { kind: 'cable', f: 0.72, bottom: 186 }, { kind: 'icespire', f: 0.86, top: 268 }] },
    // off the Whiteout Ridge: no jetpacks - SNOWBOARDS, straight down the mountain toward the castle cliff
    board: { title: 'BLACK DIAMOND RUN', sub: 'SNOWBOARD DOWN TO THE CORTEX CORE', board: true, keys: [[0, 1500], [1, 60]], ground: 'ice', far: 'none', clouds: [], decor: [], obstacles: [] }
  };
  const BOARD_SPEED = 2.2;   // extra downhill speed on top of the normal scroll

  let R = null;   // the trip being flown
  const fl = () => F.state;

  function altOf(keys, f) {
    f = clamp01(f);
    for (let i = 1; i < keys.length; i++) {
      if (f <= keys[i][0]) { const [f0, a0] = keys[i - 1], [f1, a1] = keys[i]; return a0 + (a1 - a0) * smooth((f - f0) / Math.max(1e-6, f1 - f0)); }
    }
    return keys[keys.length - 1][1];
  }

  function build() {
    const s = fl(), to = stageOf(s.nextWave), from = stageOf(s.nextWave - 1);
    const def = (F.boardTrip && F.boardTrip(s.nextWave)) ? ROUTES.board : (ROUTES[to] || ROUTES[1]);
    const obs = def.obstacles.map(o => {
      const gPass = GROUND + altOf(def.keys, o.f), x = s.startX + o.f * F.LENGTH + 250;
      const w = o.w || { stack: 56, spire: 34, billboard: 130, pipe: 230, jib: 210, gantry: 70, satellite: 90, debris: 70, cabinet: 92, lighthouse: 64, cliff: 460, icespire: 70, cable: 22, pylon: 150 }[o.kind] || 60;
      if (o.bottom !== undefined && o.top === undefined) return { kind: o.kind, x, w, h0: gPass - o.bottom, h1: 99999 };       // hangs from the sky
      if (o.bottom !== undefined) return { kind: o.kind, x, w, h0: gPass - o.bottom, h1: gPass - o.top };                        // floating
      return { kind: o.kind, x, w, h0: -400, h1: gPass - o.top };                                                                  // stands on the ground
    });
    R = { key: s.startX + ':' + s.nextWave + ':' + (s.flightNo || 0), startX: s.startX, def, from, to, obs, seed: s.nextWave * 7 + 3 };
    if (def.board) buildBoard(s);
  }

  // ---------- SNOWBOARD RUN: things on the slope, in the lanes ----------
  // rock / log = ollie over (JUMP), pine = carve around it (UP/DOWN), ramp = BIG AIR (and coins up high)
  const BOARD_KINDS = { rock: { w: 46, d: 16, h: 34 }, log: { w: 34, d: 58, h: 26 }, pine: { w: 44, d: 18, h: 999 }, ramp: { w: 74, d: 30, h: 0 } };
  function buildBoard(s) {
    let seed = s.nextWave * 131 + (s.flightNo || 0) * 17 + 5;
    const r = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    R.bobs = [];
    s.pickups = [];
    const end = s.startX + F.LENGTH - 380;
    for (let x = s.startX + 760; x < end; x += 210 + r() * 120) {
      const roll = r();
      const kind = roll < 0.32 ? 'rock' : roll < 0.5 ? 'log' : roll < 0.78 ? 'pine' : 'ramp';
      const y = 285 + r() * 180;
      R.bobs.push(Object.assign({ kind, x, y, used: new Set() }, BOARD_KINDS[kind]));
      if (kind === 'pine' && r() < 0.55) R.bobs.push(Object.assign({ kind: 'pine', x: x + 20 + r() * 40, y: y > 375 ? y - 95 : y + 95, used: new Set() }, BOARD_KINDS.pine));   // tree pairs: pick the gap
      if (kind === 'ramp') for (let k = 0; k < 5; k++) s.pickups.push({ id: 'scrapCoin', x: x + 70 + k * 34, y, z: 60 + Math.sin(k / 4 * Math.PI) * 70, bob: k });
      else if (r() < 0.5) { const ly = 285 + r() * 180; for (let k = 0; k < 4; k++) s.pickups.push({ id: 'scrapCoin', x: x + 110 + k * 30, y: ly, z: 14, bob: k }); }
      if (r() < 0.12) s.pickups.push({ id: ['repairKit', 'energyCell', 'sodaCan'][Math.floor(r() * 3)], x: x + 150, y: 285 + r() * 180, z: 20, bob: 0 });
    }
  }
  function updateBoard() {
    // downhill: faster than a jetpack
    cameraX += BOARD_SPEED; zoneLockX = cameraX + canvas.width;
    const living = squad.filter(p => p.hp > 0);
    living.forEach(p => {
      if (!p.ridingTarget) p.x += BOARD_SPEED;
      p.x = Math.max(cameraX + 70, Math.min(cameraX + canvas.width - 60, p.x));
      p.y = Math.max(262, Math.min(482, p.y));
      if (p._bumpT > 0) p._bumpT--;
      // CPU riders: ollie the small stuff, carve around trees, aim for ramps
      if (p.isCpu) {
        const ahead = R.bobs.filter(o => o.x + o.w / 2 > p.x - 10 && o.x - p.x < 170 && Math.abs(o.y - p.y) < o.d + 26).sort((a, b) => a.x - b.x)[0];
        if (ahead) {
          const gap = ahead.x - ahead.w / 2 - p.x;
          if (ahead.kind === 'pine') { const away = p.y > ahead.y ? 1 : -1; p.y += (p.y + away * 40 > 480 || p.y + away * 40 < 266 ? -away : away) * 3.2; }
          else if (ahead.kind !== 'ramp' && gap < 58 && (p.z || 0) < 1) { p.vz = 10; window.Game.Sound.jump && window.Game.Sound.jump(); }
        }
      }
      // hits
      if (p._bumpT > 0) return;
      for (const o of R.bobs) {
        if (Math.abs(p.x - o.x) > o.w / 2 + 12 || Math.abs(p.y - o.y) > o.d + 10) continue;
        if (o.kind === 'ramp') {
          if ((p.z || 0) < 6 && !o.used.has(p)) {
            o.used.add(p); p.vz = 14; p.z = Math.max(p.z || 0, 2);
            teamScore += 100; p.points = (p.points || 0) + 100;
            addPopup(p.x, p.y - 120, 'BIG AIR! +100', '#00e5ff'); addSparks(p.x, p.y, '#ffffff', 16);
            window.Game.Sound.jump && window.Game.Sound.jump();
          }
          continue;
        }
        if ((p.z || 0) >= o.h) {   // cleared it
          if (!o.used.has(p) && o.kind !== 'pine') { o.used.add(p); teamScore += 25; p.points = (p.points || 0) + 25; }
          continue;
        }
        // WIPEOUT
        p.hp = Math.max(20, p.hp - 6); p.hitFlash = 8; p._bumpT = 50; p.vz = 6; p.z = Math.max(p.z || 0, 2);
        p.x -= 26; p.invulnTimer = Math.max(p.invulnTimer || 0, 40);
        addPopup(p.x, p.y - 115, 'WIPEOUT!', '#ff9100'); addSparks(p.x, p.y - 10, '#ffffff', 22);
        window.Game.Sound.hit && window.Game.Sound.hit();
        break;
      }
    });
  }
  function drawBoardObs(o, t) {
    const sx = o.x - cameraX, y = o.y;
    if (sx < -120 || sx > canvas.width + 120) return;
    ctx.save();
    ctx.fillStyle = 'rgba(40,60,90,0.25)'; ctx.beginPath(); ctx.ellipse(sx, y + 2, o.w * 0.6, 8, 0, 0, Math.PI * 2); ctx.fill();
    if (o.kind === 'rock') {
      ctx.fillStyle = '#546e7a'; ctx.beginPath(); ctx.moveTo(sx - 24, y + 2); ctx.lineTo(sx - 16, y - 24); ctx.lineTo(sx + 4, y - 34); ctx.lineTo(sx + 22, y - 18); ctx.lineTo(sx + 25, y + 2); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.moveTo(sx - 16, y - 24); ctx.lineTo(sx + 4, y - 34); ctx.lineTo(sx + 16, y - 24); ctx.lineTo(sx, y - 22); ctx.closePath(); ctx.fill();
    } else if (o.kind === 'log') {
      // a row of ice blocks across the lanes: ollie over the line
      for (let k = 0; k < 4; k++) {
        const by = y - o.d + 8 + k * ((o.d * 2 - 8) / 3), bx = sx + 6 - k * 4;
        ctx.fillStyle = 'rgba(40,60,90,0.25)'; ctx.fillRect(bx - 14, by - 2, 30, 6);
        ctx.fillStyle = '#9fd8f2'; ctx.fillRect(bx - 13, by - 24, 26, 24);
        ctx.fillStyle = '#d8f3ff'; ctx.fillRect(bx - 13, by - 28, 26, 5);
        ctx.fillStyle = 'rgba(255,255,255,0.7)'; ctx.fillRect(bx - 9, by - 20, 4, 14);
        ctx.strokeStyle = '#5fa8cc'; ctx.lineWidth = 1.5; ctx.strokeRect(bx - 13, by - 24, 26, 24);
      }
    } else if (o.kind === 'pine') {
      ctx.fillStyle = '#3e2723'; ctx.fillRect(sx - 5, y - 26, 10, 26);
      for (let k = 0; k < 3; k++) { const ty = y - 22 - k * 30, hw = 34 - k * 9;
        ctx.fillStyle = '#1b4332'; ctx.beginPath(); ctx.moveTo(sx - hw, ty); ctx.lineTo(sx, ty - 46); ctx.lineTo(sx + hw, ty); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#f1f8ff'; ctx.beginPath(); ctx.moveTo(sx - hw * 0.7, ty - 14); ctx.lineTo(sx, ty - 46); ctx.lineTo(sx + hw * 0.6, ty - 16); ctx.lineTo(sx, ty - 24); ctx.closePath(); ctx.fill(); }
    } else if (o.kind === 'ramp') {
      ctx.fillStyle = '#e3f2fd'; ctx.beginPath(); ctx.moveTo(sx - 37, y + 10); ctx.lineTo(sx + 37, y - 26); ctx.lineTo(sx + 37, y + 10); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = Math.floor(t / 200) % 2 ? '#00e5ff' : '#ff4081'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(sx - 37, y + 10); ctx.lineTo(sx + 37, y - 26); ctx.stroke();
      ctx.fillStyle = '#ffd740'; ctx.font = 'bold 10px monospace'; ctx.textAlign = 'center'; ctx.fillText('JUMP!', sx + 12, y + 6);
    }
    ctx.restore();
  }
  function boardBg(t) {
    const pr = clamp01(prog()), a = alt();
    // storm sky, lighter as you get lower
    const g = ctx.createLinearGradient(0, 0, 0, 260);
    g.addColorStop(0, '#141b26'); g.addColorStop(1, `rgb(${120 + pr * 40},${140 + pr * 30},${165 + pr * 20})`);
    ctx.fillStyle = g; ctx.fillRect(0, 0, canvas.width, 260);
    // far peaks rise as you drop down the mountain
    const rise = (1 - a / 1500) * 90;
    for (let layer = 0; layer < 2; layer++) {
      const base = 250 - layer * 6, off = (dist() * (0.06 + layer * 0.1)) % 300;
      ctx.fillStyle = layer ? 'rgba(80,100,130,0.9)' : 'rgba(150,170,200,0.7)';
      ctx.beginPath(); ctx.moveTo(-300, base);
      for (let x = -300 - off; x < canvas.width + 300; x += 150) { const h = 50 + ((Math.floor((x + off) / 150) * 37) % 60) + rise * (layer ? 1 : 0.6); ctx.lineTo(x + 75, base - h); ctx.lineTo(x + 150, base - h * 0.35); }
      ctx.lineTo(canvas.width + 300, base); ctx.fill();
    }
    // the castle cliff grows as you head toward it
    if (window.Game.Ridge) { const cs = 0.26 + pr * 0.26; window.Game.Ridge.drawCastle(700 - pr * 180, 242 + 255 * cs, cs, t, 0.55 + pr * 0.45); }   // its cliff foot is below the slope's edge
    // the slope: snow, with carve lines and moguls rushing past
    const sg = ctx.createLinearGradient(0, 240, 0, 520);
    sg.addColorStop(0, '#dfe9f3'); sg.addColorStop(1, '#a9bfd6');
    ctx.fillStyle = sg; ctx.fillRect(0, 240, canvas.width, 280);
    ctx.fillStyle = 'rgba(255,255,255,0.9)'; ctx.fillRect(0, 240, canvas.width, 5);
    // tree line along the top edge (fast parallax)
    for (let k = 0; k < 14; k++) {
      const tx = ((k * 97 - dist() * 1.15) % 1358 + 1358) % 1358 - 120, th = 30 + (k * 13) % 26;
      ctx.fillStyle = '#24443a'; ctx.beginPath(); ctx.moveTo(tx - 12, 244); ctx.lineTo(tx, 244 - th); ctx.lineTo(tx + 12, 244); ctx.fill();
      ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.moveTo(tx - 5, 244 - th * 0.55); ctx.lineTo(tx, 244 - th); ctx.lineTo(tx + 5, 244 - th * 0.55); ctx.fill();
    }
    ctx.strokeStyle = 'rgba(120,150,190,0.35)'; ctx.lineWidth = 2;
    for (let k = 0; k < 10; k++) { const lx = ((k * 157 - dist() * 1.0) % 1570 + 1570) % 1570 - 300, ly = 270 + (k * 53) % 230;
      ctx.beginPath(); ctx.moveTo(lx, ly); ctx.quadraticCurveTo(lx + 90, ly + 14, lx + 200, ly + 4); ctx.stroke(); }
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    for (let k = 0; k < 8; k++) { const mx = ((k * 233 - dist()) % 1864 + 1864) % 1864 - 200, my = 280 + (k * 71) % 210;
      ctx.beginPath(); ctx.ellipse(mx, my, 46, 9, 0, Math.PI, 0); ctx.fill(); }
    // obstacles, far lane first
    R.bobs.slice().sort((p, q) => p.y - q.y).forEach(o => drawBoardObs(o, t));
    // speed streaks
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    for (let k = 0; k < 16; k++) { const lx = ((k * 211 - t * 1.4) % 1100 + 1100) % 1100 - 70, ly = 30 + (k * 31) % 480; ctx.fillRect(lx, ly, 40 + (k % 3) * 18, 2); }
  }
  const keyNow = () => fl().startX + ':' + fl().nextWave + ':' + (fl().flightNo || 0);
  const active = () => F.active && R && R.key === keyNow();

  function dist() { return cameraX - fl().startX; }
  function prog() { return dist() / F.LENGTH; }
  function alt() { return altOf(R.def.keys, prog()); }

  // ---------- obstacle bumps ----------
  function rect(o, gY) { return { x: o.x - cameraX, w: o.w, top: gY - o.h1, bottom: gY - o.h0 }; }
  function update() {
    if (!F.active) return;
    if (!R || R.key !== keyNow()) build();
    if (R.def.board) return updateBoard();
    const gY = GROUND + alt();
    squad.forEach(p => {
      if (p.hp <= 0) return;
      if (p._bumpT > 0) { p._bumpT--; return; }
      const fy = p.y - (p.z || 0), hy = fy - 92, px = p.x - cameraX;
      for (const o of R.obs) {
        const r = rect(o, gY);
        if (px + 14 < r.x || px - 14 > r.x + r.w || hy > r.bottom || fy < r.top) continue;
        const ground = o.h0 < 0, hang = o.h1 > 9000;
        const up = ground || (!hang && (fy - r.top) < (r.bottom - hy));
        if (up) { p.z = (p.z || 0) + Math.min(60, fy - r.top + 8); p.vz = 6; }
        else { p.vz = -5; p.z = Math.max(4, (p.z || 0) - Math.min(50, r.bottom - hy + 8)); }
        p.hp = Math.max(20, p.hp - 6); p.hitFlash = 8; p._bumpT = 45;
        addPopup(p.x, fy - 110, 'CLANG!', '#ff9100'); addSparks(p.x, up ? r.top + (p.y - p.y) : r.bottom, '#ffd740', 12);
        window.Game.Sound.hit && window.Game.Sound.hit();
        break;
      }
    });
  }
  // CPU pilots: climb over / duck under whatever's coming
  function cpuAlt(p, want) {
    if (!active()) return want;
    const gY = GROUND + alt(), px = p.x - cameraX;
    let best = null, bd = Infinity;
    R.obs.forEach(o => { const r = rect(o, gY), d = r.x - px; if (d > -r.w - 20 && d < 330 && d < bd) { bd = d; best = r; best.o = o; } });
    if (!best) return want;
    const o = best.o, ground = o.h0 < 0, hang = o.h1 > 9000;
    let over = p.y - (best.top - 22);
    // too tall to clear from a low lane: drift up a lane while climbing
    if ((ground || !hang) && over > 205 && p.y > 285) { p.y -= 2.2; over = p.y - (best.top - 22); }
    let under = p.y - (best.bottom + 92 + 22);
    // too low to duck under from a high lane: drift down a lane instead of scraping the floor
    if ((hang || !ground) && under < 30 && p.y < 470 && (hang || over > 205)) { p.y += 2.2; under = p.y - (best.bottom + 92 + 22); }
    if (ground) return Math.min(228, Math.max(want, over));
    if (hang) return Math.max(18, Math.min(want, under));
    return over <= 226 && (over - (p.z || 0)) < ((p.z || 0) - under) * 1.6 || under < 18 ? Math.min(228, Math.max(want, over)) : Math.max(18, Math.min(want, under));
  }

  // ======================= DRAWING =======================
  const rnd = (n) => { const x = Math.sin(n * 91.7 + R.seed * 13.1) * 43758.5; return x - Math.floor(x); };

  function sky(t, a) {
    const pal = F.PALETTES[stageOf(fl().nextWave)] || F.PALETTES[0];
    const g = ctx.createLinearGradient(0, 0, 0, 520);
    g.addColorStop(0, pal[0]); g.addColorStop(0.55, pal[1]); g.addColorStop(1, pal[2]);
    ctx.fillStyle = g; ctx.fillRect(0, 0, canvas.width, 520);
    if (R.def.space) { const k = clamp01((a - 450) / 900); ctx.fillStyle = `rgba(2,1,10,${k * 0.92})`; ctx.fillRect(0, 0, canvas.width, 520); }
    drawTwinklingStars(t, 0.05);
    if (R.def.space && a > 600) { ctx.globalAlpha = clamp01((a - 600) / 600); drawTwinklingStars(t * 1.3, 0.02, '#a8f0ff'); ctx.globalAlpha = 1; }
    // aurora ribbons
    if (R.def.aurora) {
      for (let k = 0; k < 3; k++) {
        ctx.fillStyle = ['rgba(118,255,3,0.12)', 'rgba(0,229,255,0.12)', 'rgba(179,136,255,0.1)'][k];
        ctx.beginPath(); ctx.moveTo(0, 60 + k * 26 + a * 0.05);
        for (let x = 0; x <= canvas.width; x += 40) ctx.lineTo(x, 60 + k * 26 + a * 0.05 + Math.sin(x * 0.008 + t * 0.0006 + k) * 22);
        for (let x = canvas.width; x >= 0; x -= 40) ctx.lineTo(x, 110 + k * 26 + a * 0.05 + Math.sin(x * 0.01 + t * 0.0005 + k * 2) * 26);
        ctx.fill();
      }
    }
    // sun / moon sinks as you climb, rises as you dive
    const px = 760 - (dist() * 0.03) % 300, py = 120 + a * 0.04;
    if (py < 560) {
      const sg = ctx.createRadialGradient(px, py, 10, px, py, 90);
      sg.addColorStop(0, '#fff8e1'); sg.addColorStop(0.5, pal[2]); sg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = sg; ctx.beginPath(); ctx.arc(px, py, 90, 0, Math.PI * 2); ctx.fill();
    }
  }

  // far silhouettes (slow, barely move vertically)
  function far(t, a) {
    const gY = 470 + a * 0.3, d = dist() * 0.25, kind = R.def.far;
    if (gY > 640 || kind === 'none') return;
    ctx.fillStyle = kind === 'mountains' ? 'rgba(160,190,230,0.35)' : kind === 'strata' ? 'rgba(40,10,50,0.9)' : 'rgba(18,8,40,0.85)';
    if (kind === 'strata') return;
    ctx.beginPath(); ctx.moveTo(0, 600);
    for (let x = -60; x <= canvas.width + 60; x += 30) {
      const wx = x + d, i = Math.floor(wx / 30);
      let h;
      if (kind === 'skyline') h = 40 + ((i * 37) % 7) * 18 + (i % 5 === 0 ? 70 : 0);
      else if (kind === 'stacks') h = 30 + ((i * 53) % 5) * 10 + (i % 7 === 0 ? 110 : 0);
      else if (kind === 'mountains') h = 60 + Math.abs(Math.sin(i * 0.9)) * 120 + Math.sin(i * 0.37) * 40;
      else h = 30 + Math.sin(i * 0.5) * 18 + Math.sin(i * 0.17) * 24;
      const sx = x - (wx % 30);
      if (kind === 'skyline' || kind === 'stacks') { ctx.lineTo(sx, gY - h); ctx.lineTo(sx + 30, gY - h); }
      else ctx.lineTo(sx, gY - h);
    }
    ctx.lineTo(canvas.width + 60, 600); ctx.closePath(); ctx.fill();
    if (kind === 'mountains') { ctx.fillStyle = 'rgba(255,255,255,0.25)'; for (let x = 0; x < canvas.width; x += 90) { const i = Math.floor((x + d) / 30); const h = 60 + Math.abs(Math.sin(i * 0.9)) * 120 + Math.sin(i * 0.37) * 40; ctx.fillRect(x - ((x + d) % 30), gY - h, 12, 6); } }
  }

  // chasm walls: rock layers stream upward as you fall
  function strata(t, a) {
    const off = (a * 0.7) % 90;
    for (let k = -1; k < 8; k++) {
      const y = 520 - k * 90 + off;
      ctx.fillStyle = k % 2 ? '#1a0b24' : '#24102f';
      ctx.fillRect(0, y - 90, 150, 90); ctx.fillRect(canvas.width - 150, y - 90, 150, 90);
      ctx.fillStyle = 'rgba(255,79,216,0.25)'; ctx.fillRect(0, y - 6, 150 - (k % 3) * 20, 3); ctx.fillRect(canvas.width - 150 + (k % 2) * 30, y - 6, 150, 3);
    }
    // rushing speed streaks upward
    ctx.fillStyle = 'rgba(255,200,255,0.18)';
    for (let k = 0; k < 16; k++) { const x = 160 + (k * 97) % 640, y = ((k * 131 - a * 2.2) % 620 + 620) % 620 - 50; ctx.fillRect(x, y, 2, 60); }
  }

  function ground(t, a) {
    const gY = GROUND + a, kind = R.def.ground;
    // the glowing core far below
    if (kind === 'chasm') {
      const k = clamp01(1 - a / 1600), cy = 520 + 260 * (1 - k);
      const g = ctx.createRadialGradient(480, cy + 80, 20, 480, cy + 80, 380);
      g.addColorStop(0, 'rgba(255,240,255,0.9)'); g.addColorStop(0.3, 'rgba(255,79,216,0.55)'); g.addColorStop(1, 'rgba(255,79,216,0)');
      ctx.fillStyle = g; ctx.fillRect(0, 0, canvas.width, 520);
      if (gY < 520) { ctx.fillStyle = '#12051c'; ctx.fillRect(0, gY, canvas.width, 520 - gY); }
      return;
    }
    if (kind === 'earth' && a > 500) {
      // planet curve below
      const k = clamp01((a - 500) / 1000), R2 = 2600, cy = 470 + 140 * (1 - k) + R2;
      ctx.fillStyle = '#0d3b66'; ctx.beginPath(); ctx.arc(480, cy, R2, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(128,216,255,0.7)'; ctx.lineWidth = 6; ctx.beginPath(); ctx.arc(480, cy, R2 + 4, Math.PI * 1.35, Math.PI * 1.65); ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.35)'; for (let i = 0; i < 6; i++) { const x = ((i * 220 - dist() * 0.08) % 1300 + 1300) % 1300 - 170; ctx.beginPath(); ctx.ellipse(x, cy - R2 + 30, 80, 10, 0, 0, Math.PI * 2); ctx.fill(); }
      if (gY > 520) return;
    }
    if (gY >= 520) return;
    const d = dist();
    if (kind === 'water') {
      const g = ctx.createLinearGradient(0, gY, 0, 520); g.addColorStop(0, '#2a3f8f'); g.addColorStop(1, '#0a0f2e');
      ctx.fillStyle = g; ctx.fillRect(0, gY, canvas.width, 520 - gY);
      ctx.fillStyle = 'rgba(255,61,127,0.35)'; for (let k = 0; k < 8; k++) ctx.fillRect(700 + Math.sin(t * 0.003 + k) * 10 - k * 6, gY + 6 + k * 9, 120 - k * 12, 2);   // sun on the water
      ctx.fillStyle = 'rgba(160,220,255,0.35)';
      for (let k = 0; k < 30; k++) { const y = gY + 4 + (k * 17) % Math.max(10, 520 - gY), x = ((k * 173 - d * (0.8 + (y - gY) / 300)) % 1100 + 1100) % 1100 - 70; ctx.fillRect(x, y, 30 + (k % 4) * 14, 2); }
      return;
    }
    const base = { city: '#120a24', molten: '#1c0b06', ice: '#9fc3e8', factory: '#14121c', earth: '#1d3a17' }[kind] || '#151020';
    ctx.fillStyle = base; ctx.fillRect(0, gY, canvas.width, 520 - gY);
    if (kind === 'molten') {
      ctx.fillStyle = '#ff6d00'; ctx.fillRect(0, gY + 18, canvas.width, 10);
      ctx.fillStyle = '#ffd740'; for (let k = 0; k < 14; k++) { const x = ((k * 97 - d) % 1100 + 1100) % 1100 - 70; ctx.fillRect(x, gY + 21, 40, 3); }
      ctx.fillStyle = 'rgba(255,109,0,0.18)'; ctx.fillRect(0, gY - 30, canvas.width, 30);
    } else if (kind === 'ice') {
      ctx.strokeStyle = 'rgba(255,255,255,0.6)'; ctx.lineWidth = 1.5;
      for (let k = 0; k < 10; k++) { const x = ((k * 131 - d) % 1100 + 1100) % 1100 - 70; ctx.beginPath(); ctx.moveTo(x, gY + 8); ctx.lineTo(x + 30, gY + 22); ctx.lineTo(x + 18, gY + 40); ctx.stroke(); }
    } else if (kind === 'city' || kind === 'factory') {
      for (let k = 0; k < 22; k++) { const x = ((k * 61 - d) % 1340 + 1340) % 1340 - 70; ctx.fillStyle = k % 3 ? 'rgba(255,215,64,0.7)' : 'rgba(0,229,255,0.7)'; ctx.fillRect(x, gY + 10 + (k % 4) * 12, 4, 3); }
      ctx.fillStyle = kind === 'city' ? 'rgba(255,64,129,0.5)' : 'rgba(255,145,0,0.5)'; ctx.fillRect(0, gY, canvas.width, 3);
    } else if (kind === 'earth') {
      ctx.fillStyle = '#2e5e22'; for (let k = 0; k < 12; k++) { const x = ((k * 111 - d) % 1300 + 1300) % 1300 - 70; ctx.beginPath(); ctx.arc(x, gY + 6, 22, Math.PI, 0); ctx.fill(); }
    }
  }

  function clouds(t, a, front) {
    (R.def.clouds || []).forEach((h, li) => {
      const y = GROUND + a * MID - h * MID;
      if (y < -60 || y > 600) return;
      const fog = clamp01(1 - Math.abs(y - 280) / 160);
      ctx.fillStyle = front ? `rgba(255,240,255,${0.18 + fog * 0.25})` : 'rgba(255,220,255,0.35)';
      for (let k = 0; k < 8; k++) {
        const cx = ((k * 190 + li * 77 - dist() * (front ? 1.1 : 0.55)) % 1520 + 1520) % 1520 - 160;
        ctx.beginPath(); ctx.ellipse(cx, y + (k % 3) * 10, 120, 24, 0, 0, Math.PI * 2); ctx.ellipse(cx + 60, y - 14, 70, 22, 0, 0, Math.PI * 2); ctx.fill();
      }
    });
  }

  // ---------- middle-layer scenery + start / finish landmarks ----------
  function midX(f, off) { return 960 + (f * F.LENGTH - dist()) * MID + (off || 0); }
  function drawDecor(kind, x, gY, h, t, i) {
    if (x < -300 || x > canvas.width + 300) return;
    ctx.save();
    switch (kind) {
      case 'scraper': {
        const w = 70 + (i % 3) * 20;
        ctx.fillStyle = '#1a0f33'; ctx.fillRect(x, gY - h, w, h);
        ctx.fillStyle = '#2a1650'; ctx.fillRect(x + w - 10, gY - h, 10, h);
        for (let yy = gY - h + 14; yy < Math.min(gY, 560); yy += 18) for (let xx = x + 8; xx < x + w - 14; xx += 14) { if (((xx * 7 + yy * 3 + i) | 0) % 5) { ctx.fillStyle = ((xx + yy) | 0) % 3 ? 'rgba(255,215,64,0.55)' : 'rgba(0,229,255,0.5)'; ctx.fillRect(xx, yy, 6, 7); } }
        ctx.fillStyle = Math.sin(t * 0.005 + i) > 0 ? '#ff1744' : '#550010'; ctx.fillRect(x + w / 2 - 3, gY - h - 26, 6, 26); ctx.fillRect(x + w / 2 - 5, gY - h - 30, 10, 6);
        break; }
      case 'sign': ctx.fillStyle = '#12052a'; ctx.fillRect(x, gY - h, 12, h); ctx.fillStyle = '#ff4081'; ctx.fillRect(x - 50, gY - h - 50, 112, 50); ctx.fillStyle = '#fff'; ctx.font = 'bold 18px monospace'; ctx.textAlign = 'center'; ctx.fillText('NEON', x + 6, gY - h - 18); break;
      case 'cooling': ctx.fillStyle = '#3a3036'; ctx.beginPath(); ctx.moveTo(x, gY); ctx.quadraticCurveTo(x + 30, gY - h * 0.6, x + 10, gY - h); ctx.lineTo(x + 110, gY - h); ctx.quadraticCurveTo(x + 90, gY - h * 0.6, x + 120, gY); ctx.fill();
        ctx.fillStyle = 'rgba(230,230,240,0.35)'; for (let k = 0; k < 4; k++) { const p = ((t * 0.02 + k * 25) % 100) / 100; ctx.beginPath(); ctx.arc(x + 60 + k * 6, gY - h - p * 120, 20 + p * 40, 0, Math.PI * 2); ctx.fill(); } break;
      case 'scrap': ctx.fillStyle = '#3b2a22'; ctx.beginPath(); ctx.moveTo(x, gY); ctx.lineTo(x + 40, gY - h); ctx.lineTo(x + 70, gY - h * 0.7); ctx.lineTo(x + 110, gY - h * 0.9); ctx.lineTo(x + 160, gY); ctx.fill(); ctx.fillStyle = '#6b4a3a'; ctx.fillRect(x + 50, gY - h * 0.8, 24, 10); ctx.fillRect(x + 90, gY - h * 0.6, 14, 14); break;
      case 'crane': ctx.strokeStyle = '#ffb300'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(x, gY); ctx.lineTo(x, gY - h); ctx.lineTo(x + 180, gY - h); ctx.moveTo(x, gY - h); ctx.lineTo(x - 50, gY - h); ctx.stroke(); ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(x + 150, gY - h); ctx.lineTo(x + 150, gY - h + 80); ctx.stroke(); ctx.fillStyle = '#555'; ctx.fillRect(x + 140, gY - h + 80, 20, 14); break;
      case 'gantry': ctx.strokeStyle = '#90a4ae'; ctx.lineWidth = 3; for (let yy = gY; yy > gY - h; yy -= 30) { ctx.strokeRect(x, yy - 30, 40, 30); ctx.beginPath(); ctx.moveTo(x, yy); ctx.lineTo(x + 40, yy - 30); ctx.stroke(); }
        ctx.fillStyle = '#eceff1'; ctx.fillRect(x + 50, gY - h + 20, 30, h - 20); ctx.beginPath(); ctx.moveTo(x + 50, gY - h + 20); ctx.lineTo(x + 65, gY - h - 20); ctx.lineTo(x + 80, gY - h + 20); ctx.fill(); ctx.fillStyle = '#ff1744'; ctx.fillRect(x + 50, gY - h + 60, 30, 8); break;
      case 'overpass': ctx.fillStyle = '#1d1430'; ctx.fillRect(x - 200, gY - h, 520, 18); for (let k = 0; k < 4; k++) ctx.fillRect(x - 160 + k * 130, gY - h + 18, 14, h); ctx.fillStyle = '#ff4081'; ctx.fillRect(x - 200, gY - h, 520, 2);
        for (let k = 0; k < 6; k++) { const cx = x - 200 + ((k * 90 + t * 0.15) % 520); ctx.fillStyle = k % 2 ? '#ff1744' : '#fff59d'; ctx.fillRect(cx, gY - h - 4, 8, 3); } break;
      case 'ship': ctx.fillStyle = '#20163a'; ctx.beginPath(); ctx.moveTo(x, gY - 4); ctx.lineTo(x + 140, gY - 4); ctx.lineTo(x + 120, gY + 14); ctx.lineTo(x + 16, gY + 14); ctx.fill(); ctx.fillRect(x + 40, gY - 30, 50, 26); ctx.fillStyle = 'rgba(255,215,64,0.8)'; ctx.fillRect(x + 48, gY - 22, 6, 5); ctx.fillRect(x + 62, gY - 22, 6, 5); ctx.fillStyle = '#ff1744'; ctx.fillRect(x + 76, gY - 44, 4, 14); break;
      case 'rock': ctx.fillStyle = '#1b1230'; ctx.beginPath(); ctx.moveTo(x, gY + 6); ctx.lineTo(x + 20, gY - 40); ctx.lineTo(x + 50, gY - 26); ctx.lineTo(x + 80, gY + 6); ctx.fill(); break;
      case 'icefall': ctx.fillStyle = '#7fa6d6'; ctx.beginPath(); ctx.moveTo(x, gY); ctx.lineTo(x + 30, gY - h); ctx.lineTo(x + 90, gY - h * 0.85); ctx.lineTo(x + 140, gY); ctx.fill(); ctx.fillStyle = 'rgba(200,240,255,0.7)'; ctx.fillRect(x + 50, gY - h * 0.85, 14, h * 0.85); break;
      case 'dome': ctx.fillStyle = 'rgba(180,230,255,0.55)'; ctx.beginPath(); ctx.arc(x, gY, h, Math.PI, 0); ctx.fill(); ctx.strokeStyle = '#e0f7ff'; ctx.lineWidth = 2; ctx.stroke(); break;
      case 'refinery': { ctx.fillStyle = '#1e1b28'; ctx.fillRect(x, gY - h, 80, h); ctx.fillRect(x + 90, gY - h * 0.7, 50, h * 0.7); ctx.fillStyle = '#2c2838'; for (let yy = gY - h + 30; yy < gY; yy += 50) ctx.fillRect(x - 10, yy, 160, 8);
        ctx.fillStyle = Math.sin(t * 0.006 + i) > 0 ? '#ff9100' : '#5a2a00'; for (let yy = gY - h + 20; yy < Math.min(gY, 560); yy += 60) ctx.fillRect(x + 34, yy, 10, 6);
        ctx.fillStyle = '#ff6d00'; ctx.beginPath(); ctx.arc(x + 40, gY - h - 8, 10 + Math.sin(t * 0.02 + i) * 3, 0, Math.PI * 2); ctx.fill(); break; }
      case 'crystal': ctx.fillStyle = 'rgba(255,79,216,0.55)'; ctx.beginPath(); ctx.moveTo(x, gY); ctx.lineTo(x + 18, gY - h); ctx.lineTo(x + 36, gY); ctx.fill(); ctx.fillStyle = 'rgba(127,246,255,0.5)'; ctx.beginPath(); ctx.moveTo(x + 30, gY); ctx.lineTo(x + 44, gY - h * 0.7); ctx.lineTo(x + 58, gY); ctx.fill(); break;
    }
    ctx.restore();
  }

  // each stage's landmark: shown falling behind at the start, and coming into view at the end
  function landmark(idx, x, gY, t) {
    if (x < -420 || x > canvas.width + 420) return;
    ctx.save();
    switch (idx) {
      case 0: for (let k = 0; k < 5; k++) drawDecor('scraper', x - 180 + k * 85, gY, 260 + ((k * 3) % 5) * 70, t, k); drawDecor('sign', x + 30, gY - 240, 0, t, 0); break;
      case 1: drawDecor('scrap', x - 220, gY, 120, t, 0); drawDecor('crane', x - 60, gY, 300, t, 1); drawDecor('scrap', x + 80, gY, 150, t, 2);
        ctx.fillStyle = '#3b2a22'; ctx.fillRect(x + 20, gY - 200, 50, 200); ctx.fillStyle = 'rgba(255,109,0,0.7)'; ctx.beginPath(); ctx.arc(x + 45, gY - 40, 30 + Math.sin(t * 0.01) * 4, 0, Math.PI * 2); ctx.fill(); break;
      case 2: { const cy = Math.min(gY - 380, 170), r = 140;   // the station hangs in the sky (it's in orbit) ctx.strokeStyle = '#cfd8dc'; ctx.lineWidth = 16; ctx.beginPath(); ctx.ellipse(x, cy, r, r * 0.35, 0, 0, Math.PI * 2); ctx.stroke(); ctx.strokeStyle = '#00e5ff'; ctx.lineWidth = 3; ctx.stroke();
        ctx.fillStyle = '#90a4ae'; ctx.fillRect(x - 30, cy - 60, 60, 120); ctx.fillStyle = '#ffd740'; for (let k = 0; k < 6; k++) if (Math.floor(t / 300 + k) % 2) ctx.fillRect(x - 20 + (k % 2) * 28, cy - 50 + Math.floor(k / 2) * 34, 12, 8);
        ctx.fillStyle = '#37474f'; ctx.fillRect(x - 220, cy - 8, 440, 16); ctx.fillStyle = '#1e88e5'; ctx.fillRect(x - 260, cy - 30, 40, 60); ctx.fillRect(x + 220, cy - 30, 40, 60); break; }
      case 3: drawDecor('overpass', x - 60, gY, 110, t, 0); drawDecor('overpass', x + 180, gY, 60, t, 1); drawDecor('scraper', x - 300, gY, 380, t, 3); break;
      case 4: for (let k = 0; k < 4; k++) { ctx.save(); ctx.translate(x - 160 + k * 100, gY); ctx.rotate((k - 1.5) * 0.12); ctx.fillStyle = '#251a40'; ctx.fillRect(-35, -170 + k * 10, 70, 170 - k * 10); ctx.fillStyle = ['#00e5ff', '#ff4081', '#76ff03', '#ffd740'][k]; ctx.fillRect(-24, -150 + k * 10, 48, 40); ctx.restore(); } break;
      case 5: drawDecor('dome', x - 100, gY, 70, t, 0); drawDecor('dome', x + 30, gY, 110, t, 1); drawDecor('dome', x + 150, gY, 50, t, 2); ctx.strokeStyle = '#e0f7ff'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x + 30, gY - 110); ctx.lineTo(x + 30, gY - 190); ctx.stroke(); ctx.fillStyle = Math.sin(t * 0.008) > 0 ? '#ff1744' : '#600'; ctx.beginPath(); ctx.arc(x + 30, gY - 194, 6, 0, Math.PI * 2); ctx.fill(); break;
      case 6: ctx.fillStyle = '#1e1b28'; ctx.fillRect(x - 220, gY - 180, 440, 180); ctx.fillStyle = '#2c2838'; for (let k = 0; k < 8; k++) { ctx.beginPath(); ctx.moveTo(x - 220 + k * 55, gY - 180); ctx.lineTo(x - 220 + k * 55 + 55, gY - 180); ctx.lineTo(x - 220 + k * 55 + 55, gY - 220); ctx.fill(); }
        for (let k = 0; k < 3; k++) { ctx.fillStyle = '#3a3036'; ctx.fillRect(x - 160 + k * 120, gY - 320, 26, 140); } ctx.fillStyle = 'rgba(255,145,0,0.7)'; ctx.fillRect(x - 200, gY - 60, 400, 10); break;
      case 7: { ctx.fillStyle = '#1a0b24'; ctx.beginPath(); ctx.moveTo(x - 60, gY); ctx.lineTo(x - 30, gY - 360); ctx.lineTo(x + 30, gY - 360); ctx.lineTo(x + 60, gY); ctx.fill();
        const g = ctx.createRadialGradient(x, gY - 400, 6, x, gY - 400, 70); g.addColorStop(0, '#fff'); g.addColorStop(0.4, '#ff4fd8'); g.addColorStop(1, 'rgba(255,79,216,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, gY - 400, 70, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = 'rgba(127,246,255,0.6)'; ctx.lineWidth = 2; for (let k = 0; k < 4; k++) { ctx.beginPath(); ctx.moveTo(x, gY - 400); ctx.lineTo(x + Math.cos(t * 0.002 + k * 1.6) * 160, gY - 400 + Math.sin(t * 0.002 + k * 1.6) * 60); ctx.stroke(); } break; }
      case 8: if (window.Game.Ridge) window.Game.Ridge.drawCastle(x, gY, 0.9, t, 1); break;
    }
    ctx.restore();
  }

  function mid(t, a) {
    const gY = GROUND + a * MID - 24;
    if (gY - 1100 > 520) return;
    // where we came from, falling away behind
    landmark(R.from, 960 + (-0.18 * F.LENGTH - dist()) * MID - 250, gY, t);
    R.def.decor.forEach(([kind, f, h], i) => drawDecor(kind, midX(f), gY, h, t, i));
    // where we're going, coming into view
    landmark(R.to, 960 + (F.LENGTH - dist()) * MID - 340, gY, t);   // centre-screen as you touch down
  }

  // ---------- obstacles (same layer as the robots) ----------
  function drawObstacle(o, r, t) {
    const { x, w, top, bottom } = r;
    if (x > canvas.width + 40 || x + w < -40) return;
    ctx.save();
    switch (o.kind) {
      case 'stack': { ctx.fillStyle = '#4a3a3a'; ctx.fillRect(x, top, w, bottom - top); ctx.fillStyle = '#5c4848'; ctx.fillRect(x + w - 12, top, 12, bottom - top);
        ctx.fillStyle = '#ff1744'; for (let y = top + 18; y < Math.min(bottom, 540); y += 70) ctx.fillRect(x, y, w, 10); ctx.fillStyle = '#ffffff'; for (let y = top + 28; y < Math.min(bottom, 540); y += 70) ctx.fillRect(x, y, w, 6);
        ctx.fillStyle = '#2a2020'; ctx.fillRect(x - 6, top - 10, w + 12, 12);
        ctx.fillStyle = 'rgba(80,70,80,0.55)'; for (let k = 0; k < 5; k++) { const p = ((t * 0.03 + k * 20) % 100) / 100; ctx.beginPath(); ctx.arc(x + w / 2 - p * 60, top - 20 - p * 90, 14 + p * 28, 0, Math.PI * 2); ctx.fill(); }
        break; }
      case 'spire': case 'gantry': { ctx.strokeStyle = o.kind === 'gantry' ? '#b0bec5' : '#7c4dff'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(x, bottom); ctx.lineTo(x + w / 2, top); ctx.lineTo(x + w, bottom); ctx.stroke();
        for (let y = top + 24; y < Math.min(bottom, 540); y += 26) { const k = (y - top) / Math.max(1, bottom - top); ctx.beginPath(); ctx.moveTo(x + w / 2 - k * w / 2, y); ctx.lineTo(x + w / 2 + k * w / 2, y + 13); ctx.stroke(); }
        ctx.fillStyle = Math.floor(t / 250) % 2 ? '#ff1744' : '#ffcdd2'; ctx.beginPath(); ctx.arc(x + w / 2, top - 4, 6, 0, Math.PI * 2); ctx.fill(); break; }
      case 'billboard': { ctx.fillStyle = '#2b2140'; ctx.fillRect(x + w / 2 - 6, bottom, 12, 600); ctx.fillStyle = '#12052a'; ctx.fillRect(x, top, w, bottom - top);
        ctx.strokeStyle = ['#ff4081', '#00e5ff', '#76ff03'][Math.floor(o.x) % 3]; ctx.lineWidth = 3; ctx.strokeRect(x + 3, top + 3, w - 6, bottom - top - 6);
        ctx.fillStyle = '#fff'; ctx.font = 'bold 16px monospace'; ctx.textAlign = 'center'; ctx.fillText(['MEGA BYTE', 'HYPER 99', 'SODA PWR'][Math.floor(o.x) % 3], x + w / 2, (top + bottom) / 2 + 6); break; }
      case 'pipe': case 'jib': { const h = bottom - top; ctx.fillStyle = o.kind === 'jib' ? '#ffb300' : '#607d8b'; ctx.fillRect(x, top, w, h);
        ctx.fillStyle = 'rgba(255,255,255,0.25)'; ctx.fillRect(x, top + 4, w, 5); ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.fillRect(x, bottom - 8, w, 8);
        ctx.fillStyle = '#37474f'; for (let k = 0; k <= 3; k++) ctx.fillRect(x + k * (w - 14) / 3, top - 3, 14, h + 6);
        ctx.fillStyle = '#263238'; ctx.fillRect(x - 10, bottom, 16, 600); ctx.fillRect(x + w - 6, bottom, 16, 600);
        if (o.kind === 'pipe') { ctx.fillStyle = 'rgba(230,230,240,0.5)'; const p = ((t * 0.04) % 100) / 100; ctx.beginPath(); ctx.arc(x + w * 0.6, top - 8 - p * 40, 8 + p * 14, 0, Math.PI * 2); ctx.fill(); }
        else { ctx.strokeStyle = '#ffb300'; ctx.lineWidth = 2; for (let k = 0; k < w; k += 24) { ctx.beginPath(); ctx.moveTo(x + k, top); ctx.lineTo(x + k + 12, bottom); ctx.stroke(); } }
        break; }
      case 'satellite': case 'debris': case 'pylon': { const cx = x + w / 2, cy = (top + bottom) / 2, h = bottom - top;
        if (o.kind === 'satellite') { ctx.fillStyle = '#1e88e5'; ctx.fillRect(x, cy - h * 0.3, w * 0.35, h * 0.6); ctx.fillRect(x + w * 0.65, cy - h * 0.3, w * 0.35, h * 0.6); ctx.strokeStyle = '#90caf9'; ctx.lineWidth = 1; for (let k = 1; k < 4; k++) { ctx.beginPath(); ctx.moveTo(x + k * w * 0.35 / 4, cy - h * 0.3); ctx.lineTo(x + k * w * 0.35 / 4, cy + h * 0.3); ctx.stroke(); }
          ctx.fillStyle = '#cfd8dc'; ctx.fillRect(cx - 12, top, 24, h); ctx.fillStyle = Math.floor(t / 300) % 2 ? '#ff1744' : '#ffd740'; ctx.fillRect(cx - 3, top - 6, 6, 6); }
        else if (o.kind === 'debris') { ctx.save(); ctx.translate(cx, cy); ctx.rotate(t * 0.0015); ctx.fillStyle = '#78909c'; ctx.fillRect(-w / 2, -h / 2, w, h); ctx.fillStyle = '#455a64'; ctx.fillRect(-w / 2 + 8, -h / 2 + 8, w - 30, h - 16); ctx.restore(); }
        else { ctx.fillStyle = '#2b1640'; ctx.fillRect(x, top, w, h); ctx.fillStyle = '#ff4fd8'; for (let k = 0; k < 5; k++) ctx.fillRect(x + 8 + k * (w - 16) / 4.2, top + 6, 8, h - 12);
          ctx.strokeStyle = 'rgba(127,246,255,0.8)'; ctx.lineWidth = 2; ctx.beginPath(); for (let k = 0; k <= 10; k++) ctx.lineTo(x + k * w / 10, cy + Math.sin(t * 0.05 + k * 2) * h * 0.4); ctx.stroke(); }
        break; }
      case 'cable': { ctx.strokeStyle = '#111'; ctx.lineWidth = 8; const sway = Math.sin(t * 0.002 + o.x) * 8; ctx.beginPath(); ctx.moveTo(x + w / 2, -20); ctx.quadraticCurveTo(x + w / 2 + sway, (bottom - 20) / 2, x + w / 2, bottom - 18); ctx.stroke();
        ctx.fillStyle = '#4a148c'; ctx.fillRect(x - 6, bottom - 22, w + 12, 22); ctx.fillStyle = Math.floor(t / 200) % 2 ? '#ff4fd8' : '#7ff6ff'; ctx.beginPath(); ctx.arc(x + w / 2, bottom - 11, 6, 0, Math.PI * 2); ctx.fill(); break; }
      case 'cabinet': { ctx.save(); ctx.translate(x + w / 2, bottom); ctx.rotate(Math.sin(o.x) * 0.12); const h = bottom - top;
        ctx.fillStyle = '#251a40'; ctx.fillRect(-w / 2, -h, w, h); ctx.fillStyle = ['#00e5ff', '#ff4081', '#76ff03'][Math.floor(o.x) % 3]; ctx.fillRect(-w / 2 + 12, -h + 26, w - 24, 50);
        ctx.fillStyle = '#ffd740'; ctx.fillRect(-w / 2 + 8, -h + 6, w - 16, 14); ctx.fillStyle = '#ff1744'; ctx.beginPath(); ctx.arc(-10, -h + 96, 6, 0, Math.PI * 2); ctx.fill(); ctx.restore();
        ctx.fillStyle = 'rgba(160,220,255,0.5)'; ctx.fillRect(x - 10, (GROUND + alt()) + 2, w + 20, 3); break; }
      case 'lighthouse': { ctx.fillStyle = '#eceff1'; ctx.beginPath(); ctx.moveTo(x, bottom); ctx.lineTo(x + 10, top + 30); ctx.lineTo(x + w - 10, top + 30); ctx.lineTo(x + w, bottom); ctx.fill();
        ctx.fillStyle = '#ff1744'; for (let y = top + 60; y < Math.min(bottom, 540); y += 60) ctx.fillRect(x + 6, y, w - 12, 20);
        ctx.fillStyle = '#263238'; ctx.fillRect(x + 6, top, w - 12, 30); ctx.fillStyle = '#ffd740'; ctx.fillRect(x + 14, top + 6, w - 28, 18);
        const a = t * 0.002; ctx.fillStyle = 'rgba(255,240,170,0.18)'; ctx.beginPath(); ctx.moveTo(x + w / 2, top + 15); ctx.lineTo(x + w / 2 + Math.cos(a) * 400, top + 15 + Math.sin(a) * 60 - 40); ctx.lineTo(x + w / 2 + Math.cos(a) * 400, top + 15 + Math.sin(a) * 60 + 40); ctx.fill(); break; }
      case 'cliff': { ctx.fillStyle = '#1b1230'; ctx.beginPath(); ctx.moveTo(x, bottom); ctx.lineTo(x + 30, top + 40); ctx.lineTo(x + 90, top); ctx.lineTo(x + w - 80, top + 10); ctx.lineTo(x + w - 20, top + 60); ctx.lineTo(x + w, bottom); ctx.fill();
        ctx.fillStyle = '#2e7d32'; ctx.fillRect(x + 90, top - 6, w - 170, 8); ctx.fillStyle = 'rgba(128,216,255,0.6)'; ctx.fillRect(x + w * 0.45, top + 8, 8, Math.min(540, bottom) - top - 8); break; }
      case 'icespire': { ctx.fillStyle = '#b3e5fc'; ctx.beginPath(); ctx.moveTo(x, bottom); ctx.lineTo(x + w * 0.45, top); ctx.lineTo(x + w * 0.6, top + 40); ctx.lineTo(x + w, bottom); ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.7)'; ctx.beginPath(); ctx.moveTo(x + w * 0.45, top); ctx.lineTo(x + w * 0.5, top + 80); ctx.lineTo(x + w * 0.3, bottom); ctx.lineTo(x + w * 0.2, bottom); ctx.fill(); break; }
    }
    ctx.restore();
  }

  function bg(t) {
    if (!F.active) return F.flightBg(t);
    if (!R || R.key !== keyNow()) build();
    if (R.def.board) return boardBg(t);
    const a = alt(), gY = GROUND + a;
    sky(t, a);
    if (R.def.far === 'strata') strata(t, a); else far(t, a);
    clouds(t, a, false);
    ground(t, a);
    mid(t, a);
    R.obs.forEach(o => drawObstacle(o, rect(o, gY), t));
    // speed lines (sideways when level, slanted when climbing/diving)
    const slope = altOf(R.def.keys, prog() + 0.01) - a;
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    for (let k = 0; k < 12; k++) { const lx = ((k * 211 - t * 0.9) % 1100 + 1100) % 1100 - 70, ly = 60 + (k * 37) % 440; ctx.save(); ctx.translate(lx, ly); ctx.rotate(Math.max(-0.6, Math.min(0.6, slope * 0.02))); ctx.fillRect(0, 0, 50 + (k % 3) * 20, 2); ctx.restore(); }
  }

  function fg(t) {
    F.flightFg(t);
    if (!F.active || !R) return;
    const a = alt(), gY = GROUND + a;
    if (R.def.board) {   // blowing snow + the title card only
      ctx.fillStyle = 'rgba(255,255,255,0.75)';
      for (let k = 0; k < 40; k++) { const fx = ((k * 173 - t * (0.9 + (k % 4) * 0.3)) % 1000 + 1000) % 1000 - 20, fy = (k * 61 + t * 0.05 * (1 + k % 3)) % 520; ctx.fillRect(fx, fy, 2 + (k % 2), 2); }
    } else {
    clouds(t, a, true);
    // warnings for obstacles about to scroll in
    R.obs.forEach(o => {
      const r = rect(o, gY); if (r.x < canvas.width - 10 || r.x > canvas.width + 520) return;
      if (Math.floor(t / 180) % 2) return;
      const ground = o.h0 < 0, hang = o.h1 > 9000;
      ctx.font = 'bold 12px monospace'; ctx.textAlign = 'right'; ctx.lineWidth = 3; ctx.strokeStyle = '#14141c';
      if (ground) { const y = Math.max(40, r.top); ctx.fillStyle = '#ff9100'; ctx.beginPath(); ctx.moveTo(950, y - 4); ctx.lineTo(936, y + 10); ctx.lineTo(950, y + 24); ctx.fill(); ctx.fillRect(946, y + 10, 4, Math.min(520, r.bottom) - y - 10); ctx.strokeText('▲ CLIMB', 930, y - 2); ctx.fillText('▲ CLIMB', 930, y - 2); }
      else if (hang) { const y = Math.min(470, r.bottom); ctx.fillStyle = '#ff4fd8'; ctx.fillRect(946, 0, 4, y); ctx.strokeText('▼ STAY LOW', 930, y + 14); ctx.fillText('▼ STAY LOW', 930, y + 14); }
      else { ctx.fillStyle = '#ffd740'; ctx.fillRect(944, r.top, 6, r.bottom - r.top); ctx.strokeText('OVER / UNDER', 930, r.top - 4); ctx.fillText('OVER / UNDER', 930, r.top - 4); }
    });
    }
    // altimeter
    const meters = Math.round(40 + a * 1.6), trend = altOf(R.def.keys, prog() + 0.02) - a;
    ctx.fillStyle = 'rgba(5,3,13,0.7)'; ctx.fillRect(canvas.width - 112, 122, 100, 34);
    ctx.font = 'bold 9px monospace'; ctx.textAlign = 'left'; ctx.fillStyle = '#9ad7ff'; ctx.fillText('ALTITUDE', canvas.width - 106, 134);
    ctx.font = 'bold 14px monospace'; ctx.fillStyle = '#ffd740'; ctx.fillText(`${meters.toLocaleString()} m`, canvas.width - 106, 151);
    ctx.fillStyle = trend > 2 ? '#00e676' : trend < -2 ? '#ff4081' : '#9ad7ff'; ctx.textAlign = 'right'; ctx.fillText(trend > 2 ? '▲' : trend < -2 ? '▼' : '■', canvas.width - 18, 151);
    // route title card at take-off
    const ft = fl().t;
    if (ft < 200) {
      const k = Math.min(1, ft / 20) * Math.min(1, (200 - ft) / 30);
      ctx.globalAlpha = k; ctx.textAlign = 'center';
      ctx.font = 'italic 900 30px sans-serif'; ctx.lineWidth = 6; ctx.strokeStyle = '#14141c'; ctx.strokeText(`ROUTE: ${R.def.title}`, canvas.width / 2, 236); ctx.fillStyle = '#ff9100'; ctx.fillText(`ROUTE: ${R.def.title}`, canvas.width / 2, 236);
      ctx.font = 'bold 13px monospace'; ctx.fillStyle = '#ffd740'; ctx.strokeText(R.def.sub, canvas.width / 2, 258); ctx.fillText(R.def.sub, canvas.width / 2, 258);
      ctx.globalAlpha = 1;
    }
  }

  Sc.register(99, bg, fg);
  if (F.update) { const base = F.update; F.update = function () { const r = base.apply(this, arguments); update(); return r; }; }

  return { cpuAlt, ROUTES, state: () => R, alt: () => (R ? alt() : 0), rect, GROUND };
})();

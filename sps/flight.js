// =========================================================
// FLIGHT.JS - JETPACKS + THE JETPACK FLIGHT BETWEEN LEVELS
// * Jetpack: hold JUMP in the air to thrust. Fuel refills on the ground.
//   Pick-up version lasts 10 seconds (campaign drop + Stadium Battle power-up).
// * Level flight: after each campaign level the squad straps on jetpacks and
//   flies through the sky to the next stage - collect loot, blast drones,
//   don't drop into the clouds!
// Load AFTER game.js, scenery.js, items.js and BEFORE specials.js.
// =========================================================

window.Game.Flight = (function () {
  const SPEED = 3.2;          // auto-scroll speed during the flight
  const LENGTH = 4200;        // how far the flight goes (px) - about 20 s, long enough to enjoy the route
  const fl = { prep: null, active: false, t: 0, startX: 0, nextWave: 1, pickups: [], spawnT: 0, dronesLeft: 0, landing: 0, clouds: [], islands: [] };

  const PALETTES = [ // sky per destination stage
    ['#0b0221', '#5a0f63', '#ff3d7f'], ['#140602', '#6b2408', '#ff8a3d'], ['#02010d', '#1a1150', '#4527a0'],
    ['#05011a', '#3a0a5c', '#ff2e88'], ['#05010a', '#1f3a1a', '#76ff03'], ['#02040f', '#0d3b66', '#80d8ff'], ['#0b0b0f', '#3e1a00', '#ff6f00'],
    ['#07020f', '#2a0a3d', '#ff4fd8'], ['#141b26', '#3d4f63', '#b0c4d8']
  ];
  const stageOf = nw => (window.Game.stageForWave ? window.Game.stageForWave(nw) : (nw - 1) % PALETTES.length);
  // the trip off the Whiteout Ridge is a snowboard run, not a flight
  const boardTrip = nw => !!nw && window.Game.stageForWave && window.Game.stageForWave(nw) === 7 && window.Game.stageForWave(nw - 1) === 8;
  const boardNow = () => boardTrip(fl.prep ? fl.prep.nextWave : (fl.active ? fl.nextWave : 0));
  // the trip off the Neon Highway is a dirtbike race (trail.js): the racks hold helmets
  const trailNow = () => !!(fl.prep && window.Game.Trail && window.Game.Trail.isTrip(fl.prep.nextWave));

  // ---------------- JETPACK ----------------
  function give(p, frames) {
    p.jetpack = true;
    p.board = isFinite(frames) ? false : boardNow();   // trip gear: a snowboard off the ridge
    p.jetTimer = frames;           // Infinity during the level flight
    p.jetFuel = 100;
  }
  function take(p) { p.jetpack = false; p.board = false; p.jetOn = false; p.jetTimer = 0; }

  // called every frame for each squad fighter, before their height physics
  function thrust(p, inp) {
    if (p.board) { p.jetOn = false; return; }   // boards don't fly: JUMP is a normal jump (an ollie)
    const boots = !p.jetpack && p.legId === 'jetBoots';
    if (!p.jetpack && !boots) { p.jetOn = false; return; }
    if (p.jetFuel === undefined) p.jetFuel = 100;
    if (p.jetpack && isFinite(p.jetTimer)) {
      p.jetTimer--;
      if (p.jetTimer === 120) addPopup(p.x, p.y - 110, 'JETPACK LOW!', '#ff9100');
      if (p.jetTimer <= 0) { take(p); addPopup(p.x, p.y - 100, 'JETPACK BURNED OUT', '#ff9100'); return; }
    }
    let want = !!(inp && inp.jumpHeld);
    if (p.isCpu) {
      // CPU pilots: hold altitude near their target, and fly over pits
      let alt = 0;
      if (fl.active) {
        const d = enemies.filter(e => e.isDrone && e.hp > 0).sort((a, b) => Math.abs(a.x - p.x) - Math.abs(b.x - p.x))[0];
        alt = d ? d.z : 110;
        if (window.Game.Journey) alt = window.Game.Journey.cpuAlt(p, alt);   // steer over / under route obstacles
      } else if (window.Game.mode === 'battle' && window.Game.Battle) {
        const A = window.Game.Battle.state.arena;
        alt = (p.x < A.PL + 30 || p.x > A.PR - 30) ? 80 : 0; // fly home when knocked off
      }
      else if (pitGaps.some(g => p.x > g.x - 70 && p.x < g.x + g.w + 40)) alt = 50;
      want = (p.z || 0) < alt;
    }
    p.jetOn = false;
    if (want && p.jetFuel > 0 && !p.ridingTarget && !(p.knockdownTimer > 0)) {
      const ceiling = fl.active ? 230 : (boots ? 190 : 240);
      p.vz = Math.min((p.vz || 0) + (boots ? 1.1 : 1.3), (p.z || 0) > ceiling ? 0 : (boots ? 4.2 : 5.2));
      if ((p.z || 0) <= 0) p.z = 0.5;
      if (!fl.active) p.jetFuel -= boots ? 0.75 : 0.55;
      p.jetOn = true;
      if (p.falling) p.falling = 0; // battle: pull out of a fall
      if (Math.random() < 0.6) addSparks(boots ? p.x : p.x - p.facing * 12, boots ? p.y - p.z + 4 : p.y - p.z - 20, Math.random() < 0.5 ? '#ffd740' : '#ff6d00', 1);
      if ((fl.t + (p.slot || 0) * 3) % 10 === 0) window.Game.Sound.jet && window.Game.Sound.jet();
    } else if ((p.z || 0) <= 0.5) {
      p.jetFuel = Math.min(100, (p.jetFuel || 0) + 0.8);
    }
  }

  function drawJetpack(f, time) {
    if (f.legId === 'jetBoots' && !f.jetpack && f.isSquad && f.hp > 0 && (f.jetFuel ?? 100) < 99) {
      const w = 30, x = f.x - cameraX - w / 2, y = f.y - (f.z || 0) + 8;
      ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillRect(x, y, w, 3);
      ctx.fillStyle = f.jetFuel > 30 ? '#ff9100' : '#ff1744'; ctx.fillRect(x, y, w * f.jetFuel / 100, 3);
    }
    if (!f.jetpack || f.hp <= 0) return;
    if (f.board) return drawBoard(f, time);
    if (trailNow()) return drawHelmetOn(f);
    const s = f.isBoss ? 1.55 : 1;
    const crawl = f.legId === 'ripped' ? 28 : 0;
    const sx = f.x - cameraX - (f.facing || 1) * 13 * s;
    const sy = f.y - (f.z || 0) - 66 * s + crawl;
    ctx.save(); ctx.translate(sx, sy);
    // flames
    if (f.jetOn) {
      for (const ox of [-5, 5]) {
        const len = 16 + Math.random() * 14;
        const g = ctx.createLinearGradient(0, 30, 0, 30 + len);
        g.addColorStop(0, '#ffffff'); g.addColorStop(0.3, '#ffd740'); g.addColorStop(1, 'rgba(255,23,68,0)');
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.moveTo(ox - 4, 30); ctx.lineTo(ox + 4, 30); ctx.lineTo(ox, 30 + len); ctx.closePath(); ctx.fill();
      }
    }
    // twin tanks
    ctx.fillStyle = '#546e7a'; ctx.strokeStyle = '#ff9100'; ctx.lineWidth = 1.5;
    ctx.fillRect(-10, 0, 9, 26); ctx.strokeRect(-10, 0, 9, 26);
    ctx.fillRect(1, 0, 9, 26); ctx.strokeRect(1, 0, 9, 26);
    ctx.fillStyle = '#ff9100'; ctx.fillRect(-10, 6, 20, 4);
    ctx.fillStyle = '#263238'; ctx.fillRect(-8, 26, 5, 5); ctx.fillRect(3, 26, 5, 5);
    ctx.restore();
    // fuel gauge (pick-up jetpacks only)
    if (isFinite(f.jetTimer) && f.isSquad) {
      const w = 34, x = f.x - cameraX - w / 2, y = f.y - (f.z || 0) - 104 * s + crawl;
      ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillRect(x, y, w, 4);
      ctx.fillStyle = f.jetFuel > 30 ? '#ff9100' : '#ff1744'; ctx.fillRect(x, y, w * f.jetFuel / 100, 4);
      ctx.fillStyle = '#ffd740'; ctx.fillRect(x, y + 5, w * Math.min(1, f.jetTimer / 600), 2);
    }
  }

  // ---------------- SNOWBOARD ----------------
  const BOARD_COLS = ['#00e5ff', '#ff4081', '#76ff03', '#ffd740'];
  function boardShape(len, col, edge) {
    ctx.fillStyle = col; ctx.strokeStyle = edge; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(-len / 2 + 6, -4); ctx.lineTo(len / 2 - 6, -4); ctx.quadraticCurveTo(len / 2 + 4, -4, len / 2 + 2, -10);
    ctx.lineTo(len / 2 - 2, 3); ctx.lineTo(-len / 2 + 2, 3); ctx.lineTo(-len / 2 - 2, -10); ctx.quadraticCurveTo(-len / 2 - 4, -4, -len / 2 + 6, -4); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.75)'; ctx.fillRect(-len / 4, -2, len / 2, 2);
  }
  function drawBoard(f, time) {
    const crawl = f.legId === 'ripped' ? 2 : 0;
    const sx = f.x - cameraX, sy = f.y - (f.z || 0) + 3 + crawl, air = (f.z || 0) > 2;
    ctx.save(); ctx.translate(sx, sy);
    ctx.scale(f.facing || 1, 1);
    ctx.rotate(air ? Math.max(-0.5, Math.min(0.5, -(f.vz || 0) * 0.04)) : Math.sin(time * 0.01 + (f.slot || 0)) * 0.04);
    boardShape(66, BOARD_COLS[(f.slot || 0) % 4], f.neonColor || '#fff');
    ctx.restore();
    // powder spray off the tail while riding
    if (!air && fl.active && Math.random() < 0.5) addSparks(f.x - (f.facing || 1) * 30, f.y - 2, '#ffffff', 1);
  }

  // ---------------- DIRTBIKE HELMET (for the Coastal Trail race) ----------------
  function drawHelmet(x, y, s) {
    ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
    ctx.fillStyle = '#ff6d00'; ctx.strokeStyle = '#15171c'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(-12, 6); ctx.quadraticCurveTo(-14, -14, 2, -15); ctx.quadraticCurveTo(15, -14, 14, 0); ctx.lineTo(18, 4); ctx.lineTo(8, 6); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#0b1a22'; ctx.fillRect(1, -6, 11, 7);
    ctx.fillStyle = '#ffd740'; ctx.fillRect(-11, -4, 10, 3);
    ctx.beginPath(); ctx.moveTo(-6, -15); ctx.lineTo(10, -17); ctx.lineTo(16, -12); ctx.lineTo(0, -12); ctx.closePath(); ctx.fillStyle = '#ff9100'; ctx.fill(); ctx.stroke();   // peak
    ctx.restore();
  }
  function drawHelmetOn(f) { drawHelmet(f.x - cameraX + (f.facing || 1) * 2, f.y - (f.z || 0) - 62 * (f.isBoss ? 1.55 : 1), 1); }

  // ---------------- STAGE CLEAR: JETPACK RACK ----------------
  // When a stage is cleared a row of jetpacks appears on stands across the floor, one per robot still in the game.
  // Walk through one to strap it on. The flight launches once every remaining robot has a jetpack.
  const AUTO_LAUNCH = 60 * 30;   // safety net: if someone never grabs theirs (controller asleep), launch after 30 s anyway
  const remaining = () => squad.filter(p => p.hp > 0 || p.downed);
  function prepare(nextWave) {
    const who = remaining();
    enemies = []; projectiles = []; incomingMissiles = [];
    zoneLockX = Math.max(zoneLockX, cameraX + canvas.width);
    const n = Math.max(1, who.length);
    // a diagonal line across the lanes, ahead of where the squad is standing
    const startX = Math.min(cameraX + canvas.width - 140 - (n - 1) * 95, Math.max(cameraX + 360, who.reduce((a, p) => Math.max(a, p.x), 0) + 160));
    const racks = [];
    who.forEach((p, i) => {
      const want = { x: startX + i * 95, y: n === 1 ? 375 : 285 + i * (190 / (n - 1)) };
      racks.push(Object.assign(safeSpot(want.x, want.y, racks), { taken: null, pop: 0 }));
    });
    fl.prep = { nextWave, t: 0, racks, launch: 0 };
    window.Game.Sound.powerup();
  }
  // nearest spot to (x, y) that isn't on a trap, a pit, a stage machine or another jetpack stand
  function unsafe(x, y, placed) {
    if (floorTraps.some(tr => Math.hypot(tr.x - x, (tr.y - y) * 1.2) < 75)) return true;
    if (pitGaps.some(g => x > g.x - 50 && x < g.x + g.w + 50)) return true;
    const L = window.Game.Levels; if (L && L.dangerAt && L.dangerAt(x, y)) return true;
    if (placed.some(r => Math.hypot(r.x - x, r.y - y) < 70)) return true;
    return x < cameraX + 60 || x > cameraX + canvas.width - 60;
  }
  function safeSpot(x, y, placed) {
    if (!unsafe(x, y, placed)) return { x, y };
    let best = null, bd = Infinity;
    for (let yy = 285; yy <= 475; yy += 19) for (let dx = -360; dx <= 360; dx += 20) {
      const xx = x + dx; if (unsafe(xx, yy, placed)) continue;
      const d = Math.abs(dx) + Math.abs(yy - y) * 1.5;
      if (d < bd) { bd = d; best = { x: xx, y: yy }; }
    }
    return best || { x, y };
  }
  function rackFor(p) {
    if (!fl.prep || p.jetpack || fl.prep.launch) return null;
    const free = fl.prep.racks.filter(r => !r.taken);
    // CPUs head for the closest free rack (humans can grab any of them)
    return free.sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y))[0] || null;
  }
  function updatePrep() {
    const P = fl.prep; P.t++;
    const who = remaining();
    who.forEach(p => {
      if (p.downed) { p.downed = false; p.hp = Math.max(p.hp, Math.round(p.maxHp * 0.5)); }
      if (p.jetpack) return;
      const r = P.racks.find(r => !r.taken && Math.abs(r.x - p.x) < 42 && Math.abs(r.y - p.y) < 34 && (p.z || 0) < 50);
      if (r) {
        r.taken = p; r.pop = 1;
        p.carrying = null; p.carryingItem = null;
        give(p, Infinity);
        addPopup(p.x, p.y - 120, `${p.label} READY!`, p.neonColor || '#ffd740');
        addSparks(p.x, p.y - 60, '#ffd740', 14);
        window.Game.Sound.powerup();
      }
    });
    if (!P.launch && P.t > AUTO_LAUNCH) who.forEach(p => { if (!p.jetpack) { give(p, Infinity); const r = P.racks.find(r => !r.taken); if (r) r.taken = p; } });
    if (!P.launch && who.length && who.every(p => p.jetpack)) { P.launch = 1; addPopup(cameraX + canvas.width / 2, 230, boardNow() ? 'EVERYONE READY — DROP IN!' : 'EVERYONE READY — LIFT OFF!', '#ff9100'); window.Game.Sound.jet && window.Game.Sound.jet(); }
    if (P.launch && ++P.launch > 60) { fl.prep = null; wave = P.nextWave; start(P.nextWave); }
  }
  function drawPrep(time) {
    const P = fl.prep; if (!P) return;
    // jetpacks on their stands
    P.racks.forEach((r, i) => {
      const sx = r.x - cameraX, sy = r.y;
      if (r.pop > 0 && r.pop < 30) { r.pop++; ctx.strokeStyle = `rgba(255,215,64,${1 - r.pop / 30})`; ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(sx, sy, 20 + r.pop * 2, 7 + r.pop * 0.6, 0, 0, 7); ctx.stroke(); }
      // stand + glowing pad
      ctx.fillStyle = 'rgba(0,0,0,0.45)'; ctx.beginPath(); ctx.ellipse(sx, sy + 2, 26, 8, 0, 0, 7); ctx.fill();
      ctx.strokeStyle = r.taken ? 'rgba(0,230,118,0.5)' : (Math.floor(time / 200 + i) % 2 ? '#ffd740' : '#ff9100'); ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(sx, sy, 24, 7, 0, 0, 7); ctx.stroke();
      ctx.fillStyle = '#37474f'; ctx.fillRect(sx - 3, sy - 58, 6, 58); ctx.fillRect(sx - 14, sy - 60, 28, 5);
      if (r.taken) return;
      const bob = Math.sin(time * 0.005 + i) * 3;
      if (trailNow()) { drawHelmet(sx, sy - 74 + bob, 1.4); const ay3 = sy - 112 + Math.abs(Math.sin(time * 0.006 + i)) * -8; ctx.fillStyle = '#ffd740'; ctx.beginPath(); ctx.moveTo(sx - 9, ay3); ctx.lineTo(sx + 9, ay3); ctx.lineTo(sx, ay3 + 11); ctx.closePath(); ctx.fill(); return; }
      if (boardNow()) {   // a snowboard stood up on its stand
        ctx.save(); ctx.translate(sx, sy - 60 + bob); ctx.rotate(-Math.PI / 2 + 0.12); boardShape(70, BOARD_COLS[i % 4], '#ffffff'); ctx.restore();
        const ay2 = sy - 112 + Math.abs(Math.sin(time * 0.006 + i)) * -8;
        ctx.fillStyle = '#ffd740'; ctx.beginPath(); ctx.moveTo(sx - 9, ay2); ctx.lineTo(sx + 9, ay2); ctx.lineTo(sx, ay2 + 11); ctx.closePath(); ctx.fill();
        return;
      }
      ctx.save(); ctx.translate(sx, sy - 86 + bob);
      ctx.fillStyle = '#546e7a'; ctx.strokeStyle = '#ff9100'; ctx.lineWidth = 1.5;
      ctx.fillRect(-12, 0, 11, 30); ctx.strokeRect(-12, 0, 11, 30); ctx.fillRect(1, 0, 11, 30); ctx.strokeRect(1, 0, 11, 30);
      ctx.fillStyle = '#ff9100'; ctx.fillRect(-12, 7, 24, 5);
      ctx.fillStyle = '#263238'; ctx.fillRect(-9, 30, 6, 6); ctx.fillRect(3, 30, 6, 6);
      ctx.restore();
      // bouncing arrow
      const ay = sy - 112 + Math.abs(Math.sin(time * 0.006 + i)) * -8;
      ctx.fillStyle = '#ffd740'; ctx.beginPath(); ctx.moveTo(sx - 9, ay); ctx.lineTo(sx + 9, ay); ctx.lineTo(sx, ay + 11); ctx.closePath(); ctx.fill();
    });
  }
  function drawPrepBanner(time) {
    const P = fl.prep; if (!P) return;
    const k = Math.min(1, P.t / 14), w = canvas.width;
    ctx.save();
    ctx.fillStyle = `rgba(5,3,13,${0.72 * k})`; ctx.fillRect(0, 112, w, 76);
    ctx.fillStyle = '#ffd740'; ctx.fillRect(0, 112, w * k, 3); ctx.fillRect(w * (1 - k), 185, w * k, 3);
    ctx.textAlign = 'center';
    const s = P.t < 14 ? 1.6 - 0.6 * (P.t / 14) : 1;
    ctx.translate(w / 2, 152); ctx.scale(s, s);
    ctx.font = 'italic 900 38px sans-serif'; ctx.lineWidth = 7; ctx.strokeStyle = '#14141c';
    ctx.strokeText(`STAGE ${P.nextWave - 1} CLEAR!`, 0, 0); ctx.fillStyle = '#00e676'; ctx.fillText(`STAGE ${P.nextWave - 1} CLEAR!`, 0, 0);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    const who = remaining(), have = who.filter(p => p.jetpack).length;
    ctx.font = 'bold 14px monospace'; ctx.fillStyle = '#ffd740';
    const bd = boardNow();
    const tr = trailNow();
    const msg = P.launch ? (tr ? 'START YOUR ENGINES!' : bd ? 'DROP IN!' : 'LIFT OFF!') : (Math.floor(time / 400) % 2 ? (tr ? 'GRAB A HELMET — DIRTBIKE RACE TO THE NEXT STAGE!' : bd ? 'GRAB A SNOWBOARD TO RIDE DOWN THE MOUNTAIN!' : 'GRAB A JETPACK TO FLY TO THE NEXT STAGE!') : `${tr ? 'HELMETS' : bd ? 'SNOWBOARDS' : 'JETPACKS'}: ${have} / ${who.length}`);
    ctx.fillText(msg, w / 2, 178);
    // next level's password, small in the right end of the banner
    const pw = window.Game.mode === 'arena' && window.Game.Passwords ? window.Game.Passwords.codeFor(P.nextWave) : null;
    if (pw && k >= 1) {
      ctx.textAlign = 'right'; ctx.font = 'bold 9px monospace'; ctx.fillStyle = '#6f7a8a'; ctx.fillText('PASSWORD', w - 16, 140);
      ctx.font = 'bold 16px monospace'; ctx.fillStyle = '#9fb0c8'; ctx.fillText(pw.split('').join(' '), w - 16, 160);
      ctx.textAlign = 'center';
    }
    if (!P.launch && P.t > AUTO_LAUNCH - 300) { ctx.fillStyle = '#ff9100'; ctx.fillText(`AUTO LAUNCH IN ${Math.ceil((AUTO_LAUNCH - P.t) / 60)}`, w / 2, 206); }
    ctx.restore();
  }
  // rack sits on the floor (under the robots); the banner goes on top of everything
  const L = window.Game.Levels;
  if (L && L.drawUnder) { const baseUnder = L.drawUnder; L.drawUnder = function (t) { baseUnder.apply(this, arguments); if (fl.prep) drawPrep(t); }; }
  const Sc = window.Game.Scenery;
  if (Sc && Sc.drawForeground) { const baseFg = Sc.drawForeground; Sc.drawForeground = function (t) { baseFg.apply(this, arguments); if (fl.prep) drawPrepBanner(t); }; }

  // ---------------- LEVEL-TO-LEVEL FLIGHT ----------------
  function start(nextWave) {
    if (window.Game.Trail && window.Game.Trail.isTrip(nextWave)) { fl.prep = null; fl.active = false; window.Game.Trail.start(nextWave); return; }
    fl.prep = null; fl.active = true; fl.t = 0; fl.nextWave = nextWave; fl.landing = 0; fl.flightNo = (fl.flightNo || 0) + 1;
    fl.startX = cameraX;
    fl.spawnT = 140; fl.pickups = [];
    enemies = []; projectiles = []; powerups = []; barrels = []; pitGaps = []; floorTraps = []; droppedLimbs = []; incomingMissiles = [];
    if (window.Game.Props) window.Game.Props.reset();
    if (window.Game.Levels) window.Game.Levels.setup(-1, 0, { hazards: false });
    levelWidth = cameraX + LENGTH + 2000;
    zoneLockX = cameraX + canvas.width;
    squad.forEach((p, i) => {
      if (p.hp <= 0 && !p.downed) return;
      p.downed = false; if (p.hp <= 0) p.hp = Math.round(p.maxHp * 0.5);
      p.carrying = null; p.carryingItem = null;
      if (p.ridingTarget) { p.ridingTarget.headRider = null; p.ridingTarget = null; }
      give(p, Infinity);
      p.x = cameraX + 160 + (i % 2) * 70; p.y = 290 + i * 50; p.z = p.board ? 40 : 130; p.vz = 3;
    });
    if (boardTrip(nextWave)) { fl.spawnT = 1e9; fl.pickups = []; if (window.Game.Sound) window.Game.Sound.startMusic(8); return; }   // journey.js lays out the slope
    // loot: arcs of scrap coins + a few goodies
    for (let x = cameraX + 900; x < cameraX + LENGTH; x += 260) {
      const lane = 280 + Math.random() * 190, base = 70 + Math.random() * 120;
      for (let k = 0; k < 5; k++) fl.pickups.push({ id: 'scrapCoin', x: x + k * 34, y: lane, z: base + Math.sin(k / 4 * Math.PI) * 50, bob: Math.random() * 6 });
      if (Math.random() < 0.35) fl.pickups.push({ id: ['repairKit', 'energyCell', 'sodaCan', 'turboBolt'][Math.floor(Math.random() * 4)], x: x + 120, y: 280 + Math.random() * 190, z: 90 + Math.random() * 120, bob: 0 });
    }
    window.Game.Sound.overdrive();
    if (window.Game.Sound) window.Game.Sound.startMusic(8);
    // (the route title card from journey.js announces the trip)
  }

  function spawnDrones() {
    const n = 2 + Math.min(3, Math.floor(fl.nextWave / 2));
    for (let i = 0; i < n; i++) {
      const d = createFighter({ isSquad: false, x: cameraX + canvas.width + 60 + i * 70, y: 270 + Math.random() * 210, headId: 'visor', armId: 'laserBlaster', torsoId: 'synth', legId: 'hover', neonColor: '#ff1744' });
      Object.assign(d, { isDrone: true, hp: 24 + fl.nextWave * 4, z: 60 + Math.random() * 170, vz: 0, facing: -1, shootT: 50 + Math.random() * 80, bob: Math.random() * 6 });
      d.maxHp = d.hp;
      enemies.push(d);
    }
  }

  // drones skip the normal enemy AI (called from updateEnemiesAndScroll)
  function updateDrone(e) {
    e.bob += 0.06;
    const living = squad.filter(p => p.hp > 0 && !p.downed);
    const tg = living.sort((a, b) => Math.abs(a.x - e.x) - Math.abs(b.x - e.x))[0];
    // ride along with the camera, drift toward players
    e.x += SPEED * 0.75;
    if (e.x > cameraX + canvas.width - 60) e.x -= 2.5;
    if (tg) {
      e.y += Math.sign(tg.y - e.y) * 0.9;
      e.z += Math.sign(tg.z - e.z) * 0.8 + Math.sin(e.bob) * 0.6;
      e.facing = tg.x < e.x ? -1 : 1;
      if (--e.shootT <= 0) {
        e.shootT = 130 + Math.random() * 90;
        window.Game.Sound.laser();
        projectiles.push({ fromSquad: false, owner: e, kind: 'laser', isHigh: false, x: e.x + e.facing * 26, y: e.y - e.z - 22, vx: e.facing * 8, vy: ((tg.y - tg.z) - (e.y - e.z)) * 0.012, dmg: 6, color: '#ff1744', life: 90 });
      }
    }
    if (e.hitFlash > 0) e.hitFlash--;
    if (e.knockdownTimer > 0) e.knockdownTimer--;
    if (e.stunned > 0) e.stunned--;
    e.z = Math.max(30, Math.min(260, e.z));
    if (e.x < cameraX - 120) e.hp = 0; // left behind
    return true;
  }

  function drawDrone(e, time) {
    const sx = e.x - cameraX, sy = e.y - e.z - 30;
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath(); ctx.ellipse(sx, e.y, 22, 6, 0, 0, Math.PI * 2); ctx.fill();
    ctx.save(); ctx.translate(sx, sy); ctx.scale(e.facing || -1, 1);
    // rotor blur
    ctx.fillStyle = 'rgba(200,200,255,0.25)';
    ctx.beginPath(); ctx.ellipse(0, -20, 30, 4, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#b0bec5'; ctx.lineWidth = 2;
    ctx.beginPath(); const a = time * 0.06; ctx.moveTo(-Math.cos(a) * 28, -20); ctx.lineTo(Math.cos(a) * 28, -20); ctx.stroke();
    ctx.fillStyle = '#37474f'; ctx.fillRect(-2, -20, 4, 8);
    // body
    const flash = e.hitFlash > 0;
    ctx.fillStyle = flash ? '#fff' : '#263238'; ctx.strokeStyle = '#ff1744'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(0, 0, 20, 12, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = Math.floor(time / 200) % 2 ? '#ff1744' : '#ff8a80';
    ctx.beginPath(); ctx.arc(9, -1, 5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#90a4ae'; ctx.fillRect(14, 4, 12, 4); // gun
    ctx.restore();
    // hp
    ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillRect(sx - 18, sy - 34, 36, 4);
    ctx.fillStyle = '#ff4081'; ctx.fillRect(sx - 18, sy - 34, 36 * Math.max(0, e.hp / e.maxHp), 4);
  }

  function applyFlightPickup(pu, p) {
    window.Game.Sound.powerup();
    addSparks(pu.x, pu.y - pu.z - 20, '#ffd740', 10);
    if (pu.id === 'scrapCoin') { teamScore += 50; p.points = (p.points || 0) + 50; }
    else if (pu.id === 'repairKit') { p.hp = Math.min(p.maxHp, p.hp + 50); addPopup(p.x, p.y - p.z - 100, 'REPAIR KIT +50HP', '#00e676'); }
    else if (pu.id === 'energyCell') { overdriveCharge = Math.min(100, overdriveCharge + 35); p.specialCharge = Math.min(100, (p.specialCharge || 0) + 40); addPopup(p.x, p.y - p.z - 100, 'ENERGY CELL!', '#00e5ff'); }
    else if (pu.id === 'sodaCan') { p.hp = Math.min(p.maxHp, p.hp + 20); }
    else if (pu.id === 'turboBolt') { p.warpTimer = 360; addPopup(p.x, p.y - p.z - 100, 'TURBO BOLT!', '#ffd740'); }
  }

  function update() {
    if (fl.prep && !fl.active) { if (window.Game.mode === 'arena') updatePrep(); else fl.prep = null; return; }
    if (!fl.active) return;
    fl.t++;
    // auto-scroll
    cameraX += SPEED;
    zoneLockX = cameraX + canvas.width;
    missileTimer = 9999;
    const living = squad.filter(p => p.hp > 0);
    living.forEach(p => {
      if (!p.ridingTarget) p.x += SPEED;                              // the squad flies with the scroll
      if (p.x < cameraX + 70) p.x = cameraX + 70;
      if (p.x > cameraX + canvas.width - 60) p.x = cameraX + canvas.width - 60;
      if (p.downed) { p.downed = false; p.hp = 20; }                // nobody dies in transit
      if (p.hp < 20) p.hp = 20;
      // (no auto-rescue bounce any more: sink to the bottom and you just skim along it - fly low for coins)
    });
    // drones arrive in waves
    if (fl.landing === 0 && --fl.spawnT <= 0 && cameraX - fl.startX < LENGTH - 500) { spawnDrones(); fl.spawnT = 260 + Math.random() * 120; }
    // ground drops from drones become floating pick-ups
    powerups.forEach(pu => fl.pickups.push({ id: pu.id, x: pu.x, y: pu.y, z: 120, bob: 0 }));
    powerups = [];
    // collect
    for (let i = fl.pickups.length - 1; i >= 0; i--) {
      const pu = fl.pickups[i]; pu.bob += 0.08;
      const p = living.find(q => Math.abs(q.x - pu.x) < 30 && Math.abs(q.y - pu.y) < 34 && Math.abs((q.z || 0) + 40 - pu.z) < 50);
      if (p) { applyFlightPickup(pu, p); fl.pickups.splice(i, 1); }
      else if (pu.x < cameraX - 60) fl.pickups.splice(i, 1);
    }
    // landing
    if (cameraX - fl.startX >= LENGTH && fl.landing === 0) {
      fl.landing = 1;
      enemies = enemies.filter(e => !e.isDrone);
      addPopup(cameraX + canvas.width / 2, 200, 'LANDING ZONE AHEAD!', '#00e676');
    }
    if (fl.landing > 0 && ++fl.landing > 90) land();
  }

  function land() {
    fl.active = false;
    enemies = []; projectiles = [];
    squad.forEach(take);
    setupLevel(fl.nextWave);
    squad.forEach((p, i) => { if (p.hp > 0 || p.downed) { p.x = 140 + (i % 2) * 75; p.y = 280 + i * 52; p.z = 200; p.vz = 0; p.invulnTimer = Math.max(p.invulnTimer || 0, 90); } });
    window.Game.Sound.slam();
  }

  // ---------------- flight scenery ----------------
  function flightBg(t) {
    const pal = PALETTES[stageOf(fl.nextWave)] || PALETTES[0];
    const g = ctx.createLinearGradient(0, 0, 0, 520);
    g.addColorStop(0, pal[0]); g.addColorStop(0.55, pal[1]); g.addColorStop(1, pal[2]);
    ctx.fillStyle = g; ctx.fillRect(0, 0, canvas.width, 520);
    drawTwinklingStars(t, 0.05);
    // big sun / planet
    const px = 760 - ((cameraX - fl.startX) * 0.03) % 300;
    const sg = ctx.createRadialGradient(px, 120, 10, px, 120, 90);
    sg.addColorStop(0, '#fff8e1'); sg.addColorStop(0.5, pal[2]); sg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = sg; ctx.beginPath(); ctx.arc(px, 120, 90, 0, Math.PI * 2); ctx.fill();
    // floating islands
    const r = window.Game.Scenery.seeded(21);
    for (let k = 0; k < 6; k++) {
      const base = k * 360 + r() * 100, w = 90 + r() * 90, iy = 120 + r() * 120;
      const ix = ((base - (cameraX - fl.startX) * 0.35) % 2160 + 2160) % 2160 - 200;
      ctx.fillStyle = 'rgba(20,10,40,0.85)';
      ctx.beginPath(); ctx.moveTo(ix, iy); ctx.lineTo(ix + w, iy); ctx.lineTo(ix + w * 0.75, iy + 26); ctx.lineTo(ix + w * 0.5, iy + 60); ctx.lineTo(ix + w * 0.25, iy + 28); ctx.closePath(); ctx.fill();
      ctx.fillStyle = pal[2]; ctx.globalAlpha = 0.7; ctx.fillRect(ix, iy - 3, w, 4); ctx.globalAlpha = 1;
      // little waterfall
      if (k % 2 === 0) { ctx.fillStyle = 'rgba(128,216,255,0.45)'; ctx.fillRect(ix + w * 0.6, iy + 4, 4, 70 + Math.sin(t * 0.01 + k) * 6); }
      // neon tower on some islands
      if (k % 3 === 1) { ctx.fillStyle = '#12052a'; ctx.fillRect(ix + w * 0.4, iy - 50, 16, 48); ctx.fillStyle = Math.sin(t * 0.006 + k) > 0 ? '#ff4081' : '#00e5ff'; ctx.fillRect(ix + w * 0.4 + 5, iy - 46, 6, 6); }
    }
    // cloud bands
    for (let layer = 0; layer < 3; layer++) {
      const speed = 0.5 + layer * 0.45, y = 330 + layer * 70, a = 0.25 + layer * 0.2;
      ctx.fillStyle = layer === 2 ? `rgba(255,255,255,${a})` : `rgba(255,200,255,${a})`;
      for (let k = 0; k < 9; k++) {
        const cx = ((k * 170 - (cameraX - fl.startX) * speed) % 1530 + 1530) % 1530 - 150;
        ctx.beginPath(); ctx.ellipse(cx, y, 110, 26 + layer * 6, 0, 0, Math.PI * 2); ctx.ellipse(cx + 60, y - 14, 60, 20, 0, 0, Math.PI * 2); ctx.fill();
      }
    }
    // speed lines
    ctx.fillStyle = 'rgba(255,255,255,0.25)';
    for (let k = 0; k < 14; k++) {
      const lx = ((k * 211 - t * 0.9) % 1100 + 1100) % 1100 - 70, ly = 60 + (k * 37) % 440;
      ctx.fillRect(lx, ly, 50 + (k % 3) * 20, 2);
    }
  }

  function flightFg(t) {
    // floating pick-ups + drones
    fl.pickups.forEach(pu => {
      const sx = pu.x - cameraX;
      if (sx < -40 || sx > canvas.width + 40) return;
      window.Game.Items.drawItemSprite({ id: pu.id, color: '#ffd740', bob: pu.bob }, sx, pu.y - pu.z - 10 + Math.sin(pu.bob) * 4, t, 0);
    });
    // progress + hint
    const prog = Math.min(1, (cameraX - fl.startX) / LENGTH);
    const w = 360, x = canvas.width / 2 - w / 2, y = 96;
    ctx.fillStyle = 'rgba(5,3,13,0.75)'; ctx.fillRect(x - 6, y - 16, w + 12, 30);
    ctx.fillStyle = '#ff9100'; ctx.fillRect(x, y, w * prog, 6);
    ctx.strokeStyle = '#ffd740'; ctx.lineWidth = 1.5; ctx.strokeRect(x, y, w, 6);
    ctx.fillStyle = '#ffd740'; ctx.font = 'bold 10px monospace'; ctx.textAlign = 'center';
    const next = window.Game.STAGE_NAMES[stageOf(fl.nextWave)];
    ctx.fillText(boardTrip(fl.nextWave) ? `SNOWBOARD → ${next}   (JUMP = OLLIE · UP/DOWN = CARVE)` : `JETPACK FLIGHT → ${next}   (HOLD JUMP TO FLY)`, canvas.width / 2, y - 4);
    ctx.fillStyle = '#fff'; ctx.fillRect(x + w * prog - 3, y - 3, 6, 12);
  }

  window.Game.Scenery.register(99, flightBg, flightFg);

  return { boardTrip, stageOf, start, prepare, rackFor, give, take, thrust, drawJetpack, updateDrone, drawDrone, update, flightBg, flightFg, LENGTH, SPEED, PALETTES, get active() { return fl.active; }, get preparing() { return !!fl.prep; }, state: fl };
})();

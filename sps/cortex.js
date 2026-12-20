// =========================================================
// CORTEX.JS - FINAL LEVEL 8: CORTEX CORE  +  THE CORTEX BOSS
// Zone 1-2: brain lab, normal enemies.  Zone 3: THE CORTEX.
//   PHASE 1 - THE TANK: a giant brain in a glass tank, shielded by 2 GUARD MACHINES.
//             Smash the guards, then crack the glass. Tank fires psychic rings
//             (JUMP over them), brain lightning, and sends minions.
//   PHASE 2 - THE BODY: the glass shatters and the brain climbs onto a scrap frame.
//             It GRABS players and RIPS OFF their arms/legs to build itself a body.
//             Every stolen part makes it stronger - hit it hard to RIP PARTS BACK.
//   PHASE 3 - SPIDER BRAIN: knocked out of its body, it scuttles on spider legs
//             and pounces. Finish it!
// Hangar button "FIGHT THE CORTEX" jumps straight to the boss.
// Load LAST.
// =========================================================

window.Game.Cortex = (function () {
  const STAGE = 7;
  let TANK_X = 2560; const TANK_Y = 268;   // TANK_X is set to the middle of the level's final screen when the fight starts
  let st = fresh();
  function fresh() { return { active: false, phase: 0, rings: [], bolts: [], shards: [], tankBroken: false, minionT: 360, ringT: 200, boltT: 300, intro: 0, victory: 0, talk: null, talkT: 0, swarmT: 420, swarms: 0, pod: null, decoy: false }; }

  const S = () => (window.Game.Settings ? window.Game.Settings.get() : { enemyHp: 1, enemyDmg: 1, aggro: 1, enemySpeed: 1 });
  const hpMult = () => (0.55 + 0.15 * squad.length) * S().enemyHp;
  const isStage = () => window.Game.mode === 'arena' && currentStageIdx() === STAGE;
  const living = () => squad.filter(p => p.hp > 0 && !p.downed);
  const say = (txt, t = 200) => { st.talk = txt; st.talkT = t; };
  const find = k => enemies.find(e => e[k] && e.hp > 0);

  // ---------------- spawning ----------------
  function spawnBoss() {
    st = fresh(); st.active = true; st.phase = 1; st.intro = 150;
    TANK_X = (typeof levelWidth === 'number' ? levelWidth : 2880) - 480;   // front and centre on the final screen
    const m = hpMult();
    const tank = createFighter({ isSquad: false, isBoss: true, bossName: 'THE CORTEX', x: TANK_X, y: TANK_Y, headId: 'visor', armId: 'ripped', torsoId: 'synth', legId: 'ripped', neonColor: '#ff4fd8' });
    Object.assign(tank, { isDrone: true, cortexTank: true, z: 0, maxHp: Math.round(460 * m), facing: -1 });
    tank.hp = tank.maxHp;
    enemies.push(tank);
    [-1, 1].forEach((side, i) => {
      const g = createFighter({ isSquad: false, x: TANK_X + side * 190, y: 318 + i * 8, headId: 'visor', armId: 'laserBlaster', torsoId: 'synth', legId: 'heavyTreads', neonColor: '#00e676' });
      Object.assign(g, { isDrone: true, cortexGuard: true, z: 0, side, maxHp: Math.round(140 * m), shootT: 80 + i * 60, ax: g.x, ay: g.y, aim: 0 });
      g.hp = g.maxHp;
      enemies.push(g);
    });
    window.Game.Sound.bossAlarm();
    say('THE CORTEX: "SO... MY OLD PARTS HAVE COME HOME."', 240);
  }

  function spawnMinion() {
    const arms = ['saw', 'flamethrower', 'laserBlaster', 'crystalBlade'], legs = ['cyber', 'mechWalkers', 'zoomies'];
    const e = createFighter({ isSquad: false, x: TANK_X + (Math.random() < 0.5 ? -260 : 260), y: 300 + Math.random() * 170, headId: 'visor',
      armId: arms[Math.floor(Math.random() * arms.length)], torsoId: 'synth', legId: legs[Math.floor(Math.random() * legs.length)], neonColor: '#ff4fd8' });
    e.headJack = true; e.maxHp = e.hp = Math.round(e.maxHp * 0.7 * S().enemyHp);
    enemies.push(e);
    addSparks(e.x, e.y - 40, '#ff4fd8', 16);
  }

  // phase 1 -> 2
  function breakTank(tank) {
    st.phase = 2; st.tankBroken = true;
    shakeTimer = Math.max(shakeTimer, 30);
    window.Game.Sound.boom(); window.Game.Sound.rip();
    for (let i = 0; i < 40; i++) st.shards.push({ x: TANK_X + (Math.random() - 0.5) * 90, y: TANK_Y - 40 - Math.random() * 130, vx: (Math.random() - 0.5) * 9, vy: -Math.random() * 7, rot: Math.random() * 6, life: 60 + Math.random() * 40 });
    addSparks(TANK_X, TANK_Y - 90, '#76ff03', 40);
    const m = hpMult();
    const body = createFighter({ isSquad: false, isBoss: true, bossName: 'THE CORTEX', x: TANK_X, y: TANK_Y + 60, headId: 'cortex', armId: 'ripped', torsoId: 'synth', legId: 'ripped', neonColor: '#ff4fd8', accentColor: '#76ff03' });
    Object.assign(body, { cortexBody: true, maxHp: Math.round(620 * m), stealT: 160, ripMeter: 0, ringT: 300, stolen: 0, vz: 9, z: 40 });
    body.hp = body.maxHp;
    enemies.push(body);
    tank.hp = 0;
    say('THE CORTEX: "I NEED A BODY... I\'LL TAKE YOURS!"', 220);
  }

  // phase 2 -> 3 (the brain survives, sheds every part)
  function toSpider(b) {
    st.phase = 3;
    ['armId', 'legId'].forEach(k => { if (b[k] !== 'ripped') { droppedLimbs.push({ kind: k === 'armId' ? 'arm' : 'leg', partId: b[k], x: b.x + (Math.random() - 0.5) * 80, y: b.y + 8, bob: 0 }); b[k] = 'ripped'; } });
    Object.assign(b, { cortexBody: false, cortexSpider: true, isDrone: true, maxHp: Math.round(260 * hpMult()), z: 0, vz: 10, pounceT: 90, legPh: 0, stunned: 0, knockdownTimer: 0 });
    b.hp = b.maxHp;
    shakeTimer = Math.max(shakeTimer, 20); window.Game.Sound.rip(); window.Game.Sound.bossAlarm();
    addSparks(b.x, b.y - 60, '#ff4fd8', 40);
    say('THE CORTEX: "NO! MY BODY! ...FINE. I\'LL DO THIS MYSELF!"', 220);
  }

  function win(b) {
    b.cortexDying = 260; b.hp = 1; b.invulnTimer = 999;
    st.escape = 1;   // the "victory" banner waits until the real brain has fled
    enemies.forEach(e => { if (e.cortexSwarm) { e.hp = 0; addSparks(e.x, e.y - (e.z || 0) - 20, '#ff4fd8', 10); } });
    teamScore += 15000 * Math.max(1, Math.ceil(wave / window.Game.STAGE_ORDER.length));
    squad.forEach(p => { if (p.hp > 0) p.points = (p.points || 0) + 2500; });
    window.Game.Sound.overdrive();
    say('THE CORTEX: "IMPOSSIBLE... SCRAPPED... BY SCRAP..."', 220);
  }

  // ---------------- per-frame logic ----------------
  function hitRing(r) {
    living().forEach(p => {
      if (r.hit.has(p) || (p.z || 0) > 14) return;
      const d = Math.hypot(p.x - r.x, (p.y - r.y) * 2.2);
      if (Math.abs(d - r.r) < 14) { r.hit.add(p); damageFighter(p, 13, (Math.sign(p.x - r.x) || 1) * 26, '#ff4fd8', r.owner); }
    });
  }
  function fireRing(x, y, owner) { st.rings.push({ x, y, r: 10, max: 330, hit: new Set(), owner }); window.Game.Sound.laser(); }
  function fireBolt() {
    const L = living(); if (!L.length) return;
    const p = L[Math.floor(Math.random() * L.length)];
    st.bolts.push({ x: p.x, y: p.y, t: 0, warn: 60 });
    window.Game.Sound.missileWarn();
  }

  function update() {
    if (!isStage()) { if (st.active && window.Game.mode !== 'arena') st = fresh(); return; }
    if (st.talkT > 0) st.talkT--;
    if (!st.active) return;
    // once it's walking around, the Cortex never leaves the screen
    enemies.forEach(e => { if (e.cortexBody || e.cortexSpider) e.x = Math.max(cameraX + 50, Math.min(cameraX + canvas.width - 50, e.x)); });
    const tank = find('cortexTank'), guards = enemies.filter(e => e.cortexGuard && e.hp > 0);
    const aggro = S().aggro;

    if (st.phase === 1 && tank) {
      if (--st.ringT <= 0) { st.ringT = (guards.length ? 320 : 230) / aggro; fireRing(TANK_X, TANK_Y + 30, tank); }
      if (--st.boltT <= 0) { st.boltT = (guards.length ? 260 : 170) / aggro; fireBolt(); if (!guards.length && Math.random() < 0.5) setTimeout(fireBolt, 400); }
      if (--st.minionT <= 0) { st.minionT = 520; if (enemies.filter(e => e.headJack && e.hp > 0).length < (squad.length > 2 ? 2 : 1)) spawnMinion(); }
    }
    const body = find('cortexBody');
    if (body) updateBody(body);
    // drone swarms: once the guards are down, and through the body and spider phases
    const spider = find('cortexSpider');
    const swarmOK = !st.escape && ((st.phase === 1 && tank && !guards.length) || body || (spider && !spider.cortexDying));
    if (swarmOK && --st.swarmT <= 0) {
      st.swarmT = (st.phase === 3 ? 640 : 820) / aggro;
      if (enemies.filter(e => e.cortexSwarm && e.hp > 0).length < 3) { spawnSwarm(); if (st.swarms === 1) say('THE CORTEX: "MY SWARM WILL PICK YOU APART!"', 180); }
    }
    // the escape pod
    if (st.pod) { const p = st.pod; p.t++; if (p.t < 70) { p.vy = -0.45 + Math.sin(p.t * 0.2) * 0.3; p.x += Math.sin(p.t * 0.3) * 0.6; } else { p.vy -= 0.16; p.vx += 0.07; } p.x += p.vx; p.y += p.vy; if (p.t % 2 === 0) addSparks(p.x, p.y + 18, Math.random() < 0.5 ? '#ffd740' : '#ff6d00', 2); }

    st.rings.forEach(r => { r.r += 5.2; hitRing(r); }); st.rings = st.rings.filter(r => r.r < r.max);
    st.bolts.forEach(b => {
      b.t++;
      if (b.t === b.warn) {
        window.Game.Sound.boom(); shakeTimer = Math.max(shakeTimer, 8); addSparks(b.x, b.y - 10, '#e040fb', 24);
        living().forEach(p => { if (Math.hypot(p.x - b.x, (p.y - b.y) * 2) < 52) damageFighter(p, 16, (Math.sign(p.x - b.x) || 1) * 20, '#e040fb', null); });
      }
    });
    st.bolts = st.bolts.filter(b => b.t < b.warn + 14);
    st.shards.forEach(s => { s.x += s.vx; s.y += s.vy; s.vy += 0.4; s.rot += 0.2; s.life--; if (s.y > TANK_Y + 60) { s.vy *= -0.3; s.vx *= 0.6; } });
    st.shards = st.shards.filter(s => s.life > 0);
  }

  // the body grabs players and steals their limbs
  function updateBody(b) {
    if (--b.ringT <= 0) { b.ringT = 420 / S().aggro; fireRing(b.x, b.y, b); }
    living().forEach(p => { if (p.cortexSafeT > 0) p.cortexSafeT--; });
    if (b.grabT > 0) {
      b.grabT--;
      const v = b.grabVictim;
      if (v && v.hp > 0) {
        // held out in front, dangling
        v.x = b.x + b.facing * 62; v.y = b.y + 4; v.z = 26 + Math.sin(b.grabT * 0.5) * 3; v.vz = 0; v.stunned = Math.max(v.stunned || 0, 4);
        // a human can mash any button to wriggle free
        if (!v.isCpu && window.Game.readSlotInput) { const i = window.Game.readSlotInput(v.slot); if (i && (i.attack || i.kick || i.jump || i.grab || i.special)) v.grabMash = (v.grabMash || 0) + 1; }
      }
      // teammates hitting the Cortex hard make it let go; so does mashing
      const hurt = (b.grabHp || b.hp) - b.hp;
      if (v && v.hp > 0 && (hurt >= 24 || (v.grabMash || 0) >= 6)) { release(b, v, (v.grabMash || 0) >= 6 ? `${v.label} BROKE FREE!` : 'LET GO!'); return; }
      if (b.grabT === 0 && v && v.hp > 0) stealFrom(b, v);
      return;
    }
    if (--b.stealT > 0 || b.stunned > 0 || b.knockdownTimer > 0) return;
    // only robots standing in reach who haven't just been robbed; prefer someone new over the last victim
    const near = living().filter(p => (p.armId !== 'ripped' || p.legId !== 'ripped') && !(p.cortexSafeT > 0) && !(p.knockdownTimer > 0) && Math.abs(p.x - b.x) < 80 && Math.abs(p.y - b.y) < 30 && (p.z || 0) < 20);
    const v = near.find(p => p !== b.lastVictim) || near[0];
    if (!v) { b.stealT = 20; return; }
    b.grabT = 34; b.grabVictim = v; b.grabHp = b.hp; v.grabMash = 0; b.facing = v.x < b.x ? -1 : 1;
    window.Game.Sound.melee();
    addPopup(v.x, v.y - 110, 'GRABBED BY THE CORTEX!', '#ff4fd8');
  }

  function fling(b, v, power) {
    v.knockdownTimer = 50; v.kbVx = b.facing * power; v.vz = 7; v.z = Math.max(v.z || 0, 6);
    v.cortexSafeT = 360;                                  // ~6 s before it can grab this robot again
    b.lastVictim = v; b.grabVictim = null; b.grabT = 0;
  }
  function release(b, v, msg) {
    fling(b, v, 11);
    b.stealT = Math.round(150 / S().aggro); b.stunned = Math.max(b.stunned || 0, 30);
    addPopup(v.x, v.y - 120, msg, '#00e676');
    window.Game.Sound.hit && window.Game.Sound.hit();
  }

  function stealFrom(b, v) {
    const before = droppedLimbs.length;
    const preferLegs = b.legId === 'ripped' && v.legId !== 'ripped';
    if (!popLimbOff(v, b.facing, preferLegs) || droppedLimbs.length === before) { fling(b, v, 10); b.stealT = 120; return; }
    const part = droppedLimbs.pop();                    // snatch it before it hits the floor
    const key = part.kind === 'arm' ? 'armId' : 'legId';
    if (b[key] !== 'ripped') droppedLimbs.push({ kind: part.kind, partId: b[key], x: b.x - b.facing * 120, y: b.y + 8, bob: 0 }); // tosses its old one away behind it (not back to the victim)
    b[key] = part.partId;
    b.stolen++;
    b.maxHp += 70; b.hp = Math.min(b.maxHp, b.hp + 70);
    fling(b, v, 13);
    shakeTimer = Math.max(shakeTimer, 10);
    addPopup(b.x, b.y - 150, `THE CORTEX STOLE ${v.label}'S ${part.kind.toUpperCase()}!`, '#ff4fd8');
    say(part.kind === 'leg' ? 'THE CORTEX: "LEGS! AT LAST I CAN WALK!"' : 'THE CORTEX: "OOH, THIS ONE IS SHARP."', 140);
    b.stealT = Math.round((260 + Math.random() * 120) / S().aggro);
  }

  // spider brain AI + tank/guard anchoring (called by the drone hook)
  function droneAI(e) {
    if (!e.cortexDying) { e.specialCharge = 0; e.usingSpecial = null; }
    if (e.cortexTank) { e.x = TANK_X; e.y = TANK_Y; e.z = 0; e.vx = e.vy = 0; e.kbVx = 0; e.stunned = 0; e.knockdownTimer = 0; if (e.hitFlash > 0) e.hitFlash--; return true; }
    if (e.cortexGuard) {
      e.x = e.ax; e.y = e.ay; e.z = 0; e.kbVx = 0; e.knockdownTimer = 0;
      if (e.hitFlash > 0) e.hitFlash--;
      if (e.stunned > 0) { e.stunned--; return true; }
      const tg = living().sort((a, b) => Math.abs(a.x - e.x) - Math.abs(b.x - e.x))[0];
      if (tg) {
        e.facing = tg.x < e.x ? -1 : 1;
        e.aim += ((tg.y - (tg.z || 0) - 42) - e.aim) * 0.1;
        if (--e.shootT <= 0) {
          e.shootT = (110 + Math.random() * 70) / S().aggro;
          window.Game.Sound.laser();
          const sy = e.y - 62, ty = tg.y - (tg.z || 0) - 42, frames = Math.max(8, Math.abs(tg.x - e.x) / 7);
          projectiles.push({ fromSquad: false, owner: e, kind: 'laser', isHigh: false, x: e.x + e.facing * 30, y: sy, vx: e.facing * 7, vy: (ty - sy) / frames, dmg: 9, color: '#76ff03', life: 110 });
        }
      }
      return true;
    }
    if (e.cortexSwarm) return swarmAI(e);
    if (e.cortexSpider) {
      if (e.hitFlash > 0) e.hitFlash--;
      if (e.cortexDying > 0) {
        e.cortexDying--; e.z = 0;
        if (e.cortexDying % 8 === 0) addSparks(e.x + (Math.random() - 0.5) * 40, e.y - 20, Math.random() < 0.5 ? '#ff4fd8' : '#76ff03', 8);
        if (e.cortexDying % 30 === 0) window.Game.Sound.hit();
        if (e.cortexDying === 140) { st.decoy = true; window.Game.Sound.laser(); say('...BZZT... DECOY UNIT 7... OFFLINE... BZZT...', 160); }
        if (e.cortexDying === 0) {
          // it was never the real one: the REAL brain blasts out of the floor and escapes
          e.decoyDone = true; addSparks(e.x, e.y - 20, '#ffd740', 60); window.Game.Sound.boom(); shakeTimer = 25;
          st.pod = { x: e.x, y: e.y - 30, vx: 0, vy: -0.5, t: 0 };
          window.Game.Sound.overdrive();
          say('THE REAL CORTEX: "HA! YOU SMASHED MY DECOY! COME FIND ME... AT THE CASTLE!"', 320);
        }
        return true;
      }
      if (e.decoyDone) {
        if (st.pod && st.pod.t > 200) { st.victory = 1; st.pod = null; }
        if (!st.pod && st.victory > 330) { e.hp = 0; st.active = false; }   // the stage clears once the banner has been seen
        return true;
      }
      e.legPh += 0.35;
      if (e.stunned > 0) { e.stunned--; e.z = Math.max(0, e.z - 3); return true; }
      if (e.knockdownTimer > 0) { e.knockdownTimer--; e.z = Math.max(0, e.z - 3); return true; }
      // gravity for pounces
      e.z += e.vz; e.vz -= 0.8; if (e.z <= 0) { e.z = 0; if (e.vz < -4 && e.pouncing) { e.pouncing = false; landHit(e); } e.vz = 0; }
      e.x += e.kbVx || 0; e.kbVx = (e.kbVx || 0) * 0.85;
      const tg = living().sort((a, b) => Math.hypot(a.x - e.x, a.y - e.y) - Math.hypot(b.x - e.x, b.y - e.y))[0];
      if (tg) {
        const sp = 3.1 * S().enemySpeed;
        const dx = tg.x - e.x, dy = tg.y - e.y;
        e.facing = dx < 0 ? -1 : 1;
        if (e.z === 0) {
          e.x += Math.sign(dx) * Math.min(Math.abs(dx), sp) * (Math.abs(dx) > 50 ? 1 : 0.2);
          e.y += Math.sign(dy) * Math.min(Math.abs(dy), sp * 0.7);
          if (--e.pounceT <= 0 && Math.abs(dx) < 230) { e.pounceT = (110 + Math.random() * 80) / S().aggro; e.vz = 13; e.pouncing = true; e.kbVx = dx / 26; window.Game.Sound.melee(); }
        }
      }
      e.x = Math.max(cameraX + 30, Math.min(zoneLockX - 30, e.x)); e.y = Math.max(250, Math.min(490, e.y));
      return true;
    }
    return false;
  }
  // ---------------- DRONE SWARMS ----------------
  // small fast drones that circle you up high, then DIVE-BOMB (that's when you can smack them from the ground)
  function spawnSwarm() {
    const n = 3 + Math.min(3, squad.length);
    const fromLeft = Math.random() < 0.5;
    for (let i = 0; i < n; i++) {
      const d = createFighter({ isSquad: false, x: cameraX + (fromLeft ? -40 - i * 30 : canvas.width + 40 + i * 30), y: 280 + Math.random() * 190, headId: 'visor', armId: 'laserBlaster', torsoId: 'synth', legId: 'hover', neonColor: '#ff4fd8' });
      Object.assign(d, { isDrone: true, cortexSwarm: true, z: 95 + Math.random() * 30, vz: 0, ang: (i / n) * Math.PI * 2, diveT: 90 + i * 40 + Math.random() * 60, shootT: 160 + Math.random() * 160, dive: 0, kbVx: 0 });
      d.maxHp = d.hp = Math.round(20 * S().enemyHp);
      enemies.push(d);
    }
    st.swarms++;
    addPopup(cameraX + canvas.width / 2, 196, 'DRONE SWARM! SMACK THEM WHEN THEY DIVE!', '#ff4fd8');
    window.Game.Sound.missileWarn();
  }
  function swarmAI(e) {
    if (e.hitFlash > 0) e.hitFlash--;
    if (e.stunned > 0) e.stunned--;
    if (e.knockdownTimer > 0) { e.knockdownTimer--; e.z = Math.max(0, e.z - 4); e.x += e.kbVx || 0; e.kbVx = (e.kbVx || 0) * 0.85; if (e.z <= 0) e.dive = 0; return true; }
    const tg = living().sort((a, b) => Math.hypot(a.x - e.x, a.y - e.y) - Math.hypot(b.x - e.x, b.y - e.y))[0];
    if (!tg) return true;
    const sp = 3 * S().enemySpeed;
    e.facing = tg.x < e.x ? -1 : 1;
    if (e.dive > 0) {          // swooping down at the target
      e.dive++;
      e.x += Math.sign(e.tx - e.x) * Math.min(Math.abs(e.tx - e.x), sp * 1.6);
      e.y += Math.sign(e.ty - e.y) * Math.min(Math.abs(e.ty - e.y), sp);
      e.z += ((e.dive < 40 ? 14 : 100) - e.z) * 0.09;
      if (e.dive === 40) living().forEach(p => { if (Math.hypot(p.x - e.x, (p.y - e.y) * 1.6) < 40 && (p.z || 0) < 50) damageFighter(p, 7, (Math.sign(p.x - e.x) || 1) * 12, '#ff4fd8', e); });
      if (e.dive > 95) { e.dive = 0; e.diveT = (140 + Math.random() * 120) / S().aggro; }
    } else {                   // circling overhead
      e.ang += 0.025;
      const wx = tg.x + Math.cos(e.ang) * 120, wy = tg.y + Math.sin(e.ang) * 40;
      e.x += Math.sign(wx - e.x) * Math.min(Math.abs(wx - e.x), sp);
      e.y += Math.sign(wy - e.y) * Math.min(Math.abs(wy - e.y), sp * 0.6);
      e.z += (100 + Math.sin(e.ang * 3) * 14 - e.z) * 0.05;
      if (--e.diveT <= 0) { e.dive = 1; e.tx = tg.x; e.ty = tg.y; addSparks(e.x, e.y - e.z - 20, '#ff4fd8', 6); }
      if (--e.shootT <= 0) {
        e.shootT = (200 + Math.random() * 140) / S().aggro;
        const sy = e.y - e.z - 20, ty = tg.y - (tg.z || 0) - 42, frames = Math.max(10, Math.hypot(tg.x - e.x, ty - sy) / 6);
        projectiles.push({ fromSquad: false, owner: e, kind: 'laser', isHigh: false, x: e.x, y: sy, vx: (tg.x - e.x) / frames, vy: (ty - sy) / frames, dmg: 4, color: '#ff4fd8', life: 100 });
        window.Game.Sound.laser();
      }
    }
    e.x = Math.max(cameraX + 20, Math.min(cameraX + canvas.width - 20, e.x)); e.y = Math.max(250, Math.min(490, e.y));
    return true;
  }
  function drawSwarm(e, time) {
    const sx = e.x - cameraX, z = e.z || 0, sy = e.y - z - 24;
    ctx.save();
    ctx.fillStyle = `rgba(0,0,0,${0.15 + Math.max(0, 0.3 - z / 400)})`; ctx.beginPath(); ctx.ellipse(sx, e.y, 14, 4, 0, 0, Math.PI * 2); ctx.fill();
    if (e.dive > 0 && e.dive < 40) { ctx.strokeStyle = 'rgba(255,79,216,0.6)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(e.tx - cameraX, e.ty, 30, 9, 0, 0, Math.PI * 2); ctx.stroke(); }
    ctx.translate(sx, sy); ctx.rotate(e.dive > 0 && e.dive < 40 ? 0.5 * (e.facing || 1) : Math.sin(time * 0.01 + e.ang) * 0.1);
    ctx.fillStyle = 'rgba(255,200,255,0.3)'; ctx.beginPath(); ctx.ellipse(0, -12, 20, 3, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = e.hitFlash > 0 ? '#fff' : '#2a0a3d'; ctx.strokeStyle = '#ff4fd8'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(0, 0, 13, 8, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = Math.floor(time / 150) % 2 ? '#76ff03' : '#ccff90'; ctx.beginPath(); ctx.arc(5 * (e.facing || 1), 0, 3.5, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#b0bec5'; ctx.lineWidth = 1.5; ctx.beginPath(); const a = time * 0.08; ctx.moveTo(-Math.cos(a) * 18, -12); ctx.lineTo(Math.cos(a) * 18, -12); ctx.stroke();
    ctx.restore();
  }

  function landHit(e) {
    shakeTimer = Math.max(shakeTimer, 8); window.Game.Sound.slam ? window.Game.Sound.slam() : window.Game.Sound.boom();
    addSparks(e.x, e.y, '#ff4fd8', 14);
    living().forEach(p => { if (Math.abs(p.x - e.x) < 55 && Math.abs(p.y - e.y) < 30) { damageFighter(p, 15, (Math.sign(p.x - e.x) || 1) * 24, '#ff4fd8', e); p.knockdownTimer = Math.max(p.knockdownTimer || 0, 30); } });
  }

  // ---------------- drawing ----------------
  function glassBrain(r, time, pulse = 1) {
    // squishy pink brain with folds
    const g = ctx.createRadialGradient(-r * 0.3, -r * 0.4, r * 0.1, 0, 0, r);
    g.addColorStop(0, '#ffd1ec'); g.addColorStop(0.6, '#f06eaa'); g.addColorStop(1, '#a3326d');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.ellipse(0, 0, r * pulse, r * 0.82 * pulse, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#8a1f55'; ctx.lineWidth = Math.max(1, r * 0.07); ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(0, -r * 0.8); ctx.lineTo(0, r * 0.7); ctx.stroke();  // the split
    for (let k = 0; k < 6; k++) {
      const side = k % 2 ? 1 : -1, yy = -r * 0.55 + Math.floor(k / 2) * r * 0.45;
      ctx.beginPath(); ctx.moveTo(side * r * 0.12, yy);
      ctx.bezierCurveTo(side * r * 0.5, yy - r * 0.2, side * r * 0.3, yy + r * 0.2, side * r * 0.8, yy + Math.sin(time * 0.003 + k) * r * 0.05);
      ctx.stroke();
    }
    // neural sparkle
    ctx.fillStyle = `rgba(255,255,255,${0.5 + 0.5 * Math.sin(time * 0.01)})`;
    ctx.fillRect(r * 0.3 * Math.sin(time * 0.004), -r * 0.3, 2, 2);
  }
  function eye(x, y, r, look = 0) {
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ff1744'; ctx.beginPath(); ctx.arc(x + look * r * 0.35, y, r * 0.55, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#000'; ctx.beginPath(); ctx.arc(x + look * r * 0.4, y, r * 0.25, 0, Math.PI * 2); ctx.fill();
  }

  // head drawn by drawCyborg for the body phase (local robot coords, neck at y=-41)
  function drawBrainHead(c, time) {
    ctx.save(); ctx.translate(0, -58);
    ctx.strokeStyle = '#76ff03'; ctx.lineWidth = 1.5;
    for (let k = -1; k <= 1; k += 2) { ctx.beginPath(); ctx.moveTo(k * 6, 16); ctx.bezierCurveTo(k * 18, 10, k * 14, -2, k * 10, -6); ctx.stroke(); }
    glassBrain(15, time, 1 + Math.sin(time * 0.006) * 0.04);
    eye(9, 2, 4.5, 1);
    // cracked glass helmet fragment
    ctx.strokeStyle = 'rgba(190,255,255,0.7)'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(0, 0, 19, Math.PI * 1.05, Math.PI * 1.7); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-14, -12); ctx.lineTo(-9, -8); ctx.lineTo(-12, -3); ctx.stroke();
    ctx.restore();
  }

  function drawTank(e, time) {
    const sx = e.x - cameraX, y = e.y;
    const guards = enemies.some(g => g.cortexGuard && g.hp > 0);
    const dmg = 1 - e.hp / e.maxHp;
    ctx.save(); ctx.translate(sx, y);
    // shadow + pedestal
    ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.beginPath(); ctx.ellipse(0, 4, 95, 18, 0, 0, Math.PI * 2); ctx.fill();
    const mg = ctx.createLinearGradient(-80, 0, 80, 0); mg.addColorStop(0, '#263238'); mg.addColorStop(0.5, '#78909c'); mg.addColorStop(1, '#1c262b');
    ctx.fillStyle = mg; ctx.fillRect(-80, -34, 160, 36);
    ctx.fillStyle = '#ff4fd8'; ctx.fillRect(-70, -22, 140, 3);
    for (let k = -3; k <= 3; k++) { ctx.fillStyle = '#90a4ae'; ctx.beginPath(); ctx.arc(k * 22, -8, 2.5, 0, Math.PI * 2); ctx.fill(); }
    // hoses
    ctx.strokeStyle = '#37474f'; ctx.lineWidth = 7;
    [-1, 1].forEach(sd => { ctx.beginPath(); ctx.moveTo(sd * 78, -20); ctx.bezierCurveTo(sd * 120, -20, sd * 120, -150, sd * 60, -190); ctx.stroke(); });
    // glass cylinder with green fluid
    const H = 190, W = 64;
    const fl = ctx.createLinearGradient(0, -34 - H, 0, -34);
    fl.addColorStop(0, 'rgba(118,255,3,0.22)'); fl.addColorStop(1, 'rgba(0,150,60,0.55)');
    ctx.fillStyle = fl; ctx.fillRect(-W, -34 - H, W * 2, H);
    // bubbles
    for (let k = 0; k < 14; k++) {
      const by = -34 - ((time * 0.05 + k * 37) % H), bx = Math.sin(k * 7.1 + time * 0.002) * (W - 10);
      ctx.strokeStyle = 'rgba(200,255,200,0.6)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(bx, by, 2 + (k % 3), 0, Math.PI * 2); ctx.stroke();
    }
    // brain + spinal cord
    const bob = Math.sin(time * 0.002) * 6;
    ctx.save(); ctx.translate(0, -140 + bob);
    ctx.strokeStyle = '#f48fb1'; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(0, 30); ctx.bezierCurveTo(8, 60, -8, 80, 4, 100); ctx.stroke();
    ctx.strokeStyle = '#90a4ae'; ctx.lineWidth = 2;
    for (let k = -1; k <= 1; k += 2) { ctx.beginPath(); ctx.moveTo(k * 20, -20); ctx.lineTo(k * 40, -70 - bob); ctx.stroke(); }
    glassBrain(46, time, 1 + Math.sin(time * 0.005) * 0.03);
    const L = living()[0];
    eye(0, 10, 10, L ? Math.sign(L.x - e.x) : 0);
    ctx.restore();
    // glass highlights + rims
    ctx.fillStyle = 'rgba(255,255,255,0.12)'; ctx.fillRect(-W + 8, -34 - H + 6, 10, H - 12);
    ctx.strokeStyle = '#b0bec5'; ctx.lineWidth = 2; ctx.strokeRect(-W, -34 - H, W * 2, H);
    ctx.fillStyle = mg; ctx.fillRect(-W - 8, -34 - H - 18, W * 2 + 16, 20);
    ctx.fillStyle = '#ff4fd8'; ctx.fillRect(-W - 4, -34 - H - 10, W * 2 + 8, 2);
    // cracks grow with damage
    if (dmg > 0.05) {
      ctx.strokeStyle = 'rgba(230,255,255,0.85)'; ctx.lineWidth = 1.6;
      const rnd = window.Game.Scenery.seeded(77);
      const n = Math.floor(dmg * 14);
      for (let k = 0; k < n; k++) {
        let cx = (rnd() - 0.5) * W * 1.7, cy = -34 - rnd() * H;
        ctx.beginPath(); ctx.moveTo(cx, cy);
        for (let s = 0; s < 4; s++) { cx += (rnd() - 0.5) * 30; cy += (rnd() - 0.5) * 30; ctx.lineTo(Math.max(-W, Math.min(W, cx)), Math.max(-34 - H, Math.min(-34, cy))); }
        ctx.stroke();
      }
      if (dmg > 0.6 && Math.floor(time / 100) % 3 === 0) { ctx.fillStyle = '#76ff03'; ctx.fillRect(-W + 10 + Math.random() * W, -40, 3, 10); } // leaking
    }
    // hex shield while guards stand
    if (guards) {
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = `rgba(0,230,118,${0.35 + 0.2 * Math.sin(time * 0.01)})`; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(0, -130, W + 24, H * 0.62, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = 'rgba(0,230,118,0.07)'; ctx.fill();
      ctx.globalCompositeOperation = 'source-over';
    }
    if (e.hitFlash > 0) { ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.fillRect(-W, -34 - H, W * 2, H); }
    ctx.restore();
  }

  function drawGuard(e, time) {
    const sx = e.x - cameraX, y = e.y;
    // energy link to the tank shield
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = `rgba(0,230,118,${0.4 + 0.3 * Math.random()})`; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(sx, y - 90);
    const tx = TANK_X - cameraX, ty = TANK_Y - 140;
    for (let k = 1; k <= 6; k++) ctx.lineTo(sx + (tx - sx) * k / 6 + (k < 6 ? (Math.random() - 0.5) * 12 : 0), y - 90 + (ty - y + 90) * k / 6 + (k < 6 ? (Math.random() - 0.5) * 12 : 0));
    ctx.stroke(); ctx.restore();
    ctx.save(); ctx.translate(sx, y);
    ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.beginPath(); ctx.ellipse(0, 3, 36, 10, 0, 0, Math.PI * 2); ctx.fill();
    // base
    ctx.fillStyle = '#263238'; ctx.fillRect(-30, -18, 60, 20);
    ctx.fillStyle = '#ffd740'; for (let k = -26; k < 26; k += 12) ctx.fillRect(k, -18, 6, 4);
    // column + coils
    const mg = ctx.createLinearGradient(-12, 0, 12, 0); mg.addColorStop(0, '#37474f'); mg.addColorStop(0.5, '#b0bec5'); mg.addColorStop(1, '#263238');
    ctx.fillStyle = mg; ctx.fillRect(-11, -70, 22, 54);
    for (let k = 0; k < 4; k++) { ctx.fillStyle = '#b87333'; ctx.fillRect(-14, -64 + k * 12, 28, 5); }
    // turret head
    ctx.save(); ctx.translate(0, -82);
    ctx.fillStyle = e.hitFlash > 0 ? '#fff' : '#455a64'; ctx.beginPath(); ctx.arc(0, 0, 17, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#1c262b'; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = '#90a4ae'; ctx.fillRect(e.facing > 0 ? 8 : -30, -4, 22, 8);
    ctx.fillStyle = '#76ff03'; ctx.beginPath(); ctx.arc(e.facing * 6, -2, 5, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    // hp bar
    ctx.fillStyle = '#111'; ctx.fillRect(-26, -112, 52, 5); ctx.fillStyle = '#76ff03'; ctx.fillRect(-26, -112, 52 * e.hp / e.maxHp, 5);
    ctx.fillStyle = '#76ff03'; ctx.font = 'bold 9px monospace'; ctx.textAlign = 'center'; ctx.fillText('SHIELD GUARD', 0, -117);
    ctx.restore();
  }

  function drawSpider(e, time) {
    const sx = e.x - cameraX, y = e.y, z = e.z || 0;
    if (e.decoyDone) {   // what's left of the decoy: a smoking heap with a fake rubber brain
      ctx.save(); ctx.translate(sx, y);
      ctx.fillStyle = '#263238'; ctx.beginPath(); ctx.ellipse(0, -4, 40, 12, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#78909c'; ctx.lineWidth = 3; for (let k = 0; k < 5; k++) { ctx.beginPath(); ctx.moveTo(-30 + k * 15, -6); ctx.lineTo(-36 + k * 17, -24 - (k % 2) * 8); ctx.stroke(); }
      ctx.fillStyle = '#9e7a8e'; ctx.beginPath(); ctx.ellipse(6, -16, 16, 11, 0.3, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffd740'; ctx.font = 'bold 10px monospace'; ctx.textAlign = 'center'; ctx.fillText('DECOY', 0, 14);
      ctx.fillStyle = 'rgba(120,120,130,0.4)'; const p = (time * 0.0015) % 1; ctx.beginPath(); ctx.arc(-4 + p * 10, -30 - p * 70, 8 + p * 16, 0, Math.PI * 2); ctx.fill();
      ctx.restore(); return;
    }
    ctx.save();
    if (st.decoy) {      // hologram glitch: it was never the real brain
      if (Math.random() < 0.35) ctx.globalAlpha = 0.35 + Math.random() * 0.4;
      ctx.translate((Math.random() - 0.5) * 8, 0);
    }
    ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.beginPath(); ctx.ellipse(sx, y, 34 * Math.max(0.5, 1 - z / 150), 9, 0, 0, Math.PI * 2); ctx.fill();
    ctx.translate(sx, y - z - 30);
    if (e.cortexDying > 0) ctx.rotate(Math.sin(time * 0.05) * 0.2);
    // six servo legs
    for (let k = 0; k < 6; k++) {
      const side = k < 3 ? -1 : 1, idx = k % 3;
      const ph = e.legPh + idx * 2.1 + (side > 0 ? Math.PI : 0);
      const hipX = side * 10, hipY = 4 + idx * 3;
      const kneeX = side * (28 + idx * 6), kneeY = -14 + Math.sin(ph) * 6;
      const footX = side * (38 + idx * 10) + Math.cos(ph) * 6, footY = 30 + (z > 0 ? -12 : 0);
      ctx.strokeStyle = '#37474f'; ctx.lineWidth = 5; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(hipX, hipY); ctx.lineTo(kneeX, kneeY); ctx.lineTo(footX, footY); ctx.stroke();
      ctx.strokeStyle = '#b0bec5'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(hipX, hipY); ctx.lineTo(kneeX, kneeY); ctx.lineTo(footX, footY); ctx.stroke();
      ctx.fillStyle = '#ff4fd8'; ctx.beginPath(); ctx.arc(kneeX, kneeY, 3, 0, Math.PI * 2); ctx.fill();
    }
    // belly plate + brain
    ctx.fillStyle = '#263238'; ctx.beginPath(); ctx.ellipse(0, 10, 22, 8, 0, 0, Math.PI * 2); ctx.fill();
    ctx.scale(e.facing || 1, 1);
    glassBrain(22, time, 1 + Math.sin(time * 0.02) * 0.05);
    eye(12, 4, 6, 1);
    if (e.hitFlash > 0) { ctx.fillStyle = 'rgba(255,255,255,0.5)'; ctx.beginPath(); ctx.ellipse(0, 0, 24, 20, 0, 0, Math.PI * 2); ctx.fill(); }
    ctx.restore();
  }

  function drawGround(time) {
    if (!isStage()) return;
    // broken tank husk
    if (st.tankBroken) {
      const sx = TANK_X - cameraX;
      ctx.save(); ctx.translate(sx, TANK_Y);
      ctx.fillStyle = 'rgba(118,255,3,0.25)'; ctx.beginPath(); ctx.ellipse(0, 20, 130, 26, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#37474f'; ctx.fillRect(-80, -34, 160, 36);
      ctx.fillStyle = '#ff4fd8'; ctx.fillRect(-70, -22, 140, 3);
      ctx.strokeStyle = '#b0bec5'; ctx.lineWidth = 2; ctx.fillStyle = 'rgba(180,240,255,0.25)';
      [[-64, -34, -64, -90, -40, -60], [64, -34, 64, -120, 30, -70], [-20, -34, 0, -58, 14, -34]].forEach(p => { ctx.beginPath(); ctx.moveTo(p[0], p[1]); ctx.lineTo(p[2], p[3]); ctx.lineTo(p[4], p[5]); ctx.closePath(); ctx.fill(); ctx.stroke(); });
      if (Math.floor(time / 300) % 2) { ctx.fillStyle = '#ffd740'; ctx.fillRect(58 + Math.random() * 6, -122, 2, 2); }
      ctx.restore();
    }
    // psychic rings on the floor
    st.rings.forEach(r => {
      const sx = r.x - cameraX;
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = `rgba(255,79,216,${0.9 * (1 - r.r / r.max)})`; ctx.lineWidth = 6;
      ctx.beginPath(); ctx.ellipse(sx, r.y, r.r, r.r / 2.2, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,0.6)'; ctx.lineWidth = 2; ctx.stroke();
      ctx.restore();
    });
    // lightning targets
    st.bolts.forEach(b => {
      if (b.t >= b.warn) return;
      const sx = b.x - cameraX, k = b.t / b.warn;
      ctx.strokeStyle = Math.floor(time / 80) % 2 ? '#e040fb' : '#fff'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(sx, b.y, 52, 23, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = `rgba(224,64,251,${0.1 + k * 0.25})`; ctx.fill();
    });
  }

  function drawTop(time) {
    if (!isStage()) return;
    // lightning strikes
    st.bolts.forEach(b => {
      if (b.t < b.warn) return;
      const sx = b.x - cameraX;
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = '#ea80fc'; ctx.lineWidth = 5; ctx.beginPath();
      let x = sx + (Math.random() - 0.5) * 40, yy = 0; ctx.moveTo(x, yy);
      while (yy < b.y) { yy += 24; x += (Math.random() - 0.5) * 34; ctx.lineTo(x, Math.min(yy, b.y)); }
      ctx.stroke(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.stroke();
      ctx.restore();
    });
    // flying glass
    st.shards.forEach(s => {
      ctx.save(); ctx.translate(s.x - cameraX, s.y); ctx.rotate(s.rot);
      ctx.fillStyle = 'rgba(200,250,255,0.7)'; ctx.beginPath(); ctx.moveTo(-5, -3); ctx.lineTo(6, 0); ctx.lineTo(-2, 5); ctx.closePath(); ctx.fill();
      ctx.restore();
    });
    // the escape pod: the real brain in a glass bubble, rocketing up and away
    if (st.pod) {
      const p = st.pod, sx = p.x - cameraX;
      ctx.save(); ctx.translate(sx, p.y); ctx.rotate(Math.min(0.5, p.vx * 0.06));
      const len = 30 + Math.random() * 30, fg = ctx.createLinearGradient(0, 16, 0, 16 + len);
      fg.addColorStop(0, '#fff'); fg.addColorStop(0.3, '#ffd740'); fg.addColorStop(1, 'rgba(255,23,68,0)');
      ctx.fillStyle = fg; ctx.beginPath(); ctx.moveTo(-9, 16); ctx.lineTo(9, 16); ctx.lineTo(0, 16 + len); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#37474f'; ctx.fillRect(-16, 6, 32, 12);
      ctx.fillStyle = 'rgba(190,240,255,0.35)'; ctx.strokeStyle = '#e0f7ff'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, 0, 18, Math.PI, 0); ctx.lineTo(18, 8); ctx.lineTo(-18, 8); ctx.closePath(); ctx.fill(); ctx.stroke();
      glassBrain(12, time); eye(6, 0, 3.5, 1);
      ctx.restore();
    }
    // villain speech banner
    if (st.talkT > 0 && st.talk) {
      ctx.save(); ctx.globalAlpha = Math.min(1, st.talkT / 20);
      ctx.fillStyle = 'rgba(20,0,20,0.85)'; ctx.fillRect(120, 440, 720, 44);
      ctx.strokeStyle = '#ff4fd8'; ctx.lineWidth = 2; ctx.strokeRect(120, 440, 720, 44);
      ctx.save(); ctx.translate(152, 462); glassBrain(14, time); eye(7, 2, 4, 1); ctx.restore();
      ctx.fillStyle = '#ff80ab'; ctx.font = 'bold 15px monospace'; ctx.textAlign = 'left';
      ctx.fillText(st.talk, 178, 467);
      ctx.restore();
    }
    // phase objectives
    if (st.active && st.victory === 0 && !st.escape) {
      const guards = enemies.filter(g => g.cortexGuard && g.hp > 0).length;
      const goal = st.phase === 1 ? (guards ? `SMASH THE SHIELD GUARDS (${guards} LEFT)` : 'CRACK THE TANK!') : st.phase === 2 ? 'HIT IT HARD TO RIP YOUR PARTS BACK!' : 'SQUASH THE SPIDER BRAIN!';
      ctx.fillStyle = Math.floor(time / 400) % 2 ? '#ffd740' : '#ff4fd8'; ctx.font = 'bold 13px monospace'; ctx.textAlign = 'center';
      ctx.fillText('▶ ' + goal + ' ◀', canvas.width / 2, 132);
      if (st.phase === 1 || st.phase === 2) { ctx.fillStyle = '#b39ddb'; ctx.font = 'bold 10px monospace'; ctx.fillText('PINK RINGS: JUMP OVER THEM', canvas.width / 2, 146); }
    }
    if (st.victory) {
      st.victory++;
      ctx.save(); ctx.textAlign = 'center';
      ctx.fillStyle = `rgba(5,3,13,${Math.min(0.7, st.victory / 60)})`; ctx.fillRect(0, 150, canvas.width, 150);
      ctx.fillStyle = Math.floor(time / 150) % 2 ? '#ffd740' : '#ff4fd8'; ctx.font = 'bold 44px monospace';
      ctx.fillText('DECOY SCRAPPED!', canvas.width / 2, 210);
      ctx.fillStyle = '#00e5ff'; ctx.font = 'bold 17px monospace';
      ctx.fillText('THE REAL CORTEX ESCAPED TO HIS CASTLE  //  +15000 TEAM  //  +2500 EACH', canvas.width / 2, 246);
      ctx.fillStyle = '#b39ddb'; ctx.font = 'italic bold 20px monospace';
      ctx.fillText('TO BE CONTINUED...', canvas.width / 2, 282);
      ctx.restore();
      if (st.victory > 420) st.victory = 0;
    }
  }

  // stage 7 background: the brain lab
  function labBg(t) {
    const HZ = window.Game.Scenery.HORIZON, wrap = (x, f, p, m = 200) => ((x - cameraX * f) % p + p) % p - m;
    const g = ctx.createLinearGradient(0, 0, 0, HZ); g.addColorStop(0, '#08020f'); g.addColorStop(1, '#1d0a2a');
    ctx.fillStyle = g; ctx.fillRect(0, 0, canvas.width, HZ);
    // far wall of specimen tanks
    for (let k = 0; k < 8; k++) {
      const x = wrap(k * 170, 0.25, 1360, 120);
      ctx.fillStyle = 'rgba(118,255,3,0.12)'; ctx.fillRect(x, 70, 54, 120);
      ctx.strokeStyle = '#37474f'; ctx.lineWidth = 3; ctx.strokeRect(x, 70, 54, 120);
      ctx.fillStyle = '#263238'; ctx.fillRect(x - 4, 60, 62, 12); ctx.fillRect(x - 4, 188, 62, 14);
      ctx.save(); ctx.translate(x + 27, 120 + Math.sin(t * 0.002 + k) * 5); ctx.globalAlpha = 0.6; glassBrain(14, t); ctx.restore();
      for (let b = 0; b < 3; b++) { const by = 186 - ((t * 0.03 + b * 40 + k * 13) % 110); ctx.fillStyle = 'rgba(200,255,200,0.5)'; ctx.fillRect(x + 10 + b * 15, by, 2, 2); }
    }
    // ceiling cables
    ctx.strokeStyle = '#1a1a24'; ctx.lineWidth = 6;
    for (let k = 0; k < 7; k++) { const x = wrap(k * 160, 0.4, 1120, 160); ctx.beginPath(); ctx.moveTo(x, 0); ctx.bezierCurveTo(x + 40, 60, x + 100, 40, x + 160, 0); ctx.stroke(); }
    // brainwave monitors
    for (let k = 0; k < 3; k++) {
      const x = wrap(k * 420 + 230, 0.45, 1260, 220);
      ctx.fillStyle = '#05010a'; ctx.strokeStyle = '#ff4fd8'; ctx.lineWidth = 2; ctx.fillRect(x, 26, 120, 40); ctx.strokeRect(x, 26, 120, 40);
      ctx.strokeStyle = '#ff80ab'; ctx.lineWidth = 1.5; ctx.beginPath();
      for (let i = 0; i <= 116; i += 3) ctx.lineTo(x + 2 + i, 46 + Math.sin((i + t * 0.2) * 0.15) * 8 * Math.sin(t * 0.001 + k));
      ctx.stroke();
    }
    // floor: dark plating with glowing fluid channels
    const fl = ctx.createLinearGradient(0, HZ, 0, 520); fl.addColorStop(0, '#2a1a33'); fl.addColorStop(1, '#0b0610');
    ctx.fillStyle = fl; ctx.fillRect(0, HZ, canvas.width, 300);
    ctx.fillStyle = '#ff4fd8'; ctx.fillRect(0, HZ, canvas.width, 3);
    [300, 420].forEach((cy, i) => {
      ctx.fillStyle = 'rgba(118,255,3,0.18)'; ctx.fillRect(0, cy, canvas.width, 8);
      const off = (t * 0.06 * (i ? -1 : 1) + cameraX) % 60;
      ctx.fillStyle = 'rgba(178,255,89,0.6)';
      for (let x = -off; x < canvas.width; x += 60) ctx.fillRect(x, cy + 3, 16, 2);
    });
    if (typeof drawFloorGrid === 'function') drawFloorGrid('rgba(255, 79, 216, 0.08)');
  }

  // ---------------- hooks ----------------
  window.Game.Scenery.register(STAGE, labBg, null);

  // final-zone spawn
  const baseSpawn = spawnZoneEnemies;
  // eslint-disable-next-line no-func-assign
  spawnZoneEnemies = function (zIdx) {
    if (window.Game.mode === 'arena' && currentStageIdx() === STAGE && zIdx === LAST_ZONE) return spawnBoss();
    st.active = st.active && currentStageIdx() === STAGE;
    return baseSpawn(zIdx);
  };
  // music + props for the lab
  const baseSetup = setupLevel;
  // eslint-disable-next-line no-func-assign
  setupLevel = function (w) {
    st = fresh();
    baseSetup(w);
    if (window.Game.mode === 'arena' && currentStageIdx() === STAGE) {
      if (window.Game.Props) window.Game.Props.setup(6, false);
      if (window.Game.Sound) window.Game.Sound.startMusic(9);
      addPopup(canvas.width / 2, 215, 'FINAL LEVEL — THE CORTEX AWAITS', '#ff4fd8');
    }
  };

  // custom AIs (tank, guards, spider) ride on the drone hook
  const Fl = window.Game.Flight;
  const baseDroneUpd = Fl.updateDrone, baseDroneDraw = Fl.drawDrone;
  Fl.updateDrone = function (e) { if (e.cortexTank || e.cortexGuard || e.cortexSpider || e.cortexSwarm) return droneAI(e); return baseDroneUpd(e); };
  Fl.drawDrone = function (e, t) {
    if (e.cortexTank) return drawTank(e, t);
    if (e.cortexGuard) return drawGuard(e, t);
    if (e.cortexSpider) return drawSpider(e, t);
    if (e.cortexSwarm) return drawSwarm(e, t);
    return baseDroneDraw(e, t);
  };

  // phase changes + shield + "rip it back"
  const baseDamage = damageFighter;
  // eslint-disable-next-line no-func-assign
  damageFighter = function (target, dmg, knockX, sparkColor, attacker = null) {
    if (target && (target.cortexDying || target.decoyDone)) return;
    if (target && target.cortexTank && enemies.some(g => g.cortexGuard && g.hp > 0)) {
      if ((target._shieldMsg || 0) < performance.now()) { target._shieldMsg = performance.now() + 1200; addPopup(target.x, target.y - 240, 'SHIELDED! SMASH THE GUARDS FIRST!', '#00e676'); }
      addSparks(target.x + (Math.random() - 0.5) * 60, target.y - 120, '#00e676', 6);
      return;
    }
    if (target && target.cortexBody && attacker && attacker.isSquad) {
      target.ripMeter = (target.ripMeter || 0) + dmg;
      if (target.ripMeter >= 75 && (target.armId !== 'ripped' || target.legId !== 'ripped')) {
        target.ripMeter = 0;
        const key = target.armId !== 'ripped' && (target.legId === 'ripped' || Math.random() < 0.5) ? 'armId' : 'legId';
        droppedLimbs.push({ kind: key === 'armId' ? 'arm' : 'leg', partId: target[key], x: target.x + (Math.sign(knockX) || 1) * 50, y: target.y + 8, bob: 0 });
        target[key] = 'ripped';
        window.Game.Sound.rip(); addSparks(target.x, target.y - 60, '#ffd740', 22);
        addPopup(target.x, target.y - 160, 'RIPPED IT BACK! GRAB IT!', '#ffd740');
      }
    }
    baseDamage(target, dmg, knockX, sparkColor, attacker);
    if (!target || target.hp > 0) return;
    if (target.cortexTank) breakTank(target);
    else if (target.cortexBody) toSpider(target);
    else if (target.cortexSpider) win(target);
  };

  const L = window.Game.Levels;
  const baseLvlUpdate = L.update, baseUnder = L.drawUnder;
  L.update = function (t) { baseLvlUpdate(t); if (window.Game.mode === 'arena') update(); };
  L.drawUnder = function (t) { baseUnder(t); drawGround(t); };
  const Sc = window.Game.Scenery, baseFg = Sc.drawForeground;
  Sc.drawForeground = function (t) { baseFg(t); drawTop(t); };

  // ---------------- "FIGHT THE CORTEX" quick start ----------------
  function quickStart() {
    window.Game.deploySquad(false);
    wave = window.Game.STAGE_ORDER.indexOf(STAGE) + 1;
    setupLevel(wave);
    enemies = [];
    zoneIndex = LAST_ZONE; zoneLockX = levelWidth; cameraX = levelWidth - 960;
    squad.forEach((p, i) => { p.x = cameraX + 280 + (i % 2) * 70; p.y = 300 + i * 45; });
    spawnZoneEnemies(LAST_ZONE);
  }
  (function addButton() {
    const prac = [...document.querySelectorAll('button')].find(b => /PRACTICE/.test(b.textContent));
    if (!prac || document.getElementById('cortexBtn')) return;
    const b = document.createElement('button');
    b.id = 'cortexBtn'; b.className = prac.className; b.textContent = 'FIGHT THE CORTEX';
    b.style.cssText = (prac.getAttribute('style') || '') + ';border-color:#ff4fd8;color:#ff4fd8;';
    b.addEventListener('click', () => {
      document.getElementById('hangarOverlay').style.display = 'none';
      quickStart();
    });
    prac.parentNode.insertBefore(b, prac.nextSibling);
  })();

  return { drawBrainHead, quickStart, state: () => st, spawnBoss };
})();

// =========================================================
// BATTLE.JS - STADIUM BATTLE MODE (Smash-style)
// Damage % instead of health: the higher your %, the farther you fly.
// Get knocked off the arena (or launched off the top) and you lose a stock.
// Rules: STOCK or TIMED, FREE-FOR-ALL or TEAMS, any number of CPU bots, 7 arenas.
// Load AFTER game.js, levels.js, props.js and BEFORE specials.js.
// =========================================================

window.Game.Battle = (function () {
  const ARENAS = [
    { id: 'colosseum', name: 'NEON COLOSSEUM', stage: 0, desc: 'Floating stage high over the city', grav: 1, PL: 100, PR: 860 },
    { id: 'orbital', name: 'ORBITAL RING', stage: 2, desc: 'Low gravity: huge air, huge launches', grav: 0.6, PL: 140, PR: 820 },
    { id: 'overpass', name: 'HIGHWAY OVERPASS', stage: 3, desc: 'Traffic tears across the lanes', grav: 1, PL: 100, PR: 860 },
    { id: 'haunted', name: 'HAUNTED ARCADE', stage: 4, desc: 'Cursed CRTs zap the floor', grav: 1, PL: 110, PR: 850 },
    { id: 'rink', name: 'ICE MOON RINK', stage: 5, desc: 'Slippery: hard to stop at the edge', grav: 0.9, PL: 120, PR: 840 },
    { id: 'crusher', name: 'CRUSHER FACTORY', stage: 6, desc: 'Belts drag you to the edge, presses slam', grav: 1, PL: 100, PR: 860 },
    { id: 'scrapyard', name: 'SCRAPYARD PIT', stage: 1, desc: 'No gimmicks. Pure brawling.', grav: 1, PL: 90, PR: 870 }
  ];
  const TEAM_COLORS = [
    { name: 'RED', hex: '#ff1744' }, { name: 'BLUE', hex: '#2979ff' }, { name: 'GREEN', hex: '#00e676' }, { name: 'GOLD', hex: '#ffd740' }
  ];
  const LEVELS = ['EASY', 'NORMAL', 'HARD'];
  const HZ = 222;

  // ---------- setup config (persists between matches) ----------
  const setup = {
    rule: 'stock', stocks: 3, minutes: 3, teams: false, hazards: true, arena: 0, items: true, events: 1,
    slots: [ { team: 0, level: 1 }, { team: 1, level: 1 }, { team: 0, level: 1 }, { team: 1, level: 1 } ],
    bots: [] // { level, team, parts:{headId,armId,torsoId,legId}, colorIdx }
  };

  // ---------- match state ----------
  const st = { active: false, arena: ARENAS[0], frame: 0, countdown: 0, timer: 0, over: false, overT: 0, itemTimer: 600, outCount: 0, results: null, cfg: null };

  const arena = () => st.arena;
  const center = () => (arena().PL + arena().PR) / 2;
  const sameTeam = (a, b) => st.cfg && st.cfg.teams && a && b && a.team === b.team;

  function foesOf(f) {
    return squad.filter(t => t && t !== f && t.hp > 0 && !t.out && !(t.respawnT > 0) && !sameTeam(f, t));
  }

  // ---------- damage % + knockback ----------
  const baseDamage = damageFighter;
  // eslint-disable-next-line no-func-assign
  damageFighter = function (target, dmg, knockX, sparkColor, attacker = null) {
    if (window.Game.mode !== 'battle') return baseDamage(target, dmg, knockX, sparkColor, attacker);
    if (!target || target.hp <= 0 || target.out || (target.invulnTimer || 0) > 0 || target.respawnT > 0 || st.over) return;
    if (attacker && attacker !== target && sameTeam(attacker, target)) return; // no friendly fire
    dmg = Math.max(1, Math.round(dmg * 0.55));
    target.pct = Math.min(999, (target.pct || 0) + dmg);
    target.hitFlash = 6;
    shakeTimer = Math.max(shakeTimer, 4);
    window.Game.Sound.hit();
    addSparks(target.x, target.y - (target.z || 0) - 46, sparkColor, 14);
    addPopup(target.x, target.y - (target.z || 0) - 80, `${dmg}%`, '#ffd740');

    let dir = Math.sign(knockX);
    if (!dir && attacker) dir = Math.sign(target.x - attacker.x) || attacker.facing || 1;
    if (!dir) dir = target.x < center() ? 1 : -1;
    const weight = { colossus: 0.78, bunker: 0.9, orb: 1.22, synth: 1 }[target.torsoId] || 1;
    // knockback is mostly about how damaged you already are (the Smash rule)
    const force = (dmg * 0.16 + target.pct * 0.08) * weight * (1 + Math.min(1, Math.abs(knockX) / 60) * 0.3);
    target.kbVx = dir * force * 0.9;
    if (force > 5.5) { target.vz = Math.max(target.vz || 0, force * 0.72); target.z = Math.max(target.z || 0, 1); }
    if (force > 10) {
      target.knockdownTimer = Math.min(55, Math.round(force * 2.2));
      if (force > 15) { addPopup(target.x, target.y - 120, 'SMASH!!', '#ff1744'); shakeTimer = Math.max(shakeTimer, 12); window.Game.Items.rings.push({ x: target.x, y: target.y - 20, r: 10, life: 16, color: '#ffffff' }); }
    } else {
      target.stunned = Math.max(target.stunned || 0, Math.min(26, Math.round(5 + force * 1.6)));
    }
    if (attacker && attacker !== target) { target.lastHitBy = attacker; target.lastHitT = st.frame; }
    if (target.ridingTarget && force > 6) { target.ridingTarget.headRider = null; target.ridingTarget = null; }
  };

  // ---------- start a match ----------
  function randomParts() {
    const cat = window.Game.Catalog;
    const r = a => a[Math.floor(Math.random() * a.length)].id;
    return { headId: r(cat.heads), armId: r(cat.arms), torsoId: r(cat.torsos), legId: r(cat.legs) };
  }

  function start() {
    const cat = window.Game.Catalog;
    const cfg = JSON.parse(JSON.stringify({ rule: setup.rule, stocks: setup.stocks, minutes: setup.minutes, teams: setup.teams, hazards: setup.hazards, arena: setup.arena, items: setup.items, events: setup.events || 0 }));
    st.cfg = cfg;
    st.arena = ARENAS[cfg.arena] || ARENAS[0];
    st.frame = 0; st.countdown = 200; st.timer = cfg.minutes * 60 * 60; st.over = false; st.overT = 0; st.itemTimer = 480; st.outCount = 0; st.results = null;

    // roster: hangar slots P1-P4 (HUMAN / CPU / OFF) + extra bots
    const roster = [];
    window.Game.SquadSlots.forEach((s, i) => {
      const mode = cat.modes[s.modeIdx];
      if (mode === 'OFF') return;
      const col = cat.colors[s.colorIdx];
      roster.push({ isCpu: mode === 'CPU', slot: i, label: s.label || `P${i + 1}`, level: setup.slots[i].level, team: setup.slots[i].team,
        parts: { headId: cat.heads[s.headIdx].id, armId: cat.arms[s.armIdx].id, torsoId: cat.torsos[s.torsoIdx].id, legId: cat.legs[s.legIdx].id }, col });
    });
    setup.bots.forEach((b, i) => roster.push({ isCpu: true, slot: -1, label: `CPU${i + 5}`, level: b.level, team: b.team, parts: b.parts, col: cat.colors[b.colorIdx % cat.colors.length] }));

    squad = []; enemies = []; projectiles = []; powerups = []; barrels = []; pitGaps = []; floorTraps = []; droppedLimbs = []; incomingMissiles = [];
    teamScore = 0; overdriveCharge = 0; freezeTimer = 0; isPaused = false;
    cameraX = 0; zoneIndex = 0; zoneLockX = canvas.width; levelWidth = canvas.width;
    const A = st.arena, n = roster.length;
    roster.forEach((r, i) => {
      const x = A.PL + 60 + (A.PR - A.PL - 120) * (n === 1 ? 0.5 : i / (n - 1));
      const f = createFighter({ isSquad: true, isCpu: r.isCpu, slot: r.slot, label: r.label, x, y: 280 + (i % 4) * 55,
        ...r.parts, neonColor: cfg.teams ? TEAM_COLORS[r.team].hex : r.col.hex, accentColor: r.col.accent });
      Object.assign(f, { team: cfg.teams ? r.team : i, stocks: cfg.rule === 'stock' ? cfg.stocks : 99, pct: 0, kos: 0, falls: 0, sds: 0,
        cpuLevel: r.level, slotHuman: !r.isCpu, orig: { ...r.parts }, facing: x < center() ? 1 : -1, specialCharge: 30, lives: 1 });
      squad.push(f);
    });

    if (window.Game.Props) { window.Game.Props.reset(); }
    if (window.Game.Levels) window.Game.Levels.setup(A.stage, canvas.width, { hazards: cfg.hazards });
    if (window.Game.Specials) window.Game.Specials.clear();
    window.Game.mode = 'battle';
    st.active = true;
    const ov = document.getElementById('hangarOverlay'); if (ov) ov.style.display = 'none';
    closeSetup();
    if (window.Game.Sound) window.Game.Sound.startMusic(A.stage);
    addPopup(canvas.width / 2, 150, `STADIUM BATTLE // ${A.name}`, '#ffd740');
  }

  // ---------- per-fighter pre-update (called from updateSquad) ----------
  function pre(p) {
    if (st.over) return true;
    if (p.out) return true;
    if (p.respawnT > 0) { p.respawnT--; if (p.respawnT === 0) respawn(p); return true; }
    if (st.countdown > 0) return true;
    if (squad.some(q => q !== p && q.carrying === p)) return true;
    const A = arena();

    // thrown through the air
    if (Math.abs(p.thrownVx || 0) > 0.5) {
      p.x += p.thrownVx; p.thrownVx *= 0.95;
      p.z = Math.max(0, p.z + p.vz); p.vz -= 0.55 * A.grav;
      foesOf(p.thrownOwner || p).forEach(o => {
        if (o !== p && o !== p.thrownOwner && Math.hypot(o.x - p.x, o.y - p.y) < 46 && !(o.knockdownTimer > 0)) { o.knockdownTimer = 30; damageFighter(o, 14, Math.sign(p.thrownVx) * 20, '#ffd740', p.thrownOwner); }
      });
      if (p.x < -70 || p.x > canvas.width + 70) { koFighter(p, 'side'); return true; }
      if (p.z <= 0) { p.z = 0; p.vz = 0; const vx = p.thrownVx; p.thrownVx = 0; damageFighter(p, 12, Math.sign(vx) * 30, '#ff4081', p.thrownOwner); }
      return true;
    }

    // lighter gravity arenas
    if (A.grav !== 1 && (p.z > 0 || p.vz !== 0)) p.vz += 0.65 * (1 - A.grav);

    // knockback slide / flight
    if (Math.abs(p.kbVx || 0) > 0.2) { p.x += p.kbVx; p.kbVx *= p.z > 2 ? 0.96 : 0.86; } else p.kbVx = 0;

    // blast zones
    if (p.x < -70 || p.x > canvas.width + 70 || p.z > 430) { koFighter(p, p.z > 430 ? 'star' : 'side'); return true; }

    // falling into the void
    if (p.falling) {
      // jetpack pulls you out of a fall
      if ((p.jetpack || p.legId === 'jetBoots') && (p.jetFuel ?? 100) > 0 && (p.isCpu || window.Game.readSlotInput(p.slot).jumpHeld)) { p.falling = 0; p.z = 1; p.vz = 6; return false; }
      p.falling++;
      p.z -= 4 + p.falling * 0.7;
      const wantJump = p.isCpu ? (p.falling > 3 && Math.random() < [0.12, 0.3, 0.6][p.cpuLevel || 1]) : window.Game.readSlotInput(p.slot).jump;
      if (p.falling < 18 && !p.airJumpUsed && wantJump && p.legId !== 'ripped') {
        p.airJumpUsed = true; p.falling = 0; p.z = 2; p.vz = 13;
        if (p.isCpu) p.kbVx = Math.sign(center() - p.x) * 2.5;
        window.Game.Sound.jump(); addSparks(p.x, p.y, p.neonColor, 12);
        addPopup(p.x, p.y - 60, 'RECOVERY!', '#00e676');
        return false;
      }
      if (p.falling > 34) koFighter(p, 'fall');
      return true;
    }
    const onPlat = p.x >= A.PL && p.x <= A.PR;
    if ((p.z || 0) <= 0.5 && !onPlat && !p.ridingTarget) {
      p.falling = 1; p.z = 0; p.vz = 0;
      if (p.carrying) { p.carrying = null; }
      return true;
    }
    if ((p.z || 0) <= 0.5 && onPlat) p.airJumpUsed = false;
    return false;
  }

  function koFighter(p, kind) {
    p.falling = 0;
    const credit = p.lastHitBy && p.lastHitBy !== p && (st.frame - (p.lastHitT || 0)) < 540 && !p.lastHitBy.out ? p.lastHitBy : null;
    if (credit) credit.kos++; else p.sds++;
    p.falls++;
    // clean up holds
    squad.forEach(q => { if (q.carrying === p) q.carrying = null; });
    if (p.carrying) p.carrying = null;
    if (p.headRider) { p.headRider.ridingTarget = null; p.headRider = null; }
    if (p.ridingTarget) { p.ridingTarget.headRider = null; p.ridingTarget = null; }
    p.usingSpecial = null; p.carryingItem = null; p.kbVx = 0; p.thrownVx = 0;
    // big KO effect at the edge
    const ex = Math.max(20, Math.min(canvas.width - 20, p.x));
    const ey = kind === 'star' ? 60 : Math.max(60, p.y - Math.max(0, p.z));
    window.Game.Sound.boom(); shakeTimer = Math.max(shakeTimer, 22);
    for (let k = 0; k < 3; k++) window.Game.Items.rings.push({ x: ex + cameraX, y: ey, r: 10 + k * 20, life: 18 + k * 4, color: k ? p.neonColor : '#ffffff' });
    addSparks(ex + cameraX, ey, p.neonColor, 40);
    addPopup(ex + cameraX, ey - 30, credit ? `KO! +1 ${credit.label}` : (kind === 'fall' ? 'SELF-DESTRUCT!' : 'KO!'), credit ? credit.neonColor : '#ff4081');
    st.koFlash = { x: ex, y: ey, t: 16, color: p.neonColor };

    if (st.cfg.rule === 'stock') {
      p.stocks--;
      if (p.stocks <= 0) {
        p.out = true; p.hp = 0; p.outOrder = ++st.outCount;
        addPopup(canvas.width / 2, 200, `${p.label} ELIMINATED!`, '#ff1744');
        return;
      }
    }
    p.hp = 0; p.respawnT = 100;
  }

  function respawn(p) {
    const A = arena();
    Object.assign(p, p.orig);
    p.hp = p.maxHp; p.pct = 0;
    p.x = center() + (Math.random() - 0.5) * (A.PR - A.PL - 200);
    p.y = 290 + Math.random() * 160; p.z = 240; p.vz = 0;
    p.invulnTimer = 170; p.kbVx = 0; p.stunned = 0; p.knockdownTimer = 0; p.falling = 0; p.airJumpUsed = false;
    p.downed = false; p.lastHitBy = null; p.jetpack = false; p.jetOn = false;
    addPopup(p.x, p.y - 200, `${p.label} IS BACK!`, p.neonColor);
  }

  // ---------- items: crates fall into the arena ----------
  function applyPickup(pu, p) {
    const foes = foesOf(p);
    switch (pu.id) {
      case 'turboBolt': p.warpTimer = 360; break;
      case 'repairKit': p.pct = Math.max(0, (p.pct || 0) - 40); addPopup(p.x, p.y - 120, '-40% DAMAGE', '#00e676'); break;
      case 'powerHeart': p.pct = Math.max(0, (p.pct || 0) - 90); addPopup(p.x, p.y - 120, 'REPAIRED -90%!', '#ff4081'); break;
      case 'sodaCan': p.pct = Math.max(0, (p.pct || 0) - 15); break;
      case 'cryoBomb': foes.forEach(f => { f.stunned = Math.max(f.stunned || 0, 110); }); addPopup(canvas.width / 2, 170, 'EVERYONE ELSE FROZEN!', '#80d8ff'); break;
      case 'boomCube':
        shakeTimer = 16; window.Game.Sound.boom();
        foes.forEach(f => { if (Math.hypot(f.x - p.x, f.y - p.y) < 220) damageFighter(f, 22, Math.sign(f.x - p.x || 1) * 40, '#ff5252', p); });
        break;
      case 'scrapCoin': p.specialCharge = Math.min(100, (p.specialCharge || 0) + 25); break;
      case 'energyCell': p.specialCharge = 100; addPopup(p.x, p.y - 120, 'SPECIAL CHARGED!', '#00e5ff'); break;
      case 'jetpack': if (window.Game.Flight) window.Game.Flight.give(p, 600); addPopup(p.x, p.y - 120, 'JETPACK! 10 SECONDS OF FLIGHT', '#ff9100'); break;
    }
  }

  // ---------- match update ----------
  function update() {
    if (!st.active) return;
    if (st.countdown > 0) {
      st.countdown--;
      if (st.countdown % 60 === 0 && st.countdown > 0) window.Game.Sound.missileWarn();
      if (st.countdown === 0) { window.Game.Sound.overdrive(); }
      return;
    }
    st.frame++;
    if (st.over) { st.overT++; return; }
    if (st.cfg.rule === 'time') {
      st.timer--;
      if (st.timer > 0 && st.timer <= 600 && st.timer % 60 === 0) window.Game.Sound.missileWarn();
      if (st.timer <= 0) return endMatch();
    }
    // stock: is only one team left?
    if (st.cfg.rule === 'stock') {
      const teamsLeft = new Set(squad.filter(f => !f.out).map(f => f.team));
      if (teamsLeft.size <= 1) return endMatch();
    }
    // items
    if (st.cfg.items && window.Game.Props && --st.itemTimer <= 0) {
      st.itemTimer = 420 + Math.floor(Math.random() * 360);
      const crates = window.Game.Props.list().length;
      if (crates < 3) {
        const A = arena();
        const kind = Math.random() < 0.25 ? 'iceblock' : 'crate';
        window.Game.Props.spawn(kind, A.PL + 70 + Math.random() * (A.PR - A.PL - 140), 280 + Math.random() * 190);
        addPopup(canvas.width / 2, 140, 'ITEM CRATE DROPPED!', '#ffd740');
      }
    }
  }

  function score(f) { return f.kos - f.falls; }
  function endMatch() {
    st.over = true; st.overT = 0;
    window.Game.Sound.overdrive();
    const fs = squad.slice();
    let rows;
    if (st.cfg.rule === 'stock') rows = fs.sort((a, b) => (a.out ? a.outOrder : 999) === (b.out ? b.outOrder : 999) ? b.kos - a.kos : (b.out ? b.outOrder : 999) - (a.out ? a.outOrder : 999));
    else rows = fs.sort((a, b) => score(b) - score(a) || b.kos - a.kos);
    let winnerText;
    if (st.cfg.teams) {
      const tally = {};
      fs.forEach(f => { tally[f.team] = tally[f.team] || { alive: 0, score: 0 }; if (!f.out) tally[f.team].alive++; tally[f.team].score += score(f); });
      const teams = Object.keys(tally).map(Number);
      teams.sort((a, b) => st.cfg.rule === 'stock' ? tally[b].alive - tally[a].alive || tally[b].score - tally[a].score : tally[b].score - tally[a].score);
      const top = teams[0];
      const tie = teams.length > 1 && (st.cfg.rule === 'stock' ? tally[teams[1]].alive === tally[top].alive && tally[teams[1]].score === tally[top].score : tally[teams[1]].score === tally[top].score);
      winnerText = tie ? 'DRAW!' : `${TEAM_COLORS[top].name} TEAM WINS!`;
      st.winners = tie ? [] : fs.filter(f => f.team === top);
      st.winColor = tie ? '#ffffff' : TEAM_COLORS[top].hex;
    } else {
      const top = rows[0];
      const tie = rows[1] && st.cfg.rule === 'time' && score(rows[1]) === score(top) && rows[1].kos === top.kos;
      winnerText = tie ? 'SUDDEN DRAW!' : `${top.label} WINS!`;
      st.winners = tie ? [] : [top];
      st.winColor = tie ? '#ffffff' : top.neonColor;
    }
    st.results = { rows, winnerText };
    if (window.Game.Records) window.Game.Records.recordBattle(st);
  }

  // ---------- CPU brains ----------
  function cpuThink(p, baseSpeed) {
    const A = arena();
    const lvl = p.cpuLevel ?? 1;
    const c = center();
    const move = (vx, vy) => {
      let nx = p.x + vx;
      if ((p.z || 0) <= 0.5 && (nx < A.PL + 26 || nx > A.PR - 26) && Math.sign(vx) === Math.sign(nx - c)) vx = 0; // don't walk off
      p.vx = vx; p.vy = vy;
      p.x = Math.max(cameraX + 35, Math.min(zoneLockX - 35, p.x + vx));
      p.y = Math.max(245, Math.min(495, p.y + vy));
    };
    // airborne off the stage: steer home and use the double jump
    if ((p.z || 0) > 0 && (p.x < A.PL + 20 || p.x > A.PR - 20)) {
      move(Math.sign(c - p.x) * baseSpeed, 0); p.facing = Math.sign(c - p.x) || 1;
      if (p.vz < -1 && !p.airJumpUsed && p.legId !== 'ripped' && Math.random() < [0.2, 0.5, 0.9][lvl]) { p.airJumpUsed = true; p.vz = 11; window.Game.Sound.jump(); }
      return;
    }
    // somebody on my head: spike them!
    if (p.headRider && Math.random() < [0.01, 0.03, 0.06][lvl]) { triggerSomersault(p, -p.facing); return; }
    // carrying someone: haul them to the nearest edge and throw
    if (p.carrying) {
      const edgeDir = p.x < c ? -1 : 1;
      p.facing = edgeDir;
      p.carryT = (p.carryT || 0) + 1;
      const edgeX = edgeDir < 0 ? A.PL : A.PR;
      if (Math.abs(edgeX - p.x) > 150 && p.carryT < 80) move(edgeDir * baseSpeed * 0.8, 0);
      else { p.carryT = 0; if (lvl >= 1 && (p.carrying.pct || 0) < 50 && Math.random() < 0.5) triggerGrabAction(p); else throwCarriedEnemy(p); }
      return;
    }
    // holding an item: chuck it at someone
    if (p.carryingItem) {
      const t = nearestFoe(p);
      if (t) { p.facing = Math.sign(t.x - p.x) || 1; if (Math.abs(t.y - p.y) < 30 || Math.random() < 0.02) triggerAttack(p); else move(0, Math.sign(t.y - p.y) * baseSpeed * 0.7); }
      return;
    }
    // pick a target (re-think every so often; slower on easy)
    p.aiTick = (p.aiTick || 0) - 1;
    if (p.aiTick <= 0 || !p.aiTarget || p.aiTarget.hp <= 0 || p.aiTarget.out || sameTeam(p, p.aiTarget)) {
      p.aiTick = [45, 25, 12][lvl];
      const item = powerups.find(pu => Math.hypot(pu.x - p.x, pu.y - p.y) < 260 && pu.x > A.PL + 30 && pu.x < A.PR - 30);
      p.aiItem = (item && ((p.pct || 0) > 40 || Math.random() < 0.4)) ? item : null;
      p.aiTarget = nearestFoe(p, lvl >= 2);
    }
    if (p.aiItem && powerups.includes(p.aiItem)) {
      const dx = p.aiItem.x - p.x, dy = p.aiItem.y - p.y;
      p.facing = dx >= 0 ? 1 : -1;
      move(Math.abs(dx) > 8 ? Math.sign(dx) * baseSpeed * 0.85 : 0, Math.abs(dy) > 8 ? Math.sign(dy) * baseSpeed * 0.65 : 0);
      return;
    }
    // smash a crate if one is close and nobody is
    const t = p.aiTarget;
    if (!t) { move(Math.sign(c - p.x) * baseSpeed * 0.4, 0); return; }
    const dx = t.x - p.x, dy = t.y - p.y;
    p.facing = dx >= 0 ? 1 : -1;
    const ranged = ['laserBlaster', 'novaWand', 'balloonGun', 'flamethrower'].includes(p.armId);
    const want = ranged ? (p.armId === 'flamethrower' ? 120 : 190) : 54;
    // stay back from the edge when the target is near it (bait them instead)
    let vx = Math.abs(dx) > want ? Math.sign(dx) * baseSpeed * [0.6, 0.8, 0.92][lvl] : (Math.abs(dx) < want * 0.5 && ranged ? -Math.sign(dx) * baseSpeed * 0.5 : 0);
    const vy = Math.abs(dy) > 14 ? Math.sign(dy) * baseSpeed * 0.65 : 0;
    move(vx, vy);
    // dodge incoming shots
    if (lvl >= 1 && projectiles.some(pr => pr.owner !== p && Math.abs(pr.y - (p.y - 50)) < 40 && Math.abs(pr.x - p.x) < 120 && Math.sign(p.x - pr.x) === Math.sign(pr.vx)) && Math.random() < [0, 0.08, 0.2][lvl]) {
      if (p.z === 0 && p.legId !== 'ripped') { p.vz = 11.5; window.Game.Sound.jump(); }
    }
    // attack!
    const inRange = Math.abs(dx) <= want + 28 && Math.abs(dy) <= 24;
    if (inRange && Math.random() < [0.02, 0.045, 0.085][lvl]) {
      const roll = Math.random();
      if (!ranged && lvl >= 1 && (t.pct || 0) > 70 && roll < 0.22 && p.legId !== 'ripped') triggerGrabAction(p);
      else if (roll < 0.3) triggerAttack(p, true);
      else triggerAttack(p, false);
    }
    // occasional jump-in / somersault dodge
    if (p.z === 0 && p.legId !== 'ripped' && Math.random() < [0.002, 0.006, 0.012][lvl]) { p.vz = 11.5; window.Game.Sound.jump(); }
  }

  function nearestFoe(p, preferHurt) {
    let best = null, bd = Infinity;
    foesOf(p).forEach(f => {
      let d = Math.hypot(f.x - p.x, (f.y - p.y) * 1.5);
      if (preferHurt) d -= (f.pct || 0) * 1.2;
      if (f.slotHuman) d -= 12;
      if (d < bd) { bd = d; best = f; }
    });
    return best;
  }

  // ---------- drawing ----------
  function drawUnder(time) {
    const A = arena();
    // the void on both sides of the platform
    [[0, A.PL], [A.PR, canvas.width]].forEach(([x0, x1]) => {
      const g = ctx.createLinearGradient(0, HZ, 0, 520);
      g.addColorStop(0, 'rgba(5,2,15,0.92)'); g.addColorStop(1, '#000000');
      ctx.fillStyle = g; ctx.fillRect(x0, HZ, x1 - x0, 300);
      for (let k = 0; k < 10; k++) {
        const px = x0 + ((k * 37 + time * 0.01) % Math.max(1, x1 - x0));
        const py = 520 - ((time * 0.05 + k * 53) % 300);
        ctx.fillStyle = 'rgba(179,136,255,0.5)'; ctx.fillRect(px, py, 2, 2);
      }
    });
    // glowing platform rims with hazard stripes
    [A.PL, A.PR].forEach((ex, side) => {
      ctx.save();
      ctx.shadowColor = '#ff4fd8'; ctx.shadowBlur = 16;
      ctx.fillStyle = '#ff4fd8'; ctx.fillRect(ex - 2, HZ, 4, 300);
      ctx.restore();
      ctx.save(); ctx.beginPath(); ctx.rect(side ? ex : ex - 10, HZ, 10, 300); ctx.clip();
      ctx.fillStyle = '#ffd740'; ctx.fillRect(side ? ex : ex - 10, HZ, 10, 300);
      ctx.fillStyle = '#111'; for (let y = HZ - 20; y < 520; y += 20) { ctx.beginPath(); ctx.moveTo(side ? ex : ex - 10, y); ctx.lineTo(side ? ex + 10 : ex, y + 10); ctx.lineTo(side ? ex + 10 : ex, y + 20); ctx.lineTo(side ? ex : ex - 10, y + 10); ctx.fill(); }
      ctx.restore();
    });
    // team / player rings under feet + respawn halos
    squad.forEach(f => {
      if (f.hp <= 0 || f.out) return;
      const sx = f.x - cameraX;
      const col = st.cfg.teams ? TEAM_COLORS[f.team].hex : f.neonColor;
      ctx.strokeStyle = col; ctx.lineWidth = 2; ctx.globalAlpha = f.falling ? 0.2 : 0.75;
      ctx.beginPath(); ctx.ellipse(sx, f.y, 26, 8, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.globalAlpha = 1;
      if (f.invulnTimer > 0 && Math.floor(time / 90) % 2 === 0) {
        ctx.strokeStyle = '#ffffff'; ctx.beginPath(); ctx.ellipse(sx, f.y - (f.z || 0) - 45, 34, 52, 0, 0, Math.PI * 2); ctx.stroke();
      }
    });
  }

  function pctColor(p) {
    if (p < 40) return '#ffffff';
    if (p < 80) return '#ffd740';
    if (p < 120) return '#ff9100';
    return '#ff1744';
  }

  function drawHud(time) {
    const cfg = st.cfg;
    // top banner: arena + timer / stock
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(8,5,20,0.75)'; ctx.fillRect(canvas.width / 2 - 170, 6, 340, 40);
    ctx.strokeStyle = '#ff4fd8'; ctx.lineWidth = 2; ctx.strokeRect(canvas.width / 2 - 170, 6, 340, 40);
    ctx.fillStyle = '#b388ff'; ctx.font = 'bold 10px monospace';
    ctx.fillText(`${st.arena.name}  //  ${cfg.teams ? 'TEAMS' : 'FREE-FOR-ALL'}`, canvas.width / 2, 20);
    ctx.font = 'bold 18px monospace';
    if (cfg.rule === 'time') {
      const secs = Math.max(0, Math.ceil(st.timer / 60));
      ctx.fillStyle = secs <= 10 ? (Math.floor(time / 200) % 2 ? '#ff1744' : '#ffffff') : '#ffd740';
      ctx.fillText(`${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}`, canvas.width / 2, 40);
    } else {
      ctx.fillStyle = '#ffd740'; ctx.fillText(`STOCK BATTLE x${cfg.stocks}`, canvas.width / 2, 40);
    }

    // fighter cards along the bottom
    const n = squad.length;
    const gap = 6, cw = Math.min(170, (canvas.width - 20 - gap * (n - 1)) / n), ch = 54;
    const x0 = (canvas.width - (cw * n + gap * (n - 1))) / 2, y0 = canvas.height - ch - 6;
    squad.forEach((f, i) => {
      const x = x0 + i * (cw + gap);
      const col = cfg.teams ? TEAM_COLORS[f.team].hex : f.neonColor;
      ctx.globalAlpha = f.out ? 0.4 : 1;
      ctx.fillStyle = 'rgba(8,5,20,0.82)'; ctx.fillRect(x, y0, cw, ch);
      ctx.strokeStyle = col; ctx.lineWidth = 2; ctx.strokeRect(x, y0, cw, ch);
      ctx.fillStyle = col; ctx.fillRect(x, y0, 4, ch);
      ctx.textAlign = 'left'; ctx.font = `bold ${cw < 110 ? 9 : 11}px monospace`; ctx.fillStyle = col;
      ctx.fillText(f.label + (f.isCpu ? ` ${LEVELS[f.cpuLevel ?? 1][0]}` : ''), x + 8, y0 + 13);
      // big damage %
      const pct = Math.round(f.pct || 0);
      const shake = (f.hitFlash > 0) ? (Math.random() - 0.5) * 4 : 0;
      ctx.font = `bold ${cw < 110 ? 18 : 24}px monospace`; ctx.textAlign = 'right';
      ctx.fillStyle = f.out ? '#777' : (f.respawnT > 0 ? '#555' : pctColor(pct));
      ctx.fillText(f.out ? 'OUT' : `${pct}%`, x + cw - 8 + shake, y0 + 37 + shake);
      // stocks or score
      ctx.textAlign = 'left'; ctx.font = 'bold 9px monospace';
      if (cfg.rule === 'stock') {
        for (let s = 0; s < Math.min(f.stocks, 9); s++) { ctx.fillStyle = col; ctx.beginPath(); ctx.arc(x + 12 + s * 10, y0 + 26, 3.5, 0, Math.PI * 2); ctx.fill(); }
        if (f.stocks > 9) { ctx.fillStyle = '#fff'; ctx.fillText(`x${f.stocks}`, x + 10, y0 + 30); }
      } else {
        ctx.fillStyle = '#fff'; ctx.fillText(`KO ${f.kos}  FALL ${f.falls}`, x + 8, y0 + 29);
      }
      // special meter
      const spc = Math.min(100, f.specialCharge || 0);
      ctx.fillStyle = '#1f1638'; ctx.fillRect(x + 8, y0 + ch - 9, cw - 16, 4);
      ctx.fillStyle = spc >= 100 ? (Math.floor(time / 150) % 2 ? '#ffd740' : '#fff') : '#b388ff';
      ctx.fillRect(x + 8, y0 + ch - 9, (cw - 16) * spc / 100, 4);
      ctx.globalAlpha = 1;
    });

    // KO flash streak
    if (st.koFlash && st.koFlash.t > 0) {
      const k = st.koFlash; k.t--;
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = k.t / 16;
      const g = ctx.createRadialGradient(k.x, k.y, 5, k.x, k.y, 160);
      g.addColorStop(0, '#ffffff'); g.addColorStop(0.3, k.color); g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g; ctx.fillRect(k.x - 160, k.y - 160, 320, 320); ctx.restore();
    }

    // 3-2-1-GO
    const c = st.countdown;
    const goT = c === 0 ? st.frame : 999;
    if (c > 0 || goT < 45) {
      const txt = c > 140 ? '3' : c > 80 ? '2' : c > 20 ? '1' : 'GO!';
      ctx.textAlign = 'center'; ctx.font = 'bold 90px monospace';
      ctx.fillStyle = txt === 'GO!' ? '#00e676' : '#ffd740';
      ctx.shadowColor = ctx.fillStyle; ctx.shadowBlur = 30;
      ctx.fillText(txt, canvas.width / 2, 270);
      ctx.shadowBlur = 0;
    }

    if (st.over && st.results) drawResults(time);
  }

  function drawResults(time) {
    const r = st.results;
    ctx.fillStyle = 'rgba(5,3,13,0.88)'; ctx.fillRect(140, 70, 680, 380);
    ctx.strokeStyle = st.winColor; ctx.lineWidth = 3; ctx.strokeRect(140, 70, 680, 380);
    ctx.textAlign = 'center'; ctx.font = 'bold 34px monospace'; ctx.fillStyle = st.winColor;
    ctx.shadowColor = st.winColor; ctx.shadowBlur = 20;
    ctx.fillText(r.winnerText, canvas.width / 2, 118); ctx.shadowBlur = 0;
    // confetti
    for (let k = 0; k < 30; k++) {
      const cx = 150 + ((k * 97 + time * 0.08) % 660), cy = 80 + ((k * 53 + time * 0.12 * (1 + k % 3)) % 360);
      ctx.fillStyle = ['#ff4081', '#00e5ff', '#ffd740', '#76ff03'][k % 4]; ctx.fillRect(cx, cy, 4, 4);
    }
    ctx.font = 'bold 12px monospace'; ctx.fillStyle = '#b388ff';
    ctx.fillText('#      FIGHTER          KOs    FALLS   SELF-KO   SCORE', canvas.width / 2, 150);
    r.rows.slice(0, 10).forEach((f, i) => {
      const y = 174 + i * 22;
      ctx.fillStyle = i === 0 ? '#ffd740' : (st.cfg.teams ? TEAM_COLORS[f.team].hex : f.neonColor);
      ctx.font = 'bold 13px monospace';
      const name = (f.label + (f.isCpu ? ' (CPU)' : '')).padEnd(16, ' ');
      ctx.fillText(`${String(i + 1).padStart(2, ' ')}    ${name} ${String(f.kos).padStart(3)}    ${String(f.falls).padStart(4)}    ${String(f.sds).padStart(5)}    ${String(score(f)).padStart(5)}`, canvas.width / 2, y);
    });
    if (st.overT > 60) {
      ctx.font = 'bold 13px monospace'; ctx.fillStyle = '#00e676';
      ctx.fillText('[ATTACK] REMATCH    [JUMP] BATTLE SETUP    [PAUSE] HANGAR', canvas.width / 2, 432);
      for (let s = 0; s < 4; s++) {
        const inp = window.Game.readSlotInput(s);
        if (inp.attack || inp.kick) { start(); return; }
        if (inp.jump) { toHangar(); openSetup(); return; }
        if (inp.pause) { toHangar(); return; }
      }
    }
  }

  function toHangar() {
    st.active = false; st.over = false; isPaused = false;
    window.Game.mode = 'hangar';
    squad = []; enemies = [];
    const ov = document.getElementById('hangarOverlay'); if (ov) ov.style.display = 'flex';
    if (window.Game.Sound) window.Game.Sound.stopMusic();
  }

  // =========================================================
  // SETUP SCREEN
  // =========================================================
  let ui = null;
  function buildUi() {
    if (ui) return ui;
    const css = document.createElement('style');
    css.textContent = `
      #battleMenu { display:none; position:absolute; inset:2% 3%; z-index:45; background:linear-gradient(180deg, rgba(20,6,30,0.98), rgba(5,3,13,0.98));
        border:2px solid #ffd740; box-shadow:0 0 30px rgba(255,215,64,0.3); padding:10px 16px; color:#fff; font-family:'Courier New', monospace;
        flex-direction:column; gap:8px; overflow:auto; }
      #battleMenu h2 { margin:0; text-align:center; color:#ff4fd8; letter-spacing:5px; font-size:22px; text-shadow:0 0 12px #ff4fd8; }
      #battleMenu .sub { text-align:center; color:#b388ff; font-size:11px; }
      #battleMenu .rules { display:flex; gap:8px; justify-content:center; flex-wrap:wrap; }
      #battleMenu .rules button { padding:6px 12px; font-size:12px; }
      #battleMenu .arenas { display:grid; grid-template-columns:repeat(auto-fill, minmax(150px, 1fr)); gap:6px; }
      #battleMenu .arena { border:1px solid #3a2e5c; background:#110a22; padding:6px; cursor:pointer; text-align:left; color:#fff; font-family:inherit; }
      #battleMenu .arena b { color:#ffd740; font-size:12px; display:block; }
      #battleMenu .arena span { color:#b39ddb; font-size:10px; }
      #battleMenu .arena.on { border-color:#00e5ff; background:#0b2a3a; box-shadow:0 0 10px rgba(0,229,255,0.4); }
      #battleMenu table { width:100%; border-collapse:collapse; font-size:11px; }
      #battleMenu td, #battleMenu th { padding:3px 5px; border-bottom:1px solid #2a1f4a; text-align:left; }
      #battleMenu th { color:#b388ff; font-size:10px; }
      #battleMenu .chip { padding:3px 8px; font-size:11px; }
      #battleMenu .foot { display:flex; gap:10px; justify-content:center; }
      #battleMenu .foot button { padding:9px 22px; font-size:14px; }
      #battleMenu .warn { color:#ff4081; text-align:center; font-size:12px; min-height:14px; }
    `;
    document.head.appendChild(css);
    ui = document.createElement('div'); ui.id = 'battleMenu';
    (document.getElementById('gameWrap') || document.body).appendChild(ui);
    ui.addEventListener('click', onClick);
    return ui;
  }

  function teamChip(team, attr) {
    const t = TEAM_COLORS[team];
    return setup.teams ? `<button class="cyberBtn chip" ${attr} style="border-color:${t.hex}; color:${t.hex};">${t.name}</button>` : '<span style="color:#555">FFA</span>';
  }
  function partsText(p) {
    const cat = window.Game.Catalog;
    const nm = (list, id) => (list.find(x => x.id === id) || { name: id }).name;
    const sp = window.Game.Specials ? window.Game.Specials.describe(p).name : '';
    return `<span style="color:#b39ddb">${nm(cat.heads, p.headId)} / ${nm(cat.arms, p.armId)} / ${nm(cat.torsos, p.torsoId)} / ${nm(cat.legs, p.legId)}</span> <span style="color:#ffd740">★ ${sp}</span>`;
  }

  function render(msg = '') {
    const cat = window.Game.Catalog;
    const rows = [];
    window.Game.SquadSlots.forEach((s, i) => {
      const mode = cat.modes[s.modeIdx];
      const parts = { headId: cat.heads[s.headIdx].id, armId: cat.arms[s.armIdx].id, torsoId: cat.torsos[s.torsoIdx].id, legId: cat.legs[s.legIdx].id };
      rows.push(`<tr>
        <td style="color:${cat.colors[s.colorIdx].hex}">${s.label || 'P' + (i + 1)}</td>
        <td><button class="cyberBtn chip" data-slotmode="${i}">${mode}</button></td>
        <td>${mode === 'CPU' ? `<button class="cyberBtn chip" data-slotlvl="${i}">${LEVELS[setup.slots[i].level]}</button>` : (mode === 'HUMAN' ? '<span style="color:#00e676">PLAYER</span>' : '-')}</td>
        <td>${mode !== 'OFF' ? teamChip(setup.slots[i].team, `data-slotteam="${i}"`) : '-'}</td>
        <td>${mode !== 'OFF' ? partsText(parts) : '<span style="color:#555">(set parts in the hangar)</span>'}</td>
        <td></td></tr>`);
    });
    setup.bots.forEach((b, i) => {
      rows.push(`<tr>
        <td style="color:${cat.colors[b.colorIdx % cat.colors.length].hex}">CPU${i + 5}</td>
        <td><span style="color:#ff9100">BOT</span></td>
        <td><button class="cyberBtn chip" data-botlvl="${i}">${LEVELS[b.level]}</button></td>
        <td>${teamChip(b.team, `data-botteam="${i}"`)}</td>
        <td>${partsText(b.parts)}</td>
        <td><button class="cyberBtn chip" data-botroll="${i}" title="New random parts">🎲</button> <button class="cyberBtn chip" data-botdel="${i}" style="border-color:#ff1744;color:#ff1744">✕</button></td></tr>`);
    });
    const A = ARENAS;
    ui.innerHTML = `
      <h2>STADIUM BATTLE</h2>
      <div class="sub">DAMAGE % BUILDS UP — THE HIGHER IT IS, THE FARTHER YOU FLY. KNOCK EVERYONE OFF THE ARENA!</div>
      <div class="rules">
        <button class="cyberBtn" data-rule="1">RULE: ${setup.rule === 'stock' ? 'STOCK' : 'TIMED'} ▸</button>
        ${setup.rule === 'stock' ? `<button class="cyberBtn" data-stocks="1">LIVES: ${setup.stocks} ▸</button>` : `<button class="cyberBtn" data-mins="1">TIME: ${setup.minutes} MIN ▸</button>`}
        <button class="cyberBtn" data-teams="1">${setup.teams ? 'TEAMS' : 'FREE-FOR-ALL'} ▸</button>
        <button class="cyberBtn" data-hz="1">HAZARDS: ${setup.hazards ? 'ON' : 'OFF'} ▸</button>
        <button class="cyberBtn" data-items="1">ITEMS: ${setup.items ? 'ON' : 'OFF'} ▸</button>
        <button class="cyberBtn" data-events="1" title="Random missile strikes, orbital lasers, shock floors and meteor showers">FIELD EVENTS: ${['OFF', 'SOME', 'LOTS', 'MAYHEM'][setup.events || 0]} ▸</button>
      </div>
      <div class="arenas">${A.map((a, i) => `<button class="arena ${i === setup.arena ? 'on' : ''}" data-arena="${i}"><b>${a.name}</b><span>${a.desc}</span></button>`).join('')}
        <button class="arena" data-arena="rand"><b>? RANDOM ?</b><span>Surprise me</span></button></div>
      <table><tr><th>FIGHTER</th><th>TYPE</th><th>LEVEL</th><th>TEAM</th><th>PARTS &amp; SPECIAL MOVE</th><th></th></tr>${rows.join('')}</table>
      <div style="text-align:center"><button class="cyberBtn" data-addbot="1" style="padding:6px 16px; font-size:12px; border-color:#ff9100; color:#ff9100;">+ ADD CPU BOT (${setup.bots.length}/8)</button></div>
      <div class="warn" id="battleWarn">${msg}</div>
      <div class="foot">
        <button class="cyberBtn" data-back="1">BACK</button>
        <button id="fightBtn" data-fight="1" style="background:linear-gradient(90deg,#ff1744,#ff4fd8); color:#fff; border:2px solid #ffd740; font-family:inherit; font-weight:900; letter-spacing:4px; cursor:pointer;">FIGHT!</button>
      </div>`;
  }

  function onClick(e) {
    const b = e.target.closest('button');
    if (!b) return;
    const cat = window.Game.Catalog;
    const d = b.dataset;
    if (d.rule) setup.rule = setup.rule === 'stock' ? 'time' : 'stock';
    else if (d.stocks) setup.stocks = setup.stocks % 9 + 1;
    else if (d.mins) setup.minutes = setup.minutes % 9 + 1;
    else if (d.teams) setup.teams = !setup.teams;
    else if (d.hz) setup.hazards = !setup.hazards;
    else if (d.items) setup.items = !setup.items;
    else if (d.events) setup.events = ((setup.events || 0) + 1) % 4;
    else if (d.arena) setup.arena = d.arena === 'rand' ? Math.floor(Math.random() * ARENAS.length) : +d.arena;
    else if (d.slotmode !== undefined) { const s = window.Game.SquadSlots[+d.slotmode]; s.modeIdx = (s.modeIdx + 1) % cat.modes.length; if (typeof renderHangarCards === 'function') renderHangarCards(); }
    else if (d.slotlvl !== undefined) setup.slots[+d.slotlvl].level = (setup.slots[+d.slotlvl].level + 1) % 3;
    else if (d.slotteam !== undefined) setup.slots[+d.slotteam].team = (setup.slots[+d.slotteam].team + 1) % 4;
    else if (d.botlvl !== undefined) setup.bots[+d.botlvl].level = (setup.bots[+d.botlvl].level + 1) % 3;
    else if (d.botteam !== undefined) setup.bots[+d.botteam].team = (setup.bots[+d.botteam].team + 1) % 4;
    else if (d.botroll !== undefined) setup.bots[+d.botroll].parts = randomParts();
    else if (d.botdel !== undefined) setup.bots.splice(+d.botdel, 1);
    else if (d.addbot) { if (setup.bots.length < 8) setup.bots.push({ level: 1, team: setup.bots.length % 2, parts: randomParts(), colorIdx: Math.floor(Math.random() * 20) }); }
    else if (d.back) { closeSetup(); return; }
    else if (d.fight) {
      const count = window.Game.SquadSlots.filter(s => cat.modes[s.modeIdx] !== 'OFF').length + setup.bots.length;
      const teamSet = new Set();
      window.Game.SquadSlots.forEach((s, i) => { if (cat.modes[s.modeIdx] !== 'OFF') teamSet.add(setup.teams ? setup.slots[i].team : 'p' + i); });
      setup.bots.forEach((bt, i) => teamSet.add(setup.teams ? bt.team : 'b' + i));
      if (count < 2) { render('NEED AT LEAST 2 FIGHTERS — ADD A CPU BOT!'); return; }
      if (teamSet.size < 2) { render('EVERYONE IS ON THE SAME TEAM — CHANGE A TEAM!'); return; }
      start(); return;
    }
    render();
  }

  function openSetup() { buildUi(); render(); ui.style.display = 'flex'; }
  function closeSetup() { if (ui) ui.style.display = 'none'; }

  // hangar button
  function addHangarButton() {
    if (document.getElementById('battleBtn')) return;
    const prac = document.getElementById('practiceBtn');
    if (!prac) return;
    const b = document.createElement('button');
    b.id = 'battleBtn'; b.className = 'cyberBtn'; b.textContent = 'STADIUM BATTLE';
    b.style.cssText = 'padding:10px 16px; font-size:13px; border-color:#ff4fd8; color:#ff4fd8; font-weight:900;';
    prac.parentNode.insertBefore(b, prac.nextSibling);
  }
  document.addEventListener('click', (e) => { const b = e.target.closest('button'); if (b && b.id === 'battleBtn') openSetup(); });
  addHangarButton();

  return {
    ARENAS, foesOf, pre, cpuThink, applyPickup, update, drawUnder, drawHud, start, openSetup, toHangar,
    stageIdx: () => st.arena.stage, state: st, setup
  };
})();

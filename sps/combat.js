// =========================================================
// COMBAT.JS - FLAMETHROWER, SAW SEVER, SOMERSAULT & ITEMS
// =========================================================

function popLimbOff(target, dirX, preferLegs = false) {
  if (!target || target.isBoss) return false;
  const canPopLegs = target.legId !== 'ripped';
  const canPopArm = target.armId !== 'ripped';
  if (!canPopLegs && !canPopArm) return false;

  const popLegs = (preferLegs && canPopLegs) || (!canPopArm && canPopLegs) || (canPopLegs && canPopArm && Math.random() < 0.45);
  if (popLegs) {
    const poppedLeg = target.legId;
    target.legId = 'ripped';
    droppedLimbs.push({ kind: 'leg', partId: poppedLeg, x: target.x + dirX * 26, y: target.y + 8, bob: 0 });
    addPopup(target.x, target.y - 78, `LEGS SEVERED! (${poppedLeg.toUpperCase()})`, '#ff4081');
  } else {
    const poppedArm = target.armId;
    target.armId = 'ripped';
    droppedLimbs.push({ kind: 'arm', partId: poppedArm, x: target.x + dirX * 26, y: target.y + 8, bob: 0 });
    addPopup(target.x, target.y - 78, `ARM SEVERED! (${poppedArm.toUpperCase()})`, '#00e5ff');
  }
  window.Game.Sound.rip();
  addSparks(target.x, target.y - 30, '#ffd740', 22);
  // quick slow-mo beat so you SEE the limb come off (not more than once every 2.5 s)
  const now = performance.now();
  if (now - (window.Game._lastRipSlow ?? -1e9) > 2500 && typeof cameraX === 'number' && target.x > cameraX - 20 && target.x < cameraX + 980) {
    window.Game._lastRipSlow = now; window.Game.slowMoT = 24;
  }
  return true;
}

function throwCarriedItem(attacker) {
  const item = attacker.carryingItem;
  if (!item) return;
  attacker.carryingItem = null;
  projectiles.push({
    fromSquad: attacker.isSquad, owner: attacker, kind: item.kind === 'barrel' ? 'thrownBarrel' : 'thrownCrate',
    isHigh: false, itemData: item.data,
    x: attacker.x + attacker.facing * 36, y: attacker.y - 45,
    vx: attacker.facing * 10.5, vy: -2.2, gravity: 0.25,
    dmg: item.kind === 'barrel' ? 52 : 30, color: '#ff5252', life: 60
  });
  window.Game.Sound.throwWhoosh();
  addPopup(attacker.x, attacker.y - 95, item.kind === 'barrel' ? 'TNT TOSSED!' : 'CRATE TOSSED!', '#ffd740');
}

function triggerAttack(attacker, forceKick = false) {
  if (!attacker || attacker.downed || attacker.carrying || attacker.headRider || attacker.attackCooldown > 0 || attacker.stunned > 0 || (attacker.knockdownTimer || 0) > 0) return;

  if (attacker.carryingItem) {
    throwCarriedItem(attacker);
    return;
  }

  // HYPER SAW: pressing attack fires up the saw (held = keeps cutting, see saw.js)
  if (attacker.armId === 'saw' && !forceKick && !attacker.crouching && (attacker.z || 0) < 6 && !((attacker.dashTimer || 0) > 0)) {
    const human = attacker.isSquad && !attacker.isCpu;
    attacker.sawT = Math.max(attacker.sawT || 0, human ? 12 : 36);
    attacker.attackCooldown = 8;
    return;
  }

  const armInfo = window.Game.Catalog.arms.find(a => a.id === attacker.armId) || { dmg: 14, range: 78, type: 'melee' };
  const isRanged = !forceKick && (armInfo.type === 'laser' || armInfo.type === 'star' || armInfo.type === 'balloon' || armInfo.type === 'flame');
  const inAir = (attacker.z || 0) > 6;
  const isDashing = (attacker.dashTimer || 0) > 0;
  const isCrouching = !!attacker.crouching && !inAir;
  const isLegless = attacker.legId === 'ripped';

  if ((attacker.comboResetTimer || 0) <= 0) attacker.comboStep = 0;
  const step = attacker.comboStep % 4;
  attacker.comboStep++;
  attacker.comboResetTimer = 42;

  const doSweep = isCrouching && !isLegless;
  const doBikeKick = !doSweep && !isLegless && forceKick && !inAir && !!attacker.moonwalk;
  const doKick = !doSweep && !doBikeKick && !isLegless && (forceKick || (!isRanged && !isDashing && (inAir || step === 2)));

  if (doSweep) { attacker.sweepTimer = 14; window.Game.Sound.sweep(); }
  else if (doBikeKick) { attacker.bikeKickTimer = 18; window.Game.Sound.sweep(); addPopup(attacker.x, attacker.y - 95, 'BICYCLE KICK!', '#ff4081'); }
  else if (doKick) {
    attacker.kickTimer = 14;
    if (inAir) attacker.vx += attacker.facing * 3.5;
    window.Game.Sound.melee();
  } else { attacker.attackTimer = 11; }

  attacker.attackCooldown = armInfo.type === 'flame' ? 10 : (attacker.warpTimer > 0 ? 9 : (step === 3 ? 24 : 16));

  if (isRanged && !doSweep) {
    const shootY = attacker.y - (attacker.z || 0) - (isLegless ? 24 : (isCrouching ? 44 : 62));
    if (armInfo.type === 'flame') {
      window.Game.Sound.boom();
      for (let f = -1; f <= 1; f++) {
        projectiles.push({
          fromSquad: attacker.isSquad, owner: attacker, kind: 'flame', isHigh: false,
          x: attacker.x + attacker.facing * 44, y: shootY + f * 6,
          vx: attacker.facing * (7.5 + Math.random() * 2), vy: f * 0.85,
          dmg: armInfo.dmg, color: '#ff6d00', life: 24
        });
      }
      return;
    }

    const isLaser = armInfo.type === 'laser';
    if (isLaser) window.Game.Sound.laser();
    else if (armInfo.type === 'star') window.Game.Sound.star();
    else window.Game.Sound.balloon();

    projectiles.push({
      fromSquad: attacker.isSquad, owner: attacker, kind: armInfo.type, isHigh: !isCrouching && !isLegless,
      x: attacker.x + attacker.facing * 42, y: shootY,
      vx: attacker.facing * (isLaser ? 14.5 : (armInfo.type === 'star' ? 8.5 : 6.2)),
      dmg: armInfo.dmg, color: isLaser ? '#00e5ff' : (armInfo.type === 'star' ? '#ffd740' : '#ff4081'),
      life: isLaser ? 45 : 70
    });
    return;
  }
  if (!doSweep && !doKick && !doBikeKick) window.Game.Sound.melee();
  const reach = doSweep ? 98 : (doBikeKick ? 92 : (isDashing ? 105 : (doKick ? 92 : armInfo.range)));

  for (let i = barrels.length - 1; i >= 0; i--) {
    const b = barrels[i];
    const dx = b.x - attacker.x;
    if (((attacker.facing === 1 && dx >= -10 && dx <= reach) || (attacker.facing === -1 && dx <= 10 && dx >= -reach)) && Math.abs(b.y - attacker.y) <= 38) {
      detonateBarrel(i, attacker);
    }
  }
  if (window.Game.Props) window.Game.Props.hitArc(attacker, reach, attacker.armId === 'ripped' ? 9 : armInfo.dmg);

  for (let i = incomingMissiles.length - 1; i >= 0; i--) {
    const m = incomingMissiles[i];
    if (m.warn <= 0 && Math.abs(m.x - attacker.x) <= reach + 25 && Math.abs(m.y - attacker.y) <= 38) {
      window.Game.Sound.boom();
      addSparks(m.x, m.y - 35, '#ffd740', 22);
      addPopup(m.x, m.y - 65, 'MISSILE DEFLECTED! +150', '#00e676');
      teamScore += 150;
      if (attacker.isSquad) attacker.points = (attacker.points || 0) + 150;
      incomingMissiles.splice(i, 1);
    }
  }

  const targets = foesOf(attacker);
  targets.forEach(t => {
    if (!t || t.downed || t.hp <= 0 || Math.abs((t.z || 0) - (attacker.z || 0)) > 42) return;
    const dx = t.x - attacker.x;
    const dy = Math.abs(t.y - attacker.y);
    const hitFront = doBikeKick ? (Math.abs(dx) <= reach) : ((attacker.facing === 1 && dx >= -12 && dx <= reach) || (attacker.facing === -1 && dx <= 12 && dx >= -reach));

    if (hitFront && dy <= 38) {
      let dmg = attacker.armId === 'ripped' ? 9 : armInfo.dmg;
      if (doSweep) {
        dmg = Math.round(dmg * 1.15);
        if (!t.isBoss) { t.knockdownTimer = 55; addPopup(t.x, t.y - 85, 'SWEEP TRIP!', '#00e5ff'); }
      } else if (doBikeKick) {
        dmg = Math.round(dmg * 1.45);
        addPopup(t.x, t.y - 95, 'BICYCLE CRUSH!', '#ff4081');
      } else if (isDashing) {
        dmg = Math.round(dmg * 1.4); addPopup(t.x, t.y - 95, 'DASH BLITZ!', '#00e5ff');
      } else if (step === 2) {
        dmg = Math.round(dmg * 1.25);
      } else if (step === 3) {
        dmg = Math.round(dmg * 1.65); t.vz = 9.5; addPopup(t.x, t.y - 98, 'COMBO FINISHER!', '#ff4081');
      }

      const knockDir = doBikeKick ? Math.sign(dx || -attacker.facing) : attacker.facing;
      damageFighter(t, dmg, knockDir * (step === 3 || isDashing || doBikeKick ? 28 : 13), attacker.neonColor, attacker);

    }
  });
}

// a legless robot can't flip, but it can roll and buck a rider off its back
function shakeOffRider(user, dirX) {
  const rider = user.headRider; if (!rider) return;
  const dir = Math.abs(dirX) > 0.2 ? Math.sign(dirX) : -(user.facing || 1);
  user.headRider = null; user.counterWarn = 0; user.shakeMash = 0;
  rider.ridingTarget = null;
  rider.x = user.x + dir * 30; rider.y = user.y; rider.z = 30; rider.vz = 6;
  rider.knockdownTimer = 55; rider.noRemountT = 90; rider.lastHost = user;
  if (!rider.isSquad) rider.thrownVx = dir * 7;                // enemies go flying (and bowl over their friends)
  window.Game.Sound.sweep(); addSparks(user.x, user.y - 20, user.neonColor, 16);
  addPopup(user.x, user.y - 90, 'SHOOK IT OFF!', '#00e676');
  damageFighter(rider, 12, dir * 16, '#00e676', user);
}
function triggerSomersault(user, dirX) {
  if (user && user.legId === 'ripped' && user.headRider && !user.downed && user.hp > 0) return shakeOffRider(user, dirX);
  if (!user || user.downed || user.hp <= 0 || (user.somersaultTimer || 0) > 0 || (user.somersaultCooldown || 0) > 0 || user.legId === 'ripped') return;
  const flipDir = Math.abs(dirX) > 0.2 ? Math.sign(dirX) : user.facing;
  user.somersaultTimer = 18;
  user.somersaultCooldown = 28;
  user.somersaultDir = flipDir;
  user.invulnTimer = Math.max(user.invulnTimer || 0, 20);
  window.Game.Sound.sweep();
  addSparks(user.x, user.y - 25, user.neonColor, 14);

  // If an enemy or rival is riding on your head, spike them straight into the pavement & sever a limb!
  if (user.headRider) {
    const rider = user.headRider;
    user.headRider = null;
    user.counterWarn = 0;
    rider.ridingTarget = null;
    rider.x = user.x + flipDir * 52;
    rider.y = user.y;
    rider.z = 0;
    rider.vz = 0;
    rider.knockdownTimer = 75;
    shakeTimer = 15;
    window.Game.Sound.slam();
    addSparks(rider.x, rider.y - 10, '#ff4081', 30);
    addPopup(rider.x, rider.y - 88, 'SOMERSAULT PILE-DRIVER!', '#ffd740');
    popLimbOff(rider, flipDir, true); // legs get ripped off on impact
    damageFighter(rider, 42, flipDir * 24, '#ff4081', user);
  }
}
function detonateBarrel(idx, attacker) {
  const b = barrels[idx];
  barrels.splice(idx, 1);
  shakeTimer = 14;
  window.Game.Sound.boom();
  addSparks(b.x, b.y - 22, '#ff5252', 32);
  addPopup(b.x, b.y - 55, 'TNT BOOM!', '#ff5252');
  (window.Game.mode === 'battle' ? squad.filter(f => f !== attacker && f.hp > 0) : enemies).forEach(e => {
    if (e.hp > 0 && Math.hypot(e.x - b.x, e.y - b.y) < 145) {
      damageFighter(e, 48, Math.sign(e.x - b.x || 1) * 32, '#ff5252', attacker);
    }
  });
}

function damageFighter(target, dmg, knockX, sparkColor, attacker = null) {
  if (target.downed || (target.invulnTimer || 0) > 0) return;
  target.hp -= dmg;
  target.hitFlash = 6;
  target.x = Math.max(cameraX + 35, Math.min(zoneLockX - 35, target.x + knockX));
  shakeTimer = 4;
  window.Game.Sound.hit();

  addSparks(target.x, target.y - (target.z || 0) - 46, sparkColor, 14);
  addPopup(target.x, target.y - (target.z || 0) - 80, `-${dmg}`, '#ffd740');

  if (attacker && attacker.isSquad) overdriveCharge = Math.min(100, overdriveCharge + 7);

  if (target.hp > 0 && target.hp <= target.maxHp * 0.45 && (target.armId !== 'ripped' || target.legId !== 'ripped') && !target.isSquad && !target.isBoss) {
    target.stunned = 105;
    addPopup(target.x, target.y - 106, 'STUNNED! GRAB -> B TO SLAM!', '#00e5ff');
  }

  if (target.hp <= 0) {
    if (target.isDummy) {
      target.hp = target.maxHp;
      target.armId = 'crystalBlade';
      target.legId = 'cyber';
      addPopup(target.x, target.y - 95, 'DOJO BOT RESET!', '#00e676');
      return;
    }
    target.hp = 0;
    if (target.ridingTarget) { target.ridingTarget.headRider = null; target.ridingTarget = null; }
    if (target.headRider) { target.headRider.ridingTarget = null; target.headRider = null; }
    if (target.isSquad) {
      target.downed = true; target.reviveTimer = 600; target.carrying = null; target.carryingItem = null;
      addPopup(target.x, target.y - 60, 'DOWN! TEAMMATE PRESS B TO REVIVE!', '#ff4081');
    } else {
      const pts = (target.isBoss ? 1000 : 100) * wave;
      teamScore += pts;
      if (attacker && attacker.isSquad) { attacker.points = (attacker.points || 0) + pts; attacker.kills = (attacker.kills || 0) + 1; }
      maybeSpawnPowerup(target.x, target.y);
    }
  }
}

function triggerSquadOverdrive(user) {
  if (overdriveCharge < 100) return;
  overdriveCharge = 0;
  shakeTimer = 18;
  window.Game.Sound.overdrive();
  addPopup(cameraX + canvas.width / 2, 160, 'SQUAD OVERDRIVE // MEGA BEAM!', '#ffd740');
  enemies.forEach(e => {
    if (e.hp > 0) {
      addSparks(e.x, e.y - 45, '#00e5ff', 28);
      damageFighter(e, 75, 36, '#ffd740', user);
    }
  });
}

function throwCarriedEnemy(attacker) {
  const v = attacker.carrying;
  if (!v) return;
  attacker.carrying = null;
  v.z = 42;
  v.vz = 4;
  v.thrownVx = attacker.facing * 13.5;
  v.thrownOwner = attacker;
  v.knockdownTimer = 65;
  window.Game.Sound.throwWhoosh();
  addPopup(attacker.x, attacker.y - 108, 'OVERHEAD THROW!', '#ffd740');
}

function triggerGrabAction(attacker) {
  if (!attacker || attacker.downed || attacker.stunned > 0 || (attacker.z || 0) > 10) return;

  // 1. If carrying a Barrel or Item Crate -> gently set it back down for teammates!
  if (attacker.carryingItem) {
    const item = attacker.carryingItem;
    attacker.carryingItem = null;
    const dropX = Math.max(cameraX + 40, Math.min(zoneLockX - 40, attacker.x + attacker.facing * 42));
    if (item.kind === 'barrel') barrels.push({ x: dropX, y: attacker.y });
    else powerups.push({ ...item.data, x: dropX, y: attacker.y, bob: 0 });
    window.Game.Sound.melee();
    addPopup(dropX, attacker.y - 45, 'ITEM SET DOWN!', '#00e5ff');
    return;
  }

  // 2. If carrying an enemy overhead -> Seismic Body Slam that pops off an Arm or Legs!
  if (attacker.carrying) {
    const v = attacker.carrying;
    attacker.carrying = null;
    v.x = attacker.x + attacker.facing * 48;
    v.y = attacker.y;
    v.z = 0;
    v.knockdownTimer = 70;
    shakeTimer = 12;
    window.Game.Sound.slam();
    addSparks(v.x, v.y - 12, '#ff4081', 26);

    if (v.hp > 0 && !v.isBoss) {
      if (!popLimbOff(v, attacker.facing, false)) {
        addPopup(v.x, v.y - 75, 'SEISMIC BODY SLAM!', '#ff4081');
      }
    } else {
      addPopup(v.x, v.y - 75, 'SEISMIC BODY SLAM!', '#ff4081');
    }
    damageFighter(v, 38, attacker.facing * 22, '#ff4081', attacker);
    return;
  }

  // 3. Revive downed squadmate
  if (attacker.isSquad) {
    for (const mate of squad) {
      if (mate !== attacker && mate.downed && Math.hypot(mate.x - attacker.x, mate.y - attacker.y) <= 75) {
        mate.downed = false; mate.hp = Math.round(mate.maxHp * 0.5);
        window.Game.Sound.powerup();
        addSparks(mate.x, mate.y - 30, '#00e676', 24);
        addPopup(mate.x, mate.y - 85, 'TEAMMATE REVIVED!', '#00e676');
        return;
      }
    }
  }

  // 4. Pick up nearby TNT Barrel or Power-Up Crate!
  if (attacker.isSquad) {
    for (let i = barrels.length - 1; i >= 0; i--) {
      if (Math.hypot(barrels[i].x - attacker.x, barrels[i].y - attacker.y) <= 68) {
        barrels.splice(i, 1);
        attacker.carryingItem = { kind: 'barrel' };
        addPopup(attacker.x, attacker.y - 98, 'HOLDING TNT! [Y/X]=TOSS  [B]=SET DOWN', '#ffd740');
        return;
      }
    }
    for (let i = powerups.length - 1; i >= 0; i--) {
      if (Math.hypot(powerups[i].x - attacker.x, powerups[i].y - attacker.y) <= 68) {
        const pu = powerups.splice(i, 1).at(0);
        attacker.carryingItem = { kind: 'crate', data: pu };
        addPopup(attacker.x, attacker.y - 98, `HOLDING ${pu.id.toUpperCase()}! [Y/X]=TOSS  [B]=SET DOWN`, '#00e5ff');
        return;
      }
    }
  }

  // 5a. Crawling (legless)? Grab an ankle and rip THEIR legs off!
  if (attacker.legId === 'ripped') {
    const foes = foesOf(attacker);
    const t = foes.find(f => f && !f.downed && f.hp > 0 && !f.isBoss && f.legId !== 'ripped' && (f.z || 0) < 15 &&
      Math.abs(f.x - attacker.x) <= 75 && Math.abs(f.y - attacker.y) <= 36);
    if (t) {
      attacker.attackTimer = 8;
      t.knockdownTimer = 55;
      addPopup(attacker.x, attacker.y - 60, 'ANKLE RIP!', '#ffd740');
      popLimbOff(t, -attacker.facing, true);
      damageFighter(t, 16, 0, '#ff1744', attacker);
    }
    return; // can't lift anyone overhead while crawling
  }

  // 5. Lunge forward & pick up nearby enemy overhead
  attacker.attackTimer = 8;
  window.Game.Sound.melee();
  const targets = foesOf(attacker);
  for (const t of targets) {
    if (!t || t.downed || t.hp <= 0 || t.isBoss || (t.z || 0) > 18) continue;
    const dx = t.x - attacker.x;
    const inFront = (attacker.facing === 1 && dx >= -18 && dx <= 95) || (attacker.facing === -1 && dx <= 18 && dx >= -95);
    if (inFront && Math.abs(t.y - attacker.y) <= 42) {
      attacker.carrying = t;
      addSparks(t.x, t.y - 45, '#ffd740', 12);
      addPopup(attacker.x, attacker.y - 108, 'CARRYING! [Y]=THROW  [B]=SLAM!', '#ffd740');
      return;
    }
  }
}


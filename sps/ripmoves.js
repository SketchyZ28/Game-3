// =========================================================
// RIPMOVES.JS - limb ripping that has to be EARNED
// * ARM RIP: stand with a foe right BEHIND you, push the stick AWAY from
//   them and press GRAB. Your robot grabs their arm, turns its back, braces
//   its butt against them, leans and... POP. Then turns back around.
//   ~1.7 s where you can't do anything else, and if anyone hits you while
//   you're at it, they break free. 3 s recharge before the next one.
//   (CPUs do it too, sometimes.)
// * LEG RIP: push the stick INTO a foe right in front of you and press GRAB.
//   Stomp on their toes, grab the torso, HEAVE it up off the legs - the
//   torso flops to the ground (now a crawler) and the legs are left behind.
//   Same rules: takes time, a hit breaks it, shares the 3 s recharge.
// * SLAM: lift + slam only pops a limb off a robot that's below half health
//   (or past 60% in Stadium Battle). On a healthy robot it LOOSENS a limb -
//   the next slam on them pops it.
// * No chain grabs: a robot you just slammed or threw can't be grabbed again
//   for 2.5 s. Crawler ANKLE RIPS have a 4 s recharge.
// Load AFTER combat.js and game.js.
// =========================================================
(function () {
  const RIP_LEN = 100, RECHARGE = 180, NO_GRAB = 150, ANKLE_RECHARGE = 240;
  const baseGrab = triggerGrabAction, basePop = popLimbOff, baseThrow = throwCarriedEnemy, baseEnemies = updateEnemiesAndScroll;
  const rips = [];   // active arm-rip sequences
  let noRip = false;

  const battle = () => window.Game.mode === 'battle';
  const weak = v => battle() ? (v.pct || 0) >= 60 : v.hp <= v.maxHp * 0.5;
  const busy = f => rips.some(r => r.a === f || r.v === f);
  const foes = a => (typeof foesOf === 'function' ? foesOf(a) : (a.isSquad ? enemies : squad));
  const cpu = a => !!a.isCpu || !a.isSquad;
  const grabbable = (a, t) => t && t !== a && !t.downed && t.hp > 0 && !t.isBoss && !t.isDrone && (t.z || 0) <= 18 && !(t.noGrabT > 0) && !busy(t) && !squad.some(q => q.carrying === t) && Math.abs(t.y - a.y) <= 42;

  // ---------- limb pops: a slam on a healthy robot only loosens ----------
  popLimbOff = function (target, dirX, preferLegs) {
    if (noRip && target && !target.isBoss) {
      if (target.looseLimb) { target.looseLimb = false; return basePop.apply(this, arguments); }
      target.looseLimb = true;
      addPopup(target.x, target.y - 96, 'LIMB LOOSENED!', '#ffd740');
      addSparks(target.x, target.y - 50, '#ffd740', 10);
      return false;
    }
    if (target) target.looseLimb = false;
    return basePop.apply(this, arguments);
  };

  throwCarriedEnemy = function (attacker) {
    const v = attacker && attacker.carrying;
    const r = baseThrow.apply(this, arguments);
    if (v) v.noGrabT = NO_GRAB;
    return r;
  };

  // ---------- GRAB button ----------
  triggerGrabAction = function (attacker) {
    if (!attacker || busy(attacker)) return;
    // slam: only rips if they're already beaten up (or the limb is loose)
    if (attacker.carrying) {
      const v = attacker.carrying;
      noRip = !weak(v);
      try { baseGrab.apply(this, arguments); } finally { noRip = false; }
      v.noGrabT = NO_GRAB;
      return;
    }
    if (attacker.carryingItem || attacker.downed || attacker.stunned > 0 || (attacker.z || 0) > 10) return baseGrab.apply(this, arguments);
    // reviving a teammate / picking up TNT or a crate stays first (the original handles those)
    if (attacker.isSquad) {
      const mate = squad.some(m => m !== attacker && m.downed && Math.hypot(m.x - attacker.x, m.y - attacker.y) <= 75);
      const item = barrels.some(b => Math.hypot(b.x - attacker.x, b.y - attacker.y) <= 68) || powerups.some(p => Math.hypot(p.x - attacker.x, p.y - attacker.y) <= 68);
      if (mate || item) return baseGrab.apply(this, arguments);
    }
    // crawler ankle rip: recharge
    if (attacker.legId === 'ripped') {
      if ((attacker.ankleT || 0) > 0) return;
      const n = droppedLimbs.length;
      baseGrab.apply(this, arguments);
      if (droppedLimbs.length > n) attacker.ankleT = ANKLE_RECHARGE;
      return;
    }
    const list = foes(attacker);
    const f = attacker.facing || 1;
    const front = list.filter(t => grabbable(attacker, t) && (t.x - attacker.x) * f >= -18 && (t.x - attacker.x) * f <= 95).sort((a, b) => Math.abs(a.x - attacker.x) - Math.abs(b.x - attacker.x))[0];
    const pulling = Math.abs(attacker.vx || 0) > 0.5;
    const behind = pulling && list.filter(t => grabbable(attacker, t) && (attacker.x - t.x) * f >= 14 && (attacker.x - t.x) * f <= 85).sort((a, b) => Math.abs(a.x - attacker.x) - Math.abs(b.x - attacker.x))[0];
    const canRip = t => t && t.armId !== 'ripped' && attacker.armId !== 'ripped' && !((attacker.ripT || 0) > 0);
    const canLeg = t => t && t.legId !== 'ripped' && attacker.armId !== 'ripped' && !((attacker.ripT || 0) > 0) && Math.abs(t.x - attacker.x) <= 75;
    const pushing = front && Math.abs(attacker.vx || 0) > 0.5 && Math.sign(attacker.vx) === Math.sign(front.x - attacker.x);
    // ARM RIP: a foe right behind you while you pull away
    if (canRip(behind)) return startRip(attacker, behind, 'arm');
    // LEG RIP: pushing into a foe in front of you
    if (pushing && canLeg(front)) return startRip(attacker, front, 'leg');
    // CPUs pick one now and then
    if (cpu(attacker) && front && Math.random() < 0.4) {
      const opts = [canRip(front) && 'arm', canLeg(front) && 'leg'].filter(Boolean);
      if (opts.length) return startRip(attacker, front, opts[Math.floor(Math.random() * opts.length)]);
    }
    // otherwise: lift them overhead, as before (but not someone who was just slammed/thrown)
    attacker.attackTimer = 8;
    window.Game.Sound.melee();
    if (front) {
      attacker.carrying = front;
      addSparks(front.x, front.y - 45, '#ffd740', 12);
      addPopup(attacker.x, attacker.y - 108, 'CARRYING! [Y]=THROW  [B]=SLAM!', '#ffd740');
    }
  };

  function startRip(a, v, kind = 'arm') {
    const s = Math.sign(v.x - a.x) || a.facing || 1;   // which side the victim is on
    rips.push({ a, v, s, kind, t: 0, hpA: a.hp, pctA: a.pct || 0, vx: v.x, vy: v.y });
    a.facing = s; v.facing = -s;
    a.attackTimer = 0; a.vx = 0; a.vy = 0;
    addPopup(a.x, a.y - 112, kind === 'leg' ? 'TOE STOMP!' : 'ARM GRAB!', '#ffd740');
    window.Game.Sound.melee();
  }

  function endRip(r) {
    rips.splice(rips.indexOf(r), 1);
    r.a._pose = null; r.v._pose = null; r.v._lift = 0; r.a._poseT = 0;
    r.a.ripT = RECHARGE;
  }

  function stepRips() {
    rips.slice().forEach(r => {
      const { a, v, s } = r;
      // gone, or the ripper got smacked: they break free
      const hit = a.hp < r.hpA - 0.5 || (a.pct || 0) > r.pctA + 0.5 || a.knockdownTimer > 0 || a.downed;
      const popAt = r.kind === 'leg' ? 82 : 78;
      if (a.hp <= 0 || v.hp <= 0 || v.downed || (r.t < popAt && hit)) {
        if (r.t < popAt && v.hp > 0) { addPopup(v.x, v.y - 100, 'BROKE FREE!', '#00e5ff'); v.stunned = 0; v.x += s * 20; }
        a.stunned = Math.max(a.stunned || 0, 24);
        return endRip(r);
      }
      r.t++;
      const t = r.t;
      // victim: held in place (after a leg rip pops, let the torso fall)
      if (r.kind === 'leg' && t > 82) { a.vx = 0; a.vy = 0; legSteps(r, t); return; }
      v.x = r.vx; v.y = r.vy; v.z = 0; v.vx = 0; v.vy = 0; v.vz = 0;
      v.stunned = Math.max(v.stunned || 0, 2); v.attackCooldown = Math.max(v.attackCooldown || 0, 4);
      v.facing = -s; v._pose = r.kind === 'leg' ? (t >= 30 ? 'lifted' : 'held') : (t < 78 ? 'held' : null);
      // ripper: locked into the move
      a.vx = 0; a.vy = 0; a.z = 0; a.vz = 0; a.y = v.y + 2; a.attackCooldown = Math.max(a.attackCooldown || 0, 4); a.attackTimer = 0;
      if (r.kind === 'leg') { legSteps(r, t); return; }
      if (t < 14) {                       // reach out and grab the arm
        a.facing = s; a._pose = 'reach'; a.x = v.x - s * 66;
      } else if (t < 30) {                // turn around, back up into them
        a.facing = t < 22 ? s : -s; a._pose = t < 22 ? 'reach' : 'pull';
        a.x = v.x - s * (66 - (t - 14) * 1.6);
        if (t === 22) window.Game.Sound.sweep && window.Game.Sound.sweep();
      } else if (t < 78) {                // butt against them, lean and PULL
        a.facing = -s; a._pose = 'pull'; a._poseT = t;
        a.x = v.x - s * (40 + (t - 30) * 0.15) + Math.sin(t * 1.3) * 1.5;
        v.x = r.vx + Math.sin(t * 1.7) * 1.2;
        if (t === 30) addPopup(a.x, a.y - 112, 'LEVERAGE...', '#ffd740');
        if (t % 9 === 0) { addSparks(v.x - s * 14, v.y - 52, '#ffd740', 3); window.Game.Sound.hit && window.Game.Sound.hit(); }
      } else if (t === 78) {              // POP
        a._pose = 'pull';
        const had = v.armId, legs = v.legId;
        v.legId = 'ripped';            // it's an ARM rip: make the limb pop pick the arm, never the legs
        try { basePop(v, -s, false); } finally { v.legId = legs; }
        if (v.armId !== had) addPopup(v.x, v.y - 120, 'ARM RIPPED!', '#ff4081');
        damageFighter(v, 20, s * 14, '#ff4081', a);
        v.knockdownTimer = Math.max(v.knockdownTimer || 0, 40); v.noGrabT = NO_GRAB;
        shakeTimer = Math.max(shakeTimer || 0, 10);
        addSparks(v.x - s * 10, v.y - 52, '#ff4081', 26);
      } else if (t < RIP_LEN) {           // stumble forward, then turn back around
        a._pose = t < 90 ? 'pull' : null;
        a.x -= s * (t < 88 ? 1.4 : 0);
        a.facing = t < 92 ? -s : s;
      } else endRip(r);
    });
  }

  // LEG RIP: stomp the toes, hug the torso, heave it off the legs, let it flop
  function legSteps(r, t) {
    const { a, v, s } = r;
    a.facing = s;
    if (t < 14) {                         // step in and STOMP on their feet
      a._pose = 'reach'; a.x = v.x - s * (52 - t * 1.0);
      a.z = t < 7 ? t * 2.2 : Math.max(0, (14 - t) * 2.2);
      if (t === 13) { addSparks(v.x, v.y - 2, '#ffd740', 10); shakeTimer = Math.max(shakeTimer || 0, 4); window.Game.Sound.hit && window.Game.Sound.hit(); }
    } else if (t < 30) {                  // grab the torso
      a._pose = 'hug'; a.x = v.x - s * 38;
      if (t === 16) addPopup(a.x, a.y - 112, 'GOT YOU!', '#ffd740');
    } else if (t < 82) {                  // HEAVE it up off the legs
      a._pose = 'heave'; a.x = v.x - s * 38 + Math.sin(t * 1.3) * 1.2;
      v._pose = 'lifted'; v._lift = Math.min(1, (t - 30) / 50);
      if (t === 32) addPopup(a.x, a.y - 112, 'HEAVE...', '#ffd740');
      if (t % 9 === 0) { addSparks(v.x, v.y - 40, '#ffd740', 3); window.Game.Sound.hit && window.Game.Sound.hit(); }
    } else if (t === 82) {                // POP: legs stay, torso flops down
      a._pose = 'heave'; v._pose = null; v._lift = 0;
      const had = v.legId, arm = v.armId;
      v.armId = 'ripped';                 // it's a LEG rip: make the limb pop pick the legs
      try { basePop(v, s, true); } finally { v.armId = arm; }
      if (v.legId !== had) addPopup(v.x, v.y - 120, 'TORSO RIPPED OFF THE LEGS!', '#ff4081');
      damageFighter(v, 20, s * 6, '#ff4081', a);
      v.z = 34; v.vz = 3; v.x = r.vx + s * 16;   // the torso drops to the floor
      v.knockdownTimer = Math.max(v.knockdownTimer || 0, 30); v.noGrabT = NO_GRAB;
      shakeTimer = Math.max(shakeTimer || 0, 10);
      addSparks(v.x, v.y - 30, '#ff4081', 26);
    } else if (t < RIP_LEN) {             // stagger back, catching breath
      a._pose = t < 92 ? 'heave' : null;
      a.x -= s * (t < 90 ? 1.2 : 0);
    } else endRip(r);
  }

  // timers + sequences, every frame (after robots have moved, so the locks stick)
  updateEnemiesAndScroll = function () {
    const out = baseEnemies.apply(this, arguments);
    squad.concat(enemies).forEach(f => {
      if (!f) return;
      if (f.noGrabT > 0) f.noGrabT--;
      if (f.ripT > 0) f.ripT--;
      if (f.ankleT > 0) f.ankleT--;
    });
    stepRips();
    return out;
  };

  window.Game.RipMoves = { active: () => rips.slice(), busy };
})();

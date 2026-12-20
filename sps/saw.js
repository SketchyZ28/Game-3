// =========================================================
// SAW.JS - THE HYPER SAW ACTUALLY SAWS
// Hold ATTACK: the arm locks straight out, the blade spins up and
// grinds anything in front of it several times a second. Keep it on
// someone and it slices an arm or their legs clean off.
// Load AFTER combat.js, game.js and input.js.
// =========================================================

window.Game.Saw = (function () {
  const TICK = 6;           // frames between cuts
  const REACH = 70;         // how far the blade reaches in front

  function active(f) { return f && f.hp > 0 && !f.downed && f.armId === 'saw' && (f.sawT || 0) > 0; }

  function update() {
    const all = squad.concat(enemies);
    all.forEach(f => {
      if (!f || f.hp <= 0 || f.armId !== 'saw') { if (f) f.sawT = 0; return; }
      // humans keep the saw out for as long as attack is held
      if (f.isSquad && !f.isCpu && f.slot >= 0) {
        const inp = window.Game.readSlotInput(f.slot);
        if (inp.attackHeld && f.sawT > 0) f.sawT = Math.max(f.sawT, 2);
      }
      // can't saw while stunned, knocked down, carrying, riding or crawling? (crawlers can saw!)
      if (f.stunned > 0 || f.knockdownTimer > 0 || f.carrying || f.carryingItem || f.ridingTarget || f.usingSpecial) { f.sawT = 0; return; }
      if (!(f.sawT > 0)) return;
      f.sawT--;
      f.attackTimer = Math.max(f.attackTimer || 0, 3);   // arm locked straight out
      f.sawTick = (f.sawTick || 0) + 1;
      if (f.sawTick % 4 === 0 && window.Game.Sound.saw) window.Game.Sound.saw(false);

      if (f.sawTick % TICK !== 0) return;
      const dir = f.facing || 1;
      const bladeX = f.x + dir * 46;
      let bit = false;
      foesOf(f).forEach(t => {
        if (!t || t.hp <= 0 || t.downed || (t.invulnTimer || 0) > 0) return;
        if (Math.abs((t.z || 0) - (f.z || 0)) > 42 || Math.abs(t.y - f.y) > 34) return;
        const dx = t.x - f.x;
        if (!(dir > 0 ? (dx > -10 && dx < REACH) : (dx < 10 && dx > -REACH))) return;
        bit = true;
        damageFighter(t, f.isSquad ? 5 : 4, 0, '#ffd740', f);
        if (window.Game.mode === 'battle') t.kbVx = (t.kbVx || 0) * 0.3;  // battle: the blade grips instead of launching
        const want = f.x + dir * 60;                        // hold them at the end of the blade
        t.x += (want - t.x) * 0.35;
        t.stunned = Math.max(t.stunned || 0, 9);          // the blade holds them in the cut
        addSparks(bladeX, f.y - (f.z || 0) - 44, Math.random() < 0.5 ? '#ffd740' : '#ffffff', 7);
        // sever meter: grind long enough and a limb comes off
        if (!t.isBoss && t.hp > 0) {
          const vulnerable = (t.hp <= t.maxHp * 0.6 && window.Game.mode !== 'battle') || (window.Game.mode === 'battle' && (t.pct || 0) > 60) || t.stunned > 20 || t.legId === 'ripped';
          t.sawSeverCount = (t.sawSeverCount || 0) + (vulnerable ? 0.42 : 0.14);
          if (t.sawSeverCount >= 3.5) { t.sawSeverCount = 0; popLimbOff(t, dir, false); }
        }
      });
      // cut through props, barrels and incoming missiles too
      if (window.Game.Props) window.Game.Props.hitArc(f, REACH - 10, 6);
      for (let i = barrels.length - 1; i >= 0; i--) {
        const b = barrels[i], dx = b.x - f.x;
        if ((dir > 0 ? (dx > -10 && dx < REACH) : (dx < 10 && dx > -REACH)) && Math.abs(b.y - f.y) < 34) detonateBarrel(i, f);
      }
      if (bit && window.Game.Sound.saw) window.Game.Sound.saw(true);
      if (!bit && Math.random() < 0.4) addSparks(bladeX, f.y - (f.z || 0) - 44, '#ffd740', 1);
    });
  }

  return { update, active };
})();

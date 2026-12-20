// =========================================================
// SKATES.JS - ROLLER SKATE + ICE SKATE MOMENTUM
// Roller skates: fastest legs, but you coast and carve (and they're a
//   disaster on ice!).
// Ice skates: perfect control + extra speed on the ice stage, a light
//   glide everywhere else.
// Load AFTER game.js and levels.js.
// =========================================================

window.Game.Skates = (function () {
  const prev = new Map();
  const isSkater = f => f && (f.legId === 'rollerSkates' || f.legId === 'iceSkates');
  const onIce = (f) => window.Game.currentStageIdx && (window.Game.currentStageIdx() === 5 || (window.Game.currentStageIdx() === 8 && window.Game.Ridge && (!f || window.Game.Ridge.onIce(f))));

  function before() {
    prev.clear();
    squad.concat(enemies).forEach(f => { if (isSkater(f) && f.hp > 0) prev.set(f, { x: f.x, y: f.y }); });
  }

  function after() {
    prev.forEach((p, f) => {
      if (!isSkater(f) || f.hp <= 0) return;
      const ice = onIce(f);
      const dx = f.x - p.x, dy = f.y - p.y;
      const free = (f.z || 0) < 3 && !f.ridingTarget && !(f.knockdownTimer > 0) && !(f.stunned > 0) &&
        Math.abs(f.kbVx || 0) < 0.3 && !squad.some(q => q.carrying === f) && Math.abs(dx) < 30 && !f.usingSpecial;
      if (!free) { f._skx = dx; f._sky = dy; return; }
      // how quickly the skater responds to the stick (lower = more glide)
      const grip = f.legId === 'rollerSkates' ? (ice ? 0.05 : 0.16) : (ice ? 1 : 0.3);
      f._skx = (f._skx || 0) + (dx - (f._skx || 0)) * grip;
      f._sky = (f._sky || 0) + (dy - (f._sky || 0)) * grip;
      f.x = p.x + f._skx;
      f.y = Math.max(245, Math.min(495, p.y + f._sky));
      const spd = Math.hypot(f._skx, f._sky);
      // wheel sparks / ice spray when moving fast
      if (spd > 3.2 && Math.random() < 0.35) addSparks(f.x - Math.sign(f._skx || 1) * 8, f.y - 2, f.legId === 'iceSkates' ? '#e1f5fe' : '#ffd740', 1);
      // carving lean: face the way you're actually rolling
      if (Math.abs(f._skx) > 0.6 && !f.moonwalk && (f.dashTimer || 0) <= 0) f.facing = Math.sign(f._skx);
    });
  }

  return { before, after };
})();

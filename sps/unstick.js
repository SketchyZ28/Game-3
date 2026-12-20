// =========================================================
// UNSTICK.JS - CPU robots (teammates AND enemies) that walk into a box,
// barrel or other prop and keep getting pushed back:
//   1) KICK it (twice if needed - most props break in a few kicks)
//   2) still stuck? sidestep around it (up or down, whichever has room)
//   3) boxed in? back off for a moment and try again
// Load AFTER props.js and combat.js.
// =========================================================
(function () {
  const P = window.Game.Props;
  if (!P || !P.collide) return;
  const baseCollide = P.collide;
  const LANE_TOP = 255, LANE_BOT = 488;

  const isCpu = f => f && f.hp > 0 && (f.isCpu || !f.isSquad) && !f.isBoss && !f.isDrone && !f.downed && !f.ridingTarget && !(f.knockdownTimer > 0);

  // items that land over a pit (dropped parts, power-ups, TNT) slide out to the nearest edge
  function pitSafe() {
    if (!pitGaps.length) return;
    [powerups, droppedLimbs, barrels].forEach(list => list.forEach(it => {
      if (!it || typeof it.x !== 'number' || (it.z || 0) > 4) return;
      const g = pitGaps.find(g => it.x > g.x - 14 && it.x < g.x + g.w + 14);
      if (!g) return;
      const left = g.x - 30, right = g.x + g.w + 30;
      const goal = (it.x - g.x < g.w / 2 && left > cameraX + 30) || right > zoneLockX - 30 ? left : right;
      it.x += Math.sign(goal - it.x) * Math.min(Math.abs(goal - it.x), 9);
    }));
  }

  P.collide = function (fighters) {
    pitSafe();
    const before = new Map();
    fighters.forEach(f => { if (isCpu(f)) before.set(f, { x: f.x, y: f.y }); });
    baseCollide.apply(this, arguments);
    before.forEach((b, f) => {
      // currently sidestepping around something
      if (f._detourT > 0) {
        f._detourT--;
        const ny = f.y + f._detourDir * 2.4;
        if (ny < LANE_TOP || ny > LANE_BOT) { f._detourDir *= -1; f._backT = 18; }
        else f.y = ny;
        if (f._backT > 0) { f._backT--; f.x -= Math.sign(f.vx || f.facing || 1) * 1.6; }
        return;
      }
      const px = f.x - b.x, py = f.y - b.y;              // how far the prop pushed it back this frame
      const ix = f.vx || 0, iy = f.vy || 0;              // where it was trying to go
      const blocked = (f.z || 0) < 18 && Math.hypot(ix, iy) > 0.4 && Math.hypot(px, py) > 0.3 && (px * ix + py * iy) < 0;
      if (!blocked) { f._stuck = Math.max(0, (f._stuck || 0) - 1); return; }
      f._stuck = (f._stuck || 0) + 1;
      const legs = f.legId !== 'ripped';
      // 1) kick whatever's in the way
      if (legs && (f._stuck === 10 || f._stuck === 32) && !(f.attackCooldown > 0) && !(f.stunned > 0) && typeof triggerAttack === 'function') {
        const prop = (P.list ? P.list() : []).filter(p => p.hp > 0).sort((a, c) => Math.hypot(a.x - f.x, a.y - f.y) - Math.hypot(c.x - f.x, c.y - f.y))[0];
        if (prop) f.facing = Math.sign(prop.x - f.x) || f.facing;
        triggerAttack(f, true);
      }
      // 2) still stuck: go around it, toward whichever side has more room
      if (f._stuck > (legs ? 48 : 14)) {
        f._stuck = 0;
        f._detourT = 42;
        const roomUp = f.y - LANE_TOP, roomDown = LANE_BOT - f.y;
        f._detourDir = (f._lastDetour === 1 && roomUp > 40) ? -1 : (f._lastDetour === -1 && roomDown > 40) ? 1 : (roomDown > roomUp ? 1 : -1);
        if (f._detourMemo && performance.now() - f._detourMemo < 2500) f._backT = 22;   // went round once already and hit again: back off first
        f._lastDetour = f._detourDir; f._detourMemo = performance.now();
      }
    });
  };
})();

// ==========================================
// PARTS.JS - pick up, equip, put down or throw loose robot parts
// PARTS button (L3 on a controller, F / ; on keyboard) grabs the loose arm or legs you're standing on.
// A 4-way menu pops up over your robot:
//   UP    = EQUIP    bolt it on (your old part drops to the floor)
//   DOWN  = PUT DOWN set it back on the floor
//   LEFT / RIGHT = THROW  chuck it that way - it explodes on impact and is gone for good
// On a controller the D-pad picks the option and the stick still walks you around.
// On keyboard (no D-pad) the movement keys pick, so your robot pauses while the menu is open.
// Holding a part works like holding TNT: JUMP or ATTACK throws it, GRAB sets it down.
// Load AFTER combat.js, items.js and flight.js.
// ==========================================
window.Game = window.Game || {};

window.Game.Parts = (function () {
  const REACH = 62;          // how close a loose part has to be to grab it
  const MENU_TIME = Infinity; // the menu stays up until you pick an option or press PARTS again to hide it
  const flying = [];         // thrown parts in the air
  const bits = [];           // explosion debris: bolts, gears, plates

  const isLimb = it => it && it.kind === 'limb';
  const partName = d => (d.partId || '').replace(/([A-Z])/g, ' $1').toUpperCase() + (d.kind === 'leg' ? ' LEGS' : '');
  const busy = p => p.downed || p.hp <= 0 || p.carrying || p.ridingTarget || p.headRider || (p.stunned || 0) > 0 || (p.knockdownTimer || 0) > 0;

  function hold(p, dl) {
    p.carryingItem = { kind: 'limb', data: { kind: dl.kind, partId: dl.partId } };
    p._limbRef = p.carryingItem;
    window.Game.Sound.melee();
  }
  function release(p) { const it = p.carryingItem; p.carryingItem = null; p._limbRef = null; p.partsMenu = null; return it; }
  function dropAt(d, x, y) { droppedLimbs.push({ kind: d.kind, partId: d.partId, x: Math.max(cameraX + 40, Math.min(zoneLockX - 40, x)), y: Math.max(250, Math.min(490, y)), bob: 0 }); }

  function openMenu(p) { p.partsMenu = { t: 0, armed: false }; }

  // ---------- the four choices ----------
  function equip(p) {
    const it = release(p); if (!it) return;
    const d = it.data, slot = d.kind === 'leg' ? 'legId' : 'armId';
    const old = p[slot], wasEmpty = old === 'ripped';
    p[slot] = d.partId;
    if (!wasEmpty) dropAt({ kind: d.kind, partId: old }, p.x - p.facing * 46, p.y + 6);   // old part lands behind you
    if (wasEmpty) p.hp = Math.min(p.maxHp, p.hp + 20);                                    // healing only for filling an empty slot
    p.sawT = 0; if (p.usingSpecial && slot === 'armId') p.usingSpecial = null;
    addPopup(p.x, p.y - 112, `EQUIPPED ${partName(d)}!${wasEmpty ? ' +20HP' : ''}`, d.kind === 'leg' ? '#ff4081' : '#00e5ff');
    addSparks(p.x, p.y - (d.kind === 'leg' ? 20 : 60), '#ffd740', 18);
    window.Game.Items.rings.push({ x: p.x - cameraX, y: p.y - 50, r: 12, life: 18, color: '#00e5ff' });
    window.Game.Sound.powerup();
  }
  function putDown(p) {
    const it = release(p); if (!it) return;
    dropAt(it.data, p.x + p.facing * 42, p.y + 4);
    addPopup(p.x, p.y - 100, 'PART SET DOWN', '#9ad7ff');
    window.Game.Sound.melee();
  }
  function throwPart(p, dir) {
    const it = release(p); if (!it) return;
    p.facing = dir || p.facing;
    flying.push({ d: it.data, owner: p, x: p.x + p.facing * 30, y: p.y, z: 70, vx: p.facing * 11, vz: 2.2, spin: 0, life: 90 });
    p.attackCooldown = Math.max(p.attackCooldown || 0, 14);
    addPopup(p.x, p.y - 112, 'YEET!', '#ffd740');
    window.Game.Sound.throwWhoosh();
  }

  // ---------- explosion ----------
  function explode(f, x, y, z) {
    const sy = y - z;
    window.Game.Sound.boom(); shakeTimer = Math.max(shakeTimer, 14);
    addSparks(x, sy, '#ff9100', 26); addSparks(x, sy, '#ffd740', 18); addSparks(x, sy, f.d.kind === 'leg' ? '#00e676' : '#00e5ff', 12);
    const R = window.Game.Items.rings;
    R.push({ x: x - cameraX, y: sy, r: 8, life: 16, color: '#ffffff' }, { x: x - cameraX, y: sy, r: 18, life: 24, color: '#ff9100' }, { x: x - cameraX, y: y, r: 26, life: 28, color: '#ffd740' });
    for (let k = 0; k < 22; k++) {
      const a = Math.random() * Math.PI * 2, s = 3 + Math.random() * 6;
      bits.push({ x, y, z: Math.max(4, z), vx: Math.cos(a) * s, vy: Math.sin(a) * s * 0.35, vz: 3 + Math.random() * 8, rot: Math.random() * 6, vr: (Math.random() - 0.5) * 0.5,
        kind: k % 5 === 0 ? 'gear' : (k % 3 === 0 ? 'plate' : 'bolt'), life: 70 + Math.random() * 40, col: ['#c3ccd8', '#6f7a8a', '#ffd740', '#3b4450'][k % 4] });
    }
    bits.push({ fire: true, x, y, z, life: 26, r: 10 });
    addPopup(x, sy - 30, 'KA-BLAM!', '#ff9100');
    // splash damage to the thrower's enemies
    const foes = typeof foesOf === 'function' ? foesOf(f.owner) : enemies;
    foes.forEach(e => { if (e.hp > 0 && !e.downed && Math.hypot(e.x - x, e.y - y) < 95 && e !== f.hitTarget) damageFighter(e, 12, Math.sign(e.x - x || f.vx) * 14, '#ff9100', f.owner); });
  }

  function updateFlying() {
    for (let i = flying.length - 1; i >= 0; i--) {
      const f = flying[i];
      f.x += f.vx; f.z += f.vz; f.vz -= 0.35; f.spin += 0.35 * Math.sign(f.vx); f.life--;
      let boom = false;
      // smack a robot
      const foes = typeof foesOf === 'function' ? foesOf(f.owner) : enemies;
      for (const t of foes) {
        if (t.hp > 0 && !t.downed && Math.abs(t.x - f.x) < (t.isBoss ? 46 : 30) && Math.abs(t.y - f.y) < 34 && f.z > (t.z || 0) - 10 && f.z < (t.z || 0) + (t.isBoss ? 150 : 105)) {
          f.hitTarget = t; damageFighter(t, 24, Math.sign(f.vx) * 22, '#ff9100', f.owner); boom = true; break;
        }
      }
      // smash a barrel (sets it off) or a prop
      if (!boom) for (let bi = barrels.length - 1; bi >= 0; bi--) {
        if (Math.abs(barrels[bi].x - f.x) < 26 && Math.abs(barrels[bi].y - f.y) < 30 && f.z < 50) { if (typeof detonateBarrel === 'function') detonateBarrel(bi, f.owner); boom = true; break; }
      }
      if (!boom && window.Game.Props && f.z < 90 && window.Game.Props.hitPoint(f.x, f.y, 34, 20, f.owner)) boom = true;
      // hit the floor, a wall, or flew off screen
      if (!boom && (f.z <= 0 || f.life <= 0 || f.x < cameraX + 10 || f.x > Math.max(zoneLockX, cameraX + canvas.width) - 10)) boom = true;
      if (boom) { explode(f, f.x, f.y, Math.max(0, f.z)); flying.splice(i, 1); }
    }
    for (let i = bits.length - 1; i >= 0; i--) {
      const b = bits[i]; b.life--;
      if (!b.fire) { b.x += b.vx; b.y += b.vy; b.z += b.vz; b.vz -= 0.45; b.rot += b.vr; if (b.z <= 0) { b.z = 0; b.vz *= -0.35; b.vx *= 0.6; b.vr *= 0.6; } }
      if (b.life <= 0) bits.splice(i, 1);
    }
  }

  // ---------- per-player input (called from the human input code) ----------
  // returns null when the menu is closed; otherwise the movement the robot should still get while it's open
  function handle(p, inp) {
    const had = !!p.partsMenu;
    const r = handleMenu(p, inp);
    if (had && !p.partsMenu) p._pickLock = true;          // the press that picked an option shouldn't also walk you
    if (p._pickLock) {
      const dx = inp.hasPad ? (inp.dx || 0) : (inp.mx || 0), dy = inp.hasPad ? (inp.dy || 0) : (inp.my || 0);
      if (!dx && !dy) p._pickLock = false;
      else return inp.hasPad ? { mx: inp.smx || 0, my: inp.smy || 0 } : { mx: 0, my: 0 };
    }
    if (!r) return null;
    return inp.hasPad ? { mx: inp.smx || 0, my: inp.smy || 0 } : { mx: 0, my: 0 };
  }
  function handleMenu(p, inp) {
    if (window.Game.mode === 'hangar') return false;
    if (p.partsMenu && (!isLimb(p.carryingItem) || busy(p))) p.partsMenu = null;
    if (inp.parts) {
      if (p.partsMenu) { p.partsMenu = null; return false; }               // close the menu, keep holding the part
      if (isLimb(p.carryingItem)) { openMenu(p); return true; }            // reopen it
      if (!busy(p) && !p.carryingItem && (p.z || 0) < 12) {
        let best = -1, bd = REACH;
        droppedLimbs.forEach((dl, i) => { const d = Math.hypot(dl.x - p.x, (dl.y - p.y) * 1.3); if (d < bd) { bd = d; best = i; } });
        if (best >= 0) { const dl = droppedLimbs.splice(best, 1)[0]; hold(p, dl); openMenu(p); return true; }
        if (!p._noPartsT || p._noPartsT < performance.now()) { addPopup(p.x, p.y - 100, 'NO LOOSE PARTS HERE', '#9ad7ff'); p._noPartsT = performance.now() + 900; }
      }
      return false;
    }
    const m = p.partsMenu;
    if (!m) return false;
    m.t++;
    if (m.t > MENU_TIME) { p.partsMenu = null; return false; }
    const mx = inp.hasPad ? (inp.dx || 0) : (inp.mx || 0), my = inp.hasPad ? (inp.dy || 0) : (inp.my || 0);
    if (!m.armed) { if (Math.abs(mx) < 0.35 && Math.abs(my) < 0.35) m.armed = true; return true; }   // let go of the D-pad / keys first
    if (Math.abs(my) > 0.6 && Math.abs(my) >= Math.abs(mx)) { if (my < 0) equip(p); else putDown(p); }
    else if (Math.abs(mx) > 0.6) throwPart(p, mx > 0 ? 1 : -1);
    return true;
  }

  // ---------- the existing hold buttons work on parts too ----------
  const baseThrow = throwCarriedItem;
  // eslint-disable-next-line no-func-assign
  throwCarriedItem = function (a) { if (a && isLimb(a.carryingItem)) return throwPart(a, a.facing); return baseThrow.apply(this, arguments); };
  const baseGrab = triggerGrabAction;
  // eslint-disable-next-line no-func-assign
  triggerGrabAction = function (a) { if (a && isLimb(a.carryingItem) && !(a.z > 10)) return putDown(a); return baseGrab.apply(this, arguments); };

  // ---------- every frame ----------
  function tick() {
    if (window.Game.mode === 'hangar') { flying.length = 0; bits.length = 0; return; }
    updateFlying();
    // a part someone was holding got knocked out of their hands (KO'd, revived, flight) -> it falls to the floor
    squad.forEach(p => {
      if (p._limbRef && p.carryingItem !== p._limbRef) { const d = p._limbRef.data; p._limbRef = null; p.partsMenu = null; if (!(window.Game.Flight && window.Game.Flight.active)) dropAt(d, p.x, p.y + 4); }
    });
  }
  const F = window.Game.Flight;
  if (F && F.update) { const baseUpd = F.update; F.update = function () { tick(); return baseUpd.apply(this, arguments); }; }

  // ---------- drawing ----------
  const Items = window.Game.Items;
  const baseHeld = Items.drawHeldItem;
  Items.drawHeldItem = function (p, time) {
    if (!isLimb(p.carryingItem) || p.hp <= 0) return baseHeld.apply(this, arguments);
    const d = p.carryingItem.data;
    Items.drawDroppedLimb({ kind: d.kind, partId: d.partId, x: p.x, y: p.y - (p.z || 0) - 96, bob: time * 0.004 }, time);
  };

  function gearShape(r) { ctx.beginPath(); for (let k = 0; k < 16; k++) { const a = k / 16 * Math.PI * 2, rr = k % 2 ? r : r * 1.35; ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); } ctx.closePath(); ctx.fill(); ctx.fillStyle = '#14141c'; ctx.beginPath(); ctx.arc(0, 0, r * 0.4, 0, 7); ctx.fill(); }
  function drawFx(time) {
    flying.forEach(f => {
      const sx = f.x - cameraX;
      ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.beginPath(); ctx.ellipse(sx, f.y, 16, 4, 0, 0, 7); ctx.fill();
      ctx.save(); ctx.translate(sx, f.y - f.z); ctx.rotate(f.spin); ctx.translate(-sx, -(f.y - f.z) - 10);
      Items.drawDroppedLimb({ kind: f.d.kind, partId: f.d.partId, x: f.x, y: f.y - f.z + 10, bob: 0 }, time);
      ctx.restore();
      for (let k = 0; k < 3; k++) { ctx.fillStyle = `rgba(255,${160 + k * 30},60,${0.5 - k * 0.15})`; ctx.beginPath(); ctx.arc(sx - f.vx * (k + 1) * 1.6, f.y - f.z - 10, 6 - k * 1.5, 0, 7); ctx.fill(); }
    });
    bits.forEach(b => {
      const sx = b.x - cameraX;
      if (b.fire) {
        const k = 1 - b.life / 26, r = 18 + k * 60;
        ['#ff3b30', '#ff6d00', '#ff9100', '#ffd740', '#fff3b0'].forEach((c, q) => { ctx.globalAlpha = Math.max(0, 1 - k) * (0.9 - q * 0.08); ctx.fillStyle = c; ctx.beginPath(); ctx.arc(sx + Math.sin(q * 2.1) * 6, b.y - b.z - 10 - k * 18, r * (1 - q * 0.17), 0, 7); ctx.fill(); });
        ctx.globalAlpha = Math.max(0, 0.6 - k) ; ctx.fillStyle = '#5a4a5a'; ctx.beginPath(); ctx.arc(sx, b.y - b.z - 40 - k * 50, 14 + k * 30, 0, 7); ctx.fill();
        ctx.globalAlpha = 1; return;
      }
      ctx.save(); ctx.translate(sx, b.y - b.z); ctx.rotate(b.rot); ctx.globalAlpha = Math.min(1, b.life / 20); ctx.fillStyle = b.col;
      if (b.kind === 'gear') gearShape(5); else if (b.kind === 'plate') ctx.fillRect(-6, -3, 12, 6); else { ctx.fillRect(-1.5, -5, 3, 10); ctx.fillRect(-3.5, -6, 7, 3); }
      ctx.restore(); ctx.globalAlpha = 1;
    });
  }

  function drawMenu(p, time) {
    const m = p.partsMenu, d = p.carryingItem.data;
    const cx = p.x - cameraX, cy = Math.max(70, p.y - (p.z || 0) - 190);   // floats above the robot and the part it's holding
    const pop = Math.min(1, m.t / 8);
    ctx.save(); ctx.translate(cx, cy); ctx.scale(pop, pop);
    ctx.fillStyle = 'rgba(8,6,20,0.72)'; ctx.beginPath(); ctx.arc(0, 0, 50, 0, 7); ctx.fill();
    ctx.strokeStyle = p.neonColor || '#00e5ff'; ctx.lineWidth = 2; ctx.stroke();
    const opt = (x, y, arrow, label, col) => {
      ctx.fillStyle = col; ctx.beginPath(); ctx.arc(x, y, 12, 0, 7); ctx.fill();
      ctx.strokeStyle = '#14141c'; ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = '#14141c'; ctx.font = 'bold 12px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(arrow, x, y + 1);
      ctx.font = 'bold 10px monospace'; ctx.lineWidth = 3; ctx.strokeStyle = '#14141c';
      const ly = y + (y > 0 ? 20 : (y < 0 ? -20 : 0)), lx = x;
      ctx.strokeText(label, lx, ly); ctx.fillStyle = '#fff'; ctx.fillText(label, lx, ly);
    };
    opt(0, -34, '▲', 'EQUIP', '#00e676');
    opt(0, 34, '▼', 'PUT DOWN', '#9ad7ff');
    opt(-36, 0, '◀', '', '#ff9100');
    opt(36, 0, '▶', '', '#ff9100');
    ctx.font = 'bold 10px monospace'; ctx.textBaseline = 'middle'; ctx.lineWidth = 3; ctx.strokeStyle = '#14141c';
    ctx.textAlign = 'right'; ctx.strokeText('THROW', -52, 1); ctx.fillStyle = '#ffb36b'; ctx.fillText('THROW', -52, 1); ctx.textAlign = 'left'; ctx.strokeText('THROW', 52, 1); ctx.fillText('THROW', 52, 1); ctx.textAlign = 'center';
    ctx.restore();
    // part name tag
    ctx.font = 'bold 11px monospace'; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic'; ctx.lineWidth = 3; ctx.strokeStyle = '#14141c';
    const tag = partName(d);
    ctx.strokeText(tag, cx, cy - 66); ctx.fillStyle = d.kind === 'leg' ? '#7dffb3' : '#7ff6ff'; ctx.fillText(tag, cx, cy - 66);
    if (!m.armed && Math.floor(time / 300) % 2) { ctx.fillStyle = '#ffd740'; ctx.font = 'bold 9px monospace'; ctx.fillText('LET GO, THEN PICK', cx, cy + 70); }
  }

  const Sc = window.Game.Scenery;
  if (Sc && Sc.drawForeground) {
    const baseFg = Sc.drawForeground;
    Sc.drawForeground = function (t) {
      baseFg.apply(this, arguments);
      if (window.Game.mode === 'hangar') return;
      drawFx(t);
      squad.forEach(p => { if (p.partsMenu && isLimb(p.carryingItem) && p.hp > 0) drawMenu(p, t); });
    };
  }

  return { handle, tick, equip, putDown, throwPart, state: () => ({ flying, bits }) };
})();

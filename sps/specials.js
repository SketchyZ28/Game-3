// =========================================================
// SPECIALS.JS - COMBO SPECIAL MOVES
// Every robot has a SPECIAL meter that fills as it deals (and takes) damage.
// When it's full, press SPECIAL. Which move you get depends on your PARTS:
// certain arm + leg/head/body combos unlock a signature move, otherwise
// your arm decides. Works in the campaign and in Stadium Battle.
// Load AFTER combat.js and game.js.
// =========================================================

window.Game.Specials = (function () {
  const fx = [];      // active effects (beams, shockwaves, stars, bubbles...)
  const COMBOS = [
    { id: 'buzzsaw',   name: 'BUZZSAW TORNADO', color: '#ffd740', test: f => f.armId === 'saw' && f.legId === 'zoomies' },
    { id: 'afterburn', name: 'AFTERBURNER DIVE', color: '#ff6d00', test: f => f.armId === 'flamethrower' && f.legId === 'hover' },
    { id: 'novabeam', name: 'NOVA BEAM', color: '#00e5ff', test: f => f.armId === 'laserBlaster' && f.headId === 'visor' },
    { id: 'quake',     name: 'CRYSTAL QUAKE', color: '#80d8ff', test: f => f.armId === 'crystalBlade' && f.legId === 'mechWalkers' },
    { id: 'starstorm', name: 'STAR STORM', color: '#ffd740', test: f => f.armId === 'novaWand' && f.headId === 'beanie' },
    { id: 'bouncebomb',name: 'BOUNCE BOMBS', color: '#ff4081', test: f => f.armId === 'balloonGun' && f.legId === 'slime' },
    { id: 'tankram',   name: 'TANK RAM', color: '#ffab00', test: f => f.torsoId === 'colossus' && f.legId === 'heavyTreads' },
    { id: 'meltdown',  name: 'MELTDOWN', color: '#00e676', test: f => f.torsoId === 'bunker' && f.headId === 'cube' },
    { id: 'meteor',    name: 'METEOR STRIKE', color: '#ff9100', test: f => f.armId === 'crystalBlade' && f.legId === 'jetBoots' },
    { id: 'axel',      name: 'TRIPLE AXEL', color: '#80d8ff', test: f => f.armId === 'saw' && f.legId === 'iceSkates' },
    { id: 'disco',     name: 'DISCO DASH', color: '#ff4fd8', test: f => f.armId === 'novaWand' && f.legId === 'rollerSkates' }
  ];
  const ARM_DEFAULTS = {
    saw: { id: 'sawspin', name: 'SAW SPIN', color: '#ffd740' },
    flamethrower: { id: 'flamering', name: 'FLAME RING', color: '#ff6d00' },
    laserBlaster: { id: 'laserfan', name: 'LASER FAN', color: '#00e5ff' },
    crystalBlade: { id: 'crystaldash', name: 'CRYSTAL DASH', color: '#80d8ff' },
    novaWand: { id: 'starshower', name: 'STAR SHOWER', color: '#ffd740' },
    balloonGun: { id: 'balloonbarrage', name: 'BALLOON BARRAGE', color: '#ff4081' },
    ripped: { id: 'headrocket', name: 'HEADBUTT ROCKET', color: '#ff1744' }
  };
  function pick(f) {
    return COMBOS.find(c => c.test(f)) || ARM_DEFAULTS[f.armId] || ARM_DEFAULTS.ripped;
  }

  // who can this fighter hurt?
  function foesOf(f) {
    if (window.Game.mode === 'battle' && window.Game.Battle) return window.Game.Battle.foesOf(f);
    const list = f.isSquad ? enemies : squad;
    return list.filter(t => t && t.hp > 0 && !t.downed);
  }
  const hit = (t, dmg, kx, color, by) => damageFighter(t, dmg, kx, color, by);
  const near = (f, r, ry = 40) => foesOf(f).filter(t => Math.abs(t.x - f.x) < r && Math.abs(t.y - f.y) < ry);

  // ---------- meter ----------
  const baseDamage = damageFighter;
  // eslint-disable-next-line no-func-assign
  damageFighter = function (target, dmg, knockX, sparkColor, attacker = null) {
    const before = target.hp, beforePct = target.pct;
    baseDamage(target, dmg, knockX, sparkColor, attacker);
    const landed = target.hp !== before || target.pct !== beforePct;
    if (!landed) return;
    if (attacker && attacker !== target && !attacker.usingSpecial) attacker.specialCharge = Math.min(100, (attacker.specialCharge || 0) + Math.max(4, dmg * 0.55));
    target.specialCharge = Math.min(100, (target.specialCharge || 0) + Math.max(2, dmg * 0.2));
  };

  // ---------- trigger ----------
  function trigger(f) {
    if (!f || f.hp <= 0 || f.downed || (f.specialCharge || 0) < 100 || f.usingSpecial || f.carrying || f.ridingTarget || (f.knockdownTimer || 0) > 0 || (f.stunned || 0) > 0) return false;
    const sp = pick(f);
    f.specialCharge = 0;
    f.usingSpecial = { id: sp.id, t: 0, color: sp.color };
    f.specialsUsed = (f.specialsUsed || 0) + 1;
    f.invulnTimer = Math.max(f.invulnTimer || 0, 20);
    window.Game.Sound.overdrive();
    shakeTimer = Math.max(shakeTimer, 8);
    addSparks(f.x, f.y - 50, sp.color, 30);
    addPopup(f.x, f.y - 120, `${sp.name}!`, sp.color);
    fx.push({ type: 'flash', x: f.x, y: f.y - 50, color: sp.color, life: 20 });
    return true;
  }

  // ---------- per-frame logic for fighters doing a special ----------
  function runFighter(f) {
    const s = f.usingSpecial;
    if (!s) return;
    if (f.hp <= 0 || f.downed) { f.usingSpecial = null; return; }
    s.t++;
    const dir = f.facing || 1;
    const clampX = () => { f.x = Math.max(cameraX + 30, Math.min((window.Game.mode === 'battle' ? cameraX + canvas.width : zoneLockX) - 30, f.x)); };
    const done = () => { f.usingSpecial = null; };

    switch (s.id) {
      case 'buzzsaw': case 'sawspin': {
        const big = s.id === 'buzzsaw';
        if (big) { f.x += dir * 8; clampX(); }
        f.somersaultTimer = 2; f.somersaultDir = dir;
        s.cd = s.cd || new Map();
        near(f, big ? 66 : 58, 44).forEach(t => {
          if (big) t.x += dir * 7; // caught in the tornado and dragged along
          if ((s.cd.get(t) || 0) > s.t) return;
          s.cd.set(t, s.t + 6);
          hit(t, big ? 7 : 6, big ? 0 : dir * 8, '#ffd740', f);
        });
        if (s.t % 3 === 0) addSparks(f.x + (Math.random() - 0.5) * 60, f.y - 30, '#ffd740', 3);
        if (s.t > (big ? 54 : 36)) done();
        break;
      }
      case 'afterburn': {
        if (s.t === 1) { f.vz = 17; f.z = Math.max(f.z || 0, 1); }
        if (s.t > 14) { f.x += dir * 9; clampX(); f.vz = -14; }
        if (s.t % 2 === 0) fx.push({ type: 'fire', x: f.x - dir * 10, y: f.y - (f.z || 0) - 30, life: 22 });
        if (s.t > 14 && (f.z || 0) <= 0.5) {
          fx.push({ type: 'boom', x: f.x, y: f.y, r: 10, color: '#ff6d00', life: 26 });
          shakeTimer = Math.max(shakeTimer, 16); window.Game.Sound.boom();
          near(f, 110, 60).forEach(t => hit(t, 34, Math.sign(t.x - f.x || dir) * 40, '#ff6d00', f));
          done();
        }
        if (s.t > 60) done();
        break;
      }
      case 'novabeam': {
        f.vx = 0; f.vy = 0; f.attackTimer = 4;
        if (s.t < 34) { if (s.t % 4 === 0) fx.push({ type: 'charge', x: f.x + dir * 40, y: f.y - 60, life: 10, color: '#00e5ff' }); }
        else if (s.t === 34) {
          fx.push({ type: 'beam', x: f.x + dir * 40, y: f.y - 60, dir, life: 30, color: '#00e5ff', owner: f });
          window.Game.Sound.laser(); shakeTimer = Math.max(shakeTimer, 18);
          foesOf(f).forEach(t => { if (Math.sign(t.x - f.x) === dir && Math.abs(t.y - f.y) < 46) hit(t, 40, dir * 36, '#00e5ff', f); });
        }
        if (s.t > 60) done();
        break;
      }
      case 'quake': {
        if (s.t === 1) { f.vz = 15; f.z = Math.max(f.z || 0, 1); }
        if (s.t > 12 && (f.z || 0) <= 0.5) {
          shakeTimer = Math.max(shakeTimer, 20); window.Game.Sound.slam();
          [-1, 1].forEach(d => fx.push({ type: 'wave', x: f.x, y: f.y, dir: d, life: 40, color: '#80d8ff', owner: f, hitSet: new Set() }));
          done();
        }
        if (s.t > 70) done();
        break;
      }
      case 'starstorm': case 'starshower': {
        const n = s.id === 'starstorm' ? 14 : 7;
        if (s.t % 5 === 1 && s.t < n * 5) {
          const foes = foesOf(f);
          const tg = foes.length ? foes[Math.floor(Math.random() * foes.length)] : null;
          const tx = tg ? tg.x + (Math.random() - 0.5) * 40 : f.x + dir * (80 + Math.random() * 200);
          const ty = tg ? tg.y : f.y;
          fx.push({ type: 'star', x: tx, y: ty, z: 320, life: 60, owner: f, dmg: s.id === 'starstorm' ? 13 : 11 });
          window.Game.Sound.star();
        }
        if (s.t > n * 5 + 10) done();
        break;
      }
      case 'bouncebomb': case 'balloonbarrage': {
        const n = s.id === 'bouncebomb' ? 5 : 3;
        if (s.t % 6 === 1 && s.t < n * 6) {
          fx.push({ type: 'bubble', x: f.x + dir * 30, y: f.y + (Math.random() - 0.5) * 20, z: 50, vx: dir * (4 + Math.random() * 3), vy: 0, vz: 6, bounces: s.id === 'bouncebomb' ? 3 : 1, life: 140, owner: f });
          window.Game.Sound.balloon();
        }
        if (s.t > n * 6 + 6) done();
        break;
      }
      case 'tankram': case 'crystaldash': case 'headrocket': {
        const spd = s.id === 'tankram' ? 7.5 : (s.id === 'crystaldash' ? 14 : 11);
        const len = s.id === 'tankram' ? 46 : (s.id === 'crystaldash' ? 16 : 20);
        f.x += dir * spd; clampX(); f.dashTimer = 2; f.dashDirX = dir; f.dashDirY = 0;
        s.hitSet = s.hitSet || new Set();
        near(f, 46, 38).forEach(t => {
          if (s.hitSet.has(t)) return; s.hitSet.add(t);
          const dmg = s.id === 'tankram' ? 28 : (s.id === 'crystaldash' ? 26 : 20);
          if (s.id === 'tankram') t.knockdownTimer = 60;
          hit(t, dmg, dir * (s.id === 'tankram' ? 48 : 26), s.color, f);
        });
        if (s.t % 2 === 0) addSparks(f.x - dir * 20, f.y - 30, s.color, 3);
        if (s.t > len) done();
        break;
      }
      case 'flamering': {
        if (s.t === 4) {
          fx.push({ type: 'ring', x: f.x, y: f.y, r: 10, maxR: 120, color: '#ff6d00', life: 24 });
          window.Game.Sound.boom();
          near(f, 120, 70).forEach(t => hit(t, 24, Math.sign(t.x - f.x || dir) * 30, '#ff6d00', f));
        }
        if (s.t > 24) done();
        break;
      }
      case 'laserfan': {
        if (s.t === 4) {
          window.Game.Sound.laser();
          for (let k = -2; k <= 2; k++) projectiles.push({ fromSquad: !!f.isSquad, owner: f, kind: 'laser', isHigh: false, x: f.x + dir * 40, y: f.y - 60, vx: dir * 13, vy: k * 1.6, dmg: 16, color: '#00e5ff', life: 50, specialShot: true });
        }
        if (s.t > 16) done();
        break;
      }
      case 'meteor': {
        // rocket straight up, then dive like a meteor
        if (s.t === 1) { f.vz = 19; f.z = Math.max(f.z || 0, 1); }
        if (s.t > 16) { f.vz = -24; f.x += dir * 4; clampX(); }
        fx.push({ type: 'fire', x: f.x, y: f.y - (f.z || 0) - 10, life: 18 });
        if (s.t > 16 && (f.z || 0) <= 0.5) {
          shakeTimer = Math.max(shakeTimer, 22); window.Game.Sound.boom();
          fx.push({ type: 'boom', x: f.x, y: f.y, r: 14, color: '#ff9100', life: 30 });
          fx.push({ type: 'ring', x: f.x, y: f.y, r: 10, maxR: 140, color: '#ff9100', life: 26 });
          near(f, 140, 70).forEach(t => { t.knockdownTimer = 50; hit(t, 36, Math.sign(t.x - f.x || dir) * 44, '#ff9100', f); });
          done();
        }
        if (s.t > 70) done();
        break;
      }
      case 'axel': {
        // spinning triple jump that throws out rings of ice shards
        if (s.t === 1) { f.vz = 9; f.z = Math.max(f.z || 0, 1); }
        f.somersaultTimer = 2; f.somersaultDir = dir;
        if (s.t === 8 || s.t === 18 || s.t === 28) {
          window.Game.Sound.star();
          for (let k = 0; k < 8; k++) { const a = k / 8 * Math.PI * 2 + s.t; fx.push({ type: 'shard', x: f.x, y: f.y, h: (f.z || 0) + 40, vx: Math.cos(a) * 8, vy: Math.sin(a) * 3.5, life: 26, owner: f, hitSet: new Set() }); }
        }
        if (s.t > 36) done();
        break;
      }
      case 'disco': {
        // roller-disco charge leaving a trail of stars
        f.x += dir * 10; clampX(); f.dashTimer = 2; f.dashDirX = dir; f.dashDirY = 0;
        s.hitSet = s.hitSet || new Set();
        near(f, 50, 40).forEach(t => { if (s.hitSet.has(t)) return; s.hitSet.add(t); t.knockdownTimer = 30; hit(t, 18, dir * 30, '#ff4fd8', f); });
        if (s.t % 3 === 0) fx.push({ type: 'star', x: f.x - dir * 20, y: f.y, z: 40 + Math.random() * 40, life: 30, owner: f, dmg: 6, slow: true });
        if (s.t > 30) done();
        break;
      }
      case 'meltdown': {
        f.vx = 0; f.vy = 0; f.hitFlash = s.t % 6 < 3 ? 3 : 0;
        if (s.t === 1) addPopup(f.x, f.y - 100, 'OVERLOADING...', '#00e676');
        if (s.t === 40) {
          fx.push({ type: 'boom', x: f.x, y: f.y, r: 12, color: '#00e676', life: 30 });
          shakeTimer = Math.max(shakeTimer, 22); window.Game.Sound.boom();
          near(f, 140, 80).forEach(t => hit(t, 42, Math.sign(t.x - f.x || dir) * 50, '#00e676', f));
          done();
        }
        break;
      }
      default: done();
    }
  }

  // ---------- effects ----------
  function updateFx() {
    for (let i = fx.length - 1; i >= 0; i--) {
      const e = fx[i];
      e.life--;
      if (e.type === 'wave') {
        e.x += e.dir * 11;
        foesOf(e.owner).forEach(t => {
          if (e.hitSet.has(t) || (t.z || 0) > 20) return;
          if (Math.abs(t.x - e.x) < 30 && Math.abs(t.y - e.y) < 70) { e.hitSet.add(t); t.knockdownTimer = 50; hit(t, 28, e.dir * 30, '#80d8ff', e.owner); }
        });
      } else if (e.type === 'shard') {
        e.x += e.vx; e.y += e.vy;
        foesOf(e.owner).forEach(t => { if (e.hitSet.has(t)) return; if (Math.abs(t.x - e.x) < 24 && Math.abs(t.y - e.y) < 24) { e.hitSet.add(t); hit(t, 6, Math.sign(e.vx || 1) * 14, '#80d8ff', e.owner); } });
      } else if (e.type === 'star') {
        e.z -= e.slow ? 3 : 11;
        if (e.z <= 0) {
          addSparks(e.x, e.y - 10, '#ffd740', 12); window.Game.Sound.hit();
          foesOf(e.owner).forEach(t => { if (Math.abs(t.x - e.x) < 34 && Math.abs(t.y - e.y) < 30) hit(t, e.dmg, Math.sign(t.x - e.x || 1) * 12, '#ffd740', e.owner); });
          fx.splice(i, 1); continue;
        }
      } else if (e.type === 'bubble') {
        // drift toward the nearest foe
        const foes = foesOf(e.owner);
        let tg = null, bd = 320;
        foes.forEach(t => { const d = Math.hypot(t.x - e.x, t.y - e.y); if (d < bd) { bd = d; tg = t; } });
        if (tg) { e.vx += Math.sign(tg.x - e.x) * 0.35; e.vy = (tg.y - e.y) * 0.08; e.vx = Math.max(-8, Math.min(8, e.vx)); }
        e.x += e.vx; e.y += e.vy || 0; e.z += e.vz; e.vz -= 0.45;
        if (e.z <= 0) { e.z = 0; e.vz = 6.5; e.bounces--; }
        const victim = foes.find(t => Math.abs(t.x - e.x) < 30 && Math.abs(t.y - e.y) < 30 && Math.abs((t.z || 0) - e.z) < 70);
        if (victim || e.bounces < 0 || e.life <= 0) {
          fx.push({ type: 'boom', x: e.x, y: e.y, r: 6, color: '#ff4081', life: 16 });
          window.Game.Sound.boom();
          foesOf(e.owner).forEach(t => { if (Math.hypot(t.x - e.x, t.y - e.y) < 60) hit(t, e.bounces >= 0 && e.big ? 13 : 16, Math.sign(t.x - e.x || 1) * 22, '#ff4081', e.owner); });
          fx.splice(i, 1); continue;
        }
      } else if (e.type === 'boom' || e.type === 'ring') {
        e.r += e.type === 'ring' ? (e.maxR - e.r) * 0.25 : 7;
      }
      if (e.life <= 0) fx.splice(i, 1);
    }
  }

  function draw(time) {
    ctx.save();
    fx.forEach(e => {
      const sx = e.x - cameraX;
      ctx.globalAlpha = 1;
      if (e.type === 'flash') {
        ctx.globalCompositeOperation = 'lighter';
        const g = ctx.createRadialGradient(sx, e.y, 4, sx, e.y, 90);
        g.addColorStop(0, e.color); g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.globalAlpha = e.life / 20; ctx.fillStyle = g; ctx.fillRect(sx - 90, e.y - 90, 180, 180);
        ctx.globalCompositeOperation = 'source-over';
      } else if (e.type === 'shard') {
        ctx.save(); ctx.translate(sx, e.y - e.h); ctx.rotate(Math.atan2(e.vy, e.vx));
        ctx.fillStyle = '#e1f5fe'; ctx.strokeStyle = '#4fc3f7'; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.moveTo(10, 0); ctx.lineTo(-6, -4); ctx.lineTo(-3, 0); ctx.lineTo(-6, 4); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.restore();
      } else if (e.type === 'charge') {
        ctx.strokeStyle = e.color; ctx.lineWidth = 2; ctx.globalAlpha = e.life / 10;
        ctx.beginPath(); ctx.arc(sx, e.y, e.life * 3, 0, Math.PI * 2); ctx.stroke();
      } else if (e.type === 'beam') {
        const len = canvas.width * 1.3;
        const w = 14 + Math.sin(time * 0.06) * 6 + e.life * 0.6;
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = Math.min(1, e.life / 12);
        ctx.fillStyle = e.color; ctx.fillRect(e.dir > 0 ? sx : sx - len, e.y - w / 2, len, w);
        ctx.fillStyle = '#ffffff'; ctx.fillRect(e.dir > 0 ? sx : sx - len, e.y - w / 5, len, w / 2.5);
        ctx.globalCompositeOperation = 'source-over';
      } else if (e.type === 'wave') {
        ctx.globalAlpha = e.life / 40;
        ctx.fillStyle = e.color;
        for (let k = 0; k < 5; k++) { const h = 10 + Math.random() * 26; ctx.fillRect(sx - 12 + k * 6, e.y - h, 5, h); }
        ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(sx, e.y, 26, 8, 0, 0, Math.PI * 2); ctx.stroke();
      } else if (e.type === 'star') {
        ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.beginPath(); ctx.ellipse(sx, e.y, 12, 4, 0, 0, Math.PI * 2); ctx.fill();
        ctx.save(); ctx.translate(sx, e.y - e.z - 10); ctx.rotate(time * 0.02);
        ctx.fillStyle = '#ffd740'; ctx.strokeStyle = '#ff4081'; ctx.lineWidth = 2;
        ctx.beginPath(); for (let k = 0; k < 10; k++) { const a = -Math.PI / 2 + k * Math.PI / 5, r = k % 2 ? 6 : 13; ctx[k ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); } ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.restore();
        ctx.fillStyle = 'rgba(255,215,64,0.4)'; ctx.fillRect(sx - 1, e.y - e.z - 60, 2, 40);
      } else if (e.type === 'bubble') {
        ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.beginPath(); ctx.ellipse(sx, e.y, 12, 4, 0, 0, Math.PI * 2); ctx.fill();
        const by = e.y - e.z - 14;
        const g = ctx.createRadialGradient(sx - 4, by - 4, 2, sx, by, 14);
        g.addColorStop(0, '#ffffff'); g.addColorStop(0.4, '#ff80ab'); g.addColorStop(1, '#c51162');
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(sx, by, 13, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#212121'; ctx.fillRect(sx - 2, by - 17, 4, 5);
        ctx.fillStyle = Math.floor(time / 80) % 2 ? '#ffd740' : '#fff'; ctx.fillRect(sx - 1, by - 21, 2, 3);
      } else if (e.type === 'boom') {
        ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = e.life / 30;
        const g = ctx.createRadialGradient(sx, e.y - 20, 2, sx, e.y - 20, e.r);
        g.addColorStop(0, '#ffffff'); g.addColorStop(0.35, e.color); g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(sx, e.y - 20, e.r, 0, Math.PI * 2); ctx.fill();
        ctx.globalCompositeOperation = 'source-over';
      } else if (e.type === 'ring') {
        ctx.globalAlpha = e.life / 24; ctx.strokeStyle = e.color; ctx.lineWidth = 8;
        ctx.beginPath(); ctx.ellipse(sx, e.y - 10, e.r, e.r * 0.45, 0, 0, Math.PI * 2); ctx.stroke();
        ctx.strokeStyle = '#ffd740'; ctx.lineWidth = 3; ctx.stroke();
      } else if (e.type === 'fire') {
        ctx.save(); ctx.translate(sx, e.y);
        window.Game.Items.fireBall(5 + (22 - e.life) * 0.5, (22 - e.life) / 22, -Math.PI / 2);
        ctx.restore();
      }
    });
    ctx.restore();
    // glowing aura around fighters mid-special + "READY" sparkle
    squad.concat(enemies).forEach(f => {
      if (!f || f.hp <= 0) return;
      const sx = f.x - cameraX;
      if (f.usingSpecial) {
        ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.5;
        const g = ctx.createRadialGradient(sx, f.y - (f.z || 0) - 45, 5, sx, f.y - (f.z || 0) - 45, 60);
        g.addColorStop(0, f.usingSpecial.color); g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g; ctx.fillRect(sx - 60, f.y - (f.z || 0) - 105, 120, 120); ctx.restore();
      } else if ((f.specialCharge || 0) >= 100 && (f.isSquad || window.Game.mode === 'battle') && Math.floor(time / 150) % 2 === 0) {
        ctx.fillStyle = '#ffd740'; ctx.fillRect(sx + 18, f.y - (f.z || 0) - 92, 3, 9); ctx.fillRect(sx + 15, f.y - (f.z || 0) - 89, 9, 3);
      }
    });
  }

  // one call per frame from the game loop
  function update() {
    const all = squad.concat(enemies);
    all.forEach(f => {
      if (!f || f.hp <= 0) return;
      runFighter(f);
      // CPU / boss use of specials
      const isBattle = window.Game.mode === 'battle';
      const canAI = f.isCpu || (f.isBoss && !isBattle) || (isBattle && !f.slotHuman && !f.isSquad);
      if (canAI && (f.specialCharge || 0) >= 100 && !f.usingSpecial && Math.random() < 0.02 && near(f, 260, 60).length) trigger(f);
    });
    // bosses slowly charge on their own so they can surprise you
    enemies.forEach(e => { if (e.isBoss && e.hp > 0) e.specialCharge = Math.min(100, (e.specialCharge || 0) + 0.06); });
    updateFx();
  }

  function describe(f) { return pick(f); }

  return { trigger, update, draw, describe, foesOf, COMBOS, ARM_DEFAULTS, clear: () => { fx.length = 0; } };
})();

// hangar cards were built before this file loaded: rebuild them so they show each robot's special
if (typeof renderHangarCards === 'function') renderHangarCards();

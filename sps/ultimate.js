// ==========================================
// ULTIMATE.JS - Overdrive Core + Ultimate attacks (Stadium Battle only)
// Smash the floating Overdrive Core to unlock your Ultimate, then press SPECIAL.
// The world freezes for an anime cut-in of your robot shouting the move name,
// then the attack plays out and everyone it hits gets launched.
// ==========================================
window.Game = window.Game || {};

window.Game.Ultimate = (function () {
  const W = () => canvas.width, H = () => canvas.height;
  const snd = name => { const S = window.Game.Sound; if (S && S[name]) S[name](); };
  const rnd = s => { const x = Math.sin(s * 12.9898) * 43758.5453; return x - Math.floor(x); };
  const ease = x => { x = Math.max(0, Math.min(1, x)); return 1 - Math.pow(1 - x, 3); };
  const pop = x => { x = Math.max(0, Math.min(1, x)); return x < 0.6 ? ease(x / 0.6) * 1.25 : 1.25 - 0.25 * ease((x - 0.6) / 0.4); };

  // one Ultimate per arm; no arm = Headbutt Meteor
  const KINDS = {
    saw:          { id: 'saw',     l1: 'GIGA SAW',  l2: 'CYCLONE!!',    g1: '#2a1250', g2: '#ff3b8b', c1: '#ffd1ea', c2: '#ff3b8b', impact: 100, len: 112 },
    laserBlaster: { id: 'laser',   l1: 'ORBITAL',   l2: 'STRIKE!!',     g1: '#0b2447', g2: '#19a7ce', c1: '#c9f6ff', c2: '#ffe27a', impact: 116, len: 128 },
    novaWand:     { id: 'star',    l1: 'GALAXY',    l2: 'CRASH!!',      g1: '#120a3a', g2: '#8a4dff', c1: '#fff3b0', c2: '#ff8cc6', impact: 102, len: 114 },
    balloonGun:   { id: 'balloon', l1: 'BALLOON',   l2: 'ARMAGEDDON!!', g1: '#3a0f4a', g2: '#ff6fb5', c1: '#ffe0f0', c2: '#7ff6ff', impact: 150, len: 162 },
    crystalBlade: { id: 'crystal', l1: 'CRYSTAL',   l2: 'CATACLYSM!!',  g1: '#0d0a2e', g2: '#5b4dff', c1: '#e0f7ff', c2: '#c9a8ff', impact: 100, len: 112 },
    flamethrower: { id: 'flame',   l1: 'INFERNO',   l2: 'NOVA!!',       g1: '#3d0a0a', g2: '#ff6d00', c1: '#fff3b0', c2: '#ff3b30', impact: 100, len: 112 },
    ripped:       { id: 'head',    l1: 'HEADBUTT',  l2: 'METEOR!!',     g1: '#1a0d33', g2: '#ff4fd8', c1: '#e0f7ff', c2: '#ffd740', impact: 120, len: 132 }
  };
  const IMPACT_WORD = { saw: 'BOOM!!', laser: 'KABOOM!!', star: 'KA-BLING!!', balloon: 'KA-POW!!', crystal: 'SHATTER!!', flame: 'KA-BLAM!!', head: 'KA-BONK!!' };
  const CUT = 150;          // cut-in length (frames)
  const AFTER = 70;         // slow-mo launch + "ULTIMATE!" fade after the impact

  let core = null;          // the floating Overdrive Core
  let coreTimer = 1500;     // frames until the next core shows up
  let U = null;             // the Ultimate being played: { user, k, foes, t, phase, hits }
  let stepFrame = 0;

  const battleOn = () => window.Game.mode === 'battle' && window.Game.Battle && window.Game.Battle.state.active;
  // CAMPAIGN BOSSES: knock a boss down to a quarter health and its own Overdrive Core bursts out of its chest
  const campaign = () => window.Game.mode === 'arena' && !(window.Game.Trail && window.Game.Trail.active);
  const active = () => battleOn() || campaign();
  const st = () => window.Game.Battle.state;
  const foesOf = p => battleOn() ? window.Game.Battle.foesOf(p) : (typeof window.foesOf === 'function' ? window.foesOf(p) : enemies);
  const bounds = () => battleOn() ? st().arena : { PL: cameraX + 50, PR: cameraX + canvas.width - 50 };
  // the boss whose core can pop: the Cortex only in its last (spider) form; otherwise any normal boss
  function mainBoss() {
    const spider = enemies.find(e => e.cortexSpider && e.hp > 0 && !e.cortexDying && !e.decoyDone);
    if (spider) return spider;
    if (enemies.some(e => (e.cortexTank || e.cortexBody || e.cortexGuard) && e.hp > 0)) return null;
    return enemies.find(e => e.isBoss && e.hp > 0 && !e.isDrone) || null;
  }
  const alive = f => f && !f.out && f.hp > 0 && !(f.respawnT > 0) && !f.falling;
  const kindFor = f => KINDS[f.armId] || KINDS.ripped;

  // ---------------- world freeze (read by the game loop) ----------------
  // cut-in + attack: fully frozen. After the impact the world runs in slow motion (1 of every 3 frames).
  function frozen() {
    if (!U) return false;
    if (U.phase !== 'after') return true;
    return U.t < 36 ? (stepFrame % 3 !== 0) : false;
  }
  function hideWorldFx() { return !!U && U.phase === 'cut'; }

  // ---------------- Overdrive Core ----------------
  function spawnCore(from) {
    if (from) {   // burst out of a boss's chest
      const dir = Math.random() < 0.5 ? -1 : 1;
      core = { x: from.x, y: Math.max(290, Math.min(450, from.y)), z: 60, hp: 5, maxHp: 5, t: 0, vx: dir * 5.5, vy: (Math.random() - 0.5) * 2, hitCd: 25, flash: 10, life: Infinity, boss: from };
      for (let k = 0; k < 3; k++) window.Game.Items.rings.push({ x: from.x, y: from.y - 60, r: 12 + k * 18, life: 18 + k * 5, color: ['#ffffff', '#ff4fd8', '#7ff6ff'][k] });
      addSparks(from.x, from.y - 60, '#ff4fd8', 34); addSparks(from.x, from.y - 60, '#ffd740', 20);
      from.stunned = Math.max(from.stunned || 0, 70); from.hitFlash = 10;
      shakeTimer = Math.max(shakeTimer, 16);
      snd('overdrive');
      addPopup(cameraX + W() / 2, 232, `${from.bossName || 'THE BOSS'}'S OVERDRIVE CORE POPPED OUT!`, '#ff4fd8');
      addPopup(cameraX + W() / 2, 258, 'SMASH IT FOR AN ULTIMATE!', '#ffd740');
      return;
    }
    const A = window.Game.Battle.ARENAS ? (st().arena) : { PL: 100, PR: 860 };
    const fromLeft = Math.random() < 0.5;
    core = { x: fromLeft ? A.PL - 40 : A.PR + 40, y: 300 + Math.random() * 120, z: 80, hp: 5, maxHp: 5, t: 0,
      vx: fromLeft ? 1.6 : -1.6, vy: 0, hitCd: 0, flash: 0, life: 60 * 22 };
    snd('powerup');
    addPopup(W() / 2, 150, 'OVERDRIVE CORE INCOMING!', '#ff4fd8');
  }

  function hitCore(by, power) {
    if (!core || core.hitCd > 0 || U) return;
    core.hp -= power || 1; core.hitCd = 10; core.flash = 6;
    core.vx = Math.sign(core.x - by.x || 1) * 5; core.vy = (Math.random() - 0.5) * 3;
    addSparks(core.x, core.y - core.z, '#ff4fd8', 10);
    snd('hit');
    if (core.hp <= 0) breakCore(by);
  }

  function breakCore(by) {
    const cx = core.x, cy = core.y - core.z;
    core = null; coreTimer = 60 * (40 + Math.random() * 20);
    for (let k = 0; k < 4; k++) window.Game.Items.rings.push({ x: cx, y: cy, r: 10 + k * 16, life: 20 + k * 4, color: ['#ffffff', '#ff4fd8', '#7ff6ff', '#ffd740'][k] });
    addSparks(cx, cy, '#ff4fd8', 40); addSparks(cx, cy, '#7ff6ff', 30);
    shakeTimer = Math.max(shakeTimer, 14);
    snd('overdrive');
    by.ultReady = true; by.ultDelay = 50 + Math.floor(Math.random() * 110);
    addPopup(by.x, by.y - 150, 'ULTIMATE READY!', '#ffd740');
    if (!by.isCpu) addPopup((battleOn() ? 0 : cameraX) + W() / 2, 190, `${by.label}: PRESS SPECIAL TO UNLEASH!`, '#ff4fd8');
  }

  function updateCore() {
    if (!core) {
      if (!battleOn()) return;
      if (squad.some(f => f.ultReady) || U) return;
      if (st().countdown > 0 || st().over || !st().cfg || !st().cfg.items) return;
      if (--coreTimer <= 0) spawnCore();
      return;
    }
    if (core.boss && (core.boss.hp <= 0 || core.boss.cortexDying)) { addPopup(core.x, core.y - 110, 'CORE FIZZLED OUT', '#9fb0c8'); core = null; return; }
    const A = bounds();
    core.t++; core.life--; if (core.hitCd > 0) core.hitCd--; if (core.flash > 0) core.flash--;
    // lazy drift, bouncing off the arena edges; it never sits still
    core.x += core.vx; core.y += core.vy;
    core.vx = core.vx * 0.97 + Math.sin(core.t * 0.013) * 0.06; core.vy = core.vy * 0.95 + Math.cos(core.t * 0.017) * 0.05;
    if (Math.abs(core.vx) < 0.6) core.vx = Math.sign(core.vx || 1) * 0.6;
    if (core.x < A.PL + 40) core.vx = Math.abs(core.vx); if (core.x > A.PR - 40) core.vx = -Math.abs(core.vx);
    if (core.y < 285) core.vy = Math.abs(core.vy); if (core.y > 450) core.vy = -Math.abs(core.vy);
    core.z = 70 + Math.sin(core.t * 0.05) * 10;
    if (core.life <= 0) { addPopup(core.x, core.y - 120, 'CORE ESCAPED!', '#ff4fd8'); core = null; coreTimer = 60 * 25; return; }
    // specials and held saws chew on it too
    squad.forEach(f => {
      // the core can get smashed by an earlier robot in this same loop -> stop once it's gone
      if (!core || !alive(f) || f.ultReady) return;
      const dx = core.x - f.x, dy = core.y - f.y;
      if (f.usingSpecial && Math.abs(dx) < 130 && Math.abs(dy) < 70) hitCore(f, 1);
      if (!core) return;
      if ((f.sawT || 0) > 0 && Math.sign(dx) === (f.facing || 1) && Math.abs(dx) < 100 && Math.abs(dy) < 45 && core && core.t % 8 === 0) hitCore(f, 1);
      // CPUs go after the core when it's close
      if (f.isCpu && core && !f.carrying && !(f.stunned > 0) && !(f.knockdownTimer > 0) && (f.z || 0) === 0 && Math.abs(dx) < 280 && Math.abs(dy) < 140) {
        if (Math.abs(dx) > 70) f.x += Math.sign(dx) * 1.2;
        if (Math.abs(dy) > 12) f.y += Math.sign(dy) * 0.9;
        if (Math.abs(dx) < 95 && Math.abs(dy) < 40 && Math.random() < 0.06) { f.facing = Math.sign(dx) || 1; triggerAttack(f); }
      }
    });
  }

  // regular attacks can hit the core
  const baseAttack = triggerAttack;
  // eslint-disable-next-line no-func-assign
  triggerAttack = function (attacker, forceKick = false) {
    const cdBefore = attacker ? attacker.attackCooldown : 0;
    const res = baseAttack(attacker, forceKick);
    if (active() && core && attacker && attacker.isSquad !== false && (battleOn() || attacker.isSquad) && !attacker.ultReady && attacker.attackCooldown > (cdBefore || 0)) {
      const dx = core.x - attacker.x, dy = core.y - attacker.y;
      const ranged = !forceKick && ['laserBlaster', 'balloonGun'].includes(attacker.armId);
      const reach = ranged ? 460 : (attacker.armId === 'flamethrower' && !forceKick ? 170 : 115);
      if (Math.sign(dx) === (attacker.facing || 1) && Math.abs(dx) < reach && Math.abs(dy) < (ranged ? 40 : 50)) hitCore(attacker, 1);
    }
    return res;
  };

  // ---------------- firing ----------------
  function canFire(f) {
    return f.ultReady && alive(f) && !U && !(battleOn() && st().over) && !(f.stunned > 0) && !(f.knockdownTimer > 0) && !f.carrying && !f.ridingTarget && !f.headRider && !f.carryingItem;
  }

  function fire(f) {
    const k = kindFor(f);
    const foes = foesOf(f).filter(alive);
    f.ultReady = false;
    f.usingSpecial = null; f.sawT = 0;
    U = { user: f, k, foes, t: 0, phase: 'cut', hits: new Map(), seed: Math.random() * 1000 };
    snd('overdrive');
  }

  // SPECIAL fires the Ultimate when you have one (instead of your normal special)
  const baseTrigger = window.Game.Specials.trigger;
  window.Game.Specials.trigger = function (f) {
    if (active() && U) return false;   // nothing else fires during an Ultimate
    if (active() && f && f.ultReady) { if (canFire(f)) fire(f); return; }
    return baseTrigger.apply(this, arguments);
  };

  // ---------------- damage helpers ----------------
  function hit(target, raw, color) {
    if (!target || target.out || target.respawnT > 0 || target.hp <= 0) return;
    const u = U.user;
    const s = target.stunned, kd = target.knockdownTimer;
    damageFighter(target, raw, 0, color || '#ffd740', u);
    target.kbVx = 0; target.vz = 0; target.z = target.z || 0;   // frozen: launches only happen at the finish
    target.stunned = s; target.knockdownTimer = kd; target.hitFlash = 0;
  }
  function finish(dirMode, ox) {
    const u = U.user;
    U.foes.forEach(t => {
      if (t.out || t.respawnT > 0) return;
      if (!battleOn()) {   // campaign: a real finisher - a third of a boss's health, flattens everyone else
        damageFighter(t, t.isBoss ? Math.max(40, Math.round(t.maxHp * 0.33)) : 90, 0, '#ffffff', u);
        if (!t.isDrone) { const dir = Math.sign(t.x - (ox ?? u.x)) || 1; t.kbVx = dir * (t.isBoss ? 3 : 8); t.vz = t.isBoss ? 5 : 9; t.z = Math.max(t.z || 0, 2); t.knockdownTimer = 50; t.stunned = 0; }
        return;
      }
      damageFighter(t, 26, 0, '#ffffff', u);
      const pct = t.pct || 0;
      const weight = { colossus: 0.78, bunker: 0.9, orb: 1.22, synth: 1 }[t.torsoId] || 1;
      const dir = Math.sign(t.x - (ox ?? u.x)) || (t.x < W() / 2 ? -1 : 1);
      if (dirMode === 'up') { t.kbVx = dir * (2 + pct * 0.03) * weight; t.vz = (10 + pct * 0.11) * weight; }
      else { t.kbVx = dir * (7 + pct * 0.12) * weight; t.vz = (6 + pct * 0.06) * weight; }
      t.z = Math.max(t.z || 0, 2); t.knockdownTimer = 50; t.stunned = 0;
      t.lastHitBy = u; t.lastHitT = st().frame;
    });
    shakeTimer = Math.max(shakeTimer, 26);
    snd('boom');
  }
  const throttled = (t, key, every) => { const m = U.hits; const last = m.get(t.label + key) ?? -99; if (U.t - last < every) return false; m.set(t.label + key, U.t); return true; };

  // ---------------- per-frame ----------------
  let campWave = -1;
  function update() {
    stepFrame++;
    if (campaign()) return updateCampaign();
    if (!battleOn()) { core = null; U = null; return; }
    if (st().frame <= 1) { core = null; U = null; coreTimer = 1500; squad.forEach(f => { f.ultReady = false; }); }
    if (U) return stepU();
    updateCore();
    // lose it when KO'd; CPUs fire theirs after a short beat if anyone is around
    squad.forEach(f => {
      if (f.ultReady && (f.out || f.respawnT > 0 || f.hp <= 0)) { f.ultReady = false; addPopup(W() / 2, 200, `${f.label} LOST THEIR ULTIMATE!`, '#ff4fd8'); }
      if (f.ultReady && f.isCpu) { if (f.ultDelay > 0) f.ultDelay--; else if (canFire(f) && foesOf(f).some(alive)) fire(f); }
    });
  }

  function updateCampaign() {
    if (typeof wave === 'number' && wave !== campWave) { campWave = wave; core = null; U = null; squad.forEach(f => { f.ultReady = false; }); }
    if (U) return stepU();
    // final hits: at a quarter health the boss's own core bursts out of it (once per boss)
    const boss = mainBoss();
    if (boss && !boss._coreOut && !core && boss.hp <= boss.maxHp * 0.25) { boss._coreOut = true; spawnCore(boss); }
    updateCore();
    squad.forEach(f => {
      if (f.ultReady && (f.hp <= 0 || f.downed)) { f.ultReady = false; addPopup(f.x, f.y - 120, `${f.label} LOST THE ULTIMATE!`, '#ff4fd8'); }
      if (f.ultReady && f.isCpu) { if (f.ultDelay > 0) f.ultDelay--; else if (canFire(f) && foesOf(f).some(alive)) fire(f); }
    });
  }

  function stepU() {
    U.t++;
    if (U.phase === 'cut') {
      if (U.t === 44) snd('slam');
      if (U.t >= CUT) { U.phase = 'atk'; U.t = 0; U.foes = U.foes.filter(f => !f.out); }
      return;
    }
    if (U.phase === 'atk') { attackLogic(U.k.id, U.t); if (U.t >= U.k.len) { U.phase = 'after'; U.t = 0; } return; }
    if (U.phase === 'after' && U.t >= AFTER) U = null;
  }

  // positions on screen (battle camera never scrolls)
  const scr = f => ({ x: f.x - cameraX, y: f.y - (f.z || 0) });
  const centroid = () => { const L = U.foes.length || 1; return { x: U.foes.reduce((a, f) => a + f.x, 0) / L - cameraX, y: U.foes.reduce((a, f) => a + f.y, 0) / L }; };

  // damage timing for each attack (mirrors the drawing below)
  function attackLogic(id, a) {
    const u = U.user, K = U.k;
    if (a === K.impact) {
      const c = centroid();
      finish(['laser', 'crystal', 'head'].includes(id) ? 'up' : 'side', id === 'saw' ? u.x : c.x);
      return;
    }
    if (id === 'saw') {
      const bx = sawX(a);
      if (a >= 20 && a < 100) U.foes.forEach(f => { if (Math.abs(bx - (f.x - cameraX)) < 70 && throttled(f, 's', 6)) { hit(f, 4, '#ff3b8b'); snd('saw'); } });
    } else if (id === 'laser') {
      if (a === 6) snd('laser');
      if ([24, 34, 44].includes(a)) snd('missileWarn');
      if (a >= 80 && a < 116 && a % 6 === 0) { U.foes.forEach(f => hit(f, 3, '#7ff6ff')); snd('laser'); }
    } else if (id === 'star') {
      if (a === 16) snd('star');
      if (a === 96 || a === 99) U.foes.forEach(f => hit(f, 9, '#ffd740'));
    } else if (id === 'balloon') {
      if (a === 8) snd('balloon');
      if (a === 80) { snd('boom'); }
      BOMBS(U).forEach(b => { if (a === b.land) { snd('hit'); U.foes.forEach(f => { if (Math.abs((f.x - cameraX) - b.x) < 80 && Math.abs(f.y - b.y) < 70) hit(f, 4, b.c); }); } });
    } else if (id === 'crystal') {
      if ([16, 30, 44].includes(a)) { snd('sweep'); U.foes.forEach(f => hit(f, 7, '#b9f6ff')); }
    } else if (id === 'flame') {
      if (a === 6) snd('jet');
      if (a === 80) snd('throwWhoosh');
      if (a === 92 || a === 96) U.foes.forEach(f => hit(f, 8, '#ff6d00'));
    } else if (id === 'head') {
      if (a === 18) snd('jump');
      HOPS(U).forEach((h, i) => { if (a === h.t) { snd('slam'); hit(h.f, 10, '#ff4fd8'); } });
    }
  }

  const sawX = a => {
    const u = scr(U.user); const dir = U.sawDir ?? (U.sawDir = (centroid().x >= u.x ? 1 : -1));
    if (a < 20) return u.x;
    const far = dir > 0 ? W() + 120 : -120;
    return u.x + (far - u.x) * ease((a - 20) / 70);
  };
  function BOMBS(u) {
    if (u.bombs) return u.bombs;
    const list = []; let n = 0;
    u.foes.forEach((f, i) => { for (let q = 0; q < 6; q++) { const x = f.x - cameraX + (rnd(u.seed + n) - 0.5) * 120, land = 96 + n * 3; list.push({ x, y: f.y, land, c: ['#ff8cc6', '#7ff6ff', '#ffe27a', '#c9a8ff', '#9cff9c'][n % 5] }); n++; } });
    if (!list.length) for (let q = 0; q < 10; q++) list.push({ x: 150 + rnd(u.seed + q) * (W() - 300), y: 380, land: 96 + q * 4, c: '#ff8cc6' });
    return (u.bombs = list);
  }
  function HOPS(u) {
    if (u.hops) return u.hops;
    const order = u.foes.slice().sort((a, b) => a.x - b.x);
    const span = Math.max(1, order.length);
    return (u.hops = order.map((f, i) => ({ f, t: 72 + Math.round(i * (42 / span)) })));
  }

  // ======================= DRAWING =======================
  function star4(x, y, r, c) { ctx.fillStyle = c; ctx.beginPath(); for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4, rr = k % 2 ? r * 0.22 : r; ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); } ctx.fill(); }
  function star5(x, y, r, c, rot) { ctx.fillStyle = c; ctx.beginPath(); for (let k = 0; k < 10; k++) { const a = -Math.PI / 2 + rot + k * Math.PI / 5, rr = k % 2 ? r * 0.48 : r; ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); } ctx.closePath(); ctx.fill(); }
  function heart(x, y, s, c) { ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(x, y + s * 0.3); ctx.bezierCurveTo(x, y, x - s * 0.5, y, x - s * 0.5, y + s * 0.3); ctx.bezierCurveTo(x - s * 0.5, y + s * 0.6, x, y + s * 0.8, x, y + s); ctx.bezierCurveTo(x, y + s * 0.8, x + s * 0.5, y + s * 0.6, x + s * 0.5, y + s * 0.3); ctx.bezierCurveTo(x + s * 0.5, y, x, y, x, y + s * 0.3); ctx.fill(); }

  // LED face on a robot's visor screen (drawn in a 48x30 box centred on 0,-31)
  function face(mood, col) {
    ctx.fillStyle = '#0c1015'; ctx.fillRect(-24, -46, 48, 30);
    ctx.fillStyle = col; ctx.strokeStyle = col; ctx.lineWidth = 3; ctx.lineCap = 'round';
    const slant = o => { ctx.beginPath(); ctx.moveTo(-18, -38 + o); ctx.lineTo(-5, -34 + o); ctx.lineTo(-5, -28); ctx.lineTo(-18, -28); ctx.fill(); ctx.beginPath(); ctx.moveTo(18, -38 + o); ctx.lineTo(5, -34 + o); ctx.lineTo(5, -28); ctx.lineTo(18, -28); ctx.fill(); };
    if (mood === 'calm') { ctx.fillRect(-17, -40, 11, 12); ctx.fillRect(6, -40, 11, 12); ctx.fillRect(-6, -22, 12, 2); }
    else if (mood === 'fierce') { slant(0); ctx.beginPath(); ctx.moveTo(-20, -44); ctx.lineTo(-4, -38); ctx.moveTo(20, -44); ctx.lineTo(4, -38); ctx.stroke(); ctx.fillRect(-7, -23, 14, 2); }
    else if (mood === 'shout') { slant(-1); ctx.fillStyle = '#ff4d8d'; ctx.beginPath(); ctx.ellipse(0, -22, 8, 5, 0, 0, 7); ctx.fill(); ctx.fillStyle = '#fff'; ctx.fillRect(-5, -26, 10, 2); }
    else if (mood === 'grin') { slant(0); ctx.beginPath(); ctx.moveTo(-9, -24); ctx.lineTo(9, -24); ctx.lineTo(6, -20); ctx.lineTo(-6, -20); ctx.closePath(); ctx.fill(); }
    else if (mood === 'cool') { ctx.fillRect(-18, -33, 13, 3); ctx.fillRect(5, -33, 13, 3); ctx.beginPath(); ctx.moveTo(-6, -22); ctx.lineTo(6, -24); ctx.stroke(); }
    else if (mood === 'wink') { ctx.beginPath(); ctx.moveTo(-18, -31); ctx.lineTo(-11, -38); ctx.lineTo(-4, -31); ctx.stroke(); ctx.fillRect(6, -40, 11, 12); ctx.fillStyle = '#fff'; ctx.fillRect(7, -39, 4, 4); ctx.beginPath(); ctx.strokeStyle = col; ctx.arc(0, -26, 6, 0.2, Math.PI - 0.2); ctx.stroke(); ctx.fillStyle = 'rgba(255,110,170,0.7)'; ctx.fillRect(-22, -24, 8, 3); ctx.fillRect(14, -24, 8, 3); }
    else if (mood === 'happy') { ctx.beginPath(); ctx.moveTo(-18, -31); ctx.lineTo(-11, -38); ctx.lineTo(-4, -31); ctx.moveTo(4, -31); ctx.lineTo(11, -38); ctx.lineTo(18, -31); ctx.stroke(); ctx.beginPath(); ctx.arc(0, -25, 6, 0.2, Math.PI - 0.2); ctx.stroke(); }
    else if (mood === 'shock') { ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(-11, -34, 6, 0, 7); ctx.moveTo(17, -34); ctx.arc(11, -34, 6, 0, 7); ctx.stroke(); ctx.fillRect(-12, -35, 2, 2); ctx.fillRect(10, -35, 2, 2); ctx.beginPath(); ctx.ellipse(0, -22, 4, 3, 0, 0, 7); ctx.stroke(); }
    else if (mood === 'up') { ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(-11, -36, 6, 0, 7); ctx.moveTo(17, -36); ctx.arc(11, -36, 6, 0, 7); ctx.stroke(); ctx.fillRect(-12, -41, 3, 3); ctx.fillRect(10, -41, 3, 3); ctx.beginPath(); ctx.ellipse(0, -22, 5, 4, 0, 0, 7); ctx.stroke(); }
    else if (mood === 'blank') { ctx.fillRect(-14, -36, 6, 6); ctx.fillRect(8, -36, 6, 6); ctx.fillRect(-4, -22, 8, 2); }
    else if (mood === 'dizzy') { ctx.beginPath(); ctx.moveTo(-16, -39); ctx.lineTo(-6, -29); ctx.moveTo(-6, -39); ctx.lineTo(-16, -29); ctx.moveTo(6, -39); ctx.lineTo(16, -29); ctx.moveTo(16, -39); ctx.lineTo(6, -29); ctx.stroke(); ctx.beginPath(); ctx.moveTo(-7, -22); for (let k = 0; k < 5; k++) ctx.lineTo(-7 + k * 3.5, -22 + (k % 2 ? -2 : 2)); ctx.stroke(); }
  }

  // stick an expressive LED face plate onto a real robot's head (world robots, scale 1)
  function facePlate(f, mood, time, scale = 1, px, py, facing) {
    if (!f) return;
    const x = px ?? (f.x - cameraX), y = py ?? (f.y - (f.z || 0));
    const fc = facing ?? (f.facing || 1);
    if ((f.knockdownTimer || 0) > 0 && scale === 1 && U && U.phase === 'after') return;
    const bob = Math.sin(time * 0.006) * 2.5;
    const crouch = f.legId === 'ripped' ? 28 : 0;
    ctx.save();
    ctx.translate(x, y + crouch * scale);
    ctx.scale(fc * scale, scale);
    ctx.translate(2.5, -34 + bob - 48);
    ctx.scale(0.42, 0.42);
    ctx.translate(0, 31);
    face(mood, f.neonColor || '#7ff6ff');
    ctx.restore();
  }

  function sfx(x, y, txt, sc, col, rot) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(rot || -0.1); ctx.scale(sc, sc);
    const w = Math.max(40, txt.length * 6.5);
    ctx.beginPath(); for (let k = 0; k < 24; k++) { const a = k / 24 * Math.PI * 2, r = k % 2 ? 1 : 1.35; ctx.lineTo(Math.cos(a) * w * r, Math.sin(a) * 19 * r); } ctx.closePath();
    ctx.fillStyle = col; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = '#14141c'; ctx.stroke();
    ctx.font = 'italic 900 16px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineWidth = 4; ctx.strokeText(txt, 0, 1); ctx.fillStyle = '#fff'; ctx.fillText(txt, 0, 1);
    ctx.restore();
  }

  function shoutBubble(cx, cy, sc, K, t) {
    const w = 380, h = 190;
    ctx.save(); ctx.translate(cx, cy); ctx.scale(sc, sc); ctx.rotate(-0.05);
    ctx.beginPath(); for (let k = 0; k < 44; k++) { const a = k / 44 * Math.PI * 2, r = k % 2 ? 1 : 1.18 + ((k * 7) % 5) * 0.03; ctx.lineTo(Math.cos(a) * w / 2 * r, Math.sin(a) * h / 2 * r); } ctx.closePath();
    ctx.fillStyle = '#fff'; ctx.fill(); ctx.lineWidth = 7; ctx.strokeStyle = '#14141c'; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-w * 0.36, h * 0.3); ctx.lineTo(-w * 0.62, h * 0.62); ctx.lineTo(-w * 0.2, h * 0.4); ctx.fill(); ctx.stroke();
    ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic'; ctx.lineWidth = 9; ctx.strokeStyle = '#14141c';
    if (t > 50) { ctx.font = 'italic 900 44px sans-serif'; ctx.strokeText(K.l1, 0, -8); ctx.fillStyle = K.c1; ctx.fillText(K.l1, 0, -8); }
    if (t > 60) { const fs = K.l2.length > 10 ? 40 : 50; ctx.font = `italic 900 ${fs}px sans-serif`; ctx.strokeText(K.l2, 0, 46); ctx.fillStyle = K.c2; ctx.fillText(K.l2, 0, 46); }
    ctx.restore();
  }

  // ---------- the cut-in: your actual robot, big, with an LED face ----------
  function drawCutIn(time) {
    const t = U.t, K = U.k, f = U.user, w = W(), h = H();
    const g = ctx.createLinearGradient(0, 0, w, h); g.addColorStop(0, K.g1); g.addColorStop(1, K.g2);
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    const cx = w * 0.28, cy = h * 0.58;
    for (let i = 1; i < 48; i += 2) { const a = i / 48 * Math.PI * 2 + t * 0.004; ctx.fillStyle = `rgba(255,255,255,${t < 40 ? 0.1 : 0.04})`; ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(a) * 1200, cy + Math.sin(a) * 1200); ctx.lineTo(cx + Math.cos(a + 0.06) * 1200, cy + Math.sin(a + 0.06) * 1200); ctx.fill(); }
    for (let i = 0; i < 3; i++) { ctx.save(); ctx.translate(160 + i * 320, -20); ctx.rotate(Math.sin(t * 0.03 + i * 2) * 0.3); ctx.fillStyle = 'rgba(255,245,255,0.08)'; ctx.beginPath(); ctx.moveTo(-10, 0); ctx.lineTo(10, 0); ctx.lineTo(140, h + 40); ctx.lineTo(-140, h + 40); ctx.fill(); ctx.restore(); }
    for (let i = 0; i < 60; i++) star4((i * 173 + t * 1.2) % w, (i * 97 + t * (1 + i % 3 * 0.6)) % h, 3 + ((Math.sin(t * 0.2 + i) + 1) / 2) * 5, i % 2 ? '#fff6c9' : '#ffffff');

    let mood = 'calm'; if (t > 22) mood = 'fierce'; if (t > 44 && t < 96) mood = 'shout'; if (t >= 96 && t < 128) mood = 'wink'; if (t >= 128) mood = 'happy';
    const S = 3.0, rx = cx - (1 - ease(t / 16)) * 420 + (mood === 'shout' && t < 72 ? (Math.random() - 0.5) * 6 : 0), ry = h - 58;
    const proxy = Object.assign({}, f, { x: rx, y: ry, z: 0, facing: 1, vx: 0, vy: 0, hitFlash: 0, invulnTimer: 0, knockdownTimer: 0, stunned: 0, downed: false,
      somersaultTimer: 0, dashTimer: 0, attackTimer: 0, crouching: false, carrying: null, headRider: null, ridingTarget: null, usingSpecial: null, sawT: 0, pct: 0, isBoss: false });
    drawCyborg(proxy, time, S, true);
    facePlate(proxy, mood, time, S, rx, ry, 1);
    if (t > 96 && t < 118) star4(rx + 20 * S, ry - (34 + 48 + 6) * S, 50 * Math.sin((t - 96) / 22 * Math.PI), '#ffffff');
    if (t > 100) for (let i = 0; i < 7; i++) { const p = (t - 100) * 4, a = -Math.PI / 2 + (i - 3) * 0.42; heart(rx + Math.cos(a) * (80 + p), h * 0.42 + Math.sin(a) * (40 + p * 0.6), 20 + (i % 2) * 8, ['#ff8cc6', '#ffd1ea', '#c9a8ff'][i % 3]); }
    if (t > 44) shoutBubble(w * 0.67, h * 0.34, pop((t - 44) / 12), K, t);

    const lb = ease(t / 10) * 44; ctx.fillStyle = '#08080c'; ctx.fillRect(0, 0, w, lb); ctx.fillRect(0, h - lb, w, lb);
    ctx.font = '700 20px monospace'; ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic'; ctx.fillStyle = '#fff6c9';
    if (t > 8) ctx.fillText(`${f.label}  \u2605  ULTIMATE`, 24, 30);
    if (t < 5 || (t > 44 && t < 47)) { ctx.fillStyle = 'rgba(255,255,255,0.8)'; ctx.fillRect(0, 0, w, h); }
    if (t > 136) { ctx.fillStyle = `rgba(255,255,255,${(t - 136) / 14})`; ctx.fillRect(0, 0, w, h); }
  }

  // ---------- attack sequences (drawn over the frozen arena) ----------
  function moodFor(id, a) {
    const K = U.k;
    if (a >= K.impact) return 'dizzy';
    if (id === 'crystal') return a < 14 ? 'calm' : 'blank';
    if (id === 'star' || id === 'balloon' || id === 'head') return a < 30 ? 'calm' : 'up';
    if (id === 'saw') return 'shock';
    return a < 20 ? 'calm' : 'shock';
  }

  function drawAttack(time) {
    const a = U.t, K = U.k, id = K.id, u = U.user, us = scr(u), w = W(), h = H();
    // mood tint
    const tint = { saw: 'rgba(255,60,140,', laser: 'rgba(20,80,160,', star: 'rgba(10,5,40,', balloon: 'rgba(255,110,180,', crystal: 'rgba(90,70,255,', flame: 'rgba(255,90,0,', head: 'rgba(60,20,120,' }[id];
    ctx.fillStyle = tint + Math.min(id === 'star' ? 0.7 : 0.25, a / 30) + ')'; ctx.fillRect(0, 0, w, h);
    if (id === 'star' && a > 10) for (let i = 0; i < 80; i++) star4((i * 151 + a * (1 + i % 3)) % w, (i * 67) % (h * 0.7), 2 + ((Math.sin(time * 0.01 + i) + 1) / 2) * 2.5, i % 4 ? '#fff6c9' : '#a8f0ff');

    // faces on everyone involved
    const uMood = a < 40 ? 'shout' : (a < K.impact ? (id === 'crystal' ? 'cool' : (id === 'flame' ? 'grin' : 'fierce')) : 'happy');
    if (!(id === 'head' && a >= 20) && !(id === 'flame' && a >= 80) && !(id === 'crystal' && a >= 12 && a < 56)) facePlate(u, uMood, time);
    U.foes.forEach(f => { if (!f.out && !(f.respawnT > 0)) facePlate(f, moodFor(id, a), time); });

    const C = centroid();
    if (id === 'saw') drawSaw(a, us);
    else if (id === 'laser') drawLaser(a, us, time);
    else if (id === 'star') drawStar(a, us, C);
    else if (id === 'balloon') drawBalloon(a, us, time);
    else if (id === 'crystal') drawCrystal(a, us, C);
    else if (id === 'flame') drawFlame(a, us, C);
    else if (id === 'head') drawHead(a, us, C, time);

    // impact frame: white flash with black silhouettes, then the big word
    if (a >= K.impact && a < K.impact + 4) {
      ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#14141c'; U.foes.forEach(f => { const p = scr(f); ctx.fillRect(p.x - 18, p.y - 100, 36, 100); });
    }
    if (a >= K.impact) sfx(w / 2, 150, IMPACT_WORD[id], pop((a - K.impact) / 8) * 2.6, id === 'crystal' ? '#5b4dff' : (id === 'star' ? '#ffd740' : (id === 'balloon' || id === 'head' ? '#ff4fd8' : '#ff3b30')), 0.05);
    ctx.fillStyle = '#08080c'; ctx.fillRect(0, 0, w, 26); ctx.fillRect(0, h - 20, w, 20);
    if (a < 6) { ctx.fillStyle = `rgba(255,255,255,${1 - a / 6})`; ctx.fillRect(0, 0, w, h); }
  }

  function sawBlade(x, y, r, spin) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(spin);
    ctx.fillStyle = '#cfd8e3'; ctx.beginPath(); for (let k = 0; k < 40; k++) { const a = k / 40 * Math.PI * 2, rr = k % 2 ? r : r * 1.18; ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); } ctx.fill();
    ctx.fillStyle = '#8c98a6'; ctx.beginPath(); ctx.arc(0, 0, r * 0.62, 0, 7); ctx.fill();
    ctx.fillStyle = '#ff3b8b'; ctx.beginPath(); ctx.arc(0, 0, r * 0.2, 0, 7); ctx.fill();
    ctx.strokeStyle = '#7ff6ff'; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(0, 0, r * 0.9, 0, 7); ctx.stroke();
    ctx.restore();
  }
  function drawSaw(a, us) {
    if (a >= 100) return;
    const r = a < 20 ? ease(a / 20) * 80 : 80, y = us.y - 140 + (a < 20 ? 0 : Math.sin(a * 0.3) * 6 + 60);
    const x = sawX(a), dir = U.sawDir || 1;
    ctx.globalAlpha = 0.3; for (let k = 1; k < 5; k++) sawBlade(x - dir * k * 26, y, r, a * 0.5 - k * 0.4); ctx.globalAlpha = 1;
    sawBlade(x, y, r, a * 0.5);
    U.foes.forEach((f, i) => { const p = scr(f); if (Math.abs(x - p.x) < 70 && a % 4 === 0) for (let k = 0; k < 6; k++) star4(p.x + (Math.random() - 0.5) * 60, p.y - 60 + (Math.random() - 0.5) * 60, 6 + Math.random() * 6, k % 2 ? '#fff' : '#ffd740'); });
    hitWords(a, ['ZING!', 'SHRED!', 'SKRRT!', 'GRRZZ!'], ['#ff3b8b', '#8a4dff', '#ff9100', '#19a7ce'], f => Math.abs(sawX(a) - scr(f).x) < 70);
  }
  function drawLaser(a, us, time) {
    const sy = a < 20 ? -60 + ease(a / 20) * 130 : 70;
    ctx.save(); ctx.translate(W() / 2, sy); ctx.fillStyle = '#8c98a6'; ctx.fillRect(-30, -16, 60, 32); ctx.fillStyle = '#19a7ce'; ctx.fillRect(-96, -10, 56, 20); ctx.fillRect(40, -10, 56, 20); ctx.fillStyle = '#ff3b8b'; ctx.beginPath(); ctx.arc(0, 20, 10, 0, 7); ctx.fill(); ctx.restore();
    if (a > 4 && a < 22) { ctx.fillStyle = '#7ff6ff'; ctx.fillRect(us.x + 6, 0, 8, us.y - 60); ctx.fillStyle = '#fff'; ctx.fillRect(us.x + 8, 0, 4, us.y - 60); }
    if (a >= 6 && a < 26) sfx(us.x + 70, us.y - 170, 'PEW!', pop((a - 6) / 8), '#19a7ce', -0.2);
    U.foes.forEach((f, i) => {
      const p = scr(f), lock = 24 + Math.min(i, 4) * 10;
      if (a >= lock && a < 80) { const k = ease((a - lock) / 10), r = 80 - k * 34; ctx.save(); ctx.translate(p.x, p.y - 55); ctx.rotate(a * 0.08); ctx.strokeStyle = '#ff3b30'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, 0, r, 0, 7); ctx.stroke(); for (let q = 0; q < 4; q++) { ctx.rotate(Math.PI / 2); ctx.beginPath(); ctx.moveTo(r - 12, 0); ctx.lineTo(r + 16, 0); ctx.stroke(); } ctx.restore(); if (a - lock > 8) { ctx.font = '900 16px sans-serif'; ctx.textAlign = 'center'; ctx.fillStyle = '#ff3b30'; ctx.fillText('LOCK!', p.x, p.y - 150); } }
      if (a >= 68 && a < 80 && Math.floor(a / 2) % 2) { ctx.fillStyle = 'rgba(255,59,48,0.6)'; ctx.fillRect(p.x - 2, 0, 4, p.y); }
      if (a >= 80 && a < 116) { const bw = 52 + Math.sin(a * 0.9) * 12; ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = 'rgba(25,167,206,0.8)'; ctx.fillRect(p.x - bw / 2, 0, bw, p.y + 10); ctx.fillStyle = '#fff'; ctx.fillRect(p.x - bw / 5, 0, bw / 2.5, p.y + 10); ctx.globalCompositeOperation = 'source-over'; ctx.fillStyle = 'rgba(127,246,255,0.5)'; ctx.beginPath(); ctx.ellipse(p.x, p.y + 6, bw * 1.3, 14, 0, 0, 7); ctx.fill(); if (a % 3 === 0) for (let k = 0; k < 5; k++) star4(p.x + (Math.random() - 0.5) * 80, p.y - 40 + (Math.random() - 0.5) * 100, 6 + Math.random() * 6, k % 2 ? '#fff' : '#7ff6ff'); }
    });
    hitWords(a, ['BZZZT!', 'ZAP!', 'VWOOM!', 'FZZT!'], ['#19a7ce', '#8a4dff', '#ff9100', '#ff3b8b'], (f, i) => a >= 84 + i * 8);
  }
  function drawStar(a, us, C) {
    if (a < 40) star5(us.x + 40, us.y - 120, 16 + Math.sin(a * 0.4) * 4, '#ffd740', a * 0.1);
    if (a >= 16 && a < 40) sfx(us.x + 90, us.y - 190, 'TWINKLE~', pop((a - 16) / 8), '#8a4dff', -0.15);
    const fall = Math.max(0, Math.min(1, (a - 40) / 60)), sx0 = us.x < C.x ? -100 : W() + 100;
    const sx = sx0 + fall * (C.x - sx0), sy = -150 + fall * fall * (C.y - 60 + 150), sr = 110;
    if (a >= 40 && a < 102) {
      for (let k = 1; k < 8; k++) { const kf = Math.max(0, fall - k * 0.035); ctx.globalAlpha = 0.5 - k * 0.06; ctx.fillStyle = ['#ff3b8b', '#ff9100', '#ffd740', '#3ddc84', '#19a7ce', '#8a4dff', '#ff8cc6'][k - 1]; ctx.beginPath(); ctx.arc(sx0 + kf * (C.x - sx0), -150 + kf * kf * (C.y - 60 + 150), sr * (1 - k * 0.07), 0, 7); ctx.fill(); }
      ctx.globalAlpha = 1; star5(sx, sy, sr * 1.15, '#fff3b0', a * 0.04); star5(sx, sy, sr, '#ffd740', a * 0.04);
      ctx.save(); ctx.translate(sx, sy); ctx.rotate(a * 0.04); ctx.strokeStyle = '#14141c'; ctx.lineWidth = 6; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(-30, -4); ctx.lineTo(-18, -18); ctx.lineTo(-6, -4); ctx.moveTo(6, -4); ctx.lineTo(18, -18); ctx.lineTo(30, -4); ctx.stroke(); ctx.beginPath(); ctx.arc(0, 8, 16, 0.1, Math.PI - 0.1); ctx.stroke();
      ctx.fillStyle = 'rgba(255,110,170,0.8)'; ctx.fillRect(-44, 8, 15, 6); ctx.fillRect(29, 8, 15, 6); ctx.restore();
    }
    if (a >= 102) { const k = a - 102; ctx.lineWidth = 10; ['#ff3b8b', '#ffd740', '#19a7ce'].forEach((c, q) => { ctx.strokeStyle = c; ctx.globalAlpha = Math.max(0, 1 - k / 20); ctx.beginPath(); ctx.ellipse(C.x, C.y, k * 18 + q * 22, (k * 18 + q * 22) * 0.3, 0, 0, 7); ctx.stroke(); }); ctx.globalAlpha = 1; }
  }
  function balloonFace(x, y, r, strain, a) {
    ctx.save(); ctx.translate(x, y); ctx.scale(1 + (strain ? Math.sin(a * 1.4) * 0.06 : 0), 1 - (strain ? Math.sin(a * 1.4) * 0.06 : 0));
    const g = ctx.createRadialGradient(-r * 0.35, -r * 0.4, r * 0.1, 0, 0, r); g.addColorStop(0, '#ffd1ea'); g.addColorStop(1, '#ff4d9d');
    ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(0, 0, r, r * 1.08, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#ff4d9d'; ctx.beginPath(); ctx.moveTo(-8, r * 1.05); ctx.lineTo(8, r * 1.05); ctx.lineTo(0, r * 1.2); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.6)'; ctx.beginPath(); ctx.ellipse(-r * 0.4, -r * 0.45, r * 0.15, r * 0.24, -0.5, 0, 7); ctx.fill();
    ctx.strokeStyle = '#5a1035'; ctx.lineWidth = Math.max(2, r * 0.06); ctx.lineCap = 'round'; const e = r * 0.28;
    if (strain) { ctx.beginPath(); ctx.moveTo(-e - 10, -10); ctx.lineTo(-e + 6, 0); ctx.lineTo(-e - 10, 10); ctx.moveTo(e + 10, -10); ctx.lineTo(e - 6, 0); ctx.lineTo(e + 10, 10); ctx.stroke(); ctx.beginPath(); ctx.moveTo(-14, r * 0.3); for (let k = 0; k < 5; k++) ctx.lineTo(-14 + k * 7, r * 0.3 + (k % 2 ? -5 : 5)); ctx.stroke(); }
    else { ctx.beginPath(); ctx.arc(-e, 0, r * 0.12, Math.PI, 0); ctx.moveTo(e + r * 0.12, 0); ctx.arc(e, 0, r * 0.12, Math.PI, 0); ctx.stroke(); ctx.beginPath(); ctx.arc(0, r * 0.22, r * 0.14, 0.2, Math.PI - 0.2); ctx.stroke(); }
    ctx.fillStyle = 'rgba(255,90,150,0.7)'; ctx.fillRect(-e - r * 0.22, r * 0.14, r * 0.18, r * 0.07); ctx.fillRect(e + r * 0.04, r * 0.14, r * 0.18, r * 0.07);
    ctx.restore();
  }
  function drawBalloon(a, us, time) {
    const inflate = a < 70 ? ease(a / 70) : 1, bx = us.x + 60, by = us.y - 230 - inflate * 10, r = 16 + inflate * 100;
    if (a < 80) { ctx.strokeStyle = '#ddd'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(us.x + 20, us.y - 60); ctx.quadraticCurveTo(us.x + 50, us.y - 100, bx, by + r * 1.18); ctx.stroke(); balloonFace(bx, by, r, a > 62, a); }
    if (a >= 8 && a < 34) sfx(us.x + 160, us.y - 300, 'FWOOSH~', pop((a - 8) / 8), '#ff6fb5', -0.15);
    if (a >= 80 && a < 96) { const k = (a - 80) / 16; sfx(bx, by, 'POP!!', pop(k * 1.6) * 2.2, '#ff3b8b', 0.08); for (let q = 0; q < 28; q++) { const ang = q / 28 * Math.PI * 2, d = k * 220; ctx.fillStyle = ['#ff8cc6', '#7ff6ff', '#ffe27a', '#c9a8ff'][q % 4]; ctx.fillRect(bx + Math.cos(ang) * d, by + Math.sin(ang) * d, 10, 6); } }
    if (a >= 80 && a < 83) { ctx.fillStyle = 'rgba(255,255,255,0.85)'; ctx.fillRect(0, 0, W(), H()); }
    BOMBS(U).forEach(b => {
      const L = a - (b.land - 22); if (L < 0) return;
      if (a < b.land) { const fy = -30 + (b.y - 30) * Math.pow(L / 22, 2); ctx.fillStyle = b.c; ctx.beginPath(); ctx.ellipse(b.x, fy, 14, 16, 0, 0, 7); ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,0.6)'; ctx.fillRect(b.x - 6, fy - 10, 4, 6); ctx.fillStyle = '#14141c'; ctx.fillRect(b.x - 6, fy - 2, 3, 3); ctx.fillRect(b.x + 3, fy - 2, 3, 3); }
      else if (a < b.land + 10) { const age = a - b.land; ctx.fillStyle = `rgba(255,230,120,${1 - age / 10})`; ctx.beginPath(); ctx.arc(b.x, b.y - 20, 14 + age * 6, 0, 7); ctx.fill(); if (age < 2) for (let q = 0; q < 4; q++) star4(b.x + (Math.random() - 0.5) * 40, b.y - 40 + (Math.random() - 0.5) * 40, 7, '#fff'); }
    });
    hitWords(a, ['BOP!', 'BOING!', 'PAF!', 'POMF!'], ['#ff8cc6', '#7ff6ff', '#ffe27a', '#c9a8ff'], (f, i) => a >= 100 + i * 12);
  }
  function drawCrystal(a, us, C) {
    const sl = [[16, -0.42], [30, 0.38], [44, -0.12]];
    if (a >= 10 && a < 28) sfx(us.x, us.y - 170, 'ZIP!', pop((a - 10) / 6), '#5b4dff', -0.2);
    sl.forEach(([s, ang], k) => { const L = a - s; if (L >= 0 && L < 18) { const len = ease(L / 5) * 1400, al = 1 - Math.max(0, (L - 5) / 13); ctx.save(); ctx.translate(W() / 2, C.y - 70 + (k - 1) * 40); ctx.rotate(ang); ctx.globalAlpha = al; ctx.fillStyle = '#b9f6ff'; ctx.fillRect(-700, -8, len, 16); ctx.fillStyle = '#fff'; ctx.fillRect(-700, -3, len, 6); ctx.restore(); ctx.globalAlpha = 1; } if (L >= 2 && L < 16) sfx(W() * (0.3 + k * 0.2), 120 + k * 30, 'SHING!', pop((L - 2) / 6) * 1.2, ['#5b4dff', '#8a4dff', '#19a7ce'][k], -0.2 + k * 0.2); });
    if (a >= 12 && a < 56) { ctx.fillStyle = 'rgba(10,8,40,0.5)'; ctx.beginPath(); ctx.ellipse(us.x, us.y - 50, 34, 64, 0, 0, 7); ctx.fill(); }
    if (a >= 86 && a < 100) sfx(us.x, us.y - 170, '...CLICK', pop((a - 86) / 6), '#14141c', 0);
    U.foes.forEach((f, i) => {
      const p = scr(f);
      if (a >= 60 && a < 100) { const g = ease((a - 60) / 26); ctx.save(); ctx.translate(p.x, p.y - 30); for (let q = 0; q < 7; q++) { const ang = -Math.PI / 2 + (q - 3) * 0.42, len = (34 + rnd(q + i * 7) * 46) * g; ctx.save(); ctx.rotate(ang + Math.PI / 2); ctx.fillStyle = q % 2 ? 'rgba(185,246,255,0.85)' : 'rgba(201,168,255,0.85)'; ctx.beginPath(); ctx.moveTo(-12, 0); ctx.lineTo(0, -len - 20); ctx.lineTo(12, 0); ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,0.7)'; ctx.fillRect(-2, -len, 4, len * 0.7); ctx.restore(); } ctx.restore(); }
      if (a >= 62 && a < 98) { ctx.save(); ctx.translate(p.x + 34, p.y - 150); ctx.fillStyle = '#fff'; ctx.strokeStyle = '#14141c'; ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(0, 0, 34, 20, 0, 0, 7); ctx.fill(); ctx.stroke(); ctx.fillStyle = '#14141c'; for (let k = 0; k < Math.min(3, Math.floor((a - 62) / 8) + 1); k++) { ctx.beginPath(); ctx.arc(-14 + k * 14, 0, 4, 0, 7); ctx.fill(); } ctx.restore(); }
      if (a >= 100) { const k = a - 100; for (let q = 0; q < 12; q++) { const ang = rnd(q + i * 11) * Math.PI * 2, d = k * (5 + rnd(q * 3 + i) * 6); ctx.save(); ctx.translate(p.x + Math.cos(ang) * d, p.y - 40 + Math.sin(ang) * d); ctx.rotate(k * 0.2 + q); ctx.fillStyle = q % 2 ? '#b9f6ff' : '#c9a8ff'; ctx.beginPath(); ctx.moveTo(0, -10); ctx.lineTo(5, 0); ctx.lineTo(0, 10); ctx.lineTo(-5, 0); ctx.fill(); ctx.restore(); } }
    });
  }
  function fireball(x, y, r, a) { for (let k = 0; k < 5; k++) { const rr = r * (1 - k * 0.16) + Math.sin(a * 0.6 + k) * 5; ctx.fillStyle = ['#ff3b30', '#ff6d00', '#ff9100', '#ffd740', '#fff3b0'][k]; ctx.beginPath(); for (let q = 0; q < 16; q++) { const ang = q / 16 * Math.PI * 2, wob = 1 + (q % 2 ? 0.12 : 0) + Math.sin(a * 0.5 + q * 1.7) * 0.06; ctx.lineTo(x + Math.cos(ang) * rr * wob, y + Math.sin(ang) * rr * wob); } ctx.fill(); } }
  function drawFlame(a, us, C) {
    const rise = ease(Math.min(1, a / 40)), ry = us.y - rise * 120;
    if (a < 80) { for (let k = 0; k < 10; k++) { const ang = k / 10 * Math.PI * 2 + a * 0.2; ctx.fillStyle = k % 2 ? 'rgba(255,145,0,0.6)' : 'rgba(255,215,64,0.6)'; ctx.beginPath(); ctx.ellipse(us.x + Math.cos(ang) * 40, ry - 50 + Math.sin(ang) * 56, 12, 24, ang, 0, 7); ctx.fill(); } }
    if (a >= 6 && a < 30) sfx(us.x + 120, us.y - 220, 'FWOOM!', pop((a - 6) / 8), '#ff6d00', -0.15);
    if (a >= 30 && a < 80) fireball(us.x, ry - 180, ease((a - 30) / 40) * 110, a);
    if (a >= 80 && a < 100) { const k = (a - 80) / 20, fx = us.x + k * (C.x - us.x), fy = ry - 180 + k * (C.y - 40 - ry + 180); for (let q = 1; q < 7; q++) { ctx.globalAlpha = 0.5 - q * 0.07; fireball(fx - (C.x - us.x) * 0.06 * q, fy - 22 * q * k, 90 - q * 8, a); } ctx.globalAlpha = 1; fireball(fx, fy, 100, a); }
    if (a >= 104) { const k = a - 104; ctx.lineWidth = 12; ['#ffd740', '#ff6d00', '#ff3b30'].forEach((c, q) => { ctx.strokeStyle = c; ctx.globalAlpha = Math.max(0, 1 - k / 10); ctx.beginPath(); ctx.ellipse(C.x, C.y, k * 40 + q * 24, (k * 40 + q * 24) * 0.28, 0, 0, 7); ctx.stroke(); }); ctx.globalAlpha = 1; }
    hitWords(a, ['SIZZLE!', 'TOASTY!', 'FWASH!', 'CRISP!'], ['#ff6d00', '#ff3b30', '#ffd740', '#ff9100'], (f, i) => a >= 88);
  }
  function headSprite(x, y, s, rot, flame, col) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.scale(s, s);
    if (flame) for (let k = 0; k < 6; k++) { ctx.fillStyle = ['#fff3b0', '#ffd740', '#ff9100', '#ff3b30'][k % 4]; ctx.globalAlpha = 0.8 - k * 0.1; ctx.beginPath(); ctx.ellipse(0, -31 + flame * (18 + k * 9), 26 - k * 3, 14 + k * 2, 0, 0, 7); ctx.fill(); }
    ctx.globalAlpha = 1; ctx.fillStyle = '#b8c3cf'; ctx.fillRect(-30, -56, 60, 50); ctx.fillStyle = 'rgba(0,0,0,0.2)'; ctx.fillRect(-30, -12, 60, 6);
    face('grin', col); ctx.restore();
  }
  function drawHead(a, us, C, time) {
    const col = U.user.neonColor || '#7ff6ff';
    if (a >= 20 && a < 150) { ctx.fillStyle = '#ffd740'; ctx.fillRect(us.x - 4, us.y - 104, 8, 6); ctx.strokeStyle = '#8c98a6'; ctx.lineWidth = 3; ctx.beginPath(); for (let k = 0; k < 6; k++) ctx.lineTo(us.x + (k % 2 ? -6 : 6), us.y - 76 - k * 5); ctx.stroke(); }
    if (a >= 18 && a < 38) sfx(us.x + 60, us.y - 160, 'BOING!', pop((a - 18) / 6), '#ff4fd8', -0.15);
    if (a >= 20 && a < 46) { const k = (a - 20) / 26; headSprite(us.x, us.y - 100 - k * k * 600, 0.8, 0, 1, col); }
    if (a >= 40 && a < 72 && Math.floor(a / 4) % 2) U.foes.forEach(f => { const p = scr(f); ctx.strokeStyle = '#ff3b30'; ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(p.x, p.y + 6, 40, 11, 0, 0, 7); ctx.stroke(); ctx.font = '900 22px sans-serif'; ctx.textAlign = 'center'; ctx.fillStyle = '#ff3b30'; ctx.fillText('!!', p.x, p.y - 150); });
    if (a >= 48 && a < 72) sfx(W() * 0.6, 90, 'WHEEE~', pop((a - 48) / 8), '#7ff6ff', 0.1);
    const hops = HOPS(U); let hx = null, hy = null;
    if (hops.length && a >= 60 && a < hops[0].t) { const p = scr(hops[0].f), k = (a - 60) / Math.max(1, hops[0].t - 60); hx = p.x; hy = -80 + k * k * (p.y - 20); }
    hops.forEach((hp, q) => { const L = a - hp.t, nextT = q < hops.length - 1 ? hops[q + 1].t : 114; if (L >= 0 && a < nextT) { const from = scr(hp.f), to = q < hops.length - 1 ? scr(hops[q + 1].f) : { x: C.x, y: C.y }; const k = L / Math.max(1, nextT - hp.t); hx = from.x + (to.x - from.x) * k; hy = from.y - 100 - Math.sin(k * Math.PI) * 200; } });
    if (a >= 114 && a < 120) { const k = (a - 114) / 6; hx = C.x; hy = -40 + k * k * (C.y - 60); }
    if (hx !== null && a < 120) headSprite(hx, hy, 0.75, a * 0.5, hy < C.y - 120 ? 0.6 : 0, col);
    const words = ['BONK!', 'CLONK!', 'DONK!', 'BOINK!'];
    hops.forEach((hp, q) => { const p = scr(hp.f); if (a >= hp.t && a < hp.t + 18) sfx(p.x, p.y - 190, words[q % 4], pop((a - hp.t) / 6), ['#ff4fd8', '#7ff6ff', '#ffd740', '#ff9100'][q % 4], -0.15 + q * 0.12); if (a >= hp.t && a < U.k.impact) for (let s2 = 0; s2 < 3; s2++) { const ang = a * 0.15 + s2 * 2.1; star4(p.x + Math.cos(ang) * 30, p.y - 150 + Math.sin(ang) * 8, 7, '#ffd740'); } });
  }
  function hitWords(a, words, cols, when) {
    U.foes.forEach((f, i) => {
      const key = 'w' + i; const p = scr(f);
      if (U[key] === undefined && when(f, i)) U[key] = a;
      if (U[key] !== undefined && a - U[key] < 22) sfx(p.x, p.y - 190, words[i % words.length], pop((a - U[key]) / 8), cols[i % cols.length], -0.15 + (i % 3) * 0.12);
    });
  }

  function drawAfter(time) {
    const t = U.t, K = U.k;
    if (t < 40) sfx(W() / 2, 150, IMPACT_WORD[K.id], 2.6 - ease(t / 40) * 0.8, K.id === 'crystal' ? '#5b4dff' : '#ff3b30', 0.05);
    if (t > 24) { const k = pop((t - 24) / 10); sfx(W() / 2, 90, 'ULTIMATE!', k * 1.6, '#ff4fd8', -0.06); }
    const u = U.user; if (!u.out && !(u.respawnT > 0)) { facePlate(u, 'happy', time); for (let i = 0; i < 5; i++) { const p = t * 2; heart(u.x - cameraX + (i - 2) * 22, u.y - 170 - p - (i % 2) * 14, 14, ['#ff8cc6', '#ffd1ea', '#c9a8ff'][i % 3]); } }
  }

  // ---------- core + "ready" auras drawn in the arena ----------
  function drawCore(time) {
    if (!core) return;
    const x = core.x - cameraX, y = core.y - core.z, t = core.t;
    ctx.fillStyle = 'rgba(0,0,0,0.4)'; ctx.beginPath(); ctx.ellipse(x, core.y, 22, 7, 0, 0, 7); ctx.fill();
    ctx.save(); ctx.translate(x, y);
    const glow = ctx.createRadialGradient(0, 0, 4, 0, 0, 46); glow.addColorStop(0, 'rgba(255,79,216,0.55)'); glow.addColorStop(1, 'rgba(255,79,216,0)');
    ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(0, 0, 46, 0, 7); ctx.fill();
    ctx.strokeStyle = '#7ff6ff'; ctx.lineWidth = 2.5; ctx.save(); ctx.rotate(t * 0.04); ctx.beginPath(); ctx.ellipse(0, 0, 34, 12, 0.4, 0, 7); ctx.stroke(); ctx.restore();
    // armoured shell: six plates around a glowing heart
    for (let k = 0; k < 6; k++) { const a = k / 6 * Math.PI * 2 + t * 0.02; ctx.fillStyle = core.flash > 0 ? '#ffffff' : (k % 2 ? '#6f7a8a' : '#8c98a6'); ctx.beginPath(); ctx.moveTo(Math.cos(a) * 9, Math.sin(a) * 9); ctx.lineTo(Math.cos(a - 0.45) * 22, Math.sin(a - 0.45) * 22); ctx.lineTo(Math.cos(a + 0.45) * 22, Math.sin(a + 0.45) * 22); ctx.closePath(); ctx.fill(); }
    const hue = (t * 3) % 360; ctx.fillStyle = `hsl(${hue},100%,70%)`; ctx.beginPath(); ctx.arc(0, 0, 10 + Math.sin(t * 0.2) * 1.5, 0, 7); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.fillRect(-3, -6, 3, 3);
    // cracks as it takes hits
    ctx.strokeStyle = '#14141c'; ctx.lineWidth = 1.5; for (let k = 0; k < core.maxHp - core.hp; k++) { const a = rnd(k + 3) * 6.28; ctx.beginPath(); ctx.moveTo(Math.cos(a) * 8, Math.sin(a) * 8); ctx.lineTo(Math.cos(a + 0.3) * 16, Math.sin(a + 0.3) * 16); ctx.lineTo(Math.cos(a - 0.1) * 22, Math.sin(a - 0.1) * 22); ctx.stroke(); }
    if (Math.floor(t / 10) % 3 === 0) star4(18, -18, 5, '#fff');
    ctx.restore();
    ctx.font = 'bold 12px monospace'; ctx.textAlign = 'center'; ctx.fillStyle = '#ff4fd8'; ctx.fillText('OVERDRIVE CORE', x, y - 40);
  }
  function drawReady(time) {
    squad.forEach(f => {
      if (!f.ultReady || !alive(f)) return;
      const x = f.x - cameraX, y = f.y - (f.z || 0);
      for (let k = 0; k < 3; k++) { ctx.strokeStyle = `hsla(${(time * 0.3 + k * 120) % 360},100%,70%,0.7)`; ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(x, f.y, 30 + k * 6 + Math.sin(time * 0.01 + k) * 3, 9 + k * 2, 0, 0, 7); ctx.stroke(); }
      for (let k = 0; k < 4; k++) { const p = ((time * 0.06 + k * 25) % 100) / 100; star4(x + Math.sin(k * 2 + time * 0.003) * 26, y - 20 - p * 110, 4 * (1 - p) + 2, k % 2 ? '#ff4fd8' : '#7ff6ff'); }
      ctx.font = 'italic 900 13px sans-serif'; ctx.textAlign = 'center'; ctx.lineWidth = 3; ctx.strokeStyle = '#14141c';
      const label = f.isCpu ? '\u2605 ULTIMATE' : '\u2605 ULTIMATE: SPECIAL!'; ctx.strokeText(label, x, y - 128); ctx.fillStyle = '#ffd740'; ctx.fillText(label, x, y - 128);
    });
  }

  function draw(time) {
    if (!active()) return;
    if (!U) { drawCore(time); drawReady(time); return; }
    ctx.save();
    if (U.phase === 'cut') drawCutIn(time);
    else if (U.phase === 'atk') drawAttack(time);
    else drawAfter(time);
    ctx.restore();
  }

  function reset() { core = null; U = null; coreTimer = 1500; }

  return {
    update, draw, frozen, hideWorldFx, reset,
    // test hooks
    spawnCore, give: f => { f.ultReady = true; f.ultDelay = 30; }, fire, state: () => ({ core, U }), KINDS, smash: f => { if (core) breakCore(f); }
  };
})();

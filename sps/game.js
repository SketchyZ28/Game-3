// =========================================================
// GAME.JS - CORE LOOP, HEAD-MOUNTING, CRAWLERS, PAUSE & HUD
// =========================================================

window.Game.mode = 'hangar'; // 'hangar' | 'arena' | 'practice'
let wave = 1;
let teamScore = 0;
let overdriveCharge = 0;
let freezeTimer = 0;
let shakeTimer = 0;
let scoreSavedThisRun = false;
let isPaused = false;
let pauseSelection = 0;

let cameraX = 0;
let levelWidth = 3840;
let zoneIndex = 0;
let zoneLockX = 960;
let missileTimer = 420;

// ===== STAGES =====
const STAGE_NAMES = ['NEON CITY', 'SCRAPYARD FOUNDRY', 'ORBITAL STATION', 'NEON HIGHWAY', 'ARCADE GRAVEYARD', 'ICE MOON BASE', 'ROBOT FACTORY LINE', 'CORTEX CORE', 'WHITEOUT RIDGE'];
const STAGE_COUNT = STAGE_NAMES.length;
// play order (stage numbers): the Whiteout Ridge comes right before the Cortex Core
const STAGE_ORDER = [0, 1, 2, 3, 4, 5, 6, 8, 7];
function stageForWave(w) { return STAGE_ORDER[(((Math.max(1, w) - 1) % STAGE_ORDER.length) + STAGE_ORDER.length) % STAGE_ORDER.length]; }
window.Game.stageForWave = stageForWave;
window.Game.STAGE_ORDER = STAGE_ORDER;
const ZONES = 4;                 // screens per level (each 960px wide); the last one holds the boss
const LAST_ZONE = ZONES - 1;
window.Game.ZONES = ZONES;
function currentStageIdx() {
  if (window.Game.Flight && window.Game.Flight.active) return 99;
  if (window.Game.mode === 'battle' && window.Game.Battle) return window.Game.Battle.stageIdx();
  if (window.Game.mode === 'practice') return 2;
  return stageForWave(wave);
}
window.Game.STAGE_NAMES = STAGE_NAMES;

// Who can this fighter hurt? Campaign: squad vs enemies. Stadium Battle: everyone not on your team.
function foesOf(f) {
  if (window.Game.mode === 'battle' && window.Game.Battle) return window.Game.Battle.foesOf(f);
  return (f && f.isSquad) ? enemies : squad;
}
window.Game.currentStageIdx = () => currentStageIdx();

let squad = new Array();
let enemies = new Array();
let projectiles = new Array();
let powerups = new Array();
let barrels = new Array();
let pitGaps = new Array();
let floorTraps = new Array();
let droppedLimbs = new Array();
let incomingMissiles = new Array();
const popups = new Array();
const sparks = new Array();

// ---------- pop-up text ----------
// TIDY (default): hits on the same robot add up into one number, controls hints only show a couple of times,
// repeats refresh instead of stacking, messages nudge apart, at most 6 on screen. MINIMAL: only the big moments.
const POP_MAX = 6;
const popSeen = {};
const popClass = t => /^[-+]?\d+%?$/.test(t) ? 'dmg' : (/\[|->|PRESS |MASH|HOLD |KEEP HITTING|GRAB IT/.test(t) ? 'hint' : 'event');
const popBig = t => /K\.?O\b|ELIMINAT|ULTIMATE|BOSS|CLEAR|LEVEL|ZONE|WIN|ROUND|SEVERED|IS BACK|RESPAWN|ALERT|INCOMING|FINAL|ROUTE|LIFT OFF|READY/.test(t);
function popMode() { const S = window.Game.Settings; return (S && S.get && S.get().popText) || 'TIDY'; }
function popTrim() {
  while (popups.length > POP_MAX) {
    let i = popups.findIndex(p => p.cls === 'dmg'); if (i < 0) i = popups.findIndex(p => p.cls === 'hint'); if (i < 0) i = 0;
    popups.splice(i, 1);
  }
}
function addPopup(x, y, text, color = '#ffd740') {
  text = String(text);
  const mode = popMode(), cls = popClass(text);
  if (mode === 'FULL') { popups.push({ x, y, text, color, life: 50, cls }); return; }
  if (cls === 'hint') {
    if (mode === 'MINIMAL') return;
    const key = text.replace(/\d+/g, '#'), seen = popSeen[key] || (popSeen[key] = { n: 0, t: -1e9 }), now = performance.now();
    if (seen.n >= 2 || now - seen.t < 8000) return;            // each controls hint: twice per session, never back-to-back
    seen.n++; seen.t = now;
  }
  if (cls === 'dmg') {
    if (mode === 'MINIMAL') return;
    const n = parseInt(text.replace(/[^\d]/g, ''), 10) || 0;
    const near = popups.find(p => p.cls === 'dmg' && p.life > 14 && Math.abs(p.x - x) < 60 && Math.abs(p.y - y) < 60);
    if (near) { near.sum += n; near.text = (near.neg ? '-' : '') + near.sum + (near.pct ? '%' : ''); near.life = Math.max(near.life, 30); near.pop = 6; return; }
    popups.push({ x, y, text, color, life: 34, cls, sum: n, pct: text.endsWith('%'), neg: text.startsWith('-'), pop: 6 });
    popTrim(); return;
  }
  if (mode === 'MINIMAL' && !popBig(text)) return;
  const same = popups.find(p => p.text === text && p.life > 8);
  if (same) { same.life = 50; return; }
  for (let k = 0; k < 4; k++) {                                 // nudge up so messages don't sit on top of each other
    if (!popups.some(p => p.cls !== 'dmg' && Math.abs(p.x - x) < 140 && Math.abs(p.y - y) < 17)) break;
    y -= 17;
  }
  popups.push({ x, y, text, color, life: 50, cls });
  popTrim();
}
function addSparks(x, y, color = '#ffd740', count = 14) {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const spd = 1.5 + Math.random() * 4.5;
    sparks.push({ x, y, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd - 1.5, color, life: 16 + Math.random() * 14 });
  }
}

window.Game.getMusicIntensity = function () {
  if (window.Game.mode === 'battle' && window.Game.Battle) {
    const st = window.Game.Battle.state;
    if (!st.active || st.countdown > 0 || st.over) return 'calm';
    const alive = squad.filter(f => !f.out);
    const close = (st.cfg.rule === 'time' && st.timer < 30 * 60) || (st.cfg.rule === 'stock' && alive.some(f => f.stocks === 1));
    if (close || squad.some(f => f.usingSpecial)) return 'overdrive';
    if (alive.some(f => (f.pct || 0) > 100)) return 'boss';
    return 'normal';
  }
  if (window.Game.Flight && window.Game.Flight.active) return enemies.some(e => e.isDrone && e.hp > 0) ? 'boss' : 'normal';
  if (squad.some(p => p.warpTimer > 0) || overdriveCharge >= 100) return 'overdrive';
  if (enemies.some(e => e.isBoss && e.hp > 0) || squad.some(p => p.hp > 0 && p.hp < p.maxHp * 0.35)) return 'boss';
  if (enemies.length === 0) return 'calm';
  return 'normal';
};

function createFighter(cfg) {
  const cat = window.Game.Catalog;
  const torso = cat.torsos.find(t => t.id === cfg.torsoId) || cat.torsos.at(0);
  const baseHp = cfg.isBoss ? (340 + wave * 90) : (cfg.isSquad ? 160 : 75 + wave * 15);
  const PS = window.Game.Settings ? window.Game.Settings.get() : null;
  const maxHp = Math.round((baseHp + torso.hpBonus) * (cfg.isSquad && PS && window.Game.mode !== 'battle' ? (PS.playerHp || 1) : 1));

  return {
    isSquad: !!cfg.isSquad, isCpu: !!cfg.isCpu, isBoss: !!cfg.isBoss, isDummy: !!cfg.isDummy,
    bossName: cfg.bossName || '', slot: cfg.slot ?? -1, label: cfg.label || 'BOT', points: 0,
    x: cfg.x ?? 200, y: cfg.y ?? 340, z: 0, vx: 0, vy: 0, vz: 0,
    facing: cfg.isSquad ? 1 : -1, hp: maxHp, maxHp,
    lives: cfg.isSquad ? Math.max(1, Math.round((PS && PS.lives) || 3)) : 1, invulnTimer: 0,
    headId: cfg.headId || 'visor', armId: cfg.armId || 'saw',
    torsoId: cfg.torsoId || 'synth', legId: cfg.legId || 'cyber',
    neonColor: cfg.neonColor || '#00e5ff', accentColor: cfg.accentColor || '#ffd740',
    attackTimer: 0, kickTimer: 0, sweepTimer: 0, bikeKickTimer: 0, comboStep: 0, comboResetTimer: 0,
    attackCooldown: 0, hitFlash: 0, stunned: 0, knockdownTimer: 0, magnetLock: 0, pitSafeTimer: 0,
    somersaultTimer: 0, somersaultCooldown: 0, somersaultDir: 1, sawSeverCount: 0,
    crouching: false, moonwalk: false, warpTimer: 0, dashTimer: 0, dashCooldown: 0,
    downed: false, reviveTimer: 0, carrying: null, carryingItem: null,
    headRider: null, ridingTarget: null, mountTimer: 0, thrownVx: 0, thrownOwner: null
  };
}

window.Game.deploySquad = function (isPractice = false) {
  wave = 1; teamScore = 0; overdriveCharge = 0; freezeTimer = 0; scoreSavedThisRun = false; isPaused = false;
  cameraX = 0; zoneIndex = 0; zoneLockX = 960; missileTimer = 420;
  squad = new Array(); enemies = new Array(); projectiles = new Array();
  powerups = new Array(); barrels = new Array(); droppedLimbs = new Array(); incomingMissiles = new Array();
  window.Game.mode = isPractice ? 'practice' : 'arena';

  const cat = window.Game.Catalog;
  window.Game.SquadSlots.forEach((s, i) => {
    const modeName = cat.modes[s.modeIdx];
    if (modeName === 'OFF') return;
    const col = cat.colors[s.colorIdx];
    squad.push(createFighter({
      isSquad: true, isCpu: modeName === 'CPU', slot: i, label: s.label,
      x: 130 + (i % 2) * 75, y: 275 + i * 52,
      headId: cat.heads[s.headIdx].id, armId: cat.arms[s.armIdx].id,
      torsoId: cat.torsos[s.torsoIdx].id, legId: cat.legs[s.legIdx].id,
      neonColor: col.hex, accentColor: col.accent
    }));
  });

  if (squad.length === 0) squad.push(createFighter({ isSquad: true, slot: 0, label: 'P1', x: 180, y: 340 }));
  if (window.Game.Sound) window.Game.Sound.startMusic();
  setupLevel(wave);
};

function setupLevel(waveNum) {
  enemies = new Array(); barrels = new Array(); pitGaps = new Array();
  floorTraps = new Array(); droppedLimbs = new Array(); incomingMissiles = new Array();
  cameraX = 0; zoneIndex = 0;
  if (window.Game.Flight && window.Game.Flight.state) window.Game.Flight.state.prep = null;
  if (window.Game.Specials) window.Game.Specials.clear();

  if (window.Game.mode === 'practice') {
    levelWidth = 1400; zoneLockX = 1400;
    pitGaps.push({ x: 640, w: 95 });
    floorTraps.push({ kind: 'magnet', x: 860, y: 315 }, { kind: 'grinder', x: 860, y: 435 });
    barrels.push({ x: 460, y: 310 }, { x: 1050, y: 420 });
    enemies.push(
      createFighter({ isSquad: false, isDummy: true, x: 520, y: 365, headId: 'cube', armId: 'crystalBlade', torsoId: 'colossus', neonColor: '#00e676' }),
      createFighter({ isSquad: false, isDummy: true, x: 1120, y: 350, headId: 'beanie', armId: 'flamethrower', torsoId: 'orb', neonColor: '#ff4081' })
    );
    addPopup(canvas.width / 2, 185, 'TRAINING DOJO — TEST FLAME, SAW SEVER, SOMERSAULT & ITEMS!', '#00e676');
    if (window.Game.Props) window.Game.Props.setup(2, true);
    if (window.Game.Levels) window.Game.Levels.setup(2, levelWidth);
    if (window.Game.Sound) window.Game.Sound.startMusic(2);
    return;
  }

  levelWidth = 960 * ZONES; zoneLockX = 960;
  pitGaps.push({ x: 1120, w: 96 }, { x: 2040, w: 106 }, { x: 3000, w: 100 });
  floorTraps.push(
    { kind: 'magnet', x: 680, y: 315 }, { kind: 'grinder', x: 1460, y: 410 },
    { kind: 'magnet', x: 1780, y: 320 }, { kind: 'grinder', x: 2350, y: 375 },
    { kind: 'magnet', x: 2700, y: 330 }, { kind: 'grinder', x: 3330, y: 420 }
  );
  barrels.push({ x: 420, y: 310 }, { x: 1380, y: 320 }, { x: 2280, y: 435 }, { x: 3180, y: 330 });

  const stageNames = STAGE_NAMES;
  const stg = stageForWave(waveNum);
  addPopup(canvas.width / 2, 185, `LEVEL ${waveNum} // ${stageNames[stg]}`, '#00e5ff');
  if (window.Game.Props) window.Game.Props.setup(stg, false);
  if (window.Game.Levels) window.Game.Levels.setup(stg, levelWidth);
  if (window.Game.Sound) window.Game.Sound.startMusic(stg === 8 ? 5 : stg === 7 ? 9 : stg);   // Cortex Core level gets Brain Drain, not the title theme
  spawnZoneEnemies(0);
}

function spawnZoneEnemies(zIdx) {
  const isBossZone = (zIdx === LAST_ZONE) && (wave % 3 === 0);
  const spawnBaseX = zIdx * 960 + 780;

  if (isBossZone && window.Game.mode === 'arena' && window.Game.Trail && window.Game.Trail.isChaseLevel && window.Game.Trail.isChaseLevel(wave)) {
    window.Game.Trail.startChase();   // ICE MOON BASE: the boss fight is a dirtbike chase (trail.js)
    return;
  }
  if (isBossZone) {
    const bosses = new Array(
      { bossName: 'MEGA BUNKER-BOT', headId: 'cube', armId: 'saw', torsoId: 'bunker', neonColor: '#00e676' },
      { bossName: 'COLOSSUS OVERLORD', headId: 'visor', armId: 'flamethrower', torsoId: 'colossus', neonColor: '#ffd740' },
      { bossName: 'BLABBERTRON PRIME', headId: 'hound', armId: 'laserBlaster', torsoId: 'orb', neonColor: '#00e5ff' }
    );
    const bCfg = bosses[(Math.floor(wave / 3) - 1) % bosses.length];
    enemies.push(createFighter({ isSquad: false, isBoss: true, x: spawnBaseX, y: 365, ...bCfg, accentColor: '#ffd740' }));
    window.Game.Sound.bossAlarm();
    addPopup(canvas.width / 2, 185, `BOSS ALERT: ${bCfg.bossName}!`, '#ff4081');
    return;
  }

  const count = Math.max(1, Math.round(Math.min(2 + Math.floor(wave * 0.6) + Math.floor(squad.length * 0.4), 5) * (window.Game.Settings ? window.Game.Settings.get().enemyCount : 1)));
  const armPool = new Array('saw', 'flamethrower', 'laserBlaster', 'novaWand', 'crystalBlade', 'balloonGun');
  const headPool = new Array('visor', 'cube', 'beanie', 'hound');
  const legPool = new Array('cyber', 'mechWalkers', 'heavyTreads', 'zoomies', 'rollerSkates', 'iceSkates');
  const neonPool = new Array('#ff4081', '#b388ff', '#ff9100', '#00e676');

  for (let i = 0; i < count; i++) {
    enemies.push(createFighter({
      isSquad: false, x: spawnBaseX + (i % 2) * 75, y: 268 + ((i * 52) % 205),
      headId: headPool[i % headPool.length], armId: armPool[i % armPool.length],
      torsoId: i % 3 === 0 ? 'colossus' : 'synth', legId: legPool[i % legPool.length],
      neonColor: neonPool[i % neonPool.length], accentColor: '#ffd740'
    }));
  }
}

function maybeSpawnPowerup(x, y) {
  if (Math.random() > 0.46 || powerups.length >= 3) return;
  const types = new Array(
    { id: 'turboBolt', label: 'TURBO BOLT!', color: '#ffd740' },
    { id: 'repairKit', label: 'REPAIR KIT +50HP', color: '#00e676' },
    { id: 'powerHeart', label: 'POWER HEART (FULL TEAM HEAL!)', color: '#ff4081' },
    { id: 'cryoBomb', label: 'CRYO BOMB FREEZE!', color: '#80d8ff' },
    { id: 'boomCube', label: 'BOOM CUBE!', color: '#ff5252' },
    { id: 'jetpack', label: 'JETPACK! HOLD JUMP TO FLY (10s)', color: '#ff9100' }
  );
  powerups.push({ x, y, ...types[Math.floor(Math.random() * types.length)], bob: 0 });
}

function applyFloorHazards(f) {
  if ((f.pitSafeTimer || 0) > 0) { f.pitSafeTimer--; return; }
  if (f.downed || f.hp <= 0 || (f.z || 0) > 4) return;

  for (const gap of pitGaps) {
    const depthRatio = (f.y - 220) / 300;
    const leftEdge = gap.x + 22 - depthRatio * 68;
    const rightEdge = gap.x + gap.w - 18 + depthRatio * 56;

    // CPU teammates hop pits from either side, with enough run-up speed to clear the wide front of the pit
    const fromLeft = f.x >= leftEdge - 55 && f.x <= leftEdge - 8 && f.vx > 0;
    const fromRight = f.x <= rightEdge + 55 && f.x >= rightEdge + 8 && f.vx < 0;
    if (f.isCpu && f.z === 0 && f.legId !== 'ripped' && (fromLeft || fromRight)) {
      const landX = fromLeft ? rightEdge + 30 : leftEdge - 30;
      f.vz = 13; f.hopVx = (landX - f.x) / 40;   // 40 frames of air time at vz 13
      return;
    }
    if (f.x > leftEdge + 16 && f.x < rightEdge - 16) {
      window.Game.Sound.boom();
      addSparks(f.x, f.y, '#ff4081', 18);
      addPopup(f.x, f.y - 60, 'PIT FALL! -25HP', '#ff4081');
      // climb back out on the rim you fell in from (it used to always be the left rim, so a CPU heading right fell in again and again)
      const nearRight = (f.x - (f.vx || 0)) > (leftEdge + rightEdge) / 2;
      f.x = nearRight && rightEdge + 60 < zoneLockX - 35 ? rightEdge + 60 : Math.max(cameraX + 45, leftEdge - 60);
      f.hopVx = 0;
      f.vx = 0; f.vy = 0; f.z = 0; f.vz = 0;
      f.pitSafeTimer = 60;
      if (f.isSquad && window.Game.mode !== 'practice') damageFighter(f, 25, 0, '#ff4081');
      return;
    }
  }

  if (f.legId === 'heavyTreads') return;

  if (window.Game.Flight && window.Game.Flight.preparing) return;   // traps power down while the squad grabs jetpacks
  if (f.magnetImmune > 0) f.magnetImmune--;
  // CPUs (teammates + enemies) "mash" their way off a magnet too - about a second - instead of being stuck on it forever
  const human = f.isSquad && !f.isCpu;
  if (!human && f.magnetLock > 0) {
    f.magnetLock -= 1 + (Math.random() < 0.18 ? 14 : 0);
    if (f.magnetLock <= 0) {
      f.magnetImmune = 90; f.magnetLock = 0;
      const tr = f.magnetTrap, ang = tr ? Math.atan2(f.y - tr.y, f.x - tr.x || 0.01) : 0;
      if (tr) { f.x = tr.x + Math.cos(ang) * 34; f.y = Math.max(250, Math.min(490, tr.y + Math.sin(ang) * 34)); }
      if (f.legId !== 'ripped') f.vz = Math.max(f.vz || 0, 7);
      addPopup(f.x, f.y - 95, 'BROKE FREE!', '#76ff03');
    }
  }
  for (const tr of floorTraps) {
    const dist = Math.hypot(f.x - tr.x, f.y - tr.y);
    // CPUs steer around magnets they're walking past (a sideways nudge before the pull zone)
    if (!human && tr.kind === 'magnet' && dist >= 56 && dist < 110 && !(f.magnetLock > 0) && (f.z || 0) < 4) {
      const side = f.y < tr.y ? -1 : 1, k = (110 - dist) / 54;
      f.y = Math.max(250, Math.min(490, f.y + side * 1.8 * k));
      if (Math.abs(f.y - tr.y) < 30) f.x += Math.sign(f.x - tr.x || 1) * 0.6 * k;
    }
    if (tr.kind === 'magnet' && dist < 56 && !(f.magnetImmune > 0)) {   // just broke free: a moment to walk off before it grabs again
      f.x += (tr.x - f.x) * 0.08; f.y += (tr.y - f.y) * 0.08;
      if (dist < 22 && f.magnetLock <= 0) {
        f.magnetLock = 45; f.magnetTrap = tr; window.Game.Sound.trapZap();
        addPopup(f.x, f.y - 88, 'MAGNETIZED! MASH JUMP!', '#00e5ff');
      }
    } else if (tr.kind === 'grinder' && dist < 28 && f.hitFlash <= 0) {
      window.Game.Sound.trapZap();
      if (f.isSquad && window.Game.mode !== 'practice') damageFighter(f, 8, 0, '#ff5252');
      else if (!f.isSquad) damageFighter(f, 8, 0, '#ff5252');
    }
  }
}
function updateSquad() {
  const cat = window.Game.Catalog;
  squad.forEach(p => {
    if (p.invulnTimer > 0) p.invulnTimer--;
    if (window.Game.mode === 'battle' && window.Game.Battle && window.Game.Battle.pre(p)) return;
    if (p.downed) {
      p.reviveTimer--;
      if (p.reviveTimer <= 0) {
        p.downed = false;
        if (p.lives > 1) {
          p.lives--; p.hp = p.maxHp; p.legId = 'cyber'; p.z = 160; p.vz = 0; p.invulnTimer = 180;
          window.Game.Sound.powerup();
          addPopup(p.x, p.y - 90, `${p.label} RESPAWNED! (${p.lives} LIVES)`, '#00e676');
        } else { p.lives = 0; p.hp = 0; }
      }
      return;
    }
    if (p.hp <= 0) return;

    if (p.attackTimer > 0) p.attackTimer--;
    if (p.kickTimer > 0) p.kickTimer--;
    if (p.sweepTimer > 0) p.sweepTimer--;
    if (p.bikeKickTimer > 0) p.bikeKickTimer--;
    if (p.somersaultTimer > 0) p.somersaultTimer--;
    if (p.somersaultCooldown > 0) p.somersaultCooldown--;
    if (p.comboResetTimer > 0) p.comboResetTimer--;
    if (p.attackCooldown > 0) p.attackCooldown--;
    if (p.hitFlash > 0) p.hitFlash--;
    if (p.dashTimer > 0) p.dashTimer--;
    if (p.dashCooldown > 0) p.dashCooldown--;
    if (p.warpTimer > 0) p.warpTimer--;
    if (p.knockdownTimer > 0) p.knockdownTimer--;
    if (p.noRemountT > 0) p.noRemountT--;

    const inp = p.isCpu ? {} : window.Game.readSlotInput(p.slot);
    if (p.headRider && p.legId === 'ripped' && !p.isCpu && (inp.attack || inp.kick || inp.jump || inp.grab)) {
      p.shakeMash = (p.shakeMash || 0) + 1;
      if (p.shakeMash >= 5) shakeOffRider(p, -p.facing);
    } else if (!p.headRider) p.shakeMash = 0;
    if (p.headRider && p.legId === 'ripped' && p.isCpu && p.headRider.mountTimer > 70 && Math.random() < 0.05) shakeOffRider(p, -p.facing);

    // If riding an enemy's shoulders: pulse-drain HP until jumping off (Y) or enemy somersaults!
    if (p.ridingTarget) {
      const host = p.ridingTarget;
      if (host.hp <= 0 || host.downed || inp.jump) {
        if (inp.jump && host.counterWarn > 0 && host.hp > 0) {
          host.knockdownTimer = 45;
          addPopup(p.x, p.y - 125, 'ESCAPED! THEY FELL OVER!', '#00e5ff');
        }
        host.headRider = null; p.ridingTarget = null; p.vz = 11; host.counterWarn = 0;
        p.lastHost = host; p.noRemountT = 50;   // don't drop straight back onto the head you just left
        window.Game.Sound.jump();
      } else {
        p.x = host.x; p.y = host.y; p.z = host.legId === 'ripped' ? 46 : 76; p.facing = host.facing;
        p.mountTimer++;
        if (p.poundCooldown > 0) p.poundCooldown--;
        if ((inp.attack || inp.kick) && !(p.poundCooldown > 0)) {
          // POUND THEIR HEAD: steal energy faster, but it makes them fight back sooner
          p.poundCooldown = 14; p.attackTimer = 8;
          p.hp = Math.min(p.maxHp, p.hp + 5);
          overdriveCharge = Math.min(100, overdriveCharge + 3);
          window.Game.Sound.melee();
          addSparks(host.x, host.y - 88, '#00e676', 10);
          addPopup(p.x + (Math.random() - 0.5) * 30, p.y - 120, '+5 DRAINED', '#00e676');
          damageFighter(host, 6, 0, '#00e676', p);
          host.angerBoost = (host.angerBoost || 0) + 1;
        }
        if (p.mountTimer % 28 === 0) {
          p.hp = Math.min(p.maxHp, p.hp + 8);
          addPopup(p.x, p.y - 115, 'DRAIN +8 HP! [X]=POUND  [Y]=LEAP OFF', '#00e676');
          damageFighter(host, 10, 0, '#00e676', p);
        }
        return;
      }
    }

    if (window.Game.Flight) window.Game.Flight.thrust(p, inp);
    if (p.z > 0 || p.vz !== 0) {
      const isLongJumpKick = (p.kickTimer || 0) > 0;
      const grav = (p.legId === 'hover' && inp.jumpHeld && p.vz < 0) ? 0.16 : (isLongJumpKick && p.vz < 0 ? 0.34 : 0.65);
      p.z += p.vz; p.vz -= grav;

      // Latch onto enemy's head when falling onto them!
      if (p.vz < 0 && p.z >= 18 && p.z <= 80 && !p.ridingTarget && !p.usingSpecial) {
        const victim = foesOf(p).find(e => !e.downed && e.hp > 0 && !e.isBoss && !e.isDrone && !e.headRider && !e.ridingTarget && !(p.noRemountT > 0 && e === p.lastHost) && Math.abs(e.x - p.x) < 34 && Math.abs(e.y - p.y) < 28 && (e.legId === 'ripped' ? p.z <= 52 : p.z >= 48));
        if (victim) {
          p.ridingTarget = victim; victim.headRider = p; p.mountTimer = 0; p.vz = 0;
          window.Game.Sound.rip();
          addPopup(p.x, p.y - 115, 'HEAD MOUNT! DRAINING HP!', '#00e676');
          return;
        }
      }

      if (p.z <= 0) {
        if (p.legId === 'slime' && p.vz < -9) {
          addSparks(p.x, p.y, '#00e676', 18);
          foesOf(p).forEach(e => { if (e.hp > 0 && Math.hypot(e.x - p.x, e.y - p.y) < 75) damageFighter(e, 18, 16, '#00e676', p); });
        }
        p.z = 0; p.vz = 0;
      }
    }
    if (p.stunned > 0 || p.knockdownTimer > 0) { if (p.stunned > 0) p.stunned--; return; }

    const isLegless = p.legId === 'ripped';
    const torso = cat.torsos.find(t => t.id === p.torsoId) || cat.torsos.at(0);
    const onIce = window.Game.currentStageIdx && (window.Game.currentStageIdx() === 5 || (window.Game.currentStageIdx() === 8 && window.Game.Ridge && window.Game.Ridge.onIce(p)));
    const legSpeed = isLegless ? 0.52 : ({ zoomies: 1.24, rollerSkates: 1.34, iceSkates: onIce ? 1.42 : 1.12 }[p.legId] || 1.0);
    const dashMult = (p.usingSpecial && p.usingSpecial.id !== 'sawspin') ? 1 : (p.dashTimer > 0 ? 2.75 : (p.somersaultTimer > 0 ? 1.85 : 1));
    const baseSpeed = 4.2 * torso.speedMult * legSpeed * (p.warpTimer > 0 ? 1.45 : 1) * dashMult * (p.sawT > 0 ? 0.55 : 1);

    if (p.isCpu && window.Game.mode === 'battle' && window.Game.Battle) {
      window.Game.Battle.cpuThink(p, baseSpeed);
    } else if (p.isCpu) {
      if (p.headRider && Math.random() < 0.04) triggerSomersault(p, -p.facing);
      const downedMate = squad.find(m => m !== p && m.downed);
      const target = downedMate || enemies.find(e => e.hp > 0);
      if (target) {
        const dx = target.x - p.x; const dy = target.y - p.y;
        p.facing = dx >= 0 ? 1 : -1;
        const isRanged = p.armId === 'laserBlaster' || p.armId === 'novaWand' || p.armId === 'balloonGun' || p.armId === 'flamethrower';
        const desiredDist = downedMate ? 45 : (isRanged ? 200 : 62);
        const urgent = downedMate || Math.abs(dx) > 320;   // run to a downed mate or a far fight, otherwise walk in
        const pace = urgent ? 0.78 : 0.46;
        p.vx = Math.abs(dx) > desiredDist ? Math.sign(dx) * (baseSpeed * pace) : 0;
        p.vy = Math.abs(dy) > 18 ? Math.sign(dy) * (baseSpeed * pace * 0.83) : 0;
        if (p.hopVx && p.z > 0) { p.vx = p.hopVx; p.vy = 0; } else p.hopVx = 0;   // committed to a pit hop
        p.x = Math.max(cameraX + 35, Math.min(zoneLockX - 35, p.x + p.vx));
        p.y = Math.max(245, Math.min(495, p.y + p.vy));
        if (downedMate && Math.hypot(dx, dy) <= 68) triggerGrabAction(p);
        else if (!downedMate && Math.abs(dx) <= desiredDist + 25 && Math.abs(dy) <= 25 && Math.random() < 0.06) triggerAttack(p);
      } else if (window.Game.Flight && window.Game.Flight.rackFor && window.Game.Flight.rackFor(p)) {
        const r = window.Game.Flight.rackFor(p);   // walk over and grab a jetpack off the rack
        const dx = r.x - p.x, dy = r.y - p.y;
        p.facing = dx >= 0 ? 1 : -1;
        // set vx/vy (not just x/y) so the pit check sees which way we're heading and hops the pit instead of walking in
        p.vx = Math.abs(dx) > 6 ? Math.sign(dx) * Math.min(Math.abs(dx), baseSpeed * 0.8) : 0;
        p.vy = Math.abs(dy) > 6 ? Math.sign(dy) * Math.min(Math.abs(dy), baseSpeed * 0.65) : 0;
        if (p.hopVx && p.z > 0) { p.vx = p.hopVx; p.vy = 0; } else p.hopVx = 0;   // committed to a pit hop
        p.x = Math.max(cameraX + 35, Math.min(zoneLockX - 35, p.x + p.vx));
        p.y = Math.max(245, Math.min(495, p.y + p.vy));
      } else {
        const lead = squad.find(m => !m.isCpu && m.hp > 0);
        if (lead && Math.abs(lead.x - p.x) > 110) {
          const far = Math.abs(lead.x - p.x) > 300;
          p.vx = Math.sign(lead.x - p.x) * baseSpeed * (far ? 0.85 : 0.42); p.vy = 0;
          p.facing = Math.sign(lead.x - p.x);
        } else p.vx = 0;
        if (p.hopVx && p.z > 0) { p.vx = p.hopVx; p.vy = 0; } else p.hopVx = 0;   // committed to a pit hop
        p.x = Math.max(cameraX + 35, Math.min(zoneLockX - 35, p.x + p.vx));
      }
    } else {
      if (inp.overdrive && window.Game.mode !== 'battle') triggerSquadOverdrive(p);
      const easySp = window.Game.Settings && window.Game.Settings.get().easySpecial && ((inp.attack && inp.jumpHeld) || (inp.jump && inp.attackHeld));
      if ((inp.special || easySp) && window.Game.Specials) window.Game.Specials.trigger(p);
      if (p.magnetLock > 0) {
        p.magnetLock--; if (inp.jump || inp.attack) p.magnetLock -= 18;   // mash jump (or attack) to break free
        if (p.magnetLock <= 0) {
          p.magnetImmune = 80; p.magnetLock = 0;
          const tr = p.magnetTrap, ang = tr ? Math.atan2(p.y - tr.y, p.x - tr.x || 0.01) : 0;
          if (tr) { p.x = tr.x + Math.cos(ang) * 30; p.y = tr.y + Math.sin(ang) * 30; }
          p.vz = Math.max(p.vz || 0, 7);
          addPopup(p.x, p.y - 95, 'BROKE FREE!', '#76ff03');
        }
        return;
      }

      let ix = inp.mx; let iy = inp.my;
      const partsMenu = window.Game.Parts ? window.Game.Parts.handle(p, inp) : null;   // parts menu open: D-pad picks, stick still walks
      if (partsMenu) { ix = partsMenu.mx; iy = partsMenu.my; }
      const mag = Math.hypot(ix, iy);
      if (mag > 1) { ix /= mag; iy /= mag; }
      // GAIT: a light tilt walks, a medium tilt jogs, a full push runs (keyboard = run).
      // Round deadzone (STICK DEADZONE setting) so a drifting stick doesn't creep the robot along.
      const dz = inp.hasPad && !partsMenu ? ((window.Game.Settings && window.Game.Settings.get().deadzone) ?? 0.35) : 0.05;
      if (mag < dz) { ix = 0; iy = 0; }
      else {
        const m = Math.min(1, mag), k = (m - dz) / Math.max(0.01, 1 - dz);   // 0 at the deadzone edge, 1 at a full push
        const g = k < 0.43 ? 0.42 : (k < 0.86 ? 0.42 + (k - 0.43) / 0.43 * 0.58 : 1);
        ix = ix / m * g; iy = iy / m * g;
      }
      const gm = Math.hypot(ix, iy);
      p.gait = gm > 0 ? (gm > 0.85 ? 'run' : (gm > 0.5 ? 'jog' : 'walk')) : 'stand';

      if (inp.somersault) triggerSomersault(p, ix);

      p.crouching = !!inp.crouch && p.z === 0 && !p.carrying && !p.carryingItem && !isLegless;

      const dirNow = ix > 0.4 ? 1 : (ix < -0.4 ? -1 : 0);
      // moonwalk: its own button now (BACK / SELECT on a pad, R or \ on keys, the small button on touch screens) -
      // tapping a direction three times kept switching it on by accident
      if (inp.moonwalk) {
        p.moonwalk = !p.moonwalk;
        addPopup(p.x, p.y - 95, p.moonwalk ? 'MOONWALK!' : 'NORMAL WALK', '#ff4081');
      }
      p.lastDir = dirNow;

      if (inp.jump) {
        if (p.carrying) throwCarriedEnemy(p);
        else if (p.carryingItem) throwCarriedItem(p);
        else if (window.Game.mode === 'battle' && p.z > 4 && !p.airJumpUsed && !isLegless) {
          p.airJumpUsed = true; p.vz = 11; window.Game.Sound.jump(); addSparks(p.x, p.y - p.z, p.neonColor, 10); // double jump
        }
        else if (p.z === 0 && !isLegless) {
          p.crouching = false;
          p.vz = (p.legId === 'slime' || p.legId === 'mechWalkers') ? 14.5 : 11.5;
          window.Game.Sound.jump();
          addSparks(p.x, p.y, p.neonColor, 6);
        }
      }

      if (inp.dash && p.dashCooldown <= 0 && !p.crouching && !isLegless) {
        p.dashTimer = 13; p.dashCooldown = p.legId === 'zoomies' ? 20 : 32;
        p.dashDirX = gm > 0 ? ix / gm : p.facing; p.dashDirY = gm > 0 ? iy / gm : 0;
        window.Game.Sound.dash(); addSparks(p.x, p.y - 30, p.neonColor, 12);
      }

      if (!p.crouching) {
        // specials that borrow the spin/dash look move the robot themselves (specials.js), so don't add flip/dash speed on top
        const flipping = p.somersaultTimer > 0 && (!p.usingSpecial || p.usingSpecial.id === 'sawspin');   // Saw Spin is meant to roll forward
        const dashing = p.dashTimer > 0 && !p.usingSpecial;
        const selfMoving = p.usingSpecial && ['buzzsaw', 'tankram', 'crystaldash', 'headrocket', 'disco'].includes(p.usingSpecial.id);
        const moveX = flipping ? p.somersaultDir : (dashing ? (p.dashDirX ?? p.facing) : (selfMoving ? 0 : ix));
        const moveY = flipping ? 0 : (dashing ? (p.dashDirY ?? 0) : (selfMoving ? 0 : iy));
        p.vx = moveX * baseSpeed; p.vy = moveY * (baseSpeed * 0.78);
        p.x = Math.max(cameraX + 35, Math.min(zoneLockX - 35, p.x + p.vx));
        p.y = Math.max(245, Math.min(495, p.y + p.vy));
      } else { p.vx = 0; p.vy = 0; }

      if (ix > 0.15 && p.dashTimer <= 0 && p.somersaultTimer <= 0) p.facing = p.moonwalk ? -1 : 1;
      if (ix < -0.15 && p.dashTimer <= 0 && p.somersaultTimer <= 0) p.facing = p.moonwalk ? 1 : -1;

      if (inp.attack) triggerAttack(p, false);
      if (inp.kick) triggerAttack(p, true);
      if (inp.grab) triggerGrabAction(p);
    }

    if (p.carrying) {
      if (p.carrying.hp <= 0) p.carrying = null;
      else { p.carrying.x = p.x; p.carrying.y = p.y; p.carrying.z = 74; p.carrying.facing = p.facing; }
    }

    if (p.x < cameraX + 18 && window.Game.mode !== 'battle') {
      const lead = squad.find(m => m.hp > 0 && !m.downed && m.x > cameraX + 80);
      if (lead) { p.x = lead.x - 40; p.y = lead.y; p.z = 25; addSparks(p.x, p.y - 30, p.neonColor, 10); }
    }

    applyFloorHazards(p);

    // Pick up detached Arms or Cyber-Legs!
    for (let i = droppedLimbs.length - 1; i >= 0; i--) {
      const dl = droppedLimbs[i];
      // only snap a part on if that slot is empty - walking past loose parts shouldn't swap out (and delete) your own
      const slotEmpty = dl.kind === 'leg' ? p.legId === 'ripped' : p.armId === 'ripped';
      if (slotEmpty && Math.hypot(dl.x - p.x, dl.y - p.y) < 38 && p.z < 20) {
        if (dl.kind === 'leg') {
          p.legId = dl.partId;
          addPopup(p.x, p.y - 98, `ATTACHED ${dl.partId.toUpperCase()} LEGS! +20HP`, '#ff4081');
        } else {
          p.armId = dl.partId;
          addPopup(p.x, p.y - 98, `ATTACHED ${dl.partId.toUpperCase()}! +20HP`, '#00e5ff');
        }
        p.hp = Math.min(p.maxHp, p.hp + 20);
        window.Game.Sound.powerup();
        droppedLimbs.splice(i, 1);
      }
    }

    for (let i = powerups.length - 1; i >= 0; i--) {
      const pu = powerups[i];
      if (Math.abs(pu.x - p.x) < 38 && Math.abs(pu.y - p.y) < 32 && p.z < 25) {
        window.Game.Sound.powerup();
        addPopup(p.x, p.y - 102, pu.label, pu.color);
        addSparks(pu.x, pu.y - 25, pu.color, 20);
        if (window.Game.mode === 'battle' && window.Game.Battle) { window.Game.Battle.applyPickup(pu, p); powerups.splice(i, 1); continue; }
        if (pu.id === 'turboBolt') p.warpTimer = 360;
        if (pu.id === 'repairKit') p.hp = Math.min(p.maxHp, p.hp + 50);
        if (pu.id === 'powerHeart') squad.forEach(m => { if (m.hp > 0 && !m.downed) m.hp = m.maxHp; });
        if (pu.id === 'cryoBomb') freezeTimer = 260;
        if (window.Game.Items) window.Game.Items.apply(pu, p);
        if (pu.id === 'boomCube') {
          shakeTimer = 14; window.Game.Sound.boom();
          enemies.forEach(e => { if (e.hp > 0) damageFighter(e, 42, 26, pu.color, p); });
        }
        powerups.splice(i, 1);
      }
    }
  });
}

function updateEnemiesAndScroll() {
  if (freezeTimer > 0) freezeTimer--;
  const livingSquad = squad.filter(p => p.hp > 0 && !p.downed);
  if (livingSquad.length === 0) return;

  enemies.forEach(e => {
    if (e.hp <= 0) return;
    if (e.attackTimer > 0) e.attackTimer--;
    if (e.kickTimer > 0) e.kickTimer--;
    if (e.sweepTimer > 0) e.sweepTimer--;
    if (e.bikeKickTimer > 0) e.bikeKickTimer--;
    if (e.somersaultTimer > 0) e.somersaultTimer--;
    if (e.somersaultCooldown > 0) e.somersaultCooldown--;
    if (e.attackCooldown > 0) e.attackCooldown--;
    if (e.hitFlash > 0) e.hitFlash--;
    if (e.knockdownTimer > 0) e.knockdownTimer--;
    if (e.invulnTimer > 0 && !e.cortexDying) e.invulnTimer--;   // enemies that fire specials were staying invincible forever

    if (squad.some(p => p.carrying === e)) return;
    if (e.isDrone && window.Game.Flight) { window.Game.Flight.updateDrone(e); return; }

    // Enemy riding a player's shoulders!
    if (e.ridingTarget) {
      const host = e.ridingTarget;
      if (host.hp <= 0 || host.downed) { host.headRider = null; e.ridingTarget = null; }
      else {
        e.x = host.x; e.y = host.y; e.z = host.legId === 'ripped' ? 46 : 76; e.facing = host.facing;   // sits low on a legless robot's back
        e.mountTimer++;
        if (e.mountTimer % 35 === 0) {
          addPopup(e.x, e.y - 115, 'DRAINED! PRESS [LT] TO SPIKE!', '#ff4081');
          damageFighter(host, 9, 0, '#ff4081', e);
        }
        return;
      }
    }

    if (Math.abs(e.thrownVx || 0) > 0.5) {
      e.x += e.thrownVx; e.thrownVx *= 0.94;
      if (window.Game.Props) window.Game.Props.hitPoint(e.x, e.y, e.z, 30, e.thrownOwner);
      e.z = Math.max(0, e.z + e.vz); e.vz -= 0.55;
      enemies.forEach(other => {
        if (other !== e && other.hp > 0 && Math.hypot(other.x - e.x, other.y - e.y) < 48) {
          other.knockdownTimer = 50;
          damageFighter(other, 28, Math.sign(e.thrownVx) * 26, '#ffd740', e.thrownOwner);
        }
      });
      if (e.z <= 0) { e.z = 0; e.vz = 0; e.thrownVx = 0; damageFighter(e, 24, 0, '#ff4081', e.thrownOwner); }
      return;
    }

    if (e.z > 0 || e.vz !== 0) {
      e.z += e.vz; e.vz -= 0.65;
      if (e.vz < 0 && e.z >= 18 && e.z <= 80 && !e.ridingTarget) {
        // a legless robot's back is much lower than a standing robot's head
        const victim = livingSquad.find(p => !p.headRider && Math.abs(p.x - e.x) < 34 && Math.abs(p.y - e.y) < 28 && (p.legId === 'ripped' ? e.z <= 52 : e.z >= 48));
        if (victim) {
          e.ridingTarget = victim; victim.headRider = e; e.mountTimer = 0; e.vz = 0;
          window.Game.Sound.rip();
          addPopup(victim.x, victim.y - 115, victim.legId === 'ripped' ? 'ENEMY ON YOUR BACK! MASH TO SHAKE IT OFF!' : 'ENEMY ON HEAD! PRESS [LT]!', '#ff4081');
          return;
        }
      }
      if (e.z <= 0) { e.z = 0; e.vz = 0; }
    }

    if (e.isDummy) return;
    if (e.stunned > 0 || e.knockdownTimer > 0 || freezeTimer > 0) { if (e.stunned > 0) e.stunned--; return; }

    // If enemy is legless, crawl toward dropped legs to steal them!
    const isLegless = e.legId === 'ripped';
    if (isLegless) {
      const looseLegs = droppedLimbs.find(dl => dl.kind === 'leg');
      if (looseLegs) {
        const dx = looseLegs.x - e.x; const dy = looseLegs.y - e.y;
        e.facing = dx >= 0 ? 1 : -1;
        e.vx = Math.sign(dx) * 1.15; e.vy = Math.sign(dy) * 0.9;
        e.x += e.vx; e.y += e.vy;
        if (Math.hypot(dx, dy) < 28) {
          e.legId = looseLegs.partId;
          droppedLimbs.splice(droppedLimbs.indexOf(looseLegs), 1);
          window.Game.Sound.powerup();
          addPopup(e.x, e.y - 80, 'BOT STOLE LEGS!', '#ff4081');
        }
        return;
      }
    }

    // Counter-somersault if a player is riding this enemy's head - with a warning so you can leap off!
    if (e.headRider) {
      if (e.counterWarn > 0) {
        e.counterWarn--;
        e.hitFlash = e.counterWarn % 8 < 4 ? 2 : 0;
        e.x += (Math.random() - 0.5) * 3;
        if (e.counterWarn === 0) triggerSomersault(e, -e.facing);
        return;
      }
      if (Math.random() < 0.012 + (e.angerBoost || 0) * 0.004) {
        e.counterWarn = 32;
        window.Game.Sound.dash();
        addPopup(e.x, e.y - 135, 'GRABBING YOUR LEGS! JUMP OFF!', '#ff1744');
        return;
      }
    } else { e.angerBoost = 0; e.counterWarn = 0; }

    let target = livingSquad.at(0);
    let bestD = Infinity;
    livingSquad.forEach(p => { const d = Math.hypot(p.x - e.x, p.y - e.y); if (d < bestD) { bestD = d; target = p; } });

    const dx = target.x - e.x; const dy = target.y - e.y;
    e.facing = dx >= 0 ? 1 : -1;
    const isRanged = e.armId === 'laserBlaster' || e.armId === 'novaWand' || e.armId === 'balloonGun' || e.armId === 'flamethrower';
    const stopDist = isRanged ? 210 : (e.isBoss ? 88 : 60);
    if (e.gaitMul === undefined) {   // gait personality: plodders, walkers, joggers and the odd sprinter
      const byLeg = { mechWalkers: 0.72, heavyTreads: 0.8, zoomies: 1.4, rollerSkates: 1.25 }[e.legId];
      e.gaitMul = e.isBoss ? 1 : (byLeg || [0.7, 0.85, 0.85, 1.05][Math.floor(Math.random() * 4)]);
    }
    // close the gap at their own gait; sprinters only burst when they're near
    const burst = e.gaitMul > 1.2 && Math.abs(dx) < 260 ? 1.15 : (e.gaitMul > 1.2 ? 0.75 : 1);
    const spd = (isLegless ? 1.05 : (e.isBoss ? 1.65 : 2.0 * e.gaitMul * burst)) * (window.Game.Settings ? window.Game.Settings.get().enemySpeed : 1);

    // Agile enemies can leap onto player heads!
    if (!isLegless && !e.isBoss && e.z === 0 && (e.legId === 'zoomies' || e.legId === 'mechWalkers') && Math.abs(dx) < 120 && Math.abs(dy) < 22 && Math.random() < 0.015) {
      e.vz = 13.5; e.vx = Math.sign(dx) * 4.5;
    }

    if (Math.abs(dx) > stopDist || Math.abs(dy) > 18) {
      e.vx = Math.abs(dx) > stopDist ? Math.sign(dx) * spd : 0;
      e.vy = Math.abs(dy) > 18 ? Math.sign(dy) * (spd * 0.75) : 0;
      e.x = Math.max(cameraX + 35, Math.min(zoneLockX - 35, e.x + e.vx));
      e.y = Math.max(245, Math.min(495, e.y + e.vy));
    } else {
      e.vx = 0; e.vy = 0;
      if (e.attackCooldown <= 0 && Math.random() < (e.isBoss ? 0.065 : 0.04) * (window.Game.Settings ? window.Game.Settings.get().aggro : 1)) triggerAttack(e);
    }
  });

  enemies = enemies.filter(e => e.hp > 0);

  if (window.Game.mode === 'arena' && enemies.length === 0 && !(window.Game.Flight && (window.Game.Flight.active || window.Game.Flight.preparing))) {
    if (zoneIndex < LAST_ZONE) {
      zoneIndex++; zoneLockX = (zoneIndex + 1) * 960;
      addPopup(cameraX + canvas.width / 2, 180, `ZONE ${zoneIndex}/${ZONES} CLEAR! MOVE RIGHT ->`, '#00e676');
      if (zoneIndex === LAST_ZONE) addPopup(cameraX + canvas.width / 2, 210, 'FINAL ZONE AHEAD!', '#ff4081');
      if (window.Game.Sound) window.Game.Sound.powerup();
      spawnZoneEnemies(zoneIndex);
    } else {
      wave++;
      squad.forEach(p => {
        if (p.downed) { p.downed = false; p.hp = Math.round(p.maxHp * 0.5); }
        else if (p.hp > 0) p.hp = Math.min(p.maxHp, p.hp + 35);
      });
      window.Game.Sound.powerup();
      addPopup(cameraX + canvas.width / 2, 250, 'SQUAD REPAIRED +35', '#ffd740');
      if (window.Game.Flight) { wave--; window.Game.Flight.prepare(wave + 1); } else setupLevel(wave);   // the level number ticks over at lift-off
    }
  }

  const avgX = livingSquad.reduce((sum, p) => sum + p.x, 0) / livingSquad.length;
  const targetCam = Math.max(cameraX, Math.min(zoneLockX - canvas.width, avgX - 340));
  cameraX += (targetCam - cameraX) * 0.1;
}

function updateIncomingMissiles(time) {
  if (window.Game.mode !== 'arena') return;
  if (window.Game.Flight && window.Game.Flight.preparing) return;
  missileTimer--;
  if (missileTimer <= 0) {
    missileTimer = Math.max(320, 620 - wave * 35);
    const living = squad.filter(p => p.hp > 0 && !p.downed);
    if (living.length > 0) {
      const target = living[Math.floor(Math.random() * living.length)];
      const fromRight = Math.random() < 0.7;
      incomingMissiles.push({ x: fromRight ? cameraX + canvas.width + 60 : cameraX - 60, y: target.y, vx: fromRight ? -9.5 : 9.5, warn: 85 });
      window.Game.Sound.missileWarn();
    }
  }

  for (let i = incomingMissiles.length - 1; i >= 0; i--) {
    const m = incomingMissiles[i];
    if (m.warn > 0) {
      m.warn--;
      const wx = m.vx < 0 ? canvas.width - 55 : 55;
      ctx.fillStyle = Math.floor(time / 120) % 2 === 0 ? '#ff5252' : '#ffd740';
      ctx.font = 'bold 12px monospace'; ctx.textAlign = 'center';
      ctx.fillText('! MISSILE !', wx, m.y - 34); ctx.fillRect(wx - 16, m.y - 26, 32, 4);
      continue;
    }
    m.x += m.vx;
    const sx = m.x - cameraX;
    ctx.fillStyle = '#ff5252'; ctx.strokeStyle = '#ffd740'; ctx.lineWidth = 2;
    ctx.fillRect(sx - 18, m.y - 44, 36, 10); ctx.strokeRect(sx - 18, m.y - 44, 36, 10);
    addSparks(m.x - Math.sign(m.vx) * 20, m.y - 39, '#ffd740', 1);

    let hit = false;
    for (const p of squad) {
      if (!p.downed && p.hp > 0 && p.z < 24 && !p.crouching && (p.somersaultTimer || 0) <= 0 && Math.abs(p.x - m.x) < 26 && Math.abs(p.y - m.y) < 26) {
        window.Game.Sound.boom(); addSparks(m.x, m.y - 35, '#ff5252', 24);
        damageFighter(p, 26, Math.sign(m.vx) * 24, '#ff5252'); hit = true; break;
      }
    }
    if (hit || sx < -100 || sx > canvas.width + 100) incomingMissiles.splice(i, 1);
  }
}

function updateProjectilesAndFx(time) {
  const Items = window.Game.Items;
  barrels.forEach(b => Items.drawTNT(b, time));
  // Items held overhead by players
  squad.forEach(p => Items.drawHeldItem(p, time));
  droppedLimbs.forEach(dl => Items.drawDroppedLimb(dl, time));

  for (let i = projectiles.length - 1; i >= 0; i--) {
    const pr = projectiles[i];
    pr.x += pr.vx;
    if (pr.vy) pr.y += pr.vy;
    if (pr.gravity) pr.vy += pr.gravity;
    if (pr.kind === 'balloon') pr.y += Math.sin(time * 0.02 + i) * 1.8;
    pr.life--;

    const sx = pr.x - cameraX;
    ctx.save(); ctx.translate(sx, pr.y);
    if (pr.kind === 'flame') {
      Items.drawFlame(pr);
    } else if (pr.kind === 'thrownBarrel' || pr.kind === 'thrownCrate') {
      ctx.restore(); ctx.save();
      Items.drawItemSprite(pr.kind === 'thrownBarrel' ? null : pr.itemData, sx, pr.y, time, time * 0.012 * Math.sign(pr.vx || 1));
      ctx.translate(sx, pr.y);
    } else if (pr.kind === 'laser') {
      const pulseW = 28 + Math.sin(time * 0.08) * 6;
      ctx.shadowColor = '#00e5ff'; ctx.shadowBlur = 12;
      ctx.fillStyle = '#00e5ff'; ctx.fillRect(-pulseW / 2, -3, pulseW, 6); ctx.shadowBlur = 0;
      ctx.fillStyle = '#ffffff'; ctx.fillRect(-pulseW / 2 + 3, -1.5, pulseW - 6, 3);
    } else if (pr.kind === 'star') {
      ctx.rotate(time * 0.025);
      ctx.fillStyle = '#ffd740'; ctx.fillRect(-7, -7, 14, 14);
      ctx.strokeStyle = '#ff4081'; ctx.strokeRect(-7, -7, 14, 14);
    } else {
      ctx.fillStyle = '#00e5ff'; ctx.beginPath(); ctx.ellipse(0, 0, 10, 12, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#ffffff'; ctx.stroke();
    }
    ctx.restore();

    let hit = false;
    for (let bi = barrels.length - 1; bi >= 0; bi--) {
      if (Math.abs(barrels[bi].x - pr.x) < 24 && Math.abs((barrels[bi].y - 18) - pr.y) < 30) {
        detonateBarrel(bi, pr.owner); hit = true; break;
      }
    }
    if (!hit && window.Game.Props && window.Game.Props.hitPoint(pr.x, pr.y + 42, 42, pr.kind === 'flame' ? Math.ceil(pr.dmg / 3) : pr.dmg, pr.owner)) {
      hit = true;
      if (pr.kind === 'thrownBarrel') {
        window.Game.Sound.boom(); shakeTimer = 14; addSparks(pr.x, pr.y, '#ff5252', 32);
        (pr.owner ? foesOf(pr.owner) : enemies).forEach(e => { if (e.hp > 0 && Math.hypot(e.x - pr.x, e.y - pr.y) < 135) damageFighter(e, 52, Math.sign(pr.vx) * 28, '#ff5252', pr.owner); });
      }
    }
    if (!hit) {
      const targets = pr.owner ? foesOf(pr.owner) : (pr.fromSquad ? enemies : squad);
      for (const t of targets) {
        if (!t.downed && t.hp > 0 && !(t.crouching && pr.isHigh) && (t.somersaultTimer || 0) <= 0 && Math.abs(t.x - pr.x) < (t.isBoss ? 42 : 28) && Math.abs((t.y - (t.z || 0) - 42) - pr.y) < (t.isBoss ? 56 : 36)) {
          if (pr.kind === 'thrownBarrel') {
            window.Game.Sound.boom(); shakeTimer = 14; addSparks(pr.x, pr.y, '#ff5252', 32);
            (pr.owner ? foesOf(pr.owner) : enemies).forEach(e => { if (e.hp > 0 && Math.hypot(e.x - pr.x, e.y - pr.y) < 135) damageFighter(e, 52, Math.sign(pr.vx) * 28, '#ff5252', pr.owner); });
          } else {
            damageFighter(t, pr.dmg, Math.sign(pr.vx) * 12, pr.color, pr.owner);
            if (pr.kind === 'flame') t.burnT = 45;
          }
          hit = true; break;
        }
      }
    }
    if (hit || pr.life <= 0 || sx < -60 || sx > canvas.width + 60) projectiles.splice(i, 1);
  }

  powerups.forEach(pu => Items.drawPowerup(pu, time));
  if (window.Game.Props) window.Game.Props.drawDebris();
  Items.drawSparks();

  ctx.textAlign = 'center'; ctx.lineJoin = 'round';
  for (let i = popups.length - 1; i >= 0; i--) {
    const p = popups[i]; p.y -= p.cls === 'dmg' ? 0.7 : 0.9; p.life--;
    ctx.globalAlpha = Math.min(1, p.life / 15);
    const sz = p.cls === 'dmg' ? 12 + (p.pop > 0 ? p.pop-- * 0.7 : 0) : (p.cls === 'hint' ? 11 : 14);
    ctx.font = `bold ${sz.toFixed(1)}px monospace`;
    ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(8,6,16,0.9)'; ctx.strokeText(p.text, p.x - cameraX, p.y);   // dark outline: readable on any background
    ctx.fillStyle = p.color; ctx.fillText(p.text, p.x - cameraX, p.y);
    ctx.globalAlpha = 1;
    if (p.life <= 0) popups.splice(i, 1);
  }
}

const LEADERBOARD_KEY = 'labSPS88_topScores';
function getLeaderboard() {
  try { const raw = JSON.parse(localStorage.getItem(LEADERBOARD_KEY)); return Array.isArray(raw) ? raw : new Array(); } catch (e) { return new Array(); }
}
function renderLeaderboardBanner() {
  const box = document.getElementById('leaderboardBox');
  const list = getLeaderboard();
  if (!box || list.length === 0) return;
  box.innerHTML = 'ARCADE TOP 5: ' + list.map((r, i) => `#${i + 1} ${r.mvp || 'SQUAD'} — ${r.score || 0} PTS (LVL ${r.wave || 1})`).join(' &nbsp;|&nbsp; ');
}
function recordRunToLeaderboard() {
  if (scoreSavedThisRun || teamScore <= 0 || window.Game.mode === 'practice') return;
  scoreSavedThisRun = true;
  try {
    const sorted = squad.slice().sort((a, b) => (b.points || 0) - (a.points || 0));
    const mvpBot = sorted.at(0);
    const mvpLabel = mvpBot ? `${mvpBot.label}(${mvpBot.points || 0})` : 'SQUAD';
    const list = getLeaderboard();
    list.push({ mvp: mvpLabel, score: teamScore, wave });
    list.sort((a, b) => (b.score || 0) - (a.score || 0));
    localStorage.setItem(LEADERBOARD_KEY, JSON.stringify(list.slice(0, 5)));
    renderLeaderboardBanner();
  } catch (e) {}
}

function drawHud(time) {
  const cardW = 215;
  squad.forEach((p, idx) => {
    const hx = 16 + idx * (cardW + 14);
    ctx.fillStyle = 'rgba(13, 11, 26, 0.85)';
    ctx.strokeStyle = p.downed ? '#ffd740' : (p.hp > 0 ? p.neonColor : '#555');
    ctx.lineWidth = 2; ctx.fillRect(hx, 10, cardW, 46); ctx.strokeRect(hx, 10, cardW, 46);

    ctx.fillStyle = p.neonColor; ctx.font = 'bold 11px monospace'; ctx.textAlign = 'left';
    const livesTag = `x${p.lives ?? 0}`;
    ctx.fillText(p.downed ? `${p.label} ${livesTag} | DOWN!` : `${p.label} ${livesTag} | ${p.armId.toUpperCase()}`, hx + 8, 24);
    ctx.textAlign = 'right'; ctx.fillStyle = '#ffd740';
    ctx.fillText(`${p.points || 0} PTS`, hx + cardW - 8, 24);

    ctx.fillStyle = '#1f1638'; ctx.fillRect(hx + 8, 32, cardW - 16, 14);
    ctx.fillStyle = p.downed ? '#ffd740' : (p.hp > 45 ? p.neonColor : '#ff4081');
    const ratio = p.downed ? (p.reviveTimer / 600) : Math.max(0, p.hp / p.maxHp);
    ctx.fillRect(hx + 8, 32, (cardW - 16) * ratio, 14);
    // SPECIAL meter
    const spc = Math.min(100, p.specialCharge || 0);
    ctx.fillStyle = '#1f1638'; ctx.fillRect(hx + 8, 48, cardW - 16, 5);
    ctx.fillStyle = spc >= 100 ? (Math.floor(time / 150) % 2 ? '#ffd740' : '#ffffff') : '#b388ff';
    ctx.fillRect(hx + 8, 48, (cardW - 16) * spc / 100, 5);
    if (spc >= 100 && window.Game.Specials) {
      ctx.fillStyle = '#ffd740'; ctx.font = 'bold 8px monospace'; ctx.textAlign = 'right';
      ctx.fillText(window.Game.Specials.describe(p).name + ' READY', hx + cardW - 8, 46);
    }
  });

  ctx.fillStyle = 'rgba(13, 11, 26, 0.85)'; ctx.fillRect(16, 62, 220, 18);
  ctx.fillStyle = overdriveCharge >= 100 ? '#ffd740' : '#7c4dff';
  ctx.fillRect(16, 62, 220 * (overdriveCharge / 100), 18);
  ctx.strokeStyle = '#00e5ff'; ctx.strokeRect(16, 62, 220, 18);
  ctx.fillStyle = '#ffffff'; ctx.font = 'bold 10px monospace'; ctx.textAlign = 'center';
  ctx.fillText(overdriveCharge >= 100 ? 'OVERDRIVE READY! [R3 / Q]' : `SQUAD OVERDRIVE: ${overdriveCharge}%`, 126, 74);

  const stageNames = STAGE_NAMES;
  ctx.textAlign = 'right'; ctx.fillStyle = '#ffd740'; ctx.font = 'bold 14px monospace';
  const modeTxt = window.Game.mode === 'practice' ? 'TRAINING DOJO [START/P = PAUSE]' : `LVL ${wave} (${stageNames[stageForWave(wave)]})  //  TEAM: ${teamScore}`;
  ctx.fillText(modeTxt, canvas.width - 20, 76);

  const flying = window.Game.Flight && (window.Game.Flight.active || window.Game.Flight.preparing);
  if (window.Game.mode === 'arena' && !flying) {
    // zone tracker: one box per screen of the level, the last one is the boss/final zone
    const bw = 22, gap = 6, x0 = canvas.width - 20 - ZONES * (bw + gap) + gap, y0 = 88;
    ctx.font = 'bold 11px monospace'; ctx.textAlign = 'right'; ctx.fillStyle = '#9ad7ff';
    ctx.fillText('ZONE', x0 - 8, y0 + 11);
    for (let z = 0; z < ZONES; z++) {
      const done = z < zoneIndex, here = z === zoneIndex, x = x0 + z * (bw + gap);
      ctx.fillStyle = done ? '#00e676' : (here ? (Math.floor(time / 300) % 2 ? '#ffd740' : '#ff9100') : 'rgba(255,255,255,0.12)');
      ctx.fillRect(x, y0, bw, 14);
      ctx.strokeStyle = z === LAST_ZONE ? '#ff4081' : '#00e5ff'; ctx.lineWidth = 1.5; ctx.strokeRect(x, y0, bw, 14);
      if (z === LAST_ZONE) { ctx.fillStyle = '#14141c'; ctx.font = 'bold 10px monospace'; ctx.textAlign = 'center'; ctx.fillText('★', x + bw / 2, y0 + 11); }
    }
    // the next zone is open but the squad hasn't walked into it yet
    if (zoneIndex > 0 && cameraX < zoneIndex * 960 - 160 && Math.floor(time / 250) % 2 === 0) {
      ctx.fillStyle = '#00e676'; ctx.font = 'bold 26px monospace'; ctx.textAlign = 'right';
      ctx.fillText('GO! ==>', canvas.width - 28, 140);
    }
  }

  const boss = enemies.find(e => e.isBoss && e.hp > 0);
  if (boss) {
    ctx.fillStyle = 'rgba(13, 11, 26, 0.9)'; ctx.fillRect(230, 92, 500, 22);
    ctx.fillStyle = boss.neonColor; ctx.fillRect(230, 92, 500 * Math.max(0, boss.hp / boss.maxHp), 22);
    ctx.strokeStyle = '#ffd740'; ctx.strokeRect(230, 92, 500, 22);
    ctx.fillStyle = '#ffffff'; ctx.font = 'bold 12px monospace'; ctx.textAlign = 'center';
    ctx.fillText(`BOSS: ${boss.bossName}`, canvas.width / 2, 107);
  }

  if (squad.every(p => p.hp <= 0 && !p.downed)) {
    recordRunToLeaderboard();
    if (window.Game.Records && window.Game.Records.gameOverEntry(time)) return;
    ctx.fillStyle = 'rgba(5, 3, 13, 0.90)'; ctx.fillRect(180, 118, 600, 320);
    ctx.strokeStyle = '#ffd740'; ctx.lineWidth = 2; ctx.strokeRect(180, 118, 600, 320);
    ctx.textAlign = 'center'; ctx.fillStyle = '#ff4081'; ctx.font = 'bold 26px monospace';
    ctx.fillText('SQUAD SCRAPPED — TOP 5 LEADERBOARD', canvas.width / 2, 158);

    const top = getLeaderboard();
    ctx.font = 'bold 15px monospace';
    top.forEach((row, i) => {
      ctx.fillStyle = i === 0 ? '#ffd740' : '#00e5ff';
      ctx.fillText(`#${i + 1}   ${row.mvp || 'SQUAD'}   —   ${row.score || 0} PTS   (LEVEL ${row.wave || 1})`, canvas.width / 2, 198 + i * 30);
    });

    ctx.fillStyle = '#00e676'; ctx.font = 'bold 15px monospace';
    ctx.fillText('PRESS [A] / [SPACE] TO CONTINUE THIS LEVEL!', canvas.width / 2, 378);
    ctx.fillStyle = '#ffd740'; ctx.font = 'bold 13px monospace';
    ctx.fillText('PRESS [Y] / [ESC] TO RETURN TO HANGAR', canvas.width / 2, 412);

    let wantContinue = false; let wantHangar = false;
    for (let s = 0; s < 4; s++) {
      const inp = window.Game.readSlotInput(s);
      if (inp.kick || inp.attack) wantContinue = true;
      if (inp.jump) wantHangar = true;
    }

    if (wantContinue) {
      teamScore = 0; scoreSavedThisRun = false; window.Game.Sound.powerup();
      squad.forEach((p, idx) => {
        p.lives = Math.max(1, Math.round((window.Game.Settings && window.Game.Settings.get().lives) || 3)); p.hp = p.maxHp; p.downed = false; p.legId = 'cyber';
        p.z = 160; p.vz = 0; p.x = cameraX + 140 + (idx % 2) * 70; p.invulnTimer = 180;
      });
      addPopup(cameraX + canvas.width / 2, 180, 'ARCADE CONTINUE! SQUAD DEPLOYED!', '#00e676');
    } else if (wantHangar) {
      const overlay = document.getElementById('hangarOverlay');
      if (overlay) { overlay.style.display = 'flex'; window.Game.mode = 'hangar'; if (window.Game.Sound) window.Game.Sound.stopMusic(); }
    }
  }
}

function handlePauseMenu() {
  ctx.fillStyle = 'rgba(5, 3, 13, 0.86)'; ctx.fillRect(260, 140, 440, 300);
  ctx.strokeStyle = '#00e5ff'; ctx.lineWidth = 3; ctx.strokeRect(260, 140, 440, 300);
  ctx.textAlign = 'center'; ctx.fillStyle = '#ffd740'; ctx.font = 'bold 28px monospace';
  ctx.fillText('GAME PAUSED', canvas.width / 2, 188);
  const lvlCode = window.Game.mode === 'arena' && window.Game.Passwords ? window.Game.Passwords.codeFor(wave) : null;
  if (lvlCode) { ctx.font = 'bold 11px monospace'; ctx.fillStyle = '#6f7a8a'; ctx.fillText(`LEVEL ${wave} PASSWORD:  ${lvlCode.split('').join(' ')}`, canvas.width / 2, 208); }

  const opts = new Array('RESUME GAME', 'CONTROLS & SETTINGS', 'TOGGLE FULLSCREEN', 'BAIL FROM SQUAD', 'QUIT TO HANGAR');
  opts.forEach((label, idx) => {
    const sel = idx === pauseSelection;
    ctx.fillStyle = sel ? '#00e676' : (idx === 3 ? '#ff9100' : '#ffffff');
    ctx.font = sel ? 'bold 18px monospace' : 'bold 15px monospace';
    ctx.fillText(sel ? `> ${label} <` : label, canvas.width / 2, 238 + idx * 42);
  });
  ctx.font = 'bold 10px monospace';
  if (window._bailNote && performance.now() < window._bailNote.until) { ctx.fillStyle = '#ff4081'; ctx.fillText(window._bailNote.text, canvas.width / 2, 428); }
  else if (pauseSelection === 3) { ctx.fillStyle = '#9ad7ff'; ctx.fillText('WHOEVER PICKS THIS LEAVES  ·  START TO REJOIN', canvas.width / 2, 428); }

  if (window.Game.settingsOpen) return; // controls menu is on top
  const nOpts = opts.length;
  // each player's up/down is tracked on its own, so one drifting stick can't lock the menu for everyone
  const nav = window._pauseNav || (window._pauseNav = [0, 1, 2, 3].map(() => ({ dir: 0, held: 0 })));
  const readDir = my => my < -0.5 ? -1 : (my > 0.5 ? 1 : 0);
  if (window._pauseJustOpened) {
    window._pauseJustOpened = false;
    // anything already held when you paused is ignored until it's let go
    for (let s = 0; s < 4; s++) { const d = readDir(window.Game.readSlotInput(s).my); nav[s].dir = d; nav[s].held = d ? -9999 : 0; }
    return;
  }
  let choose = false;
  for (let s = 0; s < 4; s++) {
    const inp = window.Game.readSlotInput(s);
    const d = readDir(inp.my);
    const n = nav[s];
    if (d === 0) { n.dir = 0; n.held = 0; }
    else if (d !== n.dir) { n.dir = d; n.held = 0; pauseSelection = (pauseSelection + d + nOpts) % nOpts; window.Game.Sound.melee(); }
    else if (n.held >= 0) { n.held++; if (n.held > 22 && n.held % 8 === 0) pauseSelection = (pauseSelection + d + nOpts) % nOpts; } // hold to scroll
    if ((inp.kick || inp.attack || inp.jump || inp.grab) && !choose) { choose = true; window._pauseChooser = s; }
  }
  // mouse: hover to highlight, click to pick
  if (window._pauseMouse) {
    const m = window._pauseMouse;
    if (m.x > 260 && m.x < 700) opts.forEach((_, idx) => { const y = 238 + idx * 42; if (m.y > y - 26 && m.y < y + 14) { pauseSelection = idx; if (m.click) { choose = true; window._pauseChooser = window._pauseSlot || 0; } } });
    m.click = false;
  }
  for (let s = 0; s < 1; s++) {
    if (choose) {
      if (pauseSelection === 0) isPaused = false;
      else if (pauseSelection === 1 && window.Game.openControls) window.Game.openControls();
      else if (pauseSelection === 2 && typeof toggleFull === 'function') toggleFull();
      else if (pauseSelection === 3) {
        const r = window.Game.Join ? window.Game.Join.bail(window._pauseChooser ?? window._pauseSlot ?? 0) : null;
        if (r && r.ok) isPaused = false;
        else window._bailNote = { text: (r && r.why) || "CAN'T BAIL RIGHT NOW", until: performance.now() + 2500 };
      }
      else if (pauseSelection === 4) {
        isPaused = false;
        const overlay = document.getElementById('hangarOverlay');
        if (overlay) { overlay.style.display = 'flex'; window.Game.mode = 'hangar'; if (window.Game.Sound) window.Game.Sound.stopMusic(); }
      }
      return;
    }
  }
}

// mouse support for the canvas pause menu
(function () {
  const toCanvas = e => { const r = canvas.getBoundingClientRect(); return { x: (e.clientX - r.left) * canvas.width / r.width, y: (e.clientY - r.top) * canvas.height / r.height }; };
  canvas.addEventListener('mousemove', e => { if (isPaused) window._pauseMouse = Object.assign(window._pauseMouse || {}, toCanvas(e)); });
  canvas.addEventListener('mousedown', e => { if (isPaused) window._pauseMouse = Object.assign(toCanvas(e), { click: true }); });
})();

function gameLoop(time) {
  if (window.Game.Input) window.Game.Input.newFrame(); // read every pad/key ONCE per frame
  ctx.save();
  if (shakeTimer > 0 && !isPaused) { shakeTimer--; ctx.translate((Math.random() - 0.5) * 7, (Math.random() - 0.5) * 7); }
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  drawArenaBg(time);

  if (window.Game.mode === 'hangar') {
    if (window.Game.drawHangarPreviews) window.Game.drawHangarPreviews(time);
  } else {
    for (let s = 0; s < 4; s++) {
      if (window.Game.settingsOpen || window.Game.joinOpen) break;
      if (window.Game.readSlotInput(s).pause && !isPaused && window.Game.Join && window.Game.Join.rejoin(s)) break;   // START from a player who bailed = come back
      if (window.Game.readSlotInput(s).pause) { isPaused = !isPaused; pauseSelection = 0; window._pauseJustOpened = true; window._pauseSlot = s; break; }
    }
    if (window.Game.Trail && window.Game.Trail.active && window.Game.mode === 'arena') {   // the Coastal Trail dirtbike race has the screen
      window.Game.Trail.frame(time);
      if (isPaused && !window.Game.joinOpen) handlePauseMenu();
      ctx.restore(); requestAnimationFrame(gameLoop); return;
    }
    if (window.Game.joinOpen && window.Game.drawHangarPreviews) window.Game.drawHangarPreviews(time);   // robot select open mid-match
    drawHazards(time);
    const Levels = window.Game.Levels;
    if (Levels) Levels.drawUnder(time);
    if (window.Game.mode === 'battle' && window.Game.Battle) window.Game.Battle.drawUnder(time);
    const Ult = (window.Game.mode === 'battle' || window.Game.mode === 'arena') ? window.Game.Ultimate : null;
    if (!isPaused && Ult) Ult.update(time);
    const ultFrozen = !!(Ult && Ult.frozen());
    if (!isPaused && !ultFrozen) {
      if (Levels) Levels.beforeUpdate();
      if (window.Game.Skates) window.Game.Skates.before();
      updateSquad();
      updateEnemiesAndScroll();
      if (window.Game.Skates) window.Game.Skates.after();
      if (Levels) Levels.update(time);
      if (window.Game.Specials) window.Game.Specials.update();
      if (window.Game.Saw) window.Game.Saw.update();
      if (window.Game.mode === 'battle' && window.Game.Battle) window.Game.Battle.update(time);
      if (window.Game.Flight) window.Game.Flight.update();
      updateIncomingMissiles(time);
    }
    const all = new Array(...squad, ...enemies).filter(f => f.hp > 0 || f.downed);
    const Props = window.Game.Props;
    if (Props && !isPaused && !ultFrozen) Props.collide(all);
    const drawables = all.concat(Props ? Props.list().map(p => ({ prop: p, y: p.y })) : []);
    // riders draw just after their host so they sit on top
    drawables.sort((a, b) => (a.y + (a.ridingTarget ? 0.5 : 0)) - (b.y + (b.ridingTarget ? 0.5 : 0)));
    const Fl = window.Game.Flight;
    drawables.forEach(f => {
      if (f.prop) return Props.drawProp(f.prop, time);
      if (f.isDrone && Fl) return Fl.drawDrone(f, time);
      if ((f.jetpack || f.legId === 'jetBoots') && Fl) Fl.drawJetpack(f, time);
      drawCyborg(f, time, 1, false);
    });
    if (window.Game.Specials) window.Game.Specials.draw(time);
    if (!isPaused && !(Ult && Ult.hideWorldFx())) updateProjectilesAndFx(time);
    if (window.Game.Scenery) window.Game.Scenery.drawForeground(time);
    window.Game.Items.drawScreenFx();
    if (window.Game.mode === 'battle' && window.Game.Battle) window.Game.Battle.drawHud(time); else drawHud(time);
    if (Ult) Ult.draw(time);
    if (isPaused && !window.Game.joinOpen) handlePauseMenu();
  }

  ctx.restore();
  requestAnimationFrame(gameLoop);
}

renderLeaderboardBanner();
requestAnimationFrame(gameLoop);

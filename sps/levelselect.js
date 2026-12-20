// =========================================================
// LEVELSELECT.JS - unlockable level select
// * Beat a level (reach its jetpack rack / trip) and the NEXT level unlocks.
//   Beaten levels get a check mark. Saved in this browser.
// * The COASTAL TRAIL race gets its own tile once you've reached it.
// * CONTINUE jumps straight to the furthest level you've unlocked.
// * Passwords unlock their level too. Cheat password ALL unlocks everything.
// Load AFTER game.js, flight.js, trail.js and passwords.js.
// =========================================================
window.Game = window.Game || {};

window.Game.LevelSelect = (function () {
  const KEY = 'labSPS_unlocks_v1';
  const COUNT = () => (window.Game.STAGE_ORDER ? window.Game.STAGE_ORDER.length : 9);
  let save = { max: 1, beat: 0, race: false, chase: false, trial: false };
  try { const d = JSON.parse(localStorage.getItem(KEY)); if (d && d.max) save = { ...save, ...d }; } catch (e) {}
  const store = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch (e) {} label(); };

  const stageName = lvl => {
    const i = window.Game.STAGE_ORDER ? window.Game.STAGE_ORDER[lvl - 1] : lvl - 1;
    return (typeof STAGE_NAMES !== 'undefined' && STAGE_NAMES[i]) || `LEVEL ${lvl}`;
  };
  const chaseWave = () => { for (let w = 1; w <= COUNT(); w++) if (window.Game.Trail && window.Game.Trail.isChaseLevel && window.Game.Trail.isChaseLevel(w)) return w; return 0; };
  const raceWave = () => { for (let w = 2; w <= COUNT(); w++) if (window.Game.Trail && window.Game.Trail.isTrip(w)) return w; return 0; };

  function unlock(lvl) {
    const n = COUNT();
    const before = save.max;
    save.max = Math.max(save.max, Math.min(n, lvl));
    save.beat = Math.max(save.beat, Math.min(n, lvl - 1));
    store();
    return save.max > before;
  }
  function unlockAll() { save = { max: COUNT(), beat: save.beat, race: true, chase: true, trial: true }; store(); }
  // MOON TRIALS opens once the Colossus (boss of the chase level) is beaten - beating the game covers that too
  const trialOpen = () => save.trial || (chaseWave() > 0 && save.beat >= chaseWave());

  // beating a level = the game heading off to the next one
  const F = window.Game.Flight;
  if (F && F.prepare) {
    const basePrep = F.prepare;
    F.prepare = function (nextWave) {
      if (window.Game.mode === 'arena') {
        const fresh = unlock(nextWave);
        if (window.Game.Trail && window.Game.Trail.isTrip(nextWave) && !save.race) { save.race = true; store(); }
        if (fresh && nextWave <= COUNT()) addPopup(cameraX + canvas.width / 2, 150, `LEVEL ${nextWave} UNLOCKED IN LEVEL SELECT!`, '#76ff03');
      }
      return basePrep.apply(this, arguments);
    };
  }

  // reaching the Colossus chase unlocks its tile
  const Tr = window.Game.Trail;
  if (Tr && Tr.startChase) {
    const baseChase = Tr.startChase;
    Tr.startChase = function () { if (window.Game.mode === 'arena' && !save.chase) { save.chase = true; store(); } return baseChase.apply(this, arguments); };
  }

  // ---------------- starting from the menu ----------------
  function begin(lvl) {
    hide();
    const ov = document.getElementById('hangarOverlay'); if (ov) ov.style.display = 'none';
    window.Game.deploySquad(false);
    if (lvl > 1) { wave = lvl; setupLevel(wave); }
    addPopup(cameraX + canvas.width / 2, 180, `LEVEL ${lvl} — ${stageName(lvl)}`, '#ffd740');
  }
  function beginRace() {
    const rw = raceWave(); if (!rw) return;
    hide();
    const ov = document.getElementById('hangarOverlay'); if (ov) ov.style.display = 'none';
    window.Game.deploySquad(false);
    wave = rw - 1; setupLevel(wave);         // the race runs from the level before into the next one
    wave = rw;
    window.Game.Trail.start(rw);
  }

  function beginChase() {
    const cw = chaseWave(); if (!cw) return;
    hide();
    const ov = document.getElementById('hangarOverlay'); if (ov) ov.style.display = 'none';
    window.Game.deploySquad(false);
    wave = cw; setupLevel(wave);
    // jump to the level's boss zone, then the chase starts (beating it clears the level as normal)
    enemies = []; projectiles = [];
    zoneIndex = LAST_ZONE; cameraX = Math.max(0, levelWidth - canvas.width); zoneLockX = levelWidth;
    squad.forEach((p, i) => { p.x = cameraX + 160 + (i % 2) * 70; p.y = 300 + i * 45; });
    window.Game.Trail.startChase();
  }

  function beginTrial() {
    if (!window.Game.Trail || !window.Game.Trail.startTrial) return;
    hide();
    const ov = document.getElementById('hangarOverlay'); if (ov) ov.style.display = 'none';
    window.Game.deploySquad(false);
    enemies = []; projectiles = [];
    window.Game.Trail.startTrial();
  }

  // ---------------- the menu ----------------
  const css = document.createElement('style');
  css.textContent = `
    #lsModal { display:none; position:absolute; inset:0; z-index:47; background:rgba(5,3,13,0.86); align-items:center; justify-content:center; font-family:'Courier New', monospace; }
    #lsModal .box { background:linear-gradient(180deg, #120a2a, #05030d); border:3px solid #00e5ff; box-shadow:0 0 30px rgba(0,229,255,0.3); padding:16px 22px 14px; color:#fff; width:min(860px, 92vw); text-align:center; }
    #lsModal h2 { margin:0 0 4px; color:#00e5ff; letter-spacing:6px; font-size:24px; text-shadow:3px 3px 0 #ff4081; }
    #lsModal .sub { color:#9fb0c8; font-size:11px; letter-spacing:2px; margin-bottom:10px; }
    #lsModal .grid { display:grid; grid-template-columns:repeat(4, 1fr); gap:8px; margin:8px 0 10px; }
    #lsModal button.tile { padding:10px 4px 8px; min-height:74px; border:2px solid #3a3f55; background:rgba(20,14,40,0.9); color:#fff; font-family:inherit; cursor:pointer; position:relative; }
    #lsModal button.tile .n { font-size:11px; color:#9fb0c8; letter-spacing:2px; }
    #lsModal button.tile .nm { font-size:13px; font-weight:bold; margin-top:4px; line-height:1.15; }
    #lsModal button.tile .ck { position:absolute; top:3px; right:6px; color:#76ff03; font-size:14px; }
    #lsModal button.tile.open:hover, #lsModal button.tile.open.padFocus { border-color:#ffd740; background:#2a1a4a; }
    #lsModal button.tile.locked { color:#4a4f60; cursor:default; border-style:dashed; }
    #lsModal button.tile.race { border-color:#ff9100; }
    #lsModal .row { display:flex; gap:12px; justify-content:center; }
    #lsModal .row button { padding:9px 18px; font-size:14px; }
    #lsBtn { padding:10px 14px; font-size:12px; border-color:#76ff03; color:#76ff03; }
  `;
  document.head.appendChild(css);
  const modal = document.createElement('div');
  modal.id = 'lsModal';
  (document.getElementById('gameContainer') || document.body).appendChild(modal);

  function render() {
    const n = COUNT(), rw = raceWave();
    let tiles = '';
    for (let l = 1; l <= n; l++) {
      const open = l <= save.max, beat = l <= save.beat;
      tiles += open
        ? `<button class="tile open" data-lvl="${l}"><div class="n">LEVEL ${l}</div><div class="nm">${stageName(l)}</div>${beat ? '<span class="ck">✔</span>' : ''}</button>`
        : `<button class="tile locked" data-locked="1"><div class="n">LEVEL ${l}</div><div class="nm">🔒 ???</div></button>`;
    }
    if (rw) tiles += save.race
      ? `<button class="tile open race" data-race="1"><div class="n" style="color:#ff9100">BONUS RACE</div><div class="nm">🏍 COASTAL TRAIL</div></button>`
      : `<button class="tile locked" data-locked="1"><div class="n">BONUS RACE</div><div class="nm">🔒 ???</div></button>`;
    if (window.Game.Trail && window.Game.Trail.startTrial) tiles += trialOpen()
      ? `<button class="tile open race" data-trial="1" style="border-color:#b388ff"><div class="n" style="color:#b388ff">BONUS TRACK</div><div class="nm">🌙 MOON TRIALS</div></button>`
      : `<button class="tile locked" data-locked="1"><div class="n">BONUS TRACK</div><div class="nm">🔒 BEAT THE COLOSSUS</div></button>`;
    if (chaseWave()) tiles += save.chase
      ? `<button class="tile open race" data-chase="1"><div class="n" style="color:#ff4081">BOSS CHASE</div><div class="nm">🏍 COLOSSUS OVERLORD</div></button>`
      : `<button class="tile locked" data-locked="1"><div class="n">BOSS CHASE</div><div class="nm">🔒 ???</div></button>`;
    modal.innerHTML = `<div class="box">
      <h2>LEVEL SELECT</h2>
      <div class="sub">BEAT A LEVEL TO UNLOCK THE NEXT ONE · ${save.max} / ${n} UNLOCKED</div>
      <div class="grid">${tiles}</div>
      <div class="row">
        <button class="cyberBtn" data-cont="1" style="border-color:#76ff03;color:#76ff03;">CONTINUE ▸ LEVEL ${save.max} — ${stageName(save.max)}</button>
        <button class="cyberBtn" data-close="1">BACK</button>
      </div></div>`;
  }
  function show() { render(); modal.style.display = 'flex'; }
  function hide() { modal.style.display = 'none'; }
  modal.addEventListener('click', e => {
    const t = e.target.closest('button'); if (!t) return;
    if (t.dataset.lvl) begin(+t.dataset.lvl);
    else if (t.dataset.race) beginRace();
    else if (t.dataset.chase) beginChase();
    else if (t.dataset.trial) beginTrial();
    else if (t.dataset.cont) begin(save.max);
    else if (t.dataset.close) hide();
    else if (t.dataset.locked && window.Game.Sound && window.Game.Sound.melee) window.Game.Sound.melee();
  });
  addEventListener('keydown', e => { if (modal.style.display === 'flex' && e.key === 'Escape') { e.stopPropagation(); hide(); } }, true);

  function label() {
    const b = document.getElementById('lsBtn');
    if (b) b.textContent = `LEVEL SELECT ${save.max}/${COUNT()}`;
  }
  (function addButton() {
    const dep = document.getElementById('deployBtn');
    if (!dep || document.getElementById('lsBtn')) return;
    const b = document.createElement('button');
    b.id = 'lsBtn'; b.className = 'cyberBtn';
    b.addEventListener('click', show);
    dep.parentNode.insertBefore(b, dep.nextSibling);
    label();
  })();

  return { unlock, unlockAll, show, hide, get save() { return { ...save }; } };
})();

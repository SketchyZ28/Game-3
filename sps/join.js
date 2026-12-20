// =========================================================
// JOIN.JS - drop-in / drop-out players
// * A HUMAN slot with nobody controlling it (no controller, and none of its keys pressed yet) plays as a CPU,
//   so you never haul a frozen teammate through a level. The moment its controller or keys are used, it's yours.
// * Plug in (or wake up) a new controller mid-game: the game pauses and opens the robot select screen.
//   Everyone can re-pick robots and HUMAN / CPU / OFF. RESUME keeps score, level, zone, lives and positions.
// Load LAST (after padnav.js).
// =========================================================
window.Game = window.Game || {};

window.Game.Join = (function () {
  const cat = () => window.Game.Catalog;
  const slotMode = i => { const s = window.Game.SquadSlots[i]; return s ? cat().modes[s.modeIdx] : 'OFF'; };
  const inMatch = () => ['arena', 'battle', 'practice'].includes(window.Game.mode);

  // ---------- who is actually being controlled ----------
  const keysUsed = [false, false, false, false];
  window.addEventListener('keydown', e => {
    const In = window.Game.Input; if (!In || !In.cfg) return;
    In.cfg().forEach((c, i) => { if (c && c.keys && Object.values(c.keys).includes(e.code)) keysUsed[i] = true; });
  }, true);
  function controlled(slot) {
    const st = window.Game.readSlotInput ? window.Game.readSlotInput(slot) : null;
    return !!(st && st.hasPad) || keysUsed[slot];
  }

  function syncControl() {
    squad.forEach(f => {
      if (!(f.slot >= 0)) return;
      if (slotMode(f.slot) !== 'HUMAN') { f.autoCpu = false; return; }
      const auto = !controlled(f.slot);
      if (auto !== !!f.autoCpu) {
        f.autoCpu = auto; f.isCpu = auto;
        if (!auto && inMatch()) addPopup(f.x, f.y - (f.z || 0) - 120, `${f.label} JOINED!`, f.neonColor || '#00e676');
      }
    });
  }

  // ---------- new controller -> pause + robot select ----------
  let knownPads = 0, wasInMatch = false;
  function padCount() { return typeof getValidGamepads === 'function' ? getValidGamepads().length : 0; }
  function watchPads() {
    const now = inMatch();
    const n = padCount();
    if (now && !wasInMatch) knownPads = n;                       // controllers already in use when the match started
    wasInMatch = now;
    if (!now) { knownPads = n; return; }
    if (n > knownPads && !open && !(window.Game.Ultimate && window.Game.Ultimate.state && window.Game.Ultimate.state().U)) { knownPads = n; openJoin(); }
    else if (n < knownPads) knownPads = n;
  }

  let open = false;
  const css = document.createElement('style');
  css.textContent = `
    #hangarOverlay.joinMode #deployBtn, #hangarOverlay.joinMode #practiceBtn, #hangarOverlay.joinMode #battleBtn, #hangarOverlay.joinMode #cortexBtn { display: none !important; }
    #joinBanner { display: none; text-align: center; font: bold 15px 'Courier New', monospace; color: #ffd740; letter-spacing: 2px; margin: 4px 0 2px; text-shadow: 0 0 10px #ff9100; }
    #hangarOverlay.joinMode #joinBanner { display: block; }
    #hangarOverlay.joinMode { background: rgba(5, 3, 13, 0.94) !important; }
    #joinResume { display: none; padding: 14px 44px !important; font-size: 20px !important; font-weight: bold; letter-spacing: 3px; box-shadow: 0 0 18px rgba(0,230,118,0.6); }
    #hangarOverlay.joinMode #joinResume { display: inline-block; }
  `;
  document.head.appendChild(css);

  function ensureUi() {
    const ov = document.getElementById('hangarOverlay'); if (!ov) return null;
    if (!document.getElementById('joinBanner')) {
      const grid = document.getElementById('squadGrid');
      const ban = document.createElement('div'); ban.id = 'joinBanner';
      ban.innerHTML = '🎮 NEW CHALLENGER! PICK YOUR ROBOTS — SCORE &amp; PROGRESS ARE SAFE';
      if (grid && grid.parentNode) grid.parentNode.insertBefore(ban, grid);
      const dep = document.getElementById('deployBtn');
      const res = document.createElement('button'); res.id = 'joinResume'; res.className = 'cyberBtn'; res.textContent = 'RESUME ▶';
      res.style.borderColor = '#00e676'; res.style.color = '#00e676';
      if (dep && dep.parentNode) dep.parentNode.insertBefore(res, dep); else ov.appendChild(res);
      res.addEventListener('click', resume);
    }
    return ov;
  }

  function openJoin() {
    const ov = ensureUi(); if (!ov) return;
    open = true; window.Game.joinOpen = true; window.Game.joinOpenedAt = performance.now(); isPaused = true;
    // show each slot's current robot (parts may have been swapped mid-level)
    if (window.renderHangarCards) window.renderHangarCards();
    ov.classList.add('joinMode'); ov.style.display = 'flex';
    if (window.Game.Sound && window.Game.Sound.powerup) window.Game.Sound.powerup();
  }

  // apply the (possibly changed) slots to the running match without restarting it
  function resume() {
    const ov = document.getElementById('hangarOverlay');
    const C = cat(), B = window.Game.Battle, battle = window.Game.mode === 'battle' && B && B.state;
    window.Game.SquadSlots.forEach((s, i) => {
      const mode = C.modes[s.modeIdx];
      const idx = squad.findIndex(f => f.slot === i);
      if (mode === 'OFF') { if (idx >= 0 && squad.length > 1) squad.splice(idx, 1); return; }
      const parts = { headId: C.heads[s.headIdx].id, armId: C.arms[s.armIdx].id, torsoId: C.torsos[s.torsoIdx].id, legId: C.legs[s.legIdx].id };
      const col = C.colors[s.colorIdx];
      const teamCol = battle && B.state.cfg && B.state.cfg.teams;
      let f = squad[idx];
      if (!f) {
        // a brand-new player drops in next to the team
        const ref = squad.find(q => q.hp > 0) || { x: cameraX + 200, y: 360 };
        f = createFighter({ isSquad: true, isCpu: mode === 'CPU', slot: i, label: s.label, x: Math.max(cameraX + 120, Math.min(cameraX + canvas.width - 120, ref.x + 60)), y: 290 + i * 48, ...parts, neonColor: col.hex, accentColor: col.accent });
        if (battle) {
          const cfg = B.state.cfg, lvl = (B.setup && B.setup.slots && B.setup.slots[i] && B.setup.slots[i].level) || 2;
          Object.assign(f, { team: cfg.teams ? 0 : i, stocks: cfg.rule === 'stock' ? cfg.stocks : 99, pct: 0, kos: 0, falls: 0, sds: 0, cpuLevel: lvl, specialCharge: 30, lives: 1 });
        }
        f.invulnTimer = 120; f.z = 160; f.vz = 0;
        squad.push(f);
      } else {
        Object.assign(f, parts);
        if (!teamCol) { f.neonColor = col.hex; f.accentColor = col.accent; }
        f.label = s.label;
      }
      f.isCpu = mode === 'CPU'; f.autoCpu = false;
      if (battle) { f.slotHuman = mode === 'HUMAN'; f.orig = { ...parts }; }
      f.invulnTimer = Math.max(f.invulnTimer || 0, 90);
    });
    if (ov) { ov.classList.remove('joinMode'); ov.style.display = 'none'; }
    open = false; window.Game.joinOpen = false; isPaused = false;
    knownPads = padCount();
    addPopup(cameraX + canvas.width / 2, 200, "LET'S GO!", '#00e676');
  }

  // ---------- leaving: BAIL FROM SQUAD (pause menu) ----------
  function bail(slot) {
    const f = squad.find(q => q.slot === slot);
    if (!f) return { ok: false, why: `P${slot + 1} ISN'T IN THE SQUAD` };
    const humansLeft = squad.filter(q => q !== f && q.slot >= 0 && !q.isCpu).length;
    if (!f.isCpu && humansLeft === 0) return { ok: false, why: "YOU'RE THE LAST PLAYER — PICK QUIT TO HANGAR INSTEAD" };
    const offIdx = cat().modes.indexOf('OFF');
    if (window.Game.SquadSlots[slot] && offIdx >= 0) window.Game.SquadSlots[slot].modeIdx = offIdx;
    keysUsed[slot] = false;
    if (f.ridingTarget) { f.ridingTarget.headRider = null; f.ridingTarget = null; }
    if (f.headRider) { f.headRider.ridingTarget = null; f.headRider = null; }
    squad.forEach(q => { if (q.carrying === f) q.carrying = null; });
    addSparks(f.x, f.y - (f.z || 0) - 50, f.neonColor || '#00e5ff', 26);
    addPopup(f.x, f.y - (f.z || 0) - 120, `${f.label} BAILED! SEE YA!`, f.neonColor || '#ffd740');
    if (window.Game.Sound && window.Game.Sound.jump) window.Game.Sound.jump();
    squad.splice(squad.indexOf(f), 1);
    return { ok: true };
  }
  // a player who bailed (slot OFF) can press START on their controller to come back: opens robot select
  function rejoin(i) {
    if (!inMatch() || open || slotMode(i) !== 'OFF') return false;
    const st = window.Game.readSlotInput ? window.Game.readSlotInput(i) : null;
    if (!(st && st.hasPad)) return false;
    window.Game.SquadSlots[i].modeIdx = cat().modes.indexOf('HUMAN');
    openJoin(); return true;
  }

  // run alongside the game every frame
  const baseUpd = updateSquad;
  // eslint-disable-next-line no-func-assign
  updateSquad = function () { syncControl(); return baseUpd.apply(this, arguments); };
  (function loop() { requestAnimationFrame(loop); try { watchPads(); } catch (e) {} })();

  return { open: openJoin, resume, bail, rejoin, controlled, get isOpen() { return open; } };
})();

// =========================================================
// SOLO.JS - solo by default, everyone with a controller plays
// * P1 is always in. Every other connected controller gets its own player
//   slot automatically (slot N = the Nth controller).
// * CPU BUDDIES (hangar button, remembered): OFF = empty slots stay empty
//   (peaceful solo / just the humans). ON = empty slots get CPU teammates.
// * You can still flip any slot by hand on its card; that's only reset when
//   the page loads or you press CPU BUDDIES.
// * Plugging a controller in mid-game still opens the drop-in join screen.
// Load AFTER parts-and-input.js and join.js.
// =========================================================
(function () {
  const KEY = 'labSPS_buddies_v1';
  let buddies = false;
  try { buddies = localStorage.getItem(KEY) === 'on'; } catch (e) {}
  const cat = () => window.Game.Catalog;
  const idx = name => cat().modes.indexOf(name);
  const padCount = () => (typeof getValidGamepads === 'function' ? getValidGamepads().length : 0);
  const rerender = () => { if (typeof renderHangarCards === 'function') renderHangarCards(); };

  // full reset of the slots: P1 + one per controller, the rest CPU or off
  function apply() {
    const n = padCount(); lastN = n;
    window.Game.SquadSlots.forEach((s, i) => {
      if (i === 0 || i < n) s.modeIdx = idx('HUMAN');
      else s.modeIdx = buddies ? idx('CPU') : idx('OFF');
    });
    rerender(); label();
  }
  // a NEW controller showed up while in the hangar: give it a slot (don't touch anything else,
  // so a slot you switched off by hand stays off)
  let lastN = 0;
  function addPads() {
    const n = padCount();
    if (n > lastN) {
      let changed = false;
      window.Game.SquadSlots.forEach((s, i) => { if (i > 0 && i >= lastN && i < n && s.modeIdx !== idx('HUMAN')) { s.modeIdx = idx('HUMAN'); changed = true; } });
      if (changed) rerender();
    }
    lastN = n;
  }

  function label() {
    const b = document.getElementById('buddiesBtn');
    if (!b) return;
    b.textContent = `CPU BUDDIES: ${buddies ? 'ON' : 'OFF'}`;
    b.style.borderColor = b.style.color = buddies ? '#ffd740' : '#8a94a6';
    b.title = buddies ? 'Empty player slots get CPU teammates' : 'Solo (plus anyone with a controller) - no CPU teammates';
  }

  function init() {
    const dep = document.getElementById('deployBtn');
    if (!dep || document.getElementById('buddiesBtn')) return;
    const b = document.createElement('button');
    b.id = 'buddiesBtn'; b.className = 'cyberBtn';
    b.style.cssText = 'padding:10px 14px; font-size:12px;';
    b.addEventListener('click', () => {
      buddies = !buddies;
      try { localStorage.setItem(KEY, buddies ? 'on' : 'off'); } catch (e) {}
      apply();
    });
    dep.parentNode.insertBefore(b, dep.nextSibling);
    apply();
  }

  window.addEventListener('gamepadconnected', () => { if (window.Game.mode === 'hangar' && !window.Game.joinOpen) setTimeout(addPads, 50); });
  // controllers only show up after their first button press, so keep an eye out while the hangar is open
  setInterval(() => { if (window.Game.mode === 'hangar' && !window.Game.joinOpen) addPads(); }, 1000);

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
  window.Game.Solo = { apply, buddies: () => buddies };
})();

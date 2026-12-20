// ==========================================
// PADNAV.JS - drive every on-screen menu with a controller
// D-pad / left stick  = move the highlight between buttons
// A                   = press the highlighted button
// B                   = back / close (BACK, DONE, CLOSE buttons)
// START               = DEPLOY SQUAD on the main screen
// ROBOT SELECT: controller 1 drives the whole screen as usual. Controllers 2-4 each get their OWN
// selector inside their own player card (up/down = pick a row, left/right = change it, A = join),
// so everybody builds their robot at the same time.
// Works on the main screen, Stadium Battle setup, Controls, Special Moves, Settings and stats screens.
// The in-game pause menu already has its own controller support.
// Load LAST.
// ==========================================
window.Game = window.Game || {};

window.Game.PadNav = (function () {
  const css = document.createElement('style');
  css.textContent = `
    .padFocus { outline: 3px solid #ffd740 !important; outline-offset: 2px; box-shadow: 0 0 14px #ffd740, 0 0 4px #fff inset !important; position: relative; z-index: 5; }
    .padFocus::after { content: '◀'; position: absolute; right: -16px; top: 50%; transform: translateY(-50%); color: #ffd740; font-size: 12px; text-shadow: 0 0 6px #ff9100; pointer-events: none; }
    .pSel { position: relative; outline: 3px solid var(--selc) !important; outline-offset: 1px; box-shadow: 0 0 12px var(--selc) !important; z-index: 4; }
    .pSel::before { content: attr(data-sel); position: absolute; left: -6px; top: -9px; font: bold 9px 'Courier New', monospace; padding: 0 3px; background: var(--selc); color: #05030d; pointer-events: none; z-index: 6; }
  `;
  document.head.appendChild(css);

  let cur = null;          // highlighted button
  let shown = false;       // only show the highlight once someone uses a controller
  let layerKey = '';
  const prev = new Map();  // pad.index -> previous button states
  const rep = { dir: '', t: 0 };

  const visible = el => {
    if (!el || el.disabled || !el.isConnected) return false;
    const r = el.getBoundingClientRect();
    if (r.width < 4 || r.height < 4) return false;
    const st = getComputedStyle(el);
    if (st.visibility === 'hidden' || st.display === 'none' || st.pointerEvents === 'none') return false;
    // must not be covered by something else (another menu on top)
    const x = Math.min(innerWidth - 1, Math.max(0, r.left + r.width / 2)), y = Math.min(innerHeight - 1, Math.max(0, r.top + r.height / 2));
    if (x < 0 || y < 0 || x > innerWidth || y > innerHeight) return true;   // scrolled out of view - still allowed
    const top = document.elementFromPoint(x, y);
    return !top || el === top || el.contains(top) || top.contains(el);
  };
  const zOf = el => { let z = 0; for (let n = el; n && n !== document.body; n = n.parentElement) { const v = parseInt(getComputedStyle(n).zIndex, 10); if (!isNaN(v)) z = Math.max(z, v); } return z; };

  // buttons of the top-most open menu
  function candidates() {
    const all = [...document.querySelectorAll('button, [data-arena], .arrowBtn')].filter((el, i, a) => a.indexOf(el) === i && visible(el));
    if (!all.length) return [];
    let maxZ = -1; const zs = all.map(el => { const z = zOf(el); maxZ = Math.max(maxZ, z); return z; });
    return all.filter((el, i) => zs[i] === maxZ);
  }

  function setCur(el) {
    if (cur === el) return;
    if (cur) cur.classList.remove('padFocus');
    cur = el;
    if (cur && shown) { cur.classList.add('padFocus'); cur.scrollIntoView({ block: 'nearest', inline: 'nearest' }); }
  }
  function preferred(list) {
    return list.find(el => el.id === 'deployBtn') || list.find(el => el.id === 'fightBtn') || list.find(el => /^(DONE|CLOSE|BACK|RESUME)$/i.test(el.textContent.trim())) || list[0];
  }

  // spatial move: nearest button in that direction, favouring ones lined up with the current one
  function move(dir, list) {
    if (!cur || !list.includes(cur)) { setCur(preferred(list)); return; }
    const a = cur.getBoundingClientRect(), ax = a.left + a.width / 2, ay = a.top + a.height / 2;
    let best = null, bs = Infinity;
    list.forEach(el => {
      if (el === cur) return;
      const b = el.getBoundingClientRect(), bx = b.left + b.width / 2, by = b.top + b.height / 2;
      const dx = bx - ax, dy = by - ay;
      let main, side;
      const sameRow = Math.abs(dy) < Math.max(a.height, b.height) * 1.2 + 12;   // left/right stays on the same row
      if (dir === 'left') { if ((b.right > a.left + 2 && dx > -4) || !sameRow) return; main = -dx; side = Math.abs(dy); }
      else if (dir === 'right') { if ((b.left < a.right - 2 && dx < 4) || !sameRow) return; main = dx; side = Math.abs(dy); }
      else if (dir === 'up') { if (b.bottom > a.top + 2 && dy > -4) return; main = -dy; side = Math.abs(dx); }
      else { if (b.top < a.bottom - 2 && dy < 4) return; main = dy; side = Math.abs(dx); }
      if (main <= 0) return;
      const s = main + side * 2.2;
      if (s < bs) { bs = s; best = el; }
    });
    if (best) { setCur(best); if (window.Game.Sound && window.Game.Sound.melee) try { window.Game.Sound.melee(); } catch (e) {} }
  }

  function back(list) {
    const b = list.find(el => el.matches('[data-back],[data-close]')) || list.find(el => /^(BACK|DONE|CLOSE|✕|X|×|EXIT|RESUME)$/i.test(el.textContent.trim()) || /CLOSE|BACK/i.test(el.getAttribute('aria-label') || ''));
    if (b) b.click();
  }

  const pressed = (pad, i) => !!(pad.buttons[i] && (pad.buttons[i].pressed || pad.buttons[i].value > 0.5));

  // ---------- one selector per controller on the robot-select cards ----------
  const SEL_COL = ['#ffd740', '#00e5ff', '#ff4fd8', '#00e676'];
  const sel = [null, { item: 0, rep: { dir: '', t: 0 } }, { item: 0, rep: { dir: '', t: 0 } }, { item: 0, rep: { dir: '', t: 0 } }];
  // which player slot a controller belongs to (same rule the game uses: AUTO = Nth controller, or a picked controller)
  function slotOfPad(p, pads) {
    const In = window.Game.Input, cfg = In && In.cfg ? In.cfg() : null;
    for (let s = 0; s < 4; s++) {
      const src = cfg && cfg[s] ? cfg[s].padSource : 'auto';
      if (src === 'none') continue;
      const mine = src === 'auto' ? pads[s] : pads.find(q => q.index === src);
      if (mine && mine.index === p.index) return s;
    }
    return -1;
  }
  function cardItems(slot) {
    const card = document.querySelectorAll('#squadGrid .pCard')[slot];
    if (!card) return [];
    return [card.querySelector('.modeChip'), ...card.querySelectorAll('.partRow')].filter(Boolean);
  }
  function drawSelectors(active) {
    const want = new Map();
    active.forEach(slot => {
      const items = cardItems(slot); if (!items.length) return;
      const st = sel[slot]; st.item = Math.max(0, Math.min(items.length - 1, st.item));
      want.set(items[st.item], slot);
    });
    document.querySelectorAll('.pSel').forEach(el => { if (!want.has(el)) { el.classList.remove('pSel'); el.removeAttribute('data-sel'); } });
    want.forEach((slot, el) => {
      if (el.getAttribute('data-sel') === 'P' + (slot + 1)) return;
      el.classList.add('pSel'); el.setAttribute('data-sel', 'P' + (slot + 1)); el.style.setProperty('--selc', SEL_COL[slot]);
    });
  }
  function joinSlot(slot) {
    const s = window.Game.SquadSlots[slot], cat = window.Game.Catalog;
    if (!s || !cat) return false;
    const human = cat.modes.indexOf('HUMAN');
    if (s.modeIdx === human) return false;
    s.modeIdx = human;
    if (window.renderHangarCards) window.renderHangarCards();
    return true;
  }
  function personalInput(slot, dir, a) {
    const st = sel[slot];
    const items = cardItems(slot); if (!items.length) return;
    // first press of A on an empty / CPU card puts that player in
    if (a && joinSlot(slot)) { st.item = 1; tick(); return; }
    if (!dir) { st.rep.dir = ''; if (a) { const el = items[st.item]; if (el && el.matches('.modeChip')) el.click(); else { const b = el && el.querySelector('.arrowBtn[data-dir="1"]'); if (b) b.click(); } } return; }
    let go = false;
    if (dir !== st.rep.dir) { st.rep.dir = dir; st.rep.t = 0; go = true; }
    else if (++st.rep.t > 20 && st.rep.t % 6 === 0) go = true;
    if (!go) return;
    const el = items[st.item];
    if (dir === 'up') st.item = (st.item - 1 + items.length) % items.length;
    else if (dir === 'down') st.item = (st.item + 1) % items.length;
    else if (el && el.matches('.modeChip')) el.click();
    else if (el) { const b = el.querySelector(`.arrowBtn[data-dir="${dir === 'left' ? -1 : 1}"]`); if (b) b.click(); }
    tick();
  }
  function tick() { if (window.Game.Sound && window.Game.Sound.melee) try { window.Game.Sound.melee(); } catch (e) {} }

  function poll() {
    requestAnimationFrame(poll);
    // only in menus: the main screen, or a menu opened on top of a paused game - never mid-fight
    const inMenu = window.Game.mode === 'hangar' || window.Game.settingsOpen || (typeof isPaused !== 'undefined' && isPaused);
    const pads = (typeof getValidGamepads === 'function' ? getValidGamepads() : [...(navigator.getGamepads ? navigator.getGamepads() : [])].filter(Boolean));
    if (!pads.length) { drawSelectors([]); return; }
    // the Controls menu is waiting for a button to bind: leave the pad alone
    if (document.querySelector('.listen')) { pads.forEach(p => prev.set(p.index, p.buttons.map((_, i) => pressed(p, i)))); return; }
    const list = inMenu ? candidates() : [];
    if (!list.length) { drawSelectors([]); if (cur) { cur.classList.remove('padFocus'); cur = null; } pads.forEach(p => prev.set(p.index, p.buttons.map((_, i) => pressed(p, i)))); return; }

    // a different menu opened: jump the highlight to its main button
    const key = list.length + ':' + (list[0].closest('[id]') || {}).id;
    if (key !== layerKey) { layerKey = key; if (!cur || !list.includes(cur)) { const keep = shown; setCur(null); setCur(preferred(list)); shown = keep; if (cur && shown) cur.classList.add('padFocus'); } }

    // robot select is the top screen and there is more than one controller: 2nd-4th controllers get their own card selector
    const onCards = list.some(el => el.closest && el.closest('#squadGrid'));
    const slots = new Map(pads.map(p => [p.index, onCards ? slotOfPad(p, pads) : -1]));
    const hasP1 = [...slots.values()].includes(0);
    const personal = p => onCards && hasP1 && slots.get(p.index) > 0;
    const active = onCards && hasP1 ? [...slots.values()].filter(v => v > 0) : [];
    drawSelectors(active);

    let dir = '', a = false, bk = false, start = false;
    pads.forEach(p => {
      const was = prev.get(p.index) || [];
      if (personal(p)) {
        const In0 = window.Game.Input;
        const px = In0 && In0.axis ? In0.axis(p, 0) : (p.axes[0] || 0), py = In0 && In0.axis ? In0.axis(p, 1) : (p.axes[1] || 0);
        const d = (pressed(p, 12) || py < -0.65) ? 'up' : (pressed(p, 13) || py > 0.65) ? 'down' : (pressed(p, 14) || px < -0.65) ? 'left' : (pressed(p, 15) || px > 0.65) ? 'right' : '';
        personalInput(slots.get(p.index), d, pressed(p, 0) && !was[0]);
        prev.set(p.index, p.buttons.map((_, i) => pressed(p, i)));
        return;
      }
      const edge = i => pressed(p, i) && !was[i];
      // drift-corrected stick (same rest-point learning the game uses), with a firm push needed to move
      const In = window.Game.Input;
      const ax = In && In.axis ? In.axis(p, 0) : (p.axes[0] || 0), ay = In && In.axis ? In.axis(p, 1) : (p.axes[1] || 0);
      if (pressed(p, 12) || ay < -0.65) dir = 'up';
      else if (pressed(p, 13) || ay > 0.65) dir = 'down';
      else if (pressed(p, 14) || ax < -0.65) dir = 'left';
      else if (pressed(p, 15) || ax > 0.65) dir = 'right';
      if (edge(0)) a = true;
      if (edge(1)) bk = true;
      if (edge(9)) start = true;
      prev.set(p.index, p.buttons.map((_, i) => pressed(p, i)));
    });

    if (dir || a || bk || start) {
      if (!shown) { shown = true; if (!cur || !list.includes(cur)) setCur(preferred(list)); if (cur) { cur.classList.add('padFocus'); cur.scrollIntoView({ block: 'nearest' }); } if (!a && !bk && !start) { rep.dir = dir; rep.t = 0; return; } }
    }
    // hold a direction to keep moving
    if (dir) {
      if (dir !== rep.dir) { rep.dir = dir; rep.t = 0; move(dir, list); }
      else if (++rep.t > 20 && rep.t % 6 === 0) move(dir, list);
    } else rep.dir = '';

    if (a && cur && list.includes(cur)) { cur.click(); setTimeout(() => { if (cur && !cur.isConnected) setCur(null); }, 0); }
    else if (bk) back(list);
    else if (start && !(window.Game.joinOpen && performance.now() - (window.Game.joinOpenedAt || 0) < 600)) { const d = document.getElementById(window.Game.joinOpen ? 'joinResume' : 'deployBtn'); if (d && list.includes(d)) d.click(); }
  }

  // menus that rebuild their buttons (innerHTML) lose the highlighted element - find the one in the same spot
  new MutationObserver(() => {
    if (!cur || cur.isConnected) return;
    const r = cur._lastRect; cur = null;
    if (!r) return;
    const list = candidates(); let best = null, bd = Infinity;
    list.forEach(el => { const b = el.getBoundingClientRect(); const d = Math.hypot(b.left - r.left, b.top - r.top); if (d < bd) { bd = d; best = el; } });
    if (best && bd < 60) { setCur(best); }
  }).observe(document.body, { childList: true, subtree: true });
  setInterval(() => { if (cur && cur.isConnected) cur._lastRect = cur.getBoundingClientRect(); }, 100);

  // using the mouse hides the controller highlight again
  window.addEventListener('mousedown', () => { shown = false; if (cur) cur.classList.remove('padFocus'); });

  requestAnimationFrame(poll);
  return { get current() { return cur; } };
})();

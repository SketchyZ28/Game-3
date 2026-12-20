// ==========================================
// FIT.JS - phone / tablet / TV-mirroring helpers
// 1) Scales the main menu so the whole thing fits any screen (no pinching, no scrolling).
// 2) Shows a pop-up when a controller connects or disconnects.
// Load LAST (after padnav.js).
// ==========================================
window.Game = window.Game || {};

window.Game.Fit = (function () {
  const DESIGN_W = 1040;   // the menu is laid out at this width, then scaled to the screen

  // ---------- 1) fit the main menu to the screen ----------
  function fitHangar() {
    const wrap = document.getElementById('gameWrap');
    const ov = document.getElementById('hangarOverlay');
    if (!wrap || !ov) return;
    if (ov.style.display === 'none' || getComputedStyle(ov).display === 'none') return;   // menu hidden (in a match): nothing to fit
    const W = wrap.clientWidth, H = wrap.clientHeight;
    if (W < 50 || H < 50) return;
    ov.style.inset = 'auto';
    ov.style.left = '0px';
    ov.style.top = '0px';
    ov.style.transformOrigin = '0 0';
    let s = Math.min(1, W / DESIGN_W);
    // shrink further if the content is too tall; a few passes because a narrower scale means a wider layout
    for (let i = 0; i < 6; i++) {
      ov.style.width = (W / s) + 'px';
      ov.style.height = 'auto';
      const natural = ov.offsetHeight;
      const sH = H / natural;
      if (sH >= s - 0.002) break;
      s = Math.max(0.3, sH * 0.99);
    }
    ov.style.width = (W / s) + 'px';
    ov.style.height = (H / s) + 'px';
    ov.style.transform = `scale(${s})`;
  }

  let queued = false;
  function queueFit() {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => { queued = false; fitHangar(); });
  }

  // re-fit whenever the cards are rebuilt
  if (typeof window.renderHangarCards === 'function') {
    const orig = window.renderHangarCards;
    window.renderHangarCards = function () { const r = orig.apply(this, arguments); queueFit(); return r; };
  }
  window.addEventListener('resize', queueFit);
  window.addEventListener('orientationchange', () => setTimeout(fitHangar, 300));
  document.addEventListener('fullscreenchange', () => setTimeout(fitHangar, 150));
  document.addEventListener('webkitfullscreenchange', () => setTimeout(fitHangar, 150));
  if (window.ResizeObserver) { const w = document.getElementById('gameWrap'); if (w) new ResizeObserver(queueFit).observe(w); }
  // the menu reappears after a match: fit it again
  const ov = document.getElementById('hangarOverlay');
  // (only when it is shown or hidden - the fit itself also writes to style, and reacting to that re-fitted every frame)
  let lastShown = null;
  if (ov) new MutationObserver(() => { const shown = ov.style.display !== 'none'; if (shown !== lastShown) { lastShown = shown; queueFit(); } }).observe(ov, { attributes: true, attributeFilter: ['style'] });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(queueFit);
  queueFit();
  setTimeout(fitHangar, 500);

  // ---------- 2) pop-up messages ----------
  const css = document.createElement('style');
  css.textContent = `
    #sps-toast { position: fixed; left: 50%; top: 14px; transform: translate(-50%, -140%); z-index: 9999;
      background: rgba(10,6,24,0.92); border: 2px solid #00e676; color: #00e676; font-family: 'Courier New', monospace;
      font-weight: 900; font-size: 15px; letter-spacing: 2px; padding: 8px 18px; box-shadow: 0 0 18px rgba(0,230,118,0.5);
      transition: transform 0.25s ease-out; pointer-events: none; text-align: center; }
    #sps-toast.show { transform: translate(-50%, 0); }
    #sps-toast.warn { border-color: #ff9100; color: #ff9100; box-shadow: 0 0 18px rgba(255,145,0,0.5); }
  `;
  document.head.appendChild(css);
  let toastEl = null, toastTimer = 0;
  function toast(msg, warn, ms) {
    if (!toastEl) { toastEl = document.createElement('div'); toastEl.id = 'sps-toast'; document.body.appendChild(toastEl); }
    toastEl.textContent = msg;
    toastEl.classList.toggle('warn', !!warn);
    toastEl.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove('show'), ms || 2200);
  }

  function slotOf(gp) {
    const pads = typeof getValidGamepads === 'function' ? getValidGamepads() : [];
    const i = pads.findIndex(p => p.index === gp.index);
    return i >= 0 ? i + 1 : null;
  }
  window.addEventListener('gamepadconnected', (e) => {
    const n = slotOf(e.gamepad);
    toast(n ? `🎮 CONTROLLER ${n} READY — PLAYER ${n}` : '🎮 CONTROLLER CONNECTED');
    // a scrambled pad is only recognised after its triggers have sat "stuck" for a moment
    setTimeout(() => {
      const pads = typeof getValidGamepads === 'function' ? getValidGamepads() : [];
      const p = pads.find(q => q.index === e.gamepad.index);
      if (p && p.fixed === 'scrambled') toast(`🎮 PLAYER ${pads.indexOf(p) + 1}: BUTTONS FIXED — LB + RB = START`, false, 3500);
      if (typeof renderHangarCards === 'function' && window.Game.mode === 'hangar') renderHangarCards();
    }, 900);
  });
  window.addEventListener('gamepaddisconnected', () => toast('CONTROLLER DISCONNECTED', true));

  return { fit: fitHangar, toast };
})();

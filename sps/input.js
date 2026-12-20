// =========================================================
// INPUT.JS - ONE-READ-PER-FRAME INPUT + CONTROLS & SETTINGS MENU
// Keyboard and gamepad bindings per player, live button tester,
// remapping (click a binding, press the new key/button), saved locally.
// Load AFTER parts-and-input.js.
// =========================================================

(function () {
  const ACTIONS = ['attack', 'kick', 'grab', 'parts', 'jump', 'special', 'somersault', 'crouch', 'dash', 'overdrive', 'moonwalk', 'pause'];
  const MOVES = ['up', 'down', 'left', 'right'];
  const NAMES = {
    up: 'MOVE UP', down: 'MOVE DOWN', left: 'MOVE LEFT', right: 'MOVE RIGHT',
    attack: 'ARM ATTACK', kick: 'KICK', grab: 'GRAB / SLAM / REVIVE', parts: 'PARTS: PICK UP / SWAP', jump: 'JUMP / THROW / LEAP OFF',
    special: 'SPECIAL MOVE', somersault: 'SOMERSAULT', crouch: 'CROUCH', dash: 'DASH', overdrive: 'OVERDRIVE', moonwalk: 'MOONWALK (ON / OFF)', pause: 'PAUSE'
  };
  const PAD_NAMES = ['A', 'B', 'X', 'Y', 'LB', 'RB', 'LT', 'RT', 'BACK', 'START', 'L3', 'R3', 'D-UP', 'D-DOWN', 'D-LEFT', 'D-RIGHT', 'HOME'];
  const padName = i => (i === null || i === undefined || i < 0) ? '---' : `${PAD_NAMES[i] || 'BTN'} (${i})`;

  const DEFAULT_PAD = { attack: 2, kick: 0, grab: 1, parts: 10, jump: 3, special: 7, somersault: 6, crouch: 4, dash: 5, overdrive: 11, moonwalk: 8, pause: 9 };
  const DEFAULT_KEYS = [
    { up: 'KeyW', down: 'KeyS', left: 'KeyA', right: 'KeyD', attack: 'KeyJ', kick: 'KeyU', grab: 'KeyK', parts: 'KeyF', jump: 'Space', special: 'KeyE', somersault: 'KeyV', crouch: 'KeyC', dash: 'ShiftLeft', overdrive: 'KeyQ', moonwalk: 'KeyR', pause: 'KeyP' },
    { up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight', attack: 'KeyN', kick: 'Period', grab: 'KeyM', parts: 'Semicolon', jump: 'Enter', special: 'Quote', somersault: 'Slash', crouch: 'Comma', dash: 'ControlRight', overdrive: 'ShiftRight', moonwalk: 'Backslash', pause: 'Backspace' },
    {}, {}
  ];
  const STORE_KEY = 'labSPS_controls_v4';

  function defaults() {
    return [0, 1, 2, 3].map(i => ({ keys: Object.assign({}, DEFAULT_KEYS[i]), pad: Object.assign({}, DEFAULT_PAD), padSource: 'auto' }));
  }
  let cfg = defaults();
  try {
    const saved = JSON.parse(localStorage.getItem(STORE_KEY));
    if (Array.isArray(saved) && saved.length === 4) {
      saved.forEach((s, i) => {
        if (s && s.keys) cfg[i].keys = Object.assign({}, cfg[i].keys, s.keys);
        if (s && s.pad) cfg[i].pad = Object.assign({}, cfg[i].pad, s.pad);
        if (s && s.padSource !== undefined) cfg[i].padSource = s.padSource;
      });
    } else {
      // carry over a pad map saved by the old 2.3 remapper
      const old = JSON.parse(localStorage.getItem('labSPS_padMap_v3'));
      if (old && typeof old.attack === 'number') cfg.forEach(c => Object.assign(c.pad, old));
    }
  } catch (e) {}
  const save = () => { try { localStorage.setItem(STORE_KEY, JSON.stringify(cfg)); } catch (e) {} };

  // ---------- raw keyboard ----------
  const held = {};      // code -> true while down
  let taps = {};        // code -> true if pressed since last frame (catches quick taps)
  let lastKeyLabel = '';
  let captureKey = null; // function(code) while remapping

  const keyLabel = code => {
    if (!code) return '---';
    return code.replace(/^Key/, '').replace(/^Digit/, '').replace('Left', ' L').replace('Right', ' R')
      .replace('Arrow', '').replace('Space', 'SPACE').replace('Period', '.').replace('Comma', ',').replace('Slash', '/')
      .replace('Semicolon', ';').replace('Quote', "'").replace('Bracket', '[').replace('Backspace', 'BKSP').toUpperCase();
  };

  window.addEventListener('keydown', (e) => {
    if (document.activeElement && document.activeElement.tagName === 'INPUT') return;
    if (captureKey) {
      e.preventDefault();
      if (e.code !== 'Escape') captureKey(e.code); else captureKey(null);
      return;
    }
    if (!held[e.code]) taps[e.code] = true;
    held[e.code] = true;
    lastKeyLabel = keyLabel(e.code);
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code) && window.Game.mode !== 'hangar') e.preventDefault();
    if (e.code === 'Space' && document.activeElement && document.activeElement.tagName === 'BUTTON') e.preventDefault();
  });
  window.addEventListener('keyup', (e) => { held[e.code] = false; });
  window.addEventListener('blur', () => { for (const k in held) held[k] = false; });

  // ---------- gamepads ----------
  function padFor(slot) {
    const pads = getValidGamepads();
    const src = cfg[slot].padSource;
    if (src === 'none') return null;
    if (src === 'auto') return pads[slot] || null;
    return pads.find(p => p.index === src) || null;
  }
  // Some devices (pedals, throttles, triggers reported as axes) sit pushed all the way even when nobody touches them.
  // An axis that starts far from centre is ignored only until we see it settle near centre for half a second -
  // so a stick that was bumped (or misreported) on the first read still comes back to life.
  // On a 'standard' controller layout axes 0-3 are always the two sticks, so those are always trusted.
  const axisRest = new Map(); // pad.index -> { id, stuck: [bool], calm: [frames near centre] }
  // Stick drift: a worn stick can rest a little off centre. Learn where each axis rests and measure from there.
  // The rest point is taken on first sight (unless the stick is clearly being pushed) and re-learned whenever
  // the stick sits still near centre for 1.5 s.
  const driftMap = new Map(); // pad.index -> { id, b: [rest], last: [value], still: [timestamp] }
  function undrift(pad, a, v) {
    let d = driftMap.get(pad.index);
    const now = performance.now();
    if (!d || d.id !== pad.id) { d = { id: pad.id, b: pad.axes.map(x => Math.abs(x || 0) < 0.7 ? (x || 0) : 0), last: pad.axes.map(x => x || 0), still: pad.axes.map(() => now) }; driftMap.set(pad.index, d); }
    if (Math.abs(v - (d.last[a] || 0)) > 0.03) d.still[a] = now;
    d.last[a] = v;
    // only re-learn when the whole stick is barely tilted (a held diagonal reads ~0.7 on each axis but ~1.0 overall)
    const pair = a ^ 1, tilt = Math.hypot(v, pad.axes[pair] || 0);
    if (now - d.still[a] > 1500 && tilt < 0.7) d.b[a] = v;
    const b = d.b[a] || 0;
    // rescale so a full push still reaches 1 in that direction
    const out = v >= b ? (v - b) / Math.max(0.3, 1 - b) : (v - b) / Math.max(0.3, 1 + b);
    return Math.max(-1, Math.min(1, out));
  }
  function axis(pad, a) {
    if (!pad) return 0;
    const v = pad.axes[a] || 0;
    if (pad.mapping === 'standard' && a < 4) return undrift(pad, a, v);
    let rest = axisRest.get(pad.index);
    if (!rest || rest.id !== pad.id) { rest = { id: pad.id, stuck: pad.axes.map(x => Math.abs(x || 0) > 0.5), calm: pad.axes.map(() => 0) }; axisRest.set(pad.index, rest); }
    if (rest.stuck[a]) {
      rest.calm[a] = Math.abs(v) < 0.2 ? rest.calm[a] + 1 : 0;
      if (rest.calm[a] > 30) rest.stuck[a] = false;
      else return 0;
    }
    return a < 4 ? undrift(pad, a, v) : v;
  }
  window.addEventListener('gamepaddisconnected', (e) => { axisRest.delete(e.gamepad.index); driftMap.delete(e.gamepad.index); });
  const btnDown = (pad, i) => !!(pad && i !== null && i >= 0 && pad.buttons[i] && (pad.buttons[i].pressed || pad.buttons[i].value > 0.5));

  // ---------- per-frame state (computed ONCE, read by everyone) ----------
  const prevHeld = [{}, {}, {}, {}];
  let frameState = [0, 1, 2, 3].map(() => blank());
  function blank() {
    return { mx: 0, my: 0, smx: 0, smy: 0, dx: 0, dy: 0, hasPad: false, attack: false, kick: false, grab: false, parts: false, jump: false, jumpHeld: false, crouch: false, special: false, somersault: false, dash: false, overdrive: false, moonwalk: false, pause: false, held: {} };
  }

  function computeSlot(slot) {
    const c = cfg[slot];
    const st = blank();
    const k = c.keys;
    const kHeld = a => !!(k[a] && (held[k[a]] || taps[k[a]]));
    const kTap = a => !!(k[a] && taps[k[a]]);
    if (kHeld('left')) st.mx -= 1;
    if (kHeld('right')) st.mx += 1;
    if (kHeld('up')) st.my -= 1;
    if (kHeld('down')) st.my += 1;

    const pad = padFor(slot);
    if (pad) {
      const ax0 = axis(pad, 0), ax1 = axis(pad, 1);
      if (Math.abs(ax0) > 0.22) st.mx = ax0;
      if (Math.abs(ax1) > 0.22) st.my = ax1;
      st.hasPad = true;
      st.smx = st.mx; st.smy = st.my;           // keys + stick only (no D-pad) - the parts menu uses the D-pad on its own
      st.dx = (btnDown(pad, 15) ? 1 : 0) - (btnDown(pad, 14) ? 1 : 0);
      st.dy = (btnDown(pad, 13) ? 1 : 0) - (btnDown(pad, 12) ? 1 : 0);
      // the right stick works as a second D-pad (for the parts menu) - handy on pads whose D-pad the browser can't see
      const rx = axis(pad, 2), ry = axis(pad, 3);
      if (!st.dx && Math.abs(rx) > 0.6 && Math.abs(rx) >= Math.abs(ry)) st.dx = rx > 0 ? 1 : -1;
      if (!st.dy && Math.abs(ry) > 0.6 && Math.abs(ry) > Math.abs(rx)) st.dy = ry > 0 ? 1 : -1;
      if (btnDown(pad, 14)) st.mx = -1;
      if (btnDown(pad, 15)) st.mx = 1;
      if (btnDown(pad, 12)) st.my = -1;
      if (btnDown(pad, 13)) st.my = 1;
    }

    const prev = prevHeld[slot];
    ACTIONS.forEach(a => {
      const h = kHeld(a) || btnDown(pad, c.pad[a]);
      st.held[a] = h;
      const edge = (h && !prev[a]) || kTap(a);
      if (a === 'crouch' || a === 'overdrive') st[a] = h;   // hold actions
      else st[a] = edge;                                     // press actions
      prev[a] = h;
    });
    st.jumpHeld = st.held.jump;
    return st;
  }

  function newFrame() {
    frameState = [0, 1, 2, 3].map(computeSlot);
    taps = {};
  }

  window.Game.Input = { newFrame, state: s => frameState[s], cfg: () => cfg, keyLabel, padName, axis };
  // Same API the rest of the game already uses - but now it never "uses up" a press
  window.Game.readSlotInput = function (slotIndex) {
    const s = frameState[slotIndex] || blank();
    return { mx: s.mx, my: s.my, smx: s.smx, smy: s.smy, dx: s.dx, dy: s.dy, hasPad: s.hasPad, parts: s.parts, attack: s.attack, attackHeld: !!(s.held && s.held.attack), kick: s.kick, grab: s.grab, jump: s.jump, jumpHeld: s.jumpHeld, crouch: s.crouch, special: s.special, somersault: s.somersault, dash: s.dash, overdrive: s.overdrive, moonwalk: s.moonwalk, pause: s.pause };
  };
  // keep the old global map pointing at P1's pad bindings for anything that still reads it
  window.Game.PadMap = cfg[0].pad;

  // =========================================================
  // CONTROLS & SETTINGS MENU
  // =========================================================
  let ui = null, tab = 0, listening = null; // listening = { kind: 'key'|'pad', action }
  let padBaseline = null;

  function buildUi() {
    if (ui) return ui;
    const css = document.createElement('style');
    css.textContent = `
      #ctlMenu { display:none; position:absolute; inset:2% 3%; z-index:50; background:linear-gradient(180deg, rgba(14,8,34,0.98), rgba(5,3,13,0.98));
        border:2px solid #ff4fd8; box-shadow:0 0 30px rgba(255,79,216,0.35), inset 0 0 40px rgba(0,229,255,0.08); padding:12px 16px; color:#fff;
        font-family:'Courier New', monospace; flex-direction:column; gap:8px; overflow:auto; }
      #ctlMenu h2 { margin:0; text-align:center; color:#ffd740; letter-spacing:4px; font-size:20px; text-shadow:0 0 10px #ff9100; }
      #ctlMenu .tabs { display:flex; gap:6px; justify-content:center; }
      #ctlMenu .tabs button { padding:6px 18px; font-size:13px; }
      #ctlMenu .tabs button.on { background:#00e5ff; color:#05030d; }
      #ctlMenu .row2 { display:flex; gap:12px; align-items:stretch; }
      #ctlMenu table { border-collapse:collapse; width:100%; font-size:12px; }
      #ctlMenu td, #ctlMenu th { border-bottom:1px solid #2a1f4a; padding:3px 6px; text-align:left; }
      #ctlMenu th { color:#b39ddb; font-size:11px; letter-spacing:1px; }
      #ctlMenu td.lamp span { display:inline-block; width:14px; height:14px; border-radius:50%; background:#2a1f4a; border:1px solid #555; }
      #ctlMenu td.lamp span.lit { background:#00e676; box-shadow:0 0 10px #00e676; border-color:#b9f6ca; }
      #ctlMenu .bind { min-width:92px; padding:3px 8px; font-size:12px; }
      #ctlMenu .bind.listen { background:#ff4081; color:#fff; animation:ctlBlink 0.5s infinite alternate; }
      @keyframes ctlBlink { from { opacity:1 } to { opacity:0.45 } }
      #ctlMenu .panel { border:1px solid #3a2e5c; background:#0d0820; padding:8px; }
      #ctlMenu .status { text-align:center; color:#00e5ff; font-size:12px; min-height:16px; }
      #ctlMenu .stick { width:90px; height:90px; border:1px solid #00e5ff; position:relative; margin:4px auto; border-radius:50%; background:radial-gradient(circle, #1a1040 0%, #0d0820 70%); }
      #ctlMenu .stick i { position:absolute; width:14px; height:14px; border-radius:50%; background:#ffd740; box-shadow:0 0 8px #ffd740; left:38px; top:38px; }
      #ctlMenu .rawBtns { display:flex; flex-wrap:wrap; gap:3px; justify-content:center; max-width:220px; }
      #ctlMenu .rawBtns b { font-size:10px; padding:2px 4px; border:1px solid #3a2e5c; color:#777; }
      #ctlMenu .rawBtns b.on { color:#05030d; background:#ffd740; border-color:#ffd740; }
      #ctlMenu .foot { display:flex; gap:10px; justify-content:center; }
      #ctlMenu .foot button { padding:8px 16px; font-size:12px; }
    `;
    document.head.appendChild(css);
    ui = document.createElement('div');
    ui.id = 'ctlMenu';
    (document.getElementById('gameWrap') || document.body).appendChild(ui);
    ui.addEventListener('click', onClick);
    return ui;
  }

  function render() {
    const c = cfg[tab];
    const pads = getValidGamepads();
    const srcLabel = c.padSource === 'auto' ? `AUTO (CONTROLLER #${tab + 1})` : c.padSource === 'none' ? 'NO CONTROLLER' : `CONTROLLER #${(pads.findIndex(p => p.index === c.padSource) + 1) || '?'} (SLOT ${c.padSource})`;
    const pad = padFor(tab);
    const rows = MOVES.concat(ACTIONS).map(a => {
      const isMove = MOVES.includes(a);
      const kl = listening && listening.kind === 'key' && listening.action === a;
      const pl = listening && listening.kind === 'pad' && listening.action === a;
      return `<tr>
        <td class="lamp"><span data-lamp="${a}"></span></td>
        <td>${NAMES[a]}</td>
        <td><button class="cyberBtn bind ${kl ? 'listen' : ''}" data-bind-key="${a}">${kl ? 'PRESS KEY…' : keyLabel(c.keys[a])}</button></td>
        <td>${isMove ? '<span style="color:#777">STICK / D-PAD</span>' : `<button class="cyberBtn bind ${pl ? 'listen' : ''}" data-bind-pad="${a}">${pl ? 'PRESS BUTTON…' : padName(c.pad[a])}</button>`}</td>
      </tr>`;
    }).join('');
    ui.innerHTML = `
      <h2>CONTROLS &amp; SETTINGS</h2>
      <div class="tabs">${[0, 1, 2, 3].map(i => `<button class="cyberBtn ${i === tab ? 'on' : ''}" data-tab="${i}">P${i + 1}</button>`).join('')}</div>
      <div class="status" id="ctlStatus">${listening ? `PRESS THE NEW ${listening.kind === 'key' ? 'KEY' : 'CONTROLLER BUTTON'} FOR ${NAMES[listening.action]} — ESC TO CANCEL` : 'PRESS ANYTHING TO TEST IT — THE LIGHT NEXT TO EACH MOVE TURNS GREEN. CLICK A BINDING TO CHANGE IT.'}</div>
      <div class="row2">
        <div class="panel" style="flex:1">
          <table><tr><th></th><th>MOVE</th><th>KEYBOARD</th><th>CONTROLLER</th></tr>${rows}</table>
        </div>
        <div class="panel" style="width:240px; display:flex; flex-direction:column; gap:6px; align-items:center;">
          <div style="color:#b39ddb; font-size:11px;">P${tab + 1} USES:</div>
          <button class="cyberBtn" data-src="1" style="padding:5px 8px; font-size:11px;">${srcLabel} ▸</button>
          <div style="font-size:10px; color:${pad ? '#00e676' : '#ff4081'}; text-align:center;">${pad ? 'CONNECTED: ' + pad.id.slice(0, 48) : (pads.length ? 'NOT FOUND - TRY ANOTHER SLOT' : 'NO CONTROLLERS DETECTED<br>PRESS A BUTTON ON YOUR PAD')}</div>
          ${window.Game.PadFix && !(pad && pad.setup) ? `<button class="cyberBtn" data-padfix="1" style="padding:4px 6px; font-size:10px; border-color:#ffd740; color:#ffd740;">${window.Game.PadFix.label(pad)}</button>` : ''}
          ${pad && window.Game.PadSetup ? `<button class="cyberBtn" data-setup="1" style="padding:6px 8px; font-size:11px; border-color:#00e676; color:#05030d; background:#00e676; font-weight:900;">🎮 SET UP THIS CONTROLLER</button>` : ''}
          ${pad && pad.setup ? `<div style="font-size:10px; color:#00e676;">USING YOUR SETUP ✓ <button class="cyberBtn" data-unsetup="1" style="padding:1px 5px; font-size:9px; border-color:#ff4081; color:#ff4081;">CLEAR</button></div>` : ''}
          ${window.Game.LetterSwap && !(pad && pad.setup) ? `<button class="cyberBtn" data-swap="1" style="padding:4px 6px; font-size:10px; border-color:#00e676; color:#00e676;">${window.Game.LetterSwap.label(tab, pad)}</button>` : ''}
          <div class="stick"><i id="ctlStickDot"></i></div>
          <div style="color:#b39ddb; font-size:10px;">LIVE BUTTONS</div>
          <div class="rawBtns" id="ctlRaw"></div>
          <div style="color:#b39ddb; font-size:10px; margin-top:4px;">LAST KEY: <span id="ctlKey" style="color:#ffd740">${lastKeyLabel || '---'}</span></div>
        </div>
      </div>
      <div class="foot">
        <button class="cyberBtn" data-reset="1" style="border-color:#ff4081; color:#ff4081;">RESET P${tab + 1} DEFAULTS</button>
        <button class="cyberBtn" data-close="1" style="border-color:#00e676; color:#00e676;">DONE</button>
      </div>`;
  }

  function onClick(e) {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.tab) { tab = +b.dataset.tab; listening = null; captureKey = null; render(); }
    else if (b.dataset.close) close();
    else if (b.dataset.reset) { if (window.Game.PadFix) window.Game.PadFix.reset(); if (window.Game.LetterSwap) window.Game.LetterSwap.reset(tab); cfg[tab] = defaults()[tab]; if (tab === 0) window.Game.PadMap = cfg[0].pad; save(); listening = null; render(); }
    else if (b.dataset.setup) {
      const pad = padFor(tab);
      if (pad && window.Game.PadSetup) window.Game.PadSetup.start(tab, pad.index, () => render());
    }
    else if (b.dataset.unsetup) { const pad = padFor(tab); if (pad && window.Game.PadSetup) window.Game.PadSetup.clear(pad.id); render(); }
    else if (b.dataset.swap) { if (window.Game.LetterSwap) window.Game.LetterSwap.cycle(tab); render(); }
    else if (b.dataset.padfix) { if (window.Game.PadFix) window.Game.PadFix.cycle(); render(); }
    else if (b.dataset.src) {
      const pads = getValidGamepads();
      const options = ['auto', ...pads.map(p => p.index), 'none'];
      const i = options.indexOf(cfg[tab].padSource);
      cfg[tab].padSource = options[(i + 1) % options.length];
      save(); render();
    }
    else if (b.dataset.bindKey) {
      listening = { kind: 'key', action: b.dataset.bindKey };
      captureKey = code => {
        if (code) {
          // a key can only belong to one move per player
          // if another move already used this key, the two moves swap keys
          const old = cfg[tab].keys[listening.action];
          Object.keys(cfg[tab].keys).forEach(a => { if (a !== listening.action && cfg[tab].keys[a] === code) cfg[tab].keys[a] = old || null; });
          cfg[tab].keys[listening.action] = code;
          save();
        }
        listening = null; captureKey = null; render();
      };
      render();
    }
    else if (b.dataset.bindPad) {
      listening = { kind: 'pad', action: b.dataset.bindPad };
      captureKey = code => { listening = null; captureKey = null; render(); }; // ESC cancels
      padBaseline = null;
      render();
    }
    if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
  }

  function open() {
    buildUi(); render();
    ui.style.display = 'flex';
    window.Game.settingsOpen = true;
    requestAnimationFrame(tick);
  }
  function close() {
    listening = null; captureKey = null;
    if (ui) ui.style.display = 'none';
    window.Game.settingsOpen = false;
    updateHint();
  }

  // live tester + pad capture
  function tick() {
    if (!ui || ui.style.display === 'none') return;
    const pad = padFor(tab);
    const pads = getValidGamepads();
    if (listening && listening.kind === 'pad') {
      // map the first button that goes DOWN after you clicked (ignores buttons already held)
      const src = pad ? [pad] : pads;
      const now = src.map(p => p.buttons.map((bb, i) => btnDown(p, i)));
      if (!padBaseline) padBaseline = now;
      else {
        for (let pi = 0; pi < now.length; pi++) for (let i = 0; i < now[pi].length; i++) {
          if (now[pi][i] && !(padBaseline[pi] && padBaseline[pi][i])) {
            const old = cfg[tab].pad[listening.action];
            Object.keys(cfg[tab].pad).forEach(a => { if (a !== listening.action && cfg[tab].pad[a] === i) cfg[tab].pad[a] = old; });
            cfg[tab].pad[listening.action] = i;
            if (tab === 0) window.Game.PadMap = cfg[0].pad;
            save();
            listening = null; captureKey = null; padBaseline = null; render();
            requestAnimationFrame(tick); return;
          }
        }
        padBaseline = now.map((r, pi) => r.map((v, i) => v && padBaseline[pi] && padBaseline[pi][i]));
      }
    }
    // lamps: what this player is pressing right now
    const c = cfg[tab];
    const lit = {};
    MOVES.forEach(a => { lit[a] = !!(c.keys[a] && held[c.keys[a]]); });
    if (pad) {
      const ax0 = axis(pad, 0), ax1 = axis(pad, 1);
      if (ax1 < -0.4 || btnDown(pad, 12)) lit.up = true;
      if (ax1 > 0.4 || btnDown(pad, 13)) lit.down = true;
      if (ax0 < -0.4 || btnDown(pad, 14)) lit.left = true;
      if (ax0 > 0.4 || btnDown(pad, 15)) lit.right = true;
    }
    ACTIONS.forEach(a => { lit[a] = !!((c.keys[a] && held[c.keys[a]]) || btnDown(pad, c.pad[a])); });
    ui.querySelectorAll('[data-lamp]').forEach(el => el.classList.toggle('lit', !!lit[el.dataset.lamp]));
    const dot = document.getElementById('ctlStickDot');
    if (dot) {
      let sx = 0, sy = 0;
      if (pad) { sx = axis(pad, 0); sy = axis(pad, 1); }
      if (lit.left) sx = Math.min(sx, -1); if (lit.right) sx = Math.max(sx, 1);
      if (lit.up) sy = Math.min(sy, -1); if (lit.down) sy = Math.max(sy, 1);
      dot.style.left = (38 + sx * 34) + 'px'; dot.style.top = (38 + sy * 34) + 'px';
    }
    const raw = document.getElementById('ctlRaw');
    if (raw) raw.innerHTML = pad ? pad.buttons.map((bb, i) => `<b class="${btnDown(pad, i) ? 'on' : ''}">${PAD_NAMES[i] || i}</b>`).join('') : '<span style="font-size:10px;color:#777">-</span>';
    const kl = document.getElementById('ctlKey');
    if (kl) kl.textContent = lastKeyLabel || '---';
    requestAnimationFrame(tick);
  }

  // hangar hint line follows your bindings
  function updateHint() {
    const hint = document.querySelector('.controlsHint');
    if (!hint) return;
    const k = i => cfg[i].keys;
    const L = keyLabel;
    hint.innerHTML =
      `PAD: Stick=Move | Atk=${padName(cfg[0].pad.attack)} | Kick=${padName(cfg[0].pad.kick)} | Grab=${padName(cfg[0].pad.grab)} | Parts=${padName(cfg[0].pad.parts)} | Jump=${padName(cfg[0].pad.jump)} | Special=${padName(cfg[0].pad.special)} | Flip=${padName(cfg[0].pad.somersault)} | Dash=${padName(cfg[0].pad.dash)} | Pause=${padName(cfg[0].pad.pause)}<br/>` +
      `P1: ${L(k(0).up)}${L(k(0).left)}${L(k(0).down)}${L(k(0).right)} Atk=${L(k(0).attack)} Kick=${L(k(0).kick)} Grab=${L(k(0).grab)} Parts=${L(k(0).parts)} Jump=${L(k(0).jump)} Special=${L(k(0).special)} Flip=${L(k(0).somersault)} Dash=${L(k(0).dash)} Moonwalk=${L(k(0).moonwalk)} Pause=${L(k(0).pause)} &nbsp;|&nbsp; ` +
      `P2: Arrows Atk=${L(k(1).attack)} Kick=${L(k(1).kick)} Grab=${L(k(1).grab)} Jump=${L(k(1).jump)} &nbsp;—&nbsp; <span style="color:#ffd740">CONTROLS button to change</span>`;
  }

  // add the CONTROLS button next to the other hangar buttons
  function addHangarButton() {
    if (document.getElementById('controlsBtn')) return;
    const mute = document.getElementById('muteBtn');
    if (!mute) return;
    const b = document.createElement('button');
    b.id = 'controlsBtn'; b.className = 'cyberBtn'; b.textContent = 'CONTROLS';
    b.style.cssText = 'padding:10px 14px; font-size:12px; border-color:#ff4fd8; color:#ff4fd8;';
    mute.parentNode.insertBefore(b, mute.nextSibling);
  }
  document.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (b && b.id === 'controlsBtn') open();
  });
  window.addEventListener('gamepadconnected', () => { if (ui && ui.style.display !== 'none') render(); });
  window.addEventListener('gamepadconnected', () => setTimeout(() => { if (ui && ui.style.display !== 'none' && !listening) render(); }, 900));
  window.addEventListener('gamepaddisconnected', () => { if (ui && ui.style.display !== 'none') render(); });

  window.Game.openControls = open;
  addHangarButton();
  updateHint();
})();

// =========================================================
// PARTS-AND-INPUT.JS - CLEAN CATALOG, HANGAR & INPUT
// =========================================================

window.Game.Catalog = {
  modes: new Array('HUMAN', 'CPU', 'OFF'),
  heads: new Array(
    { id: 'visor', name: 'CYBER VISOR' },
    { id: 'hound', name: 'HOUND EARS' },
    { id: 'beanie', name: 'POM-POM BEANIE' },
    { id: 'cube', name: 'CRYSTAL CUBE' }
  ),
  arms: new Array(
    { id: 'saw', name: 'HYPER SAW', dmg: 22, range: 84, type: 'melee' },
    { id: 'flamethrower', name: 'FLAMETHROWER', dmg: 14, range: 215, type: 'flame' },
    { id: 'laserBlaster', name: 'LASER BLASTER', dmg: 20, range: 520, type: 'laser' },
    { id: 'novaWand', name: 'NOVA WAND', dmg: 18, range: 420, type: 'star' },
    { id: 'crystalBlade', name: 'CRYSTAL BLADE', dmg: 28, range: 96, type: 'melee' },
    { id: 'balloonGun', name: 'BALLOON BLASTER', dmg: 16, range: 360, type: 'balloon' }
  ),
  torsos: new Array(
    { id: 'synth', name: 'SYNTH ARMOR', hpBonus: 0, speedMult: 1.0 },
    { id: 'bunker', name: 'BUNKER BLOCK', hpBonus: 45, speedMult: 0.9 },
    { id: 'orb', name: 'STAR CHASSIS', hpBonus: -15, speedMult: 1.18 },
    { id: 'colossus', name: 'COLOSSUS MECH', hpBonus: 80, speedMult: 0.82 }
  ),
  legs: new Array(
    { id: 'cyber', name: 'CYBER BOOTS' },
    { id: 'mechWalkers', name: 'MECH WALKERS' },
    { id: 'heavyTreads', name: 'HEAVY TREADS' },
    { id: 'hover', name: 'HOVER JETS' },
    { id: 'zoomies', name: 'ZOOMIES PAWS' },
    { id: 'slime', name: 'SLIME BOOTS' },
    { id: 'jetBoots', name: 'JET BOOTS' },
    { id: 'rollerSkates', name: 'ROLLER SKATES' },
    { id: 'iceSkates', name: 'ICE SKATES' }
  ),
  colors: new Array(
    { name: 'ELECTRIC CYAN', hex: '#00e5ff', accent: '#ffd740' },
    { name: 'HOT MAGENTA', hex: '#ff4081', accent: '#00e5ff' },
    { name: 'EMERALD NEON', hex: '#00e676', accent: '#ffd740' },
    { name: 'SUNSET GOLD', hex: '#ffd740', accent: '#ff4081' }
  )
};

window.Game.SquadSlots = new Array(
  { label: 'P1', modeIdx: 0, headIdx: 1, armIdx: 0, torsoIdx: 0, legIdx: 4, colorIdx: 0 },
  { label: 'P2', modeIdx: 0, headIdx: 2, armIdx: 1, torsoIdx: 2, legIdx: 3, colorIdx: 1 },
  { label: 'P3', modeIdx: 1, headIdx: 3, armIdx: 4, torsoIdx: 3, legIdx: 1, colorIdx: 2 },
  { label: 'P4', modeIdx: 1, headIdx: 0, armIdx: 2, torsoIdx: 1, legIdx: 2, colorIdx: 3 }
);

// ---------- SCRAMBLED-PAD FIX ----------
// Some budget "Xbox-style" pads (e.g. AceGamer Aurora II over Bluetooth on Android) report their buttons in the
// wrong slots: X shows up as Y, Y as LB, LB as BACK, RB as START, and both triggers read "fully pressed" at rest.
// Tell-tale sign: both triggers already read pressed the moment the pad appears, and stay that way.
// When we see that, translate the buttons back to what the labels say. Setting: AUTO / ON / OFF (CONTROLS menu).
window.Game.PadFix = (function () {
  const KEY = 'labSPS_padFix_v1';
  let mode = 'auto';
  try { mode = localStorage.getItem(KEY) || 'auto'; } catch (e) {}
  const isAndroid = /Android/i.test(navigator.userAgent || '');
  const seen = new Map();   // gp.index -> { id, firstT, state: 'watch' | 'scrambled' | 'triggers' | 'normal', rest6, rest7 }
  const val = b => (b ? (typeof b.value === 'number' ? Math.max(b.value, b.pressed ? 1 : 0) : (b.pressed ? 1 : 0)) : 0);
  const B = (on, v) => ({ pressed: !!on, touched: !!on, value: v !== undefined ? v : (on ? 1 : 0) });

  function stateFor(gp) {
    let s = seen.get(gp.index);
    const t6 = val(gp.buttons[6]), t7 = val(gp.buttons[7]);
    if (!s || s.id !== gp.id) {
      s = { id: gp.id, firstT: performance.now(), state: (gp.buttons.length > 7 && t6 > 0.5 && t7 > 0.5) ? 'watch' : 'normal', rest6: t6, rest7: t7 };
      seen.set(gp.index, s);
    }
    if (s.state === 'watch') {
      if (t6 < 0.5 || t7 < 0.5) s.state = 'normal';                    // someone was just holding the triggers
      else if (performance.now() - s.firstT > 600) {                    // still both "held" with nobody touching them
        s.state = isAndroid ? 'scrambled' : 'triggers';
        s.rest6 = t6; s.rest7 = t7;
      }
    }
    return s;
  }
  // a trigger that rests "pressed" only counts when it moves well away from where it rests
  const trig = (gp, i, rest) => { const v = val(gp.buttons[i]); const on = Math.abs(v - rest) > 0.5; return B(on, on ? 1 : 0); };

  function wrap(gp) {
    if (mode === 'off' || gp.mapping !== 'standard') return gp;
    const s = stateFor(gp);
    let st = s.state;
    if (mode === 'on') st = (s.state === 'watch' || s.state === 'normal') ? 'scrambled' : s.state;
    if (st === 'watch') {   // first half-second: hide the stuck triggers, leave the rest alone
      const buttons = Array.from(gp.buttons, (b, i) => (i === 6 || i === 7) ? B(false) : b);
      return { id: gp.id, index: gp.index, connected: gp.connected, mapping: gp.mapping, axes: gp.axes, buttons, timestamp: gp.timestamp };
    }
    if (st === 'normal') return gp;
    const P = i => gp.buttons[i] || B(false);
    const buttons = Array.from(gp.buttons, (b) => b);
    buttons[6] = trig(gp, 6, s.rest6);
    buttons[7] = trig(gp, 7, s.rest7);
    if (st === 'scrambled') {
      buttons[2] = P(3);                       // X  (reported as Y)
      buttons[3] = P(4);                       // Y  (reported as LB)
      buttons[4] = P(8);                       // LB (reported as BACK)
      buttons[5] = P(9);                       // RB (reported as START)
      buttons[8] = B(false);                   // the small buttons by HOME don't come through in this mode
      const both = val(P(8)) > 0.5 && val(P(9)) > 0.5;
      buttons[9] = B(both);                    // START = press LB + RB together
    }
    return { id: gp.id, index: gp.index, connected: gp.connected, mapping: 'standard', axes: gp.axes, buttons, timestamp: gp.timestamp, fixed: st };
  }

  function setMode(m) { mode = m; try { localStorage.setItem(KEY, m); } catch (e) {} }
  function cycle() { setMode(mode === 'auto' ? 'off' : 'auto'); return mode; }   // AUTO / OFF only - forcing it on scrambles normal pads
  function label(pad) {
    const st = pad && pad.fixed;
    const now = st === 'scrambled' ? 'FIXING SCRAMBLED BUTTONS' : st === 'triggers' ? 'IGNORING STUCK TRIGGERS' : 'NOT NEEDED';
    return `LAYOUT FIX: ${mode.toUpperCase()} (${mode === 'off' ? 'OFF' : now}) ▸`;
  }
  if (mode === 'on') setMode('auto');
  return { wrap, cycle, label, reset: () => setMode('auto'), get mode() { return mode; } };
})();

// ---------- NINTENDO LETTER SWAP ----------
// In "Pro Controller" (Switch) mode, A/B and X/Y arrive swapped compared to the letters printed on
// Xbox-labelled pads like the AceGamer Aurora II. Per player: AUTO (swap Pro Controllers) / ON / OFF.
window.Game.LetterSwap = (function () {
  const KEY = 'labSPS_letterSwap_v1';
  let modes = ['auto', 'auto', 'auto', 'auto'];
  try { const m = JSON.parse(localStorage.getItem(KEY)); if (Array.isArray(m) && m.length === 4) modes = m; } catch (e) {}
  const isNintendo = gp => /pro controller|nintendo|joy-?con|057e/i.test(gp.id || '');
  function active(slot, gp) { const m = modes[slot] || 'auto'; return m === 'on' || (m === 'auto' && isNintendo(gp)); }
  function apply(slot, gp) {
    if (!active(slot, gp) || gp.buttons.length < 4) return gp;
    const buttons = Array.from(gp.buttons);
    [buttons[0], buttons[1]] = [gp.buttons[1], gp.buttons[0]];
    [buttons[2], buttons[3]] = [gp.buttons[3], gp.buttons[2]];
    return { id: gp.id, index: gp.index, connected: gp.connected, mapping: gp.mapping, axes: gp.axes, buttons, timestamp: gp.timestamp, fixed: gp.fixed, swapped: true };
  }
  function cycle(slot) { const m = modes[slot] || 'auto'; modes[slot] = m === 'auto' ? 'on' : m === 'on' ? 'off' : 'auto'; try { localStorage.setItem(KEY, JSON.stringify(modes)); } catch (e) {} }
  function label(slot, pad) { const m = modes[slot] || 'auto'; return `A/B X/Y SWAP: ${m.toUpperCase()} (${pad && pad.swapped ? 'SWAPPED' : 'AS-IS'}) ▸`; }
  function reset(slot) { modes[slot] = 'auto'; try { localStorage.setItem(KEY, JSON.stringify(modes)); } catch (e) {} }
  return { apply, cycle, label, reset };
})();

function getValidGamepads() {
  if (!navigator.getGamepads) return new Array();
  const raw = Array.from(navigator.getGamepads());
  const valid = new Array();
  // Racing wheels, handbrakes, pedals and shifters show up as "gamepads" too (often under a brand name).
  // Real controllers (standard layout, or named like an Xbox / PlayStation / Switch / 8BitDo pad, or set up
  // with the SET UP CONTROLLER wizard) always come first; anything else is skipped while a real one is connected.
  const SIM = /g2[59]|g9[02]\d|g923|wheel|pedal|handbrake|shifter|flight|hotas|throttle|rudder|driving force|thrustmaster|fanatec|moza|simucube|bodnar|heusinkveld|simagic|arduino|leonardo|racing|t300|t150|t248|tmx|t-gt|sim ?(rig|hub)/i;
  const PAD = /xbox|xinput|x-?box|045e|playstation|dualsense|dualshock|054c|wireless controller|pro controller|joy-?con|057e|8bitdo|gamepad|game ?pad|controller/i;
  const isSim = gp => SIM.test(gp.id || '');
  const isPad = gp => !isSim(gp) && (gp.mapping === 'standard' || PAD.test(gp.id || '') || !!(window.Game.PadSetup && window.Game.PadSetup.apply(gp)));
  const live = raw.filter(gp => gp && gp.connected && !isSim(gp));
  const pads = live.filter(isPad);
  const ordered = pads.length ? pads : live;   // no real controller at all: fall back to whatever is plugged in
  window.Game.padsIgnored = raw.filter(gp => gp && gp.connected && !ordered.includes(gp)).map(gp => gp.id);
  for (let i = 0; i < ordered.length; i++) {
    const gp = ordered[i];
    // a controller set up with the SET UP CONTROLLER wizard uses exactly what was recorded - no guessing
    const setup = window.Game.PadSetup && window.Game.PadSetup.apply(gp);
    if (setup) { valid.push(setup); continue; }
    let pad = window.Game.PadFix ? window.Game.PadFix.wrap(gp) : gp;
    if (window.Game.LetterSwap) pad = window.Game.LetterSwap.apply(valid.length, pad);
    valid.push(pad);
  }
  return valid;
}

function renderHangarCards() {
  const container = document.getElementById('squadGrid');
  if (!container) return;
  const cat = window.Game.Catalog;
  const pads = getValidGamepads();
  container.innerHTML = '';

  window.Game.SquadSlots.forEach((s, idx) => {
    const col = cat.colors[s.colorIdx];
    const modeName = cat.modes[s.modeIdx];
    // phones and tablets have no keyboard, so a human slot without a controller asks for a button press
    // (browsers hide a controller from the page until one of its buttons is pressed)
    const touchOnly = window.matchMedia && window.matchMedia('(hover: none) and (pointer: coarse)').matches;
    const joinTag = '<span class="joinTag">PRESS A TO JOIN</span>';
    const padTag = pads[idx] ? '🎮 CONTROLLER ' + (idx + 1)
      : modeName === 'CPU' ? 'CPU PILOT'
      : modeName === 'OFF' ? ''
      : (!touchOnly && idx === 0) ? 'KEYS: WASD'
      : (!touchOnly && idx === 1) ? 'KEYS: ARROWS'
      : joinTag;
    const parts = { headId: cat.heads[s.headIdx].id, armId: cat.arms[s.armIdx].id, torsoId: cat.torsos[s.torsoIdx].id, legId: cat.legs[s.legIdx].id };
    const special = window.Game.Specials ? window.Game.Specials.describe(parts).name : '';
    const modeCol = modeName === 'HUMAN' ? '#00e676' : (modeName === 'CPU' ? '#ff9100' : '#777');
    const row = (label, prop, value, color) => `
      <div class="partRow">
        <button class="cyberBtn arrowBtn" data-slot="${idx}" data-prop="${prop}" data-dir="-1" aria-label="Previous ${label}">&lsaquo;</button>
        <div class="partText"><small>${label}</small><span style="${color ? 'color:' + color : ''}">${value}</span></div>
        <button class="cyberBtn arrowBtn" data-slot="${idx}" data-prop="${prop}" data-dir="1" aria-label="Next ${label}">&rsaquo;</button>
      </div>`;

    const card = document.createElement('div');
    card.className = 'pCard' + (modeName === 'OFF' ? ' off' : '');
    card.style.setProperty('--team', modeName === 'OFF' ? '#555' : col.hex);
    card.innerHTML = `
      <div class="pHeader">
        <input class="nameInput" data-slot="${idx}" value="${s.label}" maxlength="10" style="color:${col.hex}" />
        <button class="cyberBtn modeChip" data-slot="${idx}" data-prop="mode" data-dir="1" style="border-color:${modeCol}; color:${modeCol}">${modeName}</button>
      </div>
      <div class="previewWin">
        <canvas class="previewCanvas" data-slot="${idx}"></canvas>
        <i class="corner tl"></i><i class="corner tr"></i><i class="corner bl"></i><i class="corner br"></i>
        ${padTag ? `<div class="winTag left">${padTag}</div>` : ''}
        ${modeName === 'OFF' ? '<div class="winOff">SLOT EMPTY<br><small>CLICK OFF TO ADD</small></div>' : `<div class="winTag right">★ ${special}</div>`}
      </div>
      ${row('HEAD', 'head', cat.heads[s.headIdx].name)}
      ${row('ARM', 'arm', cat.arms[s.armIdx].name)}
      ${row('BODY', 'torso', cat.torsos[s.torsoIdx].name)}
      ${row('LEGS', 'leg', cat.legs[s.legIdx].name)}
      ${row('COLOR', 'color', col.name, col.hex)}
    `;
    container.appendChild(card);
  });
}

// Draw each slot's robot inside its own card window (always lined up, any screen size)
window.Game.drawHangarPreviews = function (time) {
  const cat = window.Game.Catalog;
  document.querySelectorAll('canvas.previewCanvas').forEach(cv => {
    const idx = +cv.dataset.slot;
    const s = window.Game.SquadSlots[idx];
    if (!s) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);   // 3x phone screens: 2x looks the same and draws half the pixels
    const w = Math.max(10, Math.round(cv.clientWidth * dpr)), h = Math.max(10, Math.round(cv.clientHeight * dpr));
    if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
    const pc = cv.getContext('2d');
    pc.setTransform(1, 0, 0, 1, 0, 0);
    pc.clearRect(0, 0, w, h);
    const col = cat.colors[s.colorIdx];
    const off = cat.modes[s.modeIdx] === 'OFF';
    // holo floor grid + pedestal
    const floorY = h * 0.84;
    pc.strokeStyle = off ? 'rgba(120,120,120,0.25)' : col.hex + '55'; pc.lineWidth = 1 * dpr;
    for (let k = 0; k < 4; k++) { const yy = floorY + k * h * 0.045; pc.beginPath(); pc.moveTo(w * 0.08, yy); pc.lineTo(w * 0.92, yy); pc.stroke(); }
    for (let k = -4; k <= 4; k++) { pc.beginPath(); pc.moveTo(w / 2 + k * w * 0.05, floorY); pc.lineTo(w / 2 + k * w * 0.11, h); pc.stroke(); }
    const g = pc.createRadialGradient(w / 2, floorY, 2, w / 2, floorY, w * 0.32);
    g.addColorStop(0, off ? 'rgba(120,120,120,0.25)' : col.hex + '66'); g.addColorStop(1, 'rgba(0,0,0,0)');
    pc.fillStyle = g; pc.beginPath(); pc.ellipse(w / 2, floorY, w * 0.32, h * 0.07, 0, 0, Math.PI * 2); pc.fill();
    if (off) return;
    // robot (swap the global drawing context for a moment)
    const saved = ctx;
    ctx = pc;
    try {
      const scale = Math.min(h / 128, w / 120);
      ctx.save();
      ctx.translate(w / 2, floorY);
      ctx.scale(scale, scale);
      drawCyborg({
        x: 0, y: 0, z: 0, facing: 1, vx: 0, vy: 0,
        headId: cat.heads[s.headIdx].id, armId: cat.arms[s.armIdx].id,
        torsoId: cat.torsos[s.torsoIdx].id, legId: cat.legs[s.legIdx].id,
        neonColor: col.hex, accentColor: col.accent, hp: 100, maxHp: 100, attackTimer: 0
      }, time, 1, true);
      ctx.restore();
    } finally { ctx = saved; }
    // scanline sweep for a holo feel
    const sy = (time * 0.05) % h;
    pc.fillStyle = col.hex + '22'; pc.fillRect(0, sy, w, 2 * dpr);
  });
};

document.addEventListener('input', (e) => {
  if (e.target.classList.contains('nameInput')) {
    const slot = parseInt(e.target.getAttribute('data-slot'), 10);
    window.Game.SquadSlots[slot].label = (e.target.value || `P${slot + 1}`).toUpperCase();
  }
});

document.addEventListener('click', (e) => {
  const btn = e.target.closest('button');
  if (!btn) return;
  if (btn.id === 'deployBtn' || btn.id === 'practiceBtn') {
    document.getElementById('hangarOverlay').style.display = 'none';
    if (window.Game.deploySquad) window.Game.deploySquad(btn.id === 'practiceBtn');
    return;
  }
  const slotAttr = btn.getAttribute('data-slot');
  const prop = btn.getAttribute('data-prop');
  if (slotAttr === null || !prop) return;

  const s = window.Game.SquadSlots[parseInt(slotAttr, 10)];
  const cat = window.Game.Catalog;
  const d = parseInt(btn.getAttribute('data-dir') || '1', 10);
  const cyc = (v, n) => (v + d + n) % n;
  if (prop === 'mode') s.modeIdx = cyc(s.modeIdx, cat.modes.length);
  if (prop === 'head') s.headIdx = cyc(s.headIdx, cat.heads.length);
  if (prop === 'arm') s.armIdx = cyc(s.armIdx, cat.arms.length);
  if (prop === 'torso') s.torsoIdx = cyc(s.torsoIdx, cat.torsos.length);
  if (prop === 'leg') s.legIdx = cyc(s.legIdx, cat.legs.length);
  if (prop === 'color') s.colorIdx = cyc(s.colorIdx, cat.colors.length);
  renderHangarCards();
});
// Keyboard + gamepad reading, remapping and the CONTROLS menu now live in input.js
window.addEventListener('gamepadconnected', () => renderHangarCards());
window.addEventListener('gamepaddisconnected', () => renderHangarCards());

renderHangarCards();

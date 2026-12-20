// =========================================================
// PASSWORDS.JS - 90's style level select
// Every level has a 3-character code. You see the NEXT level's code in the
// corner of the STAGE CLEAR banner, and the current level's code in the pause
// menu. Enter it from the small PASSWORD button on the title screen to start
// straight on that level.
// Codes skip look-alike characters (no 0/O, 1/I) so they're easy to copy down.
// Load AFTER game.js, flight.js and padnav.js.
// =========================================================
window.Game = window.Game || {};

window.Game.Passwords = (function () {
  // level number (wave) -> code
  const CODES = { 1: 'R4D', 2: 'K7B', 3: 'X3Q', 4: 'Z8M', 5: 'H5V', 6: 'W9T', 7: 'P2Y', 8: 'C6N', 9: 'J4X' };
  const CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

  const codeFor = lvl => CODES[lvl] || null;
  function levelFor(code) {
    code = (code || '').toUpperCase();
    for (const k in CODES) if (CODES[k] === code) return +k;
    return 0;
  }
  const stageName = lvl => {
    const i = window.Game.STAGE_ORDER ? window.Game.STAGE_ORDER[lvl - 1] : lvl - 1;
    return (typeof STAGE_NAMES !== 'undefined' && STAGE_NAMES[i]) || '';
  };

  // ---------------- entry screen ----------------
  const css = document.createElement('style');
  css.textContent = `
    #pwBtn { margin-top:4px; padding:2px 10px; font-size:10px; letter-spacing:2px; border-color:#5a5f70; color:#9fb0c8; background:rgba(5,3,13,0.6); }
    #pwBtn:hover { background:#9fb0c8; color:#05030d; }
    #pwModal { display:none; position:absolute; inset:0; z-index:48; background:rgba(5,3,13,0.82); align-items:center; justify-content:center; font-family:'Courier New', monospace; }
    #pwModal .box { background:linear-gradient(180deg, #120a2a, #05030d); border:3px solid #ffd740; box-shadow:0 0 30px rgba(255,215,64,0.3), inset 0 0 30px rgba(255,64,129,0.12);
      padding:18px 34px 16px; text-align:center; color:#fff; min-width:320px; }
    #pwModal h2 { margin:0 0 2px; color:#ffd740; letter-spacing:6px; font-size:24px; text-shadow:3px 3px 0 #ff4081; }
    #pwModal .sub { color:#9fb0c8; font-size:11px; letter-spacing:2px; margin-bottom:12px; }
    #pwModal .slots { display:flex; gap:18px; justify-content:center; margin:6px 0 10px; }
    #pwModal .slot { display:flex; flex-direction:column; align-items:center; gap:4px; }
    #pwModal .arr { color:#5a5f70; font-size:18px; cursor:pointer; padding:2px 14px; user-select:none; }
    #pwModal .slot.on .arr { color:#00e5ff; }
    #pwModal .ch { width:62px; height:72px; line-height:72px; font-size:48px; font-weight:900; color:#ffd740; background:#05030d; border:2px solid #3a3150; cursor:pointer; user-select:none; }
    #pwModal .slot.on .ch { border-color:#00e5ff; box-shadow:0 0 14px #00e5ff; animation:pwBlink 0.9s steps(2) infinite; }
    @keyframes pwBlink { 50% { color:#fff8e1; } }
    #pwModal .msg { height:18px; font-size:13px; font-weight:bold; letter-spacing:2px; }
    #pwModal .acts { display:flex; gap:12px; justify-content:center; margin-top:10px; }
    #pwModal .act { padding:8px 20px; border:2px solid #ffd740; color:#ffd740; cursor:pointer; font-weight:bold; letter-spacing:2px; user-select:none; }
    #pwModal .act.back { border-color:#5a5f70; color:#9fb0c8; }
    #pwModal .hint { margin-top:10px; font-size:10px; color:#6f7a8a; letter-spacing:1px; }
    #pwModal .box.shake { animation:pwShake 0.35s; }
    @keyframes pwShake { 20% { transform:translateX(-10px); } 40% { transform:translateX(9px); } 60% { transform:translateX(-6px); } 80% { transform:translateX(4px); } }
    @media (prefers-reduced-motion: reduce) { #pwModal * { animation:none !important; } }
  `;
  document.head.appendChild(css);

  // the slots are divs, not buttons, so the menu pad-navigator leaves them alone and we drive them ourselves
  const modal = document.createElement('div');
  modal.id = 'pwModal';
  modal.innerHTML = `<div class="box">
      <h2>PASSWORD</h2>
      <div class="sub">ENTER A LEVEL CODE</div>
      <div class="slots">${[0, 1, 2].map(i => `<div class="slot" data-i="${i}"><div class="arr" data-d="-1">▲</div><div class="ch"></div><div class="arr" data-d="1">▼</div></div>`).join('')}</div>
      <div class="msg"></div>
      <div class="acts"><div class="act" data-act="ok">OK</div><div class="act back" data-act="back">BACK</div></div>
      <div class="hint">▲▼ CHANGE &nbsp;·&nbsp; ◀▶ MOVE &nbsp;·&nbsp; A / ENTER = OK &nbsp;·&nbsp; B / ESC = BACK &nbsp;·&nbsp; OR JUST TYPE IT</div>
    </div>`;
  (document.getElementById('gameWrap') || document.body).appendChild(modal);
  const box = modal.querySelector('.box'), msgEl = modal.querySelector('.msg');

  let open = false, sel = 0, idx = [0, 0, 0];
  const padPrev = new Map(), rep = { dir: '', t: 0 };

  function render() {
    modal.querySelectorAll('.slot').forEach((el, i) => { el.classList.toggle('on', i === sel); el.querySelector('.ch').textContent = CHARS[idx[i]]; });
  }
  function say(text, col) { msgEl.textContent = text; msgEl.style.color = col; }
  function beep(ok) { const S = window.Game.Sound; try { if (ok && S && S.powerup) S.powerup(); else if (S && S.melee) S.melee(); } catch (e) {} }

  function show() {
    open = true; sel = 0; idx = [0, 0, 0];
    say('', '#fff'); render();
    modal.style.display = 'flex';
    // ignore whatever button opened this until it's let go
    const pads = navigator.getGamepads ? [...navigator.getGamepads()].filter(Boolean) : [];
    pads.forEach(p => padPrev.set(p.index, p.buttons.map(b => b.pressed || b.value > 0.5)));
    rep.dir = 'hold';
  }
  function hide() { open = false; modal.style.display = 'none'; }
  function bump(d) { idx[sel] = (idx[sel] + d + CHARS.length) % CHARS.length; say('', '#fff'); render(); beep(false); }
  function moveSel(d) { sel = (sel + d + 3) % 3; render(); }

  function submit() {
    const code = idx.map(i => CHARS[i]).join(''), lvl = levelFor(code);
    if (code === 'ALL' && window.Game.LevelSelect) {   // cheat: unlock every level + the race in LEVEL SELECT
      window.Game.LevelSelect.unlockAll();
      say('EVERYTHING UNLOCKED! SEE LEVEL SELECT', '#76ff03'); beep(true);
      setTimeout(() => { hide(); window.Game.LevelSelect.show(); }, 900);
      return;
    }
    if (!lvl) {
      say('WRONG CODE!', '#ff5252');
      box.classList.remove('shake'); void box.offsetWidth; box.classList.add('shake');
      beep(false); return;
    }
    say(`LEVEL ${lvl}: ${stageName(lvl)}`, '#00e676'); beep(true);
    setTimeout(() => { hide(); startAt(lvl); }, 700);
  }

  function startAt(lvl) {
    if (window.Game.LevelSelect) window.Game.LevelSelect.unlock(lvl);   // a password unlocks that level in LEVEL SELECT too
    const ov = document.getElementById('hangarOverlay'); if (ov) ov.style.display = 'none';
    window.Game.deploySquad(false);
    if (lvl > 1) { wave = lvl; setupLevel(wave); }
    addPopup(cameraX + canvas.width / 2, 180, `PASSWORD OK! LEVEL ${lvl} — ${stageName(lvl)}`, '#ffd740');
  }

  modal.addEventListener('click', e => {
    const arr = e.target.closest('.arr'), ch = e.target.closest('.ch'), act = e.target.closest('.act');
    if (arr) { sel = +arr.parentNode.dataset.i; bump(+arr.dataset.d); }
    else if (ch) { sel = +ch.parentNode.dataset.i; render(); }
    else if (act) act.dataset.act === 'ok' ? submit() : hide();
  });

  // keyboard: type letters straight in, arrows work too
  addEventListener('keydown', e => {
    if (!open) return;
    e.stopPropagation(); e.preventDefault();
    const k = e.key;
    if (k === 'Enter') submit();
    else if (k === 'Escape') hide();
    else if (k === 'ArrowUp') bump(-1);
    else if (k === 'ArrowDown') bump(1);
    else if (k === 'ArrowLeft' || k === 'Backspace') moveSel(-1);
    else if (k === 'ArrowRight') moveSel(1);
    else if (k.length === 1) {
      const j = CHARS.indexOf(k.toUpperCase());
      if (j >= 0) { idx[sel] = j; if (sel < 2) sel++; say('', '#fff'); render(); beep(false); }
    }
  }, true);

  // controller: d-pad / stick up-down changes the character, left-right picks the slot
  function poll() {
    requestAnimationFrame(poll);
    if (!open) return;
    const pads = navigator.getGamepads ? [...navigator.getGamepads()].filter(Boolean) : [];
    let dir = '', a = false, b = false;
    const In = window.Game.Input;
    pads.forEach(p => {
      const was = padPrev.get(p.index) || [], now = p.buttons.map(x => x.pressed || x.value > 0.5);
      const edge = i => now[i] && !was[i];
      const ax = In && In.axis ? In.axis(p, 0) : (p.axes[0] || 0), ay = In && In.axis ? In.axis(p, 1) : (p.axes[1] || 0);
      if (now[12] || ay < -0.65) dir = 'up'; else if (now[13] || ay > 0.65) dir = 'down';
      else if (now[14] || ax < -0.65) dir = 'left'; else if (now[15] || ax > 0.65) dir = 'right';
      if (edge(0) || edge(9)) a = true;
      if (edge(1)) b = true;
      padPrev.set(p.index, now);
    });
    if (rep.dir === 'hold') { if (!dir) rep.dir = ''; return; }   // stick was already pushed when the screen opened
    const act = d => d === 'up' ? bump(-1) : d === 'down' ? bump(1) : moveSel(d === 'left' ? -1 : 1);
    if (dir) { if (dir !== rep.dir) { rep.dir = dir; rep.t = 0; act(dir); } else if (++rep.t > 20 && rep.t % 5 === 0 && (dir === 'up' || dir === 'down')) act(dir); }
    else rep.dir = '';
    if (a) submit(); else if (b) hide();
  }
  requestAnimationFrame(poll);

  // small PASSWORD button tucked under the build line, out of the way of the main buttons
  (function addButton() {
    const tag = document.getElementById('buildTag');
    if (!tag || document.getElementById('pwBtn')) return;
    const btn = document.createElement('button');
    btn.id = 'pwBtn'; btn.className = 'cyberBtn'; btn.textContent = 'PASSWORD';
    btn.addEventListener('click', show);
    tag.parentNode.insertBefore(btn, tag.nextSibling);
  })();

  return { codeFor, levelFor, show, get open() { return open; } };
})();

// ==========================================
// PADSETUP.JS - "SET UP CONTROLLER" wizard
// Asks the player to press A, B, X, Y, bumpers, triggers, START... one at a time and records exactly
// which raw button (or axis) each one sends. Saved per controller type (by its name), so setting up
// one AceGamer sets up all four. Works whatever mode the pad is in and however the browser numbers it.
// Load after input.js, before padnav.js.
// ==========================================
window.Game = window.Game || {};

window.Game.PadSetup = (function () {
  const KEY = 'labSPS_padSetup_v1';
  // logical (standard layout) index -> what to ask for
  const STEPS = [
    [0, 'A'], [1, 'B'], [2, 'X'], [3, 'Y'],
    [4, 'LB (LEFT BUMPER)'], [5, 'RB (RIGHT BUMPER)'], [6, 'LT (LEFT TRIGGER)'], [7, 'RT (RIGHT TRIGGER)'],
    [9, 'START / + / MENU'], [8, 'BACK / − / VIEW'],
    [10, 'PUSH IN THE LEFT STICK (L3)'], [11, 'PUSH IN THE RIGHT STICK (R3)'],
    [12, 'D-PAD UP'], [13, 'D-PAD DOWN'], [14, 'D-PAD LEFT'], [15, 'D-PAD RIGHT']
  ];
  let profiles = {};
  try { profiles = JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { profiles = {}; }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(profiles)); } catch (e) {} };
  const bval = b => (b ? (typeof b.value === 'number' ? Math.max(b.value, b.pressed ? 1 : 0) : (b.pressed ? 1 : 0)) : 0);
  const B = on => ({ pressed: !!on, touched: !!on, value: on ? 1 : 0 });

  // is a recorded source "pressed" right now?
  function srcOn(gp, s) {
    if (!s) return false;
    if (s.b !== undefined) return Math.abs(bval(gp.buttons[s.b]) - (s.rest || 0)) > 0.5;
    const v = gp.axes[s.a];
    if (typeof v !== 'number') return false;
    if (Math.abs(s.rest) > 1.05) return Math.abs(v - s.v) < 0.2;          // hat-switch D-pad: one exact value per direction
    const span = s.v - s.rest;
    return Math.abs(span) > 0.3 && (v - s.rest) / span > 0.5;              // trigger / axis: past halfway from rest
  }

  function apply(gp) {
    const prof = profiles[gp.id];
    if (!prof) return null;
    const buttons = [];
    for (let i = 0; i < 17; i++) buttons.push(B(srcOn(gp, prof.map[i])));
    // sticks: keep axes 0-3 (left/right sticks) as they are
    const noDpad = ![12, 13, 14, 15].some(i => prof.map[i]);
    return { id: gp.id, index: gp.index, connected: gp.connected, mapping: 'standard', axes: Array.from(gp.axes).slice(0, 4), buttons, timestamp: gp.timestamp, setup: true, noDpad };
  }
  const has = id => !!profiles[id];
  function clear(id) { delete profiles[id]; save(); }

  // ---------- wizard ----------
  let ui = null, run = null;
  function css() {
    if (document.getElementById('padSetupCss')) return;
    const st = document.createElement('style'); st.id = 'padSetupCss';
    st.textContent = `
      #padSetup { position:absolute; inset:6% 12%; z-index:80; background:linear-gradient(180deg, rgba(14,8,34,0.99), rgba(5,3,13,0.99));
        border:2px solid #00e676; box-shadow:0 0 30px rgba(0,230,118,0.35); color:#fff; font-family:'Courier New', monospace;
        display:flex; flex-direction:column; align-items:center; justify-content:center; gap:14px; padding:16px; text-align:center; }
      #padSetup h3 { margin:0; color:#ffd740; letter-spacing:4px; font-size:18px; }
      #padSetup .ask { font-size:30px; font-weight:900; color:#00e676; letter-spacing:3px; text-shadow:0 0 12px #00e676; }
      #padSetup .sub { font-size:12px; color:#b39ddb; letter-spacing:1px; }
      #padSetup .bar { width:70%; height:8px; border:1px solid #3a2e5c; }
      #padSetup .bar i { display:block; height:100%; background:#00e676; }
      #padSetup .row { display:flex; gap:12px; }
      #padSetup button { padding:10px 18px; font-size:13px; }
    `;
    document.head.appendChild(st);
  }
  function rawPad(index) { const all = navigator.getGamepads ? navigator.getGamepads() : []; return all[index] || null; }
  function snapshot(gp) { return { b: Array.from(gp.buttons, bval), a: Array.from(gp.axes) }; }

  function start(slot, padIndex, onDone) {
    const gp = rawPad(padIndex);
    if (!gp) return false;
    css();
    ui = document.createElement('div'); ui.id = 'padSetup';
    ui.classList.add('listen');            // tells the menu navigator to leave the controller alone
    (document.getElementById('gameWrap') || document.body).appendChild(ui);
    run = { slot, padIndex, id: gp.id, step: 0, map: {}, base: snapshot(gp), phase: 'wait', best: null, t0: performance.now(), onDone };
    ui.addEventListener('click', (e) => {
      const b = e.target.closest('button'); if (!b) return;
      if (b.dataset.skip) next(true);
      else if (b.dataset.cancel) finish(false);
    });
    draw();
    requestAnimationFrame(tick);
    return true;
  }
  function draw() {
    if (!ui || !run) return;
    const st = STEPS[run.step];
    ui.innerHTML = `
      <h3>SET UP CONTROLLER — P${run.slot + 1}</h3>
      <div class="sub">${run.id.slice(0, 60)}</div>
      <div class="sub">PRESS AND RELEASE</div>
      <div class="ask">${st[1]}</div>
      <div class="bar"><i style="width:${Math.round(run.step / STEPS.length * 100)}%"></i></div>
      <div class="sub warn" style="color:#ff9100; min-height:14px;"></div>
      <div class="sub">${run.step + 1} / ${STEPS.length} &nbsp;·&nbsp; DOESN'T WORK OR NOT ON YOUR PAD? TAP SKIP</div>
      <div class="row"><button class="cyberBtn" data-skip="1">SKIP</button><button class="cyberBtn" data-cancel="1" style="border-color:#ff4081; color:#ff4081;">CANCEL</button></div>`;
  }
  function next(skipped) {
    if (!run) return;
    run.step++;
    run.phase = 'wait'; run.best = null;
    const gp = rawPad(run.padIndex); if (gp) run.base = snapshot(gp);
    if (run.step >= STEPS.length) finish(true); else draw();
  }
  function finish(ok) {
    if (run && ok) {
      profiles[run.id] = { map: run.map, when: Date.now() };
      save();
      if (window.Game.Fit) window.Game.Fit.toast('🎮 CONTROLLER SET UP — SAVED FOR THIS KIND OF PAD', false, 3500);
    }
    const cb = run && run.onDone;
    run = null;
    if (ui) { ui.remove(); ui = null; }
    if (cb) cb(ok);
  }
  function tick() {
    if (!run) return;
    requestAnimationFrame(tick);
    const gp = rawPad(run.padIndex);
    if (!gp) return;
    const base = run.base;
    if (run.phase === 'wait') {
      if (performance.now() - run.t0 < 250) return;        // ignore the press that opened the wizard
      // biggest change from where everything rested when this step began
      let best = null, bd = 0;
      gp.buttons.forEach((b, i) => { const d = Math.abs(bval(b) - base.b[i]); if (d > 0.5 && d > bd) { bd = d; best = { b: i, rest: base.b[i] > 0.5 ? 1 : 0 }; } });
      gp.axes.forEach((v, k) => {
        if (k < 4) return;                                   // 0-3 are the sticks
        const d = Math.abs(v - base.a[k]);
        if (d > 0.6 && d > bd) { bd = d; best = { a: k, rest: base.a[k], v }; }
      });
      if (best) {
        const usedBy = Object.keys(run.map).find(k => { const o = run.map[k]; return (best.b !== undefined && o.b === best.b) || (best.a !== undefined && o.a === best.a && Math.sign((o.v || 0) - (o.rest || 0)) === Math.sign(best.v - best.rest)); });
        if (usedBy !== undefined) {
          const name = (STEPS.find(st => String(st[0]) === String(usedBy)) || [0, '?'])[1];
          run.best = null; run.phase = 'taken';
          const w = ui && ui.querySelector('.warn');
          if (w) w.textContent = `THAT BUTTON IS ALREADY ${name.split(' (')[0]} — LET GO, THEN PRESS ${STEPS[run.step][1].split(' (')[0]} OR TAP SKIP`;
          return;
        }
        run.best = best; run.phase = 'release';
      }
    } else if (run.phase === 'taken') {
      const settled = gp.buttons.every((b, i) => Math.abs(bval(b) - base.b[i]) < 0.3) && gp.axes.every((v, k) => k < 4 || Math.abs(v - base.a[k]) < 0.3);
      if (settled) run.phase = 'wait';
    } else if (run.phase === 'release') {
      const s = run.best;
      if (s.a !== undefined) {                               // remember the furthest point the axis reached
        const v = gp.axes[s.a];
        if (Math.abs(s.rest) <= 1.05 && Math.abs(v - s.rest) > Math.abs(s.v - s.rest)) s.v = v;
      }
      const settled = gp.buttons.every((b, i) => Math.abs(bval(b) - base.b[i]) < 0.3) && gp.axes.every((v, k) => k < 4 || Math.abs(v - base.a[k]) < 0.3);
      if (settled) {
        run.map[STEPS[run.step][0]] = s;
        if (window.Game.Sound && window.Game.Sound.melee) try { window.Game.Sound.melee(); } catch (e) {}
        run.t0 = performance.now() - 250;
        next(false);
      }
    }
  }
  return { apply, has, clear, start, get running() { return !!run; } };
})();

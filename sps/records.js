// =========================================================
// RECORDS.JS - ARCADE SCOREBOARD + ANALYTICS
// * Arcade initials entry when you make the Top 10
// * Hangar scoreboard panel: Top 10, MVP robot snapshot, battle records
// * Full stats screen: ARCADE / BATTLE / PLAYERS tabs
// Everything is saved in the browser on this computer (localStorage).
// Load AFTER game.js, battle.js and specials.js.
// =========================================================

window.Game.Records = (function () {
  const KEY = 'labSPS_records_v2';
  const ARENA_NAMES = () => (window.Game.Battle ? window.Game.Battle.ARENAS.map(a => a.name) : []);
  let db = load();

  function blank() { return { runs: [], battles: [], players: {} }; }
  function load() {
    let d = null;
    try { d = JSON.parse(localStorage.getItem(KEY)); } catch (e) {}
    if (!d || !Array.isArray(d.runs)) {
      d = blank();
      // bring over the old Top 5 list
      try {
        const old = JSON.parse(localStorage.getItem('labSPS88_topScores'));
        if (Array.isArray(old)) old.forEach(r => d.runs.push({ name: String(r.mvp || 'SQUAD').replace(/\(.*\)/, '').slice(0, 6), score: r.score || 0, wave: r.wave || 1, date: '-', ts: 0, mvp: null, squad: [] }));
      } catch (e) {}
    }
    return d;
  }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(db)); } catch (e) {} }
  const today = () => new Date().toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: '2-digit' });
  const partsOf = f => ({ headId: f.headId, armId: f.armId === 'ripped' ? (f.orig && f.orig.armId) || 'saw' : f.armId, torsoId: f.torsoId, legId: f.legId === 'ripped' ? (f.orig && f.orig.legId) || 'cyber' : f.legId });
  const nameKey = n => String(n || 'P?').trim().toUpperCase().slice(0, 10);
  function player(name) {
    const k = nameKey(name);
    return db.players[k] || (db.players[k] = { name: k, best: 0, runs: 0, kills: 0, bestWave: 0, battles: 0, wins: 0, kos: 0, falls: 0, streak: 0, bestStreak: 0, arenas: {}, arms: {}, legs: {}, specials: 0, last: '' });
  }
  const bump = (obj, k) => { obj[k] = (obj[k] || 0) + 1; };
  const topOf = obj => Object.keys(obj || {}).sort((a, b) => obj[b] - obj[a])[0];
  const catName = (list, id) => { const c = window.Game.Catalog; const it = c && c[list].find(x => x.id === id); return it ? it.name : (id || '-'); };

  // ---------------- campaign runs ----------------
  let entry = null;   // pending initials entry
  function recordRun() {
    if (scoreSavedThisRun || teamScore <= 0 || window.Game.mode !== 'arena') return;
    scoreSavedThisRun = true;
    const sorted = squad.slice().sort((a, b) => (b.points || 0) - (a.points || 0));
    const mvp = sorted[0];
    const run = {
      name: '???', score: teamScore, wave, date: today(), ts: Date.now(),
      diff: window.Game.Settings ? window.Game.Settings.get().preset : 'NORMAL',
      mvp: mvp ? { name: mvp.label, parts: partsOf(mvp), color: mvp.neonColor, points: mvp.points || 0, kills: mvp.kills || 0 } : null,
      squad: squad.map(p => ({ name: p.label, cpu: !!p.isCpu, points: p.points || 0, kills: p.kills || 0, parts: partsOf(p), color: p.neonColor }))
    };
    squad.filter(p => !p.isCpu).forEach(p => {
      const pl = player(p.label);
      pl.runs++; pl.best = Math.max(pl.best, p.points || 0); pl.kills += p.kills || 0; pl.bestWave = Math.max(pl.bestWave, wave);
      pl.specials += p.specialsUsed || 0; bump(pl.arms, partsOf(p).armId); bump(pl.legs, partsOf(p).legId); pl.last = today();
    });
    db.runs.push(run);
    db.runs.sort((a, b) => b.score - a.score);
    const rank = db.runs.indexOf(run);
    db.runs = db.runs.slice(0, 10);
    if (rank >= 0 && rank < 10) {
      const seed = (mvp && !mvp.isCpu ? mvp.label : (squad.find(p => !p.isCpu) || {}).label || 'AAA').toUpperCase().replace(/[^A-Z]/g, '');
      entry = { run, rank, letters: (seed + 'AAA').slice(0, 3).split(''), pos: 0, t: 0, nav: [{}, {}, {}, {}] };
    } else run.name = mvp ? nameKey(mvp.label).slice(0, 6) : 'SQUAD';
    save(); renderPanel();
  }

  const LET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  function cycle(d) { const L = entry.letters, i = LET.indexOf(L[entry.pos]); L[entry.pos] = LET[(i + d + LET.length) % LET.length]; window.Game.Sound.melee(); }
  function confirmEntry() {
    entry.run.name = entry.letters.join('');
    save(); renderPanel();
    window.Game.Sound.powerup();
    entry = null;
  }
  // typing on the keyboard during entry
  window.addEventListener('keydown', e => {
    if (!entry) return;
    const k = e.key;
    if (/^[a-zA-Z0-9]$/.test(k)) { entry.letters[entry.pos] = k.toUpperCase(); entry.pos = Math.min(2, entry.pos + 1); window.Game.Sound.melee(); }
    else if (k === 'Backspace') entry.pos = Math.max(0, entry.pos - 1);
    else if (k === 'ArrowLeft') entry.pos = Math.max(0, entry.pos - 1);
    else if (k === 'ArrowRight') entry.pos = Math.min(2, entry.pos + 1);
    else if (k === 'ArrowUp') cycle(1);
    else if (k === 'ArrowDown') cycle(-1);
    else if (k === 'Enter') confirmEntry();
    else return;
    e.preventDefault(); e.stopImmediatePropagation();
  }, true);

  // drawn on top of the game-over screen; returns true while it's busy
  function gameOverEntry(time) {
    if (!entry) return false;
    entry.t++;
    ctx.fillStyle = 'rgba(5,3,13,0.92)'; ctx.fillRect(170, 110, 620, 330);
    ctx.strokeStyle = '#ffd740'; ctx.lineWidth = 3; ctx.strokeRect(170, 110, 620, 330);
    ctx.textAlign = 'center';
    ctx.fillStyle = Math.floor(time / 200) % 2 ? '#ffd740' : '#ff4081'; ctx.font = 'bold 34px monospace';
    ctx.fillText('NEW HIGH SCORE!', canvas.width / 2, 162);
    ctx.fillStyle = '#00e5ff'; ctx.font = 'bold 18px monospace';
    ctx.fillText(`#${entry.rank + 1}  —  ${entry.run.score} PTS  —  LEVEL ${entry.run.wave}`, canvas.width / 2, 196);
    ctx.fillStyle = '#b39ddb'; ctx.font = 'bold 13px monospace';
    ctx.fillText('ENTER YOUR INITIALS', canvas.width / 2, 236);
    entry.letters.forEach((ch, i) => {
      const x = canvas.width / 2 - 70 + i * 70, y = 310;
      const sel = i === entry.pos;
      ctx.fillStyle = sel ? 'rgba(255,215,64,0.15)' : 'rgba(255,255,255,0.05)'; ctx.fillRect(x - 28, y - 52, 56, 70);
      ctx.strokeStyle = sel ? '#ffd740' : '#3a2e5c'; ctx.lineWidth = 2; ctx.strokeRect(x - 28, y - 52, 56, 70);
      ctx.fillStyle = sel ? '#ffd740' : '#ffffff'; ctx.font = 'bold 48px monospace'; ctx.fillText(ch, x, y);
      if (sel) { ctx.fillStyle = '#ffd740'; ctx.font = 'bold 14px monospace'; ctx.fillText('▲', x, y - 60); ctx.fillText('▼', x, y + 34); }
    });
    ctx.fillStyle = '#00e676'; ctx.font = 'bold 12px monospace';
    ctx.fillText('STICK / ARROWS: CHANGE LETTER   ·   TYPE TO SPELL   ·   ATTACK / ENTER: NEXT & DONE', canvas.width / 2, 410);
    if (entry.t < 30) return true;
    for (let s = 0; s < 4; s++) {
      const inp = window.Game.readSlotInput(s);
      const n = entry.nav[s];
      const dy = inp.my < -0.5 ? -1 : inp.my > 0.5 ? 1 : 0, dx = inp.mx < -0.5 ? -1 : inp.mx > 0.5 ? 1 : 0;
      if (dy && dy !== n.dy) cycle(-dy);
      if (dx && dx !== n.dx) entry.pos = Math.max(0, Math.min(2, entry.pos + dx));
      n.dy = dy; n.dx = dx;
      if (inp.attack || inp.kick || inp.grab) { if (entry.pos < 2) entry.pos++; else { confirmEntry(); return true; } }
    }
    return true;
  }

  // ---------------- battles ----------------
  function recordBattle(st) {
    const r = st.results; if (!r) return;
    const winners = new Set(st.winners || []);
    const arena = st.arena ? st.arena.name : '?';
    const b = { ts: Date.now(), date: today(), arena, rule: st.cfg.rule, teams: !!st.cfg.teams, winnerText: r.winnerText,
      players: squad.map(f => ({ name: f.label, cpu: !!f.isCpu, level: f.cpuLevel, team: f.team, kos: f.kos || 0, falls: f.falls || 0, sds: f.sds || 0, won: winners.has(f), parts: partsOf(f), color: f.neonColor, specials: f.specialsUsed || 0 })) };
    db.battles.unshift(b); db.battles = db.battles.slice(0, 50);
    squad.filter(f => !f.isCpu).forEach(f => {
      const pl = player(f.label);
      pl.battles++; pl.kos += f.kos || 0; pl.falls += f.falls || 0; pl.specials += f.specialsUsed || 0;
      bump(pl.arenas, arena); bump(pl.arms, partsOf(f).armId); bump(pl.legs, partsOf(f).legId); pl.last = today();
      if (winners.has(f)) { pl.wins++; pl.streak++; pl.bestStreak = Math.max(pl.bestStreak, pl.streak); } else pl.streak = 0;
    });
    save(); renderPanel();
  }

  // ---------------- robot snapshots (little live previews) ----------------
  function drawSnaps(time) {
    document.querySelectorAll('canvas.robotSnap').forEach(cv => {
      let parts; try { parts = JSON.parse(cv.dataset.parts); } catch (e) { return; }
      const dpr = window.devicePixelRatio || 1;
      const w = Math.max(10, Math.round(cv.clientWidth * dpr)), h = Math.max(10, Math.round(cv.clientHeight * dpr));
      if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
      const pc = cv.getContext('2d'); pc.setTransform(1, 0, 0, 1, 0, 0); pc.clearRect(0, 0, w, h);
      const col = cv.dataset.color || '#00e5ff';
      const g = pc.createRadialGradient(w / 2, h * 0.86, 2, w / 2, h * 0.86, w * 0.4);
      g.addColorStop(0, col + '66'); g.addColorStop(1, 'rgba(0,0,0,0)');
      pc.fillStyle = g; pc.beginPath(); pc.ellipse(w / 2, h * 0.86, w * 0.4, h * 0.08, 0, 0, Math.PI * 2); pc.fill();
      const saved = ctx; ctx = pc;
      try {
        const sc = Math.min(h / 125, w / 110);
        ctx.save(); ctx.translate(w / 2, h * 0.86); ctx.scale(sc, sc);
        drawCyborg({ x: 0, y: 0, z: 0, facing: 1, vx: 0, vy: 0, ...parts, neonColor: col, accentColor: '#ffd740', hp: 100, maxHp: 100 }, time, 1, true);
        ctx.restore();
      } finally { ctx = saved; }
    });
  }
  const baseHangar = window.Game.drawHangarPreviews;
  window.Game.drawHangarPreviews = function (t) { if (baseHangar) baseHangar(t); drawSnaps(t); };

  // ---------------- hangar panel ----------------
  function css() {
    if (document.getElementById('recordsCss')) return;
    const st = document.createElement('style'); st.id = 'recordsCss';
    st.textContent = `
      #leaderboardBox.scorePanel { display:grid; grid-template-columns: 1.5fr 0.8fr 1fr; gap:10px; width:100%; max-width:1100px; text-align:left;
        background:linear-gradient(180deg, rgba(20,12,40,0.6), rgba(8,5,20,0.78)); border:2px solid #ffd740; padding:8px 12px; font-size:11px; color:#e0e0e0; letter-spacing:0; box-shadow:0 0 14px rgba(255,215,64,0.25); }
      .scorePanel h4 { margin:0 0 4px; color:#ffd740; font-size:12px; letter-spacing:3px; }
      .scorePanel table { width:100%; border-collapse:collapse; }
      .scorePanel td { padding:1px 4px; white-space:nowrap; }
      .scorePanel tr:nth-child(1) td { color:#ffd740; font-weight:bold; }
      .scorePanel tr:nth-child(2) td { color:#e0e0e0; }
      .scorePanel tr:nth-child(3) td { color:#ffab91; }
      .scorePanel .dim { color:#9b8fc4; }
      .scorePanel .num { text-align:right; }
      .mvpBox { display:flex; flex-direction:column; align-items:center; border:1px solid #3a2e5c; background:rgba(4,2,12,0.35); position:relative; }
      .mvpBox canvas { width:100%; height:clamp(70px, 12vh, 120px); display:block; }
      .mvpBox .mvpName { color:#ffd740; font-weight:bold; font-size:12px; }
      .statLine { display:flex; justify-content:space-between; border-bottom:1px solid #2a1f4a; padding:2px 0; }
      .statLine b { color:#00e5ff; }
      .fullBtn { margin-top:6px; padding:4px 10px !important; font-size:11px !important; border-color:#ffd740 !important; color:#ffd740 !important; }
      @media (max-height: 760px) { .scorePanel .hideShort { display:none; } .mvpBox canvas { height:60px; } }
      #statsModal { display:none; position:absolute; inset:2% 3%; z-index:46; background:linear-gradient(180deg, rgba(14,8,34,0.98), rgba(5,3,13,0.98)); border:2px solid #ffd740;
        padding:12px 18px; color:#fff; font-family:'Courier New', monospace; flex-direction:column; gap:8px; overflow:auto; }
      #statsModal h2 { margin:0; text-align:center; color:#ffd740; letter-spacing:5px; font-size:22px; text-shadow:0 0 12px #ff9100; }
      #statsModal .tabs { display:flex; gap:6px; justify-content:center; }
      #statsModal .tabs button { padding:6px 16px; font-size:13px; }
      #statsModal .tabs button.on { background:#ffd740; color:#05030d; }
      #statsModal table { width:100%; border-collapse:collapse; font-size:12px; }
      #statsModal th { color:#b388ff; text-align:left; font-size:11px; padding:4px; border-bottom:1px solid #3a2e5c; }
      #statsModal td { padding:4px; border-bottom:1px solid #1f1638; vertical-align:middle; }
      #statsModal canvas.robotSnap { width:46px; height:52px; display:block; }
      #statsModal .big { font-size:15px; color:#ffd740; font-weight:bold; }
      #statsModal .cards { display:grid; grid-template-columns:repeat(auto-fill, minmax(150px, 1fr)); gap:8px; }
      #statsModal .rec { border:1px solid #3a2e5c; background:#110a22; padding:8px; text-align:center; }
      #statsModal .rec small { color:#9b8fc4; display:block; font-size:10px; letter-spacing:2px; }
      #statsModal .rec b { color:#ffd740; font-size:16px; display:block; margin:3px 0; }
      #statsModal .foot { display:flex; justify-content:center; gap:10px; }
      #statsModal .foot button { padding:8px 18px; font-size:12px; }
    `;
    document.head.appendChild(st);
  }

  function battleRecords() {
    const P = Object.values(db.players);
    const best = (key, min = 1) => P.filter(p => (p[key] || 0) >= min).sort((a, b) => b[key] - a[key])[0];
    const arenas = {}; db.battles.forEach(b => bump(arenas, b.arena));
    return { mostWins: best('wins'), mostKos: best('kos'), bestStreak: best('bestStreak'), favArena: topOf(arenas), total: db.battles.length };
  }

  function snapCanvas(parts, color, cls = 'robotSnap') {
    return `<canvas class="${cls}" data-parts='${JSON.stringify(parts)}' data-color="${color || '#00e5ff'}"></canvas>`;
  }

  function renderPanel() {
    const box = document.getElementById('leaderboardBox');
    if (!box) return;
    css();
    box.className = 'scorePanel';
    box.removeAttribute('style');
    const runs = db.runs.slice(0, 10);
    const rows = runs.length ? runs.map((r, i) => `<tr class="${i >= 5 ? 'hideShort' : ''}"><td>${i + 1}.</td><td>${r.name}</td><td class="num">${r.score}</td><td class="dim">LVL ${r.wave}${r.diff && r.diff !== 'NORMAL' ? ' · ' + r.diff : ''}</td><td class="dim">${r.date || ''}</td></tr>`).join('')
      : '<tr><td class="dim">No scores yet — deploy and set the first one!</td></tr>';
    const top = runs.find(r => r.mvp);
    const B = battleRecords();
    const line = (label, who, val) => `<div class="statLine"><span>${label}</span><span>${who ? `<b>${who.name}</b> ${val}` : '<span class="dim">—</span>'}</span></div>`;
    box.innerHTML = `
      <div><h4>ARCADE TOP 10</h4><table>${rows}</table></div>
      <div class="mvpBox">${top ? snapCanvas(top.mvp.parts, top.mvp.color) + `<div class="mvpName">MVP: ${top.mvp.name}</div><div class="dim" style="font-size:10px">${catName('arms', top.mvp.parts.armId)}</div>` : '<div class="dim" style="padding:20px 6px;text-align:center">MVP robot<br>shows up here</div>'}</div>
      <div><h4>BATTLE RECORDS</h4>
        ${line('MOST WINS', B.mostWins, B.mostWins ? B.mostWins.wins : '')}
        ${line('MOST KOs', B.mostKos, B.mostKos ? B.mostKos.kos : '')}
        ${line('BEST STREAK', B.bestStreak, B.bestStreak ? B.bestStreak.bestStreak + ' in a row' : '')}
        <div class="statLine hideShort"><span>FAVORITE ARENA</span><span>${B.favArena ? `<b>${B.favArena}</b>` : '<span class="dim">—</span>'}</span></div>
        <div class="statLine hideShort"><span>BATTLES PLAYED</span><span><b>${B.total}</b></span></div>
        <button class="cyberBtn fullBtn" id="openStats">FULL STATS ▸</button>
      </div>`;
  }

  // ---------------- full stats modal ----------------
  let modal = null, tab = 'arcade';
  function openModal() {
    css();
    if (!modal) {
      modal = document.createElement('div'); modal.id = 'statsModal';
      (document.getElementById('gameWrap') || document.body).appendChild(modal);
      modal.addEventListener('click', e => {
        const b = e.target.closest('button'); if (!b) return;
        if (b.dataset.tab) { tab = b.dataset.tab; renderModal(); }
        if (b.dataset.close) modal.style.display = 'none';
        if (b.dataset.reset) {
          if (b.dataset.reset === '1') { b.dataset.reset = '2'; b.textContent = 'TAP AGAIN TO ERASE EVERYTHING'; return; }
          db = blank(); save(); renderPanel(); renderModal();
        }
      });
    }
    renderModal(); modal.style.display = 'flex';
  }
  function renderModal() {
    const tabs = [['arcade', 'ARCADE'], ['battle', 'BATTLE'], ['players', 'PLAYERS']].map(([id, l]) => `<button class="cyberBtn ${tab === id ? 'on' : ''}" data-tab="${id}">${l}</button>`).join('');
    let body = '';
    if (tab === 'arcade') {
      body = db.runs.length ? `<table><tr><th>#</th><th>NAME</th><th>SCORE</th><th>LEVEL</th><th>MVP ROBOT</th><th>SQUAD (POINTS / ENEMIES SCRAPPED)</th><th>DATE</th></tr>` +
        db.runs.map((r, i) => `<tr><td class="big">${i + 1}</td><td class="big">${r.name}</td><td class="big">${r.score}</td><td>${r.wave}${r.diff ? '<br><span style="font-size:9px;color:#9b8fc4">' + r.diff + '</span>' : ''}</td>
          <td>${r.mvp ? `<div style="display:flex;align-items:center;gap:6px">${snapCanvas(r.mvp.parts, r.mvp.color)}<div><b style="color:${r.mvp.color}">${r.mvp.name}</b><br><span style="color:#9b8fc4;font-size:10px">${catName('arms', r.mvp.parts.armId)} · ${catName('legs', r.mvp.parts.legId)}</span></div></div>` : '-'}</td>
          <td style="font-size:11px">${(r.squad || []).map(s => `<span style="color:${s.color}">${s.name}${s.cpu ? '(CPU)' : ''}</span> ${s.points}/${s.kills}`).join(' &nbsp; ')}</td><td>${r.date}</td></tr>`).join('') + '</table>'
        : '<div style="text-align:center;color:#9b8fc4;padding:30px">No campaign runs yet. Hit DEPLOY SQUAD and get on the board!</div>';
    } else if (tab === 'battle') {
      const B = battleRecords();
      const rec = (label, who, val) => `<div class="rec"><small>${label}</small><b>${who ? who.name : '—'}</b>${who ? val : ''}</div>`;
      body = `<div class="cards">
          ${rec('MOST WINS', B.mostWins, B.mostWins && B.mostWins.wins + ' wins')}
          ${rec('MOST KOs', B.mostKos, B.mostKos && B.mostKos.kos + ' KOs')}
          ${rec('BEST WIN STREAK', B.bestStreak, B.bestStreak && B.bestStreak.bestStreak + ' in a row')}
          <div class="rec"><small>FAVORITE ARENA</small><b>${B.favArena || '—'}</b></div>
          <div class="rec"><small>BATTLES PLAYED</small><b>${B.total}</b></div>
        </div>
        <h4 style="color:#ffd740;letter-spacing:3px;margin:10px 0 4px">RECENT BATTLES</h4>` +
        (db.battles.length ? `<table><tr><th>DATE</th><th>ARENA</th><th>RULES</th><th>RESULT</th><th>FIGHTERS (KOs / FALLS)</th></tr>` +
          db.battles.slice(0, 15).map(b => `<tr><td>${b.date}</td><td>${b.arena}</td><td>${b.rule === 'stock' ? 'STOCK' : 'TIMED'}${b.teams ? ' · TEAMS' : ''}</td><td style="color:#ffd740">${b.winnerText}</td>
            <td style="font-size:11px">${b.players.map(p => `<span style="color:${p.color};${p.won ? 'font-weight:bold;text-decoration:underline' : ''}">${p.name}${p.cpu ? '·CPU' : ''}</span> ${p.kos}/${p.falls}`).join(' &nbsp; ')}</td></tr>`).join('') + '</table>'
          : '<div style="text-align:center;color:#9b8fc4;padding:20px">No battles yet. Try STADIUM BATTLE!</div>');
    } else {
      const P = Object.values(db.players).sort((a, b) => (b.wins + b.best / 1000) - (a.wins + a.best / 1000));
      body = P.length ? `<table><tr><th>PLAYER</th><th>FAVE ROBOT</th><th>BEST SCORE</th><th>BEST LEVEL</th><th>RUNS</th><th>ENEMIES SCRAPPED</th><th>BATTLES</th><th>WINS</th><th>WIN %</th><th>KOs</th><th>BEST STREAK</th><th>SPECIALS</th><th>FAVE ARENA</th><th>LAST PLAYED</th></tr>` +
        P.map(p => {
          const arm = topOf(p.arms), leg = topOf(p.legs);
          return `<tr><td class="big">${p.name}</td>
            <td><div style="display:flex;align-items:center;gap:6px">${arm ? snapCanvas({ headId: 'visor', armId: arm, torsoId: 'synth', legId: leg || 'cyber' }, '#00e5ff') : ''}<span style="font-size:10px;color:#9b8fc4">${arm ? catName('arms', arm) : '-'}<br>${leg ? catName('legs', leg) : ''}</span></div></td>
            <td>${p.best}</td><td>${p.bestWave || '-'}</td><td>${p.runs}</td><td>${p.kills}</td><td>${p.battles}</td><td>${p.wins}</td>
            <td>${p.battles ? Math.round(p.wins / p.battles * 100) + '%' : '-'}</td><td>${p.kos}</td><td>${p.bestStreak}</td><td>${p.specials}</td>
            <td style="font-size:10px">${topOf(p.arenas) || '-'}</td><td>${p.last || '-'}</td></tr>`;
        }).join('') + '</table><div style="color:#9b8fc4;font-size:10px;margin-top:4px">Stats follow the NAME typed on each hangar card — keep the same name to keep building your record.</div>'
        : '<div style="text-align:center;color:#9b8fc4;padding:30px">Player stats appear after the first run or battle. Type your name on a hangar card first!</div>';
    }
    modal.innerHTML = `<h2>SCOREBOARD &amp; STATS</h2><div class="tabs">${tabs}</div><div>${body}</div>
      <div class="foot"><button class="cyberBtn" data-reset="1" style="border-color:#ff1744;color:#ff1744">RESET ALL RECORDS</button><button class="cyberBtn" data-close="1" style="border-color:#00e676;color:#00e676">DONE</button></div>`;
  }
  document.addEventListener('click', e => { const b = e.target.closest('button'); if (b && b.id === 'openStats') openModal(); });

  // ---------------- take over the old leaderboard functions ----------------
  // eslint-disable-next-line no-func-assign
  recordRunToLeaderboard = recordRun;
  // eslint-disable-next-line no-func-assign
  getLeaderboard = () => db.runs.map(r => ({ mvp: r.name, score: r.score, wave: r.wave }));
  // eslint-disable-next-line no-func-assign
  renderLeaderboardBanner = renderPanel;
  renderPanel();

  return { recordRun, recordBattle, gameOverEntry, openModal, data: () => db };
})();

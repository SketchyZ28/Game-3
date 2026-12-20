// =========================================================
// BATTLE-EVENTS.JS - RANDOM FIELD EVENTS FOR STADIUM BATTLE
// Option on the battle setup screen: FIELD EVENTS OFF / SOME / LOTS / MAYHEM
//  * MISSILE STRIKE   - red target circles, then missiles slam down (single or barrage)
//  * ORBITAL LASER    - a satellite marks a lane, then a beam sweeps across it (JUMP to dodge!)
//  * SHOCK FLOOR      - floor tiles flash yellow, then electrify
//  * METEOR SHOWER    - flaming rocks rain down; watch the shadows
// Every event warns first, so it's always dodgeable. CPU bots try to dodge too.
// Load AFTER battle.js.
// =========================================================

window.Game.BattleEvents = (function () {
  const B = window.Game.Battle;
  const LEVELS = ['OFF', 'SOME', 'LOTS', 'MAYHEM'];
  const GAP = [0, [900, 1300], [520, 820], [260, 430]];
  const Y0 = 250, Y1 = 492;
  let events = [], booms = [], nextT = 600;
  if (B.setup.events === undefined) B.setup.events = 1;

  const A = () => B.state.arena;
  const level = () => (B.state.cfg && B.state.cfg.events) || 0;
  const alive = () => squad.filter(f => f && !f.out && !(f.respawnT > 0) && f.hp > 0);
  const rand = (a, b) => a + Math.random() * (b - a);
  const banner = (txt, col) => addPopup(cameraX + canvas.width / 2, 150, txt, col);
  const isBot = f => !f.slotHuman;
  const hit = (f, dmg, fromX, col) => { damageFighter(f, dmg, (Math.sign(f.x - fromX) || 1) * 40, col, null); };

  function spotNearFighter() {
    const fs = alive();
    const A0 = A();
    if (fs.length && Math.random() < 0.7) { const f = fs[Math.floor(Math.random() * fs.length)]; return { x: Math.max(A0.PL + 40, Math.min(A0.PR - 40, f.x + rand(-60, 60))), y: Math.max(Y0, Math.min(Y1, f.y + rand(-30, 30))) }; }
    return { x: rand(A0.PL + 50, A0.PR - 50), y: rand(Y0 + 10, Y1 - 10) };
  }

  // ---------------- spawning ----------------
  function pickType() {
    const id = A().id;
    const w = { missile: 4, laser: 2, shock: 2, meteor: 2 };
    if (id === 'orbital') w.laser += 3;
    if (id === 'haunted' || id === 'crusher') w.shock += 3;
    if (id === 'scrapyard' || id === 'overpass') w.missile += 2;
    if (id === 'rink' || id === 'colosseum') w.meteor += 2;
    let r = Math.random() * Object.values(w).reduce((a, b) => a + b, 0);
    for (const k in w) { r -= w[k]; if (r <= 0) return k; }
    return 'missile';
  }
  function spawn(type) {
    const L = level();
    if (type === 'missile') {
      const n = Math.random() < (L >= 2 ? 0.55 : 0.3) ? 3 + Math.floor(Math.random() * (L + 1)) : 1;
      banner(n > 1 ? '⚠ MISSILE BARRAGE INCOMING! ⚠' : '⚠ MISSILE STRIKE! ⚠', '#ff1744');
      for (let i = 0; i < n; i++) events.push({ type: 'missile', t: -i * 16, warn: 100, ...spotNearFighter() });
    } else if (type === 'laser') {
      const fs = alive(); const f = fs[Math.floor(Math.random() * fs.length)];
      const y = f ? Math.max(Y0 + 20, Math.min(Y1 - 20, f.y)) : rand(Y0 + 30, Y1 - 30);
      const dir = Math.random() < 0.5 ? 1 : -1;
      banner('⚠ ORBITAL LASER LOCKED ON — JUMP! ⚠', '#ff4fd8');
      events.push({ type: 'laser', t: 0, warn: 95, y, dir, hitSet: new Set() });
    } else if (type === 'shock') {
      const cols = 6, rows = 3, tiles = [];
      for (let c = 0; c < cols; c++) for (let r = 0; r < rows; r++) if (Math.random() < 0.38 + level() * 0.05) tiles.push({ c, r });
      if (!tiles.length) tiles.push({ c: 2, r: 1 });
      banner('⚠ SHOCK FLOOR! GET OFF THE YELLOW TILES! ⚠', '#ffd740');
      events.push({ type: 'shock', t: 0, warn: 95, on: 85, cols, rows, tiles, cd: new Map() });
    } else {
      banner('⚠ METEOR SHOWER! WATCH THE SHADOWS! ⚠', '#ff9100');
      const n = 5 + level() * 2;
      for (let i = 0; i < n; i++) events.push({ type: 'meteor', t: -i * 14, warn: 60, ...spotNearFighter() });
    }
    window.Game.Sound.missileWarn();
  }

  // ---------------- update ----------------
  function tileRect(e, tile) {
    const A0 = A(); const w = (A0.PR - A0.PL) / e.cols, h = (Y1 - Y0) / e.rows;
    return { x: A0.PL + tile.c * w, y: Y0 + tile.r * h, w, h };
  }
  function explode(x, y, r, dmg, col) {
    booms.push({ x, y, r, life: 28, col });
    shakeTimer = Math.max(shakeTimer, r > 60 ? 18 : 10);
    window.Game.Sound.boom();
    addSparks(x, y - 10, col, 26);
    alive().forEach(f => {
      const dx = (f.x - x) / r, dy = (f.y - y) / (r * 0.45);
      if (dx * dx + dy * dy < 1 && (f.z || 0) < 90) hit(f, dmg, x, col);
    });
  }
  function dodge(f, x, y, r) {
    // CPU bots step out of danger zones
    if (!isBot(f) || f.out) return;
    const dx = f.x - x, dy = f.y - y;
    if (Math.abs(dx) < r * 1.1 && Math.abs(dy) < r * 0.6) { f.x += (Math.sign(dx) || 1) * 2.2; f.y += (Math.sign(dy) || 1) * 1.2; }
  }

  function update() {
    const st = B.state;
    if (window.Game.mode !== 'battle' || !st.active || st.countdown > 0 || st.over || isPaused) return;
    if (st.frame <= 1) { events = []; booms = []; nextT = 360 + Math.random() * 240; }
    const L = level();
    if (!L) { events.length = 0; return; }
    if (--nextT <= 0) { const g = GAP[L]; nextT = Math.round(rand(g[0], g[1])); spawn(pickType()); }

    events.forEach(e => {
      e.t++;
      if (e.t <= 0) return;
      if (e.type === 'missile' || e.type === 'meteor') {
        const r = e.type === 'missile' ? 78 : 46;
        if (e.t < e.warn) { alive().forEach(f => dodge(f, e.x, e.y, r)); if (e.type === 'missile' && e.t % Math.max(6, 24 - Math.floor(e.t / 6)) === 0) window.Game.Sound.missileWarn(); }
        if (e.t === e.warn + 12) { explode(e.x, e.y, r, e.type === 'missile' ? 24 : 15, e.type === 'missile' ? '#ff5252' : '#ff9100'); e.done = true; }
      } else if (e.type === 'laser') {
        if (e.t < e.warn) { alive().forEach(f => { if (isBot(f) && f.legId !== 'ripped' && Math.abs(f.y - e.y) < 36 && f.z === 0 && e.t > e.warn - 20) f.vz = 12; }); }
        else {
          const A0 = A(); const k = (e.t - e.warn) / 70;
          e.bx = e.dir > 0 ? A0.PL - 40 + k * (A0.PR - A0.PL + 80) : A0.PR + 40 - k * (A0.PR - A0.PL + 80);
          if (e.t === e.warn) { window.Game.Sound.laser(); shakeTimer = Math.max(shakeTimer, 10); }
          if (e.t % 6 === 0) addSparks(e.bx, e.y, '#ff4fd8', 4);
          alive().forEach(f => { if (!e.hitSet.has(f) && Math.abs(f.x - e.bx) < 26 && Math.abs(f.y - e.y) < 28 && (f.z || 0) < 34) { e.hitSet.add(f); hit(f, 20, e.bx - e.dir * 50, '#ff4fd8'); } });
          if (k >= 1) e.done = true;
        }
      } else if (e.type === 'shock') {
        const onTile = f => e.tiles.some(tl => { const R = tileRect(e, tl); return f.x >= R.x && f.x < R.x + R.w && f.y >= R.y && f.y < R.y + R.h; });
        if (e.t < e.warn) alive().forEach(f => { if (isBot(f) && onTile(f)) { f.y += f.y < (Y0 + Y1) / 2 ? -1.5 : 1.5; f.x += f.x < (A().PL + A().PR) / 2 ? 1.5 : -1.5; } });
        else if (e.t < e.warn + e.on) {
          if (e.t === e.warn) { window.Game.Sound.laser(); shakeTimer = Math.max(shakeTimer, 6); }
          alive().forEach(f => {
            if ((f.z || 0) > 4 || !onTile(f) || (e.cd.get(f) || 0) > e.t) return;
            e.cd.set(f, e.t + 16); hit(f, 6, f.x - (f.facing || 1), '#80d8ff'); f.stunned = Math.max(f.stunned || 0, 10);
          });
        } else e.done = true;
      }
    });
    events = events.filter(e => !e.done);
    booms.forEach(b => b.life--); booms = booms.filter(b => b.life > 0);
  }

  // ---------------- drawing ----------------
  function drawGround(time) {
    if (window.Game.mode !== 'battle') return;
    events.forEach(e => {
      if (e.t <= 0) return;
      const sx = e.x - cameraX;
      if (e.type === 'missile' || e.type === 'meteor') {
        const r = e.type === 'missile' ? 78 : 46, k = Math.min(1, e.t / e.warn);
        ctx.save();
        if (e.type === 'missile') {
          const blink = Math.floor(time / (k > 0.7 ? 60 : 130)) % 2;
          ctx.strokeStyle = blink ? '#ff1744' : '#ff8a80'; ctx.lineWidth = 3;
          ctx.fillStyle = `rgba(255,23,68,${0.08 + k * 0.18})`;
          ctx.beginPath(); ctx.ellipse(sx, e.y, r, r * 0.45, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
          ctx.beginPath(); ctx.ellipse(sx, e.y, r * (1 - k) + 8, (r * (1 - k) + 8) * 0.45, 0, 0, Math.PI * 2); ctx.stroke();
          ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(sx - r - 8, e.y); ctx.lineTo(sx - 16, e.y); ctx.moveTo(sx + 16, e.y); ctx.lineTo(sx + r + 8, e.y);
          ctx.moveTo(sx, e.y - r * 0.45 - 6); ctx.lineTo(sx, e.y - 8); ctx.moveTo(sx, e.y + 8); ctx.lineTo(sx, e.y + r * 0.45 + 6); ctx.stroke();
        } else {
          ctx.fillStyle = `rgba(0,0,0,${0.15 + k * 0.4})`;
          ctx.beginPath(); ctx.ellipse(sx, e.y, r * (0.4 + k * 0.6), r * 0.4 * (0.4 + k * 0.6), 0, 0, Math.PI * 2); ctx.fill();
          ctx.strokeStyle = 'rgba(255,145,0,0.6)'; ctx.lineWidth = 2; ctx.stroke();
        }
        ctx.restore();
      } else if (e.type === 'laser' && e.t < e.warn) {
        const A0 = A(); const blink = Math.floor(time / 110) % 2;
        ctx.fillStyle = `rgba(255,79,216,${blink ? 0.22 : 0.1})`;
        ctx.fillRect(A0.PL - cameraX - 30, e.y - 26, A0.PR - A0.PL + 60, 52);
        ctx.strokeStyle = '#ff4fd8'; ctx.setLineDash([12, 8]); ctx.lineWidth = 2;
        ctx.strokeRect(A0.PL - cameraX - 30, e.y - 26, A0.PR - A0.PL + 60, 52); ctx.setLineDash([]);
        ctx.fillStyle = '#ff4fd8'; ctx.font = 'bold 14px monospace'; ctx.textAlign = 'center';
        const ax = e.dir > 0 ? A0.PL - cameraX : A0.PR - cameraX;
        ctx.fillText(e.dir > 0 ? '▶▶▶' : '◀◀◀', ax + e.dir * 40, e.y + 5);
      } else if (e.type === 'shock') {
        e.tiles.forEach(tl => {
          const R = tileRect(e, tl), x = R.x - cameraX;
          if (e.t < e.warn) {
            const blink = Math.floor(time / (e.t > e.warn * 0.7 ? 70 : 150)) % 2;
            ctx.fillStyle = `rgba(255,215,64,${blink ? 0.28 : 0.1})`; ctx.fillRect(x + 3, R.y + 3, R.w - 6, R.h - 6);
            ctx.strokeStyle = '#ffd740'; ctx.lineWidth = 2; ctx.strokeRect(x + 3, R.y + 3, R.w - 6, R.h - 6);
            ctx.strokeStyle = 'rgba(0,0,0,0.5)'; ctx.lineWidth = 6; ctx.beginPath();
            for (let s = -R.h; s < R.w; s += 22) { ctx.moveTo(x + Math.max(3, s), R.y + 3 + Math.max(0, -s)); ctx.lineTo(x + Math.min(R.w - 3, s + R.h), R.y + Math.min(R.h - 3, R.h + Math.min(0, R.w - s - R.h))); }
            ctx.stroke();
          } else {
            ctx.save(); ctx.globalCompositeOperation = 'lighter';
            ctx.fillStyle = `rgba(64,196,255,${0.25 + Math.random() * 0.15})`; ctx.fillRect(x + 3, R.y + 3, R.w - 6, R.h - 6);
            ctx.strokeStyle = '#e1f5fe'; ctx.lineWidth = 2;
            for (let b = 0; b < 3; b++) {
              ctx.beginPath(); let px = x + 6 + Math.random() * (R.w - 12), py = R.y + 4; ctx.moveTo(px, py);
              while (py < R.y + R.h - 6) { px += (Math.random() - 0.5) * 22; py += 8 + Math.random() * 8; ctx.lineTo(Math.max(x + 4, Math.min(x + R.w - 4, px)), Math.min(R.y + R.h - 4, py)); }
              ctx.stroke();
            }
            ctx.restore();
          }
        });
      }
    });
  }

  function drawAir(time) {
    if (window.Game.mode !== 'battle') return;
    events.forEach(e => {
      if (e.t <= 0) return;
      const sx = e.x - cameraX;
      if ((e.type === 'missile' || e.type === 'meteor') && e.t >= e.warn) {
        const k = (e.t - e.warn) / 12, y = -40 + (e.y + 40) * k;
        ctx.save(); ctx.translate(sx + (1 - k) * (e.type === 'meteor' ? 80 : 0), y);
        if (e.type === 'missile') {
          const g = ctx.createLinearGradient(0, -90, 0, 0); g.addColorStop(0, 'rgba(255,145,0,0)'); g.addColorStop(1, 'rgba(255,214,0,0.9)');
          ctx.fillStyle = g; ctx.fillRect(-5, -90, 10, 70);
          ctx.fillStyle = '#90a4ae'; ctx.strokeStyle = '#263238'; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.moveTo(-7, -30); ctx.lineTo(7, -30); ctx.lineTo(7, -6); ctx.lineTo(0, 4); ctx.lineTo(-7, -6); ctx.closePath(); ctx.fill(); ctx.stroke();
          ctx.fillStyle = '#ff1744'; ctx.fillRect(-7, -14, 14, 4);
          ctx.fillStyle = '#546e7a'; ctx.beginPath(); ctx.moveTo(-7, -30); ctx.lineTo(-13, -38); ctx.lineTo(-7, -22); ctx.moveTo(7, -30); ctx.lineTo(13, -38); ctx.lineTo(7, -22); ctx.fill();
        } else {
          ctx.rotate(-0.5);
          if (window.Game.Items && window.Game.Items.fireBall) { ctx.save(); ctx.translate(0, -30); window.Game.Items.fireBall(16, 0.4, -Math.PI / 2); ctx.restore(); }
          ctx.fillStyle = '#5d4037'; ctx.strokeStyle = '#3e2723'; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.moveTo(-12, -4); ctx.lineTo(-6, -14); ctx.lineTo(8, -12); ctx.lineTo(13, 0); ctx.lineTo(4, 10); ctx.lineTo(-9, 8); ctx.closePath(); ctx.fill(); ctx.stroke();
          ctx.fillStyle = '#ff6d00'; ctx.fillRect(-3, -4, 5, 3);
        }
        ctx.restore();
      } else if (e.type === 'laser') {
        const A0 = A();
        // satellite emitter overhead
        const satX = e.t < e.warn ? (e.dir > 0 ? A0.PL : A0.PR) - cameraX : e.bx - cameraX;
        ctx.save(); ctx.translate(satX, 70);
        ctx.fillStyle = '#37474f'; ctx.fillRect(-14, -8, 28, 16); ctx.fillStyle = '#1e88e5'; ctx.fillRect(-40, -5, 22, 10); ctx.fillRect(18, -5, 22, 10);
        ctx.fillStyle = Math.floor(time / 120) % 2 ? '#ff4fd8' : '#fff'; ctx.beginPath(); ctx.arc(0, 10, 5, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
        if (e.t >= e.warn) {
          ctx.save(); ctx.globalCompositeOperation = 'lighter';
          const g = ctx.createLinearGradient(satX - 22, 0, satX + 22, 0); g.addColorStop(0, 'rgba(255,79,216,0)'); g.addColorStop(0.5, 'rgba(255,200,250,0.95)'); g.addColorStop(1, 'rgba(255,79,216,0)');
          ctx.fillStyle = g; ctx.fillRect(satX - 22, 80, 44, e.y - 80);
          ctx.fillStyle = 'rgba(255,79,216,0.5)'; ctx.beginPath(); ctx.ellipse(satX, e.y, 34, 12, 0, 0, Math.PI * 2); ctx.fill();
          ctx.restore();
        }
      }
    });
    booms.forEach(b => {
      const k = 1 - b.life / 28, sx = b.x - cameraX;
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      const g = ctx.createRadialGradient(sx, b.y - 20, 4, sx, b.y - 20, b.r * (0.6 + k));
      g.addColorStop(0, `rgba(255,255,220,${1 - k})`); g.addColorStop(0.4, b.col); g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.globalAlpha = 1 - k; ctx.fillStyle = g; ctx.beginPath(); ctx.arc(sx, b.y - 20, b.r * (0.6 + k), 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = b.col; ctx.lineWidth = 4 * (1 - k); ctx.beginPath(); ctx.ellipse(sx, b.y, b.r * (0.3 + k * 1.1), b.r * 0.45 * (0.3 + k * 1.1), 0, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
    });
  }

  // ---------------- hook into Stadium Battle ----------------
  const baseUpdate = B.update, baseUnder = B.drawUnder, baseHud = B.drawHud;
  B.update = function (t) { baseUpdate(t); update(); };
  B.drawUnder = function (t) { baseUnder(t); drawGround(t); };
  B.drawHud = function (t) { drawAir(t); baseHud(t); };

  return { LEVELS, spawn, get events() { return events; } };
})();

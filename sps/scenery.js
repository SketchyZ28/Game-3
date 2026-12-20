// =========================================================
// SCENERY.JS - THEMED 90s ARCADE STAGES
// Replaces drawArenaBg() from game.js and adds a foreground layer.
// Stage 0: NEON CITY | Stage 1: SCRAPYARD FOUNDRY | Stage 2: ORBITAL STATION
// Load AFTER game.js.
// =========================================================

window.Game.Scenery = (function () {
  const HORIZON = 222;

  function seeded(seed) {
    let a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  // wrap a world x into screen space for a parallax layer that repeats every `period` px
  const wrap = (x, factor, period, margin = 200) => ((x - cameraX * factor) % period + period) % period - margin;

  function currentStage() {
    return window.Game.currentStageIdx ? window.Game.currentStageIdx() : 0;
  }

  // ---------- pre-generated layouts (stable every frame) ----------
  const city = (() => {
    const r = seeded(77);
    const far = []; let x = 0;
    while (x < 1600) { const w = 40 + r() * 60; far.push({ x, w, h: 30 + r() * 55 }); x += w + 4; }
    const near = []; x = 0;
    const signs = ['ROBO', 'ARCADE', '24H', 'NEO', 'BYTE', 'VHS'];
    const boards = ['CYBER COLA', 'ROBO-MART', 'MEGA BYTE', 'HYPER 99'];
    let si = 0, bi = 0;
    while (x < 2000) {
      const w = 60 + r() * 60; const h = 55 + r() * 80;
      const b = { x, w, h, hue: ['#ff2fd6', '#00e5ff', '#ffd740', '#7c4dff'][Math.floor(r() * 4)], seed: Math.floor(r() * 9999) };
      if (r() < 0.35) b.sign = signs[si++ % signs.length];
      else if (r() < 0.3) b.board = boards[bi++ % boards.length];
      if (r() < 0.5) b.antenna = true;
      near.push(b); x += w + 30 + r() * 70;
    }
    const puddles = [];
    for (let i = 0; i < 9; i++) puddles.push({ x: 180 + i * 330 + r() * 120, y: 270 + r() * 210, w: 40 + r() * 50 });
    return { far, near, nearPeriod: x, puddles };
  })();

  const yard = (() => {
    const r = seeded(31);
    const piles = [];
    for (let i = 0; i < 6; i++) {
      const pts = []; const w = 220 + r() * 160; const h = 55 + r() * 60;
      for (let k = 0; k <= 10; k++) pts.push([k / 10 * w, h * Math.sin(Math.PI * k / 10) * (0.75 + r() * 0.35)]);
      const junk = [];
      for (let j = 0; j < 6; j++) junk.push({ kind: ['head', 'wheel', 'pipe', 'head', 'wheel', 'tv'][j], fx: 0.12 + r() * 0.76, fy: 0.25 + r() * 0.55, s: 0.8 + r() * 0.6, rot: r() * 6 });
      piles.push({ x: i * 260 + r() * 60, w, h, pts, junk });
    }
    return { piles };
  })();

  const space = (() => {
    const r = seeded(9);
    const rocks = [];
    for (let i = 0; i < 7; i++) {
      const pts = []; const n = 7;
      for (let k = 0; k < n; k++) pts.push(0.65 + r() * 0.45);
      rocks.push({ x: r() * 1400, y: 30 + r() * 140, size: 6 + r() * 14, pts, spin: (r() - 0.5) * 0.002, drift: 0.01 + r() * 0.03 });
    }
    const land = [];
    for (let i = 0; i < 6; i++) land.push({ a: r() * 6.28, d: r() * 0.7, s: 0.25 + r() * 0.3 });
    return { rocks, land };
  })();

  // ================= STAGE 0: NEON CITY =================
  function drawSun(cx, cy, rad) {
    const glow = ctx.createRadialGradient(cx, cy, rad * 0.6, cx, cy, rad * 1.9);
    glow.addColorStop(0, 'rgba(255, 60, 150, 0.45)'); glow.addColorStop(1, 'rgba(255, 60, 150, 0)');
    ctx.fillStyle = glow; ctx.fillRect(cx - rad * 2, cy - rad * 2, rad * 4, rad * 2.2);

    ctx.save();
    ctx.beginPath();
    ctx.rect(cx - rad, cy - rad, rad * 2, rad * 1.05);
    let y = cy + rad * 0.08, h = 13, gap = 2.5;
    while (y < cy + rad) { ctx.rect(cx - rad, y, rad * 2, h); y += h + gap; h = Math.max(2, h - 2); gap += 1.7; }
    ctx.clip();
    const g = ctx.createLinearGradient(0, cy - rad, 0, cy + rad);
    g.addColorStop(0, '#fff27a'); g.addColorStop(0.45, '#ff9e3d'); g.addColorStop(0.8, '#ff2e88'); g.addColorStop(1, '#c2189b');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, rad, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  function drawWireMountains(factor, baseY, color, fill, peaks, seed) {
    const r = seeded(seed);
    const pts = []; for (let i = 0; i < peaks; i++) pts.push([i / peaks, 20 + r() * 55]);
    const period = 1200;
    for (let rep = -1; rep < 2; rep++) {
      const ox = wrap(0, factor, period, 0) + rep * period;
      ctx.fillStyle = fill; ctx.strokeStyle = color; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(ox, baseY);
      pts.forEach(([fx, h], i) => {
        const px = ox + fx * period + period / peaks / 2;
        ctx.lineTo(px - period / peaks / 2 + 6, baseY - (i % 2 ? h * 0.3 : 0));
        ctx.lineTo(px, baseY - h);
      });
      ctx.lineTo(ox + period, baseY); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.globalAlpha = 0.35;
      pts.forEach(([fx, h]) => {
        const px = ox + fx * period + period / peaks / 2;
        ctx.beginPath(); ctx.moveTo(px, baseY - h); ctx.lineTo(px - 14, baseY); ctx.moveTo(px, baseY - h); ctx.lineTo(px + 18, baseY); ctx.stroke();
      });
      ctx.globalAlpha = 1;
    }
  }

  function cityBg(t) {
    const sky = ctx.createLinearGradient(0, 0, 0, HORIZON);
    sky.addColorStop(0, '#05011a'); sky.addColorStop(0.45, '#1c0640'); sky.addColorStop(0.78, '#5a0f63'); sky.addColorStop(1, '#ff3d7f');
    ctx.fillStyle = sky; ctx.fillRect(0, 0, canvas.width, HORIZON);
    drawTwinklingStars(t, 0.04);

    drawSun(480 - (cameraX * 0.03) % 200, 150, 100);
    drawWireMountains(0.08, HORIZON - 40, '#ff4fd8', '#1d0738', 9, 5);

    // far skyline
    const farPeriod = 1600;
    city.far.forEach(b => {
      const sx = wrap(b.x, 0.2, farPeriod, 120);
      ctx.fillStyle = '#16072e'; ctx.fillRect(sx, HORIZON - b.h, b.w, b.h);
      ctx.fillStyle = 'rgba(255, 120, 220, 0.35)';
      for (let wy = HORIZON - b.h + 8; wy < HORIZON - 6; wy += 9) for (let wx = sx + 5; wx < sx + b.w - 5; wx += 8) if ((wx * 7 + wy * 13) % 5 === 0) ctx.fillRect(wx, wy, 2, 3);
    });

    // flying cars
    for (let i = 0; i < 4; i++) {
      const dir = i % 2 ? -1 : 1;
      const span = 1400;
      const raw = (t * (0.06 + i * 0.015) + i * 380) % span;
      const cx = (dir > 0 ? raw : span - raw) - 200 - (cameraX * 0.3) % 200;
      const cy = 70 + i * 26;
      ctx.save(); ctx.translate(cx, cy); ctx.scale(dir, 1);
      ctx.fillStyle = 'rgba(255, 64, 129, 0.25)'; ctx.fillRect(-46, -1, 34, 3);
      ctx.fillStyle = '#1b1430'; ctx.strokeStyle = '#7c4dff'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(-12, 3); ctx.lineTo(-10, -3); ctx.lineTo(-2, -6); ctx.lineTo(8, -6); ctx.lineTo(14, 1); ctx.lineTo(12, 4); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#ff1744'; ctx.fillRect(-13, -1, 3, 2);
      ctx.fillStyle = '#80d8ff'; ctx.fillRect(12, -1, 3, 2);
      ctx.restore();
    }

    // near skyline with lit windows, neon signs, billboards
    city.near.forEach(b => {
      const sx = wrap(b.x, 0.42, city.nearPeriod, 200);
      if (sx > canvas.width + 20 || sx + b.w < -20) return;
      const top = HORIZON - b.h;
      const g = ctx.createLinearGradient(0, top, 0, HORIZON);
      g.addColorStop(0, '#1e0a3c'); g.addColorStop(1, '#0a0418');
      ctx.fillStyle = g; ctx.fillRect(sx, top, b.w, b.h);
      ctx.strokeStyle = b.hue; ctx.globalAlpha = 0.55; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(sx, HORIZON); ctx.lineTo(sx, top); ctx.lineTo(sx + b.w, top); ctx.lineTo(sx + b.w, HORIZON); ctx.stroke();
      ctx.globalAlpha = 1;
      const r = seeded(b.seed);
      for (let wy = top + 10; wy < HORIZON - 10; wy += 13) {
        for (let wx = sx + 7; wx < sx + b.w - 10; wx += 12) {
          const v = r();
          if (v < 0.42) continue;
          const flick = v > 0.97 && Math.sin(t * 0.01 + wx) > 0.6;
          ctx.fillStyle = flick ? '#1e0a3c' : (v > 0.85 ? '#ffe082' : (v > 0.7 ? '#80deea' : 'rgba(255,140,220,0.55)'));
          ctx.fillRect(wx, wy, 6, 7);
        }
      }
      if (b.antenna) {
        ctx.strokeStyle = '#3a2a5c'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(sx + b.w * 0.6, top); ctx.lineTo(sx + b.w * 0.6, top - 26); ctx.stroke();
        ctx.fillStyle = Math.sin(t * 0.006 + b.seed) > 0 ? '#ff1744' : '#4a0010';
        ctx.fillRect(sx + b.w * 0.6 - 2, top - 29, 4, 4);
      }
      if (b.sign) {
        const on = Math.sin(t * 0.004 + b.seed) > -0.85 || Math.sin(t * 0.05) > 0;
        const bx = sx + 6, by = top + 14, h = b.sign.length * 14 + 8;
        ctx.fillStyle = '#0a0418'; ctx.fillRect(bx, by, 18, h);
        ctx.strokeStyle = on ? b.hue : '#3a2a5c'; ctx.lineWidth = 2; ctx.strokeRect(bx, by, 18, h);
        ctx.fillStyle = on ? b.hue : '#3a2a5c'; ctx.font = 'bold 12px monospace'; ctx.textAlign = 'center';
        if (on) { ctx.shadowColor = b.hue; ctx.shadowBlur = 10; }
        [...b.sign].forEach((ch, i) => ctx.fillText(ch, bx + 9, by + 17 + i * 14));
        ctx.shadowBlur = 0;
      }
      if (b.board) {
        const bw = Math.min(b.w - 10, 110), bx = sx + (b.w - bw) / 2, by = top - 34;
        ctx.strokeStyle = '#3a2a5c'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(bx + 10, by + 26); ctx.lineTo(bx + 10, top); ctx.moveTo(bx + bw - 10, by + 26); ctx.lineTo(bx + bw - 10, top); ctx.stroke();
        const bg = ctx.createLinearGradient(bx, by, bx + bw, by);
        bg.addColorStop(0, '#2a0a50'); bg.addColorStop(1, '#4a0a40');
        ctx.fillStyle = bg; ctx.fillRect(bx, by, bw, 26);
        ctx.strokeStyle = '#ffd740'; ctx.strokeRect(bx, by, bw, 26);
        ctx.fillStyle = '#ffd740'; ctx.font = 'bold 11px monospace'; ctx.textAlign = 'center';
        ctx.fillText(b.board, bx + bw / 2, by + 17);
        // chase lights
        for (let k = 0; k < 6; k++) {
          ctx.fillStyle = (Math.floor(t / 120) + k) % 3 === 0 ? '#ffffff' : '#ff4081';
          ctx.fillRect(bx + 4 + k * (bw - 8) / 5 - 1, by - 3, 3, 3);
        }
      }
    });

    // street
    const ground = ctx.createLinearGradient(0, HORIZON, 0, 520);
    ground.addColorStop(0, '#22103d'); ground.addColorStop(1, '#07030f');
    ctx.fillStyle = ground; ctx.fillRect(0, HORIZON, canvas.width, 300);
    ctx.fillStyle = '#2e1652'; ctx.fillRect(0, HORIZON, canvas.width, 16);
    ctx.fillStyle = '#00e5ff'; ctx.fillRect(0, HORIZON + 15, canvas.width, 2);
    ctx.fillStyle = 'rgba(0, 229, 255, 0.12)'; ctx.fillRect(0, HORIZON + 17, canvas.width, 6);
    drawFloorGrid('rgba(255, 64, 200, 0.16)');

    // lane dashes
    ctx.fillStyle = 'rgba(255, 215, 64, 0.55)';
    for (let x = -((cameraX) % 150); x < canvas.width; x += 150) ctx.fillRect(x, 378, 70, 5);

    // puddles reflecting the neon
    city.puddles.forEach(p => {
      const sx = p.x - cameraX;
      if (sx < -80 || sx > canvas.width + 80) return;
      ctx.fillStyle = 'rgba(90, 30, 160, 0.35)';
      ctx.beginPath(); ctx.ellipse(sx, p.y, p.w, p.w * 0.22, 0, 0, Math.PI * 2); ctx.fill();
      const shimmer = Math.sin(t * 0.004 + p.x) * 6;
      ctx.fillStyle = 'rgba(255, 64, 200, 0.5)'; ctx.fillRect(sx - p.w * 0.5 + shimmer, p.y - 2, p.w * 0.45, 2);
      ctx.fillStyle = 'rgba(0, 229, 255, 0.5)'; ctx.fillRect(sx + shimmer * -0.5, p.y + 3, p.w * 0.35, 2);
    });
  }

  function cityFg(t) {
    // street lamps in the foreground
    for (let i = 0; i < 6; i++) {
      const sx = 260 + i * 620 - cameraX * 1.18;
      if (sx < -60 || sx > canvas.width + 60) continue;
      const cone = ctx.createLinearGradient(0, 300, 0, 520);
      cone.addColorStop(0, 'rgba(255, 64, 200, 0.18)'); cone.addColorStop(1, 'rgba(255, 64, 200, 0)');
      ctx.fillStyle = cone;
      ctx.beginPath(); ctx.moveTo(sx + 22, 304); ctx.lineTo(sx - 40, 520); ctx.lineTo(sx + 90, 520); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#120820'; ctx.strokeStyle = '#7c4dff'; ctx.lineWidth = 1.5;
      ctx.fillRect(sx - 4, 296, 8, 224); ctx.strokeRect(sx - 4, 296, 8, 224);
      ctx.fillRect(sx - 4, 292, 34, 6);
      ctx.fillStyle = '#ff4fd8'; ctx.shadowColor = '#ff4fd8'; ctx.shadowBlur = 14;
      ctx.fillRect(sx + 14, 298, 18, 5); ctx.shadowBlur = 0;
    }
  }

  // ================= STAGE 1: SCRAPYARD FOUNDRY =================
  function drawJunk(j, x, y, t) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(j.rot * 0.3); ctx.scale(j.s, j.s);
    if (j.kind === 'head') {
      ctx.fillStyle = '#3d2413'; ctx.strokeStyle = '#a0522d'; ctx.lineWidth = 1.5;
      ctx.fillRect(-11, -9, 22, 18); ctx.strokeRect(-11, -9, 22, 18);
      const blink = Math.sin(t * 0.003 + j.rot * 10) > 0.3;
      ctx.fillStyle = blink ? '#ff1744' : '#3a0000';
      ctx.fillRect(-7, -3, 5, 4); ctx.fillRect(2, -3, 5, 4);
      ctx.fillStyle = '#1a0d05'; ctx.fillRect(-6, 4, 12, 2);
    } else if (j.kind === 'wheel') {
      ctx.rotate(t * 0.0003);
      ctx.strokeStyle = '#8d4a22'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(0, 0, 12, 0, Math.PI * 2); ctx.stroke();
      for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4; ctx.fillStyle = '#8d4a22'; ctx.fillRect(Math.cos(a) * 13 - 2, Math.sin(a) * 13 - 2, 4, 4); }
      ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(-12, 0); ctx.lineTo(12, 0); ctx.moveTo(0, -12); ctx.lineTo(0, 12); ctx.stroke();
    } else if (j.kind === 'tv') {
      ctx.fillStyle = '#2b1a10'; ctx.fillRect(-13, -10, 26, 20);
      ctx.fillStyle = Math.random() > 0.5 ? '#9e9e9e' : '#616161'; ctx.fillRect(-10, -7, 17, 14);
    } else {
      ctx.fillStyle = '#4e2a12'; ctx.fillRect(-22, -4, 44, 8);
      ctx.fillStyle = '#6d3a19'; ctx.fillRect(-24, -6, 6, 12); ctx.fillRect(18, -6, 6, 12);
    }
    ctx.restore();
  }

  function yardBg(t) {
    const sky = ctx.createLinearGradient(0, 0, 0, HORIZON);
    sky.addColorStop(0, '#0d0503'); sky.addColorStop(0.55, '#3b1406'); sky.addColorStop(1, '#c2410c');
    ctx.fillStyle = sky; ctx.fillRect(0, 0, canvas.width, HORIZON);
    drawTwinklingStars(t, 0.05, '#ffcc80');

    // rusty cratered moon
    const mx = 720 - (cameraX * 0.05) % 300, my = 68;
    const mg = ctx.createRadialGradient(mx - 14, my - 14, 6, mx, my, 48);
    mg.addColorStop(0, '#ffb74d'); mg.addColorStop(0.6, '#d84315'); mg.addColorStop(1, '#4e1505');
    ctx.fillStyle = mg; ctx.beginPath(); ctx.arc(mx, my, 46, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(78, 21, 5, 0.55)';
    [[-15, -8, 8], [12, 10, 11], [18, -18, 5], [-6, 20, 6]].forEach(([dx, dy, r]) => { ctx.beginPath(); ctx.arc(mx + dx, my + dy, r, 0, Math.PI * 2); ctx.fill(); });

    // factory silhouettes with sawtooth roofs + smokestacks
    for (let i = 0; i < 5; i++) {
      const fx = wrap(i * 300, 0.15, 1500, 200);
      ctx.fillStyle = '#240c05';
      ctx.fillRect(fx, HORIZON - 60, 220, 60);
      ctx.beginPath(); ctx.moveTo(fx, HORIZON - 60);
      for (let k = 0; k < 5; k++) { ctx.lineTo(fx + k * 44 + 30, HORIZON - 82); ctx.lineTo(fx + k * 44 + 44, HORIZON - 60); }
      ctx.fill();
      const stackX = fx + 160, stackTop = HORIZON - 150 - (i % 2) * 20;
      ctx.fillStyle = '#2e0f06'; ctx.fillRect(stackX, stackTop, 22, HORIZON - stackTop);
      for (let s = 0; s < 3; s++) { ctx.fillStyle = s % 2 ? '#e0e0e0' : '#c62828'; ctx.fillRect(stackX, stackTop + s * 8, 22, 8); }
      ctx.fillStyle = Math.sin(t * 0.005 + i) > 0 ? '#ff1744' : '#4a0000'; ctx.fillRect(stackX + 9, stackTop - 5, 4, 4);
      for (let k = 0; k < 6; k++) {
        const p = ((t * 0.00035 + k / 6 + i * 0.13) % 1);
        ctx.globalAlpha = 0.32 * (1 - p);
        ctx.fillStyle = '#6d5a52';
        ctx.beginPath(); ctx.arc(stackX + 11 + p * 50, stackTop - 6 - p * 110, 7 + p * 24, 0, Math.PI * 2); ctx.fill();
      }
      ctx.globalAlpha = 1;
      // furnace windows
      ctx.fillStyle = `rgba(255, ${120 + Math.floor(Math.sin(t * 0.004 + i) * 40)}, 0, 0.75)`;
      ctx.fillRect(fx + 20, HORIZON - 40, 30, 12); ctx.fillRect(fx + 80, HORIZON - 40, 30, 12);
    }

    // crane with swinging magnet + scrap car
    const cx = wrap(500, 0.38, 1700, 300);
    ctx.strokeStyle = '#ffab00'; ctx.lineWidth = 2;
    for (let y = HORIZON; y > 40; y -= 18) {
      ctx.strokeRect(cx, y - 18, 16, 18);
      ctx.beginPath(); ctx.moveTo(cx, y); ctx.lineTo(cx + 16, y - 18); ctx.stroke();
    }
    ctx.beginPath(); ctx.moveTo(cx - 40, 40); ctx.lineTo(cx + 230, 40); ctx.lineTo(cx + 230, 50); ctx.lineTo(cx - 40, 50); ctx.closePath(); ctx.stroke();
    for (let k = 0; k < 15; k++) { ctx.beginPath(); ctx.moveTo(cx - 40 + k * 18, 50); ctx.lineTo(cx - 22 + k * 18, 40); ctx.stroke(); }
    ctx.fillStyle = '#ffab00'; ctx.fillRect(cx - 12, 28, 36, 12);
    const swing = Math.sin(t * 0.0011) * 0.14;
    const hx = cx + 200, hy = 50, len = 95;
    const ex = hx + Math.sin(swing) * len, ey = hy + Math.cos(swing) * len;
    ctx.strokeStyle = '#5d4037'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(ex, ey); ctx.stroke();
    ctx.save(); ctx.translate(ex, ey); ctx.rotate(-swing);
    ctx.fillStyle = '#37474f'; ctx.fillRect(-18, 0, 36, 9);
    ctx.fillStyle = '#5d1f0a'; ctx.strokeStyle = '#ff7043';
    ctx.beginPath(); ctx.moveTo(-28, 10); ctx.lineTo(-20, 22); ctx.lineTo(24, 22); ctx.lineTo(30, 12); ctx.lineTo(12, 10); ctx.lineTo(4, 3); ctx.lineTo(-14, 3); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#1a0d05'; ctx.beginPath(); ctx.arc(-14, 23, 5, 0, 7); ctx.arc(18, 23, 5, 0, 7); ctx.fill();
    ctx.restore();

    // scrap piles full of robot parts
    yard.piles.forEach((p, idx) => {
      const sx = wrap(p.x, 0.5, 1560, 300);
      if (sx > canvas.width + 20 || sx + p.w < -20) return;
      ctx.fillStyle = '#2b140a'; ctx.strokeStyle = 'rgba(255, 122, 26, 0.6)'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(sx, HORIZON);
      p.pts.forEach(([px, py]) => ctx.lineTo(sx + px, HORIZON - py));
      ctx.lineTo(sx + p.w, HORIZON); ctx.closePath(); ctx.fill(); ctx.stroke();
      p.junk.forEach(j => drawJunk(j, sx + j.fx * p.w, HORIZON - p.h * (1 - j.fy) * 0.9, t));
      // welding sparks on some piles
      if (idx % 2 === 0) {
        const wx = sx + p.w * 0.5, wy = HORIZON - p.h * 0.75;
        ctx.fillStyle = '#ffffff'; ctx.fillRect(wx - 2, wy - 2, 4, 4);
        for (let k = 0; k < 12; k++) {
          const life = (t * 0.0022 + k / 12) % 1;
          ctx.fillStyle = life < 0.4 ? '#fff59d' : '#ff9100';
          ctx.fillRect(wx + (k - 6) * 3 * life * 2, wy + life * life * 55, 2, 2);
        }
      }
    });

    // rusted plate floor with rivets + hazard band
    const floor = ctx.createLinearGradient(0, HORIZON, 0, 520);
    floor.addColorStop(0, '#3e1f0e'); floor.addColorStop(1, '#120803');
    ctx.fillStyle = floor; ctx.fillRect(0, HORIZON, canvas.width, 300);
    ctx.save(); ctx.beginPath(); ctx.rect(0, HORIZON, canvas.width, 12); ctx.clip();
    ctx.fillStyle = '#ffc400'; ctx.fillRect(0, HORIZON, canvas.width, 12);
    ctx.fillStyle = '#111';
    for (let x = -(cameraX % 28) - 28; x < canvas.width + 28; x += 28) { ctx.beginPath(); ctx.moveTo(x, HORIZON + 12); ctx.lineTo(x + 12, HORIZON); ctx.lineTo(x + 24, HORIZON); ctx.lineTo(x + 12, HORIZON + 12); ctx.fill(); }
    ctx.restore();
    drawFloorGrid('rgba(255, 145, 0, 0.3)');
    ctx.fillStyle = 'rgba(255, 183, 77, 0.35)';
    for (let gy = 250; gy < 520; gy += 42) {
      const off = cameraX % 75;
      for (let gx = -150 - off; gx < canvas.width + 150; gx += 75) {
        const k = (gy - 220) / 300;
        const x = gx + (gx - 480) * 0.45 * k;
        ctx.fillRect(x + 5, gy + 4, 3, 3);
      }
    }
    // molten channels
    for (let i = 0; i < 10; i++) {
      const tx = i * 310 + 90 - cameraX;
      if (tx < -120 || tx > canvas.width + 60) continue;
      const pulse = 0.25 + Math.sin(t * 0.003 + i) * 0.12;
      const y = i % 2 === 0 ? 275 : 395;
      const mg2 = ctx.createLinearGradient(tx, y, tx + 110, y);
      mg2.addColorStop(0, `rgba(255, 61, 0, ${pulse})`); mg2.addColorStop(0.5, `rgba(255, 196, 0, ${pulse + 0.15})`); mg2.addColorStop(1, `rgba(255, 61, 0, ${pulse})`);
      ctx.fillStyle = mg2; ctx.fillRect(tx, y, 110, 44);
      ctx.strokeStyle = '#3e2723'; ctx.lineWidth = 3; ctx.strokeRect(tx, y, 110, 44);
      ctx.strokeStyle = 'rgba(62,39,35,0.9)'; ctx.lineWidth = 2;
      for (let k = 1; k < 5; k++) { ctx.beginPath(); ctx.moveTo(tx + k * 22, y); ctx.lineTo(tx + k * 22, y + 44); ctx.stroke(); }
    }
  }

  function yardFg(t) {
    // hanging chains with hooks
    for (let i = 0; i < 7; i++) {
      const sx = 140 + i * 480 - cameraX * 1.2;
      if (sx < -40 || sx > canvas.width + 40) continue;
      const len = 60 + (i % 3) * 25;
      const sway = Math.sin(t * 0.0015 + i) * 0.06;
      ctx.save(); ctx.translate(sx, 0); ctx.rotate(sway);
      ctx.strokeStyle = '#6d4c41'; ctx.lineWidth = 2.5;
      for (let y = 0; y < len; y += 9) {
        ctx.beginPath();
        if ((y / 9) % 2) ctx.ellipse(0, y + 4, 2, 5, 0, 0, Math.PI * 2);
        else ctx.ellipse(0, y + 4, 4, 5, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.strokeStyle = '#8d6e63'; ctx.lineWidth = 3.5;
      ctx.beginPath(); ctx.arc(-6, len + 8, 8, -0.2, Math.PI * 1.15); ctx.stroke();
      ctx.restore();
    }
  }

  // ================= STAGE 2: ORBITAL STATION =================
  function spaceBg(t) {
    ctx.fillStyle = '#03020d'; ctx.fillRect(0, 0, canvas.width, HORIZON);
    [[200, 80, 180, '124, 77, 255'], [620, 140, 220, '0, 229, 255'], [880, 40, 150, '255, 64, 129']].forEach(([x, y, r, c]) => {
      const nx = x - (cameraX * 0.03) % 960;
      const ng = ctx.createRadialGradient(nx, y, 0, nx, y, r);
      ng.addColorStop(0, `rgba(${c}, 0.18)`); ng.addColorStop(1, `rgba(${c}, 0)`);
      ctx.fillStyle = ng; ctx.fillRect(nx - r, y - r, r * 2, r * 2);
    });
    drawTwinklingStars(t, 0.06, '#cfe8ff');

    // blue homeworld
    const ex = 300 - (cameraX * 0.04) % 300, ey = 118;
    const eg = ctx.createRadialGradient(ex - 7, ey - 7, 3, ex, ey, 24);
    eg.addColorStop(0, '#80d8ff'); eg.addColorStop(0.7, '#1565c0'); eg.addColorStop(1, '#0d1b4a');
    ctx.fillStyle = eg; ctx.beginPath(); ctx.arc(ex, ey, 22, 0, Math.PI * 2); ctx.fill();
    ctx.save(); ctx.beginPath(); ctx.arc(ex, ey, 22, 0, Math.PI * 2); ctx.clip();
    ctx.fillStyle = 'rgba(105, 240, 174, 0.7)';
    space.land.forEach(l => { const a = l.a + t * 0.0001; ctx.beginPath(); ctx.ellipse(ex + Math.cos(a) * 22 * l.d, ey + Math.sin(l.a) * 14 * l.d, 9 * l.s + 3, 5 * l.s + 2, a, 0, Math.PI * 2); ctx.fill(); });
    ctx.restore();

    // big ringed planet with orbiting moon
    const px = 690 - (cameraX * 0.06) % 360, py = 120, pr = 46;
    const tilt = -0.32;
    ctx.strokeStyle = '#ff9100'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.ellipse(px, py, pr * 1.75, pr * 0.36, tilt, Math.PI, Math.PI * 2); ctx.stroke();
    const pg = ctx.createRadialGradient(px - 16, py - 18, 8, px, py, pr);
    pg.addColorStop(0, '#ea80fc'); pg.addColorStop(0.55, '#9c27b0'); pg.addColorStop(1, '#2a0a3d');
    ctx.fillStyle = pg; ctx.beginPath(); ctx.arc(px, py, pr, 0, Math.PI * 2); ctx.fill();
    ctx.save(); ctx.beginPath(); ctx.arc(px, py, pr, 0, Math.PI * 2); ctx.clip();
    ctx.globalAlpha = 0.22; ctx.fillStyle = '#ffffff';
    for (let k = -3; k <= 3; k++) ctx.fillRect(px - pr, py + k * 12 + Math.sin(k) * 4, pr * 2, 4);
    ctx.restore(); ctx.globalAlpha = 1;
    ctx.strokeStyle = '#ffab40'; ctx.lineWidth = 5; ctx.shadowColor = '#ff9100'; ctx.shadowBlur = 10;
    ctx.beginPath(); ctx.ellipse(px, py, pr * 1.75, pr * 0.36, tilt, 0, Math.PI); ctx.stroke(); ctx.shadowBlur = 0;
    const ma = t * 0.0005;
    const mx = px + Math.cos(ma) * pr * 2.1, my = py + Math.sin(ma) * pr * 0.5 - 20;
    ctx.fillStyle = '#ffd740'; ctx.beginPath(); ctx.arc(mx, my, 10, 0, Math.PI * 2); ctx.fill();

    // asteroids
    space.rocks.forEach(rk => {
      const sx = wrap(rk.x + t * rk.drift, 0.12, 1400, 100);
      ctx.save(); ctx.translate(sx, rk.y); ctx.rotate(t * rk.spin);
      ctx.fillStyle = '#3e3550'; ctx.strokeStyle = '#7e6f9c'; ctx.lineWidth = 1;
      ctx.beginPath();
      rk.pts.forEach((m, k) => { const a = k / rk.pts.length * Math.PI * 2; ctx[k ? 'lineTo' : 'moveTo'](Math.cos(a) * rk.size * m, Math.sin(a) * rk.size * m); });
      ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.restore();
    });

    // passing shuttle
    const shx = ((t * 0.045) % 3200) - 400, shy = 44;
    if (shx > -100 && shx < canvas.width + 100) {
      ctx.fillStyle = 'rgba(0, 229, 255, 0.35)'; ctx.fillRect(shx - 70, shy - 1, 50, 3);
      ctx.fillStyle = '#e0e0e0'; ctx.strokeStyle = '#90a4ae';
      ctx.beginPath(); ctx.moveTo(shx - 22, shy - 5); ctx.lineTo(shx + 18, shy - 5); ctx.lineTo(shx + 28, shy); ctx.lineTo(shx + 18, shy + 5); ctx.lineTo(shx - 22, shy + 5); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#263238'; ctx.beginPath(); ctx.moveTo(shx - 10, shy + 4); ctx.lineTo(shx - 20, shy + 14); ctx.lineTo(shx + 4, shy + 4); ctx.fill();
      ctx.fillStyle = '#00e5ff'; ctx.fillRect(shx + 12, shy - 3, 6, 3);
    }

    // station window frame: struts + top beam
    const strutPeriod = 260;
    for (let k = -1; k < 6; k++) {
      const sx = wrap(k * strutPeriod, 0.5, strutPeriod * 5, strutPeriod);
      const g = ctx.createLinearGradient(sx, 0, sx + 26, 0);
      g.addColorStop(0, '#0e0b26'); g.addColorStop(0.5, '#262058'); g.addColorStop(1, '#0e0b26');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.moveTo(sx, 0); ctx.lineTo(sx + 26, 0); ctx.lineTo(sx + 34, HORIZON); ctx.lineTo(sx - 8, HORIZON); ctx.closePath(); ctx.fill();
      for (let y = 30; y < HORIZON - 50; y += 28) {
        ctx.fillStyle = Math.sin(t * 0.004 + y * 0.1 + k) > 0.2 ? '#00e5ff' : '#0b4a5a';
        ctx.fillRect(sx + 11, y, 4, 8);
      }
    }
    ctx.fillStyle = '#120e34'; ctx.fillRect(0, 0, canvas.width, 18);
    ctx.fillStyle = '#00e5ff'; ctx.fillRect(0, 18, canvas.width, 2);

    // machinery band with reactors + hologram billboard
    ctx.fillStyle = '#0d0a2a'; ctx.fillRect(0, HORIZON - 52, canvas.width, 52);
    ctx.strokeStyle = 'rgba(0, 229, 255, 0.35)'; ctx.lineWidth = 1;
    for (let x = -(cameraX * 0.5 % 60); x < canvas.width; x += 60) ctx.strokeRect(x, HORIZON - 50, 56, 46);
    for (let k = 0; k < 3; k++) {
      const rx = wrap(k * 480 + 140, 0.5, 1440, 200);
      const pulse = 0.5 + Math.sin(t * 0.004 + k) * 0.5;
      const rg = ctx.createLinearGradient(rx, 0, rx + 44, 0);
      rg.addColorStop(0, '#0b4a5a'); rg.addColorStop(0.5, `rgba(${Math.floor(120 + pulse * 135)}, 255, 255, 1)`); rg.addColorStop(1, '#0b4a5a');
      ctx.fillStyle = rg; ctx.fillRect(rx, HORIZON - 96, 44, 96);
      ctx.fillStyle = '#1c1650'; ctx.fillRect(rx - 6, HORIZON - 102, 56, 10); ctx.fillRect(rx - 6, HORIZON - 12, 56, 12);
      for (let b = 0; b < 4; b++) { ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fillRect(rx, HORIZON - 88 + b * 20, 44, 3); }
    }
    const hx = wrap(420, 0.5, 1440, 200);
    if (Math.random() > 0.04) {
      ctx.globalAlpha = 0.55 + Math.sin(t * 0.01) * 0.1;
      ctx.fillStyle = 'rgba(0, 229, 255, 0.12)';
      ctx.beginPath(); ctx.moveTo(hx + 60, HORIZON - 52); ctx.lineTo(hx - 20, HORIZON - 120); ctx.lineTo(hx + 140, HORIZON - 120); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#00e5ff'; ctx.lineWidth = 1.5; ctx.strokeRect(hx - 20, HORIZON - 150, 160, 30);
      ctx.fillStyle = '#80deea'; ctx.font = 'bold 13px monospace'; ctx.textAlign = 'center';
      ctx.fillText('SPARE PARTS SMASH', hx + 60, HORIZON - 130);
      ctx.fillStyle = 'rgba(0, 229, 255, 0.25)';
      ctx.fillRect(hx - 20, HORIZON - 150 + ((t * 0.05) % 30), 160, 2);
      ctx.globalAlpha = 1;
    }

    // deck
    const deck = ctx.createLinearGradient(0, HORIZON, 0, 520);
    deck.addColorStop(0, '#1a1548'); deck.addColorStop(0.5, '#100d30'); deck.addColorStop(1, '#07051a');
    ctx.fillStyle = deck; ctx.fillRect(0, HORIZON, canvas.width, 300);
    drawFloorGrid('rgba(0, 229, 255, 0.3)');
    // light pulses running along floor seams
    for (let gy = 250; gy < 520; gy += 84) {
      const lx = ((t * 0.35 + gy * 7) % 1400) - 200 - (cameraX % 1400) * 0;
      const lg = ctx.createLinearGradient(lx - 80, 0, lx, 0);
      lg.addColorStop(0, 'rgba(0,229,255,0)'); lg.addColorStop(1, 'rgba(178,255,255,0.9)');
      ctx.fillStyle = lg; ctx.fillRect(lx - 80, gy - 1, 80, 3);
    }
    drawSpaceshipTechFloor(t);
  }

  function spaceFg(t) {
    // drifting holo-dust motes
    for (let i = 0; i < 18; i++) {
      const x = ((i * 137 + t * 0.02 * (1 + i % 3)) % 1000) - 20 - (cameraX * 1.1) % 1000;
      const sx = ((x % 1000) + 1000) % 1000 - 20;
      const y = 240 + ((i * 89) % 270) + Math.sin(t * 0.002 + i) * 8;
      ctx.globalAlpha = 0.25 + 0.25 * Math.sin(t * 0.003 + i);
      ctx.fillStyle = i % 2 ? '#80deea' : '#ea80fc';
      ctx.fillRect(sx, y, 2, 2);
    }
    ctx.globalAlpha = 1;
  }

  const STAGE_NAMES = ['NEON CITY', 'SCRAPYARD FOUNDRY', 'ORBITAL STATION'];

  // stage painters: index -> { bg, fg }. levels.js registers stages 3+.
  const STAGES = [{ bg: cityBg, fg: cityFg }, { bg: yardBg, fg: yardFg }, { bg: spaceBg, fg: spaceFg }];

  return {
    HORIZON, currentStage, STAGE_NAMES, seeded, wrap,
    register(idx, bg, fg) { STAGES[idx] = { bg, fg }; },
    drawBackground(t) { const st = STAGES[currentStage()] || STAGES[0]; st.bg(t); },
    drawForeground(t) {
      if (window.Game.mode === 'hangar') return;
      const st = STAGES[currentStage()] || STAGES[0]; if (st.fg) st.fg(t);
    }
  };
})();

// Override the original background painter from game.js
// eslint-disable-next-line no-func-assign
drawArenaBg = function (time = 0) { window.Game.Scenery.drawBackground(time); };

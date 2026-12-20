// =========================================================
// PITS.JS - AWESOME THEMED CHASMS
// Replaces the pit drawing (collision is unchanged). Each stage gets its
// own chasm: rock strata walls, a glowing abyss, rising embers / mist /
// sparks, jagged rims, warning posts and crumbling debris.
// Load AFTER world-and-art.js and game.js.
// =========================================================

(function () {
  const HZ = 220, BOT = 520;
  //            rim        wall lit   wall dark  strata     glow             particle   theme
  const THEMES = [
    { rim: '#ff4fd8', lit: '#4a3a5c', dark: '#1a1026', strata: '#6a4a7c', glow: '255,64,200', part: '#ff80ab', kind: 'city' },
    { rim: '#ff9100', lit: '#5d3418', dark: '#1f0d04', strata: '#8d4a22', glow: '255,109,0', part: '#ffd740', kind: 'lava' },
    { rim: '#00e5ff', lit: '#263055', dark: '#0a0d22', strata: '#3a4a7a', glow: '0,229,255', part: '#80deea', kind: 'space' },
    { rim: '#ffd740', lit: '#3a3446', dark: '#120e18', strata: '#5a5266', glow: '255,46,136', part: '#ff80ab', kind: 'road' },
    { rim: '#76ff03', lit: '#2a1f3a', dark: '#0b0612', strata: '#3f2f55', glow: '118,255,3', part: '#ccff90', kind: 'toxic' },
    { rim: '#e1f5fe', lit: '#81d4fa', dark: '#0d3b66', strata: '#b3e5fc', glow: '128,216,255', part: '#ffffff', kind: 'ice' },
    { rim: '#ffc400', lit: '#455a64', dark: '#101418', strata: '#607d8b', glow: '255,145,0', part: '#ffab00', kind: 'factory' },
    { rim: '#ff4fd8', lit: '#4a3a5c', dark: '#1a1026', strata: '#6a4a7c', glow: '255,64,200', part: '#ff80ab', kind: 'city' },        // cortex core
    { rim: '#e1f5fe', lit: '#90a4ae', dark: '#1c2430', strata: '#cfd8dc', glow: '200,220,240', part: '#ffffff', kind: 'ice' }          // whiteout ridge
  ];
  const parts = new Map(); // gap -> rising particles

  // the exact same edges the fall-in check uses (see applyFloorHazards)
  const edgeL = (gap, y) => gap.x + 22 - ((y - HZ) / 300) * 68;
  const edgeR = (gap, y) => gap.x + gap.w - 18 + ((y - HZ) / 300) * 56;

  function jag(seed, i) { const v = Math.sin(seed * 12.9898 + i * 78.233) * 43758.5453; return v - Math.floor(v); }

  function drawPit(gap, time) {
    const T = THEMES[(window.Game.currentStageIdx ? window.Game.currentStageIdx() : 0) % THEMES.length] || THEMES[0];
    const cx = -cameraX;
    const seed = gap.x * 0.013;
    // rim outline with a jagged lip
    const L = [], R = [];
    for (let k = 0; k <= 12; k++) {
      const y = HZ + (BOT - HZ) * k / 12;
      L.push([edgeL(gap, y) + cx + (k && k < 12 ? (jag(seed, k) - 0.5) * 12 : 0), y]);
      R.push([edgeR(gap, y) + cx + (k && k < 12 ? (jag(seed + 5, k) - 0.5) * 12 : 0), y]);
    }
    const midX = (L[6][0] + R[6][0]) / 2;
    if (Math.max(...R.map(p => p[0])) < -80 || Math.min(...L.map(p => p[0])) > canvas.width + 80) return;

    ctx.save();
    // clip to the opening
    ctx.beginPath(); ctx.moveTo(L[0][0], L[0][1]);
    L.forEach(p => ctx.lineTo(p[0], p[1])); for (let k = R.length - 1; k >= 0; k--) ctx.lineTo(R[k][0], R[k][1]);
    ctx.closePath(); ctx.clip();

    // 1. the abyss: deep gradient with a glow far below
    const ab = ctx.createLinearGradient(0, HZ, 0, BOT);
    ab.addColorStop(0, T.dark); ab.addColorStop(0.6, '#020104'); ab.addColorStop(1, '#000000');
    ctx.fillStyle = ab; ctx.fillRect(L[12][0] - 20, HZ, R[12][0] - L[12][0] + 40, BOT - HZ);
    if (T.kind === 'space') {
      // hull breach: open space far below
      for (let s = 0; s < 40; s++) {
        const sx = midX - 70 + jag(seed, s) * 140, sy = HZ + 40 + jag(seed + 9, s) * 260;
        ctx.fillStyle = `rgba(255,255,255,${0.3 + 0.6 * Math.abs(Math.sin(time * 0.003 + s))})`; ctx.fillRect(sx, sy, 2, 2);
      }
    }
    const pulse = 0.35 + Math.sin(time * 0.003 + seed) * 0.12;
    const glow = ctx.createRadialGradient(midX, BOT + 40, 10, midX, BOT + 40, 260);
    glow.addColorStop(0, `rgba(${T.glow},${pulse + 0.25})`); glow.addColorStop(0.5, `rgba(${T.glow},${pulse * 0.4})`); glow.addColorStop(1, `rgba(${T.glow},0)`);
    ctx.fillStyle = glow; ctx.fillRect(midX - 300, HZ, 600, BOT - HZ + 40);

    // 2. inner walls dropping away (left wall lit, right wall in shadow)
    const wallW = Math.min(54, gap.w * 0.42);
    const wall = (pts, inward, light) => {
      ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]);
      pts.forEach(p => ctx.lineTo(p[0], p[1]));
      for (let k = pts.length - 1; k >= 0; k--) ctx.lineTo(pts[k][0] + inward * wallW * (0.55 + k / 24), pts[k][1] + 30 + k * 6);
      ctx.closePath();
      const g = ctx.createLinearGradient(pts[0][0], 0, pts[0][0] + inward * wallW, 0);
      g.addColorStop(0, light ? T.lit : T.dark); g.addColorStop(1, '#020104');
      ctx.fillStyle = g; ctx.fill();
    };
    wall(L, 1, true); wall(R, -1, false);
    // rock strata / plating lines on the walls
    ctx.lineWidth = 2;
    for (let b = 0; b < 6; b++) {
      ctx.strokeStyle = T.strata; ctx.globalAlpha = 0.5 - b * 0.07;
      for (const [pts, dir] of [[L, 1], [R, -1]]) {
        ctx.beginPath();
        pts.forEach((p, k) => { const x = p[0] + dir * (6 + b * 7) * (0.6 + k / 20), y = p[1] + 14 + b * 10 + k * 2; k ? ctx.lineTo(x, y) : ctx.moveTo(x, y); });
        ctx.stroke();
      }
    }
    ctx.globalAlpha = 1;
    // themed wall details
    for (let k = 1; k < 11; k += 2) {
      const lx = L[k][0] + 10, ly = L[k][1] + 24, rx = R[k][0] - 10, ry = R[k][1] + 24;
      if (T.kind === 'city' || T.kind === 'road') {
        ctx.strokeStyle = '#8d6e63'; ctx.lineWidth = 2; // rebar sticking out
        ctx.beginPath(); ctx.moveTo(lx, ly); ctx.lineTo(lx + 14, ly - 6); ctx.moveTo(rx, ry); ctx.lineTo(rx - 12, ry - 8); ctx.stroke();
        if (k === 5 && Math.random() < 0.3) addSparks(lx + 14 + cameraX, ly - 6, '#ffd740', 1); // broken cable sparking
      } else if (T.kind === 'ice') {
        ctx.fillStyle = 'rgba(255,255,255,0.75)'; // icicles
        ctx.beginPath(); ctx.moveTo(lx - 2, ly - 14); ctx.lineTo(lx + 6, ly - 14); ctx.lineTo(lx + 2, ly + 6); ctx.fill();
        ctx.beginPath(); ctx.moveTo(rx - 6, ry - 14); ctx.lineTo(rx + 2, ry - 14); ctx.lineTo(rx - 2, ry + 8); ctx.fill();
      } else if (T.kind === 'lava' || T.kind === 'factory') {
        ctx.fillStyle = `rgba(${T.glow},${0.5 + Math.sin(time * 0.01 + k) * 0.3})`; // glowing seams
        ctx.fillRect(lx, ly, 10, 3); ctx.fillRect(rx - 10, ry + 4, 10, 3);
      } else if (T.kind === 'toxic') {
        ctx.fillStyle = 'rgba(118,255,3,0.5)'; // dripping slime
        ctx.fillRect(lx + 3, ly - 4, 3, 8 + (time * 0.02 + k * 3) % 14);
      } else if (T.kind === 'space') {
        ctx.fillStyle = Math.sin(time * 0.008 + k) > 0 ? '#00e5ff' : '#0b4a5a'; // hull lights
        ctx.fillRect(lx, ly, 4, 4); ctx.fillRect(rx - 4, ry, 4, 4);
      }
    }
    if (T.kind === 'factory') {
      // a giant gear turning down in the dark
      ctx.save(); ctx.translate(midX, BOT - 10); ctx.rotate(time * 0.002);
      ctx.strokeStyle = 'rgba(255,171,0,0.45)'; ctx.lineWidth = 6;
      ctx.beginPath(); ctx.arc(0, 0, 44, 0, Math.PI * 2); ctx.stroke();
      for (let t = 0; t < 10; t++) { ctx.rotate(Math.PI / 5); ctx.fillStyle = 'rgba(255,171,0,0.45)'; ctx.fillRect(-6, -56, 12, 14); }
      ctx.restore();
    }
    if (T.kind === 'lava') {
      // bubbling lava surface far below
      ctx.fillStyle = 'rgba(255,145,0,0.55)';
      for (let k = 0; k < 6; k++) { const bx = midX - 60 + k * 24, by = BOT - 6 - Math.abs(Math.sin(time * 0.006 + k)) * 8; ctx.beginPath(); ctx.arc(bx, by, 6, 0, Math.PI * 2); ctx.fill(); }
    }
    // drifting fog
    for (let f = 0; f < 3; f++) {
      const fy = HZ + 110 + f * 70 + Math.sin(time * 0.001 + f) * 8;
      const fg = ctx.createLinearGradient(0, fy - 18, 0, fy + 18);
      fg.addColorStop(0, `rgba(${T.glow},0)`); fg.addColorStop(0.5, `rgba(${T.glow},0.12)`); fg.addColorStop(1, `rgba(${T.glow},0)`);
      ctx.fillStyle = fg; ctx.fillRect(L[12][0] - 20, fy - 18, R[12][0] - L[12][0] + 40, 36);
    }
    // rising particles (embers / bubbles / snow / sparks)
    let ps = parts.get(gap);
    if (!ps) { ps = []; for (let i = 0; i < 26; i++) ps.push({ u: Math.random(), y: Math.random(), s: 1 + Math.random() * 2.5, v: 0.002 + Math.random() * 0.004 }); parts.set(gap, ps); }
    ps.forEach(p => {
      p.y -= p.v; if (p.y < 0) { p.y = 1; p.u = Math.random(); }
      const y = HZ + p.y * (BOT - HZ);
      const k = Math.min(12, Math.floor((y - HZ) / (BOT - HZ) * 12));
      const x = L[k][0] + (R[k][0] - L[k][0]) * p.u + Math.sin(time * 0.003 + p.u * 10) * 6;
      ctx.globalAlpha = Math.min(1, p.y * 1.5) * 0.85;
      ctx.fillStyle = T.part; ctx.fillRect(x, y, p.s, p.s);
    });
    ctx.globalAlpha = 1;
    ctx.restore();

    // 3. glowing jagged rims + crumbling chunks
    ctx.save();
    ctx.shadowColor = T.rim; ctx.shadowBlur = 12;
    ctx.strokeStyle = T.rim; ctx.lineWidth = 3;
    ctx.beginPath(); L.forEach((p, k) => k ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])); ctx.stroke();
    ctx.beginPath(); R.forEach((p, k) => k ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])); ctx.stroke();
    ctx.restore();
    // cracks spreading into the floor
    ctx.strokeStyle = 'rgba(0,0,0,0.55)'; ctx.lineWidth = 1.5;
    [[L, -1, 0], [R, 1, 5]].forEach(([pts, dir, o]) => {
      for (let k = 2; k < 12; k += 3) {
        const [x, y] = pts[k];
        ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + dir * (10 + jag(seed + o, k) * 16), y - 4 + jag(seed, k + o) * 10); ctx.lineTo(x + dir * (20 + jag(seed + o, k + 1) * 20), y + jag(seed, k + 2) * 8); ctx.stroke();
      }
    });
    // loose rubble on the lip
    for (let k = 1; k < 12; k += 2) {
      [[L[k], -1], [R[k], 1]].forEach(([p, dir], j) => {
        ctx.fillStyle = j ? T.dark : T.lit;
        ctx.fillRect(p[0] + dir * (4 + jag(seed, k + j) * 8), p[1] - 3, 4 + jag(seed + 2, k) * 4, 3);
      });
    }
    // a chunk occasionally breaks off and tumbles in
    if (Math.random() < 0.01) {
      const k = 1 + Math.floor(Math.random() * 10), side = Math.random() < 0.5 ? L : R;
      addSparks(side[k][0] + cameraX, side[k][1], T.part, 3);
    }

    // 4. warning posts before the drop (front and back edges)
    [[L[0][0] - 18, HZ + 8], [L[12][0] - 34, BOT - 30]].forEach(([wx, wy], i) => {
      ctx.fillStyle = '#263238'; ctx.fillRect(wx, wy - 30, 4, 30);
      ctx.fillStyle = '#ffc400'; ctx.beginPath(); ctx.moveTo(wx + 2, wy - 46); ctx.lineTo(wx + 15, wy - 26); ctx.lineTo(wx - 11, wy - 26); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#000'; ctx.font = 'bold 12px monospace'; ctx.textAlign = 'center'; ctx.fillText('!', wx + 2, wy - 29);
      ctx.fillStyle = Math.floor(time / 300 + i) % 2 ? T.rim : '#3a2e5c'; ctx.beginPath(); ctx.arc(wx + 2, wy - 50, 3, 0, Math.PI * 2); ctx.fill();
    });
  }

  // ---------- floor traps drawn as real machines ----------
  function drawMagnet(tr, time) {
    const sx = tr.x - cameraX, y = tr.y;
    const active = squad.concat(enemies).some(f => f.hp > 0 && Math.hypot(f.x - tr.x, f.y - tr.y) < 56 && (f.z || 0) < 5);
    // recessed floor housing
    ctx.fillStyle = '#14171d'; ctx.beginPath(); ctx.ellipse(sx, y, 38, 13, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#ffc400'; ctx.lineWidth = 2; ctx.setLineDash([6, 5]); ctx.stroke(); ctx.setLineDash([]);
    // copper coil windings
    for (let k = 0; k < 4; k++) {
      ctx.strokeStyle = k % 2 ? '#b87333' : '#d4884a'; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.ellipse(sx, y - 2 - k * 2.5, 22 - k * 3, 7 - k * 0.8, 0, 0, Math.PI * 2); ctx.stroke();
    }
    // iron pole piece
    const g = ctx.createRadialGradient(sx - 3, y - 13, 1, sx, y - 11, 9);
    g.addColorStop(0, '#cfd8dc'); g.addColorStop(1, '#37474f');
    ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(sx, y - 11, 9, 4, 0, 0, Math.PI * 2); ctx.fill();
    // field arcs: faint idle, bright when it's pulling someone
    const amp = active ? 1 : 0.35, ph = time * (active ? 0.012 : 0.004);
    for (let k = 0; k < 3; k++) {
      const r = ((ph + k / 3) % 1);
      ctx.strokeStyle = `rgba(0,229,255,${amp * (1 - r) * 0.8})`; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.ellipse(sx, y - 6, 16 + r * 40, 5 + r * 13, 0, Math.PI, Math.PI * 2); ctx.stroke();
    }
    if (active && Math.random() < 0.3) addSparks(tr.x + (Math.random() - 0.5) * 20, y - 14, '#80deea', 1);
    ctx.fillStyle = active ? '#00e5ff' : '#455a64'; ctx.fillRect(sx + 26, y - 4, 5, 3); // status light
  }
  function drawGrinder(tr, time) {
    const sx = tr.x - cameraX, y = tr.y;
    const busy = squad.concat(enemies).some(f => f.hp > 0 && Math.hypot(f.x - tr.x, f.y - tr.y) < 30 && (f.z || 0) < 5);
    // steel floor slot with hazard border
    ctx.save(); ctx.beginPath(); ctx.ellipse(sx, y, 36, 12, 0, 0, Math.PI * 2); ctx.clip();
    ctx.fillStyle = '#ffc400'; ctx.fillRect(sx - 40, y - 14, 80, 28);
    ctx.fillStyle = '#111'; for (let k = -44; k < 44; k += 10) { ctx.beginPath(); ctx.moveTo(sx + k, y + 14); ctx.lineTo(sx + k + 7, y - 14); ctx.lineTo(sx + k + 12, y - 14); ctx.lineTo(sx + k + 5, y + 14); ctx.fill(); }
    ctx.restore();
    ctx.fillStyle = '#0b0d11'; ctx.beginPath(); ctx.ellipse(sx, y, 28, 8, 0, 0, Math.PI * 2); ctx.fill();
    // two counter-rotating toothed rollers
    [-1, 1].forEach(d => {
      ctx.save(); ctx.translate(sx + d * 10, y - 1); ctx.scale(1, 0.45); ctx.rotate(time * 0.02 * d * (busy ? 2.2 : 1));
      ctx.fillStyle = '#90a4ae'; ctx.beginPath();
      for (let k = 0; k < 14; k++) { const a = k / 14 * Math.PI * 2, r = k % 2 ? 8 : 11; ctx[k ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); }
      ctx.closePath(); ctx.fill(); ctx.strokeStyle = '#263238'; ctx.lineWidth = 1.5; ctx.stroke();
      ctx.fillStyle = '#37474f'; ctx.beginPath(); ctx.arc(0, 0, 3, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    });
    if (busy) for (let k = 0; k < 2; k++) addSparks(tr.x + (Math.random() - 0.5) * 16, y - 6, Math.random() < 0.5 ? '#ffd740' : '#ff6d00', 1);
  }

  // eslint-disable-next-line no-func-assign
  drawHazards = function (time) {
    pitGaps.forEach(gap => drawPit(gap, time));
    floorTraps.forEach(tr => {
      const sx = tr.x - cameraX;
      if (sx < -60 || sx > canvas.width + 60) return;
      if (tr.kind === 'magnet') drawMagnet(tr, time); else drawGrinder(tr, time);
    });
  };
})();

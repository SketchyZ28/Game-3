// =========================================================
// WORLDS.JS - the Moon and the snowy pass, plus extra detail
// layered onto the original backgrounds (sun rays, boats,
// planes, fireflies...). Loaded after scenery.js.
// A theme can also have:  near(t)   - a close parallax layer just behind the track
//                         finish(t) - what stands past the finish arch (default: beach palms)
// =========================================================

const STARS = [];
for (let i = 0; i < 220; i++) STARS.push({ x: seeded(i + 900), y: seeded(i + 901), s: 0.6 + seeded(i + 902) * 1.6, tw: seeded(i + 903) * 6, c: seeded(i + 904) });
const FLAKES = [];
for (let i = 0; i < 90; i++) FLAKES.push({ x: seeded(i + 1200), y: seeded(i + 1201), s: 1 + seeded(i + 1202) * 2.6, v: 0.4 + seeded(i + 1203) * 0.9, ph: seeded(i + 1204) * 6 });

// wraps one of a theme's layers so extra detail is drawn after the original
function addLayer(theme, layer, fn) { const orig = theme[layer]; theme[layer] = orig ? function (t) { orig.call(this, t); fn(t); } : fn; }
const wrapX = (x, span) => ((x % span) + span) % span;

// ---- shared bits ----
function drawPine(x, y, h, snow, col = '#24533a', g = ctx) {
  const w = h * 0.42;
  g.fillStyle = '#4e342e'; g.fillRect(x - h * 0.03, y - h * 0.16, h * 0.06, h * 0.18);
  for (let k = 0; k < 3; k++) {
    const ty = y - h * (0.12 + k * 0.27), tw = w * (1 - k * 0.26), th = h * 0.42;
    g.fillStyle = col; g.beginPath(); g.moveTo(x - tw, ty); g.lineTo(x, ty - th); g.lineTo(x + tw, ty); g.closePath(); g.fill();
    if (snow) { g.fillStyle = 'rgba(250,253,255,0.95)'; g.beginPath(); g.moveTo(x - tw * 0.9, ty - 1); g.quadraticCurveTo(x - tw * 0.3, ty - th * 0.25, x, ty - th); g.quadraticCurveTo(x + tw * 0.1, ty - th * 0.45, x + tw * 0.55, ty - th * 0.12); g.quadraticCurveTo(x, ty - th * 0.2, x - tw * 0.9, ty - 1); g.fill(); }
  }
}
function drawBirdV(x, y, f, s = 1) { ctx.beginPath(); ctx.moveTo(x - 7 * s, y - f * s); ctx.quadraticCurveTo(x - 3 * s, y - 3 * s, x, y); ctx.quadraticCurveTo(x + 3 * s, y - 3 * s, x + 7 * s, y - f * s); ctx.stroke(); }

// =================== more pop for the original worlds ===================
// ---- tropical morning: sun rays, warm haze, close jungle with flowers ----
addLayer(THEMES.tropic, 'sky', t => {
  if (window.SKYFX && SKYFX.on) return;
  const sx = W * 0.78, sy = H * 0.16;
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  for (let k = 0; k < 9; k++) {
    const a = 1.75 + k * 0.17 + Math.sin(t * 0.004 + k) * 0.03, L = H * 1.1, wdt = 0.035 + (k % 3) * 0.012;
    const g = ctx.createLinearGradient(sx, sy, sx + Math.cos(a) * L, sy + Math.sin(a) * L); g.addColorStop(0, 'rgba(255,245,200,0.11)'); g.addColorStop(1, 'rgba(255,245,200,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(sx + Math.cos(a - wdt) * L, sy + Math.sin(a - wdt) * L); ctx.lineTo(sx + Math.cos(a + wdt) * L, sy + Math.sin(a + wdt) * L); ctx.fill();
  }
  ctx.restore();
});
addLayer(THEMES.tropic, 'far', t => {   // morning haze sitting in the valleys
  const base = H * 0.66 + (-cam.y - 200) * SC * 0.08, g = ctx.createLinearGradient(0, base - 60 * SC, 0, base + 40 * SC);
  g.addColorStop(0, 'rgba(235,246,255,0)'); g.addColorStop(0.6, 'rgba(235,246,255,0.45)'); g.addColorStop(1, 'rgba(235,246,255,0)');
  ctx.fillStyle = g; ctx.fillRect(0, base - 60 * SC, W, 100 * SC);
});
THEMES.tropic.near = function (t) {
  const base = H * 0.72 + (-cam.y - 200) * SC * 0.32, f = 0.62, span = 900;
  for (let i = -1; i < W / (span * 0.5 * SC) + 2; i++) {
    const wx = Math.floor(cam.x * f / (span * 0.5)) + i, x = (wx * span * 0.5 - cam.x * f) * SC;
    const s = SC * (0.8 + seeded(wx + 70) * 0.5);
    // a clump of big leaves
    ctx.fillStyle = '#2f6e2a';
    for (let k = 0; k < 7; k++) { const a = -Math.PI / 2 + (k - 3) * 0.42 + Math.sin(t * 0.02 + wx + k) * 0.04, L = (60 + seeded(wx + k) * 40) * s;
      ctx.beginPath(); ctx.ellipse(x + Math.cos(a) * L * 0.5, base + Math.sin(a) * L * 0.5, L * 0.55, 11 * s, a, 0, 7); ctx.fill(); }
    ctx.fillStyle = 'rgba(160,230,110,0.25)';
    for (let k = 0; k < 7; k += 2) { const a = -Math.PI / 2 + (k - 3) * 0.42, L = (60 + seeded(wx + k) * 40) * s; ctx.beginPath(); ctx.ellipse(x + Math.cos(a) * L * 0.45, base + Math.sin(a) * L * 0.45 - 2 * s, L * 0.4, 3 * s, a, 0, 7); ctx.fill(); }
    // flowers
    if (seeded(wx + 80) < 0.7) for (let k = 0; k < 3; k++) {
      const fx = x + (seeded(wx + k + 81) - 0.5) * 90 * s, fy = base - (20 + seeded(wx + k + 85) * 40) * s, c = ['#ff4081', '#ffd740', '#ff6e40', '#ffffff'][(wx + k) & 3];
      ctx.fillStyle = c; for (let p = 0; p < 5; p++) { const a = p * 1.2566 + t * 0.002; ctx.beginPath(); ctx.ellipse(fx + Math.cos(a) * 4 * s, fy + Math.sin(a) * 4 * s, 4 * s, 2.4 * s, a, 0, 7); ctx.fill(); }
      ctx.fillStyle = '#ffeb3b'; ctx.beginPath(); ctx.arc(fx, fy, 1.8 * s, 0, 7); ctx.fill();
    }
  }
  // butterflies
  for (let k = 0; k < 4; k++) {
    const bx = wrapX(seeded(k + 120) * W * 1.5 + t * 0.7 - cam.x * 0.62 * SC, W + 100) - 50, by = base - (60 + seeded(k + 121) * 120) * SC + Math.sin(t * 0.05 + k * 2) * 20, fl = Math.abs(Math.sin(t * 0.35 + k));
    ctx.fillStyle = ['#ff9100', '#e040fb', '#40c4ff', '#ffd740'][k]; ctx.beginPath(); ctx.ellipse(bx - 3, by, 4 * fl + 0.5, 3, -0.4, 0, 7); ctx.ellipse(bx + 3, by, 4 * fl + 0.5, 3, 0.4, 0, 7); ctx.fill();
  }
};

// ---- Kelingking: fishing boats with wakes, seabirds riding the updraft ----
addLayer(THEMES.cliffs, 'far', t => {
  const hz = H * 0.3 + (-cam.y - 200) * SC * 0.04;
  for (let i = 0; i < 6; i++) {
    const span = W + 400, x = wrapX(seeded(i + 160) * span + t * (0.12 + seeded(i + 161) * 0.2) - cam.x * 0.1 * SC, span) - 200, y = hz + (30 + seeded(i + 162) * 180) * SC, s = SC * (0.5 + (y - hz) / (H - hz) * 1.3);
    ctx.strokeStyle = 'rgba(255,255,255,0.6)'; ctx.lineWidth = 1.5;
    for (let k = 1; k < 4; k++) { ctx.beginPath(); ctx.moveTo(x - 14 * s, y + 3 * s); ctx.lineTo(x - (14 + k * 26) * s, y + (3 + k * 4) * s); ctx.moveTo(x - 14 * s, y + 3 * s); ctx.lineTo(x - (14 + k * 26) * s, y + (3 - k * 2) * s); ctx.stroke(); }
    ctx.fillStyle = ['#ffffff', '#e53935', '#1e88e5', '#ffd740'][i % 4]; ctx.beginPath(); ctx.moveTo(x - 16 * s, y); ctx.lineTo(x + 18 * s, y); ctx.lineTo(x + 12 * s, y + 5 * s); ctx.lineTo(x - 12 * s, y + 5 * s); ctx.fill();   // jukung-style hull
    ctx.strokeStyle = '#5d4037'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x - 20 * s, y + 4 * s); ctx.lineTo(x + 22 * s, y + 4 * s); ctx.stroke();   // outriggers
    if (i % 2) { ctx.fillStyle = 'rgba(255,255,255,0.9)'; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y - 20 * s); ctx.lineTo(x + 12 * s, y - 2 * s); ctx.fill(); }
  }
});
addLayer(THEMES.cliffs, 'sky', t => {
  ctx.strokeStyle = 'rgba(30,40,55,0.75)'; ctx.lineWidth = 1.6;
  for (let k = 0; k < 5; k++) { const x = wrapX(seeded(k + 170) * W + Math.sin(t * 0.004 + k) * 120 - cam.x * 0.05 * SC, W + 100) - 50, y = H * (0.12 + seeded(k + 171) * 0.2) + Math.sin(t * 0.01 + k) * 14; drawBirdV(x, y, 2 + Math.sin(t * 0.04 + k) * 1.5, 1.4); }
});

// ---- Baltimore: light breaking through, a plane, pigeons, blinking tower lights, rooftop steam ----
addLayer(THEMES.city, 'sky', t => {
  const bx = W * 0.3 + Math.sin(t * 0.001) * W * 0.05;
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  for (let k = 0; k < 5; k++) { const x = bx + k * 46 - 90, g = ctx.createLinearGradient(0, H * 0.1, 0, H * 0.75); g.addColorStop(0, 'rgba(255,246,220,0.12)'); g.addColorStop(1, 'rgba(255,246,220,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(x, H * 0.1); ctx.lineTo(x + 26, H * 0.1); ctx.lineTo(x + 130 + k * 20, H * 0.75); ctx.lineTo(x + 60 + k * 18, H * 0.75); ctx.fill(); }
  ctx.restore();
  ctx.fillStyle = 'rgba(255,255,255,0.5)'; ctx.beginPath(); ctx.ellipse(bx - 20, H * 0.1, 160, 26, 0, 0, 7); ctx.fill();   // the bright gap in the clouds
  // a plane with a contrail
  const px = wrapX(t * 0.9 - cam.x * 0.01 * SC, W + 1400) - 300, py = H * 0.09;
  const cg = ctx.createLinearGradient(px - 420, 0, px, 0); cg.addColorStop(0, 'rgba(255,255,255,0)'); cg.addColorStop(1, 'rgba(255,255,255,0.75)');
  ctx.fillStyle = cg; ctx.fillRect(px - 420, py - 1.5, 412, 3);
  ctx.fillStyle = '#6d747b'; ctx.beginPath(); ctx.ellipse(px, py, 11, 2.2, 0, 0, 7); ctx.fill(); ctx.beginPath(); ctx.moveTo(px - 2, py); ctx.lineTo(px - 7, py + 6); ctx.lineTo(px + 1, py); ctx.fill(); ctx.beginPath(); ctx.moveTo(px - 9, py); ctx.lineTo(px - 12, py - 5); ctx.lineTo(px - 7, py); ctx.fill();
  // a flock of pigeons wheeling round
  ctx.strokeStyle = 'rgba(55,60,68,0.8)'; ctx.lineWidth = 1.3;
  const cx = wrapX(W * 0.6 + t * 0.3 - cam.x * 0.08 * SC, W + 300) - 150, cy = H * 0.28;
  for (let k = 0; k < 9; k++) { const a = t * 0.012 + k * 0.7, x = cx + Math.cos(a) * (40 + k * 6), y = cy + Math.sin(a * 1.3) * (14 + k * 2); drawBirdV(x, y, 1.5 + Math.sin(t * 0.3 + k) * 2, 0.7); }
});
addLayer(THEMES.city, 'mid', t => {
  const base = H * 0.72 + (-cam.y - 200) * SC * 0.12, f = 0.22, span = SKY_W * SC, off = ((cam.x * f * SC) % span + span) % span;
  for (const rep of [-1, 0, 1, 2]) for (const [kind, x, w, h] of SKYLINE) {
    const sx = rep * span + x * SC - off; if (sx > W + 50 || sx + w * SC < -50) continue;
    if (h >= 300) { ctx.fillStyle = Math.floor(t / 45 + x) % 2 ? '#ff1744' : 'rgba(120,20,20,0.6)'; ctx.beginPath(); ctx.arc(sx + w * SC / 2, base - h * SC - (kind === 'clock' ? 42 : kind === 'green' ? 12 : 16) * SC, 2.2 * SC + 1, 0, 7); ctx.fill(); }
    if (kind === 'office' || kind === 'tan' || kind === 'brick2') for (let k = 0; k < 5; k++) {   // steam from rooftop vents
      const p = ((t * 0.6 + k * 24 + x) % 120) / 120; ctx.fillStyle = `rgba(245,246,248,${0.45 * (1 - p)})`;
      ctx.beginPath(); ctx.arc(sx + w * SC * 0.75 + p * 26 * SC, base - h * SC - 8 * SC - p * 50 * SC, (4 + p * 12) * SC, 0, 7); ctx.fill();
    }
  }
  // warm window lights that flick on here and there
  ctx.fillStyle = 'rgba(255,214,120,0.85)';
  for (let k = 0; k < 40; k++) { const sx = wrapX(seeded(k + 1300) * span - off, span); if (sx > W) continue; if (Math.floor(t / 300 + k * 7) % 5 === 0) continue; ctx.fillRect(sx, base - (40 + seeded(k + 1301) * 220) * SC, 3 * SC, 3 * SC); }
});

// ---- sunset coast: shooting stars, a lighthouse sweeping the sea, fireflies ----
addLayer(THEMES.sunset, 'sky', t => {
  const c = Math.floor(t / 260), ph = (t % 260) / 40;
  if (ph < 1) { const x0 = seeded(c) * W * 0.8 + W * 0.1, y0 = seeded(c + 1) * H * 0.25, x = x0 + ph * 220, y = y0 + ph * 80;
    const g = ctx.createLinearGradient(x - 90, y - 33, x, y); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(1, `rgba(255,255,255,${0.9 * (1 - ph)})`);
    ctx.strokeStyle = g; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x - 90, y - 33); ctx.lineTo(x, y); ctx.stroke(); }
});
addLayer(THEMES.sunset, 'far', t => {
  const base = H * 0.78 + (-cam.y - 200) * SC * 0.05, span = W * 2.2, lx = wrapX(W * 0.2 - cam.x * 0.12 * SC, span) - W * 0.3, top = base - 70 * SC;
  if (lx < -200 || lx > W + 200) return;
  const a = Math.sin(t * 0.02) * 1.3;
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  const g = ctx.createRadialGradient(lx, top, 0, lx, top, W * 0.5); g.addColorStop(0, 'rgba(255,240,180,0.35)'); g.addColorStop(1, 'rgba(255,240,180,0)');
  ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(lx, top); ctx.lineTo(lx + Math.cos(a - 0.06) * W, top + Math.sin(a - 0.06) * W * 0.25); ctx.lineTo(lx + Math.cos(a + 0.06) * W, top + Math.sin(a + 0.06) * W * 0.25); ctx.fill();
  ctx.restore();
  ctx.fillStyle = '#e8e0d0'; ctx.beginPath(); ctx.moveTo(lx - 8 * SC, base); ctx.lineTo(lx - 5 * SC, top); ctx.lineTo(lx + 5 * SC, top); ctx.lineTo(lx + 8 * SC, base); ctx.fill();
  ctx.fillStyle = '#b71c1c'; for (const k of [0.3, 0.6]) ctx.fillRect(lx - 7 * SC, top + (base - top) * k, 14 * SC, 6 * SC);
  ctx.fillStyle = '#fff3c4'; ctx.fillRect(lx - 5 * SC, top - 8 * SC, 10 * SC, 8 * SC); ctx.fillStyle = '#2a0f3d'; ctx.beginPath(); ctx.moveTo(lx - 7 * SC, top - 8 * SC); ctx.lineTo(lx, top - 16 * SC); ctx.lineTo(lx + 7 * SC, top - 8 * SC); ctx.fill();
});
THEMES.sunset.near = function (t) {
  const base = H * 0.86 + (-cam.y - 200) * SC * 0.25;
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  for (let k = 0; k < 18; k++) {
    const x = wrapX(seeded(k + 1400) * W * 2 - cam.x * 0.5 * SC + Math.sin(t * 0.01 + k) * 30, W + 60) - 30, y = base - seeded(k + 1401) * H * 0.35 + Math.sin(t * 0.017 + k * 3) * 12, on = 0.5 + 0.5 * Math.sin(t * 0.06 + k * 1.7);
    const g = ctx.createRadialGradient(x, y, 0, x, y, 9); g.addColorStop(0, `rgba(220,255,120,${0.9 * on})`); g.addColorStop(1, 'rgba(220,255,120,0)'); ctx.fillStyle = g; ctx.fillRect(x - 9, y - 9, 18, 18);
  }
  ctx.restore();
};

// =================== THE MOON ===================
THEMES.moon = {
  surf: {
    moon: { top: '#a3a3a8', edge: '#e2e2e6' }, road: { top: '#5f6670', edge: '#c8ced6' }, dirt: { top: '#a3a3a8', edge: '#e2e2e6' }, rock: { top: '#7c7c82', edge: '#b9b9bf' },
    log: { top: '#8a8a90', edge: '#c9c9cf' }, stairs: { top: '#8e959e', edge: '#d0d6dd' }, cliff: { top: '#55555a' }, water: { top: '#29b6f6' }, sand: { top: '#a3a3a8', edge: '#e2e2e6' }
  },
  body: ['#6c6c72', '#232327'], grass: '#8a8a90', rail: '#90a4ae',
  sky(t) {
    const fx = window.SKYFX && SKYFX.on; if (fx) ctx.clearRect(0, 0, W, H);
    if (!fx) {
    const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#02030a'); g.addColorStop(0.7, '#070a1a'); g.addColorStop(1, '#10142a');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    // the milky way: a faint diagonal band of dust and stars
    ctx.save(); ctx.translate(W * 0.5 - cam.x * 0.004 * SC, H * 0.3); ctx.rotate(-0.35);
    const mw = ctx.createLinearGradient(0, -H * 0.12, 0, H * 0.12); mw.addColorStop(0, 'rgba(140,150,220,0)'); mw.addColorStop(0.5, 'rgba(170,160,230,0.16)'); mw.addColorStop(1, 'rgba(140,150,220,0)');
    ctx.fillStyle = mw; ctx.fillRect(-W, -H * 0.12, W * 2, H * 0.24); ctx.restore();
    for (const s of STARS) {
      const x = wrapX(s.x * W * 1.6 - cam.x * 0.006 * SC, W), y = s.y * H * 0.8;
      ctx.globalAlpha = 0.55 + 0.45 * Math.sin(t * 0.01 + s.tw); ctx.fillStyle = s.c < 0.12 ? '#ffd8a8' : (s.c < 0.24 ? '#a8c8ff' : '#ffffff'); ctx.fillRect(x, y, s.s, s.s);
    }
    ctx.globalAlpha = 1;
    }
    // Earth hanging in the sky: oceans, continents, drifting cloud, and the night side
    const ex = W * 0.74, ey = H * 0.2, er = Math.min(W, H) * 0.085;
    const glow = ctx.createRadialGradient(ex, ey, er * 0.9, ex, ey, er * 1.6); glow.addColorStop(0, 'rgba(110,180,255,0.35)'); glow.addColorStop(1, 'rgba(110,180,255,0)');
    ctx.fillStyle = glow; ctx.fillRect(ex - er * 2, ey - er * 2, er * 4, er * 4);
    ctx.save(); ctx.beginPath(); ctx.arc(ex, ey, er, 0, 7); ctx.clip();
    ctx.fillStyle = '#1f5fbf'; ctx.fillRect(ex - er, ey - er, er * 2, er * 2);
    const rot = t * 0.0006;
    ctx.fillStyle = '#4c9a46';
    for (let k = 0; k < 7; k++) { const u = wrapX(seeded(k + 1500) + rot, 1) * 2 - 1, v = (seeded(k + 1501) - 0.5) * 1.4; ctx.beginPath(); ctx.ellipse(ex + u * er * 1.2, ey + v * er, er * (0.18 + seeded(k + 1502) * 0.25), er * (0.12 + seeded(k + 1503) * 0.2), seeded(k + 1504) * 3, 0, 7); ctx.fill(); }
    ctx.fillStyle = 'rgba(214,190,130,0.7)'; for (let k = 0; k < 3; k++) { const u = wrapX(seeded(k + 1510) + rot, 1) * 2 - 1; ctx.beginPath(); ctx.ellipse(ex + u * er * 1.2, ey + (seeded(k + 1511) - 0.5) * er * 0.6, er * 0.12, er * 0.08, 0, 0, 7); ctx.fill(); }
    ctx.fillStyle = 'rgba(255,255,255,0.85)'; for (let k = 0; k < 9; k++) { const u = wrapX(seeded(k + 1520) + rot * 1.6, 1) * 2 - 1; ctx.beginPath(); ctx.ellipse(ex + u * er * 1.2, ey + (seeded(k + 1521) - 0.5) * er * 1.8, er * (0.2 + seeded(k + 1522) * 0.3), er * 0.05, 0.2, 0, 7); ctx.fill(); }
    ctx.fillStyle = 'rgba(255,255,255,0.9)'; ctx.beginPath(); ctx.ellipse(ex, ey - er * 0.93, er * 0.5, er * 0.12, 0, 0, 7); ctx.fill();
    const sh = ctx.createLinearGradient(ex - er, 0, ex + er, 0); sh.addColorStop(0.38, 'rgba(2,3,10,0)'); sh.addColorStop(0.58, 'rgba(2,3,10,0.6)'); sh.addColorStop(1, 'rgba(2,3,10,0.92)');
    ctx.fillStyle = sh; ctx.fillRect(ex - er, ey - er, er * 2, er * 2);
    ctx.restore();
    // the sun: a hard white glare
    if (!fx) {
    const sg = ctx.createRadialGradient(W * 0.12, H * 0.1, 2, W * 0.12, H * 0.1, W * 0.18); sg.addColorStop(0, 'rgba(255,255,255,1)'); sg.addColorStop(0.05, 'rgba(255,255,240,0.8)'); sg.addColorStop(0.2, 'rgba(200,210,255,0.12)'); sg.addColorStop(1, 'rgba(200,210,255,0)');
    ctx.fillStyle = sg; ctx.fillRect(0, 0, W * 0.5, H * 0.5);
    }
    // a satellite drifting past
    const sx = wrapX(t * 0.25, W + 200) - 100, sy = H * 0.07 + (t * 0.03 % 40);
    ctx.fillStyle = Math.floor(t / 20) % 4 ? '#ffffff' : '#ff5252'; ctx.fillRect(sx, sy, 2, 2);
  },
  far(t) {
    const base = H * 0.66 + (-cam.y - 200) * SC * 0.05;
    for (const [k, col, lit, f] of [[0, '#3a3a40', '#5a5a62', 0.05], [1, '#4c4c52', '#76767e', 0.09]]) {
      for (const p of farPeaks) {
        const x = (p.x * 1.3 + k * 170 - cam.x * f) * SC; if (x < -500 * SC || x > W + 500 * SC) continue;
        const h = p.h * (0.5 + k * 0.2) * SC, w = p.w * 1.2 * SC, b2 = base + k * 22 * SC, j = seeded(p.x) * 0.2;
        ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(x - w, b2); ctx.lineTo(x - w * 0.35, b2 - h * (0.7 + j)); ctx.lineTo(x - w * 0.1, b2 - h); ctx.lineTo(x + w * 0.2, b2 - h * 0.82); ctx.lineTo(x + w * 0.45, b2 - h * (0.5 + j)); ctx.lineTo(x + w, b2); ctx.fill();
        ctx.fillStyle = lit; ctx.beginPath(); ctx.moveTo(x - w, b2); ctx.lineTo(x - w * 0.35, b2 - h * (0.7 + j)); ctx.lineTo(x - w * 0.1, b2 - h); ctx.lineTo(x - w * 0.25, b2); ctx.fill();   // sunlit faces (sun is top-left)
      }
      ctx.fillStyle = col; ctx.fillRect(0, base + k * 22 * SC - 1, W, H);
    }
  },
  mid(t) {
    const base = H * 0.78 + (-cam.y - 200) * SC * 0.16, f = 0.3;
    const g = ctx.createLinearGradient(0, base - 40 * SC, 0, H); g.addColorStop(0, '#6a6a70'); g.addColorStop(1, '#3a3a40');
    ctx.fillStyle = g; ctx.fillRect(0, base, W, H - base);
    // craters on the plain
    for (let i = 0; i < 30; i++) {
      const x = wrapX(seeded(i + 1600) * 3600 - cam.x * f, 3600) * SC - 300 * SC; if (x < -200 || x > W + 200) continue;
      const y = base + (12 + seeded(i + 1601) * 90) * SC, r = (20 + seeded(i + 1602) * 70) * SC * (0.6 + (y - base) / (H - base));
      ctx.fillStyle = 'rgba(30,30,36,0.55)'; ctx.beginPath(); ctx.ellipse(x, y, r, r * 0.22, 0, 0, 7); ctx.fill();
      ctx.strokeStyle = 'rgba(215,215,222,0.5)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.ellipse(x, y, r, r * 0.22, 0, 0.1, Math.PI - 0.1); ctx.stroke();
    }
    // the moon base: domes, a radio mast, a parked lander
    const span = 4200, bx = wrapX(1500 - cam.x * f, span) * SC - 600 * SC;
    if (bx > -500 && bx < W + 500) {
      const by = base + 8 * SC, s = SC;
      ctx.strokeStyle = '#9aa3ad'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(bx - 40 * s, by); ctx.lineTo(bx - 40 * s, by - 120 * s); ctx.stroke();
      ctx.fillStyle = Math.floor(t / 30) % 2 ? '#ff1744' : '#4a0a10'; ctx.beginPath(); ctx.arc(bx - 40 * s, by - 122 * s, 3, 0, 7); ctx.fill();
      ctx.strokeStyle = '#cfd8dc'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(bx - 68 * s, by - 70 * s, 16 * s, -0.6, 2.2); ctx.stroke(); ctx.beginPath(); ctx.moveTo(bx - 68 * s, by - 70 * s); ctx.lineTo(bx - 40 * s, by - 60 * s); ctx.stroke();
      for (const [dx, r] of [[0, 46], [80, 32], [140, 24]]) {
        const dg = ctx.createLinearGradient(bx + (dx - r) * s, 0, bx + (dx + r) * s, 0); dg.addColorStop(0, '#f5f7fa'); dg.addColorStop(1, '#9aa5b0');
        ctx.fillStyle = dg; ctx.beginPath(); ctx.ellipse(bx + dx * s, by, r * s, r * 0.85 * s, 0, Math.PI, 0); ctx.fill();
        ctx.strokeStyle = 'rgba(80,90,100,0.4)'; ctx.lineWidth = 1; for (let k = 1; k < 3; k++) { ctx.beginPath(); ctx.ellipse(bx + dx * s, by, r * s * k / 3, r * 0.85 * s, 0, Math.PI, 0); ctx.stroke(); }
        ctx.fillStyle = 'rgba(255,214,120,0.9)'; ctx.fillRect(bx + (dx - r * 0.3) * s, by - r * 0.3 * s, r * 0.6 * s, 3 * s);
      }
      ctx.fillStyle = '#c0c8d0'; ctx.fillRect(bx + 24 * s, by - 10 * s, 40 * s, 8 * s); ctx.fillRect(bx + 104 * s, by - 8 * s, 18 * s, 6 * s);   // tunnels between domes
      const lx = bx + 240 * s;   // lander: gold foil body on four legs
      ctx.strokeStyle = '#b0b8c0'; ctx.lineWidth = 2; for (const d of [-1, 1]) { ctx.beginPath(); ctx.moveTo(lx + d * 12 * s, by - 26 * s); ctx.lineTo(lx + d * 30 * s, by); ctx.stroke(); }
      ctx.fillStyle = '#d4a017'; ctx.fillRect(lx - 18 * s, by - 40 * s, 36 * s, 18 * s); ctx.fillStyle = '#e6e9ed'; ctx.beginPath(); ctx.moveTo(lx - 14 * s, by - 40 * s); ctx.lineTo(lx - 8 * s, by - 58 * s); ctx.lineTo(lx + 10 * s, by - 58 * s); ctx.lineTo(lx + 16 * s, by - 40 * s); ctx.fill();
      ctx.fillStyle = '#263238'; ctx.fillRect(lx - 4 * s, by - 54 * s, 8 * s, 6 * s);
    }
  },
  // boulders beside the track, and a flag at the start
  decor(t, viewL, viewR) {
    for (let x = Math.floor(viewL / 160) * 160; x < viewR; x += 160) {
      const i = Math.round(x / 160); if (seeded(i + 1700) < 0.45) continue;
      const bx = x + seeded(i + 1701) * 100, y = groundY(bx); if (!isFinite(y) || surfAt(bx) !== 'moon') continue;
      const r = 6 + seeded(i + 1702) * 16;
      ctx.fillStyle = '#6e6e75'; ctx.beginPath(); ctx.ellipse(bx, y + 2, r * 1.3, r, 0, Math.PI, 0); ctx.fill();
      ctx.fillStyle = 'rgba(235,235,240,0.35)'; ctx.beginPath(); ctx.ellipse(bx - r * 0.4, y - r * 0.5, r * 0.6, r * 0.35, -0.4, 0, 7); ctx.fill();
    }
    const fx = 260, fy = groundY(fx);
    if (fx > viewL && fx < viewR && isFinite(fy)) {
      ctx.strokeStyle = '#cfd8dc'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(fx, fy); ctx.lineTo(fx, fy - 110); ctx.lineTo(fx + 60, fy - 110); ctx.stroke();   // (no wind: the flag hangs off a top bar)
      ctx.fillStyle = '#ff6d00'; ctx.fillRect(fx + 2, fy - 108, 58, 36); ctx.fillStyle = '#ffd740'; ctx.font = 'bold 16px monospace'; ctx.textAlign = 'center'; ctx.fillText('TB', fx + 31, fy - 84);
    }
  },
  finish(t) {
    const x = M.finish + 260, y = groundY(x); if (!isFinite(y)) return;
    ctx.fillStyle = '#c0c8d0'; ctx.beginPath(); ctx.ellipse(x + 80, y, 70, 56, 0, Math.PI, 0); ctx.fill();   // a dome to park in
    ctx.fillStyle = '#263238'; rr(x + 60, y - 32, 40, 32, 6); ctx.fill(); ctx.fillStyle = 'rgba(255,214,120,0.9)'; ctx.fillRect(x + 64, y - 28, 32, 4);
  }
};

// =================== FROSTBITE PASS (snow, with ice) ===================
THEMES.snow = {
  surf: {
    snow: { top: '#e6eff7', edge: '#ffffff' }, ice: { top: '#4fa8de', edge: '#e8f8ff' }, dirt: { top: '#e6eff7', edge: '#ffffff' }, rock: { top: '#6f7884', edge: '#c9d6e2' },
    log: { top: '#6d4c41', edge: '#f5f9fc' }, bridge: { top: '#8d6e63', edge: '#f5f9fc' }, stairs: { top: '#8d6e63', edge: '#f5f9fc' }, road: { top: '#5b6168', edge: '#d9e4ee' },
    cliff: { top: '#5d6b78' }, water: { top: '#1e88e5' }, sand: { top: '#e6eff7', edge: '#ffffff' }
  },
  body: ['#cfdeea', '#53687c'], grass: '#cfe3f1', rail: '#6d4c41',
  sky(t) {
    if (window.SKYFX && SKYFX.on) { ctx.clearRect(0, 0, W, H); return; }   // (shader sky lab) the sky is drawn behind the game
    const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#1f6fd1'); g.addColorStop(0.5, '#7fb8ec'); g.addColorStop(1, '#e6f3fc');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    const sx = W * 0.58, sy = H * 0.12, r = Math.min(W, H) * 0.045;
    const sg = ctx.createRadialGradient(sx, sy, r * 0.4, sx, sy, r * 6); sg.addColorStop(0, 'rgba(255,255,240,0.95)'); sg.addColorStop(0.15, 'rgba(255,255,240,0.3)'); sg.addColorStop(1, 'rgba(255,255,240,0)');
    ctx.fillStyle = sg; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(sx, sy, r, 0, 7); ctx.fill();
    ctx.save(); ctx.globalCompositeOperation = 'lighter';   // a sun halo, like on a cold bright day
    ctx.strokeStyle = 'rgba(255,255,255,0.12)'; ctx.lineWidth = 6; ctx.beginPath(); ctx.arc(sx, sy, r * 3.2, 0, 7); ctx.stroke(); ctx.restore();
    for (const c of clouds) {
      const span = W + 600, x = wrapX(c.x + t * c.v * 0.5 - cam.x * 0.02, span) - 300, y = H * c.y * 0.7, s = c.s * SC;
      ctx.fillStyle = 'rgba(255,255,255,0.8)'; [[0, 0, 34], [30, -10, 28], [60, 0, 32]].forEach(([dx, dy, r2]) => { ctx.beginPath(); ctx.arc(x + dx * s, y + dy * s, r2 * s, 0, 7); ctx.fill(); });
    }
  },
  far(t) {
    const base = H * 0.64 + (-cam.y - 200) * SC * 0.05;
    for (const [k, col, f] of [[0, '#7f9cbc', 0.05], [1, '#5f7fa3', 0.09]]) {
      for (const p of farPeaks) {
        const x = (p.x * 1.2 + k * 150 - cam.x * f) * SC; if (x < -500 * SC || x > W + 500 * SC) continue;
        const h = p.h * (0.9 + k * 0.25) * SC, w = p.w * 1.1 * SC, b2 = base + k * 26 * SC;
        ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(x - w, b2); ctx.lineTo(x - w * 0.15, b2 - h * 0.85); ctx.lineTo(x, b2 - h); ctx.lineTo(x + w * 0.25, b2 - h * 0.8); ctx.lineTo(x + w, b2); ctx.fill();
        ctx.fillStyle = 'rgba(250,253,255,0.95)'; ctx.beginPath(); ctx.moveTo(x - w * 0.42, b2 - h * 0.45); ctx.lineTo(x - w * 0.15, b2 - h * 0.85); ctx.lineTo(x, b2 - h); ctx.lineTo(x + w * 0.25, b2 - h * 0.8); ctx.lineTo(x + w * 0.42, b2 - h * 0.5); ctx.lineTo(x + w * 0.2, b2 - h * 0.6); ctx.lineTo(x + w * 0.05, b2 - h * 0.5); ctx.lineTo(x - w * 0.12, b2 - h * 0.62); ctx.lineTo(x - w * 0.25, b2 - h * 0.5); ctx.fill();
        ctx.fillStyle = 'rgba(120,150,190,0.35)'; ctx.beginPath(); ctx.moveTo(x, b2 - h); ctx.lineTo(x + w * 0.25, b2 - h * 0.8); ctx.lineTo(x + w * 0.42, b2 - h * 0.5); ctx.lineTo(x + w * 0.05, b2 - h * 0.5); ctx.fill();   // shadowed face
      }
      ctx.fillStyle = col; ctx.fillRect(0, b2Fix(base, k), W, H);
    }
    const hz = ctx.createLinearGradient(0, base - 30 * SC, 0, base + 60 * SC); hz.addColorStop(0, 'rgba(230,243,252,0)'); hz.addColorStop(1, 'rgba(230,243,252,0.6)');
    ctx.fillStyle = hz; ctx.fillRect(0, base - 30 * SC, W, 90 * SC);
  },
  mid(t) {
    const base = H * 0.78 + (-cam.y - 200) * SC * 0.18;
    for (const p of midHills) {
      const x = (p.x - cam.x * 0.38) * SC; if (x < -320 || x > W + 320) continue;
      const hh = p.h * SC;
      ctx.fillStyle = '#eef5fb'; ctx.beginPath(); ctx.ellipse(x, base, 150 * SC, hh, 0, Math.PI, 0); ctx.fill();
      ctx.fillStyle = 'rgba(150,180,210,0.3)'; ctx.beginPath(); ctx.ellipse(x + 40 * SC, base, 110 * SC, hh * 0.8, 0, Math.PI, 0); ctx.fill();
      if (p.tree < 0.8) for (let k = 0; k < 4; k++) { const px = x - 90 * SC + k * 55 * SC + seeded(p.k + k) * 20 * SC, py = base - hh * (0.25 + 0.45 * seeded(p.k + k + 9)); drawPine(px, py, (34 + seeded(p.k + k + 3) * 24) * SC, true, '#2b5d48'); }
      else {   // a log cabin with a smoking chimney
        const cx = x, cy = base - hh * 0.55, s = SC;
        ctx.fillStyle = '#6d4c41'; ctx.fillRect(cx - 22 * s, cy - 20 * s, 44 * s, 20 * s); ctx.fillStyle = '#fafdff'; ctx.beginPath(); ctx.moveTo(cx - 28 * s, cy - 18 * s); ctx.lineTo(cx, cy - 38 * s); ctx.lineTo(cx + 28 * s, cy - 18 * s); ctx.fill();
        ctx.fillStyle = '#ffcc66'; ctx.fillRect(cx - 12 * s, cy - 13 * s, 8 * s, 7 * s); ctx.fillStyle = '#5d4037'; ctx.fillRect(cx + 10 * s, cy - 40 * s, 6 * s, 14 * s);
        for (let k = 0; k < 5; k++) { const q = ((t * 0.5 + k * 30) % 150) / 150; ctx.fillStyle = `rgba(240,244,248,${0.6 * (1 - q)})`; ctx.beginPath(); ctx.arc(cx + 13 * s + q * 30 * s, cy - 42 * s - q * 60 * s, (3 + q * 9) * s, 0, 7); ctx.fill(); }
      }
    }
    ctx.fillStyle = '#eef5fb'; ctx.fillRect(0, base, W, H);
  },
  // falling snow, in front of the scenery
  near(t) {
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    for (const f of FLAKES) {
      const x = wrapX(f.x * W * 1.3 + Math.sin(t * 0.02 + f.ph) * 20 - cam.x * 0.4 * SC * f.v - t * 0.3, W), y = wrapX(f.y * H + t * f.v * 1.4 - cam.y * 0.4 * SC * f.v, H);
      ctx.beginPath(); ctx.arc(x, y, f.s * 0.8, 0, 7); ctx.fill();
    }
  },
  // pines along the trail, icicles off the drops
  decor(t, viewL, viewR) {
    for (let x = Math.floor(viewL / 130) * 130; x < viewR; x += 130) {
      const i = Math.round(x / 130); if (seeded(i + 1800) < 0.4) continue;
      const px = x + seeded(i + 1801) * 70, y = groundY(px); if (!isFinite(y) || surfAt(px) !== 'snow') continue;
      drawPine(px, y + 6, 90 + seeded(i + 1802) * 80, true, seeded(i + 1803) < 0.5 ? '#1f4d3a' : '#2b5d48');
    }
  },
  finish(t) {
    for (let k = 0; k < 6; k++) { const x = M.finish + 180 + k * 110 + seeded(k + 1850) * 40, y = groundY(x); if (isFinite(y)) drawPine(x, y + 6, 120 + seeded(k + 1851) * 70, true); }
  }
};
function b2Fix(base, k) { return base + k * 26 * SC - 1; }

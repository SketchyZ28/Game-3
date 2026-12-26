// =========================================================
// SCENERY.JS - backgrounds (parallax layers) and the ground.
// Each theme has: sky, far layer, mid layer, ground colours.
// Layers are separate functions so each can get more detail later
// (e.g. Bali-style rice terraces, temples, volcanoes).
// Uses globals from game.js: cam, track, M, groundY
// =========================================================

const farPeaks = [], midHills = [], clouds = [], birds = [];
for (let i = 0; i < 80; i++) farPeaks.push({ x: i * 260 + seeded(i) * 120, h: 140 + seeded(i + 9) * 170, w: 200 + seeded(i + 3) * 160, fall: seeded(i + 5) < 0.3, snow: seeded(i + 7) < 0.35 });
for (let i = 0; i < 140; i++) midHills.push({ x: i * 170 + seeded(i + 40) * 80, h: 60 + seeded(i + 41) * 90, tree: seeded(i + 42), k: i });
for (let i = 0; i < 10; i++) clouds.push({ x: seeded(i + 200) * 3000, y: 0.05 + seeded(i + 201) * 0.22, s: 0.35 + seeded(i + 202) * 0.55, v: 0.05 + seeded(i + 203) * 0.12 });
for (let i = 0; i < 6; i++) birds.push({ x: seeded(i + 300) * 2000, y: 0.15 + seeded(i + 301) * 0.2, ph: seeded(i + 302) * 6 });

// a sea stack: grey limestone pillar with a jungle cap and white surf at its foot
function drawStack(x, base, w, h, t, a) {
  ctx.save(); ctx.globalAlpha = a;
  ctx.fillStyle = '#6f6a60'; ctx.beginPath(); ctx.moveTo(x - w * 0.5, base); ctx.lineTo(x - w * 0.42, base - h * 0.75); ctx.quadraticCurveTo(x - w * 0.1, base - h * 1.05, x + w * 0.35, base - h * 0.8); ctx.lineTo(x + w * 0.5, base); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#3f9a2c'; ctx.beginPath(); ctx.moveTo(x - w * 0.46, base - h * 0.62); ctx.quadraticCurveTo(x - w * 0.15, base - h * 1.12, x + w * 0.38, base - h * 0.74); ctx.quadraticCurveTo(x + w * 0.1, base - h * 0.62, x - w * 0.46, base - h * 0.62); ctx.fill();
  ctx.strokeStyle = 'rgba(40,36,30,0.35)'; ctx.lineWidth = 1; for (let k = 1; k < 4; k++) { ctx.beginPath(); ctx.moveTo(x - w * 0.4, base - h * 0.55 + k * h * 0.13); ctx.lineTo(x + w * 0.42, base - h * 0.5 + k * h * 0.13); ctx.stroke(); }
  ctx.fillStyle = 'rgba(255,255,255,0.85)'; ctx.beginPath(); ctx.ellipse(x, base + 2, w * 0.75, 5 + Math.sin(t * 0.07 + x) * 1.5, 0, 0, 7); ctx.fill();
  ctx.restore();
}
function surfAt(x) { const P = track.pts; let lo = 0, hi = P.length - 2; while (lo < hi) { const m = (lo + hi + 1) >> 1; if (P[m][0] <= x) lo = m; else hi = m - 1; } return track.surf[lo]; }

const THEMES = {
  // ---------------- tropical morning (Bali-ish) ----------------
  tropic: {
    surf: {
      road: { top: '#6d6a63', edge: '#8d8a80' }, dirt: { top: '#9a5b34', edge: '#c07a45' }, grass: { top: '#4f8f2f', edge: '#7cc142' },
      terrace: { top: '#5aa03a', edge: '#9be15d' }, rock: { top: '#7a7d84', edge: '#a0a4ad' }, bridge: { top: '#8d6e63', edge: '#a1887f' },
      sand: { top: '#e0c38c', edge: '#f3dfb1' }, cliff: { top: '#6a3f22' }, water: { top: '#29b6f6' }, log: { top: '#6d4c41', edge: '#a1887f' }
    },
    body: ['#7a4426', '#2e170b'], grass: '#3f7d22', rail: '#5d4037',
    sky(t) {
      if (window.SKYFX && SKYFX.on) { ctx.clearRect(0, 0, W, H); return; }   // shader sky (js/sky.js) is drawn behind the game
      const g = ctx.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, '#3d8bd6'); g.addColorStop(0.55, '#8cc7f0'); g.addColorStop(0.85, '#d9f0fb'); g.addColorStop(1, '#fff6d8');
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
      // sun with a soft glow
      const sx = W * 0.78, sy = H * 0.16, r = Math.min(W, H) * 0.07;
      const sg = ctx.createRadialGradient(sx, sy, r * 0.3, sx, sy, r * 5); sg.addColorStop(0, 'rgba(255,250,210,0.9)'); sg.addColorStop(0.2, 'rgba(255,240,180,0.35)'); sg.addColorStop(1, 'rgba(255,240,180,0)');
      ctx.fillStyle = sg; ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = '#fffbe6'; ctx.beginPath(); ctx.arc(sx, sy, r, 0, 7); ctx.fill();
      // drifting clouds
      for (const c of clouds) {
        const span = W + 600, x = ((c.x + t * c.v - cam.x * 0.03) % span + span) % span - 300, y = H * c.y, s = c.s * SC;
        ctx.fillStyle = 'rgba(255,255,255,0.85)';
        [[0, 0, 40], [35, -12, 32], [70, 0, 36], [30, 10, 34], [-30, 6, 26]].forEach(([dx, dy, r2]) => { ctx.beginPath(); ctx.arc(x + dx * s, y + dy * s, r2 * s, 0, 7); ctx.fill(); });
        ctx.fillStyle = 'rgba(180,205,230,0.35)'; ctx.beginPath(); ctx.ellipse(x + 25 * s, y + 22 * s, 75 * s, 10 * s, 0, 0, 7); ctx.fill();
      }
      // birds
      ctx.strokeStyle = 'rgba(40,50,70,0.7)'; ctx.lineWidth = 1.5;
      for (const b of birds) {
        const x = ((b.x + t * 0.6 - cam.x * 0.08) % (W + 200) + W + 200) % (W + 200) - 100, y = H * b.y + Math.sin(t * 0.02 + b.ph) * 10, f = Math.sin(t * 0.25 + b.ph) * 4;
        ctx.beginPath(); ctx.moveTo(x - 7, y - f); ctx.quadraticCurveTo(x - 3, y - 3, x, y); ctx.quadraticCurveTo(x + 3, y - 3, x + 7, y - f); ctx.stroke();
      }
    },
    far(t) {
      const base = H * 0.62 + camYP() * SC * 0.05;
      // the volcano, with a lazy smoke plume
      const span = W * 2.4, vx = ((W * 0.35 - cam.x * 0.03 * SC) % span + span) % span - W * 0.5, vh = 270 * SC, vw = 330 * SC;
      ctx.fillStyle = '#7d93b0'; ctx.beginPath(); ctx.moveTo(vx - vw, base); ctx.lineTo(vx - 34 * SC, base - vh); ctx.lineTo(vx + 34 * SC, base - vh); ctx.lineTo(vx + vw, base); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.beginPath(); ctx.moveTo(vx - 34 * SC, base - vh); ctx.lineTo(vx + 34 * SC, base - vh); ctx.lineTo(vx + 70 * SC, base - vh * 0.78); ctx.lineTo(vx - 60 * SC, base - vh * 0.8); ctx.fill();
      for (let k = 0; k < 6; k++) { const p = ((t * 0.15 + k * 30) % 180) / 180; ctx.fillStyle = `rgba(235,235,240,${0.35 * (1 - p)})`; ctx.beginPath(); ctx.arc(vx + p * 90 * SC, base - vh - p * 120 * SC, (14 + p * 40) * SC, 0, 7); ctx.fill(); }
      // misty blue ridges
      for (const [k, col, f] of [[0, '#8fb3cf', 0.07], [1, '#6f9bb8', 0.1]]) {
        ctx.fillStyle = col;
        for (const p of farPeaks) {
          const x = (p.x + k * 130 - cam.x * f) * SC; if (x < -400 * SC || x > W + 400 * SC) continue;
          const h = p.h * (0.55 + k * 0.15) * SC, b2 = base + k * 14 * SC;
          ctx.beginPath(); ctx.moveTo(x - p.w * SC, b2); ctx.quadraticCurveTo(x - p.w * 0.3 * SC, b2 - h * 1.1, x, b2 - h); ctx.quadraticCurveTo(x + p.w * 0.4 * SC, b2 - h * 0.9, x + p.w * SC, b2); ctx.fill();
        }
      }
      // the sea on the horizon
      const sea = base + 26 * SC; const og = ctx.createLinearGradient(0, sea, 0, H); og.addColorStop(0, '#4fb3d9'); og.addColorStop(1, '#1f7fae');
      ctx.fillStyle = og; ctx.fillRect(0, sea, W, H - sea);
      ctx.fillStyle = 'rgba(255,255,255,0.45)'; for (let k = 0; k < 10; k++) ctx.fillRect(W * 0.78 - 50 + Math.sin(t * 0.03 + k) * 18 - k * 3, sea + 3 + k * 5, 100 + k * 6, 1.4);
    },
    mid(t) {
      const base = H * 0.74 + camYP() * SC * 0.18;
      for (const p of midHills) {
        const x = (p.x - cam.x * 0.38) * SC; if (x < -320 || x > W + 320) continue;
        const hh = p.h * SC;
        ctx.fillStyle = '#4c8a3c'; ctx.beginPath(); ctx.ellipse(x, base, 140 * SC, hh, 0, Math.PI, 0); ctx.fill();
        if (p.tree < 0.35) {   // rice terrace bands on the hillside
          ctx.strokeStyle = 'rgba(170,230,120,0.55)'; ctx.lineWidth = 2;
          for (let k = 1; k < 5; k++) { const ry = base - hh * k / 5; const half = 140 * SC * Math.sqrt(1 - (k / 5) ** 2); ctx.beginPath(); ctx.moveTo(x - half, ry); ctx.lineTo(x + half, ry); ctx.stroke(); }
        } else if (p.tree < 0.85) {   // coconut palms
          for (let k = 0; k < 2; k++) {
            const px = x - 50 * SC + k * 70 * SC + seeded(p.k + k) * 20 * SC, py = base - hh * (0.55 + 0.2 * seeded(p.k + 9 + k)), ph = (46 + seeded(p.k + 3) * 20) * SC, lean = (seeded(p.k + k + 5) - 0.5) * 18 * SC;
            ctx.strokeStyle = '#3e4a2a'; ctx.lineWidth = 3 * SC; ctx.beginPath(); ctx.moveTo(px, py); ctx.quadraticCurveTo(px + lean * 0.2, py - ph * 0.6, px + lean, py - ph); ctx.stroke();
            ctx.strokeStyle = '#2f6b2a'; ctx.lineWidth = 3.2 * SC; const sw = Math.sin(t * 0.03 + p.k) * 0.12;
            for (let f = 0; f < 6; f++) { const a = -Math.PI / 2 + (f - 2.5) * 0.55 + sw; ctx.beginPath(); ctx.moveTo(px + lean, py - ph); ctx.quadraticCurveTo(px + lean + Math.cos(a) * 14 * SC, py - ph + Math.sin(a) * 10 * SC - 6 * SC, px + lean + Math.cos(a) * 24 * SC, py - ph + 10 * SC); ctx.stroke(); }
          }
        } else {   // a little split temple gate on the ridge
          const gx = x, gy = base - hh * 0.85, gh = 34 * SC, gw = 10 * SC;
          ctx.fillStyle = '#5b3a2e';
          for (const s of [-1, 1]) { ctx.beginPath(); ctx.moveTo(gx + s * 3 * SC, gy); ctx.lineTo(gx + s * (3 * SC + gw), gy); ctx.lineTo(gx + s * (3 * SC + gw * 0.6), gy - gh); ctx.lineTo(gx + s * 3 * SC, gy - gh * 1.15); ctx.fill(); }
        }
      }
      ctx.fillStyle = '#4c8a3c'; ctx.fillRect(0, base, W, H);
    }
  },


  // ---------------- Kelingking cliffs (Nusa Penida, Bali) ----------------
  cliffs: {
    surf: {
      road: { top: '#b89a76', edge: '#d8c09c' }, dirt: { top: '#b98d63', edge: '#d9b48a' }, path: { top: '#c4a27e', edge: '#e2c8a6' },
      grass: { top: '#4c9a2a', edge: '#7cd145' }, terrace: { top: '#4c9a2a', edge: '#7cd145' }, rock: { top: '#8f8a80', edge: '#b9b3a6' },
      stairs: { top: '#8d6e63', edge: '#bcaaa4' }, bridge: { top: '#8d6e63', edge: '#a1887f' }, sand: { top: '#f3ead6', edge: '#fffaf0' },
      log: { top: '#6d4c41', edge: '#a1887f' }, cliff: { top: '#7d776c' }, water: { top: '#1fb3d6' }
    },
    body: ['#a59a87', '#4d463c'], grass: '#3f8f22', rail: '#8d6e63',
    sky(t) {
      if (window.SKYFX && SKYFX.on) { ctx.clearRect(0, 0, W, H); return; }   // shader sky (js/sky.js) is drawn behind the game
      const g = ctx.createLinearGradient(0, 0, 0, H * 0.5);
      g.addColorStop(0, '#2f8fe0'); g.addColorStop(1, '#bfe6fb');
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
      // a few soft high clouds
      for (const c of clouds) {
        const span = W + 600, x = ((c.x + t * c.v * 0.6 - cam.x * 0.02) % span + span) % span - 300, y = H * c.y * 0.6, s = c.s * SC * 0.8;
        ctx.fillStyle = 'rgba(255,255,255,0.75)'; [[0, 0, 36], [32, -8, 26], [62, 2, 30]].forEach(([dx, dy, r2]) => { ctx.beginPath(); ctx.ellipse(x + dx * s, y + dy * s, r2 * s * 1.6, r2 * s * 0.6, 0, 0, 7); ctx.fill(); });
      }
    },
    far(t) {
      // the ocean fills most of the view (you're high on a cliff): deep blue far out, turquoise near the coast
      const hz = H * 0.3 + camYP() * SC * 0.04;
      const og = ctx.createLinearGradient(0, hz, 0, H); og.addColorStop(0, '#1a6fc4'); og.addColorStop(0.55, '#0d63b8'); og.addColorStop(1, '#0a57a6');
      ctx.fillStyle = og; ctx.fillRect(0, hz, W, H - hz);
      ctx.fillStyle = 'rgba(200,235,255,0.5)'; ctx.fillRect(0, hz, W, 2);
      // sun sparkles on the water
      for (let k = 0; k < 40; k++) { const sx = ((seeded(k + 500) * W * 1.4 - cam.x * 0.06 + t * 0.15) % W + W) % W, sy = hz + 8 + seeded(k + 600) * (H - hz) * 0.7; ctx.fillStyle = `rgba(255,255,255,${0.25 + 0.5 * Math.abs(Math.sin(t * 0.05 + k))})`; ctx.fillRect(sx, sy, 3, 1); }
      // distant sea stacks with white surf at their feet
      for (let i = 0; i < 20; i++) {
        const x = (i * 900 + 300 - cam.x * 0.08) * SC; if (x < -300 || x > W + 300) continue;
        const base = hz + (60 + seeded(i + 40) * 50) * SC, h = (80 + seeded(i + 41) * 60) * SC, w = (50 + seeded(i + 42) * 40) * SC;
        drawStack(x, base, w, h, t, 0.75);
      }
    },
    mid(t) {
      const hz = H * 0.3 + camYP() * SC * 0.04;
      // the great headland (the "T-rex"): a green-topped limestone ridge with sheer grey cliffs,
      // a white crescent beach in the cove and turquoise shallows
      for (let i = 0; i < 8; i++) {
        const x0 = (i * 2600 + 900 - cam.x * 0.22) * SC; if (x0 < -900 * SC || x0 > W + 400 * SC) continue;
        const s = SC * 1.1, sea = hz + 250 * s + camYP() * SC * 0.08;
        // turquoise shallows + beach + foam
        const sh = ctx.createRadialGradient(x0 + 230 * s, sea + 10 * s, 10, x0 + 230 * s, sea + 10 * s, 260 * s);
        sh.addColorStop(0, 'rgba(64,224,230,0.95)'); sh.addColorStop(1, 'rgba(64,224,230,0)'); ctx.fillStyle = sh; ctx.beginPath(); ctx.ellipse(x0 + 230 * s, sea + 10 * s, 300 * s, 90 * s, 0, 0, 7); ctx.fill();
        ctx.fillStyle = '#f7f0dc'; ctx.beginPath(); ctx.moveTo(x0 + 80 * s, sea - 30 * s); ctx.quadraticCurveTo(x0 + 170 * s, sea + 10 * s, x0 + 260 * s, sea - 8 * s); ctx.lineTo(x0 + 240 * s, sea - 40 * s); ctx.quadraticCurveTo(x0 + 160 * s, sea - 20 * s, x0 + 100 * s, sea - 55 * s); ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 2;
        for (let k = 0; k < 3; k++) { const o = ((t * 0.4 + k * 20) % 60) * s; ctx.beginPath(); ctx.moveTo(x0 + 90 * s + o, sea - 22 * s + o * 0.3); ctx.quadraticCurveTo(x0 + 170 * s + o, sea + 18 * s + o * 0.3, x0 + 270 * s + o * 0.5, sea + o * 0.2); ctx.stroke(); }
        // the ridge: a long slope from the left up to a high crest, then the head plunging into the sea
        const crest = sea - 360 * s;
        ctx.fillStyle = '#6f6a60';   // cliff faces
        ctx.beginPath(); ctx.moveTo(x0 - 700 * s, sea + 20 * s); ctx.lineTo(x0 - 250 * s, crest + 120 * s); ctx.quadraticCurveTo(x0 + 120 * s, crest - 30 * s, x0 + 360 * s, crest + 10 * s);
        ctx.quadraticCurveTo(x0 + 560 * s, crest + 40 * s, x0 + 600 * s, sea - 160 * s); ctx.lineTo(x0 + 590 * s, sea + 25 * s); ctx.lineTo(x0 + 330 * s, sea + 25 * s);
        ctx.quadraticCurveTo(x0 + 300 * s, sea - 120 * s, x0 + 250 * s, sea - 60 * s); ctx.lineTo(x0 + 120 * s, sea - 60 * s); ctx.lineTo(x0 - 200 * s, sea + 20 * s); ctx.closePath(); ctx.fill();
        // rock strata on the faces
        ctx.strokeStyle = 'rgba(40,36,30,0.35)'; ctx.lineWidth = 1.5;
        for (let k = 1; k < 7; k++) { const yy = crest + 60 * s + k * 34 * s; ctx.beginPath(); ctx.moveTo(x0 + 380 * s, yy); ctx.lineTo(x0 + 590 * s, yy + 6 * s); ctx.stroke(); }
        // the jungle blanket over the top (bright green, darker in the folds)
        ctx.fillStyle = '#3f9a2c';
        ctx.beginPath(); ctx.moveTo(x0 - 640 * s, sea + 10 * s); ctx.lineTo(x0 - 250 * s, crest + 116 * s); ctx.quadraticCurveTo(x0 + 120 * s, crest - 34 * s, x0 + 360 * s, crest + 6 * s);
        ctx.quadraticCurveTo(x0 + 520 * s, crest + 30 * s, x0 + 545 * s, crest + 150 * s); ctx.quadraticCurveTo(x0 + 430 * s, crest + 90 * s, x0 + 360 * s, crest + 120 * s);
        ctx.quadraticCurveTo(x0 + 200 * s, crest + 150 * s, x0 + 120 * s, sea - 90 * s); ctx.lineTo(x0 - 180 * s, sea + 10 * s); ctx.closePath(); ctx.fill();
        ctx.fillStyle = 'rgba(20,70,20,0.35)'; for (let k = 0; k < 14; k++) { const bx = x0 + (-400 + k * 65) * s, by = crest + (100 + Math.abs(k - 7) * 14 + seeded(k + i) * 30) * s; ctx.beginPath(); ctx.arc(bx, by, (10 + seeded(k + 9) * 12) * s, 0, 7); ctx.fill(); }
        ctx.fillStyle = 'rgba(160,230,110,0.35)'; for (let k = 0; k < 18; k++) { const bx = x0 + (-450 + k * 55) * s, by = crest + (70 + Math.abs(k - 9) * 12 + seeded(k + 3 + i) * 30) * s; ctx.beginPath(); ctx.arc(bx, by, (6 + seeded(k + 19) * 8) * s, 0, 7); ctx.fill(); }
        // surf at the foot of the head
        ctx.fillStyle = 'rgba(255,255,255,0.8)'; for (let k = 0; k < 6; k++) { ctx.beginPath(); ctx.ellipse(x0 + (360 + k * 45) * s, sea + 24 * s + Math.sin(t * 0.08 + k) * 2, (16 + (k % 3) * 6) * s, 4 * s, 0, 0, 7); ctx.fill(); }
        drawStack(x0 - 520 * s, sea + 30 * s, 70 * s, 190 * s, t, 1);
      }
    },
    // the bamboo railing along the cliff path, tied with blue cord (drawn in world space)
    decor(t, viewL, viewR) {
      ctx.lineCap = 'round';
      const step = 70, x0 = Math.floor(viewL / step) * step;
      for (let x = x0; x < viewR; x += step) {
        const seg = surfAt(x); if (seg !== 'path' && seg !== 'stairs') continue;
        const y = groundY(x), y2 = groundY(x + step); if (!isFinite(y) || !isFinite(y2)) continue;
        const lean = (seeded(x) - 0.5) * 4;
        ctx.strokeStyle = '#6d4c41'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(x, y + 2); ctx.lineTo(x + lean, y - 46); ctx.stroke();   // post
        const seg2 = surfAt(x + step); if (seg2 !== 'path' && seg2 !== 'stairs') continue;
        ctx.strokeStyle = '#a1887f'; ctx.lineWidth = 3;
        for (const hh of [42, 24]) { ctx.beginPath(); ctx.moveTo(x + lean, y - hh); ctx.lineTo(x + step, y2 - hh); ctx.stroke(); }   // bamboo rails
        ctx.strokeStyle = '#1e88e5'; ctx.lineWidth = 2.5; for (const hh of [42, 24]) { ctx.beginPath(); ctx.moveTo(x - 3 + lean, y - hh - 3); ctx.lineTo(x + 3 + lean, y - hh + 3); ctx.stroke(); }   // blue cord ties
      }
    }
  },

  // ---------------- Baltimore: the elevated highway into downtown, overcast ----------------
  city: {
    surf: {
      road: { top: '#5b5d60', edge: '#7d8084' }, hwy: { top: '#5f6164', edge: '#8a8d91' }, street: { top: '#4c4e51', edge: '#6f7276' },
      dirt: { top: '#6b6660', edge: '#8a847c' }, rock: { top: '#7a7d84', edge: '#a0a4ad' }, log: { top: '#d6c36a', edge: '#f2e08a' },
      stairs: { top: '#9e9a93', edge: '#c9c5bd' }, sand: { top: '#8c8a85', edge: '#a8a6a0' }, cliff: { top: '#77736c' }, water: { top: '#29b6f6' }
    },
    body: ['#8f8b84', '#45423d'], grass: '#6d7c4a', rail: '#9e9a93',
    sky(t) {
      if (window.SKYFX && SKYFX.on) { ctx.clearRect(0, 0, W, H); return; }   // shader sky (js/sky.js) is drawn behind the game
      const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#c9ced4'); g.addColorStop(0.6, '#e4e7ea'); g.addColorStop(1, '#eef0f1');
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = 'rgba(160,168,178,0.25)';   // soft overcast bands
      for (let k = 0; k < 6; k++) { const y = H * (0.05 + k * 0.07), x = ((-cam.x * 0.01 + t * 0.05 + k * 300) % (W + 800)) - 400; ctx.beginPath(); ctx.ellipse(x + 400, y, 520, 22, 0, 0, 7); ctx.fill(); }
    },
    far(t) {
      const base = H * 0.62 + camYP() * SC * 0.05;
      ctx.fillStyle = 'rgba(150,158,168,0.55)';   // hazy distant city
      for (let i = 0; i < 60; i++) {
        const x = (i * 90 - cam.x * 0.05) * SC % (W + 400) ; const xx = (x + W + 400) % (W + 400) - 200;
        const h = (60 + seeded(i + 700) * 120) * SC, w = (40 + seeded(i + 701) * 50) * SC;
        ctx.fillRect(xx, base - h, w, h + 400);
      }
    },
    mid(t) { drawSkyline(t); },
    decor(t, l, r) { drawCityDecor(t, l, r); }
  },
  // ---------------- sunset coast (from Spare Parts Smash) ----------------
  sunset: {
    surf: {
      road: { top: '#3a3d46', edge: '#55596a' }, dirt: { top: '#7a4a2a', edge: '#a0653a' }, grass: { top: '#4f6b2a', edge: '#6f8f3a' },
      terrace: { top: '#4f6b2a', edge: '#6f8f3a' }, rock: { top: '#6b6f78', edge: '#8a8f9a' }, bridge: { top: '#6d4c41', edge: '#8d6e63' },
      sand: { top: '#a88a5c', edge: '#c9a86f' }, grave: { top: '#3b2a52', edge: '#5e4a80' }, cliff: { top: '#4a2e1e' }, water: { top: '#1e88e5' }, log: { top: '#5d4037', edge: '#8d6e63' }
    },
    body: ['#4a2a18', '#170c07'], grass: '#5d7a2a', rail: '#3e2723',
    sky(t) {
      if (window.SKYFX && SKYFX.on) { ctx.clearRect(0, 0, W, H); return; }   // shader sky (js/sky.js) is drawn behind the game
      const g = ctx.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, '#120624'); g.addColorStop(0.45, '#3a0f4a'); g.addColorStop(0.72, '#a8326a'); g.addColorStop(0.9, '#ff7a45'); g.addColorStop(1, '#ffb347');
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = '#fff';
      for (let i = 0; i < 60; i++) { const sx = (seeded(i) * W * 1.3 - cam.x * 0.02) % W, sy = seeded(i + 99) * H * 0.4; ctx.globalAlpha = 0.25 + 0.5 * Math.abs(Math.sin(t * 0.02 + i)); ctx.fillRect((sx + W) % W, sy, 1.5, 1.5); }
      ctx.globalAlpha = 1;
      const sx = W * 0.62, sy = H * 0.66, r = Math.min(W, H) * 0.2;
      const sg = ctx.createLinearGradient(0, sy - r, 0, sy + r); sg.addColorStop(0, '#ffe57f'); sg.addColorStop(1, '#ff4081');
      ctx.save(); ctx.beginPath(); ctx.arc(sx, sy, r, 0, 7); ctx.clip(); ctx.fillStyle = sg; ctx.fillRect(sx - r, sy - r, r * 2, r * 2);
      ctx.fillStyle = '#a8326a'; for (let k = 0; k < 6; k++) { const yy = sy + r * (0.15 + k * 0.15); ctx.fillRect(sx - r, yy, r * 2, 2 + k * 1.3); }
      ctx.restore();
      ctx.fillStyle = 'rgba(255,200,120,0.12)'; ctx.beginPath(); ctx.arc(sx, sy, r * 1.5, 0, 7); ctx.fill();
    },
    far(t) {
      const base = H * 0.78 + camYP() * SC * 0.05;
      ctx.fillStyle = '#2a0f3d';
      for (const p of farPeaks) {
        const x = (p.x - cam.x * 0.12) * SC; if (x < -400 * SC || x > W + 400 * SC) continue;
        ctx.beginPath(); ctx.moveTo(x - p.w * SC, base); ctx.lineTo(x - p.w * 0.2 * SC, base - p.h * SC); ctx.lineTo(x, base - p.h * 1.08 * SC); ctx.lineTo(x + p.w * 0.25 * SC, base - p.h * 0.9 * SC); ctx.lineTo(x + p.w * SC, base); ctx.fill();
        if (p.fall) {
          const fx = x - p.w * 0.05 * SC, top = base - p.h * 0.9 * SC;
          ctx.fillStyle = 'rgba(190,225,255,0.35)'; ctx.fillRect(fx, top, 4 * SC, base - top);
          ctx.fillStyle = 'rgba(255,255,255,0.5)'; for (let k = 0; k < 4; k++) { const yy = top + ((t * 1.5 + k * 40) % (base - top)); ctx.fillRect(fx, yy, 4 * SC, 6); }
          ctx.fillStyle = '#2a0f3d';
        }
      }
      ctx.fillRect(0, base - 1, W, H);
      const og = ctx.createLinearGradient(0, base, 0, H); og.addColorStop(0, '#5c2a6a'); og.addColorStop(1, '#1a0a2a');
      ctx.fillStyle = og; ctx.fillRect(0, base, W, H - base);
      ctx.fillStyle = 'rgba(255,180,120,0.35)'; for (let k = 0; k < 14; k++) { const yy = base + 4 + k * 6; ctx.fillRect(W * 0.62 - 60 + Math.sin(t * 0.03 + k) * 20 - k * 4, yy, 120 + k * 8, 1.5); }
    },
    mid(t) {
      const base = H * 0.86 + camYP() * SC * 0.18;
      for (const p of midHills) {
        const x = (p.x - cam.x * 0.38) * SC; if (x < -300 || x > W + 300) continue;
        ctx.fillStyle = '#1d0b2a'; ctx.beginPath(); ctx.ellipse(x, base, 130 * SC, p.h * SC, 0, Math.PI, 0); ctx.fill();
        if (p.tree < 0.55) {
          ctx.fillStyle = '#140720';
          for (let k = 0; k < 3; k++) { const tx = x - 40 * SC + k * 34 * SC, ty = base - p.h * SC * (0.75 - Math.abs(k - 1) * 0.25); ctx.beginPath(); ctx.moveTo(tx, ty - 34 * SC); ctx.lineTo(tx + 11 * SC, ty); ctx.lineTo(tx - 11 * SC, ty); ctx.fill(); }
        } else if (p.tree < 0.7) {
          const ty = base - p.h * SC * 0.8; ctx.strokeStyle = '#140720'; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.moveTo(x - 10 * SC, ty + 30 * SC); ctx.lineTo(x, ty - 40 * SC); ctx.lineTo(x + 10 * SC, ty + 30 * SC); ctx.moveTo(x - 16 * SC, ty - 22 * SC); ctx.lineTo(x + 16 * SC, ty - 22 * SC); ctx.stroke();
          ctx.fillStyle = Math.floor(t / 40 + p.x) % 2 ? '#ff1744' : '#3d0a14'; ctx.beginPath(); ctx.arc(x, ty - 42 * SC, 2.5, 0, 7); ctx.fill();
        }
      }
      ctx.fillStyle = '#1d0b2a'; ctx.fillRect(0, base, W, H);
    }
  }
};

// ---------------- ground (world coordinates) ----------------
let terrainPath = null;
function buildTerrainPath() {
  terrainPath = new Path2D();
  const P = track.pts, bot = Math.max(3000, ...P.map(p => p[1])) + 3000;   // close it well below the lowest point (Drop Zone goes down thousands)
  terrainPath.moveTo(P[0][0], bot);
  for (const [x, y] of P) terrainPath.lineTo(x, y);
  terrainPath.lineTo(P[P.length - 1][0], bot); terrainPath.closePath();
}
function windStrength(t) { return 0.5 + 0.5 * Math.sin(t * 0.021) * Math.sin(t * 0.0073 + 1); }

function drawRoadGap(g, t) {
  const x1 = g.x1, x2 = g.x2, bot = g.water + 80;
  ctx.fillStyle = '#3a3c3f'; ctx.fillRect(x1, g.top + 10, x2 - x1, bot - g.top);   // the gap: dim street far below
  ctx.fillStyle = '#2a2b2d'; ctx.fillRect(x1, bot - 70, x2 - x1, 70);
  ctx.fillStyle = '#ffd740'; for (let x = x1 + 10; x < x2 - 20; x += 40) ctx.fillRect(x, bot - 40, 20, 3);
  for (let k = 0; k < 3; k++) { const cx = x1 + ((t * 2.5 + k * 140) % (x2 - x1)); ctx.fillStyle = '#c62828'; rr(cx, bot - 62, 40, 18, 5); ctx.fill(); ctx.fillStyle = '#ffeb3b'; ctx.fillRect(cx + 36, bot - 56, 4, 4); }   // cars below
  ctx.fillStyle = '#8f8b84'; ctx.fillRect(x1 - 12, g.top, 12, bot - g.top); ctx.fillRect(x2, g.land, 12, bot - g.land);   // bridge abutments
}
function drawWaterfall(g, t) {
  if (g.road) return drawRoadGap(g, t);
  const x1 = g.x1, x2 = g.x2, top = g.top - 130, bot = g.water;
  ctx.fillStyle = theme === THEMES.tropic ? '#4e3424' : '#2a1810';
  ctx.beginPath(); ctx.moveTo(x1 - 30, g.top + 40); ctx.lineTo(x1 - 10, top + 10); ctx.lineTo(x1 + 40, top - 10); ctx.lineTo(x2 - 40, top - 14); ctx.lineTo(x2 + 10, top + 6); ctx.lineTo(x2 + 30, g.top + 40); ctx.closePath(); ctx.fill();
  if (theme === THEMES.tropic) {   // ferns hanging off the lip
    ctx.strokeStyle = '#3f7d22'; ctx.lineWidth = 3;
    for (let k = 0; k < 9; k++) { const fx = x1 - 20 + k * (x2 - x1 + 40) / 8, fy = top - 6 + (k % 2) * 8; ctx.beginPath(); ctx.moveTo(fx, fy); ctx.quadraticCurveTo(fx + 8, fy + 14, fx + 2, fy + 26 + (k % 3) * 6); ctx.stroke(); }
  }
  ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fillRect(x1, g.top, x2 - x1, bot - g.top);
  const fx1 = x1 + 26, fx2 = x2 - 26, wg = ctx.createLinearGradient(0, top, 0, bot);
  wg.addColorStop(0, 'rgba(120,200,255,0.85)'); wg.addColorStop(1, 'rgba(60,140,230,0.75)');
  ctx.fillStyle = wg; ctx.fillRect(fx1, top, fx2 - fx1, bot - top);
  ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = 2;
  for (let k = 0; k < 26; k++) {
    const lx = fx1 + ((k * 37) % (fx2 - fx1)), len = 30 + (k * 13) % 50, yy = top + ((t * (4 + (k % 3)) + k * 61) % (bot - top));
    ctx.beginPath(); ctx.moveTo(lx, yy); ctx.lineTo(lx, Math.min(bot, yy + len)); ctx.stroke();
  }
  ctx.fillStyle = 'rgba(255,255,255,0.7)'; ctx.fillRect(fx1 - 4, top - 2, fx2 - fx1 + 8, 5);
  ctx.fillStyle = '#0d47a1'; ctx.fillRect(x1, bot - 30, x2 - x1, 60);
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  for (let k = 0; k < 18; k++) { const bx = fx1 - 10 + ((k * 29) % (fx2 - fx1 + 20)), by = bot - 30 + Math.sin(t * 0.1 + k) * 4; ctx.beginPath(); ctx.arc(bx, by, 6 + (k % 3) * 3, 0, 7); ctx.fill(); }
  ctx.save(); ctx.globalAlpha = 0.16; ['#ff1744', '#ffd740', '#76ff03', '#00e5ff', '#d500f9'].forEach((c, i) => { ctx.strokeStyle = c; ctx.lineWidth = 5; ctx.beginPath(); ctx.arc((x1 + x2) / 2, bot + 40, (x2 - x1) * 0.55 + i * 5, Math.PI * 1.15, Math.PI * 1.85); ctx.stroke(); }); ctx.restore();
  if (Math.random() < 0.5) puff(fx1 + Math.random() * (fx2 - fx1), bot - 30, 'rgba(255,255,255,0.5)', 1, 0.6, 1.4, 70, 10);
}

function drawTerrain(t) {
  const P = track.pts, viewL = cam.x - 80, viewR = cam.x + W / SC + 80, T = theme;
  const bg = ctx.createLinearGradient(0, -600, 0, 900); bg.addColorStop(0, T.body[0]); bg.addColorStop(1, T.body[1]);
  ctx.fillStyle = bg; ctx.fill(terrainPath);
  ctx.save(); ctx.clip(terrainPath);
  ctx.strokeStyle = 'rgba(0,0,0,0.18)'; ctx.lineWidth = 3;
  for (let k = 1; k < 7; k++) { ctx.beginPath(); let started = false; for (const [x, y] of P) { if (x < viewL || x > viewR) continue; started ? ctx.lineTo(x, y + k * 26 + Math.sin(x * 0.01 + k) * 6) : ctx.moveTo(x, y + k * 26); started = true; } ctx.stroke(); }
  if (M.drop) { const gx = M.drop.x, gg = ctx.createLinearGradient(0, M.drop.top + 150, 0, M.drop.top + 700); gg.addColorStop(0, '#2b1d40'); gg.addColorStop(1, '#0e0818'); ctx.fillStyle = gg; ctx.fillRect(gx + 2, -3000, 99999, 6000); }
  for (const b of M.bridges) {
    const y0 = groundY(b.x1), rg = ctx.createLinearGradient(0, y0, 0, y0 + 240); rg.addColorStop(0, '#0c0610'); rg.addColorStop(1, '#05030a');
    ctx.fillStyle = rg; ctx.beginPath(); ctx.moveTo(b.x1 + 10, y0 + 6); ctx.lineTo(b.x2 - 10, y0 + 6); ctx.lineTo(b.x2 - 60, y0 + 260); ctx.lineTo(b.x1 + 60, y0 + 260); ctx.fill();
    ctx.fillStyle = '#1e88e5'; ctx.fillRect(b.x1 + 70, y0 + 230, b.x2 - b.x1 - 140, 14);
    ctx.fillStyle = 'rgba(255,255,255,0.6)'; for (let k = 0; k < 8; k++) ctx.fillRect(b.x1 + 80 + ((t * 2 + k * 40) % (b.x2 - b.x1 - 170)), y0 + 234, 12, 2);
  }
  ctx.restore();
  for (let i = 0; i < P.length - 1; i++) {
    const [x1, y1] = P[i], [x2, y2] = P[i + 1]; if (x2 < viewL || x1 > viewR) continue;
    const ty = track.surf[i], s = T.surf[ty] || T.surf.dirt;
    if (ty === 'pit') {   // the river at the bottom of the climb
      ctx.fillStyle = '#1e88e5'; ctx.fillRect(x1, Math.min(y1, y2) - 6, x2 - x1 + 1, 40);
      ctx.fillStyle = 'rgba(255,255,255,0.55)'; if (i % 2 === 0) ctx.fillRect(x1 + ((t * 2 + i * 17) % 40), y1 - 4, 14, 2);
      continue;
    }
    if (ty === 'cliff' || ty === 'water' || ty === 'pond' || PROP_SURF.has(ty)) continue;   // (props draw their own top)
    ctx.lineCap = 'round';
    ctx.strokeStyle = s.top; ctx.lineWidth = ty === 'bridge' ? 9 : 12; ctx.beginPath(); ctx.moveTo(x1, y1 + 5); ctx.lineTo(x2, y2 + 5); ctx.stroke();
    ctx.strokeStyle = s.edge; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
    const mx = (x1 + x2) / 2, my = (y1 + y2) / 2;
    if ((ty === 'dirt' || ty === 'grass') && (i % 3 === 0)) {
      ctx.strokeStyle = T.grass; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(mx, my); ctx.lineTo(mx - 3, my - 7); ctx.moveTo(mx + 2, my); ctx.lineTo(mx + 4, my - 8); ctx.stroke();
      if (T === THEMES.tropic && i % 9 === 0) { ctx.fillStyle = ['#ff4081', '#ffd740', '#ffffff'][i % 3]; ctx.beginPath(); ctx.arc(mx + 6, my - 6, 2.2, 0, 7); ctx.fill(); }
    }
    if (ty === 'terrace') {   // paddy water shining between rice shoots
      ctx.fillStyle = 'rgba(160,220,255,0.55)'; ctx.fillRect(x1, y1 + 2, x2 - x1, 3);
      ctx.strokeStyle = '#7cc142'; ctx.lineWidth = 1.3; for (let k = 0; k < 4; k++) { const rx = x1 + (k + 0.5) * (x2 - x1) / 4; ctx.beginPath(); ctx.moveTo(rx, y1 + 1); ctx.lineTo(rx - 2, y1 - 7); ctx.moveTo(rx, y1 + 1); ctx.lineTo(rx + 2, y1 - 6); ctx.stroke(); }
    }
    if (ty === 'rock') { ctx.fillStyle = '#4a4d55'; ctx.beginPath(); ctx.arc(x2, y2 + 4, 9, Math.PI, 0); ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,0.15)'; ctx.fillRect(x2 - 4, y2 - 3, 5, 2); }
    if (ty === 'hwy' && i % 3 === 0) { ctx.strokeStyle = '#f5f5f5'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x1, y1 + 8); ctx.lineTo(x1 + (x2 - x1) * 0.6, y1 + (y2 - y1) * 0.6 + 8); ctx.stroke(); }
    if (ty === 'street') { ctx.strokeStyle = '#e8b923'; ctx.lineWidth = 1.5; for (const o of [6, 9]) { ctx.beginPath(); ctx.moveTo(x1, y1 + o); ctx.lineTo(x2, y2 + o); ctx.stroke(); } }
        if (ty === 'road' && i % 2 === 0) { ctx.strokeStyle = '#ffd740'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x1, y1 + 9); ctx.lineTo(x1 + (x2 - x1) * 0.5, y1 + (y2 - y1) * 0.5 + 9); ctx.stroke(); }
    if (ty === 'ice') {   // glassy: a shine along the top, cracks, and a glint that slides past
      ctx.fillStyle = 'rgba(120,200,245,0.55)'; ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.lineTo(x2, y2 + 16); ctx.lineTo(x1, y1 + 16); ctx.fill();   // a clear slab of ice
      ctx.strokeStyle = 'rgba(255,255,255,0.75)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(x1, y1 + 3); ctx.lineTo(x2, y2 + 3); ctx.stroke();
      if (i % 3 === 0) { ctx.strokeStyle = 'rgba(70,130,170,0.55)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(mx, my + 2); ctx.lineTo(mx + 5, my + 9); ctx.lineTo(mx + 2, my + 14); ctx.moveTo(mx + 5, my + 9); ctx.lineTo(mx + 11, my + 11); ctx.stroke(); }
      const gl = ((t * 3 + x1 * 0.5) % 600) / 600; if (gl < 0.15) { ctx.fillStyle = `rgba(255,255,255,${0.9 - gl * 6})`; ctx.fillRect(x1 + (x2 - x1) * gl * 6, y1 + 1, 6, 2); }
    }
    if (ty === 'snow' && i % 2 === 0) { const sp = Math.sin(t * 0.08 + i * 1.7); if (sp > 0.6) { ctx.fillStyle = `rgba(255,255,255,${sp})`; ctx.fillRect(mx, my + 4, 2, 2); } ctx.fillStyle = 'rgba(160,190,220,0.4)'; ctx.fillRect(mx - 4, my + 8, 3, 2); }
    if (ty === 'moon' && i % 4 === 0) { ctx.fillStyle = 'rgba(40,40,46,0.5)'; ctx.beginPath(); ctx.ellipse(mx, my + 7, 6, 2, 0, 0, 7); ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.fillRect(mx - 4, my + 8, 8, 1); }
    if (ty === 'sand' && i % 5 === 0) { ctx.fillStyle = 'rgba(255,255,255,0.5)'; ctx.fillRect(mx, my + 3, 2, 2); }
    if (ty === 'grave' && i % 4 === 0) { ctx.strokeStyle = '#d500f9'; ctx.globalAlpha = 0.5; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(x1, y1 + 1); ctx.lineTo(x2, y2 + 1); ctx.stroke(); ctx.globalAlpha = 1; }
  }
  for (const b of M.bridges) {
    const Y = x => groundY(x);
    ctx.fillStyle = '#3e2723'; [b.x1 + 8, b.x2 - 8].forEach(px => { ctx.fillRect(px - 5, Y(px) - 46, 10, 60); ctx.fillStyle = '#ffd740'; ctx.fillRect(px - 5, Y(px) - 48, 10, 4); ctx.fillStyle = '#3e2723'; });
    for (let x = b.x1 + 4; x < b.x2 - 4; x += 14) { const y = Y(x); ctx.fillStyle = (x / 14 | 0) % 3 ? '#8d6e63' : '#6d4c41'; ctx.fillRect(x, y - 1, 12, 7); }
    ctx.strokeStyle = '#a1887f'; ctx.lineWidth = 2; for (const off of [30, 18]) { ctx.beginPath(); ctx.moveTo(b.x1 + 8, Y(b.x1) - 44 + (30 - off)); ctx.quadraticCurveTo((b.x1 + b.x2) / 2, Y((b.x1 + b.x2) / 2) - off + 6, b.x2 - 8, Y(b.x2) - 44 + (30 - off)); ctx.stroke(); }
  }
  for (const g of M.gaps) {
    for (const [wx, dir] of [[g.x1, 1], [g.x2, -1]]) {
      const top = dir > 0 ? g.top : g.land;
      ctx.fillStyle = '#5d3a24'; ctx.fillRect(dir > 0 ? wx - 8 : wx, top, 8, g.water - top);
      ctx.fillStyle = 'rgba(0,0,0,0.3)'; for (let k = 0; k < 8; k++) ctx.fillRect(dir > 0 ? wx - 8 : wx, top + 20 + k * 36, 8, 4);
    }
    ctx.fillStyle = '#263238'; ctx.fillRect(g.x1 - 50, g.top - 52, 4, 52);
    ctx.fillStyle = '#ffc400'; ctx.beginPath(); ctx.moveTo(g.x1 - 48, g.top - 72); ctx.lineTo(g.x1 - 35, g.top - 50); ctx.lineTo(g.x1 - 61, g.top - 50); ctx.fill();
    ctx.fillStyle = '#000'; ctx.font = 'bold 13px monospace'; ctx.textAlign = 'center'; ctx.fillText('!', g.x1 - 48, g.top - 54);
  }
  for (const w of M.wind) {
    const g = M.gaps.find(g => g.windy), sx = g.x1 - 90, sy = g.top - 70 + (groundY(g.x1 - 90) - g.top);
    const str = Math.abs(windStrength(t));
    ctx.fillStyle = '#263238'; ctx.fillRect(sx - 2, sy, 4, 70);
    ctx.save(); ctx.translate(sx, sy + 4); ctx.rotate(-Math.PI / 2 + (Math.PI / 2) * Math.min(1, 0.25 + str * 0.75) + Math.sin(t * 0.3) * 0.08);
    for (let k = 0; k < 4; k++) { ctx.fillStyle = k % 2 ? '#fff' : '#ff3d00'; ctx.beginPath(); ctx.moveTo(-k * 7, -5 + k * 0.8); ctx.lineTo(-k * 7 - 7, -4.2 + k * 0.8); ctx.lineTo(-k * 7 - 7, 4.2 - k * 0.8); ctx.lineTo(-k * 7, 5 - k * 0.8); ctx.fill(); }
    ctx.restore();
  }
}

function drawDecor(t) { if (theme.decor) theme.decor(t, cam.x - 100, cam.x + W / SC + 100); }

// signs, checkpoint flags, the finish arch (cpDone = how many checkpoints the rider has passed)
function drawLandmarks(t, cpDone) {
  for (const s of M.signs) {
    const x = s.x - 200, y = groundY(x + 70);
    ctx.fillStyle = '#263238'; ctx.fillRect(x + 30, y - 160, 6, 160); ctx.fillRect(x + 170, y - 160, 6, 160);
    rr(x, y - 210, 210, 64, 6); ctx.fillStyle = theme === THEMES.tropic || theme === THEMES.city ? '#2e7d32' : '#00695c'; ctx.fill(); ctx.strokeStyle = '#e0f2f1'; ctx.lineWidth = 3; ctx.stroke();
    ctx.fillStyle = '#e0f2f1'; ctx.font = 'bold 18px monospace'; ctx.textAlign = 'center'; ctx.fillText(s.text, x + 105, y - 186); ctx.font = 'bold 13px monospace'; ctx.fillText(s.sub, x + 105, y - 164);
  }
  M.checkpoints.forEach((c, i) => {
    const gy = groundY(c.x), on = cpDone > i;
    ctx.fillStyle = '#37474f'; ctx.fillRect(c.x - 2, gy - 92, 4, 92);
    ctx.fillStyle = on ? '#76ff03' : '#ff9100'; ctx.beginPath(); ctx.moveTo(c.x + 2, gy - 92); ctx.lineTo(c.x + 34, gy - 84 + Math.sin(t * 0.15 + i) * 2); ctx.lineTo(c.x + 2, gy - 74); ctx.fill();
    ctx.fillStyle = '#120a00'; ctx.font = 'bold 9px monospace'; ctx.textAlign = 'left'; ctx.fillText('CP' + (i + 1), c.x + 6, gy - 80);
  });
  if (M.drop) {   // arcade graveyard (the coastal trail's ending)
    for (let k = 0; k < 14; k++) {
      const x = M.drop.x + 120 + k * 80 + seeded(k) * 30, y = groundY(x);
      if (!isFinite(y)) continue;
      if (k % 3 === 2) {
        ctx.save(); ctx.translate(x, y + 4); ctx.rotate((seeded(k + 4) - 0.5) * 0.3);
        ctx.fillStyle = '#1a1226'; ctx.fillRect(-16, -70, 32, 70); ctx.fillStyle = '#0a0a12'; ctx.fillRect(-11, -60, 22, 18);
        ctx.fillStyle = (t + k * 13) % 97 < 4 ? '#76ff03' : '#16301a'; ctx.fillRect(-9, -58, 18, 14); ctx.fillStyle = '#d500f9'; ctx.fillRect(-16, -72, 32, 4); ctx.restore();
      } else {
        ctx.fillStyle = '#2a2236'; rr(x - 14, y - 34, 28, 36, 8); ctx.fill();
        ctx.fillStyle = '#0d1a14'; rr(x - 9, y - 28, 18, 14, 3); ctx.fill();
        ctx.fillStyle = `rgba(118,255,3,${0.25 + 0.25 * Math.sin(t * 0.08 + k)})`; ctx.font = 'bold 7px monospace'; ctx.textAlign = 'center'; ctx.fillText('RIP', x, y - 18);
      }
    }
  } else if (theme.finish) theme.finish(t);
  else {   // beach palms by the finish
    for (let k = 0; k < 6; k++) {
      const x = M.finish + 160 + k * 120 + seeded(k + 50) * 40, y = groundY(x); if (!isFinite(y)) continue;
      const lean = (seeded(k + 60) - 0.3) * 40, h = 120 + seeded(k + 70) * 50;
      ctx.strokeStyle = '#6d4c41'; ctx.lineWidth = 7; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + lean * 0.2, y - h * 0.6, x + lean, y - h); ctx.stroke();
      ctx.strokeStyle = '#2e7d32'; ctx.lineWidth = 6; const sw = Math.sin(t * 0.03 + k) * 0.1;
      for (let f = 0; f < 7; f++) { const a = -Math.PI / 2 + (f - 3) * 0.5 + sw; ctx.beginPath(); ctx.moveTo(x + lean, y - h); ctx.quadraticCurveTo(x + lean + Math.cos(a) * 30, y - h + Math.sin(a) * 22 - 12, x + lean + Math.cos(a) * 52, y - h + 22); ctx.stroke(); }
      ctx.fillStyle = '#5d4037'; ctx.beginPath(); ctx.arc(x + lean - 4, y - h + 8, 5, 0, 7); ctx.arc(x + lean + 5, y - h + 9, 5, 0, 7); ctx.fill();
    }
  }
  // finish arch
  const fx = M.finish, fy = M.finishY != null ? M.finishY : groundY(fx);
  ctx.fillStyle = '#263238'; ctx.fillRect(fx - 4, fy - 150, 8, 150); ctx.fillRect(fx + 96, fy - 150, 8, 150);
  for (let r = 0; r < 2; r++) for (let k = 0; k < 13; k++) { ctx.fillStyle = (k + r) % 2 ? '#fff' : '#111'; ctx.fillRect(fx - 4 + k * 8.3, fy - 150 + r * 8, 8.3, 8); }
  ctx.save(); ctx.font = 'bold 22px monospace'; ctx.textAlign = 'center';
  if (M.drop) { ctx.shadowColor = '#d500f9'; ctx.shadowBlur = 14; ctx.fillStyle = '#ea80fc'; ctx.fillText('ARCADE', fx + 50, fy - 190); ctx.fillStyle = '#76ff03'; ctx.shadowColor = '#76ff03'; ctx.fillText('GRAVEYARD', fx + 50, fy - 164); }
  else { ctx.lineWidth = 4; ctx.strokeStyle = '#1b5e20'; ctx.strokeText('FINISH', fx + 50, fy - 166); ctx.fillStyle = '#ffd740'; ctx.fillText('FINISH', fx + 50, fy - 166); }
  ctx.restore();
}

// ---------------- ponds (skim them!) ----------------
function pondColors() { return theme === THEMES.sunset ? ['#3a5fa8', '#13284f', 'rgba(255,170,120,0.5)'] : theme === THEMES.cliffs ? ['#44d7e0', '#0f8fb0', 'rgba(255,255,255,0.7)'] : ['#3fb6e8', '#0f5f8c', 'rgba(255,255,255,0.55)']; }
function drawPonds(t) {
  const [c1, c2, glint] = pondColors();
  for (const p of M.ponds) {
    if (p.sky || p.x2 < cam.x - 100 || p.x1 > cam.x + W / SC + 100) continue;
    const g = ctx.createLinearGradient(0, p.y, 0, p.bottom); g.addColorStop(0, c1); g.addColorStop(1, c2);
    ctx.fillStyle = g; ctx.fillRect(p.x1, p.y, p.x2 - p.x1, p.bottom - p.y);
    ctx.fillStyle = '#3e2a1a'; ctx.fillRect(p.x1 - 6, p.bottom, p.x2 - p.x1 + 12, 14);   // muddy bottom
    // sunlight ripples
    ctx.strokeStyle = glint; ctx.lineWidth = 1.5;
    for (let k = 0; k < (p.x2 - p.x1) / 50; k++) { const x = p.x1 + ((k * 53 + t * 0.6) % (p.x2 - p.x1)), y = p.y + 8 + (k % 4) * 9; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 18, y); ctx.stroke(); }
    // reeds at the banks
    if (theme === THEMES.tropic) { ctx.strokeStyle = '#558b2f'; ctx.lineWidth = 2; for (const [bx, d] of [[p.x1 + 6, 1], [p.x2 - 6, -1]]) for (let k = 0; k < 5; k++) { const rx = bx + d * k * 5; ctx.beginPath(); ctx.moveTo(rx, p.y + 4); ctx.quadraticCurveTo(rx + d * 3, p.y - 14, rx + Math.sin(t * 0.04 + k) * 3, p.y - 22 - k * 2); ctx.stroke(); } }
  }
}
// drawn over the rider, so a sinking bike looks underwater
function drawPondFront(t) {
  const [c1] = pondColors();
  for (const p of M.ponds) {
    if (p.sky || p.x2 < cam.x - 100 || p.x1 > cam.x + W / SC + 100) continue;
    ctx.save(); ctx.globalAlpha = 0.45; ctx.fillStyle = c1; ctx.fillRect(p.x1, p.y + 2, p.x2 - p.x1, p.bottom - p.y - 2); ctx.restore();
    // at sunset, a glittering path of gold across the water
    if (typeof wx === 'function' && wx() && wx().glitter) {
      const gg = ctx.createLinearGradient(0, p.y, 0, p.y + 40); gg.addColorStop(0, 'rgba(255,175,95,0.6)'); gg.addColorStop(1, 'rgba(255,170,90,0)');
      ctx.fillStyle = gg; ctx.fillRect(p.x1, p.y, p.x2 - p.x1, 40);
      const x0 = Math.max(p.x1, Math.floor((cam.x - 40) / 7) * 7), x1 = Math.min(p.x2, cam.x + W / SC + 40), tk = Math.floor(t / 6);
      for (let x = x0; x < x1; x += 7) { const r = seeded(x * 0.37 + tk * 13.1); if (r < 0.6) continue; const yy = p.y + 3 + seeded(x * 1.3 + tk) * 24, w = 3 + (r - 0.6) * 22;
        ctx.fillStyle = r > 0.94 ? 'rgba(255,255,235,0.95)' : 'rgba(255,205,120,0.8)'; ctx.fillRect(x, yy, w, 1.6); }
    }
    ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = 2; ctx.beginPath();
    for (let x = p.x1; x <= p.x2; x += 12) { const y = p.y + Math.sin(x * 0.05 + t * 0.08) * 1.5; x === p.x1 ? ctx.moveTo(x, y) : ctx.lineTo(x, y); } ctx.stroke();
  }
}
// ---- obstacles (tires, cars, boulders, pipes, beams, crates, stumps, log piles): drawn over their solid shapes ----
const PROP_SURF = new Set(['tire', 'metal', 'boulder', 'pipe', 'wood']);
const CAR_COLS = ['#8e3b2f', '#3f5a7a', '#6d7a3a', '#9a7b2f', '#5b4a6e', '#7a7f86'];
function drawProps(t) {
  for (const p of M.props || []) {
    const w = p.w || 2 * (p.r || 30); if (p.x + w < cam.x - 40 || p.x > cam.x + W / SC + 40) continue;
    const x = p.x, y = p.y, sd = p.seed || 0;
    ctx.save(); ctx.lineJoin = 'round';
    if (p.k === 'tires') {
      for (let r = 0; r < p.rows; r++) for (let c = 0; c < p.cols; c++) {
        const tx = x + c * 46 + 1, ty = y - (r + 1) * 21;
        ctx.fillStyle = '#1c1c20'; rr(tx, ty, 44, 21, 9); ctx.fill();
        ctx.fillStyle = '#2c2c32'; rr(tx + 3, ty + 3, 38, 6, 3); ctx.fill();                       // the tread catching the light
        ctx.strokeStyle = '#111114'; ctx.lineWidth = 1.5; for (let k = 8; k < 40; k += 7) { ctx.beginPath(); ctx.moveTo(tx + k, ty + 2); ctx.lineTo(tx + k - 3, ty + 19); ctx.stroke(); }
        if ((r + c + Math.round(sd * 10)) % 4 === 0) { ctx.fillStyle = 'rgba(255,215,64,0.85)'; ctx.fillRect(tx + 16, ty + 9, 12, 3); }   // a painted marker on some
      }
    } else if (p.k === 'car' || p.k === 'crushed') {
      const col = CAR_COLS[Math.floor(sd * 997) % CAR_COLS.length], crushed = p.k === 'crushed';
      const pts = crushed ? [[0, 0], [9, -26], [14, -30], [176, -32], [180, 0]] : [[0, 0], [9, -26], [14, -30], [30, -35], [58, -38], [80, -64], [132, -66], [152, -42], [186, -36], [190, 0]];
      ctx.fillStyle = col; ctx.beginPath(); pts.forEach(([a, b], i) => i ? ctx.lineTo(x + a, y + b) : ctx.moveTo(x + a, y + b)); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.45)'; ctx.lineWidth = 2; ctx.stroke();
      if (crushed) { ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = 1.5; for (let k = 0; k < 4; k++) { ctx.beginPath(); ctx.moveTo(x + 6, y - 7 - k * 6); ctx.lineTo(x + 174, y - 9 - k * 6 + (k % 2) * 3); ctx.stroke(); } }
      else {
        ctx.fillStyle = 'rgba(30,45,60,0.85)'; ctx.beginPath(); ctx.moveTo(x + 64, y - 38); ctx.lineTo(x + 82, y - 60); ctx.lineTo(x + 104, y - 60); ctx.lineTo(x + 104, y - 38); ctx.fill();
        ctx.beginPath(); ctx.moveTo(x + 110, y - 38); ctx.lineTo(x + 110, y - 60); ctx.lineTo(x + 130, y - 61); ctx.lineTo(x + 146, y - 40); ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x + 86, y - 56); ctx.lineTo(x + 96, y - 44); ctx.moveTo(x + 92, y - 58); ctx.lineTo(x + 99, y - 50); ctx.stroke();   // cracked glass
        ctx.fillStyle = '#d8d8d0'; ctx.fillRect(x + 4, y - 24, 6, 6); ctx.fillStyle = '#b33'; ctx.fillRect(x + 182, y - 30, 5, 6);   // lights
      }
      ctx.fillStyle = 'rgba(120,60,20,0.5)'; for (let k = 0; k < 5; k++) { ctx.beginPath(); ctx.arc(x + 20 + ((sd * 1000 + k * 37) % 150), y - 10 - (k * 7) % 18, 4 + k % 3, 0, 7); ctx.fill(); }   // rust
      for (const wx of crushed ? [30, 150] : [36, 154]) { ctx.fillStyle = '#111'; ctx.beginPath(); ctx.ellipse(x + wx, y - 2, 15, crushed ? 7 : 12, 0, Math.PI, 0); ctx.fill(); ctx.fillStyle = '#555'; ctx.beginPath(); ctx.ellipse(x + wx, y - 3, 6, crushed ? 3 : 5, 0, Math.PI, 0); ctx.fill(); }
    } else if (p.k === 'boulder') {
      const r = p.r, g = ctx.createLinearGradient(x, y - r, x + r, y); g.addColorStop(0, '#9a9ca3'); g.addColorStop(1, '#55575e');
      ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(x, y);
      for (let i = 1; i <= 14; i++) { const a = Math.PI - Math.PI * i / 14; ctx.lineTo(x + r + r * Math.cos(a), y - r * 0.92 * Math.sin(a) * (1 + 0.07 * Math.sin(i * 2.3 + r))); }
      ctx.closePath(); ctx.fill(); ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = 2; ctx.stroke();
      ctx.strokeStyle = 'rgba(40,40,46,0.6)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(x + r * 0.6, y - r * 0.7); ctx.lineTo(x + r * 0.8, y - r * 0.35); ctx.lineTo(x + r * 0.7, y - r * 0.1); ctx.moveTo(x + r * 1.3, y - r * 0.6); ctx.lineTo(x + r * 1.45, y - r * 0.3); ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.16)'; ctx.beginPath(); ctx.ellipse(x + r * 0.75, y - r * 0.72, r * 0.25, r * 0.12, -0.4, 0, 7); ctx.fill();
    } else if (p.k === 'pipe') {
      const r = p.r, cx = x + r, cy = y - r;
      ctx.fillStyle = '#b8b2a7'; ctx.beginPath(); ctx.arc(cx, cy, r, 0, 7); ctx.fill(); ctx.strokeStyle = '#8a857b'; ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = '#3d3a36'; ctx.beginPath(); ctx.arc(cx, cy, r * 0.68, 0, 7); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.25)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(cx, cy, r * 0.84, 3.6, 5.2); ctx.stroke();
    } else if (p.k === 'beam') {
      const pl = p.plank || 0;
      const bl = p.w - 2 * pl;   // the beam itself (p.w includes the planks)
      if (pl) { ctx.strokeStyle = '#a77b4c'; ctx.lineWidth = 7; ctx.lineCap = 'butt'; ctx.beginPath(); ctx.moveTo(x, y - 2); ctx.lineTo(x + pl + 4, y - p.h + 3); ctx.moveTo(x + pl + bl - 4, y - p.h + 3); ctx.lineTo(x + 2 * pl + bl, y - 2); ctx.stroke(); }
      ctx.save(); ctx.translate(pl, 0); const pw0 = p.w; p.w = pl ? bl : pw0;
      ctx.fillStyle = '#8f8b84'; for (const bx of [12, p.w - 44]) { ctx.fillRect(x + bx, y - p.h + 12, 32, p.h - 12); ctx.strokeStyle = 'rgba(0,0,0,0.3)'; ctx.lineWidth = 1; ctx.strokeRect(x + bx, y - p.h + 12, 32, p.h - 12); }   // concrete blocks
      ctx.fillStyle = '#c4572b'; ctx.fillRect(x + 2, y - p.h, p.w - 4, 4); ctx.fillRect(x + 2, y - p.h + 9, p.w - 4, 4); ctx.fillStyle = '#9c4220'; ctx.fillRect(x + 2, y - p.h + 3, p.w - 4, 6);   // the I-beam: flanges and web
      ctx.fillStyle = 'rgba(0,0,0,0.25)'; for (let k = 20; k < p.w - 10; k += 34) ctx.fillRect(x + k, y - p.h + 4, 3, 4);   // bolts
      p.w = pw0; ctx.restore();
    } else if (p.k === 'crate') {
      ctx.fillStyle = '#b4834e'; ctx.fillRect(x + 1, y - p.h, p.w - 2, p.h); ctx.strokeStyle = '#7a5530'; ctx.lineWidth = 2; ctx.strokeRect(x + 2, y - p.h + 1, p.w - 4, p.h - 2);
      ctx.beginPath(); ctx.moveTo(x + 3, y - p.h + 2); ctx.lineTo(x + p.w - 3, y - 2); ctx.moveTo(x + p.w - 3, y - p.h + 2); ctx.lineTo(x + 3, y - 2); ctx.stroke();
    } else if (p.k === 'stump') {
      ctx.fillStyle = '#6b4a2e'; ctx.fillRect(x + 2, y - p.h, 30, p.h); ctx.fillStyle = '#c9a46a'; ctx.beginPath(); ctx.ellipse(x + 17, y - p.h, 15, 4, 0, 0, 7); ctx.fill();
      ctx.strokeStyle = '#8d6a3e'; ctx.lineWidth = 1; ctx.beginPath(); ctx.ellipse(x + 17, y - p.h, 8, 2, 0, 0, 7); ctx.stroke();
    } else if (p.k === 'logs') {
      const d = 30, pl = p.plank || 0;
      for (let r = 0; r < p.n; r++) for (let i = 0; i < p.n - r; i++) {
        const cx = x + pl + d / 2 + i * d + r * d / 2, cy = y - d / 2 - r * d * 0.86;
        ctx.fillStyle = '#7b5634'; ctx.beginPath(); ctx.arc(cx, cy, d / 2, 0, 7); ctx.fill(); ctx.fillStyle = '#c9a46a'; ctx.beginPath(); ctx.arc(cx, cy, d / 2 - 4, 0, 7); ctx.fill();
        ctx.strokeStyle = '#9b7a48'; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(cx, cy, d / 4, 0, 7); ctx.stroke();
      }
      if (pl) { const tx = x + pl + d * 0.5 + (p.n - 1) * d * 0.5, ty = y - d * (0.5 + 0.86 * (p.n - 1)) - d / 2 + 2; ctx.strokeStyle = '#a77b4c'; ctx.lineWidth = 7; ctx.lineCap = 'butt'; ctx.beginPath(); ctx.moveTo(x, y - 2); ctx.lineTo(tx, ty + 3); ctx.stroke(); }   // the plank
    }
    ctx.restore();
  }
}
// the ocean updraft over THE BIG ONE: streaks of wind and spray rising off the sea cliffs
function drawLift(t) {
  for (const L of M.lift || []) {
    if (L.x2 < cam.x - 100 || L.x1 > cam.x + W / SC + 100) continue;
    const vx0 = Math.max(L.x1, cam.x - 60), vx1 = Math.min(L.x2, cam.x + W / SC + 60), vy0 = cam.y - 40, vy1 = cam.y + H / SC + 40;
    ctx.save(); ctx.lineCap = 'round';
    for (let k = 0; k < 70; k++) {
      const sx = seeded(k * 3.1 + 7), sp = 2 + seeded(k * 5.7) * 3, len = 40 + seeded(k * 9.3) * 90;
      const x = vx0 + ((sx * (vx1 - vx0) + Math.sin(t * 0.01 + k) * 20) % Math.max(1, vx1 - vx0));
      const span = vy1 - vy0 + len, y = vy1 - (((t * sp + seeded(k * 2.2) * span) % span));
      const a = 0.12 + 0.18 * seeded(k * 4.4);
      ctx.strokeStyle = k % 5 === 0 ? `rgba(255,215,170,${a})` : `rgba(235,245,255,${a})`; ctx.lineWidth = k % 7 === 0 ? 3 : 1.6;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + 8 * Math.sin(k + t * 0.03), y - len / 2, x + 3, y - len); ctx.stroke();
    }
    // sea spray drifting up off the cliffs
    for (let k = 0; k < 26; k++) { const x = vx0 + seeded(k * 1.7 + 3) * (vx1 - vx0), span = vy1 - vy0, y = vy1 - ((t * (1 + seeded(k)) * 1.2 + seeded(k * 6.1) * span) % span);
      ctx.fillStyle = 'rgba(255,255,255,0.12)'; ctx.beginPath(); ctx.arc(x, y, 6 + seeded(k * 8.8) * 10, 0, 7); ctx.fill(); }
    ctx.restore();
  }
}
// the foamy wake a skimming bike leaves behind
function drawWakes(wakes) {
  for (const w of wakes) {
    const k = w.life / w.max, spread = (1 - k) * 60 + 10;
    ctx.strokeStyle = `rgba(255,255,255,${0.7 * k})`; ctx.lineWidth = 3 * k + 1;
    ctx.beginPath(); ctx.ellipse(w.x, w.y + 1, spread, 3 + (1 - k) * 3, 0, 0, Math.PI); ctx.stroke();
    ctx.fillStyle = `rgba(255,255,255,${0.5 * k})`; ctx.fillRect(w.x - spread * 0.6, w.y - 1, spread * 1.2, 2);
  }
}

// ---------------- the sky route: floating islands, jetpacks, rings, saw drones ----------------
function drawSkyRoute(t, simT, ringsGot) {
  const inView = (x1, x2) => x2 > cam.x - 300 && x1 < cam.x + W / SC + 300;
  // TEMPLE TIERS: carved stone ledges with mossy tops, numbered, each with a kicker at its end
  // waterfalls first (behind the stone): water pours off the low end of every tier, down to the tier below or the river
  (M.tiers || []).forEach((q, i) => {
    if (!inView(q.x1 - 60, q.x2)) return;
    const fx = q.x1 + 6, top = q.y + (q.water ? 2 : 16), below = i ? M.tiers[i - 1] : null;
    const bot = below && fx > below.x1 && fx < below.x2 ? below.y : groundY(fx) + 10, w = q.water ? 34 : 18;
    if (!isFinite(bot) || bot <= top) return;
    const wg = ctx.createLinearGradient(0, top, 0, bot); wg.addColorStop(0, 'rgba(150,220,255,0.9)'); wg.addColorStop(1, 'rgba(90,170,240,0.75)');
    ctx.fillStyle = wg; ctx.beginPath(); ctx.moveTo(fx, top); ctx.quadraticCurveTo(fx - 26, top + 6, fx - 30, top + 30); ctx.lineTo(fx - 30 - w * 0.2, bot); ctx.lineTo(fx - 30 + w, bot); ctx.lineTo(fx - 30 + w * 0.8, top + 30); ctx.quadraticCurveTo(fx - 10, top + 8, fx + 10, top); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.6)'; ctx.lineWidth = 2;
    for (let k = 0; k < 7; k++) { const lx = fx - 28 + (k * 13) % w, yy = top + 30 + ((t * (4 + k % 3) + k * 47) % Math.max(1, bot - top - 30)); ctx.beginPath(); ctx.moveTo(lx, yy); ctx.lineTo(lx, Math.min(bot, yy + 26)); ctx.stroke(); }
    ctx.fillStyle = 'rgba(255,255,255,0.8)'; for (let k = 0; k < 6; k++) { ctx.beginPath(); ctx.arc(fx - 32 + k * (w + 8) / 5, bot - 2 + Math.sin(t * 0.12 + k + i) * 3, 7 + (k % 3) * 3, 0, 7); ctx.fill(); }   // foam
    if (Math.random() < 0.25) puff(fx - 30 + Math.random() * w, bot - 4, 'rgba(255,255,255,0.45)', 1, 0.8, 1.2, 60, 8);   // mist
    if (i % 2 === 0 || q.water) { ctx.save(); ctx.globalAlpha = 0.18 + 0.06 * Math.sin(t * 0.02 + i); ['#ff1744', '#ff9100', '#ffd740', '#76ff03', '#00b0ff', '#d500f9'].forEach((c, k) => { ctx.strokeStyle = c; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(fx - 30 + w / 2, bot + 10, 70 + k * 4, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke(); }); ctx.restore(); }   // rainbow in the spray
  });
  (M.tiers || []).forEach((q, i) => {
    if (!inView(q.x1, q.x2)) return;
    const base = q.y + 22, d = 60 + (i % 3) * 14;
    ctx.fillStyle = '#6b5a4a'; ctx.beginPath(); ctx.moveTo(q.x1, base); ctx.lineTo(q.x1 + 12, q.y); ctx.lineTo(q.f, q.y); ctx.quadraticCurveTo(q.f + (q.x2 - q.f) * 0.6, q.y, q.x2, q.lip); ctx.lineTo(q.x2, base); ctx.lineTo(q.x2 - 30, base + d); ctx.lineTo(q.x1 + 40, base + d * 0.8); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(40,30,22,0.45)'; ctx.lineWidth = 2; for (let bx = q.x1 + 40; bx < q.x2 - 20; bx += 46) { ctx.beginPath(); ctx.moveTo(bx, q.y + 4); ctx.lineTo(bx, base + d * 0.6); ctx.stroke(); }
    ctx.beginPath(); ctx.moveTo(q.x1 + 20, base + 8); ctx.lineTo(q.x2 - 10, base + 8); ctx.stroke();
    ctx.strokeStyle = '#7cb342'; ctx.lineWidth = 5; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(q.x1 + 10, q.y + 1); ctx.lineTo(q.f, q.y + 1); ctx.quadraticCurveTo(q.f + (q.x2 - q.f) * 0.6, q.y + 1, q.x2, q.lip + 1); ctx.stroke();
    ctx.strokeStyle = '#3f7d22'; ctx.lineWidth = 2; for (let k = 0; k < 4; k++) { const vx = q.x1 + 40 + k * (q.x2 - q.x1 - 80) / 3; ctx.beginPath(); ctx.moveTo(vx, base); ctx.quadraticCurveTo(vx + 6, base + 20, vx + Math.sin(t * 0.03 + k + i) * 4, base + 30 + (k % 2) * 16); ctx.stroke(); }
    if (q.water) {   // a pool to skim: keep your speed up!
      const wx1 = q.x1 + 12, wx2 = q.f, g = ctx.createLinearGradient(0, q.y - 3, 0, q.y + 18); g.addColorStop(0, '#4fc3f7'); g.addColorStop(1, '#0277bd');
      ctx.fillStyle = g; ctx.fillRect(wx1, q.y - 3, wx2 - wx1, 21);
      ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.lineWidth = 1.5; for (let k = 0; k < 6; k++) { const rx = wx1 + ((t * 0.8 + k * 53) % (wx2 - wx1 - 30)); ctx.beginPath(); ctx.moveTo(rx, q.y + 2); ctx.quadraticCurveTo(rx + 8, q.y - 1, rx + 18, q.y + 2); ctx.stroke(); }
      ctx.fillStyle = '#80deea'; ctx.font = 'bold 11px monospace'; ctx.textAlign = 'center'; ctx.fillText('SKIM IT!', (wx1 + wx2) / 2, q.y - 14);
    }
    ctx.fillStyle = '#ffd740'; ctx.font = 'bold 18px monospace'; ctx.textAlign = 'center'; ctx.fillText(String(i + 1), q.x1 + 40, base + 30);
  });
  for (const p of M.platforms) {
    if (!inView(p.x1, p.x2)) continue;
    const L = p.x2 - p.x1, mid = (p.x1 + p.x2) / 2;
    // rocky underside tapering to a point, with roots and vines
    ctx.fillStyle = '#5d4037'; ctx.beginPath(); ctx.moveTo(p.x1, p.y + 10);
    for (let k = 0; k <= 8; k++) { const u = k / 8, x = p.x1 + L * u, d = 30 + Math.sin(u * Math.PI) * (L * 0.35) + seeded(p.x1 + k) * 18; ctx.lineTo(x, p.y + d); }
    ctx.lineTo(p.x2, p.y + 10); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.beginPath(); ctx.moveTo(mid - L * 0.2, p.y + 30); ctx.lineTo(mid, p.y + L * 0.32); ctx.lineTo(mid + L * 0.2, p.y + 30); ctx.fill();
    ctx.strokeStyle = '#33691e'; ctx.lineWidth = 2;
    for (let k = 0; k < L / 60; k++) { const x = p.x1 + 20 + k * 60 + seeded(k + p.x1) * 20, len = 30 + seeded(k + 7) * 50; ctx.beginPath(); ctx.moveTo(x, p.y + 20); ctx.quadraticCurveTo(x + Math.sin(t * 0.03 + k) * 8, p.y + 20 + len / 2, x + Math.sin(t * 0.03 + k + 1) * 5, p.y + 20 + len); ctx.stroke(); }
    // grassy top
    ctx.fillStyle = '#6d4c41'; ctx.fillRect(p.x1 + 4, p.y, L - 8, 22);
    ctx.fillStyle = '#7cb342'; rr(p.x1, p.y - 4, L, 10, 5); ctx.fill();
    ctx.strokeStyle = '#9ccc65'; ctx.lineWidth = 1.5; for (let x = p.x1 + 8; x < p.x2 - 8; x += 14) { ctx.beginPath(); ctx.moveTo(x, p.y - 3); ctx.lineTo(x - 2, p.y - 10); ctx.stroke(); }
  }
  // fuel rings
  M.rings.forEach((r, i) => {
    if (!inView(r.x - 60, r.x + 60)) return;
    const got = ringsGot && ringsGot.has(i), pulse = 1 + Math.sin(t * 0.12 + i) * 0.06;
    ctx.save(); ctx.globalAlpha = got ? 0.25 : 1; ctx.lineWidth = 7; ctx.strokeStyle = got ? '#90a4ae' : '#ffd740';
    if (!got) { ctx.shadowColor = '#ffd740'; ctx.shadowBlur = 14; }
    ctx.beginPath(); ctx.ellipse(r.x, r.y, r.r * 0.45 * pulse, r.r * pulse, 0, 0, 7); ctx.stroke();
    ctx.shadowBlur = 0; ctx.fillStyle = got ? '#90a4ae' : '#fff'; ctx.font = 'bold 11px monospace'; ctx.textAlign = 'center'; ctx.fillText(got ? '' : 'FUEL', r.x, r.y - r.r - 8);
    ctx.restore();
  });
  // jetpack pickups: glowing and bobbing
  for (const j of M.jetpacks) {
    if (!inView(j.x - 60, j.x + 60)) continue;
    const y = j.y + Math.sin(t * 0.08) * 6;
    ctx.save(); ctx.shadowColor = '#00e5ff'; ctx.shadowBlur = 20 + Math.sin(t * 0.2) * 8;
    drawJetpackShape(j.x, y, 1.4, false, t);
    ctx.restore();
    ctx.fillStyle = '#00e5ff'; ctx.font = 'bold 12px monospace'; ctx.textAlign = 'center'; ctx.fillText('JETPACK', j.x, y - 40);
  }
  // storm clouds: dark puffs that drift up and down, crackling with lightning (they zap you, they don't crash you)
  for (const hz of M.hazards) {
    if (!inView(hz.x - 90, hz.x + 90)) continue;
    const y = hz.y + Math.sin(simT * hz.spd) * hz.amp, r = hz.r;
    ctx.fillStyle = 'rgba(55,60,80,0.92)';
    for (const [dx, dy, k] of [[-0.9, 0.2, 0.62], [-0.35, -0.35, 0.8], [0.35, -0.25, 0.75], [0.9, 0.2, 0.6], [0, 0.25, 0.85]]) { ctx.beginPath(); ctx.arc(hz.x + dx * r, y + dy * r, r * k, 0, 7); ctx.fill(); }
    ctx.fillStyle = 'rgba(140,150,175,0.35)'; ctx.beginPath(); ctx.arc(hz.x - 0.3 * r, y - 0.5 * r, r * 0.45, 0, 7); ctx.fill();
    const fl = (Math.floor(t / 6) + Math.round(hz.x)) % 9;
    if (fl < 2) {   // a lightning crackle
      ctx.strokeStyle = fl ? '#fff59d' : '#ffffff'; ctx.lineWidth = 2.5; ctx.lineCap = 'round'; ctx.beginPath();
      let lx = hz.x + (seeded(Math.floor(t / 6)) - 0.5) * r, ly = y + r * 0.5; ctx.moveTo(lx, ly);
      for (let k = 0; k < 4; k++) { lx += (seeded(k + Math.floor(t / 6) * 7) - 0.5) * 22; ly += 14; ctx.lineTo(lx, ly); } ctx.stroke();
      ctx.fillStyle = 'rgba(255,250,200,0.18)'; ctx.beginPath(); ctx.arc(hz.x, y, r * 1.6, 0, 7); ctx.fill();
    }
  }
}
function drawJetpackShape(x, y, s, flame, t) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  for (const dx of [-7, 7]) { rr(dx - 6, -16, 12, 28, 5); ctx.fillStyle = '#eceff1'; ctx.fill(); ctx.strokeStyle = '#15171c'; ctx.lineWidth = 1.5; ctx.stroke(); ctx.fillStyle = '#ff3d00'; ctx.fillRect(dx - 6, -6, 12, 4); ctx.fillStyle = '#455a64'; ctx.fillRect(dx - 4, 12, 8, 4); }
  if (flame) for (const dx of [-7, 7]) { const f = 14 + Math.random() * 12; ctx.fillStyle = 'rgba(255,145,0,0.9)'; ctx.beginPath(); ctx.moveTo(dx - 5, 16); ctx.lineTo(dx, 16 + f); ctx.lineTo(dx + 5, 16); ctx.fill(); ctx.fillStyle = 'rgba(255,235,59,0.95)'; ctx.beginPath(); ctx.moveTo(dx - 3, 16); ctx.lineTo(dx, 16 + f * 0.55); ctx.lineTo(dx + 3, 16); ctx.fill(); }
  ctx.restore();
}

// ======================= BALTIMORE pieces =======================
// a downtown block (repeats along the skyline). Each entry: kind, x offset, width, height
const SKYLINE = [
  ['garage', 0, 150, 120], ['brick', 160, 90, 250], ['office', 260, 120, 330], ['dome', 390, 170, 190], ['tan', 570, 130, 280],
  ['clock', 710, 54, 380], ['office2', 775, 110, 300], ['green', 895, 80, 360], ['brick', 985, 110, 210], ['tan', 1105, 150, 250],
  ['office', 1265, 100, 400], ['billboard', 1375, 120, 150], ['brick2', 1505, 120, 290], ['garage', 1635, 170, 140], ['tan', 1815, 120, 230]
];
const SKY_W = 1980;
let skyCache = {}, skyCacheSC = 0;
function buildingSprite(kind, w, h, seed) {
  const key = kind + w + 'x' + h + seed;
  if (skyCacheSC !== SC) { skyCache = {}; skyCacheSC = SC; }
  if (skyCache[key]) return skyCache[key];
  const s = SC, c = document.createElement('canvas'); c.width = Math.ceil((w + 40) * s); c.height = Math.ceil((h + 80) * s);
  const g = c.getContext('2d'); g.scale(s, s); g.translate(20, 60);
  const wins = (x0, y0, ww, hh, cols, rows, col, frame) => {
    g.fillStyle = frame; g.fillRect(x0, y0, ww, hh);
    const cw = ww / cols, rh = hh / rows;
    for (let r = 0; r < rows; r++) for (let k = 0; k < cols; k++) { g.fillStyle = seeded(seed + r * 31 + k) < 0.12 ? '#e9edf0' : col; g.fillRect(x0 + k * cw + cw * 0.22, y0 + r * rh + rh * 0.2, cw * 0.56, rh * 0.55); }
  };
  if (kind === 'office' || kind === 'office2') {
    g.fillStyle = kind === 'office' ? '#a9adb2' : '#bfc2c4'; g.fillRect(0, 0, w, h);
    wins(6, 10, w - 12, h - 10, Math.round(w / 12), Math.round(h / 14), kind === 'office' ? '#55636f' : '#6b7883', 'rgba(0,0,0,0)');
    g.fillStyle = 'rgba(255,255,255,0.18)'; g.fillRect(0, 0, w * 0.18, h);   // light on one face
    if (kind === 'office') { g.fillStyle = '#8f9499'; g.fillRect(w * 0.2, -14, w * 0.6, 14); }
  } else if (kind === 'tan') {
    g.fillStyle = '#c8b89c'; g.fillRect(0, 0, w, h); g.fillStyle = '#b4a384'; for (let x = 8; x < w - 4; x += 16) g.fillRect(x, 6, 7, h - 6);   // vertical piers
    wins(4, 12, w - 8, h - 12, Math.round(w / 16), Math.round(h / 16), '#6b6153', 'rgba(0,0,0,0)');
    g.fillStyle = '#d8cab0'; g.fillRect(-3, 0, w + 6, 6);
  } else if (kind === 'brick' || kind === 'brick2') {
    g.fillStyle = kind === 'brick' ? '#8a4b3c' : '#9a5a48'; g.fillRect(0, 0, w, h);
    wins(6, 10, w - 12, h - 10, Math.round(w / 14), Math.round(h / 15), '#3f3a38', 'rgba(0,0,0,0)');
    g.fillStyle = 'rgba(255,255,255,0.12)'; g.fillRect(w - w * 0.15, 0, w * 0.15, h);
  } else if (kind === 'dome') {   // a domed government building with columns
    g.fillStyle = '#d9d5cc'; g.fillRect(0, h * 0.45, w, h * 0.55);
    g.fillStyle = '#c7c2b8'; for (let x = 10; x < w - 6; x += 14) g.fillRect(x, h * 0.55, 6, h * 0.4);
    g.fillStyle = '#e4e0d8'; g.fillRect(-4, h * 0.45, w + 8, 8);
    g.fillStyle = '#cfcac0'; g.fillRect(w * 0.3, h * 0.25, w * 0.4, h * 0.22);
    g.fillStyle = '#e8e5de'; g.beginPath(); g.ellipse(w / 2, h * 0.25, w * 0.2, h * 0.2, 0, Math.PI, 0); g.fill();
    g.fillStyle = '#bdb8ad'; g.fillRect(w / 2 - 6, h * 0.01, 12, h * 0.06); g.beginPath(); g.arc(w / 2, 0, 5, 0, 7); g.fill();
  } else if (kind === 'clock') {   // tall clock tower with a gold crown
    g.fillStyle = '#d6c8a8'; g.fillRect(0, 30, w, h - 30); g.fillStyle = '#c4b590'; for (let y = 50; y < h; y += 26) g.fillRect(4, y, w - 8, 3);
    g.fillStyle = '#f3efe2'; g.beginPath(); g.arc(w / 2, 52, w * 0.3, 0, 7); g.fill(); g.strokeStyle = '#3e3a30'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(w / 2, 52); g.lineTo(w / 2, 42); g.moveTo(w / 2, 52); g.lineTo(w / 2 + 7, 52); g.stroke();
    g.fillStyle = '#c9a43a'; g.beginPath(); g.moveTo(-3, 30); g.lineTo(w / 2, -40); g.lineTo(w + 3, 30); g.fill();
    g.fillStyle = '#e2c25a'; g.beginPath(); g.moveTo(w / 2, -40); g.lineTo(w / 2 + 4, 30); g.lineTo(w / 2 - 4, 30); g.fill();
  } else if (kind === 'green') {   // tower with a green pyramid roof
    g.fillStyle = '#b7b9b5'; g.fillRect(0, 40, w, h - 40);
    wins(5, 50, w - 10, h - 50, Math.round(w / 12), Math.round(h / 14), '#4f5a60', 'rgba(0,0,0,0)');
    g.fillStyle = '#4f8f6a'; g.beginPath(); g.moveTo(-4, 40); g.lineTo(w / 2, -10); g.lineTo(w + 4, 40); g.fill();
    g.fillStyle = '#6fae86'; g.beginPath(); g.moveTo(w / 2, -10); g.lineTo(w + 4, 40); g.lineTo(w / 2, 40); g.fill();
  } else if (kind === 'garage') {   // parking garage: open floors
    g.fillStyle = '#c4a88a'; g.fillRect(0, 0, w, h);
    for (let y = 14; y < h - 6; y += 22) { g.fillStyle = '#5a4f46'; g.fillRect(6, y, w - 12, 12); g.fillStyle = '#c4a88a'; for (let x = 6; x < w - 6; x += 30) g.fillRect(x, y, 5, 12); }
  } else if (kind === 'billboard') {
    g.fillStyle = '#5d6166'; g.fillRect(w / 2 - 5, h * 0.4, 10, h * 0.6);
    g.fillStyle = '#263238'; g.fillRect(0, 0, w, h * 0.45);
    g.fillStyle = '#ffd740'; g.font = 'bold 15px monospace'; g.textAlign = 'center'; g.fillText('THROTTLE', w / 2, h * 0.2); g.fillText('BOTS', w / 2, h * 0.36);
    g.fillStyle = '#ff6d00'; g.fillRect(4, 4, w - 8, 4);
  }
  skyCache[key] = c; return c;
}
function drawSkyline(t) {
  const base = H * 0.72 + camYP() * SC * 0.12, f = 0.22, span = SKY_W * SC;
  const off = ((cam.x * f * SC) % span + span) % span;
  for (const rep of [-1, 0, 1, 2]) {
    for (const [kind, x, w, h] of SKYLINE) {
      const sx = rep * span + x * SC - off; if (sx > W + 50 || sx + w * SC < -50) continue;
      const sp = buildingSprite(kind, w, h, x);
      ctx.drawImage(sp, sx - 20 * SC, base - (h + 60) * SC, sp.width, sp.height);
    }
  }
  ctx.fillStyle = '#9a958c'; ctx.fillRect(0, base, W, H - base);   // lower city fades into the highway structure
}
// world-space decorations along the highway and the streets
function drawCityDecor(t, viewL, viewR) {
  const step = 120, x0 = Math.floor(viewL / step) * step;
  // tall concrete barrier wall along the highway (behind the bike), with light poles
  for (let x = x0; x < viewR; x += step) {
    const s1 = surfAt(x), s2 = surfAt(x + step); if (s1 !== 'hwy') continue;
    const y1 = groundY(x), y2 = groundY(x + step); if (!isFinite(y1) || !isFinite(y2)) continue;
    const ok2 = s2 === 'hwy';
    ctx.fillStyle = '#b4ab9c'; ctx.beginPath(); ctx.moveTo(x, y1 - 2); ctx.lineTo(x, y1 - 48); ctx.lineTo(ok2 ? x + step : x + 8, (ok2 ? y2 : y1) - 48); ctx.lineTo(ok2 ? x + step : x + 8, (ok2 ? y2 : y1) - 2); ctx.fill();
    ctx.fillStyle = '#c7bfb1'; ctx.beginPath(); ctx.moveTo(x, y1 - 48); ctx.lineTo(ok2 ? x + step : x + 8, (ok2 ? y2 : y1) - 48); ctx.lineTo(ok2 ? x + step : x + 8, (ok2 ? y2 : y1) - 42); ctx.lineTo(x, y1 - 42); ctx.fill();
    ctx.strokeStyle = 'rgba(60,55,48,0.35)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(x, y1 - 46); ctx.lineTo(x, y1 - 3); ctx.stroke();   // seams
    ctx.fillStyle = 'rgba(80,70,60,0.12)'; ctx.fillRect(x + 20, y1 - 40, 30 + seeded(x) * 40, 30);   // weather stains
    if (Math.round(x / step) % 4 === 0) {   // light pole
      ctx.strokeStyle = '#6d7175'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(x + 60, y1 - 48); ctx.lineTo(x + 60, y1 - 190); ctx.quadraticCurveTo(x + 60, y1 - 205, x + 90, y1 - 205); ctx.stroke();
      ctx.fillStyle = '#4b4f53'; rr(x + 84, y1 - 210, 26, 9, 3); ctx.fill(); ctx.fillStyle = 'rgba(255,240,200,0.8)'; ctx.fillRect(x + 87, y1 - 202, 20, 3);
    }
  }
  // brick rowhouses with white marble steps along the streets, traffic lights on wires above
  for (let x = Math.floor(viewL / 90) * 90; x < viewR; x += 90) {
    if (surfAt(x) !== 'street' || surfAt(x + 90) !== 'street') continue;
    const y = Math.min(groundY(x), groundY(x + 90)); if (!isFinite(y)) continue;
    const i = Math.round(x / 90), hue = ['#8e4535', '#7d3f33', '#9a5240', '#86493b'][i % 4], hh = 150 + (i % 3) * 8;
    ctx.fillStyle = hue; ctx.fillRect(x, y - hh, 90, hh - 4);
    ctx.fillStyle = 'rgba(0,0,0,0.12)'; for (let k = 0; k < hh; k += 6) ctx.fillRect(x, y - hh + k, 90, 1);   // brick courses
    ctx.fillStyle = '#e8e2d6'; ctx.fillRect(x - 2, y - hh - 6, 94, 8);   // cornice
    ctx.fillStyle = '#2f3a40'; for (const wx of [14, 54]) for (const wy of [hh - 50, hh - 100]) { ctx.fillRect(x + wx, y - wy - 30, 22, 32); ctx.fillStyle = '#e8e2d6'; ctx.fillRect(x + wx - 2, y - wy + 2, 26, 3); ctx.fillStyle = '#2f3a40'; }
    ctx.fillStyle = '#3e2c24'; ctx.fillRect(x + 54, y - 44, 22, 40);   // door
    ctx.fillStyle = '#f2efe8'; for (let k = 0; k < 3; k++) ctx.fillRect(x + 50 - k * 3, y - 4 - k * 5 - 5, 30 + k * 6, 5);   // marble steps
  }
  for (let x = Math.floor(viewL / 700) * 700; x < viewR; x += 700) {
    if (surfAt(x) !== 'street') continue;
    const y = groundY(x); if (!isFinite(y)) continue;
    ctx.strokeStyle = '#2b2b2b'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(x - 200, y - 230); ctx.quadraticCurveTo(x, y - 205, x + 200, y - 230); ctx.stroke();   // wire
    ctx.fillStyle = '#e0b000'; rr(x - 9, y - 216, 18, 44, 4); ctx.fill();
    const ph = Math.floor((t + x) / 240) % 3;
    ['#ff3d00', '#ffd740', '#00e676'].forEach((c, k) => { ctx.fillStyle = k === ph ? c : '#3a3a3a'; ctx.beginPath(); ctx.arc(x, y - 206 + k * 13, 5, 0, 7); ctx.fill(); });
  }
}

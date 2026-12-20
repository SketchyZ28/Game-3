// =========================================================
// WORLD-AND-ART.JS - 3D PLANETS, CHASMS, TRAPS & CYBORG ART
// =========================================================

const canvas = document.getElementById('gameCanvas');
let ctx = canvas.getContext('2d');

const stars = Array.from({ length: 75 }, (_, i) => ({
  x: (i * 197) % 1400, y: (i * 83) % 155, s: (i % 3) + 1, phase: i * 0.9
}));

function drawTwinklingStars(time, parallaxFactor, color = '#ffffff') {
  stars.forEach(st => {
    const twinkle = 0.35 + 0.65 * Math.abs(Math.sin(time * 0.004 + st.phase));
    ctx.globalAlpha = twinkle;
    ctx.fillStyle = color;
    const sx = (st.x - cameraX * parallaxFactor + 2800) % 960;
    ctx.fillRect(sx, st.y, st.s, st.s);
  });
  ctx.globalAlpha = 1;
}

function drawRingedPlanet(x, y, radius, ringRx, ringRy, tilt, c1, c2, ringColor) {
  ctx.strokeStyle = ringColor; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.ellipse(x, y, ringRx, ringRy, tilt, Math.PI, Math.PI * 2); ctx.stroke();

  const pGrad = ctx.createRadialGradient(x - radius * 0.35, y - radius * 0.35, radius * 0.15, x, y, radius);
  pGrad.addColorStop(0, c1); pGrad.addColorStop(1, c2);
  ctx.fillStyle = pGrad;
  ctx.beginPath(); ctx.arc(x, y, radius, 0, Math.PI * 2); ctx.fill();

  ctx.strokeStyle = ringColor; ctx.lineWidth = 3.5;
  ctx.beginPath(); ctx.ellipse(x, y, ringRx, ringRy, tilt, 0, Math.PI); ctx.stroke();
}

function drawArenaBg(time = 0) {
  const stage = window.Game.mode === 'practice' ? 2 : (wave - 1) % 3;

  if (stage === 0) {
    const sky = ctx.createLinearGradient(0, 0, 0, 220);
    sky.addColorStop(0, '#04020a'); sky.addColorStop(0.65, '#1d0718'); sky.addColorStop(1, '#5c1118');
    ctx.fillStyle = sky; ctx.fillRect(0, 0, canvas.width, 220);
    drawTwinklingStars(time, 0.10);

    const px = 740 - (cameraX * 0.16) % 450;
    drawRingedPlanet(px, 68, 34, 62, 12, -0.25, '#7b1fa2', '#1a0626', '#ff9100');
    ctx.fillStyle = '#ffd740'; ctx.beginPath(); ctx.arc(px + 68, 44, 9, 0, Math.PI * 2); ctx.fill();

    const shipX = ((420 - cameraX * 0.40) % 1300 + 1300) % 1300 - 260;
    ctx.fillStyle = '#09060e'; ctx.strokeStyle = '#ff5252'; ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(shipX, 220); ctx.lineTo(shipX + 55, 118); ctx.lineTo(shipX + 340, 82);
    ctx.lineTo(shipX + 470, 148); ctx.lineTo(shipX + 430, 220); ctx.closePath();
    ctx.fill(); ctx.stroke();
    for (let lx = shipX + 95; lx < shipX + 380; lx += 38) {
      ctx.fillStyle = Math.sin(time * 0.005 + lx) > 0 ? '#ffd740' : '#ff5252';
      ctx.fillRect(lx, 132, 10, 6);
    }

    const ground = ctx.createLinearGradient(0, 220, 0, 520);
    ground.addColorStop(0, '#361938'); ground.addColorStop(1, '#120816');
    ctx.fillStyle = ground; ctx.fillRect(0, 220, canvas.width, 300);
    drawFloorGrid('rgba(255, 82, 82, 0.24)');
    drawSurfaceTexture('#5c2d5e', '#1a0a1d');
  } else if (stage === 1) {
    const sky = ctx.createLinearGradient(0, 0, 0, 220);
    sky.addColorStop(0, '#04030c'); sky.addColorStop(1, '#1a1228');
    ctx.fillStyle = sky; ctx.fillRect(0, 0, canvas.width, 220);
    drawTwinklingStars(time, 0.12);

    for (let i = 0; i < 8; i++) {
      const bx = ((i * 260 - cameraX * 0.42) % 1560 + 1560) % 1560 - 220;
      ctx.fillStyle = '#5e3819'; ctx.strokeStyle = '#ff9100'; ctx.lineWidth = 2;
      ctx.fillRect(bx, 95, 230, 125); ctx.strokeRect(bx, 95, 230, 125);
      ctx.fillStyle = '#2b1608';
      ctx.fillRect(bx + 24, 120, 48, 100); ctx.fillRect(bx + 155, 120, 48, 100);
      ctx.fillStyle = '#ff6d00'; ctx.fillRect(bx + 96, 132, 34, 14);
    }

    const floor = ctx.createLinearGradient(0, 220, 0, 520);
    floor.addColorStop(0, '#3a220f'); floor.addColorStop(1, '#140a04');
    ctx.fillStyle = floor; ctx.fillRect(0, 220, canvas.width, 300);
    drawFloorGrid('rgba(255, 145, 0, 0.35)');
    for (let i = 0; i < 10; i++) {
      const tx = i * 310 + 90 - cameraX;
      if (tx < -120 || tx > canvas.width + 60) continue;
      ctx.fillStyle = 'rgba(255, 109, 0, 0.28)';
      ctx.fillRect(tx, i % 2 === 0 ? 275 : 395, 110, 44);
    }
  } else {
    ctx.fillStyle = '#03020d'; ctx.fillRect(0, 0, canvas.width, 220);
    drawTwinklingStars(time, 0.14, '#80d8ff');

    const mx = 790 - (cameraX * 0.18) % 400;
    drawRingedPlanet(mx, 64, 28, 52, 10, 0.2, '#5e35b1', '#120838', '#00e5ff');

    const hullX = ((120 - cameraX * 0.45) % 1400 + 1400) % 1400 - 300;
    ctx.fillStyle = '#151042'; ctx.strokeStyle = '#ff4081'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.moveTo(hullX, 0); ctx.lineTo(hullX + 360, 0); ctx.lineTo(hullX + 410, 175); ctx.lineTo(hullX + 180, 215); ctx.closePath();
    ctx.fill(); ctx.stroke();

    for (let i = 0; i < 6; i++) {
      const cx = ((i * 270 + 340 - cameraX * 0.45) % 1620 + 1620) % 1620 - 150;
      const cGrad = ctx.createLinearGradient(cx, 130, cx, 220);
      cGrad.addColorStop(0, '#80d8ff'); cGrad.addColorStop(1, '#1a237e');
      ctx.fillStyle = cGrad;
      ctx.beginPath(); ctx.moveTo(cx, 132); ctx.lineTo(cx - 52, 220); ctx.lineTo(cx + 52, 220); ctx.closePath(); ctx.fill();
    }

    const deck = ctx.createLinearGradient(0, 220, 0, 520);
    deck.addColorStop(0, '#1a1548'); deck.addColorStop(0.5, '#100d30'); deck.addColorStop(1, '#07051a');
    ctx.fillStyle = deck; ctx.fillRect(0, 220, canvas.width, 300);
    drawFloorGrid('rgba(0, 229, 255, 0.34)');
    drawSpaceshipTechFloor(time);
  }
}

function drawFloorGrid(lineColor) {
  ctx.strokeStyle = lineColor; ctx.lineWidth = 1.5;
  for (let gy = 250; gy < 520; gy += 42) { ctx.beginPath(); ctx.moveTo(0, gy); ctx.lineTo(canvas.width, gy); ctx.stroke(); }
  const offset = cameraX % 75;
  for (let gx = -150 - offset; gx < canvas.width + 150; gx += 75) {
    ctx.beginPath(); ctx.moveTo(gx, 220); ctx.lineTo(gx + (gx - 480) * 0.45, 520); ctx.stroke();
  }
}

function drawSurfaceTexture(speckleColor, craterColor) {
  for (let i = 0; i < 45; i++) {
    const px = ((i * 173 - cameraX) % 1080 + 1080) % 1080 - 60;
    const py = 236 + (i * 59) % 270;
    ctx.fillStyle = i % 3 === 0 ? craterColor : speckleColor;
    if (i % 5 === 0) { ctx.beginPath(); ctx.ellipse(px, py, 14, 5, 0, 0, Math.PI * 2); ctx.fill(); }
    else ctx.fillRect(px, py, 4, 2);
  }
}

function drawSpaceshipTechFloor(time) {
  const sheenOffset = (cameraX * 0.8) % 500;
  ctx.fillStyle = 'rgba(0, 229, 255, 0.06)';
  ctx.beginPath(); ctx.moveTo(240 - sheenOffset, 220); ctx.lineTo(370 - sheenOffset, 220); ctx.lineTo(280 - sheenOffset, 520); ctx.lineTo(130 - sheenOffset, 520); ctx.fill();
  for (let i = 0; i < 8; i++) {
    const px = i * 360 + 110 - cameraX;
    if (px < -150 || px > canvas.width + 50) continue;
    const py = i % 2 === 0 ? 278 : 412;
    ctx.fillStyle = 'rgba(10, 8, 22, 0.78)'; ctx.strokeStyle = 'rgba(0, 229, 255, 0.42)'; ctx.lineWidth = 1.5;
    ctx.fillRect(px, py, 108, 46); ctx.strokeRect(px, py, 108, 46);
    ctx.fillStyle = Math.sin(time * 0.006 + i * 1.7) > 0 ? '#00e676' : '#ff4081';
    ctx.fillRect(px + 92, py + 10, 6, 6);
  }
}
function drawHazards(time) {
  pitGaps.forEach(gap => {
    const sx = gap.x - cameraX;
    if (sx + gap.w < -160 || sx > canvas.width + 160) return;

    const topL = sx + 22; const topR = sx + gap.w - 18;
    const botL = sx - 58; const botR = sx + gap.w + 48;

    ctx.fillStyle = '#030108';
    ctx.beginPath(); ctx.moveTo(topL, 220); ctx.bezierCurveTo(sx - 18, 315, sx - 22, 420, botL, 520);
    ctx.lineTo(botR, 520); ctx.bezierCurveTo(sx + gap.w + 18, 420, sx + gap.w + 12, 315, topR, 220);
    ctx.closePath(); ctx.fill();

    const wallW = Math.min(46, gap.w * 0.45);
    const wallGrad = ctx.createLinearGradient(topL, 220, topL + wallW, 420);
    wallGrad.addColorStop(0, '#3a1c42'); wallGrad.addColorStop(0.55, '#1b0b24'); wallGrad.addColorStop(1, '#04010a');
    ctx.fillStyle = wallGrad;
    ctx.beginPath(); ctx.moveTo(topL, 220); ctx.lineTo(topL + wallW, 220);
    ctx.bezierCurveTo(sx + wallW - 14, 320, sx + wallW - 18, 425, botL + wallW * 0.85, 520);
    ctx.lineTo(botL, 520); ctx.bezierCurveTo(sx - 18, 420, sx - 22, 315, topL, 220);
    ctx.closePath(); ctx.fill();

    ctx.strokeStyle = 'rgba(255, 145, 0, 0.25)'; ctx.lineWidth = 1.5;
    for (let t = 0.2; t <= 0.85; t += 0.22) {
      const vx = topL + wallW * t;
      ctx.beginPath(); ctx.moveTo(vx, 222); ctx.lineTo(vx - 12 * (1 - t), 340 + (1 - t) * 140); ctx.stroke();
    }

    ctx.strokeStyle = '#ff9100'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(topL, 220); ctx.bezierCurveTo(sx - 18, 315, sx - 22, 420, botL, 520);
    ctx.moveTo(topR, 220); ctx.bezierCurveTo(sx + gap.w + 18, 315, sx + gap.w + 12, 420, botR, 520);
    ctx.stroke();
  });

  floorTraps.forEach(tr => {
    const sx = tr.x - cameraX;
    if (sx < -60 || sx > canvas.width + 60) return;
    ctx.save(); ctx.translate(sx, tr.y);
    if (tr.kind === 'magnet') {
      const pulse = 18 + Math.sin(time * 0.012) * 8;
      ctx.strokeStyle = '#00e5ff'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(0, 0, 34, 12, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = '#7c4dff';
      ctx.beginPath(); ctx.ellipse(0, 0, pulse, pulse * 0.35, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = '#00e5ff'; ctx.font = 'bold 9px monospace'; ctx.textAlign = 'center';
      ctx.fillText('MAGNET', 0, 4);
    } else {
      ctx.fillStyle = '#26142e'; ctx.strokeStyle = '#ff5252'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(0, 0, 32, 11, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.save(); ctx.rotate(time * 0.03);
      ctx.strokeStyle = '#ffd740';
      ctx.beginPath(); ctx.moveTo(-22, 0); ctx.lineTo(22, 0); ctx.moveTo(0, -7); ctx.lineTo(0, 7); ctx.stroke();
      ctx.restore();
    }
    ctx.restore();
  });
}

// ===== RAW ROBOT ART: bare metal parts, neon only where it belongs =====
const OUTLINE = 'rgba(8,6,12,0.9)';
function metalGrad(x0, x1, M) {
  const g = ctx.createLinearGradient(x0, 0, x1, 0);
  g.addColorStop(0, M.light); g.addColorStop(0.45, M.base); g.addColorStop(1, M.dark);
  return g;
}
function metalPoly(pts, M, lightFrom) {
  ctx.beginPath(); pts.forEach(([px, py], i) => i ? ctx.lineTo(px, py) : ctx.moveTo(px, py)); ctx.closePath();
  const xs = pts.map(p => p[0]);
  ctx.fillStyle = M.flat || metalGrad(Math.min(...xs), Math.max(...xs), M); ctx.fill();
  ctx.strokeStyle = OUTLINE; ctx.lineWidth = 1.3; ctx.stroke();
}
function rivet(x, y, M) { ctx.fillStyle = M.light; ctx.beginPath(); ctx.arc(x, y, 1.1, 0, Math.PI * 2); ctx.fill(); }
function ballJoint(r, M) {
  const g = ctx.createRadialGradient(-r * 0.35, -r * 0.35, r * 0.1, 0, 0, r);
  g.addColorStop(0, M.flat || '#eceff1'); g.addColorStop(0.5, M.flat || '#78838f'); g.addColorStop(1, M.flat || '#1e232b');
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = OUTLINE; ctx.lineWidth = 1; ctx.stroke();
  ctx.fillStyle = '#14171d'; ctx.beginPath(); ctx.arc(0, 0, r * 0.32, 0, Math.PI * 2); ctx.fill();
}

// bolted coupling flange: where a limb mounts (lit bolts = clamping animation)
function socketFlange(r, M, litBolts = 0) {
  ctx.fillStyle = M.flat || '#3b4450'; ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = OUTLINE; ctx.lineWidth = 1; ctx.stroke();
  for (let k = 0; k < 6; k++) {
    const a = k / 6 * Math.PI * 2;
    ctx.fillStyle = k < litBolts ? '#fff59d' : (M.flat || '#aab4c0');
    ctx.beginPath(); ctx.arc(Math.cos(a) * r * 0.72, Math.sin(a) * r * 0.72, 1.1, 0, Math.PI * 2); ctx.fill();
  }
}
// empty socket with torn wire bundle (after a limb gets ripped off)
function tornSocket(r, time, dir = 1) {
  ctx.fillStyle = '#0b0d11'; ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#5d6670'; ctx.lineWidth = 1.5; ctx.stroke();
  const sway = Math.sin(time * 0.006) * 1.5;
  [['#ff1744', -2, 9], ['#ffd740', 0, 12], ['#2979ff', 2, 8]].forEach(([col, ox, len]) => {
    ctx.strokeStyle = col; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(ox, 0);
    ctx.quadraticCurveTo(ox + dir * 3 + sway, len * 0.6, ox + dir * 1 + sway * 1.5, len); ctx.stroke();
    ctx.fillStyle = '#e0e0e0'; ctx.fillRect(ox + dir * 1 + sway * 1.5 - 0.6, len - 0.6, 1.4, 1.4);
  });
  if (Math.floor(time / 90) % 5 === 0) { ctx.fillStyle = '#fff59d'; ctx.beginPath(); ctx.arc(1, 10, 2.2, 0, Math.PI * 2); ctx.fill(); }
}

function servoDisc(r, ang, M) {
  ballJoint(r, M);
  ctx.save(); ctx.rotate(ang);
  ctx.strokeStyle = M.flat || 'rgba(230,235,240,0.75)'; ctx.lineWidth = 1.1;
  for (let k = 0; k < 3; k++) { const a = k * Math.PI * 2 / 3; ctx.beginPath(); ctx.moveTo(Math.cos(a) * r * 0.35, Math.sin(a) * r * 0.35); ctx.lineTo(Math.cos(a) * r * 0.85, Math.sin(a) * r * 0.85); ctx.stroke(); }
  ctx.restore();
}
// telescoping hydraulic cylinder from a to b: barrel stays put, chrome rod slides
function hydraulic(ax, ay, bx, by, barrelLen, M) {
  const dx = bx - ax, dy = by - ay, len = Math.hypot(dx, dy) || 1, ang = Math.atan2(dy, dx);
  ctx.save(); ctx.translate(ax, ay); ctx.rotate(ang);
  const bl = Math.min(barrelLen, len - 2);
  ctx.fillStyle = M.flat || '#e3e8ec'; ctx.fillRect(bl - 1, -1, len - bl + 1, 2);               // chrome rod
  ctx.fillStyle = M.flat || 'rgba(255,255,255,0.9)'; ctx.fillRect(bl, -1, len - bl, 0.6);
  const g = ctx.createLinearGradient(0, -2.4, 0, 2.4); g.addColorStop(0, '#78838f'); g.addColorStop(0.5, '#3b4450'); g.addColorStop(1, '#161a20');
  ctx.fillStyle = M.flat || g; ctx.fillRect(0, -2.4, bl, 4.8);                                     // barrel
  ctx.strokeStyle = OUTLINE; ctx.lineWidth = 0.8; ctx.strokeRect(0, -2.4, bl, 4.8);
  ctx.fillStyle = M.flat || '#ff9100'; ctx.fillRect(bl - 2, -2.4, 1.2, 4.8);                       // seal ring
  ctx.restore();
  ctx.fillStyle = M.flat || '#9aa4b0';
  [[ax, ay], [bx, by]].forEach(([px, py]) => { ctx.beginPath(); ctx.arc(px, py, 1.7, 0, Math.PI * 2); ctx.fill(); });
}

function drawLimb(x, y, upperAngle, bendAngle, wristAngle, upperLen, lowerLen, width, fill, stroke, isLeg, armId, time, legId) {
  const M = window.__metal || { light: '#b0bccb', base: '#6b7686', dark: '#2b313c' };
  const neon = stroke || '#00e5ff';
  ctx.save(); ctx.translate(x, y); ctx.rotate(upperAngle);

  // upper: steel strut
  const uw = width * 0.78;
  metalPoly([[-uw / 2, 0], [uw / 2, 0], [uw * 0.42, upperLen], [-uw * 0.42, upperLen]], M);
  ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.fillRect(-uw * 0.4, upperLen * 0.5, uw * 0.8, 1.2);

  ctx.save();
  ctx.translate(0, upperLen); ctx.rotate(bendAngle);
  const lowerW = isLeg && legId === 'heavyTreads' ? width + 2 : width - 1.5;
  // lower: armored plate (shin / forearm)
  const lw0 = lowerW * 0.95, lw1 = lowerW * (isLeg ? 1.12 : 1.05);
  metalPoly([[-lw0 / 2, 0], [lw0 / 2, 0], [lw1 / 2, lowerLen], [-lw1 / 2, lowerLen]], M);
  rivet(-lw0 * 0.25, 3, M); rivet(lw0 * 0.25, 3, M);
  // thin neon energy line - the only neon on the limb
  if (!M.flat) { ctx.fillStyle = neon; ctx.globalAlpha = 0.85; ctx.fillRect(lw0 * 0.18, 4, 1.4, lowerLen - 8); ctx.globalAlpha = 1; }
  // knee / elbow servo (spokes turn with the joint)
  servoDisc(width * (isLeg ? 0.44 : 0.38), -bendAngle * 1.5, M);

  ctx.translate(0, lowerLen); ctx.rotate(wristAngle || 0);
  if (isLeg) {
    if (legId === 'jetBoots') {
      metalPoly([[-lowerW / 2 - 3, -4], [lowerW / 2 + 5, -4], [lowerW / 2 + 6, 4], [-lowerW / 2 - 3, 4]], M);
      ctx.fillStyle = '#ff9100'; ctx.fillRect(-lowerW / 2 - 3, -4, lowerW + 8, 1.5);
      ctx.fillStyle = '#263238'; ctx.fillRect(-4, 4, 8, 4);
      ctx.fillStyle = '#ff9100'; ctx.globalAlpha = 0.6; ctx.fillRect(-3, 7, 6, 1.5); ctx.globalAlpha = 1;
      if (window.__legFlame) {
        const len = 10 + Math.random() * 12;
        const g = ctx.createLinearGradient(0, 8, 0, 8 + len);
        g.addColorStop(0, '#ffffff'); g.addColorStop(0.35, '#ffd740'); g.addColorStop(1, 'rgba(255,23,68,0)');
        ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(-4, 8); ctx.lineTo(4, 8); ctx.lineTo(0, 8 + len); ctx.closePath(); ctx.fill();
      }
    } else if (legId === 'rollerSkates') {
      metalPoly([[-lowerW / 2 - 2, -3], [lowerW / 2 + 6, -3], [lowerW / 2 + 6, 3], [-lowerW / 2 - 2, 3]], { light: '#ff80ab', base: '#e91e63', dark: '#880e4f', flat: M.flat });
      const spin = (time || 0) * 0.03;
      [-3, 6].forEach(wx => {
        ctx.fillStyle = '#ffd740'; ctx.beginPath(); ctx.arc(wx, 6, 3.4, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#7a4a00'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(wx + Math.cos(spin) * 3, 6 + Math.sin(spin) * 3); ctx.lineTo(wx - Math.cos(spin) * 3, 6 - Math.sin(spin) * 3); ctx.stroke();
      });
    } else if (legId === 'iceSkates') {
      metalPoly([[-lowerW / 2 - 2, -3], [lowerW / 2 + 5, -3], [lowerW / 2 + 5, 3], [-lowerW / 2 - 2, 3]], { light: '#ffffff', base: '#cfd8dc', dark: '#78909c', flat: M.flat });
      ctx.fillStyle = '#90a4ae'; ctx.fillRect(-2, 3, 2, 4); ctx.fillRect(6, 3, 2, 4);
      ctx.strokeStyle = '#e1f5fe'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-6, 8); ctx.lineTo(12, 8); ctx.quadraticCurveTo(15, 8, 14, 5); ctx.stroke();
    } else if (legId === 'heavyTreads') {
      ctx.fillStyle = '#1c1f24'; ctx.beginPath(); ctx.moveTo(-lowerW / 2 - 4, -3); ctx.lineTo(lowerW / 2 + 8, -3); ctx.lineTo(lowerW / 2 + 10, 3); ctx.lineTo(lowerW / 2 + 6, 7); ctx.lineTo(-lowerW / 2 - 4, 7); ctx.closePath(); ctx.fill();
      for (let k = 0; k < 3; k++) { ctx.fillStyle = '#5d6670'; ctx.beginPath(); ctx.arc(-lowerW / 2 + k * 6, 2, 2.2, 0, Math.PI * 2); ctx.fill(); }
      ctx.fillStyle = '#ffd740'; ctx.fillRect(-lowerW / 2 - 4, -4, lowerW + 12, 1.5);
    } else if (legId === 'mechWalkers') {
      ctx.strokeStyle = M.flat || '#37474f'; ctx.lineWidth = 2.5; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(11, 4); ctx.moveTo(0, 0); ctx.lineTo(4, 6); ctx.moveTo(0, 0); ctx.lineTo(-6, 3); ctx.stroke(); ctx.lineCap = 'butt';
    } else if (legId === 'zoomies') {
      ctx.fillStyle = M.flat || M.base; ctx.beginPath(); ctx.ellipse(3, 1, 8, 4, 0, 0, Math.PI * 2); ctx.fill(); ctx.strokeStyle = OUTLINE; ctx.lineWidth = 1; ctx.stroke();
      ctx.fillStyle = '#ff80ab'; [0, 4, 8].forEach(tx => { ctx.beginPath(); ctx.arc(tx, 4, 1.5, 0, Math.PI * 2); ctx.fill(); });
    } else if (legId === 'hover') {
      metalPoly([[-lowerW / 2 - 3, -3], [lowerW / 2 + 4, -3], [lowerW / 2 + 2, 3], [-lowerW / 2 - 1, 3]], M);
      const hg = ctx.createRadialGradient(0, 7, 1, 0, 7, 10); hg.addColorStop(0, neon); hg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = hg; ctx.globalAlpha = 0.7 + Math.sin((time || 0) * 0.02) * 0.2; ctx.fillRect(-10, 2, 20, 12); ctx.globalAlpha = 1;
    } else if (legId === 'slime') {
      ctx.fillStyle = M.flat || 'rgba(0,230,118,0.85)'; ctx.beginPath(); ctx.ellipse(2, 1, 9, 5, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.5)'; ctx.beginPath(); ctx.arc(-2, -1, 1.6, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = M.flat || 'rgba(0,230,118,0.85)'; ctx.fillRect(5, 4, 2, 3 + Math.abs(Math.sin((time || 0) * 0.004)) * 3);
    } else {
      // plain cyber boot: chunky steel with a small toe light
      metalPoly([[-lowerW / 2 - 2, -3], [lowerW / 2 + 4, -3], [lowerW / 2 + 7, 3], [-lowerW / 2 - 2, 3]], M);
      ctx.fillStyle = '#14171d'; ctx.fillRect(-lowerW / 2 - 2, 3, lowerW + 9, 2);
      ctx.fillStyle = neon; ctx.fillRect(lowerW / 2 + 2, -1, 3, 2);
    }
  } else {
    if (armId === 'saw') {
      // industrial grinder: motor housing + toothed steel disc
      metalPoly([[-5, 0], [5, 0], [5, 8], [-5, 8]], M);
      const sawing = !!window.__sawOn;
      ctx.save(); ctx.translate(0, 9); ctx.rotate((time || 0) * (sawing ? 0.16 : 0.035));
      if (sawing && !M.flat) { ctx.fillStyle = 'rgba(255,215,64,0.25)'; ctx.beginPath(); ctx.arc(0, 0, 13, 0, Math.PI * 2); ctx.fill(); }
      ctx.fillStyle = M.flat || '#b0bec5'; ctx.beginPath();
      for (let k = 0; k < 16; k++) { const a = k / 16 * Math.PI * 2, r = k % 2 ? 8 : 11; ctx[k ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); }
      ctx.closePath(); ctx.fill(); ctx.strokeStyle = OUTLINE; ctx.lineWidth = 1; ctx.stroke();
      ctx.fillStyle = '#455a64'; ctx.beginPath(); ctx.arc(0, 0, 3.5, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.6)'; ctx.beginPath(); ctx.arc(0, 0, 6, -0.4, 0.6); ctx.stroke();
      ctx.restore();
    } else if (armId === 'flamethrower') {
      metalPoly([[-6, 0], [6, 0], [5, 13], [-5, 13]], { light: '#ffab91', base: '#bf360c', dark: '#4e1405', flat: M.flat });
      ctx.fillStyle = '#ffd740'; ctx.fillRect(-6, 4, 12, 2);
      metalPoly([[-3, 13], [3, 13], [4, 19], [-4, 19]], M);
      ctx.fillStyle = '#ff6d00'; ctx.globalAlpha = 0.6 + Math.random() * 0.4; ctx.beginPath(); ctx.arc(0, 20, 2, 0, Math.PI * 2); ctx.fill(); ctx.globalAlpha = 1;
    } else if (armId === 'laserBlaster') {
      metalPoly([[-5, 0], [5, 0], [6, 16], [-6, 16]], M);
      ctx.fillStyle = '#14171d'; ctx.fillRect(-6, 6, 12, 2); ctx.fillRect(-6, 10, 12, 2);
      ctx.fillStyle = '#00e5ff'; ctx.fillRect(-2, 16, 4, 3);
      ctx.globalAlpha = 0.5; ctx.fillRect(-3, 19, 6, 1); ctx.globalAlpha = 1;
    } else if (armId === 'novaWand') {
      metalPoly([[-2.5, 0], [2.5, 0], [2.5, 12], [-2.5, 12]], { light: '#fff59d', base: '#c6a700', dark: '#5d4b00', flat: M.flat });
      ctx.fillStyle = '#ffd740'; ctx.beginPath();
      for (let k = 0; k < 10; k++) { const a = -Math.PI / 2 + k * Math.PI / 5, r = k % 2 ? 3 : 7; ctx[k ? 'lineTo' : 'moveTo'](Math.cos(a) * r, 16 + Math.sin(a) * r); }
      ctx.closePath(); ctx.fill(); ctx.strokeStyle = '#ff8f00'; ctx.lineWidth = 1; ctx.stroke();
    } else if (armId === 'crystalBlade') {
      ctx.fillStyle = M.flat || '#5d4037'; ctx.fillRect(-2, 0, 4, 4);
      ctx.fillStyle = '#ffd740'; ctx.fillRect(-8, 3, 16, 3);
      ctx.beginPath(); ctx.moveTo(-3, 6); ctx.lineTo(3, 6); ctx.lineTo(3, 24); ctx.lineTo(0, 29); ctx.lineTo(-3, 24); ctx.closePath();
      const bg = ctx.createLinearGradient(-3, 0, 3, 0); bg.addColorStop(0, '#e1f5fe'); bg.addColorStop(0.5, '#4fc3f7'); bg.addColorStop(1, '#0277bd');
      ctx.fillStyle = M.flat || bg; ctx.fill(); ctx.strokeStyle = '#01579b'; ctx.lineWidth = 1; ctx.stroke();
    } else if (armId === 'balloonGun') {
      metalPoly([[-6, 0], [6, 0], [5, 11], [-5, 11]], M);
      ctx.fillStyle = '#ff4081'; ctx.beginPath(); ctx.arc(0, 15, 5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.6)'; ctx.beginPath(); ctx.arc(-1.5, 13.5, 1.5, 0, Math.PI * 2); ctx.fill();
    } else {
      // steel fist
      metalPoly([[-lowerW / 2 - 1, -1], [lowerW / 2 + 1, -1], [lowerW / 2 + 2, 7], [-lowerW / 2, 7]], M);
      ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fillRect(-lowerW / 2, 3, lowerW + 2, 1);
    }
  }
  ctx.restore();
  // hydraulic actuator spanning the knee / elbow - extends and compresses as the joint bends
  {
    const side = isLeg ? 1 : -1;
    const ax = side * width * 0.58, ay = upperLen * 0.22;
    const lx = side * width * 0.52, ly = lowerLen * 0.42;
    const cb = Math.cos(bendAngle), sb = Math.sin(bendAngle);
    const bx = lx * cb - ly * sb, by = upperLen + lx * sb + ly * cb;
    hydraulic(ax, ay, bx, by, upperLen * 0.55, M);
  }
  ctx.restore();
  // shoulder servo on top (horn turns with the arm)
  if (!isLeg) { ctx.save(); ctx.translate(x, y); socketFlange(width * 0.78, M, window.__clampBolts || 0); servoDisc(width * 0.46, upperAngle, M); ctx.restore(); }
}

function drawCyborg(c, time, scale = 1, isPreview = false) {
  ctx.save();
  const s = scale * (c.isBoss ? 1.55 : 1);
  const screenX = isPreview ? c.x : (c.x - cameraX);
  const zHeight = c.z || 0;
  const shadowScale = Math.max(0.45, 1 - zHeight / 180);

  ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
  ctx.beginPath();
  ctx.ellipse(screenX, c.y, 25 * s * shadowScale, 8 * s * shadowScale, 0, 0, Math.PI * 2);
  ctx.fill();
  // players get a glow ring in their colour under their feet, so you can tell the squad apart at a glance
  if (c.isSquad && !isPreview && c.neonColor && (c.hp > 0 || c.downed)) {
    const rx = 31 * s * shadowScale, ry = 10.5 * s * shadowScale;
    ctx.globalAlpha = 0.3; ctx.fillStyle = c.neonColor;
    ctx.beginPath(); ctx.ellipse(screenX, c.y, rx, ry, 0, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = 0.9; ctx.strokeStyle = c.neonColor; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.ellipse(screenX, c.y, rx, ry, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.globalAlpha = 1;
  }

  const isLegless = c.legId === 'ripped';
  const isSomersault = (c.somersaultTimer || 0) > 0;
  const crouchDrop = isLegless ? 28 : (c.crouching && zHeight === 0 ? 14 : 0);

  ctx.translate(screenX, c.y - zHeight + crouchDrop);
  if (c.downed || (c.knockdownTimer || 0) > 0) ctx.rotate(-Math.PI / 2);
  ctx.scale((c.facing || 1) * s, s);

  if (isSomersault) {
    ctx.translate(0, -42);
    ctx.rotate((18 - c.somersaultTimer) * 0.36 * (c.somersaultDir || 1));
    ctx.translate(0, 42);
  }

  const neon = freezeTimer > 0 && !c.isSquad ? '#80d8ff' : (c.neonColor || '#00e5ff');
  const accent = c.accentColor || '#ffd740';
  const isFlashing = c.hitFlash > 0 || ((c.invulnTimer || 0) > 0 && Math.floor(time / 70) % 2 === 0);
  const inAir = zHeight > 2;

  const moving = !c.downed && !(c.knockdownTimer > 0) && !c.board && (Math.abs(c.vx || 0) > 0.15 || Math.abs(c.vy || 0) > 0.15);
  // SKID: sliding on ice/oil with no grip - lean back, arms out, wobbling
  const skid = (c._skidT || 0) > 0 && !isLegless && !inAir && !c.carrying && !(c.attackTimer > 0) ? 1 : 0;
  const wob = Math.sin(time * 0.03 + (c.slot || 0));
  // stride follows real ground speed: slow steps when walking, long fast strides when running
  const gSpd = moving ? Math.hypot(c.vx || 0, c.vy || 0) : 0;
  const runAmt = Math.max(0, Math.min(1, (gSpd - 1.6) / 2.2));
  if (moving && !inAir) c._wp = ((c._wp || 0) + 0.07 + gSpd * 0.045) % (Math.PI * 200);
  const walkCycle = moving && !inAir && !c.crouching ? Math.sin(c._wp || 0) * (0.6 + 0.55 * runAmt) : 0;
  const idleBob = c._pose === 'lifted' ? -(c._lift || 0) * 26 + Math.sin(time * 0.09) * 1.5 : inAir || c.downed || c.crouching || isLegless ? 0 : (moving ? Math.abs(Math.cos(c._wp || 0)) * -(1.5 + 3.5 * runAmt) : Math.sin(time * 0.006) * 2.5);
  // ARM RIP poses (ripmoves.js): reach for the arm / lean away and PULL / held with the arm stretched out
  const pose = c._pose, tremble = Math.sin(time * 0.09) * 0.06;
  const bodyLean = pose === 'heave' ? -0.32 + tremble : pose === 'hug' ? -0.08 : pose === 'lifted' ? -0.12 + tremble : pose === 'pull' ? 0.55 + tremble : pose === 'held' ? 0.3 : pose === 'reach' ? 0.18 : skid ? -0.24 + wob * 0.05 : c.board && !inAir ? 0.16 : isLegless ? 1.15 : (c.stunned > 0 ? 0.42 : (c.crouching ? 0.28 : (c.attackTimer > 0 ? 0.25 : ((c.dashTimer || 0) > 0 ? 0.35 : (moving ? 0.03 + 0.17 * runAmt : 0)))));

  const armorGrad = ctx.createLinearGradient(-15, -80, 15, -20);
  if (isFlashing) { armorGrad.addColorStop(0, '#ffffff'); armorGrad.addColorStop(1, '#ffffff'); }
  else if (c.torsoId === 'bunker') { armorGrad.addColorStop(0, '#00e676'); armorGrad.addColorStop(1, '#0b3d1e'); }
  else if (c.torsoId === 'orb') { armorGrad.addColorStop(0, '#ff80ab'); armorGrad.addColorStop(1, '#4a1259'); }
  else if (c.torsoId === 'colossus') { armorGrad.addColorStop(0, '#ffd740'); armorGrad.addColorStop(0.5, '#2962ff'); armorGrad.addColorStop(1, '#0b0817'); }
  else { armorGrad.addColorStop(0, '#3a2e5c'); armorGrad.addColorStop(0.5, '#19132e'); armorGrad.addColorStop(1, '#0b0817'); }

  // raw metal palette for this robot (limbs read it too)
  const PALETTES = {
    synth: { light: '#c3ccd8', base: '#6f7a8a', dark: '#262b35' },
    colossus: { light: '#ffe58a', base: '#d6a21c', dark: '#5a4108' },
    bunker: { light: '#a5c97a', base: '#56783c', dark: '#1f2e16' },
    orb: { light: '#ffc1d6', base: '#d65f84', dark: '#5c1f37' }
  };
  const M = isFlashing ? { light: '#fff', base: '#fff', dark: '#fff', flat: '#ffffff' } : (PALETTES[c.torsoId] || PALETTES.synth);
  window.__metal = M;
  window.__sawOn = (c.sawT || 0) > 0;

  // ---- wear & repair state: detail where the mechanics matter ----
  const wear = window.Game.mode === 'battle' ? Math.min(1, (c.pct || 0) / 150) : (c.maxHp ? 1 - Math.max(0, c.hp) / c.maxHp : 0);
  if (!isPreview) {
    if (c._lastHp !== undefined && c.hp > c._lastHp + 4 && c._lastHp > 0) c.repairFx = 36;
    if (c._lastPct !== undefined && (c.pct || 0) < c._lastPct - 4 && window.Game.mode === 'battle' && (c.pct || 0) > 0) c.repairFx = 36;
    if (c._lastArm === 'ripped' && c.armId !== 'ripped') c.clampFx = { part: 'arm', t: 30 };
    if (c._lastLeg === 'ripped' && c.legId !== 'ripped') c.clampFx = { part: 'leg', t: 30 };
    c._lastHp = c.hp; c._lastPct = c.pct || 0; c._lastArm = c.armId; c._lastLeg = c.legId;
  }
  const clamp = c.clampFx && c.clampFx.t > 0 ? c.clampFx : null;
  window.__clampBolts = clamp && clamp.part === 'arm' ? Math.min(6, Math.floor((30 - clamp.t) / 4)) : 0;

  const crawlPull = isLegless && moving ? Math.sin(time * 0.022) * 0.9 : 0;
  const backShoulder = pose === 'heave' ? -1.8 + tremble : pose === 'hug' ? -1.35 : pose === 'lifted' ? -2.4 + tremble * 3 : pose === 'pull' ? 1.25 + tremble : pose === 'reach' ? -1.3 : pose === 'held' ? -0.3 : skid ? -2.1 + wob * 0.5 : c.board ? -1.2 : isLegless ? (-1.2 + crawlPull) : (c.carrying ? -2.7 : -walkCycle * 0.55);
  const backElbow = isLegless ? -0.4 : (c.carrying ? -1.4 : (inAir ? -0.9 : -0.35 - Math.max(0, walkCycle) * 0.4));
  drawLimb(-6, -64 + idleBob, backShoulder, backElbow, -0.15, 13, 12, 8.5, armorGrad, neon, false, null, time);

  if (!isLegless) {
    const isKicking = (c.kickTimer || 0) > 0;
    const isSweep = (c.sweepTimer || 0) > 0;
    const isBike = (c.bikeKickTimer || 0) > 0;
    const bikeSpin = time * 0.045;
    const airExtend = isKicking && inAir;
    const rev = c.legId === 'mechWalkers' ? -1 : 1;

    const leg1Hip = isBike ? Math.sin(bikeSpin) * 1.15 : (airExtend ? 0.85 : (c.crouching ? -1.15 * rev : (inAir ? -0.55 * rev : -walkCycle * 0.5 + (rev < 0 ? 0.35 : 0))));
    const leg1Knee = isBike ? Math.max(0.2, Math.cos(bikeSpin) * 1.3) : (airExtend ? 1.55 : (c.crouching ? 2.15 * rev : (inAir ? 0.95 * rev : (rev < 0 ? -0.75 - Math.max(0, -walkCycle * 0.5) : Math.max(0, walkCycle * 0.65)))));

    const leg2Hip = isBike ? Math.sin(bikeSpin + Math.PI) * 1.15 : (isSweep ? -1.35 : (airExtend ? -0.95 : (isKicking ? (-Math.PI / 2 - bodyLean) : (c.crouching ? -0.95 * rev : (inAir ? 0.25 * rev : walkCycle * 0.5 + (rev < 0 ? 0.35 : 0))))));
    const leg2Knee = isBike ? Math.max(0.2, Math.cos(bikeSpin + Math.PI) * 1.3) : ((isSweep || isKicking) ? 0 : (c.crouching ? 1.85 * rev : (inAir ? 0.75 * rev : (rev < 0 ? -0.75 - Math.max(0, walkCycle * 0.5) : Math.max(0, -walkCycle * 0.65)))));

    const legAccent = c.legId === 'heavyTreads' ? '#ffd740' : (c.legId === 'slime' ? '#00e676' : neon);
    window.__legFlame = !!(c.jetOn && c.legId === 'jetBoots');
    drawLimb(-4, -34, leg1Hip, leg1Knee, (airExtend || isBike) ? 0 : -leg1Knee * 0.4, 16, 16, 10.5, armorGrad, legAccent, true, null, time, c.legId);
    drawLimb(5, -34, leg2Hip, leg2Knee, (isSweep || isKicking || isBike) ? 0 : -leg2Knee * 0.4, 16, 16, 10.5, armorGrad, legAccent, true, null, time, c.legId);
  } else {
    ctx.save(); ctx.translate(-4, -33); tornSocket(4.5, time, -1); ctx.restore();
    ctx.save(); ctx.translate(5, -33); tornSocket(4.5, time + 400, 1); ctx.restore();
  }

  ctx.save();
  ctx.translate(0, -34 + idleBob);
  ctx.rotate(bodyLean);

  // ===== RAW ROBOT BODY =====
  const glow = isFlashing ? '#ffffff' : neon;
  const eyeCol = isFlashing ? '#ffffff' : (c.stunned > 0 ? '#ffd740' : neon);
  const seam = (x1, y1, x2, y2) => { ctx.strokeStyle = 'rgba(0,0,0,0.4)'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke(); };
  const core = (x, y, r) => {
    ctx.fillStyle = '#14171d'; ctx.beginPath(); ctx.arc(x, y, r + 2, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.7)'; ctx.beginPath(); ctx.arc(x - r * 0.3, y - r * 0.3, r * 0.35, 0, Math.PI * 2); ctx.fill();
  };

  if (c.torsoId === 'orb') {
    // glossy painted round chassis
    const g = ctx.createRadialGradient(-6, -26, 3, 0, -18, 22);
    g.addColorStop(0, M.light); g.addColorStop(0.5, M.base); g.addColorStop(1, M.dark);
    ctx.fillStyle = M.flat || g; ctx.beginPath(); ctx.arc(0, -18, 20, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = OUTLINE; ctx.lineWidth = 1.3; ctx.stroke();
    ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.fillRect(-20, -15, 40, 4);
    ctx.fillStyle = 'rgba(255,255,255,0.45)'; ctx.beginPath(); ctx.ellipse(-8, -29, 6, 3, -0.5, 0, Math.PI * 2); ctx.fill();
    [-14, 14].forEach(rx => rivet(rx, -13, M));
    // neon star emblem
    ctx.fillStyle = glow; ctx.beginPath();
    for (let k = 0; k < 10; k++) { const a2 = -Math.PI / 2 + k * Math.PI / 5, r = k % 2 ? 2.5 : 6; ctx[k ? 'lineTo' : 'moveTo'](4 + Math.cos(a2) * r, -24 + Math.sin(a2) * r); }
    ctx.closePath(); ctx.fill();
  } else if (c.torsoId === 'bunker') {
    // olive military armor block with a vent grille
    metalPoly([[-18, 0], [-18, -32], [-14, -36], [14, -36], [18, -32], [18, 0]], M);
    ctx.fillStyle = '#14171d'; ctx.fillRect(-11, -30, 22, 12);
    for (let k = 0; k < 4; k++) { ctx.fillStyle = M.flat || '#3a4f28'; ctx.fillRect(-10, -29 + k * 3, 20, 1.5); }
    seam(-18, -14, 18, -14);
    [[-15, -33], [15, -33], [-15, -3], [15, -3]].forEach(([rx, ry]) => rivet(rx, ry, M));
    ctx.fillStyle = glow; ctx.fillRect(-6, -9, 12, 3); // neon status bar
  } else if (c.torsoId === 'colossus') {
    // heavy industrial chassis with exhaust stacks
    [[-17, 1], [17, -1]].forEach(([ex]) => { metalPoly([[ex - 3, -38], [ex + 3, -38], [ex + 3, -50], [ex - 3, -50]], { light: '#90a4ae', base: '#546e7a', dark: '#263238', flat: M.flat }); ctx.fillStyle = '#14171d'; ctx.fillRect(ex - 3, -51, 6, 2); });
    metalPoly([[-22, 0], [-28, -32], [-19, -40], [19, -40], [28, -32], [22, 0]], M);
    // hazard stripe belly band
    ctx.save(); ctx.beginPath(); ctx.rect(-22, -9, 44, 7); ctx.clip();
    ctx.fillStyle = '#1c1f24'; ctx.fillRect(-22, -9, 44, 7);
    ctx.fillStyle = M.flat || '#ffd740'; for (let k = -24; k < 24; k += 8) { ctx.beginPath(); ctx.moveTo(k, -2); ctx.lineTo(k + 4, -9); ctx.lineTo(k + 8, -9); ctx.lineTo(k + 4, -2); ctx.fill(); }
    ctx.restore();
    seam(-12, -40, -2, -22); seam(12, -40, 2, -22);
    // riveted steel pauldrons
    [[-1, -24], [1, 24]].forEach(([d, x0]) => {
      metalPoly([[x0 - 9 * d, -43], [x0 + 9 * d, -41], [x0 + 11 * d, -28], [x0 - 6 * d, -25]], { light: '#cfd8dc', base: '#78909c', dark: '#37474f', flat: M.flat });
      rivet(x0, -38, M); rivet(x0 + 4 * d, -32, M);
    });
    core(0, -27, 4);
  } else {
    // synth: gunmetal chest with angled plates
    metalPoly([[-15, 0], [-20, -29], [-13, -37], [13, -37], [20, -29], [15, 0]], M);
    seam(-9, -37, 0, -26); seam(9, -37, 0, -26);
    ctx.fillStyle = '#1b1f26'; ctx.fillRect(-11, -10, 22, 9);
    for (let k = 0; k < 3; k++) { ctx.fillStyle = M.flat || '#4a5361'; ctx.fillRect(-10, -9 + k * 3, 20, 1.6); }
    [[-15, -30], [15, -30]].forEach(([rx, ry]) => rivet(rx, ry, M));
    core(1, -20, 3.5);
    // energy conduit from the core
    ctx.fillStyle = glow; ctx.globalAlpha = 0.8; ctx.fillRect(4.5, -20.5, 9, 1.2); ctx.globalAlpha = 1;
  }

  // neck: steel pistons
  ctx.fillStyle = '#1b1f26'; ctx.fillRect(-4, -41, 8, 6);
  ctx.fillStyle = M.flat || '#9aa4b0'; ctx.fillRect(-3, -41, 1.5, 6); ctx.fillRect(1.5, -41, 1.5, 6);

  const HEADM = c.torsoId === 'synth' || !PALETTES[c.torsoId] ? M : (isFlashing ? M : { light: '#c3ccd8', base: '#6f7a8a', dark: '#262b35' });
  if (c.headId === 'cortex' && window.Game.Cortex) {
    window.Game.Cortex.drawBrainHead(c, time);
  } else if (c.headId === 'cube') {
    // steel cube head with a crystal visor
    metalPoly([[-11, -38], [-11, -58], [11, -58], [11, -38]], HEADM);
    seam(-11, -48, -4, -48);
    ctx.beginPath(); ctx.moveTo(1, -53); ctx.lineTo(12, -53); ctx.lineTo(12, -45); ctx.lineTo(4, -45); ctx.closePath();
    ctx.fillStyle = isFlashing ? '#fff' : '#4fc3f7'; ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.7)'; ctx.fillRect(5, -52, 2, 6);
    ctx.fillStyle = isFlashing ? '#fff' : '#80d8ff'; ctx.beginPath(); ctx.moveTo(-2, -58); ctx.lineTo(1, -64); ctx.lineTo(4, -58); ctx.closePath(); ctx.fill();
    [[-8, -55], [-8, -41]].forEach(([rx, ry]) => rivet(rx, ry, HEADM));
  } else {
    // rounded steel head
    const hg = ctx.createLinearGradient(-11, 0, 11, 0);
    hg.addColorStop(0, HEADM.dark); hg.addColorStop(0.55, HEADM.base); hg.addColorStop(1, HEADM.light);
    ctx.beginPath(); ctx.moveTo(-10, -38); ctx.lineTo(-11, -50); ctx.quadraticCurveTo(-10, -58, 0, -58); ctx.quadraticCurveTo(11, -58, 12, -50); ctx.lineTo(11, -38); ctx.closePath();
    ctx.fillStyle = HEADM.flat || hg; ctx.fill(); ctx.strokeStyle = OUTLINE; ctx.lineWidth = 1.3; ctx.stroke();
    seam(-10, -42, 8, -42);
    rivet(-7, -45, HEADM);

    if (c.headId === 'hound') {
      // metal hound ears + snout
      [[-9, -55, -12, -70, -2, -57], [1, -57, 3, -71, 10, -55]].forEach(([x1, y1, x2, y2, x3, y3]) => {
        ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.lineTo(x3, y3); ctx.closePath();
        ctx.fillStyle = HEADM.flat || HEADM.base; ctx.fill(); ctx.strokeStyle = OUTLINE; ctx.lineWidth = 1.2; ctx.stroke();
        ctx.beginPath(); ctx.moveTo(x1 + (x3 - x1) * 0.3, y1 - 1); ctx.lineTo(x2 + (x3 - x2) * 0.25, y2 + 4); ctx.lineTo(x3 - (x3 - x1) * 0.25, y3 - 1); ctx.closePath();
        ctx.fillStyle = isFlashing ? '#fff' : '#3e2723'; ctx.fill();
      });
      metalPoly([[9, -48], [16, -47], [16, -41], [9, -40]], HEADM);
      ctx.fillStyle = '#14171d'; ctx.beginPath(); ctx.arc(15.5, -46, 1.6, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = eyeCol; ctx.beginPath(); ctx.arc(6, -50, 2.4, 0, Math.PI * 2); ctx.fill();
    } else if (c.headId === 'beanie') {
      // pom-pom beanie: knit dome + brim band + pompom
      ctx.fillStyle = isFlashing ? '#fff' : '#ff4081'; ctx.beginPath(); ctx.arc(0, -55, 11.5, Math.PI, 0); ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.25)'; ctx.lineWidth = 1;
      for (let k = -8; k <= 8; k += 4) { ctx.beginPath(); ctx.moveTo(k, -56); ctx.lineTo(k * 0.7, -64); ctx.stroke(); }
      ctx.fillStyle = isFlashing ? '#fff' : '#ffd740'; ctx.fillRect(-12.5, -57, 25, 4);
      ctx.beginPath(); ctx.arc(0, -68, 4.5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = eyeCol; ctx.beginPath(); ctx.arc(3, -48, 2.2, 0, Math.PI * 2); ctx.arc(9, -48, 2.2, 0, Math.PI * 2); ctx.fill();
    } else {
      // cyber visor: wraparound neon visor band + antenna
      ctx.fillStyle = '#14171d'; ctx.fillRect(-4, -53, 17, 7);
      ctx.fillStyle = eyeCol; ctx.fillRect(-2, -51.5, 14, 3.5);
      ctx.fillStyle = 'rgba(255,255,255,0.6)'; ctx.fillRect(1, -51.5, 4, 1.2);
      ctx.strokeStyle = HEADM.flat || '#9aa4b0'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(-6, -57); ctx.lineTo(-9, -67); ctx.stroke();
      ctx.fillStyle = Math.floor(time / 400) % 2 ? glow : '#ff1744'; ctx.beginPath(); ctx.arc(-9, -68, 2, 0, Math.PI * 2); ctx.fill();
    }
  }

  // ---- battle damage you can read ----
  if (!isFlashing && wear > 0.25) {
    const seed = (c.label || 'x').length * 7 + (c.slot || 0) * 3;
    ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(-10 + seed % 5, -30); ctx.lineTo(-4 + seed % 5, -24); ctx.moveTo(6, -14); ctx.lineTo(11, -18); ctx.stroke();   // scratches
    if (wear > 0.45) { ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.beginPath(); ctx.ellipse(-7, -14, 4, 2.5, 0.4, 0, Math.PI * 2); ctx.ellipse(9, -30, 3, 2, -0.3, 0, Math.PI * 2); ctx.fill(); }  // dents
    if (wear > 0.62) {
      // armor panel blown off: exposed wiring
      ctx.fillStyle = '#0b0d11'; ctx.fillRect(-12, -27, 9, 9);
      [['#ff1744', -11], ['#ffd740', -8], ['#2979ff', -5]].forEach(([col, wx]) => { ctx.strokeStyle = col; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(wx, -26); ctx.quadraticCurveTo(wx + 2, -22, wx, -19); ctx.stroke(); });
      if (!isPreview && Math.random() < 0.05) addSparks(c.x - (c.facing || 1) * 6, c.y - (c.z || 0) - 56, '#fff59d', 2);
    }
    if (wear > 0.8 && !isPreview) {
      // smoking chassis
      for (let k = 0; k < 3; k++) {
        const ph = ((time * 0.0012 + k / 3) % 1);
        ctx.fillStyle = `rgba(90,90,100,${0.45 * (1 - ph)})`;
        ctx.beginPath(); ctx.arc(-6 + k * 4 - ph * 6, -40 - ph * 30, 3 + ph * 7, 0, Math.PI * 2); ctx.fill();
      }
    }
  }

  if (c.armId !== 'ripped') {
    const isAtk = c.attackTimer > 0;
    let shoulder = skid ? -1.6 - wob * 0.5 : c.board ? -0.9 : isLegless ? (-1.4 - crawlPull) : (walkCycle * 0.5 + 0.15);
    let elbow = isLegless ? -0.35 : -0.45;
    let wrist = Math.sin(time * 0.008) * 0.18;
    if (pose === 'heave') { shoulder = -1.9 + tremble; elbow = -0.45; wrist = 0; }
    else if (pose === 'hug') { shoulder = -1.45; elbow = -0.75; wrist = 0; }
    else if (pose === 'lifted') { shoulder = -2.5 - tremble * 3; elbow = -0.2; wrist = 0; }
    else if (pose === 'pull') { shoulder = 1.05 + tremble; elbow = 0.25; wrist = 0; }
    else if (pose === 'reach') { shoulder = -1.65; elbow = -0.1; wrist = 0; }
    else if (pose === 'held') { shoulder = -1.55 + tremble; elbow = 0; wrist = 0; }
    else if (c.carrying || c.carryingItem) { shoulder = -2.85; elbow = -0.35; wrist = 0; }
    else if (isAtk) { shoulder = -Math.PI / 2 - bodyLean; elbow = 0; wrist = 0; }
    drawLimb(4, -30, shoulder, elbow, wrist, 14, 13, 9.5, armorGrad, accent, false, c.armId, time);
  } else {
    ctx.save(); ctx.translate(4, -30); tornSocket(5, time, 1); ctx.restore();
  }

  // ---- repair scan (healing) ----
  if (c.repairFx > 0 && !isPreview) {
    const k = 1 - c.repairFx / 36;
    const yy = -80 + k * 80;
    ctx.fillStyle = 'rgba(0,230,118,0.35)'; ctx.fillRect(-24, yy - 3, 48, 6);
    ctx.fillStyle = 'rgba(185,246,202,0.9)'; ctx.fillRect(-24, yy, 48, 1.5);
    if (c.repairFx % 6 === 0) addSparks(c.x + (Math.random() - 0.5) * 30, c.y - (c.z || 0) + yy * 0.9 - 30, '#00e676', 2);
    c.repairFx--;
  }
  // ---- clamp-on flash when a limb gets bolted back on ----
  if (clamp && !isPreview) {
    const pos = clamp.part === 'arm' ? [4, -30] : [0, -33];
    ctx.strokeStyle = `rgba(255,245,157,${clamp.t / 30})`; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(pos[0], pos[1], 6 + (30 - clamp.t) * 0.4, 0, Math.PI * 2); ctx.stroke();
    if (clamp.t % 5 === 0) { addSparks(c.x + (c.facing || 1) * pos[0], c.y - (c.z || 0) + pos[1] - 34, '#fff59d', 3); window.Game.Sound.melee && clamp.t > 5 && window.Game.Sound.melee(); }
    clamp.t--;
  }

  // pneumatic exhaust puffs when a punch fires
  if (c.attackTimer > 6 && !isFlashing) {
    const k = (11 - c.attackTimer) / 5;
    ctx.fillStyle = `rgba(230,235,240,${0.5 * (1 - k)})`;
    [[-6, -34], [-10, -30], [-4, -27]].forEach(([px, py], i) => { ctx.beginPath(); ctx.arc(px - k * 6 - i * 2, py - k * 4, 2 + k * 4 + i, 0, Math.PI * 2); ctx.fill(); });
  }
  ctx.restore();
  if ((c.kickTimer || 0) > 9 && !isFlashing) {
    const k = (14 - c.kickTimer) / 5;
    ctx.fillStyle = `rgba(230,235,240,${0.45 * (1 - k)})`;
    [[-10, -32], [-14, -28]].forEach(([px, py], i) => { ctx.beginPath(); ctx.arc(px - k * 8, py + k * 2, 2.5 + k * 4 + i, 0, Math.PI * 2); ctx.fill(); });
  }
  ctx.restore();

  if (c.warpTimer > 0) {
    ctx.strokeStyle = '#ffd740'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(screenX, c.y - zHeight - 42, 34 * s, 0, Math.PI * 2); ctx.stroke();
  }

  if (!isPreview && (c.hp > 0 || c.downed)) {
    ctx.font = 'bold 11px monospace'; ctx.textAlign = 'center';
    if (c.downed) {
      ctx.fillStyle = '#ffd740';
      ctx.fillText(`REBOOTING (${Math.ceil(c.reviveTimer / 60)}s) - PRESS B!`, screenX, c.y - 36);
    } else if (c.isSquad) {
      ctx.fillStyle = neon;
      ctx.fillText(`${c.label}${c.isCpu ? (c.autoCpu ? ' [CPU · A TO JOIN]' : ' [CPU]') : ''}`, screenX, c.y - zHeight - 108 + crouchDrop);
    } else if (!c.isBoss) {
      const bw = 42;
      ctx.fillStyle = 'rgba(0,0,0,0.7)'; ctx.fillRect(screenX - bw / 2, c.y - zHeight - 108 + crouchDrop, bw, 5);
      ctx.fillStyle = c.stunned > 0 ? '#ffd740' : '#ff4081';
      ctx.fillRect(screenX - bw / 2, c.y - zHeight - 108 + crouchDrop, bw * Math.max(0, c.hp / c.maxHp), 5);
    }
  }
}

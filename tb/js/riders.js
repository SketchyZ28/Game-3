// =========================================================
// RIDERS.JS - who rides (the Spare Parts Smash robots, as
// placeholders until the kids' characters arrive) and what they
// ride (bikes with different stats), plus how both are drawn.
// To add a rider or bike: add an entry to RIDERS / BIKES.
// =========================================================

const RIDERS = [
  { id: 'hound', name: 'HOUND', head: 'hound', color: '#00e5ff', accent: '#ffd740', line: 'Loyal, fast and always sniffing out the shortcut.' },
  { id: 'beanie', name: 'BEANIE', head: 'beanie', color: '#ff4081', accent: '#00e5ff', line: 'Pom-pom hat, zero fear. Loves big air.' },
  { id: 'cube', name: 'CUBE', head: 'cube', color: '#00e676', accent: '#ffd740', line: 'Crystal brain. Calm, careful, rarely crashes.' },
  { id: 'visor', name: 'VISOR', head: 'visor', color: '#ffd740', accent: '#ff4081', line: 'Cool shades, cooler wheelies.' },
  { id: 'amelia', name: 'AMELIA', head: 'amelia', color: '#c5e063', accent: '#d9b48a', line: 'Brown tabby with a crooked white blaze. Fearless.' },
  { id: 'tommy', name: 'TOMMY', head: 'tommy', color: '#f2d770', accent: '#cfd8dc', line: 'Big gold eyes. Sees every landing coming.' },
  { id: 'buddy', name: 'BUDDY DUDE', head: 'bunny', color: '#64b5f6', accent: '#1e56c8', line: 'Designed by the kids. Ears back, full send.' },
  { id: 'maniac', name: 'MASKED MANIAC', head: 'maniac', color: '#2ee0d0', accent: '#f2c12e', cape: true, line: 'Flaming blue hair, a cape that never stops flying.' }
];

// stats are 1-5 stars. 3 = normal.
const BIKES = [
  { id: 'scrapper', name: 'SCRAPPER 125', plastic: '#ff6d00', style: 'std', wb: 94, wr: 19, line: 'The all-rounder. A great first bike.', power: 3, speed: 3, grip: 3, handling: 3, suspension: 3 },
  { id: 'rocket', name: 'ROCKET 450', plastic: '#e53935', style: 'rocket', wb: 98, wr: 19, line: 'Huge speed and power. Hard to keep the front down!', power: 5, speed: 5, grip: 2, handling: 2, suspension: 2 },
  { id: 'goat', name: 'MOUNTAIN GOAT', plastic: '#7cb342', style: 'goat', wb: 92, wr: 20, line: 'Fat tyres and grip for days. Climbs anything, slow on the flat.', power: 4, speed: 2, grip: 5, handling: 3, suspension: 4 },
  { id: 'trailking', name: 'TRAIL KING 250', plastic: '#fdd835', style: 'std', wb: 96, wr: 19, line: 'Long-travel suspension soaks up big landings. Smooth and steady.', power: 3, speed: 3, grip: 4, handling: 4, suspension: 5 },
  { id: 'zip', name: 'ZIP MX', plastic: '#29b6f6', style: 'electric', wb: 72, wr: 16, line: 'Little electric mini-bike. Quiet, light and super flippy.', power: 2, speed: 2, grip: 3, handling: 5, suspension: 3 }
];
const STAT_NAMES = [['power', 'POWER'], ['speed', 'TOP SPEED'], ['grip', 'GRIP'], ['handling', 'AIR SPIN'], ['suspension', 'LANDINGS']];

// a "view" of a bike for drawing: works for the live rider and for ghosts
function simView(sim) {
  const [R, F] = sim.p, f = sim.frame(), up = wheelieUp(sim);
  const hold = up > (HAND_EASY ? 0.5 : 1.24) && sim.speed > 1 && !sim.crashed;
  // ~0.4 s held and the hand starts to come off; a quick dip (a bump, a correction) only slows it down, it doesn't start over
  sim.handT = hold ? Math.min(45, (sim.handT || 0) + 1) : Math.max(0, (sim.handT || 0) - (up > 0.2 ? 0.7 : 3));
  return { R: { x: R.x, y: R.y }, F: { x: F.x, y: F.y }, O: { x: f.ox, y: f.oy }, a: sim.angle(), spin: [sim.spin[0], sim.spin[1]], body: sim.body, speed: sim.speed,
    air: !sim.contact[0] && !sim.contact[1], airF: sim.airF, gas: sim.gas && !sim.crashed ? 1 : 0, crashed: !!sim.crashed, comp: sim.comp, jet: sim.jet > 0, jetOn: sim.jetOn,
    brake: sim.brakeIn || 0, up, hand: clamp(((sim.handT || 0) - 25) / 12, 0, 1) };
}
// on the 12 o'clock levels (Wheelie Park, Charm City) the hand comes off the bars sooner: a wheelie past ~30 degrees
// held for about 0.4 s. Elsewhere only way up high (~71 degrees).
let HAND_EASY = false;
// how high the front is up in a wheelie (radians above the ground's slope), 0 when not wheelieing
function wheelieUp(sim) {
  if (!sim.contact[0] || sim.contact[1]) return 0;
  const m = sim.mid(), a = sim.groundY(m.x - 30), b = sim.groundY(m.x + 30), sl = isFinite(a) && isFinite(b) ? Math.atan2(b - a, 60) : 0;
  return Math.max(0, sl - sim.angle());
}

function drawWheel(x, y, r, spin, fat) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(spin);
  ctx.fillStyle = '#121316';
  const knob = fat ? 3.4 : 2.4;
  ctx.beginPath(); for (let k = 0; k < 28; k++) { const a = k / 28 * Math.PI * 2, r2 = r + (k % 2 ? 0 : knob); ctx.lineTo(Math.cos(a) * r2, Math.sin(a) * r2); } ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#2b2e35'; ctx.beginPath(); ctx.arc(0, 0, r - 3, 0, 7); ctx.fill();
  ctx.fillStyle = '#0d0e11'; ctx.beginPath(); ctx.arc(0, 0, r - (fat ? 8 : 6), 0, 7); ctx.fill();
  ctx.strokeStyle = '#90a4ae'; ctx.lineWidth = 1.2;
  for (let k = 0; k < 12; k++) { const a = k / 12 * Math.PI * 2; ctx.beginPath(); ctx.moveTo(Math.cos(a) * 3, Math.sin(a) * 3); ctx.lineTo(Math.cos(a + 0.3) * (r - 6), Math.sin(a + 0.3) * (r - 6)); ctx.stroke(); }
  ctx.strokeStyle = '#b0bec5'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, 0, r - (fat ? 8 : 6), 0, 7); ctx.stroke();
  servo(0, 0, 4, '#ff9100');
  ctx.restore();
}

// heads: the four from Spare Parts Smash. (x forward, y down, centred on the head)
// ---- the family's riders: Amelia and Tommy (the cats) and Buddy Dude (the kids' bunny) ----
// Front-facing cartoon heads, nudged forward. Ears sweep back with speed and in the air, eyes go wide when it's scary,
// whiskers sway, Buddy's ears bounce.
function drawCritterHead(kind, v, t, scared, hype) {
  const sp = Math.min(1, (v.speed || 0) / 8), back = Math.min(0.9, sp * 0.5 + (v.air ? 0.35 : 0));
  ctx.save(); ctx.translate(2, -1); ctx.scale(1.15, 1.15); ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  if (kind === 'bunny') {
    const BL = '#1e56c8', FACE = '#93c5f3', bob = Math.sin(t * 0.35) * 0.06 * sp + (v.air ? 0 : Math.sin(t * 0.9) * 0.02);
    ctx.lineWidth = 1.6; ctx.strokeStyle = BL; ctx.fillStyle = FACE;
    [[-5.5, -1], [4.5, 1]].forEach(([ex, side], k) => {   // tall rounded ears, swept back by the wind
      ctx.save(); ctx.translate(ex, -7); ctx.rotate(-back * 0.9 - bob * (k ? 1.4 : 1));
      ctx.beginPath(); ctx.moveTo(-3.4, 2); ctx.lineTo(-3.4, -12); ctx.quadraticCurveTo(-3.4, -17, 0, -17); ctx.quadraticCurveTo(3.4, -17, 3.4, -12); ctx.lineTo(3.4, 2); ctx.fill(); ctx.stroke();
      if (k) { ctx.strokeStyle = '#4f8de0'; ctx.lineWidth = 0.9; ctx.beginPath(); ctx.arc(0.6, -11, 1.8, 2.4, 3.6); ctx.stroke(); ctx.beginPath(); ctx.arc(-0.8, -11, 1.8, -0.6, 0.6); ctx.stroke(); ctx.beginPath(); ctx.moveTo(-1.4, -8.6); ctx.quadraticCurveTo(0, -9.4, 1.2, -8.4); ctx.stroke(); }   // the cross mark
      ctx.restore();
    });
    ctx.strokeStyle = BL; ctx.lineWidth = 1.6; ctx.fillStyle = FACE;
    ctx.beginPath(); ctx.moveTo(-10, 2); ctx.quadraticCurveTo(-12, -6, -5, -8.5); ctx.lineTo(5, -8.5); ctx.quadraticCurveTo(12.5, -6, 11.5, 2); ctx.quadraticCurveTo(10, 9, 0.5, 9.5); ctx.quadraticCurveTo(-9, 9, -10, 2); ctx.fill(); ctx.stroke();
    const big = scared ? 1.25 : 1;
    // every few seconds he side-eyes to the left (like in the kids' drawing), holds it, and looks back
    // glide over (~half a second), hold, glide back: the mirror image of where he normally looks
    const cyc = t % 360, gl = scared ? 0 : Math.min(1, Math.max(0, Math.min((cyc - 190) / 28, (318 - cyc) / 28)));
    const look = 1.9 - 3.8 * gl * gl * (3 - 2 * gl);
    [[-4.6, 0], [4.8, 0]].forEach(([ex, ey]) => {   // white eyes, pupils with the deep blue ring, glancing forward
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.ellipse(ex, ey, 3.6 * big, 2.7 * big, 0, 0, 7); ctx.fill(); ctx.strokeStyle = BL; ctx.lineWidth = 1.1; ctx.stroke();
      ctx.save(); ctx.beginPath(); ctx.ellipse(ex, ey, 3.6 * big, 2.7 * big, 0, 0, 7); ctx.clip();   // the pupil tucks right into the corner of the eye
      ctx.fillStyle = '#1a1a22'; ctx.beginPath(); ctx.arc(ex + look, ey, 2.1 * big, 0, 7); ctx.fill(); ctx.strokeStyle = BL; ctx.lineWidth = 0.9; ctx.stroke();
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(ex + look - 0.5, ey - 0.8, 0.55, 0, 7); ctx.fill();
      ctx.restore(); ctx.strokeStyle = BL; ctx.lineWidth = 1.1; ctx.beginPath(); ctx.ellipse(ex, ey, 3.6 * big, 2.7 * big, 0, 0, 7); ctx.stroke();
    });
    ctx.strokeStyle = '#1a1a22'; ctx.lineWidth = 0.8; ctx.beginPath(); ctx.moveTo(-5.6, -4.4); ctx.lineTo(-4.6, -4.2); ctx.moveTo(3.8, -4.8); ctx.lineTo(4.8, -5.3); ctx.stroke();   // little brows
    ctx.strokeStyle = BL; ctx.lineWidth = 0.9; ctx.beginPath(); ctx.moveTo(-1.6, 4.6); ctx.lineTo(-0.6, 4.2); ctx.moveTo(0.6, 6.6); ctx.quadraticCurveTo(2.4, 5.8, 3.4, 3.8); ctx.stroke();   // the smirk
    ctx.restore(); return;
  }
  const cat = kind === 'amelia'
    ? { fur: '#6e5c47', dark: '#3a2e22', line: '#1c1712', inner: '#c98a8a', eye: '#c3dc62', nose: '#9c6262', muzzle: '#b89a78' }
    : { fur: '#8f969d', dark: '#4f565d', line: '#1d2024', inner: '#d39a9e', eye: '#efd977', nose: '#d58a8e', muzzle: '#d9dcdf' };
  ctx.lineWidth = 1.5; ctx.strokeStyle = cat.line;
  [-1, 1].forEach(s => {   // pointed ears, swept back with speed
    ctx.save(); ctx.translate(s * 6.5, -6.5); ctx.rotate(s * 0.15 - back * 0.7);
    ctx.fillStyle = cat.fur; ctx.beginPath(); ctx.moveTo(-4, 2); ctx.lineTo(s * 1.2, -8.5); ctx.lineTo(4, 2); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = cat.inner; ctx.beginPath(); ctx.moveTo(-2.3, 1); ctx.lineTo(s * 1, -5.6); ctx.lineTo(2.3, 1); ctx.closePath(); ctx.fill();
    ctx.restore();
  });
  ctx.fillStyle = cat.fur; ctx.beginPath();   // the face
  ctx.moveTo(-10, -3); ctx.quadraticCurveTo(-10, -9, -3, -9); ctx.lineTo(3, -9); ctx.quadraticCurveTo(10, -9, 10, -3); ctx.lineTo(11, 3); ctx.quadraticCurveTo(8, 10, 0, 10); ctx.quadraticCurveTo(-8, 10, -11, 3); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.strokeStyle = cat.dark; ctx.lineWidth = 1.1; for (const sx of [-2.6, 0, 2.6]) { ctx.beginPath(); ctx.moveTo(sx, -8.6); ctx.lineTo(sx * 0.8, -5.6); ctx.stroke(); }   // tabby stripes
  if (kind === 'amelia') {   // her tan nose stripe and the crooked white blaze
    ctx.fillStyle = cat.muzzle; ctx.beginPath(); ctx.moveTo(-1.4, -6); ctx.lineTo(1.4, -6); ctx.lineTo(1.8, 3); ctx.lineTo(-1.8, 3); ctx.fill();
    ctx.fillStyle = '#f2efe8'; ctx.beginPath(); ctx.moveTo(1, 4); ctx.quadraticCurveTo(7, 1, 8, 4); ctx.quadraticCurveTo(5, 7, 3, 9.6); ctx.quadraticCurveTo(0, 7, 1, 4); ctx.fill();
  } else { ctx.fillStyle = cat.muzzle; ctx.beginPath(); ctx.ellipse(-2, 5, 3.6, 2.6, 0, 0, 7); ctx.ellipse(2, 5, 3.6, 2.6, 0, 0, 7); ctx.fill(); }
  const big = kind === 'tommy' ? 1.25 : 1, wide = scared ? 1.25 : 1;
  [-4.6, 4.6].forEach(ex => {
    ctx.fillStyle = cat.eye; ctx.strokeStyle = cat.line; ctx.lineWidth = 1;
    ctx.beginPath(); kind === 'tommy' ? ctx.arc(ex, -1, 3.2 * wide, 0, 7) : ctx.ellipse(ex, -1, 3.4 * wide, 2.4 * wide, 0, 0, 7); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#121214'; ctx.beginPath();
    if (kind === 'tommy') ctx.arc(ex + 0.4, -1, 2.2 * wide * (hype ? 0.8 : 1), 0, 7); else ctx.ellipse(ex + 0.3, -1, (scared ? 1.6 : 1) * 0.95, 2.2 * wide, 0, 0, 7);
    ctx.fill(); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(ex + 1.1, -2.1, 0.75 * big, 0, 7); ctx.fill();
  });
  ctx.fillStyle = cat.nose; ctx.beginPath(); ctx.moveTo(-1.6, 2.6); ctx.lineTo(1.6, 2.6); ctx.lineTo(0, 4.4); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = cat.line; ctx.lineWidth = 0.8; ctx.beginPath(); ctx.moveTo(0, 4.4); ctx.quadraticCurveTo(-1.2, 6, -2.4, 5.2); ctx.moveTo(0, 4.4); ctx.quadraticCurveTo(1.2, 6, 2.4, 5.2); ctx.stroke();
  const sw = Math.sin(t * 0.25) * sp * 1.4 - sp * 1.2;   // whiskers sway and stream back
  ctx.strokeStyle = 'rgba(255,255,255,0.95)'; ctx.lineWidth = 0.6;
  for (const s of [-1, 1]) for (const k of [-1, 0, 1]) { ctx.beginPath(); ctx.moveTo(s * 3.5, 4.6 + k * 0.6); ctx.quadraticCurveTo(s * 8, 4 + k * 1.2 + sw * 0.4, s * 13, 3.4 + k * 2 + sw); ctx.stroke(); }
  ctx.restore();
}

// ---- MASKED MANIAC: dark helmet, teal visor, gold crown band, living blue flame hair ----
function drawManiacHead(v, t, scared, hype) {
  const sp = Math.min(1, (v.speed || 0) / 8), back = sp * 0.9 + (v.air ? 0.3 : 0);
  ctx.save(); ctx.translate(1, -1); ctx.scale(1.1, 1.1); ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  // aura
  const au = ctx.createRadialGradient(0, -6, 4, 0, -6, 26); au.addColorStop(0, 'rgba(90,170,255,0.35)'); au.addColorStop(1, 'rgba(90,170,255,0)');
  ctx.fillStyle = au; ctx.beginPath(); ctx.arc(0, -6, 26 + Math.sin(t * 0.2) * 2, 0, 7); ctx.fill();
  // flame hair: tapered tendrils rising off the top, licking and streaming back with speed
  for (let i = 0; i < 7; i++) {
    const bx = -8 + i * 2.7, by = -8 + Math.abs(i - 3) * 0.6, len = 16 + (i % 3) * 5 + (i === 4 ? 6 : 0);
    const g = ctx.createLinearGradient(bx, by, bx - back * len * 0.8, by - len); g.addColorStop(0, '#1c4fc0'); g.addColorStop(0.6, '#2f7fe0'); g.addColorStop(1, '#8fd0ff');
    ctx.strokeStyle = g; let px = bx, py = by;
    for (let k = 1; k <= 6; k++) {
      const u = k / 6, wig = Math.sin(t * 0.18 + i * 1.3 + u * 4) * (2 + u * 3);
      const nx = bx - back * len * 0.8 * u + wig * (1 - back * 0.4), ny = by - len * u * (1 - back * 0.35) + back * u * 3;
      ctx.lineWidth = 4.2 * (1 - u) + 0.8; ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(nx, ny); ctx.stroke(); px = nx; py = ny;
    }
  }
  // helmet
  const hg = ctx.createRadialGradient(-2, -4, 2, 0, 0, 12); hg.addColorStop(0, '#454a5c'); hg.addColorStop(1, '#22242e');
  ctx.fillStyle = hg; ctx.strokeStyle = '#111'; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.moveTo(-9, -6); ctx.quadraticCurveTo(-10, -11, 0, -11); ctx.quadraticCurveTo(10, -11, 9.5, -5); ctx.lineTo(9.5, 4); ctx.lineTo(6, 9); ctx.lineTo(-6, 9); ctx.lineTo(-9.5, 4); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#111'; for (const [dx, dy, rd] of [[-2.2, -7.6, 0.8], [0, -8, 0.8], [2.2, -7.6, 0.8], [-1.2, -6, 0.55], [1.2, -6, 0.55], [0, -4.8, 0.45]]) { ctx.beginPath(); ctx.arc(dx, dy, rd, 0, 7); ctx.fill(); }
  // gold wavy crown band over the top
  ctx.strokeStyle = '#f2c12e'; ctx.lineWidth = 1.6; ctx.beginPath(); for (let k = 0; k <= 12; k++) { const a = Math.PI * (1 + k / 12), x = Math.cos(a) * 9.6, y = -3 + Math.sin(a) * 8.6 + (k % 2 ? -0.7 : 0.4); k ? ctx.lineTo(x, y) : ctx.moveTo(x, y); } ctx.stroke();
  // the teal visor slits (wider and brighter when it's hype or scary)
  const glow = 0.75 + 0.25 * Math.sin(t * 0.15) + (hype || scared ? 0.3 : 0);
  ctx.fillStyle = '#2ee0d0'; ctx.shadowColor = '#2ee0d0'; ctx.shadowBlur = 6 * glow;
  for (const s of [-1, 1]) { ctx.beginPath(); ctx.moveTo(s * 1.4, -3.2); ctx.lineTo(s * 6, -5.6); ctx.lineTo(s * 5.6, -1.2); ctx.lineTo(s * 3.6, -0.6); ctx.lineTo(s * 3.4, 6.4); ctx.lineTo(s * 1.6, 6.4); ctx.closePath(); ctx.fill(); }
  ctx.shadowBlur = 0; ctx.restore();
}
// his cape: off the shoulders, pointing away from the wind (in the world, so it whips round in flips), fluttering
function drawCape(sh, v, t, a) {
  const sp = Math.min(1, (v.speed || 0) / 7) + (v.air ? 0.25 : 0), wx = -(0.25 + sp * 1.2), wy = 1 - Math.min(0.85, sp * 0.7);
  const wl = Math.hypot(wx, wy), c = Math.cos(-a), s = Math.sin(-a), dx = (wx * c - wy * s) / wl, dy = (wx * s + wy * c) / wl, nx = -dy, ny = dx, L = 46;
  const P = (u, side) => { const fl = Math.sin(t * (0.25 + sp * 0.2) - u * 5 + side) * (1.5 + u * 5 * (0.4 + sp)); const wdt = (5 + u * 12) * side; return [sh[0] + dx * L * u + nx * (wdt + fl), sh[1] + dy * L * u + ny * (wdt + fl)]; };
  const g = ctx.createLinearGradient(sh[0], sh[1], sh[0] + dx * L, sh[1] + dy * L); g.addColorStop(0, '#8a46d0'); g.addColorStop(1, '#341258');
  ctx.fillStyle = g; ctx.strokeStyle = '#120a1c'; ctx.lineWidth = 1.6; ctx.lineJoin = 'round';
  ctx.beginPath(); let p = P(0, -1); ctx.moveTo(p[0], p[1]);
  for (let k = 1; k <= 8; k++) { p = P(k / 8, -1); ctx.lineTo(p[0], p[1]); }
  for (let k = 0; k <= 6; k++) { const u = k / 6, a1 = P(1, -1 + u * 2), j = k % 2 ? 0 : 5; ctx.lineTo(a1[0] - dx * j, a1[1] - dy * j); }   // ragged hem
  for (let k = 8; k >= 0; k--) { p = P(k / 8, 1); ctx.lineTo(p[0], p[1]); }
  ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.strokeStyle = 'rgba(20,8,30,0.5)'; ctx.lineWidth = 1; for (const sd of [-0.4, 0.3]) { ctx.beginPath(); const q0 = P(0.35, sd), q1 = P(0.95, sd); ctx.moveTo(q0[0], q0[1]); ctx.lineTo(q1[0], q1[1]); ctx.stroke(); }
}

function drawHead(rider, v, t) {
  const neon = rider.color, metal = '#b0bec5', edge = '#15171c';
  const scared = Math.abs(v.a) > 1.2 && v.air, hype = v.air && v.airF > 30;
  if (rider.head === 'amelia' || rider.head === 'tommy' || rider.head === 'bunny') { drawCritterHead(rider.head, v, t, scared, hype); return; }
  if (rider.head === 'maniac') { drawManiacHead(v, t, scared, hype); return; }
  if (rider.head === 'cube') {
    ctx.fillStyle = metal; ctx.fillRect(-10, -10, 20, 18); ctx.strokeStyle = edge; ctx.lineWidth = 2; ctx.strokeRect(-10, -10, 20, 18);
    ctx.fillStyle = '#4fc3f7'; ctx.beginPath(); ctx.moveTo(1, -6); ctx.lineTo(11, -6); ctx.lineTo(11, 1); ctx.lineTo(4, 1); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#80d8ff'; ctx.beginPath(); ctx.moveTo(-3, -10); ctx.lineTo(0, -16); ctx.lineTo(3, -10); ctx.closePath(); ctx.fill();
    ctx.fillStyle = neon; ctx.shadowColor = neon; ctx.shadowBlur = 6;
    if (scared) { ctx.beginPath(); ctx.arc(6.5, -2.5, 2.6, 0, 7); ctx.fill(); } else ctx.fillRect(4.5, hype ? -4 : -3.5, 5, hype ? 2 : 3);
    ctx.shadowBlur = 0;
    return;
  }
  rr(-10, -9, 21, 17, 5); ctx.fillStyle = metal; ctx.fill(); ctx.strokeStyle = edge; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = '#90a4ae'; ctx.fillRect(-10, 2, 21, 3);
  if (rider.head === 'hound') {
    ctx.fillStyle = '#90a4ae'; ctx.strokeStyle = edge; ctx.lineWidth = 1.2;
    const flop = v.air ? -3 : Math.min(4, v.speed * 0.4);   // ears blow back with speed
    [[-8, -8, -11 - flop, -21, -2, -9], [0, -9, 2 - flop, -22, 8, -8]].forEach(([a, b, c, d, e, f]) => { ctx.beginPath(); ctx.moveTo(a, b); ctx.lineTo(c, d); ctx.lineTo(e, f); ctx.closePath(); ctx.fill(); ctx.stroke(); });
    ctx.fillStyle = '#90a4ae'; ctx.fillRect(10, -2, 6, 6); ctx.fillStyle = edge; ctx.beginPath(); ctx.arc(15, -1, 1.4, 0, 7); ctx.fill();
  } else if (rider.head === 'beanie') {
    ctx.fillStyle = '#ff4081'; ctx.beginPath(); ctx.arc(0, -7, 11, Math.PI, 0); ctx.fill();
    ctx.fillStyle = '#ffd740'; ctx.fillRect(-11.5, -9, 23, 4);
    const bob = Math.sin(t * 0.3) * (v.speed > 1 ? 1.5 : 0.3);
    ctx.beginPath(); ctx.arc(-1 - v.speed * 0.3, -20 + bob, 4, 0, 7); ctx.fill();
  } else {
    ctx.strokeStyle = edge; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(-5, -9); ctx.lineTo(-9 - v.speed * 0.5, -17); ctx.stroke();
    ctx.fillStyle = neon; ctx.beginPath(); ctx.arc(-9 - v.speed * 0.5, -17, 2, 0, 7); ctx.fill();
  }
  rr(0, -5, 10, 8, 2); ctx.fillStyle = '#0b1a22'; ctx.fill();
  ctx.fillStyle = neon; ctx.shadowColor = neon; ctx.shadowBlur = 6;
  if (scared) { ctx.beginPath(); ctx.arc(5.5, -1, 3.2, 0, 7); ctx.fill(); ctx.fillStyle = '#0b1a22'; ctx.beginPath(); ctx.arc(5.5, -1, 1.2, 0, 7); ctx.fill(); }
  else if (hype) { ctx.beginPath(); ctx.moveTo(2, 0); ctx.lineTo(5.5, -4); ctx.lineTo(9, 0); ctx.lineWidth = 2; ctx.strokeStyle = neon; ctx.stroke(); }
  else if (v.gas) { rr(2.5, -2.5, 6, 2.8, 1); ctx.fill(); }
  else { rr(2.5, -3.5, 6, 4.2, 1.5); ctx.fill(); }
  ctx.shadowBlur = 0;
  servo(-5, 0, 2.6);
}

// the whole rig: bike + robot. opts: { ghost, tag, groundY }
function drawRig(v, rider, bike, t, opts = {}) {
  const { R, F, a } = v, O = v.O || { x: (R.x + F.x) / 2, y: (R.y + F.y) / 2 }, mx = O.x, my = O.y, L = v.body;
  const plastic = bike.plastic, neon = rider.color, st = bike.style;
  ctx.save(); if (opts.ghost) ctx.globalAlpha = 0.38;
  // shadow on the ground (shrinks as you fly higher)
  if (opts.groundY && !opts.ghost) {
    const gy = opts.groundY(mx); if (isFinite(gy) && gy - my < 600 && gy > my - 10) { const k = Math.max(0.35, 1 - (gy - my) / 500); ctx.save(); ctx.globalAlpha = 0.25 * k + 0.08; ctx.fillStyle = '#000'; ctx.beginPath(); ctx.ellipse(mx, gy + 2, 52 * k, 7 * k, 0, 0, 7); ctx.fill(); ctx.restore(); }
  }
  const wr = bike.wr || 18, sx = Math.hypot(F.x - R.x, F.y - R.y) / 70, sy = 1 + (sx - 1) * 0.45;
  drawWheel(R.x, R.y, wr, v.spin[0], st === 'goat'); drawWheel(F.x, F.y, wr, v.spin[1], st === 'goat');
  ctx.save(); ctx.translate(mx, my); ctx.rotate(a);
  ctx.save(); ctx.scale(sx, sy);   // the bike frame stretches to the wheelbase
  // where the wheels really are (in this drawing's coordinates): the suspension moves them
  const ca = Math.cos(a), sa = Math.sin(a), loc = P => [((P.x - mx) * ca + (P.y - my) * sa) / sx, (-(P.x - mx) * sa + (P.y - my) * ca) / sy];
  const [arx, ary] = loc(R), [afx, afy] = loc(F);
  // swingarm + rear shock
  // swingarm: pivots on the frame
  capsule(arx, ary, -6, -13, st === 'electric' ? 3.5 : 5.5, '#37474f');
  servo(-6, -13, 3, '#78909c');

  // engine
  const eng = st === 'rocket' ? 1.25 : (st === 'electric' ? 0.7 : 1);
  ctx.save(); ctx.translate(-3, -16); ctx.scale(eng, eng);
  rr(-11, -8, 22, 15, 3); ctx.fillStyle = '#263238'; ctx.fill(); ctx.strokeStyle = '#15171c'; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = '#455a64'; for (let k = 0; k < 4; k++) ctx.fillRect(-8 + k * 5, -6, 3, 11);
  ctx.restore();
  servo(-3, -12, 3.5, '#607d8b');
  // exhaust (rocket: twin pipes with flame; electric: none)
  if (st !== 'electric') { ctx.strokeStyle = '#15171c'; ctx.lineWidth = 6; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(4, -18); ctx.quadraticCurveTo(-10, -6, -30, -24); ctx.stroke();
  ctx.strokeStyle = '#b0bec5'; ctx.lineWidth = 4; ctx.stroke(); }
  else { rr(-16, -26, 26, 16, 3); ctx.fillStyle = '#212121'; ctx.fill(); ctx.strokeStyle = '#15171c'; ctx.lineWidth = 2; ctx.stroke(); ctx.fillStyle = v.gas ? '#76ff03' : '#33691e'; ctx.fillRect(-12, -21, 4, 6); ctx.fillStyle = '#ffd740'; ctx.beginPath(); ctx.moveTo(2, -24); ctx.lineTo(-2, -17); ctx.lineTo(1, -17); ctx.lineTo(-1, -12); ctx.lineTo(4, -19); ctx.lineTo(1, -19); ctx.closePath(); ctx.fill(); }
  if (st === 'rocket') {
    ctx.strokeStyle = '#15171c'; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(4, -20); ctx.quadraticCurveTo(-10, -10, -32, -30); ctx.stroke(); ctx.strokeStyle = '#ffcc80'; ctx.lineWidth = 4; ctx.stroke();
    if (v.gas && !opts.ghost) { const f = 6 + Math.random() * 8; ctx.fillStyle = 'rgba(255,145,0,0.85)'; ctx.beginPath(); ctx.moveTo(-31, -33); ctx.lineTo(-31 - f, -31 - f * 0.4); ctx.lineTo(-30, -27); ctx.fill(); ctx.fillStyle = 'rgba(255,235,59,0.9)'; ctx.beginPath(); ctx.moveTo(-31, -31); ctx.lineTo(-31 - f * 0.5, -30 - f * 0.2); ctx.lineTo(-30, -28); ctx.fill(); }
  }
  // frame + forks
  const fw = st === 'electric' ? 3 : 4;
  capsule(-8, -14, 20, -32, fw, '#455a64'); capsule(-26, -30, 20, -32, fw, '#455a64'); capsule(-8, -14, -26, -30, fw - 0.5, '#455a64');
  // forks: silver tubes fixed to the frame, the yellow legs (holding the axle) slide up over them
  { const fdx = 15 / Math.hypot(15, 34), fdy = 34 / Math.hypot(15, 34);
    capsule(20, -34, 20 + fdx * 30, -34 + fdy * 30, 5, '#cfd8dc');
    capsule(afx - fdx * 22, afy - fdy * 22, afx, afy, st === 'goat' ? 8 : 7, st === 'electric' ? '#4fc3f7' : '#ffb300', '#3e2723');
    ctx.fillStyle = '#263238'; ctx.fillRect(afx - fdx * 22 - 3.5, afy - fdy * 22 - 1, 7, 2.5); }   // fork seal
  // rear shock: a coil-over from the frame down to the swingarm. The damper body is a fixed length;
  // the chrome shaft slides out of it, and the coil spring (top collar to the bottom perch) squashes as it compresses.
  { const sbx = -6 + (arx + 6) * 0.38, sby = -13 + (ary + 13) * 0.38, stx = -11.5, sty = -29;
    const L = Math.hypot(sbx - stx, sby - sty), ux = (sbx - stx) / L, uy = (sby - sty) / L, nx = -uy, ny = ux;
    const P = (u, s) => [stx + ux * u + nx * s, sty + uy * u + ny * s];
    const springCol = st === 'electric' ? '#4fc3f7' : (st === 'rocket' ? '#ff5252' : '#ffb300');
    // lengths are set at normal ride height, so the spring covers the lower 5/8 there and squashes from it
    const Lr = Math.hypot(-6 + (-35 + 6) * 0.38 - stx, -13 + 13 * 0.38 - sty);
    const BODY = Math.min(L - 2.5, Lr * 0.6), R = 2.3, c0 = Lr * 0.375, c1 = L - 1.8, n = 5, pitch = (c1 - c0) / n;
    // piggyback reservoir, tucked behind the shock
    { const [r0x, r0y] = P(1.2, 3.1), [r1x, r1y] = P(c0 - 1, 3.1); capsule(r0x, r0y, r1x, r1y, 1.7, '#455a64'); ctx.fillStyle = '#cfd8dc'; ctx.beginPath(); ctx.arc(r0x, r0y, 1, 0, 7); ctx.fill(); }
    // back half of each coil (dark, behind the body)
    ctx.lineCap = 'round'; ctx.strokeStyle = 'rgba(20,20,24,0.9)'; ctx.lineWidth = 1.5;
    for (let k = 0; k < n; k++) { const u = c0 + k * pitch; const [ax, ay] = P(u + pitch * 0.5, R), [bx, by] = P(u + pitch, -R); ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.stroke(); }
    capsule(...P(BODY - 1, 0), sbx, sby, 1.4, '#e0e6ea');                 // chrome shaft
    capsule(stx, sty, ...P(BODY, 0), 3.4, '#2b3238', '#111');            // damper body
    { const [hx, hy] = P(1.6, 0); ctx.strokeStyle = '#90a4ae'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(hx + nx * 2.2, hy + ny * 2.2); ctx.lineTo(hx - nx * 2.2, hy - ny * 2.2); ctx.stroke(); }
    // spring collars: the threaded preload collar at the top, the perch at the bottom
    for (const [u, w] of [[c0 - 0.6, R + 0.7], [c1 + 0.5, R + 0.4]]) { const [ax, ay] = P(u, w), [bx, by] = P(u, -w); ctx.strokeStyle = '#111'; ctx.lineWidth = 2.6; ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.stroke(); ctx.strokeStyle = '#b0bec5'; ctx.lineWidth = 1.4; ctx.stroke(); }
    // front half of each coil (bright, over the body)
    for (let k = 0; k < n; k++) { const u = c0 + k * pitch; const [ax, ay] = P(u, -R), [bx, by] = P(u + pitch * 0.5, R);
      ctx.strokeStyle = '#15171c'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.stroke();
      ctx.strokeStyle = springCol; ctx.lineWidth = 1.2; ctx.stroke(); }
    servo(stx, sty, 1.8, '#78909c'); servo(sbx, sby, 1.8, '#607d8b'); }   // mounting eyes
  // plastics: tank, rear fender, front fender
  ctx.fillStyle = plastic; ctx.strokeStyle = '#15171c'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(-6, -30); ctx.quadraticCurveTo(6, st === 'rocket' ? -45 : -42, 18, -34); ctx.lineTo(12, -24); ctx.lineTo(-6, -24); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-28, -33); ctx.lineTo(-52, -38); ctx.lineTo(-48, -32); ctx.lineTo(-24, -27); ctx.closePath(); ctx.fill(); ctx.stroke();
  { const ox = afx - 35, oy = afy; ctx.beginPath(); ctx.moveTo(28 + ox, -24 + oy); ctx.quadraticCurveTo(40 + ox, -28 + oy, 50 + ox, -20 + oy); ctx.lineTo(46 + ox, -17 + oy); ctx.quadraticCurveTo(38 + ox, -22 + oy, 30 + ox, -19 + oy); ctx.closePath(); ctx.fill(); ctx.stroke(); }   // front fender rides on the fork legs
  // racing stripe on the tank in the rider's colour
  ctx.strokeStyle = neon; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-3, -29); ctx.quadraticCurveTo(6, -37, 15, -32); ctx.stroke();
  if (st === 'goat') { ctx.fillStyle = '#5d4037'; ctx.fillRect(-50, -44, 20, 4); ctx.strokeStyle = '#3e2723'; ctx.lineWidth = 1.5; ctx.strokeRect(-50, -44, 20, 4); }   // luggage rack
  ctx.fillStyle = '#1b1c20'; rr(-30, -37, 28, 6, 3); ctx.fill();
  // number plate
  ctx.fillStyle = '#eceff1'; ctx.strokeStyle = '#15171c'; ctx.lineWidth = 2; rr(19, -46, 11, 11, 2); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#263238'; ctx.font = 'bold 8px monospace'; ctx.textAlign = 'center'; ctx.fillText(rider.name[0], 24.5, -37.5);
  capsule(17, -36, 15, -46, 3, '#90a4ae');
  ctx.fillStyle = '#15171c'; ctx.fillRect(11, -49, 8, 4);
  ctx.restore();
  if (!v.crashed) {
    const crouch = v.air ? 3 : (v.speed > 6 ? 2 : 0);
    let hip = [-13 * sx + L * 12, -38 * sy + crouch + Math.abs(L) * 2], sh = [-2 * sx + L * 21, -58 * sy + Math.abs(L) * 7 + crouch];
    const grip = [15 * sx, -47 * sy], peg = [-5 * sx, -13 * sy];
    // wheelies: the torso stays fairly upright in the WORLD (reclined back a bit) while the bike rises under it,
    // and the hips slide back along the seat the higher the nose goes (like the 12 O'Clock riders)
    const upA = v.up || 0, hi = clamp((upA - 0.9) / 0.4, 0, 1);
    if (upA > 0.15) {
      const hb = clamp((upA - 0.15) / 0.35, 0, 1), slide = clamp((upA - 0.3) / 1.0, 0, 1);
      const hipT = [(-13 - 15 * slide) * sx, (-38 - 2 * slide) * sy];
      const rec = 0.3 + 0.25 * slide, wdx = -Math.sin(rec), wdy = -Math.cos(rec);
      const ca2 = Math.cos(-a), sa2 = Math.sin(-a), bdx = wdx * ca2 - wdy * sa2, bdy = wdx * sa2 + wdy * ca2;
      const shT = [hipT[0] + bdx * 24, hipT[1] + bdy * 24];
      hip = [hip[0] + (hipT[0] - hip[0]) * hb, hip[1] + (hipT[1] - hip[1]) * hb];
      sh = [sh[0] + (shT[0] - sh[0]) * hb, sh[1] + (shT[1] - sh[1]) * hb];
    }
    // rear brake pedal (left foot, the side we see): the boot always covers it and presses it when you brake
    const brk = clamp(v.brake || 0, 0, 1), pedalPiv = [-3 * sx, -11 * sy], pedalTip = [pedalPiv[0] + 9 * Math.cos(0.15 + brk * 0.45), pedalPiv[1] + 9 * Math.sin(0.15 + brk * 0.45)];
    const nearFoot = [pedalTip[0] - 2, pedalTip[1] - 2];
    const k2 = ik(hip[0], hip[1], peg[0] + 2, peg[1], 16, 17, -1); capsule(hip[0], hip[1], k2[0], k2[1], 6, '#37474f'); capsule(k2[0], k2[1], peg[0] + 2, peg[1], 5, '#37474f');
    const e2 = ik(sh[0], sh[1], grip[0] - 2, grip[1], 15, 15, 1); capsule(sh[0], sh[1], e2[0], e2[1], 5, '#37474f'); capsule(e2[0], e2[1], grip[0] - 2, grip[1], 4.5, '#37474f');
    if (rider.cape && !opts.ghost) drawCape(sh, v, t, a);
    if (v.jet) { const bx = (hip[0] + sh[0]) / 2 - 12, by = (hip[1] + sh[1]) / 2; ctx.save(); ctx.translate(bx, by); ctx.rotate(Math.atan2(sh[1] - hip[1], sh[0] - hip[0]) + Math.PI / 2); drawJetpackShape(0, 0, 0.75, v.jetOn, t); ctx.restore(); }
    const tx = sh[0] - hip[0], ty = sh[1] - hip[1], ta = Math.atan2(ty, tx), tl = Math.hypot(tx, ty);
    ctx.save(); ctx.translate(hip[0], hip[1]); ctx.rotate(ta);
    rr(-2, -8, tl + 4, 16, 4); ctx.fillStyle = '#78909c'; ctx.fill(); ctx.strokeStyle = '#15171c'; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = '#546e7a'; rr(4, -6, tl - 8, 6, 2); ctx.fill();
    ctx.fillStyle = neon; ctx.fillRect(5, 3.5, tl - 10, 1.6);
    if (rider.cape) {   // Masked Maniac: glowing chest gem and the gold collar spikes
      ctx.fillStyle = '#2ee0d0'; ctx.shadowColor = '#2ee0d0'; ctx.shadowBlur = 5 + Math.sin(t * 0.15) * 2; ctx.beginPath(); ctx.moveTo(tl * 0.62, -4.5); ctx.lineTo(tl * 0.62 + 4, 0); ctx.lineTo(tl * 0.62, 4.5); ctx.lineTo(tl * 0.62 - 4, 0); ctx.closePath(); ctx.fill(); ctx.shadowBlur = 0;
      ctx.fillStyle = '#f2c12e'; ctx.strokeStyle = '#15171c'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(tl - 2, -9); ctx.lineTo(tl + 6, -12); ctx.lineTo(tl + 3, -5); ctx.lineTo(tl + 8, -2); ctx.lineTo(tl + 2, 0); ctx.lineTo(tl + 7, 5); ctx.lineTo(tl - 2, 8); ctx.closePath(); ctx.fill(); ctx.stroke();
    }
    ctx.fillStyle = '#cfd8dc'; [[4, -4], [tl - 4, -4], [4, 5], [tl - 4, 5]].forEach(([bx, by]) => { ctx.beginPath(); ctx.arc(bx, by, 1.2, 0, 7); ctx.fill(); });
    ctx.restore();
    servo(hip[0], hip[1], 4.5);
    capsule(pedalPiv[0], pedalPiv[1], pedalTip[0], pedalTip[1], 2.5, brk > 0.1 ? '#ff5252' : '#b0bec5');   // brake pedal
    const k1 = ik(hip[0], hip[1], nearFoot[0], nearFoot[1], 16 + hi * 2, 17 + hi * 2, -1);
    capsule(hip[0], hip[1], k1[0], k1[1], 7, '#90a4ae'); capsule(k1[0], k1[1], nearFoot[0], nearFoot[1], 6, '#90a4ae');
    capsule(k1[0] - 1, k1[1] + 2, nearFoot[0] - 1, nearFoot[1] - 3, 2.5, '#ffb300', '#3e2723');
    servo(k1[0], k1[1], 3.6);
    ctx.fillStyle = '#263238'; rr(nearFoot[0] - 4, nearFoot[1] - 2, 11, 5, 2); ctx.fill();   // boot
    const tdx = sh[0] - hip[0], tdy = sh[1] - hip[1], tdl = Math.hypot(tdx, tdy) || 1;
    const hu = clamp(((v.up || 0) - 0.15) / 0.35, 0, 1);   // in a wheelie the head sits on top of the (world-upright) torso
    const hd = [sh[0] + (4 + L * 4) * (1 - hu) + tdx / tdl * 13 * hu, sh[1] - 13 * (1 - hu) + tdy / tdl * 13 * hu];
    capsule(sh[0], sh[1], hd[0] - 1, hd[1] + 6, 4, '#546e7a');
    ctx.save(); ctx.translate(hd[0], hd[1]); ctx.rotate(L * 0.15 - (v.air ? 0.08 : 0));
    drawHead(rider, v, t);
    ctx.restore();
    // near hand: on the bars, or (way up high, holding steady) off the bars waving, like the riders in the photos
    let hand = grip;
    const off = v.hand != null ? v.hand : (hi > 0.85 && (v.speed || 0) > 1 ? 1 : 0);   // 0 = on the bar, 1 = off and waving
    if (off > 0) {
      // reaching straight down for the road (world-down, a touch behind), arm at full stretch, fingertips sweeping
      const sw = Math.sin(t * 0.09) * 0.18, ww = [-0.22 + sw, 1], wl = Math.hypot(ww[0], ww[1]), reach = 29.5 + Math.sin(t * 0.21) * 0.4;
      const ca2 = Math.cos(-a), sa2 = Math.sin(-a), wx = sh[0] + (ww[0] * ca2 - ww[1] * sa2) / wl * reach, wy = sh[1] + (ww[0] * sa2 + ww[1] * ca2) / wl * reach;
      const e = off * off * (3 - 2 * off);   // ease it off the bar and back
      hand = [grip[0] + (wx - grip[0]) * e, grip[1] + (wy - grip[1]) * e];
    }
    const e1 = ik(sh[0], sh[1], hand[0], hand[1], 15, 15, 1);
    servo(sh[0], sh[1], 4.5);
    capsule(sh[0], sh[1], e1[0], e1[1], 6, '#90a4ae'); capsule(e1[0], e1[1], hand[0], hand[1], 5.5, '#90a4ae');
    capsule(e1[0] + 1, e1[1] + 1.5, hand[0] - 1, hand[1] + 1.5, 1.2, neon, 'rgba(0,0,0,0)');
    servo(e1[0], e1[1], 3.4);
    ctx.fillStyle = off < 0.5 ? '#263238' : neon; ctx.beginPath(); ctx.arc(hand[0], hand[1], 3.4, 0, 7); ctx.fill();
    if (off > 0.7) {   // open fingers, stretched toward the ground
      ctx.strokeStyle = neon; ctx.lineWidth = 1.6; ctx.lineCap = 'round'; const dx = hand[0] - e1[0], dy = hand[1] - e1[1], dl = Math.hypot(dx, dy) || 1;
      for (const s of [-0.45, 0, 0.45]) { const c = Math.cos(s), si = Math.sin(s), fx = (dx * c - dy * si) / dl, fy = (dx * si + dy * c) / dl; ctx.beginPath(); ctx.moveTo(hand[0], hand[1]); ctx.lineTo(hand[0] + fx * 5, hand[1] + fy * 5); ctx.stroke(); }
    }
  }
  ctx.restore();
  if (opts.tag && !v.crashed) {
    ctx.font = 'bold 12px monospace'; ctx.textAlign = 'center'; ctx.lineWidth = 3; ctx.strokeStyle = '#05030d';
    ctx.strokeText(opts.tag, mx, my - 96); ctx.fillStyle = neon; ctx.fillText(opts.tag, mx, my - 96);
  }
  ctx.restore();
}

// ---- crash debris: the robot comes apart! ----
function makeDebris(sim, rider, why) {
  const Hd = sim.p[2], vx = (Hd.x - Hd.px) * 2, vy = (Hd.y - Hd.py) * 2;
  const d = [
    { kind: 'head', x: Hd.x, y: Hd.y, vx: vx + 1, vy: vy - 5, a: 0, va: 0.3 },
    { kind: 'torso', x: Hd.x - 4, y: Hd.y + 18, vx: vx * 0.7, vy: vy - 3, a: 0, va: -0.12 },
    { kind: 'arm', x: Hd.x + 8, y: Hd.y + 20, vx: vx + 3, vy: vy - 6, a: 0, va: 0.45 },
    { kind: 'leg', x: Hd.x - 2, y: Hd.y + 36, vx: vx * 0.5 - 1, vy: vy - 2, a: 0, va: -0.3 }
  ];
  for (let k = 0; k < 6; k++) d.push({ kind: 'bolt', x: Hd.x, y: Hd.y + 20, vx: (Math.random() - 0.5) * 8, vy: -Math.random() * 7, a: 0, va: Math.random() });
  for (let k = 0; k < 20; k++) parts.push({ x: Hd.x, y: Hd.y, vx: (Math.random() - 0.5) * 7, vy: -Math.random() * 6, life: 30, max: 30, col: Math.random() < 0.5 ? '#ffd740' : '#ff6d00', sz: 2.5, g: 0.25 });
  if (why === 'water') for (let k = 0; k < 30; k++) parts.push({ x: Hd.x, y: Hd.y, vx: (Math.random() - 0.5) * 6, vy: -Math.random() * 8, life: 45, max: 45, col: 'rgba(200,235,255,0.9)', sz: 4, g: 0.25 });
  return d;
}
function updateDebris(debris, groundY) {
  for (const d of debris) {
    d.vy += 0.3; d.x += d.vx; d.y += d.vy; d.a += d.va;
    const gy = groundY(d.x);
    if (isFinite(gy) && d.y > gy - 4 && d.y < gy + 40) { d.y = gy - 4; d.vy *= -0.4; d.vx *= 0.75; d.va *= 0.7; }
  }
}
function drawDebris(debris, rider) {
  const neon = rider.color;
  for (const d of debris) {
    ctx.save(); ctx.translate(d.x, d.y); ctx.rotate(d.a);
    if (d.kind === 'head') {
      drawHead(rider, { a: 0, air: false, airF: 0, gas: 0, speed: 0 }, 0);
      ctx.strokeStyle = '#ff5252'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(2.5, -3); ctx.lineTo(8, 2); ctx.moveTo(8, -3); ctx.lineTo(2.5, 2); ctx.stroke();   // X_X
    } else if (d.kind === 'torso') { rr(-7, -14, 14, 28, 4); ctx.fillStyle = '#78909c'; ctx.fill(); ctx.strokeStyle = '#15171c'; ctx.lineWidth = 2; ctx.stroke(); ctx.fillStyle = neon; ctx.fillRect(3, -10, 1.6, 20); }
    else if (d.kind === 'arm') { capsule(0, -12, 0, 0, 6, '#90a4ae'); capsule(0, 0, 4, 12, 5.5, '#90a4ae'); servo(0, 0, 3.4); servo(0, -12, 4); }
    else if (d.kind === 'leg') { capsule(0, -14, 0, 0, 7, '#90a4ae'); capsule(0, 0, 0, 14, 6, '#90a4ae'); servo(0, 0, 3.6); ctx.fillStyle = '#263238'; rr(-5, 12, 11, 5, 2); ctx.fill(); }
    else { ctx.fillStyle = '#cfd8dc'; ctx.fillRect(-2, -2, 4, 4); }
    ctx.restore();
  }
}

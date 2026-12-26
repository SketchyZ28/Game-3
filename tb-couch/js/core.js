// =========================================================
// CORE.JS - canvas, screen size, shared drawing helpers, storage.
// Load this first.
// =========================================================
const BUILD = '2026-12-26f · COUCH LAB 2';
const cv = document.getElementById('c'), ctx = cv.getContext('2d');
let W = 0, H = 0, DPR = 1, SC = 1;
// the phone's "safe area": space taken by rounded corners, the notch and the home bar
const SAFE = { l: 0, r: 0, t: 0, b: 0 };
const safeProbe = document.createElement('div');
safeProbe.style.cssText = 'position:fixed;left:0;top:0;width:0;height:0;visibility:hidden;pointer-events:none;padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)';
document.body.appendChild(safeProbe);
function readSafe() {
  const s = getComputedStyle(safeProbe), n = v => parseFloat(v) || 0;
  SAFE.t = n(s.paddingTop); SAFE.r = n(s.paddingRight); SAFE.b = n(s.paddingBottom); SAFE.l = n(s.paddingLeft);
  if (SAFE.b === 0 && /iPhone|iPad|Android/.test(navigator.userAgent) && window.navigator.standalone) SAFE.b = 12;   // a little room for the home bar
}
const resizeHooks = [];
function resize() {
  // size to the area you can actually see (iPad Safari's 100vh can be taller than the screen,
  // which stretched the picture so buttons looked lower than where they really were)
  const vv = window.visualViewport;
  DPR = Math.min(2, window.devicePixelRatio || 1); W = Math.round(vv ? vv.width : innerWidth); H = Math.round(vv ? vv.height : innerHeight);
  cv.width = Math.round(W * DPR); cv.height = Math.round(H * DPR);
  cv.style.width = W + 'px'; cv.style.height = H + 'px';
  readSafe();
  SC = Math.max(0.55, Math.min(1.6, H / 560));
  resizeHooks.forEach(f => f());
}
addEventListener('resize', resize);
if (window.visualViewport) visualViewport.addEventListener('resize', resize);
addEventListener('orientationchange', () => setTimeout(resize, 250));

// ---- saved data (never crashes if storage is blocked) ----
const Store = {
  get(k, d) { try { const v = localStorage.getItem('labcouch_' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem('labcouch_' + k, JSON.stringify(v)); return true; } catch (e) { return false; } }
};

// ---- small maths ----
function seeded(i) { const v = Math.sin(i * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); }
function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
function fmt(f) { const s = f / 60; return `${Math.floor(s / 60)}:${(s % 60).toFixed(2).padStart(5, '0')}`; }

// ---- drawing helpers (robot parts are built from these) ----
function capsule(x1, y1, x2, y2, w, fill, edge = '#15171c') {
  ctx.lineCap = 'round';
  ctx.strokeStyle = edge; ctx.lineWidth = w + 3; ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
  ctx.strokeStyle = fill; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
  const dx = x2 - x1, dy = y2 - y1, L = Math.hypot(dx, dy) || 1, ox = -dy / L * w * 0.22, oy = dx / L * w * 0.22;
  ctx.strokeStyle = 'rgba(255,255,255,0.22)'; ctx.lineWidth = Math.max(1, w * 0.22); ctx.beginPath(); ctx.moveTo(x1 - ox, y1 - oy); ctx.lineTo(x2 - ox, y2 - oy); ctx.stroke();
}
function servo(x, y, r, col = '#546e7a') {
  ctx.fillStyle = '#15171c'; ctx.beginPath(); ctx.arc(x, y, r + 1.5, 0, 7); ctx.fill();
  ctx.fillStyle = col; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
  ctx.fillStyle = '#cfd8dc'; ctx.beginPath(); ctx.arc(x, y, r * 0.35, 0, 7); ctx.fill();
}
function ik(ax, ay, bx, by, l1, l2, bend) {
  const dx = bx - ax, dy = by - ay, d = Math.min(l1 + l2 - 0.01, Math.hypot(dx, dy)) || 0.01;
  const a = Math.acos(Math.max(-1, Math.min(1, (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d))));
  const base = Math.atan2(dy, dx) + a * bend;
  return [ax + Math.cos(base) * l1, ay + Math.sin(base) * l1];
}
function rr(x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }

// ---- particles (world space) ----
let parts = [];
function puff(x, y, col, n, spread = 1.5, up = 1.2, life = 40, sz = 4) {
  for (let i = 0; i < n; i++) parts.push({ x, y, vx: (Math.random() - 0.5) * spread * 2, vy: -Math.random() * up, life: life * (0.6 + Math.random() * 0.6), max: life, col, sz: sz * (0.6 + Math.random() * 0.8), g: 0.02 });
}

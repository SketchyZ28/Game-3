// =========================================================
// CORE.JS - small shared helpers (saved settings, maths)
// =========================================================
const clamp = (x, a, b) => x < a ? a : x > b ? b : x;
const lerp = (a, b, t) => a + (b - a) * t;
const Store = {
  get(k, d) { try { const v = localStorage.getItem('steezkart.' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem('steezkart.' + k, JSON.stringify(v)); } catch (e) {} },
};
function fmtTime(t) {
  if (t == null || !isFinite(t)) return '--:--.---';
  const m = Math.floor(t / 60), s = t - m * 60;
  return m + ':' + (s < 10 ? '0' : '') + s.toFixed(3);
}

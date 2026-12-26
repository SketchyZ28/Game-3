// =========================================================
// SKY.JS - shader skies for Throttle Bots (shared with Spare Parts Smash).
// Draws each world's sky on the graphics card BEHIND the game: the game leaves its
// sky area see-through (window.SKYFX.on), and everything else (hills, track, riders,
// UI, Earth, birds) is still drawn normally on top. Lower resolution: clouds are soft.
//   K = sky shader on/off (or the SKY button)
// =========================================================
(function () {
  const KEY = 'skylab_on';
  window.SKYFX = { on: localStorage.getItem(KEY) !== '0', set(v) { this.on = v; localStorage.setItem(KEY, v ? '1' : '0'); } };
  const sky = document.createElement('canvas');
  sky.style.cssText = 'position:fixed;left:0;top:0;z-index:0;pointer-events:none';
  const gl = sky.getContext('webgl', { antialias: false, alpha: false });
  if (!gl) { SKYFX.on = false; return; }
  const VS = 'attribute vec2 p; varying vec2 v; void main(){ v = p * 0.5 + 0.5; gl_Position = vec4(p, 0.0, 1.0); }';
  const FS = `
precision highp float;
varying vec2 v; uniform float t, asp, camx, camy; uniform int th; uniform vec3 glow; uniform float fl, bx;
// random from a position, with no sin(): phone GPUs lose precision on sin() of big numbers, which turned the clouds into blocks
float h(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), f.x), f.y); }
float fbm(vec2 p){ float s = 0.0, a = 0.5; for (int i = 0; i < 5; i++) { s += a * n(p); p = p * 2.03 + vec2(1.7, 9.2); a *= 0.5; } return s; }
// a cloud deck: density at p, plus how lit it is from the sun direction
vec3 clouds(vec2 p, vec2 sunDir, float cover, float sharp) {
  float d = fbm(p), d2 = fbm(p + sunDir * 0.08);
  float c = smoothstep(cover, cover + sharp, d);
  float lit = clamp(0.5 + (d - d2) * 7.0, 0.0, 1.0);
  return vec3(c, lit, d);   // coverage, how sun-lit, thickness
}
vec3 starField(vec2 q, float extra, float bright) {   // round twinkling stars (three layers); extra = how much denser
  vec3 c = vec3(0.0);
  for (int L = 0; L < 3; L++) {
    float sc = 60.0 + float(L) * 70.0; vec2 g = floor(q * sc), f = fract(q * sc) - 0.5;
    float hs = h(g + float(L) * 17.0), on = step(0.968 - extra, hs);
    float tw = 0.6 + 0.4 * sin(t * (1.5 + hs * 4.0) + hs * 40.0);
    vec3 sc2 = hs > 0.995 ? vec3(0.7, 0.8, 1.0) : (hs > 0.99 ? vec3(1.0, 0.8, 0.6) : vec3(1.0, 0.96, 0.9));
    c += sc2 * on * (1.0 - smoothstep(0.0, 0.18, length(f))) * tw * (1.0 - float(L) * 0.25);
  }
  return c * bright;
}
vec4 milkyWay(vec2 q, float tilt, float y0) {   // rgb glow, a = how much it darkens (dust lanes); also returns band in the alpha slot via milkyBand
  float across = (q.y - y0 + (q.x - 0.9) * tilt), band = exp(-pow(across * 3.2, 2.0)), core = exp(-pow(across * 7.0, 2.0));
  float dust = fbm(q * 4.0 + vec2(0.0, 3.0)), fine = fbm(q * 13.0), grain = fbm(q * 34.0);
  vec3 c = vec3(0.38, 0.36, 0.6) * band * (0.35 + dust * 0.9) * 0.6 + vec3(0.95, 0.82, 0.6) * core * (0.25 + fine * 0.8) * 0.55
         + vec3(0.8, 0.8, 1.0) * band * smoothstep(0.55, 0.85, grain) * 0.25
         + vec3(0.85, 0.3, 0.55) * band * smoothstep(0.58, 0.8, fbm(q * 2.2 + 11.0)) * 0.35 + vec3(0.2, 0.7, 0.75) * band * smoothstep(0.6, 0.82, fbm(q * 2.6 + 23.0)) * 0.25;
  float lane = smoothstep(0.52, 0.72, fbm(vec2(q.x * 3.0, across * 9.0) + 5.0)) * exp(-pow(across * 5.0, 2.0));
  return vec4(c, lane);
}
vec3 shootingStar(vec2 p) {   // one streaks across every few seconds
  float cyc = floor(t / 7.0), ph = fract(t / 7.0) * 7.0; if (ph >= 0.8) return vec3(0.0);
  vec2 s0 = vec2(0.2 + h(vec2(cyc, 1.0)) * 0.6, 0.75 + h(vec2(cyc, 2.0)) * 0.2) * vec2(asp, 1.0), dir = normalize(vec2(1.0, -0.45));
  vec2 hd = s0 + dir * ph * 0.5, rel = p - hd; float along = dot(rel, -dir), off = length(rel + dir * along);
  return vec3(1.0, 0.95, 0.85) * exp(-off * 900.0) * (1.0 - smoothstep(0.0, 0.18, along)) * step(0.0, along) * (1.0 - ph / 0.8) * 1.6;
}
float milkyBand(vec2 q, float tilt, float y0) { float across = (q.y - y0 + (q.x - 0.9) * tilt); return exp(-pow(across * 3.2, 2.0)) + exp(-pow(across * 7.0, 2.0)) * 0.5; }
vec3 sunGlow(vec2 uv, vec2 sp, vec3 col, float size, float glow) {
  float d = length((uv - sp) * vec2(asp, 1.0));
  return col * ((1.0 - smoothstep(size * 0.8, size, d)) + glow * exp(-d * 6.0) + glow * 0.5 * exp(-d * 1.6));
}
float rays(vec2 uv, vec2 sp, float gaps) {
  vec2 d = (uv - sp) * vec2(asp, 1.0); float a = atan(d.y, d.x), r = length(d);
  float shafts = smoothstep(0.35, 0.9, n(vec2(a * 7.0, t * 0.05))) * (0.6 + 0.4 * n(vec2(a * 19.0, -t * 0.04)));
  return shafts * gaps * exp(-r * 2.6) * smoothstep(0.03, 0.12, r);   // soft shafts, fading out (no starburst at the centre)
}
void main() {
  vec2 uv = v;                                // 0..1, y up
  vec2 p = vec2(uv.x * asp, uv.y);            // aspect-correct
  float drift = t * 0.012 + camx;
  vec3 col;
  if (th == 4 || th == 12) {   // MOON (12 = SNOW NIGHT: the same sky over the mountains, with the aurora): black sky, a deep twinkling star field, and the Milky Way blazing across it
    col = mix(vec3(0.05, 0.065, 0.13), vec3(0.006, 0.008, 0.03), smoothstep(0.0, 0.8, uv.y));
    vec2 q = p + vec2(camx * 0.3, 0.0);
    float across = (q.y - 0.56 + (q.x - 0.9) * 0.35);              // distance across the band
    float band = exp(-pow(across * 3.2, 2.0)), core = exp(-pow(across * 7.0, 2.0));
    float dust = fbm(q * 4.0 + vec2(0.0, 3.0)), fine = fbm(q * 13.0), grain = fbm(q * 34.0);
    // glow: warm creamy core, cooler blue-violet edges, mottled with star clouds
    col += vec3(0.38, 0.36, 0.6) * band * (0.35 + dust * 0.9) * 0.6;
    col += vec3(0.95, 0.82, 0.6) * core * (0.25 + fine * 0.8) * 0.55;
    col += vec3(0.8, 0.8, 1.0) * band * smoothstep(0.55, 0.85, grain) * 0.25;
    // nebulae: soft pink and teal patches along it
    col += vec3(0.85, 0.3, 0.55) * band * smoothstep(0.58, 0.8, fbm(q * 2.2 + 11.0)) * 0.35;
    col += vec3(0.2, 0.7, 0.75) * band * smoothstep(0.6, 0.82, fbm(q * 2.6 + 23.0)) * 0.25;
    // dark dust lanes winding through the middle
    float lane = smoothstep(0.52, 0.72, fbm(vec2(q.x * 3.0, across * 9.0) + 5.0)) * exp(-pow(across * 5.0, 2.0));
    col *= 1.0 - lane * 0.7;
    // stars: three layers, much denser inside the band, gently twinkling
    for (int L = 0; L < 3; L++) {
      float sc = 60.0 + float(L) * 70.0; vec2 g = floor(q * sc), f = fract(q * sc) - 0.5;
      float hs = h(g + float(L) * 17.0), on = step(0.968 - band * 0.06 - core * 0.04, hs);
      float tw = 0.6 + 0.4 * sin(t * (1.5 + hs * 4.0) + hs * 40.0);
      vec3 sc2 = hs > 0.995 ? vec3(0.7, 0.8, 1.0) : (hs > 0.99 ? vec3(1.0, 0.8, 0.6) : vec3(1.0, 0.96, 0.9));
      col += sc2 * on * (1.0 - smoothstep(0.0, 0.18, length(f))) * tw * (1.0 - float(L) * 0.25);
    }
    // a big bright star or two with a soft cross glint
    for (int k = 0; k < 3; k++) { vec2 sp2 = vec2(h(vec2(float(k), 3.1)) * asp, 0.45 + h(vec2(float(k), 7.7)) * 0.5); vec2 d = (p - sp2);
      col += vec3(0.9, 0.95, 1.0) * (exp(-length(d) * 140.0) * 2.0 + (exp(-abs(d.x) * 400.0) * exp(-abs(d.y) * 30.0) + exp(-abs(d.y) * 400.0) * exp(-abs(d.x) * 30.0)) * 0.5) * (0.75 + 0.25 * sin(t * 1.3 + float(k))); }
    col += shootingStar(p);
    if (th == 4) col += sunGlow(uv, vec2(0.12, 0.9), vec3(1.0), 0.02, 0.35);
    if (th == 12) {   // the northern lights: curtains with a bright lower hem, fading upward, rays rippling along them
      float ax = p.x + camx * 0.6;
      for (int k = 0; k < 3; k++) {
        float fk = float(k), base = 0.5 + fk * 0.08 + 0.07 * sin(ax * 1.2 + t * 0.06 + fk * 2.1) + 0.03 * sin(ax * 3.3 - t * 0.1 + fk);
        float d = uv.y - base, hang = smoothstep(-0.018, 0.0, d) * exp(-max(d, 0.0) * (6.0 + fk * 2.0));
        float ray = 0.45 + 0.55 * n(vec2(ax * 16.0 + fk * 7.0, t * 0.2)), shimmer = 0.75 + 0.25 * sin(t * 0.7 + ax * 4.0 + fk);
        vec3 ac = k == 1 ? vec3(0.6, 0.35, 1.0) : (k == 2 ? vec3(0.25, 0.85, 1.0) : vec3(0.25, 1.0, 0.55));
        col += ac * hang * ray * shimmer * (k == 0 ? 0.42 : 0.26);
      }
      col += vec3(0.04, 0.16, 0.14) * pow(1.0 - uv.y, 2.0) * 0.7;   // a green glow along the snowy horizon
    }
    col += glow * pow(1.0 - uv.y, 2.2) * 0.9;   // a stage's own coloured haze rising from the horizon (Spare Parts Smash)
  } else if (th == 6) {   // SPARE PARTS SMASH COASTAL TRAIL: synthwave dusk with the Milky Way overhead (the game keeps its striped sun)
    float y = 1.0 - uv.y;   // 0 at the top
    col = mix(vec3(0.07, 0.024, 0.14), vec3(0.23, 0.06, 0.29), smoothstep(0.0, 0.45, y));
    col = mix(col, vec3(0.66, 0.2, 0.42), smoothstep(0.45, 0.72, y)); col = mix(col, vec3(1.0, 0.48, 0.27), smoothstep(0.72, 0.9, y)); col = mix(col, vec3(1.0, 0.7, 0.28), smoothstep(0.9, 1.0, y));
    float dark = 1.0 - smoothstep(0.35, 0.7, y);
    vec2 q = p + vec2(camx * 0.3, 0.0); vec4 mw = milkyWay(q, 0.35, 0.72);
    col = col * (1.0 - mw.a * 0.6 * dark) + mw.rgb * dark * 0.95;
    col += starField(q, milkyBand(q, 0.35, 0.72) * 0.06, dark);
    col += shootingStar(p) * dark;
    col += vec3(1.0, 0.6, 0.35) * exp(-length((uv - vec2(0.62, 0.34)) * vec2(asp, 1.0)) * 3.0) * 0.25;   // the sun's warm haze
  } else if (th == 7) {   // MORNING: soft peach dawn low on the left, thin pink clouds, mist down low
    vec2 sp = vec2(0.26, 0.7);
    col = mix(vec3(1.0, 0.78, 0.6), vec3(0.66, 0.77, 0.92), smoothstep(0.45, 0.95, uv.y)); col = mix(col, vec3(0.36, 0.6, 0.9), smoothstep(0.7, 1.0, uv.y));
    col += sunGlow(uv, sp, vec3(1.0, 0.86, 0.62), 0.05, 0.75);
    vec3 cl = clouds(vec2(p.x * 1.0 + drift, p.y * 5.0), normalize(sp - uv), 0.58, 0.22);
    col = mix(col, mix(vec3(0.86, 0.78, 0.86), vec3(1.0, 0.93, 0.86), cl.y), cl.x * 0.7 * smoothstep(0.4, 0.75, uv.y));
    col += vec3(1.0, 0.92, 0.8) * rays(uv, sp, 1.0 - cl.x) * 0.1;
    col = mix(col, vec3(1.0, 0.96, 0.92), (1.0 - smoothstep(0.0, 0.35, uv.y)) * 0.45);
  } else if (th == 8 || th == 10) {   // RAIN (grey, soft veils of rain) / STORM (dark, heavy, lightning lighting the clouds up)
    bool st = th == 10;
    col = st ? mix(vec3(0.3, 0.32, 0.38), vec3(0.12, 0.13, 0.17), smoothstep(0.1, 1.0, uv.y)) : mix(vec3(0.64, 0.67, 0.71), vec3(0.43, 0.47, 0.53), smoothstep(0.2, 1.0, uv.y));
    vec3 cl = clouds(vec2(p.x * 1.05 + drift * (st ? 2.2 : 1.4), p.y * 2.4 + t * 0.004), vec2(0.0, -1.0), st ? 0.27 : 0.3, 0.33);
    vec3 ccol = st ? mix(vec3(0.08, 0.09, 0.12), vec3(0.3, 0.32, 0.39), cl.y) : mix(vec3(0.34, 0.37, 0.42), vec3(0.62, 0.65, 0.69), cl.y);
    col = mix(col, ccol * mix(1.0, 0.78, smoothstep(0.5, 0.85, cl.z)), cl.x);
    float veil = n(vec2(p.x * 3.0 + drift * 3.0, 0.5));   // distant curtains of rain hanging under the clouds
    col = mix(col, st ? vec3(0.2, 0.22, 0.27) : vec3(0.52, 0.55, 0.6), smoothstep(0.5, 0.8, veil) * (1.0 - uv.y) * 0.45);
    float streak = smoothstep(0.78, 1.0, n(vec2((p.x + p.y * 0.25) * 90.0, p.y * 3.0 + t * 7.0)));
    col = mix(col, vec3(0.75, 0.78, 0.84), streak * (st ? 0.2 : 0.14));
    if (st && fl > 0.0) {
      col += fl * vec3(0.55, 0.6, 0.78) * (0.35 + cl.y) * exp(-abs(p.x - bx * asp) * 1.6);   // the clouds light up around the strike
      float off = (n(vec2(uv.y * 11.0, bx * 50.0)) - 0.5) * 0.12 + (n(vec2(uv.y * 43.0, bx * 9.0)) - 0.5) * 0.03, d = abs(p.x - bx * asp - off);
      col += vec3(0.92, 0.94, 1.0) * (exp(-d * 420.0) * 1.6 + exp(-d * 45.0) * 0.25) * smoothstep(0.15, 0.3, uv.y) * smoothstep(0.55, 0.9, fl);
    }
  } else if (th == 9) {   // GOLDEN HOUR: low warm sun on the right, clouds edged in gold, long shafts of light
    vec2 sp = vec2(0.8, 0.36);
    col = mix(vec3(1.0, 0.76, 0.46), vec3(0.46, 0.6, 0.85), smoothstep(0.15, 0.9, uv.y));
    col += sunGlow(uv, sp, vec3(1.0, 0.82, 0.5), 0.05, 0.7);
    vec3 cl = clouds(vec2(p.x * 1.2 + drift, p.y * 3.2), normalize(sp - uv), 0.52, 0.16);
    col = mix(col, mix(vec3(0.56, 0.45, 0.55), vec3(1.0, 0.78, 0.5), cl.y), cl.x * smoothstep(0.35, 0.6, uv.y) * 0.95);
    col += vec3(1.0, 0.8, 0.5) * rays(uv, sp, 1.0 - cl.x) * 0.2;
  } else if (th == 2 || th == 11) {   // SUNSET COAST (11 = after the rain: the same sunset with a rainbow): layered purple -> orange -> pink, glowing cloud bellies, first stars
    vec2 sp = vec2(0.5, 0.42);
    col = mix(vec3(1.0, 0.55, 0.25), vec3(0.95, 0.35, 0.45), smoothstep(0.35, 0.6, uv.y));
    col = mix(col, vec3(0.22, 0.1, 0.38), smoothstep(0.55, 1.0, uv.y));
    col += sunGlow(uv, sp, vec3(1.0, 0.75, 0.4), 0.07, 0.6);
    vec3 cl = clouds(vec2(p.x * 1.3 + drift, p.y * 4.0), normalize(sp - uv), 0.52, 0.18);
    vec3 ccol = mix(vec3(0.35, 0.15, 0.35), vec3(1.0, 0.55, 0.45), cl.y) * mix(1.0, 0.7, uv.y);
    col = mix(col, ccol, cl.x * smoothstep(0.3, 0.55, uv.y) * 0.9);
    // dusk: the Milky Way and the stars come out up top, fading in as the sky darkens
    float dusk = smoothstep(0.55, 0.95, uv.y);
    vec2 q = p + vec2(camx * 0.3, 0.0); vec4 mw = milkyWay(q, -0.5, 0.86);
    col = col * (1.0 - mw.a * 0.5 * dusk) + mw.rgb * dusk * 0.75;
    col += starField(q, milkyBand(q, -0.5, 0.86) * 0.05, dusk * 0.9);
    if (th == 11) {   // a rainbow arching up on the left
      float r = length((uv - vec2(0.32, 0.1)) * vec2(asp, 1.0)), x = clamp((r - 0.62) / 0.1, 0.0, 1.0);
      vec3 rb = clamp(abs(fract(x * 0.8 + vec3(0.0, 0.66, 0.33)) * 6.0 - 3.0) - 1.0, 0.0, 1.0);
      col += rb * sin(x * 3.1416) * step(0.0, r - 0.62) * step(r - 0.72, 0.0) * 0.6 * smoothstep(0.3, 0.5, uv.y);
      col = mix(col, col * 1.06 + vec3(0.03), (1.0 - smoothstep(0.55, 0.62, r)) * 0.6 * smoothstep(0.3, 0.5, uv.y));   // a little brighter inside the bow
    }
  } else if (th == 3) {   // BALTIMORE: heavy overcast rolling over, one bright break with light pouring through
    vec2 sp = vec2(0.3, 0.88);
    col = mix(vec3(0.78, 0.8, 0.82), vec3(0.6, 0.63, 0.68), smoothstep(0.3, 1.0, uv.y));
    vec3 cl = clouds(vec2(p.x * 1.1 + drift * 1.6, p.y * 2.6 + t * 0.004), vec2(-0.3, 0.8), 0.33, 0.3);
    float gap = 1.0 - smoothstep(0.0, 0.35, length((uv - sp) * vec2(asp * 0.6, 1.4)));
    vec3 ccol = mix(vec3(0.38, 0.41, 0.47), vec3(0.88, 0.89, 0.9), cl.y) * mix(1.0, 0.72, smoothstep(0.5, 0.85, cl.z));   // thicker = darker
    col = mix(col, ccol, cl.x * (1.0 - gap * 0.85));
    col += vec3(1.0, 0.97, 0.88) * gap * 0.3 + vec3(1.0, 0.95, 0.85) * rays(uv, sp, 1.0 - cl.x * 0.6) * 0.16 * smoothstep(0.2, 0.9, uv.y);
  } else if (th == 5) {   // SNOW: crisp deep blue, thin wispy clouds, the sun with a halo ring
    vec2 sp = vec2(0.58, 0.88);
    col = mix(vec3(0.9, 0.95, 1.0), vec3(0.13, 0.43, 0.82), smoothstep(0.1, 1.0, uv.y));
    float d = length((uv - sp) * vec2(asp, 1.0));
    col += vec3(1.0) * ((1.0 - smoothstep(0.028, 0.035, d)) + 0.5 * exp(-d * 9.0)) + vec3(0.9, 0.95, 1.0) * (1.0 - smoothstep(0.0, 0.012, abs(d - 0.2))) * 0.35;
    vec3 cl = clouds(vec2(p.x * 0.8 + drift, p.y * 6.0), normalize(sp - uv), 0.56, 0.25);
    col = mix(col, vec3(1.0), cl.x * 0.7 * smoothstep(0.35, 0.7, uv.y));
  } else {   // BALI / KELINGKING: big puffy clouds lit from the sun side, glow, light shafts through the gaps
    vec2 sp = th == 1 ? vec2(0.8, 0.85) : vec2(0.78, 0.84);
    col = mix(vec3(0.75, 0.9, 0.98), vec3(0.18, 0.5, 0.88), smoothstep(0.15, 1.0, uv.y));
    if (th == 1) col = mix(col, vec3(0.6, 0.92, 0.95), 0.25 * (1.0 - uv.y));
    col += sunGlow(uv, sp, vec3(1.0, 0.96, 0.85), 0.045, 0.55);
    vec2 sd = normalize(sp - uv);
    vec3 cl = clouds(vec2(p.x * 1.2 + drift, p.y * 2.8), sd, 0.5, 0.16);
    vec3 cl2 = clouds(vec2(p.x * 2.2 + drift * 1.8 + 7.0, p.y * 5.0), sd, 0.56, 0.12);
    float band = smoothstep(0.35, 0.6, uv.y) * (1.0 - smoothstep(0.82, 1.05, uv.y));
    vec3 shade = vec3(0.68, 0.76, 0.88), lit = vec3(1.0, 0.99, 0.96);
    col = mix(col, mix(shade, lit, cl2.y), cl2.x * band * 0.75);
    col = mix(col, mix(shade, lit, cl.y), cl.x * band);
    col += vec3(1.0, 0.95, 0.82) * rays(uv, sp, 1.0 - cl.x) * 0.12;
  }
  gl_FragColor = vec4(col, 1.0);
}`;
  const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(s)); return s; };
  const prog = gl.createProgram(); gl.attachShader(prog, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(prog); gl.useProgram(prog);
  const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const ap = gl.getAttribLocation(prog, 'p'); gl.enableVertexAttribArray(ap); gl.vertexAttribPointer(ap, 2, gl.FLOAT, false, 0, 0);
  const U = {}; for (const k of ['t', 'asp', 'camx', 'camy', 'th', 'glow', 'fl', 'bx']) U[k] = gl.getUniformLocation(prog, k);
  const THEME_ID = { tropic: 0, cliffs: 1, sunset: 2, city: 3, moon: 4, snow: 5, synth: 6, snownight: 12, morning: 7, rain: 8, golden: 9, storm: 10, afterrain: 11 };

  // button
  const b = document.createElement('button');
  b.style.cssText = 'position:fixed;top:6px;left:50%;transform:translateX(-50%);z-index:9999;font:bold 12px monospace;background:#120a24cc;color:#80deea;border:2px solid #80deea;border-radius:8px;padding:4px 10px';
  if (window.SKYFX_BUTTON !== false) document.body.appendChild(b);
  let fps = 0;
  const label = () => b.textContent = 'SKY SHADER ' + (SKYFX.on ? 'ON' : 'OFF') + ' · ' + fps + ' fps';
  const toggle = () => { SKYFX.on = !SKYFX.on; localStorage.setItem(KEY, SKYFX.on ? '1' : '0'); label(); };
  b.onclick = e => { e.stopPropagation(); toggle(); }; addEventListener('keydown', e => { if (e.code === 'KeyK') toggle(); });
  label();

  let game = null, frames = 0, fpsT = performance.now();
  function frame(now) {
    requestAnimationFrame(frame);
    frames++; if (now - fpsT > 500) { fps = Math.round(frames * 1000 / (now - fpsT)); frames = 0; fpsT = now; label(); }
    if (!game) { game = document.getElementById('c') || document.getElementById('gameCanvas') || document.querySelector('canvas');
      if (game) { if (getComputedStyle(game).position === 'static') game.style.position = 'relative'; game.style.zIndex = '1'; game.before(sky); } }
    if (!game) return;
    // which sky: the game can say (Spare Parts Smash: only during the trail), else Throttle Bots' current world
    // it may also hand back { n: theme, frac: how much of the canvas is sky, glow: [r,g,b] }
    let name = null, frac = 1, glow = [0, 0, 0]; try { name = window.SKYFX_THEME ? window.SKYFX_THEME() : trackDef.theme; } catch (e) {}
    if (name && typeof name === 'object') { frac = name.frac || 1; glow = name.glow || glow; name = name.n; }
    const show = SKYFX.on && name != null;
    sky.style.display = show ? 'block' : 'none'; if (!show) return;
    SKYFX.ready = true;
    const g0 = game.getBoundingClientRect(), r = { left: g0.left, top: g0.top, width: g0.width, height: g0.height * frac }, w = Math.max(2, Math.round(r.width * 0.5)), hh = Math.max(2, Math.round(r.height * 0.5));   // half resolution: soft clouds don't need sharp pixels
    if (sky.width !== w || sky.height !== hh) { sky.width = w; sky.height = hh; }
    Object.assign(sky.style, { left: r.left + 'px', top: r.top + 'px', width: r.width + 'px', height: r.height + 'px' });
    gl.viewport(0, 0, w, hh);
    let th = THEME_ID[name] ?? 0, cx = 0; try { cx = (window.SKYFX_CAMX ? SKYFX_CAMX() : cam.x) * 0.00004; } catch (e) {}
    gl.uniform1f(U.t, (now / 1000) % 3000); /* keep the clock small too: big numbers lose precision on phones */ gl.uniform1f(U.asp, r.width / r.height); gl.uniform1f(U.camx, cx); gl.uniform1f(U.camy, 0); gl.uniform1i(U.th, th); gl.uniform3f(U.glow, glow[0], glow[1], glow[2]); const fx = window.SKYFX_FLASH || [0, 0.5]; gl.uniform1f(U.fl, fx[0]); gl.uniform1f(U.bx, fx[1]);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }
  requestAnimationFrame(frame);
})();

// =========================================================
// FX.JS - the shader lab layer (Game-3). Load it LAST in a 2D game's index.html.
// Each frame, the game's own canvas is copied to the graphics card and touched up
// by one shader pass: glow, colour grading, vignette, water shimmer, sun rays, lens fringe.
// The game itself is untouched: its canvas stays underneath for input, just hidden.
//   F = show/hide the FX panel · hold C (or the COMPARE button) = see the original
// =========================================================
(function () {
  const KEY = 'fxlab2_' + location.pathname.split('/').filter(Boolean).slice(-1)[0];   // (v2: glow levels; starts fresh at SOFT)
  const def = { on: true, glow: 1, grade: 0, vig: 1, water: 1, rays: 1, lens: 0, half: 0 };
  let O = Object.assign({}, def); try { Object.assign(O, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) {}
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(O)); } catch (e) {} };
  const GRADES = ['AUTO', 'VIVID', 'WARM', 'COOL', 'CINEMATIC', 'NONE'];

  // the game's canvas: the biggest one on the page
  function findGame() { let best = null; for (const c of document.querySelectorAll('canvas')) if (c !== fx && (!best || c.width * c.height > best.width * best.height)) best = c; return best; }
  const fx = document.createElement('canvas');
  fx.style.cssText = 'position:fixed;pointer-events:none;z-index:2;left:0;top:0';
  const gl = fx.getContext('webgl', { premultipliedAlpha: false, alpha: false, antialias: false });
  if (!gl) { console.warn('FX lab: no WebGL'); return; }

  const VS = 'attribute vec2 p; varying vec2 v; void main(){ v = p * 0.5 + 0.5; gl_Position = vec4(p, 0.0, 1.0); }';
  const FS = `
precision mediump float;
varying vec2 v; uniform sampler2D T; uniform vec2 R; uniform float t;
uniform float uGlow, uVig, uWater, uRays, uLens; uniform int uGrade; uniform vec2 uSun;
float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), f.x), f.y); }
vec3 tex(vec2 u){ return texture2D(T, vec2(u.x, 1.0 - u.y)).rgb; }
float lum(vec3 c){ return dot(c, vec3(0.299, 0.587, 0.114)); }
float waterMask(vec3 c, vec2 u){ return smoothstep(0.06, 0.2, c.b - max(c.r, c.g * 0.92)) * smoothstep(0.62, 0.45, u.y) * step(0.25, c.b); }
void main(){
  vec2 u = v, px = 1.0 / R;
  vec3 c0 = tex(u);
  // WATER: blue areas in the lower part of the screen ripple and sparkle
  float wm = 0.0;
  if (uWater > 0.5) {
    wm = waterMask(c0, u);
    if (wm > 0.01) {
      vec2 d = vec2(sin(u.y * 140.0 + t * 2.6) + n(u * 60.0 + t), cos(u.x * 90.0 - t * 2.0)) * px * 2.2 * wm;
      u += d; c0 = tex(u);
    }
  }
  vec3 c = c0;
  // LENS: colour fringing toward the edges
  if (uLens > 0.5) { vec2 o = (u - 0.5) * px * 6.0 * length(u - 0.5); c.r = tex(u + o).r; c.b = tex(u - o).b; }
  // GLOW: bright and neon things bleed light
  if (uGlow > 0.5) {
    vec3 g = vec3(0.0); float wsum = 0.0;
    for (int i = 0; i < 12; i++) { float a = float(i) * 0.5236; vec2 dir = vec2(cos(a), sin(a));
      for (int k = 1; k <= 2; k++) { vec3 s = tex(u + dir * px * (5.0 * float(k) + 2.0)); float mx = max(s.r, max(s.g, s.b)), sat = mx - min(s.r, min(s.g, s.b));
        float warm = smoothstep(0.1, 0.45, min(s.r, s.g) - s.b);   // yellows and oranges glow much less: they're bright already
        float b = max(0.0, mx - 0.6) * smoothstep(0.25, 0.6, sat) * (1.0 - 0.75 * warm); g += s * b; wsum += 1.0; } }   // saturated brights only: neon, fire, sparks (not white sky)
    c += g / wsum * (uGlow > 1.5 ? 2.4 : 1.15);
  }
  // SUN RAYS: light streaming from the sun across the bright sky
  if (uRays > 0.5) {
    vec2 dir = (uSun - u) / 24.0; vec2 q = u; float acc = 0.0, w = 1.0;
    for (int i = 0; i < 24; i++) { q += dir; vec3 s = tex(q); acc += max(0.0, lum(s) - 0.93) * w; w *= 0.94; }   // only the sun-bright pixels shine
    c += vec3(1.0, 0.93, 0.78) * acc * 0.12 * smoothstep(0.9, 0.0, distance(u, uSun));
  }
  // water sparkle on top
  if (wm > 0.01) { float sp = step(0.985, n(u * vec2(220.0, 90.0) + vec2(t * 1.5, 0.0))) * wm; c += vec3(0.9) * sp; }
  // GRADE
  vec3 tint = vec3(1.0); float sat = 1.0, con = 1.0;
  if (uGrade == 1) { sat = 1.25; con = 1.08; }
  else if (uGrade == 2) { sat = 1.15; con = 1.05; tint = vec3(1.07, 1.0, 0.9); }
  else if (uGrade == 3) { sat = 1.05; con = 1.06; tint = vec3(0.92, 1.0, 1.1); }
  else if (uGrade == 4) { sat = 1.12; con = 1.12; }
  if (uGrade != 5) {
    float L = lum(c); c = mix(vec3(L), c, sat); c = (c - 0.5) * con + 0.5; c *= tint;
    if (uGrade == 4) c = mix(c, c * vec3(0.85, 1.02, 1.12), smoothstep(0.5, 0.0, L)) * mix(vec3(1.0), vec3(1.1, 1.0, 0.86), smoothstep(0.4, 1.0, L));
  }
  // VIGNETTE
  if (uVig > 0.5) c *= mix(1.0, smoothstep(1.05, 0.35, length((v - 0.5) * vec2(1.25, 1.0))), 0.55);
  gl_FragColor = vec4(clamp(c, 0.0, 1.0), 1.0);
}`;
  const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(s)); return s; };
  const prog = gl.createProgram(); gl.attachShader(prog, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(prog); gl.useProgram(prog);
  const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const ap = gl.getAttribLocation(prog, 'p'); gl.enableVertexAttribArray(ap); gl.vertexAttribPointer(ap, 2, gl.FLOAT, false, 0, 0);
  const texId = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, texId);
  for (const [k, val] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, val);
  const U = {}; for (const k of ['T', 'R', 't', 'uGlow', 'uVig', 'uWater', 'uRays', 'uLens', 'uGrade', 'uSun']) U[k] = gl.getUniformLocation(prog, k);

  // Throttle Bots: pick the look (and the sun) from the world you're riding
  const AUTO = { tropic: 1, cliffs: 1, city: 4, sunset: 2, moon: 3, snow: 3 };
  const SUNS = { tropic: [0.78, 0.84], cliffs: [0.8, 0.85], city: [0.3, 0.9], sunset: [0.5, 0.55], moon: [0.12, 0.9], snow: [0.58, 0.88] };
  const theme = () => { try { return typeof trackDef !== 'undefined' && trackDef ? trackDef.theme : null; } catch (e) { return null; } };

  // ---- the panel ----
  const css = document.createElement('style');
  css.textContent = `#fxb{position:fixed;top:6px;left:50%;transform:translateX(-50%);z-index:9999;font:bold 12px monospace;background:#120a24cc;color:#ffd740;border:2px solid #ffd740;border-radius:8px;padding:4px 10px}
  #fxp{position:fixed;top:36px;left:50%;transform:translateX(-50%);z-index:9999;font:12px monospace;background:#0c0618ee;color:#eee;border:2px solid #5a4a7a;border-radius:10px;padding:8px;display:none;min-width:250px}
  #fxp button{display:block;width:100%;margin:3px 0;font:bold 12px monospace;padding:7px;border-radius:6px;border:1px solid #5a4a7a;background:#2a2140;color:#fff;text-align:left}
  #fxp button.on{background:#1b5e20;border-color:#76ff03}#fxp .h{color:#80deea;margin-bottom:4px}`;
  document.head.appendChild(css);
  const btn = document.createElement('button'); btn.id = 'fxb'; document.body.appendChild(btn);
  const panel = document.createElement('div'); panel.id = 'fxp'; document.body.appendChild(panel);
  let compare = false, fps = 0;
  function row(label, on, fn) { const b = document.createElement('button'); b.textContent = label; if (on) b.className = 'on'; b.onclick = e => { e.stopPropagation(); fn(); save(); draw(); }; panel.appendChild(b); }
  function draw() {
    btn.textContent = 'FX ' + (O.on ? 'ON' : 'OFF') + ' · ' + fps + ' fps';
    panel.innerHTML = '<div class="h">SHADER LAB · ' + fps + ' fps</div>';
    row('ALL EFFECTS: ' + (O.on ? 'ON' : 'OFF'), O.on, () => O.on = !O.on);
    row('GLOW: ' + ['OFF', 'SOFT', 'STRONG'][O.glow | 0], O.glow, () => O.glow = ((O.glow | 0) + 1) % 3);
    row('COLOUR: ' + GRADES[O.grade] + (O.grade === 0 ? ' (' + (theme() || 'vivid') + ')' : ''), O.grade !== 5, () => O.grade = (O.grade + 1) % GRADES.length);
    row('VIGNETTE', O.vig, () => O.vig ^= 1);
    row('WATER SHIMMER', O.water, () => O.water ^= 1);
    row('SUN RAYS', O.rays, () => O.rays ^= 1);
    row('LENS FRINGE', O.lens, () => O.lens ^= 1);
    row('HALF RESOLUTION (faster)', O.half, () => O.half ^= 1);
    const c = document.createElement('button'); c.textContent = 'HOLD TO COMPARE (original)';
    const set = v => e => { e.preventDefault(); compare = v; }; c.onpointerdown = set(true); c.onpointerup = c.onpointerleave = c.onpointercancel = set(false); panel.appendChild(c);
  }
  btn.onclick = e => { e.stopPropagation(); panel.style.display = panel.style.display === 'block' ? 'none' : 'block'; };
  addEventListener('keydown', e => { if (e.code === 'KeyF') btn.click(); if (e.code === 'KeyC') compare = true; });
  addEventListener('keyup', e => { if (e.code === 'KeyC') compare = false; });
  draw();

  // ---- every frame ----
  let game = null, frames = 0, fpsT = performance.now();
  function frame(now) {
    requestAnimationFrame(frame);
    frames++; if (now - fpsT > 500) { fps = Math.round(frames * 1000 / (now - fpsT)); frames = 0; fpsT = now; draw(); }
    if (!game || !game.isConnected) { game = findGame(); if (game && !fx.isConnected) game.after(fx); }
    if (!game || !game.width) return;
    const active = O.on && !compare;
    game.style.opacity = active ? '0' : '1'; fx.style.display = active ? 'block' : 'none';
    if (!active) return;
    const r = game.getBoundingClientRect(), k = O.half ? 0.5 : 1;
    const w = Math.max(2, Math.round(game.width * k)), hgt = Math.max(2, Math.round(game.height * k));
    if (fx.width !== w || fx.height !== hgt) { fx.width = w; fx.height = hgt; }
    Object.assign(fx.style, { left: r.left + 'px', top: r.top + 'px', width: r.width + 'px', height: r.height + 'px' });
    gl.viewport(0, 0, w, hgt);
    gl.bindTexture(gl.TEXTURE_2D, texId);
    try { gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, game); } catch (e) { return; }
    const th = theme(), g = O.grade === 0 ? (AUTO[th] || 1) : O.grade, sun = SUNS[th] || [0.78, 0.84];
    gl.uniform1i(U.T, 0); gl.uniform2f(U.R, w, hgt); gl.uniform1f(U.t, now / 1000);
    gl.uniform1f(U.uGlow, O.glow); gl.uniform1f(U.uVig, O.vig); gl.uniform1f(U.uWater, O.water); gl.uniform1f(U.uRays, O.rays); gl.uniform1f(U.uLens, O.lens);
    gl.uniform1i(U.uGrade, g); gl.uniform2f(U.uSun, sun[0], sun[1]);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }
  requestAnimationFrame(frame);
})();

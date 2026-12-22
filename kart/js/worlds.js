// =========================================================
// WORLDS.JS - the moods the circuit can be driven in. The sky is one shader
// dome (ported from the Game-3 shader lab skies): the Milky Way, twinkling stars,
// shooting stars, the Spare Parts Smash synthwave dusk with its striped sun,
// and bright tropical clouds. Each world brings its own lights, fog and scenery:
//   day     - sunny hills and pines
//   night   - MILKY WAY NIGHT: moon sky, headlights, lamp posts, neon edges, a city glowing on the horizon
//   synth   - SYNTHWAVE DUSK (Spare Parts Smash): striped sun, neon grid ground, palm silhouettes, neon peaks
//   coast   - KELINGKING COAST (Throttle Bots): the hills drop into a living sea (the 3D sneak peek's water
//             shader), limestone sea stacks, palms
// =========================================================
import * as THREE from 'three';

export const WORLDS = {
  day: { name: 'Sunny Day', th: 0 },
  night: { name: 'Milky Way Night', th: 1 },
  synth: { name: 'Synthwave Dusk', th: 2 },
  coast: { name: 'Kelingking Coast', th: 3 },
};

// ---------------------------------------------------------------- the sky shader
const SKY_FRAG = `
precision highp float;
varying vec3 vD; uniform float t; uniform int th; uniform vec3 sunD, moonD;
float h(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), f.x), f.y); }
float fbm(vec2 p){ float s = 0.0, a = 0.5; for (int i = 0; i < 5; i++) { s += a * n(p); p = p * 2.03 + vec2(1.7, 9.2); a *= 0.5; } return s; }
vec3 starField(vec2 q, float extra, float bright) {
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
// the Milky Way as a great circle across the dome (no seam), with the lab's colours, nebulae and dust lanes
vec4 milkyWay(vec3 d, vec2 q, vec3 nrm) {
  float across = dot(d, nrm) * 1.6, band = exp(-pow(across * 3.2, 2.0)), core = exp(-pow(across * 7.0, 2.0));
  float dust = fbm(q * 4.0 + vec2(0.0, 3.0)), fine = fbm(q * 13.0), grain = fbm(q * 34.0);
  vec3 c = vec3(0.38, 0.36, 0.6) * band * (0.35 + dust * 0.9) * 0.6 + vec3(0.95, 0.82, 0.6) * core * (0.25 + fine * 0.8) * 0.55
         + vec3(0.8, 0.8, 1.0) * band * smoothstep(0.55, 0.85, grain) * 0.25
         + vec3(0.85, 0.3, 0.55) * band * smoothstep(0.58, 0.8, fbm(q * 2.2 + 11.0)) * 0.35 + vec3(0.2, 0.7, 0.75) * band * smoothstep(0.6, 0.82, fbm(q * 2.6 + 23.0)) * 0.25;
  float lane = smoothstep(0.52, 0.72, fbm(vec2(q.x * 3.0 + q.y, across * 9.0) + 5.0)) * exp(-pow(across * 5.0, 2.0));
  return vec4(c, lane);
}
vec3 shootingStar(vec2 q) {
  float cyc = floor(t / 7.0), ph = fract(t / 7.0) * 7.0; if (ph >= 0.8) return vec3(0.0);
  vec2 s0 = vec2(-0.9 + h(vec2(cyc, 1.0)) * 1.8, -0.9 + h(vec2(cyc, 2.0)) * 1.8), dir = normalize(vec2(1.0, -0.45 + h(vec2(cyc, 4.0))));
  vec2 hd = s0 + dir * ph * 0.7, rel = q - hd; float along = dot(rel, -dir), off = length(rel + dir * along);
  return vec3(1.0, 0.95, 0.85) * exp(-off * 600.0) * (1.0 - smoothstep(0.0, 0.25, along)) * step(0.0, along) * (1.0 - ph / 0.8) * 1.6;
}
void main() {
  vec3 d = normalize(vD);
  float e = d.y;
  vec2 q = d.xz / (1.0 + max(e, 0.02)) * 2.2;          // continuous coordinates over the whole dome
  vec3 col;
  if (th == 1) {            // MILKY WAY NIGHT
    col = mix(vec3(0.05, 0.065, 0.13), vec3(0.006, 0.008, 0.03), smoothstep(0.0, 0.8, e));
    vec4 mw = milkyWay(d, q, normalize(vec3(0.45, 0.42, 0.79)));
    col += mw.rgb; col *= 1.0 - mw.a * 0.7;
    float band = exp(-pow(dot(d, normalize(vec3(0.45, 0.42, 0.79))) * 5.1, 2.0));
    col += starField(q, band * 0.06, 1.0) * smoothstep(-0.02, 0.12, e);
    for (int k = 0; k < 3; k++) { vec2 sp = vec2(-0.8 + h(vec2(float(k), 3.1)) * 1.6, -0.8 + h(vec2(float(k), 7.7)) * 1.6); vec2 dd = q - sp;
      col += vec3(0.9, 0.95, 1.0) * (exp(-length(dd) * 140.0) * 2.0 + (exp(-abs(dd.x) * 400.0) * exp(-abs(dd.y) * 30.0) + exp(-abs(dd.y) * 400.0) * exp(-abs(dd.x) * 30.0)) * 0.5) * (0.75 + 0.25 * sin(t * 1.3 + float(k))); }
    col += shootingStar(q) * smoothstep(0.1, 0.3, e);
    float md = acos(clamp(dot(d, moonD), -1.0, 1.0));
    col += vec3(0.95, 0.96, 1.0) * (1.0 - smoothstep(0.035, 0.04, md)) * (0.85 + 0.15 * n(d.xz * 300.0)) + vec3(0.5, 0.6, 0.9) * exp(-md * 9.0) * 0.25;
    col += vec3(0.55, 0.28, 0.12) * pow(1.0 - clamp(e, 0.0, 1.0), 9.0) * 0.55;   // the city's glow on the horizon
  } else if (th == 2) {     // SYNTHWAVE DUSK (Spare Parts Smash coastal trail)
    float y = 1.0 - clamp(e * 1.15 + 0.05, 0.0, 1.0);
    col = mix(vec3(0.07, 0.024, 0.14), vec3(0.23, 0.06, 0.29), smoothstep(0.0, 0.45, y));
    col = mix(col, vec3(0.66, 0.2, 0.42), smoothstep(0.45, 0.72, y)); col = mix(col, vec3(1.0, 0.48, 0.27), smoothstep(0.72, 0.9, y)); col = mix(col, vec3(1.0, 0.7, 0.28), smoothstep(0.9, 1.0, y));
    float dark = 1.0 - smoothstep(0.35, 0.7, y);
    vec3 nrm = normalize(vec3(-0.3, 0.6, 0.74));
    vec4 mw = milkyWay(d, q, nrm);
    col = col * (1.0 - mw.a * 0.6 * dark) + mw.rgb * dark * 0.95;
    col += starField(q, exp(-pow(dot(d, nrm) * 5.1, 2.0)) * 0.06, dark);
    col += shootingStar(q) * dark;
    // the striped sun, low over the horizon
    vec3 sd = normalize(sunD); float sang = acos(clamp(dot(d, sd), -1.0, 1.0)), R = 0.21;
    float above = e - sd.y;                                     // stripes cut through its lower half
    float stripes = above < 0.0 ? step(0.38 + 0.5 * clamp(-above / R, 0.0, 1.0), fract(-above * 46.0)) : 1.0;
    vec3 sunC = mix(vec3(1.0, 0.2, 0.55), vec3(1.0, 0.86, 0.3), clamp((above + R) / (2.0 * R), 0.0, 1.0));
    col = mix(col, sunC * 1.3, (1.0 - smoothstep(R - 0.004, R, sang)) * stripes);
    col += vec3(1.0, 0.45, 0.4) * exp(-sang * 3.0) * 0.35;
  } else if (th == 3) {     // KELINGKING COAST: deep tropical blue, bright puffy clouds
    col = mix(vec3(0.82, 0.93, 0.97), vec3(0.18, 0.5, 0.88), pow(clamp(e * 1.4 + 0.05, 0.0, 1.0), 0.6));
    vec2 cq = q * 1.3 + vec2(t * 0.006, t * 0.002);
    float dd = fbm(cq * 1.6), d2 = fbm(cq * 1.6 + normalize(sunD.xz) * 0.08);
    float cov = smoothstep(0.52, 0.72, dd) * smoothstep(0.02, 0.2, e), lit = clamp(0.5 + (dd - d2) * 7.0, 0.0, 1.0);
    col = mix(col, mix(vec3(0.72, 0.76, 0.84), vec3(1.0), lit), cov * 0.92);
    float s = max(dot(d, normalize(sunD)), 0.0);
    col += vec3(1.0, 0.92, 0.75) * (pow(s, 900.0) * 4.0 + pow(s, 12.0) * 0.3);
  } else {                  // SUNNY DAY
    float hh = clamp(e * 1.6 + 0.08, 0.0, 1.0);
    col = mix(vec3(0.86, 0.91, 0.96), vec3(0.23, 0.48, 0.84), pow(hh, 0.7));
    vec2 cq = q * 1.1 + vec2(t * 0.005, 0.0);
    float dd = fbm(cq * 1.5), cov = smoothstep(0.6, 0.78, dd) * smoothstep(0.03, 0.25, e);
    col = mix(col, vec3(0.97), cov * 0.75);
    float s = max(dot(d, normalize(sunD)), 0.0);
    col += vec3(1.0, 0.9, 0.7) * (pow(s, 600.0) * 3.0 + pow(s, 8.0) * 0.25);
  }
  gl_FragColor = vec4(col, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

export function makeSky() {
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { t: { value: 0 }, th: { value: 0 }, sunD: { value: new THREE.Vector3(0.45, 0.6, -0.65).normalize() }, moonD: { value: new THREE.Vector3(-0.5, 0.55, 0.65).normalize() } },
    vertexShader: 'varying vec3 vD; void main(){ vD = position; vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_Position = p.xyww; }',
    fragmentShader: SKY_FRAG,
  });
  const m = new THREE.Mesh(new THREE.SphereGeometry(1000, 48, 24), mat);
  m.frustumCulled = false; m.renderOrder = -1;
  return m;
}

// ---------------------------------------------------------------- shared bits
const rnd = (() => { let s = 7; return () => (s = (s * 16807) % 2147483647) / 2147483647; })();
function canvasTex(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; }
const glowTex = canvasTex(64, 64, (g) => { const gr = g.createRadialGradient(32, 32, 1, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.4, 'rgba(255,255,255,0.35)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); });

// ribbon along the track at lateral offsets (for neon edge lines and light pools)
function edgeLine(track, off, y, color, w = 0.16) {
  const S = track.S, n = S.length, pos = [], idx = [];
  for (let i = 0; i <= n; i++) { const p = S[i % n]; for (const o of [off - w / 2, off + w / 2]) { const x = p.x + p.lx * o, z = p.z + p.lz * o; pos.push(x, track._h(x, z) + y, z); } }
  for (let i = 0; i < n; i++) { const a = i * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
  return new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color, toneMapped: false, side: THREE.DoubleSide }));
}

// ---------------------------------------------------------------- build a world
// returns { group, update(dt, t, carPos), lights: {...}, fog, exposure, headlights }
export function buildWorld(key, ctx) {
  const { track, quality, scene } = ctx;
  const W = WORLDS[key] || WORLDS.day;
  const G = new THREE.Group(); G.name = 'world_' + key;
  const H = track.half;
  const cx = track.gx0 + track.nx / 2, cz = track.gz0 + track.nz / 2;
  const hiQ = quality !== 'low';
  const updaters = [];
  const out = { group: G, th: W.th, headlights: key === 'night' || key === 'synth', update: (dt, t, cam) => updaters.forEach(f => f(dt, t, cam)) };

  // ---- lights / fog / exposure ----
  const L = {
    day: { hemi: [0xdfefff, 0x5a7040, 0.9], sun: [0xfff2dd, 2.4], sunD: [0.45, 0.6, -0.65], fog: [0xbfd6ea, 180, 900], exp: 1.0 },
    night: { hemi: [0x5f78bb, 0x0c0c14, 0.32], sun: [0xb8c8ff, 0.55], sunD: [-0.5, 0.55, 0.65], fog: [0x0b1022, 140, 760], exp: 1.15 },
    synth: { hemi: [0xff7ad9, 0x2a0b3a, 0.7], sun: [0xff9a6a, 1.5], sunD: [0.62, 0.1, -0.78], fog: [0x3c1446, 160, 820], exp: 1.05 },
    coast: { hemi: [0xe9f7ff, 0x7a8f5a, 1.0], sun: [0xfff4e0, 2.7], sunD: [-0.45, 0.8, 0.4], fog: [0xcdeef7, 220, 1000], exp: 1.0 },
  }[key] || {};
  Object.assign(out, L);

  // ---- terrain ----
  const coast = key === 'coast', seaY = -7;
  const bx0 = track.gx0, bx1 = track.gx0 + track.nx, bz0 = track.gz0, bz1 = track.gz0 + track.nz;
  const terrH = (x, z) => {
    let hh = track._h(x, z);
    if (coast) { const dx = Math.max(bx0 - x, 0, x - bx1), dz = Math.max(bz0 - z, 0, z - bz1), dd = Math.hypot(dx, dz); hh -= 26 * Math.min(1, Math.pow(Math.max(0, dd - 10) / 160, 1.3)); }
    return hh;
  };
  {
    const size = 1500, seg = hiQ ? 320 : 200;
    const tg = new THREE.PlaneGeometry(size, size, seg, seg); tg.rotateX(-Math.PI / 2);
    const p = tg.attributes.position, col = [];
    const pal = {
      day: [0x5f8f3e, 0x7ea64a, 0x4b7a33], night: [0x22351f, 0x2c4326, 0x1a2a18], synth: [0x1a0b2a, 0x220e36, 0x140824], coast: [0x5a9a3a, 0x7cb04a, 0x4a8a30],
    }[key].map(c => new THREE.Color(c));
    const sand = new THREE.Color(0xe8d3a0);
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i) + cx, z = p.getZ(i) + cz, y = terrH(x, z);
      p.setXYZ(i, x, y - 0.05, z);
      const nn = 0.5 + 0.5 * Math.sin(x * 0.13 + Math.cos(z * 0.11) * 2) * Math.cos(z * 0.07);
      let c = pal[0].clone().lerp(pal[1], nn).lerp(pal[2], Math.max(0, Math.sin(x * 0.031 - z * 0.023)) * 0.5);
      if (coast && y < seaY + 3) c = c.lerp(sand, Math.min(1, (seaY + 3 - y) / 2.5));
      col.push(c.r, c.g, c.b);
    }
    tg.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); tg.computeVertexNormals();
    let mat;
    if (key === 'synth') {
      // neon grid laid over the dark ground (emissive, so it glows at dusk)
      const grid = canvasTex(256, 256, (g, w) => { g.fillStyle = '#000'; g.fillRect(0, 0, w, w); g.strokeStyle = '#ff3fd2'; g.lineWidth = 6; g.strokeRect(0, 0, w, w); g.strokeStyle = '#3fe8ff'; g.lineWidth = 2; g.beginPath(); g.moveTo(w / 2, 0); g.lineTo(w / 2, w); g.moveTo(0, w / 2); g.lineTo(w, w / 2); g.stroke(); });
      grid.repeat.set(size / 12, size / 12);
      tg.setAttribute('uv2', tg.attributes.uv);
      mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, metalness: 0.2, emissive: 0xffffff, emissiveMap: grid, emissiveIntensity: 0.55 });
    } else mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 });
    const terrain = new THREE.Mesh(tg, mat); terrain.receiveShadow = true; G.add(terrain);
  }

  // ---- trees: pines (day / night) or palms (synth silhouettes / coast) ----
  const spots = [];
  { let tries = 0; const want = hiQ ? 650 : 260;
    while (spots.length < want && tries < 24000) { tries++;
      const x = track.gx0 - 150 + rnd() * (track.nx + 300), z = track.gz0 - 150 + rnd() * (track.nz + 300);
      const d = track._d(x, z); if (d.i >= 0 && d.d < H + track.S[d.i].runoff + 7) continue;
      const y = terrH(x, z); if (coast && y < seaY + 1.5) continue;
      spots.push([x, y, z]); } }
  const o = new THREE.Object3D();
  if (key === 'day' || key === 'night') {
    const trunk = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.25, 0.35, 2.4, 6), new THREE.MeshStandardMaterial({ color: key === 'night' ? 0x2a1d12 : 0x5b3d24 }), spots.length);
    const crown = new THREE.InstancedMesh(new THREE.ConeGeometry(2.2, 6, 7), new THREE.MeshStandardMaterial({ color: key === 'night' ? 0x16301a : 0x2f6b34, roughness: 0.9 }), spots.length);
    spots.forEach(([x, y, z], i) => { const s = 0.7 + rnd() * 0.8; o.position.set(x, y + 1.2 * s, z); o.rotation.set(0, rnd() * 6.28, 0); o.scale.set(s, s, s); o.updateMatrix(); trunk.setMatrixAt(i, o.matrix);
      o.position.set(x, y + 4.8 * s, z); o.scale.set(s, s * (0.9 + rnd() * 0.4), s); o.updateMatrix(); crown.setMatrixAt(i, o.matrix); });
    crown.castShadow = hiQ && key === 'day'; G.add(trunk, crown);
  } else {
    const n = Math.round(spots.length * 0.6);
    const trunkG = new THREE.CylinderGeometry(0.18, 0.32, 1, 6); trunkG.translate(0, 0.5, 0);
    const leafG = new THREE.ConeGeometry(0.6, 4.2, 4); leafG.translate(0, 2.1, 0); leafG.rotateZ(-1.9);
    const tm = key === 'synth' ? new THREE.MeshStandardMaterial({ color: 0x12061c, emissive: 0x2a0a3a, flatShading: true }) : new THREE.MeshStandardMaterial({ color: 0x8a6a45, flatShading: true });
    const lm = key === 'synth' ? new THREE.MeshStandardMaterial({ color: 0x14081f, emissive: 0x3a0f4f, flatShading: true, side: THREE.DoubleSide }) : new THREE.MeshStandardMaterial({ color: 0x3f9a3a, flatShading: true, side: THREE.DoubleSide });
    const trunks = new THREE.InstancedMesh(trunkG, tm, n), leaves = new THREE.InstancedMesh(leafG, lm, n * 7);
    let li = 0;
    for (let i = 0; i < n; i++) {
      const [x, y, z] = spots[i], hgt = 6 + rnd() * 6, lean = (rnd() - 0.5) * 0.3;
      o.position.set(x, y, z); o.rotation.set(0, 0, lean); o.scale.set(1, hgt, 1); o.updateMatrix(); trunks.setMatrixAt(i, o.matrix);
      for (let k = 0; k < 7; k++) { o.position.set(x - Math.sin(lean) * hgt, y + hgt * Math.cos(lean), z); o.rotation.set(0, k * Math.PI * 2 / 7 + rnd() * 0.3, 0); o.scale.set(1, 1, 1); o.updateMatrix(); leaves.setMatrixAt(li++, o.matrix); }
    }
    trunks.castShadow = leaves.castShadow = hiQ && key === 'coast'; G.add(trunks, leaves);
  }

  // ---- far scenery ----
  if (key === 'day' || key === 'night') {
    const hillMat = new THREE.MeshStandardMaterial({ color: key === 'night' ? 0x1b2236 : 0x6f8fa8, roughness: 1, flatShading: true });
    for (let i = 0; i < 26; i++) { const a = i / 26 * Math.PI * 2 + rnd() * 0.1, r = 820 + rnd() * 200, hh = 80 + rnd() * 140;
      const hill = new THREE.Mesh(new THREE.ConeGeometry(160 + rnd() * 120, hh, 6), hillMat); hill.position.set(cx + Math.cos(a) * r, hh / 2 - 10, cz + Math.sin(a) * r); G.add(hill); }
  }
  if (key === 'night') {
    // a city skyline glowing on the horizon (the Baltimore-from-the-highway vibe from Throttle Bots), with lit windows
    const win = canvasTex(64, 128, (g, w, h) => { g.fillStyle = '#05060b'; g.fillRect(0, 0, w, h); for (let y = 4; y < h; y += 8) for (let x = 3; x < w; x += 7) if (Math.random() < 0.42) { g.fillStyle = Math.random() < 0.8 ? '#ffd27a' : '#9fd8ff'; g.fillRect(x, y, 3, 4); } });
    const bm = new THREE.MeshStandardMaterial({ color: 0x07080d, emissive: 0xffffff, emissiveMap: win, emissiveIntensity: 1.2 });
    const a0 = 2.3;
    for (let i = 0; i < 70; i++) { const a = a0 + (i / 70) * 1.5 + (rnd() - 0.5) * 0.02, r = 700 + rnd() * 120, hh = 30 + Math.pow(rnd(), 2) * 160, w = 18 + rnd() * 26;
      const b = new THREE.Mesh(new THREE.BoxGeometry(w, hh, w), bm); b.position.set(cx + Math.cos(a) * r, hh / 2 - 6, cz + Math.sin(a) * r); b.lookAt(cx, hh / 2, cz); G.add(b);
      if (rnd() < 0.25) { const blink = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xff3030, depthWrite: false, blending: THREE.AdditiveBlending })); blink.position.set(b.position.x, hh - 4, b.position.z); blink.scale.set(10, 10, 1); G.add(blink); const ph = rnd() * 6; updaters.push((dt, t) => { blink.material.opacity = 0.4 + 0.6 * (Math.sin(t * 2 + ph) > 0.6 ? 1 : 0); }); } }
  }
  if (key === 'synth') {
    // neon wireframe peaks on the horizon
    for (let i = 0; i < 22; i++) { const a = i / 22 * Math.PI * 2 + rnd() * 0.12, r = 760 + rnd() * 180, hh = 90 + rnd() * 170;
      const geo = new THREE.ConeGeometry(150 + rnd() * 110, hh, 5, 3);
      const mtn = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: 0x14061f })); mtn.position.set(cx + Math.cos(a) * r, hh / 2 - 12, cz + Math.sin(a) * r); G.add(mtn);
      const edges = new THREE.LineSegments(new THREE.EdgesGeometry(geo), new THREE.LineBasicMaterial({ color: i % 2 ? 0xff3fd2 : 0x3fe8ff, toneMapped: false })); edges.position.copy(mtn.position); edges.scale.setScalar(1.002); G.add(edges); }
  }
  if (coast) {
    // limestone sea stacks out in the bay (like Kelingking's headlands) + the water shader from the 3D sneak peek
    const stacks = [];
    for (let i = 0; i < 14; i++) {
      const a = rnd() * Math.PI * 2, r = Math.max(track.nx, track.nz) * 0.5 + 140 + rnd() * 220, hh = 25 + rnd() * 55, rr = 8 + rnd() * 14;
      const g = new THREE.CylinderGeometry(rr * 0.55, rr, hh, 7, 4); const pp = g.attributes.position;
      for (let k = 0; k < pp.count; k++) pp.setXYZ(k, pp.getX(k) * (0.8 + rnd() * 0.4), pp.getY(k), pp.getZ(k) * (0.8 + rnd() * 0.4)); g.computeVertexNormals();
      const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: 0xb99a72, roughness: 1, flatShading: true }));
      m.position.set(cx + Math.cos(a) * r, seaY + hh / 2 - 3, cz + Math.sin(a) * r); G.add(m);
      const cap = new THREE.Mesh(new THREE.SphereGeometry(rr * 0.62, 7, 5, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x4f8f34, flatShading: true }));
      cap.position.set(m.position.x, seaY + hh - 3, m.position.z); G.add(cap);
      stacks.push(new THREE.Vector3(m.position.x, m.position.z, rr * 1.05));
    }
    const seaGeo = new THREE.PlaneGeometry(2600, 2600, hiQ ? 220 : 120, hiQ ? 220 : 120); seaGeo.rotateX(-Math.PI / 2);
    const seaMat = new THREE.ShaderMaterial({
      uniforms: { uTime: { value: 0 }, uSun: { value: new THREE.Vector3(...L.sunD).normalize() }, uSkyTop: { value: new THREE.Color(0x2f7fd6) }, uSkyHz: { value: new THREE.Color(0xcdeef7) },
        uDeep: { value: new THREE.Color(0x0a4f8f) }, uShallow: { value: new THREE.Color(0x2fd8d0) }, uStacks: { value: stacks },
        uBox: { value: new THREE.Vector4(bx0, bz0, bx1, bz1) }, uFog: { value: new THREE.Color(L.fog[0]) }, uFogNear: { value: L.fog[1] }, uFogFar: { value: L.fog[2] } },
      vertexShader: `
        uniform float uTime; varying vec3 vW; varying vec3 vN;
        vec3 swell(vec2 p) { float h = 0.0; vec2 d = vec2(0.0);
          vec4 A = vec4(0.55, 0.36, 0.2, 0.12), K = vec4(0.05, 0.08, 0.15, 0.27), S = vec4(0.8, 1.1, 1.5, 2.0);
          vec2 Ds[4]; Ds[0] = normalize(vec2(1.0, 0.35)); Ds[1] = normalize(vec2(0.6, 1.0)); Ds[2] = normalize(vec2(-0.4, 1.0)); Ds[3] = normalize(vec2(1.0, -0.6));
          for (int i = 0; i < 4; i++) { float ph = dot(Ds[i], p) * K[i] + uTime * S[i]; h += A[i] * sin(ph); d += A[i] * K[i] * cos(ph) * Ds[i]; }
          return vec3(h, d); }
        void main() { vec4 w = modelMatrix * vec4(position, 1.0); vec3 s = swell(w.xz); w.y += s.x; vW = w.xyz; vN = normalize(vec3(-s.y, 1.0, -s.z)); gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: `
        uniform float uTime; uniform vec3 uSun, uSkyTop, uSkyHz, uDeep, uShallow, uFog; uniform vec3 uStacks[14]; uniform vec4 uBox;
        uniform float uFogNear, uFogFar; varying vec3 vW; varying vec3 vN;
        float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
        void main() {
          vec2 q = vW.xz * 0.6;
          float n1 = noise(q + vec2(uTime * 0.6, uTime * 0.3)), n2 = noise(q * 2.3 - vec2(uTime * 0.4, -uTime * 0.7));
          vec3 N = normalize(vN + vec3(n1 - 0.5, 0.0, n2 - 0.5) * 0.35), V = normalize(cameraPosition - vW);
          float d = 999.0; for (int i = 0; i < 14; i++) d = min(d, length(vW.xz - uStacks[i].xy) - uStacks[i].z);
          vec2 bd = max(max(uBox.xy - vW.xz, vW.xz - uBox.zw), 0.0); d = min(d, length(bd) - 118.0);   // the island's shore
          float shallow = exp(-max(d, 0.0) / 22.0);
          vec3 body = mix(uDeep, uShallow, shallow * 0.85 + 0.12);
          float fres = 0.02 + 0.98 * pow(1.0 - max(dot(N, V), 0.0), 5.0);
          vec3 R = reflect(-V, N), sky = mix(uSkyHz, uSkyTop, pow(clamp(R.y, 0.0, 1.0), 0.6));
          vec3 col = mix(body, sky, fres);
          col += vec3(1.0, 0.95, 0.85) * (pow(max(dot(R, uSun), 0.0), 260.0) * 4.0 + pow(max(dot(R, uSun), 0.0), 2200.0) * 30.0 * step(0.55, n1));
          float fz = 2.2 + 1.0 * sin(uTime * 1.3 + vW.x * 0.3 + vW.z * 0.2);
          float foam = smoothstep(fz, 0.0, d) * smoothstep(0.35, 0.75, noise(vW.xz * 0.9 + uTime * 0.5)) + smoothstep(0.6, 0.0, d) * 0.8;
          col = mix(col, vec3(0.96, 0.98, 1.0), clamp(foam, 0.0, 1.0));
          col = mix(col, uFog, smoothstep(uFogNear, uFogFar, length(cameraPosition - vW)));
          gl_FragColor = vec4(col, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }` });
    const sea = new THREE.Mesh(seaGeo, seaMat); sea.position.set(cx, seaY, cz); G.add(sea);
    updaters.push((dt, t) => { seaMat.uniforms.uTime.value = t; });
  }

  // ---- track dressing: grandstand (day / coast), lamps + light pools + neon (night / synth) ----
  const gp = track.S[(track.startIndex + track.S.length - 12) % track.S.length];
  if (key === 'day' || key === 'coast') {
    const gs = new THREE.Mesh(new THREE.BoxGeometry(6, 5, 60), new THREE.MeshStandardMaterial({ color: 0x8a9099 }));
    gs.position.set(gp.x - gp.lx * (H + gp.runoff + 8), track._h(gp.x, gp.z) + 2.5, gp.z - gp.lz * (H + gp.runoff + 8)); gs.rotation.y = Math.atan2(gp.tx, gp.tz); gs.castShadow = true; G.add(gs);
  }
  if (key === 'night' || key === 'synth') {
    const neonA = key === 'night' ? 0x4fc3ff : 0xff3fd2, neonB = key === 'night' ? 0x4fc3ff : 0x3fe8ff;
    G.add(edgeLine(track, H + 1.48, 0.06, neonA), edgeLine(track, -H - 1.48, 0.06, neonB));
    // lamp posts every ~50 m on alternating sides, each throwing a pool of light on the road (decals: cheap on phones)
    const S = track.S, step = 25, posts = [];
    for (let i = 0; i < S.length; i += step) { const p = S[i], side = (i / step) % 2 ? 1 : -1, off = side * (H + p.runoff * 0.5 + 1.2); posts.push([p, side, off]); }
    const poleG = new THREE.CylinderGeometry(0.12, 0.16, 9, 6), armG = new THREE.BoxGeometry(0.12, 0.12, 3.2), headG = new THREE.BoxGeometry(0.6, 0.18, 1.0);
    const pm = new THREE.MeshStandardMaterial({ color: 0x2a2e36, metalness: 0.6, roughness: 0.4 });
    const hm = new THREE.MeshBasicMaterial({ color: key === 'night' ? 0xfff1c8 : 0xff9cf0, toneMapped: false });
    const poolM = new THREE.MeshBasicMaterial({ map: glowTex, color: key === 'night' ? 0xffd9a0 : 0xd26bff, transparent: true, opacity: 0.38, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -6 });
    for (const [p, side, off] of posts) {
      const x = p.x + p.lx * off, z = p.z + p.lz * off, y = track._h(x, z);
      const pole = new THREE.Mesh(poleG, pm); pole.position.set(x, y + 4.5, z); G.add(pole);
      const hx = p.x + p.lx * (off - side * 2.6), hz = p.z + p.lz * (off - side * 2.6);
      const arm = new THREE.Mesh(armG, pm); arm.position.set((x + hx) / 2, y + 8.9, (z + hz) / 2); arm.rotation.y = Math.atan2(p.lx, p.lz); G.add(arm);
      const head = new THREE.Mesh(headG, hm); head.position.set(hx, y + 8.8, hz); head.rotation.y = Math.atan2(p.lx, p.lz); G.add(head);
      const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: hm.color, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.7, transparent: true })); halo.position.set(hx, y + 8.6, hz); halo.scale.set(4, 4, 1); G.add(halo);
      const pool = new THREE.Mesh(new THREE.PlaneGeometry(16, 16), poolM); pool.rotation.x = -Math.PI / 2; const px = p.x + p.lx * (off - side * 4.5), pz = p.z + p.lz * (off - side * 4.5); pool.position.set(px, track._h(px, pz) + 0.08, pz); G.add(pool);
    }
  }
  scene.add(G);
  return out;
}

export function disposeWorld(w, scene) {
  if (!w) return;
  scene.remove(w.group);
  w.group.traverse(o => { if (o.geometry) o.geometry.dispose(); const ms = o.material ? (Array.isArray(o.material) ? o.material : [o.material]) : []; for (const m of ms) { for (const k of ['map', 'emissiveMap']) if (m[k] && m[k] !== glowTex) m[k].dispose(); m.dispose(); } });
}

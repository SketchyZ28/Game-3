// =========================================================
// TRACK.JS - the circuit: centre line, elevation, banking, kerbs, grass,
// tyre walls. Everything is baked into a height / distance grid once at
// load, so the physics can ask "what's under this wheel?" very cheaply.
// (no three.js in here: the renderer builds meshes from this data)
// =========================================================
(function (root) {
  'use strict';
  const clamp = (x, a, b) => x < a ? a : x > b ? b : x;
  const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

  // closed Catmull-Rom spline through control points
  function catmull(pts, t) {
    const n = pts.length, i = Math.floor(t) % n, u = t - Math.floor(t);
    const p0 = pts[(i - 1 + n) % n], p1 = pts[i], p2 = pts[(i + 1) % n], p3 = pts[(i + 2) % n];
    const u2 = u * u, u3 = u2 * u;
    const f = (a, b, c, d) => 0.5 * ((2 * b) + (-a + c) * u + (2 * a - 5 * b + 4 * c - d) * u2 + (-a + 3 * b - 3 * c + d) * u3);
    return [f(p0[0], p1[0], p2[0], p3[0]), f(p0[1], p1[1], p2[1], p3[1]), f(p0[2], p1[2], p2[2], p3[2]), f(p0[3], p1[3], p2[3], p3[3]), f(p0[4], p1[4], p2[4], p3[4])];
  }

  // ---- the layouts. Control points: [x, z, elevation m, banking (+ = left side up), runoff m] ----
  const LAYOUTS = {
    steez_ring: {
      name: 'Steez Ring',
      width: 15,                           // road width, m (kart-racer wide)
      pts: [
        [0, -150, 0, 0, 8], [0, -60, 0, 0, 8], [0, 40, 0.5, 0, 8], [4, 120, 1.2, 0, 10],              // start straight
        [30, 175, 1.8, -0.02, 14], [85, 200, 2.0, -0.03, 16], [140, 180, 2.0, -0.02, 14],         // long right sweeper (drift zone)
        [165, 130, 1.5, 0, 10], [160, 80, 1.0, 0, 9],                                              // back down
        [130, 40, 0.5, 0.02, 9], [150, -5, 0.3, -0.02, 9], [185, -25, 0.5, 0, 10],                 // esses
        [215, -70, 1.5, 0.0, 12], [205, -125, 3.0, 0.08, 12], [165, -150, 4.0, 0.12, 12],          // banked left U-turn up the hill
        [120, -130, 4.5, 0.08, 10], [95, -90, 4.0, 0, 9],                                          // over the crest
        [70, -95, 3.0, 0, 14], [55, -150, 2.0, 0, 16], [70, -205, 1.2, -0.03, 18],                 // hairpin right (big runoff)
        [40, -240, 0.6, 0, 14], [0, -225, 0.2, 0, 12],                                             // double apex back onto the straight
      ],
      start: 2,                             // start/finish near this control point
    },
    rhythm_park: {
      name: 'Rhythm Park',
      width: 15,
      // a trials-meets-drift park: rhythm bumps, boost strips, two big banked bowls, whoops, a tabletop jump
      pts: [
        [0, -160, 0, 0, 9], [0, -60, 0, 0, 9], [0, 40, 0, 0, 9], [0, 130, 0, 0, 8],
        [25, 200, 1.0, -0.35, 5], [85, 238, 2.0, -0.72, 4], [150, 218, 2.0, -0.72, 4], [182, 160, 1.5, -0.38, 6],   // banked bowl #1
        [182, 80, 1.0, 0, 9], [180, 0, 0.5, 0, 9], [178, -85, 0, 0, 12],                                          // whoops, then the jump
        [160, -175, 0, 0, 12], [110, -222, 0.5, -0.55, 5], [50, -240, 0.5, -0.65, 4], [8, -215, 0.2, -0.35, 7],   // banked bowl #2
      ],
      start: 1.4,
      features: [
        { type: 'rhythm', from: 0.25, to: 0.95, amp: 1.0, wl: 15 },          // rhythm section on the front straight
        { type: 'boost', from: 2.25, to: 2.45 }, { type: 'boost', from: 2.85, to: 3.05 },   // boost strips into bowl #1
        { type: 'whoops', from: 8.15, to: 8.95, amp: 0.38, wl: 10 },        // whoops down the back straight
        { type: 'table', at: 9.55, h: 2.6, ramp: 15, top: 12, land: 24 },     // tabletop jump
        { type: 'boost', from: 14.35, to: 14.6 },                             // boost out of bowl #2 onto the straight
      ],
    },
  };

  function Track(key) {
    const L = LAYOUTS[key || 'steez_ring'];
    this.name = L.name; this.width = L.width; this.half = L.width / 2;
    const pts = L.pts, n = pts.length;
    // ---- sample the centre line every ~2 m ----
    const raw = [];
    const steps = n * 60;
    for (let k = 0; k < steps; k++) raw.push(catmull(pts, k / 60));
    // re-sample at even spacing
    const cum = [0];
    for (let k = 1; k <= steps; k++) { const a = raw[k - 1], b = raw[k % steps]; cum.push(cum[k - 1] + Math.hypot(b[0] - a[0], b[1] - a[1])); }
    const total = cum[steps], DS = 2, ns = Math.round(total / DS);
    this.length = total;
    const S = [];
    let j = 0;
    for (let i = 0; i < ns; i++) {
      const s = i * total / ns;
      while (cum[j + 1] < s) j++;
      const u = (s - cum[j]) / (cum[j + 1] - cum[j]), a = raw[j], b = raw[(j + 1) % steps];
      S.push({ s, x: a[0] + (b[0] - a[0]) * u, z: a[1] + (b[1] - a[1]) * u, e: a[2] + (b[2] - a[2]) * u, bank: a[3] + (b[3] - a[3]) * u, runoff: a[4] + (b[4] - a[4]) * u });
    }
    for (let i = 0; i < ns; i++) {
      const a = S[(i - 1 + ns) % ns], b = S[(i + 1) % ns];
      const tx = b.x - a.x, tz = b.z - a.z, l = Math.hypot(tx, tz);
      S[i].tx = tx / l; S[i].tz = tz / l;
      S[i].lx = -S[i].tz; S[i].lz = S[i].tx;      // left of the direction of travel... (x left, z fwd: left = (tz, -tx)?)
    }
    // left normal in a y-up world for travel direction (tx, tz): left = (tz, -tx) when +x is "left" of +z.
    for (const p of S) { p.lx = p.tz; p.lz = -p.tx; }
    this.S = S;
    // start position
    const sOf = t => cum[Math.min(steps, Math.round(t * 60))];
    const st = Math.round(sOf(L.start) / total * ns) % ns;
    this.startIndex = st;
    // features: elevation shapes (rhythm bumps, whoops, tabletop jumps) and boost strips
    this.pads = []; this.jumps = [];
    for (const f of L.features || []) {
      if (f.type === 'boost') { this.pads.push([sOf(f.from), sOf(f.to)]); continue; }
      if (f.type === 'rhythm' || f.type === 'whoops') {
        const s0 = sOf(f.from), s1 = sOf(f.to);
        for (const p of S) if (p.s >= s0 && p.s <= s1) { const u = (p.s - s0) / f.wl, taper = Math.min(1, (p.s - s0) / f.wl, (s1 - p.s) / f.wl); p.e += f.amp * 0.5 * (1 - Math.cos(2 * Math.PI * u)) * Math.max(0, taper); p.bump = 1; }
      }
      if (f.type === 'table') {
        const a = sOf(f.at), r0 = a - f.ramp, t1 = a + f.top, l1 = t1 + f.land;
        this.jumps.push([r0, l1]);
        for (const p of S) {
          let add = 0;
          if (p.s >= r0 && p.s < a) add = f.h * Math.pow((p.s - r0) / f.ramp, 1.8);              // kicker: steeper at the lip
          else if (p.s >= a && p.s < t1) add = f.h;                                               // table top
          else if (p.s >= t1 && p.s < l1) add = f.h * 0.5 * (1 + Math.cos(Math.PI * (p.s - t1) / f.land));   // landing down-ramp
          p.e += add;
        }
      }
    }

    // ---- bake the grid ----
    let minx = 1e9, maxx = -1e9, minz = 1e9, maxz = -1e9;
    for (const p of S) { minx = Math.min(minx, p.x); maxx = Math.max(maxx, p.x); minz = Math.min(minz, p.z); maxz = Math.max(maxz, p.z); }
    const M = 70;
    this.gx0 = Math.floor(minx - M); this.gz0 = Math.floor(minz - M);
    this.cell = 1;
    this.nx = Math.ceil(maxx - minx + 2 * M); this.nz = Math.ceil(maxz - minz + 2 * M);
    const N = this.nx * this.nz;
    const dist = new Float32Array(N).fill(1e4), lat = new Float32Array(N), near = new Int32Array(N).fill(-1);
    const R = 40;
    for (let i = 0; i < ns; i++) {
      const p = S[i], q = S[(i + 1) % ns];
      const cx = Math.floor(p.x - this.gx0), cz = Math.floor(p.z - this.gz0);
      for (let dz = -R; dz <= R; dz++) for (let dx = -R; dx <= R; dx++) {
        const ix = cx + dx, iz = cz + dz;
        if (ix < 0 || iz < 0 || ix >= this.nx || iz >= this.nz) continue;
        const wx = this.gx0 + ix, wz = this.gz0 + iz;
        // distance to the segment p-q
        const sx = q.x - p.x, sz = q.z - p.z, L2 = sx * sx + sz * sz;
        let t = L2 ? ((wx - p.x) * sx + (wz - p.z) * sz) / L2 : 0; t = clamp(t, 0, 1);
        const px = p.x + sx * t, pz = p.z + sz * t, d = Math.hypot(wx - px, wz - pz);
        const k = iz * this.nx + ix;
        if (d < dist[k]) { dist[k] = d; near[k] = i; lat[k] = (wx - px) * p.lx + (wz - pz) * p.lz; }
      }
    }
    this.dist = dist; this.near = near; this.lat = lat;
    // heights
    const hgt = new Float32Array(N);
    for (let iz = 0; iz < this.nz; iz++) for (let ix = 0; ix < this.nx; ix++) {
      const k = iz * this.nx + ix, wx = this.gx0 + ix, wz = this.gz0 + iz;
      const terr = this.terrain(wx, wz);
      if (near[k] < 0) { hgt[k] = terr; continue; }
      const p = S[near[k]], d = dist[k];
      const roadH = p.e + p.bank * clamp(lat[k], -this.half - 1.5, this.half + 1.5);
      const edge = this.half + 2, wallD = this.half + p.runoff;
      // flat road, then the runoff blends gently into the hills past the wall
      const runH = roadH + (d > edge ? -0.04 * (d - edge) : 0);
      const w = smooth(wallD + 2, wallD + 26, d);
      hgt[k] = runH * (1 - w) + terr * w;
    }
    this.hgt = hgt;
  }

  Track.prototype.terrain = function (x, z) {
    return 2.2 * Math.sin(x * 0.021 + 1.3) * Math.cos(z * 0.017 - 0.4) + 1.4 * Math.sin(x * 0.047 + z * 0.031) + 0.6 * Math.cos(z * 0.09 + x * 0.013) - 0.5;
  };

  Track.prototype._h = function (x, z) {
    const fx = x - this.gx0, fz = z - this.gz0;
    const ix = Math.floor(fx), iz = Math.floor(fz);
    if (ix < 0 || iz < 0 || ix >= this.nx - 1 || iz >= this.nz - 1) return this.terrain(x, z);
    const u = fx - ix, v = fz - iz, k = iz * this.nx + ix, H = this.hgt, nx = this.nx;
    return (H[k] * (1 - u) + H[k + 1] * u) * (1 - v) + (H[k + nx] * (1 - u) + H[k + nx + 1] * u) * v;
  };
  Track.prototype._d = function (x, z) {
    const ix = Math.round(x - this.gx0), iz = Math.round(z - this.gz0);
    if (ix < 0 || iz < 0 || ix >= this.nx || iz >= this.nz) return { d: 1e4, i: -1, lat: 0 };
    const k = iz * this.nx + ix;
    return { d: this.dist[k], i: this.near[k], lat: this.lat[k] };
  };

  // physics query: height, normal, grip, surface
  Track.prototype.ground = function (x, z) {
    const h = this._h(x, z), e = 0.5;
    const hx = this._h(x + e, z) - this._h(x - e, z), hz = this._h(x, z + e) - this._h(x, z - e);
    const nl = Math.hypot(hx, 2 * e, hz);
    const n = [-hx / nl, 2 * e / nl, -hz / nl];
    const q = this._d(x, z);
    let type = 'grass', mu = 0.68;
    if (q.d < this.half) { type = 'road'; mu = 1; }
    else if (q.d < this.half + 1.4) { type = 'kerb'; mu = 0.96; }
    else if (q.i >= 0 && q.d < this.half + this.S[q.i].runoff - 0.5) { type = 'runoff'; mu = 0.86; }
    return { h, n, mu, type };
  };
  // tyre walls just past the runoff
  Track.prototype.wall = function (x, z) {
    const ix = Math.round(x - this.gx0), iz = Math.round(z - this.gz0);
    if (ix < 1 || iz < 1 || ix >= this.nx - 1 || iz >= this.nz - 1) return null;
    const k = iz * this.nx + ix, i = this.near[k];
    if (i < 0) return { d: 5, gx: 0, gz: 0 };
    const p = this.S[i], wallD = this.half + p.runoff;
    // exact distance to the nearest segment (smoother than the grid)
    const a = this.S[i], b = this.S[(i + 1) % this.S.length], c = this.S[(i - 1 + this.S.length) % this.S.length];
    let best = 1e9, gx = 0, gz = 0;
    for (const [p1, p2] of [[c, a], [a, b]]) {
      const sx = p2.x - p1.x, sz = p2.z - p1.z, L2 = sx * sx + sz * sz;
      let t = ((x - p1.x) * sx + (z - p1.z) * sz) / L2; t = clamp(t, 0, 1);
      const px = p1.x + sx * t, pz = p1.z + sz * t, d = Math.hypot(x - px, z - pz);
      if (d < best) { best = d; gx = (x - px) / (d || 1); gz = (z - pz) / (d || 1); }
    }
    return { d: best - wallD, gx, gz };     // gradient points away from the track
  };

  // on a boost strip? (whole road width, minus a little at the edges)
  Track.prototype.padAt = function (x, z) {
    if (!this.pads.length) return false;
    const q = this._d(x, z); if (q.i < 0 || q.d > this.half - 0.8) return false;
    const s = this.S[q.i].s; return this.pads.some(([a, b]) => s >= a && s <= b);
  };
  // nearest centre-line sample (for laps, resets, the minimap)
  Track.prototype.locate = function (x, z, hint) {
    const S = this.S, n = S.length;
    let best = 1e18, bi = 0;
    if (hint != null && hint >= 0) {
      for (let k = -30; k <= 30; k++) { const i = (hint + k + n) % n, d = (S[i].x - x) ** 2 + (S[i].z - z) ** 2; if (d < best) { best = d; bi = i; } }
      if (best < 900) return bi;
    }
    for (let i = 0; i < n; i++) { const d = (S[i].x - x) ** 2 + (S[i].z - z) ** 2; if (d < best) { best = d; bi = i; } }
    return bi;
  };
  Track.prototype.heading = function (i) { const p = this.S[i]; return Math.atan2(p.tx, p.tz); };

  Track.LAYOUTS = LAYOUTS;
  if (typeof module !== 'undefined' && module.exports) module.exports = Track;
  else root.Track = Track;
})(typeof window !== 'undefined' ? window : globalThis);

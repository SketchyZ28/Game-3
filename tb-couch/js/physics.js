// =========================================================
// PHYSICS.JS - the dirtbike simulation (ported from the tuned
// Spare Parts Smash coastal-trail ride) + the track builder.
// Bikes change the feel through 1-5 star stats:
//   power (acceleration), speed (top speed), grip (traction on
//   rocks/mud, brakes, keeps the front down), handling (how fast
//   you can rotate in the air), suspension (softer landings).
// =========================================================

// Go up by 1 whenever a tuning change makes different lap times possible. Every saved run remembers which one it was
// made with, so old times can be told apart from new ones.
const PHYS = 1;

// ---- track builder: tracks.js describes a course with these pieces ----
function makeTrackBuilder() {
  const pts = [[-600, 0], [0, 0]], surf = ['road'];
  const M = { checkpoints: [], gaps: [], wind: [], lift: [], bridges: [], ponds: [], finish: 0, drop: null, start: 120, signs: [],
    platforms: [], extraSegs: [], jetpacks: [], rings: [], hazards: [], skyCps: [] };
  let x = 0, y = 0;
  const push = (nx, ny, t) => { pts.push([nx, ny]); surf.push(t); };
  const B = {
    pts, surf, M,
    get x() { return x; }, get y() { return y; },
    flat(len, t = 'dirt') { const n = Math.max(1, Math.round(len / 40)); for (let i = 1; i <= n; i++) push(x + len * i / n, y, t); x += len; return B; },
    // smooth S-curve up or down (negative dy = uphill, the screen's y points down)
    slope(len, dy, t = 'dirt') { const n = Math.max(2, Math.round(len / 20)), y0 = y; for (let i = 1; i <= n; i++) { const k = i / n; push(x + len * k, y0 + dy * (1 - Math.cos(Math.PI * k)) / 2, t); } x += len; y = y0 + dy; return B; },
    // kicker: gets steeper towards the lip
    ramp(len, dy, t = 'dirt') { const n = Math.max(2, Math.round(len / 20)), y0 = y; for (let i = 1; i <= n; i++) { const k = i / n; push(x + len * k, y0 + dy * k * k, t); } x += len; y = y0 + dy; return B; },
    hills(len, amp, waves, t = 'dirt', dy = 0) { const n = Math.max(2, Math.round(len / 20)), y0 = y; for (let i = 1; i <= n; i++) { const k = i / n; push(x + len * k, y0 + dy * k - amp * Math.sin(Math.PI * 2 * waves * k), t); } x += len; y = y0 + dy; return B; },   // (dy: the rollers run uphill (−) or downhill (+))
    bumps(len, t = 'rock', dy = 0) { const n = Math.round(len / 34), y0 = y; for (let i = 1; i <= n; i++) push(x + len * i / n, y0 + dy * i / n - (i % 2 ? 7 + (i * 37 % 6) : 0), t); x += len; y = y0 + dy; return B; },
    // a gap with water at the bottom (a waterfall pours into it)
    gap(w, depth, landDy, windy, road) {
      const top = y, g = { x1: x, x2: x + w, top, land: y + landDy, water: top + depth, windy, road };
      M.gaps.push(g);
      if (windy) M.wind.push({ x1: x - 260, x2: x + w + 120, top });
      push(x + 2, top + depth, 'cliff'); push(x + w - 2, top + depth, 'water'); push(x + w, y + landDy, 'cliff');
      x += w; y += landDy; return B;
    },
    bridge(len) { M.bridges.push({ x1: x, x2: x + len }); B.hills(len, -14, 0.5, 'bridge'); return B; },
    cp(v = 0) { M.checkpoints.push({ x: x - 40, y, v }); return B; },   // (v: a rolling restart at this speed, for checkpoints right before a chained jump)
    pos() { return { x, y }; },
    // ---- obstacles: solid shapes you ride over (Trials style); each is also drawn as a prop (see drawProps) ----
    prop(k, pts, t, info = {}) {
      const x0 = x, y0 = y; for (const [px, py] of pts) push(x0 + px, y0 + py, t);
      (M.props = M.props || []).push(Object.assign({ k, x: x0, y: y0, seed: (x0 * 7.3) % 1 }, info));
      const e = pts[pts.length - 1]; x = x0 + e[0]; y = y0 + e[1]; return B;
    },
    tires(cols = 1, rows = 1) { const w = 46 * cols, h = 21 * rows; return B.prop('tires', [[7, -h + 3], [10, -h], [w - 10, -h], [w - 7, -h + 3], [w, 0]], 'tire', { w, h, cols, rows }); },   // (rounded edges: a tire's sidewall gives)
    car(crushed = false) {
      const pts = crushed ? [[9, -26], [14, -30], [176, -32], [180, 0]] : [[9, -26], [14, -30], [30, -35], [58, -38], [80, -64], [132, -66], [152, -42], [186, -36], [190, 0]];
      return B.prop(crushed ? 'crushed' : 'car', pts, 'metal', { w: crushed ? 180 : 190 });
    },
    boulder(r = 40) { const pts = []; for (let i = 1; i <= 14; i++) { const a = Math.PI - Math.PI * i / 14; pts.push([r + r * Math.cos(a), -r * 0.92 * Math.sin(a) * (1 + 0.07 * Math.sin(i * 2.3 + r))]); } pts[pts.length - 1] = [2 * r, 0]; return B.prop('boulder', pts, 'boulder', { r }); },
    pipe(r = 32) {   // a pipe lying across the track: round all the way down, so a wheel meets the curve, not a wall
      const pts = []; for (let i = 0; i <= 16; i++) { const a = Math.PI * 7 / 6 - (Math.PI * 4 / 3) * i / 16; pts.push([r + r * Math.cos(a), -r - r * Math.sin(a)]); } pts.push([2 * r, 0]); return B.prop('pipe', pts, 'pipe', { r }); },
    beam(len = 260, h = 44, plank = 0) { return B.prop('beam', plank ? [[plank, -h], [plank + len, -h], [plank * 2 + len, 0]] : [[7, -h + 3], [10, -h], [len - 3, -h], [len, 0]], 'metal', { w: len + 2 * plank, h, plank }); },   // (plank: a board up onto it, and one down off the far end)
    crate(w = 50, h = 42) { return B.prop('crate', [[6, -h + 3], [9, -h], [w - 2, -h], [w, 0]], 'wood', { w, h }); },
    stump(h = 24) { return B.prop('stump', [[6, -h + 3], [9, -h], [32, -h], [34, 0]], 'wood', { w: 34, h }); },
    logpile(n = 3, plank = 0) {   // a pyramid of logs: the top follows the logs' round tops. plank: a board leaning up onto it, this long
      const d = 30, w = n * d, pts = [];
      if (plank) pts.push([plank + d * 0.5, -d * (0.5 + 0.86 * (n - 1)) - d / 2 + 2]);   // ride the board straight up to the top log
      for (let px = 4; px <= w; px += 4) { if (plank && px <= d * 0.5 + (n - 1) * d * 0.5) continue; let top = 0; for (let r = 0; r < n; r++) for (let i = 0; i < n - r; i++) { const cx = d / 2 + i * d + r * d / 2, cy = -d / 2 - r * d * 0.86, dx = px - cx; if (Math.abs(dx) < d / 2) top = Math.min(top, cy - Math.sqrt(d * d / 4 - dx * dx)); } pts.push([px + plank, top]); }
      pts[pts.length - 1] = [w + plank, 0]; return B.prop('logs', pts, 'wood', { w: w + plank, n, plank });
    },   // where the track has got to (the level editor uses this to know where each piece sits)
    vterm(v) { M.vterm = v; return B; },
    // a ski-jump lander shaped to the flight: (vx, vy) = take-off speed in px per frame (up = negative), hang = frames in the air.
    // It traces the fall with the game's own gravity and wind drag, stays a little under you (clear at the top, closing to 0),
    // meets you at the landing point, then curves out to flat over outLen.
    lander(vx, vy, hang, clear = 160, outLen = 900, t = 'snow', oy = 0, ox = 0, lift = 0, floor = 0) {   // (floor: the ground never comes up higher than this far below the lip)   // (lift: an updraft over the flight cancels this share of gravity)   // (oy, ox: take-off this far above / behind the edge, for the plane)
      const G2 = 0.105 * (M.grav || 1) * (1 - lift), VT = (M.vterm || 34) / 2, x0 = x, y0 = y, path = [];
      (M.lips = M.lips || []).push(x0);
      let px = -ox, py = -oy, sx = vx / 2, sy = vy / 2;
      for (let k = 0; k <= hang; k++) {
        path.push([px, py]);
        for (let u = 0; u < 2; u++) {
          sx *= 0.9995; sy *= 0.9995;
          if (VT) { const v = Math.hypot(sx, sy); if (v > VT) { const kk = 1 - 0.02 * (v - VT) / VT; sx *= kk; sy *= kk; } }
          px += sx; py += sy + G2; sy += G2;
        }
      }
      const RIDE = 34;   // the bike's middle rides about this far above the snow
      push(x0 + 2, y0 + (floor || Math.max(40, clear + RIDE - oy)), 'cliff');   // the edge falls away under the lip
      for (let k = 4; k <= hang; k += 3) { if (path[k][0] < 6) continue; const [a, b2] = path[k], [pa, pb] = path[k - 1], dip = 47 * Math.sin(Math.atan2(b2 - pb, a - pa)), c = clear * Math.pow(1 - k / hang, 2); push(x0 + a, Math.max(y0 + b2 + RIDE + Math.max(0, dip) * (1 - k / hang) + c, floor ? y0 + floor : -1e9), t); }
      const [ex, ey] = path[hang], [qx, qy] = path[hang - 1], sl = (ey - qy) / (ex - qx);
      if (lift) M.lift.push({ x1: x0 - 30, x2: x0 + ex + 40, k: lift, top: y0 - 1400, bot: y0 + ey + 40 });
      const bx = x0 + ex, by = y0 + ey + RIDE, n = Math.max(4, Math.round(outLen / 24));
      for (let i = 1; i <= n; i++) { const u = outLen * i / n; push(bx + u, by + sl * u - sl * u * u / (2 * outLen), t); }
      x = bx + outLen; y = by + sl * outLen / 2; return B;
    },   // a soft top speed in px per frame (wind resistance), for the giant downhills
    airStart(dy, vx, vy = 0) { M.airStart = { dy, vx, vy }; return B; },   // the ride starts this high up, already moving
    // ---- sky route pieces (absolute positions; up = negative y) ----
    // a floating platform you can ride on (with sloped ends so you can't snag the corners)
    platform(px, py, len, t = 'sky') {
      M.platforms.push({ x1: px, x2: px + len, y: py, t });
      const e = (x1, y1, x2, y2, tt) => M.extraSegs.push({ x1, y1, x2, y2, t: tt });
      e(px, py + 22, px + 10, py, t); e(px + 10, py, px + len - 10, py, t); e(px + len - 10, py, px + len, py + 22, t); e(px + len, py + 22, px, py + 22, 'under');
      return B;
    },
    // a climbing tier (absolute position): a floating ledge with a kicker at its far end to launch you UP to the next one
    tier(px, py, len, kickLen = 120, kickH = 45, t = 'tier', water = false) {
      const e = (x1, y1, x2, y2, tt) => M.extraSegs.push({ x1, y1, x2, y2, t: tt });
      const f = px + len - kickLen;
      e(px, py + 22, px + 12, py, t); e(px + 12, py, f, py, water ? 'pond' : t);
      if (water) M.ponds.push({ x1: px + 12, x2: f, y: py, bottom: py + 22, sky: true });   // a water tier: skim it or sink
      let lx = f, ly = py; for (let k = 1; k <= 6; k++) { const u = k / 6, nx = f + kickLen * u, ny = py - kickH * u * u; e(lx, ly, nx, ny, t); lx = nx; ly = ny; }
      e(lx, ly, lx, py + 22, 'under'); e(lx, py + 22, px, py + 22, 'under');
      M.tiers = M.tiers || []; M.tiers.push({ x1: px, x2: px + len, y: py, f, kickH, lip: ly, water });
      return B;
    },
    jetpack(px, py) { M.jetpacks.push({ x: px, y: py }); return B; },
    ring(px, py) { M.rings.push({ x: px, y: py, r: 46 }); return B; },
    hazard(px, py, amp = 60, spd = 0.03) { M.hazards.push({ x: px, y: py, amp, spd, r: 26 }); return B; },
    skyCp(px, py) { M.skyCps.push({ x: px, y: py, sky: true }); return B; },
    // water you can skim across at speed (sink if you're too slow)
    pond(len, depth = 140) { M.ponds.push({ x1: x, x2: x + len, y, bottom: y + depth }); B.flat(len, 'pond'); return B; },
    // wooden steps (rise > 0 = going down): a sharp edge then a flat tread, n times
    stairs(n, rise, run, t = 'stairs') { for (let i = 0; i < n; i++) { push(x + 3, y + rise, t); push(x + run, y + rise, t); x += run; y += rise; } return B; },
    // a log / rock to ride over: a short rounded bump
    log(h = 16, t = 'log') { const w = h * 2.4, n = 8, y0 = y; for (let i = 1; i <= n; i++) { const k = i / n; push(x + w * k, y0 - h * Math.sin(Math.PI * k), t); } x += w; return B; },
    sign(text, sub) { M.signs.push({ x, text, sub }); return B; },
    drop(h, t, grave) { if (grave) M.drop = { x, top: y };   // (grave: the coastal trail's arcade-graveyard ending)
      push(x + 2, y + h, 'cliff'); x += 2; y += h; return B; },
    finish(runout = 900, t = 'dirt') { M.finish = x; B.flat(runout, t); M.end = x; return { pts, surf, M }; }
  };
  return B;
}

// ================= PHYSICS =================
function createSim(track, bike) {
  bike = bike || {};
  const st = k => 0.8 + 0.1 * ((bike[k] || 3) - 1);   // 1..5 stars -> 0.8..1.2
  const PWR = st('power'), TOP = 0.92 + 0.04 * ((bike.speed || 3) - 1), GRIP = st('grip'), HAND = st('handling'), SUSP = st('suspension');
  const T = track, segs = [];
  for (let i = 0; i < T.pts.length - 1; i++) {
    const [x1, y1] = T.pts[i], [x2, y2] = T.pts[i + 1];
    segs.push({ x1, y1, x2, y2, t: T.surf[i], minX: Math.min(x1, x2), maxX: Math.max(x1, x2) });
  }
  for (const e of (T.M.extraSegs || [])) segs.push({ x1: e.x1, y1: e.y1, x2: e.x2, y2: e.y2, t: e.t, sky: true, minX: Math.min(e.x1, e.x2), maxX: Math.max(e.x1, e.x2) });
  const BUCKET = 60, grid = new Map();
  segs.forEach((s, i) => { for (let b = Math.floor((s.minX - 30) / BUCKET); b <= Math.floor((s.maxX + 30) / BUCKET); b++) { if (!grid.has(b)) grid.set(b, []); grid.get(b).push(i); } });
  const near = x => grid.get(Math.floor(x / BUCKET)) || [];
  function groundY(x) {
    let best = Infinity;
    for (const i of near(x)) { const s = segs[i]; if (s.sky || s.x2 - s.x1 < 0.5) continue; if (x >= s.x1 && x <= s.x2) { const k = (x - s.x1) / (s.x2 - s.x1); best = Math.min(best, s.y1 + (s.y2 - s.y1) * k); } }
    return best;
  }
  function closest(px, py) {
    let bd = Infinity, bx = 0, by = 0, bs = null;
    for (const i of near(px)) {
      const s = segs[i], dx = s.x2 - s.x1, dy = s.y2 - s.y1, L = dx * dx + dy * dy;
      let k = L ? ((px - s.x1) * dx + (py - s.y1) * dy) / L : 0; k = Math.max(0, Math.min(1, k));
      const cx = s.x1 + dx * k, cy = s.y1 + dy * k, d = (px - cx) ** 2 + (py - cy) ** 2;
      if (d < bd) { bd = d; bx = cx; by = cy; bs = s; }
    }
    return { d: Math.sqrt(bd), x: bx, y: by, s: bs };
  }

  // per-substep units (2 substeps per 60Hz frame)
  const SUB = 2, VTERM = (track.M.vterm || 34) / 2, G = 0.105 * (track.M.grav || 1), MAXV = 5.4 * TOP, WB = bike.wb || 70, WR = bike.wr || 18;
  const SY = 1 + (WB / 70 - 1) * 0.45, SX = WB / 70;   // a longer bike also sits the rider a little higher
  const FADE = 0.75, F0 = 0.05, FB = 0.5, FA = 0.42, FA2 = 0.3, KP = 0.01, KW = 0.09;
  const BS = 0.045, SHIFT = 18, GL = 0.006;
  const FLIP_BUILD = 1.0;
  const PULL_MAX = 1.05, PULL_RATE = 1 / 180, BRAKE_PITCH = 0.0016;   // 12 o'clock wheelies: how high a held pull can go, how fast it builds, how hard the brake brings the nose down   // holding a lean in the air speeds the spin up to +70% (tune this for flips)   // how far the rider's weight slides fore/aft, and how much direct ground lean torque is left
  const HEAD = { x: -2, y: -62 * SY };   // the rider's weight: a little high, and it slides fore/aft with the lean (the head itself is checked separately)

  // ---------- SUSPENSION ----------
  // Bike frame ("chassis") = two frame points + the rider, held rigid. The wheels hang off it:
  //   rear: a swingarm that pivots on the frame, with a shock (spring + damper)
  //   front: fork legs that slide up the fork tubes along the rake angle, with spring + damper
  // Local coordinates: x forward, y down, origin between the axles at normal ride height (sag).
  const MW = 0.8, MC = 0.8, MH = 1.4;   // wheel, frame point and rider masses
  const ACC = 0.27 * PWR * 1.7;         // (wheels are a smaller share of the weight now, so they push harder)
  const SUS = bike.sus || {};
  const sStar = 0.8 + 0.1 * ((bike.suspension || 3) - 1);
  const TRAVEL_F = (SUS.travelF || (WB > 80 ? 21 : 10)) * sStar, TRAVEL_R = (SUS.travelR || (WB > 80 ? 22 : 9)) * sStar;
  const lvl = (v, d) => (v == null ? d : v);
  const springMul = v => 1 + (v - 5) * 0.12, dampMul = v => 1 + (v - 5) * 0.2;   // tuning levels 1..9, 5 = stock
  const LOAD = (2 * MC + MH) * G / 2;   // weight each end carries
  const kF = 0.8 * LOAD / (0.4 * TRAVEL_F) * springMul(lvl(SUS.springF, 5)), kR = 1.3 * LOAD / (0.4 * TRAVEL_R) * springMul(lvl(SUS.springR, 5));   // the front carries a bit less of the weight
  const dampBase = 0.3 + 0.03 * ((bike.suspension || 3) - 3);
  const cF = 2 * Math.sqrt(kF * 1.2) * dampBase * dampMul(lvl(SUS.dampF, 5)), cR = 2 * Math.sqrt(kR * 1.2) * dampBase * dampMul(lvl(SUS.dampR, 5));
  const AC = 0.3 * WB;   // frame points sit at -AC and +AC
  const CY = -22 * SY;    // ...this high above the axles
  const HEADF = { x: 20 * SX, y: -34 * SY };           // top of the fork tubes (steering head)
  const AXF = { x: WB / 2, y: 0 }, AXR = { x: -WB / 2, y: 0 };
  const PIV = { x: -6 * SX, y: -13 * SY };              // swingarm pivot
  const FD = (() => { const dx = AXF.x - HEADF.x, dy = AXF.y - HEADF.y, L = Math.hypot(dx, dy); return { x: dx / L, y: dy / L, L }; })();
  const F_SAG = FD.L, F_EXT = F_SAG + 0.3 * TRAVEL_F, F_COMP = F_SAG - 0.7 * TRAVEL_F;   // fork length: normal, fully out, fully in
  const SWING = Math.hypot(AXR.x - PIV.x, AXR.y - PIV.y);
  const R_EXT = 0.3 * TRAVEL_R, R_COMP = -0.7 * TRAVEL_R;   // rear axle height vs normal (+ = drooped)
  // ---------- ENGINE + WHEEL SPIN ----------
  // A wheel spinning in the air holds angular momentum. Speeding it up (gas) rotates the bike nose-UP,
  // slowing it (letting off = engine braking, or the brake) rotates it nose-DOWN. Only the CHANGE in
  // wheel speed does it: at the rev limiter, or once the wheel has stopped, there's no more effect.
  const ELEC = bike.style === 'electric';
  const W_LIMIT = MAXV / WR * 1.3;                        // rev limiter (wheel speed, per substep)
  const REV_UP = 0.010 * PWR * (ELEC ? 1.6 : 1);           // how fast the engine spins the rear wheel up in the air
  const ENG_BRAKE = ELEC ? 0.0012 : 0.0035;                // engine braking off the gas (electric minis just coast)
  const WHEEL_BRAKE = 0.03;                               // brake: stops a spinning wheel quickly
  const REACT_R = 0.038 * (bike.style === 'goat' ? 1.25 : 1) * (WR / 19) ** 2, REACT_F = REACT_R * 0.6;   // how much the frame reacts (heavier wheels = more)
  // how well the rear tyre puts the power down on each surface (ice spins up, snow is a little soft)
  const TRACTION = t => t === 'tire' ? 1.05 : t === 'metal' ? 0.6 + 0.2 * GRIP : t === 'boulder' ? 0.6 + 0.25 * GRIP : t === 'wood' ? 0.8 + 0.15 * GRIP : t === 'pipe' ? 0.85 : t === 'rock' ? 0.55 + 0.25 * GRIP : t === 'mud' ? 0.4 + 0.3 * GRIP : t === 'pond' ? 0.35 : t === 'ice' ? 0.22 + 0.12 * GRIP : t === 'snow' ? 0.8 + 0.1 * GRIP : t === 'moon' ? 0.85 + 0.1 * GRIP : 1;
  const lever = x => { const wf = Math.max(0, Math.min(1, (x + AC) / (2 * AC))); return [1 - wf, wf]; };
  const LEV_F = lever(HEADF.x), LEV_R = lever((PIV.x - 10 * SX) / 1);

  const S = {
    T, segs, groundY, closest,
    p: [], kid: false, crashed: 0, crashWhy: '', airF: 0, flipAcc: 0, lastAng: 0, airMax: 0,
    t: 0, started: false, finished: false, faults: 0, flips: 0, bestAir: 0, cpIdx: 0,
    contact: [false, false], normals: [null, null], spin: [0, 0], spinV: [0, 0], wind: 0, inWind: false,
    events: [], speed: 0, gas: 0, lean: 0, body: 0, drive: 0, accS: 0, onSurf: ['dirt', 'dirt'],
    comp: [0.3, 0.3], bottomed: 0, rev: 0, leanHold: 0, leanDir: 0, pull: 0, skim: [false, false], wet: false, sunkF: 0,
    jet: 0, jetOn: false, jetOnPrev: false, jetA: null, zapCd: 0, lastCp: null, skyIdx: 0, ringsGot: new Set()
  };
  // the bike frame's position + direction
  function frame() {
    const Cr = S.p[3], Cf = S.p[4];
    let ux = Cf.x - Cr.x, uy = Cf.y - Cr.y; const L = Math.hypot(ux, uy) || 1; ux /= L; uy /= L;
    const nx = -uy, ny = ux;   // "down" in bike space
    const ox = (Cr.x + Cf.x) / 2 - nx * CY, oy = (Cr.y + Cf.y) / 2 - ny * CY;
    return { ox, oy, ux, uy, nx, ny, toW: (lx, ly) => [ox + ux * lx + nx * ly, oy + uy * lx + ny * ly], toL: (wx, wy) => [(wx - ox) * ux + (wy - oy) * uy, (wx - ox) * nx + (wy - oy) * ny] };
  }
  function place(x, onY) {
    const yR = onY != null ? onY : groundY(x - WB / 2), yF = onY != null ? onY : groundY(x + WB / 2);
    const a = Math.atan2(yF - yR, WB), c = Math.cos(a), s = Math.sin(a);
    const mx = x, my = (yR + yF) / 2 - WR - 1;
    const loc = [[AXR.x, AXR.y, WR, MW], [AXF.x, AXF.y, WR, MW], [HEAD.x, HEAD.y, 13, MH], [-AC, CY, 0, MC], [AC, CY, 0, MC]];
    S.p = loc.map(([lx, ly, r, m]) => { const wx = mx + lx * c - ly * s, wy = my + lx * s + ly * c; return { x: wx, y: wy, px: wx, py: wy, r, m }; });
    S.sticks = [[3, 4], [3, 2], [4, 2]].map(([a, b]) => [a, b, Math.hypot(S.p[a].x - S.p[b].x, S.p[a].y - S.p[b].y)]);
    S.lastAng = angle(); S.flipAcc = 0; S.airF = 0; S.crashed = 0; S.spinV = [0, 0]; S.skim = [false, false]; S.sunkF = 0;
  }
  function angle() { const Cr = S.p[3], Cf = S.p[4]; return Math.atan2(Cf.y - Cr.y, Cf.x - Cr.x); }
  function mid() { const [R, F] = S.p; return { x: (R.x + F.x) / 2, y: (R.y + F.y) / 2 }; }
  function windAt(x, t) {
    for (const w of T.M.wind) if (x > w.x1 && x < w.x2) {
      const g = 0.5 + 0.5 * Math.sin(t * 0.021) * Math.sin(t * 0.0073 + 1);
      return -(0.002 + 0.0055 * Math.max(0, g));   // headwind, per substep
    }
    return 0;
  }
  function respawn() {
    const c = S.lastCp;
    if (c && c.sky) { place(c.x + 40, c.y); S.jet = Math.max(S.jet, JET_MAX * 0.5); }
    else if (!c && T.M.airStart) { place(T.M.start); S.jet = 0; const a = T.M.airStart; S.launch(a.dy, a.vx, a.vy); }   // back out of the plane
    else { place(c ? c.x + 30 : T.M.start); S.jet = 0; if (c && c.v) S.launch(0, c.v); }
    S.events.push({ k: 'respawn' });
  }
  function crash(why) {
    if (S.crashed) return;
    S.crashed = 1; S.crashWhy = why; S.faults++;
    S.events.push({ k: 'crash', why });
  }
  // push a wheel and the frame apart along a direction (an impulse J: momentum stays correct)
  function shove(wheel, lev, dx, dy, J) {
    wheel.x += dx * J / MW; wheel.y += dy * J / MW;
    const Cr = S.p[3], Cf = S.p[4];
    Cr.x -= dx * J * lev[0] / MC; Cr.y -= dy * J * lev[0] / MC;
    Cf.x -= dx * J * lev[1] / MC; Cf.y -= dy * J * lev[1] / MC;
  }
  const INV_F = 1 / MW + (LEV_F[0] ** 2 + LEV_F[1] ** 2) / MC, INV_R = 1 / MW + (LEV_R[0] ** 2 + LEV_R[1] ** 2) / MC;
  // move the wheel so a constraint error C (along dir) becomes zero, sharing it with the frame by mass
  function fix(wheel, lev, inv, dx, dy, C) { shove(wheel, lev, dx, dy, -C / inv); }
  function attachVel(lev) { const Cr = S.p[3], Cf = S.p[4]; return [(Cr.x - Cr.px) * lev[0] + (Cf.x - Cf.px) * lev[1], (Cr.y - Cr.py) * lev[0] + (Cf.y - Cf.py) * lev[1]]; }

  function suspensionForces() {
    const f = frame(), [R, F] = S.p;
    // front: spring pushes the fork leg out along the fork; damper resists sliding speed
    const [hx, hy] = f.toW(HEADF.x, HEADF.y), dx = f.ux * FD.x + f.nx * FD.y, dy = f.uy * FD.x + f.ny * FD.y;
    const sF = (F.x - hx) * dx + (F.y - hy) * dy, av = attachVel(LEV_F);
    const vF = ((F.x - F.px) - av[0]) * dx + ((F.y - F.py) - av[1]) * dy;
    const cmF = F_EXT - sF, deepF = Math.max(0, cmF - 0.7 * TRAVEL_F) / (0.3 * TRAVEL_F);   // last 30% of travel ramps up hard (bottoming resistance)
    const fF = kF * (cmF + 0.1 * TRAVEL_F) * (1 + 3.5 * deepF * deepF) - cF * vF * (vF > 0 ? 1.7 : 0.75) * (1 + 1.5 * deepF);   // vF > 0 = extending (rebound)
    if (fF > 0) shove(F, LEV_F, dx, dy, fF);
    // rear: spring pushes the axle down (in bike space) away from the frame
    const [, lyR] = f.toL(R.x, R.y), avR = attachVel(LEV_R);
    const vR = ((R.x - R.px) - avR[0]) * f.nx + ((R.y - R.py) - avR[1]) * f.ny;
    const cmR = R_EXT - lyR, deepR = Math.max(0, cmR - 0.7 * TRAVEL_R) / (0.3 * TRAVEL_R);
    const fR = kR * (cmR + 0.1 * TRAVEL_R) * (1 + 3.5 * deepR * deepR) - cR * vR * (vR > 0 ? 1.7 : 0.75) * (1 + 1.5 * deepR);
    if (fR > 0) shove(R, LEV_R, f.nx, f.ny, fR);
  }
  function suspensionLimits() {
    const f = frame(), [R, F] = S.p;
    // front wheel stays on the fork line, between fully in and fully out
    const [hx, hy] = f.toW(HEADF.x, HEADF.y), dx = f.ux * FD.x + f.nx * FD.y, dy = f.uy * FD.x + f.ny * FD.y, px = -dy, py = dx;
    const side = (F.x - hx) * px + (F.y - hy) * py; fix(F, LEV_F, INV_F, px, py, side);
    const sF = (F.x - hx) * dx + (F.y - hy) * dy;
    if (sF > F_EXT) fix(F, LEV_F, INV_F, dx, dy, sF - F_EXT);
    else if (sF < F_COMP) { fix(F, LEV_F, INV_F, dx, dy, sF - F_COMP); S.bottomed = 8; S.botF = (S.botF || 0) + 1; }
    S.comp[1] = Math.max(0, Math.min(1, (F_EXT - Math.max(F_COMP, Math.min(F_EXT, sF))) / TRAVEL_F));
    // rear wheel stays on the end of the swingarm, which can only swing so far
    const [pwx, pwy] = f.toW(PIV.x, PIV.y), ex = R.x - pwx, ey = R.y - pwy, d = Math.hypot(ex, ey) || 1;
    fix(R, LEV_R, INV_R, ex / d, ey / d, d - SWING);
    const [, ly] = f.toL(R.x, R.y);
    if (ly > R_EXT) fix(R, LEV_R, INV_R, f.nx, f.ny, ly - R_EXT);
    else if (ly < R_COMP) { fix(R, LEV_R, INV_R, f.nx, f.ny, ly - R_COMP); S.bottomed = 8; S.botR = (S.botR || 0) + 1; }
    S.comp[0] = Math.max(0, Math.min(1, (R_EXT - Math.max(R_COMP, Math.min(R_EXT, ly))) / TRAVEL_R));
  }

  // ---------- JETPACK ----------
  // Grab one and hold GAS in the air to fly. Thrust pushes "up" out of the bike's seat (and a bit
  // forward), so leaning steers where you fly. Fuel runs out; rings top it up.
  const JET_MAX = 300, JET_THRUST = G * 1.5;
  function jetThrust(gas) {
    S.jetOn = false;
    const onGround = S.contact[0] || S.contact[1];
    if (!(S.jet > 0 && gas > 0.1 && !S.crashed && !S.finished && (!onGround || S.lean < -0.5))) return;   // on the ground: lean back + gas to take off
    const f = frame(); let dx = -f.nx * 0.9 + f.ux * 0.45, dy = -f.ny * 0.9 + f.uy * 0.45; const L = Math.hypot(dx, dy); dx /= L; dy /= L;
    // the nozzle doesn't snap to where the bike points: it swings round smoothly (no twitchy steering)
    // ...and it leans partly toward straight up, so the push on the rider's back always has something to pull the bike back to
    const bx = dx * 0.6, by = dy * 0.6 - 0.4, want = Math.atan2(by, bx); if (S.jetA == null || !S.jetOnPrev) S.jetA = want;
    let da = want - S.jetA; while (da > Math.PI) da -= 2 * Math.PI; while (da < -Math.PI) da += 2 * Math.PI;
    S.jetA += da * 0.07; dx = Math.cos(S.jetA); dy = Math.sin(S.jetA);
    // the pack sits on the rider's back, up above the centre of mass: most of the push goes in there, so the bike
    // hangs under it like a pendulum (it wants to stay upright and takes longer to swing round)
    const share = [0.55, 0.55, 2.8, 0.55, 0.55], k = JET_THRUST * gas;
    S.p.forEach((q, i) => { q.x += dx * k * share[i]; q.y += dy * k * share[i]; q.px += (q.x - q.px) * 0.004; q.py += (q.y - q.py) * 0.004; });   // (+ a little air drag)
    // and it steadies the spin a little while you're thrusting (let go of the gas to flip)
    if (!onGround) { const vx = S.p.reduce((s, q) => s + q.x - q.px, 0) / S.p.length, vy = S.p.reduce((s, q) => s + q.y - q.py, 0) / S.p.length;
      for (const q of S.p) { q.px += ((q.x - q.px) - vx) * 0.1; q.py += ((q.y - q.py) - vy) * 0.1; } }
    S.jet = Math.max(0, S.jet - 0.5 * gas); S.jetOn = true;
  }
  function jetEnd() { S.jetOnPrev = S.jetOn; }

  // ---------- WATER ----------
  // Ponds: fast enough and the wheels skim on top (hydroplaning), too slow and they sink in.
  const SKIM_ON = 3.4, SKIM_OFF = 2.8;
  // the pond at x (and, given y, only if you're actually at its height: water tiers float high above other things)
  function pondAt(x, y) { for (const p of T.M.ponds) if (x > p.x1 && x < p.x2 && (y == null || (y > p.y - 90 && y < p.bottom + 40))) return p; return null; }
  function waterForces() {
    S.wet = false;
    for (let i = 0; i < S.p.length; i++) {
      const q = S.p[i], pd = pondAt(q.x, q.y); if (!pd) continue;
      const depth = q.y + (i < 2 ? q.r * 0.4 : 0) - pd.y; if (depth <= 0) continue;
      if (i < 2 && S.skim[i] && depth < q.r * 0.6) continue;   // skimming wheels ride on the surface
      S.wet = true;
      const k = Math.min(1, depth / 24), vx = q.x - q.px, vy = q.y - q.py;
      q.px = q.x - vx * (1 - 0.06 * k); q.py = q.y - vy * (1 - 0.1 * k);       // water drag
      q.y -= G * k * (i === 2 ? 1.15 : (i < 2 ? 0.75 : 0.85));                 // floats a bit, but sinks overall
      const fl = pd.bottom - (q.r || 4); if (q.y > fl) { q.y = fl; q.py = q.y; }   // the bottom of the pond
    }
  }

  function substep(inp) {
    const [R, F, H, Cr, Cf] = S.p;
    const md = mid();
    S.wind = windAt(md.x, S.t); S.inWind = S.wind !== 0;
    let LIFT = 0; if (!S.contact[0] && !S.contact[1]) for (const L of T.M.lift) if (md.x > L.x1 && md.x < L.x2 && md.y > L.top && md.y < L.bot) LIFT = L.k;
    S.inLift = LIFT > 0;
    // integrate (tucked in = leaning forward on the ground: less frontal area, so the wind holds you back a little later)
    const TUCK = 1 + 0.1 * (S.contact[0] && S.contact[1] && S.lean > 0.3 ? S.lean : 0);
    for (const q of S.p) {
      let vx = (q.x - q.px) * 0.9995, vy = (q.y - q.py) * 0.9995;
      if (VTERM) { const vt = VTERM * TUCK, v = Math.hypot(vx, vy); if (v > vt) { const k = 1 - 0.02 * (v - vt) / vt; vx *= k; vy *= k; } }   // wind resistance at huge speed
      q.px = q.x; q.py = q.y;
      q.x += vx + S.wind * (q === H ? 1.6 : 1); q.y += vy + G * (1 - LIFT);   // (an updraft holds you up)
    }
    waterForces();
    jetThrust(S.crashed || S.finished ? 0 : inp.gas); jetEnd();
    const alive = !S.crashed && !S.finished;
    S.brakeIn = alive ? inp.brake : 0;
    const gas = alive ? inp.gas : 0, brake = alive ? inp.brake : 0, lean = alive ? inp.lean : 0;
    const air = !S.contact[0] && !S.contact[1];
    // angular control: lean steers how fast the bike rotates
    {
      let mt = 0, cx = 0, cy = 0; for (const q of S.p) { mt += q.m; cx += q.x * q.m; cy += q.y * q.m; } cx /= mt; cy /= mt;
      const ax = Cf.x - Cr.x, ay = Cf.y - Cr.y, L = Math.hypot(ax, ay);
      const w = (ax * ((Cf.y - Cf.py) - (Cr.y - Cr.py)) - ay * ((Cf.x - Cf.px) - (Cr.x - Cr.px))) / (L * L);
      S.leanHold = air && Math.abs(lean) > 0.6 && Math.sign(lean) === Math.sign(S.leanDir || lean) ? S.leanHold + 1 : 0; S.leanDir = lean;   // holding a lean in the air builds spin
      let target = null, gain = 0;
      // body english: on the ground the robot shifts its own weight against a wheelie or a nose-dive, like a real rider
      let body = lean;
      if (!air && alive && !S.kid) {
        const sl = Math.atan2(groundY(md.x + 30) - groundY(md.x - 30), 60);
        if (isFinite(sl)) {
          let err = sl - angle(); while (err > Math.PI) err -= 2 * Math.PI; while (err < -Math.PI) err += 2 * Math.PI;
          const e = Math.abs(err) < 0.2 ? 0 : err - Math.sign(err) * 0.2;
          body = lean + Math.max(-0.3, Math.min(0.3, e * 1.2)) * (1 - Math.abs(lean));   // a subtle helper: holding the front down is your job
        }
      }
      S.body += (body - S.body) * BS;
      if (Math.abs(body) > 0.05) { target = body * (air ? 0.042 * HAND * (1 + FLIP_BUILD * Math.min(1, S.leanHold / 45)) : GL); gain = air ? 0.036 * HAND : 0.026; }   // in the air lean is a softer push, so throttle / brake effects still show
      else if (S.kid && alive) {
        // kid mode: gently line the bike up with the ground below
        const gx = md.x, sl = Math.atan2(groundY(gx + 30) - groundY(gx - 30), 60);
        const want = isFinite(sl) ? sl * (air ? 0.7 : 1) : 0;
        let err = want - angle(); while (err > Math.PI) err -= 2 * Math.PI; while (err < -Math.PI) err += 2 * Math.PI;
        target = Math.max(-0.03, Math.min(0.03, err * 0.06)); gain = air ? 0.06 : 0.02;
      }
      let dw = target !== null ? (target - w) * gain : 0;
      // throttle torque lifts the front end (gravity pulls it back down); a fresh stab of gas pops it; leaning back adds to it
      if (alive && gas && S.contact[0]) {
        const sl = Math.atan2(groundY(md.x + 30) - groundY(md.x - 30), 60), up = isFinite(sl) ? sl - angle() : 0;
        const fade = Math.max(0, Math.min(1, 1 - up / FADE));   // past the balance point the throttle stops lifting it further
        // how high the front wants to ride: gas, how hard you're accelerating, and where your weight is
        const wb = -S.body;   // +1 = weight all the way back, -1 = all the way forward
        // holding full gas + sitting way back keeps pulling the nose higher (the 12 o'clock wheelie)
        const want = Math.max(0, Math.min(1.55, gas * (F0 + FB * wb + S.accS * (FA + FA2 * wb) * PWR / GRIP) + S.pull * PULL_MAX * gas));
        const high = up > 1.0 ? 0.35 : 1;   // way up high the bike balances on its own weight: gravity (and the brake) decide
        if (want > 0.02 || up > 0.02) dw += (-(want - up) * KP - w * KW) * (up > want ? 0.5 : 1) * high;   // (positive w = nose going down)
      }
      { const wheelieing = S.contact[0] && !S.contact[1] && alive;
        if (wheelieing && gas > 0.7 && lean < -0.5) S.pull = Math.min(1, S.pull + PULL_RATE); else S.pull = Math.max(0, S.pull - PULL_RATE * 3);
        if (wheelieing && brake) dw += brake * BRAKE_PITCH;   // rear brake on a wheelie: the nose comes down
      }
      // a heavy bike: rotation settles on its own unless you're steering it
      dw -= w * (air ? (Math.abs(lean) < 0.05 ? 0.006 : 0) : (Math.abs(lean) < 0.05 ? 0.03 : 0.02));
      if (S.kid && alive && !air) { const a = angle(), gs = Math.atan2(groundY(md.x + 30) - groundY(md.x - 30), 60); if (Math.abs(a - gs) > 0.9) dw = ((gs - a) * 0.05 - w) * 0.2; }
      // wheels in the air: engine / engine braking / brake change their spin, and the frame reacts the other way
      if (!S.contact[0]) {
        const w0 = S.spinV[0]; let w1 = w0;
        if (gas) w1 = Math.min(W_LIMIT, w1 + REV_UP * gas);
        else if (w1 > 0) w1 = Math.max(0, w1 - ENG_BRAKE);
        if (brake && w1 > 0) w1 = Math.max(0, w1 - WHEEL_BRAKE * brake);
        S.spinV[0] = w1; dw -= (w1 - w0) * REACT_R;   // (dw > 0 = nose down)
        S.rev = w1 / W_LIMIT;
      }
      if (!S.contact[1]) {
        const w0 = S.spinV[1]; let w1 = w0 > 0 ? Math.max(0, w0 - 0.0004) : w0;
        if (brake && w1 > 0) w1 = Math.max(0, w1 - WHEEL_BRAKE * brake);
        S.spinV[1] = w1; dw -= (w1 - w0) * REACT_F;
      }
      S.accS += (Math.min(1, S.drive / ACC) - S.accS) * 0.05; S.drive = 0;
      if (dw) {
        for (const q of S.p) { const rx = q.x - cx, ry = q.y - cy; q.px -= -ry * dw; q.py -= rx * dw; }
      }
    }
    // suspension springs, then the rigid frame + suspension geometry
    suspensionForces();
    {
      const hx = HEAD.x + S.body * SHIFT, hy = HEAD.y + Math.abs(S.body) * 5;   // lean forward/back slides the weight over the bike (and crouches a bit)
      S.sticks[1][2] = Math.hypot(hx + AC, hy - CY); S.sticks[2][2] = Math.hypot(hx - AC, hy - CY);
    }
    for (let it = 0; it < 6; it++) {
      for (const [a, b, len] of S.sticks) {
        const A = S.p[a], B = S.p[b], dx = B.x - A.x, dy = B.y - A.y, d = Math.hypot(dx, dy) || 1e-6;
        const diff = (d - len) / d * (b === 2 ? 0.55 : 1), wa = B.m / (A.m + B.m), wb = A.m / (A.m + B.m);
        A.x += dx * diff * wa; A.y += dy * diff * wa; B.x -= dx * diff * wb; B.y -= dy * diff * wb;
      }
      suspensionLimits();
    }
    // wheels vs ground
    for (let i = 0; i < 2; i++) {
      const q = S.p[i], c = closest(q.x, q.y), hadC = S.contact[i];
      S.contact[i] = false;
      if (c.s && c.s.t === 'pond') {
        const vh = Math.abs(q.x - q.px);
        const was = S.skim[i]; S.skim[i] = vh > (S.skim[i] ? SKIM_OFF : SKIM_ON);
        if (!S.skim[i] && was && !S.sinkEv) { S.sinkEv = 1; S.events.push({ k: 'sink', x: q.x }); }
        if (!S.skim[i]) { S.spin[i] += S.spinV[i]; continue; }   // too slow: the water doesn't hold you up
      } else S.skim[i] = false;
      if (c.s && c.d < q.r + 1.5) {
        let nx = (q.x - c.x) / (c.d || 1), ny = (q.y - c.y) / (c.d || 1);
        if (c.d < 1e-3) { nx = 0; ny = -1; }
        if (c.d < q.r) { q.x = c.x + nx * q.r; q.y = c.y + ny * q.r; }
        S.contact[i] = true; S.normals[i] = [nx, ny]; S.onSurf[i] = c.s.t;
        let vx = q.x - q.px, vy = q.y - q.py;
        const vn = vx * nx + vy * ny, tx = -ny, ty = nx;
        let vt = vx * tx + vy * ty;
        let vnOut = vn < 0 ? -vn * 0.05 : vn;
        // stone skipping: hit the water fast and flat and it throws you back up (a softer skip each time)
        if (c.s.t === 'pond' && !hadC && vn < -1.1 && vt > 4 && Math.abs(vn) < vt * 0.8) {   // (only coming down out of the air)
          const up = Math.min(-vn * 0.72, 2.8);
          vnOut = up;
          if (!S.skipCd) {
            // the whole bike kicks back off the water (not just the wheel, or the suspension just soaks it up)
            for (const p of S.p) if (p.y - p.py > -up) p.py = p.y + up;
            S.skipCd = 14; S.skips = (S.skips || 0) + 1; S.events.push({ k: 'skip', x: q.x, n: S.skips });
          }
        }
        if (i === 0 && gas) { if (vt < MAXV) { const v0 = vt; vt = Math.min(MAXV, vt + ACC * gas * TRACTION(c.s.t)); S.drive += vt - v0; } }
        if (c.s.t === 'pond') { vt *= i === 1 ? 0.993 : 0.996; if (!S.splashF) { S.splashF = 1; S.events.push({ k: 'splash', x: q.x, big: Math.abs(vn) > 1.5 }); } }
        const slick = c.s.t === 'ice' ? 0.2 + 0.1 * GRIP : (c.s.t === 'snow' ? 0.75 + 0.1 * GRIP : 1);   // ice: the brakes barely bite
        if (brake) vt *= 1 - 0.12 * brake * GRIP * slick;
        else if (!(i === 0 && gas)) vt *= c.s.t === 'road' || c.s.t === 'hwy' ? 0.9992 : (c.s.t === 'ice' ? 0.9997 : (c.s.t === 'snow' ? 0.997 : 0.998));
        // engine braking off the gas... except way past the engine's own top speed (a giant drop): then it's clutch in and coast, no over-revving
        if (i === 0 && !gas && !brake && vt > 0.5 && vt < MAXV * 1.1) vt -= ENG_BRAKE * 0.5;
        if (i === 0) S.rev = Math.min(1, Math.abs(vt / q.r) / W_LIMIT + (gas ? 0.08 : 0));
        vx = nx * vnOut + tx * vt; vy = ny * vnOut + ty * vt;
        q.px = q.x - vx; q.py = q.y - vy;
        S.spinV[i] = vt / q.r;
      } else if (i === 0) {
        // (spin in the air is handled with the engine above)
      }
      S.spin[i] += S.spinV[i];
    }
    // head / body hitting the ground = crash
    {
      const c = closest(H.x, H.y);
      if (c.s && c.d < H.r) {
        if (S.kid || !alive) { const nx = (H.x - c.x) / (c.d || 1), ny = (H.y - c.y) / (c.d || 1); H.x = c.x + nx * H.r; H.y = c.y + ny * H.r; H.px = H.x; H.py = H.y; }
        else crash(c.s.t === 'pond' ? 'water' : 'head');
      }
    }
  }

  function step(inp) {
    inp = { ...inp, gas: +inp.gas || 0, brake: +inp.brake || 0, lean: +inp.lean || 0 };   // a missing control reads as 'not pressed', never NaN
    S.events.length = 0;
    S.gas = inp.gas; S.lean = inp.lean;
    if (!S.started && (inp.gas || Math.abs(inp.lean) > 0.3)) S.started = true;
    if (S.started && !S.finished) S.t++;
    if (inp.reset && !S.crashed && !S.finished) { S.faults++; respawn(); return S; }
    for (let k = 0; k < SUB; k++) substep(inp);
    const [R, F, H] = S.p, md = mid();
    // the rider's actual head (above the weight point, moving with the body lean) hitting the ground = crash
    if (!S.kid && !S.crashed && !S.finished) {
      const fr = frame(), [hx, hy] = fr.toW(2 + S.body * 14, -58 * SY - 15), ch = closest(hx, hy);
      if (ch.s && ch.d < 10) crash('head');
    }
    S.speed = Math.hypot(md.x - (R.px + F.px) / 2, md.y - (R.py + F.py) / 2) * SUB;
    // water
    for (const g of T.M.gaps) if (md.x > g.x1 - 20 && md.x < g.x2 + 20 && Math.min(R.y, F.y) > g.water - 70) { crash('water'); break; }
    if (!S.crashed && !S.finished) {
      const ph = pondAt(H.x, H.y); if (ph && H.y > ph.y + 2) crash('water');   // head went under
      const pr = pondAt(R.x, R.y); S.sunkF = pr && R.y > pr.y + 26 && S.speed < 2 ? S.sunkF + 1 : 0;
      if (pr && pr.sky) { S.sunkF = 0; S.sinkSky = !S.skim[0] && S.speed < SKIM_OFF ? (S.sinkSky || 0) + 1 : 0; if (S.sinkSky > 45) { S.sinkSky = 0; crash('water'); } }   // a water tier is shallow: too slow and you sink through it
      if (S.sunkF > 50) crash('water');   // stuck at the bottom
    }
    if (!pondAt(R.x, R.y) && !pondAt(F.x, F.y)) { S.splashF = 0; S.sinkEv = 0; if (S.contact[0] || S.contact[1]) S.skips = 0; }
    if (S.skipCd) S.skipCd--;
    // air time + flips
    const a = angle(); let da = a - S.lastAng; while (da > Math.PI) da -= 2 * Math.PI; while (da < -Math.PI) da += 2 * Math.PI; S.lastAng = a;
    const air = !S.contact[0] && !S.contact[1];
    if (air && !S.crashed) { S.airF++; S.flipAcc += da; }
    else {
      if (S.airF > 0 && !S.crashed) {
        const n = Math.floor((Math.abs(S.flipAcc) + 0.9) / (Math.PI * 2));
        if (n > 0) { S.flips += n; S.events.push({ k: 'flip', n, back: S.flipAcc < 0 }); }
        // landing grade: how well the bike matched the slope it landed on
        if (S.airF > 30) {
          const wi = S.contact[0] ? 0 : 1, wq = S.p[wi], nn = S.normals[wi];
          const g1 = groundY(wq.x - 25), g2 = groundY(wq.x + 25), onMain = isFinite(g1) && isFinite(g2) && Math.abs((g1 + g2) / 2 - wq.y) < 70;
          if (nn || onMain) { const slopeA = onMain ? Math.atan2(g2 - g1, 50) : Math.atan2(nn[0], -nn[1]); let d = a - slopeA;   // the ground's slope around the wheel (corners give odd normals) while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI;
            S.events.push({ k: 'land', d: Math.abs(d), nose: d > 0, f: S.airF, both: S.contact[0] && S.contact[1] }); }
        }
        if (S.airF > 36) { S.bestAir = Math.max(S.bestAir, S.airF); S.events.push({ k: 'air', f: S.airF }); }
      }
      S.airF = 0; S.flipAcc = 0;
    }
    // jetpack pickups, fuel rings, saw drones
    if (!S.crashed && !S.finished) {
      const near2 = (p, r) => S.p.some(q => (q.x - p.x) ** 2 + (q.y - p.y) ** 2 < r * r);
      for (const j of T.M.jetpacks) if (S.jet < JET_MAX - 20 && near2(j, 70)) { const had = S.jet > 0; S.jet = JET_MAX; S.events.push({ k: 'jetpack', had }); }
      T.M.rings.forEach((r, i) => { if (!S.ringsGot.has(i) && near2(r, r.r)) { S.ringsGot.add(i); S.jet = Math.min(JET_MAX, S.jet + 130); S.events.push({ k: 'ring' }); } });
      // storm clouds: fly into one and it zaps you (knocks you down, costs fuel) but doesn't crash you
      if (S.zapCd > 0) S.zapCd--;
      else for (const hz of T.M.hazards) { const hy = hz.y + Math.sin(S.t * hz.spd) * hz.amp; if (S.p.some((q, i) => (q.x - hz.x) ** 2 + (q.y - hy) ** 2 < (hz.r + (i < 2 ? q.r * 0.8 : 10)) ** 2)) {
        S.zapCd = 45; S.jet = Math.max(0, S.jet - 80); for (const q of S.p) { q.py -= 2.2; q.px += 0.6; } S.events.push({ k: 'zap' }); break; } }
    }
    // checkpoints / finish
    const cps = T.M.checkpoints;
    while (S.cpIdx < cps.length && md.x > cps[S.cpIdx].x && !S.crashed) {
      S.cpIdx++; S.events.push({ k: 'cp', n: S.cpIdx });
      if (md.y > groundY(md.x) - 220) S.lastCp = cps[S.cpIdx - 1];   // flying high over it doesn't move your restart point down
    }
    const sk = T.M.skyCps;
    while (S.skyIdx < sk.length && md.x > sk[S.skyIdx].x + 120) S.skyIdx++;   // skipped
    if (S.skyIdx < sk.length && !S.crashed) { const c = sk[S.skyIdx]; if (md.x > c.x && md.y < c.y + 30 && md.y > c.y - 200) { S.skyIdx++; S.lastCp = c; S.events.push({ k: 'cp', n: 'SKY' }); } }
    if (!S.finished && !S.crashed && md.x > T.M.finish && (T.M.finishY == null || md.y < T.M.finishY + 40)) { S.finished = true; S.events.push({ k: 'finish' }); }
    if (S.bottomed > 0) S.bottomed--;
    if (S.crashed) { S.crashed++; if (S.crashed > 80) respawn(); }
    return S;
  }
  S.wb = WB; S.wr = WR; S.SY = SY; S.frame = frame; S.geo = { HEADF, PIV, FD, CY, F_EXT, F_COMP, TRAVEL_F, TRAVEL_R }; S.pondAt = pondAt; S.JET_MAX = JET_MAX; S.place = place; S.step = step; S.angle = angle; S.mid = mid; S.respawn = respawn;
  // start in mid-air (the cargo plane drop): lift the bike dy and give it a speed in px per frame
  S.launch = (dy, vx, vy = 0) => { for (const q of S.p) { q.y -= dy; q.px = q.x - vx / SUB; q.py = q.y - vy / SUB; } S.started = true; S.events.push({ k: 'launch' }); };
  S.restart = () => { S.t = 0; S.started = false; S.finished = false; S.faults = 0; S.flips = 0; S.bestAir = 0; S.cpIdx = 0; place(T.M.start); };
  place(T.M.start);
  return S;
}


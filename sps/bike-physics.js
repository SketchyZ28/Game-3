// =========================================================
// BIKE-PHYSICS.JS - the dirtbike simulation, shared with THROTTLE BOTS
// (SketchyZ28/Game-2, js/physics.js, build 2026-12-20j): suspension
// (swingarm + shock, sliding forks), engine torque in the air, flip
// build-up, 12 o'clock wheelies held on the rear brake, landing grades,
// and traction per surface (rock, mud, ice, snow, moon...).
// Bikes are { power, speed, grip, handling, suspension } stars (1-5), wb, wr, style.
//   const sim = window.Game.BikePhysics.createSim(track, bike); sim.step({ gas, brake, lean, reset });
// Load BEFORE trail.js.
// =========================================================
window.Game = window.Game || {};
window.Game.BikePhysics = (function () {
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  function createSim(track, bike) {
    bike = bike || {};
    const st = k => 0.8 + 0.1 * ((bike[k] || 3) - 1);   // 1..5 stars -> 0.8..1.2
    const PWR = st('power'), TOP = 0.92 + 0.04 * ((bike.speed || 3) - 1), GRIP = st('grip'), HAND = st('handling'), SUSP = st('suspension');
    const T = track, segs = [];
    for (const k of ['checkpoints', 'gaps', 'wind', 'ponds', 'platforms', 'extraSegs', 'jetpacks', 'rings', 'hazards', 'skyCps']) T.M[k] = T.M[k] || [];
    for (let i = 0; i < T.pts.length - 1; i++) {
      const [x1, y1] = T.pts[i], [x2, y2] = T.pts[i + 1];
      segs.push({ x1, y1, x2, y2, t: T.surf[i], minX: Math.min(x1, x2), maxX: Math.max(x1, x2) });
    }
    for (const e of (T.M.extraSegs || [])) segs.push({ x1: e.x1, y1: e.y1, x2: e.x2, y2: e.y2, t: e.t, sky: true, minX: Math.min(e.x1, e.x2), maxX: Math.max(e.x1, e.x2) });
    // Spare Parts Smash: extra polylines (the coastal trail's secret ledge) are LAYER segments: you can ride on them,
    // groundY(x, y) finds them when you're above them, and bonking one from below doesn't crash you
    (T.extra || []).forEach(L => { for (let i = 0; i < L.pts.length - 1; i++) { const [x1, y1] = L.pts[i], [x2, y2] = L.pts[i + 1]; segs.push({ x1, y1, x2, y2, t: L.surf[i], layer: 1, minX: Math.min(x1, x2), maxX: Math.max(x1, x2) }); } });
    const BUCKET = 60, grid = new Map();
    segs.forEach((s, i) => { for (let b = Math.floor((s.minX - 30) / BUCKET); b <= Math.floor((s.maxX + 30) / BUCKET); b++) { if (!grid.has(b)) grid.set(b, []); grid.get(b).push(i); } });
    const near = x => grid.get(Math.floor(x / BUCKET)) || [];
    // groundY(x): the main trail. groundY(x, y): the first surface at or below height y (so a ledge counts when you're on it)
    function groundY(x, y) {
      let main = Infinity, under = Infinity;
      for (const i of near(x)) {
        const s = segs[i]; if (s.sky || s.x2 - s.x1 < 0.5) continue;
        if (x >= s.x1 && x <= s.x2) { const v = s.y1 + (s.y2 - s.y1) * (x - s.x1) / (s.x2 - s.x1); if (!s.layer) main = Math.min(main, v); if (y !== undefined && v >= y - 6) under = Math.min(under, v); }
      }
      return y === undefined || under === Infinity ? main : under;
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
    const SUB = 2, G = 0.105 * (track.M.grav || 1), MAXV = 5.4 * TOP, WB = bike.wb || 70, WR = bike.wr || 18;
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
    const TRACTION = t => t === 'rock' ? 0.55 + 0.25 * GRIP : t === 'mud' ? 0.4 + 0.3 * GRIP : t === 'pond' ? 0.35 : t === 'ice' ? 0.22 + 0.12 * GRIP : t === 'snow' ? 0.8 + 0.1 * GRIP : t === 'moon' ? 0.85 + 0.1 * GRIP : 1;
    const lever = x => { const wf = Math.max(0, Math.min(1, (x + AC) / (2 * AC))); return [1 - wf, wf]; };
    const LEV_F = lever(HEADF.x), LEV_R = lever((PIV.x - 10 * SX) / 1);

    const S = {
      T, segs, groundY, closest,
      p: [], kid: false, crashed: 0, crashWhy: '', airF: 0, flipAcc: 0, lastAng: 0, airMax: 0,
      t: 0, started: false, finished: false, faults: 0, flips: 0, bestAir: 0, cpIdx: 0,
      contact: [false, false], normals: [null, null], spin: [0, 0], spinV: [0, 0], wind: 0, inWind: false,
      events: [], speed: 0, gas: 0, lean: 0, body: 0, drive: 0, accS: 0, onSurf: ['dirt', 'dirt'],
      comp: [0.3, 0.3], bottomed: 0, rev: 0, leanHold: 0, leanDir: 0, pull: 0, skim: [false, false], wet: false, sunkF: 0,
      jet: 0, jetOn: false, lastCp: null, skyIdx: 0, ringsGot: new Set()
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
      else { place(c ? c.x + 30 : T.M.start); S.jet = 0; }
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
      for (const q of S.p) { q.x += dx * JET_THRUST * gas; q.y += dy * JET_THRUST * gas; q.px += (q.x - q.px) * 0.004; q.py += (q.y - q.py) * 0.004; }   // (+ a little air drag)
      S.jet = Math.max(0, S.jet - 0.5 * gas); S.jetOn = true;
    }

    // ---------- WATER ----------
    // Ponds: fast enough and the wheels skim on top (hydroplaning), too slow and they sink in.
    const SKIM_ON = 3.4, SKIM_OFF = 2.8;
    function pondAt(x) { for (const p of T.M.ponds) if (x > p.x1 && x < p.x2) return p; return null; }
    function waterForces() {
      S.wet = false;
      for (let i = 0; i < S.p.length; i++) {
        const q = S.p[i], pd = pondAt(q.x); if (!pd) continue;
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
      // integrate
      for (const q of S.p) {
        const vx = (q.x - q.px) * 0.9995, vy = (q.y - q.py) * 0.9995;
        q.px = q.x; q.py = q.y;
        q.x += vx + S.wind * (q === H ? 1.6 : 1); q.y += vy + G;
      }
      waterForces();
      jetThrust(S.crashed || S.finished ? 0 : inp.gas);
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
          const sl = Math.atan2(groundY(md.x + 30, md.y) - groundY(md.x - 30, md.y), 60);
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
          const gx = md.x, sl = Math.atan2(groundY(gx + 30, md.y) - groundY(gx - 30, md.y), 60);
          const want = isFinite(sl) ? sl * (air ? 0.7 : 1) : 0;
          let err = want - angle(); while (err > Math.PI) err -= 2 * Math.PI; while (err < -Math.PI) err += 2 * Math.PI;
          target = Math.max(-0.03, Math.min(0.03, err * 0.06)); gain = air ? 0.06 : 0.02;
        }
        let dw = target !== null ? (target - w) * gain : 0;
        // throttle torque lifts the front end (gravity pulls it back down); a fresh stab of gas pops it; leaning back adds to it
        if (alive && gas && S.contact[0]) {
          const sl = Math.atan2(groundY(md.x + 30, md.y) - groundY(md.x - 30, md.y), 60), up = isFinite(sl) ? sl - angle() : 0;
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
        if (S.kid && alive && !air) { const a = angle(), gs = Math.atan2(groundY(md.x + 30, md.y) - groundY(md.x - 30, md.y), 60); if (Math.abs(a - gs) > 0.9) dw = ((gs - a) * 0.05 - w) * 0.2; }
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
        const q = S.p[i], c = closest(q.x, q.y);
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
          const vnOut = vn < 0 ? -vn * 0.05 : vn;
          if (i === 0 && gas) { if (vt < MAXV) { const v0 = vt; vt = Math.min(MAXV, vt + ACC * gas * TRACTION(c.s.t)); S.drive += vt - v0; } }
          if (c.s.t === 'pond') { vt *= i === 1 ? 0.993 : 0.996; if (!S.splashF) { S.splashF = 1; S.events.push({ k: 'splash', x: q.x, big: Math.abs(vn) > 1.5 }); } }
          const slick = c.s.t === 'ice' ? 0.2 + 0.1 * GRIP : (c.s.t === 'snow' ? 0.75 + 0.1 * GRIP : 1);   // ice: the brakes barely bite
          if (brake) vt *= 1 - 0.12 * brake * GRIP * slick;
          else if (!(i === 0 && gas)) vt *= c.s.t === 'road' || c.s.t === 'hwy' ? 0.9992 : (c.s.t === 'ice' ? 0.9997 : (c.s.t === 'snow' ? 0.997 : 0.998));
          if (i === 0 && !gas && !brake && vt > 0.5) vt -= ENG_BRAKE * 0.5;   // engine braking on the ground (a little)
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
          if (S.kid || !alive || c.s.layer) { const nx = (H.x - c.x) / (c.d || 1), ny = (H.y - c.y) / (c.d || 1); H.x = c.x + nx * H.r; H.y = c.y + ny * H.r; H.px = H.x; H.py = H.y; }
          else crash(c.s.t === 'pond' ? 'water' : 'head');
        }
      }
    }

    function step(inp) {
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
        if (ch.s && ch.d < 10 && !ch.s.layer) crash('head');
      }
      S.speed = Math.hypot(md.x - (R.px + F.px) / 2, md.y - (R.py + F.py) / 2) * SUB;
      // water
      for (const g of T.M.gaps) if (md.x > g.x1 - 20 && md.x < g.x2 + 20 && Math.min(R.y, F.y) > g.water - 70) { crash('water'); break; }
      if (!S.crashed && !S.finished) {
        const ph = pondAt(H.x); if (ph && H.y > ph.y + 2) crash('water');   // head went under
        const pr = pondAt(R.x); S.sunkF = pr && R.y > pr.y + 26 && S.speed < 2 ? S.sunkF + 1 : 0;
        if (S.sunkF > 50) crash('water');   // stuck at the bottom
      }
      if (!pondAt(R.x) && !pondAt(F.x)) { S.splashF = 0; S.sinkEv = 0; }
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
            const g1 = groundY(wq.x - 25, wq.y - 30), g2 = groundY(wq.x + 25, wq.y - 30), onMain = isFinite(g1) && isFinite(g2) && Math.abs((g1 + g2) / 2 - wq.y) < 70;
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
        for (const hz of T.M.hazards) { const hy = hz.y + Math.sin(S.t * hz.spd) * hz.amp; if (S.p.some((q, i) => (q.x - hz.x) ** 2 + (q.y - hy) ** 2 < (hz.r + (i < 2 ? q.r * 0.8 : 10)) ** 2)) { crash('saw'); break; } }
      }
      // checkpoints / finish
      const cps = T.M.checkpoints;
      while (S.cpIdx < cps.length && md.x > cps[S.cpIdx].x && !S.crashed) {
        S.cpIdx++; S.events.push({ k: 'cp', n: S.cpIdx });
        if (md.y > groundY(md.x, md.y - 40) - 220) S.lastCp = cps[S.cpIdx - 1];   // flying high over it doesn't move your restart point down
      }
      const sk = T.M.skyCps;
      while (S.skyIdx < sk.length && md.x > sk[S.skyIdx].x + 120) S.skyIdx++;   // skipped
      if (S.skyIdx < sk.length && !S.crashed) { const c = sk[S.skyIdx]; if (md.x > c.x && md.y < c.y + 30 && md.y > c.y - 200) { S.skyIdx++; S.lastCp = c; S.events.push({ k: 'cp', n: 'SKY' }); } }
      if (!S.finished && !S.crashed && md.x > T.M.finish) { S.finished = true; S.events.push({ k: 'finish' }); }
      if (S.bottomed > 0) S.bottomed--;
      if (S.crashed) { S.crashed++; if (S.crashed > 80) respawn(); }
      return S;
    }
    S.wb = WB; S.wr = WR; S.SY = SY; S.frame = frame; S.geo = { HEADF, PIV, FD, CY, F_EXT, F_COMP, TRAVEL_F, TRAVEL_R }; S.pondAt = pondAt; S.JET_MAX = JET_MAX; S.place = place; S.step = step; S.angle = angle; S.mid = mid; S.respawn = respawn; S.crash = crash;
    S.restart = () => { S.t = 0; S.started = false; S.finished = false; S.faults = 0; S.flips = 0; S.bestAir = 0; S.cpIdx = 0; S.lastCp = null; S.skyIdx = 0; place(T.M.start); };
    place(T.M.start);
    return S;
  }

  // the bikes (same stats as Throttle Bots)
  const BIKES = {
    scrapper: { id: 'scrapper', name: 'SCRAPPER 125', style: 'std', wb: 94, wr: 19, power: 3, speed: 3, grip: 3, handling: 3, suspension: 3 },
    rocket: { id: 'rocket', name: 'ROCKET 450', style: 'rocket', wb: 98, wr: 19, power: 5, speed: 5, grip: 2, handling: 2, suspension: 2 },
    goat: { id: 'goat', name: 'MOUNTAIN GOAT', style: 'goat', wb: 92, wr: 20, power: 4, speed: 2, grip: 5, handling: 3, suspension: 4 },
    trailking: { id: 'trailking', name: 'TRAIL KING 250', style: 'std', wb: 96, wr: 19, power: 3, speed: 3, grip: 4, handling: 4, suspension: 5 },
    zip: { id: 'zip', name: 'ZIP MX', style: 'electric', wb: 72, wr: 16, power: 2, speed: 2, grip: 3, handling: 5, suspension: 3 }
  };
  return { createSim, BIKES };
})();

// =========================================================
// PHYSICS.JS - SteezKart vehicle simulation (no three.js needed, runs headless too)
//
// Rigid body + 4 wheels at a fixed 360 Hz (6 substeps per 60 Hz frame), the
// same fixed-substep approach as Throttle Bots.
//
//  * Suspension: spring + damper per corner (separate bump/rebound damping),
//    bump stops, anti-roll bars, real travel limits.
//  * Front steering GEOMETRY: each front wheel turns about a real kingpin axis
//    (KPI + caster + scrub radius + mechanical trail). Turning that axis swings
//    the hub DOWN, so steering lifts the car (steering jacking), and the vertical
//    load acting off the axis pushes the wheels back toward centre.
//  * Steering is a little dynamic system (inertia + damping). The tyre forces
//    (incl. pneumatic trail) and the jacking load make a real torque about each
//    kingpin. Your hands are a servo with a stiffness; loosen it (stick near
//    centre) and the front wheels self-steer into a drift = natural counter-steer.
//    That same torque drives controller rumble / the feedback meter.
//  * Tyres: combined-slip "magic formula"-style curve with load sensitivity and
//    relaxation length (stable at low speed, holds still on slopes).
//  * Drivetrain: torque curve, 5-speed auto (or manual), welded rear diff (drift),
//    clutch slip at launch, engine braking, brakes, handbrake.
//  * Arcade layer (optional): drift charge -> mini-turbo boost, like a kart racer.
//
// Body frame: x = LEFT, y = UP, z = FORWARD (matches the car model).  World: y up.
// =========================================================
(function (root) {
  'use strict';
  // ---------- tiny vector / quaternion helpers ----------
  const V = {
    add: (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]],
    sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
    mul: (a, s) => [a[0] * s, a[1] * s, a[2] * s],
    dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
    cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
    len: a => Math.hypot(a[0], a[1], a[2]),
    norm: a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; },
    madd: (a, b, s) => [a[0] + b[0] * s, a[1] + b[1] * s, a[2] + b[2] * s],
  };
  const Q = {
    mul: (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1],
                    a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0],
                    a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3],
                    a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]],
    rot: (q, v) => {   // rotate v by unit quaternion q = [x,y,z,w]
      const [x, y, z, w] = q, tx = 2 * (y * v[2] - z * v[1]), ty = 2 * (z * v[0] - x * v[2]), tz = 2 * (x * v[1] - y * v[0]);
      return [v[0] + w * tx + (y * tz - z * ty), v[1] + w * ty + (z * tx - x * tz), v[2] + w * tz + (x * ty - y * tx)];
    },
    inv: q => [-q[0], -q[1], -q[2], q[3]],
    axis: (ax, ang) => { const s = Math.sin(ang / 2); return [ax[0] * s, ax[1] * s, ax[2] * s, Math.cos(ang / 2)]; },
    norm: q => { const l = Math.hypot(q[0], q[1], q[2], q[3]) || 1; return [q[0] / l, q[1] / l, q[2] / l, q[3] / l]; },
  };
  // rotate vector v about unit axis k by angle a (Rodrigues)
  function rotAxis(v, k, a) {
    const c = Math.cos(a), s = Math.sin(a), kv = V.cross(k, v), kd = V.dot(k, v) * (1 - c);
    return [v[0] * c + kv[0] * s + k[0] * kd, v[1] * c + kv[1] * s + k[1] * kd, v[2] * c + kv[2] * s + k[2] * kd];
  }
  const clamp = (x, a, b) => x < a ? a : x > b ? b : x;
  const G = 9.81;
  function lut(t, x) { if (x <= t[0][0]) return t[0][1]; for (let i = 1; i < t.length; i++) if (x <= t[i][0]) { const a = t[i - 1], b = t[i]; return a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0]); } return t[t.length - 1][1]; }

  // ---------- default car: SteezKart ----------
  const DEFAULT = {
    mass: 1150,
    inertia: [1450, 1550, 470],                 // about body x (pitch), y (yaw), z (roll), kg m^2
    yawInertia: 1900,                          // kg m^2: more = calmer at speed but slower to rotate (overrides inertia[1])
    com: [0, 0.445, 0.06],                                             // centre of mass in model coordinates (model origin on the ground)
    wheelbase: 2.54,                           // axle to axle, m (grows equally front and rear about the middle)
    trackWF: 1.787, trackWR: 1.675,              // track width front / rear (front wider, like the Camaro; matches the v18 body), tyre centre to tyre centre, m (sets the hubs' side positions)
    tyreDF: 0.6532, tyreDR: 0.6612,                // tyre diameter front / rear, m (hub height = half of it)
    tyreWF: 0.245, tyreWR: 0.255,              // tyre width, m (looks only; grip is muF / muR)
    wheels: [                                  // hub positions in the model at static ride height
      { pos: [0.80, 0.34, 1.13], r: 0.34, front: true, side: 1 },
      { pos: [-0.80, 0.34, 1.13], r: 0.34, front: true, side: -1 },
      { pos: [0.83, 0.37, -1.12], r: 0.37, front: false, side: 1 },
      { pos: [-0.83, 0.37, -1.12], r: 0.37, front: false, side: -1 },
    ],
    // suspension
    freqF: 1.9, freqR: 2.0,                    // ride frequencies, Hz
    zetaBump: 0.32, zetaReb: 0.55,             // damping ratios
    bump: 0.09, droop: 0.11,                   // travel from static, m
    arbF: 16000, arbR: 13000,                  // anti-roll bar rate, N/m of difference
    // steering geometry (front)
    kpi: 14 * Math.PI / 180, caster: 8 * Math.PI / 180,
    scrub: 0.055,                              // kingpin ground point inboard of the contact patch, m
    trail: 0.040,                              // kingpin ground point ahead of the contact patch, m
    maxSteer: 60 * Math.PI / 180,              // road-wheel lock (drift-car angle kit)
    ackermann: 0.25,                           // 0 = parallel, 1 = full Ackermann (low: big lock wants near-parallel)
    steerJ: 6.0,                               // steering inertia about the kingpins (road-wheel referred), kg m^2
    steerDamp: 120,                            // N m s/rad
    handK: 5200, handKLoose: 700,              // driver's hands: stiff when steering, loose when the stick is centred
    handC: 260,
    // alignment (static), per axle. camber: negative = top of the tyre leans in. toe: + = toe-in (per wheel)
    camberF: -3.0 * Math.PI / 180, camberR: -0.8 * Math.PI / 180,
    toeF: -0.10 * Math.PI / 180, toeR: 0.15 * Math.PI / 180,
    camberGainF: -0.55, camberGainR: -0.35,    // rad per m of bump (more negative as the spring compresses)
    camberThrust: 0.55,                        // sideways push per rad of lean, x load
    // tyres
    muF: 1.16, muR: 1.18,                      // peak grip front / rear (rears are wider)
    slipPeak: 0.11, alphaPeak: 0.13,           // long. slip ratio / tan(slip angle) at the peak
    shapeC: 1.35,                              // (legacy) curve shape; slideGrip below sets it
    slideGrip: 0.85,                           // dynamic friction: grip while sliding as a share of the peak (static) grip
    alphaPeakF: 0.13, alphaPeakR: 0.145,       // tan(slip angle) at the peak, per axle (0.13 = 7.4 deg, AC Camaro ~0.19 = 11 deg)
    loadSens: 0.10, fz0: 3000,
    relaxX: 0.22, relaxY: 0.36,                // relaxation lengths, m
    pneuTrail: 0.035,                          // pneumatic trail at small slip, m
    rollRes: 0.012,
    wheelI: [1.1, 1.1, 1.4, 1.4],
    // tyre temperatures (two nodes per tyre: surface + core). Grip vs surface temp from the Extra Steez Camaro's
    // VDC semi-slick curve in Assetto Corsa: a bit down cold, flat 60-160 C, falling off when overheated.
    thermal: true, ambient: 24,
    tempCurve: [[0, 0.96], [20, 0.98], [40, 0.99], [60, 1.0], [160, 1.0], [180, 0.99], [200, 0.98], [220, 0.96], [250, 0.93], [300, 0.86]],
    heatFriction: 0.045,                       // share of sliding power that heats the tread (AC FRICTION_K ~0.03-0.04)
    heatRolling: 0.004, surfCap: 170, coreCap: 2200, surfToCore: 9, coolAir: 11, coreCool: 2.5,
    // suspension geometry ("nodes"). 'generic' = the simple sliding-pillar corners (roll centres on the road).
    suspF: 'generic',                          // 'generic' | 'strut'  (MacPherson strut, like an E46 front)
    suspR: 'generic',                          // 'generic' | 'solid'  (solid axle, torque arm + panhard bar)
    linkForces: true,                          // forces through the links: roll-centre jacking, anti-dive, anti-squat
    // strut, front view, metres from the hub centre (u = outboard, v = up). The strut axis is the kingpin,
    // so it follows the KPI + scrub settings; these set where along it the top mount and ball joint sit.
    strutTopV: 0.52, bjV: -0.19,               // strut top mount height / lower ball joint height
    lcaU: -0.40, lcaV: -0.16,                  // lower control arm inner pivot (inboard, height)
    antiDiveF: 0.10,                           // share of braking pitch the front links hold up (0..1)
    bumpSteerF: 0.0,                           // rad of toe-in per m of bump (+ = toe-in on bump)
    // solid rear axle
    panhardH: 0.36,                            // panhard bar centre height above the road = rear roll centre, m
    panhardAng: 0.0,                           // static bar angle, rad (+ = body end higher)
    panhardLen: 1.15, panhardBody: -1,         // bar length; which side bolts to the body (-1 right, +1 left)
    springTrackR: 0.68,                        // spring spacing on the axle / wheel track (less = less roll stiffness)
    taLen: 1.20,                               // torque arm length, axle to front mount, m
    lcaAngR: 0.03,                             // rear lower control arm angle, rad (+ = front end higher)
    rollSteerR: 0.05,                          // rad of axle steer per rad of axle roll (+ = roll understeer)
    // differential: 'welded' | 'lsd' (clutch type, like AC: lock = preload + power/coast x input torque) | 'open'
    diff: 'lsd', diffPower: 0.65, diffCoast: 0.45, diffPreload: 60,
    // drivetrain (rear-wheel drive)
    torque: [[800, 230], [1500, 300], [2500, 370], [3500, 410], [4500, 430], [5500, 420], [6500, 390], [7300, 340], [7600, 0]],
    idle: 900, redline: 7300, launchRpm: 3200,
    gears: [3.10, 2.20, 1.65, 1.30, 1.04], reverse: 3.0, final: 4.10, eff: 0.88,
    upRpm: 6900, downRpm: 3100, shiftTime: 0.16,
    engBrake: 55,                              // N m at the crank off throttle
    brakeTotal: 7200, brakeBias: 0.64,         // N m all four wheels together; share on the front
    handbrake: 3200,                           // N m: e-brake strength (rear axle)
    hbClutch: true,                            // pulling the e-brake past 30% also clutches in (no drive), like a hydro e-brake
    cdA: 0.78, clA: 0.55,                      // drag / downforce area x coefficient
    aeroRear: 0.65,                            // share of the downforce on the rear axle (the wing)
    finK: 3.5,                                 // fins / wing end plates: weathervane yaw moment, m^3 (x 0.5 rho v^2 x sin(slide))
    aeroYawDamp: 18,                           // N m s per (m/s): air resisting rotation, grows with speed
    // arcade
    boost: true,
    counterAssist: 1.0,                       // pad/phone: auto counter-steer into a slide (0 = off). Wheels get none.
    spinAssist: 0.6,                           // pad/phone: yaw damping once you're past spinStart of slide
    spinStart: 0.30,                           // rad: where the spin catch starts (up to ~1.57 = 90 deg for backies)
    assistLead: 0.34,                          // s: how far ahead the counter-steer assist looks
    airLean: 5500,                             // N m of lean torque in the air (stick up/down or W/S)
    airAssist: 0.8,                            // pad/phone: self-righting + yaw hold in the air (0 = off)
    tricks: true,                              // in the air: a fresh e-brake / trick press spins a 360; land it straight = boost
    trickTime: 0.8,                            // s for one 360
    swingAssist: 0.5,                          // pad/phone: pulls the car back around out of a backie (0 = off)
    padSteerRate: 3.2,                         // pad/phone: road-wheel rad/s at a standstill, slower at speed
    speedSens: 0,                              // pad/phone: old speed-based lock cut (m/s where it's ~halved), 0 = off
    gyro: 0.5,                                 // pad/phone: RC-drift-car style yaw gyro (0 = off, 1 = strong, up to 2)
    gyroK: 0.30,                               // s: counter-steer (rad) per rad/s of rotation beyond what the stick asks for
    padLockSlip: 1.15,                         // pad/phone: in grip driving, don't steer past this x the front tyres' peak slip angle (0 = off). Lets go when drifting.
    slipLimit: 7.5,                            // pad/phone: rear wheels can spin at most this much faster than the road (m/s). 0 = off
  };

  // ---------- MacPherson strut kinematics, front view ----------
  // Bodies: strut top S and lower arm pivot A are fixed to the car. The ball joint B swings on the arm;
  // the upright is rigid with the strut tube, so it always points from B at S. Solved once for the whole
  // travel and kept as a table: camber change, KPI, scrub, track change and the roll-centre lever (tan psi).
  function strutTable(P, r, halfT) {
    const tk = Math.tan(P.kpi), gU = -P.scrub, gV = -r;
    const onAxis = v => [gU - (v - gV) * tk, v];
    const B0 = onAxis(P.bjV), S = onAxis(P.strutTopV), A = [P.lcaU, P.lcaV];
    const n2 = a => { const l = Math.hypot(a[0], a[1]) || 1; return [a[0] / l, a[1] / l]; };
    const Lab = Math.hypot(B0[0] - A[0], B0[1] - A[1]);
    const frame = B => { const e = n2([S[0] - B[0], S[1] - B[1]]); return { e, n: [e[1], -e[0]] }; };
    const f0 = frame(B0), H0 = [-B0[0], -B0[1]];
    const hl = [H0[0] * f0.e[0] + H0[1] * f0.e[1], H0[0] * f0.n[0] + H0[1] * f0.n[1]];
    const at = th => { const B = [A[0] + Lab * Math.cos(th), A[1] + Lab * Math.sin(th)], f = frame(B);
      return { B, e: f.e, n: f.n, H: [B[0] + f.e[0] * hl[0] + f.n[0] * hl[1], B[1] + f.e[1] * hl[0] + f.n[1] * hl[1]] }; };
    const phi0 = Math.atan2(f0.e[0], f0.e[1]);
    const lo = -P.droop - 0.04, hi = P.bump + 0.04, N = 49, rows = [];
    let th = Math.atan2(B0[1] - A[1], B0[0] - A[0]);
    for (let i = 0; i < N; i++) {
      const c = lo + (hi - lo) * i / (N - 1);
      for (let it = 0; it < 12; it++) { const a = at(th), b = at(th + 1e-5), d = (b.H[1] - a.H[1]) / 1e-5; if (Math.abs(d) < 1e-9) break; th -= (a.H[1] - c) / d; }
      const k = at(th), phi = Math.atan2(k.e[0], k.e[1]);
      const vg = k.H[1] - r, ug = k.B[0] + k.e[0] * (vg - k.B[1]) / k.e[1];
      // instant centre: lower arm line x line through S perpendicular to the strut
      const d1 = [k.B[0] - A[0], k.B[1] - A[1]], d2 = k.n;
      const det = d1[0] * d2[1] - d1[1] * d2[0];
      let ic;
      if (Math.abs(det) < 1e-6) ic = [A[0] - d1[0] * 1e3, A[1] - d1[1] * 1e3];
      else { const t = ((S[0] - A[0]) * d2[1] - (S[1] - A[1]) * d2[0]) / det; ic = [A[0] + d1[0] * t, A[1] + d1[1] * t]; }
      const cp = [k.H[0], vg];
      const tanPsi = (ic[1] - cp[1]) / ((cp[0] - ic[0]) || 1e-6);
      rows.push({ c, camber: phi - phi0, kpi: -phi, scrub: k.H[0] - ug, dTrack: k.H[0], tanPsi: clamp(tanPsi, -2, 2), rc: clamp(tanPsi * (cp[0] + halfT), -1, 2),
        B: k.B, ic: [clamp(ic[0], -30, 30), clamp(ic[1], -30, 30)] });
    }
    const look = c => { const x = clamp((c - lo) / (hi - lo) * (N - 1), 0, N - 1.0001), i = Math.floor(x), f = x - i, a = rows[i], b = rows[i + 1];
      const L = k => a[k] + (b[k] - a[k]) * f;
      return { camber: L('camber'), kpi: L('kpi'), scrub: L('scrub'), dTrack: L('dTrack'), tanPsi: L('tanPsi'), rc: L('rc'),
        B: [a.B[0] + (b.B[0] - a.B[0]) * f, a.B[1] + (b.B[1] - a.B[1]) * f], ic: [a.ic[0] + (b.ic[0] - a.ic[0]) * f, a.ic[1] + (b.ic[1] - a.ic[1]) * f] }; };
    return { S, A, look, rows };
  }

  function Car(opts) {
    const P = Object.assign({}, DEFAULT, opts || {});
    this.P = P;
    P.wheels = P.wheels.map(w => Object.assign({}, w, { r: (w.front ? P.tyreDF : P.tyreDR) / 2, pos: [w.side * (w.front ? P.trackWF : P.trackWR) / 2, (w.front ? P.tyreDF : P.tyreDR) / 2, 0.005 + (w.front ? 1 : -1) * P.wheelbase / 2] }));
    const m = P.mass, totalW = m * G;
    // static load share from the wheel positions and the CoM
    const zF = P.wheels[0].pos[2], zR = P.wheels[2].pos[2], wb = zF - zR;
    const fShare = (P.com[2] - zR) / wb;
    this.wb = wb; this.trackF = P.wheels[0].pos[0] - P.wheels[1].pos[0];
    this.W = P.wheels.map((w, i) => {
      const load = totalW * (w.front ? fShare : 1 - fShare) / 2, cm = load / G;
      const f = w.front ? P.freqF : P.freqR, k = cm * (2 * Math.PI * f) ** 2;
      const Ls = 0.25;                          // notional spring length at static ride
      const o = w.side;                         // +1 = left side
      const kAxis = V.norm([-o * Math.tan(P.kpi), 1, -Math.tan(P.caster)]);   // top leans inboard + back
      const gPt = [-o * P.scrub, -w.r, P.trail];  // kingpin meets the ground here (relative to the hub)
      return {
        i, front: w.front, side: o, r: w.r, hub0: w.pos.slice(),
        mount: [w.pos[0], w.pos[1] + Ls, w.pos[2]],          // suspension top (model coords)
        k, cBump: 2 * P.zetaBump * Math.sqrt(k * cm), cReb: 2 * P.zetaReb * Math.sqrt(k * cm),
        Lr: Ls + load / k, Lmin: Ls - P.bump, Lmax: Ls + P.droop, Ls,
        kAxis, gPt, staticLoad: load,
        L: Ls, Lprev: Ls, contact: false, Fz: 0, fx: 0, fy: 0, kappa: 0, tanA: 0,
        omega: 0, spin: 0, steer: 0, surf: 'road',
        hubW: [0, 0, 0], cpW: [0, 0, 0], offset: [0, 0, 0], slipVel: 0, mu: 1, comp: 0,
      };
    });
    this.trackR = P.wheels[2].pos[0] - P.wheels[3].pos[0];
    if (P.suspF === 'strut') { this.strut = strutTable(P, this.W[0].r, this.trackF / 2); }
    this.geo = {};
    this.reset([0, 0, 0], 0);
  }

  Car.prototype.reset = function (pos, heading) {
    const P = this.P;
    this.q = Q.axis([0, 1, 0], heading || 0);
    // put the CoM at static ride height above pos
    this.x = V.add(pos, Q.rot(this.q, P.com));
    this.v = [0, 0, 0]; this.w = [0, 0, 0];
    this.steer = 0; this.steerVel = 0;
    this.gear = 1; this.rpm = P.idle; this.shiftT = 0; this.clutch = 1;
    this.kick = 0; this.clutchIn = false;
    this.boostCharge = 0; this.boostLevel = 0; this.boostT = 0; this.boostPower = 0; this.driftT = 0; this.offDriftT = 0;
    this.drift = 0; this.slipAngle = 0; this.steerTorque = 0; this.jack = 0;
    this.wallHit = 0; this.bumpHit = 0; this.airT = 0;
    for (const w of this.W) { w.tS = w.tC = P.ambient + 6; w.L = w.Lprev = w.Ls; w.omega = 0; w.kappa = 0; w.tanA = 0; w.steer = 0; w.Fz = w.staticLoad; w.fxB = 0; w.fyB = 0; w.V = 0; }
  };

  // model point -> world
  Car.prototype.toWorld = function (p) { return V.add(this.x, Q.rot(this.q, V.sub(p, this.P.com))); };
  Car.prototype.dirWorld = function (d) { return Q.rot(this.q, d); };
  Car.prototype.speed = function () { return V.dot(this.v, this.dirWorld([0, 0, 1])); };

  function engineTorque(P, rpm) {
    const t = P.torque;
    if (rpm <= t[0][0]) return t[0][1];
    for (let i = 1; i < t.length; i++) if (rpm <= t[i][0]) { const a = t[i - 1], b = t[i], k = (rpm - a[0]) / (b[0] - a[0]); return a[1] + (b[1] - a[1]) * k; }
    return 0;
  }

  // ------------------------------------------------------------------
  // one physics substep.  inp: { steer -1..1 (left +), throttle 0..1, brake 0..1,
  //   handbrake 0..1, steerMode: 'pad' | 'wheel', reverse: bool, manualShift: -1|0|1,
  //   gearSel: null | -1 (R) | 0 (neutral) | 1..6 = an H-pattern shifter's position }
  // ground(x, z) -> { h, n:[x,y,z], mu, type }   wall(x, z) -> { d, gx, gz } (d > 0 = inside the wall)
  // ------------------------------------------------------------------
  Car.prototype.step = function (dt, inp, ground, wall) {
    const P = this.P, m = P.mass;
    const up = this.dirWorld([0, 1, 0]), fwd = this.dirWorld([0, 0, 1]), left = this.dirWorld([1, 0, 0]);
    let F = [0, -m * G, 0], T = [0, 0, 0];
    const addForce = (f, p) => { F = V.add(F, f); T = V.add(T, V.cross(V.sub(p, this.x), f)); };
    const velAt = p => V.add(this.v, V.cross(this.w, V.sub(p, this.x)));
    const vFwd = V.dot(this.v, fwd), spd = V.len(this.v);

    // ---------------- steering: rack angle -> each wheel (Ackermann) ----------------
    const dC = this.steer;
    const steerOf = w => {
      if (!w.front || Math.abs(dC) < 1e-5) return w.front ? dC : 0;
      const R = this.wb / Math.tan(Math.abs(dC));                 // turn radius at the axle centre
      const inner = (dC > 0) === (w.side > 0);                     // left turn: the left wheel is inner
      const half = this.trackF / 2;
      const ack = Math.atan(this.wb / (R + (inner ? -half : half)));
      return Math.sign(dC) * (Math.abs(dC) + P.ackermann * (ack - Math.abs(dC)));
    };

    let steerTorque = 0, jackSum = 0, airborne = 0;
    const comps = [];
    const solid = P.suspR === 'solid', strut = this.strut;
    const axleRoll = solid ? ((this.W[2].Ls - this.W[2].L) - (this.W[3].Ls - this.W[3].L)) / this.trackR : 0;   // + = left side up into the body
    for (const w of this.W) {
      const c0 = w.Ls - w.L;
      if (strut && w.front) {                                      // strut: the kingpin moves with travel
        const g = strut.look(c0); w.sg = g;
        w.kAxis = V.norm([-w.side * Math.tan(g.kpi), 1, -Math.tan(P.caster)]);
        w.gPt = [-w.side * g.scrub, -w.r, P.trail];
      }
      w.steer = steerOf(w);
      // hub offset from the kingpin rotation (body coords, relative to the un-steered hub)
      let off = [0, 0, 0], wf = [0, 0, 1], ws = [1, 0, 0];
      let toe = -w.side * (w.front ? P.toeF + P.bumpSteerF * c0 : P.toeR);   // toe-in turns each wheel's nose toward the middle
      if (!w.front && solid) toe += -P.rollSteerR * axleRoll;       // the whole axle steers as it rolls
      w.toeNow = toe;
      if (w.front) {
        const k = w.kAxis, g = w.gPt;
        const rel = rotAxis(V.mul(g, -1), k, w.steer);           // hub relative to the kingpin ground point, rotated
        off = V.add(g, rel);                                      // = new hub position - old hub position
        wf = rotAxis([0, 0, 1], k, w.steer + toe);
        ws = rotAxis([1, 0, 0], k, w.steer + toe);
      } else if (toe) { wf = rotAxis(wf, [0, 1, 0], toe); ws = rotAxis(ws, [0, 1, 0], toe); }
      void 0;
      // camber: static + gain with bump, rotated about the wheel's heading (applied after the strut is solved below)
      w.wfB0 = wf; w.wsB0 = ws;
      w.offset = off;
      jackSum += -off[1];
      // ---- suspension: find where the tyre meets the ground along the strut ----
      w.wfB = wf; w.wsB = ws; w.wuB = V.cross(wf, ws);
      const mountW = this.toWorld(w.mount);
      const dW = V.mul(up, -1);
      const offW = this.dirWorld(off);
      let t = w.Lmax, gd = null;
      for (let it = 0; it < 3; it++) {
        const hub = V.add(V.madd(mountW, dW, t), offW);
        gd = ground(hub[0], hub[2]);
        const n = gd.n;
        // lowest point of the tyre toward the ground: hub - n * r
        const bottomY = hub[1] - n[1] * w.r;
        const pen = gd.h - bottomY;                               // > 0: tyre below the ground surface
        t = t - pen / Math.max(0.3, -dW[1]);
      }
      const Lc = t;
      w.surf = gd.type; w.mu = gd.mu;
      const n = gd.n;
      if (Lc >= w.Lmax) {                                          // wheel hanging: no contact
        w.contact = false; w.L = w.Lmax; w.Fz = 0; airborne++;
        w.kappa *= 0.9; w.tanA *= 0.9;
        if (P.thermal) { w.tS += dt * (-(w.tS - P.ambient) * P.coolAir * 1.5 - (w.tS - w.tC) * P.surfToCore) / P.surfCap; }
        w.hubW = V.add(V.madd(mountW, dW, w.L), offW);
        w.cpW = V.madd(w.hubW, n, -w.r);
        w.Lprev = w.L; comps.push(w.Ls - w.L); continue;
      }
      w.contact = true;
      w.L = Lc;
      const Lv = (w.L - w.Lprev) / dt; w.Lprev = w.L;
      let fs = w.k * (w.Lr - w.L) - (Lv < 0 ? w.cBump : w.cReb) * Lv;
      if (w.L < w.Lmin) { const pen = w.Lmin - w.L; fs += 9 * w.k * pen + 3 * w.cBump * Math.max(0, -Lv); this.bumpHit = Math.max(this.bumpHit, pen * 20); }
      w.springF = Math.max(0, fs);
      comps.push(w.Ls - w.L);
      w.hubW = V.add(V.madd(mountW, dW, w.L), offW);
      w.cpW = V.madd(w.hubW, n, -w.r);
      w.n = n;
      {
        const comp = w.Ls - w.L;
        let gam;
        if (w.front) gam = P.camberF + (strut ? strut.look(comp).camber : P.camberGainF * comp);
        else if (solid) gam = P.camberR - w.side * axleRoll;         // the axle keeps both tyres square to the road
        else gam = P.camberR + P.camberGainR * comp;
        w.camberB = gam;
        const phi = -w.side * gam;
        const upB = V.cross(wf, ws);
        w.wfB = wf; w.wsB = rotAxis(ws, wf, phi); w.wuB = rotAxis(upB, wf, phi);
      }
    }
    // anti-roll bars (difference in compression left/right)
    const arbRe = solid ? P.arbR - this.W[2].k * (1 - P.springTrackR * P.springTrackR) / 2 : P.arbR;
    const arb = [(comps[0] - comps[1]) * P.arbF, (comps[2] - comps[3]) * arbRe];
    this.jack = jackSum / 2;
    // ---- forces through the links (from last substep's tyre forces, body frame) ----
    const hCG = P.com[1], hL = hCG / this.wb, G0 = this.geo;
    const lf = P.linkForces;
    G0.rcF = 0; G0.rcR = 0; G0.antiDive = 0; G0.antiSquat = 0; G0.panhard = 0;
    for (const w of this.W) w.V = 0;
    if (strut) {
      const tF = P.antiDiveF * hL; G0.antiDive = P.antiDiveF;
      let rcSum = 0;
      for (const w of [this.W[0], this.W[1]]) {
        const g = w.sg || strut.look(w.Ls - w.L);
        rcSum += g.rc;
        if (lf && w.contact) w.V = -w.side * w.fyB * g.tanPsi - w.fxB * tF;
      }
      G0.rcF = rcSum / 2;
    }
    if (solid) {
      const RLw = this.W[2], RRw = this.W[3], cL = comps[2], cR = comps[3];
      const xB = P.panhardBody * P.panhardLen / 2;
      const cBody = (cL + cR) / 2 + (cL - cR) / this.trackR * xB;   // body end drop relative to the axle
      const beta = P.panhardAng - cBody / P.panhardLen, rc = P.panhardH - cBody / 2;
      const tanR = RLw.r / P.taLen + Math.tan(P.lcaAngR);
      G0.rcR = rc; G0.panhard = beta; G0.antiSquat = tanR / hL;
      if (lf) {
        const Fy = RLw.fyB + RRw.fyB, Vnet = Fy * P.panhardBody * Math.tan(beta), m2 = Fy * rc / this.trackR;
        if (RLw.contact) RLw.V = Vnet / 2 - m2 + RLw.fxB * tanR;
        if (RRw.contact) RRw.V = Vnet / 2 + m2 + RRw.fxB * tanR;
      }
    }
    for (const w of this.W) w.V = clamp(w.V, -1.5 * w.staticLoad, 1.5 * w.staticLoad);
    G0.axleRoll = axleRoll;

    // ---------------- tyres ----------------
    for (const w of this.W) {
      if (!w.contact) { w.fx = w.fy = 0; w.fxB = w.fyB = 0; continue; }
      const sideK = w.side > 0 ? 1 : -1;
      let fs = w.springF + (w.front ? arb[0] : arb[1]) * sideK + w.V;
      fs = Math.max(0, fs);
      const n = w.n;
      const FzS = Math.max(0, fs * Math.max(0.2, V.dot(up, n)));
      w.Fz = FzS;
      const Fz = Math.min(FzS, 3.5 * w.staticLoad);                 // tyre forces saturate in a hard impact (the spring still takes it all)
      // suspension force along the strut, applied at the contact patch
      addForce(V.mul(up, fs), w.cpW);
      // wheel axes on the ground plane
      const wfW = this.dirWorld(w.wfB);
      let fg = V.norm(V.madd(wfW, n, -V.dot(wfW, n)));
      const sg = V.norm(V.cross(n, fg));                          // left on the ground
      const vc = velAt(w.cpW);
      const vx = V.dot(vc, fg), vy = V.dot(vc, sg);
      w.vx = vx;
      // relaxation-length slip states
      const ax = Math.abs(vx);
      const sv = w.omega * w.r - vx;                               // slip velocity (long.)
      // relaxation: exact exponential update (unconditionally stable at any speed / step size)
      const relax = (st, src, len) => { const a = ax / len, b = src / len; if (a < 1e-4) return st + dt * b; const e = Math.exp(-a * dt); return st * e + (b / a) * (1 - e); };
      w.kappa = clamp(relax(w.kappa, sv, P.relaxX), -6, 6);
      w.tanA = clamp(relax(w.tanA, vy, P.relaxY), -6, 6);
      // combined slip
      w.tGrip = P.thermal ? lut(P.tempCurve, w.tS) : 1;
      const mu0 = (w.front ? P.muF : P.muR) * w.mu * w.tGrip * (1 - P.loadSens * (Fz / P.fz0 - 1));
      const aPk = w.front ? P.alphaPeakF : P.alphaPeakR;
      const sx = w.kappa / P.slipPeak, sy = (w.tanA + 0.015 * vy) / aPk;
      const rho = Math.hypot(sx, sy);
      const C = P.slideGrip != null ? 2 - 2 / Math.PI * Math.asin(clamp(P.slideGrip, 0.3, 0.999)) : P.shapeC, B = Math.tan(Math.PI / (2 * C));
      const g = rho > 1e-6 ? Math.sin(C * Math.atan(B * rho)) / rho : B * C;
      // lean of the tyre on the ground (+ = top leaning to the car's left), ground-relative so body roll counts
      const lean = V.dot(this.dirWorld(w.wuB), sg);
      w.leanG = lean;
      let fy0 = -mu0 * Fz * g * sy;
      const into = lean * Math.sign(fy0);                          // + = leaning into the force (what you want in a corner)
      const latMul = clamp(1 + 1.3 * into - 12 * into * into, 0.7, 1.06), lonMul = 1 - 3 * lean * lean;
      let fx = mu0 * Fz * g * sx * lonMul, fy = fy0 * latMul + P.camberThrust * Fz * lean * Math.max(0, 1 - rho * 0.6);
      // rolling resistance
      fx -= P.rollRes * Fz * Math.tanh(vx * 2);
      w.fx = fx; w.fy = fy;
      w.slipVel = Math.hypot(sv, vy);
      if (P.thermal) {
        const qF = P.heatFriction * Math.hypot(fx, fy) * w.slipVel, qR = P.heatRolling * Fz * Math.abs(vx);
        const toCore = (w.tS - w.tC) * P.surfToCore, cool = (w.tS - P.ambient) * P.coolAir * (1 + 0.06 * Math.abs(vx));
        w.tS += dt * (qF + qR - toCore - cool) / P.surfCap;
        w.tC += dt * (toCore - (w.tC - P.ambient) * P.coreCool) / P.coreCap;
        w.tS = Math.min(w.tS, 320);
      }
      const Ft = V.add(V.mul(fg, fx), V.mul(sg, fy));
      w.fxB = V.dot(Ft, fwd); w.fyB = V.dot(Ft, left);
      addForce(Ft, w.cpW);
      // aligning moment (pneumatic trail shrinks as the tyre slides)
      const tp = P.pneuTrail * Math.max(0, 1 - Math.abs(Math.atan(w.tanA)) / (2.2 * Math.atan(aPk)));
      const Mz = -tp * fy;                                         // about the ground normal
      T = V.add(T, V.mul(n, Mz));
      // ---- torque about the kingpin (steering feel, jacking self-centre, self-steer) ----
      if (w.front) {
        const kW = this.dirWorld(w.kAxis);
        const hub0W = this.toWorld(w.hub0);
        // kingpin passes through hub0 + gPt (the axis moves with the body, not with the steer)
        const axP = V.add(V.sub(w.hubW, this.dirWorld(w.offset)), this.dirWorld(w.gPt));
        const Fall = V.add(Ft, V.mul(n, Fz));
        const tq = V.dot(kW, V.cross(V.sub(w.cpW, axP), Fall)) + Mz * V.dot(kW, n);
        steerTorque += tq;
        void hub0W;
      }
      // ---- wheel spin (rear axle handled together below) ----
      w._fxr = fx * w.r;
    }

    // ---------------- drivetrain ----------------
    const thr = clamp(inp.throttle || 0, 0, 1), brk = clamp(inp.brake || 0, 0, 1), hb = (P.tricks && airborne === 4) ? 0 : clamp(inp.handbrake || 0, 0, 1);
    const RL = this.W[2], RR = this.W[3];
    // reverse: hold brake when (almost) stopped -> reverse gear, throttle pulls you back out
    const hSel = inp.gearSel;                                     // H-pattern: the stick is the gear, no hold-brake-to-reverse
    if (hSel != null) this.wantRev = false;
    else if (inp.reverse != null) this.wantRev = inp.reverse;
    else { if (brk > 0.5 && thr < 0.05 && Math.abs(vFwd) < 0.6) this.revT = (this.revT || 0) + dt; else this.revT = 0;
      if (this.revT > 0.35) this.wantRev = true; if (thr > 0.1 && this.wantRev && vFwd > -0.5 && brk < 0.1) this.wantRev = false; }
    let throttle = thr, brake = brk;
    if (hSel != null) this.gear = hSel < 0 ? (vFwd > 3 ? 0 : -1) : Math.min(hSel, P.gears.length);   // R only below ~7 mph; no 6th in the box = top gear
    else if (this.wantRev) { if (this.gear !== -1) this.gear = -1; throttle = brk; brake = thr; }
    else if (this.gear < 1) this.gear = 1;
    const ratio = (this.gear === 0 ? 0 : this.gear === -1 ? -P.reverse : P.gears[this.gear - 1]) * P.final;
    const axleOmega = (RL.omega + RR.omega) / 2;
    let rpmW = Math.abs(axleOmega * ratio) * 60 / (2 * Math.PI);
    // clutch: slips at launch so the engine can rev
    let rpm = rpmW, drive = 0;
    if (this.shiftT > 0) { this.shiftT -= dt; throttle = 0; }
    if (rpmW < P.launchRpm) {
      const target = P.idle + (P.launchRpm - P.idle) * throttle;
      rpm = Math.max(rpmW, target);
    }
    if (!this.clutchIn) this.rpm += (rpm - this.rpm) * Math.min(1, dt * 18);   // clutch in: the engine revs freely (below)
    this.rpm = Math.min(this.rpm, P.redline + 150);
    // rev limiter: hard fuel cut with a little bounce, watching the real (wheel-side) revs too, not just the smoothed gauge
    const rpmTop = Math.max(this.rpm, this.clutchIn ? 0 : rpmW);
    if (rpmTop > P.redline + 60) this.limiter = true; else if (rpmTop < P.redline - 160) this.limiter = false;
    if (this.limiter) throttle = 0;
    const tEng = engineTorque(P, this.rpm) * throttle - (throttle < 0.05 && rpmW > P.idle * 1.3 ? P.engBrake : 0);
    drive = tEng * ratio * P.eff;                                 // axle torque (signed by gear)
    // clutch: pedal / button, or the e-brake (hydro e-brake style). In = no drive and no engine braking,
    // so the car rolls free (backies). Letting it out at high revs = a clutch kick until the revs match.
    const clutchPedal = clamp(inp.clutch || 0, 0, 1);
    const wasIn = this.clutchIn;
    this.clutchIn = (P.hbClutch && hb > 0.3) || clutchPedal > 0.5 || this.gear === 0;
    if (this.clutchIn) { drive = 0; this.rpm += ((P.idle + (P.redline - 150 - P.idle) * thr) - this.rpm) * Math.min(1, dt * 5); }
    else {
      if (wasIn && this.rpm > rpmW + 600 && this.gear > 0) this.kick = Math.min(1, (this.rpm - rpmW) / P.redline);
      if (this.kick > 0) {
        drive += this.kick * 520 * ratio * P.eff;                    // stored engine energy dumped through the clutch
        this.kick = Math.max(0, this.kick - dt * 3.5);
      }
      if (clutchPedal > 0.05) drive *= 1 - clutchPedal;              // half clutch: partial drive
    }
    const sLim = inp.steerMode === 'wheel' ? 0 : (inp.slipLimit != null ? inp.slipLimit : P.slipLimit);
    // traction control (pad/phone): wheelspin allowed grows with speed and with the slide angle, so a drift
    // keeps enough spin to point the rear tyres' force forward and still gain speed. Smoothed so it can't chatter.
    this.hbAgo = hb > 0.3 ? 0 : (this.hbAgo == null ? 9 : this.hbAgo + dt);
    let tcWant = 1;
    if (sLim > 0 && drive * Math.sign(ratio) > 0) {
      // straight: hold near the peak slip ratio (best drive AND side grip). Past ~7 deg of slide, allow drift spin.
      const slideS = clamp(Math.abs(Math.sin(this.slipAngle || 0)) - 0.12, 0, 0.65);
      // drift spin only when you ASK for a drift: counter-steering against the rotation, or a recent e-brake pull.
      // Otherwise a rear that steps out gets caught (grip-level spin) instead of fed into a spin.
      const yr0 = V.dot(this.w, up), stick = clamp(inp.steer || 0, -1, 1);
      const intent = Math.max((stick * yr0 < 0 && Math.abs(stick) > 0.12) ? 1 : 0, clamp(1 - (this.hbAgo ?? 9) / 1.5, 0, 1));
      // friction circle: the more the rear tyres are cornering, the less wheelspin they can take and still hold the road
      const latUse = clamp(Math.max(Math.abs(RL.tanA), Math.abs(RR.tanA)) / P.alphaPeakR, 0, 1) * (1 - intent);
      const kAllow = P.slipPeak * (0.6 + 0.04 * sLim) * Math.sqrt(Math.max(0.08, 1 - latUse * latUse));
      const allowed = 0.3 + kAllow * Math.abs(vFwd) + 2.2 * spd * slideS * clamp((spd - 5) / 8, 0, 1) * intent;
      const over = Math.abs(axleOmega) * RL.r - Math.abs(vFwd) - allowed;
      if (over > 0) tcWant = Math.max(0.2 * clamp(spd / 10, 0.25, 1), 1 - over / (0.6 * allowed + 1.5));
    }
    this.tc = (this.tc == null ? 1 : this.tc) + (tcWant - (this.tc == null ? 1 : this.tc)) * Math.min(1, dt * 30);
    drive *= this.tc;
    // boost (arcade mini-turbo): extra shove forward
    if (this.boostT > 0) { this.boostT -= dt; addForce(V.mul(fwd, this.boostPower), this.x); }
    // automatic gearbox
    const ms = inp.manualShift || 0;
    if (hSel == null && this.gear > 0 && this.shiftT <= 0) {
      if (inp.manual) { if (ms > 0 && this.gear < P.gears.length) { this.gear++; this.shiftT = P.shiftTime; } if (ms < 0 && this.gear > 1) { this.gear--; this.shiftT = P.shiftTime * 0.6; } }
      else {
        const wheelSlip = Math.abs(axleOmega * RL.r - vFwd);
        this.limT = (this.limiter || this.rpm > P.redline - 260) ? (this.limT || 0) + dt : 0;   // on (or bouncing) the limiter
        const drifting = Math.abs(this.slipAngle || 0) > 0.26 && spd > 6;   // hold the gear mid-drift (keeps the torque), unless bouncing the limiter
        if (rpmW > P.upRpm && this.gear < P.gears.length && ((wheelSlip < 6 && !drifting) || this.limT > 0.2)) { this.gear++; this.shiftT = P.shiftTime; this.limT = 0; }
        else if (rpmW < P.downRpm && this.gear > 1) { const dnRpm = rpmW * P.gears[this.gear - 2] / P.gears[this.gear - 1]; if (dnRpm < P.upRpm - 600) { this.gear--; this.shiftT = P.shiftTime * 0.6; } }
      }
    }
    // rear axle (welded diff: both rear wheels turn together)
    {
      // two rear wheels + a differential. Sum mode carries the engine; difference mode is what the diff locks.
      const Iw = P.wheelI[2], I = 2 * Iw + Math.abs(ratio) * 0.02 * Math.abs(ratio);   // + a bit of engine inertia through the gears
      const tL = RL.contact ? RL._fxr : 0, tR = RR.contact ? RR._fxr : 0;
      // tyre torque can pull a wheel to road speed but never past it in one step (stiff - keeps hard landings sane)
      const noCross = (x0, x1, x0road) => (x0 - x0road) * (x1 - x0road) < 0 ? x0road : x1;
      const vxL = RL.contact ? RL.vx / RL.r : RL.omega, vxR = RR.contact ? RR.vx / RR.r : RR.omega;
      let om = noCross(axleOmega, axleOmega - dt * (tL + tR) / I, (vxL + vxR) / 2) + dt * drive / I;
      const od0 = (RL.omega - RR.omega) / 2;
      let od = noCross(od0, od0 + dt * (tR - tL) / (2 * Iw), (vxL - vxR) / 2);
      let tMax = Infinity;
      if (P.diff === 'open') tMax = P.diffPreload * 0.3;
      else if (P.diff === 'lsd') tMax = P.diffPreload + (drive * Math.sign(ratio || 1) >= 0 ? P.diffPower : P.diffCoast) * Math.abs(drive);
      const tReq = od * Iw / dt, tC = clamp(tReq, -tMax, tMax);
      od -= dt * tC / Iw;
      this.diffLock = tMax === Infinity ? 1 : Math.min(1, Math.abs(tC) / Math.max(1, Math.abs(tReq)));
      let oL = om + od, oR = om - od;
      const tb = (brake * P.brakeTotal * (1 - P.brakeBias) + hb * P.handbrake) / 2;     // per wheel
      if (tb > 0) { const dw = tb * dt / Iw * 2 * Iw / I;
        for (const k of [0, 1]) { let o = k ? oR : oL; if (Math.abs(o) <= dw) o = 0; else o -= Math.sign(o) * dw; if (k) oR = o; else oL = o; } }
      // in the air the engine (limiter + engine braking) holds the wheels at the rev limit
      if (!this.clutchIn && this.gear !== 0 && !RL.contact && !RR.contact) {
        const maxOm = (P.redline + 120) * 2 * Math.PI / 60 / Math.abs(ratio), avg = (oL + oR) / 2;
        if (Math.abs(avg) > maxOm) { const d = Math.sign(avg) * maxOm - avg; oL += d; oR += d; }
      }
      RL.omega = oL; RR.omega = oR;
      // the wheels' own spin pushes back on the body (the tyre force already carries the rest):
      // spinning them up in the air tips the nose up, braking them tips it down - the Throttle Bots trick
      T = V.add(T, V.mul(left, -I * ((oL + oR) / 2 - axleOmega) / dt));
    }
    // front wheels roll freely
    for (const w of [this.W[0], this.W[1]]) {
      const I = P.wheelI[w.i];
      let om = w.omega + dt * (-(w.contact ? w._fxr : 0)) / I;
      if (w.contact) { const o0 = w.vx / w.r; if ((w.omega - o0) * (om - o0) < 0) om = o0; }
      const tb = brake * P.brakeTotal * P.brakeBias / 2;
      if (tb > 0) { const dw = tb * dt / I; if (Math.abs(om) <= dw) om = 0; else om -= Math.sign(om) * dw; }
      if (!w.contact) om *= 1 - 0.3 * dt;
      T = V.add(T, V.mul(left, -I * (om - w.omega) / dt));
      w.omega = om;
    }
    for (const w of this.W) w.spin += w.omega * dt;

    // ---------------- steering dynamics ----------------
    // driver's hands: a servo toward the target angle. Stick centred = loose hands, so the
    // aligning torque swings the wheels toward where the car is going (self-steer).
    const padMode = inp.steerMode !== 'wheel';
    let target = clamp(inp.steer || 0, -1, 1) * P.maxSteer;
    if (padMode && P.speedSens > 0) target /= 1 + (Math.max(0, vFwd) / P.speedSens) ** 2;
    const lockSlip = inp.padLockSlip != null ? inp.padLockSlip : P.padLockSlip;
    if (padMode && lockSlip > 0 && vFwd > 4) {
      // grip driving: don't steer the fronts past their peak slip angle (that just scrubs speed and pushes).
      // Fades out as the car slides, so drifts keep full lock.
      const fa = this.toWorld([0, this.W[0].hub0[1], this.W[0].hub0[2]]), vf = velAt(fa);
      const bf = Math.atan2(V.dot(vf, left), Math.max(0.5, V.dot(vf, fwd)));
      const aLim = Math.atan(P.alphaPeakF) * lockSlip;
      const fade = clamp(1 - (Math.abs(this.slipAngle || 0) - 0.09) / 0.16, 0, 1) * clamp((vFwd - 4) / 6, 0, 1);
      let lim = target > 0 ? Math.min(target, Math.max(0, bf + aLim)) : Math.max(target, Math.min(0, bf - aLim));
      lim = target > 0 ? Math.max(lim, 0.4 * target) : Math.min(lim, 0.4 * target);   // never lock a direction out: keep >= 40% of what you ask for
      target += (lim - target) * fade;
    }
    if (padMode && P.padSteerRate > 0) {                          // smooth the stick at speed (thumbsticks snap)
      const rate = P.padSteerRate / (1 + Math.max(0, vFwd) / 18), pt = this.padTarget == null ? target : this.padTarget;
      this.padTarget = pt + clamp(target - pt, -rate * dt, rate * dt); target = this.padTarget;
    } else this.padTarget = target;
    const assist = padMode ? (inp.counterAssist != null ? inp.counterAssist : P.counterAssist) : 0;
    if (assist > 0 && spd > 4 && vFwd > 0) {
      // only once it's really sliding (past ~9 deg): counter-steer toward where the car is going,
      // leading the slide by how fast it's changing (unwinds early when the rear grips, no fishtail).
      // Your own steering always keeps at least half its say, so the car still turns where you point it.
      const over = Math.max(0, Math.abs(this.slipAngle) - 0.16);
      const sl = Math.min(1, over / 0.4);
      const lead = this.slipAngle + P.assistLead * (this.slipRate || 0);
      const catchK = assist * 0.85 * Math.min(1, over / 0.12) * Math.min(1, (spd - 4) / 6);
      target = target * (1 - 0.5 * sl * assist) + catchK * lead;
      target = clamp(target, -P.maxSteer, P.maxSteer);
    }
    // ---- gyro (pad/phone): like an RC drift car's yaw gyro. It counter-steers against rotation beyond what the
    // stick is asking for (kinematic yaw from the STICK angle, so it can't feed back on its own output), at any speed.
    const gyro = padMode ? (inp.gyro != null ? inp.gyro : P.gyro) : 0;
    let gyroOut = 0;
    if (gyro > 0 && vFwd > 0.5) {
      const yr = V.dot(this.w, up), stickSteer = clamp(inp.steer || 0, -1, 1) * P.maxSteer;
      const kin = vFwd * Math.tan(clamp(stickSteer, -1.2, 1.2)) / this.wb;
      let ex = yr - kin;
      if (Math.sign(ex) !== Math.sign(yr)) ex *= 0.25;              // mostly fights over-rotation, barely touches understeer
      const want = clamp(-gyro * P.gyroK * ex * Math.min(1, vFwd / 2), -P.maxSteer, P.maxSteer);
      const g0 = this.gyroOut || 0, r = 6 + 10 * gyro;             // gyro servo speed, rad/s
      gyroOut = g0 + clamp(want - g0, -r * dt, r * dt);
      target = clamp(target + gyroOut, -P.maxSteer, P.maxSteer);
    }
    this.gyroOut = gyroOut;
    let Kh, Ch;
    if (inp.steerMode === 'wheel') { Kh = 60000; Ch = 900; }
    else {
      // stiff hands while you steer, or while the assist is catching a slide; loose when the stick is
      // centred and the car is straight, so the wheels self-centre from the kingpin geometry
      const a = Math.abs(inp.steer || 0), sliding = assist > 0 && spd > 4 ? Math.min(1, Math.abs(this.slipAngle) / 0.12) : 0;
      Kh = P.handKLoose + (P.handK - P.handKLoose) * Math.min(1, Math.max(a * 1.6, sliding, Math.abs(gyroOut) * 6)); Ch = P.handC;
    }
    this.steerTorque = steerTorque; this.stSum = (this.stSum || 0) + steerTorque; this.stN = (this.stN || 0) + 1;   // averaged per frame for the wheel's force
    // implicit (stable) update of the steering angle
    const J = P.steerJ, c = P.steerDamp + Ch;
    const acc0 = (Kh * (target - this.steer) + steerTorque - c * this.steerVel) / J;
    const denom = 1 + dt * c / J + dt * dt * Kh / J;
    this.steerVel = (this.steerVel + dt * acc0) / denom;
    this.steer += this.steerVel * dt;
    if (Math.abs(this.steer) > P.maxSteer) { this.steer = Math.sign(this.steer) * P.maxSteer; this.steerVel = 0; }

    // ---------------- spin assist (pad / phone only) ----------------
    const sa = inp.steerMode === 'wheel' ? 0 : (inp.spinAssist != null ? inp.spinAssist : P.spinAssist);
    if (sa > 0 && spd > 5 && vFwd > 0) {
      const over = Math.max(0, Math.abs(this.slipAngle) - (inp.spinStart != null ? inp.spinStart : P.spinStart));
      const yawRate = V.dot(this.w, up);
      if (over > 0) T = V.add(T, V.mul(up, -sa * 22000 * Math.min(1, over * 2) * yawRate));
    }
    // ---------------- in the air: lean (pitch) like Throttle Bots + pad self-righting ----------------
    if (airborne === 4) {
      const lean = clamp(inp.lean || 0, -1, 1);                    // + = nose up
      T = V.add(T, V.mul(left, -lean * P.airLean));
      const aa = inp.steerMode === 'wheel' ? 0 : (inp.airAssist != null ? inp.airAssist : P.airAssist);
      if (aa > 0) {
        const roll = Math.asin(clamp(V.dot(left, [0, 1, 0]), -1, 1)), rollRate = V.dot(this.w, fwd);
        T = V.add(T, V.mul(fwd, -aa * (6000 * roll + 1800 * rollRate)));
        if (!lean) { const pitch = Math.asin(clamp(V.dot(fwd, [0, 1, 0]), -1, 1)), pitchRate = V.dot(this.w, left);
          T = V.add(T, V.mul(left, aa * (5000 * pitch * 0.6 - 1500 * pitchRate))); }
        if (!this.trick) {                                            // yaw hold: takeoff yaw dies out instead of spinning you
          const yawRate = V.dot(this.w, up); T = V.add(T, V.mul(up, clamp(inp.steer || 0, -1, 1) * aa * 900 - aa * 4200 * yawRate));
        }
      }
    }
    // ---------------- tricks: 360s in the air, land straight for a boost ----------------
    {
      const tb = (inp.trick || (inp.handbrake || 0) > 0.5) ? 1 : 0, press = tb && !this.trickPrev; this.trickPrev = tb;
      const air = airborne === 4, yawRate = V.dot(this.w, up), Iy = P.yawInertia || P.inertia[1];
      if (P.tricks && air && this.airT > 0.12 && press) {
        let k = this.trick;
        if (!k) { const dir = Math.abs(inp.steer || 0) > 0.25 ? Math.sign(inp.steer) : (Math.sign(yawRate) || 1); k = this.trick = { dir, ang: 0, target: 0, from: 0, t: 0, spins: 0 }; }
        const x = Math.min(1, k.t / P.trickTime);                    // chain: start the next spin from where the last one is
        k.from = k.from + (k.target - k.from) * x * x * (3 - 2 * x); k.target += 2 * Math.PI; k.t = 0;
      }
      const k = this.trick;
      if (k && air) {
        k.t += dt; k.ang += yawRate * k.dir * dt;
        const Tt = P.trickTime, x = Math.min(1, k.t / Tt), span = k.target - k.from;
        const thD = k.from + span * x * x * (3 - 2 * x), wD = k.t < Tt ? span * 6 * x * (1 - x) / Tt : 0;
        T = V.add(T, V.mul(up, k.dir * Iy * (70 * (thD - k.ang) + 16 * (wD - yawRate * k.dir))));   // follows the spin, then holds the heading
        const n = Math.floor((k.ang + 0.35) / (2 * Math.PI));
        if (n > k.spins) { k.spins = n; this.onTrick && this.onTrick('spin', n); }
      }
      if (this.wasAir && !air && this.airT0 > 0.25 && k) {           // just landed with a trick going
        const n = k.spins, failed = k.target - k.ang > 0.4 || n * 2 * Math.PI < k.target - 0.4;
        {
          const vl = V.dot(this.v, left), vf = V.dot(this.v, fwd), beta = Math.abs(Math.atan2(vl, Math.abs(vf)));
          const clean = !failed && beta < 0.45 && vf > 2;
          if (clean) { const lvl = Math.min(3, n); this.boostLevel = lvl; this.boostT = 0.6 + 0.35 * lvl; this.boostPower = 3000 + 1500 * lvl; this.onBoost && this.onBoost(lvl); }
          this.onTrick && this.onTrick(clean ? 'landed' : 'bailed', n);
        }
        this.trick = null;
      }
      if (!air && !this.wasAir) this.trick = null;
      if (air) this.airT0 = this.airT + dt;
      this.wasAir = air;
    }
    // ---------------- aero ----------------
    addForce(V.mul(this.v, -0.5 * 1.2 * P.cdA * spd), this.x);
    {
      const df = 0.5 * 1.2 * P.clA * vFwd * vFwd;
      addForce(V.mul(up, -df * (1 - P.aeroRear)), this.toWorld([0, P.com[1], this.W[0].hub0[2]]));
      addForce(V.mul(up, -df * P.aeroRear), this.toWorld([0, P.com[1], this.W[2].hub0[2]]));
      // fins: the full slide angle (0..180) so going rear-first the air swings the car back around
      const vLatA = V.dot(this.v, left), beta = Math.atan2(vLatA, vFwd), q = 0.5 * 1.2 * spd * spd;
      const yawRate = V.dot(this.w, up);
      T = V.add(T, V.mul(up, P.finK * q * Math.sin(beta) - P.aeroYawDamp * spd * yawRate));
      // pad / phone: swing-back help once you're past ~100 deg (backies)
      const sw = inp.steerMode === 'wheel' ? 0 : (inp.swingAssist != null ? inp.swingAssist : P.swingAssist);
      if (sw > 0 && spd > 1.5 && Math.abs(beta) > 1.75) T = V.add(T, V.mul(up, sw * 5500 * Math.sin(beta) * Math.min(1, spd / 5)));
    }

    // ---------------- walls + body vs ground ----------------
    this.wallHit = 0;
    const corners = [[0.92, 0.3, 2.0], [-0.92, 0.3, 2.0], [0.92, 0.3, -1.98], [-0.92, 0.3, -1.98],
                     [0.92, 1.0, 1.0], [-0.92, 1.0, 1.0], [0.9, 1.25, -0.4], [-0.9, 1.25, -0.4], [0, 1.3, -0.4], [0, 0.25, 0]];
    for (const c of corners) {
      const p = this.toWorld(c), vp = velAt(p);
      if (wall) {
        const wl = wall(p[0], p[2]);
        if (wl && wl.d > 0) {
          const nrm = [-wl.gx, 0, -wl.gz], vn = V.dot(vp, nrm);
          const fn = Math.min(400000, Math.max(0, 260000 * Math.min(wl.d, 0.35) - 16000 * clamp(vn, -25, 25)));
          const vt = V.madd(vp, nrm, -vn), vtl = V.len(vt);
          addForce(V.add(V.mul(nrm, fn), vtl > 0.01 ? V.mul(vt, -0.35 * fn / vtl) : [0, 0, 0]), p);
          this.wallHit = Math.max(this.wallHit, fn);
        }
      }
      const gd = ground(p[0], p[2]);
      const pen = gd.h - p[1];
      if (pen > 0) {
        const vn = V.dot(vp, gd.n), fn = Math.min(300000, Math.max(0, 200000 * Math.min(pen, 0.35) - 9000 * clamp(vn, -25, 25)));
        const vt = V.madd(vp, gd.n, -vn), vtl = V.len(vt);
        addForce(V.add(V.mul(gd.n, fn), vtl > 0.01 ? V.mul(vt, -0.6 * fn / vtl) : [0, 0, 0]), p);
      }
    }

    // ---------------- integrate the body ----------------
    this.v = V.madd(this.v, F, dt / m);
    this.x = V.madd(this.x, this.v, dt);
    const qi = Q.inv(this.q);
    const wb = Q.rot(qi, this.w), tb = Q.rot(qi, T), I = [P.inertia[0], P.yawInertia || P.inertia[1], P.inertia[2]];
    const Iw = [I[0] * wb[0], I[1] * wb[1], I[2] * wb[2]];
    const gyroT = V.cross(wb, Iw);
    const wb2 = [wb[0] + dt * (tb[0] - gyroT[0]) / I[0], wb[1] + dt * (tb[1] - gyroT[1]) / I[1], wb[2] + dt * (tb[2] - gyroT[2]) / I[2]];
    this.w = Q.rot(this.q, wb2);
    const wl = V.len(this.w);
    if (wl > 1e-9) this.q = Q.norm(Q.mul(Q.axis(V.mul(this.w, 1 / wl), wl * dt), this.q));

    // ---------------- telemetry + arcade drift boost ----------------
    const vLat = V.dot(this.v, left);
    const sa0 = spd > 2 ? Math.atan2(vLat, Math.abs(vFwd)) : 0;   // + = sliding left
    const rate = (sa0 - (this.slipAngle || 0)) / dt;
    this.slipRate = (this.slipRate || 0) + (clamp(rate, -20, 20) - (this.slipRate || 0)) * Math.min(1, dt * 25);
    this.slipAngle = sa0;
    this.airT = airborne === 4 ? this.airT + dt : 0;
    const driftNow = spd > 9 && Math.abs(this.slipAngle) > 0.21 && airborne < 3 && !this.wantRev;
    this.drift = driftNow ? Math.abs(this.slipAngle) : 0;
    if (P.boost) {
      if (driftNow) { this.driftT += dt; this.offDriftT = 0; this.boostCharge += dt * (0.6 + Math.min(1.2, Math.abs(this.slipAngle))) * Math.min(1, spd / 18); }
      else if (this.boostCharge > 0) {
        this.offDriftT += dt;
        if (this.offDriftT > 0.22) {
          const lvl = this.boostCharge > 4.2 ? 3 : this.boostCharge > 2.4 ? 2 : this.boostCharge > 1.1 ? 1 : 0;
          if (lvl) { this.boostLevel = lvl; this.boostT = 0.55 + 0.35 * lvl; this.boostPower = 2600 + 1400 * lvl; this.onBoost && this.onBoost(lvl); }
          this.boostCharge = 0; this.driftT = 0;
        }
      }
      if (Math.abs(this.slipAngle) > 1.45 || spd < 5) { this.boostCharge = 0; this.driftT = 0; }
      this.chargeLevel = this.boostCharge > 4.2 ? 3 : this.boostCharge > 2.4 ? 2 : this.boostCharge > 1.1 ? 1 : 0;
    }
  };

  // run a frame of fixed substeps
  Car.prototype.update = function (frameDt, inp, ground, wall) {
    this.acc = (this.acc || 0) + Math.min(frameDt, 0.1);
    const h = 1 / 360;
    let n = 0;
    while (this.acc >= h && n < 40) { this.step(h, inp, ground, wall); this.acc -= h; n++; }
    return n;
  };

  const api = { Car, DEFAULT, V, Q, rotAxis, strutTable };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Physics = api;
})(typeof window !== 'undefined' ? window : globalThis);

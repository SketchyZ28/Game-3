// =========================================================
// GAME.JS - SteezKart: three.js scene, the car, the track, effects, cameras,
// replays with SteezyDrone-style drone cams, HUD, menus and the garage.
// Physics lives in physics.js (fixed 360 Hz), the circuit in track.js.
// =========================================================
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { WORLDS, makeSky, buildWorld, disposeWorld } from './worlds.js';

const BUILD = '2026-12-23m';
const $ = id => document.getElementById(id);
const DEG = Math.PI / 180;

// ---------------------------------------------------------------- settings
const settings = Object.assign({
  units: 'mph', quality: (Input.isTouch ? 'low' : 'high'), assist: 'arcade', boost: true, camera: 0,
  manual: false, telemetry: false, wheelRatio: 0, minimap: true, world: 'night', track: 'steez_ring',
}, Store.get('settings', {}));
const saveSettings = () => Store.set('settings', settings);
// assists are separate for controller/keyboard and for phone/tablet. Wheels never get any.
const ASSIST_PRESETS = {
  off: { counter: 0, spin: 0, spinStart: 90, slip: 0, swing: 0, gyro: 0 },
  light: { counter: 0.45, spin: 0.2, spinStart: 45, slip: 8, swing: 0.5, gyro: 0.5 },
  medium: { counter: 0.7, spin: 0.35, spinStart: 30, slip: 6, swing: 0.7, gyro: 0.8 },
  full: { counter: 1.0, spin: 0.6, spinStart: 17, slip: 3.5, swing: 0.9, gyro: 1.1 },
};
settings.assistPad = Object.assign({}, ASSIST_PRESETS.light, settings.assistPad || {});
if (settings.assistPad.swing == null) settings.assistPad.swing = 0.5;
if (settings.assistPad.gyro == null) settings.assistPad.gyro = 0.5;
settings.assistTouch = Object.assign({}, ASSIST_PRESETS.full, settings.assistTouch || {});
const assistFor = dev => dev === 'touch' ? settings.assistTouch : settings.assistPad;

// ---------------------------------------------------------------- the setup (garage)
const GEARBOXES = {
  stock: { name: 'SteezKart 5-speed', gears: [3.10, 2.20, 1.65, 1.30, 1.04], reverse: 3.0, final: 4.10 },
  t5: { name: 'Borg-Warner T5 (3rd-gen Camaro)', gears: [2.95, 1.94, 1.34, 1.00, 0.73], reverse: 2.76, final: 3.73 },
  t56: { name: 'Tremec T56 6-speed', gears: [2.66, 1.78, 1.30, 1.00, 0.80, 0.63], reverse: 2.90, final: 3.73 },
  drift5: { name: 'Close-ratio drift 5-speed', gears: [2.80, 2.05, 1.60, 1.30, 1.10], reverse: 3.0, final: 4.30 },
  ac6: { name: 'Extra Steez Camaro 6-speed (AC car)', gears: [2.407, 1.872, 1.522, 1.294, 1.132, 1.00], reverse: 3.818, final: 3.80 },
  ac5: { name: 'Extra Steez Camaro alt 5-speed (AC ratios.rto)', gears: [3.321, 2.102, 1.608, 1.200, 0.859], reverse: 3.0, final: 3.73 },
  camaro4: { name: 'My Camaro 4-speed', gears: [2.88, 1.91, 1.33, 1.00], reverse: 2.78, final: 3.00 },
  th400: { name: 'TH400 3-speed', gears: [2.48, 1.48, 1.00], reverse: 2.08, final: 3.73 },
};
// [key, label, min, max, step, toDisplay, fromDisplay, unit, group, help]
const D = { deg: [v => v / DEG, v => v * DEG, '°'], mm: [v => v * 1000, v => v / 1000, ' mm'], pct: [v => v * 100, v => v / 100, '%'], in: [v => v / 0.0254, v => v * 0.0254, '"'], raw: [v => v, v => v, ''] };
const TUNE = [
  ['maxSteer', 'Steering lock', 30, 70, 1, 'deg', 'Steering', 'Most road-wheel angle at full lock. Drift cars run 50-65°.'],
  ['ackermann', 'Ackermann', 0, 100, 5, 'pct', 'Steering', '0% = both fronts turn the same (parallel). Less is better with big lock.'],
  ['kpi', 'Kingpin inclination (KPI)', 4, 28, 0.5, 'deg', 'Steering', 'Steering axis leaning in at the top. Lifts the car as you steer (jacking) and pulls it back to centre.'],
  ['caster', 'Caster', 0, 14, 0.5, 'deg', 'Steering', 'Steering axis leaning back. Self-centring, weight and a diagonal weight shift as you steer.'],
  ['scrub', 'Scrub radius', -20, 80, 1, 'mm', 'Steering', 'How far the contact patch sits outside where the steering axis meets the ground. Big = braking and bumps tug the wheel.'],
  ['trail', 'Mechanical trail', 0, 80, 1, 'mm', 'Steering', 'How far ahead of the contact patch the steering axis meets the ground. More = stronger self-steer.'],
  ['padLockSlip', 'Pad steering limit', 0, 2, 0.05, 'raw', 'Steering', 'Controller/phone, grip driving only: stops the fronts past this x their peak slip angle (1 = right at the peak, 0 = off). Lets go once you are drifting.'],
  ['camberF', 'Front camber', -8, 2, 0.1, 'deg', 'Alignment', 'Negative = top of the tyre leans in. A few degrees grips better in corners.'],
  ['camberR', 'Rear camber', -5, 2, 0.1, 'deg', 'Alignment', ''],
  ['toeF', 'Front toe (per wheel)', -1, 1, 0.05, 'deg', 'Alignment', '+ = toe-in (stable), - = toe-out (sharper turn-in).'],
  ['toeR', 'Rear toe (per wheel)', -1, 1, 0.05, 'deg', 'Alignment', 'Rear toe-in calms the back end.'],
  ['wheelbase', 'Wheelbase', 80, 115, 0.5, 'in', 'Suspension', 'Axle to axle. Longer = calmer and slower to rotate, less pitch and squat. The body stretches to keep the wheels in the arches.'],
  ['trackWF', 'Front track width', 55, 80, 0.5, 'in', 'Suspension', 'Tyre centre to tyre centre. Measured to the outside edges? Subtract one tyre width. Wider = less weight transfer at this end.'],
  ['trackWR', 'Rear track width', 55, 80, 0.5, 'in', 'Suspension', 'Tyre centre to tyre centre. Wider = less weight transfer at this end.'],
  ['freqF', 'Front spring (ride frequency)', 1.0, 3.5, 0.05, 'raw', 'Suspension', 'Hz. Higher = stiffer.'],
  ['freqR', 'Rear spring (ride frequency)', 1.0, 3.5, 0.05, 'raw', 'Suspension', 'Hz.'],
  ['zetaBump', 'Bump damping', 0.1, 1.0, 0.02, 'raw', 'Suspension', 'Damping ratio when the spring compresses.'],
  ['zetaReb', 'Rebound damping', 0.1, 1.2, 0.02, 'raw', 'Suspension', 'Damping ratio when it extends.'],
  ['arbF', 'Front anti-roll bar', 0, 40000, 500, 'raw', 'Suspension', 'N/m. Stiffer front = more understeer.'],
  ['arbR', 'Rear anti-roll bar', 0, 40000, 500, 'raw', 'Suspension', 'N/m. Stiffer rear = more oversteer.'],
  ['strutTopV', 'Strut top mount height', 300, 750, 5, 'mm', 'Geometry: front strut', 'Above the hub centre, along the kingpin line (set by KPI + scrub). Taller strut = less camber loss, roll centre moves less.'],
  ['bjV', 'Lower ball joint height', -260, -80, 5, 'mm', 'Geometry: front strut', 'Below the hub centre. Lower ball joint (like a roll-centre adjuster) = higher roll centre, more camber gain.'],
  ['lcaU', 'Lower arm inner pivot (inboard)', -700, -200, 5, 'mm', 'Geometry: front strut', 'From the hub centre. Longer arm = less camber and track change through travel.'],
  ['lcaV', 'Lower arm inner pivot height', -260, -40, 5, 'mm', 'Geometry: front strut', 'Pivot higher than the ball joint = arm slopes down outward = higher roll centre. Lowering the car flattens it.'],
  ['antiDiveF', 'Anti-dive', 0, 60, 1, 'pct', 'Geometry: front strut', 'Share of braking dive the arm angles hold up.'],
  ['bumpSteerF', 'Bump steer', -0.6, 0.6, 0.02, 'raw', 'Geometry: front strut', 'Toe change per m of bump, rad (+ = toe-in on bump). Tie rod height vs the lower arm sets this.'],
  ['panhardH', 'Panhard bar height (rear roll centre)', 150, 600, 5, 'mm', 'Geometry: solid axle', 'Centre of the bar above the road. Higher = less roll, more rear jacking, loosens the rear.'],
  ['panhardAng', 'Panhard bar angle', -8, 8, 0.25, 'deg', 'Geometry: solid axle', '+ = body end higher. An angled bar pushes the body up in one direction and down in the other (left vs right turns feel different).'],
  ['panhardLen', 'Panhard bar length', 800, 1500, 10, 'mm', 'Geometry: solid axle', 'Longer = the roll centre and bar angle move less as the axle travels.'],
  ['springTrackR', 'Spring spacing on the axle', 40, 100, 1, 'pct', 'Geometry: solid axle', 'Spring spacing as a share of the wheel track. Springs sit inboard on an axle, so they resist roll less than they resist bumps.'],
  ['taLen', 'Torque arm length', 700, 1800, 10, 'mm', 'Geometry: solid axle', 'Shorter = more anti-squat: the axle torque lifts the body and plants the tyres on launch (and holds the rear down on the brakes).'],
  ['lcaAngR', 'Rear lower arm angle', -8, 8, 0.25, 'deg', 'Geometry: solid axle', '+ = front end higher. Adds to anti-squat.'],
  ['rollSteerR', 'Axle roll steer', -0.3, 0.3, 0.01, 'raw', 'Geometry: solid axle', 'Axle steer per unit of axle roll (+ = roll understeer, steers the rear into the turn).'],
  ['yawInertia', 'Yaw inertia', 1100, 3200, 50, 'raw', 'Aero & balance', 'kg·m². More = calmer and easier to hold at speed, but slower to rotate. A fine line.'],
  ['finK', 'Fins / wing stability', 0, 10, 0.1, 'raw', 'Aero & balance', 'Weathervane: pulls the nose back in line with where you are going, stronger with speed. Rear-first it swings the car back around.'],
  ['aeroYawDamp', 'Aero yaw damping', 0, 60, 1, 'raw', 'Aero & balance', 'Air resisting rotation, grows with speed.'],
  ['clA', 'Downforce', 0, 2, 0.05, 'raw', 'Aero & balance', 'More grip at speed (and more drag).'],
  ['aeroRear', 'Downforce on the rear', 30, 85, 1, 'pct', 'Aero & balance', 'More on the rear = more stable at speed, less on the rear = looser.'],
  ['tyreDF', 'Front tyre diameter', 22, 32, 0.1, 'in', 'Tyres', '245/40R18 = 25.7", 255/40R18 = 26.0". Sets the hub height, so it also moves the strut and scrub geometry.'],
  ['tyreDR', 'Rear tyre diameter', 22, 32, 0.1, 'in', 'Tyres', 'Smaller = shorter gearing: more pull, less top speed.'],
  ['tyreWF', 'Front tyre width', 6, 16, 0.1, 'in', 'Tyres', 'Looks only. Grip is set below.'],
  ['tyreWR', 'Rear tyre width', 6, 16, 0.1, 'in', 'Tyres', 'Looks only. Grip is set below.'],
  ['muF', 'Front tyre grip', 0.7, 1.6, 0.01, 'raw', 'Tyres', ''],
  ['muR', 'Rear tyre grip', 0.7, 1.6, 0.01, 'raw', 'Tyres', 'Lower = easier to slide.'],
  ['slideGrip', 'Sliding grip (dynamic friction)', 60, 99, 1, 'pct', 'Tyres', 'Grip once the tyre is sliding, as a share of its peak (static) grip. Lower = snappier breakaway, harder to catch. Higher = lazy, holdable slides. AC Camaro: ~90%.'],
  ['alphaPeakF', 'Front peak slip angle', 0.07, 0.25, 0.005, 'raw', 'Tyres', 'tan of the slip angle where the front tyres hit peak grip (0.13 = 7.4°, 0.19 = 11° like the AC Camaro semi-slicks). Higher = softer, more progressive.'],
  ['alphaPeakR', 'Rear peak slip angle', 0.07, 0.25, 0.005, 'raw', 'Tyres', 'Same for the rear. Rear higher than front = more stable, rear lower = looser.'],
  ['slipPeak', 'Peak slip ratio (drive/brake)', 0.05, 0.25, 0.005, 'raw', 'Tyres', 'How much wheelspin gives the most drive.'],
  ['brakeTotal', 'Brake strength', 3000, 12000, 100, 'raw', 'Brakes', 'N·m, all four wheels.'],
  ['brakeBias', 'Brake bias (front)', 40, 85, 1, 'pct', 'Brakes', 'More rear bias rotates the car on corner entry.'],
  ['handbrake', 'E-brake strength', 500, 8000, 100, 'raw', 'Brakes', 'N·m on the rear axle.'],
  ['diffPower', 'Diff lock on power', 0, 100, 5, 'pct', 'Differential', 'LSD only: lock as a share of the drive torque (AC Camaro 60%). 100% = nearly welded.'],
  ['diffCoast', 'Diff lock off power', 0, 100, 5, 'pct', 'Differential', 'LSD only: lock when coasting / engine braking (AC Camaro 60%).'],
  ['diffPreload', 'Diff preload', 0, 400, 5, 'raw', 'Differential', 'N·m of lock always there, even with no torque (AC Camaro 30).'],
  ['powerMul', 'Engine power', 50, 200, 5, 'pct', 'Engine', ''],
  ['redline', 'Redline', 6000, 9000, 100, 'raw', 'Engine', 'rpm'],
];
// engines: torque curves at the crank, N·m; `rpm` = the redline the curve was drawn for (the Redline slider stretches it)
const ENGINES = {
  stock: { name: 'SteezKart (313 whp)', rpm: 7300, torque: Physics.DEFAULT.torque },
  sbc400: { name: '400 small block (500 whp / 500 wtq)', rpm: 7500,         // wheel lb-ft -> crank N·m (12% driveline loss)
    torque: [[800, 250], [1500, 340], [2500, 410], [3500, 465], [4500, 497], [5000, 500], [5500, 472], [6000, 436], [6500, 403], [7000, 375], [7500, 335], [7700, 0]].map(([n, q]) => [n, q * 1.35582 / Physics.DEFAULT.eff]) },
};
function engineCurve() { const e = ENGINES[setup.engine] || ENGINES.stock, k = (setup.redline || 7300) / e.rpm; return e.torque.map(([n, t]) => [n * k, t * (setup.powerMul || 1)]); }
function enginePeaks() {      // wheel hp / lb-ft, for the garage
  const t = engineCurve(), eff = Physics.DEFAULT.eff * 0.73756; let hp = [0, 0], tq = [0, 0];
  for (let i = 1; i < t.length; i++) for (let j = 0; j <= 20; j++) { const u = j / 20, n = t[i - 1][0] + (t[i][0] - t[i - 1][0]) * u, q = (t[i - 1][1] + (t[i][1] - t[i - 1][1]) * u) * eff, h = q * n / 5252; if (h > hp[0]) hp = [h, n]; if (q > tq[0]) tq = [q, n]; }
  return `${hp[0].toFixed(0)} whp @ ${(hp[1] / 100).toFixed(0)}00 · ${tq[0].toFixed(0)} lb-ft at the wheels @ ${(tq[1] / 100).toFixed(0)}00`;
}
const setupDefaults = () => { const P = Physics.DEFAULT; const o = { engine: 'stock', gearbox: 'stock', gears: GEARBOXES.stock.gears.slice(), reverse: 3.0, final: P.final, powerMul: 1, hbClutch: true }; for (const t of TUNE) if (P[t[0]] != null) o[t[0]] = P[t[0]]; return o; };
let setup = Object.assign(setupDefaults(), Store.get('setup', {}));
const saveSetup = () => Store.set('setup', setup);
function carParams() {
  const P = {};
  for (const t of TUNE) if (setup[t[0]] != null && t[0] !== 'powerMul') P[t[0]] = setup[t[0]];
  P.gears = setup.gears.slice(); P.final = setup.final; P.reverse = setup.reverse; P.hbClutch = setup.hbClutch; P.thermal = setup.thermal !== false; P.diff = setup.diff || 'lsd'; P.suspF = setup.suspF || 'generic'; P.suspR = setup.suspR || 'generic'; P.linkForces = setup.linkForces !== false;
  P.torque = engineCurve();
  P.upRpm = (setup.redline || 7300) - 400; P.downRpm = Math.min(3400, (setup.redline || 7300) * 0.42);
  P.boost = settings.boost;
  return P;
}

// ---------------------------------------------------------------- renderer + scene
const canvas = $('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: settings.quality !== 'low', powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, settings.quality === 'high' ? 2 : 1.25));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0;
renderer.shadowMap.enabled = settings.quality !== 'low'; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene();
scene.fog = new THREE.Fog(0xbfd6ea, 180, 900);
const camera = new THREE.PerspectiveCamera(62, 1, 0.1, 2500);
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
function resize() { renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); }
addEventListener('resize', resize); resize();

const sky = makeSky(); scene.add(sky);
const headlights = [];
const hemi = new THREE.HemisphereLight(0xdfefff, 0x5a7040, 0.9); scene.add(hemi);
const sun = new THREE.DirectionalLight(0xfff2dd, 2.4);
sun.position.set(90, 120, -130); sun.castShadow = true;
sun.shadow.mapSize.set(settings.quality === 'high' ? 2048 : 1024, settings.quality === 'high' ? 2048 : 1024);
const sc = sun.shadow.camera; sc.left = -30; sc.right = 30; sc.top = 30; sc.bottom = -30; sc.near = 1; sc.far = 400; sun.shadow.bias = -0.0005;
scene.add(sun); scene.add(sun.target);

// ---------------------------------------------------------------- procedural textures
function canvasTex(w, h, draw, repeat) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8;
  if (repeat) t.repeat.set(repeat[0], repeat[1]);
  return t;
}
const noiseFill = (g, w, h, base, amp, n) => { g.fillStyle = base; g.fillRect(0, 0, w, h); for (let i = 0; i < n; i++) { const v = Math.random() * amp | 0; g.fillStyle = `rgba(${v},${v},${v},0.18)`; g.fillRect(Math.random() * w, Math.random() * h, 1 + Math.random() * 2, 1 + Math.random() * 2); } };
const texAsphalt = canvasTex(512, 512, (g, w, h) => { g.fillStyle = '#3b3d41'; g.fillRect(0, 0, w, h); for (let i = 0; i < 60000; i++) { const v = 40 + Math.random() * 60 | 0; g.fillStyle = `rgba(${v},${v},${v + 4},0.5)`; g.fillRect(Math.random() * w, Math.random() * h, 1, 1); } g.fillStyle = 'rgba(240,240,240,0.92)'; g.fillRect(8, 0, 7, h); g.fillRect(w - 15, 0, 7, h); g.fillStyle = 'rgba(0,0,0,0.12)'; g.fillRect(w * 0.3, 0, w * 0.12, h); g.fillRect(w * 0.58, 0, w * 0.12, h); });
const texKerb = canvasTex(64, 128, (g, w, h) => { g.fillStyle = '#d8262b'; g.fillRect(0, 0, w, h / 2); g.fillStyle = '#f2f2f2'; g.fillRect(0, h / 2, w, h / 2); });
const texRunoff = canvasTex(128, 128, (g, w, h) => noiseFill(g, w, h, '#55575a', 255, 4000));
const texWall = canvasTex(128, 64, (g, w, h) => { const cols = ['#e53935', '#f5f5f5', '#1e88e5', '#f5f5f5']; for (let i = 0; i < 4; i++) { g.fillStyle = cols[i]; g.fillRect(i * w / 4, 0, w / 4, h); } g.fillStyle = 'rgba(0,0,0,0.35)'; for (let y = 8; y < h; y += 16) g.fillRect(0, y, w, 3); });
const texChecker = canvasTex(64, 64, (g, w, h) => { for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { g.fillStyle = (x + y) % 2 ? '#111' : '#f4f4f4'; g.fillRect(x * 8, y * 8, 8, 8); } });
const texSmoke = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'); const gr = g.createRadialGradient(32, 32, 2, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,0.9)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })();

// ---------------------------------------------------------------- the track
const padMats = [];
const track = new Track(Track.LAYOUTS[settings.track] ? settings.track : 'steez_ring');
const ground = (x, z) => track.ground(x, z);
const wall = (x, z) => track.wall(x, z);
function ribbon(off0, off1, cols, y, mat, uvScale, skipBackward) {
  // strip along the centre line between lateral offsets off0..off1 (functions of the sample), following the ground
  const S = track.S, n = S.length, pos = [], uv = [], idx = [];
  let vAcc = 0;
  for (let i = 0; i <= n; i++) {
    const p = S[i % n];
    if (i > 0) vAcc += 2 / uvScale;
    for (let c = 0; c <= cols; c++) {
      const o = off0(p) + (off1(p) - off0(p)) * c / cols;
      const x = p.x + p.lx * o, z = p.z + p.lz * o;
      pos.push(x, track._h(x, z) + y, z); uv.push(c / cols, vAcc);
    }
  }
  for (let i = 0; i < n; i++) for (let c = 0; c < cols; c++) {
    const a = i * (cols + 1) + c, b = a + cols + 1;
    idx.push(a, b, a + 1, a + 1, b, b + 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx); g.computeVertexNormals();
  const m = new THREE.Mesh(g, mat); m.receiveShadow = true; return m;
}
{
  const H = track.half;
  const cx = track.gx0 + track.nx / 2, cz = track.gz0 + track.nz / 2;
  // runoff, kerbs, road
  const runMat = new THREE.MeshStandardMaterial({ map: texRunoff, roughness: 0.9 }); texRunoff.repeat.set(4, 1);
  scene.add(ribbon(p => H + 1.4, p => H + p.runoff, 3, 0.02, runMat, 10));
  scene.add(ribbon(p => -H - p.runoff, p => -H - 1.4, 3, 0.02, runMat, 10));
  const kerbMat = new THREE.MeshStandardMaterial({ map: texKerb, roughness: 0.7 });
  scene.add(ribbon(p => H, p => H + 1.4, 1, 0.045, kerbMat, 6));
  scene.add(ribbon(p => -H - 1.4, p => -H, 1, 0.045, kerbMat, 6));
  const roadMat = new THREE.MeshStandardMaterial({ map: texAsphalt, roughness: 0.82 });
  scene.add(ribbon(p => -H, p => H, 6, 0.04, roadMat, 18));
  // start / finish
  const st = track.S[track.startIndex];
  const sf = new THREE.Mesh(new THREE.PlaneGeometry(track.width, 2.4), new THREE.MeshStandardMaterial({ map: texChecker, roughness: 0.6 }));
  texChecker.repeat.set(track.width / 2.4 * 2, 2);
  sf.rotation.x = -Math.PI / 2; sf.rotation.z = Math.atan2(st.tx, st.tz) ; sf.position.set(st.x, track._h(st.x, st.z) + 0.06, st.z);
  sf.receiveShadow = true; scene.add(sf);
  // gantry
  const gm = new THREE.MeshStandardMaterial({ color: 0x23262b, roughness: 0.5, metalness: 0.6 });
  for (const s of [-1, 1]) { const post = new THREE.Mesh(new THREE.BoxGeometry(0.6, 7, 0.6), gm); post.position.set(st.x + st.lx * s * (H + 2), track._h(st.x, st.z) + 3.5, st.z + st.lz * s * (H + 2)); post.castShadow = true; scene.add(post); }
  const banner = canvasTex(512, 64, (g, w, h) => { g.fillStyle = '#11131a'; g.fillRect(0, 0, w, h); g.fillStyle = '#4fc3c7'; g.font = 'bold 44px sans-serif'; g.textAlign = 'center'; g.fillText(track.name.toUpperCase(), w / 2, 47); g.fillStyle = '#e53935'; g.fillRect(0, h - 6, w, 6); });
  const beam = new THREE.Mesh(new THREE.BoxGeometry(track.width + 4.6, 1.6, 0.5), [gm, gm, gm, gm, new THREE.MeshStandardMaterial({ map: banner, emissive: 0xffffff, emissiveMap: banner, emissiveIntensity: 0.7 }), new THREE.MeshStandardMaterial({ map: banner, emissive: 0xffffff, emissiveMap: banner, emissiveIntensity: 0.7 })]);
  beam.position.set(st.x, track._h(st.x, st.z) + 6.6, st.z); beam.rotation.y = Math.atan2(st.lx, st.lz) + Math.PI / 2; beam.castShadow = true; scene.add(beam);
  // boost strips: glowing chevrons that scroll toward the direction of travel
  for (const [s0, s1] of track.pads) {
    const S = track.S, pos = [], uv = [], idx = []; let k = 0;
    for (const p of S) { if (p.s < s0 || p.s > s1) continue;
      for (const o of [-H + 1.0, H - 1.0]) { const x = p.x + p.lx * o, z = p.z + p.lz * o; pos.push(x, track._h(x, z) + 0.07, z); uv.push(o < 0 ? 0 : 1, (p.s - s0) / 4); }
      if (k > 0) { const a = (k - 1) * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); } k++; }
    const gg = new THREE.BufferGeometry(); gg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); gg.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); gg.setIndex(idx);
    const tex = canvasTex(128, 128, (c, w, h) => { c.fillStyle = 'rgba(0,0,0,0)'; c.clearRect(0, 0, w, h); c.fillStyle = '#ffb02e'; for (const x0 of [0.18, 0.5, 0.82]) { c.beginPath(); c.moveTo(w * (x0 - 0.13), h * 0.15); c.lineTo(w * x0, h * 0.55); c.lineTo(w * (x0 + 0.13), h * 0.15); c.lineTo(w * (x0 + 0.13), h * 0.45); c.lineTo(w * x0, h * 0.85); c.lineTo(w * (x0 - 0.13), h * 0.45); c.fill(); } });
    tex.repeat.set(3, 1);
    const pm = new THREE.MeshBasicMaterial({ map: tex, transparent: true, toneMapped: false, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -5, color: 0xffffff });
    padMats.push(tex); scene.add(new THREE.Mesh(gg, pm));
  }
  // tyre walls (skip bits that fold back on themselves inside tight corners)
  const wallMat = new THREE.MeshStandardMaterial({ map: texWall, roughness: 0.8 }); texWall.repeat.set(1, 1);
  for (const side of [1, -1]) {
    const S = track.S, n = S.length, pos = [], uv = [], idx = [];
    let k = 0, prev = null, u = 0;
    for (let i = 0; i <= n; i++) {
      const p = S[i % n], o = side * (H + p.runoff + 0.4);
      const x = p.x + p.lx * o, z = p.z + p.lz * o, y = track._h(x, z);
      if (prev) { const d = (x - prev[0]) * p.tx + (z - prev[1]) * p.tz; if (d < 0.2) continue; u += Math.hypot(x - prev[0], z - prev[1]) / 2.5; }
      pos.push(x, y - 0.2, z, x, y + 1.05, z); uv.push(u, 0, u, 1);
      if (k > 0) { const a = (k - 1) * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
      k++; prev = [x, z];
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
    const m = new THREE.Mesh(g, wallMat.clone()); m.material.side = THREE.DoubleSide; m.castShadow = true; m.receiveShadow = true; scene.add(m);
  }
  void cx; void cz;
}

// ---------------------------------------------------------------- worlds (sky, light, scenery)
let world = null, envK = 1;
// the reflection map is a bright room: dim it on every material in the dark worlds (car paint keeps a bit more shine)
function applyEnv() {
  scene.traverse(o => { const ms = o.material ? (Array.isArray(o.material) ? o.material : [o.material]) : [];
    for (const m of ms) if ('envMapIntensity' in m) { if (m.userData.env0 == null) m.userData.env0 = m.envMapIntensity; m.envMapIntensity = m.userData.env0 * (m.name === 'Paint' || m.name === 'Chrome' || m.name === 'Glass' ? Math.max(envK, 0.35) : envK); } });
}
function setWorld(key) {
  if (!WORLDS[key]) key = 'day';
  disposeWorld(world, scene);
  world = buildWorld(key, { track, quality: settings.quality, scene });
  settings.world = key; saveSettings();
  sky.material.uniforms.th.value = world.th;
  sky.material.uniforms.sunD.value.set(...world.sunD).normalize();
  sky.material.uniforms.moonD.value.set(...world.sunD).normalize();
  hemi.color.setHex(world.hemi[0]); hemi.groundColor.setHex(world.hemi[1]); hemi.intensity = world.hemi[2];
  sun.color.setHex(world.sun[0]); sun.intensity = world.sun[1];
  scene.fog.color.setHex(world.fog[0]); scene.fog.near = world.fog[1]; scene.fog.far = world.fog[2];
  renderer.toneMappingExposure = world.exp;
  envK = key === 'night' ? 0.12 : key === 'synth' ? 0.35 : 1;
  applyEnv();
  headlights.forEach(h => h.intensity = world.headlights ? h.userData.on : 0);
  const wb = document.querySelectorAll('[data-act=world]'); wb.forEach(b => b.textContent = 'World: ' + WORLDS[key].name);
}
const WORLD_KEYS = Object.keys(WORLDS);
setWorld(settings.world);

// ---------------------------------------------------------------- the car
let car = new Physics.Car(carParams());
function placeAtStart() { const i = track.startIndex, p = track.S[(i - 6 + track.S.length) % track.S.length]; car.reset([p.x, track._h(p.x, p.z) + 0.05, p.z], track.heading(i)); }
placeAtStart();
const carRoot = new THREE.Group(); scene.add(carRoot);
const wheelNodes = [], caliperNodes = [], bodyG = new THREE.Group();
function stretchBody() {
  const k = car.wb / 2.25; if (bodyG.scale.z === k) return;
  bodyG.scale.z = k; bodyG.position.z = 0.005 * (1 - k);
  flames.forEach(f => { f.position.z = 0.005 + (-2.12 - 0.005) * k; });
}
// headlights (on in the night worlds) + a soft red glow behind
{
  const hl = new THREE.SpotLight(0xfff0d0, 0, 120, 0.42, 0.55, 1.6);
  hl.position.set(0, 0.62, 1.9); hl.target.position.set(0, -0.6, 22); carRoot.add(hl, hl.target);
  hl.userData.on = 9000; headlights.push(hl);
  const tail = new THREE.PointLight(0xff2020, 0, 4, 2); tail.position.set(0, 0.55, -2.6); carRoot.add(tail); tail.userData.on = 3; headlights.push(tail);
  headlights.forEach(h => h.intensity = world.headlights ? h.userData.on : 0);
}
const CORNERS = ['Front_Left', 'Front_Right', 'Rear_Left', 'Rear_Right'];
let modelReady = false;
new GLTFLoader().load('assets/steezkart.glb', gltf => {
  const m = gltf.scene;
  m.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true;
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    for (const mt of mats) { if (mt.name === 'Paint') { mt.metalness = 0.15; mt.roughness = 0.28; mt.envMapIntensity = 1.1; } if (mt.name === 'Glass') { mt.metalness = 0.2; mt.roughness = 0.05; } } } });
  carRoot.add(m); applyEnv();
  CORNERS.forEach((c, i) => { wheelNodes[i] = m.getObjectByName('Wheel_' + c); caliperNodes[i] = m.getObjectByName('BrakeCaliper_' + c); });
  // the body stretches with the wheelbase (wheels don't), about the middle of the car
  const bodyNode = m.getObjectByName('Body'); bodyNode.parent.add(bodyG); bodyG.add(bodyNode);
  modelReady = true;
  $('loading').style.display = 'none';
}, undefined, e => { $('loading').textContent = 'Could not load the car model: ' + e.message; });

// drive the model from the physics state (works for live driving and replays)
const _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _q3 = new THREE.Quaternion(), _v = new THREE.Vector3();
function applyPose(pose) {
  // pose: { x:[3], q:[4], wheels:[{L, off:[3], steer, toe, camber, spin}] }
  const Pc = car.P.com;
  _q.set(pose.q[0], pose.q[1], pose.q[2], pose.q[3]);
  _v.set(-Pc[0], -Pc[1], -Pc[2]).applyQuaternion(_q);
  carRoot.position.set(pose.x[0] + _v.x, pose.x[1] + _v.y, pose.x[2] + _v.z);
  carRoot.quaternion.copy(_q);
  if (!modelReady) return;
  stretchBody();
  for (let i = 0; i < 4; i++) {
    const W = car.W[i], s = pose.wheels[i], wn = wheelNodes[i], cn = caliperNodes[i]; if (!wn) continue;
    const hub = [W.mount[0] + s.off[0], W.mount[1] - s.L + s.off[1], W.mount[2] + s.off[2]];
    wn.position.set(hub[0], hub[1], hub[2]); if (cn) cn.position.copy(wn.position);
    // the model's tyres are 245/40R18 front (653 x 245 mm), 255/40R18 rear (661 x 255 mm): scale to the set size
    { const P = car.P, d = W.front ? P.tyreDF / 0.6532 : P.tyreDR / 0.6612, wd = W.front ? P.tyreWF / 0.245 : P.tyreWR / 0.255; wn.scale.set(wd, d, d); if (cn) cn.scale.set(wd, d, d); }
    // steer about the kingpin (front) / toe (rear), then camber about the wheel's heading, spin about the axle
    const ax = W.front ? W.kAxis : [0, 1, 0];
    _q2.setFromAxisAngle(_v.set(ax[0], ax[1], ax[2]), s.steer + s.toe);
    const wf = _v.set(0, 0, 1).applyQuaternion(_q2).clone();
    _q3.setFromAxisAngle(wf, -W.side * s.camber).multiply(_q2);
    if (cn) cn.quaternion.copy(_q3);
    _q2.setFromAxisAngle(_v.set(1, 0, 0), s.spin);
    wn.quaternion.copy(_q3).multiply(_q2);
  }
}
function livePose() {
  return { x: car.x.slice(), q: car.q.slice(), wheels: car.W.map(w => ({ L: w.L, off: w.offset.slice(), steer: w.front ? w.steer : 0, toe: w.toeNow != null ? w.toeNow : -w.side * (w.front ? car.P.toeF : car.P.toeR), camber: w.camberB || 0, spin: w.spin % (Math.PI * 2) })) };
}

// ---------------------------------------------------------------- effects: smoke, sparks, flames, skids
const SMOKE_N = settings.quality === 'low' ? 160 : 420;
const smokeGeo = new THREE.BufferGeometry();
const smokePos = new Float32Array(SMOKE_N * 3), smokeSize = new Float32Array(SMOKE_N), smokeAlpha = new Float32Array(SMOKE_N);
smokeGeo.setAttribute('position', new THREE.BufferAttribute(smokePos, 3)); smokeGeo.setAttribute('size', new THREE.BufferAttribute(smokeSize, 1)); smokeGeo.setAttribute('alpha', new THREE.BufferAttribute(smokeAlpha, 1));
const smokeMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { map: { value: texSmoke }, scale: { value: 400 } },
  vertexShader: 'attribute float size; attribute float alpha; varying float vA; uniform float scale; void main(){ vA = alpha; vec4 mv = modelViewMatrix*vec4(position,1.0); gl_PointSize = size*scale/(-mv.z); gl_Position = projectionMatrix*mv; }',
  fragmentShader: 'uniform sampler2D map; varying float vA; void main(){ vec4 t = texture2D(map, gl_PointCoord); gl_FragColor = vec4(vec3(0.92), t.a*vA); }' });
const smokePts = new THREE.Points(smokeGeo, smokeMat); smokePts.frustumCulled = false; scene.add(smokePts);
const smoke = []; for (let i = 0; i < SMOKE_N; i++) smoke.push({ life: 0, p: [0, 0, 0], v: [0, 0, 0], s: 1 });
let smokeHead = 0;
function emitSmoke(p, v, s) { const sp = smoke[smokeHead]; smokeHead = (smokeHead + 1) % SMOKE_N; sp.life = 1; sp.p = p.slice(); sp.v = [v[0] * 0.3 + (Math.random() - 0.5), 0.6 + Math.random() * 0.8, v[2] * 0.3 + (Math.random() - 0.5)]; sp.s = s; }
function updateSmoke(dt) {
  for (let i = 0; i < SMOKE_N; i++) {
    const sp = smoke[i];
    if (sp.life > 0) { sp.life -= dt * 0.55; sp.p[0] += sp.v[0] * dt; sp.p[1] += sp.v[1] * dt; sp.p[2] += sp.v[2] * dt; sp.v[0] *= 0.97; sp.v[2] *= 0.97; }
    smokePos[i * 3] = sp.p[0]; smokePos[i * 3 + 1] = sp.p[1]; smokePos[i * 3 + 2] = sp.p[2];
    smokeSize[i] = sp.s * (1.5 + (1 - sp.life) * 4.5); smokeAlpha[i] = Math.max(0, sp.life) * 0.45;
  }
  smokeGeo.attributes.position.needsUpdate = smokeGeo.attributes.size.needsUpdate = smokeGeo.attributes.alpha.needsUpdate = true;
}
// drift sparks (the boost charge colour) + exhaust flames on boost
const SPARK_COLORS = [0xffffff, 0x4fc3ff, 0xff9d2e, 0xff4fd8];
const sparkMat = new THREE.SpriteMaterial({ map: texSmoke, color: 0x4fc3ff, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true });
const sparks = [0, 1].map(() => { const s = new THREE.Sprite(sparkMat); s.scale.set(0.9, 0.9, 1); s.visible = false; scene.add(s); return s; });
const flameMat = new THREE.SpriteMaterial({ map: texSmoke, color: 0x66ccff, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true });
const flames = [0, 1].map(() => { const s = new THREE.Sprite(flameMat); s.visible = false; carRoot.add(s); return s; });
flames[0].position.set(-0.43, 0.235, -2.12); flames[1].position.set(-0.31, 0.235, -2.12);
// skid marks
const SKID_N = 2400;
const skidPos = new Float32Array(SKID_N * 4 * 3), skidA = new Float32Array(SKID_N * 4);
const skidGeo = new THREE.BufferGeometry();
skidGeo.setAttribute('position', new THREE.BufferAttribute(skidPos, 3)); skidGeo.setAttribute('alpha', new THREE.BufferAttribute(skidA, 1));
{ const idx = new Uint32Array(SKID_N * 6); for (let i = 0; i < SKID_N; i++) { const a = i * 4; idx.set([a, a + 1, a + 2, a + 2, a + 1, a + 3], i * 6); } skidGeo.setIndex(new THREE.BufferAttribute(idx, 1)); }
const skidMesh = new THREE.Mesh(skidGeo, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4,
  vertexShader: 'attribute float alpha; varying float vA; void main(){ vA = alpha; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
  fragmentShader: 'varying float vA; void main(){ gl_FragColor = vec4(0.05,0.05,0.05,vA*0.55); }' }));
skidMesh.frustumCulled = false; scene.add(skidMesh);
let skidHead = 0; const skidLast = [null, null, null, null];
function addSkid(i, p, side, a) {
  const l = skidLast[i];
  if (l && Math.hypot(p[0] - l.p[0], p[2] - l.p[2]) < 0.35) return;
  if (l && Math.hypot(p[0] - l.p[0], p[2] - l.p[2]) < 3) {
    const k = skidHead; skidHead = (skidHead + 1) % SKID_N;
    const w = 0.16, put = (j, q, s) => { skidPos.set([q[0] + s[0] * w, q[1] + 0.05, q[2] + s[2] * w], (k * 4 + j) * 3); };
    put(0, l.p, l.s.map(v => -v)); put(1, l.p, l.s); put(2, p, side.map(v => -v)); put(3, p, side);
    skidA.fill(Math.min(1, a), k * 4, k * 4 + 4);
    skidGeo.attributes.position.needsUpdate = skidGeo.attributes.alpha.needsUpdate = true;
  }
  skidLast[i] = { p: p.slice(), s: side.slice() };
}

// ---------------------------------------------------------------- drones (ported from SteezyDrone)
// follow presets: back, side (+ = right), up, fov  (same numbers as SteezyDrone's car-relative presets)
const FOLLOW = [
  { name: 'Rear 3/4 Chase', back: 8.5, side: 2.6, up: 2.5, fov: 58 },
  { name: 'Low Bumper Chase', back: 5.2, side: 0, up: 1.05, fov: 66 },
  { name: 'Tandem Side Door', back: -1.2, side: 5.4, up: 1.45, fov: 52 },
  { name: 'Front Reverse Lead', back: -7.8, side: -2.4, up: 1.85, fov: 50 },
  { name: 'High Helicopter', back: 12.5, side: 4.2, up: 9.5, fov: 48 },
  { name: 'Low Front Fender', back: -3.4, side: 2.9, up: 0.65, fov: 62 },
];
function flatLook(q) { const f = Physics.Q.rot(q, [0, 0, 1]); const l = Math.hypot(f[0], f[2]) || 1; return [f[0] / l, 0, f[2] / l]; }
function droneDesired(pose, cfg) {
  const f = flatLook(pose.q), right = [-f[2], 0, f[0]];           // world right of the car (car x = left)
  return [pose.x[0] - f[0] * cfg.back + right[0] * cfg.side, pose.x[1] + cfg.up, pose.x[2] - f[2] * cfg.back + right[2] * cfg.side];
}
// SteezyDrone's steerTo: chase the target with the car's velocity fed forward, capped relative speed, smoothed
function steerTo(d, target, baseVel, dt, maxRel) {
  let rel = [(target[0] - d.pos[0]) * 2.2, (target[1] - d.pos[1]) * 2.2, (target[2] - d.pos[2]) * 2.2];
  const rl = Math.hypot(rel[0], rel[1], rel[2]); if (rl > maxRel) rel = rel.map(v => v * maxRel / rl);
  const k = Math.min(1, dt * 3.5), want = [baseVel[0] + rel[0], baseVel[1] + rel[1], baseVel[2] + rel[2]];
  const old = d.vel.slice();
  d.vel = d.vel.map((v, i) => v + (want[i] - v) * k);
  d.pos = d.pos.map((v, i) => v + d.vel[i] * dt);
  // tilt like a real quad: lean into the acceleration
  d.acc = d.vel.map((v, i) => (v - old[i]) / Math.max(dt, 1e-4));
}
// a small quad drone model for the escorts
function makeDroneMesh() {
  const g = new THREE.Group(), body = new THREE.MeshStandardMaterial({ color: 0x1b1e24, roughness: 0.4, metalness: 0.5 }), acc = new THREE.MeshStandardMaterial({ color: 0x4fc3c7, emissive: 0x1a6a70 });
  g.add(new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.08, 0.36), body));
  const props = [];
  for (const [x, z] of [[0.22, 0.22], [-0.22, 0.22], [0.22, -0.22], [-0.22, -0.22]]) {
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.03, 0.34), body); arm.position.set(x / 2, 0, z / 2); arm.rotation.y = Math.atan2(x, z); g.add(arm);
    const pr = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.006, 16), new THREE.MeshBasicMaterial({ color: 0x9aa4b0, transparent: true, opacity: 0.35 })); pr.position.set(x, 0.05, z); g.add(pr); props.push(pr);
  }
  const led = new THREE.Mesh(new THREE.SphereGeometry(0.03, 8, 8), acc); led.position.set(0, 0.02, 0.19); g.add(led);
  g.scale.setScalar(1.6); g.userData.props = props;
  return g;
}
const escorts = [0, 1].map(i => ({ mesh: makeDroneMesh(), pos: [0, 5, 0], vel: [0, 0, 0], acc: [0, 0, 0], seed: i * 1.7 }));
escorts.forEach(e => { e.mesh.visible = false; scene.add(e.mesh); });
function escortTarget(i, pose, t) {
  const f = flatLook(pose.q), right = [-f[2], 0, f[0]], bob = Math.sin(t * 1.3 + escorts[i].seed) * 0.25;
  if (i === 0) { const a = t * 0.45, r = 7.0; return [pose.x[0] + Math.cos(a) * r, pose.x[1] + 3.2 + bob, pose.x[2] + Math.sin(a) * r]; }   // orbit
  const side = 2.5, back = 7.7, up = 3.1 + bob;                                                                                               // chase swarm slot
  return [pose.x[0] - f[0] * back + right[0] * side, pose.x[1] + up, pose.x[2] - f[2] * back + right[2] * side];
}

// ---------------------------------------------------------------- replay buffer (last 60 s at 30 Hz)
const REC_HZ = 30, REC_MAX = REC_HZ * 60;
let rec = [], recT = 0;
function record(dt) {
  recT += dt; if (recT < 1 / REC_HZ) return; recT -= 1 / REC_HZ;
  const p = livePose(); p.v = car.v.slice(); p.rpm = car.rpm; p.thr = lastInp.throttle; p.slip = car.W[2].slipVel; p.boost = car.boostT > 0 ? car.boostLevel : 0; p.chg = car.chargeLevel || 0;
  p.cp = car.W.map(w => w.cpW.slice()); p.sv = car.W.map(w => w.slipVel); p.ls = car.W.map(w => { const s = car.dirWorld(w.wsB || [1, 0, 0]); return [s[0], s[1], s[2]]; });
  rec.push(p); if (rec.length > REC_MAX) rec.shift();
}
const replay = { on: false, t: 0, speed: 1, cam: 0, paused: false, drone: { pos: [0, 0, 0], vel: [0, 0, 0], acc: [0, 0, 0] } };
const REPLAY_CAMS = ['Drone: Rear 3/4 Chase', 'Drone: Low Bumper Chase', 'Drone: Tandem Side Door', 'Drone: Front Reverse Lead', 'Drone: High Helicopter', 'Drone: Low Front Fender', 'Ride the orbit drone', 'Ride the chase drone', 'Trackside TV'];
function replayPose(t) {
  const f = t * REC_HZ, i = Math.floor(f), a = rec[Math.max(0, Math.min(rec.length - 1, i))], b = rec[Math.max(0, Math.min(rec.length - 1, i + 1))], u = f - i;
  const L = (x, y) => x + (y - x) * u;
  const qa = new THREE.Quaternion(...a.q), qb = new THREE.Quaternion(...b.q); qa.slerp(qb, u);
  return { x: a.x.map((v, k) => L(v, b.x[k])), q: [qa.x, qa.y, qa.z, qa.w], v: a.v.map((v, k) => L(v, b.v[k])),
    wheels: a.wheels.map((w, k) => ({ L: L(w.L, b.wheels[k].L), off: w.off.map((v, j) => L(v, b.wheels[k].off[j])), steer: L(w.steer, b.wheels[k].steer), toe: w.toe, camber: L(w.camber, b.wheels[k].camber), spin: w.spin + angDiff(w.spin, b.wheels[k].spin) * u })),
    rpm: L(a.rpm, b.rpm), thr: a.thr, slip: a.slip, boost: a.boost, chg: a.chg, cp: a.cp, sv: a.sv, ls: a.ls };
}
const angDiff = (a, b) => { let d = (b - a) % (2 * Math.PI); if (d > Math.PI) d -= 2 * Math.PI; if (d < -Math.PI) d += 2 * Math.PI; return d; };
function startReplay() {
  if (rec.length < REC_HZ * 2) { showPanel(null); flash('Drive a little first, then replay'); return; }
  replay.on = true; replay.t = 0; replay.paused = false; replay.speed = 1;
  const p = replayPose(0); replay.drone.pos = droneDesired(p, FOLLOW[0]); replay.drone.vel = [0, 0, 0];
  escorts.forEach((e, i) => { e.pos = escortTarget(i, p, 0); e.vel = [0, 0, 0]; e.mesh.visible = true; });
  showPanel(null); $('replayBar').style.display = 'flex'; $('hud').style.display = 'none'; Input.showTouch(false);
}
function stopReplay() { replay.on = false; escorts.forEach(e => e.mesh.visible = false); $('replayBar').style.display = 'none'; $('hud').style.display = ''; Input.showTouch(Input.isTouch); skidLast.fill(null); }

// ---------------------------------------------------------------- camera
const CAMS = ['Chase', 'Far chase', 'Bumper', 'Hood', 'Drone chase'];
const camState = { pos: new THREE.Vector3(), look: new THREE.Vector3(), init: false, drone: { pos: [0, 0, 0], vel: [0, 0, 0], acc: [0, 0, 0] } };
function updateCamera(dt, pose) {
  const p = new THREE.Vector3(...pose.x), q = new THREE.Quaternion(...pose.q);
  const fwd = new THREE.Vector3(0, 0, 1).applyQuaternion(q), vel = new THREE.Vector3(...(pose.v || car.v));
  const spd = vel.length();
  const flatF = new THREE.Vector3(fwd.x, 0, fwd.z).normalize();
  // chase cams look along a blend of the car's nose and where it's going, so drifts stay framed
  const dir = spd > 3 ? flatF.clone().lerp(new THREE.Vector3(vel.x, 0, vel.z).normalize(), 0.45).normalize() : flatF;
  let want, look, fov = 62 + Math.min(14, spd * 0.25) + (car.boostT > 0 && !replay.on ? 8 : 0);
  const mode = settings.camera;
  if (settings.geoView && geo.cam > 0 && !replay.on) {          // geometry cams: fixed to the car, like a K&C rig
    const C = [null, [[0, 0.5, 6.5], [0, 0.42, 0.9]], [[0, 0.55, -6.5], [0, 0.45, -1.1]], [[6.8, 0.7, 0], [0, 0.5, 0]], [[-2.6, 2.4, 3.6], [0, 0.4, 0.6]]][geo.cam];
    const toW = v => new THREE.Vector3(...v).sub(new THREE.Vector3(...car.P.com)).applyQuaternion(q).add(p);
    camera.position.copy(toW(C[0])); camera.up.copy(new THREE.Vector3(0, 1, 0).applyQuaternion(q)); camera.lookAt(toW(C[1]));
    camera.up.set(0, 1, 0); fov = 34; camState.init = false;
  } else if (mode === 0 || mode === 1) {
    const back = mode === 0 ? 6.4 : 9.5, up = mode === 0 ? 2.3 : 3.6;
    want = p.clone().addScaledVector(dir, -back).add(new THREE.Vector3(0, up, 0));
    look = p.clone().addScaledVector(dir, 3).add(new THREE.Vector3(0, 0.6, 0));
    if (!camState.init) { camState.pos.copy(want); camState.look.copy(look); camState.init = true; }
    camState.pos.lerp(want, 1 - Math.exp(-dt * 7)); camState.look.lerp(look, 1 - Math.exp(-dt * 12));
    const gh = track._h(camState.pos.x, camState.pos.z) + 0.6; if (camState.pos.y < gh) camState.pos.y = gh;
    camera.position.copy(camState.pos); camera.lookAt(camState.look);
  } else if (mode === 2 || mode === 3) {
    const lp = mode === 2 ? new THREE.Vector3(0, 0.75, 2.05) : new THREE.Vector3(0, 1.25, 0.9);
    lp.sub(new THREE.Vector3(...car.P.com)).applyQuaternion(q).add(p);
    camera.position.copy(lp); camera.quaternion.copy(q).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI));
    fov = 72; camState.init = false;
  } else {
    const d = camState.drone, tgt = droneDesired(pose, FOLLOW[0]);
    if (!camState.init) { d.pos = tgt.slice(); d.vel = [0, 0, 0]; camState.init = true; }
    steerTo(d, tgt, pose.v || car.v, dt, 18);
    camera.position.set(...d.pos); camera.lookAt(p.x, p.y + 0.5, p.z);
    camera.rotateZ(clamp(-(d.acc[0] * fwd.z - d.acc[2] * fwd.x) * 0.004, -0.15, 0.15));   // a little drone bank
    fov = FOLLOW[0].fov;
  }
  camera.fov += (fov - camera.fov) * Math.min(1, dt * 4); camera.updateProjectionMatrix();
}
function updateReplayCamera(dt, pose, t) {
  const p = pose.x, cam = replay.cam;
  escorts.forEach((e, i) => {
    steerTo(e, escortTarget(i, pose, t), pose.v, dt, 16);
    e.mesh.position.set(...e.pos);
    const tilt = new THREE.Euler(clamp(e.acc[2] * 0.03, -0.5, 0.5), Math.atan2(p[0] - e.pos[0], p[2] - e.pos[2]), clamp(-e.acc[0] * 0.03, -0.5, 0.5), 'YXZ');
    e.mesh.rotation.copy(tilt);
    e.mesh.userData.props.forEach(pr => pr.rotation.y += dt * 60);
  });
  if (cam < 6) {
    const cfg = FOLLOW[cam], d = replay.drone;
    steerTo(d, droneDesired(pose, cfg), pose.v, dt, 18);
    camera.position.set(...d.pos); camera.lookAt(p[0], p[1] + 0.4, p[2]);
    camera.fov = cfg.fov;
  } else if (cam === 6 || cam === 7) {
    const e = escorts[cam - 6]; e.mesh.visible = false;
    camera.position.set(...e.pos); camera.lookAt(p[0], p[1] + 0.4, p[2]); camera.fov = 55;
  } else {
    // trackside: the nearest of a ring of fixed cameras along the circuit
    const i = track.locate(p[0], p[2], replay.lastIdx); replay.lastIdx = i;
    const ci = Math.round(i / 45) * 45 % track.S.length, s = track.S[ci], side = (Math.floor(ci / 45) % 2) ? 1 : -1;
    const off = track.half + s.runoff + 3;
    camera.position.set(s.x + s.lx * off * side, track._h(s.x, s.z) + 3.5, s.z + s.lz * off * side);
    camera.lookAt(p[0], p[1] + 0.4, p[2]);
    const dist = Math.hypot(p[0] - camera.position.x, p[2] - camera.position.z); camera.fov = clamp(1600 / Math.max(dist, 8), 12, 60);
  }
  if (cam !== 6) escorts[0].mesh.visible = true; if (cam !== 7) escorts[1].mesh.visible = true;
  camera.updateProjectionMatrix();
}

// ---------------------------------------------------------------- laps
const lap = { idx: track.startIndex, progress: 0, cur: 0, last: null, best: Store.get('best.' + track.name, null), started: false, cps: 0, prevIdx: track.startIndex };
function updateLap(dt) {
  const n = track.S.length, i = track.locate(car.x[0], car.x[2], lap.prevIdx);
  const step = (i - lap.prevIdx + n) % n;
  if (step < n / 2) lap.progress += step; else lap.progress -= (n - step);
  lap.prevIdx = i;
  if (lap.started) lap.cur += dt;
  // crossed the start line going forwards
  const rel = (i - track.startIndex + n) % n, prel = (i - step - track.startIndex + n) % n;
  if (step > 0 && step < n / 2 && prel > n - 20 && rel < 20) {
    if (lap.started && lap.progress > n * 0.9) {
      lap.last = lap.cur;
      if (lap.best == null || lap.cur < lap.best) { lap.best = lap.cur; Store.set('best.' + track.name, lap.best); flash('NEW BEST LAP ' + fmtTime(lap.cur)); }
      else flash('LAP ' + fmtTime(lap.cur));
    }
    lap.started = true; lap.cur = 0; lap.progress = 0;
  }
  return i;
}
let flashT = 0;
function flash(txt) { const el = $('flash'); el.textContent = txt; el.style.opacity = 1; flashT = 2.2; }

// ---------------------------------------------------------------- minimap
const mini = $('minimap'), mctx = mini.getContext('2d');
function drawMinimap(i) {
  if (!settings.minimap) { mini.style.display = 'none'; return; } mini.style.display = '';
  const w = mini.width, h = mini.height; mctx.clearRect(0, 0, w, h);
  const S = track.S; let a = 1e9, b = -1e9, c = 1e9, d = -1e9; for (const p of S) { a = Math.min(a, p.x); b = Math.max(b, p.x); c = Math.min(c, p.z); d = Math.max(d, p.z); }
  const sc = Math.min((w - 16) / (b - a), (h - 16) / (d - c)), ox = (w - (b - a) * sc) / 2, oz = (h - (d - c) * sc) / 2;
  const X = x => w - (ox + (x - a) * sc), Z = z => h - (oz + (z - c) * sc);
  mctx.lineWidth = 5; mctx.strokeStyle = 'rgba(255,255,255,0.75)'; mctx.beginPath();
  S.forEach((p, k) => k ? mctx.lineTo(X(p.x), Z(p.z)) : mctx.moveTo(X(p.x), Z(p.z))); mctx.closePath(); mctx.stroke();
  const st = S[track.startIndex]; mctx.fillStyle = '#e53935'; mctx.fillRect(X(st.x) - 3, Z(st.z) - 3, 6, 6);
  mctx.fillStyle = '#4fc3c7'; mctx.beginPath(); mctx.arc(X(car.x[0]), Z(car.x[2]), 5, 0, 7); mctx.fill();
}

// ---------------------------------------------------------------- HUD
function speedText(ms) { return settings.units === 'mph' ? [Math.round(Math.abs(ms) * 2.23694), 'MPH'] : [Math.round(Math.abs(ms) * 3.6), 'KM/H']; }
let lastInp = { throttle: 0 };
function updateHUD(dt) {
  const [sp, u] = speedText(car.speed());
  $('spd').textContent = sp; $('spdU').textContent = u;
  $('gear').textContent = car.gear === -1 ? 'R' : car.gear === 0 ? 'N' : car.gear;
  $('gear').style.opacity = car.clutchIn ? 0.4 : 1;      // dimmed = clutch in (pedal or e-brake)
  $('rpmBar').style.width = clamp(car.rpm / car.P.redline, 0, 1) * 100 + '%';
  $('rpmBar').style.background = car.rpm > car.P.redline - 400 ? '#ff5252' : '#4fc3c7';
  $('lapCur').textContent = lap.started ? fmtTime(lap.cur) : 'cross the line';
  $('lapBest').textContent = fmtTime(lap.best); $('lapLast').textContent = fmtTime(lap.last);
  // drift charge meter
  const ch = car.boostCharge || 0, lvl = car.chargeLevel || 0;
  $('drift').style.display = settings.boost ? '' : 'none';
  $('driftFill').style.width = clamp(ch / 4.2, 0, 1) * 100 + '%';
  $('driftFill').style.background = ['#9e9e9e', '#4fc3ff', '#ff9d2e', '#ff4fd8'][lvl];
  $('driftAng').textContent = car.drift ? Math.round(car.drift / DEG) + '°' : '';
  // steering feel meter: real kingpin torque
  const ft = clamp(car.steerTorque / 450, -1, 1);
  $('ffbFill').style.left = (50 + Math.min(0, -ft) * 50) + '%'; $('ffbFill').style.width = Math.abs(ft) * 50 + '%';
  $('dev').textContent = { keyboard: 'keyboard', pad: 'controller', wheel: 'wheel', touch: 'touch' }[lastInp.device] + (lastInp.gearSel != null ? ' · H-pattern' : (lastInp.manual != null ? lastInp.manual : settings.manual) ? ' · manual' : '') + (lastInp.device === 'wheel' ? ' · no assists' + (FFB.supported ? ' · ' + FFB.note : '') : '');
  if (flashT > 0) { flashT -= dt; if (flashT <= 0) $('flash').style.opacity = 0; }
  updateTyreHud(); updateGeoView();
  if (settings.telemetry) {
    const W = car.W;
    const row = (lab, f) => `<tr><td>${lab}</td>${W.map(f).map(v => `<td>${v}</td>`).join('')}</tr>`;
    $('telem').style.display = 'block';
    $('telem').innerHTML = `<table><tr><td></td><td>FL</td><td>FR</td><td>RL</td><td>RR</td></tr>
      ${row('load N', w => w.Fz.toFixed(0))}${row('susp mm', w => ((w.Ls - w.L) * 1000).toFixed(0))}${row('steer °', w => (w.steer / DEG).toFixed(1))}
      ${row('camber °', w => ((w.leanG || 0) * w.side * -1 / DEG).toFixed(1))}${row('slip m/s', w => (w.slipVel || 0).toFixed(1))}${row('tyre °C', w => (w.tS || 0).toFixed(0) + '/' + (w.tC || 0).toFixed(0))}${row('temp grip', w => ((w.tGrip || 1) * 100).toFixed(1) + '%')}${row('grip', w => w.surf)}</table>
      <div>kingpin torque ${car.steerTorque.toFixed(0)} N·m · jacking (hub drop) ${(car.jack * 1000).toFixed(1)} mm · slide ${(car.slipAngle / DEG).toFixed(0)}° · ${car.rpm.toFixed(0)} rpm</div>`;
  } else $('telem').style.display = 'none';
}

// ---------------------------------------------------------------- geometry view (nodes + links on the car)
const GEO_CAMS = ['your camera', 'front view', 'rear view', 'side view', 'front corner'];
addEventListener('keydown', e => { if ((e.key === 'v' || e.key === 'V') && settings.geoView && !e.repeat) { geo.cam = (geo.cam + 1) % GEO_CAMS.length; flash('Geometry: ' + GEO_CAMS[geo.cam]); } });
addEventListener('keydown', e => { if ((e.key === 'g' || e.key === 'G') && !e.repeat && !(e.target && /INPUT|SELECT/.test(e.target.tagName))) { settings.geoView = !settings.geoView; saveSettings(); } });
const geo = { group: null, lines: null, pts: null, panel: null, xray: false, cam: 0 };
const GEO_MAX = 160;
function geoInit() {
  geo.group = new THREE.Group(); geo.group.renderOrder = 999; carRoot.add(geo.group);
  const lg = new THREE.BufferGeometry();
  lg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(GEO_MAX * 6), 3));
  lg.setAttribute('color', new THREE.BufferAttribute(new Float32Array(GEO_MAX * 6), 3));
  geo.lines = new THREE.LineSegments(lg, new THREE.LineBasicMaterial({ vertexColors: true, depthTest: false, transparent: true, toneMapped: false }));
  const pg = new THREE.BufferGeometry();
  pg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(GEO_MAX * 3), 3));
  pg.setAttribute('color', new THREE.BufferAttribute(new Float32Array(GEO_MAX * 3), 3));
  geo.pts = new THREE.Points(pg, new THREE.PointsMaterial({ size: 9, sizeAttenuation: false, vertexColors: true, depthTest: false, transparent: true, toneMapped: false }));
  geo.lines.renderOrder = geo.pts.renderOrder = 999; geo.lines.frustumCulled = geo.pts.frustumCulled = false;
  geo.group.add(geo.lines, geo.pts);
  geo.panel = document.createElement('div');
  geo.panel.style.cssText = 'position:fixed;right:8px;top:190px;font:11px/1.4 ui-monospace,monospace;color:#e8f4ff;background:rgba(0,0,0,.55);padding:8px 10px;border-radius:8px;pointer-events:none;z-index:6;white-space:pre';
  document.body.appendChild(geo.panel);
  if (document.body.classList.contains('touch')) { geo.panel.style.pointerEvents = 'auto'; geo.panel.addEventListener('click', () => { geo.cam = (geo.cam + 1) % GEO_CAMS.length; }); }
}
function setXray(on) {
  if (geo.xray === on || !modelReady) return; geo.xray = on;
  const wheelSet = new Set(); wheelNodes.concat(caliperNodes).forEach(n => n && n.traverse(o => wheelSet.add(o)));
  carRoot.traverse(o => { if (!o.isMesh || wheelSet.has(o) || o === geo.lines) return;
    (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => { if (on) { m.userData.x = [m.transparent, m.opacity, m.depthWrite]; m.transparent = true; m.opacity = 0.18; m.depthWrite = false; }
      else if (m.userData.x) { [m.transparent, m.opacity, m.depthWrite] = m.userData.x; } m.needsUpdate = true; }); });
}
const GC = { king: [1, 0.85, 0.2], arm: [0.3, 0.9, 1], body: [1, 1, 1], rc: [1, 0.3, 0.9], ic: [1, 0.55, 0.9], force: [1, 0.5, 0.1], up: [0.4, 1, 0.4], axle: [0.75, 0.75, 0.8], cg: [1, 1, 0.3] };
function updateGeoView() {
  const on = !!settings.geoView && !panel;
  if (!geo.group) { if (!on) return; geoInit(); }
  geo.group.visible = on; geo.panel.style.display = on ? 'block' : 'none'; setXray(on);
  if (!on) return;
  const P = car.P, W = car.W, lp = geo.lines.geometry.attributes.position.array, lc = geo.lines.geometry.attributes.color.array;
  const pp = geo.pts.geometry.attributes.position.array, pc = geo.pts.geometry.attributes.color.array;
  let nl = 0, np = 0;
  const L = (a, b, c) => { if (nl >= GEO_MAX) return; lp.set(a, nl * 6); lp.set(b, nl * 6 + 3); lc.set(c, nl * 6); lc.set(c, nl * 6 + 3); nl++; };
  const Pt = (a, c) => { if (np >= GEO_MAX) return; pp.set(a, np * 3); pc.set(c, np * 3); np++; };
  // model-space helpers: a front-view point (u outboard, v up) relative to a wheel's static hub
  const fv = (w, u, v) => [w.hub0[0] + w.side * u, w.hub0[1] + v, w.hub0[2]];
  const hubNow = w => [w.mount[0] + w.offset[0], w.mount[1] - w.L + w.offset[1], w.mount[2] + w.offset[2]];
  const ground = 0;   // model origin is on the road at static ride
  for (const w of W) {
    const h = hubNow(w), comp = w.Ls - w.L, cp = [h[0], h[1] - w.r, h[2]];
    if (w.front && car.strut) {
      const g = car.strut.look(comp), S = fv(w, car.strut.S[0], car.strut.S[1]), A = fv(w, car.strut.A[0], car.strut.A[1]), B = fv(w, g.B[0], g.B[1]);
      L(S, B, GC.king); L(A, B, GC.arm); L(B, h, GC.arm); Pt(S, GC.king); Pt(B, GC.arm); Pt(A, GC.body);
      // kingpin line down to the road, instant centre, roll-centre line
      const e = [S[0] - B[0], S[1] - B[1]], t = (B[1] - cp[1]) / (e[1] || 1e-6); L(B, [B[0] - e[0] * t, cp[1], B[2]], GC.king);
      const ic = fv(w, g.ic[0], g.ic[1]); if (Math.abs(g.ic[0]) < 6 && Math.abs(g.ic[1]) < 4) { const k = cp[0] / ((cp[0] - ic[0]) || 1e-6);    // guide line from the tyre toward the instant centre, drawn only to the car's centreline (= the roll centre)
        L(cp, k > 0 && k < 1 ? [0, cp[1] + (ic[1] - cp[1]) * k, cp[2]] : ic, GC.ic); }
    } else if (w.front) {
      const k = w.kAxis, gp = [w.hub0[0] + w.gPt[0], w.hub0[1] + w.gPt[1] + comp, w.hub0[2] + w.gPt[2]];
      L(gp, [gp[0] + k[0] * 0.75, gp[1] + k[1] * 0.75, gp[2] + k[2] * 0.75], GC.king);
      L([w.mount[0], w.mount[1], w.mount[2]], h, GC.arm); Pt(w.mount, GC.body);
    } else if (P.suspR !== 'solid') { L([w.mount[0], w.mount[1], w.mount[2]], h, GC.arm); Pt(w.mount, GC.body); }
    Pt(h, GC.axle);
    // tyre force (orange) and link force (green) at the contact patch
    if (w.contact) {
      const s = 1 / 6000; L(cp, [cp[0] + w.fyB * s, cp[1], cp[2] + w.fxB * s], GC.force);
      if (Math.abs(w.V) > 30) L(cp, [cp[0], cp[1] + w.V * s * 2, cp[2]], GC.up);
    }
  }
  const zF = W[0].hub0[2], zR = W[2].hub0[2];
  if (P.suspR === 'solid') {
    const hl = hubNow(W[2]), hr = hubNow(W[3]), mid = [(hl[0] + hr[0]) / 2, (hl[1] + hr[1]) / 2, (hl[2] + hr[2]) / 2];
    L(hl, hr, GC.axle);
    // springs on the axle
    const sx = car.trackR / 2 * P.springTrackR, dy = (hl[1] - hr[1]) / car.trackR;
    for (const sd of [1, -1]) { const ax = [sd * sx, mid[1] + dy * sd * sx, mid[2]]; L(ax, [sd * sx, W[2].mount[1], mid[2]], GC.up); Pt([sd * sx, W[2].mount[1], mid[2]], GC.body); }
    // panhard bar: body end fixed to the body, axle end rides on the axle
    const b = P.panhardBody, half = P.panhardLen / 2, zP = mid[2] - 0.12;
    const bodyEnd = [b * half, P.panhardH + half * Math.tan(P.panhardAng), zP];
    const axleEnd = [-b * half, mid[1] - W[2].r + P.panhardH - half * Math.tan(P.panhardAng) + dy * (-b * half), zP];
    L(bodyEnd, axleEnd, GC.arm); Pt(bodyEnd, GC.body); Pt(axleEnd, GC.arm);
    // torque arm to its front mount
    const front = [0.12, mid[1] + 0.06, mid[2] + P.taLen]; L([0.12, mid[1] + 0.08, mid[2]], front, GC.arm); Pt(front, GC.body);
  }
  // roll centres, roll axis, CG
  const rcF = [0, ground + (car.geo.rcF || 0), zF], rcR = [0, ground + (car.geo.rcR || 0), zR];
  Pt(rcF, GC.rc); Pt(rcR, GC.rc); L(rcF, rcR, GC.rc); Pt(P.com, GC.cg);
  geo.lines.geometry.setDrawRange(0, nl * 2); geo.pts.geometry.setDrawRange(0, np);
  geo.lines.geometry.attributes.position.needsUpdate = geo.lines.geometry.attributes.color.needsUpdate = true;
  geo.pts.geometry.attributes.position.needsUpdate = geo.pts.geometry.attributes.color.needsUpdate = true;
  // numbers
  const g = car.geo, d = v => (v / DEG).toFixed(1) + '°', mm = v => (v * 1000).toFixed(0) + ' mm';
  const camb = W.map(w => d(w.camberB || 0)).join(' ');
  let t = `GEOMETRY  ${P.suspF === 'strut' ? 'strut' : 'simple'} / ${P.suspR === 'solid' ? 'solid axle' : 'independent'}  links ${P.linkForces ? 'on' : 'off'}\n`;
  t += `camber FL FR RL RR  ${camb}\n`;
  if (car.strut) { const a = car.strut.look(W[0].Ls - W[0].L), b = car.strut.look(W[1].Ls - W[1].L); t += `KPI  ${d(a.kpi)} ${d(b.kpi)}   scrub ${mm(a.scrub)} ${mm(b.scrub)}\n`; }
  t += `roll centre  F ${mm(g.rcF || 0)}  R ${mm(g.rcR || 0)}\n`;
  if (P.suspR === 'solid') t += `panhard ${d(g.panhard || 0)}  axle roll ${d(g.axleRoll || 0)}  anti-squat ${((g.antiSquat || 0) * 100).toFixed(0)}%\n`;
  if (car.strut) t += `anti-dive ${((g.antiDive || 0) * 100).toFixed(0)}%\n`;
  t += `link force (N) ${W.map(w => (w.V || 0).toFixed(0)).join(' ')}\n`;
  t += `yellow kingpin · blue arms · pink roll centres\norange tyre force · green link/spring\nV: ${GEO_CAMS[geo.cam]} (cycle)`;
  geo.panel.textContent = t;
}

// tyre temperature widget: four little tyres, blue cold -> green working -> red overheated
let tyreHud = null;
function tyreColor(t) {
  const k = t < 60 ? (t - 20) / 40 : t <= 160 ? 1 : 1 + (t - 160) / 80;   // 0 cold, 1 in window, 2 cooked
  const c = k < 1 ? [60 + 40 * k, 140 + 80 * Math.max(0, k), 255 - 175 * Math.max(0, k)] : [80 + 175 * Math.min(1, k - 1), 220 - 160 * Math.min(1, k - 1), 80 - 40 * Math.min(1, k - 1)];
  return `rgb(${c.map(v => Math.round(clamp(v, 0, 255))).join(',')})`;
}
function updateTyreHud() {
  if (!tyreHud) {
    tyreHud = document.createElement('div'); tyreHud.id = 'tyreHud';
    tyreHud.style.cssText = 'position:fixed;left:14px;bottom:118px;display:grid;grid-template-columns:repeat(2,13px);gap:4px 12px;padding:6px 8px;border-radius:8px;background:rgba(0,0,0,.35);pointer-events:none;z-index:5';
    tyreHud.title = 'Tyre temps';
    for (let i = 0; i < 4; i++) { const d = document.createElement('div'); d.style.cssText = 'width:13px;height:22px;border-radius:4px'; tyreHud.appendChild(d); }
    if (document.body.classList.contains('touch')) { tyreHud.style.bottom = 'auto'; tyreHud.style.top = '104px'; }
    document.body.appendChild(tyreHud);
  }
  const show = settings.tyreHud !== false && !panel;
  tyreHud.style.display = show ? 'grid' : 'none';
  if (show) car.W.forEach((w, i) => { tyreHud.children[i].style.background = tyreColor(w.tS || 25); });
}

// ---------------------------------------------------------------- menus
const panels = ['title', 'pause', 'garage', 'controls', 'settingsP', 'wizard'];
let panel = 'title';
function showPanel(p) {
  panel = p; for (const id of panels) $(id).style.display = id === p ? 'flex' : 'none';
  Sound.pause(!!p && p !== 'title');
  if (p) { const f = $(p).querySelector('[data-nav]'); if (f) f.focus(); }
  Input.showTouch(!p && Input.isTouch && !replay.on);
}
function navMove(d) {
  if (!panel) return; const els = Array.from($(panel).querySelectorAll('[data-nav]')).filter(e => e.offsetParent);
  let i = els.indexOf(document.activeElement); i = (i + d + els.length) % els.length; els[i] && els[i].focus(); els[i] && els[i].scrollIntoView({ block: 'nearest' });
}
function navAdjust(d) { const el = document.activeElement; if (el && el.type === 'range') { el.value = +el.value + d * (+el.step || 1); el.dispatchEvent(new Event('input')); } else if (el && el.tagName === 'SELECT') { el.selectedIndex = clamp(el.selectedIndex + d, 0, el.options.length - 1); el.dispatchEvent(new Event('change')); } }
document.addEventListener('click', e => {
  const b = e.target.closest('[data-act]'); if (!b) return;
  Sound.start();
  const a = b.dataset.act;
  if (a === 'track') { const ks = Object.keys(Track.LAYOUTS); settings.track = ks[(ks.indexOf(settings.track) + 1) % ks.length]; saveSettings(); location.reload(); return; }
  if (a === 'world') { const i = WORLD_KEYS.indexOf(settings.world); setWorld(WORLD_KEYS[(i + 1) % WORLD_KEYS.length]); return; }
  if (a === 'play') { showPanel(null); placeAtStart(); lap.started = false; lap.cur = 0; }
  if (a === 'resume') showPanel(null);
  if (a === 'restart') { showPanel(null); rebuildCar(); placeAtStart(); lap.started = false; }
  if (a === 'garage') { buildGarage(); showPanel('garage'); }
  if (a === 'controls') { buildControls(); showPanel('controls'); }
  if (a === 'settings') { buildSettings(); showPanel('settingsP'); }
  if (a === 'back') showPanel(car.started ? 'pause' : 'title');
  if (a === 'replay') startReplay();
  if (a === 'garageApply') { saveSetup(); rebuildCar(true); showPanel(car.started ? 'pause' : 'title'); }
  if (a === 'garageReset') { setup = setupDefaults(); buildGarage(); }
  if (a === 'wizard') startWizard(b.dataset.kind);
  if (a === 'wizCancel') { Input.wizardCancel(); buildControls(); showPanel('controls'); }
  if (a === 'wizSkip') { const w = Input.wizardSkip(); if (w && w.done) { buildControls(); showPanel('controls'); } }
  if (a === 'wheelInfo') FFB.saveInfo().then(m => flash(m));
  if (a === 'ffb') { if (!FFB.on) flash('Pick your wheel in the browser popup'); (FFB.on ? FFB.disconnect() : FFB.connect()).then(() => {
    buildControls(); flash(!FFB.on ? 'Force feedback: ' + FFB.status : FFB.ready ? 'Wheel connected: force feedback is on' : 'Connected! Now do the nudge test');
    const n = document.querySelector('[data-act=ffbNudge], [data-act=ffb]'); if (n) n.scrollIntoView({ block: 'center' }); }); }
  if (a === 'ffbNudge') FFB.nudge();
  if (a === 'ffbLeft' || a === 'ffbRight' || a === 'ffbNone') { FFB.answer({ ffbLeft: 'left', ffbRight: 'right', ffbNone: 'none' }[a]); buildControls(); flash(a === 'ffbNone' ? 'Next nudge will be a bit stronger' : 'Direction saved: force feedback is ready'); }
  if (a === 'tilt') { (Input.tilt.on ? (Input.tiltOff(), Promise.resolve()) : Input.tiltEnable()).then(() => buildControls()); }
  if (a === 'rpPlay') replay.paused = !replay.paused;
  if (a === 'rpSlow') replay.speed = replay.speed === 1 ? 0.35 : replay.speed === 0.35 ? 0.1 : 1;
  if (a === 'rpCam') replay.cam = (replay.cam + 1) % REPLAY_CAMS.length;
  if (a === 'rpBack') replay.t = Math.max(0, replay.t - 5);
  if (a === 'rpExit') { stopReplay(); showPanel('pause'); }
});
function rebuildCar(keepPlace) {
  const x = car.x.slice(), q = car.q.slice(), v = car.v.slice(), started = car.started;
  car = new Physics.Car(carParams()); car.started = started; car.onBoost = onBoost; car.onTrick = onTrick;
function onTrick(kind, n) {
  if (kind === 'spin') { flash(n === 1 ? '360!' : n === 2 ? 'DOUBLE 360!' : n + 'x 360!'); Haptics.hit && Haptics.hit('boost'); }
  if (kind === 'bailed') flash(n ? 'Landed sideways!' : 'Too late!');
}
car.onTrick = onTrick;
  if (keepPlace) { const i = track.locate(x[0], x[2]); const p = track.S[i]; car.reset([p.x, track._h(p.x, p.z) + 0.05, p.z], track.heading(i)); }
  void q; void v;
}
function stockOf(t) { return t[0] === 'powerMul' ? 1 : Physics.DEFAULT[t[0]]; }
function isStock(t, v) { const d = D[t[5]]; return Math.abs(d[0](v) - d[0](stockOf(t))) < (+t[4]) * 0.5; }
// ---- setup codes: only what differs from stock, as short readable JSON
function setupCode() {
  const st = setupDefaults(), diff = {};
  for (const [k, v] of Object.entries(setup)) {
    const s = st[k]; const t = TUNE.find(x => x[0] === k);
    if (t ? !isStock(t, v) : JSON.stringify(s) !== JSON.stringify(v)) diff[k] = typeof v === 'number' ? +v.toPrecision(5) : v;
  }
  return 'SK1' + JSON.stringify({ build: BUILD, setup: diff, assistPad: settings.assistPad, assistTouch: settings.assistTouch });
}
function shareCopy() {
  const code = setupCode(), box = $('shareBox');
  box.style.display = 'block'; $('shareApply').style.display = 'none'; box.value = code; box.select();
  (navigator.clipboard && navigator.clipboard.writeText ? navigator.clipboard.writeText(code) : Promise.reject()).then(() => flash('Setup code copied'), () => { try { document.execCommand('copy'); flash('Setup code copied'); } catch (e) { flash('Select the text and copy it'); } });
}
function sharePaste() {
  const box = $('shareBox'); box.style.display = 'block'; box.value = ''; box.placeholder = 'Paste a setup code here (starts with SK1)'; box.focus();
  $('shareApply').style.display = 'inline-block';
  $('shareApply').onclick = () => {
    try {
      const o = JSON.parse(box.value.trim().replace(/^SK1/, ''));
      setup = Object.assign(setupDefaults(), o.setup || {});
      if (o.assistPad) Object.assign(settings.assistPad, o.assistPad);
      if (o.assistTouch) Object.assign(settings.assistTouch, o.assistTouch);
      saveSettings(); buildGarage(); flash('Setup loaded - Apply to drive it');
    } catch (e) { flash("That code didn't read right"); }
  };
}
// ---- scrolling without bumping sliders: on touch screens a slider only moves after you tap its row,
// and a grab rail on the right scrolls the list.
const TOUCHY = matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;
(function sliderCss() {
  const st = document.createElement('style');
  st.textContent = `.scroll label.sl{position:relative;border-radius:8px;transition:background .15s}
  .scroll label.sl.changed>b{color:#ffcf5a}
  .scroll .rst{display:none;min-width:0!important;padding:2px 8px!important;margin:0 0 0 8px!important;font:600 11px system-ui!important;border-radius:8px!important;vertical-align:middle}
  .scroll label.sl.changed .rst{display:inline-block}
  body.touchy .scroll input[type=range]{pointer-events:none;opacity:.55}
  body.touchy .scroll label.edit{background:#16314a;outline:2px solid var(--teal)}
  body.touchy .scroll label.edit input[type=range]{pointer-events:auto;opacity:1}
  body.touchy .scroll label.sl::after,body.touchy .scroll label.rng::after{content:'tap to adjust';position:absolute;right:6px;top:2px;font:600 10px system-ui;color:#7d93ab}
  body.touchy .scroll label.edit::after{content:'adjusting - tap another row or scroll';color:var(--teal)}
  .scroll{padding-right:44px!important;position:relative}
  .srail{position:fixed;width:34px;border-radius:17px;background:#0f1a27cc;border:1px solid #2f3e52;z-index:40;touch-action:none}
  .srail i{position:absolute;left:3px;right:3px;border-radius:14px;background:#2d4a66;border:1px solid var(--teal);min-height:44px}
  .srail i::after{content:'≡';position:absolute;inset:0;display:flex;align-items:center;justify-content:center;color:#cfe;font:700 16px system-ui}`;
  document.head.appendChild(st);
  if (TOUCHY) document.body.classList.add('touchy');
})();
function sliderSafety(el) {
  el.querySelectorAll('label').forEach(l => { if (l.querySelector('input[type=range]') && !l.classList.contains('sl')) l.classList.add('rng'); });
  if (TOUCHY) el.querySelectorAll('label.sl, label.rng').forEach(l => l.addEventListener('click', e => {
    if (e.target.closest('.rst') || e.target.type === 'range') return;
    const on = !l.classList.contains('edit'); el.querySelectorAll('label.edit').forEach(x => x.classList.remove('edit')); if (on) l.classList.add('edit');
  }));
  if (!el._railed) { el._railed = true; addRail(el); el.addEventListener('scroll', () => { if (TOUCHY && Math.abs(el.scrollTop - (el._lastTop || 0)) > 40) { el._lastTop = el.scrollTop; el.querySelectorAll('label.edit').forEach(x => x.classList.remove('edit')); } }); }
}
function addRail(el) {
  const rail = document.createElement('div'), th = document.createElement('i'); rail.className = 'srail'; rail.appendChild(th); document.body.appendChild(rail);
  const place = () => {
    const r = el.getBoundingClientRect(), vis = el.offsetParent && el.scrollHeight > el.clientHeight + 4;
    rail.style.display = vis ? 'block' : 'none'; if (!vis) return;
    rail.style.left = (r.right - 40) + 'px'; rail.style.top = (r.top + 6) + 'px'; rail.style.height = (r.height - 12) + 'px';
    const h = Math.max(44, (r.height - 12) * el.clientHeight / el.scrollHeight), room = r.height - 12 - h;
    th.style.height = h + 'px'; th.style.top = (room * el.scrollTop / (el.scrollHeight - el.clientHeight || 1)) + 'px';
  };
  let drag = null;
  const go = y => { const r = rail.getBoundingClientRect(), h = th.offsetHeight, f = clamp((y - r.top - drag) / (r.height - h), 0, 1); el.scrollTop = f * (el.scrollHeight - el.clientHeight); place(); };
  rail.addEventListener('pointerdown', e => { e.preventDefault(); rail.setPointerCapture(e.pointerId); const tr = th.getBoundingClientRect(); drag = (e.clientY >= tr.top && e.clientY <= tr.bottom) ? e.clientY - tr.top : th.offsetHeight / 2; go(e.clientY); });
  rail.addEventListener('pointermove', e => { if (drag != null) go(e.clientY); });
  rail.addEventListener('pointerup', () => drag = null); rail.addEventListener('pointercancel', () => drag = null);
  el.addEventListener('scroll', place); addEventListener('resize', place);
  (function tick() { place(); requestAnimationFrame(() => setTimeout(tick, 250)); })();
}
function fmtVal(t, v) { const d = D[t[5]]; const x = d[0](v); return (Math.abs(x) >= 100 ? x.toFixed(0) : x.toFixed(t[4] < 0.1 ? 2 : t[4] < 1 ? 1 : 0)) + d[2]; }
function buildGarage() {
  const el = $('garageBody'); let html = '', grp = '';
  // gearbox
  html += `<h3>Share setup</h3><div class="help">Copy a setup code to paste in chat (or to a friend), or paste one in to load it. It holds everything you changed from stock, plus your assist settings.</div>
    <button data-nav id="shareCopy">Copy setup code</button><button data-nav id="sharePaste">Paste setup code</button>
    <textarea id="shareBox" rows="4" style="display:none;width:100%;box-sizing:border-box;font:12px ui-monospace,monospace;background:#05080d;color:#cfe;border:1px solid #2f3e52;border-radius:8px;padding:6px"></textarea>
    <button data-nav id="shareApply" style="display:none">Load this code</button>
    <h3>Engine</h3><label>Engine <select data-nav id="engSel">${Object.entries(ENGINES).map(([k, g]) => `<option value="${k}" ${(setup.engine || 'stock') === k ? 'selected' : ''}>${g.name}</option>`).join('')}</select></label><div class="help" id="engInfo"></div>
    <h3>Transmission</h3><label>Gearbox <select data-nav id="gbSel">${Object.entries(GEARBOXES).map(([k, g]) => `<option value="${k}" ${setup.gearbox === k ? 'selected' : ''}>${g.name}</option>`).join('')}<option value="custom" ${setup.gearbox === 'custom' ? 'selected' : ''}>Custom</option></select></label>
    <label>Gear ratios <input data-nav id="gbRatios" type="text" value="${setup.gears.join(', ')}"></label>
    <label>Final drive <input data-nav id="gbFinal" type="number" step="0.01" value="${setup.final}"></label>
    <label class="chk"><input data-nav type="checkbox" id="hbClutch" ${setup.hbClutch ? 'checked' : ''}> Clutch in with the e-brake</label>
    <label class="chk"><input data-nav type="checkbox" id="thermal" ${setup.thermal !== false ? 'checked' : ''}> Tyre temperatures (grip curve from the AC Camaro's semi-slicks: a little down cold, flat 60–160 °C, fades when cooked)</label>
    <div class="help" id="gbInfo"></div>
    <label>Differential <select data-nav id="diffSel"><option value="lsd" ${(setup.diff || 'lsd') === 'lsd' ? 'selected' : ''}>Clutch LSD (power / coast / preload below)</option><option value="welded" ${setup.diff === 'welded' ? 'selected' : ''}>Welded</option><option value="open" ${setup.diff === 'open' ? 'selected' : ''}>Open</option></select></label>
    <h3>Suspension type</h3>
    <label>Front <select data-nav id="suspF"><option value="generic" ${setup.suspF !== 'strut' ? 'selected' : ''}>Simple corners (camber gain slider)</option><option value="strut" ${setup.suspF === 'strut' ? 'selected' : ''}>MacPherson strut (E46-style)</option></select></label>
    <label>Rear <select data-nav id="suspR"><option value="generic" ${setup.suspR !== 'solid' ? 'selected' : ''}>Independent (simple corners)</option><option value="solid" ${setup.suspR === 'solid' ? 'selected' : ''}>Solid axle, torque arm + panhard bar</option></select></label>
    <label class="chk"><input data-nav type="checkbox" id="linkForces" ${setup.linkForces !== false ? 'checked' : ''}> Forces through the links (roll-centre jacking, anti-dive, anti-squat)</label>
    <button data-nav id="presetCamaro">Preset: my Camaro (strut front, torque arm + panhard rear)</button>
    <div class="help">Geometry view (Settings, or G) draws the nodes on the car while you drive. The geometry sliders only do something with the matching type above.</div>`;
  for (const t of TUNE) {
    if (t[6] !== grp) { grp = t[6]; html += `<h3>${grp}</h3>`; }
    const d = D[t[5]], v = setup[t[0]] != null ? setup[t[0]] : (t[0] === 'powerMul' ? 1 : Physics.DEFAULT[t[0]]);
    html += `<label class="sl ${isStock(t, v) ? '' : 'changed'}" id="gl_${t[0]}" title="${t[7]}">${t[1]} <b id="gv_${t[0]}">${fmtVal(t, v)}</b><button type="button" class="rst" data-rst="${t[0]}" title="Back to stock (${fmtVal(t, stockOf(t))})">↺ stock</button><input data-nav type="range" min="${t[2]}" max="${t[3]}" step="${t[4]}" value="${d[0](v)}" data-k="${t[0]}"></label>${t[7] ? `<div class="help">${t[7]}</div>` : ''}`;
  }
  el.innerHTML = html;
  el.querySelectorAll('input[type=range]').forEach(r => r.addEventListener('input', () => { const t = TUNE.find(x => x[0] === r.dataset.k); setup[t[0]] = D[t[5]][1](+r.value); $('gv_' + t[0]).textContent = fmtVal(t, setup[t[0]]); $('gl_' + t[0]).classList.toggle('changed', !isStock(t, setup[t[0]])); }));
  el.querySelectorAll('[data-rst]').forEach(b => b.addEventListener('click', e => { e.preventDefault(); e.stopPropagation();
    const t = TUNE.find(x => x[0] === b.dataset.rst), v = stockOf(t); setup[t[0]] = v;
    const r = el.querySelector(`input[data-k="${t[0]}"]`); r.value = D[t[5]][0](v); $('gv_' + t[0]).textContent = fmtVal(t, v); $('gl_' + t[0]).classList.remove('changed'); }));
  $('shareCopy').addEventListener('click', () => shareCopy());
  $('sharePaste').addEventListener('click', () => sharePaste());
  sliderSafety(el);
  const info = () => { const top = (setup.redline || 7300) * 2 * Math.PI / 60 / (setup.gears[setup.gears.length - 1] * setup.final) * (setup.tyreDR || 0.74) / 2; const [s, u] = speedText(top); $('gbInfo').textContent = `${setup.gears.length} gears · top gear redline ≈ ${s} ${u} (before drag)`; };
  const eng = () => { $('engInfo').textContent = enginePeaks(); }; eng();
  $('engSel').addEventListener('change', e => { setup.engine = e.target.value; setup.redline = ENGINES[setup.engine].rpm; buildGarage(); });
  el.querySelectorAll('input[data-k=powerMul],input[data-k=redline]').forEach(x => x.addEventListener('input', () => { eng(); info(); }));
  $('gbSel').addEventListener('change', e => { const g = GEARBOXES[e.target.value]; setup.gearbox = e.target.value; if (g) { setup.gears = g.gears.slice(); setup.final = g.final; setup.reverse = g.reverse; $('gbRatios').value = g.gears.join(', '); $('gbFinal').value = g.final; } info(); });
  $('gbRatios').addEventListener('change', e => { const g = e.target.value.split(/[ ,]+/).map(Number).filter(x => x > 0.2 && x < 8); if (g.length) { setup.gears = g; setup.gearbox = 'custom'; $('gbSel').value = 'custom'; } info(); });
  $('gbFinal').addEventListener('change', e => { const f = +e.target.value; if (f > 1 && f < 8) setup.final = f; info(); });
  $('hbClutch').addEventListener('change', e => setup.hbClutch = e.target.checked);
  $('thermal').addEventListener('change', e => setup.thermal = e.target.checked);
  $('diffSel').addEventListener('change', e => setup.diff = e.target.value);
  $('suspF').addEventListener('change', e => setup.suspF = e.target.value);
  $('suspR').addEventListener('change', e => setup.suspR = e.target.value);
  $('linkForces').addEventListener('change', e => setup.linkForces = e.target.checked);
  $('presetCamaro').addEventListener('click', () => { Object.assign(setup, { suspF: 'strut', suspR: 'solid', linkForces: true, camberR: 0, ...CAMARO, gears: CAMARO.gears.slice() }); buildGarage(); });
  info();
}
// tape-measured on the real car, inches -> m
const CAMARO = (I => ({ wheelbase: 100 * I, trackWF: 1.7870, trackWR: 1.6754,               // tyre centres (80" and 75-77" outside, less one tyre width)
  tyreDF: 0.6532, tyreDR: 0.6612, tyreWF: 0.245, tyreWR: 0.255,                          // 245/40R18 front, 255/40R18 rear
  yawInertia: 2600,                                                                     // estimate, until the Assetto Corsa car's numbers are in
  engine: 'sbc400', redline: 7500, gearbox: 'camaro4', gears: [2.88, 1.91, 1.33, 1.00], reverse: 2.78, final: 3.00,
  strutTopV: 16 * I, bjV: -6 * I, lcaU: -0.6395,                                        // from hub centre; arm pivots 20" apart
  kpi: Math.atan(9.5 / 22), scrub: 0.0309, caster: 6 * Math.PI / 180, trail: 0.0683,                                                // from 43" strut tops and 62" lower heims; heim 50 mm ahead of the hub + 6 deg caster = 68 mm at the ground
  panhardH: 10.125 * I, panhardLen: 42.75 * I, taLen: 59 * I, springTrackR: 0.5988 }))(0.0254);
function buildControls() {
  const pads = Input.pads();
  let html = `<p>Driving with: <b>${lastInp.device}</b>. Whatever you touch last takes over.</p>
    <h3>Keyboard</h3><div class="help">W/↑ gas · S/↓ brake (hold at a stop = reverse) · A/D steer · Space e-brake (in the air: 360 trick, steer picks the way) · F trick · X clutch · R reset · C camera · E/Q shift (manual) · T telemetry · Esc pause</div>
    <h3>Controller</h3><div class="help">Left stick steer (up/down leans in the air) · RT gas · LT brake · A or RB e-brake (in the air: 360 trick) · LB trick · B clutch · X reset · Y camera · Back telemetry · Start pause</div>
    <h3>Phone / tablet</h3><div class="help">Drag the left side to steer, big GAS / BRAKE / E-BRAKE on the right. Or steer by tilting.</div>
    <button data-nav data-act="tilt">${Input.tilt.on ? 'Tilt steering: ON (tap to turn off)' : 'Tilt steering: off (tap to turn on)'}</button>
    ${Input.tilt.on && !Input.tiltLive() ? '<div class="help">Tilt is on but the phone isn\'t sending motion data (it may need permission again after a reload), so the stick is steering. Tap the button twice to re-allow it.</div>' : ''}
    <h3>Connected</h3>`;
  if (!pads.length) html += '<div class="help">No controllers or wheels found yet. Press a button on one.</div>';
  for (const g of pads) html += `<div class="dev"><b>${Input.rigDevs().has(g.id) ? 'Rig' : Input.isWheel(g) ? 'Wheel' : 'Controller'}</b> ${g.id.slice(0, 70)}</div>`;
  const rg = Input.rig;
  html += `<div class="help">Wheel rig: ${rg && rg.steer ? 'set up ✓ (steering ' + (rg.steer.dev || '').slice(0, 24) + (rg.gas ? ', gas ' + rg.gas.dev.slice(0, 18) : '') + (rg.hb ? ', e-brake ' + rg.hb.dev.slice(0, 18) : '') + ')' : 'not set up yet'}.
    The wheel, pedals and e-brake can each be a different USB device; setup finds them as you move them.</div>
    <button data-nav data-act="wizard" data-kind="rig">Set up wheel / pedals / e-brake</button>
    <div class="help" id="rigLive"></div>
    ${rg && rg.healed ? '<div class="help"><b>Your saved setup had one pedal recorded as two controls, so the extra was removed. Run the wheel setup again.</b></div>' : ''}
    <h3>Shifter</h3>
    <label>Gears <select data-nav id="shSel">${[['', 'Use the Manual gears setting'], ['auto', 'Automatic'], ['seq', 'Sequential stick / paddles'], ['h', 'H-pattern']].map(([v, l]) => `<option value="${v}" ${((rg && rg.shift) || '') === v ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
    <button data-nav data-act="wizard" data-kind="seq">Set up sequential / paddles${Input.hasSeq() ? ' ✓' : ''}</button>
    <button data-nav data-act="wizard" data-kind="h">Set up H-pattern${Input.hasGears() ? ' ✓' : ''}</button>
    <div class="help">Both setups are remembered, so if your shifter does both (like a G25) just switch the list above when you flip it over. H-pattern: between gears is neutral, reverse is its own gate, and the clutch is optional. Sequential: hold the brake at a stop for reverse.</div>`;
  html += `<h3>Wheel options</h3>
    <label>Wheel rotation (degrees lock to lock, match your wheel's software) <input data-nav type="number" id="wDeg" step="10" min="180" max="2520" value="${Input.rigSetting('degrees') || 900}"></label>
    <label>Steering ratio (0 = full lock at full wheel turn) <input data-nav type="number" id="wRatio" step="0.5" min="0" max="30" value="${settings.wheelRatio}"></label>
    <h3>Force feedback (beta)</h3>
    <div class="help">Browsers can't drive wheel motors normally. On Chrome or Edge on a computer this can talk straight to a Moza R9 (and probably other Moza bases) or Logitech G25 / G27 / G29 / Driving Force GT. It sends the real steering torque from the kingpins: self-centring, jacking load, the tug when the fronts slide.
    Other wheels still drive fine, just without force. Moza: connect it each time you open the game.</div>
    <p>Status: <b>${FFB.on ? FFB.ready ? 'ON · ' + FFB.status : 'CONNECTED, but no force until you do the nudge test below' : 'OFF · ' + FFB.status}</b></p>
    <button data-nav data-act="ffb">${FFB.on ? 'Disconnect wheel FFB' : 'Connect wheel FFB'}</button>
    ${FFB.on ? `<div class="help">${FFB.ready ? 'Ready. Forces come on when you drive with the wheel.' : '<b>One check first: no driving force until this is done.</b>'} Hold the rim loosely with your thumbs outside the spokes, press the nudge button, and say which way it turned.</div>
    <div class="help">${FFB.status}</div>
    <button data-nav data-act="ffbNudge">Nudge the wheel (should go LEFT)</button>
    <button data-nav data-act="ffbLeft">It went left</button><button data-nav data-act="ffbRight">It went right</button><button data-nav data-act="ffbNone">It didn't move</button>` : ''}
    <label>Max force (Moza) <b id="ffbLimV">${Math.round(FFB.cfg.limit * 100)}%</b><input data-nav type="range" id="ffbLim" min="0.1" max="0.6" step="0.05" value="${FFB.cfg.limit}"></label>
    <label>Damping (Moza) <input data-nav type="range" id="ffbDamp" min="0.3" max="1" step="0.05" value="${FFB.cfg.damp}"></label>
    <button data-nav data-act="wheelInfo">Save wheel info (Moza)</button>
    <div class="help">Saves a small file listing what your Moza base can do, for troubleshooting. It only reads: the wheel won't move.</div>
    <label>FFB strength <input data-nav type="range" id="ffbGain" min="0" max="${FFB.isPid ? 1 : 1.5}" step="0.05" value="${FFB.cfg.gain}"></label>
    <label class="chk"><input data-nav type="checkbox" id="ffbInv" ${FFB.cfg[FFB.isPid ? 'pidInvert' : 'invert'] ? 'checked' : ''}> Flip FFB direction</label>
    <h3>Rumble</h3>
    <label class="chk"><input data-nav type="checkbox" id="hOn" ${Haptics.cfg.on ? 'checked' : ''}> Rumble / vibration</label>
    <label class="chk"><input data-nav type="checkbox" id="hFeel" ${Haptics.cfg.feel ? 'checked' : ''}> Steering feel through controller rumble</label>
    <label>Strength <input data-nav type="range" id="hStr" min="1" max="3" step="1" value="${Haptics.cfg.strength}"></label>`;
  $('controlsBody').innerHTML = html;
  const on = (id, ev, f) => { const e = $(id); if (e) e.addEventListener(ev, f); };
  on('shSel', 'change', e => { const v = e.target.value; if ((v === 'seq' && !Input.hasSeq()) || (v === 'h' && !Input.hasGears())) { buildControls(); startWizard(v); } else Input.rigSetting('shift', v); });
  on('wDeg', 'change', e => Input.rigSetting('degrees', +e.target.value));
  on('wRatio', 'change', e => { settings.wheelRatio = +e.target.value; saveSettings(); });
  on('ffbGain', 'input', e => FFB.set('gain', +e.target.value)); on('ffbInv', 'change', e => FFB.set(FFB.isPid ? 'pidInvert' : 'invert', e.target.checked));
  on('ffbLim', 'input', e => { FFB.set('limit', +e.target.value); $('ffbLimV').textContent = Math.round(e.target.value * 100) + '%'; }); on('ffbDamp', 'input', e => FFB.set('damp', +e.target.value));
  on('hOn', 'change', e => Haptics.set('on', e.target.checked)); on('hFeel', 'change', e => Haptics.set('feel', e.target.checked)); on('hStr', 'input', e => Haptics.set('strength', +e.target.value));
}
function assistUI(k) {
  const a = settings['assist' + k];
  const stock = k === 'Touch' ? ASSIST_PRESETS.full : ASSIST_PRESETS.light;
  const r = (id, lab, min, max, step, v, fmt) => `<label class="sl ${Math.abs(v - stock[id]) > step / 2 ? 'changed' : ''}" id="l${k}${id}">${lab} <b id="v${k}${id}">${fmt(v)}</b><button type="button" class="rst" data-arst="${k}:${id}">↺ stock</button><input data-nav type="range" id="a${k}${id}" min="${min}" max="${max}" step="${step}" value="${v}"></label>`;
  return `<label>Preset <select data-nav id="a${k}Pre"><option value="">Custom</option>${Object.keys(ASSIST_PRESETS).map(p => `<option value="${p}">${p[0].toUpperCase() + p.slice(1)}</option>`).join('')}</select></label>`
    + r('gyro', 'Gyro (RC drift style)', 0, 2, 0.05, a.gyro != null ? a.gyro : 0.5, v => Math.round(v * 100) + '%')
    + r('counter', 'Counter-steer help', 0, 1, 0.05, a.counter, v => Math.round(v * 100) + '%')
    + r('spin', 'Spin catch', 0, 1, 0.05, a.spin, v => Math.round(v * 100) + '%')
    + r('spinStart', 'Spin catch starts at', 10, 90, 1, a.spinStart, v => Math.round(v) + '°')
    + r('slip', 'Wheelspin limit', 0, 15, 0.5, a.slip, v => +v ? (+v).toFixed(1) + ' m/s' : 'off')
    + r('swing', 'Swing-back help (backies)', 0, 1, 0.05, a.swing != null ? a.swing : 0.5, v => Math.round(v * 100) + '%');
}
function wireAssist(k) {
  const a = settings['assist' + k], f = { gyro: v => Math.round(v * 100) + '%', counter: v => Math.round(v * 100) + '%', spin: v => Math.round(v * 100) + '%', spinStart: v => Math.round(v) + '°', slip: v => +v ? (+v).toFixed(1) + ' m/s' : 'off', swing: v => Math.round(v * 100) + '%' };
  const stock = k === 'Touch' ? ASSIST_PRESETS.full : ASSIST_PRESETS.light;
  for (const id of Object.keys(f)) {
    const step = +$('a' + k + id).step;
    const mark = () => $('l' + k + id).classList.toggle('changed', Math.abs(a[id] - stock[id]) > step / 2);
    $('a' + k + id).addEventListener('input', e => { a[id] = +e.target.value; $('v' + k + id).textContent = f[id](a[id]); $('a' + k + 'Pre').value = ''; mark(); saveSettings(); });
    document.querySelector(`[data-arst="${k}:${id}"]`).addEventListener('click', e => { e.preventDefault(); e.stopPropagation(); a[id] = stock[id]; $('a' + k + id).value = a[id]; $('v' + k + id).textContent = f[id](a[id]); mark(); saveSettings(); });
  }
  $('a' + k + 'Pre').addEventListener('change', e => { const p = ASSIST_PRESETS[e.target.value]; if (!p) return; Object.assign(a, p); saveSettings(); buildSettings(); });
}
function buildSettings() {
  const opt = (id, cur, list) => `<select data-nav id="${id}">${list.map(([v, l]) => `<option value="${v}" ${cur === v ? 'selected' : ''}>${l}</option>`).join('')}</select>`;
  $('settingsBody').innerHTML = `
    <h3>Assists: controller & keyboard</h3>${assistUI('Pad')}
    <h3>Assists: phone & tablet</h3>${assistUI('Touch')}
    <div class="help">Wheels never get assists. Counter-steer help steers into a slide for you; spin catch slows the car rotating once the slide passes its start angle (set it high, up to 90°, for backies); wheelspin limit caps how fast the rear tyres can spin past the road speed (0 = off).</div>
    <h3>Game</h3>
    <label class="chk"><input data-nav type="checkbox" id="sBoost" ${settings.boost ? 'checked' : ''}> Drift boost (hold a slide, let go for a mini-turbo)</label>
    <label class="chk"><input data-nav type="checkbox" id="sManual" ${settings.manual ? 'checked' : ''}> Manual gears</label>
    <label>Speed units ${opt('sUnits', settings.units, [['mph', 'mph'], ['kmh', 'km/h']])}</label>
    <label>Graphics ${opt('sQual', settings.quality, [['low', 'Low (phones)'], ['high', 'High']])}</label><div class="help">Graphics changes apply after a reload.</div>
    <label class="chk"><input data-nav type="checkbox" id="sTel" ${settings.telemetry ? 'checked' : ''}> Telemetry (wheel loads, camber, jacking...)</label>
 <label class="chk"><input data-nav type="checkbox" id="sGeo" ${settings.geoView ? 'checked' : ''}> Geometry view: suspension + steering nodes, x-ray body (key G)</label>
    <label class="chk"><input data-nav type="checkbox" id="sTyre" ${settings.tyreHud !== false ? 'checked' : ''}> Tyre temperature lights</label>
    <label class="chk"><input data-nav type="checkbox" id="sMini" ${settings.minimap ? 'checked' : ''}> Minimap</label>
    <label>Engine sound ${opt('sEng', Sound.cfg.engine, [['vtwin', 'V-twin (lumpy, throaty)'], ['v8', 'V8']])}</label>
    <label>Volume <input data-nav type="range" id="sVol" min="0" max="1" step="0.05" value="${Sound.cfg.vol}"></label>
    <div class="help">Build ${BUILD}</div>`;
  const on = (id, ev, f) => $(id).addEventListener(ev, f);
  wireAssist('Pad'); wireAssist('Touch'); sliderSafety($('settingsBody'));
  on('sBoost', 'change', e => { settings.boost = e.target.checked; car.P.boost = settings.boost; saveSettings(); });
  on('sManual', 'change', e => { settings.manual = e.target.checked; saveSettings(); });
  on('sUnits', 'change', e => { settings.units = e.target.value; saveSettings(); });
  on('sQual', 'change', e => { settings.quality = e.target.value; saveSettings(); });
  on('sTel', 'change', e => { settings.telemetry = e.target.checked; saveSettings(); });
  on('sGeo', 'change', e => { settings.geoView = e.target.checked; saveSettings(); });
  on('sTyre', 'change', e => { settings.tyreHud = e.target.checked; saveSettings(); });
  on('sMini', 'change', e => { settings.minimap = e.target.checked; saveSettings(); });
  on('sVol', 'input', e => Sound.set('vol', +e.target.value));
  on('sEng', 'change', e => Sound.set('engine', e.target.value));
}
function startWizard(kind) { if (!Input.wizardStart(kind)) { flash('Plug in the wheel and press something on it first'); return; } showPanel('wizard'); }

// ---------------------------------------------------------------- boost hook
function onBoost(lvl) { Sound.whoosh(lvl); Haptics.hit('boost'); flash(['', 'BOOST', 'SUPER BOOST', 'ULTRA BOOST'][lvl]); }
car.onBoost = onBoost;

// ---------------------------------------------------------------- main loop
let lastGear = 1, lastThr = 0, wasOnPad = false, crackleT = 0, popT = 0;
function firePop(p) { Sound.pop(p); popT = 0.07 + 0.05 * p; }
let lastT = performance.now(), flipT = 0, prevWall = 0, idxNow = track.startIndex, elapsed = 0;
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - lastT) / 1000); lastT = now; elapsed += dt;
  const inp = Input.poll(dt); lastInp = inp;
  const tp = inp.taps;
  // menu navigation with a controller
  if (panel) {
    if (tp.uiUp) navMove(-1); if (tp.uiDown) navMove(1); if (tp.uiLeft) navAdjust(-1); if (tp.uiRight) navAdjust(1);
    if (tp.ok && document.activeElement && document.activeElement.click) document.activeElement.click();
    if ((tp.back || tp.pause) && panel !== 'title') { if (panel === 'pause') showPanel(null); else showPanel(car.started ? 'pause' : 'title'); }
    if (panel === 'controls' && $('rigLive')) {
      const r = Input.readRig(), pc = v => Math.round(v * 100) + '%';
      $('rigLive').textContent = r ? `Live: gas ${pc(r.throttle)} · brake ${pc(r.brake)} · e-brake ${pc(r.handbrake)} · clutch ${pc(r.clutch)}` + (r.gearSel != null ? ` · shifter ${r.gearSel === -1 ? 'R' : r.gearSel || 'N'}` : tp.up ? ' · shift UP' : tp.down ? ' · shift DOWN' : '') : '';
    }
    if (panel === 'wizard') {
      const w = Input.wizardTick();
      if (w && w.done) { buildControls(); showPanel('controls'); }
      else $('wizText').textContent = Input.wizardText();
    }
  } else if (replay.on) {
    if (tp.pause || tp.back) { stopReplay(); showPanel('pause'); }
    if (tp.camera) replay.cam = (replay.cam + 1) % REPLAY_CAMS.length;
    if (tp.ok) replay.paused = !replay.paused;
  } else if (tp.pause) showPanel('pause');

  if (replay.on) {
    FFB.idle();
    if (!replay.paused) replay.t += dt * replay.speed;
    const tMax = (rec.length - 1) / REC_HZ; if (replay.t >= tMax) replay.t = 0;
    const pose = replayPose(replay.t);
    applyPose(pose); updateReplayCamera(dt * (replay.paused ? 0 : replay.speed), pose, replay.t);
    $('rpInfo').textContent = `${REPLAY_CAMS[replay.cam]} · ${fmtTime(replay.t)} / ${fmtTime(tMax)} · ${replay.speed === 1 ? '1x' : replay.speed + 'x'}${replay.paused ? ' · paused' : ''}`;
    // smoke in the replay too
    if (!replay.paused) for (let k = 2; k < 4; k++) if (pose.sv[k] > 5) emitSmoke(pose.cp[k], pose.v, Math.min(1.6, pose.sv[k] / 10));
    updateSmoke(dt * replay.speed);
    Sound.update(pose.rpm, pose.thr, pose.slip, Math.hypot(...pose.v), pose.boost > 0);
    sky.position.copy(camera.position); sky.material.uniforms.t.value = elapsed % 3000; world.update(dt, elapsed, camera.position);
    renderer.render(scene, camera);
    return;
  }

  const driving = !panel;
  if (!driving) FFB.idle();
  if (driving) {
    car.started = true;
    if (tp.camera) { settings.camera = (settings.camera + 1) % CAMS.length; camState.init = false; saveSettings(); flash(CAMS[settings.camera] + ' cam'); }
    if (tp.telemetry) { settings.telemetry = !settings.telemetry; saveSettings(); }
    if (tp.reset) { const i = track.locate(car.x[0], car.x[2]); const p = track.S[i]; car.reset([p.x, track._h(p.x, p.z) + 0.1, p.z], track.heading(i)); camState.init = false; skidLast.fill(null); }
    // wheel: convert the wheel's angle to a road-wheel angle through the steering ratio
    let steer = inp.steer;
    if (inp.steerMode === 'wheel') {
      const deg = inp.wheelDeg || 900, ratio = settings.wheelRatio > 0 ? settings.wheelRatio : (deg / 2) / (car.P.maxSteer / DEG);
      steer = clamp((inp.steer * deg / 2) / ratio / (car.P.maxSteer / DEG), -1, 1);
      car.colRatio = ratio;
    }
    const A = assistFor(inp.device);
    const pin = { steer, throttle: inp.throttle, brake: inp.brake, handbrake: inp.handbrake, clutch: inp.clutch, trick: inp.trick, steerMode: inp.steerMode,
      counterAssist: A.counter, spinAssist: A.spin, spinStart: A.spinStart * DEG, slipLimit: A.slip, swingAssist: A.swing, gyro: A.gyro != null ? A.gyro : 0.5, manual: inp.manual != null ? inp.manual : settings.manual, gearSel: inp.gearSel, manualShift: tp.up ? 1 : tp.down ? -1 : 0 };
    // in the air: controller stick up/down leans (Throttle Bots style); keyboard / phone lean with gas and brake
    pin.lean = inp.device === 'pad' ? -inp.lean : (inp.throttle - inp.brake) * 0.7;
    pin.airAssist = inp.steerMode === 'wheel' ? 0 : 0.8;
    const g0 = car.gear, wasAir = car.airT, thr0 = lastThr;
    car.update(dt, pin, ground, wall);
    lastThr = inp.throttle;
    // boost strips
    const onPad = track.padAt(car.x[0], car.x[2]);
    if (onPad && !wasOnPad) { car.boostT = 0.9; car.boostPower = 5600; car.boostLevel = 2; Sound.whoosh(2); Haptics.hit('boost'); }
    wasOnPad = onPad;
    // landings
    if (wasAir > 0.35 && car.airT === 0) { const p = clamp(wasAir / 1.5, 0, 1); Sound.thump(0.4 + 0.6 * p); Haptics.hit('land', p); }
    // exhaust crackle + flames: lifting off at high revs, upshifts, bouncing off the limiter
    if (thr0 > 0.6 && inp.throttle < 0.15 && car.rpm > 4300) crackleT = 0.8;
    if (car.gear > lastGear && lastGear > 0) firePop(0.9);
    if (car.gear !== 0) lastGear = car.gear;
    if (car.rpm > car.P.redline - 120 && inp.throttle > 0.9 && Math.random() < dt * 6) firePop(0.6);
    if (crackleT > 0) { crackleT -= dt; if (Math.random() < dt * 14) firePop(0.4 + Math.random() * 0.5); }
    if (car.gear !== g0) Haptics.hit('shift');
    record(dt);
    idxNow = updateLap(dt);
    // flipped over? put it back after a moment
    const upY = car.dirWorld([0, 1, 0])[1];
    flipT = upY < 0.35 && Math.hypot(...car.v) < 3 ? flipT + dt : 0;
    if (flipT > 2.5) { const p = track.S[idxNow]; car.reset([p.x, track._h(p.x, p.z) + 0.1, p.z], track.heading(idxNow)); flipT = 0; }
    // wall hits
    if (car.wallHit > 40000 && prevWall < 20000) { Sound.thump(car.wallHit / 200000); Haptics.hit('wall', car.wallHit / 200000); }
    prevWall = car.wallHit;
    // effects
    for (let k = 0; k < 4; k++) {
      const w = car.W[k];
      if (!w.contact) { skidLast[k] = null; continue; }
      const sv = w.slipVel || 0;
      if (sv > 3.5 && (w.surf === 'road' || w.surf === 'kerb' || w.surf === 'runoff')) { const s = car.dirWorld(w.wsB || [1, 0, 0]); addSkid(k, w.cpW, s, (sv - 3.5) / 6); } else skidLast[k] = null;
      if (k >= 2 && sv > 5 && Math.random() < 0.9) emitSmoke(w.cpW, car.v, Math.min(1.6, sv / 10) * (w.surf === 'grass' ? 0.6 : 1));
    }
    const lvl = car.chargeLevel || 0;
    sparks.forEach((s, j) => { const w = car.W[2 + j]; s.visible = settings.boost && lvl > 0 && car.drift > 0 && w.contact; if (s.visible) { sparkMat.color.setHex(SPARK_COLORS[lvl]); s.position.set(w.cpW[0], w.cpW[1] + 0.15, w.cpW[2]); const k = 0.5 + Math.random() * 0.7; s.scale.set(k, k, 1); } });
    popT = Math.max(0, popT - dt);
    flames.forEach(f => { f.visible = car.boostT > 0 || popT > 0; if (f.visible) {
      if (car.boostT > 0) { flameMat.color.setHex(SPARK_COLORS[car.boostLevel] || 0x66ccff); const k = 0.45 + Math.random() * 0.35; f.scale.set(k, k, 1); }
      else { flameMat.color.setHex(Math.random() < 0.5 ? 0xff7a1a : 0xffc24a); const k = 0.35 + Math.random() * 0.5; f.scale.set(k, k * 0.8, 1); } } });
    padMats.forEach(t => t.offset.y -= dt * 2.2);
    // feedback: wheel FFB + controller rumble
    const kerb = car.W.some(w => w.contact && w.surf === 'kerb' && Math.abs(w.vx || 0) > 3) ? 1 : 0;
    const colT = (car.stN ? car.stSum / car.stN : car.steerTorque) / (car.colRatio || 7.5); car.stSum = car.stN = 0;
    if (inp.steerMode === 'wheel') FFB.update(colT, kerb ? Math.sin(elapsed * 90) * 0.08 : 0, inp.steer * (inp.wheelDeg || 900) / 2, (Math.abs(car.slipAngle || 0) / DEG - 12) / 13, Math.hypot(car.v[0], car.v[2])); else FFB.idle();
    Haptics.feel(Math.abs(car.steerTorque) / 500, clamp(((car.W[2].slipVel || 0) + (car.W[3].slipVel || 0)) / 24, 0, 1), kerb, inp.device);
  }
  applyPose(livePose());
  updateSmoke(dt);
  updateCamera(dt, { x: car.x, q: car.q, v: car.v });
  const sd = world.sunD; sun.position.set(car.x[0] + sd[0] * 150, car.x[1] + Math.max(0.25, sd[1]) * 150, car.x[2] + sd[2] * 150); sun.target.position.set(car.x[0], car.x[1], car.x[2]);
  sky.position.copy(camera.position); sky.material.uniforms.t.value = elapsed % 3000; world.update(dt, elapsed, camera.position);
  if (driving || panel === 'title') Sound.update(car.rpm, inp.throttle, Math.max(car.W[2].slipVel || 0, car.W[3].slipVel || 0), Math.hypot(...car.v), car.boostT > 0);
  if (driving) { updateHUD(dt); drawMinimap(idxNow); }
  renderer.render(scene, camera);
}
addEventListener('gamepadconnected', e => {
  const g = e.gamepad;
  if (Input.isWheel(g) && !(Input.rig && Input.rig.steer)) flash('Wheel found: Pause > Controls > Set up wheel / pedals / e-brake');
  else flash((Input.isWheel(g) ? 'Wheel' : 'Controller') + ' connected');
});
Input.buildTouch(document.body);
showPanel('title');
$('build').textContent = 'build ' + BUILD;
document.querySelectorAll('[data-act=track]').forEach(b => b.textContent = 'Track: ' + track.name);
$('title').appendChild($('build'));
requestAnimationFrame(frame);
// phone pause: the II button, and Android's back button / back gesture
(function phonePause() {
  const b = $('pauseBtn');
  if (b) {
    b.removeAttribute('onclick');
    b.style.padding = '9px 20px'; b.style.fontSize = '18px'; b.style.minWidth = '56px';
    const go = e => { e.preventDefault(); e.stopPropagation(); Input.queueTap('pause'); };
    b.addEventListener('touchstart', go, { passive: false }); b.addEventListener('click', go);
  }
  if (Input.isTouch) {
    try { history.pushState({ sk: 1 }, ''); } catch (e) {}
    // back while driving = pause (and stay on the page); back again from a menu leaves as normal
    addEventListener('popstate', () => { if (!panel && car && car.started) { Input.queueTap('pause'); try { history.pushState({ sk: 1 }, ''); } catch (e) {} } });
  }
})();
window.__kart = { car: () => car, track, settings };   // for testing in the console

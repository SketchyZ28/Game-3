// =========================================================
// LEVELS.JS - FOUR NEW STAGES + THEIR HAZARDS
// 3: NEON HIGHWAY       - traffic tears down the lanes (watch the warning arrows!)
// 4: ARCADE GRAVEYARD   - haunted CRTs in the floor zap anyone standing on them
// 5: ICE MOON BASE      - slippery ice: you slide and keep your momentum
// 6: ROBOT FACTORY LINE - conveyor belts push you around, crushers slam down
// Load AFTER scenery.js and props.js.
// =========================================================

window.Game.Levels = (function () {
  const S = window.Game.Scenery;
  const HZ = S.HORIZON;
  const wrap = S.wrap;
  const seeded = S.seeded;

  let stage = 0;
  let cars = [], carTimer = 240;
  let zaps = [];
  let belts = [], crushers = [];
  let snow = [];
  const prevPos = new Map();

  const fighters = () => squad.concat(enemies).filter(f => f && f.hp > 0 && !f.downed);
  const hurt = (f, dmg, kx, color) => { if (typeof damageFighter === 'function') damageFighter(f, dmg, kx, color, null); };

  // ---------------------------------------------------------
  let active = true;
  function setup(stageIdx, width, opts = {}) {
    stage = stageIdx;
    active = opts.hazards !== false;
    cars = []; carTimer = 200; zaps = []; belts = []; crushers = []; prevPos.clear();
    const W = width || levelWidth || 2880;
    if (stage === 5 && snow.length === 0) for (let i = 0; i < 90; i++) snow.push({ x: Math.random() * 960, y: Math.random() * 520, s: 1 + Math.random() * 2.5, v: 0.4 + Math.random() * 1.1, ph: Math.random() * 6 });
    if (!active) return;
    if (stage === 4) {
      for (let x = 380; x < W - 100; x += 520) zaps.push({ x, y: 290 + ((x / 520) % 3) * 70, t: Math.floor(Math.random() * 200), phase: 'idle' });
    }
    if (stage === 6) {
      belts.push({ y1: 296, y2: 336, dir: 1 }, { y1: 418, y2: 458, dir: -1 });
      for (let x = 560; x < W - 120; x += 640) crushers.push({ x, y: 380, t: Math.floor(Math.random() * 180), phase: 'up', h: 0 });
    }
    if (stage === 5 && snow.length === 0) for (let i = 0; i < 90; i++) snow.push({ x: Math.random() * 960, y: Math.random() * 520, s: 1 + Math.random() * 2.5, v: 0.4 + Math.random() * 1.1, ph: Math.random() * 6 });
  }

  // call before fighters move (for ice momentum)
  function beforeUpdate() {
    if (stage !== 5 || !active) return;
    fighters().forEach(f => prevPos.set(f, { x: f.x, y: f.y }));
  }

  function update(time) {
    if (window.Game.mode === 'hangar' || !active) return;
    // stage cleared, squad is grabbing jetpacks: the machinery goes quiet so nobody gets hurt
    if (window.Game.Flight && window.Game.Flight.preparing) {
      cars.length = 0;
      crushers.forEach(c => { c.phase = 'up'; c.h = 0; c.t = 0; });
      zaps.forEach(z => { z.phase = 'idle'; z.t = 0; });
      return;
    }
    const all = fighters();

    // ---------- NEON HIGHWAY: traffic ----------
    if (stage === 3) {
      if (--carTimer <= 0) {
        const lane = Math.floor(Math.random() * 3);
        const fromRight = Math.random() < 0.6;
        const big = Math.random() < 0.3;
        cars.push({ lane, y: 290 + lane * 80, dir: fromRight ? -1 : 1, warn: 75, x: fromRight ? cameraX + canvas.width + 240 : cameraX - 240,
          speed: big ? 13 : 19, big, hue: ['#ff1744', '#00e5ff', '#ffd740', '#d500f9', '#00e676'][Math.floor(Math.random() * 5)], hit: new Set() });
        carTimer = 200 + Math.floor(Math.random() * 220) - Math.min(120, wave * 6);
        window.Game.Sound.missileWarn();
      }
      for (let i = cars.length - 1; i >= 0; i--) {
        const c = cars[i];
        if (c.warn > 0) { c.warn--; c.x = c.dir < 0 ? cameraX + canvas.width + 240 : cameraX - 240; continue; }
        c.x += c.dir * c.speed;
        all.forEach(f => {
          if (c.hit.has(f) || (f.z || 0) > 30 || (f.invulnTimer || 0) > 0) return;
          // stays inside its own lane (lanes are 80 deep), length matches the bigger cars
          if (Math.abs(f.y - c.y) < 38 && Math.abs(f.x - c.x) < (c.big ? 104 : 78)) {
            c.hit.add(f);
            window.Game.Sound.boom(); shakeTimer = Math.max(shakeTimer, 12);
            addSparks(f.x, f.y - 30, c.hue, 26);
            addPopup(f.x, f.y - 90, c.big ? 'HIT BY A TRUCK!' : 'ROADKILL!', '#ff1744');
            f.knockdownTimer = 55; f.vz = 8;
            hurt(f, c.big ? 30 : 22, c.dir * 46, c.hue);
          }
        });
        if ((c.dir < 0 && c.x < cameraX - 360) || (c.dir > 0 && c.x > cameraX + canvas.width + 360)) cars.splice(i, 1);
      }
    }

    // ---------- ARCADE GRAVEYARD: haunted CRT zaps ----------
    if (stage === 4) {
      zaps.forEach(z => {
        z.t++;
        if (z.phase === 'idle' && z.t > 230) { z.phase = 'warn'; z.t = 0; }
        else if (z.phase === 'warn' && z.t > 55) {
          z.phase = 'zap'; z.t = 0; window.Game.Sound.trapZap();
          all.forEach(f => {
            if ((f.z || 0) < 40 && Math.hypot((f.x - z.x) * 0.8, f.y - z.y) < 42 && !(f.invulnTimer > 0)) {
              addPopup(f.x, f.y - 90, 'HAUNTED SHOCK!', '#b388ff');
              f.stunned = Math.max(f.stunned || 0, 35);
              hurt(f, 18, 0, '#b388ff');
            }
          });
        } else if (z.phase === 'zap' && z.t > 26) { z.phase = 'idle'; z.t = Math.floor(Math.random() * 60); }
      });
    }

    // ---------- ROBOT FACTORY LINE: conveyors + crushers ----------
    if (stage === 6) {
      all.forEach(f => {
        if ((f.z || 0) > 4 || f.ridingTarget || squad.some(p => p.carrying === f)) return;
        belts.forEach(b => { if (f.y > b.y1 && f.y < b.y2) f.x += b.dir * 1.7; });
        f.x = Math.max(cameraX + 30, Math.min(Math.max(zoneLockX, cameraX + canvas.width) - 30, f.x));
      });
      crushers.forEach(c => {
        c.t++;
        if (c.phase === 'up' && c.t > 170) { c.phase = 'warn'; c.t = 0; }
        else if (c.phase === 'warn') { c.h = Math.min(0.12, c.t / 300); if (c.t > 42) { c.phase = 'slam'; c.t = 0; } }
        else if (c.phase === 'slam') {
          c.h = Math.min(1, c.t / 6);
          if (c.t === 6) {
            shakeTimer = Math.max(shakeTimer, 14); window.Game.Sound.slam();
            addSparks(c.x, c.y, '#ffd740', 30);
            all.forEach(f => {
              if (Math.abs(f.x - c.x) < 46 && Math.abs(f.y - c.y) < 40 && (f.z || 0) < 60 && !(f.invulnTimer > 0)) {
                addPopup(f.x, f.y - 80, 'CRUSHED!', '#ff1744');
                f.knockdownTimer = 70;
                if (!f.isBoss && Math.random() < 0.4 && typeof popLimbOff === 'function') popLimbOff(f, f.x < c.x ? -1 : 1, true);
                hurt(f, 32, (f.x < c.x ? -1 : 1) * 30, '#ffd740');
              }
            });
          }
          if (c.t > 36) { c.phase = 'rise'; c.t = 0; }
        } else if (c.phase === 'rise') { c.h = Math.max(0, 1 - c.t / 40); if (c.t > 40) { c.phase = 'up'; c.t = 0; c.h = 0; } }
      });
    }

    // ---------- ICE MOON BASE: slippery momentum ----------
    if (stage === 5) {
      all.forEach(f => {
        const p = prevPos.get(f);
        if (!p || f.legId === 'iceSkates' || f.legId === 'rollerSkates') return;
        const grounded = (f.z || 0) < 3 && !f.ridingTarget && !(f.knockdownTimer > 0) && !squad.some(q => q.carrying === f);
        const dx = f.x - p.x, dy = f.y - p.y;
        if (!grounded || Math.abs(dx) > 30) { f._ivx = dx; f._ivy = dy; return; }
        f._ivx = (f._ivx || 0) + (dx - (f._ivx || 0)) * 0.09;
        f._ivy = (f._ivy || 0) + (dy - (f._ivy || 0)) * 0.09;
        f.x = p.x + f._ivx; f.y = Math.max(245, Math.min(495, p.y + f._ivy));
        if (Math.abs(f._ivx) > 2.5 && Math.random() < 0.15) addSparks(f.x, f.y, '#e1f5fe', 1);
      });
    }
  }

  // drawn under the fighters (on the floor)
  function drawUnder(time) {
    if (stage === 3) {
      cars.forEach(c => {
        if (c.warn > 0) {
          const blink = Math.floor(time / 110) % 2 === 0;
          ctx.fillStyle = blink ? 'rgba(255, 23, 68, 0.22)' : 'rgba(255, 215, 64, 0.12)';
          ctx.fillRect(0, c.y - 38, canvas.width, 76);
          ctx.fillStyle = blink ? '#ff1744' : '#ffd740'; ctx.font = 'bold 22px monospace'; ctx.textAlign = 'center';
          const ex = c.dir < 0 ? canvas.width - 60 : 60;
          ctx.fillText(c.dir < 0 ? '<<< CAR!' : 'CAR! >>>', ex + (c.dir < 0 ? -30 : 30), c.y + 8);
        }
      });
    }
    if (stage === 4) {
      zaps.forEach(z => {
        const sx = z.x - cameraX;
        if (sx < -80 || sx > canvas.width + 80) return;
        // a dead CRT screen set into the floor
        ctx.fillStyle = '#120a1f'; ctx.strokeStyle = '#6a1b9a'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.ellipse(sx, z.y, 44, 16, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        const on = z.phase === 'zap' || (z.phase === 'warn' && Math.random() > 0.45);
        ctx.fillStyle = on ? (z.phase === 'zap' ? '#e1bee7' : '#7e57c2') : 'rgba(126, 87, 194, 0.18)';
        ctx.beginPath(); ctx.ellipse(sx, z.y, 34, 11, 0, 0, Math.PI * 2); ctx.fill();
        if (z.phase === 'warn') { ctx.fillStyle = '#ff4081'; ctx.font = 'bold 10px monospace'; ctx.textAlign = 'center'; ctx.fillText('INSERT COIN', sx, z.y + 4); }
      });
    }
    if (stage === 6) {
      belts.forEach(b => {
        ctx.fillStyle = '#1b1b1b'; ctx.fillRect(0, b.y1, canvas.width, b.y2 - b.y1);
        ctx.fillStyle = '#424242'; ctx.fillRect(0, b.y1, canvas.width, 3); ctx.fillRect(0, b.y2 - 3, canvas.width, 3);
        const off = ((time * 0.1 * b.dir - cameraX) % 40 + 40) % 40;
        ctx.strokeStyle = 'rgba(255, 196, 0, 0.55)'; ctx.lineWidth = 3;
        for (let x = off - 40; x < canvas.width + 40; x += 40) {
          const m = (b.y1 + b.y2) / 2;
          ctx.beginPath(); ctx.moveTo(x - 7 * b.dir, b.y1 + 8); ctx.lineTo(x + 7 * b.dir, m); ctx.lineTo(x - 7 * b.dir, b.y2 - 8); ctx.stroke();
        }
      });
      crushers.forEach(c => {
        const sx = c.x - cameraX;
        if (sx < -80 || sx > canvas.width + 80) return;
        const warnA = c.phase === 'warn' ? 0.35 + Math.sin(time * 0.05) * 0.2 : 0.18;
        ctx.fillStyle = `rgba(0,0,0,${0.3 + c.h * 0.4})`;
        ctx.beginPath(); ctx.ellipse(sx, c.y, 50, 18, 0, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = `rgba(255, 196, 0, ${warnA + 0.3})`; ctx.lineWidth = 2;
        ctx.setLineDash([8, 6]); ctx.beginPath(); ctx.ellipse(sx, c.y, 50, 18, 0, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]);
      });
    }
  }

  // ---------- CARS (drawn over fighters so they plough through) ----------
  function drawCar(c, time) {
    if (c.warn > 0) return;
    const sx = c.x - cameraX, y = c.y;
    const L = c.big ? 130 : 96, H = c.big ? 58 : 30, S = 1.55;   // drawn 55% bigger so it fills its lane
    // footprint across its lane, so you can see which lane it owns
    ctx.fillStyle = 'rgba(0,0,0,0.38)';
    ctx.beginPath(); ctx.ellipse(sx, y + 4, L * S * 0.56, 30, 0, 0, Math.PI * 2); ctx.fill();
    ctx.save(); ctx.translate(sx, y + 16); ctx.scale(c.dir * S, S);
    // speed lines
    ctx.fillStyle = 'rgba(255,255,255,0.25)';
    for (let k = 0; k < 4; k++) ctx.fillRect(-L / 2 - 40 - k * 22, -H / 2 + k * 8, 30, 2);
    // underglow
    const ug = ctx.createRadialGradient(0, 4, 4, 0, 4, L * 0.6);
    ug.addColorStop(0, c.hue + 'aa'); ug.addColorStop(1, c.hue + '00');
    ctx.fillStyle = ug; ctx.fillRect(-L * 0.7, -6, L * 1.4, 20);
    if (c.big) {
      ctx.fillStyle = '#263238'; ctx.strokeStyle = c.hue; ctx.lineWidth = 2;
      ctx.fillRect(-L / 2, -H - 6, L * 0.7, H); ctx.strokeRect(-L / 2, -H - 6, L * 0.7, H);
      ctx.fillStyle = '#37474f'; ctx.fillRect(L * 0.2, -H * 0.8 - 6, L * 0.3, H * 0.8);
      ctx.fillStyle = '#80deea'; ctx.fillRect(L * 0.3, -H * 0.7 - 4, L * 0.16, H * 0.3);
      ctx.fillStyle = c.hue; ctx.font = 'bold 11px monospace'; ctx.textAlign = 'center'; ctx.fillText('MEGA FREIGHT', -L * 0.15, -H / 2);
    } else {
      // 80s wedge sports car
      ctx.fillStyle = c.hue; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(-L / 2, -4); ctx.lineTo(-L / 2 + 6, -H * 0.55); ctx.lineTo(-L * 0.12, -H * 0.62); ctx.lineTo(L * 0.05, -H); ctx.lineTo(L * 0.25, -H);
      ctx.lineTo(L * 0.36, -H * 0.55); ctx.lineTo(L / 2, -H * 0.42); ctx.lineTo(L / 2, -4); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#1a1030'; ctx.beginPath(); ctx.moveTo(L * 0.08, -H * 0.92); ctx.lineTo(L * 0.23, -H * 0.92); ctx.lineTo(L * 0.31, -H * 0.58); ctx.lineTo(L * 0.0, -H * 0.6); ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(0,0,0,0.35)'; for (let k = 0; k < 4; k++) ctx.fillRect(-L * 0.3 + k * 6, -H * 0.5, 3, H * 0.3);
    }
    ctx.fillStyle = '#111';
    ctx.beginPath(); ctx.arc(-L * 0.3, -2, 8, 0, 7); ctx.arc(L * 0.3, -2, 8, 0, 7); ctx.fill();
    // headlights + beam
    ctx.fillStyle = '#fff9c4'; ctx.fillRect(L / 2 - 4, -H * 0.4, 5, 5);
    const beam = ctx.createLinearGradient(L / 2, 0, L / 2 + 140, 0);
    beam.addColorStop(0, 'rgba(255,249,196,0.45)'); beam.addColorStop(1, 'rgba(255,249,196,0)');
    ctx.fillStyle = beam; ctx.beginPath(); ctx.moveTo(L / 2, -H * 0.4); ctx.lineTo(L / 2 + 140, -H * 0.9); ctx.lineTo(L / 2 + 140, 10); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ff1744'; ctx.fillRect(-L / 2 - 1, -H * 0.4, 4, 5);
    ctx.restore();
  }

  // ================= STAGE 3: NEON HIGHWAY =================
  const hw = (() => {
    const r = seeded(404);
    const towers = []; let x = 0;
    while (x < 1800) { const w = 30 + r() * 50; towers.push({ x, w, h: 40 + r() * 110, s: Math.floor(r() * 999) }); x += w + 8 + r() * 30; }
    return { towers, period: x };
  })();
  function highwayBg(t) {
    const sky = ctx.createLinearGradient(0, 0, 0, HZ);
    sky.addColorStop(0, '#02010d'); sky.addColorStop(0.6, '#24063f'); sky.addColorStop(1, '#ff2e88');
    ctx.fillStyle = sky; ctx.fillRect(0, 0, canvas.width, HZ);
    drawTwinklingStars(t, 0.03);
    // giant moon
    const mx = 220 - (cameraX * 0.02) % 120;
    const mg = ctx.createRadialGradient(mx, 80, 10, mx, 80, 60);
    mg.addColorStop(0, '#fff3e0'); mg.addColorStop(0.7, '#ffab91'); mg.addColorStop(1, 'rgba(255,64,129,0)');
    ctx.fillStyle = mg; ctx.beginPath(); ctx.arc(mx, 80, 60, 0, Math.PI * 2); ctx.fill();
    // city towers
    hw.towers.forEach(b => {
      const sx = wrap(b.x, 0.18, hw.period, 100);
      if (sx > canvas.width + 20 || sx + b.w < -20) return;
      ctx.fillStyle = '#12052a'; ctx.fillRect(sx, HZ - 34 - b.h, b.w, b.h);
      const r = seeded(b.s);
      for (let wy = HZ - 30 - b.h; wy < HZ - 40; wy += 8) for (let wx = sx + 3; wx < sx + b.w - 4; wx += 6) if (r() > 0.6) { ctx.fillStyle = r() > 0.5 ? '#ff80ab' : '#80d8ff'; ctx.fillRect(wx, wy, 2, 3); }
    });
    // elevated freeway in the distance with streaking traffic lights
    ctx.fillStyle = '#1a0a33'; ctx.fillRect(0, HZ - 40, canvas.width, 14);
    ctx.fillStyle = '#ff4fd8'; ctx.fillRect(0, HZ - 40, canvas.width, 2);
    for (let k = 0; k < 14; k++) {
      const lx = ((t * 0.25 + k * 97) % 1100) - 70;
      ctx.fillStyle = k % 2 ? '#ff1744' : '#fff59d';
      ctx.fillRect(k % 2 ? canvas.width - lx : lx, HZ - 35, 10, 3);
    }
    for (let k = 0; k < 8; k++) { const px = wrap(k * 160, 0.3, 1280, 80); ctx.fillStyle = '#12052a'; ctx.fillRect(px, HZ - 26, 10, 26); }
    // overhead sign gantry
    const gx = wrap(300, 0.55, 1400, 300);
    ctx.fillStyle = '#263238'; ctx.fillRect(gx, 40, 8, HZ - 40); ctx.fillRect(gx + 292, 40, 8, HZ - 40); ctx.fillRect(gx, 40, 300, 8);
    ctx.fillStyle = '#1b5e20'; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2;
    ctx.fillRect(gx + 20, 52, 120, 44); ctx.strokeRect(gx + 20, 52, 120, 44);
    ctx.fillRect(gx + 160, 52, 120, 44); ctx.strokeRect(gx + 160, 52, 120, 44);
    ctx.fillStyle = '#fff'; ctx.font = 'bold 11px monospace'; ctx.textAlign = 'center';
    ctx.fillText('EXIT 88', gx + 80, 70); ctx.fillText('MEGA CITY ↗', gx + 80, 86);
    ctx.fillText('ROBO PORT', gx + 220, 70); ctx.fillText('NEXT RIGHT →', gx + 220, 86);
    // asphalt + lanes
    const road = ctx.createLinearGradient(0, HZ, 0, 520);
    road.addColorStop(0, '#2a2438'); road.addColorStop(1, '#0d0a14');
    ctx.fillStyle = road; ctx.fillRect(0, HZ, canvas.width, 300);
    ctx.fillStyle = '#4a3a5c'; ctx.fillRect(0, HZ, canvas.width, 14);
    ctx.fillStyle = '#ff4fd8'; ctx.fillRect(0, HZ + 12, canvas.width, 2);
    drawFloorGrid('rgba(255, 79, 216, 0.07)');
    [330, 410].forEach(ly => {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.75)';
      for (let x = -(cameraX % 110); x < canvas.width; x += 110) ctx.fillRect(x, ly - 2, 60, 4);
    });
    ctx.fillStyle = '#ffd740'; ctx.fillRect(0, 248, canvas.width, 3); ctx.fillRect(0, 494, canvas.width, 3);
    // reflections of signs on wet road
    for (let k = 0; k < 6; k++) {
      const rx = wrap(k * 230, 1, 1380, 100);
      ctx.fillStyle = k % 2 ? 'rgba(255,64,200,0.12)' : 'rgba(0,229,255,0.1)';
      ctx.fillRect(rx, 260, 14, 230);
    }
  }
  function highwayFg(t) {
    cars.forEach(c => drawCar(c, t));
    // rail posts zipping by in the foreground
    for (let k = 0; k < 10; k++) {
      const sx = ((k * 220 - cameraX * 1.25) % 2200 + 2200) % 2200 - 100;
      if (sx > canvas.width + 20) continue;
      ctx.fillStyle = '#1a1226'; ctx.fillRect(sx, 500, 14, 20);
      ctx.fillStyle = '#ff9100'; ctx.fillRect(sx + 3, 503, 8, 4);
    }
    ctx.fillStyle = '#2a1f3a'; ctx.fillRect(0, 506, canvas.width, 5);
  }

  // ================= STAGE 4: ARCADE GRAVEYARD =================
  const gy = (() => {
    const r = seeded(13);
    const stones = [];
    for (let i = 0; i < 14; i++) stones.push({ x: i * 120 + r() * 50, h: 46 + r() * 26, tilt: (r() - 0.5) * 0.3, label: ['R.I.P.', 'HI-SCORE', 'GAME OVER', '1UP', 'CONTINUE?', 'TILT'][Math.floor(r() * 6)], s: Math.floor(r() * 99) });
    const carpet = [];
    for (let i = 0; i < 60; i++) carpet.push({ x: r() * 1200, y: 240 + r() * 270, k: Math.floor(r() * 4), c: ['#ff4081', '#00e5ff', '#ffd740', '#76ff03'][Math.floor(r() * 4)], rot: r() * 6 });
    return { stones, carpet };
  })();
  function graveyardBg(t) {
    const sky = ctx.createLinearGradient(0, 0, 0, HZ);
    sky.addColorStop(0, '#05010a'); sky.addColorStop(0.7, '#1a0b2e'); sky.addColorStop(1, '#2e7d32');
    ctx.fillStyle = sky; ctx.fillRect(0, 0, canvas.width, HZ);
    drawTwinklingStars(t, 0.03, '#b9f6ca');
    // sickly green moon behind clouds
    const mx = 760 - (cameraX * 0.03) % 200;
    ctx.fillStyle = '#ccff90'; ctx.beginPath(); ctx.arc(mx, 70, 38, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(26, 11, 46, 0.85)';
    for (let k = 0; k < 4; k++) { const cx = ((t * 0.01 + k * 300) % 1300) - 200; ctx.beginPath(); ctx.ellipse(cx, 60 + k * 18, 90, 12, 0, 0, Math.PI * 2); ctx.fill(); }
    // abandoned arcade building with a dying sign
    const bx = wrap(260, 0.2, 1500, 400);
    ctx.fillStyle = '#140a24'; ctx.fillRect(bx, HZ - 140, 360, 140);
    ctx.beginPath(); ctx.moveTo(bx - 10, HZ - 140); ctx.lineTo(bx + 180, HZ - 185); ctx.lineTo(bx + 370, HZ - 140); ctx.fill();
    const word = 'FUN ZONE';
    ctx.font = 'bold 30px monospace'; ctx.textAlign = 'left';
    [...word].forEach((ch, i) => {
      const dead = (i === 1 || i === 6) && Math.sin(t * 0.03 + i) < 0.7;
      ctx.fillStyle = dead ? '#2a1640' : (i < 3 ? '#ff4081' : '#76ff03');
      if (!dead) { ctx.shadowColor = ctx.fillStyle; ctx.shadowBlur = 12; }
      ctx.fillText(ch, bx + 40 + i * 36, HZ - 100); ctx.shadowBlur = 0;
    });
    for (let k = 0; k < 5; k++) { ctx.fillStyle = Math.random() > 0.97 ? '#e1bee7' : '#0a0514'; ctx.fillRect(bx + 20 + k * 68, HZ - 70, 48, 40); }
    // arcade-cabinet "tombstones"
    gy.stones.forEach(g => {
      const sx = wrap(g.x, 0.5, 1680, 120);
      if (sx > canvas.width + 30 || sx < -60) return;
      ctx.save(); ctx.translate(sx, HZ); ctx.rotate(g.tilt);
      ctx.fillStyle = '#21142f'; ctx.strokeStyle = '#4a3466'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(-16, 0); ctx.lineTo(-16, -g.h + 12); ctx.quadraticCurveTo(0, -g.h - 6, 16, -g.h + 12); ctx.lineTo(16, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
      const glow = Math.sin(t * 0.003 + g.s) > 0.2;
      ctx.fillStyle = glow ? 'rgba(118, 255, 3, 0.55)' : 'rgba(118, 255, 3, 0.12)'; ctx.fillRect(-11, -g.h + 14, 22, 16);
      ctx.fillStyle = '#ccff90'; ctx.font = 'bold 6px monospace'; ctx.textAlign = 'center'; ctx.fillText(g.label, 0, -g.h + 25);
      ctx.restore();
    });
    // floating pixel wisps
    for (let k = 0; k < 5; k++) {
      const wx = ((t * 0.03 * (1 + k * 0.2) + k * 220) % 1200) - 120;
      const wyy = 60 + k * 26 + Math.sin(t * 0.002 + k) * 14;
      ctx.globalAlpha = 0.35 + 0.25 * Math.sin(t * 0.004 + k);
      ctx.fillStyle = ['#b388ff', '#80d8ff', '#ccff90'][k % 3];
      const px = [[1, 0], [2, 0], [0, 1], [1, 1], [2, 1], [3, 1], [0, 2], [1, 2], [2, 2], [3, 2], [0, 3], [2, 3]];
      px.forEach(([a, b]) => ctx.fillRect(wx + a * 4, wyy + b * 4, 4, 4));
      ctx.fillStyle = '#05010a'; ctx.fillRect(wx + 4, wyy + 4, 2, 3); ctx.fillRect(wx + 10, wyy + 4, 2, 3);
    }
    ctx.globalAlpha = 1;
    // old arcade carpet floor
    const fl = ctx.createLinearGradient(0, HZ, 0, 520);
    fl.addColorStop(0, '#1c0e2e'); fl.addColorStop(1, '#09040f');
    ctx.fillStyle = fl; ctx.fillRect(0, HZ, canvas.width, 300);
    gy.carpet.forEach(c => {
      const sx = ((c.x - cameraX) % 1200 + 1200) % 1200 - 120;
      ctx.save(); ctx.translate(sx, c.y); ctx.rotate(c.rot); ctx.strokeStyle = c.c; ctx.globalAlpha = 0.35; ctx.lineWidth = 2;
      ctx.beginPath();
      if (c.k === 0) { ctx.moveTo(-10, 0); ctx.quadraticCurveTo(-5, -8, 0, 0); ctx.quadraticCurveTo(5, 8, 10, 0); }
      else if (c.k === 1) { ctx.arc(0, 0, 5, 0, Math.PI * 2); }
      else if (c.k === 2) { ctx.moveTo(-6, -6); ctx.lineTo(6, 6); ctx.moveTo(6, -6); ctx.lineTo(-6, 6); }
      else { ctx.moveTo(-7, 5); ctx.lineTo(0, -7); ctx.lineTo(7, 5); ctx.closePath(); }
      ctx.stroke(); ctx.restore();
    });
    ctx.globalAlpha = 1;
    drawFloorGrid('rgba(179, 136, 255, 0.1)');
    // low fog
    const fog = ctx.createLinearGradient(0, HZ - 10, 0, HZ + 60);
    fog.addColorStop(0, 'rgba(204,255,144,0)'); fog.addColorStop(0.5, 'rgba(204,255,144,0.1)'); fog.addColorStop(1, 'rgba(204,255,144,0)');
    ctx.fillStyle = fog; ctx.fillRect(0, HZ - 10, canvas.width, 70);
  }
  function graveyardFg(t) {
    zaps.forEach(z => {
      if (z.phase !== 'zap') return;
      const sx = z.x - cameraX;
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      for (let k = 0; k < 3; k++) {
        ctx.strokeStyle = k ? '#b388ff' : '#ffffff'; ctx.lineWidth = 4 - k;
        ctx.beginPath(); let x = sx, y = z.y; ctx.moveTo(x, y);
        while (y > z.y - 150) { y -= 14; x = sx + (Math.random() - 0.5) * 36; ctx.lineTo(x, y); }
        ctx.stroke();
      }
      const g = ctx.createRadialGradient(sx, z.y - 40, 5, sx, z.y - 40, 70);
      g.addColorStop(0, 'rgba(225,190,231,0.6)'); g.addColorStop(1, 'rgba(179,136,255,0)');
      ctx.fillStyle = g; ctx.fillRect(sx - 70, z.y - 110, 140, 140);
      ctx.restore();
    });
  }

  // ================= STAGE 5: ICE MOON BASE =================
  function iceBg(t) {
    ctx.fillStyle = '#02040f'; ctx.fillRect(0, 0, canvas.width, HZ);
    drawTwinklingStars(t, 0.04, '#e1f5fe');
    // aurora ribbons
    for (let band = 0; band < 3; band++) {
      ctx.beginPath();
      for (let x = 0; x <= canvas.width; x += 16) {
        const y = 40 + band * 22 + Math.sin(x * 0.01 + t * 0.0008 + band) * 18 + Math.sin(x * 0.023 - t * 0.0011) * 8;
        x === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
      }
      ctx.strokeStyle = band === 1 ? 'rgba(179,136,255,0.35)' : 'rgba(105,240,174,0.35)';
      ctx.lineWidth = 14 - band * 3; ctx.stroke();
    }
    // frozen gas giant
    const px = 720 - (cameraX * 0.04) % 260;
    const pg = ctx.createRadialGradient(px - 20, 70, 6, px, 90, 70);
    pg.addColorStop(0, '#e1f5fe'); pg.addColorStop(0.6, '#4fc3f7'); pg.addColorStop(1, '#0d2a4a');
    ctx.fillStyle = pg; ctx.beginPath(); ctx.arc(px, 90, 64, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(px - 40, 60); ctx.lineTo(px - 10, 80); ctx.lineTo(px + 6, 70); ctx.lineTo(px + 30, 100); ctx.stroke();
    // snowy mountains
    for (let layer = 0; layer < 2; layer++) {
      const f = 0.1 + layer * 0.15, base = HZ - (layer ? 0 : 30);
      const r = seeded(70 + layer);
      for (let rep = -1; rep < 2; rep++) {
        const ox = wrap(0, f, 1100, 0) + rep * 1100;
        ctx.fillStyle = layer ? '#1b3a5c' : '#0f2340';
        ctx.beginPath(); ctx.moveTo(ox, base);
        const peaks = [];
        for (let i = 0; i <= 8; i++) { const px2 = ox + i * 137.5, ph = 40 + r() * (layer ? 70 : 90); peaks.push([px2, base - ph]); ctx.lineTo(px2 - 60, base - ph * 0.4); ctx.lineTo(px2, base - ph); }
        ctx.lineTo(ox + 1100, base); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#e1f5fe';
        peaks.forEach(([x, y]) => { ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - 14, y + 18); ctx.lineTo(x + 12, y + 16); ctx.closePath(); ctx.fill(); });
      }
    }
    // moon base domes + radar dish
    for (let k = 0; k < 3; k++) {
      const dx = wrap(k * 420 + 120, 0.45, 1260, 200);
      ctx.fillStyle = '#b0bec5'; ctx.beginPath(); ctx.arc(dx, HZ, 46, Math.PI, 0); ctx.fill();
      ctx.strokeStyle = '#78909c'; ctx.lineWidth = 1.5;
      for (let a = 1; a < 5; a++) { ctx.beginPath(); ctx.arc(dx, HZ, 46, Math.PI, Math.PI + a * Math.PI / 5); ctx.stroke(); }
      ctx.fillStyle = Math.sin(t * 0.004 + k) > 0 ? '#ffd740' : '#5d4037'; ctx.fillRect(dx - 6, HZ - 14, 12, 8);
      ctx.fillStyle = '#90a4ae'; ctx.fillRect(dx + 46, HZ - 10, 60, 10);
      if (k === 1) {
        ctx.save(); ctx.translate(dx + 80, HZ - 40); ctx.rotate(Math.sin(t * 0.0007) * 0.6);
        ctx.strokeStyle = '#cfd8dc'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, 0, 18, 0.2, Math.PI - 0.2); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(0, 6); ctx.lineTo(0, -8); ctx.stroke(); ctx.restore();
        ctx.fillStyle = '#90a4ae'; ctx.fillRect(dx + 78, HZ - 40, 4, 40);
      }
    }
    // ice sheet floor
    const ice = ctx.createLinearGradient(0, HZ, 0, 520);
    ice.addColorStop(0, '#b3e5fc'); ice.addColorStop(0.35, '#4fc3f7'); ice.addColorStop(1, '#0d3b66');
    ctx.fillStyle = ice; ctx.fillRect(0, HZ, canvas.width, 300);
    ctx.fillStyle = '#ffffff'; ctx.fillRect(0, HZ, canvas.width, 8);
    drawFloorGrid('rgba(255, 255, 255, 0.12)');
    // shine streaks + cracks
    for (let k = 0; k < 8; k++) {
      const sx = ((k * 190 - cameraX) % 1520 + 1520) % 1520 - 140;
      ctx.fillStyle = 'rgba(255,255,255,0.18)';
      ctx.beginPath(); ctx.moveTo(sx, 260); ctx.lineTo(sx + 30, 260); ctx.lineTo(sx - 40, 500); ctx.lineTo(sx - 60, 500); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(13,59,102,0.4)'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(sx + 80, 300 + k * 20); ctx.lineTo(sx + 110, 312 + k * 20); ctx.lineTo(sx + 104, 330 + k * 20); ctx.moveTo(sx + 110, 312 + k * 20); ctx.lineTo(sx + 140, 318 + k * 20); ctx.stroke();
    }
  }
  function iceFg(t) {
    snow.forEach(f => {
      f.y += f.v; f.x += Math.sin(t * 0.001 + f.ph) * 0.4;
      if (f.y > 520) { f.y = -5; f.x = Math.random() * 960; }
      const sx = ((f.x - cameraX * 0.3) % 960 + 960) % 960;
      ctx.fillStyle = 'rgba(255,255,255,0.8)'; ctx.fillRect(sx, f.y, f.s, f.s);
    });
  }

  // ================= STAGE 6: ROBOT FACTORY LINE =================
  function factoryBg(t) {
    ctx.fillStyle = '#0b0b0f'; ctx.fillRect(0, 0, canvas.width, HZ);
    // tall windows with orange smog outside
    for (let k = 0; k < 6; k++) {
      const wx = wrap(k * 220, 0.2, 1320, 200);
      const g = ctx.createLinearGradient(0, 30, 0, 150);
      g.addColorStop(0, '#3e1a00'); g.addColorStop(1, '#ff6f00');
      ctx.fillStyle = g; ctx.fillRect(wx, 30, 120, 120);
      ctx.strokeStyle = '#1c1c22'; ctx.lineWidth = 5; ctx.strokeRect(wx, 30, 120, 120);
      ctx.beginPath(); ctx.moveTo(wx + 60, 30); ctx.lineTo(wx + 60, 150); ctx.moveTo(wx, 90); ctx.lineTo(wx + 120, 90); ctx.stroke();
    }
    // ceiling pipes
    ctx.fillStyle = '#263238'; ctx.fillRect(0, 0, canvas.width, 24);
    ctx.fillStyle = '#455a64'; ctx.fillRect(0, 22, canvas.width, 8);
    for (let k = 0; k < 12; k++) { const px = wrap(k * 90, 0.35, 1080, 60); ctx.fillStyle = '#37474f'; ctx.fillRect(px, 18, 12, 16); }
    // overhead assembly line: robot torsos on hooks
    ctx.fillStyle = '#37474f'; ctx.fillRect(0, 44, canvas.width, 6);
    const lineOff = (t * 0.04 + cameraX * 0.35) % 130;
    for (let x = -lineOff - 130; x < canvas.width + 130; x += 130) {
      ctx.strokeStyle = '#78909c'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x, 50); ctx.lineTo(x, 74); ctx.stroke();
      ctx.fillStyle = '#26323a'; ctx.strokeStyle = '#ffab00'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(x - 14, 76); ctx.lineTo(x + 14, 76); ctx.lineTo(x + 10, 104); ctx.lineTo(x - 10, 104); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#1c262c'; ctx.fillRect(x - 7, 62, 14, 12);
      ctx.fillStyle = '#ff1744'; ctx.fillRect(x - 4, 66, 8, 3);
    }
    // robot welding arms with sparks
    for (let k = 0; k < 3; k++) {
      const ax = wrap(k * 380 + 150, 0.5, 1140, 200), ay = HZ;
      const a1 = -1.1 + Math.sin(t * 0.002 + k) * 0.3, a2 = 1.3 + Math.sin(t * 0.003 + k) * 0.4;
      ctx.fillStyle = '#ffab00'; ctx.fillRect(ax - 20, ay - 18, 40, 18);
      ctx.save(); ctx.translate(ax, ay - 18); ctx.rotate(a1);
      ctx.fillStyle = '#ff8f00'; ctx.fillRect(-6, -70, 12, 70);
      ctx.translate(0, -70); ctx.rotate(a2); ctx.fillRect(-5, -55, 10, 55);
      ctx.translate(0, -55);
      ctx.fillStyle = '#fff'; ctx.fillRect(-3, -3, 6, 6);
      for (let s = 0; s < 8; s++) {
        const life = (t * 0.004 + s / 8) % 1;
        ctx.fillStyle = life < 0.5 ? '#fff59d' : '#ff6d00';
        ctx.fillRect((s - 4) * 3 * life * 3, life * life * 40, 2, 2);
      }
      ctx.restore();
    }
    // quota board + rotating warning lights
    const qx = wrap(620, 0.45, 1300, 300);
    ctx.fillStyle = '#111'; ctx.strokeStyle = '#ff1744'; ctx.lineWidth = 2; ctx.fillRect(qx, 120, 150, 50); ctx.strokeRect(qx, 120, 150, 50);
    ctx.fillStyle = '#ff1744'; ctx.font = 'bold 12px monospace'; ctx.textAlign = 'center';
    ctx.fillText('UNITS TODAY', qx + 75, 138);
    ctx.font = 'bold 18px monospace'; ctx.fillText(String(9000 + Math.floor(t / 400) % 999).padStart(5, '0'), qx + 75, 162);
    for (let k = 0; k < 4; k++) {
      const lx = wrap(k * 300 + 60, 0.45, 1200, 100);
      const ang = t * 0.006 + k;
      ctx.fillStyle = '#ffab00'; ctx.beginPath(); ctx.arc(lx, HZ - 70, 7, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(255,171,0,0.18)';
      ctx.beginPath(); ctx.moveTo(lx, HZ - 70); ctx.lineTo(lx + Math.cos(ang) * 120, HZ - 70 + Math.sin(ang) * 40 - 20); ctx.lineTo(lx + Math.cos(ang + 0.4) * 120, HZ - 70 + Math.sin(ang + 0.4) * 40 + 20); ctx.closePath(); ctx.fill();
    }
    // steel grate floor
    const fl = ctx.createLinearGradient(0, HZ, 0, 520);
    fl.addColorStop(0, '#37474f'); fl.addColorStop(1, '#101418');
    ctx.fillStyle = fl; ctx.fillRect(0, HZ, canvas.width, 300);
    ctx.save(); ctx.beginPath(); ctx.rect(0, HZ, canvas.width, 12); ctx.clip();
    ctx.fillStyle = '#ffc400'; ctx.fillRect(0, HZ, canvas.width, 12);
    ctx.fillStyle = '#111';
    for (let x = -(cameraX % 28) - 28; x < canvas.width + 28; x += 28) { ctx.beginPath(); ctx.moveTo(x, HZ + 12); ctx.lineTo(x + 12, HZ); ctx.lineTo(x + 24, HZ); ctx.lineTo(x + 12, HZ + 12); ctx.fill(); }
    ctx.restore();
    drawFloorGrid('rgba(144, 164, 174, 0.25)');
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    for (let gy2 = 256; gy2 < 520; gy2 += 10) ctx.fillRect(0, gy2, canvas.width, 2);
  }
  function factoryFg(t) {
    crushers.forEach(c => {
      const sx = c.x - cameraX;
      if (sx < -80 || sx > canvas.width + 80) return;
      const top = 30, headH = 46;
      const restY = c.y - 200, downY = c.y - headH + 6;
      const hy = restY + (downY - restY) * c.h + (c.phase === 'warn' ? Math.sin(t * 0.08) * 2 : 0);
      ctx.fillStyle = '#546e7a'; ctx.fillRect(sx - 9, top, 18, hy - top);
      ctx.fillStyle = '#90a4ae'; ctx.fillRect(sx - 5, top, 4, hy - top);
      ctx.fillStyle = '#263238'; ctx.fillRect(sx - 60, top - 6, 120, 14);
      const g = ctx.createLinearGradient(sx - 50, 0, sx + 50, 0);
      g.addColorStop(0, '#455a64'); g.addColorStop(0.5, '#90a4ae'); g.addColorStop(1, '#37474f');
      ctx.fillStyle = g; ctx.fillRect(sx - 50, hy, 100, headH);
      ctx.save(); ctx.beginPath(); ctx.rect(sx - 50, hy + headH - 12, 100, 12); ctx.clip();
      ctx.fillStyle = '#ffc400'; ctx.fillRect(sx - 50, hy + headH - 12, 100, 12);
      ctx.fillStyle = '#111'; for (let x = sx - 60; x < sx + 60; x += 16) { ctx.beginPath(); ctx.moveTo(x, hy + headH); ctx.lineTo(x + 8, hy + headH - 12); ctx.lineTo(x + 14, hy + headH - 12); ctx.lineTo(x + 6, hy + headH); ctx.fill(); }
      ctx.restore();
      if (c.phase === 'warn') { ctx.fillStyle = Math.floor(t / 90) % 2 ? '#ff1744' : '#ffd740'; ctx.font = 'bold 12px monospace'; ctx.textAlign = 'center'; ctx.fillText('! CRUSHER !', sx, hy - 8); }
    });
  }

  S.register(3, highwayBg, highwayFg);
  S.register(4, graveyardBg, graveyardFg);
  S.register(5, iceBg, iceFg);
  S.register(6, factoryBg, factoryFg);

  // is this floor spot under a stage machine? (used to keep jetpack stands clear)
  function dangerAt(x, y) {
    return crushers.some(c => Math.abs(c.x - x) < 80 && Math.abs(c.y - y) < 75) || zaps.some(z => Math.hypot(z.x - x, (z.y - y) * 1.3) < 65);
  }
  return { setup, beforeUpdate, update, drawUnder, dangerAt, get stage() { return stage; },
    // test hooks
    _cars: () => cars, _car: (lane, dir = -1, big = false) => cars.push({ lane, y: 290 + lane * 80, dir, warn: 0, x: dir < 0 ? cameraX + canvas.width + 100 : cameraX - 100, speed: big ? 13 : 19, big, hue: '#00e5ff', hit: new Set() }) };
})();

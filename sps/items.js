// =========================================================
// ITEMS.JS - DISTINCT ITEM ART, NEW PICKUPS, CHUNKIER FX
// Every power-up gets its own sprite, glow and pickup beam.
// New pickups: SCRAP COIN, CYBER COLA, ENERGY CELL.
// Load AFTER game.js.
// =========================================================

window.Game.Items = (function () {
  const NEW_TYPES = {
    scrapCoin:  { label: '+100 SCRAP!', color: '#ffd740' },
    sodaCan:    { label: 'CYBER COLA +20HP', color: '#ff1744' },
    energyCell: { label: 'ENERGY CELL +35% OVERDRIVE', color: '#00e5ff' },
    jetpack: { label: 'JETPACK! HOLD JUMP TO FLY (10s)', color: '#ff9100' }
  };
  const rings = [];
  let flash = 0, lastShake = 0;

  function spawn(id, x, y) {
    const T = NEW_TYPES[id];
    if (!T) return;
    powerups.push({ x, y, id, label: T.label, color: T.color, bob: Math.random() * 6, pop: 14 });
  }

  // effects for the new pickup types (the originals are handled in game.js)
  function apply(pu, p) {
    if (pu.id === 'scrapCoin') { teamScore += 100; p.points = (p.points || 0) + 100; }
    if (pu.id === 'sodaCan') p.hp = Math.min(p.maxHp, p.hp + 20);
    if (pu.id === 'energyCell') overdriveCharge = Math.min(100, overdriveCharge + 35);
    if (pu.id === 'jetpack' && window.Game.Flight) window.Game.Flight.give(p, 600);
  }

  function star5(r1, r2) {
    ctx.beginPath();
    for (let k = 0; k < 10; k++) {
      const a = -Math.PI / 2 + k * Math.PI / 5;
      const r = k % 2 ? r2 : r1;
      ctx[k ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r);
    }
    ctx.closePath();
  }

  function drawPowerup(pu, time, bare = false) {
    if (!bare) pu.bob += 0.07;
    const sx = pu.x - cameraX;
    if (sx < -40 || sx > canvas.width + 40) return;
    let lift = 0;
    if (pu.pop > 0) { lift = Math.sin((pu.pop / 14) * Math.PI) * 30; pu.pop--; }
    const py = pu.y - 22 + Math.sin(pu.bob) * 5 - lift;

    // shadow + pickup beam + halo
    if (!bare) {
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.beginPath(); ctx.ellipse(sx, pu.y, 13 - Math.sin(pu.bob) * 2, 4, 0, 0, Math.PI * 2); ctx.fill();
    const beam = ctx.createLinearGradient(0, pu.y - 70, 0, pu.y);
    beam.addColorStop(0, 'rgba(255,255,255,0)'); beam.addColorStop(1, pu.color + '55');
    ctx.fillStyle = beam; ctx.fillRect(sx - 9, pu.y - 70, 18, 70);
    }
    const halo = ctx.createRadialGradient(sx, py, 2, sx, py, 26);
    halo.addColorStop(0, pu.color + 'aa'); halo.addColorStop(1, pu.color + '00');
    ctx.fillStyle = halo; ctx.beginPath(); ctx.arc(sx, py, 26, 0, Math.PI * 2); ctx.fill();

    ctx.save(); ctx.translate(sx, py);
    switch (pu.id) {
      case 'turboBolt': {
        // lightning bolt chip with speed streaks
        ctx.rotate(Math.sin(time * 0.006) * 0.15);
        for (let k = 1; k <= 3; k++) { ctx.globalAlpha = 0.25 / k; ctx.fillStyle = '#00e5ff'; ctx.fillRect(-16 - k * 6, -6 + k * 3, 12, 2); }
        ctx.globalAlpha = 1;
        ctx.fillStyle = '#ffd740'; ctx.strokeStyle = '#ff6f00'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(3, -14); ctx.lineTo(-8, 2); ctx.lineTo(-1, 2); ctx.lineTo(-4, 14); ctx.lineTo(8, -3); ctx.lineTo(1, -3); ctx.closePath(); ctx.fill(); ctx.stroke();
        if (Math.floor(time / 180) % 3 === 0) { ctx.fillStyle = '#fff'; ctx.fillRect(-1, -9, 2, 2); }
        break;
      }
      case 'repairKit': {
        // green toolbox with a white cross and a wrench on top
        ctx.fillStyle = '#2e7d32'; ctx.strokeStyle = '#0b3d1e'; ctx.lineWidth = 1.5;
        ctx.fillRect(-12, -5, 24, 15); ctx.strokeRect(-12, -5, 24, 15);
        ctx.fillStyle = '#43a047'; ctx.fillRect(-12, -5, 24, 4);
        ctx.strokeStyle = '#cfd8dc'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-5, -5); ctx.lineTo(-5, -10); ctx.lineTo(5, -10); ctx.lineTo(5, -5); ctx.stroke();
        ctx.fillStyle = '#ffffff'; ctx.fillRect(-2, -1, 4, 10); ctx.fillRect(-5, 2, 10, 4);
        if (Math.floor(time / 200) % 3 === 0) { ctx.fillStyle = '#fff'; ctx.fillRect(-10, -4, 2, 2); }
        break;
      }
      case 'powerHeart': {
        // glowing heart-shaped power core with a bolt inside
        const pulse = 1 + Math.sin(time * 0.01) * 0.08;
        ctx.scale(pulse, pulse);
        ctx.fillStyle = '#ff4081'; ctx.strokeStyle = '#880e4f'; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.moveTo(0, 12); ctx.bezierCurveTo(-16, 1, -12, -13, 0, -5); ctx.bezierCurveTo(12, -13, 16, 1, 0, 12); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#90a4ae'; ctx.fillRect(-4, -12, 8, 4);
        ctx.fillStyle = '#fff59d'; ctx.beginPath(); ctx.moveTo(1, -4); ctx.lineTo(-4, 3); ctx.lineTo(0, 3); ctx.lineTo(-1, 8); ctx.lineTo(4, 0); ctx.lineTo(0, 0); ctx.closePath(); ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.5)'; ctx.beginPath(); ctx.ellipse(-6, -3, 2.5, 3.5, 0.4, 0, 7); ctx.fill();
        break;
      }
      case 'cryoBomb': {
        // frosty sphere with a spinning snowflake
        const g = ctx.createRadialGradient(-4, -4, 1, 0, 0, 12);
        g.addColorStop(0, '#ffffff'); g.addColorStop(0.45, '#80d8ff'); g.addColorStop(1, '#0277bd');
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 1, 11, 0, 7); ctx.fill();
        ctx.fillStyle = '#546e7a'; ctx.fillRect(-3, -13, 6, 4);
        ctx.save(); ctx.translate(0, 1); ctx.rotate(time * 0.003); ctx.strokeStyle = '#e1f5fe'; ctx.lineWidth = 1.5;
        for (let k = 0; k < 3; k++) { ctx.rotate(Math.PI / 3); ctx.beginPath(); ctx.moveTo(-7, 0); ctx.lineTo(7, 0); ctx.stroke(); }
        ctx.restore();
        break;
      }
      case 'boomCube': {
        // hazard-striped steel cube with a blinking warning light
        ctx.fillStyle = '#ffd740'; ctx.beginPath(); ctx.moveTo(0, -14); ctx.lineTo(12, -8); ctx.lineTo(0, -2); ctx.lineTo(-12, -8); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#37474f'; ctx.beginPath(); ctx.moveTo(-12, -8); ctx.lineTo(0, -2); ctx.lineTo(0, 12); ctx.lineTo(-12, 6); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#263238'; ctx.beginPath(); ctx.moveTo(12, -8); ctx.lineTo(0, -2); ctx.lineTo(0, 12); ctx.lineTo(12, 6); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#ffd740'; for (let k = 0; k < 3; k++) { ctx.beginPath(); ctx.moveTo(-11 + k * 4, -4 + k * 2); ctx.lineTo(-9 + k * 4, -3 + k * 2); ctx.lineTo(-9 + k * 4, 3 + k * 2); ctx.lineTo(-11 + k * 4, 2 + k * 2); ctx.fill(); }
        ctx.fillStyle = Math.floor(time / 150) % 2 ? '#ff1744' : '#7f0000'; ctx.beginPath(); ctx.arc(0, -8, 3, 0, 7); ctx.fill();
        ctx.fillStyle = '#fff'; ctx.font = 'bold 6px monospace'; ctx.textAlign = 'center'; ctx.fillText('!', 6, 4);
        break;
      }
      case 'scrapCoin': {
        const sq = Math.cos(time * 0.008 + pu.bob);
        ctx.scale(Math.max(0.15, Math.abs(sq)), 1);
        ctx.fillStyle = sq > 0 ? '#ffd740' : '#ffab00'; ctx.strokeStyle = '#ff6f00'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(0, 0, 10, 0, 7); ctx.fill(); ctx.stroke();
        ctx.strokeStyle = '#ff8f00'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, 0, 4.5, 0, 7); ctx.stroke();
        for (let k = 0; k < 6; k++) { const a = k * Math.PI / 3; ctx.fillStyle = '#ff8f00'; ctx.fillRect(Math.cos(a) * 6.5 - 1, Math.sin(a) * 6.5 - 1, 2, 2); }
        break;
      }
      case 'sodaCan': {
        ctx.rotate(Math.sin(time * 0.004 + pu.bob) * 0.2);
        ctx.fillStyle = '#d50000'; ctx.fillRect(-6, -11, 12, 22);
        ctx.fillStyle = '#bdbdbd'; ctx.fillRect(-6, -13, 12, 3); ctx.fillRect(-6, 10, 12, 2);
        ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.moveTo(-6, 0); ctx.quadraticCurveTo(0, -6, 6, 2); ctx.lineTo(6, 4); ctx.quadraticCurveTo(0, -3, -6, 3); ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.fillRect(-4, -9, 2, 18);
        break;
      }
      case 'energyCell': {
        ctx.fillStyle = '#0b2a3a'; ctx.strokeStyle = '#00e5ff'; ctx.lineWidth = 2;
        ctx.fillRect(-7, -11, 14, 22); ctx.strokeRect(-7, -11, 14, 22);
        ctx.fillStyle = '#00e5ff'; ctx.fillRect(-3, -14, 6, 3);
        const lvl = (Math.sin(time * 0.006) * 0.5 + 0.5);
        ctx.fillStyle = 'rgba(0, 229, 255, 0.55)'; ctx.fillRect(-5, 9 - 18 * lvl, 10, 18 * lvl);
        ctx.fillStyle = '#ffff8d'; ctx.beginPath(); ctx.moveTo(1, -8); ctx.lineTo(-4, 1); ctx.lineTo(0, 1); ctx.lineTo(-1, 8); ctx.lineTo(4, -1); ctx.lineTo(0, -1); ctx.closePath(); ctx.fill();
        break;
      }
      case 'jetpack': {
        ctx.rotate(Math.sin(time * 0.004 + pu.bob) * 0.15);
        ctx.fillStyle = '#546e7a'; ctx.strokeStyle = '#ff9100'; ctx.lineWidth = 2;
        ctx.fillRect(-10, -12, 9, 22); ctx.strokeRect(-10, -12, 9, 22); ctx.fillRect(1, -12, 9, 22); ctx.strokeRect(1, -12, 9, 22);
        ctx.fillStyle = '#ff9100'; ctx.fillRect(-10, -6, 20, 4);
        const fl = 6 + Math.random() * 6;
        ctx.fillStyle = '#ffd740'; ctx.beginPath(); ctx.moveTo(-8, 10); ctx.lineTo(-3, 10); ctx.lineTo(-5.5, 10 + fl); ctx.fill();
        ctx.beginPath(); ctx.moveTo(3, 10); ctx.lineTo(8, 10); ctx.lineTo(5.5, 10 + fl); ctx.fill();
        break;
      }
      default: {
        ctx.fillStyle = pu.color; ctx.strokeStyle = '#fff'; ctx.lineWidth = 2;
        ctx.fillRect(-11, -11, 22, 22); ctx.strokeRect(-11, -11, 22, 22);
      }
    }
    ctx.restore();

    // twinkle
    if (Math.floor(time / 90 + pu.bob) % 5 === 0) {
      ctx.fillStyle = '#fff';
      ctx.fillRect(sx + 12, py - 14, 2, 6); ctx.fillRect(sx + 10, py - 12, 6, 2);
    }
  }

  // Severed arms and legs lying on the floor (2.3 droppedLimbs: {kind, partId, x, y, bob})
  function drawDroppedLimb(dl, time) {
    dl.bob += 0.08;
    const sx = dl.x - cameraX;
    if (sx < -60 || sx > canvas.width + 60) return;
    const isLeg = dl.kind === 'leg';
    const glow = isLeg ? '0,230,118' : '0,229,255';
    const py = dl.y - 10 + Math.sin(dl.bob) * 3;
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.beginPath(); ctx.ellipse(sx, dl.y, isLeg ? 24 : 16, 4, 0, 0, Math.PI * 2); ctx.fill();
    const halo = ctx.createRadialGradient(sx, py, 2, sx, py, 32);
    halo.addColorStop(0, `rgba(${glow},0.4)`); halo.addColorStop(1, `rgba(${glow},0)`);
    ctx.fillStyle = halo; ctx.beginPath(); ctx.arc(sx, py, 32, 0, Math.PI * 2); ctx.fill();
    ctx.save(); ctx.translate(sx, py);
    window.__metal = { light: '#c3ccd8', base: '#6f7a8a', dark: '#262b35' }; window.__clampBolts = 0; window.__sawOn = false;
    try {
      if (isLeg) {
        ctx.rotate(-Math.PI / 2);
        const twitch = Math.floor(time / 700 + dl.x) % 4 === 0 ? Math.sin(time * 0.05) * 0.3 : 0;
        drawLimb(-4, -2, 0.15 + twitch, 0.3, 0, 16, 16, 10.5, '#2a2050', '#00e676', true, null, time, dl.partId);
        drawLimb(5, -2, -0.1, 0.5 - twitch, 0, 16, 16, 10.5, '#2a2050', '#00e676', true, null, time, dl.partId);
        // hip coupling plate with the mounting flange - bolt it back on!
        ctx.fillStyle = '#3b4450'; ctx.fillRect(-9, -8, 19, 7); ctx.strokeStyle = 'rgba(8,6,12,0.9)'; ctx.lineWidth = 1; ctx.strokeRect(-9, -8, 19, 7);
        ctx.save(); ctx.translate(0.5, -8); socketFlange(5, window.__metal || {}, Math.floor(time / 150) % 7); ctx.restore();
      } else {
        ctx.rotate(Math.sin(dl.bob * 0.6) * 0.5 - 1.6);
        drawLimb(0, -6, 0, -0.2, 0, 14, 13, 9.5, '#2a2050', '#00e5ff', false, dl.partId, time);
        // connector plug pins sticking out of the shoulder end
        ctx.fillStyle = '#cfd8dc'; [-3, 0, 3].forEach(px => ctx.fillRect(px - 0.7, -13, 1.4, 4));
      }
    } catch (e) {
      ctx.fillStyle = '#19132e'; ctx.fillRect(-16, -6, 32, 12);
    }
    ctx.restore();
    // torn wires
    ctx.strokeStyle = Math.floor(time / 100) % 2 ? '#ffd740' : '#ff4081'; ctx.lineWidth = 1.5;
    const wx = isLeg ? sx - 20 : sx - 8;
    ctx.beginPath(); ctx.moveTo(wx, py - 2); ctx.lineTo(wx - 6, py - 8); ctx.moveTo(wx + 2, py); ctx.lineTo(wx - 7, py + 1); ctx.stroke();
    // name tag: always in FULL text mode, otherwise only when a player is close enough to grab it
    const S = window.Game.Settings, full = S && S.get && S.get().popText === 'FULL';
    if (full || squad.some(f => !f.isCpu && f.hp > 0 && Math.abs(f.x - dl.x) < 120 && Math.abs(f.y - dl.y) < 70)) {
      ctx.font = 'bold 9px monospace'; ctx.textAlign = 'center'; ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(8,6,16,0.85)';
      const tag = `${String(dl.partId).toUpperCase()} ${isLeg ? 'LEGS' : 'ARM'}`;
      ctx.strokeText(tag, sx, py - 30); ctx.fillStyle = isLeg ? '#00e676' : '#ffd740'; ctx.fillText(tag, sx, py - 30);
    }
  }

  // Draw an item sprite at a screen position (used for held / thrown items)
  function drawItemSprite(data, sx, sy, time, rot = 0) {
    if (!data || data.kind === 'barrel') {
      ctx.save(); ctx.translate(sx, sy); ctx.rotate(rot);
      drawTNT({ x: cameraX, y: 20 }, time, true);
      ctx.restore();
      return;
    }
    const fake = { ...data, x: sx + cameraX, y: sy + 22, bob: data.bob || 0, pop: 0 };
    ctx.save(); ctx.translate(sx, sy); ctx.rotate(rot); ctx.translate(-sx, -sy);
    drawPowerup(fake, time, true);
    ctx.restore();
  }

  function drawHeldItem(p, time) {
    if (!p.carryingItem || p.hp <= 0) return;
    const sx = p.x - cameraX, sy = p.y - (p.z || 0) - 108;
    const it = p.carryingItem;
    drawItemSprite(it.kind === 'barrel' ? null : it.data, sx, sy, time, Math.sin(time * 0.006) * 0.1);
  }

  // TNT bundle: dynamite sticks with sparking fuse
  function drawTNT(b, time, noShadow = false) {
    const sx = b.x - cameraX;
    if (sx < -40 || sx > canvas.width + 40) return;
    if (!noShadow) {
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.beginPath(); ctx.ellipse(sx, b.y, 22, 6, 0, 0, Math.PI * 2); ctx.fill();
    }
    // wooden pallet
    ctx.fillStyle = '#5d4037'; ctx.fillRect(sx - 20, b.y - 6, 40, 6);
    ctx.fillStyle = '#3e2723'; ctx.fillRect(sx - 18, b.y - 2, 6, 2); ctx.fillRect(sx - 3, b.y - 2, 6, 2); ctx.fillRect(sx + 12, b.y - 2, 6, 2);
    for (let k = 0; k < 4; k++) {
      const x = sx - 15 + k * 8;
      const g = ctx.createLinearGradient(x, 0, x + 8, 0);
      g.addColorStop(0, '#b71c1c'); g.addColorStop(0.5, '#ff5252'); g.addColorStop(1, '#8e0000');
      ctx.fillStyle = g; ctx.fillRect(x, b.y - 38 + (k % 2) * 3, 7, 32 - (k % 2) * 3);
    }
    ctx.fillStyle = '#212121'; ctx.fillRect(sx - 16, b.y - 26, 32, 6); ctx.fillRect(sx - 16, b.y - 15, 32, 4);
    ctx.fillStyle = '#ffd740'; ctx.font = 'bold 7px monospace'; ctx.textAlign = 'center'; ctx.fillText('DANGER', sx, b.y - 21);
    ctx.strokeStyle = '#9e9e9e'; ctx.lineWidth = 1.5;
    const fx = sx + 6 + Math.sin(time * 0.01) * 2, fy = b.y - 50;
    ctx.beginPath(); ctx.moveTo(sx + 2, b.y - 38); ctx.quadraticCurveTo(sx + 10, b.y - 46, fx, fy); ctx.stroke();
    for (let k = 0; k < 4; k++) {
      ctx.fillStyle = k % 2 ? '#ffd740' : '#ffffff';
      ctx.fillRect(fx + (Math.random() - 0.5) * 8, fy + (Math.random() - 0.5) * 8, 2, 2);
    }
  }

  // one flickering flame tongue pointing along +x
  function tongue(len, wid, col, alpha) {
    ctx.globalAlpha = alpha; ctx.fillStyle = col;
    ctx.beginPath(); ctx.moveTo(-len * 0.35, 0);
    ctx.bezierCurveTo(-len * 0.2, -wid, len * 0.5, -wid * 0.9, len, (Math.random() - 0.5) * wid * 0.5);
    ctx.bezierCurveTo(len * 0.5, wid * 0.9, -len * 0.2, wid, -len * 0.35, 0);
    ctx.fill();
  }
  function fireBall(r, t, dirAng) {
    ctx.save(); ctx.rotate(dirAng);
    ctx.globalCompositeOperation = 'lighter';
    const fade = Math.max(0, 1 - t * t);          // stays bright, then dies off fast
    const layers = [[2.1, 1.0, '#ff1744', 0.55], [1.8, 0.8, '#ff6d00', 0.7], [1.4, 0.55, '#ffc400', 0.8]];
    layers.forEach(([L, W, col, a]) => {
      for (let j = 0; j < 3; j++) {           // ragged: several jittering tongues per layer, new shape every frame
        ctx.save(); ctx.rotate((Math.random() - 0.5) * 0.7); ctx.translate((Math.random() - 0.5) * r * 0.3, (Math.random() - 0.5) * r * 0.4);
        tongue(r * L * (0.6 + Math.random() * 0.55), r * W * (0.45 + Math.random() * 0.5), col, a * fade);
        ctx.restore();
      }
    });
    if (t < 0.65) tongue(r * 1.0, r * 0.3, '#fffde7', 0.9 * (1 - t / 0.65));
    ctx.restore(); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
  }

  // realistic flamethrower jet
  function drawFlame(pr) {
    const age = 24 - pr.life, t = age / 24;
    const r = 8 + age * 0.8;
    const ang = Math.atan2((pr.vy || 0) * 0.6 - age * 0.06, pr.vx || 1); // flames curl upward as they slow
    // glow on the floor under the stream
    if (pr.owner) {
      const gy = pr.owner.y - pr.y;
      const fg = ctx.createRadialGradient(0, gy, 1, 0, gy, 34);
      fg.addColorStop(0, `rgba(255,145,0,${0.22 * (1 - t)})`); fg.addColorStop(1, 'rgba(255,145,0,0)');
      ctx.fillStyle = fg; ctx.beginPath(); ctx.ellipse(0, gy, 34, 9, 0, 0, Math.PI * 2); ctx.fill();
    }
    // smoke at the tail of the stream
    if (t > 0.55) {
      ctx.fillStyle = `rgba(70,62,66,${0.35 * (1 - (t - 0.55) / 0.45)})`;
      ctx.beginPath(); ctx.arc(-r * 0.2, -age * 0.9, r * 0.9, 0, Math.PI * 2); ctx.fill();
    }
    fireBall(r, t, ang);
    if (Math.random() < 0.25) addSparks(pr.x + (Math.random() - 0.5) * r, pr.y - r * 0.5, Math.random() < 0.5 ? '#ffd740' : '#ff6d00', 1);
    // muzzle flash on fresh puffs
    if (age < 2) {
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      const mg = ctx.createRadialGradient(0, 0, 1, 0, 0, 16); mg.addColorStop(0, 'rgba(255,253,231,0.9)'); mg.addColorStop(1, 'rgba(255,145,0,0)');
      ctx.fillStyle = mg; ctx.beginPath(); ctx.arc(0, 0, 16, 0, Math.PI * 2); ctx.fill(); ctx.restore();
    }
  }

  // robots that got torched: flames lick off their body for a moment
  function drawBurning(time) {
    squad.concat(enemies).forEach(f => {
      if (!f || !(f.burnT > 0) || f.hp <= 0) return;
      f.burnT--;
      const sx = f.x - cameraX, base = f.y - (f.z || 0);
      ctx.save();
      for (let k = 0; k < 3; k++) {
        const ox = Math.sin(time * 0.01 + k * 2.1) * 9 + (k - 1) * 6, oy = -18 - k * 16 + Math.sin(time * 0.02 + k) * 3;
        ctx.save(); ctx.translate(sx + ox, base + oy);
        fireBall(5 + Math.random() * 2, 0.2 + (45 - f.burnT) / 120, -Math.PI / 2);
        ctx.restore();
      }
      ctx.restore();
      if (f.burnT % 4 === 0) {
        ctx.fillStyle = 'rgba(70,62,66,0.3)';
        ctx.beginPath(); ctx.arc(sx + Math.sin(time * 0.005) * 6, base - 80 - (time * 0.05 % 20), 6, 0, Math.PI * 2); ctx.fill();
      }
      if (Math.random() < 0.2) addSparks(f.x + (Math.random() - 0.5) * 16, base - 30 - Math.random() * 40, '#ffd740', 1);
    });
  }

  // (old puff kept for reference)
  function drawFlameOld(pr) {
    const age = 24 - pr.life;
    const r = 8 + age * 0.6;
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    const g = ctx.createRadialGradient(0, 0, 1, 0, 0, r);
    g.addColorStop(0, pr.life > 14 ? 'rgba(255,255,200,0.95)' : 'rgba(255,200,80,0.8)');
    g.addColorStop(0.45, 'rgba(255,109,0,0.7)');
    g.addColorStop(1, 'rgba(255,23,68,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    if (pr.life < 10) { ctx.fillStyle = 'rgba(60,40,50,0.25)'; ctx.beginPath(); ctx.arc(0, -age * 0.4, r * 0.6, 0, Math.PI * 2); ctx.fill(); }
  }

  // glowing streak sparks (replaces the 3x3 squares)
  function drawSparks() {
    drawBurning(performance.now());
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let i = sparks.length - 1; i >= 0; i--) {
      const s = sparks[i];
      s.x += s.vx; s.y += s.vy; s.vy += 0.25; s.life--;
      const sx = s.x - cameraX;
      const w = s.life > 18 ? 3 : 2;
      ctx.strokeStyle = s.color; ctx.lineWidth = w; ctx.lineCap = 'round';
      ctx.globalAlpha = Math.min(1, s.life / 12);
      ctx.beginPath(); ctx.moveTo(sx, s.y); ctx.lineTo(sx - s.vx * 2.2, s.y - s.vy * 2.2); ctx.stroke();
      if (s.life > 20) { ctx.fillStyle = '#ffffff'; ctx.fillRect(sx - 1, s.y - 1, 2, 2); }
      if (s.life <= 0) sparks.splice(i, 1);
    }
    // shockwave rings on big hits
    for (let i = rings.length - 1; i >= 0; i--) {
      const r = rings[i];
      r.r += 4.5; r.life--;
      ctx.globalAlpha = r.life / 16;
      ctx.strokeStyle = r.color; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.ellipse(r.x - cameraX, r.y, r.r, r.r * 0.55, 0, 0, Math.PI * 2); ctx.stroke();
      if (r.life <= 0) rings.splice(i, 1);
    }
    ctx.restore();
  }

  // white impact flash on big slams / explosions
  function drawScreenFx() {
    if (shakeTimer >= 12 && shakeTimer > lastShake) flash = Math.max(flash, shakeTimer >= 18 ? 0.42 : 0.26);
    lastShake = shakeTimer;
    if (flash > 0.01) {
      ctx.fillStyle = `rgba(255, 240, 255, ${flash})`;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      flash *= 0.72;
    }
  }

  return { fireBall, spawn, apply, drawPowerup, drawDroppedLimb, drawHeldItem, drawItemSprite, drawFlame, drawTNT, drawSparks, drawScreenFx, rings, NEW_TYPES };
})();

// Wrap addSparks so big bursts also throw a shockwave ring
(function () {
  const baseAddSparks = addSparks;
  // eslint-disable-next-line no-func-assign
  addSparks = function (x, y, color = '#ffd740', count = 14) {
    baseAddSparks(x, y, color, count);
    if (count >= 20) window.Game.Items.rings.push({ x, y: y + 20, r: 8, life: 16, color });
  };
})();

// =========================================================
// PROPS.JS - BREAKABLE SCENERY OBJECTS
// Arcade cabinets, crates, vending machines, oil drums, newspaper boxes,
// server racks... Solid, smashable, and they drop goodies.
// Load AFTER game.js.
// =========================================================

window.Game.Props = (function () {
  let props = [];
  let debris = [];

  // w = footprint width, h = height, hp, drops = what falls out
  const TYPES = {
    arcade:  { w: 38, h: 78, hp: 45, drops: ['scrapCoin', 'scrapCoin', 'scrapCoin'], color: '#7c4dff' },
    vending: { w: 42, h: 80, hp: 50, drops: ['sodaCan', 'sodaCan'], color: '#ff1744' },
    crate:   { w: 36, h: 36, hp: 22, drops: ['random'], color: '#a1887f' },
    drum:    { w: 26, h: 40, hp: 18, drops: ['energyCell'], dropChance: 0.5, color: '#00c853' },
    newsbox: { w: 24, h: 40, hp: 14, drops: ['scrapCoin'], color: '#2979ff' },
    server:  { w: 34, h: 72, hp: 40, drops: ['energyCell', 'scrapCoin'], color: '#00e5ff' },
    toolcart:{ w: 40, h: 36, hp: 20, drops: ['random'], dropChance: 0.6, color: '#ffab00' },
    cone:    { w: 20, h: 26, hp: 6,  drops: ['scrapCoin'], dropChance: 0.3, color: '#ff6d00' },
    barrier: { w: 52, h: 30, hp: 26, drops: ['random'], dropChance: 0.5, color: '#ffd740' },
    crtstack:{ w: 40, h: 64, hp: 34, drops: ['scrapCoin', 'energyCell'], color: '#b388ff' },
    iceblock:{ w: 38, h: 40, hp: 24, drops: ['random'], dropChance: 0.7, color: '#80d8ff' }
  };

  const STAGE_SETS = [
    ['arcade', 'vending', 'crate', 'newsbox', 'crate', 'arcade', 'vending', 'crate', 'newsbox'],
    ['drum', 'crate', 'toolcart', 'drum', 'crate', 'drum', 'toolcart', 'crate', 'drum'],
    ['server', 'crate', 'arcade', 'server', 'crate', 'server', 'arcade', 'crate', 'server'],
    ['cone', 'barrier', 'cone', 'newsbox', 'barrier', 'cone', 'vending', 'cone', 'barrier'],          // neon highway
    ['arcade', 'crtstack', 'arcade', 'arcade', 'crtstack', 'arcade', 'crate', 'crtstack', 'arcade'],   // arcade graveyard
    ['iceblock', 'crate', 'iceblock', 'server', 'iceblock', 'drum', 'iceblock', 'crate', 'iceblock'],  // ice moon base
    ['crate', 'drum', 'toolcart', 'crate', 'server', 'drum', 'crate', 'toolcart', 'drum'],              // robot factory
    ['crate', 'drum', 'toolcart', 'crate', 'server', 'drum', 'crate', 'toolcart', 'drum'],              // cortex core (uses the factory set)
    ['iceblock', 'crate', 'iceblock', 'drum', 'iceblock', 'crate', 'iceblock', 'drum', 'iceblock']     // whiteout ridge
  ];

  function blocked(x, y) {
    if (pitGaps.some(g => x > g.x - 90 && x < g.x + g.w + 70)) return true;
    if (floorTraps.some(tr => Math.abs(tr.x - x) < 70 && Math.abs(tr.y - y) < 50)) return true;
    if (barrels.some(b => Math.abs(b.x - x) < 60 && Math.abs(b.y - y) < 40)) return true;
    return false;
  }

  function setup(stage, isPractice) {
    props = []; debris = [];
    const set = STAGE_SETS[stage] || STAGE_SETS[0];
    const width = isPractice ? 1400 : (typeof levelWidth === 'number' && levelWidth > 1400 ? levelWidth : 3840);
    const count = isPractice ? 4 : Math.round(set.length * width / 2880);
    let seed = 1234 + (typeof wave === 'number' ? wave : 1) * 97;
    const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    for (let i = 0; i < count; i++) {
      const kind = set[i % set.length];
      for (let tries = 0; tries < 12; tries++) {
        const x = 300 + (i + rnd() * 0.8) * ((width - 420) / count);
        // tall things sit at the back (near the wall), small things anywhere
        const tall = TYPES[kind].h > 60;
        const y = tall ? 262 + rnd() * 40 : 280 + rnd() * 200;
        if (!blocked(x, y) && !props.some(p => Math.hypot(p.x - x, p.y - y) < 80)) {
          props.push({ kind, x, y, hp: TYPES[kind].hp, maxHp: TYPES[kind].hp, flash: 0, wobble: 0, seed: Math.floor(rnd() * 999) });
          break;
        }
      }
    }
  }

  function spawnDebris(p) {
    const T = TYPES[p.kind];
    const n = 14 + Math.floor(T.h / 6);
    for (let i = 0; i < n; i++) {
      debris.push({
        x: p.x + (Math.random() - 0.5) * T.w, y: p.y, z: Math.random() * T.h,
        vx: (Math.random() - 0.5) * 7, vy: (Math.random() - 0.5) * 2.5, vz: 3 + Math.random() * 7,
        rot: Math.random() * 6, vr: (Math.random() - 0.5) * 0.4,
        w: 4 + Math.random() * 9, h: 3 + Math.random() * 6,
        color: i % 4 === 0 ? '#ffffff' : (i % 3 === 0 ? '#1a1030' : T.color), life: 90 + Math.random() * 60
      });
    }
  }

  function dropItems(p) {
    const T = TYPES[p.kind];
    if (T.dropChance && Math.random() > T.dropChance) return;
    T.drops.forEach((id, i) => {
      const x = p.x + (i - (T.drops.length - 1) / 2) * 26;
      if (id === 'random') { if (typeof maybeSpawnPowerup === 'function') { const before = powerups.length; maybeSpawnPowerup(x, p.y + 6); if (powerups.length === before) window.Game.Items.spawn('scrapCoin', x, p.y + 6); } }
      else window.Game.Items.spawn(id, x, p.y + 6);
    });
  }

  function damage(p, dmg, attacker, dir = 1) {
    if (p.hp <= 0) return;
    p.hp -= dmg;
    p.flash = 6; p.wobble = 10 * dir;
    addSparks(p.x, p.y - TYPES[p.kind].h * 0.5, '#ffffff', 6);
    if (p.hp <= 0) {
      window.Game.Sound.slam();
      shakeTimer = Math.max(shakeTimer, 8);
      spawnDebris(p);
      addSparks(p.x, p.y - TYPES[p.kind].h * 0.5, TYPES[p.kind].color, 26);
      const label = { arcade: 'GAME OVER, CABINET!', vending: 'OUT OF ORDER!', crate: 'SMASH!', drum: 'CRUNCH!', newsbox: 'EXTRA! EXTRA!', server: 'SYSTEM CRASH!', toolcart: 'TOOLS EVERYWHERE!', cone: 'BONK!', barrier: 'ROADWORK RUINED!', crtstack: 'NO SIGNAL!', iceblock: 'SHATTER!' }[p.kind];
      addPopup(p.x, p.y - TYPES[p.kind].h - 20, label, '#ffd740');
      teamScore += 50;
      if (attacker && attacker.isSquad) attacker.points = (attacker.points || 0) + 50;
      dropItems(p);
    } else {
      window.Game.Sound.hit();
    }
  }

  // melee arc in front of an attacker
  function hitArc(attacker, reach, dmg) {
    props.forEach(p => {
      if (p.hp <= 0) return;
      const dx = p.x - attacker.x;
      const half = TYPES[p.kind].w / 2;
      const inFront = attacker.facing === 1 ? (dx >= -half && dx <= reach + half) : (dx <= half && dx >= -reach - half);
      if (inFront && Math.abs(p.y - attacker.y) <= 40) damage(p, dmg, attacker, attacker.facing);
    });
    props = props.filter(p => p.hp > 0);
  }

  // point hit (projectiles, thrown bodies). y is the ground y, h is height above ground.
  function hitPoint(x, groundY, height, dmg, owner) {
    for (const p of props) {
      const T = TYPES[p.kind];
      if (p.hp > 0 && Math.abs(p.x - x) < T.w / 2 + 10 && Math.abs(p.y - groundY) < 26 && height < T.h + 10) {
        damage(p, dmg, owner, Math.sign(p.x - x) || 1);
        props = props.filter(q => q.hp > 0);
        return true;
      }
    }
    return false;
  }

  // keep fighters from walking through props
  function collide(fighters) {
    fighters.forEach(f => {
      if (!f || f.hp <= 0 || (f.z || 0) > 18) return;
      props.forEach(p => {
        const hw = TYPES[p.kind].w / 2 + 12, hd = 12;
        const dx = f.x - p.x, dy = f.y - p.y;
        if (Math.abs(dx) < hw && Math.abs(dy) < hd) {
          const px = hw - Math.abs(dx), py = hd - Math.abs(dy);
          if (py < px) f.y = p.y + Math.sign(dy || 1) * hd;
          else f.x = p.x + Math.sign(dx || 1) * hw;
        }
      });
    });
  }

  // ---------------- drawing ----------------
  function drawProp(p, time) {
    const T = TYPES[p.kind];
    const sx = p.x - cameraX;
    if (sx < -80 || sx > canvas.width + 80) return;
    if (p.flash > 0) p.flash--;
    if (p.wobble) p.wobble *= -0.75, Math.abs(p.wobble) < 0.3 && (p.wobble = 0);
    const dmgRatio = p.hp / p.maxHp;

    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.beginPath(); ctx.ellipse(sx, p.y, T.w * 0.7, 8, 0, 0, Math.PI * 2); ctx.fill();

    ctx.save();
    ctx.translate(sx, p.y);
    ctx.rotate(p.wobble * 0.008);
    const W = T.w, H = T.h, L = -W / 2;
    const white = p.flash > 0;

    if (p.kind === 'arcade') {
      ctx.fillStyle = white ? '#fff' : '#1c1240'; ctx.strokeStyle = '#7c4dff'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(L, 0); ctx.lineTo(L, -H); ctx.lineTo(L + W, -H); ctx.lineTo(L + W, -H * 0.45); ctx.lineTo(L + W - 6, -H * 0.38); ctx.lineTo(L + W, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
      // marquee
      ctx.fillStyle = '#ff4081'; ctx.fillRect(L + 3, -H + 3, W - 6, 11);
      ctx.fillStyle = '#fff'; ctx.font = 'bold 8px monospace'; ctx.textAlign = 'center'; ctx.fillText('BLAST', 0, -H + 11);
      // screen with a tiny game playing
      const sy = -H + 18;
      ctx.fillStyle = dmgRatio < 0.5 && Math.random() > 0.6 ? '#9e9e9e' : '#061a12'; ctx.fillRect(L + 5, sy, W - 10, 24);
      if (dmgRatio >= 0.5 || Math.random() > 0.4) {
        const fr = Math.floor(time / 140 + p.seed);
        ctx.fillStyle = '#00e676'; ctx.fillRect(L + 8 + (fr % 6) * 3.5, sy + 16, 5, 4);
        ctx.fillStyle = '#ff1744';
        for (let k = 0; k < 4; k++) ctx.fillRect(L + 9 + k * 6, sy + 4 + ((fr + k) % 3), 4, 3);
        ctx.fillStyle = '#ffd740'; ctx.fillRect(L + 10 + ((fr * 2) % 18), sy + 10 - (fr % 4) * 2, 1, 3);
      }
      // control panel
      ctx.fillStyle = '#2d1b69'; ctx.fillRect(L + 2, -H * 0.45, W - 6, 7);
      ctx.fillStyle = '#ff1744'; ctx.beginPath(); ctx.arc(L + 10, -H * 0.45 - 1, 3, 0, 7); ctx.fill();
      ctx.fillStyle = '#00e5ff'; ctx.beginPath(); ctx.arc(L + 20, -H * 0.45 + 2, 2.5, 0, 7); ctx.arc(L + 27, -H * 0.45 + 2, 2.5, 0, 7); ctx.fill();
      ctx.fillStyle = '#ffd740'; ctx.fillRect(-4, -16, 8, 5);
      ctx.strokeStyle = 'rgba(124,77,255,0.5)'; ctx.beginPath(); ctx.moveTo(L + 4, -24); ctx.lineTo(L + W - 4, -24); ctx.stroke();
    } else if (p.kind === 'vending') {
      ctx.fillStyle = white ? '#fff' : '#b71c1c'; ctx.strokeStyle = '#ff8a80'; ctx.lineWidth = 2;
      ctx.fillRect(L, -H, W, H); ctx.strokeRect(L, -H, W, H);
      ctx.fillStyle = '#fff'; ctx.font = 'bold 9px monospace'; ctx.textAlign = 'center'; ctx.fillText('COLA', -4, -H + 12);
      const lit = dmgRatio > 0.4 || Math.random() > 0.5;
      ctx.fillStyle = lit ? 'rgba(178, 235, 242, 0.85)' : '#263238'; ctx.fillRect(L + 4, -H + 16, W - 16, H - 36);
      const cans = ['#ff1744', '#00e5ff', '#ffd740', '#00e676'];
      for (let r = 0; r < 4; r++) for (let c = 0; c < 3; c++) { ctx.fillStyle = cans[(r + c) % 4]; ctx.fillRect(L + 7 + c * 8, -H + 20 + r * 11, 5, 8); }
      ctx.fillStyle = '#212121'; ctx.fillRect(L + W - 10, -H + 20, 6, 14); ctx.fillRect(L + 6, -16, W - 18, 9);
      ctx.fillStyle = Math.floor(time / 300) % 2 ? '#00e676' : '#1b5e20'; ctx.fillRect(L + W - 9, -H + 38, 4, 4);
    } else if (p.kind === 'crate') {
      ctx.fillStyle = white ? '#fff' : '#6d4c41'; ctx.strokeStyle = '#d7ccc8'; ctx.lineWidth = 2;
      ctx.fillRect(L, -H, W, H); ctx.strokeRect(L, -H, W, H);
      ctx.strokeStyle = '#4e342e'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(L + 3, -3); ctx.lineTo(L + W - 3, -H + 3); ctx.moveTo(L + 3, -H + 3); ctx.lineTo(L + W - 3, -3); ctx.stroke();
      ctx.fillStyle = '#ffd740'; ctx.font = 'bold 9px monospace'; ctx.textAlign = 'center'; ctx.fillText('?', 0, -H / 2 + 4);
      ctx.strokeStyle = '#8d6e63'; ctx.lineWidth = 1; ctx.strokeRect(L + 4, -H + 4, W - 8, H - 8);
    } else if (p.kind === 'drum') {
      const g = ctx.createLinearGradient(L, 0, L + W, 0);
      g.addColorStop(0, '#1b5e20'); g.addColorStop(0.4, '#43a047'); g.addColorStop(1, '#0d3311');
      ctx.fillStyle = white ? '#fff' : g; ctx.fillRect(L, -H, W, H);
      ctx.fillStyle = '#2e7d32'; ctx.beginPath(); ctx.ellipse(0, -H, W / 2, 4, 0, 0, 7); ctx.fill();
      ctx.strokeStyle = '#a5d6a7'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(L, -H * 0.33); ctx.lineTo(L + W, -H * 0.33); ctx.moveTo(L, -H * 0.66); ctx.lineTo(L + W, -H * 0.66); ctx.stroke();
      ctx.fillStyle = '#ffd740'; ctx.beginPath(); ctx.moveTo(0, -H * 0.6); ctx.lineTo(6, -H * 0.4); ctx.lineTo(-6, -H * 0.4); ctx.fill();
      ctx.fillStyle = '#000'; ctx.fillRect(-1, -H * 0.56, 2, 6);
    } else if (p.kind === 'newsbox') {
      ctx.fillStyle = white ? '#fff' : '#1565c0'; ctx.strokeStyle = '#90caf9'; ctx.lineWidth = 2;
      ctx.fillRect(L, -H, W, H - 8); ctx.strokeRect(L, -H, W, H - 8);
      ctx.fillStyle = '#eeeeee'; ctx.fillRect(L + 3, -H + 5, W - 6, 13);
      ctx.fillStyle = '#212121'; ctx.font = 'bold 6px monospace'; ctx.textAlign = 'center'; ctx.fillText('ROBOT', 0, -H + 11); ctx.fillText('RIOT!', 0, -H + 17);
      ctx.fillStyle = '#0d47a1'; ctx.fillRect(L + 3, -8, 3, 8); ctx.fillRect(L + W - 6, -8, 3, 8);
    } else if (p.kind === 'server') {
      ctx.fillStyle = white ? '#fff' : '#101626'; ctx.strokeStyle = '#00e5ff'; ctx.lineWidth = 2;
      ctx.fillRect(L, -H, W, H); ctx.strokeRect(L, -H, W, H);
      for (let r = 0; r < 7; r++) {
        ctx.fillStyle = '#1c2540'; ctx.fillRect(L + 3, -H + 4 + r * 9.5, W - 6, 7);
        for (let k = 0; k < 4; k++) {
          const on = Math.sin(time * 0.02 * (1 + k * 0.3) + r * 1.7 + p.seed) > (dmgRatio < 0.5 ? 0.6 : 0);
          ctx.fillStyle = on ? (k === 3 ? '#ff1744' : '#00e676') : '#0b2a1a';
          ctx.fillRect(L + 6 + k * 5, -H + 6 + r * 9.5, 3, 3);
        }
      }
      if (dmgRatio < 0.5 && Math.random() > 0.7) addSparks(p.x + (Math.random() - 0.5) * W, p.y - Math.random() * H, '#80d8ff', 1);
    } else if (p.kind === 'toolcart') {
      ctx.fillStyle = white ? '#fff' : '#e65100'; ctx.strokeStyle = '#ffcc80'; ctx.lineWidth = 2;
      ctx.fillRect(L, -H + 4, W, H - 12); ctx.strokeRect(L, -H + 4, W, H - 12);
      ctx.fillStyle = '#bf360c'; ctx.fillRect(L + 3, -H + 12, W - 6, 6); ctx.fillRect(L + 3, -H + 22, W - 6, 6);
      ctx.fillStyle = '#9e9e9e'; ctx.fillRect(L + 6, -H - 2, 16, 4); ctx.fillRect(L + 24, -H - 5, 3, 10);
      ctx.fillStyle = '#212121'; ctx.beginPath(); ctx.arc(L + 7, -3, 4, 0, 7); ctx.arc(L + W - 7, -3, 4, 0, 7); ctx.fill();
    }

    else if (p.kind === 'cone') {
      ctx.fillStyle = white ? '#fff' : '#ff6d00';
      ctx.beginPath(); ctx.moveTo(-3, -H); ctx.lineTo(3, -H); ctx.lineTo(9, -4); ctx.lineTo(-9, -4); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.fillRect(-5, -H * 0.62, 10, 4); ctx.fillRect(-7, -H * 0.35, 14, 3);
      ctx.fillStyle = '#212121'; ctx.fillRect(-11, -4, 22, 4);
    } else if (p.kind === 'barrier') {
      ctx.fillStyle = '#424242'; ctx.fillRect(L + 4, -H, 4, H); ctx.fillRect(L + W - 8, -H, 4, H);
      ctx.save(); ctx.beginPath(); ctx.rect(L, -H, W, 12); ctx.clip();
      ctx.fillStyle = white ? '#fff' : '#ffd740'; ctx.fillRect(L, -H, W, 12);
      ctx.fillStyle = '#ff1744'; for (let k = -12; k < W; k += 12) { ctx.beginPath(); ctx.moveTo(L + k, -H + 12); ctx.lineTo(L + k + 6, -H); ctx.lineTo(L + k + 12, -H); ctx.lineTo(L + k + 6, -H + 12); ctx.fill(); }
      ctx.restore();
      ctx.fillStyle = Math.floor(time / 250 + p.seed) % 2 ? '#ff9100' : '#5d2a00';
      ctx.beginPath(); ctx.arc(L + 6, -H - 4, 4, 0, 7); ctx.arc(L + W - 6, -H - 4, 4, 0, 7); ctx.fill();
    } else if (p.kind === 'crtstack') {
      for (let k = 0; k < 3; k++) {
        const w = W - k * 6, h = 20, y = -h * (k + 1) - 2 * k, x = -w / 2 + (k === 1 ? 3 : 0);
        ctx.fillStyle = white ? '#fff' : '#3e2f5b'; ctx.strokeStyle = '#b388ff'; ctx.lineWidth = 1.5;
        ctx.fillRect(x, y, w, h); ctx.strokeRect(x, y, w, h);
        const on = Math.sin(time * 0.01 + k * 2 + p.seed) > -0.3 && dmgRatio > 0.3;
        ctx.fillStyle = on ? (k === 1 ? '#00e676' : (Math.random() > 0.5 ? '#9e9e9e' : '#e0e0e0')) : '#12081f';
        ctx.fillRect(x + 4, y + 3, w - 14, h - 6);
        if (on && k === 1) { ctx.fillStyle = '#003300'; ctx.font = 'bold 6px monospace'; ctx.textAlign = 'center'; ctx.fillText('GAME OVER', x + (w - 10) / 2 + 2, y + 12); }
        ctx.fillStyle = '#ffd740'; ctx.fillRect(x + w - 8, y + 5, 3, 3);
      }
    } else if (p.kind === 'iceblock') {
      const g = ctx.createLinearGradient(L, -H, L + W, 0);
      g.addColorStop(0, 'rgba(225,245,254,0.95)'); g.addColorStop(0.5, 'rgba(128,216,255,0.75)'); g.addColorStop(1, 'rgba(41,121,255,0.8)');
      ctx.fillStyle = white ? '#fff' : g; ctx.strokeStyle = '#e1f5fe'; ctx.lineWidth = 2;
      ctx.fillRect(L, -H, W, H); ctx.strokeRect(L, -H, W, H);
      ctx.fillStyle = 'rgba(255,255,255,0.7)'; ctx.fillRect(L + 4, -H + 4, 5, H - 12); ctx.fillRect(L + 4, -H + 4, W - 12, 4);
      ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.fillRect(-6, -H * 0.6, 12, 14); // something frozen inside
      ctx.fillStyle = '#ff4081'; ctx.fillRect(-2, -H * 0.55, 4, 4);
    }

    // cracks when damaged
    if (dmgRatio < 0.6) {
      ctx.strokeStyle = 'rgba(0,0,0,0.7)'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(L + W * 0.3, -H * 0.8); ctx.lineTo(L + W * 0.45, -H * 0.6); ctx.lineTo(L + W * 0.35, -H * 0.45);
      if (dmgRatio < 0.3) { ctx.moveTo(L + W * 0.7, -H * 0.3); ctx.lineTo(L + W * 0.55, -H * 0.2); ctx.lineTo(L + W * 0.62, -H * 0.05); }
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawDebris() {
    for (let i = debris.length - 1; i >= 0; i--) {
      const d = debris[i];
      d.x += d.vx; d.y += d.vy; d.z += d.vz; d.vz -= 0.55; d.rot += d.vr; d.life--;
      if (d.z <= 0) { d.z = 0; d.vz *= -0.35; d.vx *= 0.7; d.vy *= 0.7; d.vr *= 0.6; }
      const sx = d.x - cameraX;
      ctx.save(); ctx.globalAlpha = Math.min(1, d.life / 30);
      ctx.translate(sx, d.y - d.z); ctx.rotate(d.rot);
      ctx.fillStyle = d.color; ctx.fillRect(-d.w / 2, -d.h / 2, d.w, d.h);
      ctx.restore();
      if (d.life <= 0) debris.splice(i, 1);
    }
  }

  function reset() { props = []; debris = []; }
  function spawn(kind, x, y) {
    if (!TYPES[kind]) return null;
    const p = { kind, x, y, hp: TYPES[kind].hp, maxHp: TYPES[kind].hp, flash: 0, wobble: 0, seed: Math.floor(Math.random() * 999) };
    props.push(p);
    addSparks(x, y - 20, '#ffd740', 16);
    return p;
  }

  return {
    setup, hitArc, reset, spawn, hitPoint, collide, drawProp, drawDebris,
    list: () => props
  };
})();

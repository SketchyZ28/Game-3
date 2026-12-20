// =========================================================
// MOVELIST.JS - SPECIAL MOVES CHEAT SHEET
// Hangar "MOVES" button: every combo special, which parts unlock it,
// what it does, a robot preview, and one-tap EQUIP buttons for P1-P4.
// Load AFTER specials.js and records.js (uses the .robotSnap previews).
// =========================================================

window.Game.MoveList = (function () {
  // req = the parts that unlock it; any part not listed can be anything
  const MOVES = [
    { id: 'buzzsaw',    req: { armId: 'saw', legId: 'zoomies' },              power: 4, kind: 'SPIN',   text: 'Spin into a whirling saw tornado that drags enemies along and shreds them over and over.' },
    { id: 'axel',       req: { armId: 'saw', legId: 'iceSkates' },            power: 4, kind: 'AREA',   text: 'Three spinning jumps, each one throwing a ring of ice shards in every direction.' },
    { id: 'afterburn',  req: { armId: 'flamethrower', legId: 'hover' },       power: 4, kind: 'SLAM',   text: 'Blast into the air, then rocket down diagonally and explode on landing.' },
    { id: 'novabeam',  req: { armId: 'laserBlaster', headId: 'visor' },      power: 5, kind: 'BEAM',   text: 'Charge up, then fire a huge laser across the whole screen. Hits everyone in your lane.' },
    { id: 'quake',      req: { armId: 'crystalBlade', legId: 'mechWalkers' }, power: 4, kind: 'WAVE',   text: 'Leap and stomp. Two crystal shockwaves race along the ground both ways.' },
    { id: 'meteor',     req: { armId: 'crystalBlade', legId: 'jetBoots' },    power: 5, kind: 'SLAM',   text: 'Rocket straight up, then crash down like a meteor. Big blast, knocks everyone flat.' },
    { id: 'starstorm',  req: { armId: 'novaWand', headId: 'beanie' },           power: 5, kind: 'RAIN',   text: '14 stars rain down from the sky and home in on enemies. Works from anywhere.' },
    { id: 'disco',      req: { armId: 'novaWand', legId: 'rollerSkates' },     power: 3, kind: 'CHARGE', text: 'Roller-disco charge that knocks enemies down and leaves a trail of stars behind you.' },
    { id: 'bouncebomb', req: { armId: 'balloonGun', legId: 'slime' },         power: 3, kind: 'BOMBS',  text: 'Lob 5 bouncy balloon bombs that hop along the floor 3 times each.' },
    { id: 'tankram',    req: { torsoId: 'colossus', legId: 'heavyTreads' },   power: 4, kind: 'CHARGE', text: 'Full-speed tank charge. Plows through everyone in the way and flattens them.' },
    { id: 'meltdown',   req: { torsoId: 'bunker', headId: 'cube' },         power: 5, kind: 'BOOM',   text: 'Your core overloads... flash, then a giant explosion all around you. Strongest blast in the game.' }
  ];
  const BASIC = [
    { arm: 'saw',          id: 'sawspin',        text: 'A short spinning saw attack.' },
    { arm: 'flamethrower', id: 'flamering',      text: 'A ring of fire bursts out around you.' },
    { arm: 'laserBlaster', id: 'laserfan',       text: 'Fires 5 lasers in a fan.' },
    { arm: 'crystalBlade', id: 'crystaldash',    text: 'A super-fast slashing dash.' },
    { arm: 'novaWand',      id: 'starshower',     text: '7 stars rain down on enemies.' },
    { arm: 'balloonGun',   id: 'balloonbarrage', text: '3 bouncy balloon bombs.' },
    { arm: 'ripped',       id: 'headrocket',     text: 'No arm? Your head becomes a rocket!' }
  ];
  // ---------- every other move in the game (the MOVES LIST tab) ----------
  // how: [action, ...] button names get swapped for this player's real buttons; plain text stays as-is
  const ALL = [
    { g: 'BASICS', c: '#00e5ff', list: [
      { n: 'WALK / RUN', how: 'Stick a little = walk · all the way = run', t: 'On a phone: tilt (or thumb on the left half).' },
      { n: '4-HIT COMBO', how: '[attack] [attack] [attack] [attack]', t: 'The 3rd hit is a kick, the 4th is a COMBO FINISHER that launches them.' },
      { n: 'KICK', how: '[kick]', t: 'A quick kick.' },
      { n: 'FLYING KICK', how: '[jump] then [attack] or [kick]', t: 'Kick in mid-air and shoot forward.' },
      { n: 'DASH BLITZ', how: '[dash] then [attack]', t: 'Hit while dashing: 40% extra damage.' },
      { n: 'SWEEP TRIP', how: 'hold [crouch] + [attack]', t: 'Low sweep that knocks them off their feet.' },
      { n: 'SOMERSAULT', how: '[somersault]', t: 'Flip past danger - you can\'t be hit for a moment.' }
    ] },
    { g: 'GRABS & RIPS', c: '#ff4081', list: [
      { n: 'LIFT', how: '[grab] (stick still)', t: 'Pick an enemy up over your head.' },
      { n: 'SEISMIC BODY SLAM', how: 'lift, then [grab]', t: 'Rips a limb off a robot under half health - otherwise LOOSENS one (the next slam pops it).' },
      { n: 'OVERHEAD THROW', how: 'lift, then [jump]', t: 'Throw them across the floor.' },
      { n: 'ARM RIP', how: 'foe behind you: push AWAY + [grab]', t: 'Grab the arm, turn, brace your butt against them... POP. Takes a while - get hit and they break free.' },
      { n: 'LEG RIP', how: 'foe in front: push INTO them + [grab]', t: 'Toe stomp, grab the torso, heave it off the legs. The torso flops to the floor.' },
      { n: 'ANKLE RIP', how: 'no legs? crawl up + [grab]', t: 'Rip their legs off from the floor.' },
      { n: 'REVIVE', how: '[grab] next to a downed teammate', t: 'Back up with half health.' }
    ] },
    { g: 'HEAD MOUNTS & ESCAPES', c: '#76ff03', list: [
      { n: 'HEAD MOUNT', how: '[jump] and land on an enemy\'s head', t: 'Ride them and drain their health.' },
      { n: 'SOMERSAULT PILE-DRIVER', how: 'someone on YOUR head? [somersault]', t: 'Spike them into the floor and rip their legs off.' },
      { n: 'SHAKE OFF', how: 'no legs + a rider on your back: mash [attack] / [jump]', t: 'Throw them off.' },
      { n: 'MAGNET ESCAPE', how: 'mash [jump]', t: 'Break free of a floor magnet.' }
    ] },
    { g: 'TRICKS & SECRETS', c: '#ffd740', list: [
      { n: 'MOONWALK', how: '[moonwalk] (on / off)', t: 'Walk one way while facing the other. Smooth.' },
      { n: 'BICYCLE KICK', how: 'while moonwalking: [kick]', t: 'Backwards bicycle kick: 45% extra damage.' },
      { n: 'SQUAD OVERDRIVE', how: 'squad meter full: [overdrive]', t: 'The whole squad powers up for a while.' },
      { n: 'SPECIAL MOVE', how: 'special meter full: [special]', t: 'Your parts decide which one - see the SPECIAL MOVES tab.' },
      { n: 'ULTIMATE', how: 'Stadium Battle: smash the OVERDRIVE CORE, then [special]', t: 'A huge anime cut-in finisher.' }
    ] },
    { g: 'ITEMS & PARTS', c: '#b388ff', list: [
      { n: 'TNT & CRATES', how: '[grab] to pick up · [jump] to toss · [grab] to set down', t: 'Thrown TNT explodes. Fire sets oil slicks alight too.' },
      { n: 'PARTS MENU', how: '[parts], then the D-pad', t: 'Pick up, equip, put down or THROW parts (a thrown part explodes).' }
    ] },
    { g: 'DIRTBIKE', c: '#ff9100', list: [
      { n: 'GAS / BRAKE', how: '[kick] or [special] = gas · [grab] or [somersault] = brake', t: 'On a phone: the GAS and BRAKE buttons.' },
      { n: 'LEAN', how: 'stick forward / back (phone: tilt)', t: 'Lean forward to keep the front down, back to float it. Land on the downslopes.' },
      { n: '12 O\'CLOCK', how: 'wheelie + feather the brake', t: 'Hold it straight up.' },
      { n: 'CHECKPOINT', how: '[jump]', t: 'Back to the last checkpoint.' }
    ] }
  ];
  function btnName(a) {
    const I = window.Game.Input; if (!I || !I.cfg) return a.toUpperCase();
    const c = I.cfg()[0], pad = (I.padName(c.pad[a]) || '').replace(/\s*\(\d+\)$/, ''), key = c.keys[a] ? I.keyLabel(c.keys[a]) : '';
    const touch = { attack: 'ATTACK', kick: 'KICK', jump: 'JUMP', grab: 'GRAB', special: 'SPECIAL', dash: 'DASH', somersault: 'FLIP', overdrive: 'OVERDRIVE', moonwalk: 'MOONWALK', pause: 'PAUSE' }[a];
    return { pad, key, touch };
  }
  const ACT_COL = { attack: '#00e5ff', kick: '#76ff03', jump: '#ffd740', grab: '#ff4081', special: '#b388ff', dash: '#ff9100', crouch: '#9fb0c8', somersault: '#9fb0c8', moonwalk: '#ff4081', overdrive: '#ffd740', parts: '#9fb0c8' };
  const fmtHow = how => how.replace(/\[(\w+)\]/g, (m, a) => `<span class="btn" style="--b:${ACT_COL[a] || '#fff'}">${a.toUpperCase()}</span>`);
  function movesHtml() {
    const acts = ['attack', 'kick', 'jump', 'grab', 'special', 'dash', 'crouch', 'somersault', 'parts', 'overdrive', 'moonwalk'];
    const legend = acts.map(a => { const b = btnName(a); return `<div class="lg"><span class="btn" style="--b:${ACT_COL[a]}">${a.toUpperCase()}</span><span>🎮 ${b.pad || '-'}</span><span>⌨ ${b.key || '-'}</span>${b.touch ? `<span>📱 ${b.touch}</span>` : ''}</div>`; }).join('');
    const groups = ALL.map(G => `<div class="mvGroup" style="--c:${G.c}"><h4>${G.g}</h4>${G.list.map(m => `<div class="mvRow"><b>${m.n}</b><span class="how">${fmtHow(m.how)}</span><span class="tx">${m.t}</span></div>`).join('')}</div>`).join('');
    return `<div class="legend">${legend}</div><div class="mvCols">${groups}</div>`;
  }
  let tab = 'moves';

  const LIST = { headId: 'heads', armId: 'arms', torsoId: 'torsos', legId: 'legs' };
  const LABEL = { headId: 'HEAD', armId: 'ARM', torsoId: 'BODY', legId: 'LEGS' };
  const BASE = { headId: 'visor', armId: 'saw', torsoId: 'synth', legId: 'cyber' };
  const cat = () => window.Game.Catalog;
  const partName = (k, id) => { const it = cat()[LIST[k]].find(x => x.id === id); return it ? it.name : id; };
  const special = id => window.Game.Specials.COMBOS.find(c => c.id === id) || Object.values(window.Game.Specials.ARM_DEFAULTS).find(a => a.id === id);
  const slotParts = s => ({ headId: cat().heads[s.headIdx].id, armId: cat().arms[s.armIdx].id, torsoId: cat().torsos[s.torsoIdx].id, legId: cat().legs[s.legIdx].id });
  const describe = p => window.Game.Specials.describe(p);

  // a build that shows off the move without accidentally unlocking a different one
  function demoParts(m) {
    const p = { ...BASE, ...m.req };
    if (describe(p).id !== m.id) for (const a of cat().arms) { p.armId = a.id; if (describe({ ...p, ...m.req }).id === m.id) break; }
    return { ...p, ...m.req };
  }

  function equip(slotIdx, m) {
    const s = window.Game.SquadSlots[slotIdx];
    Object.keys(m.req).forEach(k => { s[k.replace('Id', 'Idx')] = cat()[LIST[k]].findIndex(x => x.id === m.req[k]); });
    // if some other combo wins with the leftover parts, swap the free parts until this one shows
    if (describe(slotParts(s)).id !== m.id) {
      for (const k of ['armId', 'legId', 'headId', 'torsoId']) {
        if (m.req[k]) continue;
        const list = cat()[LIST[k]];
        const i = list.findIndex(x => describe({ ...slotParts(s), [k]: x.id }).id === m.id);
        if (i >= 0) { s[k.replace('Id', 'Idx')] = i; break; }
      }
    }
    if (typeof renderHangarCards === 'function') renderHangarCards();
    window.Game.Sound.powerup && window.Game.Sound.powerup();
    render();
  }

  function css() {
    if (document.getElementById('movesCss')) return;
    const st = document.createElement('style'); st.id = 'movesCss';
    st.textContent = `
      #movesModal { display:none; position:absolute; inset:2% 3%; z-index:46; background:linear-gradient(180deg, rgba(14,8,34,0.98), rgba(5,3,13,0.98)); border:2px solid #ff4fd8;
        padding:10px 16px; color:#fff; font-family:'Courier New', monospace; flex-direction:column; gap:8px; overflow:auto; }
      #movesModal .tabs { display:flex; gap:8px; justify-content:center; }
      #movesModal .tabs button { padding:6px 16px; font-size:13px; }
      #movesModal .tabs button.on { background:#ff4fd8; color:#05030d; }
      #movesModal .legend { display:flex; flex-wrap:wrap; gap:6px 14px; justify-content:center; font-size:11px; color:#c9c2e8; background:rgba(255,255,255,0.04); padding:6px 8px; border-radius:6px; }
      #movesModal .legend .lg { display:flex; gap:6px; align-items:center; }
      #movesModal .btn { display:inline-block; padding:1px 6px; border:1.5px solid var(--b); color:var(--b); border-radius:5px; font-weight:bold; font-size:11px; white-space:nowrap; }
      #movesModal .mvCols { columns:2 420px; column-gap:16px; }
      #movesModal .mvGroup { break-inside:avoid; margin:0 0 10px; border-left:3px solid var(--c); padding:2px 0 2px 10px; }
      #movesModal .mvGroup h4 { margin:2px 0 4px; color:var(--c); letter-spacing:3px; font-size:13px; }
      #movesModal .mvRow { text-align:left; display:grid; grid-template-columns:150px 1fr; gap:1px 10px; padding:3px 0; border-bottom:1px dashed rgba(255,255,255,0.08); font-size:12px; }
      #movesModal .mvRow b { color:#fff; grid-row:span 2; align-self:center; }
      #movesModal .mvRow .how { color:#ffe9a8; }
      #movesModal .mvRow .tx { color:#9b8fc4; font-size:11px; }
      #movesModal h2 { margin:0; text-align:center; color:#ff4fd8; letter-spacing:5px; font-size:22px; text-shadow:0 0 12px #ff4fd8; }
      #movesModal .how { text-align:center; color:#b39ddb; font-size:11px; }
      #movesModal .how b { color:#ffd740; }
      #movesModal .grid { display:grid; grid-template-columns:repeat(auto-fill, minmax(290px, 1fr)); gap:8px; }
      .mvCard { display:grid; grid-template-columns:74px 1fr; gap:8px; border:1px solid #3a2e5c; background:rgba(17,10,34,0.9); padding:7px; position:relative; }
      .mvCard.owned { border-color:var(--c); box-shadow:0 0 10px var(--c) inset; }
      .mvCard canvas.robotSnap { width:74px; height:84px; display:block; background:radial-gradient(ellipse at 50% 90%, rgba(255,255,255,0.06), transparent 70%); }
      .mvCard .nm { font-weight:bold; font-size:14px; color:var(--c); letter-spacing:1px; }
      .mvCard .kind { float:right; font-size:9px; color:#05030d; background:var(--c); padding:1px 5px; letter-spacing:1px; }
      .mvCard .req { margin:4px 0; display:flex; flex-wrap:wrap; gap:3px; align-items:center; }
      .mvCard .chip { font-size:10px; border:1px solid #6a5a9c; padding:1px 5px; color:#e0e0e0; background:#1d1238; }
      .mvCard .chip i { font-style:normal; color:#9b8fc4; font-size:8px; margin-right:3px; }
      .mvCard .plus { color:#ffd740; font-weight:bold; }
      .mvCard .tx { font-size:11px; color:#cfc6ee; line-height:1.3; }
      .mvCard .pw { font-size:10px; color:#ffd740; letter-spacing:1px; margin-top:3px; }
      .mvCard .eq { display:flex; gap:3px; margin-top:5px; align-items:center; font-size:9px; color:#9b8fc4; }
      .mvCard .eq button { padding:2px 7px; font-size:10px; }
      .mvCard .eq button.has { background:var(--c); color:#05030d; border-color:var(--c); }
      .mvBasic { display:grid; grid-template-columns:repeat(auto-fill, minmax(220px, 1fr)); gap:4px 12px; font-size:11px; }
      .mvBasic div { border-bottom:1px solid #1f1638; padding:3px 0; }
      .mvBasic b { color:var(--c); }
      #movesModal .foot { display:flex; justify-content:center; gap:10px; }
      #movesModal .foot button { padding:8px 22px; font-size:12px; }
      @media print { body * { visibility:hidden; } #movesModal, #movesModal * { visibility:visible; } #movesModal { position:fixed; inset:0; overflow:visible; } #movesModal .foot, .mvCard .eq { display:none; } }
    `;
    document.head.appendChild(st);
  }

  let modal = null;
  function open() {
    css();
    if (!modal) {
      modal = document.createElement('div'); modal.id = 'movesModal';
      (document.getElementById('gameWrap') || document.body).appendChild(modal);
      modal.addEventListener('click', e => {
        const b = e.target.closest('button'); if (!b) return;
        if (b.dataset.close) modal.style.display = 'none';
        if (b.dataset.tab) { tab = b.dataset.tab; render(); return; }
        if (b.dataset.print) window.print();
        if (b.dataset.eq) { const [slot, id] = b.dataset.eq.split(':'); equip(+slot, MOVES.find(m => m.id === id)); }
      });
    }
    render(); modal.style.display = 'flex';
  }

  function render() {
    if (!modal) return;
    const slots = window.Game.SquadSlots.map(s => describe(slotParts(s)).id);
    const playerCols = window.Game.SquadSlots.map(s => cat().colors[s.colorIdx].hex || cat().colors[s.colorIdx].neon || '#00e5ff');
    const cards = MOVES.map(m => {
      const sp = special(m.id) || { name: m.id, color: '#fff' };
      const owners = slots.map((id, i) => id === m.id ? i : -1).filter(i => i >= 0);
      const chips = Object.keys(m.req).map(k => `<span class="chip"><i>${LABEL[k]}</i>${partName(k, m.req[k])}</span>`).join('<span class="plus">+</span>');
      const eq = [0, 1, 2, 3].map(i => `<button class="cyberBtn ${owners.includes(i) ? 'has' : ''}" data-eq="${i}:${m.id}" title="Put these parts on P${i + 1}">P${i + 1}</button>`).join('');
      return `<div class="mvCard ${owners.length ? 'owned' : ''}" style="--c:${sp.color}">
        <canvas class="robotSnap" data-parts='${JSON.stringify(demoParts(m))}' data-color="${sp.color}"></canvas>
        <div><span class="kind">${m.kind}</span><div class="nm">${sp.name}</div>
          <div class="req">${chips}</div>
          <div class="tx">${m.text}</div>
          <div class="pw">POWER ${'★'.repeat(m.power)}${'☆'.repeat(5 - m.power)}</div>
          <div class="eq">EQUIP ON: ${eq}</div></div></div>`;
    }).join('');
    const basics = BASIC.map(b => {
      const sp = special(b.id) || { name: b.id, color: '#fff' };
      const arm = b.arm === 'ripped' ? 'NO ARM (ripped off)' : partName('armId', b.arm);
      return `<div style="--c:${sp.color}"><b>${sp.name}</b> — <span style="color:#9b8fc4">${arm}</span><br>${b.text}</div>`;
    }).join('');
    const yours = slots.map((id, i) => `<span style="color:${playerCols[i]}">P${i + 1}: <b>${(special(id) || {}).name || '-'}</b></span>`).join(' &nbsp;·&nbsp; ');
    const tabs = `<div class="tabs"><button class="cyberBtn ${tab === 'moves' ? 'on' : ''}" data-tab="moves">MOVES LIST</button><button class="cyberBtn ${tab === 'specials' ? 'on' : ''}" data-tab="specials">SPECIAL MOVES</button></div>`;
    const foot = `<div class="foot"><button class="cyberBtn" data-print="1" style="border-color:#ffd740;color:#ffd740">PRINT CHEAT SHEET</button><button class="cyberBtn" data-close="1" style="border-color:#00e676;color:#00e676">DONE</button></div>`;
    if (tab === 'moves') { modal.innerHTML = `<h2>MOVES</h2>${tabs}${movesHtml()}${foot}`; return; }
    modal.innerHTML = `<h2>SPECIAL MOVES</h2>${tabs}
      <div class="how">Fill your <b>SPECIAL</b> meter by hitting (and getting hit), then press <b>SPECIAL</b> — keyboard <b>E</b> (P1) · controller <b>RT</b>. Your parts decide the move.<br>RIGHT NOW → ${yours}</div>
      <div class="grid">${cards}</div>
      <h4 style="color:#ffd740;letter-spacing:3px;margin:6px 0 2px">NO COMBO? YOUR ARM'S BASIC SPECIAL</h4>
      <div class="mvBasic">${basics}</div>
      <div class="foot"><button class="cyberBtn" data-print="1" style="border-color:#ffd740;color:#ffd740">PRINT CHEAT SHEET</button><button class="cyberBtn" data-close="1" style="border-color:#00e676;color:#00e676">DONE</button></div>`;
  }

  // hangar button
  function addButton() {
    const mute = document.getElementById('muteBtn');
    if (!mute || document.getElementById('movesBtn')) return;
    const b = document.createElement('button');
    b.id = 'movesBtn'; b.className = 'cyberBtn'; b.textContent = 'MOVES';
    b.style.cssText = 'padding:10px 14px; font-size:12px; border-color:#ff4fd8; color:#ff4fd8;';
    b.addEventListener('click', open);
    mute.parentNode.insertBefore(b, mute);
  }
  addButton();
  // keep the "RIGHT NOW" line + highlights fresh when parts change on the cards
  document.addEventListener('click', () => { if (modal && modal.style.display === 'flex') setTimeout(render, 0); });

  return { open, MOVES, BASIC };
})();

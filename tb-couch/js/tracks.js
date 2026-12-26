// =========================================================
// TRACKS.JS - the courses. Each one is built from simple pieces
// (see makeTrackBuilder in physics.js) and picks a scenery theme.
//   gold / silver = target times in frames (60 per second)
// To add a track: copy one below, change the pieces, add it to TRACKS.
// rev: bump it whenever a track's shape changes, so old ghosts / times from the old shape are set aside.
// =========================================================

function buildPalmValley() {
  // easy starter course: gentle hills, rice-terrace steps, one small waterfall hop
  const b = makeTrackBuilder();
  b.flat(480, 'road').sign('PALM VALLEY', 'START ➜').slope(200, 30, 'dirt');
  b.cp();
  b.hills(700, 26, 2, 'dirt');
  // rice terraces: little steps up the hillside
  for (let i = 0; i < 4; i++) { b.slope(90, -36, 'grass'); b.flat(110, 'terrace'); }
  b.cp();   // top of the terraces: the run down the hill gives speed for the waterfall hop
  b.slope(260, 120, 'dirt').flat(120, 'dirt');
  b.ramp(140, -34, 'dirt').gap(140, 220, 40, false).slope(260, 70, 'dirt').flat(140, 'dirt');
  b.hills(480, 30, 1.5, 'dirt');
  b.cp();
  b.bumps(300).flat(60, 'dirt');
  b.bridge(300).flat(100, 'dirt');
  b.slope(380, -170, 'dirt').flat(120, 'dirt');
  b.cp();
  b.slope(300, 130, 'dirt').hills(400, 22, 2, 'dirt').flat(160, 'sand');
  return b.finish(900, 'sand');
}

function buildCoastalTrail() {
  // the full ride from Spare Parts Smash: off the highway, two waterfalls, a rope bridge, a cliff drop
  const b = makeTrackBuilder();
  b.flat(520, 'road').sign('EXIT 88', 'COASTAL TRAIL ➜').slope(220, 40, 'road');
  b.cp();
  b.hills(760, 34, 2, 'dirt');
  b.slope(420, -170, 'dirt').flat(140, 'dirt');
  b.ramp(170, -50, 'dirt').gap(220, 300, 60, false).slope(340, 120, 'dirt').flat(140, 'dirt');
  b.cp();
  b.bumps(420).flat(60, 'dirt');
  b.slope(200, 60, 'dirt').pond(320, 90).flat(80, 'sand');   // a tide pool
  b.bridge(380).flat(100, 'dirt');
  b.cp();
  b.slope(460, -280, 'dirt').flat(90, 'dirt');
  b.cp();
  b.slope(280, 150, 'dirt').flat(110, 'dirt');
  b.ramp(190, -64, 'dirt').gap(235, 360, 120, true).slope(360, 150, 'dirt').flat(160, 'dirt');
  b.cp();
  b.hills(520, 42, 1.5, 'dirt').flat(80, 'dirt');
  b.slope(320, -130, 'dirt').ramp(90, -30, 'dirt');
  b.drop(200, null, true);
  b.slope(460, 150, 'grave').flat(260, 'grave');
  return b.finish(900, 'grave');
}

function buildWheeliePark() {
  // practice ground: a long straight for wheelies, gentle rollers, then tabletops of growing size
  const b = makeTrackBuilder();
  b.flat(480, 'road').sign('WHEELIE PARK', 'PRACTICE ➜');
  b.flat(1400, 'dirt');
  b.cp();
  b.hills(1200, 14, 3, 'dirt');          // light rollers: hold a wheelie over them
  b.flat(300, 'dirt');
  b.cp();
  for (const [h, top] of [[30, 220], [45, 300], [60, 380]]) {   // tabletops: small, medium, big
    b.ramp(110 + h, -h, 'dirt').flat(top, 'grass').slope(140 + h, h, 'dirt').flat(260, 'dirt');
  }
  b.cp();
  b.flat(1200, 'dirt');                  // one more long straight to finish on
  return b.finish(900, 'sand');
}

function buildFirstRide() {
  // for little kids: gentle rolling ground, tiny bumps, a flat bridge. No gaps, no water.
  const b = makeTrackBuilder();
  b.flat(480, 'road').sign('FIRST RIDE', 'GO GO GO ➜').flat(300, 'dirt');
  b.hills(600, 10, 1.5, 'grass').cp();
  b.slope(260, -40, 'dirt').flat(160, 'dirt').slope(260, 40, 'dirt');
  b.log(8).flat(120, 'dirt').log(8).flat(160, 'dirt').cp();
  b.bridge(260).flat(140, 'dirt');
  b.hills(500, 14, 2, 'grass').cp();
  b.slope(240, -50, 'dirt').flat(200, 'grass').slope(300, 60, 'dirt');
  return b.finish(900, 'sand');
}

function buildTerraceClimb() {
  // climbing: steep rice-terrace steps up a hillside, with flooded paddies to skim, then a fast way down
  const b = makeTrackBuilder();
  b.flat(480, 'road').sign('TERRACE CLIMB', 'UP UP UP ➜').slope(240, 30, 'dirt');
  b.cp();
  for (let i = 0; i < 4; i++) { b.slope(80, -42, 'grass'); b.flat(120, 'terrace'); }
  b.slope(160, 40, 'dirt').pond(260, 70).flat(60, 'terrace');   // a flooded paddy: keep your speed up!
  b.cp();
  for (let i = 0; i < 5; i++) { b.slope(80 + i * 4, -42 - i * 3, 'grass'); b.flat(120, 'terrace'); }
  b.cp();
  b.slope(220, -120, 'dirt').flat(140, 'terrace');
  for (let i = 0; i < 3; i++) { b.slope(70, -48, 'rock'); b.flat(110, 'terrace'); }   // the steep rocky top
  b.cp();
  b.flat(120, 'grass').slope(500, 300, 'dirt').pond(360, 90).flat(160, 'grass');
  b.slope(400, 160, 'dirt');
  return b.finish(900, 'sand');
}

function buildRockGarden() {
  // technical and bumpy: rocks, logs, a river crossing, narrow bridges, short steep pinches
  const b = makeTrackBuilder();
  b.flat(480, 'road').sign('ROCK GARDEN', 'SLOW IS FAST ➜').flat(200, 'dirt');
  b.bumps(360).flat(80, 'dirt').log(14).flat(90, 'dirt').log(18).flat(110, 'dirt');
  b.cp();
  b.slope(150, -55, 'rock').bumps(240).slope(160, 60, 'dirt').log(18).flat(80, 'dirt');
  b.bridge(240).log(12).bridge(220).flat(120, 'dirt');
  b.cp();
  b.slope(300, 110, 'dirt').flat(120, 'dirt').pond(420, 110).flat(80, 'sand');   // the river: hit it fast
  b.bumps(200).slope(90, -60, 'rock').flat(70, 'rock').slope(90, -60, 'rock').flat(120, 'dirt');
  b.cp();
  for (const h of [14, 18, 22, 18]) b.log(h).flat(80, 'dirt');
  b.slope(140, -40, 'rock').bumps(300).slope(260, 120, 'dirt');
  return b.finish(900, 'dirt');
}

function buildWaterSkip() {
  // lakes and lagoons: build speed downhill, then skim! Slow down and you sink.
  const b = makeTrackBuilder();
  b.flat(480, 'road').sign('WATER SKIP', 'DON\'T SLOW DOWN ➜').slope(300, 90, 'dirt').flat(160, 'sand');
  b.pond(420).flat(200, 'sand');
  b.cp();
  b.slope(260, -80, 'dirt').flat(80, 'dirt').slope(360, 150, 'dirt').flat(100, 'sand');
  b.pond(700).flat(160, 'sand');
  b.cp();
  b.ramp(120, -40, 'sand').gap(120, 240, 50, false).flat(80, 'sand').pond(520).flat(120, 'sand');   // hop the falls and land straight onto the lake
  b.cp();
  b.slope(240, -70, 'dirt').hills(400, 20, 1, 'grass').slope(400, 170, 'dirt').flat(80, 'sand');
  b.pond(300).flat(140, 'sand').pond(300).flat(140, 'sand').pond(400);   // three lagoons in a row
  return b.finish(900, 'sand');
}

function buildBigAir() {
  // five huge jumps, each with a lander shaped to the flight, building to the canyon finale where the updraft holds you for 6 seconds
  const b = makeTrackBuilder(), K = BGA.kick;
  const roll = k => Math.round(Math.hypot(k.vx, k.vy, Math.sqrt(2 * 0.42 * k.h)));   // the speed you need rolling into a chained jump's kicker
  const jump = (k, t = 'dirt') => { if (k.inLen) b.slope(k.inLen, k.inDrop, 'dirt'); b.flat(50, 'dirt').ramp(k.len, -k.h, 'dirt'); b.lander(k.vx, k.vy, k.hang, k.clear, k.out, t, 0, 0, k.lift || 0, k.floor || 0); };
  b.flat(480, 'road').sign('BIG AIR', 'SEND IT ➜');
  jump(K[0]); b.flat(160, 'dirt');                                                  // 1: the table
  b.cp(roll(K[1]));
  jump(K[1]); b.flat(40, 'sand').pond(BGA.lake1, 160).flat(160, 'sand');                  // 2: over the lake, the run-out skims across it
  b.cp();
  jump(K[2]); b.flat(160, 'dirt');                                                  // 3: the cliff wind: a gusty updraft stretches it out
  b.cp(roll(K[3]));
  jump(K[3], 'sand'); b.flat(30, 'sand').pond(BGA.lake2, 160).flat(160, 'sand');          // 4: the lake fly-in: straight into a splashdown
  b.cp();
  b.flat(140, 'dirt').sign('THE CANYON', '6 SECONDS OF AIR ➜');
  jump(K[4]); b.flat(200, 'dirt');                                                  // 5: the canyon: a giant drop-in and the thermal holds you up
  return b.finish(900, 'dirt');
}
// Big Air's numbers: take-off speeds (px per frame) measured with a test rider, hang time in frames (60 = 1 s), lift = updraft share of gravity
const BGA = { lake1: 800, lake2: 900,
  kick: [
    { inLen: 800, inDrop: 330, len: 220, h: 90, vx: 10.4, vy: -7, hang: 95, clear: 130, out: 950 },
    { inLen: 0, len: 240, h: 105, vx: 22, vy: -18.6, hang: 105, clear: 140, out: 1100 },
    { inLen: 1500, inDrop: 420, len: 240, h: 105, vx: 18.5, vy: -15.4, hang: 160, clear: 160, out: 1300, lift: 0.45, floor: 500 },
    { inLen: 0, len: 240, h: 100, vx: 20.1, vy: -14.9, hang: 100, clear: 140, out: 900 },
    { inLen: 2600, inDrop: 1500, len: 520, h: 170, vx: 25.3, vy: -15, hang: 360, clear: 260, out: 2600, lift: 0.78, floor: 900 }
  ] };

function buildJetpackJungle() {
  // The long way: a tough ground route. The secret: a hidden kicker near the start (and another halfway)
  // launches you to a jetpack, and a sky route of floating platforms skips most of the level.
  const b = makeTrackBuilder();
  b.flat(480, 'road').sign('JETPACK JUNGLE', 'LOOK UP ➜').flat(200, 'dirt');
  b.slope(320, 130, 'dirt').flat(40, 'dirt');
  b.ramp(165, -112, 'dirt');                       // the hidden kicker (looks like a dirt mound)
  const lip1 = { x: b.x, y: b.y };
  b.slope(240, 150, 'dirt').flat(160, 'dirt');
  b.cp();
  b.bumps(300).log(18).flat(80, 'dirt').log(22).flat(120, 'dirt');
  b.slope(140, -70, 'rock').flat(90, 'rock').slope(140, -70, 'rock').flat(160, 'grass');
  b.slope(260, 120, 'dirt').pond(420, 110).flat(120, 'sand');
  b.cp();
  for (let i = 0; i < 4; i++) { b.slope(80, -44, 'grass'); b.flat(110, 'terrace'); }
  b.flat(60, 'terrace').slope(300, 120, 'dirt').flat(40, 'dirt').ramp(120, -110, 'dirt');   // hidden kicker #2
  const lip2 = { x: b.x, y: b.y };
  b.slope(260, 170, 'dirt').flat(140, 'dirt');
  b.cp();
  b.bumps(360).bridge(300).log(16).flat(100, 'dirt');
  b.slope(200, 90, 'dirt').pond(500, 120).flat(140, 'sand');
  b.slope(160, -80, 'rock').bumps(240).slope(160, -60, 'rock').flat(120, 'dirt');
  b.cp();
  b.hills(600, 30, 1.5, 'dirt').log(20).flat(100, 'dirt').bumps(300).slope(300, 120, 'dirt').flat(300, 'dirt');
  const T = b.finish(900, 'sand');

  // ---- the sky route ----
  const top = lip1.y - 430;
  b.jetpack(lip1.x + 150, lip1.y - 80);
  let px = lip1.x + 420, py = top;
  const P = [[420, 0], [360, -60], [520, -120], [380, -40], [520, 20], [420, 60], [560, 130]];
  P.forEach(([len, dy], i) => {
    py = top + dy; b.platform(px, py, len);
    if (i === 2 || i === 4) b.skyCp(px + 40, py);
    const gap = 360 + (i % 3) * 90, gx = px + len + gap / 2;
    if (i < P.length - 1) {
      b.ring(gx, py - 70);
      if (i % 2 === 1) b.hazard(gx + 10, py - 150, 70, 0.035);                  // saw drone above the gap
      if (i === 2 || i === 4) b.hazard(px + len * 0.6, py - 46, 30, 0.05);     // one bobbing over the platform
    }
    px += len + gap;
  });
  b.jetpack(lip2.x + 140, lip2.y - 75);                                         // second chance, halfway
  return T;
}

function buildFlipSchool() {
  // five kickers, each bigger than the last, landing on long downslopes (forgiving). Scored on tricks.
  const b = makeTrackBuilder();
  b.flat(480, 'road').sign('FLIP SCHOOL', 'LEAN TO FLIP ➜').flat(200, 'dirt');
  for (let i = 0; i < 5; i++) {
    const h = 80 + i * 12, cliff = 160 + i * 90;
    b.slope(320, 90, 'dirt').flat(100, 'dirt');
    b.ramp(170 + i * 10, -h, 'dirt').flat(30, 'dirt');      // kicker
    b.drop(cliff).slope(900 + i * 100, 260 + i * 40, 'dirt').flat(260, 'dirt');   // step-down: the ground drops away, land on the long slope
    b.cp();
    if (i < 4) b.slope(900 + i * 80, -(cliff + 240 + i * 40), 'grass').flat(140, 'grass');   // climb back up
  }
  return b.finish(900, 'sand');
}

function buildMegaRamp() {
  // the real thing: a roll-in off a scaffold tower, then giant kickers and quarter pipes, every landing shaped to the flight.
  // Pure gravity - no updrafts here. Chained jumps get rolling restarts so a crash never strands you.
  const b = makeTrackBuilder(), K = MEG.kick;
  const roll = k => Math.round(Math.hypot(k.vx, k.vy, Math.sqrt(2 * 0.42 * k.h)));
  const jump = k => { b.flat(50, 'road').ramp(k.len, -k.h, 'road'); b.lander(k.vx, k.vy, k.hang, k.clear, k.out, 'road'); };
  b.flat(400, 'road').sign('MEGA RAMP', 'THE TOWER ➜').flat(140, 'road');
  b.ramp(80, 30, 'road').slope(MEG.rollLen, MEG.rollDrop, 'road').flat(200, 'road');    // the roll-in
  b.sign('THE MEGA GAP', 'SEND IT ➜'); jump(K[0]); b.flat(160, 'road');
  b.cp(roll(K[1])).sign('THE LAUNCHER', 'STEEP ➜'); jump(K[1]); b.flat(160, 'road');
  b.cp(roll(K[2])).sign('THE CAR GAP', '➜'); jump(K[2]); b.flat(160, 'road');
  b.cp(roll(K[3])).sign('THE BIG LAUNCHER', 'EVEN HIGHER ➜'); jump(K[3]); b.flat(200, 'road');
  b.cp(roll(K[5])).sign('THE STAIRWAY', 'FLOAT IT ➜'); jump(K[5]); b.flat(200, 'road');
  b.cp(roll(K[6])).sign('THE CANNON', 'STEEP ➜'); jump(K[6]); b.flat(200, 'road');
  b.cp(roll(K[4])).sign('MEGA GAP II', 'THE BIG ONE ➜'); jump(K[4]); b.flat(200, 'road');
  return b.finish(900, 'road');
}
// Mega Ramp's numbers (take-off speeds in px per frame measured by a test rider; hang in frames)
const MEG = { rollLen: 1100, rollDrop: 950,
  kick: [
    { len: 300, h: 150, vx: 14.5, vy: -14.2, hang: 140, clear: 160, out: 1400 },
    { len: 240, h: 150, vx: 17.4, vy: -21.6, hang: 120, clear: 170, out: 1300 },
    { len: 260, h: 120, vx: 20.5, vy: -18, hang: 120, clear: 150, out: 1300 },
    { len: 260, h: 170, vx: 13.4, vy: -17.1, hang: 125, clear: 170, out: 1400 },
    { len: 340, h: 170, vx: 20, vy: -19.3, hang: 170, clear: 180, out: 1800 },
    { len: 300, h: 130, vx: 22.8, vy: -18.6, hang: 130, clear: 160, out: 1400 },
    { len: 230, h: 160, vx: 14.8, vy: -20.3, hang: 125, clear: 170, out: 1400 }
  ] };

function buildCanyonDoubles() {
  // motocross doubles and triples: clear the trough and land on the back of the next mound
  const b = makeTrackBuilder();
  b.flat(480, 'road').sign('CANYON DOUBLES', 'CLEAR THE GAPS ➜').slope(300, 100, 'dirt').flat(160, 'dirt');
  const dbl = (h, trough) => { b.ramp(150, -h, 'dirt').slope(70, h + 20, 'dirt').flat(trough, 'dirt').slope(70, -(h + 20), 'dirt').slope(240, h, 'dirt').flat(160, 'dirt'); };
  dbl(55, 10); dbl(60, 30);
  b.cp();
  b.slope(260, 80, 'dirt').flat(100, 'dirt');
  dbl(62, 30);
  // a triple: three mounds, clear the middle one
  b.slope(240, 80, 'dirt').flat(80, 'dirt');
  b.ramp(170, -80, 'dirt').slope(50, 55, 'dirt').slope(50, -55, 'dirt').slope(50, 55, 'dirt').slope(50, -55, 'dirt').slope(280, 80, 'dirt').flat(160, 'dirt');
  b.cp();
  b.slope(300, 120, 'dirt').flat(120, 'dirt');
  dbl(60, 30); b.slope(260, 80, 'dirt').flat(60, 'dirt'); dbl(65, 30);
  b.cp();
  b.slope(360, 120, 'dirt').flat(100, 'dirt').ramp(180, -90, 'dirt').gap(220, 300, 110, false).slope(500, 200, 'dirt');   // canyon gap to finish
  return b.finish(900, 'dirt');
}

function buildKelingking() {
  // Inspired by Kelingking Beach, Nusa Penida: a long cliff-top path, the steep ridge trail
  // down to the beach (wooden steps, roots, rock, a landslide), then the beach and the shallows.
  const b = makeTrackBuilder();
  // --- the cliff-top path ---
  b.flat(480, 'path').sign('KELINGKING', 'CLIFF TRAIL ➜').flat(200, 'path');
  b.hills(500, 12, 2, 'path').log(10, 'rock').flat(120, 'path').log(12, 'rock').flat(160, 'path');
  b.slope(200, 50, 'path').bridge(260).flat(80, 'path');           // bamboo bridge over a ravine
  b.slope(260, -90, 'path').flat(80, 'path').stairs(5, -14, 40).flat(120, 'path');   // up the steps to the first viewpoint
  b.cp();
  b.hills(460, 16, 1.5, 'path').bumps(200).flat(100, 'path');
  b.ramp(110, -30, 'path').flat(40, 'path').slope(220, 70, 'path').flat(140, 'path');   // little kicker along the cliff
  b.slope(240, -80, 'path').flat(220, 'path');                     // the big viewpoint over the headland
  b.cp();
  // --- down the ridge ---
  b.slope(160, 40, 'path').stairs(10, 14, 40);
  b.slope(220, 80, 'path').flat(60, 'path').stairs(8, 18, 44);
  b.slope(140, 50, 'rock').log(14).flat(80, 'path');
  b.stairs(4, -16, 44).flat(60, 'path').stairs(6, 18, 42);          // a short climb, then down again
  b.cp();
  b.ramp(90, -24, 'path').flat(20, 'path').drop(70).slope(160, 60, 'path');   // landslide step-down
  b.stairs(12, 20, 42).slope(180, 70, 'path').flat(60, 'path');
  b.slope(120, -40, 'rock').bumps(200).slope(260, 130, 'path').stairs(8, 22, 40);
  b.log(16).flat(60, 'path').stairs(6, 20, 40).slope(200, 70, 'rock').flat(80, 'path');
  b.cp();
  b.slope(300, 140, 'path').stairs(6, 16, 46).slope(260, 90, 'path').flat(140, 'sand');   // nearly at the beach
  // --- the beach ---
  b.flat(200, 'sand').pond(420, 70).flat(160, 'sand');             // splash through the shallows
  b.cp();
  b.hills(400, 10, 2, 'sand').log(14, 'rock').flat(100, 'sand').bumps(160).flat(160, 'sand');
  b.ramp(120, -36, 'sand').flat(60, 'sand').slope(200, 36, 'sand');   // sand kicker
  b.flat(120, 'sand').pond(520, 70).flat(200, 'sand');             // the long turquoise shallows
  b.cp();
  // on along the shore: rock shelves and tide pools
  b.flat(200, 'sand').sign('TIDE POOLS', 'ALONG THE SHORE ➜').bumps(260, 'rock').flat(100, 'rock').pond(300, 60).flat(90, 'rock');
  b.pond(260, 60).flat(100, 'rock').bumps(220, 'rock').flat(160, 'sand');
  b.cp();
  // up the headland steps, over the natural rock arch, and a jump down off it onto the sand
  b.sign('THE ARCH', 'UP AND OVER ➜').slope(420, -110, 'path').stairs(7, -11, 54).flat(140, 'rock').bridge(380).flat(160, 'rock');
  b.slope(260, 90, 'path').ramp(120, -40, 'rock').flat(30, 'rock').slope(460, 220, 'sand').flat(200, 'sand');
  b.cp();
  // the sprint along the beach to the finish
  b.hills(520, 12, 2, 'sand').ramp(120, -36, 'sand').flat(60, 'sand').slope(200, 36, 'sand').flat(200, 'sand');
  b.pond(460, 70).flat(240, 'sand').log(14, 'rock').flat(400, 'sand');
  return b.finish(900, 'sand');
}

function buildCharmCity() {
  // Baltimore: the elevated highway into downtown (long straights for wheelies, 12 o'clock if you dare),
  // an overpass gap, then down the exit ramp into the rowhouse streets and back up to the highway.
  const b = makeTrackBuilder();
  b.flat(480, 'hwy').sign('I-83 S', 'DOWNTOWN ➜').flat(300, 'hwy');
  b.flat(1500, 'hwy');                                                         // the big straight: wheelie it
  for (let i = 0; i < 3; i++) b.log(4, 'hwy').flat(260, 'hwy');                 // expansion joints
  b.cp();
  b.hills(700, 18, 1, 'hwy').flat(300, 'hwy');                                  // a gentle crest
  b.ramp(140, -40, 'hwy').gap(180, 420, 30, false, true).flat(200, 'hwy');      // the broken overpass: jump it
  b.flat(900, 'hwy');
  b.cp();
  b.slope(420, 170, 'hwy').flat(120, 'street');                                 // exit ramp down to the streets
  b.flat(500, 'street').log(7, 'street').flat(300, 'street').log(7, 'street');  // speed bumps
  b.flat(260, 'street').slope(30, 10, 'street').flat(40, 'street').slope(30, -10, 'street');   // a pothole
  b.flat(600, 'street').stairs(1, -10, 30, 'street').flat(160, 'street').stairs(1, 10, 30, 'street');   // up a curb and off it
  b.flat(900, 'street');                                                        // long block: rowhouses, traffic lights
  b.cp();
  // the park on the hill over the harbor: up the steep lawn and the steps, the view, then a kicker off the crest
  b.flat(200, 'street').sign('FEDERAL HILL', 'HARBOR VIEW ➜').slope(700, -150, 'grass').stairs(5, -11, 64).flat(300, 'grass');
  b.ramp(170, -55, 'grass').slope(700, 300, 'grass').flat(260, 'street');
  b.cp();
  // the harbor promenade: brick waterfront, a jump over the water to the pier, then a skim across the harbor
  b.sign('INNER HARBOR', 'WATERFRONT ➜').flat(700, 'street').log(5, 'street').flat(400, 'street');
  b.ramp(150, -46, 'street').gap(240, 320, 24, false, true).flat(380, 'street');
  b.flat(60, 'sand').pond(560, 80).flat(300, 'street');
  // the old waterfront streets: cobblestones and speed bumps
  b.sign('FELLS POINT', 'COBBLESTONES ➜').bumps(560, 'street').flat(240, 'street').log(7, 'street').flat(260, 'street').bumps(420, 'street').flat(400, 'street');
  b.cp();
  b.slope(460, -190, 'hwy').flat(200, 'hwy');                                   // the on-ramp back up
  b.ramp(120, -34, 'hwy').flat(60, 'hwy').slope(200, 34, 'hwy');                // a little hop off the ramp joint
  b.flat(2000, 'hwy');                                                          // last straight: show off to the finish
  return b.finish(900, 'hwy');
}

function buildMoonBase() {
  // low gravity: everything floats. Long kickers into crater bowls, a rolling crater field, and one giant moon jump.
  const b = makeTrackBuilder();
  b.flat(480, 'road').sign('MOON BASE', 'LOW GRAVITY ➜').flat(400, 'moon');
  b.ramp(170, -70, 'moon').slope(900, 300, 'moon').flat(200, 'moon');          // the first float, down into a crater
  b.slope(600, -230, 'moon').ramp(150, -60, 'moon').slope(1000, 330, 'moon').flat(200, 'moon');   // climb out and kick off the rim
  b.cp();
  b.hills(1200, 40, 3, 'moon').flat(120, 'moon').bumps(360, 'rock').flat(200, 'moon');   // the crater field
  b.ramp(190, -95, 'moon').slope(1200, 380, 'moon').flat(300, 'moon');         // the giant moon jump: room for doubles
  b.cp();
  b.slope(500, -180, 'moon').flat(100, 'moon').ramp(140, -50, 'moon').slope(700, 230, 'moon').flat(200, 'moon');
  b.cp();
  b.hills(700, 26, 2, 'moon').ramp(160, -70, 'moon').slope(800, 280, 'moon');
  const tr = b.finish(900, 'moon'); tr.M.grav = 0.4; return tr;
}

function buildDropZone() {
  // out the back of the cargo plane: a whole mountain of drops that build speed into huge gaps,
  // each one caught by a long ski-jump lander shaped to the flight (see lander() in physics.js)
  const b = makeTrackBuilder(), J = DZ.jumps;
  b.vterm(DZ.vt).airStart(DZ.plane.oy, DZ.plane.vx, DZ.plane.vy).flat(200, 'snow');   // a little summit under the plane (you respawn up here and get dropped again)
  b.lander(DZ.plane.vx, DZ.plane.vy, DZ.plane.hang, DZ.plane.clear, DZ.plane.out, 'snow', DZ.plane.oy, 80).flat(140, 'snow').sign('DROP ZONE', 'SEND IT ➜').cp().flat(60, 'snow');
  J.forEach((j, n) => {
    b.ramp(j.kLen, -j.kH, 'snow');   // each landing's run-out feeds straight into the next kicker: the drops are the speed
    b.lander(j.vx, j.vy, j.hang, j.clear, j.out, 'snow').flat(n === J.length - 1 ? 60 : 160, n === 1 ? 'ice' : 'snow');
    if (n < J.length - 1) b.cp();
  });
  return b.finish(900, 'snow');
}
// Drop Zone's numbers: take-off speeds (px per frame) measured with a test rider, hang time in frames (60 = 1 s)
const DZ = { vt: 28,
  plane: { oy: 220, vx: 21, vy: -2, hang: 150, clear: 300, out: 1500 },
  jumps: [
    { kLen: 220, kH: 100, vx: 18.8, vy: -15.1, hang: 105, clear: 180, out: 1100 },
    { kLen: 240, kH: 115, vx: 17.6, vy: -15.8, hang: 112, clear: 190, out: 1200 },
    { kLen: 260, kH: 130, vx: 17.6, vy: -16.3, hang: 120, clear: 210, out: 1300 }
  ] };

function buildSkippingStone() {
  // a sunset run down through the lagoons: huge kickers with shaped landers that run out onto lakes,
  // a cliff jump onto flat water (skip, skip, skim), and the biggest one last
  const b = makeTrackBuilder(), K = SKS.kick;
  b.flat(420, 'road').sign('SKIPPING STONE', 'HIT THE WATER FAST ➜');
  // 1: drop in, kick, land on the shaped sand lander, and the run-out carries you across the first lake
  b.slope(SKS.in1, SKS.dr1, 'dirt').flat(40, 'dirt').ramp(K[0].len, -K[0].h, 'dirt');
  b.lander(K[0].vx, K[0].vy, K[0].hang, K[0].clear, K[0].out, 'sand').flat(40, 'sand').pond(SKS.lake1).flat(160, 'sand');
  b.cp();
  // 2: the skip: off a cliff kicker and down flat onto a long lake - come in fast and flat and you bounce like a stone
  b.slope(SKS.in2, SKS.dr2, 'dirt').flat(40, 'dirt').ramp(K[1].len, -K[1].h, 'rock').gap(SKS.gap2, 300, SKS.fall2, false).pond(SKS.lake2).flat(160, 'sand');
  b.cp();
  // 3: the big one: a long drop, the biggest kicker, a long lander onto the lagoon chain
  b.slope(SKS.in3, SKS.dr3, 'dirt').flat(40, 'dirt').ramp(K[2].len, -K[2].h, 'dirt');
  b.lander(K[2].vx, K[2].vy, K[2].hang, K[2].clear, K[2].out, 'sand').flat(40, 'sand').pond(SKS.lake3).flat(50, 'sand').slope(180, 45, 'sand').pond(SKS.lake3b).flat(140, 'sand');   // a dip between the lagoons gives you back your speed
  b.cp();
  // 4: rollers along the clifftops, then a long lagoon to skim
  b.hills(SKS.roll, 24, 3, 'grass').slope(SKS.in4, SKS.dr4, 'dirt').flat(40, 'sand').pond(SKS.lake4).flat(220, 'sand');
  b.cp();
  // 5: THE BIG ONE - a giant drop-in, the mega kicker off the sea cliffs, and the ocean updraft holds you up for five seconds
  b.flat(160, 'dirt').sign('THE BIG ONE', 'RIDE THE SEA WIND ➜').slope(SKS.in5, SKS.dr5, 'dirt').flat(60, 'dirt').ramp(K[3].len, -K[3].h, 'dirt');
  b.lander(K[3].vx, K[3].vy, K[3].hang, K[3].clear, K[3].out, 'sand', 0, 0, K[3].lift, K[3].floor).flat(40, 'sand').pond(SKS.sea).flat(200, 'sand');
  return b.finish(900, 'sand');
}
// Skipping Stone's numbers (take-off speeds in px per frame, measured with a test rider; hang in frames)
const SKS = {
  in1: 800, dr1: 330, in2: 1000, dr2: 170, in3: 1300, dr3: 480,
  lake1: 700, gap2: 300, fall2: 200, lake2: 1700, lake3: 500, lake3b: 340,
  roll: 700, in4: 700, dr4: 260, lake4: 1100, in5: 2600, dr5: 1500, sea: 1800,
  kick: [
    { len: 200, h: 85, vx: 10.2, vy: -7.2, hang: 85, clear: 120, out: 950 },
    { len: 260, h: 35 },
    { len: 240, h: 110, vx: 17.2, vy: -14.9, hang: 92, clear: 140, out: 1450 },
    { len: 520, h: 170, vx: 24.3, vy: -16.1, hang: 300, clear: 260, out: 3200, lift: 0.72, floor: 750 }
  ] };

function buildGauntlet() {
  // THE GAUNTLET: a proper Trials track - throttle control and body lean, not speed.
  // Junkyard -> quarry -> logging road -> construction site, checkpoints close together for retries.
  const b = makeTrackBuilder();
  b.flat(480, 'road').sign('THE GAUNTLET', 'JUNKYARD ➜').flat(160, 'dirt');
  // --- the junkyard ---
  b.tires(1, 1).flat(140, 'dirt').tires(2, 1).flat(150, 'dirt');                                   // warm up: single tires
  b.tires(2, 1).tires(2, 2).tires(2, 3).tires(2, 2).tires(2, 1).flat(180, 'dirt');                // a tire staircase up and down (two tires a step)
  b.cp();
  b.tires(1, 1).car().flat(220, 'dirt').car(true).flat(140, 'dirt');                                  // up onto a wreck, off, over a crushed one
  b.tires(1, 1).tires(1, 2).car().car().flat(160, 'dirt');                                         // two wrecks nose to tail: ride the roofs
  b.cp();
  b.car(true).tires(2, 2).tires(2, 3).flat(220, 'dirt').tires(2, 1).flat(160, 'dirt');             // the crusher pile
  b.cp();
  // --- the quarry ---
  b.flat(120, 'rock').sign('THE QUARRY', 'BOULDERS ➜').boulder(30).flat(70, 'rock').boulder(44).flat(90, 'rock');
  b.boulder(28).boulder(38).boulder(30).flat(140, 'rock');                                         // a boulder field
  b.stairs(4, -17, 110, 'rock').flat(80, 'rock').boulder(46).flat(60, 'rock').slope(360, 150, 'rock').flat(120, 'rock');   // rock step-ups, the big one, down
  b.cp();
  b.bumps(260, 'rock').flat(60, 'rock').boulder(36).flat(40, 'rock').boulder(46).flat(160, 'rock');
  b.cp();
  // --- the logging road ---
  b.flat(120, 'dirt').sign('LOGGING ROAD', 'TIMBER ➜').logpile(2, 90).flat(260, 'dirt').log(18, 'log').flat(120, 'dirt').log(22, 'log').flat(140, 'dirt');
  b.logpile(3, 130).slope(280, 90, 'dirt').flat(160, 'dirt');                                     // up the plank, over the pile, drop onto the slope
  b.log(16, 'log').flat(50, 'dirt').log(20, 'log').flat(50, 'dirt').log(16, 'log').flat(160, 'dirt');   // rolling logs
  b.slope(240, -70, 'dirt').logpile(2, 80).slope(220, 60, 'dirt').flat(200, 'dirt').logpile(3, 120).slope(320, 150, 'dirt').flat(140, 'dirt');
  b.cp();
  // --- the construction site ---
  b.flat(120, 'road').sign('CONSTRUCTION SITE', 'HARD HATS ➜').pipe(16).flat(90, 'road').pipe(18).flat(140, 'road');
  b.beam(300, 44, 110).flat(200, 'road').crate(50, 20).flat(150, 'road');                       // up a plank onto the I-beam, along it, off the end
  b.cp();
  b.slope(170, -40, 'dirt').slope(170, 40, 'dirt').flat(80, 'dirt').pipe(17).flat(130, 'dirt').pipe(17).flat(140, 'dirt');   // a dirt mound, two pipes                // a dirt pile, two pipes side by side
  b.stairs(5, -16, 70, 'road').flat(80, 'road').beam(240, 30, 80).slope(240, 110, 'road').flat(180, 'road');   // the scaffold: up the steps, along a beam, down
  b.crate(50, 20).flat(70, 'road').crate(60, 20).flat(180, 'road');
  b.cp();
  b.tires(1, 1).flat(120, 'road').car(true).flat(160, 'road').pipe(18).flat(120, 'road').boulder(36).flat(220, 'road');   // one of everything to finish
  return b.finish(900, 'road');
}

function buildFrostbitePass() {
  // snow grips almost like dirt; the blue ice doesn't: no traction to climb, no brakes to stop
  const b = makeTrackBuilder();
  b.flat(480, 'road').sign('FROSTBITE PASS', 'ICE AHEAD ➜').flat(240, 'snow');
  b.slope(300, -90, 'snow').flat(200, 'snow').log(14).flat(200, 'snow');
  b.flat(300, 'ice').flat(200, 'snow');                                       // a frozen puddle: go easy on the gas
  b.cp();
  b.slope(400, -140, 'snow').flat(160, 'ice').slope(300, -100, 'snow').flat(160, 'snow');   // an icy step halfway up the climb: carry your speed
  b.slope(600, 240, 'ice').flat(300, 'ice').ramp(150, -60, 'snow').slope(420, 170, 'snow').flat(120, 'snow');   // sheet ice downhill: the brakes won't save you
  b.cp();
  b.bumps(300, 'rock').flat(160, 'snow').drop(80).flat(200, 'snow');
  b.ramp(160, -70, 'snow').flat(60, 'snow').slope(260, 90, 'snow').flat(700, 'ice').log(12).flat(200, 'snow');   // jump onto the frozen lake
  b.cp();
  b.hills(800, 30, 2, 'snow').slope(300, -80, 'snow').flat(120, 'ice').slope(400, 160, 'snow');
  return b.finish(900, 'snow');
}

function buildTempleTiers() {
  // a climb (beta tester idea): jump UP from tier to tier. Miss a jump and you fall to the ground: back to the bottom!
  const b = makeTrackBuilder();
  b.flat(480, 'road').sign('TEMPLE TIERS', 'JUMP UP · DON\'T FALL').flat(260, 'dirt');
  b.cp().flat(200, 'dirt');
  const climbX = b.x - 260;
  b.ramp(140, -60, 'dirt');                       // the first kicker, from the ground
  let x = b.x + 95, y = b.y - 22;
  b.drop(60).flat(120, 'dirt');
  const pit0 = b.x;
  // [gap before it, how much higher than the last kicker's lip, length]: gentle at first, then longer and higher
  // [gap, rise, length, water?]: water tiers have to be skimmed at speed (slow down and you sink: back to the bottom)
  const tiers = [[0, 0, 420], [95, 12, 380], [100, 16, 420, 1], [100, 14, 340], [100, 22, 320], [105, 16, 440, 1], [112, 22, 320], [110, 18, 420, 1], [115, 24, 300]];
  let lipY = y;
  tiers.forEach(([gap, rise, len, water], i) => {
    if (i) { x += gap; y = lipY - rise; }
    b.tier(x, y, len, 120, 45, 'tier', !!water);
    lipY = y - 45; x += len;
  });
  const sx = x + 100, sy = lipY - 18;            // the summit
  b.platform(sx, sy, 1100, 'tier');
  b.flat(sx + 1300 - b.x, 'pit');
  const tr = b.finish(300, 'dirt');
  tr.M.finish = sx + 420; tr.M.finishY = sy; tr.M.climb = { x: climbX, pit: pit0 }; tr.M.summit = { x: sx, y: sy };
  return tr;
}

const TRACKS = [
  { id: 'first', name: 'FIRST RIDE', sub: 'SUPER EASY · KIDS', theme: 'tropic', build: buildFirstRide, gold: 420, silver: 600 },
  { id: 'palm', name: 'PALM VALLEY', sub: 'EASY · TROPICAL MORNING', theme: 'tropic', build: buildPalmValley, gold: 900, silver: 1260 },
  { id: 'terrace', name: 'TERRACE CLIMB', sub: 'MEDIUM · CLIMBING + PADDIES', theme: 'tropic', build: buildTerraceClimb, gold: 900, silver: 1260 },
  { id: 'rock', name: 'ROCK GARDEN', sub: 'MEDIUM · TECHNICAL + RIVER', theme: 'tropic', build: buildRockGarden, gold: 780, silver: 1080 },
  { id: 'water', name: 'WATER SKIP', sub: 'MEDIUM · SKIM THE LAKES', theme: 'tropic', build: buildWaterSkip, gold: 660, silver: 900 },
  { id: 'kelingking', name: 'KELINGKING CLIFFS', sub: 'MEDIUM · DOWN THE RIDGE · TIDE POOLS · THE ARCH', theme: 'cliffs', build: buildKelingking, gold: 2040, silver: 2700, rev: 3 },
  { id: 'charm', name: 'CHARM CITY', sub: 'MEDIUM · HIGHWAY · FEDERAL HILL · THE HARBOR', theme: 'city', build: buildCharmCity, gold: 1830, silver: 2440, rev: 2 },
  { id: 'frost', name: 'FROSTBITE PASS', sub: 'MEDIUM · SNOW + SLIPPERY ICE', theme: 'snow', build: buildFrostbitePass, gold: 900, silver: 1200 },
  { id: 'moon', name: 'MOON BASE', sub: 'MEDIUM · LOW GRAVITY · BIG FLOATS', theme: 'moon', build: buildMoonBase, gold: 1380, silver: 1860 },
  { id: 'drop', name: 'DROP ZONE', sub: 'HARD · OUT THE BACK OF A CARGO PLANE · HUGE AIR', theme: 'snow', build: buildDropZone, gold: 840, silver: 1020 },
  { id: 'skip', name: 'SKIPPING STONE', sub: 'HARD · HUGE JUMPS ONTO LAKES · SKIM, SKIP · 5 SECONDS OF AIR', theme: 'tropic', build: buildSkippingStone, gold: 1400, silver: 1700 },
  { id: 'gauntlet', name: 'THE GAUNTLET', sub: 'HARD · TRIALS · JUNKYARD · QUARRY · LOGS · CONSTRUCTION', theme: 'city', build: buildGauntlet, gold: 3000, silver: 3900 },
  { id: 'tiers', name: 'TEMPLE TIERS', sub: 'HARD · JUMP UP · SKIM THE WATER TIERS', theme: 'tropic', build: buildTempleTiers, gold: 660, silver: 960 },
  { id: 'coast', name: 'COASTAL TRAIL', sub: 'HARD · SUNSET COAST', theme: 'sunset', build: buildCoastalTrail, gold: 1020, silver: 1440, rev: 2 },
  { id: 'bigair', name: 'BIG AIR', sub: 'HARD · FIVE GIANT JUMPS · 6 SECONDS IN THE CANYON', theme: 'sunset', build: buildBigAir, gold: 1800, silver: 2200 },
  { id: 'doubles', name: 'CANYON DOUBLES', sub: 'HARD · MOTOCROSS JUMPS', theme: 'sunset', build: buildCanyonDoubles, gold: 840, silver: 1140 },
  { id: 'mega', name: 'MEGA RAMP', sub: 'HARD · THE TOWER · QUARTER PIPES · MEGA GAPS', theme: 'sunset', build: buildMegaRamp, gold: 1740, silver: 2160, rev: 2 },
  { id: 'jet', name: 'JETPACK JUNGLE', sub: 'SECRET · FIND THE JETPACK', theme: 'tropic', build: buildJetpackJungle, gold: 1050, silver: 1380 },
  { id: 'flips', name: 'FLIP SCHOOL', sub: 'PRACTICE · FLIPS & LANDINGS', theme: 'tropic', build: buildFlipSchool, gold: 0, silver: 0, mode: 'flips' },
  { id: 'wheelie', name: 'WHEELIE PARK', sub: 'PRACTICE · WHEELIES & TABLETOPS', theme: 'tropic', build: buildWheeliePark, gold: 0, silver: 0, mode: 'wheelie' }
];

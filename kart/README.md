# SteezKart (Game-3 lab)

Kart-style drift racer built on a real vehicle sim. Play: https://sketchyz28.github.io/Game-3/kart/

- `js/physics.js` — the car sim (fixed 360 Hz): suspension, kingpin steering geometry (KPI, caster, scrub, trail -> steering jacking + self-aligning torque + self-steer), camber/toe, combined-slip tyres, welded diff, gearbox, brakes with bias, e-brake with clutch-in, controller assists, drift boost. Runs headless in Node too.
- `js/track.js` — Steez Ring: elevation, banking, kerbs, runoff, tyre walls, baked into a height/distance grid.
- `js/game.js` — three.js scene, car model, effects, cameras, replays with SteezyDrone-style drone cams, HUD, garage, menus.
- `js/input.js` — keyboard, controllers, sim wheels (setup wizard), sequential / paddle / H-pattern shifters, touch + tilt. `js/ffb.js` — WebHID force feedback for Moza (USB PID) and Logitech G25/G27/G29/DFGT (beta). `js/haptics.js` — rumble.
- `assets/steezkart.glb` — the SteezKart model (original design). `lib/` — three.js r160 (MIT).

Build 2026-12-23f

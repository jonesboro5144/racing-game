# EMBERLINE GP — Canyon Rush

[![make.fun](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/bounty/best-racing-game-20261202-2000)
[![rank](https://make.fun/badge/best-racing-game-20261202-2000/jonesboro5144/racing-game/rank.svg)](https://make.fun/bounty/best-racing-game-20261202-2000)
[![reward](https://make.fun/badge/best-racing-game-20261202-2000/jonesboro5144/racing-game/reward.svg)](https://make.fun/bounty/best-racing-game-20261202-2000)

A 3-lap dusk canyon race against five rivals, built for the
[make.fun "Make the best racing game" bounty](https://make.fun/bounty/best-racing-game-20261202-2000).
Top-down 2D canvas, no libraries, no network: open `game/index.html` in a
desktop browser and drive.

- **The circuit**: a loop you can recognise from one screenshot — main
  straight, T1 right-hander, fast kink, a tight hairpin, an S-chicane and a
  long sweeping carousel, all at sunset in a desert canyon.
- **The race**: 3 laps, 6 cars with different pace and grip, a live field
  that stays close through rubber-banding, lap counter, speed readout,
  minimap, best lap and a chequered finish that means something.
- **The feel**: drift with smoke and skid marks, speed streaks at full
  throttle, a start-light countdown, wall scrapes with sparks and shake,
  and a synthesised engine that follows your speed.
- **Controls**: Arrow keys or WASD to drive, Space to brake, P to pause,
  Enter to start and to race again. Click works too.

## Play it

```sh
node serve.ts
# open http://localhost:8080
```

## Layout

- `main.ts` — the hand-in program: copies `game/` and `screenshots/` to
  `/output` and writes `dossier.json`.
- `game/` — the playable game as static files: `index.html` plus
  `src/config.js` (tuning, track, roster), `src/track.js` (circuit
  geometry), `src/physics.js` (car movement and drift), `src/ai.js` (the
  five rival drivers), `src/particles.js` (smoke, skids, sparks),
  `src/audio.js` (synthesised sound), `src/input.js` (keyboard and
  pointer), `src/render.js` (everything you see), `src/main.js` (the race
  state machine) and `src/shots.js` (the staged screenshot scenes).
- `screenshots/` — 4 real renders of the game's own code.
- `vendor/makefun-game.ts` — the kit's library, unchanged.

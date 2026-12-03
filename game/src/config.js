// EMBERLINE GP — tuning, track shape and the six-car roster.
// One job: every number the rest of the game reads, so balancing is one edit.

// World: the circuit lives in a 2800 x 1900 box; the camera follows the player.
export const WORLD = { width: 2800, height: 1900 };

// The circuit, as control points for a Catmull-Rom loop (canvas coords, y down).
// Shape, in driving order: main straight, T1 right-hander, fast kink up the
// right side, a tight hairpin at the top, an S-chicane down the middle, then a
// long sweeping carousel back onto the straight. Corners reward braking early:
// the hairpin and the chicane are slow, the carousel and the kink are fast.
export const TRACK_POINTS = [
  [320, 1520], // start/finish straight
  [900, 1520],
  [1500, 1510],
  [2050, 1460], // T1 approach
  [2380, 1310], // T1, right-hander
  [2470, 990], // right side, climbing
  [2400, 640], // fast kink
  [2150, 380], // top right
  [1750, 300], // hairpin entry
  [1450, 320], // hairpin apex, the slowest corner
  [1280, 490], // hairpin exit
  [1150, 760], // S-chicane, left
  [980, 1010], // S-chicane, right
  [760, 1180], // carousel entry
  [480, 1300], // carousel, long sweeper
  [300, 1420], // back onto the straight
];
export const TRACK_WIDTH = 116;
export const TRACK_HALF_WIDTH = TRACK_WIDTH / 2;

// Race setup.
export const RACE_LAPS = 3;
export const CAR_COUNT = 6;
export const COUNTDOWN_STEP_MS = 900;

// Car physics (pixels, seconds). Top speed is in px/s; the HUD shows km/h at
// SPEED_SCALE px/s per km/h so 560 px/s reads as a believable 202 km/h.
export const SPEED_SCALE = 2.77;
export const CAR_LENGTH = 36;
export const CAR_WIDTH = 19;
export const CAR_RADIUS = 17;

// The six cars. Same chassis, different character: top speed, acceleration,
// grip and a driving style number the AI reads. The player is EMBER.
export const CARS = [
  { name: 'EMBER', color: '#ff7a1a', dark: '#c24e00', topSpeed: 565, accel: 440, grip: 1.0, style: 1.0, player: true },
  { name: 'VOLT', color: '#22d3ee', dark: '#0e7490', topSpeed: 572, accel: 425, grip: 0.98, style: 0.97, player: false },
  { name: 'JADE', color: '#4ade80', dark: '#15803d', topSpeed: 558, accel: 455, grip: 1.04, style: 1.0, player: false },
  { name: 'ROSE', color: '#f472b6', dark: '#be185d', topSpeed: 568, accel: 435, grip: 0.96, style: 1.03, player: false },
  { name: 'GOLD', color: '#facc15', dark: '#a16207', topSpeed: 552, accel: 460, grip: 1.06, style: 0.94, player: false },
  { name: 'VIOLET', color: '#a78bfa', dark: '#6d28d9', topSpeed: 562, accel: 430, grip: 1.0, style: 0.99, player: false },
];

// How close the field stays: an AI ahead of the player loses a little pace,
// one behind gains a little, so a race stays a race for all three laps.
export const RUBBER_BAND = 0.12;
export const RUBBER_BAND_RANGE = 900;

// Dusk canyon palette.
export const COLORS = {
  sand: '#3a2a22',
  sandDark: '#2e211b',
  asphalt: '#33363d',
  asphaltEdge: '#454a54',
  curbRed: '#d43d2a',
  curbWhite: '#e8e4da',
  grassTuft: '#5c6b3c',
  rock: '#6b4a3a',
  cactus: '#4d7a4a',
  tire: '#1c1e24',
  grandstand: '#7a5a34',
  line: '#e8e4da',
};

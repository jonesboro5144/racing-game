// Boot and the one loop: input is read every frame, the world advances in
// fixed 1/60 s steps, and the renderer paints what is there. The race moves
// between five screens: title, countdown, race, paused and results.
//
// ?seed=N fixes the world. ?shot=start|cover|race|finish (with &seed=N)
// stages that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.
import { CARS, CAR_COUNT, COUNTDOWN_STEP_MS, RACE_LAPS } from './config.js';
import { getTrackLength, nearestSample, pointAt } from './track.js';
import { createCar, separateCars, stepCar } from './physics.js';
import { createDriver, driveAi } from './ai.js';
import { createParticles, emitForCar, pushSparks, stepParticles } from './particles.js';
import { createAudio, ensureAudio, playCountdown, playFinish, playThud, updateAudio } from './audio.js';
import { ACTION_CONFIRM, ACTION_PAUSE, createInput } from './input.js';
import { SCREEN_COUNTDOWN, SCREEN_PAUSED, SCREEN_RACE, SCREEN_RESULTS, SCREEN_TITLE, createRenderer } from './render.js';
import { stageShot } from './shots.js';

const STEP = 1 / 60;
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

function mulberry32(seedValue) {
  let a = seedValue >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const renderer = createRenderer(canvas, seed);
const input = createInput();
input.attach();
const audio = createAudio();
const particles = createParticles();
const random = mulberry32(seed);

const trackLength = getTrackLength();

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem('emberline-best-lap') ?? '0', 10) / 1000 || 0;
  } catch {
    return 0;
  }
}

function saveBest(seconds) {
  try {
    window.localStorage.setItem('emberline-best-lap', String(Math.round(seconds * 1000)));
  } catch {
    // Storage can be off: the best lap then lasts this visit only.
  }
}

/** Grid slots: two columns, staggered, behind the start line. */
function gridSlot(index) {
  const row = Math.floor(index / 2);
  const col = index % 2;
  const back = 30 + row * 64;
  const side = col === 0 ? -30 : 30;
  const at = pointAt(-back);
  const dir = at.direction;
  return {
    x: at.point[0] + -dir[1] * side,
    y: at.point[1] + dir[0] * side,
    angle: Math.atan2(dir[1], dir[0]),
  };
}

function createRace() {
  const cars = CARS.slice(0, CAR_COUNT).map((spec, i) => {
    const slot = gridSlot(i);
    const car = createCar(spec, slot.x, slot.y, slot.angle);
    // The grid sits behind the line, so lap starts at -1: progress is then
    // lap * length + along, negative behind the line and continuous across it.
    // lap -1 -> 0 is the first crossing (lap 1 done), lap 2 is the finish.
    car.lap = -1;
    car.sample = nearestSample(slot.x, slot.y, 0).index;
    return car;
  });
  const drivers = cars.filter((c) => !c.player).map((car) => createDriver(car, random));
  return {
    screen: SCREEN_TITLE,
    cars,
    drivers,
    player: cars.find((c) => c.player),
    time: 0,
    raceTime: 0,
    countdownAt: 0,
    countdownStep: -1,
    lap: 1,
    position: CAR_COUNT,
    wrongWay: false,
    finalLap: false,
    totalTime: 0,
    bestLap: readBest() || Infinity,
    standings: [],
    lapStart: 0,
    lastSample: 0,
    finishedCount: 0,
  };
}

let race = createRace();

function positions() {
  return [...race.cars].sort((a, b) => b.progress - a.progress);
}

function updatePositions() {
  const ordered = positions();
  race.position = ordered.findIndex((c) => c.player) + 1;
}

function lapCrossed(car, prevLap, now) {
  if (prevLap < car.lap) {
    const lapTime = now - car.lapStart;
    car.lapStart = now;
    if (lapTime > 5 && lapTime < 600) {
      car.lapTimes.push(lapTime);
      if (lapTime < car.bestLap) car.bestLap = lapTime;
    }
    return true;
  }
  return false;
}

function finishRace() {
  race.screen = SCREEN_RESULTS;
  race.totalTime = race.raceTime;
  // Order by who finished first, then by how far the rest have got: a car
  // that crossed a fraction earlier must not rank behind on a crossing
  // overshoot of a few pixels.
  const finished = race.cars.filter((c) => c.finished).sort((a, b) => a.finishTime - b.finishTime);
  const racing = race.cars.filter((c) => !c.finished).sort((a, b) => b.progress - a.progress);
  const ordered = [...finished, ...racing];
  race.position = ordered.findIndex((c) => c.player) + 1;
  race.standings = ordered.map((car) => ({
    name: car.name,
    color: car.color,
    player: car.player,
    // Finished cars show their time; the rest show an estimate from the gap
    // back to the winner, at a typical 350 px/s.
    time: car.finished ? car.finishTime : race.raceTime + Math.max(0, (race.player.progress - car.progress) / 350),
  }));
  if (race.bestLap < Infinity) saveBest(Math.min(race.bestLap, race.player.bestLap));
  playFinish(audio);
}

function step(dt) {
  race.time += dt;
  const player = race.player;
  if (race.screen === SCREEN_TITLE) {
    if (input.consume(ACTION_CONFIRM)) {
      ensureAudio(audio);
      race.screen = SCREEN_COUNTDOWN;
      race.countdownAt = race.time;
      race.countdownStep = -1;
      playCountdown(audio, 0);
    }
    return;
  }
  if (race.screen === SCREEN_COUNTDOWN) {
    const stepIndex = Math.floor((race.time - race.countdownAt) / (COUNTDOWN_STEP_MS / 1000));
    if (stepIndex !== race.countdownStep && stepIndex <= 3) {
      race.countdownStep = stepIndex;
      playCountdown(audio, stepIndex);
    }
    if (race.countdownStep >= 3) {
      race.screen = SCREEN_RACE;
      race.raceTime = 0;
      race.lapStart = 0;
      for (const car of race.cars) car.lapStart = 0;
    }
    return;
  }
  if (race.screen === SCREEN_RACE) {
    race.raceTime += dt;
    const events = [];
    // Player.
    const drive = input.drive();
    if (drive.throttle > 0 || drive.brake > 0) ensureAudio(audio);
    const prevLap = player.lap;
    stepCar(player, drive, dt, events);
    if (lapCrossed(player, prevLap, race.raceTime)) {
      // Display lap: lap -1 is the grid (lap 1), lap 0 is still lap 1 — the
      // first crossing starts lap 1, the second ends it. Finish after the
      // fourth crossing, when lap 3 is done.
      race.lap = Math.min(RACE_LAPS, Math.max(1, player.lap + 1));
      race.bestLap = player.bestLap;
      if (race.lap === RACE_LAPS) race.finalLap = true;
      if (player.lap >= RACE_LAPS) {
        player.finished = true;
        player.finishTime = race.raceTime;
        finishRace();
        return;
      }
    }
    // Wrong way: the player's progress is falling for a while.
    race.wrongWay = player.progress < race.lastSample - 30;
    race.lastSample = Math.max(race.lastSample, player.progress);
    // AI drivers.
    for (const driver of race.drivers) {
      const car = driver.car;
      if (car.finished) continue;
      const aiDrive = driveAi(driver, race.raceTime, player.progress, random);
      const before = car.lap;
      stepCar(car, aiDrive, dt, events);
      if (lapCrossed(car, before, race.raceTime) && car.lap >= RACE_LAPS && !car.finished) {
        car.finished = true;
        car.finishTime = race.raceTime;
        race.finishedCount += 1;
      }
    }
    // Bumps between cars.
    for (let i = 0; i < race.cars.length; i += 1) {
      for (let j = i + 1; j < race.cars.length; j += 1) {
        separateCars(race.cars[i], race.cars[j], events);
      }
    }
    // Particles and sound from what happened.
    for (const car of race.cars) emitForCar(particles, car);
    for (const e of events) {
      if (e.type === 'scrape') {
        pushSparks(particles, player.x, player.y, e.strength);
        playThud(audio, e.strength);
      } else if (e.type === 'bump') {
        playThud(audio, e.strength);
      }
    }
    stepParticles(particles, dt);
    updateAudio(audio, Math.abs(player.speed), player.topSpeed, player.drift);
    updatePositions();
    if (input.consume(ACTION_PAUSE)) race.screen = SCREEN_PAUSED;
    return;
  }
  if (race.screen === SCREEN_PAUSED) {
    if (input.consume(ACTION_PAUSE) || input.consume(ACTION_CONFIRM)) race.screen = SCREEN_RACE;
    return;
  }
  if (race.screen === SCREEN_RESULTS) {
    if (input.consume(ACTION_CONFIRM)) {
      race = createRace();
      race.screen = SCREEN_COUNTDOWN;
      race.countdownAt = race.time;
      race.countdownStep = -1;
    }
  }
}

function view() {
  return {
    time: race.time,
    player: race.player,
    cars: race.cars,
    particles,
    race: {
      screen: race.screen,
      lap: race.lap,
      position: race.position,
      time: race.raceTime,
      bestLap: race.bestLap,
      countdownStep: race.countdownStep,
      wrongWay: race.wrongWay,
      finalLap: race.finalLap,
      totalTime: race.totalTime,
      standings: race.standings,
    },
  };
}

function resize() {
  renderer.resize(window.innerWidth, window.innerHeight);
}
window.addEventListener('resize', resize);
resize();

// Test and screenshot hooks: the live test reads the race through these.
window.__race = () => ({
  screen: race.screen,
  lap: race.lap,
  position: race.position,
  playerSpeed: race.player.speed,
  playerProgress: race.player.progress,
  playerLap: race.player.lap,
  cars: race.cars.map((c) => ({ name: c.name, progress: Math.round(c.progress), lap: c.lap, x: Math.round(c.x), y: Math.round(c.y) })),
});

if (shot) {
  // Staged screenshot: play the real rules forward, paint twice, signal ready.
  const scene = stageShot(shot, race, { random, particles });
  let painted = 0;
  function paint() {
    renderer.draw(view());
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else {
      const label = race.screen === SCREEN_RESULTS
        ? `FINISH P${race.position} — ${race.player.name}`
        : `${race.screen} lap ${race.lap} pos ${race.position}`;
      status.textContent = label;
      window.__shotReady = true;
    }
  }
  requestAnimationFrame(paint);
} else {
  let last = performance.now();
  let acc = 0;
  function frame(now) {
    const elapsed = Math.min(MAX_FRAME, (now - last) / 1000);
    last = now;
    acc += elapsed;
    let guard = 0;
    while (acc >= STEP && guard < 8) {
      step(STEP);
      acc -= STEP;
      guard += 1;
    }
    if (guard >= 8) acc = 0;
    renderer.draw(view());
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

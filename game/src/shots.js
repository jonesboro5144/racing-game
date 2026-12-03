// The screenshot scenes behind ?shot=start|cover|race|finish. Each one plays
// the real rules forward from a fresh race for a fixed time, steered by the
// same AI that drives the opponents, so every frame is what a real race
// looks like and the same seed always gives the same frame.
import { RACE_LAPS } from './config.js';
import { createDriver, driveAi } from './ai.js';
import { stepCar } from './physics.js';
import { emitForCar, stepParticles } from './particles.js';
import { SCREEN_COUNTDOWN, SCREEN_RACE, SCREEN_RESULTS } from './render.js';

const STEP = 1 / 60;

/** One fixed step of the race with every car on autopilot. */
function simulateStep(race, drivers, playerDriver, dt, random, particles) {
  const events = [];
  const player = race.player;
  const prevLap = player.lap;
  stepCar(player, driveAi(playerDriver, race.raceTime, player.progress, random), dt, events);
  if (prevLap < player.lap) {
    const lapTime = race.raceTime - player.lapStart;
    player.lapStart = race.raceTime;
    if (lapTime > 5 && lapTime < 600) {
      player.lapTimes.push(lapTime);
      if (lapTime < player.bestLap) player.bestLap = lapTime;
    }
    race.lap = Math.min(RACE_LAPS, Math.max(1, player.lap + 1));
    race.bestLap = player.bestLap;
    if (race.lap === RACE_LAPS) race.finalLap = true;
  }
  for (const driver of drivers) {
    const car = driver.car;
    if (car.finished) continue;
    const before = car.lap;
    stepCar(car, driveAi(driver, race.raceTime, player.progress, random), dt, events);
    if (before < car.lap) {
      const lapTime = race.raceTime - car.lapStart;
      car.lapStart = race.raceTime;
      if (lapTime > 5 && lapTime < 600) {
        car.lapTimes.push(lapTime);
        if (lapTime < car.bestLap) car.bestLap = lapTime;
      }
      if (car.lap >= RACE_LAPS) {
        car.finished = true;
        car.finishTime = race.raceTime;
      }
    }
  }
  for (const car of race.cars) emitForCar(particles, car);
  stepParticles(particles, dt);
  race.raceTime += dt;
}

/** Run the race forward `seconds` of green-flag racing. */
function simulate(race, seconds, context) {
  const { random, particles } = context;
  const playerDriver = createDriver(race.player, random);
  const drivers = race.drivers;
  race.screen = SCREEN_RACE;
  race.raceTime = 0;
  for (const car of race.cars) car.lapStart = 0;
  const steps = Math.floor(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    simulateStep(race, drivers, playerDriver, STEP, random, particles);
    if (race.player.lap >= RACE_LAPS) break;
  }
  // Order by who finished first, then by how far the rest have got: a car
  // that crossed a fraction earlier must not rank behind on a crossing
  // overshoot of a few pixels.
  const finished = race.cars.filter((c) => c.finished).sort((a, b) => a.finishTime - b.finishTime);
  const racing = race.cars.filter((c) => !c.finished).sort((a, b) => b.progress - a.progress);
  const ordered = [...finished, ...racing];
  race.position = ordered.findIndex((c) => c.player) + 1;
  return ordered;
}

function buildStandings(race, ordered) {
  return ordered.map((car) => ({
    name: car.name,
    color: car.color,
    player: car.player,
    // Finished cars show their time; the rest show an estimate from the gap
    // back to the winner, at a typical 350 px/s.
    time: car.finished ? car.finishTime : race.raceTime + Math.max(0, (race.player.progress - car.progress) / 350),
  }));
}

/**
 * Stage one named scene on the race object. Returns { screen, best } for the
 * renderer: the screen to paint and the best lap to show.
 */
export function stageShot(name, race, context) {
  const { random, particles } = context;
  if (name === 'start') {
    // The grid under the lights: second lamp lit, engines ready.
    race.screen = SCREEN_COUNTDOWN;
    race.countdownStep = 1;
    return { screen: SCREEN_COUNTDOWN, best: race.bestLap };
  }
  if (name === 'cover') {
    // The final lap, the pack crossing the line at full speed on the main
    // straight: the shot that has to sell the game at a glance.
    const ordered = simulate(race, 34, context);
    race.screen = SCREEN_RACE;
    race.standings = buildStandings(race, ordered);
    return { screen: SCREEN_RACE, best: race.bestLap };
  }
  if (name === 'race') {
    // Lap 2, a close battle on the back straight at full speed.
    const ordered = simulate(race, 24, context);
    race.screen = SCREEN_RACE;
    race.standings = buildStandings(race, ordered);
    return { screen: SCREEN_RACE, best: race.bestLap };
  }
  if (name === 'finish') {
    // The chequered flag: the player has finished, results on screen.
    const ordered = simulate(race, 600, context);
    race.player.finished = true;
    race.player.finishTime = race.raceTime;
    race.totalTime = race.raceTime;
    race.screen = SCREEN_RESULTS;
    race.standings = buildStandings(race, ordered);
    return { screen: SCREEN_RESULTS, best: race.bestLap };
  }
  // Unknown shot name: the title screen, so the frame is never blank.
  race.screen = SCREEN_COUNTDOWN;
  race.countdownStep = 0;
  return { screen: SCREEN_COUNTDOWN, best: race.bestLap };
}

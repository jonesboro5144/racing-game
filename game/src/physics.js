// Car physics: one job, how a car moves. An arcade velocity model — the car
// has a heading and a velocity vector, so steering hard at speed leaves the
// velocity behind the nose and the car drifts, with grip pulling it back.
import { CAR_LENGTH, CAR_RADIUS, CAR_WIDTH, TRACK_HALF_WIDTH } from './config.js';
import { directionAt, lateralOffset, trackPosition } from './track.js';

/** A fresh car on the grid, facing along the road at a grid slot. */
export function createCar(spec, x, y, angle) {
  return {
    name: spec.name,
    color: spec.color,
    dark: spec.dark,
    topSpeed: spec.topSpeed,
    accel: spec.accel,
    grip: spec.grip,
    style: spec.style,
    player: !!spec.player,
    x,
    y,
    angle,
    vx: 0,
    vy: 0,
    speed: 0,
    drift: 0,
    offRoad: false,
    sample: 0,
    lap: 0,
    progress: 0,
    lapStartTime: 0,
    lapTimes: [],
    bestLap: Infinity,
    finished: false,
    finishTime: 0,
    shake: 0,
    smoke: 0,
    steerVisual: 0,
  };
}

/**
 * One fixed step. `drive` is { throttle 0..1, brake 0..1, steer -1..1 }.
 * Returns nothing; the car is updated in place and `events` collects
 * { type: 'scrape' | 'bump', strength } for sound and shake.
 */
export function stepCar(car, drive, dt, events) {
  const forwardX = Math.cos(car.angle);
  const forwardY = Math.sin(car.angle);
  const perpX = -forwardY;
  const perpY = forwardX;

  // Speed along the nose and sideways across it.
  let forwardSpeed = car.vx * forwardX + car.vy * forwardY;
  let lateralSpeed = car.vx * perpX + car.vy * perpY;

  // Engine and brakes, along the nose.
  if (drive.throttle > 0) {
    const pull = car.accel * drive.throttle * Math.max(0, 1 - forwardSpeed / car.topSpeed);
    forwardSpeed += pull * dt;
  }
  if (drive.brake > 0) {
    if (forwardSpeed > 5) forwardSpeed -= 720 * drive.brake * dt;
    else forwardSpeed -= 160 * drive.brake * dt; // reverse, capped below
    if (forwardSpeed < -130) forwardSpeed = -130;
  }

  // Steering: sharper at moderate speed, calmer flat-out, weak when crawling.
  const absSpeed = Math.abs(forwardSpeed);
  const speedFactor = Math.min(1, absSpeed / 140) * (1 - Math.min(0.45, absSpeed / 1600));
  const turnRate = drive.steer * 3.0 * speedFactor;
  car.angle += turnRate * dt * (forwardSpeed >= 0 ? 1 : -1);
  car.steerVisual += (drive.steer - car.steerVisual) * Math.min(1, dt * 10);

  // Grip pulls the sideways velocity back toward the nose. Hard steering at
  // speed overwhelms it for a moment: that is the drift, and it smokes.
  const wantDrift = Math.abs(drive.steer) > 0.75 && absSpeed > 300 && drive.throttle > 0.3;
  const gripRate = (wantDrift ? 2.1 : 7.5) * car.grip;
  lateralSpeed *= Math.max(0, 1 - gripRate * dt);
  car.drift = Math.abs(lateralSpeed) > 55 ? Math.min(1, car.drift + dt * 4) : Math.max(0, car.drift - dt * 3);
  car.smoke = car.drift > 0.25 ? car.drift : 0;

  // Drag: air always, sand much more. Off the road the car also loses top end.
  const drag = car.offRoad ? 1.5 : 0.32;
  forwardSpeed *= Math.max(0, 1 - drag * dt);
  if (car.offRoad && forwardSpeed > 230) forwardSpeed = 230;

  // Recompose the velocity from the (possibly turned) nose.
  const nx = Math.cos(car.angle);
  const ny = Math.sin(car.angle);
  const npx = -ny;
  const npy = nx;
  car.vx = nx * forwardSpeed + npx * lateralSpeed;
  car.vy = ny * forwardSpeed + npy * lateralSpeed;
  car.x += car.vx * dt;
  car.y += car.vy * dt;
  car.speed = Math.hypot(car.vx, car.vy);

  // Where the car is on the circuit now.
  const pos = trackPosition(car.x, car.y, car.sample, car.lap);
  car.sample = pos.index;
  car.lap = pos.lap;
  car.progress = pos.progress;
  car.offRoad = !pos.onRoad;

  // The wall: past the runoff the car is pushed back and loses speed.
  const wallAt = TRACK_HALF_WIDTH + 46;
  if (pos.dist > wallAt) {
    const dir = directionAt(pos.index);
    const lat = lateralOffset(car.x, car.y, pos.index);
    const push = pos.dist - wallAt;
    const sign = lat >= 0 ? 1 : -1;
    car.x -= -dir[1] * sign * push;
    car.y -= dir[0] * sign * push;
    // Kill the velocity component pointing into the wall.
    const intoWall = car.vx * -dir[1] * sign + car.vy * dir[0] * sign;
    if (intoWall > 0) {
      car.vx -= -dir[1] * sign * intoWall * 1.4;
      car.vy -= dir[0] * sign * intoWall * 1.4;
      car.speed = Math.hypot(car.vx, car.vy);
      car.shake = Math.min(1, car.shake + 0.55);
      events.push({ type: 'scrape', strength: Math.min(1, intoWall / 300) });
    }
  }
  car.shake = Math.max(0, car.shake - dt * 2.2);
}

/** Push two overlapping cars apart, so a bump reads as a nudge, not a trap.
 * Positional only, and stronger than the overlap: a speed exchange here
 * would run every step the cars touch and drain the follower to a standstill.
 */
export function separateCars(a, b, events) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const d = Math.hypot(dx, dy);
  const min = CAR_LENGTH * 0.82;
  if (d === 0 || d >= min) return;
  const push = (min - d) / 2 + 1;
  const ux = dx / d;
  const uy = dy / d;
  a.x -= ux * push;
  a.y -= uy * push;
  b.x += ux * push;
  b.y += uy * push;
  a.shake = Math.min(1, a.shake + 0.35);
  b.shake = Math.min(1, b.shake + 0.35);
  events.push({ type: 'bump', strength: 0.5 });
}

/** A car's silhouette corners, for drawing and for the minimap. */
export function carCorners(car) {
  const c = Math.cos(car.angle);
  const s = Math.sin(car.angle);
  const hl = CAR_LENGTH / 2;
  const hw = CAR_WIDTH / 2;
  return [
    [car.x + c * hl - s * hw, car.y + s * hl + c * hw],
    [car.x + c * hl + s * hw, car.y + s * hl - c * hw],
    [car.x - c * hl + s * hw, car.y - s * hl - c * hw],
    [car.x - c * hl - s * hw, car.y - s * hl + c * hw],
  ];
}

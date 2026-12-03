// The five AI drivers: one job, turning a car on the circuit into a racer.
// Each one chases a point ahead on the racing line, brakes for corners by how
// sharply the road turns ahead, and runs a little faster or slower so the
// field stays close to the player for the whole race.
import { RUBBER_BAND, RUBBER_BAND_RANGE, TRACK_HALF_WIDTH } from './config.js';
import { curvatureAhead, directionAt, distanceAt, getSampleCount, lateralOffset, pointAt } from './track.js';

/** A driver's memory: its preferred line across the road and when it last changed it. */
export function createDriver(car, random) {
  return {
    car,
    lineOffset: (random() - 0.5) * TRACK_HALF_WIDTH * 0.9,
    lineChangeAt: 0,
    targetSpeed: car.topSpeed,
    stuckTime: 0,
    reversingUntil: 0,
    wrongWayTime: 0,
  };
}

/**
 * Drive one step. Returns { throttle, brake, steer }. `raceTime` is seconds
 * since the green light; `playerProgress` is the player's total progress, for
 * the rubber band; `random` picks a new line when the driver wants one.
 */
export function driveAi(driver, raceTime, playerProgress, random) {
  const car = driver.car;
  const n = getSampleCount();

  // Unstick: a car pinned against a wall or another car reverses out instead
  // of pushing into it forever. The brake at low speed is reverse. Not in
  // the opening seconds: every car is still at the lights then.
  if (car.speed < 45 && raceTime > 3) driver.stuckTime += 1 / 60;
  else driver.stuckTime = 0;
  if (driver.stuckTime > 1.2 && raceTime > driver.reversingUntil) {
    driver.reversingUntil = raceTime + 0.8;
    driver.stuckTime = 0;
  }
  if (raceTime < driver.reversingUntil) {
    // Reverse straight back: steering while reversing only turns the car
    // around, and a spun car is what got it stuck in the first place.
    return { throttle: 0, brake: 1, steer: 0 };
  }

  // A fresh line across the road every few seconds, so no two cars sit on
  // top of each other and the field looks alive.
  if (raceTime - driver.lineChangeAt > 4 + driver.car.style * 2) {
    driver.lineOffset = (random() - 0.5) * TRACK_HALF_WIDTH * 0.85;
    driver.lineChangeAt = raceTime;
  }

  // Look ahead: a short look, so the target stays on the road in front of
  // the car. A far look cuts the hairpin across the infield, because the
  // point 400 px ahead along the road is behind the car in a straight line.
  const lookAhead = 14 + Math.floor((car.speed / car.topSpeed) * 22);
  const aheadIndex = (car.sample + lookAhead) % n;
  const ahead = pointAt(distanceAt(aheadIndex));
  const dir = directionAt(car.sample);

  // The target point: the road ahead, shifted across it onto this driver's line.
  const leftX = -dir[1];
  const leftY = dir[0];
  const tx = ahead.point[0] + leftX * driver.lineOffset;
  const ty = ahead.point[1] + leftY * driver.lineOffset;

  // Steer toward it: the angle between the nose and the target.
  const dx = tx - car.x;
  const dy = ty - car.y;
  const targetAngle = Math.atan2(dy, dx);
  let diff = targetAngle - car.angle;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  const steer = Math.max(-1, Math.min(1, diff * 3.0));

  // Spun around and crawling: a car cannot turn in place, and reversing
  // with the brake only drives it backwards down the road. After a second
  // of it, point the nose back down the road — a spin recovery, the same
  // reset a human player gets — and let the grip sort the slide out.
  const roadDir = directionAt(car.sample);
  const roadAngle = Math.atan2(roadDir[1], roadDir[0]);
  let roadDiff = roadAngle - car.angle;
  while (roadDiff > Math.PI) roadDiff -= Math.PI * 2;
  while (roadDiff < -Math.PI) roadDiff += Math.PI * 2;
  if (Math.abs(roadDiff) > 2.0 && car.speed < 60) driver.wrongWayTime += 1 / 60;
  else driver.wrongWayTime = 0;
  if (driver.wrongWayTime > 1.0) {
    car.angle = roadAngle;
    driver.wrongWayTime = 0;
  }

  // Facing far off the road's direction: scrub speed and turn, don't charge
  // on. No brake at low speed: the brake is reverse, and reversing here
  // only drives the car backwards down the road.
  if (Math.abs(diff) > 1.0) {
    return { throttle: 0, brake: car.speed > 150 ? 0.8 : 0, steer };
  }

  // Brake for the corner ahead: the sharper the turn, the slower the target.
  // Look far enough ahead to brake early instead of standing on the brakes.
  const curve = curvatureAhead(car.sample, 48);
  let want = car.topSpeed * (1 - curve * 0.55) * car.style;

  // Rubber band: ahead of the player, ease off; behind, press on.
  const gap = playerProgress - car.progress;
  const band = Math.max(-RUBBER_BAND, Math.min(RUBBER_BAND, (gap / RUBBER_BAND_RANGE) * RUBBER_BAND));
  want *= 1 + band;
  driver.targetSpeed = want;

  // Off the road, steer at the centreline itself and drive back to it.
  // No brake: at low speed the brake is reverse, and reversing here only
  // digs the car deeper into the runoff.
  const lat = lateralOffset(car.x, car.y, car.sample);
  if (Math.abs(lat) > TRACK_HALF_WIDTH * 0.92) {
    const p = pointAt(distanceAt(car.sample)).point;
    const backAngle = Math.atan2(p[1] - car.y, p[0] - car.x);
    let backDiff = backAngle - car.angle;
    while (backDiff > Math.PI) backDiff -= Math.PI * 2;
    while (backDiff < -Math.PI) backDiff += Math.PI * 2;
    return { throttle: 0.55, brake: 0, steer: Math.max(-1, Math.min(1, backDiff * 3.0)) };
  }

  const speed = car.speed;
  if (speed < want - 12) return { throttle: 1, brake: 0, steer };
  if (speed > want + 25) return { throttle: 0.12, brake: 0.85, steer };
  return { throttle: 0.55, brake: 0, steer };
}

// Visual effects only. Each fixed step reads the existing car and contact state.
import { CAR_LENGTH } from './config.js';

export function createParticles() {
  return { smoke: [], sparks: [], skids: [], carEffects: new WeakMap() };
}

function pushSmoke(p, car, dust) {
  const angle = car.angle;
  const backX = car.x - Math.cos(angle) * CAR_LENGTH / 2;
  const backY = car.y - Math.sin(angle) * CAR_LENGTH / 2;
  const side = Math.random() < .5 ? -1 : 1;
  const duration = .46 + Math.random() * .24;
  p.smoke.push({
    x: backX - Math.sin(angle) * side * 7,
    y: backY + Math.cos(angle) * side * 7,
    vx: -car.vx * .12 + (Math.random() - .5) * 22 + 8,
    vy: -car.vy * .12 + (Math.random() - .5) * 22 + 6,
    life: duration,
    duration,
    size: 7 + Math.random() * (dust ? 9 : 6),
    angle: angle + (Math.random() - .5) * .7,
    dust,
  });
  if (p.smoke.length > 120) p.smoke.shift();
}

function pushSkid(p, car) {
  const dx = Math.cos(car.angle);
  const dy = Math.sin(car.angle);
  const x = car.x - dx * CAR_LENGTH / 2;
  const y = car.y - dy * CAR_LENGTH / 2;
  for (const side of [-1, 1]) {
    const tx = x - dy * side * 7;
    const ty = y + dx * side * 7;
    p.skids.push({
      x1: tx, y1: ty,
      x2: tx - car.vx * .033, y2: ty - car.vy * .033,
      life: 8,
    });
  }
  if (p.skids.length > 360) p.skids.splice(0, p.skids.length - 360);
}

export function pushSparks(p, x, y, strength) {
  const count = Math.floor(4 + strength * 9);
  for (let i = 0; i < count; i += 1) {
    const angle = Math.random() * Math.PI * 2;
    const speed = 60 + Math.random() * 150;
    const duration = .12 + Math.random() * .17;
    p.sparks.push({ x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, life: duration, duration });
  }
  if (p.sparks.length > 100) p.sparks.splice(0, p.sparks.length - 100);
}

export function emitForCar(p, car) {
  let fx = p.carEffects.get(car);
  if (!fx) {
    fx = { speed: car.speed, shake: 0, brake: 0, tick: 0, contactCooldown: 0 };
    p.carEffects.set(car, fx);
  }
  const braking = !car.offRoad && fx.speed - car.speed > 2.45;
  fx.brake = braking ? 1 : Math.max(0, fx.brake - .13);
  fx.contactCooldown = Math.max(0, fx.contactCooldown - 1);
  if (car.shake - fx.shake > .16 && fx.contactCooldown === 0 && (!car.player || !car.offRoad)) {
    pushSparks(p, car.x, car.y, .42);
    fx.contactCooldown = 10;
  }
  fx.shake = car.shake;
  fx.speed = car.speed;
  fx.tick += 1;

  if (car.offRoad && car.speed > 118 && fx.tick % 3 === 0) pushSmoke(p, car, true);
  if (!car.offRoad && car.drift > .25 && car.speed > 200 && fx.tick % 2 === 0) {
    pushSmoke(p, car, false);
    pushSkid(p, car);
  }
}

function advance(particles, dt, drag) {
  let kept = 0;
  for (const particle of particles) {
    particle.life -= dt;
    if (particle.life <= 0) continue;
    particle.x += particle.vx * dt;
    particle.y += particle.vy * dt;
    particle.vx *= 1 - drag * dt;
    particle.vy *= 1 - drag * dt;
    particles[kept] = particle;
    kept += 1;
  }
  particles.length = kept;
}

export function stepParticles(p, dt) {
  advance(p.smoke, dt, 1.6);
  advance(p.sparks, dt, 2.4);
  let kept = 0;
  for (const skid of p.skids) {
    skid.life -= dt * .42;
    if (skid.life > 0) {
      p.skids[kept] = skid;
      kept += 1;
    }
  }
  p.skids.length = kept;
}

// World and screen drawing. The camera follows the original race coordinates.
import { CAR_LENGTH, CAR_WIDTH, RACE_LAPS, SPEED_SCALE, WORLD } from './config.js';
import { getSamples } from './track.js';
import { bakeCanyon } from './scenery.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_COUNTDOWN = 'countdown';
export const SCREEN_RACE = 'race';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_RESULTS = 'results';

const CREAM = '#fff2d9';
const AMBER = '#ffba73';
const MUTED = '#d5bcb1';
const BOLD = 'system-ui, sans-serif';
const MONO = 'ui-monospace, monospace';
const liveries = {
  EMBER: ['#fff0bc', '07'],
  VOLT: ['#d2ffff', '12'],
  JADE: ['#eaffb7', '23'],
  ROSE: ['#ffe5ed', '34'],
  GOLD: ['#fff6d2', '51'],
  VIOLET: ['#e5dfff', '68'],
};

function ellipse(ctx, x, y, rx, ry, angle = 0) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, angle, 0, Math.PI * 2);
}

function fillRound(ctx, x, y, w, h, r, color) {
  ctx.fillStyle = color;
  roundRect(ctx, x, y, w, h, r);
  ctx.fill();
}

function text(ctx, label, x, y, size, color = CREAM, family = BOLD, weight = 800) {
  ctx.fillStyle = color;
  ctx.font = `${weight} ${size}px ${family}`;
  ctx.fillText(label, x, y);
}

function glow(ctx, x, y, radius, color) {
  const light = ctx.createRadialGradient(x, y, 0, x, y, radius);
  light.addColorStop(0, color);
  light.addColorStop(1, '#ff784200');
  ctx.fillStyle = light;
  ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
}

function drawCarShadow(ctx, car) {
  for (let i = 4; i >= 1; i -= 1) {
    ctx.fillStyle = i === 1 ? '#15111e62' : '#20152621';
    ellipse(ctx, car.x + i * 4, car.y + i * 3, CAR_LENGTH * .57 + i, CAR_WIDTH * .55 + i, car.angle);
    ctx.fill();
  }
}

function drawWheel(ctx, x, y, steer) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(steer);
  fillRound(ctx, -6, -3.3, 12, 6.6, 2, '#15141e');
  ctx.fillStyle = '#77707a';
  ctx.fillRect(-3.5, -2.5, 7, 1.1);
  ctx.restore();
}

function drawCar(ctx, car, brake) {
  const [stripe, number] = liveries[car.name];
  const turning = car.steerVisual * Math.min(1, car.speed / 270);
  ctx.save();
  ctx.translate(car.x, car.y);
  ctx.rotate(car.angle);
  ctx.transform(1, turning * .073, 0, 1 - Math.abs(turning) * .065, 0, 0);
  if (brake > .05) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = brake;
    glow(ctx, -19, -7, 12, '#ff42257d');
    glow(ctx, -19, 7, 12, '#ff42257d');
    ctx.restore();
  }
  for (const side of [-1, 1]) {
    drawWheel(ctx, -12, side * 9.4, 0);
    drawWheel(ctx, 12, side * 9.4, car.steerVisual * .35);
  }
  ctx.beginPath();
  ctx.moveTo(-19, -8);
  ctx.lineTo(-14, -11.2);
  ctx.lineTo(10, -11.2);
  ctx.lineTo(16.5, -8.8);
  ctx.quadraticCurveTo(23, 0, 16.5, 8.8);
  ctx.lineTo(10, 11.2);
  ctx.lineTo(-14, 11.2);
  ctx.lineTo(-19, 8);
  ctx.closePath();
  ctx.strokeStyle = '#191523';
  ctx.lineWidth = 2.8;
  ctx.stroke();

  // The warm side of the body follows the sunlight in world coordinates.
  const cos = Math.cos(car.angle);
  const sin = Math.sin(car.angle);
  const lx = -.8 * cos - .6 * sin;
  const ly = .8 * sin - .6 * cos;
  const body = ctx.createLinearGradient(lx * 13, ly * 13, -lx * 13, -ly * 13);
  body.addColorStop(0, '#ffe8b9');
  body.addColorStop(.22, car.color);
  body.addColorStop(.68, car.color);
  body.addColorStop(1, car.dark);
  ctx.fillStyle = body;
  ctx.fill();

  ctx.fillStyle = car.dark;
  ctx.fillRect(-14, -9.2, 24, 2.4);
  ctx.fillRect(-14, 6.8, 24, 2.4);
  ctx.fillStyle = stripe;
  ctx.fillRect(-17, -2.7, 35, 5.4);
  ctx.fillStyle = car.dark;
  ctx.fillRect(8, -.65, 11, 1.3);

  fillRound(ctx, -10.5, -7.1, 18.5, 14.2, 4.5, '#192435');
  ctx.fillStyle = '#699192';
  ctx.beginPath();
  ctx.moveTo(3, -5.5);
  ctx.quadraticCurveTo(9, -3.5, 6.5, 4.7);
  ctx.lineTo(2.5, 5.5);
  ctx.closePath();
  ctx.fill();
  fillRound(ctx, -8, -5.6, 10.7, 11.2, 2.4, car.color);
  fillRound(ctx, -7.6, -5.6, 9.6, 1.4, .6, stripe);
  ctx.fillStyle = stripe;
  ellipse(ctx, -2.8, .6, 4.5, 4.5);
  ctx.fill();
  ctx.textAlign = 'center';
  text(ctx, number, -2.8, 2.7, 5.5, '#251b27', MONO, 900);
  fillRound(ctx, -20.5, -11.4, 4.5, 22.8, 1.4, '#211928');
  ctx.fillStyle = stripe;
  ctx.fillRect(-19.3, -8.8, 1.4, 17.6);
  for (const side of [-1, 1]) {
    fillRound(ctx, 15.1, side * 5.9 - 1.15, 4.7, 2.3, 1.1, '#fff3cf');
    fillRound(ctx, -18, side * 7 - 1.2, 3.8, 2.4, .8, brake > .1 ? '#ff9b70' : '#a63839');
  }
  ctx.restore();
}

function drawName(ctx, car, player) {
  const overlap = !car.player && Math.abs(car.x - player.x) < 34 && Math.abs(car.y - player.y) < 18;
  const x = overlap ? player.x + (car.x > player.x ? 52 : -52) : car.x;
  const y = car.y - 24;
  ctx.textAlign = 'center';
  if (car.player) {
    fillRound(ctx, x - 28, y - 13, 56, 17, 4, '#221725');
    ctx.fillStyle = car.color;
    ctx.fillRect(x - 23, y + 2, 46, 2);
    ctx.beginPath();
    ctx.moveTo(x - 4, y + 3);
    ctx.lineTo(x + 4, y + 3);
    ctx.lineTo(x, y + 9);
    ctx.fill();
    text(ctx, car.name, x, y - 1, 11, '#ffe8bd');
  } else {
    if (overlap) {
      ctx.strokeStyle = '#f5d8ad9c';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x, y + 3);
      ctx.lineTo(car.x, car.y - 12);
      ctx.stroke();
    }
    ctx.font = `800 10px ${BOLD}`;
    ctx.lineWidth = 3.2;
    ctx.strokeStyle = '#231923';
    ctx.strokeText(car.name, x, y);
    text(ctx, car.name, x, y, 10, CREAM);
  }
}

function drawParticles(ctx, particles) {
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#17172070';
  ctx.lineWidth = 2.4;
  for (const s of particles.skids) {
    ctx.globalAlpha = Math.min(1, s.life / 6);
    ctx.beginPath();
    ctx.moveTo(s.x1, s.y1);
    ctx.lineTo(s.x2, s.y2);
    ctx.stroke();
  }
  for (const puff of particles.smoke) {
    const t = 1 - puff.life / puff.duration;
    const size = puff.size * (.53 + t * 1.28);
    ctx.globalAlpha = Math.min(1, .45 + t * 4) * (1 - t) ** 1.5 * (puff.dust ? .46 : .41);
    ctx.fillStyle = puff.dust ? '#967052' : '#6d6265';
    ellipse(ctx, puff.x, puff.y, size, size * .69, puff.angle);
    ctx.fill();
    ctx.fillStyle = puff.dust ? '#e7b57f' : '#c9bab0';
    ellipse(ctx, puff.x - size * .22, puff.y - size * .24, size * .73, size * .48, puff.angle);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawSparks(ctx, sparks) {
  ctx.save();
  ctx.lineCap = 'round';
  ctx.globalCompositeOperation = 'lighter';
  for (const s of sparks) {
    ctx.globalAlpha = Math.min(1, s.life / s.duration);
    ctx.beginPath();
    ctx.moveTo(s.x - s.vx * .036, s.y - s.vy * .036);
    ctx.lineTo(s.x, s.y);
    ctx.strokeStyle = '#e45d2d7a';
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.strokeStyle = '#ffcc77';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }
  ctx.restore();
}
function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function formatTime(seconds) {
  if (!Number.isFinite(seconds)) return '--:--.--';
  const m = Math.floor(seconds / 60);
  const s = seconds - m * 60;
  return `${m}:${s.toFixed(2).padStart(5, '0')}`;
}

export function createRenderer(canvas, seed = 7) {
  const ctx = canvas.getContext('2d', { alpha: false });
  const world = bakeCanyon(seed);
  const samples = getSamples();
  const map = new Path2D();
  samples.forEach(([x, y], i) => {
    if (i === 0) map.moveTo(x / WORLD.width * 170, y / WORLD.height * 113);
    else if (i % 4 === 0) map.lineTo(x / WORLD.width * 170, y / WORLD.height * 113);
  });
  map.closePath();
  let vw = 1280;
  let vh = 720;
  let dpr = 1;
  let vignette;
  let lightLeak;

  function resize(w, h) {
    vw = w;
    vh = h;
    dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const radius = Math.hypot(w, h);
    vignette = ctx.createRadialGradient(w * .5, h * .49, radius * .18, w * .5, h * .49, radius * .53);
    vignette.addColorStop(0, '#21172700');
    vignette.addColorStop(1, '#1b112ba6');
    lightLeak = ctx.createRadialGradient(-w * .08, h * .26, 0, -w * .08, h * .26, w * .57);
    lightLeak.addColorStop(0, '#ffa96032');
    lightLeak.addColorStop(1, '#ffad5800');
  }

  function panel(x, y, w, h, accent = AMBER) {
    fillRound(ctx, x + 2, y + 4, w, h, 9, '#140e2073');
    fillRound(ctx, x, y, w, h, 9, '#211825f5');
    ctx.strokeStyle = '#f2b78d62';
    ctx.lineWidth = 1;
    ctx.stroke();
    fillRound(ctx, x + 10, y, Math.min(38, w - 20), 2, 1, accent);
  }

  function drawMinimap(cars) {
    const x = vw - 200;
    const y = vh - 148;
    panel(x, y, 182, 128);
    ctx.save();
    ctx.translate(x + 6, y + 12);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#d570434a';
    ctx.lineWidth = 7;
    ctx.stroke(map);
    ctx.strokeStyle = '#ffc589';
    ctx.lineWidth = 1.7;
    ctx.stroke(map);
    for (const car of cars) {
      const mx = car.x / WORLD.width * 170;
      const my = car.y / WORLD.height * 113;
      ctx.fillStyle = car.player ? CREAM : car.color;
      const radius = car.player ? 4 : 2.6;
      ellipse(ctx, mx, my, radius, radius);
      ctx.fill();
      ctx.strokeStyle = car.player ? car.color : '#211825';
      ctx.lineWidth = car.player ? 1.5 : .8;
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawHud(view) {
    const { player, race } = view;
    const compact = vw < 630;
    const inset = compact ? 8 : 18;
    const w = compact ? Math.min(118, vw * .31) : 194;
    const h = compact ? 60 : 72;
    const middleW = compact ? Math.min(119, vw * .30) : 188;
    const middle = vw / 2;
    const right = vw - inset - w;
    panel(inset, inset, w, h, race.finalLap ? '#ff8058' : AMBER);
    panel(middle - middleW / 2, inset, middleW, h);
    panel(right, inset, w, h);
    ctx.textAlign = 'left';
    const lapX = inset + 11;
    const posX = inset + w * .52;
    text(ctx, 'LAP', lapX, inset + 21, 11, MUTED, MONO);
    text(ctx, 'POS', posX, inset + 21, 11, MUTED, MONO);
    text(ctx, `${Math.min(race.lap, RACE_LAPS)}/${RACE_LAPS}`, lapX, inset + (compact ? 47 : 54), compact ? 20 : 29, CREAM, MONO);
    text(ctx, `${race.position}/${view.cars.length}`, posX, inset + (compact ? 47 : 54), compact ? 20 : 29, AMBER, MONO);
    ctx.textAlign = 'center';
    text(ctx, formatTime(race.time), middle, inset + (compact ? 26 : 30), compact ? 19 : 24, CREAM, MONO);
    text(ctx, `BEST ${formatTime(race.bestLap)}`, middle, inset + (compact ? 47 : 54), compact ? 9 : 13, MUTED, MONO);
    ctx.textAlign = 'right';
    text(ctx, String(Math.round(Math.abs(player.speed) / SPEED_SCALE)), right + w - (compact ? 37 : 57),
      inset + (compact ? 37 : 44), compact ? 24 : 36, CREAM, MONO);
    text(ctx, 'km/h', right + w - 10, inset + (compact ? 37 : 44), compact ? 9 : 13, MUTED, MONO);
    const frac = Math.min(1, Math.abs(player.speed) / player.topSpeed);
    const bar = right + 10;
    const barY = inset + h - 15;
    for (let i = 0; i < 12; i += 1) {
      const step = (w - 20) / 12;
      ctx.fillStyle = i / 12 < frac ? (i < 9 ? AMBER : '#ff7958') : '#5a4650';
      ctx.fillRect(bar + i * step, barY, step - 2, 4);
    }
    if (player.drift > .25) {
      panel(inset, vh - 58, 104, 40);
      ctx.textAlign = 'center';
      text(ctx, 'DRIFT!', inset + 52, vh - 32, 17, AMBER, MONO);
    }
    if (race.wrongWay) {
      ctx.textAlign = 'center';
      ctx.font = `800 24px ${BOLD}`;
      ctx.lineWidth = 5;
      ctx.strokeStyle = '#211825';
      ctx.strokeText('WRONG WAY — TURN AROUND', middle, inset + h + 36);
      text(ctx, 'WRONG WAY — TURN AROUND', middle, inset + h + 36, 24, '#ff936d');
    }
    drawMinimap(view.cars);
  }
  function drawTitle(ctx2, view) {
    ctx2.save();
    ctx2.fillStyle = 'rgba(8,6,10,0.55)';
    ctx2.fillRect(0, 0, vw, vh);
    ctx2.textAlign = 'center';
    ctx2.fillStyle = '#ffb703';
    ctx2.font = 'bold 15px system-ui, sans-serif';
    ctx2.fillText('D U S K   C A N Y O N   C I R C U I T', vw / 2, vh / 2 - 118);
    ctx2.fillStyle = '#ffffff';
    ctx2.font = 'bold 84px system-ui, sans-serif';
    ctx2.fillText('EMBERLINE GP', vw / 2, vh / 2 - 32);
    ctx2.fillStyle = '#ff7a1a';
    ctx2.font = 'bold 26px system-ui, sans-serif';
    ctx2.fillText('3 LAPS · 6 CARS · ONE SUNSET', vw / 2, vh / 2 + 14);
    ctx2.fillStyle = '#e8e4da';
    ctx2.font = '20px system-ui, sans-serif';
    ctx2.fillText('Arrows / WASD to drive · Space to brake · P to pause', vw / 2, vh / 2 + 62);
    const blink = Math.floor(view.time * 2) % 2 === 0;
    if (blink) {
      ctx2.fillStyle = '#ffffff';
      ctx2.font = 'bold 24px system-ui, sans-serif';
      ctx2.fillText('Press Enter to race', vw / 2, vh / 2 + 112);
    }
    if (Number.isFinite(view.race.bestLap)) {
      ctx2.fillStyle = '#c9c9c9';
      ctx2.font = '16px system-ui, sans-serif';
      ctx2.fillText(`Best lap ${formatTime(view.race.bestLap)}`, vw / 2, vh / 2 + 148);
    }
    ctx2.restore();
  }

  function drawCountdown(view) {
    const step = view.race.countdownStep;
    const x = vw / 2;
    const y = vh * .29;
    panel(x - 98, y - 21, 196, 66, '#ff775c');
    for (let i = 0; i < 3; i += 1) {
      const px = x - 59 + i * 32;
      const lit = step > i;
      if (lit) glow(ctx, px, y + 12, 23, '#ff54335c');
      ctx.fillStyle = lit ? '#ff634c' : '#5b3341';
      ellipse(ctx, px, y + 12, 8, 8);
      ctx.fill();
      ctx.strokeStyle = lit ? '#ffd3a2' : '#996057';
      ctx.lineWidth = 1;
      ctx.stroke();
    }
    ctx.textAlign = 'center';
    text(ctx, step >= 3 ? 'GO!' : String(Math.min(3, 3 - step)), x + 52, y + 25,
      step >= 3 ? 24 : 36, step >= 3 ? '#a5f3a7' : CREAM, MONO);
  }

  function drawResults(view) {
    const { race } = view;
    ctx.fillStyle = '#19121e74';
    ctx.fillRect(0, 0, vw, vh);
    const w = Math.min(vw - 36, 506);
    const y = vh / 2 - 226;
    const x = (vw - w) / 2;
    const cx = vw / 2;
    panel(x, y, w, 452);
    ctx.textAlign = 'center';
    text(ctx, race.position === 1 ? 'YOU WIN!' : `FINISH — P${race.position}`, cx, y + 65, 43, AMBER);
    text(ctx, `TOTAL ${formatTime(race.totalTime)}    BEST ${formatTime(race.bestLap)}`, cx, y + 96, 15, CREAM, MONO);
    ctx.textAlign = 'left';
    text(ctx, 'POS  DRIVER', x + 30, y + 131, 12, MUTED, MONO);
    ctx.textAlign = 'right';
    text(ctx, 'TIME', x + w - 30, y + 131, 12, MUTED, MONO);
    race.standings.forEach((row, i) => {
      const rowY = y + 140 + i * 41;
      fillRound(ctx, x + 16, rowY, w - 32, 36, 4, row.player ? '#693d3c' : '#382b3a');
      ctx.fillStyle = row.color;
      ctx.fillRect(x + 16, rowY + 5, 3, 26);
      ctx.textAlign = 'left';
      text(ctx, String(i + 1).padStart(2, '0'), x + 30, rowY + 24, 17, row.player ? AMBER : MUTED, MONO);
      text(ctx, row.name, x + 70, rowY + 24, 18);
      ctx.textAlign = 'right';
      text(ctx, formatTime(row.time), x + w - 30, rowY + 24, 17, CREAM, MONO);
    });
    ctx.textAlign = 'center';
    text(ctx, 'Press Enter to race again', cx, y + 422, 15, CREAM);
  }

  function drawSpeedLines(player, time) {
    const speed = Math.hypot(player.vx, player.vy);
    const fraction = speed / player.topSpeed;
    if (fraction < .59) return;
    const ux = player.vx / speed;
    const uy = player.vy / speed;
    const alpha = Math.min(.29, (fraction - .59) * 2.05);
    ctx.lineCap = 'round';
    for (let i = 0; i < 14; i += 1) {
      const t = (time * (1.15 + (i % 4) * .24) + i * .618) % 1;
      const side = i % 2 ? 1 : -1;
      const along = (t - .5) * Math.hypot(vw, vh);
      const across = side * (vh * .31 + i % 5 * vh * .05);
      const x = vw / 2 + along * ux - across * uy;
      const y = vh / 2 + along * uy + across * ux;
      const length = 19 + (i % 4) * 14;
      ctx.globalAlpha = alpha * Math.sin(t * Math.PI);
      ctx.strokeStyle = i % 3 ? '#ffe2ac' : '#ffa763';
      ctx.lineWidth = i % 4 === 0 ? 2 : 1;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x - ux * length, y - uy * length);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  function draw(view) {
    const { player, race, cars, particles } = view;
    const title = race.screen === SCREEN_TITLE;
    const zoom = title ? Math.min(vw / (WORLD.width + 160), vh / (WORLD.height + 160))
      : .92 - Math.min(.22, Math.abs(player.speed) / player.topSpeed * .22);
    const cx = title ? WORLD.width / 2 : player.x + player.vx * .22;
    const cy = title ? WORLD.height / 2 : player.y + player.vy * .22;
    const shake = race.screen === SCREEN_RACE ? 4 * player.shake ** 2 : 0;
    const effectTime = race.time;
    ctx.fillStyle = '#563a47';
    ctx.fillRect(0, 0, vw, vh);
    ctx.save();
    ctx.translate(vw / 2 + Math.sin(effectTime * 157.2) * shake,
      vh / 2 + Math.cos(effectTime * 131.8) * shake * .7);
    ctx.scale(zoom, zoom);
    ctx.translate(-cx, -cy);
    ctx.drawImage(world.canvas, -world.margin, -world.margin);
    drawParticles(ctx, particles);
    for (const car of cars) drawCarShadow(ctx, car);
    for (const car of cars) {
      if (!car.player) drawCar(ctx, car, particles.carEffects.get(car)?.brake ?? 0);
    }
    drawCar(ctx, player, particles.carEffects.get(player)?.brake ?? 0);
    drawSparks(ctx, particles.sparks);
    if (!title) {
      for (const car of cars) if (!car.player) drawName(ctx, car, player);
      drawName(ctx, player, player);
    }
    ctx.restore();
    ctx.fillStyle = lightLeak;
    ctx.fillRect(0, 0, vw, vh);
    ctx.fillStyle = vignette;
    ctx.fillRect(0, 0, vw, vh);

    if (title) {
      drawTitle(ctx, view);
      return;
    }
    if (race.screen === SCREEN_RACE) drawSpeedLines(player, effectTime);
    drawHud(view);
    if (race.screen === SCREEN_COUNTDOWN) drawCountdown(view);
    if (race.screen === SCREEN_RESULTS) drawResults(view);
    if (race.screen === SCREEN_PAUSED) {
      ctx.fillStyle = '#19121eaa';
      ctx.fillRect(0, 0, vw, vh);
      ctx.textAlign = 'center';
      text(ctx, 'PAUSED', vw / 2, vh / 2, 48);
      text(ctx, 'Press P to resume', vw / 2, vh / 2 + 44, 20);
    }
    if (race.finalLap && race.screen === SCREEN_RACE) {
      const y = vw < 630 ? 77 : 102;
      panel(vw / 2 - 83, y, 166, 39, '#ff8058');
      ctx.textAlign = 'center';
      text(ctx, 'FINAL LAP', vw / 2, y + 26, 18, AMBER, MONO);
    }
  }

  return { draw, resize };
}

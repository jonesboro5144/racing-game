// Static canyon art. All positions are in world pixels, including projected shadows.
import { TRACK_HALF_WIDTH as HALF, WORLD } from './config.js';
import { directionAt, getSamples, pointAt } from './track.js';

const samples = getSamples();
const normals = samples.map((_, i) => {
  const [x, y] = directionAt(i);
  return [-y, x];
});
const margin = 520;
const corners = [[335, 1500, 20], [2350, 1335, 27], [2370, 620, 25],
  [1490, 305, 27], [1065, 890, 30], [740, 1190, 27]];

function randomFrom(seed) {
  let state = (seed ^ 0x9e3779b9) >>> 0;
  return () => {
    state = (Math.imul(1664525, state) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

function polygon(ctx, points, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  points.forEach(([x, y], i) => i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y));
  ctx.closePath();
  ctx.fill();
}

function ellipse(ctx, x, y, rx, ry, color, angle = 0) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, angle, 0, Math.PI * 2);
  ctx.fill();
}

function shadow(ctx, x, y, reach, width) {
  const dx = reach * 0.8;
  const dy = reach * 0.6;
  const fade = ctx.createLinearGradient(x, y, x + dx, y + dy);
  fade.addColorStop(0, 'rgba(35,19,34,.6)');
  fade.addColorStop(1, 'rgba(35,19,34,0)');
  ctx.lineCap = 'round';
  ctx.lineWidth = width;
  ctx.strokeStyle = fade;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x + dx, y + dy);
  ctx.stroke();
}

function mesa(ctx, rand, x, y, rx, ry, height) {
  const count = 16;
  const outline = Array.from({ length: count }, (_, i) => {
    const angle = i * Math.PI * 2 / count;
    const r = 0.80 + rand() * 0.2;
    return [Math.cos(angle) * rx * r, Math.sin(angle) * ry * r];
  });
  const shape = (scale, rise) => outline.map(([u, v]) => [x + u * scale, y + v * scale - rise * height]);
  const floor = shape(1.09, 0);
  const first = shape(1, .12);
  const bench = shape(.92, .28);
  const upper = shape(.76, .83);
  const rim = shape(.73, .92);
  const top = shape(.71, 1);
  shadow(ctx, x, y, Math.max(rx, height) * 1.6, ry * 1.7);
  polygon(ctx, floor, '#663b46');
  polygon(ctx, first, '#84474a');
  polygon(ctx, bench, '#a3594e');
  polygon(ctx, upper, '#be7558');
  // Strata follow the ledges on every exposed face.
  for (let i = 0; i < count; i += 1) {
    const next = (i + 1) % count;
    const angle = (i + .5) * Math.PI * 2 / count;
    const lit = Math.cos(angle - 3.68) > .15;
    const band = (a, b, color) => polygon(ctx, [a[i], a[next], b[next], b[i]], color);
    const layer = (t) => [i, next].map((j) => [
      bench[j][0] + (upper[j][0] - bench[j][0]) * t,
      bench[j][1] + (upper[j][1] - bench[j][1]) * t,
    ]);
    if (Math.sin(angle) > 0) {
      band(bench, upper, lit ? '#9c5145' : '#77404b');
      for (const [lo, hi] of [[.16, .24], [.43, .48], [.67, .76]]) {
        const [a, b] = layer(lo);
        const [c, d] = layer(hi);
        polygon(ctx, [a, b, d, c], lit ? '#d18460' : '#9a5555');
      }
    }
    band(upper, rim, lit ? '#f1a56c' : '#955350');
    band(rim, top, lit ? '#ffbe81' : '#b97560');
  }
  polygon(ctx, top, '#bd7c60');
  polygon(ctx, shape(.61, 1), '#c88966');
  ctx.save();
  ctx.clip();
  for (let i = 0; i < rx * ry / 31; i += 1) {
    ctx.fillStyle = i % 2 ? '#ecac782e' : '#77404438';
    ctx.fillRect(x + (rand() - .5) * rx * 2, y - height + (rand() - .5) * ry * 2, rand() * 12 + 2, 1 + rand() * 2);
  }
  ctx.restore();
  ctx.strokeStyle = '#98574e';
  ctx.lineWidth = 1.5;
  for (let i = 1; i < count; i += 3) {
    const [a, b] = top[i];
    ctx.beginPath();
    ctx.moveTo(a, b);
    ctx.lineTo(a * .76 + x * .24, b * .76 + (y - height) * .24);
    ctx.lineTo(a * .57 + x * .43 + 4, b * .57 + (y - height) * .43);
    ctx.stroke();
  }
}

function cactus(ctx, x, y, scale) {
  shadow(ctx, x, y, 43 * scale, 7 * scale);
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.lineCap = 'round';
  for (const [dx, width, color] of [[0, 7, '#233c39'], [-1.4, 2.3, '#8f9d62']]) {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(dx, 0);
    ctx.lineTo(dx, -29);
    ctx.moveTo(dx, -12);
    ctx.quadraticCurveTo(dx - 10, -12, dx - 10, -22);
    ctx.moveTo(dx, -17);
    ctx.quadraticCurveTo(dx + 10, -17, dx + 10, -26);
    ctx.stroke();
  }
  ctx.restore();
}

function ground(ctx, rand) {
  const wash = ctx.createLinearGradient(-200, 1750, 2000, 400);
  wash.addColorStop(0, '#b8794e');
  wash.addColorStop(.35, '#986049');
  wash.addColorStop(.74, '#724a48');
  wash.addColorStop(1, '#513946');
  ctx.fillStyle = wash;
  ctx.fillRect(-margin, -margin, WORLD.width + margin * 2, WORLD.height + margin * 2);

  for (let i = 0; i < 320; i += 1) {
    const x = rand() * 4000 - 550;
    const y = rand() * 3000 - 550;
    ellipse(ctx, x, y, 20 + rand() * 180, 6 + rand() * 53,
      i % 2 ? '#e8a87316' : '#44263820', -.17);
  }
  for (let i = 0; i < 33000; i += 1) {
    ctx.fillStyle = i % 2 ? '#ffd3a047' : '#37233249';
    ctx.fillRect(rand() * 3860 - 520, rand() * 2940 - 520, .6 + rand() * 3.2, .6 + rand() * 1.7);
  }

  // Large landforms frame the grid and the back of the circuit.
  const formations = [
    [-105, 1290, 220, 130, 65], [63, 1170, 172, 84, 49], [60, 1745, 245, 132, 72],
    [-167, 1960, 275, 130, 75], [245, 1850, 157, 78, 45], [554, 1850, 183, 93, 49],
    [635, 1095, 146, 61, 54], [460, 1100, 104, 53, 36], [890, 1010, 70, 42, 35],
    [1060, 1280, 169, 70, 55], [1245, 1150, 120, 92, 43], [1400, 1250, 205, 115, 66],
    [1650, 1180, 114, 72, 56], [1730, 864, 230, 127, 77], [1960, 942, 129, 66, 55],
    [1760, 700, 120, 80, 41], [1240, 377, 106, 69, 41], [1030, 630, 108, 71, 51],
    [1450, 160, 210, 95, 53], [1720, 154, 140, 83, 38], [2020, 183, 232, 99, 68],
    [2470, 307, 199, 93, 58], [2620, 410, 172, 78, 61], [2730, 705, 173, 111, 60],
    [2730, 1130, 150, 91, 56], [3025, 1050, 215, 118, 79], [3190, 895, 210, 134, 70],
    [3055, 1325, 195, 118, 53], [2470, 1625, 260, 107, 57], [1860, 1775, 206, 96, 72],
  ];
  formations.sort((a, b) => a[1] - b[1]);
  for (const f of formations) mesa(ctx, rand, ...f);
  for (let i = 0; i < 510; i += 1) {
    const x = rand() * (WORLD.width + 500) - 250;
    const y = rand() * (WORLD.height + 460) - 190;
    if (samples.some(([px, py], j) => j % 5 === 0 && (px - x) ** 2 + (py - y) ** 2 < 116 ** 2)) continue;
    if (formations.some(([px, py, rx, ry, height]) => ((px - x) / rx) ** 2 + ((py - y - height / 2) / (ry + height / 2)) ** 2 < 1.24)) continue;
    const size = .5 + rand() * 1.15;
    if (i % 6 === 0) cactus(ctx, x, y, size);
    else if (i % 4 === 0) mesa(ctx, rand, x, y, size * 15, size * 8, size * 6);
    else {
      ellipse(ctx, x + 3, y + 2, size * 5, size * 1.5, '#51363d78');
      polygon(ctx, [[x - 4 * size, y], [x - 2 * size, y - 4 * size], [x, y - 1],
        [x + 4 * size, y - 5 * size], [x + 2 * size, y + 1]], '#a89659');
    }
  }
}

function at(i, offset) {
  const j = (i + samples.length) % samples.length;
  return [samples[j][0] + normals[j][0] * offset, samples[j][1] + normals[j][1] * offset];
}

function trace(ctx, offset = 0, from = 0, steps = samples.length) {
  ctx.beginPath();
  ctx.moveTo(...at(from, offset));
  for (let i = 1; i <= steps; i += 1) ctx.lineTo(...at(from + i, offset));
  if (steps === samples.length) ctx.closePath();
}

function stroke(ctx, width, color) {
  ctx.lineWidth = width;
  ctx.strokeStyle = color;
  ctx.stroke();
}

function sampleNear(x, y) {
  let index = 0;
  let best = Infinity;
  samples.forEach(([px, py], i) => {
    const distance = (x - px) ** 2 + (y - py) ** 2;
    if (distance < best) {
      best = distance;
      index = i;
    }
  });
  return index;
}

function road(ctx, rand) {
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  trace(ctx);
  stroke(ctx, (HALF + 45) * 2, '#69474a');
  stroke(ctx, (HALF + 33) * 2, '#ad7859');
  stroke(ctx, (HALF + 20) * 2, '#bd8a68');
  for (let i = 0; i < samples.length; i += 1) {
    for (const side of [-1, 1]) {
      const [dx, dy] = directionAt(i);
      for (let j = 0; j < 12; j += 1) {
        const [x, y] = at(i, side * (HALF + rand() * 40));
        const along = rand() * 6;
        ctx.fillStyle = j % 2 ? '#e7b98895' : '#6f4d5290';
        ctx.fillRect(x + dx * along, y + dy * along, 1 + rand() * 3, 1 + rand() * 1.2);
      }
    }
  }

  trace(ctx);
  const asphalt = ctx.createLinearGradient(420, 1550, 2200, 350);
  asphalt.addColorStop(0, '#4c4048');
  asphalt.addColorStop(.44, '#423e48');
  asphalt.addColorStop(1, '#343743');
  stroke(ctx, HALF * 2, asphalt);
  stroke(ctx, 67, '#25262f40');
  stroke(ctx, 25, '#23232d22');
  trace(ctx, -31);
  stroke(ctx, 3, '#fbdaae13');
  trace(ctx, 28);
  stroke(ctx, 2, '#e0c4bb15');

  for (let i = 0; i < samples.length; i += 1) {
    for (let j = 0; j < 15; j += 1) {
      const [x, y] = at(i, (rand() - .5) * (HALF * 2 - 9));
      ctx.fillStyle = j % 2 ? '#b4a5a326' : '#14162538';
      ctx.fillRect(x, y, 1 + rand() * 3, .6 + rand());
    }
  }
  for (const offset of [-HALF + 3, HALF - 3]) {
    trace(ctx, offset);
    stroke(ctx, 2.6, '#f4d4abbd');
  }
  ctx.setLineDash([16, 26]);
  trace(ctx);
  stroke(ctx, 1.8, '#e4c9aa51');
  ctx.setLineDash([]);

  for (const [x, y, span] of corners) {
    const center = sampleNear(x, y);
    ctx.lineCap = 'butt';
    for (const side of [-1, 1]) {
      trace(ctx, side * (HALF + 7), center - span, span * 2);
      stroke(ctx, 15, '#422a365f');
      for (let i = -span; i < span; i += 2) {
        trace(ctx, side * (HALF + 5.5), center + i, 2);
        stroke(ctx, 11, ((i + span) / 2) % 2 ? '#cf513e' : '#f5d8ad');
        trace(ctx, side * (HALF + 10), center + i, 2);
        stroke(ctx, 2, '#42212d58');
      }
    }
    ctx.lineCap = 'round';
    for (let k = 0; k < 5; k += 1) {
      const start = center - 24 + Math.floor(rand() * 36);
      const offset = (rand() - .5) * 70;
      ctx.beginPath();
      ctx.moveTo(...at(start, offset));
      for (let j = 1; j <= 13; j += 1) ctx.lineTo(...at(start + j, offset + 8 * Math.sin(j / 11)));
      stroke(ctx, 2 + rand() * 2, '#17172069');
    }
  }
}

function label(ctx, text, x, y, size, color) {
  ctx.fillStyle = color;
  ctx.font = `900 ${size}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillText(text, x, y);
}

function startArea(ctx, rand) {
  const [x, y] = samples[0];
  const [dx, dy] = directionAt(0);
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(Math.atan2(dy, dx));
  const cell = HALF * 2 / 12;
  for (let row = 0; row < 2; row += 1) {
    for (let lane = 0; lane < 12; lane += 1) {
      ctx.fillStyle = (row + lane) % 2 ? '#201e2a' : '#ffe8c9';
      ctx.fillRect((row - 1) * cell, lane * cell - HALF, cell + .15, cell + .15);
    }
  }
  ctx.fillStyle = '#ffb871';
  ctx.fillRect(-cell - 3, -HALF, 2, HALF * 2);
  ctx.save();
  ctx.translate(43, 0);
  shadow(ctx, 0, -83, 107, 17);
  shadow(ctx, 0, 82, 107, 17);
  polygon(ctx, [[5, -81], [21, -80], [54, 85], [34, 86]], '#17132156');
  for (const side of [-1, 1]) {
    ctx.fillStyle = '#542e36';
    ctx.fillRect(-15, side * 79 - 12, 30, 24);
    ctx.fillStyle = '#fed09a';
    ctx.fillRect(-10, side * 79 - 8, 6, 16);
  }
  ctx.fillStyle = '#1e1a29';
  ctx.fillRect(-12, -86, 24, 172);
  ctx.fillStyle = '#ed995a';
  ctx.fillRect(-12, -86, 4, 172);
  ctx.fillStyle = '#ffbb79';
  ctx.fillRect(-12, -86, 24, 3);
  ctx.rotate(Math.PI / 2);
  label(ctx, 'EMBERLINE GP', 0, 5, 13, '#fff1ce');
  ctx.restore();
  ctx.restore();

  // Grid brackets follow the real slots on the curved approach.
  for (let row = 0; row < 3; row += 1) {
    const { index, direction: [ux, uy] } = pointAt(-30 - row * 64);
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.translate(...at(index, side * 30));
      ctx.rotate(Math.atan2(uy, ux));
      ctx.strokeStyle = '#ffe1bbab';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(9, -15);
      ctx.lineTo(24, -15);
      ctx.lineTo(24, 15);
      ctx.lineTo(9, 15);
      ctx.stroke();
      ctx.restore();
    }
  }

  // Main-straight grandstand, with a roof above rows facing the circuit.
  ctx.save();
  ctx.translate(410, 1661);
  shadow(ctx, 0, 31, 117, 61);
  shadow(ctx, 178, 31, 117, 61);
  shadow(ctx, -178, 31, 117, 61);
  polygon(ctx, [[-220, -28], [214, -28], [232, 48], [-204, 48]], '#583842');
  polygon(ctx, [[-220, -28], [214, -28], [229, 33], [-206, 33]], '#6e5356');
  for (let row = 0; row < 5; row += 1) {
    const y0 = -22 + row * 9;
    ctx.fillStyle = row % 2 ? '#926a61' : '#a77d6e';
    ctx.fillRect(-210 + row * 2, y0, 420, 7);
    for (let i = 0; i < 69; i += 1) {
      if (rand() < .21 || i % 17 === 0) continue;
      const px = -206 + i * 6.1 + row * 2;
      ctx.fillStyle = ['#fbab69', '#ffe1b7', '#473345', '#9ce0d2', '#c75457'][Math.floor(rand() * 5)];
      ctx.fillRect(px, y0 + rand() * 3, 3.5, 4);
    }
  }
  polygon(ctx, [[-224, 16], [215, 16], [239, 62], [-202, 62]], '#3d2a3a');
  polygon(ctx, [[-228, 12], [213, 12], [232, 46], [-211, 46]], '#69444a');
  polygon(ctx, [[-228, 12], [213, 12], [215, 16], [-226, 16]], '#ffbf82');
  for (let i = -205; i < 216; i += 23) {
    polygon(ctx, [[i, 16], [i + 2, 16], [i + 18, 46], [i + 16, 46]], '#9f6659');
  }
  ctx.fillStyle = '#211d2b';
  ctx.fillRect(-202, 46, 434, 16);
  label(ctx, 'EMBERLINE GP', 12, 58, 12, '#ffd19e');
  ctx.restore();
}

function trackFurniture(ctx) {
  for (const [x, y, side] of [[325, 1490, -1], [2350, 1335, -1], [2420, 730, -1], [1480, 316, -1], [1090, 850, 1]]) {
    const center = sampleNear(x, y);
    for (let j = -12; j <= 12; j += 3) {
      const [tx, ty] = at(center + j, side * (HALF + 39));
      shadow(ctx, tx, ty, 21, 13);
      ellipse(ctx, tx, ty, 10, 9, '#201a24');
      ellipse(ctx, tx - 1, ty - 3, 9, 7, '#423744');
      ellipse(ctx, tx - 1, ty - 4, 4.5, 3.5, '#191620');
      ellipse(ctx, tx - 5, ty - 6, 2.3, 1.2, '#9a7067');
    }
  }
  for (const [x, y, angle, wording] of [
    [509, 1412, -.06, 'CANYON RUSH'], [744, 1630, -.03, 'EMBERLINE'],
    [168, 1590, .55, 'CANYON RUSH'], [1112, 1630, 0, 'EMBERLINE'],
    [1867, 1361, -.1, 'CANYON RUSH'], [2320, 1100, -1.32, 'EMBERLINE'],
    [2608, 919, 1.45, 'CANYON RUSH'], [2280, 643, .9, 'CANYON RUSH'], [1916, 437, .04, 'EMBERLINE'],
    [1590, 413, -.15, 'CANYON RUSH'], [1210, 854, -1, 'EMBERLINE'],
  ]) {
    shadow(ctx, x - 30, y, 43, 10);
    shadow(ctx, x + 30, y, 43, 10);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.fillStyle = '#2d2431';
    ctx.fillRect(-53, -11, 106, 23);
    ctx.fillStyle = '#bf5c47';
    ctx.fillRect(-51, -9, 102, 17);
    ctx.fillStyle = '#ffc284';
    ctx.fillRect(-51, -9, 102, 1);
    label(ctx, wording, 0, 4, 10, '#fff0cd');
    ctx.restore();
  }
}

export function bakeCanyon(seed) {
  const canvas = document.createElement('canvas');
  canvas.width = WORLD.width + margin * 2;
  canvas.height = WORLD.height + margin * 2;
  const ctx = canvas.getContext('2d', { alpha: false });
  ctx.translate(margin, margin);
  const rand = randomFrom(seed);
  ground(ctx, rand);
  road(ctx, rand);
  startArea(ctx, rand);
  trackFurniture(ctx);
  const haze = ctx.createRadialGradient(-190, 1020, 0, -190, 1020, 1430);
  haze.addColorStop(0, '#ffc47962');
  haze.addColorStop(.38, '#ffbd792e');
  haze.addColorStop(1, '#ffae6b00');
  ctx.fillStyle = haze;
  ctx.fillRect(-margin, -margin, canvas.width, canvas.height);
  return { canvas, margin };
}

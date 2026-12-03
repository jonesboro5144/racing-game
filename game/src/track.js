// The circuit: a smooth closed loop sampled from control points, and every
// question the race asks about it — where am I on it, am I on the road, how
// far around the lap, and which way the road points here.
import { TRACK_POINTS, TRACK_HALF_WIDTH } from './config.js';

/** Distance between the samples along the loop; small enough that the nearest sample is a good stand-in for the true nearest point. */
const SAMPLE_STEP = 6;

function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return [
    0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

/** Sample the closed loop into evenly spaced points with direction and distance. */
function buildSamples() {
  const points = TRACK_POINTS;
  const count = points.length;
  const raw = [];
  for (let i = 0; i < count; i += 1) {
    const p0 = points[(i - 1 + count) % count];
    const p1 = points[i];
    const p2 = points[(i + 1) % count];
    const p3 = points[(i + 2) % count];
    const steps = 24;
    for (let s = 0; s < steps; s += 1) raw.push(catmullRom(p0, p1, p2, p3, s / steps));
  }
  // Resample to even spacing so "sample index" means "distance along the lap".
  // Segment i runs raw[i] -> raw[(i+1) % n]; start[i] is its distance from raw[0].
  const n0 = raw.length;
  const segLen = new Float64Array(n0);
  const start = new Float64Array(n0);
  let total = 0;
  for (let i = 0; i < n0; i += 1) {
    const a = raw[i];
    const b = raw[(i + 1) % n0];
    segLen[i] = Math.hypot(b[0] - a[0], b[1] - a[1]);
    start[i] = total;
    total += segLen[i];
  }
  const samples = [];
  let target = 0;
  let j = 0;
  while (target < total) {
    while (j < n0 - 1 && start[j + 1] <= target) j += 1;
    const a = raw[j];
    const b = raw[(j + 1) % n0];
    const len = Math.max(1e-6, segLen[j]);
    const f = Math.min(1, Math.max(0, (target - start[j]) / len));
    samples.push([a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f]);
    target += SAMPLE_STEP;
  }
  const n = samples.length;
  const dist = new Float64Array(n);
  let length = 0;
  for (let i = 0; i < n; i += 1) {
    const a = samples[i];
    const b = samples[(i + 1) % n];
    length += Math.hypot(b[0] - a[0], b[1] - a[1]);
    dist[i] = length;
  }
  return { samples, length, count: n };
}

const { samples, length: trackLength, count: sampleCount } = buildSamples();

export function getTrackLength() {
  return trackLength;
}

export function getSampleCount() {
  return sampleCount;
}

/** The loop's points, for drawing the road and the minimap. */
export function getSamples() {
  return samples;
}

/**
 * Nearest sample to (x, y), searching outward from a hint index so a car
 * never snaps to the far side of the loop. Returns { index, dist }.
 */
export function nearestSample(x, y, hint = 0) {
  let best = hint;
  let bestD = Infinity;
  const n = sampleCount;
  // A tight window: the hint advances a couple of samples a step, and a wide
  // window lets the search snap to the far arm of the hairpin, where the
  // road runs close beside itself. The far arm is further along the loop
  // than this window reaches, so the car never jumps across the infield.
  const span = 30;
  for (let k = -span; k <= span; k += 1) {
    const i = (hint + k + n * 2) % n;
    const p = samples[i];
    const d = (p[0] - x) * (p[0] - x) + (p[1] - y) * (p[1] - y);
    if (d < bestD) {
      bestD = d;
      best = i;
    }
  }
  // No fallback full scan: if the hint is stale the car is off the road in
  // the infield, and the closest sample anywhere may be the far arm of the
  // hairpin — snapping to it would jump the car's lap. The window best is
  // the honest along-track position even when it is far away.
  return { index: best, dist: Math.sqrt(bestD) };
}

/** Distance along the lap (0..length) for a sample index. */
export function distanceAt(index) {
  const i = ((index % sampleCount) + sampleCount) % sampleCount;
  return (i / sampleCount) * trackLength;
}

/** Road direction at a sample, as a unit vector. */
export function directionAt(index) {
  const n = sampleCount;
  const a = samples[((index - 2) % n + n) % n];
  const b = samples[(index + 2) % n];
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const len = Math.hypot(dx, dy) || 1;
  return [dx / len, dy / len];
}

/** How sharply the road turns ahead of a sample: 0 on a straight, ~1 in the hairpin. */
export function curvatureAhead(index, aheadSamples = 26) {
  const n = sampleCount;
  const a = directionAt(index);
  const b = directionAt((index + aheadSamples) % n);
  const cross = Math.abs(a[0] * b[1] - a[1] * b[0]);
  const dot = Math.max(-1, Math.min(1, a[0] * b[0] + a[1] * b[1]));
  const turn = Math.acos(dot);
  return Math.min(1, cross * 0.9 + turn * 0.55);
}

/**
 * Where a car stands on the lap: { lapProgress } in px from the start line,
 * plus whether it is on the asphalt and how far off the centreline it is.
 * `lap` is carried by the caller and adjusted here when the start line is crossed.
 */
export function trackPosition(x, y, hint, lap) {
  const near = nearestSample(x, y, hint);
  const along = distanceAt(near.index);
  let nextLap = lap;
  // Crossed the start line forward: the sample index wrapped from the end of
  // the loop back to the start while moving forward.
  if (hint > sampleCount * 0.85 && near.index < sampleCount * 0.15) nextLap = lap + 1;
  else if (hint < sampleCount * 0.15 && near.index > sampleCount * 0.85) nextLap = lap - 1;
  return {
    index: near.index,
    dist: near.dist,
    along,
    lap: nextLap,
    progress: nextLap * trackLength + along,
    onRoad: near.dist <= TRACK_HALF_WIDTH,
  };
}

/** A point on the loop at a given distance along the lap, for grid slots and the racing line. */
export function pointAt(distance) {
  const d = ((distance % trackLength) + trackLength) % trackLength;
  const i = Math.floor((d / trackLength) * sampleCount) % sampleCount;
  return { point: samples[i], index: i, direction: directionAt(i) };
}

/** Signed distance from the centreline: positive is to the left of the driving direction. */
export function lateralOffset(x, y, index) {
  const p = samples[((index % sampleCount) + sampleCount) % sampleCount];
  const dir = directionAt(index);
  return (x - p[0]) * -dir[1] + (y - p[1]) * dir[0];
}

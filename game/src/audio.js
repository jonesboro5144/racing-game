// Sound, synthesised in the browser: one job, everything the race sounds
// like, with no audio files. An engine hum that follows speed, a skid hiss
// while drifting, countdown beeps and a small finish fanfare.
export function createAudio() {
  return {
    ctx: null,
    engine: null,
    engineGain: null,
    skid: null,
    skidGain: null,
    muted: false,
  };
}

/** Call from a user gesture (a key or a click): browsers block audio before one. */
export function ensureAudio(a) {
  if (a.ctx) {
    if (a.ctx.state === 'suspended') a.ctx.resume().catch(() => {});
    return;
  }
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    const ctx = new Ctx();
    a.ctx = ctx;
    // Engine: two detuned saws through a lowpass, quiet by design.
    const osc1 = ctx.createOscillator();
    osc1.type = 'sawtooth';
    const osc2 = ctx.createOscillator();
    osc2.type = 'square';
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 900;
    const gain = ctx.createGain();
    gain.gain.value = 0;
    osc1.connect(filter);
    osc2.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    osc1.start();
    osc2.start();
    a.engine = [osc1, osc2];
    a.engineGain = gain;
    // Skid: looped noise through a bandpass.
    const len = ctx.sampleRate * 1;
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = Math.random() * 2 - 1;
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    noise.loop = true;
    const band = ctx.createBiquadFilter();
    band.type = 'bandpass';
    band.frequency.value = 1100;
    const skidGain = ctx.createGain();
    skidGain.gain.value = 0;
    noise.connect(band);
    band.connect(skidGain);
    skidGain.connect(ctx.destination);
    noise.start();
    a.skid = noise;
    a.skidGain = skidGain;
  } catch {
    a.ctx = null;
  }
}

/** Every frame: engine pitch follows speed, skid gain follows drift. */
export function updateAudio(a, speed, topSpeed, drift) {
  if (!a.ctx || a.muted) return;
  const f = 55 + (speed / topSpeed) * 165;
  if (a.engine) {
    a.engine[0].frequency.setTargetAtTime(f, a.ctx.currentTime, 0.05);
    a.engine[1].frequency.setTargetAtTime(f * 1.5 + 3, a.ctx.currentTime, 0.05);
    a.engineGain.gain.setTargetAtTime(0.045 + (speed / topSpeed) * 0.05, a.ctx.currentTime, 0.08);
  }
  if (a.skidGain) {
    a.skidGain.gain.setTargetAtTime(drift > 0.25 ? 0.05 + drift * 0.05 : 0, a.ctx.currentTime, 0.05);
  }
}

function beep(a, freq, when, dur, vol = 0.12) {
  if (!a.ctx || a.muted) return;
  const t = a.ctx.currentTime + when;
  const osc = a.ctx.createOscillator();
  osc.type = 'sine';
  osc.frequency.value = freq;
  const gain = a.ctx.createGain();
  gain.gain.setValueAtTime(0, t);
  gain.gain.linearRampToValueAtTime(vol, t + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
  osc.connect(gain);
  gain.connect(a.ctx.destination);
  osc.start(t);
  osc.stop(t + dur + 0.05);
}

/** Countdown: three low beeps and a high go. */
export function playCountdown(a, step) {
  if (step < 3) beep(a, 440, 0, 0.16);
  else beep(a, 880, 0, 0.4, 0.16);
}

/** Finish: a short rising arpeggio. */
export function playFinish(a) {
  [523, 659, 784, 1047].forEach((f, i) => beep(a, f, i * 0.12, 0.28, 0.14));
}

/** A soft thud for a wall scrape or a bump. */
export function playThud(a, strength) {
  if (!a.ctx || a.muted) return;
  const t = a.ctx.currentTime;
  const osc = a.ctx.createOscillator();
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(140, t);
  osc.frequency.exponentialRampToValueAtTime(55, t + 0.12);
  const gain = a.ctx.createGain();
  gain.gain.setValueAtTime(0.1 + strength * 0.12, t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
  osc.connect(gain);
  gain.connect(a.ctx.destination);
  osc.start(t);
  osc.stop(t + 0.16);
}

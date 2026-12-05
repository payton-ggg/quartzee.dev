/**
 * Synthesized sound (Web Audio, no asset files):
 * - a calm ambient: soft sine/triangle voices drifting through slow chords,
 *   a breath of filtered air, all in a long generated reverb;
 * - a glass bell when a chapter arrives, an air swell on splices, a tiny
 *   click for UI.
 * setMood() follows the story: bright and dry in the temple, darker and
 * wider in space.
 */

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let dry: GainNode | null = null;
let wet: GainNode | null = null;
let tone: BiquadFilterNode | null = null;
let ambient: { stop: () => void } | null = null;

/** Chords as frequencies (Hz), voiced low and open. */
const CHORDS = [
  [73.42, 110, 146.83, 220, 277.18, 329.63], // Dmaj9
  [61.74, 92.5, 146.83, 220, 246.94, 329.63], // Bm11
  [49, 98, 146.83, 185, 246.94, 277.18], // Gmaj7#11
  [55, 82.41, 164.81, 220, 246.94, 329.63], // Aadd9
];
/** Bell notes: D major pentatonic, two octaves up. */
const BELLS = [587.33, 659.25, 739.99, 880, 987.77, 1174.66, 1318.51];
const CHORD_SECONDS = 14;

function impulse(c: AudioContext, seconds: number, decay: number) {
  const len = Math.floor(c.sampleRate * seconds);
  const buf = c.createBuffer(2, len, c.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const d = buf.getChannelData(ch);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, decay);
  }
  return buf;
}

function audio() {
  if (!ctx) {
    ctx = new AudioContext();
    master = ctx.createGain();
    master.gain.value = 0.7;
    master.connect(ctx.destination);
    // Everything goes through one tone filter, then splits into dry + reverb.
    tone = ctx.createBiquadFilter();
    tone.type = "lowpass";
    tone.frequency.value = 1800;
    tone.Q.value = 0.4;
    dry = ctx.createGain();
    dry.gain.value = 0.55;
    wet = ctx.createGain();
    wet.gain.value = 0.6;
    const verb = ctx.createConvolver();
    verb.buffer = impulse(ctx, 5, 2.6);
    tone.connect(dry).connect(master);
    tone.connect(verb).connect(wet).connect(master);
  }
  return { ctx, master: master!, bus: tone! };
}

/** 0 = the temple (bright, close), 1 = deep space (dark, wide). */
export function setMood(d: number) {
  if (!ctx || !tone || !wet || !dry) return;
  const t = ctx.currentTime;
  tone.frequency.setTargetAtTime(1900 - d * 1100, t, 1.5);
  wet.gain.setTargetAtTime(0.45 + d * 0.4, t, 1.5);
  dry.gain.setTargetAtTime(0.6 - d * 0.2, t, 1.5);
}

export function startPad() {
  const { ctx, bus } = audio();
  void ctx.resume();
  if (ambient) return;

  const out = ctx.createGain();
  out.gain.setValueAtTime(0, ctx.currentTime);
  out.gain.linearRampToValueAtTime(0.14, ctx.currentTime + 4);
  out.connect(bus);

  // Six voices; each glides to the matching note of the next chord.
  const voices = CHORDS[0].map((f, i) => {
    const o = ctx.createOscillator();
    o.type = i < 2 ? "sine" : "triangle";
    o.frequency.value = f;
    o.detune.value = (i % 2 ? 1 : -1) * (3 + i);
    const g = ctx.createGain();
    g.gain.value = i < 2 ? 0.32 : 0.13;
    // Slow, out-of-phase swells so the chord breathes.
    const lfo = ctx.createOscillator();
    const depth = ctx.createGain();
    lfo.frequency.value = 0.05 + i * 0.013;
    depth.gain.value = g.gain.value * 0.6;
    lfo.connect(depth).connect(g.gain);
    o.connect(g).connect(out);
    o.start();
    lfo.start();
    return { o, lfo };
  });

  // A breath of air: soft noise through a slowly moving band-pass.
  const noise = ctx.createBufferSource();
  const nb = ctx.createBuffer(1, ctx.sampleRate * 4, ctx.sampleRate);
  const nd = nb.getChannelData(0);
  let last = 0;
  for (let i = 0; i < nd.length; i++) {
    last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02; // brown-ish
    nd[i] = last * 3.5;
  }
  noise.buffer = nb;
  noise.loop = true;
  const band = ctx.createBiquadFilter();
  band.type = "bandpass";
  band.frequency.value = 500;
  band.Q.value = 0.7;
  const airLfo = ctx.createOscillator();
  const airDepth = ctx.createGain();
  airLfo.frequency.value = 0.03;
  airDepth.gain.value = 250;
  airLfo.connect(airDepth).connect(band.frequency);
  const air = ctx.createGain();
  air.gain.value = 0.05;
  noise.connect(band).connect(air).connect(out);
  noise.start();
  airLfo.start();

  let chord = 0;
  const timer = setInterval(() => {
    chord = (chord + 1) % CHORDS.length;
    const t = ctx.currentTime;
    voices.forEach((v, i) => v.o.frequency.setTargetAtTime(CHORDS[chord][i], t, 2.2));
  }, CHORD_SECONDS * 1000);

  ambient = {
    stop: () => {
      clearInterval(timer);
      const t = ctx.currentTime;
      out.gain.cancelScheduledValues(t);
      out.gain.setValueAtTime(out.gain.value, t);
      out.gain.linearRampToValueAtTime(0, t + 1.5);
      [...voices.flatMap((v) => [v.o, v.lfo]), noise, airLfo].forEach((n) => n.stop(t + 1.6));
    },
  };
}

export function stopPad() {
  ambient?.stop();
  ambient = null;
}

function running() {
  return ctx && ctx.state === "running" ? audio() : null;
}

/** A soft glass bell (FM), for a chapter arriving. */
export function chime(index = 0) {
  const a = running();
  if (!a) return;
  const { ctx, bus } = a;
  const t = ctx.currentTime;
  const f = BELLS[index % BELLS.length];
  const carrier = ctx.createOscillator();
  carrier.frequency.value = f;
  const mod = ctx.createOscillator();
  mod.frequency.value = f * 3.5;
  const modGain = ctx.createGain();
  modGain.gain.setValueAtTime(f * 1.2, t);
  modGain.gain.exponentialRampToValueAtTime(1, t + 1.8);
  mod.connect(modGain).connect(carrier.frequency);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(0.07, t + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 3.5);
  carrier.connect(g).connect(bus);
  carrier.start(t);
  mod.start(t);
  carrier.stop(t + 3.6);
  mod.stop(t + 3.6);
}

/** A slow swell of air, for the splice between worlds. */
export function whoosh(intensity = 1) {
  const a = running();
  if (!a) return;
  const { ctx, bus } = a;
  const t = ctx.currentTime;
  const len = 2.6;
  const buf = ctx.createBuffer(1, ctx.sampleRate * len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  const src = ctx.createBufferSource();
  src.buffer = buf;
  const lp = ctx.createBiquadFilter();
  lp.type = "lowpass";
  lp.Q.value = 0.8;
  lp.frequency.setValueAtTime(200, t);
  lp.frequency.exponentialRampToValueAtTime(1400, t + len * 0.5);
  lp.frequency.exponentialRampToValueAtTime(150, t + len);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(0.09 * intensity, t + len * 0.5);
  g.gain.linearRampToValueAtTime(0, t + len);
  src.connect(lp).connect(g).connect(bus);
  src.start(t);
}

/** A tiny soft click for UI. */
export function blip() {
  const a = running();
  if (!a) return;
  const { ctx, bus } = a;
  const t = ctx.currentTime;
  const o = ctx.createOscillator();
  o.type = "sine";
  o.frequency.setValueAtTime(1320, t);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.035, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.25);
  o.connect(g).connect(bus);
  o.start(t);
  o.stop(t + 0.3);
}

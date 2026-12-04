/**
 * Tiny synthesized sound kit (Web Audio, no asset files):
 * an ambient synthwave pad, a "whoosh" for arrivals and a UI blip.
 */

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let pad: { stop: () => void } | null = null;

function audio() {
  if (!ctx) {
    ctx = new AudioContext();
    master = ctx.createGain();
    master.gain.value = 0.6;
    master.connect(ctx.destination);
  }
  return { ctx, master: master! };
}

export function startPad() {
  const { ctx, master } = audio();
  void ctx.resume();
  if (pad) return;
  const out = ctx.createGain();
  out.gain.setValueAtTime(0, ctx.currentTime);
  out.gain.linearRampToValueAtTime(0.05, ctx.currentTime + 3);
  const filter = ctx.createBiquadFilter();
  filter.type = "lowpass";
  filter.frequency.value = 520;
  filter.Q.value = 4;
  const lfo = ctx.createOscillator();
  const lfoGain = ctx.createGain();
  lfo.frequency.value = 0.07;
  lfoGain.gain.value = 260;
  lfo.connect(lfoGain).connect(filter.frequency);
  // A minor add9: A2, E3, B3, C4
  const oscs = [110, 164.81, 246.94, 261.63].flatMap((f) =>
    [-6, 6].map((detune) => {
      const o = ctx.createOscillator();
      o.type = "sawtooth";
      o.frequency.value = f;
      o.detune.value = detune;
      o.connect(filter);
      o.start();
      return o;
    }),
  );
  filter.connect(out).connect(master);
  lfo.start();
  pad = {
    stop: () => {
      const t = ctx.currentTime;
      out.gain.cancelScheduledValues(t);
      out.gain.setValueAtTime(out.gain.value, t);
      out.gain.linearRampToValueAtTime(0, t + 0.8);
      [...oscs, lfo].forEach((o) => o.stop(t + 0.9));
    },
  };
}

export function stopPad() {
  pad?.stop();
  pad = null;
}

export function whoosh(intensity = 1) {
  if (!ctx || ctx.state !== "running") return;
  const { master } = audio();
  const t = ctx.currentTime;
  const len = 1.6;
  const buf = ctx.createBuffer(1, ctx.sampleRate * len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  const src = ctx.createBufferSource();
  src.buffer = buf;
  const bp = ctx.createBiquadFilter();
  bp.type = "bandpass";
  bp.Q.value = 1.2;
  bp.frequency.setValueAtTime(250, t);
  bp.frequency.exponentialRampToValueAtTime(1800, t + len * 0.45);
  bp.frequency.exponentialRampToValueAtTime(180, t + len);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(0.22 * intensity, t + len * 0.45);
  g.gain.linearRampToValueAtTime(0, t + len);
  src.connect(bp).connect(g).connect(master);
  src.start(t);
}

export function blip() {
  if (!ctx || ctx.state !== "running") return;
  const { master } = audio();
  const t = ctx.currentTime;
  const o = ctx.createOscillator();
  o.type = "triangle";
  o.frequency.setValueAtTime(880, t);
  o.frequency.exponentialRampToValueAtTime(1760, t + 0.08);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.08, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.18);
  o.connect(g).connect(master);
  o.start(t);
  o.stop(t + 0.2);
}

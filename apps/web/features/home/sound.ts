/** Original music made in the browser: a slow house beat, a pad and a few plucked notes. */
const BPM = 104;
const EIGHTH = 60 / BPM / 2;
const CHORDS = [[57, 60, 64, 67], [53, 57, 60, 64], [48, 55, 60, 64], [55, 59, 62, 67]];
const hz = (note: number) => 440 * 2 ** ((note - 69) / 12);

export interface Bands {
  bass: number;
  mid: number;
  high: number;
  level: number;
}

export function createSound() {
  const ctx = new AudioContext();
  const analyser = ctx.createAnalyser();
  analyser.fftSize = 1024;
  analyser.smoothingTimeConstant = 0.8;
  const master = ctx.createGain();
  master.gain.value = 0;
  const limiter = ctx.createDynamicsCompressor();
  analyser.connect(limiter).connect(master).connect(ctx.destination);

  const echo = ctx.createDelay(1);
  echo.delayTime.value = EIGHTH * 1.5;
  const feedback = ctx.createGain();
  feedback.gain.value = 0.32;
  echo.connect(feedback).connect(echo);
  echo.connect(analyser);

  const hiss = ctx.createBuffer(1, ctx.sampleRate * 0.1, ctx.sampleRate);
  const samples = hiss.getChannelData(0);
  for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;

  function tone(type: OscillatorType, frequency: number, at: number, length: number, volume: number, attack = 0.005, cutoff = 2400) {
    const source = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();
    source.type = type;
    source.frequency.value = frequency;
    filter.frequency.value = cutoff;
    gain.gain.setValueAtTime(0, at);
    gain.gain.linearRampToValueAtTime(volume, at + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + length);
    source.connect(filter).connect(gain).connect(analyser);
    source.start(at);
    source.stop(at + length);
    return { source, gain };
  }

  function beat(step: number, at: number) {
    const chord = CHORDS[Math.floor(step / 16) % CHORDS.length];
    if (step % 2 === 0) {
      const { source } = tone("sine", 130, at, 0.32, 0.75);
      source.frequency.exponentialRampToValueAtTime(42, at + 0.11);
    } else {
      const hat = ctx.createBufferSource();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();
      hat.buffer = hiss;
      filter.type = "highpass";
      filter.frequency.value = 6500;
      gain.gain.setValueAtTime(0.13, at);
      gain.gain.exponentialRampToValueAtTime(0.001, at + 0.07);
      hat.connect(filter).connect(gain).connect(analyser);
      hat.start(at);
      tone("triangle", hz(chord[0] - 24), at, 0.26, 0.4);
    }
    if (step % 16 === 0) for (const note of chord) tone("sawtooth", hz(note), at, EIGHTH * 17, 0.05, 0.9, 900);
    if (step % 8 === 3 || step % 8 === 6) tone("triangle", hz(chord[step % 4] + 12), at, 0.5, 0.12).gain.connect(echo);
  }

  let step = 0;
  let next = 0;
  let timer = 0;
  // Notes are booked a little ahead, so a busy page cannot make the beat stumble.
  function book() {
    while (next < ctx.currentTime + 0.25) {
      beat(step++, next);
      next += EIGHTH;
    }
  }

  const bins = new Uint8Array(analyser.frequencyBinCount);
  const band = (from: number, to: number) => {
    const width = ctx.sampleRate / analyser.fftSize;
    const first = Math.max(1, Math.floor(from / width));
    const last = Math.max(first + 1, Math.ceil(to / width));
    let sum = 0;
    for (let i = first; i < last; i++) sum += bins[i];
    return sum / (last - first) / 255;
  };

  return {
    async start() {
      await ctx.resume();
      next = ctx.currentTime + 0.06;
      master.gain.setTargetAtTime(0.42, ctx.currentTime, 0.4);
      clearInterval(timer);
      timer = window.setInterval(book, 60);
      book();
    },
    async stop() {
      clearInterval(timer);
      master.gain.setTargetAtTime(0, ctx.currentTime, 0.08);
      await new Promise((done) => setTimeout(done, 350));
      if (ctx.state !== "closed") await ctx.close();
    },
    /** One plucked note for a listing in the timetable. */
    pluck(row: number) {
      tone("triangle", hz([76, 72, 67][row] ?? 64), ctx.currentTime, 0.45, 0.3).gain.connect(echo);
    },
    /** Milliseconds until the next beat, so the timetable plays in time with the music. */
    untilBeat: () => Math.max(0, ((next - ctx.currentTime) % EIGHTH) * 1000),
    bands(): Bands {
      analyser.getByteFrequencyData(bins);
      const bass = band(30, 160), mid = band(200, 2200), high = band(4000, 12000);
      return { bass, mid, high, level: (bass + mid + high) / 3 };
    },
    /** Bars from low to high, each covering the same musical distance. */
    spectrum: (bars: number[]) => bars.forEach((_, i) => {
      bars[i] = band(40 * 300 ** (i / bars.length), 40 * 300 ** ((i + 1) / bars.length));
    }),
  };
}

export type Sound = ReturnType<typeof createSound>;
export const BEAT_MS = EIGHTH * 1000;

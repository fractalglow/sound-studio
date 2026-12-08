// Affinity Time Sound Studio: the steel string.
// One file, two homes: Node renders the takes the ear measures, and the
// studio page runs the same code live in an AudioWorklet. Every version
// stays here and stays playable, outtakes included.
//
// Bench rule: one cause changes per version, so the ear can say what it did.

function rng(seed) { // Park-Miller: the same pluck every time for the same seed
  let s = (seed % 2147483646) + 1;
  return () => ((s = (s * 16807) % 2147483647) / 2147483647) * 2 - 1;
}

// v0.1: textbook Karplus-Strong (1983).
// A loop of N samples filled with noise; each trip round the loop averages
// neighbours (losing highs) and scales by g (losing everything).
class StringV01 {
  constructor(sr) { this.sr = sr; this.on = false; }
  pluck(f0, o = {}) {
    const N = Math.max(2, Math.round(this.sr / f0));
    const r = rng(o.seed ?? 7), v = o.vel ?? 0.7;
    this.buf = new Float32Array(N);
    for (let k = 0; k < N; k++) this.buf[k] = v * r();
    this.i = 0; this.last = 0; this.g = 0.996; this.on = true;
  }
  tick() {
    if (!this.on) return 0;
    const x = this.buf[this.i];
    const y = this.g * 0.5 * (x + this.last);
    this.last = x; this.buf[this.i] = y;
    this.i = (this.i + 1) % this.buf.length;
    return y;
  }
  state() { return this.buf; }
}

// v0.2: one change, the tuning.
// v0.1 ran flat (-16 cents at E5, measured) for two reasons: the loop length
// was rounded to whole samples, and the averaging filter adds half a sample of
// delay nobody counted. Now the loop is (sr/f0 - 0.5) samples long, the
// fractional part supplied by a first-order allpass (Jaffe and Smith 1983).
class StringV02 extends StringV01 {
  pluck(f0, o = {}) {
    const D = this.sr / f0 - 0.5;        // what the delay line itself must hold
    const N = Math.floor(D - 0.1);       // keep the allpass delay in [0.1, 1.1)
    const d = D - N;
    this.c = (1 - d) / (1 + d);
    const r = rng(o.seed ?? 7), v = o.vel ?? 0.7;
    this.buf = new Float32Array(N);
    for (let k = 0; k < N; k++) this.buf[k] = v * r();
    this.i = 0; this.last = 0; this.ax = 0; this.ay = 0; this.g = 0.996; this.on = true;
  }
  tick() {
    if (!this.on) return 0;
    const x = this.buf[this.i];
    const a = this.c * x + this.ax - this.c * this.ay;   // allpass: fraction of a sample
    this.ax = x; this.ay = a;
    const y = this.g * 0.5 * (a + this.last);
    this.last = a; this.buf[this.i] = y;
    this.i = (this.i + 1) % this.buf.length;
    return y;
  }
}

// v0.3: one change, the losses.
// v0.1/v0.2 lose a fixed fraction per trip round the loop, so the low E rang
// 20 s and A5 died in 1.3 s (measured). A real string loses energy per second,
// by frequency. The averaging filter becomes a one-pole loss filter
//   H(z) = g (1 - a) / (1 - a z^-1)
// solved per note so the fundamental and a 4 kHz partial die in set times.
// The targets are choices to be tested, not measurements of a real guitar:
//   T60(fundamental) = 7 s * (82.4 Hz / f0)^0.35,  T60(4 kHz) = 0.8 s.
// The filter's own delay at f0 is subtracted so the tuning stays exact.
const T60_FUND = f0 => 7 * Math.pow(82.4069 / f0, 0.35);
const T60_HIGH = 0.8, F_HIGH = 4000;
function lossFilter(sr, f0, t1, t2, f2) {
  const w1 = 2 * Math.PI * f0 / sr, w2 = 2 * Math.PI * f2 / sr;
  const G1 = Math.pow(10, -3 / (t1 * f0)), G2 = Math.pow(10, -3 / (t2 * f0)); // per trip
  const mag = (a, w) => (1 - a) / Math.sqrt(1 - 2 * a * Math.cos(w) + a * a);
  let lo = 0, hi = 0.999;
  for (let it = 0; it < 60; it++) {   // more a = more top-end loss; match G2/G1
    const a = (lo + hi) / 2;
    if (mag(a, w2) / mag(a, w1) > G2 / G1) lo = a; else hi = a;
  }
  const a = (lo + hi) / 2;
  const g = Math.min(0.99999, G1 / mag(a, w1));  // a passive string: never gain > 1
  const pd = Math.atan2(a * Math.sin(w1), 1 - a * Math.cos(w1)) / w1; // delay at f0, samples
  return { a, g, pd };
}
class StringV03 extends StringV01 {
  pluck(f0, o = {}) {
    const L = lossFilter(this.sr, f0, o.t60 ?? T60_FUND(f0), T60_HIGH, F_HIGH);
    this.fa = L.a; this.fg = L.g;
    const D = this.sr / f0 - L.pd;
    const N = Math.floor(D - 0.1), d = D - N;
    this.c = (1 - d) / (1 + d);
    const r = rng(o.seed ?? 7), v = o.vel ?? 0.7;
    this.buf = new Float32Array(N);
    for (let k = 0; k < N; k++) this.buf[k] = v * r();
    this.i = 0; this.lp = 0; this.ax = 0; this.ay = 0; this.on = true;
  }
  tick() {
    if (!this.on) return 0;
    const x = this.buf[this.i];
    const a = this.c * x + this.ax - this.c * this.ay;
    this.ax = x; this.ay = a;
    this.lp = this.fg * (1 - this.fa) * a + this.fa * this.lp;   // the loss filter
    this.buf[this.i] = this.lp;
    this.i = (this.i + 1) % this.buf.length;
    return this.lp;
  }
}

// v0.4: one change, the pluck.
// Noise was a lottery: every pluck a different tone colour, and once (A2 in
// v0.1) a fundamental 28 dB down. A real pluck pulls the string into a
// triangle with its peak at the pick, then lets go. That shape is the cause:
// plucked at a fraction p of the length, partials at multiples of 1/p can't
// sound (p = 0.2 removes 5, 10, 15 ...). A pick has width and give, so the
// corner is rounded over `soft` samples. Mean removed: a string at rest has
// no offset.
class StringV04 extends StringV03 {
  pluck(f0, o = {}) {
    super.pluck(f0, o);
    const N = this.buf.length, p = Math.min(0.5, Math.max(0.02, o.pos ?? 0.2)), v = o.vel ?? 0.7;
    const apex = p * N, raw = new Float32Array(N);
    for (let k = 0; k < N; k++) raw[k] = k < apex ? k / apex : (N - k) / (N - apex);
    const w = Math.max(1, Math.round(o.soft ?? 2));    // pick width/give, in samples
    let mean = 0;
    for (let k = 0; k < N; k++) {
      let s = 0;
      for (let j = -w; j <= w; j++) s += raw[(k + j + N) % N];
      this.buf[k] = s / (2 * w + 1); mean += this.buf[k];
    }
    mean /= N;
    for (let k = 0; k < N; k++) this.buf[k] = v * 1.6 * (this.buf[k] - mean);
  }
}

// v0.5: one change, where we listen.
// v0.4 played the string's displacement, which falls off as 1/k^2: brightness
// dropped from ~6 kHz to ~1.6 kHz (measured). A guitar hears the string
// through the bridge, pushed by a force that follows the string's slope there.
// Slope is the change from one sample to the next, which lifts partial k by
// about k (1/k overall): predicted +6 dB at k=2, +12 dB at k=4.
class StringV05 extends StringV04 {
  pluck(f0, o = {}) { super.pluck(f0, o); this.prevOut = 0; this.k0 = 0.25 * this.sr / (2 * Math.PI * f0); }
  tick() {
    const y = super.tick();
    const force = (y - this.prevOut) * this.k0;   // scaled so the fundamental keeps its level
    this.prevOut = y;
    return force;
  }
}

// v0.6: one change, the pick's give.
// v0.5 heard through the bridge, but its pick was a razor: a corner 2 samples
// (0.05 ms) wide, so the bridge felt a spike. Peaks ran 8x hot and brightness
// sat near 9.8 kHz on the low E (measured). A pick, or a fingertip, bends and
// stays in contact for a moment. The corner is now rounded by a Gaussian whose
// width is a contact time in ms ("give"). A Gaussian, not a flat average,
// because a flat average carves false holes in the spectrum.
class StringV06 extends StringV05 {
  pluck(f0, o = {}) {
    super.pluck(f0, { ...o, soft: 0.5 });            // v0.4's shape, corner untouched
    const N = this.buf.length, sig = Math.max(0.3, (o.give ?? 0.09) * this.sr / 1000);
    const W = Math.ceil(4 * sig), ker = [];
    let ks = 0;
    for (let j = -W; j <= W; j++) { const g = Math.exp(-0.5 * (j / sig) ** 2); ker.push(g); ks += g; }
    const src = Float32Array.from(this.buf);
    for (let k = 0; k < N; k++) {
      let s = 0;
      for (let j = -W; j <= W; j++) s += src[(k + j + N * 8) % N] * ker[j + W];
      this.buf[k] = s / ks;
    }
  }
}

// v0.7: one change, the moment of release.
// v0.6 FALSIFIED my v0.5 diagnosis: softening the pick 4x moved peaks and
// brightness by under 1% (measured). The spike wasn't the pick. When the loop
// starts, its allpass and loss filter start from zero while the string is
// already bent: a step that gets written into the loop and goes round every
// trip, and the bridge turns a step into a spike. A held string at the instant
// of release has no such step: everything is already in shape. So the filters
// (and the bridge's last reading) start where the shape says they already are.
class StringV07 extends StringV06 {
  pluck(f0, o = {}) {
    super.pluck(f0, o);
    const prev = this.buf[this.buf.length - 1];
    this.ax = prev; this.ay = prev; this.lp = prev; this.prevOut = prev;
  }
}

const STRING_VERSIONS = { '0.1': StringV01, '0.2': StringV02, '0.3': StringV03, '0.4': StringV04, '0.5': StringV05, '0.6': StringV06, '0.7': StringV07 };
if (typeof module !== 'undefined') module.exports = { STRING_VERSIONS, rng };

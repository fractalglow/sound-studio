// Affinity Time Sound Studio: the wooden flute, v0.1. A physical model.
// A flute has no reed and no string: the player blows a thin jet of air across the sharp edge of the embouchure hole.
// The jet wavers and is deflected now into the bore, now out of it, by the air already moving in the bore; the bore,
// a tube with a resonance at its length, answers back; the two lock together into a tone. Blow harder and the jet
// crosses faster and the tube's second resonance takes over: the octave (overblowing). Much of the air never becomes
// tone at all, and is heard as breath.
//
// What is modelled (after Fletcher and Rossing's jet-drive account and the waveguide flute of Cook's STK):
//   the bore       a delay line of the tube's length with a lossy, low-passing reflection at the open end, inverted
//   the jet        a second, shorter delay (the time for the jet to cross the embouchure: a fraction of the bore's
//                  period that the player sets with lips and pressure) feeding a cubic nonlinearity (the edge
//                  dividing the flow), with a DC blocker
//   the breath     a pressure envelope per note (tongued: a quick rise with a little overshoot; slurred: the breath
//                  goes on and only the fingered length changes), turbulent noise riding on the pressure, and a
//                  breath vibrato (the flautist's: mostly loudness, a little pitch)
//   the sound      radiated from the open end and the embouchure (a gentle high-pass), plus some of the breath noise
// Simplifications, kept honest: the tone holes are an ideal shortening of the tube (no cross-fingering colour);
// the bore is cylindrical; the jet has one delay, not a velocity profile.
//
// In a score: {"t": 0, "src": "flute", "bpm": 60, "notes": "D5:1 E5:1~ F#5:2 r:1", "vel": 0.7, "breath": 0.12,
//   "vib": 0.08, "jet": 0.32}. "~" slurs into the next note; "r" is a breath.

let FLUTE_PITCH_CORR = [[293.66,3.279],[349.23,3.021],[440,2.53],[523.25,2.121],[587.33,1.858],[698.46,1.485],[880,1.041],[1046.5,0.763],[1174.66,0.603],[1396.91,0.414],[1760,0.231]];   // [Hz, samples], measured at vel 0.7, two iterations (outtake flute 002), retuned after the aim (flute 003)
function _fHz(note) { const m = /^([A-G])([#b]?)(-?\d)$/.exec(note); if (!m) return null;
  const pc = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0);
  return 440 * Math.pow(2, (12 * (+m[3] + 1) + pc - 69) / 12); }

class _FDelay {
  constructor(max) { this.b = new Float32Array(max); this.size = max; this.w = 0; this.L = 10; }
  tick(x) { this.b[this.w] = x; let r = this.w - this.L; while (r < 0) r += this.size; const i = Math.floor(r), fr = r - i;
    const y = this.b[i % this.size] * (1 - fr) + this.b[(i + 1) % this.size] * fr; this.w = (this.w + 1) % this.size; return y; }
}

function _fParse(notes, bpm) {
  const beat = 60 / (+bpm || 60), out = []; let u = 0;
  for (let tok of String(notes || '').trim().split(/\s+/).filter(Boolean)) {
    const slur = tok.endsWith('~'); if (slur) tok = tok.slice(0, -1);
    const [n, d] = tok.split(':'); const dur = (+d || 1) * beat;
    out.push({ t: u, note: n, dur, slur, rest: /^r$/i.test(n) }); u += dur;
  }
  return out;
}

function fluteInto(L, R, sr, t, o) {
  const seq = _fParse(o.notes, o.bpm); if (!seq.length) return null;
  const total = seq[seq.length - 1].t + seq[seq.length - 1].dur, s0 = Math.round(t * sr);
  const n = Math.min(L.length - s0, Math.round((total + 0.8) * sr)); if (n <= 0) return null;
  const tuneK = Math.pow(2, (+o.cents || 0) / 1200), jetRatio = o.jet ?? 0.6, pole = o.pole ?? (0.7 - 0.1 * 22050 / sr);
  const bore = new _FDelay(Math.ceil(1.5 * sr / 200) + 8), jet = new _FDelay(Math.ceil(1.5 * sr / 200) + 8);
  const rnd = (() => { let s = (o.seed ?? 5) * 7919 + 1; return () => (s = s * 16807 % 2147483647) / 2147483647 * 2 - 1; })();
  // the period of the loop: bore delay plus the reflection filter's phase delay plus the correction measured in calibration
  const corr = o.pitch_corr ?? 0;
  // measured, not derived: the jet's delay and the edge lengthen the loop's period by about 2% (35 to 45 cents flat
  // across D4 to A6 at vel 0.7, uncorrected). This table of samples to remove, by frequency, came from the calibration
  // (outtake flute 002) and is interpolated in log frequency.
  const corrAt = f => { const T = FLUTE_PITCH_CORR; if (!T.length) return 0; const lf = Math.log(f);
    if (lf <= Math.log(T[0][0])) return T[0][1]; if (lf >= Math.log(T[T.length - 1][0])) return T[T.length - 1][1];
    for (let k = 0; k + 1 < T.length; k++) { const a = Math.log(T[k][0]), b = Math.log(T[k + 1][0]); if (lf <= b) return T[k][1] + (T[k + 1][1] - T[k][1]) * (lf - a) / (b - a); } return 0; };
  let Nnow = 20; const aim = o.aim ?? -0.17;   // where the jet points relative to the edge: off-centre adds even harmonics (outtake flute 003)
  // As in STK: the bore is 1.5 periods long and the tone stands on its second resonance (the jet "overblows" it),
  // which is how this loop speaks steadily; the filter's phase delay and one sample of the loop are taken out.
  const bmul = o.bore_mult ?? 1, sgn = o.refl_sign ?? 1;
  const setF = f => { const fb = f / bmul, w = 2 * Math.PI * f / sr, fd = Math.atan2(pole * Math.sin(w), 1 - pole * Math.cos(w)) / w;
    const N = Math.max(4, sr / fb - fd - 1 - corrAt(f) + corr); bore.L = N; Nnow = N; };
  const vel = o.vel ?? 0.7, Pmax = 0.95 + 0.25 * vel, P0 = 0.95 + 0.25 * 0.7, noiseG = o.breath ?? 0.12, vibD = o.vib ?? 0.08, vibR = o.vib_rate ?? 4.8;
  const env = tt => {                                             // breath pressure: per note, tongued or slurred
    let k = 0; while (k + 1 < seq.length && seq[k + 1].t <= tt) k++;
    const m = seq[k]; if (m.rest || tt > total) return { p: 0, m };
    const prev = seq[k - 1], tongued = !(prev && prev.slur && !prev.rest), a = tt - m.t, b = m.t + m.dur - tt;
    let p = 1;
    if (tongued) { p = a < 0.04 ? a / 0.04 * 1.12 : a < 0.12 ? 1.12 - 0.12 * (a - 0.04) / 0.08 : 1; }
    if (!m.slur && b < 0.05) p *= Math.max(0, b / 0.05);
    return { p, m };
  };
  const vib = tt => { let k = 0; while (k + 1 < seq.length && seq[k + 1].t <= tt) k++; const into = tt - seq[k].t;
    return Math.min(1, Math.max(0, (into - 0.25) / 0.4)) * Math.sin(2 * Math.PI * vibR * tt); };
  let fz = 0, dcx = 0, dcy = 0, hp = 0, hpx = 0, peak = 0, curNote = null, nz = 0, last = 0;
  const pan = o.pan ?? 0, gl = Math.cos((pan + 1) * Math.PI / 4), gr = Math.sin((pan + 1) * Math.PI / 4), out = 0.25 * (0.35 + 0.65 * vel) * (o.gain ?? 1);
  // the loop: bore output -> open-end reflection -> DC block -> jet -> edge -> bore
  for (let i = 0; i < n; i++) {
    const tt = i / sr, { p, m } = env(tt);
    if (m && !m.rest && m.note !== curNote) { curNote = m.note; setF(_fHz(m.note) * tuneK); }
    const v = vib(tt), pressure = Pmax * p * (1 + vibD * v);
    jet.L = Math.max(1, Nnow * Math.min(0.9, jetRatio * Math.sqrt(P0 / Math.max(pressure, 0.05))));   // a faster jet crosses sooner
    nz = 0.6 * nz + 0.4 * rnd();
    const breath = pressure + noiseG * pressure * nz;
    fz = (1 - pole) * last + pole * fz;                           // the open end: a lossy low-pass (STK's OnePole, gain -1, negated)
    let temp = sgn * fz;
    const dc = temp - dcx + 0.99 * dcy; dcx = temp; dcy = dc; temp = dc;  // DC blocked
    let pd = breath - 0.5 * temp;                                 // the jet sees the breath minus the bore's push
    pd = jet.tick(pd);
    const pj = pd + aim; let edge = pj * (pj * pj - 1); if (edge > 1) edge = 1; if (edge < -1) edge = -1;
    last = bore.tick(edge + 0.5 * temp);
    hp = 0.985 * (hp + last - hpx); hpx = last;                   // radiation: a gentle high-pass
    const y = out * (0.3 * hp + 0.06 * noiseG * pressure * nz);
    const fade = i > n - 256 ? (n - i) / 256 : 1;
    L[s0 + i] += y * gl * fade; R[s0 + i] += y * gr * fade; if (Math.abs(y) > peak) peak = Math.abs(y);
  }
  return { notes: seq.filter(q => !q.rest).length, peak };
}

if (typeof module !== 'undefined') module.exports = { fluteInto, _fHz, setFluteCorr: t => { FLUTE_PITCH_CORR = t; } };

// Affinity Time Sound Studio: the syrinx, v0.1. A physical model of a songbird's voice, made for the hermit thrush.
// A songbird's voice box sits where the windpipe splits into the two bronchi, and it has a sound source in each:
// two pairs of fleshy pads (the labia), one pair per side, each driven by air from the lungs and tightened by its own
// muscles. The two sides can sing at once, on different notes. Above them, the windpipe and the throat (the
// oropharyngeal-esophageal cavity) filter the sound; a singing bird retunes that cavity to follow its own pitch,
// which is why so much birdsong comes out as nearly pure tones.
//
// What is modelled:
//   each side       a self-sustained oscillator for the labia, in the normal form used in published syrinx models
//                   (Mindlin and colleagues): x'' = -w^2 x + w (p - b) x' - w c x^2 x' + w e x x'. w is set by muscle
//                   tension (the pitch); p is the air pressure and b the threshold below which the labia do not
//                   vibrate; c keeps the swing finite; e, a small asymmetry, gives the even overtones that a real
//                   labium's opening and closing differ by. Integrated at 8 times the output rate.
//   the breath      a pressure envelope per syllable (a rise, a hold, a fall); below threshold the oscillation dies
//                   away on its own, so a short note can fail to start, as in a bird; a little airflow noise
//   the wavering    a living bird does not hold a note still. Measured in XC1036596's held whistles, after taking
//                   out each whistle's slow curve: the pitch wanders by about 5 cents and the loudness by about
//                   3.5 dB (both standard deviations), half the wandering slower than about 9 Hz. v0.1 held still
//                   (0.5 cents, 0.4 dB) and sounded part electronic. Here each side wanders the same way: two slow
//                   random processes (Ornstein-Uhlenbeck), one for pitch and one for breath, at the measured size.
//   the throat      a resonance that follows each side's pitch (Q about 7), which takes the overtones down about 20 dB
//                   more. Simplification, kept honest: a real bird has one throat for both sides, tuned to one pitch
//                   at a time; here each side has its own, so a second voice is not dimmed by the first's tuning.
// Not modelled: the beak (its radiation and its opening), the trachea's own resonances, the beak's opening and closing during a song, interaction between the
// two sides through the shared airway.
//
// In a score: {"t": 0, "src": "bird", "song": [[t, dur, f_start, f_end, side, level, shape], ...], "vel": 0.6,
//   "pan": 0.2}. t and dur in seconds from the event; f in Hz; side "L" or "R"; level 0..1; shape "lin" (a straight
//   glide in log frequency) or "exp" (fast at first, settling: the falling opening whistle of a hermit thrush).

function _syrinxRender(sr, song, o = {}) {
  const OS = 8, fs = sr * OS, dt = 1 / fs;
  const end = Math.max(...song.map(s => s[0] + s[1])) + 0.05;
  const N = Math.ceil(end * sr), out = new Float64Array(N);
  let seed = (o.seed ?? 7) >>> 0;
  const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296 - 0.5; };
  for (const side of ['L', 'R']) {
    const syl = song.filter(s => (s[4] || 'L') === side).sort((a, b) => a[0] - b[0]);
    if (!syl.length) continue;
    let x = 0, y = 0, k = 0, lf = null, lastOn = -1, zc = 0, zd = 0;
    const wc = o.waver_cents ?? 7, wd = o.waver_db ?? 6, tau = 1 / (2 * Math.PI * (o.waver_hz ?? 3)), dts = 1 / sr;
    const ouA = Math.exp(-dts / tau), ouB = Math.sqrt(1 - ouA * ouA);
    const gauss = () => { let u = 0; for (let q = 0; q < 6; q++) u += rnd(); return u * Math.SQRT2; };   // sum of six uniforms: near-normal, unit variance
    const glideK = 1 - Math.exp(-1 / (sr * 0.0015));
    // throat resonator state (a 2-pole resonance retuned each output sample)
    let r1 = 0, r2 = 0, s1 = 0, s2 = 0;
    const Q = o.throat_q ?? 7, b = 0.0, c = 1.0, e = o.asym ?? 0.12, mu = o.mu ?? 0.28;
    for (let n = 0; n < N; n++) {
      const t = n / sr;
      while (k < syl.length - 1 && t > syl[k][0] + syl[k][1] + 0.004) k++;
      const s = syl[k];
      // the pitch: a glide within the syllable; between syllables it holds the nearest one's
      const u = Math.min(1, Math.max(0, (t - s[0]) / s[1]));
      const shape = s[6] || 'lin';
      const g = shape === 'exp' ? (1 - Math.exp(-u / 0.28)) / (1 - Math.exp(-1 / 0.28)) : u;
      const lfT = Math.log(s[2]) + (Math.log(s[3]) - Math.log(s[2])) * g;
      // muscles do not jump: between notes close together the pitch moves over about 1.5 ms (v0.1 jumped, and each
      // jump rang the throat like a click: vertical lines through the spectrogram that the bird does not have)
      if (lf === null || (t - lastOn > 0.03 && t <= s[0] + 0.0005)) lf = lfT; else lf += (lfT - lf) * glideK;
      zc = zc * ouA + ouB * gauss(); zd = zd * ouA + ouB * gauss();
      const f = Math.exp(lf + zc * wc / 1200 * Math.LN2);
      // the breath: pressure over threshold while the syllable lasts
      const att = Math.max(0.004, Math.min(0.008, s[1] * 0.3)), rel = Math.max(0.004, Math.min(0.010, s[1] * 0.35));
      let p = 0;
      for (let j = Math.max(0, k - 1); j <= Math.min(syl.length - 1, k + 1); j++) {
        const q = syl[j], tt = t - q[0];
        if (tt < -0.001 || tt > q[1] + rel) continue;
        const env = tt < att ? 0.5 - 0.5 * Math.cos(Math.PI * Math.max(0, tt / att)) : tt < q[1] ? 1 : 0.5 + 0.5 * Math.cos(Math.PI * Math.min(1, (tt - q[1]) / rel));
        p = Math.max(p, env * (q[5] ?? 1));
      }
      p *= Math.pow(10, zd * wd / 20);
      if (p > 0.02) lastOn = t;
      const drive = p > 0.02 ? mu * (0.4 + 0.6 * p) : -0.6;        // over threshold it sustains; under it, it dies away
      // a self-sustained oscillator runs a little flat of its stiffness, by about the square of its drive (measured:
      // 12.4 cents at full drive, the same from 2 to 8 kHz); the bird's muscles tighten to compensate, and so does this
      const w = 2 * Math.PI * f * (drive > 0 ? Math.pow(2, 158 * drive * drive / 1200) : 1);
      const A = (X, Y) => drive > 0 ? -w * w * X + w * drive * (1 - c * X * X) * Y + w * e * X * Y : -w * w * X + w * drive * Y;
      for (let m = 0; m < OS; m++) {                               // the labia, at 8 times the rate (fourth-order Runge-Kutta:
        const k1x = y, k1y = A(x, y);                              // a simpler step ran up to 22 cents sharp at 8 kHz)
        const k2x = y + 0.5 * dt * k1y, k2y = A(x + 0.5 * dt * k1x, y + 0.5 * dt * k1y);
        const k3x = y + 0.5 * dt * k2y, k3y = A(x + 0.5 * dt * k2x, y + 0.5 * dt * k2y);
        const k4x = y + dt * k3y, k4y = A(x + dt * k3x, y + dt * k3y);
        x += dt / 6 * (k1x + 2 * k2x + 2 * k3x + k4x); y += dt / 6 * (k1y + 2 * k2y + 2 * k3y + k4y);
        if (p > 0.02 && Math.abs(x) < 1e-6) { y += rnd() * 1e-3 * w; }   // airflow nudges it into motion
      }
      // the throat follows the pitch
      const wr = 2 * Math.PI * f / sr, al = Math.sin(wr) / (2 * Q), a0 = 1 + al;
      const B0 = al / a0, A1 = 2 * Math.cos(wr) / a0, A2 = -(1 - al) / a0;
      const src = (y / (2 * Math.PI * f)) * Math.max(p, 0) + rnd() * 0.003 * p;
      const rv = B0 * (src - s2) + A1 * r1 + A2 * r2;            // the throat's band-pass (constant peak gain). v0.1 filtered the source's first
      // difference (the beak's radiation), which made a note at 7.5 kHz 9.5 dB louder than one at 2.5 kHz: the bird's high
      // second voice is softer than its first, not louder. Left out until a beak is modelled with its opening.
      s2 = s1; s1 = src; r2 = r1; r1 = rv;
      out[n] += rv;
    }
  }
  return out;
}

function birdInto(L, R, sr, t, o) {
  if (!Array.isArray(o.song) || !o.song.length) return false;
  const buf = _syrinxRender(sr, o.song, o);
  let pk = 0; for (let i = 0; i < buf.length; i++) pk = Math.max(pk, Math.abs(buf[i]));
  if (!(pk > 0)) return true;
  const g = (o.gain ?? 1) * (o.vel ?? 0.6) * 0.5 / pk;
  const pan = Math.max(-1, Math.min(1, o.pan ?? 0)), gl = Math.cos((pan + 1) * Math.PI / 4), gr = Math.sin((pan + 1) * Math.PI / 4);
  const i0 = Math.round(t * sr);
  for (let i = 0; i < buf.length && i0 + i < L.length; i++) { L[i0 + i] += buf[i] * g * gl; R[i0 + i] += buf[i] * g * gr; }
  return true;
}

if (typeof module !== 'undefined') module.exports = { birdInto, _syrinxRender };

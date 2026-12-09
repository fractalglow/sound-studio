// Voice v1.0, the voicebox (step 3): the vocal folds open and close the glottis, and the air through it is driven by the lungs
// against the tube's own pressure (tract.js stepG), so the flow is not imposed: it is what the opening, the lungs and the tract
// make of each other. The folds' opening per cycle is kinematic (its shape is set, not simulated as a mass on springs): a
// rise and a fall within the open part of the cycle, closed for the rest, with a gap left open at the back for a breathy
// voice. Turbulence: where the jet through the glottis is fast enough, it makes a noise pressure growing with the square of
// its Reynolds number above a critical one (Flanagan's rule), which gives breathiness, aspiration and the sound of an inhale.
// Qualities (the settings are choices; what they produce is measured, bench/voice/voicebox.js):
//   modal     the everyday voice             open 55% of the cycle, closes fully, 8 cmH2O
//   breathy   a sighing voice                open 85%, a gap 0.07 cm^2 that never closes, 6 cmH2O
//   pressed   a tight, pushed voice          open 35%, closes hard, 12 cmH2O
//   falsetto  thin folds, high               open 80%, a small gap, 10 cmH2O
//   fry       the lowest register            two openings a cycle (the second smaller), irregular, 4 cmH2O
//   growl     a rough, gravelly voice        alternate pulses unequal, the false folds above rattling at half the pitch
// An inhale: the lungs pull (negative pressure) through a glottis held open.
'use strict';
const { Tract, FS, OS, RHO } = require('./tract.js');
const CMH2O = 980.665;
const Q = {
  modal:    { oq: 0.55, sq: 1.2, amax: 0.14, leak: 0.003, psub: 8 },
  breathy:  { oq: 0.85, sq: 1.0, amax: 0.10, leak: 0.07, psub: 6 },
  pressed:  { oq: 0.35, sq: 1.4, amax: 0.09, leak: 0.0, psub: 12 },
  falsetto: { oq: 0.80, sq: 1.0, amax: 0.05, leak: 0.015, psub: 10 },
  fry:      { oq: 0.22, sq: 1.3, amax: 0.10, leak: 0.0, psub: 4, double: 0.6, jitter: 0.07 },
  growl:    { oq: 0.55, sq: 1.3, amax: 0.13, leak: 0.004, psub: 10, sub: 0.35, ventricular: 0.55 },
  voiceless:{ oq: 0.5, sq: 1.0, amax: 0.0, leak: 0.25, psub: 8 },
  rest:     { oq: 0.5, sq: 1.0, amax: 0.0, leak: 0.0, psub: 0 } };       // silent: the lungs not pushing, the glottis closed   // the folds held apart (p t k f s sh h): air but no voice
const mix = (a, b, x) => { const o = {}; for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) o[k] = (a[k] ?? 0) * (1 - x) + (b[k] ?? 0) * x; return o; };
function pulse(x, sq) { const r = sq / (1 + sq); return x < r ? 0.5 - 0.5 * Math.cos(Math.PI * x / r) : 0.5 + 0.5 * Math.cos(Math.PI * (x - r) / (1 - r)); }

// phonate: o = { dur, f0: t => Hz, quality: t => name or {name: weight, ...} or settings, shape: t => {areas, length, velum},
//   inhale: [[t0, t1], ...], gain, seed, tract: {nasal}, noise: k (turbulence strength), trace: true }
function phonate(o) {
  const sr = 44100, n = Math.round(o.dur * sr), out = new Float64Array(n), T = new Tract({ sections: 40, nasal: o.tract?.nasal !== false, turbulence: o.tract?.turbulence ?? 0, strouhal: o.tract?.strouhal ?? 0.79, jetLoss: o.tract?.jetLoss, obstacle: o.tract?.obstacle, obstacleAt: o.tract?.obstacleAt });
  const trace = o.trace ? { ag: new Float32Array(n), ug: new Float32Array(n), pn: new Float32Array(n) } : null;
  let s = (o.seed || 7) >>> 0; const rnd = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296) * 2 - 1;
  let ph = 0, cyc = 0, per = 1, amp = 1, nz1 = 0, nz2 = 0, nzp = 0, nza = 0, ventPh = 0;
  const kn = o.noise ?? 40, Rc2 = 1200 * 1200, glL = 1.5, NU = 0.15, kIn = o.inhaleNoise ?? 2.2;
  // turbulence: Flanagan's form and critical Re; its strength set by measurement (3.2e-5: breathy at least 10 dB noisier than modal, modal above
  // 20 dB harmonics-to-noise; Flanagan's own 2e-6, in this model's units, left breathy cleaner than modal: outtake voice 005)
  const qAt = t => { let q = typeof o.quality === 'function' ? o.quality(t) : o.quality || 'modal';
    if (typeof q === 'string') return Q[q];
    if (q.oq !== undefined) return q;
    let acc = null, wsum = 0; for (const [k, w] of Object.entries(q)) { if (w <= 0) continue; acc = acc ? mix(acc, Q[k], w / (wsum + w)) : { ...Q[k] }; wsum += w; } return acc; };
  const fir = T.fir, K = fir.length, hist = new Float64Array(K); let hp = 0, uPrev = 0;
  const inh = o.inhale || [];
  let A1 = null, qs = null; const GL = 1 - Math.exp(-1 / (sr * 0.015));
  for (let i = 0; i < n; i++) {
    const t = i / sr;
    if ((i & 63) === 0) { const sh = o.shape(t); T.shape(sh.areas, sh.length, { velum: sh.velum ?? 0 }); A1 = T.A[1]; }
    // the folds cannot change their setting at once: every setting glides toward its target, 15 ms time constant
    // (a quality switched in one sample clicked: outtake voice 007)
    const qt = qAt(t); if (!qs) qs = { double: 0, sub: 0, ventricular: 0, jitter: 0.005, ...qt };
    for (const key of ['oq', 'sq', 'amax', 'leak', 'psub', 'double', 'sub', 'ventricular', 'jitter']) qs[key] += ((qt[key] ?? (key === 'jitter' ? 0.005 : 0)) - qs[key]) * GL;
    const q = qs, f0 = o.f0(t);
    const inhaling = inh.find(([a, b]) => t >= a && t < b);
    for (let k = 0; k < OS; k++) {
      ph += f0 / FS / per;
      if (ph >= 1) { ph -= 1; cyc++; per = 1 + (q.jitter || 0.005) * rnd(); amp = 1 + 0.03 * rnd(); }
      let Ag, Ps;
      if (inhaling) { const [a, b] = inhaling, x = Math.min(1, (t - a) / 0.08, (b - t) / 0.08);
        Ag = 0.4 * Math.max(0, x); Ps = -2.5 * CMH2O * Math.max(0, x); }      // folds apart, the lungs pulling; the glottis opens and closes over 80 ms
      else {
        const big = (q.sub || 0) && (cyc & 1) ? 1 - q.sub : 1;                                       // growl: every other pulse smaller
        let g = ph < q.oq ? pulse(ph / q.oq, q.sq) : 0;
        if (q.double) { const p2 = (ph - 0.42) / (q.oq * 0.8); if (p2 >= 0 && p2 < 1) g = Math.max(g, q.double * pulse(p2, q.sq)); }   // fry: a second opening
        Ag = q.leak + q.amax * amp * big * g; Ps = q.psub * CMH2O * Math.min(1, t / 0.05, Math.max(0, (o.dur - 0.1 - t) / 0.08));
      }
      if (q.ventricular && !inhaling) { ventPh += 0.5 * f0 / FS; T.A[1] = A1 * (1 - 0.6 * q.ventricular * (0.5 + 0.5 * Math.sin(2 * Math.PI * ventPh))); }
      // turbulence at the glottis: Re of the jet (hydraulic diameter of a slit 1.5 cm long), noise above the critical Re
      // the same law as in the tract (Stevens 1971): amplitude ~ velocity^3 x sqrt(area), above the critical Re
      const U = Math.abs(T.ug || 0), Re = 2 * U / (glL * NU), vg = Ag > 1e-4 ? U / Ag : 0, gl = vg * vg * vg * Math.sqrt(Math.max(Ag, 0)) * 1e-9;
      // noise shaped as turbulence is: broad, below about 4 kHz, little below 300 Hz (one-pole low-pass, one-pole high-pass).
      // (the first filter here boosted the top of the band instead; the inhale came out a 12 kHz hiss: outtake voice 006)
      { const w = rnd(); nza = 0.867 * nza + 0.133 * w; nz1 = 0.867 * nz1 + 0.133 * nza; const h = nz1 - nzp; nzp = nz1; nz2 = 0.989 * nz2 + h; }   // two poles: the lips' radiation lifts the top
      const pn = Re * Re > Rc2 ? kn * gl * nz2 * (inhaling ? -kIn : 1) : 0;   // an inhale: gentler (its scale set so it sits well under the voice)
      const ul = T.stepG(Ag, Ps, pn);
      const d = (ul - uPrev) * FS; uPrev = ul; hist[hp] = d; hp = (hp + 1) % K;
      if (k === OS - 1 && trace) { trace.ag[i] = Ag; trace.ug[i] = T.ug; trace.pn[i] = pn; }
    }
    let acc = 0; for (let k = 0; k < K; k++) acc += fir[k] * hist[(hp - 1 - k + 2 * K) % K]; out[i] = acc * (o.gain ?? 1);
  }
  return { out, trace, sr };
}
module.exports = { phonate, QUALITIES: Q, CMH2O };

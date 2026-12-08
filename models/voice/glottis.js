// Voice v1.0, the voicebox (first version): the flow of air through the vocal folds as they open and close.
// Each cycle the folds part slowly and snap shut (Rosenberg 1971's pulse: a rise of 3t^2 - 2t^3 over the opening, a
// quarter-cosine fall over the closing, then closed). A little cycle-to-cycle wander in period and size (jitter, shimmer)
// keeps it from sounding like a machine. The flow is a source: it does not yet feel the tract pushing back
// (that, and breath, growl and fry, are the next voicebox).
'use strict';
function glottalFlow(o) {
  // o: { fs, dur, f0: Hz or (t) => Hz, amp: peak flow cm^3/s (or (t) => ...), oq: open quotient, sq: opening/closing ratio, jitter, shimmer, seed }
  const fs = o.fs || 44100, n = Math.round(o.dur * fs), out = new Float64Array(n);
  const f0 = typeof o.f0 === 'function' ? o.f0 : () => o.f0, amp = typeof o.amp === 'function' ? o.amp : () => (o.amp ?? 300);
  const oq = o.oq ?? 0.6, sq = o.sq ?? 2.5, jit = o.jitter ?? 0.004, shim = o.shimmer ?? 0.03;
  let s = (o.seed || 1) >>> 0; const rnd = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296) * 2 - 1;
  let ph = 0, per = 1, a = 1;                                    // phase within the cycle (0..1), this cycle's period and size factors
  for (let i = 0; i < n; i++) {
    const t = i / fs; ph += f0(t) / fs / per;
    if (ph >= 1) { ph -= 1; per = 1 + jit * rnd(); a = 1 + shim * rnd(); }
    const to = oq * sq / (1 + sq), tc = oq / (1 + sq);           // opening and closing as fractions of the cycle
    let g = 0;
    if (ph < to) { const x = ph / to; g = 3 * x * x - 2 * x * x * x; }
    else if (ph < to + tc) g = Math.cos(0.5 * Math.PI * (ph - to) / tc);
    out[i] = amp(t) * a * g;
  }
  return out;
}
module.exports = { glottalFlow };

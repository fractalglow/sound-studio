// Affinity Time Sound Studio: sources for soundscapes, v0.1.
// Same rule as the string: built from causes, no recordings, one file for
// Node (renders the ear reads) and the browser (the score desk).

// ---------- Water: one bubble ----------
// A drop that traps air makes a bubble, and the bubble rings (Minnaert 1933):
//   f0 * r ~ 3 m/s, so r = 1 mm sings near 3 kHz; bigger is lower and louder.
// Its ring dies fast and its pitch climbs as it nears the surface:
//   p(t) = eps * r * sin(2 pi f(t) t) * exp(-beta t),  f(t) = f0 (1 + xi beta t), xi = 0.1
// beta: van den Doel's empirical damping, beta = 0.043 f0 + 0.0014 f0^1.5 (1/s).
// (Cross-check: Moss et al. 2010's radiative + thermal terms give the same order,
// about 300/s at 3 kHz.) The splash of the impact itself is a short soft click,
// a simple stand-in for now, logged as such.
function bubbleInto(L, R, sr, t, o = {}) {
  const r = (o.r_mm ?? 1.2) / 1000, f0 = 3.0 / r;
  if (f0 > sr * 0.45) return;
  const beta = 0.043 * f0 + 0.0014 * Math.pow(f0, 1.5), xi = o.xi ?? 0.1;
  // Outtake source 002: the constant was 300 and this comment claimed -20 dBFS; measured,
  // a drop sat near -39 dBFS and rain at 40/s near -64 dBFS rms. Now 3000.
  const A = (o.vel ?? 0.6) * 3000 * (o.eps ?? 0.05) * r;
  const n = Math.min(Math.ceil(7 / beta * sr), Math.round(1.2 * sr));
  const pan = o.pan ?? 0, gl = Math.cos((pan + 1) * Math.PI / 4), gr = Math.sin((pan + 1) * Math.PI / 4);
  const s0 = Math.round(t * sr); let ph = 0;
  for (let i = 0; i < (o.bubble === false ? 0 : n) && s0 + i < L.length; i++) {
    const tt = i / sr, f = f0 * (1 + xi * beta * tt);
    ph += 2 * Math.PI * f / sr;
    const y = A * Math.sin(ph) * Math.exp(-beta * tt);
    L[s0 + i] += y * gl; R[s0 + i] += y * gr;
  }
  if (o.splash !== false) {                           // the impact: ~2 ms soft click
    const m = Math.round(0.002 * sr), rnd = o.rnd ?? Math.random; let lp = 0;
    for (let i = 0; i < m && s0 + i < L.length; i++) {
      lp += 0.35 * ((rnd() * 2 - 1) - lp);
      const y = 0.25 * A * lp * Math.exp(-i / (0.0006 * sr));
      L[s0 + i] += y * gl; R[s0 + i] += y * gr;
    }
  }
}

// ---------- Water: rain, as many drops ----------
// Drops arrive at random (Poisson) at `intensity` per second, which may follow
// a curve; bubble radii spread log-evenly over r_mm [lo, hi]; not every drop
// traps a bubble (`entrain`, a fraction), the rest only splash.
function rainInto(L, R, sr, o, seed = 11) {
  let s = (seed % 2147483646) + 1;
  const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const curve = o.intensity, from = o.from ?? 0, to = o.to ?? L.length / sr;
  const at = t => {
    if (typeof curve === 'number') return curve;
    if (t <= curve[0][0]) return curve[0][1];
    for (let k = 1; k < curve.length; k++) if (t <= curve[k][0]) {
      const [t0, v0] = curve[k - 1], [t1, v1] = curve[k];
      return v0 + (v1 - v0) * (t - t0) / ((t1 - t0) || 1);
    }
    return curve.at(-1)[1];
  };
  const [lo, hi] = o.r_mm ?? [0.3, 3], spread = o.pan_spread ?? 1, center = o.pan ?? 0;
  let t = from, count = 0, bubbles = 0;
  const peak = Math.max(1e-9, ...(typeof curve === 'number' ? [curve] : curve.map(c => c[1])));
  while (t < to) {                                     // thinning: candidates at peak rate, kept with p = rate(t)/peak
    t += -Math.log(1 - rnd() + 1e-12) / peak;
    if (t >= to || rnd() > at(t) / peak) continue;
    const r = lo * Math.pow(hi / lo, rnd()), pan = Math.max(-1, Math.min(1, center + spread * (rnd() * 2 - 1)));
    const entrained = rnd() < (o.entrain ?? 0.6);      // did this drop trap a bubble?
    if (entrained && 3.0 / (r / 1000) <= sr * 0.45) bubbles++;
    bubbleInto(L, R, sr, t, { r_mm: r, vel: (o.vel ?? 0.5) * (0.4 + 0.6 * rnd()), pan, eps: 0.01 + 0.09 * Math.pow(rnd(), 3), rnd, splash: true, bubble: entrained, xi: o.xi });
    count++;
  }
  rainInto.last = { drops: count, bubbles };
  return count;
}

// ---------- Stone (and wood, glass): a struck free bar ----------
// A bar free at both ends (a lithophone stone, a marimba bar before tuning)
// vibrates in modes whose frequencies follow from beam theory:
//   beta_n L = 4.730, 7.853, 10.996, 14.137, 17.279  ->  f_n / f_1 = 1, 2.756, 5.404, 8.933, 13.344
// Where it is struck sets how much each mode gets (its shape there): struck at
// the centre, the antisymmetric modes 2 and 4 get nothing. Each mode loses
// energy at a rate set by the material's loss factor eta: T60_n = 2.2 / (eta f_n),
// so high modes die first. The mallet's contact time (hardness) is a half-sine
// force pulse; a longer contact filters away the high modes.
// eta values are choices to be tested, not measurements: stone 0.004, wood 0.012, glass 0.0015.
const BAR_BL = [4.73004, 7.85320, 10.99561, 14.13717, 17.27876];
const ETA = { stone: 0.004, wood: 0.012, glass: 0.0015 };
function barShape(n, x) {                              // free-free mode shape at x in [0,1]
  const b = BAR_BL[n], s = (Math.cosh(b) - Math.cos(b)) / (Math.sinh(b) - Math.sin(b)), z = b * x;
  return (Math.cosh(z) + Math.cos(z) - s * (Math.sinh(z) + Math.sin(z))) / 2;
}
function stoneInto(L, R, sr, t, o = {}) {
  const f1 = o.f0 ?? 220, eta = o.eta ?? ETA[o.material ?? 'stone'] ?? ETA.stone;
  // Outtake source 001: the default strike point was 0.22, almost on mode 1's node
  // (0.224), where the cords hold a real bar: the fundamental got 0.02 of its share.
  const x = o.at ?? 0.35, tc = (o.contact_ms ?? 0.6) / 1000, v = o.vel ?? 0.6;
  const pan = o.pan ?? 0, gl = Math.cos((pan + 1) * Math.PI / 4), gr = Math.sin((pan + 1) * Math.PI / 4);
  const s0 = Math.round(t * sr), modes = [];
  for (let n = 0; n < BAR_BL.length; n++) {
    const f = f1 * (BAR_BL[n] / BAR_BL[0]) ** 2;
    if (f > sr * 0.45) break;
    const w = 2 * Math.PI * f * tc;                     // half-sine pulse spectrum at f (normalized to 1 at DC)
    const pulse = Math.abs(Math.cos(w / 2) / (1 - (w / Math.PI) ** 2 + 1e-9));
    // 1/sqrt(n+1): a placeholder for how well each mode radiates, not yet physics.
    modes.push({ f, a: v * 0.35 * barShape(n, x) * Math.min(1, pulse) / Math.sqrt(n + 1), d: Math.PI * f * eta });
  }
  const n = Math.round(Math.min(12, 7 / Math.max(1e-3, modes[0].d)) * sr);
  for (let i = 0; i < n && s0 + i < L.length; i++) {
    const tt = i / sr; let y = 0;
    for (const m of modes) y += m.a * Math.sin(2 * Math.PI * m.f * tt) * Math.exp(-m.d * tt);
    L[s0 + i] += y * gl; R[s0 + i] += y * gr;
  }
  return modes.map(m => ({ hz: +m.f.toFixed(2), amp: +m.a.toFixed(4), t60_s: +(6.9078 / m.d).toFixed(2) }));
}

if (typeof module !== 'undefined') module.exports = { bubbleInto, rainInto, stoneInto, barShape, ETA };

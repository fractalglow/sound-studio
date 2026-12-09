// Affinity Time Sound Studio: the nylon-string (classical) guitar, v0.1 (2026-12-09).
// Colin: "What do you think about adding a nylon string guitar, and also the ability for 2 or 3 guitars to play in unison?"
//
// Not the steel string with a darker filter: a different string, built partial by partial (modal synthesis), so that
// each partial has the frequency and the decay the physics gives it.
//
// The string (Woodhouse and Lynch-Aird 2019, "Choosing strings for plucked musical instruments", Acta Acustica 105:516,
// their measured nylon): a plain nylon string of diameter d, density 1070 kg/m3, at stress sigma = 4 rho (L f1)^2 has
// E' = 4.5 + 39 sigma GPa (sigma in GPa; nylon stiffens under load) and E'' = 0.25 GPa, so eta_E = E''/E'.
//   partial n of a stiff string: f_n = n f1 sqrt(1 + B n^2), B = pi^3 E d^4 / (64 T L^2)   (textbook stiff string)
//   its loss factor: eta_n = eta_air + lambda_n eta_E, lambda_n = EI k^4 / (T k^2 + EI k^4), k = n pi / L   (their eq.)
//   air (Stokes): eta_air = (rho_a/rho) (2 sqrt2 M + 1) / M^2, M = (d/4) sqrt(2 pi f / nu_a), times their ad hoc
//     (d + 0.2) with d in mm; rho_a 1.2 kg/m3, nu_a 1.5e-5 m2/s.
//   decay: amplitude exp(-pi f_n eta_n t).
// So the thin E keeps its highs and the thick G loses them within a few tenths of a second: what nylon sounds like.
// The strings: a normal-tension set, plain E4 0.72 mm, B3 0.83, G3 1.04 (gauges as commonly sold, my figures, not
// looked up); the three basses are silver-plated copper wound on a multifilament nylon core, which this paper does not
// cover: their mass from a tension of 70 N (a choice), their bending from a core of 0.55 x the outer diameter at
// E' 5 GPa, eta_E 0.04, and a constant 1.5e-3 for the wrap rubbing the core (all choices).
// Not modelled: the body taking energy back from the string (Woodhouse notes it is small for strings alone; on a
// guitar it shortens notes near the body's resonances), the string's second direction of swing, buzz and squeak.
//
// The pluck: the string is pulled aside "pluck_m" from the bridge (default 0.12 m, near the sound hole's bridge side,
// a choice) by a finger of contact width w, then let go: partial n starts at sin(n pi p) / n^2 (p = pluck_m / L, so a
// fretted note is plucked further along its shorter string), times the finger's sinc(n pi w / 2L); the bridge feels
// T k_n times that. Then the release: the string slips off the finger over tau, not at once, and a release spread over
// tau excites partial n less, by the spectrum of a raised-cosine ramp of that length, |sinc(pi f tau) / (1 - (f tau)^2)|.
// "touch": "nail" (w 2 mm, tau 0.1 ms), "flesh" (10 mm, 0.6 ms), default "both" (4 mm, 0.3 ms): choices. (v0.1 as
// first written had the width alone; a few millimetres on a 65 cm string changed nothing: outtake nylon 001.)
//
// The body (classical; Ziegenhals 2021, DAGA, the Faustino Conde guitar: air resonance A0 98 Hz, T1 200 Hz where top
// and back move together, T2 240 Hz): those three, then modes from 300 Hz to 3 kHz about two per 100 Hz (Richardson
// et al.: "about two peaks per 100 Hz until modal overlap obscures individual resonances") with Q 20 to 60 (Richardson
// and Brooke), placed at random from the guitar's own seed, so every guitar is a slightly different instrument. Their
// weights (strongest below 300 Hz and between 200 and 600 Hz, Perry 2014; falling above), the plain path 0.25 and the
// roll-off above 6 kHz: choices. The body is one filter per guitar: every note of a guitar goes through it together.
const NYLON = {
  scale: 0.65,
  strings: {   // open note: [Hz, outer d mm, wound]
    E4: [329.628, 0.72, false], B3: [246.942, 0.83, false], G3: [195.998, 1.04, false],
    D3: [146.832, 0.74, true], A2: [110.0, 0.89, true], E2: [82.407, 1.09, true] },
  rho: 1070, rhoA: 1.2, nuA: 1.5e-5, woundT: 70, coreFrac: 0.55, coreE: 5e9, coreEtaE: 0.04, wrapEta: 1.5e-3,
  touch: { nail: 0.002, flesh: 0.010, both: 0.004 }, release: { nail: 0.0001, flesh: 0.0006, both: 0.0003 },
};
function nylonPartials(f, o = {}) {           // the partials of one note: [{f, a, sigma}], a = the force at the bridge
  const S = NYLON.strings; let name = o.string && S[o.string] ? o.string : null;
  if (!name) { let best = null; for (const [k, [fo]] of Object.entries(S)) if (f >= fo * 0.999) { const fret = 12 * Math.log2(f / fo); if (!best || fret < best[1]) best = [k, fret]; } name = best ? best[0] : 'E2'; }
  const [fo, dmm, wound] = S[name], L = NYLON.scale * fo / f, d = dmm / 1000;
  let T, m, EI, etaE, extra = 0;
  if (!wound) { m = Math.PI * d * d / 4 * NYLON.rho; T = m * 4 * (NYLON.scale * fo) ** 2;   // f = sqrt(T/m) / 2L
    const sig = 4 * NYLON.rho * (NYLON.scale * fo) ** 2 / 1e9, E = (4.5 + 39 * sig) * 1e9;
    EI = E * Math.PI * d ** 4 / 64; etaE = 0.25e9 / E; }
  else { T = NYLON.woundT; m = T / (4 * (NYLON.scale * fo) ** 2); const dc = NYLON.coreFrac * d; EI = NYLON.coreE * Math.PI * dc ** 4 / 64; etaE = NYLON.coreEtaE; extra = NYLON.wrapEta; }
  const rhoEff = m / (Math.PI * d * d / 4), f1 = Math.sqrt(T / m) / (2 * L);   // f1 = f: the fret is where it should be
  const B = Math.PI ** 2 * EI / (T * L * L);                                    // f_n = n f1 sqrt(1 + B n^2)
  const w = typeof o.touch === 'number' ? o.touch : NYLON.touch[o.touch] ?? NYLON.touch.both, tau = o.release_ms !== undefined ? o.release_ms / 1000 : NYLON.release[o.touch] ?? NYLON.release.both;
  const slip = fq => { const u = fq * tau; if (u < 1e-6) return 1; const sn = Math.sin(Math.PI * u) / (Math.PI * u); return Math.abs(Math.abs(1 - u * u) < 1e-6 ? 0.5 : sn / (1 - u * u)); };
  const p = Math.min(0.5, Math.max(0.02, (o.pluck_m ?? 0.12) / L)), out = [], fmax = Math.min(15000, (o.sr ?? 44100) * 0.45);
  for (let n = 1; ; n++) {
    const fn = n * f * Math.sqrt(1 + B * n * n); if (fn > fmax || n > 400) break;
    const k = n * Math.PI / L, lam = EI * k ** 4 / (T * k * k + EI * k ** 4);
    const M = (d / 4) * Math.sqrt(2 * Math.PI * fn / NYLON.nuA), etaAir = (NYLON.rhoA / rhoEff) * (2 * Math.SQRT2 * M + 1) / (M * M) * (dmm + 0.2);
    const eta = etaAir + lam * etaE + extra, x = n * Math.PI * w / (2 * L), fin = x < 1e-9 ? 1 : Math.sin(x) / x;
    out.push({ n, f: fn, a: Math.sin(n * Math.PI * p) / n * fin * slip(fn), sigma: Math.PI * fn * eta, eta });
  }
  return { string: name, L, T, B, partials: out };
}
function nylonInto(bus, sr, t, o) {          // one note into a guitar's bus (mono, before the body)
  const f = o.f0; if (!f) return null;
  const P = nylonPartials(f, { ...o, sr }), a0 = Math.round(t * sr), vel = o.vel ?? 0.6;
  const hold = (o.len ?? 4), rel = o.release ?? 0.12, n = Math.min(bus.length - a0, Math.round((hold + rel) * sr)), nh = Math.round(hold * sr);
  const c = 0.9 * vel * (o.gain ?? 1) / Math.max(1e-9, P.partials.reduce((s, q) => s + Math.abs(q.a), 0) ** 0.5);
  const cents = +o.cents_off || 0, kf = 2 ** (cents / 1200);
  for (const q of P.partials) {
    const w = 2 * Math.PI * q.f * kf / sr, r = Math.exp(-q.sigma / sr), A = c * q.a; if (Math.abs(A) < 1e-7) continue;
    let y1 = A, y2 = A * Math.cos(w) / r, cw = 2 * r * Math.cos(w), r2 = r * r, env = 1;
    for (let k = 0; k < n; k++) {
      const y = k === 0 ? A : cw * y1 - r2 * y2;   // a damped cosine, started at its peak: the string let go from rest
      if (k > 0) { y2 = y1; y1 = y; }
      if (k > nh) env *= Math.exp(-6.91 / (rel * sr));   // fingers back on the string: gone in "release" s
      bus[a0 + k] += y * env;
    }
  }
  return P;
}
function nylonBody(seed = 1) {               // one guitar's body: [f, Q, weight]
  let s = (seed * 69069 + 1) % 2147483647 || 1; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const M = [[98, 25, 1.0], [200, 30, 1.0], [240, 30, 0.8]];
  for (let fm = 300 + 50 * r(); fm < 3000; fm += 25 + 50 * r()) {
    const wgt = (fm < 600 ? 0.45 : 0.45 * Math.sqrt(600 / fm)) * (0.4 + 0.9 * r());
    M.push([fm * (1 + 0.02 * (r() - 0.5)), 20 + 40 * r(), wgt]);
  }
  return M;
}
function nylonBodyApply(bus, sr, seed) {      // bridge force in, air out: the plain path, the modes, the roll-off
  const n = bus.length, out = new Float32Array(n);
  for (let k = 0; k < n; k++) out[k] = 0.25 * bus[k];
  for (const [fm, Q, gm] of nylonBody(seed)) {
    const w = 2 * Math.PI * fm / sr, al = Math.sin(w) / (2 * Q), c = Math.cos(w); let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
    const b0 = al / (1 + al), a1 = 2 * c / (1 + al), a2 = (1 - al) / (1 + al);
    for (let k = 0; k < n; k++) { const x = bus[k], y = b0 * (x - x2) + a1 * y1 - a2 * y2; x2 = x1; x1 = x; y2 = y1; y1 = y; out[k] += gm * y; }
  }
  const lp = Math.exp(-2 * Math.PI * 6000 / sr); let z = 0;
  for (let k = 0; k < n; k++) { z = (1 - lp) * out[k] + lp * z; out[k] = z; }
  return out;
}
// The steel-string guitar's body (2026-12-09), for any steel string given a "guitar" name in a score: the modes Russell
// measured on a 1960s Gibson Hummingbird dreadnought (59, 103, 188, 202, 223, 231, 262, 315, 385, 481, 749 Hz; their
// weights, strongest where top and back move air through the sound hole, and Q 25: choices, as for slide2's body), then,
// as for the nylon guitar, modes placed from the guitar's own seed from 800 Hz to 3 kHz about two per 100 Hz, Q 20 to 60,
// falling above 600 Hz; a plain path 0.3 and a roll-off above 5 kHz (choices). A steel top is heavier-braced than a
// classical one, but these weights are not measured; what they do is (bench/guitars/toolkit_read.py).
function steelBody(seed = 1) {
  let s = (seed * 69069 + 5) % 2147483647 || 1; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const M = [[59, 25, 0.15], [103, 25, 1], [188, 25, 1], [202, 25, 1], [223, 25, 0.3], [231, 25, 0.3], [262, 25, 1], [315, 25, 0.3], [385, 25, 0.2], [481, 25, 0.25], [749, 25, 0.2]];
  for (let fm = 800 + 50 * r(); fm < 3000; fm += 25 + 50 * r()) M.push([fm * (1 + 0.02 * (r() - 0.5)), 20 + 40 * r(), 0.2 * Math.sqrt(600 / fm) * (0.4 + 0.9 * r())]);
  return M;
}
function guitarBodyApply(bus, sr, modes, direct, lpHz) {
  const n = bus.length, out = new Float32Array(n);
  for (let k = 0; k < n; k++) out[k] = direct * bus[k];
  for (const [fm, Q, gm] of modes) {
    const w = 2 * Math.PI * fm / sr, al = Math.sin(w) / (2 * Q), c = Math.cos(w); let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
    const b0 = al / (1 + al), a1 = 2 * c / (1 + al), a2 = (1 - al) / (1 + al);
    for (let k = 0; k < n; k++) { const x = bus[k], y = b0 * (x - x2) + a1 * y1 - a2 * y2; x2 = x1; x1 = x; y2 = y1; y1 = y; out[k] += gm * y; }
  }
  const lp = Math.exp(-2 * Math.PI * lpHz / sr); let z = 0;
  for (let k = 0; k < n; k++) { z = (1 - lp) * out[k] + lp * z; out[k] = z; }
  return out;
}
if (typeof module !== 'undefined') module.exports = { NYLON, nylonPartials, nylonInto, nylonBody, nylonBodyApply, steelBody, guitarBodyApply };

// Hand and foot percussion, v0.1: a washboard played with thimbles, and a boot on a wooden floor. Added 2026-12-07
// for the blues, when Colin asked for something that gets down and dirty.
//
// The washboard: a sheet of corrugated metal in a wooden frame. A thimble drawn across it strikes each ridge in turn:
//   a scrape is a train of small impacts, one per ridge, at the rate ridges pass under the thimble (rate, ridges a
//   second), each a click of the thimble and a ring of the sheet; between them the steel rasps (friction noise).
//   A tap is one harder impact, which sets more of the sheet ringing.
//   The sheet's modes are a fixed set per board (seeded): metal-plate modes are many and inharmonic, from a few hundred
//   Hz to several kHz, each dying in tens of milliseconds because the frame and the player's lap damp it.
// The stomp: a heel on a wooden floor. The boot's click (a short noise burst), then the floor: a heavy, low thump as
//   the planks give and spring back (falling in pitch as they settle), and two or three plank modes above it.
// Numbers here (mode ranges, decay times) are choices, set to be plausible, not measurements of a washboard or a
// floor; what is calibrated is how they behave: impacts at the asked rate, levels against the piano.
// Events: {"t": 0, "src": "washboard", "act": "scrape", "len": 0.25, "rate": 60, "vel": 0.5} (or "act": "tap");
//         {"t": 0, "src": "stomp", "vel": 0.7}.
function _pRng(seed) { let s = (seed >>> 0) || 1; return () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return (s >>> 0) / 4294967296 * 2 - 1; }; }
const _BOARD = (() => { const r = _pRng(1907), m = [];                  // one board: 14 modes of the sheet
  for (let k = 0; k < 14; k++) m.push({ f: 420 * Math.pow(9000 / 420, (k + 0.5 * (r() + 1)) / 14), d: 0.012 + 0.03 * (r() + 1) / 2, a: 0.5 + 0.5 * (r() + 1) / 2 });
  return m; })();
function _ring(L, R, sr, a, amp, modes, gl, gr, rnd, dScale) {         // a struck sheet: damped modes, random phase
  for (const m of modes) {
    const n = Math.min(L.length - a, Math.round(m.d * dScale * 1.1 * sr)), w = 2 * Math.PI * m.f / sr, dec = Math.exp(-6.9 / (m.d * dScale * sr)), ph = Math.PI * rnd();
    let e = amp * m.a * (0.6 + 0.4 * rnd());
    for (let i = 0; i < n; i++) { const y = e * Math.sin(w * i + ph); L[a + i] += y * gl; R[a + i] += y * gr; e *= dec; }
  }
}
function washboard1Into(L, R, sr, t, o) {
  const vel = Math.max(0.02, Math.min(1, o.vel ?? 0.5)) * (o.gain ?? 1), rnd = _pRng((o.seed ?? 5) * 7349 + Math.round(t * 1000));
  const pan = Math.max(-1, Math.min(1, +o.pan || 0)), gl = Math.cos((pan + 1) * Math.PI / 4), gr = Math.sin((pan + 1) * Math.PI / 4);
  const s0 = Math.round(t * sr); if (s0 >= L.length) return 0;
  const click = (a, amp) => { const n = Math.min(L.length - a, Math.round(0.004 * sr)); let lp = 0;   // the thimble: a bright tick
    let l2 = 0; for (let i = 0; i < n; i++) { const x = rnd(); lp += 0.25 * (x - lp); l2 += 0.45 * ((x - lp) - l2); const y = l2 * 1.8 * amp * Math.exp(-i / (0.0008 * sr)); L[a + i] += y * gl; R[a + i] += y * gr; } };   // band-limited: steel rings in the low kHz (v0.1 first: centroid 11 kHz, outtake perc 001)
  if ((o.act ?? 'scrape') === 'tap') { click(s0, 0.9 * vel); _ring(L, R, sr, s0, 0.16 * vel, _BOARD, gl, gr, rnd, 1.6); return 1; }
  const len = Math.max(0.03, +o.len || 0.2), rate = Math.max(5, +o.rate || 60), N = Math.round(len * rate);
  let u = 0;
  for (let k = 0; k < N; k++) {                                         // one impact per ridge, a little uneven
    const a = s0 + Math.round(u * sr); if (a >= L.length) break;
    const env = Math.sin(Math.PI * Math.min(1, (k + 0.5) / N)) ** 0.5;  // the stroke swells and fades
    click(a, 0.45 * vel * env); _ring(L, R, sr, a, 0.045 * vel * env, _BOARD.filter((_, j) => (j + k) % 3 === 0), gl, gr, rnd, 1);
    u += (1 / rate) * (1 + 0.12 * rnd());
  }
  const n = Math.min(L.length - s0, Math.round(len * sr)); let hp = 0, hx = 0;   // the rasp between the ridges
  let r2 = 0; for (let i = 0; i < n; i++) { const x = rnd(); hp = 0.85 * (hp + x - hx); hx = x; r2 += 0.3 * (hp - r2); const y = r2 * 0.09 * vel * Math.sin(Math.PI * i / n); L[s0 + i] += y * gl; R[s0 + i] += y * gr; }
  return N;
}
function stomp1Into(L, R, sr, t, o) {
  const vel = Math.max(0.02, Math.min(1, o.vel ?? 0.6)) * (o.gain ?? 1), rnd = _pRng((o.seed ?? 9) * 5501 + Math.round(t * 1000));
  const pan = Math.max(-1, Math.min(1, +o.pan || 0)), gl = Math.cos((pan + 1) * Math.PI / 4), gr = Math.sin((pan + 1) * Math.PI / 4);
  const a = Math.round(t * sr), n = Math.min(L.length - a, Math.round(0.6 * sr)); if (n <= 0) return 0;
  let ph = 0, lp = 0;
  const planks = [[190, 0.09, 0.35], [262, 0.07, 0.25], [341, 0.05, 0.18]].map(([f, d, g]) => [f * (1 + 0.04 * rnd()), d, g]);
  for (let i = 0; i < n; i++) {
    const tt = i / sr;
    const f = 62 + 48 * Math.exp(-tt / 0.03);                           // the thump: the floor gives, then settles lower
    ph += f / sr; let y = 0.9 * Math.sin(2 * Math.PI * ph) * Math.exp(-tt / 0.07) * (1 - Math.exp(-tt / 0.002));
    for (const [pf, pd, pg] of planks) y += pg * Math.sin(2 * Math.PI * pf * tt) * Math.exp(-tt / pd) * (1 - Math.exp(-tt / 0.001));
    const x = rnd(); lp += 0.35 * (x - lp); y += (x - lp) * 0.5 * Math.exp(-tt / 0.004);   // the boot's click
    y *= 0.55 * vel; L[a + i] += y * gl; R[a + i] += y * gr;
  }
  return 1;
}
// ---------------------------------------------------------------------------------------------------------------------
// The washboard, v0.2 (2026-12-08; asked with "version": "0.2"; v0.1 above is kept, sample for sample, for earlier passes).
// v0.1's board was fourteen chosen tones; v0.2 is a sheet of steel worked out from its size and shape:
//   the sheet   galvanized steel (E 200 GPa, density 7850 kg/m^3, Poisson 0.3), 0.4 mm thick (a choice: thin sheet of the
//               kind), its rub surface 27.3 x 27.9 cm (Columbus Washboard's family size, 10 3/4 x 11 in), held at its edges by
//               the frame (taken as simply supported). It is crimped into ribs 12 mm apart and 4 mm deep (choices), which
//               makes it a plate far stiffer along the ribs than across them. Treated as an orthotropic plate with the usual
//               equivalent stiffnesses for a sinusoidal corrugation: across the ribs it bends as the flat sheet does (D x p/s),
//               along them as ribs (E h d^2/8 x s/p), s the sheet's length per rib (Xia, Friswell and Saavedra Flores 2012).
//               Its modes, f_mn = (pi^2 / sqrt(mu)) sqrt(Dx (m/a)^4 + 2H (m/a)^2 (n/b)^2 + Dy (n/b)^4), are summed to 16 kHz.
//   damping     a loss factor of 0.04 (a choice: the sheet rests against the player's chest or lap, and the wood takes
//               energy at its edges), so a mode at f rings 2.2/(0.04 f) s to -60 dB: 55 ms at 1 kHz.
//   radiation   each mode radiates by its radiation efficiency sigma (radiated power = sigma rho c S <v^2>), from its
//               wavenumber k_mn = pi sqrt((m/a)^2 + (n/b)^2) against the air's k = 2 pi f / c: a mode whose bending waves run
//               faster than sound (k >= k_mn) radiates fully, sigma = 1/sqrt(1 - (k_mn/k)^2) (capped at 3); a slower one only
//               from its edges, sigma ~ 2 P k / (pi S k_mn^2) (Maidanik's edge-mode estimate, per mode; P the perimeter, S
//               the area). The ribbed sheet is stiff along its ribs, so its waves there pass the speed of sound from about
//               2.6 kHz (across the ribs only near 35 kHz): the board's brightness comes from that. Pressure: sqrt(sigma) x
//               the mode's velocity. (v0.2's first try radiated as the low-frequency limit, swept volume only, and its taps
//               came out a 160 Hz thud: outtake perc 002.)
//   the thimble a steel thimble on a finger (5 g, a choice) striking a rib's crest (radii 8 and 3 mm). The contact is Hertzian:
//               the force is a half-sine whose length depends on the speed, about 50 microseconds here, so its spectrum runs
//               flat well past 10 kHz and the board's modes, not the thimble, colour the click. Each impact pushes the sheet
//               at the rib it lands on, so the mix of modes changes from rib to rib along a stroke, as the shapes
//               sin(m pi x / a) say.
//   a scrape    the thimble drawn across the ribs at rate ribs a second (speed = rate x 12 mm), dropping off each crest onto
//               the next: each impact at a speed of the stroke speed times the ribs' slope times 0.5 (a choice), and between
//               impacts the steel rubbing steel, a friction force that wavers (noise, 0.08 of the impact force's mean, band
//               to 6 kHz: choices). A tap is one impact from above at 0.32 m/s x vel (set so a tap stands 6 dB over a scrape,
//               as in v0.1, keeping the blues' balance: a choice, measured).
// Calibrated against: the mode formula itself (the board's lowest modes are listed by bench/perc/washboard.js), the
// Hertz contact time, the rib rate, and the level against the piano C3 (set to v0.1's, so a pass's balance holds).
// Not measured against a real washboard: no recording or measurement of one was found.
const _WB = (() => {
  const E = 200e9, rho = 7850, nu = 0.3, h = 0.4e-3, p = 0.012, d = 0.004, ax = 0.279, by = 0.273;    // x across the ribs (the stroke), y along them
  const s = p * (1 + Math.PI * Math.PI * d * d / (4 * p * p)) ** 0.5;      // arc length per rib (sinusoidal, approximate)
  const D = E * h ** 3 / (12 * (1 - nu * nu)), Dx = D * p / s, Dy = E * h * d * d / 8 * s / p, H = D * s / p, mu = rho * h * s / p;
  const modes = [];
  for (let m = 1; m <= 80; m++) for (let n = 1; n <= 12; n++) {
    const w = Math.PI * Math.PI / Math.sqrt(mu) * Math.sqrt(Dx * (m / ax) ** 4 + 2 * H * (m / ax) ** 2 * (n / by) ** 2 + Dy * (n / by) ** 4), f = w / (2 * Math.PI);
    if (f > 16000) continue;
    const km = Math.PI * Math.hypot(m / ax, n / by), k = 2 * Math.PI * f / 343, Pm = 2 * (ax + by), Sm = ax * by;
    const sig = k >= km * 1.02 ? Math.min(3, 1 / Math.sqrt(1 - (km / k) ** 2)) : Math.min(3, 2 * Pm * k / (Math.PI * Sm * km * km));
    modes.push({ m, n, f, rad: Math.sqrt(sig), sigma: sig, M: mu * ax * by / 4 });
  }
  modes.sort((A, B) => A.f - B.f);
  return { modes, ax, by, p, d, h, mu, Dx, Dy, H, eta: 0.04, mThimble: 0.005, R: 1 / (1 / 0.008 + 1 / 0.003), Estar: 1 / (2 * (1 - nu * nu) / E) };
})();
// The thimble: a brass cup (radius 8 mm, wall 0.3 mm, 4 g: choices) rings in its own shell modes, the ring frequency times
// h/(R sqrt 12) x n(n^2-1)/sqrt(n^2+1) for n = 2, 3, 4, 5 (the inextensional bending of a thin cylinder): about 2.1, 5.8,
// 11 and 18 kHz. A finger fills it, so it is well damped (loss factor 0.1, a choice); being small it radiates weakly,
// sigma ~ (ka)^2 (k the air's wavenumber, a its radius), from its 10 cm^2 against the sheet's 760. (First tried with loss
// 0.03 and no allowance for its size: it rang 27 dB over the whole board, outtake perc 006.)
const _THIMBLE = (() => { const E = 1.0e11, rho = 8500, nu = 0.34, Rr = 0.008, h = 0.0003, fr = Math.sqrt(E / (rho * (1 - nu * nu))) / (2 * Math.PI * Rr), out = [];
  const Sth = 2 * Math.PI * Rr * 0.02, Ssheet = 0.279 * 0.273;          // radiating areas: pressure goes as sqrt(sigma S) x velocity
  for (let n = 2; n <= 5; n++) { const f = fr * h / (Rr * Math.sqrt(12)) * n * (n * n - 1) / Math.sqrt(n * n + 1), ka = 2 * Math.PI * f / 343 * Rr; out.push({ n, f, eta: 0.1, M: 0.004 / 2, rad: Math.min(1, ka) * Math.sqrt(Sth / Ssheet) }); }
  return out; })();
function _hertzTau(v) { const k = 4 / 3 * _WB.Estar * Math.sqrt(_WB.R); return 3.21 * Math.pow(_WB.mThimble / k, 0.4) * Math.pow(Math.max(1e-3, v), -0.2); }
function washboard2Into(L, R, sr, t, o) {
  const vel = Math.max(0.02, Math.min(1, o.vel ?? 0.5)), gain = o.gain ?? 1, rnd = _pRng((o.seed ?? 5) * 7349 + Math.round(t * 1000));
  const pan = Math.max(-1, Math.min(1, +o.pan || 0)), gl = Math.cos((pan + 1) * Math.PI / 4), gr = Math.sin((pan + 1) * Math.PI / 4);
  const s0 = Math.round(t * sr); if (s0 >= L.length) return 0;
  const tap = (o.act ?? 'scrape') === 'tap', len = tap ? 0 : Math.max(0.03, +o.len || 0.2), rate = Math.max(5, +o.rate || 60);
  // the force on the sheet, and where it lands: impacts (half-sines, Hertz) and, through a scrape, friction
  const eta = o.eta ?? _WB.eta, tail = Math.min(2.0, 2.2 / (eta * 150) + 0.05), n = Math.min(L.length - s0, Math.round((len + tail) * sr)); if (n <= 0) return 0;
  const F = new Float64Array(n), X = new Float64Array(n);                 // force, and the stroke's position across the ribs (0..1)
  const y0 = 0.3 + 0.4 * (rnd() + 1) / 2;                                 // where along the ribs the thimble runs (fraction of b)
  let x = 0.25 + 0.15 * rnd(), impacts = 0;
  const impact = (i, v) => { const tau = _hertzTau(v), m = Math.max(2, Math.round(tau * sr * 4)), J = _WB.mThimble * v * 1.5;   // momentum given to the sheet
    // a half-sine of length tau, its area J; sampled finer than the audio rate and folded in, so short pulses keep their area
    for (let k = 0; k < m; k++) { const tt = (k + 0.5) / m * tau, j = i + Math.floor(tt * sr); if (j < n) F[j] += J * Math.PI / (2 * tau) * Math.sin(Math.PI * tt / tau) * (tau / m) * sr; } impacts++; };
  if (tap) { impact(0, 0.32 * vel); X.fill(x); }
  else {
    const speed = rate * _WB.p, slope = Math.PI * _WB.d / _WB.p, N = Math.round(len * rate); let u = 0;
    for (let k = 0; k < N; k++) {
      const i = Math.round(u * sr); if (i >= n) break;
      const env = Math.sin(Math.PI * Math.min(1, (k + 0.5) / N)) ** 0.5;      // the stroke swells and fades
      impact(i, speed * slope * 0.5 * vel * 2 * env * (1 + 0.15 * rnd()));
      u += (1 / rate) * (1 + 0.12 * rnd());
    }
    const nl = Math.round(len * sr), fmean = _WB.mThimble * speed * slope * vel * rate; let lp = 0, l2 = 0, prev = 0;   // the rubbing
    const al = 1 - Math.exp(-2 * Math.PI * 6000 / sr);
    for (let i = 0; i < nl; i++) { const z = rnd(); lp += al * (z - lp); l2 += al * (lp - l2); F[i] += 0.08 * fmean * (l2 - prev) * 6 * Math.sin(Math.PI * i / nl); prev = l2; }
    for (let i = 0; i < n; i++) X[i] = Math.min(0.95, x + (Math.min(i, nl) / sr) * speed / _WB.ax);
  }
  // the sheet: one resonator per mode, driven at the point the thimble is on; radiated: sqrt(sigma) x the mode's velocity
  const out = new Float64Array(n);
  for (const md of _WB.modes) {
    const w = 2 * Math.PI * md.f; if (w / sr > 2.9) continue;
    const r = Math.exp(-0.5 * eta * w / sr), c1 = 2 * r * Math.cos(w / sr), c2 = -r * r, sy = Math.sin(md.n * Math.PI * y0);
    const nn = Math.min(n, Math.round((len + 8 / (eta * w)) * sr));        // stop once the mode has died away
    let y1 = 0, y2 = 0;
    const g = Math.sin(w / sr) / (md.M * w * sr);                          // so a force impulse J leaves the mode swinging J/(M w) (without the sin, low modes rang 1/sin(w/sr) too loud: outtake perc 003)
    for (let i = 0; i < nn; i++) {
      const fx = F[i] ? F[i] * Math.sin(md.m * Math.PI * X[i]) * sy : 0;
      const y = c1 * y1 + c2 * y2 + g * fx; const v = (y - y1) * sr; out[i] += md.rad * v; y2 = y1; y1 = y;
    }
  }
  if (o.thimble !== false) for (const th of _THIMBLE) {                   // the thimble rings too, struck by the same blow
    const w = 2 * Math.PI * th.f; if (w / sr > 2.9) continue;
    const r = Math.exp(-0.5 * th.eta * w / sr), c1 = 2 * r * Math.cos(w / sr), c2 = -r * r, g = Math.sin(w / sr) / (th.M * w * sr), nn = Math.min(n, Math.round((len + 8 / (th.eta * w)) * sr));
    let y1 = 0, y2 = 0;
    for (let i = 0; i < nn; i++) { const y = c1 * y1 + c2 * y2 + g * F[i]; out[i] += th.rad * (y - y1) * sr; y2 = y1; y1 = y; }
  }
  const G = 2.75 * gain;                                                // the level against the piano (bench/perc/washboard.js)
  for (let i = 0; i < n; i++) { const yy = out[i] * G; L[s0 + i] += yy * gl; R[s0 + i] += yy * gr; }
  return impacts;
}
// ---------------------------------------------------------------------------------------------------------------------
// The stomp, v0.2 (2026-12-08; "version": "0.2"; v0.1 kept): a boot heel on a wooden stage floor, worked out the same way.
//   the floor   pine boards 22 mm thick laid across joists (38 x 184 mm, 40 cm apart) spanning 3 m, a floor 3 x 4 m
//               (choices: a small wooden stage). As one orthotropic plate with the joists' stiffness spread over their
//               spacing: along the joists D = E I / spacing (E 10 GPa), across them the boards' own D (E 0.5 GPa across
//               the grain); mass 20 kg/m^2 with the joists. Its modes come from the same formula as the washboard's; the
//               lowest is near 28 Hz, the whole floor bouncing (footsteps on light wooden floors put most of their force
//               at 20-50 Hz: Amiryarahmadi, Kropp and Larsson 2016). Loss factor 0.05 (a choice: wood and its joints).
//   the heel    a two-mass foot (a choice, in the manner of foot simulators): the boot's heel (0.12 kg) meets the boards
//               first, stiffly (contact 0.3 ms): the crack; the leg's weight (4 kg) follows through the heel's padding
//               (contact about 8 ms): the thump. Heel speed 1.4 m/s x vel (a stamp; walking heels land near 0.25 m/s).
//   the bay     and the boards between the two joists under the heel, as a plate of their own (below).
//   radiation   as the washboard's: each mode by its radiation efficiency. Where the player stands is a choice (0.4, 0.45
//               of the floor's length and width); the floor is heard from the room, so its modes are summed as they come.
// Calibrated: the floor's lowest modes (bench/perc/stomp.js), the two contact times, and the level against the piano C3,
// set to v0.1's so the blues keeps its balance. Not measured against a recorded stamp on a real stage.
const _FL = (() => {
  const a = 3.0, b = 4.0, h = 0.022, El = 10e9, Et = 0.5e9, rho = 500, jI = 0.038 * 0.184 ** 3 / 12, sp = 0.4;
  const Dx = El * jI / sp + El * h ** 3 / 12, Dy = Et * h ** 3 / 12, H = Math.sqrt(Dx * Dy) * 0.3, mu = rho * h + 0.038 * 0.184 * rho / sp;   // H: a choice (wood's low shear)
  const modes = [];
  for (let m = 1; m <= 40; m++) for (let n = 1; n <= 160; n++) {
    const f = Math.PI / 2 * Math.sqrt(Dx * (m / a) ** 4 + 2 * H * (m / a) ** 2 * (n / b) ** 2 + Dy * (n / b) ** 4) / Math.sqrt(mu);
    if (f > 2500) continue;
    const km = Math.PI * Math.hypot(m / a, n / b), k = 2 * Math.PI * f / 343, Pm = 2 * (a + b), Sm = a * b;
    const sig = k >= km * 1.02 ? Math.min(3, 1 / Math.sqrt(1 - (km / k) ** 2)) : Math.min(3, 2 * Pm * k / (Math.PI * Sm * km * km));
    modes.push({ m, n, f, rad: Math.sqrt(sig), sigma: sig, M: mu * a * b / 4 });
  }
  modes.sort((A, B) => A.f - B.f);
  // the bay under the heel: spread over the joists, the floor above cannot flex between them, and alone it put a stamp's
  // energy at 28 Hz, 40 dB over everything from 250 Hz up, with no crack (outtake perc 004). The boards between two joists
  // are a plate of their own: 0.40 m across (the joist spacing, along the boards' grain, E 10 GPa) by 1.2 m (a choice: the
  // run of board between nailings), 11 kg/m^2; its modes, from about 300 Hz, summed to 8 kHz, struck at the same point.
  const ba = 0.40, bb = 1.2, bDx = El * h ** 3 / 12, bDy = Et * h ** 3 / 12, bH = Math.sqrt(bDx * bDy) * 0.3, bmu = rho * h, bay = [];
  for (let m = 1; m <= 60; m++) for (let n = 1; n <= 200; n++) {
    const f = Math.PI / 2 * Math.sqrt(bDx * (m / ba) ** 4 + 2 * bH * (m / ba) ** 2 * (n / bb) ** 2 + bDy * (n / bb) ** 4) / Math.sqrt(bmu);
    if (f > 8000) continue;
    const km = Math.PI * Math.hypot(m / ba, n / bb), k = 2 * Math.PI * f / 343, Pm = 2 * (ba + bb), Sm = ba * bb;
    const sig = k >= km * 1.02 ? Math.min(3, 1 / Math.sqrt(1 - (km / k) ** 2)) : Math.min(3, 2 * Pm * k / (Math.PI * Sm * km * km));
    bay.push({ m, n, f, rad: Math.sqrt(sig), sigma: sig, M: bmu * ba * bb / 4 });
  }
  bay.sort((A, B) => A.f - B.f);
  return { a, b, Dx, Dy, H, mu, modes, eta: 0.05, x: 0.4, y: 0.45, bay, bx: 0.45, by: 0.4 };
})();
function stomp2Into(L, R, sr, t, o) {
  const vel = Math.max(0.02, Math.min(1, o.vel ?? 0.6)), gain = o.gain ?? 1, rnd = _pRng((o.seed ?? 9) * 5501 + Math.round(t * 1000));
  const pan = Math.max(-1, Math.min(1, +o.pan || 0)), gl = Math.cos((pan + 1) * Math.PI / 4), gr = Math.sin((pan + 1) * Math.PI / 4);
  const s0 = Math.round(t * sr), n = Math.min(L.length - s0, Math.round(0.9 * sr)); if (n <= 0) return 0;
  const v = 1.4 * vel * (1 + 0.08 * rnd()), F = new Float64Array(n);
  const pulse = (mass, tau, at) => { const J = mass * v, k0 = Math.round(at * sr), m = Math.max(2, Math.round(tau * sr * 4));
    for (let k = 0; k < m; k++) { const tt = (k + 0.5) / m * tau, j = k0 + Math.floor(tt * sr); if (j < n) F[j] += J * Math.PI / (2 * tau) * Math.sin(Math.PI * tt / tau) * (tau / m) * sr; } };
  pulse(0.12, 0.0003, 0); pulse(4.0, 0.008, 0.0004);                      // the heel's crack, then the leg's weight
  const out = new Float64Array(n), jx = 0.02 * rnd(), jy = 0.02 * rnd();
  for (const [modes, x0, y0] of [[_FL.modes, _FL.x + jx, _FL.y + jy], [_FL.bay, _FL.bx + 3 * jx, _FL.by + jy]]) for (const md of modes) {
    const w = 2 * Math.PI * md.f; if (w / sr > 2.9) continue;
    const r = Math.exp(-0.5 * _FL.eta * w / sr), c1 = 2 * r * Math.cos(w / sr), c2 = -r * r;
    const phi = Math.sin(md.m * Math.PI * x0) * Math.sin(md.n * Math.PI * y0), g = Math.sin(w / sr) / (md.M * w * sr) * phi;
    const nn = Math.min(n, Math.round(8 / (_FL.eta * w) * sr) + Math.round(0.01 * sr));   // stop once the mode has died (60 dB x 2)
    let y1 = 0, y2 = 0;
    for (let i = 0; i < nn; i++) { const y = c1 * y1 + c2 * y2 + g * F[i]; out[i] += md.rad * (y - y1) * sr; y2 = y1; y1 = y; }
  }
  const G = 3.8 * gain;                                                    // the level against the piano (bench/perc/stomp.js)
  for (let i = 0; i < n; i++) { const yy = out[i] * G; L[s0 + i] += yy * gl; R[s0 + i] += yy * gr; }
  return 1;
}
function washboardInto(L, R, sr, t, o) { return o.version === '0.2' ? washboard2Into(L, R, sr, t, o) : washboard1Into(L, R, sr, t, o); }
function stompInto(L, R, sr, t, o) { return o.version === '0.2' ? stomp2Into(L, R, sr, t, o) : stomp1Into(L, R, sr, t, o); }
if (typeof module !== 'undefined') module.exports = { washboardInto, washboard1Into, washboard2Into, stompInto, stomp1Into, stomp2Into, WASHBOARD: _WB, FLOOR: _FL, THIMBLE: _THIMBLE, hertzTau: _hertzTau };

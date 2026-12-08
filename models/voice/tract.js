// Voice v1.0, the tract: the vocal tract as a tube of short sections of air, simulated in time.
// Each section has a pressure (at its middle) and each boundary between sections a volume flow; air's mass drives the flows,
// its springiness the pressures (the wave equation for a tube of varying area, on a staggered grid, stepped by leapfrog).
// The walls are soft tissue: each section's wall is a mass on a spring with damping (Ishizaka, French & Flanagan 1975),
// pushed by the section's pressure, taking flow as it moves. Air loses energy to the walls by friction (Poiseuille resistance).
// The lips radiate into open air: a piston's radiation load, a resistance in parallel with an inertance (Flanagan 1972).
// The glottis end takes a volume flow, the voicebox's output. What is heard is the lips' flow, differentiated (the far-field
// pressure of a small source).
// The nose (step 2): a second tube, 11.6 cm, from the velopharyngeal port to the nostrils, its volume 25.5 cm^3 (the mean
// of four speakers, Dang, Honda and Suzuki, JASA 1994); its profile along the way is a choice (their areas are printed only
// as graphs): widest in the middle, where the two passages and the turbinates are, narrowing to the nostrils. The velum
// opens a port between the throat and the nose (velum: its area, cm^2; 0 closes it). The nasal walls are mucosa over a large
// folded surface: their wall area is taken as a multiple of a round tube's (a choice). The sinuses hang off the nose as
// Helmholtz resonators, a cavity behind a narrow neck, with one speaker's measured volumes, necks and places (their Sub.4:
// sphenoidal 8.36 and 5.74 cm^3 at 4.2 cm, maxillary 11.0 and 9.92 cm^3 at 6.0 and 6.3 cm). The frontal sinuses' openings
// were not measured; they are left out. What is heard is the flow from the lips and the nostrils together, differentiated.
// Turbulence in the tract (step 4): where air jets through a narrowing fast enough (Reynolds number above 1800), it makes a
// noise pressure growing as v^3 sqrt(A) (Stevens 1971), shaped by the jet's Strouhal frequency and injected just downstream
// of the narrowing. Where the jet leaves the narrowing and travels at least half a centimetre before striking the teeth (s, sh,
// the release of t), the teeth are an obstacle that makes it noisier (Shadle 1985); where the incisors are themselves a
// narrowing, the noise is put in at their gap, otherwise at the jet's exit. A narrowing at the teeth or lips (th, f) has no
// obstacle ahead. The jet's speed is held to what the pressure behind it can drive by the loss of a jet widening into a wider
// tube (Borda-Carnot). The noise's strength and breadth (Strouhal number) are set from f and th (their published mean level
// and spectral mean, Jongman, Wayland and Wong 2000); s's and sh's constriction areas from their levels; the rest are readings.
// Shapes: measured area functions (story2008.json, MRI of one adult speaker, 44 sections), resampled to this tube's sections,
// and scaled in length for other voices. The simulation runs at four times 44.1 kHz and is filtered down.
'use strict';
const C = 35000, RHO = 0.00114, MU = 1.86e-4;                 // cm/s, g/cm^3, g/(cm s): warm humid air
const WALL = { m: 1.5, r: 1600, k: 3.0e5 };                    // per cm^2 of wall: g, dyn s/cm, dyn/cm (soft tissue)
const OS = 4, FS = 44100 * OS, DT = 1 / FS;
// Losses that grow with frequency (v1.3): the air rubbing and exchanging heat in a thin layer along the walls, whose thickness
// shrinks as the square root of frequency, so both losses grow as sqrt(f) (Flanagan 1972; viscous per unit length
// (S/A^2) sqrt(rho mu omega / 2), thermal (gamma - 1) S / (rho c^2) sqrt(kappa omega / 2), S the perimeter). sqrt(j omega) is
// made from twelve first-order high-passes, their weights fitted so the real part follows sqrt(f) within 0.2% from 80 Hz to
// 16 kHz. (Without them the tube's only friction was steady, so its upper formants rang 4-30 Hz wide where measured ones are
// 50-90 Hz, and sibilants fell into valleys a real tract does not have: outtake voice 018.)
const BANK_A = [188.5, 376.2, 750.7, 1498.2, 2990.0, 5967.2, 11908.7, 23766.0, 47429.7, 94655.1, 188902.4, 376991.1];
const BANK_W = [14.3438, 0.0, 5.7718, 9.6534, 10.7333, 18.4117, 22.2772, 36.4876, 42.2759, 88.1957, 0.0, 414.3773];
const BANK_AL = BANK_A.map(a => 1 - Math.exp(-a * DT)), BANK_WS = BANK_W.reduce((x, y) => x + y, 0), NB = BANK_A.length;
const KAPPA = 0.22, GAMMA = 1.4;                               // air's thermal diffusivity (cm^2/s) and ratio of specific heats

function resample(areas, n) {                                   // an area function given in any number of sections, to n sections
  const m = areas.length, out = new Float64Array(n);
  for (let i = 0; i < n; i++) { const x = (i + 0.5) / n * m - 0.5, j = Math.max(0, Math.min(m - 2, Math.floor(x))), f = Math.max(0, Math.min(1, x - j));
    out[i] = areas[j] * (1 - f) + areas[j + 1] * f; }
  return out;
}

const NASAL = { L: 11.6, V: 25.5, n: 24, port: 0.6, wallFactor: 2.5, atCm: 9.0, atOfLen: 17.0,
  // profile (relative), back to front: nasopharynx, the turbinates' middle, the narrowing to the nostrils; scaled to V
  shape: x => x < 3.9 / 11.6 ? 2.0 + 1.0 * x / (3.9 / 11.6) : x < 8.3 / 11.6 ? 3.0 : 3.0 - 1.9 * (x - 8.3 / 11.6) / (3.3 / 11.6),
  sinuses: [ { name: 'sphenoidal R', V: 8.36, r: 0.098, l: 0.391, at: 4.2 }, { name: 'sphenoidal L', V: 5.74, r: 0.130, l: 0.293, at: 4.2 },
             { name: 'maxillary R', V: 11.0, r: 0.154, l: 0.451, at: 6.0 }, { name: 'maxillary L', V: 9.92, r: 0.128, l: 0.375, at: 6.3 } ] };
class Tract {
  constructor(o = {}) {
    this.N = o.sections || 40;
    const N = this.N;
    this.nasal = !!o.nasal; this.velum = 0; this.sinusOn = o.sinuses !== false;
    if (this.nasal) {                                           // the nose: its tube, the port, the sinuses
      const M = NASAL.n; this.An = new Float64Array(M); let v = 0;
      for (let i = 0; i < M; i++) { this.An[i] = NASAL.shape((i + 0.5) / M); v += this.An[i] * NASAL.L / M; }
      for (let i = 0; i < M; i++) this.An[i] *= NASAL.V / v;
      this.pn = new Float64Array(M); this.un = new Float64Array(M + 1); this.vwn = new Float64Array(M); this.xwn = new Float64Array(M);
      this.iLn = 0; this.sin = NASAL.sinuses.map(q => ({ ...q, A: Math.PI * q.r * q.r, k: Math.min(M - 1, Math.floor(q.at / NASAL.L * M)), u: 0, p: 0 }));
    }
    this.A = new Float64Array(N).fill(1); this.L = 17;           // areas (cm^2) and length (cm)
    this.p = new Float64Array(N); this.u = new Float64Array(N + 1);   // pressures in sections, flows at boundaries (u[0]: glottis, u[N]: lips)
    this.vw = new Float64Array(N); this.xw = new Float64Array(N);     // wall velocity and displacement
    this.iL = 0; this.prad = 0; this.uPrev = 0;                  // radiation load: current in its inertance, pressure at the lips
    this.walls = o.walls !== false;
    this.hfLoss = o.hfLoss !== false;                            // v1.3: losses growing with frequency (on unless asked off)
    this.lv = new Float64Array((N + 1) * NB); this.lt = new Float64Array(N * NB);
    this.turb = o.turbulence ?? 0;                               // supraglottal turbulence strength (0: off, as in steps 1-3)
    this.obstAt = o.obstacleAt ?? 'teeth';                       // v1.3: at the teeth when they narrow ('exit': at the jet's exit)
    this.obstacle = o.obstacle !== false;                        // the teeth as an obstacle (on unless asked off)
    this.jetLoss = o.jetLoss !== false;                          // step 4: on unless asked off
    this.st = o.strouhal ?? 0.2;                                 // where a jet's noise peaks: f = st x velocity / diameter
    this.pz = new Float64Array(N + 1); this.zl = new Float64Array(N + 1); this.zm = new Float64Array(N + 1); this.zh = new Float64Array(N + 1); this.zs = 9;
    this.fir = lowpass(); this.hist = new Float64Array(this.fir.length); this.hpos = 0;
  }
  shape(areas, length, o = {}) {                               // set the tube: areas glottis to lips (any count), length in cm; o.velum: port area
    const a = resample(areas, this.N); for (let i = 0; i < this.N; i++) this.A[i] = a[i] <= 0 ? 0 : Math.max(0.01, a[i]); this.L = length;
    if (o.velum !== undefined) this.velum = Math.max(0, o.velum);
  }
  // one step of the simulation, given the glottal flow (cm^3/s); returns the lips' flow
  step(ug) {
    const N = this.N, A = this.A, p = this.p, u = this.u, dx = this.L / N;
    u[0] = ug;
    for (let j = 1; j < N; j++) {                              // flows between sections: air's mass, pushed by the pressure difference
      if (A[j - 1] <= 0 || A[j] <= 0) { u[j] = 0; continue; }  // a closure: nothing passes
      // the air between two section centres: half of each section, in series (an averaged area hid a narrow neighbour and
      // let the step outrun the physics when the lips sealed: outtake voice 004)
      const Lj = RHO * dx / 2 * (1 / A[j - 1] + 1 / A[j]); let Rj = 8 * Math.PI * MU * dx / 2 * (1 / (A[j - 1] * A[j - 1]) + 1 / (A[j] * A[j]));
      // the jet's loss where air passes from narrow to wide (Borda-Carnot): rho/2 v^2 (1 - A_up/A_down)^2, as a resistance
      // growing with the flow (the tube had only wall friction, so a narrowing hardly held the flow back: outtake voice 013)
      if (this.jetLoss) { const up = u[j] >= 0 ? A[j - 1] : A[j], dn = u[j] >= 0 ? A[j] : A[j - 1];
        if (up < dn) { const r = 1 - up / dn; Rj += 0.5 * RHO * Math.abs(u[j]) / (up * up) * r * r; } }
      if (this.hfLoss) {                                       // the boundary layer's friction, sqrt(j omega) times Rv
        const Rv = Math.sqrt(RHO * MU) * dx / 2 * (2 * Math.sqrt(Math.PI * A[j - 1]) / (A[j - 1] * A[j - 1]) + 2 * Math.sqrt(Math.PI * A[j]) / (A[j] * A[j]));
        let h = 0; const b = j * NB; for (let k = 0; k < NB; k++) h += BANK_W[k] * this.lv[b + k];
        u[j] = (u[j] * (Lj / DT - Rj / 2) + (p[j - 1] - p[j] + this.pz[j]) + Rv * h) / (Lj / DT + Rj / 2 + Rv * BANK_WS);
        for (let k = 0; k < NB; k++) this.lv[b + k] += BANK_AL[k] * (u[j] - this.lv[b + k]);
      } else
      u[j] = (u[j] * (Lj / DT - Rj / 2) + (p[j - 1] - p[j] + this.pz[j])) / (Lj / DT + Rj / 2);
    }
    if (this.turb) this.turbulence(dx);
    let uv = 0, kv = -1, uNose = 0;
    if (this.nasal) {                                          // the nose
      const M = NASAL.n, An = this.An, pn = this.pn, un = this.un, dn = NASAL.L / M;
      kv = Math.min(N - 1, Math.round(NASAL.atCm * this.L / NASAL.atOfLen / dx));       // the port opens off this section of the throat
      if (this.velum > 0.0005) { const Lp = RHO * NASAL.port / this.velum, Rp = 8 * Math.PI * MU * NASAL.port / (this.velum * this.velum);
        un[0] = (un[0] * (Lp / DT - Rp / 2) + (p[kv] - pn[0])) / (Lp / DT + Rp / 2); } else un[0] = 0;
      uv = un[0];
      for (let j = 1; j < M; j++) { const Lj = RHO * dn / 2 * (1 / An[j - 1] + 1 / An[j]), Rj = 8 * Math.PI * MU * dn / 2 * (1 / (An[j - 1] * An[j - 1]) + 1 / (An[j] * An[j]));
        un[j] = (un[j] * (Lj / DT - Rj / 2) + (pn[j - 1] - pn[j])) / (Lj / DT + Rj / 2); }
      { const Al = An[M - 1], Lh = RHO * dn / 2 / Al, Rr = 128 * RHO * C / (9 * Math.PI * Math.PI * Al), Lr = 8 * RHO / (3 * Math.PI * Math.sqrt(Math.PI * Al));
        const a = DT * Rr / Lr, Reff = Rr / (1 + a);
        un[M] = (Lh / DT * un[M] + pn[M - 1] + Reff * this.iLn) / (Lh / DT + Reff); this.iLn = (this.iLn + a * un[M]) / (1 + a); }
      uNose = un[M];
      const sinU = new Float64Array(M);
      if (this.sinusOn) for (const q of this.sin) {             // each sinus: air in its neck, springiness in its cavity
        const Ln = RHO * q.l / q.A, Rn = 8 * Math.PI * MU * q.l / (q.A * q.A);
        q.u = (q.u * (Ln / DT - Rn / 2) + (pn[q.k] - q.p)) / (Ln / DT + Rn / 2); q.p += DT * q.u / (q.V / (RHO * C * C)); sinU[q.k] += q.u; }
      for (let i = 0; i < M; i++) { const Ci = An[i] * dn / (RHO * C * C), S = NASAL.wallFactor * 2 * Math.sqrt(Math.PI * An[i]) * dn;
        this.vwn[i] += DT * (pn[i] - WALL.r * this.vwn[i] - WALL.k * this.xwn[i]) / WALL.m; this.xwn[i] += DT * this.vwn[i];
        pn[i] += DT * (un[i] - un[i + 1] - sinU[i] - S * this.vwn[i]) / Ci; }
    }
    { // the lips: half a section of air, then the radiation load (resistance Rr in parallel with inertance Lr)
      if (A[N - 1] <= 0) { u[N] = 0; this.iL *= 0.999; this.prad = 0; } else {
      const Al = A[N - 1], Lh = RHO * dx / 2 / Al, Rr = 128 * RHO * C / (9 * Math.PI * Math.PI * Al), Lr = 8 * RHO / (3 * Math.PI * Math.sqrt(Math.PI * Al));
      // solved implicitly together: with small lips the load reacts faster than one step, and an explicit update overshoots
      // (outtake voice 001: /u/, lips 0.16 cm^2, blew up)
      const a = DT * Rr / Lr, Reff = Rr / (1 + a);
      // the jet leaving the lips loses its kinetic energy into the open air (Borda-Carnot with nothing downstream), and the
      // noise made there (a lip release, /f/ near the lips) drives the lip flow (that noise was made but went nowhere: outtake voice 015)
      const Rjet = this.jetLoss ? 0.5 * RHO * Math.abs(u[N]) / (Al * Al) : 0;
      u[N] = (Lh / DT * u[N] + p[N - 1] + this.pz[N] + Reff * this.iL) / (Lh / DT + Reff + Rjet);
      this.iL = (this.iL + a * u[N]) / (1 + a); this.prad = Rr * (u[N] - this.iL); }
    }
    for (let i = 0; i < N; i++) {                              // pressures: air's springiness, filled by the flows in and out, and by the walls moving
      const Ci = A[i] * dx / (RHO * C * C);
      let uw = 0;
      if (this.walls) { const S = 2 * Math.sqrt(Math.PI * A[i]) * dx;      // wall area of this section
        this.vw[i] += DT * (p[i] - WALL.r * this.vw[i] - WALL.k * this.xw[i]) / WALL.m; this.xw[i] += DT * this.vw[i]; uw = S * this.vw[i]; }
      let ut = 0;
      if (this.hfLoss && Ci > 0) {                             // heat flowing into the walls, sqrt(j omega) times G
        const G = (GAMMA - 1) / (RHO * C * C) * Math.sqrt(KAPPA) * 2 * Math.sqrt(Math.PI * A[i]) * dx, b = i * NB;
        for (let k = 0; k < NB; k++) ut += BANK_W[k] * (p[i] - this.lt[b + k]); ut *= G; }
      if (Ci > 0) p[i] += DT * (u[i] - u[i + 1] - uw - ut - (i === kv ? uv : 0)) / Ci;
      if (this.hfLoss) { const b = i * NB; for (let k = 0; k < NB; k++) this.lt[b + k] += BANK_AL[k] * (p[i] - this.lt[b + k]); }
    }
    this.uNose = uNose;
    return u[N] + uNose;                                        // the lips and the nostrils radiate together
  }
  // one step driven by the voicebox instead of a fixed flow (step 3): the glottal opening Ag (cm^2), the lungs' pressure Psub
  // (dyn/cm^2), and a turbulence pressure pn (dyn/cm^2) in series. The flow through the glottis is solved against the tube's
  // own pressure just above it, p[0]: the air in the glottis has mass (rho T / Ag, folds T = 0.3 cm thick), and the jet loses
  // kt rho/2 (U/Ag)^2 of pressure as it leaves (kt = 1.1; Titze 2008). So the source feels the tract.
  stepG(Ag, Psub, pn = 0) {
    const kt = 1.1, T = 0.3;
    if (Ag <= 1e-4) this.ug = 0;
    else { const Lg = RHO * T / Ag, Rk = kt * RHO / 2 * Math.abs(this.ug || 0) / (Ag * Ag);
      this.ug = ((this.ug || 0) * Lg / DT + Psub + pn - this.p[0]) / (Lg / DT + Rk); }
    return this.step(this.ug);
  }
  // turbulence downstream of each narrowing (used in the next step's flows)
  turbulence(dx) {
    const N = this.N, A = this.A, u = this.u, pz = this.pz, NU = 0.15, Rc2 = 1800 * 1800, teeth = Math.max(1, N - 1 - Math.round(0.7 / dx));
    pz.fill(0);
    for (let j = 1; j <= N; j++) {
      if (j === N && !this.jetLoss) break;                     // the lip exit (open air downstream), with jet losses on
      let Am = j === N ? A[N - 1] : Math.min(A[j - 1], A[j]), r = 1; if (Am <= 0 || Am > 1.0) continue;
      // with jet losses on, the noise comes where the jet leaves a narrowing: its source is the upstream area's jet, weighted by
      // the share of its energy the widening takes, (1 - A_up/A_down)^2 (zero inside an even narrowing, near one at an abrupt exit)
      // (every narrowed junction made noise, so a two-section constriction sounded twice and its entrance hissed: outtake voice 014)
      if (this.jetLoss && j < N) { const up = u[j] >= 0 ? A[j - 1] : A[j], dn = u[j] >= 0 ? A[j] : A[j - 1]; if (up >= dn || up > 1.0) continue; Am = up; r = (1 - up / dn) * (1 - up / dn); }
      if (j === N && u[N] <= 0) continue;                       // air drawn in at the lips makes its jet inside, at the next widening
      const Re = 2 * Math.abs(u[j]) / (NU * Math.sqrt(Math.PI * Am)); if (Re * Re <= Rc2) continue;
      // the noise grows with the pressure drop across the narrowing, as Stevens (1971) measured for consonants: amplitude
      // proportional to velocity^3 x sqrt(area). (Flanagan's Re^2 rule, first used here, does not see velocity in a slit: outtake voice 009)
      const vj = Math.abs(u[j]) / Am, e = r * vj * vj * vj * Math.sqrt(Am) * 7.8e-8;   // 7.8e-8: f and th at 0.1 cm^2 at their published mean level (step 4, with jet losses)
      const fromLips = (N - j) * dx, obst = this.obstacle && fromLips < 4.5 && fromLips > 1.2;                // the jet travels to the teeth (0.7 cm) and strikes them
      // at the exit itself, where the jet's resistance is the source's own (Flanagan); an obstacle ahead makes it louder, not
      // elsewhere (put in at the teeth, the noise rang the short tube between teeth and lips at 13 and 19 kHz, and /s/ and
      // the /t/ burst carried most of their energy there: outtake voice 017)
      // where the incisors are a narrowing of their own (s, z, sh, zh, t, d: the jaw raised), the jet strikes them and the noise
      // is put in where the air leaves their gap (Shadle's obstacle source); where they are not, at the jet's own exit
      let k = j;
      if (obst && this.obstAt !== 'exit') { let best = -1, rb = 1.3;
        for (let q = Math.max(j + 1, teeth - 1); q <= Math.min(N, teeth + 2); q++) { const rr = (q < N ? A[q] : 99) / A[q - 1]; if (A[q - 1] < 1.0 && rr > rb) { rb = rr; best = q; } }
        if (best > 0) k = best; }
      this.zs = (this.zs * 1664525 + 1013904223) >>> 0; const w = this.zs / 4294967296 * 2 - 1;
      // jet noise peaks near f = St x velocity / jet diameter (St set by measurement, below) (a fast thin jet hisses high, a slower
      // wide one low, leaving the cavity in front to shape it); two low-pass poles there, a high-pass near 200 Hz.
      // (a fixed wide band put every fricative's energy at 6-9 kHz, sh above f: outtake voice 008)
      const v = vj, dj = 2 * Math.sqrt(Am / Math.PI), fc = Math.max(500, Math.min(12000, this.st * v / dj)), al = 1 - Math.exp(-2 * Math.PI * fc / FS);
      // each source keeps its own filter (they were kept per injection point, so two sources feeding the teeth ran one filter
      // twice a step at two cutoffs: outtake voice 016)
      this.zl[j] += al * (w - this.zl[j]); this.zm[j] += al * (this.zl[j] - this.zm[j]);
      const hpf = this.zm[j] - this.zh[j]; this.zh[j] = 0.993 * this.zh[j] + 0.007 * this.zm[j];
      pz[k] += this.turb * (obst ? 3 : 1) * e * hpf * Math.sign(u[j]);
    }
  }
  // run a buffer of glottal flow at 44.1 kHz (each sample held for the four sub-steps); returns sound at 44.1 kHz
  run(ug44) {
    const out = new Float64Array(ug44.length), f = this.fir, h = this.hist, K = f.length;
    for (let n = 0; n < ug44.length; n++) {
      for (let s = 0; s < OS; s++) {
        const ul = this.step(ug44[n]); const d = (ul - this.uPrev) * FS; this.uPrev = ul;  // radiated: the lips' flow, differentiated
        h[this.hpos] = d; this.hpos = (this.hpos + 1) % K;
      }
      let acc = 0; for (let k = 0; k < K; k++) acc += f[k] * h[(this.hpos - 1 - k + 2 * K) % K];
      out[n] = acc;
    }
    return out;
  }
}
function lowpass() {                                             // windowed sinc, cutoff 19 kHz at 176.4 kHz, 63 taps
  const K = 63, fc = 19000 / FS, w = new Float64Array(K); let s = 0;
  for (let k = 0; k < K; k++) { const x = k - (K - 1) / 2; w[k] = (x === 0 ? 2 * fc : Math.sin(2 * Math.PI * fc * x) / (Math.PI * x)) * (0.42 - 0.5 * Math.cos(2 * Math.PI * k / (K - 1)) + 0.08 * Math.cos(4 * Math.PI * k / (K - 1))); s += w[k]; }
  for (let k = 0; k < K; k++) w[k] /= s; return w;
}
// the vowels as measured, with their measured lengths
const STORY = (() => { try { return require('./story2008.json').vowels; } catch (e) { return null; } })();
function vowelShape(v) { const d = STORY[v]; return { areas: d.area_cm2, length: d.dx_cm * d.area_cm2.length }; }
module.exports = { Tract, resample, vowelShape, STORY, NASAL, FS, OS, C, RHO };

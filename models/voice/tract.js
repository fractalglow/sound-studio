// Voice v1.0, the tract: the vocal tract as a tube of short sections of air, simulated in time.
// Each section has a pressure (at its middle) and each boundary between sections a volume flow; air's mass drives the flows,
// its springiness the pressures (the wave equation for a tube of varying area, on a staggered grid, stepped by leapfrog).
// The walls are soft tissue: each section's wall is a mass on a spring with damping (Ishizaka, French & Flanagan 1975),
// pushed by the section's pressure, taking flow as it moves. Air loses energy to the walls by friction (Poiseuille resistance).
// The lips radiate into open air: a piston's radiation load, a resistance in parallel with an inertance (Flanagan 1972).
// The glottis end takes a volume flow, the voicebox's output. What is heard is the lips' flow, differentiated (the far-field
// pressure of a small source).
// Shapes: measured area functions (story2008.json, MRI of one adult speaker, 44 sections), resampled to this tube's sections,
// and scaled in length for other voices. The simulation runs at four times 44.1 kHz and is filtered down.
'use strict';
const C = 35000, RHO = 0.00114, MU = 1.86e-4;                 // cm/s, g/cm^3, g/(cm s): warm humid air
const WALL = { m: 1.5, r: 1600, k: 3.0e5 };                    // per cm^2 of wall: g, dyn s/cm, dyn/cm (soft tissue)
const OS = 4, FS = 44100 * OS, DT = 1 / FS;

function resample(areas, n) {                                   // an area function given in any number of sections, to n sections
  const m = areas.length, out = new Float64Array(n);
  for (let i = 0; i < n; i++) { const x = (i + 0.5) / n * m - 0.5, j = Math.max(0, Math.min(m - 2, Math.floor(x))), f = Math.max(0, Math.min(1, x - j));
    out[i] = areas[j] * (1 - f) + areas[j + 1] * f; }
  return out;
}

class Tract {
  constructor(o = {}) {
    this.N = o.sections || 40;
    const N = this.N;
    this.A = new Float64Array(N).fill(1); this.L = 17;           // areas (cm^2) and length (cm)
    this.p = new Float64Array(N); this.u = new Float64Array(N + 1);   // pressures in sections, flows at boundaries (u[0]: glottis, u[N]: lips)
    this.vw = new Float64Array(N); this.xw = new Float64Array(N);     // wall velocity and displacement
    this.iL = 0; this.prad = 0; this.uPrev = 0;                  // radiation load: current in its inertance, pressure at the lips
    this.walls = o.walls !== false;
    this.fir = lowpass(); this.hist = new Float64Array(this.fir.length); this.hpos = 0;
  }
  shape(areas, length) {                                       // set the tube: areas glottis to lips (any count), and length in cm
    const a = resample(areas, this.N); for (let i = 0; i < this.N; i++) this.A[i] = Math.max(0.01, a[i]); this.L = length;
  }
  // one step of the simulation, given the glottal flow (cm^3/s); returns the lips' flow
  step(ug) {
    const N = this.N, A = this.A, p = this.p, u = this.u, dx = this.L / N;
    u[0] = ug;
    for (let j = 1; j < N; j++) {                              // flows between sections: air's mass, pushed by the pressure difference
      const Aj = 0.5 * (A[j - 1] + A[j]), Lj = RHO * dx / Aj, Rj = 8 * Math.PI * MU * dx / (Aj * Aj);
      u[j] = (u[j] * (Lj / DT - Rj / 2) + (p[j - 1] - p[j])) / (Lj / DT + Rj / 2);
    }
    { // the lips: half a section of air, then the radiation load (resistance Rr in parallel with inertance Lr)
      const Al = A[N - 1], Lh = RHO * dx / 2 / Al, Rr = 128 * RHO * C / (9 * Math.PI * Math.PI * Al), Lr = 8 * RHO / (3 * Math.PI * Math.sqrt(Math.PI * Al));
      // solved implicitly together: with small lips the load reacts faster than one step, and an explicit update overshoots
      // (outtake voice 001: /u/, lips 0.16 cm^2, blew up)
      const a = DT * Rr / Lr, Reff = Rr / (1 + a);
      u[N] = (Lh / DT * u[N] + p[N - 1] + Reff * this.iL) / (Lh / DT + Reff);
      this.iL = (this.iL + a * u[N]) / (1 + a); this.prad = Rr * (u[N] - this.iL);
    }
    for (let i = 0; i < N; i++) {                              // pressures: air's springiness, filled by the flows in and out, and by the walls moving
      const Ci = A[i] * dx / (RHO * C * C);
      let uw = 0;
      if (this.walls) { const S = 2 * Math.sqrt(Math.PI * A[i]) * dx;      // wall area of this section
        this.vw[i] += DT * (p[i] - WALL.r * this.vw[i] - WALL.k * this.xw[i]) / WALL.m; this.xw[i] += DT * this.vw[i]; uw = S * this.vw[i]; }
      p[i] += DT * (u[i] - u[i + 1] - uw) / Ci;
    }
    return u[N];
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
module.exports = { Tract, resample, vowelShape, STORY, FS, OS, C, RHO };

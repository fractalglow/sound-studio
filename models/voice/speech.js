// Voice v1.0 step 4: speaking. A line of phonemes (ARPAbet, as singer.js takes them) becomes movements of the tube.
// Vowels set the tube's underlying shape (the measured area functions), which glides from one vowel to the next under the
// consonants between them. Each consonant is a narrowing or closure laid over that shape at its place, a smooth dip in the
// area centred there (the superposition of a constriction on a vowel, after Story 2005): its depth is the consonant's target
// area, reached and left with ramps. Voiceless consonants hold the folds apart (the voicebox's "voiceless" setting) from the
// closure until after the release (voice onset time); nasals open the velum, a little early. Bursts, frication and
// aspiration are not added: they come from the tube's own turbulence and the air behind a released closure.
// Places, as distance from the lips for a 17 cm tract (scaled with length; choices, from textbook articulation):
//   lips 0, lip and teeth 0.3, teeth 1.0, ridge behind the teeth (alveolar) 1.8, behind it (postalveolar) 2.8,
//   hard palate 4.2, soft palate (velar) 6.2.
'use strict';
const { resample, STORY } = require('./tract.js');
const N = 40;
const V = { iy: 'i', ih: 'ɪ', ey: 'e', eh: 'ɛ', ae: 'æ', ah: 'ʌ', aa: 'ɑ', ao: 'ɔ', ow: 'o', uh: 'ʊ', uw: 'u', er: 'ʌ', ax: 'ʌ' };
const DIPH = { ay: ['aa', 'iy'], aw: ['aa', 'uh'], oy: ['ao', 'iy'] };
const PLACE = { lips: [0, 0.45], labiodental: [0.3, 0.45], dental: [1.0, 0.6], alveolar: [1.8, 0.6], postalveolar: [2.8, 0.7], palatal: [4.2, 1.1], velar: [6.2, 1.2] };
// consonant: place(s) and target area (cm^2), voiced?, nasal?, kind; stops close (0), fricatives narrow, approximants open a little.
// Fricative areas (v1.1, with jet losses): f and th at 0.1 cm^2, the area the noise strength was set at (their levels are then
// readings); s and sh each set so its level against the vowel is the published one (Jongman, Wayland and Wong 2000), read off
// a scan of level against area (tests/voice/fric_scan.sh). Their spectra are the test. (v1.0's fit: f .100, th .150, s .112, sh .136.)
const C = {
  p: { at: [['lips', 0]], voiced: false, kind: 'stop', vot: 0.058 }, b: { at: [['lips', 0]], voiced: true, kind: 'stop' },
  t: { at: [['alveolar', 0]], voiced: false, kind: 'stop', vot: 0.070 }, d: { at: [['alveolar', 0]], voiced: true, kind: 'stop' },
  k: { at: [['velar', 0]], voiced: false, kind: 'stop', vot: 0.080 }, g: { at: [['velar', 0]], voiced: true, kind: 'stop' },
  f: { at: [['labiodental', 0.100]], voiced: false, kind: 'fric' }, v: { at: [['labiodental', 0.100]], voiced: true, kind: 'fric' },
  th: { at: [['dental', 0.100]], voiced: false, kind: 'fric' }, dh: { at: [['dental', 0.100]], voiced: true, kind: 'fric' },
  s: { at: [['alveolar', 0.184]], voiced: false, kind: 'fric' }, z: { at: [['alveolar', 0.184]], voiced: true, kind: 'fric' },
  sh: { at: [['postalveolar', 0.210], ['lips', 1.2]], voiced: false, kind: 'fric' }, zh: { at: [['postalveolar', 0.210], ['lips', 1.2]], voiced: true, kind: 'fric' },
  h: { at: [], voiced: false, kind: 'fric' },
  m: { at: [['lips', 0]], voiced: true, nasal: true, kind: 'nasal' }, n: { at: [['alveolar', 0]], voiced: true, nasal: true, kind: 'nasal' },
  ng: { at: [['velar', 0]], voiced: true, nasal: true, kind: 'nasal' },
  l: { at: [['alveolar', 0.35]], voiced: true, kind: 'approx' }, r: { at: [['palatal', 0.5], ['lips', 1.0]], voiced: true, kind: 'approx' },
  w: { at: [['lips', 0.25], ['velar', 0.8]], voiced: true, kind: 'approx' }, y: { at: [['palatal', 0.3]], voiced: true, kind: 'approx' },
  ch: { at: [['postalveolar', 0]], voiced: false, kind: 'affricate', vot: 0.0 }, jh: { at: [['postalveolar', 0]], voiced: true, kind: 'affricate' } };
const DUR = { stop: 0.085, fric: 0.14, nasal: 0.08, approx: 0.07, affricate: 0.13, vowel: 0.16 };
const sm = x => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };
const shapeOf = v => ({ a: Array.from(resample(STORY[v].area_cm2, N)), L: STORY[v].dx_cm * 44 });

// plan: ph = "dh ah b ae n d" or [[ph, dur], ...]; returns { dur, shape(t), quality(t), events }
function plan(ph, o = {}) {
  const rate = o.rate ?? 1, t0 = o.lead ?? 0.25;
  let list = (typeof ph === 'string' ? ph.trim().split(/\s+/).map(p => [p, null]) : ph).map(([p, d]) => [p.toLowerCase().replace(/[0-9]/g, ''), d]);
  list = list.flatMap(([p, d]) => DIPH[p] ? [[DIPH[p][0], (d ?? DUR.vowel * 1.4) * 0.55, true], [DIPH[p][1], (d ?? DUR.vowel * 1.4) * 0.45, true]] : [[p, d]]);
  let t = t0; const seg = list.map(([p, d, glide]) => { const c = C[p], v = V[p]; if (!c && !v) throw new Error(`unknown phoneme "${p}"`);
    const dd = (d ?? (c ? DUR[c.kind] : DUR.vowel)) / rate, s = { p, t: t, d: dd, c, v: v ? shapeOf(v) : null, glide, rhotic: p === 'er' }; t += dd; return s; });
  const dur = t + (o.tail ?? 0.35);
  const vowels = seg.filter(s => s.v);
  if (!vowels.length) vowels.push({ t: t0, d: 0.1, v: shapeOf('ʌ') });
  // the vowel underlay: each vowel's shape held over its middle, gliding between vowel centres
  const under = tt => { const cs = vowels.map(s => s.t + s.d / 2); let k = cs.findIndex(c => c > tt);
    if (k <= 0) return k === 0 ? vowels[0].v : vowels[vowels.length - 1].v;
    const A = vowels[k - 1], B = vowels[k], a = cs[k - 1] + (A.glide ? 0 : A.d * 0.25), b = cs[k] - (B.glide ? 0 : B.d * 0.25), x = sm((tt - a) / Math.max(1e-3, b - a));
    return { a: A.v.a.map((y, j) => y * (1 - x) + B.v.a[j] * x), L: A.v.L * (1 - x) + B.v.L * x }; };
  const shape = tt => {
    const u = under(tt), a = u.a.slice(), L = u.L, dx = L / N; let velum = 0;
    for (const s of seg) {
      if (!s.c && !s.rhotic) continue;
      const c = s.c || C.r, on = 0.035, rel = c.kind === 'stop' || c.kind === 'nasal' || c.kind === 'affricate' ? 0.025 : 0.04;
      const m = s.rhotic ? 0.7 * sm((tt - s.t) / 0.04) * (1 - sm((tt - s.t - s.d) / 0.05)) : sm((tt - (s.t - on)) / on) * (1 - sm((tt - (s.t + s.d)) / rel));
      if (m <= 0) continue;
      for (const [pi, [place, target0]] of c.at.entries()) {
        const target = pi === 0 && o.areas && o.areas[s.p] !== undefined ? o.areas[s.p] : target0;   // a constriction area set from outside (calibration)
        const [cm, w] = PLACE[place], xc = cm * L / 17, kc = N - 1 - Math.round(xc / dx);
        for (let j = 0; j < N; j++) { const g = Math.exp(-((Math.max(0, Math.abs((N - 1 - j) * dx - xc) - dx / 2) / w) ** 2)),   // flat across the nearest section (a dip centred between sections never reached its target: outtake voice 010)
               tg = target + 0.3 * Math.abs(j - kc) * dx;   // the narrowing widens 0.3 cm^2 per cm away from its centre
          a[j] = a[j] + (Math.min(a[j], tg) - a[j]) * g * m; }
        if (target === 0 && m >= 0.999) a[Math.max(0, kc)] = 0;
      }
      if (c.nasal) velum = Math.max(velum, 0.4 * sm((tt - (s.t - 0.06)) / 0.04) * (1 - sm((tt - (s.t + s.d + 0.02)) / 0.04)));
    }
    if (o.nasalize) velum = Math.max(velum, o.nasalize);
    return { areas: a, length: L, velum };
  };
  // the glottis: voiceless consonants hold the folds apart from just before the closure until the voice onset time after release
  // outside the utterance the voice rests (the planner first left it sounding through the lead and the tail: outtake voice 011)
  const u0 = seg[0].t - 0.03, u1 = seg[seg.length - 1].t + seg[seg.length - 1].d + 0.02;
  const quality = tt => { const rest = 1 - sm((tt - u0) / 0.03) * (1 - sm((tt - u1) / 0.05)); const q = quality0(tt);
    if (rest <= 0.001) return q; if (typeof q === 'string') return { [q]: 1 - rest + 1e-6, rest: rest + 1e-6 }; return { ...Object.fromEntries(Object.entries(q).map(([k, w]) => [k, w * (1 - rest)])), rest: rest + 1e-6 }; };
  const quality0 = tt => { let vl = 0;
    for (const s of seg) { if (!s.c || s.c.voiced) continue; const a = s.t - 0.02, b = s.t + s.d + (s.c.vot ?? 0.02);
      vl = Math.max(vl, sm((tt - a) / 0.03) * (1 - sm((tt - b) / 0.03))); }
    const base = typeof o.quality === 'function' ? o.quality(tt) : (o.quality || 'modal');
    if (vl <= 0.001) return base;
    if (typeof base === 'string') return { [base]: 1 - vl + 1e-6, voiceless: vl + 1e-6 };
    return { ...base, voiceless: vl + 1e-6 }; };
  return { dur, shape, quality, segments: seg.map(s => ({ p: s.p, t: +s.t.toFixed(4), d: +s.d.toFixed(4) })) };
}
module.exports = { plan, PLACE, CONSONANTS: C, VOWELS: V };

// Voice v1 step 4: speaking (v1.2: three-stage stop releases). A line of phonemes (ARPAbet, as singer.js takes them) becomes movements of the tube.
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
const PLACE = { lips: [0, 0.45], teeth: [0.7, 0.2], labiodental: [0.3, 0.45], dental: [1.0, 0.6], alveolar: [1.8, 0.6], postalveolar: [2.8, 0.7], palatal: [4.2, 1.1], velar: [6.2, 1.2] };
// consonant: place(s) and target area (cm^2), voiced?, nasal?, kind; stops close (0), fricatives narrow, approximants open a little.
// Fricative areas (v1.4, with jet losses, the incisors, the noise at their gap, and the tongue body): f and th at 0.1 cm^2, the area the noise strength was set at (their levels are then
// readings); s and sh each set so its level against the vowel is the published one (Jongman, Wayland and Wong 2000), read off
// a scan of level against area (tests/voice/fric_scan.sh). Their spectra are the test. (v1.0: f .100, th .150, s .112, sh .136; v1.1: s .184, sh .210; v1.2: s .205, sh .115; v1.3: s .254, sh .153.)
// The incisors (v1.2; sh and zh since v1.3): MRI does not see teeth, so the measured shapes have none. For s, z, sh, zh, t and
// d, whose jaw rises to bring the tongue to the ridge, the upper and lower incisors leave a gap the jet must pass through 0.7 cm behind the lips
// (0.4 cm^2: a choice; 0.35-0.6 cm^2 put /s/'s peak at 5-6 kHz, without them it sat at 4-5 kHz).
const TEETH = 0.4;
const CORONAL = new Set(['t', 'd', 'n', 's', 'z', 'sh', 'zh', 'ch', 'jh', 'th', 'dh', 'l']), CORONAL_BODY = 0.6;   // set so /d/'s locus equation slope is 0.54 (Sussman et al. 1991; tests/voice/locus_shapes.js)
const C = {
  p: { at: [['lips', 0]], voiced: false, kind: 'stop', vot: 0.058 }, b: { at: [['lips', 0]], voiced: true, kind: 'stop' },
  t: { at: [['alveolar', 0], ['teeth', TEETH]], voiced: false, kind: 'stop', vot: 0.070 }, d: { at: [['alveolar', 0], ['teeth', TEETH]], voiced: true, kind: 'stop' },
  k: { at: [['velar', 0]], voiced: false, kind: 'stop', vot: 0.080 }, g: { at: [['velar', 0]], voiced: true, kind: 'stop' },
  f: { at: [['labiodental', 0.100]], voiced: false, kind: 'fric' }, v: { at: [['labiodental', 0.100]], voiced: true, kind: 'fric' },
  th: { at: [['dental', 0.100]], voiced: false, kind: 'fric' }, dh: { at: [['dental', 0.100]], voiced: true, kind: 'fric' },
  s: { at: [['alveolar', 0.275], ['teeth', TEETH]], voiced: false, kind: 'fric' }, z: { at: [['alveolar', 0.275], ['teeth', TEETH]], voiced: true, kind: 'fric' },
  sh: { at: [['postalveolar', 0.179], ['lips', 1.2], ['teeth', TEETH]], voiced: false, kind: 'fric' }, zh: { at: [['postalveolar', 0.179], ['lips', 1.2], ['teeth', TEETH]], voiced: true, kind: 'fric' },
  h: { at: [], voiced: false, kind: 'fric' },
  m: { at: [['lips', 0]], voiced: true, nasal: true, kind: 'nasal' }, n: { at: [['alveolar', 0]], voiced: true, nasal: true, kind: 'nasal' },
  ng: { at: [['velar', 0]], voiced: true, nasal: true, kind: 'nasal' },
  l: { at: [['alveolar', 0.35]], voiced: true, kind: 'approx' }, r: { at: [['palatal', 0.5], ['lips', 1.0]], voiced: true, kind: 'approx', body: ['r', 1] },
  w: { at: [['lips', 0.25], ['velar', 0.8]], voiced: true, kind: 'approx', body: ['u', 1] }, y: { at: [['palatal', 0.3]], voiced: true, kind: 'approx', body: ['i', 1] },
  ch: { at: [['postalveolar', 0]], voiced: false, kind: 'affricate', vot: 0.0 }, jh: { at: [['postalveolar', 0]], voiced: true, kind: 'affricate' } };
// Stop releases (v1.2), in three stages after Stevens's account as modelled by Hanson and Stevens (2000): a quick rise to a
// small opening, a pause in which the rise is held back while the burst is made, then the opening to the vowel. The pause is
// progressively longer for lips, tongue tip and tongue body (their ordering); the numbers are choices inside the measured
// range: first rise at 50 cm^2/s (synthesized releases have been tested at 10-100 cm^2/s; lip openings measured near
// 35 cm^2/s in the first 5-10 ms), to 0.1 cm^2, the opening doubling over the pause.
const RELEASE = { a0: 0.1, rate: 50, pause: { lips: 0.005, alveolar: 0.015, postalveolar: 0.02, velar: 0.025 } };   // pauses: choices in that order
const DUR = { stop: 0.085, fric: 0.14, nasal: 0.08, approx: 0.07, affricate: 0.13, vowel: 0.16 };
const sm = x => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };
const shapeOf = v => ({ a: Array.from(resample(STORY[v].area_cm2, N)), L: STORY[v].dx_cm * 44, lips: v === 'u' });
// a narrowing laid on a shape (the same dip the planner lays during speech)
const dipInto = (a, L, place, target, m) => { const dx = L / N, [cm, w] = PLACE[place], xc = cm * L / 17, kc = N - 1 - Math.round(xc / dx);
  for (let j = 0; j < N; j++) { const g = Math.exp(-((Math.max(0, Math.abs((N - 1 - j) * dx - xc) - dx / 2) / w) ** 2)), tg = target + 0.3 * Math.abs(j - kc) * dx;
    a[j] = a[j] + (Math.min(a[j], tg) - a[j]) * g * m; } return a; };
// (v1.5) American /r/ is held steady across vowels (Boyce and Espy-Wilson 1997): its body is one shape wherever it stands,
// the one the planner makes over /ɑ/ with r's narrowings (tongue bunched at the palate, lips rounded), whose F3 is 1705 Hz.
// Laid only as dips over each vowel, it lost its low F3 between two /i/s (2984 Hz: outtake voice 022).
const R_SHAPE = (() => { const v = shapeOf('ɑ'), a = v.a.slice(); dipInto(a, v.L, 'palatal', 0.5, 1); dipInto(a, v.L, 'lips', 1.0, 1); return { a, L: v.L, lips: true }; })();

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
  // the tongue body under a coronal (v1.4): to touch the ridge or teeth with the tip, the tongue body rises and comes
  // forward; the vowel underlay is drawn toward a fronted body (the measured /e/, a choice) by CORONAL_BODY, over the throat
  // and mouth but not the lips, coming in with the consonant and leaving more slowly than the tip (60 ms). Without it the
  // tip alone moved F2 not at all: /d/'s locus equation had slope 0.98, where twenty speakers' is 0.54 (outtake voice 021).
  // (v1.5) the same for the semivowels, which are vowel gestures held short: y draws the body all the way to /i/, w to /u/
  // (with its lips), each wherever it stands; they had been only small dips laid on the vowel, so /y/ between two /ɑ/s kept
  // /ɑ/'s throat and F2 at 958 Hz, and /w/ between two /i/s kept /i/'s F2 at 2074 Hz (outtake voice 022).
  const shapes = { r: R_SHAPE }, shp = v => shapes[v] ?? (shapes[v] = shapeOf(v)), wCor = o.coronalBody ?? CORONAL_BODY;
  const bodyOf = s => s.rhotic ? ['r', 0.7] : s.c ? (s.c.body ?? (CORONAL.has(s.p) ? ['e', wCor] : null)) : null;
  const bodies = tt => { const out = [];
    for (const s of seg) { const bd = bodyOf(s); if (!bd) continue;
      const on = s === seg[0] ? 1 : sm((tt - (s.t - (s.rhotic ? 0 : 0.035))) / 0.035), off = 1 - sm((tt - (s.t + s.d)) / 0.06), w = on * off * bd[1];
      if (w > 0.001) out.push([shp(bd[0]), w]); }
    const W = out.reduce((x, [, w]) => x + w, 0); if (W > 1) for (const e of out) e[1] /= W; return out; };
  const shape = tt => {
    const u0_ = under(tt), B = bodies(tt), W = B.reduce((x, [, w]) => x + w, 0);
    const L = u0_.L * (1 - W) + B.reduce((x, [v, w]) => x + v.L * w, 0);
    const a = u0_.a.map((y, j) => j < N - 3 || B.some(([v]) => v.lips) ? y * (1 - W) + B.reduce((x, [v, w]) => x + v.a[j] * w, 0) : y);
    const u = { a: a.slice(), L }, dx = L / N; let velum = 0;
    for (const s of seg) {
      if (!s.c && !s.rhotic) continue;
      const c = s.c || C.r, on = 0.035, rel = c.kind === 'stop' || c.kind === 'nasal' || c.kind === 'affricate' ? 0.025 : 0.04;
      // an utterance's first consonant is in place before the sound starts (it used to be still closing as the voice began,
      // so every syllable opened with a short vowel: "ə-ba", heard as l, w or n: outtake voice 020)
      const onF = s === seg[0] ? 1 : sm((tt - (s.t - on)) / on);
      const m = s.rhotic ? 0.7 * sm((tt - s.t) / 0.04) * (1 - sm((tt - s.t - s.d) / 0.05)) : onF * (1 - sm((tt - (s.t + s.d)) / rel));
      const inRelease = c.kind === 'stop' && o.release !== 'v1.0' && tt > s.t + s.d && tt < s.t + s.d + 0.002 + 0.03 + rel;   // the three-stage release outlasts the old ramp
      if (m <= 0 && !inRelease) continue;
      for (const [pi, [place, target0]] of c.at.entries()) {
        const target = pi === 0 && o.areas && o.areas[s.p] !== undefined ? o.areas[s.p] : target0;   // a constriction area set from outside (calibration)
        const [cm, w] = PLACE[place]; let xc = cm * L / 17;
        // (tried in v1.5 and left off: closing k, g and ng where the vowel already has its tongue body, fronted before /i/ and
        // back before /u/ and /ɑ/, made /g/ follow the vowel more, not less: its locus slope went from 0.91 to 1.04, against
        // speakers' 0.79. Outtake voice 023. Kept as the option velar: 'vowel'.)
        if (place === 'velar' && o.velar === 'vowel') { let best = xc, am = Infinity;
          for (let j = 0; j < N; j++) { const fl = (N - 1 - j) * dx; if (fl < 4.2 * L / 17 || fl > 8.0 * L / 17) continue; if (u.a[j] < am) { am = u.a[j]; best = fl; } }
          xc = best; }
        const kc = N - 1 - Math.round(xc / dx);
        let mp = m;                                 // how far this place is narrowed (1: to its target)
        const tau = tt - (s.t + s.d);
        if (c.kind === 'stop' && pi === 0 && tau > 0 && o.release !== 'v1.0') {
          // the three-stage release: the opening's own area, then how far the vowel's area there must be narrowed to give it
          const P = RELEASE.pause[place] ?? 0.015, t1 = RELEASE.a0 / RELEASE.rate, av = Math.max(1e-3, u.a[Math.max(0, kc)]);
          const Ac = tau < t1 ? RELEASE.rate * tau : tau < t1 + P ? RELEASE.a0 * (1 + (tau - t1) / P)
            : 2 * RELEASE.a0 + (av - 2 * RELEASE.a0) * sm((tau - t1 - P) / rel);
          mp = Math.max(0, Math.min(1, 1 - Ac / av));
        }
        for (let j = 0; j < N; j++) { const g = Math.exp(-((Math.max(0, Math.abs((N - 1 - j) * dx - xc) - dx / 2) / w) ** 2)),   // flat across the nearest section (a dip centred between sections never reached its target: outtake voice 010)
               tg = target + 0.3 * Math.abs(j - kc) * dx;   // the narrowing widens 0.3 cm^2 per cm away from its centre
          a[j] = a[j] + (Math.min(a[j], tg) - a[j]) * g * mp; }
        if (target === 0 && mp >= 0.999 && !(c.kind === 'stop' && pi === 0 && tau > 0 && o.release !== 'v1.0')) a[Math.max(0, kc)] = 0;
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
      vl = Math.max(vl, (s === seg[0] ? 1 : sm((tt - a) / 0.03)) * (1 - sm((tt - b) / 0.03))); }   // a first voiceless consonant starts with the folds already apart (outtake voice 020)
    const base = typeof o.quality === 'function' ? o.quality(tt) : (o.quality || 'modal');
    if (vl <= 0.001) return base;
    if (typeof base === 'string') return { [base]: 1 - vl + 1e-6, voiceless: vl + 1e-6 };
    return { ...base, voiceless: vl + 1e-6 }; };
  return { dur, shape, quality, segments: seg.map(s => ({ p: s.p, t: +s.t.toFixed(4), d: +s.d.toFixed(4) })) };
}
module.exports = { plan, PLACE, CONSONANTS: C, VOWELS: V };

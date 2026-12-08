// The singer, v0.2: a voice that sings words. Added 2026-12-07 for Discontinuity Blues, when Colin asked to hear the
// studio sing its own lyrics. The synth's "voice" patch sings one fixed vowel per note and no consonants; this sings
// syllables: consonants, a vowel that moves (diphthongs), consonants again.
// How: the formant method of speech synthesis (Klatt 1980). A glottal source (harmonics falling 12 dB per octave, with
// a little breath) passes through four resonances of the vocal tract in cascade; their frequencies move from sound to
// sound, smoothed so each consonant colours the vowel beside it. Noise makes the hiss of s, sh, f, th, h and the burst
// of a stop; a closure is silence (or a low hum, if voiced); a nasal is a low murmur with the mouth's resonances damped.
// Vowel targets: rounded from published averages for adult women's voices (Hillenbrand, Getty, Clark and Wheeler 1995),
// for an alto. Consonant targets and durations: textbook values (the loci of F2 for lips, gums and soft palate).
// Choices to be tested, not measurements of a singer.
// Event: {"t": 12.0, "src": "sing", "ph": "b l uw", "note": "G4", "len": 1.2, "bend": [[t, cents], ...], "vel": 0.5}, one syllable;
//   or a phrase, sung legato: {"t": 12.0, "src": "sing", "syl": [[dt, ph, f0 (Hz), len, bend], ...], "vel": 0.5}
//   ph: phonemes in ARPAbet (aa ae ah ao aw ay eh er ey ih iy ow oy uh uw; b ch d dh f g h jh k l m n ng p r s sh t th
//   v w y z zh). t is when the vowel begins, on the beat, as a singer places it: consonants before it start earlier.
//   len runs from t to the end of the last consonant.
const SING_V = {   // F1, F2, F3 (Hz)
  iy: [437, 2761, 3372], ih: [483, 2365, 3053], ey: [536, 2530, 3047], eh: [731, 2058, 2979], ae: [669, 2349, 2972],
  aa: [936, 1551, 2815], ao: [781, 1136, 2824], ow: [555, 1035, 2828], uh: [519, 1225, 2827], uw: [459, 1105, 2735],
  ah: [753, 1426, 2933], er: [523, 1588, 1929] };
const SING_DIPH = { ay: ['aa', 'iy'], aw: ['aa', 'uh'], oy: ['ao', 'iy'], ey: ['ey', 'iy'], ow: ['ow', 'uw'] };
const LOCUS = { lab: [260, 900, 2300], alv: [260, 1800, 2700], vel: [260, 2100, 2600] };
// kind, place or formants, duration (s), voicing, aspiration, frication [centre Hz, bandwidth Hz, level]
const SING_C = {
  p: ['stop', 'lab', 0.075, 0, 1, [1200, 2400, 0.55]], b: ['stop', 'lab', 0.06, 1, 0, [1200, 2400, 0.3]],
  t: ['stop', 'alv', 0.075, 0, 1, [4600, 3000, 0.6]], d: ['stop', 'alv', 0.06, 1, 0, [4000, 3000, 0.32]],
  k: ['stop', 'vel', 0.08, 0, 1, [2400, 1600, 0.6]], g: ['stop', 'vel', 0.065, 1, 0, [2200, 1600, 0.32]],
  s: ['fric', 'alv', 0.11, 0, 0, [7000, 3500, 0.5]], z: ['fric', 'alv', 0.09, 1, 0, [6800, 3500, 0.3]],
  sh: ['fric', 'alv', 0.11, 0, 0, [3300, 2200, 0.55]], zh: ['fric', 'alv', 0.08, 1, 0, [3200, 2200, 0.3]],
  f: ['fric', 'lab', 0.1, 0, 0, [5500, 6000, 0.12]], v: ['fric', 'lab', 0.07, 1, 0, [5000, 6000, 0.07]],
  th: ['fric', 'alv', 0.09, 0, 0, [6000, 6000, 0.1]], dh: ['fric', 'alv', 0.05, 1, 0, [5000, 6000, 0.05]],
  h: ['asp', null, 0.07, 0, 1, null],
  m: ['nasal', 'lab', 0.085, 1, 0, null], n: ['nasal', 'alv', 0.08, 1, 0, null], ng: ['nasal', 'vel', 0.08, 1, 0, null],
  l: ['glide', [380, 1300, 2900], 0.07, 1, 0, null], r: ['glide', [420, 1350, 1700], 0.08, 1, 0, null],
  w: ['glide', [330, 750, 2300], 0.07, 1, 0, null], y: ['glide', [300, 2400, 3000], 0.06, 1, 0, null] };
const AFFRIC = { ch: ['t', 'sh'], jh: ['d', 'zh'] };

function _singRng(seed) { let s = (seed >>> 0) || 1; return () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return (s >>> 0) / 4294967296 * 2 - 1; }; }

// The plan of one syllable: segments [from, to, target], times in seconds from the vowel's onset.
function singPlan(ph, len) {
  const tok = String(ph || 'aa').trim().toLowerCase().split(/\s+/).flatMap(p => AFFRIC[p] || [p]);
  const vi = tok.findIndex(p => SING_V[p] || SING_DIPH[p]);
  if (vi < 0) return null;
  const on = tok.slice(0, vi), vw = tok[vi], coda = tok.slice(vi + 1);
  const V = SING_DIPH[vw] ? SING_DIPH[vw] : [vw, vw];
  const vF = v => [...SING_V[v], 4100];
  const seg = [];
  const cons = (c, from, next) => {             // one consonant's segments, from `from`, coarticulated with vowel `next`
    const C = SING_C[c]; if (!C) return from;
    const [kind, place, dur, voiced, asp, fr] = C, nv = vF(next);
    const loc = Array.isArray(place) ? place : place ? LOCUS[place] : null;
    if (kind === 'stop') {
      const cl = dur * 0.7;
      seg.push([from, from + cl, { F: [...loc, 4100], av: voiced ? 0.1 : 0, ah: 0, af: 0, low: voiced }]);
      seg.push([from + cl, from + cl + 0.012, { F: [...loc, 4100], av: voiced ? 0.25 : 0, ah: 0, af: fr[2], fc: fr[0], fb: fr[1], sharp: 1 }]);
      if (asp) seg.push([from + cl + 0.012, from + dur, { F: nv, av: 0, ah: 0.4, af: 0, sharp: 1 }]);
      else seg.push([from + cl + 0.012, from + dur, { F: [...loc, 4100], av: 0.6, ah: 0, af: 0 }]);
    } else if (kind === 'fric') seg.push([from, from + dur, { F: [...loc, 4100], av: voiced ? 0.3 : 0, ah: 0, af: fr[2], fc: fr[0], fb: fr[1], low: voiced }]);
    else if (kind === 'asp') seg.push([from, from + dur, { F: nv, av: 0, ah: 0.45, af: 0 }]);
    else if (kind === 'nasal') seg.push([from, from + dur, { F: [250, loc[1], loc[2], 4100], av: 0.32, ah: 0, af: 0, nasal: 1 }]);
    else seg.push([from, from + dur, { F: [...loc, 4100], av: 0.55, ah: 0, af: 0 }]);
    return from + dur;
  };
  const onDur = on.reduce((a, c) => a + (SING_C[c] ? SING_C[c][2] : 0), 0);
  const coDur = coda.reduce((a, c) => a + (SING_C[c] ? SING_C[c][2] : 0), 0);
  let u = -onDur;
  for (const c of on) u = cons(c, u, V[0]);
  const vEnd = Math.max(0.06, len - coDur), glideAt = V[0] === V[1] ? vEnd : Math.max(vEnd * 0.6, vEnd - 0.22);
  seg.push([0, glideAt, { F: vF(V[0]), av: 1, ah: 0.04, af: 0 }]);
  if (glideAt < vEnd) seg.push([glideAt, vEnd, { F: vF(V[1]), av: 1, ah: 0.04, af: 0 }]);
  u = vEnd;
  for (const c of coda) u = cons(c, u, V[1]);
  return { seg, start: -onDur, end: u, vowelEnd: vEnd };
}

// A phrase: o.syl = [[dt, ph, f0, len, bend], ...], dt from the event's t; or one syllable from o.ph, o.f0, o.len, o.bend.
// One continuous voice through the phrase (v0.2): its mouth and pitch move from syllable to syllable without stopping,
// as a singer joins a line; v0.1 started and stopped every syllable, and a line came out word by word (outtake singer 002).
function singPhrase(o) {
  const raw = Array.isArray(o.syl) && o.syl.length ? o.syl : [[0, o.ph, o.f0, +o.len || 1, o.bend]];
  const S = raw.map(([dt, ph, f0, len, bend]) => ({ dt: +dt, ph, f0: +f0, len: Math.max(0.1, +len || 0.5), bend: Array.isArray(bend) ? bend : [] }));
  const plans = [];
  for (let k = 0; k < S.length; k++) {
    let len = S[k].len;
    if (k + 1 < S.length) { const nx = singPlan(S[k + 1].ph, S[k + 1].len); const room = S[k + 1].dt + (nx ? nx.start : 0) - S[k].dt; len = Math.min(len, Math.max(0.1, room)); }
    const pl = singPlan(S[k].ph, len); if (!pl) continue;
    plans.push({ ...S[k], len, pl, from: S[k].dt + pl.start, to: S[k].dt + pl.end });
  }
  return plans;
}
function singInto(L, R, sr, t, o) {
  const plans = singPhrase(o); if (!plans.length) return 0;
  const vel = o.vel ?? 0.5, g = o.gain ?? 1, rnd = _singRng((o.seed ?? 1) * 7907 + Math.round(plans[0].f0 || 1));
  const begin = plans[0].from, finish = plans[plans.length - 1].to;
  const s0 = Math.round((t + begin) * sr), n = Math.min(L.length - s0, Math.round((finish - begin + 0.12) * sr));
  if (n <= 0 || s0 < 0) return 0;
  const pan = Math.max(-1, Math.min(1, +o.pan || 0)), gl = Math.cos((pan + 1) * Math.PI / 4), gr = Math.sin((pan + 1) * Math.PI / 4);
  const cAt = (bend, tt) => { if (!bend.length) return 0; if (tt <= bend[0][0]) return bend[0][1]; if (tt >= bend[bend.length - 1][0]) return bend[bend.length - 1][1];
    for (let k = 1; k < bend.length; k++) if (tt <= bend[k][0]) { const [a, x] = bend[k - 1], [b, y] = bend[k]; return x + (y - x) * (tt - a) / ((b - a) || 1); } };
  // which syllable is sounding at phrase time tt, and its segment
  let cur = 0;
  const at = tt => { while (cur + 1 < plans.length && tt >= plans[cur + 1].from) cur++; const P = plans[cur];
    if (tt > P.to) return { P, seg: null }; let sg = P.pl.seg[0]; for (const x of P.pl.seg) if (tt - P.dt >= x[0]) sg = x; return { P, seg: sg }; };
  const st = { F: [...plans[0].pl.seg[0][2].F], av: 0, ah: 0, af: 0, fc: 4000, fb: 3000, nas: 0 };
  const BW0 = [80, 100, 150, 220], res = [0, 1, 2, 3].map(() => ({ y1: 0, y2: 0, a: 0, b: 0, c: 0 })), fr = { x1: 0, x2: 0, y1: 0, y2: 0, b0: 0, a1: 0, a2: 0 };
  const setRes = (r, F, BW) => { const T = 1 / sr, c = -Math.exp(-2 * Math.PI * BW * T), b = 2 * Math.exp(-Math.PI * BW * T) * Math.cos(2 * Math.PI * F * T); r.a = 1 - b - c; r.b = b; r.c = c; };
  const tick = (r, x) => { const y = r.a * x + r.b * r.y1 + r.c * r.y2; r.y2 = r.y1; r.y1 = y; return y; };
  // the hiss: a band-pass with unit gain at its centre (v0.1 first used a tract resonator here, normalised at 0 Hz,
  // whose peak gain at 7 kHz was so large that every s was a click: outtake singer 001)
  const setBP = (q, F, BW) => { const w = 2 * Math.PI * Math.min(F, sr * 0.45) / sr, al = Math.sin(w) / (2 * Math.max(0.3, F / BW)), a0 = 1 + al;
    q.b0 = al / a0; q.a1 = -2 * Math.cos(w) / a0; q.a2 = (1 - al) / a0; };
  const bp = (q, x) => { const y = q.b0 * x - q.b0 * q.x2 - q.a1 * q.y1 - q.a2 * q.y2; q.x2 = q.x1; q.x1 = x; q.y2 = q.y1; q.y1 = y; return y; };
  let ph = 0, lp = 0, hx = 0, hy = 0, cents0 = null, lastF = plans[0].f0;
  const hpk = Math.exp(-2 * Math.PI * 3500 / sr);   // above F4 a cascade of four resonances leaves almost nothing: a parallel branch
                                                    // of the source above 3.5 kHz gives back the presence (Klatt's higher-pole correction, simplified)
  const FRIC = 4.5, A = 0.072 * vel * g, kF = 1 - Math.exp(-16 / (sr * 0.012));
  let gF = lastF, glideFrom = lastF, glideT = -1, curK = 0;
  for (let i = 0; i < n; i++) {
    const tt = begin + i / sr, { P, seg } = at(tt);
    if (cur !== curK) { glideFrom = gF; glideT = tt; curK = cur; }       // a new syllable: glide into its pitch over ~50 ms
    if ((i & 15) === 0) {
      const tg = seg ? seg[2] : { F: st.F, av: 0, ah: 0, af: 0 };
      const kA = 1 - Math.exp(-16 / (sr * (tg.sharp ? 0.003 : 0.006)));
      for (let j = 0; j < 4; j++) st.F[j] += (tg.F[j] - st.F[j]) * kF;
      st.av += ((tg.av ?? 0) - st.av) * kA; st.ah += ((tg.ah ?? 0) - st.ah) * kA; st.af += ((tg.af ?? 0) - st.af) * kA;
      if (tg.fc) { st.fc += (tg.fc - st.fc) * kA; st.fb += (tg.fb - st.fb) * kA; }
      st.nas += ((tg.nasal ? 1 : 0) - st.nas) * kF;
      for (let j = 0; j < 4; j++) setRes(res[j], st.F[j], BW0[j] * (1 + st.nas * (j ? 2.5 : 0.4)));
      setBP(fr, st.fc, st.fb);
    }
    // the glottal source: harmonics of the sung pitch, ~ -12 dB/oct; vibrato after 0.35 s of a vowel
    const tv = tt - P.dt, vibOn = Math.max(0, Math.min(1, (tv - 0.35) / 0.4));
    const target = P.f0 * Math.pow(2, (cAt(P.bend, Math.max(0, tv)) + 20 * vibOn * Math.sin(2 * Math.PI * 5.3 * Math.max(0, tv))) / 1200);
    const u = glideT < 0 ? 1 : Math.min(1, (tt - glideT) / 0.05), f = u >= 1 ? target : glideFrom * Math.pow(target / glideFrom, u * u * (3 - 2 * u));
    gF = f; ph += f / sr; if (ph >= 1) ph -= 1;
    let src = 0; const K = Math.max(1, Math.min(48, Math.floor(8000 / f)));
    for (let k = 1; k <= K; k++) src += Math.sin(2 * Math.PI * k * ph) / (k * k) * k ** 0.8;
    const noise = rnd();
    lp += 0.25 * (noise - lp);                                       // breath is darker than white
    let x = st.av * src * 0.9 + st.ah * lp * 2.2 + st.av * 0.04 * lp;
    for (let j = 0; j < 4; j++) x = tick(res[j], x);
    const sv = st.av * src; hy = hpk * (hy + sv - hx); hx = sv; x += 0.22 * hy;
    x *= 1 - 0.75 * st.nas;
    const y = A * (x * 0.9 + st.af * bp(fr, noise) * FRIC);
    L[s0 + i] += y * gl; R[s0 + i] += y * gr;
  }
  return n;
}
if (typeof module !== 'undefined') module.exports = { singInto, singPlan, singPhrase, SING_V, SING_C };

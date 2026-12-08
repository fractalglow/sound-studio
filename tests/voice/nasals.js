// Voice v1.0 step 2, test: the nose. Each case struck with a puff at the glottis; what leaves the lips and nostrils, 0.25 s.
// Nasal consonants: the measured /ʌ/ shape with the mouth closed at the lips (m), behind the teeth ridge (n, 1.8 cm in), or
// at the soft palate (ng, 6.0 cm in); velum open 0.4 cm^2. Also /ɑ/ oral and nasalized (velum 0.3), and m without sinuses.
// usage: node nasals.js out.json
const { Tract, resample, STORY, NASAL, FS } = require('../../models/voice/tract.js');
const N = 40, out = { fs: FS, nasal: NASAL, cases: {} };
function shapeWithClosure(v, cmFromLips) {
  const a = Array.from(resample(STORY[v].area_cm2, N)), L = STORY[v].dx_cm * 44, dx = L / N;
  if (cmFromLips !== null) { const k = Math.max(0, N - 1 - Math.round(cmFromLips / dx)); a[k] = 0; if (cmFromLips === 0) a[N - 1] = 0; }
  return { a, L, closeAt: cmFromLips === null ? null : (cmFromLips === 0 ? N - 1 : Math.max(0, N - 1 - Math.round(cmFromLips / dx))) };
}
const CASES = { m: ['ʌ', 0, 0.4, true], n: ['ʌ', 1.8, 0.4, true], ng: ['ʌ', 6.0, 0.4, true], m_nosinus: ['ʌ', 0, 0.4, false],
                a_oral: ['ɑ', null, 0, true], a_nasal: ['ɑ', null, 0.3, true] };
for (const [k, [v, at, vel, sin]] of Object.entries(CASES)) {
  const T = new Tract({ nasal: true, sinuses: sin }), sh = shapeWithClosure(v, at); T.shape(sh.a, sh.L, { velum: vel });
  const n = Math.round(0.25 * FS), y = new Float64Array(n), w = Math.round(0.0002 * FS);
  for (let i = 0; i < n; i++) { const g = i < w ? 0.5 - 0.5 * Math.cos(2 * Math.PI * i / w) : 0; y[i] = T.step(100 * g); }
  const kv = Math.min(N - 1, Math.round(NASAL.atCm * sh.L / NASAL.atOfLen / (sh.L / N)));
  out.cases[k] = { vowel: v, closureCmFromLips: at, velum: vel, sinuses: sin, areas: sh.a, length: sh.L, portSection: kv, closeSection: sh.closeAt, y: Array.from(y, x => +x.toFixed(6)) };
}
require('fs').writeFileSync(process.argv[2], JSON.stringify(out)); console.log('done');

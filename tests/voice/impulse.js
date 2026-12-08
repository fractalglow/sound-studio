// Voice v1.0, test 1: each measured vowel's tube struck with a short puff at the glottis; the lips' flow as it rings, 0.25 s.
// usage: node impulse.js out.json [walls=1]
const { Tract, vowelShape, STORY, FS } = require('../../models/voice/tract.js');
const walls = (process.argv[3] ?? '1') !== '0', out = { fs: FS, walls, vowels: {} };
for (const v of Object.keys(STORY)) {
  const T = new Tract({ walls }), s = vowelShape(v); T.shape(s.areas, s.length);
  const n = Math.round(0.25 * FS), ul = new Float64Array(n), w = Math.round(0.0002 * FS);      // a raised-cosine puff, 0.2 ms
  for (let i = 0; i < n; i++) { const g = i < w ? 0.5 - 0.5 * Math.cos(2 * Math.PI * i / w) : 0; ul[i] = T.step(100 * g); }
  out.vowels[v] = { length: s.length, ul: Array.from(ul, x => +x.toFixed(6)) };
}
require('fs').writeFileSync(process.argv[2], JSON.stringify(out)); console.log('done');

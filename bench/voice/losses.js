// Voice v1.3 test: losses growing with frequency. A uniform tube 15 cm long, 3 cm^2 (Stevens 1998, Table 3.1, which gives
// the bandwidth each loss adds to its first four resonances), and every measured vowel, each struck with a 0.2 ms puff at a
// closed glottis, with those losses on and off; the lips' flow as it rings, 0.25 s.
// usage: node losses.js out.json
const { Tract, vowelShape, STORY, FS } = require('../../models/voice/tract.js');
const out = { fs: FS, items: {} };
const ring = (shape, hf) => { const T = new Tract({ hfLoss: hf, nasal: false }); T.shape(shape.areas, shape.length, { velum: 0 });
  const n = Math.round(0.25 * FS), ul = new Float64Array(n), w = Math.round(0.0002 * FS);
  for (let i = 0; i < n; i++) { const g = i < w ? 0.5 - 0.5 * Math.cos(2 * Math.PI * i / w) : 0; ul[i] = T.step(100 * g); }
  return Array.from(ul, x => +x.toPrecision(7)); };
const shapes = { uniform: { areas: new Array(40).fill(3), length: 15 } };
for (const v of Object.keys(STORY)) shapes[v] = vowelShape(v);
for (const [k, s] of Object.entries(shapes)) for (const hf of [true, false]) out.items[`${k}|${hf ? 'on' : 'off'}`] = ring(s, hf);
require('fs').writeFileSync(process.argv[2], JSON.stringify(out)); console.log('done');

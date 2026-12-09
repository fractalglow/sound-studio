// Voice v1.4 test: the approximants and nasals at their middle, read from the frozen tube's resonances. Each consonant between
// two vowels (aa C aa, and iy C iy), the tube frozen mid-consonant, struck at a closed glottis (nose coupled as the planner
// sets the velum).
// usage: node approx_shapes.js out.json
const { plan } = require('../../models/voice/speech.js'); const { Tract, FS } = require('../../models/voice/tract.js');
const out = { fs: FS, items: [] };
const ring = sh => { const T = new Tract({ nasal: true }); T.shape(sh.areas, sh.length, { velum: sh.velum || 0 });
  const n = Math.round(0.12 * FS), ul = new Float64Array(n), k = Math.round(0.0002 * FS);
  for (let i = 0; i < n; i++) { const g = i < k ? 0.5 - 0.5 * Math.cos(2 * Math.PI * i / k) : 0; ul[i] = T.step(100 * g); }
  return Array.from(ul, x => +x.toPrecision(6)); };
for (const v of ['aa', 'iy']) for (const c of ['r', 'l', 'w', 'y', 'm', 'n']) {
  const P = plan(`${v} ${c} ${v}`, { lead: 0.2 }), s = P.segments[1], sh = P.shape(s.t + s.d / 2);
  out.items.push({ c, v, ir: ring(sh), areas: sh.areas, length: sh.length, velum: sh.velum });
}
require('fs').writeFileSync(process.argv[2], JSON.stringify(out)); console.log(out.items.length);

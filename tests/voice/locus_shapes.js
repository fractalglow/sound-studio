// Voice v1.4 test: the locus equations read from the tube's own resonances. For b, d, g before each measured vowel, the tube
// is frozen at its shape 15 ms after the release (where the voice starts) and at mid-vowel, and struck at a closed glottis;
// its resonances (read in voice_read.resonances) give F2 at onset and mid-vowel without burst, aspiration or voice in the way.
// usage: node locus_shapes.js out.json [coronalBody weight]
const { plan } = require('../../models/voice/speech.js'); const { Tract, FS } = require('../../models/voice/tract.js');
const w = process.argv[3] !== undefined ? +process.argv[3] : undefined, out = { fs: FS, items: [] };
const ring = sh => { const T = new Tract({ nasal: false }); T.shape(sh.areas, sh.length, { velum: 0 });
  const n = Math.round(0.12 * FS), ul = new Float64Array(n), k = Math.round(0.0002 * FS);
  for (let i = 0; i < n; i++) { const g = i < k ? 0.5 - 0.5 * Math.cos(2 * Math.PI * i / k) : 0; ul[i] = T.step(100 * g); }
  return Array.from(ul, x => +x.toPrecision(6)); };
for (const c of ['b', 'd', 'g']) for (const v of ['iy', 'ih', 'ey', 'eh', 'ae', 'ah', 'aa', 'ao', 'ow', 'uh', 'uw']) {
  const P = plan(`${c} ${v}`, { lead: 0.2, ...(w !== undefined ? { coronalBody: w } : {}) }), s = P.segments;
  const rel = s[0].t + s[0].d, mid = s[1].t + s[1].d / 2;
  out.items.push({ c, v, onset: ring(P.shape(rel + 0.015)), mid: ring(P.shape(mid)) });
}
require('fs').writeFileSync(process.argv[2], JSON.stringify(out)); console.log(out.items.length);

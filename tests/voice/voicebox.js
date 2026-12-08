// Voice v1.0 step 3, test: the voicebox. /ɑ/ in each quality, an inhale, and traces of the glottal opening and flow.
// usage: node voicebox.js outdir
const { phonate } = require('../../models/voice/larynx.js'); const { resample, STORY } = require('../../models/voice/tract.js'); const fs = require('fs');
const out = process.argv[2], A = Array.from(resample(STORY['ɑ'].area_cm2, 40)), L = STORY['ɑ'].dx_cm * 44;
const shape = () => ({ areas: A, length: L, velum: 0 });
const CASES = { modal: [120, 'modal'], breathy: [120, 'breathy'], pressed: [120, 'pressed'], falsetto: [330, 'falsetto'], fry: [45, 'fry'], growl: [110, 'growl'] };
const wav = (path, y) => { let pk = 0; for (const v of y) pk = Math.max(pk, Math.abs(v)); const n = y.length, g = 0.8 / (pk || 1), b = Buffer.alloc(44 + 2 * n);
  b.write('RIFF', 0); b.writeUInt32LE(36 + 2 * n, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(44100, 24); b.writeUInt32LE(88200, 28);
  b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(2 * n, 40); for (let i = 0; i < n; i++) b.writeInt16LE(Math.round(Math.max(-1, Math.min(1, y[i] * g)) * 32767), 44 + 2 * i);
  fs.writeFileSync(path, b); return pk; };
const meta = {};
for (const [k, [f0, q]] of Object.entries(CASES)) {
  const r = phonate({ dur: 1.6, f0: () => f0, quality: q, shape, trace: true, seed: 5 });
  const pk = wav(`${out}/voicebox_${k}.wav`, r.out);
  const a = Math.round(0.8 * 44100), b = Math.round(1.1 * 44100);       // 0.3 s of traces from the middle
  meta[k] = { f0, quality: q, peak: pk, ag: Array.from(r.trace.ag.subarray(a, b), x => +x.toFixed(5)), ug: Array.from(r.trace.ug.subarray(a, b), x => +x.toFixed(3)), meanFlow: r.trace.ug.subarray(a, b).reduce((s, x) => s + x, 0) / (b - a) };
  console.log(k, 'peak', pk.toExponential(2), 'mean flow', meta[k].meanFlow.toFixed(1), 'cm3/s');
}
{ const r = phonate({ dur: 1.4, f0: () => 120, quality: 'modal', shape, inhale: [[0.1, 0.8]], trace: true, seed: 5 }); meta.inhale_then_modal = { peak: wav(`${out}/voicebox_inhale.wav`, r.out) }; }
fs.writeFileSync(`${out}/voicebox_traces.json`, JSON.stringify(meta)); console.log('done');

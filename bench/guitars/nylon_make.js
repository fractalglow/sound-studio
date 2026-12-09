// Bench for the nylon guitar (models/nylon.js) and unison (score.js unisonExpand). Writes, in the current folder:
//   nylon_notes.wav + nylon_notes.json: each open string, then E4 on the B, G and D strings (the same pitch, thinner to
//     thicker), then G3 touched with nail, both and flesh; each alone, dry, 4 s apart; the json holds what the model
//     says each note's partials should be (frequency, T60), for the reader to hold the sound against.
//   nylon_body.wav: an impulse through one guitar's body (seed 1), dry.
//   unison.json: a 64-note line expanded for 2 and 3 players, the onsets and tunings each player was given.
const { renderScore } = require('../../models/score.js'), { nylonPartials, nylonBodyApply } = require('../../models/nylon.js'), fs = require('fs');
const sr = 44100;
function wav(file, X) { const n = X.length, b = Buffer.alloc(44 + n * 2); b.write('RIFF', 0); b.writeUInt32LE(36 + n * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(sr, 24); b.writeUInt32LE(sr * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * 2, 40);
  let pk = 1e-9; for (let i = 0; i < n; i++) pk = Math.max(pk, Math.abs(X[i])); for (let i = 0; i < n; i++) b.writeInt16LE(Math.round(X[i] / pk * 0.9 * 32767), 44 + i * 2); fs.writeFileSync(file, b); return pk; }
const notes = [['E2', 'E2'], ['A2', 'A2'], ['D3', 'D3'], ['G3', 'G3'], ['B3', 'B3'], ['E4', 'E4'], ['E4', 'B3'], ['E4', 'G3'], ['E4', 'D3']].map(([note, string]) => ({ note, string, touch: 'both' }))
  .concat(['nail', 'both', 'flesh'].map(touch => ({ note: 'G3', string: 'G3', touch })));
const HZ = { E2: 82.407, A2: 110, D3: 146.832, G3: 195.998, B3: 246.942, E4: 329.628 };
const meta = [], L = new Float32Array(Math.round((notes.length * 4 + 1) * sr));
notes.forEach((x, k) => {   // each note alone, without its body, so the string itself can be read; then the same through the body
  const t = 0.5 + 4 * k, r = renderScore({ length: 4, room: false, events: [{ t: 0, src: 'nylon', note: x.note, string: x.string, touch: x.touch, len: 3.9, release: 0.05, vel: 0.6, guitar: 'bench' }] });
  const P = nylonPartials(HZ[x.note], { string: x.string, touch: x.touch, sr });
  for (let i = 0; i < r.L.length; i++) L[Math.round(t * sr) + i] += r.L[i];
  meta.push({ t, ...x, hz: HZ[x.note], L: +P.L.toFixed(4), T: +P.T.toFixed(1), B: P.B, partials: P.partials.slice(0, 40).map(q => ({ n: q.n, f: +q.f.toFixed(3), t60: +(6.91 / q.sigma).toFixed(3), a: +q.a.toFixed(5) })) });
});
wav('nylon_notes.wav', L); fs.writeFileSync('nylon_notes.json', JSON.stringify({ sr, notes: meta }));
// the string alone (no body), for reading partial decays: a bus straight from nylonInto
const { nylonInto } = require('../../models/nylon.js'), S = new Float32Array(L.length);
notes.forEach((x, k) => nylonInto(S, sr, 0.5 + 4 * k, { f0: HZ[x.note], string: x.string, touch: x.touch, len: 3.9, release: 0.05, vel: 0.6 }));
wav('nylon_strings_dry.wav', S);
const imp = new Float32Array(sr * 2); imp[100] = 1; wav('nylon_body.wav', nylonBodyApply(imp, sr, 1));
// unison: what the expansion gives each player, for 2 and 3 players, on a 64-note line at 160 notes a minute
const { expandScore } = require('../../models/score.js'), U = {};
const line = []; for (let k = 0; k < 64; k++) line.push({ t: 0.5 + k * 0.375, src: 'nylon', note: ['E3', 'G3', 'A3', 'B3', 'D4', 'E4', 'D4', 'B3'][k % 8], len: 0.5, part: 'line' });
for (const n of [2, 3]) U[n] = expandScore({ events: line.map(e => ({ ...e, unison: n })) }, () => {}).map(e => ({ written: line.find(q => q.note === e.note && Math.abs(q.t - e.t) < 0.2)?.t, t: e.t, player: e.player, cents: e.cents, vel: e.vel, pan: e.pan }));
fs.writeFileSync('unison.json', JSON.stringify(U));
console.log('wrote nylon_notes.wav, nylon_strings_dry.wav, nylon_body.wav, nylon_notes.json, unison.json');

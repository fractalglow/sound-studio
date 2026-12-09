// The toolkit before the four-movement piece (2026-12-09). usage: node toolkit.js steel.wav share.wav shape.wav
//   steel: four strummed chords (E, A, D, E) on the steel string v0.7, first bare (as every earlier piece), then the same
//     on a named guitar, through the Hummingbird body; and steel_body.wav, an impulse through that body.
//   share: an A minor chord held by three nylon guitars (A3 C4 E4, left, middle, right): together, rolled up, rolled down,
//     passed from player to player; then a progression of shared chords, Am F C G, passed and then together.
//   shape: a phrase in 3/4 whose motif comes three times, the third time changed; once straight (one tempo, one
//     loudness), once shaped: slowing into each arrival, and swelling into the third statement.
const { renderScore } = require('../../models/score.js'), { steelBody, guitarBodyApply } = require('../../models/nylon.js'), fs = require('fs');
function wav(file, r, mono) { const L = mono || r.L, R = mono || r.R, n = L.length, b = Buffer.alloc(44 + n * 4); let pk = 1e-9; for (let i = 0; i < n; i++) pk = Math.max(pk, Math.abs(L[i]), Math.abs(R[i]));
  b.write('RIFF', 0); b.writeUInt32LE(36 + n * 4, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(2, 22); b.writeUInt32LE(44100, 24); b.writeUInt32LE(44100 * 4, 28); b.writeUInt16LE(4, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * 4, 40);
  for (let i = 0; i < n; i++) { b.writeInt16LE(Math.round(L[i] / pk * 0.9 * 32767), 44 + i * 4); b.writeInt16LE(Math.round(R[i] / pk * 0.9 * 32767), 46 + i * 4); } fs.writeFileSync(file, b); }
const [, , fSteel, fShare, fShape] = process.argv;
// 1. steel, bare then with a body
const chords = [['E2', 'B2', 'E3', 'G#3', 'B3', 'E4'], ['A2', 'E3', 'A3', 'C#4', 'E4'], ['D3', 'A3', 'D4', 'F#4'], ['E2', 'B2', 'E3', 'G#3', 'B3', 'E4']], S = [];
for (const [k, named] of [[0, false], [1, true]]) chords.forEach((c, j) => c.forEach((n, m) => S.push({ t: +(0.3 + k * 9 + j * 2 + m * 0.012).toFixed(4), src: 'string', version: '0.7', note: n, len: 2.2, vel: 0.55, pos: 0.2, seed: 40 + 10 * j + m, ...(named ? { guitar: 's1' } : {}) })));
wav(fSteel, renderScore({ length: 18.5, room: false, events: S }));
const imp = new Float32Array(44100 * 2); imp[100] = 1; const bo = guitarBodyApply(imp, 44100, steelBody(1), 0.3, 5000); wav(fSteel.replace(/\.wav$/, '_body.wav'), null, bo);
// 2. shared chords
const P = [-0.6, 0, 0.6], H = [];
let t = 0.3;
for (const [how, dir] of [['together'], ['roll'], ['roll', 'down'], ['pass']]) { H.push({ t, src: 'share', notes: ['A3', 'C4', 'E4'], how, dir, gap: how === 'pass' ? 0.35 : 0.06, len: 3, pans: P, vel: 0.55, seed: 3 }); t += 3.5; }
const prog = [['A3', 'C4', 'E4'], ['A3', 'C4', 'F4'], ['G3', 'C4', 'E4'], ['G3', 'B3', 'D4']];
for (const how of ['pass', 'together']) { prog.forEach((c, j) => H.push({ t: +(t + j * 1.6).toFixed(3), src: 'share', notes: c, how, gap: 0.3, len: 1.9, pans: P, vel: 0.5, seed: 9 + j })); t += prog.length * 1.6 + 1.2; }
wav(fShare, renderScore({ length: t + 2, room: { listener: 'near' }, events: H }));
// 3. a phrase, straight and shaped: 3/4, motif (3 notes) x 3, the third changed; 8 bars
const mot = [['E4', 1], ['G4', 1], ['A4', 1]], phrase = [];
const say = (b, notes) => { let u = b; for (const [n, d] of notes) { phrase.push({ b: u, note: n, d }); u += d; } return u; };
let b = 0; b = say(b, mot); b = say(b, [['B4', 3]]); b = say(b, mot); b = say(b, [['B4', 1.5], ['A4', 1.5]]);
b = say(b, [['E4', 1], ['G4', 1], ['C5', 1]]); b = say(b, [['B4', 2], ['A4', 1]]); b = say(b, [['G4', 1], ['E4', 2]]); b = say(b, [['E4', 3]]);
const bass = [['A2', 0], ['A2', 3], ['F2', 6], ['E2', 9], ['C3', 12], ['G2', 15], ['E2', 18], ['A2', 21]];
const voice = (b0, shaped) => [...phrase.map(p => ({ b: b0 + p.b, src: 'nylon', note: p.note, len_b: p.d + 0.4, vel: shaped ? 0.5 + 0.12 * Math.max(0, Math.min(1, (p.b - 9) / 6)) * (p.b < 21 ? 1 : 0.4) : 0.55, guitar: 'g1', pan: -0.2, touch: 'both' })),
  ...bass.map(([n, bb]) => ({ b: b0 + bb, src: 'nylon', note: n, len_b: 3.2, vel: 0.42, guitar: 'g2', pan: 0.3, touch: 'flesh' }))];
const SH = [...voice(0, false), ...voice(26, true)];
const tempo = [[0, 84], [24, 84], [26, 84], [26 + 9, 84], [26 + 12, 74], [26 + 12.01, 84], [26 + 18, 86], [26 + 21, 70], [26 + 24, 56]];
wav(fShape, renderScore({ length: 44, room: { listener: 'near' }, tempo, events: SH }));
console.log('wrote', fSteel, fShare, fShape);

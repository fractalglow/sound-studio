// Stimuli for the timing experiment: matched pairs, same clock length, one folded (A B A) and one open
// (A B C). Melodies come from a seeded walk so the composer cannot tilt them. A control pair differs in
// real length (open vs open, 15% longer) to check whether such a difference is heard at all.
const fs = require('fs');
const { noteToHz } = require('../../models/score.js');
const NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const midiName = m => NAMES[m % 12] + (Math.floor(m / 12) - 1);
function rng(seed) { let s = seed % 2147483646 + 1; return () => (s = s * 16807 % 2147483647) / 2147483647; }
const SCALES = { major: [0, 2, 4, 5, 7, 9, 11], minor: [0, 2, 3, 5, 7, 8, 10] };
const DIATONIC = { major: ['', 'm', 'm', '', '', 'm', 'dim'], minor: ['m', 'dim', '', 'm', 'm', '', ''] };
const RHYTHM = [1, 0.5, 0.5, 1, 1, 1, 0.5, 0.5, 2];                       // 8 beats, 9 notes, every section
function section(r, tonic, mode, octave, kind) {
  const sc = SCALES[mode], base = 12 * (octave + 1) + tonic;
  let deg = Math.floor(r() * 5);
  const notes = RHYTHM.map(d => { deg = Math.max(0, Math.min(9, deg + [-2, -1, -1, 1, 1, 2][Math.floor(r() * 6)]));
    const m = base + sc[deg % 7] + 12 * Math.floor(deg / 7); return [midiName(m), d]; });
  const ch = [Math.floor(r() * 6), Math.floor(r() * 6)].map(dg => NAMES[(tonic + sc[dg]) % 12] + DIATONIC[mode][dg]);
  return { notes, chords: ch, kind };
}
function build(title, P, secs, bpm) {
  const B = 60 / bpm, SEC = 8 * B, ev = [];
  secs.forEach((S, i) => {
    const t0 = 0.4 + i * SEC;
    if (P.kind === 'water') {
      let u = t0; S.notes.forEach(([n, d]) => { ev.push({ t: u, src: 'drop', r_mm: +(3000 / noteToHz(n)).toFixed(3), xi: 0.02, vel: 0.75, pan: 0.1 }); u += d * B; });
      ev.push({ t: t0, src: 'stone', note: P.bass, material: 'stone', vel: 0.4 }); ev.push({ t: t0 + 4 * B, src: 'stone', note: P.bass, material: 'stone', vel: 0.35 });
    } else {
      ev.push({ t: t0, src: 'phrase', bpm, vel: 0.85, pan: 0.3, notes: S.notes.map(([n, d]) => n + ':' + d).join(' ') });
      S.chords.forEach((c, k) => ev.push({ t: t0 + k * 4 * B, src: 'strum', chord: c, vel: 0.38, pan: -0.2, len: 4 * B }));
    }
  });
  return { title, by: 'the studio (seeded)', length: +(0.4 + secs.length * SEC + 1.2).toFixed(2), gain_db: 4, events: ev };
}
const PAIRS = [
  { id: 'p1', seed: 11, tonic: 0, mode: 'major', bpm: 72, octave: 5, kind: 'string' },
  { id: 'p2', seed: 23, tonic: 2, mode: 'minor', bpm: 80, octave: 5, kind: 'string' },
  { id: 'p3', seed: 37, tonic: 9, mode: 'minor', bpm: 90, octave: 5, kind: 'water', bass: 'A2' },
  { id: 'p4', seed: 41, tonic: 7, mode: 'major', bpm: 66, octave: 4, kind: 'string' },
];
const out = [];
for (const P of PAIRS) {
  const r = rng(P.seed);
  const A = section(r, P.tonic, P.mode, P.octave, P.kind), Bs = section(r, P.tonic, P.mode, P.octave, P.kind), C = section(r, P.tonic, P.mode, P.octave, P.kind);
  out.push({ id: P.id, control: false, folded: build(`${P.id} folded (A B A)`, P, [A, Bs, A], P.bpm), open: build(`${P.id} open (A B C)`, P, [A, Bs, C], P.bpm) });
}
// control: both open; one has a fourth section at a tempo that makes it 15% longer in clock time
{ const P = { seed: 53, tonic: 5, mode: 'major', bpm: 76, octave: 5, kind: 'string' }; const r = rng(P.seed);
  const S = [0, 1, 2].map(() => section(r, P.tonic, P.mode, P.octave, P.kind));
  out.push({ id: 'control', control: true, shorter: build('control: open, shorter', P, S, P.bpm), longer: build('control: open, 15% longer', P, S, P.bpm / 1.15) }); }
fs.writeFileSync('pairs.json', JSON.stringify(out, null, 1));
for (const p of out) for (const k of Object.keys(p).filter(k => typeof p[k] === 'object')) { fs.writeFileSync(`${p.id}_${k}.score.json`, JSON.stringify(p[k])); }
console.log(out.map(p => p.id + ': ' + Object.keys(p).filter(k => typeof p[k] === 'object').map(k => k + ' ' + p[k].length + ' s').join(', ')).join('\n'));

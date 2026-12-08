// "Toward the Moving Horizon". Aim, written before any note: majesty, beauty and wonder at being and becoming. One
// motif keeps its shape (up, up, down, up: its topology) while its intervals stretch, carried by every instrument the
// studio has, toward a horizon tone that is always one step ahead, so each time the music arrives home, home has
// moved; at the end the horizon keeps rising past where the music can follow, into what might be beyond.
const { Score, midi, name } = require('../lib.js');
const { chordNotes } = require('../../models/score.js');
const pass = +(process.argv[2] || 1);
const S = new Score('Toward the Moving Horizon', 66), B = S.B, BAR = S.BAR;
const MAJ = [0, 2, 4, 5, 7, 9, 11];
const deg = (tonicMidi, d) => tonicMidi + 12 * Math.floor(d / 7) + MAJ[((d % 7) + 7) % 7];
const MOTIF = [0, 1, 4, 2, 5], DUR = [1, 1, 2, 1, 3];                 // up, up, down, up; eight beats
const motif = (tonic, k, oct) => MOTIF.map((d, i) => name(deg(midi(tonic + oct), Math.round(d * k))) + ':' + DUR[i]).join(' ');
const KEYS = [['D', ['D', 'Bm', 'G', 'Asus4', 'A']], ['E', ['E', 'C#m', 'A', 'Bsus4', 'B']],
              ['F#', ['F#', 'D#m', 'B', 'C#sus4', 'C#']], ['G#', ['G#', 'Fm', 'C#', 'D#sus4', 'D#']]];
const ROOT = c => c.match(/^[A-G]#?/)[0];
let t = 0; const dyn = [];

// ---- Being: D, four bars. A low D held, a pad opening, light rain, the motif as it is.
S.mark(t, 'being: D, the motif as it is'); dyn.push([0, -6]);
S.add({ t, src: 'synth', patch: 'bass', note: 'D2', len: 4 * BAR, vel: pass >= 2 ? 0.35 : 0.55, amp: { a: 2, d: 3, s: 0.8, r: 2 } });
S.add({ t, src: 'synth', patch: 'pad', chord: 'Dsus2', octave: 3, len: 4 * BAR, vel: 0.5 });
// pass 2: the opening read roughness 0.82, rougher than any later section: low bass and stone under the pad. Softer.
S.stone(t + 0.05, 'D3', { vel: pass >= 2 ? 0.28 : 0.4 }); S.stone(t + 2 * BAR, 'D3', { vel: pass >= 2 ? 0.25 : 0.35 });
S.rain(0, 4 * BAR, [[0, 0], [2, 1.5], [4 * BAR, 1.2]], { vel: 0.3, seed: 5 });
S.phrase(t + BAR, motif('D', 1, 5), { vel: 0.75, pan: 0.25 });
S.add({ t: t + 3 * BAR, src: 'synth', patch: 'bell', note: 'A6', len: 0.3, vel: 0.22, pan: -0.4 });
t += 4 * BAR;

// ---- the horizon: one glass tone, held through the whole piece, always on the next key's tonic, gliding ahead
// in the last bar of each section; in the last section it keeps rising.
const SEC = 10 * BAR, horizonBend = [[0, 0]];
let hc = 0;
for (let k = 0; k < 4; k++) { const end = 4 * BAR + (k + 1) * SEC; hc += 200; horizonBend.push([end - BAR - 0.01, hc - 200], [end, hc]); }
const beyondStart = 4 * BAR + 4 * SEC, beyondLen = 8 * BAR;
horizonBend.push([beyondStart + beyondLen, hc + 700]);
S.add({ t: 0.5, src: 'synth', patch: 'glass', note: 'E6', len: beyondStart + beyondLen - 1, vel: pass >= 2 ? 0.3 : 0.25, pan: 0,
        bend: horizonBend.map(([a, c]) => [Math.max(0, +(a - 0.5).toFixed(2)), c]), amp: { a: 6, d: 4, s: 0.75, r: 5 } });

// ---- Becoming: four keys, each approached and never quite reached
KEYS.forEach(([tonic, chords], k) => {
  const t0 = t, L = k + 1, strK = [1, 1.5, 2, 2.5][k];
  S.mark(t0, `${tonic} major: the motif stretched ${strK}x, the horizon on ${KEYS[k + 1] ? KEYS[k + 1][0] : 'A#'}`);
  dyn.push([t0, (pass >= 2 ? [-4, -2, 0, 4] : [-4, -2, 0, 2])[k]]);
  chords.forEach((ch, j) => {
    const tc = t0 + j * 2 * BAR;
    // strings: a fingerpicked arpeggio through the guitar voicing, eighth notes, two bars
    const v = chordNotes(ch); const up = [...v, ...v.slice(1, -1).reverse()];
    const arp = Array.from({ length: 16 }, (_, i) => up[i % up.length] + ':0.5').join(' ');
    S.phrase(tc, arp, { vel: (pass >= 2 ? 0.24 : 0.32) + 0.03 * k, pan: -0.3, ring: 0.6 });
    if (L >= 2) [0, 2].forEach(b => S.strum(tc + b * BAR, ch, { vel: 0.2 + 0.04 * k, pan: -0.15, len: 2 * B }));
    if (L >= 3) [1, 3].forEach(b => S.strum(tc + b * BAR + 2 * B, ch, { dir: 'up', vel: 0.16 + 0.03 * k, pan: -0.15, len: B, spread: 10 }));
    // synth: pad chord and bass root
    S.add({ t: tc, src: 'synth', patch: 'pad', chord: ch, octave: 3, len: 2 * BAR, vel: 0.38 + 0.06 * k });
    S.add({ t: tc, src: 'synth', patch: 'bass', note: ROOT(ch) + '2', len: 2 * BAR - 0.2, vel: 0.5 + 0.05 * k });
    if (k >= 2) S.add({ t: tc + BAR, src: 'synth', patch: 'bass', note: ROOT(ch) + '2', len: BAR - 0.2, vel: 0.4 });
    // stone: the ground, more often as it grows
    const every = [2, 1, 0.5, 0.25][k];
    for (let u = 0; u < 2 - 1e-6; u += every) S.stone(tc + u * BAR + 0.03, ROOT(ch) + '3', { vel: 0.32 + 0.04 * k });
  });
  // the motif: on I and on IV, in the strings' lead; answered a bar later by the synth (breath, then lead), and by bells
  [[0, 'I'], [2, 'IV']].forEach(([j, _]) => {
    // pass 2: in pass 1 the ear found the motif's shape only four times, and in neither D nor E: sung at octave 4 it sat
    // inside the arpeggio's range and the two merged into one line. Now always above the accompaniment, and louder.
    const tm = t0 + j * 2 * BAR, oct = pass >= 2 ? 5 : (k >= 2 ? 5 : 4);
    S.phrase(tm, motif(tonic, strK, oct), { vel: pass >= 2 ? 0.95 : 0.8, pan: 0.3 });
    S.add({ t: tm + BAR, src: 'phrase', inst: 'synth', patch: k < 2 ? 'breath' : 'lead', bpm: 66, notes: motif(tonic, strK, pass >= 2 ? oct : oct + 1), vel: 0.45 + 0.05 * k, pan: 0.45 });
    if (k >= 1) MOTIF.forEach((d, i) => S.add({ t: tm + 2 * BAR + [0, 1, 2, 4, 5][i] * B, src: 'synth', patch: 'bell', note: name(deg(midi(tonic + '6'), Math.round(d * strK))), len: 0.25, vel: 0.18 + 0.02 * k, pan: -0.5 }));
  });
  // water: rain that grows with the music, and drops that learn the motif (from E on)
  S.rain(t0, t0 + SEC, [[t0, [1.2, 1.8, 2.6, 3.5][k]], [t0 + SEC, [1.8, 2.6, 3.5, 2][k]]], { vel: 0.3, seed: 40 + k });
  if (k >= 1) MOTIF.forEach((d, i) => S.drop(t0 + 6 * BAR + [0, 1, 2, 4, 5][i] * B + 0.5 * B, name(deg(midi(tonic + '5'), Math.round(d * strK))), { vel: 0.5, pan: 0.6 - 0.3 * i }));
  t += SEC;
});

// ---- Beyond: the last arrival does not resolve. D#sus4 held; strings fall silent; the pad and the horizon rise.
// pass 3: in passes 1 and 2 the G# section, the summit, measured no louder than F# (-18.5 dBFS both). Dynamics are
// straight lines between points, so the line ran from +4 at the start of G# down to -2 at the start of Beyond: the
// summit was a long diminuendo. Now G# holds +4 to its last bar, and the fall comes at the threshold.
if (pass >= 3) dyn.push([t - 1, 4]);
S.mark(t, 'beyond: nothing resolves; the pad and the horizon keep rising'); dyn.push([t, -2]); dyn.push([t + beyondLen, -8]);
S.add({ t, src: 'synth', patch: 'pad', chord: 'D#sus2', octave: 3, len: beyondLen - 2 * BAR, vel: 0.5, bend: [[0, 0], [2 * BAR, 0], [beyondLen - 2 * BAR, 200]], amp: { a: 0.5, d: 4, s: 0.85, r: 5 } });
S.add({ t, src: 'synth', patch: 'bass', note: 'D#2', len: 2 * BAR, vel: 0.5, amp: { a: 0.01, d: 3, s: 0.8, r: 3 } });
S.stone(t + 0.03, 'D#3', { vel: 0.45 });
S.strum(t, 'D#sus4', { vel: 0.3, pan: -0.15, len: 2 * BAR, spread: 30 });
MOTIF.forEach((d, i) => S.add({ t: t + 2 * BAR + [0, 1.5, 3, 6, 7.5][i] * B, src: 'synth', patch: 'bell', note: name(deg(midi('F7'), Math.round(d * 3))), len: 0.3, vel: 0.2, pan: [-0.6, -0.3, 0, 0.3, 0.6][i] }));
S.drop(t + 5 * BAR, 'F6', { vel: 0.4 });
S.rain(t, t + 4 * BAR, [[t, 2], [t + 4 * BAR, 0]], { vel: 0.28, seed: 99 });
t += beyondLen;
const sc = S.write(`pass${pass}.score.json`, { tail: 4, gain_db: 0, note: 'Aim: the motif keeps its shape while it stretches; the horizon is always one step ahead.' });
sc.dynamics = dyn; require('fs').writeFileSync(`pass${pass}.score.json`, JSON.stringify(sc));
console.log('pass', pass, 'length', sc.length, 'events', sc.events.length, 'marks', S.marks.map(m => m.t.toFixed(1)).join(' '));

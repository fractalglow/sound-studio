// "Truth, Expression, Pleasure, Beauty": every instrument in the studio, alone and in unison. Premise, before any note:
// what human ears prefer looks like one preference at four time scales: regularity with some play in it. Harmonicity
// (the waveform repeats: milliseconds), a pulse with medium syncopation (a second), a melody of steps and arches (a
// breath), repetition with variation and a surprise that lands well (the whole piece). At each scale the middle is
// preferred: neither rigid nor random.
//   I.   Truth (harmonicity): each instrument alone sounds one D; then all together in octaves; the harmonic chord
//        built from the series; one rough clash that resolves; the theme sung simply in unison.
//   II.  Expression (a voice-shaped melody): the theme passed from instrument to instrument, each alone in its manner;
//        then the cello and the flute together.
//   III. Pleasure of listening (pulse, syncopation, expectation): a groove of wood, water and strings, medium
//        syncopation; the hurdy-gurdy dances; the theme played with; one surprising chord (B flat) per cycle.
//   IV.  Beauty (all of it at once): everyone in unison on the theme, then in harmony, and a cadence the hall keeps.
const { Score } = require('../lib.js');
const pass = +(process.argv[2] || 1);
const S = new Score('Truth, Expression, Pleasure, Beauty', 72), B = S.B, BAR = S.BAR, pedal = [];
const A = 'A4:1 B4:0.5 C#5:0.5 D5:1.5 E5:0.5 F#5:1 E5:1 D5:2', Bp = 'B4:1 C#5:1 D5:1 A4:1 G4:1 F#4:1 E4:2', Bend = 'B4:1 C#5:1 D5:1 A4:1 G4:1 E4:1 D4:2';
const oct = (notes, k) => notes.replace(/([A-G][#b]?)(\d)/g, (m, n, d) => n + (+d + k));
const slur = notes => notes.split(' ').map((x, i, a) => i < a.length - 1 && i % 2 === 0 ? x + '~' : x).join(' ');
const PV = { D: ['D2', 'A2', 'F#3', 'D4'], A: ['A1', 'E2', 'C#3', 'A3'], G: ['G1', 'D2', 'B2', 'G3'], Bm: ['B1', 'F#2', 'D3', 'B3'], Em: ['E2', 'B2', 'G3', 'E4'],
             'F#m': ['F#2', 'C#3', 'A3', 'F#4'], Bb: ['Bb1', 'F2', 'D3', 'Bb3'], Asus: ['A1', 'E2', 'D3', 'A3'], Gmaj7: ['G1', 'D2', 'F#3', 'B3'], 'D/F#': ['F#2', 'A2', 'D3', 'F#3'] };
const pch = (t, c, vel, len, roll = 0.03) => { PV[c].forEach((n, k) => S.add({ t: t + k * roll, src: 'piano', note: n, vel: vel - 0.03 * k, len })); pedal.push([t, t + len - 0.05]); };
const G = (t, len, o = {}) => S.add({ t, src: 'gurdy', tuning: 'D/G', strings: { gros: 'D2', mouche: 'A2', trompette: 'D3' }, drones: o.drones ?? ['gros', 'mouche'], len, bpm: 72, notes: o.notes ?? `A4:${Math.round(len / B)}`, melody: !!o.notes, ...(o.coups ? { coups: o.coups } : {}), vel: o.vel ?? 0.45, pan: 0.35, speed: 0.85, gain_db: o.gain_db ?? -11 });
const M = {}; let t = 0.5;

// ======== I. Truth
M.I = t; S.mark(t, 'I. Truth: one D, in every voice');
const D_ALONE = [
  ['the guitar', u => S.add({ t: u, src: 'string', note: 'D3', vel: 0.65, len: 3.5 })],
  ['the piano', u => { S.add({ t: u, src: 'piano', note: 'D3', vel: pass < 2 ? 0.5 : 0.75, len: 3.5 }); pedal.push([u, u + 3.4]); }],
  ['the cello', u => S.add({ t: u, src: 'cello', bpm: 72, notes: 'D3:4', vel: 0.65, vib: 10, pan: -0.2, gain_db: 3 })],
  ['the flute', u => S.add({ t: u, src: 'flute', bpm: 72, notes: 'D5:4', vel: 0.6, pan: 0.2 })],
  ['the voice', u => S.add({ t: u, src: 'phrase', inst: 'synth', patch: 'voice', bpm: 72, notes: 'D4:4', vowels: 'a', vel: 0.55, place: 'gallery' })],
  ['the hurdy-gurdy', u => G(u, 3.4, { drones: ['gros'], gain_db: pass < 2 ? -6 : 0 })],
  ['a stone bar', u => { if (pass < 2) S.stone(u, 'D5', { vel: 0.6 }); else [0, 1.5, 2.25].forEach(q => S.stone(u + q * B, 'D5', { vel: 1.0 })); }],   // pass 2: alone it sat 15 to 23 dB under the others
  ['water', u => { for (let k = 0; k < 4; k++) S.drop(u + k * B, 'D6', { vel: 0.6, pan: 0.3 }); }],
  ['the synthesizer', u => { if (pass < 2) S.add({ t: u, src: 'synth', patch: 'bell', note: 'D6', len: 0.4, vel: 0.35 }); else [0, 1.5].forEach(q => S.add({ t: u + q * B, src: 'synth', patch: 'bell', note: 'D5', len: 0.6, vel: 0.7 })); }]];
D_ALONE.forEach(([who, f], k) => { const u = t + k * 4; S.mark(u, `D, ${who} alone`); f(u); });
t += D_ALONE.length * 4 + 0.5;
S.mark(t, 'all of them together, in octaves');
S.add({ t, src: 'string', note: 'D3', vel: 0.55, len: 6 }); S.add({ t, src: 'piano', note: 'D2', vel: 0.45, len: 7 }); S.add({ t, src: 'piano', note: 'D4', vel: 0.4, len: 7 }); pedal.push([t, t + 7]);
S.add({ t, src: 'cello', bpm: 72, notes: 'D3:8', vel: 0.6, vib: 8, pan: -0.2, gain_db: 4 }); S.add({ t, src: 'flute', bpm: 72, notes: 'D5:8', vel: 0.55, pan: 0.2 });
S.add({ t, src: 'phrase', inst: 'synth', patch: 'voice', bpm: 72, notes: 'D4:8', vowels: 'o', vel: 0.5, place: 'gallery' }); G(t, 7, {}); S.stone(t, 'D5', { vel: 0.4 }); S.drop(t, 'D6', { vel: 0.5 });
t += 8 * B;
S.mark(t, 'the harmonic chord: octave, fifth, third, built from the series');
S.add({ t, src: 'cello', bpm: 72, notes: 'D2:12', vel: 0.62, vib: 6, pan: -0.2, gain_db: 4 });
S.add({ t: t + 1 * B, src: 'piano', note: 'D3', vel: 0.35, len: 10 }); S.add({ t: t + 2 * B, src: 'piano', note: 'A3', vel: 0.33, len: 9 });
S.add({ t: t + 3 * B, src: 'phrase', inst: 'synth', patch: 'voice', bpm: 72, notes: 'D4:9', vowels: 'o', vel: 0.45, place: 'gallery' });
S.add({ t: t + 4 * B, src: 'flute', bpm: 72, notes: 'F#5:4 G5:2~ F#5:2', vel: 0.55, pan: 0.2 }); pedal.push([t, t + 12 * B]);
S.mark(t + 8 * B, 'one rough clash (G against F#), and it resolves');
S.add({ t: t + 8 * B, src: 'string', note: 'G4', vel: 0.4, len: 2 });
t += 13 * B;
S.mark(t, 'the theme, sung simply in unison');
S.add({ t, src: 'phrase', inst: 'synth', patch: 'voice', bpm: 72, notes: A + ' ' + Bend, vowels: 'a o a o a a e a o a u a o a a', vel: 0.58, place: 'gallery' });
S.add({ t, src: 'flute', bpm: 72, notes: A + ' ' + Bend, vel: 0.5, pan: 0.2 });
S.add({ t, src: 'cello', bpm: 72, notes: 'D2:8~ A2:8', vel: 0.5, vib: 6, pan: -0.2, gain_db: 3 });
t += 17 * B;

// ======== II. Expression
M.II = t; S.mark(t, 'II. Expression: the theme, passed from voice to voice');
const PADC = ['D', 'Bm', 'G', 'A', 'D', 'F#m', 'G', 'A', 'Bm', 'G', 'Em', 'Asus'];
S.add({ t, src: 'synth', patch: 'pad', chord: 'D', octave: 3, len: (pass < 2 ? 48 : 96) * B, vel: 0.1 });
const HAND = [
  ['the cello, with its bow', A, u => S.add({ t: u, src: 'cello', bpm: 72, notes: slur(oct(A, -1)) + (pass < 2 ? '' : ' ' + slur(oct(Bp, -1))), vel: 0.72, vib: 16, pan: -0.2, gain_db: 4, swell: 0.4 })],
  ['the flute, with its breath', Bp, u => S.add({ t: u, src: 'flute', bpm: 72, notes: (pass < 2 ? '' : slur(A) + ' ') + slur(Bp), vel: 0.62, pan: 0.2 })],
  ['the voice, with its vowels', A, u => S.add({ t: u, src: 'phrase', inst: 'synth', patch: 'voice', bpm: 72, notes: pass < 2 ? A : A + ' ' + Bp, vowels: 'a o a e a o a o a a o a e a', vel: pass < 2 ? 0.6 : 0.45, place: 'gallery' })],   // pass 2: 8 dB over the other voices
  ['the hurdy-gurdy, with its buzz', A, u => G(u, (pass < 2 ? 8 : 16) * B, { notes: pass < 2 ? A : A + ' ' + A, coups: 'X . x .', vel: 0.55, gain_db: -7, drones: ['gros', 'mouche', 'trompette'] })],
  ['the guitar', Bp, u => S.add({ t: u, src: 'phrase', bpm: 72, notes: (pass < 2 ? '' : A + ' ') + Bp, vel: 0.68, pan: -0.15, ring: 0.6 })],
  ['the piano', Bend, u => { S.add({ t: u, src: 'phrase', inst: 'piano', bpm: 72, notes: (pass < 2 ? '' : oct(A, 1) + ' ') + oct(Bend, 1), vel: 0.45 }); }]];
const PH = pass < 2 ? 8 : 16;   // beats each voice holds the theme
const PROG = ['D', 'Bm', 'G', 'A', 'Bm', 'G', 'Em', 'Asus'];
HAND.forEach(([who, _, f], k) => { const u = t + k * PH * B; S.mark(u, who); f(u);
  if (pass < 2) { pch(u, PADC[2 * k], 0.2, 4 * B); pch(u + 4 * B, PADC[2 * k + 1], 0.2, 4 * B); } else PROG.forEach((c, j) => pch(u + j * 2 * B, c, 0.2, 2 * B)); });
t += 6 * PH * B;
S.mark(t, 'the cello and the flute together, an octave and more apart');
S.add({ t, src: 'cello', bpm: 72, notes: slur(oct(A, -1)) + ' ' + slur(oct(Bend, -1)), vel: 0.7, vib: 14, pan: -0.25, gain_db: 6 });
S.add({ t, src: 'flute', bpm: 72, notes: slur(A) + ' ' + slur(Bend), vel: 0.6, pan: 0.25 });
['D', 'Bm', 'G', 'A', 'Bm', 'G', 'Asus', 'D'].forEach((c, k) => pch(t + k * 2 * B, c, 0.22, 2 * B));
t += 17 * B;

// ======== III. Pleasure of listening
M.III = t; S.mark(t, 'III. Pleasure: a pulse to move to, a little off the beat');
const GROOVE = ['D', 'G', 'Bm', 'A'], E8 = B / 2;
const cycle = (t0, k, surprise) => {
  const chords = surprise ? ['D', 'G', 'Bb', 'A'] : GROOVE;
  for (let bar = 0; bar < 4; bar++) {
    const tb = t0 + bar * BAR, c = chords[bar];
    S.add({ t: tb, src: 'stone', note: 'D3', material: 'wood', at: 0.2, vel: 0.55 });                    // the floor: 1 and 3, with a push before 3
    S.add({ t: tb + 2 * B - E8, src: 'stone', note: 'D3', material: 'wood', at: 0.2, vel: 0.4 });
    S.add({ t: tb + 2 * B, src: 'stone', note: 'D3', material: 'wood', at: 0.2, vel: 0.5 });
    [1, 3].forEach(q => S.add({ t: tb + q * B, src: 'stone', note: 'A5', material: 'wood', at: 0.35, vel: 0.4 }));   // backbeat
    for (let e = 0; e < 8; e++) if (e % 2 || e === 6) S.drop(tb + e * E8, e === 3 ? 'A6' : 'D6', { vel: 0.32 + (e === 3 ? 0.1 : 0), pan: 0.4 });   // water on the offbeats
    S.strum(tb, c === 'Bb' ? 'Bb' : c, { vel: 0.22, len: 0.4, pan: -0.3, spread: 12 }); S.strum(tb + 1.5 * B, c, { vel: 0.18, len: 0.3, pan: -0.3, spread: 10, dir: 'up' });   // the anticipation: 2-and
    S.strum(tb + 3.5 * B, c, { vel: 0.16, len: 0.3, pan: -0.3, spread: 10, dir: 'up' });
    S.add({ t: tb, src: 'piano', note: PV[c][0].replace(/(\d)/, d => +d + 1), vel: 0.42, len: 1.3 * B });
    S.add({ t: tb + 2.5 * B, src: 'piano', note: PV[c][1].replace(/(\d)/, d => +d + 1), vel: 0.34, len: 1.2 * B });
  }
};
const CYC = pass < 2 ? 4 : 5;
for (let k = 0; k < CYC; k++) cycle(t + k * 4 * BAR, k, k === 1 || k === 3);
G(t, CYC * 4 * BAR, { notes: Array(CYC).fill('D5:2 F#5:1 E5:1 D5:2 A4:2 B4:1 C#5:1 D5:2 E5:2 F#5:2 E5:1 D5:1 C#5:2 A4:2').join(' '), coups: 'X . x . X x . x', vel: 0.55, gain_db: pass < 2 ? -9 : -11, drones: ['gros', 'mouche', 'trompette'] });
S.mark(t + 4 * BAR, 'the theme, played with (and a B flat where you did not expect it)');
S.add({ t: t + 4 * BAR, src: 'flute', bpm: 72, notes: 'A4:0.5 B4:0.5 C#5:0.5 D5:1 E5:0.5 F#5:1 E5:0.5 D5:1.5 r:1.5 F#5:0.5 E5:0.5 D5:1 Bb4:1 A4:2 r:2', vel: 0.62, pan: 0.2 });
S.add({ t: t + 8 * BAR, src: 'cello', bpm: 72, notes: 'D3:1 r:0.5 D3:0.5 A2:1 r:1 G2:1 r:0.5 G2:0.5 D3:2 B2:1 r:0.5 B2:0.5 F#2:1 r:1 A2:1 r:0.5 A2:0.5 E3:2', vel: 0.62, vib: 6, pan: -0.25, gain_db: 4 });
S.add({ t: t + 12 * BAR, src: 'flute', bpm: 72, notes: oct('A4:0.5 B4:0.5 C#5:0.5 D5:1 E5:0.5 F#5:1 E5:0.5 D5:1.5 r:1.5 F#5:0.5 E5:0.5 D5:1 Bb4:1 A4:2 r:2', 0), vel: 0.66, pan: 0.2 });
S.add({ t: t + 12 * BAR, src: 'phrase', inst: 'synth', patch: 'voice', bpm: 72, notes: 'A4:4 D5:4 Bb4:4 A4:4', vowels: 'o a o a', vel: 0.4, place: 'gallery' });
t += CYC * 4 * BAR + 0.5;

// ======== IV. Beauty
M.IV = t; S.mark(t, 'IV. Beauty: everyone, in unison');
const ALL = A + ' ' + Bp;
S.add({ t, src: 'flute', bpm: 72, notes: ALL, vel: 0.6, pan: 0.2 });
S.add({ t, src: 'cello', bpm: 72, notes: oct(ALL, -1), vel: 0.68, vib: 12, pan: -0.25, gain_db: 6 });
S.add({ t, src: 'phrase', inst: 'synth', patch: 'voice', bpm: 72, notes: ALL, vowels: 'a o a o a a e a o a u a o a', vel: 0.52, place: 'gallery', ...(pass < 3 ? {} : { gain_db: -8 }) });   // pass 3: it sat 1 dB over all the others together
S.add({ t, src: 'phrase', bpm: 72, notes: oct(ALL, -1), vel: 0.6, pan: -0.15, ring: 0.5 });
S.add({ t, src: 'phrase', inst: 'piano', bpm: 72, notes: ALL, vel: 0.36 });
G(t, 16 * B, { notes: ALL, vel: 0.5, gain_db: pass < 3 ? -12 : -5 });   // pass 3: 20 dB under the rest, unheard
let w = t; ALL.split(' ').forEach(s => { const [n, d] = s.split(':'); S.drop(w, oct(n + ':1', 1).split(':')[0], { vel: pass < 3 ? 0.38 : 0.6, pan: 0.4 }); w += +d * B; });
pch(t, 'D', 0.24, 16 * B, 0.06);
t += 16 * B + 0.4;
S.mark(t, 'then in harmony');
S.add({ t, src: 'flute', bpm: 72, notes: slur(A) + ' ' + slur(Bend), vel: 0.62, pan: 0.2 });
S.add({ t, src: 'phrase', inst: 'synth', patch: 'voice', bpm: 72, notes: 'F#4:4 A4:4 G4:2 F#4:2 E4:2 F#4:2', vowels: 'a o a o a o', vel: 0.48, place: 'gallery', ...(pass < 3 ? {} : { gain_db: -12 }) });   // pass 3: 6 dB over everything else
S.add({ t, src: 'cello', bpm: 72, notes: 'D3:2~ C#3:2 B2:2~ A2:2 G2:2~ F#2:2 E2:2~ A2:2', vel: 0.66, vib: 14, pan: -0.25, gain_db: 5 });
['D', 'D/F#', 'Gmaj7', 'A', 'Bm', 'G', 'Asus', 'A'].forEach((c, k) => { pch(t + k * 2 * B, c, 0.26, 2 * B); });
for (let k = 0; k < 16; k++) S.add({ t: t + k * B, src: 'string', note: ['D4', 'A4', 'F#4', 'A4'][k % 4], vel: 0.28, len: 1.5 * B, pan: -0.35 });
G(t, 16 * B, { vel: 0.4, gain_db: pass < 3 ? -13 : -7 });
S.stone(t, 'D5', { vel: 0.3 }); S.stone(t + 8 * B, 'A4', { vel: 0.3 });
t += 16 * B;
S.mark(t, 'home: the cadence the hall keeps');
pch(t, 'D', 0.4, 12, 0.08);
S.add({ t, src: 'cello', bpm: 72, notes: 'D2:10', vel: 0.6, vib: 10, pan: -0.25, gain_db: 4 });
S.add({ t: t + 0.3, src: 'flute', bpm: 72, notes: 'F#5:2~ E5:1 D5:7', vel: 0.55, pan: 0.2 });
S.add({ t: t + 0.6, src: 'phrase', inst: 'synth', patch: 'voice', bpm: 72, notes: 'A4:9', vowels: 'o', vel: 0.45, place: 'gallery' });
G(t, 8, { vel: 0.35, gain_db: -14 }); S.drop(t + 4, 'D6', { vel: 0.4 }); S.stone(t + 6, 'D6', { vel: 0.25 });
const sc = S.write(`pass${pass}.score.json`, { tail: 8, gain_db: 0, note: 'Premise: regularity with some play in it, at four time scales.' });
sc.pedal = pedal; require('fs').writeFileSync(`pass${pass}.score.json`, JSON.stringify(sc));
console.log('pass', pass, 'length', sc.length.toFixed(1), 'events', sc.events.length, JSON.stringify(Object.fromEntries(Object.entries(M).map(([k, v]) => [k, +v.toFixed(1)]))));

// "One Pulse, Many Lines" (2026-12-10). What pulled me after Consideration experiment 1: no rule there kept both a shared
// pulse and independent lines, because one weight pulled a player's timing and its material together. Counterpoint is the
// old answer: independent lines in shared time. And Seeing Far From Near (Colin with Claude, October 2026) says what the
// danger is: agreement can be one observer repeated, and a voice can be fully present, perceive perfectly, make new
// structure and still bend everyone toward itself; what catches it is the testimony of the affected.
// The players (models/counterpoint.js): the nylon guitar, the cello, the flute, the harmonica, and a tonewheel organ, the
// one that listens perfectly: mechanical time (2 ms of timing noise), fixed tuning, every note consonant with everyone.
//   I.   One voice, repeated: the four double the guitar at their octaves. Four players, one observer.
//   II.  Lines: each its own line, own rhythm, own motif; one pulse.
//   III. The voice that listened perfectly: the organ enters, agreeable and in time; the others' own lines give way and
//        they are pulled toward its notes, its motion and then its rhythm.
//   IV.  Testimony: the organ silent. One at a time, each of the four plays again what it played in II, its own line, as
//        it was; the others listen to it and hold long notes under it.
//   V.   One pulse, many lines: all five, the organ now one line among them, no pull on anyone. Then a last chord.
// usage: node compose.js pass out.score.json
const fs = require('fs'), { counterpoint, cpName } = require('../../models/counterpoint.js');
const pass = +(process.argv[2] || 1), out = process.argv[3] || `pass${pass}.score.json`;
const players = [
  { name: 'guitar', inst: 'nylon', lo: 'D3', hi: 'E5', home: 57, pan: -0.2, vel: 0.55, guitar: 'g1',
    rhythm: { default: [1, 0.5, 0.5, 1, 1], 'V. One pulse, many lines': [1, 0.5, 0.5, 1, 0.5, 0.5], Coda: [8] }, motif: [1, 1, -2, 3, -1, -2] },
  { name: 'cello', inst: 'cello', lo: 'C2', hi: 'D4', home: 45, pan: -0.5, vel: 0.5,
    rhythm: { default: [2, 1, 1], 'I. One voice, repeated': null, Coda: [8] }, motif: [-1, -1, 3, -2, 1, -1] },
  { name: 'flute', inst: 'flute', lo: 'D5', hi: 'A6', home: 79, pan: 0.3, vel: 0.45,
    rhythm: { default: [1, 1, 0.5, 0.5, 1], 'V. One pulse, many lines': [1.5, 0.5, 1, 1], Coda: [8] }, motif: [2, -1, -1, 4, -2, -1, -1] },
  { name: 'harmonica', inst: 'harp', lo: 'C4', hi: 'C6', home: 67, pan: 0.55, vel: 0.5,
    rhythm: { default: [1.5, 0.5, 2], Coda: [8] }, motif: [1, -2, 1, 2, -1] },
  { name: 'organ', inst: 'organ', lo: 'G3', hi: 'G5', home: 64, pan: 0, vel: 0.5, timingSd: 2, drawbars: '006800000', organGain: 0.6,
    rhythm: { default: [2, 1, 1], Coda: [8] }, motif: [1, 1, 1, -3] },
];
const movements = [
  { name: 'I. One voice, repeated', rel: 'follow', leader: 0, players: [0, 1, 2, 3], tonic: 'D', bpm: 72, bars: 10, chords: [0, 3, 0, 4, 2, 3, 6, 0, 4, 0], pause: 1.2 },
  { name: 'II. Lines', rel: 'lines', players: [0, 1, 2, 3], tonic: 'D', bpm: 80, bars: 20, chords: [0, 3, 6, 4, 0, 5, 3, 4, 2, 5, 1, 4, 0, 3, 6, 2, 5, 3, 4, 0] },
  { name: 'III. The voice that listened perfectly', rel: 'steer', steerer: 4, players: [0, 1, 2, 3, 4], tonic: 'C', bpm: 80, bars: 22,
    chords: [0, 5, 3, 4, 0, 5, 1, 4, 0, 3, 4, 0, 5, 3, 4, 0, 5, 3, 4, 0, 4, 0], steerFrom: 0.12, steerTo: 0.78, pause: 1.5 },
  { name: 'IV. Testimony', rel: 'testimony', from: 'II. Lines', witnesses: [3, 2, 0, 1], barsEach: 5, players: [0, 1, 2, 3], tonic: 'D', bpm: 66, bars: 20,
    chords: [0, 3, 6, 4, 0, 0, 3, 6, 4, 0, 0, 3, 6, 4, 0, 0, 3, 6, 4, 0], timingScale: 0.7, pause: 0.8 },
  { name: 'V. One pulse, many lines', rel: 'lines', players: [0, 1, 2, 3, 4], tonic: 'D', bpm: 76, bars: 20, chords: [0, 3, 6, 4, 0, 5, 3, 4, 2, 5, 1, 4, 0, 3, 5, 4, 0, 6, 3, 4] },
  { name: 'Coda', rel: 'lines', players: [0, 1, 2, 3, 4], tonic: 'D', bpm: 76, bars: 2, chords: [0, 0], rit: 1.2, loud: 0.85 },
];
const E = counterpoint({ players, movements, seed: 11 + 100 * (pass - 1) });
const marks = E.log.filter(l => l.movement && l.movement !== 'Coda').map(l => ({ t: +l.t.toFixed(2), label: l.movement }));
const score = { title: 'One Pulse, Many Lines', by: 'Claude (Opus 5.5), with Colin', length: +(E.end + 6).toFixed(2), gain_db: 1,
  room: { listener: 'near' }, events: E.events, marks };
fs.writeFileSync(out, JSON.stringify(score));
fs.writeFileSync(out.replace('.score.json', '.lines.json'), JSON.stringify({ players: players.map(p => p.name), log: E.log,
  lines: E.lines.map(L => L.map(q => ({ t: +q.t.toFixed(3), sec: +q.sec.toFixed(3), b: q.b, len: q.len, m: q.m, mv: q.mv, off: q.off, witness: q.witness }))) }));
const by = {}; for (const e of E.events) by[e.player] = (by[e.player] || 0) + 1;
console.log(out, E.events.length, 'events,', ((E.end + 6) / 60).toFixed(2), 'min', JSON.stringify(by), '|', marks.map(m => `${m.label} ${m.t}s`).join(' | '));

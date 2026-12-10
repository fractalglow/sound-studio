// "What We Hear in Each Other" (2026-12-09): four players who listen, a piece written as relationships, not notes.
// Colin: "What would you like to work on next? What resonates with you?" My answer: an ensemble that listens
// (models/ensemble.js): the score here says who hears whom and how; the players find the notes and the timing among
// themselves. Five relationships: strangers, leading and following, a conversation, an argument, agreement.
// The players: a nylon guitar, the cello, the flute, the harmonica. Each brings a motif:
//   guitar: a rising question (D F A G E in D dorian); cello: the studio's own figure, 4 3 1 falling home, as under
//   What Is Under the Surface (G F D); flute: an ornamented turn high up; harmonica: a little call.
// As strangers each is in its own key and its own tempo (D dorian at 72; B-flat lydian at 62; E major at 81; G major
// at 68), and each came tuned a few cents from the others. The unison at the end is made of the first three notes of
// each one's motif. usage: node compose.js pass out.score.json
const fs = require('fs'), { ensemble } = require('../../models/ensemble.js');
const pass = +(process.argv[2] || 1), out = process.argv[3] || `pass${pass}.score.json`;
const D = { tonic: 'D3', mode: 'dorian', harp: 'C' };
const players = [
  { name: 'guitar', inst: 'nylon', lo: 'D3', hi: 'A5', pan: -0.15, guitar: 'g1', vel: 0.55, tune: 0,
    motif: [{ d: 0, b: 1 }, { d: 2, b: 0.5 }, { d: 4, b: 0.5 }, { d: 3, b: 1 }, { d: 1, b: 1.5 }] },
  { name: 'cello', inst: 'cello', lo: 'C2', hi: 'D4', pan: -0.5, vel: 0.5, tune: -12,
    motif: [{ d: 3, b: 2 }, { d: 2, b: 1 }, { d: 0, b: 3 }] },
  { name: 'flute', inst: 'flute', lo: 'D5', hi: 'A6', pan: 0.25, vel: 0.45, tune: 14,
    motif: [{ d: 7, b: 0.5 }, { d: 6, b: 0.25 }, { d: 7, b: 0.25 }, { d: 9, b: 1 }, { d: 8, b: 0.5 }, { d: 6, b: 1.5 }] },
  { name: 'harmonica', inst: 'harp', lo: 'C4', hi: 'C6', pan: 0.5, vel: 0.5, tune: -6,
    motif: [{ d: 4, b: 0.5 }, { d: 5, b: 0.5 }, { d: 4, b: 1 }, { d: 2, b: 1 }, { d: 0, b: 1.5 }] },
];
const sections = [
  { name: 'I. Strangers', rel: 'strangers', seconds: 55, bpm: 72, tempo: [1, 0.86, 1.13, 0.94],
    keys: [{ tonic: 'D3', mode: 'dorian' }, { tonic: 'Bb2', mode: 'lydian' }, { tonic: 'E5', mode: 'ionian' }, { tonic: 'G4', mode: 'ionian', harp: 'G' }] },
  { name: 'II. Leading and following', rel: 'follow', leader: 0, seconds: 62, bpm: 72, key: D },
  { name: 'III. A conversation', rel: 'conversation', leader: 2, anchor: 1, seconds: 75, bpm: 76, key: D },
  { name: 'IV. An argument', rel: 'argument', leader: 1, seconds: 48, bpm: 96, key: D,
    keys: [D, { tonic: 'Ab2', mode: 'lydian' }, D, { tonic: 'F#4', mode: 'ionian', harp: 'F#' }] },
  { name: 'V. Agreement', rel: 'agreement', leader: 0, bpm: 66, key: D, chordBeats: 6, lastBeats: 10,
    chords: [[2, 0, 11, 7], [4, 2, 13, 9], [3, -1, 8, 6], [1, -3, 13, 4], [5, -4, 14, 3], [2, 0, 11, 7]], last: [4, 0, 7, 11] },
];
const E = ensemble({ players, sections, seed: 7 + 100 * (pass - 1) });
const marks = E.log.filter(l => l.section).map(l => ({ t: l.t, label: l.section }));
const score = { title: 'What We Hear in Each Other', by: 'Claude (Opus 5.5), with Colin', length: +(E.end + 5).toFixed(2), gain_db: 1,
  room: { listener: 'near' }, events: E.events, marks };
fs.writeFileSync(out, JSON.stringify(score)); fs.writeFileSync(out.replace('.score.json', '.relations.json'), JSON.stringify({ players: players.map(p => p.name), log: E.log }));
const by = {}; for (const e of E.events) by[e.player] = (by[e.player] || 0) + 1;
console.log(out, E.events.length, 'events,', ((E.end + 5) / 60).toFixed(2), 'min', JSON.stringify(by), '|', marks.map(m => `${m.label} ${m.t.toFixed(1)}s`).join(' | '));

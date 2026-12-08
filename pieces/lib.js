// Shared composing aids for the pieces made with a stated feeling to aim at. The score is the work.
const fs = require('fs');
const { noteToHz } = require('../models/score.js');
const NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const FLAT = { Db: 'C#', Eb: 'D#', Gb: 'F#', Ab: 'G#', Bb: 'A#' };
const midi = n => { const m = /^([A-G][b#]?)(-?\d)$/.exec(n); const p = FLAT[m[1]] || m[1]; return 12 * (+m[2] + 1) + NAMES.indexOf(p); };
const name = m => NAMES[((m % 12) + 12) % 12] + (Math.floor(m / 12) - 1);
const radius = n => +(3000 / noteToHz(n)).toFixed(3);       // a bubble that sings note n (f0 r ~ 3 m/s)
function rng(seed) { let s = seed % 2147483646 + 1; return () => (s = s * 16807 % 2147483647) / 2147483647; }
class Score {
  constructor(title, bpm) { this.title = title; this.bpm = bpm; this.B = 60 / bpm; this.BAR = 4 * this.B; this.ev = []; this.layers = []; this.marks = []; }
  add(e) { this.ev.push(e); return this; }
  phrase(t, notes, o = {}) { return this.add({ t, src: 'phrase', bpm: this.bpm, vel: o.vel ?? 0.85, pan: o.pan ?? 0.3, notes, ring: o.ring ?? 0.4, ...(o.cents ? { cents: o.cents } : {}) }); }
  note(t, n, o = {}) { return this.add({ t, src: 'string', note: n, vel: o.vel ?? 0.7, pan: o.pan ?? 0, len: o.len ?? 4, ...(o.cents ? { cents: o.cents } : {}), ...(o.pos ? { pos: o.pos } : {}) }); }
  strum(t, chord, o = {}) { return this.add({ t, src: 'strum', chord, dir: o.dir ?? 'down', vel: o.vel ?? 0.32, pan: o.pan ?? -0.2, len: o.len ?? 2 * this.B, spread_ms: o.spread ?? 16, ...(o.notes ? { notes: o.notes } : {}) }); }
  stone(t, n, o = {}) { return this.add({ t, src: 'stone', note: n, material: o.material ?? 'stone', at: 0.35, vel: o.vel ?? 0.4, pan: o.pan ?? 0 }); }
  drop(t, n, o = {}) { return this.add({ t, src: 'drop', r_mm: radius(n), xi: 0.02, vel: o.vel ?? 0.55, pan: o.pan ?? 0 }); }
  rain(from, to, intensity, o = {}) { this.layers.push({ src: 'rain', from, to, intensity, r_mm: o.r_mm ?? [0.4, 3], vel: o.vel ?? 0.4, seed: o.seed ?? Math.round(from * 10) + 3 }); return this; }
  mark(t, label) { this.marks.push({ t: +t.toFixed(2), label }); return this; }
  write(file, extra = {}) {
    // A piece ends when its last sound ends, not when its last sound starts: three passes (More Than Its Shape 2,
    // Whoever Comes Next 1, First Duet 1) were cut off because this once took only start times (outtake sources 005).
    const notesLen = e => typeof e.notes === 'string' ? e.notes.trim().split(/\s+/).reduce((a, tok) => a + (+(tok.replace('~', '').split(':')[1]) || 1), 0) * 60 / (e.bpm || 60) : 0;
    const end = e => e.t + Math.max(+e.len || 0, notesLen(e));
    const len = Math.max(...this.ev.map(end)) + (extra.tail ?? 6);
    const s = { title: this.title, by: 'Claude (Opus 5.5)', length: +len.toFixed(2), gain_db: extra.gain_db ?? 3, events: this.ev, layers: this.layers, sections: undefined, note: extra.note, marks: this.marks };
    fs.writeFileSync(file, JSON.stringify(s)); return s;
  }
}
module.exports = { Score, midi, name, radius, rng, noteToHz };

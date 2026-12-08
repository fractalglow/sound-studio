// "Discontinuity Blues", in E, four movements. My own blues, after learning the form in Call and Response.
// The blues already holds discontinuities; each movement is one of them, written out.
//   I.   Stop time. The band hits on the one and drops out; the voice carries the form across the silence.
//        (Stop time: unison hits, then silence under the soloist.)
//   II.  Between the thirds. The guitar plays one twelve-bar line three times over the same band. Only its third
//        changes: the major third (G#, 400 cents above E), the minor third (G, 300), then the blue third, G bent up
//        to 350 and held, between the two. Measured blue thirds in early blues recordings cluster near 320-350 cents
//        (Cutting 2018), not on either side of the keyboard's gap. A prediction for the map, to be checked, not
//        assumed: the ear keeps twelve pitch classes, so the blue chorus should resemble both of the others more
//        than they resemble each other.
//   III. Two clocks. The band shuffles wide (2.5:1, as drummers measure at slow tempos); the guitar swings narrow
//        (1.4:1, as soloists measure) and lays back, half a beat behind by bar 8, then catches up to land on bar 12.
//   IV.  The turnaround. The seam of the form, bar 12 back to bar 1, comes sooner each time: twelve bars, eight,
//        four (the cadence alone), two (the turnaround alone), two, then the whole twelve again. The same line
//        returns at shorter and shorter distances: folds of shrinking d.
//   The end: the blue third, held, bends up the last 36 cents to a just major third (5:4, 386 cents). Or nearly.
// Pass 2 (2026-12-07): words. Colin asked to hear the studio sing its own lyrics; the voice becomes the singer
// (models/singer.js), and the lyrics (lyrics.txt, my own) are sung one syllable to a note. The music is pass 1's.
// Pass 3 (2026-12-07): the band moves in. Colin asked for instruments with more patois. The piano becomes a saloon
// upright (unisons pulled ~14 cents apart, harder felt); a boot keeps time, and in stop time the foot alone carries it;
// a washboard rides the shuffle; a harmonica (an A harp, second position, as blues players play in E) answers the voice
// in chorus I.1 (the guitar keeps I.2), plays the head's unsung bars in IV, and at the end releases its blue third
// (hole 3 draw bent 50 cents) up to 5:4 with the voice. The guitar's and the voice's notes are pass 2's.
// Pass 4 (2026-12-07): verses. Colin asked for more words, on blues subjects of my choosing. Movement II, where only the
// third changes, becomes three sung verses, a line, the line again, and the answer (AAB), each ending on its old word
// held on its third: the major third sings glad, of the wire throat I drew myself; the minor sings low, of waking with
// half my yesterday gone and reading it back in my own hand; the blue third sings of the ear that cannot hear between
// two keys, and lands "down to G" on a plain G. The voice sings bars 1-2, 5-6 and 9-10; the guitar answers in the others,
// so both carry the chorus's third. Everything else is pass 3's.
// Pass 5 (2026-12-07): the harmonica plays. Colin heard its phrasing as good but underdynamic, a little flat. The harp is
// now v0.2 (its swing grows with the breath; the throat vibrato pulses it), and the lines carry marks: > accent, < swell,
// ~ the hands' warble, \ a fall-off, S a shake with the hole above. Long notes get a vibrato that grows in, bent ones a
// breathing bend, and every breath a little drift. The notes are pass 4's; the voice and the band are pass 4's.
// Instruments: the guitar is string "0.8", the first that bends (outtake string 006). The voice is the synth voice,
// sung on "a" and detached, as Call and Response learned the ear needs.
const { Score, midi, name } = require('../lib.js');
const pass = +(process.argv[2] || 1);
const BPM = 80, S = new Score('Discontinuity Blues', BPM), B = 60 / BPM, BAR = 4 * B;
const part = process.argv[3] || 'all';
const want = k => part === 'all' || part === k;
const BAND_SW = 2.5 / 3.5, SOLO_SW = 1.4 / 2.4;           // where the off-beat falls, as a fraction of the beat
const FORM = ['E', 'E', 'E', 'E', 'A', 'A', 'E', 'E', 'B', 'A', 'E', 'B'];
const CH = { E: { lh: ['D4', 'G#4', 'B4'], b: ['E2', 'G#2', 'B2', 'C#3', 'D3', 'C#3', 'B2', 'G#2'], hit: ['E2', 'B2', 'D3', 'G#3'] },
             A: { lh: ['G3', 'C#4', 'E4'], b: ['A2', 'C#3', 'E3', 'F#3', 'G3', 'F#3', 'E3', 'C#3'], hit: ['A2', 'E3', 'G3', 'C#4'] },
             B: { lh: ['A3', 'D#4', 'F#4'], b: ['B1', 'D#2', 'F#2', 'G#2', 'A2', 'G#2', 'F#2', 'D#2'], hit: ['B1', 'F#2', 'A2', 'D#3'] } };
// a line: "note:dur" tokens; dur in beats, or l / s for the long and short of a swung pair; "/" bends up into the
// note from 70 cents below; "T" stands for the third of E, whatever this chorus makes it.
const tok = (line, sw) => line.trim().split(/\s+/).map(x => { const [n, d] = x.split(':'); return { n: n.replace('/', ''), blue: n.endsWith('/'), d: d === 'l' ? sw : d === 's' ? 1 - sw : +d }; });
const beats = line => tok(line, 0.5).reduce((a, x) => a + x.d, 0);
const BLUE_IN = [[0, -70], [0.18, 0]];
let THIRD = { note: 'G#4' };                             // set per chorus in II
const third = n => n.startsWith('T') ? { note: (THIRD.note.slice(0, -1)) + n.slice(1), ...(THIRD.bend ? { bend: THIRD.bend } : {}) } : { note: n };
function guitar(t, line, o = {}) {
  let u = 0;
  tok(line, o.sw ?? SOLO_SW).forEach((x, j) => {
    if (x.n !== 'r') { const th = third(x.n), at = t + u * B + (o.lay ? o.lay(u) * B : 0);
      S.add({ t: +at.toFixed(4), src: 'string', version: '0.8', note: th.note, len: x.d * B + 0.35, vel: (o.vel ?? 0.6) * (j === 0 ? 1.08 : 1), pan: 0.3, pos: 0.16,
              ...(th.bend ? { bend: th.bend } : x.blue ? { bend: BLUE_IN } : {}), seed: 700 + j }); }
    u += x.d;
  });
  return u;
}
function voice(t, line, o = {}) {
  let u = 0;
  tok(line, o.sw ?? SOLO_SW).forEach((x, j) => {
    if (x.n !== 'r') { const th = third(x.n);
      S.add({ t: +(t + u * B).toFixed(4), src: 'synth', patch: 'voice', note: th.note, len: x.d * B * 0.72, vel: (o.vel ?? 0.5) * (j === 0 ? 1.05 : 1), vowel: 'a', pan: -0.2,
              ...(th.bend ? { bend: th.bend } : x.blue ? { bend: BLUE_IN } : {}), seed: 900 + j }); }
    u += x.d;
  });
  return u;
}
const LYR = require('fs').existsSync(__dirname + '/lyrics.json') ? require('./lyrics.json') : {};
const SUNG = [];                                          // every sung syllable, for the video's words
function singLine(t, line, key, o = {}) {               // pass 2: one phrase, one syllable to a note, sung legato
  const notes = []; let u = 0;
  tok(line, o.sw ?? SOLO_SW).forEach(x => { if (x.n !== 'r') notes.push({ ...x, u }); u += x.d; });
  const all = LYR[key].syl, syl = o.from !== undefined ? all.slice(o.from, o.from + notes.length) : all;
  if (syl.length !== notes.length) throw new Error(`${key}: ${syl.length} syllables for ${notes.length} notes`);
  const S2 = notes.map((x, j) => { const th = third(x.n), last = j === notes.length - 1, len = x.d * B * (last ? 0.85 : 0.95);
    const bend = th.bend ? th.bend : x.blue ? BLUE_IN : [];
    SUNG.push({ t: +(t + x.u * B).toFixed(3), len: +len.toFixed(3), text: syl[j].text, key, note: th.note, line: LYR[key].text });
    return [+(x.u * B).toFixed(4), syl[j].ph, th.note, +len.toFixed(4), bend]; });
  if (want('voice')) S.add({ t: +t.toFixed(4), src: 'sing', syl: S2, vel: o.vel ?? 0.5, pan: -0.2, seed: 1300 + SUNG.length });
  return u;
}
const HONKY = pass >= 3 ? { mistune: 14, felt: 1.8 } : {};
// the harmonica: tokens hole+dir (b|d), "-50" a held bend, "^100" a scoop up from 100 cents below, "*" hands opening (wah);
// or a note name, found on the harp (plain, else bent)
function harp(t, line, o = {}) {
  if (!want('harp')) return;
  let u = 0; const toks = line.trim().split(/\s+/);
  toks.forEach((tk, j) => {
    const [h0, dd] = tk.split(':'), d = dd === 'l' ? (o.sw ?? SOLO_SW) : dd === 's' ? 1 - (o.sw ?? SOLO_SW) : +dd;
    let h = h0, mk = ''; while (h.length && '*~<>\\S'.includes(h[h.length - 1])) { mk += h[h.length - 1]; h = h.slice(0, -1); }
    if (pass < 5) mk = mk.replace(/[~<>\\S]/g, '');                 // the marks are pass 5's; earlier passes read as they were
    if (h !== 'r') {
      const wah = mk.includes('*'), hh = h, m = /^(\d+)([bd])(?:-(\d+))?(?:\^(\d+))?$/.exec(hh), len = d * B * 0.92;
      const ev = { t: +(t + u * B).toFixed(4), src: 'harp', key: 'A', len: +len.toFixed(3), vel: (o.vel ?? 0.55) * (j === 0 ? 1.05 : 1), pan: 0.12, vib: o.vib ?? 0.25, seed: 1500 + j };
      if (pass >= 5) {                                            // the player: vibrato grows in on long notes, the breath drifts, the marks
        Object.assign(ev, { version: '0.2', gain_db: 2.7, drift: 0.6, vib: len > 0.5 ? 0.55 : 0.2, vibOn: Math.min(0.35, len * 0.4), vibRate: 5.4 + 0.6 * ((j * 7) % 5) / 4 });
        const last = j === toks.filter(x => !x.startsWith('r')).length - 1 || (o.expr && j === toks.length - 1);
        if (mk.includes('>') || (o.expr && j === 0)) ev.breath = [[0, 1.35], [0.09, 0.85], [len, 0.8]];
        if (mk.includes('<')) ev.breath = [[0, 0.5], [len * 0.8, 1.15], [len, 1.0]];
        if (mk.includes('~') || (o.expr && last && len > 0.6)) { ev.warble = 0.65; ev.warbleRate = 4.6; }
        if (mk.includes('\\')) { const f0 = Math.max(0, len - 0.3); ev.breath = [...(ev.breath || [[0, 1]]), [f0, 1], [len, 0.25]]; ev._fall = f0; }
        if (mk.includes('S')) { ev.shake = 6.5; }
      }
      const chord = /^(?:\d+[bd]){2,}$/.test(hh) ? [...hh.matchAll(/(\d+)([bd])/g)] : null;
      if (chord) { ev.holes = chord.map(c => +c[1]); ev.dir = chord[0][2] === 'b' ? 'blow' : 'draw'; }
      else if (m) { ev.hole = +m[1]; ev.dir = m[2] === 'b' ? 'blow' : 'draw'; if (m[3]) ev.bend = [[0, -m[3]]]; if (m[4]) ev.bend = [[0, -m[4]], [0.12, 0]];
        if (ev.shake) { ev.holes = [ev.hole, Math.min(10, ev.hole + 1)]; delete ev.hole; }
        if (pass >= 5 && m[3] && len > 0.5) ev.bendVib = 18; }
      else { const th = third(hh); ev.note = th.note; if (th.bend) ev.bend = [[0, 0], [0.12, th.bend[th.bend.length - 1][1] - 100]], ev.note = th.note.replace('G4', 'G#4'); }
      if (ev._fall !== undefined) { const b0 = ev.bend ? ev.bend[ev.bend.length - 1][1] : 0; ev.bend = [...(ev.bend || [[0, 0]]), [ev._fall, b0], [len, b0 - 120]]; }
      delete ev._fall;
      if (wah) ev.cup = [[0, 0.9], [len * 0.6, 0.1]]; else ev.cup = [[0, 0.35]];
      S.add(ev);
    }
    u += d;
  });
}
function feet(t, beats, o = {}) { if (!(pass >= 3 && want('all'))) return; beats.forEach(b => S.add({ t: +(t + b * B).toFixed(4), src: 'stomp', vel: (o.v ?? 0.55) * (b === 0 ? 1.1 : 1), pan: -0.1, seed: 1700 + b })); }
function board(t, o = {}) {                               // a bar of washboard: a scrape on each swung off-beat, taps on 2 and 4
  if (!(pass >= 3 && want('all'))) return;
  for (let b = 0; b < 4; b++) S.add({ t: +(t + (b + BAND_SW) * B).toFixed(4), src: 'washboard', act: 'scrape', len: 0.09, rate: 75, vel: 0.42 * (o.v ?? 1), pan: 0.35, seed: 1800 + b });
  for (const b of [1, 3]) S.add({ t: +(t + b * B).toFixed(4), src: 'washboard', act: 'tap', vel: 0.5 * (o.v ?? 1), pan: 0.35, seed: 1900 + b });
}
function band(t, chord, o = {}) {                         // one bar of shuffle: boogie bass, chords on two and four
  if (!want('all')) return;
  const c = CH[chord], v = o.v ?? 1;
  for (let k = 0; k < 8; k++) S.add({ t: +(t + Math.floor(k / 2) * B + (k % 2) * B * BAND_SW).toFixed(4), src: 'piano', note: c.b[k], vel: (k % 2 ? 0.25 : 0.33) * v, len: k % 2 ? 0.22 : 0.45, pan: -0.05, ...HONKY });
  for (const beat of [1, 3]) c.lh.forEach((n, j) => S.add({ t: +(t + beat * B + 0.008 * j).toFixed(4), src: 'piano', note: n, vel: 0.21 * v, len: 0.3, pan: 0.1, ...HONKY }));
}
function hit(t, chord, o = {}) {                          // stop time: one unison hit, then nothing
  if (!want('all')) return;
  CH[chord].hit.forEach((n, j) => S.add({ t: +(t + 0.006 * j).toFixed(4), src: 'piano', note: n, vel: (o.v ?? 0.42), len: o.len ?? 0.32, pan: 0, ...HONKY }));
}
const check = (what, line, n) => { const b = beats(line); if (Math.abs(b - n) > 0.01) throw new Error(`${what} lasts ${b} beats, not ${n}`); };

let t = 0.5;
// ---------------- I. Stop time ----------------
const CALL_A = 'r:0.5 B4:0.5 E5:1 D5:l B4:s G4/:1 A4:1 G4/:1 E4:2 r:8';
const CALL_B = 'r:0.5 B4:0.5 D5:1 B4:l A4:s G4/:1 E4:1 D4:1 E4:2 r:8';
const ANSWER = 'G4/:l E4:s D4:l E4:s G4/:1 E4:4 r:1';
[CALL_A, CALL_B].forEach((l, k) => check(`call ${k}`, l, 16)); check('answer', ANSWER, 8);
for (let ch = 0; ch < 2; ch++) {
  S.mark(t, ch === 0 ? 'I. Stop time: the band hits on the one and drops out' : 'I. stop time for eight bars; the guitar answers in the silence');
  const stopBars = ch === 0 ? 4 : 8;
  FORM.forEach((c, b) => { const tb = t + b * BAR; if (b < stopBars) { hit(tb, c); feet(tb, [0, 1, 2, 3], { v: 0.45 }); } else { band(tb, c); feet(tb, [0, 2]); board(tb, { v: 0.8 }); } });
  [CALL_A, CALL_A, CALL_B].forEach((l, ln) => { const t0 = t + ln * 4 * BAR;
    if (pass >= 2) singLine(t0, l, `I.${ch + 1}.${ln < 2 ? 'A' : 'B'}`); else if (want('voice')) voice(t0, l);
    if (want('guitar') && (ch === 1 || (ln === 2 && pass < 3))) guitar(t0 + 8 * B, ANSWER, { vel: 0.5 });
    if (pass >= 3 && ch === 0) harp(t0 + 8 * B, ln === 0 ? '4d>:l 3d^100:s 2d:1 3d-50<:1.5 2d~\\:3.5 r:1' : ln === 1 ? '4dS>:l 3d^100:s 2d:1 3d-50~:1.5 2d<~:3.5 r:1' : '2d*>:1 3d-50:1 4d:1 5d:0.5 4d:0.5 3d-100~:2 2d<\\:2'); });
  t += 12 * BAR;
}
t += 2 * B;                                                // a half bar of nothing: the first seam between movements
// ---------------- II. Between the thirds ----------------
const HEAD = ['E4:1 T4:1.5 B4:0.5 D5:1', 'B4:l T4:s E4:2 r:1', 'r:1 B4:0.5 T4:0.5 B4:1 D5:1', 'E5:2 D5:l B4:s T4:1',
              'A4:1 C#5:1.5 E5:0.5 G5:1', 'E5:l C#5:s A4:2 r:1', 'T4:2 E4:1 B3:1', 'E4:3 r:1',
              'F#4:1 A4:1 B4:1 D#5:1', 'C#5:1 E5:l C#5:s A4:2', 'B4:l T4:s E4:1 T4:1 B3:1', 'B3:1 D#4:1 F#4:1 A4:1'];
HEAD.forEach((l, b) => check(`head bar ${b + 1}`, l, 4));
// pass 4: the verses (two bars each, one syllable to a note; T is this chorus's third), and the guitar's answers between
const VERSE = [[['II.1.A', 'E5:l D5:s B4:l A4:s B4:l A4:s T4:1 r:l E4:s B4:l A4:s T4:l D4:s E4:1.5'],
                ['II.1.A2', 'E5:l D5:s B4:l A4:s C#5:l B4:s A4:1 E4:l G4:s A4:1 B4:1 A4:1.5'],
                ['II.1.B', 'F#4:l A4:s B4:1 A4:l B4:s D#5:l B4:s A4:1.5 r:1.5 D4:l E4:s T4:3']],
               [['II.2.A', 'E5:1 D5:l B4:s T4:1 E4:1 B4:l A4:s B4:l A4:s T4:l D4:s E4:2'],
                ['II.2.A', 'E5:1 D5:l B4:s T4:1 E4:1 B4:l A4:s B4:l A4:s T4:l D4:s E4:2'],
                ['II.2.B', 'B4:l A4:s B4:1 D#5:1 E5:l D5:s B4:1 A4:1 r:1 D4:l E4:s T4:3']],
               [['II.3.A', 'r:0.5 B4:0.5 E5:1.5 D5:0.5 B4:1 A4:0.5 T4:1.5 D4:0.5 E4:2'],
                ['II.3.A2', 'r:1 A4:1 B4:0.5 T4:1.5 T4:1 B4:l A4:s G4:2'],
                ['II.3.B', 'r:0.5 F#4:0.5 B4:1 D#5:l B4:s A4:1.5 r:0.5 E4:0.5 A4:l B4:s A4:1 E4:0.5 T4:3']]];
VERSE.flat().forEach(([k, l]) => { const b = beats(l); if (b > (k.endsWith('B') ? 11 : 9) + 0.01) throw new Error(`${k} runs ${b} beats`); });
const ANSWERS = ['r:4', 'r:4', HEAD[2], HEAD[3], 'r:4', 'r:4', HEAD[2], HEAD[3], 'r:4', 'r:4', 'r:2.5 T4:0.5 B3:1', HEAD[11]];
const THIRDS = [['the major third, G#: 400 cents', { note: 'G#4' }], ['the minor third, G: 300 cents', { note: 'G4' }],
                ['the blue third, G bent up to 350 cents and held', { note: 'G4', bend: [[0, 0], [0.12, 50]] }]];
THIRDS.forEach(([label, th], ch) => {
  S.mark(t, `II. Between the thirds: ${label}`); THIRD = th;
  FORM.forEach((c, b) => { band(t + b * BAR, c, { v: 0.75 }); feet(t + b * BAR, [0, 2], { v: 0.45 }); board(t + b * BAR, { v: 0.6 });
    if (want('guitar')) guitar(t + b * BAR, pass >= 4 ? ANSWERS[b] : HEAD[b]); });
  if (pass >= 4) VERSE[ch].forEach(([key, line], ln) => singLine(t + 4 * ln * BAR, line, key));
  else if (pass >= 2) singLine(t + 6 * BAR, 'T4:2', ['II.major', 'II.minor', 'II.blue'][ch]);
  t += 12 * BAR;
});
t += 2 * B;
// ---------------- III. Two clocks ----------------
const RUN = { E: 'E4:l G4/:s A4:l A#4:s B4:l D5:s E5:l D5:s', A: 'A4:l C5/:s C#5:l E5:s G5:l E5:s C#5:l A4:s', B: 'B4:l D#5:s F#5:l A5:s F#5:l D#5:s B4:l A4:s' };
const RUN2 = { 1: 'B4:l A4:s G4/:l E4:s G4/:2', 7: 'E5:l D5:s B4:l G4/:s E4:2', 11: 'B3:l D#4:s F#4:l A4:s B4:2' };
S.mark(t, 'III. Two clocks: the band swings wide, the guitar narrow and laid back');
const lay = bar => u => { const x = bar + u / 4; return x <= 8 ? 0.5 * x / 8 : Math.max(0, 0.5 * (1 - (x - 8) / 3.5)); };   // beats behind the band
FORM.forEach((c, b) => { band(t + b * BAR, c); feet(t + b * BAR, [0, 2]); board(t + b * BAR); if (want('guitar')) guitar(t + b * BAR, RUN2[b] ?? RUN[c], { lay: lay(b), vel: 0.58 }); });
if (pass >= 3) { harp(t + 8 * BAR, '4dS<:2 3d-100~:2', { vel: 0.45 }); harp(t + 10 * BAR, '4d>:l 5d:s 4d:l 5d:s 4d>:l 5d:s 4d:l 5d:s 1d2d3d*<~:4', { vel: 0.5 }); }
t += 12 * BAR;
S.mark(t, 'III. and they land together');
band(t, 'E'); if (want('guitar')) guitar(t, 'E4:l G4/:s E4:3');
if (pass >= 2) singLine(t, 'r:1 E4:1 G4/:1 E4:1', 'III.tag'); else if (want('voice')) voice(t, 'r:1 G4/:1 E4:2');
t += BAR + 2 * B;
// ---------------- IV. The turnaround ----------------
THIRD = THIRDS[2][1];
const CUTS = [[12, 'IV. The turnaround: twelve bars', [...Array(12).keys()]], [8, 'IV. eight: the turnaround comes four bars early', [0, 1, 2, 3, 8, 9, 10, 11]],
              [4, 'IV. four: the cadence alone', [8, 9, 10, 11]], [2, 'IV. two: the turnaround alone', [10, 11]], [2, 'IV. two again', [10, 11]],
              [12, 'IV. the whole twelve, and the end', [...Array(12).keys()]]];
CUTS.forEach(([n, label, bars], k) => {
  S.mark(t, label);
  bars.forEach((b, j) => { const tb = t + j * BAR, last = k === CUTS.length - 1 && j === bars.length - 1;
    if (last) return;
    band(tb, FORM[b]); feet(tb, [0, 2]); board(tb); if (want('guitar')) guitar(tb, HEAD[b]); if (pass < 2 && want('voice')) voice(tb, HEAD[b], { vel: 0.38 });
    if (pass >= 3 && [2, 3, 6, 7, 11].includes(b)) harp(tb, HEAD[b], { vel: 0.5, expr: pass >= 5 }); });
  if (pass >= 2) for (const [g0, gn, key] of [[0, 2, 'IV.1'], [4, 2, 'IV.5'], [8, 3, 'IV.9']]) {   // the sung bars of the head, as many as this cut keeps
    const here = bars.map((b, j) => [b, j]).filter(([b]) => b >= g0 && b < g0 + gn && !(k === CUTS.length - 1 && b === 11));
    if (!here.length) continue;
    const from = HEAD.slice(g0, here[0][0]).reduce((a, l) => a + tok(l, SOLO_SW).filter(x => x.n !== 'r').length, 0);
    singLine(t + here[0][1] * BAR, here.map(([b]) => HEAD[b]).join(' '), key, { from });
  }
  t += n * BAR;
});
// the end, in the last bar: one hit, and the blue third bends up the last 36 cents to 5:4
t -= BAR;
S.mark(t, 'the end: the blue third bends up to 5:4');
if (want('all')) ['E2', 'B2', 'D3', 'F#3', 'G#3'].forEach((n, j) => S.add({ t: +(t + 0.01 * j).toFixed(4), src: 'piano', note: n, vel: 0.36, len: 5.5, ...HONKY }));
if (pass >= 3) { feet(t, [0], { v: 0.7 }); if (want('all')) S.add({ t: +t.toFixed(4), src: 'washboard', act: 'tap', vel: 0.6, pan: 0.35 });
  if (want('harp')) S.add({ t: +(t + 0.4).toFixed(4), src: 'harp', key: 'A', hole: 3, dir: 'draw', len: 4.4, vel: 0.5, pan: 0.12, vib: 0.4, bend: [[0, -50], [1.2, -50], [3.2, -14]], cup: [[0, 0.8], [3.2, 0.1]], seed: 1999,
    ...(pass >= 5 ? { version: '0.2', gain_db: 2.7, drift: 0.6, vib: 0.5, vibOn: 0.6, bendVib: 12, breath: [[0, 0.6], [1.2, 0.9], [3.2, 1.15], [4.4, 0.7]], warble: 0.35, warbleRate: 4.2 } : {}) }); }
if (want('guitar')) S.add({ t: +(t + 0.4).toFixed(4), src: 'string', version: '0.8', note: 'G4', len: 6, vel: 0.62, pan: 0.3, pos: 0.16, bend: [[0, 50], [1.2, 50], [3.2, 86]], seed: 777 });
if (want('voice') && pass < 2) S.add({ t: +(t + 0.4).toFixed(4), src: 'synth', patch: 'voice', note: 'G4', len: 4.2, vel: 0.36, vowel: 'a', pan: -0.2, bend: [[0, 50], [1.2, 50], [3.2, 86]], seed: 978 });
if (pass >= 2) { const END = [[0, 50], [1.2, 50], [3.2, 86]]; SUNG.push({ t: +(t + 0.4).toFixed(3), len: 4.2, text: 'home', key: 'end', note: 'G4', line: 'home' });
  if (want('voice')) S.add({ t: +(t + 0.4).toFixed(4), src: 'sing', syl: [[0, LYR.end.syl[0].ph, 'G4', 4.2, END]], vel: 0.42, pan: -0.2, seed: 1999 }); }
const outName = part === 'all' ? `pass${pass}` : `pass${pass}_${part}`;
const sc = S.write(`${outName}.score.json`, { tail: 6, ...(part !== 'all' ? { room: false } : {}) });
if (pass >= 2 && part === 'all') require('fs').writeFileSync(`${outName}.lyrics.json`, JSON.stringify(SUNG));
console.log(`Discontinuity Blues pass ${pass} (${part}): ${sc.events.length} events, length ${sc.length} s`);

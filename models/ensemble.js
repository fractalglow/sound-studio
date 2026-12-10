// A listening ensemble (2026-12-09). Colin: "Our process-visible, relational approach ... produces such different
// outputs"; and, on the slide guitar: "A sustained slide guitar note interacts with all simultaneous notes and that
// shape then interacts with subsequent notes." So: players who hear each other, and a piece written as relationships.
// Not a sound model: a performer, like slideplayer.js. It writes score events for the studio's instruments (nylon,
// cello, flute, harp) and a log of who heard whom and what each did with it. What a player hears is the others'
// notes as scheduled (pitch, time, length), not the rendered sound.
//
// Each player has a motif of its own (scale degrees and lengths in beats), a range, and an instrument. A piece is a list
// of sections, each a relationship:
//   strangers     each in its own key and its own tempo, phrases from its own motif; nobody corrects anything.
//   follow        one leads (phrases from its motif); the others echo each phrase a little later, moved into their range
//                 and a third or sixth under where it fits, their timing pulled toward the leader's and their tuning
//                 drawn toward it, phrase by phrase.
//   conversation  one speaks, the others leave space (one, the "anchor", holds a low note under whoever speaks); the next to speak answers the last phrase heard, changed (turned
//                 upside down, moved, its rhythm changed), a question ending away from home and an answer ending on it.
//   argument      each answers what it heard by contradicting it: upside down, faster, louder, starting before the other
//                 has finished; timing pushed apart, not pulled together; the tuning pressed sharp.
//   agreement     the timing pulls together harder and harder; each phrase settles in tune by ear; the phrases become
//                 harmony (each player a voice of the same chords), then one line in unison, built from a fragment of
//                 each player's own motif; then one chord.
// Listening, as mechanisms:
//   timing   each player's offset from the written time moves note group by note group as in Wing et al. 2014's
//            correction model: o_j <- o_j - sum_k alpha_jk (o_j - o_k) + e_j, alpha_jk the weight with which j hears k
//            (0 for strangers; 0.5 toward the leader; 0.15 in conversation; -0.08 in argument, pushing apart; rising
//            from 0.15 to 0.35 in agreement); e_j ~ N(0, sd), sd 25 ms for strangers falling to 8 ms in agreement.
//   pitch    "by ear": a phrase's tuning (cents) is set where its notes beat least against what the others are
//            sounding at the same moments (Sethares' roughness, as in slideplayer.js), within 25 cents of where it
//            was; strangers keep the tuning they came with (each instrument a few cents from the others); followers
//            move halfway toward the leader each phrase; in argument it is pressed 6 to 12 cents sharp.
//   memory   each player remembers the last phrase it heard from each other player, as scale degrees.
// All the weights, sizes and spreads are choices; what they produce is measured (bench/ensemble/).
const _EN_RF = typeof spRough !== 'undefined' ? { spRough } : require('./slideplayer.js');
const _EN_HP = typeof harpFind !== 'undefined' ? { harpFind, harpHole, HARP_KEYS } : require('./harmonica.js');
const EN_MODES = { ionian: [0, 2, 4, 5, 7, 9, 11], dorian: [0, 2, 3, 5, 7, 9, 10], aeolian: [0, 2, 3, 5, 7, 8, 10], lydian: [0, 2, 4, 6, 7, 9, 11], mixolydian: [0, 2, 4, 5, 7, 9, 10] };
const EN_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const enMidi = n => { const m = /^([A-G])(#|b)?(-?\d)$/.exec(n); return 12 * (+m[3] + 1) + { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0); };
const enName = m => EN_NAMES[((m % 12) + 12) % 12] + (Math.floor(m / 12) - 1);
const enHz = (m, c = 0) => 440 * 2 ** ((m - 69 + c / 100) / 12);
function enRng(seed) { let s = (seed * 69069 + 12345) % 2147483647 || 1; const u = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  return { u, g: () => Math.sqrt(-2 * Math.log(u() + 1e-12)) * Math.cos(2 * Math.PI * u()), pick: a => a[Math.floor(u() * a.length)] }; }
// a phrase: [{d: degree, b: beats}]; to pitches in a key, fitted into a range by octaves
function enPitches(ph, key, lo, hi) {
  const tonic = enMidi(key.tonic), sc = EN_MODES[key.mode];
  let ms = ph.map(n => tonic + sc[((n.d % 7) + 7) % 7] + 12 * Math.floor(n.d / 7));
  const mid = (enMidi(lo) + enMidi(hi)) / 2, avg = ms.reduce((a, b) => a + b, 0) / ms.length;
  let sh = 12 * Math.round((mid - avg) / 12); ms = ms.map(m => m + sh);
  while (Math.max(...ms) > enMidi(hi)) ms = ms.map(m => m - 12);
  while (Math.min(...ms) < enMidi(lo)) ms = ms.map(m => m + 12);
  return ms;
}
const T = {   // what a player can do to a phrase it heard
  same: p => p.map(n => ({ ...n })),
  move: (p, k) => p.map(n => ({ ...n, d: n.d + k })),
  invert: p => p.map(n => ({ ...n, d: 2 * p[0].d - n.d })),
  backward: p => [...p].reverse().map(n => ({ ...n })),
  faster: p => p.map(n => ({ ...n, b: Math.max(0.25, n.b / 2) })),
  slower: p => p.map(n => ({ ...n, b: n.b * 2 })),
  home: (p, target) => { const q = p.map(n => ({ ...n })); const last = q[q.length - 1].d; const tgt = target + 7 * Math.round((last - target) / 7);
    if (last !== tgt) { const st = tgt > last ? 1 : -1; for (let d = last + st; st > 0 ? d <= tgt : d >= tgt; d += st) q.push({ d, b: d === tgt ? 2 : 0.5 }); } else q[q.length - 1].b = Math.max(q[q.length - 1].b, 2); return q; },
};
// a phrase heard, then changed, is fitted back to a speakable length: 3 to 8 beats, no note under a sixteenth, onto a
// sixteenth grid (bench pass 1: answers built on answers doubled or halved each time; outtake ensemble 001)
function enFit(ph, lo = 3, hi = 8) {
  let q = ph.slice(0, 8).map(n => ({ ...n })), tot = q.reduce((a, n) => a + n.b, 0);
  const k = tot > hi ? hi / tot : tot < lo ? lo / tot : 1;
  return q.map(n => ({ ...n, b: Math.max(0.25, Math.round(n.b * k * 4) / 4) }));
}
function ensemble(o) {
  const P = o.players, n = P.length, R = P.map((p, j) => enRng((o.seed ?? 1) * 101 + j * 17));
  const events = [], log = [], sounding = [];     // sounding: {t0, t1, hz, j}: what has been scheduled, for the ears
  const tune = P.map((p, j) => p.tune ?? 0), off = P.map(() => 0), heard = P.map(() => P.map(() => null));
  // levels set by measuring each player alone, dry, while it plays (K-weighted): at nylon 0, cello 5, flute 2, harp -2.3 the
  // cello sat 4 to 12 dB under the others and the harmonica 1 to 2 dB over (bench, listening pass 1). A choice, from the measure.
  const gain = { nylon: 0, cello: 11, flute: 3.5, harp: -5 };
  const roughAt = (j, t0, t1, hzs) => {         // what player j's notes would beat against, from the others, in [t0, t1]
    const oth = sounding.filter(s => s.j !== j && s.t0 < t1 && s.t1 > t0); if (!oth.length) return 0;
    const parts = []; for (const s of oth) for (let k = 1; k <= 6; k++) parts.push([s.hz * k, 1 / k]);
    let r = 0; for (const hz of hzs) { const mine = []; for (let k = 1; k <= 6; k++) mine.push([hz * k, 1 / k]); r += _EN_RF.spRough(mine, parts); } return r;
  };
  const play = (j, t0, ph, key, spb, rel, what, from, extra = {}) => {   // schedule one phrase by player j, starting t0 (s)
    const p = P[j]; let t = t0, cents = tune[j];
    // a harmonica's notes are where its key puts its reeds: a two-octave span from hole 1's blow (C4 on a C harp), so on a
    // harp in F# the lowest is F#4 (pass 1 asked an F# harp for F4; outtake ensemble 002)
    const hk = _EN_HP.HARP_KEYS[key.harp ?? p.harpKey ?? 'C'] ?? 0;
    const ms = p.inst === 'harp' ? enPitches(ph, key, enName(60 + hk), enName(84 + hk)) : enPitches(ph, key, p.lo, p.hi);
    // the ear: where this phrase beats least against what sounds with it, near where the player's tuning is now
    if (rel.byEar) { let best = cents, bc = Infinity; const t1 = t0 + ph.reduce((a, q) => a + q.b, 0) * spb;
      for (let c = cents - 25; c <= cents + 25; c += 2.5) { const r = roughAt(j, t0, t1, ms.map(m => enHz(m, c))) + 0.002 * (c - cents) ** 2 / 25; if (r < bc) { bc = r; best = c; } }
      cents = best; tune[j] = best; }
    if (rel.sharp) cents += rel.sharp;
    const vel = (p.vel ?? 0.5) * (rel.loud ?? 1) * (extra.vel ?? 1), g = (gain[p.inst] ?? 0) + (p.gain_db ?? 0) + (rel.name === 'argument' && p.inst === 'cello' ? 4 : 0);   // a bowed string's short, hard strokes speak less than its long ones: in the argument the cello was 12 dB under the guitar
    const notes = ph.map((q, k) => ({ m: ms[k], b: q.b }));
    if (p.inst === 'cello' || p.inst === 'flute') {
      events.push({ t: +t.toFixed(4), src: p.inst, bpm: +(60 / spb).toFixed(2), notes: notes.map(x => `${enName(x.m)}:${+x.b.toFixed(3)}`).join(' '), cents: +cents.toFixed(1), vel: +vel.toFixed(3), pan: p.pan, gain_db: g, vib: p.inst === 'cello' ? 9 : undefined, breath: p.inst === 'flute' ? 0.12 : undefined, player: p.name });
      for (const x of notes) { sounding.push({ t0: t, t1: t + x.b * spb, hz: enHz(x.m, cents), j }); t += x.b * spb; }
    } else for (const x of notes) {
      const len = x.b * spb * (p.inst === 'nylon' ? 1.6 : 0.95);
      let c = cents;
      if (p.inst === 'harp') {
        // a harmonica's reeds are fixed: it can only be pulled flat, and only on a hole whose reed bends, and only as far as
        // that hole allows. Where the ear asks for more it gets what the hole gives; sharp it cannot go at all (pass 1
        // bent every note by its tuning and 24 were held at the hole's limit; outtake ensemble 002)
        const hkey = key.harp ?? p.harpKey ?? 'C', f = _EN_HP.harpFind(hkey, enName(x.m)), H = f ? _EN_HP.harpHole(hkey, f.hole, f.dir) : null;
        const room = H ? Math.min(0, H.floor - f.cents) : 0;          // how much further this note can still be bent
        c = cents < -3 && room < -3 ? Math.max(cents, room + 2) : 0;
        events.push({ t: +t.toFixed(4), src: 'harp', key: hkey, note: enName(x.m), len: +len.toFixed(3), vel: +vel.toFixed(3), pan: p.pan, gain_db: g, ...(c < 0 ? { bend: [[0, +c.toFixed(1)]] } : {}), player: p.name });
      } else events.push({ t: +t.toFixed(4), src: 'nylon', note: enName(x.m), cents: +cents.toFixed(1), len: +len.toFixed(3), vel: +(vel * (0.92 + 0.16 * R[j].u())).toFixed(3), pan: p.pan, gain_db: g, guitar: p.guitar ?? 'g1', touch: 'both', player: p.name });
      sounding.push({ t0: t, t1: t + x.b * spb, hz: enHz(x.m, c), j }); t += x.b * spb;
    }
    for (let k = 0; k < n; k++) if (k !== j) heard[k][j] = ph;     // everyone hears it
    log.push({ t: +t0.toFixed(3), end: +t.toFixed(3), player: p.name, rel: rel.name, what, from: from == null ? null : P[from].name, cents: +cents.toFixed(1), notes: notes.map(x => enName(x.m)) });
    return t;
  };
  // the timing: offsets move by the correction model, once per phrase-start, with the section's weights
  const step = (rel, A) => { const nw = off.map((x, j) => { let c = 0; for (let k = 0; k < n; k++) if (k !== j) c += A[j][k] * (x - off[k]); return x - c + rel.sd * R[j].g(); }); for (let j = 0; j < n; j++) off[j] = Math.max(-0.12, Math.min(0.12, nw[j])); };
  const Aof = (rel, leader) => P.map((_, j) => P.map((_, k) => j === k ? 0 : rel.name === 'follow' ? (k === leader ? 0.5 : 0) : rel.alpha));
  let t = o.start ?? 0.5;
  for (const S of o.sections) {
    const t0 = t, end = t0 + S.seconds, key = S.key, spb = 60 / S.bpm, L = S.leader ?? 0, rng = R[L];
    const rel = { name: S.rel, sd: { strangers: 0.025, follow: 0.015, conversation: 0.012, argument: 0.02, agreement: 0.008 }[S.rel], alpha: { strangers: 0, conversation: 0.15, argument: -0.08, agreement: 0.25 }[S.rel] ?? 0,
      byEar: ['follow', 'conversation', 'agreement'].includes(S.rel), sharp: S.rel === 'argument' ? 6 + 6 * rng.u() : 0, loud: S.rel === 'argument' ? 1.25 : S.rel === 'conversation' ? 1.05 : 1 };
    log.push({ t: +t0.toFixed(3), section: S.name, rel: S.rel, listening: Aof(rel, L).map(r => r.map(x => +x.toFixed(2))) });
    if (S.rel === 'strangers') {
      P.forEach((p, j) => { const k = S.keys[j], sp = 60 / (S.bpm * S.tempo[j]); let u = t0 + j * 2.2 + 1.5 * R[j].u();
        while (u < end - 4) { let ph = T.same(p.motif); const r = R[j].u(); ph = enFit(r < 0.3 ? T.move(ph, R[j].pick([-2, 2, 3])) : r < 0.5 ? T.invert(ph) : r < 0.65 ? T.slower(ph) : ph, 2, 8);
          u = play(j, u + 0.025 * R[j].g(), ph, k, sp, rel, 'its own', null) + sp * (2 + 4 * R[j].u()); } });
    } else if (S.rel === 'follow') {
      let u = t0; let k = 0;
      while (u < end - 6) { step(rel, Aof(rel, L)); const ph = k % 3 === 2 ? T.move(T.same(P[L].motif), 2) : k % 3 === 1 ? T.invert(P[L].motif) : T.same(P[L].motif);
        const uEnd = play(L, u + off[L], ph, key, spb, rel, 'leads', null);
        P.forEach((p, j) => { if (j === L) return; tune[j] += 0.5 * (tune[L] - tune[j]);   // drawn toward the leader's tuning
          const lag = (1 + (j % 2)) * spb, shift = j % 2 ? -2 : -5;                       // a third or a sixth under, a beat or two behind
          play(j, u + lag + off[j], T.move(ph, shift), key, spb, rel, 'echoes', L, { vel: 0.8 }); });
        u = uEnd + spb * 3; k++; }
    } else if (S.rel === 'conversation') {
      let u = t0, who = L, last = P[L].motif, k = 0;
      while (u < end - 5) { step(rel, Aof(rel, L));
        const r = R[who].u(), ans = k === 0 ? T.same(last) : r < 0.35 ? T.invert(last) : r < 0.6 ? T.move(last, R[who].pick([-3, -2, 2, 3])) : r < 0.8 ? T.backward(last) : T.slower(last);
        const ph = enFit(T.home(enFit(ans, 2, 6), k % 2 ? 0 : 4));                           // a question ends away from home; an answer on it
        const prev = k ? log.filter(l => l.player && l.rel === 'conversation').at(-1) : null;
        const ue = play(who, u + off[who], ph, key, spb, rel, k ? 'answers' : 'begins', prev ? P.findIndex(p => p.name === prev.player) : null);
        const A = S.anchor;                                                                     // the anchor holds a low note under whoever speaks
        if (A !== undefined && A !== who) play(A, u + off[A] + 0.05, [{ d: k % 2 ? 4 : 0, b: (ue - u) / spb }], key, spb, rel, 'holds a note under', who, { vel: 0.55 });
        u = ue + spb * (1 + R[who].u());
        last = ph; const nx = [...Array(n).keys()].filter(x => x !== who); who = nx[Math.floor(R[who].u() * nx.length)]; k++; }
    } else if (S.rel === 'argument') {
      let u = t0, who = L, last = P[L].motif;
      while (u < end - 3) { step(rel, Aof(rel, L));
        const ph = enFit(T.faster(T.move(T.invert(enFit(last, 2, 4)), R[who].pick([1, -1, 3, -3]))), 1.5, 3);
        const uEnd = play(who, u + off[who], ph, S.keys ? S.keys[who] : key, spb, rel, 'contradicts', null);
        const nx = [...Array(n).keys()].filter(x => x !== who), nw = nx[Math.floor(R[who].u() * nx.length)];
        log[log.length - 1].from = P[(who + n - 1) % n].name;
        u = u + (uEnd - u) * (0.45 + 0.3 * R[who].u());                                         // the next one starts before this one ends
        last = ph; who = nw; }
    } else if (S.rel === 'agreement') {
      // harmony first: each player a voice of the same chords, the timing tightening; then the line in unison; then a chord
      const chords = S.chords, hb = S.chordBeats ?? 6; let u = t0;
      chords.forEach((ch, c) => { rel.alpha = 0.15 + 0.2 * (c / Math.max(1, chords.length - 1)); rel.sd = 0.02 - 0.012 * (c / Math.max(1, chords.length - 1)); step(rel, Aof(rel, L));
        P.forEach((p, j) => { const deg = ch[j % ch.length], ph = [{ d: deg, b: hb / 2 }, { d: deg + (j === 0 ? 1 : 0), b: hb / 4 }, { d: deg, b: hb / 4 }];
          play(j, u + off[j], ph, key, spb, rel, 'joins the chord', null, { vel: 0.85 }); });
        u += hb * spb; });
      const line = S.line ?? P.flatMap((p, j) => p.motif.slice(0, 3).map(q => ({ ...q })));       // a fragment of each player's motif
      rel.alpha = 0.35; rel.sd = 0.006; u += spb;
      step(rel, Aof(rel, L)); P.forEach((p, j) => play(j, u + off[j], line, key, spb, rel, 'in unison', null, { vel: 0.95 }));
      u += line.reduce((a, q) => a + q.b, 0) * spb;
      step(rel, Aof(rel, L)); P.forEach((p, j) => play(j, u + off[j] + j * 0.04, [{ d: S.last[j % S.last.length], b: S.lastBeats ?? 8 }], key, spb, rel, 'the last chord', null, { vel: 0.8 }));
      t = u + (S.lastBeats ?? 8) * spb + 2; continue;
    }
    t = end;
  }
  return { events, log, end: t };
}
if (typeof module !== 'undefined') module.exports = { ensemble, enFit, enPitches, enName, enMidi, EN_MODES, T };

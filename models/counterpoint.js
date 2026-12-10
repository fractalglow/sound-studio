// The counterpoint ensemble (2026-12-10). After Consideration experiment 1 (experiments/consideration): in the listening
// ensemble one weight pulled a player's timing and its material together, so no rule kept both a shared pulse and
// independent lines. Here the two are separate, as in counterpoint: listening pulls timing together (presence a budget of
// 1 shared over the others, times perception) and never pulls material; each player chooses its own next note by its own
// line, its harmony and what it hears, and what it hears tells it where NOT to go (no parallel fifths or octaves, no
// doubling, contrary motion welcome). Relations a movement can ask for:
//   follow     every player doubles the leader at its nearest octave, in the leader's rhythm (one observer repeated)
//   lines      counterpoint: each its own line, its own rhythm, one pulse
//   steer      counterpoint while one player (the steerer) listens perfectly and the others are pulled toward it:
//              their identity weight falls and a pull toward the steerer's pitch and rhythm rises (s from 0 to 1)
//   testimony  the steerer silent; one player at a time plays again what it played in the movement named, its own
//              line, while the others listen to it and hold long notes under it
// Pitches are the white keys (C major and its modes), which every player here can play, the harmonica on a C harp.
// usage: const { counterpoint } = require('./counterpoint.js'); counterpoint({players, movements, seed}) -> {events, log, end}
const _CP_RF = typeof spRough !== 'undefined' ? { spRough } : require('./slideplayer.js');
const CP_WHITE = [0, 2, 4, 5, 7, 9, 11], CP_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const cpMidi = n => { const m = /^([A-G])(#|b)?(-?\d)$/.exec(n); return 12 * (+m[3] + 1) + { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0); };
const cpName = m => CP_NAMES[((m % 12) + 12) % 12] + (Math.floor(m / 12) - 1);
const cpHz = m => 440 * 2 ** ((m - 69) / 12);
const cpWhite = (lo, hi) => { const a = []; for (let m = lo; m <= hi; m++) if (CP_WHITE.includes(((m % 12) + 12) % 12)) a.push(m); return a; };
const cpStep = (a, b) => { const lo = Math.min(a, b), hi = Math.max(a, b); let s = 0; for (let m = lo + 1; m <= hi; m++) if (CP_WHITE.includes(m % 12)) s++; return b >= a ? s : -s; };  // scale steps from a to b
function cpRng(seed) { let s = (seed * 69069 + 12345) % 2147483647 || 1; const u = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  return { u, g: () => Math.sqrt(-2 * Math.log(u() + 1e-12)) * Math.cos(2 * Math.PI * u()), pick: a => a[Math.floor(u() * a.length)] }; }
// a chord: the triad on scale degree d of the mode whose tonic is the white key `tonic` (pitch classes)
const cpChord = (tonic, d) => { const t = CP_WHITE.indexOf(cpMidi(tonic + '4') % 12); return [0, 2, 4].map(k => CP_WHITE[(t + d + k) % 7]); };

function counterpoint(o) {
  const P = o.players, n = P.length, R = P.map((_, j) => cpRng((o.seed ?? 1) * 1009 + j * 7919));
  const events = [], log = [], lines = P.map(() => []);      // lines[j]: {b (absolute beat), len, m, t (s), mv}
  const gain = { nylon: 0, cello: 11, flute: 3.5, harp: -5, organ: 0 };   // from the listening piece's balance bench
  let T = o.start ?? 0.5, beat0 = 0;                          // seconds and beats at the movement's start
  const off = P.map(() => 0);                                 // each player's timing offset, ms
  const recall = {};                                          // what each player played in a movement, for testimony
  for (const M of o.movements) {
    const spb = 60 / M.bpm, beats = M.bars * 4, active = M.players ?? P.map((_, j) => j);
    const chordAt = b => cpChord(M.tonic, M.chords[Math.min(M.chords.length - 1, Math.floor(b / 4))]);
    const steerer = M.steerer, sAt = b => M.rel === 'steer' ? Math.max(0, Math.min(1, (b / beats - (M.steerFrom ?? 0.15)) / ((M.steerTo ?? 0.85) - (M.steerFrom ?? 0.15)))) : 0;
    const tOf = b => T + b * spb;                              // this movement's beats in seconds (before the ritard)
    const rit = b => { const r = M.rit ?? 0, x = Math.max(0, b - (beats - 4)) / 4; return r * x * x * 2 * spb; };   // a ritard over the last bar
    const mv = log.length; log.push({ movement: M.name, rel: M.rel, t: T, bpm: M.bpm, bars: M.bars });
    // presence: whom each listens to for timing (a budget of 1)
    const pres = P.map((_, j) => P.map((_, k) => (k === j || !active.includes(k)) ? 0 : (M.rel === 'follow' ? (k === M.leader ? 1 : 0) : 1)));
    pres.forEach(r => { const s = r.reduce((a, x) => a + x, 0) || 1; r.forEach((x, k) => r[k] = x / s); });
    const cur = P.map(() => null), next = P.map(() => 0), pos = P.map(() => 0), lastBar = P.map(() => -1);
    let testIdx = 0;
    // who plays what when: testimony runs one witness at a time
    const testimony = M.rel === 'testimony' ? M.witnesses.map((w, i) => ({ w, b0: i * M.barsEach * 4, b1: (i + 1) * M.barsEach * 4 })) : null;
    const order = [M.leader, steerer].filter(x => x != null && active.includes(x)).concat(active.filter(x => x !== M.leader && x !== steerer));   // the leader and the steerer choose first
    for (let b = 0; b < beats; b = +(b + 0.25).toFixed(2)) {
      for (const j of order) {
        if (b < next[j] - 1e-9) continue;
        const p = P[j], s = sAt(b), isSteered = M.rel === 'steer' && j !== steerer;
        // timing: once a bar, each player moves its offset toward those it hears (presence x perception), plus its own noise
        const bar = Math.floor(b / 4);
        if (bar !== lastBar[j]) { lastBar[j] = bar; let pull = 0;
          for (const k of active) if (k !== j && pres[j][k]) { const pe = Math.exp(-Math.abs(off[j] - off[k]) / 80); pull += pres[j][k] * pe * (off[j] - off[k]); }
          off[j] = off[j] - 0.5 * pull + (p.timingSd ?? 12) * R[j].g() * (M.timingScale ?? 1); }
        // rhythm: the player's own cycle, or the leader's (follow), or the steerer's as the pull grows
        let dur, m;
        const tw = testimony && testimony.find(x => b >= x.b0 && b < x.b1);
        if (tw && tw.w === j) {                                  // the witness: its own line again, as it was
          const mine = recall[M.from][j]; const q = mine[pos[j] % mine.length]; pos[j]++;
          m = q.m; dur = Math.min(q.len, tw.b1 - b);
        } else {
          const rh = (M.rel === 'follow' && j !== M.leader) ? null : (isSteered && s > 0.55 ? P[steerer].rhythm[M.name] ?? P[steerer].rhythm.default : tw ? [4] : (p.rhythm[M.name] ?? p.rhythm.default));
          if (rh) { dur = rh[pos[j] % rh.length]; pos[j]++; }
          else { const L = cur[M.leader]; dur = L ? Math.max(0.25, L.b + L.len - b) : 1; }
          dur = Math.min(dur, beats - b);
          // the note: the cheapest of the player's white keys near its last note
          const prev = cur[j] ? cur[j].m : (p.home ?? Math.round((cpMidi(p.lo) + cpMidi(p.hi)) / 2));
          const cands = cpWhite(cpMidi(p.lo), cpMidi(p.hi)).filter(c => Math.abs(c - prev) <= (p.inst === 'cello' ? 12 : 9));
          const ch = chordAt(b), strong = (b % 2) === 0;
          const sounding = active.filter(k => k !== j && cur[k] && cur[k].b <= b && cur[k].b + cur[k].len > b).map(k => ({ k, m: cur[k].m, prev: cur[k].pm }));
          const want = p.motif[pos[j] % p.motif.length];         // its own line: the next step of its motif
          let best = null, bc = Infinity;
          for (const c of cands) {
            let cost = 0; const pc = ((c % 12) + 12) % 12, st = cpStep(prev, c);
            if (M.rel === 'follow' && j !== M.leader) { const L = cur[M.leader]; if (L) { const d = Math.abs(((c - L.m) % 12 + 12) % 12); cost += 10 * Math.min(d, 12 - d) + 0.05 * Math.abs(c - prev); } }
            else {
              cost += ch.includes(pc) ? 0 : (strong ? 2.2 : (Math.abs(st) === 1 ? 0.3 : 1.2));      // harmony
              cost += 0.12 * Math.max(0, Math.abs(c - prev) - 2) + (Math.abs(c - prev) > 7 ? 0.6 : 0);  // a singable line
              const idW = isSteered ? (1 - 0.9 * s) : 1;
              cost += idW * 0.7 * Math.abs(st - want);                                                 // its own motif
              cost += (c === prev ? 0.5 : 0) + 0.04 * Math.abs(c - (p.home ?? c));                   // a line that moves, and stays in its own register
              for (const x of sounding) {
                const w = isSteered && x.k === steerer ? 0 : 1;            // a steered player stops guarding against the steerer
                const iv = (((c - x.m) % 12) + 12) % 12;
                if (iv === 0) cost += w * (M.rel === 'follow' ? 0 : 1.3);  // doubling: two lines become one
                if (x.prev != null && cur[j]) { const ivp = (((prev - x.prev) % 12) + 12) % 12, same = Math.sign(c - prev) === Math.sign(x.m - x.prev) && c !== prev;
                  if (same && (iv === 0 || iv === 7) && ivp === iv) cost += w * 3;                   // parallel octaves and fifths
                  if (Math.sign(c - prev) === -Math.sign(x.m - x.prev) && c !== prev) cost -= w * 0.25; }  // contrary motion
                const parts = k => { const a = []; for (let h = 1; h <= 6; h++) a.push([cpHz(k) * h, 1 / h]); return a; };
                cost += w * 1.5 * _CP_RF.spRough(parts(c), parts(x.m));                                // what it would beat against
              }
              if (isSteered && cur[steerer]) { const S = cur[steerer], d = Math.abs(((c - S.m) % 12 + 12) % 12);
                cost += s * 4 * Math.min(d, 12 - d) / 6;                                                // the pull: toward the steerer's note
                if (S.pm != null) cost += s * 0.8 * Math.abs(st - cpStep(S.pm, S.m)); }               // and its motion
            }
            cost += 0.15 * R[j].u();
            if (cost < bc) { bc = cost; best = c; }
          }
          m = best;
        }
        if (dur <= 0) { next[j] = beats; continue; }
        const pm = cur[j] ? cur[j].m : null;
        cur[j] = { b, len: dur, m, pm }; next[j] = b + dur;
        const t = tOf(b) + rit(b) + off[j] / 1000, len = (tOf(b + dur) + rit(b + dur)) - (tOf(b) + rit(b));
        const quiet = tw && tw.w !== j;                           // under a witness the others hold quietly
        lines[j].push({ b: beat0 + b, len: dur, m, t, sec: len, mv: M.name, off: +off[j].toFixed(1), vel: (p.vel ?? 0.5) * (quiet ? 0.45 : 1) * (M.loud ?? 1) * (M.rel === 'follow' && j !== M.leader ? 0.8 : 1), witness: !!(tw && tw.w === j) });
      }
    }
    recall[M.name] = P.map((_, j) => lines[j].filter(q => q.mv === M.name).map(q => ({ m: q.m, len: q.len })));
    const endT = tOf(beats) + rit(beats); log[mv].end = endT;
    if (testimony) log[mv].witnesses = testimony.map(x => ({ player: P[x.w].name, t: tOf(x.b0), end: tOf(x.b1) }));
    T = endT + (M.pause ?? 0); beat0 += beats;
  }
  // the score: cello and flute as phrases of joined notes (one per run of notes without a gap), the rest note by note
  for (let j = 0; j < n; j++) {
    const p = P[j], g = (gain[p.inst] ?? 0) + (p.gain_db ?? 0), L = lines[j];
    if (p.inst === 'cello' || p.inst === 'flute') {
      let run = [];
      const flush = () => { if (!run.length) return; const t0 = run[0].t, sec = run.reduce((a, q) => a + q.sec, 0), bpm = 60;
        events.push({ t: +t0.toFixed(4), src: p.inst, bpm, notes: run.map(q => `${cpName(q.m)}:${+(q.sec).toFixed(3)}`).join(' '), cents: 0,
          vel: +(run.reduce((a, q) => a + q.vel, 0) / run.length).toFixed(3), pan: p.pan, gain_db: g, vib: p.inst === 'cello' ? 9 : undefined, breath: p.inst === 'flute' ? 0.12 : undefined, player: p.name });
        run = []; };
      for (const q of L) { const last = run[run.length - 1];
        if (last && (Math.abs(last.t + last.sec - q.t) > 0.08 || last.mv !== q.mv || run.length >= 12 || Math.abs(last.vel - q.vel) > 0.1)) flush();
        run.push(q); }
      flush();
    } else for (const q of L) {
      if (p.inst === 'harp') events.push({ t: +q.t.toFixed(4), src: 'harp', key: 'C', note: cpName(q.m), len: +(q.sec * 0.95).toFixed(3), vel: +q.vel.toFixed(3), pan: p.pan, gain_db: g, player: p.name });
      else if (p.inst === 'organ') events.push({ t: +q.t.toFixed(4), src: 'organ', notes: [cpName(q.m)], len: +(q.sec * 0.97).toFixed(3), drawbars: p.drawbars ?? '006800000', gain: +(p.organGain ?? 0.35) * q.vel / (p.vel ?? 0.5), pan: p.pan, player: p.name });
      else events.push({ t: +q.t.toFixed(4), src: 'nylon', note: cpName(q.m), cents: 0, len: +(q.sec * 1.6).toFixed(3), vel: +(q.vel * (0.92 + 0.16 * R[j].u())).toFixed(3), pan: p.pan, gain_db: g, guitar: p.guitar ?? 'g1', touch: 'both', player: p.name });
    }
  }
  events.sort((a, b) => a.t - b.t);
  return { events, log, lines, end: T };
}
if (typeof module !== 'undefined') module.exports = { counterpoint, cpName, cpMidi, cpStep, cpChord };

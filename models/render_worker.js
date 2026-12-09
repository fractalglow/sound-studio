// Renders a score away from the page, so the page stays awake while it works. Same models, same answer.
importScripts('string.js', 'sources.js', 'synth.js', 'gurdy.js', 'room.js', 'piano.js', 'cello.js', 'flute.js', 'syrinx.js', 'singer.js', 'harmonica.js', 'percussion.js', 'organ.js', 'nylon.js', 'score.js');
onmessage = e => {
  const { id, score, sr, opts } = e.data;
  try { const r = renderScore(score, sr, opts); postMessage({ id, L: r.L, R: r.R, sr: r.sr, said: r.said }, [r.L.buffer, r.R.buffer]); }
  catch (err) { postMessage({ id, error: String((err && err.message) || err) }); }
};

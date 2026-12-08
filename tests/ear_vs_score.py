"""How much of a score did the ear hear? usage: ear_vs_score.py score.json music.json [window_s]
For each window: piano/string notes written (onsets), how many the ear found (same pitch class, onset within 0.12 s),
and how many heard onsets match nothing written (wrong notes)."""
import json, sys, numpy as np
sys.path.insert(0, '/home/claude/soundstudio/pieces'); 
NAMES = ['C','C#','D','D#','E','F','F#','G','G#','A','A#','B']; FL = {'Db':'C#','Eb':'D#','Gb':'F#','Ab':'G#','Bb':'A#'}
def pc(n):
    import re; m = re.match(r'([A-G][b#]?)(-?\d)', n); p = FL.get(m.group(1), m.group(1)); return NAMES.index(p)
sc = json.load(open(sys.argv[1])); mu = json.load(open(sys.argv[2])); W = float(sys.argv[3]) if len(sys.argv) > 3 else 30
wr = [(e['t'], pc(e['note'])) for e in sc['events'] if e['src'] in ('piano', 'string', 'synth') and e.get('note')]
hd = [(e['t'], e['midi'] % 12) for e in mu['sounds_list'] if not e['faint']]
T = sc['length']
print(f"{'window':>9} {'written':>8} {'found':>6} {'recall':>7} {'heard':>6} {'wrong':>6}")
tot = [0, 0, 0, 0]
for a in np.arange(0, T, W):
    w = [x for x in wr if a <= x[0] < a + W]; h = [x for x in hd if a <= x[0] < a + W]
    found = sum(any(abs(t - u) < 0.12 and p == q for u, q in h) for t, p in w)
    wrong = sum(not any(abs(t - u) < 0.12 and p == q for u, q in wr) for t, p in h)
    tot = [tot[0] + len(w), tot[1] + found, tot[2] + len(h), tot[3] + wrong]
    print(f"{a:5.0f}-{a+W:<4.0f} {len(w):8d} {found:6d} {found/max(len(w),1):7.0%} {len(h):6d} {wrong:6d}")
print(f"all: {tot[1]}/{tot[0]} written notes found ({tot[1]/max(tot[0],1):.0%}); {tot[3]}/{tot[2]} heard onsets match nothing written")

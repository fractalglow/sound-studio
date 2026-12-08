"""journey.py: two measurements for a piece that travels. usage: python3 journey.py piece.wav out_prefix "t0,t1,..." [shape, e.g. ++-+]
1. The key in each stretch between the given times, by the ear's own key finder on the sounds that start there.
2. Contour returns: every run of five notes, in any line the ear heard, whose steps go up, up, down, up (the shape,
   whatever the sizes), with the size of each step in semitones. A shape kept while its sizes change is what a
   topologist would call the same thing; a musician would call it the same motif, stretched. Measurements only."""
import sys, json, numpy as np
import read_music as rm

def _midi(n):
    p, o = (n[:2], n[2:]) if len(n) > 2 and n[1] == '#' else (n[:1], n[1:])
    return 12 * (int(o) + 1) + rm.PC.index(p)

def run(path, prefix, cuts, shape='++-+'):
    dur, sounds, _ = rm.listen(path, prefix)
    d = json.load(open(prefix + '.music.json')) if __import__('os').path.exists(prefix + '.music.json') else rm.analyse(path, prefix)
    cuts = [float(c) for c in cuts.split(',')] + [dur]
    out = ['JOURNEY: ' + path.split('/')[-1], 'Measurements only.', '', 'Key in each stretch (the ear\'s key finder on the sounds that start in it):']
    keys = []
    for a, b in zip(cuts, cuts[1:]):
        h = np.zeros(12)
        for s in sounds:
            if a <= s['t'] < b and not s.get('faint'): h[s['midi'] % 12] += 10 ** (s['db'] / 20) * min(s['dur'], 2)
        k = rm.key_of(h)
        txt = f"{rm.PC[k[0][1]]} {k[0][2]} (r = {k[0][0]:.2f}), next {rm.PC[k[1][1]]} {k[1][2]} ({k[1][0]:.2f})" if k else 'no key'
        keys.append({'from': a, 'to': b, 'key': txt}); out.append(f"  {int(a // 60)}:{a % 60:04.1f}-{int(b // 60)}:{b % 60:04.1f}  {txt}")
    out += ['', f"Contour returns ({', '.join('up' if c == '+' else 'down' for c in shape)}), with step sizes in semitones:"]
    found = []
    for li, L in enumerate(d['lines']):
        ns = L['notes']
        for i in range(len(ns) - 4):
            w = ns[i:i + 5]; m = [_midi(n['note']) for n in w]; st = [m[j + 1] - m[j] for j in range(4)]
            if all((x > 0) if c == '+' else (x < 0) for x, c in zip(st, shape)) and w[-1]['t'] - w[0]['t'] < 12:
                found.append({'t': round(w[0]['t'], 1), 'notes': [n['note'] for n in w], 'steps': st, 'span': max(m) - min(m)})
    found.sort(key=lambda f: f['t'])
    for f in found: out.append(f"  {int(f['t'] // 60)}:{f['t'] % 60:04.1f}  {' '.join(f['notes']):<26} steps {f['steps']}  span {f['span']} semitones")
    if not found: out.append('  none')
    open(prefix + '.journey.txt', 'w').write('\n'.join(out) + '\n')
    json.dump({'keys': keys, 'contours': found}, open(prefix + '.journey.json', 'w'))
    return '\n'.join(out)

if __name__ == '__main__':
    print(run(*sys.argv[1:5]))

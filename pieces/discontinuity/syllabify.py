# lyrics.txt -> lyrics.json: each syllable's text and phonemes, from CMUdict (the copy PocketSphinx ships, in bench/singer/).
# Syllables are split where the lyric's hyphens and spaces say; the phonemes are divided by the maximal onset rule
# (each consonant cluster goes to the next syllable as far as English allows it to begin one).
# Entries already in lyrics.json are kept as they are (some were set by hand); new ones are added. Run with --check to
# recompute every entry and show where the rule disagrees with what is stored.
import json, re, sys, os
H = os.path.dirname(os.path.abspath(__file__))
D = {}
for ln in open(os.path.join(H, '../../bench/singer/cmudict-en-us.dict')):
    w, *ph = ln.split()
    if w not in D: D[w] = [p.lower() for p in ph]
V = set('aa ae ah ao aw ay eh er ey ih iy ow oy uh uw'.split())
ON = set('p l|p r|b l|b r|t r|d r|k l|k r|g l|g r|f l|f r|th r|sh r|s p|s t|s k|s m|s n|s l|s w|t w|d w|k w|g w|s p l|s p r|s t r|s k r|s k w|p y|b y|k y|f y|m y|v y|hh y|n y'.split('|'))
def split(ph, n, word):
    vi = [i for i, p in enumerate(ph) if p in V]
    if len(vi) != n: raise SystemExit(f'"{word}": {len(vi)} vowels in {" ".join(ph)} for {n} written syllables')
    cuts = []
    for a, b in zip(vi, vi[1:]):
        cl = ph[a + 1:b]; k = len(cl)
        while k > 1 and ' '.join(cl[len(cl) - k:]) not in ON: k -= 1
        if k == 1 and cl and cl[-1] == 'ng': k = 0
        cuts.append(b - (k if cl else 0))
    out, s = [], 0
    for c in cuts + [len(ph)]: out.append(' '.join('h' if p == 'hh' else p for p in ph[s:c])); s = c
    return out
def entry(text):
    syl = []
    for word in text.split():
        parts = word.split('-'); key = re.sub(r"[^a-z']", '', word.lower().replace('-', ''))
        ph = D.get(key) or D.get(key.replace("'", ''))
        if not ph and len(parts) > 1:                            # a compound the dictionary lacks: its parts, one by one
            got = [D.get(re.sub(r"[^a-z']", '', x.lower())) for x in parts]; ph = sum(got, []) if all(got) else None
        if not ph: raise SystemExit(f'"{word}" is not in the dictionary')
        for t, p in zip([x + ('-' if i < len(parts) - 1 else '') for i, x in enumerate(parts)], split(ph, len(parts), word)): syl.append({'text': t, 'ph': p})
    return {'text': text.replace('-', ''), 'syl': syl}
P = os.path.join(H, 'lyrics.json'); J = json.load(open(P)) if os.path.exists(P) else {}
for ln in open(os.path.join(H, 'lyrics.txt')):
    if ln.startswith('#') or not ln.strip(): continue
    k, text = ln.rstrip('\n').split('\t'); e = entry(text)
    if k in J:
        if '--check' in sys.argv and J[k]['syl'] != e['syl']: print('differs', k, [x['ph'] for x in J[k]['syl']], [x['ph'] for x in e['syl']])
    else: J[k] = e; print('added', k, ' | '.join(x['ph'] for x in e['syl']))
json.dump(J, open(P, 'w'), indent=1)

"""under_the_note.py: what sounds beneath one chosen note, each time it is struck, measured two ways.
usage: python3 under_the_note.py piece.wav NOTE out_prefix     (e.g. A4)
For every onset of NOTE the ear has kept: the pitch classes sounding at that moment (struck within the last 2 s
and still ringing), the chord they name WITHOUT the note, and the chord they name WITH it. The second column exists
because a chord can be completed by the very note whose role is asked: F and C alone are an open fifth; with A
they are F major. Measurements only."""
import sys, numpy as np
import read_music as rm

def run(path, note, prefix):
    dur, sounds, _ = rm.listen(path, prefix)
    target = [s for s in sounds if s['note'] == note and not s.get('faint')]
    pc_t = target[0]['midi'] % 12 if target else None
    lines = [f'UNDER THE NOTE: {note} in {path.split("/")[-1]}', f'{len(target)} onsets of {note} kept by the ear. Measurements only.', '']
    out = []
    for s in target:
        w = {}
        for o in sounds:
            if o is s or o.get('faint') or o['midi'] % 12 == pc_t: continue
            if o['t'] <= s['t'] + 0.05 and o['t'] >= s['t'] - 2.0 and o['t'] + o['dur'] >= s['t']:
                w[o['midi'] % 12] = w.get(o['midi'] % 12, 0) + 10 ** (o['db'] / 20)
        without = (rm.name_chord(w) or [None])[0] if len(w) >= 2 else None
        w2 = dict(w); w2[pc_t] = w2.get(pc_t, 0) + 10 ** (s['db'] / 20)
        with_ = (rm.name_chord(w2) or [None])[0] if len(w2) >= 2 else None
        pcs = ' '.join(rm.PC[p] for p in sorted(w, key=lambda p: -w[p]))
        lines.append(f"  {int(s['t'] // 60)}:{s['t'] % 60:04.1f}  beneath: {pcs or '(nothing)':<14} without {note[:-1]}: {without or '-':<8} with it: {with_ or '-'}")
        out.append({'t': round(s['t'], 2), 'beneath': pcs, 'without': without, 'with': with_})
    open(prefix + '.under.txt', 'w').write('\n'.join(lines) + '\n')
    return '\n'.join(lines)

if __name__ == '__main__':
    print(run(sys.argv[1], sys.argv[2], sys.argv[3]))

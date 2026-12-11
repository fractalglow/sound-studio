"""Heard Late: the bench. From a pass's relations (TAG.relations.json), per section:
  taken_up: the share of the network's notes that are trials of each newcomer's material (uptake)
  trust: the network's mean trust in each newcomer at the section's end
  reheard: the share of all a newcomer had played by then that lies in the network's key at the section's end
And over the whole piece, how close in time each newcomer was to the network (median |its onset - the nearest network
onset|, ms): the gesture a network would trust if it judged by timing alone.
usage: python3 measure.py TAG"""
import json, sys, os
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__))
SECTIONS = [('I. The network', 0, 12), ('II. Three arrive', 12, 40), ('III. Time', 40, 88), ('IV. Heard late', 88, 104)]
def measure(tag):
    J = json.load(open(f'{HERE}/{tag}.relations.json')); NET = J['network']; NEW = [d['name'] for d in J['newcomers']]
    out = []
    for name, a, b in SECTIONS:
        notes = [q for n in NET for q in J['lines'][n] if a * 4 <= q['b'] < b * 4]
        up = {d: round(sum(q.get('trial') == d for q in notes) / max(1, len(notes)), 3) for d in NEW}
        L = J['log'][b - 1]
        out.append(dict(section=name, key=L['key'], taken_up=up, trust={d: round(float(np.mean([r[i] for r in L['trust']])), 2) for i, d in enumerate(NEW)},
                        reheard=dict(zip(NEW, L.get('reheard', [None] * 3)))))
    net_on = np.array(sorted(q['t'] for n in NET for q in J['lines'][n]))
    timing = {}
    for d in NEW:
        on = np.array([q['t'] for q in J['lines'][d]])
        if len(on): i = np.clip(np.searchsorted(net_on, on), 1, len(net_on) - 1); timing[d] = round(float(np.median(np.minimum(abs(on - net_on[i - 1]), abs(on - net_on[i])) * 1000)), 1)
    trials = {d['role']: (sum(1 for t in J['trials'] if t['newcomer'] == d['name']), sum(1 for t in J['trials'] if t['newcomer'] == d['name'] and t['contact'] > 0.7)) for d in J['newcomers']}
    return out, timing, trials, J['liarGone']
if __name__ == '__main__':
    out, timing, trials, gone = measure(sys.argv[1])
    for r in out: print(r)
    print('timing to the network, median ms:', timing); print('trials (tried, passed):', trials); print('liar left after bar', gone)

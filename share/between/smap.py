# the shadowmap data for the video: affinity E, direction colours, activity, folds (ear/shadowmap.py, unchanged)
import sys, json, numpy as np
sys.path.insert(0, '/home/claude/soundstudio/ear'); import shadowmap as sm, read_music as rm
p = '../../pieces/between/pass2.wav'
dur, sounds, groups = rm.listen(p, 'What Remains Between Us'); R = rm.analyse(dur, sounds, groups, 'x')
P, lvl = sm.profiles(dur, sounds); active = lvl > lvl.max() * 10 ** (-40 / 20)
S, E, Mx = sm.shadow(P); F = sm.folds(E, active); Mi = sm.folds(E, active, mirror=True, Mx=Mx)
kr = rm.PC.index(R['key'][0]['key'].split()[0]); km = R['key'][0]['key'].split()[1]; T, dT = sm.direction(P, kr, km)
n = len(E); col = np.zeros((n, 3)); k = 12.0
col[:, 0] = np.clip(-dT * k, 0, 1); col[:, 2] = np.clip(dT * k, 0, 1); col[:, 1] = np.clip(1 - np.abs(dT) * k, 0, 1); col[~active] = 0
rgb = ((col[:, None, :] + col[None, :, :]) / 2) * np.clip(E, 0, 1)[:, :, None]
np.savez('smap.npz', rgb=rgb, active=active, dur=dur); json.dump({'folds': F, 'mirrors': Mi, 'key': R['key'][0]['key']}, open('folds.json', 'w'))
print(n, 'moments', len(F), 'folds', len(Mi), 'mirrors', R['key'][0]['key'])

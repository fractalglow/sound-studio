# the studio's ear on each trial: pitch-class profiles per 0.5 s moment and the shadowmap's affinity matrix (ear/shadowmap.py, unchanged)
import sys, numpy as np
sys.path.insert(0, '/home/claude/soundstudio/ear'); import shadowmap as sm, read_music as rm
for k in ('trial1_low', 'trial2_high'):
    dur, sounds, groups = rm.listen(f'{k}.wav', k)
    P, lvl = sm.profiles(dur, sounds); S, E, Mx = sm.shadow(P)
    np.savez(f'{k}.ear.npz', P=P, lvl=lvl, S=S, E=E, hop=sm.HOP)
    print(k, 'moments', len(E), 'sounds', len(sounds))

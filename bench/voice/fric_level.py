# Voice step 4: a fricative's level against the vowel after it (40 ms at the fricative's middle, RMS), as in fit_fricatives.py
import json,sys,numpy as np
from scipy.io import wavfile
from scipy.signal import resample_poly
OUT=sys.argv[1]; T={'f':-20.8,'th':-21.9,'s':-11.0,'sh':-9.9}
def level(c):
    M=json.load(open(f'{OUT}/cons_fric_meta.json'))['items'][f'a_{c}']; sr,x=wavfile.read(f'{OUT}/cons_a_{c}.wav'); x=resample_poly(x.astype(float),1,2); sr//=2
    seg=[s for s in M['segments'] if s['p']==c][0]; mid=seg['t']+seg['d']/2; v=[s for s in M['segments'] if s['p']=='aa'][1]
    vr=np.sqrt(np.mean(x[int(v['t']*sr):int((v['t']+v['d'])*sr)]**2)); nr=np.sqrt(np.mean(x[int((mid-.04)*sr):int((mid+.04)*sr)]**2)); return 20*np.log10(nr/vr)
L={c:round(level(c),1) for c in T}; d=np.mean([T[c]-L[c] for c in T]); print('levels',L,' mean shortfall %.1f dB'%d, ' residuals', {c:round(L[c]+d-T[c],1) for c in T})

"""Read a rendered take note by note. usage: python3 listen_take.py take.wav out.json picture.png title"""
import json, math, sys
sys.path.insert(0, '/home/claude/soundstudio/ear')
import ear

wav, out, pic, title = sys.argv[1:5]
plan = json.load(open(wav.replace('.wav', '.plan.json')))
sr, x = ear.load(wav)
rows = []
for p in plan:
    seg = x[int(p['t'] * sr): int((p['t'] + p['len']) * sr)]
    a = ear.analyze_note(seg, sr)
    err = 1200 * math.log2(a['f0_hz'] / p['f0'])
    parts = a['partials']
    p1 = next((q for q in parts if q['k'] == 1), {})
    p6 = next((q for q in parts if q['k'] == 6), {})
    rows.append({
        'note': p['note'], 'target_hz': p['f0'], 'heard_hz': a['f0_hz'], 'error_cents': round(err, 1),
        't60_fundamental_s': p1.get('t60_s') and round(p1['t60_s'], 2),
        't60_partial6_s': p6.get('t60_s') and round(p6['t60_s'], 2),
        'two_stage': bool(p1.get('two_stage')),
        'near_4k': (lambda q: q and {'hz': q['hz'], 't60_s': q.get('t60_s') and round(q['t60_s'], 2)})(
            min((q for q in parts if q.get('t60_s')), key=lambda q: abs(q['hz'] - 4000), default=None)),
        'B': a['inharmonicity_B'], 'brightness_at_0.05s_hz': a['brightness_hz']['at_0.05s'],
        'partial_levels_db': {q['k']: q['level_db'] for q in parts[:12]},
        'missing_partials_1_to_12': [k for k in range(1, 13) if k not in {q['k'] for q in parts}],
    })
json.dump(rows, open(out, 'w'), indent=1)
ear.picture(x, sr, pic, title=title, fmin=50, fmax=10000, marks=[(p['t'], p['note']) for p in plan])
print(f"{'note':5s} {'target':>8s} {'heard':>9s} {'cents':>7s} {'T60 k1':>7s} {'T60 k6':>7s} {'B':>9s} missing")
for r in rows:
    print(f"{r['note']:5s} {r['target_hz']:8.2f} {r['heard_hz']:9.2f} {r['error_cents']:7.1f} {str(r['t60_fundamental_s']):>7s} {str(r['t60_partial6_s']):>7s} {r['B']:9.2g} {r['missing_partials_1_to_12']}  highest-timed partial {r['near_4k']}")

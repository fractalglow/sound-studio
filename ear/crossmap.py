"""Cross-map: two voices of one piece, each moment of one against each moment of the other.
A shadowmap compares a piece with itself, so it is symmetric: A(s, t) = A(t, s). A cross-map compares voice a at
moment s with voice b at moment t, made exactly as a shadowmap is (half-second profiles of pitch classes, cosine
affinity, averaged forward along 3 s), and it is not symmetric. If b plays what a played, d seconds later, the
cross-map is bright at (s, s + d): a stripe off the diagonal on b's side when b follows, on a's side when b leads.
Each voice is read from its own render (a stem), so each map rests on sound, not on the written notes.

usage: crossmap.py stem_a stem_b key_from out title label_a label_b [score.json] [home]
  stem_a, stem_b: prefixes read by shadowmap.py (prefix.music.json, prefix.shadow.npz)
  key_from: a prefix whose home key colours all three maps (the whole piece, so they are comparable)
  score.json (optional): its marks become the stretches whose lag is measured
  home (optional): a home key declared by the composer, e.g. "A major", used for the colours in place of the key the
    ear found; every picture and text then says so, and names the key the ear found (Call and Response: the ear
    hears its blues as G major, outtake ear 043)
Writes out.cross.npz, out.cross.txt and out.cross.png (three maps: a, a against b, b)."""
import sys, json, math
import numpy as np
from PIL import Image, ImageDraw, ImageFont
sys.path.insert(0, '/home/claude/soundstudio/ear')
import shadowmap as sm, pictures as pic
import read_music as rm

def cross(Pa, Pb, L=6):
    na = lambda P: np.divide(P, np.linalg.norm(P, axis=1, keepdims=True), out=np.zeros_like(P), where=np.linalg.norm(P, axis=1, keepdims=True) > 0)
    X = na(Pa) @ na(Pb).T
    n = len(X); E = np.zeros_like(X); C = np.zeros_like(X)
    for k in range(L):                                       # forward, exactly as the shadowmap: (i+k, j+k)
        E[:n - k, :n - k] += X[k:, k:]; C[:n - k, :n - k] += 1
    return E / np.maximum(C, 1)

def lag_profile(E, act_a, act_b, i0, i1, maxlag):
    """mean cross-affinity along each diagonal offset (b's moment minus a's), over a's moments i0..i1"""
    out = []
    for l in range(-maxlag, maxlag + 1):
        v = [E[i, i + l] for i in range(i0, i1) if 0 <= i + l < len(E) and act_a[i] and act_b[i + l]]
        out.append(np.mean(v) if v else np.nan)
    return np.array(out)

def main(a, b, keyfrom, out, title, la, lb, scorefile=None, home=None):
    ma, mb, mk = (json.load(open(p + '.music.json')) for p in (a, b, keyfrom))
    za, zb = np.load(a + '.shadow.npz'), np.load(b + '.shadow.npz')
    dur = float(min(za['dur'], zb['dur']))
    Pa, lva = sm.profiles(dur, ma['sounds_list']); Pb, lvb = sm.profiles(dur, mb['sounds_list'])
    n = min(len(Pa), len(Pb), len(za['E']), len(zb['E'])); Pa, Pb, lva, lvb = Pa[:n], Pb[:n], lva[:n], lvb[:n]
    act = lambda lv: lv > lv.max() * 10 ** (-40 / 20) if lv.max() > 0 else lv > 0
    aa, ab = act(lva), act(lvb)
    E = cross(Pa, Pb)
    found = mk['key'][0]['key'] if mk.get('key') else None
    key = home or found
    keynote = f'{key}, declared by the composer (the ear found {found})' if home else f'{key}, found by the ear'
    kr = rm.PC.index(key.split()[0]) if key else None; km = key.split()[1] if key else None
    _, dTa = sm.direction(Pa, kr, km); _, dTb = sm.direction(Pb, kr, km)
    Ea, Eb = za['E'][:n, :n], zb['E'][:n, :n]
    # recompute each voice's own colours against the same home key, so all three maps read alike
    np.savez_compressed(out + '.cross.npz', E=E.astype(np.float32), Ea=Ea.astype(np.float32), Eb=Eb.astype(np.float32), dTa=dTa, dTb=dTb,
                        act_a=aa, act_b=ab, hop=sm.HOP, dur=dur, key=key or '', keynote=keynote)
    lines = [f'{title}: {la} against {lb}', f'home key, for the colours: {keynote}', 'Offsets are to the nearest half second: the ear hears in moments of 0.5 s.', '']
    rows = []
    if scorefile:
        sc = json.load(open(scorefile)); marks = sc['marks']
        ML = int(round(9 / sm.HOP))
        lines.append(f'Where the cross-map is brightest, stretch by stretch: the offset of {lb} after {la} (negative: {lb} ahead).')
        lines.append(f"{'stretch':<52}{'peak offset':>12}{'affinity':>10}{'on the diagonal':>17}")
        for k, m in enumerate(marks):
            t0 = m['t']; t1 = marks[k + 1]['t'] if k + 1 < len(marks) else dur
            i0, i1 = int(t0 / sm.HOP), min(int(t1 / sm.HOP), n)
            if i1 - i0 < 8: continue
            prof = lag_profile(E, aa, ab, i0, i1, ML)
            if np.all(np.isnan(prof)): continue
            j = int(np.nanargmax(prof)); off = (j - ML) * sm.HOP
            rows.append(dict(label=m['label'], t0=t0, t1=t1, peak_s=off, peak=float(prof[j]), diag=float(prof[ML]), profile=[None if np.isnan(x) else round(float(x), 4) for x in prof]))
            lines.append(f"{m['label'][:50]:<52}{off:>+10.1f} s{prof[j]:>10.2f}{prof[ML]:>17.2f}")
    open(out + '.cross.txt', 'w').write('\n'.join(lines) + '\n')
    json.dump(rows, open(out + '.cross.json', 'w'), indent=1)
    picture(out, title, la, lb, E, Ea, Eb, dTa, dTb, aa, ab, dur, scorefile, rows, keynote)
    print('\n'.join(lines))

def rgb(E, ca, cb, actA, actB):
    img = (ca[:, None, :] + cb[None, :, :]) / 2 * np.clip(E, 0, 1)[:, :, None]
    img[~np.outer(actA, actB)] = 0
    return np.clip(img * 1.25, 0, 1)

def picture(out, title, la, lb, E, Ea, Eb, dTa, dTb, aa, ab, dur, scorefile, rows=(), keynote="", colour_note=None, step=None):
    F = '/usr/share/fonts/truetype/google-fonts/ofl/'
    serif = lambda s: ImageFont.truetype(F + 'crimsontext/CrimsonText-Regular.ttf', s); sans = lambda s: ImageFont.truetype(F + 'sourcesans3/SourceSans3[wght].ttf', s)
    ital = lambda s: ImageFont.truetype(F + 'crimsontext/CrimsonText-Italic.ttf', s)
    ca, cb = pic.dir_colour(dTa), pic.dir_colour(dTb)
    P = 520; W = 3 * P + 4 * 70; CH = 200 if rows else 0; H = P + 330 + (CH + 160 if rows else 0)
    im = Image.new('RGB', (W, H), (16, 18, 23)); d = ImageDraw.Draw(im)
    d.text((70, 30), title, font=serif(44), fill=(232, 236, 242))
    d.text((70, 86), 'three maps: each voice against itself, and the two against each other', font=ital(26), fill=(150, 164, 186))
    for k, (M, A, Bc, AA, AB, lab, sub) in enumerate(((Ea, ca, ca, aa, aa, la, f'{la} against itself'), (E, ca, cb, aa, ab, f'{la} against {lb}', f'rows: {la}; columns: {lb}'),
                                                     (Eb, cb, cb, ab, ab, lb, f'{lb} against itself'))):
        x0, y0 = 70 + k * (P + 70), 160
        img = Image.fromarray((rgb(M, A, Bc, AA, AB) * 255).astype(np.uint8)).resize((P, P), Image.BOX if len(M) > P else Image.NEAREST)   # more moments than pixels: average them, do not sample
        im.paste(img, (x0, y0)); d.rectangle([x0 - 1, y0 - 1, x0 + P, y0 + P], outline=(60, 66, 80))
        if k == 1: d.line([(x0, y0), (x0 + P, y0 + P)], fill=(90, 98, 116), width=1)       # the diagonal: the same moment
        d.text((x0, y0 - 40), lab[0].upper() + lab[1:], font=sans(26), fill=(210, 218, 230))
        d.text((x0, y0 + P + 10), sub, font=sans(20), fill=(130, 144, 166))
        for tt in range(0, int(dur) + 1, 60):
            u = tt / dur * P; d.text((x0 + u - 8, y0 + P + 36), f'{tt // 60}:00', font=sans(17), fill=(110, 124, 146))
    d.text((70 + P + 70, 160 + P + 70), f'above the diagonal: {lb} after {la}.   below: {lb} ahead.', font=sans(20), fill=(150, 164, 186))
    if rows:                                                   # before, at and after the meeting: one curve per stretch
        y0 = 160 + P + 160; d.text((70, y0 - 44), f'How well {la} and {lb} match at each offset, stretch by stretch (to the nearest {step or "half second"})', font=sans(24), fill=(210, 218, 230))
        k_ = len(rows); cw = (W - 140 - (k_ - 1) * 24) / k_
        for q, r in enumerate(rows):
            x0 = 70 + q * (cw + 24); prof = np.array([np.nan if v is None else v for v in r['profile']]); L_ = (len(prof) - 1) // 2
            draw_curve(d, prof, x0, y0, cw, CH, L_, r, la, lb, sans)
    d.text((70, H - 50), colour_note or f'Colour: direction relative to home, {keynote} (red toward home, green balanced, blue away). Brightness: affinity. Each voice read from its own render.', font=sans(19), fill=(110, 124, 146))
    im.save(out + '.cross.png', optimize=True)

def draw_curve(d, prof, x0, y0, cw, ch, L_, r, la, lb, sans, live=False):
    """affinity against offset: left, the second voice ahead; right, behind; the middle line, together"""
    d.rectangle([x0, y0, x0 + cw, y0 + ch], outline=(46, 52, 64))
    zx = x0 + cw / 2; d.line([(zx, y0), (zx, y0 + ch)], fill=(70, 78, 94), width=1)
    pts = [(x0 + j / (2 * L_) * cw, y0 + ch - (0 if np.isnan(v) else max(0.0, min(1.0, v))) * ch) for j, v in enumerate(prof)]   # below zero (centred ears) drawn at zero
    d.polygon([(x0, y0 + ch)] + pts + [(x0 + cw, y0 + ch)], fill=(40, 46, 60))
    d.line(pts, fill=(232, 226, 210), width=2)
    if not np.all(np.isnan(prof)):
        j = int(np.nanargmax(prof)); px, py = pts[j]
        d.ellipse([px - 5, py - 5, px + 5, py + 5], fill=(224, 184, 74))
    lab = r['label'].split(' ')[0]
    d.text((x0 + 6, y0 + 4), lab, font=sans(20), fill=(200, 208, 222))
    d.text((x0, y0 + ch + 6), 'ahead', font=sans(15), fill=(110, 124, 146))
    tw = d.textlength('behind', font=sans(15)); d.text((x0 + cw - tw, y0 + ch + 6), 'behind', font=sans(15), fill=(110, 124, 146))
    tw = d.textlength('together', font=sans(15)); d.text((zx - tw / 2, y0 + ch + 6), 'together', font=sans(15), fill=(150, 160, 178))
    if not live:
        s_ = f"peak {r['peak_s']:+.1f} s, affinity {r['peak']:.2f}"; d.text((x0, y0 + ch + 26), s_, font=sans(17), fill=(170, 182, 202))


if __name__ == '__main__':
    main(*sys.argv[1:10])

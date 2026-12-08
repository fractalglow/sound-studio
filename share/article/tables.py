"""X Articles have no tables or formula blocks, so the article's table and its two formulas are drawn as images
in the studio's look: dark surface, Crimson Text and Source Sans. Width 1600 px for X's image column."""
from PIL import Image, ImageDraw, ImageFont
F = '/usr/share/fonts/truetype/google-fonts/ofl/'
serif = lambda s: ImageFont.truetype(F + 'crimsontext/CrimsonText-Regular.ttf', s)
ital = lambda s: ImageFont.truetype(F + 'crimsontext/CrimsonText-Italic.ttf', s)
sans = lambda s: ImageFont.truetype(F + 'sourcesans3/SourceSans3[wght].ttf', s)
BG, INK, DIM, RULE, HEAD, GOLD = (15, 17, 22), (226, 232, 240), (150, 164, 186), (52, 58, 72), (123, 156, 196), (224, 184, 74)

def wrap(d, text, font, width):
    out, line = [], ''
    for w in text.split():
        t = (line + ' ' + w).strip()
        if d.textlength(t, font=font) <= width: line = t
        else: out.append(line); line = w
    return out + [line]

ROWS = [('A phrase repeated exactly', 'Bright stripes parallel to the diagonal, one per repeat', 'Measured: Phase and Mirror, pass 3, 79 forward returns'),
        ('A theme cycling all the way through', 'An even crosshatch with no landmarks', 'Measured: Phase and Mirror, pass 3'),
        ('A return after a journey (a recapitulation)', 'A bright block far from the diagonal', 'Measured: Truth, Expression, Pleasure, Beauty, a stretch of II returning in IV 135.5 s later, affinity 0.85'),
        ('One voice drifting ahead of another (phasing)', 'Steps marching down the diagonal', 'Measured: Phase and Mirror, pass 4'),
        ('A journey out and the same path back, reversed', 'An X: returns along both diagonals', 'Measured: Phase and Mirror, pass 4, with 20 forward and 44 reversed returns'),
        ('Modulating away from home, then back', 'Blue going out, red coming home', 'Measured in direction, with a caveat (see below)'),
        ('A steady drone or a repeated loop', 'Little structure over phrases, close to white noise', 'Measured: One Note, The Wheel, Tuning by Beats'),
        ('A return played slower or faster', 'A stripe that bends', 'Predicted, not yet composed'),
        ('A repeating bass under changing music', 'A fine grid', 'Predicted, not yet composed'),
        ('A refrain between different excursions', 'A checkerboard', 'Predicted, not yet composed')]
W = 1600; PAD = 64; COLS = [PAD, PAD + 470, PAD + 470 + 450]; CW = [440, 420, W - PAD - (PAD + 920)]
fb, fh, ft = sans(27), sans(25), serif(46)
im = Image.new('RGB', (W, 4000), BG); d = ImageDraw.Draw(im)
y = 56
d.text((PAD, y), 'Musical structures and the maps they draw', font=ft, fill=INK); y += 84
for x, h in zip(COLS, ('Musical structure', 'What it draws', 'Status, and where we saw it')):
    d.text((x, y), h.upper(), font=sans(21), fill=HEAD)
y += 40; d.line([(PAD, y), (W - PAD, y)], fill=RULE, width=2); y += 18
for r in ROWS:
    pred = r[2].startswith('Predicted')
    cells = [wrap(d, t, fb, w) for t, w in zip(r, CW)]
    n = max(len(cc) for cc in cells)
    for k, (x, cc) in enumerate(zip(COLS, cells)):
        for j, ln in enumerate(cc):
            d.text((x, y + j * 36), ln, font=fb, fill=(DIM if (pred and k == 2) else INK))
    if pred: d.text((COLS[2] - 22, y + 2), '◦', font=fb, fill=DIM)
    else: d.text((COLS[2] - 22, y + 2), '•', font=fb, fill=GOLD)
    y += n * 36 + 20; d.line([(PAD, y), (W - PAD, y)], fill=RULE, width=1); y += 20
d.text((PAD, y + 6), "• measured in the studio's pieces     ◦ predicted, not yet composed", font=sans(22), fill=DIM)
im.crop((0, 0, W, y + 70)).save('Table_musical_structures_and_maps.png', optimize=True)

def formula(parts, name, note):
    im = Image.new('RGB', (W, 300), BG); d = ImageDraw.Draw(im)
    f = ital(92); fr = serif(92)
    gap = lambda t: 10 if t == '′' else 0
    total = sum(d.textlength(t, font=(f if it else fr)) + gap(t) for t, it in parts)
    x = (W - total) / 2
    for t, it in parts:
        x += gap(t); d.text((x, 70), t, font=(f if it else fr), fill=INK); x += d.textlength(t, font=(f if it else fr))
    nw = d.textlength(note, font=sans(26)); d.text(((W - nw) / 2, 212), note, font=sans(26), fill=DIM)
    im.save(name, optimize=True)
formula([('d', 1), ('′', 0), (' = ', 0), ('d', 1), (' × (1 − ', 0), ('A', 1), (')', 0)], 'Formula_fold.png',
        'd: the clock distance of a return     A: its affinity     d′: the distance once folded')
formula([('d', 1), ('(', 0), ('d', 1), ('′', 0), (')', 0), (' / ', 0), ('dt', 1), (' = (1 − ', 0), ('A', 1), (') − ', 0), ('d', 1), (' · ', 0), ('dA', 1), (' / ', 0), ('dt', 1)], 'Formula_slope.png',
        'the slope of the fold: time pulls moments apart; growing affinity pulls them together')
print('done')

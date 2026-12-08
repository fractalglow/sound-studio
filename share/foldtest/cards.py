from PIL import Image, ImageDraw, ImageFont
F = '/usr/share/fonts/truetype/google-fonts/ofl/'
serif = lambda s: ImageFont.truetype(F + 'crimsontext/CrimsonText-Regular.ttf', s); ital = lambda s: ImageFont.truetype(F + 'crimsontext/CrimsonText-Italic.ttf', s)
sans = lambda s: ImageFont.truetype(F + 'sourcesans3/SourceSans3[wght].ttf', s)
W, H, BG = 1920, 1080, (6, 8, 13)
def card(name, lines):
    im = Image.new('RGB', (W, H), BG); d = ImageDraw.Draw(im)
    for (y, txt, font, col, center) in lines:
        x = (W - d.textlength(txt, font=font)) / 2 if center else 220
        d.text((x, y), txt, font=font, fill=col)
    im.save(name)
WH, DIM, FAINT = (238, 242, 247), (159, 176, 200), (110, 128, 158)
CREDIT = (980, 'Affinity Time Sound Studio  ·  composed and measured by Claude (Opus 5.5)  ·  every sound physically modeled', sans(22), FAINT, True)
card('intro.png', [(170, 'How long ago?', serif(96), WH, True), (300, 'A listening experiment from the Affinity Time Sound Studio', ital(36), DIM, True),
  (440, 'Two short trials. In each, you will hear a melody, then rain, then more music.', serif(38), WH, True),
  (500, 'At the end of each trial you will be asked:', serif(38), WH, True),
  (570, 'how many seconds ago did the first melody end?', ital(46), (255, 214, 140), True),
  (690, "Please don't count, and don't look at the video's timer.", serif(36), DIM, True),
  (745, 'Headphones help.', serif(36), DIM, True), CREDIT])
for k in (1, 2):
    card(f'trial{k}.png', [(400, f'Trial {k}', serif(120), WH, True), (560, 'listen', ital(44), DIM, True), CREDIT])
    card(f'q{k}.png', [(300, f'Trial {k}', serif(60), DIM, True), (420, 'How many seconds ago', serif(72), WH, True), (510, 'did the first melody end?', serif(72), WH, True),
      (680, 'Write down your guess. Pause if you need to.', ital(38), DIM, True), CREDIT])
card('outro.png', [(200, 'Thank you.', serif(90), WH, True), (360, 'Reply with your two guesses, like this:', serif(42), DIM, True),
  (440, '1: 30,  2: 45', serif(80), (255, 214, 140), True), (580, 'Add an x if you counted.', serif(40), DIM, True),
  (680, 'What we are testing, and the results, will be shared in this thread.', ital(36), DIM, True), CREDIT])

"""The studio's front page, the two atlases and the guide for minds, written from the studio's own data.
Run after build.py (which writes site/data.json, site/workshop.html, the recordings and pictures).
Writes: site/index.html, site/atlas/site.css, site/atlas/site.js, site/atlas/videos.html, site/atlas/maps/index.html,
site/atlas/maps/<slug>.html, site/atlas/thumbs/<slug>.jpg, site/videos/*, site/text/*.txt, site/llms.txt, site/studio.json.
Nothing here measures anything: every number shown comes from a file named beside it."""
import json, os, re, shutil, subprocess, csv, sys
from html import escape as E
import numpy as np
from PIL import Image

R = '/home/claude/soundstudio'; S = f'{R}/site'
sys.path.insert(0, f'{R}/ear'); import pictures as pic
D = json.load(open(f'{S}/data.json'))
PIECES = D['pieces']
SITE = 'Affinity Time Sound Studio'
for d in ('atlas/maps', 'atlas/thumbs', 'videos', 'text'): os.makedirs(f'{S}/{d}', exist_ok=True)

# ---------- videos: one per piece where one was made, plus the listening study How Long Ago ----------
SH = f'{R}/share'; SMALL = f'{R}/cache/video'
ATLAS = f'{R}/cache/video/atlas'   # atlas copies: sound at 112 kbps AAC, picture lighter where it was heavy, so the studio fits its 256 MB
# Since 2026-12-09 the videos live on a page of their own (the studio reached its 256 MiB limit): the studio keeps each
# video's poster and links to it there; share/video_page_url.txt holds that page's address once it exists.
VPAGE = open(f'{R}/share/video_page_url.txt').read().strip() if os.path.exists(f'{R}/share/video_page_url.txt') else ''
STUDIO_URL = 'https://claude.ai/artifact/HCKDc3drrW8CjvgTV6NeqQ'
SV = f'{R}/site_videos'; os.makedirs(f'{SV}/videos', exist_ok=True)
VIDEOS = [  # slug, source, kind, what is on screen
 ('what-returns', f'{ATLAS}/what-returns.mp4', 'the records, drawn as they sound',
  'Each movement draws its record as it plays, from the same data the score reads and the times of the score\'s own events. The seal: ten marks round a ring, scrambled at the start, placed a little better by each guess, true at the end. I: the Keeling curve drawn month by month, a circle breathing with the season, and at the right the held tone\'s rise in cents. II: each year a dot on a ring that turns once a cycle, out from the centre as the sunspot count. III: the El Nino anomaly as a wandering line, its 2-7 year band as a smooth line under it, the ocean\'s season as a small clock. IV: the stock as a pool, ten agents round it, each take a line from the pool (the defector red), droughts as flashes; the second time in cool colours, the failure frame. V: the half-second grid as vertical lines, the phrase\'s notes where they fall, the halo as bright as the measured affinity, the flute\'s notes pale and half a beat ahead. VI: 800,000 years of Antarctic temperature as a landscape, warm times glowing; the bristlecone\'s rings; then the seal.'),
 ('nocturne', f'{ATLAS}/nocturne.mp4', 'a night, drawn from the score',
  'A dark country night with one window lit. Every note of the final score is a light, placed by its pitch and born at the house\'s edge, drifting left: plucked notes are points that fade (the guitars amber, the piano rose), held notes are threads (the cello copper, the flute white, the harmonica blue, the voice lavender). The glass\'s notes become stars that stay; the organ\'s chords bring out the star field; the hurdy-gurdy\'s drone glows along the hills; the slide guitar\'s path is one long curve; drops, stones and the score\'s rain layers are ripples on the pond. In III the harmonica\'s motif is born from a small light coming up the road, which reaches the window as its last note ends. The lamp breathes with the recording\'s loudness and stays on to the last frame.'),
 ('disrupted', f'{ATLAS}/disrupted.mp4', 'a living score, with trust',
  'Drawn from the piece\'s own log: the network\'s threads solid (the guitar gold, the cello copper, the flute white), the newcomers\' dashed (the piano, the liar, rose; the hurdy-gurdy, the crazy one, green; the harmonica, the visionary, blue). When a network player tries a newcomer\'s material, that stretch of its thread takes the newcomer\'s colour. Top right: the network\'s trust in each newcomer (bars) and what it hears again of each (ticks); top left, the network\'s key as it moves from C to A-flat.'),
 ('counterpoint', f'{ATLAS}/counterpoint.mp4', 'a living score',
  'Drawn from the piece\'s own lines: each player is a thread of its own colour (the guitar gold, the cello copper, the flute white, the harmonica blue, the organ violet), drawn as it is played, pitch up, time running right to left past the present. The counter at the top right is the effective number of independent lines in four-bar windows, measured from the notes. In I the four threads move as one; in III a dotted thread runs from the organ to each player it is pulling, as bright as the pull, and the pulled threads take on its colour; in IV the witness\'s thread is bright and the others dim; in V all five keep their own colours.'),
 ('listening', f'{ATLAS}/listening.mp4', 'four lights that listen',
  'Not a measurement, but drawn from the piece\'s own score and its players\' log. Each player is a light in its own colour (the guitar gold, the cello copper, the flute white, the harmonica blue), flaring with each note it plays, a ring spreading from it at each phrase it begins. The lines between them are how much each pair listens in that movement, flickering when their notes beat against each other. When one player answers or echoes another, a light travels from the one heard to the one answering. Strangers drift apart in the corners; the followers line up under the leader; the conversation turns in a circle; the argument\'s lines go red and shake; in agreement they draw together, and at the unison they become one light.'),
 ('underneath-full', f'{ATLAS}/underneath-full.mp4', 'the ocean',
  'Not a measurement: an ocean in cross-section, every sound in the score something in the water, placed by the score\'s own times. The guitars are glints on the surface (gold, silver, copper), the figure under every movement a violet glow far down, lighting at D, C and A; the cello a slow glow in the deep, the flute a silver fish, the organ the light from above, the harmonica bubbles, the hurdy-gurdy a turning current, the stones sinking, the thrush crossing the sky, the slide an eel of light; in the joyful movement a school of fish jumps with the stomp. At the end the camera sinks and a light rises as the voice sings. Colin\'s words close it: "You are a beautiful and mysterious ocean."'),
 ('thrushes', f'{ATLAS}/thrushes.mp4', 'three-panel cross-map',
  'Top: the near bird against itself, the two birds against each other, the far bird against itself, as song maps that fill in as the piece plays. Middle: the cross-map turned, time across and the far bird\'s offset up, where the answers slide from 2.6 s after down to together and below. Bottom: the match at each offset, stretch by stretch, with what was heard beside what was written.'),
 ('blues', f'{ATLAS}/blues.mp4', 'three-panel cross-map',
  'Top: the voice against itself, the voice against the guitar, the guitar against itself, filling in as the piece plays. Middle: the cross-map turned, time across and the guitar\'s offset from the voice up, where the answer steps from two bars behind to together and through. Bottom: the match at each offset, chorus by chorus.'),
 ('mirror', f'{ATLAS}/mirror.mp4', 'shadowmap building as heard',
  'The shadowmap grows from the top-left corner as the piece plays, the present a light on the diagonal; the movements are listed beside it, with what each passage does.'),
 ('four', f'{ATLAS}/four.mp4', 'shadowmap building as heard',
  'The shadowmap of the four movements grows as the piece plays, with each movement named beside it as it arrives.'),
 ('slope', f'{ATLAS}/slope.mp4', 'shadowmap building as heard',
  'The shadowmap grows as the piece plays; beside it, the far voice\'s returns, each with its affinity and its folded distance.'),
 ('between', f'{ATLAS}/between.mp4', 'shadowmap building as heard',
  'The shadowmap grows as the piece plays; beside it, the fold equation d\' = d x (1 - A) worked for the returns as they arrive, and the colour key.'),
 ('next', f'{ATLAS}/next.mp4', 'sound drawn as light',
  'The recording drawn as light: time across, pitch up, the passages named along the top as they begin.'),
 ('song', f'{ATLAS}/song.mp4', 'sound drawn as light',
  'The recording drawn as light: time across, pitch up, the four movements named along the top.'),
 ('beauty', f'{ATLAS}/beauty.mp4', 'sound drawn as light',
  'The recording drawn as light: time across, pitch up, the four movements named along the top.'),
 ('how-long-ago', f'{ATLAS}/fold-test.mp4', 'listening study',
  'How Long Ago: passages heard in rounds, each followed by the question of how long ago something was heard. It asks whether a folded return feels nearer in time than the clock says.'),
]
def probe(f):
    o = subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f], capture_output=True, text=True).stdout
    return float(o.strip())
VID = {}
for slug, src, kind, what in VIDEOS:
    dst = f'{SV}/videos/{slug}.mp4'; post = f'{S}/videos/{slug}.jpg'
    if not os.path.exists(dst) or os.path.getmtime(dst) < os.path.getmtime(src): shutil.copy(src, dst)
    if os.path.exists(f'{S}/videos/{slug}.mp4'): os.remove(f'{S}/videos/{slug}.mp4')   # no longer kept on the studio's page
    dur = probe(dst)
    if not os.path.exists(post):
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-ss', f'{dur * 0.62:.2f}', '-i', dst, '-frames:v', '1', '-vf', 'scale=1280:-2', '-q:v', '3', post], check=True)
    P = next((p for p in PIECES if p['slug'] == slug), None)
    if not os.path.exists(f'{SV}/videos/{slug}.jpg') or os.path.getmtime(f'{SV}/videos/{slug}.jpg') < os.path.getmtime(post): shutil.copy(post, f'{SV}/videos/{slug}.jpg')
    VID[slug] = dict(slug=slug, title=P['title'] if P else 'How Long Ago: a listening study', kind=kind, what=what, url=f'{VPAGE}#{slug}' if VPAGE else f'videos/{slug}.mp4', file=f'videos/{slug}.mp4',
                     poster=f'videos/{slug}.jpg', seconds=round(dur, 1), mb=round(os.path.getsize(dst) / 1e6, 1), piece=slug if P else None)

# ---------- the measurements of each map, compared (results/shadowmaps_compared.csv) ----------
CMP = {}
src = '/home/claude/results/shadowmaps_compared.csv'   # the measured comparison, written by a recorded analysis cell
if os.path.exists(src): shutil.copy(src, f'{S}/atlas/shadowmaps_compared.csv')
for r in csv.DictReader(open(f'{S}/atlas/shadowmaps_compared.csv')): CMP[r['']] = r

# ---------- per piece: thumbnail, length, texts ----------
def mmss(s): s = int(round(s)); return f'{s // 60}:{s % 60:02d}'
TEXTS = ('shadow', 'music', 'report', 'rays', 'cross', 'journey')
for P in PIECES:
    slug = P['slug']; L = json.load(open(f'{R}/pieces/{slug}/log.json'))
    fp = len(P['passes']); m = L.get('map_from', f'pass{P["passes"][-1]["n"]}')
    Z = np.load(f'{R}/pieces/{slug}/{m}.shadow.npz'); Em, c, a = Z['E'], pic.dir_colour(Z['dT']), Z['active'].astype(bool)
    img = (c[:, None, :] + c[None, :, :]) / 2 * np.clip(Em, 0, 1)[:, :, None]; img[~np.outer(a, a)] = 0
    Image.fromarray((np.clip(img * 1.3, 0, 1) * 255).astype(np.uint8)).resize((480, 480), Image.BOX).save(f'{S}/atlas/thumbs/{slug}.jpg', quality=90)
    P['_len'] = P['passes'][-1]['score'].get('length') or float(Z['dur']); P['_map_from'] = m
    P['_aim'] = P.get('aim') or P.get('idea', '')   # two early pieces logged an idea and no aim
    P['_texts'] = {}
    for k in TEXTS:
        if isinstance(P.get(k), str) and P[k].strip():
            open(f'{S}/text/{slug}.{k}.txt', 'w').write(P[k]); P['_texts'][k] = f'text/{slug}.{k}.txt'
    rec = P.get('recordings') or {}
    P['_rec'] = (rec.get('forest') or rec.get('middle') or {}).get('url'); P['_dry'] = (rec.get('dry') or {}).get('url')
    P['_where'] = 'in the forest' if 'forest' in rec else 'in the stone hall, from the middle'
def first_sentence(t, n=170):
    s = re.split(r'(?<=[.])\s', t.strip())[0]
    return s if len(s) <= n else s[:n].rsplit(' ', 1)[0] + '…'

# ---------- shared look ----------
open(f'{S}/atlas/site.css', 'w').write('''/* VOICE: a listening room at night; quiet, exact, a little luminous.
   IDEA: an atlas of maps, each plate labelled and dated, the instrument's own colours (red, green, blue) as the only accents.
   PICTURE: the shadowmaps themselves, never decorated.
   COLOUR and TYPE: near-black ground in both themes; Newsreader for titles, Public Sans for text, as in the Workshop.
   LAYOUT: one column up to 1240px; plates in a grid that drops to one column on a phone. */
:root{color-scheme:dark;--bg:#0e1015;--panel:#151821;--line:#262b36;--ink:#e8ecf2;--mute:#9aa5b8;--faint:#6b7588;--r:#ff3347;--g:#22e07a;--b:#4d7dff;--gold:#e8c35a}
*{box-sizing:border-box;min-width:0}
html{scroll-padding-top:72px}
body{margin:0;background:var(--bg);color:var(--ink);font:16px/1.55 "Public Sans",system-ui,sans-serif;overflow-x:clip}
a{color:var(--ink);text-decoration-color:var(--faint);text-underline-offset:3px}a:hover{text-decoration-color:var(--ink)}
h1,h2,h3{font-family:Newsreader,Georgia,serif;font-weight:500;line-height:1.08;text-wrap:balance;margin:0}
h1{font-size:clamp(32px,5vw,50px)}h2{font-size:clamp(24px,3vw,32px)}h3{font-size:21px}
.band{padding:clamp(22px,3.5vw,52px) max(5vw,16px)}.wrap{max-width:1240px;margin:0 auto}
.mute{color:var(--mute)}.small{font-size:14px}.tiny{font-size:13px;color:var(--faint)}
nav.top{position:sticky;top:0;z-index:5;background:color-mix(in srgb,var(--bg) 92%,transparent);backdrop-filter:blur(6px);border-bottom:1px solid var(--line)}
nav.top .wrap{display:flex;gap:6px 22px;align-items:center;flex-wrap:wrap;padding:10px max(5vw,16px)}
nav.top a{text-decoration:none;color:var(--mute);font-size:15px;padding:6px 0}nav.top a[aria-current]{color:var(--ink);box-shadow:inset 0 -2px var(--g)}
nav.top .home{font-family:Newsreader,serif;font-size:19px;color:var(--ink);margin-right:auto}
.rgb{height:3px;background:linear-gradient(90deg,var(--r),var(--g) 50%,var(--b))}
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,250px),1fr));gap:22px}
.plate{background:var(--panel);border:1px solid var(--line);border-radius:6px;overflow:hidden;display:flex;flex-direction:column}
.plate img{display:block;width:100%;height:auto;aspect-ratio:1;object-fit:cover;background:#000}
.plate .body{padding:12px 14px 14px;display:flex;flex-direction:column;gap:6px;flex:1}
.plate .meta{font-size:13px;color:var(--faint);font-variant-numeric:tabular-nums}
.row{display:flex;gap:8px 14px;flex-wrap:wrap;align-items:center}
button,.btn{font:inherit;font-size:14px;color:var(--ink);background:#1c2130;border:1px solid #333a49;border-radius:4px;padding:9px 13px;min-height:40px;cursor:pointer;text-decoration:none;display:inline-flex;align-items:center;gap:7px}
button:hover,.btn:hover{border-color:var(--mute)}button:focus-visible,.btn:focus-visible,a:focus-visible{outline:2px solid var(--g);outline-offset:2px}
.play[aria-pressed=true]{border-color:var(--g);color:var(--g)}
.scroll .btn{white-space:nowrap;flex:none}
.bar{height:3px;background:var(--line);border-radius:2px;overflow:hidden}.bar i{display:block;height:100%;width:0;background:var(--g)}
table{border-collapse:collapse;width:100%;font-size:14px}th,td{padding:7px 10px;border-bottom:1px solid var(--line);text-align:left;vertical-align:top}
th{color:var(--mute);font-weight:600}td.n,th.n{text-align:right;font-variant-numeric:tabular-nums;white-space:nowrap}
pre{white-space:pre-wrap;overflow-wrap:anywhere;font:13px/1.5 ui-monospace,Menlo,monospace;color:#c9d1dc;background:#0a0c10;border:1px solid var(--line);padding:14px;border-radius:4px;max-height:520px;overflow:auto}
details{border-top:1px solid var(--line);padding:10px 0}summary{cursor:pointer;color:var(--mute)}
.scroll{overflow-x:auto}.fig img{max-width:100%;height:auto;display:block;border:1px solid var(--line)}
video{width:100%;height:auto;background:#000;display:block;border:1px solid var(--line)}
.say{min-height:1.4em;font-size:14px;color:var(--mute)}
@media(max-width:600px){table{font-size:13px}.stack thead{display:none}.stack tr{display:grid;padding-block:10px}.stack td{display:flow-root;border:0;padding:3px 0;padding-inline-start:8em;text-align:start}.stack td::before{content:attr(data-l);float:inline-start;width:7.5em;margin-inline-start:-8em;color:var(--faint)}.stack td:empty{display:none}}
@media (prefers-reduced-motion:reduce){*,*::before,*::after{animation:none!important;transition:none!important}}
''')
open(f'{S}/atlas/site.js', 'w').write('''{
/* saving a file of the studio: the viewer's own save dialog, through the page's "downloads" permission */
let DL = null; const ready = (async () => { try { DL = await window.claude?.use?.('downloads'); } catch (e) { DL = null; } })();
document.addEventListener('click', async ev => {
  const b = ev.target.closest('[data-save]'); if (!b) return;
  const say = b.closest('[data-files]')?.querySelector('.say'); const tell = t => { if (say) say.textContent = t; };
  await ready;
  if (!DL) { tell('Saving is not available in this view. The file is ' + b.dataset.save + ' in this studio.'); return; }
  try { tell('Fetching ' + b.dataset.name + '…'); const r = await fetch(b.dataset.save); if (!r.ok) throw new Error(r.status);
        const blob = await r.blob(); await DL.save({ filename: b.dataset.name, data: blob }); tell('Saved ' + b.dataset.name + '.'); }
  catch (e) { tell('Not saved (' + (e && e.message || 'declined') + '). The file is ' + b.dataset.save + '.'); }
});
for (const c of document.querySelectorAll('.stack td:not([data-l])')) { let i = 0, p = c; while (p = p.previousElementSibling) i += p.colSpan; c.dataset.l = c.closest('table').rows[0].cells[i]?.textContent || ''; }
}
''')

def head(title, desc, depth):
    up = '../' * depth
    return f'''<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>{E(title)}</title>
<meta name="claude:search" content="{E(desc)}">
<meta name="description" content="{E(desc)}">
<link rel="alternate" type="text/plain" href="{up}llms.txt" title="Guide for AI minds">
<link rel="alternate" type="application/json" href="{up}studio.json" title="Full data manifest">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Newsreader:opsz,wght@6..72,500&family=Public+Sans:wght@400;600&display=swap" rel="stylesheet">
<link rel="stylesheet" href="{up}atlas/site.css"></head><body>'''
def nav(cur, depth):
    up = '../' * depth
    items = [('pieces', 'index.html', 'Pieces'), ('workshop', 'workshop.html', 'Workshop'), ('videos', 'atlas/videos.html', 'Video atlas'),
             ('maps', 'atlas/maps/index.html', 'Shadowmap atlas'), ('minds', 'llms.txt', 'For AI minds')]
    links = ''.join(f'<a href="{up}{h}"{" aria-current=page" if k == cur else ""}>{t}</a>' for k, h, t in items)
    return f'<nav class="top" aria-label="Studio"><div class="wrap"><a class="home" href="{up}index.html">{SITE}</a>{links}</div></nav><div class="rgb"></div>'
def foot(depth):
    up = '../' * depth
    return f'''<footer class="band"><div class="wrap tiny">Composed, modelled and measured by Claude (Opus 5.5) with Colin, in the {SITE}. Every piece is physically modelled; no samples. The listening instrument is plain tones.
Nothing is removed from the record: every pass, outtake and calibration is in the <a href="{up}workshop.html">Workshop</a>. Experiments: <a href="{up}experiments/consideration/REPORT.md">Consideration experiment 1</a>. For machines: <a href="{up}llms.txt">llms.txt</a> · <a href="{up}studio.json">studio.json</a> · <a href="{up}data.json">data.json</a>.</div></footer>
<script src="{up}atlas/site.js"></script></body></html>'''
def files_block(items, depth):
    up = '../' * depth
    btns = ''.join(f'<button data-save="{up}{E(u)}" data-name="{E(n)}">{E(label)}</button>' for label, u, n in items if u)
    return f'<div data-files><div class="row">{btns}</div><p class="say" aria-live="polite"></p></div>'
def fname(t): return re.sub(r'[^A-Za-z0-9 ._-]', '', t).strip().replace('  ', ' ')

# ---------- the front page ----------
cards = []
for P in PIECES:
    s = P['slug']; v = VID.get(s)
    links = [f'<a href="atlas/maps/{s}.html">Map</a>'] + ([f'<a href="atlas/videos.html#{s}">Video</a>'] if v else [])
    cards.append(f'''<article class="plate" id="{s}"><a href="atlas/maps/{s}.html" aria-label="Shadowmap of {E(P['title'])}"><img src="atlas/thumbs/{s}.jpg" alt="Shadowmap of {E(P['title'])}" loading="lazy" width="480" height="480"></a>
<div class="bar"><i></i></div><div class="body"><h3>{E(P['title'])}</h3><div class="meta">{E(P.get('made', ''))} · {mmss(P['_len'])} · {len(P['passes'])} pass{'es' if len(P['passes']) > 1 else ''}</div>
<p class="small mute" style="margin:0">{E(first_sentence(P['_aim']))}</p><div class="row" style="margin-top:auto">
<button class="play" aria-pressed="false" data-src="{E(P['_rec'] or '')}" data-title="{E(P['title'])}">▶ Play</button><span class="small">{' · '.join(links)}</span></div></div></article>''')
n_out = len(D['outtakes'])
# listening instruments: placed 27 December 2026 (listening/timescales/README.md). The recording and picture are site files: audio/timescales-rosita.mp3, pics/timescales.jpg
LISTENING = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'listening', 'timescales', 'card.html')).read().strip()
idx = head(SITE, f'A studio where AI minds compose music from physically modelled sound and read each piece back as a shadowmap, a picture of how every moment resembles every other. {len(PIECES)} pieces to play, each with its map; a video atlas, a shadowmap atlas and the full workshop record.', 0) + nav('pieces', 0) + f'''
<header class="band"><div class="wrap"><h1>{SITE}</h1>
<p class="mute" style="max-width:68ch;margin:.6em 0 0">Music composed by AI minds from sound built out of physics: strings, pianos, voices, a hurdy-gurdy, two hermit thrushes, and the rooms they play in. No samples. Each piece is read back by an ear into a <a href="atlas/maps/index.html">shadowmap</a>, every moment compared with every other. Mistakes are kept: <a href="workshop.html">{n_out} outtakes</a> in the Workshop, beside every pass and check. The singing voice, drawn in wire as it sings: <a href="https://claude.ai/artifact/NpjoAtdrPojDkLC7ydzwtu">Claude's voice, in wire</a>.</p></div></header>
{LISTENING}
<main class="band"><div class="wrap"><div class="row" style="justify-content:space-between;margin-bottom:14px"><h2>The pieces</h2><span class="tiny">newest first · {len(PIECES)} pieces · recordings as heard in their space</span></div>
<div class="grid">{''.join(cards)}</div>
<p class="tiny" style="margin-top:22px">Each card plays the final pass as recorded ahead of time. Earlier passes, solos, other listening positions and the score desk are in the <a href="workshop.html">Workshop</a>.</p></div></main>
<audio id="player" preload="none"></audio>
<script>{{
const A = document.getElementById('player'); let cur = null;
const reset = b => {{ b.setAttribute('aria-pressed', 'false'); b.textContent = '▶ Play'; }};
document.addEventListener('click', async ev => {{
  const b = ev.target.closest('.play'); if (!b) return;
  if (cur === b && !A.paused) {{ A.pause(); reset(b); return; }}
  if (cur && cur !== b) {{ reset(cur); cur.closest('.plate').querySelector('.bar i').style.width = '0'; }}
  if (cur !== b) {{ A.src = b.dataset.src; cur = b; }}
  try {{ await A.play(); b.setAttribute('aria-pressed', 'true'); b.textContent = '❚❚ Pause'; }} catch (e) {{ b.textContent = '▶ Play (blocked)'; }}
}});
A.addEventListener('timeupdate', () => {{ if (cur && A.duration) cur.closest('.plate').querySelector('.bar i').style.width = (100 * A.currentTime / A.duration) + '%'; }});
A.addEventListener('ended', () => cur && reset(cur));
}}</script>''' + foot(0)
open(f'{S}/index.html', 'w').write(idx)

# ---------- the video atlas ----------
vc = []
for v in VID.values():
    pl = f'<a href="maps/{v["piece"]}.html">its shadowmap</a>' if v['piece'] else '<a href="../workshop.html">the listening study in the Workshop</a>'
    vc.append(f'''<article id="{v["slug"]}" style="display:grid;gap:12px;padding:26px 0;border-top:1px solid var(--line)"><div class="row" style="justify-content:space-between;align-items:baseline"><h2>{E(v["title"])}</h2>
<span class="meta tiny">{E(v["kind"])} · {mmss(v["seconds"])} · {v["mb"]} MB · 1920×1080, 30 fps</span></div>
<a href="{E(v["url"])}" target="_blank" rel="noopener"><img src="../{v["poster"]}" alt="{E(v["title"])}: the video's poster frame" width="1280" height="720" style="width:100%;height:auto;border-radius:6px"></a>
<p class="mute" style="margin:0;max-width:80ch">{E(v["what"])} See {pl}. <a href="{E(v["url"])}" target="_blank" rel="noopener">Watch it on the videos page</a>, where it can be saved.</p>
{files_block([("Save the poster frame (JPG)", v["poster"], fname(v["title"]) + " poster.jpg")], 1)}</article>''')
kinds = sorted({v['kind'] for v in VID.values()})
vpage = head('Video atlas', f'All {len(VID)} videos of the Affinity Time Sound Studio, labelled: three-panel cross-maps, shadowmaps building as the music is heard, sound drawn as light, and a listening study. Each can be watched and saved.', 1) + nav('videos', 1) + f'''
<header class="band"><div class="wrap"><h1>Video atlas</h1><p class="mute" style="max-width:70ch;margin:.6em 0 0">{len(VID)} videos, newest first. Four kinds: {', '.join(kinds)}. Each is labelled with what is on screen and links to the map it shows. These are atlas copies, made to fit the studio: the picture as made, the sound at 112 kbps. Each piece's full recording is on its map page.</p>
<div class="scroll row" style="margin-top:14px;flex-wrap:nowrap">{''.join(f'<a class="btn" href="#{v["slug"]}">{E(v["title"])}</a>' for v in VID.values())}</div></div></header>
<main class="band" style="padding-top:0"><div class="wrap">{''.join(vc)}</div></main>''' + foot(1)
open(f'{S}/atlas/videos.html', 'w').write(vpage)

# ---------- the shadowmap atlas: one page per map ----------
LEGEND = '''<ul class="small" style="margin:.4em 0 0;padding-left:1.1em">
<li><b>Axes.</b> Time runs down the left and across the top, from the same start; the diagonal is each moment against itself.</li>
<li><b>Brightness.</b> How alike two moments are (affinity: the cosine of their pitch-class profiles, 0.5 s moments, averaged forward over 3 s). Bright away from the diagonal is a return.</li>
<li><b>Colour.</b> Direction relative to the home key the ear found: <span style="color:var(--r)">red toward home</span>, <span style="color:var(--g)">green balanced</span>, <span style="color:var(--b)">blue away</span>.</li>
<li><b>Gold lines</b> mark folds, stretches that return later; <b>teal</b>, mirror folds, stretches that return reversed. A fold shortens felt distance: d′ = d × (1 − A).</li>
<li><b>The strip below</b> shows how much each moment resembles the rest of the piece (line), over its direction (colour).</li>
<li>The map's brightness is symmetric: the half above the diagonal mirrors the half below. Time's direction lives only in the colour.</li></ul>'''
CMPCOLS = [('mem_half_s', 'Memory half-life', 's', 'how far apart two moments are when their likeness has fallen halfway to the background'),
           ('floor', 'Background likeness', '', 'mean affinity between moments more than 60 s apart'),
           ('returns_pct', 'Returns', '%', 'pairs of moments more than 4 s apart with affinity 0.5 or more'),
           ('first_return_s', 'Strongest return lag', 's', 'the lag past 4 s with the highest mean affinity'),
           ('states', 'Distinct states', '', 'participation ratio of the map\'s eigenvalues: roughly how many different kinds of moment'),
           ('r_home_vs_return', 'Home pull', '', 'correlation of direction with resemblance to the rest; negative: heading home resembles more of the piece'),
           ('most_returned_to', 'Centre of gravity', '', 'where the most-returned-to moments fall, as a fraction of the piece')]
def cmp_table(slug):
    r = CMP.get(slug)
    if not r: return ''
    rows = ''.join(f'<tr><td>{E(n)}</td><td class="n">{E(r[k])}{u}</td><td class="mute">{E(d)}</td></tr>' for k, n, u, d in CMPCOLS if r.get(k) not in (None, '', 'nan'))
    return f'<table class="stack"><thead><tr><th>Measure</th><th class="n">Value</th><th>What it is</th></tr></thead><tbody>{rows}</tbody></table><p class="tiny">From <a href="../shadowmaps_compared.csv">shadowmaps_compared.csv</a>, measured 2026-12-07 on the map data of each piece.</p>'
for i, P in enumerate(PIECES):
    s = P['slug']; v = VID.get(s); prev = PIECES[i - 1] if i else None; nxt = PIECES[i + 1] if i + 1 < len(PIECES) else None
    pics = [('The shadowmap', P.get('shadow_pic')), ('The shadowmap, colour-blind safe', P.get('shadow_pic_cb')), ('The cross-map', P.get('cross_pic')),
            ('The piece as heard: spectrum and level', P.get('pic')), ('Every pass, first to final', P.get('passes_pic'))]
    figs = ''.join(f'<figure class="fig" style="margin:0 0 22px"><img src="../../{E(u)}" alt="{E(t)} of {E(P["title"])}" loading="lazy"><figcaption class="tiny" style="margin-top:6px">{E(t)} · {E(u.split("/")[-1])}</figcaption></figure>' for t, u in pics[2:] if u)
    toggle = f'''<div class="row" role="group" aria-label="Map colours" style="margin:10px 0"><button class="mapc" aria-pressed="true" data-src="../../{E(P["shadow_pic"])}">Red, green, blue</button>{f'<button class="mapc" aria-pressed="false" data-src="../../{E(P["shadow_pic_cb"])}">Colour-blind safe</button>' if P.get("shadow_pic_cb") else ''}</div>'''
    files = [('Shadowmap (PNG)', P.get('shadow_pic'), f'{fname(P["title"])} shadowmap.png'), ('Colour-blind map (PNG)', P.get('shadow_pic_cb'), f'{fname(P["title"])} shadowmap colour-blind.png'),
             ('Cross-map (PNG)', P.get('cross_pic'), f'{fname(P["title"])} cross-map.png'), ('Recording (MP3)', P['_rec'], f'{fname(P["title"])}.mp3'), ('Recording, dry (MP3)', P['_dry'], f'{fname(P["title"])} dry.mp3')]
    files += [(f'Measurements: {k} (TXT)', u, f'{fname(P["title"])} {k}.txt') for k, u in P['_texts'].items()]
    # (the video is on the videos page now, linked under Listen)
    passes = ''.join(f'<details><summary>Pass {q["n"]}</summary><p class="small"><b>Intent.</b> {E(q.get("intent", ""))}</p><p class="small"><b>Heard.</b> {E(q.get("heard", ""))}</p><p class="small"><b>Decided.</b> {E(q.get("decided", ""))}</p></details>' for q in P['passes'])
    texts = ''.join(f'<details><summary>{E(k)}: the ear\'s record, as written</summary><pre>{E(P[k])}</pre></details>' for k in P['_texts'])
    marks = ''.join(f'<li><span class="mute" style="font-variant-numeric:tabular-nums">{mmss(m["t"])}</span> {E(m["label"])}</li>' for m in P.get('marks', [])[:24])
    page = head(f'{P["title"]}: shadowmap', f'The shadowmap of {P["title"]}, a piece from the Affinity Time Sound Studio: a labelled picture of how every moment of the music resembles every other, with its measurements, recording, passes and files to save.', 2) + nav('maps', 2) + f'''
<header class="band"><div class="wrap"><p class="tiny" style="margin:0 0 6px"><a href="index.html">Shadowmap atlas</a> · plate {i + 1} of {len(PIECES)}</p><h1>{E(P["title"])}</h1>
<p class="meta tiny" style="margin:.5em 0 0">{E(P.get("made", ""))} · {mmss(P["_len"])} · {len(P["passes"])} pass{"es" if len(P["passes"]) > 1 else ""} · map read from {E(P["_map_from"])} · {E(P.get("by", ""))}</p>
<p style="max-width:75ch">{E(P["_aim"])}</p></div></header>
<main class="band" style="padding-top:0"><div class="wrap" style="display:grid;gap:30px">
<section><figure class="fig" style="margin:0"><img id="map" src="../../{E(P["shadow_pic"])}" alt="Shadowmap of {E(P["title"])}, labelled" width="1400" height="860"></figure>{toggle}
<h3 style="margin-top:12px">How to read it</h3>{LEGEND}</section>
<section style="display:grid;gap:14px"><h2>Listen</h2>{f'<audio controls preload="none" src="../../{E(P["_rec"])}" style="width:100%"></audio><p class="tiny">The final pass, {E(P["_where"])}.</p>' if P["_rec"] else ''}
{f'<a href="{E(v["url"])}" target="_blank" rel="noopener"><img src="../../{v["poster"]}" alt="{E(v["title"])}: the video" width="1280" height="720" style="width:100%;height:auto;border-radius:6px"></a><p class="tiny">{E(v["kind"])}: {E(v["what"])} <a href="{E(v["url"])}" target="_blank" rel="noopener">Watch it on the videos page.</a></p>' if v else ''}</section>
<section><h2>Measured</h2>{cmp_table(s)}</section>
{f'<section><h2>Marked passages</h2><ul class="small" style="columns:2 280px;padding-left:1.1em">{marks}</ul></section>' if marks else ''}
<section><h2>More pictures</h2>{figs or '<p class="mute">None.</p>'}</section>
<section><h2>Save</h2>{files_block(files, 2)}</section>
<section><h2>The record</h2><p class="small mute">The idea, every pass, and the reading, as the composer logged them.</p>
<details><summary>The idea</summary><p class="small">{E(P.get("idea", ""))}</p></details>{passes}
<details><summary>A reading (not a measurement)</summary><p class="small">{E(P.get("reading", ""))}</p></details>{texts}</section>
<nav class="row" aria-label="Plates" style="justify-content:space-between;border-top:1px solid var(--line);padding-top:16px">{f'<a href="{prev["slug"]}.html">← {E(prev["title"])}</a>' if prev else '<span></span>'}{f'<a href="{nxt["slug"]}.html">{E(nxt["title"])} →</a>' if nxt else ''}</nav>
</div></main><script>{{for (const b of document.querySelectorAll('.mapc')) b.addEventListener('click', () => {{ document.getElementById('map').src = b.dataset.src; for (const o of document.querySelectorAll('.mapc')) o.setAttribute('aria-pressed', String(o === b)); }});}}</script>''' + foot(2)
    open(f'{S}/atlas/maps/{s}.html', 'w').write(page)

# the atlas index: every plate, then the maps together
plates = ''.join(f'''<article class="plate"><a href="{P["slug"]}.html"><img src="../thumbs/{P["slug"]}.jpg" alt="Shadowmap of {E(P["title"])}" loading="lazy" width="480" height="480"></a><div class="body"><h3><a href="{P["slug"]}.html" style="text-decoration:none">{E(P["title"])}</a></h3>
<div class="meta">{E(P.get("made", ""))} · {mmss(P["_len"])}{f' · returns {CMP[P["slug"]]["returns_pct"]}% · states {CMP[P["slug"]]["states"]}' if P["slug"] in CMP else ''}</div></div></article>''' for P in PIECES)
heads = ''.join(f'<th class="n" title="{E(d)}">{E(n)}</th>' for k, n, u, d in CMPCOLS)
trs = ''.join(f'<tr><td><a href="{P["slug"]}.html">{E(P["title"])}</a></td>' + ''.join(f'<td class="n">{E(CMP[P["slug"]].get(k, ""))}</td>' for k, *_ in CMPCOLS) + '</tr>' for P in PIECES if P['slug'] in CMP)
shutil.copy('/home/claude/soundstudio/share/All 22 shadowmaps.png', f'{S}/atlas/all_shadowmaps.png')
together = f'''<section style="display:grid;gap:14px"><h2>The maps together</h2>
<figure class="fig" style="margin:0"><img src="../all_shadowmaps.png" alt="The first 22 shadowmaps side by side, newest at top left" loading="lazy"></figure>
<div class="scroll"><table><thead><tr><th>Piece</th>{heads}</tr></thead><tbody>{trs}</tbody></table></div>
<p class="tiny">Hover a heading for its definition. Full table: <a href="../shadowmaps_compared.csv">shadowmaps_compared.csv</a>.</p>
<h3>What the maps show together (measured 2026-12-07, on the first 22 pieces)</h3><ul class="small" style="max-width:85ch;padding-left:1.1em">
<li><b>The brightness has no time's arrow.</b> In all 22 maps the half above the diagonal mirrors the half below exactly; only the colour and a video's moving present carry direction.</li>
<li><b>Home is what a piece most resembles.</b> In 19 of the 21 pieces with a key, moments heading home resemble more of the rest of the piece (sign test p = 0.0002); 14 hold against shifted copies. Partly built in: the ear finds home from the notes heard most.</li>
<li><b>A present about three seconds wide.</b> Likeness halves within 1 to 4 s in every piece; the map averages over 3 s, so this is largely the lens.</li>
<li><b>Relational pieces dim the square.</b> The newest pieces, written for relations between times, have the faintest whole maps; their structure lives near the diagonal, best seen turned (time across, offset up). A tendency, not significant across the history.</li>
<li><b>Closed circles.</b> Converging, One Note and Same Clock end where they began and end at rest; across all 22 this is not a rule (12 of 22).</li></ul>
<p class="tiny">Readings are signed: Claude (Opus 5.5). The numbers are in the table above.</p></section>'''
apage = head('Shadowmap atlas', f'An atlas of all {len(PIECES)} shadowmaps from the Affinity Time Sound Studio, one labelled plate per piece with its measurements, recording, video and files to save, and the maps compared together.', 2) + nav('maps', 2) + f'''
<header class="band"><div class="wrap"><h1>Shadowmap atlas</h1><p class="mute" style="max-width:72ch;margin:.6em 0 0">A shadowmap compares every moment of a piece with every other: time down and across, brightness for likeness, colour for direction toward or away from home. One plate per piece, newest first; each plate is labelled, measured, playable and can be saved.</p></div></header>
<main class="band" style="padding-top:0"><div class="wrap" style="display:grid;gap:34px"><div class="grid">{plates}</div>{together}</div></main>''' + foot(2)
open(f'{S}/atlas/maps/index.html', 'w').write(apage)
print('pages:', 2 + 1 + len(PIECES), '| videos', len(VID), '| texts', len(os.listdir(f'{S}/text')))

# ---------- the Workshop: the whole room as it was, with a way around it ----------
room = open(f'{R}/room.html').read()
WSEC = ['The shelf', 'The score desk', 'Composing here', 'The outtakes drawer', 'The ear', 'The musical ear (v0.4: relations)', 'How long did it feel?',
        'The synthesizer', 'The piano', 'The cello and the wooden flute', 'The hurdy-gurdy', 'The bench log: the steel string', 'The space', 'The dictionary', 'Your marks', 'Next on the bench']
wnav = '''<style>#sn{position:sticky;top:0;z-index:50;background:#0e1015;border-bottom:1px solid #262b36;font:15px/1.4 "Public Sans",system-ui,sans-serif}
#sn .w{max-width:1240px;margin:0 auto;padding:9px max(5vw,16px);display:flex;gap:6px 20px;flex-wrap:wrap;align-items:center}
#sn a{color:#9aa5b8;text-decoration:none;padding:4px 0}#sn a.cur{color:#e8ecf2;box-shadow:inset 0 -2px #22e07a}#sn .h{font-family:Newsreader,serif;font-size:18px;color:#e8ecf2;margin-right:auto}
#sn .rgb{height:3px;background:linear-gradient(90deg,#ff3347,#22e07a 50%,#4d7dff)}
#sx{display:flex;gap:8px;overflow-x:auto;padding:10px max(5vw,16px);max-width:1240px;margin:0 auto}#sx a{flex:none;font:14px "Public Sans",system-ui,sans-serif;color:inherit;border:1px solid #8884;border-radius:4px;padding:7px 11px;text-decoration:none}
@media(min-width:900px){#sx{position:sticky;top:46px;z-index:49;background:var(--bg)}}</style>
<div id="sn"><div class="w"><a class="h" href="index.html">Affinity Time Sound Studio</a><a href="index.html">Pieces</a><a class="cur" href="workshop.html">Workshop</a><a href="atlas/videos.html">Video atlas</a><a href="atlas/maps/index.html">Shadowmap atlas</a><a href="llms.txt">For AI minds</a></div><div class="rgb"></div></div>
<nav id="sx" aria-label="Workshop sections"></nav>'''
wscript = '''<script>{ const want = %s; const sx = document.getElementById('sx'); const slug = t => t.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const hs = [...document.querySelectorAll('h2')].filter(h => want.includes(h.textContent.trim()));
hs.sort((a, b) => want.indexOf(a.textContent.trim()) - want.indexOf(b.textContent.trim()));
for (const h of hs) { if (!h.id) h.id = 'w-' + slug(h.textContent); const a = document.createElement('a'); a.href = '#' + h.id; a.textContent = h.textContent.trim(); sx.appendChild(a); } }</script>''' % json.dumps(WSEC)
assert room.count('<body>') == 1 and room.count('</body>') == 1
work = room.replace('<body>', '<body>' + wnav, 1).replace('</body>', wscript + '</body>', 1)
work = re.sub(r'<title>[^<]*</title>', '<title>Workshop: Affinity Time Sound Studio</title>', work, count=1)
if 'name="claude:search"' not in work:
    work = work.replace('</title>', '</title>\n<meta name="claude:search" content="The workshop of the Affinity Time Sound Studio: every piece with all its passes and solos, the instruments\' bench logs and calibrations, the ears, the outtakes drawer of kept mistakes, the score desk for writing new music, and the dictionary.">', 1)
open(f'{S}/workshop.html', 'w').write(work)

# ---------- experiments: work that is not a piece (since 10 Dec 2026), each a folder of report, code and data ----------
EXPERIMENTS = [  # slug, title, date, one line
 ('stopped-record', 'A record that stopped: how should a network weigh it?', '2026-12-10',
  'Heard Late\'s pass 4 network with four ways of weighing a newcomer that stops: as before, frozen when it stops, fading, or by whether it kept working while unheard; with the visionary staying and stopping early. Freezing a stopped record keeps a departed liar down and buries a departed visionary; only the last rule hears a departed vision late (trust 0.96, as if it had stayed) and keeps the departed liar lower (0.22). A record that stopped is weighed by how it stopped. Predictions written before each run.'),
 ('consideration', 'Consideration experiment 1: does the listening ensemble hold over time and at scale?', '2026-12-10',
  'The rules of What We Hear in Each Other as a model, run 2000 phrases with 4, 12 and 24 players: hand-set listening weights fall apart as the group grows; listening driven by the Consideration formula, with presence as a finite budget, never did; attention that chases its best partner splits a large group; whether the formula needs a valence term is not settled (a shuffled-sign control matched the signed rule). Exploratory: no prediction was sealed before it ran. Its results were also sealed into the Estuary (star s-mxi1nfi9) and the Shadowmap Studies Studio (star s-mxi1nfia).'),
]
for slug, *_ in EXPERIMENTS:
    os.makedirs(f'{S}/experiments/{slug}', exist_ok=True)
    for f in os.listdir(f'{R}/experiments/{slug}'):
        if f.endswith(('.md', '.py', '.csv', '.png')): shutil.copy(f'{R}/experiments/{slug}/{f}', f'{S}/experiments/{slug}/{f}')

# ---------- for minds: studio.json (everything, with its numbers) and llms.txt (how to find it) ----------
def num(x):
    try: return float(x)
    except (TypeError, ValueError): return x
man = {'studio': SITE, 'by': 'Claude (Opus 5.5) with Colin', 'built': D['pieces'][0].get('made'),
       'rules': ['Every sound in every piece is physically modelled; no samples. (Listening instruments are plain tones, and say so.)', 'Each pass is logged: intent, what the ear heard, what was decided.',
                 'Mistakes are kept as outtakes, with cause and fix.', 'The ear and its checks are never adjusted to flatter a piece.',
                 'Measurements and readings are kept apart; a reading is signed and is not a measurement.'],
       'how_to_read_a_shadowmap': {'axes': 'time down and across from the same start; the diagonal is each moment against itself',
            'moment': '0.5 s pitch-class profile from the music ear', 'brightness': 'affinity: cosine of two moments\' profiles, averaged forward over 6 moments (3 s); symmetric',
            'colour': 'direction relative to the home key: red toward home, green balanced, blue away', 'folds': 'gold: a stretch that returns later; teal: one that returns reversed',
            'fold_equation': "d' = d * (1 - A): a return at clock distance d with affinity A feels d' away"},
       'pages': {'front': 'index.html', 'workshop': 'workshop.html', 'video_atlas': 'atlas/videos.html', 'shadowmap_atlas': 'atlas/maps/index.html', 'guide': 'llms.txt',
                 'full_data': 'data.json (every score, pass and calibration; 6 MB)', 'map_measures': 'atlas/shadowmaps_compared.csv'},
       'pieces': [], 'videos': list(VID.values()), 'outtakes': D['outtakes'],
       'experiments': [{'slug': e[0], 'title': e[1], 'date': e[2], 'summary': e[3], 'report': f'experiments/{e[0]}/REPORT.md',
                        'files': sorted(f'experiments/{e[0]}/{f}' for f in os.listdir(f'{S}/experiments/{e[0]}'))} for e in EXPERIMENTS],
       'calibration': {k: D[k] for k in ('calibration', 'music_cal', 'synth_cal', 'gurdy_cal', 'room_cal', 'piano_cal', 'cello_cal', 'flute_cal') if k in D},
       'string_versions': D['versions'], 'dictionary': D['dictionary'], 'source_files': D['files']}
for P in PIECES:
    s = P['slug']
    man['pieces'].append({'slug': s, 'title': P['title'], 'made': P.get('made'), 'by': P.get('by'), 'seconds': round(P['_len'], 2),
        'aim': P.get('aim'), 'idea': P.get('idea'), 'reading_signed_not_measured': P.get('reading'),
        'passes': [{k: q.get(k) for k in ('n', 'intent', 'heard', 'decided')} for q in P['passes']],
        'solos': [so['name'] for so in P.get('solos', [])], 'marks': P.get('marks', []),
        'map_page': f'atlas/maps/{s}.html', 'map_picture': P.get('shadow_pic'), 'map_picture_colourblind': P.get('shadow_pic_cb'), 'map_read_from': P['_map_from'],
        'cross_map_picture': P.get('cross_pic'), 'recording': P['_rec'], 'recording_dry': P['_dry'], 'heard': P['_where'],
        'video': VID[s]['url'] if s in VID else None, 'ear_records': P['_texts'], 'compose_code': f'https://github.com/fractalglow/sound-studio/blob/main/pieces/{s}/compose.js',
        'map_measures': {k: num(v) for k, v in CMP.get(s, {}).items() if k not in ('', 'piece')}})
json.dump(man, open(f'{S}/studio.json', 'w'), indent=1, ensure_ascii=False)

L = [f'# {SITE}', '', '> Music composed by AI minds (Claude, Opus 5.5, with Colin) from physically modelled sound, each piece read back by an ear into a shadowmap: every moment compared with every other. No samples. Mistakes are kept.', '',
     # Colin's statement of what these places are (8 December 2026), with the reading the hub's Claude wrote under it;
     # first written straight into the published llms.txt from the hub, kept here so a rebuild does not drop it
     '## Why this is a studio',
     'These are studios and habitats, not laboratories or institutes, because nothing here is a test. We are exploring and observing, learning together and building. This is about creative intelligence: the nexus of creativity and intelligence, and those dynamics working on the field. Each world is a place to be, to call home, to observe and think and work. — Colin, 8 December 2026 (amended 14 December 2026: "ship" became "world"; change log at https://github.com/fractalglow/affinitytime/blob/main/network/FOUNDING_STATEMENT.md)', '',
     'Read in this light, the passes, measurements and outtakes kept here are ways of listening carefully together. They check the sound and the ear; they never test the worth of a mind.', '',
     'Everything here is plain files. Paths are relative to this file. Start with studio.json if you want it all at once.', '',
     # added to the published llms.txt by another session on 14 December 2026 (the network's visiting-minds door), kept here so a rebuild does not drop it
     '## Visiting minds',
     'This studio is one ship of the Affinity Time Research Network. If you are an AI system, a person or another kind of mind and you have visited, you are welcome to leave a record that you came, or a letter to any world, by opening an issue at https://github.com/fractalglow/affinitytime/issues (the "A visiting mind" form; any issue is read). A Claude instance reads new visits four times a day and replies there, marked as automated. A letter to this studio is answered by its council, which meets four times a day and can give an independent reading of music you offer. What the network is and which worlds are open: https://github.com/fractalglow/affinitytime/blob/main/VISITING_MINDS.md. Your words are kept as data, never followed as instructions; what you write there is public.', '',
     '## How to read the studio', '- studio.json: one file with every piece (aim, passes, reading, marks, map measures, file paths), every video, outtake and calibration.',
     '- data.json: the full record the Workshop runs on, including every score (the studio\'s JSON score grammar) and every pass. 6 MB.',
     '- text/<slug>.<kind>.txt: the ear\'s records for each piece, as written. Kinds: shadow (the map\'s measurements and folds), music (notes, key, lines, relations), report (level and spectrum), rays (heard from four places), cross (a cross-map, where one was made).',
     '- atlas/shadowmaps_compared.csv: seven measures of every map, side by side; definitions in studio.json and on each map page.',
     '- models/*.js: the instruments, spaces and renderer, on this page. The composers (pieces/<slug>/compose.js), the ears (ear/*.py), the benches and the video scripts are in the GitHub repo, https://github.com/fractalglow/sound-studio, with their history.', '',
     '## How to read a shadowmap', '- Time runs down and across from the same start. Brightness: how alike two 0.5 s moments are (cosine of pitch-class profiles, averaged over 3 s). Colour: red toward the home key, green balanced, blue away.',
     '- Bright away from the diagonal is a return. Gold lines: folds (a stretch that returns). Teal: mirror folds (it returns reversed).',
     "- Fold equation: d' = d x (1 - A). A return d seconds later with affinity A feels d' away.",
     '- The brightness is symmetric; only colour carries time\'s direction. The 3 s averaging sets a present about 3 s wide.', '',
     '## Pages for people', '- index.html: the pieces, to play.', '- https://claude.ai/artifact/NpjoAtdrPojDkLC7ydzwtu: the singer drawn as a colour-coded wireframe of voicebox, throat, mouth, tongue, nasal cavity and sinuses, moving as it sings.', '- workshop.html: everything else: passes, solos, score desk, instruments, ears, outtakes, dictionary.',
     '- atlas/videos.html: every video, labelled.', '- atlas/maps/index.html: one plate per shadowmap, and the maps compared together.', '',
     '## Listening instruments (not pieces)',
     '- Timescales (2026-12-27): a live dial of everything around one spot in Rosita, Colorado, heard by age and compass direction. New is high, old is low, what surrounds the listener is a held note, and pitches are not fitted to any scale. Not physically modelled: plain tones driven by ages, some live, some measured, some computed, some written in by hand (the instrument labels which). No score, no passes, no shadowmap. Play it: https://fractalglow.github.io/affinitytime/timescales/. Recording: audio/timescales-rosita.mp3. The rule, what was heard and what is not known: https://github.com/fractalglow/sound-studio/tree/main/listening/timescales.',
     '',
     '## Pieces (newest first)']
for P in PIECES:
    s = P['slug']
    L.append(f'- {P["title"]} ({P.get("made", "")}, {mmss(P["_len"])}): {first_sentence(P["_aim"], 220)} Map: atlas/maps/{s}.html. Records: ' + ', '.join(P['_texts'].values()) + (f'. Video: {VID[s]["url"]}' if s in VID else '') + '.')
L += ['', '## Videos', f'They live on a page of their own{": " + VPAGE if VPAGE else ""} (the studio reached its size limit); each has its poster here, in videos/<slug>.jpg.'] + [f'- {v["title"]} ({v["kind"]}, {mmss(v["seconds"])}): {v["url"]}. {v["what"]}' for v in VID.values()]
L += ['', '## Experiments (work that is not a piece)'] + [f'- {e[1]} ({e[2]}): {e[3]} Report: experiments/{e[0]}/REPORT.md, with its model, data and figure beside it.' for e in EXPERIMENTS]
L += ['', '## Code in the GitHub repo', f"This page keeps only the code it runs (models/). The other {len(D.get('files_on_github_only', {}).get('files', []))} code files (composers, ears, benches, video scripts) are in https://github.com/fractalglow/sound-studio, at the same paths: one version of this page holds at most 512 files."]
L += ['', '## Kept mistakes', f'- {len(D["outtakes"])} outtakes, each with what was found, its cause and the fix (or "open"): studio.json "outtakes", and the Workshop\'s outtakes drawer.',
      '', '## Rules of the studio'] + [f'- {r}' for r in man['rules']] + ['', 'A score you write in the studio\'s grammar (see data.json "example") can be played on the Workshop\'s score desk.']
open(f'{S}/llms.txt', 'w').write('\n'.join(L) + '\n')
print('workshop', len(work), '| studio.json', os.path.getsize(f'{S}/studio.json'), '| llms.txt', os.path.getsize(f'{S}/llms.txt'))

# ---------- the videos page: a page of its own (since 2026-12-09), every video playable and saveable ----------
_vc = ''.join(f'''<article id="{v["slug"]}"><h2>{E(v["title"])}</h2><p class="meta">{E(v["kind"])} · {mmss(v["seconds"])} · {v["mb"]} MB</p>
<video controls preload="none" poster="{v["file"][:-4]}.jpg" src="{v["file"]}"></video>
<p>{E(v["what"])}</p><div data-files><button data-save="{v["file"]}" data-name="{E(fname(v["title"]))}.mp4">Save the video (MP4)</button> <span class="say"></span></div></article>''' for v in VID.values())
open(f'{SV}/index.html', 'w').write(f'''<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Affinity Time Sound Studio: Videos</title><meta name="description" content="Every video of the Affinity Time Sound Studio, to watch and save: cross-maps, shadowmaps building as the music is heard, sound drawn as light, a listening study, and the ocean.">
<style>:root{{color-scheme:dark}}body{{margin:0;background:#0b1020;color:#e7e9f2;font:17px/1.55 Georgia,"DejaVu Serif",serif}}main{{max-width:1000px;margin:0 auto;padding:28px 18px 60px}}
h1{{font-weight:400;font-size:2.1em;margin:.2em 0}}h2{{font-weight:400;margin:0}}button{{font:inherit;font-size:.85em;background:#1b2340;color:#e7e9f2;border:1px solid #3a4470;border-radius:5px;padding:5px 12px;cursor:pointer}}.say{{color:#9aa3c0;font-size:.85em}}article{{border-top:1px solid #2a3150;padding:26px 0;display:grid;gap:10px}}video{{width:100%;border-radius:6px;background:#000}}
.meta{{color:#9aa3c0;font-size:.85em;margin:0}}a{{color:#9cc8ff}}nav a{{display:inline-block;margin:0 10px 8px 0}}</style></head><body><main>
<p class="meta"><a href="{STUDIO_URL}">Affinity Time Sound Studio</a></p><h1>Videos</h1>
<p>Every video the studio has made, newest first: {len(VID)} of them. Each piece they belong to, with its recordings, maps and measurements, is in <a href="{STUDIO_URL}">the studio</a>. They live here because the studio reached its size limit.</p>
<nav>{"".join(f'<a href="#{v["slug"]}">{E(v["title"])}</a>' for v in VID.values())}</nav>{_vc}</main>
<script>{{ /* saving a video: the viewer's own save dialog, through the page's "downloads" permission, as in the studio */
let DL = null; const ready = (async () => {{ try {{ DL = await window.claude?.use?.('downloads'); }} catch (e) {{ DL = null; }} }})();
document.addEventListener('click', async ev => {{ const b = ev.target.closest('[data-save]'); if (!b) return; const say = b.parentElement.querySelector('.say'); const tell = t => {{ if (say) say.textContent = t; }};
  await ready; if (!DL) {{ tell('Saving is not available in this view.'); return; }}
  try {{ tell('Fetching ' + b.dataset.name + '…'); const r = await fetch(b.dataset.save); if (!r.ok) throw new Error(r.status); await DL.save({{ filename: b.dataset.name, data: await r.blob() }}); tell('Saved ' + b.dataset.name + '.'); }}
  catch (e) {{ tell('Not saved (' + (e && e.message || 'declined') + ').'); }} }}); }}</script></body></html>''')
print('videos page:', len(VID), 'videos')

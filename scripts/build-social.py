"""Draws public/social/<pack>.jpg (1200x630), the picture shown when a link to a pack is shared: its name and
its first three avatars, laid out like the top of the pack page. JPEG, because some networks do not show WebP.
Only packs that are new or have changed are drawn again (scripts/social-state.json). Read-only on pCloud."""
import concurrent.futures, hashlib, io, json, pathlib, sys, time, urllib.parse, urllib.request
from PIL import Image, ImageChops, ImageDraw, ImageFilter, ImageFont

ROOT = pathlib.Path(__file__).resolve().parents[1]
OUT = ROOT / 'public/social'
STATE = ROOT / 'scripts/social-state.json'
DESIGN = 2  # raise it to draw every picture again after changing the design
W, H = 1200, 630
S = 2  # supersampling for smooth corners
BG, LIME, TEXT, MUTED = '#0c0e0f', '#d8f36a', '#f4f5f0', '#a4aba6'
FACE = 330  # size of one avatar

catalog = json.loads((ROOT / 'public/data/catalog.json').read_text('utf8'))
config = json.loads((ROOT / 'public/site-config.json').read_text('utf8'))
state = json.loads(STATE.read_text('utf8')) if STATE.exists() else {}
OUT.mkdir(exist_ok=True)


def font(bold, size):
    for name in (['segoeuib.ttf', 'arialbd.ttf', 'DejaVuSans-Bold.ttf'] if bold else ['segoeui.ttf', 'arial.ttf', 'DejaVuSans.ttf']):
        try:
            return ImageFont.truetype(name, size)
        except OSError:
            pass
    return ImageFont.load_default(size)


def amount(p):
    kind = '' if not p['animated'] else ' · Animated' if p['animated'] == p['count'] else f" · {p['animated']:,} animated"
    return f"{p['count']:,} {'avatar' if p['count'] == 1 else 'avatars'}{kind}"


def key(p):
    parts = [DESIGN, p['title'], p['platform'], amount(p), [a['id'] for a in p['preview'][:3]]]
    return hashlib.sha256(json.dumps(parts, ensure_ascii=False).encode()).hexdigest()[:16]


def picture(fileid):
    url = f"{config['apiOrigin']}/getpubthumb?" + urllib.parse.urlencode({'code': config['shareCode'], 'fileid': fileid, 'size': '400x400', 'crop': 1})
    for attempt in range(4):
        try:
            with urllib.request.urlopen(url, timeout=60) as r:
                img = Image.open(io.BytesIO(r.read()))
                img.load()
            return img.convert('RGBA')
        except Exception:
            if attempt == 3:
                raise
            time.sleep(2 + attempt * 3)


def card(face):
    """One avatar with rounded corners and a dark edge, on a transparent square with room for its shadow."""
    size, edge = FACE * S, 5 * S
    face = face.resize((size, size), Image.LANCZOS)
    plate = Image.new('RGBA', (size, size), '#1c2022')
    plate.alpha_composite(face)
    mask = Image.new('L', (size, size), 0)
    ImageDraw.Draw(mask).rounded_rectangle([0, 0, size - 1, size - 1], 44 * S, fill=255)
    room = 60 * S
    out = Image.new('RGBA', (size + room * 2, size + room * 2), (0, 0, 0, 0))
    ImageDraw.Draw(out).rounded_rectangle([room - edge, room - edge, room + size + edge, room + size + edge], 49 * S, fill=BG)
    out.paste(plate, (room, room), mask)
    return out


def shadowed(base, layer, at):
    """Pastes a card with a soft shadow under it."""
    alpha = Image.new('L', base.size, 0)
    alpha.paste(layer.getchannel('A'), (at[0], at[1] + 14 * S))
    alpha = alpha.resize((base.width // 8, base.height // 8)).filter(ImageFilter.GaussianBlur(5)).resize(base.size)
    base.paste('#000000', mask=alpha.point(lambda v: v * 6 // 10))
    base.paste(layer, at, layer)


def wrap(draw, text, face, width):
    lines = []
    for word in text.split():
        if lines and draw.textlength(f'{lines[-1]} {word}', font=face) <= width:
            lines[-1] += ' ' + word
        else:
            lines.append(word)
    return lines


glow = Image.new('L', (W // 4, H // 4), 0)
ImageDraw.Draw(glow).ellipse([W // 4 - 190, -70, W // 4 + 60, 180], fill=24)
glow = glow.filter(ImageFilter.GaussianBlur(38)).resize((W * S, H * S), Image.BICUBIC)
logo = Image.open(ROOT / 'public/icon-512.png').convert('RGBA').crop((96, 96, 416, 416))


def draw_pack(p):
    img = Image.new('RGB', (W * S, H * S), BG)
    img.paste(LIME, mask=glow)
    cards = [card(picture(a['id'])) for a in p['preview'][:3]]
    # Same order as on the pack page: the first avatar in front, the others behind it, slightly tilted.
    cx, cy = 880 * S, 318 * S
    places = {1: [(0, 0, 0, 1.25)], 2: [(-84, -30, 0, .94), (118, 58, -8, .86)], 3: [(0, -44, 0, .9), (-156, 66, 8, .8), (156, 66, -8, .8)]}[len(cards)]
    for layer, (dx, dy, tilt, scale) in reversed(list(zip(cards, places))):
        if scale != 1:
            layer = layer.resize((int(layer.width * scale),) * 2, Image.LANCZOS)
        if tilt:
            layer = layer.rotate(tilt, Image.BICUBIC, expand=True)
        shadowed(img, layer, (cx + dx * S - layer.width // 2, cy + dy * S - layer.height // 2))
    d = ImageDraw.Draw(img)
    x, width = 72 * S, 485 * S
    for size in range(84, 35, -4):
        face = font(True, size * S)
        lines = wrap(d, p['title'], face, width)
        if len(lines) <= (2 if size > 64 else 3 if size > 44 else 4) and max(d.textlength(l, font=face) for l in lines) <= width:
            break
    step = int(size * 1.08) * S
    block = 54 * S + step * len(lines) + 62 * S
    y = (H * S - block) // 2 - 34 * S
    label = p['platform'].upper()
    at = x
    for letter in label:  # letter-spaced like the small labels of the site
        d.text((at, y), letter, font=font(True, 25 * S), fill=LIME)
        at += d.textlength(letter, font=font(True, 25 * S)) + 3 * S
    y += 50 * S
    for line in lines:
        d.text((x, y), line, font=face, fill=TEXT)
        y += step
    d.text((x, y + 22 * S), amount(p), font=font(False, 32 * S), fill=MUTED)
    mark = logo.resize((54 * S, 54 * S), Image.LANCZOS)
    img.paste(mark, (x - 4 * S, 528 * S), mark)
    d.text((x + 62 * S, 538 * S), 'AVATARIUM', font=font(True, 26 * S), fill=TEXT)
    img.resize((W, H), Image.LANCZOS).save(OUT / f"{p['id']}.jpg", 'JPEG', quality=75, optimize=True, progressive=True)
    return p['id']


keys = {p['id']: key(p) for p in catalog['packs']}
only = set(sys.argv[1:])
todo = [p for p in catalog['packs'] if (p['id'] in only if only else state.get(p['id']) != keys[p['id']] or not (OUT / f"{p['id']}.jpg").exists())]
with concurrent.futures.ThreadPoolExecutor(6) as pool:
    for done in pool.map(draw_pack, todo):
        state[done] = keys[done]
stale = [f for f in OUT.glob('*.jpg') if f.stem not in keys]
for f in stale:
    f.unlink()
STATE.write_text(json.dumps({k: state[k] for k in sorted(state) if k in keys}, indent=0) + '\n', encoding='utf8', newline='\n')
total = sum(f.stat().st_size for f in OUT.glob('*.jpg'))
print(f'Sharing pictures: {len(keys)} ({len(todo)} drawn, {len(stale)} removed), {total / 1e6:.1f} MB')

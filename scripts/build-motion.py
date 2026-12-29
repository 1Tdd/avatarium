"""Small moving copies of the avatars listed in src/content/motion.json, shown on the home page.
Each one gets public/motion/<id>.webp and a still picture, <id>-still.webp, for visitors who prefer no motion.
Only missing files are made; files no longer listed are removed. Read-only on pCloud."""
import io, json, pathlib, urllib.parse, urllib.request, zipfile
from PIL import Image

ROOT = pathlib.Path(__file__).resolve().parents[1]
OUT = ROOT / 'public/motion'
SIZE = 192
FRAME_MS = 80
LONGEST_MS = 6000

config = json.loads((ROOT / 'public/site-config.json').read_text('utf8'))
wanted = json.loads((ROOT / 'src/content/motion.json').read_text('utf8'))
OUT.mkdir(exist_ok=True)


def original(fileid):
    url = f"{config['apiOrigin']}/getpubzip?" + urllib.parse.urlencode({'code': config['shareCode'], 'fileids': fileid, 'filename': 'picture.zip'})
    with urllib.request.urlopen(url, timeout=60) as r:
        archive = zipfile.ZipFile(io.BytesIO(r.read()))
    return Image.open(io.BytesIO(archive.read(archive.namelist()[0])))


def small(frame):
    frame = frame.convert('RGBA')
    side = min(frame.size)
    left, top = (frame.width - side) // 2, (frame.height - side) // 2
    square = frame.crop((left, top, left + side, top + side)).resize((SIZE, SIZE), Image.LANCZOS)
    # No transparent corners: they cost bytes and the page rounds the picture anyway.
    back = Image.new('RGBA', square.size, (21, 24, 26, 255))
    back.alpha_composite(square)
    return back.convert('RGB')


def frames(picture):
    """The animation at an even pace: one frame every FRAME_MS, whatever the original timing."""
    result, clock, due = [], 0, 0
    for i in range(getattr(picture, 'n_frames', 1)):
        picture.seek(i)
        clock += picture.info.get('duration') or 100
        if clock > due:
            # A long pause in the original becomes one frame with a longer duration.
            steps = max(1, round((clock - due) / FRAME_MS))
            result.append((small(picture), steps * FRAME_MS))
            due += steps * FRAME_MS
        if clock >= LONGEST_MS:
            break
    return result


for item in wanted:
    moving, still = OUT / f"{item['id']}.webp", OUT / f"{item['id']}-still.webp"
    if moving.exists() and still.exists():
        continue
    made = frames(original(item['id']))
    pictures = [f for f, _ in made]
    pictures[0].save(still, 'WEBP', quality=80, method=6)
    pictures[0].save(moving, 'WEBP', save_all=True, append_images=pictures[1:], duration=[d for _, d in made], loop=0, quality=52, method=6, minimize_size=True)
    print(f"{item['name']}: {len(made)} frames, {moving.stat().st_size / 1e3:.0f} KB")
listed = {f"{x['id']}{end}.webp" for x in wanted for end in ('', '-still')}
for f in OUT.glob('*.webp'):
    if f.name not in listed:
        f.unlink()
print(f"Motion: {len(wanted)} avatars, {sum(f.stat().st_size for f in OUT.glob('*.webp')) / 1e6:.2f} MB")

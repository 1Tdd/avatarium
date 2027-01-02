"""Saves the pack covers (the first pictures of every pack) as small WebP files in public/covers,
so the home page and the catalog load them from the website instead of asking pCloud each time.
Only new covers are downloaded; covers no pack uses any more are removed. Read-only on pCloud."""
import concurrent.futures, io, json, pathlib, time, urllib.parse, urllib.request
from PIL import Image

ROOT = pathlib.Path(__file__).resolve().parents[1]
OUT = ROOT / 'public/covers'
SIZE = 240  # the size the site asks pCloud for today, so the pictures look the same

catalog = json.loads((ROOT / 'public/data/catalog.json').read_text('utf8'))
config = json.loads((ROOT / 'public/site-config.json').read_text('utf8'))
wanted = {a['id'] for p in catalog['packs'] for a in p['preview'] + p.get('dark', {}).get('preview', [])}
OUT.mkdir(exist_ok=True)


def save(fileid):
    url = f"{config['apiOrigin']}/getpubthumb?" + urllib.parse.urlencode({'code': config['shareCode'], 'fileid': fileid, 'size': f'{SIZE}x{SIZE}', 'crop': 1})
    for attempt in range(4):
        try:
            with urllib.request.urlopen(url, timeout=60) as r:
                data = r.read()
            img = Image.open(io.BytesIO(data))
            img.load()
            break
        except Exception:
            if attempt == 3:
                raise
            time.sleep(2 + attempt * 3)
    img = img.convert('RGBA' if 'A' in img.getbands() or 'transparency' in img.info else 'RGB')
    img.save(OUT / f'{fileid}.webp', 'WEBP', quality=82, method=6)


missing = sorted(x for x in wanted if not (OUT / f'{x}.webp').exists())
with concurrent.futures.ThreadPoolExecutor(8) as pool:
    for _ in pool.map(save, missing):
        pass
stale = [f for f in OUT.glob('*.webp') if f.stem not in wanted]
for f in stale:
    f.unlink()
total = sum(f.stat().st_size for f in OUT.glob('*.webp'))
print(f'Covers: {len(wanted)} ({len(missing)} new, {len(stale)} removed), {total / 1e6:.1f} MB')

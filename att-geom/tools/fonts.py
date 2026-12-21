"""Подмножества шрифтов для офлайн-HTML: Inter (текст), Inter Display (крупные заголовки),
DejaVu Sans — только для знаков, которых нет в Inter (∠ ⊥ ∈ …). Символы собираются из content/ и src/."""
import json, os, glob, base64, io
from fontTools import subset
from fontTools.ttLib import TTFont
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'assets', 'fonts'); os.makedirs(OUT, exist_ok=True)
chars = set(chr(c) for c in range(0x20, 0x7F)) | set('АБВГДЕЁЖЗИЙКЛМНОПРСТУФХЦЧШЩЪЫЬЭЮЯабвгдеёжзийклмнопрстуфхцчшщъыьэюя№«»—–…·×−±√²³⁴½¾°∠△⊥⇒→←≤≥≠≈∈αβγδπ₁₂✓’“”')
for p in glob.glob(os.path.join(ROOT, 'content', '*')) + glob.glob(os.path.join(ROOT, 'src', '*')):
    if os.path.isfile(p) and p.endswith(('.js', '.json', '.css')): chars |= set(open(p, encoding='utf-8').read())
chars = {c for c in chars if ord(c) >= 0x20}
SRC = '/usr/share/fonts/opentype/inter/'
FACES = [('Inter', 400, 'Inter-Regular.otf'), ('Inter', 500, 'Inter-Medium.otf'), ('Inter', 600, 'Inter-SemiBold.otf'), ('Inter', 700, 'Inter-Bold.otf'),
         ('Inter', 500, 'Inter-MediumItalic.otf', 'italic'),
         ('Inter Display', 600, 'InterDisplay-SemiBold.otf'), ('Inter Display', 700, 'InterDisplay-Bold.otf')]
faces = []; cover = {}
def sub(src, family, weight, style, text, name):
    f = TTFont(src); cmap = f.getBestCmap(); have = ''.join(c for c in sorted(text) if ord(c) in cmap)
    opts = subset.Options(); opts.flavor = 'woff2'; opts.layout_features = ['kern', 'liga', 'calt', 'tnum', 'case', 'ss01', 'cv11']; opts.name_IDs = ['*']; opts.notdef_outline = True
    s = subset.Subsetter(opts); s.populate(text=have); s.subset(f)
    buf = io.BytesIO(); f.flavor = 'woff2'; f.save(buf); data = buf.getvalue()
    open(os.path.join(OUT, name), 'wb').write(data)
    faces.append({'family': family, 'weight': weight, 'style': style, 'file': name, 'bytes': len(data)}); cover[f'{family} {weight} {style}'] = have
    return set(have)
covered = set()
for fam, w, fn, *st in FACES:
    covered |= sub(SRC + fn, fam, w, st[0] if st else 'normal', chars, fn.replace('.otf', '.woff2'))
missing = ''.join(sorted(c for c in chars if c not in covered and not c.isspace()))
dv = '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf'
if missing and os.path.exists(dv):
    got = sub(dv, 'DejaVu Sans', 400, 'normal', set(missing), 'DejaVuSans-fallback.woff2')
    sub('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', 'DejaVu Sans', 700, 'normal', set(missing), 'DejaVuSans-Bold-fallback.woff2')
    missing = ''.join(c for c in missing if c not in got)
json.dump({'faces': faces, 'missing': missing, 'chars': len(chars)}, open(os.path.join(OUT, 'faces.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
json.dump(cover, open(os.path.join(OUT, 'coverage.json'), 'w', encoding='utf-8'), ensure_ascii=False)
print('chars', len(chars), 'faces', len(faces), 'total KB', sum(f['bytes'] for f in faces) // 1024, 'still missing:', repr(missing))

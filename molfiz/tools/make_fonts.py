#!/usr/bin/env python3
"""Сабсет шрифтов под реально используемые символы. Запуск: FONT_SRC=<dir с node_modules inter-ui, jetbrains-mono, @fontsource/oswald|caveat> python tools/make_fonts.py"""
import os, sys, json, glob, shutil, re
from fontTools import subset
from fontTools.ttLib import TTFont

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
SRC = os.environ.get('FONT_SRC')
OUT = os.path.join(ROOT, 'assets/fonts')
os.makedirs(OUT, exist_ok=True)

chars = set()
for f in glob.glob(ROOT + '/src/**/*.js', recursive=True) + glob.glob(ROOT + '/src/*.css'):
    chars |= set(open(f, encoding='utf8').read())
chars |= set(chr(c) for c in range(0x20, 0x7f))
chars |= set('АБВГДЕЁЖЗИЙКЛМНОПРСТУФХЦЧШЩЪЫЬЭЮЯабвгдеёжзийклмнопрстуфхцчшщъыьэюя')
chars |= set('ӘәҒғҚқҢңӨөҰұҮүҺһІі')
chars |= set('π≈√²₀₁₂₃₄₅₆₇₈₉·×−—–«»≠περίμέτρον№°▸→← ')
chars = {c for c in chars if c >= ' ' and c not in '\u007f'}
text = ''.join(sorted(chars))
open(os.path.join(OUT, 'charset.txt'), 'w', encoding='utf8').write(text)

def sub(src, dst, only=None):
    opt = subset.Options(); opt.flavor = 'woff2'; opt.layout_features = ['kern', 'liga', 'calt', 'ccmp', 'locl', 'mark', 'mkmk']; opt.notdef_outline = True
    f = TTFont(src)
    cm = f.getBestCmap()
    keep = [ord(c) for c in text if ord(c) in cm and (only is None or only(ord(c)))]
    s = subset.Subsetter(opt); s.populate(unicodes=keep); s.subset(f)
    f.flavor = 'woff2'; f.save(dst)
    return keep

faces = []
inter = {400: 'Regular', 500: 'Medium', 600: 'SemiBold', 700: 'Bold', 800: 'ExtraBold'}
for w, n in inter.items():
    k = sub(f'{SRC}/node_modules/inter-ui/web/Inter-{n}.woff2', f'{OUT}/inter-{w}.woff2')
    faces.append(dict(family='Inter', weight=w, file=f'inter-{w}.woff2'))
for w, n in {400: 'Regular', 700: 'Bold'}.items():
    sub(f'{SRC}/node_modules/jetbrains-mono/fonts/webfonts/JetBrainsMono-{n}.woff2', f'{OUT}/jbmono-{w}.woff2')
    faces.append(dict(family='JetBrains Mono', weight=w, file=f'jbmono-{w}.woff2'))
CYR = 'U+0400-045F,U+0490-0491,U+04B0-04B1,U+2116'
CYRX = 'U+0460-048F,U+0492-04AF,U+04B2-052F,U+1C80-1C8A,U+20B4,U+2DE0-2DFF,U+A640-A69F,U+FE2E-FE2F'
LAT = 'U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+2000-2074,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD'
def in_cyr(c): return 0x400 <= c <= 0x45f or c in (0x490, 0x491, 0x4b0, 0x4b1, 0x2116)
def in_cyrx(c): return (0x400 <= c <= 0x52f or c == 0x2116) and not in_cyr(c)
for fam, d in (('Oswald', 'oswald'), ('Caveat', 'caveat')):
    for part, rng, fn in (('cyrillic', CYR, in_cyr), ('cyrillic-ext', CYRX, in_cyrx), ('latin', LAT, lambda c: c < 0x400 or c > 0x52f)):
        src = f'{SRC}/node_modules/@fontsource/{d}/files/{d}-{part}-700-normal.woff2'
        dst = f'{OUT}/{d}-{part}-700.woff2'
        sub(src, dst, only=fn)
        faces.append(dict(family=fam, weight=700, file=os.path.basename(dst), range=rng))
# Noto Serif (формулалық карталар): бөліктер қиылыспайтын unicode-range-пен
for w in (400, 700):
    taken = set()
    for part in ('latin', 'cyrillic', 'cyrillic-ext', 'greek', 'math', 'latin-ext', 'symbols'):
        src = f'{SRC}/node_modules/@fontsource/noto-serif/files/noto-serif-{part}-{w}-normal.woff2'
        if not os.path.exists(src): continue
        cmap = TTFont(src).getBestCmap()
        mine = {ord(c) for c in text if ord(c) in cmap and ord(c) not in taken}
        if not mine: continue
        taken |= mine
        dst = f'{OUT}/notoserif-{part}-{w}.woff2'
        sub(src, dst, only=lambda c, m=mine: c in m)
        rng = ','.join('U+%X' % c for c in sorted(mine))
        faces.append(dict(family='Noto Serif', weight=w, file=os.path.basename(dst), range=rng))
json.dump(faces, open(os.path.join(OUT, 'faces.json'), 'w'), indent=1)
# покрытие: какие символы реально есть в каждом семействе (проверяется в tools/check.mjs)
cover = {}
for f in faces:
    cm = TTFont(os.path.join(OUT, f['file'])).getBestCmap()
    cover.setdefault(f['family'], set()).update(chr(c) for c in cm)
json.dump({k: ''.join(sorted(v)) for k, v in cover.items()}, open(os.path.join(OUT, 'coverage.json'), 'w'), ensure_ascii=False)

lic = {
 'LICENSE-Inter.txt': f'{SRC}/node_modules/inter-ui/LICENSE.txt',
 'LICENSE-JetBrainsMono.txt': glob.glob(f'{SRC}/node_modules/@fontsource/jetbrains-mono/LICENSE')[0],
 'LICENSE-Oswald.txt': f'{SRC}/node_modules/@fontsource/oswald/LICENSE',
 'LICENSE-Caveat.txt': f'{SRC}/node_modules/@fontsource/caveat/LICENSE',
 'LICENSE-NotoSerif.txt': f'{SRC}/node_modules/@fontsource/noto-serif/LICENSE',
}
for k, v in lic.items(): shutil.copy(v, os.path.join(OUT, k))
print('charset', len(chars), 'faces', len(faces), 'total KB', sum(os.path.getsize(os.path.join(OUT, f['file'])) for f in faces) // 1024)

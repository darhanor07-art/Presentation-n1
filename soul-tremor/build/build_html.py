#!/usr/bin/env python3
"""Inline vendor/three.min.js, src/*.js, base64 webp plates and base64 woff2 fonts into soul-tremor/index.html (single file)."""
import base64, os, re
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
rd = lambda *p: open(os.path.join(ROOT, *p), encoding='utf-8').read()
b64 = lambda *p: base64.b64encode(open(os.path.join(ROOT, *p), 'rb').read()).decode()
RANGES = {
  'latin': 'U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD',
  'cyrillic': 'U+0301,U+0400-045F,U+0490-0491,U+04B0-04B1,U+2116',
  'cyrillic-ext': 'U+0460-052F,U+1C80-1C8A,U+20B4,U+2DE0-2DFF,U+A640-A69F,U+FE2E-FE2F'}
css = ''
for w in (400, 700, 900):
    for sub, rng in RANGES.items():
        css += "@font-face{font-family:RC;font-style:normal;font-weight:%d;src:url(data:font/woff2;base64,%s) format('woff2');unicode-range:%s}\n" % (w, b64('fonts', 'roboto-condensed-%s-%d-normal.woff2' % (sub, w)), rng)
assets = {n: 'data:image/webp;base64,' + b64('assets', 'bg_%s.webp' % n) for n in ['street', 'roof', 'building', 'police', 'corridor']}
assets.update({'st_' + n: 'data:image/webp;base64,' + b64('assets', 'st_%s.webp' % n) for n in ['main', 'side', 'right', 'low', 'high', 'close', 'facade']})
import json
js = ['<script>/* three.js 0.181.2 (MIT) */\n%s\n</script>' % rd('vendor', 'three.min.js'), '<script>window.__ASSETS=%s;</script>' % json.dumps(assets)]
for f in ['timeline.js', 'util.js', 'face.js', 'rig.js', 'lab.js', 'cloth.js', 'phone.js', 'scene.js', 'compositor.js', 'main.js']:
    js.append('<script>/* %s */\n%s\n</script>' % (f, rd('src', f).replace('</script', '<\\/script')))
html = rd('src', 'index.html').replace('/*FONTS*/', css).replace('<!--SCRIPTS-->', '\n'.join(js))
open(os.path.join(ROOT, 'index.html'), 'w', encoding='utf-8').write(html)
print('index.html %.2f MB' % (os.path.getsize(os.path.join(ROOT, 'index.html')) / 1048576))

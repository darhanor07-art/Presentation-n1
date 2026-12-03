#!/usr/bin/env python3
"""marvix/tools/props.py - photo-prop pipeline: find CC0/PDM images, cut them out, save trimmed WebP with alpha.

BUILD TOOL ONLY. Network is used here, never at runtime in pages (pages load the saved WebP).

  python3 marvix/tools/props.py search "marble bust" [--n 16] [--sheet sheet.png] [--source auto|openverse|commons]
      Openverse (https://api.openverse.org/v1/images/?q=..&license=cc0,pdm) - anonymous, <=1 req/s. Prints id, title, creator,
      license, size, source, url; builds a contact sheet of thumbnails labelled with ids (look at it, choose by eye).
      .png results are listed first (often already cut out). When Openverse throttles anonymous clients (HTTP 429) and
      --source auto, falls back to Wikimedia Commons search (ids "commons:File:Name.jpg", only CC0 / Public domain files).
  python3 marvix/tools/props.py fetch <id> --out assets/x/prop.webp [--cut auto|alpha|white|black|grabcut|none] [--max 1000]
      Downloads the full image if its host is reachable (upload.wikimedia.org, commons.wikimedia.org, live.staticflickr.com,
      api.openverse.org) else the Openverse thumb proxy (says so). Cut-out:
        alpha   - keep existing alpha, trim            white/black - flood-fill matte from the borders + feather + despill
        grabcut - OpenCV GrabCut with centred rect     auto - alpha if present, else plain border (white/black), else grabcut
      Saves WebP+alpha, trimmed, longest side <= --max, and appends an attribution line to <out dir>/SOURCES.md.
  python3 marvix/tools/props.py tone <file.webp> [--mul 1,.94,.82] [--dark-right 0.1]   in-place colour tweak (warm tint / dark nib)
Needs: PIL, numpy; optional cv2 (pip3 install opencv-python-headless) for grabcut.
"""
import sys, os, io, re, json, time, argparse, urllib.request, urllib.parse, urllib.error
import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter

UA = {'User-Agent': 'marvix-props/1.0 (build tool; CC0 image search)'}
ALLOWED = ('upload.wikimedia.org', 'commons.wikimedia.org', 'live.staticflickr.com', 'api.openverse.org')
OV = 'https://api.openverse.org/v1/images/'
CM = 'https://commons.wikimedia.org/w/api.php'
_last = [0.0]


def http(url, tries=3, timeout=40):
    for k in range(tries):
        dt = time.time() - _last[0]
        if dt < 1.05: time.sleep(1.05 - dt)
        _last[0] = time.time()
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=timeout) as r:
                return r.read()
        except urllib.error.HTTPError as e:
            if e.code == 429 and k < tries - 1 and 'openverse' not in url: time.sleep(int(e.headers.get('Retry-After') or 0) or 15 * (k + 1)); continue
            raise
        except Exception:
            if k == tries - 1: raise
            time.sleep(2)


def jget(url): return json.loads(http(url).decode('utf8'))


# ---------------------------------------------------------------- search
def search_openverse(q, n):
    u = OV + '?' + urllib.parse.urlencode({'q': q, 'license': 'cc0,pdm', 'page_size': min(max(n * 2, n), 40)})
    res = jget(u).get('results', [])
    out = [dict(id=r['id'], title=r.get('title') or '', creator=r.get('creator') or '?', license=(r.get('license') or '').upper() + ' ' + (r.get('license_version') or ''),
                size='%sx%s' % (r.get('width'), r.get('height')), source=r.get('source') or r.get('provider') or '', url=r.get('url') or '',
                thumb=OV + r['id'] + '/thumb/', page=r.get('foreign_landing_url') or '') for r in res]
    out.sort(key=lambda d: not d['url'].lower().split('?')[0].endswith('.png'))   # stable: png first
    return out[:n]


def search_commons(q, n):
    u = CM + '?' + urllib.parse.urlencode({'action': 'query', 'generator': 'search', 'gsrsearch': q + ' filetype:bitmap', 'gsrnamespace': 6, 'gsrlimit': min(n * 3, 50),
        'prop': 'imageinfo', 'iiprop': 'url|size|extmetadata|mime', 'iiurlwidth': 400, 'format': 'json'})
    pages = (jget(u).get('query') or {}).get('pages', {})
    out = []
    for p in sorted(pages.values(), key=lambda p: p.get('index', 0)):
        ii = (p.get('imageinfo') or [{}])[0]; md = ii.get('extmetadata', {})
        lic = (md.get('LicenseShortName', {}).get('value') or '')
        if not re.search(r'CC0|Public domain|PD', lic, re.I) or ii.get('mime', '') not in ('image/jpeg', 'image/png', 'image/webp'): continue
        cre = ' '.join(re.sub('<[^>]+>', '', md.get('Artist', {}).get('value') or '?').split())[:60]
        out.append(dict(id='commons:' + p['title'], title=p['title'][5:], creator=cre, license=lic, size='%sx%s' % (ii.get('width'), ii.get('height')), source='wikimedia',
                        url=ii.get('url', ''), thumb=ii.get('thumburl', ''), page=ii.get('descriptionurl', '')))
    out.sort(key=lambda d: not d['url'].lower().endswith('.png'))
    return out[:n]


def sheet(items, path, cell=240):
    cols = 4; rows = (len(items) + cols - 1) // cols
    S = Image.new('RGB', (cols * cell, rows * (cell + 34)), (60, 60, 60)); d = ImageDraw.Draw(S)
    try: f = ImageFont.truetype('DejaVuSans.ttf', 11)
    except Exception: f = ImageFont.load_default()
    for i, it in enumerate(items):
        x, y = (i % cols) * cell, (i // cols) * (cell + 34)
        try:
            im = Image.open(io.BytesIO(http(it['thumb']))).convert('RGBA'); im.thumbnail((cell - 8, cell - 8))
            bg = Image.new('RGBA', im.size, (200, 200, 200, 255)); bg.alpha_composite(im); S.paste(bg.convert('RGB'), (x + 4, y + 4))
        except Exception as e:
            d.text((x + 8, y + 8), 'thumb failed: %s' % str(e)[:30], fill=(255, 120, 120), font=f)
        d.text((x + 4, y + cell + 2), '#%d %s' % (i, it['id'][:36]), fill=(255, 255, 255), font=f)
        d.text((x + 4, y + cell + 16), ('%s %s' % (it['size'], it['title']))[:44], fill=(210, 210, 210), font=f)
    S.save(path); print('contact sheet ->', path)


def cmd_search(a):
    items = []
    if a.source in ('auto', 'openverse'):
        try: items = search_openverse(a.query, a.n)
        except urllib.error.HTTPError as e:
            print('openverse HTTP %s (%s)' % (e.code, 'throttled' if e.code == 429 else 'error'), file=sys.stderr)
            if a.source == 'openverse': raise
    if not items and a.source in ('auto', 'commons'):
        print('using Wikimedia Commons (CC0 / public domain only)', file=sys.stderr); items = search_commons(a.query, a.n)
    for i, it in enumerate(items):
        print('#%d id=%s\n   title=%s | creator=%s | license=%s | size=%s | source=%s\n   url=%s' % (i, it['id'], it['title'], it['creator'], it['license'], it['size'], it['source'], it['url']))
    if a.sheet and items: sheet(items, a.sheet)
    if not items: print('no results')


# ---------------------------------------------------------------- cut-out
def trim(im, pad=2, thr=8):
    al = np.array(im.split()[-1]); ys, xs = np.where(al > thr)
    if not len(xs): return im
    x0, x1, y0, y1 = max(xs.min() - pad, 0), min(xs.max() + pad + 1, im.width), max(ys.min() - pad, 0), min(ys.max() + pad + 1, im.height)
    return im.crop((x0, y0, x1, y1))


def border_kind(rgb):
    b = np.concatenate([rgb[0], rgb[-1], rgb[:, 0], rgb[:, -1]]).astype(float)
    m, s = b.mean(0), b.std(0).max()
    if s < 22 and m.min() > 225: return 'white'
    if s < 22 and m.max() < 30: return 'black'
    return None


def flood_matte(im, kind, tol=34, feather=1.2):
    """Pixels connected to the border whose colour is near the border colour become transparent."""
    from collections import deque
    rgb = np.array(im.convert('RGB')).astype(np.int16); h, w = rgb.shape[:2]
    ref = np.array([255, 255, 255] if kind == 'white' else [0, 0, 0] if kind == 'black' else np.median(np.concatenate([rgb[0], rgb[-1], rgb[:, 0], rgb[:, -1]]), 0), dtype=np.int16)
    near = (np.abs(rgb - ref).max(2) <= tol)
    bg = np.zeros((h, w), bool); q = deque()
    for x in range(w):
        for y in (0, h - 1):
            if near[y, x] and not bg[y, x]: bg[y, x] = True; q.append((y, x))
    for y in range(h):
        for x in (0, w - 1):
            if near[y, x] and not bg[y, x]: bg[y, x] = True; q.append((y, x))
    while q:
        y, x = q.popleft()
        for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            yy, xx = y + dy, x + dx
            if 0 <= yy < h and 0 <= xx < w and near[yy, xx] and not bg[yy, xx]: bg[yy, xx] = True; q.append((yy, xx))
    alpha = Image.fromarray(((~bg) * 255).astype(np.uint8)).filter(ImageFilter.MinFilter(3)).filter(ImageFilter.GaussianBlur(feather))
    out = im.convert('RGBA'); a = np.array(alpha)
    px = np.array(out).astype(float)
    # despill: edge pixels (partial alpha) are pulled away from the matte colour
    edge = ((a > 0) & (a < 250))[..., None]
    f = np.clip(a[..., None] / 255.0, 0.05, 1)
    un = (px[..., :3] - ref.astype(float) * (1 - f)) / f
    px[..., :3] = np.where(edge, np.clip(un, 0, 255), px[..., :3])
    px[..., 3] = a
    return Image.fromarray(px.astype(np.uint8), 'RGBA')


def grabcut(im, iters=6):
    try: import cv2
    except ImportError: sys.exit('grabcut needs cv2: pip3 install opencv-python-headless')
    rgb = np.array(im.convert('RGB')); h, w = rgb.shape[:2]
    s = min(1.0, 700 / max(h, w)); sm = cv2.resize(rgb, (int(w * s), int(h * s))) if s < 1 else rgb
    hh, ww = sm.shape[:2]; rect = (int(ww * .06), int(hh * .06), int(ww * .88), int(hh * .88))
    mask = np.zeros((hh, ww), np.uint8); bgd = np.zeros((1, 65)); fgd = np.zeros((1, 65))
    cv2.grabCut(sm, mask, rect, bgd, fgd, iters, cv2.GC_INIT_WITH_RECT)
    m = np.where((mask == 1) | (mask == 3), 255, 0).astype(np.uint8)
    n, lab, st, _ = cv2.connectedComponentsWithStats((m > 0).astype(np.uint8), connectivity=8)       # keep the largest blob only
    if n > 2: m = np.where(lab == 1 + int(np.argmax(st[1:, cv2.CC_STAT_AREA])), 255, 0).astype(np.uint8)
    inv = 255 - m; ff = inv.copy(); fm = np.zeros((hh + 2, ww + 2), np.uint8)                          # fill interior holes (dark mouths etc.)
    cv2.floodFill(ff, fm, (0, 0), 0); m = m | ff
    m = cv2.resize(m, (w, h), interpolation=cv2.INTER_LINEAR) if s < 1 else m
    a = Image.fromarray(m).filter(ImageFilter.MinFilter(3)).filter(ImageFilter.GaussianBlur(1.5))
    out = im.convert('RGBA'); out.putalpha(a); return out


def cutout(im, mode):
    has_alpha = im.mode in ('RGBA', 'LA') and np.array(im.convert('RGBA').split()[-1]).min() < 250
    im = im.convert('RGBA')
    if mode == 'none': return im
    if mode == 'auto':
        if has_alpha: mode = 'alpha'
        else:
            k = border_kind(np.array(im.convert('RGB'))); mode = k or 'grabcut'
            print('auto cut ->', mode)
    if mode == 'alpha': return im
    if mode in ('white', 'black'): return flood_matte(im, mode)
    if mode == 'grabcut': return grabcut(im)
    sys.exit('unknown --cut ' + mode)


# ---------------------------------------------------------------- fetch
def resolve(i):
    """-> meta dict with url (full), thumb, title, creator, license, page"""
    if i.startswith('commons:'):
        t = i[8:]
        u = CM + '?' + urllib.parse.urlencode({'action': 'query', 'titles': t, 'prop': 'imageinfo', 'iiprop': 'url|size|extmetadata', 'iiurlwidth': 1400, 'format': 'json'})
        p = list(jget(u)['query']['pages'].values())[0]; ii = p['imageinfo'][0]; md = ii.get('extmetadata', {})
        return dict(url=ii['url'], mid=ii.get('thumburl') or ii['url'], thumb=ii.get('thumburl') or ii['url'], title=t[5:], page=ii.get('descriptionurl', ''),
                    creator=' '.join(re.sub('<[^>]+>', '', md.get('Artist', {}).get('value') or '?').split())[:80], license=md.get('LicenseShortName', {}).get('value', '?'), source='wikimedia')
    r = jget(OV + i + '/')
    return dict(url=r.get('url') or '', mid=OV + i + '/thumb/', thumb=OV + i + '/thumb/', title=r.get('title') or '', creator=r.get('creator') or '?',
                license=('%s %s' % (r.get('license'), r.get('license_version'))).upper(), page=r.get('foreign_landing_url') or '', source=r.get('source') or r.get('provider') or '')


def cmd_fetch(a):
    m = resolve(a.id); data = None; used = ''
    host = urllib.parse.urlparse(m['url']).hostname or ''
    ok = bool(m['url']) and (host in ALLOWED or host.endswith('.wikimedia.org'))
    order = []
    if a.id.startswith('commons:'): order = [(m['mid'], 'wikimedia scaled 1400px'), (m['url'], 'full image (%s)' % host)]   # Wikimedia asks clients to use thumbnails
    elif ok: order = [(m['url'], 'full image (%s)' % host)]
    order.append((m['mid'], 'thumb proxy (host %s not reachable/allowed - low resolution)' % host))
    for u, label in order:
        try: data = http(u, tries=4); used = label; break
        except Exception as e: print('download failed (%s): %s' % (label, e))
    if data is None: sys.exit('no download worked')
    print('source:', used)
    im = Image.open(io.BytesIO(data)); im.load()
    if im.mode == 'P': im = im.convert('RGBA')
    im = cutout(im, a.cut); im = trim(im)
    s = a.max / max(im.size)
    if s < 1: im = im.resize((max(1, round(im.width * s)), max(1, round(im.height * s))), Image.LANCZOS)
    os.makedirs(os.path.dirname(os.path.abspath(a.out)), exist_ok=True)
    im.save(a.out, 'WEBP', quality=88, method=6)
    line = '- `%s` - "%s" by %s, %s, %s (Openverse/Commons id `%s`) [%s]\n' % (os.path.basename(a.out), m['title'].replace('\n', ' '), m['creator'], m['license'], m['page'] or m['url'], a.id, used.split(' (')[0])
    sf = os.path.join(os.path.dirname(os.path.abspath(a.out)), 'SOURCES.md')
    if not os.path.exists(sf): open(sf, 'w').write('# Sources of photo props (CC0 / public domain)\n\n')
    open(sf, 'a').write(line)
    print('saved %s %s; attribution appended to %s' % (a.out, im.size, sf))


def cmd_tone(a):
    """In-place colour tweak of a saved prop (alpha kept): --mul r,g,b multiplies all pixels; --dark-right F darkens/desaturates the right F of the width
    (e.g. a gold pen nib that must read as dark steel)."""
    im = Image.open(a.file).convert('RGBA'); px = np.array(im).astype(float)
    if a.mul: px[..., :3] *= np.array([float(x) for x in a.mul.split(',')])
    if a.dim_gold:   # darken yellow-gold metal (g/r high) to bronze-brown, leave orange sand / glass
        r, g, b = px[..., 0], px[..., 1], px[..., 2]; m = (r > 90) & (g > .76 * r) & (b < .6 * r)
        px[..., :3] = np.where(m[..., None], px[..., :3] * a.dim_gold, px[..., :3])
    if a.dark_right:
        x0 = int(im.width * (1 - a.dark_right)); g = px[:, x0:, :3].mean(2, keepdims=True)
        px[:, x0:, :3] = np.clip(g * 0.45, 0, 255) * np.array([1, 1, 1.05])
    Image.fromarray(np.clip(px, 0, 255).astype(np.uint8), 'RGBA').save(a.file, 'WEBP', quality=88, method=6); print('toned', a.file)


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter); sp = ap.add_subparsers(dest='cmd', required=True)
    s = sp.add_parser('search'); s.add_argument('query'); s.add_argument('--n', type=int, default=16); s.add_argument('--sheet'); s.add_argument('--source', default='auto', choices=['auto', 'openverse', 'commons'])
    f = sp.add_parser('fetch'); f.add_argument('id'); f.add_argument('--out', required=True); f.add_argument('--cut', default='auto'); f.add_argument('--max', type=int, default=1000)
    t = sp.add_parser('tone'); t.add_argument('file'); t.add_argument('--mul'); t.add_argument('--dark-right', type=float, default=0); t.add_argument('--dim-gold', type=float, default=0)
    a = ap.parse_args()
    {'search': cmd_search, 'fetch': cmd_fetch, 'tone': cmd_tone}[a.cmd](a)


if __name__ == '__main__': main()

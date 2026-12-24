# Checks the RENDERED frames (out/frames/<seg>/%05d.jpg) of the slides:   python3 tools/qa.py [s01 s02 ...] [--dir out/frames]
#  missing    frames that are not there or cannot be read
#  loop       the step from the last loop frame back to the first one, against the usual step inside the loop (about 1 = no seam)
#  join       the step from the slide before (its first loop frame) to frame 0 of this one, against the usual step (about 1 = seamless)
#  alive      share of the picture's 16 x 9 tiles that visibly move during the living hold, and the quietest corner
#             (s00, the logo film: only dust moves there, so a tile's most changed pixel counts, not its 90th percentile)
#  jumps      frames in the action whose step stands out from its neighbours: planned cuts are named in CUTS, everything else has to be looked at
#  light      mean brightness at the start, at A, darkest and brightest
# Works on 240 x 135 pictures (the JPEG decoder's own 1/8 size), so the whole film takes seconds.
import json, sys
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path
import numpy as np
from PIL import Image

ROOT = Path(__file__).parent.parent
TL = json.load(open(ROOT / 'src/timeline.json'))
SEG = {s['id']: s for s in TL['segments']}
ORDER = [s['id'] for s in TL['segments']]
# frames where a hard cut or a flash is meant
CUTS = {'s01': range(230, 245), 's02': [262, 263, 264, 270], 's10': [54, 118, 193], 's11': [148], 's14': [293], 's15': [338], 's16': range(34, 57)}

def load(p):
    try:
        im = Image.open(p); im.draft('RGB', (240, 135)); im = im.convert('RGB').resize((240, 135), Image.BILINEAR)
        return np.asarray(im, dtype=np.float32)
    except Exception:
        return None

def step(a, b):
    return float(np.abs(a - b).mean())

def one(args):
    seg, folder = args
    s = SEG[seg]; A, L = s['A'], s['L']; d = Path(folder) / seg
    miss, steps, light, prev, first, loop = [], [], [], None, None, []
    lo = hi = a0 = None
    for f in range(A + L):
        x = load(d / f'{f:05d}.jpg')
        if x is None: miss.append(f); steps.append(np.nan); light.append(np.nan); prev = None; continue
        light.append(float(x.mean()))
        steps.append(np.nan if prev is None else step(prev, x))
        if f == 0: first = x
        if f >= A:
            if a0 is None: a0 = x; lo = x.copy(); hi = x.copy()
            else: lo = np.minimum(lo, x); hi = np.maximum(hi, x)
        prev = x
    out = dict(seg=seg, miss=miss, steps=np.array(steps), light=np.array(light), first=first, a0=a0)
    if a0 is not None and prev is not None:
        out['seam'] = step(prev, a0)
        r = (hi - lo).max(axis=2)            # how much each pixel changed during the loop
        t = r[:135, :240].reshape(9, 15, 16, 15).transpose(0, 2, 1, 3).reshape(9, 16, -1)
        out['tiles'] = t.max(axis=2) if s['set'] == 'logo' else np.percentile(t, 90, axis=2)      # a mote covers a few pixels of its tile
    return out

def main():
    a = sys.argv[1:]; folder = ROOT / 'out/frames'
    if '--dir' in a: i = a.index('--dir'); folder = Path(a[i + 1]); del a[i:i + 2]
    want = [x for x in a if x in SEG] or [x for x in ORDER if (folder / x).is_dir()]
    need = sorted(set(want) | {ORDER[ORDER.index(x) - 1] for x in want if ORDER.index(x)}, key=ORDER.index)
    need = [x for x in need if (folder / x).is_dir()]
    with ProcessPoolExecutor(4) as ex: res = {r['seg']: r for r in ex.map(one, [(x, str(folder)) for x in need])}
    bad = 0
    print(f'{"slide":6}{"missing":>9}{"loop":>7}{"join":>7}{"alive":>7}{"light 0 / A / min / max":>28}   jumps')
    for x in want:
        r = res.get(x)
        if r is None: print(x, 'no frames'); bad += 1; continue
        A, L = SEG[x]['A'], SEG[x]['L']; st = r['steps']
        inside = np.nanmedian(st[A + 1:]) if len(st) > A + 1 else np.nan
        loop = r.get('seam', np.nan) / max(inside, 0.05)
        i = ORDER.index(x); join = np.nan
        if i and ORDER[i - 1] in res and res[ORDER[i - 1]]['a0'] is not None and r['first'] is not None:
            p = res[ORDER[i - 1]]; pa = SEG[ORDER[i - 1]]['A']
            join = step(p['a0'], r['first']) / max(np.nanmedian(p['steps'][pa + 1:]), 0.05)
        tiles = r.get('tiles'); alive = float((tiles > 5).mean()) if tiles is not None else np.nan
        jumps = []
        for f in range(2, A + 1):
            w = np.r_[st[max(1, f - 6):f], st[f + 1:min(len(st), f + 7)]]; w = w[~np.isnan(w)]
            if len(w) > 4 and st[f] > 6 and st[f] > 3.2 * np.median(w) and not any(abs(f - c) <= 1 for c in CUTS.get(x, [])): jumps.append(f'{f} ({st[f]:.0f})')
        l = r['light']; warn = []; note = ''
        if r['miss']: warn.append('MISSING')
        if loop > 1.8:                       # a beat that comes back several times in the loop may fall on its first frame (s04: the result flashes every second)
            twin = np.sort(st[A + 1:][~np.isnan(st[A + 1:])])[-2:]
            if len(twin) < 2 or r['seam'] > 1.1 * twin[0]: warn.append('SEAM')
            else: note = f'(a beat: {r["seam"]:.1f}, others in the loop {twin[0]:.1f} and {twin[1]:.1f})'
        if join > 3 : warn.append('JOIN')
        # the logo film: 53 % of its tiles hold moving dust (none under the lockup, which stays clean), so 40 % is asked for
        if alive < (0.4 if SEG[x]['set'] == 'logo' else 0.3): warn.append('STILL')
        bad += bool(warn)
        print(f'{x:6}{len(r["miss"]):9d}{loop:7.2f}{join:7.2f}{alive:7.0%}{l[0]:10.0f}{l[A] if len(l) > A else np.nan:6.0f}{np.nanmin(l):6.0f}{np.nanmax(l):6.0f}   {", ".join(jumps[:10]) or "-"}   {" ".join(warn)}{note}')
    print('all good' if not bad else f'{bad} slides to look at'); return bad

if __name__ == '__main__': sys.exit(1 if main() else 0)

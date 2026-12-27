"""Looks at every finished frame and lists what the eye would stumble over.

    python3 tools/qa.py [out/frames | film.mp4] [--from 0 --to 2172]

Per frame (picture shrunk to 135x240): brightness (median, darkest 5 %, share of burnt white), colour strength and the change to the frame before.
Reports: missing frames, stand-still where the plan wants life, jumps (one frame far from both neighbours, or a hard cut), black or washed-out passages.
"""
import json, subprocess, sys
from pathlib import Path
import numpy as np

ROOT = Path(__file__).resolve().parent.parent
W, H = 135, 240
a = sys.argv[1:]
opt = lambda k, d: int(a[a.index(k) + 1]) if k in a else d
src = Path(a[0]) if a and not a[0].startswith('--') else ROOT / 'out/frames'
lo, hi = opt('--from', 0), opt('--to', json.loads((ROOT / 'src/timeline.json').read_text())['frames'])
segs = json.loads((ROOT / 'src/timeline.json').read_text())['segs']


def frames():
    if src.is_dir():
        from PIL import Image
        for F in range(lo, hi):
            p = src / f'{F:05d}.jpg'
            if not p.exists():
                yield F, None
                continue
            im = Image.open(p)
            im.draft('RGB', (W * 2, H * 2))
            yield F, np.asarray(im.convert('RGB').resize((W, H), Image.BOX), np.float32)
    else:
        cmd = ['ffmpeg', '-v', 'error', '-i', str(src), '-vf', f'scale={W}:{H}:flags=area', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-']
        pipe = subprocess.Popen(cmd, stdout=subprocess.PIPE)
        for F in range(hi):
            b = pipe.stdout.read(W * H * 3)
            if len(b) < W * H * 3:
                break
            if F >= lo:
                yield F, np.frombuffer(b, np.uint8).reshape(H, W, 3).astype(np.float32)
        pipe.kill()


def runs(xs):
    out = []
    for x in xs:
        if out and x - out[-1][1] <= 1:
            out[-1][1] = x
        else:
            out.append([x, x])
    return ', '.join(f'{p}' if p == q else f'{p}-{q}' for p, q in out) or 'none'


F_, med, p5, white, sat, diff, missing = [], [], [], [], [], [], []
last = None
for F, im in frames():
    if im is None:
        missing.append(F)
        last = None
        continue
    y = im @ np.array([0.2126, 0.7152, 0.0722], np.float32)
    F_.append(F); med.append(np.median(y)); p5.append(np.percentile(y, 5)); white.append((y > 250).mean()); sat.append((im.max(2) - im.min(2)).mean())
    # the band of the captions is left out: words that swap are no jump
    m = np.ones((H, 1), bool); m[140:156] = False
    diff.append(np.nan if last is None else np.abs(im - last)[m[:, 0]].mean())
    last = im
F_ = np.array(F_); med, p5, white, sat, diff = map(np.array, (med, p5, white, sat, diff))
print('missing:', runs(missing))
print('scene   brightness  dark5  colour  change per frame (median, max)')
for s in segs:
    k = (F_ >= s['from']) & (F_ < s['to'])
    if k.any():
        d = diff[k]; d = d[~np.isnan(d)]
        if len(d):
            print(f"{s['id']:5s}  {np.median(med[k]):8.0f} {np.median(p5[k]):8.0f} {np.median(sat[k]):7.0f}   {np.median(d):6.2f} {d.max():6.2f} at {F_[k][np.nanargmax(diff[k])]}")
if len(diff) > 5:
    pad = np.pad(diff, 6, constant_values=np.nan)
    with np.errstate(all='ignore'):
        around = np.array([np.nanmedian(np.r_[pad[i:i + 6], pad[i + 7:i + 13]]) for i in range(len(diff))])
    print('jumps (change > 3x the frames around):', runs(F_[(diff > 3 * around + 2.0)]))
    print('stands still (change < 0.15):', runs(F_[diff < 0.15]))
    print('very dark (median < 22):', runs(F_[med < 22]))
    print('washed out (median > 190):', runs(F_[med > 190]))
    print('burnt white on more than 12 %:', runs(F_[white > 0.12]))

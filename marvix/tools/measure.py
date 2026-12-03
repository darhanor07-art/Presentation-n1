"""marvix/tools/measure.py — measure motion curves in a video window (reference or clone), 60 fps CV.
usage: python3 -I measure.py <spec.json> <outdir>
spec: [{"id","video","t0","t1","roi":[x0,y0,x1,y1] in %,"method":"bbox|sharp|luma|vshift|hshift|barhead",
        "mask":"orange|orange_soft|white|neutral|dark|gold|red|darkred|bright|notred", "prop":"cx|cy|w|h|x0|x1|y0|y1|area"}]
Writes <outdir>/<id>.json with series [[t_ms, v], ...] (t relative to t0) and prints a summary."""
import sys, json, subprocess, os
import numpy as np

def frames(video, t0, t1):
    pr = json.loads(subprocess.check_output(['ffprobe','-v','error','-select_streams','v:0','-show_entries',
        'stream=width,height,r_frame_rate','-of','json',video]))['streams'][0]
    W, H = pr['width'], pr['height']; n, d = map(int, pr['r_frame_rate'].split('/')); fps = n/d
    raw = subprocess.check_output(['ffmpeg','-v','error','-ss',f'{t0:.4f}','-i',video,'-t',f'{t1-t0:.4f}',
        '-f','rawvideo','-pix_fmt','rgb24','-'])
    arr = np.frombuffer(raw, np.uint8).reshape(-1, H, W, 3)
    return arr, fps, W, H

def mask_of(a, kind):
    r, g, b = [a[..., i].astype(np.int16) for i in range(3)]
    l = (0.299*r + 0.587*g + 0.114*b)
    mx = np.maximum(np.maximum(r, g), b); mn = np.minimum(np.minimum(r, g), b)
    if kind == 'orange':      return (r > 200) & (g > 50) & (g < 170) & (b < 90) & (r - b > 140)
    if kind == 'orange_soft': return (r > 215) & (g > 110) & (g < 200) & (b < 160) & (r - b > 70) & (r - g > 35)
    if kind == 'white':       return l > 200
    if kind == 'neutral':     return (mn > 150) & (mx - mn < 35)
    if kind == 'dark':        return l < 60
    if kind == 'gold':        return (r > 170) & (g > 110) & (b < 110) & (r - b > 90)
    if kind == 'red':         return (r > 140) & (g < 70) & (b < 70)
    if kind == 'darkred':     return (r > 80) & (r < 210) & (g < 45) & (b < 45)
    if kind == 'bright':      return l > 235
    if kind == 'light':       return l > 60
    if kind == 'notred':      return (r - g < 45) & (l > 70) & (l < 190)
    raise ValueError(kind)

def lap_var(gray):
    k = gray[1:-1, 1:-1]*-4 + gray[:-2, 1:-1] + gray[2:, 1:-1] + gray[1:-1, :-2] + gray[1:-1, 2:]
    return float(k.var())

def shift(prev, cur, axis):
    p = prev.mean(axis=1-axis) if axis in (0, 1) else None
    c = cur.mean(axis=1-axis)
    p = p - p.mean(); c = c - c.mean()
    n = len(p); f = np.fft.rfft(p, 2*n) * np.conj(np.fft.rfft(c, 2*n))
    cc = np.fft.irfft(f / (np.abs(f) + 1e-9), 2*n)
    k = int(np.argmax(cc)); return k if k < n else k - 2*n

def run(m, video=None):
    """Run one measurement spec dict; returns (series [[t_ms, v|None]], fps). `video` overrides m['video']."""
    arr, fps, W, H = frames(video or m['video'], m['t0'], m['t1'])
    x0, y0, x1, y1 = [int(v/100*s) for v, s in zip(m['roi'], (W, H, W, H))]
    ser = []; prev = None
    for i, f in enumerate(arr):
        a = f[y0:y1, x0:x1]; t = round(i*1000/fps, 1)
        g = a.astype(np.float32) @ np.array([0.299, 0.587, 0.114], np.float32)
        meth = m['method']
        if meth == 'bbox':
            mk = mask_of(a, m['mask']); ys, xs = np.nonzero(mk)
            if len(xs) < m.get('min', 40): ser.append([t, None]); continue
            lo, hi = m.get('pct', [1, 99])
            X0, X1 = np.percentile(xs, [lo, hi]) + x0; Y0, Y1 = np.percentile(ys, [lo, hi]) + y0
            v = {'cx': (X0+X1)/2, 'cy': (Y0+Y1)/2, 'w': X1-X0, 'h': Y1-Y0, 'x0': X0, 'x1': X1, 'y0': Y0, 'y1': Y1,
                 'area': float(len(xs))}[m['prop']]
            ser.append([t, round(float(v), 2)])
        elif meth == 'sharp': ser.append([t, round(lap_var(g), 2)])
        elif meth == 'luma':  ser.append([t, round(float(g.mean()), 2)])
        elif meth in ('vshift', 'hshift'):
            ax = 0 if meth == 'vshift' else 1
            ser.append([t, 0 if prev is None else shift(prev, g, ax)]); prev = g
        elif meth == 'colspan':
            mk = mask_of(a, m['mask']); col = mk.mean(axis=0); cols = np.nonzero(col > m.get('frac', 0.8))[0]
            if len(cols) == 0: ser.append([t, None]); continue
            ser.append([t, int({'x0': cols.min() + x0, 'x1': cols.max() + x0, 'w': cols.max() - cols.min()}[m['prop']])])
        elif meth == 'barhead':
            mk = mask_of(a, m['mask']); col = mk.mean(axis=0); cols = np.nonzero(col > m.get('frac', 0.55))[0]
            ser.append([t, None if len(cols) == 0 else int(cols.max() + x0)])
    return ser, fps

if __name__ == '__main__':
    spec = json.load(open(sys.argv[1])); out = sys.argv[2]; os.makedirs(out, exist_ok=True)
    for m in spec:
        ser, fps = run(m)
        json.dump({'id': m['id'], 'fps': fps, 'spec': m, 'series': ser}, open(f"{out}/{m['id']}.json", 'w'))
        vals = [v for _, v in ser if v is not None]
        if not vals: print(m['id'], 'NO DATA'); continue
        step = max(1, len(ser)//24)
        print(f"{m['id']}: n={len(ser)} min={min(vals):.1f} max={max(vals):.1f} | " +
              ' '.join(f"{t:.0f}:{'-' if v is None else round(v)}" for t, v in ser[::step]))

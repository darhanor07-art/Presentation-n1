"""Pictures of the film.

render.py still G [--live n] [--out f.png]     one picture
render.py sheet s3 [--n 24]                    contact sheet of a slide (action and loop)
render.py strip G0 G1 [--step 1]               every picture from G0 to G1 in a grid
render.py clip s3 [--jobs 2] [--draft]         all frames of a slide into out/frames/s3/ (--draft: half size, no blur, out/draft/s3.mp4)
render.py all [--jobs 4]                       clip every slide
"""
import argparse
import subprocess as sp
import time
from multiprocessing import Pool
from pathlib import Path

import cv2
import numpy as np

from film import scene, timeline as T

OUT = Path(__file__).resolve().parent / 'out'
JPG = [cv2.IMWRITE_JPEG_QUALITY, 95, cv2.IMWRITE_JPEG_SAMPLING_FACTOR, cv2.IMWRITE_JPEG_SAMPLING_FACTOR_444]


def bgr(g, live=None, blur=True):
    return cv2.cvtColor(scene.render(g, live, blur), cv2.COLOR_RGB2BGR)


def _cell(job):
    g, live, width, label = job
    im = cv2.resize(bgr(g, live), (width, width * 9 // 16), interpolation=cv2.INTER_AREA)
    cv2.putText(im, label, (8, im.shape[0] - 10), cv2.FONT_HERSHEY_SIMPLEX, .55, (30, 110, 230), 1, cv2.LINE_AA)
    return im


def grid(jobs, cols, path, workers=2):
    with Pool(workers, cv2.setNumThreads, (1,)) as pool:
        cells = pool.map(_cell, jobs)
    cells += [np.full_like(cells[0], 128)] * (-len(cells) % cols)
    rows = [np.hstack([np.pad(c, ((0, 4), (0, 4), (0, 0)), constant_values=128) for c in cells[i:i + cols]])
            for i in range(0, len(cells), cols)]
    path.parent.mkdir(parents=True, exist_ok=True)
    cv2.imwrite(str(path), np.vstack(rows))
    print(path)


def moments(seg):
    """(g, live) of every frame of a slide: the action, then the loop."""
    s, a = T.START[seg], T.A[seg]
    return [(s + i, s + i) for i in range(a)] + [(s + a, s + a + j) for j in range(T.L)]


def _write(job):
    i, (g, live), path, draft = job
    im = bgr(g, live, not draft)
    if draft:
        im = cv2.resize(im, (960, 540), interpolation=cv2.INTER_AREA)
    cv2.imwrite(str(path / f'{i:05d}.jpg'), im, JPG)


def clip(seg, jobs=2, draft=False):
    path = OUT / ('draft' if draft else 'frames') / seg
    path.mkdir(parents=True, exist_ok=True)
    t = time.time()
    todo = [(i, m, path, draft) for i, m in enumerate(moments(seg))]
    with Pool(jobs, cv2.setNumThreads, (1,)) as pool:
        for n, _ in enumerate(pool.imap_unordered(_write, todo, 4)):
            if n % 60 == 0:
                print(seg, n, '/', len(todo), f'{time.time() - t:.0f}s', flush=True)
    if draft:
        mp4 = OUT / 'draft' / f'{seg}.mp4'
        sp.run(['ffmpeg', '-v', 'error', '-y', '-framerate', '30', '-i', str(path / '%05d.jpg'), '-c:v', 'libx264', '-crf', '20',
                '-pix_fmt', 'yuv420p', str(mp4)], check=True)
        print(mp4)
    print(seg, 'done', len(todo), f'{(time.time() - t) / len(todo):.3f} s a picture with {jobs} jobs')


def main():
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument('what', choices=['still', 'sheet', 'strip', 'clip', 'all'])
    p.add_argument('args', nargs='*')
    p.add_argument('--live', type=int)
    p.add_argument('--out', type=Path)
    p.add_argument('--n', type=int, default=24)
    p.add_argument('--step', type=int, default=1)
    p.add_argument('--jobs', type=int)
    p.add_argument('--draft', action='store_true')
    a = p.parse_args()
    if a.what == 'still':
        g = int(a.args[0])
        live = g if a.live is None else a.live
        path = a.out or OUT / 'stills' / f'g{g:05d}_l{live:05d}.png'
        path.parent.mkdir(parents=True, exist_ok=True)
        t = time.time()
        im = bgr(g, live)
        print(path, f'{time.time() - t:.2f}s')
        cv2.imwrite(str(path), im)
    elif a.what == 'sheet':
        seg = a.args[0]
        m = moments(seg)
        pick = [round(i * (len(m) - 1) / (a.n - 1)) for i in range(a.n)]
        jobs = [(*m[i], 480, f'g{m[i][0]} f{i}' if i < T.A[seg] else f'loop j{i - T.A[seg]}') for i in pick]
        grid(jobs, 4, a.out or OUT / f'sheet_{seg}.png', a.jobs or 2)
    elif a.what == 'strip':
        g0, g1 = map(int, a.args)
        grid([(g, g, 960, f'g{g}') for g in range(g0, g1 + 1, a.step)], 4, a.out or OUT / f'strip_{g0}_{g1}.png', a.jobs or 2)
    else:
        for seg in ([a.args[0]] if a.what == 'clip' else T.IDS):
            clip(seg, a.jobs or (2 if a.what == 'clip' else 4), a.draft)


if __name__ == '__main__':
    main()

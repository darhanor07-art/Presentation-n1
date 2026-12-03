"""stairs-equal.webp / stairs-growing.webp - paper-cut columns (papercut.Collage). seeds 31 / 32.
equal: heights 2,5,8,11,14 (rise +3 each); growing: 1,2,4,7,11,16,22 (rise +1,+2,+3...)"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from drawkit import *

def stairs(name, heights, unit, colw, seed):
    n = len(heights)
    W = int(colw * n + 200); H = int(max(heights) * unit + 240)
    sc = Scene(W, H, seed=seed, bg=OLD)
    rng = np.random.default_rng(seed)
    base = H - 80
    cols = [OLD, PARCH, '#D8CBB5', PARCH, OLD, '#D8CBB5', PARCH]
    for i, h in enumerate(heights):
        x0 = 100 + i * colw + rng.uniform(-3, 3); x1 = x0 + colw - 4
        top = base - h * unit
        j = lambda: rng.uniform(-3, 3)
        pts = [(x0 + j(), base + j()), (x1 + j(), base + j()), (x1 + j(), top + j()), (x0 + j(), top + j())]
        sc.glue(pts, cols[i % len(cols)], 'paper', torn=0.3)
        # red tread on top
        tp = [(x0 + j() - 2, top - 14 + j()), (x1 + j() + 2, top - 14 + j()), (x1 + 2, top + 8), (x0 - 2, top + 8)]
        sc.glue(tp, DRED if i % 2 == 0 else RED, 'paper', torn=0.35)
        # riser edge line (dark crayon) on left side
        sc.crayon([(x0 + 3, top + 14), (x0 + 3, base - 6)], 4, INK, 0.55)
    # ground strip
    sc.glue([(60, base), (W - 60, base), (W - 60, base + 30), (60, base + 30)], INK, 'paper', torn=0.4, rim=0.3)
    sc.export(name, long=1500, rim_px=6)

stairs('stairs-equal.webp', [2, 5, 8, 11, 14], 56, 190, 31)
stairs('stairs-growing.webp', [1, 2, 4, 7, 11, 16, 22], 46, 150, 32)
print('stairs ok')

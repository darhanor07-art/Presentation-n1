"""beads.webp - string of beads alternating red / near-black. papercut.Collage + shaded spheres. seed=61"""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from drawkit import *

W, H = 1900, 800
sc = Scene(W, H, seed=61, bg=OLD)
N = 9; R = 82
xs = np.linspace(170, W - 170, N)
ys = 250 + 280 * (1 - ((xs - W / 2) / (W / 2 - 170)) ** 2)          # sagging string
# thread
th = [(x, y - 0) for x, y in zip(np.linspace(60, W - 60, 60), 240 + 300 * (1 - ((np.linspace(60, W - 60, 60) - W / 2) / (W / 2 - 60)) ** 2))]
sc.glue(mask=np.zeros((H, W), np.float32), colour=INK) if False else None
buf_pts = spline(th, 4)
sc.crayon(buf_pts, 7, INK, 0.95)
tm = np.zeros((H, W), np.float32)
cv2.polylines(tm, [np.array(buf_pts, np.int32).reshape(-1, 1, 2)], False, 1.0, 9)
sc.cover = np.maximum(sc.cover, tm)
for i, (x, y) in enumerate(zip(xs, ys)):
    red = i % 2 == 0
    base = RED if red else INK
    m = sc.glue(mask=sc.ellipse(x, y, R, R), colour=base, texture='paper', torn=0.15, rim=0.5)
    # sphere shading: dark crescent bottom-right, light bloom top-left
    dark = np.clip(((sc.XX - x) * 0.6 + (sc.YY - y) * 0.8) / R, 0, 1) ** 1.5
    sc.img *= (1 - 0.35 * dark * m)[..., None]
    sc.glow(x - R * 0.35, y - R * 0.38, R * 0.22, '#EEEDED', 0.55 if red else 0.35)
    # hole mark where the thread enters
    sc.dot(x - R + 6, y + 4, 4, INK, 0.8) if False else None
sc.export('beads.webp', long=1500, rim_px=6)
print('beads ok')

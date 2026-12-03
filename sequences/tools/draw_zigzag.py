"""zigzag.webp - path going up 5, back 2, repeatedly: red strips up, dark strips back, round nodes. papercut.Collage seed=51"""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from drawkit import *

W, H = 1700, 1000
sc = Scene(W, H, seed=51, bg=OLD)
unit = 52; dx = 205
vals = [0, 5, 3, 8, 6, 11, 9]           # +5, -2, +5, -2, +5, -2
pts = [(150 + i * dx, 880 - v * unit) for i, v in enumerate(vals)]

def strip(a, b, w):
    a = np.array(a, float); b = np.array(b, float)
    d = b - a; L = np.hypot(*d); n = np.array([-d[1], d[0]]) / L * w / 2
    return [a + n, b + n, b - n, a - n]

for i in range(len(pts) - 1):
    up = vals[i + 1] > vals[i]
    sc.glue(strip(pts[i], pts[i + 1], 44), RED if up else INK, 'paper', torn=0.3)
    # dashed stitches on the strip
    for t in np.linspace(0.12, 0.88, 5):
        p = (pts[i][0] + (pts[i + 1][0] - pts[i][0]) * t, pts[i][1] + (pts[i + 1][1] - pts[i][1]) * t)
        sc.dot(p[0], p[1], 3.5, '#EEEDED' if up else '#A8A39E')
for i, p in enumerate(pts):
    sc.glue(mask=sc.ellipse(p[0], p[1], 40, 40), colour=OLD, texture='paper', torn=0.25)
    sc.glue(mask=sc.ellipse(p[0], p[1], 20, 20), colour=INK, texture='paper', torn=0.1, rim=0.0)
# arrow head at the end
e = np.array(pts[-1], float); d = np.array(pts[-1]) - np.array(pts[-2]); d = d / np.hypot(*d)
nrm = np.array([-d[1], d[0]])
tip = e + d * 150
sc.glue([e + d * 40 + nrm * 58, tip, e + d * 40 - nrm * 58], RED, 'paper', torn=0.3)
sc.export('zigzag.webp', long=1500, rim_px=6)
print('zigzag ok')

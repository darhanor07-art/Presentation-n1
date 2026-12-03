"""rabbits.webp - 3 pairs (big + small) of dark paper silhouettes. claude-drawing papercut.Collage. seed=21"""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from drawkit import *

W, H = 2400, 800
sc = Scene(W, H, seed=21, bg=INK)

def rabbit(x, y, k, flip=1, pose=0):
    """sitting rabbit, feet at (x,y), height ~ 2.0*k*... flip=-1 mirrors"""
    m = np.zeros((H, W), np.float32)
    def E(dx, dy, rx, ry, rot=0.0):
        nonlocal m
        m = np.maximum(m, sc.ellipse(x + flip * dx * k, y + dy * k, rx * k, ry * k, flip * math.radians(rot)))
    E(0, -48, 58, 44, -8)          # body
    E(-18, -40, 44, 42)            # haunch
    E(34, -72, 26, 30, 10)         # chest / neck
    E(60, -100, 26, 21, 15)        # head
    E(82, -93, 13, 9, 20)          # nose
    ea = (-14, -22) if pose == 0 else (-4, -28)
    E(48, -150, 8.5, 38, ea[0])    # ears
    E(66, -146, 8.5, 36, ea[1] + 20)
    E(-60, -44, 13, 13)            # tail
    E(44, -10, 22, 7)              # front paw
    E(-4, -8, 42, 9)               # hind foot
    return m

# three pairs in a row: big + small (they face each other), slightly different sizes and poses
layout = [((230, 720), 2.5, 1, 0, (590, 720), 1.35, -1, 1),
          ((1000, 720), 2.35, 1, 1, (1350, 720), 1.45, -1, 0),
          ((1780, 720), 2.6, 1, 0, (2215, 720), 1.3, -1, 1)]
for (bp_, bk, bf, bpose, sp_, sk, sf, spose) in layout:
    for (px, py), k, f, pose in ((bp_, bk, bf, bpose), (sp_, sk, sf, spose)):
        m = rabbit(px, py, k, f, pose)
        sc.glue(mask=m, colour=INK, texture='paper', torn=0.35, rim=0.0)
# lighter paper rim so the silhouettes read as cut paper on the desk: add thin white edge via rim_alpha export
sc.export('rabbits.webp', long=1500, rim_px=7)
print('rabbits ok')

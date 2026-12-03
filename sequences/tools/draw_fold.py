"""fold.webp - sheet of paper folded in half with crease + shading (papercut.Collage + numpy shading). seed=41"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from drawkit import *

W, H = 1500, 1300
sc = Scene(W, H, seed=41, bg=WHITE)
cx = 760
# back half (flat, left): full height
left = [(150, 140), (cx, 150), (cx, 1150), (155, 1160)]
mL = sc.glue(left, WHITE, 'paper', torn=0.3)
# flap folded over (right): slightly narrower and shorter -> perspective of a lifted fold
right = [(cx, 150), (1330, 215), (1320, 1090), (cx, 1150)]
mR = sc.glue(right, '#E7E4E2', 'paper', torn=0.3)
# shading: flap darkens toward the crease (curl), left half gets soft shadow beside the crease
X = sc.XX
gl = np.clip((X - (cx - 260)) / 260, 0, 1) ** 1.6
sc.img *= (1 - 0.16 * gl * mL)[..., None]
gr = np.clip(1 - (X - cx) / 420, 0, 1) ** 1.8
sc.img *= (1 - 0.30 * gr * mR)[..., None]
# crease: thin dark line + highlight on the flap edge
for dx, a, col in ((-1, 0.38, hexc(INK)), (2, 0.35, hexc('#FBFAF8'))):
    line = (np.abs(X - (cx + dx)) < 1.3).astype(np.float32) * (mL + mR > 0.5)
    line = blur(line, 0.9) * a
    sc.img = sc.img * (1 - line[..., None]) + col * line[..., None]
# faint printed lines on the back half (so it reads as a sheet of paper, no text)
for k in range(9):
    y = 300 + k * 90
    sc.crayon([(230, y), (cx - 70 - (k % 3) * 60, y + 4)], 5, '#9C9894', 0.28)
sc.export('fold.webp', long=1400, rim_px=6)
print('fold ok')

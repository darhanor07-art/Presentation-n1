"""podium.webp - 2-1-3 podium of paper blocks, digits drawn as stencil strokes (no fonts). papercut.Collage. seed=91"""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from drawkit import *

W, H = 1700, 1100
sc = Scene(W, H, seed=91, bg=OLD)
base = 980
bw = 450
blocks = [(120, 400, '2', OLD, '#D8CBB5'), (575, 640, '1', RED, DRED), (1030, 270, '3', PARCH, '#B89A7B')]
def digit(ch, cx, cy, hgt, w):
    m = np.zeros((H, W), np.uint8)
    t = int(hgt * 0.17)
    c = lambda p: (int(p[0]), int(p[1]))
    hw = hgt * 0.30
    if ch == '1':
        cv2.line(m, c((cx, cy - hgt / 2)), c((cx, cy + hgt / 2)), 255, t)
        cv2.line(m, c((cx, cy - hgt / 2)), c((cx - hw, cy - hgt / 2 + hgt * 0.2)), 255, t)
    elif ch == '2':
        cv2.ellipse(m, c((cx, cy - hgt * 0.22)), (int(hw), int(hgt * 0.28)), 0, 170, 400, 255, t)
        cv2.line(m, c((cx + hw * 0.9, cy - hgt * 0.05)), c((cx - hw, cy + hgt / 2)), 255, t)
        cv2.line(m, c((cx - hw, cy + hgt / 2)), c((cx + hw, cy + hgt / 2)), 255, t)
    else:
        cv2.ellipse(m, c((cx, cy - hgt * 0.24)), (int(hw), int(hgt * 0.26)), 0, 200, 450, 255, t)
        cv2.ellipse(m, c((cx, cy + hgt * 0.24)), (int(hw * 1.05), int(hgt * 0.27)), 0, -90, 160, 255, t)
    return cv2.GaussianBlur(m.astype(np.float32) / 255, (0, 0), 1.0)
for i, (x0, h, ch, col, side) in enumerate(blocks):
    rng = np.random.default_rng(i)
    j = lambda: rng.uniform(-3, 3)
    top = base - h
    sc.glue([(x0 + j(), base + j()), (x0 + bw + j(), base + j()), (x0 + bw + j(), top + j()), (x0 + j(), top + j())], col, 'paper', torn=0.3)
    sc.glue([(x0 + j() - 6, top - 22 + j()), (x0 + bw + 6, top - 22 + j()), (x0 + bw + 6, top + 6), (x0 - 6, top + 6)], side, 'paper', torn=0.3)
    dm = digit(ch, x0 + bw / 2, top + h * 0.45, min(h * 0.5, 230), bw)
    dcol = hexc(INK) if col != RED else hexc(WHITE)
    sc.img = sc.img * (1 - dm[..., None] * 0.92) + dcol * dm[..., None] * 0.92
# floor strip
sc.glue([(80, base), (W - 80, base), (W - 80, base + 34), (80, base + 34)], INK, 'paper', torn=0.4, rim=0.3)
# star on winner
st = Collage.star_pts(575 + bw / 2, base - 640 - 100, 52, 5, 0.45)
sc.glue(st, '#C9BE2E', 'paper', torn=0.3)
sc.export('podium.webp', long=1500, rim_px=6)
print('podium ok')

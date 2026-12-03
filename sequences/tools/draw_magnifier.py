"""magnifier.webp - halftone print (newscollage.halftone, 45deg) of a magnifying glass, cut out; glass is see-through. seed=71"""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from drawkit import *

S = 1500; SEED = 71
Y, X = np.mgrid[0:S, 0:S].astype(np.float32)
cx, cy, R = 560, 560, 400            # lens centre / outer ring radius
ang = math.radians(45)
ux, uy = math.cos(ang), math.sin(ang)
d = np.hypot(X - cx, Y - cy)
tone = np.ones((S, S), np.float32)
alpha = np.zeros((S, S), np.float32)
# handle: tapered bar along (ux,uy) from ring to far end
t = (X - cx) * ux + (Y - cy) * uy
s = -(X - cx) * uy + (Y - cy) * ux
h0, h1 = R - 20, R + 640
hw = 44 - 6 * np.clip((t - h0) / (h1 - h0), 0, 1)
hm = ((t > h0) & (t < h1) & (np.abs(s) < hw)).astype(np.float32)
cap = np.clip(60 - np.hypot(X - (cx + ux * h1), Y - (cy + uy * h1)), 0, 1)  # rounded end approx
hm = np.maximum(hm, cap * 0 + (np.hypot(X - (cx + ux * h1), Y - (cy + uy * h1)) < 38).astype(np.float32))
hm = blur(hm, 1.0)
cyl = 0.30 + 0.35 * (1 - np.abs(s / 46) ** 2).clip(0, 1) * (s < 0) + 0.18 * (1 - np.abs((s + 18) / 22)).clip(0, 1)
cyl[(t > h0 + 330) & (t < h0 + 520)] = 0.78        # ferrule band lighter
tone = np.where(hm > 0.5, cyl, tone)
# ring: dark metal with highlight arc
ring = ((d < R) & (d > R - 62)).astype(np.float32)
rt = 0.16 + 0.35 * np.clip(np.cos(np.arctan2(Y - cy, X - cx) + math.radians(135)), 0, 1) ** 3
tone = np.where(ring > 0.5, rt, tone)
inner = (d < R - 62)
tone = np.where(inner, 0.98, tone)
# glass: light gradient + crescent glare
glare = np.exp(-(((X - (cx - 150)) ** 2) / 150 ** 2 + ((Y - (cy - 170)) ** 2) / 70 ** 2))
dd = np.hypot(X - (cx - 120), Y - (cy - 140))
cres = ((np.abs(dd - 240) < 24) & (np.arctan2(Y - cy, X - cx) < -1.4) & (np.arctan2(Y - cy, X - cx) > -2.7)).astype(np.float32)
gl = np.where(inner, 0.93 - 0.2 * np.clip((d - 200) / 140, 0, 1) ** 2 - 0.0 * glare, 1)
gl = np.minimum(gl, 1 - 0.0)
tone = np.where(inner, gl, tone)
tone = np.where(inner & (cres > 0), 1.0, tone)
mask_obj = np.maximum(ring, np.maximum(hm, inner.astype(np.float32)))
mask_obj = jag_mask(mask_obj, SEED, 0.35)
alpha, rim = rim_alpha(mask_obj, 5)
paper = paper_fibres(S, S, SEED + 2, PAPER)
rgb, cov = print_halftone(np.clip(tone, 0, 1), paper, INK, cell=7.0, angle=45, seed=SEED)
# make the glass see-through: alpha low inside, keep dots visible
gl_in = blur(inner.astype(np.float32), 1.2) * (1 - blur(ring, 1.2))
glass_a = np.clip(0.12 + 0.9 * cov, 0, 1)
alpha = np.where(gl_in > 0.5, np.maximum(glass_a * 0.9, 0.0) * 1.0, alpha)
alpha = np.where((d < R - 62) , np.clip(0.10 + 0.95 * cov, 0, 1), alpha)
rgb = rgb * (1 - rim[..., None]) + hexc(WHITE) * rim[..., None]
alpha = np.maximum(alpha, rim * (d >= R - 62))
size, _ = save_cutout(rgb, alpha, 'magnifier.webp', long=1500, margin=8)
print('magnifier', size)

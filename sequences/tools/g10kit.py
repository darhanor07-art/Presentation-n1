"""Grade-10 image kit on top of drawkit: tone canvas (ink halftone) + red layer, cv2 shape masks, cut-out export."""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from drawkit import *
from core import noise2d


def mpoly(W, H, pts):
    m = np.zeros((H, W), np.uint8)
    cv2.fillPoly(m, [np.round(np.asarray(pts, np.float64) * 16).astype(np.int32)], 255, cv2.LINE_AA, 4)
    return m.astype(np.float32) / 255


def mell(W, H, cx, cy, rx, ry, rot=0.0):
    m = np.zeros((H, W), np.uint8)
    cv2.ellipse(m, (int(cx), int(cy)), (max(int(rx), 1), max(int(ry), 1)), rot, 0, 360, 255, -1, cv2.LINE_AA)
    return m.astype(np.float32) / 255


def mline(W, H, p, q, w):
    m = np.zeros((H, W), np.uint8)
    cv2.line(m, (int(p[0]), int(p[1])), (int(q[0]), int(q[1])), 255, int(w), cv2.LINE_AA)
    return m.astype(np.float32) / 255


def mpath(W, H, pts, w, closed=False):
    m = np.zeros((H, W), np.uint8)
    cv2.polylines(m, [np.round(np.asarray(pts, np.float64) * 16).astype(np.int32)], closed, 255, int(w), cv2.LINE_AA, 4)
    return m.astype(np.float32) / 255


def mrect(W, H, x0, y0, x1, y1, r=0):
    m = np.zeros((H, W), np.uint8)
    if r <= 0:
        cv2.rectangle(m, (int(x0), int(y0)), (int(x1), int(y1)), 255, -1)
    else:
        r = int(r)
        cv2.rectangle(m, (int(x0 + r), int(y0)), (int(x1 - r), int(y1)), 255, -1)
        cv2.rectangle(m, (int(x0), int(y0 + r)), (int(x1), int(y1 - r)), 255, -1)
        for cx, cy in ((x0 + r, y0 + r), (x1 - r, y0 + r), (x0 + r, y1 - r), (x1 - r, y1 - r)):
            cv2.circle(m, (int(cx), int(cy)), r, 255, -1, cv2.LINE_AA)
    return cv2.GaussianBlur(m.astype(np.float32) / 255, (0, 0), 0.7)


def rot_pts(pts, cx, cy, deg):
    a = math.radians(deg); c, s = math.cos(a), math.sin(a)
    return [(cx + (x - cx) * c - (y - cy) * s, cy + (x - cx) * s + (y - cy) * c) for x, y in pts]


class Cv:
    def __init__(self, W, H, seed):
        self.W, self.H, self.seed = W, H, seed
        self.tone = np.ones((H, W), np.float32)
        self.red = np.ones((H, W), np.float32)
        self.cover = np.zeros((H, W), np.float32)
        self.Y, self.X = np.mgrid[0:H, 0:W].astype(np.float32)

    def put(self, m, val, red=None, ol=0, olval=0.06, cover=True):
        m = np.asarray(m, np.float32)
        if ol:
            b = (m > 0.5).astype(np.uint8)
            k = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2 * ol + 1, 2 * ol + 1))
            edge = cv2.GaussianBlur((cv2.dilate(b, k) - cv2.erode(b, k, iterations=1)).astype(np.float32), (0, 0), 0.6)
            edge = np.clip(edge, 0, 1) * np.clip(cv2.dilate(b, k).astype(np.float32), 0, 1)
            full = np.clip(cv2.GaussianBlur(cv2.dilate(b, k).astype(np.float32), (0, 0), 0.7), 0, 1)
            self.tone = self.tone * (1 - full) + olval * full
            if cover: self.cover = np.maximum(self.cover, full)
        self.tone = self.tone * (1 - m) + np.asarray(val, np.float32) * m
        if red is not None:
            self.red = self.red * (1 - m) + np.asarray(red, np.float32) * m
        elif red is None and False:
            pass
        if cover: self.cover = np.maximum(self.cover, m)

    def clear_red(self, m):
        self.red = self.red * (1 - m) + m

    def sph(self, cx, cy, r, lo=0.15, hi=1.0, light=(-0.45, -0.55)):
        dx = (self.X - cx) / r; dy = (self.Y - cy) / r
        nz = np.sqrt(np.clip(1 - dx * dx - dy * dy, 0, 1))
        l = np.clip(dx * light[0] * -1 * -1 * 0 + (-dx * light[0] - dy * light[1]) * 0.6 + nz * 0.7, 0, 1)
        return lo + (hi - lo) * np.clip(l, 0, 1) ** 1.2

    def finish(self, name, long=1400, cell=7.0, rim_px=6, paper=PAPER, q=80, margin=10, solid=True, mask=None):
        H, W = self.H, self.W
        pr = paper_fibres(H, W, self.seed + 2, paper)
        rgb = pr
        if self.red.min() < 0.995:
            cr = halftone(np.clip(self.red, 0, 1), cell=cell, angle=75, rough=0.1, seed=self.seed + 5, gain=0.5)
            rgb = rgb * (1 - cr[..., None]) + hexc(RED) * cr[..., None] * 0.97
        cov = halftone(np.clip(self.tone, 0, 1), cell=cell, angle=45, rough=0.1, seed=self.seed, gain=0.6)
        rgb = rgb * (1 - cov[..., None]) + hexc(INK) * cov[..., None] * 0.97
        if solid:
            s = 1 - smoothstep(0.08, 0.18, self.tone)
            rgb = rgb * (1 - s[..., None]) + hexc(INK) * s[..., None] * 0.97
        cover = self.cover if mask is None else mask
        alpha, rim = rim_alpha(cover, rim_px)
        rgb = rgb * (1 - rim[..., None]) + hexc(WHITE) * rim[..., None]
        size, _ = save_cutout(rgb, alpha, name, long=long, margin=margin, q=q)
        return size


def torn_mask(W, H, seed, inset=24, amp=0.9, sigma=16):
    m = np.zeros((H, W), np.float32)
    m[inset:H - inset, inset:W - inset] = 1
    j = (noise2d(H, W, 60, 3, seed) - 0.5) * 0.9 + (noise2d(H, W, 9, 2, seed + 3) - 0.5) * 0.5
    return smoothstep(0.47, 0.53, blur(m, sigma) + j * amp * 0.5)


def solid_over(rgb, m, colour, a=1.0):
    return rgb * (1 - (m * a)[..., None]) + hexc(colour) * (m * a)[..., None]

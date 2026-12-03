"""Shared helpers for the Vox deck images. All drawing goes through the vendored claude-drawing lib
(newscollage halftone / papercut Collage). Deterministic, no image model."""
import os, sys
LIB = '/home/user/Presentation-n1/.claude/skills/claude-drawing/lib'
if LIB not in sys.path:
    sys.path.insert(0, LIB)
import numpy as np
import cv2
from PIL import Image
from core import blur, noise2d, smoothstep
from newscollage import halftone
from papercut import Collage, hexc

OUT = '/home/user/Presentation-n1/sequences/assets/img'
INK = '#171716'; PAPER = '#E0DCDA'; WHITE = '#EEEDED'; RED = '#B65255'; DRED = '#93403C'
OLD = '#E4DCCF'; PARCH = '#CFB195'; KRAFT = '#B8946A'


def out(name):
    os.makedirs(OUT, exist_ok=True)
    return os.path.join(OUT, name)


def rim_alpha(mask, rim_px=4):
    """cut-out alpha: mask grown by a few px (white paper rim), soft 1px edge. returns (alpha, rim) floats."""
    m = (np.asarray(mask) > 0.5).astype(np.uint8)
    k = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2 * rim_px + 1, 2 * rim_px + 1))
    d = cv2.dilate(m, k).astype(np.float32)
    a = cv2.GaussianBlur(d, (0, 0), 0.8)
    return np.clip(a, 0, 1), np.clip(a - cv2.GaussianBlur(m.astype(np.float32), (0, 0), 0.8), 0, 1)


def paper_fibres(h, w, seed, base=PAPER):
    """paper colour field with mottling and fibres"""
    b = hexc(base)
    mt = noise2d(h, w, 80, 3, seed)
    fib = noise2d(h, w, 2.2, 2, seed + 1)
    return np.ones((h, w, 3), np.float32) * b * (1 + 0.04 * (mt - 0.5) + 0.05 * (fib - 0.5))[..., None]


def print_halftone(tone, paper_rgb, ink=INK, cell=6.5, angle=45, seed=0, gain=0.6):
    """grayscale tone (0 black..1 white) printed as 45 deg halftone dots of `ink` on paper_rgb"""
    cov = halftone(tone, cell=cell, angle=angle, rough=0.1, seed=seed, gain=gain)
    return paper_rgb * (1 - cov[..., None]) + hexc(ink) * cov[..., None] * 0.97 + paper_rgb * 0.0, cov


def save_cutout(rgb, alpha, name, long=1400, margin=10, q=88):
    """trim to bbox, limit long side, write WebP with alpha. returns (w,h)"""
    a8 = (np.clip(alpha, 0, 1) * 255).astype(np.uint8)
    ys, xs = np.where(a8 > 8)
    y0, y1 = max(ys.min() - margin, 0), min(ys.max() + margin + 1, a8.shape[0])
    x0, x1 = max(xs.min() - margin, 0), min(xs.max() + margin + 1, a8.shape[1])
    c = (np.clip(rgb, 0, 1) * 255).astype(np.uint8)[y0:y1, x0:x1]
    im = Image.fromarray(np.dstack([c, a8[y0:y1, x0:x1]]), 'RGBA')
    s = min(1.0, long / max(im.size))
    if s < 1:
        im = im.resize((round(im.width * s), round(im.height * s)), Image.LANCZOS)
    im.save(out(name), 'WEBP', quality=q, method=6)
    return im.size, (x0, y0, s)


def jag_mask(mask, seed, amp=0.5):
    """ragged scissor/torn edge on a float mask"""
    h, w = mask.shape
    j = (noise2d(h, w, 4, 2, seed) - 0.5) * 0.5 + (noise2d(h, w, 16, 2, seed + 1) - 0.5) * 0.5
    return smoothstep(0.47, 0.53, blur(mask, 2.0) + j * 0.25 * amp)


from core import polygon_mask, blob_pts, spline


class Scene(Collage):
    """papercut Collage that remembers where paper was glued, so the result can be exported as a cut-out with alpha.
    Pieces cast NO shadow by default (the deck adds its own)."""

    def __init__(self, W, H, seed, bg=OLD):
        super().__init__(W, H, seed=seed)
        self.background(bg, texture='paper')
        self.cover = np.zeros((H, W), np.float32)

    def glue(self, pts=None, colour=KRAFT, texture='paper', mask=None, torn=0.25, rim=0.7, shadow=0.0, **kw):
        m = self.piece(pts=pts, colour=colour, texture=texture, mask=mask, torn=torn, rim=rim, shadow=shadow, **kw)
        self.cover = np.maximum(self.cover, m)
        return m

    def ellipse(self, cx, cy, rx, ry, rot=0.0):
        pts = blob_pts(cx, cy, rx, ry, rough=0.0, n=72, seed=0, rot=rot)
        return polygon_mask(self.H, self.W, pts, ss=2)

    def export(self, name, long=1400, rim_px=6, margin=10):
        alpha, _ = rim_alpha(self.cover, rim_px)
        return save_cutout(self.img, alpha, name, long=long, margin=margin)

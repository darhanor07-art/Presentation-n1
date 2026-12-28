"""The beads, computed (not rendered): a sphere seen from above under the window. World and picture axes: x right, y down, z to the eye.

ball(d, kind, R) -> premultiplied RGBA uint8, d x d px. kind 'amber' | 'navy', R = 3x3 orientation (object -> view), the drill hole on its x axis.
roll(R, dx, dy, radius) -> R after rolling by (dx, dy) on the table. TURNS[0..5] = resting orientations for beads that do not roll.
"""
import math
from functools import lru_cache

import cv2
import numpy as np


def rot(ax, ay, az, t):
    n = math.sqrt(ax * ax + ay * ay + az * az)
    x, y, z = ax / n, ay / n, az / n
    c, s = math.cos(t), math.sin(t)
    k = 1 - c
    return np.array([[c + x * x * k, x * y * k - z * s, x * z * k + y * s],
                     [y * x * k + z * s, c + y * y * k, y * z * k - x * s],
                     [z * x * k - y * s, z * y * k + x * s, c + z * z * k]])


def roll(R, dx, dy, radius=30.0):
    d = math.hypot(dx, dy)
    return R if d < 1e-7 else rot(-dy, dx, 0, d / radius) @ R


TURNS = [rot(0, 0, 1, a) @ rot(1, 0, 0, b) for a, b in ((.6, 0), (2.1, .5), (3.3, -.4), (4.4, .9), (5.2, -.8), (1.2, 1.3))]


def _unit(*v):
    a = np.array(v, np.float32)
    return a / np.linalg.norm(a)


@lru_cache(64)
def _ground(n, kind):
    """Everything that does not turn with the bead."""
    a = ((np.arange(n, dtype=np.float32) + .5) / n) * 2 - 1
    x, y = np.meshgrid(a, a)
    r = np.sqrt(x * x + y * y)
    P = np.stack([x, y, np.sqrt(np.clip(1 - r * r, 0, 1))], -1)
    ndl = np.clip(P @ _unit(-.52, -.56, .645), 0, 1)[..., None]
    # the window in a polished ball: a curved patch towards the upper left, three panes along it, two across
    turn = np.angle(np.exp(1j * (np.arctan2(y, x) + .75 * np.pi)))                    # 0 = straight to the upper left
    u, v = turn * .62, r - .62
    qu, qv = np.abs(u) - (.62 * np.pi / 6 - .06), np.abs(v) - (.12 - .06)
    sd = np.hypot(np.maximum(qu, 0), np.maximum(qv, 0)) + np.minimum(np.maximum(qu, qv), 0) - .06      # rounded corners
    soft = lambda d: np.clip(.5 - d / .045, 0, 1)
    bars = (1 - .85 * soft(np.abs(np.abs(u) - .62 * np.pi / 18) - .014)) * (1 - .85 * soft(np.abs(v) - .012))
    pane = soft(sd) * bars * (1 - .28 * np.clip(np.abs(turn) / (np.pi / 6), 0, 1) ** 2)
    gloss = np.clip(1 - ((x + .27) ** 2 + (y + .31) ** 2) / .40, 0, 1) ** 2
    alpha = np.clip((1 - r) * n / 2 + .5, 0, 1)
    if kind == 'amber':
        away = np.clip(P @ _unit(.55, .62, .30), 0, 1)[..., None]                     # the light that went through comes out here
        g = dict(away=away ** 2.6, low=np.clip((r - .55) / .4, 0, 1)[..., None] * np.clip((x + y) * .75 + .1, 0, 1)[..., None],
                 rim=np.clip((r - .78) / .22, 0, 1)[..., None] ** 2, deep=(ndl ** .9) * .5 + .5 * np.clip(1 - away * 1.3, 0, 1))
    else:
        g = dict(shade=.42 + .75 * ndl,
                 rim=(np.clip((r - .72) / .28, 0, 1) ** 2.2 * np.clip(.35 - (x + y) * .4, 0, 1))[..., None])
    return dict(g, P=P, pane=(pane * (.85 if kind == 'amber' else .7))[..., None], gloss=gloss[..., None] * .17, alpha=alpha)


def _swirl(Q):
    x, y, z = Q[..., 0], Q[..., 1], Q[..., 2]
    out = 0
    for w, f, k in ((.55, 3.1, 1.0), (.3, 6.3, 2.1), (.15, 12.0, .4)):
        out = out + w * (np.sin(x * f + 1.7 * np.sin(y * f * .7 + k) + k) * np.sin(y * f * .9 + 1.3 * np.sin(z * f * .8 - k))
                         * np.cos(z * f * .75 + k * .5))
    return np.clip(out * .9 + .5, 0, 1)[..., None]


def _c(*v):
    return np.array(v, np.float32)


def ball(d, kind, R):
    d = max(2, int(d))
    ss = 3 if d < 80 else 2
    n = d * ss
    g = _ground(n, kind)
    R = R.astype(np.float32)
    Q = g['P'] @ R
    sw = _swirl(Q)
    if kind == 'amber':
        # honey: deep orange where the lamp strikes, golden where the light leaves; never dark enough to read as brown
        col = _c(.945, .515, .012) + (_c(.80, .345, .0) - _c(.945, .515, .012)) * np.clip(1 - g['deep'] * 1.25, 0, 1)
        col = col + (_c(1., .73, .20) - col) * sw ** 1.8 * .62
        col = col * (1 - (1 - sw) ** 3 * _c(.08, .18, .10))
        col = col + (_c(1., .70, .17) - col) * np.clip(g['away'] * 1.15, 0, 1) * .88
        col = col + _c(.05, .055, .05) * g['low']
        col = col + (_c(.70, .285, .0) - col) * g['rim'] * .7 * np.clip(1 - g['low'] * 1.3, 0, 1)
    else:
        body = _c(.0708, .1348, .306)
        col = (body + (_c(.16, .27, .55) - body) * sw ** 2 * .5) * g['shade'] + _c(.42, .52, .72) * g['rim'] * .26
    for sg in (1, -1):                                                                # the drill hole, both ends
        ax = R[:, 0] * sg
        if ax[2] > .15:
            hole = np.clip((.028 - (1 - g['P'] @ ax)) / .012, 0, 1)[..., None] * min((float(ax[2]) - .15) / .2, 1.0)
            col = col * (1 - hole * (_c(.45, .68, .8) if kind == 'amber' else .75))
    col = col + (_c(1, .99, .96) - col) * g['pane']
    col = col + (1 - col) * g['gloss']
    a = g['alpha']
    im = cv2.merge([np.clip(col[..., i], 0, 1) * a for i in range(3)] + [a])
    im = cv2.resize(im, (d, d), interpolation=cv2.INTER_AREA)
    return cv2.convertScaleAbs(im, alpha=255)


@lru_cache(256)
def resting(d, kind, turn):
    return ball(d, kind, TURNS[turn])

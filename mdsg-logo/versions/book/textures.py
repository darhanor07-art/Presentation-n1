"""The book's surfaces as pictures: paper tooth, the weave of book cloth, a desk of long-grained wood, the die.

Computed once with fixed seeds; reading a picture costs Cycles far less than running noise nodes at every sample.
"""
import os

import cv2
import numpy as np
from scipy.ndimage import gaussian_filter

import film as first_film

GRAIN_UNITS = 2.0  # one tile of paper grain, units
WEAVE_UNITS, THREAD = 0.64, 32  # one tile of cloth; a thread's pitch in its pixels
WOOD_UNITS = (13.0, 9.2)  # one tile of desk, along and across the grain: four boards
WOOD_PIXELS = (2600, 1840)
STAMP = 9.0  # steepness of the pressed edges


def _noise(shape, sigma, seed):
    """Tileable noise of unit spread; sigma (across, along) in pixels stretches its grain."""
    field = gaussian_filter(np.random.default_rng(seed).standard_normal(shape).astype(np.float32), sigma, mode="wrap")
    return field / field.std()


def _bytes(field):
    return np.clip(field * 255 + 0.5, 0, 255).astype(np.uint8)


def _grain():
    return _bytes(0.5 + 0.16 * (_noise((1024, 1024), 0.9, 1) + 0.6 * _noise((1024, 1024), 3.0, 2)))


def _weave():
    n = 640
    y, x = np.mgrid[0:n, 0:n] * (2 * np.pi / THREAD)
    jitter = _noise((n, n), 5, 3), _noise((n, n), 5, 4)
    a, b = np.sin(x / 2 + 0.35 * jitter[0]) ** 2, np.sin(y / 2 + 0.35 * jitter[1]) ** 2
    over = (np.sin(x / 2) * np.sin(y / 2) > 0).astype(np.float32)  # which thread lies on top alternates
    height = gaussian_filter(np.where(over > 0, a, b), 1.2, mode="wrap")
    slub = _noise((n, n), (1.0, 14), 5) + _noise((n, n), (14, 1.0), 6)  # uneven yarn
    return _bytes(0.15 + 0.62 * height + 0.07 * slub)


def _wood():
    """sRGB colour of the desk; its grain runs along the picture's rows."""
    width, height = WOOD_PIXELS
    shape = (height, width)
    board = height // 4
    rng = np.random.default_rng(18)
    # the rings of the trunk: thin dark lines at uneven distances, bent a little and never quite parallel
    wander = 9 * _noise(shape, (50, 240), 11) + 1.2 * _noise(shape, (4, 30), 12)
    rows = np.arange(height, dtype=np.float32)[:, None] + wander
    line = _noise((height,), 1.3, 13) + 0.6 * _noise((height,), 4.0, 14)
    line = np.clip(line / line.std() - 0.55, 0, None).astype(np.float32)
    cols = np.floor(rows).astype(np.int64)
    part = rows - cols
    rings = line[cols % height] * (1 - part) + line[(cols + 1) % height] * part
    pores = np.clip(_noise(shape, (0.6, 5), 16) - 1.3, 0, None)  # short dark dashes
    tone = 0.62 - 0.17 * rings - 0.09 * pores + 0.035 * _noise(shape, (1.0, 45), 15) + 0.06 * _noise(
        shape, (30, 320), 17)
    tone += np.repeat(rng.uniform(-0.07, 0.07, 4), board)[:height, None].astype(np.float32)
    stops = [0.1, 0.5, 0.85]
    colours = np.array([(58, 31, 15), (116, 73, 41), (152, 101, 60)], np.float32)  # RGB
    rgb = np.stack([np.interp(tone, stops, colours[:, c]) for c in range(3)], axis=-1).astype(np.float32)
    rgb[np.arange(height) % board < 3] *= 0.35  # the seams between the boards
    return np.clip(rgb + 0.5, 0, 255).astype(np.uint8)


def _die():
    """The first version's exact mask of the lockup with soft edges: what stamps the cover."""
    return cv2.GaussianBlur(first_film.mask(first_film.SECONDS, 2), (0, 0), 3.0)


def _die_normal(die):
    """The stamped board's normals, seen from outside (-z), in lid coordinates: a ready picture instead of a bump.

    A bump node reads its height three times at every sample. The picture's rows run up the lid's y.
    """
    down_y, along_x = np.gradient(die.astype(np.float32) / 255)
    normal = np.dstack([-STAMP * along_x, -STAMP * down_y, -np.ones_like(along_x)])
    normal /= np.linalg.norm(normal, axis=2, keepdims=True)
    return _bytes(0.5 + 0.5 * normal)


def make(folder):
    """Write grain, weave, wood, die and its normals into folder; returns {name: path}."""
    folder.mkdir(parents=True, exist_ok=True)
    found = {}
    die = _die()
    pictures = dict(grain=_grain(), weave=_weave(), wood=_wood(), die=die, die_normal=_die_normal(die))
    for name, picture in pictures.items():
        path = folder / f"{name}.png"
        part = folder / f"{name}_{os.getpid()}.png"
        cv2.imwrite(str(part), picture[..., ::-1] if picture.ndim == 3 else picture)
        os.replace(part, path)
        found[name] = path
    return found

#!/usr/bin/env python3
"""Slide s00, the MDSG logo film, and the flight through its logo into the storm of s01.

  <python with ../mdsg-logo/requirements.txt> tools/intro.py          after render.mjs s01, before encode.py s00 s01

Writes out/frames/s00/%05d.jpg           the logo film, then the living loop: the finished logo with chalk dust
       out/audio/s00.wav                 the film's sound, then silence for the loop
       out/frames/s01/00000..00033.jpg   the flight: the white plate turns into a window onto the storm and the lens goes through it
The fresh renders under the flight are kept in out/frames/s01_plain, so running it again never flies through its own output."""
import os
import shutil
import sys
import time
from concurrent.futures import ProcessPoolExecutor
from functools import lru_cache
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parent))
from encode import H, PROJ, RATE, W, tail_samples, timeline  # noqa: E402

FLIGHT = 34                                  # pictures of s01 (30 a second) until the lens is through


def way(n):
    """Share of the distance to the window flown at picture n; the magnification is 1 / (1 - way)."""
    return np.clip(n / FLIGHT, 0, 1) ** 2.2


# skia, cv2, soundfile, Pillow and the logo film are imported only here: mix.py takes FLIGHT and way from this file under the system Python
def load():
    global cv2, skia, sf, Image, film, logo, sound
    import cv2
    import skia
    import soundfile as sf
    from PIL import Image
    sys.dont_write_bytecode = True           # leave the logo film's folder as it is
    sys.path.insert(0, str(PROJ.parent / "mdsg-logo"))
    import film
    import logo
    import sound
    cv2.setNumThreads(1)


OUT = PROJ / "out"
S00, S01, PLAIN = OUT / "frames" / "s00", OUT / "frames" / "s01", OUT / "frames" / "s01_plain"
MARK = b"tools/intro.py: seen through the logo"       # JPEG comment of the pictures written into s01
TARGET_LUFS = -19.5                                   # the talk's loudest scenes are -17..-19
FADE_IN = (264, 390)                                  # the dust appears once the logo has stopped moving
# the lens goes through the letter-free lower left of the plate; FIXED is the point of the zoom that brings LENS to the middle at 13x
LENS, Z_MID = np.array([345.0, 646.0]), 13.0
FIXED = (Z_MID * LENS - np.array([W / 2, H / 2])) / (Z_MID - 1)

# ---- chalk dust: 110 motes, each with its own slow fall, sway and breath, all periodic in the phase 0..1 of the loop
N = 110
_r = np.random.default_rng(12)
near = _r.uniform(0, 1, N) ** 2.2                     # 0 far and sharp .. 1 near and soft
sig = 0.95 + 5.6 * near ** 1.3
amp = np.where(near < 0.25, _r.uniform(0.10, 0.42, N), _r.uniform(0.035, 0.09, N) * (1.3 - near * 0.6))
x0, y0 = _r.uniform(-40, 1960, N), _r.uniform(-60, 1080, N)
fall = (70 + 150 * near) * _r.uniform(0.7, 1.3, N)    # px in one loop
drift = _r.uniform(-60, 60, N)
sway, turns, p1, p2 = _r.uniform(8, 34, N), _r.integers(1, 3, N), _r.uniform(0, 6.28, N), _r.uniform(0, 6.28, N)
ph0 = _r.uniform(0, 1, N)
DUST = np.array([0.80, 0.89, 1.0], np.float32)


def smooth(p):
    p = np.clip(p, 0, 1)
    return p * p * (3 - 2 * p)


def free(x, y):
    """The lockup stays clean: no dust within 34 px of it, full strength from 110 px on."""
    return smooth((np.hypot(max(252 - x, 0, x - 1672), max(347 - y, 0, y - 733)) - 34) / 76)


def dust(phase, zoom=1.0):
    """Light of the motes (linear), seen at a magnification about FIXED."""
    a = np.zeros((H, W), np.float32)
    for i in range(N):
        u = (phase + ph0[i]) % 1.0
        breath = np.sin(np.pi * u) ** 2 * (0.75 + 0.25 * np.sin(2 * np.pi * 2 * turns[i] * u + p2[i]))
        x = x0[i] + drift[i] * (u - 0.5) + sway[i] * np.sin(2 * np.pi * turns[i] * u + p1[i])
        y = y0[i] + fall[i] * u + 0.35 * sway[i] * np.sin(2 * np.pi * (turns[i] + 1) * u + p2[i])
        light = amp[i] * breath * free(x, y)
        if light <= 0:
            continue
        x, y, s = FIXED[0] + (x - FIXED[0]) * zoom, FIXED[1] + (y - FIXED[1]) * zoom, sig[i] * zoom
        R = int(np.ceil(3.2 * s)) + 1
        gx = np.arange(max(int(np.floor(x)) - R, 0), min(int(np.floor(x)) + R + 1, W))
        gy = np.arange(max(int(np.floor(y)) - R, 0), min(int(np.floor(y)) + R + 1, H))
        if len(gx) and len(gy):
            a[np.ix_(gy, gx)] += light * np.outer(np.exp(-0.5 * ((gy - y) / s) ** 2), np.exp(-0.5 * ((gx - x) / s) ** 2))
    return a


# ---- colour: everything is mixed in linear light
def to_linear(v):
    return np.where(v <= 0.04045, v / 12.92, ((v + 0.055) / 1.055) ** 2.4).astype(np.float32)


def to_srgb(x):
    x = np.clip(x, 0, 1)
    return (np.where(x <= 0.0031308, x * 12.92, 1.055 * np.maximum(x, 1e-9) ** (1 / 2.4) - 0.055) * 255 + 0.5).astype(np.uint8)


def ground():
    return to_linear(np.array([int(film.GROUND[j:j + 2], 16) for j in (1, 3, 5)]) / 255)


# ---- the finished logo at any size
def mask(ox, oy, k):
    """Coverage 0..1 of the lockup with screen = (ox, oy) + k * unit; 4 rows per pixel, as in the film."""
    sub = film.SUBROWS
    pixels = np.zeros((H * sub, W), np.uint8)
    surface = skia.Surface.MakeRasterDirect(skia.ImageInfo.Make(W, H * sub, skia.kGray_8_ColorType, skia.kOpaque_AlphaType), pixels)
    canvas = surface.getCanvas()
    canvas.clear(0xFF000000)
    ink, hole = skia.Paint(AntiAlias=True, Color=0xFFFFFFFF), skia.Paint(AntiAlias=True, Color=0xFF000000)
    canvas.scale(1, sub)
    canvas.translate(float(ox), float(oy))
    canvas.scale(float(k), float(k))

    def letter(ch, x, y, paint, sx=1.0, sy=1.0):
        canvas.save()
        canvas.translate(x, y)
        canvas.scale(sx, sy)
        canvas.drawPath(logo.glyph(ch), paint)
        canvas.restore()

    plate = skia.Path()
    first, *rest_points = logo.plate_points()
    plate.moveTo(*first)
    for point in rest_points:
        plate.lineTo(*point)
    plate.close()
    canvas.drawPath(plate, ink)
    # the film's own clips stay: under a clip skia rounds the edges a little differently
    canvas.save()
    canvas.clipRect(skia.Rect.MakeLTRB(0, -1, logo.W - logo.LW, logo.H + 1), True)
    for ch, x in logo.LX.items():
        letter(ch, x, logo.LB, hole)
    canvas.restore()
    canvas.clipRect(skia.Rect.MakeLTRB(logo.W, -50, 900, 400), True)
    for row, text in enumerate(logo.ROWS):
        for ch, offset in zip(text, logo.cells(row)):
            letter(ch, logo.TX + offset, logo.TB + row * logo.TP, ink, logo.SX, logo.SY)
    return cv2.resize(pixels, (W, H), interpolation=cv2.INTER_AREA).astype(np.float32) / 255


@lru_cache(maxsize=None)
def rest():
    return mask(*film.ORIGIN_END, logo.K)


def lockup(light):
    """The finished logo on its ground with `light` of dust, sRGB."""
    G = ground()
    return to_srgb(G + rest()[..., None] * (1 - G) + light[..., None] * DUST)


# ---- the flight
def zoom(n):
    return 1 / max(1 - float(way(n)), 1e-3)


def opening(n):
    """The plate at picture n of the flight, blurred over a half-open shutter."""
    if n == 0:
        return rest()
    a, b = zoom(n - 0.25), zoom(n + 0.25)
    if a > 16:                                        # the whole screen lies inside the plate
        return np.ones((H, W), np.float32)
    count = int(np.clip(abs(np.log(b / a)) * 1700 / 1.6, 1, 90))
    total = np.zeros((H, W), np.float32)
    for i in range(count):
        z = min(zoom(n - 0.25 + 0.5 * (i + 0.5) / count), 40)
        total += mask(*(FIXED + (np.array(film.ORIGIN_END) - FIXED) * z), logo.K * z)
    return total / count


def seen_through(n, scene):
    """Picture n of s01: the storm (linear) seen through the plate, out of fog and over-exposure."""
    u = min(n / 16, 1)
    view = np.minimum(scene * (1 + 7 * (1 - u) ** 2.2) + (1 - u) ** 1.7, 1)
    G = ground()
    img = G + opening(n)[..., None] * (view - G)
    left = 1 - smooth(n / 14)
    if left > 0:                                      # the dust goes on as in the hold, rushing past the lens
        img = img + (left * dust(n / 30 / 12, zoom(n) ** 1.25))[..., None] * DUST
    return to_srgb(img)


# ---- writing
def save(path, pixels, **options):
    tmp = path.with_suffix(".tmp")
    Image.fromarray(pixels).save(tmp, "JPEG", **options)
    os.replace(tmp, path)


def film_frame(job):
    i, L = job
    if i <= FADE_IN[0]:
        img = film.paint(film.coverage(i))            # the logo film's own picture
    else:
        a, b = FADE_IN
        img = lockup(smooth((i - a) / (b - a)) * dust((i - b) / L % 1.0))
    save(S00 / f"{i:05d}.jpg", img, quality=96, subsampling=0)


def flight_frame(n):
    with Image.open(PLAIN / f"{n:05d}.jpg") as im:
        icc = im.info.get("icc_profile")
        scene = to_linear(np.asarray(im.convert("RGB"), np.float32) / 255)
    # the renderer's own JPEG settings: all pictures of a clip must have one sampling
    save(S01 / f"{n:05d}.jpg", seen_through(n, scene), quality=95, subsampling=2, comment=MARK, icc_profile=icc)


def keep_fresh_renders():
    PLAIN.mkdir(parents=True, exist_ok=True)
    for n in range(FLIGHT):
        src, kept = S01 / f"{n:05d}.jpg", PLAIN / f"{n:05d}.jpg"
        if not src.is_file():
            sys.exit(f"missing {src}: render s01 first")
        with Image.open(src) as im:
            ours = im.info.get("comment") == MARK
        if not ours:
            shutil.copyfile(src, kept.with_suffix(".tmp"))
            os.replace(kept.with_suffix(".tmp"), kept)
        elif not kept.is_file():
            sys.exit(f"{src} is already a picture of the flight and {kept} is gone: render s01 again")


def film_sound(path, L, fps):
    x = sound.build().astype(np.float64)
    x *= sound.db(TARGET_LUFS - sound.lufs(x))
    end = RATE // 50
    last = float(np.abs(x[-end:]).max())
    assert last < sound.db(-60), f"the film's sound has not died away: {last}"
    x[-end:] *= np.linspace(1, 0, end)[:, None]
    full = np.concatenate([x, np.zeros((tail_samples(L, fps), 2))])
    sf.write(path, full, RATE, subtype="PCM_16")
    print(f"{path.name}: {sound.lufs(x):.2f} LUFS, true peak {20 * np.log10(sound.true_peak_env(x).max()):.2f} dBTP, "
          f"last 20 ms peak {20 * np.log10(last + 1e-12):.0f} dBFS, {len(x) / RATE:.2f} s + {(len(full) - len(x)) / RATE:.2f} s of silence")


def main():
    start = time.time()
    load()
    seg = next(s for s in timeline()["segments"] if s["id"] == "s00")
    A, L, fps = seg["A"], seg["L"], seg["fps"]
    assert fps == film.FPS and A == round(film.SECONDS * film.FPS), "s00 does not match the logo film"
    assert np.abs(rest() - film.coverage(A - 1)).max() <= 1 / 255 + 1e-6, "the lockup drawn here is not the film's last picture"
    S00.mkdir(parents=True, exist_ok=True)
    (OUT / "audio").mkdir(parents=True, exist_ok=True)
    keep_fresh_renders()
    with ProcessPoolExecutor(4, initializer=load) as pool:
        list(pool.map(film_frame, [(i, L) for i in range(A + L)], chunksize=4))
        list(pool.map(flight_frame, range(FLIGHT)))
    film_sound(OUT / "audio" / "s00.wav", L, fps)
    print(f"{A + L} pictures of s00, {FLIGHT} of the flight in {time.time() - start:.1f} s")


if __name__ == "__main__":
    main()

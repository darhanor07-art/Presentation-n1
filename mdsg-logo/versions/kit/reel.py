"""Stills, contact sheets, picture encode and sound mux of any of the films (the general form of ../../build.py)."""
import importlib
import subprocess as sp
from collections import deque
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFont

from cinetic import stage

OUT = Path(__file__).resolve().parents[1] / "out"
WORKERS = 2


def load(name):
    """The film module of a name: "beat" is versions/beat/film.py, "beat_tall" is versions/beat/tall.py."""
    base, tall, _ = name.partition("_tall")
    return importlib.import_module(f"versions.{base}.{'tall' if tall else 'film'}")


def folder(film):
    """The name load() knows the module by; its results go to OUT/<that>."""
    _, base, part = film.__name__.split(".")
    return base if part == "film" else f"{base}_{part}"


def sound_of(film):
    return importlib.import_module(f"{film.__package__}.sound")


def frames(film):
    return round(film.SECONDS * film.FPS)


def movie(film):
    return OUT / f"{film.NAME}.mp4"


def _fresh(path):
    """stage.finish refuses existing files, and a failed run must not leave the old result looking new."""
    path.parent.mkdir(parents=True, exist_ok=True)
    path.unlink(missing_ok=True)
    return path


def _render(module, i):
    return importlib.import_module(module).frame(i)


def _index(film, t):
    return min(max(round(t * film.FPS), 0), frames(film) - 1)


def ordered(film, indices):
    """frame(i) for every index, in order, with only a few finished pictures held in memory."""
    with ProcessPoolExecutor(WORKERS) as pool:
        waiting = deque()
        for i in indices:
            waiting.append(pool.submit(_render, film.__name__, i))
            if len(waiting) > 2 * WORKERS:
                yield waiting.popleft().result()
        while waiting:
            yield waiting.popleft().result()


def still(film, times):
    indices = [_index(film, t) for t in times]
    for t, image in zip(times, ordered(film, indices)):
        path = _fresh(OUT / folder(film) / "stills" / f"t_{round(t * 1000):04d}ms.png")
        Image.fromarray(image).save(path)
        print(path)


def _sheet(film, name, indices, labels, cols, width):
    height = round(width * film.SIZE[1] / film.SIZE[0])
    gap, rows = 6, -(-len(indices) // cols)
    sheet = Image.new("RGB", (cols * (width + gap) - gap, rows * (height + gap) - gap), (120, 120, 120))
    draw, font = ImageDraw.Draw(sheet), ImageFont.load_default(size=14)
    for n, (image, label) in enumerate(zip(ordered(film, indices), labels)):
        x, y = n % cols * (width + gap), n // cols * (height + gap)
        sheet.paste(Image.fromarray(image).resize((width, height), Image.Resampling.BOX), (x, y))
        draw.text((x + 6, y + height - 20), label, fill=(230, 120, 30), font=font)
    path = _fresh(OUT / folder(film) / f"{name}.png")
    sheet.save(path)
    print(path)


def sheet(film, name, times, cols=4, width=640):
    _sheet(film, name, [_index(film, t) for t in times], [f"{t:.2f}" for t in times], cols, width)


def strip(film, name, first, last, step=2, cols=6, width=420):
    indices = list(range(first, last + 1, step))
    _sheet(film, name, indices, [f"{i}  {i / film.FPS:.3f}" for i in indices], cols, width)


def picture(film):
    """The silent picture, OUT/<film>/picture.mp4; the still ending is rendered once."""
    width, height = film.SIZE
    total = frames(film)
    moving = total if film.STILL_FROM is None else film.STILL_FROM
    path = _fresh(OUT / folder(film) / "picture.mp4")
    pending = _fresh(path.with_name("picture_part.mp4"))
    # a key frame where the picture comes to rest, else the encoder refreshes it a moment later and its edges twitch
    rest = [] if film.STILL_FROM is None else ["-force_key_frames", f"{(film.STILL_FROM - 0.5) / film.FPS:.5f}"]
    # the encoder and colour flags of ../../build.py
    command = [
        "ffmpeg", "-hide_banner", "-v", "error", "-n",
        "-f", "rawvideo", "-pix_fmt", "rgb24", "-video_size", f"{width}x{height}",
        "-framerate", str(film.FPS), "-i", "pipe:0", "-an", "-filter_threads", "2",
        "-vf", "scale=in_range=full:out_color_matrix=bt709:out_range=tv,format=yuv420p,setsar=1,"
               "setparams=range=tv:color_primaries=bt709:color_trc=bt709:colorspace=bt709",
        "-color_range", "tv", "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709",
        "-c:v", "libx264", "-threads", "4", "-preset", "slow", "-crf", "13", *rest, "-movflags", "+faststart",
        str(pending),
    ]
    encoder = sp.Popen(command, stdin=sp.PIPE)
    try:
        for image in ordered(film, range(moving)):
            encoder.stdin.write(np.ascontiguousarray(image).tobytes())
        if moving < total:
            data = np.ascontiguousarray(film.frame(moving)).tobytes()
            for _ in range(moving, total):
                encoder.stdin.write(data)
    finally:
        encoder.stdin.close()
        status = encoder.wait()
    if status:
        raise RuntimeError("Encoder failed.")
    pending.replace(path)
    print(path)


def final(film):
    """Picture and mastered sound, OUT/<NAME>.mp4."""
    mix = sound_of(film).build()
    path = _fresh(movie(film))
    # the mix is mastered and has its own ending, so no second fade-out
    stage.finish(OUT / folder(film) / "picture.mp4", path, film.SECONDS, film.FPS, mix, fade=0)
    print(path)

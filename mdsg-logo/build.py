"""Command line for the film: stills, sheets, picture, sound mux, logo files. Everything goes to out/."""
import argparse
import subprocess as sp
from collections import deque
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFont

import film
import logo
from cinetic import stage

OUT = Path(__file__).resolve().parent / "out"
WORKERS = 4
FRAMES = round(film.SECONDS * film.FPS)
WIDTH, HEIGHT = film.SIZE


def _fresh(path):
    """stage.finish refuses existing files, and a failed run must not leave the old result looking new."""
    path.parent.mkdir(parents=True, exist_ok=True)
    path.unlink(missing_ok=True)
    return path


def _frame_index(t):
    return min(max(round(t * film.FPS), 0), FRAMES - 1)


def _rgb(i):
    return film.paint(film.coverage(i))


def _alpha(i):
    return (film.coverage(i) * 65535 + 0.5).astype(np.uint16)


def _ordered(work):
    """Results of work(i) for every frame, in order, with only a few finished frames held in memory."""
    moving = film.STILL_FROM
    with ProcessPoolExecutor(WORKERS) as pool:
        waiting = deque()
        for i in range(moving):
            waiting.append(pool.submit(work, i))
            if len(waiting) > 2 * WORKERS:
                yield waiting.popleft().result()
        while waiting:
            yield waiting.popleft().result()
    last = work(moving)
    for _ in range(moving, FRAMES):
        yield last


def _encode(command, frames):
    encoder = sp.Popen(command, stdin=sp.PIPE)
    try:
        for data in frames:
            encoder.stdin.write(data)
    finally:
        encoder.stdin.close()
        status = encoder.wait()
    if status:
        raise RuntimeError("Encoder failed.")


def still(times):
    with ProcessPoolExecutor(WORKERS) as pool:
        for t, image in zip(times, pool.map(_rgb, map(_frame_index, times))):
            path = _fresh(OUT / "stills" / f"t_{round(t * 1000):04d}ms.png")
            Image.fromarray(image).save(path)
            print(path)


def _sheet(name, indices, labels, cols, width):
    height = round(width * HEIGHT / WIDTH)
    gap, rows = 6, -(-len(indices) // cols)
    sheet = Image.new("RGB", (cols * (width + gap) - gap, rows * (height + gap) - gap), (120, 120, 120))
    draw, font = ImageDraw.Draw(sheet), ImageFont.load_default(size=14)
    with ProcessPoolExecutor(WORKERS) as pool:
        for n, (image, label) in enumerate(zip(pool.map(_rgb, indices), labels)):
            x, y = n % cols * (width + gap), n // cols * (height + gap)
            sheet.paste(Image.fromarray(image).resize((width, height), Image.Resampling.BOX), (x, y))
            draw.text((x + 6, y + height - 20), label, fill=(255, 200, 60), font=font)
    path = _fresh(OUT / f"{name}.png")
    sheet.save(path)
    print(path)


def sheet(name, times, cols, width):
    _sheet(name, [_frame_index(t) for t in times], [f"{t:.2f}" for t in times], cols, width)


def strip(name, first, last, step, cols, width):
    indices = list(range(first, last + 1, step))
    _sheet(name, indices, [f"{i}  {i / film.FPS:.3f}" for i in indices], cols, width)


def picture():
    path = _fresh(OUT / "picture.mp4")
    # encoder and colour flags of stage.render, with a slower preset and finer quality
    command = [
        "ffmpeg", "-hide_banner", "-v", "error", "-n",
        "-f", "rawvideo", "-pix_fmt", "rgb24", "-video_size", f"{WIDTH}x{HEIGHT}",
        "-framerate", str(film.FPS), "-i", "pipe:0", "-an", "-filter_threads", "2",
        "-vf", "scale=in_range=full:out_color_matrix=bt709:out_range=tv,format=yuv420p,setsar=1,"
               "setparams=range=tv:color_primaries=bt709:color_trc=bt709:colorspace=bt709",
        "-color_range", "tv", "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709",
        "-c:v", "libx264", "-threads", "4", "-preset", "slow", "-crf", "13", "-movflags", "+faststart", str(path),
    ]
    _encode(command, (image.tobytes() for image in _ordered(_rgb)))
    print(path)


def svg():
    path = _fresh(OUT / "MDSG_logo.svg")
    logo.write_svg(path)
    print(path)


def final():
    import sound

    mix = sound.build()
    path = _fresh(OUT / "MDSG_logo.mp4")
    # the mix is mastered and has its own ending, so no second fade-out
    stage.finish(OUT / "picture.mp4", path, film.SECONDS, film.FPS, mix, fade=0)
    print(path)


def alpha():
    path = _fresh(OUT / "MDSG_logo_transparent.mov")
    sound_from = OUT / "MDSG_logo.mp4"
    command = ["ffmpeg", "-hide_banner", "-v", "error", "-n", "-f", "rawvideo", "-pix_fmt", "rgba64le",
               "-video_size", f"{WIDTH}x{HEIGHT}", "-framerate", str(film.FPS), "-i", "pipe:0"]
    if sound_from.exists():
        command += ["-i", str(sound_from), "-map", "0:v:0", "-map", "1:a:0", "-c:a", "pcm_s16le"]
    command += [
        "-vf", "scale=in_range=full:out_color_matrix=bt709:out_range=tv,format=yuva444p10le,"
               "setparams=range=tv:color_primaries=bt709:color_trc=bt709:colorspace=bt709",
        "-c:v", "prores_ks", "-profile:v", "4444", "-pix_fmt", "yuva444p10le", "-alpha_bits", "16",
        "-vendor", "apl0", "-t", str(film.SECONDS), str(path),
    ]
    ink = np.array([int(film.INK[j:j + 2], 16) * 257 for j in (1, 3, 5)], "<u2")

    def straight():
        rgba = np.empty((HEIGHT, WIDTH, 4), "<u2")
        rgba[..., :3] = ink  # straight alpha: the colour is the ink everywhere
        for cov in _ordered(_alpha):
            rgba[..., 3] = cov
            yield rgba.tobytes()

    _encode(command, straight())
    print(path)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    sub = parser.add_subparsers(dest="command", required=True)
    p = sub.add_parser("still")
    p.add_argument("times", type=float, nargs="+")
    p = sub.add_parser("sheet")
    p.add_argument("name")
    p.add_argument("times", type=float, nargs="+")
    p.add_argument("--cols", type=int, default=4)
    p.add_argument("--width", type=int, default=640)
    p = sub.add_parser("strip")
    p.add_argument("name")
    p.add_argument("first", type=int)
    p.add_argument("last", type=int)
    p.add_argument("--step", type=int, default=2)
    p.add_argument("--cols", type=int, default=6)
    p.add_argument("--width", type=int, default=420)
    for name in ("picture", "svg", "final", "alpha"):
        sub.add_parser(name)
    args = vars(parser.parse_args())
    command = {f.__name__: f for f in (still, sheet, strip, picture, svg, final, alpha)}[args.pop("command")]
    command(**args)


if __name__ == "__main__":
    main()

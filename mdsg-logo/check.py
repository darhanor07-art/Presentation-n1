"""Measures the acceptance criteria of BEATS.md. Exit status 1 if any check fails."""
import argparse
import json
import subprocess as sp
import sys
from pathlib import Path

import cv2
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter

import film
import logo
from cinetic import stage

FRAMES = round(film.SECONDS * film.FPS)
WIDTH, HEIGHT = film.SIZE
failed = []


def report(name, measured, limit, ok):
    if not ok:
        failed.append(name)
    print(f"{name}: {measured} (limit {limit}) {'ok' if ok else 'FAIL'}")


def check_logo(png):
    """The film's last frame against the supplied PNG, at the PNG's own sampling."""
    theirs = np.asarray(Image.open(png).convert("RGBA"), np.float32)[..., 3] / 255
    rows, cols = theirs.shape
    scale = 4
    ours = film.mask(film.SECONDS - 1 / film.FPS, scale).astype(np.float32) / 255
    left = (film.ORIGIN_END[0] - 14.166 * logo.K) * scale
    upper = (film.ORIGIN_END[1] - 17.433 * logo.K) * scale
    size = (round(cols * logo.K * scale), round(rows * logo.K * scale))
    shift = np.float32([[1, 0, left], [0, 1, upper]])
    crop = cv2.warpAffine(ours, shift, size, flags=cv2.INTER_LINEAR | cv2.WARP_INVERSE_MAP)
    small = gaussian_filter(cv2.resize(crop, (cols, rows), interpolation=cv2.INTER_AREA), 0.5)
    rms = float(np.sqrt(np.mean((small - theirs)[12:130, 8:414] ** 2)))
    report("a) logo rms", f"{rms:.4f}", "0.045", rms <= 0.045)


def _exposures():
    for i in range(FRAMES):
        yield from stage.shutter_times(i, film.FPS, film.samples(i), film.SHUTTER)


def check_words():
    right, left = -np.inf, np.inf
    for t in _exposures():
        ox, _, k = film.camera(t)
        x = film.X(t)
        for r, text in enumerate(logo.ROWS):
            if t <= film.WORD_START[r]:
                continue
            start = x + film.GAP + film.word_shift(r, t)
            a = start + film.BOUNDS[text[0]].left() * logo.SX
            b = start + film.CELLS[r][-1] + film.BOUNDS[text[-1]].right() * logo.SX
            if b > x:
                right = max(right, ox + k * b)
                left = min(left, ox + k * max(a, x))
    report("b) right-most word ink, px", f"{right:.1f}", "<= 1890", right <= 1890)
    report("b) left-most visible word ink, px", f"{left:.1f}", ">= 0, so only the line cuts", left >= 0)


def check_still_runs():
    run = longest = 0
    previous = np.array(film.anchors(0))
    for i in range(1, round(4.3 * film.FPS)):
        points = np.array(film.anchors(i / film.FPS))
        run = run + 1 if np.hypot(*(points - previous).T).max() <= 0.12 else 0
        longest, previous = max(longest, run), points
    report("c) longest still run before 4.3 s, frames", longest, "15", longest <= 15)


def check_letters():
    gap, line = np.inf, 255
    for i in range(film.STILL_FROM + 1):
        t = i / film.FPS
        x = film.X(t)
        spans = []
        for ch in logo.LX:
            left = film.letter_x(ch, t) + film.BOUNDS[ch].left()
            right = min(film.letter_x(ch, t) + film.BOUNDS[ch].right(), x - logo.LW)
            if left < right:
                spans.append((left, right))
        gap = min([gap] + [b[0] - a[1] for a, b in zip(spans, spans[1:])])
        # every whole pixel inside the line must be ink: no letter right of it, no seam in it
        ox, oy, k = film.camera(t)
        c0, c1 = int(np.ceil(ox + k * (x - logo.LW) + 0.5)), int(ox + k * x - 0.5)
        r0 = int(np.ceil(oy + k * float(logo.top(x - logo.LW)))) + 1
        r1 = int(oy + k * film.strike_y(t)) - 1
        strip = film.mask(t)[max(r0, 0):min(r1, HEIGHT), max(c0, 0):min(c1, WIDTH)]
        if strip.size:
            line = min(line, int(strip.min()))
    report("d) smallest gap between big letters, units", f"{gap:.2f}", "> 0", gap > 0)
    report("d) lowest coverage inside the line, of 255", line, "255", line == 255)


def check_end():
    last = film.coverage(film.STILL_FROM)
    changed = sum(not np.array_equal(film.coverage(i), last) for i in range(film.STILL_FROM + 1, FRAMES))
    report(f"e) frames differing from frame {film.STILL_FROM}", changed, "0", changed == 0)
    # (ink, ground) pixel lines on either side of the four straight edges of the plate
    edges = [(last[586:733, 252], last[586:733, 251]), (last[347:643, 1117], last[347:643, 1118]),
             (last[347, 401:1118], last[346, 401:1118]), (last[732, 252:639], last[733, 252:639])]
    bad = sum(int((inside != 1).sum() + (outside != 0).sum()) for inside, outside in edges)
    report("e) impure pixels along the edges x 252, x 1118, y 347, y 733", bad, "0", bad == 0)


def check_repeat():
    i = 146
    difference = float(np.abs(film.coverage(i) - film.coverage(i)).max())
    report(f"f) difference between two renders of frame {i}", difference, "0", difference == 0)


def _probe(movie, *args):
    command = ["ffprobe", "-v", "error", *args, "-show_streams", "-show_format", "-of", "json", str(movie)]
    return json.loads(sp.check_output(command))


def _decoded(movie, i):
    command = ["ffmpeg", "-v", "error", "-i", str(movie), "-vf",
               f"select=eq(n\\,{i}),scale=in_color_matrix=bt709:in_range=tv:out_range=full,format=rgb24",
               "-frames:v", "1", "-f", "rawvideo", "pipe:1"]
    return np.frombuffer(sp.check_output(command), np.uint8).reshape(HEIGHT, WIDTH, 3).astype(np.float32)


def check_movie(movie):
    info = _probe(movie, "-count_frames")
    video = next(s for s in info["streams"] if s["codec_type"] == "video")
    for key, want in (("codec_name", "h264"), ("pix_fmt", "yuv420p"), ("color_space", "bt709"),
                      ("color_primaries", "bt709"), ("color_transfer", "bt709"), ("width", WIDTH),
                      ("height", HEIGHT), ("r_frame_rate", "60/1"), ("avg_frame_rate", "60/1")):
        report(f"g) {key}", video.get(key), want, video.get(key) == want)
    frames = int(video["nb_read_frames"])
    report("g) video frames", frames, FRAMES, frames == FRAMES)
    duration = float(video["duration"])
    report("g) duration, s", duration, f"{film.SECONDS} +- 1 frame", abs(duration - film.SECONDS) <= 1 / film.FPS)
    for i in (0, FRAMES - 1):
        difference = float(np.abs(_decoded(movie, i) - film.paint(film.coverage(i))).mean())
        report(f"g) decoded frame {i} vs film, levels", f"{difference:.3f}", "2", difference <= 2)
    audio = [s for s in info["streams"] if s["codec_type"] == "audio"]
    if not audio:
        print("g) no audio track: audio checks skipped")
    for stream in audio:
        for key, want in (("codec_name", "aac"), ("sample_rate", "48000"), ("channels", 2)):
            report(f"g) audio {key}", stream.get(key), want, stream.get(key) == want)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--logo", type=Path)
    parser.add_argument("--movie", type=Path)
    args = parser.parse_args()
    if args.logo:
        check_logo(args.logo)
    check_words()
    check_still_runs()
    check_letters()
    check_end()
    check_repeat()
    if args.movie:
        check_movie(args.movie)
    sys.exit(1 if failed else 0)


if __name__ == "__main__":
    main()

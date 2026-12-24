"""The checks every film must pass (the general form of ../../check.py). Each prints value, limit and ok or FAIL.

A film module may set
  LIT = True          a lit 3D picture: the lockup is compared with the wider limit
  lockup()            float coverage (H, W) of its exact finished logo, if that is not the one of ../../logo.py
  CHECKS = [f, ...]   its own checks, each f() -> list of (name, measured, limit, ok)
  HOLDS = [(a, b), ...]  seconds in which the picture is meant to stand, so that it can be read
and its sound module
  EVENTS = [(t, label), ...] or [(t, label, stem), ...]    sounds that must start within 12 ms of t
  stems()             {name: (n, 2)}; an event that names a stem is measured there instead of in the mix
"""
import hashlib
import json
import subprocess as sp
import sys

import cv2
import numpy as np
from scipy.ndimage import gaussian_filter, maximum_filter1d

import film as first
from sound import SR, db_of, lufs, true_peak_env
from versions.kit import reel

LOGO_RMS = {False: 0.03, True: 0.06}
FROZEN_LEVELS, FROZEN_SECONDS = 0.02, 0.35
ONSET_LIMIT = 0.012


def _digest(image):
    return hashlib.sha256(np.ascontiguousarray(image).tobytes()).hexdigest()


def _linear(image):
    c = image.astype(np.float32) / 255
    c = np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)
    return c @ np.float32([0.2126, 0.7152, 0.0722])


def _lockup():
    """Coverage of the finished logo of ../../logo.py, rastered at 4x."""
    fine = first.mask(first.SECONDS, 4).astype(np.float32) / 255
    return cv2.resize(fine, first.SIZE, interpolation=cv2.INTER_AREA)


def check_logo(film):
    """The film's ink share per pixel, between its local ground and ink levels, against the exact coverage."""
    exact = film.lockup() if hasattr(film, "lockup") else _lockup()
    seen = _linear(film.frame(reel.frames(film) - 1))
    levels = []
    for pure in (exact < 0.001, exact > 0.999):
        weight = gaussian_filter(pure.astype(np.float32), 25)
        levels.append(gaussian_filter(np.where(pure, seen, 0).astype(np.float32), 25) / np.maximum(weight, 1e-6))
    ground, ink = levels
    share = (seen - ground) / np.where(np.abs(ink - ground) < 1e-3, 1e-3, ink - ground)
    ys, xs = np.nonzero(exact > 0.5)
    box = np.s_[max(ys.min() - 20, 0):ys.max() + 21, max(xs.min() - 20, 0):xs.max() + 21]
    rms = float(np.sqrt(np.mean((np.clip(share, -0.5, 1.5) - exact)[box] ** 2)))
    limit = LOGO_RMS[bool(getattr(film, "LIT", False))]
    return [("last picture vs exact lockup, rms", f"{rms:.4f}", limit, rms <= limit)]


def check_repeat(film):
    total = reel.frames(film)
    picked = [total // 10, total * 2 // 5, total * 7 // 10]
    here = [_digest(film.frame(i)) for i in picked]
    same = here == [_digest(film.frame(i)) for i in picked[::-1]][::-1]
    code = ("import sys\nfrom versions.kit import checks, reel\n"
            f"film = reel.load({reel.folder(film)!r})\nprint(checks._digest(film.frame({picked[1]})))")
    fresh = sp.check_output([sys.executable, "-c", code], text=True).split()[-1]
    return [(f"frames {picked} rendered twice", "identical" if same else "differ", "identical", same),
            (f"frame {picked[1]} in a fresh process", "identical" if fresh == here[1] else "differs", "identical",
             fresh == here[1])]


def check_motion(film):
    """From STILL_FROM on nothing changes; before it nothing stands for long, except in the film's own HOLDS."""
    total = reel.frames(film)
    meant = {i for a, b in getattr(film, "HOLDS", ()) for i in range(round(a * film.FPS), round(b * film.FPS) + 1)}
    still = total if film.STILL_FROM is None else film.STILL_FROM
    previous = last = None
    run = longest = changed = 0
    where = 0
    for i, image in enumerate(reel.ordered(film, range(total))):
        if i == still:
            last = image
        elif i > still:
            changed += not np.array_equal(image, last)
        if previous is not None and i <= still:
            run = run + 1 if i not in meant and cv2.absdiff(image, previous).mean() < FROZEN_LEVELS else 0
            if run > longest:
                longest, where = run, i - run
        previous = image
    found = []
    if film.STILL_FROM is not None:
        found.append((f"pictures differing after frame {still}", changed, 0, changed == 0))
    limit = int(FROZEN_SECONDS * film.FPS)
    found.append((f"longest frozen stretch before frame {still} (from {where}), frames", longest, limit,
                  longest <= limit))
    return found


def _probe(path):
    command = ["ffprobe", "-v", "error", "-count_frames", "-show_streams", "-of", "json", str(path)]
    return json.loads(sp.check_output(command))["streams"]


def _decoded(path, i, size):
    command = ["ffmpeg", "-v", "error", "-i", str(path), "-vf",
               f"select=eq(n\\,{i}),scale=in_color_matrix=bt709:in_range=tv:out_range=full,format=rgb24",
               "-frames:v", "1", "-f", "rawvideo", "pipe:1"]
    return np.frombuffer(sp.check_output(command), np.uint8).reshape(size[1], size[0], 3).astype(np.float32)


def check_movie(film):
    path = reel.movie(film)
    if not path.exists():
        return [("finished file", "missing", path.name, False)]
    streams = _probe(path)
    video = next(s for s in streams if s["codec_type"] == "video")
    audio = next((s for s in streams if s["codec_type"] == "audio"), {})
    wanted = {"codec_name": "h264", "pix_fmt": "yuv420p", "color_space": "bt709", "color_primaries": "bt709",
              "color_transfer": "bt709", "width": film.SIZE[0], "height": film.SIZE[1],
              "r_frame_rate": f"{film.FPS}/1", "avg_frame_rate": f"{film.FPS}/1"}
    found = [(f"file {key}", video.get(key), want, video.get(key) == want) for key, want in wanted.items()]
    total = reel.frames(film)
    count, duration = int(video["nb_read_frames"]), float(video["duration"])
    found.append(("file frames", count, total, count == total))
    found.append(("file duration, s", duration, film.SECONDS, abs(duration - film.SECONDS) <= 1 / film.FPS))
    for key, want in (("codec_name", "aac"), ("sample_rate", "48000"), ("channels", 2)):
        found.append((f"file audio {key}", audio.get(key), want, audio.get(key) == want))
    for i in (0, total - 1):
        difference = float(np.abs(_decoded(path, i, film.SIZE) - film.frame(i)).mean())
        found.append((f"decoded frame {i} vs film, levels", f"{difference:.3f}", 2, difference <= 2))
    command = ["ffmpeg", "-v", "error", "-i", str(path), "-map", "0:a:0", "-f", "f32le", "-ac", "2", "pipe:1"]
    decoded = np.frombuffer(sp.check_output(command), np.float32).reshape(-1, 2)
    peak = 20 * np.log10(true_peak_env(decoded).max())
    found.append(("true peak of the decoded AAC, dBTP", f"{peak:.2f}", -1.2, peak <= -1.2))
    return found


def onset(y, t):
    """When the sound near t starts, seconds: the first rise clearly above what was ringing just before."""
    level = np.abs(y).max(axis=1)
    envelope = maximum_filter1d(level, int(.002 * SR))
    a, b, c = (max(int((t + d) * SR), 0) for d in (-.040, -.013, .060))
    before = envelope[a:b].max() if b > a else 0.0
    peak = level[b:c].max()
    if peak <= 1.1 * before or peak < 1e-4:
        return None
    return (b + int(np.argmax(level[b:c] >= before + 0.15 * (peak - before)))) / SR


def check_sound(film):
    module = reel.sound_of(film)
    mix = module.build()
    loud = lufs(mix.astype(np.float64))
    peak = 20 * np.log10(true_peak_env(mix).max())
    tail = db_of(mix[-SR // 5:])
    dc = float(np.abs(mix.mean(axis=0)).max())
    start = float(np.abs(mix[0]).max())
    length = round(film.SECONDS * SR)
    found = [("sound shape", mix.shape, (length, 2), mix.shape == (length, 2)),
             ("loudness, LUFS", f"{loud:.2f}", "-14.5 +- 0.3", abs(loud + 14.5) <= 0.3),
             ("true peak of the mix, dBTP", f"{peak:.2f}", -1.8, peak <= -1.8),
             ("first sample", start, 0, start == 0),
             ("last 0.2 s peak, dBFS", f"{tail:.1f}", -55, tail < -55),
             ("DC", f"{dc:.1e}", 1e-4, dc < 1e-4)]
    stems = module.stems() if hasattr(module, "stems") else {}
    for t, label, *stem in getattr(module, "EVENTS", []):
        at = onset(stems[stem[0]] if stem and stem[0] in stems else mix, t)
        late = None if at is None else 1000 * (at - t)
        found.append((f"onset of {label} at {t:.3f} s, ms late", "none" if late is None else f"{late:+.1f}",
                      f"+-{1000 * ONSET_LIMIT:.0f}", late is not None and abs(late) <= 1000 * ONSET_LIMIT))
    return found


def run(film):
    """All checks of a film module; True if every one passed."""
    checks = [lambda f=f: f(film) for f in (check_logo, check_repeat, check_motion, check_sound, check_movie)]
    passed = True
    for check in checks + list(getattr(film, "CHECKS", [])):
        for name, measured, limit, ok in check():
            print(f"{name}: {measured} (limit {limit}) {'ok' if ok else 'FAIL'}", flush=True)
            passed = passed and bool(ok)
    return passed

#!/usr/bin/env python3
"""The sound of the seven slides -> out/audio/<seg>.wav (48 kHz stereo 16 bit: the action, then one period of the loop's sound).

  python3 sound/build.py [--plots DIR]

Small dry things on a wooden table at night over one quiet bed. The rolling of the amber bead follows out/motion.json,
so first: python3 film/timeline.py --dump out/motion.json
"""
import argparse
import json
import sys
from pathlib import Path

import numpy as np
import pyloudnorm
import soundfile as sf
from PIL import Image, ImageDraw
from scipy import signal

PROJ = Path(__file__).resolve().parent.parent
ASSETS = Path(__file__).resolve().parent / "assets"
sys.path.insert(0, str(PROJ / "tools"))
from encode import tail_samples, timeline  # noqa: E402

SR, FPS = 48000, 30
SPF = SR // FPS                      # samples per picture
BED_DB, WARM_DB = -52.0, -56.0       # RMS of the bed, and of what the room gains on slide 6 from f 128
ROLL_DB = -23.0                      # peak of the rolling at 18 table px per frame, zoom 1
CEIL = 10 ** (-19 / 20)              # no single contact of the rolling gets louder than this

# slide, frame or (from, to), sound, peak dBFS, pan (-.35 left .. .35 right)
EVENTS = [
    ("s1", (0, 34), "rustle", -21, -.05), ("s1", 34, "snap", -13, 0),
    *[("s1", f, "wood", db, pan) for f, db, pan in
      ((40, -20, -.20), (43, -22, .14), (44, -21, -.08), (47, -19, .02), (49, -22, .20), (52, -20, -.15), (53, -22, .09), (57, -21, -.03), (60, -22, .12))],
    ("s2", 50, "tick", -17, -.05),
    *[("s2", f, "buzz", db, 0) for f, db in ((56, -18), (80, -16.5), (96, -15), (108, -14), (117, -13), (124, -12.5), (130, -12))],
    ("s2", 171, "switch", -13, .06), ("s2", (206, 258), "slide", -20, .12), ("s2", 260, "felt", -16, .16),
    ("s3", (25, 49), "unroll", -14, -.18), ("s3", 49, "stop", -18, -.18),
    ("s3", 74, "clack", -13, -.19), ("s3", 128, "clack", -13, -.19), ("s3", 179, "clack", -13, -.19),
    ("s4", 58, "tick", -16, -.30), ("s4", 60, "tick", -18, -.29), ("s4", 102, "cushion", -18, .18),
    ("s4", (114, 134), "swing", -22, -.28), ("s4", 134, "latch", -14, -.28), ("s4", (136, 168), "pages", -20, 0),
    ("s5", 2, "latch", -17, -.28), ("s5", 62, "tick", -17, -.04),
    *[("s5", f, "clack", -16, pan) for f, pan in ((74, -.06), (100, -.17), (126, -.28), (152, -.28), (178, -.17), (204, -.06))],
    *[("s5", f + 3, "touch", -22, pan) for f, pan in ((74, -.06), (100, -.17), (126, -.28), (152, -.28), (178, -.17), (204, -.06))],
    ("s6", 36, "tick", -18, -.10), ("s6", 74, "tick", -19, .16), ("s6", (86, 109), "open", -16, .16),
    ("s7", 114, "tick", -14, .03),
    *[("s7", f, "clack", -18, -.22) for f in (134, 141.5, 148, 156, 166.5)],
]


def db(x):
    return 10.0 ** (x / 20)


def rms_db(x):
    return 20 * np.log10(np.sqrt(np.mean(np.square(x))) + 1e-12)


def true_peak_db(x):
    return 20 * np.log10(np.abs(signal.resample_poly(x, 4, 1, axis=0)).max() + 1e-12)


def filt(x, lo=None, hi=None, order=2):
    """Band, high or low pass between lo and hi Hz."""
    kind, f = ("bandpass", (lo, hi)) if lo and hi else ("highpass", lo) if lo else ("lowpass", hi)
    return signal.sosfilt(signal.butter(order, f, kind, fs=SR, output="sos"), x)


def seconds(t):
    return np.arange(int(t * SR)) / SR


def asset(name, semitones=0.0):
    y, sr = sf.read(ASSETS / f"{name}.flac", dtype="float64")
    y = y if y.ndim == 1 else y.mean(1)
    return signal.resample(y, int(round(len(y) * SR / sr / 2 ** (semitones / 12))))


def shaped(y, attack=.001, tau=None, release=.004):
    """Soft edges; tau lets it die away, so that nothing rings on."""
    t = np.arange(len(y)) / SR
    env = np.minimum(1, t / attack) * np.minimum(1, (t[-1] - t) / release)
    if tau:
        env *= np.exp(-t / tau)
    return y * env


def add(buf, at, y):
    """Mix y (mono or stereo, as buf) into buf from sample `at`."""
    a, b = max(at, 0), min(at + len(y), len(buf))
    if b > a:
        buf[a:b] += y[a - at:b - at]


def panned(y, pan):
    a = (np.clip(pan, -1, 1) + 1) * np.pi / 4
    return np.stack([y * np.cos(a), y * np.sin(a)], 1) * np.sqrt(2)


# ---------------------------------------------------------------- the things on the table: (rng, duration in s) -> mono

def grain(rng, freq, tau):
    t = seconds(tau * 6)
    return shaped(np.sin(2 * np.pi * freq * t) + .25 * rng.standard_normal(len(t)) * np.exp(-t / .0006), .00015, tau, .001)


def friction(rng, speed, lo, hi, grains=900):
    """Something dragged over wood or paper: dense tiny irregular contacts; speed (0..1 per sample) drives level."""
    n = len(speed)
    hits = np.zeros(n)
    at = rng.integers(0, n, int(grains * n / SR))
    hits[at] = rng.standard_normal(len(at)) * rng.lognormal(0, .6, len(at))
    y = filt(signal.fftconvolve(hits, np.exp(-np.arange(200) / 40.0))[:n] + .25 * rng.standard_normal(n), lo, hi)
    uneven = filt(rng.standard_normal(n), hi=18)
    return y * speed * np.clip(1 + .5 * uneven / (uneven.std() + 1e-9), .2, 2.2)


def rustle(rng, d):
    u = seconds(d) / d
    return shaped(friction(rng, np.minimum(1, u * 5) * (1 - u) ** .6 + .05, 1200, 6500, 1400), .02, release=.05)


def snap(rng, d):
    t = seconds(.12)
    hit = filt(rng.standard_normal(len(t)), 1500, 5500) * np.exp(-t / .004)
    return shaped(hit + .5 * np.sin(2 * np.pi * 165 * t) * np.exp(-t / .018), .0003)


def wood(rng, d):
    return shaped(asset(f"board_wood_{rng.integers(1, 5)}", rng.uniform(5, 9)), tau=.025)


def tick(rng, d):
    return shaped(asset(f"board_wood_{rng.integers(1, 5)}", rng.uniform(9, 11)), tau=.018)


def buzz(rng, d):
    """A phone vibrating on wood: the motor's hum and the rattle of its body against the table."""
    t = seconds(.28)
    f0 = rng.uniform(162, 178)
    hum = sum(np.sin(2 * np.pi * k * f0 * t + k) / k ** 1.3 for k in range(1, 7))
    knock = np.clip(np.sin(2 * np.pi * f0 * t), 0, 1) ** 8
    rattle = filt(rng.standard_normal(len(t)) * knock * rng.lognormal(0, .5, len(t)), 700, 3200)
    return shaped(hum + 4.5 * rattle, .018, release=.05)


def switch(rng, d):
    return shaped(asset("light_switch"), tau=.06)


def slide(rng, d):
    x = np.linspace(0, 1, int(d * SR))
    way = x ** 2 / (x ** 2 + (1 - x) ** 3.2)
    speed = np.gradient(way)
    return shaped(friction(rng, (speed / speed.max()) ** .8, 220, 2400, 700), .03, release=.05)


def felt(rng, d):
    return shaped(filt(asset("book_knock", -2), hi=650), .004, .045)


def cushion(rng, d):
    return shaped(filt(asset("book_knock", -5), hi=420), .012, .04)


def unroll(rng, d):
    x = 1.678 * seconds(d) * FPS / 6
    speed = x * np.exp(-x)
    y = friction(rng, speed / speed.max(), 500, 3800, 800)
    y /= np.abs(y).max()
    at = .0
    while at < d - .1:                                   # the tube turns: soft low taps, further and further apart
        add(y, int(at * SR), .35 * (1 - at / d) * grain(rng, rng.uniform(230, 300), .012))
        at += .05 + .25 * at
    return shaped(y, .02, release=.08)


def stop(rng, d):
    return shaped(filt(asset("board_wood_3", -4), hi=1500), .003, .03)


def clack(rng, d):
    """Bead against bead."""
    y = np.zeros(int(.05 * SR))
    for freq, tau, a in ((2750, .006, 1), (4300, .004, .6), (6200, .0025, .35), (900, .008, .35)):
        add(y, 0, a * grain(rng, freq * rng.uniform(.96, 1.04), tau))
    return y


def touch(rng, d):
    return shaped(filt(asset("board_wood_1", 2), hi=1800), .004, .02)


def swing(rng, d):
    u = seconds(d) / d
    return shaped(friction(rng, np.sin(np.pi * u) ** 2, 180, 900, 500), .03, release=.05)


def latch(rng, d):
    y = np.zeros(int(.16 * SR))
    add(y, 0, shaped(asset("board_tick_13", -5), tau=.02))
    add(y, int(.035 * SR), .8 * shaped(filt(asset("board_wood_3", -3), hi=1800), tau=.025))
    return y


def pages(rng, d):
    """Many books opening: small single leaves, spread over the table (stereo)."""
    y = np.zeros((int((d + .15) * SR), 2))
    for at in np.sort(rng.uniform(0, d, 30)):
        leaf = shaped(filt(asset(f"board_tick_0{rng.integers(1, 5)}", rng.uniform(-5, 0)), 600, 6000), .002, .025)
        add(y, int(at * SR), panned(leaf * rng.uniform(.4, 1), rng.uniform(-.3, .3)))
    return y


def open(rng, d):  # noqa: A001 - the name of the sound in EVENTS
    """A heavy book opens: the cover and a few leaves turn over; the cover lies down at two thirds, the last leaf at the end."""
    y = np.zeros(int((d + .2) * SR))
    leaf = shaped(filt(asset("book_strip_1", -3), 250, 3500), .05, release=.15)
    add(y, 0, leaf / np.abs(leaf).max())
    late = leaf[:int(.6 * d * SR)] / np.abs(leaf).max()
    add(y, int(.45 * d * SR), .7 * late * np.linspace(1, 0, len(late)))
    cover = felt(rng, 0)
    add(y, int(.67 * d * SR), .9 * cover / np.abs(cover).max())
    return y


SOUNDS = {f.__name__: f for f in (rustle, snap, wood, tick, buzz, switch, slide, felt, cushion, unroll, stop, clack, touch, swing, latch, pages, open)}


# ---------------------------------------------------------------- rolling

def roll(rng, v, zoom, pan):
    """A hard round bead on fine wood: tiny irregular contacts over a soft low body.
    v = speed in table px per picture, zoom, pan: arrays at the sound's rate. Returns stereo, unscaled."""
    n = len(v)
    v = filt(np.minimum(v, 40), hi=5, order=1).clip(0)    # no sound starts or stops dead
    on = np.clip((v - .15) / .6, 0, 1)
    u = np.clip(v / 18, 0, 1.15)
    amp = on * u ** .7
    turn = np.cumsum(v) * FPS / SR / 30                  # radians of the bead (r = 30)
    bright = np.clip(u * np.minimum(zoom, 1), 0, 1)
    y = np.zeros(n)
    banks = [[grain(rng, rng.uniform(*f), rng.uniform(*tau)) for _ in range(16)]
             for f, tau in (((650, 1700), (.0015, .004)), ((2000, 5200), (.0007, .002)))]
    rate = (10 + 3.5 * v) * on / SR                        # sparse enough to hear them one by one
    for i in np.flatnonzero(rng.random(n) < rate):
        add(y, int(i), banks[int(rng.random() < .6 * bright[i])][rng.integers(16)] * amp[i] * rng.lognormal(-1.1, .75))
    for i in np.flatnonzero(np.diff(np.floor(turn / (2 * np.pi)), prepend=0) * on):     # the drill hole comes round
        add(y, int(i), 1.3 * amp[i] * banks[0][0])
    body = filt(rng.standard_normal(n), 130, 430)
    y += body / (body.std() + 1e-9) * .12 * amp * (1 + .35 * np.sin(turn) + .15 * np.sin(2.7 * turn))
    far = np.clip((1 - zoom) / .8, 0, 1)
    y = ((1 - far) * y + far * filt(y, hi=1100)) * np.minimum(zoom, 1) ** .6
    return panned(y, pan)


def roll_scale():
    """Gain that puts the rolling at its reference level."""
    n = 2 * SR
    y = roll(np.random.default_rng(7), np.full(n, 18.0), np.ones(n), np.zeros(n))
    return db(ROLL_DB) / np.percentile(np.abs(y), 99.9)


def approach(f, f0, hl):
    return np.where(f > f0, 1 - 2.0 ** (-np.maximum(f - f0, 0) / hl), 0.0)


def navy_bead(f):
    """Slide 1's second bead (not in motion.json): a quadratic Bézier to the dot of the first «і», approach from f 56."""
    p0, p1, dot1 = np.array([(2040, 300), (1440, 290), (1418.9, 437.5)])
    u = np.linspace(0, 1, 400)[:, None]
    q = (1 - u) ** 2 * p0 + 2 * (1 - u) * u * p1 + u ** 2 * dot1
    way = np.r_[0, np.cumsum(np.linalg.norm(np.diff(q, axis=0), axis=1))]
    return np.stack([np.interp(approach(f, 56, 5) * way[-1], way, q[:, k]) for k in (0, 1)], -1)


# ---------------------------------------------------------------- the bead's motion

def motion():
    """(x, speed, camera x, zoom) per film picture."""
    path = PROJ / "out/motion.json"
    if not path.is_file():
        sys.exit(f"missing {path}: run python3 film/timeline.py --dump out/motion.json")
    data = json.loads(path.read_text())
    if data["A"] != {s["id"]: s["A"] for s in timeline()["segments"]}:
        sys.exit(f"{path} and timeline.json disagree about the lengths")
    return tuple(np.array(data[k]) for k in ("x", "speed", "cx", "z"))


# ---------------------------------------------------------------- the bed

def periodic_noise(rng, n, gain):
    """Noise of exactly one period n with the spectrum gain(f)."""
    f = np.fft.rfftfreq(n, 1 / SR)
    y = np.fft.irfft(gain(f) * np.exp(2j * np.pi * rng.random(len(f))) * (f > 25), n)
    return y / y.std()


def beds():
    """(bed, warmth): one 8 s period each, stereo: room tone and a faint winter wind behind the glass."""
    rng = np.random.default_rng(11)
    n = 8 * SR
    t = np.arange(n) / n * 2 * np.pi
    room = lambda f: 1 / (1 + (f / 170) ** 1.5)
    wind = lambda f: np.exp(-np.log((f + 1) / 430) ** 2 / .5) / (1 + (f / 1100) ** 4) / np.sqrt(f + 50)
    common = periodic_noise(rng, n, room)
    out = []
    for side in range(2):
        gust = 1 + .22 * np.sin(2 * t + 1.3 + .7 * side) + .12 * np.sin(3 * t + 4.0) + .06 * np.sin(7 * t + side)
        out.append(.6 * common + .55 * periodic_noise(rng, n, room) + .55 * gust * periodic_noise(rng, n, wind))
    bed = np.stack(out, 1)
    warm = np.stack([periodic_noise(rng, n, lambda f: np.exp(-np.log((f + 1) / 190) ** 2 / .6)) for _ in range(2)], 1)
    return bed * db(BED_DB) / np.sqrt(np.mean(bed ** 2)), warm * db(WARM_DB) / np.sqrt(np.mean(warm ** 2))


# ---------------------------------------------------------------- the slides

def slide_sound(k, seg, start, move, bed, warm, scale):
    sid, cut = seg["id"], seg["A"] * SPF
    n = cut + tail_samples(seg["L"])
    fx = np.zeros((n, 2))
    rng = np.random.default_rng(100 + k)
    for slide_id, frame, name, level, pan in EVENTS:
        if slide_id != sid:
            continue
        first, last = frame if isinstance(frame, tuple) else (frame, frame)
        y = SOUNDS[name](rng, (last - first) / FPS)
        y = y if y.ndim == 2 else panned(y, pan)
        add(fx, int(first * SPF), y * db(level) / np.abs(y).max())

    at = np.arange(cut) / SPF
    x, speed, cx, z = (np.interp(at, np.arange(seg["A"]), a[start:start + seg["A"]]) for a in move)
    add(fx, 0, CEIL * np.tanh(scale / CEIL * roll(rng, speed, z, np.clip((x - cx) * z / 960, -1, 1) * .35)))
    if sid == "s1":
        pos = navy_bead(at)
        v = np.r_[0, np.linalg.norm(np.diff(pos, axis=0), axis=1)] * SPF
        add(fx, 0, scale * roll(rng, v, np.ones(cut), np.clip((pos[:, 0] - 960) / 960, -1, 1) * .35))

    # the action's sounds are over before the loop begins: whatever stayed would come back with every round
    left = np.abs(fx[cut - SR // 20:]).max()
    if left > db(-45):
        print(f"NOTE {sid}: a sound still at {20 * np.log10(left):.0f} dBFS where the action ends")
    fx[cut - SR // 20:cut] *= np.linspace(1, 0, SR // 20)[:, None]
    fx[cut:] = 0

    phase = (np.arange(n) - cut) % len(bed)                      # stationary layers are counted from the loop's first sample
    time = np.arange(n) / SPF                                    # in pictures
    out = bed[phase].copy()
    if sid == "s2":                                              # after the switch even the room holds its breath for a second
        out *= db(np.interp(time, [171, 174, 198, 210], [0, -4, -4, 0]))[:, None]
    if sid == "s6":
        out += warm[phase] * np.clip((time - 128) / 45, 0, 1)[:, None]
    return out + fx


def plot(path, sid, x, marks):
    """Waveform and spectrogram (40 Hz - 16 kHz, log) of the action and 2 s of the loop, with the events' pictures."""
    W, H1, H2 = 1800, 240, 420
    mono = x.mean(1)
    img = Image.new("RGB", (W, H1 + H2), "white")
    d = ImageDraw.Draw(img)
    f, t, s = signal.spectrogram(mono, SR, nperseg=2048, noverlap=1536)
    freqs = np.geomspace(16000, 40, H2)
    cols = np.linspace(0, len(t) - 1, W).astype(int)
    level = 10 * np.log10(s[np.searchsorted(f, freqs)][:, cols] + 1e-14)
    img.paste(Image.fromarray((np.clip((level + 125) / 80, 0, 1) * 255).astype(np.uint8)), (0, H1))
    edges = np.linspace(0, len(mono), W + 1).astype(int)
    for i in range(W):                                           # waveform in dB: the bed and the effects both show
        peak = 20 * np.log10(np.abs(mono[edges[i]:edges[i + 1]]).max() + 1e-9)
        h = max(0, (peak + 66) / 66) * (H1 / 2 - 4)
        d.line([(i, H1 / 2 - h), (i, H1 / 2 + h)], fill=(20, 40, 90))
    px = lambda frame: frame * SPF / len(mono) * W
    for k, (frame, name) in enumerate(sorted(marks)):
        d.line([(px(frame), 0), (px(frame), H1)], fill=(210, 60, 40))
        d.text((px(frame) + 2, 2 + 11 * (k % 6)), f"{name} {frame}", fill=(160, 30, 20))
    for sec in range(int(len(mono) / SR) + 1):
        d.text((sec * SR / len(mono) * W + 1, H1 - 12), f"{sec}s", fill=(0, 0, 0))
    for hz in (100, 1000, 10000):
        y = H1 + np.searchsorted(-freqs, -hz)
        d.text((2, y - 5), f"{hz} Hz", fill=(255, 255, 255))
    img.save(path)


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--plots", type=Path, help="also draw a waveform and spectrogram of every slide into this folder")
    args = ap.parse_args()
    move, (bed, warm), scale = motion(), beds(), roll_scale()
    out = PROJ / "out/audio"
    out.mkdir(parents=True, exist_ok=True)
    meter = pyloudnorm.Meter(SR)
    print("slide  action  loop sound  bed RMS  true peak  loudness   joint: step action>loop / loop>loop, 20 ms RMS end/start")
    start = 0
    for k, seg in enumerate(timeline()["segments"]):
        sid, cut = seg["id"], seg["A"] * SPF
        x = slide_sound(k, seg, start, move, bed, warm, scale)
        start += seg["A"]
        peak = true_peak_db(x)
        if peak > -6:
            sys.exit(f"{sid}: true peak {peak:.1f} dBTP")
        pcm = np.round(x * 32767).astype(np.int16)
        sf.write(out / f"{sid}.wav", pcm, SR, subtype="PCM_16")
        loop = x[cut:]
        typical = np.percentile(np.abs(np.diff(loop, axis=0)), 99)
        steps = [np.abs(x[cut] - x[cut - 1]).max() / typical, np.abs(loop[0] - loop[-1]).max() / typical]
        print(f"{sid:5}  {cut / SR:5.2f} s  {len(loop) / SR:7.2f} s  {rms_db(loop):6.1f}  {peak:8.1f}  {meter.integrated_loudness(x):6.1f} LUFS"
              f"   {steps[0]:.2f} / {steps[1]:.2f} of a usual step, {rms_db(loop[-960:]):.1f} / {rms_db(loop[:960]):.1f} dB")
        if args.plots:
            args.plots.mkdir(parents=True, exist_ok=True)
            marks = [(f[0] if isinstance(f, tuple) else f, name) for s, f, name, _, _ in EVENTS if s == sid]
            plot(args.plots / f"{sid}.png", sid, x[:cut + 2 * SR], marks + [(seg["A"], "LOOP")])


if __name__ == "__main__":
    main()

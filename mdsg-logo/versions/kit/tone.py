"""Sound helpers of the films (the general form of ../../sound.py): recordings, notes, a small room, the master."""
from functools import lru_cache
from pathlib import Path

import numpy as np
import soundfile as sf
from scipy import signal

from sound import SR, TARGET_LUFS, db, hp, limit_gain, lp, lufs, panned, resample, smooth01

ASSETS = Path(__file__).resolve().parents[1] / "assets"
ROOM_RT = 0.45  # decay of the small room, s
RELEASE = 0.08  # fade of a note that is cut short, s
ATTACK = 0.1  # a sound has started when it first reaches this share of its peak (-20 dB)
SILENT = 0.2  # the mix ends in this much silence, s
FADE = 0.25  # and fades out over this long before it


@lru_cache(maxsize=None)
def asset(name, semitones=0):
    """versions/assets/<name>.flac at 48 kHz, (n,) or (n, 2), read only; semitones shift it like a tape."""
    y, sr = sf.read(ASSETS / f"{name}.flac", dtype="float64")
    if sr != SR or semitones:
        y = resample(y, sr, semitones)
    y = y.astype(np.float32)
    y.setflags(write=False)
    return y


def note(instrument, midi, velocity=.7, seconds=None):
    """A mono note from the nearest recorded key; its peak is the velocity. seconds cuts it with a short release."""
    found = (p.stem.rpartition("_") for p in ASSETS.glob(f"{instrument}_*.flac"))
    keys = [int(key) for name, _, key in found if name == instrument and key.isdigit()]
    if not keys:
        raise ValueError(f"No recording of {instrument} in {ASSETS}.")
    key = min(keys, key=lambda k: (abs(k - midi), k))
    if abs(key - midi) > 3:
        raise ValueError(f"No {instrument} key within 3 semitones of {midi}.")
    y = asset(f"{instrument}_{key}", midi - key)
    if y.ndim == 2:
        y = y.mean(axis=1)
    y = y * (velocity / np.abs(y).max())
    if seconds is not None and len(y) > round((seconds + RELEASE) * SR):
        a, n = round(seconds * SR), round(RELEASE * SR)
        y = y[:a + n].copy()
        y[a:] *= 0.5 + 0.5 * np.cos(np.pi * np.arange(n) / n)
    return y


def attack(y):
    """Index of the first sample at which the sound is heard."""
    level = np.abs(y) if y.ndim == 1 else np.abs(y).max(axis=1)
    return int(np.argmax(level >= level.max() * ATTACK))


class Mix:
    """Stereo stems of one length; sounds are added by the time their attack is heard."""

    def __init__(self, seconds):
        self.n = round(seconds * SR)
        self.stems = {}

    def add(self, t, sound, gain_db=0., pan=0., stem="fx"):
        y = np.asarray(sound, np.float64)
        if y.ndim == 1:
            y = panned(y, pan)
        elif pan:
            y = y * np.clip([1 - pan, 1 + pan], 0, 1)  # balance
        start = round(t * SR) - attack(y)
        if start < 0:
            y, start = y[-start:], 0
        buffer = self.stems.setdefault(stem, np.zeros((self.n, 2)))
        n = max(min(len(y), self.n - start), 0)
        buffer[start:start + n] += db(gain_db) * y[:n]


@lru_cache(maxsize=1)
def _room_ir():
    """A small dry room: ROOM_RT decay, 7 ms pre-delay, 200 Hz to 6 kHz, unit energy per side."""
    pre = 0.007
    t = np.arange(int((ROOM_RT + pre) * SR)) / SR
    noise = np.random.default_rng(1410).standard_normal((len(t), 2))
    ir = noise * (np.exp(-6.9 * t / ROOM_RT) * smooth01((t - pre) / 0.004))[:, None]
    ir = lp(hp(ir, 200), 6000)
    return ir / np.sqrt((ir ** 2).sum(axis=0))


def master(mix, room_db=None):
    """Sum of the stems, the room at room_db against the dry sound, high-pass, loudness, limiter, silent ending."""
    y = sum(mix.stems.values())
    if room_db is not None:
        ir = _room_ir()
        source = 0.3 * y + 0.35 * y.sum(axis=1, keepdims=True)
        wet = np.stack([signal.fftconvolve(source[:, c], ir[:, c])[:len(y)] for c in (0, 1)], axis=1)
        y = y + db(room_db) * wet
    t = np.arange(mix.n) / SR
    left = mix.n / SR - SILENT - t
    shape = smooth01(left / FADE) * np.clip(t / .0005, 0, 1)  # the short ramp makes the first sample exactly zero
    y = hp(y, 28) * shape[:, None]
    gain = db(TARGET_LUFS - lufs(y))
    for _ in range(8):
        limit = limit_gain(y * gain)
        error = TARGET_LUFS - lufs(y * gain * limit[:, None])
        if abs(error) < 0.03:
            break
        gain *= db(error)
    return (y * (gain * limit_gain(y * gain))[:, None]).astype(np.float32)


def show(mix_array, events, path):
    """Waveform and spectrogram to 16 kHz with a thin line at every event (a time, or a (time, label, ...) tuple)."""
    from PIL import Image, ImageDraw

    width, h1, h2, left = 1600, 260, 420, 40
    mono = np.asarray(mix_array, np.float64)
    mono = mono.mean(axis=1) if mono.ndim == 2 else mono
    n, seconds = len(mono), len(mono) / SR
    image = Image.new("RGB", (left + width + 10, h1 + h2 + 40), (16, 18, 24))
    draw = ImageDraw.Draw(image)
    for i in range(width):
        part = mono[i * n // width:(i + 1) * n // width]
        draw.line([(left + i, h1 / 2 * (1 - part.max())), (left + i, h1 / 2 * (1 - part.min()))], fill=(120, 200, 255))
    f, ts, s = signal.spectrogram(mono, SR, "hann", 2048, 2048 - 256, mode="magnitude")
    s = np.clip((20 * np.log10(s[f <= 16000] + 1e-9) + 110) / 90, 0, 1)[::-1]
    rgb = np.stack([np.clip(s * 1.8, 0, 1), np.clip(s * 1.8 - .7, 0, 1), np.clip(.5 - np.abs(s - .35) * 1.4, 0, 1)], -1)
    spectrum = Image.fromarray((rgb * 255).astype(np.uint8))
    spectrum = spectrum.resize((round((ts[-1] - ts[0]) / seconds * width), h2), Image.Resampling.BILINEAR)
    image.paste(spectrum, (left + round(ts[0] / seconds * width), h1 + 10))
    for khz in (1, 5, 9, 16):
        draw.text((6, min(h1 + 10 + h2 * (1 - khz / 16), h1 + h2) - 5), f"{khz}k", fill=(200, 200, 200))
    for event in events:
        t, label = (event, "") if np.isscalar(event) else (event[0], event[1])
        x = left + t / seconds * width
        draw.line([(x, 0), (x, h1 + h2 + 10)], fill=(255, 210, 90), width=1)
        draw.text((x + 2, h1 + h2 + 14), f"{t:.2f}", fill=(255, 210, 90))
        draw.text((x + 2, h1 + h2 + 26), str(label)[:8], fill=(170, 170, 170))
    Path(path).parent.mkdir(parents=True, exist_ok=True)
    image.save(path)

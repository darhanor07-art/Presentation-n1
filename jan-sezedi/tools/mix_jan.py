#!/usr/bin/env python3
# Soundtrack for «Жан сезеді» (65 s, no voice): synthesized in numpy/scipy, deterministic (fixed seeds), no samples, no network.
#
#   python3 -I tools/mix_jan.py          (run from the project root; paths are resolved from this file)
#
# Reads src/timeline.json (every time that exists there comes from it) and writes
#   voice/stems/bed.wav, music.wav, fx.wav   24-bit stereo stems, pre-bus (what goes into the bus compressor)
#   public/mix.wav                           final 48 kHz 16-bit stereo, -14 LUFS integrated, true peak < -1 dBTP
#   out/mix_spectrogram.png                  spectrogram + momentary-loudness strip + shot/event markers (for eyeballing)
# Chain: stems -> bed/music/fx balance (bed about 11 LU and music about 20 LU under the fx peaks) -> slow loudness rider
#        -> bus compressor (RMS follower, 3:1, 10 ms / 200 ms) -> look-ahead true-peak limiter
#        -> ffmpeg loudnorm, two passes (measure, then linear=true) -> 0.25 s end fade -> 16-bit TPDF dither.
import json
import os
import re
import subprocess
import time
import wave
import zlib

import numpy as np
from scipy import signal
from scipy.ndimage import maximum_filter1d, uniform_filter1d

T_START = time.time()
SR = 48000
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
TL = json.load(open(os.path.join(ROOT, "src", "timeline.json"), encoding="utf-8"))
DUR = float(TL["duration"])
N = int(round(DUR * SR))
EV = TL["events"]
SH = {s["id"]: s for s in TL["shots"]}
TT = np.arange(N) / SR

# bed scene levels (linear, relative to the city bed = 1.0; matched by the K-weighted loudness of each scene)
W_CITY, W_SOUL, W_CORR, W_BIRDS = 1.0, 1.15, 0.80, 0.12
LV_DAWN_CITY, LV_DAWN_WIND, LV_PREDAWN_CITY = 0.75, 0.30, 0.30

# per-effect trims (dB), tuned so that every effect sits where it should against the bed (K-weighted 400 ms loudness)
LV = {"hb": 12.0, "dtmf": 11.5, "call": 8.0, "door": 3.0, "radio": 3.0, "fist": 7.5, "lamp": 6.0, "zapp": 3.0, "breath": 2.0,
      "soul": 4.0, "step": 5.0, "sheet_rus": 9.0, "sheet_set": 10.0, "cam": 0.0}

SCENE_LU = {"soul": 0.0, "corridor": -1.0, "dawn": -2.0, "predawn": -8.0}   # bed scene loudness against the street bed (LU)

TARGET_LUFS = -14.0
TARGET_TP = -1.2           # loudnorm true-peak target (spec: stay under -1.0 dBTP)
LIMIT_CEILING = -1.5       # look-ahead true-peak limiter ceiling before loudnorm (dBTP)
RIDER_STRENGTH = 0.40      # slow programme-fader ride: fraction of the short-term loudness deviation that is pulled out
BED_UNDER_FX = 11.0        # LU: bed integrated loudness below the fx maximum momentary loudness
MUSIC_UNDER_FX = 20.0      # LU: music integrated loudness below the fx maximum momentary loudness

os.makedirs(os.path.join(ROOT, "voice", "stems"), exist_ok=True)
os.makedirs(os.path.join(ROOT, "public"), exist_ok=True)
os.makedirs(os.path.join(ROOT, "out"), exist_ok=True)


# ---------------------------------------------------------------------------------------------------------------- basics
def rg(name):
    """Deterministic generator per component (adding a layer never reshuffles the others)."""
    return np.random.default_rng(zlib.crc32(name.encode()))


def db(x):
    return 10.0 ** (x / 20.0)


def sm(x, a, b):
    """Smoothstep ramp 0 -> 1 between a and b."""
    u = np.clip((x - a) / (b - a), 0.0, 1.0)
    return u * u * (3.0 - 2.0 * u)


def tn(dur):
    return np.arange(int(round(dur * SR))) / SR


def ex(t, tau):
    return np.exp(-t / tau)


def lp(x, fc, order=2):
    return signal.sosfilt(signal.butter(order, fc, "lowpass", fs=SR, output="sos"), x)


def hp(x, fc, order=2):
    return signal.sosfilt(signal.butter(order, fc, "highpass", fs=SR, output="sos"), x)


def bp(x, lo, hi, order=2):
    return signal.sosfilt(signal.butter(order, [lo, hi], "bandpass", fs=SR, output="sos"), x)


def norm_rms(x):
    return x / (np.sqrt(np.mean(x ** 2)) + 1e-20)


def norm_pk(x):
    return x / (np.max(np.abs(x)) + 1e-20)


def resp(f, lo=None, hi=None, lo_order=2, hi_order=2, tilt=0.0, f_ref=100.0):
    """Amplitude response: high-pass at lo, low-pass at hi (Butterworth-like), power-law tilt."""
    ff = np.maximum(f, 1e-3)
    h = np.ones_like(ff)
    if lo:
        h = h / np.sqrt(1.0 + (lo / ff) ** (2 * lo_order))
    if hi:
        h = h / np.sqrt(1.0 + (ff / hi) ** (2 * hi_order))
    if tilt:
        h = h * (ff / f_ref) ** tilt
    h[0] = 0.0
    return h


def shape(x, **kw):
    """Zero-phase spectral shaping of a long signal."""
    X = np.fft.rfft(x)
    f = np.fft.rfftfreq(len(x), 1.0 / SR)
    return np.fft.irfft(X * resp(f, **kw), len(x))


def slow(rng, fc, fs_lo=40.0):
    """Unit-variance slow random curve sampled on the full-length time grid (warm-started filter)."""
    pre = min(40.0, 3.0 / fc)
    m = int(np.ceil((DUR + pre) * fs_lo)) + 8
    z = signal.sosfilt(signal.butter(2, fc, fs=fs_lo, output="sos"), rng.standard_normal(m))[int(pre * fs_lo):]
    z = (z - z.mean()) / (z.std() + 1e-12)
    return np.interp(TT, np.arange(len(z)) / fs_lo, z)


def phase_osc(freq_arr):
    return np.sin(2 * np.pi * np.cumsum(freq_arr) / SR)


def tvfilt(x, maskfn, nper=1024):
    """Time-varying filter: STFT mask(f_hz[:, None], t_s[None, :]) -> ISTFT (vectorised, for short events)."""
    nov = nper * 3 // 4
    f, t, Z = signal.stft(x, SR, nperseg=nper, noverlap=nov, boundary="zeros", padded=True)
    M = maskfn(f[:, None], t[None, :])
    _, y = signal.istft(Z * M, SR, nperseg=nper, noverlap=nov)
    y = y[: len(x)]
    if len(y) < len(x):
        y = np.pad(y, (0, len(x) - len(y)))
    return y


def band_mask(fc_fn, bw_oct=1.0):
    def m(f, t):
        return np.exp(-0.5 * (np.log2(np.maximum(f, 1.0) / fc_fn(t)) / bw_oct) ** 2)
    return m


def lowpass_mask(fc_fn, slope_oct=1.5):
    def m(f, t):
        return 1.0 / np.sqrt(1.0 + (f / fc_fn(t)) ** (2 * slope_oct * 2))
    return m


def highpass_mask(fc_fn, slope_oct=1.5):
    def m(f, t):
        return 1.0 / np.sqrt(1.0 + (fc_fn(t) / np.maximum(f, 1.0)) ** (2 * slope_oct * 2))
    return m


def place(buf, y, t, g=1.0, pan=0.0):
    """Add mono y into stereo buf at time t (s). pan > 0 leans right (kept tiny: effectively mono)."""
    i = int(round(t * SR))
    a = max(0, -i)
    b = min(len(y), N - i)
    if b <= a:
        return
    seg = y[a:b] * g
    buf[i + a:i + b, 0] += seg * (1.0 - pan)
    buf[i + a:i + b, 1] += seg * (1.0 + pan)


def place_pan(buf, y, t, pan_arr, g=1.0):
    i = int(round(t * SR))
    a = max(0, -i)
    b = min(len(y), N - i)
    if b <= a:
        return
    seg = y[a:b] * g
    buf[i + a:i + b, 0] += seg * (1.0 - pan_arr[a:b])
    buf[i + a:i + b, 1] += seg * (1.0 + pan_arr[a:b])


def fade(y, a=0.01, b=0.01):
    """Short linear fade-in / fade-out so that no segment starts or ends with a step."""
    y = np.array(y, np.float64)
    na, nb = int(a * SR), int(b * SR)
    if na > 0:
        y[:na] *= np.linspace(0.0, 1.0, na)
    if nb > 0:
        y[-nb:] *= np.linspace(1.0, 0.0, nb)
    return y


def mixp(*parts):
    """Sum arrays of different lengths (zero-padded at the end)."""
    n = max(len(p) for p in parts)
    out = np.zeros(n)
    for p in parts:
        out[: len(p)] += p
    return out


def tick(rng, dur, f_lo, f_hi, tau):
    """Short noise tick."""
    t = tn(dur)
    return bp(rng.standard_normal(len(t)), f_lo, f_hi) * ex(t, tau)


# ---------------------------------------------------------------------------------------------------------------- meter
_KB1 = [1.53512485958697, -2.69169618940638, 1.19839281085285]
_KA1 = [1.0, -1.69065929318241, 0.73248077421585]
_KB2 = [1.0, -2.0, 1.0]
_KA2 = [1.0, -1.99004745483398, 0.99007225036621]


def kms(y, win, hop):
    """K-weighted block mean-squares (summed over channels), BS.1770."""
    y = np.asarray(y, np.float64)
    if y.ndim == 1:
        y = y[:, None]
    k = signal.lfilter(_KB2, _KA2, signal.lfilter(_KB1, _KA1, y, axis=0), axis=0)
    p = (k ** 2).sum(axis=1)
    c = np.concatenate([[0.0], np.cumsum(p)])
    idx = np.arange(0, len(p) - win + 1, hop)
    return (c[idx + win] - c[idx]) / win, idx


def lufs_of(ms):
    return -0.691 + 10 * np.log10(np.maximum(ms, 1e-12))


def meter(y, want_lra=False):
    """Returns dict: I (gated integrated), maxM (max momentary 400 ms), st (3 s short-term series), lra."""
    ms, _ = kms(y, int(0.4 * SR), int(0.1 * SR))
    L = lufs_of(ms)
    g1 = L > -70
    out = {"maxM": float(L.max()) if len(L) else -99.0}
    if g1.sum() == 0:
        out["I"] = -99.0
    else:
        rel = lufs_of(ms[g1].mean()) - 10
        g2 = g1 & (L > rel)
        out["I"] = float(lufs_of(ms[g2].mean())) if g2.any() else -99.0
    if want_lra:
        ms3, _ = kms(y, int(3.0 * SR), int(0.1 * SR))
        S = lufs_of(ms3)
        a = S > -70
        rel = lufs_of(ms3[a].mean()) - 20
        s = S[a & (S > rel)]
        out["lra"] = float(np.percentile(s, 95) - np.percentile(s, 10)) if len(s) > 1 else 0.0
        out["st"] = S
    return out


# ---------------------------------------------------------------------------------------------------------------- music
def hz(name):
    base = {"C": 0, "D": 2, "E": 4, "F": 5, "G": 7, "A": 9, "B": 11}[name[0]]
    acc = name[1:-1]
    sh = 1 if acc == "#" else (-1 if acc == "b" else 0)
    midi = 12 * (int(name[-1]) + 1) + base + sh
    return 440.0 * 2 ** ((midi - 69) / 12.0)


# partials of a small metal bar: ratio, amplitude, decay scale (glockenspiel-like, inharmonic overtones)
PARTS = [(1.0, 1.00, 1.00), (2.0, 0.22, 0.60), (2.76, 0.20, 0.42), (5.40, 0.08, 0.22), (8.93, 0.03, 0.12)]


def bell(f, dur=3.4, tau0=0.52):
    """Music-box / glockenspiel note: fast attack, inharmonic sine partials, exponential decay, slight detune."""
    t = tn(dur)
    tau_f = tau0 * (440.0 / f) ** 0.3
    y = np.zeros_like(t)
    for ratio, amp, ds in PARTS:
        fr = f * ratio
        if fr > 15000:
            continue
        y += amp * np.sin(2 * np.pi * fr * t + 0.7 * ratio) * ex(t, tau_f * ds)
    y += 0.55 * np.sin(2 * np.pi * f * 1.0042 * t + 1.3) * ex(t, tau_f * 1.1)      # chorus detune (slow beating)
    y *= 1.0 - np.exp(-t / 0.0012)
    return y


def low_bell(f, dur=2.6):
    """The closing low A: soft attack, long ring, octave partials so that phone speakers still carry it."""
    t = tn(dur)
    y = np.zeros_like(t)
    for ratio, amp, tau in [(1.0, 1.0, 1.9), (2.0, 0.62, 1.4), (3.0, 0.22, 0.9), (4.0, 0.13, 0.6), (2.76 * 2, 0.07, 0.35)]:
        y += amp * np.sin(2 * np.pi * f * ratio * t + 0.4 * ratio) * ex(t, tau)
    y += 0.4 * np.sin(2 * np.pi * f * 1.0030 * t) * ex(t, 1.7)
    y *= 1.0 - np.exp(-t / 0.008)
    return y


def pad_note(f, dur, att, rel):
    """Single very low bowed pad: two slightly detuned saws, low-passed, slow attack, vibrato fading in."""
    t = tn(dur)
    vib = 1.0 + 0.0028 * np.sin(2 * np.pi * 4.6 * t) * sm(t, 1.5, 4.0)
    y = np.zeros_like(t)
    for det, ph in ((1.0, 0.0), (1.0035, 1.7)):
        phi = 2 * np.pi * np.cumsum(f * det * vib) / SR + ph
        for k in range(1, 9):
            y += np.sin(k * phi) / k ** 1.15
    y = lp(y, 420, 2)
    env = sm(t, 0, att) * (1.0 - sm(t, dur - rel, dur))
    return y * env


def build_music():
    music = np.zeros((N, 2))
    r = rg("music")
    s = SH
    t_hold_end = s["S17"]["t1"]         # the turn (34.2-48.4) has no notes; a single low pad sits under S15-S17 and ends here
    t_return = EV["medicsEnter"]        # S22 start
    t_final = TL["narration"][-1]["t1"]  # the closing low A lands on the last narration's end

    # no notes during these windows (derived from the effect events): the fall, the phone, the arrival, the fist hits
    excl = [
        (EV["streak"][0] - 0.5, EV["impact"] + 1.7),
        (EV["taps"][0] - 0.25, EV["ringback"][1] + 0.3),
        (EV["carsStop"] - 1.4, EV["siren"][1] + 0.1),
        (EV["fist"][0]["wind"] - 0.2, EV["fist"][-1]["hit"] + 0.5),
    ]
    # A minor, one loose phrase after another (no metre): the last note of a phrase is followed by a longer breath
    PHR = [
        ["E5", "A5", "G5", "E5", "D5", "C5"],
        ["D5", "E5", "C5", "B4", "A4"],
        ["A4", "C5", "E5", "G5", "F5", "E5"],
        ["D5", "B4", "C5", "A4", "G#4", "A4"],
        ["E5", "G5", "A5", "C6", "B5", "A5"],
        ["C5", "E5", "D5", "B4", "C5", "A4"],
    ]
    state = {"p": 0, "k": 0}

    def next_pitch():
        ph = PHR[state["p"] % len(PHR)]
        n = ph[state["k"]]
        state["k"] += 1
        last = state["k"] >= len(ph)
        if last:
            state["p"] += 1
            state["k"] = 0
        return n, last

    notes = []

    def run(t0, t1, gain_fn, space_fn, sp=(0.9, 1.4)):
        t = t0
        while t < t1:
            hit = [e for e in excl if e[0] <= t <= e[1]]
            if hit:
                t = hit[0][1] + r.uniform(0.2, 0.5)
                state["k"] = 0
                continue
            name, last = next_pitch()
            notes.append((t + r.uniform(-0.03, 0.03), hz(name), gain_fn(t) * r.uniform(0.85, 1.0)))
            t += r.uniform(*sp) * space_fn(t) * (1.5 if last else 1.0)

    s10, s13 = s["S10"]["t0"], s["S13"]["t0"]
    # start .. S13: soft with a small swell in the first seconds, thinning from S10 toward near-silence at the S13 cut
    run(0.55, s13 - 0.5, lambda t: (0.75 + 0.25 * sm(t, 0.5, 4.0)) * (1.0 - 0.85 * sm(t, s10, s13 - 0.3)),
        lambda t: 1.0 + 1.3 * sm(t, s10, s13))
    # return, gently, then a gap for the closing note
    run(t_return + 0.45, t_final - 1.0, lambda t: 0.45 + 0.4 * sm(t, t_return, t_return + 4.0), lambda t: 1.0, sp=(1.0, 1.45))

    for t, f, g in notes:
        place(music, bell(f), t, g)
    # one very low bowed pad under S15-S17
    t_pad0, t_pad1 = SH["S15"]["t0"] + 0.2, t_hold_end
    place(music, pad_note(110.0, t_pad1 - t_pad0, 2.8, 2.2), t_pad0, 0.30)
    # the last note: low A, lands at the end of the last narration, rings out
    place(music, low_bell(110.0, DUR - t_final + 1.0), t_final, 1.15)
    return music, notes


# ---------------------------------------------------------------------------------------------------------------- bed
def car_pass(rng, tc, dur=4.6, s_in=1.05, s_out=0.8):
    """Far car: slow band-passed noise swell (approach slower than the recede), pitch of the hiss drops as it passes."""
    t = tn(dur)
    c = dur * 0.45
    env = np.where(t < c, np.exp(-0.5 * ((t - c) / s_in) ** 2), np.exp(-0.5 * ((t - c) / s_out) ** 2))
    env = env * sm(t, 0.0, 1.0) * (1.0 - sm(t, dur - 1.0, dur))
    w = rng.standard_normal(len(t))
    rumble = bp(w, 90, 420)
    hiss_hi = bp(rng.standard_normal(len(t)), 900, 3200)
    hiss_lo = bp(rng.standard_normal(len(t)), 450, 1500)
    a = sm(t, c - 0.35, c + 0.55)
    hiss = hiss_hi * (1 - a) + hiss_lo * a
    f_eng = 80.0 - 14.0 * sm(t, c - 0.6, c + 1.2)
    eng = np.sin(2 * np.pi * np.cumsum(f_eng) / SR) + 0.4 * np.sin(4 * np.pi * np.cumsum(f_eng) / SR)
    y = (norm_rms(rumble) * 1.0 + norm_rms(hiss) * 0.55 + norm_rms(eng) * 0.28) * env
    pan = 0.05 * np.tanh((t - c) / 0.9)       # a tiny left-to-right drift
    return y, pan, tc - c


def chirp(rng, f0, f1, dur, wob=180.0, wob_hz=38.0):
    """Soft bird chirp: FM sine sweep in the 2.5-5 kHz range."""
    t = tn(dur)
    u = t / dur
    f = f0 + (f1 - f0) * u + wob * np.sin(2 * np.pi * wob_hz * t) * np.sin(np.pi * u)
    y = np.sin(2 * np.pi * np.cumsum(f) / SR) + 0.18 * np.sin(4 * np.pi * np.cumsum(f) / SR)
    return y * np.sin(np.pi * u) ** 2


def bird_phrase(rng, base, n_chirps, step, down=False):
    """A short group of chirps; returns list of (offset_s, chirp)."""
    out = []
    t = 0.0
    for _ in range(n_chirps):
        f0 = base * rng.uniform(0.93, 1.07)
        f1 = f0 * (rng.uniform(0.72, 0.85) if down else rng.uniform(1.15, 1.40))
        d = rng.uniform(0.055, 0.12)
        out.append((t, chirp(rng, f0, f1, d)))
        t += d + step * rng.uniform(0.8, 1.3)
    return out


def build_bed():
    r = rg("bed")
    # --- the street bed: rumble, hush, wind (long shaped noises, then slow swells)
    rumble = norm_rms(shape(r.standard_normal(N), lo=32, hi=240, tilt=-0.75))
    hush = norm_rms(shape(r.standard_normal(N), lo=120, hi=1300, tilt=-0.5))
    windn = norm_rms(shape(r.standard_normal(N), lo=250, hi=2400, tilt=-0.3))
    swell = np.clip(1.0 + 0.30 * slow(r, 0.08), 0.35, 2.0)
    swell2 = np.clip(1.0 + 0.25 * slow(r, 0.13), 0.35, 2.0)
    gust = np.clip(0.55 + 0.45 * slow(r, 0.22), 0.05, 1.6) ** 1.4
    street = rumble * swell * 1.0 + hush * swell2 * 0.55
    wind = windn * gust * 0.20
    # far cars: 3 in the film, none during the turn (centres chosen away from every event and from S14-S18)
    cars = np.zeros((N, 2))
    for k, tc in enumerate([SH["S5"]["t0"] + 2.2, SH["S9"]["t0"] + 3.0, SH["S22"]["t0"] + 4.2]):
        y, pan, t0 = car_pass(r, tc)
        place_pan(cars, y, t0, pan, g=0.55)

    # --- the soul-world drone: two detuned sines (D1/A1 area, ~37/55 Hz), slow breath, deep wind
    d = (0.80 * np.sin(2 * np.pi * 36.7 * TT) + 0.55 * np.sin(2 * np.pi * 37.35 * TT + 1.1)
         + 0.62 * np.sin(2 * np.pi * 55.0 * TT + 0.4) + 0.40 * np.sin(2 * np.pi * 55.5 * TT + 2.0)
         + 0.34 * np.sin(2 * np.pi * 73.4 * TT + 0.9) + 0.26 * np.sin(2 * np.pi * 110.3 * TT + 2.6)
         + 0.12 * np.sin(2 * np.pi * 146.9 * TT + 0.2) + 0.08 * np.sin(2 * np.pi * 220.4 * TT + 1.9))
    d *= np.clip(1.0 + 0.18 * slow(r, 0.11), 0.5, 1.5)
    breath_n = lp(r.standard_normal(N), 150, 2)
    breath = norm_rms(breath_n) * (0.55 + 0.45 * np.sin(2 * np.pi * TT / 7.3 - 1.2)) ** 2 * 0.9
    gust_s = np.clip(0.8 + 0.25 * slow(r, 0.2), 0.3, 1.3)
    lowwind = norm_rms(shape(r.standard_normal(N), lo=70, hi=520, tilt=-0.8)) * gust_s * 0.55
    soul = norm_rms(d) * 1.0 + breath * 0.55 + lowwind * 1.2

    # --- the corridor: fluorescent tubes (100 Hz + harmonics), ballast whine, room tone
    hum = np.zeros(N)
    for k, a in enumerate([1.0, 0.55, 0.38, 0.22, 0.14, 0.09], start=1):
        hum += a * np.sin(2 * np.pi * 100.0 * k * TT + 0.5 * k)
    hum *= 1.0 + 0.012 * slow(r, 6.0)
    whine = norm_rms(bp(r.standard_normal(N), 3800, 7000)) * 0.03
    room = norm_rms(shape(r.standard_normal(N), lo=90, hi=1800, tilt=-0.6)) * 0.55
    corridor = norm_rms(hum) * 0.9 + whine + room

    # --- dawn: birds (sparse, soft), predawn: the faintest
    birds = np.zeros((N, 2))
    s20, s23 = SH["S20"], SH["S23"]
    plan = [  # (time, base Hz, n chirps, step, falling, gain)
        (s20["t0"] + 0.12, 3600, 3, 0.07, False, 1.0),
        (s20["t0"] + 0.70, 3000, 2, 0.09, True, 0.8),
        (s20["t0"] + 1.10, 4200, 4, 0.06, False, 0.9),
        (s20["t0"] + 1.55, 3300, 2, 0.08, True, 0.6),
        (s23["t0"] + 1.35, 3500, 2, 0.09, False, 0.10),
        (s23["t0"] + 2.65, 3100, 3, 0.08, True, 0.08),
    ]
    for (t0, base, nch, step, down, g) in plan:
        for off, ch in bird_phrase(r, base, nch, step, down):
            place(birds, ch, t0 + off, g, pan=r.uniform(-0.05, 0.05))

    # --- scene gain curves from the shots' palettes
    xf_default = 0.10
    xf_at = {SH["S22"]["t0"]: 0.30, SH["S23"]["t0"]: 1.4}

    def pal_curve(levels, special=None, rise_ov=None, fall_ov=None):
        """Sum of per-shot rectangles (level by palette), cross-faded at the cuts; edges can be overridden per shot."""
        g = np.zeros(N)
        for sh in TL["shots"]:
            lv = levels.get(sh["pal"], 0.0)
            if special and sh["id"] in special:
                lv = special[sh["id"]]
            if lv == 0.0:
                continue
            a, b = sh["t0"], sh["t1"]
            ra = (a - xf_at.get(a, xf_default) / 2, a + xf_at.get(a, xf_default) / 2)
            fb = (b - xf_at.get(b, xf_default) / 2, b + xf_at.get(b, xf_default) / 2)
            if rise_ov and sh["id"] in rise_ov:
                ra = rise_ov[sh["id"]]
            if fall_ov and sh["id"] in fall_ov:
                fb = fall_ov[sh["id"]]
            rise = np.ones(N) if a <= 0 else sm(TT, *ra)
            fall = np.ones(N) if b >= DUR else 1.0 - sm(TT, *fb)
            g += lv * rise * fall
        return np.clip(g, 0, 1.5)

    # the city bed fades out over ~1 s from the first lamp going out, and the drone rises over the same second
    lamp0 = EV["lampsOut"][0]
    lamp_fade = (lamp0, lamp0 + 1.0)
    city_g = pal_curve({"night": 1.0, "strobe": 1.0, "dawn": LV_DAWN_CITY, "predawn": LV_PREDAWN_CITY}, special={"S14": 1.0},
                       fall_ov={"S14": lamp_fade})
    wind_g = pal_curve({"night": 1.0, "strobe": 1.0, "dawn": LV_DAWN_WIND, "predawn": 0.15}, special={"S14": 1.0},
                       fall_ov={"S14": lamp_fade})
    soul_g = pal_curve({"soul": 1.0}, rise_ov={"S14": lamp_fade})
    corr_g = pal_curve({"corridor": 1.0})
    dawn_g = pal_curve({"dawn": 1.0})
    pre_g = pal_curve({"predawn": 1.0})
    # the bed ducks for a moment after the impact (ears ringing) and comes back over ~2 s
    imp = EV["impact"]
    duck = 1.0 - 0.62 * sm(TT, imp - 0.06, imp + 0.02) * (1.0 - sm(TT, imp + 0.25, imp + 2.4))

    bed = np.zeros((N, 2))
    city_mono = (street * city_g + wind * wind_g) * duck * W_CITY
    soul_mono = soul * soul_g * W_SOUL
    corr_mono = corridor * corr_g * W_CORR
    m = city_mono + soul_mono + corr_mono
    bed[:, 0] = m
    bed[:, 1] = m
    bed += cars * (city_g * duck)[:, None]
    bed += birds * W_BIRDS
    return bed, {"city_g": city_g, "soul_g": soul_g, "corr_g": corr_g, "dawn_g": dawn_g, "pre_g": pre_g}


def kpow(y):
    """K-weighted instantaneous power summed over channels (for scene loudness measurements)."""
    y = np.asarray(y, np.float64)
    k = signal.lfilter(_KB2, _KA2, signal.lfilter(_KB1, _KA1, y, axis=0), axis=0)
    return (k ** 2).sum(axis=1)


def scene_match(bed, cur):
    """Level each bed scene against the street bed by K-weighted loudness (the sub-heavy drone and the hum would
    otherwise read much louder or quieter than the street at the same nominal level). Smooth gain automation per scene."""
    p = kpow(bed)

    def inside(shot_ids, inset=0.3):
        m = np.zeros(N, bool)
        for i in shot_ids:
            a, b = SH[i]["t0"] + inset, SH[i]["t1"] - inset
            m |= (TT >= a) & (TT < b)
        return m

    street_ids = [s["id"] for s in TL["shots"] if s["pal"] in ("night", "strobe") and s["id"] not in ("S4", "S5", "S14")]
    soul_ids = [s["id"] for s in TL["shots"] if s["pal"] == "soul" and s["id"] != "S14"]
    scenes = [  # name, curve, shots, target LU against the street bed
        ("soul", cur["soul_g"], soul_ids, SCENE_LU["soul"]),
        ("corridor", cur["corr_g"], [s["id"] for s in TL["shots"] if s["pal"] == "corridor"], SCENE_LU["corridor"]),
        ("dawn", cur["dawn_g"], [s["id"] for s in TL["shots"] if s["pal"] == "dawn"], SCENE_LU["dawn"]),
        ("predawn", cur["pre_g"], [s["id"] for s in TL["shots"] if s["pal"] == "predawn"], SCENE_LU["predawn"]),
    ]
    ref = lufs_of(p[inside(street_ids)].mean())
    gdb = np.zeros(N)
    table = {"street": ref}
    for name, curve, ids, off in scenes:
        inset = 1.6 if name == "predawn" else 0.3
        Lm = lufs_of(p[inside(ids, inset)].mean())
        table[name] = Lm
        gdb += (ref + off - Lm) * np.clip(curve, 0, 1)
    return bed * db(gdb)[:, None], table


# ---------------------------------------------------------------------------------------------------------------- fx
def heart_thump(f, dur=0.30, tau=0.055, click=0.45, rng=None):
    t = tn(dur)
    fr = f * (1.0 + 0.40 * np.exp(-t / 0.018))
    ph = 2 * np.pi * np.cumsum(fr) / SR
    y = np.sin(ph) * ex(t, tau) + 0.70 * np.sin(2 * ph) * ex(t, tau * 0.60) + 0.30 * np.sin(3 * ph) * ex(t, tau * 0.40)
    y *= 1.0 - np.exp(-t / 0.004)
    if rng is not None and click > 0:
        c = bp(rng.standard_normal(len(t)), 250, 1600) * ex(t, 0.0045)
        y += click * norm_pk(c)
    return y


def beat_times(t0, t1, bpm0, bpm1, first=0.0):
    ts = []
    t = t0 + first
    while t < t1:
        u = (t - t0) / (t1 - t0)
        bpm = bpm0 + (bpm1 - bpm0) * u
        per = 60.0 / bpm
        gap = np.clip(0.18 + 0.13 * (per - 0.545) / (0.909 - 0.545), 0.17, 0.32)
        if t + gap + 0.15 > t1 + 0.35:
            break
        ts.append((t, gap, bpm))
        t += per
    return ts


def build_fx():
    fx = np.zeros((N, 2))

    # ----- heartbeat: lub-dub, three windows (0-5.4 s, 66 -> 84 bpm; 24-31.4 s, 90 -> 110; S23, 70 bpm fading)
    lub_u = heart_thump(52.0, rng=rg("lub"))
    dub_u = heart_thump(46.0, dur=0.24, tau=0.045, click=0.35, rng=rg("dub"))
    hb1 = beat_times(0.0, SH["S2"]["t1"], 66, 84, first=0.08)
    hb2 = beat_times(SH["S10"]["t0"], SH["S13"]["t0"], 90, 110, first=0.05)
    hb3 = beat_times(SH["S23"]["t0"], DUR, 70, 70, first=0.15)
    G_HB = 0.30 * db(LV["hb"])
    for ts, gfun in ((hb1, lambda t: 1.0), (hb2, lambda t: 1.0 + 0.30 * (t - SH["S10"]["t0"]) / (SH["S13"]["t0"] - SH["S10"]["t0"])),
                     (hb3, lambda t: 0.9 * (1.0 - sm(t, SH["S23"]["t0"], EV["zLeave"][1] - 0.7)) ** 1.4)):
        for t, gap, bpm in ts:
            g = gfun(t) * G_HB
            if g < 0.004:
                continue
            place(fx, lub_u, t, g)
            place(fx, dub_u, t + gap, g * 0.68)

    # ----- streak + impact + flash: cause (wind and whoosh rise), impact (thud, gritty burst), aftermath (debris)
    s0, s1 = EV["streak"]
    imp = EV["impact"]
    end = imp - 0.07                               # leave a 70 ms gap so that the thud lands on a hole
    dur = end - s0
    t = tn(dur)
    u = t / dur
    wnd = rg("wind").standard_normal(len(t))
    wnd = tvfilt(wnd, band_mask(lambda tm: 350.0 * (2600.0 / 350.0) ** np.clip(tm / dur, 0, 1), 1.0))
    wnd = norm_rms(wnd) * (u ** 2.2) * 0.30
    wsh = rg("whoosh_streak").standard_normal(len(t))
    wsh = tvfilt(wsh, lowpass_mask(lambda tm: 220.0 * (4200.0 / 220.0) ** np.clip((tm / dur) ** 1.4, 0, 1), 1.3))
    wsh = norm_rms(wsh) * (u ** 3.0) * 0.40
    trail = 1.0 - sm(t, dur - 0.035, dur)
    place(fx, (wnd + wsh) * trail, s0, 1.0, pan=-0.03)
    # S3 starts before the streak: a soft wind builds along the facade (STORY cue list: wind + whoosh 5.4-7.6)
    d_fw = s0 - SH["S3"]["t0"]
    t_fw = tn(d_fw)
    fw = tvfilt(rg("facadewind").standard_normal(len(t_fw)), band_mask(lambda tm: 280.0 * (900.0 / 280.0) ** np.clip(tm / d_fw, 0, 1), 1.0))
    fw = norm_rms(fw) * sm(t_fw, 0.0, d_fw) ** 1.5 * 0.10
    place(fx, fade(fw, 0.02, 0.0), SH["S3"]["t0"], 1.0, pan=0.03)

    tb = tn(1.3)
    ph = 2 * np.pi * np.cumsum(70.0 * (34.0 / 70.0) ** np.clip(tb / 0.55, 0, 1)) / SR
    thud = np.sin(ph) * ex(tb, 0.20) * (1.0 - np.exp(-tb / 0.002))
    thud += 0.30 * np.sin(2 * ph) * ex(tb, 0.09)
    body = lp(rg("imp_body").standard_normal(len(tb)), 260) * ex(tb, 0.055)
    thud = thud + 0.9 * norm_pk(body) * 0.5
    gr = bp(rg("imp_grit").standard_normal(len(tb)), 250, 5200) * ex(tb, 0.032)
    gr = np.tanh(3.5 * norm_pk(gr)) * 0.45
    crack = hp(rg("imp_crack").standard_normal(len(tb)), 1800) * ex(tb, 0.006) * 0.28
    place(fx, thud * 0.92 + gr + crack, imp, 1.0)
    # debris patter, 0.3 s after the impact (thinning out)
    rd = rg("debris")
    for k in range(16):
        td = 0.07 + 0.31 * rd.random() ** 1.3
        f_c = rd.uniform(1500, 6000)
        tk = tick(rd, 0.03, f_c * 0.7, min(f_c * 1.4, 12000), rd.uniform(0.002, 0.005))
        place(fx, norm_pk(tk), imp + td, 0.16 * np.exp(-td / 0.17) * rd.uniform(0.4, 1.0), pan=rd.uniform(-0.05, 0.05))
    # flash: a short bright sweep at the flash start
    f0, f1 = EV["flash"]
    tf = tn(0.34)
    fl = rg("flash").standard_normal(len(tf))
    fl = tvfilt(fl, highpass_mask(lambda tm: 7500.0 * (2400.0 / 7500.0) ** np.clip(tm / 0.30, 0, 1), 1.5))
    fl = norm_pk(fl) * ex(tf, 0.085) * (1.0 - np.exp(-tf / 0.003))
    place(fx, fl, f0, 0.20)

    # ----- the call: DTMF 1-0-3 on the taps, soft call press, ringback
    DT = {1: (697, 1209), 0: (941, 1336), 3: (697, 1477)}
    for tp, dg in zip(EV["taps"], (1, 0, 3)):
        a, b = DT[dg]
        td = tn(0.14)
        tone = 0.5 * (np.sin(2 * np.pi * a * td) + np.sin(2 * np.pi * b * td))
        tone *= sm(td, 0, 0.004) * (1.0 - sm(td, 0.14 - 0.008, 0.14))
        place(fx, tone, tp, 0.20 * db(LV["dtmf"]))
        tap = bp(rg(f"tap{dg}").standard_normal(int(0.03 * SR)), 700, 3200) * ex(tn(0.03), 0.004)
        th = np.sin(2 * np.pi * 170 * tn(0.05)) * ex(tn(0.05), 0.012)
        place(fx, mixp(norm_pk(tap) * 0.5, th * 0.35), tp, 0.14 * db(LV["dtmf"]))
    cp = EV["callPress"]
    place(fx, mixp(norm_pk(bp(rg("callpress").standard_normal(int(0.03 * SR)), 900, 3600) * ex(tn(0.03), 0.006)) * 0.5,
                   0.35 * np.sin(2 * np.pi * 230 * tn(0.06)) * ex(tn(0.06), 0.02)), cp, 0.12 * db(LV["call"]))
    rb0, rb1 = EV["ringback"]
    tr = rb0
    while tr < rb1 - 1e-6:
        on = min(1.0, rb1 - tr)                                 # 425 Hz, 1 s on / 4 s off, clipped to the window
        tg = tn(on)
        y = np.sin(2 * np.pi * 425 * tg) * sm(tg, 0, 0.012) * (1.0 - sm(tg, on - 0.03, on))
        place(fx, y, tr, 0.11 * db(LV["call"]))
        tr += 5.0
    place(fx, norm_pk(bp(rg("pickup").standard_normal(int(0.02 * SR)), 1200, 4000) * ex(tn(0.02), 0.004)) * 0.4, rb1 + 0.0, 0.07 * db(LV["call"]))

    # ----- the arrival: tyres, sirens, doors
    stop = EV["carsStop"]
    s_in, s_out = EV["siren"]
    # tyres on wet asphalt (two cars, the second a hair later and a bit softer): hiss swelling into the stop, a little splash
    for k, (dt, gk) in enumerate(((0.0, 1.0), (0.22, 0.65))):
        t_rise = 1.7
        tt_ = tn(t_rise + 0.45)
        env = np.where(tt_ < t_rise, (tt_ / t_rise) ** 2.0, np.exp(-(tt_ - t_rise) / 0.10))
        hs = bp(rg(f"tyre{k}").standard_normal(len(tt_)), 700, 4200) * 1.0
        rm = lp(rg(f"tyrer{k}").standard_normal(len(tt_)), 240) * 1.3
        sig = (norm_rms(hs) * 0.9 + norm_rms(rm) * 0.5) * env * (1.0 - sm(tt_, t_rise + 0.28, t_rise + 0.45))
        place(fx, sig, stop - t_rise + dt, 0.20 * gk, pan=-0.04 + 0.08 * k)
        for ts in (stop - 0.55 + dt, stop - 0.20 + dt):
            sp = bp(rg(f"splash{k}{ts:.2f}").standard_normal(int(0.16 * SR)), 350, 3200) * ex(tn(0.16), 0.045)
            place(fx, norm_pk(sp) * (1 - np.exp(-tn(0.16) / 0.006)), ts, 0.07 * gk)
    # police wail: two-tone sweep 650-1300 Hz, approach (level and pitch rise toward the stop), then a short yelp-fall
    t_end = stop + 0.30 + 0.30
    tw = np.arange(int(round((t_end - s_in) * SR))) / SR
    P = 1.65
    tri = 0.5 - 0.5 * np.cos(2 * np.pi * tw / P)
    f_base = 650.0 * 2.0 ** tri
    dop = 0.93 + 0.07 * sm(tw, 0, stop - s_in)
    t_yelp = stop + 0.30 - s_in
    yelp = np.clip((tw - t_yelp) / 0.30, 0, 1)
    f_inst = f_base * dop * np.exp(-1.6 * yelp)
    ph = 2 * np.pi * np.cumsum(f_inst) / SR
    wail = np.sin(ph) + 0.50 * np.sin(2 * ph) + 0.26 * np.sin(3 * ph) + 0.13 * np.sin(4 * ph) + 0.07 * np.sin(5 * ph)
    wail = np.tanh(1.3 * wail) / np.tanh(1.3)
    wail = bp(wail, 420, 5200, 1)
    wail_lp = lp(wail, 1500, 2)
    uu = np.clip(tw / (stop - s_in), 0, 1)
    dist = 5.0 - 4.0 * uu                                      # 5 m -> 1 m while it rolls in
    g_ap = 1.0 / dist
    g_ap = np.where(tw <= stop - s_in, g_ap, 1.0)
    far = sm(uu, 0.0, 0.8)
    wail = wail_lp * (1 - far) + wail * far
    amp_end = (1.0 - sm(tw, t_yelp + 0.05, t_yelp + 0.30)) * sm(tw, 0.0, 0.08)
    pan_arr = -0.05 * (1.0 - sm(tw, 0, stop - s_in))
    place_pan(fx, wail * g_ap * amp_end, s_in, pan_arr, g=0.34)
    # ambulance hi-lo 960/770 Hz, quiet, under it, rolling in a little later, until the end of the siren window
    ta = np.arange(int(round((s_out - s_in) * SR))) / SR
    sw = sm(np.sin(2 * np.pi * ta / 1.1), -0.02, 0.02)          # soft hi-lo switch every 0.55 s
    fa = 770.0 + 190.0 * sw
    pa = 2 * np.pi * np.cumsum(fa) / SR
    amb = np.sin(pa) + 0.45 * np.sin(2 * pa) + 0.2 * np.sin(3 * pa)
    amb = bp(np.tanh(1.2 * amb), 450, 4200, 1)
    g_amb = (0.12 + 0.88 * sm(ta, 0.0, (stop + 0.4) - s_in)) * (1.0 - sm(ta, (s_out - s_in) - 0.14, s_out - s_in)) * sm(ta, 0.0, 0.08)
    place(fx, amb * g_amb, s_in, 0.075, pan=0.04)
    # doors: low thud + latch click
    for k, td in enumerate(EV["doors"]):
        tb = tn(0.25)
        f_th = 95.0 - 18.0 * k
        th = np.sin(2 * np.pi * np.cumsum(f_th * (1.0 + 0.5 * np.exp(-tb / 0.02))) / SR) * ex(tb, 0.050)
        th += 0.9 * norm_pk(lp(rg(f"door{k}").standard_normal(len(tb)), 520)) * ex(tb, 0.022)
        th *= 1.0 - np.exp(-tb / 0.0015)
        place(fx, th, td, 0.30 * db(LV["door"] + 3.0 * k), pan=-0.04 + 0.08 * k)
        lt = tn(0.12)
        cl = bp(rg(f"latch{k}").standard_normal(len(lt)), 1400, 4200) * ex(lt, 0.0055)
        cl = norm_pk(cl) * 0.6 + 0.22 * np.sin(2 * np.pi * (1750.0 - 120 * k) * lt) * ex(lt, 0.022)
        place(fx, cl, td + 0.032, 0.17 * db(LV["door"] + 3.0 * k), pan=-0.04 + 0.08 * k)
        place(fx, norm_pk(lp(rg(f"doorlow{k}").standard_normal(int(0.09 * SR)), 300)) * ex(tn(0.09), 0.03), td + 0.045, 0.06 * db(LV["door"]))

    # ----- the radio squelch
    rt = EV["radio"]
    d_r = 0.35
    tr_ = tn(d_r)
    nz = bp(rg("radio").standard_normal(len(tr_)), 1000, 3000, 2)
    flutter = 0.72 + 0.28 * norm_pk(np.abs(lp(rg("radio_f").standard_normal(len(tr_)), 55)))
    sq = norm_rms(nz) * flutter * sm(tr_, 0, 0.004) * (1.0 - sm(tr_, d_r - 0.012, d_r))
    place(fx, sq, rt, 0.16 * db(LV["radio"]))
    for tc_ in (rt, rt + d_r - 0.004):
        place(fx, norm_pk(bp(rg(f"radclick{tc_:.2f}").standard_normal(int(0.012 * SR)), 1300, 3600) * ex(tn(0.012), 0.0022)), tc_, 0.22 * db(LV["radio"]))

    # ----- the fist on the thigh: cloth rustle (wind-up) -> muffled thud -> small cloth settle
    for k, h in enumerate(EV["fist"]):
        dt = h["hit"] - h["wind"]
        tr_ = tn(max(dt - 0.03, 0.1))
        a = np.maximum(lp(rg(f"fistr{k}").standard_normal(len(tr_)), 22), 0)
        a = norm_pk(a) ** 1.4
        rus = bp(rg(f"fistn{k}").standard_normal(len(tr_)), 600, 3600) * a * (0.35 + 0.65 * (tr_ / tr_[-1]))
        place(fx, fade(rus, 0.03, 0.03), h["wind"], 0.18 * db(LV["fist"]))
        tb = tn(0.28)
        f_f = 118.0 + 12.0 * k
        th = np.sin(2 * np.pi * np.cumsum(f_f * (0.55 + 0.45 * np.exp(-tb / 0.04)) * (1.0 - 0.0 * tb)) / SR) * ex(tb, 0.055)
        th += 0.8 * norm_pk(lp(rg(f"fistb{k}").standard_normal(len(tb)), 700, 2)) * ex(tb, 0.018)
        th *= 1.0 - np.exp(-tb / 0.0018)
        place(fx, th, h["hit"], 0.46 * (1.0 + 0.12 * k) * db(LV["fist"]))
        ts = tn(0.2)
        se = bp(rg(f"fists{k}").standard_normal(len(ts)), 500, 2800) * ex(ts, 0.05) * sm(ts, 0, 0.02)
        place(fx, se, h["hit"] + 0.04, 0.045 * db(LV["fist"]))

    # ----- the lamps: each stutters (120 Hz buzz, flicker gating) for 0.35 s, then a click and silence
    for k, tl in enumerate(EV["lampsOut"]):
        dl = 0.35
        tb = tn(dl)
        rr = rg(f"lamp{k}")
        base = sum(np.sin(2 * np.pi * 120.0 * h * tb + rr.uniform(0, 6.28)) / h ** 0.9 for h in range(1, 13))
        base = base * (0.8 + 0.2 * np.sin(2 * np.pi * 7.0 * tb)) + 0.20 * norm_rms(bp(rr.standard_normal(len(tb)), 1500, 5000))
        gate = np.zeros(len(tb))
        i = 0
        on = True
        while i < len(tb):
            prog = i / len(tb)
            seg = int(rr.uniform(0.010, 0.050) * (1.0 - 0.55 * prog) * SR)
            if not on:
                seg = int(seg * rr.uniform(0.35, 1.0))
            gate[i:i + max(seg, 1)] = 1.0 if on else rr.uniform(0.0, 0.12)
            i += max(seg, 1)
            on = (rr.random() < (0.72 - 0.30 * prog)) if not on else (rr.random() < 0.62)
        gate = lp(gate, 450, 1)
        buz = base * gate * (1.0 - 0.35 * np.linspace(0, 1, len(tb)) ** 2)
        buz = np.tanh(1.1 * buz) * sm(tb, 0, 0.012)
        buz *= 1.0 - sm(tb, dl - 0.004, dl)
        place(fx, buz, tl - dl, 0.085 * db(LV["lamp"]))
        tc_ = tn(0.12)
        clk = norm_pk(hp(rr.standard_normal(len(tc_)), 800) * ex(tc_, 0.004)) * 0.6 + 0.5 * np.sin(2 * np.pi * 120 * tc_) * ex(tc_, 0.03)
        place(fx, clk, tl, 0.20 * db(LV["lamp"]))

    # ----- Z appears: reversed low swell into a soft sub thump, then Z's breath while he walks
    za = EV["zAppears"]
    dsw = 1.15
    ts_ = tn(dsw)
    nz = tvfilt(rg("zswell").standard_normal(len(ts_)), lowpass_mask(lambda tm: 90.0 * (520.0 / 90.0) ** np.clip(tm / dsw, 0, 1), 1.6))
    sw = norm_rms(nz) * (ts_ / dsw) ** 2.6 * (1.0 - sm(ts_, dsw - 0.02, dsw))
    place(fx, sw, za - dsw, 0.26 * db(LV["zapp"]))
    tb = tn(1.4)
    sub = np.sin(2 * np.pi * np.cumsum(46.0 * (36.0 / 46.0) ** np.clip(tb / 0.5, 0, 1)) / SR) * ex(tb, 0.34) * sm(tb, 0, 0.012)
    sub += 0.3 * np.sin(2 * np.pi * 92.0 * tb) * ex(tb, 0.12) * sm(tb, 0, 0.012)
    place(fx, sub, za, 0.34 * db(LV["zapp"]))

    def breath(rng_b, dur_b=1.35):
        t_ = tn(dur_b)
        att, rel = 0.42, 0.6
        env = np.where(t_ < att, np.sin(0.5 * np.pi * t_ / att) ** 2, np.exp(-(t_ - att) / rel * 1.5))
        env = env * (1.0 - sm(t_, dur_b - 0.2, dur_b))
        bd = norm_rms(bp(rng_b.standard_normal(len(t_)), 80, 520, 2))
        cl = norm_rms(bp(rng_b.standard_normal(len(t_)), 700, 2600, 1)) * 0.10 * np.roll(env, int(0.05 * SR))
        return (bd + cl) * env

    walk0, walk1 = SH["S15"]["t0"], SH["S18"]["t1"]
    tb_ = walk0 + 0.15
    rb = rg("breath")
    k = 0
    while tb_ < walk1 - 0.4:
        place(fx, breath(rb), tb_, 0.17 * db(LV["breath"]) * (0.85 + 0.3 * rb.random()), pan=0.03 * (-1) ** k)
        tb_ += 1.4 + rb.uniform(-0.07, 0.07)
        k += 1
    pass_lo, pass_hi = SH["S19"]["t0"], SH["S21"]["t1"]
    for key, tp in EV["zPass"].items():
        if pass_lo <= tp < pass_hi:
            place(fx, breath(rg(f"breathpass{key}")), tp - 0.45, 0.16 * db(LV["breath"]))

    # ----- the soul thumps: a double thump around every Z pass that the soul reacts to
    P, sigma = EV["soulPeriod"], EV["soulSigma"]
    n_thumps = 0
    for key, tp in EV["zPass"].items():
        react = EV["soulReact"][key]
        if react <= 0:
            continue
        for kk in range(-2, 3):
            gk = react * np.exp(-((kk * P) ** 2) / (2 * sigma ** 2))
            if gk < 0.2:
                continue
            t1 = tp + kk * P
            for j, (off, gj, f_s) in enumerate(((0.0, 1.0, 44.0), (0.30, 0.70, 41.0))):
                tb = tn(0.55)
                fr = f_s * (1.0 + 0.45 * np.exp(-tb / 0.020))
                ph = 2 * np.pi * np.cumsum(fr) / SR
                th = np.sin(ph) * ex(tb, 0.12) + 0.38 * np.sin(2 * ph) * ex(tb, 0.07) + 0.12 * np.sin(3 * ph) * ex(tb, 0.04)
                th *= sm(tb, 0, 0.007)
                if j == 0:
                    th += 0.065 * np.sin(2 * np.pi * 880.0 * tb) * ex(tb, 0.16) * sm(tb, 0, 0.004)    # soft glassy ring
                place(fx, th, t1 + off, 0.52 * db(LV["soul"]) * gk * gj, pan=0.02 * (kk))
            n_thumps += 1

    # ----- footsteps on wet asphalt (two walkers in each window, one step about every 0.5 s each)
    def step(rng_s, lo):
        tb_s = tn(0.20)
        f0 = rng_s.uniform(110, 150) * (1.0 if not lo else 0.85)
        th = np.sin(2 * np.pi * np.cumsum(f0 * (0.55 + 0.45 * np.exp(-tb_s / 0.03))) / SR) * ex(tb_s, 0.032)
        th += 0.7 * norm_pk(lp(rng_s.standard_normal(len(tb_s)), 420)) * ex(tb_s, 0.022)
        th *= 1.0 - np.exp(-tb_s / 0.0015)
        sp = bp(rng_s.standard_normal(len(tb_s)), 1300, 5200) * ex(tb_s, 0.045) * sm(tb_s, 0.004, 0.012)
        sq = 0.55 + 0.45 * np.abs(lp(rng_s.standard_normal(len(tb_s)), 90)) / 0.4
        return norm_pk(th) * 0.9 + norm_pk(sp * sq) * 0.45

    for wi, (w0, w1) in enumerate(EV["steps"]):
        for who, (off, gw, pan) in enumerate(((0.05, 1.0, -0.04), (0.29, 0.78, 0.04))):
            tcur = w0 + off
            rs = rg(f"steps{wi}{who}")
            kk = 0
            while tcur < w1 - 0.02:
                place(fx, step(rs, kk % 2 == 1), tcur, 0.17 * db(LV["step"]) * gw * (1.0 if kk % 2 == 0 else 0.86), pan=pan)
                tcur += 0.5 + rs.uniform(-0.035, 0.035)
                kk += 1

    # ----- the sheet: cloth rustle while it is lifted, a soft cloth whoosh on release, a faint settle
    me, sl, sr_, ss = EV["medicsEnter"], EV["sheetLift"], EV["sheetRelease"], EV["sheetSettled"]
    d_ru = sl - me - 0.15
    t_ = tn(d_ru)
    a = np.maximum(lp(rg("sheetr").standard_normal(len(t_)), 14), 0)
    a = norm_pk(a) ** 1.3
    rus = bp(rg("sheetn").standard_normal(len(t_)), 500, 4200) * a * (0.25 + 0.75 * sm(t_, 0, d_ru))
    place(fx, fade(rus, 0.05, 0.08), me + 0.15, 0.17 * db(LV["sheet_rus"]))
    d_wh = 0.8
    t_ = tn(d_wh)
    wh = tvfilt(rg("sheetw").standard_normal(len(t_)), lowpass_mask(lambda tm: 1400.0 * (420.0 / 1400.0) ** np.clip(tm / d_wh, 0, 1), 1.4))
    env = np.sin(np.pi * np.clip(t_ / d_wh, 0, 1) ** 0.6) ** 2
    place(fx, norm_rms(wh) * env, sr_, 0.17)
    t_ = tn(0.45)
    se = np.sin(2 * np.pi * 68 * t_) * ex(t_, 0.07) * sm(t_, 0, 0.01) + 0.6 * norm_pk(lp(rg("sheets").standard_normal(len(t_)), 900)) * ex(t_, 0.09) * sm(t_, 0, 0.02)
    place(fx, se, ss, 0.10 * db(LV["sheet_set"]))

    # ----- camera whooshes: S3->S4 is merged into the streak above; the others are quiet band sweeps
    def cam_whoosh(t_cut, dur_w, f_a, f_b, peak_pos, g, name, bw=1.1, deep=False):
        t_ = tn(dur_w)
        u_ = t_ / dur_w
        nz = rg(name).standard_normal(len(t_))
        nz = tvfilt(nz, band_mask(lambda tm: f_a * (f_b / f_a) ** np.clip(tm / dur_w, 0, 1), bw))
        env = np.where(u_ < peak_pos, np.sin(0.5 * np.pi * u_ / peak_pos) ** 2, np.cos(0.5 * np.pi * (u_ - peak_pos) / (1 - peak_pos)) ** 2)
        y = norm_rms(nz) * env
        if deep:
            y = lp(y, 700, 2) * 1.6
            y += 0.7 * np.sin(2 * np.pi * np.cumsum(30.0 + 22.0 * u_) / SR) * env
        place(fx, y, t_cut - peak_pos * dur_w, g * db(LV["cam"]), pan=0.04 * rg(name).uniform(-1, 1))

    cam_whoosh(SH["S8"]["t0"], 0.55, 500.0, 2600.0, 0.5, 0.10, "w78")
    cam_whoosh(SH["S14"]["t0"], 1.15, 110.0, 420.0, 0.55, 0.16, "w1314", bw=1.3, deep=True)
    cam_whoosh(SH["S19"]["t0"], 0.50, 300.0, 1900.0, 0.55, 0.10, "w1819")
    cam_whoosh(SH["S22"]["t0"], 0.60, 2200.0, 380.0, 0.5, 0.11, "w2122")
    return fx, n_thumps


# ---------------------------------------------------------------------------------------------------------------- wav io
def write_wav(path, y, bits=24, dither=False):
    y = np.clip(np.asarray(y, np.float64), -1.0, 1.0)
    if y.ndim == 1:
        y = np.stack([y, y], axis=1)
    if bits == 24:
        i = np.round(y * 8388607.0).astype("<i4")
        data = i.view(np.uint8).reshape(-1, 4)[:, :3].tobytes()
        width = 3
    else:
        x = y * 32767.0
        if dither:
            rd = np.random.default_rng(zlib.crc32(b"dither"))
            x = x + (rd.random(y.shape) - rd.random(y.shape))
        data = np.clip(np.round(x), -32768, 32767).astype("<i2").tobytes()
        width = 2
    with wave.open(path, "wb") as w:
        w.setnchannels(2)
        w.setsampwidth(width)
        w.setframerate(SR)
        w.writeframes(data)


def peak_db(y):
    return 20 * np.log10(np.max(np.abs(y)) + 1e-12)


# ---------------------------------------------------------------------------------------------------------------- bus
def rider(y, strength=0.65, span=(-4.0, 3.0), win=3.0):
    """Slow loudness rider (programme fader): pulls the 3 s short-term loudness toward its median."""
    ms, idx = kms(y, int(win * SR), int(0.1 * SR))
    st = lufs_of(ms)
    ctr = (idx + int(win * SR) / 2) / SR
    ref = np.median(st[st > -60])
    gdb = np.clip(-strength * (st - ref), span[0], span[1])
    gdb = np.where(st > -60, gdb, 0.0)
    gdb = uniform_filter1d(gdb, 15, mode="nearest")
    g = np.interp(TT, ctr, gdb)
    return y * db(g)[:, None], g


def bus_comp(y, thr_db, ratio=3.0, att=0.010, rel=0.200, knee=6.0, hop=48):
    """Simple RMS-follow gain computer: 1 ms block mean-squares -> 20 ms RMS -> dB follower (attack/release) -> soft-knee gain."""
    p = np.mean(y ** 2, axis=1)
    nb = len(p) // hop
    blk = p[: nb * hop].reshape(nb, hop).mean(axis=1)
    lvl = 10 * np.log10(uniform_filter1d(blk, 20, mode="nearest") + 1e-12)
    fs = SR / hop
    a_a, a_r = np.exp(-1.0 / (att * fs)), np.exp(-1.0 / (rel * fs))
    env = np.empty(nb)
    e = lvl[0]
    for i in range(nb):
        x = lvl[i]
        c = a_a if x > e else a_r
        e = c * e + (1 - c) * x
        env[i] = e
    d = env - thr_db
    out = np.where(2 * d < -knee, 0.0, np.where(2 * np.abs(d) <= knee, (1.0 / ratio - 1.0) * (d + knee / 2) ** 2 / (2 * knee), (1.0 / ratio - 1.0) * d))
    g = np.interp(np.arange(len(y)), (np.arange(nb) + 0.5) * hop, out)
    return y * db(g)[:, None], g


def limiter(y, ceiling_db, look=0.004, rel=0.080):
    """Look-ahead true-peak limiter (4x oversampled detection, max-hold, exponential release, smoothed attack)."""
    c = db(ceiling_db)
    up = signal.resample_poly(y, 4, 1, axis=0)
    pk = np.abs(up).max(axis=1)
    pk = pk[: len(y) * 4].reshape(-1, 4).max(axis=1)
    pk = maximum_filter1d(pk, 3)
    red = np.clip(1.0 - c / np.maximum(pk, 1e-9), 0.0, 1.0)         # reduction depth (0 = none)
    L = int(look * SR)
    red = maximum_filter1d(red, 2 * L + 1)
    a = np.exp(-1.0 / (rel * SR))
    out = np.empty_like(red)
    blk = 2048
    j = np.arange(blk)
    pw = a ** j
    carry = 0.0
    for s in range(0, len(red), blk):
        seg = red[s:s + blk]
        n = len(seg)
        m = np.maximum.accumulate(seg / pw[:n]) * pw[:n]
        m = np.maximum(m, carry * a ** (j[:n] + 1))
        out[s:s + n] = m
        carry = m[-1]
    out = uniform_filter1d(out, L + 1, mode="nearest")
    out = np.maximum(out, red * 0.0)
    return y * (1.0 - out)[:, None]


def ffmpeg_raw(args, data):
    cmd = ["ffmpeg", "-hide_banner", "-nostats", "-f", "f32le", "-ar", str(SR), "-ac", "2", "-i", "pipe:0"] + args
    return subprocess.run(cmd, input=np.asarray(data, "<f4").tobytes(), capture_output=True)


def loudnorm_two_pass(y):
    base = f"loudnorm=I={TARGET_LUFS}:TP={TARGET_TP}:LRA=11"
    p1 = ffmpeg_raw(["-af", base + ":print_format=json", "-f", "null", "-"], y)
    txt = p1.stderr.decode("utf-8", "ignore")
    js = json.loads(re.findall(r"\{[^{}]*\}", txt)[-1])
    af = (base + f":measured_I={js['input_i']}:measured_TP={js['input_tp']}:measured_LRA={js['input_lra']}"
          f":measured_thresh={js['input_thresh']}:offset={TARGET_LUFS - float(js['input_i']):.2f}:linear=true:print_format=summary,aresample={SR}")
    p2 = ffmpeg_raw(["-af", af, "-f", "f32le", "pipe:1"], y)
    out = np.frombuffer(p2.stdout, "<f4").reshape(-1, 2).astype(np.float64)
    return out, js


def ebur(path):
    p = subprocess.run(["ffmpeg", "-hide_banner", "-nostats", "-i", path, "-af", "ebur128=peak=true", "-f", "null", "-"], capture_output=True, text=True)
    txt = p.stderr
    tail = txt[txt.rfind("Summary:"):]
    I = float(re.findall(r"I:\s+(-?[\d.]+) LUFS", tail)[-1])
    lra = float(re.findall(r"LRA:\s+([\d.]+) LU", tail)[-1])
    tp = float(re.findall(r"Peak:\s+(-?[\d.]+) dBFS", tail)[-1])
    return I, lra, tp


# ---------------------------------------------------------------------------------------------------------------- spectrogram
def spectrogram_png(y, path, strips):
    from PIL import Image, ImageDraw, ImageFont
    mono = y.mean(axis=1)
    nper = 4096
    px_s = 30
    hop = SR // px_s
    f, t, S = signal.spectrogram(mono, SR, window="hann", nperseg=nper, noverlap=nper - hop, mode="magnitude")
    S = 20 * np.log10(S + 1e-9)
    rows = 560
    fr = np.geomspace(25, 20000, rows)[::-1]
    pos = fr / (SR / nper)
    lo = np.clip(np.floor(pos).astype(int), 0, len(f) - 2)
    w = (pos - lo)[:, None]
    img = S[lo] * (1 - w) + S[lo + 1] * w
    hi = np.percentile(img, 99.7)
    img = np.clip((img - (hi - 66)) / 66, 0, 1)
    stops = np.array([0.0, 0.18, 0.40, 0.62, 0.82, 1.0])
    cols = np.array([[0, 0, 8], [30, 10, 80], [120, 25, 110], [215, 70, 60], [250, 175, 40], [252, 250, 190]], float)
    rgb = np.stack([np.interp(img, stops, cols[:, c]) for c in range(3)], axis=-1).astype(np.uint8)
    H0, W0 = rgb.shape[:2]
    left, top, bottom_strip = 52, 40, 150
    Wd, Hd = left + W0 + 10, top + H0 + bottom_strip
    im = Image.new("RGB", (Wd, Hd), (12, 12, 16))
    im.paste(Image.fromarray(rgb), (left, top))
    d = ImageDraw.Draw(im)
    try:
        font = ImageFont.load_default(size=11)
    except TypeError:
        font = ImageFont.load_default()
    for fq in (50, 100, 200, 500, 1000, 2000, 5000, 10000):
        yy = top + int((1 - np.log(fq / 25) / np.log(20000 / 25)) * (H0 - 1))
        d.line([(left, yy), (left + W0, yy)], fill=(70, 70, 90))
        d.text((4, yy - 6), f"{fq}" if fq < 1000 else f"{fq // 1000}k", fill=(200, 200, 210), font=font)
    for sh in TL["shots"]:
        x = left + int(sh["t0"] * px_s)
        d.line([(x, top - 14), (x, top + H0)], fill=(90, 160, 120) if sh["pal"] in ("soul",) else (110, 110, 130))
        d.text((x + 2, top - 28 if int(sh["id"][1:]) % 2 else top - 15), sh["id"], fill=(170, 220, 190), font=font)
    ev_marks = [("imp", EV["impact"]), ("tap", EV["taps"][0]), ("stop", EV["carsStop"]), ("fist", EV["fist"][0]["hit"]), ("Z", EV["zAppears"]),
                ("sheet", EV["sheetRelease"]), ("last A", TL["narration"][-1]["t1"])] + [(k, v) for k, v in EV["zPass"].items()]
    for name, tm in ev_marks:
        x = left + int(tm * px_s)
        d.line([(x, top + H0 - 8), (x, top + H0)], fill=(255, 255, 255))
    for tm in range(0, int(DUR) + 1, 5):
        x = left + tm * px_s
        d.line([(x, top + H0), (x, top + H0 + 5)], fill=(220, 220, 220))
        d.text((x - 6, top + H0 + 6), f"{tm}s", fill=(220, 220, 220), font=font)
    # momentary-loudness strips (400 ms), -50 .. -5 LUFS: the mix and the three stems (stems shifted by the net bus gain)
    y0 = top + H0 + 28
    hs = bottom_strip - 34
    d.rectangle([left, y0, left + W0, y0 + hs], outline=(80, 80, 100))
    for lv in (-40, -30, -20, -10):
        yy = y0 + int((-5 - lv) / 45 * hs)
        d.line([(left, yy), (left + W0, yy)], fill=(45, 45, 60))
        d.text((8, yy - 6), str(lv), fill=(160, 160, 175), font=font)
    lx = left + 4
    for label, color, series in strips:
        pts = [(left + (0.2 + 0.1 * i) * px_s, y0 + int((-5 - np.clip(v, -50, -5)) / 45 * hs)) for i, v in enumerate(series)]
        d.line(pts, fill=color, width=1)
        d.text((lx, y0 + hs + 3), label, fill=color, font=font)
        lx += 130
    d.text((left, 4), "mix spectrogram (log freq 25 Hz-20 kHz, 66 dB) / bottom: momentary loudness (LUFS) of the mix and of the stems", fill=(230, 230, 240), font=font)
    im.save(path)


# ---------------------------------------------------------------------------------------------------------------- main
def main():
    t0 = time.time()
    music, notes = build_music()
    bed, curves = build_bed()
    bed, scene_tab = scene_match(bed, curves)
    fx, n_thumps = build_fx()
    print(f"[build] synthesized in {time.time() - t0:.1f} s ({len(notes)} music notes + pad + final A, {n_thumps} soul-thump pairs)")

    # ----- balance: bed ~11 LU and music ~20 LU under the fx maximum momentary loudness
    m_fx, m_bed, m_mu = meter(fx), meter(bed), meter(music)
    REF_FX = -14.0                                     # premix level of the fx maximum momentary loudness (pre-bus)
    fx *= db(REF_FX - m_fx["maxM"])
    bed *= db((REF_FX - BED_UNDER_FX) - m_bed["I"])
    music *= db((REF_FX - MUSIC_UNDER_FX) - m_mu["I"])
    stems = {"bed": bed, "music": music, "fx": fx}
    for k, v in stems.items():
        write_wav(os.path.join(ROOT, "voice", "stems", f"{k}.wav"), v, 24)

    pre = bed + music + fx
    pre_m = meter(pre, True)
    print(f"[premix] I={pre_m['I']:.1f} LUFS  maxM={pre_m['maxM']:.1f}  LRA={pre_m['lra']:.1f}  peak={peak_db(pre):.1f} dBFS")

    # ----- bus: slow rider -> compressor -> limiter -> loudnorm (2 pass)
    lv, gr = rider(pre, strength=RIDER_STRENGTH)
    # compressor threshold: the level (unweighted 20 ms RMS) that is exceeded 12 % of the time
    rms_db = 10 * np.log10(uniform_filter1d(np.mean(lv ** 2, axis=1), int(0.05 * SR)) + 1e-12)
    thr = float(np.percentile(rms_db, 88))
    comp, gc = bus_comp(lv, thr_db=thr)
    cur = comp
    lim = comp
    for _ in range(3):                                # scale so that the limited signal lands on -14 LUFS
        cur = cur * db(TARGET_LUFS - meter(lim)["I"])
        lim = limiter(cur, LIMIT_CEILING)
    big = np.abs(cur).max(axis=1) > 0.05
    lim_red = float(-20 * np.log10(np.min(np.abs(lim).max(axis=1)[big] / np.abs(cur).max(axis=1)[big])))
    out, js = loudnorm_two_pass(lim)
    if len(out) < N:
        out = np.pad(out, ((0, N - len(out)), (0, 0)))
    out = out[:N]
    # the end may fade over the last 0.25 s only; the start is in motion (10 ms de-click only)
    out *= (1.0 - sm(TT, DUR - 0.25, DUR))[:, None]
    out[: int(0.010 * SR)] *= np.linspace(0, 1, int(0.010 * SR))[:, None]
    mix_path = os.path.join(ROOT, "public", "mix.wav")
    write_wav(mix_path, out, 16, dither=True)
    I, lra, tp = ebur(mix_path)
    if abs(I - TARGET_LUFS) > 0.04:                    # loudnorm's meter and ebur128 differ by ~0.1 dB: trim to the reference meter
        trim = TARGET_LUFS - I
        if tp + trim < -1.1:
            out *= db(trim)
            write_wav(mix_path, out, 16, dither=True)
            I, lra, tp = ebur(mix_path)
    net = I - pre_m["I"]                               # net bus gain, to show the stems on the mix's scale
    strips = [("mix", (250, 220, 90), lufs_of(kms(out, int(0.4 * SR), int(0.1 * SR))[0])),
              ("fx", (240, 90, 90), lufs_of(kms(fx, int(0.4 * SR), int(0.1 * SR))[0]) + net),
              ("bed", (90, 170, 250), lufs_of(kms(bed, int(0.4 * SR), int(0.1 * SR))[0]) + net),
              ("music", (110, 230, 140), lufs_of(kms(music, int(0.4 * SR), int(0.1 * SR))[0]) + net)]
    spectrogram_png(out, os.path.join(ROOT, "out", "mix_spectrogram.png"), strips)
    print("---- report")
    for k, v in stems.items():
        mm = meter(v)
        print(f"stem {k:6s} peak {peak_db(v):6.1f} dBFS   I {mm['I']:6.1f} LUFS   maxM {mm['maxM']:6.1f}")
    print("bed scenes vs street (LU, before leveling): " + ", ".join(f"{k} {v - scene_tab['street']:+.1f}" for k, v in scene_tab.items() if k != "street"))
    print(f"rider: {gr.min():+.1f}..{gr.max():+.1f} dB   comp threshold {thr:.1f} dBFS RMS, gain reduction mean {-gc.mean():.2f} dB max {-gc.min():.1f} dB")
    print(f"limiter (ceiling {LIMIT_CEILING} dBTP, 4 ms look-ahead): max reduction {lim_red:.1f} dB")
    print(f"loudnorm pass 1: I={js['input_i']} TP={js['input_tp']} LRA={js['input_lra']} -> offset {js['target_offset']}")
    print(f"public/mix.wav : I = {I:.2f} LUFS   LRA = {lra:.2f} LU   true peak = {tp:.2f} dBTP   dur = {len(out) / SR:.3f} s")
    print(f"run time {time.time() - T_START:.1f} s")


if __name__ == "__main__":
    main()

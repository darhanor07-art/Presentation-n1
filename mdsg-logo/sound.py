"""Sound of the MDSG 'one stroke' sting: real chalk is the line, a real upright piano is the words, strings the mark.

The recordings in assets/ are all CC0 (public domain):
  chalk_a, chalk_b    "writing - chalk - left to right 01" and "writing - chalk - center 01" by Anthousai,
                      freesound.org/s/398490 and /398491, whole recordings, mono
  piano_<midi>        VSCO-2 Community Edition, upright piano, the sampled key with that MIDI number, trimmed
  cello_*, violin_*   VSCO-2 Community Edition, cello and violin sections with vibrato, trimmed ("s" is a sharp)
"""
import time
from fractions import Fraction
from functools import lru_cache
from pathlib import Path

import numpy as np
import soundfile as sf
from scipy import signal
from scipy.ndimage import gaussian_filter1d, minimum_filter1d, uniform_filter1d

SR = 48000
DUR = 6.5
N = int(SR * DUR)
ROOT = Path(__file__).resolve().parent
ASSETS = ROOT / 'assets'
OUT = ROOT / 'out' / 'sound'
TARGET_LUFS = -14.5
CEILING_DB = -1.9  # a little under the -1.8 limit, so rounding to 24 bit cannot cross it
CHORD_T = 4.0
CHALK_DB = -8.0  # chalk under the piano, RMS over the run
STRINGS_DB = -16.0  # strings (4.4-5.2 s) under the piano's chord (4.0-4.6 s)

# ---- chalk. Times inside a recording are in seconds of that file.
# whole strokes, the strike and one for each word: (recording, its tap, end of its drag, film time of the tap)
STROKES = (('chalk_a', 1.130, 1.288, 0.00),  # the strike
           ('chalk_a', 4.311, 4.498, 0.75),  # MUGALIM
           ('chalk_a', 2.843, 3.130, 2.00),  # D
           ('chalk_a', 5.525, 5.801, 2.25),  # S
           ('chalk_b', 4.436, 4.614, 2.50))  # G
STRIKE_PEAK = 0.008  # late enough that a player dropping the first milliseconds cannot clip the attack
# tap-free drags (recording, from, to), joined into the continuous rub under the strokes
FIRST_DRAGS = (('chalk_a', 2.873, 3.130), ('chalk_a', 1.701, 1.914), ('chalk_a', 3.969, 4.177),
               ('chalk_a', 5.555, 5.801))
RUN_DRAGS = (('chalk_b', 4.658, 4.932), ('chalk_a', 0.615, 0.801), ('chalk_b', 3.863, 4.018),
             ('chalk_b', 4.466, 4.614), ('chalk_a', 3.133, 3.296), ('chalk_a', 2.544, 2.696),
             ('chalk_a', 4.341, 4.498), ('chalk_b', 0.980, 1.119))
FIRST_T, RUN_T = 0.285, 1.845
# a quiet stretch of each recording: its background, which is subtracted from the whole
BACKGROUND = {'chalk_a': (6.30, 6.47), 'chalk_b': (5.86, 6.06)}

# ---- piano: (film time, midi, velocity)
NOTES = [(0.00, 38, .36), (0.00, 50, .42), (0.75, 57, .45), (0.75, 62, .72), (2.00, 66, .70), (2.25, 69, .72),
         (2.50, 74, .80), (2.50, 57, .38), (3.50, 69, .42), (3.75, 74, .50)]
CHORD = ((26, .34), (38, .54), (50, .50), (57, .44), (62, .52), (66, .52), (69, .52), (74, .44), (78, .70))
ROLL = 0.026  # the chord is rolled upward
NOTES += [(CHORD_T + ROLL * i / (len(CHORD) - 1), m, v) for i, (m, v) in enumerate(CHORD)]

# ---- strings: (recording, semitones, gain). The swell leads into the chord, which the second group holds.
SWELL = (('cello_B1', -2, .9), ('cello_D2', 2, .6), ('violin_A2', 0, .8), ('violin_D3', 0, .8))
HOLD = (('cello_C1', 2, .8), ('cello_D2', 0, .8), ('cello_A2', 0, .6), ('violin_D3', 0, .8), ('violin_Fs3', 0, .7))


# ------------------------------------------------------------------ small tools
def db(x):
    return 10.0 ** (x / 20.0)


def smooth01(p):
    p = np.clip(p, 0.0, 1.0)
    return p * p * (3.0 - 2.0 * p)


@lru_cache(maxsize=64)
def _butter(order, fc, kind):
    return signal.butter(order, fc, kind, fs=SR, output='sos')


def lp(x, fc, order=2):
    return signal.sosfilt(_butter(order, float(fc), 'lowpass'), x, axis=0)


def hp(x, fc, order=2):
    return signal.sosfilt(_butter(order, float(fc), 'highpass'), x, axis=0)


def place(buf, t, y):
    """Add a stereo array into buf at time t."""
    i = int(round(t * SR))
    n = min(len(y), len(buf) - i)
    buf[i:i + n] += y[:n]


def panned(y, pan):
    """Constant-power pan; pan is -1..1 and may vary per sample."""
    a = (np.clip(pan, -1, 1) + 1) * np.pi / 4
    return np.stack([y * np.cos(a), y * np.sin(a)], axis=1)


def rms(y, a, b):
    """RMS between two times in seconds."""
    return np.sqrt(np.mean(y[int(a * SR):int(b * SR)] ** 2))


# ------------------------------------------------------------------ recordings
@lru_cache(maxsize=None)
def recording(name):
    return sf.read(ASSETS / f'{name}.flac')


def resample(y, sr, semitones=0):
    """To 48 kHz, shifted in pitch like a tape. The long sharp filter keeps aliases below -80 dB."""
    ratio = Fraction(SR / (sr * 2 ** (semitones / 12))).limit_denominator(640)
    widest = max(ratio.numerator, ratio.denominator)
    taps = signal.firwin(80 * widest + 1, .92 / widest, window=('kaiser', 9.0))
    return signal.resample_poly(y, ratio.numerator, ratio.denominator, axis=0, window=taps)


@lru_cache(maxsize=None)
def sample(name, semitones=0):
    y, sr = recording(name)
    out = resample(y, sr, semitones)
    out.setflags(write=False)
    return out


@lru_cache(maxsize=None)
def chalk_recording(name):
    """A chalk recording with its hiss taken out by spectral subtraction, at 48 kHz."""
    y, sr = recording(name)
    _, t, Z = signal.stft(y, sr, 'hann', 1024, 768)
    lo, hi = BACKGROUND[name]
    noise = (np.abs(Z[:, (t >= lo) & (t <= hi)]) ** 2).mean(axis=1)[:, None]
    gain = np.sqrt(np.maximum(1 - 1.6 * noise / np.maximum(np.abs(Z) ** 2, 1e-12), 0))
    # a floor and a little smearing, so what is left does not warble
    gain = signal.convolve2d(np.maximum(gain, .12), np.ones((3, 3)) / 9, 'same', 'symm')
    _, x = signal.istft(Z * gain, sr, 'hann', 1024, 768)
    out = resample(x, sr)
    out.setflags(write=False)
    return out


def cut(name, a, b):
    return chalk_recording(name)[int(a * SR):int(b * SR)].copy()


# ------------------------------------------------------------------ the room
@lru_cache(maxsize=1)
def room_ir():
    """Small warm hall: 1.5 s decay (-60 dB), 14 ms pre-delay, 180 Hz to 5 kHz; unit energy per side."""
    rt, pre = 1.5, 0.014
    t = np.arange(int((rt + pre) * SR)) / SR
    rng = np.random.default_rng(1410)
    ir = rng.standard_normal((len(t), 2)) * (np.exp(-6.9 * t / rt) * smooth01((t - pre) / 0.012))[:, None]
    ir = lp(hp(ir, 180), 5000)
    return ir / np.sqrt((ir ** 2).sum(axis=0))


def room(dry, wet_db):
    """Dry plus its own reverb. Unit-energy IR, so wet_db is roughly the wet/dry energy ratio."""
    ir = room_ir()
    src = 0.3 * dry + 0.35 * dry.sum(axis=1, keepdims=True)
    wet = np.stack([signal.fftconvolve(src[:, c], ir[:, c])[:len(dry)] for c in (0, 1)], axis=1)
    return dry + db(wet_db) * wet


# ------------------------------------------------------------------ chalk
def curves():
    """The picture's curves at 1 kHz: speeds of the strike and of the line, and the line's screen x."""
    import film
    t = np.arange(int(DUR * 1000) + 1) / 1000
    sy = np.array([film.strike_y(float(v)) for v in t])
    x = np.array([film.X(float(v)) for v in t])
    sx = np.array([film.line_screen_x(float(v)) for v in t])
    v1 = np.abs(np.gradient(sy))
    v1[0] = abs(sy[1] - sy[0])
    v1[t > .21] = 0
    v2 = np.abs(np.gradient(x))
    return t, v1, v2, sx


def chalk_speed():
    """Normalised speed of the chalk contact point; stroke and run are scaled separately so they sound equally loud."""
    t, v1, v2, sx = curves()
    first = np.where((t >= .28) & (t < 1.13), v2, 0.0)
    # the wind-up before 1.86 is not heard
    run = np.where((t >= 1.855) & (t < 3.0), v2, 0.0) * smooth01((t - 1.855) / .03) * smooth01((3.0 - t) / .04)
    strike = v1 / v1.max() * 1.15
    speed = strike + first / first.max() + run / run.max()
    return t, speed, sx


def join(drags, overlap=0.030):
    """Drags end to end with equal-power crossfades, each at the same level."""
    n = int(overlap * SR)
    ramp = np.linspace(0, np.pi / 2, n)
    out = np.zeros(0)
    for name, a, b in drags:
        w = cut(name, a, b)
        w /= np.sqrt(np.mean(hp(w, 700) ** 2))
        if len(out):
            out[-n:] = out[-n:] * np.cos(ramp) + w[:n] * np.sin(ramp)
            w = w[n:]
        out = np.concatenate([out, w])
    return out


def rub(drags, t0, loudness):
    """Joined drags from t0, their own swells partly evened out, then driven by the line's loudness curve."""
    y = join(drags)
    level = np.sqrt(gaussian_filter1d(hp(y, 300) ** 2, .030 * SR))
    y /= (level / np.median(level)) ** 0.6
    x = np.zeros(N)
    i = int(t0 * SR)
    n = min(len(y), N - i)
    x[i:i + n] = y[:n]
    x[i:i + 240] *= np.linspace(0, 1, 240)
    x[i + n - 960:i + n] *= np.linspace(1, 0, 960)
    return x * loudness


def stroke(name, tap, end, at):
    """One real tap with its drag. Returns (start sample, waveform)."""
    w = cut(name, tap - .012, end)
    peak = int(np.argmax(np.abs(hp(w, 700))[:int(.03 * SR)]))
    peak_at, before = (STRIKE_PEAK, STRIKE_PEAK) if at == 0 else (at, .0015)
    lead = min(peak, int(round(before * SR)))
    w = w[peak - lead:]
    w /= np.sqrt(np.mean(hp(w, 300)[lead + int(.0285 * SR):] ** 2))
    w[:24] *= np.linspace(0, 1, 24)
    if at == 0:  # the AAC encoder overshoots by 1 dB on the strike's bare tap, so take 2 dB off its first instant
        since = np.maximum(np.arange(len(w)) - lead - int(.006 * SR), 0) / SR
        w *= 1 - .2 * np.exp(-since / .010)
    return int(round(peak_at * SR)) - lead, w


def chalk():
    """Mono chalk track (level not yet set) and its pan."""
    t, speed, sx = chalk_speed()
    ts = np.arange(N) / SR
    loudness = gaussian_filter1d(np.interp(ts, t, speed) ** 0.8, .004 * SR)
    run = rub(RUN_DRAGS, RUN_T, loudness)
    level = rms(run, 1.95, 2.75)
    base = 5.0 * rub(FIRST_DRAGS, FIRST_T, loudness) + 2.0 * run

    x = np.zeros(N)
    duck = np.ones(N)  # the rub steps back while a stroke sounds
    under, release, approach = .55, int(.04 * SR), int(.006 * SR)
    for name, tap, end, at in STROKES:
        i, w = stroke(name, tap, end, at)
        n = len(w)
        w[-release:] *= np.cos(np.linspace(0, np.pi / 2, release))
        follow = np.ones(n)  # after the tap itself the drag follows the line's speed
        k = int(.03 * SR)
        follow[k:] = np.maximum(loudness[i + k:i + n], .25)
        x[i:i + n] += 1.35 * level * w * follow
        dip = np.ones(N)
        dip[i:i + n - release] = under
        dip[i + n - release:i + n] = np.linspace(under, 1, release)
        if i > approach:
            dip[i - approach:i] = np.linspace(1, under, approach)
        duck *= dip
    x += base * duck

    x = hp(lp(x, 9000), 110)
    x += (db(-2) - 1) * hp(x, 3000, 1)  # tilt: take 2 dB off the top
    x /= rms(x, 1.95, 2.75)
    x = np.tanh(x / 3.2) * 3.2  # round off stray clicks
    return x, 0.5 * (np.interp(ts, t, sx) / 960 - 1)


# ------------------------------------------------------------------ piano and strings
def piano_note(m, vel, dur):
    """The nearest sampled key, shifted to pitch. Softer notes are quieter and darker."""
    source = 21 + 4 * round((m - 21) / 4)
    y = sample(f'piano_{source}', m - source)[:int(dur * SR)].copy()
    y /= np.sqrt(np.mean(y[:int(.4 * SR)] ** 2))
    y[:48] *= np.linspace(0, 1, 48)[:, None]
    return lp(y, 2200 + 4200 * vel, 1) * vel ** 1.5


def piano_notes():
    """Each note as (time, midi, stereo array placed on the full timeline), dry."""
    ts = np.arange(N) / SR
    pedal = np.where(ts > CHORD_T - .03, np.exp(-(ts - CHORD_T + .03) / .20), 1.0)[:, None]
    for t0, m, vel in NOTES:
        buf = np.zeros((N, 2))
        place(buf, t0, piano_note(m, vel, 5.0 if t0 < CHORD_T else 2.6))
        if t0 < CHORD_T:  # the pedal changes under the chord, so it arrives clean
            buf *= pedal
        yield t0, m, buf


def strings():
    ts = np.arange(N) / SR
    swell = smooth01((ts - 2.55) / 1.4) ** 1.5 * np.where(ts > 3.98, np.exp(-(ts - 3.98) / .06), 1.0)
    hold = smooth01((ts - 3.93) / .16) * np.exp(-np.maximum(ts - 4.15, 0) / 1.5)
    out = np.zeros((N, 2))
    for group, start, stop, env in ((SWELL, 2.5, 4.4, swell), (HOLD, 3.9, DUR, hold)):
        a = int(start * SR)
        for name, semitones, gain in group:
            y = sample(name, semitones)
            n = min(int((stop - start) * SR), len(y), N - a)
            out[a:a + n] += y[:n] / np.sqrt(np.mean(y[:SR] ** 2)) * env[a:a + n, None] * gain
    return out


# ------------------------------------------------------------------ mix and master
def lufs(y):
    import pyloudnorm
    return pyloudnorm.Meter(SR).integrated_loudness(y)


def true_peak_env(y):
    """Per-sample true-peak magnitude (4x oversampled), max over channels."""
    up = signal.resample_poly(y, 4, 1, axis=0)
    return np.abs(up).max(axis=1)[:len(y) * 4].reshape(-1, 4).max(axis=1)


def limit_gain(y, ceiling_db=CEILING_DB, look=0.030):
    """Gain curve of a slow, symmetric look-ahead limiter: held minimum, then an average that never exceeds it."""
    need = np.minimum(1.0, db(ceiling_db) / np.maximum(true_peak_env(y), 1e-9))
    w = int(look * SR)
    held = minimum_filter1d(need, 2 * w + 1)
    return gaussian_filter1d(held, w / 3, truncate=3.0)


def stems():
    """Balanced stems with their reverb, before mastering."""
    pno = room(sum(note[2] for note in piano_notes()), -15)
    mono, pan = chalk()
    ch = panned(mono, pan)
    ch = room(ch * db(CHALK_DB) * rms(pno, 1.95, 2.75) / rms(ch, 1.95, 2.75), -20)
    # nothing but music after 3 s, so the chalk's room is closed early
    ch *= np.exp(-np.maximum(np.arange(N) / SR - 2.95, 0) / .03)[:, None]
    st = room(strings(), -12)
    st *= db(STRINGS_DB) * rms(pno, 4.0, 4.6) / rms(st, 4.4, 5.2)
    return {'chalk': ch, 'piano': pno, 'strings': st}


def master():
    """Returns (mix, stems, info); the stems get the same gain curve as the mix, so they sum to it."""
    ts = np.arange(N) / SR
    tail = (0.5 + 0.5 * np.cos(np.pi * np.clip((ts - 5.75) / 0.70, 0, 1))) ** 3
    shape = (tail * np.clip(ts / .0005, 0, 1))[:, None]  # the short ramp makes the first sample exactly zero
    # causal high-pass removes DC without ringing ahead of the first contact
    st = {k: hp(v, 28) * shape for k, v in stems().items()}
    raw = sum(st.values())
    gain = db(TARGET_LUFS - lufs(raw))
    for _ in range(6):
        limit = limit_gain(raw * gain)
        err = TARGET_LUFS - lufs(raw * gain * limit[:, None])
        if abs(err) < 0.03:
            break
        gain *= db(err)
    limit = limit_gain(raw * gain)
    curve = (gain * limit)[:, None]
    mix = (raw * curve).astype(np.float32)
    info = {'limiter_db': -20 * np.log10(limit.min())}
    return mix, {k: (v * curve).astype(np.float32) for k, v in st.items()}, info


def build():
    """The mastered mix, float32 (312000, 2) at 48 kHz."""
    return master()[0]


# ------------------------------------------------------------------ report
def db_of(x):
    return 20 * np.log10(np.max(np.abs(x)) + 1e-12)


def onset(y, t0):
    """First time near t0 where |y| comes within 20 dB of its local peak."""
    a, b = max(0, int((t0 - .03) * SR)), int((t0 + .12) * SR)
    env = np.abs(y[a:b]).max(axis=1)
    return (a + np.argmax(env >= env.max() * db(-20))) / SR


def report(mix, st, info, took):
    again = build()
    print(f'shape {mix.shape} {mix.dtype}; two builds identical: {np.array_equal(mix, again)}; one build {took:.1f} s')
    print(f'first sample {np.abs(mix[0]).max()}, DC {np.abs(mix.mean(axis=0)).max():.1e}')
    true_peak = 20 * np.log10(true_peak_env(mix).max())
    print(f'{lufs(mix.astype(np.float64)):.2f} LUFS, true peak {true_peak:.2f} dBTP, '
          f'last 0.25 s peak {db_of(mix[-SR // 4:]):.1f} dBFS, limiter takes up to {info["limiter_db"]:.1f} dB')
    print('note onsets, ms after plan: ' + ', '.join(
        f'{t0:.3f}/{m} {1000 * (onset(buf, t0) - t0):+.1f}' for t0, m, buf in piano_notes()))
    edge = np.abs(hp(st['chalk'].mean(axis=1), 700))
    taps = []
    for *_, at in STROKES:
        a, b = int(max(at - .01, 0) * SR), int((at + .025) * SR)
        taps.append(f'{at:.2f} -> {1000 * ((a + np.argmax(edge[a:b])) / SR - at):+.1f}')
    print('chalk tap peaks, ms after film time (strike planned at +8): ' + ', '.join(taps))
    print('stem RMS dBFS (chalk, piano, strings)')
    for a, b in ((0, .1), (.45, .74), (.76, .9), (2, 2.25), (2.25, 2.5), (2.5, 2.75), (3.5, 3.98), (4, 4.4),
                 (4.4, 5.2)):
        print(f'  {a:.2f}-{b:.2f}: ' + ' '.join(f'{20 * np.log10(rms(v, a, b) + 1e-12):7.1f}' for v in st.values()))
    print(f'chalk peak after 3.0 s: {db_of(st["chalk"][3 * SR:]):.1f} dBFS')


def picture(mix, path):
    """Waveform, spectrogram to 16 kHz and short-term loudness, with the planned event times."""
    from PIL import Image, ImageDraw
    W, H1, H2, H3, L = 1600, 260, 380, 220, 50
    img = Image.new('RGB', (W + L + 10, H1 + H2 + H3 + 40), (16, 18, 24))
    d = ImageDraw.Draw(img)
    X = lambda s: L + s / DUR * W
    mono = mix.astype(np.float64)
    for i in range(W):
        seg = mono[i * N // W:(i + 1) * N // W]
        d.line([(L + i, H1 / 2 - seg.max() * H1 / 2), (L + i, H1 / 2 - seg.min() * H1 / 2)], fill=(120, 200, 255))
    for v in (db(-1.8), -db(-1.8)):
        d.line([(L, H1 / 2 - v * H1 / 2), (L + W, H1 / 2 - v * H1 / 2)], fill=(150, 60, 60))
    f, ts, S = signal.spectrogram(mono.mean(axis=1), SR, 'hann', 2048, 2048 - 256, mode='magnitude')
    S = np.clip((20 * np.log10(S[f <= 16000] + 1e-9) + 110) / 90, 0, 1)[::-1]
    rgb = np.stack([np.clip(S * 1.8, 0, 1), np.clip(S * 1.8 - .7, 0, 1), np.clip(.5 - np.abs(S - .35) * 1.4, 0, 1)], -1)
    spec = Image.fromarray((rgb * 255).astype(np.uint8))
    spec = spec.resize((int((ts[-1] - ts[0]) / DUR * W), H2), Image.BILINEAR)
    img.paste(spec, (int(X(ts[0])), H1 + 10))
    for khz in (1, 5, 9, 16):
        y = H1 + 10 + H2 * (1 - khz / 16)
        d.text((8, min(y, H1 + H2) - 5), f'{khz}k', fill=(200, 200, 200))
    top = H1 + H2 + 20
    Y3 = lambda v: top + np.clip(-v / 60, 0, 1) * H3
    for v in (-14.5, -30, -45, -60):
        d.line([(L, Y3(v)), (L + W, Y3(v))], fill=(60, 64, 76))
        d.text((8, Y3(v) - 5), f'{v:g}', fill=(200, 200, 200))
    # short-term loudness: K-weighted, 400 ms window
    shelf = [1.53512485958697, -2.69169618940638, 1.19839281085285], [1, -1.69065929318241, .73248077421585]
    kw = signal.lfilter(*shelf, mono, axis=0)
    kw = signal.lfilter([1, -2, 1], [1, -1.99004745483398, .99007225036621], kw, axis=0)
    p = uniform_filter1d((kw ** 2).sum(axis=1), int(.4 * SR), mode='constant')
    lv = -0.691 + 10 * np.log10(np.maximum(p, 1e-12))
    d.line([(X(i / SR), Y3(lv[i])) for i in range(0, N, 240)], fill=(255, 200, 80), width=2)
    events = [0, .28, .75, 1.86, 2.0, 2.25, 2.5, 2.6, 3.5, 3.75, 4.0, 5.75]
    for e in events:
        for y in range(0, H1 + H2 + H3 + 20, 8):
            d.line([(X(e), y), (X(e), y + 3)], fill=(235, 235, 235))
        d.text((X(e) + 2, H1 + H2 + H3 + 26), f'{e:g}', fill=(235, 235, 235))
    img.save(path)


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    t0 = time.perf_counter()
    mix, st, info = master()
    took = time.perf_counter() - t0
    sf.write(OUT / 'mix.wav', mix, SR, subtype='PCM_24')
    for k, v in st.items():
        sf.write(OUT / f'{k}.wav', v, SR, subtype='PCM_24')
    picture(mix, OUT / 'sound.png')
    report(mix, st, info, took)


if __name__ == '__main__':
    main()

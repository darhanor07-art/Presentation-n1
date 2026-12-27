"""Continuous stereo layers (any length, seconds): winds, night, rustle, snow wind, ringing ears, engines."""
import numpy as np
from dsp import SR, lp, hp, bp, noise, rg, sm, norm_pk
from synth import shaped, life, place, pan2

WINDS = {
    #          spectrum (Hz, dB)                                                              swell Hz, depth dB
    'ears':   ([(40, -10), (90, 0), (200, -2), (450, -9), (1100, -20), (3000, -32), (7000, -46)], 1.3, 3.0),
    'steppe': ([(60, -14), (140, -2), (300, 0), (650, -9), (1400, -22), (3500, -38)], 0.2, 4.0),
    'air':    ([(100, -24), (300, -10), (900, -4), (2500, -10), (6000, -22), (11000, -36)], 0.14, 2.5),
    'winter': ([(80, -20), (250, -6), (520, 0), (900, -7), (1500, -18), (3000, -34)], 0.3, 7.0),
    'spring': ([(120, -18), (350, -5), (900, -6), (2200, -16), (5000, -30), (9000, -42)], 0.22, 3.0),
    'high':   ([(60, -12), (180, 0), (500, -4), (1100, -12), (2600, -26), (6000, -40)], 0.35, 6.0),
    'autumn': ([(70, -16), (200, -2), (400, 0), (800, -12), (1800, -26), (4000, -40)], 0.45, 6.0),
    'frost':  ([(200, -30), (700, -12), (1500, -3), (2600, -5), (5000, -18), (9000, -34)], 0.4, 6.0),
    'warm':   ([(60, -12), (160, 0), (380, -4), (900, -14), (2200, -28), (5000, -42)], 0.16, 3.0),
}


def wind(kind, sec, key, width=0.65):
    """Partly decorrelated stereo wind (mono safe), unit rms."""
    pts, rate, depth = WINDS[kind]
    n = int(sec * SR) + SR // 10
    mid = shaped(n, pts, (kind, key, 'm'))
    out = np.zeros((n, 2))
    for ch in range(2):
        side = shaped(n, pts, (kind, key, ch))
        out[:, ch] = (np.sqrt(1 - width) * mid + np.sqrt(width) * side) * life(n, (kind, key, 'g'), rate, depth) * life(n, (kind, key, 'g', ch), rate * 2.3, depth * 0.35)
    return out / (np.sqrt(np.mean(out ** 2)) + 1e-12)


def ring(sec, key, freqs=(2637.0, 3951.1, 5274.0), amps=(1.0, 0.5, 0.25), swell=1.0):
    """A thin glassy ring (or the ears after a blast): a few very steady tones beating slowly."""
    n = int(sec * SR)
    t = np.arange(n) / SR
    r = rg('ring', key)
    out = np.zeros((n, 2))
    for f, a in zip(freqs, amps):
        for ch in range(2):
            y = np.sin(2 * np.pi * f * t + r.uniform(0, 6)) + 0.6 * np.sin(2 * np.pi * (f + 0.7 + 0.4 * ch) * t + r.uniform(0, 6))
            out[:, ch] += a * y * (1 + 0.3 * np.sin(2 * np.pi * r.uniform(0.2, 0.5) * t * swell))
    return out / np.abs(out).max()


def motor(sec, rate_of_t, key, bright=900):
    """A small four-cylinder petrol engine of the thirties: soft regular putter with a little miss."""
    n = int(sec * SR)
    t = np.arange(n) / SR
    r = rg('motor', key)
    rate = rate_of_t(t)
    ph = np.cumsum(rate) / SR
    k = np.floor(ph).astype(int)
    frac = ph - k
    amp = np.array([1.0, .7, .88, .62])[k % 4] * r.uniform(0.8, 1.15, k[-1] + 1)[k]
    pulse = np.exp(-frac / 0.16) * np.sin(2 * np.pi * 2.3 * frac) * amp
    hiss = bp(noise(n, 'mh', key), 200, 1600) * np.exp(-frac / 0.2) * amp
    y = norm_pk(pulse) + 0.35 * norm_pk(hiss)
    y += 0.12 * np.sin(2 * np.pi * np.cumsum(rate * 6.1) / SR)
    y += 0.3 * norm_pk(lp(noise(n, 'mr', key), 120, 3))
    return norm_pk(lp(hp(y, 40), bright))

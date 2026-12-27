"""Qyl-qobyz: thick horsehair strings bowed, no fingerboard. A breathy, rasping voice with strong upper partials,
slow 5 Hz vibrato, a swell on every note and a scrape when the bow turns."""
import numpy as np
from dsp import SR, lp, hp, bp, noise, rg, peak_eq, norm_pk, sm, mtof, fade


def phrase(notes, key, vib=0.016, breath=1.0, glide=0.11, bend=None):
    """notes = [(start s, dur s, midi, velocity 0..1)], in order; they overlap into one legato line. Returns mono."""
    end = max(s + d for s, d, m, v in notes) + 0.45
    n = int(end * SR)
    t = np.arange(n) / SR
    r = rg('qobyz', key)
    # pitch curve with slides, amplitude curve with a swell per note
    pitch = np.full(n, float(notes[0][2]))
    amp = np.zeros(n)
    scrape = np.zeros(n)
    since = np.zeros(n)
    for i, (s, d, m, v) in enumerate(notes):
        a = int(s * SR)
        b = min(n, int((s + d) * SR))
        nxt = int(notes[i + 1][0] * SR) if i + 1 < len(notes) else n
        g = sm(t[a:nxt], s, s + glide)
        prev = notes[i - 1][2] if i else m - 0.5
        pitch[a:nxt] = prev + (m - prev) * g
        since[a:nxt] = t[a:nxt] - s
        u = (t[a:b] - s) / d
        swell = sm(t[a:b], s, s + min(0.28, d * 0.35)) * (0.72 + 0.28 * np.sin(np.pi * np.clip(u * 0.9 + 0.05, 0, 1)))
        legato = i and notes[i - 1][0] + notes[i - 1][1] >= s - 0.02
        base = 0.45 * v if legato else 0.0
        amp[a:b] = np.maximum(amp[a:b] * (1 - sm(t[a:b], s, s + 0.1)), base + (v - base) * swell)
        if b < n:
            e = min(n, b + int(0.45 * SR))
            tail = amp[b - 1] * np.exp(-(t[b:e] - t[b]) / 0.11) * (1 - sm(t[b:e], t[b], t[b] + 0.42))
            amp[b:e] = np.maximum(amp[b:e], tail)
        m_s = int(0.13 * SR)
        k = min(m_s, n - a)
        scrape[a:a + k] += np.sin(np.pi * np.arange(k) / m_s) ** 2 * v * r.uniform(0.7, 1.0)
    jit = lp(noise(n, 'qjit', key), 7, 2)
    jit /= np.abs(jit).max() + 1e-9
    rate = 5.0 + 0.35 * np.sin(2 * np.pi * 0.23 * t + r.uniform(0, 6))
    vph = 2 * np.pi * np.cumsum(rate) / SR
    depth = vib * sm(since, 0.25, 0.9)
    semis = pitch + 12 * depth * np.sin(vph) + 0.13 * jit + 0.1 * scrape * noise(n, 'qsc', key)
    if bend is not None:
        semis = semis + bend(t)
    f = mtof(semis)
    ph = 2 * np.pi * np.cumsum(f) / SR
    f_mean = float(mtof(np.min([m for s, d, m, v in notes])))
    f_top = float(mtof(np.max([m for s, d, m, v in notes]) + (np.max(bend(t)) if bend else 0))) * 1.03
    y = np.zeros(n)
    rough = lp(noise(n, 'qrough', key), 45, 2)
    rough /= np.std(rough) + 1e-9
    K = int(min(40, 7500 / f_mean))
    for k in range(1, K + 1):
        if k * f_top > 9000:
            break
        a = 1.0 / k ** 0.78
        wob = 1 + 0.10 * np.sin(vph * 1.0 + r.uniform(0, 6)) * (k > 2) + 0.05 * rough * (k > 5)
        y += a * wob * np.sin(k * ph + r.uniform(0, 6))
        if k <= 12:                                  # the hair is a bundle: a second, slightly flat voice
            y += 0.35 * a * np.sin(k * ph * 0.9985 + r.uniform(0, 6))
    y /= np.abs(y).max() + 1e-9
    # bow noise, chopped by the stick-slip of the string
    nz = bp(noise(n, 'qbow', key), 900, 6500)
    nz /= np.std(nz) + 1e-9
    chop = 0.35 + 0.65 * np.clip(np.cos(ph), 0, 1) ** 2
    y = y + nz * chop * 0.055 * breath
    grit = bp(noise(n, 'qgrit', key), 600, 3800)
    grit /= np.std(grit) + 1e-9
    y = y * amp + grit * scrape * 0.10
    y = hp(y, 90)
    y -= 0.45 * lp(y, max(170.0, 1.25 * f_mean), 1)
    # a skin-covered wooden bowl: nasal formants
    for fc, q, gdb in ((310, 2.0, 3), (680, 3.0, 6), (1350, 1.8, 9), (2350, 2.0, 11), (3300, 2.5, 8)):
        y = peak_eq(y, fc, q, gdb)
    y = lp(y, 6800, 2)
    return fade(norm_pk(y), 0.01, 0.05)

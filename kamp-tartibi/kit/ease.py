"""Motion curves. f is a frame number (float). Every one is right for any f: before the start it gives 0, long after it 1."""
import math


def clip(x, a=0.0, b=1.0):
    return a if x < a else b if x > b else x


def smooth(f, a, b):
    """Smootherstep from a to b: at rest at both ends."""
    x = clip((f - a) / (b - a))
    return x * x * x * (x * (x * 6 - 15) + 10)


def approach(f, f0, hl):
    """For things that enter already moving: half of the way every hl frames."""
    return 0.0 if f <= f0 else 1 - 2 ** (-(f - f0) / hl)


def settle(f, f0, hl):
    """Critically damped, from rest."""
    x = 1.678 * max(f - f0, 0.0) / hl
    return 1 - (1 + x) * math.exp(-x)


def glide(f, a, b, p=2.1, q=3.0):
    """From rest to rest with a long tail."""
    x = clip((f - a) / (b - a))
    u, v = x ** p, (1 - x) ** q
    return u / (u + v)


def accel(f, a, b, k=5.0):
    """Exponential ease-in."""
    x = clip((f - a) / (b - a))
    return (2 ** (k * x) - 1) / (2 ** k - 1)


def mix(a, b, t):
    return a + (b - a) * t


def logmix(a, b, t):
    return a * (b / a) ** t


def hermite(keys):
    """C1 curve through (f, value, slope) keys; constant outside them."""
    def at(f):
        if f <= keys[0][0]:
            return keys[0][1]
        for (f0, y0, m0), (f1, y1, m1) in zip(keys, keys[1:]):
            if f <= f1:
                h = f1 - f0
                t = (f - f0) / h
                return ((2 * t - 3) * t * t + 1) * y0 + ((t - 2) * t + 1) * t * h * m0 + (3 - 2 * t) * t * t * y1 + (t - 1) * t * t * h * m1
        return keys[-1][1]
    return at


def pchip(keys):
    """Monotone C1 curve through (f, value) keys, at rest at both ends."""
    d = [(y1 - y0) / (f1 - f0) for (f0, y0), (f1, y1) in zip(keys, keys[1:])]
    m = [0.0] + [2 * a * b / (a + b) if a * b > 0 else 0.0 for a, b in zip(d, d[1:])] + [0.0]
    return hermite([(f, y, s) for (f, y), s in zip(keys, m)])


def bump(f, f0, up, down):
    """0 -> 1 -> 0: rises over `up` frames from f0, falls over `down`."""
    return smooth(f, f0, f0 + up) * (1 - smooth(f, f0 + up, f0 + up + down))

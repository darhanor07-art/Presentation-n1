"""The timeline, the buffers a scene draws into, and space: distance = darker, quieter, wetter."""
import json
from pathlib import Path

import numpy as np
from dsp import SR, lp, hp, reverb, sm
from synth import FPS, fs, pan2

ROOT = Path(__file__).resolve().parents[2]
TL = json.loads((ROOT / 'src' / 'timeline.json').read_text())
TOTAL = fs(TL['frames'])
SEG = {s['id']: (s['from'], s['to']) for s in TL['segs']}
BUSES = ('music', 'fx', 'bed')


def cues(name, a=0, b=10**9):
    """Film frames of every cue with this name inside [a, b)."""
    return [c['f'] for c in TL['cues'] if c['cue'] == name and a <= c['f'] < b]


def cue(name, a=0, b=10**9):
    """(frame, end frame) of the first such cue."""
    for c in TL['cues']:
        if c['cue'] == name and a <= c['f'] < b:
            return c['f'], c.get('to', c['f'])
    raise KeyError(name)


class Film:
    """Stereo buses covering film frames [f0, f1). Every sound is placed by film frame."""

    def __init__(self, f0, f1):
        self.f0, self.f1 = f0, f1
        self.n = fs(f1) - fs(f0)
        self.bus = {b: np.zeros((self.n, 2)) for b in BUSES}
        self.send = {}

    def at(self, f):
        return fs(f) - fs(self.f0)

    def put(self, bus, y, f, gain=1.0, pan=0.0, far=0.0, wet=None, room=None):
        """Sound y (mono or stereo) starting at film frame f. far 0..1: low-pass, level, and more of a bigger room."""
        st = np.array(y, np.float64) if np.ndim(y) == 2 else np.asarray(y)[:, None] * pan2(pan)
        if far > 0:
            st = lp(st, 15000 * (1100 / 15000) ** far, 1)
        st = st * gain * (1 - 0.45 * far)
        room = room or ('dry' if far < 0.2 else 'open' if far < 0.65 else 'far')
        wet = 0.10 + 0.8 * far if wet is None else wet
        self._add(self.bus[bus], st, self.at(f))
        if wet > 0:
            buf = self.send.setdefault((bus, room), np.zeros((self.n, 2)))
            self._add(buf, st * wet, self.at(f))

    def _add(self, buf, st, i):
        if i < 0:
            st, i = st[-i:], 0
        k = min(len(st), len(buf) - i)
        if k > 0:
            buf[i:i + k] += st[:k]

    def bake(self):
        """Run the rooms once; after this the buses are final."""
        for (bus, room), x in self.send.items():
            self.bus[bus] += reverb(x, room)
        self.send = {}
        return self

    def bed(self, x, a, b, fin=0.4, fout=0.4, gain=1.0, bus='bed'):
        """Lay a continuous stereo layer x (at least as long as [a, b)) with fades (seconds)."""
        n = fs(b) - fs(a)
        t = np.arange(n) / SR
        env = np.ones(n)
        if fin:
            env *= sm(t, 0, fin)
        if fout:
            env *= sm(n / SR - t, 0, fout)
        self._add(self.bus[bus], x[:n] * env[:, None] * gain, self.at(a))


def span(a, b):
    """Seconds between two film frames."""
    return (b - a) / FPS


def nsamp(a, b):
    return fs(b) - fs(a)

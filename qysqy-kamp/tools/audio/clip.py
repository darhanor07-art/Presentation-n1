"""One segment's buses: music, effects, their reverb sends, and the bookkeeping used by the checks."""
import numpy as np
from dsp import SR, db

TAIL = 1.6

# acoustic space of each set; a segment follows the sets of its shots
SPACES = {'exterior': 'snow', 'hall': 'warm', 'room': 'dry', 'bath': 'bath', 'turf': 'hall', 'lecture': 'warm'}
ROOM_NAMES = ('snow', 'warm', 'dry', 'bath', 'hall')


def pan_gains(pan):
    """Constant-power pan, -1 left .. +1 right. pan may be an array."""
    a = (np.clip(pan, -1, 1) + 1) * np.pi / 4
    return np.cos(a) * np.sqrt(2), np.sin(a) * np.sqrt(2)


class Clip:
    def __init__(self, seg, timeline):
        self.seg = seg
        self.id = seg['id']
        self.fps = timeline['fps']
        self.beat = timeline['beat']
        self.frames = seg['frames']
        self.dur = self.frames / self.fps + TAIL
        self.n = int(round(self.dur * SR))
        self.marks = seg.get('marks', {})
        self.sfx = seg.get('sfx', [])
        self.shots = seg.get('shots', [])
        self.drops = seg.get('drops', [])
        self.music = np.zeros((self.n, 2))
        self.msend = np.zeros((self.n, 2))
        self.fx = np.zeros((self.n, 2))
        self.sends = {r: np.zeros((self.n, 2)) for r in ROOM_NAMES}
        self.ducks = []                 # (time, depth dB, length s)
        self.gates = []                 # (t0, t1): music and its reverb are silent
        self.notes = []                 # (beat, midi, chord, instrument) of every melody note, for the check
        self.cue = None                 # isolated mono render of the cue being built
        self.cues = []                  # (name, frame, isolated render)

    def t(self, frame):
        return frame / self.fps

    def room_at(self, t):
        room = 'dry'
        for shot in self.shots:
            if t * self.fps >= shot['f0'] - 1:
                room = SPACES.get(shot.get('set'), room)
        return room

    def _put(self, buf, y, t, gl, gr):
        i = int(round(t * SR))
        a = max(0, -i)
        b = min(len(y), self.n - i)
        if b <= a:
            return
        buf[i + a:i + b, 0] += y[a:b] * (gl[a:b] if np.ndim(gl) else gl)
        buf[i + a:i + b, 1] += y[a:b] * (gr[a:b] if np.ndim(gr) else gr)

    def add_music(self, y, t, gain=1.0, pan=0.0, send=0.18):
        gl, gr = pan_gains(pan)
        self._put(self.music, y, t, gl * gain, gr * gain)
        if send:
            self._put(self.msend, y, t, gl * gain * send, gr * gain * send)

    def add_fx(self, y, t, peak=-12.0, pan=0.0, wet=0.18, raw=False):
        """Place an effect whose loudest sample is at `peak` dBFS (raw: keep the given amplitude, scaled by db(peak))."""
        g = db(peak) if raw else db(peak) / (np.max(np.abs(y)) + 1e-12)
        y = y * g
        gl, gr = pan_gains(pan)
        self._put(self.fx, y, t, gl, gr)
        if wet:
            self._put(self.sends[self.room_at(t)], y, t, gl * wet, gr * wet)
        if self.cue is not None:
            self._put(self.cue, y, t, 0.5, 0.5)

    def add_stereo_fx(self, y, t, peak=-20.0, wet=0.0):
        y = y * (db(peak) / (np.max(np.abs(y)) + 1e-12))
        i = int(round(t * SR))
        b = min(len(y), self.n - i)
        if b <= 0:
            return
        self.fx[i:i + b] += y[:b]
        if wet:
            self.sends[self.room_at(t)][i:i + b] += y[:b] * wet
        if self.cue is not None:
            self.cue[i:i + b] += y[:b].mean(axis=1, keepdims=True)

    def duck(self, t, depth=2.5, length=0.35):
        self.ducks.append((t, depth, length))

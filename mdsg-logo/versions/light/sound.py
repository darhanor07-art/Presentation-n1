"""Sound of «Диафильм»: the lamp's switch, the knob's ratchet, the film sliding, clarinet over low strings.

Recordings (versions/CREDITS.md): light_switch a toggle switch, light_winding a camera's film being wound (ten single
teeth and the clack that ends them), light_slide paper sliding; clarinet_*, violas_*, celli_*, basses_* VSCO 2 CE.
The music passes a low-pass that follows the lens, so it opens as the picture sharpens.
"""
import numpy as np
from scipy import signal

from sound import smooth01
from versions.kit import tone
from versions.kit.tone import SR

from . import film

# the teeth of the recorded winding, seconds into light_winding, and where its last clack begins
TEETH = (0.0085, 0.0272, 0.0454, 0.0680, 0.0903, 0.1092, 0.1250, 0.1404, 0.1534, 0.1654)
CLACK = 0.1760
SWITCH_T = 0.004  # just after the first picture, so that the fade-in of the mix cannot eat the click
SLIDE_PEAK = 0.062  # low under the ratchet: any louder and it reads as air
LOOP = (1.25, 2.85)  # the steady part of a sustained recording, s
CUTOFF = (350.0, 18000.0)  # of the music at the widest blur and in focus, Hz

STOPS = [start + length for start, length in film.PULLS]
# one note when a picture is there: M can be read, then each pull lands; the last lands on the chord
MOTIF = ((film.FIRST_LETTER, 62), (STOPS[0], 66), (STOPS[1], 69), (STOPS[2], 74))
PAD = (("basses", 38, .24), ("celli", 45, .16), ("celli", 50, .14))  # under the motif, from the first moment
CHORD = (("basses", 38, .30), ("celli", 45, .22), ("celli", 50, .22), ("violas", 54, .20), ("violas", 57, .18),
         ("violas", 62, .18), ("clarinet", 74, .26))

EVENTS = ([(SWITCH_T, "switch", "switch")]
          + [(t, f"note {midi}", "motif") for t, midi in MOTIF]
          + [(t, "clack", "clack") for t in STOPS]
          + [(film.CHORD, "chord", "chord")])


def _cut(y, a, b, fade_in=0.001, fade_out=0.005):
    part = np.array(y[round(a * SR):round(b * SR)], np.float64)
    n, m = round(fade_in * SR), round(fade_out * SR)
    part[:n] *= np.linspace(0, 1, n)
    part[-m:] *= np.linspace(1, 0, m)
    return part


def _level(y, peak):
    return y * (peak / np.abs(y).max())


def _sustain(y, seconds):
    """A held note made longer: the steady part is repeated with an equal-power crossfade."""
    a, b = (round(v * SR) for v in LOOP)
    n = round(0.3 * SR)
    ramp = np.linspace(0, np.pi / 2, n)
    out = y[:b].copy()
    while len(out) < seconds * SR:
        out[-n:] = out[-n:] * np.cos(ramp) + y[a:a + n] * np.sin(ramp)
        out = np.concatenate([out, y[a + n:b]])
    return out[:round(seconds * SR)]


def _bow(instrument, midi, velocity, seconds, attack, release):
    y = _sustain(tone.note(instrument, midi, velocity), seconds)
    t = np.arange(len(y)) / SR
    return y * np.clip(t / attack, 0, 1) * smooth01((seconds - t) / release)


def _machine(mix):
    """Switch, teeth, clacks and the slide of the film: everything that is touched."""
    mix.add(SWITCH_T, _level(tone.asset("light_switch"), .55), stem="switch")
    knob = signal.butter(2, 8000, "lowpass", fs=SR, output="sos")  # a knob is duller than a camera
    winding = signal.sosfilt(knob, tone.asset("light_winding"))
    slide = _level(tone.asset("light_slide"), 1.0)
    slide = signal.sosfiltfilt(signal.butter(2, (250, 5500), "bandpass", fs=SR, output="sos"), slide)
    rng = np.random.default_rng(3)
    for (start, length), stop in zip(film.PULLS, STOPS):
        # a tooth each time the film has gone one more eleventh of the way, so they speed up with it
        times = np.linspace(start, stop, 2000)
        travel = np.array([film.offset(t) for t in times[:-1]]) - film.offset(start)
        for k, at in enumerate(np.interp(np.arange(1, 11) * film.PITCH / 11, travel, times[:-1])):
            tooth = _cut(winding, TEETH[k] - 0.002, TEETH[k] + 0.012, fade_out=0.004)
            mix.add(float(at), _level(tooth, .26 * rng.uniform(0.85, 1.15)), pan=-0.15, stem="ratchet")
        mix.add(stop, _level(_cut(winding, CLACK, 0.245, fade_out=0.02), .60), pan=-0.1, stem="clack")
        # the slide is as long as the pull and as loud as the film is fast
        t = start + np.arange(round(length * SR)) / SR
        fast = np.interp(t, np.linspace(start, stop, 200), [film.speed(v) for v in np.linspace(start, stop, 200)])
        rub = np.interp(np.linspace(0, len(slide) - 1, len(t)), np.arange(len(slide)), slide)
        rub *= np.clip(fast / fast.max(), 0, 1) ** 1.3 * smooth01((stop - t) / 0.012)
        buffer = mix.stems.setdefault("slide", np.zeros((mix.n, 2)))
        first = round(start * SR)
        buffer[first:first + len(rub)] += tone.panned(rub * SLIDE_PEAK, 0.05)


def _music(mix):
    for instrument, midi, velocity in PAD:
        pad = _bow(instrument, midi, velocity, film.CHORD + 0.15, attack=0.3, release=0.5)
        mix.stems.setdefault("pad", np.zeros((mix.n, 2)))
        mix.stems["pad"][:len(pad)] += tone.panned(pad, {38: 0.0, 45: -0.25, 50: 0.25}[midi])
    ends = [t for t, _ in MOTIF[1:]] + [film.CHORD]
    for (t, midi), end in zip(MOTIF, ends):
        held = tone.note("clarinet", midi, .36, seconds=end - t - 0.14)
        mix.add(t, held, stem="motif")
    ring = 6.62 - film.CHORD
    pans = (0.0, -0.3, 0.3, -0.45, 0.45, 0.2, 0.0)
    for (instrument, midi, velocity), pan in zip(CHORD, pans):
        y = _bow(instrument, midi, velocity, ring, attack=0.02, release=1.1)
        since = np.arange(len(y)) / SR
        y *= 0.65 + 0.35 * smooth01(since / (film.SHARP - film.CHORD))  # it opens with the last touch of the lens
        mix.add(film.CHORD, y, pan=pan, stem="chord")


def _lens(stem):
    """A second-order low-pass whose cut-off follows the blur of the picture."""
    f, t, spectrum = signal.stft(stem, SR, "hann", 1024, 768, axis=0)  # (bins, channels, frames)
    blurred = np.array([min(abs(film.blur(float(v))) / film.LENS[0][1], 1) for v in t]) ** 0.35
    cutoff = CUTOFF[1] * (CUTOFF[0] / CUTOFF[1]) ** blurred
    gain = 1 / np.sqrt(1 + (f[:, None] / cutoff[None, :]) ** 4)
    _, out = signal.istft(spectrum * gain[:, None, :], SR, "hann", 1024, 768, time_axis=2, freq_axis=0)
    return out.T[:len(stem)]


def _mix():
    mix = tone.Mix(film.SECONDS)
    _machine(mix)
    _music(mix)
    for name in ("pad", "motif", "chord"):
        mix.stems[name] = _lens(mix.stems[name])
    return mix


def stems():
    return _mix().stems


def build():
    """The mastered mix, float32 (326400, 2) at 48 kHz."""
    return tone.master(_mix(), room_db=-15)

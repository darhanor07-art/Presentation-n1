#!/usr/bin/env python3
# Checks for the soundtrack, since a script cannot listen.
#   python3 tools/audio/check.py [seg...]            table + onsets + notes (run mix.py first; NOTES=1 prints every note)
#   python3 tools/audio/check.py --spec DIR          also spectrogram PNGs (needs Pillow) of the delicate effects and of each mix
import os
import re
import subprocess
import sys
import wave

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
from scipy import signal
from scipy.ndimage import uniform_filter1d

import mix
import music
from dsp import SR

SOFT = {'whoosh', 'sigh', 'yawn', 'gust', 'pant', 'hair_sweep', 'yay', 'rewind', 'sparkle', 'snow_steps', 'window_on', 'bag_open',
        'hope_chord', 'ticks', 'zip', 'pencil', 'dryer_hum', 'slipper_fly', 'marker', 'page', 'final_chord', 'charge_chime',
        'power_down', 'note'}
SPEC = {'pluck': None, 'zip': ('s10', 'zip', 1.0), 'net': ('s06', 'net_big', 1.0), 'door': ('s03', 'door_bang', 0.9),
        'dryer': ('s05', 'dryer_hum', 2.4), 'pencil': ('s08', 'pencil', 1.3), 'sigh': ('s03', 'sigh', 1.3),
        'snow': ('s01', 'snow_steps', 2.0), 'page': ('s08', 'page', 0.6), 'kick': ('s06', 'ball_kick', 0.6)}


def read(path):
    with wave.open(path) as w:
        assert w.getframerate() == SR and w.getnchannels() == 2 and w.getsampwidth() == 2
        return np.frombuffer(w.readframes(w.getnframes()), '<i2').reshape(-1, 2) / 32767.0


def ebur(path):
    r = subprocess.run(['ffmpeg', '-nostats', '-i', path, '-af', 'ebur128=peak=true', '-f', 'null', '-'], capture_output=True,
                       text=True).stderr.split('Summary:')[-1]
    return float(re.search(r'I:\s+(-?[\d.]+) LUFS', r).group(1)), float(re.search(r'Peak:\s+(-?[\d.]+) dBFS', r).group(1))


def onset(y, frame_t, soft):
    """First moment (within a window round the cue) at which the isolated effect reaches its attack level."""
    a = np.abs(y.astype(float))
    env = uniform_filter1d(a, 48, origin=23)                  # 1 ms, causal
    lo = int(max(0, frame_t - 0.012) * SR)
    seg = env[lo:int((frame_t + 0.30) * SR)]
    if not len(seg) or seg.max() <= 0:
        return None
    thr = seg.max() * 10 ** ((-30 if soft else -16) / 20)
    return (lo + int(np.argmax(seg > thr))) / SR - frame_t


def mix_attack(y, t):
    """Strongest rise of the high-passed level within +-40 ms of t in the finished mix (offset in s, rise in dB)."""
    h = signal.sosfilt(signal.butter(2, 900, 'highpass', fs=SR, output='sos'), y.mean(axis=1))
    env = 10 * np.log10(uniform_filter1d(h ** 2, 192) + 1e-10)
    i = int(t * SR)
    lag = 384
    idx = np.arange(i - int(.04 * SR), i + int(.04 * SR))
    idx = idx[(idx >= lag) & (idx < len(env))]
    rise = env[idx] - env[idx - lag]
    k = int(np.argmax(rise))
    return (idx[k] - lag / 2) / SR - t, rise[k]


def spectrogram(y, path, title, fmax=12000):
    from PIL import Image, ImageDraw
    f, t, S = signal.spectrogram(y, SR, window='hann', nperseg=1024, noverlap=1024 - max(64, len(y) // 1200), mode='magnitude')
    S = 20 * np.log10(S[f <= fmax] + 1e-9)
    S = np.clip((S - (S.max() - 72)) / 72, 0, 1)[::-1]
    stops = np.array([[0, 0, 0], [60, 15, 110], [190, 50, 90], [250, 150, 30], [255, 250, 200]], float)
    rgb = np.stack([np.interp(S, np.linspace(0, 1, 5), stops[:, c]) for c in range(3)], axis=2).astype(np.uint8)
    W, H = 1000, 420
    im = Image.new('RGB', (W + 60, H + 110), (25, 25, 30))
    im.paste(Image.fromarray(rgb).resize((W, H), Image.BILINEAR), (50, 20))
    d = ImageDraw.Draw(im)
    d.text((50, 4), f'{title}   {len(y) / SR:.2f} s, 0-{fmax // 1000} kHz', fill=(255, 255, 255))
    for k in range(0, fmax + 1, 2000):
        yy = 20 + H - H * k / fmax
        d.text((8, yy - 5), f'{k // 1000}k', fill=(200, 200, 200))
        d.line((44, yy, 50, yy), fill=(200, 200, 200))
    for k in range(11):
        d.text((45 + W * k / 10, H + 24), f'{len(y) / SR * k / 10:.2f}', fill=(200, 200, 200))
    w = y[:len(y) // W * W].reshape(W, -1) / (np.abs(y).max() + 1e-12)
    for x in range(W):
        d.line((50 + x, H + 72 - 30 * w[x].max(), 50 + x, H + 72 - 30 * w[x].min()), fill=(120, 200, 190))
    im.save(path)


def main():
    args = sys.argv[1:]
    spec_dir = None
    if '--spec' in args:
        i = args.index('--spec')
        spec_dir = args[i + 1]
        del args[i:i + 2]
        os.makedirs(spec_dir, exist_ok=True)
    tl = mix.timeline()
    ids = args or [s['id'] for s in tl['segments']]
    rows, loud = [], []
    for sid in ids:
        path = os.path.join(mix.OUT, sid + '.wav')
        y = read(path)
        c = mix.build(sid, tl)
        I, tp = ebur(path)
        loud.append(I)
        tail = np.abs(y[-int(0.1 * SR):]).max()
        tail_db = '-inf' if tail == 0 else f'{20 * np.log10(tail):.0f}'
        dc = np.abs(y.mean(axis=0)).max()
        # a click is a sample step far larger than the steps around it
        d = np.abs(np.diff(y, axis=0)).max(axis=1)
        local = np.sqrt(np.maximum(uniform_filter1d(d ** 2, 960), 0)) + 1e-4
        clicks = int(((d > 0.25) & (d > 14 * local)).sum())
        corr = np.corrcoef(y[:, 0], y[:, 1])[0, 1]
        mono = 10 * np.log10((y.mean(axis=1) ** 2).mean() / (y ** 2).mean())
        spec = np.abs(np.fft.rfft(y.mean(axis=1))) ** 2
        fr = np.fft.rfftfreq(len(y), 1 / SR)
        band = lambda a, b: 10 * np.log10(spec[(fr >= a) & (fr < b)].sum() / spec.sum() + 1e-12)
        head_room = 20 * np.log10(np.abs(y).max() + 1e-12)
        rows.append(f'{sid}  {len(y) / SR:6.2f}s  {I:6.1f} LUFS  TP {tp:5.1f}  peak {head_room:5.1f}  last100ms {tail_db:>4} dB  '
                    f'DC {dc:.5f}  maxstep {d.max():.2f} clicks {clicks}  L/R corr {corr:.2f}  mono {mono:+.1f} dB  '
                    f'<60Hz {band(0, 60):.0f}  120-400 {band(120, 400):.0f}  >8k {band(8000, 24000):.0f} dB')

        print(f'--- {sid} onsets (isolated effect minus cue frame, ms; "mix" = strongest attack in the finished file)')
        line, worst = [], 0.0
        for name, frame, cue in c.cues:
            soft = name.split(':')[0] in SOFT or name.startswith('label')
            off = onset(cue, frame / c.fps, soft)
            if off is None:
                line.append(f'{name}@{frame}:NONE')
                continue
            text = f'{name}@{frame}:{off * 1000:+.0f}'
            worst = max(worst, abs(off))
            if name.startswith('drop:') or name in ('door_bang', 'boot_drop', 'ball_kick', 'bag_thump', 'tape_stop', 'plug_click',
                                                   'lamp_click', 'net_big', 'net', 'clap'):
                m, rise = mix_attack(y, frame / c.fps)
                text += f'(mix {m * 1000:+.0f}, {rise:.0f}dB)'
            if abs(off) > 0.02:
                text += ' !!'
            line.append(text)
        print('  ' + '  '.join(line))
        print(f'  worst isolated offset {worst * 1000:.0f} ms')
        notes, bad = music.check_notes(c)
        print(f'  melody notes {len(notes)}; chord {sum(" chord " in n for n in notes)}, colour {sum(" colour " in n for n in notes)};'
              f' problems: {bad or "none"}')
        if os.environ.get('NOTES'):
            print('  ' + '\n  '.join(notes))
        if spec_dir:
            spectrogram(y.mean(axis=1), os.path.join(spec_dir, f'mix_{sid}.png'), f'{sid} final mix')
            for tag, what in SPEC.items():
                if what and what[0] == sid:
                    name = what[1]
                    found = [(f, cue) for n, f, cue in c.cues if n == name]
                    if found:
                        f, cue = found[0]
                        i = int(max(0, f / c.fps - 0.18) * SR)
                        spectrogram(cue[i:i + int((what[2] + 0.18) * SR)].astype(float), os.path.join(spec_dir, tag + '.png'),
                                    f'{sid} {name} (isolated, cue at 0.18 s)')
    if spec_dir:
        from instruments import note
        spectrogram(np.array(note('dombra', 67, 1.2, 0)), os.path.join(spec_dir, 'pluck.png'), 'dombra pluck G4', fmax=8000)
    print('\n' + '\n'.join(rows))
    print(f'loudness spread {max(loud) - min(loud):.2f} LU')


if __name__ == '__main__':
    main()

#!/usr/bin/env python3
"""Rendered frames + sound -> one H.264/AAC clip per slide that plays the action once and then lives on for minutes, plus its poster.

  python3 tools/encode.py all            (or: s01 s02 ...)      [--crf 26] [--tail 600] [--root out/test] [--silent]

Reads  <root>/frames/<seg>/%05d.jpg : A pictures of the action, then L pictures of the living loop (src/timeline.json)
       <root>/audio/<seg>.wav       : 48 kHz stereo, the action's sound (A / fps s), then exactly ONE period of the loop's sound (tail_samples below), seamless end to start
       fps is the segment's own "fps" in the timeline, else 30 (only s00, the logo film, has 60)
Writes <root>/clips/<seg>.mp4 and <root>/clips/<seg>_poster.jpg
       <root>/spare/<seg>_1.mp4, <seg>_2.mp4 and <seg>_2_poster.jpg : two ordinary videos for the spare deck: the action once; the living loop twice, to be repeated by the player
"""
import argparse
import json
import math
import os
import subprocess
import sys
import tempfile
import wave
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import numpy as np
from PIL import Image

sys.path.insert(0, str(Path(__file__).resolve().parent))
import mp4loop  # noqa: E402

PROJ = Path(__file__).resolve().parent.parent
FPS, W, H, RATE = 30, 1920, 1080, 48000
SWS = "flags=accurate_rnd+full_chroma_int+full_chroma_inp"
AAC = 1024                                   # samples in one AAC packet


class Fail(Exception):
    pass


def run(cmd):
    p = subprocess.run([str(c) for c in cmd], capture_output=True)
    if p.returncode:
        raise Fail(f"{cmd[0]} failed:\n{p.stderr.decode(errors='replace')[-3000:]}")
    return p.stdout


def timeline():
    t = json.loads((PROJ / "src/timeline.json").read_text(encoding="utf-8"))
    assert t["fps"] == FPS and t["w"] == W and t["h"] == H, "timeline fps/size changed"
    return t


def tail_samples(loop, fps=FPS):
    """Length of the loop's sound: the shortest time over 15 s that is a whole number of picture loops AND of AAC packets (so both repeat for ever, in step)."""
    n = loop * RATE // fps
    k = 1
    while (n * k) % AAC or n * k < 15 * RATE:
        k += 1
    return n * k


def decode_frame(mp4, n, fps=FPS):
    """Frame n of a clip as an RGB array, converted as a player honouring the bt709/limited tags would."""
    at = ["-ss", f"{max(0, n / fps - 0.001):.6f}"] if n > 60 else []
    pick = "eq(n\\,0)" if n > 60 else rf"eq(n\,{n})"
    raw = run(["ffmpeg", "-v", "error", *at, "-i", mp4, "-vf",
               rf"select={pick},scale=in_color_matrix=bt709:in_range=tv:{SWS},format=rgb24",
               "-frames:v", "1", "-f", "rawvideo", "-"])
    if len(raw) != W * H * 3:
        raise Fail(f"could not decode frame {n} of {mp4}")
    return np.frombuffer(raw, np.uint8).reshape(H, W, 3)


def colour_diff(a, b):
    """(mean abs difference, mean abs difference of 8x8 block averages, largest per-channel mean shift)."""
    a, b = a.astype(np.float32), b.astype(np.float32)
    small = lambda x: x.reshape(H // 8, 8, W // 8, 8, 3).mean((1, 3))
    return (float(np.abs(a - b).mean()), float(np.abs(small(a) - small(b)).mean()),
            float(np.abs((a - b).mean((0, 1))).max()))


def probe(mp4):
    return json.loads(run(["ffprobe", "-v", "error", "-show_streams", "-show_format", "-of", "json", mp4]))


def read_wav(path, action, loop, fps=FPS):
    with wave.open(str(path)) as w:
        if (w.getframerate(), w.getnchannels(), w.getsampwidth()) != (RATE, 2, 2):
            raise Fail(f"{path}: want 48 kHz stereo 16 bit")
        x = np.frombuffer(w.readframes(w.getnframes()), np.int16).reshape(-1, 2)
    want = action * RATE // fps + tail_samples(loop, fps)
    if len(x) != want:
        raise Fail(f"{path}: {len(x)} samples, want {want} (action {action * RATE // fps} + one loop {tail_samples(loop, fps)})")
    return x


RAIN = {"s01", "s02", "s10", "s11", "s12"}                          # rain and glitter over the whole picture: they hide more, and cost most
CRF = {"s00": 18, **dict.fromkeys(RAIN, 28)}                         # s00: flat colours and faint dust, cheap and fragile; the others 26
ZONES = {"s01": ":zones=0,34,b=5"}                             # the first 35 pictures carry the logo's hard white edges, crf 28 rings round them


def level(fps):
    return 42 if fps > 30 else 41                                    # H.264 level x 10: 1080p60 needs 4.2


def encode(seg, root, crf, tail, silent):
    sid, A, L, fps = seg["id"], seg["A"], seg["L"], seg.get("fps", FPS)
    frames, fdir, wav = A + L, root / "frames" / sid, root / "audio" / f"{sid}.wav"
    missing = [i for i in range(frames) if not (fdir / f"{i:05d}.jpg").is_file() or (fdir / f"{i:05d}.jpg").stat().st_size == 0]
    if missing:
        raise Fail(f"{sid}: {len(missing)} of {frames} frames missing in {fdir} (first: {missing[0]:05d}.jpg)")
    have = len(list(fdir.glob("*.jpg")))
    if have != frames:
        raise Fail(f"{sid}: {have} jpg files in {fdir}, timeline says {frames}")
    with Image.open(fdir / "00000.jpg") as im:
        if im.size != (W, H):
            raise Fail(f"{sid}: frames are {im.size}, expected {W}x{H}")
    if silent and not wav.is_file():
        x = np.zeros((A * RATE // fps + tail_samples(L, fps), 2), np.int16)
    elif wav.is_file():
        x = read_wav(wav, A, L, fps)
    else:
        raise Fail(f"{sid}: no audio {wav}")

    clips = root / "clips"
    clips.mkdir(parents=True, exist_ok=True)
    mp4, poster = clips / f"{sid}.mp4", clips / f"{sid}_poster.jpg"
    period = tail_samples(L, fps) // AAC
    start = math.ceil(A * RATE / fps / AAC) + 3                        # first packet that lies wholly in the loop's sound
    with tempfile.TemporaryDirectory(dir=clips) as tmp:
        tmp = Path(tmp)
        cut = A * RATE // fps
        long = np.concatenate([x, x[cut:cut + 12 * AAC]])              # the loop runs on a little, so that its last packet already hears its beginning
        with wave.open(str(tmp / "a.wav"), "wb") as w:
            w.setnchannels(2), w.setsampwidth(2), w.setframerate(RATE)
            w.writeframes(long.tobytes())
        # JPEG is full-range BT.601 YCbCr: go through RGB so the matrix is really converted to limited BT.709.
        vf = (f"scale=in_color_matrix=bt601:in_range=pc:{SWS},format=gbrp,"
              f"scale=out_color_matrix=bt709:out_range=tv:{SWS},format=yuv420p,"
              "setparams=range=tv:color_primaries=bt709:color_trc=bt709:colorspace=bt709")
        video = ["ffmpeg", "-v", "error", "-y",
                 "-framerate", fps, "-start_number", 0, "-i", fdir / "%05d.jpg", "-vf", vf,
                 "-c:v", "libx264", "-profile:v", "high", "-level:v", f"{level(fps) / 10}", "-refs", 4, "-preset", "slow", "-crf", crf, "-pix_fmt", "yuv420p",
                 "-r", fps, "-fps_mode", "cfr", "-g", 250, "-keyint_min", 12,
                 "-force_key_frames", f"expr:eq(n,0)+eq(n,{A})", "-forced-idr", 1,
                 "-x264-params", "open-gop=0:aq-mode=3:aq-strength=0.8:psy-rd=0.4,0" + ZONES.get(sid, ""), "-maxrate", "20M", "-bufsize", "30M",
                 "-color_range", "tv", "-color_primaries", "bt709", "-color_trc", "bt709", "-colorspace", "bt709",
                 "-frames:v", frames, tmp / "v.mp4"]
        sound = ["ffmpeg", "-v", "error", "-y", "-i", tmp / "a.wav", "-c:a", "aac", "-b:a", "160k", "-ar", RATE, "-ac", 2, tmp / "a.m4a"]
        with ThreadPoolExecutor(2) as pool:
            list(pool.map(run, (video, sound)))
        run(["ffmpeg", "-v", "error", "-y", "-i", tmp / "v.mp4", "-i", tmp / "a.m4a", "-map", "0:v", "-map", "1:a", "-c", "copy", "-movflags", "+faststart", tmp / "one.mp4"])
        info = mp4loop.repeat(tmp / "one.mp4", tmp / "long.mp4", A, L, tail, fps, start, period)
        check(sid, tmp / "one.mp4", tmp / "long.mp4", fdir, A, L, info, fps)
        os.replace(tmp / "long.mp4", mp4)
        spare(tmp, x, root / "spare", sid, A, L, fps)
    Image.fromarray(decode_frame(mp4, 0, fps)).save(poster, quality=95, subsampling=0)
    print(f"{sid}: {A / fps:.1f} s + {L / fps:.1f} s x {info['cycles']} = {info['seconds'] / 60:.1f} min, {mp4.stat().st_size / 1e6:.2f} MB "
          f"(index {info['index'] / 1e3:.0f} kB)  diff/255 pixel {info['worst'][0]:.2f} block {info['worst'][1]:.2f} shift {info['worst'][2]:.2f}", flush=True)


def spare(tmp, x, out, sid, A, L, fps):
    """Two ordinary videos cut out of v.mp4 without re-encoding: the action, and the living loop twice for the player to repeat."""
    cut, n, N = A * RATE // fps, 2 * L * RATE // fps, RATE * 7 // 10
    once, p = x[:cut].astype(np.float32), x[cut:].astype(np.float32)
    ramp = np.linspace(0, 1, RATE // 100, dtype=np.float32)[:, None]       # no click if the player leaves a gap after the action
    once[:len(ramp)] *= ramp
    once[-len(ramp):] *= ramp[::-1]
    twice = p[np.arange(n) % len(p)]
    if n != len(p):                      # end as the whole period ends, so that the last sample leads into the first
        t = np.arange(N, dtype=np.float32)[:, None] * (np.pi / 2 / N)
        twice[-N:] = twice[-N:] * np.cos(t) + p[-N:] * np.sin(t)
    # the forced IDR at picture A and the closed GOPs let the stream be split there as it is: s0 = action, s1 = loop
    run(["ffmpeg", "-v", "error", "-y", "-i", tmp / "v.mp4", "-c", "copy", "-f", "segment", "-segment_frames", A, "-reset_timestamps", 1, tmp / "s%d.mp4"])
    (tmp / "twice.txt").write_text("file 's1.mp4'\n" * 2)
    pictures = lambda f: framemd5(["-i", f])
    source = pictures(tmp / "v.mp4")
    out.mkdir(parents=True, exist_ok=True)
    for k, video, sound, want in ((1, ["-i", tmp / "s0.mp4"], once, source[:A]),
                                  (2, ["-f", "concat", "-i", tmp / "twice.txt"], twice, source[A:] * 2)):
        mp4, wav = tmp / f"{sid}_{k}.mp4", tmp / f"{k}.wav"
        with wave.open(str(wav), "wb") as w:
            w.setnchannels(2), w.setsampwidth(2), w.setframerate(RATE)
            w.writeframes(np.clip(np.round(sound), -32768, 32767).astype(np.int16).tobytes())
        run(["ffmpeg", "-v", "error", "-y", *video, "-i", wav, "-map", "0:v", "-map", "1:a", "-c:v", "copy",
             "-c:a", "aac", "-b:a", "160k", "-ar", RATE, "-ac", 2, "-movflags", "+faststart", mp4])
        v = next(s for s in probe(mp4)["streams"] if s["codec_type"] == "video")
        tags = {"nb_frames": str(len(want)), "avg_frame_rate": f"{fps}/1", "color_range": "tv",
                "color_space": "bt709", "color_transfer": "bt709", "color_primaries": "bt709"}
        bad = {key: (v.get(key), val) for key, val in tags.items() if v.get(key) != val}
        if bad or len(want) != (A if k == 1 else 2 * L):
            raise Fail(f"{sid}: spare video {k}: unexpected stream properties (got, want): {bad}, {len(want)} pictures")
        if pictures(mp4) != want:
            raise Fail(f"{sid}: spare video {k} does not show the same pictures as the source")
    Image.fromarray(decode_frame(tmp / f"{sid}_2.mp4", 0, fps)).save(out / f"{sid}_2_poster.jpg", quality=95, subsampling=0)
    for k in (1, 2):
        os.replace(tmp / f"{sid}_{k}.mp4", out / f"{sid}_{k}.mp4")


def framemd5(source):
    """One checksum per decoded picture; a single complaint of the decoder (picture or sound) is a failure."""
    p = subprocess.run(["ffmpeg", "-v", "warning", "-xerror", *map(str, source), "-map", "0:v", "-f", "framemd5", "-",
                        "-map", "0:a?", "-f", "null", "-"], capture_output=True, text=True)
    if p.returncode or p.stderr.strip():
        raise Fail(f"{source[-1]}: decoder complains: {p.stderr[-600:]}")
    return [l.split(",")[-1].strip() for l in p.stdout.splitlines() if not l.startswith("#")]


def check(sid, one, mp4, fdir, A, L, info, fps):
    total = info["pictures"]
    st = {s["codec_type"]: s for s in probe(mp4)["streams"]}
    v, a = st["video"], st["audio"]
    want = {"codec_name": "h264", "profile": "High", "level": level(fps), "pix_fmt": "yuv420p", "color_range": "tv",
            "color_space": "bt709", "color_transfer": "bt709", "color_primaries": "bt709",
            "r_frame_rate": f"{fps}/1", "avg_frame_rate": f"{fps}/1", "nb_frames": str(total)}
    bad = {k: (v.get(k), x) for k, x in want.items() if v.get(k) != x}
    if bad:
        raise Fail(f"{sid}: unexpected video stream properties (got, want): {bad}")
    if (a["codec_name"], a["sample_rate"], a["channels"]) != ("aac", "48000", 2):
        raise Fail(f"{sid}: unexpected audio stream {a['codec_name']} {a['sample_rate']} {a['channels']}")
    if abs(float(v["duration"]) - info["seconds"]) > 0.05 or abs(float(a["duration"]) - info["seconds"]) > 0.05:
        raise Fail(f"{sid}: durations {v['duration']} / {a['duration']}, want {info['seconds']}")
    # the loop's second and last pass must be the very same pictures as the first
    raw = lambda f, at, n: run(["ffmpeg", "-v", "error", "-xerror", "-ss", f"{max(0, at / fps - 0.001):.6f}", "-i", f, "-an", "-frames:v", n, "-f", "framemd5", "-"]).decode()
    sums = lambda f, at, n: [l.split(",")[-1].strip() for l in raw(f, at, n).splitlines() if not l.startswith("#")]
    first = sums(one, A, L)
    if len(first) != L:
        raise Fail(f"{sid}: the loop decodes to {len(first)} pictures, want {L}")
    for k in {1, info["cycles"] - 1}:
        if sums(mp4, A + k * L, L) != first:
            raise Fail(f"{sid}: pass {k + 1} of the loop is not the same as the first")
    # and one uninterrupted decode across two seams, picture and sound, without a single complaint
    p = subprocess.run(["ffmpeg", "-v", "warning", "-xerror", "-i", str(mp4), "-t", f"{(A + 2.2 * L) / fps:.3f}", "-f", "null", "-"], capture_output=True, text=True)
    if p.returncode or p.stderr.strip():
        raise Fail(f"{sid}: decoder complains: {p.stderr[-600:]}")
    worst = [0.0, 0.0, 0.0]
    for n in sorted({0, A // 2, A - 1, A, A + L - 1}):
        src = np.asarray(Image.open(fdir / f"{n:05d}.jpg").convert("RGB"))
        worst = [max(x, y) for x, y in zip(worst, colour_diff(decode_frame(mp4, n, fps), src))]
    # Block averages and channel means isolate a colour shift from ordinary compression noise.
    if worst[1] >= 2.5 or worst[2] >= 2:
        raise Fail(f"{sid}: colours shifted: block diff {worst[1]:.2f}, channel shift {worst[2]:.2f}")
    info["worst"] = worst


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("segments", nargs="+", help="segment ids, or 'all'")
    ap.add_argument("--root", default=str(PROJ / "out"), help="folder holding frames/ and audio/ (default: out)")
    ap.add_argument("--crf", type=float, help="one quality for all (default: 26, the rain scenes 28, the logo film 18; no difference to be seen at full size)")
    ap.add_argument("--tail", type=float, default=600, help="seconds the loop goes on after the action")
    ap.add_argument("--silent", action="store_true", help="no wav: silence")
    args = ap.parse_args()
    segs = {s["id"]: s for s in timeline()["segments"]}
    want = list(segs) if "all" in args.segments else args.segments
    unknown = [s for s in want if s not in segs]
    if unknown:
        sys.exit(f"unknown segment(s): {', '.join(unknown)}")
    root, failed = Path(args.root).resolve(), []
    for s in want:
        try:
            encode(segs[s], root, args.crf or CRF.get(s, 26), args.tail, args.silent)
        except (Fail, ValueError) as e:
            print(f"FAILED {e}", file=sys.stderr, flush=True)
            failed.append(s)
    if failed:
        sys.exit(f"encode failed for: {', '.join(failed)}")


if __name__ == "__main__":
    main()

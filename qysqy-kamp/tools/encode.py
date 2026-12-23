#!/usr/bin/env python3
"""Encode rendered frames + audio into one H.264/AAC clip per segment, plus its poster.

  python3 tools/encode.py all            (or: s01 s02 ...)
  python3 tools/encode.py --root out/test all

Reads  <root>/frames/<seg>/%05d.jpg and <root>/audio/<seg>.wav
Writes <root>/clips/<seg>.mp4 and <root>/clips/<seg>_poster.jpg
"""
import argparse
import io
import json
import math
import os
import subprocess
import sys
import wave
from pathlib import Path

import numpy as np
from PIL import Image

PROJ = Path(__file__).resolve().parent.parent
FPS, W, H = 30, 1920, 1080
SWS = "flags=accurate_rnd+full_chroma_int+full_chroma_inp"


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


def decode_frame(mp4, n):
    """Frame n of a clip as an RGB array, converted as a player honouring the bt709/limited tags would."""
    raw = run(["ffmpeg", "-v", "error", "-i", mp4, "-vf",
               rf"select=eq(n\,{n}),scale=in_color_matrix=bt709:in_range=tv:{SWS},format=rgb24",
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
    out = run(["ffprobe", "-v", "error", "-show_streams", "-show_format", "-of", "json", mp4])
    return json.loads(out)


def encode(seg, frames, root, crf):
    fdir, wav = root / "frames" / seg, root / "audio" / f"{seg}.wav"
    missing = [i for i in range(frames)
               if not (fdir / f"{i:05d}.jpg").is_file() or (fdir / f"{i:05d}.jpg").stat().st_size == 0]
    if missing:
        raise Fail(f"{seg}: {len(missing)} of {frames} frames missing in {fdir} (first: {missing[0]:05d}.jpg)")
    have = len(list(fdir.glob("*.jpg")))
    if have != frames:
        raise Fail(f"{seg}: {have} jpg files in {fdir}, timeline says {frames}")
    with Image.open(fdir / "00000.jpg") as im:
        if im.size != (W, H):
            raise Fail(f"{seg}: frames are {im.size}, expected {W}x{H}")
    if not wav.is_file():
        raise Fail(f"{seg}: no audio {wav}")
    with wave.open(str(wav)) as w:
        adur = w.getnframes() / w.getframerate()
    if adur < frames / FPS - 1e-3:
        raise Fail(f"{seg}: audio ({adur:.3f} s) is shorter than the picture ({frames / FPS:.3f} s)")
    total = max(frames, math.ceil(adur * FPS - 1e-6))

    clips = root / "clips"
    clips.mkdir(parents=True, exist_ok=True)
    mp4, tmp = clips / f"{seg}.mp4", clips / f"{seg}.tmp.mp4"
    # JPEG is full-range BT.601 YCbCr: go through RGB so the matrix is really converted to limited BT.709.
    vf = (f"scale=in_color_matrix=bt601:in_range=pc:{SWS},format=gbrp,"
          f"scale=out_color_matrix=bt709:out_range=tv:{SWS},format=yuv420p,"
          "setparams=range=tv:color_primaries=bt709:color_trc=bt709:colorspace=bt709,"
          f"tpad=stop={total - frames}:stop_mode=clone")
    run(["ffmpeg", "-v", "error", "-y",
         "-framerate", FPS, "-start_number", 0, "-i", fdir / "%05d.jpg", "-i", wav,
         "-map", "0:v", "-map", "1:a", "-vf", vf, "-af", "aresample=48000,apad",
         "-c:v", "libx264", "-profile:v", "high", "-level:v", "4.1", "-refs", 4, "-preset", "slow", "-crf", crf, "-pix_fmt", "yuv420p",
         "-r", FPS, "-fps_mode", "cfr", "-g", FPS, "-keyint_min", FPS,
         "-x264-params", "scenecut=0:open-gop=0",
         "-color_range", "tv", "-color_primaries", "bt709", "-color_trc", "bt709", "-colorspace", "bt709",
         "-c:a", "aac", "-b:a", "192k", "-ar", 48000, "-ac", 2,
         "-frames:v", total, "-t", f"{total / FPS:.6f}", "-movflags", "+faststart", tmp])

    st = {s["codec_type"]: s for s in probe(tmp)["streams"]}
    v, a = st["video"], st["audio"]
    want = {"codec_name": "h264", "profile": "High", "level": 41, "pix_fmt": "yuv420p", "color_range": "tv",
            "color_space": "bt709", "color_transfer": "bt709", "color_primaries": "bt709",
            "r_frame_rate": "30/1", "avg_frame_rate": "30/1", "nb_frames": str(total)}
    bad = {k: (v.get(k), x) for k, x in want.items() if v.get(k) != x}
    if bad:
        raise Fail(f"{seg}: unexpected video stream properties (got, want): {bad}")
    if (a["codec_name"], a["sample_rate"], a["channels"]) != ("aac", "48000", 2):
        raise Fail(f"{seg}: unexpected audio stream {a['codec_name']} {a['sample_rate']} {a['channels']}")
    first = run(["ffprobe", "-v", "error", "-select_streams", "v", "-read_intervals", "%+#1",
                 "-show_entries", "packet=pts,flags", "-of", "csv=p=0", tmp]).decode().split()[0]
    pts, flags = first.split(",")[:2]
    if int(pts) != 0 or "K" not in flags:
        raise Fail(f"{seg}: first video packet is pts={pts} flags={flags}, want pts 0 keyframe")

    worst = [0.0, 0.0, 0.0]
    for n in sorted({0, frames // 2, frames - 1}):
        src = np.asarray(Image.open(fdir / f"{n:05d}.jpg").convert("RGB"))
        d = colour_diff(decode_frame(tmp, n), src)
        worst = [max(x, y) for x, y in zip(worst, d)]
    # Block averages and channel means isolate a colour shift from ordinary compression noise.
    if worst[1] >= 2 or worst[2] >= 2:
        raise Fail(f"{seg}: colours shifted: block diff {worst[1]:.2f}, channel shift {worst[2]:.2f} (limit 2)")
    os.replace(tmp, mp4)

    Image.fromarray(decode_frame(mp4, 0)).save(clips / f"{seg}_poster.jpg", quality=95, subsampling=0)
    note = "  WARNING: per-pixel diff >= 2 (compression noise)" if worst[0] >= 2 else ""
    print(f"{seg}: {frames}+{total - frames} frames, {total / FPS:.2f} s, {mp4.stat().st_size / 1e6:.2f} MB, "
          f"diff/255 pixel {worst[0]:.2f} block {worst[1]:.2f} shift {worst[2]:.2f}{note}", flush=True)


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("segments", nargs="+", help="segment ids, or 'all'")
    ap.add_argument("--root", default=str(PROJ / "out"), help="folder holding frames/ and audio/ (default: out)")
    ap.add_argument("--crf", type=int, default=19)
    args = ap.parse_args()
    segs = {s["id"]: s["frames"] for s in timeline()["segments"]}
    want = list(segs) if "all" in args.segments else args.segments
    unknown = [s for s in want if s not in segs]
    if unknown:
        sys.exit(f"unknown segment(s): {', '.join(unknown)}")
    root, failed = Path(args.root).resolve(), []
    for s in want:
        try:
            encode(s, segs[s], root, args.crf)
        except Fail as e:
            print(f"FAILED {e}", file=sys.stderr, flush=True)
            failed.append(s)
    if failed:
        sys.exit(f"encode failed for: {', '.join(failed)}")


if __name__ == "__main__":
    main()

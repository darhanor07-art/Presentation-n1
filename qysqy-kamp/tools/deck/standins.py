#!/usr/bin/env python3
"""Stand-in frames and audio (coloured clips with a big frame counter) to test encode.py and build_pptx.py.

  python3 tools/deck/standins.py [ROOT]     (default: out/test)
"""
import shutil
import sys
import wave
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFont

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from encode import FPS, H, PROJ, W, timeline  # noqa: E402

COLOURS = ["#1E8C8A", "#FFB52E", "#DB6A50", "#45AEE6", "#7A5538", "#E8A33C", "#1B1222", "#FFF4E0", "#3A2F6B",
           "#2E7D32", "#C2185B"]


def main():
    root = Path(sys.argv[1] if len(sys.argv) > 1 else PROJ / "out/test").resolve()
    if root == (PROJ / "out").resolve():
        sys.exit("refusing to write stand-ins into out/")
    font = ImageFont.truetype("DejaVuSans-Bold.ttf", 300)
    (root / "audio").mkdir(parents=True, exist_ok=True)
    for i, seg in enumerate(timeline()["segments"]):
        d = root / "frames" / seg["id"]
        shutil.rmtree(d, ignore_errors=True)
        d.mkdir(parents=True)
        base = Image.new("RGB", (W, H), COLOURS[i % len(COLOURS)])
        draw = ImageDraw.Draw(base)
        for k, c in enumerate(["#FF0000", "#00FF00", "#0000FF", "#FFFFFF", "#000000", "#808080"]):
            draw.rectangle([k * 320, 880, k * 320 + 319, H], fill=c)  # colour patches catch matrix/range errors
        for n in range(seg["frames"]):
            im = base.copy()
            dr = ImageDraw.Draw(im)
            dr.text((W / 2, H / 2 - 80), f"{seg['id']} {n:04d}", font=font, anchor="mm", fill="white",
                    stroke_width=10, stroke_fill="black")
            im.save(d / f"{n:05d}.jpg", quality=95)
        dur = seg["frames"] / FPS + 1.6
        t = np.arange(int(dur * 48000)) / 48000
        tone = (0.15 * np.sin(2 * np.pi * (220 + 40 * i) * t) * np.minimum(1, (dur - t) * 2) * 32767).astype("<i2")
        with wave.open(str(root / "audio" / f"{seg['id']}.wav"), "wb") as w:
            w.setnchannels(2)
            w.setsampwidth(2)
            w.setframerate(48000)
            w.writeframes(np.repeat(tone, 2).tobytes())
        print(seg["id"], seg["frames"], "frames")


if __name__ == "__main__":
    main()

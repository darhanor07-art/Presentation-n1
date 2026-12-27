#!/usr/bin/env python3
"""A contact sheet with frame numbers.
   python3 tools/sheet.py [files or folders ...] [--from 0 --to 2172 --step 30] [--cols 6] [--width 270] [--out out/sheet.jpg]
   Without paths: out/frames. The number on a picture is the last group of digits in its file name."""
import argparse, os, re, sys
from PIL import Image, ImageDraw

ap = argparse.ArgumentParser()
ap.add_argument('paths', nargs='*', default=['out/frames'])
ap.add_argument('--from', dest='a', type=float, default=0)
ap.add_argument('--to', dest='b', type=float, default=1e9)
ap.add_argument('--step', type=int, default=1)
ap.add_argument('--cols', type=int, default=6)
ap.add_argument('--width', type=int, default=270)
ap.add_argument('--out', default='out/sheet.jpg')
o = ap.parse_args()

def number(f):
    m = re.findall(r'\d+(?:\.\d+)?', os.path.splitext(os.path.basename(f))[0])
    return float(m[-1]) if m else None

files = []
for p in o.paths:
    if os.path.isdir(p):
        files += sorted(os.path.join(p, f) for f in os.listdir(p) if f.lower().endswith(('.jpg', '.png')))
    else:
        files.append(p)
files = [f for f in files if number(f) is None or (o.a <= number(f) < o.b and (number(f) - o.a) % o.step == 0)]
if not files:
    sys.exit('no pictures')
with Image.open(files[0]) as im:
    w, h = o.width, round(o.width * im.height / im.width)
cols = min(o.cols, len(files))
sheet = Image.new('RGB', (w * cols, h * ((len(files) + cols - 1) // cols)), (20, 14, 28))
d = ImageDraw.Draw(sheet)
for i, f in enumerate(files):
    x, y = (i % cols) * w, (i // cols) * h
    with Image.open(f) as im:
        sheet.paste(im.convert('RGB').resize((w, h), Image.LANCZOS), (x, y))
    n = number(f)
    label = os.path.basename(f) if n is None else f'{n:g}'
    d.rectangle([x, y, x + 8 + 7 * len(label), y + 16], fill=(0, 0, 0))
    d.text((x + 4, y + 3), label, fill=(255, 255, 255))
os.makedirs(os.path.dirname(o.out) or '.', exist_ok=True)
sheet.save(o.out, quality=90)
print(os.path.abspath(o.out), f'({len(files)} pictures)')

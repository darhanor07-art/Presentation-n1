# python tools/montage.py out.jpg cols file1 file2 ... : a labelled contact sheet of the given stills
import sys, os
from PIL import Image, ImageDraw
out, cols, fs = sys.argv[1], int(sys.argv[2]), sys.argv[3:]
W, H = 360, 640; rows = (len(fs) + cols - 1) // cols
S = Image.new('RGB', (W * cols, (H + 24) * rows), (20, 20, 24)); d = ImageDraw.Draw(S)
for i, f in enumerate(fs):
    im = Image.open(f).convert('RGB').resize((W, H)); x, y = (i % cols) * W, (i // cols) * (H + 24)
    S.paste(im, (x, y + 24)); d.text((x + 6, y + 6), os.path.basename(f), fill=(240, 240, 240))
S.save(out, quality=85)

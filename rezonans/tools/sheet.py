# contact sheet: sheet.py out.jpg cols width file...
import sys
from PIL import Image, ImageDraw
out, cols, w = sys.argv[1], int(sys.argv[2]), int(sys.argv[3])
fs = sys.argv[4:]
ims = []
for f in fs:
    im = Image.open(f).convert('RGB'); h = round(im.height * w / im.width)
    im = im.resize((w, h), Image.LANCZOS); ims.append((f.split('/')[-1], im))
hh = max(i.height for _, i in ims) + 18
rows = (len(ims) + cols - 1) // cols
S = Image.new('RGB', (cols * w, rows * hh), (20, 20, 24)); d = ImageDraw.Draw(S)
for k, (n, im) in enumerate(ims):
    x, y = (k % cols) * w, (k // cols) * hh
    S.paste(im, (x, y + 18)); d.text((x + 4, y + 3), n, fill=(255, 255, 255))
S.save(out, quality=90)
print(S.size)

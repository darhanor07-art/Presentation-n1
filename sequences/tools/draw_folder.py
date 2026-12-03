"""folder.webp - kraft case folder with tab, sticking paper and paperclip, no text. papercut.Collage kraft texture. seed=81"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from drawkit import *

W, H = 1500, 1150
sc = Scene(W, H, seed=81, bg=OLD)
KR = '#B38E62'; KR2 = '#A6805A'
sc.glue([(120, 240), (480, 232), (520, 150), (800, 148), (840, 235), (1385, 245), (1380, 1050), (125, 1060)], KR2, 'kraft', torn=0.35)   # back panel + tab
sc.glue([(250, 215), (1250, 205), (1262, 900), (240, 910)], WHITE, 'paper', torn=0.5, angle=0.2)                                      # papers inside
sc.glue([(300, 190), (1180, 180), (1190, 880), (290, 890)], '#E7E2D8', 'paper', torn=0.5)
for k in range(7):
    sc.crayon([(360, 280 + k * 62), (1050 - (k % 3) * 90, 284 + k * 62)], 5, '#8B8680', 0.25)
sc.glue([(125, 400), (1380, 392), (1385, 1052), (130, 1062)], KR, 'kraft', torn=0.3)                                                 # front panel
# fold highlight along the front top
sc.crayon([(140, 410), (1370, 403)], 5, '#D4B88C', 0.7)
# label blank
sc.glue([(500, 560), (1000, 556), (1004, 760), (504, 766)], '#E9E2D2', 'paper', torn=0.35)
sc.crayon([(520, 575), (985, 572)], 3, '#B65255', 0.6); sc.crayon([(520, 750), (985, 746)], 3, '#B65255', 0.6)
# paperclip (steel line with double loops)
pts = []
def clip(x, y):
    P = [(x + 0, y + 0), (x + 0, y + 190), (x + 52, y + 235), (x + 104, y + 190), (x + 104, y + 40), (x + 62, y - 6),
         (x + 22, y + 40), (x + 22, y + 160)]
    return spline(P, 10)
sp = clip(1080, 330)
sc.crayon(sp, 15, '#4B4B4C', 0.95); sc.crayon(sp, 7, '#C9C7C4', 0.9)
cm = np.zeros((H, W), np.float32); cv2.polylines(cm, [np.array(sp, np.int32).reshape(-1, 1, 2)], False, 1.0, 17)
sc.cover = np.maximum(sc.cover, cm)
sc.export('folder.webp', long=1500, rim_px=6)
print('folder ok')

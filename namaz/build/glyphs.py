# -*- coding: utf-8 -*-
"""Alegreya Black әріптерінің контурын JSON-ға шығарады (3D қағаз әріптер үшін) және қаріптерді кеседі (subset).
Іске қосу: python3 namaz/build/glyphs.py <түпнұсқа ttf қалтасы>
"""
import json, os, sys
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer
from fontTools.pens.recordingPen import DecomposingRecordingPen
from fontTools import subset

SRC = sys.argv[1]; HERE = os.path.dirname(os.path.abspath(__file__)); OUT = os.path.join(os.path.dirname(HERE), "fonts")
CH = "АӘБВГҒДЕЖЗИЙКҚЛМНҢОӨПРСТУҰҮФХҺЦЧШЫІЭЮЯ0123456789×+"
f = instancer.instantiateVariableFont(TTFont(os.path.join(SRC, "Alegreya.ttf")), {"wght": 850})
gs, cm, upm = f.getGlyphSet(), f.getBestCmap(), f["head"].unitsPerEm
out = {}
for ch in CH:
    g = gs[cm[ord(ch)]]; p = DecomposingRecordingPen(gs); g.draw(p); cmds = []
    for op, a in p.value:
        r = lambda q: [round(q[0] / upm, 4), round(q[1] / upm, 4)]
        if op == "moveTo": cmds.append(["M", *r(a[0])])
        elif op == "lineTo": cmds.append(["L", *r(a[0])])
        elif op == "qCurveTo":
            pts = list(a)
            for i in range(len(pts) - 1):
                c, n = pts[i], pts[i + 1]; e = n if i == len(pts) - 2 else ((c[0] + n[0]) / 2, (c[1] + n[1]) / 2); cmds.append(["Q", *r(c), *r(e)])
        elif op == "curveTo": cmds.append(["C", *r(a[0]), *r(a[1]), *r(a[2])])
    out[ch] = {"w": round(g.width / upm, 4), "d": cmds}
json.dump(out, open(os.path.join(HERE, "glyphs.json"), "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
print("glyphs.json", len(out), os.path.getsize(os.path.join(HERE, "glyphs.json")))
# --- subset: кирилл + қазақ + латын + тыныс белгілер
U = list(range(0x20, 0x7F)) + list(range(0x400, 0x460)) + [ord(c) for c in "ӘәҒғҚқҢңӨөҰұҮүҺһІі«»—–…×→←·°’‘“”„№"]
for src, dst in (("Alegreya.ttf", "Alegreya.woff2"), ("AlegreyaI.ttf", "Alegreya-Italic.woff2"), ("ASans-Medium.ttf", "AlegreyaSans-Medium.woff2"), ("ASans-Bold.ttf", "AlegreyaSans-Bold.woff2"), ("ASans-ExtraBold.ttf", "AlegreyaSans-ExtraBold.woff2")):
    o = subset.Options(); o.flavor = "woff2"; o.layout_features = ["kern", "liga", "lnum", "pnum", "tnum", "mark", "mkmk", "ccmp", "locl"]; o.notdef_outline = True
    t = TTFont(os.path.join(SRC, src)); s = subset.Subsetter(o); s.populate(unicodes=U); s.subset(t); t.flavor = "woff2"; t.save(os.path.join(OUT, dst)); print(dst, os.path.getsize(os.path.join(OUT, dst)))

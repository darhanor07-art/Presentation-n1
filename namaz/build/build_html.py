# -*- coding: utf-8 -*-
"""Барлығын бір файлға жинау: namaz/index.html (интернетсіз ашылады). Іске қосу: python3 namaz/build/build_html.py"""
import base64, html, json, os, re, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); sys.path.insert(0, HERE)
import content
rd = lambda p: open(os.path.join(HERE, p), encoding="utf-8").read()
b64 = lambda p: base64.b64encode(open(os.path.join(ROOT, p), "rb").read()).decode()
FONTS = [("Alegreya", "400 900", "normal", "Alegreya.woff2"), ("Alegreya", "400 900", "italic", "Alegreya-Italic.woff2"), ("Alegreya Sans", "500", "normal", "AlegreyaSans-Medium.woff2"), ("Alegreya Sans", "700", "normal", "AlegreyaSans-Bold.woff2"), ("Alegreya Sans", "800", "normal", "AlegreyaSans-ExtraBold.woff2")]
SCRIPTS = ["core.js", "people.js", "set.js", "stage.js", "kit.js", "water.js", "scenes1.js", "scenes2.js", "scenes3.js", "scenes4.js", "scenes5.js", "deck.js"]
DESC = "Гүленнің «Ең ұлы ғибадат НАМАЗ» кітабының негізгі идеялары: қағаз 3D әлемдегі анимациялық презентация, 16:9"

def build(out=os.path.join(ROOT, "index.html")):
    faces = "".join(f'@font-face{{font-family:"{n}";font-weight:{w};font-style:{s};font-display:block;src:url(data:font/woff2;base64,{b64("fonts/" + f)}) format("woff2")}}\n' for n, w, s, f in FONTS)
    secs = "\n".join(f'<section class="slide {s["theme"]}" id="s-{s["id"]}">\n  ' + "\n  ".join(s["body"]) + "\n</section>" for s in content.S)
    notes = json.dumps([{"t": s["title"], "d": s["time"], "n": [re.sub(r"\[([^\]]+)\]", r"<i>[\1]</i>", p) for p in s["notes"]]} for s in content.S], ensure_ascii=False).replace("</", "<\\/")
    js = lambda t: t.replace("</script", "<\\/script")
    scr = "\n".join(f"<script>\n{js(rd(p))}\n</script>" for p in SCRIPTS if os.path.exists(os.path.join(HERE, p)))
    doc = f"""<!DOCTYPE html>
<html lang="kk">
<head>
<meta charset="utf-8">
<title>Намаз – ең ұлы ғибадат</title>
<meta name="claude:search" content="{html.escape(DESC)}">
<meta name="description" content="{html.escape(DESC)}">
<meta name="viewport" content="width=device-width, initial-scale=1">
<style>
{faces}{rd("deck.css")}
</style>
</head>
<body>
<div id="deckStage">
<canvas id="gl"></canvas>
{secs}
<svg id="hud" viewBox="0 0 128 74" aria-hidden="true"><path class="bk" d="M6 68H118V20H98V31H76V42H54V53H32V64H10"/><path d="M6 68H10V64H32V53H54V42H76V31H98V20H120"/><circle r="7"/></svg>
<div id="notes" aria-live="polite"></div>
<div id="toast" role="status"></div>
<div id="loader">Кітап ашылып жатыр…</div>
</div>
<script id="notes-data" type="application/json">{notes}</script>
<script>{js(rd("vendor/three.min.js"))}</script>
<script>window.GLYPHS={rd("glyphs.json")}</script>
{scr}
</body>
</html>
"""
    open(out, "w", encoding="utf-8").write(doc); print(out, round(len(doc.encode()) / 1e6, 2), "MB", len(content.S), "слайд")

if __name__ == "__main__": build(*sys.argv[1:])

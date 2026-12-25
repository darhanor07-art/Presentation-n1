#!/usr/bin/env python3
"""The PDF version of the deck: a still per slide, and the checklist as real form fields that can be edited.

  node tools/pdf_stills.mjs                   first: the pictures, out/pdf/p01.jpg ...
  python3 tools/build_pdf.py                  build out/Кампқа қалай дайындаламыз.pdf
  python3 tools/build_pdf.py --check [FILE]   verify it
  python3 tools/build_pdf.py [--pages DIR] [--out FILE]

Needs: pip install pypdf pillow fonttools brotli      and for the typing test: pip install pypdfium2
Reads the pictures, src/timeline.json (the checklist, the page titles), src/pdf_pages.json and public/fonts.
"""
import argparse
import io
import json
import sys
import tempfile
from pathlib import Path

from fontTools import merge
from fontTools.ttLib import TTFont
from PIL import Image
from pypdf import PdfReader, PdfWriter
from pypdf.generic import (ArrayObject, BooleanObject, ContentStream, DictionaryObject, EncodedStreamObject,
                           FloatObject, NameObject, NumberObject, StreamObject, TextStringObject)

PROJ = Path(__file__).resolve().parent.parent
FILENAME = "Кампқа қалай дайындаламыз.pdf"
TITLE = "Кампқа қалай дайындаламыз?"
LIST_TITLE = "Өзіңмен бірге ал"
LANG = "kk-KZ"
PAGE_W, PAGE_H = 960, 540                     # points; one point = two pixels of a 1920x1080 page
MIN_PX = (2560, 1440)
MAX_MB = 20

# Chrome's PDF engine (PDFium) goes on using an embedded font for typed Cyrillic only when the font's RESOURCE name
# (in /DA and /DR) is Wingdings, Wingdings2, Wingdings3 or Webdings: it then treats it as a symbol font and asks it for
# every character. Under any other name the typed Kazakh letters vanish. The /BaseFont names stay the true ones.
INTER, OSWALD, DINGBATS = "Wingdings", "Wingdings2", "ZaDb"
FONTS = {INTER: ("inter", 600, "Inter-SemiBold", 120), OSWALD: ("oswald", 700, "Oswald-Bold", 150)}

INK = (0x1B / 255, 0x12 / 255, 0x22 / 255)
AMBER = (0xFF / 255, 0xB5 / 255, 0x2E / 255)
TEAL = (0x1E / 255, 0x8C / 255, 0x8A / 255)
DOTS = (0xC2 / 255, 0xAD / 255, 0x84 / 255)

# Page 10, in pixels of a 1920x1080 page, y down. The sheet is painted in the still.
SHEET = (444, 44, 1884, 1036)
COLUMNS = [(490, 396, [0]), (922, 440, [1, 2]), (1398, 440, [3, 4])]        # x, width, sections
SECTION_Y = [180, 594]
TITLE_BOX = (490, 48, 1838, 158)
ROW, BOX = 46, 28

KAZAKH = "аәбвгғдеёжзийкқлмнңоөпрстуұүфхһцчшщъыіьэюя"
RUSSIAN = "абвгдеёжзийклмнопрстуфхцчшщъыьэюя"
LATIN = "abcdefghijklmnopqrstuvwxyz"
ALPHABET = sorted(set(KAZAKH + KAZAKH.upper() + RUSSIAN + RUSSIAN.upper() + LATIN + LATIN.upper()
                      + "0123456789" + " .,:;!?-–—()\"'«»/+%=№…"))

N, F, I = NameObject, FloatObject, NumberObject


def arr(*items):
    return ArrayObject(list(items))


def nums(*values):
    return arr(*[F(round(v, 3)) for v in values])


def pdict(**kv):
    return DictionaryObject({N("/" + k): v for k, v in kv.items()})


def rgb(c):
    return " ".join(f"{v:.3f}" for v in c)


def load(name):
    return json.loads((PROJ / "src" / name).read_text(encoding="utf-8"))


def film():
    """(segments by id, pages, the checklist's sections)"""
    segs = {s["id"]: s for s in load("timeline.json")["segments"]}
    pages = load("pdf_pages.json")["pages"]
    secs = next(c for c in segs["s10"]["caps"] if c["kind"] == "checklist")["sections"]
    return segs, pages, secs


def list_fields():
    """The list of page 10 in reading order: a dict per field (rect in pixels), and the tick rows."""
    _, pages, secs = film()
    blank = next(p for p in pages if "blankRows" in p)["blankRows"]
    fields = [dict(name="title", kind="title", text=LIST_TITLE, tip="Тізімнің аты", rect=TITLE_BOX,
                   font=OSWALD, px=72, q=1)]
    rows = []
    for x, w, ids in COLUMNS:
        for y0, s in zip(SECTION_Y, ids):
            sec, n = secs[s], s + 1
            fields.append(dict(name=f"s{n}", kind="head", text=sec["title"], tip=f"{n}-бөлімнің аты",
                               rect=(x, y0 - 10, x + w, y0 + 58), font=OSWALD, px=44, q=0, bar=(x, y0 + 58, w)))
            for i, text in enumerate(sec["items"] + [""] * blank[s]):
                yc = y0 + 76 + ROW * (i + 0.5)
                tip = f"{sec['title']}, {i + 1}-жол"
                rows.append((x, w, yc, not text))
                bx, cy = x + 2 + BOX / 2, yc + 1
                fields.append(dict(name=f"s{n}_{i + 1:02d}_ok", kind="box", tip=tip + ": алынды",
                                   rect=(bx - 20, cy - 20, bx + 20, cy + 20), at=(x + 2, yc)))
                fields.append(dict(name=f"s{n}_{i + 1:02d}", kind="item", text=text, tip=tip,
                                   rect=(x + 42, yc - 21, x + w, yc + 21), font=INTER, px=32, q=0))
    return fields, rows


def pt_rect(r):
    return (r[0] / 2, PAGE_H - r[3] / 2, r[2] / 2, PAGE_H - r[1] / 2)


# ---------------------------------------------------------------- fonts

def joined_ttf(family, weight):
    """One static TrueType font from the woff2 subsets that the film uses."""
    keep = {"head", "hhea", "maxp", "OS/2", "hmtx", "cmap", "loca", "glyf", "name", "post", "GlyphOrder"}
    with tempfile.TemporaryDirectory() as tmp:
        parts = []
        for part in ("latin", "latin-ext", "cyrillic", "cyrillic-ext"):
            f = TTFont(PROJ / "public/fonts" / f"{family}-{part}-{weight}-normal.woff2")
            f.flavor = None
            for tag in list(f.keys()):
                if tag not in keep:
                    del f[tag]
            parts.append(str(Path(tmp) / f"{part}.ttf"))
            f.save(parts[-1])
        buf = io.BytesIO()
        merge.Merger().merge(parts).save(buf)
    return buf.getvalue()


def flate(data, **entries):
    s = StreamObject()
    s.set_data(data)
    s.update({N("/" + k): v for k, v in entries.items()})
    return s.flate_encode()


def to_unicode(mapping):
    lines = [f"<{g:04X}> <{chr(c).encode('utf-16-be').hex().upper()}>" for g, c in sorted(mapping.items())]
    out = ["/CIDInit /ProcSet findresource begin", "12 dict begin", "begincmap",
           "/CIDSystemInfo << /Registry (Adobe) /Ordering (UCS) /Supplement 0 >> def",
           "/CMapName /Adobe-Identity-UCS def", "/CMapType 2 def",
           "1 begincodespacerange", "<0000> <FFFF>", "endcodespacerange"]
    for i in range(0, len(lines), 100):
        out += [f"{len(lines[i:i + 100])} beginbfchar", *lines[i:i + 100], "endbfchar"]
    return "\n".join(out + ["endcmap", "CMapName currentdict /CMap defineresource pop", "end", "end"]).encode()


class Font:
    """A Type0 / Identity-H font, embedded whole, so that anything can be typed with it."""

    def __init__(self, w, family, weight, name, stem):
        data = joined_ttf(family, weight)
        f = TTFont(io.BytesIO(data))
        hh, hd, os2 = f["hhea"], f["head"], f["OS/2"]
        k = 1000 / hd.unitsPerEm
        self.asc, self.desc = hh.ascent / hd.unitsPerEm, abs(hh.descent) / hd.unitsPerEm
        self.gid = {c: f.getGlyphID(g) for c, g in f.getBestCmap().items()}
        self.widths = [round(f["hmtx"][g][0] * k) for g in f.getGlyphOrder()]
        rev = {}
        for c, g in sorted(self.gid.items()):
            rev.setdefault(g, c)
        desc = w._add_object(pdict(
            Type=N("/FontDescriptor"), FontName=N("/" + name), Flags=I(32),
            FontBBox=arr(*[I(round(v * k)) for v in (hd.xMin, hd.yMin, hd.xMax, hd.yMax)]), ItalicAngle=I(0),
            Ascent=I(round(hh.ascent * k)), Descent=I(round(hh.descent * k)), CapHeight=I(round(os2.sCapHeight * k)),
            StemV=I(stem), FontFile2=w._add_object(flate(data, Length1=I(len(data))))))
        cid = w._add_object(pdict(
            Type=N("/Font"), Subtype=N("/CIDFontType2"), BaseFont=N("/" + name),
            CIDSystemInfo=pdict(Registry=TextStringObject("Adobe"), Ordering=TextStringObject("Identity"),
                                Supplement=I(0)),
            FontDescriptor=desc, W=arr(I(0), arr(*map(I, self.widths))), DW=I(0), CIDToGIDMap=N("/Identity")))
        self.ref = w._add_object(pdict(
            Type=N("/Font"), Subtype=N("/Type0"), BaseFont=N("/" + name), Encoding=N("/Identity-H"),
            DescendantFonts=arr(cid), ToUnicode=w._add_object(flate(to_unicode(rev)))))

    def encode(self, text):
        missing = [c for c in text if ord(c) not in self.gid]
        if missing:
            sys.exit(f"the font has no {missing} (in {text!r})")
        return "".join(f"{self.gid[ord(c)]:04X}" for c in text)

    def width(self, text, size):
        return sum(self.widths[self.gid[ord(c)]] for c in text) * size / 1000


# ---------------------------------------------------------------- page content

def round_rect(x, y, w, h, r):
    k = r * 0.5523
    return (f"{x + r} {y} m {x + w - r} {y} l {x + w - r + k} {y} {x + w} {y + r - k} {x + w} {y + r} c "
            f"{x + w} {y + h - r} l {x + w} {y + h - r + k} {x + w - r + k} {y + h} {x + w - r} {y + h} c "
            f"{x + r} {y + h} l {x + r - k} {y + h} {x} {y + h - r + k} {x} {y + h - r} c "
            f"{x} {y + r} l {x} {y + r - k} {x + r - k} {y} {x + r} {y} c h")


def sheet_art(fields, rows):
    """What page 10 has besides its fields, drawn in pixel units over the still."""
    out = [f"q 0.5 0 0 -0.5 0 {PAGE_H} cm"]
    for f in fields:
        if "bar" in f:
            x, y, w = f["bar"]
            out.append(f"{rgb(AMBER)} rg {round_rect(x, y, w, 7, 3.5)} f")
    out.append(f"{rgb(INK)} RG 3 w 1 j")
    for x, _, yc, _ in rows:
        out.append(f"{round_rect(x + 2, yc + 1 - BOX / 2, BOX, BOX, 7)} S")
    out.append(f"{rgb(DOTS)} RG 2.5 w 1 J [0 8] 0 d")
    out += [f"{x + 46} {yc + 17} m {x + w} {yc + 17} l S" for x, w, yc, empty in rows if empty]
    return "\n".join(out + ["Q"])


def form_xobject(w, data, width, height, fonts=None):
    res = pdict(Font=DictionaryObject({N("/" + k): v for k, v in (fonts or {}).items()}))
    return w._add_object(flate(data.encode(), Type=N("/XObject"), Subtype=N("/Form"), BBox=nums(0, 0, width, height),
                               Resources=res))


def widget(w, page, f, fonts):
    x0, y0, x1, y1 = pt_rect(f["rect"])
    width, height = x1 - x0, y1 - y0
    a = pdict(Type=N("/Annot"), Subtype=N("/Widget"), T=TextStringObject(f["name"]), TU=TextStringObject(f["tip"]),
              Rect=nums(x0, y0, x1, y1), F=I(4), P=page.indirect_reference)
    if f["kind"] == "box":
        # the film's teal tick (check() in cards.ts), in pixels from the top left of the 40 px widget
        bx, yc = f["at"]
        s, cx, cy = BOX * 1.08, bx + BOX * 0.52 - f["rect"][0], yc + 1 - f["rect"][1]
        tick = (f"q 0.5 0 0 -0.5 0 {height:g} cm {rgb(TEAL)} RG 6.5 w 1 J 1 j {cx - s * 0.42:.2f} {cy:.2f} m "
                f"{cx - s * 0.12:.2f} {cy + s * 0.3:.2f} l {cx + s * 0.48:.2f} {cy - s * 0.44:.2f} l S Q")
        a.update(pdict(FT=N("/Btn"), V=N("/Off"), DV=N("/Off"), AS=N("/Off"),
                       MK=pdict(CA=TextStringObject("4")), DA=TextStringObject(f"/{DINGBATS} 0 Tf {rgb(TEAL)} rg"),
                       AP=pdict(N=DictionaryObject({N("/Yes"): form_xobject(w, tick, width, height),
                                                    N("/Off"): form_xobject(w, "", width, height)}))))
    else:
        font, size, text = fonts[f["font"]], f["px"] / 2, f["text"]
        da = f"/{f['font']} {size:g} Tf {rgb(INK)} rg"
        ap = "/Tx BMC EMC"
        if text:
            tw = font.width(text, size)
            if tw > width - 6:
                sys.exit(f"{f['name']}: {text!r} does not fit its field ({tw:.0f} of {width:.0f} pt)")
            x = (width - tw) / 2 if f["q"] == 1 else 2
            # the baseline that PDFium and pdf.js compute, so that a text does not jump when it is edited
            y = (height - (font.asc + font.desc) * size) / 2 + font.desc * size
            ap = (f"/Tx BMC q 0 0 {width:g} {height:g} re W n BT {da} {x:.3f} {y:.3f} Td "
                  f"<{font.encode(text)}> Tj ET Q EMC")
        a.update(pdict(FT=N("/Tx"), V=TextStringObject(text), DV=TextStringObject(text), Ff=I(1 << 22),   # no spell check
                       DA=TextStringObject(da), Q=I(f["q"]),
                       AP=pdict(N=form_xobject(w, ap, width, height, {f["font"]: font.ref}))))
    return w._add_object(a)


def build(pictures, out):
    segs, pages, _ = film()
    w = PdfWriter()
    fields, rows = list_fields()
    list_page = None
    for n, p in enumerate(pages):
        path = pictures / f"{p['id']}.jpg"
        if not path.is_file():
            sys.exit(f"missing {path} (run node tools/pdf_stills.mjs)")
        data = path.read_bytes()
        im = Image.open(io.BytesIO(data))
        if im.format != "JPEG" or im.mode != "RGB":
            sys.exit(f"{path} is not an RGB JPEG")
        img = EncodedStreamObject()
        img._data = data                                   # the JPEG's own bytes, unchanged
        img.update(pdict(Type=N("/XObject"), Subtype=N("/Image"), Width=I(im.width), Height=I(im.height),
                         ColorSpace=N("/DeviceRGB"), BitsPerComponent=I(8), Filter=N("/DCTDecode")))
        page = w.add_blank_page(PAGE_W, PAGE_H)
        page[N("/Resources")] = pdict(XObject=pdict(Im0=w._add_object(img)))
        content = f"q {PAGE_W} 0 0 {PAGE_H} 0 0 cm /Im0 Do Q"
        if "blankRows" in p:
            content += "\n" + sheet_art(fields, rows)
            list_page = page
        page[N("/Contents")] = w._add_object(flate(content.encode()))
        w.add_outline_item(segs[p["seg"]]["title"], n)

    fonts = {res: Font(w, *spec) for res, spec in FONTS.items()}
    refs = [widget(w, list_page, f, fonts) for f in fields]
    list_page[N("/Annots")] = arr(*refs)
    zapf = w._add_object(pdict(Type=N("/Font"), Subtype=N("/Type1"), BaseFont=N("/ZapfDingbats")))
    dr = DictionaryObject({N("/" + k): v.ref for k, v in fonts.items()})
    dr[N("/" + DINGBATS)] = zapf
    root = w._root_object
    root[N("/AcroForm")] = w._add_object(pdict(Fields=arr(*refs), DR=pdict(Font=dr),
                                               DA=TextStringObject(f"/{INTER} 16 Tf 0 g")))
    root[N("/Lang")] = TextStringObject(LANG)
    root[N("/ViewerPreferences")] = pdict(DisplayDocTitle=BooleanObject(True))
    root[N("/PageLayout")] = N("/SinglePage")
    root[N("/OpenAction")] = arr(w.pages[0].indirect_reference, N("/Fit"))
    w.add_metadata({"/Title": TITLE})
    out.parent.mkdir(parents=True, exist_ok=True)
    w.write(out)
    print(f"{out}  ({len(pages)} pages, {len(refs)} fields, {out.stat().st_size / 1e6:.2f} MB)")


# ---------------------------------------------------------------- checks

def cmap_of(font):
    """glyph id -> text, from a font's /ToUnicode"""
    out, on = {}, False
    for line in font["/ToUnicode"].get_data().decode("latin-1").split("\n"):
        line = line.strip()
        if line.endswith("beginbfchar"):
            on = True
        elif line == "endbfchar":
            on = False
        elif on:
            g, u = line.replace("<", " ").replace(">", " ").split()
            out[int(g, 16)] = bytes.fromhex(u).decode("utf-16-be")
    return out


def shown(ap, reader):
    """(text, font resource names, size) of an appearance stream, decoded through the fonts' /ToUnicode"""
    res = ap.get("/Resources", {}).get("/Font", {})
    text, used, font, size = "", set(), None, 0
    for operands, op in ContentStream(ap, reader).operations:
        if op == b"Tf":
            font, size = str(operands[0])[1:], float(operands[1])
        elif op in (b"Tj", b"TJ", b"'", b'"'):
            strings = operands[0] if op == b"TJ" else [operands[-1]]
            for s in strings:
                if isinstance(s, (int, float)):
                    continue
                raw = getattr(s, "original_bytes", None)
                raw = bytes(s) if raw is None else raw
                f = res["/" + font].get_object()
                table = cmap_of(f) if "/ToUnicode" in f else {}
                text += "".join(table.get(int.from_bytes(raw[i:i + 2], "big"), "\ufffd") for i in range(0, len(raw), 2))
                used.add(font)
    return text, used, size


def widgets_of(reader, page):
    return {a.get_object()["/T"]: a.get_object() for a in reader.pages[page].get("/Annots", [])}


def check_fonts(reader):
    bad = []
    dr = reader.trailer["/Root"]["/AcroForm"]["/DR"]["/Font"]
    for res, (_, _, name, _) in FONTS.items():
        if "/" + res not in dr:
            bad.append(f"no /{res} in /DR")
            continue
        font = dr["/" + res]
        cid = font["/DescendantFonts"][0].get_object()
        desc = cid["/FontDescriptor"]
        if font["/BaseFont"] != "/" + name or font["/Encoding"] != "/Identity-H" or "/FontFile2" not in desc:
            bad.append(f"/{res} is not an embedded {name}")
            continue
        ttf = TTFont(io.BytesIO(desc["/FontFile2"].get_data()))
        cm, table = ttf.getBestCmap(), cmap_of(font)
        if len(cid["/W"][1]) != len(ttf.getGlyphOrder()):
            bad.append(f"{name}: /W does not cover the glyphs")
        wrong = [c for c in ALPHABET if ord(c) not in cm or table.get(ttf.getGlyphID(cm[ord(c)])) != c]
        if wrong:
            bad.append(f"{name}: no round trip for {wrong}")
    return bad


def check_typing(path, reader, list_page):
    import pypdfium2 as pdfium
    import pypdfium2.raw as r

    typed = {"s2_01": "Үңгір, өзен, ғұқ һәм",       # an item: all of ә ғ қ ң ө ұ ү һ і
             "s3_03": "Өң ғұқ үһі әрі",              # an empty row
             "s4": "Әң өғұқ үһі"}                    # a section's head
    ticked = ["s1_02_ok", "s5_01_ok"]
    before = widgets_of(reader, list_page)
    folder = PROJ / "out/test"
    folder.mkdir(parents=True, exist_ok=True)
    saved, picture = folder / "pdf_typed.pdf", folder / "pdf_typed.png"

    pdf = pdfium.PdfDocument(path.read_bytes())
    pdf.init_forms()
    page, env = pdf[list_page], pdf.formenv
    for name in [*typed, *ticked]:
        x0, y0, x1, y1 = [float(v) for v in before[name]["/Rect"]]
        x, y = (x0 + x1) / 2, (y0 + y1) / 2
        r.FORM_OnMouseMove(env, page, 0, x, y)
        r.FORM_OnLButtonDown(env, page, 0, x, y)
        r.FORM_OnLButtonUp(env, page, 0, x, y)
        if name in typed:
            r.FORM_SelectAllText(env, page)
            for ch in typed[name]:
                r.FORM_OnChar(env, page, ord(ch), 0)
        r.FORM_ForceToKillFocus(env)
    pdf.save(saved)
    pdf.close()

    again = pdfium.PdfDocument(saved.read_bytes())
    again.init_forms()
    again[list_page].render(scale=2, may_draw_forms=True).to_pil().save(picture)
    again.close()

    bad = []
    new = PdfReader(saved)
    after = widgets_of(new, list_page)
    for name, text in typed.items():
        ap = after[name]["/AP"]["/N"].get_object()
        got, used, _ = shown(ap, new)
        if after[name].get("/V") != text:
            bad.append(f"{name}: value {after[name].get('/V')!r}, typed {text!r}")
        if got != text:
            bad.append(f"{name}: appearance reads {got!r}, typed {text!r}")
        names = {ap["/Resources"]["/Font"]["/" + u]["/BaseFont"] for u in used}
        if not used or not used <= set(FONTS) or not names <= {"/" + v[2] for v in FONTS.values()}:
            bad.append(f"{name}: drawn with {used} {names}")
    for name in ticked:
        if after[name].get("/V") != "/Yes" or after[name].get("/AS") != "/Yes":
            bad.append(f"{name}: not ticked")
    for name, a in before.items():
        if name not in typed and name not in ticked and after[name].get("/V") != a.get("/V"):
            bad.append(f"{name}: changed although untouched")
    print(f"     saved {saved}, picture {picture}")
    return bad


def check(path):
    if not path.is_file():
        sys.exit(f"no such file: {path}")
    segs, pages, secs = film()
    reader = PdfReader(path)
    problems = []

    def step(name, found):
        print(f"{'ok  ' if not found else 'FAIL'} {name}")
        problems.extend(found)
        for f in found:
            print(f"     - {f}")

    found, sizes = [], []
    for n, page in enumerate(reader.pages, 1):
        box = [float(v) for v in page.mediabox]
        if box != [0, 0, PAGE_W, PAGE_H]:
            found.append(f"page {n}: size {box}")
        images = [o.get_object() for o in page["/Resources"].get("/XObject", {}).values()]
        if len(images) != 1 or images[0]["/Subtype"] != "/Image":
            found.append(f"page {n}: not one image")
            continue
        sizes.append((images[0]["/Width"], images[0]["/Height"]))
        if sizes[-1][0] < MIN_PX[0] or sizes[-1][1] < MIN_PX[1]:
            found.append(f"page {n}: image {sizes[-1]}")
    mb = path.stat().st_size / 1e6
    if len(reader.pages) != 11:
        found.append(f"{len(reader.pages)} pages")
    if mb >= MAX_MB:
        found.append(f"{mb:.1f} MB")
    step(f"{len(reader.pages)} pages {PAGE_W}x{PAGE_H} pt, one image each "
         f"({min(sizes)[0]}x{min(sizes)[1]} px at least), {mb:.2f} MB", found)

    list_page = next(i for i, p in enumerate(pages) if "blankRows" in p)
    blank = pages[list_page]["blankRows"]
    want = {"title": LIST_TITLE}
    order = ["title"]
    for _, _, ids in COLUMNS:
        for s in ids:
            want[f"s{s + 1}"] = secs[s]["title"]
            order.append(f"s{s + 1}")
            for i, text in enumerate(secs[s]["items"] + [""] * blank[s], 1):
                want[f"s{s + 1}_{i:02d}"] = text
                order += [f"s{s + 1}_{i:02d}_ok", f"s{s + 1}_{i:02d}"]
    annots = list(reader.pages[list_page]["/Annots"])
    fields = list(reader.trailer["/Root"]["/AcroForm"]["/Fields"])
    all_w = [a.get_object() for a in annots]
    names = [a["/T"] for a in all_w]
    texts = [a for a in all_w if a["/FT"] == "/Tx"]
    boxes = [a for a in all_w if a["/FT"] == "/Btn"]
    found = []
    if len(set(names)) != len(names) or any("." in x for x in names):
        found.append("names not unique and simple")
    if names != order:
        found.append("field order")
    wrong = [a["/T"] for a in texts if a.get("/V") != want.get(a["/T"]) or a.get("/DV") != want.get(a["/T"])]
    if wrong or len(texts) != len(want):
        found.append(f"values differ from the film's list: {wrong}")
    empties = sum(1 for a in texts if not a.get("/V"))
    if empties != sum(blank):
        found.append(f"{empties} empty rows, want {sum(blank)}")
    if any(a.get("/V") != "/Off" or a.get("/AS") != "/Off" for a in boxes):
        found.append("a box is ticked")
    if [a.idnum for a in annots] != [f.idnum for f in fields]:
        found.append("/Annots and /Fields differ")
    others = [i + 1 for i, p in enumerate(reader.pages) if i != list_page and p.get("/Annots")]
    if others:
        found.append(f"annotations on pages {others}")
    if any(a["/F"] != 4 or a.raw_get("/P").idnum != reader.pages[list_page].indirect_reference.idnum
           or not a.get("/TU") for a in all_w):
        found.append("flags, /P or /TU")
    items = sum(1 for a in texts if "_" in a["/T"] and a.get("/V"))
    step(f"fields: {len(all_w)} = {len(texts)} text ({items} items, {empties} empty rows, {len(secs)} heads, 1 title) "
         f"+ {len(boxes)} boxes, all off; order, values, /Annots = /Fields, page {list_page + 1} only", found)

    found, spare = [], []
    for a in texts:
        x0, _, x1, _ = [float(v) for v in a["/Rect"]]
        res = OSWALD if a["/T"] == "title" or "_" not in a["/T"] else INTER
        ap = a["/AP"]["/N"].get_object()
        got, used, size = shown(ap, reader)
        if got != a["/V"]:
            found.append(f"{a['/T']}: reads {got!r}, value {a['/V']!r}")
        if a["/V"] and used != {res}:
            found.append(f"{a['/T']}: font {used}, want {res}")
        if a["/DA"].split()[0] != "/" + res:
            found.append(f"{a['/T']}: /DA {a['/DA']}")
        if got:
            font = ap["/Resources"]["/Font"]["/" + res]
            widths = font["/DescendantFonts"][0].get_object()["/W"][1]
            back = {u: g for g, u in cmap_of(font).items()}
            tw = sum(widths[back[c]] for c in got) * size / 1000
            spare.append((x1 - x0 - tw, a["/T"]))
            if spare[-1][0] < 6:
                found.append(f"{a['/T']}: only {spare[-1][0]:.1f} pt to spare")
    step(f"appearances decode to their values and fit (least room left: {min(spare)[0]:.0f} pt in {min(spare)[1]})",
         found)

    step(f"fonts embedded whole, {len(ALPHABET)} characters map char -> glyph -> same char", check_fonts(reader))

    found = []
    rects = [(a["/T"], [float(v) for v in a["/Rect"]]) for a in all_w]
    sheet = pt_rect(SHEET)
    for i, (n1, a) in enumerate(rects):
        if a[0] < sheet[0] or a[1] < sheet[1] or a[2] > sheet[2] or a[3] > sheet[3]:
            found.append(f"{n1} leaves the sheet")
        for n2, b in rects[i + 1:]:
            if min(a[2], b[2]) - max(a[0], b[0]) > 0.01 and min(a[3], b[3]) - max(a[1], b[1]) > 0.01:
                found.append(f"{n1} overlaps {n2}")
    dr = set(reader.trailer["/Root"]["/AcroForm"]["/DR"]["/Font"].keys())
    if dr != {"/" + INTER, "/" + OSWALD, "/" + DINGBATS}:
        found.append(f"/DR fonts {dr}")
    step(f"no two fields overlap, all inside the sheet; resources {INTER}, {OSWALD}, {DINGBATS}", found)

    found = []
    root = reader.trailer["/Root"]
    meta = reader.metadata
    if root.get("/Lang") != LANG or meta.title != TITLE or meta.author:
        found.append(f"language {root.get('/Lang')}, title {meta.title}, author {meta.author}")
    marks = [(o.title, reader.get_destination_page_number(o)) for o in reader.outline]
    if marks != [(segs[p["seg"]]["title"], i) for i, p in enumerate(pages)]:
        found.append(f"bookmarks {marks}")
    if (not root["/ViewerPreferences"].get("/DisplayDocTitle") or root.get("/PageLayout") != "/SinglePage"
            or root["/OpenAction"][1] != "/Fit" or "/NeedAppearances" in root["/AcroForm"]):
        found.append("viewer settings")
    step(f"language {LANG}, title, {len(marks)} bookmarks, opens on page 1", found)

    try:
        import pypdfium2  # noqa: F401
    except ImportError:
        print("skip typing test (pip install pypdfium2)")
    else:
        step("typing in Chrome's engine: Kazakh letters stay in our fonts, boxes tick, saved and reopened",
             check_typing(path, reader, list_page))

    if problems:
        sys.exit(f"{len(problems)} problem(s)")
    print("all checks passed")


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--pages", default=str(PROJ / "out/pdf"), help="folder of p01.jpg ... (default: out/pdf)")
    ap.add_argument("--out", default=str(PROJ / "out" / FILENAME), help=f"PDF to write (default: out/{FILENAME})")
    ap.add_argument("--check", nargs="?", const="", metavar="FILE", help="verify a finished file instead of building")
    args = ap.parse_args()
    out = Path(args.out).resolve()
    if args.check is None:
        build(Path(args.pages).resolve(), out)
    else:
        check(Path(args.check).resolve() if args.check else out)


if __name__ == "__main__":
    main()

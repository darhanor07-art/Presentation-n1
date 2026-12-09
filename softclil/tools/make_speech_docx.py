#!/usr/bin/env python3
"""Build the presenter's speaker-notes Word document from SCENARIO.md.

Usage: python3 softclil/tools/make_speech_docx.py [SCENARIO.md] [out.docx]
"""
import re
import sys
from pathlib import Path

from docx import Document
from docx.enum.table import WD_TABLE_ALIGNMENT
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.shared import Cm, Pt, RGBColor

ROOT = Path(__file__).resolve().parent.parent
GREY = RGBColor(0x80, 0x80, 0x80)
FONT = "Calibri"


SCENE_NAMES = {
    "sc-map": "world map print", "sc-class": "classroom photo", "sc-festival": "lantern festival photo",
    "sc-steppe": "steppe and yurts photo", "sc-library": "library photo", "sc-chalk": "chalkboard photo",
    "sc-market": "bazaar photo", "sc-notebook": "notebook photo", "sc-news": "newspapers photo",
    "sc-hall": "school hallway photo", "sc-felt": "felt carpet photo", "sc-airport": "airport photo",
}


def parse(text):
    text = text.split("\n## Image use")[0]
    parts = re.split(r"^### ", text, flags=re.M)[1:]
    slides = []
    for p in parts:
        lines = p.splitlines()
        m = re.match(r"\s*(\d+)\s*·\s*(.+?)\s*·\s*(\d+:\d\d)\s*$", lines[0])
        assert m, "bad heading: " + lines[0]
        s = dict(n=int(m[1]), title=m[2], time=m[3], scene="", props="",
                 clicks=[], autos=[], speech="")
        in_screen = False
        for ln in lines[1:]:
            if ln.startswith("On screen:"):
                in_screen = True
                continue
            mm = re.match(r"(Type|Scene|Props|Visual|Speech):\s*(.*)$", ln)
            if mm:
                in_screen = False
                k = mm[1].lower()
                if k in ("scene", "props", "speech"):
                    s[k] = mm[2].strip()
                continue
            if in_screen:
                a = re.match(r"-\s*auto:\s*(.+)$", ln)
                c = re.match(r"\d+\.\s+(.+)$", ln)
                if a:
                    s["autos"].append(a[1].strip())
                elif c:
                    s["clicks"].append(c[1].strip())
        slides.append(s)
    return slides


def set_font(run, size=None, bold=None, color=None, italic=None):
    run.font.name = FONT
    run._element.rPr.rFonts.set(qn("w:eastAsia"), FONT)
    if size:
        run.font.size = Pt(size)
    if bold is not None:
        run.bold = bold
    if italic is not None:
        run.italic = italic
    if color is not None:
        run.font.color.rgb = color


def add_rich(par, text, size=None):
    for i, chunk in enumerate(re.split(r"\*\*(.+?)\*\*", text)):
        if chunk:
            r = par.add_run(chunk)
            set_font(r, size=size, bold=(i % 2 == 1) or None)


def field(par, instr, size=9):
    r = par.add_run()
    set_font(r, size=size)
    for t, txt in (("begin", None), (None, instr), ("separate", None), ("text", "1"), ("end", None)):
        if t in ("begin", "separate", "end"):
            e = OxmlElement("w:fldChar")
            e.set(qn("w:fldCharType"), t)
        elif t is None:
            e = OxmlElement("w:instrText")
            e.set(qn("xml:space"), "preserve")
            e.text = " %s " % txt
        else:
            e = OxmlElement("w:t")
            e.text = txt
        r._element.append(e)


def shade(cell, fill):
    pr = cell._element.get_or_add_tcPr()
    sh = OxmlElement("w:shd")
    sh.set(qn("w:val"), "clear")
    sh.set(qn("w:color"), "auto")
    sh.set(qn("w:fill"), fill)
    pr.append(sh)


def border_box(par, color="999999"):
    ppr = par._element.get_or_add_pPr()
    b = OxmlElement("w:pBdr")
    for side in ("top", "left", "bottom", "right"):
        e = OxmlElement("w:" + side)
        e.set(qn("w:val"), "single")
        e.set(qn("w:sz"), "6")
        e.set(qn("w:space"), "6")
        e.set(qn("w:color"), color)
        b.append(e)
    ppr.append(b)


def build(slides, out):
    d = Document()
    sec = d.sections[0]
    sec.page_width, sec.page_height = Cm(21), Cm(29.7)
    for a in ("left_margin", "right_margin", "top_margin", "bottom_margin"):
        setattr(sec, a, Cm(2))
    for name in ("Normal", "Title", "Subtitle", "Heading 1", "Heading 2", "List Number", "List Bullet"):
        st = d.styles[name]
        st.font.name = FONT
        st.element.get_or_add_rPr().get_or_add_rFonts().set(qn("w:eastAsia"), FONT)
    d.styles["Normal"].font.size = Pt(11)
    for name, sz in (("Title", 26), ("Heading 1", 16), ("Heading 2", 14)):
        st = d.styles[name]
        st.font.size = Pt(sz)
        st.font.bold = True
        st.font.color.rgb = RGBColor(0x1F, 0x1F, 0x1F)
    d.styles["Subtitle"].font.size = Pt(14)
    d.styles["Subtitle"].font.color.rgb = RGBColor(0x55, 0x55, 0x55)

    # 1. Title block
    d.add_paragraph("Integrating Soft CLIL in High School", style="Title")
    d.add_paragraph("From Cultural Facts to Intercultural Dialogue · Speaker notes", style="Subtitle")
    p = d.add_paragraph()
    set_font(p.add_run("Sholpan Nurzhanova · 401/4 · Khalel Dosmukhamedov Atyrau University"), size=11)

    # 2. How to present
    h = d.add_paragraph("How to present", style="Heading 1")
    h.paragraph_format.keep_with_next = True
    lines = [
        "Open softclil/index.html in a browser.",
        "Keys: → or Space = next click; ← = back; N = notes (speech on screen); F = fullscreen; R = replay the slide.",
        "Every numbered line in this document is one click.",
        "Lines marked \"appears by itself\" need no click.",
        "Total time: about 18 minutes.",
    ]
    for i, t in enumerate(lines):
        bp = d.add_paragraph(style="List Bullet")
        set_font(bp.add_run(t))
        bp.paragraph_format.keep_with_next = i < len(lines) - 1
        bp.paragraph_format.space_after = Pt(0)
        border_box(bp)

    # 3. Overview table
    d.add_paragraph("Overview", style="Heading 1").paragraph_format.keep_with_next = True
    t = d.add_table(rows=1, cols=4)
    t.style = "Table Grid"
    t.alignment = WD_TABLE_ALIGNMENT.CENTER
    widths = (Cm(1.4), Cm(9.6), Cm(3.0), Cm(3.0))
    for c, txt in zip(t.rows[0].cells, ("№", "Slide", "Starts at", "Clicks")):
        c.text = ""
        set_font(c.paragraphs[0].add_run(txt), bold=True)
        shade(c, "D9D9D9")
    trpr = t.rows[0]._tr.get_or_add_trPr()
    th = OxmlElement("w:tblHeader")
    th.set(qn("w:val"), "true")
    trpr.append(th)
    for s in slides:
        cells = t.add_row().cells
        for c, txt in zip(cells, (str(s["n"]), s["title"], s["time"], str(len(s["clicks"])))):
            set_font(c.paragraphs[0].add_run(txt))
    t.autofit = False
    for col, w in zip(t.columns, widths):
        col.width = w
    for row in t.rows:
        cs = OxmlElement("w:cantSplit")
        row._tr.get_or_add_trPr().append(cs)
        for c, w in zip(row.cells, widths):
            c.width = w

    # 4. Slides
    first = True
    for s in slides:
        h = d.add_paragraph(style="Heading 2")
        if first:
            h.paragraph_format.page_break_before = True
            first = False
        h.paragraph_format.keep_with_next = True
        h.paragraph_format.space_before = Pt(14)
        r = h.add_run("%d · %s" % (s["n"], s["title"]))
        set_font(r, size=14, bold=True)
        r = h.add_run(" · %s" % s["time"])
        set_font(r, size=11, bold=False, color=GREY)

        pic = " + ".join(x for x in (SCENE_NAMES.get(s["scene"], s["scene"]), s["props"]) if x)
        p = d.add_paragraph()
        p.paragraph_format.keep_with_next = True
        p.paragraph_format.space_after = Pt(4)
        set_font(p.add_run("Picture: " + pic), size=9, color=GREY)

        p = d.add_paragraph()
        p.paragraph_format.keep_with_next = True
        p.paragraph_format.space_after = Pt(2)
        set_font(p.add_run("On screen"), bold=True)

        for a in s["autos"]:
            p = d.add_paragraph(style="List Bullet")
            p.paragraph_format.keep_with_next = True
            p.paragraph_format.space_after = Pt(0)
            set_font(p.add_run("(appears by itself) "), color=GREY, italic=True)
            add_rich(p, a)
        for i, c in enumerate(s["clicks"], 1):
            p = d.add_paragraph()
            p.paragraph_format.left_indent = Cm(0.9)
            p.paragraph_format.first_line_indent = Cm(-0.6)
            p.paragraph_format.keep_with_next = True
            p.paragraph_format.space_after = Pt(0)
            set_font(p.add_run("%d. " % i), bold=True)
            add_rich(p, c)

        p = d.add_paragraph()
        p.paragraph_format.space_before = Pt(6)
        p.paragraph_format.space_after = Pt(0)
        p.paragraph_format.keep_with_next = True
        set_font(p.add_run("Say:"), bold=True)
        p = d.add_paragraph()
        p.paragraph_format.line_spacing = 1.15
        p.paragraph_format.space_after = Pt(10)
        set_font(p.add_run(s["speech"]), size=12)

    # 5. Footer
    fp = sec.footer.paragraphs[0]
    fp.alignment = WD_ALIGN_PARAGRAPH.CENTER
    set_font(fp.add_run("Page "), size=9)
    field(fp, "PAGE")
    set_font(fp.add_run(" of "), size=9)
    field(fp, "NUMPAGES")

    d.save(out)


def main():
    src = Path(sys.argv[1]) if len(sys.argv) > 1 else ROOT / "SCENARIO.md"
    out = Path(sys.argv[2]) if len(sys.argv) > 2 else ROOT / "speech.docx"
    slides = parse(src.read_text(encoding="utf-8"))
    assert len(slides) == 28, "expected 28 slides, got %d" % len(slides)
    for s in slides:
        assert s["speech"], "slide %d has no speech" % s["n"]
    build(slides, out)
    print("slides=%d clicks=%d auto=%d -> %s" % (
        len(slides), sum(len(s["clicks"]) for s in slides),
        sum(len(s["autos"]) for s in slides), out))


if __name__ == "__main__":
    main()

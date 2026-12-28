#!/usr/bin/env python3
"""Pack the seven clips into one PowerPoint that plays like a film: every slide is one clip that acts once and then lives on until the next click.

  python3 tools/build_pptx.py                 build out/Камп тәртібі.pptx
  python3 tools/build_pptx.py --check         verify the built file
  python3 tools/build_pptx.py --spare [--check]   the spare deck: two ordinary videos per slide, the action once, then the loop repeated
  python3 tools/build_pptx.py --root DIR [--timeline FILE] [--out FILE] [--check [FILE]] [--only s1 s2]

Reads <root>/clips/<seg>.mp4 and <seg>_poster.jpg (tools/encode.py) and timeline.json (titles, alt texts, speaker notes).
The spare deck reads <root>/spare/<seg>_1.mp4, <seg>_2.mp4, <seg>_2_poster.jpg and the same <root>/clips/<seg>_poster.jpg.
"""
import argparse
import hashlib
import io
import json
import os
import re
import subprocess
import sys
import tempfile
import zipfile
from fractions import Fraction
from pathlib import Path

import numpy as np
from lxml import etree
from PIL import Image
from pptx import Presentation
from pptx.dml.color import RGBColor
from pptx.enum.shapes import MSO_SHAPE, PP_PLACEHOLDER
from pptx.enum.text import MSO_ANCHOR, PP_ALIGN
from pptx.opc.constants import RELATIONSHIP_TYPE as RT
from pptx.oxml.ns import qn
from pptx.util import Emu, Pt

sys.path.insert(0, str(Path(__file__).resolve().parent))
import encode  # noqa: E402
from encode import FPS, H, PROJ, W, colour_diff, decode_frame, probe, timeline  # noqa: E402

FILENAME, SPARE = "Камп тәртібі.pptx", "Камп тәртібі (қосалқы).pptx"
TITLE = "Камп тәртібі"
LANG = "kk-KZ"
COVER = "Келесі слайд"
# No slide transition: the joins are drawn into the clips (each one starts as the last picture of the one before). During a transition such as
# Fade PowerPoint shows a playing video as its poster, i.e. as its FIRST picture, so a fade would flash a wrong picture at every click.
BG, INK = "F6F8FB", "111F46"
SLIDE_W, SLIDE_H = 12192000, 6858000
MAX_MB = 150
THEME = {"dk1": INK, "lt1": BG, "dk2": INK, "lt2": "FFFFFF", "accent1": "1B2E5E", "accent2": "4C6391",
         "accent3": "6F86AE", "accent4": "8FA3C4", "accent5": "C9D3E3", "accent6": "3A4A6E",
         "hlink": "1B2E5E", "folHlink": "4C6391"}
NS = {"a": "http://schemas.openxmlformats.org/drawingml/2006/main",
      "p": "http://schemas.openxmlformats.org/presentationml/2006/main",
      "r": "http://schemas.openxmlformats.org/officeDocument/2006/relationships",
      "p14": "http://schemas.microsoft.com/office/powerpoint/2010/main"}
MEDIA_EXT = "{DAA4B4D4-6D71-4841-9C94-3DE7FCFB9230}"
CTRLS_EXT = "{2FDB2607-1784-4EEB-B798-7EB5836EED8A}"

# What PowerPoint writes for "Start: Automatically", without the click-to-pause interactive sequence.
TIMING = (
    '<p:timing xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main"><p:tnLst><p:par>'
    '<p:cTn id="1" dur="indefinite" restart="never" nodeType="tmRoot"><p:childTnLst>'
    '<p:seq concurrent="1" nextAc="seek"><p:cTn id="2" dur="indefinite" nodeType="mainSeq"><p:childTnLst>'
    '<p:par><p:cTn id="3" fill="hold"><p:stCondLst><p:cond delay="indefinite"/>'
    '<p:cond evt="onBegin" delay="0"><p:tn val="2"/></p:cond></p:stCondLst><p:childTnLst>'
    '{steps}</p:childTnLst></p:cTn></p:par>'
    '</p:childTnLst></p:cTn>'
    '<p:prevCondLst><p:cond evt="onPrev" delay="0"><p:tgtEl><p:sldTgt/></p:tgtEl></p:cond></p:prevCondLst>'
    '<p:nextCondLst><p:cond evt="onNext" delay="0"><p:tgtEl><p:sldTgt/></p:tgtEl></p:cond></p:nextCondLst></p:seq>'
    '{media}</p:childTnLst></p:cTn></p:par></p:tnLst></p:timing>')


def timing(videos):
    """The timing tree for [(shape id, length in ms)], bottom one first: one clip, or the loop underneath and the action on top of it."""
    target = lambda spid: f'<p:tgtEl><p:spTgt spid="{spid}"/></p:tgtEl>'
    start = lambda delay: f'<p:stCondLst><p:cond delay="{delay}"/></p:stCondLst>'

    def step(n, delay, effects):
        return f'<p:par><p:cTn id="{n}" fill="hold">{start(delay)}<p:childTnLst>{effects}</p:childTnLst></p:cTn></p:par>'

    def effect(n, kind, node, what):
        return (f'<p:par><p:cTn id="{n}" presetID="1" presetClass="{kind}" presetSubtype="0" fill="hold" nodeType="{node}">'
                f'{start(0)}<p:childTnLst>{what}</p:childTnLst></p:cTn></p:par>')

    def play(n, node, spid, ms):
        return effect(n, "mediacall", node, f'<p:cmd type="call" cmd="playFrom(0.0)"><p:cBhvr><p:cTn id="{n + 1}" dur="{ms}" fill="hold"/>'
                                            f'{target(spid)}</p:cBhvr></p:cmd>')

    def disappear(n, spid):                    # an exit, not an entrance of the loop: a player that ignores it still shows the whole action
        return effect(n, "exit", "withEffect", f'<p:set><p:cBhvr><p:cTn id="{n + 1}" dur="1" fill="hold">{start(0)}</p:cTn>{target(spid)}'
                                               '<p:attrNameLst><p:attrName>style.visibility</p:attrName></p:attrNameLst></p:cBhvr>'
                                               '<p:to><p:strVal val="hidden"/></p:to></p:set>'
                                               f'<p:cmd type="call" cmd="stop"><p:cBhvr><p:cTn id="{n + 2}" dur="1">{start(0)}</p:cTn>'
                                               f'{target(spid)}</p:cBhvr></p:cmd>')

    def media(n, spid, repeat=""):
        return (f'<p:video><p:cMediaNode vol="100000"><p:cTn id="{n}"{repeat} fill="hold" display="0">{start("indefinite")}'
                f'</p:cTn>{target(spid)}</p:cMediaNode></p:video>')

    *under, (v1, d1) = videos                   # the action is the topmost video
    steps = step(4, 0, play(5, "afterEffect", v1, d1))
    if not under:
        return TIMING.format(steps=steps, media=media(7, v1))
    (v2, d2), = under
    steps += step(7, d1, play(8, "afterEffect", v2, d2) + disappear(10, v1))
    return TIMING.format(steps=steps, media=media(13, v1) + media(14, v2, ' repeatCount="indefinite"'))


def xml(text):
    return etree.fromstring(text)


def set_background(part_el):
    """Solid background on a master, layout or slide (p:bg is the first child of p:cSld)."""
    csld = part_el.find(qn("p:cSld"))
    for old in csld.findall(qn("p:bg")):
        csld.remove(old)
    csld.insert(0, xml(f'<p:bg xmlns:p="{NS["p"]}" xmlns:a="{NS["a"]}"><p:bgPr><a:solidFill>'
                       f'<a:srgbClr val="{BG}"/></a:solidFill><a:effectLst/></p:bgPr></p:bg>'))


def part(prs, name):
    return next(p for p in prs.part.package.iter_parts() if str(p.partname) == name)


def set_theme(prs):
    theme = prs.slide_master.part.part_related_by(RT.THEME)
    root = xml(theme.blob)
    root.set("name", "Tartip")
    scheme = root.find(".//a:clrScheme", NS)
    scheme.set("name", "Tartip")
    for key, val in THEME.items():
        slot = scheme.find(f"a:{key}", NS)
        for child in list(slot):
            slot.remove(child)
        etree.SubElement(slot, qn("a:srgbClr"), val=val)
    fonts = root.find(".//a:fontScheme", NS)
    fonts.set("name", "Arial")
    for tag in ("majorFont", "minorFont"):
        font = fonts.find(f"a:{tag}", NS)
        for child in list(font):
            if child.tag == qn("a:font"):
                font.remove(child)
        font.find("a:latin", NS).attrib.clear()
        font.find("a:latin", NS).set("typeface", "Arial")
    theme._blob = etree.tostring(root, xml_declaration=True, encoding="UTF-8", standalone=True)


def prepare_template():
    """The stock python-pptx template cut down to one light 16:9 layout."""
    prs = Presentation()
    prs.slide_width, prs.slide_height = Emu(SLIDE_W), Emu(SLIDE_H)
    prs.part._element.find(qn("p:sldSz")).attrib.pop("type", None)
    set_theme(prs)

    master = prs.slide_master
    layout = next(l for l in prs.slide_layouts if l.name == "Title Only")
    id_list = master._element.find(qn("p:sldLayoutIdLst"))
    for entry in list(id_list):
        rid = entry.get(qn("r:id"))
        if master.part.related_part(rid) is not layout.part:
            id_list.remove(entry)
            master.part.drop_rel(rid)
    layout._element.find(qn("p:cSld")).set("name", "Бейне")

    for owner in (master, layout):
        for ph in list(owner.placeholders):
            kind = ph.placeholder_format.type
            if kind != PP_PLACEHOLDER.TITLE and not (owner is master and kind == PP_PLACEHOLDER.BODY):
                ph._element.getparent().remove(ph._element)
        for ph in owner.placeholders:
            if ph.placeholder_format.type == PP_PLACEHOLDER.TITLE:
                ph.left, ph.top = Emu(SLIDE_W // 12), Emu(SLIDE_H // 3)
                ph.width, ph.height = Emu(SLIDE_W * 10 // 12), Emu(SLIDE_H // 3)
        set_background(owner._element)

    cmap = master._element.find(qn("p:clrMap"))
    for k, v in {"bg1": "lt1", "tx1": "dk1", "bg2": "lt2", "tx2": "dk2"}.items():
        cmap.set(k, v)
    for el in (master._element, layout._element, prs.part._element):
        for node in el.iter():
            if node.get("lang"):
                node.set("lang", LANG)
    return prs, layout


def clip_ms(mp4):
    v = next(s for s in probe(mp4)["streams"] if s["codec_type"] == "video")
    return round(int(v["nb_frames"]) * 1000 / Fraction(v["avg_frame_rate"]))


def video_names(seg, count):
    """(shape name, alt text) of the videos of a slide, bottom one first."""
    return [(f"Бейне {seg['id']}, қайталанатын", seg["alt"] + " (қайталанатын бөлігі)"), (f"Бейне {seg['id']}", seg["alt"])][-count:]


def add_video(shapes, mp4, poster, name, descr):
    movie = shapes.add_movie(str(mp4), 0, 0, Emu(SLIDE_W), Emu(SLIDE_H),
                             poster_frame_image=str(poster), mime_type="video/mp4")
    c_nv = movie._element.find("p:nvPicPr/p:cNvPr", NS)
    c_nv.set("name", name)
    c_nv.set("descr", descr)
    return movie.shape_id, clip_ms(mp4)


def add_slide(prs, layout, seg, note, videos):
    slide = prs.slides.add_slide(layout)
    set_background(slide._element)
    shapes = slide.shapes

    title = shapes.title
    title.name = "Тақырып"
    title.left, title.top = Emu(SLIDE_W // 12), Emu(SLIDE_H // 3)
    title.width, title.height = Emu(SLIDE_W * 10 // 12), Emu(SLIDE_H // 3)
    title.text = seg["title"]
    tf = title.text_frame
    tf.word_wrap = True
    tf.vertical_anchor = MSO_ANCHOR.MIDDLE
    para = tf.paragraphs[0]
    para.alignment = PP_ALIGN.CENTER
    font = para.runs[0].font
    font.size, font.bold = Pt(40), True
    font.color.rgb = RGBColor.from_string(INK)
    para.runs[0]._r.get_or_add_rPr().set("lang", LANG)

    placed = [add_video(shapes, mp4, poster, *names) for (mp4, poster), names in zip(videos, video_names(seg, len(videos)))]

    cover = shapes.add_shape(MSO_SHAPE.RECTANGLE, 0, 0, Emu(SLIDE_W), Emu(SLIDE_H))
    cover.name = COVER
    cover.fill.solid()
    cover.fill.fore_color.rgb = RGBColor(0, 0, 0)
    clr = cover._element.spPr.find("a:solidFill/a:srgbClr", NS)
    etree.SubElement(clr, qn("a:alpha"), val="0")
    cover.line.fill.background()
    style = cover._element.find(qn("p:style"))  # theme line/shadow defaults
    cover._element.remove(style)

    el = slide._element
    for old in el.findall(qn("p:transition")) + el.findall(qn("p:timing")):
        el.remove(old)
    tree = xml(timing(placed))
    ext = el.find(qn("p:extLst"))
    if ext is None:
        el.append(tree)
    else:
        ext.addprevious(tree)

    notes = slide.notes_slide.notes_text_frame
    notes.text = note
    for para in notes.paragraphs:
        for run in para.runs:
            run._r.get_or_add_rPr().set("lang", LANG)


def set_properties(prs, icon):
    cp = prs.core_properties
    cp.title, cp.language = TITLE, LANG
    for field in ("author", "last_modified_by", "subject", "keywords", "comments", "category"):
        setattr(cp, field, "")
    cp.revision = 1
    import datetime
    cp.created = cp.modified = datetime.datetime.now(datetime.timezone.utc).replace(tzinfo=None, microsecond=0)

    part(prs, "/docProps/app.xml")._blob = (
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
        '<Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/extended-properties">'
        '<Application>Microsoft Office PowerPoint</Application></Properties>').encode()

    # The thumbnail shows in file managers: the finished title (the film itself begins with a loose thread).
    buf = io.BytesIO()
    Image.fromarray(icon).resize((256, 144), Image.LANCZOS).save(buf, "JPEG", quality=90)
    part(prs, "/docProps/thumbnail.jpeg")._blob = buf.getvalue()

    part(prs, "/ppt/presProps.xml")._blob = (
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
        f'<p:presentationPr xmlns:a="{NS["a"]}" xmlns:r="{NS["r"]}" xmlns:p="{NS["p"]}">'
        '<p:showPr showNarration="1"><p:present/><p:sldAll/><p:extLst>'
        f'<p:ext uri="{CTRLS_EXT}"><p14:showMediaCtrls xmlns:p14="{NS["p14"]}" val="0"/></p:ext>'
        '</p:extLst></p:showPr></p:presentationPr>').encode("utf-8")

    for rid, rel in list(prs.part.rels.items()):
        if rel.reltype == RT.PRINTER_SETTINGS:
            prs.part.drop_rel(rid)


def inputs(root, only=None, spare=False):
    """[(segment, note, [(mp4, poster), ...])]: the videos of each slide, bottom one first."""
    out = []
    for s in timeline()["segments"]:
        sid, A, L = s["id"], s["A"], s["L"]
        if only and sid not in only:
            continue
        first = root / "clips" / f"{sid}_poster.jpg"
        if spare:
            videos = [(root / "spare" / f"{sid}_2.mp4", root / "spare" / f"{sid}_2_poster.jpg"), (root / "spare" / f"{sid}_1.mp4", first)]
        else:
            videos = [(root / "clips" / f"{sid}.mp4", first)]
        for f in (f for pair in videos for f in pair):
            if not f.is_file():
                sys.exit(f"missing {f} (run tools/encode.py)")
        if not s["notes"].strip():
            sys.exit(f"no speaker note for {sid}")
        for (mp4, _), pictures in zip(videos, (2 * L, A) if spare else (A + 2 * L,)):
            ms, want = clip_ms(mp4), round(pictures * 1000 / FPS)
            if ms < want or (spare and ms != want):                    # the long clip may (and does) go on much longer
                sys.exit(f"{mp4} does not match the timeline: encode it again")
        out.append((s, s["notes"], videos))
    return out


def build(root, out, only=None, spare=False):
    items = inputs(root, only, spare)
    prs, layout = prepare_template()
    for item in items:
        add_slide(prs, layout, *item)
    first, _, videos = items[0]
    set_properties(prs, decode_frame(videos[-1][0], first["A"] - 1))     # the end of the first slide's action
    out.parent.mkdir(parents=True, exist_ok=True)
    tmp = out.with_name(out.name + ".tmp")
    prs.save(str(tmp))
    os.replace(tmp, out)
    for seg, _, videos in items:
        print(f"  {seg['id']}: " + "; ".join(f"clip {mp4.stat().st_size / 1e6:6.2f} MB, poster {poster.stat().st_size / 1e3:5.0f} kB"
                                             for mp4, poster in videos))
    report_size(out)


def report_size(out):
    mb = out.stat().st_size / 1e6
    print(f"{out}: {mb:.2f} MB")
    if mb > MAX_MB:
        print(f"NOTE: over {MAX_MB} MB; a higher tools/encode.py --crf makes it smaller")


# ---------------------------------------------------------------- checks

def skill_dir():
    if os.environ.get("PPTX_SKILL"):
        return Path(os.environ["PPTX_SKILL"])
    found = sorted(Path.home().glob(".claude/skills/**/pptx/scripts/office/validate.py"))
    return found[0].parents[2] if found else None


def canon(el):
    return etree.tostring(el, method="c14n", exclusive=True)


def check_video(slide, movie, name, descr, mp4):
    """Returns (list of problems, embedded poster bytes)."""
    bad = []
    part_, pic = slide.part, movie._element
    videos = pic.findall(".//a:videoFile", NS)
    if len(videos) != 1 or pic.tag != qn("p:pic"):
        return ["not exactly one video"], None
    if (movie.left, movie.top, movie.width, movie.height) != (0, 0, SLIDE_W, SLIDE_H):
        bad.append("video is not full slide")
    c_nv = pic.find("p:nvPicPr/p:cNvPr", NS)
    if (c_nv.get("name"), c_nv.get("descr")) != (name, descr):
        bad.append("video name or alt text wrong")
    # Element order as PowerPoint writes an embedded video.
    for path, want in ((".", ["nvPicPr", "blipFill", "spPr"]), ("p:nvPicPr", ["cNvPr", "cNvPicPr", "nvPr"]),
                       ("p:nvPicPr/p:nvPr", ["videoFile", "extLst"]), ("p:blipFill", ["blip", "stretch"]),
                       ("p:spPr", ["xfrm", "prstGeom"])):
        got = order(pic.find(path, NS))
        if got != want:
            bad.append(f"p:pic {path} children {got}, want {want}")
    click = c_nv.find("a:hlinkClick", NS)
    if click is None or click.get("action") != "ppaction://media":
        bad.append("no ppaction://media on the video")
    if pic.find("p:nvPicPr/p:cNvPicPr/a:picLocks", NS) is None:
        bad.append("no picLocks")
    ext = pic.find("p:nvPicPr/p:nvPr/p:extLst/p:ext", NS)
    media = ext.find("p14:media", NS) if ext is not None else None
    if ext is None or ext.get("uri") != MEDIA_EXT or media is None:
        return bad + ["p14:media extension missing"], None
    link = part_.rels[videos[0].get(qn("r:link"))]
    embed = part_.rels[media.get(qn("r:embed"))]
    if link.is_external or embed.is_external or link.target_part is not embed.target_part:
        bad.append("video link and media embed are not the same embedded part")
    if link.reltype != RT.VIDEO or embed.reltype != RT.MEDIA:
        bad.append("wrong media relationship types")
    if embed.target_part.content_type != "video/mp4":
        bad.append("media is not video/mp4")
    if hashlib.sha256(embed.target_part.blob).digest() != hashlib.sha256(mp4.read_bytes()).digest():
        bad.append("embedded mp4 differs from the clip")
    poster = part_.related_part(pic.find("p:blipFill/a:blip", NS).get(qn("r:embed"))).blob

    with tempfile.NamedTemporaryFile(suffix=".mp4") as tmp:
        tmp.write(embed.target_part.blob)
        tmp.flush()
        d = colour_diff(np.asarray(Image.open(io.BytesIO(poster)).convert("RGB")), decode_frame(tmp.name, 0))
    if d[0] >= 1.5:
        bad.append(f"poster differs from the first video frame (mean {d[0]:.2f})")
    return bad, poster


def order(e):
    return [etree.QName(c).localname for c in e]


def check_slide(slide, seg, note, videos):
    """Returns (list of problems, poster bytes of the topmost video)."""
    bad = []
    el = slide._element
    shapes = list(slide.shapes)
    if len(shapes) != len(videos) + 2:
        return [f"{len(shapes)} shapes, want title, {len(videos)} video(s), cover"], None
    title, *movies, cover = shapes
    if not (title.is_placeholder and title.placeholder_format.type == PP_PLACEHOLDER.TITLE
            and title.text_frame.text == seg["title"]):
        bad.append("title placeholder wrong")
    if (cover.left, cover.top, cover.width, cover.height) != (0, 0, SLIDE_W, SLIDE_H):
        bad.append("cover is not full slide")
    if len(el.findall(".//a:videoFile", NS)) != len(videos):
        bad.append(f"not exactly {len(videos)} video(s)")
    poster, placed = None, []
    for movie, (mp4, _), (name, descr) in zip(movies, videos, video_names(seg, len(videos))):
        found, poster = check_video(slide, movie, name, descr, mp4)
        bad += [f"{name}: {b}" for b in found]
        placed.append((movie.shape_id, clip_ms(mp4)))

    sp = cover._element
    clr = sp.find("p:spPr/a:solidFill/a:srgbClr", NS)
    alpha = clr.find("a:alpha", NS) if clr is not None else None
    if (cover.name != COVER or alpha is None or alpha.get("val") != "0"
            or sp.find("p:spPr/a:ln/a:noFill", NS) is None or sp.find("p:style", NS) is not None
            or (sp.find(".//a:t", NS) is not None)):
        bad.append("cover rectangle wrong")

    trees = el.findall(qn("p:timing"))
    if len(trees) != 1 or canon(trees[0]) != canon(xml(timing(placed))):
        bad.append("timing tree wrong")
    if order(el) not in (["cSld", "clrMapOvr", "timing"], ["cSld", "clrMapOvr", "timing", "extLst"]):
        bad.append(f"slide children {order(el)} (a transition must not be there)")
    ids = [s.shape_id for s in shapes]
    if len(set(ids)) != len(ids):
        bad.append("duplicate shape ids")
    bg = el.find("p:cSld/p:bg/p:bgPr/a:solidFill/a:srgbClr", NS)
    if bg is None or bg.get("val") != BG:
        bad.append("background not set")
    if not slide.has_notes_slide or slide.notes_slide.notes_text_frame.text != note:
        bad.append("speaker notes wrong")
    return bad, poster


def check_package(path, count):
    bad = []
    with zipfile.ZipFile(path) as z:
        types = z.read("[Content_Types].xml").decode()
        if types.count("video/mp4") != 1:
            bad.append(f"video/mp4 declared {types.count('video/mp4')} times")
        names = z.namelist()
        n_media = sum(n.startswith("ppt/media/") and n.endswith(".mp4") for n in names)
        if n_media != count:
            bad.append(f"{n_media} embedded videos")
        for n in names:
            if not n.endswith(".xml"):
                continue
            data = z.read(n)
            if b"<p:transition" in data:
                bad.append(f"transition in {n}")
            if re.match(r"ppt/(slideMasters|slideLayouts)/[^/]+\.xml$", n) and f'val="{BG}"'.encode() not in data:
                bad.append(f"wrong background in {n}")
        if sum(bool(re.match(r"ppt/slideLayouts/[^/]+\.xml$", n)) for n in names) != 1:
            bad.append("more than one layout")
        props = z.read("ppt/presProps.xml").decode()
        if CTRLS_EXT not in props or not re.search(r'showMediaCtrls[^>]*val="0"', props):
            bad.append("media controls not hidden")
        theme = z.read("ppt/theme/theme1.xml").decode()
        if any(f'val="{v}"' not in theme for v in THEME.values()) or theme.count('typeface="Arial"') < 2:
            bad.append("theme colours/fonts wrong")
        app = z.read("docProps/app.xml").decode()
        if "<Company" in app:
            bad.append("company set")
    return bad


def check_render(path, posters):
    """LibreOffice -> PDF -> pages; every page must be the poster, edge to edge."""
    bad = []
    skill = skill_dir()
    with tempfile.TemporaryDirectory() as tmp:
        tmp = Path(tmp)
        src = tmp / "deck.pptx"
        src.write_bytes(path.read_bytes())
        subprocess.run([sys.executable, str(skill / "scripts/office/soffice.py"), "--headless", "--convert-to", "pdf",
                        "--outdir", str(tmp), str(src)], check=True, capture_output=True, timeout=600)
        subprocess.run(["pdftoppm", "-scale-to-x", str(W), "-scale-to-y", str(H), "-png", str(tmp / "deck.pdf"), str(tmp / "page")], check=True)
        info = subprocess.run(["pdfinfo", str(tmp / "deck.pdf")], check=True, capture_output=True, text=True).stdout
        pw, ph = (float(x) for x in re.search(r"Page size:\s+([\d.]+) x ([\d.]+)", info).groups())
        if abs(pw / ph - W / H) > 0.002:
            bad.append(f"PDF page is {pw} x {ph} pt, not 16:9")
        pages = sorted(tmp.glob("page-*.png"))
        if len(pages) != len(posters):
            return [f"PDF has {len(pages)} pages"]
        worst_mean = worst_edge = 0.0
        for i, (page, poster) in enumerate(zip(pages, posters), 1):
            a = Image.open(page).convert("RGB")
            if a.size != (W, H):
                bad.append(f"page {i} is {a.size}")
                continue
            a = np.asarray(a, np.float32)
            b = np.asarray(Image.open(io.BytesIO(poster)).convert("RGB"), np.float32)
            diff = np.abs(a - b)
            edges = [diff[:4], diff[-4:], diff[:, :4], diff[:, -4:]]
            mean, edge = float(diff.mean()), max(float(e.mean()) for e in edges)
            worst_mean, worst_edge = max(worst_mean, mean), max(worst_edge, edge)
            if mean > 4 or edge > 12:
                bad.append(f"page {i} is not the full-bleed poster (mean {mean:.1f}, edge {edge:.1f})")
        print(f"  render: {len(pages)} pages, worst mean diff {worst_mean:.2f}, worst edge diff {worst_edge:.2f}")
        if os.environ.get("DECK_KEEP_PAGES"):
            keep = Path(os.environ["DECK_KEEP_PAGES"])
            keep.mkdir(parents=True, exist_ok=True)
            for page in pages:
                (keep / page.name).write_bytes(page.read_bytes())
    return bad


def check(root, path, only=None, spare=False):
    if not path.is_file():
        sys.exit(f"no such file: {path}")
    items = inputs(root, only, spare)
    problems, posters = [], []

    def step(name, found):
        print(f"{'ok  ' if not found else 'FAIL'} {name}")
        problems.extend(found)
        for f in found:
            print(f"     - {f}")

    skill = skill_dir()
    if skill is None:
        step("validate.py", ["pptx skill scripts not found (set PPTX_SKILL)"])
    else:
        v = subprocess.run([sys.executable, str(skill / "scripts/office/validate.py"), str(path)],
                           capture_output=True, text=True)
        step("validate.py", [] if v.returncode == 0 else [(v.stdout + v.stderr).strip()])

    prs = Presentation(str(path))
    found = []
    if (prs.slide_width, prs.slide_height) != (SLIDE_W, SLIDE_H):
        found.append("slide size")
    cp = prs.core_properties
    if (cp.title, cp.language, cp.author, cp.last_modified_by) != (TITLE, LANG, "", ""):
        found.append(f"document properties: {(cp.title, cp.language, cp.author, cp.last_modified_by)}")
    if len(prs.slides) != len(items):
        found.append(f"{len(prs.slides)} slides, want {len(items)}")
    step("python-pptx reopens; size and properties", found)

    found = []
    for n, (slide, item) in enumerate(zip(prs.slides, items), 1):
        bad, poster = check_slide(slide, *item)
        found += [f"slide {n}: {b}" for b in bad]
        posters.append(poster)
    step("slides: video, title, cover, timing, notes, media hash, poster", found)
    step("package: content types, backgrounds, controls, theme", check_package(path, sum(len(videos) for _, _, videos in items)))
    if skill is not None and all(posters):
        step("LibreOffice render", check_render(path, posters))
    report_size(path)
    if problems:
        sys.exit(f"{len(problems)} problem(s)")
    print("all checks passed")


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--root", default=str(PROJ / "out"), help="folder holding clips/ (default: out)")
    ap.add_argument("--out", help=f"pptx to write (default: <root>/{FILENAME})")
    ap.add_argument("--only", nargs="+", help="these slides only (tests)")
    ap.add_argument("--spare", action="store_true", help=f"the spare deck of two ordinary videos per slide ({SPARE})")
    ap.add_argument("--check", nargs="?", const="", metavar="FILE", help="verify a finished file instead of building")
    ap.add_argument("--timeline", type=Path, help="another timeline.json (tests)")
    args = ap.parse_args()
    encode.TIMELINE = args.timeline or encode.TIMELINE
    root = Path(args.root).resolve()
    out = Path(args.out).resolve() if args.out else root / (SPARE if args.spare else FILENAME)
    if args.check is None:
        build(root, out, args.only, args.spare)
    else:
        check(root, Path(args.check).resolve() if args.check else out, args.only, args.spare)


if __name__ == "__main__":
    main()

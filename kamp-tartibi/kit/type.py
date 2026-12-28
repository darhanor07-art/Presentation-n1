"""Inter, shaped by HarfBuzz (kerning), as vector paths in world px.

Line(text, font, size): font = 'head' (InterDisplay SemiBold), 'sub' (InterDisplay Medium), 'label' (Inter Medium).
.width  .path (origin = left end of the baseline)  .glyphs [(char, x, path at origin x=0)]  .words [(x, Line)]  .ink() -> skia.Rect
Draw it with Frame.text / rise / wipe / stamp / reveal (kit/stage.py).
"""
from functools import lru_cache

import skia
import uharfbuzz as hb

DIR = '/usr/share/fonts/opentype/inter/'
FILES = {'head': 'InterDisplay-SemiBold.otf', 'sub': 'InterDisplay-Medium.otf', 'label': 'Inter-Medium.otf'}
INK, INK2 = (17, 31, 70), (58, 74, 110)
HEAD, HEAD_PITCH, SUB, SUB_PITCH = 86, 100, 50, 62


@lru_cache(None)
def _face(name):
    face = hb.Face(hb.Blob.from_file_path(DIR + FILES[name]))
    return skia.Typeface.MakeFromFile(DIR + FILES[name]), face, hb.Font(face)


@lru_cache(None)
def font(name, size):
    f = skia.Font(_face(name)[0], size)
    f.setSubpixel(True)
    f.setHinting(skia.FontHinting.kNone)
    f.setLinearMetrics(True)
    return f


class Line:
    def __init__(self, text, name='head', size=HEAD):
        self.text, self.name, self.size = text, name, size
        _, face, shaper = _face(name)
        buf = hb.Buffer()
        buf.add_str(text)
        buf.guess_segment_properties()
        hb.shape(shaper, buf, {'kern': True, 'liga': False})
        k, f, x = size / face.upem, font(name, size), 0.0
        self.glyphs, self.path = [], skia.Path()
        for info, pos in zip(buf.glyph_infos, buf.glyph_positions):
            p = f.getPath(info.codepoint)
            if p is not None and not p.isEmpty():
                p = skia.Path(p)
                p.offset(pos.x_offset * k, -pos.y_offset * k)
                self.glyphs.append((text[info.cluster], x, p))
                self.path.addPath(p, x, 0)
            x += pos.x_advance * k
        self.width = x
        self.x_height = f.getMetrics().fXHeight

    @property
    def words(self):
        out, at = [], 0
        for w in self.text.split(' '):
            x = Line(self.text[:at], self.name, self.size).width if at else 0.0
            out.append((x, line(w, self.name, self.size)))
            at += len(w) + 1
        return out

    def ink(self):
        return self.path.computeTightBounds()


@lru_cache(512)
def line(text, name='head', size=HEAD):
    """Line(), cached."""
    return Line(text, name, size)

#!/usr/bin/env python3
"""Make a clip go on for minutes without growing: the living loop is stored once and played again and again.

An MP4 is a heap of coded pictures plus an index that says which bytes to show when. Nothing forbids the index to point at the same bytes many times.
So the file holds the action, ONE pass of the loop and one period of its sound; the index then repeats the loop. For the player it is an ordinary long clip:
there is no jump back, no pause, no "loop until stopped" (PowerPoint stutters at each restart and some versions stop after a few rounds).
The loop has to begin with an IDR picture (closed GOP), which tools/encode.py takes care of.

  python3 tools/mp4loop.py in.mp4 out.mp4 --action 360 --loop 120 --seconds 600
"""
import argparse
import struct
from pathlib import Path

CONTAINERS = {b"moov", b"trak", b"mdia", b"minf", b"stbl", b"edts"}


def boxes(b, a=0, e=None):
    """[(type, header length, start, end)] of the boxes in b[a:e]"""
    out, e = [], len(b) if e is None else e
    while a < e:
        n, t = struct.unpack_from(">I4s", b, a)
        h = 8
        if n == 1:
            n, h = struct.unpack_from(">Q", b, a + 8)[0], 16
        elif n == 0:
            n = e - a
        out.append((t, h, a, a + n))
        a += n
    return out


def box(t, *parts):
    body = b"".join(parts)
    return struct.pack(">I4s", 8 + len(body), t) + body


def child(b, rng, *path):
    """body range of the box at path inside rng"""
    a, e = rng
    for t in path:
        hit = [(s + h, end) for typ, h, s, end in boxes(b, a, e) if typ == t]
        if not hit:
            return None
        a, e = hit[0]
    return a, e


class Track:
    def __init__(self, b, rng):
        self.b, self.rng = b, rng
        stbl = child(b, rng, b"mdia", b"minf", b"stbl")
        get = lambda t: (lambda r: None if r is None else b[r[0]:r[1]])(child(b, stbl, t))
        a, _ = child(b, rng, b"mdia", b"hdlr")
        self.kind = b[a + 8:a + 12].decode()
        a, _ = child(b, rng, b"mdia", b"mdhd")
        if b[a]:
            raise ValueError("64-bit mdhd is not handled")
        self.scale = struct.unpack_from(">I", b, a + 12)[0]
        sz = get(b"stsz")
        fixed, n = struct.unpack_from(">II", sz, 4)
        self.size = [fixed] * n if fixed else list(struct.unpack_from(f">{n}I", sz, 12))
        tt = get(b"stts")
        self.delta = []
        for i in range(struct.unpack_from(">I", tt, 4)[0]):
            c, d = struct.unpack_from(">II", tt, 8 + 8 * i)
            self.delta += [d] * c
        ct = get(b"ctts")
        self.ctts_v = ct[0] if ct else 0
        self.shift = None
        if ct:
            self.shift = []
            for i in range(struct.unpack_from(">I", ct, 4)[0]):
                c, d = struct.unpack_from(">Ii" if ct[0] else ">II", ct, 8 + 8 * i)
                self.shift += [d] * c
        ss = get(b"stss")
        self.sync = None if ss is None else {x - 1 for x in struct.unpack_from(f">{struct.unpack_from('>I', ss, 4)[0]}I", ss, 8)}
        co = get(b"stco")
        cnt = struct.unpack_from(">I", co, 4)[0] if co else None
        off = struct.unpack_from(f">{cnt}I", co, 8) if co else (lambda c: struct.unpack_from(f">{struct.unpack_from('>I', c, 4)[0]}Q", c, 8))(get(b"co64"))
        sc = get(b"stsc")
        m = struct.unpack_from(">I", sc, 4)[0]
        runs = [struct.unpack_from(">III", sc, 8 + 12 * i) for i in range(m)]
        self.pos, k = [], 0
        for i, (first, per, _) in enumerate(runs):
            last = runs[i + 1][0] - 1 if i + 1 < m else len(off)
            for c in range(first - 1, last):
                p = off[c]
                for _ in range(per):
                    self.pos.append(p)
                    p += self.size[k]
                    k += 1
        if k != n:
            raise ValueError("sample tables do not add up")

    def data(self, i):
        return self.b[self.pos[i]:self.pos[i] + self.size[i]]


def runs(xs):
    out = []
    for x in xs:
        if out and out[-1][1] == x:
            out[-1][0] += 1
        else:
            out.append([1, x])
    return out


def repeat(src, dst, action, loop, seconds, fps=30, audio_start=None, audio_period=None, extra=None):
    """video: samples 0..action-1 once, then action..action+loop-1 again and again for about `seconds`; audio: samples before audio_start once, then audio_period samples again and again"""
    b = Path(src).read_bytes()
    top = {t: (a + h, e) for t, h, a, e in boxes(b)}
    moov = top[b"moov"]
    tracks = [Track(b, (a + h, e)) for t, h, a, e in boxes(b, *moov) if t == b"trak"]
    v = next(t for t in tracks if t.kind == "vide")
    s = next((t for t in tracks if t.kind == "soun"), None)
    if len(v.size) < action + loop or len(set(v.delta)) != 1:
        raise ValueError(f"{src}: {len(v.size)} pictures, want {action + loop} at a constant rate")
    if v.sync is None or action not in v.sync:
        raise ValueError(f"{src}: the loop does not start with a key picture")
    cycles = max(1, round(seconds * fps / loop))
    order_v = list(range(action)) + [action + j for _ in range(cycles) for j in range(loop)]
    total = len(order_v) / fps
    order = {id(v): order_v}
    if s:
        want = int(total * s.scale / s.delta[0]) + 1
        if audio_period:
            if len(s.size) < audio_start + audio_period:
                raise ValueError(f"{src}: sound too short to repeat")
            order[id(s)] = [i if i < audio_start else audio_start + (i - audio_start) % audio_period for i in range(want)]
        else:
            order[id(s)] = list(range(min(want, len(s.size))))

    # the heap: every stored sample once, picture and sound woven together while the action runs
    heap, place, cuts = bytearray(), {id(t): {} for t in tracks}, {id(t): set() for t in tracks}
    used = {id(t): sorted(set(order[id(t)])) for t in tracks}
    step_v, step_a = 15, 0 if not s else max(1, round(0.5 * s.scale / s.delta[0]))
    iv = ia = 0
    while iv < len(used[id(v)]) or (s and ia < len(used[id(s)])):
        for t, step in ((v, step_v), (s, step_a)):
            if not t:
                continue
            i = iv if t is v else ia
            part = used[id(t)][i:i + step]
            stop = action if t is v else (audio_start or 0)
            part = [x for x in part if x < stop] if part and part[0] < stop else part    # a chunk never crosses the start of the loop
            if part:
                cuts[id(t)].add(part[0])
            for x in part:
                place[id(t)][x] = len(heap)
                heap += t.data(x)
            if t is v:
                iv += len(part)
            else:
                ia += len(part)

    def rebuild(shift):
        out = []
        for typ, h, a, e in boxes(b, *moov):
            if typ == b"mvhd":
                m = bytearray(b[a:e])
                scale = struct.unpack_from(">I", m, h + 12)[0]
                struct.pack_into(">I", m, h + 16, round(total * scale))
                out.append(bytes(m))
                mv = scale
            elif typ == b"trak":
                t = next(q for q in tracks if q.rng == (a + h, e))
                out.append(box(b"trak", trak(t, mv, shift)))
            else:
                out.append(b[a:e])
        return box(b"moov", *out)

    def trak(t, mv, shift):
        out, seq = [], order[id(t)]
        length = sum(t.delta[i] for i in seq)
        for typ, h, a, e in boxes(b, *t.rng):
            c = bytearray(b[a:e])
            if typ == b"tkhd":
                struct.pack_into(">I", c, h + 20, round(total * mv))
            elif typ == b"edts":
                ea, _ = child(bytes(c), (h, len(c)), b"elst")
                n = struct.unpack_from(">I", c, ea + 4)[0]
                struct.pack_into(">I", c, ea + 8 + 12 * (n - 1), round(total * mv))
            elif typ == b"mdia":
                inner = []
                for ty, hh, aa, ee in boxes(b, a + h, e):
                    d = bytearray(b[aa:ee])
                    if ty == b"mdhd":
                        struct.pack_into(">I", d, hh + 16, length)
                    elif ty == b"minf":
                        keep = [b[p:q] if tt != b"stbl" else box(b"stbl", stbl(t, seq, shift, (p + k, q))) for tt, k, p, q in boxes(b, aa + hh, ee)]
                        d = box(b"minf", *keep)
                    inner.append(bytes(d))
                c = box(b"mdia", *inner)
            out.append(bytes(c))
        return b"".join(out)

    def stbl(t, seq, shift, rng):
        out = [b[a:e] for typ, h, a, e in boxes(b, *rng) if typ == b"stsd"]
        r = runs(t.delta[i] for i in seq)
        out.append(box(b"stts", struct.pack(">II", 0, len(r)), *(struct.pack(">II", n, d) for n, d in r)))
        if t.sync is not None:
            k = [n + 1 for n, i in enumerate(seq) if i in t.sync]
            out.append(box(b"stss", struct.pack(">II", 0, len(k)), struct.pack(f">{len(k)}I", *k)))
        if t.shift is not None:
            r = runs(t.shift[i] for i in seq)
            out.append(box(b"ctts", struct.pack(">BBHI", t.ctts_v, 0, 0, len(r)), *(struct.pack(">Ii" if t.ctts_v else ">II", n, d) for n, d in r)))
        chunks = []
        for i in seq:
            if chunks and i not in cuts[id(t)] and chunks[-1][-1] + 1 == i:
                chunks[-1].append(i)
            else:
                chunks.append([i])
        sc, last = [], None
        for n, c in enumerate(chunks):
            if len(c) != last:
                sc.append((n + 1, len(c), 1))
                last = len(c)
        out.append(box(b"stsc", struct.pack(">II", 0, len(sc)), *(struct.pack(">III", *x) for x in sc)))
        out.append(box(b"stsz", struct.pack(">III", 0, 0, len(seq)), struct.pack(f">{len(seq)}I", *(t.size[i] for i in seq))))
        out.append(box(b"stco", struct.pack(">II", 0, len(chunks)), struct.pack(f">{len(chunks)}I", *(shift + place[id(t)][c[0]] for c in chunks))))
        out += [b[a:e] for typ, h, a, e in boxes(b, *rng) if typ in (b"sgpd",)]
        return b"".join(out)

    ftyp = b[top[b"ftyp"][0] - 8:top[b"ftyp"][1]]
    size = len(rebuild(0))
    head = ftyp + rebuild(len(ftyp) + size + 8)
    if len(heap) + len(head) >= 2 ** 32:
        raise ValueError("too big for 32-bit offsets")
    Path(dst).write_bytes(head + struct.pack(">I4s", 8 + len(heap), b"mdat") + heap)
    return dict(pictures=len(order_v), seconds=total, cycles=cycles, index=len(head), data=len(heap))


if __name__ == "__main__":
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("src"), ap.add_argument("dst")
    ap.add_argument("--action", type=int, required=True), ap.add_argument("--loop", type=int, required=True)
    ap.add_argument("--seconds", type=float, default=600)
    ap.add_argument("--audio-start", type=int), ap.add_argument("--audio-period", type=int)
    q = ap.parse_args()
    print(repeat(q.src, q.dst, q.action, q.loop, q.seconds, audio_start=q.audio_start, audio_period=q.audio_period))

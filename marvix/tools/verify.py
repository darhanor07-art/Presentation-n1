"""marvix/tools/verify.py — re-run every reference measurement on a clone video and score it.

usage: python3 -I marvix/tools/verify.py --ref <dir with ref meas *.json> --clone <clone.mp4> [--ids a,b] [--shift-ms 0] [--out report.md]
Each ref JSON holds {spec, series}. The same spec (window, ROI, mask, property) is measured on the clone, then:
  t10/t50/t90 = first time the curve passes 10/50/90 % of its start→end change (start/end = median of first/last 4 valid pts)
  dt50 = clone t50 − ref t50 (ms) ; nrmse = RMSE of the two curves normalised by the reference range ; ratio = clone change / ref change
PASS when |dt50| ≤ 80 ms, nrmse ≤ 0.15 and 0.8 ≤ ratio ≤ 1.25 (for 'luma'/'sharp'/'area' rows only dt50 + nrmse ≤ 0.25 are used).
Optional files next to the reference JSONs:
  _windows.json {"row_id": [from_ms, to_ms], ...} — score only this part of the window (the motion segment the row is
                about; excludes frames of the previous scene or later frames where another element enters the ROI).
  _info.json    {"row_id": "reason", ...} — rows that depend on photographic content a stand-in cannot reproduce;
                printed as INFO and not counted. Every entry must carry its reason."""
import sys, os, json, glob, argparse
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import measure  # noqa: E402

def crossing(ts, vs, frac):
    v = [x for x in vs if x is not None]
    if len(v) < 6: return None, None, None
    a, b = float(np.median(v[:4])), float(np.median(v[-4:]))
    if abs(b - a) < 1e-6: return None, a, b
    for t, x in zip(ts, vs):
        if x is None: continue
        if (x - a) / (b - a) >= frac: return t, a, b
    return None, a, b

def score(ref, clo):
    rt = [t for t, _ in ref]; rv = [v for _, v in ref]; cv_map = {round(t): v for t, v in clo}
    cv = [cv_map.get(round(t)) for t in rt]
    out = {}
    for f in (0.1, 0.5, 0.9):
        r, ra, rb = crossing(rt, rv, f); c, ca, cb = crossing(rt, cv, f)
        out[f'r{int(f*100)}'] = r; out[f'c{int(f*100)}'] = c
    _, ra, rb = crossing(rt, rv, 0.5); _, ca, cb = crossing(rt, cv, 0.5)
    pairs = [(a, b) for a, b in zip(rv, cv) if a is not None and b is not None]
    rng = (max(x for x in rv if x is not None) - min(x for x in rv if x is not None)) if any(x is not None for x in rv) else 1
    out['nrmse'] = float(np.sqrt(np.mean([(a - b) ** 2 for a, b in pairs])) / (rng or 1)) if pairs else None
    out['ratio'] = (cb - ca) / (rb - ra) if None not in (ra, rb, ca, cb) and abs(rb - ra) > 1e-6 else None
    out['dt50'] = out['c50'] - out['r50'] if out['r50'] is not None and out['c50'] is not None else None
    return out

ap = argparse.ArgumentParser(); ap.add_argument('--ref', required=True); ap.add_argument('--clone', required=True)
ap.add_argument('--ids', default=''); ap.add_argument('--shift-ms', type=float, default=0); ap.add_argument('--out', default='')
a = ap.parse_args()
want = set(x for x in a.ids.split(',') if x)
wpath = os.path.join(a.ref, '_windows.json'); ipath = os.path.join(a.ref, '_info.json')
windows = json.load(open(wpath)) if os.path.exists(wpath) else {}
info = json.load(open(ipath)) if os.path.exists(ipath) else {}
rows = []
for p in sorted(glob.glob(os.path.join(a.ref, '*.json'))):
    if os.path.basename(p).startswith('_'): continue
    R = json.load(open(p)); m = dict(R['spec'])
    if want and R['id'] not in want: continue
    m['t0'] = m['t0'] + a.shift_ms / 1000; m['t1'] = m['t1'] + a.shift_ms / 1000
    clo, _ = measure.run(m, video=a.clone)
    ref_ser = R['series']
    if R['id'] in windows:
        lo, hi = windows[R['id']]
        ref_ser = [[t, v] for t, v in ref_ser if lo <= t <= hi]; clo = [[t, v] for t, v in clo if lo <= t <= hi]
    s = score(ref_ser, clo)
    loose = m['method'] in ('luma', 'sharp') or m.get('prop') == 'area'
    ok = s['dt50'] is not None and abs(s['dt50']) <= 80 and s['nrmse'] is not None and s['nrmse'] <= (0.25 if loose else 0.15) \
         and (loose or (s['ratio'] is not None and 0.8 <= s['ratio'] <= 1.25))
    rows.append((R['id'], s, 'INFO' if R['id'] in info else ok))
fmt = lambda x, d=0: '—' if x is None else (f'{x:.{d}f}')
lines = ['| row | ref t10/t50/t90 ms | clone t10/t50/t90 ms | Δt50 ms | nRMSE | change ratio | result |', '|---|---|---|---|---|---|---|']
for i, s, ok in rows:
    lines.append(f"| {i} | {fmt(s['r10'])}/{fmt(s['r50'])}/{fmt(s['r90'])} | {fmt(s['c10'])}/{fmt(s['c50'])}/{fmt(s['c90'])} | "
                 f"{fmt(s['dt50'])} | {fmt(s['nrmse'],3)} | {fmt(s['ratio'],2)} | {ok if ok == 'INFO' else ('PASS' if ok else 'FAIL')} |")
counted = [ok for *_, ok in rows if ok != 'INFO']
lines.append(f"\n{sum(1 for ok in counted if ok is True)}/{len(counted)} rows pass ({len(rows) - len(counted)} INFO rows not counted: " +
             '; '.join(f"{i}: {info[i]}" for i, _, ok in rows if ok == 'INFO') + ')')
txt = '\n'.join(lines); print(txt)
if a.out: open(a.out, 'w').write(txt + '\n')

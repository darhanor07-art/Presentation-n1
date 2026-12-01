/* =====================================================================
   manhwa-rain / paint/figure.js  —  FK: procedural FIGURE KIT (practice of .claude/skills/figure-painting)
   ---------------------------------------------------------------------
   Everything is deterministic. Geometry is built in PIXELS of the target layer (1x logical coords; the layer is
   created by L.layer and pre-scaled by q, so never scale it again). s = head height in px.

   POSE / BODY
     FK.pose({s,x,groundY,heads,gender:'f'|'m',view:'front'|'back'|'side',weightLeg:'L'|'R',hipTilt,shoulderTilt,
              stride,lean,bow,headTilt,nod,arms:{L,R}, freeFwd,lift})  -> pose
         x = plumb line (weight ankle == neck pit). Angles in degrees. arm spec: 'hang' | 'pockets' | {u,f,hand}
         (u,f = absolute upper-arm / forearm angle, 0 = straight down, + toward screen-right).
         pose.B(v,u): body frame point (v = head units down the spine from the pit, u = lateral head units,
         tilts blend shoulder->hip, skirt continues down the pelvis axis).   pose.J = joints (px).
     FK.mannequin(pose) -> parts [{name,pts,kind}]        FK.silhouette(parts) -> Path2D (union)
   GARMENTS (return forms)
     FK.legs(pose,o) FK.boots(pose,o) FK.raincoat(pose,o) FK.longCoat(pose,o) FK.headFront(pose,o)
   PAINT
     FK.paintFigure(c, forms, {light:{dir,color,amb}, rim, ground, ...}) -> {rim:layer}
     FK.paintMannequin(c, pose, parts, o)       clay study figure + construction lines
     FK.reflect(c, groundY, o)                  vertical wet reflection of what is on layer c
     FK.crowdFigure(c, {x,horizonY,footY,color,umbrella,seed,accent})
   ===================================================================== */
(function () {
  'use strict';
  const P = PAINT, L = P.lib;
  const FK = (window.FK = {});
  const PI = Math.PI, sin = Math.sin, cos = Math.cos, sqrt = Math.sqrt, abs = Math.abs, hyp = Math.hypot, D = PI / 180;
  const lerp = (a, b, t) => a + (b - a) * t;
  const ss = (a, b, v) => L.smoothstep(a, b, v);
  const nrm = (a) => { const l = hyp(a[0], a[1]) || 1; return [a[0] / l, a[1] / l]; };
  const area = (pts) => { let a = 0; for (let i = 0; i < pts.length; i++) { const p = pts[i], q = pts[(i + 1) % pts.length]; a += p[0] * q[1] - q[0] * p[1]; } return a / 2; };
  const orient = (pts) => (area(pts) < 0 ? pts.slice().reverse() : pts);
  const sm = (pts, st = 5) => orient(L.smooth(pts, true, st));
  const pathOf = (pts) => { const p = new Path2D(); pts.forEach((q, i) => (i ? p.lineTo(q[0], q[1]) : p.moveTo(q[0], q[1]))); p.closePath(); return p; };
  FK.pathOf = pathOf;
  const ang = (a) => [sin(a * D), cos(a * D)]; // 0 = down, + = screen right
  function ell(cx, cy, rx, ry, rot = 0, n = 30) { const o = [], c = cos(rot), s = sin(rot); for (let i = 0; i < n; i++) { const a = i / n * PI * 2, x = cos(a) * rx, y = sin(a) * ry; o.push([cx + x * c - y * s, cy + x * s + y * c]); } return orient(o); }
  // tapered capsule along a polyline (radii per control point), round caps
  function limb(ctr, rad, o = {}) {
    const st = o.steps || 6, n = ctr.length; const c = L.smooth(ctr, false, st);
    const r = c.map((_, j) => { const f = Math.min(j / st, n - 1 - 1e-9), i = Math.floor(f), t = f - i, tt = t * t * (3 - 2 * t); return lerp(rad[i], rad[Math.min(i + 1, n - 1)], tt); });
    const N = c.length, T = [], Ls = [], Rs = [];
    for (let i = 0; i < N; i++) { const a = c[Math.max(0, i - 1)], b = c[Math.min(N - 1, i + 1)], t = nrm([b[0] - a[0], b[1] - a[1]]); T.push(t); const nn = [-t[1], t[0]]; Ls.push([c[i][0] + nn[0] * r[i], c[i][1] + nn[1] * r[i]]); Rs.push([c[i][0] - nn[0] * r[i], c[i][1] - nn[1] * r[i]]); }
    const out = Ls.slice(), e = N - 1;
    for (let k = 1; k < 7; k++) { const f = k / 7 * PI, nn = [-T[e][1], T[e][0]]; out.push([c[e][0] + nn[0] * r[e] * cos(f) + T[e][0] * r[e] * sin(f), c[e][1] + nn[1] * r[e] * cos(f) + T[e][1] * r[e] * sin(f)]); }
    for (let i = N - 1; i >= 0; i--) out.push(Rs[i]);
    for (let k = 1; k < 7; k++) { const f = k / 7 * PI, nn = [-T[0][1], T[0][0]]; out.push([c[0][0] - nn[0] * r[0] * cos(f) - T[0][0] * r[0] * sin(f), c[0][1] - nn[1] * r[0] * cos(f) - T[0][1] * r[0] * sin(f)]); }
    return orient(out);
  }
  const along = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t)];
  // two-bone IK; side picks which of the two solutions: the one whose joint x is further toward dirX (+1 right, -1 left)
  function ik(a, b, L1, L2, dirX) {
    let dx = b[0] - a[0], dy = b[1] - a[1], d = hyp(dx, dy) || 1e-6; d = Math.min(d, (L1 + L2) * .9995); d = Math.max(d, abs(L1 - L2) + 1e-3);
    const ux = dx / (hyp(dx, dy) || 1e-6), uy = dy / (hyp(dx, dy) || 1e-6), x = (d * d + L1 * L1 - L2 * L2) / (2 * d), h = sqrt(Math.max(0, L1 * L1 - x * x));
    const mx = a[0] + ux * x, my = a[1] + uy * x, c1 = [mx - uy * h, my + ux * h], c2 = [mx + uy * h, my - ux * h];
    return ((c1[0] - mx) * dirX >= (c2[0] - mx) * dirX) ? c1 : c2;
  }
  const rotv = (v, a) => [v[0] * cos(a) - v[1] * sin(a), v[0] * sin(a) + v[1] * cos(a)];

  /* =========================== POSE =========================== */
  FK.pose = function (o) {
    const s = o.s, heads = o.heads || 7.5, g = o.gender || 'f', view = o.view || 'front';
    if (view === 'side') return sidePose(o);
    const sw = o.weightLeg === 'L' ? -1 : 1, G = o.groundY, X = o.x, top = G - heads * s;
    const crotch = heads / 2, kneeD = crotch + .44 * (heads - crotch), ankD = crotch + .893 * (heads - crotch), pitD = g === 'f' ? 1.4 : 1.45, hipJd = crotch - .42;
    const hipJ = g === 'f' ? .40 : .36, shJ = g === 'f' ? .6 : .78;
    const thS = sw * (o.shoulderTilt === undefined ? 4 : o.shoulderTilt) * D, thH = -sw * (o.hipTilt === undefined ? 6 : o.hipTilt) * D;
    const Lt = (kneeD - hipJd) * s, Ls = (ankD - kneeD) * s, Lleg = Lt + Ls;
    const ankW = [X, G - (heads - ankD) * s]; // weight ankle under the pit
    const legIn = (o.legIn === undefined ? .3 : o.legIn) * s;
    const wHip = [X + sw * legIn, ankW[1] - sqrt(Lleg * Lleg - legIn * legIn) * .992];
    const pel = [wHip[0] - sw * hipJ * s * cos(thH), wHip[1] - sw * hipJ * s * sin(thH)];
    const fHip = [pel[0] - sw * hipJ * s * cos(thH), pel[1] - sw * hipJ * s * sin(thH)];
    const pit = [X + (o.lean || 0) * s, top + pitD * s];
    // free leg
    const stride = (o.stride === undefined ? .95 : o.stride) * s;
    let ankF = [X - sw * stride, ankW[1] + (o.freeFwd === undefined ? .1 : o.freeFwd) * s - (o.lift || 0) * s];
    { const dy = ankF[1] - fHip[1], maxd = Lleg * .985; let dx = ankF[0] - fHip[0]; if (hyp(dx, dy) > maxd) { dx = Math.sign(dx) * sqrt(Math.max(0, maxd * maxd - dy * dy)); ankF[0] = fHip[0] + dx; } }
    const kneeW = ik(wHip, ankW, Lt, Ls, sw), kneeF = ik(fHip, ankF, Lt, Ls, sw);
    // spine
    const bow = (o.bow === undefined ? .07 : o.bow) * s;
    const chest = [lerp(pit[0], pel[0], .3) + sw * bow * .4, lerp(pit[1], pel[1], .3)], waist = [lerp(pit[0], pel[0], .68) - sw * bow, lerp(pit[1], pel[1], .68)];
    const spl = L.smooth([pit, chest, waist, pel], false, 24), cum = [0]; for (let i = 1; i < spl.length; i++) cum.push(cum[i - 1] + hyp(spl[i][0] - spl[i - 1][0], spl[i][1] - spl[i - 1][1]));
    const total = cum[cum.length - 1], spineH = total / s;
    const axv = (t) => [-sin(t), cos(t)];
    const midAnk = (ankW[0] + ankF[0]) / 2, ankLen = (ankW[1] - pel[1]);
    const thv = (v) => (v <= 0 ? thS : v >= spineH ? thH : lerp(thS, thH, ss(.15 * spineH, .95 * spineH, v)));
    const C = (v) => {
      const d = v * s;
      if (d <= 0) { const a = axv(thS); return [pit[0] + a[0] * d, pit[1] + a[1] * d]; }
      if (d >= total) { const a = axv(thH), e = d - total; return [pel[0] + a[0] * e + (midAnk - pel[0]) * Math.min(1, Math.pow(e / ankLen, 1.4)) * .85, pel[1] + a[1] * e]; }
      let lo = 0, hi = cum.length - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (cum[m] <= d) lo = m; else hi = m; }
      const t = (d - cum[lo]) / ((cum[hi] - cum[lo]) || 1); return [lerp(spl[lo][0], spl[hi][0], t), lerp(spl[lo][1], spl[hi][1], t)];
    };
    const B = (v, u) => { const c = C(v), t = thv(v); return [c[0] + cos(t) * u * s, c[1] + sin(t) * u * s]; };
    // shoulders / arms
    const eS = [cos(thS), sin(thS)], shDrop = (o.shDrop === undefined ? .26 : o.shDrop) * s;
    const shL = [pit[0] - eS[0] * shJ * s, pit[1] - eS[1] * shJ * s + shDrop], shR = [pit[0] + eS[0] * shJ * s, pit[1] + eS[1] * shJ * s + shDrop];
    const Lu = 1.2 * s, Lf = 1.1 * s, handL = .75 * s;
    const arms = {};
    [[-1, 'L', shL], [1, 'R', shR]].forEach(([sd, key, sh]) => {
      let spec = (o.arms && o.arms[key]) || 'hang'; let el, wr;
      if (spec === 'hang') spec = { u: sd * 7, f: sd * 3 };
      if (spec === 'pockets') {
        const tgt = [pel[0] + sd * (o.pocketX === undefined ? .62 : o.pocketX) * s * cos(thH), pel[1] - (o.pocketY === undefined ? .1 : o.pocketY) * s];
        el = ik(sh, tgt, Lu, Lf, sd); wr = [tgt[0], tgt[1]]; spec = { pocket: true };
      } else { const a1 = ang(spec.u), a2 = ang(spec.f); el = [sh[0] + a1[0] * Lu, sh[1] + a1[1] * Lu]; wr = [el[0] + a2[0] * Lf, el[1] + a2[1] * Lf]; }
      const fd = nrm([wr[0] - el[0], wr[1] - el[1]]); arms[key] = { sh, el, wr, fd, pocket: !!spec.pocket, hand: spec.hand };
    });
    // head
    const hT = (o.headTilt || 0) * D, nod = o.nod || 0;
    const headC = (() => { const v = rotv([0, -(.88 - .14 * nod) * s], hT); return [pit[0] + v[0] + (o.headShift || 0) * s, pit[1] + v[1]]; })();
    const nape = (() => { const v = rotv([0, (g === 'f' ? .27 : .3) * s], hT); return [headC[0] + v[0], headC[1] + v[1]]; })();
    const pose = { s, heads, g, view, sw, G, X, top, thS, thH, pit, pel, chest, waist, hipJ, shJ, spineH, C, B, thv, arms, headC, headTilt: hT, nod, nape, pitD, crotch, kneeD, ankD,
      J: { wHip, fHip, kneeW, kneeF, ankW, ankF, shL, shR }, legs: sw === 1 ? { R: { hip: wHip, knee: kneeW, ank: ankW, weight: true }, L: { hip: fHip, knee: kneeF, ank: ankF } } : { L: { hip: wHip, knee: kneeW, ank: ankW, weight: true }, R: { hip: fHip, knee: kneeF, ank: ankF } } };
    pose.lm = { chin: top + 1 * s, pit: top + pitD * s, bust: top + 2.0 * s, waist: top + 2.7 * s, navel: top + 3.0 * s, crotch: top + crotch * s, knee: top + kneeD * s, ankle: top + ankD * s };
    return pose;
  };

  function sidePose(o) {
    const s = o.s, heads = o.heads || 7.25, g = o.gender || 'f', G = o.groundY, X = o.x, top = G - heads * s, curve = o.curve === undefined ? 1 : o.curve;
    const crotch = heads / 2, kneeD = crotch + .44 * (heads - crotch), ankD = crotch + .893 * (heads - crotch), hipJd = crotch - .42;
    const P2 = (u, d) => [X + u * s, top + d * s];
    const pit = P2(-.02, 1.42), hipW = P2(.02, hipJd);
    const headC = P2(.2 + .06 * curve, .5), nape = P2(-.08 + .2, .78), neckBase = P2(-.12, 1.28);
    const shJ = P2(-.04, 1.62), ankW = P2(0, ankD), kneeW = P2(.03, kneeD), hipF = P2(.02, hipJd);
    const kneeF = P2(.3, kneeD - .06), ankF = P2(-.28, ankD - .24);
    const Lu = 1.2 * s, Lf = 1.1 * s, a1 = ang(o.armU === undefined ? 6 : o.armU), a2 = ang(o.armF === undefined ? 14 : o.armF);
    const el = [shJ[0] + a1[0] * Lu, shJ[1] + a1[1] * Lu], wr = [el[0] + a2[0] * Lf, el[1] + a2[1] * Lf];
    return { s, heads, g, view: 'side', G, X, top, pit, hipW, headC, nape, neckBase, shJ, ankW, kneeW, hipF, kneeF, ankF, el, wr, fd: nrm([wr[0] - el[0], wr[1] - el[1]]), P2, crotch, kneeD, ankD, curve,
      lm: { chin: top + s, pit: top + 1.42 * s, bust: top + 2.0 * s, waist: top + 2.7 * s, navel: top + 3 * s, crotch: top + crotch * s, knee: top + kneeD * s, ankle: top + ankD * s } };
  }

  /* =========================== MANNEQUIN =========================== */
  function headPts(c, s, tilt, view, nod) {
    const rx = .37 * s, ry = .5 * s * (1 - .1 * (nod || 0)), pts = [], n = 40;
    for (let i = 0; i < n; i++) { const a = i / n * PI * 2, x = cos(a), y = sin(a); let k = 1; if (y > 0) k = view === 'back' ? 1 - .2 * y * y : 1 - .34 * Math.pow(y, 2.4); const p = rotv([x * rx * k, y * ry], tilt); pts.push([c[0] + p[0], c[1] + p[1]]); }
    return orient(pts);
  }
  FK.headPts = headPts;
  function mitten(wr, fd, s, k = 1) {
    const p1 = [wr[0] + fd[0] * .12 * s, wr[1] + fd[1] * .12 * s], p2 = [wr[0] + fd[0] * .36 * s, wr[1] + fd[1] * .36 * s], p3 = [wr[0] + fd[0] * .68 * s, wr[1] + fd[1] * .68 * s];
    return limb([p1, p2, p3], [.1 * s * k, .15 * s * k, .075 * s * k], { steps: 4 });
  }
  FK.mitten = mitten;

  FK.mannequin = function (pose) {
    const parts = [], s = pose.s, g = pose.g, push = (name, pts, kind) => parts.push({ name, pts, kind: kind || 'cyl' });
    if (pose.view === 'side') return sideMannequin(pose, push, parts);
    const f = g === 'f';
    ['L', 'R'].forEach((k) => {
      const lg = pose.legs[k], hip = lg.hip, kn = lg.knee, an = lg.ank, out = k === 'L' ? -1 : 1, tr = f ? 1 : 1.05;
      const th = along(hip, kn, .38), sh2 = along(kn, an, .3), sh3 = along(kn, an, .72);
      push('leg' + k, limb([hip, th, kn, sh2, sh3, an], [.4 * s * tr, .36 * s * tr, .22 * s, .235 * s, .15 * s, .105 * s], { steps: 5 }));
      push('knee' + k, ell(kn[0], kn[1], .2 * s, .2 * s), 'sph');
      const fy = pose.G;
      if (pose.view === 'back') push('foot' + k, limb([[an[0], an[1]], [an[0] + out * .02 * s, fy - .1 * s]], [.11 * s, .16 * s]));
      else push('foot' + k, limb([[an[0], an[1]], [an[0] + out * .05 * s, fy - .06 * s], [an[0] + out * .12 * s, fy + .04 * s]], [.11 * s, .16 * s, .13 * s]));
    });
    // torso: ribcage egg, pelvis bowl, waist, shoulder bar, trapezius, neck, head
    const B = pose.B, hw = f ? 1 : 1.28;
    const rib = [[-.02, 0], [.05, -.34 * hw], [.3, -.58 * hw], [.65, -.66 * hw], [1.0, -.6 * hw], [1.28, -.48 * hw], [1.42, -.3 * hw], [1.45, 0]];
    const pelv = f ? [[1.38, 0], [1.42, -.42], [1.65, -.7], [1.9, -.77], [2.1, -.64], [2.24, -.32], [2.28, 0]] : [[1.38, 0], [1.42, -.4], [1.65, -.62], [1.9, -.68], [2.1, -.56], [2.24, -.28], [2.28, 0]];
    const symm = (list) => { const l = list.map(([v, u]) => B(v, u)), r = list.slice().reverse().map(([v, u]) => B(v, -u)); return l.concat(r); };
    push('pelvis', sm(symm(pelv), 5), 'box');
    push('waist', limb([B(1.0, 0), B(1.5, 0), B(1.9, 0)], [.42 * s * hw, .4 * s * hw, .5 * s * hw]), 'cyl');
    push('ribcage', sm(symm(rib), 5), 'sph');
    const trap = [[-.34, -.2 * hw], [-.22, -.3 * hw], [-.08, -.46 * hw], [.03, -.6 * hw], [.1, -.64 * hw]];
    push('trapezius', sm(symm(trap.concat([[.45, 0]])), 5));
    // neck: from behind the skull to the trapezius slope
    const nr = (f ? .21 : .27) * s; push('neck', limb([B(.02, 0), along(B(.02, 0), pose.nape, .6), pose.nape], [nr * 1.15, nr, nr * .95]), 'cyl');
    push('head', headPts(pose.headC, s, pose.headTilt, pose.view, pose.nod), 'sph');
    if (pose.view === 'front') { const ch = rotv([0, .42 * s], pose.headTilt); push('jaw', ell(pose.headC[0] + ch[0], pose.headC[1] + ch[1], .22 * s, .1 * s, pose.headTilt), 'sph'); }
    ['L', 'R'].forEach((k) => {
      const a = pose.arms[k], sd = k === 'L' ? -1 : 1, kk = f ? 1 : 1.25;
      push('arm' + k, limb([a.sh, along(a.sh, a.el, .45), a.el, along(a.el, a.wr, .3), a.wr], [.2 * s * kk, .19 * s * kk, .15 * s * kk, .16 * s * kk, .1 * s * kk], { steps: 5 }));
      push('delt' + k, ell(a.sh[0], a.sh[1], .2 * s * kk, .2 * s * kk), 'sph');
      push('elbow' + k, ell(a.el[0], a.el[1], .15 * s * kk, .15 * s * kk), 'sph');
      push('hand' + k, mitten(a.wr, a.fd, s, kk), 'cyl');
    });
    return parts;
  };
  function sideMannequin(p, push, parts) {
    const s = p.s, f = p.g === 'f', P2 = p.P2, G = p.G, X = p.X, kk = f ? 1 : 1.2, cv = p.curve;
    // legs (weight leg straight, free leg bent)
    const leg = (hip, kn, an) => { const th = along(hip, kn, .4), c1 = along(kn, an, .3), c2 = along(kn, an, .72); push('leg', limb([hip, th, kn, c1, c2, an], [.42 * s * kk, .37 * s * kk, .22 * s, .235 * s, .15 * s, .105 * s], { steps: 5 })); };
    leg(p.hipF, p.kneeF, p.ankF); leg(p.hipW, p.kneeW, p.ankW);
    const foot = (a, hy) => push('foot', orient(L.smooth([[a[0] - .16 * s, a[1] - .03 * s], [a[0] + .14 * s, a[1] - .02 * s], [a[0] + .5 * s, G - .15 * s - (G - hy) * .45], [a[0] + .84 * s, G - .06 * s], [a[0] + .92 * s, G - .01 * s], [a[0] + .66 * s, G + .005 * s], [a[0] - .06 * s, hy], [a[0] - .2 * s, hy - .1 * s]], true, 5)));
    foot(p.ankF, G - .22 * s); foot(p.ankW, G);
    // torso: ribcage tilted back, pelvis tilted forward (S-curve)
    const rc = P2(-.1 * cv - .02, 2.02), pc = P2(.0 + .02 * cv, 3.3);
    push('pelvis', ell(pc[0], pc[1], .5 * s, .55 * s, (10 * cv) * D), 'box');
    push('glute', ell(P2(-.3, 3.45)[0], P2(-.3, 3.45)[1], .3 * s * (f ? 1 : .8), .36 * s, 0), 'sph');
    push('waist', limb([P2(-.06, 2.2), P2(-.04, 2.75), P2(-.0, 3.1)], [.42 * s, .38 * s, .44 * s]));
    push('ribcage', ell(rc[0], rc[1], .52 * s * kk, .9 * s, (-9 * cv) * D), 'sph');
    if (f) push('bust', ell(P2(.36, 2.0)[0], P2(.36, 2.0)[1], .26 * s, .26 * s), 'sph');
    push('trapezius', limb([P2(-.14, 1.12), P2(-.08, 1.3), P2(-.05, 1.55)], [.2 * s, .27 * s, .32 * s]));
    const nr = (f ? .21 : .27) * s; push('neck', limb([p.neckBase, along(p.neckBase, p.nape, .5), p.nape], [nr * 1.15, nr, nr * .95]));
    // head: skull ball + face wedge (brow/nose/chin facing right)
    const hc = p.headC; push('skull', ell(hc[0] - .04 * s, hc[1] - .02 * s, .5 * s, .5 * s, 0), 'sph');
    push('face', orient(L.smooth([[hc[0] + .18 * s, hc[1] - .42 * s], [hc[0] + .45 * s, hc[1] - .2 * s], [hc[0] + .5 * s, hc[1] + .02 * s], [hc[0] + .56 * s, hc[1] + .1 * s], [hc[0] + .46 * s, hc[1] + .2 * s], [hc[0] + .44 * s, hc[1] + .36 * s], [hc[0] + .3 * s, hc[1] + .5 * s], [hc[0] - .05 * s, hc[1] + .42 * s]], true, 5)), 'sph');
    // arm hanging slightly forward
    push('arm', limb([p.shJ, along(p.shJ, p.el, .45), p.el, along(p.el, p.wr, .3), p.wr], [.2 * s * kk, .19 * s * kk, .15 * s * kk, .16 * s * kk, .1 * s * kk], { steps: 5 }));
    push('delt', ell(p.shJ[0], p.shJ[1], .21 * s * kk, .21 * s * kk), 'sph');
    push('hand', mitten(p.wr, p.fd, s, kk));
    return parts;
  }
  FK.silhouette = (parts) => { const p = new Path2D(); parts.forEach((q) => p.addPath(pathOf(q.pts || q))); return p; };
  FK.fillSilhouette = (c, parts, color) => { c.save(); c.fillStyle = color; c.fill(FK.silhouette(parts)); c.restore(); };

  /* =========================== PAINT ENGINE =========================== */
  const pal = (c) => ({ lit: c.lit, mid: c.mid, dark: c.dark, deep: c.deep || L.mix(c.dark, '#000', .55) });
  function proj(pts, d) { let mn = 1e9, mx = -1e9; pts.forEach((p) => { const t = p[0] * d[0] + p[1] * d[1]; mn = Math.min(mn, t); mx = Math.max(mx, t); }); return [mn, mx]; }
  function bboxOf(pts) { let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; pts.forEach((p) => { x0 = Math.min(x0, p[0]); y0 = Math.min(y0, p[1]); x1 = Math.max(x1, p[0]); y1 = Math.max(y1, p[1]); }); return [x0, y0, x1, y1]; }
  // region of A not covered by A translated by v  (strip on the side opposite to v)
  function stripLayer(c, f, v, color, alpha, covers) {
    const t = L.layer(c.fw, c.fh); t.fillStyle = L.rgba(color, alpha); t.fill(f.path);
    t.save(); t.globalCompositeOperation = 'destination-out'; t.translate(v[0], v[1]); t.fillStyle = '#000'; t.fill(f.path); t.restore();
    if (covers) { t.save(); t.globalCompositeOperation = 'destination-out'; t.fillStyle = '#000'; covers.forEach((g) => t.fill(g.path)); t.restore(); }
    return t;
  }
  function taper(pts, w, prof, off) {
    const N = pts.length, A = [], B = [];
    for (let i = 0; i < N; i++) { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(N - 1, i + 1)], t = nrm([b[0] - a[0], b[1] - a[1]]), n = [-t[1], t[0]], wi = w * prof(i / (N - 1)) / 2, cx = pts[i][0] + n[0] * (off || 0), cy = pts[i][1] + n[1] * (off || 0); A.push([cx + n[0] * wi, cy + n[1] * wi]); B.push([cx - n[0] * wi, cy - n[1] * wi]); }
    return A.concat(B.reverse());
  }
  const PROF = { pipe: (t) => Math.pow(Math.sin(PI * Math.pow(t, .7)), .75), drop: (t) => Math.pow(Math.sin(PI * Math.pow(t, .6)), .9), zig: (t) => Math.pow(Math.sin(PI * t), .6), seam: (t) => .5 + .5 * Math.sin(PI * t) };
  function fillPoly(t, poly) { t.beginPath(); poly.forEach((p, i) => (i ? t.lineTo(p[0], p[1]) : t.moveTo(p[0], p[1]))); t.closePath(); t.fill(); }

  function drawFolds(c, f, Lt, s) {
    if (!f.folds || !f.folds.length) return;
    const val = L.layer(c.fw, c.fh), rid = L.layer(c.fw, c.fh), spec = L.layer(c.fw, c.fh), d = nrm(Lt.dir), P_ = pal(f.col), gl = f.gloss || 0;
    f.folds.forEach((fd) => {
      const pts = L.smooth(fd.pts, false, 6), w = (fd.w || .07) * s, prof = PROF[fd.type] || PROF.pipe;
      // which side faces the light?
      let sg = 0; for (let i = 1; i < pts.length; i++) { const t = nrm([pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]]); sg += (-t[1]) * d[0] + t[0] * d[1]; } sg = sg >= 0 ? 1 : -1;
      val.fillStyle = L.rgba(P_.deep, fd.a === undefined ? .6 : fd.a); fillPoly(val, taper(pts, w, prof, 0));
      rid.fillStyle = L.rgba(L.mix(P_.lit, Lt.color, .35), (fd.ra === undefined ? .4 : fd.ra)); fillPoly(rid, taper(pts, w * .75, prof, sg * w * .7));
      if (gl) { spec.fillStyle = L.rgba('#fffbe0', gl * (fd.ra === undefined ? .4 : fd.ra) * 2.6); fillPoly(spec, taper(pts, w * .3, prof, sg * w * .72)); }
    });
    c.save(); c.clip(f.path);
    L.blit(c, val, { blur: f.foldSoft === undefined ? s * .018 : f.foldSoft });
    L.blit(c, rid, { op: 'screen', blur: s * .02 });
    if (gl) L.blit(c, spec, { op: 'screen', blur: s * .006 });
    c.restore();
  }

  function paintBase(c, f, Lt, s) {
    const d = nrm(Lt.dir), pts = f.pts, [mn, mx] = proj(pts, d), bb = bboxOf(pts), cc = [(bb[0] + bb[2]) / 2, (bb[1] + bb[3]) / 2], pc = cc[0] * d[0] + cc[1] * d[1], P_ = pal(f.col);
    const g = c.createLinearGradient(cc[0] + d[0] * (mx - pc), cc[1] + d[1] * (mx - pc), cc[0] + d[0] * (mn - pc), cc[1] + d[1] * (mn - pc));
    if (f.flat) { g.addColorStop(0, P_.mid); g.addColorStop(1, P_.mid); }
    else { g.addColorStop(0, P_.lit); g.addColorStop(.22, L.mix(P_.lit, P_.mid, .55)); g.addColorStop(.5, P_.mid); g.addColorStop(.78, L.mix(P_.mid, P_.dark, .75)); g.addColorStop(1, L.mix(P_.dark, P_.mid, .22)); }
    c.fillStyle = g; c.fill(f.path);
    const ext = mx - mn;
    if (!f.flat && f.shadow !== false) {
      // core shadow: form minus itself shifted toward the light -> designed shape on the far side; edge softness by form type
      const frac = f.core === undefined ? .4 : f.core, soft = (f.soft !== undefined ? f.soft : (f.kind === 'sph' ? .06 : f.kind === 'box' ? .006 : .03)) * s;
      const dz = f.kind === 'box' ? d : nrm([d[0], d[1] * .4]); // round forms: terminator runs mostly vertical
      const st = stripLayer(c, f, [dz[0] * ext * frac, dz[1] * ext * frac], P_.dark, f.shadowA === undefined ? .85 : f.shadowA);
      c.save(); c.clip(f.path); L.blit(c, st, { blur: soft }); c.restore();
      // bounce light on the shadow-side edge (cool ambient)
      const bn = stripLayer(c, f, [dz[0] * ext * .09, dz[1] * ext * .09], Lt.amb || '#4d6a8a', f.bounceA === undefined ? .22 : f.bounceA);
      c.save(); c.clip(f.path); L.blit(c, bn, { blur: s * .012, op: 'screen' }); c.restore();
    }
  }
  FK._ = { limb, ell, sm, ik, orient, pathOf, along, rotv, taper, fillPoly };

  FK.paintFigure = function (c, forms, o = {}) {
    const Lt = o.light, s = o.s, d = nrm(Lt.dir), seed = o.seed || 11;
    forms.forEach((f) => { f.path = pathOf(f.pts); });
    forms.sort((a, b) => (a.z || 0) - (b.z || 0));
    // ground contact shadows first
    if (o.contact) o.contact.forEach((k) => { c.save(); c.filter = `blur(${(k.blur || s * .05) * c.q}px)`; c.fillStyle = L.rgba('#000', k.a === undefined ? .7 : k.a); c.beginPath(); c.ellipse(k.x, k.y, k.rx, k.ry, k.rot || 0, 0, 7); c.fill(); c.restore(); });
    forms.forEach((f) => {
      paintBase(c, f, Lt, s);
      if (f.details) { c.save(); c.clip(f.path); f.details(c, f); c.restore(); }
      drawFolds(c, f, Lt, s);
    });
    // cast shadows (occluder -> receiver), offset away from the light
    (o.casts || []).forEach((k) => {
      const A = forms.find((f) => f.id === k.from), Bf = forms.find((f) => f.id === k.onto); if (!A || !Bf) return;
      const t = L.layer(c.fw, c.fh), dist = (k.dist || .12) * s; t.fillStyle = L.rgba(k.color || '#000', k.a === undefined ? .5 : k.a); t.translate(-d[0] * dist + (k.dx || 0) * s, -d[1] * dist + (k.dy || 0) * s); t.fill(A.path);
      c.save(); c.clip(Bf.path); L.blit(c, t, { blur: (k.blur || .035) * s }); c.restore();
    });
    // painterly texture
    if (o.glaze) o.glaze.forEach((gz, i) => {
      L.glaze(c, [{ color: gz.color, op: gz.op || 100 }], (b) => { forms.forEach((f) => { if (!gz.only || gz.only.includes(f.mat)) b.polygon(f.pts); }); }, { seed: seed + 31 * i, mode: gz.mode, bleed: .3, tex: .8, border: .1, alpha: gz.alpha === undefined ? .3 : gz.alpha, atop: true });
    });
    // pencil / ink creases along folds
    if (o.creases) {
      const lines = []; forms.forEach((f) => (f.folds || []).forEach((fd) => { if (fd.ink !== false) lines.push({ pts: L.smooth(fd.pts, false, 4), w: fd.w || .07 }); }));
      const thin = (pts) => pts.filter((_, i) => i % 2 === 0 || i === pts.length - 1);
      if (lines.length) {
        L.paint(c, (b, rnd) => { b.set('2B', '#000', o.creases.w || .75); lines.forEach((ln) => { const a = thin(ln.pts); b.spline(a.map((p, i) => [p[0] + (rnd() - .5) * .8, p[1] + (rnd() - .5) * .8, .35 + .65 * Math.sin(PI * i / (a.length - 1))]), .5); }); }, { seed: seed + 301, mode: 'multiply', atop: true, alpha: o.creases.a || .5 });
        if (o.creases.light) L.paint(c, (b, rnd) => { b.set('cpencil', '#000', .7); lines.forEach((ln) => { const a = thin(ln.pts), off = ln.w * s * .6 * (d[0] >= 0 ? 1 : -1); b.spline(a.map((p, i) => [p[0] + off, p[1] + (rnd() - .5) * .6, .3 + .7 * Math.sin(PI * i / (a.length - 1))]), .5); }); }, { seed: seed + 302, mode: 'mask', color: o.creases.light, alpha: o.creases.la || .3, gain: 1.6, atop: true });
      }
    }
    // hand-made edge wobble
    if (o.rough !== false) L.rough(c, { amp: o.rough || .8, freq: .05, freq2: .22, seed: seed + 5 });
    // rim light = form minus form shifted away from the light, minus forms above it, broken by noise
    const rim = L.layer(c.fw, c.fh);
    if (o.rim) {
      const w = (o.rim.w || .035) * s, ndz = L.noiseAlpha(c.fw, c.fh, { sx: o.rim.sx || .5, sy: o.rim.sy || .5, oct: 3, seed: seed + 77, lo: o.rim.lo === undefined ? .22 : o.rim.lo, hi: o.rim.hi === undefined ? .6 : o.rim.hi, res: 5 });
      const acc = L.layer(c.fw, c.fh);
      forms.forEach((f, i) => { if (!f.rim) return; const covers = forms.slice(i + 1).filter((g) => !g.noCover); const st = stripLayer(c, f, [-d[0] * w * f.rim, -d[1] * w * f.rim], o.rim.color || Lt.color, 1, covers); L.blit(acc, st, { op: 'lighter' }); });
      acc.save(); acc.globalCompositeOperation = 'destination-in'; acc.drawImage(ndz.canvas, 0, 0, c.fw, c.fh); acc.restore();
      L.blit(rim, acc, {}); // (acc already broken)
      const comp = L.copyLayer(rim); comp.save(); comp.globalCompositeOperation = 'destination-in'; comp.setTransform(1, 0, 0, 1, 0, 0); comp.drawImage(c.canvas, 0, 0); comp.restore(); // clip by figure alpha
      L.blit(c, comp, { op: 'screen', blur: s * .004, alpha: o.rim.a === undefined ? 1 : o.rim.a });
      L.blit(c, comp, { op: 'screen', blur: s * .02, alpha: (o.rim.glow === undefined ? .45 : o.rim.glow) });
      rim.rimSoft = comp;
    }
    return { rim: rim.rimSoft || rim };
  };

  // vertical wet reflection (of whatever is on layer c above groundY), drawn below groundY on the same layer
  FK.reflect = function (c, G, o = {}) {
    const len = o.len || 90; L.reflect(c, { y0: G, y1: G + len, x0: o.x0 === undefined ? 0 : o.x0, x1: o.x1 === undefined ? c.fw : o.x1, span: o.span || len * 1.15, amp: o.amp === undefined ? 3.5 : o.amp, freq: o.freq || .11, darken: o.darken === undefined ? .5 : o.darken, alpha: o.alpha === undefined ? .8 : o.alpha, fade: o.fade === undefined ? .75 : o.fade, op: 'source-over', blur: o.blur === undefined ? 1.6 : o.blur, seed: o.seed || 3, tint: o.tint, tintA: o.tintA, dark: o.dark });
  };

  // construction lines: plumb line, shoulder / hip lines, joint circles, egg outlines (pencil, light on dark)
  FK.construct = function (c, pose, parts, o = {}) {
    const s = pose.s, seed = o.seed || 17, col = o.color || '#9fb4ca';
    L.paint(c, (b, rnd) => {
      const ln = (pts, w) => L.ink(b, pts, { brush: 'pen', color: '#000', w: w || .5, rnd, gap: .12, wig: .5, chunk: [30, 120], press: true });
      if (pose.view !== 'side') {
        const J = pose.J, sh = [pose.arms.L.sh, pose.arms.R.sh], ex = (a, bb, k) => { const d = nrm([bb[0] - a[0], bb[1] - a[1]]); return [[a[0] - d[0] * k, a[1] - d[1] * k], [bb[0] + d[0] * k, bb[1] + d[1] * k]]; };
        ln(ex(sh[0], sh[1], .45 * s)); ln(ex(J.fHip, J.wHip, .5 * s));
        const top = [pose.headC[0], pose.top - .25 * s]; ln([top, pose.pit, pose.pel, [pose.X, pose.G + .15 * s]], .45); // centre line / plumb
        ln([[pose.pit[0], pose.pit[1]], [pose.X, pose.G + .2 * s]], .35);
        parts.forEach((p) => { if (/ribcage|pelvis/.test(p.name)) ln(p.pts.concat([p.pts[0]]).filter((_, i) => i % 3 === 0), .45); });
        [J.kneeW, J.kneeF, pose.arms.L.el, pose.arms.R.el].forEach((j) => ln(ell(j[0], j[1], .17 * s, .17 * s, 0, 14).concat([[j[0] + .17 * s, j[1]]]), .4));
      } else {
        parts.forEach((p) => { if (/ribcage|pelvis|skull/.test(p.name)) ln(p.pts.concat([p.pts[0]]).filter((_, i) => i % 3 === 0), .45); });
        ln([[pose.X, pose.top - .2 * s], [pose.X, pose.G + .2 * s]], .4);
      }
    }, { seed, mode: 'mask', color: col, alpha: o.alpha === undefined ? .55 : o.alpha, gain: 1.8 });
  };

  FK.paintMannequin = function (c, pose, parts, o) {
    const s = pose.s, Lt = o.light, f = o.col || { lit: '#c9d6e4', mid: '#7f93ab', dark: '#26354a', deep: '#121b28' };
    const forms = parts.map((p, i) => ({ id: p.name + i, pts: p.pts, kind: p.kind, col: f, z: i, rim: p.name === 'skull' || p.name === 'head' || /ribcage|pelvis|leg|arm|trapezius|shoulders|face|delt/.test(p.name) ? 1 : .6 }));
    // draw order: parts are listed far->near already; keep
    forms.forEach((q, i) => { q.z = i; q.core = .4; });
    return FK.paintFigure(c, forms, { light: Lt, s, seed: o.seed, rim: o.rim, rough: o.rough === undefined ? .5 : o.rough, glaze: [{ color: '#1d2a3c', op: 90, alpha: .28 }, { color: '#e8f0fa', op: 80, alpha: .12, mode: 'mask' }], contact: o.contact });
  };

  /* =========================== GARMENTS =========================== */
  const SKIN = { lit: '#e8b890', mid: '#b3805a', dark: '#5a392c', deep: '#2a1713' };
  const PVC = { lit: '#ffe98a', mid: '#f2c230', dark: '#9c6a17', deep: '#43290a' };
  const BOOT = { lit: '#f5d25a', mid: '#d9a423', dark: '#7d5412', deep: '#33200a' };
  const TIGHTS = { lit: '#2a3548', mid: '#151c28', dark: '#080b11', deep: '#030406' };
  FK.COL = { SKIN, PVC, BOOT, TIGHTS };
  const symm = (B, list) => list.map(([v, u]) => B(v, u)).concat(list.slice().reverse().map(([v, u]) => B(v, -u)));
  // hem: lobes (pipe-fold tube ends) with cusps between; centre boundary at u=0 so the back seam lands in a valley
  function hemMaker(rnd, n, hw, amp, arc, base, soft) {
    const b = []; for (let i = 0; i <= n; i++) { let u = -hw + 2 * hw * i / n; if (i > 0 && i < n) u += (rnd() - .5) * 2 * hw / n * .5; b.push(u); }
    const A = []; for (let i = 0; i < n; i++) A.push(amp * (.65 + .7 * rnd()));
    const f = (u) => { let k = 0; while (k < n - 1 && u > b[k + 1]) k++; const t = Math.max(0, Math.min(1, (u - b[k]) / (b[k + 1] - b[k]))); return base + arc * (1 - Math.pow(u / hw, 2)) + A[k] * Math.pow(sin(PI * t), soft || .8); };
    return { b, A, f, centre: (k) => (b[k] + b[k + 1]) / 2 };
  }
  FK.hemMaker = hemMaker;

  FK.legs = function (pose, o = {}) {
    const s = pose.s, forms = [], col = o.col || TIGHTS, k0 = pose.g === 'f' ? 1.06 : 1.2;
    ['L', 'R'].forEach((k) => {
      const lg = pose.legs[k], hip = lg.hip, kn = lg.knee, an = lg.ank, th = along(hip, kn, .38), sh2 = along(kn, an, .3), sh3 = along(kn, an, .72);
      forms.push({ id: 'leg' + k, pts: limb([hip, th, kn, sh2, sh3, an], [.33 * s * k0, .3 * s * k0, .2 * s * k0, .21 * s * k0, .14 * s * k0, .1 * s * k0], { steps: 5 }), kind: 'cyl', col, mat: 'cloth', z: lg.weight ? 11 : 10, rim: o.rim === undefined ? .8 : o.rim, gloss: o.gloss || 0 });
    });
    return forms;
  };
  FK.boots = function (pose, o = {}) {
    const s = pose.s, forms = [], col = o.col || BOOT, G = pose.G, top = o.top === undefined ? .42 : o.top;
    ['L', 'R'].forEach((k) => {
      const lg = pose.legs[k], kn = lg.knee, an = lg.ank, out = k === 'L' ? -1 : 1, tp = along(kn, an, top), mid = along(kn, an, .62);
      const footY = an[1] + (pose.heads - pose.ankD) * s; // sole of this foot (ankle + .4 H)
      const shaft = limb([tp, mid, an, [an[0], footY - .16 * s]], [.23 * s, .19 * s, .18 * s, .21 * s], { steps: 5 });
      forms.push({ id: 'boot' + k, pts: shaft, kind: 'cyl', col, mat: 'rubber', gloss: .9, z: lg.weight ? 13 : 12, rim: 1, folds: [
        { type: 'zig', pts: [[mid[0] - .2 * s, mid[1] + .02 * s], [mid[0], mid[1] + .09 * s], [mid[0] + .2 * s, mid[1] + .03 * s]], w: .05, a: .4, ra: .3 },
        { type: 'zig', pts: [[mid[0] - .18 * s, mid[1] + .2 * s], [mid[0], mid[1] + .26 * s], [mid[0] + .18 * s, mid[1] + .21 * s]], w: .04, a: .35, ra: .25 }] });
      forms.push({ id: 'heel' + k, pts: sm([[an[0] - .27 * s, footY - .2 * s], [an[0] - .3 * s, footY - .06 * s], [an[0] - .26 * s, footY], [an[0] + .26 * s, footY], [an[0] + .3 * s, footY - .06 * s], [an[0] + .27 * s, footY - .2 * s], [an[0], footY - .27 * s]], 5), kind: 'cyl', col, mat: 'rubber', gloss: .8, z: lg.weight ? 14 : 13, rim: .6 });
      forms.push({ id: 'sole' + k, pts: sm([[an[0] - .3 * s, footY - .1 * s], [an[0] - .31 * s, footY], [an[0] + .31 * s, footY], [an[0] + .3 * s, footY - .1 * s]], 4), kind: 'box', col: { lit: '#2a2f38', mid: '#161a21', dark: '#07090c', deep: '#000' }, mat: 'rubber', z: 15, rim: .3, gloss: .5, core: .2 });
    });
    return forms;
  };
  function hands(pose, o = {}) {
    const s = pose.s, forms = [];
    ['L', 'R'].forEach((k) => { const a = pose.arms[k]; if (a.pocket) return; forms.push({ id: 'hand' + k, pts: mitten(a.wr, a.fd, s, pose.g === 'f' ? .85 : 1.05), kind: 'cyl', col: o.col || SKIN, mat: 'skin', z: 34, rim: .9 }); });
    return forms;
  }

  FK.raincoat = function (pose, o = {}) {
    const s = pose.s, B = pose.B, rnd = L.rng(o.seed || 5), col = o.col || PVC, forms = [];
    const hemV = pose.crotch + (pose.kneeD - pose.crotch) * (o.hemK === undefined ? .6 : o.hemK) - pose.pitD, hw = 1.08, n = 5;
    const hem = hemMaker(rnd, n, hw, o.amp === undefined ? .15 : o.amp, .08, hemV, .75);
    const left = [[-.1, -.3], [.03, -.5], [.1, -.68], [.24, -.78], [.5, -.74], [.95, -.68], [1.4, -.7], [2.0, -.82], [2.6, -.96], [hemV - .15, -1.06]];
    const hemPts = []; for (let i = 0; i <= 48; i++) { const u = -hw + 2 * hw * i / 48; hemPts.push([hem.f(u), u]); }
    const bodyPts = sm(left.map(([v, u]) => B(v, u)).concat(hemPts.map(([v, u]) => B(v, u))).concat(left.slice().reverse().map(([v, u]) => B(v, -u))), 4);
    const folds = [];
    for (let k = 1; k < n; k++) { const bk = hem.b[k], v0 = 1.5 + rnd() * .5; folds.push({ type: 'pipe', pts: [B(v0, bk * (.35 + rnd() * .25)), B((v0 + hemV) / 2 + .1, bk * (.7 + rnd() * .12) + (rnd() - .5) * .06), B(hem.f(bk) - .03, bk)], w: .06 + rnd() * .05, a: .62, ra: .25 }); }
    for (let k = 0; k < n; k++) { const uc = hem.centre(k), e = hem.f(uc), v0 = 1.7 + rnd() * .5; folds.push({ type: 'pipe', pts: [B(v0, uc * .55), B((v0 + e) / 2, uc * .85), B(e - .04, uc)], w: .09 + rnd() * .06, a: .1, ra: .6 }); }
    [-1, 1].forEach((sd) => { folds.push({ type: 'drop', pts: [B(.55, sd * .3), B(1.1, sd * .42), B(1.7, sd * .5)], w: .1, a: .3, ra: .4 }); });
    folds.push({ type: 'zig', pts: [B(1.2, -.68), B(1.28, -.4), B(1.22, -.15)], w: .045, a: .35, ra: .2 }); folds.push({ type: 'zig', pts: [B(1.3, .7), B(1.22, .42), B(1.34, .2)], w: .05, a: .35, ra: .2 });
    folds.push({ type: 'seam', pts: [B(.3, 0), B(1.2, .01), B(2.2, 0), B(hem.f(0) - .03, 0)], w: .028, a: .55, ra: .15 });
    folds.push({ type: 'seam', pts: [B(.52, -.7), B(.64, -.3), B(.6, .3), B(.5, .7)], w: .022, a: .4, ra: .12 });
    forms.push({ id: 'coat', pts: bodyPts, kind: 'cyl', col, mat: 'pvc', gloss: .6, z: 20, rim: 1, folds, core: .5, soft: .09 });
    // sleeves (cap tucked under the yoke), zigzag at the elbow, cuff
    ['L', 'R'].forEach((k) => {
      const a = pose.arms[k], sd = k === 'L' ? -1 : 1, el = a.el, wr = a.wr, sh = [a.sh[0] - sd * .04 * s, a.sh[1] - .06 * s];
      const ad = nrm([el[0] - sh[0], el[1] - sh[1]]), nn = [-ad[1], ad[0]], zf = [];
      for (let i = 0; i < 3; i++) { const dy = (i - 1.1) * .15 * s; zf.push({ type: 'zig', pts: [[el[0] - nn[0] * .26 * s + ad[0] * dy, el[1] - nn[1] * .26 * s + ad[1] * dy], [el[0] + ad[0] * (dy + .09 * s), el[1] + ad[1] * (dy + .09 * s)], [el[0] + nn[0] * .26 * s + ad[0] * dy, el[1] + nn[1] * .26 * s + ad[1] * dy]], w: .06, a: .45, ra: .3 }); }
      zf.push({ type: 'pipe', pts: [along(sh, el, .15), along(sh, el, .5), along(sh, el, .85)], w: .07, a: .3, ra: .35 });
      forms.push({ id: 'sleeve' + k, pts: limb([sh, along(sh, el, .5), el, along(el, wr, .5), wr], [.27 * s, .26 * s, .24 * s, .22 * s, .2 * s], { steps: 5 }), kind: 'cyl', col, mat: 'pvc', gloss: .5, z: 30, rim: 1, folds: zf, core: .45 });
      forms.push({ id: 'cuff' + k, pts: limb([[wr[0] - a.fd[0] * .12 * s, wr[1] - a.fd[1] * .12 * s], [wr[0] + a.fd[0] * .03 * s, wr[1] + a.fd[1] * .03 * s]], [.2 * s, .2 * s], { steps: 3 }), kind: 'cyl', col: { lit: PVC.mid, mid: PVC.dark, dark: PVC.deep, deep: '#1c1204' }, mat: 'pvc', z: 33, rim: .8 });
    });
    forms.push.apply(forms, hands(pose));
    // hood: a shell 1.3x the head, centre seam, diaper folds where it drapes on the shoulders
    const hc = pose.headC, Hh = (u, w) => { const p = rotv([u * s, w * s], pose.headTilt); return [hc[0] + p[0], hc[1] + p[1]]; };
    const hoodL = [B(.06, -.7), Hh(-.44, .44), Hh(-.53, .02), Hh(-.54, -.34), Hh(-.4, -.62), Hh(-.15, -.74)];
    const hoodTop = [Hh(0, -.77)], hoodR = [Hh(.15, -.74), Hh(.4, -.62), Hh(.54, -.34), Hh(.53, .02), Hh(.44, .44), B(.06, .7)];
    const hoodBot = [B(.3, .4), B(.4, 0), B(.3, -.4)];
    const hoodPts = sm(hoodL.concat(hoodTop, hoodR, hoodBot), 5);
    const hf = [{ type: 'seam', pts: [Hh(0, -.77), Hh(.015, -.3), Hh(-.01, .15), B(.12, .005), B(.38, .0)], w: .03, a: .55, ra: .2 }];
    [-1, 1].forEach((sd) => { hf.push({ type: 'drop', pts: [B(-.08, sd * .5), B(.18, sd * .42), B(.32, sd * .2)], w: .09, a: .35, ra: .35 }); hf.push({ type: 'pipe', pts: [Hh(sd * .3, -.52), Hh(sd * .42, -.15), Hh(sd * .38, .3)], w: .08, a: .22, ra: .4 }); });
    forms.push({ id: 'hood', pts: hoodPts, kind: 'sph', col, mat: 'pvc', gloss: .75, z: 40, rim: 1.2, folds: hf, core: .5 });
    return forms;
  };

  FK.longCoat = function (pose, o = {}) {
    const s = pose.s, B = pose.B, rnd = L.rng(o.seed || 9), col = o.col, forms = [], mat = 'wool';
    const hemD = pose.kneeD + (pose.ankD - pose.kneeD) * (o.hemK === undefined ? .5 : o.hemK), hemV = hemD - pose.pitD, hw = 1.04, n = 5;
    const hem = hemMaker(rnd, n, hw, o.amp === undefined ? .16 : o.amp, .05, hemV, .9);
    const left = [[-.1, -.36], [.02, -.5], [.12, -.78], [.26, -.92], [.55, -.88], [1.0, -.8], [1.4, -.72], [2.0, -.82], [2.8, -.95], [hemV - .35, -1.02], [hemV - .1, -1.04]];
    const hemPts = []; for (let i = 0; i <= 48; i++) { const u = -hw + 2 * hw * i / 48; hemPts.push([hem.f(u), u]); }
    const bodyPts = sm(left.map(([v, u]) => B(v, u)).concat(hemPts.map(([v, u]) => B(v, u))).concat(left.slice().reverse().map(([v, u]) => B(v, -u))), 4);
    const folds = [];
    for (let k = 1; k < n; k++) { const bk = hem.b[k], v0 = 1.6 + rnd() * .7; folds.push({ type: 'pipe', pts: [B(v0, bk * (.3 + rnd() * .3)), B((v0 + hemV) / 2 + .2, bk * (.72 + rnd() * .15) + (rnd() - .5) * .08), B(hem.f(bk) - .03, bk)], w: .08 + rnd() * .09, a: .6, ra: .18, ink: true }); }
    for (let k = 0; k < n; k++) { const uc = hem.centre(k), e = hem.f(uc), v0 = 1.9 + rnd() * .6; folds.push({ type: 'pipe', pts: [B(v0, uc * .55), B((v0 + e) / 2, uc * .9), B(e - .05, uc)], w: .12 + rnd() * .06, a: .04, ra: .2 }); }
    [-1, 1].forEach((sd) => {
      const pk0 = B(2.05, sd * .66); folds.push({ type: 'drop', pts: [pk0, B(1.8, sd * .46), B(1.5, sd * .26)], w: .07, a: .45, ra: .25 }); folds.push({ type: 'drop', pts: [pk0, B(1.82, sd * .6), B(1.55, sd * .56)], w: .06, a: .4, ra: .2 }); folds.push({ type: 'drop', pts: [pk0, B(2.3, sd * .56), B(2.7, sd * .47)], w: .08, a: .4, ra: .2 });
    });
    folds.push({ type: 'seam', pts: [B(.45, .005), B(1.3, .02), B(2.3, .01), B(hem.f(0) - .02, .0)], w: .03, a: .8, ra: .1 });
    folds.push({ type: 'zig', pts: [B(1.38, -.72), B(1.45, -.3), B(1.4, 0), B(1.45, .3), B(1.38, .72)], w: .06, a: .5, ra: .2 }); // waist crease
    const placket = (c) => { c.fillStyle = 'rgba(0,0,0,.55)'; };
    forms.push({ id: 'coat', pts: bodyPts, kind: 'cyl', col, mat, gloss: 0, z: 20, rim: 1, folds, core: .5, soft: .08, details: (c, f) => {
      { const hy = B(hemV, 0)[1], g2 = c.createLinearGradient(0, hy - 1.1 * s, 0, hy + .15 * s); g2.addColorStop(0, 'rgba(255,205,150,0)'); g2.addColorStop(1, 'rgba(255,205,150,.2)'); c.fillStyle = g2; c.fillRect(0, hy - 1.1 * s, c.fw, 1.3 * s); }
      c.save(); c.fillStyle = 'rgba(2,3,6,.55)'; c.beginPath(); [B(.3, -.03), B(.3, .03), B(hem.f(.04), .09), B(hem.f(-.04) , -.09)].forEach((p, i) => (i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]))); c.closePath(); c.fill(); c.restore();
      [.7, 1.05, 1.4].forEach((v, i) => { const p = B(v, .12 * (i ? 1 : 1)); c.fillStyle = 'rgba(0,0,0,.7)'; c.beginPath(); c.arc(p[0], p[1], .045 * s, 0, 7); c.fill(); c.fillStyle = 'rgba(170,190,215,.25)'; c.beginPath(); c.arc(p[0] - .012 * s, p[1] - .014 * s, .016 * s, 0, 7); c.fill(); });
    } });
    // lapels + raised collar
    [-1, 1].forEach((sd) => {
      forms.push({ id: 'lapel' + sd, pts: sm([B(-.02, sd * .26), B(.22, sd * .58), B(.52, sd * .42), B(.98, sd * .06), B(.62, sd * .03), B(.2, sd * .1)], 4), kind: 'box', col: { lit: col.lit, mid: col.mid, dark: col.dark, deep: col.deep }, mat, z: 23, rim: .7, core: .4 });
    });
    // sleeves (hands in pockets) with compression zigzag folds
    ['L', 'R'].forEach((k) => {
      const a = pose.arms[k], sd = k === 'L' ? -1 : 1, sh = [a.sh[0] - sd * .03 * s, a.sh[1] - .05 * s], el = a.el, wr = a.wr, ad = nrm([el[0] - sh[0], el[1] - sh[1]]), nn = [-ad[1], ad[0]], zf = [];
      for (let i = 0; i < 3; i++) { const dy = (i - .7) * .18 * s; zf.push({ type: 'zig', pts: [[el[0] - nn[0] * .3 * s + ad[0] * dy, el[1] - nn[1] * .3 * s + ad[1] * dy], [el[0] + ad[0] * (dy + .1 * s), el[1] + ad[1] * (dy + .1 * s)], [el[0] + nn[0] * .3 * s + ad[0] * dy, el[1] + nn[1] * .3 * s + ad[1] * dy]], w: .06, a: .5, ra: .3 }); }
      const fa = nrm([wr[0] - el[0], wr[1] - el[1]]); for (let i = 0; i < 2; i++) { const p = along(el, wr, .5 + i * .22); zf.push({ type: 'zig', pts: [[p[0] - .26 * s * (-fa[1]), p[1] - .26 * s * fa[0]], [p[0] + fa[0] * .08 * s, p[1] + fa[1] * .08 * s], [p[0] + .26 * s * (-fa[1]), p[1] + .26 * s * fa[0]]], w: .05, a: .4, ra: .25 }); }
      forms.push({ id: 'sleeve' + k, pts: limb([sh, along(sh, el, .5), el, along(el, wr, .5), [wr[0] + fa[0] * .04 * s, wr[1] + fa[1] * .04 * s]], [.27 * s, .28 * s, .26 * s, .24 * s, .21 * s], { steps: 5 }), kind: 'cyl', col, mat, z: 30, rim: 1, folds: zf, core: .45, soft: .07 });
    });
    return forms;
  };

  // front-view head in deep shadow (backlit): hair crown catches the rim light
  FK.headFront = function (pose, o = {}) {
    const s = pose.s, hc = pose.headC, nod = pose.nod, forms = [], skin = o.skin || { lit: '#7a6262', mid: '#3a2b2f', dark: '#120d10', deep: '#050405' }, hair = o.hair || { lit: '#2b3342', mid: '#0f131b', dark: '#05070a', deep: '#000' };
    const Hh = (u, w) => { const p = rotv([u * s, w * s], pose.headTilt); return [hc[0] + p[0], hc[1] + p[1]]; };
    forms.push({ id: 'neck', pts: limb([pose.B(.1, 0), pose.nape], [.27 * s, .25 * s], { steps: 3 }), kind: 'cyl', col: skin, mat: 'skin', z: 25, rim: .3 });
    forms.push({ id: 'earL', pts: ell(...Hh(-.38, .06), .06 * s, .11 * s, pose.headTilt), kind: 'sph', col: skin, mat: 'skin', z: 36, rim: .5 });
    forms.push({ id: 'earR', pts: ell(...Hh(.38, .06), .06 * s, .11 * s, pose.headTilt), kind: 'sph', col: skin, mat: 'skin', z: 36, rim: .5 });
    forms.push({ id: 'head', pts: headPts(hc, s, pose.headTilt, 'front', nod), kind: 'sph', col: skin, mat: 'skin', z: 37, rim: .7, core: .5, details: (c) => {
      const be = Hh(0, .0 + .05 * nod); c.fillStyle = 'rgba(0,0,0,.28)'; c.beginPath(); c.ellipse(be[0], be[1], .28 * s, .045 * s, pose.headTilt, 0, 7); c.fill(); // brow shadow plane
      const nz = Hh(.02, .17); c.fillStyle = 'rgba(0,0,0,.35)'; c.beginPath(); c.ellipse(nz[0] + .03 * s, nz[1], .05 * s, .1 * s, pose.headTilt, 0, 7); c.fill();
      const mo = Hh(0, .31); c.fillStyle = 'rgba(0,0,0,.4)'; c.beginPath(); c.ellipse(mo[0], mo[1], .1 * s, .022 * s, pose.headTilt, 0, 7); c.fill();
    } });
    const dn = .07 * nod;
    const hp = sm([Hh(-.39, .1), Hh(-.44, -.2), Hh(-.4, -.48), Hh(-.24, -.68), Hh(-.04, -.76), Hh(.08, -.86), Hh(.2, -.73), Hh(.36, -.62), Hh(.43, -.36), Hh(.41, 0), Hh(.4, .14), Hh(.34, .0 + dn), Hh(.25, -.15 + dn), Hh(.1, -.24 + dn), Hh(-.06, -.2 + dn), Hh(-.2, -.3 + dn), Hh(-.33, -.14 + dn), Hh(-.35, 0)], 4);
    const hl = [[-.3, -.7, -.4, -.48, -.4, -.22], [-.03, -.78, -.14, -.52, -.16, -.3], [.2, -.74, .28, -.5, .36, -.28]].map((q) => ({ type: 'pipe', pts: [Hh(q[0], q[1]), Hh(q[2], q[3]), Hh(q[4], q[5] + dn)], w: .1, a: .12, ra: .35 }));
    forms.push({ id: 'hair', pts: hp, kind: 'sph', col: hair, mat: 'hair', gloss: .5, z: 38, rim: 1.5, folds: hl, core: .4 });
    return forms;
  };

  FK.shoes = function (pose, o = {}) {
    const s = pose.s, forms = [], col = o.col || { lit: '#2c3646', mid: '#0e131b', dark: '#030406', deep: '#000' };
    ['L', 'R'].forEach((k) => { const lg = pose.legs[k], an = lg.ank, out = k === 'L' ? -1 : 1, footY = an[1] + (pose.heads - pose.ankD) * s, cx = an[0] + out * .07 * s, my = (an[1] + footY) / 2;
      forms.push({ id: 'shoe' + k, pts: sm([[an[0] - .15 * s, an[1]], [an[0] - .18 * s, my - .02 * s], [cx - .22 * s, footY - .08 * s], [cx - .2 * s, footY + .02 * s], [cx + .2 * s, footY + .02 * s], [cx + .22 * s, footY - .08 * s], [an[0] + .18 * s, my - .02 * s], [an[0] + .15 * s, an[1]]], 4), kind: 'cyl', col, mat: 'leather', gloss: .6, z: lg.weight ? 13 : 12, rim: .45, core: .3,
        details: (c) => { c.fillStyle = 'rgba(190,210,235,.28)'; c.beginPath(); c.ellipse(cx, footY - .08 * s, .12 * s, .035 * s, 0, 0, 7); c.fill(); c.fillStyle = 'rgba(0,0,0,.7)'; c.fillRect(an[0] - .4 * s, footY - .03 * s, .8 * s, .08 * s); } });
    });
    return forms;
  };
  FK.collar = function (pose, o = {}) {
    const B = pose.B, s = pose.s, col = o.col, forms = [];
    forms.push({ id: 'collarBack', pts: sm([B(-.05, -.44), B(-.4, -.36), B(-.56, -.12), B(-.58, .1), B(-.4, .36), B(-.05, .44), B(.3, .3), B(.3, -.3)], 4), kind: 'cyl', col: { lit: col.mid, mid: col.dark, dark: col.deep, deep: '#000' }, mat: 'wool', z: 24, rim: .8, core: .3 });
    forms.push({ id: 'shirt', pts: sm([B(-.34, -.3), B(-.3, .3), B(.2, .22), B(.5, .05), B(.5, -.05), B(.2, -.22)], 3), kind: 'cyl', col: { lit: '#26303f', mid: '#10161f', dark: '#05080c', deep: '#000' }, mat: 'cloth', z: 26, rim: .3, core: .5 });
    [-1, 1].forEach((sd) => forms.push({ id: 'collar' + sd, pts: sm([B(.14, sd * .1), B(-.05, sd * .22), B(-.28, sd * .26), B(-.34, sd * .38), B(-.08, sd * .46), B(.26, sd * .4), B(.3, sd * .14)], 4), kind: 'cyl', col, mat: 'wool', z: 27, rim: 1, core: .5, soft: .05 }));
    return forms;
  };
  FK.pocketFlaps = function (pose, o = {}) {
    const s = pose.s, forms = [];
    ['L', 'R'].forEach((k) => { const a = pose.arms[k]; if (!a.pocket) return; const sd = k === 'L' ? -1 : 1, w = a.wr; forms.push({ id: 'pocket' + k, pts: ell(w[0] - sd * .04 * s, w[1] + .03 * s, .1 * s, .27 * s, sd * -.55), kind: 'box', col: { lit: '#020305', mid: '#020305', dark: '#020305', deep: '#000' }, mat: 'wool', z: 35, rim: 0, flat: true }); });
    return forms;
  };

  // flyaway strands around the crown/fringe (polylines) for a final pencil pass
  FK.hairStrands = function (pose, seed, n = 9) {
    const r = L.rng(seed || 4), s = pose.s, hc = pose.headC, out = [];
    for (let i = 0; i < n; i++) { const a = (-165 + 150 * (i + r() * .6) / n) * D, R0 = (.46 + r() * .18) * s, R1 = R0 + (.1 + r() * .16) * s, cu = (r() - .5) * .5, p0 = [hc[0] + cos(a) * R0 * .9, hc[1] + sin(a) * R0 * 1.15 * .85], p1 = [hc[0] + cos(a + cu * .5) * (R0 + R1) / 2 * .9, hc[1] + sin(a + cu * .5) * (R0 + R1) / 2 * 1.0], p2 = [hc[0] + cos(a + cu) * R1 * .9, hc[1] + sin(a + cu) * R1 * 1.0]; out.push([p0, p1, p2]); }
    return out;
  };

  /* =========================== CROWD =========================== */
  // carrot figure; head centre (eye level) sits ON horizonY whatever the distance
  FK.crowdFigure = function (dst, o) {
    const rnd = L.rng(o.seed || 1), hu = (o.footY - o.horizonY) / 6.75, top = o.horizonY - .5 * hu, X = o.x;
    const cw = Math.ceil(hu * 6.4 + 8), refl = Math.min(o.reflLen || hu * 3.2, 90), ch = Math.ceil(o.footY - top + refl + hu * 3 + 6), ox = X - cw / 2, oy = top - hu * 3 - 2;
    const c = L.layer(cw, ch); const lx = (x) => x - ox, ly = (y) => y - oy; const Y = (d) => ly(top + d * hu), x0 = cw / 2;
    const col = o.color || '#202a38', walk = (o.walk === undefined ? rnd.range(-.25, .25) : o.walk), lean = (o.lean || 0) * hu;
    const body = L.smooth([[x0 - .2 * hu, Y(1.0)], [x0 - .52 * hu, Y(1.3)], [x0 - .8 * hu, Y(1.55)], [x0 - .8 * hu, Y(2.1)], [x0 - .6 * hu, Y(2.9)], [x0 - .68 * hu, Y(3.9)], [x0 - .8 * hu, Y(4.7)], [x0 + .8 * hu, Y(4.7)], [x0 + .68 * hu, Y(3.9)], [x0 + .6 * hu, Y(2.9)], [x0 + .8 * hu, Y(2.1)], [x0 + .8 * hu, Y(1.55)], [x0 + .52 * hu, Y(1.3)], [x0 + .2 * hu, Y(1.0)]], true, 4);
    c.save();
    // legs
    const legCol = L.mix(col, '#000', .35); c.fillStyle = legCol;
    [[-1, walk], [1, -walk]].forEach(([sd, w]) => { const hip = [x0 + sd * .3 * hu, Y(4.4)], ank = [x0 + sd * (.32 + w * .6) * hu, Y(7.15 - Math.max(0, w) * .5)]; c.beginPath(); FK_poly(c, limb([hip, along(hip, ank, .5), ank], [.28 * hu, .24 * hu, .15 * hu], { steps: 3 })); c.fill(); c.beginPath(); c.ellipse(ank[0] + sd * .05 * hu, ank[1] + .08 * hu, .22 * hu, .09 * hu, 0, 0, 7); c.fill(); });
    // coat
    const g = c.createLinearGradient(x0 - .8 * hu, 0, x0 + .8 * hu, 0); const lit = L.mix(col, o.lamp || '#9fb6d0', .14);
    g.addColorStop(0, o.lampSide < 0 ? lit : L.mix(col, '#000', .25)); g.addColorStop(.5, col); g.addColorStop(1, o.lampSide < 0 ? L.mix(col, '#000', .25) : lit);
    c.fillStyle = g; c.beginPath(); FK_poly(c, body); c.fill();
    if (o.accent) { c.fillStyle = L.rgba('#000', .18); c.beginPath(); c.moveTo(x0, Y(1.3)); c.lineTo(x0 + .03 * hu, Y(4.7)); c.lineWidth = hu * .05; c.strokeStyle = c.fillStyle; c.stroke(); }
    // head (dark hair from behind, or hood) + neck
    c.fillStyle = o.accent ? o.accent : '#0c1118'; c.beginPath(); c.ellipse(x0 + lean * .3, Y(.5), .36 * hu, .5 * hu, 0, 0, 7); c.fill();
    if (o.hood) { c.fillStyle = col; c.beginPath(); c.ellipse(x0 + lean * .3, Y(.6), .46 * hu, .58 * hu, 0, 0, 7); c.fill(); }
    // umbrella from behind: dome with scalloped rim, hides the head
    if (o.umbrella) {
      const u = o.umbrella, R = (u.r || 1.9) * hu, cx = x0 + (u.dx || 0) * hu + lean, ey = Y(u.edge === undefined ? .7 : u.edge), apex = ey - R * (u.h || .5), n = u.ribs || 8, uc = u.color || '#3a4a60';
      // outline: dome top then scalloped bottom edge
      const dome = []; for (let i = 0; i <= 28; i++) { const a = PI * i / 28; dome.push([cx - cos(a) * R, ey - sin(a) * R * (u.h || .5)]); }
      const scal = []; for (let i = n; i > 0; i--) { const xa = cx + R * (-1 + 2 * i / n), xb = cx + R * (-1 + 2 * (i - 1) / n); for (let j = 1; j <= 6; j++) { const tt = j / 6; scal.push([lerp(xa, xb, tt), ey - R * .075 * sin(PI * tt)]); } }
      c.beginPath(); dome.forEach((p, i) => (i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]))); scal.forEach((p) => c.lineTo(p[0], p[1])); c.closePath();
      const ug = c.createLinearGradient(cx - R, 0, cx + R, 0), ul = L.mix(uc, o.lamp || '#c8d8ea', .3); ug.addColorStop(0, o.lampSide < 0 ? ul : L.mix(uc, '#000', .3)); ug.addColorStop(.5, uc); ug.addColorStop(1, o.lampSide < 0 ? L.mix(uc, '#000', .3) : ul); c.fillStyle = ug; c.fill();
      c.strokeStyle = L.rgba(L.mix(uc, '#000', .45), .5); c.lineWidth = Math.max(.5, hu * .035); for (let i = 1; i < n; i++) { const xr = cx + R * (-1 + 2 * i / n); c.beginPath(); c.moveTo(cx, apex); c.quadraticCurveTo((cx + xr) / 2, apex + (ey - apex) * .1, xr, ey); c.stroke(); }
      c.strokeStyle = L.rgba(o.lamp || '#cfe0f4', .45); c.lineWidth = Math.max(.6, hu * .05); c.beginPath(); for (let i = 0; i <= 28; i++) { const a = PI * i / 28, p = [cx - cos(a) * R, ey - sin(a) * R * (u.h || .5) - hu * .02]; if (i < 6 || i > 22) continue; i === 6 ? c.moveTo(p[0], p[1]) : c.lineTo(p[0], p[1]); } c.stroke();
      c.strokeStyle = '#05080c'; c.lineWidth = Math.max(.5, hu * .05); c.beginPath(); c.moveTo(cx, ey); c.lineTo(cx - lean * .3, Y(2.3)); c.stroke();
    }
    c.restore();
    // rim on shoulders (tiny) + soft edges for distant figures
    c.save(); c.globalCompositeOperation = 'source-atop'; c.strokeStyle = L.rgba(o.lamp || '#a9c3df', .35); c.lineWidth = Math.max(.5, hu * .06); c.beginPath(); c.moveTo(x0 + (o.lampSide < 0 ? -1 : 1) * .52 * hu, Y(1.3)); c.lineTo(x0 + (o.lampSide < 0 ? -1 : 1) * .8 * hu, Y(1.55)); c.lineTo(x0 + (o.lampSide < 0 ? -1 : 1) * .8 * hu, Y(2.1)); c.stroke(); c.restore();
    FK.reflect(c, ly(o.footY), { len: refl, x0: 0, x1: cw, amp: hu * .12 + .5, alpha: o.reflA === undefined ? .55 : o.reflA, darken: .35, fade: .85, blur: Math.max(.6, hu * .05), seed: Math.floor(X) % 17 + 2, freq: .2 });
    L.blit(dst, c, { x: ox, y: oy, w: cw, h: ch, blur: o.blur || 0 });
  };
  function FK_poly(c, pts) { pts.forEach((p, i) => (i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]))); c.closePath(); }
})();

/* Verlet cloth for the shroud (кебін): NX x NY particles, structural + shear + bend constraints, spheres/capsules + ground collision.
   Deterministic: state is a pure function of the frame index (steps forward from a cached state, restarts from frame 0 when asked for an earlier frame). */
var CLOTH = (function () {
  var T = THREE, NX = 40, NY = 28, SX = 2.1, SY = 1.4, SUB = 4, ITER = 12, GRAV = -9.8, ground = 0.012;
  var N = NX * NY;
  var make = function (parent) {
    var c = { p: new Float32Array(N * 3), q: new Float32Array(N * 3), f: -1, pins: [0, NX - 1], rest: [], released: false };
    var geo = new T.BufferGeometry(), uv = new Float32Array(N * 2), idx = [], i, j;
    for (j = 0; j < NY; j++) for (i = 0; i < NX; i++) { uv[(j * NX + i) * 2] = i / (NX - 1); uv[(j * NX + i) * 2 + 1] = 1 - j / (NY - 1); }
    for (j = 0; j < NY - 1; j++) for (i = 0; i < NX - 1; i++) { var a = j * NX + i, b = a + 1, d = a + NX, e = d + 1; idx.push(a, d, b, b, d, e); }
    geo.setAttribute('position', new T.BufferAttribute(c.p, 3)); geo.setAttribute('uv', new T.BufferAttribute(uv, 2)); geo.setIndex(idx);
    c.geo = geo; c.col = new Float32Array(N * 3); geo.setAttribute('color', new T.BufferAttribute(c.col, 3)); c.mat = new T.MeshBasicMaterial({ color: 0xffffff, vertexColors: true, side: T.DoubleSide });
    c.mesh = new T.Mesh(geo, c.mat); c.mesh.frustumCulled = false; parent.add(c.mesh);
    /* constraints: [a, b, restLength] */
    var dx = SX / (NX - 1), dy = SY / (NY - 1), cons = [];
    var add = function (i0, j0, i1, j1, k) { if (i1 < 0 || i1 >= NX || j1 < 0 || j1 >= NY) return; var ddx = (i1 - i0) * dx, ddy = (j1 - j0) * dy; cons.push([j0 * NX + i0, j1 * NX + i1, Math.hypot(ddx, ddy), k]); };
    for (j = 0; j < NY; j++) for (i = 0; i < NX; i++) { add(i, j, i + 1, j, 1); add(i, j, i, j + 1, 1); add(i, j, i + 1, j + 1, 0.55); add(i, j, i - 1, j + 1, 0.55); add(i, j, i + 2, j, 0.06); add(i, j, i, j + 2, 0.06); }
    c.cons = cons; return c;
  };
  /* hanging start from the two corner hands */
  var reset = function (c, A, B) {
    var i, j, dxv = [(B[0] - A[0]) / (NX - 1), (B[1] - A[1]) / (NX - 1), (B[2] - A[2]) / (NX - 1)], dy = SY / (NY - 1);
    for (j = 0; j < NY; j++) for (i = 0; i < NX; i++) {
      var k = (j * NX + i) * 3, x = A[0] + dxv[0] * i, y = A[1] + dxv[1] * i - dy * j, z = A[2] + dxv[2] * i - 0.02 * j + 0.06 * Math.sin(i * 0.5) * j / NY;
      if (y < ground) y = ground + 0.002 * j; c.p[k] = c.q[k] = x; c.p[k + 1] = c.q[k + 1] = y; c.p[k + 2] = c.q[k + 2] = z;
    }
    c.f = 0; c.released = false;
  };
  var collide = function (c, cols, k, fr) {
    var p = c.p, x = p[k], y = p[k + 1], z = p[k + 2], m, hit = false;
    if (y < ground) { p[k + 1] = ground; hit = true; var vx = x - c.q[k], vz = z - c.q[k + 2]; c.q[k] = x - vx * (1 - fr); c.q[k + 2] = z - vz * (1 - fr); }
    for (m = 0; m < cols.length; m++) {
      var o = cols[m], ax = o.a[0], ay = o.a[1], az = o.a[2], px, py, pz;
      if (o.b) { var bx = o.b[0] - ax, by = o.b[1] - ay, bz = o.b[2] - az, l2 = bx * bx + by * by + bz * bz, u = ((x - ax) * bx + (y - ay) * by + (z - az) * bz) / l2; u = u < 0 ? 0 : u > 1 ? 1 : u; px = ax + bx * u; py = ay + by * u; pz = az + bz * u; }
      else { px = ax; py = ay; pz = az; }
      var ex = x - px, ey = y - py, ez = z - pz, d2 = ex * ex + ey * ey + ez * ez, r = o.r;
      if (d2 < r * r) { var d = Math.sqrt(d2) || 1e-5, s = r / d; x = px + ex * s; y = py + ey * s; z = pz + ez * s; p[k] = x; p[k + 1] = y; p[k + 2] = z; var vx2 = x - c.q[k], vy2 = y - c.q[k + 1], vz2 = z - c.q[k + 2]; c.q[k] = x - vx2 * (1 - fr * 0.7); c.q[k + 1] = y - vy2 * (1 - fr * 0.7); c.q[k + 2] = z - vz2 * (1 - fr * 0.7); hit = true; }
    }
    return hit;
  };
  var step = function (c, tf, hands, cols, wind) {
    var dt = 1 / (30 * SUB), i, k, it, p = c.p, q = c.q, damp = c.released ? (hands.settle ? 0.93 : 0.992) : 0.985, pa = hands.a, pb = hands.b;
    for (var sub = 0; sub < SUB; sub++) {
      var u = (sub + 1) / SUB, tt = tf + sub * dt;
      for (i = 0; i < N; i++) {
        k = i * 3; var vx = (p[k] - q[k]) * damp, vy = (p[k + 1] - q[k + 1]) * damp, vz = (p[k + 2] - q[k + 2]) * damp;
        q[k] = p[k]; q[k + 1] = p[k + 1]; q[k + 2] = p[k + 2];
        var wv = (hands.wind !== undefined ? hands.wind : wind) * (0.5 + 0.5 * Math.sin(tt * 1.7 + (i % NX) * 0.35)) * (i / NX) / NY;
        p[k] += vx + wv * 0.4 * dt * dt * 60; p[k + 1] += vy + GRAV * dt * dt; p[k + 2] += vz + wv * dt * dt * 60;
      }
      if (!c.released) {   /* pinned corners follow the hands (linear within the frame) */
        var pr = c.prevHands || hands, ax = pr.a[0] + (pa[0] - pr.a[0]) * u, ay = pr.a[1] + (pa[1] - pr.a[1]) * u, az = pr.a[2] + (pa[2] - pr.a[2]) * u;
        var bx = pr.b[0] + (pb[0] - pr.b[0]) * u, by = pr.b[1] + (pb[1] - pr.b[1]) * u, bz = pr.b[2] + (pb[2] - pr.b[2]) * u;
        p[0] = q[0] = ax; p[1] = q[1] = ay; p[2] = q[2] = az; k = (NX - 1) * 3; p[k] = q[k] = bx; p[k + 1] = q[k + 1] = by; p[k + 2] = q[k + 2] = bz;
      }
      for (it = 0; it < ITER; it++) {
        for (var ci = 0; ci < c.cons.length; ci++) {
          var C = c.cons[ci], a = C[0] * 3, b = C[1] * 3, dx = p[b] - p[a], dy = p[b + 1] - p[a + 1], dz = p[b + 2] - p[a + 2], d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-6, df = (d - C[2]) / d * 0.5 * C[3];
          var ma = (!c.released && (C[0] === 0 || C[0] === NX - 1)) ? 0 : 1, mb = (!c.released && (C[1] === 0 || C[1] === NX - 1)) ? 0 : 1, tw = ma + mb; if (!tw) continue;
          var fa = ma / tw * 2, fb = mb / tw * 2;
          p[a] += dx * df * fa; p[a + 1] += dy * df * fa; p[a + 2] += dz * df * fa; p[b] -= dx * df * fb; p[b + 1] -= dy * df * fb; p[b + 2] -= dz * df * fb;
        }
        for (i = 0; i < N; i++) collide(c, cols, i * 3, 0.55);
        if (!c.released) { p[0] = ax; p[1] = ay; p[2] = az; k = (NX - 1) * 3; p[k] = bx; p[k + 1] = by; p[k + 2] = bz; }
      }
    }
    c.prevHands = { a: pa.slice(), b: pb.slice() };
  };
  /* advance to frame index fi; handsFn(frameIndex) -> {a:[x,y,z], b:[x,y,z], release:bool, settle:bool}; cols: collider list; t0f = frame index of the start */
  var shade = function (c) {
    var nr = c.geo.attributes.normal.array, i, d, a;
    for (i = 0; i < N; i++) {
      var ny = nr[i * 3 + 1], sg = ny < 0 ? -1 : 1, nx = nr[i * 3] * sg, nz = nr[i * 3 + 2] * sg; ny *= sg;
      d = Math.max(0, nx * -0.75 + ny * 0.5 + nz * 0.4);                       /* key light, from the camera side and above */
      var ao = Math.min(1, 0.28 + c.p[i * 3 + 1] / 0.13);                       /* darker in the creases close to the ground */
      a = (0.24 + 0.82 * d) * (0.5 + 0.5 * ao); a = Math.min(1, a); c.col[i * 3] = a * 0.98; c.col[i * 3 + 1] = a * 0.985; c.col[i * 3 + 2] = a; }
    c.geo.attributes.color.needsUpdate = true;
  };
  var update = function (c, fi, handsFn, cols, wind) {
    if (fi < c.f || c.f < 0) { var h0 = handsFn(0); reset(c, h0.a, h0.b); c.prevHands = { a: h0.a.slice(), b: h0.b.slice() }; }
    while (c.f < fi) { c.f++; var h = handsFn(c.f); if (h.release && !c.released) c.released = true; step(c, c.f / 30, h, cols, wind); }
    c.geo.attributes.position.needsUpdate = true; c.geo.computeVertexNormals(); shade(c); c.geo.computeBoundingSphere();
  };
  return { make: make, update: update, NX: NX, NY: NY, SX: SX, SY: SY };
})();

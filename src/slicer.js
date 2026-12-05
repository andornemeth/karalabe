// ---- slicer: convex-ish polyhedron model of the kohlrabi and plane cutting ----
// A vertex is [x,y,z, nx,ny,nz, u,v]. A solid is a list of faces: { v: [vertex,...] (CCW seen from outside), k: 0 skin | 1 flesh, n: flat normal for flesh }
// All coordinates are in the "body" frame of the original, uncut kohlrabi.

export const RX = 1.0, RY = 0.84;

export function lump(dx, dy, dz) {
  const phi = Math.atan2(dz, dx), sy2 = 1 - dy * dy;
  return 1 + 0.03 * Math.sin(5 * phi + 0.7) * sy2 + 0.022 * Math.sin(3 * phi + 2.1) * dy * sy2;
}

// 1 on the skin, 0 at the centre
export function shapeS(x, y, z) {
  const qx = x / RX, qy = y / RY, qz = z / RX;
  const l = Math.hypot(qx, qy, qz) || 1e-9;
  return l / lump(qx / l, qy / l, qz / l);
}

// Split by plane n·x = d. Returns [positiveSide, negativeSide] or null if the plane misses.
export function splitFaces(faces, n, d) {
  const A = [], B = [], cut = [], EPS = 1e-7;
  const nx = n[0], ny = n[1], nz = n[2];
  for (const f of faces) {
    const v = f.v, m = v.length, ds = new Array(m);
    let hp = false, hn = false;
    for (let i = 0; i < m; i++) {
      let t = nx * v[i][0] + ny * v[i][1] + nz * v[i][2] - d;
      if (Math.abs(t) < EPS) t = EPS;
      ds[i] = t;
      if (t > 0) hp = true; else hn = true;
    }
    if (!hn) { A.push(f); continue; }
    if (!hp) { B.push(f); continue; }
    const pa = [], pb = [];
    for (let i = 0; i < m; i++) {
      const j = (i + 1) % m, vi = v[i], vj = v[j];
      (ds[i] > 0 ? pa : pb).push(vi);
      if ((ds[i] > 0) !== (ds[j] > 0)) {
        const t = ds[i] / (ds[i] - ds[j]);
        const p = new Array(vi.length);
        for (let c = 0; c < vi.length; c++) p[c] = vi[c] + (vj[c] - vi[c]) * t; // position, normal and uv
        pa.push(p); pb.push(p); cut.push(p);
      }
    }
    if (pa.length >= 3) A.push({ v: pa, k: f.k, n: f.n });
    if (pb.length >= 3) B.push({ v: pb, k: f.k, n: f.n });
  }
  if (!A.length || !B.length || cut.length < 3) return null;

  // cap polygon: sort cut points by angle around their centroid in the plane
  let cx = 0, cy = 0, cz = 0;
  for (const p of cut) { cx += p[0]; cy += p[1]; cz += p[2]; }
  cx /= cut.length; cy /= cut.length; cz /= cut.length;
  // basis u, w with u × w = n
  let ux, uy, uz;
  if (Math.abs(nx) < 0.9) { ux = 0; uy = -nz; uz = ny; } else { ux = nz; uy = 0; uz = -nx; }
  const ul = Math.hypot(ux, uy, uz); ux /= ul; uy /= ul; uz /= ul;
  const wx = ny * uz - nz * uy, wy = nz * ux - nx * uz, wz = nx * uy - ny * ux;
  const items = cut.map(p => {
    const rx = p[0] - cx, ry = p[1] - cy, rz = p[2] - cz;
    return { p, a: Math.atan2(rx * wx + ry * wy + rz * wz, rx * ux + ry * uy + rz * uz) };
  }).sort((a, b) => a.a - b.a);
  const loop = [];
  for (const it of items) {
    const q = loop[loop.length - 1];
    if (q && Math.abs(q[0] - it.p[0]) + Math.abs(q[1] - it.p[1]) + Math.abs(q[2] - it.p[2]) < 1e-6) continue;
    loop.push(it.p);
  }
  if (loop.length > 3) {
    const q = loop[0], r = loop[loop.length - 1];
    if (Math.abs(q[0] - r[0]) + Math.abs(q[1] - r[1]) + Math.abs(q[2] - r[2]) < 1e-6) loop.pop();
  }
  if (loop.length < 3) return null;
  // loop is CCW around +n: outward for the negative side; reversed for the positive side
  B.push({ v: loop, k: 1, n: [nx, ny, nz] });
  A.push({ v: loop.slice().reverse(), k: 1, n: [-nx, -ny, -nz] });
  return [A, B];
}

export function volumeCentroid(faces) {
  let vol = 0, cx = 0, cy = 0, cz = 0;
  for (const f of faces) {
    const v = f.v, a = v[0];
    for (let i = 1; i < v.length - 1; i++) {
      const b = v[i], c = v[i + 1];
      const t = (a[0] * (b[1] * c[2] - b[2] * c[1]) + a[1] * (b[2] * c[0] - b[0] * c[2]) + a[2] * (b[0] * c[1] - b[1] * c[0])) / 6;
      vol += t;
      cx += t * (a[0] + b[0] + c[0]) / 4; cy += t * (a[1] + b[1] + c[1]) / 4; cz += t * (a[2] + b[2] + c[2]) / 4;
    }
  }
  return { vol, c: [cx / vol, cy / vol, cz / vol] };
}

export function faceArea(f) {
  const v = f.v, a = v[0];
  let sx = 0, sy = 0, sz = 0;
  for (let i = 1; i < v.length - 1; i++) {
    const b = v[i], c = v[i + 1];
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    sx += uy * vz - uz * vy; sy += uz * vx - ux * vz; sz += ux * vy - uy * vx;
  }
  return Math.hypot(sx, sy, sz) / 2;
}

import { lump, shapeS, RX, RY } from './slicer.js';
// ---- veg: shapes of the vegetables (pure geometry) ----
// surf() samples a closed surface f(a,b): a runs pole to pole, b around. Vertices carry normal and uv.
function surf(f, rings, seg) {
  const e = 1e-3, P = [];
  const ringCentre = a => { let x = 0, y = 0, z = 0; for (let j = 0; j < 8; j++) { const p = f(a, j / 8); x += p[0]; y += p[1]; z += p[2]; } return [x / 8, y / 8, z / 8]; };
  for (let i = 0; i <= rings; i++) {
    const a = i / rings, row = [], c = ringCentre(a);
    for (let j = 0; j <= seg; j++) {
      const b = j / seg, p = j === seg ? row[0] : f(a, b);
      let nx, ny, nz;
      if (i === 0 || i === rings) { const q = ringCentre(i === 0 ? 0.04 : 0.96); nx = p[0] - q[0]; ny = p[1] - q[1]; nz = p[2] - q[2]; }
      else {
        const a1 = f(a + e, b), a0 = f(a - e, b), b1 = f(a, b + e), b0 = f(a, b - e);
        const ax = a1[0] - a0[0], ay = a1[1] - a0[1], az = a1[2] - a0[2], bx = b1[0] - b0[0], by = b1[1] - b0[1], bz = b1[2] - b0[2];
        nx = ay * bz - az * by; ny = az * bx - ax * bz; nz = ax * by - ay * bx;
        if (nx * (p[0] - c[0]) + ny * (p[1] - c[1]) + nz * (p[2] - c[2]) < 0) { nx = -nx; ny = -ny; nz = -nz; }
      }
      const l = Math.hypot(nx, ny, nz) || 1;
      row.push([p[0], p[1], p[2], nx / l, ny / l, nz / l, b, a]);
    }
    P.push(row);
  }
  const faces = [];
  const add = (a, b, c) => {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    if (nx * nx + ny * ny + nz * nz < 1e-16) return;
    const o = nx * (a[3] + b[3] + c[3]) + ny * (a[4] + b[4] + c[4]) + nz * (a[5] + b[5] + c[5]);
    faces.push({ v: o > 0 ? [a, b, c] : [a, c, b], k: 0, n: null });
  };
  for (let i = 0; i < rings; i++) for (let j = 0; j < seg; j++) {
    const a = P[i][j], b = P[i + 1][j], c = P[i + 1][j + 1], d = P[i][j + 1];
    add(a, b, c); add(a, c, d);
  }
  return faces;
}

function kohlrabiF(a, b) {
  const th = Math.PI * a, ph = 2 * Math.PI * b;
  const dx = Math.sin(th) * Math.cos(ph), dy = Math.cos(th), dz = Math.sin(th) * Math.sin(ph), r = lump(dx, dy, dz);
  return [RX * dx * r, RY * dy * r, RX * dz * r];
}
// tapering root lying along x: thick end at -L, tip at +L
function root(L, Rm, taper) {
  const R = u => Rm * Math.max(0, Math.min(1 - taper * (u + 1) / 2, 2.2 * Math.sqrt(Math.max(0, 1 - u * u))));
  const wob = ph => 1 + 0.035 * Math.sin(2 * ph + 1) + 0.02 * Math.sin(3 * ph);
  return {
    f(a, b) { const u = -Math.cos(Math.PI * Math.max(0, Math.min(1, a))), ph = 2 * Math.PI * b, r = R(u) * wob(ph); return [L * u, r * Math.cos(ph), r * Math.sin(ph)]; },
    shape(x, y, z) { const u = Math.max(-1, Math.min(1, x / L)); return Math.hypot(y, z) / (Math.max(R(u), 1e-3) * wob(Math.atan2(z, y))); },
  };
}
function potato() {
  const A = 0.95, B = 0.62, C = 0.72;
  const lp = (dx, dy, dz) => { const ph = Math.atan2(dz, dx); return 1 + 0.05 * Math.sin(2 * ph + 0.4) * (1 - dy * dy) + 0.045 * dx * dy + 0.03 * Math.sin(3 * ph + 1.3) * dy * (1 - dy * dy); };
  return {
    f(a, b) { const th = Math.PI * a, ph = 2 * Math.PI * b, dx = Math.sin(th) * Math.cos(ph), dy = Math.cos(th), dz = Math.sin(th) * Math.sin(ph), r = lp(dx, dy, dz); return [A * dx * r, B * dy * r, C * dz * r]; },
    shape(x, y, z) { const qx = x / A, qy = y / B, qz = z / C, l = Math.hypot(qx, qy, qz) || 1e-9; return l / lp(qx / l, qy / l, qz / l); },
  };
}
const carrotS = root(1.8, 0.34, 0.62), parsleyS = root(1.5, 0.4, 0.8), potatoS = potato();
const cached = fn => { let c = null; return () => c || (c = fn()); };

// n: how many bite-sized pieces one vegetable should give; cook: seconds until such a piece is tender
export const VEGS = {
  carrot: { id: 'carrot', name: 'Sárgarépa', short: 'Répa', task: '8 karika', n: 8, cook: 60, shape: carrotS.shape, faces: cached(() => surf(carrotS.f, 40, 28)) },
  parsley: { id: 'parsley', name: 'Petrezselyemgyökér', short: 'Gyökér', task: '6 karika', n: 6, cook: 50, shape: parsleyS.shape, faces: cached(() => surf(parsleyS.f, 40, 28)) },
  potato: { id: 'potato', name: 'Krumpli', short: 'Krumpli', task: '8 kocka', n: 8, cook: 35, shape: potatoS.shape, faces: cached(() => surf(potatoS.f, 30, 44)) },
  kohlrabi: { id: 'kohlrabi', name: 'Karalábé', short: 'Karalábé', task: '12 falat', n: 12, cook: 25, shape: shapeS, faces: cached(() => surf(kohlrabiF, 38, 60)) },
};

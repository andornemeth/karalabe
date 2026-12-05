import { splitFaces, volumeCentroid } from './src/slicer.js';
import { VEGS } from './src/veg.js';
let fail = 0;
for (const veg of Object.values(VEGS)) {
  const whole = veg.faces(), V = volumeCentroid(whole).vol;
  // closed mesh: every directed edge has its reverse
  const key = p => p.slice(0, 3).map(x => Math.round(x * 1e5) + 0).join(','), E = new Map();
  for (const f of whole) for (let i = 0; i < f.v.length; i++) { const k = key(f.v[i]) + '|' + key(f.v[(i + 1) % f.v.length]); E.set(k, (E.get(k) || 0) + 1); }
  let open = 0; for (const k of E.keys()) { const [a, b] = k.split('|'); if (!E.has(b + '|' + a)) open++; }
  let rnd = (() => { let s = 7; return () => (s = (s * 16807) % 2147483647) / 2147483647; })();
  let worst = 0, cuts = 0, neg = 0, badN = 0;
  for (const f of whole) for (const p of f.v) if (Math.abs(Math.hypot(p[3], p[4], p[5]) - 1) > 1e-6 || p[3] * (p[0]) + p[4] * p[1] + p[5] * p[2] < -0.05) badN++;
  for (let t = 0; t < 150; t++) {
    let ps = [whole];
    for (let k = 0; k < 5; k++) {
      const a = rnd() * 6.283, b = Math.acos(2 * rnd() - 1), n = [Math.sin(b) * Math.cos(a), Math.cos(b), Math.sin(b) * Math.sin(a)], d = (rnd() - .5) * 0.8;
      const nx = []; for (const p of ps) { const r = splitFaces(p, n, d); if (r) { nx.push(r[0], r[1]); cuts++; } else nx.push(p); } ps = nx;
    }
    worst = Math.max(worst, Math.abs(ps.reduce((a, p) => a + volumeCentroid(p).vol, 0) - V) / V);
    neg += ps.filter(p => volumeCentroid(p).vol <= 0).length;
  }
  const ok = open === 0 && V > 0 && worst < 1e-3 && neg === 0 && badN === 0; if (!ok) fail++;
  console.log(veg.id.padEnd(9), ok ? 'OK ' : 'FAIL', 'faces', whole.length, 'vol', V.toFixed(3), 'bite', (V / veg.n).toFixed(3), 'openEdges', open, 'badNormals', badN, 'cuts', cuts, 'worst', worst.toExponential(1), 'neg', neg);
}
process.exit(fail ? 1 : 0);

// ---- Karalábé Szeletelő: scene, input, game ----
const V3 = THREE.Vector3, Q4 = THREE.Quaternion;
const $ = id => document.getElementById(id);
const canvas = $('gl');
const BOARD = { w: 7.4, d: 4.8, h: 0.26 };

// ---------- renderer / scene ----------
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
const scene = new THREE.Scene();
const HAZE = 0x3f342b;   // the warm air of the kitchen behind the table
scene.background = new THREE.Color(HAZE);
scene.fog = new THREE.Fog(HAZE, 14, 44);
const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 80);
const cam = { az: 0.5, el: 0.62, dist: 9, zoom: 1, tAz: 0.5, tEl: 0.62, target: new V3(0, 0.45, 0), tTarget: new V3(0, 0.45, 0), k: 1, tK: 1 };

function rnd(seed) { let s = seed; return () => (s = (s * 16807) % 2147483647) / 2147483647; }

function canvasTex(w, h, draw, repeat) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

// environment for reflections: a bright studio kitchen, so steel and glaze have something to mirror
{
  const env = new THREE.Scene();
  env.background = new THREE.Color(0x3a2f27);
  const panel = (w, h, d, x, y, z, r, g, b) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial({ color: new THREE.Color(r, g, b) })); m.position.set(x, y, z); env.add(m); };
  panel(9, 0.2, 9, 3, 9, 2, 2.6, 2.3, 1.9);        // warm lamp overhead
  panel(0.2, 7, 9, -12, 5, -2, 1.7, 1.9, 2.2);     // cool window on the left
  panel(8, 5, 0.2, 2, 4, 12, 0.8, 0.7, 0.6);       // soft fill behind the camera
  panel(0.2, 4, 6, 12, 3, -3, 0.6, 0.45, 0.32);    // dim warm wall on the right
  panel(40, 0.2, 40, 0, -3, 0, 0.26, 0.2, 0.15);   // wooden floor
  const pm = new THREE.PMREMGenerator(renderer);
  scene.environment = pm.fromScene(env, 0.035).texture;
  pm.dispose();
}

scene.add(new THREE.HemisphereLight(0xfff1df, 0x4a321c, 0.5));
const key = new THREE.DirectionalLight(0xffdfb5, 2.6);
key.position.set(4.5, 9, 0.5); key.target.position.set(0, 0, -3); scene.add(key.target);
key.castShadow = true;
key.shadow.mapSize.set(2048, 2048);
Object.assign(key.shadow.camera, { left: -11, right: 11, top: 11, bottom: -11, near: 1, far: 34 });
key.shadow.bias = -0.0004; key.shadow.normalBias = 0.025; key.shadow.radius = 5;
scene.add(key);
const rim = new THREE.DirectionalLight(0xb9cbe2, 0.75);
rim.position.set(-9, 5, -4); scene.add(rim);

// the kitchen behind the table: tiled wall, counter, shelf and a window; fog keeps it soft
{
  const K = new THREE.Group(); scene.add(K);
  const std = (color, roughness = 0.8, o) => new THREE.MeshStandardMaterial(Object.assign({ color, roughness }, o));
  const box = (w, h, d, x, y, z, mat) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); K.add(m); return m; };
  const tile = canvasTex(256, 256, (g, w, h) => {
    const r = rnd(41); g.fillStyle = '#b9ad9c'; g.fillRect(0, 0, w, h);
    for (let y = 0; y < 2; y++) for (let x = 0; x < 2; x++) {
      const v = 226 + Math.floor(r() * 16); g.fillStyle = `rgb(${v},${v - 8},${v - 22})`; g.fillRect(x * 128 + 3, y * 128 + 3, 122, 122);
      const gr = g.createLinearGradient(x * 128, y * 128, x * 128 + 128, y * 128 + 128); gr.addColorStop(0, 'rgba(255,255,255,0.22)'); gr.addColorStop(1, 'rgba(90,60,30,0.10)');
      g.fillStyle = gr; g.fillRect(x * 128 + 3, y * 128 + 3, 122, 122);
    }
  }, true);
  tile.repeat.set(22, 5);
  const paint = std(0xd9cdb9, 0.95), woodD = std(0x4d3626, 0.7), stone = std(0xc9c0b2, 0.45), glass = std(0x9db3a6, 0.25, { envMapIntensity: 1.2 });
  const tiles = new THREE.Mesh(new THREE.PlaneGeometry(60, 9), new THREE.MeshStandardMaterial({ map: tile, roughness: 0.35, envMapIntensity: 0.8 }));
  tiles.position.set(0, 4.6, -19); K.add(tiles);
  const upper = new THREE.Mesh(new THREE.PlaneGeometry(60, 14), paint); upper.position.set(0, 16, -19); K.add(upper);
  for (const sx of [-1, 1]) { const w = new THREE.Mesh(new THREE.PlaneGeometry(50, 32), paint); w.position.set(sx * 24, 7, 0); w.rotation.y = -sx * Math.PI / 2; K.add(w); }
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(60, 50), std(0x3a2a1e, 0.9)); floor.rotation.x = -Math.PI / 2; floor.position.set(0, -8, 0); K.add(floor);
  // counter with cabinets along the back wall
  box(44, 7.8, 4.2, 0, -4.1, -16.9, woodD); box(44.4, 0.3, 4.6, 0, -0.05, -16.8, stone);
  for (let i = -5; i <= 5; i++) box(0.08, 7.2, 0.06, i * 4, -4.2, -14.78, std(0x2f2018, 0.8));   // door gaps
  // things on the counter
  const cyl = (r, h, x, z, mat) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 20), mat); m.position.set(x, 0.1 + h / 2, z); K.add(m); return m; };
  const metal = std(0xb9b5ae, 0.3, { metalness: 0.9 }), clay = std(0xa8563a, 0.7), cream = std(0xefe6d6, 0.35);
  cyl(1.1, 1.5, -9.5, -17, metal); cyl(0.55, 1.9, -6.6, -17.2, glass); cyl(0.5, 1.4, -5.3, -16.9, clay); cyl(0.45, 2.3, -4.2, -17.3, glass);
  cyl(0.9, 1.1, 7.5, -17, clay); cyl(0.6, 2.6, 9.6, -17.3, cream); cyl(0.7, 0.9, 11.4, -16.8, metal);
  box(2.6, 3.4, 0.25, 4.2, 1.8, -18.4, std(0x9a7650, 0.6)).rotation.x = -0.12;    // boards leaning on the wall
  box(2.0, 2.6, 0.25, 5.0, 1.4, -18.0, std(0x6b4a34, 0.6)).rotation.x = -0.16;
  const plant = new THREE.Mesh(new THREE.SphereGeometry(1.1, 12, 10), std(0x4f7a3a, 0.9)); plant.scale.set(1, 0.85, 1); plant.position.set(-12.6, 1.7, -17); K.add(plant);
  cyl(0.6, 0.8, -12.6, -17, clay);
  // shelf with bowls and jars
  box(18, 0.28, 1.7, 1.5, 8.6, -18.1, woodD);
  for (const [x, r, h, m] of [[-6, 0.7, 0.7, cream], [-4.3, 0.7, 0.7, cream], [-2.2, 0.45, 1.6, glass], [-0.9, 0.45, 1.3, clay], [1.4, 0.9, 0.5, cream], [4.0, 0.5, 1.8, glass], [5.4, 0.5, 1.2, metal], [7.6, 0.8, 0.9, clay], [9.4, 0.4, 1.5, cream]]) cyl(r, h, x, -18.1, m).position.y = 8.74 + h / 2;
  // window on the left wall: the daylight comes from here
  const day = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.25, 1.2, 1.08), fog: false });
  const pane = new THREE.Mesh(new THREE.PlaneGeometry(9, 9), day); pane.position.set(-23.9, 7, -6); pane.rotation.y = Math.PI / 2; K.add(pane);
  const frame = std(0xf2ece0, 0.6);
  box(0.25, 9.6, 0.35, -23.8, 7, -6, frame); box(0.25, 0.35, 9.6, -23.8, 7, -6, frame);
  box(0.3, 0.4, 10, -23.8, 11.9, -6, frame); box(0.3, 0.4, 10, -23.8, 2.1, -6, frame); box(0.3, 10, 0.4, -23.8, 7, -1.2, frame); box(0.3, 10, 0.4, -23.8, 7, -10.8, frame);
}

// table
{
  const tex = canvasTex(1024, 1024, (g, w, h) => {
    g.fillStyle = '#d9a55c'; g.fillRect(0, 0, w, h);
    const r = rnd(11);
    for (let i = 0; i < 900; i++) {
      const y = r() * h, a = 0.03 + r() * 0.07;
      g.strokeStyle = r() > 0.5 ? `rgba(120,70,20,${a})` : `rgba(255,225,160,${a})`;
      g.lineWidth = 0.5 + r() * 2.5;
      g.beginPath(); g.moveTo(0, y);
      g.bezierCurveTo(w * 0.3, y + (r() - 0.5) * 30, w * 0.7, y + (r() - 0.5) * 30, w, y + (r() - 0.5) * 16);
      g.stroke();
    }
  }, true);
  tex.repeat.set(3, 3);
  const table = new THREE.Mesh(new THREE.CylinderGeometry(12, 12, 0.5, 96),
    new THREE.MeshStandardMaterial({ map: tex, bumpMap: tex, bumpScale: 0.7, roughness: 0.5, envMapIntensity: 0.35 }));
  table.position.y = -BOARD.h - 0.25; table.receiveShadow = true; scene.add(table);
}
// cutting board: glued strips of light and dark wood, as in the photos
{
  const tex = canvasTex(1024, 512, (g, w, h) => {
    const cols = ['#b79872', '#6b5241', '#a58560', '#4b3a31', '#c2a47e', '#7a604b', '#8f7558', '#56433a', '#b39370'];
    const r = rnd(5); let y = 0, i = 0;
    while (y < h) {
      const sh = 40 + r() * 46;
      g.fillStyle = cols[i++ % cols.length]; g.fillRect(0, y, w, sh + 1);
      for (let k = 0; k < 70; k++) {
        const yy = y + r() * sh, a = 0.04 + r() * 0.1;
        g.strokeStyle = r() > 0.55 ? `rgba(30,18,10,${a})` : `rgba(255,235,200,${a})`;
        g.lineWidth = 0.5 + r() * 1.6;
        g.beginPath(); g.moveTo(0, yy); g.bezierCurveTo(w * 0.3, yy + (r() - 0.5) * 8, w * 0.6, yy + (r() - 0.5) * 8, w, yy + (r() - 0.5) * 6); g.stroke();
      }
      y += sh;
    }
    // old knife marks
    for (let k = 0; k < 40; k++) {
      const x = r() * w, yy = r() * h, l = 20 + r() * 90, a = r() * Math.PI;
      g.strokeStyle = `rgba(255,240,215,${0.05 + r() * 0.08})`; g.lineWidth = 0.7;
      g.beginPath(); g.moveTo(x, yy); g.lineTo(x + Math.cos(a) * l, yy + Math.sin(a) * l); g.stroke();
    }
  });
  const side = new THREE.MeshStandardMaterial({ color: 0x6f5642, roughness: 0.6 });
  const top = new THREE.MeshStandardMaterial({ map: tex, bumpMap: tex, bumpScale: 0.9, roughness: 0.46, envMapIntensity: 0.55 });   // oiled wood
  const board = new THREE.Mesh(new THREE.BoxGeometry(BOARD.w, BOARD.h, BOARD.d), [side, side, top, side, side, side]);
  board.position.y = -BOARD.h / 2; board.receiveShadow = true; board.castShadow = true; scene.add(board);
  const tab = new THREE.Mesh(new THREE.BoxGeometry(0.9, BOARD.h, 1.0), side);
  tab.position.set(-BOARD.w / 2 - 0.45, -BOARD.h / 2, 0); tab.receiveShadow = true; tab.castShadow = true; scene.add(tab);
  const loop = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.035, 8, 24), new THREE.MeshStandardMaterial({ color: 0x4a2f22, roughness: 0.8 }));
  loop.rotation.x = Math.PI / 2; loop.position.set(-BOARD.w / 2 - 0.95, -0.1, 0.1); scene.add(loop);
  // the white plate from the photos
  const plate = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.12, 4.4), new THREE.MeshStandardMaterial({ color: 0xf2f0ea, roughness: 0.18 }));
  plate.position.set(-7.4, -BOARD.h + 0.06, -0.8); plate.rotation.y = 0.12; plate.receiveShadow = true; plate.castShadow = true; scene.add(plate);
}

// ---------- kohlrabi materials ----------
const skinTex = canvasTex(1024, 512, (g, w, h) => {
  const gr = g.createLinearGradient(0, 0, 0, h);
  gr.addColorStop(0, '#bdd592'); gr.addColorStop(0.12, '#cfe0ab'); gr.addColorStop(0.5, '#dde7c6');
  gr.addColorStop(0.85, '#e2e3bd'); gr.addColorStop(1, '#d8d6a4');
  g.fillStyle = gr; g.fillRect(0, 0, w, h);
  const r = rnd(3);
  for (let i = 0; i < 520; i++) { // vertical streaks
    const x = r() * w, a = 0.03 + r() * 0.07, y0 = r() * h * 0.5, len = h * (0.3 + r() * 0.7);
    g.strokeStyle = r() > 0.45 ? `rgba(255,255,240,${a})` : `rgba(140,170,95,${a})`;
    g.lineWidth = 1 + r() * 5;
    g.beginPath(); g.moveTo(x, y0); g.lineTo(x + (r() - 0.5) * 14, y0 + len); g.stroke();
  }
  for (let i = 0; i < 7; i++) { // leaf scars: crescent ridges
    const x = r() * w, y = h * (0.25 + r() * 0.5), rw = 50 + r() * 60;
    g.strokeStyle = 'rgba(150,185,100,0.55)'; g.lineWidth = 3;
    g.beginPath(); g.ellipse(x, y, rw, 12 + r() * 10, 0, 0.1, Math.PI - 0.1); g.stroke();
    g.strokeStyle = 'rgba(255,255,235,0.35)'; g.lineWidth = 2;
    g.beginPath(); g.ellipse(x, y - 4, rw, 12, 0, 0.1, Math.PI - 0.1); g.stroke();
  }
  for (let i = 0; i < 160; i++) { // earth specks
    g.fillStyle = `rgba(120,95,50,${0.08 + r() * 0.2})`;
    g.beginPath(); g.arc(r() * w, h * (0.3 + r() * 0.7), 0.6 + r() * 1.8, 0, 7); g.fill();
  }
}, true);
const fleshTex = canvasTex(256, 256, (g, w, h) => {
  g.fillStyle = '#fff'; g.fillRect(0, 0, w, h);
  const r = rnd(9);
  for (let i = 0; i < 2600; i++) {
    const v = 225 + Math.floor(r() * 30);
    g.fillStyle = `rgba(${v},${v},${v - 6},0.5)`;
    g.fillRect(r() * w, r() * h, 1 + r() * 3, 1 + r() * 1.5);
  }
}, true);
// cut surface: colour runs from the core to the edge, with a thin rim under the skin (aS = 1 on the skin)
function fleshMaterial(inner, outer, rim, r0, tint) {
  const m = new THREE.MeshStandardMaterial({ map: fleshTex, color: tint, roughness: 0.24, envMapIntensity: 0.85 });   // a freshly cut face is wet
  const U = { uIn: { value: new THREE.Color(inner) }, uOut: { value: new THREE.Color(outer) }, uRim: { value: new THREE.Color(rim) }, uR0: { value: r0 } };
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float aS;\nvarying float vS;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvS = aS;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vS;\nuniform vec3 uIn;\nuniform vec3 uOut;\nuniform vec3 uRim;\nuniform float uR0;')
      .replace('#include <map_fragment>', `#include <map_fragment>
{ vec3 fc=mix(uIn,uOut,smoothstep(0.1,0.82,vS)); fc=mix(fc,uRim,smoothstep(uR0,uR0+0.06,vS)); diffuseColor.rgb*=fc; }`);
  };
  m.customProgramCacheKey = () => 'veg-flesh';
  return m;
}
function rootTex(base, dark, light, seed) {
  return canvasTex(512, 512, (g, w, h) => {
    g.fillStyle = base; g.fillRect(0, 0, w, h);
    const r = rnd(seed);
    for (let i = 0; i < 260; i++) { // growth rings run around the root
      const y = r() * h, x = r() * w, l = 30 + r() * 160, a = 0.05 + r() * 0.14;
      g.strokeStyle = r() > 0.4 ? dark.replace('A', a) : light.replace('A', a); g.lineWidth = 0.6 + r() * 1.8;
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + l, y + (r() - 0.5) * 5); g.stroke();
    }
    for (let i = 0; i < 90; i++) { g.fillStyle = dark.replace('A', 0.1 + r() * 0.15); g.beginPath(); g.arc(r() * w, r() * h, 0.6 + r() * 1.6, 0, 7); g.fill(); }
  }, true);
}
const potatoTex = canvasTex(512, 512, (g, w, h) => {
  g.fillStyle = '#c9a56c'; g.fillRect(0, 0, w, h);
  const r = rnd(17);
  for (let i = 0; i < 500; i++) { g.fillStyle = r() > 0.5 ? `rgba(120,85,40,${0.04 + r() * 0.08})` : `rgba(235,205,150,${0.04 + r() * 0.08})`; g.beginPath(); g.arc(r() * w, r() * h, 4 + r() * 22, 0, 7); g.fill(); }
  for (let i = 0; i < 26; i++) { const x = r() * w, y = r() * h; g.fillStyle = 'rgba(80,52,24,0.55)'; g.beginPath(); g.ellipse(x, y, 3 + r() * 3, 1.5 + r() * 2, r() * 3, 0, 7); g.fill(); }
  for (let i = 0; i < 400; i++) { g.fillStyle = `rgba(90,60,30,${0.1 + r() * 0.2})`; g.fillRect(r() * w, r() * h, 1.2, 1.2); }
}, true);
// materials per vegetable in three states: raw, tender, overcooked
const MATS = {};
function makeMats(id, tex, rough, inner, outer, rim, r0) {
  const tints = [0xffffff, 0xffe9b8, 0xb9a47c];
  MATS[id] = {
    skin: tints.map(t => new THREE.MeshStandardMaterial({ map: tex, bumpMap: tex, bumpScale: 0.6, color: t, roughness: rough, envMapIntensity: 0.55 })),
    flesh: tints.map(t => fleshMaterial(inner, outer, rim, r0, t)),
  };
}
const lin = (r, g, b) => new THREE.Color().setRGB(r, g, b);
makeMats('kohlrabi', skinTex, 0.46, lin(0.78, 0.79, 0.74), lin(0.97, 0.965, 0.91), lin(0.62, 0.78, 0.40), 0.925);
makeMats('carrot', rootTex('#e8832a', 'rgba(150,66,8,A)', 'rgba(255,196,120,A)', 31), 0.55, 0xffc257, 0xf58a22, 0xdc6414, 0.9);
makeMats('parsley', rootTex('#e6d8b2', 'rgba(132,104,58,A)', 'rgba(255,250,232,A)', 37), 0.6, 0xfffdf0, 0xf7f0da, 0xd6c196, 0.92);
makeMats('potato', potatoTex, 0.7, 0xfbeeae, 0xf4e296, 0x9c7642, 0.95);
const stalkMat = new THREE.MeshStandardMaterial({ color: 0xa9cb78, roughness: 0.5 });
const leafMat = new THREE.MeshStandardMaterial({ color: 0x7dab52, roughness: 0.6, side: THREE.DoubleSide });

// ---------- pieces ----------
const WHOLE = VEGS.kohlrabi.faces();
const pieces = [];
let totalVol = 1;

function buildGeometry(faces, veg) {
  let nSkin = 0, nFlesh = 0;
  for (const f of faces) { if (f.k === 0) nSkin += f.v.length - 2; else nFlesh += f.v.length; }
  const nT = nSkin + nFlesh;
  const pos = new Float32Array(nT * 9), nor = new Float32Array(nT * 9), uv = new Float32Array(nT * 6), aS = new Float32Array(nT * 3);
  let o = 0, u = 0, k = 0;
  const put = (p, nx, ny, nz, s, t, a) => { pos[o] = p[0]; pos[o + 1] = p[1]; pos[o + 2] = p[2]; nor[o] = nx; nor[o + 1] = ny; nor[o + 2] = nz; o += 3; uv[u++] = s; uv[u++] = t; aS[k++] = a; };
  const skin = p => { const l = Math.hypot(p[3], p[4], p[5]) || 1; put(p, p[3] / l, p[4] / l, p[5] / l, p[6], p[7], 1); };
  for (const f of faces) {
    if (f.k !== 0) continue;
    const v = f.v;
    for (let i = 1; i < v.length - 1; i++) { skin(v[0]); skin(v[i]); skin(v[i + 1]); }
  }
  const skinCount = o / 3;
  for (const f of faces) {
    if (f.k !== 1) continue;
    const v = f.v, n = f.n, m = v.length;
    let cx = 0, cy = 0, cz = 0;
    for (const p of v) { cx += p[0]; cy += p[1]; cz += p[2]; }
    const c = [cx / m, cy / m, cz / m];
    let ux, uy, uz;
    if (Math.abs(n[0]) < 0.9) { ux = 0; uy = -n[2]; uz = n[1]; } else { ux = n[2]; uy = 0; uz = -n[0]; }
    const ul = Math.hypot(ux, uy, uz); ux /= ul; uy /= ul; uz /= ul;
    const wx = n[1] * uz - n[2] * uy, wy = n[2] * ux - n[0] * uz, wz = n[0] * uy - n[1] * ux;
    const fl = p => put(p, n[0], n[1], n[2], (p[0] * ux + p[1] * uy + p[2] * uz) * 0.9, (p[0] * wx + p[1] * wy + p[2] * wz) * 0.9, Math.min(1, veg.shape(p[0], p[1], p[2])));
    for (let i = 0; i < m; i++) { fl(c); fl(v[i]); fl(v[(i + 1) % m]); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.setAttribute('aS', new THREE.BufferAttribute(aS, 1));
  g.addGroup(0, skinCount, 0); g.addGroup(skinCount, o / 3 - skinCount, 1);
  g.computeBoundingSphere();
  return g;
}

function makePiece(faces, P, Q, veg = VEGS.kohlrabi) {
  const vc = volumeCentroid(faces);
  // sample points for resting / collision
  let n = 0; for (const f of faces) n += f.v.length;
  const stride = Math.max(1, Math.floor(n / 1400));
  const pts = []; let k = 0;
  for (const f of faces) for (const p of f.v) if (k++ % stride === 0) pts.push(p[0], p[1], p[2]);
  const mesh = new THREE.Mesh(buildGeometry(faces, veg), [MATS[veg.id].skin[0], MATS[veg.id].flesh[0]]);
  mesh.castShadow = mesh.receiveShadow = true;
  mesh.position.copy(P); mesh.quaternion.copy(Q);
  scene.add(mesh);
  const label = document.createElement('div'); label.className = 'pct'; $('labels').appendChild(label);
  const piece = { faces, veg, vol: vc.vol, com: new V3(...vc.c), pts: new Float32Array(pts), mesh, stalks: [], anim: null, flip: 0, label, r: 1 };
  mesh.userData.piece = piece;
  pieces.push(piece);
  return piece;
}
function removePiece(p, keepStalks) {
  scene.remove(p.mesh); p.mesh.geometry.dispose(); p.label.remove();
  if (!keepStalks) for (const s of p.stalks) s.traverse(o => o.geometry && o.geometry.dispose());
  const i = pieces.indexOf(p); if (i >= 0) pieces.splice(i, 1);
}
function clearPieces() { while (pieces.length) removePiece(pieces[0]); }

function addStalks(piece) {
  const r = rnd(21);
  const defs = [[0.0, 0.05, 1.5, 0.9], [2.2, 0.2, 1.1, 0.5], [4.1, 0.24, 0.8, 0.7], [5.3, 0.13, 0.55, 0.3]];
  defs.forEach(([ph, th, len, bend], idx) => {
    const d = new V3(Math.sin(th) * Math.cos(ph), Math.cos(th), Math.sin(th) * Math.sin(ph));
    const rr = lump(d.x, d.y, d.z);
    const base = new V3(RX * d.x * rr, RY * d.y * rr, RX * d.z * rr).multiplyScalar(0.985);
    const out = new V3(Math.cos(ph), 0, Math.sin(ph));
    const p1 = base.clone().addScaledVector(d, len * 0.35).addScaledVector(out, len * 0.12 * bend);
    const p2 = base.clone().addScaledVector(d, len * 0.7).addScaledVector(out, len * 0.45 * bend);
    const p3 = base.clone().addScaledVector(d, len * 0.95).addScaledVector(out, len * 0.95 * bend);
    const curve = new THREE.CatmullRomCurve3([base.clone().addScaledVector(d, -0.05), p1, p2, p3]);
    const grp = new THREE.Group();
    const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 20, 0.05 - idx * 0.006, 10, false), stalkMat);
    tube.castShadow = true; grp.add(tube);
    const collar = new THREE.Mesh(new THREE.SphereGeometry(0.09, 12, 8), stalkMat);
    collar.scale.set(1.3, 0.5, 1.3); collar.position.copy(base); collar.quaternion.setFromUnitVectors(new V3(0, 1, 0), d); grp.add(collar);
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.05 - idx * 0.006, 8, 6), new THREE.MeshStandardMaterial({ color: 0xdfe9c4, roughness: 0.5 }));
    cap.position.copy(p3); cap.scale.setScalar(1.02); grp.add(cap);
    if (idx === 1 || idx === 0) { // small leaf
      const s = new THREE.Shape();
      s.moveTo(0, 0); s.bezierCurveTo(0.22, 0.1, 0.3, 0.42, 0.04, 0.72); s.bezierCurveTo(-0.02, 0.6, -0.3, 0.44, -0.2, 0.12); s.bezierCurveTo(-0.14, 0.04, -0.05, 0.02, 0, 0);
      const leaf = new THREE.Mesh(new THREE.ShapeGeometry(s, 8), leafMat);
      leaf.position.copy(idx === 1 ? p3 : p2); leaf.rotation.set(-0.9 + r() * 0.4, ph + 1, 0.4); leaf.scale.setScalar(idx === 1 ? 0.9 : 0.6);
      leaf.castShadow = true; grp.add(leaf);
    }
    grp.userData.base = base;
    piece.mesh.add(grp); piece.stalks.push(grp);
  });
}

// ---------- resting pose (quasi-static tumbling) ----------
const _m = new THREE.Matrix4(), _c = new V3(), _a = new V3(), _q = new Q4(), _v = new V3();
function minY(piece, Q) {
  _m.makeRotationFromQuaternion(Q); const e = _m.elements, p = piece.pts; let mn = Infinity;
  for (let i = 0; i < p.length; i += 3) { const y = e[1] * p[i] + e[5] * p[i + 1] + e[9] * p[i + 2]; if (y < mn) mn = y; }
  return mn;
}
function settle(piece, P, Q) {
  let step = 0.14; const p = piece.pts;
  for (let it = 0; it < 240; it++) {
    _m.makeRotationFromQuaternion(Q); const e = _m.elements;
    let mn = Infinity;
    for (let i = 0; i < p.length; i += 3) { const y = e[1] * p[i] + e[5] * p[i + 1] + e[9] * p[i + 2]; if (y < mn) mn = y; }
    P.y = -mn;
    let ax = 0, az = 0, cnt = 0;
    for (let i = 0; i < p.length; i += 3) {
      const y = e[1] * p[i] + e[5] * p[i + 1] + e[9] * p[i + 2];
      if (y < mn + 0.012) { ax += e[0] * p[i] + e[4] * p[i + 1] + e[8] * p[i + 2]; az += e[2] * p[i] + e[6] * p[i + 1] + e[10] * p[i + 2]; cnt++; }
    }
    ax = ax / cnt + P.x; az = az / cnt + P.z;
    _c.copy(piece.com).applyQuaternion(Q).add(P);
    const rx = _c.x - ax, rz = _c.z - az, off = Math.hypot(rx, rz);
    if (off < 0.004) break;
    const ang = Math.min(step, Math.atan2(off, _c.y)) * 0.6;
    _a.set(rz / off, 0, -rx / off);
    _q.setFromAxisAngle(_a, ang);
    Q.premultiply(_q).normalize();
    _v.set(P.x - ax, P.y, P.z - az).applyQuaternion(_q);
    P.set(_v.x + ax, _v.y, _v.z + az);
    step *= 0.984;
  }
  // snap to a flat face if nearly resting on one
  let best = null, bd = -0.985;
  for (const f of piece.faces) if (f.k === 1) {
    _v.set(f.n[0], f.n[1], f.n[2]).applyQuaternion(Q);
    if (_v.y < bd && faceArea(f) > 0.05) { bd = _v.y; best = _v.clone(); }
  }
  if (best) { _q.setFromUnitVectors(best, new V3(0, -1, 0)); Q.premultiply(_q).normalize(); }
  P.y = -minY(piece, Q);
}
function radiusXZ(piece, Q) {
  _m.makeRotationFromQuaternion(Q); const e = _m.elements, p = piece.pts;
  _c.copy(piece.com).applyQuaternion(Q); let r2 = 0;
  for (let i = 0; i < p.length; i += 3) {
    const x = e[0] * p[i] + e[4] * p[i + 1] + e[8] * p[i + 2] - _c.x, z = e[2] * p[i] + e[6] * p[i + 1] + e[10] * p[i + 2] - _c.z;
    r2 = Math.max(r2, x * x + z * z);
  }
  return Math.sqrt(r2);
}
function goTo(piece, P, Q, dur, hop) {
  piece.anim = { p0: piece.mesh.position.clone(), q0: piece.mesh.quaternion.clone(), p1: P.clone(), q1: Q.clone(), t: 0, dur, hop: hop || 0 };
}
function targetP(p) { return p.anim ? p.anim.p1 : p.mesh.position; }
function targetQ(p) { return p.anim ? p.anim.q1 : p.mesh.quaternion; }
// keep pieces from overlapping (circles on the board), movers get pushed more than resting ones
function separate(movers) {
  const info = pieces.map(p => {
    const Q = targetQ(p), P = targetP(p).clone();
    const off = p.com.clone().applyQuaternion(Q); off.y = 0;
    return { p, P, off, r: radiusXZ(p, Q) * 0.78, mv: movers.includes(p) };
  });
  const hw = BOARD.w / 2 - 0.15, hd = BOARD.d / 2 - 0.15;
  for (let it = 0; it < 60; it++) {
    for (let i = 0; i < info.length; i++) for (let j = i + 1; j < info.length; j++) {
      const A = info[i], B = info[j];
      let dx = (B.P.x + B.off.x) - (A.P.x + A.off.x), dz = (B.P.z + B.off.z) - (A.P.z + A.off.z);
      let d = Math.hypot(dx, dz); const need = A.r + B.r;
      if (d >= need) continue;
      if (d < 1e-4) { dx = 1; dz = 0; d = 1; }
      const push = (need - d) / d;
      const wa = A.mv === B.mv ? 0.5 : (A.mv ? 0.85 : 0.15);
      A.P.x -= dx * push * wa; A.P.z -= dz * push * wa; B.P.x += dx * push * (1 - wa); B.P.z += dz * push * (1 - wa);
      A.moved = B.moved = true;
    }
    for (const A of info) {
      const cx = A.P.x + A.off.x, cz = A.P.z + A.off.z, mx = Math.max(0.1, hw - A.r), mz = Math.max(0.1, hd - A.r);
      const nx = Math.max(-mx, Math.min(mx, cx)), nz = Math.max(-mz, Math.min(mz, cz));
      if (nx !== cx || nz !== cz) { A.P.x += nx - cx; A.P.z += nz - cz; A.moved = true; }
    }
  }
  for (const A of info) if (A.moved || A.mv) {
    if (A.p.anim) A.p.anim.p1.copy(A.P); else if (A.moved) goTo(A.p, A.P, A.p.mesh.quaternion, 0.45);
  }
}

// ---------- knife ----------
const knife = new THREE.Group();
{
  const s = new THREE.Shape();
  s.moveTo(-0.1, 0.15); s.lineTo(1.0, 0.15); s.quadraticCurveTo(1.45, 0.13, 1.72, 0.02);
  s.quadraticCurveTo(1.3, -0.16, 0.7, -0.17); s.lineTo(-0.1, -0.17); s.closePath();
  const bladeG = new THREE.ExtrudeGeometry(s, { depth: 0.022, bevelEnabled: true, bevelThickness: 0.006, bevelSize: 0.012, bevelSegments: 1 });
  bladeG.translate(0, 0, -0.011);
  const blade = new THREE.Mesh(bladeG, new THREE.MeshStandardMaterial({ color: 0xd6d8dc, metalness: 1, roughness: 0.2, envMapIntensity: 1.15 }));
  blade.castShadow = true; knife.add(blade);
  const handle = new THREE.Mesh(new THREE.CapsuleGeometry(0.1, 0.9, 6, 12), new THREE.MeshStandardMaterial({ color: 0x40271a, roughness: 0.42, envMapIntensity: 0.7 }));
  handle.rotation.z = Math.PI / 2; handle.scale.set(1.25, 1, 0.62); handle.position.set(-0.62, -0.02, 0); handle.castShadow = true; knife.add(handle);
  const bolster = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.34, 0.1), new THREE.MeshStandardMaterial({ color: 0xb9b3ac, metalness: 1, roughness: 0.3 }));
  bolster.position.set(-0.1, -0.01, 0); knife.add(bolster);
  for (const x of [-0.36, -0.64, -0.92]) { const rv = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.135, 12), bolster.material); rv.rotation.x = Math.PI / 2; rv.position.set(x, -0.02, 0); knife.add(rv); }
  scene.add(knife);
}
const KREST = { p: new V3(2.75, 0.035, -1.2), q: new Q4().setFromEuler(new THREE.Euler(-Math.PI / 2, -1.9, 0, 'YXZ')) };
knife.position.copy(KREST.p); knife.quaternion.copy(KREST.q);
let knifeAnim = null;

// ---------- juice drops ----------
const DROPS = 60, dropPos = new Float32Array(DROPS * 3), dropVel = new Float32Array(DROPS * 3), dropLife = new Float32Array(DROPS);
const dropGeo = new THREE.BufferGeometry(); dropGeo.setAttribute('position', new THREE.BufferAttribute(dropPos, 3));
const drops = new THREE.Points(dropGeo, new THREE.PointsMaterial({ color: 0xf4f8e2, size: 0.05, transparent: true, opacity: 0.85, depthWrite: false }));
drops.frustumCulled = false; scene.add(drops);
for (let i = 0; i < DROPS; i++) dropPos[i * 3 + 1] = -50;
let dropI = 0;
function spray(at, n, nrm) {
  for (let k = 0; k < n; k++) {
    const i = dropI++ % DROPS;
    dropPos[i * 3] = at.x; dropPos[i * 3 + 1] = at.y; dropPos[i * 3 + 2] = at.z;
    const s = (Math.random() - 0.5) * 2.4;
    dropVel[i * 3] = nrm.x * s + (Math.random() - 0.5) * 0.8; dropVel[i * 3 + 1] = 1 + Math.random() * 1.8; dropVel[i * 3 + 2] = nrm.z * s + (Math.random() - 0.5) * 0.8;
    dropLife[i] = 0.7;
  }
}

// ---------- audio ----------
const audio = { ctx: null, on: true };
function ac() {
  if (!audio.on) return null;
  try {
    if (!audio.ctx) audio.ctx = new (window.AudioContext || window.webkitAudioContext)();
    if (audio.ctx.state === 'suspended') audio.ctx.resume();
  } catch (e) { return null; }
  return audio.ctx;
}
function sCrunch(strength) {
  const c = ac(); if (!c) return; const t = c.currentTime, len = 0.2;
  const buf = c.createBuffer(1, c.sampleRate * len, c.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) { const x = i / d.length; d[i] = (Math.random() * 2 - 1) * Math.pow(1 - x, 2) * (Math.random() > 0.72 ? 1 : 0.35); }
  const src = c.createBufferSource(); src.buffer = buf;
  const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 0.9;
  bp.frequency.setValueAtTime(3200, t); bp.frequency.exponentialRampToValueAtTime(700, t + len);
  const g = c.createGain(); g.gain.value = 0.5 * strength;
  src.connect(bp).connect(g).connect(c.destination); src.start(t);
  const o = c.createOscillator(), og = c.createGain(); o.type = 'sine';
  o.frequency.setValueAtTime(150, t + 0.09); o.frequency.exponentialRampToValueAtTime(60, t + 0.25);
  og.gain.setValueAtTime(0.0001, t); og.gain.setValueAtTime(0.5, t + 0.09); og.gain.exponentialRampToValueAtTime(0.001, t + 0.3);
  o.connect(og).connect(c.destination); o.start(t); o.stop(t + 0.32);
}
function sTone(freqs, type, vol, gap) {
  const c = ac(); if (!c) return; const t = c.currentTime;
  freqs.forEach((f, i) => {
    const o = c.createOscillator(), g = c.createGain(); o.type = type || 'sine'; o.frequency.value = f;
    const s = t + i * (gap || 0.11);
    g.gain.setValueAtTime(0.0001, s); g.gain.exponentialRampToValueAtTime(vol || 0.16, s + 0.02); g.gain.exponentialRampToValueAtTime(0.001, s + 0.4);
    o.connect(g).connect(c.destination); o.start(s); o.stop(s + 0.45);
  });
}

// ---------- levels ----------
const LEVELS = [
  { id: 'nyelek', name: 'Nyelek le', task: 'Vágd le a levélnyeleket úgy, hogy a gumóból minél kevesebb vesszen el.', hint: 'Engedd lejjebb a kamerát az Oldalról gombbal, és húzz vízszintes vonalat a nyelek tövénél.', start: 'whole', type: 'trim', maxCuts: 3, th: [0.03, 0.07, 0.15] },
  { id: 'felezes', name: 'Felezés', task: 'Vágd pontosan ketté egyetlen vágással.', hint: 'Húzz egy vonalat a karalábén át. A vonal síkjában vág a kés.', start: 'trimmed', type: 'equal', n: 2, maxCuts: 1, th: [0.03, 0.08, 0.18] },
  { id: 'negy', name: 'Négy cikk', task: 'Vágd a fél karalábét 4 egyforma darabra.', hint: 'Felülről könnyebb egyenlően osztani. Egy vonal több darabot is átvághat.', start: 'half', type: 'equal', n: 4, maxCuts: 3, th: [0.08, 0.18, 0.35] },
  { id: 'hat', name: 'Hat cikk', task: 'Vágd a fél karalábét 6 egyforma darabra.', hint: 'Koppints egy darabra, ha meg akarod fordítani.', start: 'half', type: 'equal', n: 6, maxCuts: 5, th: [0.12, 0.25, 0.45] },
  { id: 'nyolc', name: 'Nyolc falat', task: 'Vágd az egész gumót 8 egyforma darabra.', hint: 'Legfeljebb 6 vágásod van. Előbb felezz, aztán a feleket oszd tovább.', start: 'trimmed', type: 'equal', n: 8, maxCuts: 6, th: [0.15, 0.3, 0.5] },
  { id: 'roham', name: 'Konyhai roham', task: '12 nagyjából egyforma darab, 60 másodperc alatt.', hint: 'Gyorsan, de egyenletesen. A maradék idő pontot ér.', start: 'trimmed', type: 'equal', n: 12, maxCuts: 11, time: 60, th: [0.3, 0.5, 0.8] },
  { id: 'szabad', name: 'Szabad vágás', task: 'Nincs feladat. Vágd, ahogy jólesik.', hint: 'A címkék az egész gumó százalékában mutatják a darabokat.', start: 'whole', type: 'free', maxCuts: Infinity },
];
const game = { state: 'menu', li: 0, cuts: 0, t0: 0, timeLeft: 0, labelsUntil: 0, evalAt: 0, busyUntil: 0 };
let best = {};
try { best = JSON.parse(localStorage.getItem('karalabe-best') || '{}') || {}; } catch (e) { best = {}; }
function saveBest() { try { localStorage.setItem('karalabe-best', JSON.stringify(best)); } catch (e) { /* storage unavailable */ } }

function startFaces(kind) {
  if (kind === 'whole') return WHOLE;
  const trimmed = splitFaces(WHOLE, [0, 1, 0], RY * 0.9)[1];
  if (kind === 'trimmed') return trimmed;
  return splitFaces(trimmed, [1, 0, 0], 0)[0];
}
function loadLevel(i) {
  soupReset();
  game.li = i; const L = LEVELS[i];
  clearPieces();
  const faces = startFaces(L.start);
  const Q = new Q4(), P = new V3(0, 0, 0);
  if (L.start === 'half') Q.setFromAxisAngle(new V3(0, 0, 1), 0.5);
  const p = makePiece(faces, P, Q);
  if (L.start === 'half') { settle(p, P, Q); P.x = -p.com.clone().applyQuaternion(Q).x; P.z = 0; p.mesh.quaternion.copy(Q); }
  P.y = -minY(p, Q); p.mesh.position.copy(P);
  if (L.start === 'whole') addStalks(p);
  totalVol = p.vol;
  game.cuts = 0; game.state = 'play'; game.t0 = performance.now(); game.timeLeft = L.time || 0; game.evalAt = 0; game.labelsUntil = 0;
  $('result').hidden = true; $('menu').hidden = true; $('app').classList.remove('menu');
  $('lvlName').textContent = `${i + 1}. ${L.name}`; $('lvlTask').textContent = L.task; $('lvlHint').textContent = L.hint;
  setView(L.type === 'trim' ? 0 : 1, true);
  hud();
}
function hud() {
  const L = lvl();
  $('cuts').textContent = L.maxCuts === Infinity ? `${game.cuts}` : `${Math.max(0, L.maxCuts - game.cuts)}`;
  $('cutsLbl').textContent = L.maxCuts === Infinity ? 'vágás' : 'vágás maradt';
  $('goal').textContent = L.type === 'equal' ? `${pieces.length} / ${L.n}` : `${pieces.length}`;
  $('timeBox').hidden = !L.time && L.type !== 'soup';
  if (L.time) $('time').textContent = Math.ceil(game.timeLeft);
}
const pct = v => (v * 100).toFixed(1).replace('.', ',') + ' %';
function finish(stars, score, title, text) {
  const L = lvl();
  game.state = 'result';
  if (stars > 0 || soup.active) {
    const b = best[L.id];
    if (!b || score > b.score) { best[L.id] = { stars: Math.max(stars, b ? b.stars : 0), score }; saveBest(); }
    sTone([523, 659, 784].slice(0, stars + (stars === 3 ? 0 : 1)), 'triangle', 0.14);
  } else sTone([196, 147], 'sawtooth', 0.07, 0.16);
  $('resTitle').textContent = title; $('resText').textContent = text;
  $('resStars').innerHTML = [0, 1, 2].map(k => `<span class="${k < stars ? 'on' : ''}">★</span>`).join('');
  $('resStars').setAttribute('aria-label', `${stars} csillag a háromból`);
  $('resScore').textContent = stars > 0 || soup.active ? `${score} pont` : '';
  const list = pieces.map(p => p.vol / totalVol).sort((a, b) => b - a);
  $('resBars').innerHTML = list.map(f => `<i style="flex:${Math.max(0.02, f)}" title="${pct(f)}"></i>`).join('');
  $('btnNext').hidden = !(stars > 0 && !soup.active && game.li < LEVELS.length - 1);
  $('resRows').innerHTML = '';
  $('result').hidden = false;
  renderDots();
}
function evaluate() {
  const L = lvl();
  if (L.type === 'free' || L.type === 'soup' || game.state !== 'play') return;
  const left = L.maxCuts - game.cuts;
  if (L.type === 'trim') {
    const big = pieces.reduce((a, b) => (a.vol > b.vol ? a : b));
    if (!big.stalks.length) {
      const loss = 1 - big.vol / totalVol;
      const stars = loss <= L.th[0] ? 3 : loss <= L.th[1] ? 2 : loss <= L.th[2] ? 1 : 0;
      const score = Math.max(0, Math.round(1000 - loss * 4000)) + left * 60;
      finish(stars, score, stars ? ['', 'Megvan', 'Szép vágás', 'Tiszta munka'][stars] : 'Túl sok veszett el',
        `A gumó ${pct(loss)}-a ment el a nyelekkel. ${stars === 3 ? '' : 'Három csillaghoz legfeljebb 3 % veszhet el.'}`);
    } else if (left <= 0) finish(0, 0, 'Maradt rajta nyél', 'Elfogytak a vágások, de a legnagyobb darabon még van levélnyél.');
    return;
  }
  const n = pieces.length;
  if (n > L.n) return finish(0, 0, 'Túl sok darab lett', `${L.n} darab kellett, ${n} lett. Egy vonal minden darabot átvág, amin áthalad.`);
  if (n === L.n) {
    const mean = totalVol / n;
    const dev = Math.max(...pieces.map(p => Math.abs(p.vol / mean - 1)));
    const stars = dev <= L.th[0] ? 3 : dev <= L.th[1] ? 2 : dev <= L.th[2] ? 1 : 0;
    const score = Math.max(0, Math.round(1000 * (1 - dev))) + left * 50 + Math.round(game.timeLeft) * 8;
    const big = Math.max(...pieces.map(p => p.vol)) / totalVol, small = Math.min(...pieces.map(p => p.vol)) / totalVol;
    return finish(stars, score, stars ? ['', 'Megvan', 'Szép vágás', 'Mesteri'][stars] : 'Túl egyenetlen',
      `Legnagyobb darab: ${pct(big)}, legkisebb: ${pct(small)}. A tökéletes ${pct(1 / n)} lenne.`);
  }
  if (left <= 0) finish(0, 0, 'Elfogytak a vágások', `${L.n} darab kellett, de csak ${n} lett.`);
}

// ---------- cutting ----------
const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
function rayAt(x, y) {
  const r = canvas.getBoundingClientRect();
  ndc.set(((x - r.left) / r.width) * 2 - 1, -((y - r.top) / r.height) * 2 + 1);
  ray.setFromCamera(ndc, camera);
  return ray.ray.direction.clone();
}
function pieceAt(x, y) {
  rayAt(x, y);
  const h = ray.intersectObjects(pieces.map(p => p.mesh), false)[0];
  return h ? h.object.userData.piece : null;
}
function cutScreen(x0, y0, x1, y1) {
  if (game.state !== 'play' || performance.now() < game.busyUntil) return false;
  const dA = rayAt(x0, y0), dB = rayAt(x1, y1);
  const n = new V3().crossVectors(dA, dB);
  if (n.lengthSq() < 1e-10) return false;
  n.normalize();
  const hit = new Set(); let depth = 0, nd = 0;
  for (let i = 0; i <= 40; i++) {
    const t = i / 40;
    rayAt(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t);
    const h = ray.intersectObjects(pieces.map(p => p.mesh), false)[0];
    if (h) { hit.add(h.object.userData.piece); depth += h.distance; nd++; }
  }
  const D = nd ? depth / nd + 0.4 : cam.dist * cam.zoom;
  const A = camera.position.clone().addScaledVector(dA, D), B = camera.position.clone().addScaledVector(dB, D);
  const dir = B.clone().sub(A).normalize();
  let up = new V3().crossVectors(n, dir); if (up.y < 0) up.negate();
  const zAxis = new V3().crossVectors(dir, up);
  const q = new Q4().setFromRotationMatrix(new THREE.Matrix4().makeBasis(dir, up, zAxis));
  const d0 = n.dot(camera.position);
  knifeAnim = { phase: 'cut', t: 0, A: A.addScaledVector(dir, -0.9), B: B.addScaledVector(dir, -0.6), up, q, done: false, apply: () => applyCut(n, d0, [...hit]) };
  game.busyUntil = performance.now() + 330;
  return true;
}
function applyCut(n, d, targets) {
  const made = [];
  for (const p of targets) {
    if (!pieces.includes(p)) continue;
    const P = p.mesh.position, Q = p.mesh.quaternion;
    const nb = n.clone().applyQuaternion(Q.clone().invert());
    const res = splitFaces(p.faces, [nb.x, nb.y, nb.z], d - n.dot(P));
    if (!res) continue;
    const vA = volumeCentroid(res[0]).vol, vB = volumeCentroid(res[1]).vol;
    if (vA < totalVol * 0.0015 || vB < totalVol * 0.0015) continue;
    const stalks = p.stalks.slice();
    p.stalks.forEach(s => p.mesh.remove(s));
    removePiece(p, true);
    const halves = res.map(f => makePiece(f, P, Q, p.veg));
    for (const s of stalks) {
      const b = s.userData.base, side = nb.x * b.x + nb.y * b.y + nb.z * b.z - (d - n.dot(P)) > 0 ? 0 : 1;
      halves[side].mesh.add(s); halves[side].stalks.push(s);
    }
    // push apart along the cut normal; after a flat cut the upper part slides off sideways
    const wcs = halves.map(hp => hp.com.clone().applyQuaternion(Q).add(P));
    const flat = Math.abs(n.y) > 0.75;
    const h = new V3(n.x, 0, n.z);
    if (flat) {
      h.set(wcs[0].x - wcs[1].x, 0, wcs[0].z - wcs[1].z);
      if (h.length() < 0.05) h.set(Math.cos(cam.az), 0, -Math.sin(cam.az));
    }
    h.normalize();
    halves.forEach((hp, i) => {
      const sgn = i === 0 ? 1 : -1, upper = flat && wcs[i].y > wcs[1 - i].y;
      const P2 = P.clone(), Q2 = Q.clone();
      if (flat) { if (upper) P2.addScaledVector(h, sgn * 1.5); } else P2.addScaledVector(h, sgn * 0.14);
      settle(hp, P2, Q2);
      goTo(hp, P2, Q2, upper ? 0.7 : 0.55, upper ? 0.25 : 0);
      made.push(hp);
    });
    const mid = p.com.clone().applyQuaternion(Q).add(P);
    spray(mid, 14, n);
  }
  if (made.length) {
    separate(made);
    game.cuts++; game.labelsUntil = performance.now() + 3200; game.evalAt = performance.now() + 1050;
    sCrunch(1);
  } else sCrunch(0.25);
  hud();
}
function flipPiece(p) {
  if (game.state !== 'play') return;
  const flats = p.faces.filter(f => f.k === 1 && faceArea(f) > 0.12).sort((a, b) => faceArea(b) - faceArea(a));
  const Q = targetQ(p).clone(), P = targetP(p).clone();
  const wc0 = p.com.clone().applyQuaternion(Q).add(P);
  const k = p.flip++ % (flats.length + 1);
  if (k < flats.length) {
    const nw = new V3(...flats[k].n).applyQuaternion(Q);
    if (nw.y < -0.97) return flipPiece(p);
    Q.premultiply(new Q4().setFromUnitVectors(nw, new V3(0, -1, 0)));
  } else Q.premultiply(new Q4().setFromAxisAngle(new V3(Math.cos(cam.az), 0, -Math.sin(cam.az)), Math.PI));
  P.y = -minY(p, Q);
  const wc1 = p.com.clone().applyQuaternion(Q).add(P); P.x += wc0.x - wc1.x; P.z += wc0.z - wc1.z;
  settle(p, P, Q);
  goTo(p, P, Q, 0.6, 0.55);
  separate([p]);
  sTone([330], 'sine', 0.05);
}

// ---------- input ----------
const guide = $('guide'), ptrs = new Map();
let drag = null, orbit = null;
function showGuide(a, b) {
  const r = canvas.getBoundingClientRect();
  guide.setAttribute('x1', a.x - r.left); guide.setAttribute('y1', a.y - r.top); guide.setAttribute('x2', b.x - r.left); guide.setAttribute('y2', b.y - r.top);
  guide.style.opacity = 1;
}
canvas.addEventListener('contextmenu', e => e.preventDefault());
canvas.addEventListener('pointerdown', e => {
  canvas.setPointerCapture(e.pointerId);
  ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (ptrs.size === 2) {
    drag = null; guide.style.opacity = 0; stirCancel();
    const [a, b] = [...ptrs.values()];
    orbit = { cx: (a.x + b.x) / 2, cy: (a.y + b.y) / 2, d: Math.hypot(a.x - b.x, a.y - b.y) };
  } else if (e.button === 2 || e.shiftKey) orbit = { cx: e.clientX, cy: e.clientY, d: 0 };
  else if (ptrs.size === 1) { if (!stirStart(e)) drag = { x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY, t: performance.now() }; }
});
canvas.addEventListener('pointermove', e => {
  if (!ptrs.has(e.pointerId)) return;
  ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (soup.stir) { stirMove(e); return; }
  if (orbit) {
    const v = [...ptrs.values()];
    const cx = v.reduce((s, p) => s + p.x, 0) / v.length, cy = v.reduce((s, p) => s + p.y, 0) / v.length;
    cam.tAz -= (cx - orbit.cx) * 0.007; cam.tEl = Math.max(0.03, Math.min(1.5, cam.tEl + (cy - orbit.cy) * 0.006));
    if (v.length === 2 && orbit.d) { const d = Math.hypot(v[0].x - v[1].x, v[0].y - v[1].y); cam.zoom = Math.max(0.45, Math.min(1.5, cam.zoom * orbit.d / d)); orbit.d = d; }
    orbit.cx = cx; orbit.cy = cy;
  } else if (drag) {
    drag.x = e.clientX; drag.y = e.clientY;
    if (Math.hypot(drag.x - drag.x0, drag.y - drag.y0) > 10 && game.state === 'play') showGuide({ x: drag.x0, y: drag.y0 }, drag);
  }
});
function endPtr(e) {
  if (!ptrs.has(e.pointerId)) return;
  ptrs.delete(e.pointerId);
  if (soup.stir) { stirEnd(e); return; }
  if (orbit) { if (ptrs.size === 0) orbit = null; else { const p = [...ptrs.values()][0]; orbit = { cx: p.x, cy: p.y, d: 0 }; } return; }
  if (!drag) return;
  const len = Math.hypot(drag.x - drag.x0, drag.y - drag.y0);
  guide.style.opacity = 0;
  if (e.type !== 'pointercancel') {
    if (len < 10 && performance.now() - drag.t < 400) { const p = pieceAt(drag.x, drag.y); if (p && !p.anim) flipPiece(p); }
    else if (len >= 36) cutScreen(drag.x0, drag.y0, drag.x, drag.y);
  }
  drag = null;
}
canvas.addEventListener('pointerup', endPtr); canvas.addEventListener('pointercancel', endPtr);
canvas.addEventListener('wheel', e => { e.preventDefault(); cam.zoom = Math.max(0.45, Math.min(1.5, cam.zoom * (1 + Math.sign(e.deltaY) * 0.08))); }, { passive: false });
window.addEventListener('keydown', e => {
  if (e.key === 'ArrowLeft') cam.tAz -= 0.3; else if (e.key === 'ArrowRight') cam.tAz += 0.3;
  else if (e.key === 'ArrowUp') cam.tEl = Math.min(1.5, cam.tEl + 0.15); else if (e.key === 'ArrowDown') cam.tEl = Math.max(0.03, cam.tEl - 0.15);
  else if (e.key === 'r' || e.key === 'R') { if (game.state !== 'menu') restart(); }
  else return;
  if (e.key.startsWith('Arrow')) e.preventDefault();
});
const VIEWS = [['Oldalról', 0.07], ['Ferdén', 0.62], ['Felülről', 1.5], ['Fazék', 0.95]];
let viewI = 1;
function setView(i, snap) {
  const S = soup.active, pot = S && i === 3;
  viewI = S ? i % 4 : i % 3;
  cam.tEl = S && viewI === 1 ? 0.74 : VIEWS[viewI][1];
  if (pot) { cam.tTarget.set(POT.x, 1.0, POT.z); cam.tK = 0.8; }
  else if (S) { cam.tTarget.set(0.5, 0.5, camera.aspect < 1 ? -3.0 : -2.5); cam.tK = camera.aspect < 1 ? 1.05 : 1.55; }
  else { cam.tTarget.set(0, 0.45, 0); cam.tK = 1; }
  if (snap) { cam.tAz = viewI === 0 ? 0.25 : 0.5; }
  $('btnView').textContent = `Nézet: ${VIEWS[viewI][0]}`;
}
const restart = () => (soup.active ? startSoup() : loadLevel(game.li));
$('btnView').onclick = () => setView((viewI + 1) % (soup.active ? 4 : 3));
$('btnL').onclick = () => { cam.tAz -= Math.PI / 4; };
$('btnR').onclick = () => { cam.tAz += Math.PI / 4; };
$('btnRetry').onclick = restart;
$('btnMenu').onclick = () => { soupReset(); setView(1); game.state = 'menu'; $('result').hidden = true; $('menu').hidden = false; $('app').classList.add('menu'); renderDots(); };
$('btnSound').onclick = () => { audio.on = !audio.on; $('btnSound').textContent = audio.on ? 'Hang: be' : 'Hang: ki'; $('btnSound').setAttribute('aria-pressed', audio.on); };
$('btnAgain').onclick = restart;
$('btnNext').onclick = () => loadLevel(Math.min(LEVELS.length - 1, game.li + 1));
$('btnResMenu').onclick = $('btnMenu').onclick;
const RANKS = ['Kezdő kukta', 'Kukta', 'Szakács', 'Mesterszakács'];
function renderDots() {
  const sb = best.leves; $('soupBest').textContent = sb ? `Eddigi legjobb: ${RANKS[sb.stars]} · ${sb.score} pont` : '';
}

// ---------- loop ----------
function resize() {
  const w = canvas.clientWidth, h = canvas.clientHeight;
  if (!w || !h) return;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  const hf = Math.atan(Math.tan(camera.fov * Math.PI / 360) * camera.aspect);
  cam.dist = Math.max(8.2, Math.min(19, 3.0 / Math.tan(hf)));
  camera.updateProjectionMatrix();
}
new ResizeObserver(resize).observe(canvas); resize();
const ease = t => 1 - Math.pow(1 - t, 3);
const reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
let last = performance.now();
const _p = new V3();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  // camera
  const k = reduced ? 1 : 1 - Math.pow(0.0015, dt);
  cam.az += (cam.tAz - cam.az) * k; cam.el += (cam.tEl - cam.el) * k;
  cam.target.lerp(cam.tTarget, k); cam.k += (cam.tK - cam.k) * k;
  if (game.state === 'menu' && !reduced) cam.tAz += dt * 0.12;
  const D = cam.dist * cam.zoom * cam.k;
  scene.fog.near = D + 6; scene.fog.far = D + 32;
  camera.position.set(cam.target.x + D * Math.cos(cam.el) * Math.sin(cam.az), cam.target.y + D * Math.sin(cam.el), cam.target.z + D * Math.cos(cam.el) * Math.cos(cam.az));
  camera.lookAt(cam.target);
  // pieces
  for (const p of pieces) if (p.anim) {
    const a = p.anim; a.t = Math.min(1, a.t + dt / (reduced ? 0.01 : a.dur));
    const e = ease(a.t);
    p.mesh.quaternion.slerpQuaternions(a.q0, a.q1, e);
    p.mesh.position.lerpVectors(a.p0, a.p1, e);
    const fall = a.p0.y + (a.p1.y - a.p0.y) * a.t * a.t + Math.sin(Math.PI * a.t) * a.hop;
    p.mesh.position.y = Math.max(fall, -minY(p, p.mesh.quaternion));
    if (a.t >= 1) { p.mesh.position.copy(a.p1); p.mesh.quaternion.copy(a.q1); p.anim = null; }
  }
  // knife
  if (knifeAnim) {
    const a = knifeAnim;
    if (a.phase === 'cut') {
      a.t = Math.min(1, a.t + dt / 0.2);
      knife.quaternion.slerp(a.q, 0.6);
      _p.lerpVectors(a.A, a.B, a.t).addScaledVector(a.up, 0.2 + 1.0 * (1 - a.t) * (1 - a.t));
      knife.position.lerp(_p, 0.75);
      if (a.t >= 0.6 && !a.done) { a.done = true; a.apply(); }
      if (a.t >= 1) { a.phase = 'back'; a.t = 0; a.p0 = knife.position.clone(); a.q0 = knife.quaternion.clone(); }
    } else {
      a.t = Math.min(1, a.t + dt / 0.5); const e = ease(a.t);
      knife.position.lerpVectors(a.p0, KREST.p, e); knife.position.y += Math.sin(Math.PI * e) * 0.8;
      knife.quaternion.slerpQuaternions(a.q0, KREST.q, e);
      if (a.t >= 1) knifeAnim = null;
    }
  }
  // drops
  for (let i = 0; i < DROPS; i++) if (dropLife[i] > 0) {
    dropLife[i] -= dt; dropVel[i * 3 + 1] -= 9 * dt;
    dropPos[i * 3] += dropVel[i * 3] * dt; dropPos[i * 3 + 1] += dropVel[i * 3 + 1] * dt; dropPos[i * 3 + 2] += dropVel[i * 3 + 2] * dt;
    if (dropLife[i] <= 0 || dropPos[i * 3 + 1] < 0) { dropLife[i] = 0; dropPos[i * 3 + 1] = -50; }
  }
  dropGeo.attributes.position.needsUpdate = true;
  // game clock
  const L = lvl();
  if (game.state === 'play') {
    if (L.time) {
      game.timeLeft = Math.max(0, L.time - (now - game.t0) / 1000); $('time').textContent = Math.ceil(game.timeLeft);
      if (game.timeLeft <= 0) finish(0, 0, 'Lejárt az idő', `${L.n} darab kellett, ${pieces.length} lett.`);
    }
    if (game.evalAt && now >= game.evalAt) { game.evalAt = 0; evaluate(); }
  }
  soupUpdate(dt, now);
  renderer.render(scene, camera);
  // labels
  const show = game.state !== 'menu' && pieces.length > 1 && (L.type === 'free' || game.state === 'result' || now < game.labelsUntil);
  const w = canvas.clientWidth, h = canvas.clientHeight;
  for (const p of pieces) {
    if (!show) { p.label.style.opacity = 0; continue; }
    _p.copy(p.com).applyQuaternion(p.mesh.quaternion).add(p.mesh.position); _p.y += 0.25; _p.project(camera);
    p.label.style.opacity = 1;
    p.label.style.transform = `translate(-50%,-50%) translate(${((_p.x + 1) / 2 * w).toFixed(1)}px,${((1 - _p.y) / 2 * h).toFixed(1)}px)`;
    const txt = pct(p.vol / totalVol); if (p.label.textContent !== txt) p.label.textContent = txt;
  }
  requestAnimationFrame(frame);
}


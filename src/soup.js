// ---- soup: the pot, cooking, stirring, ladling and scoring ----
const POT = { x: 0.8, z: -6.8, r: 1.95, h: 1.7, y0: -0.06, liq: 1.14 };
const SOUP = { id: 'leves', name: 'Zöldségleves', type: 'soup', maxCuts: Infinity };
const RECIPE = ['carrot', 'parsley', 'potato', 'kohlrabi'];
const RAW = 0.8, OVER = 2.4;           // a piece is tender while RAW <= cooked <= OVER
const doneState = c => (c < RAW ? 0 : c <= OVER ? 1 : 2);
// phase: cook (on the heat) -> ladle (off the heat, filling cups) -> rest (cups finish the cooking) -> done
const soup = { active: false, phase: 'cook', t: 0, sed: 0, burn: 0, state: {}, vols: {}, cur: null, items: [], spin: 0, spinV: 0, stir: null, nextAt: 0, hudAt: 0, speed: 1, restT: 0, finishAt: 0, toastT: 0, askAt: 0, cheerT: 0, told: {} };
const lvl = () => (soup.active ? SOUP : LEVELS[game.li]);
const LIQ_Y = POT.y0 + POT.liq;
const REST = 3.5;

const potGroup = new THREE.Group(); potGroup.position.set(POT.x, 0, POT.z); potGroup.visible = false; scene.add(potGroup);
const brothMat = new THREE.MeshStandardMaterial({ color: 0xe0a02c, transparent: true, opacity: 0.74, roughness: 0.05, envMapIntensity: 0.7, depthWrite: false });
const eyeMat = new THREE.MeshBasicMaterial({ color: 0xffe28a, transparent: true, opacity: 0.45, depthWrite: false });
// living surface: slow ripples, simmer rings, darker towards the rim
const brothU = { uT: { value: 0 } };
brothMat.defines = { USE_UV: '' };
brothMat.onBeforeCompile = sh => {
  sh.uniforms.uT = brothU.uT;
  sh.fragmentShader = sh.fragmentShader
    .replace('#include <common>', '#include <common>\nuniform float uT;')
    .replace('#include <color_fragment>', `#include <color_fragment>
{ float rr = length(vUv - 0.5) * 2.0; diffuseColor.rgb *= mix(1.06, 0.58, smoothstep(0.4, 1.0, rr)); diffuseColor.a = mix(diffuseColor.a, 0.94, smoothstep(0.5, 1.0, rr)); }`)
    .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
{ vec2 q = vUv * 14.0; float rr = length(vUv - 0.5) * 2.0;
  vec2 w = vec2(sin(q.y * 1.7 + uT * 1.3) + sin((q.x + q.y) * 1.1 - uT * 0.9), cos(q.x * 1.5 - uT * 1.1) + sin((q.x - q.y) * 1.3 + uT * 0.7));
  w += normalize(vUv - 0.5 + 1e-4) * sin(rr * 46.0 - uT * 4.0) * 0.7 * smoothstep(0.0, 0.3, rr);
  normal = normalize(normal + vec3(w, 0.0) * 0.04); }`);
};
brothMat.customProgramCacheKey = () => 'broth';
const murkMat = new THREE.MeshBasicMaterial({ color: 0xc98a22, transparent: true, opacity: 0.3, depthWrite: false });   // layers of broth: deeper pieces fade
const brushed = canvasTex(64, 256, (g, w, h) => { const r = rnd(71); g.fillStyle = '#808080'; g.fillRect(0, 0, w, h); for (let i = 0; i < 260; i++) { const v = 90 + Math.floor(r() * 80); g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(0, r() * h, w, 0.6 + r() * 1.4); } }, true);
brushed.repeat.set(1, 5);
const steel = new THREE.MeshStandardMaterial({ color: 0xaeb4bc, metalness: 1, roughness: 0.34, bumpMap: brushed, bumpScale: 0.55, envMapIntensity: 1.25, side: THREE.DoubleSide });
const greenMat = new THREE.MeshStandardMaterial({ color: 0x4f8a2c, roughness: 0.7, side: THREE.DoubleSide });
function fatEyes(radius, n, seed, size = 1) { // the little golden discs that float on a clear soup
  const g = new THREE.Group(), r = rnd(seed);
  for (let i = 0; i < n; i++) {
    const m = new THREE.Mesh(new THREE.CircleGeometry((0.03 + r() * 0.07) * size, 12), eyeMat);
    const a = r() * 6.283, d = Math.sqrt(r()) * radius;
    m.rotation.x = -Math.PI / 2; m.position.set(Math.cos(a) * d, 0, Math.sin(a) * d); m.renderOrder = 3; g.add(m);
  }
  return g;
}
function flecks(radius, n, seed, size = 1, mat = greenMat) { // chopped herbs lying on the surface
  const g = new THREE.Group(), r = rnd(seed);
  for (let i = 0; i < n; i++) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry((0.05 + r() * 0.05) * size, (0.04 + r() * 0.04) * size), mat);
    const a = r() * 6.283, d = Math.sqrt(r()) * radius;
    m.rotation.set(-Math.PI / 2 + (r() - 0.5) * 0.5, 0, r() * 3); m.position.set(Math.cos(a) * d, 0.012, Math.sin(a) * d); m.renderOrder = 4; g.add(m);
  }
  return g;
}
let potMesh, liquid, eyes, glow;
{
  const R = POT.r, H = POT.h;
  const prof = [[0, 0], [R - 0.12, 0], [R, 0.12], [R, H], [R + 0.06, H + 0.04], [R - 0.07, H + 0.04], [R - 0.07, 0.1], [0, 0.1]].map(p => new THREE.Vector2(p[0], p[1]));
  potMesh = new THREE.Mesh(new THREE.LatheGeometry(prof, 72), steel);
  potMesh.position.y = POT.y0; potMesh.castShadow = potMesh.receiveShadow = true; potGroup.add(potMesh);
  for (const sgn of [-1, 1]) {
    const h = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.06, 8, 20, Math.PI), steel);
    h.rotation.set(-Math.PI / 2, 0, 0); const g = new THREE.Group(); g.add(h);
    g.rotation.y = -sgn * Math.PI / 2; g.position.set(sgn * R, POT.y0 + H - 0.32, 0); h.castShadow = true; potGroup.add(g);
  }
  liquid = new THREE.Mesh(new THREE.CircleGeometry(R - 0.07, 64), brothMat);
  liquid.rotation.x = -Math.PI / 2; liquid.position.y = LIQ_Y; liquid.renderOrder = 2; potGroup.add(liquid);
  for (const d of [0.1, 0.2, 0.3]) { const m = new THREE.Mesh(new THREE.CircleGeometry(R - 0.08, 48), murkMat); m.rotation.x = -Math.PI / 2; m.position.y = LIQ_Y - d; m.renderOrder = 1; potGroup.add(m); }
  eyes = fatEyes(R - 0.3, 34, 41); eyes.position.y = LIQ_Y + 0.004; potGroup.add(eyes);
  // induction hob under the pot
  const hob = new THREE.Mesh(new THREE.BoxGeometry(4.9, 0.2, 4.9), new THREE.MeshStandardMaterial({ color: 0x121416, roughness: 0.12, envMapIntensity: 1.2 }));
  hob.position.y = POT.y0 - 0.1; hob.receiveShadow = true; hob.castShadow = true; potGroup.add(hob);
  glow = new THREE.Mesh(new THREE.RingGeometry(R + 0.08, R + 0.17, 64), new THREE.MeshBasicMaterial({ color: 0xff5a1f }));
  glow.rotation.x = -Math.PI / 2; glow.position.y = POT.y0 + 0.004; potGroup.add(glow);
  const RO = R + 1.0, haloTex = canvasTex(256, 256, (g, w) => { const gr = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2), k = (R + 0.12) / RO; gr.addColorStop(0, 'rgba(255,90,30,0)'); gr.addColorStop(k - 0.12, 'rgba(255,90,30,0)'); gr.addColorStop(k, 'rgba(255,120,50,0.85)'); gr.addColorStop(Math.min(1, k + 0.2), 'rgba(255,80,20,0.18)'); gr.addColorStop(1, 'rgba(255,80,20,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, w); });
  const halo = new THREE.Mesh(new THREE.PlaneGeometry(RO * 2, RO * 2), new THREE.MeshBasicMaterial({ map: haloTex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
  halo.position.z = 0.003; glow.add(halo);
}
// bubbles on the surface
const NB = 36, bubPos = new Float32Array(NB * 3), bubLife = new Float32Array(NB);
const bubGeo = new THREE.BufferGeometry(); bubGeo.setAttribute('position', new THREE.BufferAttribute(bubPos, 3));
const bubbles = new THREE.Points(bubGeo, new THREE.PointsMaterial({ color: 0xfff3c4, size: 0.07, transparent: true, opacity: 0.7, depthWrite: false }));
bubbles.frustumCulled = false; bubbles.renderOrder = 4; potGroup.add(bubbles);
// steam
const steamTex = canvasTex(64, 64, (g, w, h) => {
  const gr = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
  gr.addColorStop(0, 'rgba(255,255,255,0.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, w, h);
});
function steamSprite() { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: steamTex, transparent: true, opacity: 0, depthWrite: false })); s.renderOrder = 5; return s; }
const steam = [];
for (let i = 0; i < 12; i++) { const s = steamSprite(); s.userData = { t: i / 12, x: 0, z: 0 }; potGroup.add(s); steam.push(s); }
// wooden spoon, shown while stirring
const spoon = new THREE.Group();
{
  const wood = new THREE.MeshStandardMaterial({ color: 0xb98a55, roughness: 0.7 });
  const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.06, 2.9, 10), wood); handle.position.y = 1.45; handle.castShadow = true;
  const bowl = new THREE.Mesh(new THREE.SphereGeometry(0.26, 14, 10), wood); bowl.scale.set(0.8, 0.3, 1.1); bowl.position.y = -0.05;
  spoon.add(handle, bowl); spoon.rotation.set(0.3, 0, -0.42); spoon.visible = false; potGroup.add(spoon);
}
// steel ladle, shown while filling the cups
const ladle = new THREE.Group();
{
  const bowl = new THREE.Mesh(new THREE.SphereGeometry(0.34, 20, 12, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), steel); bowl.castShadow = true;
  const broth = new THREE.Mesh(new THREE.CircleGeometry(0.32, 24), brothMat); broth.rotation.x = -Math.PI / 2; broth.position.y = -0.04; broth.renderOrder = 2;
  const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 2.6, 8), steel); handle.position.set(0.5, 1.2, 0); handle.rotation.z = -0.38; handle.castShadow = true;
  ladle.add(bowl, broth, handle); ladle.visible = false; scene.add(ladle);
}

// ---------- flow ----------
function soupHint(t) {
  const el = $('toast'); el.textContent = t; el.hidden = false;
  clearTimeout(soup.toastT); soup.toastT = setTimeout(() => { el.hidden = true; }, 5000);
}
function cheer(t) {   // a short pat on the back; separate from the hint so neither hides the other
  const el = $('cheer'); el.textContent = t; el.hidden = false; sTone([660, 880], 'triangle', 0.05, 0.07);
  clearTimeout(soup.cheerT); soup.cheerT = setTimeout(() => { el.hidden = true; }, 2400);
}
// the pot speaks up while it cooks: tender, about to overcook, stir me, serve now
function soupEvents() {
  const inPot = soup.items.filter(it => it.cup < 0 && it.fly >= 1);
  for (const id of RECIPE) {
    const its = inPot.filter(it => it.veg.id === id), t = soup.told[id] || (soup.told[id] = {});
    if (!its.length) continue;
    const name = VEGS[id].name.toLowerCase();
    if (!t.good && its.filter(it => it.st >= 1).length >= its.length * 0.6) { t.good = true; soupHint(`Megpuhult a ${name}!`); sTone([784, 988], 'sine', 0.07, 0.09); }
    if (!t.soon && t.good && its.filter(it => it.c > OVER - 12 / it.T).length >= its.length * 0.4) { t.soon = true; soupHint(`A ${name} mindjárt szétfő! Ideje tálalni.`); sTone([330, 262], 'triangle', 0.08, 0.12); }
  }
  const all = RECIPE.every(id => soup.state[id] === 'pot' && soup.told[id] && soup.told[id].good), ready = all && inPot.length > 0 && inPot.filter(it => it.st === 1).length >= inPot.length * 0.8;
  if (ready && !soup.told.ready) { soup.told.ready = true; soupHint('Minden megpuhult. Most tálalj!'); sTone([523, 659, 784], 'triangle', 0.1); }
  $('btnServe').classList.toggle('ready', ready);
  if (soup.sed >= 0.7 && !soup.told.sed) { soup.told.sed = true; soupHint('Kavard meg, kezd leülepedni! Körözz az ujjaddal a fazékban.'); sCrunch(0.12); }
  if (soup.sed < 0.4) soup.told.sed = false;
  $('sedBox').classList.toggle('warn', soup.sed >= 0.7);
}
function soupReset() {
  for (const it of soup.items) { scene.remove(it.mesh); it.mesh.geometry.dispose(); }
  soup.items.length = 0; soup.active = false; soup.stir = null; soup.nextAt = 0; soup.finishAt = 0; soup.cur = null; soup.phase = 'cook';
  potGroup.visible = false; spoon.visible = false; ladle.visible = false;
  cupsReset(); seasonReset();
  clearTimeout(soup.toastT); $('toast').hidden = true;
  $('app').classList.remove('soup', 'served', 'ladle'); $('step').hidden = true; $('cheer').hidden = true; clearTimeout(soup.cheerT); soup.told = {}; $('btnServe').classList.remove('ready'); $('sedBox').classList.remove('warn'); $('stages').hidden = true; $('moreMenu').classList.remove('open'); soup.askAt = 0;
  for (const id of ['recipe', 'soupTools', 'sedBox', 'cupBox', 'shelf']) $(id).hidden = true;
}
function startSoup(mode) {
  soupReset(); clearPieces();
  soup.mode = mode || soup.mode || 'quick'; soup.speed = soup.mode === 'slow' ? 0.45 : 1;
  Object.assign(soup, { active: true, phase: 'cook', t: 0, sed: 0, burn: 0, spin: 0, spinV: 0, state: {}, vols: {} });
  RECIPE.forEach(id => { soup.state[id] = 'todo'; });
  game.state = 'play'; game.cuts = 0; game.evalAt = 0; game.labelsUntil = 0; game.timeLeft = 0;
  potGroup.visible = true; cupGroup.visible = true; glow.visible = true;
  $('result').hidden = true; $('menu').hidden = true; $('app').classList.remove('menu'); $('app').classList.add('soup');
  for (const id of ['recipe', 'soupTools', 'sedBox', 'cupBox', 'shelf', 'step', 'stages']) $(id).hidden = false;
  $('btnPot').hidden = false; $('btnServe').textContent = 'Tálalás';
  $('lvlName').textContent = SOUP.name;
  $('lvlTask').textContent = 'Vágd fel a zöldségeket, tedd a fazékba, fűszerezd, kavard meg, és merd ki meleg csészékbe.';
  $('lvlHint').textContent = 'A nagy darab lassabban puhul. 80 °C fölött a csésze továbbfőzi, amit belemersz.';
  $('recipe').innerHTML = RECIPE.map(id => `<li><button class="rec" id="rec-${id}" data-id="${id}">${VEGS[id].short}<span class="seg"><i></i><i></i><i></i></span></button></li>`).join('');
  $('recipe').querySelectorAll('button').forEach(b => { b.onclick = () => pickVeg(b.dataset.id); });
  setView(1, true);
  loadVeg(RECIPE[0]);
  soupHud(true);
}
function loadVeg(id) {
  const veg = VEGS[id], Q = new Q4(), P = new V3(0, 0, 0.3);
  const stalky = id === 'kohlrabi' && soup.mode === 'slow';   // the long game: trim the leaf stalks yourself
  const p = makePiece(id === 'kohlrabi' ? startFaces(stalky ? 'whole' : 'trimmed') : veg.faces(), P, Q, veg);
  if (id !== 'kohlrabi') settle(p, P, Q);
  const c = p.com.clone().applyQuaternion(Q); P.x = -c.x; P.z = 0.3 - c.z; P.y = -minY(p, Q);
  p.mesh.quaternion.copy(Q); p.mesh.position.copy(P); p.mesh.position.y += 2.2;
  goTo(p, P, Q, 0.4);
  if (stalky) addStalks(p);
  totalVol = p.vol; soup.vols[id] = p.vol; soup.cur = id; soup.state[id] = 'board'; game.cuts = 0;
  hud(); soupHud(true);
}
function pickVeg(id) {
  if (!soup.active || game.state !== 'play' || soup.phase !== 'cook' || soup.state[id] !== 'todo') return;
  if (soup.cur && pieces.length > 1) return soupHint('Előbb tedd a fazékba, ami a deszkán van.');
  if (soup.cur) { soup.state[soup.cur] = 'todo'; clearPieces(); }
  soup.nextAt = 0; loadVeg(id);
}
function toPot() {
  if (!soup.active || game.state !== 'play' || soup.phase !== 'cook' || !pieces.length || performance.now() < game.busyUntil) return;
  const stalky = pieces.filter(p => p.stalks.length);
  if (stalky.length) {
    if (stalky.length === pieces.length) return soupHint('Előbb vágd le a karalábé levélnyeleit: húzz vízszintes vonalat a nyelek tövénél.');
    stalky.forEach(p => removePiece(p)); soupHint('A nyeles vég a komposztba került.');
  }
  const veg = VEGS[soup.cur], ideal = soup.vols[veg.id] / veg.n;
  pieces.forEach((p, i) => {
    p.label.remove(); p.anim = null;
    const a = Math.random() * 6.283, b = Math.random() * 6.283;
    soup.items.push({
      mesh: p.mesh, veg, vol: p.vol, ideal, com: p.com.clone(), c: 0, st: 0, cup: -1, wx: 0, wz: 0,
      T: veg.cook * Math.max(0.75, Math.min(1.5, Math.pow(p.vol / ideal, 0.5))),   // thicker pieces take longer
      r: Math.sqrt(Math.random()) * (POT.r - 0.6), th: Math.random() * 6.283, depth: 0.02 + Math.random() * 0.3, ph: Math.random() * 6,
      q0: p.mesh.quaternion.clone(), q1: new Q4().setFromEuler(new THREE.Euler(Math.sin(a) * 0.6, b, Math.cos(a) * 0.6)),
      p0: p.com.clone().applyQuaternion(p.mesh.quaternion).add(p.mesh.position), fly: -i * 0.06,
    });
  });
  { const vs = pieces.map(p => p.vol), mean = vs.reduce((a, v) => a + v, 0) / vs.length; if (vs.length >= Math.max(3, veg.n - 3) && vs.length <= veg.n + 3 && Math.max(...vs.map(v => Math.abs(v / mean - 1))) < 0.4) cheer('Szép egyforma darabok!'); }
  pieces.length = 0;
  soup.state[veg.id] = 'pot'; soup.cur = null; soup.nextAt = performance.now() + 900;
  hud(); soupHud(true);
}
function stirBy(d) {
  const was = soup.sed; soup.spinV += d * 2.2; soup.sed = Math.max(0, soup.sed - Math.abs(d) / (Math.PI * 3));
  if (was >= 0.5 && soup.sed < 0.5) cheer('Jókor kavartál!');
}

// ---------- pointer on the pot: stir while cooking, ladle after ----------
const _sp = new V3(), _sq = new Q4(), _sy = new V3(0, 1, 0);
function toScreen(x, y, z) { const r = canvas.getBoundingClientRect(); _sp.set(x, y, z).project(camera); return [r.left + (_sp.x + 1) / 2 * r.width, r.top + (1 - _sp.y) / 2 * r.height]; }
function onPlane(x, y, h) { const d = rayAt(x, y), o = ray.ray.origin, t = (h - o.y) / d.y; return [o.x + d.x * t, o.z + d.z * t]; }
function spoonTo(x, y) {
  let [lx, lz] = onPlane(x, y, LIQ_Y); lx -= POT.x; lz -= POT.z; const l = Math.hypot(lx, lz), m = POT.r - 0.4;
  if (l > m) { lx *= m / l; lz *= m / l; }
  spoon.position.set(lx, LIQ_Y - 0.25, lz);
}
function stirStart(e) {
  if (!soup.active || game.state !== 'play' || (soup.phase !== 'cook' && soup.phase !== 'ladle')) return false;
  rayAt(e.clientX, e.clientY);
  const hits = ray.intersectObjects([potMesh, liquid, ...pieces.map(p => p.mesh)], false);
  if (!hits.length || (hits[0].object !== potMesh && hits[0].object !== liquid)) {
    const ci = soup.phase === 'ladle' ? cupAt(e.clientX, e.clientY) : -1; if (ci < 0) return false;
    soup.stir = { kind: 'tap', ci, x: e.clientX, y: e.clientY, moved: 0 }; return true;
  }
  const c = toScreen(POT.x, LIQ_Y, POT.z);
  soup.stir = { kind: soup.phase === 'ladle' ? 'ladle' : 'stir', x: e.clientX, y: e.clientY, a: Math.atan2(e.clientY - c[1], e.clientX - c[0]), moved: 0, t: performance.now(), from: onPlane(e.clientX, e.clientY, LIQ_Y) };
  if (soup.stir.kind === 'ladle') { ladle.visible = true; ladleTo(e.clientX, e.clientY); }
  return true;
}
function stirMove(e) {
  const s = soup.stir;
  s.moved += Math.hypot(e.clientX - s.x, e.clientY - s.y); s.x = e.clientX; s.y = e.clientY;
  if (s.kind === 'tap') return;
  if (s.kind === 'ladle') return ladleTo(e.clientX, e.clientY);
  const c = toScreen(POT.x, LIQ_Y, POT.z), a = Math.atan2(e.clientY - c[1], e.clientX - c[0]);
  let d = a - s.a; if (d > Math.PI) d -= 2 * Math.PI; if (d < -Math.PI) d += 2 * Math.PI;
  s.a = a;
  if (s.moved > 10) { stirBy(d); spoon.visible = true; spoonTo(e.clientX, e.clientY); }
}
function stirEnd(e) {
  const s = soup.stir; stirCancel();
  if (e.type === 'pointercancel') return;
  if (s.kind === 'tap') { if (s.moved < 16) sprinkleCup(s.ci); return; }
  if (s.kind === 'ladle') { const ci = cupAt(e.clientX, e.clientY); if (ci >= 0) pour(ci, s.from); else if (s.moved > 20) soupHint('Húzd a merőkanalat a fazékból egy csésze fölé.'); return; }
  if (s.moved < 10 && performance.now() - s.t < 400) toPot();   // a tap on the pot
}
function stirCancel() { soup.stir = null; spoon.visible = false; ladle.visible = false; }

// ---------- per-frame ----------
function placeItem(it, cx, cy, cz, q, s) {
  it.mesh.quaternion.copy(q); it.mesh.scale.setScalar(s);
  _sp.copy(it.com).applyQuaternion(q).multiplyScalar(s);
  it.mesh.position.set(cx - _sp.x, cy - _sp.y, cz - _sp.z);
}
function setCooked(it) { const st = doneState(it.c); if (st !== it.st) { it.st = st; it.mesh.material = [MATS[it.veg.id].skin[st], MATS[it.veg.id].flesh[st]]; } }
function soupCounts(id, inCups) { const n = [0, 0, 0]; for (const it of soup.items) if (it.veg.id === id && (!inCups || it.cup >= 0)) n[it.st]++; return n; }
function guideText() {   // always says what the next step is
  if (soup.phase === 'ladle') {
    const full = CUPS.list.filter(c => c.ladles >= 2).length;
    if (!soup.items.some(it => it.cup < 0)) return 'Elfogyott a zöldség a fazékból. Petrezselyemért koppints a csészékre, aztán nyomd meg: Kész.';
    return `Merés: húzd az ujjad a fazékban úszó darabokról egy csészére (2 fér bele). Petrezselyem: koppints a csészére. Tele: ${full}/4. Végül: Kész.`;
  }
  if (soup.phase === 'rest') return CUPS.temp > 80 ? 'A forró csészék még főzik a levest…' : 'A leves megpihen a csészékben…';
  if (soup.cur) {
    const v = VEGS[soup.cur];
    if (pieces.some(p => p.stalks.length)) return 'Előbb a nyelek: húzz vízszintes vonalat a karalábé levélnyeleinek tövénél, aztán darabold fel.';
    if (pieces.length <= 1) return `Vágás: húzd át az ujjad a deszkán a zöldségen. Cél: ${v.task}.`;
    return `${pieces.length} darab van a deszkán (cél: ${v.task}). Vágj tovább, vagy nyomd meg: Fazékba.`;
  }
  if (RECIPE.some(id => soup.state[id] === 'todo')) return 'Jön a következő zöldség…';
  return 'Minden a fazékban van. Kavard körkörös húzással, fűszerezz, állítsd be a csészék hőfokát, kóstolj. Ha megpuhult: Tálalás.';
}
function soupHud(force) {
  const now = performance.now(); if (!force && now < soup.hudAt) return; soup.hudAt = now + 250;
  $('step').textContent = guideText();
  const stage = soup.phase === 'cook' ? (RECIPE.every(id => soup.state[id] === 'pot') ? 1 : 0) : soup.phase === 'done' ? 3 : 2;
  [...$('stages').children].forEach((li, k) => { li.className = k === stage ? 'on' : k < stage ? 'done' : ''; });
  $('time').textContent = Math.floor(soup.t);
  $('sedBar').style.width = `${Math.round(soup.sed * 100)}%`; $('sedBox').classList.toggle('hot', soup.sed >= 1);
  $('cupNow').textContent = Math.round(CUPS.temp);
  for (const id of RECIPE) {
    const b = $('rec-' + id); if (!b) continue;
    const st = soup.state[id], n = soupCounts(id);
    const told = soup.told[id] || {};
    b.className = 'rec ' + st + (st === 'pot' && soup.phase === 'cook' ? (told.soon ? ' soon' : told.good ? ' good' : '') : '');
    const txt = st === 'todo' ? (soup.phase === 'cook' ? VEGS[id].task : 'kimaradt') : st === 'board' ? `${VEGS[id].task} · a deszkán` : `${n[0]} nyers · ${n[1]} jó · ${n[2]} szétfőtt`;
    b.title = `${VEGS[id].name}: ${txt}`; b.setAttribute('aria-label', b.title);
    for (let k = 0; k < 3; k++) b.lastChild.children[k].style.flexGrow = st === 'pot' ? n[k] : 0;
  }
}
function soupUpdate(dt, now) {
  if (!soup.active) return;
  const playing = game.state === 'play', cooking = playing && soup.phase === 'cook', cdt = cooking ? dt * soup.speed : 0;
  if (soup.nextAt && now >= soup.nextAt) { soup.nextAt = 0; const nx = RECIPE.find(id => soup.state[id] === 'todo'); if (nx && cooking && !soup.cur) loadVeg(nx); }
  if (soup.finishAt && now >= soup.finishAt) { soup.finishAt = 0; startRest(); }
  soup.spin += soup.spinV * dt; soup.spinV *= Math.exp(-1.6 * dt);
  eyes.rotation.y = -soup.spin * 0.8;
  const after = soup.phase === 'rest' ? afterCook() * dt / REST : 0;   // hot cups go on cooking
  let landed = 0;
  for (const it of soup.items) {
    if (it.cup >= 0) {
      const cup = CUPS.list[it.cup];
      if (it.fly2 < 1) {
        it.fly2 = Math.min(1, it.fly2 + dt / 0.55); const t = it.fly2;
        placeItem(it, it.pA.x + (it.pB.x - it.pA.x) * t, it.pA.y + (it.pB.y - it.pA.y) * t + Math.sin(Math.PI * t) * 1.1, it.pA.z + (it.pB.z - it.pA.z) * t, it.q1, 0.72 + (it.s2 - 0.72) * t);
        if (t >= 1) { cupFill(cup); sTone([300, 210], 'sine', 0.05, 0.05); }
      }
      if (after) { it.c += after; setCooked(it); }
      continue;
    }
    const ang = it.th + soup.spin * (0.6 + 0.4 * it.r / POT.r);
    const tx = POT.x + Math.cos(ang) * it.r, tz = POT.z + Math.sin(ang) * it.r;
    const ty = LIQ_Y - it.depth + 0.03 * Math.sin(now * 0.0017 + it.ph);
    it.wx = tx; it.wz = tz;
    if (it.fly < 1) {
      it.fly += dt / 0.62; const t = Math.max(0, Math.min(1, it.fly));
      if (it.fly >= 1) { it.fly = 1; spray(new V3(tx, LIQ_Y, tz), 3, _sy); sTone([340, 230], 'sine', 0.07, 0.05); }
      _sq.slerpQuaternions(it.q0, it.q1, t);
      placeItem(it, it.p0.x + (tx - it.p0.x) * t, it.p0.y + (ty - it.p0.y) * t + Math.sin(Math.PI * t) * 2.6, it.p0.z + (tz - it.p0.z) * t, _sq, 1 - 0.28 * t);
      if (it.fly < 1) continue;
    }
    landed++;
    _sq.setFromAxisAngle(_sy, -soup.spin * 0.5).multiply(it.q1);
    placeItem(it, tx, ty, tz, _sq, 0.72);
    it.c += cdt / it.T; setCooked(it);
  }
  if (landed && cooking) {
    soup.t += cdt; soup.sed = Math.min(1, soup.sed + cdt / 50);
    if (soup.sed >= 1) soup.burn += cdt;
  }
  seasonUpdate(landed ? cdt : 0, after); fallsUpdate(dt); brothU.uT.value = now * 0.001 * (cooking ? 1 : 0.35);
  cupsUpdate(dt);
  if (soup.phase === 'rest') { soup.restT += dt; if (soup.restT >= REST) finishSoup(); }
  // bubbles and steam
  const act = !cooking ? 0.15 : landed ? 1 : 0.35;
  for (let i = 0; i < NB; i++) {
    bubLife[i] -= dt;
    if (bubLife[i] <= 0) {
      if (Math.random() < act * 0.08) { const a = Math.random() * 6.283, d = Math.sqrt(Math.random()) * (POT.r - 0.2); bubPos[i * 3] = Math.cos(a) * d; bubPos[i * 3 + 1] = LIQ_Y + 0.02; bubPos[i * 3 + 2] = Math.sin(a) * d; bubLife[i] = 0.25 + Math.random() * 0.4; }
      else bubPos[i * 3 + 1] = -50;
    }
  }
  bubGeo.attributes.position.needsUpdate = true;
  for (const s of steam) {
    const u = s.userData; u.t += dt * 0.28;
    if (u.t >= 1) { u.t = 0; const a = Math.random() * 6.283, d = Math.random() * (POT.r - 0.5); u.x = Math.cos(a) * d; u.z = Math.sin(a) * d; }
    s.position.set(u.x + Math.sin(u.t * 5 + u.z) * 0.25, LIQ_Y + 0.3 + u.t * 3.2, u.z);
    s.scale.setScalar(0.9 + u.t * 2.2); s.material.opacity = Math.sin(Math.PI * u.t) * 0.22 * (0.5 + act * 0.5);
  }
  if (cooking) soupEvents(); else $('btnServe').classList.remove('ready');
  if (playing) soupHud(false);
}

// ---------- serving ----------
function serve() {   // the Tálalás / Kész button
  if (!soup.active || game.state !== 'play') return;
  if (soup.phase === 'cook') {
    if (!soup.items.some(it => it.fly >= 1)) return soupHint('Még üres a fazék. Vágj fel valamit, és tedd bele.');
    const left = RECIPE.filter(id => soup.state[id] !== 'pot'), now = performance.now();
    if (left.length && now > soup.askAt) { soup.askAt = now + 6000; return soupHint(`Még nincs a fazékban: ${left.map(id => VEGS[id].name.toLowerCase()).join(', ')}. Ha így is tálalnál, nyomd meg még egyszer.`); }
    if (soup.cur) soup.state[soup.cur] = 'todo';
    clearPieces(); soup.cur = null; soup.nextAt = 0; stirCancel();
    soup.phase = 'ladle'; glow.visible = false; $('app').classList.add('ladle');
    $('btnPot').hidden = true; $('btnServe').textContent = 'Kész'; $('cupSet').disabled = true;
    cam.tTarget.set(POT.x, 0.3, camera.aspect < 1 ? -4.8 : -5.0); cam.tEl = 0.92; cam.tAz = 0; cam.tK = camera.aspect < 1 ? 1.12 : 1.25; cam.zoom = 1;
    hud();
  } else if (soup.phase === 'ladle') {
    if (!CUPS.list.some(c => c.ladles)) return soupHint('Még egy csészébe sem mertél.');
    startRest();
  }
}
function startRest() {
  if (soup.phase !== 'ladle') return;
  soup.phase = 'rest'; soupHud(true); soup.restT = 0; soup.finishAt = 0; stirCancel();
  const k = camera.aspect < 1;
  cam.tTarget.set(CUPS.x + (k ? 0 : 1.9), 0.3, CUPS.z + (k ? 5.2 : 0.2)); cam.tEl = 0.95; cam.tAz = 0; cam.tK = k ? 1.0 : 1.15; cam.zoom = 1;
}
const GUESTS = ['Nagymama', 'Zsófi', 'Bence', 'Feri bácsi'];
const PRAISE = ['Pont ilyet főzött az én nagymamám is.', 'Ez nagyon finom, kérek még!', 'Szép tiszta leves, minden falat puha.', 'Ilyet rég ettem, le a kalappal.'];
function guestSays(c, i, se, T, burnt) {   // -> [stars 0..5, sentence]
  if (!c.ladles) return [0, 'Én nem kaptam levest.'];
  const its = soup.items.filter(it => it.cup === c.i), V = its.reduce((a, it) => a + it.vol, 0);
  const vol = st => its.filter(it => it.st === st).reduce((a, it) => a + it.vol, 0);
  const worst = st => { const o = {}; for (const it of its) if (it.st === st) o[it.veg.id] = (o[it.veg.id] || 0) + it.vol; const k = Object.keys(o).sort((x, y) => o[y] - o[x])[0]; return k && VEGS[k].name.toLowerCase(); };
  const kinds = new Set(its.map(it => it.veg.id)).size, warm = Math.max(0, Math.min(1, (T - 40) / 15));
  const s = (V ? 0.45 * vol(1) / V + 0.15 * Math.min(1, kinds / 3) : 0) + 0.15 * warm + 0.15 * Math.min(1, se.pts / 270) + 0.1 * c.ladles / 2;
  const stars = Math.max(2, Math.min(5, Math.round(5 * s) - (burnt > 60 ? 1 : 0)));
  const say = [];
  if (!V) say.push('Nekem csak lé jutott, zöldség nélkül.');
  if (V && vol(0) / V > 0.25) say.push(`A ${worst(0)} még roppant a fogam alatt.`);
  if (V && vol(2) / V > 0.25) say.push(`A ${worst(2)} teljesen szétfőtt.`);
  if (season.salt < 2) say.push('Sótlan, kérnék bele sót.'); else if (season.salt > 4) say.push('Jaj, ezt elsóztad.');
  if (season.pepper >= 4) say.push('Nagyon csíp a bors.');
  if (T < 55) say.push('Mire hozzám ért, langyos lett.');
  if (burnt) say.push('Kicsit kozmás íze van.');
  if (c.ladles < 2) say.push('Csak fél csészével kaptam.');
  if (season.lovageAt < 0) say.push('Valami zöldfűszer hiányzik belőle.');
  if (V && kinds < 3) say.push('Nem jutott bele mindenféle zöldség.');
  if (season.noodle && season.noodleSt !== 1) say.push(season.noodleSt ? 'A tészta szétázott benne.' : 'A tészta még kemény.');
  // every guest finds something good first, then at most one complaint (one of the two biggest, so they do not all repeat it)
  const topOf = st => { const o = {}; for (const it of its) if (it.st === st) o[it.veg.id] = (o[it.veg.id] || 0) + it.vol; const k = Object.keys(o).sort((x, y) => o[y] - o[x])[0]; return k && VEGS[k].name.toLowerCase(); };
  const good = [];
  if (V && vol(1) / V >= 0.5) good.push(`A ${topOf(1)} pont jó puha.`);
  if (T >= 55) good.push('Jó meleg volt.');
  if (season.salt >= 2 && season.salt <= 4) good.push('Szépen sóztad.');
  if (c.herbOn) good.push('A friss petrezselyem jólesett rajta.');
  if (season.noodle && season.noodleSt === 1) good.push('A tészta pont jó benne.');
  if (lovageAge() >= 40) good.push('Érezni rajta a lestyánt.');
  if (V && kinds >= 3) good.push('Jutott bele mindenféle.');
  if (!good.length) good.push('Köszönöm, hogy főztél nekem.');
  const gripe = say[i % 2] || (stars >= 4 ? '' : say[0]) || '';
  const t = !gripe ? `${PRAISE[i]} ${good[i % good.length]}` : `${good[i % good.length]} De ${gripe[0].toLowerCase()}${gripe.slice(1)}`;
  return [stars, t];
}
function finishSoup() {
  soup.phase = 'done';
  const inCups = soup.items.filter(it => it.cup >= 0), cups = CUPS.list;
  let V = 0, good = 0, bite = 0;
  for (const it of inCups) { V += it.vol; if (it.st === 1) good += it.vol; const k = it.vol / it.ideal; if (k >= 0.35 && k <= 2.4) bite += it.vol; }
  const complete = RECIPE.reduce((s, id) => s + (soup.vols[id] ? Math.min(1, soup.items.filter(it => it.veg.id === id).reduce((a, it) => a + it.vol, 0) / soup.vols[id]) : 0), 0) / RECIPE.length;
  const g = V ? good / V : 0, b = V ? bite / V : 0;
  const vegPts = 500 * complete * (0.7 * g + 0.3 * b);
  const se = seasonScore();
  // cups: warm enough, a bit of everything, equal portions
  const T = CUPS.temp, warm = Math.max(0, Math.min(1, (T - 40) / 15));
  const filled = cups.filter(c => c.ladles >= 2);
  const variety = cups.reduce((s, c) => s + Math.min(1, new Set(soup.items.filter(it => it.cup === c.i).map(it => it.veg.id)).size / 3), 0) / cups.length;
  const vols = cups.map(c => soup.items.filter(it => it.cup === c.i).reduce((a, it) => a + it.vol, 0)), mean = vols.reduce((a, v) => a + v, 0) / cups.length;
  const spread = mean ? Math.sqrt(vols.reduce((a, v) => a + (v - mean) ** 2, 0) / cups.length) / mean : 1;
  const fill = cups.reduce((s, c) => s + c.ladles, 0) / (cups.length * 2);
  const cupPts = 80 * warm * fill + 60 * variety + 60 * fill * Math.max(0, 1 - spread);
  const burnt = Math.min(150, Math.round(soup.burn * 6));
  const score = Math.max(0, Math.round(vegPts + se.pts + cupPts) - burnt);
  soup.last = { vegPts, g, b, complete, se: se.pts, cupPts, warm, fill, variety, spread, burnt };
  const stars = score >= 800 ? 3 : score >= 600 ? 2 : score >= 380 ? 1 : 0;
  // what went best, and one thing to try next time
  const rawV = inCups.filter(it => it.st === 0).reduce((x, it) => x + it.vol, 0), overV = inCups.filter(it => it.st === 2).reduce((x, it) => x + it.vol, 0);
  const wins = [[g, 'A zöldségek puhaságát jól eltaláltad.'], [se.pts / 200, 'Az ízesítés jól sikerült.'], [b * 0.9, 'Szépen, egyformán vágtál.'], [warm * fill * 0.95, 'Mindenki meleg, teli csészét kapott.']].sort((x, y) => y[0] - x[0]);
  const tips = [];
  if (complete < 0.99) tips.push('tegyél bele minden zöldséget.');
  if (V && g < 0.7) tips.push(overV > rawV ? 'tálalj hamarabb, amikor a Tálalás gomb zölden lüktet.' : 'hagyd tovább főni, vagy vágd kisebbre a darabokat.');
  if (burnt) tips.push('kavard meg, amikor a leülepedés csíkja megtelik.');
  if (T < 55) tips.push('melegítsd elő a csészéket legalább 55 fokra.');
  if (season.salt < 2 || season.salt > 4) tips.push('két-három csipet só kell bele.');
  if (V && b < 0.6) tips.push('vágj nagyjából egyforma, kanálnyi darabokat.');
  if (fill < 0.9) tips.push('mindegyik csészébe merj kétszer.');
  const prev = best.leves ? best.leves.score : -1;
  const text = (prev >= 0 && score > prev ? 'Új legjobb eredmény! ' : '') + (wins[0][0] >= 0.5 ? wins[0][1] + ' ' : '') + (tips.length ? `Legközelebb: ${tips[0]}` : 'Mind a négy vendég elégedetten kanalazott.');
  finish(stars, score, `Rangod: ${RANKS[stars]}`, text);
  // the four guests: each tastes their own cup
  const rows = cups.map((c, i) => guestSays(c, i, se, T, burnt));
  $('resRows').innerHTML = rows.map((r, i) => `<li class="guest"><b>${GUESTS[i]}<i aria-label="${r[0]} csillag az ötből">${'★'.repeat(r[0])}${'☆'.repeat(5 - r[0])}</i></b><span>„${r[1]}”</span></li>`).join('');
  $('soupTools').hidden = true; $('shelf').hidden = true; $('app').classList.add('served');
  soupHud(true);
}
$('btnPot').onclick = toPot;
$('btnServe').onclick = serve;
$('btnMore').onclick = () => $('moreMenu').classList.toggle('open');
$('moreMenu').addEventListener('click', () => $('moreMenu').classList.remove('open'));
$('btnSoup').onclick = () => { ac(); startSoup('quick'); };
$('btnSlow').onclick = () => { ac(); startSoup('slow'); };

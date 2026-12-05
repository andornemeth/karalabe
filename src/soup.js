// ---- soup: the pot, cooking, stirring and serving ----
const POT = { x: 1.3, z: -4.9, r: 1.95, h: 1.7, y0: -0.06, liq: 1.14 };
const SOUP = { id: 'leves', name: 'Zöldségleves', type: 'soup', maxCuts: Infinity };
const RECIPE = ['carrot', 'parsley', 'potato', 'kohlrabi'];
const RAW = 0.8, OVER = 1.6;           // a piece is tender while RAW <= cooked <= OVER
const soup = { active: false, t: 0, sed: 0, burn: 0, state: {}, vols: {}, cur: null, items: [], spin: 0, spinV: 0, stir: null, nextAt: 0, hudAt: 0, speed: 1 };
const lvl = () => (soup.active ? SOUP : LEVELS[game.li]);
const LIQ_Y = POT.y0 + POT.liq;

const potGroup = new THREE.Group(); potGroup.position.set(POT.x, 0, POT.z); potGroup.visible = false; scene.add(potGroup);
const brothMat = new THREE.MeshStandardMaterial({ color: 0xe0a02c, transparent: true, opacity: 0.74, roughness: 0.05, envMapIntensity: 1.3, depthWrite: false });
const eyeMat = new THREE.MeshBasicMaterial({ color: 0xffe28a, transparent: true, opacity: 0.45, depthWrite: false });
function fatEyes(radius, n, seed) { // the little golden discs that float on a clear soup
  const g = new THREE.Group(), r = rnd(seed);
  for (let i = 0; i < n; i++) {
    const m = new THREE.Mesh(new THREE.CircleGeometry(0.03 + r() * 0.07, 12), eyeMat);
    const a = r() * 6.283, d = Math.sqrt(r()) * radius;
    m.rotation.x = -Math.PI / 2; m.position.set(Math.cos(a) * d, 0, Math.sin(a) * d); g.add(m);
  }
  return g;
}
let potMesh, liquid, eyes;
{
  const R = POT.r, H = POT.h, steel = new THREE.MeshStandardMaterial({ color: 0xbdb9b2, metalness: 0.95, roughness: 0.3, envMapIntensity: 1.4, side: THREE.DoubleSide });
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
  eyes = fatEyes(R - 0.3, 34, 41); eyes.position.y = LIQ_Y + 0.004; eyes.children.forEach(m => { m.renderOrder = 3; }); potGroup.add(eyes);
  // induction hob under the pot
  const hob = new THREE.Mesh(new THREE.BoxGeometry(4.9, 0.2, 4.9), new THREE.MeshStandardMaterial({ color: 0x121416, roughness: 0.12, envMapIntensity: 1.2 }));
  hob.position.y = POT.y0 - 0.1; hob.receiveShadow = true; hob.castShadow = true; potGroup.add(hob);
  const glow = new THREE.Mesh(new THREE.RingGeometry(R + 0.08, R + 0.17, 64), new THREE.MeshBasicMaterial({ color: 0xff5a1f }));
  glow.rotation.x = -Math.PI / 2; glow.position.y = POT.y0 + 0.004; potGroup.add(glow);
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
const steam = [];
for (let i = 0; i < 12; i++) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: steamTex, transparent: true, opacity: 0, depthWrite: false }));
  s.userData = { t: i / 12, x: 0, z: 0 }; s.renderOrder = 5; potGroup.add(s); steam.push(s);
}
// wooden spoon, shown while stirring
const spoon = new THREE.Group();
{
  const wood = new THREE.MeshStandardMaterial({ color: 0xb98a55, roughness: 0.7 });
  const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.06, 2.9, 10), wood); handle.position.y = 1.45; handle.castShadow = true;
  const bowl = new THREE.Mesh(new THREE.SphereGeometry(0.26, 14, 10), wood); bowl.scale.set(0.8, 0.3, 1.1); bowl.position.y = -0.05;
  spoon.add(handle, bowl); spoon.rotation.set(0.3, 0, -0.42); spoon.visible = false; potGroup.add(spoon);
}
// deep plate for serving
const plate = new THREE.Group(); plate.position.set(0, 0, 0.3); plate.visible = false; scene.add(plate);
const PLATE_LIQ = 0.3;
{
  const prof = [[0, 0.03], [0.95, 0.03], [1.55, 0.3], [2.0, 0.37], [2.0, 0.42], [1.5, 0.37], [0.95, 0.1], [0, 0.1]].map(p => new THREE.Vector2(p[0], p[1]));
  const dish = new THREE.Mesh(new THREE.LatheGeometry(prof, 72), new THREE.MeshStandardMaterial({ color: 0xf4f1ea, roughness: 0.16, envMapIntensity: 0.9, side: THREE.DoubleSide }));
  dish.castShadow = dish.receiveShadow = true; plate.add(dish);
  const broth = new THREE.Mesh(new THREE.CircleGeometry(1.42, 64), brothMat); broth.rotation.x = -Math.PI / 2; broth.position.y = PLATE_LIQ; broth.renderOrder = 2; plate.add(broth);
  const pe = fatEyes(1.25, 22, 43); pe.position.y = PLATE_LIQ + 0.004; pe.children.forEach(m => { m.renderOrder = 3; }); plate.add(pe);
  const green = new THREE.MeshStandardMaterial({ color: 0x4f8a2c, roughness: 0.7, side: THREE.DoubleSide }), r = rnd(47);
  for (let i = 0; i < 46; i++) { // chopped parsley
    const m = new THREE.Mesh(new THREE.PlaneGeometry(0.05 + r() * 0.05, 0.04 + r() * 0.04), green);
    const a = r() * 6.283, d = Math.sqrt(r()) * 1.3;
    m.rotation.set(-Math.PI / 2 + (r() - 0.5) * 0.5, 0, r() * 3); m.position.set(Math.cos(a) * d, PLATE_LIQ + 0.012, Math.sin(a) * d); m.renderOrder = 4; plate.add(m);
  }
}

// ---------- flow ----------
function soupHint(t) { $('lvlHint').textContent = t; }
function soupReset() {
  for (const it of soup.items) { scene.remove(it.mesh); it.mesh.geometry.dispose(); }
  soup.items.length = 0; soup.active = false; soup.stir = null; soup.nextAt = 0; soup.cur = null;
  potGroup.visible = false; plate.visible = false; spoon.visible = false;
  $('app').classList.remove('soup', 'served'); $('recipe').hidden = true; $('soupTools').hidden = true; $('sedBox').hidden = true;
}
function startSoup() {
  soupReset(); clearPieces();
  Object.assign(soup, { active: true, t: 0, sed: 0, burn: 0, spin: 0, spinV: 0, state: {}, vols: {} });
  RECIPE.forEach(id => { soup.state[id] = 'todo'; });
  game.state = 'play'; game.cuts = 0; game.evalAt = 0; game.labelsUntil = 0; game.timeLeft = 0;
  potGroup.visible = true;
  $('result').hidden = true; $('menu').hidden = true; $('app').classList.remove('menu'); $('app').classList.add('soup');
  $('recipe').hidden = false; $('soupTools').hidden = false; $('sedBox').hidden = false;
  $('lvlName').textContent = SOUP.name;
  $('lvlTask').textContent = 'Vágd fel a zöldségeket, tedd a fazékba, kavard meg, és tálald, amikor minden megpuhult.';
  soupHint('A nagy darab lassabban puhul, az apró hamar szétfő. A répa fő a legtovább, a karalábé a legrövidebb ideig.');
  $('recipe').innerHTML = RECIPE.map(id => `<li><button class="rec" id="rec-${id}" data-id="${id}"><b>${VEGS[id].name}</b><span></span></button></li>`).join('');
  $('recipe').querySelectorAll('button').forEach(b => { b.onclick = () => pickVeg(b.dataset.id); });
  setView(1, true);
  loadVeg(RECIPE[0]);
  soupHud(true);
}
function loadVeg(id) {
  const veg = VEGS[id], Q = new Q4(), P = new V3(0, 0, 0.3);
  const p = makePiece(id === 'kohlrabi' ? startFaces('trimmed') : veg.faces(), P, Q, veg);
  if (id !== 'kohlrabi') settle(p, P, Q);
  const c = p.com.clone().applyQuaternion(Q); P.x = -c.x; P.z = 0.3 - c.z; P.y = -minY(p, Q);
  p.mesh.quaternion.copy(Q); p.mesh.position.copy(P); p.mesh.position.y += 2.2;
  goTo(p, P, Q, 0.4);
  totalVol = p.vol; soup.vols[id] = p.vol; soup.cur = id; soup.state[id] = 'board'; game.cuts = 0;
  hud(); soupHud(true);
}
function pickVeg(id) {
  if (!soup.active || game.state !== 'play' || soup.state[id] !== 'todo') return;
  if (soup.cur && pieces.length > 1) return soupHint('Előbb tedd a fazékba, ami a deszkán van.');
  if (soup.cur) { soup.state[soup.cur] = 'todo'; clearPieces(); }
  soup.nextAt = 0; loadVeg(id);
}
function toPot() {
  if (!soup.active || game.state !== 'play' || !pieces.length || performance.now() < game.busyUntil) return;
  const veg = VEGS[soup.cur], ideal = soup.vols[veg.id] / veg.n;
  pieces.forEach((p, i) => {
    p.label.remove(); p.anim = null;
    const a = Math.random() * 6.283, b = Math.random() * 6.283;
    soup.items.push({
      mesh: p.mesh, veg, vol: p.vol, ideal, com: p.com.clone(), c: 0, st: 0, plated: false,
      T: veg.cook * Math.max(0.4, Math.min(3, Math.pow(p.vol / ideal, 2 / 3))),   // thicker pieces take longer
      r: Math.sqrt(Math.random()) * (POT.r - 0.6), th: Math.random() * 6.283, depth: 0.02 + Math.random() * 0.3, ph: Math.random() * 6,
      q0: p.mesh.quaternion.clone(), q1: new Q4().setFromEuler(new THREE.Euler(Math.sin(a) * 0.6, b, Math.cos(a) * 0.6)),
      p0: p.com.clone().applyQuaternion(p.mesh.quaternion).add(p.mesh.position), fly: -i * 0.06,
    });
  });
  pieces.length = 0;
  soup.state[veg.id] = 'pot'; soup.cur = null; soup.nextAt = performance.now() + 900;
  hud(); soupHud(true);
}
function stirBy(d) { soup.spinV += d * 2.2; soup.sed = Math.max(0, soup.sed - Math.abs(d) / (Math.PI * 5)); }

// ---------- stirring input ----------
const _sp = new V3(), _sq = new Q4(), _sy = new V3(0, 1, 0);
function potScreen() { const r = canvas.getBoundingClientRect(); _sp.set(POT.x, LIQ_Y, POT.z).project(camera); return [r.left + (_sp.x + 1) / 2 * r.width, r.top + (1 - _sp.y) / 2 * r.height]; }
function spoonTo(x, y) {
  const d = rayAt(x, y), o = ray.ray.origin, t = (LIQ_Y - o.y) / d.y;
  let lx = o.x + d.x * t - POT.x, lz = o.z + d.z * t - POT.z; const l = Math.hypot(lx, lz), m = POT.r - 0.4;
  if (l > m) { lx *= m / l; lz *= m / l; }
  spoon.position.set(lx, LIQ_Y - 0.25, lz);
}
function stirStart(e) {
  if (!soup.active || game.state !== 'play') return false;
  rayAt(e.clientX, e.clientY);
  const hits = ray.intersectObjects([potMesh, liquid, ...pieces.map(p => p.mesh)], false);
  if (!hits.length || (hits[0].object !== potMesh && hits[0].object !== liquid)) return false;
  const c = potScreen();
  soup.stir = { x: e.clientX, y: e.clientY, a: Math.atan2(e.clientY - c[1], e.clientX - c[0]), moved: 0, t: performance.now() };
  return true;
}
function stirMove(e) {
  const s = soup.stir, c = potScreen(), a = Math.atan2(e.clientY - c[1], e.clientX - c[0]);
  let d = a - s.a; if (d > Math.PI) d -= 2 * Math.PI; if (d < -Math.PI) d += 2 * Math.PI;
  s.moved += Math.hypot(e.clientX - s.x, e.clientY - s.y); s.x = e.clientX; s.y = e.clientY; s.a = a;
  if (s.moved > 10) { stirBy(d); spoon.visible = true; spoonTo(e.clientX, e.clientY); }
}
function stirEnd(e) {
  const s = soup.stir; soup.stir = null; spoon.visible = false;
  if (e.type !== 'pointercancel' && s.moved < 10 && performance.now() - s.t < 400) toPot();   // a tap on the pot
}
function stirCancel() { soup.stir = null; spoon.visible = false; }

// ---------- per-frame ----------
function placeItem(it, cx, cy, cz, q, s) {
  it.mesh.quaternion.copy(q); it.mesh.scale.setScalar(s);
  _sp.copy(it.com).applyQuaternion(q).multiplyScalar(s);
  it.mesh.position.set(cx - _sp.x, cy - _sp.y, cz - _sp.z);
}
function soupCounts(id) { const n = [0, 0, 0]; for (const it of soup.items) if (it.veg.id === id) n[it.st]++; return n; }
function soupHud(force) {
  const now = performance.now(); if (!force && now < soup.hudAt) return; soup.hudAt = now + 250;
  $('time').textContent = Math.floor(soup.t);
  $('sedBar').style.width = `${Math.round(soup.sed * 100)}%`; $('sedBox').classList.toggle('hot', soup.sed >= 1);
  for (const id of RECIPE) {
    const b = $('rec-' + id); if (!b) continue;
    const st = soup.state[id], n = soupCounts(id);
    b.className = 'rec ' + st;
    b.lastChild.textContent = st === 'todo' ? VEGS[id].task : st === 'board' ? `${VEGS[id].task} · a deszkán` : `${n[0]} nyers · ${n[1]} jó · ${n[2]} szétfőtt`;
  }
}
function soupUpdate(dt, now) {
  if (!soup.active) return;
  const playing = game.state === 'play', cdt = playing ? dt * soup.speed : 0;
  if (soup.nextAt && now >= soup.nextAt) { soup.nextAt = 0; const nx = RECIPE.find(id => soup.state[id] === 'todo'); if (nx && playing && !soup.cur) loadVeg(nx); }
  soup.spin += soup.spinV * dt; soup.spinV *= Math.exp(-1.6 * dt);
  eyes.rotation.y = -soup.spin * 0.8;
  let landed = 0;
  for (const it of soup.items) {
    if (it.plated) continue;
    const ang = it.th + soup.spin * (0.6 + 0.4 * it.r / POT.r);
    const tx = POT.x + Math.cos(ang) * it.r, tz = POT.z + Math.sin(ang) * it.r;
    const ty = LIQ_Y - it.depth + 0.03 * Math.sin(now * 0.0017 + it.ph);
    if (it.fly < 1) {
      it.fly += dt / 0.62; const t = Math.max(0, Math.min(1, it.fly));
      if (it.fly >= 1) { it.fly = 1; spray(_sp.set(tx, LIQ_Y, tz).clone(), 3, _sy); sTone([340, 230], 'sine', 0.07, 0.05); }
      _sq.slerpQuaternions(it.q0, it.q1, t);
      placeItem(it, it.p0.x + (tx - it.p0.x) * t, it.p0.y + (ty - it.p0.y) * t + Math.sin(Math.PI * t) * 2.6, it.p0.z + (tz - it.p0.z) * t, _sq, 1 - 0.28 * t);
      if (it.fly < 1) continue;
    }
    landed++;
    _sq.setFromAxisAngle(_sy, -soup.spin * 0.5).multiply(it.q1);
    placeItem(it, tx, ty, tz, _sq, 0.72);
    it.c += cdt / it.T;
    const st = it.c < RAW ? 0 : it.c <= OVER ? 1 : 2;
    if (st !== it.st) { it.st = st; it.mesh.material = [MATS[it.veg.id].skin[st], MATS[it.veg.id].flesh[st]]; }
  }
  if (landed && playing) {
    soup.t += cdt; soup.sed = Math.min(1, soup.sed + cdt / 30);
    if (soup.sed >= 1) soup.burn += cdt;
  }
  // bubbles and steam
  const act = landed ? 1 : 0.35;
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
  if (playing) soupHud(false);
}

// ---------- serving ----------
function serve() {
  if (!soup.active || game.state !== 'play') return;
  const items = soup.items;
  if (!items.length) return soupHint('Még üres a fazék. Vágj fel valamit, és tedd bele.');
  let V = 0, good = 0, bite = 0;
  for (const it of items) { V += it.vol; if (it.st === 1) good += it.vol; const k = it.vol / it.ideal; if (k >= 0.45 && k <= 1.8) bite += it.vol; }
  const complete = RECIPE.reduce((s, id) => s + (soup.vols[id] ? Math.min(1, items.filter(it => it.veg.id === id).reduce((a, it) => a + it.vol, 0) / soup.vols[id]) : 0), 0) / RECIPE.length;
  const g = good / V, b = bite / V, burnt = Math.min(300, Math.round(soup.burn * 12));
  const score = Math.max(0, Math.round(1000 * complete * (0.7 * g + 0.3 * b)) - burnt);
  const stars = score >= 820 ? 3 : score >= 620 ? 2 : score >= 380 ? 1 : 0;
  let text = `A zöldségek ${pct(g)}-a lett jó puha, ${pct(b)}-a kanálba illő falat.`;
  if (complete < 0.99) text += ' Nem minden hozzávaló került bele.';
  if (burnt) text += ` Leülepedett, mert nem kavartad: −${burnt} pont.`;
  // plate up a ladleful
  clearPieces(); soup.cur = null; soup.nextAt = 0; stirCancel();
  const pick = items.slice().sort(() => Math.random() - 0.5).slice(0, 14);
  pick.forEach((it, i) => {
    it.plated = true;
    const a = i * 2.4, d = 0.25 + 0.95 * Math.sqrt((i + 0.5) / pick.length);
    placeItem(it, plate.position.x + Math.cos(a) * d, PLATE_LIQ + 0.02, plate.position.z + Math.sin(a) * d, it.q1, Math.min(0.5, 0.3 / Math.cbrt(it.vol)));
  });
  plate.visible = true; $('soupTools').hidden = true; $('app').classList.add('served');
  cam.tTarget.set(0, 0.3, camera.aspect < 1 ? 2.6 : 0.3); cam.tEl = 0.98; cam.tK = camera.aspect < 1 ? 0.7 : 0.78; cam.zoom = 1;
  finish(stars, score, ['Ez most nem sikerült', 'Ehető', 'Finom leves', 'Mesterleves'][stars], text);
  $('resRows').innerHTML = RECIPE.map(id => {
    const n = soupCounts(id), tot = n[0] + n[1] + n[2];
    const d = !tot ? 'kimaradt' : `${tot} darab: ${n[1]} jó` + (n[0] ? `, ${n[0]} nyers` : '') + (n[2] ? `, ${n[2]} szétfőtt` : '');
    return `<li><b>${VEGS[id].name}</b><span>${d}</span></li>`;
  }).join('');
  soupHud(true);
}
$('btnPot').onclick = toPot;
$('btnServe').onclick = serve;
$('btnSoup').onclick = () => { ac(); startSoup(); };

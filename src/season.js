// ---- season: salt, pepper, lovage, soup noodles, parsley, tasting ----
const season = { salt: 0, pepper: 0, lovageAt: -1, noodle: null, noodleC: 0, noodleSt: 0, parsley: null };
const NOODLE = { metelt: { name: 'cérnametélt', T: 12 }, csipetke: { name: 'csipetke', T: 20 } };
const noodleMat = new THREE.MeshStandardMaterial({ color: 0xf3e2a0, roughness: 0.6 });
const NOODLE_COL = [0xf3e2a0, 0xf6cf5e, 0xfff3d2];
const lovageMat = new THREE.MeshStandardMaterial({ color: 0x3f7a22, roughness: 0.7, side: THREE.DoubleSide });
const dullMat = new THREE.MeshStandardMaterial({ color: 0x76804a, roughness: 0.8, side: THREE.DoubleSide });   // parsley that was boiled
function noodleBits(type, n, radius, seed) {
  const geo = type === 'metelt' ? new THREE.TorusGeometry(0.11, 0.011, 5, 12, Math.PI * 1.2) : new THREE.IcosahedronGeometry(0.085, 1);
  const m = new THREE.InstancedMesh(geo, noodleMat, n), r = rnd(seed), o = new THREE.Object3D(), base = [];
  for (let i = 0; i < n; i++) {
    const a = r() * 6.283, d = Math.sqrt(r()) * radius;
    o.position.set(Math.cos(a) * d, type === 'metelt' ? -r() * 0.03 : 0.015 + r() * 0.02, Math.sin(a) * d);
    if (type === 'metelt') { o.rotation.set(-Math.PI / 2 + (r() - 0.5) * 0.4, 0, r() * 6.283); o.scale.set(0.7 + r() * 0.8, 0.7 + r() * 0.8, 1); }
    else { o.rotation.set(r() * 3, r() * 3, r() * 3); o.scale.set(0.75 + r() * 0.7, 0.45 + r() * 0.3, 0.6 + r() * 0.5); }
    o.updateMatrix(); m.setMatrixAt(i, o.matrix); base.push(o.matrix.clone());
  }
  m.userData.base = base; m.renderOrder = 3; return m;
}
const potExtras = new THREE.Group(); potExtras.position.y = LIQ_Y; potGroup.add(potExtras);
let potNoodles = null, potLovage = null, potParsley = null;
const potPepper = new THREE.Group(); potExtras.add(potPepper);

// ---- things that visibly fall in: every seasoning drops from above and splashes ----
const saltGeo = new THREE.BoxGeometry(0.04, 0.04, 0.04), saltMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.35, emissive: 0x555555 });
const pepGeo = new THREE.IcosahedronGeometry(0.026, 0), pepMat = new THREE.MeshStandardMaterial({ color: 0x2a1c14, roughness: 0.8 });
const falls = [], showers = [], _fw = new V3(), _fm = new THREE.Matrix4();
let plopAt = 0;
// o must already sit at its resting pose; it is lifted to height h and falls back onto it
function dropIn(o, o2) {
  const f = Object.assign({ o, keep: true, delay: 0, h: 3.4, g: 9, term: 99, wob: 0, spin: 0, quiet: false, big: 1 }, o2);
  f.rx = o.position.x; f.ry = o.position.y; f.rz = o.position.z; f.e = o.rotation.clone();
  f.y = f.h; f.vy = -0.5; f.ph = Math.random() * 6.283; f.sx = (Math.random() - 0.5) * f.spin; f.sz = (Math.random() - 0.5) * f.spin;
  o.visible = false; falls.push(f);
}
function fallPose(f) {
  const k = Math.min(1, f.y), t = performance.now() * 0.004;
  f.o.position.set(f.rx + Math.sin(f.ph + t) * f.wob * k, f.ry + f.y, f.rz + Math.cos(f.ph * 1.7 + t) * f.wob * k);
  f.o.scale.setScalar(1 + (f.big - 1) * Math.min(1, f.y * 2.5));
  f.o.rotation.set(f.e.x + f.sx * f.y, f.e.y + f.sx * f.y * 0.6, f.e.z + f.sz * f.y);
}
function plop(o) {
  o.getWorldPosition(_fw); spray(_fw, 1, _sy);
  const now = performance.now(); if (now > plopAt) { plopAt = now + 90; sTone([520 + Math.random() * 260], 'sine', 0.018); }
}
function fallsUpdate(dt) {
  for (let i = falls.length - 1; i >= 0; i--) {
    const f = falls[i];
    if (f.delay > 0) { f.delay -= dt; continue; }
    f.o.visible = true;
    f.vy = Math.max(-f.term, f.vy - f.g * dt); f.y += f.vy * dt;
    if (f.y > 0) { fallPose(f); continue; }
    f.y = 0; fallPose(f); if (!f.quiet) plop(f.o);
    if (!f.keep) f.o.parent.remove(f.o);
    falls.splice(i, 1);
  }
  for (let i = showers.length - 1; i >= 0; i--) {   // instanced noodles: one mesh, every instance falls on its own delay
    const s = showers[i], m = s.m, base = m.userData.base; s.t += dt; let busy = false;
    for (let k = 0; k < base.length; k++) {
      const u = s.t - s.d[k], y = u < 0 ? 60 : Math.max(0, s.h - 0.5 - 0.5 * 9 * u * u - 0.5 * u);
      if (s.done[k]) continue; busy = true;
      _fm.copy(base[k]); _fm.elements[13] += y; m.setMatrixAt(k, _fm);
      if (y === 0) { s.done[k] = 1; if (k % 5 === 0) { _fw.set(base[k].elements[12], 0, base[k].elements[14]); m.localToWorld(_fw); spray(_fw, 1, _sy); sTone([300 + Math.random() * 120], 'sine', 0.02); } }
    }
    m.instanceMatrix.needsUpdate = true;
    if (!busy) showers.splice(i, 1);
  }
}
function fallsReset() {
  for (const f of falls) { f.y = 0; f.o.visible = true; fallPose(f); if (!f.keep) f.o.parent.remove(f.o); }
  falls.length = 0; showers.length = 0; potPepper.clear();
}
function shower(m, h, span) {
  const n = m.userData.base.length, d = []; for (let k = 0; k < n; k++) { d.push(Math.random() * span); _fm.copy(m.userData.base[k]); _fm.elements[13] += 60; m.setMatrixAt(k, _fm); }
  m.instanceMatrix.needsUpdate = true; m.frustumCulled = false; showers.push({ m, h, d, t: 0, done: new Uint8Array(n) });
}
function sprinkle(geo, mat, n, spread, keep, o2) {   // a pinch of loose grains aimed at one spot of the pot
  const a = Math.random() * 6.283, d = Math.random() * (POT.r - 0.9), cx = Math.cos(a) * d, cz = Math.sin(a) * d;
  for (let i = 0; i < n; i++) {
    const b = Math.random() * 6.283, e = Math.sqrt(Math.random()) * spread, m = new THREE.Mesh(geo, mat);
    m.position.set(cx + Math.cos(b) * e, 0.008, cz + Math.sin(b) * e); m.rotation.set(Math.random() * 3, Math.random() * 3, Math.random() * 3); m.renderOrder = 4;
    const stay = keep && potPepper.children.length < 80;
    (stay ? potPepper : potExtras).add(m);
    dropIn(m, Object.assign({ keep: stay, delay: Math.random() * 0.4, h: 3.2 + Math.random() * 0.5, spin: 4 }, o2));
  }
}
function sprinkleCup(ci) {   // a tap on a filled cup: fresh parsley on that one cup only
  const c = CUPS.list[ci];
  if (soup.phase !== 'ladle' || c.herbOn) return;
  if (!c.shown) return soupHint('Ez a csésze még üres. Előbb merj bele levest.');
  c.herbOn = c.herb.visible = true; sTone([520], 'sine', 0.04); soupHud(true);
  flutter(c.herb, 2.6, { wob: 0.05, term: 1.7, big: 3 });
}
function flutter(group, h, o2) { for (const c of group.children) dropIn(c, Object.assign({ delay: Math.random() * 0.5, h: h + Math.random() * 0.6, g: 6, term: 2.6, wob: 0.22, spin: 5 }, o2)); }
// props on the table next to the hob
{
  const g = new THREE.Group(); g.position.set(3.4, POT.y0 - 0.2, 0.2); potGroup.add(g);
  const white = new THREE.MeshStandardMaterial({ color: 0xf1eee8, roughness: 0.25 }), wood = new THREE.MeshStandardMaterial({ color: 0x4a2d1c, roughness: 0.5 });
  const salt = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 0.55, 16), white); salt.position.set(0, 0.275, 0.6);
  const cap = new THREE.Mesh(new THREE.SphereGeometry(0.16, 16, 8, 0, 6.283, 0, Math.PI / 2), steel); cap.position.set(0, 0.55, 0.6);
  const mill = new THREE.Mesh(new THREE.LatheGeometry([[0, 0], [0.2, 0], [0.13, 0.4], [0.19, 0.7], [0.1, 0.95], [0.14, 1.05], [0, 1.1]].map(p => new THREE.Vector2(p[0], p[1])), 20), wood); mill.position.set(0.55, 0, 0.1);
  const bowl = new THREE.Mesh(new THREE.SphereGeometry(0.5, 24, 10, 0, 6.283, Math.PI / 2, Math.PI / 2), white); bowl.position.set(0.2, 0.5, -0.9); bowl.material.side = THREE.DoubleSide;
  const inBowl = noodleBits('csipetke', 26, 0.36, 81); inBowl.position.set(0.2, 0.3, -0.9);
  const bunch = flecks(0.25, 22, 83, 3.2, lovageMat); bunch.position.set(-0.1, 0.02, 1.5);
  for (const m of [salt, cap, mill, bowl]) { m.castShadow = true; g.add(m); }
  g.add(inBowl, bunch);
}
function seasonReset() {
  Object.assign(season, { salt: 0, pepper: 0, lovageAt: -1, noodle: null, noodleC: 0, noodleSt: 0, parsley: null });
  fallsReset();
  for (const m of [potNoodles, potLovage, potParsley]) if (m) potExtras.remove(m);
  potNoodles = potLovage = potParsley = null; noodleMat.color.setHex(NOODLE_COL[0]);
  shelfHud();
}
function shelfHud() {
  $('sSalt').textContent = season.salt ? `Só ×${season.salt}` : 'Só';
  $('sPepper').textContent = season.pepper ? `Bors ×${season.pepper}` : 'Bors';
  $('sLovage').classList.toggle('used', season.lovageAt >= 0);
  $('sMetelt').classList.toggle('used', season.noodle === 'metelt'); $('sCsipetke').classList.toggle('used', season.noodle === 'csipetke');
  $('sLovage').disabled = season.lovageAt >= 0;
  $('sParsley').classList.toggle('used', !!season.parsley);
}
function seasonUpdate(cdt, after) {
  potExtras.rotation.y = -soup.spin * 0.7;
  if (!season.noodle) return;
  season.noodleC += cdt / NOODLE[season.noodle].T + after;
  const st = doneState(season.noodleC);
  if (st !== season.noodleSt) { season.noodleSt = st; noodleMat.color.setHex(NOODLE_COL[st]); }
}
function addSeason(kind) {
  if (!soup.active || game.state !== 'play') return;
  if (kind === 'parsley') {
    if (soup.phase === 'cook') {
      season.parsley = 'pot';
      if (!potParsley) { potParsley = flecks(POT.r - 0.35, 40, 85, 1.5, dullMat); potExtras.add(potParsley); flutter(potParsley, 3, { wob: 0.15, big: 2, term: 2.2 }); }
      soupHint('A petrezselyemzöld a forró lében megfakul. Frissen a csészékre szórva a legszebb.');
    } else return soupHint('Koppints arra a megtöltött csészére, amelyikre petrezselymet szórnál.');
    sTone([520], 'sine', 0.04); return shelfHud();
  }
  if (soup.phase !== 'cook') return soupHint('Már levetted a tűzről, ezt főzés közben kellett volna.');
  if (kind === 'salt') { season.salt++; if (season.salt === 3) cheer('Így pont jó sós.'); sprinkle(saltGeo, saltMat, 24, 0.3, false); }
  else if (kind === 'pepper') { season.pepper++; sprinkle(pepGeo, pepMat, 14, 0.75, true); sCrunch(0.25); }
  else if (kind === 'lovage') { if (season.lovageAt >= 0) return; season.lovageAt = soup.t; if (soup.t < 25) cheer('Jókor ment bele a lestyán.'); potLovage = flecks(POT.r - 0.5, 7, 87, 3.4, lovageMat); potExtras.add(potLovage); flutter(potLovage, 3, { wob: 0.3, term: 2.2 }); }
  else { if (season.noodle) return soupHint(season.noodle === kind ? `A ${NOODLE[kind].name} már benne van.` : `Már van benne ${NOODLE[season.noodle].name}. Egyféle tészta elég egy levesbe.`); season.noodle = kind; soupHint(`Benne a ${NOODLE[kind].name}. Kb. ${Math.round(NOODLE[kind].T * RAW / soup.speed)} mp alatt fő meg.`); season.noodleC = 0; season.noodleSt = 0; potNoodles = noodleBits(kind, kind === 'metelt' ? 80 : 60, POT.r - 0.3, 89); potExtras.add(potNoodles); shower(potNoodles, 3.6, 0.9); }
  sTone([460], 'sine', 0.04); shelfHud();
}
const saltWord = () => (season.salt < 2 ? 'sótlan' : season.salt <= 4 ? 'jól sózott' : 'sós');
function lovageAge() { return season.lovageAt < 0 ? -1 : soup.t - season.lovageAt; }
function taste() {
  if (!soup.active || game.state !== 'play') return;
  const inPot = soup.items.filter(it => it.cup < 0 && it.fly >= 1);
  if (!inPot.length) return soupHint('Még nincs mit kóstolni.');
  const say = [season.salt < 2 ? 'Még sótlan.' : season.salt <= 4 ? 'Jól van sózva.' : 'Elsóztad.'];
  if (season.pepper >= 4) say.push('Csíp a bors.');
  const raw = RECIPE.filter(id => inPot.some(it => it.veg.id === id && it.st === 0)), over = RECIPE.filter(id => inPot.some(it => it.veg.id === id && it.st === 2));
  if (raw.length) say.push(`Még roppan: ${raw.map(id => VEGS[id].name.toLowerCase()).join(', ')}.`);
  if (over.length) say.push(`Kezd szétfőni: ${over.map(id => VEGS[id].name.toLowerCase()).join(', ')}.`);
  if (!raw.length && !over.length) say.push('A zöldségek pont jók.');
  const la = lovageAge();
  say.push(la < 0 ? 'Hiányzik belőle a lestyán.' : la < 40 ? 'A lestyán még nem adta ki az ízét.' : 'A lestyán szépen érződik.');
  if (season.noodle) say.push(`A ${NOODLE[season.noodle].name} ${['még kemény', 'jó', 'szétfőtt'][season.noodleSt]}.`);
  soupHint(say.join(' '));
}
function seasonScore() {
  const s = season.salt, p = season.pepper, la = lovageAge();
  let pts = (s >= 2 && s <= 4 ? 80 : s === 1 || s === 5 ? 40 : 0) + (p >= 1 && p <= 2 ? 30 : p === 0 || p === 3 ? 15 : 0);
  pts += la < 0 ? 0 : 60 * Math.min(1, la / 40);
  const filled = CUPS.list.filter(c => c.ladles), herbed = filled.filter(c => c.herbOn).length;
  pts += herbed ? 30 * herbed / filled.length : season.parsley === 'pot' ? 10 : 0;
  pts += !season.noodle ? 0 : season.noodleSt === 1 ? 100 : 30;
  const text = [saltWord(), p >= 4 ? 'túl borsos' : p ? 'borsos' : 'bors nélkül', la < 0 ? 'lestyán nélkül' : la < 40 ? 'kevés lestyáníz' : 'lestyános', herbed ? `friss petrezselyem ${herbed} csészén` : season.parsley === 'pot' ? 'fakó petrezselyem' : ''].filter(Boolean).join(', ');
  return { pts, text, noodle: season.noodle ? `${NOODLE[season.noodle].name}, ${['kemény', 'jó', 'szétfőtt'][season.noodleSt]}` : 'nincs' };
}
$('sSalt').onclick = () => addSeason('salt'); $('sPepper').onclick = () => addSeason('pepper'); $('sLovage').onclick = () => addSeason('lovage');
$('sMetelt').onclick = () => addSeason('metelt'); $('sCsipetke').onclick = () => addSeason('csipetke'); $('sParsley').onclick = () => addSeason('parsley');
$('sTaste').onclick = taste;

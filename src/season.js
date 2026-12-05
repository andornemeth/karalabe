// ---- season: salt, pepper, lovage, soup noodles, parsley, tasting ----
const season = { salt: 0, pepper: 0, lovageAt: -1, noodle: null, noodleC: 0, noodleSt: 0, parsley: null };
const NOODLE = { metelt: { name: 'cérnametélt', T: 12 }, csipetke: { name: 'csipetke', T: 20 } };
const noodleMat = new THREE.MeshStandardMaterial({ color: 0xf3e2a0, roughness: 0.6 });
const NOODLE_COL = [0xf3e2a0, 0xf6cf5e, 0xfff3d2];
const lovageMat = new THREE.MeshStandardMaterial({ color: 0x3f7a22, roughness: 0.7, side: THREE.DoubleSide });
const dullMat = new THREE.MeshStandardMaterial({ color: 0x76804a, roughness: 0.8, side: THREE.DoubleSide });   // parsley that was boiled
function noodleBits(type, n, radius, seed) {
  const geo = type === 'metelt' ? new THREE.TorusGeometry(0.11, 0.011, 5, 12, Math.PI * 1.2) : new THREE.SphereGeometry(0.055, 8, 6);
  const m = new THREE.InstancedMesh(geo, noodleMat, n), r = rnd(seed), o = new THREE.Object3D();
  for (let i = 0; i < n; i++) {
    const a = r() * 6.283, d = Math.sqrt(r()) * radius;
    o.position.set(Math.cos(a) * d, -r() * 0.03, Math.sin(a) * d);
    if (type === 'metelt') { o.rotation.set(-Math.PI / 2 + (r() - 0.5) * 0.4, 0, r() * 6.283); o.scale.set(0.7 + r() * 0.8, 0.7 + r() * 0.8, 1); }
    else { o.rotation.set(r() * 3, r() * 3, r() * 3); o.scale.set(0.7 + r() * 0.7, 0.5 + r() * 0.4, 0.7 + r() * 0.6); }
    o.updateMatrix(); m.setMatrixAt(i, o.matrix);
  }
  m.renderOrder = 3; return m;
}
const potExtras = new THREE.Group(); potExtras.position.y = LIQ_Y; potGroup.add(potExtras);
let potNoodles = null, potLovage = null, potParsley = null;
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
  for (const m of [potNoodles, potLovage, potParsley]) if (m) potExtras.remove(m);
  potNoodles = potLovage = potParsley = null; noodleMat.color.setHex(NOODLE_COL[0]);
  shelfHud();
}
function shelfHud() {
  $('sSalt').textContent = season.salt ? `Só ×${season.salt}` : 'Só';
  $('sPepper').textContent = season.pepper ? `Bors ×${season.pepper}` : 'Bors';
  $('sLovage').classList.toggle('used', season.lovageAt >= 0);
  $('sMetelt').classList.toggle('used', season.noodle === 'metelt'); $('sCsipetke').classList.toggle('used', season.noodle === 'csipetke');
  $('sMetelt').disabled = $('sCsipetke').disabled = !!season.noodle; $('sLovage').disabled = season.lovageAt >= 0;
  $('sParsley').classList.toggle('used', !!season.parsley); $('sParsley').disabled = season.parsley === 'cups';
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
      if (!potParsley) { potParsley = flecks(POT.r - 0.35, 40, 85, 1, dullMat); potExtras.add(potParsley); }
      soupHint('A petrezselyemzöld a forró lében megfakul. Frissen a csészékre szórva a legszebb.');
    } else {
      if (!CUPS.list.some(c => c.shown)) return soupHint('Előbb merj levest a csészékbe.');
      season.parsley = 'cups'; for (const c of CUPS.list) c.herb.visible = c.shown > 0;
    }
    sTone([520], 'sine', 0.04); return shelfHud();
  }
  if (soup.phase !== 'cook') return soupHint('Már levetted a tűzről, ezt főzés közben kellett volna.');
  if (kind === 'salt') { season.salt++; spray(new V3(POT.x, LIQ_Y + 1.2, POT.z), 6, _sy); }
  else if (kind === 'pepper') { season.pepper++; spray(new V3(POT.x, LIQ_Y + 1.2, POT.z), 3, _sy); }
  else if (kind === 'lovage') { if (season.lovageAt >= 0) return; season.lovageAt = soup.t; potLovage = flecks(POT.r - 0.5, 7, 87, 3.4, lovageMat); potExtras.add(potLovage); }
  else { if (season.noodle) return; season.noodle = kind; season.noodleC = 0; season.noodleSt = 0; potNoodles = noodleBits(kind, kind === 'metelt' ? 80 : 46, POT.r - 0.3, 89); potExtras.add(potNoodles); }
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
  pts += season.parsley === 'cups' ? 30 : season.parsley === 'pot' ? 10 : 0;
  pts += !season.noodle ? 0 : season.noodleSt === 1 ? 100 : 30;
  const text = [saltWord(), p >= 4 ? 'túl borsos' : p ? 'borsos' : 'bors nélkül', la < 0 ? 'lestyán nélkül' : la < 40 ? 'kevés lestyáníz' : 'lestyános', season.parsley === 'cups' ? 'friss petrezselyem' : season.parsley === 'pot' ? 'fakó petrezselyem' : ''].filter(Boolean).join(', ');
  return { pts, text, noodle: season.noodle ? `${NOODLE[season.noodle].name}, ${['kemény', 'jó', 'szétfőtt'][season.noodleSt]}` : 'nincs' };
}
$('sSalt').onclick = () => addSeason('salt'); $('sPepper').onclick = () => addSeason('pepper'); $('sLovage').onclick = () => addSeason('lovage');
$('sMetelt').onclick = () => addSeason('metelt'); $('sCsipetke').onclick = () => addSeason('csipetke'); $('sParsley').onclick = () => addSeason('parsley');
$('sTaste').onclick = taste;

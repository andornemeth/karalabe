// ---- cups: the warmer with four cups, their temperature, and ladling into them ----
const CUPS = { x: POT.x, z: -3.2, y0: -0.12, set: 30, temp: 30, list: [] };
const cupGroup = new THREE.Group(); cupGroup.position.set(CUPS.x, 0, CUPS.z); cupGroup.visible = false; scene.add(cupGroup);
let warmStrip, warmKnob;
{
  const slab = new THREE.Mesh(new THREE.BoxGeometry(5.7, 0.14, 1.75), new THREE.MeshStandardMaterial({ color: 0x2b2d31, metalness: 0.7, roughness: 0.35 }));
  slab.position.y = CUPS.y0 - 0.07; slab.castShadow = slab.receiveShadow = true; cupGroup.add(slab);
  warmStrip = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.03, 0.06), new THREE.MeshBasicMaterial({ color: 0x331a10 }));
  warmStrip.position.set(-0.35, CUPS.y0 + 0.012, 0.78); cupGroup.add(warmStrip);
  warmKnob = new THREE.Group(); warmKnob.position.set(2.5, CUPS.y0, 0.55);
  const kb = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, 0.1, 24), new THREE.MeshStandardMaterial({ color: 0xcfcac2, metalness: 0.9, roughness: 0.3 })); kb.position.y = 0.05;
  const mark = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.02, 0.14), new THREE.MeshBasicMaterial({ color: 0xff5a1f })); mark.position.set(0, 0.105, -0.08);
  warmKnob.add(kb, mark); cupGroup.add(warmKnob);
  const prof = [[0, 0], [0.3, 0], [0.34, 0.04], [0.5, 0.6], [0.52, 0.62], [0.46, 0.6], [0.3, 0.06], [0, 0.06]].map(p => new THREE.Vector2(p[0], p[1]));
  const cupGeo = new THREE.LatheGeometry(prof, 40), earGeo = new THREE.TorusGeometry(0.16, 0.035, 8, 16, Math.PI);
  const stripeGeo = new THREE.TorusGeometry(0.493, 0.012, 6, 48), stripeMat = new THREE.MeshStandardMaterial({ color: 0x23507e, roughness: 0.3 });
  [-1.95, -0.75, 0.45, 1.65].forEach((x, i) => {
    const g = new THREE.Group(); g.position.set(x, CUPS.y0, -0.05);
    const mat = new THREE.MeshPhysicalMaterial({ color: 0xf6f1e6, roughness: 0.22, clearcoat: 1, clearcoatRoughness: 0.06, envMapIntensity: 0.9, side: THREE.DoubleSide, emissive: 0x000000 });   // glazed porcelain
    const body = new THREE.Mesh(cupGeo, mat); body.castShadow = body.receiveShadow = true;
    const ear = new THREE.Mesh(earGeo, mat); ear.rotation.z = -Math.PI / 2; ear.position.set(0.43, 0.33, 0); ear.castShadow = true;
    const liq = new THREE.Mesh(new THREE.CircleGeometry(1, 28), brothMat); liq.rotation.x = -Math.PI / 2; liq.renderOrder = 2; liq.visible = false;
    const fat = fatEyes(0.3, 6, 51 + i, 0.5); fat.visible = false;
    const herb = flecks(0.3, 9, 61 + i, 0.75); herb.visible = false;
    const st = steamSprite(); st.userData = { t: i / 4 };
    const stripe = new THREE.Mesh(stripeGeo, stripeMat); stripe.rotation.x = Math.PI / 2; stripe.position.y = 0.56;
    g.add(body, ear, liq, fat, herb, st, stripe); cupGroup.add(g);
    CUPS.list.push({ i, g, mat, body, liq, fat, herb, st, ladles: 0, shown: 0, bits: null, x: CUPS.x + x, z: CUPS.z - 0.05 });
  });
}
const cupLiqY = n => 0.07 + 0.25 * n;
function cupFill(cup) {   // show the broth level for the ladles that have arrived
  cup.shown = Math.min(cup.ladles, cup.shown + 1);
  const y = cupLiqY(cup.shown), r = 0.3 + 0.16 * (y - 0.06) / 0.54;
  cup.liq.visible = cup.fat.visible = true; cup.liq.position.y = y; cup.liq.scale.setScalar(r); cup.fat.position.y = y + 0.004; cup.herb.position.y = y;
  cup.herb.visible = cup.herbOn;
  if (cup.bits) cup.bits.position.y = y - 0.005;
}
function cupsReset() {
  CUPS.set = 30; CUPS.temp = 30; cupGroup.visible = false;
  $('cupSet').value = 30; $('cupSet').disabled = false; $('cupSetLbl').textContent = 30;
  for (const c of CUPS.list) { c.ladles = 0; c.shown = 0; c.herbOn = false; c.liq.visible = c.fat.visible = c.herb.visible = false; if (c.bits) { c.g.remove(c.bits); c.bits = null; } }
}
// above 70 °C a cup adds this much "cooked" to what is ladled into it (0.5 at 90 °C)
function afterCook() { return Math.max(0, (CUPS.temp - 70) / 20) * 0.5; }
function cupsUpdate(dt) {
  CUPS.temp += (CUPS.set - CUPS.temp) * (1 - Math.exp(-dt * soup.speed / 7));
  const h = Math.max(0, Math.min(1, (CUPS.temp - 30) / 60));
  warmStrip.material.color.setRGB(0.04 + 0.96 * h, 0.012 + 0.1 * h, 0.006 + 0.01 * h);
  warmKnob.rotation.y = -(CUPS.set - 30) / 60 * 4.2;
  for (const c of CUPS.list) {
    c.mat.emissive.setRGB(0.22 * h * h, 0.05 * h * h, 0);
    const u = c.st.userData; u.t = (u.t + dt * 0.35) % 1;
    const top = c.shown ? cupLiqY(c.shown) : 0.5;
    c.st.position.set(Math.sin(u.t * 6 + c.i) * 0.06, top + 0.15 + u.t * 1.1, 0);
    c.st.scale.setScalar(0.3 + u.t * 0.7); c.st.material.opacity = Math.sin(Math.PI * u.t) * 0.3 * Math.max(0, (CUPS.temp - 50) / 40) * (c.shown ? 1.3 : 0.8);
  }
}
function ladleTo(x, y) { const p = onPlane(x, y, 1.35); ladle.position.set(p[0], 1.35, p[1]); }
function cupAt(x, y) {
  let best = -1, bd = Math.max(56, canvas.clientHeight * 0.085);
  for (const c of CUPS.list) { const s = toScreen(c.x, CUPS.y0 + 0.45, c.z), d = Math.hypot(s[0] - x, s[1] - y); if (d < bd) { bd = d; best = c.i; } }
  return best;
}
function pour(ci, from) {
  const cup = CUPS.list[ci];
  if (soup.phase !== 'ladle') return;
  if (cup.ladles >= 2) return soupHint('Ez a csésze már tele van.');
  // the ladle takes what floats around the spot where it went in
  const near = soup.items.filter(it => it.cup < 0 && it.fly >= 1).map(it => ({ it, d: Math.hypot(it.wx - from[0], it.wz - from[1]) })).filter(o => o.d < 1.05).sort((a, b) => a.d - b.d).slice(0, 4);
  const had = soup.items.filter(it => it.cup === ci).length;
  near.forEach((o, k) => {
    const it = o.it, n = had + k, a = n * 2.4, d = 0.06 + 0.2 * Math.sqrt((n % 8) / 8);
    it.cup = ci; it.fly2 = -k * 0.08; it.s2 = Math.min(0.3, 0.17 / Math.cbrt(it.vol));
    it.pA = new V3(it.wx, LIQ_Y + 0.2, it.wz);
    it.pB = new V3(cup.x + Math.cos(a) * d, CUPS.y0 + cupLiqY(cup.ladles + 1) - 0.03, cup.z + Math.sin(a) * d);
  });
  cup.ladles++;
  if (!near.length) { cupFill(cup); soupHint('Ebben a merésben csak lé volt. Ott merj, ahol darabok úsznak.'); }
  if (season.noodle && !cup.bits) { cup.bits = noodleBits(season.noodle, 7, 0.26, 71 + ci); cup.g.add(cup.bits); cup.bits.position.y = cupLiqY(cup.ladles) - 0.005; }
  if (CUPS.list.every(c => c.ladles >= 2)) soup.finishAt = performance.now() + 1100;
}
$('cupSet').oninput = e => { if (soup.phase !== 'cook') return; CUPS.set = +e.target.value; $('cupSetLbl').textContent = CUPS.set; };

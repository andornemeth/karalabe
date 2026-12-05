// ---- boot: menu scene and first frame ----
// attract scene behind the menu: a whole kohlrabi with its stalks
{
  const p = makePiece(WHOLE, new V3(0, 0, 0), new Q4());
  p.mesh.position.y = -minY(p, p.mesh.quaternion); addStalks(p); totalVol = p.vol;
}
renderDots();
$('boot').hidden = true;
window.__game = { camera, game, pieces, soup, VEGS, POT, startSoup, toPot, serve, stirBy, cutScreen, loadLevel, flipPiece, cam, LEVELS, get totalVol() { return totalVol; } };
requestAnimationFrame(frame);

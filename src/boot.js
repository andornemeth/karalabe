// ---- boot: menu scene and first frame ----
// attract scene behind the menu: a whole kohlrabi with its stalks
{
  const p = makePiece(WHOLE, new V3(0, 0, 0), new Q4());
  p.mesh.position.y = -minY(p, p.mesh.quaternion); addStalks(p); totalVol = p.vol;
}
renderDots();
$('boot').hidden = true;
window.__game = { info: () => ({ calls: renderer.info.render.calls, tris: renderer.info.render.triangles }), sprinkleCup, falls, showers, potPepper, camera, game, pieces, soup, VEGS, POT, CUPS, ladle, season, startSoup, toPot, serve, stirBy, pour, addSeason, taste, cutScreen, loadLevel, flipPiece, cam, LEVELS, get totalVol() { return totalVol; } };
requestAnimationFrame(frame);

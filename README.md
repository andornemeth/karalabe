# Leves Szimulátor

3D böngészős levesfőző játék Three.js-szel: vágd fel a répát, a petrezselyemgyökeret, a krumplit és a karalábét, főzd meg, fűszerezd, merd ki meleg csészékbe, és négy vendég megmondja, milyen lett. Két tempó: gyors és ráérős.

- `index.html` – a kész, egyfájlos játék (a Three.js-t CDN-ről tölti be); ezt szolgálja ki a GitHub Pages
- `artifact.html` – ugyanez dokumentumkeret nélkül, a claude.ai-oldalhoz
- `src/` – forrás: `slicer.js` (vágás, térfogat), `veg.js` (zöldségek alakja), `main.js` (jelenet, vezérlés, szintek), `soup.js` (fazék, főzés, kimerés), `cups.js` (csészemelegítő, csészék), `season.js` (fűszerek, levesbetét), `boot.js` (indulás), `page.html` (oldal és stílus)
- `python3 build.py` – összerakja az `index.html`-t (és egy helyi `test.html`-t az `npm i` után)
- `node test-slicer.mjs` – a zöldséghálók és a vágóalgoritmus tesztje

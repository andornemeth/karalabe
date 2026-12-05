# Karalábé Szeletelő

3D böngészős szeletelő játék Three.js-szel: vágd a karalábét egyenlő darabokra a vágódeszkán.

- `index.html` – a kész, egyfájlos játék (a Three.js-t CDN-ről tölti be); ezt szolgálja ki a GitHub Pages
- `artifact.html` – ugyanez dokumentumkeret nélkül, a claude.ai-oldalhoz
- `src/` – forrás: `slicer.js` (vágás, térfogat), `main.js` (jelenet, vezérlés, szintek), `page.html` (oldal és stílus)
- `python3 build.py` – összerakja az `index.html`-t (és egy helyi `test.html`-t az `npm i` után)
- `node test-slicer.mjs` – a vágóalgoritmus térfogatmegmaradási tesztje

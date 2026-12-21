// Сборка: один бандл на колоду → dist/att1.html, dist/att2.html (шрифты и стили внутри, без сети).
// node tools/build.mjs [att1|att2]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as esbuild from 'esbuild';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DECKS = { att1: 'content/deck1.js', att2: 'content/deck2.js' };
const want = process.argv[2] ? [process.argv[2]] : Object.keys(DECKS);
const faces = JSON.parse(fs.readFileSync(path.join(root, 'assets/fonts/faces.json'), 'utf8')).faces;
const fontCss = faces.map((f) => {
  const b64 = fs.readFileSync(path.join(root, 'assets/fonts', f.file)).toString('base64');
  return `@font-face{font-family:"${f.family}";font-weight:${f.weight};font-style:${f.style};font-display:block;src:url(data:font/woff2;base64,${b64}) format("woff2")}`;
}).join('\n');
const css = fs.readFileSync(path.join(root, 'src/style.css'), 'utf8');

for (const id of want) {
  const deckPath = path.join(root, DECKS[id]);
  const res = await esbuild.build({
    entryPoints: [path.join(root, 'src/main.js')], bundle: true, write: false, format: 'iife', target: 'es2020', minify: true, charset: 'utf8',
    loader: { '.json': 'json' },
    plugins: [{ name: 'deck', setup(b) { b.onResolve({ filter: /^__DECK__$/ }, () => ({ path: deckPath })); } }],
  });
  const js = res.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
  const { default: deck } = await import(path.join(root, DECKS[id]) + '?t=' + Date.now());
  const html = `<!DOCTYPE html>
<html lang="ru"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${deck.tag} — ${deck.title}</title>
<!-- Шрифты: Inter и Inter Display (SIL OFL 1.1, rsms.me/inter), DejaVu Sans (свободная лицензия Bitstream Vera/DejaVu) — подмножества. -->
<style>${fontCss}
${css}</style></head>
<body><div id="stage"><canvas id="world"></canvas><div id="hud"></div><div id="chrome"></div><div id="notes"></div><div id="goto"></div><div id="toast"></div></div>
<script>${js}</script></body></html>`;
  fs.mkdirSync(path.join(root, 'dist'), { recursive: true });
  const out = path.join(root, 'dist', id + '.html'); fs.writeFileSync(out, html);
  console.log('written', path.relative(root, out), (html.length / 1024).toFixed(0) + ' KB');
}

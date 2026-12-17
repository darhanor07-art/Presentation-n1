// Сборка: src/bagalau/main.js -> dist/bagalau.html (бір файл, шрифттер мен 7 текстура base64, желі жоқ).
import { build } from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const argv = process.argv.slice(2);
const arg = (k, d) => { const i = argv.indexOf(k); return i >= 0 ? argv[i + 1] : d; };
const out = path.resolve(arg('--out', path.join(root, 'dist/bagalau.html')));

const res = await build({ entryPoints: [path.join(root, 'src/bagalau/main.js')], bundle: true, format: 'iife', minify: true, write: false, target: 'es2020', legalComments: 'none', logLevel: 'warning' });
const js = res.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');

const b64 = (f) => fs.readFileSync(f).toString('base64');
const fontsDir = path.join(root, 'assets/fonts');
const FACES = JSON.parse(fs.readFileSync(path.join(fontsDir, 'faces.json'), 'utf8'));
let fontCss = '';
for (const f of FACES) fontCss += `@font-face{font-family:'${f.family}';font-weight:${f.weight};font-style:normal;font-display:block;src:url(data:font/woff2;base64,${b64(path.join(fontsDir, f.file))}) format('woff2');${f.range ? 'unicode-range:' + f.range + ';' : ''}}\n`;

const tex = {};
for (const id of ['sun', 'mercury', 'venus', 'earth', 'mars', 'jupiter', 'saturn']) tex[id] = 'data:image/webp;base64,' + b64(path.join(root, 'assets/tex', id + '.webp'));

const html = `<!DOCTYPE html>
<html lang="kk"><head><meta charset="utf-8">
<title>Бағалау тақтасы — Квадрат теңдеулер, 8-сынып</title>
<meta name="viewport" content="width=device-width,initial-scale=1">
<!-- Шрифттер (SIL OFL 1.1): Inter, JetBrains Mono, Oswald, Caveat. Тексты лицензий: assets/fonts/LICENSE-*.txt -->
<style>${fontCss}</style>
</head><body>
<script>window.__TEX=${JSON.stringify(tex)};</script>
<script>${js}</script>
</body></html>`;
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, html);
console.log('written', out, (html.length / 1024 / 1024).toFixed(2) + ' MB', '| js', (js.length / 1024).toFixed(0) + ' KB');

// Сборка: esbuild -> один самодостаточный HTML (шрифты и текстуры в base64).
import { build } from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const argv = process.argv.slice(2);
const arg = (k, d) => { const i = argv.indexOf(k); return i >= 0 ? argv[i + 1] : d; };
const out = path.resolve(arg('--out', path.join(root, 'dist/perimeter.html')));

const res = await build({ entryPoints: [path.join(root, 'src/main.js')], bundle: true, format: 'iife', minify: true, write: false, target: 'es2020', legalComments: 'none', logLevel: 'warning' });
const js = res.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');

const b64 = (f) => fs.readFileSync(f).toString('base64');
const fontsDir = path.join(root, 'assets/fonts');
const FACES = JSON.parse(fs.readFileSync(path.join(fontsDir, 'faces.json'), 'utf8'));
let fontCss = '';
for (const f of FACES) fontCss += `@font-face{font-family:'${f.family}';font-weight:${f.weight};font-style:normal;font-display:block;src:url(data:font/woff2;base64,${b64(path.join(fontsDir, f.file))}) format('woff2');${f.range ? 'unicode-range:' + f.range + ';' : ''}}\n`;

const texDir = path.join(root, 'assets/tex');
const tex = {};
if (fs.existsSync(texDir)) for (const f of fs.readdirSync(texDir)) if (f.endsWith('.webp')) tex[f.slice(0, -5)] = 'data:image/webp;base64,' + b64(path.join(texDir, f));

const css = fs.readFileSync(path.join(root, 'src/style.css'), 'utf8');
const search = 'Интерактивный 3D-урок математики «Периметр фигур» для 10–11 класса: 48 слайдов, 40 задач из реальной жизни. Каждая задача начинается с реалистичной 3D-сцены, затем превращается в чертёж с размерными линиями и подсказкой. Есть кнопка перехода к любому слайду по номеру, горячие клавиши и полноэкранный режим.';
const html = `<!DOCTYPE html>
<html lang="ru"><head><meta charset="utf-8">
<title>Периметр фигур — 40 задач</title>
<meta name="claude:search" content="${search}">
<meta name="viewport" content="width=device-width,initial-scale=1">
<!-- Шрифты (SIL Open Font License 1.1): Inter (The Inter Project Authors), JetBrains Mono (JetBrains), Oswald (Vernon Adams, Kalapi Gajjar, Cyreal), Caveat (Impallari Type). three.js (MIT). Тексты лицензий: assets/fonts/LICENSE-*.txt -->
<style>${fontCss}${css}</style>
</head><body>
<script>window.__TEX=${JSON.stringify(tex)};</script>
<script>${js}</script>
</body></html>`;
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, html);
console.log('written', out, (html.length / 1024 / 1024).toFixed(2) + ' MB', '| textures:', Object.keys(tex).length, '| js', (js.length / 1024).toFixed(0) + ' KB');

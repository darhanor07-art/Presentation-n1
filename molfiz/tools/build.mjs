// Сборка: esbuild -> один самодостаточный HTML (шрифты и текстуры в base64).
import { build } from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const argv = process.argv.slice(2);
const arg = (k, d) => { const i = argv.indexOf(k); return i >= 0 ? argv[i + 1] : d; };
const out = path.resolve(arg('--out', path.join(root, 'dist/molfiz.html')));

const res = await build({ entryPoints: [path.join(root, 'src/main.js')], bundle: true, format: 'iife', minify: true, write: false, target: 'es2020', legalComments: 'none', logLevel: 'warning' });
const js = res.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');

const b64 = (f) => fs.readFileSync(f).toString('base64');
const fontsDir = path.join(root, 'assets/fonts');
const FACES = JSON.parse(fs.readFileSync(path.join(fontsDir, 'faces.json'), 'utf8'));
let fontCss = '';
for (const f of FACES) fontCss += `@font-face{font-family:'${f.family}';font-weight:${f.weight};font-style:normal;font-display:block;src:url(data:font/woff2;base64,${b64(path.join(fontsDir, f.file))}) format('woff2');${f.range ? 'unicode-range:' + f.range + ';' : ''}}\n`;

const texDir = path.join(root, 'assets/tex');
const tex = {};
// встраиваем ТОЛЬКО текстуры, на которые ссылается код ('id' / "id" в src/**/*.js), чтобы HTML оставался компактным
const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : e.name.endsWith('.js') ? [path.join(d, e.name)] : []));
const srcAll = walk(path.join(root, 'src')).map((f) => fs.readFileSync(f, 'utf8')).join('\n');
if (fs.existsSync(texDir)) for (const f of fs.readdirSync(texDir)) if (f.endsWith('.webp')) {
  const id = f.slice(0, -5);
  if (new RegExp('[\'"`]' + id + '[\'"`]').test(srcAll)) tex[id] = 'data:image/webp;base64,' + b64(path.join(texDir, f));
}

const css = fs.readFileSync(path.join(root, 'src/style.css'), 'utf8');
const search = 'Молекулалық физика — интерактивті 3D сабақ (EDUCON оқулығы, 123–135 б.): МКТ-ның негізгі қағидалары, зат мөлшері, мольдік масса, концентрация, температура шкалалары, идеал газ, Менделеев–Клапейрон теңдеуі, Дальтон заңы. 40 слайд: теория мен 24 мысал кезектеседі; әр мысал 3D көріністен сызбаға ауысады, шешуі слайдта көрсетіледі. Слайд және мысал нөміріне өту түймесі, жылдам пернелер, толық экран.';
const html = `<!DOCTYPE html>
<html lang="kk"><head><meta charset="utf-8">
<title>Молекулалық физика — физика сабағы</title>
<meta name="claude:search" content="${search}">
<meta name="viewport" content="width=device-width,initial-scale=1">
<!-- Шрифты (SIL Open Font License 1.1): Inter (The Inter Project Authors), JetBrains Mono (JetBrains), Oswald (Vernon Adams, Kalapi Gajjar, Cyreal), Caveat (Impallari Type), Noto Serif (Google). three.js (MIT). Тексты лицензий: assets/fonts/LICENSE-*.txt -->
<style>${fontCss}${css}</style>
</head><body>
<script>window.__TEX=${JSON.stringify(tex)};</script>
<script>${js}</script>
</body></html>`;
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, html);
console.log('written', out, (html.length / 1024 / 1024).toFixed(2) + ' MB', '| textures:', Object.keys(tex).length, '| js', (js.length / 1024).toFixed(0) + ' KB');

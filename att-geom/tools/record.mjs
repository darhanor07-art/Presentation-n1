// Превью-видео: детерминированная запись (?capture=1) — вопрос урока, объяснение, карточка типа, разбор примера, общий план.
// node tools/record.mjs att1 → dist/att1-preview.mp4
import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module'; import { fileURLToPath, pathToFileURL } from 'node:url';
import { spawn } from 'node:child_process';
const require = createRequire(import.meta.url); const { chromium } = require('playwright');
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const id = process.argv[2] || 'att1'; const FPS = 30;
const browser = await chromium.launch(); const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
await page.goto(pathToFileURL(path.join(root, 'dist', id + '.html')).href + '?capture=1'); await page.waitForFunction(() => window.DECK);
const info = await page.evaluate(() => { const a = []; for (let n = 1; n <= DECK.count; n++) a.push(DECK.info(n)); return a; });
const idx = (kind, k = 0) => info.map((x, i) => [x, i + 1]).filter(([x]) => x.kind === kind)[k][1];
const out = path.join(root, 'dist', id + '-preview.mp4');
const ff = spawn('ffmpeg', ['-v', 'error', '-y', '-f', 'image2pipe', '-framerate', String(FPS), '-i', '-', '-vf', 'scale=1280:720:flags=lanczos', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '22', '-preset', 'medium', '-movflags', '+faststart', out]);
let frames = 0;
const hold = async (sec) => { for (let i = 0; i < Math.round(sec * FPS); i++) { await page.evaluate(() => DECK.advance(1 / 30)); const buf = await page.screenshot({ type: 'jpeg', quality: 88 }); ff.stdin.write(buf); frames++; } };
const ev = (f, a) => page.evaluate(f, a);
// 1. вопрос урока
await ev(() => DECK.go(1, 0)); await hold(4.2);
for (let k = 1; k < info[0].steps; k++) { await ev(() => DECK.next()); await hold(3.2); }
// 2. первая страница объяснения: все строки
const t1 = idx('theory'); await ev((n) => DECK.goAnimated(n, 0), t1); await hold(2.4);
for (let k = 1; k < info[t1 - 1].steps; k++) { await ev(() => DECK.next()); await hold(2.4); }
// 3. карточка первого типа и первый пример целиком
const c1 = idx('chapter'); await ev((n) => DECK.goAnimated(n, 0), c1); await hold(4.5);
const e1 = idx('example'); await ev((n) => DECK.goAnimated(n, 0), e1); await hold(8.5);
for (let k = 1; k < info[e1 - 1].steps; k++) { await ev(() => DECK.next()); await hold(k === info[e1 - 1].steps - 1 ? 3.5 : 2.8); }
// 4. ответ на вопрос урока: общий план листа и возврат
const fin = idx('finale'); await ev((n) => DECK.goAnimated(n, 0), fin); await hold(5.0);
for (let k = 1; k < info[fin - 1].steps; k++) { await ev(() => DECK.next()); await hold(3.6); }
ff.stdin.end(); await new Promise((r) => ff.on('close', r)); await browser.close();
console.log('written', path.relative(root, out), frames, 'frames', (fs.statSync(out).size / 1048576).toFixed(1) + ' MB');

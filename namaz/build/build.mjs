// src/*.ts → бір JS (суреттер ішіне кіреді). node build.mjs [lab] [out.js]
import { build } from 'esbuild';
const lab = process.argv.includes('lab'), out = process.argv.find(a => a.endsWith('.js') && !a.endsWith('build.mjs')) || '/tmp/namaz.js';
const r = await build({ entryPoints: [new URL(lab ? 'src/lab.ts' : 'src/main.ts', import.meta.url).pathname], bundle: true, format: 'iife', target: ['chrome100', 'firefox110', 'safari16'], minify: !lab, sourcemap: false, charset: 'utf8', legalComments: 'none', loader: { '.jpg': 'dataurl', '.png': 'dataurl', '.json': 'json', '.worker.js': 'text' }, outfile: out, metafile: true, logLevel: 'warning' });
console.log(out, (Object.values(r.metafile.outputs)[0].bytes / 1e6).toFixed(2) + ' MB');

// Тесттерге ғана: беттің three.js CDN сұрауларын (cdn.jsdelivr.net/npm/three@0.186.1/...)
// репозиторийдегі vendor/three көшірмесіне бағыттайды (контейнерден jsdelivr-ге қол жетпейді).
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const VENDOR = fileURLToPath(new URL('../vendor/three/', import.meta.url));
export const THREE_CDN = 'https://cdn.jsdelivr.net/npm/three@0.186.1/';
const GLB = fileURLToPath(new URL('../assets/palm.glb', import.meta.url));

/** @param {import('playwright').Page | import('playwright').BrowserContext} target */
export async function routeThree(target) {
  // Артефакттағы модель мекенжайы (/_blob/<id>) — жергілікті assets/palm.glb файлына.
  await target.route('**/_blob/**', async (route) => {
    await route.fulfill({ status: 200, body: await readFile(GLB), headers: { 'content-type': 'model/gltf-binary' } });
  });
  await target.route(THREE_CDN + '**', async (route) => {
    const rel = route.request().url().slice(THREE_CDN.length).split('?')[0];
    let local = null;
    if (rel.startsWith('build/')) local = path.join(VENDOR, rel.slice('build/'.length));
    else if (rel.startsWith('examples/jsm/')) local = path.join(VENDOR, 'addons', rel.slice('examples/jsm/'.length));
    if (!local || !local.startsWith(VENDOR)) return route.abort();
    try {
      const body = await readFile(local);
      await route.fulfill({ status: 200, body, headers: { 'content-type': 'text/javascript; charset=utf-8', 'access-control-allow-origin': '*' } });
    } catch {
      await route.fulfill({ status: 404, body: 'not vendored: ' + rel });
    }
  });
}

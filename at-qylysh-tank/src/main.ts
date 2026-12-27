// The film page. The tools generate the real entry from the files that exist and hand them to boot(); see tools/lib.mjs.
// window.kamp.frame(F, {w, h, scale, samples, nocaps}, segId?) -> base64 JPEG of the finished frame.
export { boot, type Registry, type Opts } from './engine/harness';

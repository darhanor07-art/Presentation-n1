// Meshopt-compresses palm.glb (EXT_meshopt_compression) WITHOUT quantizing POSITION or the custom
// attributes (_GROW, _RAD, _ALONG, _FROND), so node translations (pivots) and shader inputs stay exact.
// Usage: node pack_glb.mjs in.glb out.glb   (dependencies are installed by build_palm.py into .node/)
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS, EXTMeshoptCompression } from '@gltf-transform/extensions';
import { reorder, quantize } from '@gltf-transform/functions';
import { MeshoptEncoder, MeshoptDecoder } from 'meshoptimizer';

const [inp, out] = process.argv.slice(2);
await MeshoptEncoder.ready;
await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });
const doc = await io.read(inp);
await doc.transform(
  reorder({ encoder: MeshoptEncoder, target: 'size' }),
  quantize({
    pattern: /^(TEXCOORD|COLOR)(_\d+)?$/,
    patternTargets: /^(COLOR|TEXCOORD|NORMAL|TANGENT)(_\d+)?$/,
    quantizeColor: 12, quantizeTexcoord: 12, quantizeNormal: 8,
  }),
);
doc.createExtension(EXTMeshoptCompression).setRequired(true)
  .setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.FILTER });
await io.write(out, doc);
console.log('packed', out);

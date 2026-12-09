# Pictures of the Soft CLIL deck

Every picture in `assets/img/` (props, scene prints and the desk background) was generated for this deck with open
Hugging Face models, run locally in the build container (CPU). No photo, stock image or picture from another deck is used.

| Step | Model / tool | Licence |
|---|---|---|
| Text to image | [black-forest-labs/FLUX.2-klein-4B](https://huggingface.co/black-forest-labs/FLUX.2-klein-4B) via `diffusers` `Flux2KleinPipeline`, 4 steps, guidance 1.0, bf16 on CPU | Apache-2.0 |
| Background removal (props) | [onnx-community/BiRefNet_lite-ONNX](https://huggingface.co/onnx-community/BiRefNet_lite-ONNX) (BiRefNet lite, fp16 ONNX) via `onnxruntime` | MIT |
| Collage finish | `tools/prep_images.py`: white sticker edge and soft baked shadow (props), muted printed-photo look with a torn paper edge (scenes), flattened seamless tile (desk) | — |

- Prompts, sizes and seeds: `tools/image_prompts.json`. Generator: `tools/klein_gen.py` (`encode` pass with the Qwen3 text encoder, then `gen` pass with the transformer and VAE).
- Baked variants for the engine (`assets/img/v/<name>-sh.webp`, `-bl.webp`): `python3 sequences/tools/bake_variants.py --src softclil/assets/img --skip desk --big sc-`.
- `assets/img/sizes.js` lists every piece's natural size (written by `prep_images.py`).

## Use rule

The user asked that every generated picture is used only a few times:

- a scene print (`sc-*`) appears on at most **3** slides,
- a cut-out prop appears on at most **2** slides,
- `desk` is the one continuous paper background of the whole desk.

`tools/check_images.mjs` checks this against the slide data and the page (see the "Image use" table in `SCENARIO.md`).

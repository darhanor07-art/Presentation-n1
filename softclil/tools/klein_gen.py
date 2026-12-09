"""Generate the deck's pictures locally with the open Hugging Face model FLUX.2 [klein] 4B (Apache-2.0).

Runs on CPU in two passes so the 15 GB machine never holds both big networks at once:

  encode  load only the Qwen3 text encoder, turn every prompt of the manifest into prompt embeddings
          (saved as <emb>/<id>.pt), then exit and free the memory
  gen     load the transformer + VAE without the text encoder and render every manifest item that has
          embeddings but no picture yet (<out>/<id>.png)

usage:
  python klein_gen.py encode <model_dir> <manifest.json> <emb_dir>
  python klein_gen.py gen    <model_dir> <manifest.json> <emb_dir> <out_dir> [id ...] [--size WxH] [--seed N]

The manifest is a JSON list of {"id", "w", "h", "p"[, "seed"]}; the default seed is 1000 + index.
Model: https://huggingface.co/black-forest-labs/FLUX.2-klein-4B (4 steps, guidance 1.0: step-distilled).
"""
import gc
import json
import os
import sys
import time

import torch


def load_manifest(path):
    with open(path, encoding='utf-8') as f:
        items = json.load(f)
    for i, it in enumerate(items):
        it.setdefault('seed', 1000 + i)
    return items


def encode(model_dir, manifest, emb_dir):
    from transformers import AutoTokenizer, Qwen3ForCausalLM
    from diffusers import Flux2KleinPipeline
    os.makedirs(emb_dir, exist_ok=True)
    todo = [it for it in manifest if not os.path.exists(os.path.join(emb_dir, it['id'] + '.pt'))]
    if not todo:
        print('encode: nothing to do', flush=True)
        return
    t0 = time.time()
    tok = AutoTokenizer.from_pretrained(os.path.join(model_dir, 'tokenizer'))
    te = Qwen3ForCausalLM.from_pretrained(os.path.join(model_dir, 'text_encoder'), torch_dtype=torch.bfloat16)
    te.eval()
    print(f'encode: text encoder loaded in {time.time() - t0:.0f}s, {len(todo)} prompts', flush=True)
    with torch.inference_mode():
        for it in todo:
            t1 = time.time()
            emb = Flux2KleinPipeline._get_qwen3_prompt_embeds(te, tok, it['p'], dtype=torch.bfloat16, device=torch.device('cpu'))
            torch.save(emb.contiguous(), os.path.join(emb_dir, it['id'] + '.pt'))
            print(f"encode {it['id']}: {tuple(emb.shape)} {time.time() - t1:.1f}s", flush=True)
    del te
    gc.collect()
    print(f'encode: done in {time.time() - t0:.0f}s', flush=True)


def gen(model_dir, manifest, emb_dir, out_dir, ids, size=None, seed=None):
    from diffusers import Flux2KleinPipeline
    os.makedirs(out_dir, exist_ok=True)
    pick = [it for it in manifest if (not ids or it['id'] in ids)]
    todo = [it for it in pick if os.path.exists(os.path.join(emb_dir, it['id'] + '.pt'))
            and (ids or not os.path.exists(os.path.join(out_dir, it['id'] + '.png')))]
    if not todo:
        print('gen: nothing to do', flush=True)
        return
    t0 = time.time()
    pipe = Flux2KleinPipeline.from_pretrained(model_dir, text_encoder=None, tokenizer=None, torch_dtype=torch.bfloat16)
    pipe.set_progress_bar_config(disable=True)
    print(f'gen: pipeline loaded in {time.time() - t0:.0f}s, {len(todo)} pictures', flush=True)
    for it in todo:
        w, h = (size or (it['w'], it['h']))
        s = it['seed'] if seed is None else seed
        emb = torch.load(os.path.join(emb_dir, it['id'] + '.pt'))
        t1 = time.time()
        with torch.inference_mode():
            img = pipe(prompt_embeds=emb, width=w, height=h, num_inference_steps=4, guidance_scale=1.0,
                       generator=torch.Generator('cpu').manual_seed(s)).images[0]
        name = it['id'] if (size is None and seed is None) else f"{it['id']}-{w}x{h}-s{s}"
        img.save(os.path.join(out_dir, name + '.png'))
        print(f"gen {name}: {w}x{h} seed {s} {time.time() - t1:.0f}s", flush=True)
    print(f'gen: done in {time.time() - t0:.0f}s', flush=True)


def main(argv):
    torch.set_num_threads(os.cpu_count() or 4)
    mode, model_dir, manifest_path, emb_dir = argv[1:5]
    manifest = load_manifest(manifest_path)
    if mode == 'encode':
        encode(model_dir, manifest, emb_dir)
        return
    rest, size, seed, ids = argv[6:], None, None, []
    out_dir = argv[5]
    k = 0
    while k < len(rest):
        if rest[k] == '--size':
            size = tuple(int(v) for v in rest[k + 1].lower().split('x')); k += 2
        elif rest[k] == '--seed':
            seed = int(rest[k + 1]); k += 2
        else:
            ids.append(rest[k]); k += 1
    gen(model_dir, manifest, emb_dir, out_dir, ids, size, seed)


if __name__ == '__main__':
    main(sys.argv)

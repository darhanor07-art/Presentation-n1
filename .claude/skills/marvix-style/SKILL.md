---
name: marvix-style
description: The project's DEFAULT style for every new presentation, slide deck, animated slides, reel, promo, opener or explainer video built here — the @marvix.motion "editorial poster in motion" look (cream/noir/concrete posters, one hero cut-out object + one key phrase, word-by-word karaoke text, pill/marker highlights, giant blurred depth words, camera pull-back on entry and push-in on exit, hard cuts on beats, layout furniture, grain + vignette). Use it whenever the user asks for a presentation/презентация/слайд/таныстырылым in this repo (unless they name another style), says "marvix", "осы стильмен", "marvix стилінде", "like the Instagram reels we analysed", or asks to animate/record slides. Covers the MX motion engine (marvix/lib/mx.js), the deck layer with 9 layout presets (marvix/lib/mx-deck.js), the Kazakh-capable fonts, the measured timing/easing table, the photo-prop pipeline (CC0/public-domain cut-outs from Wikimedia Commons, Openverse when reachable) and the capture/verify tools.
---

# marvix style (default presentation style of this project)

Қысқаша: келесі презентациялардың бәрі осы стильде жасалады. Толық библия — `marvix/STYLE.md` (қазақша).

## 1. Read before building (in this order)
1. `marvix/STYLE.md` — 12 rules, measured timing/easing table, palettes, transition catalogue, 16:9 adaptation, checklist.
2. `marvix/template/index.html` + `marvix/lib/mx-deck.js` — the starting point: copy the template folder for a new deck and write slides as preset configs.
3. `marvix/template/gallery.html` — every move running live with its measured numbers; pick moves from here.
4. `marvix/lib/mx.js` header — engine API (keyframe channels, easings, text tools, transitions) when a preset is not enough.
5. `marvix/ANALYSIS.md` — what the source reels actually do, scene by scene (only when you need a specific reference).

## 2. Non-negotiables (the grammar)
- One slide = one poster: one hero object (photo cut-out with shadow) + one key phrase; 3–5 motions serving one idea.
- Slides change by HARD CUT; accents only at section changes (flash, blurCut, defocus, whip). No crossfades.
- Camera breathes: entry pull-back 1.3–1.6 → 1.0 (outCubic/outExpo, 1.2–1.7 s); exit push-in +15–42 % (ease-in, 0.2–0.8 s) right before the cut.
- Text follows the voice: karaoke word by word (grey → ink in 150–160 ms); the emotional key word letter by letter (40–60 ms/glyph) in a serif.
- Every key phrase is highlighted once: pill (grows from a dot, inOut 420 ms), marker sweep (std/ease 0.4–1.0 s) or invert bar.
- Depth by blur: giant blurred word (blur 6–20 px, opacity .6–.7), text behind the subject, rack focus 70–130 ms.
- One accent colour per frame; palettes Cream editorial / Noir / Concrete mono (STYLE.md §3). Grain + vignette always.
- Layout furniture (micro type, rails, barcodes, 004 tabs, pagination dots, construction circles) at opacity .4–.6, never competing with the headline.
- Fonts: Kazakh text → Inter, Oswald, Roboto Condensed, Caveat, Lora (serif), Roboto Mono (mono) from `marvix/fonts/fonts.css`. Playfair Display / Space Mono / JetBrains Mono lack Kazakh letters (ә ғ қ ң ө ұ ү һ і) — Latin-only use.
- Timing must stay within ±80 ms of STYLE.md §2 and keep the same easing family.

## 3. Workflow (follow CLAUDE.md multi-agent pipeline)
1. Plan: split the topic into 8–15 posters; for each pick palette, preset, hero object, key phrase, beats; write speaker notes (Kazakh).
2. Props: `python3 marvix/tools/props.py search "<query>" --sheet <png>` → look at the sheet → `fetch <id> --out <deck>/assets/<name>.webp --cut auto` (CC0/public domain only — Openverse is often blocked here, props.py falls back to Wikimedia Commons; attribution goes to SOURCES.md automatically). Runtime pages never use the network.
3. Build the deck from `marvix/template/` with mx-deck presets; custom moves with mx.js keyframes.
4. Record and check: `node marvix/tools/capture.mjs <deck>/index.html <out> --w 1920 --h 1080 --fps 30 --dur <ms>` → look at frames (motion blur mid-move? Kazakh glyphs? overflow?), fix, re-record. Deliver `preview.mp4` next to the deck.
5. To clone a new reference reel: use the `reanimate` skill flow — measure curves with `marvix/tools/measure.py`, rebuild, score with `marvix/tools/verify.py` (rows pass at |Δt50| ≤ 80 ms, nRMSE ≤ 0.15, distance ratio 0.8–1.25).

## 4. Related skills in this repo
- `bang-motion` (GSAP kinetic typography/promo recipes), `huashu-art-motion` (art-style animation), `claude-drawing` (procedural illustration — useful for stand-in props), `vox-director` (paper-collage explainers; paid models), `reanimate` (frame-accurate cloning + verification).
- Source reels and their analysis are linked in `marvix/ANALYSIS.md`; reference frames/videos are never committed (`.reanimate/` is gitignored).

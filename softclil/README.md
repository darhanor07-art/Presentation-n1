# Integrating Soft CLIL in High School: From Cultural Facts to Intercultural Dialogue

28-slide English talk (about 18 minutes, one presenter) in the Vox paper-collage style: every slide is a piece of paper on one continuous kraft desk,
the camera glides from slide to slide (`sequences/lib/vox-deck.js`, `seamless: true`).

## Open
Open `softclil/index.html` in a browser (file:// works, no server needed).

Keys: `→` / Space / Enter = next click, `←` = back, Home / End, `F` = fullscreen, `N` = notes (title, speech, clicks with their animation, time, visual), `R` = replay the slide.
`?capture=1` gives the deterministic timeline used by the checks and by frame capture.

## Files
- `SCENARIO.md` — single source of truth (slide types, scene, props, on-screen lines, visual, speech). Every numbered line is one click, `auto` lines appear by themselves.
- `tools/gen_scenario.py` — `SCENARIO.md` -> `scenario.js` (`window.CLIL_SC`); run it after editing the scenario.
- `clil-types.js` — slide types `clCover, clIdeas, clList, clQuote, clSteps, clCards, clCompare, clRefs`.
  Markup of a line: `**Label:**` at the start = bold title of the row / card / step; any other `**term**` = key term, marked (yellow marker by default) after the line has landed.
- `index.html` — slide data (layout, animations, props, camera `enter`), `clil.css` — materials (own desk texture, cards, strips, chips, stamps; no CSS filters).
- `assets/img/` — the only pictures: 26 cut-out props, 12 torn-edge scene prints `sc-*`, the seamless `desk.webp`, `sizes.js` (`window.CLIL_IMG`, natural sizes; regenerate with the real files).
  `assets/img/v/` holds the baked variants: `python3 sequences/tools/bake_variants.py --src softclil/assets/img --skip desk --big sc-` (re-run after replacing the images).

## Image rule
Every generated image is used only a few times: each `sc-*` print on at most 3 slides, each prop on at most 2, exactly as the "Image use" table at the end of `SCENARIO.md` says.
No other images: no engine collage (`noCollage`), no lens / sheet transition pictures (`noFx`), nothing from `sequences/assets/img`.

## Checks (all must pass)
```
python3 softclil/tools/gen_scenario.py
NODE_PATH=/opt/node-tools/node_modules python3 softclil/tools/check_content.py   # lines = clicks, auto lines, fonts, >= 48 px, no CSS filters
NODE_PATH=/opt/node-tools/node_modules node softclil/tools/check_images.mjs      # image use per slide, caps, requests stay in softclil/
NODE_PATH=/opt/node-tools/node_modules node sequences/tools/audit_overlap.mjs softclil/index.html --shards 4
```

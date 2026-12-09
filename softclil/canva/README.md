# Soft CLIL - "Canva academic" version

A second, plain version of the 28-slide Soft CLIL deck: white 16:9 stage (1920x1080, scaled to the window), Lora serif titles and
text, pastel blobs / doodles, light-blue panels, rounded photos and small sticker props. Content comes from `../scenario.js`
(same text, clicks and images as the Vox deck in `../index.html`, which is untouched).

- `index.html`, `canva.css`, `canva.js` - the deck (self-contained engine, no libraries); pictures: `img/sc-*.webp` (scenes) and `../assets/img` (props).
- `fonts/lora-400-normal.woff2` - Lora Regular (OFL), the bundled marvix fonts only have Lora 600/700/italic.
- Animations use only transform / opacity / clip-path; `prefers-reduced-motion` gives fades only.

## Keys
`->` / Space / Enter / PageDown / click = next line, then next slide; `<-` / PageUp / Backspace = back (undoes one line);
Home / End; `F` fullscreen; `N` speaker notes (title, say, clicks, clock); `R` replay the slide; `#<n>` in the URL opens slide n.
`?capture=1` exposes `window.CANVA_DECK = {slides, go(n, step), state()}` and switches animations off (final states for screenshots).

## Check
```
NODE_PATH=/opt/node-tools/node_modules node softclil/canva/tools/check_canva.mjs
```
Playwright over all 28 slides: every scenario line exactly once and clicks == lines, min font sizes, no overlaps / nothing outside
the stage, only Lora/Inter, no console errors, image use (scene <= 3, prop <= 2, lazy loading). Prints JSON, exit 1 on violations.

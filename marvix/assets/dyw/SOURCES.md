# Stand-in props for the DYwdnn0iFG- clone

All props in this folder are hand-written SVG stand-ins (no photographs, no reference frames):
`compass.svg`, `pen.svg`, `watch.svg`, `branch.svg`, `statue.svg`, `hourglass.svg`, `star.svg`, `puzzle-black.svg` (#262525), `puzzle-orange.svg` (#fc5c00).

Dark props keep a dark bezel/tip (verification mask `dark`: luma < 60), the hourglass sand stays gold (mask `gold`), puzzle pieces keep
#262525 / #fc5c00. The statue is warm-tinted marble with a dark lower half (matches the reference's `white` area measurement).

## AI attempt (rejected)
`marvix/tools/gen_props.py` fetches `https://image.pollinations.ai/prompt/<prompt>?width=768&height=1024&nologo=true&seed=<n>&model=flux`
(prompt suffix: "isolated on a solid pure green #00ff00 background, studio product photo"; hourglass: "on pure black background"),
chroma-keys green to alpha (soft matte + despill), trims, saves WebP with alpha. Run 2026-12-02, seeds below; every result was rejected after viewing:
the service answered with a low-quality fallback model (burnt-in "pollinations.ai" watermark, backgrounds not green so the key removed nothing,
wrong subjects: purple leaves, two pens, hourglass inside a box; HTTP 402 on the first hourglass retries). SVG stand-ins stay; the script is kept
for a later retry (other seed/model).

| prop | prompt (without suffix) | seed |
|---|---|---|
| compass | close-up of a vintage black compass with silver rim and dark dial | 11 |
| pen | a black lacquer fountain pen with silver clip, lying horizontally, side view | 12 |
| watch | a dark metal pocket watch with a ring, closed, front view | 13 |
| branch | a green leafy tree branch with fresh leaves | 14 |
| statue | white marble statue of a greek philosopher with beard holding a stone tablet, bust, dramatic light | 15 |
| hourglass | a golden sand hourglass with dark wooden frame, sand glittering, dramatic lighting (on pure black background) | 16 |

# Props for the DYwdnn0iFG- clone

Photo props (all CC0 / public domain, fetched and cut out with `marvix/tools/props.py`, Wikimedia Commons; Openverse was unavailable: anonymous API answered 401/429):

- `statue.webp` - "Socrates Louvre.jpg", copy of Lysippos (?), public domain, https://commons.wikimedia.org/wiki/File:Socrates_Louvre.jpg (`--cut grabcut`, mouth hole filled, shadow patch erased)
- `compass.webp` - "Plastic-compass.jpg", by Evan-Amos, public domain, https://commons.wikimedia.org/wiki/File:Plastic-compass.jpg, `--cut white`
- `pen.webp` - "Sheaffer No. 89C Ebony Lifetime fountain pen.png", public domain, `--cut auto` (alpha); gold nib darkened with `props.py tone --dark-right 0.11` so the dark-mask rows still see the tip
- `hourglass.webp` - "Half-hour sand glass MET ES268.jpg", Metropolitan Museum of Art, CC0, `--cut grabcut` — **not used in the final clone**: the antique frame is gold all over, which breaks the gold-sand measurement, so scene C uses the SVG `hourglass.svg` (dark wood, gold sand) at the spec size

Hand-written SVG stand-ins kept (no usable CC0/PDM photo found: watch search only gave white-dial prints / chained gold watches, Commons rate-limited the fetch; branch search gave wallpaper/botanical plates):
`watch.svg`, `branch.svg`, `star.svg`, `puzzle-black.svg` (#262525), `puzzle-orange.svg` (#fc5c00). The old SVG `compass.svg`, `pen.svg`, `statue.svg` remain as fallbacks (not referenced); `hourglass.svg` is the one in use.
Dark props keep a dark bezel/tip (mask `dark`: luma < 60), the hourglass keeps gold (mask `gold`).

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

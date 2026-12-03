# marvix/assets/dd9 — prop sources

The Dd9Nqy5hg5x clone (`marvix/clones/dd9nqy5hg5x.html`) uses **no external image files**: every prop is an inline
SVG/CSS stand-in drawn for this study (helmet, battle-axe, lantern, golden brain, red shards, ornament divider, paper
doors, stylised man's face + hands, picture frame with bust, lilies, orange strip, generic engraved banknote).

* The banknote is a purely generic fictional note ("NATIONAL NOTE OF NOWHERE", abstract portrait/seal) — never a
  real currency image.
* A photoreal swap via `marvix/tools/props.py` was attempted for the helmet
  (`commons:File:Bronze helmet of the Corinthian type MET DP21092.jpg`, CC0, Metropolitan Museum via Wikimedia Commons)
  but the Commons download did not complete in this sandbox within the time budget, so nothing was saved here.
  Future swap: `python3 marvix/tools/props.py fetch <id> --out marvix/assets/dd9/helmet.webp --cut auto`, then
  colour-grade to gold with a CSS filter on an inner `<img>` (keep the verification masks: gold helmet, dark-red bar,
  red INTO ACTION).

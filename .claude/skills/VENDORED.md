# Vendored skills

Skills copied from public GitHub repositories so that every session in this project can use them.
Each folder keeps the upstream `LICENSE`. Demo media (showcase videos, GIFs, gallery thumbnails) was
left out to keep the repository small; everything the skills read or run (SKILL.md, references,
scripts, engines, fonts, code examples) is included. To get the full upstream repo with its media:
`git clone --depth 1 <source>`.

| Folder | Source | Commit | License | Left out | Local change |
|---|---|---|---|---|---|
| `reanimate/` | NiazMorshed2007/reanimate | 3f7a55a | MIT | — | — |
| `threejs-3d-websites/` | oxso1teee/hermes-threejs-skills | 3be9e9a | MIT | — | — |
| `bang-motion/` | [bangtutorial/bang-motion](https://github.com/bangtutorial/bang-motion) | c1aa65e | MIT | `docs/gallery/` (preview GIF/MP4) | — |
| `vox-director/` | [Alisa0808/vox-director](https://github.com/Alisa0808/vox-director) | 6a85a7c | MIT | `assets/showcase-*.mp4`, `vox-director.skill` (zip of the same files) | — |
| `huashu-art-motion/` | [alchaincyf/huashu-art-motion](https://github.com/alchaincyf/huashu-art-motion) | 9febcec | MIT | `assets/showcase/`, `assets/新风格v2_证据/`, two overview JPGs, all `*.gif`/`*.mp4` | — |
| `claude-drawing/` | [cloveric/claude-drawing-skill](https://github.com/cloveric/claude-drawing-skill) | 6af36dc | MIT | rendered example images (`examples/*.jpg/png/gif`), `docs/thumbs/`, `docs/hero.jpg` | frontmatter `name: claude绘图` → `claude-drawing` (skill names must be lowercase ASCII with hyphens) |
| `threejs-*/` (13 skills: animation, asset-pipeline, fundamentals, geometry, interaction, lighting, loaders, materials, performance, postprocessing, react-three-fiber, shaders, textures) | [cloudai-x/threejs-skills](https://github.com/cloudai-x/threejs-skills) | 0e18186 | MIT | — | — |

The last four are the skills shown in the reel instagram.com/reel/DgUnmmtBb8I ("Bang Motion, Vox Director,
Huashu Art Motion, Claude Drawing"). Vox Director calls paid models (Atlas Cloud API key); the other three
are plain code (HTML/CSS/GSAP, canvas, Python) and run offline.

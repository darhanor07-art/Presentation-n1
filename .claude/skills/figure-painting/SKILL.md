---
name: figure-painting
description: How to draw and procedurally paint believable, clearly readable PEOPLE (full figures, back views, backlit silhouettes, faces, eyes, hair, hands, feet/boots, clothing folds, distant crowd figures) — distilled from 29 YouTube drawing/painting lessons (Proko, Marco Bucci, Marc Brunet, Draw like a Sir, makoccino, urban-sketching and rainy-street watercolourists). Use before painting any human figure or face with p5.brush / canvas code (web-manhwa panels, posters, slides), when a figure looks stiff, floating, helmet-haired, box-shaped or unreadable, and especially for our night-rain manhwa theme (raincoat, long coat, umbrellas, rim light, wet reflections).
---

# Figure painting — суреттегі адамды анық салу

Distilled from the lessons listed in `references/sources.md`. Part A is the drawing knowledge; part B maps it onto
procedural p5.brush painting (see `.claude/skills/p5-brush`); part C is a checklist for our recurring characters.
Golden order, every time: **gesture → mannequin → silhouette check → clothes/folds → light & shadow shapes → rim/contact/reflection → details last**.
Never start from contours or clothes ("never draw their clothes first", Niaz Hannan).

---

## A. Knowledge

### A1. Proportions (head units, H = head height chin→crown)
Realistic adult ≈ 7.5 H (girl of 18 ≈ 7–7.5 H); manhwa/fashion ≈ 8–8.5 H (extra length goes to the legs).
Landmarks from the top (7.5 H body):

| H from top | landmark |
|---|---|
| 0 | crown |
| 1.0 | chin |
| 1.3–1.5 | pit of neck / shoulder line (shoulders slope DOWN from the neck, trapezius) |
| 2.0 | bust / nipples, armpits just above |
| 2.6–2.9 | elbows ≈ waist (narrowest) |
| 3.0 | navel |
| 3.75 | crotch = body midpoint; wrists level |
| 4.5 | fingertips (mid-thigh) |
| 5.3–5.5 | knees |
| 7.5 | soles (ankle ≈ 7.1) |

Widths (in H): female shoulders ≈ 1.5–1.6, waist ≈ 1.0, hips ≈ 1.5 (≈ shoulders), neck ≈ 0.45;
male shoulders ≈ 2.0, waist ≈ 1.2, hips ≈ 1.35, neck ≈ 0.55. Head width ≈ 0.7 H. Hand length ≈ face (0.75 H), foot ≈ 1 H.
Limb lengths: upper arm 1.5 H, forearm 1.25 H, thigh 1.9 H, shin 1.9 H.
Measure like Proko: units, plumb lines, angles, negative shapes, **big to small** — fix the big masses before features.

### A2. Gesture (Proko "16-line method", Draw like a Sir "any pose")
- Lines: head (1) → spine (C or S curve) → pelvis → weight leg → free leg → arms. Curves, not contours.
- **Asymmetry / straight-vs-curve**: one side of a limb or torso is a straighter line, the opposite side a curve; never mirror.
- **Contrapposto**: shoulder line and hip line tilt in OPPOSITE directions; the weight-bearing leg's hip is higher;
  the weight leg's ankle sits under the pit of the neck (plumb line) — that is balance.
- Side view: ribcage tilts back, pelvis tilts forward (S), neck leans forward out of the shoulders, back of the leg is straighter, front of the knee/shin curves.
- Even a figure "just standing" has a small S-curve, a head tilt and a weight shift. A perfectly vertical, symmetric figure looks like a mannequin.

### A3. Mannequin (Draw like a Sir "boxes vs ovals", Niaz Hannan)
- Ribcage = egg/box, pelvis = bowl/box, connected by a flexible waist; neck = cylinder that leaves the BACK of the skull at an angle and lands on the slope of the shoulders.
- Limbs = tapered cylinders; joints = spheres; hands = mitten (palm box + thumb wedge); foot = wedge/sock.
- Quick gender read (Niaz): male = inverted triangle (wide shoulders → narrow hips), female = two triangles meeting at the waist (shoulders ≈ hips, narrow waist).

### A4. Back view (most of our shots!)
- Head: back of the skull is round and sits slightly IN FRONT of the neck line; hair covers it; neck visible as the trapezius slope from the skull to the shoulders — a head stuck on top of a box reads as a doll.
- Torso narrows from shoulder blades to the waist (V); spine is a gentle line; a coat shows the center-back seam/yoke.
- Arms hang slightly forward of the body, elbows point out/back, hands partly hidden; leave a sliver of negative space between arm and waist (or the elbow triangle when hands are in pockets).
- Legs: slight gap between them, calves bulge on the outer upper part, heels visible, toes hidden; weight leg straighter.
- A hood from behind is a large rounded shell (≈1.3× head width) with a center seam, resting on the shoulders, with U-shaped (diaper) folds where it drapes onto the back.

### A5. Clothing folds (Marco Bucci "7 types", Marc Brunet "7 laws")
- Folds start at **tension/support points** (shoulders, armpits, chest, elbows, knees, hips, buttons, pockets, a belt) and fade between them.
- Types: **pipe** (tubes hanging from a supported edge — coat skirt below the waist/belt, curtains), **drop** (cone falling off a peak — from the shoulder or knee),
  **diaper** (U-sag between two supports — hood rim, scarf, cowl), **zigzag** (compressed tube — sleeve at the elbow, trousers at the boot top),
  **spiral** (tube under tension around a cylinder — raised arm), **half-lock** (where a tube bends — elbow, knee), **inert** (resting on the ground).
- Each fold = lit ridge + dark valley; the valley shadow is the shape you paint, the ridge gets the highlight.
- **Hems** are not straight: a pipe-fold garment ends in a wavy S line where each pipe ends, and the hem curves like an ellipse around the legs
  (curving UP when we look down on it, DOWN when we look up).
- Cuffs, collars, belts, hems are cross-contour ellipses — they tell the viewer the camera height.
- Material: **raincoat (PVC/rubberised)** = stiff, few broad folds, sharp specular streaks along ridges, reflections of lights;
  **wool coat** = soft long pipe folds, matte, low contrast, light only on the edges.

### A6. Silhouette & readability
- Fill the figure with one flat value: it must still read instantly as a person AND as the pose (squint test).
- Separate limbs from the torso with negative shapes; avoid tangents (edges just touching); big–medium–small shapes; asymmetric outline.
- Silhouette design beats detail: Xia Taptara's rain warrior is readable because a DARK figure stands against LIGHTER fog/lightning.

### A7. Light & shadow (Proko "Constructing and shading the face", Asaro head, Rella study)
- Two values first: decide light vs shadow, group the shadows into ONE designed shape, then add half-tones sparingly.
- Edge quality by form: sphere = soft core shadow, cylinder = firm, box = hard. Cast shadows are darker and sharper than form shadows.
- Night/rain lighting: one main light (lamp above-behind, headlights, a window), one shadow colour (multiply), a glow layer (add) around the light;
  the brightest value and the highest contrast go to the focal point ("hidden light source", spotlight falloff — Rella).
- **Rim light**: a thin bright edge on the side facing the light (crown, hood top, shoulders, outer arm, one leg), broken and wider on round forms,
  sharpest on glossy materials, in the light's colour. Backlit figure = dark interior + rim + light spill on the ground.
- **Contact**: a dark occlusion line where feet meet the ground, then the wet reflection directly below (inverted, vertical, broken by ripples).
  Loose watercolourists let the lower legs dissolve into those reflections (Nina Volk, Paul Clark).

### A8. Heads & faces (Loomis, Proko, Asaro, webtoon)
- Loomis: ball (cranium) with the side planes cut off + jaw; centre line and brow line wrap around the ball.
  Thirds: hairline→brow, brow→nose base, nose base→chin. **Eyes at half the total head height.** Ears between brow and nose base.
  Eyes one eye-width apart; nose width ≈ inner eye corners; mouth corners ≈ pupils.
- Define features with **shadow shapes on planes**, not outlines: eye sockets under the brow, side of the nose, under the nose,
  under the lower lip, cheekbone plane change, jaw/neck shadow, temple under the hair.
- Webtoon look (Kooleen "True Beauty"): V-shaped chin, eyes slightly enlarged with a heavy upper lid line, a minimal nose
  (tip + one side shadow), small mouth, soft blush, hair in pointed clumps with a fringe shadow on the forehead, neck shadow.

### A9. Hair (makoccino DOs & DON'Ts)
- DON'T: hair glued to the skull, outlined like a helmet, uniform parallel lines.
- DO: hair has volume ABOVE and AROUND the skull; start with big clumps (5–9) → sub-clumps → strands; strands flow from the part/crown to the tips;
  darkest at the roots, underside, nape and behind the ears; a broken **highlight band** across the clumps (perpendicular to the flow);
  tips taper; a few flyaways; hair overlaps the face edges, forehead (fringe) and ears; a bob's ends curl in at the jaw.

### A10. Eyes (makoccino, RapidFireArt)
- The eye is a sphere under lids. Almond is ASYMMETRIC: inner corner lower (tear duct), upper lid peaks toward the inner third, lower lid dips toward the outer third.
- Upper lid covers the top ~¼ of the iris and casts a shadow band on the eyeball; lower lid has thickness (waterline ledge).
- Iris: darker limbal ring, radial fibres, pupil; ONE main catchlight consistent with the light, overlapping pupil/iris edge.
- Lashes grow out of the lid edge, curved, clumped, longer toward the outer corner; lower lashes shorter, sparse, outer 2/3 only.
- Brows: hairs point up/out at the inner start, sideways in the middle, down at the tail; no outline.

### A11. Hands, feet, boots
- Hands: mitten first; fingers as a curved group; in pockets = hidden hands + tension folds from the pocket; holding an umbrella = fist cylinder around the shaft.
- Feet (Proko): a sock/wedge in 4–5 lines; ankle is a ball, inner ankle higher than outer; arch on the inside; round heel.
- Boot = shaft cylinder (top opening = ellipse matching the eye level) + wedge foot + sole slab; sole edge follows the ground perspective;
  rounded toe cap; heel protrudes slightly back; boot top has zigzag folds of the trousers/coat hem above it.

### A12. Distant & crowd figures (TobySketchLoose, Karen Rice, Nina Volk, Paul Clark)
- **Eye-level rule**: if the viewer stands on the same ground, every standing adult's head sits ON the horizon line whatever the distance;
  only the feet move (lower = nearer, bigger).
- Shape: "carrot"/ice-cream cone — tiny head (≈⅛), shoulders the widest point, taper to the legs, legs split near the bottom with a gap,
  no feet; one leg shorter = walking.
- Overlap figures into groups; vary heights a little; soft edges except the focal figure.
- One colour accent (a red/yellow umbrella or coat); the rest neutral. Vertical broken reflections under each figure.
- Umbrella: dome (half ellipse) with a scalloped lower edge at the rib tips, shaft; from behind it hides the head; rim light on its top edge.

---

## B. Procedural recipe for p5.brush (what to build in code)

1. **Pose** — `pose = {H, x, groundY, view:'front'|'back'|'34'|'side', lean, shoulderTilt, hipTilt (opposite sign), weightLeg, stride, armL/armR angles, headTilt}`.
   Compute joints from the A1 tables (pit of neck, shoulders, elbows, wrists, hips, knees, ankles, head centre). Put the weight ankle under the neck pit.
2. **Mannequin shapes** — ribcage egg, pelvis bowl, neck cylinder (from behind the skull to the shoulder slope), limbs as tapered capsules
   (radius from the width table), head ellipse + jaw. Build ONE Path2D silhouette (union) = the figure mask.
3. **Silhouette check** — render the mask flat black at ~120 px tall and look at it before painting anything else (A6).
4. **Clothes** — garment outline polygons generated from the joints (coat: shoulders → flare to a wavy hem at knee/calf; raincoat with hood shell),
   then fold strokes from tension points by type (pipe below the belt/waist, drop from the shoulder blades, zigzag at elbows/boot tops,
   diaper under the hood). Hem = sum of S-waves aligned with the pipe folds, bent into an ellipse arc.
5. **Paint order** — (a) local-colour wash clipped to the mask (2–3 glazes, `fillBleed` low so edges stay crisp);
   (b) shadow shape per form from the light direction (cylinder: core shadow ~60% across, firm edge; sphere: soft), multiply;
   (c) fold valleys (tapered pressure splines, 2B/pen, dark) + ridges (mask-mode light, brighter on PVC);
   (d) **rim light** = mask minus (mask shifted toward the light by 2–5 px), slightly blurred, in the light colour, 'screen'/'lighter';
   (e) contact shadow + vertical wet reflection + splashes; (f) face/hair/hands details last, only where the camera can see them.
6. **Faces** — Loomis grid first (thirds, eye line at ½), paint plane shadows (A8), then features; hair as clumps of splines clipped to a hair mass
   that is bigger than the skull and overlaps the face (A9).
7. **Crowds** — carrot sprites, heads on the horizon line, scale by feet position (A12).
8. Always Read the rendered review image and compare against the checklist below; iterate.

## C. Checklist for our characters (night-rain manhwa)

- **Merey, back view in a yellow raincoat**: 7–7.5 H girl; hood shell 1.3× head with seam and rim; raincoat flares from the shoulders (drop folds)
  to a wavy hem above the knee; stiff PVC: 3–5 broad folds with specular streaks; sleeves with zigzag at the elbow; dark legs/tights, yellow boots
  (A11); contrapposto; rim light from the lamp on hood top and one shoulder; reflection below.
- **Sanzhar, backlit under a lamp**: 7.5–8 H male, inverted-triangle torso, long wool coat with soft pipe folds from the belt/waist to a wavy hem
  at mid-calf, hands in pockets (elbow triangles of negative space, tension folds from the pockets), head slightly down; dark interior,
  warm rim on crown/shoulders/coat edge, light pool and dry circle on the ground, no outline.
- **Two figures at the parapet (roof/finale)**: back views, different heights (he ≈ 1.1× her), slight overlap, heads on the horizon if the
  camera is at standing height; one yellow accent; vertical reflections.
- **Poster portrait (pencil)**: Loomis proportions (eyes at ½, thirds), neck from behind the jaw to a collar, plane shadows not outlines,
  bob hair as clumps with volume overlapping the cheeks, open eyes per A10.
- **Eyes close-ups**: A10 rules; same geometry across lid states.
- **Boots**: A11; the coat hem above the boot is a flared, wavy pipe-fold edge, never a rectangle.

Common failures seen in our earlier assets (and the rule that fixes them): helmet hair → A9; head floating without a neck → A3/A4;
box-shaped coat hem → A5 hems; stiff symmetric standing figure → A2; outlines everywhere → A7/A8 (shadow shapes); unreadable figure → A6.

## D. Working implementation
`manhwa-rain/paint/figure.js` (`window.FK`) implements part B: `FK.pose` (head-unit landmarks, contrapposto, plumb line),
`FK.mannequin` / `FK.silhouette`, garments (`FK.raincoat`, `FK.longCoat`, `FK.boots`, …), `FK.paintFigure` (light-direction shading,
fold valleys/ridges, PVC specular, rim light = form minus itself shifted AWAY from the light, contact shadow), `FK.reflect`,
`FK.crowdFigure` (head on the horizon). Demo: key `study_figures` in `paint/scenes/study_figures.js`;
result `references/study_figures.jpg`, before/after vs the first manhwa figures `references/before_after.jpg`.
Known weak spots to improve next: hands (still mittens), Sanzhar's hair/face mass, slightly regular hem lobes.

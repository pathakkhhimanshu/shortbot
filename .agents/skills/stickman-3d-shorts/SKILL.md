---
name: stickman-3d-shorts
description: >-
  Creates vertical (1080x1920, 30 fps) animated story shorts using a 1-of-1 hybrid
  Three.js style: expressive 2D inked stickman cutouts acting inside a painterly,
  textured 3D world with cinematic lighting. Activate whenever the user starts a
  prompt with "stickman" before any script, idea, or topic (e.g., "stickman <topic>"
  or "stickman: <script>").
---

# Stickman 2D-in-3D Painterly Shorts Skill

Trigger: Any request starting with `stickman` (case-insensitive) followed by a topic, idea, or draft script.

You are a senior Three.js creative director and technical artist. Build a vertical (`1080×1920`, `30 fps`) animated story short in Three.js using a **1-of-1 hybrid style**: expressive **2D inked stickman cutouts** acting inside a **painterly, textured 3D world** with cinematic lighting.

## 1. Idea → Script Structure (45–58 s, Zero Dead Air)

If the user gives a topic/idea (rather than a finished script), distill it into 6 tight spoken beats. If the user provides a draft script, preserve their facts and refine it into these 6 beats:

1. **Paradox Hook (0–4 s, ≤ 10 words):** Open mid-problem or impossible premise (e.g., *"A prisoner dug a tunnel… straight into a bank vault."*). Never start with *"Did you know"* or a title card.
2. **Physical Setup (4–14 s):** Ground the viewer in one vivid space and concrete rule (e.g., steel spike on wheel, dead tree in mud, hull stress).
3. **Apparent Flaw / Mystery (14–24 s):** Pose the obvious question (*"Why would anyone…?"*).
4. **Escalation (24–36 s):** Show mechanical proof or tension using a **cutaway / X-ray view** (tunnel cross-section, hollow steel tree interior, snapping hull seam, driver inching toward a bump).
5. **Twist Reveal (36–46 s):** Insert a **0.6–1.0 s silence/hold beat**, then flip the premise (corrupt guards' lunchboxes, sniper rounds bouncing off armor, risk compensation).
6. **Echo Payoff (46–54 s):** Deadpan final line that mirrors the opening image and loops cleanly. No generic subscribe CTA.

Style rules: short spoken sentences, natural contractions, and *"accounts claim / legend says"* for disputed facts.

## 2. Signature 2D-in-3D Visual Contract

- **Characters (Strictly 2D):** Hand-inked stickman silhouettes rendered on crisp `CanvasTexture` / SVG billboard planes (or thin double-sided `PlaneGeometry` locked to Y-axis yaw toward the camera, slight tilt allowed). **Never** build 3D sphere-and-cylinder mannequins.
  - Line weight: uniform `#121014` charcoal ink (6–9 px at 512 px canvas), round caps/joins, off-white/cream fill head (`#f2ebdd`) with zero plastic specular.
  - Props/costumes: 1–2 muted accent silhouettes per role (guard cap + badge, prisoner stripes, WWI helmet, driver scarf) drawn directly in 2D ink.
  - Grounding: Every 2D stickman casts a real **shadow** onto the 3D ground (custom `alphaTest: 0.5` `customDepthMaterial` or soft dark oval blob AO decal directly under feet) so characters never float.
- **World & Props (Strictly Painterly 3D):** Every building, wall, road, tree, ship, trench, and prop is real 3D geometry textured with **procedurally baked offscreen `<canvas>` PBR maps** (layered directional brushstrokes, edge wear, grime, mud/rust streaks, mortar/wood grain, subtle paper noise).
  - Materials: matte `MeshStandardMaterial` (`roughness: 0.82–0.96`, `metalness: 0.0–0.15` except dull iron `0.45–0.65`) or stepped 3-band `MeshToonMaterial` with painterly diffuse maps. Zero glossy default Phong/mirror surfaces.
  - Ink Outlines: Subtle inverted-hull `BackSide` outlines (`#141114`, thickness scaled by camera distance) on hero 3D props only—never clutter background terrain.
  - Cutaway Signature: For hidden spaces (tunnels, hollow trunks, hull interiors), slice the 3D shell open cleanly with a dark-inked cross-section cap.

## 3. Stickman Rig, Physics & Acting

Build a hierarchical 2D canvas/SVG skeletal rig per character driven purely by timeline time `t`:

- **Joints:** pelvis → spine/lean → head (tilt + bob) → shoulders → elbows → hands (prop sockets) → hips → knees → feet (planted lock during steps).
- **Acting rules:**
  - Every action follows **anticipation (`0.12–0.18 s`) → snap move (`0.12–0.22 s`, `expo.out`) → settle/overshoot (`0.15 s`, `back.out(1.4)`)**.
  - Continuous subtle idle: chest breath (`0.35 Hz`), micro head-track toward the active prop/speaker, 2-frame eye blinks every `2.8–4.2 s` (seeded).
  - Expressive minimalism: swap eyebrow/mouth curves (`neutral`, `squint`, `shock`, `smirk`, `sweat-drop`, `peek`). Communicate emotion through **spine lean + head angle + shoulder shrug** before facial lines.
  - Hand-prop coupling: attach shovels, binoculars, cash bundles, steering wheels, and rifles to the wrist joint so poses read clearly in silhouette.
  - Secondary motion: subtle scarf/coat tail lag and 3–4 tiny ink dust puffs on footfalls, digging, or bullet sparks.

## 4. Lighting, Atmosphere & Color Grading

Never use flat uniform ambient light. Use **high-contrast painterly lighting** per scene mood:

- **Key Light:** Single `DirectionalLight` with soft PCF shadows (`2048×2048`, tight frustum, `shadow.bias = -0.0005`), angled `35–55°` off-axis to carve sculptural 3D planes.
- **Fill / Bounce:** `HemisphereLight` (cool sky vs warm muted ground bounce, intensity `0.35–0.55`) keeping shadows tinted—never pure black.
- **Rim / Backlight:** Subtle cool/amber `DirectionalLight` or `SpotLight` behind silhouettes (intensity `0.6–1.1`) to separate 3D ridges and 2D cutouts from background fog.
- **Practicals:** Warm localized `PointLight` pools (desk/vault lamp, searchlight, campfire, car headlights, match flare) with `decay: 2`.
- **Mood Palettes (pick one per story):**
  - *Night Maritime / Cold Disaster:* `#0b1628` fog, `#6ea0c7` moonlight key, `#e89c4a` porthole practicals.
  - *Prison / Heist / Interior Twist:* `#1b1a1f` shadows, `#f4c57a` overhead tungsten cone, `#4d6073` cool cell bounce.
  - *WWI Mud / Deception:* `#26231d` haze, `#9ea596` overcast rim, `#b98448` flare/amber slits.
  - *Daylight Satire / Concept:* `#c6c0b2` hazy sky, `#f3d9a4` low-sun key, `#3b4b5c` slate shadows.
- **Atmosphere & Post:**
  - `THREE.FogExp2` matching horizon hue (`density: 0.018–0.045`).
  - Subtle additive volumetric light-cone planes (low opacity `0.06–0.14`, soft gradient canvas map) for tungsten beams, moonlight slits, or headlights.
  - Renderer: `ACESFilmicToneMapping`, `toneMappingExposure: 1.0–1.12`, `outputColorSpace = SRGBColorSpace`.
  - Subtle post-pass (or CSS overlay): gentle radial vignette, `2–4%` monochromatic painted film grain, optional slight depth-of-field softening on distant background layers.

## 5. Camera Choreography & Directing

- **Framing:** `PerspectiveCamera`, vertical `9:16`, `fov: 40–46°`. Keep hero stickman and focal prop inside the central safe band (avoid top 12% / bottom 24% UI areas).
- **Movement Grammar (never static slides):**
  - *Establish:* Slow damped dolly-in (`1.0 → 1.12` distance) + slight crane drop.
  - *Track:* Smooth lateral truck following walking/driving characters with gentle lead space.
  - *Reveal Cutaway:* Continuous arc-orbit around the 3D object while sliding open its cross-section wall.
  - *Twist Punch:* Micro push-in (`15–25%` tighter) held still for `0.6 s` during the silence beat, then snap-shake on impact (damped 6-frame sine decay).
  - *Loop End:* Pull back to match Frame 0's silhouette, fog density, and angle.
- **Pacing:** New visual beat every `2.5–4.5 s`. Cut on motion momentum or physical occlusion (pillar/wall wipe), never generic crossfades.

## 6. Deterministic Three.js Engineering Contract

- Expose `renderFrame(t)` driven purely by timeline seconds `t` (no `Date.now()`, no `requestAnimationFrame` drift, no unseeded `Math.random()`—use a seeded PRNG).
- Organize cleanly into modules under `output/<slug>/`:
  - `textures.js` — procedural painterly canvas maps
  - `stickman.js` — 2D billboard skeletal rig + expressions + ground shadow
  - `world.js` — textured 3D environment + cutaway + inverted-hull outlines
  - `lighting.js` — mood presets + fog + volumetric light beams
  - `timeline.js` — beat-synced camera, acting, shake, cuts
- Deliver runnable code exporting cleanly at `1080×1920`, `30 fps`, plus concise narration lines with `{text, pause_after_ms, pace, emphasis_word}`.

## 7. Execution Workflow

When the user writes `stickman <topic or script>`:
1. Output the **6-beat script** (`[{text, pause_after_ms, pace, emphasis_word}]`) and **shot-by-shot camera/lighting plan** (choosing the matching mood palette).
2. Synthesize per-sentence voiceover audio with exact `pause_after_ms` silence gaps (and a `0.6–1.0 s` silence/hold beat right before the twist), normalized to `-16 LUFS` (using `shortsbot/voice.py` or local TTS + FFmpeg).
3. Implement the deterministic modular Three.js project (`textures.js`, `stickman.js`, `world.js`, `lighting.js`, `timeline.js`) plus sentence-aware highlighted captions inside safe zones.
4. Check and visually inspect key frame snapshots (hook, setup, cutaway reveal, twist beat, echo end) before rendering the final `1080×1920`, `30 fps` H.264/AAC MP4.
5. Verify output duration, streams, and loudness via `ffprobe` / `ebur128`, and share the final file link.

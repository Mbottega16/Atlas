# Handoff for Claude — Build a DYNAMIC owl character for the Atlas HIBP reel

Paste everything below the line into Claude. The asset package sits next to this file
(character sheets, voice audio, timings, script) in the folder "Atlas Owl Handoff".

---

## The job

Build the Have I Been Pwned review reel for Atlas AI Drops (@atlas.aidrops) around a
**real, rigged, continuously animated 3D owl character** — not sprites, not still
images. Deliver one finished MP4 (1080×1920, ~65 seconds). Do NOT post, publish,
schedule, or upload anything. Finished file only, awaiting my verdict.

## Why you're getting this (read carefully — do not repeat these failures)

Three versions were already built from 2D cut-outs of the character sheets and I
rejected all of them:

- v1: still poses pasted on background panels.
- v2: still cut-outs with position/rotation expressions — bobbing and shaking.
- v3: still cut-outs with three painted beak states swapped per frame from the
  audio envelope — genuine mouthing, but the character itself still doesn't move.

Shaking, bobbing, or frame-swapping a flat image is NOT movement. The character
must be a 3D model whose head, jaw, wings, and body actually articulate, with
smooth continuous motion. If your plan involves animating PNG cut-outs in FFmpeg,
stop and rethink — that is exactly what failed.

## The reference standard

@visualizemy_'s reel (instagram.com/reel/DgLKy4hTAGZ) — "low poly videos with
Claude, no Blender." That raccoon is a real low-poly 3D model (~300 triangles,
64-pixel textures, flat shading) animated in code: a new pose on every sentence,
the mouth open in talking shots, subtle vertex-snap wobble, rendered tiny
(270×480) with no smoothing for the PS1 crunch. Match that approach and that look.
My owls must additionally mouth the words (jaw synced to the voice), which the
reference doesn't even do.

## The characters (design sheets in `character/`)

- **Atlas** (the host): teal low-poly owl, cream belly, big amber eyes, orange
  beak, brown satchel across the body. Sheets: two pose sheets (wave,
  point-present, holding a gold star, thumbs up, unimpressed, thinking,
  surprised) and one action sheet (typing on a laptop, holding a magnifying
  glass, holding a gold padlock, holding a phone showing an alert).
- **Sidekick**: smaller rusty-orange owl, mint-green eyes, black headphones.
  Sheets: one pose sheet (questioning, shocked, laughing, skeptical) and one
  action sheet (looking through a brass spyglass, typing worriedly, buried in an
  overflowing folder of papers).

Model both as low-poly 3D characters in that style (~300 triangles each, flat
shading, chunky 64-pixel-style textures, snapped vertices). Keep them recognisably
the same owls as the sheets: colours, satchel, headphones, proportions.

## The rig and animation system (the actual point of this job)

Each owl needs articulated joints, animated with smooth curves/keyframes:

- **Jaw/beak**: opens and closes, driven by the amplitude envelope of the voice
  track (extract per-frame RMS from the final mixed audio; loud = wide open,
  quiet = nearly closed, pauses = closed). This is the lip-sync.
- **Head**: pitch, yaw, roll — nods on emphasis, tilts when thinking/questioning,
  turns toward the other owl when listening, snaps around on the shocked beat.
- **Wings/arms**: shoulder + elbow — wave, point-present, hold props (laptop,
  magnifying glass, spyglass, padlock, phone, folder, gold star), shrug, slump.
  Prop actions must read clearly: typing = both wing-tips tapping the laptop in
  rhythm; magnifier = wing raises it to the eye and sweeps; padlock = held up
  toward camera.
- **Body**: lean, bounce, slump (the unimpressed/catch beat), celebratory hop on
  the score reveal. Plus a low-level idle (breathing, small weight shifts) so the
  character is never a frozen statue between gestures.
- **Pose per sentence**: hard-change the pose/expression on every sentence cut,
  like the reference. Gestures continue through the line; don't freeze after the
  cut.

Rendering: PS1 style — internal render at low resolution (270×480 or similar),
nearest-neighbour upscale, vertex snapping for the wobble, flat shading, no
anti-aliasing/smoothing. Three.js in a page captured frame-by-frame is a proven
route for this; any code-driven 3D pipeline that produces the same articulated
result is acceptable. Blender is not required and hand-modelling in a GUI is not
the point — build the owls from code (primitives/extrusions merged into chunky
low-poly meshes are fine if they match the sheets).

## The reel (script and audio are FINAL — reuse exactly)

Voice audio is already recorded (ElevenLabs) in `audio/`: 8 MP3 segments +
`timings.json` with the segment boundaries. **Do not re-record, re-generate, or
re-time the audio, and do not change a word of the script** (`script.md`).
Zero new TTS.

| # | Speaker | Line (short form) | Required action / pose |
|---|---------|-------------------|------------------------|
| 01 | Atlas | "Type your email into this site — and it tells you if hackers already have your password." | Surprised hook; sidekick snaps to shocked |
| 02 | Sidekick | "Wait — MY password?!" | Shocked, head snap to Atlas |
| 03 | Atlas | "It's Have I Been Pwned, built by Troy Hunt. A thousand-plus real breaches, seventeen billion leaked accounts — one free search." | Presenting; magnifying glass sweep on "one free search" |
| 04 | Atlas | "One: type your email, and it lists every breach it appeared in…" | Typing on the laptop, wing-tips tapping |
| 05 | Sidekick | "Okay — but the password check?" | Questioning, head tilt |
| 06 | Atlas | "Two: it checks passwords without ever seeing yours… Three: sign up free, and it emails you when you land in a new breach." | Padlock held up for "Two"; phone alert raised for "Three" |
| 07 | Atlas | "For anyone with an email — so, everyone… The catch: it only knows breaches that have surfaced." | Unimpressed slump on "the catch"; sidekick buried in the paper folder |
| 08 | Atlas | "Have I Been Pwned — eight out of ten… It's in Atlas — link in bio." | Holding up the gold star, celebratory bounce |

Assembly rules (these are settled — keep them):

- 1080×1920 vertical. Minecraft-parkour background footage (the build's existing
  asset, 300s offset) with the real haveibeenpwned.com screenshots centre stage.
- Atlas lower-left, sidekick lower-right, standing in the scene — **no border,
  panel, or box behind either owl**.
- Dialogue in a Pokémon-style box: cream fill, double dark border, Press Start
  2P pixel font, text typing on in sync with the voice, per-speaker name tab
  (teal ATLAS / orange SIDEKICK), blinking ▼ when the line completes.
- Series CTA end card at the end, unchanged.
- Captions/labels for the screenshots keep the existing series style.

## Acceptance tests (run these on the RENDERED video before calling it done)

1. **Mouth**: extract a frame on a loud word and a frame in a pause inside the
   same segment — jaw clearly open vs clearly closed, matching the audio at
   those timestamps.
2. **Real motion**: extract frames 0.25s apart mid-sentence in three different
   segments — head and/or wing positions must differ smoothly (articulation),
   not just the jaw and not a whole-sprite shift.
3. **No statue**: no 0.5s stretch while someone is speaking where only the
   background moves.
4. **Pose per sentence**: the pose/expression visibly changes at every sentence
   cut, and each table row's prop action is recognisable in its segment.
5. Specs: 1080×1920, ~65s, H.264 + AAC, plays clean end to end.

If a test fails, fix the animation — don't argue the test. Report the deliverable
path, how the rig and lip-sync were built, and your frame-check results,
including any approximation you had to make.

# Owl review reels (Atlas AI Drops)

Repeatable format and new-reel brief: [Atlas AI Drops reel playbook](../../plans/ai-drops-reel-playbook.md). It defines the story spine, visual grammar, factual asset brief, and hand/prop direction for future apps.

Code-built, rigged low-poly 3D owls (Three.js) in a 3D set built for each app, filmed with a new camera shot on every beat, captured frame by frame.
**Nothing here has been posted; every video awaits the owner's verdict.**

| Reel | Video | Notes |
|---|---|---|
| #6 Bitwarden | `out/atlas-bitwarden-owl-reel-v5.mp4` | locked models, `ref` look; **stand-in voices** |
| #4 Have I Been Pwned | `out/atlas-hibp-owl-reel-v11.mp4` | locked models, `ref` look |
| #5 VirusTotal | `out/atlas-virustotal-owl-reel-v9.mp4` | locked models, `ref` look; stand-in voice |

**The owl models are locked** (2026-11-29): read [../owls/OWL-MODEL.md](../owls/OWL-MODEL.md) and run `node src/model.mjs check` after any edit. Render deliveries with `LOOK=ref`; captions stay as bubbles.
HIBP `-v10` and Bitwarden `-v4` cut off the padlock; use `-v11` and `-v5`.
The un-suffixed `out/atlas-hibp-owl-reel.mp4` was overwritten by mistake on 2026-11-27; the closest copy is `-v2`. The renderer refuses to overwrite a video unless `FORCE=1`.

**New reels follow [FORMULA.md](FORMULA.md)** (cast Atlas + Pip, 8 parts, fixed CTA). `reels/bitwarden/reel.js` is the template.

## Engine (`src/`)
- `formula.js`: `episode()` turns a short per-app description into the full reel (dialogue, beats, camera, graphics, finger-count gestures).
- `hand-poses.js`: named hand shapes (relaxed, open, point, one, two, three, fist, thumbsUp, grip, pinch, present, claw, wave, type).
- `owl.js`: models, painted faces (eyes, lids, brows drawn into the head so they stay flush at any angle), skinned wings (shoulder, elbow and wrist bones, feather fringe) with three two-jointed feather-fingers and a thumb, jaw, props. Render size `RES` = 360x640, upscaled x3.
- `hand-poses.js`: named, reusable finger shapes (`relaxed`, `open`, `present`, `point`, `pinch`, `grip`, `type`, `fist`, `thumbsUp`, `wave`).
- `anim.js`: poses (`ATLAS`, `SIDE`), lip-sync (jaw one frame ahead of the sound), idle, random blinks, listener tracking and reactions, wing paths that arc on cuts, purposeful hand shapes and point targets.
- `sets.js`: one 3D set per app (`hibp` breach vault, `virustotal` scan lab). Add a function here for each new app.
- `camera.js`: shot types: `wide two side3q high full mcu close dutch low ots orbit push`, with `:atlas` or `:side`. The default camera is `steady`, after the reference raccoon (`reference/visualizemy-raccoon/README.md`):
  - The speaker is framed full-body and centred, with a two-shot only while both owls are trading lines.
  - Push-ins and close-ups are kept for emphasis.
  - There is at most one cut every 3 s unless the speaker changes.
  - `camera: 'dynamic'` in a reel brings back one angle per beat.
  - Placement: a shot names only who is in it, the angle and the size. `solveShot` puts the tallest head under the graphics (or the top safe line) with headroom, fits every owl in the 9:16 width, and gives a single owl lead room. There's no lens shift. On a cut the camera lands straight in the framing the new graphics need; inside a shot it dollies to make room.
- `overlay.js`: the on-screen graphics kit: `headline` (kinetic words, marker highlight), `browser` and `phone` mockups with hand-drawn circles/underlines/highlights on the real UI, `zoom` cut-outs (with a typing demo), `count` (numbers counting up), `numeral`, `chips`, `stamp`, `tape`, `tags`, `note` (handwriting), `label`, `hash` (HIBP's k-anonymity diagram), `score`, `lockup`, `end`. Fonts: Anton, Space Mono, Caveat (`@fontsource`). A dark fade sits behind graphics; the camera frames the owls below whatever is on screen.
- `comp.js`: layout: 3D frame, the overlay, Instagram-style captions (white bubbles for Atlas, orange for the sidekick).
- `mobile-shots.mjs`: phone-size screenshots for the phone mockups. Measure callout rectangles on the real screenshot (the README's QA step does not catch a misplaced circle).
- `render.mjs`: `node src/render.mjs R full|stills 3.0,15.2|probes|hands|body|clip 23.6,4.6` (`body` = turnaround, pose and wingtip template sheets; `clip` = a short look test in `out/R/clips/`, never a delivery) (Chrome; run outside the sandbox). Pose data is cached until the code or timing changes.
  - `LOOK=ref` (the reference raccoon's exact look: 270×480, snapping, 4×4 Bayer dither, light scanlines), `LOOK=ps1` (default: 360×640 with PS1 vertex snapping), `LOOK=clean` (540×960, no snapping, anti-aliased) or `LOOK=hd` (1080×1920, no snapping, anti-aliased).
  - `BLUR=4` adds motion blur: 4 sub-frames over half a frame (a 180° shutter), never across a cut.
- `qa.py`: `.venv/bin/python src/qa.py R`. Writes `out/R/qa/report.txt` and picture sheets.

Per reel, in `reels/<name>/`: `reel.js` (`set`, `theme`, `images`, dialogue `lines`, `events` for set and prop moments, beats `[cue, atlasPose, sidekickPose, note, shot, handCues?]`, `overlay` items), `shots.mjs`, plus `script.md` + `voice.json` for new reels. A hand cue is a shape name or `{ shape: 'point', aim: [x, y, z] }` in owl-local scene coordinates. Pose functions own the motion/contact timing; beat cues choose the intentional hand shape/target.
Cues are spoken phrases (first match after the previous item), seconds, or `{ seg: n }`. Overlay items stay until the next item in the same `slot`; `type: 'clear'` empties a slot and gives the frame back to the owls.
App-specific poses live in `anim.js` (HIBP: `mailUp noPeek hashBlocks hashFly`; VirusTotal: `linkUp fileToss leakCopies hugDoc badgeFlip`; Bitwarden: `keyUp keyFan rollDice forgetful`) with their props in `owl.js`.

## Build (`R` = reel name)
1. Voice: `.venv/bin/python src/tts.py R` (stand-in), or put real `.mp3` files named like the `voice.json` segments in `media/R/`.
2. `python3 src/timings.py R`, `python3 src/audio.py R`, `.venv/bin/python src/words.py R`. HIBP: skip `timings.py` (its timing is final).
3. `node reels/R/shots.mjs` for the screenshots, and `media/logo.png` (copy of `projects/atlas/logo.png`).
4. `node src/render.mjs R full`, then `.venv/bin/python src/qa.py R`. Use `SUFFIX=-v3` to keep an earlier file.

`media/`, `out/` and `.venv/` are gitignored. The end card and label style were rebuilt here: the earlier series files (Shodan, Maltego, Wayback) were not on this Mac.

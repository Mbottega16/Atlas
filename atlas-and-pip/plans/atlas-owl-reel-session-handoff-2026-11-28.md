> **Updated 2026-11-29: the notes below are history.** The owner approved the bodies, chose the `ref` look and bubble captions, and the models are locked (`../assets/owls/OWL-MODEL.md`).
> Current videos: HIBP `-v11`, VirusTotal `-v9`, Bitwarden `-v5`, all awaiting the owner's verdict. Nothing has been posted. Skits 2-5 still have voices only.

You're continuing the Atlas AI Drops owl reels. Engine and reels: `projects/atlas/assets/hibp-owl-reel/` (read its `README.md` and `FORMULA.md` first, then `reference/visualizemy-raccoon/README.md`).

**What this is.** 1080×1920 review reels, about 55–65 s each. Two code-built, rigged low-poly Three.js owls do the talking: Atlas (teal host) and Pip (rusty-orange sidekick with headphones). Each frame is rendered in headless Chrome. There are three reels: `hibp`, `virustotal` and `bitwarden`.

**Hard rules**
- Never post, publish, schedule or upload anything.
- Never change HIBP's script words; its audio and timing are final.
- Never overwrite a finished video. Use a new `SUFFIX`; the renderer refuses an existing file without `FORCE=1`.
- Show any body change as template sheets first (`node src/render.mjs bitwarden body` → `out/bitwarden/body-1..4.jpg`), and re-render videos only after the owner approves.
- Don't commit unless asked.
- Chrome renders need to run outside the sandbox.
- The owner doesn't code: reply in plain words, short, with the result first.

**The style target.** The owls were modelled on @visualizemy_'s raccoon reel, "How to make low poly videos with Claude" (instagram.com/reel/DgLKy4hTAGZ, guide at visualizemy.com/videos/low-poly). The owner says its movement and pacing are exactly what they want. Their video, engine and skill are downloaded to `reference/visualizemy-raccoon/download/`; use them for study only and never run their scripts. The measured rules are in `reference/visualizemy-raccoon/README.md`:
- each pose snaps in over 0.22 s with a small overshoot, then holds
- a new pose on every sentence, hit on the stressed word
- only breath, a slow head roll and nods on stressed words between poses
- a quiet, frontal camera centred on the presenter with few cuts

**Done this session (2026-11-28), not yet approved or rendered as full videos**
1. **Body pass 2** (`src/owl.js`, `src/anim.js`):
   - Atlas's satchel is removed; Pip keeps the headphones.
   - Happier faces: calm arched brows and "smiling" lower lids drawn in the body's light colour.
   - The feather-fingers are bigger, have three segments and bend in one smooth curve. They share the wing's colour and taper to points. The thumb is a small alula.
   - Two fixed primaries at the wrist bridge the arm feathers and the fingers.
   - When typing, the wing feathers fold along the arm (`tuck`), the palms face down and the fingertips tap.
   - Sheets: `out/bitwarden/body-1..4.jpg`.
2. **Framing solver** (`src/camera.js` `solveShot`):
   - Heads sit under the graphics with headroom, owls fit the width, and there's no lens shift.
   - On a cut, the camera lands straight in the settled framing.
   - Before/after: `out/bitwarden/framing-compare/`.
3. **Pacing from the reference**:
   - `snapIn` 0.22 s pose changes, with 2-frame smoothing (was 6).
   - Sentence accents (`accentPose`): a new pose per sentence, on its stressed word. Wings that hold props or type are left alone.
   - Stressed-word nods only; calmer idle.
   - Steady camera by default: speaker full-body and centred (`full:` shot), a two-shot only while both owls trade lines, at most one cut every 3 s. `camera: 'dynamic'` in a reel brings back the old style.
   - Bitwarden measures: held frames 40% (was 14%), 16 shots (was 22), speaker's face on screen and clear of graphics in 100% of speaking frames in all three reels.
4. **Render looks** (`LOOK=ref|ps1|clean|hd`, `BLUR=4`; all render at about the same speed):
   - `ref` is the raccoon's exact look: 270×480 ×4, Bayer dither, scanlines.
   - Clip mode: `node src/render.mjs <reel> clip <start>,<secs>` → `out/<reel>/clips/`.
   - Comparisons: `clips/look-compare.mp4` (2×2: now / now + blur / clean + blur / HD + blur) and `clips/pacing-compare.mp4` (old video / new pacing / new pacing in the `ref` look).

Backups of the files before each change are in `out/` (`*.before-happy-face.js`, `*.before-framing.js`, `*.before-pacing.js`).

**Waiting on the owner**
- (a) Approve the body sheets.
- (b) Pick a look: ps1, ps1 + blur, clean, hd, or ref.
- (c) Keep the Instagram-style phrase-bubble captions, or switch to the reference's one-big-word-at-a-time captions (not built yet).
- (d) Confirm the sidekick's name "Pip".

**Next, after approval**
1. Re-render with the chosen look, e.g. `SUFFIX=-v9 LOOK=… node src/render.mjs hibp full`. The new suffixes are HIBP `-v9`, VirusTotal `-v8` and Bitwarden `-v3`.
2. Run `.venv/bin/python src/qa.py <reel>` with the same `SUFFIX` for each reel. The bar is in `FORMULA.md`: loud frames with the mouth open ≥95%, no pose or shot under 80% in section 1b, no statue windows.
3. Look at the frames, not only the numbers. Report the file paths and the QA results.

The previous deliveries are Bitwarden `-v2`, HIBP `-v8` and VirusTotal `-v7`.

**Known items**
- A held prop (the padlock) can poke past the frame edge, because the framing silhouette ignores props.
- Bitwarden's `noPeek` pose covers Atlas's eyes on purpose: it's the "no peeking" gag.
- The owner's earlier wishes: app-specific moves and props, and varied graphics (not templated boxes).
- The owner also asked what extra help would improve results. The answer given was:
  - reference clips
  - timestamped notes
  - the final ElevenLabs voices
  - optionally moving to Blender

  The owner then pointed to the raccoon reel as the reference.

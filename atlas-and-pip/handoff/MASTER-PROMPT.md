# MASTER PROMPT — Atlas owl video (paste to Claude, fill only the [brackets])

This is the word-for-word starting prompt for every Atlas AI Drops owl video.
It follows the Atlas Owl Video Method (METHOD.md, same folder): same model, same
stack, same prompt — only the bracketed content changes per video. When a video
teaches us something, edit the lesson into this file, not into a one-off prompt.

---

Build the next Atlas AI Drops owl reel with the existing rigged owl generator in
this project. Do not rebuild the generator, the characters, or the render style —
reuse them exactly as they are.

**The video**
- App under review: [APP NAME]
- What it actually does (facts only, from the Atlas entry): [ONE OR TWO SENTENCES]
- The verdict in one line: [VERDICT]
- Hook (first 3 seconds, spoken): [HOOK LINE]
- Prop for this video (one, matched to what the app does): [PROP]
- Length: about 60 seconds; finished reel 1080×1920; owls rendered PS1-style at 270×480, no smoothing

**Script** — write it as a beat table first and show me the table before any code:
time · who speaks (Atlas owl / sidekick) · the line · what moves · why the beat exists.
Dialogue goes in the Pokémon-style typewriter box. The owls stay cut out in their
corner, no panel behind them. Every line must fit the box at phone size.

**Locked rules**
- Lip-sync from the audio envelope of the ElevenLabs voice track I provide —
  the mouth follows the audio, never a fixed loop.
- Jaw, head, and wing articulation on emphasis beats. No sprite animation,
  no cut-out sliding, no still-image pans anywhere in the video.
- Banned: smooth HD rendering, smoothing/antialiasing on the owls, stock footage,
  invented app features, any claim about the app that isn't in its Atlas entry.

**Before you show me the video, check your own work**
1. A contact sheet: one still from the middle of every beat.
2. A frame strip across every transition (0.3s before to 0.3s after).
3. Confirm word-for-word that the mouth moves on every spoken word.
Report what you checked. If something fails, fix that one thing and re-check it —
don't rebuild the whole video.

**Deliverables**
- The MP4.
- A `recipe.md` in the same folder: this prompt exactly as used (brackets filled),
  the model and effort setting, the script table, the ElevenLabs voice ID, and
  one line on anything you had to fix. This recipe is how the next video starts.

---

## Recipe archive (fill after each finished video)

| Video | App | Recipe folder | One-shot? | What the fix was |
|---|---|---|---|---|
| HIBP (reference entry) | Have I Been Pwned | projects/atlas/assets/hibp-owl-reel/ | No | Generator built; mouth sync proven 164/164 words |

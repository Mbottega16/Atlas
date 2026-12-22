# New reel manifest template

Copy the app-specific structure from `hibp/reel.js` or `virustotal/reel.js` into a new `reels/<slug>/reel.js`, then follow [the Atlas AI Drops reel playbook](../../../../plans/ai-drops-reel-playbook.md) and fill its new-reel brief first.

Every manifest provides `set`, `theme`, `images`, `lines`, `events`, `beats`, `overlay`, `buzz`, `sparkle`, and `motion`. Keep beat cues in spoken-word order so changed voice timings resolve correctly. A beat is `[cue, atlasPose, sidekickPose, note, cameraShot, handCues?]`; `handCues` maps each owl's `L` and `R` limb to a named hand shape or `{ shape, aim: [x, y, z] }`.

Use fresh script words, screenshots, timing, scene, props, and overlay compositions for each app. Reuse the series spine and character rig.

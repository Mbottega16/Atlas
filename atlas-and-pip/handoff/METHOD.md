# The Atlas Owl Video Method — the consistent way, every time

Source: @hegetfunds' reel (Nov 7, 2026) on prompt-motion.com, adopted Nov 28, 2026.
The reel's point, verified against the site and three independent write-ups:
people see a great AI animation, try to copy it with a fresh prompt, and get a worse
result — because the quality was in the exact prompt, the model, and the stack, not
in the idea. Prompt Motion (prompt-motion.com) is a gallery of 230+ Claude-made
motion videos where every entry shows the video, the model, and the word-for-word
prompt that made it. Nobody there prompts from scratch.

## The rule

**Never prompt an owl video from scratch.** Every Atlas owl video starts from the
last proven one: same model, same stack, same master prompt. Only the content
variables change — the app, the hook, the script, the prop. If a video comes out
bad, the fix goes back into the master prompt, so the next video inherits it.

Copy the *structure* of a winning prompt, not just its words. The structure that
keeps showing up in the pieces that look like studio work:

1. **A beat map** — a table: time · what's on screen · what moves · why the beat exists. If a beat has no "why," it gets cut.
2. **A shared-object chain** — one thing that never cuts and carries every scene (for Atlas: the owls and the dialogue box never leave; the prop and the app card change around them).
3. **A banned list** — what must never appear, written into the prompt (for Atlas: no sprite/cut-out animation, no smooth HD render, no panel behind the owls, no un-synced mouth).

## The locked stack (do not re-decide per video)

- **Generator:** Claude's rigged low-poly 3D owl generator (Three.js), in the Mac's
  My-Brain/projects/atlas/assets/ — proven on the Have I Been Pwned reel
  (164/164 words lip-synced, 22 dialogue pages, 25 beats).
- **Characters:** teal Atlas owl + rusty-orange sidekick (mint-green eyes, black
  headphones), ~300–600 tris each, jaw/head/wing rig, audio-envelope lip-sync.
- **Render:** owls rendered PS1-style at 270×480, no smoothing, set into the finished 1080×1920 reel. Owls cut out, no panel, corner placement.
- **Voice:** ElevenLabs (the Atlas voice), same voice ID every video.
- **Dialogue:** Pokémon-style typewriter box; script written as beats first, audio second.
- **Props:** one prop per video, matched to what the app does.

## The workflow (7 steps, same order every time)

1. **Pick the app** from the Atlas library. Pull its facts (what it does, who it's for, the one thing worth warning about). No invented features.
2. **Fill the master prompt** (MASTER-PROMPT.md next to this file): only the bracketed slots change — app, one-line verdict, hook, beat script, prop.
3. **Plan before build.** Claude returns: the beat table, the asset list (every screen/logo/prop and where it comes from), and one still per idea if the format changes. No code before the beat table looks right.
4. **Voice first.** Generate the ElevenLabs audio; the animation syncs to it, never the other way round.
5. **Build + self-check.** Claude renders, then checks its own output before showing it: a contact sheet of one still from the middle of every beat, and a frame-strip across each transition. Fix one thing at a time, naming the second and what should happen instead ("at 0:18 the mouth stops for two words" — not "make it smoother").
6. **Acceptance tests** (the ten from the handoff + follow-up — all must pass): mouth moves with the audio envelope · head/wing articulation visible · no sprite or cut-out motion anywhere · PS1 render with no smoothing · dialogue typewriter pace readable at phone size · silhouette check · mouth readable at phone size · no wings through the body · poly counts reported · QA report saved with the render.
7. **Archive the recipe.** The finished video is saved with its exact prompt, model, settings, script, and voice ID in a `recipe.md` beside the MP4. That folder is Atlas's own prompt gallery — the next video starts by copying the best-performing recipe, not from memory.

## Posting gate (unchanged)

Nothing posts without Michael's yes. Atlas stays free through Dec 31, 2026 — content and audience only.

## What this replaces

Rin's 2D owl attempts (v1–v3, rejected — the owls didn't really move) stay closed.
One-off prompts for owl videos are done. If the generator or voice ever changes,
it changes here, in the locked stack, once — not per video.

# Atlas AI Drops — repeatable app review reel playbook

This is the creative and production source of truth for future app review reels. Keep the owl design, low-poly 3D render, Instagram-style word captions, and app-specific 3D sets. Keep each app visually distinct through its own props, evidence, camera choices, and graphic compositions.

## Episode spine

Build each reel around this sequence. Let the approved script and recorded audio set the exact runtime; the sequence is a structure, not a fixed number of seconds.

1. **Hook:** name a familiar problem and show its consequence. Begin with a readable owl reaction and a concrete visual clue.
2. **Identity and trust:** name the app and establish who made it or why its evidence matters.
3. **Show the workflow:** demonstrate the main action on a real app screen. The owl's hand reaches, touches, types, scans, or points at a defined target.
4. **Show the next useful capability:** use a different prop or app state, with a new camera composition.
5. **Audience and cost:** say who can use it and what is free or paid, with the relevant limitation stated plainly.
6. **The catch:** make the real caveat visible. Change expression and body posture; use the sidekick for a reaction when useful.
7. **Verdict and CTA:** give the score and one reason, then the Atlas link-in-bio / app submission CTA. Keep the series end card.

Every spoken sentence gets a visible pose or expression change. A pose continues to act through its sentence; idle breathing alone does not count as the action. The listener tracks the speaker and gives small reactions.

## Visual grammar

- **One app, one set:** build a small, legible 3D environment from the app's real purpose. Reuse the owl models and lighting language; replace the set dressing and interaction props for each app.
- **Evidence stays real:** use current screenshots from the real app or site. A graphic can crop, magnify, annotate, or reframe evidence, but must not invent interface text or results.
- **Vary the evidence composition:** choose among a browser view, phone view, cropped detail, zoom, count, large numeral, handwritten note, label, chips, score, or headline. Change scale, crop, angle, and placement to fit the evidence. Avoid repeating one centered, same-size window-card treatment.
- **Camera serves the action:** choose a wide two-shot for context, an over-shoulder for a workflow, a close-up for a hand or result, and a low / Dutch / orbit shot only when it adds emphasis. Change framing at meaningful sentence or evidence changes, not on every syllable.
- **Keep the owls in the scene:** props and gestures belong to the 3D set. Captions remain Instagram-style bubbles. Do not put an owl on a panel or box.
- **Keep the frame readable:** one primary claim or evidence item at a time; leave the caption and owl silhouettes clear. Treat the recurring score and CTA as series anchors, while varying the app-specific material above them.

## Hand and prop direction

The rig has four independently bending, feather-covered fingers and an opposing articulated thumb. Feather blades and vanes use each owl's plumage colors; avoid bare white joint geometry. Hand shapes are anatomical (index to little finger) and mirrored around each wing's thumb. Use the named shapes in `assets/hibp-owl-reel/src/hand-poses.js`: `relaxed`, `open`, `present`, `point`, `pinch`, `grip`, `type`, `fist`, `thumbsUp`, and `wave`.

For every meaningful hand action, specify:

- **Actor and hand:** Atlas or sidekick; left or right.
- **Action and shape:** for example, reach + open, contact + grip, tap + type, release + open.
- **Target:** name the prop or point to an owl-local 3D coordinate. A point without a target is an expressive pose, not a directed action.
- **Timing:** approach, contact, hold, and release should be visible in the pose animation. A held object must meet the palm; a typing hand must reach the keys and finger taps should alternate.
- **Camera proof:** frame the contact so viewers can tell what the hand is doing.

The reel manifest's optional sixth beat field carries hand cues. Example:

```js
['Tap the result', 'report', 'intrigued', '03 result', 'mcu:atlas', {
  atlas: {
    R: { shape: 'point', aim: [0.6, 4.4, 4.7] },
    L: 'relaxed',
  },
  side: { L: 'open', R: 'relaxed' },
}]
```

`aim` is an `[x, y, z]` target in that owl's local 3D coordinates. Use it for real props or scene targets. For overlay-only UI, stage a matching 3D screen/prop or use a clear open-palm presentation toward camera; don't imply that screen-space graphics share the 3D coordinate system. Keep motion and contact timing in the pose function in `src/anim.js`; the beat cue selects the visible hand shape and point target.

## New-reel brief (copy and fill before building)

```text
APP:
OFFICIAL URL:
REVIEW DATE:
ONE-SENTENCE PROMISE:
HOOK / VIEWER PROBLEM:
TRUST SIGNAL (source and exact wording):
FEATURE 1 (claim / real screen / prop action / target):
FEATURE 2 (claim / real screen / prop action / target):
FEATURE 3 (optional; claim / real screen / prop action / target):
WHO IT IS FOR:
PRICE / FREE-TIER LIMITS (source):
THE CATCH (source):
VERDICT (score / one-sentence reason):
ATLAS CTA (series wording):
SCRIPT (final words, sentence by sentence):
VOICE SEGMENTS (speaker and file per segment):
APP SET (place, palette, 3D props):
SHOT MAP (sentence / camera shot / evidence composition):
HAND MAP (sentence / actor / hand / shape / target / approach-contact-hold-release):
SCREENSHOTS (file, source URL, capture date, crop / callout coordinates):
ON-SCREEN CLAIMS (short exact text and source):
KNOWN APPROXIMATIONS:
```

## Build and review gates

1. Verify factual claims and capture screenshots from the real app. Record capture date and source.
2. Lock the script. Record voice once; derive segment and word timings from those files. Any later script change requires replacement audio and fresh timings.
3. Build the reel manifest: lines, spoken phrase cues, events, beats, overlays, camera shots, and app-specific set. Put a pose change on each sentence cut.
4. Implement each hand interaction as a 3D action with a target and visible contact. Keep per-finger timing for typing and other deliberate manipulation.
5. Render low-resolution 3D frames and nearest-neighbor upscale into the 1080×1920 composition. Keep H.264 video and AAC audio.
6. Review the rendered file: spot-check mouth open/closed against loud words and pauses; compare frames 0.25 seconds apart mid-sentence for head/wing articulation; check each sentence cut, hand target/contact, readable evidence, and the full playback/specs.
7. Save a new versioned MP4 for owner review. Do not publish, schedule, or upload it without a separate explicit instruction.
```

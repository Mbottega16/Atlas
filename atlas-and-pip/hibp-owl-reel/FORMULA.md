# The Atlas review formula

Every Atlas AI Drops review is the same show with a different app in it. Keep everything below fixed; change only the app, its facts, its pages, and its signature moments. The code version of this page is `src/formula.js`. If you change one, change the other.

## Cast

| | Atlas | Pip |
|---|---|---|
| Role | Host. Calm, sure, explains. | Sidekick. Anxious, asks what the viewer is thinking. |
| Look | Teal owl, amber eyes | Rusty-orange owl, mint eyes, headphones |
| Speaks in | parts 1, 3, 4, 6, 7, 8 | parts 2 and 5 |
| Stand-in voice | Kokoro `am_fenrir` | Kokoro `am_puck` |

- **Names:** Pip says "Atlas" in part 2, and Atlas says "Pip" at the start of part 3.
- **Voices:** the final voices are your ElevenLabs recordings, one file per part. The stand-in voices are free and run locally (`src/tts.py`).

## The 8 parts (about 55 to 65 seconds, about 160 words)

| # | Part | Speaker | Words | What it must say | On screen | Camera |
|---|---|---|---|---|---|---|
| 1 | hook | Atlas | ~15 | A question or bold claim about the viewer's problem, then "this free app..." | Kinetic headline (3–4 lines, one highlighted word), then the app's homepage with one thing circled | low angle, then close-up |
| 2 | react | Pip | ~5 | A shocked echo of the hook that names Atlas | Nothing: owls only | over Atlas's shoulder |
| 3 | what | Atlas | ~25 | "Yep, Pip. It's [app], [what it is]." Then one stat or headline fact | App name block with the real icon and a tag, then the stat (counter, chips or page) | two-shot, then wide |
| 4 | one | Atlas | ~20 | "One: [best feature]..." | Big outlined 1, plus a headline, page or cut-out | low angle, then three-quarter |
| 5 | ask | Pip | ~8 | The obvious question a viewer would ask next | Nothing: owls only | on Pip |
| 6 | twothree | Atlas | ~30 | "Two: ... Three: ..." | Big 2 and big 3, each with its own page, phone, cut-out or diagram | two-shot, then close-up |
| 7 | catch | Atlas | ~40 | Who it's for ("...so, everyone"), what it costs, then "The catch: ..." | Headline, then price (stamp, tags or pricing page), then hazard tape | wide, two-shot, tilted |
| 8 | verdict | Atlas | ~30 | "[App], [N] out of ten." A one-line reason. Then the fixed CTA. | 10-pip score meter, then the end card | push-in, low, orbit, wide |

**Fixed CTA:** "It's in Atlas, link in bio." / "Built an app? Submit yours, same link."

**Movement and pacing** (from the reference raccoon, `reference/visualizemy-raccoon/README.md`):
- **Poses:** a new pose on every sentence, hit on its stressed word. Each pose snaps in over 0.22 s with a small overshoot, then holds. Between poses there's only breath, a slow head roll and nods on stressed words.
- **Camera:** the speaker full-body and centred. A two-shot is used only while both owls trade lines. Push-ins are for emphasis. There's at most one cut every 3 s.

Atlas counts on his fingers as he says One, Two and Three. The formula adds this automatically; set `countHand` to whichever hand the pose leaves free.

## What each new app needs (the "context file")

1. **Facts:** every claim checked against the app's own pages, with the URL and the date. Put them in `reels/<app>/script.md`. Mark anything editorial as yours. The score is the owner's call.
2. **Script:** 8 parts in the table above, word for word, in `script.md` and `voice.json`.
3. **Pages:** real screenshots at desktop and phone size (`reels/<app>/shots.mjs`). Never type real data or sign in. Measure every circle, underline and highlight on the actual screenshot; never guess.
4. **Set:** one 3D room in the app's colours, with 2–3 things that move and one event tied to a spoken word (`src/sets.js`).
5. **Signature moments:** 3–5 app-specific moves with props (`src/anim.js` and `src/owl.js`). Examples:
   - HIBP: an envelope, then hash blocks flying away.
   - VirusTotal: a file thrown into the scanner, and a badge flipping from tick to "?".
   - Bitwarden: one key, a fan of keys, dice, and a dropped master key.
6. **`reels/<app>/reel.js`:** an `episode({...})` call that fills the parts. `reels/bitwarden/reel.js` is the template to copy.

## Rules that do not change

- The owl models are locked (`../owls/OWL-MODEL.md`). `node src/model.mjs check` must pass before a delivery.
- Render deliveries with `LOOK=ref`.
- Instagram-style captions; no dialogue box; no Minecraft parkour.
- Each part gets a different graphic treatment, never the same box twice.
- Never show fake results or fake app screens. Demo typing uses example text only (`you@example.com`, `sketchy.example`).
- Nothing is posted, scheduled or uploaded without the owner's yes. "It's in Atlas" must be true on the live site before posting.
- Captions carry an AI-voice note.

## Quality bar (run `src/qa.py <app>`)

- Loud frames with the mouth visibly open: 95% or more.
- No pose or shot under 80% in section 1b.
- No half-second of speech where the speaker is frozen.
- 1080×1920, H.264 + AAC, no decode errors, audio offset 0 ms.
- Look at the frames as well as the numbers: `node src/render.mjs <app> hands` checks hand shapes.

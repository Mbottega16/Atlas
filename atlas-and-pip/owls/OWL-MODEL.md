# Atlas and Pip: the locked models

Approved by the owner on 2026-11-29. Source: `../hibp-owl-reel/src/owl.js` (`buildOwl`), rest pose `rest()` in `src/anim.js`.

## Check before and after any edit
From `../hibp-owl-reel`, outside the sandbox:

    node src/model.mjs check

It compares every body vertex at rest (to 0.002 units), part colours, visibility and the painted textures with `baseline.json`.
Proven to fail on 2026-11-29: `check --nudge` moved one vertex by 0.05 and exited 1.
It covers the body at rest only. Props, hand shapes, other poses and expressions need a look at the sheets.
Run `node src/model.mjs lock` only after the owner approves a body change.

## Files
- `sheets/`: `turnaround`, `atlas-gestures`, `pip-gestures`, `expressions`, `wingtips`, `held-props`
- `atlas-portrait-1024.png`, `pip-portrait-1024.png`: transparent
- `atlas.glb`, `pip.glb`: rest pose. Standard export, without the reel's vertex snapping or dither. Not opened in another 3D program yet.
- Remake them with `node src/model.mjs export` and `LOOK=ref node src/render.mjs bitwarden body`

## Colours
| Part | Atlas | Pip |
|---|---|---|
| Body | #2f7f96 | #d9622b |
| Dark | #24687c | #b84d1f |
| Light | #4196ad | #e9753a |
| Face discs | #3a8ca3 | #e06d33 |
| Belly | #f6e6bd | #f8e7c2 |
| Beak / lower jaw | #f08a2c / #d96f1d | #f4bd38 / #dd9f22 |
| Feet | #f29232 | #f0b733 |
| Eyes | amber | mint |
| Brows | #1d5566 | #1b0f08 |

## Proportions (units; Atlas is about 10.6 tall, feet at 0)
| | Atlas | Pip |
|---|---|---|
| Triangles | 1262 | 1398 (headphones included) |
| Parts | 85 | 88 |
| Widest body half-width | 2.65 | 2.75 |
| Widest head half-width | 2.95 | 3.0 |
| Eye centre (side, height), radius | 1.22, 7.85, 1.0 | 1.2, 7.8, 1.06 |
| Beak size (`BK`) | 1.52 | 1.58 |

Wing: upper arm 1.85, forearm 1.8, three feather-fingers (2.45, 2.25, 1.95) and a thumb.

## Do
- Keep the folded wing flat against the body at rest (`fold: 1`).
- Keep thick ear tufts angled out from Atlas's brows.
- Keep Pip's headphones, and round eyes with no brows at rest. Pip's brows show only for a sceptical or determined look.
- Keep four feather-fingers, and a thumb that grows for a thumbs-up.
- Keep props clear of both pupils.
- When typing, use `bare: 1` and keep the fingertips on the keys.

## Don't
- Don't add the satchel back.
- Don't lengthen the beak or make the arms thin.
- Don't enlarge the eyes (offered as fix 13, not chosen).
- Don't edit `owl.js` from two sessions at once; both owls come from one function.

Elo-Bot Ascent also has a character called Pip. Neither is renamed.

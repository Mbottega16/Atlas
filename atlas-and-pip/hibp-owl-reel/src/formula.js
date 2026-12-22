// The Atlas review formula: every episode has the same 8 spoken parts, the same camera rhythm, and the same graphic
// rhythm. A reel only supplies its words, its screenshots and the app-specific moments; `episode()` builds the rest.
// The written version of this formula is FORMULA.md (keep the two in step).
//
//   01 hook      Atlas   ~15 words  bold question or claim          headline + app page        low angle, then close-up
//   02 react     Pip     ~5 words   shocked echo, says Atlas's name  nothing (owls only)        over Atlas's shoulder
//   03 what      Atlas   ~25 words  "It's <app>..." + one stat      name lockup, then stat     two-shot, then wide
//   04 one       Atlas   ~20 words  "One: ..." best feature         big 1 + page, count 1      low angle, then 3/4
//   05 ask       Pip     ~8 words   the viewer's obvious question   nothing (owls only)        on Pip
//   06 twothree  Atlas   ~30 words  "Two: ... Three: ..."           big 2 / big 3 + pages      two-shot, then close-up
//   07 catch     Atlas   ~40 words  who it's for, price, the catch  headline, price, tape      wide, two-shot, tilted
//   08 verdict   Atlas   ~30 words  score, one-liner, fixed CTA     score meter, end card      push-in, low, orbit, wide
//
// Fixed CTA (always the last two sentences): "It's in Atlas, link in bio." / "Built an app? Submit yours, same link."

export const PARTS = ['hook', 'react', 'what', 'one', 'ask', 'twothree', 'catch', 'verdict'];
export const CAST = { atlas: 'Atlas', side: 'Pip' };
const SPEAKER = { react: 'side', ask: 'side' };
const seg = (n) => ({ seg: n });

export function episode(E) {
  const S = E.parts;
  for (const p of PARTS) if (!S[p] || !S[p].say) throw new Error(`episode: part "${p}" needs a "say" list`);

  // ---- dialogue: one row per sentence; '/' inside a sentence starts a new caption phrase
  const lines = [];
  PARTS.forEach((p, i) => S[p].say.forEach((text) => lines.push([i, SPEAKER[p] || 'atlas', text])));

  // ---- beats: [cue, Atlas pose, Pip pose, note, camera shot]
  const beats = [];
  const beat = (cue, a, s, note, shot) => beats.push([cue, a, s, note, shot]);
  const H = S.hook, Wt = S.what, O = S.one, T = S.twothree, C = S.catch, V = S.verdict;
  beat(seg(1), H.pose || 'surprised', 'curious', '01 hook', 'low:atlas');
  if (H.turn) beat(H.turn.at, H.turn.pose || 'warn', 'shocked', '01 turn', 'close:atlas');
  beat(seg(2), 'watch', 'myPassword', '02 react', 'ots:side');
  beat(seg(3), Wt.pose || 'present', 'spyglass', '03 what', 'two');
  if (Wt.stat) beat(Wt.stat.at, Wt.stat.pose || 'bignumber', 'awe', '03 stat', 'wide');
  beat(seg(4), O.pose || 'typing', 'peek', '04 one', 'low:atlas');
  if (O.tail) beat(O.tail.at, O.tail.pose || 'typingList', O.tail.side || 'worriedTyping', '04 tail', 'side3q');
  beat(seg(5), 'toSide', 'question', '05 ask', 'mcu:side');
  beat(seg(6), T.two.pose, 'skeptic', '06 two', T.two.shot || 'two');
  for (const x of T.two.extra || []) beat(x.at, x.pose, x.side || 'skeptic', '06 two+', x.shot || 'mcu:atlas');
  beat(T.three.at, T.three.pose, 'intrigued', '06 three', T.three.shot || 'close:atlas');
  for (const x of T.three.extra || []) beat(x.at, x.pose, x.side || 'intrigued', '06 three+', x.shot || 'orbit:atlas');
  beat(seg(7), 'everyone', 'who', '07 who', 'wide');
  if (C.free) beat(C.free.at, 'thumbs', 'happy', '07 free', 'dutch:atlas');
  beat(C.price.at, 'business', 'sideEye', '07 price', 'two');
  beat(C.catch.at, C.catch.pose || 'unimpressed', 'buried', '07 catch', C.free ? 'mcu:atlas' : 'dutch:atlas');
  if (C.after) beat(C.after.at, C.after.pose || 'notbefore', 'buriedPeek', '07 after', C.after.shot || 'close:atlas');
  beat(seg(8), 'think', 'drumroll', '08 verdict', 'push:atlas');
  beat(V.scoreAt, 'starReveal', 'cheer', '08 score', 'low:atlas');
  beat(V.oneLiner, 'starShow', 'thumbsUp', '08 one-liner', 'two');
  beat("It's in", 'starAtlas', 'laugh', '08 in Atlas', 'orbit:atlas');
  beat('link in', 'starLink', 'laugh', '08 link in bio', 'mcu:atlas');
  beat('Built an', 'starAsk', 'askMe', '08 built an app', 'close:atlas');
  beat('Submit', 'starWave', 'wave', '08 submit', 'wide');

  // ---- graphics, in speaking order. Each part's `extra` items are slotted in right after its standard ones.
  const o = [];
  const extra = (part) => (S[part].extra || []).forEach((x) => o.push(x));
  o.push({ at: 0, type: 'headline', x: 70, y: 160, rot: -4, lines: H.headline, hi: H.hi });
  if (H.turn?.show) o.push({ at: H.turn.at, ...H.turn.show });
  extra('hook');
  o.push({ at: seg(2), type: 'clear' }); extra('react');
  o.push({ at: seg(3), type: 'lockup', x: 70, y: 200, ...Wt.lockup });
  if (Wt.stat) o.push({ at: Wt.stat.at, ...Wt.stat.show });
  extra('what');
  o.push({ at: seg(4), slot: 'num', type: 'numeral', n: '1', x: 40, y: 430, size: 380 }, { at: seg(4), ...O.show });
  if (O.tail?.show) o.push({ at: O.tail.at, ...O.tail.show });
  extra('one');
  for (const slot of ['main', 'num', 'sticker', 'title', 'tag']) o.push({ at: seg(5), slot, type: 'clear' });
  extra('ask');
  o.push({ at: seg(6), slot: 'num', type: 'numeral', n: '2', x: 40, y: 430, size: 380 }, { at: seg(6), ...T.two.show });
  for (const x of T.two.extra || []) if (x.show) o.push({ at: x.at, ...x.show });
  o.push({ at: T.three.at, slot: 'num', type: 'numeral', n: '3', x: 40, y: 430, size: 380 }, { at: T.three.at, ...T.three.show });
  for (const x of T.three.extra || []) if (x.show) o.push({ at: x.at, ...x.show });
  extra('twothree');
  for (const slot of ['num', 'sticker', 'tag', 'note', 'title']) o.push({ at: seg(7), slot, type: 'clear' });
  o.push({ at: seg(7), type: 'headline', x: 80, y: 170, rot: -3, ...C.who });
  if (C.free) o.push({ at: C.free.at, type: 'stamp', text: 'FREE', x: 540, y: 400, rot: -8, size: 190, color: E.theme.good, ...C.free.show });
  o.push({ at: C.price.at, ...C.price.show });
  o.push({ at: C.catch.at, type: 'tape', text: 'THE CATCH  •', y: 190, lx: 80, ly: 300, ...C.catch.show });
  if (C.after?.show) o.push({ at: C.after.at, ...C.after.show });
  extra('catch');
  o.push({ at: seg(8), type: 'clear' }, { at: seg(8), slot: 'tag', type: 'label', text: 'THE VERDICT', x: 70, y: 180, rot: -3 });
  o.push({ at: V.scoreAt, slot: 'tag', type: 'clear' }, { at: V.scoreAt, type: 'score', y: 130, score: E.score, of: 10, name: E.name.toUpperCase(), reach: 860 });
  o.push({ at: "it's in", type: 'end', ctaAt: 'built an' });

  // ---- Atlas counts on his fingers as he says One / Two / Three; the hand is the one his pose leaves free
  const gestures = [
    ...(H.gestures || []),
    { at: seg(4), kind: 'count', n: 1, side: O.countHand || 'L', dur: 1.1 },
    ...(O.gestures || []),
    { at: seg(6), kind: 'count', n: 2, side: T.two.countHand || 'L', dur: 1.1 },
    ...(T.two.gestures || []),
    { at: T.three.at, kind: 'count', n: 3, side: T.three.countHand || 'L', dur: 1.1 },
    ...(T.three.gestures || []),
    ...(C.gestures || []),
  ];

  return {
    set: E.set, theme: E.theme, images: E.images, lines, events: E.events || {}, beats, overlay: o, gestures,
    buzz: E.buzz || [], sparkle: V.scoreAt,
    motion: E.motion || [[seg(3), 'atlas', 3], [seg(6), 'atlas', 6], [seg(7), 'atlas', 7]],
  };
}

// Hand shapes for the owl wing-hands: three feather-fingers (index, middle, ring) and a thumb.
// curl: 0 straight .. 1 curled into the palm (per finger); splay: how far the fingers fan;
// thumb.curl folds the thumb across the palm; thumb.out swings it from alongside the fingers (0) to straight out sideways (1).
export const HAND_POSES = {
  relaxed:  { curl: [0.22, 0.3, 0.38], splay: 0.25, thumb: { curl: 0.3, out: 0.45 } },
  open:     { curl: [0.0, 0.0, 0.03], splay: 1.0, thumb: { curl: 0.0, out: 0.95 } },
  present:  { curl: [0.08, 0.1, 0.14], splay: 0.55, thumb: { curl: 0.1, out: 0.7 } },
  wave:     { curl: [0.0, 0.02, 0.05], splay: 0.95, thumb: { curl: 0.05, out: 0.9 } },
  point:    { curl: [0.0, 0.96, 1.0], splay: 0.05, thumb: { curl: 0.8, out: 0.25 } },
  one:      { curl: [0.0, 0.96, 1.0], splay: 0.05, thumb: { curl: 0.9, out: 0.2 } },
  two:      { curl: [0.0, 0.0, 1.0], splay: 0.6, thumb: { curl: 0.9, out: 0.2 } },
  three:    { curl: [0.0, 0.0, 0.0], splay: 0.65, thumb: { curl: 0.9, out: 0.15 } },
  fist:     { curl: [1, 1, 1], splay: 0, thumb: { curl: 0.85, out: 0.25 } },
  thumbsUp: { curl: [1, 1, 1], splay: 0, thumb: { curl: 0, out: 1 } },
  grip:     { curl: [0.62, 0.7, 0.78], splay: 0.08, thumb: { curl: 0.45, out: 0.55 } },
  hold:     { curl: [0.02, 0.03, 0.05], splay: 0.12, thumb: { curl: 0.1, out: 0.85 } }, // flat fingers behind a flat prop (phone, card, badge): nothing bends through it
  pinch:    { curl: [0.45, 0.85, 0.95], splay: 0.05, thumb: { curl: 0.4, out: 0.45 } },
  type:     { curl: [0.35, 0.38, 0.42], splay: 0.3, thumb: { curl: 0.45, out: 0.4 } },
  claw:     { curl: [0.45, 0.48, 0.52], splay: 0.85, thumb: { curl: 0.4, out: 0.7 } },
};

// overrides: { curl: [index, middle, ring] (a 4th value is ignored), splay, thumb: {curl, out}, thumbCurl }
export function handPose(name = 'relaxed', overrides = {}) {
  const base = HAND_POSES[name];
  if (!base) throw new Error(`Unknown hand pose: ${name}`);
  const c = overrides.curl || base.curl;
  return {
    name,
    curl: [0, 1, 2].map((i) => Math.max(0, Math.min(1, c[i] ?? base.curl[i]))),
    splay: overrides.splay ?? base.splay,
    thumb: { curl: overrides.thumb?.curl ?? overrides.thumbCurl ?? base.thumb.curl, out: overrides.thumb?.out ?? base.thumb.out },
  };
}

// Wings written before the shape names existed: pick the closest shape from their old fields.
export function inferHandPose(o = {}) {
  if (typeof o.hand === 'object' && o.hand !== null && o.hand.curl) return o.hand;
  if (typeof o.hand === 'string') return handPose(o.hand);
  if ((o.point || 0) > 0.65) return handPose('point');
  if ((o.thumb || 0) > 0.65) return handPose('thumbsUp');
  if ((o.spread || 0) > 0.68) return handPose('open');
  if ((o.spread || 0) < 0.04) return handPose('fist');
  return handPose('relaxed');
}

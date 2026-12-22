import { handPose, inferHandPose } from './hand-poses.js';

// Timeline, per-sentence poses and the continuous motion layers. Pure function of time: any frame can be rendered alone.
const { sin, cos, PI, abs, max, min, exp } = Math;
const TAU = PI * 2;
const clamp = (x, a = 0, b = 1) => min(b, max(a, x));
const smooth = (x) => { x = clamp(x); return x * x * (3 - 2 * x); };
const back = (x) => { x = clamp(x); const c = 1.5; return 1 + (c + 1) * (x - 1) ** 3 + c * (x - 1) ** 2; };
const bump = (x, d) => (x > 0 && x < d ? sin((PI * x) / d) ** 2 : 0); // zero-velocity ends: softer starts and stops
// fast in with a small overshoot, then hold (the reference raccoon's pose snap)
const snapIn = (x) => { x = clamp(x); return x * x * (3 - 2 * x); }; // eased, no overshoot
const add = (a, b) => a.map((v, i) => v + b[i]);
const unit = (a) => { const l = Math.hypot(...a) || 1; return a.map((v) => v / l); };

// ---------------------------------------------------------------- pose building blocks
// wing: p wrist target, f finger direction, n flat-face normal, pole elbow hint; beat/drift/jab = how much it gestures
export const W = (p, f, o = {}) => {
  const w = { p, f: unit(f), n: [0, 0, 1], pole: [Math.sign(p[0]) || 1, -0.45, -0.55], spread: 0.25, point: 0, thumb: 0, t: [0, 1, 0], beat: 1, drift: 1, jab: 0, tuck: 0, fold: 0, bare: 0, ...o };
  w.hand = o.hand ? handPose(typeof o.hand === 'string' ? o.hand : o.hand.name, typeof o.hand === 'string' ? {} : o.hand) : inferHandPose(w);
  return w;
};
// folded: elbow tucked back, the wing's broad face lying on the flank, fingers closed into one wingtip
export const rest = (s) => W([s * 2.75, 2.85, 0.25], [-s * 0.05, -1, 0.05], { hand: 'relaxed', n: [s * 0.9, 0, 0.45], pole: [s * 0.3, 0, -1], tuck: 0.85, fold: 1 });
const up = (s, y = 7.1, x = 4.5) => W([s * x, y, 1.0], [s * 0.42, 1, 0.05], { spread: 1 });
const still = { beat: 0, drift: 0.15 };
const hip = (s) => W([s * 2.6, 3.35, 1.05], [-s * 0.55, -0.55, 0.35], { spread: 0, beat: 0.2, drift: 0.3, pole: [s, 0.15, -0.5] });
const behind = (s) => W([s * 1.25, 3.7, -2.0], [-s * 0.35, -0.5, -0.45], { hand: 'relaxed', beat: 0, drift: 0.2, pole: [s, -0.1, 0.35] });
const palmUp = (s, x = 3.9, y = 5.3, z = 2.6) => W([s * x, y, z], [s * 0.75, 0.35, 0.5], { hand: 'present', n: [0, 0.55, 0.85], jab: 0.3 });
// thumbs up: fist with knuckles to camera, fingers curled toward the body, thumb straight up
const thumbsUpW = (s, p, o = {}) => W(p, [-s * 0.8, 0, 0.6], { hand: 'thumbsUp', n: [0, 0, -1], jab: 0.3, pole: [s, -0.5, -0.3], ...o });
const flutter = (u, k = 1) => handPose('wave', { curl: [0, 1, 2].map((i) => 0.06 + 0.14 * k * (0.5 + 0.5 * sin(u * 15 + i * 1.3))) });
// pointing at the viewer: a raised finger that leans toward the lens, beside the body, with the arm feathers folded,
// so it reads as a finger (a finger aimed straight down the lens is only ever seen end-on, as a sliver)
const POINT_F = () => [0, 0.92, 0.39], POINT_N = [0, 0, 1], POINT_TUCK = 0.9;
// timed gestures a reel can call on a word (see reel.js `gestures`): counting fingers, pointing at the graphic, waving
export const GESTURES = {
  count: (s, u, g) => W([s * 2.55, 8.2 + 0.12 * sin(u * 7), 2.9], [s * 0.12, 1, 0.15], { hand: ['one', 'two', 'three'][(g.n || 1) - 1], beat: 0, drift: 0.1, pole: [s, -0.6, -0.3] }),
  pointUp: (s, u) => W([s * 2.7, 7.6 + 0.1 * sin(u * 5), 2.5], [s * 0.18, 1, 0.12], { hand: 'point', beat: 0, drift: 0.1, pole: [s, -0.5, -0.3] }),
  pointCam: (s, u) => W([s * 3.6, 5.2, 3.0], POINT_F(s), { hand: 'point', beat: 0, drift: 0.1, pole: [s, -0.45, -0.25], n: POINT_N, tuck: POINT_TUCK }),
  thumbsUp: (s, u) => thumbsUpW(s, [s * 4.5, 4.7 + 0.2 * sin(u * 6), 2.8]),
  wave: (s, u) => W([s * (4.2 + 0.5 * sin(u * 11)), 7.2, 1.8], [s * 0.3 + 0.5 * sin(u * 11), 1, 0.1], { hand: flutter(u), beat: 0, drift: 0 }),
};
const pointCam = (s, y = 6.0) => W([s * 3.5, y - 0.8, 3.0], POINT_F(s), { hand: 'point', point: 1, spread: 0, jab: 0.45, pole: [s, -0.45, -0.25], n: POINT_N, tuck: POINT_TUCK });

const base = () => ({
  L: rest(-1), R: rest(1),
  head: [0, 0, 0], headDrop: 0, headFwd: 0,
  body: { x: 0, y: 0, z: 0, pitch: 0, yaw: 0, roll: 0, sq: 1 },
  eye: { lidL: 0, lidR: 0, low: 0, happy: 0, pupil: 1, gx: 0, gy: 0, slant: 0, size: 1, blink: 0 },
  brow: { show: 0, tilt: 0, upL: 0, upR: 0 },
  foot: [0, 0], air: 0, props: {}, turn: 0, step: [0, 0],
});
const pose = (fn) => (u, t, c) => { const P = base(); fn(P, u, t, c); return P; };
const hop = (u, n = 2, h = 1.7, d = 0.42) => { let y = 0; for (let i = 0; i < n; i++) y += h * 0.65 ** i * bump(u - i * d, d); return y; };

// a held prop plus the wing that grips it (grip/wrist offsets are in owl space)
const padlockAt = (P, pos, s = 1) => { P.props.padlock = { pos, rot: [0, 0.18, 0.08], s, hold: 'L' }; P.L = W(add(pos, [0.1, -2.15 * s, -0.55]), [0.05, 1, 0.22], { ...still, hand: 'hold' }); };
const docAt = (P, pos, s = 1) => { P.props.doc = { pos, rot: [0, 0.2, 0.1], s, hold: 'L' }; P.L = W(add(pos, [0.15, -2.35 * s, -0.55]), [0.02, 1, 0.22], { ...still, hand: 'hold' }); };
const starSide = (P, u) => {
  const pos = [-4.15, 9.0 + 0.2 * sin(u * 5), 2.2];
  P.props.star = { pos, rot: [0, 0.35 * sin(u * 3.1), 0.12 * sin(u * 2.3)], s: 0.78, hold: 'L' };
  P.L = W(add(pos, [0.25, -2.45, -0.4]), [-0.05, 1, 0.15], { ...still, hand: 'hold' });
};
const starHigh = (P, u) => {
  const y = 11.05 + 0.2 * sin(u * 6.5), x = 0.22 * sin(u * 3.2);
  P.props.star = { pos: [x, y, 1.75], rot: [0, 0.3 * sin(u * 3.6), 0.1 * sin(u * 4.2)], s: 1.05 };
  for (const [k, s] of [['L', -1], ['R', 1]]) P[k] = W([x + s * 1.95, y - 2.0, 1.15], [-s * 0.22, 1, 0.12], { ...still, hand: 'hold', pole: [s, 0.1, -0.2] });
};

// ---------------------------------------------------------------- Atlas
export const ATLAS = {
  surprised: pose((P, u) => {
    P.L = up(-1, 7.2 + 0.35 * sin(u * 9) * exp(-u), 3.95); P.R = up(1, 7.2 + 0.35 * cos(u * 9) * exp(-u));
    P.eye.size = 1.12; P.eye.pupil = 0.78; P.head = [-0.12, 0.05, 0.06 * sin(u * 4)];
    P.body.pitch = -0.1; P.air = hop(u, 1, 0.9, 0.32); P.brow = { show: 1, tilt: 0, upL: 0.55, upR: 0.55 };
  }),
  warn: pose((P, u) => {
    P.R = W([3.6, 5.2 + 0.2 * sin(u * 3), 3.0], POINT_F(1), { hand: 'point', point: 1, spread: 0, jab: 0.45, pole: [1, -0.45, -0.25], n: POINT_N, tuck: POINT_TUCK }); P.L = hip(-1);
    P.turn = -0.18; P.step = [0, 0.7];
    P.body = { ...P.body, pitch: 0.1, z: 0.35, roll: -0.08 };
    P.head = [-0.08 + 0.05 * sin(u * 3), 0.18 * sin(u * 1.7), -0.12];
    P.brow = { show: 1, tilt: -0.2, upL: 0.05, upR: 0.25 };
  }),
  watch: pose((P, u) => {
    P.head = [0.05 + 0.1 * bump(u - 0.65, 0.35), 0.55, -0.1];
    P.turn = 0.45; P.body.pitch = 0.12; P.eye.gx = 0.55; P.L = behind(-1); P.R = behind(1);
  }),
  present: pose((P, u) => {
    P.R = palmUp(1, 4.1, 5.9 + 0.4 * smooth(u / 0.5), 2.2); P.L = behind(-1);
    P.turn = -0.32;
    const look = bump(u - 1.5, 1.3);
    P.head = [-0.04 - 0.14 * look, 0.08 + 0.48 * look, 0.07 * sin(u * 1.9)];
    P.eye.gx = 0.5 * look; P.eye.gy = -0.35 * look; P.body.roll = -0.07; P.body.yaw = 0.12;
  }),
  bignumber: pose((P, u) => {
    const grow = smooth(u / 2.6);
    P.L = W([-3.7 - 0.55 * grow, 4.7 + 1.7 * grow, 1.4], [-0.55, 0.85, 0.1], { spread: 1 });
    P.R = W([4.2 + 0.9 * grow, 4.9 + 1.5 * grow, 1.3], [0.85, 0.55, 0.1], { spread: 1 });
    P.head = [-0.15, 0.1 * sin(u * 2.4), 0.09 * sin(u * 2.9)];
    P.eye.size = 1.08; P.brow = { show: 1, tilt: 0, upL: 0.4, upR: 0.4 }; P.body.pitch = -0.08;
  }),
  magnify: pose((P, u) => {
    const rise = smooth(u / 0.3);
    const sw = u < 0.55 ? 0 : sin(clamp((u - 0.55) / 1.15) * TAU);
    const out = abs(sw);
    const pos = [-1.75 - 1.35 * out - 0.9 * (1 - rise), 8.15 - 2.2 * (1 - rise) + 0.3 * out, 4.15];
    const rz = -0.72 - 0.16 * out;
    P.props.magnifier = { pos, rot: [0, 0.12 * sw, rz], s: 1, hold: 'L' };
    const grip = add(pos, [2.75 * sin(rz), -2.75 * cos(rz), 0]);
    P.L = W(add(grip, [-0.75, -0.55, -0.55]), [0.8, 0.55, 0.45], { ...still, spread: 0.05, pole: [-1, -0.7, 0] });
    P.R = hip(1); P.turn = -0.2;
    P.head = [-0.03, -0.08 - 0.26 * sw, 0.1 + 0.08 * sw]; P.body.roll = 0.07 * sw;
    P.eye.gx = -0.45 * sw;
  }),
  // ---- Have I Been Pwned
  mailUp: pose((P, u) => {
    const pos = [4.45, 8.7 + 0.25 * sin(u * 5), 2.7];
    P.props.envelope = { pos, rot: [0.1, -0.3, 0.15 * sin(u * 4)], s: 1, hold: 'R' };
    P.R = W(add(pos, [0.2, -2.0, -0.5]), [0, 1, 0.2], { ...still, hand: 'hold' });
    P.L = up(-1, 7.0 + 0.35 * sin(u * 9) * exp(-u), 4.0);
    P.eye.size = 1.1; P.eye.gx = 0.3; P.eye.gy = -0.4; P.head = [-0.12, 0.12, 0.08]; P.air = hop(u, 1, 0.9, 0.32);
    P.brow = { show: 1, tilt: 0, upL: 0.5, upR: 0.5 };
  }),
  noPeek: pose((P, u) => {
    padlockAt(P, [-3.8, 6.6 + 0.2 * sin(u * 3), 3.4], 1);
    const cover = smooth((u - 0.05) / 0.3);
    P.R = W([0.95 + 2.4 * (1 - cover), 7.75 - 3.0 * (1 - cover), 3.6], [-1, 0.2, 0.25], { hand: 'open', beat: 0, drift: 0.2, pole: [1, -0.5, 0] });
    P.head = [0.1, -0.25, -0.12]; P.turn = 0.15; P.eye.lidL = P.eye.lidR = 0.6 * cover;
  }),
  hashBlocks: pose((P, u, t, c) => {
    P.props.hash = { pos: [0.6, 4.4, 4.7], rot: [0, -0.2, 0], s: 1, appear: clamp(u / 0.9), fly: 0, t };
    P.R = W([2.8, 6.2 + 0.35 * sin(u * 6), 4.0], [-0.3, -0.6, 0.6], { hand: 'point', n: [0, -1, 0.3] });
    P.L = hip(-1); P.turn = -0.15; P.head = [0.2, -0.1, 0.06]; P.eye.gy = 0.5;
  }),
  hashFly: pose((P, u, t, c) => {
    const fly = clamp((t - c.ev.five) / 1.0);
    P.props.hash = { pos: [0.6, 4.4, 4.7], rot: [0, -0.2, 0], s: 1, appear: 1, fly, t };
    P.R = W([3.2, 7.7, 2.6], [0.15, 1, 0.1], { hand: 'point' });
    P.L = hip(-1); P.turn = -0.1; P.head = [-0.15 - 0.15 * fly, 0.15, 0.05]; P.eye.gy = -0.5; P.eye.gx = 0.3;
  }),
  // ---- Bitwarden
  keyUp: pose((P, u) => {
    const pos = [3.7, 8.4 + 0.25 * sin(u * 4), 2.4];
    P.props.bigKey = { pos, rot: [0, 0.4 * sin(u * 1.6), 0.25 + 0.1 * sin(u * 3)], s: 1, hold: 'R' };
    P.R = W(add(pos, [0.05, -1.3, -0.45]), [0, 1, 0.25], { ...still, hand: 'grip' });
    P.L = W([-2.0, 5.3, 3.4], [0.65, 0.5, 0.55], { hand: 'point', pole: [-1, -0.5, -0.3] });
    P.turn = -0.15; P.head = [-0.06, 0.28, 0.16]; P.eye.gx = 0.45; P.eye.gy = -0.35; P.brow = { show: 1, tilt: -0.1, upL: 0.15, upR: 0.4 };
  }),
  keyFan: pose((P, u) => {
    const pos = [3.3, 6.3 + 0.2 * sin(u * 3.2), 3.2], open = smooth(u / 0.5);
    P.props.keyFan = { pos, rot: [0.2, -0.3, 0], s: 0.6 + 0.4 * open, hold: 'R' };
    P.R = W(add(pos, [0.15, -1.0, -0.5]), [0, 1, 0.3], { ...still, hand: 'grip' });
    P.L = palmUp(-1, 2.9, 5.6, 3.0);
    P.turn = -0.2; P.head = [0.0, 0.22, 0.12 * sin(u * 2)]; P.eye.gx = 0.35; P.eye.gy = -0.2;
  }),
  rollDice: pose((P, u) => {
    // shake in the right wing, toss, catch in the left palm
    const shake = u < 0.55, k = clamp((u - 0.55) / 0.55), land = u > 1.1;
    const start = [3.0, 6.0, 3.4], end = [-2.2, 5.9, 3.6];
    const pos = shake ? add(start, [0.25 * sin(u * 40), 0.2 * abs(sin(u * 33)), 0]) : land ? end : [start[0] + (end[0] - start[0]) * k, start[1] + 3.2 * sin(PI * k) + (end[1] - start[1]) * k, start[2]];
    P.props.dice = { pos: add(pos, [0, 0.55, 0]), rot: shake ? [u * 9, u * 7, 0] : land ? [2.4, 1.1, 0.2] : [k * 9, k * 12, k * 4], s: 0.8, hold: shake ? 'R' : null };
    P.R = W(shake ? add(start, [0.25 * sin(u * 40), -0.5, -0.4]) : [3.6, 6.8 - 1.5 * k, 2.8], [0, 1, 0.3], { hand: shake ? 'grip' : 'open', beat: 0, drift: 0.2 });
    P.L = W(add(end, [0.5, -0.65, -0.3]), [0.8, 0.25, 0.4], { hand: land ? 'present' : 'present', n: [0, 1, 0.2], beat: 0, drift: 0.2 });
    P.turn = -0.1; P.head = [-0.05 + 0.15 * (land ? 1 : k), shake ? 0.25 : 0.25 - 0.6 * k, 0.1]; P.eye.gx = shake ? 0.5 : 0.5 - k; P.eye.gy = shake ? 0.1 : -0.4 + 0.6 * k;
  }),
  forgetful: pose((P, u) => {
    // the master key slips out of his hand while he scratches his head
    const drop = clamp((u - 0.35) / 0.55), y = 6.8 - 6.2 * drop * drop, bounce = u > 0.9 ? 0.35 * abs(sin((u - 0.9) * 9)) * exp(-(u - 0.9) * 4) : 0;
    P.props.bigKey = { pos: [-3.0 + 0.5 * drop, Math.max(0.6, y) + bounce, 3.4 + drop], rot: [drop * 1.5, 0.4, 1.4 * drop], s: 0.9, hold: drop > 0.02 ? null : 'L' };
    P.L = W([-3.0, 5.3 - 0.4 * drop, 3.0], [0.1, 1, 0.3], { hand: drop > 0.05 ? 'open' : 'grip', beat: 0 });
    P.R = W([1.9, 9.5 + 0.15 * sin(u * 18), 2.1], [-0.7, 0.45, -0.4], { hand: 'claw', beat: 0, drift: 0, pole: [1, -0.2, -0.5] });
    P.head = [-0.15 + 0.25 * smooth((u - 0.9) / 0.3), 0.18, 0.2]; P.eye.gx = -0.4; P.eye.gy = -0.6 + 1.1 * smooth((u - 0.9) / 0.3);
    P.eye.slant = -1; P.brow = { show: 1, tilt: -0.3, upL: 0.4, upR: 0.4 };
  }),
  // ---- VirusTotal
  linkUp: pose((P, u) => {
    const pos = [3.0, 8.4 + 0.25 * sin(u * 4), 3.0];
    P.props.link = { pos, rot: [0.3 * sin(u * 2), 0.6 * u, 0.3], s: 1.1, hold: 'R' };
    P.R = W(add(pos, [0.1, -1.7, -0.4]), [0, 1, 0.3], { ...still, hand: 'grip' });
    P.L = hip(-1); P.turn = -0.2;
    P.head = [-0.05, 0.25, 0.18]; P.eye.gx = 0.5; P.eye.gy = -0.3; P.eye.lidL = P.eye.lidR = 0.3;
    P.brow = { show: 1, tilt: 0.25, upL: -0.1, upR: 0.25 };
  }),
  fileToss: pose((P, u) => {
    const wind = smooth(u / 0.5), k = clamp((u - 0.75) / 1.1);
    if (k <= 0) {
      const pos = [3.4 - 0.8 * wind, 6.6 + 1.2 * wind, 2.8 - 1.2 * wind];
      P.props.doc = { pos, rot: [0, 0.2, -0.3 * wind], s: 1, hold: 'R' };
      P.R = W(add(pos, [0.15, -2.35, -0.55]), [0.02, 1, 0.22], { ...still, hand: 'hold' });
    } else {
      P.props.doc = { pos: [2.6 + 6.4 * k, 7.8 + 5 * sin(PI * k) - 4.8 * k, 1.6 - 10.6 * k], rot: [k * 6, k * 4, k * 3], s: 1 - 0.45 * k };
      P.R = W([4.0, 7.4 - 2 * k, 0.8], [0.4, 0.6 - k, -0.6], { hand: 'open' });
    }
    const look = smooth((u - 0.9) / 0.4);
    P.L = hip(-1); P.turn = 0.05 + 0.22 * look; P.head = [-0.1, 0.3 * look, 0.05]; P.eye.gx = 0.7 * look;
    P.body.pitch = -0.08 * wind + 0.14 * bump(u - 0.75, 0.4);
  }),
  leakCopies: pose((P, u, t, c) => {
    docAt(P, [-4.0, 6.5 + 0.2 * sin(u * 3), 3.4], 1.0);
    const k = clamp((t - c.ev.share) / 1.6), look = smooth(k * 2);
    P.props.copies = { pos: [-4.0, 6.5, 3.5], rot: [0, 0.2, 0.1], s: 1, k, hold: 'L' };
    P.R = W([2.6, 5.6, 3.0], [0.3, 0.6, 0.7], { hand: 'open' });
    P.head = [0.08 - 0.15 * look, -0.3 + 0.55 * look, -0.1]; P.eye.gx = -0.4 + 0.9 * look; P.eye.gy = -0.35 * look;
    P.eye.slant = -1; P.eye.lidL = P.eye.lidR = 0.15; P.brow = { show: 1, tilt: -0.3, upL: 0.3, upR: 0.3 };
    P.body.y = -0.2 * smooth(u / 0.5);
  }),
  hugDoc: pose((P, u) => {
    P.props.doc = { pos: [0, 4.4, 3.4], rot: [0.15, 0, 0.05], s: 0.95 };
    P.L = W([-1.2, 4.5, 3.7], [0.9, 0.15, 0.3], { hand: 'grip', beat: 0, drift: 0.2 });
    P.R = W([1.2, 4.0, 3.8], [-0.9, 0.15, 0.3], { hand: 'grip', beat: 0, drift: 0.2 });
    const no = sin(clamp((u - 0.3) / 1.4) * TAU * 2);
    P.head = [0.05, 0.3 * no, 0.08]; P.turn = -0.25; P.body.roll = 0.04 * no; P.brow = { show: 1, tilt: 0.2, upL: -0.1, upR: -0.1 };
  }),
  badgeFlip: pose((P, u, t, c) => {
    const pos = [4.2, 7.3 + 0.2 * sin(u * 3), 3.2], flip = clamp((t - c.ev.flip) / 0.45);
    P.props.badge = { pos, rot: [0, -0.3, 0.1], s: 1, flip, hold: 'R' };
    P.R = W(add(pos, [0.1, -2.0, -0.5]), [0, 1, 0.2], { ...still, hand: 'hold' });
    P.L = hip(-1); P.turn = -0.2;
    P.head = [-0.05, 0.2, 0.12 - 0.25 * smooth(flip)]; P.eye.gx = 0.45; P.eye.gy = -0.3;
    P.brow = { show: 1, tilt: 0.25 * flip, upL: 0.3 - 0.4 * flip, upR: 0.3 };
  }),
  report: pose((P, u) => {
    const k = clamp((u - 0.15) / 1.6), stepK = Math.floor(k * 5) / 5, tap = bump((k * 5) % 1, 1) * (k < 1 ? 1 : 0);
    P.R = W([1.6 + 2.8 * (stepK + 0.2 * smooth((k * 5) % 1)), 5.4 - 0.45 * tap, 3.4], [0.35, -0.25, 0.9], { hand: 'point', point: 1, beat: 0, drift: 0.2 });
    P.L = behind(-1); P.turn = -0.18;
    P.head = [0.08, 0.15 + 0.35 * k, -0.06]; P.eye.gx = 0.4; P.eye.gy = 0.25;
  }),
  typing: pose((P, u, t) => laptopPose(P, u, 0)),
  typingList: pose((P, u, t) => { laptopPose(P, u, 1); P.props.laptop = { ...P.props.laptop, receipt: clamp((u - 0.2) / 2.6) }; }),
  toSide: pose((P, u) => {
    P.head = [0.04 + 0.12 * bump(u - 1.2, 0.4), 0.5, 0.2]; P.turn = 0.55; P.eye.gx = 0.6;
    P.L = hip(-1); P.R = W([2.4, 4.9, 3.2], [0.1, 0.6, 0.8], { spread: 0.3, point: 0.5 }); P.brow = { show: 1, tilt: 0, upL: 0.1, upR: 0.45 };
  }),
  padlock: pose((P, u) => {
    padlockAt(P, [-3.8 - 0.1 * sin(u * 2.2), 6.8 + 0.25 * sin(u * 3.4), 3.5 + 0.5 * bump(u - 0.15, 0.7)], 1 + 0.14 * bump(u - 0.15, 0.7));
    P.R = hip(1); P.turn = -0.12;
    P.head = [-0.03, -0.12 + 0.12 * sin(u * 1.6), -0.1]; P.body.roll = 0.06; P.eye.gx = -0.25; P.eye.gy = -0.25;
  }),
  padlockHash: pose((P, u) => {
    padlockAt(P, [-3.85, 6.7 + 0.2 * sin(u * 3.8), 3.6], 1.02);
    P.R = W([0.7, 5.35 + 0.3 * sin(u * 5.5), 3.9], [-0.85, 0.52, 0.2], { point: 1, spread: 0, jab: 0.4, pole: [1, -0.8, 0] });
    P.head = [0.04, -0.22 + 0.26 * smooth(u - 1), 0.1 * sin(u * 2.4)]; P.body.pitch = 0.1;
  }),
  padlockFive: pose((P, u) => {
    padlockAt(P, [-3.85, 6.75 + 0.2 * sin(u * 4), 3.4], 1);
    P.R = W([4.2, 6.3 + 0.2 * sin(u * 6), 2.4], [0.18, 1, 0.12], { spread: 1.25 });
    P.head = [-0.06, 0.12, 0.13]; P.brow = { show: 1, tilt: 0, upL: 0.2, upR: 0.45 };
  }),
  phone: pose((P, u, t, c) => {
    const rise = smooth(u / 0.45), buzz = c.buzz * sin(t * 95);
    const pos = [3.55 + 0.16 * buzz, 6.3 + 1.55 * rise + 0.2 * sin(u * 2.6), 3.65];
    P.props.phone = { pos, rot: [0, -0.25, -0.12 + 0.13 * buzz + 0.05 * sin(u * 3)], s: 1.08, buzz: c.buzz, t, hold: 'R' };
    P.R = W(add(pos, [0.35, -2.2, -0.65]), [-0.2, 1, 0.28], { ...still, hand: 'hold' });
    P.L = hip(-1); P.turn = -0.1;
    const look = 1 - smooth((u - 1.7) / 0.4) + smooth((u - 3.3) / 0.4);
    P.head = [-0.04, 0.34 * look - 0.04, 0.1 * sin(u * 1.8)]; P.eye.gx = 0.5 * look; P.eye.size = 1 + 0.1 * c.buzz;
    P.body.roll = -0.05;
  }),
  everyone: pose((P, u) => {
    // one wing sweeps an arc across the room: "anyone ... so, everyone"
    const a = -1.1 + 2.3 * smooth((u - 0.2) / 1.4), wide = smooth((u - 1.35) / 0.3);
    P.R = W([1.2 + 3.2 * cos(a * 0.5) * 0.9, 5.6 + 0.6 * sin(a), 2.2 + 2.4 * cos(a)], [sin(a) * 0.6 + 0.3, 0.3, cos(a)], { spread: 0.9, beat: 0.3, drift: 0.3 });
    P.L = behind(-1); P.turn = -0.25 + 0.3 * smooth((u - 0.2) / 1.4) + 0.05 * wide * sin(u * 2.3);
    P.head = [-0.03, 0.35 * sin(a) * 0.6, 0.2 - 0.34 * wide]; P.body.y = 0.35 * bump(u - 1.35, 0.5);
    P.brow = { show: 1, tilt: 0, upL: 0.4, upR: 0.4 };
  }),
  thumbs: pose((P, u) => {
  P.R = thumbsUpW(1, [4.55, 4.6 + 0.35 * bump(u - 0.9, 0.4), 2.8]);
    P.L = hip(-1); P.turn = -0.22; P.step = [0, 0.4];
    P.head = [0.03 + 0.14 * bump(u - 0.8, 0.45), -0.08, -0.18]; P.body.roll = 0.09; P.eye.size = 1.05;
    P.eye.lidL = bump(u - 0.7, 0.45) > 0.3 ? 1 : 0; // wink
  }),
  business: pose((P, u) => {
    // shrug: wrists low and out, palms up, head sinks between the shoulders
    const sh = bump(u - 0.1, 0.9);
    for (const [k, s] of [['L', -1], ['R', 1]]) P[k] = W([s * 3.4, 3.6 + 0.6 * sh, 2.0], [s * 0.7, 0.45, 0.4], { spread: 0.8, n: [0, 1, 0.3] });
    P.headDrop = 0.35 * sh; P.body.y = 0.25 * sh; P.turn = 0.08;
    P.head = [-0.02, 0.2 * sin(u * 1.5), 0.22]; P.brow = { show: 1, tilt: -0.1, upL: 0.45, upR: 0.15 };
  }),
  unimpressed: pose((P, u) => {
    const sag = smooth(u / 0.55);
    P.body = { x: 0, y: -0.5 * sag, z: 0, pitch: 0.15 * sag, yaw: -0.05, roll: -0.12 * sag, sq: 1 - 0.1 * sag };
    P.headDrop = 0.45 * sag; P.head = [0.1, -0.1 + 0.07 * sin(u * 1.4), -0.22 * sag];
    P.eye.lidL = P.eye.lidR = 0.5; P.eye.gy = 0.1; P.brow = { show: 1, tilt: 0.05, upL: -0.28, upR: -0.28 };
    P.L = W([-2.55, 2.1, 0.8], [-0.08, -1, 0.15], { spread: 0, beat: 0.2 });
    P.R = W([2.55, 2.1, 0.8], [0.08, -1, 0.15], { spread: 0, beat: 0.3 });
    P.turn = 0.12 * sag;
  }),
  notbefore: pose((P, u, t) => {
    const no = sin(clamp((u - 1.0) / 1.2) * TAU * 2);
    P.body = { ...P.body, y: -0.25, roll: 0.07, sq: 0.95 }; P.headDrop = 0.2;
    P.head = [0.07, 0.34 * no, 0.12]; P.eye.lidL = P.eye.lidR = 0.46; P.brow = { show: 1, tilt: 0.1, upL: -0.22, upR: -0.12 };
    P.R = W([2.9, 6.9, 2.6], [0.45 * sin(u * 9), 1, 0.2], { point: 1, spread: 0, beat: 0.5 });
    P.L = hip(-1); P.turn = -0.15;
  }),
  think: pose((P, u) => {
    P.L = W([-2.15, 5.1, 3.65], [0.76, 0.64, 0.12], { point: 0.75, spread: 0, beat: 0.15, drift: 0.5, pole: [-1, -0.9, 0] });
    P.R = W([-0.9, 3.7, 3.0], [-1, 0.15, 0.1], { spread: 0, beat: 0, pole: [1, -0.6, 0.2] });
    P.turn = 0.2;
    P.head = [-0.1, 0.12 + 0.12 * sin(u * 2.5), 0.22]; P.eye.gx = 0.45; P.eye.gy = -0.55; P.eye.lidR = 0.2;
    P.brow = { show: 1, tilt: -0.08, upL: 0.05, upR: 0.4 };
  }),
  fileUp: pose((P, u) => {
    docAt(P, [-3.95, 7.5 + 0.3 * sin(u * 3.1) + 0.55 * bump(u - 0.5, 0.8), 3.5 + 0.35 * bump(u - 0.5, 0.8)], 1.02);
    P.R = hip(1); P.turn = -0.15;
    P.head = [-0.04, -0.14 + 0.3 * smooth((u - 1.3) / 0.4), -0.1]; P.eye.gx = -0.3; P.eye.gy = -0.2; P.body.roll = 0.05;
  }),
  filePrint: pose((P, u) => {
    docAt(P, [-3.9, 7.35 + 0.22 * sin(u * 3.8), 3.65], 1.05);
    P.R = W([0.65, 5.35 + 0.35 * sin(u * 5.2), 4.0], [-0.85, 0.52, 0.2], { point: 1, spread: 0, jab: 0.4, pole: [1, -0.8, 0] });
    P.head = [0.06, -0.3, 0.12 * sin(u * 2.2)]; P.eye.gx = -0.45; P.body.pitch = 0.1;
    P.brow = { show: 1, tilt: 0, upL: 0.1, upR: 0.4 };
  }),
  starReveal: pose((P, u) => {
    starHigh(P, u); P.air = hop(u, 3, 1.75, 0.4);
    P.body.sq = 1 + 0.07 * sin(u * 15.7) * exp(-u * 1.4);
    P.head = [-0.1, 0.1 * sin(u * 4), 0.1 * sin(u * 5.2)]; P.eye.size = 1.08;
    P.brow = { show: 1, tilt: 0, upL: 0.3, upR: 0.3 };
  }),
  starShow: pose((P, u) => {
    starSide(P, u);
    P.R = palmUp(1, 3.5, 5.0, 2.8); P.turn = -0.15;
    P.head = [0.0, 0.16 * sin(u * 2), 0.12 * sin(u * 1.7)]; P.body.roll = 0.05 * sin(u * 2.4);
  }),
  starAtlas: pose((P, u) => { starHigh(P, u); P.air = hop(u, 1, 0.9, 0.34); P.eye.happy = u < 0.75 ? 1 : 0; P.head = [-0.05, 0.1 * sin(u * 3), 0.14 * sin(u * 3.3)]; }),
  starLink: pose((P, u) => {
    starSide(P, u);
    P.R = W([3.95, 3.35 - 0.55 * abs(sin(u * 6)), 3.4], [0.25, -1, 0.35], { point: 1, spread: 0, beat: 0.2 });
    P.head = [0.18, 0.12, -0.12]; P.eye.gy = 0.45; P.body.pitch = 0.1;
  }),
  starAsk: pose((P, u) => {
    starSide(P, u);
    P.R = W([3.6, 5.1, 3.0], POINT_F(1), { hand: 'point', jab: 0.45, pole: [1, -0.45, -0.25], n: POINT_N, tuck: POINT_TUCK }); P.turn = -0.3; P.step = [0, 0.8];
    P.head = [0.06, -0.06, 0.24]; P.body.pitch = 0.2; P.body.z = 0.35; P.brow = { show: 1, tilt: 0, upL: 0.15, upR: 0.5 };
  }),
  starWave: pose((P, u) => {
    starSide(P, u);
    const w = sin(u * 11);
    P.R = W([4.45 + 0.55 * w, 7.15, 1.7], [0.2 + 0.55 * w, 1, 0.1], { hand: flutter(u), beat: 0 });
    P.head = [-0.04, 0.08 * w, -0.14]; P.air = hop(u - 0.9, 1, 0.8, 0.36);
  }),
  // ---- Atlas & Pip skits
  deadpan: pose((P, u) => {
    P.L = hip(-1); P.R = hip(1); P.turn = 0.12;
    P.eye.lidL = P.eye.lidR = 0.5; P.eye.gy = 0.05; P.eye.gx = 0.15; P.brow = { show: 1, tilt: 0.04, upL: -0.24, upR: -0.2 };
    P.head = [0.02, 0.16, 0.05 * sin(u * 1.3)]; P.body.roll = -0.02;
  }),
  knocked: pose((P, u) => {
    const tap = u < 1.1 ? Math.max(0, sin(u * TAU * 2.6)) : 0;
    P.L = hip(-1); P.R = hip(1); P.turn = 0.25;
    P.eye.lidL = P.eye.lidR = 0.55 * tap; P.eye.gx = 0.5; P.head = [0.0, 0.42, -0.06 - 0.16 * tap]; P.body.roll = -0.03 - 0.06 * tap; P.brow = { show: 1, tilt: -0.1, upL: 0.1, upR: 0.25 };
  }),
  curiousPip: pose((P, u) => {
    P.head = [0.0, 0.5, 0.12 + 0.05 * sin(u * 2)]; P.turn = 0.4; P.eye.gx = 0.6;
    P.L = hip(-1); P.R = W([2.4, 5.0, 3.0], [0.3, 0.7, 0.5], { hand: 'open', beat: 0.3, drift: 0.2, n: [0, 0.4, 0.9] });
    P.brow = { show: 1, tilt: 0, upL: 0.35, upR: 0.2 };
  }),
  stare: pose((P, u) => {
    P.noBlink = true; P.turn = 0.3; P.head = [0.04, 0.45, 0]; P.body.pitch = 0.1; P.eye.size = 1.12; P.eye.pupil = 0.62; P.eye.gx = 0.15;
    P.brow = { show: 1, tilt: 0.2, upL: -0.15, upR: -0.15 }; P.L = hip(-1); P.R = hip(1);
  }),
  stareBlink: pose((P, u) => {
    P.noBlink = true; P.turn = 0.3; P.head = [0.04, 0.45, 0]; P.body.pitch = 0.1; P.eye.size = 1.12; P.eye.pupil = 0.62; P.eye.gx = 0.15;
    const b = clamp(bump(u - 0.5, 0.36) * 2.4); P.eye.lidL = P.eye.lidR = b;
    P.brow = { show: 1, tilt: 0.2, upL: -0.15 + 0.3 * b, upR: -0.15 + 0.3 * b }; P.L = hip(-1); P.R = hip(1);
  }),
  facewing: pose((P, u) => {
    const d = smooth((u - 0.02) / 0.22);
    P.R = W([0.9 + 2.2 * (1 - d), 7.9 - 3.0 * (1 - d), 3.6], [-1, 0.14, 0.25], { hand: 'open', beat: 0, drift: 0.15, pole: [1, -0.5, 0], n: [0, 0, 1] });
    P.L = hip(-1); P.head = [0.22 * d, -0.06, -0.08]; P.body.y = -0.25 * d; P.body.sq = 1 - 0.04 * d; P.eye.lidL = P.eye.lidR = 0.6 * d; P.brow = { show: 1, tilt: 0, upL: -0.2, upR: -0.2 };
  }),
  bobA: pose((P, u, t) => {
    const b = sin(t * TAU * 1.67); P.head = [0.05 + 0.13 * b * b, 0.2, 0.08 * sin(t * TAU * 0.83)]; P.body.y = -0.14 * b * b; P.body.roll = 0.05 * sin(t * TAU * 0.83);
    P.L = hip(-1); P.R = hip(1); P.eye.lidL = P.eye.lidR = 0.12; P.turn = 0.1;
  }),
  danceA: pose((P, u, t) => {
    const b = t * TAU * 1.67, beat = sin(b) * sin(b);
    P.air = 0.28 * beat; P.body.roll = 0.16 * sin(b * 0.5); P.body.y = -0.2 * (1 - beat); P.turn = 0.18 * sin(b * 0.5); P.eye.happy = 1;
    P.L = W([-3.5, 5.4 + 1.0 * sin(b * 0.5), 1.9], [-0.2, 1, 0.15], { hand: 'open', beat: 0, drift: 0 }); P.R = W([3.5, 5.4 - 1.0 * sin(b * 0.5), 1.9], [0.2, 1, 0.15], { hand: 'open', beat: 0, drift: 0 });
    P.head = [0.05 * sin(b), 0.1 * sin(b * 0.5), 0.18 * sin(b * 0.5)];
  }),
  freezeA: pose((P, u) => {
    P.noBlink = true; P.L = W([-3.4, 6.6, 1.5], [-0.15, 1, 0.1], { hand: 'open', beat: 0, drift: 0 }); P.R = W([3.1, 4.6, 2.6], [0.4, 0.5, 0.6], { hand: 'point', beat: 0, drift: 0 });
    P.eye.gx = 0.65; P.head = [0, 0.3, 0.14]; P.body.roll = 0.14; P.eye.size = 1.08; P.turn = 0.12; P.brow = { show: 1, tilt: 0, upL: 0.4, upR: 0.1 };
  }),
  coverEyes: pose((P, u) => {
    const d = smooth((u - 0.02) / 0.2);
    P.R = W([0.95 + 2.3 * (1 - d), 7.75 - 2.4 * (1 - d), 3.6], [-1, 0.2, 0.25], { hand: 'open', beat: 0, drift: 0.12, pole: [1, -0.5, 0] });
    P.L = W([-0.95 - 2.3 * (1 - d), 7.75 - 2.4 * (1 - d), 3.6], [1, 0.2, 0.25], { hand: 'open', beat: 0, drift: 0.12, pole: [-1, -0.5, 0] });
    P.head = [0.04, 0.1, 0.05 * sin(u * 2.1)]; P.eye.lidL = P.eye.lidR = 0.7 * d; P.body.y = -0.05; P.turn = 0.1;
  }),
};

// Wrist position that puts the wing tip on a key: key is in laptop space, lift raises the tip off it.
const TIP = 2.35;
function onKey(lap, key, lift, f) {
  const [rx, ry] = lap.rot, [x, y, z] = key.map((v) => v * lap.s);
  const X = x * cos(ry) + z * sin(ry), Z0 = -x * sin(ry) + z * cos(ry);
  const Y = y * cos(rx) - Z0 * sin(rx), Z = y * sin(rx) + Z0 * cos(rx);
  const d = unit(f);
  return [lap.pos[0] + X - d[0] * TIP, lap.pos[1] + Y + lift - d[1] * TIP, lap.pos[2] + Z - d[2] * TIP];
}
const tapper = (lap, key, t, phase, f, side, speed = 3.6) => {
  const tap = (offset) => max(0, sin(t * TAU * speed + phase + offset));
  const lift = tap(0), curl = [0, 0.9, 1.8].map((offset) => 0.12 + 0.34 * tap(offset));
  return W(onKey(lap, key, 0.75 * lift, f), f, {
    hand: handPose('type', { curl, splay: 0.1, thumb: { curl: 0.3, out: 0.15 } }), n: [0, -1, -0.25], tuck: 0.95, bare: 1, beat: 0, drift: 0, pole: [side * 0.45, -1, -0.5],
  });
};

function laptopPose(P, u, list) {
  const lap = { pos: [0, 2.75, 4.3], rot: [0.55, 0, 0], s: 1.3 };
  P.props.laptop = lap;
  const a = max(0, sin(u * TAU * 3.6)), b = max(0, sin(u * TAU * 3.6 + PI));
  P.L = tapper(lap, [-0.85, 0.3, -0.05], u, 0, [0.2, -0.55, 0.8], -1);
  P.R = tapper(lap, [0.85, 0.3, -0.05], u, PI, [-0.2, -0.55, 0.8], 1);
  const glance = list ? smooth((u - 1.25) / 0.25) * (1 - smooth((u - 2.9) / 0.25)) : 0;
  P.body.pitch = 0.08 - 0.05 * glance; P.body.y = -0.2 + 0.1 * (a + b); P.body.roll = list ? -0.06 : 0.05;
  P.head = [0.08 - 0.16 * glance, -0.1 + 0.1 * sin(u * 2.1), (list ? -0.1 : 0.1) + 0.08 * glance * sin(u * 8)];
  P.eye.gy = 0.55 * (1 - glance); P.eye.gx = -0.15;
}

// ---------------------------------------------------------------- Sidekick (Atlas is on his -x side)
const buriedPose = (P, u, t, peek) => {
  const sink = smooth(u / 0.5);
  P.props.folder = { pos: [0, 3.55 + 0.14 * sin(t * 5.3), 3.95], rot: [-0.05, 0.12 * sin(t * 2.1), 0.07 * sin(t * 3.3)], s: 1.12, t };
  for (const [k, s] of [['L', -1], ['R', 1]]) P[k] = W([s * 3.35, 3.25 + 0.3 * sin(t * 6 + s), 3.2], [-s * 0.55, 0.12, 0.82], { ...still, spread: 0.4 });
  P.body = { x: 0, y: -0.45 * sink, z: 0, pitch: 0.1, yaw: 0, roll: 0.1 * sin(t * 2.7), sq: 1 - 0.08 * sink };
  P.headDrop = 0.55 * sink - 0.45 * peek;
  P.head = [peek ? -0.05 : 0.2, peek ? -0.55 : 0.24 * sin(t * 3.1), 0.14 * sin(t * 2.2)];
  P.eye.lidL = P.eye.lidR = 0.24; P.eye.slant = 0.8; P.eye.gx = peek ? -0.6 : 0.35 * sin(t * 4); P.eye.gy = peek ? -0.1 : 0.45; P.eye.pupil = 0.85;
  P.brow = { show: 1, tilt: -0.36, upL: 0.18, upR: 0.18 };
};

export const SIDE = {
  curious: pose((P, u) => {
    P.head = [0.02 + 0.1 * bump(u - 0.9, 0.4), -0.52, 0.2]; P.eye.gx = -0.5;
    P.L = W([-2.0, 4.0, 3.0], [0.75, 0.5, 0.3], { spread: 0.2 });
  }),
  shocked: pose((P, u, t) => {
    P.L = up(-1, 7.25 + 0.4 * sin(t * 17) * exp(-u * 1.8)); P.R = up(1, 7.25 + 0.4 * cos(t * 17) * exp(-u * 1.8));
    P.eye.size = 1.14; P.eye.pupil = 0.62; P.body.pitch = -0.15; P.air = hop(u, 1, 1.5, 0.36);
    P.head = [-0.1, -0.05 + 0.05 * sin(t * 21) * exp(-u), 0];
    P.brow = { show: 1, tilt: -0.1, upL: 0.62, upR: 0.62 };
  }),
  myPassword: pose((P, u, t) => {
    P.L = up(-1, 6.9, 4.5);
    const mine = bump(u - 0.22, 0.7);
    P.R = mine > 0.05 ? W([1.15, 3.65, 3.45], [-0.85, 0.3, 0.25], { spread: 0.7, pole: [1, -0.7, 0] }) : up(1, 7.1);
    const snapTo = back(u / 0.16);
    P.head = [-0.04, -0.72 * snapTo + 0.5 * smooth((u - 0.75) / 0.18), -0.16 + 0.34 * smooth((u - 0.75) / 0.2)];
    P.eye.size = 1.13; P.eye.pupil = 0.65; P.eye.gx = -0.5 * (1 - smooth((u - 0.75) / 0.2));
    P.body = { ...P.body, roll: -0.1, pitch: -0.08, yaw: -0.15 }; P.brow = { show: 1, tilt: -0.22, upL: 0.55, upR: 0.55 };
  }),
  spyglass: pose((P, u, t) => {
    const a = PI - 0.52 + 0.14 * sin(t * 1.9), pos = [-1.35, 7.85, 3.05];
    P.props.spyglass = { pos, rot: [0, -0.28 + 0.12 * sin(t * 1.3), a], s: 0.98, hold: 'L' };
    const grip = add(pos, [2.35 * cos(a), 2.35 * sin(a), 0.4]);
    P.L = W(add(grip, [0.05, -1.35, -0.55]), [-0.05, 1, 0.3], { ...still, spread: 0.2, pole: [-1, -0.8, 0] });
    P.head = [-0.08, -0.24 + 0.1 * sin(t * 1.9), 0.1]; P.eye.lidR = 0.82; P.brow = { show: 1, tilt: 0.2, upL: 0.1, upR: -0.18 };
    P.body.roll = 0.08; P.body.yaw = -0.14;
  }),
  awe: pose((P, u, t) => {
    P.L = W([-1.2, 6.6, 3.2], [0.35, 0.85, 0.3], { spread: 0.6 }); P.R = W([1.2, 6.6, 3.2], [-0.35, 0.85, 0.3], { spread: 0.6 });
    P.headDrop = -0.2;
    P.head = [-0.2, -0.3, 0.1 * sin(u * 3)]; P.eye.size = 1.14; P.eye.gx = -0.4; P.eye.gy = -0.55; P.eye.pupil = 0.8;
    P.body.pitch = -0.13; P.brow = { show: 1, tilt: 0, upL: 0.5, upR: 0.5 };
  }),
  leanin: pose((P, u) => {
    P.body = { ...P.body, roll: 0.2, yaw: -0.2, x: -0.35, pitch: 0.08 };
    P.head = [0.06, -0.55, 0.14 + 0.1 * sin(u * 4)]; P.eye.gx = -0.65; P.eye.size = 1.04;
    P.R = W([2.0, 3.6, 3.0], [-0.8, 0.3, 0.4]); P.L = W([-2.1, 3.9, 2.8], [0.75, 0.4, 0.35]);
  }),
  peek: pose((P, u) => {
    P.body = { ...P.body, roll: 0.14, pitch: 0.2, x: -0.3 };
    P.head = [0.22 + 0.1 * sin(u * 2.3), -0.58, 0.1]; P.eye.gx = -0.6; P.eye.gy = 0.35;
    P.L = W([-0.7, 3.5, 3.15], [0.9, 0.2, 0.35], { spread: 0.1, beat: 0 }); P.R = W([0.9, 3.35, 3.25], [-0.9, 0.25, 0.35], { spread: 0.1, beat: 0 });
  }),
  worriedTyping: pose((P, u) => {
    const lap = { pos: [0, 2.65, 4.2], rot: [0.55, 0, 0], s: 1.25 };
    P.props.laptop = lap;
    P.L = tapper(lap, [-0.8, 0.3, -0.05], u, 0, [0.2, -0.55, 0.8], -1, 4.3);
    P.R = tapper(lap, [0.8, 0.3, -0.05], u, PI, [-0.2, -0.55, 0.8], 1, 4.3);
    const check = bump(u - 1.5, 1.1);
    P.head = [0.24 - 0.2 * check, 0.1 - 0.65 * check, -0.14]; P.eye.gy = 0.4 * (1 - check); P.eye.gx = -0.5 * check;
    P.eye.lidL = P.eye.lidR = 0.2; P.eye.slant = 0.8; P.brow = { show: 1, tilt: -0.36, upL: 0.14, upR: 0.14 };
    P.body.pitch = 0.16; P.body.y = -0.2;
  }),
  question: pose((P, u) => {
    P.L = palmUp(-1, 3.6, 5.3 + 0.4 * bump(u - 1.0, 0.5), 2.6);
    P.R = hip(1); P.turn = -0.35; P.step = [-0.5, 0];
    P.head = [-0.02, -0.4 - 0.12 * sin(u * 2.6), -0.38 * back(u / 0.2)]; P.eye.gx = -0.45; P.eye.lidR = 0.12;
    P.brow = { show: 1, tilt: 0.1, upL: 0.5, upR: -0.06 }; P.body.roll = -0.1;
  }),
  skeptic: pose((P, u) => {
    P.L = W([1.15, 4.35, 3.2], [1, 0.18, 0.05], { spread: 0, beat: 0, drift: 0.2, pole: [-1, -0.6, 0.2] });
    P.R = W([-1.15, 3.85, 3.5], [-1, 0.2, 0.05], { spread: 0, beat: 0, drift: 0.2, pole: [1, -0.6, 0.2] });
    P.head = [0.05 + 0.1 * bump(u - 1.6, 0.5), -0.3, 0.14 + 0.06 * sin(u * 1.8)]; P.eye.lidL = P.eye.lidR = 0.42; P.eye.gx = -0.65;
    P.brow = { show: 1, tilt: 0.28, upL: -0.18, upR: 0.2 }; P.body.roll = -0.06;
  }),
  intrigued: pose((P, u) => {
    P.L = W([-1.9, 4.15, 3.35], [0.75, 0.6, 0.15], { point: 0.7, spread: 0 }); P.R = W([1.9, 3.3, 2.9], [-0.9, 0.05, 0.4], { spread: 0.1 });
    P.head = [-0.02 + 0.13 * bump(u - 1.6, 0.4) + 0.13 * bump(u - 2.7, 0.4), -0.45, -0.17]; P.eye.gx = -0.5;
    P.brow = { show: 1, tilt: 0, upL: 0.3, upR: 0.3 }; P.body.roll = 0.1;
  }),
  breachWatch: pose((P, u, t, c) => {
    const j = c.buzz;
    P.head = [-0.06, -0.58, 0.18 - 0.3 * j]; P.eye.gx = -0.6; P.eye.size = 1 + 0.12 * j; P.eye.pupil = 1 - 0.3 * j;
    P.body.roll = 0.1 - 0.18 * j; P.brow = { show: 1, tilt: -0.1, upL: 0.2 + 0.35 * j, upR: 0.2 + 0.35 * j };
    if (u > 3.2) { P.L = up(-1, 6.6); P.R = up(1, 6.6); P.air = hop(u - 3.2, 1, 1.1, 0.34); }
  }),
  who: pose((P, u) => {
    const me = bump(u - 0.3, 1.1); P.L = behind(-1);
    P.R = W([1.1 + 2.6 * (1 - me), 4.2, 3.2], [-0.75 + 1.5 * (1 - me), 0.4, 0.35], { point: 0.6 });
    P.head = [0, -0.4 + 0.75 * sin(u * 2.4), 0.12]; P.eye.gx = 0.5 * sin(u * 2.4);
  }),
  happy: pose((P, u, t) => {
    P.eye.happy = 1; P.air = 0.55 * abs(sin(u * 7.5)) * exp(-u * 0.35);
    P.L = W([-1.0, 4.6, 3.3], [0.6, 0.7, 0.4], { spread: 0.4 }); P.R = W([1.0, 4.6, 3.3], [-0.6, 0.7, 0.4], { spread: 0.4 });
    P.head = [-0.1, -0.2, 0.2 * sin(u * 5)];
  }),
  sideEye: pose((P, u) => {
    P.eye.lidL = P.eye.lidR = 0.36; P.eye.gx = -0.7; P.brow = { show: 1, tilt: 0.18, upL: -0.12, upR: 0.22 };
    P.head = [0.04, -0.2 - 0.22 * sin(u * 1.4), -0.14]; P.body.yaw = 0.1;
    P.L = W([-2.0, 4.6, 3.2], [0.7, 0.65, 0.2], { point: 0.6 });
  }),
  buried: pose((P, u, t) => buriedPose(P, u, t, 0)),
  buriedPeek: pose((P, u, t) => buriedPose(P, u, t, 1)),
  drumroll: pose((P, u, t) => {
    const d = sin(t * 28);
    P.L = W([-1.65, 4.3 + 0.28 * d, 3.5], [0.9, 0.2, 0.3], { spread: 0.7, beat: 0 }); P.R = W([1.65, 4.3 - 0.28 * d, 3.5], [-0.9, 0.2, 0.3], { spread: 0.7, beat: 0 });
    P.head = [0.04, -0.58, 0.1]; P.eye.gx = -0.65; P.body = { ...P.body, roll: 0.16, x: -0.3, y: 0.07 * d }; P.brow = { show: 1, tilt: -0.15, upL: 0.3, upR: 0.3 };
  }),
  cheer: pose((P, u, t) => {
    P.L = up(-1, 7.2 + 0.45 * sin(t * 12)); P.R = up(1, 7.2 + 0.45 * cos(t * 12));
    P.eye.happy = 1; P.air = hop(u, 3, 1.5, 0.4); P.head = [-0.12, -0.15, 0.16 * sin(u * 6)];
  }),
  thumbsUp: pose((P, u) => {
    P.L = thumbsUpW(-1, [-4.6, 4.55 + 0.2 * sin(u * 5), 2.7]);
    P.head = [0.03 + 0.13 * max(0, sin(u * 4.4)), -0.42, 0.1]; P.eye.gx = -0.4;
  }),
  laugh: pose((P, u) => {
    P.eye.happy = 1; P.body.y = 0.28 * abs(sin(u * 11)); P.body.pitch = -0.18; P.turn = 0.2;
    P.head = [-0.2 + 0.1 * sin(u * 11), -0.25, 0.14 * sin(u * 3.5)];
    P.L = W([-1.4, 3.1, 2.9], [0.8, -0.2, 0.5], { spread: 0.5 }); P.R = W([1.4, 3.1, 2.9], [-0.8, -0.2, 0.5], { spread: 0.5 });
  }),
  askMe: pose((P, u) => {
    P.R = W([1.0, 4.4, 3.45], [-0.8, 0.45, 0.25], { point: 0.8, pole: [1, -0.7, 0] });
    P.head = [0, -0.25, -0.34]; P.brow = { show: 1, tilt: 0, upL: 0.5, upR: 0.15 };
  }),
  wave: pose((P, u) => {
    const w = sin(u * 12);
    P.L = W([-4.4 + 0.55 * w, 7.0, 1.7], [-0.2 + 0.55 * w, 1, 0.1], { hand: flutter(u), beat: 0 });
    P.eye.happy = 1; P.head = [-0.03, 0.05, 0.18 + 0.06 * w]; P.air = hop(u - 0.8, 1, 0.8, 0.36);
  }),
  // ---- Atlas & Pip skits
  knock: pose((P, u) => {
    const tap = u < 1.1 ? Math.max(0, sin(u * TAU * 2.6)) : 0;
    P.L = W([-4.0 - 0.9 * tap, 7.3, 0.4], [-1, 0.1, 0.12], { hand: 'fist', beat: 0, drift: 0, n: [0, 0, 1], pole: [-1, 0.3, 0.3] });
    P.R = hip(1); P.turn = -0.3; P.head = [0.02, -0.45, 0.08 + 0.06 * tap]; P.eye.gx = -0.45; P.brow = { show: 1, tilt: 0, upL: 0.3, upR: 0.3 }; P.body.roll = -0.08;
  }),
  gleeful: pose((P, u, t) => {
    P.eye.happy = 1; P.air = 0.3 * abs(sin(u * 9)) * exp(-u * 0.9); P.turn = -0.2; P.head = [-0.06, -0.35, 0.12 * sin(u * 5)];
    P.L = W([-1.2, 4.4, 3.3], [0.6, 0.6, 0.4], { hand: 'open', beat: 0.4 }); P.R = W([1.3, 4.2, 3.3], [-0.6, 0.6, 0.4], { hand: 'open', beat: 0.4 });
  }),
  stare: pose((P, u) => {
    P.noBlink = true; P.turn = -0.25; P.head = [0.04, -0.5, 0]; P.body.pitch = 0.1; P.eye.size = 1.12; P.eye.pupil = 0.55; P.eye.gx = -0.15;
    P.brow = { show: 1, tilt: 0.1, upL: 0.0, upR: 0.0 }; P.L = hip(-1); P.R = hip(1);
  }),
  stareTwitch: pose((P, u) => {
    P.noBlink = true; P.turn = -0.25; const j = u > 0.25 ? 1 : 0;
    P.head = [0.06, -0.5, 0.03 * sin(u * 33) * j]; P.body.pitch = 0.12; P.eye.size = 1.16; P.eye.pupil = 0.44; P.eye.gx = -0.15;
    P.eye.lidR = 0.16 * abs(sin(u * 21)) * j; P.brow = { show: 1, tilt: -0.28, upL: 0.5, upR: 0.2 }; P.L = hip(-1); P.R = hip(1);
  }),
  caught: pose((P, u) => {
    P.L = W([-3.3, 6.0, 2.0], [-0.85, 0.16, 0.4], { hand: 'point', beat: 0, drift: 0.1, pole: [-1, -0.2, 0.2] }); P.R = up(1, 6.6, 4.1);
    P.eye.size = 1.16; P.eye.pupil = 0.8; P.turn = -0.35; P.head = [-0.08, -0.5, 0.1]; P.air = hop(u, 1, 0.7, 0.34); P.brow = { show: 1, tilt: -0.1, upL: 0.55, upR: 0.55 };
  }),
  proud: pose((P, u) => {
    P.L = hip(-1); P.R = hip(1); P.eye.happy = 1; P.turn = -0.15; P.body.pitch = -0.13; P.head = [-0.14, -0.22, 0.1 * sin(u * 2.2)]; P.air = 0.1 * abs(sin(u * 6)) * exp(-u);
  }),
  idea: pose((P, u) => {
    P.L = W([-3.0, 7.6 + 0.1 * sin(u * 5), 2.4], [-0.1, 1, 0.12], { hand: 'point', beat: 0, drift: 0.1, n: [0, 0, 1], pole: [-1, -0.5, -0.3] }); P.R = hip(1);
    P.head = [-0.05, -0.35, 0.2]; P.turn = -0.2; P.eye.size = 1.1; P.brow = { show: 1, tilt: 0, upL: 0.6, upR: 0.3 };
  }),
  sagP: pose((P, u) => {
    const d = smooth(u / 0.5);
    P.body.y = -0.4 * d; P.body.sq = 1 - 0.07 * d; P.headDrop = 0.4 * d; P.eye.lidL = P.eye.lidR = 0.42 * d; P.eye.slant = 0.8 * d; P.brow = { show: 1, tilt: -0.3 * d, upL: 0.15, upR: 0.15 };
    P.L = W([-2.5, 2.4, 0.8], [-0.08, -1, 0.15], { spread: 0, beat: 0.2 }); P.R = W([2.5, 2.4, 0.8], [0.08, -1, 0.15], { spread: 0, beat: 0.2 }); P.head = [0.12 * d, -0.2, 0.05]; P.turn = -0.1;
  }),
  danceP: pose((P, u, t) => {
    const b = t * TAU * 1.67, beat = sin(b) * sin(b);
    P.air = 0.55 * beat; P.body.roll = 0.2 * sin(b * 0.5); P.body.sq = 1 + 0.05 * (beat - 0.5); P.eye.happy = 1; P.turn = -0.1 + 0.22 * sin(b * 0.5);
    P.L = up(-1, 6.4 + 0.9 * sin(b * 0.5), 4.1); P.R = up(1, 6.4 - 0.9 * sin(b * 0.5), 4.1); P.head = [0.1 * sin(b), -0.1 + 0.12 * sin(b * 0.5), 0.22 * sin(b * 0.5)];
  }),
  earCup: pose((P, u) => {
    P.L = W([-3.0, 8.1, 1.4], [0.25, 1, 0.1], { hand: 'open', beat: 0, drift: 0.1, pole: [-1, 0.2, 0.2] }); P.R = hip(1);
    P.turn = -0.25; P.head = [0, -0.5, 0.2 + 0.05 * sin(u * 3)]; P.eye.gx = -0.45; P.eye.size = 1.05; P.brow = { show: 1, tilt: 0, upL: 0.5, upR: 0.15 };
  }),
  coverEyes: pose((P, u) => {
    const d = smooth((u - 0.02) / 0.2);
    P.L = W([-0.95 - 2.3 * (1 - d), 7.6 - 2.4 * (1 - d), 3.7], [1, 0.2, 0.25], { hand: 'open', beat: 0, drift: 0.12, pole: [-1, -0.5, 0] });
    P.R = W([0.95 + 2.3 * (1 - d), 7.6 - 2.4 * (1 - d), 3.7], [-1, 0.2, 0.25], { hand: 'open', beat: 0, drift: 0.12, pole: [1, -0.5, 0] });
    P.head = [0.05, -0.1, 0.05 * sin(u * 2.4)]; P.eye.lidL = P.eye.lidR = 0.7 * d; P.turn = -0.1;
  }),
  peekOut: pose((P, u) => {
    const d = smooth(u / 0.35);
    P.L = W([-0.95 - 2.0 * d, 7.6 - 2.2 * d, 3.7 - 0.6 * d], [1, 0.2, 0.25], { hand: 'open', beat: 0, drift: 0.12, pole: [-1, -0.5, 0] }); P.R = W([1.0 + 2.3 * d, 5.2, 3.2], [0.3, 0.6, 0.5], { hand: 'open', beat: 0.3, n: [0, 0.4, 0.9] });
    P.eye.size = 1.1; P.turn = -0.15; P.head = [-0.05, -0.4, 0.1]; P.brow = { show: 1, tilt: 0, upL: 0.5, upR: 0.4 };
  }),
};

// ---------------------------------------------------------------- sentence accents
// One held pose per sentence, layered on the beat's pose. A wing that holds a prop or types keeps doing so; if the
// beat has a prop the wings work together on (a laptop, a folder), only the body and head take the accent.
const ACCENT = {
  present: { pitch: 0.04, roll: 0.03, head: [0.03, 0.1, 0.08] },
  point: { pitch: 0.08, roll: 0, head: [0.06, 0, -0.06] },
  hip: { pitch: -0.04, roll: -0.04, head: [-0.05, 0.08, 0.1] },
  up: { pitch: -0.03, roll: 0.02, head: [-0.08, 0, 0.05] },
  open: { pitch: 0, roll: 0, head: [0.02, 0, 0.1], y: 0.12 },
  shrug: { pitch: 0.02, roll: 0, head: [0.04, 0, 0.14], y: 0.1 },
};
function accentPose(P, a, name, who, t) {
  const busy = { L: false, R: false };
  for (const pr of Object.values(P.props || {})) { if (pr && pr.hold) busy[pr.hold] = true; else if (pr) busy.L = busy.R = true; }
  if (/typ/i.test(name)) busy.L = busy.R = true;
  const free = ['R', 'L'].filter((k) => !busy[k]);
  let v = a.variant;
  if ((v === 'open' || v === 'shrug') && free.length < 2) v = 'present';
  const B = ACCENT[v], flip = a.n % 2 ? 1 : -1;
  const Q = { ...P, body: { ...P.body }, head: [...P.head] };
  Q.body.pitch += B.pitch; Q.body.roll += B.roll * flip; Q.body.y += B.y || 0;
  Q.head = Q.head.map((h, i) => h + B.head[i] * (i ? flip : 1));
  if (!free.length) return Q;
  if (v === 'open') { Q.L = up(-1, 6.4, 4.3); Q.R = up(1, 6.4, 4.3); }
  else if (v === 'shrug') { Q.L = palmUp(-1, 3.7, 4.4, 2.4); Q.R = palmUp(1, 3.7, 4.4, 2.4); }
  else {
    // the wing nearer the middle of the frame gestures: Atlas (on the left) uses his right, Pip her left
    const pref = who === 'atlas' ? 'R' : 'L', key = free.includes(pref) ? pref : free[0], s = key === 'R' ? 1 : -1;
    Q[key] = v === 'present' ? palmUp(s) : v === 'point' ? pointCam(s) : v === 'hip' ? hip(s) : GESTURES.pointUp(s, t - a.hit);
  }
  return Q;
}

// ---------------------------------------------------------------- blending
function lerp(a, b, k) {
  if (typeof b === 'number') return a + (b - a) * k;
  if (typeof b === 'string' || typeof b === 'boolean' || b == null) return k < 0.5 ? a : b;
  if (Array.isArray(b)) return b.map((v, i) => lerp(a[i], v, k));
  const o = {};
  for (const key in b) o[key] = key === 'props' || a == null || a[key] === undefined ? b[key] : lerp(a[key], b[key], k);
  return o;
}

export function makeAnimator({ env, words, segments, beats: BEATS, buzz: buzzes, ev = {}, gestures = [], sentences = [], stress = [] }) {
  const FPS = 30;
  const speakerAt = (t) => segments.find((s) => t >= s.start - 0.02 && t < s.start + s.dur + 0.02)?.who || null;
  const seg = (t) => segments.findIndex((s) => t >= s.start && t < s.start + s.dur);

  // Jaw: per-frame RMS of the final mix, normalised per segment, gated, with fast attack/release.
  const jaw = new Float32Array(env.length);
  const peaks = segments.map((s) => {
    const v = env.slice(Math.round(s.start * FPS), Math.round((s.start + s.dur) * FPS)).sort((a, b) => a - b);
    return v[Math.floor(v.length * 0.93)] || 1;
  });
  let j = 0;
  for (let i = 0; i < env.length; i++) {
    const k = seg(i / FPS), x = k < 0 ? 0 : env[i] / peaks[k];
    const target = x < 0.1 ? 0 : min(1, ((x - 0.1) / 0.85) ** 0.8);
    j += (target - j) * (target > j ? 0.88 : 0.8);
    jaw[i] = j < 0.035 ? 0 : j;
  }
  const speakerWords = { atlas: [], side: [] };
  words.forEach((w) => { const who = speakerAt(w.s + 0.04); if (who) speakerWords[who].push(w.s); });
  const stressWords = { atlas: stress.filter((x) => x.who === 'atlas').map((x) => x.s), side: stress.filter((x) => x.who === 'side').map((x) => x.s) };
  const wordPulse = (who, t) => {
    let p = 0, tilt = 0;
    stressWords[who].forEach((s, i) => { const b = bump(t - s + 0.04, 0.36); if (b) { p = max(p, b); tilt += b * (i % 2 ? 1 : -1); } });
    return [p, tilt];
  };

  // A new pose on every sentence, hit on its stressed word. Sentences that open a beat already get the beat's pose.
  const beatTimes = BEATS.map((b) => b[0]);
  const accents = { atlas: [], side: [] };
  sentences.forEach((x) => {
    if (beatTimes.some((b) => b >= x.s - 0.15 && b <= x.hit + 0.15)) return;
    const list = accents[x.who], n = list.length;
    list.push({ ...x, variant: x.q ? 'shrug' : ['present', 'point', 'hip', 'up', 'open'][n % 5], n });
  });
  for (const who of ['atlas', 'side']) accents[who].forEach((a, i, L) => {
    const nextBeat = beatTimes.find((b) => b > a.hit) ?? 1e9, next = L[i + 1]?.hit ?? 1e9;
    a.end = min(nextBeat, next, a.e + 0.6);
    a.chain = i > 0 && L[i - 1].end >= a.hit - 0.02;
  });
  const loud = (i) => { let s = 0; for (let k = -4; k <= 4; k++) s += jaw[clamp(i + k, 0, jaw.length - 1)]; return s / 9; };

  // Blinks at random intervals (seeded, so every render is identical), with the odd double blink.
  const blinks = {};
  for (const [who, seed0] of [['atlas', 17], ['side', 41]]) {
    let s = seed0; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    const list = []; let t = 0.5 + r() * 1.5;
    while (t < env.length / FPS + 5) { list.push(t); if (r() < 0.2) list.push(t + 0.26); t += 2.0 + r() * 3.2; }
    blinks[who] = list;
  }
  // Listener reactions: a small nod and brow lift on every third word of the other owl.
  const reactTo = (who, t) => {
    let r = 0;
    speakerWords[who].forEach((s, i) => { if (i % 3 === 1) r = max(r, bump(t - s - 0.15, 0.42)); });
    return r;
  };
  const otherSeg = (who, t) => segments.find((s) => s.who !== who && t >= s.start - 0.15 && t < s.start + s.dur + 0.45);

  function rawOwl(who, t, frame) {
    const table = who === 'atlas' ? ATLAS : SIDE, col = who === 'atlas' ? 1 : 2;
    let k = 0;
    while (k + 1 < BEATS.length && t >= BEATS[k + 1][0]) k++;
    const buzz = buzzes.reduce((m, [at, d]) => max(m, bump(t - at, d)), 0);
    const ctx = { buzz: clamp(buzz * 1.5), ev };
    const run = (i) => {
      const P = table[BEATS[i][col]](max(0, t - BEATS[i][0]), t, ctx);
      const cue = BEATS[i][5]?.[who];
      if (cue) for (const [limb, shape] of Object.entries(cue)) {
        // The typing pose already supplies per-finger timing; the cue labels that intent without flattening it.
        const spec = typeof shape === 'string' ? { shape } : shape;
        if (spec.shape === 'type' && P[limb].hand?.name === 'type') continue;
        P[limb].hand = handPose(spec.shape);
        if (spec.aim) {
          P[limb].f = unit(spec.aim.map((v, axis) => v - P[limb].p[axis]));
          P[limb].drift = 0;
        }
      }
      return P;
    };
    const name = BEATS[k][col], u = t - BEATS[k][0];
    let P = run(k);
    // hard pose change on the cut: a 0.2 s snap with overshoot (slower when sagging into the catch)
    const changed = k > 0 && BEATS[k - 1][col] !== name;
    const dur = name === 'unimpressed' ? 0.52 : 0.42;
    if (k > 0 && BEATS[k - 1][col] === name) P = table[name](t - BEATS[k - 1][0], t, ctx);
    if (changed && u < dur) {
      const prev = run(k - 1), e = snapIn(u / dur), props = P.props, target = { L: P.L.p, R: P.R.p };
      P = lerp(prev, P, e);
      // wrists travel in an arc around the body instead of cutting through it
      const lift = sin(PI * clamp(u / dur));
      [['L', -1], ['R', 1]].forEach(([key, s]) => {
        const d = Math.hypot(...target[key].map((v, i) => v - prev[key].p[i])), arc = lift * min(1.5, d * 0.45);
        P[key].p = add(P[key].p, [s * arc, 0.3 * arc, 0.9 * arc]);
      });
      P.body.sq *= 1 - 0.05 * lift;
      P.props = {};
      for (const key in props) {
        const a = prev.props[key], b = props[key];
        P.props[key] = a ? { ...b, pos: lerp(a.pos, b.pos, e), rot: lerp(a.rot, b.rot, e) } : { ...b, s: b.s * (0.45 + 0.55 * e) };
      }
      for (const key of ['lidL', 'lidR', 'happy', 'low']) P.eye[key] = clamp(P.eye[key]);
    }

    // ---- sentence accents
    const A = accents[who].filter((a) => t >= a.hit && t < a.end + 0.3 && a.hit >= BEATS[k][0]).at(-1);
    if (A) {
      const base0 = P, cur = accentPose(base0, A, name, who, t);
      if (t < A.end) {
        const from = A.chain ? accentPose(base0, accents[who][A.n - 1], name, who, t) : base0;
        P = lerp(from, cur, snapIn((t - A.hit) / 0.4));
      } else P = lerp(cur, base0, smooth((t - A.end) / 0.42));
      P.props = base0.props; P.eye = base0.eye; P.brow = base0.brow;
    }

    // ---- timed gestures (counting, pointing...) blend over whichever wing they name
    for (const g of gestures) {
      if (g.who !== who || t < g.at || t > g.at + g.dur) continue;
      const k = smooth((t - g.at) / 0.3) * (1 - smooth((t - g.at - g.dur + 0.3) / 0.3)), key = g.side || 'R', s = key === 'R' ? 1 : -1;
      P[key] = lerp(P[key], GESTURES[g.kind](s, t - g.at, g), k);
    }
    // ---- continuous layers
    const ph = who === 'atlas' ? 0 : 2.1;
    const breathe = sin(t * TAU * 0.46 + ph);
    P.body.sq *= 1 + 0.014 * breathe;
    P.body.roll += 0.012 * sin(t * 1.17 + ph);
    P.body.yaw += 0.018 * sin(t * 0.83 + ph * 2);
    P.body.x += 0.03 * sin(t * 1.43 + ph);
    P.head[0] += 0.015 * sin(t * 1.9 + ph);
    P.head[1] += 0.025 * sin(t * 1.31 + ph * 3);
    P.head[2] += 0.05 * sin(t * PI / 2 + ph);

    const speaking = speakerAt(t) === who;
    let pulse = 0, tilt = 0, amp = 0;
    if (speaking) { [pulse, tilt] = wordPulse(who, t); amp = loud(frame); }
    P.head[0] += 0.14 * pulse - 0.09 * amp;
    P.head[2] += 0.085 * tilt;
    P.body.y += 0.14 * pulse;
    P.body.pitch += 0.045 * amp;
    const os = otherSeg(who, t);
    if (!speaking && os) {
      // listening: head and eyes track the speaker, small reactions mid-line
      const side = who === 'atlas' ? 1 : -1;
      const w = smooth((t - os.start + 0.15) / 0.35) * (1 - smooth((t - os.start - os.dur) / 0.45));
      const r = reactTo(os.who, t);
      P.head[1] += side * 0.38 * w;
      P.eye.gx += (side * 0.6 - P.eye.gx) * 0.6 * w;
      P.head[0] += 0.1 * r * w; P.head[2] += side * 0.06 * r * w;
      P.brow.upL += 0.06 * r * w; P.brow.upR += 0.06 * r * w;
    }

    [['L', -1], ['R', 1]].forEach(([key, s]) => {
      const w = P[key], d = w.drift * (speaking ? 0.35 : 0.2), b = w.beat * pulse;
      // fingers squeeze a little on stressed words and fidget slightly between them
      if (w.hand && w.hand.curl) w.hand = { ...w.hand, curl: w.hand.curl.map((c, i) => clamp(c + 0.2 * b + 0.015 * sin(t * 1.7 + i * 2 + s))) };
      w.p = [
        w.p[0] + d * 0.2 * sin(t * 2.7 + s + ph) + s * 0.16 * b + w.jab * pulse * w.f[0],
        w.p[1] + d * 0.24 * sin(t * 3.3 + s * 2 + ph) + 0.55 * b + w.jab * pulse * w.f[1],
        w.p[2] + d * 0.18 * sin(t * 2.1 + s + ph) + 0.3 * b + w.jab * pulse * w.f[2],
      ];
      w.f = add(w.f, [d * 0.09 * sin(t * 3.9 + s), 0.12 * b, d * 0.08 * cos(t * 3.1 + s)]);
    });

    // blinks
    P.eye.blink = !P.noBlink && blinks[who].some((b) => t >= b && t < b + 0.13) && !P.eye.happy ? 1 : 0;
    P.eye.happy = P.eye.happy > 0.5 ? 1 : 0;
    P.head[1] = max(-1.0, min(1.0, P.head[1]));
    // the beak leads the sound by one frame, which reads as tighter sync
    P.jaw = speaking || (who === speakerAt(t - 0.05)) ? jaw[min(jaw.length - 1, frame + 1)] : 0;
    // only the speaker's beak moves; a listener may hold a still gasp or grin
    if (!speakerAt(t) || !speaking) {
      if (name === 'shocked' && u < 0.8) P.jaw = 0.5;
      if (name === 'laugh' || name === 'cheer' || name === 'happy') P.jaw = 0.38;
    }
    P.name = name;
    return P;
  }
  // Light smoothing: each frame blends in a little of the previous frame's raw pose, which removes jitter but keeps
  // the snap of every pose change. The beak, eyes and props stay on the current frame, so lip-sync is exact.
  const W6 = [1, 0.65, 0.38, 0.2];
  function evalOwl(who, t, frame) {
    const now = rawOwl(who, t, frame);
    let P = now, total = 1;
    for (let k = 1; k < W6.length; k++) {
      if (frame - k < 0) break;
      total += W6[k];
      P = lerp(P, rawOwl(who, t - k / FPS, frame - k), W6[k] / total);
    }
    P.jaw = now.jaw; P.eye = now.eye; P.brow = now.brow; P.props = now.props; P.name = now.name;
    P.L.hand = now.L.hand && P.L.hand ? lerp(now.L.hand, P.L.hand, 0.5) : now.L.hand;
    P.R.hand = now.R.hand && P.R.hand ? lerp(now.R.hand, P.R.hand, 0.5) : now.R.hand;
    return P;
  }
  return { evalOwl, jaw, speakerAt };
}

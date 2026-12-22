// Camera shots. Each beat names one ('two', 'wide', 'high', 'full:atlas', 'mcu:atlas', 'close:side', 'low:atlas', 'ots:side',
// 'orbit:atlas', 'push:side', 'dutch:atlas', 'side3q'); the camera cuts on the beat and keeps moving inside the shot.
//
// Framing is solved, not guessed. A shot only says WHO is in it, the ANGLE, and the SIZE (how many owl-units tall the
// free part of the frame is). The solver then moves the camera so that:
//   - the tallest subject's head sits just under the on-screen graphics (or the top safe line), with headroom;
//   - every subject fits the 9:16 width with a margin (two-shots pull back until both owls fit);
//   - a single owl gets lead room on the side it faces.
// The camera looks straight down its own axis (no lens shift), so verticals and the horizon read naturally.
import * as THREE from 'three';

const { sin, cos, max, min, PI, tan } = Math;
const clamp = (x, a = 0, b = 1) => min(b, max(a, x));
const ease = (x) => { x = clamp(x); return x * x * (3 - 2 * x); };
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const FH = 1920, FW = 1080;
export const SAFE_TOP = 170; // Instagram's top bar and the hook's breathing room
const CAP_TOP = 1466; // a caption bubble is never placed higher than this line; the speaker's open beak has to stay above it

// Static silhouette of an owl standing on its mark (owl units before scaling). Static on purpose: framing that chased
// every wing flap would bob the camera.
const SIL = { atlas: { top: 10.75, eye: 7.7, head: 3.0, body: 3.45 }, side: { top: 10.45, eye: 7.6, head: 3.05, body: 3.45 } };
function silhouette(marks, who) {
  const m = marks[who], s = m.s, S = SIL[who];
  return {
    tops: [V(m.x, S.top * s, m.z), V(m.x - S.head * 0.6 * s, (S.top - 0.6) * s, m.z), V(m.x + S.head * 0.6 * s, (S.top - 0.6) * s, m.z)],
    sides: [V(m.x - S.head * s, S.eye * s, m.z), V(m.x + S.head * s, S.eye * s, m.z), V(m.x - S.body * s, 4.2 * s, m.z), V(m.x + S.body * s, 4.2 * s, m.z)],
    eye: V(m.x, S.eye * s, m.z + 2 * s), face: V(sin(m.yaw), 0, cos(m.yaw)),
  };
}
const fwd = (yaw, pitch) => V(-sin(yaw) * cos(pitch), -sin(pitch), -cos(yaw) * cos(pitch));

// marks: { atlas: {x, z, yaw, s}, side: {...} } — where each owl stands and which way it faces
export function makeShots(marks, { steady = false } = {}) {
  const other = (w) => (w === 'atlas' ? 'side' : 'atlas');
  const both = ['atlas', 'side'];
  // returns a framing spec for shot `spec` at progress k (0..1); n alternates the drift direction
  return function shot(spec, k, dur, n) {
    const [type, who = 'atlas'] = spec.split(':');
    // steady: frontal angles and only a slow sway, so the poses carry the energy
    const m = marks[who] || marks.atlas, dir = (n % 2 ? 1 : -1) * (steady ? 0.2 : 1), sideSign = who === 'atlas' ? -1 : 1, ya = steady ? 0.55 : 1;
    const one = who === 'both' ? both : [who];
    switch (type) {
      case 'wide': return { f: fwd(dir * (0.16 - 0.32 * ease(k)), 0.16), who: both, span: 21 - 1.5 * k, head: 1.6, fov: 40, roll: 0, margin: 0.07 };
      case 'two': return { f: fwd(dir * (0.12 - 0.24 * k), 0.08), who: both, span: 15 - 1 * k, head: 1.0, fov: 38, roll: 0, margin: 0.035 };
      case 'side3q': return { f: fwd(-sideSign * 0.75 + dir * 0.1 * k, 0.12), who: both, span: 15 - 1 * k, head: 1.0, fov: 38, roll: 0, margin: 0.035 };
      case 'high': return { f: fwd(m.yaw * 0.5 + dir * 0.15 * k, 0.62), who: one, span: 15 - 1.2 * k, head: 1.2, fov: 42, roll: 0, margin: 0.06 };
      case 'full': return { f: fwd(m.yaw * 0.4 + dir * 0.1 * (k - 0.5), 0.07), who: [who], span: 14 - 0.8 * ease(k), head: 1.1, fov: 38, roll: 0, sx: 0.5 };
      case 'mcu': return { f: fwd(m.yaw * 0.6 * ya + dir * 0.1 * (k - 0.5), 0.05), who: [who], span: 10.5 - 1.0 * ease(k), head: 0.75, fov: 38, roll: 0, lead: 1 };
      case 'close': return { f: fwd(m.yaw * 0.7 * ya + dir * 0.06 * k, 0.03), who: [who], span: 7.6 - 0.6 * k, head: 0.5, fov: 36, roll: 0, lead: 1 };
      case 'dutch': return { f: fwd(m.yaw * 0.6 - dir * 0.12, 0.04), who: [who], span: 10 - 0.7 * k, head: 0.85, fov: 38, roll: dir * 0.15, lead: 1 };
      case 'low': return { f: fwd(m.yaw * 0.5 - sideSign * 0.25 + dir * 0.08 * k, -0.28), who: [who], span: 13.5 - 1.0 * k, head: 2.6, fov: 46, roll: -sideSign * 0.03, lead: 1 };
      case 'orbit': return { f: fwd(m.yaw * 0.6 + sideSign * (0.55 - 1.0 * ease(k)), 0.1), who: [who], span: 12, head: 1.1, fov: 40, roll: 0, lead: 1 };
      case 'ots': // a "dirty single": from the other owl's side, so this owl turns three-quarters to us and the other's shoulder can edge into frame
        return { f: fwd(m.yaw * 0.4 - sideSign * 0.55 + dir * 0.03 * k, 0.06), who: [who], span: 10.5 - 0.6 * k, head: 0.8, fov: 38, roll: 0, sx: 0.5 + sideSign * 0.07 };
      case 'push': { // a slow dolly in on `who`: from waist-up to a close-up
        const e = ease(k);
        return { f: fwd(m.yaw * 0.5 * ya * e, 0.07), who: [who], span: 14 - min(6.4, 4 * dur) * e, head: 1.2 - 0.7 * e, fov: 40 - 4 * e, roll: 0, lead: 1 };
      }
      default: throw new Error('unknown shot ' + spec);
    }
  };
}

// Solve camera position for a framing spec. `top` = first free pixel row under the graphics.
export function solveShot(S, marks, top, aspect = FW / FH, held = null) {
  if (S.blend) {
    const a = solveShot(S.blend[0], marks, top, aspect, held), b = solveShot(S.blend[1], marks, top, aspect, held);
    return { pos: a.pos.clone().lerp(b.pos, S.k), f: a.f.clone().lerp(b.f, S.k).normalize(), fov: a.fov + (b.fov - a.fov) * S.k, roll: a.roll + (b.roll - a.roll) * S.k };
  }
  const f = S.f.clone().normalize(), r = f.clone().cross(V(0, 1, 0)).normalize(), u = r.clone().cross(f);
  const tanV = tan((S.fov / 2) * PI / 180), tanH = tanV * aspect;
  const sil = S.who.map((w) => silhouette(marks, w));
  const Q = sil.reduce((a, s) => a.add(s.eye), V(0, 0, 0)).multiplyScalar(1 / sil.length);
  const top0 = clamp(top, SAFE_TOP, FH * 0.55), Hreg = FH - top0;
  // size: `span` owl-units fill the free region; pull back further if the subjects don't fit the width
  let d = (S.span * FH) / (2 * Hreg * tanV);
  const pts = sil.flatMap((s) => [...s.tops, ...s.sides]);
  // a wide prop held out to the side ({ who: [x, y, z] in owl units }) has to stay inside the frame too
  for (const w of S.who) if (held?.[w]) { const m = marks[w], [x, y, z] = held[w]; pts.push(V(m.x + (x * cos(m.yaw) + z * sin(m.yaw)) * m.s, y * m.s, m.z + (z * cos(m.yaw) - x * sin(m.yaw)) * m.s)); }
  const xs = pts.map((p) => p.clone().sub(Q).dot(r)), xmin = min(...xs), xmax = max(...xs);
  // a held prop sits nearer the lens than the owl, so it reads bigger than its flat width: give it more room
  const margin = S.who.some((w) => held?.[w]) ? 0.14 : S.margin ?? 0.06;
  d = max(d, (xmax - xmin) / (2 * (1 - 2 * margin) * tanH));
  // horizontal: centre the group, or give a single owl lead room on the side it faces
  let sx = S.sx ?? 0.5;
  if (S.sx == null && S.lead && sil.length === 1) { const fr = sil[0].face.dot(r); sx = fr > 0.12 ? 0.44 : fr < -0.12 ? 0.56 : 0.5; }
  const X = 2 * sx - 1;
  // vertical: the highest head (plus headroom) lands on the top line
  const Yt = 1 - (2 * top0) / FH;
  const headLine = (dist) => {
    let o = -1e9;
    for (const s of sil) for (const p of s.tops) {
      const rel = p.clone().add(V(0, S.head, 0)).sub(Q), z = rel.dot(f) + dist;
      o = max(o, rel.dot(u) - Yt * z * tanV);
    }
    return o;
  };
  // one owl talking: pull back until its open beak sits above the caption line, so the bubble never covers the mouth
  if (S.who.length === 1) {
    const m = marks[S.who[0]], chin = V(m.x, 5.5 * m.s, m.z + 3 * m.s).sub(Q); // 5.5: room for a nod or a lean
    const chinY = (dist) => { const z = chin.dot(f) + dist; return (1 - (chin.dot(u) - headLine(dist)) / (z * tanV)) * FH / 2; };
    for (let i = 0; i < 60 && chinY(d) > CAP_TOP; i++) d *= 1.02;
  }
  const oy = headLine(d), oxd = (xmin + xmax) / 2 - X * d * tanH;
  const pos = Q.clone().addScaledVector(f, -d).addScaledVector(r, oxd).addScaledVector(u, oy);
  pos.y = max(pos.y, 0.9);
  return { pos, f, fov: S.fov, roll: S.roll || 0 };
}

// Place the camera on a solved shot, with a light handheld drift.
export function placeCamera(cam, C, t) {
  const shake = V(0.012 * sin(t * 1.1) + 0.004 * sin(t * 2.2), 0.012 * sin(t * 1.3 + 1) + 0.004 * sin(t * 2.1), 0.006 * sin(t * 0.9 + 2));
  cam.fov = C.fov; cam.position.copy(C.pos).add(shake);
  cam.up.set(sin(C.roll + 0.006 * sin(t * 2.1)), cos(C.roll), 0);
  cam.lookAt(cam.position.clone().add(C.f));
  cam.clearViewOffset();
  cam.updateProjectionMatrix(); cam.updateMatrixWorld();
}

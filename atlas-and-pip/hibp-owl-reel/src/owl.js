// Low-poly owls built from code, plus their joint rig. Units: Atlas is ~10.6 tall, feet at y=0, +z is the face.
// The face (eyes, lids, brows) is painted into the head itself, so it stays flush from every camera angle.
import * as THREE from 'three';
import { inferHandPose } from './hand-poses.js';

// Render look (set by render.mjs from LOOK=ps1|clean|hd): internal resolution, PS1 vertex snapping, anti-aliasing.
export const LOOK = { scale: 1, snap: true, aa: false, blur: 1, dither: false, ...(globalThis.LOOK || {}) };
export const RES = { w: 360 * LOOK.scale, h: 640 * LOOK.scale };
const TAU = Math.PI * 2;
const V = (a) => new THREE.Vector3(a[0], a[1], a[2]);

let seed = 7;
export const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
export const reseed = (s) => { seed = s; };

// PS1 vertex snapping: clip-space positions land on the render's pixel grid.
export function snap(m) {
  if (!LOOK.snap) return m;
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
      vec2 grid = vec2(${RES.w}.0, ${RES.h}.0) * 0.5;
      gl_Position.xy = floor(gl_Position.xy / gl_Position.w * grid + 0.5) / grid * gl_Position.w;`);
  };
  return m;
}
export function mat(color, extra = {}) {
  return snap(new THREE.MeshLambertMaterial({ color, flatShading: true, side: THREE.DoubleSide, vertexColors: true, ...extra }));
}
export const basic = (p) => snap(new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, ...p }));
export function pixTex(w, h, draw, repeat) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d'); draw(g, w, h);
  const t = new THREE.CanvasTexture(c);
  t.magFilter = t.minFilter = THREE.NearestFilter; t.generateMipmaps = false;
  t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping;
  if (repeat) t.repeat.set(repeat[0], repeat[1]);
  t.userData.canvas = c;
  return t;
}
export function speckle(g, w, h, a = 0.07, step = 2) {
  for (let y = 0; y < h; y += step) for (let x = 0; x < w; x += step) {
    const r = rnd();
    g.fillStyle = r < 0.5 ? `rgba(0,0,0,${a * r * 2})` : `rgba(255,255,255,${a * (r - 0.5)})`;
    g.fillRect(x, y, step, step);
  }
}

// Triangle soup with a per-face brightness jitter (the faceted look). Optional per-vertex normals.
export function geo(tris, uvs, jitter = 0.09, normals) {
  const pos = [], col = [], uv = [], nor = [];
  tris.forEach((t, i) => {
    const k = 1 - jitter / 2 + rnd() * jitter;
    t.forEach((v, j) => { pos.push(...v); col.push(k, k, k); uv.push(...(uvs ? uvs[i][j] : [0, 0])); if (normals) nor.push(...normals[i][j]); });
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  if (normals) g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); else g.computeVertexNormals();
  return g;
}
export const mesh = (tris, m, uvs, j, n) => new THREE.Mesh(geo(tris, uvs, j, n), m);
export const at = (o, x, y, z, rx = 0, ry = 0, rz = 0) => { o.position.set(x, y, z); o.rotation.set(rx, ry, rz); return o; };
export const grp = (...kids) => { const g = new THREE.Group(); kids.forEach((k) => g.add(k)); return g; };
export const box = (w, h, d, color, extra) => {
  const g = new THREE.BoxGeometry(w, h, d).toNonIndexed();
  const n = g.attributes.position.count, col = new Float32Array(n * 3);
  for (let i = 0; i < n; i += 3) { const k = 0.95 + rnd() * 0.1; col.fill(k, i * 3, i * 3 + 9); }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return new THREE.Mesh(g, mat(color, extra));
};
export function prim(g, color, extra) {
  const ng = g.index ? g.toNonIndexed() : g;
  const col = new Float32Array(ng.attributes.position.count * 3);
  for (let i = 0; i < col.length; i += 9) col.fill(0.93 + rnd() * 0.14, i, i + 9);
  ng.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return new THREE.Mesh(ng, mat(color, extra));
}

// Closed shell from rings [y, rx, zFront, zBack]; segment 0 points straight at the face (+z).
function shell(rings, n, capA, capB) {
  const K = rings.length;
  const P = (k, i) => { const [y, rx, f, b] = rings[k], a = (i / n) * TAU, c = Math.cos(a); return [Math.sin(a) * rx, y, c * (c >= 0 ? f : b)]; };
  const tris = [];
  for (let k = 0; k < K - 1; k++) for (let i = 0; i < n; i++) {
    const a = P(k, i), b = P(k, i + 1), c = P(k + 1, i), d = P(k + 1, i + 1);
    tris.push([a, b, d], [a, d, c]);
  }
  for (let i = 0; i < n; i++) { tris.push([P(0, i + 1), P(0, i), capA]); tris.push([P(K - 1, i), P(K - 1, i + 1), capB]); }
  return tris;
}
// Outward face normals (convex shells), and smooth vertex normals averaged from them.
function smoothNormals(tris, center) {
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const acc = new Map(), key = (v) => v.map((x) => x.toFixed(3)).join();
  const faceN = tris.map((t) => {
    const u = sub(t[1], t[0]), w = sub(t[2], t[0]);
    let n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
    const c = [0, 1, 2].map((i) => (t[0][i] + t[1][i] + t[2][i]) / 3);
    if (n[0] * (c[0] - center[0]) + n[1] * (c[1] - center[1]) + n[2] * (c[2] - center[2]) < 0) n = n.map((x) => -x);
    const l = Math.hypot(...n) || 1; n = n.map((x) => x / l);
    t.forEach((v) => { const k = key(v), s = acc.get(k) || [0, 0, 0]; acc.set(k, [s[0] + n[0], s[1] + n[1], s[2] + n[2]]); });
    return n;
  });
  const vn = (v) => { const s = acc.get(key(v)), l = Math.hypot(...s) || 1; return s.map((x) => x / l); };
  return { faceN, vn };
}
const ringAt = (rings, y) => {
  for (let k = 0; k < rings.length - 1; k++) {
    const [y0, ...a] = rings[k], [y1, ...b] = rings[k + 1];
    if (y >= y0 && y <= y1) { const f = (y - y0) / (y1 - y0); return a.map((v, i) => v + (b[i] - v) * f); }
  }
  return rings[y < rings[0][0] ? 0 : rings.length - 1].slice(1);
};

// A solid tapered limb along -y (rounded ends), n-sided.
function limb(len, w0, w1, t0, t1, m, n = 5) {
  const rings = [[0.3, w0 * 0.55, t0 * 0.55, t0 * 0.55], [-len * 0.45, (w0 + w1) * 0.52, (t0 + t1) * 0.52, (t0 + t1) * 0.52], [-len, w1, t1, t1]];
  return mesh(shell(rings, n, [0, 0.55, 0], [0, -len - 0.38, 0]), m, null, 0.12);
}
// A solid feather (wing finger) hanging along -y.
function feather(len, w, t, m) {
  const a = [-w * 0.45, 0, 0], a2 = [w * 0.45, 0, 0], l = [-w, -len * 0.55, 0], r = [w, -len * 0.55, 0], tip = [0, -len, 0], f = [0, -len * 0.45, t], b = [0, -len * 0.45, -t];
  return mesh([[a, l, f], [a, f, a2], [a2, f, r], [l, tip, f], [f, tip, r], [a, b, l], [a, a2, b], [a2, r, b], [l, b, tip], [b, r, tip]], m, null, 0.1);
}

const CFG = {
  atlas: { body: '#2f7f96', dark: '#24687c', light: '#4196ad', disc: '#3a8ca3', belly: '#f6e6bd', beak: '#f08a2c', jaw: '#d96f1d', foot: '#f29232', lid: '#8a5a38', brow: '#1d5566' },
  sidekick: { body: '#d9622b', dark: '#b84d1f', light: '#e9753a', disc: '#e06d33', belly: '#f8e7c2', beak: '#f4bd38', jaw: '#dd9f22', foot: '#f0b733', lid: '#b84d1f', brow: '#1b0f08' },
};

export function buildOwl(kind) {
  const C = CFG[kind], isA = kind === 'atlas';
  reseed(isA ? 11 : 29);
  const bodyM = mat(C.body), darkM = mat(C.dark), lightM = mat(C.light), beakM = mat(C.beak), footM = mat(C.foot);
  const root = new THREE.Group();
  const torso = new THREE.Group(); torso.position.y = 1.4; root.add(torso);
  const inner = new THREE.Group(); inner.position.y = -1.4; torso.add(inner); // children use owl-space coords

  // ---- body: belly painted on the front half of a 128x64 texture, plain feathers on the back half
  const bodyRings = isA
    ? [[0.9, 1.6, 1.4, 1.4], [2.0, 2.5, 2.15, 2.0], [3.4, 2.65, 2.25, 2.1], [4.7, 2.35, 2.0, 1.9], [5.75, 2.0, 1.65, 1.65]]
    : [[0.9, 1.7, 1.5, 1.5], [2.0, 2.65, 2.3, 2.1], [3.4, 2.75, 2.35, 2.2], [4.7, 2.4, 2.0, 1.95], [5.7, 2.1, 1.7, 1.75]];
  const bodyTex = pixTex(128, 64, (g) => {
    g.fillStyle = C.body; g.fillRect(0, 0, 128, 64); speckle(g, 128, 64, 0.12);
    g.fillStyle = C.belly; g.beginPath();
    g.moveTo(14, 22);
    for (let i = 0; i <= 10; i++) g.lineTo(14 + i * 3.6, i % 2 ? 13 : 19 - (i > 1 && i < 9 ? 3 : 0));
    g.lineTo(50, 28); g.bezierCurveTo(56, 64, 8, 64, 14, 28); g.closePath(); g.fill();
    g.save(); g.clip(); speckle(g, 64, 64, 0.09); g.restore();
  });
  bodyTex.wrapS = bodyTex.wrapT = THREE.ClampToEdgeWrapping;
  const btris = shell(bodyRings, 10, [0, 0.55, 0], [0, 6.3, 0]);
  const buv = btris.map((t) => {
    const back = (t[0][2] + t[1][2] + t[2][2]) / 3 < 0;
    return t.map(([x, y]) => back ? [0.75 + x * 0.04, (y - 0.5) / 6] : [0.25 + x / 10.6, (y - 0.5) / 6]);
  });
  inner.add(mesh(btris, mat('#ffffff', { map: bodyTex }), buv));
  // tail
  inner.add(at(mesh([[[-0.8, 0, 0], [0.8, 0, 0], [0, -0.15, -1.9]], [[-0.8, 0, 0], [0, 0.35, -0.2], [0, -0.15, -1.9]], [[0.8, 0, 0], [0, 0.35, -0.2], [0, -0.15, -1.9]], [[-0.8, 0, 0], [0.8, 0, 0], [0, 0.35, -0.2]]], darkM), 0, 1.7, -1.6, 0.35, 0, 0));
  const bodyZ = (x, y) => { const [rx, f] = ringAt(bodyRings, y); return f * Math.sqrt(Math.max(0, 1 - (x / rx) ** 2)); };

  // ---- head: one shell; the front faces carry the painted face (smooth normals), the rest is faceted feathers
  const head = new THREE.Group(); head.position.set(0, 5.75, 0); inner.add(head);
  const hg = new THREE.Group(); hg.position.set(0, -5.75, 0); head.add(hg);
  const headRings = isA
    ? [[5.3, 1.9, 1.5, 1.6], [6.2, 2.55, 1.95, 2.0], [7.6, 2.95, 2.05, 2.2], [8.9, 2.6, 1.85, 1.95], [9.7, 1.6, 1.1, 1.2]]
    : [[5.2, 2.0, 1.6, 1.7], [6.1, 2.65, 2.05, 2.1], [7.5, 3.0, 2.15, 2.25], [8.8, 2.65, 1.95, 2.0], [9.6, 1.7, 1.25, 1.3]];
  const htris = shell(headRings, 12, [0, headRings[0][0] - 0.25, 0], [0, isA ? 10.05 : 9.95, 0]);
  const { vn } = smoothNormals(htris, [0, 7.6, 0]);
  const MW = 2.8, MY0 = 5.7, MH = 4.2, FW = 128, FH = 96, PPU = FW / (2 * MW);
  const face = [], fur = [];
  htris.forEach((t) => { const c = [0, 1, 2].map((i) => (t[0][i] + t[1][i] + t[2][i]) / 3); (c[2] > 0.9 && c[1] > 5.9 && c[1] < 9.5 ? face : fur).push(t); });
  const furTex = pixTex(64, 64, (g) => { g.fillStyle = C.body; g.fillRect(0, 0, 64, 64); speckle(g, 64, 64, 0.13); });
  hg.add(mesh(fur, mat('#ffffff', { map: furTex }), fur.map((t) => t.map(([x, y]) => [0.5 + x * 0.12, y * 0.12]))));
  const faceTex = pixTex(FW, FH, () => {});
  faceTex.wrapS = faceTex.wrapT = THREE.ClampToEdgeWrapping;
  const faceMat = snap(new THREE.MeshLambertMaterial({ map: faceTex, emissive: '#ffffff', emissiveMap: faceTex, emissiveIntensity: 0.2, side: THREE.DoubleSide }));
  hg.add(mesh(face, faceMat, face.map((t) => t.map(([x, y]) => [0.5 + x / (2 * MW), (y - MY0) / MH])), 0, face.map((t) => t.map(vn))));
  if (isA) for (const s of [-1, 1]) { // ear tufts: thick, growing out of the brows and angled outward
    const A = [s * 0.45, 9.15, 1.7], B = [s * 2.7, 8.55, 1.0], Cc = [s * 2.0, 9.5, -0.6], R = [s * 1.55, 9.95, 0.75], tip = [s * 3.5, 10.35, 0.5];
    hg.add(mesh([[A, B, tip], [A, tip, R], [R, tip, Cc], [Cc, tip, B], [A, R, Cc]], lightM));
  }

  // ---- painted face: facial discs, eyes, lids, brows (redrawn only when the expression changes)
  const baseC = document.createElement('canvas'); baseC.width = FW; baseC.height = FH;
  { const g = baseC.getContext('2d'); g.fillStyle = C.body; g.fillRect(0, 0, FW, FH); speckle(g, FW, FH, 0.13);
    const bx = FW / 2, byc = (MY0 + MH - 7.2) * PPU, gr = g.createRadialGradient(bx, byc, 2, bx, byc, 30);
    gr.addColorStop(0, 'rgba(0,0,0,0.45)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.beginPath(); g.ellipse(bx, byc, 34, 26, 0, 0, TAU); g.fill();
    g.strokeStyle = C.light; g.lineWidth = 3; g.globalAlpha = 0.8;
    for (const s of [-1, 1]) { g.beginPath(); g.moveTo(bx + s * 3, byc - 14); g.quadraticCurveTo(bx + s * 6, byc - 30, bx + s * 2, byc - 44); g.stroke(); }
    g.globalAlpha = 1; }
  const EX = isA ? 1.22 : 1.2, EY = isA ? 7.85 : 7.8, ER = isA ? 1.0 : 1.06;
  const fg = faceTex.userData.canvas.getContext('2d');
  let faceKey = '';
  function drawFace(E, B) {
    const key = [B.show, E.lidL, E.lidR, E.blink, E.low, E.happy, E.pupil, E.gx, E.gy, E.slant, E.size, B.tilt, B.upL, B.upR].map((v) => Math.round(v * 30)).join();
    if (key === faceKey) return;
    faceKey = key;
    const g = fg;
    g.drawImage(baseC, 0, 0);
    [-1, 1].forEach((s, i) => {
      const cx = FW / 2 + s * EX * PPU, cy = (MY0 + MH - EY) * PPU, r = ER * PPU * E.size;
      const disc = (rad, col, x = cx, y = cy) => { g.fillStyle = col; g.beginPath(); g.arc(x, y, rad, 0, TAU); g.fill(); };
      disc(r * 1.32, C.disc);
      // brow
      const up = i ? B.upR : B.upL, by = cy - r * 1.2 - up * PPU * 0.6, d = B.tilt * r * 0.55 * -s;
      g.strokeStyle = C.brow; g.lineCap = 'round'; g.lineWidth = isA ? 5.5 : 6;
      if (isA || (B.show > 0.5 && B.tilt > 0.15)) { g.beginPath(); g.moveTo(cx - r * 0.95, by - d + r * 0.12); g.quadraticCurveTo(cx, by - r * 0.26, cx + r * 0.95, by + d + r * 0.12); g.stroke(); }
      const lid = Math.max(i ? E.lidR : E.lidL, E.blink);
      if (E.happy > 0.5) {
        g.strokeStyle = '#1a0d05'; g.lineWidth = 6; g.beginPath(); g.moveTo(cx - r * 0.85, cy + r * 0.3); g.quadraticCurveTo(cx, cy - r * 0.75, cx + r * 0.85, cy + r * 0.3); g.stroke();
        return;
      }
      if (lid > 0.9) {
        g.strokeStyle = '#1a0d05'; g.lineWidth = 5; g.beginPath(); g.moveTo(cx - r * 0.9, cy - r * 0.05); g.quadraticCurveTo(cx, cy + r * 0.55, cx + r * 0.9, cy - r * 0.05); g.stroke();
        return;
      }
      const px = cx + E.gx * r * 0.36, py = cy + (E.gy - 0.08) * r * 0.36;
      if (isA) {
        disc(r, '#fbeec6'); disc(r * 0.8, '#5a3a10'); disc(r * 0.74, '#e79e17'); disc(r * 0.55, '#f6bb2a', cx + (px - cx) * 0.5, cy + (py - cy) * 0.5);
        disc(r * 0.38 * E.pupil, '#241503', px, py); disc(r * 0.15, '#ffffff', px + r * 0.18, py - r * 0.2); disc(r * 0.07, '#ffffff', px - r * 0.16, py + r * 0.16);
      } else {
        disc(r, '#14100c'); disc(r * 0.86, '#a9dfa6'); disc(r * 0.37 * E.pupil, '#0c0c0c', px, py); disc(r * 0.14, '#ffffff', px + r * 0.16, py - r * 0.19); disc(r * 0.06, '#ffffff', px - r * 0.15, py + r * 0.15);
      }
      g.save(); g.beginPath(); g.arc(cx, cy, r, 0, TAU); g.clip();
      if (lid > 0.02) {
        const top = cy - r - 1, y = top + lid * 2 * r, sl = E.slant * s * r * 0.38;
        g.fillStyle = C.lid; g.beginPath(); g.moveTo(cx - r - 1, top); g.lineTo(cx + r + 1, top); g.lineTo(cx + r + 1, y + sl); g.lineTo(cx - r - 1, y - sl); g.closePath(); g.fill();
        g.strokeStyle = '#1a0d05'; g.lineWidth = 2.5; g.beginPath(); g.moveTo(cx - r - 1, y - sl); g.lineTo(cx + r + 1, y + sl); g.stroke();
      }
      { const h = r * ((isA ? 0.5 : 0.22) + E.low * 1.4), yb = cy + r + 1;
        g.fillStyle = C.light; g.beginPath(); g.moveTo(cx - r - 1, yb); g.lineTo(cx - r - 1, yb - h * 0.2); g.quadraticCurveTo(cx, yb - h * 1.8, cx + r + 1, yb - h * 0.2); g.lineTo(cx + r + 1, yb); g.closePath(); g.fill();
        g.strokeStyle = '#1a0d05'; g.lineWidth = 3.5; g.beginPath(); g.moveTo(cx - r - 1, yb - h * 0.2); g.quadraticCurveTo(cx, yb - h * 1.8, cx + r + 1, yb - h * 0.2); g.stroke(); }
      g.restore();
    });
    faceTex.needsUpdate = true;
  }

  // ---- beak: its base points sit on the face surface, so it grows out of the face; hinged lower jaw, dark mouth behind
  const BK = isA ? 1.52 : 1.58, by = 7.25;
  const faceZ = (x, y) => { const [rx, f] = ringAt(headRings, y); return f * Math.sqrt(Math.max(0, 1 - (x / rx) ** 2)); };
  const S = (x, y, inset = 0.07) => [x, y, faceZ(x, y) - inset];
  {
    const L = S(-0.45 * BK, by), UL = S(-0.2 * BK, by + 0.4 * BK), T = S(0, by + 0.54 * BK), UR = S(0.2 * BK, by + 0.4 * BK), R = S(0.45 * BK, by);
    const tip = [0, by - 0.4 * BK, faceZ(0, by) + 0.52 * BK], D = [0, by - 0.15 * BK, faceZ(0, by - 0.15 * BK) + 0.06 * BK];
    hg.add(mesh([[L, UL, tip], [UL, T, tip], [T, UR, tip], [UR, R, tip], [R, D, tip], [D, L, tip]], beakM, null, 0.14));
  }
  const H = S(0, by - 0.17 * BK, 0.05), rel = (p) => [p[0] - H[0], p[1] - H[1], p[2] - H[2]];
  const jaw = new THREE.Group(); jaw.position.set(...H); hg.add(jaw);
  {
    const jl = rel(S(-0.36 * BK, by - 0.17 * BK)), jr = rel(S(0.36 * BK, by - 0.17 * BK)), jt = [0, -0.23 * BK, 0.44 * BK], jc = [0, -0.48 * BK, 0.16 * BK];
    jaw.add(mesh([[jl, jt, jc], [jt, jr, jc], [jl, jc, jr]], mat(C.jaw), null, 0.14));
    jaw.add(mesh([[jl, jr, jt]], basic({ color: '#5a0a10' }), null, 0), mesh([[[-0.22, -0.04, 0.22], [0.22, -0.04, 0.22], [0, -0.18, 0.5]]], basic({ color: '#c8434c' }), null, 0));
  }
  const cavL = S(-0.44 * BK, by - 0.1 * BK, -0.03), cavR = S(0.44 * BK, by - 0.1 * BK, -0.03);
  const cavity = mesh([[cavL, cavR, S(0, by - 0.6 * BK, -0.03)]], basic({ color: '#3a0306' }), null, 0);
  hg.add(cavity);
  const beakRef = new THREE.Object3D(); beakRef.position.set(0, by - 0.25 * BK, faceZ(0, by) + 0.3 * BK); hg.add(beakRef);

  // ---- headphones (Pip only; Atlas has no satchel)
  if (!isA) {
    const hpM = '#23252a';
    const band = prim(new THREE.TorusGeometry(2.75, 0.28, 3, 7, Math.PI), hpM);
    at(band, 0, 7.5, -0.05); band.scale.set(1.2, 1, 1); hg.add(band);
    for (const s of [-1, 1]) {
      hg.add(at(prim(new THREE.CylinderGeometry(1.0, 1.0, 0.8, 7), hpM), s * 3.2, 7.4, -0.05, 0, 0, Math.PI / 2));
      hg.add(at(prim(new THREE.CylinderGeometry(0.55, 0.66, 0.3, 6), '#3b3e45'), s * 3.7, 7.4, -0.05, 0, 0, Math.PI / 2));
    }
  }

  // ---- feet (planted on the ground, outside the torso)
  const feet = [-1, 1].map((s) => {
    const f = new THREE.Group(); f.position.set(s * 1.15, 0, 0.75);
    f.add(at(prim(new THREE.CylinderGeometry(0.42, 0.55, 0.8, 5, 1, true), C.foot), 0, 0.55, -0.15));
    for (let i = -1; i <= 1; i++) {
      const b0 = [i * 0.45 - 0.3, 0, 0], b1 = [i * 0.45 + 0.3, 0, 0], top = [i * 0.45, 0.6, 0.15], tip = [i * 0.66, 0.02, 1.5];
      f.add(mesh([[b0, top, tip], [top, b1, tip], [b0, tip, b1], [b0, b1, top]], footM, null, 0.14));
    }
    f.rotation.y = s * 0.18; root.add(f); return f;
  });

  // ---- wings, built from feathers. A slim skinned arm (shoulder, elbow, wrist bones) carries rows of flat, barred
  // feathers: secondaries and coverts along the arm, five jointed primaries at the wrist (the "fingers") and an alula
  // (the "thumb"). Feathers lie in the wing plane (perpendicular to the palm normal) and trail toward the little-finger
  // side, so a hanging wing folds against the body and a raised wing opens out.
  const L1 = 1.85, L2 = 1.8, LA = L1 + L2;
  const quat = (dir, faceDir) => {
    const y = dir.clone().normalize().negate();
    let z = faceDir.clone().addScaledVector(y, -faceDir.dot(y));
    if (z.lengthSq() < 1e-4) z = new THREE.Vector3(0, 1, 0).addScaledVector(y, -y.y);
    z.normalize();
    return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3().crossVectors(y, z), y, z));
  };
  const featherTex = (base, band, tip) => pixTex(16, 64, (g) => {
    g.fillStyle = base; g.fillRect(0, 0, 16, 64);
    g.fillStyle = band; for (const y of [18, 32, 46]) g.fillRect(0, y, 16, 4);
    g.fillStyle = tip; g.fillRect(0, 56, 16, 8);
    g.fillStyle = 'rgba(255,255,255,0.35)'; g.fillRect(7, 0, 2, 60);
    g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(0, 0, 1, 64); g.fillRect(15, 0, 1, 64);
  });
  const shade = (hex, k) => '#' + new THREE.Color(hex).multiplyScalar(k).getHexString();
  const quillTex = (base, barb, tip) => pixTex(32, 64, (g) => {
    g.fillStyle = base; g.fillRect(0, 0, 32, 64);
    g.strokeStyle = barb; g.lineWidth = 1.4;
    for (let y = -8; y < 64; y += 5) { g.beginPath(); g.moveTo(16, y); g.lineTo(1, y + 9); g.moveTo(16, y); g.lineTo(31, y + 9); g.stroke(); }
    g.fillStyle = tip; g.fillRect(0, 52, 32, 12);
    g.fillStyle = 'rgba(255,255,255,0.6)'; g.fillRect(15, 0, 2, 58);
  });
  const FM = {
    cov: mat('#ffffff', { map: featherTex(C.body, shade(C.body, 0.85), shade(C.body, 0.8)) }),
    sec: mat('#ffffff', { map: featherTex(C.dark, shade(C.dark, 0.78), shade(C.dark, 0.6)) }),
    pri: mat('#ffffff', { map: featherTex(C.light, shade(C.light, 0.8), shade(C.dark, 0.75)) }),
    quill: mat('#ffffff', { map: quillTex(C.body, shade(C.body, 0.8), shade(C.dark, 0.72)) }),
  };
  // one flat feather along -y with a raised shaft (8 triangles)
  function featherGeo(len, w) {
    const B = [0, 0, 0], T = [0, -len, 0], R = [0, -len * 0.45, 0.07];
    const side = (k) => [[k * w * 0.45, -len * 0.08, 0], [k * w, -len * 0.42, 0], [k * w * 0.7, -len * 0.84, 0]];
    const [l1, l2, l3] = side(-1), [r1, r2, r3] = side(1), tris = [[B, l1, R], [l1, l2, R], [l2, l3, R], [l3, T, R], [T, r3, R], [r3, r2, R], [r2, r1, R], [r1, B, R]];
    return { tris, uvs: tris.map((t) => t.map(([x, y]) => [0.5 + x / (2 * w), 1 + y / len])) };
  }
  const feather = (len, w, m) => { const f = featherGeo(len, w); return mesh(f.tris, m, f.uvs, 0.1); };
  function wingArm(mirror) {
    const R = [[-0.3, 0.42, 0.34], [0.2, 0.66, 0.42], [L1 - 0.15, 0.68, 0.36], [L1 + 0.3, 0.66, 0.34], [LA - 0.1, 0.42, 0.27]];
    const n = 7, ring = (k, i) => { const [d, hw, ht] = R[k], a = (i / n) * TAU; return [Math.sin(a) * hw + mirror * (hw - 0.32), -d, Math.cos(a) * ht]; };
    const tris = [];
    for (let k = 0; k < R.length - 1; k++) for (let i = 0; i < n; i++) { const a = ring(k, i), b = ring(k, i + 1), c = ring(k + 1, i), d = ring(k + 1, i + 1); tris.push([a, b, d], [a, d, c]); }
    for (let i = 0; i < n; i++) tris.push([ring(0, i + 1), ring(0, i), [0, 0.45, 0]], [ring(R.length - 1, i), ring(R.length - 1, i + 1), [0, -LA - 0.15, 0]]);
    const g = geo(tris, null, 0.1), P = g.attributes.position, si = [], sw = [];
    const sm = (x) => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };
    for (let v = 0; v < P.count; v++) { const d = -P.getY(v), a = sm((d - (L1 - 0.4)) / 0.75), b = sm((d - (LA - 0.3)) / 0.3); if (b > 0) { si.push(1, 2, 0, 0); sw.push(1 - b, b, 0, 0); } else { si.push(0, 1, 0, 0); sw.push(1 - a, a, 0, 0); } }
    g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sw, 4));
    const bones = [new THREE.Bone(), new THREE.Bone(), new THREE.Bone()];
    bones[1].position.y = -L1; bones[2].position.y = -L2; bones[0].add(bones[1]); bones[1].add(bones[2]);
    const m = new THREE.SkinnedMesh(g, mat(C.body)); m.add(bones[0]); m.updateMatrixWorld(true); m.bind(new THREE.Skeleton(bones));
    return { mesh: m, bones };
  }
  // a row of feathers along a bone: [distance along bone, length, width, sweep] each, pointing to the trailing side (+x before mirroring)
  function row(bone, list, m, z, mirror) {
    const g = new THREE.Group(); g.scale.x = mirror; bone.add(g);
    list.forEach(([d, len, w, sweep]) => { const f = feather(len, w, m); f.position.set(0, -d, z); f.rotation.z = f.userData.rz = Math.PI / 2 - sweep; g.add(f); });
    return g;
  }
  const wings = [-1, 1].map((s) => {
    const mirror = -s, arm = wingArm(mirror), [b0, b1, b2] = arm.bones, rows = [];
    // upper arm: tertials under, coverts over
    rows.push(row(b0, [[0.55, 1.2, 0.42, 1.05], [0.9, 1.35, 0.44, 1.05], [1.25, 1.5, 0.46, 1.0], [1.65, 1.65, 0.46, 0.95]], FM.cov, -0.06, mirror));
    rows.push(row(b0, [[0.4, 0.75, 0.38, 1.15], [0.8, 0.85, 0.38, 1.15], [1.2, 0.9, 0.38, 1.1], [1.55, 0.95, 0.38, 1.05]], FM.cov, 0.1, mirror));
    // forearm: secondaries (long, trailing) under, coverts over
    rows.push(row(b1, [[0.1, 1.75, 0.42, 0.35], [0.45, 1.85, 0.42, 0.4], [0.8, 1.95, 0.42, 0.45], [1.15, 2.0, 0.42, 0.5], [1.5, 2.05, 0.42, 0.55]], FM.sec, -0.06, mirror));
    rows.push(row(b1, [[0.15, 0.95, 0.36, 0.4], [0.55, 1.0, 0.36, 0.45], [0.95, 1.05, 0.36, 0.5], [1.35, 1.05, 0.36, 0.55]], FM.cov, 0.08, mirror));
    // hand: four feather-fingers. Three long flight feathers, graded like a wingtip and bending in a smooth curve (no
    // knuckles), fan toward the trailing side; a short alula feather on the leading edge opposes them to grip a handle.
    rows.push(row(b2, [[-0.15, 1.95, 0.42, 0.62], [0.05, 1.8, 0.4, 0.85]], FM.sec, -0.1, mirror));
    const hand = new THREE.Group(); hand.position.y = -0.02; b2.add(hand);
    const fan = new THREE.Group(); fan.scale.x = mirror; hand.add(fan);
    fan.add(at(mesh(shell([[0.1, 0.34, 0.2, 0.2], [-0.2, 0.5, 0.2, 0.2]], 6, [0, 0.22, 0], [0, -0.42, 0]), FM.cov, null, 0.1), 0.32, 0, 0));
    // a feather-finger: a long tapered base segment and a pointed tip segment that overlap at the joint
    const quill = (len, w0, w1, m, tipW = 0.35, startK = 0.55) => {
      const T = [0, -len, 0], pts = [[w0 * startK, 0.1], [w0, -len * 0.3], [w1, -len * 0.72], [w1 * tipW + 0.04, -len * 0.93]];
      const F = [0, -len * 0.45, 0.11], Bk = [0, -len * 0.45, -0.11], tris = [];
      for (const [zc, flip] of [[F, false], [Bk, true]]) {
        const ring = [[0, 0.14, 0], ...pts.map(([x, y]) => [-x, y, 0]), T, ...pts.slice().reverse().map(([x, y]) => [x, y, 0])];
        for (let i = 0; i < ring.length; i++) { const a = ring[i], b = ring[(i + 1) % ring.length]; tris.push(flip ? [b, a, zc] : [a, b, zc]); }
      }
      return mesh(tris, m, tris.map((t) => t.map(([x, y]) => [0.5 + x / (2.2 * w0), 1 + y / (len + 0.15)])), 0.08);
    };
    const digit = (len, w, m) => {
      const root = new THREE.Group(), k1 = new THREE.Group(), k2 = new THREE.Group(), k3 = new THREE.Group(), a = len * 0.42, b = len * 0.32;
      root.add(k1); k1.add(quill(a + 0.2, w * 0.8, w, m, 1));
      k2.position.y = -a; k1.add(k2); k2.add(quill(b + 0.18, w, w * 0.92, m, 1, 1));
      k3.position.y = -b; k2.add(k3); k3.add(quill(len * 0.34, w * 0.92, w * 0.6, m, 0.08, 1));
      return { root, k1, k2, k3 };
    };
    const fingers = [2.45, 2.25, 1.95].map((len, i) => { const d = digit(len, 0.3, FM.quill); d.root.position.set(-0.02 + i * 0.5, -0.3, -0.03 * i); fan.add(d.root); return d; });
    const thumb = digit(1.15, 0.24, FM.quill); thumb.root.position.set(-0.5, -0.05, 0.14); fan.add(thumb.root);
    // the point a held object is gripped at: in front of the palm, where curled fingers and thumb meet
    const gripRef = new THREE.Object3D(); gripRef.position.set(0, -0.95, 0.6); hand.add(gripRef);
    inner.add(arm.mesh);
    return { s, arm, hand, fan, fingers, thumb, gripRef, rows, shoulder: new THREE.Vector3(s * 1.95, 5.0, 0.1) };
  });

  // Two-bone IK: put the wrist on `w.p` (owl space), bending the elbow toward `w.pole`, then shape the wingtip.
  function poseWing(wg, w) {
    const S = wg.shoulder, T = V(w.p), to = T.clone().sub(S), dist = to.length(), dir = to.normalize();
    const open = Math.min(1.2, Math.max(1, dist / (L1 + L2 - 0.02))), fk = w.fold || 0;
    const stretch = open + (Math.max(0.62, dist / (L1 + L2 - 0.08)) - open) * fk; // a folded wing shortens instead of poking its elbow out
    const a = L1 * stretch, b = L2 * stretch, d = Math.min(Math.max(dist, Math.abs(a - b) + 0.05), a + b - 0.005);
    const cosA = (a * a + d * d - b * b) / (2 * a * d), sinA = Math.sqrt(Math.max(0, 1 - cosA * cosA));
    const pole = V(w.pole); pole.addScaledVector(dir, -pole.dot(dir)).normalize();
    const E = S.clone().addScaledVector(dir, a * cosA).addScaledVector(pole, a * sinA), Wr = S.clone().addScaledVector(dir, d), fd = V(w.n);
    const Q0 = quat(E.clone().sub(S), fd), Q1 = quat(Wr.clone().sub(E), fd), QH = quat(V(w.f), fd), [b0, b1, b2] = wg.arm.bones;
    b0.position.copy(S); b0.quaternion.copy(Q0);
    b1.position.set(0, -a, 0); b1.quaternion.copy(Q0.clone().invert().multiply(Q1));
    b2.position.set(0, -b, 0); b2.quaternion.copy(Q1.clone().invert().multiply(QH));
    // hand: each feather-finger follows its curl; spread fans them; the thumb swings out (out) and folds across (curl)
    const H = w.hand && w.hand.curl ? w.hand : inferHandPose(w), sp = H.splay;
    wg.fingers.forEach((f, i) => {
      const c = H.curl[i];
      f.root.rotation.set(0, 0, (i - 1) * (0.08 + 0.17 * sp) * (1 - (w.fold || 0)) + 0.06 + 0.3 * (w.fold || 0));
      f.root.position.x = -0.02 + i * (0.5 - 0.24 * (w.fold || 0));
      f.root.scale.y = 1 - 0.28 * (w.fold || 0);
      const cf = c * (1 - 0.75 * (w.fold || 0));
      f.k1.rotation.x = -cf * 0.62; f.k2.rotation.x = -cf * 0.7; f.k3.rotation.x = -cf * 0.66;
      f.k3.rotation.z = 0.12 * (1 - c);
    });
    const th = wg.thumb;
    th.root.rotation.set(-0.3 - 0.5 * H.thumb.curl, 0, -(0.2 + 1.1 * H.thumb.out));
    const up = H.curl.every((c) => c > 0.9) && H.thumb.out > 0.9 ? 1 : 0; // a thumbs-up needs a thumb big enough to read
    th.root.scale.setScalar((1 - 0.65 * (w.fold || 0)) * (1 + 0.5 * up)); // the thumb tucks away in a folded wing
    th.k1.rotation.x = -H.thumb.curl * 0.6; th.k2.rotation.x = -H.thumb.curl * 0.55; th.k3.rotation.x = -H.thumb.curl * 0.5;
    const tk = w.tuck || 0;
    for (const g of wg.rows) for (const f of g.children) f.scale.setScalar(1 - 0.6 * (w.bare || 0)); // typing: short arm feathers, so the fingers on the keys read
    th.root.scale.multiplyScalar(1 - 0.6 * (w.bare || 0));
    for (const g of wg.rows) for (const f of g.children) f.rotation.z = f.userData.rz + (0.22 - f.userData.rz) * tk;
  }

  function apply(P) {
    const b = P.body, base = root.userData.base;
    if (base) {
      root.rotation.y = base.yaw + P.turn;
      const c = Math.cos(base.yaw), s = Math.sin(base.yaw);
      root.position.set(base.x + P.step[0] * c + P.step[1] * s, 0, base.z - P.step[0] * s + P.step[1] * c);
    }
    torso.position.set(b.x, 1.4 + b.y + P.air, b.z);
    torso.rotation.set(b.pitch, b.yaw, b.roll);
    torso.scale.set(1 + (1 - b.sq) * 0.6, b.sq, 1 + (1 - b.sq) * 0.5);
    head.position.set(0, 5.75 - P.headDrop, P.headFwd);
    head.rotation.set(P.head[0], P.head[1], P.head[2], 'YXZ');
    poseWing(wings[0], P.L); poseWing(wings[1], P.R);
    drawFace(P.eye, P.brow);
    const o = P.jaw;
    jaw.rotation.x = o * 0.95;
    cavity.visible = o > 0.03;
    { const pa = cavity.geometry.attributes.position, low = S(0, by - (0.2 + 0.75 * o) * BK, -0.03); pa.setXYZ(2, ...low); pa.needsUpdate = true; }
    jaw.children[1].visible = jaw.children[2].visible = o > 0.05;
    feet.forEach((f, i) => { f.position.y = P.foot[i] + P.air; });
  }
  return { root, torso, inner, head, apply, kind, beakRef, grips: { L: wings[0].gripRef, R: wings[1].gripRef } };
}

// ---------------------------------------------------------------- props
export function buildProps() {
  reseed(101);
  const P = {};
  {
    const deck = at(box(3.5, 0.28, 2.3, '#4a4d55'), 0, 0, 0);
    const keys = new THREE.Group();
    for (let r = 0; r < 3; r++) for (let c = 0; c < 6; c++) keys.add(at(box(0.4, 0.12, 0.42, '#8d929c'), -1.3 + c * 0.52, 0.2, -0.62 + r * 0.58));
    const lid = new THREE.Group();
    lid.add(at(box(3.5, 0.8, 0.2, '#33363d'), 0, 0.4, 0));
    const glyph = pixTex(32, 20, (g) => {
      g.fillStyle = '#2b2e35'; g.fillRect(0, 0, 32, 20); g.fillStyle = '#d9f59a';
      ['1110011100', '1001010010', '1110011100', '1000010000', '1000010111'].forEach((row, y) => [...row].forEach((c, x) => c === '1' && g.fillRect(6 + x * 2, 5 + y * 2, 2, 2)));
    });
    lid.add(at(new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.62), basic({ map: glyph })), 0, 0.4, 0.115));
    at(lid, 0, 0.1, 1.12, 0.28);
    const rows = pixTex(16, 32, (g) => { g.fillStyle = '#f7f4ea'; g.fillRect(0, 0, 16, 32); for (let r = 0; r < 4; r++) { g.fillStyle = '#d23a2c'; g.fillRect(2, 3 + r * 8, 2, 2); g.fillStyle = '#7d8696'; g.fillRect(6, 3 + r * 8, 4 + ((r * 5) % 6), 2); } });
    rows.wrapT = THREE.RepeatWrapping;
    const up = new THREE.Mesh(new THREE.PlaneGeometry(2.0, 1), basic({ map: rows })), over = new THREE.Mesh(new THREE.PlaneGeometry(2.0, 1), basic({ map: rows.clone() }));
    const receipt = grp(up, over); receipt.position.set(0, 0.8, 0.12); lid.add(receipt);
    P.laptop = grp(deck, keys, lid); P.laptop.userData = { up, over, rows };
  }
  {
    const rim = prim(new THREE.TorusGeometry(1.42, 0.25, 5, 14), '#8a5226');
    const glass = new THREE.Mesh(new THREE.CircleGeometry(1.34, 14), basic({ color: '#bfeaff', transparent: true, opacity: 0.38, depthWrite: false }));
    const bigTex = pixTex(64, 64, (g) => {
      const d = (r, c, x = 32, y = 32) => { g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };
      d(32, '#fbeec6'); d(25, '#6a4210'); d(23.5, '#eca51b'); d(13, '#241503', 34, 31); d(4, '#fff', 28, 24);
    });
    const big = new THREE.Mesh(new THREE.CircleGeometry(1.34, 14), basic({ map: bigTex }));
    const glint = at(box(0.18, 0.8, 0.04, '#ffffff'), -0.75, 0.45, 0.12, 0, 0, -0.6);
    const handle = at(prim(new THREE.CylinderGeometry(0.28, 0.34, 2.2, 6), '#6e3f1c'), 0, -2.65, 0);
    const ferrule = at(prim(new THREE.CylinderGeometry(0.36, 0.36, 0.34, 6), '#c9a04e'), 0, -1.72, 0);
    P.magnifier = grp(rim, glass, big, glint, handle, ferrule);
    P.magnifier.userData = { glass, big };
  }
  {
    const body = box(2.6, 2.1, 0.85, '#f5bb24', { emissive: '#4a3200' });
    const sh = at(prim(new THREE.TorusGeometry(0.82, 0.25, 5, 8, Math.PI), '#ffd03e', { emissive: '#4a3200' }), 0, 1.55, 0);
    const legs = [-1, 1].map((s) => at(prim(new THREE.CylinderGeometry(0.25, 0.25, 0.62, 5), '#ffd03e', { emissive: '#4a3200' }), s * 0.82, 1.28, 0));
    const hole = at(prim(new THREE.CylinderGeometry(0.34, 0.34, 0.1, 8), '#3a2400'), 0, 0.15, 0.45, Math.PI / 2);
    const slot = at(box(0.24, 0.66, 0.1, '#3a2400'), 0, -0.36, 0.45);
    P.padlock = grp(body, sh, ...legs, hole, slot);
  }
  {
    const body = box(1.85, 3.0, 0.42, '#5d6068');
    const mk = (bg, fg) => pixTex(16, 24, (g) => { g.fillStyle = bg; g.fillRect(0, 0, 16, 24); g.fillStyle = fg; g.fillRect(6, 4, 4, 11); g.fillRect(6, 17, 4, 4); });
    const on = mk('#e2322b', '#ffffff'), off = mk('#cfe8b8', '#c22a22');
    const scr = at(new THREE.Mesh(new THREE.PlaneGeometry(1.5, 2.3), basic({ map: off })), 0, 0.16, 0.225);
    const rays = new THREE.Group();
    for (const [x, y, r] of [[-1.45, 1.35, 0.75], [1.45, 1.35, -0.75], [-1.6, 0.35, 1.45], [1.6, 0.35, -1.45], [0, 2.1, 0]]) rays.add(at(box(0.2, 0.8, 0.12, '#ffe14a', { emissive: '#b08a00' }), x, y, 0, 0, 0, r));
    P.phone = grp(body, scr, at(box(0.5, 0.14, 0.1, '#23252a'), 0, -1.26, 0.23), rays);
    P.phone.userData = { scr, on, off, rays };
  }
  {
    const print = pixTex(32, 40, (g) => {
      g.fillStyle = '#fbf6e6'; g.fillRect(0, 0, 32, 40);
      g.strokeStyle = '#1f6f86'; g.lineWidth = 2;
      for (let r = 3; r <= 12; r += 3) { g.beginPath(); g.ellipse(16, 24, r, r * 1.2, 0, 0.35 * (r % 2), 5.6 + 0.2 * (r % 2)); g.stroke(); }
      g.fillStyle = '#6b6f78'; g.fillRect(5, 4, 16, 2); g.fillRect(5, 8, 12, 2);
    });
    const page = box(2.7, 3.35, 0.2, '#e9e1c8', { emissive: '#3a362a' });
    const face = at(new THREE.Mesh(new THREE.PlaneGeometry(2.5, 3.15), basic({ map: print })), 0, 0, 0.115);
    const fold = mesh([[[0.55, 1.7, 0.14], [1.37, 0.88, 0.14], [0.55, 0.88, 0.18]]], mat('#a9bcc4'), null, 0);
    P.doc = grp(page, face, fold);
  }
  // envelope (an email address)
  {
    const face = pixTex(48, 32, (g) => {
      g.fillStyle = '#f6f2e6'; g.fillRect(0, 0, 48, 32); g.strokeStyle = '#c8402e'; g.lineWidth = 2; g.beginPath(); g.moveTo(1, 1); g.lineTo(24, 18); g.lineTo(47, 1); g.stroke();
      g.fillStyle = '#1f6f86'; g.font = 'bold 13px sans-serif'; g.textAlign = 'center'; g.fillText('@', 24, 29);
    });
    P.envelope = grp(box(3.6, 2.4, 0.18, '#ece6d6'), at(new THREE.Mesh(new THREE.PlaneGeometry(3.4, 2.2), basic({ map: face })), 0, 0, 0.1));
  }
  // hash blocks: the SHA-1 of "password", one character per block
  {
    const blocks = [...'5baa61e4c9b9'].map((ch, i) => {
      const tex = pixTex(16, 16, (g) => { g.fillStyle = i < 5 ? '#ff5a4a' : '#dfe8f2'; g.fillRect(0, 0, 16, 16); g.fillStyle = i < 5 ? '#fff' : '#12202e'; g.font = 'bold 13px monospace'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(ch.toUpperCase(), 8, 9); });
      const m = grp(box(0.95, 0.95, 0.95, i < 5 ? '#ff5a4a' : '#dfe8f2', { emissive: i < 5 ? '#5a0a06' : '#1a2430' }), at(new THREE.Mesh(new THREE.PlaneGeometry(0.85, 0.85), basic({ map: tex })), 0, 0, 0.49));
      return m;
    });
    P.hash = grp(...blocks); P.hash.userData = { blocks };
  }
  // keys (a password): one big gold key, and a fan of five different keys (a password per site)
  {
    const key = (col, s = 1) => grp(
      at(prim(new THREE.TorusGeometry(0.62 * s, 0.22 * s, 4, 8), col, { emissive: '#3a2a00' }), 0, 0, 0),
      at(box(0.26 * s, 2.3 * s, 0.22 * s, col, { emissive: '#3a2a00' }), 0, -1.75 * s, 0),
      at(box(0.5 * s, 0.24 * s, 0.22 * s, col, { emissive: '#3a2a00' }), 0.3 * s, -2.55 * s, 0), at(box(0.38 * s, 0.22 * s, 0.22 * s, col, { emissive: '#3a2a00' }), 0.24 * s, -2.15 * s, 0));
    P.bigKey = key('#ffc93a', 1.15);
    P.keyFan = grp(...['#ffc93a', '#5cc8ff', '#ff6a5a', '#3ddc84', '#c79bff'].map((c, i) => { const k = key(c, 0.62); k.rotation.z = (i - 2) * 0.32; k.position.y = 0.2; return k; }));
  }
  // dice (a random password generator)
  {
    const face = (n) => pixTex(16, 16, (g) => {
      g.fillStyle = '#f4f6fb'; g.fillRect(0, 0, 16, 16); g.fillStyle = '#175ddc';
      const at3 = { 1: [[8, 8]], 2: [[4, 4], [12, 12]], 3: [[4, 4], [8, 8], [12, 12]], 4: [[4, 4], [12, 4], [4, 12], [12, 12]], 5: [[4, 4], [12, 4], [8, 8], [4, 12], [12, 12]], 6: [[4, 4], [12, 4], [4, 8], [12, 8], [4, 12], [12, 12]] }[n];
      at3.forEach(([x, y]) => g.fillRect(x - 1.5, y - 1.5, 3, 3));
    });
    const mats = [1, 6, 2, 5, 3, 4].map((n) => basic({ map: face(n) }));
    P.dice = grp(new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), mats), new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), mats));
    P.dice.children[1].position.x = 1.25;
  }
  // a chain link (a URL)
  {
    P.link = grp(at(prim(new THREE.TorusGeometry(0.85, 0.26, 4, 10), '#a9b8d6', { emissive: '#1a2440' }), -0.6, 0, 0, 0, 0, 0.5), at(prim(new THREE.TorusGeometry(0.85, 0.26, 4, 10), '#c4d0e8', { emissive: '#1a2440' }), 0.6, 0, 0, Math.PI / 2, 0, 0.5));
  }
  // check badge: green tick on the front, red question mark on the back
  {
    const face = (bg, draw) => pixTex(32, 32, (g) => { g.fillStyle = bg; g.beginPath(); g.arc(16, 16, 15, 0, TAU); g.fill(); g.strokeStyle = '#fff'; g.fillStyle = '#fff'; g.lineWidth = 4; g.lineCap = 'round'; draw(g); });
    const ok = face('#2fbf6a', (g) => { g.beginPath(); g.moveTo(9, 17); g.lineTo(14, 22); g.lineTo(23, 10); g.stroke(); });
    const no = face('#e2393a', (g) => { g.font = 'bold 24px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('?', 16, 18); });
    const rim = at(prim(new THREE.CylinderGeometry(1.6, 1.6, 0.35, 12), '#e8edf5'), 0, 0, 0, Math.PI / 2, 0, 0);
    P.badge = grp(rim, at(new THREE.Mesh(new THREE.CircleGeometry(1.45, 16), basic({ map: ok })), 0, 0, 0.19), at(new THREE.Mesh(new THREE.CircleGeometry(1.45, 16), basic({ map: no })), 0, 0, -0.19, 0, Math.PI, 0));
  }
  // copies of a file that leak away
  {
    const sheets = [0, 1, 2].map(() => box(2.2, 2.8, 0.06, '#f4f0e2', { emissive: '#4a463a' }));
    P.copies = grp(...sheets); P.copies.userData = { sheets };
  }
  {
    const tris = [], pts = [];
    for (let i = 0; i < 10; i++) { const a = Math.PI / 2 + (i / 10) * Math.PI * 2, r = i % 2 ? 1.22 : 2.75; pts.push([Math.cos(a) * r, Math.sin(a) * r, 0]); }
    for (let i = 0; i < 10; i++) for (const z of [0.75, -0.75]) tris.push([pts[i], pts[(i + 1) % 10], [0, 0, z]]);
    P.star = grp(mesh(tris, mat('#ffc728', { emissive: '#553800' }), null, 0.38));
  }
  {
    const folder = grp(at(box(4.6, 2.5, 0.16, '#b06c31'), 0, -0.2, 0.55, 0.22), at(box(4.6, 3.3, 0.16, '#85491d'), 0, 0.2, -0.55, -0.2), at(box(4.6, 0.3, 1.0, '#8d5222'), 0, -1.45, 0));
    const stack = [];
    for (let i = 0; i < 11; i++) {
      const s = box(1.15 + rnd() * 0.5, 2.1, 0.07, i % 2 ? '#ffffff' : '#e6d6ae', { emissive: i % 2 ? '#4e4a40' : '#2a251a' });
      at(s, -1.35 + (i % 6) * 0.54, 1.35 + rnd() * 0.8, -0.35 + (i % 4) * 0.2, 0, 0, (rnd() - 0.5) * 1.1); folder.add(s); stack.push(s);
    }
    for (const [x, y, r] of [[-2.35, 0.85, 0.95], [2.3, 0.45, -1.15], [1.55, -0.55, -0.5]]) folder.add(at(box(1.35, 0.95, 0.08, '#fffaf0', { emissive: '#6e695c' }), x, y, 0.95, 0, 0, r));
    const loose = [];
    for (let i = 0; i < 6; i++) { const s = box(1.05, 1.35, 0.06, '#fff8e4', { emissive: '#3a3528' }); folder.add(s); loose.push(s); }
    P.folder = folder; P.folder.userData = { stack, loose };
  }
  {
    const seg = (r0, r1, len, x, c) => at(prim(new THREE.CylinderGeometry(r1, r0, len, 8), c, { emissive: '#2a1c00' }), x, 0, 0, 0, 0, -Math.PI / 2);
    P.spyglass = grp(seg(0.34, 0.34, 1.2, 0.6, '#b9862a'), seg(0.45, 0.45, 1.2, 1.75, '#d3a034'), seg(0.58, 0.66, 1.3, 2.95, '#e7b740'), seg(0.78, 0.78, 0.35, 3.7, '#a97a22'), seg(0.55, 0.55, 0.08, 3.92, '#9fd8e8'));
  }
  const grips = { padlock: [0, -1.0, 0], envelope: [0, -1.15, 0], doc: [0, -1.55, 0], phone: [0, -1.1, 0], bigKey: [0, -0.1, 0], keyFan: [0, 0.1, 0],
    link: [-0.6, -0.65, 0], badge: [0, -1.45, 0], magnifier: [0, -2.9, 0], dice: [0.62, -0.4, 0], spyglass: [1.4, 0, 0], star: [0, -1.25, 0], copies: [0, -1.55, 0] };
  for (const [k, g] of Object.entries(grips)) if (P[k]) P[k].userData.grip = g;
  return P;
}

export function countTris(obj) {
  let n = 0;
  obj.traverse((o) => { if (o.isMesh) n += (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3; });
  return n;
}

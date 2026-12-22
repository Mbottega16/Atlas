// Compositor: 1080x1920 frame = 360x640 3D render (owls + the app's set, nearest x3) + screenshot cards + Instagram-style captions.
import * as THREE from 'three';
import { buildOwl, buildProps, countTris, RES, LOOK } from './owl.js';
import { makeAnimator, ATLAS, SIDE, GESTURES, W as wing, rest as folded } from './anim.js';
import { SETS } from './sets.js';
import { makeShots, solveShot, placeCamera } from './camera.js';
import { makeOverlay, FONTS } from './overlay.js';

const W = 1080, H = 1920, FPS = 30;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const img = (src) => new Promise((ok, bad) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => bad(new Error(src)); i.src = src; });

// ---------------------------------------------------------------- dialogue (exact words from the reel's script)
const norm = (s) => s.toLowerCase().replace(/[^a-z0-9]/g, '').replace('pawned', 'pwned').replace(/^70$/, 'seventy').replace(/^8$/, 'eight').replace(/^9$/, 'nine').replace(/^20$/, 'twenty').replace(/^50$/, 'fifty').replace(/^3$/, 'three').replace(/^2$/, 'two').replace(/^17$/, 'seventeen').replace(/^5$/, 'five').replace(/^10$/, 'ten');

// Give every script token a time by aligning it (LCS) with the measured word timestamps.
function timeTokens(lines, words) {
  const toks = [];
  let brk = false;
  lines.forEach(([, , text], li) => text.split(' ').forEach((w) => {
    if (w === '/') { brk = true; return; }
    const first = toks.length;
    const parts = w.split('-').map(norm).filter(Boolean);
    toks.push({ li, w, key: parts[0] || '' });
    parts.slice(1).forEach((p) => toks.push({ li, w: '', key: p }));
    if (brk) { toks[first].brk = true; brk = false; }
  }));
  const joined = [];
  for (const w of words) {
    const prev = joined.at(-1), pair = prev ? norm(prev.w) + norm(w.w) : '';
    if (pair === 'virustotal' || pair === 'blocklists') { prev.w = pair; prev.e = w.e; } else joined.push({ ...w });
  }
  const keyed = toks.filter((t) => t.key), heard = joined.map((w) => ({ ...w, key: norm(w.w) }));
  const n = keyed.length, m = heard.length, d = Array.from({ length: n + 1 }, () => new Int16Array(m + 1));
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) d[i][j] = keyed[i].key === heard[j].key ? d[i + 1][j + 1] + 1 : Math.max(d[i + 1][j], d[i][j + 1]);
  for (let i = 0, j = 0; i < n && j < m;) {
    if (keyed[i].key === heard[j].key) { keyed[i].s = heard[j].s; keyed[i].e = heard[j].e; i++; j++; }
    else if (d[i + 1][j] >= d[i][j + 1]) i++; else j++;
  }
  const matched = keyed.filter((t) => t.s !== undefined).length;
  toks.forEach((t, i) => {
    if (t.s !== undefined) return;
    let a = i - 1; while (a >= 0 && toks[a].s === undefined) a--;
    let b = i + 1; while (b < toks.length && toks[b].s === undefined) b++;
    const from = a >= 0 ? toks[a].e : 0, to = b < toks.length ? toks[b].s : from + 0.3;
    t.s = from + ((to - from) * (i - a - 1)) / (b - a); t.e = from + ((to - from) * (i - a)) / (b - a);
  });
  return { toks, matched, total: n };
}

function rr(g, x, y, w, h, r, fill) { g.beginPath(); g.roundRect(x, y, w, h, r); g.fillStyle = fill; g.fill(); }

// ---------------------------------------------------------------- Instagram-style captions
// Short phrases in rounded per-line bubbles (Atlas: white, sidekick: orange); the word being spoken is coloured.
const CAP = { font: '700 %px "Helvetica Neue", Helvetica, Arial, sans-serif', size: 60, maxW: 860, lineH: 84, pad: 24 };
const STYLE = { atlas: { bg: '#ffffff', fg: '#111111', now: '#1d7f96' }, side: { bg: '#e8692c', fg: '#ffffff', now: '#2b1206' } };
function buildChunks(toks, LINES) {
  const words = [];
  let brk = false;
  toks.forEach((t) => {
    if (!t.w) { if (words.length) words.at(-1).e = t.e; return; }
    if (/^[—–-]+$/.test(t.w)) { brk = true; return; }
    words.push({ w: t.w, s: t.s, e: t.e, li: t.li, brk: t.brk || brk }); brk = false;
  });
  const chunks = [];
  let cur = null;
  words.forEach((w, i) => {
    const prev = words[i - 1], chars = cur ? cur.words.reduce((n, x) => n + x.w.length + 1, 0) : 0;
    const split = !cur || w.li !== prev.li || w.brk || cur.words.length >= 4 || chars + w.w.length > 24 || /[.?!;:]$/.test(prev.w) || (/,$/.test(prev.w) && cur.words.length >= 2);
    if (split) { cur = { who: LINES[w.li][1], words: [] }; chunks.push(cur); }
    cur.words.push(w);
  });
  chunks.forEach((c, i) => { c.start = c.words[0].s - 0.05; c.stop = Math.min(chunks[i + 1] ? chunks[i + 1].words[0].s - 0.05 : 1e9, c.words.at(-1).e + 0.6); });
  return chunks;
}
function drawCaption(g, t, chunks, cy, displayStyle = false) {
  const c = chunks.find((x) => t >= x.start && t < x.stop);
  if (!c) return null;
  // Optional bold arcade-title captions for short skits, in the same display face as the reels.
  if (displayStyle) {
    const text = c.words.map((w) => w.w).join(' ');
    let size = 112, font = `900 ${size}px "Anton", Impact, sans-serif`;
    g.save(); g.font = font; g.textAlign = 'center'; g.textBaseline = 'middle';
    const rawWidth = g.measureText(text).width;
    if (rawWidth > 980) { size *= 980 / rawWidth; font = `900 ${size}px "Anton", Impact, sans-serif`; g.font = font; }
    const width = g.measureText(text).width;
    const u = t - c.start, pop = u < 0.18 ? 0.86 + 0.14 * Math.min(1, u / 0.18) : 1;
    g.translate(540, cy); g.scale(pop, pop); g.translate(-540, -cy);
    g.globalAlpha = Math.min(1, u / 0.06);
    g.lineJoin = 'miter'; g.lineWidth = 18; g.strokeStyle = '#29170f'; g.strokeText(text, 540 + 10, cy + 12);
    g.lineWidth = 8; g.strokeStyle = '#e8692c'; g.strokeText(text, 540, cy + 5);
    g.fillStyle = '#fffdf3'; g.fillText(text, 540, cy);
    g.restore();
    return [540 - width / 2 - 18, cy - size / 2 - 12, width + 36, size + 24];
  }
  const st = STYLE[c.who], u = t - c.start;
  g.font = CAP.font.replace('%', CAP.size); g.textBaseline = 'middle'; g.textAlign = 'left';
  const space = g.measureText(' ').width, lines = [[]];
  let lw = 0;
  c.words.forEach((w) => {
    const ww = g.measureText(w.w).width;
    if (lw && lw + space + ww > CAP.maxW) { lines.push([]); lw = 0; }
    lines.at(-1).push({ ...w, ww }); lw += (lw ? space : 0) + ww;
  });
  const widths = lines.map((l) => l.reduce((n, w) => n + w.ww, 0) + space * (l.length - 1));
  const top = cy - (lines.length * CAP.lineH) / 2;
  const k = u < 0.14 ? 0.82 + 0.18 * (1 + 2.4 * (u / 0.14 - 1) ** 3 + 1.4 * (u / 0.14 - 1) ** 2) : 1;
  g.save(); g.translate(540, cy); g.scale(k, k); g.translate(-540, -cy);
  g.globalAlpha = Math.min(1, u / 0.08);
  lines.forEach((l, r) => rr(g, 540 - widths[r] / 2 - CAP.pad, top + r * CAP.lineH, widths[r] + CAP.pad * 2, CAP.lineH + 2, 18, st.bg));
  lines.forEach((l, r) => {
    let x = 540 - widths[r] / 2;
    l.forEach((w) => { g.fillStyle = t >= w.s - 0.03 && t < w.e + 0.05 ? st.now : st.fg; g.fillText(w.w, x, top + r * CAP.lineH + CAP.lineH / 2 + 3); x += w.ww + space; });
  });
  g.restore();
  return [540 - Math.max(...widths) / 2 - CAP.pad, top, Math.max(...widths) + CAP.pad * 2, lines.length * CAP.lineH];
}

// ---------------------------------------------------------------- scene
export async function init({ env, words, timings, reel }) {
  const R = (await import(`/reels/${reel}/reel.js`)).default;
  const segments = Object.entries(timings.final).map(([k, v]) => ({ ...v, who: k.endsWith('sidekick') ? 'side' : 'atlas' }));
  const timed = timeTokens(R.lines, words);

  // Resolve cues to seconds. Phrase cues are searched in order, so repeats find the later occurrence.
  const keys = timed.toks.filter((t) => t.key);
  const resolver = () => {
    let from = 0;
    return (cue) => {
      if (typeof cue === 'number') return cue;
      if (cue.seg) { const at = segments[cue.seg - 1].start; while (from < keys.length && keys[from].s < at - 0.05) from++; return at; }
      const want = cue.split(/[ -]+/).map(norm).filter(Boolean);
      for (let i = from; i <= keys.length - want.length; i++) if (want.every((w, k) => keys[i + k].key === w)) { from = i; return Math.max(0, keys[i].s - 0.04); }
      throw new Error('cue not found in script: ' + cue);
    };
  };
  const inOrder = (rows) => { const f = resolver(); return rows.map(([cue, ...rest]) => [f(cue), ...rest]); };
  const beats = inOrder(R.beats);
  beats.forEach((b, i) => { if (i && b[0] <= beats[i - 1][0]) throw new Error('beats out of order at ' + b[3]); });
  // overlay cues: each phrase resolves to its first occurrence after the item (or the previous item) starts
  const cueAfter = (cue, after = 0) => {
    if (cue == null || typeof cue === 'number') return cue;
    if (cue.seg) return segments[cue.seg - 1].start;
    const want = cue.split(/[ -]+/).map(norm).filter(Boolean);
    for (let i = 0; i <= keys.length - want.length; i++) if (keys[i].s >= after - 0.05 && want.every((w, k) => keys[i + k].key === w)) return Math.max(0, keys[i].s - 0.04);
    throw new Error('overlay cue not found after ' + after.toFixed(2) + 's: ' + cue);
  };
  let prevAt = 0;
  const items = R.overlay.map((src) => {
    const it = structuredClone(src), at = (it.at = cueAfter(it.at, prevAt)), c = (x) => cueAfter(x, at);
    prevAt = at;
    (it.callouts || []).forEach((k) => { k.at = c(k.at ?? at); });
    if (it.typing) it.typing.at = c(it.typing.at ?? at);
    if (it.type === 'count') it.items.forEach((k) => { k.at = c(k.at ?? at); });
    if (it.type === 'chips' || it.type === 'tags') it.items.forEach((k) => { k[0] = c(k[0]); });
    if (it.lines) it.lines.forEach((l) => { if (l[2] != null) l[2] = c(l[2]); });
    for (const k of ['tagAt', 'ctaAt', 'at5']) if (it[k] != null) it[k] = c(it[k]);
    return it;
  });
  items.forEach((it, i) => { if (i && it.at < items[i - 1].at) throw new Error('overlay out of order at item ' + i); });
  const buzz = inOrder(R.buzz), sparkle = resolver()(R.sparkle), motion = inOrder(R.motion);
  const ev = Object.fromEntries(Object.entries(R.events || {}).map(([k, v]) => [k, cueAfter(v)]));
  let gPrev = 0;
  const gestures = (R.gestures || []).map((g) => { const at = cueAfter(g.at, gPrev); gPrev = at; return { who: 'atlas', dur: 0.9, ...g, at }; });
  // sentences (split on . ? !) with the stressed word each pose hits on, and the stressed words the head nods on
  const STOP = new Set('the and but for with that this you your are was were its it\'s has have had not can just they them their there then than from into out off our his her him she who what when how why all any too very also yep yes'.split(' '));
  const loudness = (x) => { let s = 0, n = 0; for (let f = Math.round(x.s * FPS); f <= Math.round(x.e * FPS) && f < env.length; f++) { s += env[f]; n++; } return n ? s / n : 0; };
  const sentences = [], stress = [];
  {
    let cur = [];
    const close = () => {
      const tk = cur.filter((x) => x.s != null); cur = [];
      if (!tk.length) return;
      const who = R.lines[tk[0].li][1] === 'side' ? 'side' : 'atlas', s = tk[0].s, e = tk.at(-1).e;
      const content = tk.filter((x) => x.key.length >= 3 && !STOP.has(x.key));
      const pool = content.filter((x) => x.s <= s + 0.6 * (e - s));
      const hit = (pool.length ? pool : content.length ? content : tk).reduce((a, b) => (loudness(b) > loudness(a) ? b : a));
      sentences.push({ who, s, e, hit: Math.max(s, hit.s - 0.04), q: tk.some((x) => /\?/.test(x.w)) });
      const med = content.map(loudness).sort((a, b) => a - b)[Math.floor(content.length / 2)] || 0;
      content.forEach((x) => { if (loudness(x) >= med) stress.push({ who, s: x.s }); });
    };
    timed.toks.forEach((x, i) => { cur.push(x); const nx = timed.toks[i + 1]; if (/[.?!]["']?$/.test(x.w) || !nx || nx.li !== x.li) close(); });
  }
  const anim = makeAnimator({ env, words, segments, beats, buzz, ev, gestures, sentences, stress });
  const total = env.length / FPS;
  // camera shots: one per beat (a beat without one keeps the previous shot)
  // Steady camera (the default, after the reference raccoon): a frontal two-shot is home, the speaker gets a frontal
  // medium or close single, and the camera barely moves; the life comes from the poses. A reel can ask for the
  // older angle-per-beat style with camera: 'dynamic'.
  const steady = (R.camera || 'steady') === 'steady';
  const speakerNear = (t) => (segments.find((s) => t >= s.start - 0.05 && t < s.start + s.dur) || segments.find((s) => s.start >= t) || segments.at(-1)).who;
  const exchange = (t, who) => segments.some((s) => s.who !== who && s.start + s.dur > t - 2.5 && s.start < t + 2.5);
  const steadySpec = (spec, t) => {
    const type = spec.split(':')[0], sp = speakerNear(t + 0.1);
    if (type === 'wide') return 'wide';
    if (type === 'push') return 'push:' + sp;
    if (['two', 'side3q', 'high'].includes(type)) return exchange(t, sp) ? 'two' : 'full:' + sp;
    if (type === 'close' || type === 'mcu') return type + ':' + sp;
    return 'full:' + sp; // low, dutch, orbit, over-the-shoulder: the presenter, full body, centred
  };
  const shotList = [];
  // steady also listens to sentence starts: once an exchange is over, the next sentence cuts back to the presenter
  const events = [...beats.filter((b) => b[4]).map((b) => ({ t: b[0], beat: b[4] })), ...(steady ? sentences.map((x) => ({ t: Math.max(0, x.s - 0.04), who: x.who })) : [])].sort((a, b) => a.t - b.t);
  events.forEach((ev) => {
    let spec;
    if (ev.beat) spec = steady ? steadySpec(ev.beat, ev.t) : ev.beat;
    else {
      const last = shotList.at(-1); if (!last) return;
      const [lt, lw] = last.spec.split(':');
      if (lt === 'two' && !exchange(ev.t, ev.who)) spec = 'full:' + ev.who;
      else if (lw && lw !== ev.who && lt !== 'wide') spec = 'full:' + ev.who;
      else return;
    }
    const b = [ev.t], last = shotList.at(-1);
    if (last && last.spec === spec) return;
    // steady: at most one cut every 3 s, unless the speaker changes or the beat asks for a push-in or the wide
    if (steady && last && b[0] - last.t < 3 && spec.split(':')[1] === last.spec.split(':')[1] && !/^(push|wide)/.test(spec)) return;
    shotList.push({ t: b[0], spec });
  });
  shotList.forEach((s, i) => { s.end = shotList[i + 1] ? shotList[i + 1].t : total; s.n = i; });
  // decided once per shot, so the framing never bobs: does Atlas hold the padlock out during it?
  for (const s of shotList) for (let t = s.t + 0.2; t < s.end; t += 0.2) if (anim.evalOwl('atlas', t, Math.round(t * 30)).props?.padlock) { s.held = { atlas: [-5.5, 7.0, 3.5] }; break; }

  const assets = {};
  for (const [k, file] of Object.entries(R.images)) assets[k] = await img(`/media/${reel}/${file}`);
  assets.logo = await img('/media/logo.png');
  for (const f of Object.values(FONTS)) for (const w of ['', 'bold']) await document.fonts.load(`${w} 40px ${f}`);
  const overlay = makeOverlay(items, assets, R.theme);

  const out = document.getElementById('out'), g = out.getContext('2d');
  const renderer = new THREE.WebGLRenderer({ antialias: LOOK.aa, alpha: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(1); renderer.setSize(RES.w, RES.h, false);
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
  const scene = new THREE.Scene();
  const set = SETS[R.set](assets);
  scene.add(set.group); scene.background = new THREE.Color(set.bg); scene.fog = new THREE.Fog(...set.fog);
  const cam = new THREE.PerspectiveCamera(44, RES.w / RES.h, 0.5, 400);

  // where each owl stands; a skit can bring them closer together with `marks` in its reel.js
  const marks = R.marks || { atlas: { x: -4.6, z: 0, yaw: 0.32, s: 1 }, side: { x: 4.6, z: 0.6, yaw: -0.38, s: 0.82 } };
  const shotFn = makeShots(marks, { steady: (R.camera || 'steady') === 'steady' });
  const props = { atlas: buildProps(), side: buildProps() };
  const owls = { atlas: { rig: buildOwl('atlas') }, side: { rig: buildOwl('sidekick') } };
  const tris = {};
  for (const [who, o] of Object.entries(owls)) {
    tris[who] = countTris(o.rig.root);
    const m = marks[who];
    o.rig.root.userData.base = { x: m.x, z: m.z, yaw: m.yaw };
    o.rig.root.scale.setScalar(m.s);
    scene.add(o.rig.root);
    for (const p of Object.values(props[who])) { p.visible = false; o.rig.inner.add(p); }
    o.rig.root.traverse((x) => { if (x.isMesh) { x.castShadow = true; x.receiveShadow = false; } });
  }

  function applyProps(who, list) {
    const ps = props[who];
    for (const [name, obj] of Object.entries(ps)) {
      const d = list[name];
      obj.visible = !!d;
      if (!d) continue;
      obj.position.set(...d.pos); obj.rotation.set(...d.rot); obj.scale.setScalar(d.s);
      // a held prop sits in the hand: its grip point goes to the hand's grip point, keeping the pose's rotation
      if (d.hold && obj.userData.grip) {
        const rig = owls[who].rig, gp = rig.inner.worldToLocal(rig.grips[d.hold].getWorldPosition(new THREE.Vector3()));
        const off = new THREE.Vector3(...obj.userData.grip).multiplyScalar(d.s).applyEuler(obj.rotation);
        obj.position.copy(gp.sub(off));
      }
      if (name === 'magnifier') {
        const near = Math.max(...[-1.22, 1.22].map((ex) => 1 - clamp((Math.hypot(d.pos[0] - ex, d.pos[1] - 7.85) - 0.55) / 0.5)));
        obj.userData.big.visible = near > 0.5; obj.userData.glass.visible = near <= 0.5;
        obj.userData.big.position.z = 0.02;
      }
      if (name === 'phone') {
        const flash = d.buzz > 0.05 ? Math.floor(d.t * 9) % 2 === 0 : Math.floor(d.t * 1.6) % 2 === 0;
        obj.userData.scr.material.map = flash ? obj.userData.on : obj.userData.off;
        obj.userData.rays.visible = d.buzz > 0.1 && Math.floor(d.t * 12) % 3 !== 0;
      }
      if (name === 'laptop') {
        const { up, over } = obj.userData, L = 7 * (d.receipt || 0), a = Math.min(L, 2.4), b = Math.max(0, L - 2.4);
        up.visible = a > 0.05; over.visible = b > 0.05;
        up.scale.y = Math.max(0.01, a); up.position.set(0, a / 2, 0); up.material.map.repeat.y = a / 1.2;
        const th = 2.3; over.scale.y = Math.max(0.01, b); over.rotation.x = th; over.position.set(0, a + Math.cos(th) * b / 2, Math.sin(th) * b / 2); over.material.map.repeat.y = b / 1.2;
      }
      if (name === 'hash') {
        obj.userData.blocks.forEach((m, i) => {
          const row = Math.floor(i / 6), col = i % 6, a = clamp((d.appear * 12 - i * 0.6) / 2.5), s = a < 1 ? 1.25 * a - 0.25 * a * a : 1;
          const f = i < 5 ? d.fly : 0, ff = f * f;
          m.position.set(-2.9 + col * 1.15 + f * (i - 2) * 1.6, 1.2 * (1 - row) + ff * 9 + Math.sin(d.t * 3 + i) * 0.08, -f * 4);
          m.rotation.set(f * 5 + i, f * 3, f * 2);
          m.scale.setScalar(Math.max(0.01, s * (1 - Math.max(0, f - 0.7) / 0.3)));
          m.visible = a > 0.02;
        });
      }
      if (name === 'badge') { const f = d.flip, e = f * f * (3 - 2 * f); obj.rotation.y = d.rot[1] + Math.PI * e; obj.position.y = d.pos[1] + 0.8 * Math.sin(Math.PI * f); }
      if (name === 'copies') {
        obj.userData.sheets.forEach((m, i) => {
          const k = clamp(d.k * 1.3 - i * 0.18), dir = [[-1.4, 1.2, 0.6], [1.6, 1.5, -0.4], [0.2, 2.2, -1.6]][i];
          m.position.set(dir[0] * k * 6, dir[1] * k * 6, 0.2 + dir[2] * k * 6); m.rotation.set(k * 4 * (i + 1), k * 3, k * 2 * (i - 1));
          m.scale.setScalar(Math.max(0.01, 1 - Math.max(0, k - 0.6) / 0.4)); m.visible = k > 0.02;
        });
      }
      if (name === 'folder') {
        obj.userData.loose.forEach((s, i) => {
          const k = (d.t * 0.75 + i / 6) % 1, side = i % 2 ? 1 : -1;
          s.position.set(side * (1.7 + 1.5 * k + 0.25 * Math.sin(k * 11 + i)), 1.9 - 5.0 * k * k, 0.3 + (i % 3) * 0.3);
          s.rotation.set(k * 3 + i, k * 2, side * (0.4 + k * 2.4));
        });
        obj.userData.stack.forEach((s, i) => { s.position.x = -1.35 + (i % 6) * 0.54 + 0.09 * Math.sin(d.t * 5 + i * 1.7); });
      }
    }
  }

  const chunks = buildChunks(timed.toks, R.lines);
  const state = (i) => ({ atlas: anim.evalOwl('atlas', i / FPS, i), side: anim.evalOwl('side', i / FPS, i) });
  const layout = (t) => overlay.layout(t);
  const shotAt = (t) => shotList.find((s) => t >= s.t && t < s.end) || shotList.at(-1);
  const toPx = (v) => { const p = v.clone().project(cam); return [(p.x + 1) * 540, (1 - p.y) * 960, p.z]; };

  // pose everything for frame i and place the camera
  function setup(i, dt = 0) {
    const t0 = i / FPS, t = t0 + dt, S = { atlas: anim.evalOwl('atlas', t, i), side: anim.evalOwl('side', t, i) }, L = layout(t0), sh = shotAt(t0);
    for (const who of ['atlas', 'side']) { owls[who].rig.apply(S[who]); owls[who].rig.root.updateMatrixWorld(true); applyProps(who, S[who].props); }
    set.update(t, ev);
    // on a cut the camera lands straight in the framing the new graphics need; inside a shot it dollies to make room
    const top = t0 - sh.t < 0.4 ? layout(Math.max(t0, sh.t + 0.4)).top : L.top;
    placeCamera(cam, solveShot(shotFn(sh.spec, clamp((t - sh.t) / (sh.end - sh.t)), sh.end - sh.t, sh.n), marks, top, undefined, sh.held), t);
    scene.updateMatrixWorld(true);
    return { t, S, L, sh };
  }
  // where a beak sits on the 1080x1920 frame, how big one owl-unit is there, and whether the face points at the camera
  function beakInfo(who) {
    const r = owls[who].rig, p0 = r.beakRef.getWorldPosition(new THREE.Vector3());
    const p1 = r.beakRef.localToWorld(new THREE.Vector3(1, 0, 0));
    const a = toPx(p0), b = toPx(p1);
    const fwd = new THREE.Vector3(0, 0, 1).applyQuaternion(r.head.getWorldQuaternion(new THREE.Quaternion()));
    const facing = fwd.dot(cam.position.clone().sub(p0).normalize());
    return { x: Math.round(a[0]), y: Math.round(a[1]), ppu: +Math.hypot(b[0] - a[0], b[1] - a[1]).toFixed(1), facing: +facing.toFixed(2), front: a[2] < 1 };
  }

  // the reference's last pass: about 23 levels per channel through a 4x4 Bayer matrix, on the small picture
  const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16 - 0.5);
  const small = document.createElement('canvas'); small.width = RES.w; small.height = RES.h;
  const sg = small.getContext('2d', { willReadFrequently: true });
  function dither(src) {
    sg.drawImage(src, 0, 0); const im = sg.getImageData(0, 0, RES.w, RES.h), d = im.data, L = 22;
    for (let y = 0; y < RES.h; y++) for (let x = 0; x < RES.w; x++) {
      const o = (y * RES.w + x) * 4, b = BAYER[(y & 3) * 4 + (x & 3)];
      for (let c = 0; c < 3; c++) d[o + c] = Math.round(Math.min(L, Math.max(0, (d[o + c] / 255) * L + b))) * (255 / L);
    }
    sg.putImageData(im, 0, 0); return small;
  }
  async function frame(i, { owlsOnly = false } = {}) {
    // motion blur: average LOOK.blur sub-frames spread over half a frame (a 180-degree shutter), then the frame itself on top
    const n = Math.max(1, LOOK.blur | 0);
    g.imageSmoothingEnabled = W % RES.w !== 0;
    for (let j = 0; j < n; j++) {
      if (n > 1) setup(i, ((j + 0.5) / n - 0.5) * 0.5 / FPS);
      else setup(i);
      set.group.visible = !owlsOnly;
      renderer.render(scene, cam);
      set.group.visible = true;
      g.globalAlpha = 1 / (j + 1);
      g.drawImage(LOOK.dither ? dither(renderer.domElement) : renderer.domElement, 0, 0, RES.w, RES.h, 0, 0, W, H);
    }
    g.globalAlpha = 1;
    if (LOOK.dither) { g.fillStyle = 'rgba(10,4,24,0.07)'; for (let y = 4; y < H; y += 8) g.fillRect(0, y, W, 4); }
    const { t, S, L } = setup(i);
    g.imageSmoothingEnabled = true;
    if (owlsOnly) return out.toDataURL('image/jpeg', 0.94);
    overlay.draw(g, t);
    // pixel sparkles burst from the star on the score reveal
    const u = t - sparkle, star = props.atlas.star;
    if (u > 0 && u < 1.3 && star.visible) {
      const [sx, sy] = toPx(star.getWorldPosition(new THREE.Vector3()));
      for (let k = 0; k < 28; k++) {
        const a = (k / 28) * Math.PI * 2 + (k % 3), r = 70 + (260 + (k % 5) * 45) * u;
        g.globalAlpha = 1 - u / 1.3; g.fillStyle = k % 3 ? '#ffd23f' : '#ffffff';
        g.fillRect(Math.round((sx + Math.cos(a) * r) / 9) * 9, Math.round((sy + Math.sin(a) * r * 0.8 + 120 * u * u) / 9) * 9, 18, 18);
        g.globalAlpha = 1;
      }
    }
    // captions sit under the speaker's beak so they never cover the lip-sync
    const who = anim.speakerAt(t);
    let cy = 1400;
    if (who) { const b = beakInfo(who); if (b.front && b.x > 0 && b.x < W && b.y > 0 && b.y < H) cy = clamp(b.y + 0.9 * b.ppu + 120, 1380, 1560); }
    drawCaption(g, t, chunks, cy, R.captionStyle === 'display');
    return out.toDataURL('image/jpeg', 0.94);
  }

  // Pose numbers and beak positions for the acceptance checks.
  function probe(i) {
    const { t, S, L, sh } = setup(i), pick = (P) => ({ name: P.name, jaw: P.jaw, head: P.head, L: P.L.p, R: P.R.p, body: [P.body.x, P.body.y, P.body.roll, P.body.pitch], turn: P.turn, air: P.air, eye: P.eye, props: Object.keys(P.props) });
    return { atlas: pick(S.atlas), side: pick(S.side), speaker: anim.speakerAt(t), shot: sh.spec, card: L.card, top: Math.round(L.top), beak: { atlas: beakInfo('atlas'), side: beakInfo('side') } };
  }

  // Motion scan: each speaker rendered alone from a fixed camera on its own mark (no set, no shot moves), beak masked.
  // For every speaking half-second: the share of the owl's pixels that change.
  function motionScan() {
    const gl = renderer.getContext(), buf = {}, out2 = [];
    const fixed = new THREE.PerspectiveCamera(40, RES.w / RES.h, 0.5, 400);
    set.group.visible = false; scene.background = null; renderer.setClearColor(0x000000, 0);
    for (let i = 0; i < env.length; i++) {
      const t = i / FPS, who = anim.speakerAt(t);
      if (!who) continue;
      setup(i);
      const m = marks[who], other = who === 'atlas' ? 'side' : 'atlas';
      owls[other].rig.root.visible = false;
      fixed.position.set(m.x + Math.sin(m.yaw) * 30 * m.s, 6 * m.s, m.z + Math.cos(m.yaw) * 30 * m.s); fixed.lookAt(m.x, 5 * m.s, m.z); fixed.updateMatrixWorld();
      renderer.render(scene, fixed);
      owls[other].rig.root.visible = true;
      const px = new Uint8Array(RES.w * RES.h * 4); gl.readPixels(0, 0, RES.w, RES.h, gl.RGBA, gl.UNSIGNED_BYTE, px);
      const bp = owls[who].rig.beakRef.getWorldPosition(new THREE.Vector3()).project(fixed);
      buf[i] = { px, who, mx: (bp.x + 1) * RES.w / 2, my: (1 - bp.y) * RES.h / 2 };
      const a = buf[i - 15];
      if (a && a.who === who) {
        let on = 0, diff = 0;
        for (let y = 0; y < RES.h; y++) for (let x = 0; x < RES.w; x++) {
          const k = ((RES.h - 1 - y) * RES.w + x) * 4;
          if (!a.px[k + 3] && !px[k + 3]) continue;
          if (Math.abs(x - buf[i].mx) < 16 && Math.abs(y - buf[i].my) < 16) continue;
          on++; if (Math.abs(a.px[k] - px[k]) + Math.abs(a.px[k + 1] - px[k + 1]) + Math.abs(a.px[k + 2] - px[k + 2]) + Math.abs(a.px[k + 3] - px[k + 3]) > 24) diff++;
        }
        out2.push([+((i - 15) / FPS).toFixed(2), who, diff / Math.max(1, on)]);
      }
      delete buf[i - 16];
    }
    set.group.visible = true; scene.background = new THREE.Color(set.bg);
    return out2;
  }
  // Hand check: Atlas alone, camera on his raised right hand, one picture per hand shape.
  async function handSheet() {
    const shapes = ['relaxed', 'open', 'point', 'one', 'two', 'three', 'fist', 'thumbsUp', 'grip', 'pinch', 'present', 'claw'];
    const cam2 = new THREE.PerspectiveCamera(32, RES.w / RES.h, 0.3, 200), m = marks.atlas, outs = [];
    owls.side.rig.root.visible = false;
    for (const name of shapes) {
      const P = ATLAS.watch(1, 1, { buzz: 0, ev: {} });
      P.turn = 0; P.head = [0, 0, 0]; P.body = { ...P.body, yaw: 0, pitch: 0 };
      P.R = name === 'thumbsUp' ? GESTURES.thumbsUp(1, 0, {}) : wing([3.0, 7.6, 2.8], [0.1, 1, 0.15], { hand: name, pole: [1, -0.6, -0.3] });
      P.L = wing([-2.75, 3.0, 0.35], [-0.15, -1, 0.1], { hand: 'relaxed' });
      P.jaw = 0; P.name = 'test'; owls.atlas.rig.apply(P); applyProps('atlas', {});
      owls.atlas.rig.root.updateMatrixWorld(true);
      const target = owls.atlas.rig.inner.localToWorld(new THREE.Vector3(3.1, 8.3, 2.8));
      if (name === 'thumbsUp') target.copy(owls.atlas.rig.inner.localToWorld(new THREE.Vector3(2.9, 6.5, 3.5)));
      cam2.position.copy(target).add(new THREE.Vector3(Math.sin(m.yaw) * 9, 0.8, Math.cos(m.yaw) * 9)); cam2.lookAt(target); cam2.updateMatrixWorld();
      renderer.render(scene, cam2);
      g.imageSmoothingEnabled = false; g.drawImage(renderer.domElement, 0, 0, RES.w, RES.h, 0, 0, W, H);
      g.font = '700 70px "Space Mono"'; g.fillStyle = '#fff'; g.fillText(name, 40, 420);
      outs.push(out.toDataURL('image/jpeg', 0.9));
    }
    owls.side.rig.root.visible = true;
    return outs;
  }
  // Body templates for approval: each owl alone on a plain studio backdrop (no set), as turnarounds, poses with
  // held objects, and wingtip close-ups. Returns one image per sheet.
  async function bodySheet() {
    const studio = new THREE.Group();
    studio.add(new THREE.HemisphereLight('#e2ebff', '#3a3040', 1.35));
    const key = new THREE.DirectionalLight('#fff4e2', 2.4); key.position.set(8, 20, 22); studio.add(key, key.target);
    const rim = new THREE.DirectionalLight('#7fb0ff', 1.1); rim.position.set(-12, 10, -16); studio.add(rim);
    scene.add(studio); set.group.visible = false;
    const bg0 = scene.background, fog0 = scene.fog; scene.background = new THREE.Color('#2b3344'); scene.fog = null;
    const cam2 = new THREE.PerspectiveCamera(30, RES.w / RES.h, 0.5, 400), CW = 360, CH = 640;
    const ctx = { buzz: 0, ev: { five: 1e9, share: 1e9, flip: 1e9 } };
    const cell = (who, P, yaw, label, view = 'full') => {
      const o = owls[who], other = who === 'atlas' ? 'side' : 'atlas', base = o.rig.root.userData.base, keep = { ...base }, s = marks[who].s;
      owls[other].rig.root.visible = false; o.rig.root.visible = true;
      Object.assign(base, { x: 0, z: 0, yaw });
      for (const k of ['atlas', 'side']) applyProps(k, {});
      P.jaw = P.jaw || 0; o.rig.apply(P); o.rig.root.updateMatrixWorld(true); applyProps(who, P.props || {});
      if (view === 'full') { cam2.position.set(0, 6.4 * s, 42 * s); cam2.lookAt(0, 5.8 * s, 0); }
      else if (view === 'prop') { const pr = Object.keys(P.props)[0], c = props[who][pr].getWorldPosition(new THREE.Vector3()); cam2.position.set(c.x, c.y + 0.2, c.z + 15); cam2.lookAt(c.x, c.y - 0.5, c.z); }
      else { const h = o.rig.grips[view].getWorldPosition(new THREE.Vector3()); cam2.position.set(h.x + 0.9, h.y + 1.6, h.z + 13); cam2.lookAt(h.x + 0.9, h.y + 1.3, h.z); }
      cam2.updateMatrixWorld(); renderer.render(scene, cam2);
      Object.assign(base, keep); owls[other].rig.root.visible = true;
      const c = document.createElement('canvas'); c.width = CW; c.height = CH; const x = c.getContext('2d');
      x.imageSmoothingEnabled = false; x.drawImage(renderer.domElement, 0, 0, RES.w, RES.h, 0, 0, CW, CH);
      x.font = '700 26px "Space Mono"'; x.fillStyle = '#fff'; x.fillText(label, 14, 34);
      return c;
    };
    const sheet = (title, cells, cols) => {
      const rows = Math.ceil(cells.length / cols), c = document.createElement('canvas'); c.width = cols * CW; c.height = rows * CH + 70;
      const x = c.getContext('2d'); x.fillStyle = '#1b2130'; x.fillRect(0, 0, c.width, c.height);
      x.font = '700 40px "Anton"'; x.fillStyle = '#fff'; x.fillText(title, 18, 52);
      cells.forEach((cc, i) => x.drawImage(cc, (i % cols) * CW, 70 + Math.floor(i / cols) * CH));
      return c.toDataURL('image/jpeg', 0.92);
    };
    const neutral = (P) => { P.turn = 0; P.step = [0, 0]; P.head = [0, 0, 0]; P.body = { ...P.body, yaw: 0 }; P.eye = { ...P.eye, gx: 0, gy: 0.1 }; return P; };
    const A = (name) => ATLAS[name](1.2, 1.2, ctx), Sd = (name) => SIDE[name](1.2, 1.2, ctx);
    const withWings = (P, L, R) => { neutral(P); if (L) P.L = L; if (R) P.R = R; return P; };
    const rest = () => A('watch');
    const out = [];
    // 1. turnarounds
    out.push(sheet('TURNAROUND: ATLAS AND PIP (FRONT, 3/4, SIDE, BACK)', [
      cell('atlas', withWings(A('watch'), folded(-1), folded(1)), 0, 'atlas front'),
      cell('atlas', withWings(A('watch'), folded(-1), folded(1)), 0.8, 'atlas 3/4'),
      cell('atlas', withWings(A('watch'), folded(-1), folded(1)), 1.57, 'atlas side'),
      cell('atlas', withWings(A('watch'), folded(-1), folded(1)), 3.14, 'atlas back'),
      cell('side', withWings(Sd('curious'), folded(-1), folded(1)), 0, 'pip front'),
      cell('side', withWings(Sd('curious'), folded(-1), folded(1)), 0.8, 'pip 3/4'),
      cell('side', withWings(Sd('curious'), folded(-1), folded(1)), 1.57, 'pip side'),
      cell('side', withWings(Sd('curious'), folded(-1), folded(1)), 3.14, 'pip back'),
    ], 4));
    // 2. poses and grasping
    out.push(sheet('ATLAS: GESTURES AND GRASPING', [
      cell('atlas', withWings(A('watch'), folded(-1), GESTURES.wave(1, 0.3, {})), 0, 'wave'),
      cell('atlas', withWings(A('watch'), folded(-1), GESTURES.pointCam(1, 0)), 0, 'point at you (raised)'),
      cell('atlas', A('present'), 0, 'present'),
      cell('atlas', A('thumbs'), 0, 'thumbs up'),
      cell('atlas', withWings(A('watch'), folded(-1), GESTURES.count(1, 0, { n: 3 })), 0, 'count three'),
      cell('atlas', A('keyUp'), 0, 'grip: key'),
      cell('atlas', A('padlock'), 0, 'grip: padlock'),
      cell('atlas', A('phone'), 0, 'grip: phone'),
      cell('atlas', A('starHigh' in ATLAS ? 'starHigh' : 'starReveal'), 0, 'two wings: star'),
      cell('atlas', A('typing'), 0, 'typing (laptop)'),
      cell('atlas', A('business'), 0, 'shrug'),
      cell('atlas', A('hugDoc'), 0, 'hug: file'),
    ], 4));
    // 3. Pip
    out.push(sheet('PIP: GESTURES AND GRASPING', [
      cell('side', Sd('shocked'), 0, 'shocked'), cell('side', Sd('question'), 0, 'question'), cell('side', Sd('thumbsUp'), 0, 'thumbs up'),
      cell('side', Sd('spyglass'), 0, 'grip: spyglass'), cell('side', Sd('worriedTyping'), 0, 'typing (laptop)'), cell('side', Sd('cheer'), 0, 'cheer'),
    ], 3));
    // 4. wingtip close-ups
    const hands = ['relaxed', 'open', 'point', 'two', 'three', 'fist', 'grip', 'thumbsUp'];
    out.push(sheet('WINGTIPS: FOUR FEATHER-FINGERS (CLOSE-UP)', hands.map((h) => {
      const P = A('watch'); P.turn = 0; P.head = [0, 0, 0];
      P.R = h === 'thumbsUp' ? GESTURES.thumbsUp(1, 0, {}) : wing([3.0, 7.4, 2.8], [0.1, 1, 0.15], { hand: h, pole: [1, -0.6, -0.3] });
      return cell('atlas', P, 0, h, 'R');
    }), 4));
    // 5. held props close up: the hand lies flat behind a flat prop, so no fingertip comes through its face
    out.push(sheet('HELD PROPS (CLOSE-UP): FINGERS STAY BEHIND', [['phone', 'phone'], ['padlock', 'padlock'], ['mailUp', 'envelope'], ['badgeFlip', 'badge'], ['leakCopies', 'document'], ['starShow', 'star']].map(([pose, label]) => {
      const P = A(pose); P.turn = 0; P.body = { ...P.body, yaw: 0 };
      return cell('atlas', P, 0, label, 'prop');
    }), 3));
    // 6. expressions: faces only
    const faces = (who, list) => list.map((name) => { const P = who === 'atlas' ? A(name) : Sd(name); neutral(P); P.eye = { ...(who === 'atlas' ? A(name) : Sd(name)).eye }; P.air = 0; const c = cell(who, P, 0, name);
      const z = document.createElement('canvas'); z.width = CW; z.height = CH; const x = z.getContext('2d'); x.imageSmoothingEnabled = false; x.fillStyle = '#2b3344'; x.fillRect(0, 0, CW, CH); x.drawImage(c, 80, 190, 200, 356, 0, 40, CW, 600); x.font = '700 26px "Space Mono"'; x.fillStyle = '#fff'; x.fillText(name, 14, 34); return z; });
    out.push(sheet('EXPRESSIONS: ATLAS (TOP), PIP (BOTTOM)', [...faces('atlas', ['watch', 'surprised', 'unimpressed', 'think']), ...faces('side', ['curious', 'shocked', 'skeptic', 'cheer'])], 4));
    scene.remove(studio); set.group.visible = true; scene.background = bg0; scene.fog = fog0;
    return out;
  }
  return { frame, probe, motionScan, handSheet, bodySheet, info: { tris, matched: timed.matched, words: timed.total, chunks: chunks.length, shots: shotList.length, beats, motion, jaw: Array.from(anim.jaw), segments } };
}

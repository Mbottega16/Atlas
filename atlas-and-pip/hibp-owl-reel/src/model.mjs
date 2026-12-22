// The locked owl models. Run outside the sandbox (Chrome).
//   node src/model.mjs check    fail if either body differs from ../owls/baseline.json
//   node src/model.mjs lock     write a new baseline (only after the owner approves a body change)
//   node src/model.mjs export   1024 px transparent portraits and .glb files into ../owls/
// `check --nudge` moves one vertex first, to prove the check can fail.
import { chromium } from 'playwright-core';
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { join, extname, resolve } from 'node:path';

const ROOT = resolve(import.meta.dirname, '..'), OWLS = resolve(ROOT, '../owls'), BASE = join(OWLS, 'baseline.json');
const mode = process.argv[2] || 'check', nudge = process.argv.includes('--nudge');
if (!['check', 'lock', 'export'].includes(mode)) throw new Error('usage: node src/model.mjs check|lock|export');

const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=metal', '--enable-gpu'] });
const page = await browser.newPage();
page.on('pageerror', (e) => console.error('PAGE ERROR', e.message));
await page.route('**/*', (route) => {
  const path = decodeURIComponent(new URL(route.request().url()).pathname);
  if (path === '/') return route.fulfill({ contentType: 'text/html', body: '<!doctype html><script type="importmap">{"imports":{"three":"/node_modules/three/build/three.module.js"}}</script>' });
  const file = join(ROOT, path);
  if (!file.startsWith(ROOT) || !existsSync(file)) return route.fulfill({ status: 404, body: 'missing ' + path });
  return route.fulfill({ body: readFileSync(file), contentType: extname(file) === '.js' ? 'text/javascript' : 'application/octet-stream' });
});
await page.addInitScript(() => { window.LOOK = { snap: false }; });
await page.goto('http://reel.local/');

const result = await page.evaluate(async ({ mode, nudge }) => {
  const THREE = await import('three');
  const { buildOwl, countTris } = await import('/src/owl.js');
  const { rest } = await import('/src/anim.js');
  const neutral = () => ({
    L: rest(-1), R: rest(1), head: [0, 0, 0], headDrop: 0, headFwd: 0, turn: 0, step: [0, 0], foot: [0, 0], air: 0, jaw: 0, props: {},
    body: { x: 0, y: 0, z: 0, pitch: 0, yaw: 0, roll: 0, sq: 1 },
    eye: { lidL: 0, lidR: 0, low: 0, happy: 0, pupil: 1, gx: 0, gy: 0.1, slant: 0, size: 1, blink: 0 },
    brow: { show: 0, tilt: 0, upL: 0, upR: 0 },
  });
  const out = {};
  for (const [name, kind] of [['atlas', 'atlas'], ['pip', 'sidekick']]) {
    const owl = buildOwl(kind); owl.apply(neutral()); owl.root.updateMatrixWorld(true);
    const meshes = []; owl.root.traverse((o) => { if (o.isMesh) meshes.push(o); });
    if (mode !== 'export') {
      if (nudge && name === 'atlas') { const p = meshes[0].geometry.attributes.position; p.setX(0, p.getX(0) + 0.05); }
      const v = new THREE.Vector3(), textures = [];
      const parts = meshes.map((m) => {
        const pos = [];
        for (let i = 0; i < m.geometry.attributes.position.count; i++) { m.getVertexPosition(i, v).applyMatrix4(m.matrixWorld); pos.push(+v.x.toFixed(3), +v.y.toFixed(3), +v.z.toFixed(3)); }
        const mats = [].concat(m.material);
        for (const t of mats.map((x) => x.map).filter(Boolean)) {
          const c = document.createElement('canvas'); c.width = 16; c.height = 12; const g = c.getContext('2d'); g.drawImage(t.image, 0, 0, 16, 12);
          textures.push([...g.getImageData(0, 0, 16, 12).data]);
        }
        return { colour: mats.map((x) => x.color.getHexString()).join(), shown: m.visible, pos };
      });
      out[name] = { triangles: countTris(owl.root), parts, textures };
    } else {
      const scene = new THREE.Scene(); scene.add(owl.root);
      scene.add(new THREE.HemisphereLight('#e2ebff', '#3a3040', 1.35));
      const key = new THREE.DirectionalLight('#fff4e2', 2.4); key.position.set(8, 20, 22); scene.add(key);
      const rim = new THREE.DirectionalLight('#7fb0ff', 1.1); rim.position.set(-12, 10, -16); scene.add(rim);
      const r = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
      r.setSize(1024, 1024, false); r.setClearColor(0, 0);
      const box = new THREE.Box3().setFromObject(owl.root, true), size = box.getSize(new THREE.Vector3()), mid = box.getCenter(new THREE.Vector3());
      const cam = new THREE.PerspectiveCamera(20, 1, 0.5, 400), dist = (Math.max(size.x, size.y) * 0.56) / Math.tan((10 * Math.PI) / 180);
      cam.position.set(mid.x, mid.y, mid.z + dist); cam.lookAt(mid); r.render(scene, cam);
      const png = r.domElement.toDataURL('image/png');
      const { GLTFExporter } = await import('/node_modules/three/examples/jsm/exporters/GLTFExporter.js');
      const glb = new Uint8Array(await new GLTFExporter().parseAsync(owl.root, { binary: true }));
      let s = ''; for (let i = 0; i < glb.length; i += 32768) s += String.fromCharCode(...glb.subarray(i, i + 32768));
      out[name] = { png: png.split(',')[1], glb: btoa(s) };
      r.dispose();
    }
  }
  return out;
}, { mode, nudge });
await browser.close();
mkdirSync(OWLS, { recursive: true });

if (mode === 'export') {
  for (const [name, d] of Object.entries(result)) for (const ext of ['png', 'glb']) writeFileSync(join(OWLS, `${name}${ext === 'png' ? '-portrait-1024' : ''}.${ext}`), Buffer.from(d[ext], 'base64'));
  console.log('wrote portraits and .glb files to', OWLS);
} else if (mode === 'lock') {
  writeFileSync(BASE, JSON.stringify(result));
  console.log('locked:', Object.entries(result).map(([n, d]) => `${n} ${d.triangles} triangles, ${d.parts.length} parts`).join(' | '));
} else {
  const base = JSON.parse(readFileSync(BASE)), problems = [];
  for (const [name, want] of Object.entries(base)) {
    const got = result[name];
    if (got.triangles !== want.triangles) problems.push(`${name}: ${got.triangles} triangles, locked ${want.triangles}`);
    if (got.parts.length !== want.parts.length) { problems.push(`${name}: ${got.parts.length} parts, locked ${want.parts.length}`); continue; }
    want.parts.forEach((w, i) => {
      const g = got.parts[i];
      if (g.colour !== w.colour || g.shown !== w.shown) problems.push(`${name} part ${i}: colour or visibility changed`);
      const moved = g.pos.length !== w.pos.length ? Infinity : Math.max(...w.pos.map((v, k) => Math.abs(v - g.pos[k])));
      if (moved > 0.002) problems.push(`${name} part ${i}: shape moved by ${moved.toFixed(3)}`);
    });
    // painted textures: a small tolerance, because another computer may anti-alias the canvas differently
    want.textures.forEach((w, i) => {
      const off = w.reduce((s, v, k) => s + Math.abs(v - (got.textures[i]?.[k] ?? -255)), 0) / w.length;
      if (off > 1.5) problems.push(`${name} texture ${i}: painting changed (average ${off.toFixed(1)} of 255)`);
    });
  }
  console.log(problems.length ? 'MODEL CHANGED\n  ' + problems.slice(0, 20).join('\n  ') : 'models match the locked baseline');
  process.exitCode = problems.length ? 1 : 0;
}

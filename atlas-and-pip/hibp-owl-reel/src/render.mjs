// node src/render.mjs <reel> stills 1.2,5.0 [--owls]   |   node src/render.mjs <reel> full | probes
import { chromium } from 'playwright-core';
import { readFileSync, writeFileSync, mkdirSync, existsSync, readdirSync, statSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { spawn, spawnSync, execFileSync } from 'node:child_process';
import { join, extname, resolve } from 'node:path';

const ROOT = resolve(import.meta.dirname, '..'), FPS = 30;
const [REEL, mode = 'full', arg = ''] = process.argv.slice(2);
if (!REEL || !existsSync(join(ROOT, 'reels', REEL, 'reel.js'))) throw new Error('usage: node src/render.mjs <reel> [full|stills|probes]');
const MEDIA = join(ROOT, 'media', REEL), OUT = join(ROOT, 'out', REEL);
const owlsOnly = process.argv.includes('--owls');
const timings = JSON.parse(readFileSync(join(MEDIA, 'timings.json')));
const words = JSON.parse(readFileSync(join(MEDIA, 'words.json')));
const FRAMES = Math.round(timings.total * FPS);

// Per-frame RMS of the final voice mix.
const raw = execFileSync('ffmpeg', ['-v', 'error', '-i', join(MEDIA, 'voice.wav'), '-ac', '1', '-ar', '48000', '-f', 'f32le', '-'], { maxBuffer: 1 << 28 });
const pcm = new Float32Array(raw.buffer, raw.byteOffset, raw.length / 4);
const env = Array.from({ length: FRAMES }, (_, i) => {
  const a = Math.max(0, Math.round(((i - 0.1) / FPS) * 48000)), b = Math.min(pcm.length, a + 1920);
  let s = 0; for (let k = a; k < b; k++) s += pcm[k] * pcm[k];
  return Math.sqrt(s / Math.max(1, b - a));
});

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.woff2': 'font/woff2', '.css': 'text/css' };
const HTML = `<!doctype html><meta charset="utf-8"><style>@font-face{font-family:"Anton";src:url(/node_modules/@fontsource/anton/files/anton-latin-400-normal.woff2)}@font-face{font-family:"Space Mono";src:url(/node_modules/@fontsource/space-mono/files/space-mono-latin-400-normal.woff2)}@font-face{font-family:"Space Mono";font-weight:700;src:url(/node_modules/@fontsource/space-mono/files/space-mono-latin-700-normal.woff2)}@font-face{font-family:"Caveat";font-weight:700;src:url(/node_modules/@fontsource/caveat/files/caveat-latin-700-normal.woff2)}body{margin:0;background:#000}</style>
<script type="importmap">{"imports":{"three":"/node_modules/three/build/three.module.js"}}</script><canvas id="out" width="1080" height="1920"></canvas>`;

const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=metal', '--enable-gpu'] });
const page = await browser.newPage({ viewport: { width: 540, height: 960 } });
page.on('pageerror', (e) => console.error('PAGE ERROR', e.message));
page.on('console', (m) => (m.type() === 'error' || m.type() === 'warning') && console.error('console:', m.text()));
// serve the project folder to the page without opening any network port
await page.route('**/*', (route) => {
  const path = decodeURIComponent(new URL(route.request().url()).pathname);
  if (path === '/') return route.fulfill({ body: HTML, contentType: 'text/html' });
  const file = join(ROOT, path);
  if (!file.startsWith(ROOT) || !existsSync(file)) return route.fulfill({ status: 404, body: 'missing ' + path });
  return route.fulfill({ body: readFileSync(file), contentType: TYPES[extname(file)] || 'application/octet-stream' });
});
// LOOK=ref (the reference raccoon: 270x480, snapping, 4x4 Bayer dither, light scanlines) | ps1 (default: 360x640, vertex snapping) | clean (540x960, no snapping, anti-aliased) | hd (1080x1920, no snapping, anti-aliased); BLUR=3 adds motion blur
const LOOKS = { ref: { scale: 0.75, snap: true, aa: false, dither: true }, ps1: { scale: 1, snap: true, aa: false }, clean: { scale: 1.5, snap: false, aa: true }, hd: { scale: 3, snap: false, aa: true } };
const look = { ...(LOOKS[process.env.LOOK || 'ps1'] || LOOKS.ps1), blur: Number(process.env.BLUR || 1) };
if (process.env.LOOK && !LOOKS[process.env.LOOK]) throw new Error('LOOK must be ref, ps1, clean or hd');
await page.addInitScript((L) => { window.LOOK = L; }, look);
await page.goto('http://reel.local/');
const info = await page.evaluate(async (data) => {
  const m = await import('/src/comp.js');
  window.reel = await m.init(data);
  return window.reel.info;
}, { env, words, timings, reel: REEL });
console.log('triangles', JSON.stringify(info.tris), `| script words timed ${info.matched}/${info.words} | caption phrases ${info.chunks} | camera shots ${info.shots}`);
mkdirSync(join(OUT, 'stills'), { recursive: true });
writeFileSync(join(OUT, 'info.json'), JSON.stringify({ ...info, env }));

const grab = async (i) => Buffer.from((await page.evaluate(([i, o]) => window.reel.frame(i, { owlsOnly: o }), [i, owlsOnly])).split(',')[1], 'base64');

// Probes are cached against everything that can change them: the code, the reel config and the voice timing.
const probeHash = () => {
  const h = createHash('sha1');
  for (const f of readdirSync(join(ROOT, 'src')).filter((f) => f.endsWith('.js')).sort()) h.update(readFileSync(join(ROOT, 'src', f)));
  h.update(readFileSync(join(ROOT, 'reels', REEL, 'reel.js'))); h.update(JSON.stringify(timings)); h.update(JSON.stringify(words));
  const v = statSync(join(MEDIA, 'voice.wav')); h.update(`${v.size}:${v.mtimeMs}`);
  return h.digest('hex');
};
const writeProbes = async () => {
  const hash = probeHash(), file = join(OUT, 'probes.json');
  if (existsSync(file)) { try { if (JSON.parse(readFileSync(file)).hash === hash) return console.log('probes: cached'); } catch {} }
  const frames = [];
  for (let i = 0; i < FRAMES; i++) frames.push(await page.evaluate((i) => window.reel.probe(i), i));
  writeFileSync(file, JSON.stringify({ hash, frames }));
};

if (!['full', 'stills', 'probes', 'hands', 'body', 'clip'].includes(mode)) throw new Error('unknown mode ' + mode + ' (full | stills | probes | hands | body | clip)');
if (mode === 'body') {
  const sheets = await page.evaluate(() => window.reel.bodySheet());
  sheets.forEach((d, i) => writeFileSync(join(OUT, `body-${i + 1}.jpg`), Buffer.from(d.split(',')[1], 'base64')));
  console.log('wrote', sheets.length, 'body sheets to', OUT);
} else if (mode === 'hands') {
  const shots = await page.evaluate(() => window.reel.handSheet());
  shots.forEach((d, i) => writeFileSync(join(OUT, `stills/hand-${i}.jpg`), Buffer.from(d.split(',')[1], 'base64')));
} else if (mode === 'probes') await writeProbes();
else if (mode === 'clip') { // node src/render.mjs <reel> clip 23.5,4  -> out/<reel>/clips/clip-<start>-<look>.mp4 (a short look test, never a delivery)
  const [start, dur] = arg.split(',').map(Number), tag = `${process.env.LOOK || 'ps1'}${process.env.BLUR > 1 ? '-blur' + process.env.BLUR : ''}`;
  mkdirSync(join(OUT, 'clips'), { recursive: true });
  const file = join(OUT, 'clips', `clip-${start}-${tag}.mp4`);
  const ff = spawn('ffmpeg', ['-y', '-v', 'error', '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'mjpeg', '-i', '-', '-ss', String(start), '-t', String(dur), '-i', join(MEDIA, 'voice.wav'),
    '-c:v', 'libx264', '-preset', 'medium', '-crf', '18', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-shortest', file], { stdio: ['pipe', 'inherit', 'inherit'] });
  const done = new Promise((ok, bad) => ff.on('close', (c) => (c ? bad(new Error('ffmpeg ' + c)) : ok())));
  for (let i = Math.round(start * FPS); i < Math.min(FRAMES, Math.round((start + dur) * FPS)); i++) if (!ff.stdin.write(await grab(i))) await new Promise((r) => ff.stdin.once('drain', r));
  ff.stdin.end(); await done; console.log('wrote', file);
}
else if (mode === 'stills') {
  const tag = process.env.LOOK || process.env.BLUR ? `-${process.env.LOOK || 'ps1'}${process.env.BLUR > 1 ? '-blur' + process.env.BLUR : ''}` : '';
  for (const t of arg.split(',').map(Number)) writeFileSync(join(OUT, `stills/t${t.toFixed(2)}${tag}.jpg`), await grab(Math.min(FRAMES - 1, Math.round(t * FPS))));
} else {
  await writeProbes();
  const file = join(ROOT, `out/atlas-${REEL}-owl-reel${process.env.SUFFIX || ''}.mp4`);
  // never overwrite a finished video by accident
  if (existsSync(file) && !process.env.FORCE) throw new Error(`${file} exists: pick a new SUFFIX (or FORCE=1 to replace it)`);
  // one flat gain that brings the voice peak to -1 dBFS: timing and dynamics are untouched
  const stats = spawnSync('ffmpeg', ['-hide_banner', '-nostats', '-i', join(MEDIA, 'voice.wav'), '-af', 'volumedetect', '-f', 'null', '-'], { encoding: 'utf8' }).stderr;
  const gain = (-1 - Number(stats.match(/max_volume: (-?[\d.]+) dB/)[1])).toFixed(1);
  const ff = spawn('ffmpeg', ['-y', '-v', 'error', '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'mjpeg', '-i', '-', '-i', join(MEDIA, 'voice.wav'),
    '-af', `volume=${gain}dB`, '-c:v', 'libx264', '-preset', 'slow', '-crf', '19', '-pix_fmt', 'yuv420p', '-vf', 'scale=in_range=pc:out_range=tv:out_color_matrix=bt709', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv',
    '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart', '-shortest', file], { stdio: ['pipe', 'inherit', 'inherit'] });
  const done = new Promise((ok, bad) => ff.on('close', (c) => (c ? bad(new Error('ffmpeg ' + c)) : ok())));
  const t0 = Date.now();
  for (let i = 0; i < FRAMES; i++) {
    if (!ff.stdin.write(await grab(i))) await new Promise((r) => ff.stdin.once('drain', r));
    if (i % 300 === 0) console.log(`frame ${i}/${FRAMES} ${((Date.now() - t0) / 1000) | 0}s`);
  }
  ff.stdin.end(); await done;
  console.log('wrote', file);
  writeFileSync(join(OUT, 'motion.json'), JSON.stringify(await page.evaluate(() => window.reel.motionScan())));
}
await browser.close();

// On-screen graphics, drawn at full 1080x1920 over the 3D frame. Each reel lists items in reel.js `overlay`:
//   { at: cue, slot: 'main', type: 'headline' | 'browser' | 'phone' | 'zoom' | 'count' | 'numeral' | 'chips' | 'stamp' |
//     'tape' | 'hash' | 'score' | 'end' | 'lockup' | 'tags' | 'note' | 'label' | 'clear', ...params }
// An item stays until the next item in the same slot. Type faces: Anton (display), Space Mono (labels), Caveat (hand notes).
const TAU = Math.PI * 2, DEG = Math.PI / 180;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const outBack = (x, c = 1.6) => { x = clamp(x); return 1 + (c + 1) * (x - 1) ** 3 + c * (x - 1) ** 2; };
const outCubic = (x) => 1 - (1 - clamp(x)) ** 3;
const outExpo = (x) => (x >= 1 ? 1 : 1 - 2 ** (-10 * clamp(x)));
export const FONTS = { display: '"Anton"', mono: '"Space Mono"', hand: '"Caveat"' };
const F = (fam, size, w = '') => `${w} ${size}px ${FONTS[fam]}`.trim();
const INK = '#0a0f1a';

function rr(g, x, y, w, h, r, fill, stroke, lw) {
  g.beginPath(); g.roundRect(x, y, w, h, r);
  if (fill) { g.fillStyle = fill; g.fill(); }
  if (stroke) { g.strokeStyle = stroke; g.lineWidth = lw; g.stroke(); }
}
function hard(g, s, x, y, { font, fill = '#fff', shadow = 'rgba(6,10,20,0.9)', off = [6, 7], align = 'left', spacing = '0px' }) {
  g.font = font; g.textAlign = align; g.textBaseline = 'alphabetic'; g.letterSpacing = spacing;
  if (shadow) { g.fillStyle = shadow; g.fillText(s, x + off[0], y + off[1]); }
  g.fillStyle = fill; g.fillText(s, x, y);
  g.letterSpacing = '0px';
}
const measure = (g, s, font, spacing = '0px') => { g.font = font; g.letterSpacing = spacing; const w = g.measureText(s).width; g.letterSpacing = '0px'; return w; };
// hand-drawn marks
function scribble(g, cx, cy, rx, ry, p, color, w = 9, seed = 1) {
  const N = 72, turns = 1.12; g.beginPath();
  for (let i = 0; i <= N * clamp(p); i++) {
    const k = i / N, a = -2.4 + k * turns * TAU, wob = 1 + 0.05 * Math.sin(k * 9 + seed) + 0.035 * Math.sin(k * 23 + seed * 3);
    const x = cx + Math.cos(a) * rx * wob * (1 + 0.06 * k), y = cy + Math.sin(a) * ry * wob;
    i ? g.lineTo(x, y) : g.moveTo(x, y);
  }
  g.strokeStyle = color; g.lineWidth = w; g.lineCap = 'round'; g.lineJoin = 'round'; g.stroke();
}
function underline(g, x0, x1, y, p, color, w = 10, seed = 2) {
  const N = 30; g.beginPath();
  for (let i = 0; i <= N * clamp(p); i++) { const k = i / N; const x = x0 + (x1 - x0) * k, yy = y + 5 * Math.sin(k * 7 + seed) + (k - 0.5) * 6; i ? g.lineTo(x, yy) : g.moveTo(x, yy); }
  g.strokeStyle = color; g.lineWidth = w; g.lineCap = 'round'; g.stroke();
}
function marker(g, x, y, w, h, p, color) {
  const ww = w * outCubic(p); if (ww <= 1) return;
  g.fillStyle = color; g.beginPath();
  g.moveTo(x - 6, y + 4); g.lineTo(x + ww + 8, y - 2); g.lineTo(x + ww + 4, y + h + 2); g.lineTo(x - 2, y + h + 6); g.closePath(); g.fill();
}
function arrow(g, x0, y0, x1, y1, p, color, w = 7) {
  const cx = (x0 + x1) / 2 + (y1 - y0) * 0.35, cy = (y0 + y1) / 2 - (x1 - x0) * 0.35, N = 24, pts = [];
  for (let i = 0; i <= N * clamp(p); i++) { const k = i / N; pts.push([(1 - k) ** 2 * x0 + 2 * (1 - k) * k * cx + k * k * x1, (1 - k) ** 2 * y0 + 2 * (1 - k) * k * cy + k * k * y1]); }
  if (pts.length < 2) return;
  g.strokeStyle = color; g.lineWidth = w; g.lineCap = 'round'; g.lineJoin = 'round';
  g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke();
  if (p >= 1) {
    const [ax, ay] = pts.at(-1), [bx, by] = pts.at(-3), a = Math.atan2(ay - by, ax - bx);
    g.beginPath(); g.moveTo(ax - 30 * Math.cos(a - 0.5), ay - 30 * Math.sin(a - 0.5)); g.lineTo(ax, ay); g.lineTo(ax - 30 * Math.cos(a + 0.5), ay - 30 * Math.sin(a + 0.5)); g.stroke();
  }
}
const pose = (g, x, y, rot, s = 1, a = 1) => { g.save(); g.translate(x, y); g.rotate(rot * DEG); g.scale(s, s); g.globalAlpha *= a; };
// callouts on a picture: rect is in source pixels, map(px, py) gives drawing coords
function callouts(g, list, map, scale, t, T) {
  for (const c of list || []) {
    const p = (t - c.at) / 0.45; if (p <= 0) continue;
    const [x, y, w, h] = c.rect, [ax, ay] = map(x, y), [bx, by] = map(x + w, y + h);
    if (c.type === 'circle') scribble(g, (ax + bx) / 2, (ay + by) / 2, (bx - ax) / 2 + 26, (by - ay) / 2 + 22, p, c.color || T.hot, 9, c.seed || 1);
    if (c.type === 'underline') underline(g, ax, bx, by + 14, p, c.color || T.hot, 10);
    if (c.type === 'mark') { g.save(); g.globalCompositeOperation = 'multiply'; marker(g, ax, ay, bx - ax, by - ay, p, c.color || '#ffe14a'); g.restore(); }
  }
}

// ---------------------------------------------------------------- treatments: (g, u = seconds since start, it, A = images, t = global time, T = theme)
const DRAW = {
  // stacked words that slam in one after another; `hi` words get a marker swipe
  headline(g, u, it, A, t, T) {
    pose(g, it.x, it.y, it.rot || 0);
    let y = 0, k = 0;
    for (const [text, size, at = null] of it.lines) {
      const lu = at == null ? u : t - at; if (lu < 0) { y += size * 1.02; continue; }
      const font = F('display', size), words = text.split(' '), sp = measure(g, ' ', font);
      const total = words.reduce((n, w) => n + measure(g, w, font), 0) + sp * (words.length - 1);
      let x = it.align === 'center' ? -total / 2 : it.align === 'right' ? -total : 0;
      y += size * 1.02;
      for (const w of words) {
        const wu = lu - k * (it.stagger ?? 0.07), ww = measure(g, w, font); k++;
        if (wu >= 0) {
          const s = 1 + 0.6 * (1 - outBack(wu / 0.22, 2.2)), hi = (it.hi || []).includes(w);
          g.save(); g.translate(x + ww / 2, y - size * 0.4); g.scale(s, s); g.translate(-(x + ww / 2), -(y - size * 0.4)); g.globalAlpha *= clamp(wu / 0.06);
          if (hi) marker(g, x - 10, y - size * 0.86, ww + 20, size * 0.94, (wu - 0.12) / 0.2, it.hiColor || T.hot);
          hard(g, w, x, y, { font, fill: hi && wu > 0.2 ? (it.hiText || '#fff') : (it.color || '#fff'), shadow: hi ? null : 'rgba(6,10,20,0.88)', off: [7, 8] });
          g.restore();
        }
        x += ww + sp;
      }
    }
    g.restore();
  },
  // a browser window around a desktop screenshot, tilted, with drawn-on callouts
  browser(g, u, it, A, t, T) {
    const img = A[it.img], [sx, sy, sw, sh] = it.crop, w = it.w, h = (w * sh) / sw, bar = 52, e = outBack(u / 0.42, 1.2);
    const pan = it.pan ? it.pan * outCubic((u - 0.4) / 3) : 0;
    pose(g, it.x, it.y + (1 - e) * 160, (it.rot || 0) + (1 - e) * 8, 1, clamp(u / 0.1));
    const x0 = -w / 2;
    rr(g, x0 + 18, 22, w, bar + h, 20, 'rgba(3,6,14,0.55)');
    rr(g, x0, 0, w, bar + h, 20, '#1a1f29');
    ['#ff5f57', '#febc2e', '#28c840'].forEach((c, i) => { g.fillStyle = c; g.beginPath(); g.arc(x0 + 30 + i * 26, bar / 2, 8.5, 0, TAU); g.fill(); });
    rr(g, x0 + 120, 11, w - 240, 30, 15, '#2b3240');
    g.font = F('mono', 21); g.fillStyle = '#c9d2e0'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(it.url, 0, bar / 2 + 1);
    g.save(); g.beginPath(); g.roundRect(x0, bar, w, h, [0, 0, 20, 20]); g.clip();
    g.drawImage(img, sx, sy + pan, sw, sh, x0, bar, w, h);
    callouts(g, it.callouts, (px, py) => [x0 + ((px - sx) * w) / sw, bar + ((py - sy - pan) * h) / sh], w / sw, t, T);
    g.restore();
    g.restore();
  },
  // a phone mockup around a phone-size screenshot (1170 px wide); `scroll` pans the page
  phone(g, u, it, A, t, T) {
    const img = A[it.img], H = it.h, W = H * 0.485, pad = 15, sw = W - pad * 2, shh = H - pad * 2, srcH = (1170 * shh) / sw;
    const e = outBack(u / 0.45, 1.3), y0 = it.y0 + (it.scroll ? it.scroll * outCubic((u - 0.5) / 2.5) : 0);
    pose(g, it.x, it.y + (1 - e) * 260, (it.rot || 0) - (1 - e) * 10, 1, clamp(u / 0.1));
    rr(g, -W / 2 + 16, 20, W, H, 58, 'rgba(3,6,14,0.55)');
    rr(g, -W / 2, 0, W, H, 58, '#0c0e12', '#3a3f4a', 4);
    g.save(); g.beginPath(); g.roundRect(-W / 2 + pad, pad, sw, shh, 44); g.clip();
    g.drawImage(img, 0, y0, 1170, srcH, -W / 2 + pad, pad, sw, shh);
    callouts(g, it.callouts, (px, py) => [-W / 2 + pad + (px * sw) / 1170, pad + ((py - y0) * shh) / srcH], sw / 1170, t, T);
    if (it.typing) typing(g, it.typing, t, (px, py) => [-W / 2 + pad + (px * sw) / 1170, pad + ((py - y0) * shh) / srcH], sw / 1170);
    g.restore();
    rr(g, -48, pad + 10, 96, 26, 13, '#0c0e12');
    g.restore();
  },
  // a big cut-out of one part of a page, with an accent shadow block behind it
  zoom(g, u, it, A, t, T) {
    const img = A[it.img], [sx, sy, sw, sh] = it.crop, w = it.w, h = (w * sh) / sw, e = outBack(u / 0.35, 1.5);
    pose(g, it.x, it.y, (it.rot || 0) + (1 - e) * -6, 0.6 + 0.4 * e, clamp(u / 0.1));
    rr(g, -w / 2 + 20, 20, w, h, 26, it.shadow || T.accent);
    g.save(); g.beginPath(); g.roundRect(-w / 2, 0, w, h, 26); g.clip();
    g.drawImage(img, sx, sy, sw, sh, -w / 2, 0, w, h);
    const map = (px, py) => [-w / 2 + ((px - sx) * w) / sw, ((py - sy) * h) / sh];
    callouts(g, it.callouts, map, w / sw, t, T);
    if (it.typing) typing(g, it.typing, t, map, w / sw);
    g.restore();
    g.restore();
  },
  // numbers that count up from the live page
  count(g, u, it, A, t, T) {
    pose(g, it.x, it.y, it.rot || 0);
    let y = 0;
    for (const c of it.items) {
      const cu = t - c.at; if (cu < 0) break;
      const v = Math.round(c.value * outExpo(cu / (c.dur || 1.1))), s = v.toLocaleString('en-US') + (cu > (c.dur || 1.1) ? c.suffix || '' : '');
      const e = outBack(cu / 0.3, 1.8);
      g.save(); g.translate(0, y); g.scale(e, e); g.globalAlpha *= clamp(cu / 0.08);
      hard(g, c.label, 0, 0, { font: F('mono', 30, 'bold'), fill: c.color || T.accent, shadow: 'rgba(6,10,20,0.9)', off: [3, 3], align: 'center', spacing: '3px' });
      hard(g, s, 0, c.size * 0.95, { font: F('display', c.size), fill: '#fff', off: [8, 9], align: 'center' });
      g.restore();
      y += c.size + 70;
    }
    g.restore();
  },
  // a giant outlined section number
  numeral(g, u, it, A, t, T) {
    const e = outBack(u / 0.4, 1.4);
    pose(g, it.x - (1 - e) * 200, it.y, it.rot ?? -6, 1, clamp(u / 0.1));
    g.font = F('display', it.size || 360); g.textAlign = 'left'; g.textBaseline = 'alphabetic';
    g.lineJoin = 'round'; g.lineWidth = 14; g.strokeStyle = INK; g.strokeText(it.n, 8, 10);
    g.lineWidth = 10; g.strokeStyle = it.color || T.accent; g.strokeText(it.n, 0, 0);
    g.restore();
  },
  // pills that pop in on their cue words
  chips(g, u, it, A, t, T) {
    const font = F('mono', it.size || 46, 'bold'), h = (it.size || 46) * 1.75, ws = it.items.map(([, text]) => measure(g, text, font) + 64);
    const total = ws.reduce((n, w) => n + w + 24, -24);
    it.items.forEach(([at, text, col], i) => {
      const cu = t - at; if (cu < 0) return;
      const w = ws[i], e = outBack(cu / 0.28, 2.2);
      const [x, y] = it.dir === 'row' ? [it.x - total / 2 + ws.slice(0, i).reduce((n, v) => n + v + 24, 0) + w / 2, it.y + (i % 2 ? 14 : -6)] : [it.x + (i % 2 ? 90 : -40), it.y + i * (h + 28)];
      pose(g, x, y, (i % 2 ? 3 : -4) * (it.tilt ?? 1), e, clamp(cu / 0.06));
      rr(g, -w / 2 + 8, -h / 2 + 10, w, h, h / 2, 'rgba(3,6,14,0.6)');
      rr(g, -w / 2, -h / 2, w, h, h / 2, col || T.paper);
      g.font = font; g.fillStyle = col && col !== T.paper ? '#fff' : INK; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, 0, 4);
      g.restore();
    });
  },
  // a rubber stamp that slams down
  stamp(g, u, it, A, t, T) {
    const e = u < 0.16 ? 2.1 - 1.1 * outCubic(u / 0.16) : 1, shake = u > 0.16 && u < 0.32 ? Math.sin(u * 90) * 6 * (0.32 - u) / 0.16 : 0;
    const col = it.color || T.good, font = F('display', it.size || 170), w = measure(g, it.text, font) + 90, h = (it.size || 170) * 1.18;
    pose(g, it.x + shake, it.y, it.rot ?? -9, e, clamp(u / 0.05));
    g.save(); g.globalAlpha *= 0.93;
    rr(g, -w / 2, -h / 2, w, h, 22, null, col, 12); rr(g, -w / 2 + 16, -h / 2 + 16, w - 32, h - 32, 12, null, col, 5);
    hard(g, it.text, 0, h * 0.33, { font, fill: col, shadow: null, align: 'center' });
    g.globalCompositeOperation = 'destination-out';
    for (let i = 0; i < 60; i++) { const a = Math.sin(i * 12.9898) * 43758.5453, b = Math.sin(i * 78.233) * 12345.678; g.beginPath(); g.arc(((a % 1) - 0.5) * w, ((b % 1) - 0.5) * h, 2 + (i % 4) * 2, 0, TAU); g.fill(); }
    g.restore();
    if (it.sub) hard(g, it.sub, 0, h / 2 + 64, { font: F('mono', 34, 'bold'), fill: '#fff', align: 'center', off: [3, 4], spacing: '2px' });
    g.restore();
  },
  // hazard tape across the top, then the line underneath
  tape(g, u, it, A, t, T) {
    const e = outCubic(u / 0.35);
    g.save(); g.translate(540 - (1 - e) * 1400, it.y || 210); g.rotate(-6 * DEG);
    g.fillStyle = '#ffd23f'; g.fillRect(-900, -58, 1800, 116);
    g.save(); g.beginPath(); g.rect(-900, -58, 1800, 116); g.clip(); g.fillStyle = INK;
    for (let x = -900 - ((t * 140) % 520); x < 900; x += 520) for (const s of [430, 470]) { g.beginPath(); g.moveTo(x + s, -58); g.lineTo(x + s + 26, -58); g.lineTo(x + s - 10, 58); g.lineTo(x + s - 36, 58); g.closePath(); g.fill(); }
    g.font = F('display', 74); g.textBaseline = 'middle'; g.textAlign = 'left';
    for (let x = -900 - ((t * 140) % 520); x < 900; x += 520) g.fillText(it.text, x + 80, 4);
    g.restore(); g.restore();
    if (it.lines) DRAW.headline(g, u - 0.3, { ...it, x: it.lx ?? 80, y: it.ly ?? 330, rot: it.lrot ?? 2 }, A, t, T);
  },
  // HIBP's k-anonymity, drawn as a diagram: a password, its SHA-1, and the 5 characters that leave the device
  hash(g, u, it, A, t, T) {
    pose(g, 540, it.y || 250, -2);
    const pe = outBack(u / 0.3, 1.8);
    g.save(); g.scale(pe, pe);
    rr(g, -230, -46, 460, 92, 46, T.paper); g.font = F('mono', 44, 'bold'); g.fillStyle = INK; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(it.pw, 0, 2); g.restore();
    hard(g, 'SHA-1', 0, 112, { font: F('mono', 30, 'bold'), fill: T.accent, align: 'center', off: [2, 3], spacing: '4px' });
    if (u > 0.25) arrow(g, -40, 56, -30, 170, (u - 0.25) / 0.3, '#fff', 6);
    const hu = u - 0.55, rows = [it.hash.slice(0, 20), it.hash.slice(20)], five = t - it.at5, chars = '0123456789abcdef';
    if (hu > 0) rows.forEach((row, r) => {
      const font = F('mono', 52, 'bold'), cw = measure(g, '0', font), x0 = (-cw * row.length) / 2;
      [...row].forEach((ch, i) => {
        const idx = r * 20 + i, settled = hu > 0.25 + idx * 0.012, c = settled ? ch : chars[(Math.floor(t * 30) + idx * 7) % 16];
        const lead = idx < 5 && five > 0, dim = idx >= 5 && five > 0;
        const x = x0 + i * cw, y = 260 + r * 72;
        if (lead) marker(g, x - 4, y - 50, cw + 6, 64, five / 0.2, T.hot);
        g.globalAlpha = dim ? 0.35 : 1; g.font = font; g.textAlign = 'left'; g.textBaseline = 'alphabetic';
        g.fillStyle = lead ? '#fff' : '#d8e4f2'; g.fillText(c.toUpperCase(), x, y);
        g.globalAlpha = 1;
      });
    });
    if (five > 0.2) {
      g.font = F('hand', 62, 'bold'); g.fillStyle = '#fff'; g.textAlign = 'left';
      g.save(); g.rotate(-4 * DEG); g.fillText(it.note || 'only these 5 leave your device', -400, 470); g.restore();
      arrow(g, -330, 420, -300, 300, (five - 0.25) / 0.3, '#fff', 6);
    }
    if (it.caption) hard(g, it.caption, 0, 540, { font: F('mono', 24), fill: '#9fb0c8', shadow: null, align: 'center' });
    g.restore();
  },
  // the score, with a 10-pip meter that fills up
  score(g, u, it, A, t, T) {
    const e = outBack(u / 0.3, 2);
    pose(g, 540, it.y || 300, -4, e, clamp(u / 0.06));
    hard(g, it.name, 0, -30, { font: F('mono', 34, 'bold'), fill: T.accent, align: 'center', off: [3, 3], spacing: '3px' });
    const big = F('display', 330), sw = measure(g, String(it.score), big), small = F('display', 130), ow = measure(g, '/' + it.of, small);
    hard(g, String(it.score), -(sw + ow) / 2, 300, { font: big, fill: '#ffd23f', off: [10, 12] });
    hard(g, '/' + it.of, -(sw + ow) / 2 + sw + 6, 300, { font: small, fill: '#fff', off: [6, 7] });
    for (let i = 0; i < it.of; i++) {
      const on = i < it.score && u > 0.3 + i * 0.07, x = -((it.of - 1) * 74) / 2 + i * 74;
      rr(g, x - 28, 350, 56, 56, 12, on ? '#ffd23f' : null, on ? null : 'rgba(255,255,255,0.55)', 4);
    }
    g.restore();
  },
  // app name lockup with its real icon
  lockup(g, u, it, A, t, T) {
    const e = outBack(u / 0.4, 1.6);
    pose(g, it.x, it.y, it.rot ?? -3, 1, clamp(u / 0.08));
    g.save(); g.translate(90, 90); g.rotate(((1 - e) * -40 + 8) * DEG); g.scale(e, e);
    rr(g, -96, -96, 192, 192, 44, '#fff'); g.save(); g.beginPath(); g.roundRect(-84, -84, 168, 168, 36); g.clip(); g.drawImage(A.icon, -84, -84, 168, 168); g.restore();
    g.restore();
    let y = 0;
    it.name.forEach(([s, size], i) => { y += size * 1.0; const lu = u - 0.12 - i * 0.08; if (lu > 0) { g.save(); g.globalAlpha *= clamp(lu / 0.08); hard(g, s, 230 + (1 - outCubic(lu / 0.25)) * 60, y - 10, { font: F('display', size), off: [7, 8] }); g.restore(); } });
    if (it.tag && t > it.tagAt) {
      const tu = t - it.tagAt, font = F('mono', 30, 'bold'), w = measure(g, it.tag, font, '2px') + 44;
      pose(g, 230 + w / 2, y + 50, 2, outBack(tu / 0.25, 2));
      rr(g, -w / 2, -30, w, 60, 30, T.accent); g.font = font; g.letterSpacing = '2px'; g.fillStyle = INK; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(it.tag, 0, 3); g.letterSpacing = '0px';
      g.restore();
    }
    g.restore();
  },
  // price tags hanging on strings
  tags(g, u, it, A, t, T) {
    if (it.title) DRAW.headline(g, u, { lines: it.title, x: it.x, y: it.y, rot: -3 }, A, t, T);
    it.items.forEach(([at, text], i) => {
      const cu = t - at; if (cu < 0) return;
      const font = F('mono', 40, 'bold'), w = measure(g, text, font) + 110, h = 92, swing = Math.sin(cu * 6) * 7 * Math.exp(-cu * 2);
      const ax = it.x + 60 + i * (it.gap || 470), ay = it.y + it.title.length * 115 + 40 + i * 70;
      g.save(); g.translate(ax, ay); g.rotate((swing + (i ? 6 : -5)) * DEG); g.globalAlpha *= clamp(cu / 0.08);
      g.strokeStyle = '#e9e4d8'; g.lineWidth = 4; g.beginPath(); g.moveTo(0, -60); g.lineTo(26, 0); g.stroke();
      g.fillStyle = T.paper; g.beginPath(); g.moveTo(0, 0); g.lineTo(46, -h / 2); g.lineTo(w, -h / 2); g.lineTo(w, h / 2); g.lineTo(46, h / 2); g.closePath(); g.fill();
      g.fillStyle = INK; g.beginPath(); g.arc(30, 0, 9, 0, TAU); g.fill();
      g.font = font; g.fillStyle = INK; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText(text, 62, 4);
      g.restore();
    });
  },
  // a handwritten note with an arrow
  note(g, u, it, A, t, T) {
    pose(g, it.x, it.y, it.rot ?? -5, 1, clamp(u / 0.1));
    const lines = it.text.split('\n'), p = clamp(u / (0.06 * it.text.length));
    let left = Math.ceil(it.text.length * p);
    g.font = F('hand', it.size || 64, 'bold'); g.textAlign = 'left'; g.textBaseline = 'alphabetic';
    lines.forEach((l, i) => { const s = l.slice(0, Math.max(0, left)); left -= l.length + 1; g.fillStyle = 'rgba(6,10,20,0.85)'; g.fillText(s, 4, i * (it.size || 64) + 4); g.fillStyle = it.color || '#fff'; g.fillText(s, 0, i * (it.size || 64)); });
    if (it.arrow) arrow(g, ...it.arrow, (u - 0.4) / 0.3, it.color || '#fff', 6);
    g.restore();
  },
  // a small mono label
  label(g, u, it, A, t, T) {
    const font = F('mono', it.size || 30, 'bold'), w = measure(g, it.text, font, '3px') + 40;
    pose(g, it.x, it.y, it.rot || 0, outBack(u / 0.25, 2), clamp(u / 0.06));
    rr(g, 0, -28, w, 56, 8, it.bg || INK); g.font = font; g.letterSpacing = '3px'; g.fillStyle = it.color || T.accent; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText(it.text, 20, 2); g.letterSpacing = '0px';
    g.restore();
  },
  // the series end card: logo tile, name, link-in-bio note, then the submit call
  end(g, u, it, A, t, T) {
    const e = outBack(u / 0.4, 1.4);
    pose(g, 300, 330, -7, e, clamp(u / 0.08));
    rr(g, -130, -130, 260, 260, 60, '#fff'); g.save(); g.beginPath(); g.roundRect(-116, -116, 232, 232, 50); g.clip(); g.drawImage(A.logo, -116, -116, 232, 232); g.restore();
    g.restore();
    if (u > 0.1) { g.save(); g.globalAlpha = clamp((u - 0.1) / 0.1); hard(g, 'ATLAS', 470, 330, { font: F('display', 190), off: [9, 10] }); hard(g, 'AI DROPS', 478, 395, { font: F('mono', 40, 'bold'), fill: T.accent, off: [3, 3], spacing: '6px' }); g.restore(); }
    if (u > 0.35) {
      const nu = u - 0.35;
      g.save(); g.translate(560, 560); g.rotate(-4 * DEG); g.globalAlpha = clamp(nu / 0.1);
      g.font = F('hand', 84, 'bold'); g.fillStyle = '#fff'; g.textAlign = 'center'; g.fillText(it.line || "it's in Atlas, link in bio", 0, 0);
      g.restore();
      underline(g, 300, 820, 590, nu / 0.4, '#ffd23f', 9);
    }
    if (it.ctaAt != null && t > it.ctaAt) DRAW.stamp(g, t - it.ctaAt, { text: 'BUILT AN APP?', sub: 'SUBMIT IT — SAME LINK', x: 540, y: 790, size: 110, rot: 4, color: '#ffd23f' }, A, t, T);
  },
};

function typing(g, ty, t, map, scale) {
  const p = t - ty.at; if (p < 0) return;
  const [x, y, w, h] = ty.rect, [ax, ay] = map(x, y), [bx, by] = map(x + w, y + h);
  g.fillStyle = ty.bg || '#f6f8fb'; g.fillRect(ax + 4, ay + 6, bx - ax - 8, by - ay - 12);
  const n = Math.min(ty.text.length, Math.floor(p * 18)), s = ty.text.slice(0, n);
  g.font = F('mono', Math.round((by - ay) * 0.42), 'bold'); g.fillStyle = ty.color || '#0d1a2b'; g.textAlign = 'left'; g.textBaseline = 'middle';
  g.fillText(s, ax + (by - ay) * 0.35, (ay + by) / 2 + 2);
  if (Math.floor(t * 3) % 2 === 0 || n < ty.text.length) { const cx = ax + (by - ay) * 0.35 + g.measureText(s).width + 4; g.fillRect(cx, ay + (by - ay) * 0.25, 4, (by - ay) * 0.5); }
}

// How far down the screen an item reaches once fully in (pixels); the camera frames the owls below it.
function reach(it) {
  switch (it.type) {
    case 'headline': return it.y + it.lines.reduce((n, l) => n + l[1] * 1.02, 0);
    case 'tape': return it.lines ? (it.ly ?? 330) + it.lines.reduce((n, l) => n + l[1] * 1.02, 0) : (it.y || 210) + 80;
    case 'browser': return it.y + 52 + (it.w * it.crop[3]) / it.crop[2] + 20;
    case 'phone': return it.y + it.h;
    case 'zoom': return it.y + (it.w * it.crop[3]) / it.crop[2] + 20;
    case 'count': return it.y + it.items.reduce((n, c) => n + c.size + 70, 0);
    case 'numeral': return it.y + 20;
    case 'chips': return it.y + it.items.length * 110;
    case 'stamp': return it.y + (it.size || 170) * 0.6 + (it.sub ? 80 : 0);
    case 'hash': return (it.y || 250) + 560;
    case 'score': return (it.y || 300) + 420;
    case 'lockup': return it.y + it.name.reduce((n, [, s]) => n + s, 0) + 90;
    case 'tags': return it.y + it.title.length * 115 + 100;
    case 'note': return it.y + (it.size || 64) * it.text.split('\n').length;
    case 'label': return it.y + 30;
    case 'end': return it.ctaAt != null ? 980 : 640;
    default: return 0;
  }
}

export function makeOverlay(items, A, theme) {
  items.forEach((it, i) => { it.slot = it.slot || 'main'; it.reach = it.reach ?? reach(it); });
  items.forEach((it, i) => { const next = items.slice(i + 1).find((x) => x.slot === it.slot); it.end = next ? next.at : 1e9; });
  const active = (t) => items.filter((it) => t >= it.at && t < it.end && it.type !== 'clear');
  const bottomAt = (t) => Math.max(0, ...active(t).map((it) => it.reach));
  const changes = [...new Set(items.flatMap((it) => [it.at, it.end]))].sort((a, b) => a - b);
  // top: the first free pixel row under the graphics, where the framing solver puts the owls' heads
  const frame = (b) => ({ card: b > 380, top: b > 0 ? b + 40 : 0 });
  return {
    draw(g, t) {
      // a soft dark fade behind the graphics keeps them readable over the busy set
      const c = changes.filter((x) => x <= t).at(-1) ?? 0, k = clamp((t - c) / 0.3), b = bottomAt(c - 0.001) + (bottomAt(t) - bottomAt(c - 0.001)) * k;
      if (b > 0) {
        const gr = g.createLinearGradient(0, 0, 0, b + 220);
        gr.addColorStop(0, 'rgba(4,8,18,0.62)'); gr.addColorStop(0.6, 'rgba(4,8,18,0.42)'); gr.addColorStop(1, 'rgba(4,8,18,0)');
        g.fillStyle = gr; g.fillRect(0, 0, 1080, b + 220);
      }
      for (const it of active(t)) { g.save(); DRAW[it.type](g, t - it.at, it, A, t, theme); g.restore(); }
    },
    // eased so the camera framing glides when graphics come and go
    layout(t) {
      const c = changes.filter((x) => x <= t).at(-1) ?? 0, k = clamp((t - c) / 0.35), s = k * k * (3 - 2 * k);
      const a = frame(bottomAt(c - 0.001)), b = frame(bottomAt(t));
      return { card: b.card, top: a.top + (b.top - a.top) * s };
    },
  };
}

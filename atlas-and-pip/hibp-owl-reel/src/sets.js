// One low-poly 3D set per app, built from code. Each returns { group, update(t), bg, fog, lights }.
// The owls stand around x = -4.6 and x = +4.6 on z = 0; the camera mostly looks toward -z.
import * as THREE from 'three';
import { mat, basic, pixTex, speckle, box, prim, at, grp, reseed, rnd } from './owl.js';

const TAU = Math.PI * 2;
const tile = (base, line, lw = 2, a = 0.08) => pixTex(64, 64, (g) => {
  g.fillStyle = base; g.fillRect(0, 0, 64, 64); speckle(g, 64, 64, a);
  g.strokeStyle = line; g.lineWidth = lw; g.strokeRect(lw / 2, lw / 2, 64 - lw, 64 - lw);
});
const floorOf = (tex, size = 170) => {
  const f = new THREE.Mesh(new THREE.PlaneGeometry(size, size), mat('#ffffff', { map: tex, vertexColors: false }));
  f.rotation.x = -Math.PI / 2; f.receiveShadow = true; return f;
};
// A screenshot shown on an in-world screen, shrunk to a chunky pixel texture.
function screenTex(img, [sx, sy, sw, sh], w = 160) {
  const h = Math.round((w * sh) / sw);
  return pixTex(w, h, (g) => { g.imageSmoothingEnabled = true; g.drawImage(img, sx, sy, sw, sh, 0, 0, w, h); });
}
function lightRig(group, { sky, ground, hemi, key, keyI, rim, rimI }) {
  const h = new THREE.HemisphereLight(sky, ground, hemi);
  const k = new THREE.DirectionalLight(key, keyI); k.position.set(10, 26, 20); k.castShadow = true;
  k.shadow.mapSize.set(1024, 1024); Object.assign(k.shadow.camera, { left: -22, right: 22, top: 22, bottom: -6, near: 1, far: 80 });
  k.shadow.bias = -0.0006; k.shadow.normalBias = 0.04;
  const r = new THREE.DirectionalLight(rim, rimI); r.position.set(-12, 12, -22);
  group.add(h, k, k.target, r);
}

// ---------------------------------------------------------------- Have I Been Pwned: the breach vault
function hibp(A) {
  reseed(301);
  const G = new THREE.Group();
  G.add(floorOf(tile('#0e1c2f', '#1f6f9e', 2, 0.1)));
  const wallTex = pixTex(64, 64, (g) => { g.fillStyle = '#0c1626'; g.fillRect(0, 0, 64, 64); speckle(g, 64, 64, 0.06); g.fillStyle = '#16263c'; g.fillRect(2, 2, 28, 60); g.fillRect(34, 2, 28, 60); }, [14, 5]);
  G.add(at(new THREE.Mesh(new THREE.PlaneGeometry(110, 40), mat('#ffffff', { map: wallTex, vertexColors: false })), 0, 20, -18));
  // the site itself on a giant wall screen, plus its counters on a side panel
  const scr = at(new THREE.Mesh(new THREE.PlaneGeometry(22, 12.4), basic({ map: screenTex(A.home, [170, 250, 1180, 820]) })), 0, 14.5, -17.4);
  const frame = at(box(23.4, 13.8, 0.6, '#1d3b57', { emissive: '#0b3f66' }), 0, 14.5, -17.85);
  const counters = at(new THREE.Mesh(new THREE.PlaneGeometry(10, 3.2), basic({ map: screenTex(A.home, [245, 1295, 1030, 310], 128) })), 18, 13, -17.4);
  G.add(scr, frame, counters, at(box(10.8, 4, 0.5, '#1d3b57', { emissive: '#0b3f66' }), 18, 13, -17.8));
  // server racks with blinking lights (one shared 32x64 texture redrawn per frame)
  const ledC = document.createElement('canvas'); ledC.width = 32; ledC.height = 64;
  const ledTex = new THREE.CanvasTexture(ledC); ledTex.magFilter = ledTex.minFilter = THREE.NearestFilter; ledTex.colorSpace = THREE.SRGBColorSpace;
  const racks = [];
  for (const x of [-27, -21.5, 21.5, 27]) for (const z of [-11, -4]) {
    const r = grp(box(4.4, 13, 3.6, '#1a2433'), at(new THREE.Mesh(new THREE.PlaneGeometry(3.4, 11.5), basic({ map: ledTex })), 0, 0, 1.82));
    at(r, x, 6.5, z, 0, x < 0 ? 0.35 : -0.35); G.add(r); racks.push(r);
  }
  // cracked vault door spilling leaked records
  const door = at(prim(new THREE.CylinderGeometry(5.2, 5.2, 1.2, 10), '#5b6878'), -14, 7, -16.6, Math.PI / 2, 0, 0);
  const hinge = new THREE.Group(); hinge.position.set(-9.2, 7, -16); hinge.add(at(prim(new THREE.CylinderGeometry(4.3, 4.3, 0.9, 10), '#7d8ea2'), -4.6, 0, 0.6, Math.PI / 2, 0, 0)); hinge.rotation.y = -1.05;
  const glow = at(new THREE.Mesh(new THREE.CircleGeometry(4.0, 10), basic({ color: '#1a0608' })), -14, 7, -15.95);
  G.add(door, hinge, glow);
  // envelopes and password tags drifting out of the vault
  const envTex = pixTex(16, 12, (g) => { g.fillStyle = '#f4f1e6'; g.fillRect(0, 0, 16, 12); g.strokeStyle = '#a33'; g.lineWidth = 1; g.beginPath(); g.moveTo(0, 0); g.lineTo(8, 7); g.lineTo(16, 0); g.stroke(); });
  const pwTex = pixTex(16, 8, (g) => { g.fillStyle = '#ffd23f'; g.fillRect(0, 0, 16, 8); g.fillStyle = '#20160a'; for (let i = 0; i < 4; i++) g.fillRect(2 + i * 3.5, 3, 2, 2); });
  const flyers = [], burst = [];
  for (let i = 0; i < 26; i++) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(i % 3 ? 1.6 : 1.8, i % 3 ? 1.2 : 0.9), basic({ map: i % 3 ? envTex : pwTex }));
    G.add(m); burst.push({ m, a: rnd() * TAU, sp: 6 + rnd() * 9, up: 8 + rnd() * 10, spin: rnd() * 6 });
  }
  for (let i = 0; i < 16; i++) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(i % 3 ? 1.6 : 1.8, i % 3 ? 1.2 : 0.9), basic({ map: i % 3 ? envTex : pwTex }));
    G.add(m); flyers.push({ m, ph: rnd(), sp: 0.06 + rnd() * 0.05, side: rnd() * 2 - 1, lift: 6 + rnd() * 12 });
  }
  // red alarm beacon
  const beacon = at(prim(new THREE.CylinderGeometry(0.8, 0.9, 1.2, 8), '#ff3b30', { emissive: '#ff1a10' }), -14, 13.6, -16.6);
  const alarm = new THREE.PointLight('#ff3b30', 60, 30, 1.6); alarm.position.set(-14, 9, -12);
  G.add(beacon, alarm);
  lightRig(G, { sky: '#a8c8ff', ground: '#140c18', hemi: 1.15, key: '#fff1dc', keyI: 2.3, rim: '#4fb3e8', rimI: 1.4 });
  const fill = new THREE.PointLight('#3aa0e0', 45, 40, 1.5); fill.position.set(8, 10, -10); G.add(fill);

  function update(t, ev = {}) {
    const g = ledC.getContext('2d');
    g.fillStyle = '#111925'; g.fillRect(0, 0, 32, 64);
    for (let y = 0; y < 16; y++) for (let x = 0; x < 4; x++) {
      const on = Math.sin(t * (2 + ((x * 7 + y * 3) % 5)) + x * 1.7 + y * 2.3) > 0.1;
      g.fillStyle = on ? ((x + y) % 7 === 0 ? '#ff4a3a' : '#4fe08a') : '#233042';
      g.fillRect(3 + x * 7, 2 + y * 4, 4, 2);
    }
    ledTex.needsUpdate = true;
    flyers.forEach((f) => {
      const k = (t * f.sp + f.ph) % 1;
      f.m.position.set(-12.5 + f.side * 3 + k * 14 * f.side + Math.sin(k * 7 + f.ph * 9) * 1.5, 6 + k * f.lift, -15 + k * 9);
      f.m.rotation.set(Math.sin(t + f.ph * 7) * 0.5, t * 0.8 + f.ph * 9, Math.sin(t * 1.3 + f.ph) * 0.6);
      f.m.scale.setScalar(Math.min(1, k * 8) * (1 - Math.max(0, k - 0.85) / 0.15));
    });
    // seventeen billion: the vault sprays out a burst of records
    const bk = ev.burst != null ? (t - ev.burst) / 3.2 : -1;
    burst.forEach((b) => {
      b.m.visible = bk > 0 && bk < 1;
      if (!b.m.visible) return;
      const k = bk, r = b.sp * k * 2.2;
      b.m.position.set(-14 + Math.cos(b.a) * r, 7 + b.up * k * 1.6 - 9 * k * k, -15 + Math.abs(Math.sin(b.a)) * r * 0.9 + k * 6);
      b.m.rotation.set(k * b.spin, k * b.spin * 0.7, k * 3); b.m.scale.setScalar(Math.min(1, k * 10) * (1 - Math.max(0, k - 0.8) / 0.2));
    });
    const hot = ev.alarm != null && t > ev.alarm && t < ev.alarm + 1.6 ? 1 : 0;
    const pulse = 0.5 + 0.5 * Math.sin(t * (hot ? 16 : 6));
    alarm.intensity = 25 + 70 * pulse + 90 * hot * pulse; beacon.material.emissive.setRGB(0.6 + 0.4 * pulse, 0.05, 0.03);
    glow.material.color.setRGB(0.08 + 0.05 * pulse, 0.02, 0.02);
  }
  return { group: G, update, bg: '#071020', fog: ['#071020', 48, 125] };
}

// ---------------------------------------------------------------- VirusTotal: the scan lab
function virustotal(A) {
  reseed(401);
  const G = new THREE.Group();
  G.add(floorOf(tile('#c3cde0', '#8e9ab3', 2, 0.05)));
  const wallTex = pixTex(64, 64, (g) => { g.fillStyle = '#101b3d'; g.fillRect(0, 0, 64, 64); speckle(g, 64, 64, 0.05); g.fillStyle = '#1a2a58'; g.fillRect(0, 30, 64, 4); }, [12, 4]);
  G.add(at(new THREE.Mesh(new THREE.PlaneGeometry(110, 40), mat('#ffffff', { map: wallTex, vertexColors: false })), 0, 20, -18));
  for (const y of [3, 26]) G.add(at(box(110, 0.4, 0.4, '#3d6cf0', { emissive: '#2a50e0' }), 0, y, -17.7));
  // the vendor wall: 70 scanner lights, a wave of checks sweeps across it
  const vC = document.createElement('canvas'); vC.width = 160; vC.height = 112;
  const vTex = new THREE.CanvasTexture(vC); vTex.magFilter = vTex.minFilter = THREE.NearestFilter; vTex.colorSpace = THREE.SRGBColorSpace;
  G.add(at(new THREE.Mesh(new THREE.PlaneGeometry(20, 14), basic({ map: vTex })), 0, 15, -17.4), at(box(21.2, 15.2, 0.5, '#1c2b55', { emissive: '#14306e' }), 0, 15, -17.8));
  // the site on side screens
  G.add(at(new THREE.Mesh(new THREE.PlaneGeometry(11, 6.2), basic({ map: screenTex(A.url, [236, 130, 1052, 590], 128) })), -19, 14, -17.4), at(box(11.8, 7, 0.5, '#1c2b55', { emissive: '#14306e' }), -19, 14, -17.8));
  G.add(at(new THREE.Mesh(new THREE.PlaneGeometry(11, 6.2), basic({ map: screenTex(A.report, [33, 815, 1453, 742], 128) })), 19, 14, -17.4), at(box(11.8, 7, 0.5, '#1c2b55', { emissive: '#14306e' }), 19, 14, -17.8));
  // scanner arch with a sweeping laser, over a conveyor belt
  const arch = grp(at(box(1.6, 13, 1.6, '#2a3550'), -6, 6.5, 0), at(box(1.6, 13, 1.6, '#2a3550'), 6, 6.5, 0), at(box(13.6, 1.6, 1.6, '#2a3550'), 0, 13.2, 0),
    at(box(0.3, 12, 0.3, '#5aa0ff', { emissive: '#3d7cff' }), -5.1, 6.5, 0.85), at(box(0.3, 12, 0.3, '#5aa0ff', { emissive: '#3d7cff' }), 5.1, 6.5, 0.85));
  const laser = at(box(10.2, 0.22, 0.22, '#9fe7ff', { emissive: '#7fd8ff' }), 0, 6, 0);
  const sheet = at(new THREE.Mesh(new THREE.PlaneGeometry(10.2, 12), basic({ color: '#4d8dff', transparent: true, opacity: 0.12, depthWrite: false })), 0, 6.5, 0);
  arch.add(laser, sheet); arch.position.set(0, 0, -10); G.add(arch);
  const beltTex = pixTex(16, 16, (g) => { g.fillStyle = '#2b2f38'; g.fillRect(0, 0, 16, 16); g.fillStyle = '#3c4250'; g.fillRect(0, 0, 16, 3); }, [40, 1]);
  const belt = at(new THREE.Mesh(new THREE.BoxGeometry(80, 1.4, 3), mat('#ffffff', { map: beltTex, vertexColors: false })), 0, 0.7, -10);
  belt.receiveShadow = true; G.add(belt);
  const fileTex = pixTex(12, 16, (g) => { g.fillStyle = '#f4f6fb'; g.fillRect(0, 0, 12, 16); g.fillStyle = '#8fa0c0'; for (let i = 0; i < 4; i++) g.fillRect(2, 4 + i * 3, 8 - (i % 2) * 3, 1); g.fillStyle = '#c7d0e0'; g.fillRect(8, 0, 4, 4); });
  const items = [];
  for (let i = 0; i < 9; i++) {
    const isFile = i % 2 === 0;
    const it = isFile ? grp(at(box(1.6, 2.1, 0.25, '#f4f6fb'), 0, 1.05, 0), at(new THREE.Mesh(new THREE.PlaneGeometry(1.5, 2.0), basic({ map: fileTex })), 0, 1.05, 0.14))
      : grp(at(prim(new THREE.TorusGeometry(0.6, 0.2, 4, 8), '#9aa6c2'), -0.45, 0.85, 0, 0, 0, 0.6), at(prim(new THREE.TorusGeometry(0.6, 0.2, 4, 8), '#9aa6c2'), 0.45, 0.85, 0, Math.PI / 2, 0, 0.6));
    const badge = at(prim(new THREE.IcosahedronGeometry(0.45, 0), i === 3 ? '#ff4a3a' : '#38d27a', { emissive: i === 3 ? '#801010' : '#0c6a30' }), 0, 2.6, 0);
    it.add(badge); G.add(it); items.push({ it, badge, ph: i / 9 });
  }
  // quarantine tube with a spiky virus
  const glass = at(new THREE.Mesh(new THREE.CylinderGeometry(2.4, 2.4, 7, 10, 1, true), basic({ color: '#9fd0ff', transparent: true, opacity: 0.18, depthWrite: false })), 16, 4.6, -6);
  const caps = [at(prim(new THREE.CylinderGeometry(2.7, 2.7, 0.8, 10), '#3a4560'), 16, 0.6, -6), at(prim(new THREE.CylinderGeometry(2.7, 2.7, 0.8, 10), '#3a4560'), 16, 8.4, -6)];
  const virus = grp(prim(new THREE.IcosahedronGeometry(1.1, 0), '#e2393a', { emissive: '#5a0a0a' }));
  const ico = new THREE.IcosahedronGeometry(1.1, 0).toNonIndexed(), pa = ico.attributes.position;
  for (let i = 0; i < pa.count; i += 3) {
    const n = new THREE.Vector3(pa.getX(i) + pa.getX(i + 1) + pa.getX(i + 2), pa.getY(i) + pa.getY(i + 1) + pa.getY(i + 2), pa.getZ(i) + pa.getZ(i + 1) + pa.getZ(i + 2)).normalize();
    const sp = prim(new THREE.ConeGeometry(0.22, 0.8, 4), '#ff6a5a', { emissive: '#4a0606' });
    sp.position.copy(n.clone().multiplyScalar(1.15)); sp.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), n); virus.add(sp);
  }
  virus.position.set(16, 4.6, -6); G.add(glass, ...caps, virus);
  const warn = new THREE.PointLight('#ff4a4a', 30, 16, 1.6); warn.position.set(16, 5, -3); G.add(warn);
  lightRig(G, { sky: '#e2ebff', ground: '#28324a', hemi: 1.25, key: '#ffffff', keyI: 2.2, rim: '#5a86ff', rimI: 1.6 });
  const fill = new THREE.PointLight('#5a86ff', 50, 40, 1.5); fill.position.set(-8, 10, -8); G.add(fill);

  function update(t, ev = {}) {
    const g = vC.getContext('2d');
    g.fillStyle = '#0c1430'; g.fillRect(0, 0, 160, 112);
    // "over seventy": one clean pass of the 70 scanners from that word on; otherwise a slow idle cycle
    const sweep = ev.sweep != null && t > ev.sweep && t < ev.sweep + 9 ? (t - ev.sweep) * 0.45 : (t * 0.3) % 1.5;
    for (let r = 0; r < 7; r++) for (let c = 0; c < 10; c++) {
      const k = (c + r * 0.35) / 12.5, done = sweep > k, x = 3 + c * 16, y = 3 + r * 16;
      g.fillStyle = done ? '#123826' : '#1c2650'; g.fillRect(x, y, 13, 13);
      if (done) {
        const bad = r * 10 + c === 17 || r * 10 + c === 52;
        g.strokeStyle = bad ? '#ff4a3a' : '#3ddc84'; g.lineWidth = 2.4; g.lineCap = 'round'; g.lineJoin = 'round'; g.beginPath();
        if (bad) { g.moveTo(x + 3.5, y + 3.5); g.lineTo(x + 9.5, y + 9.5); g.moveTo(x + 9.5, y + 3.5); g.lineTo(x + 3.5, y + 9.5); }
        else { g.moveTo(x + 2.5, y + 7); g.lineTo(x + 5.5, y + 10); g.lineTo(x + 10.5, y + 3.5); }
        g.stroke();
      } else if (Math.abs(sweep - k) < 0.06) { g.fillStyle = '#7fd8ff'; g.fillRect(x + 4, y + 4, 5, 5); }
    }
    vTex.needsUpdate = true;
    laser.position.y = 6.5 + 5.6 * Math.sin(t * 2.2);
    // the thrown file lands in the scanner: the arch flashes green
    const flash = ev.scan != null ? Math.max(0, 1 - Math.abs(t - ev.scan - 2.0) / 0.6) : 0;
    sheet.material.opacity = 0.12 + 0.4 * flash; sheet.material.color.setRGB(0.3 - 0.1 * flash, 0.55 + 0.35 * flash, 1 - 0.5 * flash);
    beltTex.offset.x = -t * 0.45;
    items.forEach(({ it, badge, ph }) => {
      const x = ((t * 0.045 + ph) % 1) * 80 - 40;
      it.position.set(x, 1.4, -10); it.rotation.y = Math.sin(t * 2 + ph * 9) * 0.25;
      badge.visible = x > 6; badge.rotation.y = t * 3;
    });
    virus.rotation.set(t * 0.7, t * 1.1, 0); virus.position.y = 4.6 + 0.6 * Math.sin(t * 1.8);
    warn.intensity = 18 + 22 * (0.5 + 0.5 * Math.sin(t * 4));
  }
  return { group: G, update, bg: '#0b1430', fog: ['#0b1430', 55, 135] };
}

// ---------------------------------------------------------------- Bitwarden: the key vault
function keyvault(A) {
  reseed(501);
  const G = new THREE.Group();
  G.add(floorOf(tile('#16223a', '#2b5fb8', 2, 0.07)));
  const wallTex = pixTex(64, 64, (g) => { g.fillStyle = '#0e1830'; g.fillRect(0, 0, 64, 64); speckle(g, 64, 64, 0.05); g.fillStyle = '#152448'; g.fillRect(0, 0, 64, 6); }, [12, 4]);
  G.add(at(new THREE.Mesh(new THREE.PlaneGeometry(110, 40), mat('#ffffff', { map: wallTex, vertexColors: false })), 0, 20, -18));
  for (const y of [2.2, 24]) G.add(at(box(110, 0.35, 0.35, '#3b7bff', { emissive: '#175ddc' }), 0, y, -17.7));
  // two banks of lockers; each door swings on its own hinge
  const doors = [];
  for (const side of [-1, 1]) for (let r = 0; r < 5; r++) for (let c = 0; c < 6; c++) {
    const x = side * (8.5 + c * 2.05), y = 1.4 + r * 2.05;
    G.add(at(box(1.95, 1.95, 1.0, '#1b2a4a'), x, y, -17.3));
    const hinge = new THREE.Group(); hinge.position.set(x - 0.92, y, -16.75);
    const door = grp(at(box(1.8, 1.8, 0.12, (r + c) % 3 ? '#2a4f9a' : '#3567c4'), 0.9, 0, 0), at(box(0.26, 0.4, 0.06, '#ffd23f', { emissive: '#5a4300' }), 1.45, 0, 0.08));
    hinge.add(door); G.add(hinge); doors.push({ hinge, ph: rnd() * 40, sp: 0.08 + rnd() * 0.1 });
  }
  // the big round vault door with a spinning dial and a shield
  const vault = grp(at(prim(new THREE.CylinderGeometry(6, 6, 1.2, 14), '#3a4a6a'), 0, 0, 0, Math.PI / 2, 0, 0), at(prim(new THREE.CylinderGeometry(5.2, 5.2, 1.4, 14), '#4a5c80'), 0, 0, 0.1, Math.PI / 2, 0, 0));
  const dial = grp(at(prim(new THREE.CylinderGeometry(1.4, 1.4, 0.6, 12), '#c9d4e8'), 0, 0, 0, Math.PI / 2, 0, 0));
  for (let i = 0; i < 4; i++) dial.add(at(box(0.35, 1.3, 0.3, '#8a98b4'), Math.cos(i * Math.PI / 2) * 1.8, Math.sin(i * Math.PI / 2) * 1.8, 0, 0, 0, i * Math.PI / 2));
  dial.position.set(-2.3, -1.2, 0.95);
  const shield = new THREE.Shape(); shield.moveTo(0, 2.1); shield.lineTo(1.7, 1.5); shield.lineTo(1.5, -0.6); shield.quadraticCurveTo(0.8, -1.8, 0, -2.3); shield.quadraticCurveTo(-0.8, -1.8, -1.5, -0.6); shield.lineTo(-1.7, 1.5); shield.closePath();
  const shieldM = prim(new THREE.ExtrudeGeometry(shield, { depth: 0.4, bevelEnabled: false }), '#175ddc', { emissive: '#0b3aa0' });
  shieldM.position.set(1.6, 0.8, 0.9); vault.add(dial, shieldM, at(box(0.5, 1.1, 0.2, '#0e1830'), 1.6, 0.6, 1.35));
  vault.position.set(0, 13.5, -17); G.add(vault);
  // the real site on two wall screens
  G.add(at(new THREE.Mesh(new THREE.PlaneGeometry(11, 6.5), basic({ map: screenTex(A.home, [60, 250, 1400, 830], 128) })), -20, 17.5, -17.4), at(box(11.8, 7.3, 0.5, '#1c2b55', { emissive: '#14306e' }), -20, 17.5, -17.8));
  G.add(at(new THREE.Mesh(new THREE.PlaneGeometry(11, 6.5), basic({ map: screenTex(A.gen, [40, 50, 1440, 850], 128) })), 20, 17.5, -17.4), at(box(11.8, 7.3, 0.5, '#1c2b55', { emissive: '#14306e' }), 20, 17.5, -17.8));
  // gold keys drifting through the room
  const keyTex = pixTex(16, 8, (g) => { g.fillStyle = '#ffc93a'; g.beginPath(); g.arc(4, 4, 3.4, 0, TAU); g.fill(); g.fillRect(6, 3, 9, 2); g.fillRect(12, 5, 2, 2); g.fillRect(9, 5, 2, 2); g.fillStyle = '#16223a'; g.beginPath(); g.arc(4, 4, 1.3, 0, TAU); g.fill(); });
  const floaters = [];
  for (let i = 0; i < 18; i++) { const m = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 0.9), basic({ map: keyTex, transparent: true, alphaTest: 0.5 })); G.add(m); floaters.push({ m, ph: rnd(), x: -26 + rnd() * 52, z: -15 + rnd() * 9, sp: 0.03 + rnd() * 0.03 }); }
  lightRig(G, { sky: '#cfe0ff', ground: '#18203a', hemi: 1.2, key: '#fff4e2', keyI: 2.3, rim: '#3b7bff', rimI: 1.6 });
  const fill = new THREE.PointLight('#3b7bff', 55, 40, 1.5); fill.position.set(0, 10, -9); G.add(fill);

  function update(t, ev = {}) {
    // "encrypted": every locker slams shut and the dial spins; otherwise doors drift open and shut
    const lock = ev.lock != null ? t - ev.lock : -1;
    doors.forEach((d, i) => {
      const idle = Math.max(0, Math.sin(t * d.sp * 6 + d.ph)) ** 3 * 1.4;
      const shut = lock > 0 ? Math.max(0, 1 - Math.max(0, lock - i * 0.012) / 0.25) : 1;
      d.hinge.rotation.y = -idle * (lock > 0 && lock < 6 ? shut : 1);
    });
    dial.rotation.z = t * 0.4 + (lock > 0 ? Math.min(lock, 1.2) * 9 : 0);
    floaters.forEach((f) => { const k = (t * f.sp + f.ph) % 1; f.m.position.set(f.x + Math.sin(k * 9 + f.ph * 5) * 1.5, 1 + k * 24, f.z); f.m.rotation.set(0, t * 0.7 + f.ph * 9, Math.sin(t + f.ph) * 0.6); });
  }
  return { group: G, update, bg: '#0b1428', fog: ['#0b1428', 55, 135] };
}

// ---------------------------------------------------------------- the den: the owls' own room, for the Atlas & Pip skits
function den(A) {
  reseed(701);
  const G = new THREE.Group();
  const plank = pixTex(64, 64, (g) => {
    g.fillStyle = '#3a2418'; g.fillRect(0, 0, 64, 64);
    for (let y = 0; y < 4; y++) for (let x = 0; x < 2; x++) { const k = (x + y) % 2; g.fillStyle = k ? '#472c1d' : '#3f2719'; g.fillRect(x * 32 + (y % 2 ? 8 : 0), y * 16, 32, 15); g.fillStyle = '#241309'; g.fillRect(x * 32 + (y % 2 ? 8 : 0), y * 16 + 15, 32, 1); g.fillRect(x * 32 + (y % 2 ? 8 : 0), y * 16, 1, 15); }
    speckle(g, 64, 64, 0.1);
  }, [14, 14]);
  G.add(floorOf(plank));
  // wooden walls and a big round window on the night sky
  const wall = pixTex(64, 64, (g) => { g.fillStyle = '#2b1a2e'; g.fillRect(0, 0, 64, 64); for (let x = 0; x < 64; x += 16) { g.fillStyle = (x / 16) % 2 ? '#321f35' : '#281729'; g.fillRect(x, 0, 15, 64); g.fillStyle = '#1b0f1d'; g.fillRect(x + 15, 0, 1, 64); } speckle(g, 64, 64, 0.06); }, [14, 6]);
  G.add(at(new THREE.Mesh(new THREE.PlaneGeometry(110, 46), mat('#ffffff', { map: wall, vertexColors: false })), 0, 22, -18));
  const sky = document.createElement('canvas'); sky.width = 128; sky.height = 128;
  const skyTex = new THREE.CanvasTexture(sky); skyTex.magFilter = skyTex.minFilter = THREE.NearestFilter; skyTex.colorSpace = THREE.SRGBColorSpace;
  const stars = Array.from({ length: 46 }, () => ({ x: rnd() * 128, y: rnd() * 104, s: rnd() < 0.2 ? 2 : 1, p: rnd() * TAU }));
  G.add(at(new THREE.Mesh(new THREE.CircleGeometry(6.2, 28), basic({ map: skyTex })), 0, 13.2, -17.4));
  for (let i = 0; i < 20; i++) { const a = (i / 20) * TAU; G.add(at(box(1.5, 0.9, 0.9, i % 2 ? '#6b4326' : '#7a4d2d'), Math.cos(a) * 6.6, 13.2 + Math.sin(a) * 6.6, -17.2, 0, 0, a + Math.PI / 2)); }
  for (const [x, y, r] of [[-6.4, 13.2, Math.PI / 2], [6.4, 13.2, Math.PI / 2]]) G.add(at(box(0.25, 0.4, 0.4, '#6b4326'), x, y, -17, 0, 0, r));
  G.add(at(box(0.5, 12.6, 0.4, '#6b4326'), 0, 13.2, -17.1), at(box(12.6, 0.5, 0.4, '#6b4326'), 0, 13.2, -17.1));
  // bookshelves either side
  const spines = pixTex(64, 32, (g) => {
    const cols = ['#b5483c', '#3f7f9c', '#c99a3a', '#5a8f5c', '#7a5aa6', '#c8c0aa', '#a65a7a'];
    g.fillStyle = '#241512'; g.fillRect(0, 0, 64, 32);
    for (let i = 0, x = 1; x < 62; i++) { const w = 3 + ((i * 7) % 4), h = 22 + ((i * 5) % 8); g.fillStyle = cols[(i * 3) % cols.length]; g.fillRect(x, 31 - h, w, h); g.fillStyle = 'rgba(255,255,255,0.35)'; g.fillRect(x, 33 - h + 4, w, 1); x += w + 1; }
  });
  for (const sx of [-1, 1]) {
    const shelf = new THREE.Group();
    for (const y of [1, 5, 9, 13, 17]) { shelf.add(at(box(7.4, 0.4, 2.4, '#5a381f'), 0, y - 1, 0)); shelf.add(at(new THREE.Mesh(new THREE.PlaneGeometry(6.8, 3.0), basic({ map: spines })), 0, y + 1.2, 0.6)); }
    for (const x of [-3.7, 3.7]) shelf.add(at(box(0.4, 18, 2.4, '#4d2f1a'), x, 8.6, 0));
    shelf.position.set(sx * 13.6, 0, -16.2); G.add(shelf);
  }
  // rug, floor lamp with a warm bulb, side table with a globe
  G.add(at(new THREE.Mesh(new THREE.CircleGeometry(9, 28), mat('#ffffff', { map: pixTex(32, 32, (g) => { for (let r = 16; r > 0; r -= 2) { g.fillStyle = (r / 2) % 2 ? '#7a2f3a' : '#a8483f'; g.beginPath(); g.arc(16, 16, r, 0, TAU); g.fill(); } g.fillStyle = '#e2b45a'; g.beginPath(); g.arc(16, 16, 3, 0, TAU); g.fill(); }), vertexColors: false })), 0, 0.02, 1.5, -Math.PI / 2));
  const lampPole = at(prim(new THREE.CylinderGeometry(0.16, 0.16, 11, 6), '#8a6a3a'), -9.6, 5.5, -11), lampBase = at(prim(new THREE.CylinderGeometry(1.1, 1.3, 0.4, 8), '#6b4f2a'), -9.6, 0.2, -11);
  const shade = at(prim(new THREE.ConeGeometry(1.9, 2.1, 10, 1, true), '#ffd98a', { emissive: '#8a5a10' }), -9.6, 11.2, -11), bulb = at(prim(new THREE.SphereGeometry(0.5, 8, 6), '#fff2c8', { emissive: '#ffd27a' }), -9.6, 10.6, -11);
  G.add(lampPole, lampBase, shade, bulb);
  const lamp = new THREE.PointLight('#ffb85a', 70, 34, 1.5); lamp.position.set(-9, 11, -8); G.add(lamp);
  // globe on a stand
  const globeTex = pixTex(64, 32, (g) => { g.fillStyle = '#2c6f9a'; g.fillRect(0, 0, 64, 32); g.fillStyle = '#5aa86a'; for (const [x, y, w, h] of [[6, 6, 14, 10], [14, 16, 8, 10], [30, 4, 16, 12], [34, 16, 8, 8], [50, 8, 10, 6], [52, 18, 8, 5]]) g.fillRect(x, y, w, h); g.strokeStyle = 'rgba(255,255,255,0.35)'; for (let x = 0; x < 64; x += 8) { g.beginPath(); g.moveTo(x + 0.5, 0); g.lineTo(x + 0.5, 32); g.stroke(); } for (const y of [8, 16, 24]) { g.beginPath(); g.moveTo(0, y + 0.5); g.lineTo(64, y + 0.5); g.stroke(); } });
  const globe = new THREE.Mesh(new THREE.SphereGeometry(2.2, 14, 10), mat('#ffffff', { map: globeTex, vertexColors: false })); globe.position.set(10.4, 7, -10.5);
  const ring = at(prim(new THREE.TorusGeometry(2.5, 0.12, 5, 18), '#c99a4a'), 10.4, 7, -10.5, 0.4, 0.2, 0);
  G.add(globe, ring, at(prim(new THREE.CylinderGeometry(0.2, 0.3, 4.6, 6), '#6b4326'), 10.4, 2.3, -10.5), at(prim(new THREE.CylinderGeometry(1.4, 1.6, 0.5, 8), '#4d2f1a'), 10.4, 0.25, -10.5));
  // strings of little lights along the top, and slow dust
  const bulbs = [];
  for (let i = 0; i < 24; i++) { const x = -20 + i * 1.74, y = 20 + Math.abs(Math.sin(i * 0.9)) * -1.6; const b = at(prim(new THREE.SphereGeometry(0.28, 6, 5), ['#ffd23f', '#5cc8ff', '#ff8a5a', '#c79bff'][i % 4], { emissive: ['#a57a00', '#1c5a80', '#8a3a10', '#4a2a80'][i % 4] }), x, y, -14); G.add(b); bulbs.push(b); }
  const dust = [];
  for (let i = 0; i < 26; i++) { const m = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 0.16), basic({ color: '#ffe2a8', transparent: true, opacity: 0.5 })); G.add(m); dust.push({ m, x: -14 + rnd() * 28, y: rnd() * 18, z: -12 + rnd() * 10, p: rnd() * 9, sp: 0.2 + rnd() * 0.4 }); }
  const moonlight = new THREE.PointLight('#8aa8ff', 45, 44, 1.4); moonlight.position.set(0, 13, -13); G.add(moonlight);
  lightRig(G, { sky: '#ffdcb0', ground: '#33203a', hemi: 1.05, key: '#ffe6c4', keyI: 2.1, rim: '#8a7cff', rimI: 1.3 });

  function update(t) {
    const g = sky.getContext('2d'), gr = g.createLinearGradient(0, 0, 0, 128);
    gr.addColorStop(0, '#0b1038'); gr.addColorStop(0.65, '#27346f'); gr.addColorStop(1, '#5a4a86'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
    stars.forEach((s) => { const a = 0.55 + 0.45 * Math.sin(t * 2.4 + s.p); g.fillStyle = `rgba(255,255,240,${a})`; g.fillRect(s.x, s.y, s.s, s.s); });
    g.fillStyle = '#fff3c9'; g.beginPath(); g.arc(88, 40 + 2 * Math.sin(t * 0.4), 17, 0, TAU); g.fill();
    g.fillStyle = '#e8d8a0'; g.beginPath(); g.arc(82, 36 + 2 * Math.sin(t * 0.4), 4, 0, TAU); g.fill(); g.beginPath(); g.arc(94, 46 + 2 * Math.sin(t * 0.4), 3, 0, TAU); g.fill();
    g.fillStyle = '#16204e'; g.beginPath(); g.moveTo(0, 128); g.lineTo(0, 108); g.lineTo(20, 94); g.lineTo(38, 108); g.lineTo(60, 90); g.lineTo(84, 110); g.lineTo(104, 98); g.lineTo(128, 112); g.lineTo(128, 128); g.closePath(); g.fill();
    skyTex.needsUpdate = true;
    globe.rotation.y = t * 0.5;
    const flick = 1 + 0.06 * Math.sin(t * 9) + 0.04 * Math.sin(t * 23);
    lamp.intensity = 70 * flick; bulbs.forEach((b, i) => { b.material.emissiveIntensity = 0.7 + 0.3 * Math.sin(t * 2 + i); });
    dust.forEach((d) => { d.m.position.set(d.x + Math.sin(t * 0.3 + d.p) * 1.2, (d.y + t * d.sp) % 18, d.z); });
  }
  return { group: G, update, bg: '#160d20', fog: ['#160d20', 46, 120] };
}

export const SETS = { keyvault,  hibp, virustotal, den };

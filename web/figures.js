// Original 3D toy-style figures + motorbike
import * as THREE from './lib/three.module.js';
const grad = (() => { const d = new Uint8Array([105,105,105,255, 180,180,180,255, 255,255,255,255]); const t = new THREE.DataTexture(d, 3, 1); t.minFilter = t.magFilter = THREE.NearestFilter; t.needsUpdate = true; return t; })();
const mats = {}; const mt = (c) => mats[c] || (mats[c] = new THREE.MeshToonMaterial({ color: c, gradientMap: grad }));
const mesh = (g, c, p, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(g, typeof c === 'string' ? mt(c) : c); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; p.add(m); return m; };
const lathe = (pts, n = 40) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), n);
const soft = (w, h, d, r) => { const s = new THREE.Shape(), x = w / 2 - r, y = h / 2 - r; s.absarc(x, y, r, 0, Math.PI / 2); s.absarc(-x, y, r, Math.PI / 2, Math.PI); s.absarc(-x, -y, r, Math.PI, 1.5 * Math.PI); s.absarc(x, -y, r, 1.5 * Math.PI, 2 * Math.PI);
  const b = Math.min(r * 0.6, d * 0.3), g = new THREE.ExtrudeGeometry(s, { depth: d - 2 * b, bevelEnabled: true, bevelSize: b * 0.6, bevelThickness: b, bevelSegments: 3, curveSegments: 6 }); g.translate(0, 0, -(d - 2 * b) / 2); return g; };
const limb = (p, a, b, r, c) => { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), v = B.clone().sub(A), m = mesh(new THREE.CapsuleGeometry(r, v.length(), 6, 16), c, p); m.position.copy(A).addScaledVector(v, 0.5); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), v.normalize()); return m; };
const WHO = {
  darto: { skin: '#c98d5f', shirt: '#2f8a52', pants: '#3b4050', shoe: '#222028', hair: '#241b18', mous: true },
  mbak: { skin: '#e3e8e0', shirt: '#eef2ec', hair: '#15101a', long: true, gown: true },
  ibu: { skin: '#c99470', shirt: '#9a4f78', veil: '#53689c', gown: true },
};
function face(g, o, who) {
  g.clearRect(0, 0, 512, 512); const ink = '#241726', e = o.expr || 'neutral';
  const dot = (x, y, rx, ry, c) => { g.fillStyle = c; g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, 7); g.fill(); };
  const ln = (pts, w = 12, c = ink) => { g.strokeStyle = c; g.lineWidth = w; g.lineCap = g.lineJoin = 'round'; g.beginPath(); pts.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.stroke(); };
  for (const s of [-1, 1]) {
    const x = 256 + s * 88 + (o.look || 0) * 12;
    dot(256 + s * 140, 325, 40, 22, who === 'mbak' ? 'rgba(120,110,160,.4)' : 'rgba(220,90,70,.35)');
    if (o.blink) ln([[x - 30, 250], [x + 30, 250]]);
    else if (e === 'shock' || e === 'dazed') { dot(x, 245, 45, 52, ink); dot(x, 245, 37, 44, '#fff'); dot(x, 248, 15, 17, ink); }
    else if (e === 'grin' || e === 'smile') ln([[x - 32, 258], [x, 232], [x + 32, 258]], 14);
    else { dot(x, 252, 22, e === 'neutral' ? 28 : 24, ink); dot(x - 7, 242, 7, 8, '#fff'); if (who === 'mbak') ln([[x - 34, 232], [x + 34, 232]], 13); }
    const k = e === 'sad' || e === 'nervous' || e === 'dazed' ? 1 : 0, up = e === 'shock' ? -35 : 0;
    ln([[x - 36, 188 + up + (s < 0 ? k * 18 : -k * 8)], [x + 36, 188 + up + (s < 0 ? -k * 8 : k * 18)]], 15);
  }
  ln([[250, 285], [262, 305], [248, 310]], 7, 'rgba(90,40,30,.55)');
  if (WHO[who].mous) { dot(228, 345, 36, 14, ink); dot(284, 345, 36, 14, ink); }
  const y = 385;
  if (e === 'shock') { dot(256, y + 8, 30, 40, '#5a1e28'); dot(256, y + 28, 18, 13, '#e86e78'); }
  else if (e === 'grin') { g.fillStyle = '#5a1e28'; g.beginPath(); g.arc(256, y - 12, 60, 0, Math.PI); g.fill(); g.fillStyle = '#fff'; g.fillRect(208, y - 12, 96, 17); }
  else if (e === 'smile') ln([[220, y - 5], [256, y + 18], [292, y - 5]]);
  else if (e === 'sad') ln([[222, y + 15], [256, y - 6], [290, y + 15]]);
  else if (e === 'nervous' || e === 'dazed') ln([[215, y], [236, y - 10], [256, y + 4], [276, y - 10], [297, y]], 10);
  else ln([[226, y], [286, y]]);
  if (who === 'ibu') for (const s of [-1, 1]) ln([[256 + s * 60, 330], [256 + s * 78, 390]], 5, 'rgba(90,40,30,.45)');
}
export function makeFigure(who) {
  const C = WHO[who], root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const legs = new THREE.Group(), sitLegs = new THREE.Group(); root.add(legs, sitLegs);
  const gownG = new THREE.Group(); body.add(gownG);
  mesh(lathe([[0, 0.5], [0.22, 0.51], [0.27, 0.6], [0.25, 0.8], [0.23, 0.95], [0.15, 1.02], [0, 1.03]]), C.shirt, body).scale.z = 0.78;
  if (C.gown) { mesh(lathe([[0, 0.1], [0.34, 0.1], [0.3, 0.3], [0.24, 0.62], [0, 0.65]]), C.shirt, gownG).scale.z = 0.8; for (const s of [-1, 1]) limb(sitLegs, [s * 0.14, 0.55, 0], [s * 0.22, 0.2, 0.18], 0.11, C.shirt); }
  else {
    for (const s of [-1, 1]) {
      limb(legs, [s * 0.12, 0.55, 0], [s * 0.13, 0.14, 0], 0.095, C.pants); mesh(soft(0.2, 0.14, 0.3, 0.06), C.shoe, legs, s * 0.14, 0.07, 0.05);
      limb(sitLegs, [s * 0.13, 0.55, 0], [s * 0.25, 0.52, 0.28], 0.095, C.pants); limb(sitLegs, [s * 0.25, 0.52, 0.28], [s * 0.26, 0.22, 0.34], 0.085, C.pants); mesh(soft(0.18, 0.13, 0.28, 0.055), C.shoe, sitLegs, s * 0.26, 0.17, 0.39);
    }
    mesh(new THREE.CylinderGeometry(0.262, 0.262, 0.065, 32), '#ebe6d2', body, 0, 0.72, 0).scale.z = 0.8;
    mesh(soft(0.025, 0.4, 0.02, 0.008), '#1d4a30', body, 0, 0.78, 0.205);
    for (const s of [-1, 1]) { const c = mesh(soft(0.14, 0.07, 0.03, 0.02), '#256e42', body, s * 0.08, 0.98, 0.15); c.rotation.set(-0.5, 0, s * -0.5); }
  }
  const arms = {};
  const POSE = { down: [[0.36, 0.76, 0.02], [0.37, 0.57, 0.08]], ride: [[0.37, 0.77, 0.2], [0.3, 0.73, 0.5]], hold: [[0.33, 0.7, 0.18], [0.13, 0.68, 0.34]], cheek: [[0.4, 0.85, 0.22], [0.22, 1.08, 0.33]] };
  for (const k in POSE) { const g = new THREE.Group(); body.add(g); arms[k] = g; for (const s of [-1, 1]) { const [e, h] = POSE[k], sh = [s * 0.23, 0.93, 0], E = [s * e[0], e[1], e[2]], H = [s * h[0], h[1], h[2]]; mesh(new THREE.SphereGeometry(0.095, 20, 14), C.shirt, g, ...sh); limb(g, sh, E, 0.075, C.shirt); limb(g, E, H, 0.065, C.shirt); mesh(new THREE.SphereGeometry(0.085, 20, 14), C.skin, g, ...H); } }
  const head = new THREE.Group(); head.position.y = 1.31; body.add(head);
  mesh(lathe([[0, -0.285], [0.18, -0.28], [0.255, -0.24], [0.28, -0.14], [0.28, 0.14], [0.255, 0.23], [0.19, 0.27], [0, 0.28]], 48), C.skin, head);
  for (const s of [-1, 1]) mesh(new THREE.SphereGeometry(0.06, 14, 10), C.skin, head, s * 0.28, -0.01, 0).scale.x = 0.55;
  const cv = document.createElement('canvas'); cv.width = cv.height = 512; const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 4;
  const fm = new THREE.MeshToonMaterial({ map: tx, transparent: true, depthWrite: false, gradientMap: grad });
  const fc = mesh(new THREE.CylinderGeometry(0.283, 0.283, 0.45, 40, 1, true, -0.95, 1.9), fm, head, 0, -0.025, 0); fc.userData.ndSkip = true; fc.castShadow = false; fc.renderOrder = 1;
  const helmet = new THREE.Group(), hair = new THREE.Group(); head.add(helmet, hair);
  if (C.veil) { mesh(new THREE.SphereGeometry(0.34, 40, 20, Math.PI * 0.82, Math.PI * 1.36), C.veil, hair, 0, 0.02, -0.01); mesh(new THREE.SphereGeometry(0.335, 40, 14, 0, 7, 0, 0.88), C.veil, hair, 0, 0.03, 0); mesh(lathe([[0.2, 0.06], [0.43, -0.12], [0.36, 0], [0.18, 0.09]]), C.veil, body, 0, 0.98, -0.02).scale.z = 0.8; }
  else if (C.long) {
    mesh(new THREE.SphereGeometry(0.325, 40, 16, 0, 7, 0, 1.0), C.hair, hair, 0, 0.025, 0);
    mesh(new THREE.CylinderGeometry(0.31, 0.37, 0.72, 36, 1, true, 0.95, Math.PI * 2 - 1.9), new THREE.MeshToonMaterial({ color: C.hair, gradientMap: grad, side: THREE.DoubleSide }), hair, 0, -0.2, -0.01);
    for (const s of [-1, 1]) limb(hair, [s * 0.255, 0.18, 0.16], [s * 0.29, -0.46, 0.13], 0.055, C.hair);
    const bang = mesh(soft(0.3, 0.1, 0.09, 0.045), C.hair, hair, -0.06, 0.215, 0.23); bang.rotation.set(-0.35, 0, 0.18);
  } else {
    mesh(new THREE.SphereGeometry(0.295, 40, 16, 0, 7, 0, 1.15), C.hair, hair, 0, 0.04, -0.015);
    const q = mesh(soft(0.4, 0.13, 0.22, 0.06), C.hair, hair, 0.02, 0.27, 0.1); q.rotation.set(-0.25, 0, -0.08);
    mesh(new THREE.SphereGeometry(0.335, 40, 18, 0, 7, 0, 1.2), '#2f8a52', helmet, 0, 0.05, -0.01);
    mesh(new THREE.TorusGeometry(0.312, 0.025, 10, 48), '#ebe6d2', helmet, 0, 0.17, -0.01).rotation.x = Math.PI / 2;
    const v = mesh(soft(0.34, 0.035, 0.12, 0.015), '#1e5436', helmet, 0, 0.18, 0.31); v.rotation.x = 0.1;
  }
  if (!C.gown) { mesh(soft(0.11, 0.07, 0.025, 0.015), '#ebe6d2', body, -0.12, 0.86, 0.2); for (const y of [0.92, 0.82]) mesh(new THREE.SphereGeometry(0.016, 8, 6), '#e8c45a', body, 0.035, y, 0.215); mesh(soft(0.12, 0.1, 0.02, 0.02), '#256e42', body, 0.12, 0.84, 0.197); }
  if (who === 'ibu') { for (let i = 0; i < 14; i++) { const a = i * 2.4, y = 0.2 + (i % 5) * 0.1, r = 0.34 - (y - 0.1) * 0.21; mesh(new THREE.SphereGeometry(0.022, 8, 6), '#f0c9d6', gownG, Math.sin(a) * r, y, Math.cos(a) * r * 0.8); } }
  if (who === 'mbak') mesh(new THREE.TorusGeometry(0.235, 0.018, 8, 40), '#c9d4d0', body, 0, 0.7, 0).rotation.x = Math.PI / 2;
  const drop = (x, y) => { const d = mesh(new THREE.SphereGeometry(0.03, 12, 10), '#9fd4ff', head, x, y, 0.27); d.scale.y = 1.6; return d; };
  const tears = [drop(-0.1, -0.09), drop(0.1, -0.09)], sweat = drop(0.25, 0.08);
  let key = '';
  root.userData.set = (o) => {
    const sit = !!o.sit; legs.visible = !sit && !C.gown; sitLegs.visible = sit; gownG.visible = !sit;
    for (const k in arms) arms[k].visible = k === (o.arms || 'down');
    helmet.visible = !!o.helmet && !C.veil && !C.long; if (!C.veil && !C.long) hair.visible = !o.helmet;
    tears.forEach((t) => { t.visible = !!o.tears; t.position.y = -0.07 - (o.tears || 0) * 0.14; }); sweat.visible = !!o.sweat; sweat.position.y = 0.12 - (o.sweat || 0) * 0.14;
    head.rotation.set(o.expr === 'sad' ? 0.14 : 0, (o.look || 0) * 0.5, o.headTilt || 0);
    const k = [o.expr, o.blink, o.look].join(); if (k !== key) { key = k; face(cv.getContext('2d'), o, who); tx.needsUpdate = true; }
  };
  return root;
}
export function makeBike() {
  const g = new THREE.Group(), red = '#c23a3e', dk = '#24222b', st = '#9aa3b0';
  for (const z of [0.55, -0.62]) { const w = mesh(new THREE.TorusGeometry(0.23, 0.085, 14, 36), dk, g, 0, 0.31, z); w.rotation.y = Math.PI / 2; const h = mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.09, 24), st, g, 0, 0.31, z); h.rotation.z = Math.PI / 2; }
  for (const s of [-1, 1]) limb(g, [s * 0.1, 0.31, 0.55], [s * 0.08, 0.82, 0.4], 0.032, st);
  mesh(soft(0.25, 0.08, 0.34, 0.035), red, g, 0, 0.58, 0.55);
  mesh(soft(0.3, 0.3, 0.62, 0.11), red, g, 0, 0.42, -0.1);
  mesh(soft(0.27, 0.1, 0.8, 0.045), dk, g, 0, 0.6, -0.32);
  mesh(soft(0.22, 0.16, 0.34, 0.07), red, g, 0, 0.48, -0.66);
  const sh = mesh(soft(0.32, 0.4, 0.1, 0.1), red, g, 0, 0.58, 0.34); sh.rotation.x = -0.28;
  mesh(soft(0.28, 0.24, 0.22, 0.1), red, g, 0, 0.82, 0.42);
  mesh(new THREE.SphereGeometry(0.09, 24, 16), new THREE.MeshBasicMaterial({ color: '#fff3b8' }), g, 0, 0.82, 0.52).scale.z = 0.5;
  limb(g, [-0.36, 0.77, 0.4], [0.36, 0.77, 0.4], 0.028, dk);
  for (const s of [-1, 1]) { limb(g, [s * 0.27, 0.78, 0.4], [s * 0.36, 0.97, 0.38], 0.012, dk); mesh(new THREE.SphereGeometry(0.06, 16, 12), '#9db4d6', g, s * 0.37, 0.99, 0.38).scale.z = 0.4; }
  const l = new THREE.SpotLight('#ffe9b0', 14, 12, 0.5, 0.7, 1.5); l.position.set(0, 0.82, 0.6); l.target.position.set(0, 0, 5); g.add(l, l.target);
  return g;
}

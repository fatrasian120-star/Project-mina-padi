import * as THREE from './lib/three.module.js';
import * as T from './toon.js';
import * as P from './paint.js';
import { makeFigure, makeBike } from './figures.js';
import { SHOTS, TOTAL, shotAt, camAt, dofAt, LIGHTS, lightFor, actorsAt, worldAt, fxAt } from './story.js';

const W = 1080, H = 1920;
const canvas = document.getElementById('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, preserveDrawingBuffer: true });
renderer.setPixelRatio(1); renderer.setSize(W, H, false);
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.NoToneMapping;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(40, W / H, 0.08, 1500);
const rx = (a) => a * Math.PI / 180;

// ---------- materials ----------
const grad = (() => { const d = new Uint8Array([90, 90, 90, 255, 255, 255, 255, 255]); const t = new THREE.DataTexture(d, 2, 1); t.minFilter = t.magFilter = THREE.NearestFilter; t.needsUpdate = true; return t; })();
const toon = (opts) => new THREE.MeshToonMaterial({ gradientMap: grad, ...opts });
const texM = (c, rx_ = 1, ry_ = 1, color = '#ffffff') => toon({ map: P.tex(c, rx_, ry_), color });
const M = {
  plank: texM(P.planks(1), 1, 6), beam: texM(P.beam(2), 1, 2), beamDark: texM(P.beam(3, [28, 36, 30]), 1, 2),
  rot: texM(P.rotten(4), 1, 1), rotB: texM(P.rotten(14), 1, 1),
  stone: texM(P.stone(4), 1, 1), stoneMoss: texM(P.mossy(P.stone(4), 5, 1.2), 1, 1),
  grass: texM(P.grass(6), 40, 40), dirt: texM(P.dirt(7), 6, 30), plaster: texM(P.plaster(8), 1, 1), plaster2: texM(P.plaster(18, 28), 1, 1),
  roof: texM(P.roof(9), 2, 2), marble: texM(P.marble(10), 1, 1), marbleTop: toon({ color: '#ece2cf' }),
  trunk: toon({ color: '#6a4a32' }), cypress: toon({ color: '#3f6b36' }), pine: toon({ color: '#5c8a3c' }), bush: toon({ color: '#6c9a42' }),
  hill: toon({ color: '#7aa64c' }), hillFar: toon({ color: '#86ad60' }), mount: toon({ color: '#8fa7b8' }), snow: toon({ color: '#f4f6fa' }),
  iron: toon({ color: '#5c5a57' }), bronze: toon({ color: '#b08a4a' }), wood: toon({ color: '#7a5434' }), door: toon({ color: '#5a3a24' }),
  window: toon({ color: '#2b2430' }), red: toon({ color: '#b8282b' }),
};
// ---------- ink / normal-depth contract ----------
const NOINK = 'noink'; // userData flag: never outlined (cards, fx, water handled specially)
const ndMat = new THREE.ShaderMaterial({
  vertexShader: `varying vec3 vN; varying float vD; void main(){ vN = normalize(normalMatrix*normal); vec4 mv = modelViewMatrix*vec4(position,1.); vD = -mv.z; gl_Position = projectionMatrix*mv; }`,
  fragmentShader: `varying vec3 vN; varying float vD; void main(){ vec3 n = normalize(vN); if(!gl_FrontFacing) n = -n; gl_FragColor = vec4(n*.5+.5, vD); }`,
  side: THREE.DoubleSide,
});
const cardNd = (map) => new THREE.ShaderMaterial({
  uniforms: { map: { value: map } },
  vertexShader: `varying vec2 vUv; varying float vD; void main(){ vUv=uv; vec4 mv = modelViewMatrix*vec4(position,1.); vD=-mv.z; gl_Position=projectionMatrix*mv; }`,
  fragmentShader: `uniform sampler2D map; varying vec2 vUv; varying float vD; void main(){ if(texture2D(map,vUv).a<.5) discard; gl_FragColor=vec4(0.,0.,0.,vD); }`,
  side: THREE.DoubleSide,
});
const waterNd = new THREE.ShaderMaterial({
  vertexShader: `varying float vD; void main(){ vec4 mv = modelViewMatrix*vec4(position,1.); vD=-mv.z; gl_Position=projectionMatrix*mv; }`,
  fragmentShader: `varying float vD; void main(){ gl_FragColor=vec4(.5,1.,.5,vD); }`,
});

// ---------- helpers ----------
const add = (geo, mat, x = 0, y = 0, z = 0, parent = scene, opts = {}) => {
  const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = opts.cast ?? true; m.receiveShadow = true; parent.add(m); return m;
};
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const uvScale = (geo, su, sv) => { const uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * su, uv.getY(i) * sv); return geo; };
/** box with world-scaled UVs per face (texel density 1 tile per `t` metres) */
const tbox = (w, h, d, t = 2) => {
  const g = box(w, h, d), uv = g.attributes.uv;
  const dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  for (let f = 0; f < 6; f++) for (let k = 0; k < 4; k++) { const i = f * 4 + k; uv.setXY(i, uv.getX(i) * dims[f][0] / t, uv.getY(i) * dims[f][1] / t); }
  return g;
};

// ---------- sky ----------
const skyU = { top: { value: new THREE.Color() }, hor: { value: new THREE.Color() }, sunDir: { value: new THREE.Vector3() }, sunCol: { value: new THREE.Color() }, sunSize: { value: 0 } };
const sky = new THREE.Mesh(new THREE.SphereGeometry(1200, 32, 16), new THREE.ShaderMaterial({
  uniforms: skyU, side: THREE.BackSide, depthWrite: false, fog: false,
  vertexShader: `varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
  fragmentShader: `uniform vec3 top, hor, sunDir, sunCol; uniform float sunSize; varying vec3 vP;
    void main(){ float h = clamp(vP.y,0.,1.); vec3 c = mix(hor, top, pow(h, .55)); if(vP.y<0.) c = hor;
      float s = dot(normalize(vP), normalize(sunDir)); c += sunCol * (smoothstep(1.-sunSize, 1.-sunSize*.6, s) + .35*pow(max(s,0.), 24.)*step(.001,sunSize));
      gl_FragColor = vec4(c,1.); }`,
}));
sky.userData.sky = true; scene.add(sky);

// ---------- lights ----------
const hemi = new THREE.HemisphereLight('#ffffff', '#ffffff', 1); scene.add(hemi);
const sun = new THREE.DirectionalLight('#ffffff', 2); sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.03; sun.shadow.radius = 2;
scene.add(sun); scene.add(sun.target);
scene.fog = new THREE.Fog('#ffffff', 40, 600);

// ---------- world ----------
const DECK = 0;
const world = new THREE.Group(); scene.add(world);
const waterU = { t: { value: 0 }, deep: { value: new THREE.Color() }, shal: { value: new THREE.Color() }, glint: { value: new THREE.Color() } };
const ground = (w, d, mat, x, y, z) => { const m = add(new THREE.PlaneGeometry(w, d), mat, x, y, z, world, { cast: false }); m.rotation.x = -Math.PI / 2; return m; };
const gm = M.grass.clone(); gm.map = M.grass.map.clone(); gm.map.repeat.set(300, 300); gm.map.needsUpdate = true;
ground(900, 900, gm, 150, -0.02, 0);
const asphalt = toon({ color: '#6b6a72' }), lamp = new THREE.MeshBasicMaterial({ color: '#ffd98a' }), white = toon({ color: '#d8d5c8' });
const leaf = toon({ color: '#3f6b46' }), banana = toon({ color: '#5d9a4a' }), water_ = toon({ color: '#4a6a9a' });
const r = P.rng(5);
// road along z at each location (x = 0, 100, 200, 300)
for (const X of [0, 100, 200, 300]) { ground(6, 240, asphalt, X, 0.0, -40); for (let z = 40; z > -140; z -= 4) ground(0.14, 1.6, white, X, 0.01, z); }
const bananaTree = (x, z, s = 1) => { const g = new THREE.Group(); g.position.set(x, 0, z); g.scale.setScalar(s); world.add(g); add(new THREE.CylinderGeometry(0.13, 0.18, 2, 8), banana, 0, 1, 0, g);
  for (let i = 0; i < 6; i++) { const a = i * 1.05 + r(), l = add(new THREE.SphereGeometry(1, 10, 6), banana, Math.cos(a) * 0.8, 2.2 + r() * 0.4, Math.sin(a) * 0.8, g); l.scale.set(1, 0.06, 0.32); l.rotation.set(0, -a, -0.35); } };
const tree = (x, z, s = 1) => { add(new THREE.CylinderGeometry(0.2 * s, 0.3 * s, 2.4 * s, 7), M.trunk, x, 1.2 * s, z, world); for (let i = 0; i < 3; i++) add(new THREE.SphereGeometry((1.3 - i * 0.2) * s, 10, 8), leaf, x + (r() - 0.5) * s, (2.6 + i * 0.7) * s, z + (r() - 0.5) * s, world); };
const streetLamp = (x, z) => { add(new THREE.CylinderGeometry(0.07, 0.09, 4.4, 8), M.iron, x, 2.2, z, world); add(box(0.9, 0.1, 0.12), M.iron, x - Math.sign(x % 100 || 1) * 0.4, 4.4, z, world); add(new THREE.SphereGeometry(0.2, 10, 8), lamp, x - Math.sign(x % 100 || 1) * 0.8, 4.25, z, world, { cast: false }); };
const house = (x, z, rot, wall = M.plaster) => { const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = rot; world.add(g); add(tbox(5, 3, 4, 2), wall, 0, 1.5, 0, g);
  const rf = add(new THREE.ConeGeometry(3.9, 1.8, 4), M.roof, 0, 3.9, 0, g); rf.rotation.y = Math.PI / 4;
  add(box(1, 2, 0.1), M.door, 0, 1, 2.04, g); for (const s of [-1, 1]) add(box(0.9, 0.8, 0.08), lamp, s * 1.6, 1.8, 2.03, g, { cast: false }); return g; };
for (const X of [0, 100, 200, 300]) for (let i = 0; i < 22; i++) { const s = i % 2 ? 1 : -1, x = X + s * (7 + r() * 16), z = 15 - r() * 90; if (X === 300 && z > -12) continue; (i % 3 ? tree : bananaTree)(x, z, 0.8 + r() * 0.5); }
// pangkalan (x=0)
for (const [x, z] of [[-6.2, -1], [-3.8, -1], [-6.2, -3], [-3.8, -3]]) add(tbox(0.18, 2.6, 0.18, 1), M.beam, x, 1.3, z, world);
add(tbox(3.2, 0.2, 2.8, 1), M.roof, -5, 2.7, -2, world); add(tbox(2.4, 0.15, 0.7, 1), M.plank, -5, 0.55, -2.4, world);
streetLamp(3.6, -3); streetLamp(-3.6, -16); house(-9, -12, 0.5); house(10, -18, -0.6, M.plaster2);
// kuburan (x=100): gate on the left of the road, graves behind
for (const z of [-1.7, 1.7]) { add(tbox(0.8, 3.2, 0.8, 1.4), M.stoneMoss, 95.8, 1.6, z - 4, world); add(tbox(1, 0.25, 1, 1.4), M.stone, 95.8, 3.3, z - 4, world); }
for (let z = -1.95; z <= 1.95; z += 0.3) add(box(0.06, 2.2, 0.06), M.iron, 95.8 + (z > 0 ? -0.5 : 0), 1.1, z - 4, world);
for (let z = -30; z < 14; z += 0.7) if (Math.abs(z + 4) > 2.4) add(tbox(0.4, 1.1, 0.7, 1.4), M.stoneMoss, 95.8, 0.55, z, world);
for (let i = 0; i < 40; i++) { const x = 84 + r() * 10, z = 10 - r() * 34, g = add(tbox(0.45, 0.8, 0.14, 1), M.stone, x, 0.35, z, world); g.rotation.set((r() - 0.5) * 0.2, Math.PI / 2 + (r() - 0.5) * 0.4, (r() - 0.5) * 0.25); }
tree(91, -9, 1.8); tree(89, 3, 1.5); streetLamp(103.6, -6);
// jalan: sawah, jembatan, beringin (x=200)
for (let i = 0; i < 24; i++) for (const s of [-1, 1]) { const z = 12 - Math.floor(i / 2) * 5, x = 200 + s * (6 + (i % 2) * 5); if (z < -22) continue; ground(4.6, 4.6, water_, x, 0.005, z);
  for (let k = 0; k < 14; k++) add(new THREE.ConeGeometry(0.09, 0.45, 4), banana, x - 2 + r() * 4, 0.2, z - 2 + r() * 4, world, { cast: false }); }
for (const x of [196.9, 203.1]) { for (let z = -24; z >= -36; z -= 2) add(tbox(0.18, 1.1, 0.18, 1), M.beam, x, 0.55, z, world); add(tbox(0.18, 0.16, 12.4, 2), M.beam, x, 1.15, -30, world); }
const bx = 206, bz = -50; add(new THREE.CylinderGeometry(1.1, 1.6, 5, 12), M.trunk, bx, 2.5, bz, world);
for (let i = 0; i < 16; i++) add(new THREE.SphereGeometry(2 + r() * 1.4, 10, 8), leaf, bx - 4 + r() * 7, 5.6 + r() * 2.4, bz - 3 + r() * 6, world);
for (let i = 0; i < 46; i++) { const x = bx - 5.5 + r() * 8, h = 1.5 + r() * 3.2; add(new THREE.CylinderGeometry(0.025, 0.035, h, 4), M.trunk, x, 5.6 - h / 2, bz - 2 + r() * 5, world); }
streetLamp(203.6, -4); streetLamp(196.4, -42); streetLamp(203.6, -80);
// rumah ibu (x=300): house with porch and open doorway
const hz = -6;
add(tbox(3.2, 3.4, 0.3, 2), M.plaster2, 297.4 - 0.4, 1.7, hz, world); add(tbox(3.2, 3.4, 0.3, 2), M.plaster2, 302.6 + 0.4, 1.7, hz, world); add(tbox(2.8, 0.9, 0.3, 2), M.plaster2, 300, 2.95, hz, world);
add(box(2.8, 2.6, 0.1), new THREE.MeshBasicMaterial({ color: '#7a4a34' }), 300, 1.25, hz - 0.8, world, { cast: false });
const door = new THREE.Group(); door.position.set(298.65, 0, hz + 0.18); world.add(door); add(tbox(2.7, 2.5, 0.1, 1.5), M.plank, 1.35, 1.25, 0, door);
add(tbox(10, 0.25, 3, 2), M.roof, 300, 3.5, hz + 1.2, world); for (const x of [295.4, 304.6]) add(tbox(0.2, 3.4, 0.2, 1), M.beam, x, 1.7, hz + 2.4, world);
const rf2 = add(new THREE.ConeGeometry(6, 2.4, 4), M.roof, 300, 4.7, hz - 2, world); rf2.rotation.y = Math.PI / 4;
for (const s of [-1, 1]) add(box(1.2, 1, 0.08), lamp, 300 + s * 3.1, 1.8, hz + 0.18, world, { cast: false });
add(new THREE.SphereGeometry(0.17, 10, 8), lamp, 298.2, 3.05, hz + 1, world, { cast: false });
bananaTree(293, -4, 1.3); bananaTree(307, -5, 1.2); tree(310, -14, 1.6); tree(290, -16, 1.5);
// ---------- set dressing ----------
{
  const R = P.rng(77), C = (c) => toon({ color: c }), glowM = (c) => new THREE.MeshBasicMaterial({ color: c });
  const cyl = (a, b, h, m, x, y, z, par = world, n = 12) => add(new THREE.CylinderGeometry(a, b, h, n), m, x, y, z, par);
  const walls = ['#d9b38c', '#9fc2b4', '#d99a8c', '#c9c28e', '#a9b4d4'].map(C), trim = C('#f1e7d0'), wood2 = C('#6b4128'), tile = C('#a9533a'), pot = C('#b5653f'), green = C('#4f8a4a'), pole = C('#4a4048');
  const win = glowM('#ffcf7a'), dark = C('#2b3350');
  const gable = (w, d, h, par, y) => { const sh = new THREE.Shape(); sh.moveTo(-w / 2 - 0.45, 0); sh.lineTo(w / 2 + 0.45, 0); sh.lineTo(0, h); sh.closePath(); const g = new THREE.ExtrudeGeometry(sh, { depth: d + 0.8, bevelEnabled: false }); g.translate(0, y, -(d + 0.8) / 2); add(g, M.roof, 0, 0, 0, par); };
  const kampung = (x, z, rot, wm) => {
    const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = rot; world.add(g);
    add(box(4.4, 0.25, 3.8), C('#8d8480'), 0, 0.12, 0, g); add(box(4, 2.5, 3.2), wm, 0, 1.5, 0, g); gable(4, 3.2, 1.4, g, 2.75);
    add(box(0.9, 1.8, 0.08), wood2, -0.9, 1.15, 1.63, g);
    const lit = R() > 0.4 ? win : dark;
    add(box(1.2, 0.95, 0.06), trim, 0.9, 1.65, 1.62, g); add(box(1.04, 0.8, 0.06), lit, 0.9, 1.65, 1.65, g, { cast: false });
    for (const dx of [-0.26, 0.26]) add(box(0.05, 0.8, 0.04), wood2, 0.9 + dx, 1.65, 1.69, g, { cast: false });
    add(box(4.6, 0.1, 1.2), tile, 0, 2.55, 2.1, g).rotation.x = 0.16; for (const px of [-2, 2]) cyl(0.06, 0.06, 2.3, trim, px, 1.35, 2.55, g);
    for (let i = 0; i < 3; i++) { cyl(0.16, 0.11, 0.26, pot, 0.4 + i * 0.55, 0.38, 2.1, g); add(new THREE.IcosahedronGeometry(0.22, 1), green, 0.4 + i * 0.55, 0.66, 2.1, g); }
  };
  for (const X of [0, 100, 200]) for (let i = 0; i < 12; i++) {
    const s = i % 2 ? 1 : -1, z = 4 - Math.floor(i / 2) * 11 - R() * 3;
    if ((X === 100 && s < 0) || (X === 200 && z > -66)) continue;
    kampung(X + s * (8.6 + R() * 1.5), z, -s * Math.PI / 2, walls[(R() * 5) | 0]);
  }
  for (const [x, z, k] of [[290.5, -4, 1], [310, -3, 2], [291, 5, 3], [309.5, 7, 0]]) kampung(x, z, x < 300 ? Math.PI / 2 : -Math.PI / 2, walls[k]);
  // poles, wires, fences, grass tufts, pebbles, kerbs
  for (const X of [0, 100, 200, 300]) {
    for (let z = 6; z > -100; z -= 14) { if (X === 300 && z > -14) continue; cyl(0.09, 0.13, 6.2, pole, X - 4.3, 3.1, z); add(box(1.1, 0.09, 0.09), pole, X - 4.3, 5.9, z, world);
      for (const dx of [-0.45, 0.45]) { const pts = []; for (let i = 0; i <= 10; i++) pts.push(new THREE.Vector3(X - 4.3 + dx, 5.95 - Math.sin(i / 10 * Math.PI) * 0.4, z - i * 1.4)); const w = add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 20, 0.012, 4), glowM('#14121c'), 0, 0, 0, world, { cast: false }); w.userData.ndSkip = true; } }
    for (const s of [-1, 1]) { add(box(0.18, 0.1, 200), C('#8f8b92'), X + s * 3.08, 0.05, -60, world);
      for (let i = 0; i < 170; i++) { const x = X + s * (3.35 + R() * 2.2), z = 14 - R() * 80; if (X === 300 && Math.abs(z + 6) < 4) continue; add(new THREE.ConeGeometry(0.05 + R() * 0.05, 0.12 + R() * 0.2, 4), green, x, 0.08, z, world, { cast: false }).rotation.z = (R() - 0.5) * 0.6; }
      for (let i = 0; i < (X === 300 ? 0 : 14); i++) add(new THREE.DodecahedronGeometry(0.02 + R() * 0.025), C('#9a949c'), X + s * R() * 2.9, 0.015, 12 - R() * 50, world, { cast: false }); }
    // far hills to close the horizon
    for (let i = 0; i < 9; i++) { const h = add(new THREE.SphereGeometry(26 + R() * 18, 24, 12), C(i % 2 ? '#2c4460' : '#365272'), X - 110 + i * 28, -14, -160 - (i % 3) * 18, world, { cast: false }); h.scale.y = 0.65; }
  }
  // warung near the pangkalan
  add(box(2.2, 1.0, 0.9), C('#3f7f86'), 5.6, 0.5, -6, world); add(box(2.5, 0.08, 1.2), M.plank, 5.6, 1.05, -6, world);
  for (const x of [4.5, 6.7]) cyl(0.05, 0.05, 2.3, wood2, x, 1.15, -6);
  for (let i = 0; i < 8; i++) add(box(0.34, 0.07, 1.4), C(i % 2 ? '#c8453f' : '#f1e7d0'), 4.4 + i * 0.34, 2.35, -5.8, world).rotation.x = 0.2;
  for (let i = 0; i < 6; i++) cyl(0.09, 0.09, 0.26, C(['#d9a441', '#c8453f', '#5aa0c4'][i % 3]), 4.8 + i * 0.32, 1.22, -6);
  // ---- rumah Ibu: tiles, interior, windows, porch furniture, fence ----
  for (let i = 0; i < 12; i++) for (let j = 0; j < 8; j++) add(box(0.78, 0.06, 0.78), C((i + j) % 2 ? '#c9b8a0' : '#8f5a48'), 295.7 + i * 0.78, 0.0, -5.7 + j * 0.78, world, { cast: false });
  add(box(3.4, 3, 0.1), C('#a9764f'), 300, 1.4, -7.9, world);
  add(box(0.8, 0.62, 0.05), wood2, 300.45, 1.95, -7.82, world); add(box(0.64, 0.46, 0.05), trim, 300.45, 1.95, -7.79, world);
  add(box(1.1, 0.55, 0.45), wood2, 299.6, 0.3, -7.6, world); cyl(0.12, 0.17, 0.3, win, 299.45, 0.72, -7.6);
  for (const s of [-1, 1]) {
    for (let k = 0; k < 4; k++) cyl(0.075, 0.1, 2.35, C(k % 2 ? '#b8546a' : '#a44259'), 300 + s * (1.38 - k * 0.1), 1.25, -6.35);
    add(box(0.18, 2.7, 0.14), wood2, 300 + s * 1.5, 1.35, -5.8, world);
    const x = 300 + s * 3.1;
    add(box(1.44, 1.24, 0.07), wood2, x, 1.8, -5.83, world); add(box(1.2, 1, 0.07), win, x, 1.8, -5.79, world, { cast: false });
    for (const dx of [-0.3, 0, 0.3]) add(box(0.045, 1, 0.05), wood2, x + dx, 1.8, -5.73, world);
    add(box(1.5, 0.09, 0.2), trim, x, 1.14, -5.75, world);
    for (let i = 0; i < 3; i++) { const px = 300 + s * (2.1 + i * 0.65); cyl(0.2, 0.14, 0.36, pot, px, 0.2, -5.2); for (let k = 0; k < 5; k++) add(new THREE.IcosahedronGeometry(0.15, 1), green, px + (R() - 0.5) * 0.3, 0.5 + R() * 0.28, -5.2 + (R() - 0.5) * 0.2, world); add(new THREE.SphereGeometry(0.055, 8, 6), C('#e86a7a'), px, 0.82, -5.05, world); }
    for (let x2 = 2.4; x2 < 7; x2 += 0.45) add(box(0.09, 0.8, 0.09), trim, 300 + s * x2, 0.4, 0.8, world); add(box(4.6, 0.07, 0.07), trim, 300 + s * 4.7, 0.65, 0.8, world);
  }
  add(box(3.1, 0.2, 0.18), wood2, 300, 2.6, -5.8, world);
  for (const x of [295.9, 296.8]) { add(box(0.55, 0.08, 0.55), M.plank, x, 0.48, -4.4, world); add(box(0.55, 0.6, 0.08), M.plank, x, 0.82, -4.66, world); for (const dx of [-0.22, 0.22]) for (const dz of [-0.22, 0.22]) cyl(0.03, 0.03, 0.48, wood2, x + dx, 0.24, -4.4 + dz); }
  for (let x = 295.5; x < 305; x += 0.5) add(new THREE.ConeGeometry(0.14, 0.28, 4), trim, x, 3.25, -3.35, world).rotation.x = Math.PI;
}
// stars + drifting night clouds
const starPos = []; { const R = P.rng(8); for (let i = 0; i < 700; i++) { const a = R() * 6.283, e = 0.08 + R() * 1.2; starPos.push(Math.cos(e) * Math.cos(a) * 900, Math.sin(e) * 900, Math.cos(e) * Math.sin(a) * 900); } }
const starG = new THREE.BufferGeometry(); starG.setAttribute('position', new THREE.Float32BufferAttribute(starPos, 3));
const stars = new THREE.Points(starG, new THREE.PointsMaterial({ color: '#eef2ff', size: 3.2, sizeAttenuation: false, fog: false })); stars.userData.sky = true; scene.add(stars);
const fly = new THREE.InstancedMesh(new THREE.SphereGeometry(0.018, 6, 4), new THREE.MeshBasicMaterial({ color: '#fff08a' }), 60); fly.userData.ndSkip = true; fly.frustumCulled = false; scene.add(fly);

// moon + point lights
const moon = new THREE.Mesh(new THREE.SphereGeometry(14, 24, 16), new THREE.MeshBasicMaterial({ color: '#fff4cf', fog: false })); moon.userData.ndSkip = true; scene.add(moon);
for (const [x, y, z, i] of [[2.8, 4, -3, 22], [-5, 2.3, -1.6, 8], [102.8, 4, -6, 18], [202.8, 4, -4, 18], [197.2, 4, -42, 24], [298.4, 2.8, -3.4, 5]]) { const l = new THREE.PointLight('#ffb862', i, 14, 1.6); l.position.set(x, y, z); scene.add(l); }
const clouds = [];

// ---------- cards ----------
const CW = 1200, CH = 2000, CM = 2.25; // canvas px, card height in metres (design 600x1000 -> 2.25 m)
const cardGeo = new THREE.PlaneGeometry(CM * 0.6, CM); cardGeo.translate(0, CM / 2 - CM * 0.025, 0);
const blobTex = P.tex(P.radial('20,14,30', 0.6));
class Card {
  constructor(scale = 1) {
    [this.c, this.g] = (() => { const c = document.createElement('canvas'); c.width = CW; c.height = CH; return [c, c.getContext('2d')]; })();
    this.t = new THREE.CanvasTexture(this.c); this.t.colorSpace = THREE.SRGBColorSpace; this.t.anisotropy = 4;
    this.mat = new THREE.MeshBasicMaterial({ map: this.t, transparent: true, alphaTest: 0.02, side: THREE.DoubleSide, fog: true });
    this.mesh = new THREE.Mesh(cardGeo, this.mat); this.mesh.userData.nd = cardNd(this.t); this.mesh.castShadow = true;
    this.mesh.customDepthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: this.t, alphaTest: 0.5 });
    this.blob = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: blobTex, transparent: true, depthWrite: false, fog: true }));
    this.blob.rotation.x = -Math.PI / 2; this.blob.userData.ndSkip = true; this.blob.renderOrder = 1;
    scene.add(this.mesh); scene.add(this.blob); this.key = ''; this.mesh.visible = this.blob.visible = false;
  }
  draw(key, fn) {
    if (key === this.key) return; this.key = key;
    const g = this.g; g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, CW, CH); g.setTransform(CW / 600, 0, 0, CH / 1000, 0, 0);
    const p = new T.Pen(g); fn(p); this.t.needsUpdate = true;
  }
}
const cards = []; const getCard = (i) => cards[i] || (cards[i] = new Card());

// ---------- render targets & post ----------
const rtColor = new THREE.WebGLRenderTarget(W, H, { samples: 4, type: THREE.HalfFloatType });
const rtNd = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
const rtInk = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType });
const fsCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), fsGeo = new THREE.PlaneGeometry(2, 2);
const fs = (mat) => { const s = new THREE.Scene(); s.add(new THREE.Mesh(fsGeo, mat)); return s; };
const inkU = { col: { value: rtColor.texture }, nd: { value: rtNd.texture }, res: { value: new THREE.Vector2(W, H) }, px: { value: 1.6 }, fogCol: { value: new THREE.Color() },
  sat: { value: 1.08 }, lift: { value: new THREE.Color(0, 0, 0) }, gain: { value: new THREE.Color(1, 1, 1) }, vig: { value: 0.22 }, flash: { value: 0 } };
const inkScene = fs(new THREE.ShaderMaterial({ uniforms: inkU, vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }`,
  fragmentShader: `uniform sampler2D col, nd; uniform vec2 res; uniform float px, sat, vig, flash; uniform vec3 fogCol, lift, gain; varying vec2 vUv;
  float edgeAt(vec2 uv, float r){
    vec4 c = texture2D(nd, uv); if (dot(c.rgb,c.rgb) < .01) return 0.; float d = c.a; vec3 n = c.rgb*2.-1.;
    float e = 0.; float rr = r * clamp(7./d, .62, 1.25);
    for (int i=0;i<16;i++){ float a = float(i)*.785398 + (i>7 ? .39 : 0.); float k = i>7 ? .5 : 1.;
      vec2 o = vec2(cos(a), sin(a))*rr*k/res; vec4 s = texture2D(nd, uv+o);
      float ds = s.a; bool card = dot(s.rgb,s.rgb) < .01;
      if (card && ds > 0.) continue;            // character cards: never outlined by the world ink
      if (card) ds = 1e4;                        // sky
      vec3 ns = s.rgb*2.-1.;
      e = max(e, smoothstep(.006, .02, (ds - d)/d));                           // depth jump, near side only
      if (!card && abs(ds-d)/d < .06) e = max(e, smoothstep(.88, .72, dot(n, ns)) * .9); // crease
    }
    return e * (1. - smoothstep(28., 75., d));
  }
  void main(){
    vec3 c = texture2D(col, vUv).rgb;
    float e = edgeAt(vUv, px);
    c = mix(c, vec3(.012,.01,.014), e);
    if (flash < -0.5) c = vec3(e);
    float l = dot(c, vec3(.299,.587,.114)); c = mix(vec3(l), c, sat);
    c = c*gain + lift;
    vec2 q = vUv-.5; c *= 1. - vig*dot(q*vec2(1.,.75), q*vec2(1.,.75))*2.2;
    c = mix(c, vec3(1.), flash);
    gl_FragColor = vec4(c,1.); }` }));
const dofU = { src: { value: rtInk.texture }, nd: { value: rtNd.texture }, res: { value: new THREE.Vector2(W, H) }, focus: { value: 5 }, cinf: { value: 0 }, near: { value: 1 } };
const dofScene = fs(new THREE.ShaderMaterial({ uniforms: dofU, vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }`,
  fragmentShader: `uniform sampler2D src, nd; uniform vec2 res; uniform float focus, cinf, near; varying vec2 vUv;
  float coc(vec2 uv){ float d = texture2D(nd, uv).a; if (d <= 0.) d = 2000.; float k = 1. - focus/d; return k > 0. ? cinf*k : min(-k*cinf*near, cinf*1.4); }
  void main(){
    float c0 = coc(vUv);
    if (cinf < .5 || c0 < .6) { gl_FragColor = linearToOutputTexel(vec4(texture2D(src, vUv).rgb, 1.)); return; }
    vec3 acc = vec3(0.); float wsum = 0.;
    for (int i=0;i<48;i++){ float fi = float(i); float r = sqrt((fi+.5)/48.); float a = fi*2.39996;
      vec2 o = vec2(cos(a), sin(a))*r*c0/res; float cs = coc(vUv+o);
      float w = smoothstep(r*c0-1.5, r*c0+.5, cs + .5);
      acc += texture2D(src, vUv+o).rgb*w; wsum += w; }
    gl_FragColor = linearToOutputTexel(vec4(acc/max(wsum,1e-3), 1.)); }` }));
// final copy with sRGB handled by the renderer output (we render to screen with linear->sRGB in the shader chunk)
dofScene.children[0].material.toneMapped = false;

// ---------- per-frame state ----------
const tmpV = new THREE.Vector3();
function applyLight(L, f) {
  hemi.color.set(L.sky); hemi.groundColor.set(L.ground); hemi.intensity = L.hemi;
  sun.color.set(L.sun); sun.intensity = L.sunI;
  scene.fog.color.set(L.fog); scene.fog.near = L.fogNear; scene.fog.far = L.fogFar;
  skyU.top.value.set(L.skyTop); skyU.hor.value.set(L.skyHor); skyU.sunCol.value.set(L.sunDisc || '#000'); skyU.sunSize.value = L.sunSize || 0;
  inkU.sat.value = L.sat; inkU.gain.value.set(L.gain || '#ffffff'); inkU.lift.value.set(L.lift || '#000000');
}
function placeSun(L, focus) {
  // sun direction from azimuth/elevation in world space
  const az = rx(L.az), el = rx(L.el); tmpV.set(Math.cos(el) * Math.cos(az), Math.sin(el), Math.cos(el) * Math.sin(az));
  skyU.sunDir.value.copy(tmpV);
  sun.position.copy(focus).addScaledVector(tmpV, 80); sun.target.position.copy(focus);
  const ext = L.shadowExt || 30, sc = sun.shadow.camera; sc.left = -ext; sc.right = ext; sc.top = ext; sc.bottom = -ext; sc.near = 1; sc.far = 200; sc.updateProjectionMatrix();
}

function worldState(S, f) {
  stars.position.copy(camera.position);
  { const o = new THREE.Object3D(), bx = Math.round(camera.position.x / 100) * 100; for (let i = 0; i < 60; i++) { o.position.set(bx + (i % 2 ? 1 : -1) * (2.8 + (i * 0.37) % 4) + Math.sin(f * 0.02 + i) * 0.4, 0.3 + (i * 0.29) % 2 + Math.sin(f * 0.05 + i * 2) * 0.2, 6 - (i * 1.7) % 60); o.scale.setScalar(0.4 + 0.6 * Math.abs(Math.sin(f * 0.07 + i * 3))); o.updateMatrix(); fly.setMatrixAt(i, o.matrix); } fly.instanceMatrix.needsUpdate = true; }
  door.rotation.y = -S.door * 1.9;
  moon.position.set(camera.position.x - 150, 260, camera.position.z - 600);
}

const pool = {};
const getFig = (n) => pool[n] || (pool[n] = (() => { const o = n === 'moto' ? makeBike() : makeFigure(n); scene.add(o); return o; })());
for (const n of ['darto', 'mbak', 'ibu', 'moto']) getFig(n).visible = false;
const key_ = new THREE.DirectionalLight('#ffd9b0', 1.1), rim = new THREE.DirectionalLight('#8fc4ff', 2.2); scene.add(key_, key_.target, rim, rim.target);
function drawActors(list, cam) {
  for (const n in pool) pool[n].visible = false;
  const d = new THREE.Vector3(); cam.getWorldDirection(d); const side = new THREE.Vector3(-d.z, 0, d.x);
  key_.position.copy(cam.position).addScaledVector(side, -3).add(new THREE.Vector3(0, 2, 0)); key_.target.position.copy(cam.position).addScaledVector(d, 4);
  rim.position.copy(cam.position).addScaledVector(d, 9).addScaledVector(side, 4).add(new THREE.Vector3(0, 3, 0)); rim.target.position.copy(cam.position).addScaledVector(d, 4);
  list = list.filter((a) => {
    const n = a.fig || (a.key === 'moto' ? 'moto' : null); if (!n) return true;
    const o = getFig(n); o.visible = true; o.position.set(a.x, a.y, a.z);
    if (n !== 'moto') { o.userData.set(a.opts); const to = Math.atan2(cam.position.x - a.x, cam.position.z - a.z); o.rotation.set(0, a.opts.sit ? 0 : to * 0.65 + (a.opts.look || 0) * 0.2, a.roll || 0); }
    return false;
  });
  cards.forEach((c) => { c.mesh.visible = c.blob.visible = false; });
  list.forEach((a, i) => {
    const c = getCard(i);
    c.draw(a.key, a.draw);
    c.mesh.visible = true; c.mesh.position.set(a.x, a.y, a.z);
    const s = a.s || 1; c.mesh.scale.set(s * (a.flip ? -1 : 1), s, s);
    c.mesh.rotation.set(0, Math.atan2(cam.position.x - a.x, cam.position.z - a.z) + (a.yaw || 0), a.roll || 0);
    c.mat.color.set(a.tint || '#ffffff'); c.mat.opacity = a.alpha ?? 1;
    c.mesh.castShadow = a.shadow !== false;
    c.mesh.renderOrder = a.order || 2;
    if (a.blob !== false && a.y < DECK + 0.5) { c.blob.visible = true; c.blob.position.set(a.x, (a.ground ?? DECK) + 0.02, a.z); c.blob.scale.set(0.95 * s, 0.6 * s, 1); }
  });
}

const swapForNd = (on) => {
  scene.traverse((o) => {
    if (o.isPoints) { o.visible = !on; return; }
    if (!o.isMesh) return;
    if (on) {
      o.userData.mat0 = o.material;
      if (o.userData.ndSkip) { o.userData.vis0 = o.visible; o.visible = false; return; }
      if (o === sky || o.userData.sky) { o.userData.vis0 = o.visible; o.visible = false; return; }
      o.material = o.userData.nd || ndMat;
    } else {
      o.material = o.userData.mat0; if (o.userData.vis0 !== undefined) { o.visible = o.userData.vis0; delete o.userData.vis0; }
    }
  });
};

window.renderFrame = (f) => {
  const S = shotAt(f), L = lightFor(S, f), C = camAt(f);
  applyLight(L, f);
  camera.position.set(...C.pos); camera.up.set(0, 1, 0); camera.lookAt(...C.look); camera.rotateZ(rx(C.roll || 0));
  camera.fov = C.fov; camera.updateProjectionMatrix(); camera.updateMatrixWorld();
  const W_ = worldAt(f); worldState(W_, f);
  placeSun(L, new THREE.Vector3(...(C.shadowAt || C.look)));
  drawActors([...actorsAt(f, T), ...fxAt(f, T)], camera);
  sky.position.copy(camera.position);
  for (const c of clouds) c.quaternion.copy(camera.quaternion);
  // pass A: colour
  renderer.setRenderTarget(rtColor); renderer.setClearColor(0x000000, 1); renderer.clear(); renderer.render(scene, camera);
  // pass B: normal + depth
  const fog = scene.fog; scene.fog = null; const sm = renderer.shadowMap.enabled; renderer.shadowMap.enabled = false; renderer.shadowMap.autoUpdate = false;
  swapForNd(true); renderer.setRenderTarget(rtNd); renderer.setClearColor(0x000000, 0); renderer.clear(); renderer.render(scene, camera); swapForNd(false);
  scene.fog = fog; renderer.shadowMap.enabled = sm; renderer.shadowMap.autoUpdate = true;
  if (window.DEBUG_ND) { const dm = new THREE.MeshBasicMaterial({ map: rtNd.texture }); const ds = fs(dm); renderer.setRenderTarget(null); renderer.render(ds, fsCam); return true; }
  // ink + grade
  const D = dofAt(f);
  inkU.px.value = 2.5; inkU.flash.value = window.DEBUG_E ? -1 : (C.flash || 0); inkU.vig.value = L.vig ?? 0.22;
  renderer.setRenderTarget(rtInk); renderer.render(inkScene, fsCam);
  // lens
  dofU.focus.value = D.focus; dofU.cinf.value = D.cinf; dofU.near.value = D.near ?? 1;
  renderer.setRenderTarget(null); renderer.render(dofScene, fsCam);
  return true;
};
{ const pr = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); pr.setSize(440, 520); globalThis.PORTRAITS = {};
  for (const n of ['mbak', 'darto']) { const sc = new THREE.Scene(); sc.background = new THREE.Color('#b9ad8c'); const fg = makeFigure(n); fg.userData.set({ expr: 'neutral' }); sc.add(fg, new THREE.HemisphereLight('#fff6e6', '#776655', 1.8)); const dl = new THREE.DirectionalLight('#ffffff', 1.6); dl.position.set(-2, 3, 3); sc.add(dl);
    const cm = new THREE.PerspectiveCamera(24, 440 / 520, 0.1, 20); cm.position.set(0.35, 1.34, 2.7); cm.lookAt(0, 1.18, 0); pr.render(sc, cm);
    const c = document.createElement('canvas'); c.width = 440; c.height = 520; const g = c.getContext('2d'); g.filter = 'sepia(0.45)'; g.drawImage(pr.domElement, 0, 0); globalThis.PORTRAITS[n] = c; }
  pr.dispose(); }
window.TOTAL = TOTAL;
window.ready = true;

import { M, clamp, lerp, ramp, camFromKeys, idle, blinkAt, q } from './motion.js';
export const TOTAL = 2034;
// [id, first frame]
const L = [['hook', 0], ['terima', 123], ['malam', 190], ['hujan', 248], ['cicilan', 340], ['ponsel', 393], ['gerbang', 494], ['naik', 596], ['berat', 656], ['spion', 691],
  ['kosong', 735], ['toleh', 756], ['senyum', 788], ['tanya', 838], ['balas', 924], ['takut', 999], ['sawah', 1062], ['jembatan', 1130], ['beringin', 1190], ['hafal', 1256],
  ['belum', 1320], ['rumah', 1400], ['tatap', 1494], ['nangis', 1565], ['anak', 1606], ['rinding', 1693], ['kenapa', 1731], ['celaka', 1769], ['koran', 1831], ['dua', 1902], ['satu', 1952], ['lagi', 1987], ['darto', 2007]];
export const SHOTS = L.map(([id, a], i) => ({ id, a, b: i < L.length - 1 ? L[i + 1][1] - 1 : TOTAL - 1 }));
export const shotAt = (f) => SHOTS.find((s) => f >= s.a && f <= s.b) || SHOTS[SHOTS.length - 1];
const base = { az: 60, el: 42, sky: '#8ea6e0', ground: '#3a3450', hemi: 1.25, sun: '#b9ccff', sunI: 1.5, fog: '#33446e', fogNear: 22, fogFar: 230, skyTop: '#0b1236', skyHor: '#56649c', sat: 1.16, vig: 0.38, gain: '#fff4ec', shadowExt: 14 };
export const LIGHTS = { night: base, warm: { ...base, hemi: 1.25, ground: '#5a4448', sun: '#ffe6c8', sunI: 1.05, gain: '#fbf6f4' }, eerie: { ...base, sky: '#7fb8b0', fog: '#1f4048', skyTop: '#08141f', skyHor: '#2a5a5c', sun: '#a8e8d8', vig: 0.42 } };
export const lightFor = (S) => ({ ...LIGHTS[['rumah', 'tatap', 'nangis', 'anak', 'koran'].includes(S.id) ? 'warm' : ['kosong', 'senyum', 'balas', 'takut', 'beringin', 'dua', 'satu', 'lagi', 'darto', 'celaka'].includes(S.id) ? 'eerie' : 'night'] });

// riders: moving bike on road X, travelling toward +z
const RIDE = { naik: [100, 0], berat: [100, 0], spion: [200, 10], toleh: [200, 8], senyum: [200, 7], tanya: [200, 6], balas: [200, 5], takut: [200, 4], sawah: [200, -2], jembatan: [200, -34], beringin: [200, -54], hafal: [200, -66], belum: [200, -78] };
const speed = (id) => ['sawah', 'jembatan', 'beringin'].includes(id) ? 0.11 : ['naik', 'berat'].includes(id) ? 0 : 0.035;
const bikePos = (f) => { const S = shotAt(f), [x, z] = RIDE[S.id]; return [x, z + (f - S.a) * speed(S.id)]; };
// camera: offsets [dx, dy, dz, lookDy, fov] from an anchor, start -> end
const FIX = { hook: [100, -3], terima: [0, 0], malam: [0, 0], hujan: [0, 0], cicilan: [0, 0], ponsel: [0, 0], gerbang: [96.9, -4], rumah: [300, -5], tatap: [299.5, -4.4], nangis: [299.05, -4.6], anak: [299.5, -4.4], rinding: [301, -3.2], kenapa: [301, -3.2], celaka: [299.5, -4.4], koran: [299.5, -4.4], dua: [299.5, -4.4], satu: [299.5, -4.4], lagi: [299.5, -4.4], darto: [299.5, -4.4], kosong: [200, 0] };
const C = {
  hook: [[9, 2.6, 8, 1.6, 40], [4.5, 1.7, 3.5, 1.5, 38]], terima: [[1.2, 1.7, 4.2, 1.35, 36], [0.5, 1.65, 3.2, 1.4, 34]],
  malam: [[3, 3.2, 11, 4, 52], [1.5, 2, 8, 2.5, 48]], hujan: [[-3, 2.2, 9, 1.3, 46], [2, 1.8, 7, 1.2, 44]], cicilan: [[1, 1.8, 3.6, 1.4, 34], [0.6, 1.75, 3, 1.45, 32]], ponsel: [[0.2, 1.7, 4, 1.35, 36], [0.1, 1.65, 3.4, 1.4, 34]],
  gerbang: [[6, 2, 5, 1.6, 46], [3.4, 1.55, 1.6, 1.35, 40]], naik: [[1.6, 1.8, 5.4, 1.2, 40], [0.9, 1.7, 4.8, 1.2, 38]], berat: [[2.6, 0.7, 3.6, 0.7, 40], [2, 0.6, 3.2, 0.65, 36]],
  spion: [[0.7, 1.8, 4.4, 1.35, 40], [0.3, 1.8, 3.6, 1.45, 36]], kosong: [[0, 1.8, 4, 1.7, 36], [0, 1.8, 3.8, 1.7, 33]], toleh: [[-1.4, 1.8, 4, 1.45, 36], [-0.8, 1.8, 3.7, 1.5, 35]],
  senyum: [[0.8, 2, 2.6, 1.8, 30], [0.5, 1.95, 2.1, 1.82, 28]], tanya: [[0.9, 1.8, 4, 1.45, 36], [0.5, 1.75, 3.6, 1.45, 34]], balas: [[0.4, 1.9, 2.8, 1.75, 31], [0.2, 1.9, 2.3, 1.78, 28]],
  takut: [[0.6, 2, 3.4, 1.2, 36], [0.3, 2.2, 3, 0.9, 34]], sawah: [[4.5, 3.5, 7, 0.8, 48], [2.5, 2, 5.5, 1.2, 46]], jembatan: [[-1, 0.8, 6, 1.4, 48], [1, 1.2, 4.8, 1.4, 46]], beringin: [[-4, 2, 8, 2.6, 52], [-2, 1.4, 5.5, 2.4, 50]],
  hafal: [[0.8, 1.8, 3.6, 1.45, 36], [0.4, 1.75, 3, 1.45, 33]], belum: [[-2, 3, 6, 1.2, 44], [-3.4, 4.6, 9, 1, 46]],
  rumah: [[3, 2.6, 11, 1.6, 44], [0.6, 1.8, 6.4, 1.5, 40]], tatap: [[1.2, 1.7, 4, 1.35, 38], [0.7, 1.65, 3.5, 1.35, 36]], nangis: [[-0.5, 1.6, 2.7, 1.45, 30], [-0.5, 1.6, 2.3, 1.47, 28]], anak: [[-1, 1.7, 4.4, 1.35, 38], [-0.4, 1.65, 3.8, 1.35, 36]],
  rinding: [[0, 1.65, 2.8, 1.45, 32], [0, 1.65, 2.2, 1.5, 28]], kenapa: [[-0.4, 1.7, 3.2, 1.45, 33], [-0.2, 1.7, 2.9, 1.45, 32]], celaka: [[-0.9, 1.65, 3, 1.4, 32], [-0.7, 1.65, 2.6, 1.42, 30]],
  koran: [[0.3, 1.7, 4.4, 1.35, 38], [0.1, 1.65, 3.8, 1.35, 36]], dua: [[0, 1.6, 4, 1.4, 36], [0, 1.6, 3.8, 1.4, 35]], satu: [[0, 1.6, 3.8, 1.4, 35], [0, 1.6, 3.6, 1.4, 32]], lagi: [[0, 1.6, 3.6, 1.4, 32], [0, 1.6, 3.5, 1.4, 31]], darto: [[0, 1.6, 3.5, 1.4, 31], [0, 1.6, 3.2, 1.4, 25]],
};
export const camAt = (f) => {
  const S = shotAt(f), [a, b] = C[S.id], A = RIDE[S.id] && S.id !== 'kosong' ? bikePos(f) : FIX[S.id];
  const key = (k, fr) => ({ f: fr, pos: [A[0] + k[0], k[1], A[1] + k[2]], look: [A[0], k[3], A[1]], fov: k[4], roll: 0 });
  const c = camFromKeys([key(a, S.a), key(b, S.b)], f, { kicks: [{ f: 2009, a: 0.03 }, { f: 1062, a: 0.012 }, { f: 735, a: 0.01 }] });
  if (['senyum', 'balas', 'beringin'].includes(S.id)) c.roll += 4;
  if (S.id === 'darto') c.roll += 5 * M.easeOut(ramp(f, S.a, S.a + 16));
  c.flash = [190, 1400].includes(S.a) ? Math.max(0, 0.8 - (f - S.a) / 7) : 0;
  c.shadowAt = [A[0], 0, A[1]];
  return c;
};
export const dofAt = (f) => {
  const S = shotAt(f), c = camAt(f), d = Math.hypot(c.pos[0] - c.look[0], c.pos[1] - c.look[1], c.pos[2] - c.look[2]);
  const wide = ['hook', 'malam', 'hujan', 'gerbang', 'sawah', 'jembatan', 'beringin', 'belum', 'rumah'].includes(S.id);
  const insert = ['ponsel', 'spion', 'kosong', 'koran', 'dua', 'satu', 'lagi', 'darto'].includes(S.id);
  return insert ? { focus: d * 0.55, cinf: 7 } : { focus: d, cinf: wide ? 0 : 9 };
};
export const worldAt = (f) => ({ door: f < 1400 ? 0 : f < 1494 ? M.smooth(ramp(f, 1425, 1475)) : 1 });

const P_ = (who, o, x, y, z, f, seed, extra = {}) => { const i = idle(f, seed), oo = { blink: blinkAt(f, seed) > 0.5 ? 1 : 0, ...o }; return { fig: who, opts: oo, key: who + JSON.stringify(oo), draw: (p) => o.__ || T_.person(p, who, oo), x, y: y + i.bob, z, roll: i.tilt * 0.012, blob: y === 0, ...extra }; };
let T_;
const card = (key, draw, x, y, z, s = 1, extra = {}) => ({ key, draw, x, y, z, s, blob: false, shadow: false, ...extra });
export const actorsAt = (f, T) => {
  T_ = T; const S = shotAt(f), id = S.id, out = [], t = f - S.a;
  const D = (o, x, z, y = 0, e) => out.push(P_('darto', o, x, y, z, f, 3, e));
  const G = (o, x, z, y = 0, e) => out.push(P_('mbak', o, x, y, z, f, 5, e));
  const I = (o, x, z, y = 0, e) => out.push(P_('ibu', o, x, y, z, f, 8, e));
  const bike = (x, z, e) => out.push(card('moto', (p) => T.moto(p), x, 0, z, 1, { blob: true, shadow: true, order: 4, ...e }));
  if (id === 'hook') { G({ expr: 'neutral' }, 97, -3, 0.08 + 0.05 * Math.sin(f * 0.08)); bike(100.2, -2); D({ expr: 'nervous', helmet: true, sit: true, arms: 'ride', sweat: q((t % 40) / 40, 1) }, 100.2, -2.25, -0.08); }
  if (['terima', 'malam', 'hujan', 'cicilan', 'ponsel'].includes(id)) {
    const e = id === 'terima' ? (t > 22 ? 'grin' : 'neutral') : id === 'cicilan' ? 'sad' : id === 'ponsel' && f > 440 ? 'grin' : 'neutral';
    const x = id === 'hujan' ? -0.6 : 0;
    bike(x, 0); D({ expr: e, helmet: id !== 'cicilan', sit: true, arms: 'ride', look: id === 'malam' ? 0.6 : 0 }, x, -0.25, -0.08);
    if (id === 'cicilan') out.push(card('tag', (p) => { p.poly([[90, 330], [510, 330], [510, 620], [90, 620]], '#fff6e0', 12); const g = p.g; g.textAlign = 'center'; g.fillStyle = '#b8282b'; g.font = '900 70px Arial'; g.fillText('CICILAN', 300, 420); g.fillText('MOTOR', 300, 495); g.fillStyle = '#241726'; g.font = '900 56px Arial'; g.fillText('TELAT 2 BULAN', 300, 580); }, 0.28, 0.65 + 0.6 * M.back(ramp(f, 352, 366)), 0.7, 0.42, { roll: 0.1, order: 6 }));
    if (id === 'ponsel' || (id === 'terima' && t < 40)) { const tap = id === 'terima' ? q(clamp(t / 18)) : f > 450 ? q(ramp(f, 450, 462)) : undefined; out.push(card('ph' + tap, (p) => T.phone(p, { tap }), 0, 0.35 + 0.35 * M.back(ramp(f, S.a, S.a + 10)), 1.6, 0.66, { roll: (f > 393 && f < 420 ? 0.05 * Math.sin(f * 2.4) : -0.05), order: 7 })); }
  }
  if (id === 'gerbang') { G({ expr: 'neutral' }, 96.9, -4, 0.06 + 0.06 * Math.sin(f * 0.07)); for (let i = 0; i < 5; i++) out.push(card('mist', (p) => T.mist(p), 95 + i + Math.sin(f * 0.02 + i) * 0.5, -0.8, -2 - i * 1.1, 1.3, { alpha: 0.8, order: 6 })); }
  if (id === 'naik' || id === 'berat') {
    const k = id === 'naik' ? M.smooth(ramp(f, 598, 625)) : 1;
    bike(100, 0); D({ expr: f > 660 ? 'shock' : 'nervous', helmet: true, sit: true, arms: 'ride', look: -0.5 }, 100, -0.25, -0.08);
    G({ sit: k > 0.9, arms: 'hold' }, 100 - 1.5 * (1 - k) - 0.28, -0.6, 0.22 + 0.2 * Math.sin(k * Math.PI));
  }
  if (RIDE[id] && !['naik', 'berat'].includes(id)) {
    const [x, z] = bikePos(f), shake = speed(id) > 0.1 ? (f % 2) * 0.012 : 0;
    const de = ['spion'].includes(id) ? 'nervous' : ['toleh', 'tanya', 'takut', 'beringin', 'balas'].includes(id) ? 'shock' : id === 'hafal' ? 'neutral' : id === 'belum' ? 'dazed' : 'nervous';
    const ge = ['senyum', 'toleh', 'balas', 'hafal', 'sawah', 'jembatan'].includes(id) ? 'grin' : 'neutral';
    if (id !== 'senyum' && id !== 'balas') { bike(x, z + 0.02, { y: shake }); D({ expr: de, helmet: true, sit: true, arms: 'ride', look: id === 'toleh' ? -1 : id === 'takut' ? 0 : 0, sweat: ['toleh', 'tanya', 'takut', 'sawah'].includes(id) ? q((t % 30) / 30, 1) : 0 }, x + (id === 'toleh' ? -0.08 : 0), z - 0.25, -0.08 + shake); }
    G({ expr: ge, sit: true, arms: 'hold' }, x - (id === 'senyum' || id === 'balas' ? 0 : 0.36), z - 0.6, 0.24 + 0.03 * Math.sin(f * 0.1));
    if (id === 'spion' && t > 10) out.push(card('mir', (p) => T.mirror(p), x + 0.2, 0.5 + 0.3 * M.back(ramp(f, S.a + 10, S.a + 20)), z + 1.5, 0.55, { order: 7 }));
    if (id === 'takut') out.push(card('mist', (p) => T.mist(p), x - 0.3, -0.7, z + 0.5, 1, { order: 8 }));
  }
  if (id === 'kosong') out.push(card('mir', (p) => T.mirror(p), 200, 0.6, 0, 1.15, { order: 7 }));
  if (id === 'rumah') {
    if (f > 1440) I({ expr: 'neutral' }, 300, -6.2);
    G({}, 298.9, -3.6); D({ expr: 'nervous', helmet: false }, 301.2, -3.2);
  }
  if (['tatap', 'nangis', 'anak'].includes(id)) { I({ expr: id === 'tatap' ? 'neutral' : 'sad', tears: id === 'tatap' ? 0 : q((f % 36) / 36, 1), arms: id === 'nangis' ? 'cheek' : 'down' }, 299, -4.6); G({ expr: id === 'anak' ? 'smile' : 'neutral', look: -0.6 }, 300.15, -4.4); }
  if (id === 'rinding') D({ expr: 'shock', sweat: q((t % 24) / 24, 1) }, 301 + (f % 2) * 0.008, -3.2);
  if (id === 'kenapa') D({ expr: 'nervous', look: -0.8 }, 301, -3.2);
  if (id === 'celaka') I({ expr: 'sad', tears: q((f % 36) / 36, 1) }, 299.5, -4.4);
  if (id === 'koran') { I({ expr: 'sad', arms: 'hold' }, 299.5, -4.4); out.push(card('pph', (p) => T.paper(p, { hide: true }), 299.5, -0.25 + 0.5 * M.back(ramp(f, 1845, 1865)), -3.5, 0.9, { order: 7 })); }
  if (['dua', 'satu', 'lagi', 'darto'].includes(id)) {
    const hide = id !== 'darto', k = M.smooth(ramp(f, S.a, S.a + 12));
    // [scale, photo offset: +1 = left photo centred, -1 = right photo centred]
    const [sc, side] = id === 'dua' ? [0.62, 0] : id === 'satu' ? [lerp(0.62, 0.76, k), k] : id === 'lagi' ? [0.76, lerp(1, -1, k)] : [lerp(0.76, 0.9, M.back(k)), -1];
    const zoomed = id === 'dua' ? 0 : id === 'satu' ? k : 1, cy = lerp(1.06, 1.02, zoomed);
    out.push(card('pp' + hide, (p) => T.paper(p, { hide, ring: !hide }), 299.5 + side * 0.282 * sc, 1.45 - cy * sc, -3.0, sc, { order: 7 }));
  }
  return out;
};
export const fxAt = (f, T) => {
  const S = shotAt(f), out = [];
  if (['hook', 'gerbang', 'naik', 'beringin', 'senyum'].includes(S.id)) { const c = camAt(f).look; for (let i = 0; i < 4; i++) out.push(card('mist', (p) => T.mist(p), c[0] - 2.5 + i * 1.6 + Math.sin(f * 0.015 + i * 2) * 0.7, -0.95, c[2] - 1 - i * 0.7, 1.4, { alpha: 0.7, order: 3 })); }
  if (S.id === 'hujan' && f < 300) for (let i = 0; i < 24; i++) { const t = ((f * 0.05 + i * 0.137) % 1); out.push(card('drop', (p) => T.fxDrip ? T.fxDrip(p) : p.ell(300, 500, 28, 70, '#a8d8ff', 8), -2.5 + (i * 0.61) % 5, 3 - t * 3.4, 1.5 - (i % 5) * 0.5, 0.07, { alpha: 0.8 })); }
  return out;
};

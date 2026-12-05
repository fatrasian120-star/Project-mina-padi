// ---- cast: Pak Darto, penumpang, Ibu (original designs) ----
FACE.sad = { eye: ["lid", "lid"], brow: [-5, 4], mouth: "frown" };
const WHO = {
  darto: { skin: "#c68e63", shirt: "#2f7d4f", pants: "#3a3d48", hair: "#2b211c", mous: "#3a2c22", seed: 3 },
  mbak: { skin: "#dfe3dc", shirt: "#eef0ea", hair: "#17121a", seed: 5, long: true, gown: true },
  ibu: { skin: "#c99470", shirt: "#8a4a6e", veil: "#4b5a86", seed: 8, gown: true },
};
export const person = (p, who, o = {}) => {
  const C = WHO[who], { expr = "neutral", blink = 0, look = 0, arms = "down", sit = false, helmet = false } = o;
  const H = headBlob(C.seed, 118, 0), W = 2 * H.a, u = W / 100, cx = 300, light = rad(-120), thick = thickAngle(light), ow = 5 * u;
  const hc = 400, chin = hc + H.b, bot = chin + 270;
  const dk = mul(C.shirt, SH_CLOTH);
  if (C.long) { const hb = rrect(cx - H.a * 1.2, hc - H.b * 1.1, cx + H.a * 1.2, chin + 190, 90); p.poly(hb, C.hair, ow); }
  if (C.veil) { const v = rrect(cx - H.a * 1.25, hc - H.b * 1.2, cx + H.a * 1.25, chin + 120, 110); p.poly(v, C.veil, ow); }
  if (!sit) {
    if (C.gown) { const g = [[cx - 80, bot - 80], [cx + 80, bot - 80], [cx + 135, 940], [cx + 45, 965], [cx - 40, 935], [cx - 135, 955]]; p.gradFill(g, C.shirt, dk, light); p.poly(g, null, ow); }
    else for (const s of [-1, 1]) { p.line([[cx + s * 42, bot - 20], [cx + s * 55, 955]], C.pants, 40); p.line([[cx + s * 50, 962], [cx + s * 85, 964]], "#241726", 30); }
  }
  const tp = rrect(cx - 105, chin - 25, cx + 105, bot, 70);
  p.gradFill(tp, C.shirt, dk, light); p.inkRing(tp, ow, thick);
  if (who === "darto") { p.band([[cx - 102, chin + 120], [cx + 102, chin + 120]], "#e8e4d4", 22, 3); p.stroke([[cx, chin], [cx, bot]], 5); }
  const arm = (s) => {
    const sh = [cx + s * 92, chin + 45];
    let pts = [sh, [cx + s * 145, chin + 150], [cx + s * 140, chin + 245]];
    if (arms === "ride") pts = [sh, [cx + s * 165, chin + 120], [cx + s * 150, chin + 190]];
    if (arms === "hold") pts = [sh, [cx + s * 150, chin + 140], [cx + s * 55, chin + 150]];
    if (arms === "cheek") pts = [sh, [cx + s * 175, chin + 80], [cx + s * 112, hc + 55]];
    p.line(pts, C.shirt, 36); p.ell(pts[2][0], pts[2][1], 24, 24, C.skin, ow * 0.8);
  };
  arm(-1); arm(1);
  const hp = blobPts(cx, hc, H); p.shadedFill(hp, C.skin, mul(C.skin, SH_SKIN), light, H.a); p.inkRing(hp, ow, thick);
  if (C.veil) { const t = ellPts(cx, hc - H.b * 0.35, H.a * 1.14, H.b * 0.85, 180, 360); p.poly(t, C.veil, ow); }
  else if (C.long) { const t = [...ellPts(cx, hc - H.b * 0.2, H.a * 1.1, H.b * 0.95, 180, 360), [cx + H.a * 1.1, hc + 40], [cx + H.a * 0.7, hc - H.b * 0.35], [cx + 10, hc - H.b * 0.75], [cx - H.a * 0.8, hc - H.b * 0.15], [cx - H.a * 1.1, hc + 70]]; p.poly(t, C.hair, ow); }
  else if (!helmet) { const t = [...ellPts(cx, hc - H.b * 0.35, H.a * 1.06, H.b * 0.8, 180, 360), [cx + H.a * 0.8, hc - H.b * 0.55], [cx, hc - H.b * 0.62], [cx - H.a * 0.8, hc - H.b * 0.45]]; p.poly(t, C.hair, ow); }
  faceFront(p, cx, hc, W, expr, 0, look, lidOf(blink), helmet, C.skin, C.mous, false);
  if (who === "mbak") for (const s of [-1, 1]) p.ell(cx + s * 40, hc + 22, 24, 9, "#8d84a855", 0);
  if (who === "ibu") for (const s of [-1, 1]) p.stroke([[cx + s * 62, hc + 25], [cx + s * 82, hc + 20]], 3, "#7a4a3a");
  if (o.tears) for (const s of [-1, 1]) p.ell(cx + s * 40, hc + 40 + o.tears * 45, 9, 15, "#9fd4ff", 3);
  if (o.sweat) p.ell(cx + H.a * 0.85, hc - 30 + o.sweat * 40, 13, 20, "#9fd4ff", 4);
  if (helmet) { const t = [...ellPts(cx, hc - H.b * 0.38, H.a * 1.14, H.b * 0.88, 180, 360)]; p.poly(t, "#2f7d4f", ow); p.band([[cx - H.a * 1.12, hc - H.b * 0.4], [cx + H.a * 1.12, hc - H.b * 0.4]], "#e8e4d4", 18, 3); }
};
const txt = (g, s, x, y, size, col = "#241726", align = "center") => { g.font = `900 ${size}px Arial, sans-serif`; g.textAlign = align; g.textBaseline = "middle"; g.fillStyle = col; g.fillText(s, x, y); };
export const phone = (p, o) => {
  const g = p.g; p.poly(rrect(80, 120, 520, 900, 55), "#1b1a22", 12); p.poly(rrect(105, 175, 495, 845, 25), "#eef6ef", 0);
  txt(g, "00.00", 300, 230, 62); p.poly(rrect(125, 290, 475, 640, 24), "#ffffff", 6);
  txt(g, "ORDER MASUK", 300, 345, 38, "#2f7d4f"); txt(g, "Jemput:", 300, 430, 32, "#666"); txt(g, "Depan Kuburan", 300, 485, 40);
  txt(g, "1 penumpang", 300, 565, 32, "#666"); p.poly(rrect(140, 690, 460, 790, 45), o.tap ? "#1e5b38" : "#2f9d5f", 7); txt(g, "TERIMA", 300, 742, 46, "#fff");
  if (o.tap !== undefined) p.ell(380, 815 - o.tap * 55, 42, 58, "#c68e63", 7);
};
export const mirror = (p, o) => {
  const g = p.g; p.line([[300, 700], [380, 990]], "#33313b", 34);
  p.poly(ellPts(300, 480, 270, 215), "#2b2933", 10); const glass = ellPts(300, 480, 238, 183);
  p.clip(glass, () => {
    g.fillStyle = "#35466e"; g.fillRect(0, 0, 600, 1000); p.poly([[250, 500], [350, 500], [520, 700], [80, 700]], "#232837", 0);
    for (let i = 0; i < 9; i++) p.ell(70 + i * 60, 480, 42, 55 + (i % 3) * 20, "#1b2b2c", 0);
    p.poly(rrect(150, 560, 450, 700, 55), "#4a3a30", 8); // empty seat
  });
  p.inkRing(glass, 8, 0); p.stroke([[140, 400], [240, 320]], 12, "#ffffff66");
};
export const paper = (p, o) => {
  const g = p.g; p.poly(rrect(40, 130, 560, 880, 8), "#e6d6a8", 10);
  txt(g, "KABAR MALAM", 300, 200, 56); p.stroke([[70, 245], [530, 245]], 6); txt(g, "KECELAKAAN OJEK", 300, 295, 42); txt(g, "Dua korban meninggal", 300, 345, 30);
  const photo = (x, who, show) => {
    const box = rrect(x, 390, x + 220, 650, 4); p.clip(box, () => { g.fillStyle = "#b9ad8c"; g.fillRect(x, 390, 220, 260); if (show) g.drawImage(globalThis.PORTRAITS[who], x, 390, 220, 260); });
    p.poly(box, null, 7);
  };
  photo(65, "mbak", true); photo(315, "darto", true);
  if (o.hide) { p.ell(425, 520, 135, 165, "#241726", 0); txt(g, "?", 425, 525, 150, "#e6d6a8"); }
  for (let i = 0; i < 6; i++) p.stroke([[75, 700 + i * 28], [255, 700 + i * 28]], 7, "#8d8268"), p.stroke([[325, 700 + i * 28], [520, 700 + i * 28]], 7, "#8d8268");
  if (o.ring) p.ell(425, 520, 140, 165, null, 12);
};
export const moto = (p) => { // front view of a small motorbike (drawn in front of the riders)
  p.poly(rrect(262, 770, 338, 975, 36), "#1d1b22", 9); p.line([[270, 830], [285, 640]], "#8d94a0", 20); p.line([[330, 830], [315, 640]], "#8d94a0", 20);
  p.poly(rrect(235, 765, 365, 800, 16), "#2f3038", 7); p.poly([[215, 620], [385, 620], [350, 750], [250, 750]], "#b8333a", 9);
  p.line([[115, 590], [300, 625], [485, 590]], "#33313b", 22); for (const x of [105, 495]) { p.line([[x, 590], [x, 520]], "#33313b", 12); p.ell(x, 505, 42, 30, "#8fa6c8", 9); }
  p.ell(300, 625, 66, 55, "#b8333a", 9); p.ell(300, 628, 44, 36, "#fff3b0", 7);
};
export const glow = (p, col = "255,220,140") => { const g = p.g, r = g.createRadialGradient(300, 500, 0, 300, 500, 280); r.addColorStop(0, `rgba(${col},.8)`); r.addColorStop(1, `rgba(${col},0)`); g.fillStyle = r; g.fillRect(0, 200, 600, 600); };
export const mist = (p) => { const g = p.g; for (let i = 0; i < 5; i++) { const x = 130 + i * 85, y = 520 + (i % 2) * 60, r = g.createRadialGradient(x, y, 0, x, y, 120); r.addColorStop(0, "rgba(210,225,245,.28)"); r.addColorStop(1, "rgba(210,225,245,0)"); g.fillStyle = r; g.fillRect(x - 120, y - 120, 240, 240); } };

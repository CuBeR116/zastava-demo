"use strict";
/* Эскиз сектора на пергаменте (06.12.2026; автор: «кусок карты превращать в эскиз… схематическая карта на пергаменте,
   как с постройками… универсальный генератор, чтобы горы, вода, леса нарисованы как с руки»).
   Рисуется из клеток поля, без готовых картинок: подходит любому сектору любой карты.
     лес — зелёная размывка и деревца-облачка с тенью штрихом;
     скалы и хребты (KT 1) — бурая размывка, хребет — горки «Λ» со штриховкой с одной стороны, отдельная скала — камень;
     ямы (KT 7) — тёмный контур и перекрёстная штриховка; дороги — пунктир;
     граница сектора — красный пунктир; логово — череп и сколько тварей; вне сектора — пергамент гуще (выцветает).
   Контуры — «бегущими квадратами» по маске, узлы сдвинуты шумом (одинаково у соседей) — линия дрожит, как от руки.
   sectorSketch(s, W) → холст шириной W пикселей. Вода — когда появится на карте (пока её нет). Числа — ПРЕДЛОЖЕНО. */
const SK = { ink: "rgba(52,34,20,0.88)", soft: "rgba(52,34,20,0.45)", red: "rgba(140,38,24,0.9)", paper: "#d8c39a" };
const skPaper = new Image(); skPaper.src = "./ui/parchment.jpg";
const skSkull = new Image(); skSkull.src = "./ui/r_skull.webp";

/* «Бегущие квадраты»: отрезки границы маски M(x, z) по сетке с шагом st (в клетках) */
function skContour(M, x0, z0, x1, z1, st) {
  const seg = [];
  for (let z = z0; z < z1; z += st) for (let x = x0; x < x1; x += st) {
    const a = M(x, z), b = M(x + st, z), c = M(x + st, z + st), d = M(x, z + st), i = a | (b << 1) | (c << 2) | (d << 3);
    if (i === 0 || i === 15) continue;
    const h = st / 2, T = [x + h, z], R = [x + st, z + h], B = [x + h, z + st], L = [x, z + h];
    const tab = { 1: [[L, T]], 2: [[T, R]], 3: [[L, R]], 4: [[R, B]], 5: [[L, T], [R, B]], 6: [[T, B]], 7: [[L, B]],
      8: [[B, L]], 9: [[T, B]], 10: [[T, R], [B, L]], 11: [[R, B]], 12: [[R, L]], 13: [[T, R]], 14: [[L, T]] };
    for (const s of tab[i]) seg.push(s);
  }
  return seg;
}

function sectorSketch(s, W = 720) {
  /* рамка: сектор (с окружёнными скалами и ямами — sectorArea) и запас вокруг */
  const A0 = sectorArea(s), A = sectorArea(s, Math.round(Math.max(A0.w, A0.h) * 0.12) + 6);
  const x0 = Math.max(1, A.x0), z0 = Math.max(1, A.z0), x1 = Math.min(GW - 2, A.x1), z1 = Math.min(GH - 2, A.z1);
  const k = W / (x1 - x0), H = Math.round((z1 - z0) * k);
  const cv = document.createElement("canvas"); cv.width = W; cv.height = H;
  const g = cv.getContext("2d");
  const X = x => (x - x0) * k, Y = z => (z - z0) * k;
  const cell = (x, z) => ((z | 0) * GW + (x | 0));
  const inB = (x, z) => x >= x0 && x <= x1 && z >= z0 && z <= z1;
  /* дрожь руки: смещение точки — от её места, у соседних отрезков общие концы двигаются одинаково */
  const jx = (x, z) => (hash(Math.round(x * 2), Math.round(z * 2), 71) - 0.5) * 0.9, jz = (x, z) => (hash(Math.round(x * 2), Math.round(z * 2), 73) - 0.5) * 0.9;
  const P = (x, z) => [X(x + jx(x, z)), Y(z + jz(x, z))];
  const strokeSegs = (segs, style, w, dash) => {
    g.save(); g.strokeStyle = style; g.lineWidth = w; g.lineCap = "round"; if (dash) g.setLineDash(dash);
    g.beginPath(); for (const [a, b] of segs) { const p = P(a[0], a[1]), q = P(b[0], b[1]); g.moveTo(p[0], p[1]); g.lineTo(q[0], q[1]); }
    g.stroke(); g.restore(); };
  const blob = (x, z, r, style) => { g.fillStyle = style; g.beginPath(); g.arc(X(x), Y(z), r * k, 0, 6.2832); g.fill(); };

  /* пергамент */
  g.fillStyle = SK.paper; g.fillRect(0, 0, W, H);
  if (skPaper.complete && skPaper.naturalWidth) { const s2 = Math.max(W / skPaper.naturalWidth, H / skPaper.naturalHeight); g.globalAlpha = 0.9;
    g.drawImage(skPaper, (W - skPaper.naturalWidth * s2) / 2, (H - skPaper.naturalHeight * s2) / 2, skPaper.naturalWidth * s2, skPaper.naturalHeight * s2); g.globalAlpha = 1; }

  /* размывки — акварелью под тушью */
  for (let z = z0; z <= z1; z += 2) for (let x = x0; x <= x1; x += 2) {
    const c = cell(x, z), t = KT[c];
    if (t === 2) blob(x + 1, z + 1, 2.1, "rgba(86,108,58,0.10)");
    else if (t === 1) blob(x + 1, z + 1, 2.0, HT[c] >= 15 ? "rgba(112,92,70,0.13)" : "rgba(112,92,70,0.10)");
    else if (t === 7) blob(x + 1, z + 1, 1.8, "rgba(40,28,18,0.22)");
  }
  /* контуры: опушки, скалы, ямы */
  const forest = (x, z) => inB(x, z) && KT[cell(x, z)] === 2 ? 1 : 0;
  const rock = (x, z) => inB(x, z) && KT[cell(x, z)] === 1 ? 1 : 0;
  const pit = (x, z) => inB(x, z) && KT[cell(x, z)] === 7 ? 1 : 0;
  strokeSegs(skContour(forest, x0, z0, x1, z1, 2), SK.soft, Math.max(1, k * 0.45));
  strokeSegs(skContour(rock, x0, z0, x1, z1, 2), SK.ink, Math.max(1.1, k * 0.55));
  strokeSegs(skContour(pit, x0, z0, x1, z1, 2), SK.ink, Math.max(1.2, k * 0.6));

  /* штриховка ям — косым крестом */
  g.save(); g.strokeStyle = "rgba(52,34,20,0.5)"; g.lineWidth = Math.max(0.8, k * 0.3); g.beginPath();
  for (let z = z0; z <= z1; z += 3) for (let x = x0; x <= x1; x += 3) if (pit(x, z)) {
    g.moveTo(X(x - 1), Y(z + 1)); g.lineTo(X(x + 1), Y(z - 1)); if ((x + z) % 2) { g.moveTo(X(x - 1), Y(z - 1)); g.lineTo(X(x + 1), Y(z + 1)); } }
  g.stroke(); g.restore();

  /* дороги — пунктир из точек */
  g.fillStyle = "rgba(52,34,20,0.55)";
  for (let z = z0; z <= z1; z += 3) for (let x = x0; x <= x1; x += 3) if (ROAD[cell(x, z)] && hash(x, z, 77) < 0.7) { g.beginPath(); g.arc(X(x), Y(z), Math.max(0.8, k * 0.35), 0, 6.2832); g.fill(); }

  /* хребты — горки «Λ», отдельные скалы — камни */
  const GS = 7;
  for (let z = z0; z <= z1; z += GS) for (let x = x0; x <= x1; x += GS) {
    const cx = x + hash(x, z, 31) * GS, cz = z + hash(x, z, 37) * GS, c = cell(cx, cz);
    if (!inB(cx, cz) || KT[c] !== 1) continue;
    if (HT[c] >= 15) {   // горка (гряда; у отдельной скалы HT ниже): левый склон светлый, правый — штрихом
      const w = (2.6 + hash(x, z, 41) * 1.6), h = w * (1.1 + hash(x, z, 43) * 0.5), bx = X(cx), by = Y(cz + 1), tx2 = bx + (hash(x, z, 47) - 0.5) * k, ty = by - h * k;
      g.fillStyle = "rgba(216,195,154,0.85)"; g.beginPath(); g.moveTo(bx - w * k, by); g.lineTo(tx2, ty); g.lineTo(bx + w * k, by); g.closePath(); g.fill();
      g.strokeStyle = SK.ink; g.lineWidth = Math.max(1.1, k * 0.5); g.lineJoin = "round";
      g.beginPath(); g.moveTo(bx - w * k, by); g.lineTo(tx2, ty); g.lineTo(bx + w * k, by); g.stroke();
      g.strokeStyle = "rgba(52,34,20,0.55)"; g.lineWidth = Math.max(0.7, k * 0.28); g.beginPath();
      for (let i = 1; i <= 4; i++) { const t = i / 5, px = tx2 + (bx + w * k - tx2) * t, py = ty + (by - ty) * t; g.moveTo(px, py); g.lineTo(px - w * k * 0.25, py + h * k * 0.18); }
      g.stroke();
    } else {   // камень
      const r = (0.9 + hash(x, z, 53) * 0.8) * k; g.strokeStyle = SK.ink; g.lineWidth = Math.max(1, k * 0.4); g.fillStyle = "rgba(170,150,120,0.6)";
      g.beginPath(); for (let i = 0; i < 6; i++) { const a = i / 6 * 6.2832, rr = r * (0.75 + hash(x + i, z, 59) * 0.5); const px = X(cx) + Math.cos(a) * rr, py = Y(cz) + Math.sin(a) * rr * 0.7; if (i) g.lineTo(px, py); else g.moveTo(px, py); }
      g.closePath(); g.fill(); g.stroke();
    }
  }
  /* деревья — облачка с тенью справа и стволом */
  const TS = 5;
  for (let z = z0; z <= z1; z += TS) for (let x = x0; x <= x1; x += TS) {
    const cx = x + hash(x, z, 11) * TS, cz = z + hash(x, z, 13) * TS;
    if (!inB(cx, cz) || KT[cell(cx, cz)] !== 2) continue;
    const r = (1.5 + hash(x, z, 17) * 0.9) * k, px = X(cx), py = Y(cz);
    g.strokeStyle = SK.ink; g.lineWidth = Math.max(0.9, k * 0.4);
    g.beginPath(); g.moveTo(px, py + r * 0.6); g.lineTo(px, py + r * 1.35); g.stroke();   // ствол
    g.fillStyle = "rgba(196,184,140,0.9)"; g.beginPath();
    for (let i = 0; i <= 8; i++) { const a = i / 8 * 6.2832, rr = r * (0.85 + hash(x + i, z, 19) * 0.3), qx = px + Math.cos(a) * rr, qy = py + Math.sin(a) * rr * 0.85; if (i) g.lineTo(qx, qy); else g.moveTo(qx, qy); }
    g.closePath(); g.fill(); g.stroke();
    g.strokeStyle = "rgba(52,34,20,0.5)"; g.lineWidth = Math.max(0.6, k * 0.25); g.beginPath();   // тень — три штриха справа
    for (let i = 0; i < 3; i++) { const yy = py - r * 0.35 + i * r * 0.35; g.moveTo(px + r * 0.25, yy + r * 0.2); g.lineTo(px + r * 0.75, yy); }
    g.stroke();
  }

  /* вне сектора — пергамент гуще: всё выцветает */
  g.fillStyle = "rgba(216,195,154,0.62)";
  for (let z = z0; z <= z1; z += 2) for (let x = x0; x <= x1; x += 2) if (!A.has(x, z)) g.fillRect(X(x), Y(z), 2 * k + 0.6, 2 * k + 0.6);
  /* граница сектора — красный пунктир */
  const mine = (x, z) => A.has(x, z) ? 1 : 0;
  strokeSegs(skContour(mine, x0, z0, x1, z1, 2), SK.red, Math.max(1.8, k * 0.9), [k * 2.2, k * 1.4]);

  /* крепость, если в рамке, — башенка */
  if (inB(CX, CZ)) { const px = X(CX), py = Y(CZ), r = 4 * k; g.fillStyle = "rgba(216,195,154,1)"; g.strokeStyle = SK.ink; g.lineWidth = Math.max(1.2, k * 0.5);
    g.fillRect(px - r, py - r, 2 * r, 2 * r); g.strokeRect(px - r, py - r, 2 * r, 2 * r);
    g.beginPath(); for (let i = -1; i <= 1; i += 2) { g.moveTo(px + i * r, py - r); g.lineTo(px + i * r, py - r * 1.4); } g.stroke(); }
  /* логово — череп и число */
  const q = run.sectors[s], sx = X(SECS[s].x), sz = Y(SECS[s].z), ic = Math.max(26, W * 0.07);
  if (skSkull.complete && skSkull.naturalWidth) g.drawImage(skSkull, sx - ic / 2, sz - ic / 2, ic, ic);
  g.fillStyle = SK.red; g.font = `${Math.round(ic * 0.62)}px Forum, Georgia, serif`; g.textBaseline = "middle"; g.fillText(`~${q.left}`, sx + ic * 0.55, sz);
  /* роза ветров — север вверху */
  { const px = W - 26, py = 30; g.strokeStyle = SK.ink; g.fillStyle = SK.ink; g.lineWidth = 1.4;
    g.beginPath(); g.moveTo(px, py - 16); g.lineTo(px - 5, py); g.lineTo(px, py - 3); g.lineTo(px + 5, py); g.closePath(); g.fill();
    g.beginPath(); g.moveTo(px, py + 14); g.lineTo(px, py); g.stroke(); g.font = "14px Forum, Georgia, serif"; g.textAlign = "center"; g.fillText("С", px, py - 22); }
  return cv;
}

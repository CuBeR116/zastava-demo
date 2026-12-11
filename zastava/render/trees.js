"use strict";
/* Деревья — гранёные, как жители (перенос из пробы «Форма — рисунок», 07.12.2026). */

/* Деревья (автор 07.12.2026: кубические кроны — «как в Майнкрафте», нужны как жители; по пробе — «все в точности как надо»).
   Было: кроны леса — блоки 3 × 3 клетки в рельефе. Стало: в каждом блоке 3 × 3 клетки леса — одно дерево (место в блоке и
   сдвиг — по зерну), повёрнуто и своего размера. Виды — как в пробе: ель (ствол и ярусы-конусы, две формы), лиственное
   (ствол и гроздь гранёных шаров), редкое осеннее, сгоревший обломок, поваленный пень с бревном, пень (вырубка).
   Высота — от CAN клетки (7–13 клеток, 1,4–2,6 м): в 2–4 раза выше жителя (3,2 клетки), выше дома (7,5). CAN остаётся
   высотой кроны для теней и для ударов магов (sim/mages.js, blocks).
   Рисование (карта 1024 — до ~50 тыс. деревьев):
   - вблизи — во всём, что видно в кадре (прямоугольник кадра на земле VIEW с запасом TREE.pad клеток), пока он не больше
     TREE.area клеток — модели, по одной InstancedMesh на вид, ~120
     треугольников на дерево; набор пересобирается, когда центр кадра ушёл или деревья рядом поменялись;
   - издали — упрощённый силуэт модели (4–18 треугольников), одна готовая сетка на область 128 × 128 клеток (вне кадра — отсекается
     целиком); область пересобирается, когда в ней поменялось дерево (вырубка, пожар). Конусы в круге «вблизи» шейдер
     схлопывает — дерево не рисуется дважды.
   Ветер (render/ground.js, WINDU) клонит деревья вблизи, как раньше клонил кроны. Числа — ПРЕДЛОЖЕНО. */
const TREE = { pad: 28, area: 260 * 260, cap: 6000, region: 128 };
const TB = 3, TBW = Math.ceil(GW / TB), TBH = Math.ceil(GH / TB), NTB = TBW * TBH;
// вид дерева в блоке: 0, 1 — ель; 2 — лиственное; 3 — осеннее; 4 — сгоревшее; 5 — поваленное (пень и бревно); 6 — пень; 255 — нет
const TK = new Uint8Array(NTB).fill(255);
// клетка дерева в блоке (dz × 3 + dx), рост (1…255, 255 — взрослое), высота взрослого в клетках
const TA = new Uint8Array(NTB), TG = new Uint8Array(NTB), THT = new Uint8Array(NTB);
const tBlockOf = c => (((c / GW) | 0) / TB | 0) * TBW + ((c % GW) / TB | 0);
const tCellOf = b => { const bx = b % TBW, bz = (b / TBW) | 0, a = TA[b]; return (bz * TB + ((a / 3) | 0)) * GW + bx * TB + a % 3; };

/* ---------- модели ---------- */
const TP = { trunk: hexL("#6b4a30"), pine: hexL("#2c5934"), pine2: hexL("#356a3c"), pine3: hexL("#43794a"), leaf: hexL("#4c8a38"),
  leaf2: hexL("#5f9c44"), leaf3: hexL("#3f7a30"), aut: hexL("#c79a32"), aut2: hexL("#b5702a"), char: hexL("#1a1512"), wood: hexL("#c8a878") };
/* Сборка модели из гранёных тел — как в пробе: усечённый конус (frustum), гранёный шар (ico), бревно лёжа (logX).
   Грани плоские (нормаль — по грани), силуэт круглый. Без индексов: у каждой грани свои вершины. */
function treeGeo(build) { const pos = [], col = [];
  const tri = (a, b, c, rgb, o) => { const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const mx = (a[0] + b[0] + c[0]) / 3 - o[0], my = (a[1] + b[1] + c[1]) / 3 - o[1], mz = (a[2] + b[2] + c[2]) / 3 - o[2];
    // грань — наружу от середины тела
    const q = nx * mx + ny * my + nz * mz < 0 ? [a, c, b] : [a, b, c];
    for (const v of q) { pos.push(v[0], v[1], v[2]); col.push(rgb[0], rgb[1], rgb[2]); } };
  const frustum = (x, z, y0, y1, r0, r1, n, rgb, rot = 0) => { const o = [x, (y0 + y1) / 2, z];
    const P = (rr, y, i) => { const a = rot + i / n * Math.PI * 2; return [x + Math.sin(a) * rr, y, z + Math.cos(a) * rr]; };
    for (let i = 0; i < n; i++) { const a0 = P(r0, y0, i), a1 = P(r0, y0, i + 1), b0 = P(r1, y1, i), b1 = P(r1, y1, i + 1);
      tri(a0, a1, b1, rgb, o);
      if (r1 > 0.01) { tri(a0, b1, b0, rgb, o); tri([x, y1, z], b0, b1, rgb, o); }
      tri([x, y0, z], a1, a0, rgb, o); } };
  const logX = (y, z, x0, x1, rr, n, rgb) => { const o = [(x0 + x1) / 2, y, z];
    const P = (x, i) => { const a = i / n * Math.PI * 2; return [x, y + Math.sin(a) * rr, z + Math.cos(a) * rr]; };
    for (let i = 0; i < n; i++) { const a0 = P(x0, i), a1 = P(x0, i + 1), b0 = P(x1, i), b1 = P(x1, i + 1);
      tri(a0, a1, b1, rgb, o); tri(a0, b1, b0, rgb, o); tri([x1, y, z], b0, b1, rgb, o); tri([x0, y, z], a1, a0, rgb, o); } };
  const T5 = (1 + Math.sqrt(5)) / 2;
  const IV = [[-1, T5, 0], [1, T5, 0], [-1, -T5, 0], [1, -T5, 0], [0, -1, T5], [0, 1, T5], [0, -1, -T5], [0, 1, -T5], [T5, 0, -1], [T5, 0, 1], [-T5, 0, -1], [-T5, 0, 1]];
  const IF = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8], [3, 9, 4], [3, 4, 2],
    [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]];
  const ico = (cx, cy, cz, rr, rgb) => { const V = IV.map(v => { const l = Math.hypot(...v); return [cx + v[0] / l * rr, cy + v[1] / l * rr * 0.9, cz + v[2] / l * rr]; });
    for (const [a, b, c] of IF) tri(V[a], V[b], V[c], rgb, [cx, cy, cz]); };
  /* лист-вайя (пальма, 11.12.2026): изогнутая полоса из ствола наружу — вверх к середине, вниз к кончику; узкая у основания и у
     кончика, широкая посередине; с обеих сторон (видна и снизу) */
  const frond = (a, y, len, droop, w, rgb) => { const dx = Math.sin(a), dz = Math.cos(a), px = Math.cos(a), pz = -Math.sin(a);
    const at = (t, up, ww) => [[dx * len * t + px * ww, y + up, dz * len * t + pz * ww], [dx * len * t - px * ww, y + up, dz * len * t - pz * ww]];
    const S = [at(0, 0, w * 0.12), at(0.5, 0.28, w), at(1, -droop, w * 0.1)];
    for (let i = 0; i < 2; i++) { const [l0, r0] = S[i], [l1, r1] = S[i + 1], m = [(l0[0] + r1[0]) / 2, (l0[1] + r1[1]) / 2, (l0[2] + r1[2]) / 2];
      for (const o of [[m[0], m[1] + 1, m[2]], [m[0], m[1] - 1, m[2]]]) { tri(l0, r0, r1, rgb, o); tri(l0, r1, l1, rgb, o); } } };
  build(frustum, ico, logX, frond);
  /* Вершины — общие (по месту и цвету), грани плоские в шейдере (flatShading): втрое-вчетверо меньше вершин на дерево —
     на карте 1024 их десятки тысяч. */
  const key = new Map(), P = [], Cc = [], idx = [];
  for (let i = 0; i < pos.length / 3; i++) { const k = pos[3 * i].toFixed(3) + "," + pos[3 * i + 1].toFixed(3) + "," + pos[3 * i + 2].toFixed(3) + "|" + col[3 * i].toFixed(3) + col[3 * i + 1].toFixed(3);
    let j = key.get(k); if (j === undefined) { j = P.length / 3; key.set(k, j); P.push(pos[3 * i], pos[3 * i + 1], pos[3 * i + 2]); Cc.push(col[3 * i], col[3 * i + 1], col[3 * i + 2]); }
    idx.push(j); }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(Cc, 3));
  g.setIndex(idx); g.computeVertexNormals();
  return g; }
// высота взрослой модели — 4,5 единицы: масштаб дерева = его высота в клетках / 4,5
const TREE_GEO = [
  treeGeo(f => { f(0, 0, 0, 1.3, 0.2, 0.15, 6, TP.trunk); f(0, 0, 0.7, 2.2, 1.25, 0.12, 7, TP.pine); f(0, 0, 1.7, 3.2, 0.98, 0.1, 7, TP.pine2, 0.45); f(0, 0, 2.7, 4.3, 0.7, 0.06, 7, TP.pine3, 0.9); }),
  treeGeo(f => { f(0, 0, 0, 1.2, 0.18, 0.13, 6, TP.trunk); f(0, 0, 0.6, 1.9, 1, 0.1, 7, TP.pine); f(0, 0, 1.4, 2.8, 0.85, 0.1, 7, TP.pine2, 0.4); f(0, 0, 2.2, 3.6, 0.66, 0.08, 7, TP.pine2, 0.8); f(0, 0, 3, 4.7, 0.45, 0.04, 6, TP.pine3, 0.2); }),
  treeGeo((f, ico) => { f(0, 0, 0, 1.8, 0.24, 0.16, 6, TP.trunk); ico(0, 2.5, 0, 1.2, TP.leaf); ico(0.72, 2.15, 0.25, 0.82, TP.leaf2); ico(-0.62, 2.2, -0.3, 0.8, TP.leaf3); ico(0.1, 3.25, -0.1, 0.75, TP.leaf2); ico(-0.2, 2, 0.62, 0.7, TP.leaf); }),
  treeGeo((f, ico) => { f(0, 0, 0, 1.8, 0.24, 0.16, 6, TP.trunk); ico(0, 2.5, 0, 1.2, TP.aut); ico(0.72, 2.15, 0.25, 0.82, TP.aut2); ico(-0.62, 2.2, -0.3, 0.8, TP.aut); ico(0.1, 3.25, -0.1, 0.75, TP.aut2); }),
  treeGeo(f => { f(0, 0, 0, 0.95, 0.23, 0.17, 5, TP.char); f(0, 0, 0.95, 1.6, 0.17, 0.02, 5, TP.char, 0.3); f(0.25, 0.1, 0.6, 1.15, 0.07, 0.01, 4, TP.char); }),
  treeGeo((f, ico, logX) => { f(0, 0, 0, 0.45, 0.24, 0.22, 6, TP.trunk); f(0, 0, 0.45, 0.5, 0.22, 0.22, 6, TP.wood); logX(0.22, 0, 0.35, 2.7, 0.2, 6, TP.trunk); }),
  treeGeo(f => { f(0, 0, 0, 0.45, 0.24, 0.22, 6, TP.trunk); f(0, 0, 0.45, 0.5, 0.22, 0.22, 6, TP.wood); }),
];
/* Издали — упрощённый силуэт своей модели (автор 07.12.2026: «а мы можем сами конусы перерисовать?» — вблизи кроны круглые,
   издали были острые конусы). Те же поворот, размер и тон, что у модели, свет — тот же, гранёный (flatShading): переход
   при зуме — только потеря мелочи. Ствол не рисуется (из-под кроны издали не виден).
   - ель — три яруса-конуса по 6 граней (18 треугольников);
   - лиственное и осеннее — гранёный купол: два кольца по 6 точек и верх (18 треугольников);
   - сгоревший обломок — конус в 4 грани; пень — призма в 4 грани с крышкой, у поваленного ещё бревно призмой. */
function farTpl(build) { const P = [], C = [], I = [];
  const v = (x, y, z, c) => { P.push(x, y, z); C.push(c[0], c[1], c[2]); return P.length / 3 - 1; };
  const ring = (y, r, n, c, rot = 0) => { const o = []; for (let i = 0; i < n; i++) { const a = rot + i / n * Math.PI * 2; o.push(v(Math.sin(a) * r, y, Math.cos(a) * r, c)); } return o; };
  // конус: кольцо внизу, вершина наверху; усечённый (r1 > 0) — с крышкой
  const cone = (y0, y1, r0, r1, n, c0, c1, rot = 0, cap = c1) => { const A = ring(y0, r0, n, c0, rot);
    if (r1 <= 0) { const t = v(0, y1, 0, c1); for (let i = 0; i < n; i++) I.push(A[i], A[(i + 1) % n], t); return; }
    const B = ring(y1, r1, n, c1, rot); for (let i = 0; i < n; i++) { const j = (i + 1) % n; I.push(A[i], A[j], B[j], A[i], B[j], B[i]); }
    const T = ring(y1, r1, n, cap, rot); for (let i = 1; i < n - 1; i++) I.push(T[0], T[i], T[i + 1]); };
  /* купол: низ (воронка к точке под кроной), кольцо, кольцо со сдвигом на полграни, точка наверху. Низ камера сверху не
     видит (отбрасывается как обратная сторона), но вершины он съел бы: на всей карте — четверть треугольников купола. Поэтому
     низ — только у пня и обломка, у купола его нет. */
  const dome = (ya, ra, yu, ru, yt, ca, cu, ct) => { const n = 6, A = ring(ya, ra, n, ca), U = ring(yu, ru, n, cu, Math.PI / n), t = v(0, yt, 0, ct);
    for (let i = 0; i < n; i++) { const j = (i + 1) % n; I.push(A[i], A[j], U[i], A[j], U[j], U[i], U[i], U[j], t); } };
  // бревно лёжа вдоль x: призма в 4 грани без торцов
  const log = (y, x0, x1, r, c) => { const Q = []; for (let i = 0; i < 4; i++) { const a = (i + 0.5) / 4 * Math.PI * 2; Q.push([v(x0, y + Math.sin(a) * r, Math.cos(a) * r, c), v(x1, y + Math.sin(a) * r, Math.cos(a) * r, c)]); }
    for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; I.push(Q[i][0], Q[j][0], Q[j][1], Q[i][0], Q[j][1], Q[i][1]); } };
  build(cone, dome, log);
  return { P: new Float32Array(P), C: new Float32Array(C), I, nv: P.length / 3 }; }
// в своих координатах модели (высота взрослого — 4,5), размеры — по TREE_GEO
const TREE_FAR = [
  farTpl(c => { c(0.7, 2.2, 1.25, 0, 6, TP.pine, TP.pine); c(1.7, 3.2, 0.98, 0, 6, TP.pine2, TP.pine2, 0.45); c(2.7, 4.3, 0.7, 0, 6, TP.pine3, TP.pine3, 0.9); }),
  farTpl(c => { c(0.6, 1.9, 1, 0, 6, TP.pine, TP.pine); c(1.4, 3, 0.85, 0, 6, TP.pine2, TP.pine2, 0.4); c(2.4, 4.7, 0.6, 0, 6, TP.pine3, TP.pine3, 0.8); }),
  farTpl((c, d) => d(1.75, 1.4, 3.25, 0.95, 3.95, TP.leaf3, TP.leaf, TP.leaf2)),
  farTpl((c, d) => d(1.75, 1.35, 3.25, 0.9, 3.95, TP.aut2, TP.aut, TP.aut2)),
  farTpl(c => c(0, 1.6, 0.23, 0, 4, TP.char, TP.char)),
  farTpl((c, d, l) => { c(0, 0.5, 0.24, 0.22, 4, TP.trunk, TP.trunk, 0.4, TP.wood); l(0.22, 0.35, 2.7, 0.2, TP.trunk); }),
  farTpl(c => c(0, 0.5, 0.24, 0.22, 4, TP.trunk, TP.trunk, 0.4, TP.wood)),
];
/* Цвет силуэта — те же цвета, что у модели, без поправки: замер (средний цвет кадра, один участок моделями и силуэтами,
   07.12.2026) — расхождение в пределах разброса между местами карты. */

/* Деревья по местности (автор 11.12.2026: «и деревья тоже подгоним под эти локации»; местность — data/biomes.js). Четыре живых вида
   (0, 1 — «хвойные» места, 2 — основное лиственное, 3 — редкое) у каждой местности свои; сгоревшее, поваленное и пень — общие.
   Чаща — как было. Степь: берёза, тополь, дуб, осенний дуб. Пустыня: пальма, кактус, акация, сухое дерево. Снежная пустошь: ели под
   снегом (две формы), голая берёза, сухое дерево. Каньон: можжевельник, сухая сосна, куст, мёртвое дерево. Доли видов — tree у
   местности. Модель и силуэт издали — тем же почерком, что у чащи. */
const TPB = { birch: hexL("#e6e1d6"), birchL: hexL("#8fbf52"), birchL2: hexL("#a6cc62"), poplar: hexL("#5f8f3c"), oak: hexL("#3f6e2c"), oak2: hexL("#4f7f34"),
  oakA: hexL("#b8862e"), oakA2: hexL("#a66a26"), palmT: hexL("#8a6a44"), palmL: hexL("#4f8a34"), palmL2: hexL("#6aa040"), cactus: hexL("#4f7d45"), cactus2: hexL("#6a9a52"),
  acacia: hexL("#7a8f3a"), acacia2: hexL("#94a548"), dry: hexL("#7d6a58"), snow: hexL("#e8eef4"), fir: hexL("#24443a"), fir2: hexL("#2d5244"),
  bare: hexL("#5a4a40"), juniper: hexL("#3b5a40"), juniper2: hexL("#4a6a48"), dpine: hexL("#5c6e3a"), shrub: hexL("#6e7c44"), shrub2: hexL("#82904e"), dead: hexL("#8a8076") };
// голое дерево: ствол и две ветки (сухое, мёртвое, зимняя берёза)
const deadTree = (col, br = col) => (f, ico, logX) => { f(0, 0, 0, 3.2, 0.2, 0.06, 5, col); logX(2.0, 0, 0, 1.1, 0.07, 4, br); logX(2.6, 0, -0.9, 0, 0.06, 4, br);
  f(1.05, 0, 2.0, 2.8, 0.06, 0.02, 4, br); f(-0.85, 0, 2.6, 3.3, 0.05, 0.02, 4, br); };
// ель под снегом: ярусы зелёные, поверх верхней половины яруса — белая шапка чуть шире
const snowFir = T => (f) => { f(0, 0, 0, 1.3, 0.2, 0.15, 6, TP.trunk);
  for (const [y0, y1, r, rot] of T) { f(0, 0, y0, y1, r, 0.1, 7, TPB.fir, rot); const m = y0 + (y1 - y0) * 0.45, rm = (r - (r - 0.1) * 0.45) * 1.07; f(0, 0, m, y1 + 0.04, rm, 0.08, 7, TPB.snow, rot); } };
const TREE_SETS = {
  step: () => [
    [treeGeo((f, ico) => { f(0, 0, 0, 2.6, 0.16, 0.1, 6, TPB.birch); ico(0, 2.9, 0, 0.9, TPB.birchL); ico(0.5, 3.5, 0.2, 0.7, TPB.birchL2); ico(-0.4, 3.4, -0.25, 0.7, TPB.birchL); ico(0, 4.05, 0, 0.55, TPB.birchL2); }),
      farTpl((c, d) => d(2.3, 1.0, 3.5, 0.8, 4.4, TPB.birchL, TPB.birchL2, TPB.birchL2))],
    [treeGeo((f, ico) => { f(0, 0, 0, 1.2, 0.18, 0.14, 6, TP.trunk); ico(0, 1.9, 0, 0.75, TPB.poplar); ico(0, 2.8, 0, 0.7, TPB.poplar); ico(0, 3.6, 0, 0.6, TP.leaf3); ico(0, 4.3, 0, 0.4, TPB.poplar); }),
      farTpl(c => c(1.2, 4.6, 0.8, 0, 6, TPB.poplar, TP.leaf3))],
    [treeGeo((f, ico) => { f(0, 0, 0, 1.6, 0.3, 0.22, 6, TP.trunk); ico(0, 2.4, 0, 1.45, TPB.oak); ico(1, 2.2, 0.3, 1.0, TPB.oak2); ico(-0.9, 2.3, -0.4, 1.0, TPB.oak); ico(0.2, 3.2, 0.1, 0.95, TPB.oak2); }),
      farTpl((c, d) => d(1.4, 1.6, 2.9, 1.2, 3.9, TPB.oak, TPB.oak2, TPB.oak2))],
    [treeGeo((f, ico) => { f(0, 0, 0, 1.6, 0.3, 0.22, 6, TP.trunk); ico(0, 2.4, 0, 1.45, TPB.oakA); ico(1, 2.2, 0.3, 1.0, TPB.oakA2); ico(-0.9, 2.3, -0.4, 1.0, TPB.oakA); ico(0.2, 3.2, 0.1, 0.95, TPB.oakA2); }),
      farTpl((c, d) => d(1.4, 1.6, 2.9, 1.2, 3.9, TPB.oakA, TPB.oakA2, TPB.oakA2))]],
  desert: () => [
    // пальма: ствол с кольцами, веер из восьми вай (автор 11.12.2026: «сделай пальмам листья веера»), посередине — орехи
    [treeGeo((f, ico, logX, frond) => { f(0, 0, 0, 4, 0.2, 0.13, 6, TPB.palmT); for (const y of [1, 2, 3]) f(0, 0, y, y + 0.12, 0.23 - y * 0.0175, 0.23 - y * 0.0175, 6, TP.trunk);
      for (let i = 0; i < 8; i++) frond(i / 8 * Math.PI * 2 + 0.2, 4.0, 1.9 + (i & 1) * 0.3, 0.9 + (i & 1) * 0.3, 0.34, i & 1 ? TPB.palmL : TPB.palmL2);
      ico(0, 3.95, 0, 0.22, TPB.palmT); }),
      farTpl(c => { c(0, 3.6, 0.18, 0.13, 4, TPB.palmT, TPB.palmT); c(3.2, 4.25, 2.0, 0, 8, TPB.palmL, TPB.palmL2, 0.2); })],
    [treeGeo((f, ico, logX) => { f(0, 0, 0, 3.2, 0.32, 0.28, 6, TPB.cactus); ico(0, 3.2, 0, 0.3, TPB.cactus2);
      logX(1.5, 0, 0.25, 0.75, 0.18, 6, TPB.cactus2); f(0.75, 0, 1.5, 2.6, 0.18, 0.16, 6, TPB.cactus2); logX(2.1, 0, -0.7, -0.25, 0.16, 6, TPB.cactus2); f(-0.7, 0, 2.1, 2.9, 0.16, 0.14, 6, TPB.cactus2); }),
      farTpl(c => c(0, 3.2, 0.32, 0.28, 4, TPB.cactus, TPB.cactus2))],
    [treeGeo(f => { f(0, 0, 0, 2.9, 0.18, 0.12, 6, TP.trunk); f(0, 0, 2.9, 3.35, 1.7, 1.4, 8, TPB.acacia); f(0, 0, 3.35, 3.5, 1.4, 0.9, 8, TPB.acacia2); }),
      farTpl((c, d) => { c(0, 2.9, 0.16, 0.12, 4, TP.trunk, TP.trunk); d(2.9, 1.7, 3.35, 1.4, 3.5, TPB.acacia, TPB.acacia2, TPB.acacia2); })],
    [treeGeo(deadTree(TPB.dry)), farTpl(c => c(0, 3.2, 0.2, 0, 4, TPB.dry, TPB.dry))]],
  snow: () => [
    [treeGeo(snowFir([[0.7, 2.2, 1.25, 0], [1.7, 3.2, 0.98, 0.45], [2.7, 4.3, 0.7, 0.9]])),
      farTpl(c => { c(0.7, 2.2, 1.25, 0, 6, TPB.fir, TPB.snow); c(1.7, 3.2, 0.98, 0, 6, TPB.fir2, TPB.snow, 0.45); c(2.7, 4.3, 0.7, 0, 6, TPB.fir2, TPB.snow, 0.9); })],
    [treeGeo(snowFir([[0.6, 1.9, 1, 0], [1.4, 2.8, 0.85, 0.4], [2.2, 3.6, 0.66, 0.8], [3, 4.7, 0.45, 0.2]])),
      farTpl(c => { c(0.6, 1.9, 1, 0, 6, TPB.fir, TPB.snow); c(1.4, 3, 0.85, 0, 6, TPB.fir2, TPB.snow, 0.4); c(2.4, 4.7, 0.6, 0, 6, TPB.fir2, TPB.snow, 0.8); })],
    [treeGeo(deadTree(TPB.birch, TPB.bare)), farTpl(c => c(0, 3.4, 0.16, 0, 4, TPB.birch, TPB.birch))],
    [treeGeo(deadTree(TPB.bare)), farTpl(c => c(0, 3.2, 0.2, 0, 4, TPB.bare, TPB.bare))]],
  canyon: () => [
    [treeGeo(f => { f(0, 0, 0, 0.8, 0.22, 0.18, 6, TP.trunk); f(0, 0, 0.5, 3.3, 1.15, 0.15, 7, TPB.juniper); f(0, 0, 1.6, 3.8, 0.7, 0.05, 7, TPB.juniper2, 0.4); }),
      farTpl(c => c(0.5, 3.6, 1.15, 0, 6, TPB.juniper, TPB.juniper2))],
    [treeGeo(f => { f(0, 0, 0, 3.4, 0.2, 0.1, 6, TP.trunk); f(0, 0, 2.6, 3.6, 0.9, 0.1, 6, TPB.dpine); f(0, 0, 3.4, 4.4, 0.6, 0.04, 6, TPB.dpine, 0.5); }),
      farTpl(c => { c(0, 2.6, 0.2, 0.1, 4, TP.trunk, TP.trunk); c(2.6, 4.4, 0.9, 0, 6, TPB.dpine, TPB.dpine); })],
    [treeGeo((f, ico) => { ico(0, 0.8, 0, 0.9, TPB.shrub); ico(0.6, 0.7, 0.3, 0.7, TPB.shrub2); ico(-0.5, 0.75, -0.3, 0.7, TPB.shrub); ico(0.1, 1.3, 0, 0.6, TPB.shrub2); }),
      farTpl((c, d) => d(0.2, 0.95, 0.9, 0.75, 1.6, TPB.shrub, TPB.shrub2, TPB.shrub2))],
    [treeGeo(deadTree(TPB.dead)), farTpl(c => c(0, 3.2, 0.2, 0, 4, TPB.dead, TPB.dead))]],
};
const TREE_BASE = [0, 1, 2, 3].map(k => [TREE_GEO[k], TREE_FAR[k]]), TREE_BUILT = {};
// живые виды 0–3 — под местность забега (собираются один раз на местность)
function treeSetBiome() { const id = (run && run.biome) || "les", set = TREE_SETS[id] ? (TREE_BUILT[id] || (TREE_BUILT[id] = TREE_SETS[id]())) : TREE_BASE;
  for (let k = 0; k < 4; k++) { treeNear[k].geometry = set[k][0]; TREE_FAR[k] = set[k][1]; } }
/* Ветер по деревьям вблизи: крен по высоте и волна порыва — как у прежних крон. Вершина модели — в своих координатах, ветер —
   в мировых: направление переводится обратной матрицей дерева (поворот × масштаб). Дальние конусы стоят: издали крен не виден. */
// прямоугольник моделей: x0, z0, x1, z1 (пусто — x0 > x1)
const TREE_U = { uNearB: { value: new THREE.Vector4(1, 1, 0, 0) } };
const treeMatNear = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
treeMatNear.onBeforeCompile = sh => { Object.assign(sh.uniforms, WINDU);
  sh.vertexShader = "uniform float uWind, uWTime; uniform vec2 uWDir;\n" + sh.vertexShader.replace("#include <begin_vertex>", `#include <begin_vertex>
  { mat3 im = mat3(instanceMatrix); vec3 ip = instanceMatrix[3].xyz; float s2 = max(1e-4, dot(im[0], im[0]));
    float k = clamp(position.y / 4.5, 0.0, 1.0); k *= k;
    float s = sin(dot(ip.xz, uWDir) * 0.12 - uWTime * 2.2);
    float lean = uWind * (0.5 + 0.5 * s) + uWind * 0.15 * sin(uWTime * 3.1 + ip.x * 0.7 + ip.z * 0.9);
    vec3 d = transpose(im) * vec3(uWDir.x, 0.0, uWDir.y) / s2;
    transformed.xz += d.xz * lean * k * 1.4; }`); };
treeMatNear.customProgramCacheKey = () => "trees-near";
/* Дальние — готовая сетка на область (не экземпляры: так дешевле на слабых видеокартах): у вершины — середина её дерева
   (aC); в прямоугольнике моделей дерево схлопывается в точку — его рисует модель. */
const treeMatFar = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
treeMatFar.onBeforeCompile = sh => { Object.assign(sh.uniforms, TREE_U);
  sh.vertexShader = "attribute vec2 aC; uniform vec4 uNearB;\n" + sh.vertexShader.replace("#include <begin_vertex>", `#include <begin_vertex>
  if (aC.x >= uNearB.x && aC.x < uNearB.z && aC.y >= uNearB.y && aC.y < uNearB.w) transformed = vec3(aC.x, 0.0, aC.y);`); };
treeMatFar.customProgramCacheKey = () => "trees-far";
function treeInst(geo, mat, cap) { const m = new THREE.InstancedMesh(geo, mat, cap);
  m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3); m.instanceColor.setUsage(THREE.DynamicDrawUsage);
  m.count = 0; return m; }
const treeNear = TREE_GEO.map(g => { const m = treeInst(g, treeMatNear, TREE.cap); m.frustumCulled = false; scene.add(m); return m; });
const TRN = Math.ceil(GW / TREE.region), treeFar = new Array(TRN * TRN).fill(null), treeRegDirty = new Set();
// treeNearB — прямоугольник, по которому собраны модели [x0, z0, x1, z1], или null
let treeNearDirty = true, treeNearB = null, treeT = 0;

/* матрица дерева: поворот вокруг вертикали, масштаб, цвет */
function treePut(m, k, x, y, z, sc, th, r, g, b) { const a = m.instanceMatrix.array, o = k * 16, c = Math.cos(th) * sc, s = Math.sin(th) * sc;
  a[o] = c; a[o + 1] = 0; a[o + 2] = -s; a[o + 3] = 0; a[o + 4] = 0; a[o + 5] = sc; a[o + 6] = 0; a[o + 7] = 0;
  a[o + 8] = s; a[o + 9] = 0; a[o + 10] = c; a[o + 11] = 0; a[o + 12] = x; a[o + 13] = y; a[o + 14] = z; a[o + 15] = 1;
  const cc = m.instanceColor.array, q = k * 3; cc[q] = r; cc[q + 1] = g; cc[q + 2] = b; }
/* Дерево блока: место, поворот, размер, тон. Горящее — темнеет (огонь в клетке дерева). */
function treeOf(b) { const c = tCellOf(b), x = c % GW, z = (c / GW) | 0, k = TK[b];
  const px = x + 0.5 + (hash(b, 12, tSeed) - 0.5) * 0.6, pz = z + 0.5 + (hash(b, 13, tSeed) - 0.5) * 0.6, th = hash(b, 21, tSeed) * 6.283;
  const grow = k <= 3 ? 0.3 + 0.7 * TG[b] / 255 : 1, sc = THT[b] / 4.5 * grow * (k >= 4 ? 0.9 + 0.3 * hash(b, 20, tSeed) : 1);
  let v = 0.85 + 0.3 * hash(b, 15, tSeed); if (k <= 3 && FIRE[c] > 0) v = 0.3;
  return { c, px, pz, th, sc, v, k }; }
function treeFillFar(r) { const rx = r % TRN, rz = (r / TRN) | 0, B0x = Math.floor(rx * TREE.region / TB), B0z = Math.floor(rz * TREE.region / TB);
  const B1x = Math.min(TBW, Math.floor((rx + 1) * TREE.region / TB)), B1z = Math.min(TBH, Math.floor((rz + 1) * TREE.region / TB));
  let nv = 0, ni = 0; for (let bz = B0z; bz < B1z; bz++) for (let bx = B0x; bx < B1x; bx++) { const k = TK[bz * TBW + bx]; if (k !== 255) { nv += TREE_FAR[k].nv; ni += TREE_FAR[k].I.length; } }
  const old = treeFar[r]; if (old) { scene.remove(old); old.geometry.dispose(); treeFar[r] = null; }
  if (!nv) return;
  const P = new Float32Array(nv * 3), Cl = new Float32Array(nv * 3), A = new Float32Array(nv * 2), I = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni);
  let o = 0, q = 0;
  for (let bz = B0z; bz < B1z; bz++) for (let bx = B0x; bx < B1x; bx++) { const b = bz * TBW + bx; if (TK[b] === 255) continue;
    // поворот и размер — как у модели (treePut): x = c·lx + s·lz, z = −s·lx + c·lz
    const t = treeOf(b), F = TREE_FAR[t.k], y0 = HT[t.c], c = Math.cos(t.th) * t.sc, s = Math.sin(t.th) * t.sc;
    for (const j of F.I) I[q++] = o + j;
    for (let j = 0; j < F.nv; j++, o++) { const lx = F.P[j * 3], ly = F.P[j * 3 + 1], lz = F.P[j * 3 + 2];
      P[o * 3] = t.px + c * lx + s * lz; P[o * 3 + 1] = y0 + ly * t.sc; P[o * 3 + 2] = t.pz - s * lx + c * lz;
      Cl[o * 3] = F.C[j * 3] * t.v; Cl[o * 3 + 1] = F.C[j * 3 + 1] * t.v; Cl[o * 3 + 2] = F.C[j * 3 + 2] * t.v; A[o * 2] = t.px; A[o * 2 + 1] = t.pz; } }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(P, 3)); g.setAttribute("color", new THREE.BufferAttribute(Cl, 3)); g.setAttribute("aC", new THREE.BufferAttribute(A, 2));
  g.setIndex(new THREE.BufferAttribute(I, 1));
  const h = TREE.region / 2; g.boundingSphere = new THREE.Sphere(new THREE.Vector3(rx * TREE.region + h, 8, rz * TREE.region + h), h * 1.42 + 16);
  geoSlim(g);
  const m = new THREE.Mesh(g, treeMatFar); scene.add(m); treeFar[r] = m; }
/* Вблизи (07.12.2026, автор: «деревья на глазах перерисовываются… как будто размер экрана берётся неверный»: был круг 90
   клеток от центра кадра — в портрете телефона края кадра из него выпадали). Теперь модели — во всём, что видно в кадре:
   прямоугольник кадра на земле (VIEW, ui/camera.js) с запасом TREE.pad со всех сторон. Пересборка — только когда кадр вышел
   за собранное (сдвиг в пределах запаса — без пересборки) или стал втрое меньше собранного; модели и граница конусов
   меняются в одном кадре — дыр нет. Кадр больше TREE.area клеток (камера высоко) — только конусы, по всему полю одинаково. */
const treeNeed = () => { const p = TREE.pad, x0 = Math.max(0, VIEW.x0 - p), z0 = Math.max(0, VIEW.z0 - p), x1 = Math.min(GW, VIEW.x1 + p), z1 = Math.min(GH, VIEW.z1 + p);
  return [x0, z0, x1, z1, (x1 - x0) * (z1 - z0)]; };
function treeFillNear() { const [x0, z0, x1, z1, area] = treeNeed(), cnt = [0, 0, 0, 0, 0, 0, 0];
  let on = area <= TREE.area;
  if (on) { const b0x = Math.max(0, Math.floor(x0 / TB) - 1), b1x = Math.min(TBW - 1, Math.ceil(x1 / TB)), b0z = Math.max(0, Math.floor(z0 / TB) - 1), b1z = Math.min(TBH - 1, Math.ceil(z1 / TB));
    for (let bz = b0z; bz <= b1z && on; bz++) for (let bx = b0x; bx <= b1x; bx++) { const b = bz * TBW + bx; if (TK[b] === 255) continue;
      const t = treeOf(b); if (t.px < x0 || t.px >= x1 || t.pz < z0 || t.pz >= z1) continue;
      // не влезло в запас моделей — лучше все конусы, чем дыры
      if (cnt[t.k] >= TREE.cap) { on = false; break; }
      treePut(treeNear[t.k], cnt[t.k]++, t.px, HT[t.c], t.pz, t.sc, t.th, t.v, t.v, t.v); } }
  if (!on) cnt.fill(0);
  treeNearB = on ? [x0, z0, x1, z1] : null;
  if (on) TREE_U.uNearB.value.set(x0, z0, x1, z1); else TREE_U.uNearB.value.set(1, 1, 0, 0);
  for (let j = 0; j < treeNear.length; j++) { treeNear[j].count = cnt[j]; treeNear[j].instanceMatrix.needsUpdate = true; treeNear[j].instanceColor.needsUpdate = true; }
  perf.treesNear = cnt.reduce((a, v) => a + v, 0); treeNearDirty = false; }
/* Клетка поменялась (вырубка, пожар, рост): её блок и область — пересобрать. */
function treeTouch(c) { const b = tBlockOf(c), x = c % GW, z = (c / GW) | 0;
  treeRegDirty.add(((z / TREE.region) | 0) * TRN + ((x / TREE.region) | 0));
  const B = treeNearB; if (B && x >= B[0] - 4 && x < B[2] + 4 && z >= B[1] - 4 && z < B[3] + 4) treeNearDirty = true;
  return b; }
/* Лес ушёл из клетки (вырубка, пожар): дерево блока остаётся, пока в блоке есть лес (место — на оставшуюся клетку леса);
   ушла последняя клетка — на месте дерева пень (kind 6), обгорелый обломок (4) или поваленное (5). */
function treeGone(c, kind) { const b = treeTouch(c); if (TK[b] === 255 || TK[b] >= 4) return;
  if (tCellOf(b) !== c) return;
  const bx = b % TBW, bz = (b / TBW) | 0;
  for (let a = 0; a < 9; a++) { const t = (bz * TB + ((a / 3) | 0)) * GW + bx * TB + a % 3; if (t < NC && t !== c && FOR[t] && CAN[t]) { TA[b] = a; return; } }
  TK[b] = kind; }
/* Новое поле: дерево в каждом блоке леса, где есть кроны (CAN > 0); часть блоков — поляны (≈12 %). */
/* вид дерева по местности (data/biomes.js, tree): доли двух елей, остальные лиственные, среди них — доля осенних (в пустыне — сухие
   жёлтые кроны, в снегу — одни ели) */
function treeKind(b, h) { const t = biomeOf().tree; return h < t[0] ? 0 : h < t[0] + t[1] ? 1 : hash(b, 16, tSeed) < t[2] ? 3 : 2; }
function treesInit() {
  treeSetBiome();   // модели живых деревьев — под местность
  TK.fill(255); TG.fill(0);
  for (let bz = 0; bz < TBH; bz++) for (let bx = 0; bx < TBW; bx++) { const b = bz * TBW + bx;
    if (hash(bx, bz, tSeed + 501) < 0.12) continue;
    const a0 = (hash(bx, bz, tSeed + 502) * 9) | 0;
    for (let j = 0; j < 9; j++) { const a = (a0 + j) % 9, x = bx * TB + a % 3, z = bz * TB + ((a / 3) | 0); if (x >= GW || z >= GH) continue;
      const c = z * GW + x; if (!FOR[c] || !CAN[c]) continue;
      const h = hash(b, 14, tSeed);
      TA[b] = a; TG[b] = 255; THT[b] = CAN[c];
      TK[b] = treeKind(b, h); break; } }
  for (let r = 0; r < treeFar.length; r++) treeFillFar(r);
  treeRegDirty.clear(); treeNearDirty = true; }
/* Кадр: модели — сразу, как кадр вышел за собранное или перешёл порог площади; по изменениям деревьев — не чаще раза в
   0,1 с; тронутые области конусов — не чаще раза в 0,2 с. */
function treesFrame(real) { treeT += real;
  const [nx0, nz0, nx1, nz1, area] = treeNeed(), B = treeNearB, want = area <= TREE.area;
  const out = B ? (VIEW.x0 < B[0] && B[0] > 0) || (VIEW.z0 < B[1] && B[1] > 0) || (VIEW.x1 > B[2] && B[2] < GW) || (VIEW.z1 > B[3] && B[3] < GH) : want;
  const shrink = B && (B[2] - B[0]) * (B[3] - B[1]) > 3 * Math.max(1, (nx1 - nx0) * (nz1 - nz0));
  if (out || shrink || (B && !want) || (treeNearDirty && treeT >= 0.1)) treeFillNear();
  if (treeRegDirty.size && treeT >= 0.2) { for (const r of treeRegDirty) treeFillFar(r); treeRegDirty.clear(); }
  if (treeT >= 0.2) treeT = 0; }

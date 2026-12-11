"use strict";
/* Создание карты: луг, ущелья на краях, рельеф, лес, скалы, ямы, стороны прихода. */

/* ===================== КАРТА ===================== */
// Дороги — от крепости к четырём краям, петляют; сухая трава — пятнами на поляне за кольцом.
/* Карта как в They Are Billions (решено автором 02.12.2026): большое поле, рощи очагами, гряды скал с узкими проходами, ямы.
   Дороги — от крепости к четырём краям, петляют; их не перегораживает ничто. Остальное — шумом по зерну в buildMap. */
/* Дорог к крепости нет (решено автором 02.12.2026: «уберём дороги, которые идут к замку»): поле — поляна, рощи, скалы, ямы.
   Проход для обозов сквозь стену — ворота: в стартовом кольце их четыре (по сторонам света), новые ставит кнопка «Ворота». */
const NO_ROADS = true;
function genLayout(seed) {
  const R = rng(seed), roads = [];
  if (NO_ROADS) return { roads };
  for (const sd of ["N", "E", "S", "W"]) { const [dx, dz] = SIDE_V[sd], px = -dz, pz = dx, pts = [];
    for (let s = 0; s <= 8; s++) { const t = s / 8 * (GW / 2 + 20), w = s < 2 ? 0 : (R() - 0.5) * 90;
      pts.push([CX + 0.5 + dx * t + px * w, CZ + 0.5 + dz * t + pz * w]); }
    roads.push([pts, 11 + R() * 4]); }
  return { roads };
}
/* Земля (автор 04.12.2026: «разведи цветы, травы и тропинки всякие»): луг — пятнами трёх трав (сочная, обычная, выгоревшая),
   по лугу — тропинки (только вид: путь тварей и обозов они не меняют) и цветы — одиночными клетками, пятнами одного цвета;
   дорога светлее луга, обочина темнее — чтобы дорога, луг и сухая трава различались по яркости, а не только по оттенку. */
const mix3 = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
const FLOWERS = [[226, 220, 200], [232, 196, 72], [156, 112, 200], [214, 96, 116], [120, 150, 220]];
function meadow(x, z, n, n2, seed) {
  const m = fbm(x, z, 46, seed + 80);   // какая трава: < 0,4 — сочная, > 0,62 — выгоревшая
  // местность (data/biomes.js): своя земля; тропинки и цветы — только на лугу чащи и степи
  const B = biomeOf(); if (B.ground) { const col = B.ground(x, z, n, n2, m);
    if (B !== BIOMES.step) return col;
    const t = 1 - Math.abs(2 * fbm(x, z, 70, seed + 90) - 1); return t > 0.975 && fbm(x, z, 30, seed + 92) < 0.6 ? mix3(col, [150, 126, 88], 0.6) : col; }
  let col = m < 0.4 ? [56 + 14 * n, 92 + 16 * n + 8 * n2, 44 + 8 * n] : m > 0.62 ? [92 + 14 * n + 6 * n2, 96 + 12 * n, 60 + 8 * n] : [76 + 18 * n + 8 * n2, 92 + 16 * n + 8 * n2, 56 + 10 * n];
  if (m > 0.37 && m < 0.43) col = mix3(col, [76, 92, 56], 0.5);   // край пятна — мягче
  // тропинки — гребни шума: длинные и короткие
  const t = 1 - Math.abs(2 * fbm(x, z, 70, seed + 90) - 1), t2 = 1 - Math.abs(2 * fbm(x, z, 38, seed + 91) - 1);
  const trail = (t > 0.972 && fbm(x, z, 30, seed + 92) < 0.62) || (t2 > 0.978 && fbm(x, z, 24, seed + 93) < 0.45);
  if (trail) return mix3(col, [118 + 10 * n2, 100 + 8 * n2, 72], hash(x, z, seed + 94) < 0.8 ? 0.75 : 0.45);   // натоптано, с травинками
  const f = fbm(x, z, 16, seed + 95), fd = f > 0.68 ? (f - 0.68) * 0.8 : 0.0015;   // цветы — полянами, по лугу — редкие
  if (hash(x, z, seed + 96) < fd) return FLOWERS[Math.floor(hash(x >> 4, z >> 4, seed + 98) * FLOWERS.length)].map(v => v + 16 * n2);
  return col; }
/* Ущелья на окраинах (автор 04.12.2026, по рисунку: «на окраинах карты такие узкие проходы, чтобы когда игрок застраивает
   карту, защищал такие проходы слоями из стен»). По краю поля, за полосой чащи, — гряда скал; сквозь неё на каждую сторону
   1–2 ущелья-воронки: устье — к краю, откуда идёт орда, горло — внутрь; у части посередине остров (два рукава, сходятся к горлу).
   Ущелье длинное (~10 м): стену ставят в несколько слоёв, и чем ближе к устью, тем она шире и дороже. В ущелье — ни леса, ни ям.
   Ущелья не ближе 20 % стороны к углу. Числа — ПРЕДЛОЖЕНО. */
const GORGE = { out: 22, depth: 52, neck: [4, 7], mouth: [24, 38], perSide: [1, 2], island: 0.6 };
function edgeGorges(seed) { const R = rng(seed + 700), g = [];
  for (const sd of ["N", "E", "S", "W"]) { const k = GORGE.perSide[0] + Math.floor(R() * (GORGE.perSide[1] - GORGE.perSide[0] + 1));
    for (let i = 0; i < k; i++) g.push({ sd, u: ((i + 0.25 + R() * 0.5) / k * 0.6 + 0.2) * GW, neck: GORGE.neck[0] + R() * (GORGE.neck[1] - GORGE.neck[0]),
      mouth: GORGE.mouth[0] + R() * (GORGE.mouth[1] - GORGE.mouth[0]), bend: (R() - 0.5) * 30, y: R() < GORGE.island }); }
  return g; }
function gorgeCell(x, z, seed, gg) {   // 0 — не гряда; 1 — скала гряды; 2 — ущелье; 3 — полоса между грядой и краем
  const dN = z, dS = GH - 1 - z, dW = x, dE = GW - 1 - x, e = Math.min(dN, dS, dW, dE);
  const s = e - GORGE.out - fbm(x, z, 40, seed + 430) * 12, depth = GORGE.depth + (fbm(x, z, 50, seed + 431) - 0.5) * 16;
  if (s < 0) return 3; if (s >= depth) return 0;
  // t: 1 — устье, 0 — горло
  const sd = e === dN ? "N" : e === dS ? "S" : e === dW ? "W" : "E", lat = sd === "N" || sd === "S" ? x : z, t = 1 - s / depth;
  for (const o of gg) { if (o.sd !== sd) continue; const d = lat - (o.u + o.bend * Math.sin(t * Math.PI) * 0.5 + o.bend * 0.5 * t);
    const w = (o.neck + (o.mouth - o.neck) * Math.pow(t, 2.2)) * (0.85 + 0.3 * fbm(x, z, 10, seed + 432)); if (Math.abs(d) >= w) continue;
    if (o.y && t > 0.4 && Math.abs(d - o.bend * 0.1) < Math.pow((t - 0.4) / 0.6, 0.8) * o.mouth * 0.42 * (0.8 + 0.4 * fbm(x, z, 9, seed + 433))) return 1;
    return 2; }
  return 1; }
/* Теснота карты пути (Академия, 11.12.2026: «места меньше» на дальних картах; run.tight 0…1 — sim/meta.js META_MAPS): чаща по краю
   шире (до 70 клеток — 14 м), рощ, гряд и скал больше; у крепости поляна прежняя (SAFE). Числа — ПРЕДЛОЖЕНО. */
let TIGHT = 0;
function buildMap(L, seed, brush) {
  TIGHT = clamp((run && run.tight) || 0, 0, 1);
  // местность (data/biomes.js): рощи, чаща по краю, трава, скалы, гряды
  const B = biomeOf();
  const GG = edgeGorges(seed);
  const cv = document.createElement("canvas"); cv.width = GW; cv.height = GH;
  const g = cv.getContext("2d", { willReadFrequently: true });
  g.fillStyle = "#000"; g.fillRect(0, 0, GW, GH); g.globalCompositeOperation = "lighter"; g.lineCap = g.lineJoin = "round";
  const stroke = (list, col) => { g.strokeStyle = col;
    for (const [p, w] of list) { if (p.length < 2) continue; g.lineWidth = w; g.beginPath(); g.moveTo(p[0][0], p[0][1]);
    for (let i = 1; i < p.length - 1; i++) g.quadraticCurveTo(p[i][0], p[i][1], (p[i][0] + p[i + 1][0]) / 2, (p[i][1] + p[i + 1][1]) / 2);
    g.lineTo(p[p.length - 1][0], p[p.length - 1][1]); g.stroke(); } };
  stroke(L.roads, "#f00");
  const px = g.getImageData(0, 0, GW, GH).data;
  let a = scrF(0, 0), b = scrF(1, 0); for (let c = 0; c < NC; c++) a[c] = px[c * 4] / 255;
  const R = 2, k = 1 / (2 * R + 1);
  for (let z = 0; z < GH; z++) for (let x = 0; x < GW; x++) { let s = 0;
    for (let d = -R; d <= R; d++) s += a[z * GW + clamp(x + d, 0, GW - 1)];
    b[z * GW + x] = s * k; }
  for (let z = 0; z < GH; z++) for (let x = 0; x < GW; x++) { let s = 0;
    for (let d = -R; d <= R; d++) s += b[clamp(z + d, 0, GH - 1) * GW + x];
    a[z * GW + x] = s * k; }
  for (let z = 0; z < GH; z++) for (let x = 0; x < GW; x++) { const c = z * GW + x, r = Math.hypot(x - CX, z - CZ), safe = r < SAFE;
    ROAD[c] = a[c] + (fbm(x, z, 5, seed + 1) - 0.5) * 0.3 > 0.45 ? 1 : 0; FOR[c] = 0; CAN[c] = 0; HT[c] = 0;
    if (x < 1 || z < 1 || x > GW - 2 || z > GH - 2) { PASS[c] = 0; KT[c] = 2; FOR[c] = 1; CAN[c] = 11; continue; }
    if (inKeep(x, z)) { PASS[c] = 0;
      KT[c] = 6;
      HT[c] = KEEP.h + ((Math.abs(x - CX) === KEEP.r || Math.abs(z - CZ) === KEEP.r) && (x + z) % 2 === 0 ? 2 : 0);
      continue; }
    PASS[c] = 1; KT[c] = 0;
    if (ROAD[c] || safe) continue;
    const gz = gorgeCell(x, z, seed, GG);
    if (gz === 1) { PASS[c] = 0; KT[c] = 1; HT[c] = 3; continue; }
    if (gz === 2) continue;   // ущелья на окраинах; в полосе за грядой (3) — только лес: обрывок скал или яма отрезали бы её кусок от ущелий
    /* гряды: «гребень» шума — длинные изогнутые линии скал; где второй шум выше порога — разрыв, узкий проход */
    // zone — гряды только в части поля
    const ridge = 1 - Math.abs(2 * fbm(x, z, 110, seed + 31) - 1), gap = fbm(x, z, 22, seed + 37), zone = fbm(x, z, 150, seed + 33);
    if (gz !== 3 && zone > 0.5 - 0.15 * TIGHT - B.ridgeZ && ridge > 0.925 - 0.015 * TIGHT - B.ridgeW && gap < B.gap) { PASS[c] = 0;
      KT[c] = 1;
      HT[c] = 3;
      continue; }   // HT здесь — метка вида скалы: 3 гряда
    if (gz !== 3 && fbm(x, z, 15, seed + 5) > 0.815 - 0.035 * TIGHT - B.rock) { PASS[c] = 0; KT[c] = 1; HT[c] = 1; continue; }   // 1 — отдельная скала
    /* ямы: провалы в земле — непроходимы, через них не стреляют вниз, мосты не строят */
    if (gz !== 3 && r > SAFE + 30 && fbm(x, z, 34, seed + 50) > 0.735) { PASS[c] = 0; KT[c] = 7; continue; }
    /* лес — очагами: рощи по шуму крупного масштаба, плюс полоса чащи по краю поля, откуда выходит орда */
    const edgeD = Math.min(x, z, GW - 1 - x, GH - 1 - z), band = edgeD < (14 + 70 * TIGHT + fbm(x, z, 20, seed + 61) * 26) * B.band;
    if (band || fbm(x, z, 52, seed + 60) > 0.57 - 0.08 * TIGHT + B.grove) { KT[c] = 2; FOR[c] = 1;
      const hb = hash((x / 3) | 0, (z / 3) | 0, seed + 21), f = fbm(x, z, 16, seed + 23);
      CAN[c] = f > 0.3 || hb > 0.3 ? 7 + Math.round(hb * 6) : 0; } }
  PALHP.fill(0);
  PALT.fill(0);
  PTIER.fill(0);
  PWIDE.fill(0);
  PHL.fill(0);
  PCOST.fill(0);
  WCOST.fill(0);
  BID.fill(0);
  BLDS.length = 0;
  zoneDirty = true;
  computeFlow(true);
  DF = chamfer(c => PASS[c]); DR = chamfer(c => !PASS[c]);
  /* Скалы — шумная глыба уступами, как в пробе «Форма — рисунок» (автор 07.12.2026: «скалы тоже перенеси, выглядят отлично»):
     от края к середине поднимается (DF — сколько клеток до открытой земли), сверху — мелкий шум, высота целыми клетками —
     уступы по 0,2 м. Гряда — стена выше крон (≥ 15), отдельная скала — ниже. Числа — ПРЕДЛОЖЕНО. */
  // уступ — 2 клетки (0,4 м) в высоту; площадки — в несколько клеток: шум крупнее клетки, иначе бока мельтешат полосами
  for (let c = 0; c < NC; c++) if (KT[c] === 1) { const x = c % GW, z = (c / GW) | 0, ridge = HT[c] === 3, din = Math.min(DF[c], 5);
    const v = din * (ridge ? 1.3 : 1) + vnoise(x, z, 9, seed + 5) * (ridge ? 6 : 4) + vnoise(x, z, 4, seed + 6) * 2;
    HT[c] = (ridge ? B.ridgeH : 3) + 2 * Math.round(v / 2); }
  for (let c = 0; c < NC; c++) { const x = c % GW, z = (c / GW) | 0, f = fbm(x, z, 3, seed + 3);
    // лес горит долго (07.12.2026: пожар бежит по лесу сам — sim/fire.js); сухая трава — пятнами
    FUEL0[c] = FOR[c] && PASS[c] ? 255 : PASS[c] && !FOR[c] && !ROAD[c] && Math.hypot(x - CX, z - CZ) > RING + 10 && B.dry > -1 && fbm(x, z, 11, seed + 70) > 0.6 - B.dry && f > 0.36 - brush - B.dry * 0.5 ? Math.min(255, Math.round(140 + 160 * (f - 0.36 + brush))) : 0; }
  for (let z = 0; z < GH; z++) for (let x = 0; x < GW; x++) { const c = z * GW + x, o = ((GH - 1 - z) * GW + x) * 4;
    const n = fbm(x, z, 4, 11) - 0.5, n2 = hash(x, z, 3) - 0.5, sh = 0.6 + 0.4 * clamp(DR[c] / 4, 0, 1);
    let col = ROAD[c] ? [128 + 18 * n + 8 * n2, 106 + 14 * n + 6 * n2, 80 + 8 * n] : FOR[c] ? (B.ground ? B.ground(x, z, n, n2, 0.5).map(v => v * 0.6) : [22 + 6 * n, 26 + 8 * n, 18]) : meadow(x, z, n, n2, seed);
    if (ROAD[c] && a[c] < 0.62) col = mix3(col, [70, 78, 50], 0.35);   // обочина — темнее и в траве
    // под открытым небом в лесу — мох или хвоя
    if (FOR[c] && !CAN[c] && !B.ground) col = mix3(col, hash(x >> 2, z >> 2, seed + 97) < 0.5 ? [30, 42, 22] : [40, 30, 20], 0.5);
    // сухая трава: в степи — светлый ковыль, в каньоне — бурая
    if (FUEL0[c] && !FOR[c]) col = B.tuft ? B.tuft[1].map((v, j) => v * 0.78 + 8 * n) : [104 + 10 * n, 94 + 8 * n, 52];
    FLOOR0[o] = clamp(col[0] * sh, 0, 255);
    FLOOR0[o + 1] = clamp(col[1] * sh, 0, 255);
    FLOOR0[o + 2] = clamp(col[2] * sh, 0, 255);
    FLOOR0[o + 3] = KT[c] === 7 ? 0 : 255; }   // яма — дыра в земле
}
function placeRing() {   // стартовое кольцо частокола; ворота — по сторонам света (дорог нет), шириной ~1,4 м
  for (let z = CZ - RING - 2; z <= CZ + RING + 2; z++) for (let x = CX - RING - 2; x <= CX + RING + 2; x++) { const c = z * GW + x;
    if (!PASS[c] || Math.abs(Math.hypot(x - CX, z - CZ) - RING) >= 0.72) continue;
    const ax = Math.abs(x - CX), az = Math.abs(z - CZ), gate = ROAD[c] || ax <= 3.5 || az <= 3.5;
    PALT[c] = gate ? 1 : 0; PTIER[c] = PALT[c] ? 0 : 1; PALHP[c] = maxHp(c); PALS.push(c); }
  for (const c of PALS) wallChanged(c);
}
function pickSides(k, seed) { const R = rng(seed + 77), all = ["N", "E", "S", "W"];
  for (let i = all.length - 1; i > 0; i--) { const j = (R() * (i + 1)) | 0; [all[i], all[j]] = [all[j], all[i]]; }
  return all.slice(0, SIDES_N[k]); }

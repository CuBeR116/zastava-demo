"use strict";
/* Отрисовка кадра: твари, огонь, снаряды, постройки. */

/* ===================== КАДР ===================== */
const FIREC = [[1, 0.86, 0.45], [1, 0.6, 0.2], [0.95, 0.38, 0.12], [0.8, 0.22, 0.08]], BLUEC = [[0.7, 0.9, 1], [0.45, 0.75, 1], [0.3, 0.55, 1], [0.2, 0.35, 0.9]], EYE = hexL(0xecc8ff), EYE2 = hexL(0xbe96e6), BIGE = hexL(0xff7896), BURNC = [[1, 0.55, 0.2], [0.9, 0.35, 0.12]];
let frameN = 0, lightT = 0, floorT = 1, shAcc = 0, shTexT = 0;

function draw(real) {
  frameN++; const t0 = performance.now();
  if (shTexDirty && (shTexT += real) >= 0.25) { shadowTex.needsUpdate = true; shTexDirty = false; shTexT = 0; }
  if (SHG.ok && SHG.need && (++SHG.n % SHG.every === 0 || LIGHT.k >= 1)) { SHG.need = false;
    gpuShadows(); }   // маска теней на видеокарте   // маска теней — 1 МБ: не чаще раза в 0,25 с
  if (floorDirty && (floorT += real) >= 0.1) { floorTex.needsUpdate = true;
    floorDirty = false;
    floorT = 0; }   // земля (пепел, туши) — 1 МБ в видеокарту: не чаще раза в 0,1 с
  if (grassDirty) { GR.flush(); grassDirty = false; }
  if (palDirty) { visDirty = true; PL.n = 0; PALS = PALS.filter(c => PALHP[c] > 0); wallLayers();
    for (const c of PALS) { const x = c % GW, z = (c / GW) | 0, h = hash(x, z, 5);
      // ks — доля высоты недостроенной стены (бригадой, sim/crews.js); толстую считает wallHt
      const k = 0.55 + 0.45 * PALHP[c] / maxHp(c), tr = PTIER[c], ks = PRISE[c] || 1;
      if (PALT[c] === 2) continue;   // постройки — из мелкого вокселя, рисует voxBuildings (с 02.12.2026 все пять)
      /* Стены из деталей (решено автором 02.12.2026: «чтобы не было просто прямоугольники»): клетка — несколько ящиков слоя PL.
         Частокол — бревно с заточенным верхом и обвязкой, жерди к соседям; камень — кладка рядами со сдвигом, торчащие камни;
         тёсаный — цоколь, пояс, зубцы; окованная — железные пояса и шипы; ворота — створки, полосы, перемычка. Соседи по диагонали
         (кольцо в основном идёт ступенькой) связаны вставкой в угол — стена сплошная, а не пунктир. */
      const wc = (r, g, b) => L3(r * k, g * k, b * k), isW = t => PALHP[t] > 0 && PALT[t] !== 2;
      const wE = isW(c + 1), wS = isW(c + GW), wSE = !wE && !wS && isW(c + GW + 1), wSW = !isW(c - 1) && !wS && isW(c + GW - 1), h2 = hash(x, z, 6), h3 = hash(x, z, 7);
      if (PALT[c]) { PL.put(x, 0, z, 1, 6.2 * ks, 1, ...wc(96, 64, 44));
        PL.put(x - 0.02, 6.2 * ks, z - 0.02, 1.04, 0.6, 1.04, ...wc(70, 52, 40));   // ворота: створки, перемычка
        for (const y of [1.4, 4.2]) if (y < 6.2 * ks) PL.put(x - 0.03, y, z - 0.03, 1.06, 0.4, 1.06, ...L3(70, 66, 74)); }
      else if (PWIDE[c]) { const H = wallHt(c) - 1.2, wood = tr <= 1, v = hash(x, z, 21);   // толстая стена: тело, ход, зубцы по краю
        const body = wood ? wc(112 + 24 * h, 78 + 14 * h, 48) : tr === 2 ? wc(126 + 26 * v, 110 + 20 * v, 98 + 14 * v) : tr === 3 ? wc(222 + 16 * v, 200 + 12 * v, 154 + 8 * v) : wc(54 + 12 * v, 52 + 10 * v, 60 + 10 * v);
        PL.put(x, 0, z, 1, H, 1, ...body);
        PL.put(x, H - 0.1, z, 1, 0.14, 1, ...(wood ? wc(150 + 16 * h2, 116 + 10 * h2, 76) : body.map(q => q * 0.82)));   // тело и настил хода
        let edge = false;
        for (let k = 0; k < 4; k++) { const dx = NBX[k], dz = NBZ[k], t = c + dz * GW + dx;
          if (PALHP[t] > 0 && PALT[t] !== 2 && (PALT[t] || wallHt(t) > H - 0.3)) continue;
          edge = true;   // край: открытая земля или уступ ниже
          const hi = ((dx ? z : x) & 1) === 0, ph = hi ? 1.2 : 0.5, px = dx > 0 ? x + 0.74 : x, pz = dz > 0 ? z + 0.74 : z, sx = dx ? 0.26 : 1, sz = dz ? 0.26 : 1;
          PL.put(px, H, pz, sx, ph, sz, ...(wood ? wc(128 + 20 * h3, 90 + 12 * h3, 56) : body));   // зубец или бойница между зубцами
          // заточка кольев
          if (wood && hi) PL.put(px + (dx ? 0.03 : 0.3), H + ph, pz + (dz ? 0.03 : 0.3), dx ? 0.2 : 0.4, 0.3, dz ? 0.2 : 0.4, ...wc(190, 152, 104)); }
        // венцы брёвен / шов кладки
        if (edge) for (const y of wood ? [H * 0.3, H * 0.62] : H > 12 ? Array.from({ length: Math.floor(H / 8) }, (_, j) => 8 * (j + 1) - 0.05) : [H * 0.45]) PL.put(x - 0.02, y, z - 0.02, 1.04, wood ? 0.16 : 0.1, 1.04, ...(wood ? wc(70, 50, 36) : body.map(q => q * 0.78))); }
      else if (tr <= 1) { const H = (5 + h * 1.6) * ks, ox = (h - 0.5) * 0.14, oz = (h2 - 0.5) * 0.14;   // частокол
        PL.put(x + 0.08 + ox, 0, z + 0.08 + oz, 0.84, H, 0.84, ...wc(120 + 30 * h, 84 + 16 * h, 52));
        PL.put(x + 0.27 + ox, H, z + 0.27 + oz, 0.46, 0.7, 0.46, ...wc(190, 152, 104));                    // заточка — светлый срез
        PL.put(x + 0.04 + ox, H * 0.7, z + 0.04 + oz, 0.92, 0.3, 0.92, ...wc(58, 46, 40));                 // обвязка
        const rc = wc(92, 64, 42);
        if (wE) PL.put(x + 0.5, 1.5, z + 0.36, 1, 0.38, 0.28, ...rc);
        if (wS) PL.put(x + 0.36, 1.5, z + 0.5, 0.28, 0.38, 1, ...rc);
        if (wSE) PL.put(x + 0.7, 1.5, z + 0.7, 0.6, 0.38, 0.6, ...rc); if (wSW) PL.put(x - 0.3, 1.5, z + 0.7, 0.6, 0.38, 0.6, ...rc); }
      else { const H = (tr === 2 ? 5.8 + h * 1.8 : tr === 3 ? 7.6 : 8.2) * ks, W = tr === 2 ? 1.4 : 1.6, o = (1 - W) / 2, dark = tr === 4;
        const stoneC = j => { const v = hash(x, z, 20 + j);
          return tr === 2 ? wc(126 + 26 * v, 110 + 20 * v, 98 + 14 * v) : tr === 3 ? wc(226 + 18 * v, 204 + 12 * v, 156 + 8 * v) : wc(50 + 12 * v, 48 + 10 * v, 56 + 10 * v); };
        PL.put(x + o - 0.12, 0, z + o - 0.12, W + 0.24, 1.2, W + 0.24, ...stoneC(0).map(v => v * 0.8));     // цоколь шире
        const rows = tr === 2 ? 3 : 2;
        for (let j = 0; j < rows; j++) { const y0 = 1.2 + (H - 1.2) * j / rows, y1 = 1.2 + (H - 1.2) * (j + 1) / rows, jx = tr === 2 ? (hash(x, z, 30 + j) - 0.5) * 0.24 : 0, jz = tr === 2 ? (hash(x, z, 40 + j) - 0.5) * 0.24 : 0;
          // ряды кладки со сдвигом
          PL.put(x + o + jx, y0, z + o + jz, W, y1 - y0 - (tr === 2 ? 0 : 0.12), W, ...stoneC(j + 1)); }
        if (tr === 2 && h3 < 0.6) PL.put(x + (h3 < 0.3 ? -0.35 : 0.85), 1.6 + h2 * 3, z + 0.3, 0.5, 0.6, 0.5, ...stoneC(5));      // торчащий камень
        // пояс под парапетом / железо
        if (tr >= 3) PL.put(x + o - 0.08, H - 1.4, z + o - 0.08, W + 0.16, 0.35, W + 0.16, ...(dark ? L3(235, 232, 245) : wc(150, 136, 110)));
        if (dark) PL.put(x + o - 0.06, 2.6, z + o - 0.06, W + 0.12, 0.6, W + 0.12, ...L3(235, 232, 245));
        if (tr >= 3 && (x + z) % 3 === 0) { PL.put(x - 0.1, H, z - 0.1, 1.2, 1.3, 1.2, ...stoneC(3));                          // зубец
          if (dark) { PL.put(x + 0.05, H + 1.3, z + 0.05, 0.2, 0.9, 0.2, ...L3(200, 198, 210));
            PL.put(x + 0.75, H + 1.3, z + 0.75, 0.2, 0.9, 0.2, ...L3(200, 198, 210)); } }   // шипы
        const fc = stoneC(1);
        if (wSE) PL.put(x + 0.5, 0, z + 0.5, 1, H * 0.85, 1, ...fc);
        if (wSW) PL.put(x - 0.5, 0, z + 0.5, 1, H * 0.85, 1, ...fc); } }
    /* размеченная, ещё не начатая стена (sim/crews.js): фундамент по материалу (автор 09.12.2026: «у стены, которая только
       заложена на постройку, фундамент был виден какой-то») — у частокола канава с лежнем, у камня — кладка цоколя своего тона,
       у ворот — порог; поверх — колышки разметки с белой меткой */
    for (const P of (run && run.wq) || []) if (P.f === undefined && (P.kind === "wall" || P.kind === "gate")) P.cells.forEach((c, i) => { if (c < 0) return;
      const x = c % GW, z = (c / GW) | 0, v = hash(x, z, 23), gate = P.kind === "gate" || P.gate[i], tr = gate ? 0 : P.tr;
      // цоколь: тёмная земля канавы / камень ступени, сверху — лежень или верхний ряд кладки светлее
      const base = gate ? [104, 74, 48] : tr <= 1 ? [78 + 10 * v, 58 + 8 * v, 42] : tr === 2 ? [118 + 18 * v, 108 + 14 * v, 100 + 10 * v] : tr === 3 ? [196 + 16 * v, 180 + 12 * v, 140 + 8 * v] : [70 + 10 * v, 68 + 8 * v, 78 + 8 * v];
      const top = gate ? [150, 112, 72] : tr <= 1 ? [168 + 20 * v, 126 + 12 * v, 80] : base.map(q => Math.min(255, q * 1.18));
      PL.put(x, 0, z, 1.28, 0.6, 1.28, ...L3(...base));
      PL.put(x, 0.6, z, 0.92, tr <= 1 || gate ? 0.3 : 0.4, 0.92, ...L3(...top));
      if ((x + z) % 3 === 0) { PL.put(x + 0.4, 0.9, z + 0.4, 0.2, 1, 0.2, ...L3(196, 164, 116)); PL.put(x + 0.36, 1.9, z + 0.36, 0.28, 0.14, 0.28, ...L3(232, 222, 196)); } });
    PL.flush(); palDirty = false; }
  CT.n = 0; for (const k of carts) { const sx = Math.abs(k.ux || 0) > 0.7 ? 2.6 : 1.6, sz = sx > 2 ? 1.6 : 2.6;   // обоз: телега и груз
    CT.put(k.x - sx / 2, 0.4, k.z - sz / 2, sx, 1.2, sz, ...L3(110, 78, 50));
    CT.put(k.x - sx / 2 + 0.2, 1.6, k.z - sz / 2 + 0.2, sx - 0.4, 0.9, sz - 0.4, ...(k.res === "wood" ? L3(170, 116, 66) : L3(190, 186, 180))); }
  CT.flush();
  CR.n = 0; UN.n = 0; gn = 0;
  const hop = reduce ? 0 : 1;
  const cx0 = VIEW.x0, cx1 = VIEW.x1, cz0 = VIEW.z0, cz1 = VIEW.z1;   // за кадром тварей не рисуем
  let vis = 0, hid = 0;
  const mk = phase === "night" && n ? clamp((dist - MASS_D0) / (MASS_D1 - MASS_D0), 0, 1) : 0; massInfo.k = mk;   // масса — издали (см. massUpdate)
  massMesh.visible = mk > 0; massU.uK.value = mk; massU.uTime.value = time; massOn = mk > 0.35;
  if (mk > 0 && (massT += real) >= 0.1) { massT = 0; massUpdate(); }
  // метки последних тварей — под конец ночи (render/heat.js; тепловой след снят 10.12.2026)
  strayTick(real);
  VF[0].n = VF[1].n = VF[2].n = VF[3].n = VFH.n = 0; VXL.n = 0; for (const L of VKL) if (L) L.n = 0;
  // сглаживание картинки тварей: место — за ~0,08 с, поворот морды — за ~0,1 с
  const kP = 1 - Math.exp(-real / 0.08), kR = Math.min(1, real * 10);
  const voxOn = dist < VOX.d, voxR2 = VOX.r * VOX.r; let voxN = 0, voxFar = 0;   // воксельные — вблизи центра кадра
  // видимость тварей (TV_SEE, render/heat.js): размер под экран, свечение ночью, глаза во тьме; через одну — если глаз больше предела
  seePrep(); const polarLit = phase === "night" && polarOf() === "day", crS = TV_SEE.s, crSB = TV_SEE.sb, eyeNight = phase === "night", eyeStep = n > TV_SEE.eyes ? 2 : 1;
  for (let i = 0; i < n; i++) { const x = X[i], z = Z[i], burning = BRN[i] > 0;
    if (x < cx0 || x > cx1 || z < cz0 || z > cz1) continue;
    // вид (VIDY, sim/vidy.js): скрытная — только в свете костра и огня (и глаз во тьме нет); этероед светится бирюзой и во тьме
    const vd = VID[i];
    if (vd === 4 && !vSeen(i, (z | 0) * GW + (x | 0))) continue;
    if (vd === 8) gput(x, 1, z, 6, 0.04, 0.32, 0.3);
    // огненная светится сама — видна и во тьме (через одну: их до 1500)
    else if (vd === 9 && (i & 1)) gput(x, 1, z, 5, 0.3, 0.12, 0.02);
    // поджигатель — с огнём в пасти, морозная — в холодной дымке
    else if (vd === 10) gput(x, 0.9, z, 3, 0.35, 0.15, 0.03); else if (vd === 12 && (i & 1)) gput(x, 1, z, 6, 0.08, 0.14, 0.28);
    // во тьме самой твари не видно — видны глаза (ночью)
    // большие твари (vd ≥ 16) видны и во тьме
    if (VIS[(z | 0) * GW + (x | 0)] < 51 && !burning && !polarLit && vd < 16) { if (eyeNight && i % eyeStep === 0) eyePut(x, z, KIND[i]); continue; }
    if (massOn && SMA[(z | 0) * GW + (x | 0)] >= MASS_T) { hid++; continue; }   // внутри массы — её рисует желе
    vis++;
    /* морда — по ходу: туда же, куда ведёт поток в move (приманка, свой поток загонной). Цель поворота пересчитывается у
       твари раз в 4 кадра (телефоны: atan2 на тысячи тварей в кадре), а поворачивается морда к ней каждый кадр, за ~0,1 с
       (автор 08.12.2026: «твари какие-то дёрганные» — было: поворот рывком раз в 4 кадра). */
    const big = KIND[i]; let a = ROT[i], tg = RTG[i];
    if (tg !== tg || ((i + frameN) & 3) === 0) { const c = (z | 0) * GW + (x | 0), lure = LD[c] !== LINF, fx = lure ? LFX[c] : big ? FLXB[c] : FLX[c], fz = lure ? LFZ[c] : big ? FLZB[c] : FLZ[c];
      if (fx || fz) tg = RTG[i] = Math.atan2(fz, fx); }
    if (a !== a) a = tg === tg ? tg : 0;
    else if (tg === tg) a += (((tg - a) % 6.2832 + 9.4248) % 6.2832 - 3.1416) * kR;
    ROT[i] = a;
    /* Рисуется не точка симуляции, а сглаженная (~0,08 с): в толпе тварь каждый шаг толкают соседи и случайный толчок
       (sim/horde.js, move) — точка дрожит, а картинка идёт ровно. Отстала больше чем на 3 клетки (вошла в кадр, отброс) — сразу на место. */
    let px = RPX[i], pz = RPZ[i];
    if (px !== px || Math.abs(x - px) + Math.abs(z - pz) > 3) { px = x; pz = z; RPY[i] = NaN; }
    const qx = px + (x - px) * kP, qz = pz + (z - pz) * kP, moved = Math.hypot(qx - px, qz - pz);
    RPX[i] = qx; RPZ[i] = qz;
    // такт шага — по пройденному пути: стоит — лапы стоят; размах — от скорости
    GPH[i] = (GPH[i] + Math.min(moved, real * 6) * (big ? 5.2 : 11.4)) % 6.2832;
    const walk = hop * Math.min(1, moved / (real * 0.9 + 1e-4)), ph = GPH[i], bob = 0.5 - 0.5 * Math.cos(2 * ph);
    const near = voxOn && voxN < VOX.max && (qx - tx) * (qx - tx) + (qz - tz) * (qz - tz) < voxR2; if (voxOn && !near) voxFar++;
    // большая тварь — своим слоем (render/vidy.js)
    if (vd >= 16) { bossBody(i, qx, qz, a, walk, ph, burning); continue; }
    // метатель — крупным телом, серый
    if (big || vd === 6 || vd === 15) { const b = burning ? BURNC[frameN & 1] : big ? BIGB : vBody(vd, i);
      // метатель и обвальщик — своей моделью (VKL), загонная — прежней
      if (near && (big ? VF[1].put(qx - 1.1, 0, qz - 1.1, ...b, a, 0, walk, ph) : VKL[vd].put(qx - 1.1, 0, qz - 1.1, ...vMul(vd, i, burning), a, 0, walk, ph))) { voxN++; continue; }
      CR.put(qx - 1.1 * crSB, walk * bob * 0.25, qz - 1.1 * crSB, 2.2 * crSB, 1.9 * crSB, 2.2 * crSB, ...b, a, 1); continue; }
    // на стене — поверху, на куче — ярусами; высота тоже сглажена (залезла на стену — поднимается, а не прыгает)
    // летучая — над землёй; подкопщик в подкопе — под стеной
    const ci = (qz | 0) * GW + (qx | 0), ey = vd === 7 ? VIDY.fly.h + 0.3 * Math.sin(time * 6 + i) : vd === 5 && TUN[ci] ? -0.5 : vd === 14 && KT[ci] === 1 ? HT[ci] : PALHP[ci] > 0 && PALT[ci] !== 2 ? wallHt(ci) - (PWIDE[ci] ? 1.2 : 0) : HEAP[ci] > 0.3 ? HEAP[ci] - 0.3 * ((i * 0.618) % 1) : FGOF ? fCreY(ci) : 0;
    let py = RPY[i]; py = py !== py ? ey : py + (ey - py) * Math.min(1, real * 10); RPY[i] = py;
    const b = burning ? BURNC[(i + (frameN >> 1)) & 1] : vd ? vBody(vd, i) : BODY[i % 3];
    // лезет — морда вверх: на груде круто, на стене — чуть (перевалиться через гребень)
    const pitch = HEAP[ci] > 0.3 ? 0.5 + 0.4 * ((i * 0.37) % 1) : ey > 0 && PALHP[ci] > 0 ? 0.2 : 0;
    // красная гончая — длинная и низкая, стелется (VF[2]); летучая — с крыльями, лапы поджаты
    const red = vd === 1, wk = vd === 7 ? 0 : red ? walk : Math.max(walk, pitch > 0.4 ? hop * 0.5 : 0);
    if (red && !reduce && walk > 0.3) vTrail(qx, qz, a);
    // вид — своей моделью (VKL, крылья летучей — в модели), обычная — гончей
    const KL = vd ? VKL[vd] : null;
    if (near && (KL ? KL.put(qx - 0.45, py, qz - 0.45, ...vMul(vd, i, burning), a, pitch, wk, pitch > 0.4 ? ph + time * 7 : ph) : VF[0].put(qx - 0.45, py, qz - 0.45, ...b, a, pitch, wk, pitch > 0.4 ? ph + time * 7 : ph))) voxN++;
    else CR.put(qx - 0.45 * crS, py + (red ? 0 : wk * bob * (near ? 0.1 : 0.25)), qz - 0.45 * crS, (red ? 1.2 : 0.9) * crS, (red ? 0.55 : 0.8) * crS, 0.9 * crS, ...b, a, 0);   // глаза — в текстуре морды (светятся сами), отдельных кубиков больше нет
    if (burning && (i & 7) === 0) gput(x, 1.2, z, 3, 0.25, 0.1, 0.02);
  }
  HL.n = 0;
  if (phase === "night") for (const c of heapL) { const h = HEAP[c];
    if (h < 0.4) continue;
    const x = c % GW, z = (c / GW) | 0;
    if (x < cx0 || x > cx1 || z < cz0 || z > cz1 || VIS[c] < 51) continue;
    const v = 0.55 + 0.35 * hash(x, z, 77), b = BODY[c % 3];   // столбик шире клетки, соседние перекрываются — груда, а не частокол
    /* Вблизи груда — из тел (автор 07.12.2026: «твари, которые лезут на стену, — просто кубики»): тела друг на друге кто
       как лёг, нижние темнее, верхнее ещё дёргает лапами; под ними — тёмный столбик поуже, чтобы сквозь груду не было
       видно земли. Издали и сверх запаса тел — прежний столбик. */
    let bodies = voxOn && (x - tx) * (x - tx) + (z - tz) * (z - tz) < voxR2;
    if (bodies) { const m = Math.min(7, Math.max(1, Math.round(h / 0.5))), top = Math.max(0, h - 0.6);
      for (let j = 0; j < m && bodies; j++) { const u = m > 1 ? j / (m - 1) : 1, k = 0.5 + 0.45 * u, bj = BODY[(c + j) % 3];
        bodies = VFH.put(x + 0.05 + (hash(c, j, 81) - 0.5) * 0.9, top * u, z + 0.05 + (hash(c, j, 82) - 0.5) * 0.9, bj[0] * k, bj[1] * k, bj[2] * k,
          hash(c, j, 83) * 6.283, (hash(c, j, 84) - 0.5) * 1.8, j === m - 1 ? hop * 0.6 : 0, time * 6 + hash(c, j, 85) * 6.283); } }
    if (bodies) HL.put(x + 0.05, 0, z + 0.05, 0.9, Math.max(0.2, h - 0.45), 0.9, b[0] * v * 0.5, b[1] * v * 0.5, b[2] * v * 0.5);
    else HL.put(x - 0.3, 0, z - 0.3, 1.6, h - 0.25 * hash(x, z, 78), 1.6, b[0] * v, b[1] * v, b[2] * v); }   // холм тел под кучей — те, что внизу
  // виды тварей: подкопы, гнёзда, камни метателей, огонь по стене (render: vidyDraw ниже)
  vidyDraw(cx0, cx1, cz0, cz1);
  seeFlush(); HL.flush(); CR.flush(); perf.vis = vis; massInfo.hid = hid; VF[0].flush(); VFH.flush(); VF[1].flush(); VF[2].flush(); VF[3].flush(); VXL.flush(); for (const L of VKL) if (L) L.flush();
  // радиус моделей — под лимит
  if (voxOn) { if (voxN >= VOX.max * 0.98) VOX.r = Math.max(6, VOX.r * 0.93); else if (voxFar) VOX.r = Math.min(300, VOX.r * 1.03); }
  VOX.n = voxN;
  const fstep = Math.max(1, (fireList.length / 220) | 0);
  /* синий огонь синего смерча (FBLUE, sim/forma.js) — палитра холодная */
  for (let j = 0; j < fireList.length; j++) { const c = fireList[j], x = c % GW, z = (c / GW) | 0, f = (FBLUE && FBLUE[c] ? BLUEC : FIREC)[(Math.random() * 4) | 0], pal = PALHP[c] > 0;
    // горящий лес — пламя по стволу до крон (07.12.2026): язык на случайной высоте до верха дерева, второй — у земли
    if (FOR[c] && CAN[c]) { if (x < cx0 || x > cx1 || z < cz0 || z > cz1) continue;   // лесной пожар бывает в тысячи клеток — за кадром не рисуем
      const top = CAN[c] * Math.min(1, FIRE[c] / 1.5);
      UN.put(x + 0.1 + (Math.random() - 0.5) * 0.6, Math.random() * top * 0.85, z + 0.1 + (Math.random() - 0.5) * 0.6, 0.8, 1 + Math.random() * 2.6, 0.8, ...f);
      UN.put(x + 0.1, 0, z + 0.1, 0.8, 0.6 + Math.random() * 1.4, 0.8, ...FIREC[(Math.random() * 4) | 0]);
      if (j % fstep === 0) gput(x + 0.5, top * 0.7, z + 0.5, 14, 0.26, 0.1, 0.02);
      continue; }
    UN.put(x + 0.1, pal ? 5 * Math.random() : 0, z + 0.1, 0.8, 0.5 + Math.random() * (pal ? 2.5 : 1.6), 0.8, ...f);
    if (j % fstep === 0) { if (FBLUE && FBLUE[c]) gput(x + 0.5, 1.5, z + 0.5, 9, 0.04, 0.12, 0.3); else gput(x + 0.5, 1.5, z + 0.5, 9, 0.22, 0.09, 0.02); } }
  /* проба «пожар» (sim/fire.js): горящая постройка — языки пламени по её клеткам до крыши; тушат — меньше и дым */
  for (const b of BURNS) { if (b.x0 + b.size < cx0 || b.x0 > cx1 || b.z0 + b.size < cz0 || b.z0 > cz1) continue;
    const top = VOXM[b.kind] ? vTop(voxOf(b)) : 4, m = b.ext > 0 ? 3 : 10;
    for (let j = 0; j < m; j++) { const c = b.cells[(Math.random() * b.cells.length) | 0]; if (PALHP[c] <= 0) continue;
      const f = b.ext > 0 ? [0.25, 0.25, 0.27] : FIREC[(Math.random() * 4) | 0];
      UN.put(c % GW + 0.1, Math.random() * top, ((c / GW) | 0) + 0.1, 0.8, 0.8 + Math.random() * 2.4, 0.8, ...f); }
    if (b.ext <= 0) gput(b.x0 + b.size / 2, top * 0.7, b.z0 + b.size / 2, 14, 0.22, 0.09, 0.02); }
  for (let k = 0; k < dn; k++) { const a = DL[k] / DT[k], s = DS[k];
    UN.put(DX[k] - s / 2, DY[k], DZ[k] - s / 2, s, s, s, DCR[k] * (0.25 + 0.75 * a), DCG[k] * (0.2 + 0.8 * a), DCB[k] * (0.2 + 0.8 * a)); }
  for (const sh of shots) {
    if (sh.k === "area") { const k = sh.t / sh.T, x = sh.x0 + (sh.tx - sh.x0) * k, z = sh.z0 + (sh.tz - sh.z0) * k, y = sh.y0 * (1 - k) + 0.5 + Math.sin(k * Math.PI) * sh.arc, r = Math.max(0.8, reachM(sh.s) * CM * 0.6);
      UN.put(x - r / 2, y - r / 2, z - r / 2, r, r, r, 1, 0.8, 0.4); gput(x, y, z, r * 6 + 5, 0.5, 0.25, 0.06); }
    else { const c = sh.src === 3 ? L3(200, 190, 176) : sh.src === 5 ? L3(150, 110, 70) : L3(236, 222, 200), s = sh.src === 3 ? 0.35 : sh.src === 5 ? 0.3 : 0.6;
      for (let j = 0; j < 4; j++) UN.put(sh.x - sh.ux * j * 0.9 - s / 2, sh.y, sh.z - sh.uz * j * 0.9 - s / 2, s, s, s, ...c); } }
  /* круг рубки лесопилки точками (решено автором 02.12.2026) — только у той, что переносят: у стоящих граница — сплошная
     граница района (render/districts.js; автор 08.12.2026: «двойную границу уберём» — точки у лесопилки лишние) */
  if (phase === "day" && grab && !grab.b.gone && grab.b.kind === "saw")
    sawRing(grab.nx, grab.nz, grab.b.size, grab.err ? [0.9, 0.3, 0.2] : [1, 0.72, 0.3]);
  // уровень II–III — золотые знаки
  if (phase === "day") { const pips = (cx, cz, y, n) => { for (let i = 0; i < n; i++) UN.put(cx - (n - 1) * 0.8 + i * 1.6 - 0.45, y, cz - 0.45, 0.9, 0.9, 0.9, 1, 0.78, 0.32); };
    for (const b of BLDS) if (!b.gone && bLv(b) > 1 && VOXM[b.kind]) pips(b.x0 + b.size / 2, b.z0 + b.size / 2, vTop(voxOf(b)) + 1.5, bLv(b));
    if (keepLv > 1) pips(CX + 0.5, CZ + 0.5, KEEP.h + 9, keepLv); }
  if (visDirty && (visT += real) > 1) { visT = 0; visDirty = false; computeVis(); }
  // полярные (sim/weather.js): в полярный день тьма дневная и ночью, в полярную ночь — ночная и днём
  { const pol = polarOf(), want = pol === "night" ? DARK_NIGHT : pol === "day" ? DARK_DAY : phase === "night" ? DARK_NIGHT : DARK_DAY;
    darkPlane.material.opacity += (want - darkPlane.material.opacity) * (1 - Math.exp(-real * 1.6)); }   // тьма — плавно вместе с небом
  const showZone = phase === "day" && ((tool && tool !== "erase" && tool !== "up") || drag || grab || popOf); zonePlane.visible = !!showZone;
  if (showZone) { ensureZone();   // зона — светло-зелёной землёй; где край идёт по лесу или скалам — зелёный пунктир поверх них
    for (let i = 0; i < zoneEdge.length; i++) { const c = zoneEdge[i];
      if (!(HT[c] + CAN[c])) continue;
      const x = c % GW, z = (c / GW) | 0;
      if ((x + z) & 1) continue;
      UN.put(x + 0.1, HT[c] + CAN[c] + 0.08, z + 0.1, 0.8, 0.3, 0.8, 0.6, 0.95, 0.5); }
    // круг нового аванпоста
    const op = drag && drag.on && drag.k === "outpost" ? [drag.nx, drag.nz, drag.err] : grab && grab.b.kind === "outpost" ? [grab.nx, grab.nz, grab.err] : null;
    if (op) ringAt(op[0] + 4, op[1] + 4, SUP.outpost.zone * (grab && grab.b.kind === "outpost" ? [1, 1.25, 1.5][bLv(grab.b) - 1] : 1), op[2] ? [0.9, 0.3, 0.2] : [0.7, 0.9, 1]); }
  for (const k in ghosts) ghosts[k].visible = false;
  // граница сектора — пунктиром
  if (secSel > 0 && phase === "day" && !FOCUS.on) { const B = SECB[secSel], st = Math.max(1, (B.length / 1500) | 0), ok = run.sectors[secSel].cleared;
    for (let j = 0; j < B.length; j += st) { const c = B[j], x = c % GW, z = (c / GW) | 0;
      if ((x + z) % 3) continue;
      UN.put(x + 0.1, 0.1, z + 0.1, 0.8, 0.5, 0.8, ...(ok ? [0.5, 0.95, 0.55] : [1, 0.55, 0.25])); } }
  // сетка — пятном вокруг постройки в руке
  { const it = drag && drag.on && drag.nx != null ? [drag.nx, drag.nz, SUP[drag.k].size, drag.err] : grab && grab.nx != null ? [grab.nx, grab.nz, grab.b.size, grab.err] : null;
    gridMesh.visible = !!it && phase === "day";
    if (it) { gridU.uC.value.set(it[0] + it[2] / 2, it[1] + it[2] / 2); gridU.uR.value = it[2] / 2 + 14; gridU.uBad.value = it[3] ? 1 : 0; } }
  // постройка, вытянутая из окна стройки
  if (drag && drag.on) { const B = SUP[drag.k].size, c = drag.err ? [1, 0.25, 0.2] : [0.35, 1, 0.45], gh = ghostOf(drag.k);
    for (let k = 0; k < B; k++) for (const [x, z] of [[drag.nx + k, drag.nz], [drag.nx + k, drag.nz + B - 1], [drag.nx, drag.nz + k], [drag.nx + B - 1, drag.nz + k]]) UN.put(x + 0.1, 0.05, z + 0.1, 0.8, 0.3, 0.8, ...c);
    if (drag.k === "saw") sawRing(drag.nx, drag.nz, B, drag.err ? [0.9, 0.3, 0.2] : [1, 0.72, 0.3]);
    if (gh) { gh.visible = true; gh.position.set(drag.nx, 0.8 + 0.15 * Math.sin(performance.now() / 125), drag.nz); }
    else UN.put(drag.nx + 1, 0.05, drag.nz + 1, B - 2, 0.6, B - 2, c[0] * 0.35, c[1] * 0.35, c[2] * 0.35); }
  // поток этера к магам
  if (phase === "night" && shrineK && mages.some(m => m.E < m.max - 1)) for (const b of BLDS) { if (b.kind !== "shrine" || b.gone || !bWorks(b)) continue;
    const sx = b.x0 + b.size / 2, sz = b.z0 + b.size / 2;
    for (let j = 0; j < 10; j++) { const t = (time * 0.35 + j / 10) % 1, x = sx + (CX + 0.5 - sx) * t, z = sz + (CZ + 0.5 - sz) * t, y = 6 + (KEEP.h + 4) * t + Math.sin(t * Math.PI) * 10;
      gput(x, y, z, 5, 0.1, 0.32, 0.6); } }
  if (phase === "night") for (const b of BLDS) { if (!SUP[b.kind].men || b.gone || !b.gmax) continue;
    // бойцы гарнизона — полоска над зданием
    const k = b.ghp / b.gmax, w = b.size * 0.8, x0 = b.x0 + b.size * 0.1, z = b.z0 - 1, y = vTop(voxOf(b)) + 2;
    UN.put(x0, y, z, w, 0.5, 0.6, 0.12, 0.1, 0.1);
    if (k > 0) UN.put(x0, y + 0.05, z - 0.05, w * k, 0.55, 0.7, k > 0.5 ? 0.35 : 1, k > 0.5 ? 0.9 : 0.55, 0.3);
    if (b.healT > 0) { b.healT -= real;
      if (Math.random() < 0.3) gput(b.x0 + Math.random() * b.size, y - 2 + Math.random() * 3, b.z0 + Math.random() * b.size, 3, 0.15, 0.5, 0.15); } }
  /* костёр горит весь вечер и всю ночь (автор 10.12.2026: «чтобы костёр вечером и ночью всегда светил, а не только когда враги
     идут. Ночью карта очень тёмная — нельзя даже солдатами управлять»): ровное тёплое пламя с дрожью; сигнал — вспыхивает ярче */
  { const eve = phase === "night" || (phase === "day" && run && run.plan && partOfHour(run.plan.hours || 0) === DAY_PART_H.length - 1);
    if (eve) for (const b of BLDS) if (b.kind === "camp" && !b.gone && bWorks(b)) { const al = phase === "night" && b.alarmT > 0;
      const p = al ? 0.6 + 0.4 * Math.sin(time * 9) : 0.85 + 0.1 * Math.sin(time * 7.3 + b.x0) + 0.05 * Math.sin(time * 17.1 + b.z0);
      gput(b.x0 + 5.1, 7.5, b.z0 + 5.1, (al ? 26 : 20) * p, 0.9 * p, (al ? 0.35 : 0.42) * p, (al ? 0.08 : 0.12) * p); } }
  if (phase === "day") for (const b of BLDS) if (b.kind === "camp" && !b.gone && (tool === "camp" || popOf === b || (grab && grab.b === b))) { const held = grab && grab.b === b;
    ringAt((held ? grab.nx : b.x0) + 3, (held ? grab.nz : b.z0) + 3, campLight(b), [1, 0.75, 0.35]); }
  if (drag && drag.on && drag.k === "camp") ringAt(drag.nx + 3, drag.nz + 3, SUP.camp.light, drag.err ? [0.9, 0.3, 0.2] : [1, 0.75, 0.35]);
  for (const b of BLDS) { if (b.kind !== "tar" || b.gone || !(b.fireT > 0)) continue;
    const cx = b.x0 + b.size / 2, cz = b.z0 + b.size / 2, R = SUP.tar.tarR, k = Math.min(1, b.fireT / 1.5);
    // синий огонь
    for (let j = 0; j < 140; j++) { const a = Math.random() * 2 * Math.PI, r = Math.sqrt(Math.random()) * R, x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r, h = (0.6 + Math.random() * 2.6) * k, c = [[0.45, 0.75, 1], [0.2, 0.5, 1], [0.75, 0.92, 1], [0.3, 0.35, 0.95]][(Math.random() * 4) | 0];
      UN.put(x - 0.4, 0, z - 0.4, 0.8, h, 0.8, ...c); }
    for (let j = 0; j < 6; j++) { const a = j / 6 * 2 * Math.PI + time, r = R * 0.6;
      gput(cx + Math.cos(a) * r, 2, cz + Math.sin(a) * r, 14 * k, 0.08 * k, 0.2 * k, 0.6 * k); } }
  if (phase === "day") for (const b of BLDS) if (b.kind === "tar" && !b.gone && ((tool === "tar") || popOf === b || (grab && grab.b === b))) { const held = grab && grab.b === b;
    ringAt((held ? grab.nx : b.x0) + b.size / 2, (held ? grab.nz : b.z0) + b.size / 2, SUP.tar.tarR, [0.35, 0.6, 1]); }
  if (phase === "day") for (const b of BLDS) if (b.kind === "trophy" && !b.gone && (tool === "trophy" || popOf === b || (grab && grab.b === b))) { const held = grab && grab.b === b;
    ringAt((held ? grab.nx : b.x0) + b.size / 2, (held ? grab.nz : b.z0) + b.size / 2, SUP.trophy.reach, [0.85, 0.75, 0.55]); }
  if (drag && drag.on && drag.k === "trophy") ringAt(drag.nx + 5, drag.nz + 5, SUP.trophy.reach, drag.err ? [0.9, 0.3, 0.2] : [0.85, 0.75, 0.55]);
  /* круг выработки каменоломни и рудника (автор 10.12.2026: «сразу показывать радиус захвата ресурсов»): пока несут из листа,
     переносят, держат в руке или открыто окно; есть в круге скала (у рудника — жила) — серый (рыжий), нет — красный */
  { const mineRing = (k, x0, z0, B) => { const n = rockNear({ kind: k, x0, z0, size: B });
      ringAt(x0 + B / 2, z0 + B / 2, SUP[k].reach, !n ? [0.95, 0.3, 0.2] : k === "mine" ? [1, 0.55, 0.25] : [0.85, 0.85, 0.9]); };
    if (drag && drag.on && (drag.k === "quarry" || drag.k === "mine")) mineRing(drag.k, drag.nx, drag.nz, SUP[drag.k].size);
    if (phase === "day") for (const b of BLDS) if ((b.kind === "quarry" || b.kind === "mine") && !b.gone && (tool === b.kind || popOf === b || (grab && grab.b === b))) { const held = grab && grab.b === b;
      mineRing(b.kind, held ? grab.nx : b.x0, held ? grab.nz : b.z0, b.size); } }
  // круг охвата рынка, банка и полигона (06.12.2026): дома и казармы в нём — под их действием
  { const CIV = { market: [0.95, 0.75, 0.4], bank: [0.9, 0.62, 0.32], drill: [0.6, 0.9, 0.5], tavern: [0.95, 0.6, 0.45], smithy: [0.75, 0.75, 0.85] };
    if (phase === "day") for (const b of BLDS) if (CIV[b.kind] && !b.gone && (tool === b.kind || popOf === b || (grab && grab.b === b))) { const held = grab && grab.b === b;
      ringAt((held ? grab.nx : b.x0) + b.size / 2, (held ? grab.nz : b.z0) + b.size / 2, civR(b), CIV[b.kind]); }
    if (drag && drag.on && CIV[drag.k]) ringAt(drag.nx + SUP[drag.k].size / 2, drag.nz + SUP[drag.k].size / 2, SUP[drag.k].reach, drag.err ? [0.9, 0.3, 0.2] : CIV[drag.k]); }
  if (drag && drag.on && drag.k === "tar") ringAt(drag.nx + 3, drag.nz + 3, SUP.tar.tarR, drag.err ? [0.9, 0.3, 0.2] : [0.35, 0.6, 1]);
  if (grab) { const B = grab.b.size, c = grab.err ? [1, 0.25, 0.2] : [0.35, 1, 0.45];   // перенос: рамка нового места — зелёная или красная
    for (let k = 0; k < B; k++) for (const [x, z] of [[grab.nx + k, grab.nz], [grab.nx + k, grab.nz + B - 1], [grab.nx, grab.nz + k], [grab.nx + B - 1, grab.nz + k]]) UN.put(x + 0.1, 0.05, z + 0.1, 0.8, 0.3, 0.8, ...c); }
  formaDraw(time);   // свой круг: вода, лёд, смола, удары в полёте, прицел, путь орды
  // дым из труб построек (render/buildings.js)
  voxSmoke();
  UN.flush();
  for (const b of booms) { const k = b.t / b.T;
    gput(b.x, 1 + k * 3, b.z, (b.r * 2.4 + 6) * (1 + k * 0.6), (b.fire ? 0.9 : 0.5) * (1 - k), (b.fire ? 0.5 : 0.45) * (1 - k), (b.fire ? 0.15 : 0.4) * (1 - k));
    if (b.whirl) for (let j = 0; j < 10; j++) { const a = time * 9 + j * 0.628, rr = b.r * (0.4 + 0.06 * j);
      gput(b.x + Math.cos(a) * rr, 1 + j * 0.8, b.z + Math.sin(a) * rr, 4, 0.5 * (1 - k), 0.22 * (1 - k), 0.05 * (1 - k)); } }
  for (const m of [...mages, ward]) { if (!m.job) continue; gput(m.x, m === ward ? KEEP.h + 4 : KEEP.h + 8.5, m.z, 10, 0.12, 0.35, 0.5); }
  if (phase === "day") { const p = 0.6 + 0.4 * Math.sin(time * 4);   // днём — откуда придут: красные огни у края леса
    for (const sd of sides) { const [dx, dz] = SIDE_V[sd];
      gput(CX + 0.5 + dx * (GW / 2 - 34), MIST_Y + 4, CZ + 0.5 + dz * (GH / 2 - 34), 70, 0.7 * p, 0.08 * p, 0.1 * p); }
    for (const b of BLDS) { if (b.gone) continue; const S = SUP[b.kind];   // путь обоза — огоньками; отрезанная, разрушенная или голодная — красным
      if (!bStands(b) || (S.res && doorOf(b) < 0)) { gput(b.x0 + b.size / 2, 10, b.z0 + b.size / 2, 30, 0.6 * p, 0.05, 0.05); continue; }
      if (S.eats) { gput(b.x0 + b.size / 2, 1, b.z0 + b.size / 2, rangeOf(b) * 2.2, 0.05, 0.08, 0.12); continue; }   // дальность — слабым кругом
      let c = doorOf(b); if (!S.res) continue;
      for (let s = 0; s < 400 && CD[c] > 0; s++) { let best = CD[c], nb = c;
        for (let q = 0; q < 8; q++) { const t = c + NBZ[q] * GW + NBX[q]; if (CD[t] < best) { best = CD[t]; nb = t; } }
        if (nb === c) break; c = nb; if (s % 7 === 0) gput(c % GW + 0.5, 1.2, ((c / GW) | 0) + 0.5, 4, 0.5, 0.36, 0.12); } }
    if (stroke && stroke.at) gput(stroke.at[0], 2, stroke.at[1], stroke.tool === "wall" ? 10 : stroke.r * 3, ...(stroke.tool === "erase" ? [0.7, 0.15, 0.1] : stroke.tool === "up" ? [0.3, 0.45, 0.7] : [0.7, 0.5, 0.2])); }
  voxBuildings(real); SQ.draw(real, time); distDraw(real); areaDraw(); storeTick(); if (popOf) popPos();
  gGeo.setDrawRange(0, gn);
  for (const a of ["position", "aColor", "aSize"]) { const at = gGeo.getAttribute(a);
    at.clearUpdateRanges();
    at.addUpdateRange(0, Math.max(1, gn * at.itemSize));
    at.needsUpdate = true; }
  for (const m of mages) figurePose(m.obj, m.job, real); figurePose(wardObj, ward && ward.job, real);
  /* «Свой круг» — над магом его собранный круг из Конструктора вместо простого кольца (ui/forma-krug.js, 07.12.2026) */
  for (const m of mages) { m.obj.ring.visible = !!m.job && !krugMage(m, time);
    if (m.job) { const k = 1 - m.busy / m.dur; m.obj.ring.scale.setScalar(0.4 + 0.6 * k); m.obj.ring.rotation.y = time * 2; } }
  wardRing.material.opacity = ward.job ? 0.9 : ward.E >= WARD_SP.cost ? 0.35 : 0.08;
  if ((lightT += real) > 0.3) { lightT = 0;   // свет от огня: три точки на случайных очагах
    for (let j = 0; j < 3; j++) { const l = fireL[j];
      // проба «пожар»: свет — и от горящих построек
      if (BURNS.length && (j === 0 || fireList.length <= 20)) { const b = BURNS[(Math.random() * BURNS.length) | 0];
        l.position.set(b.x0 + b.size / 2, 6, b.z0 + b.size / 2); l.userData.on = b.ext > 0 ? 0.08 : 0.25; }
      else if (fireList.length > 20) { const c = fireList[(Math.random() * fireList.length) | 0];
        l.position.set(c % GW, 4, (c / GW) | 0);
        l.userData.on = Math.min(1, fireList.length / 300); } else l.userData.on = 0; } }
  for (const l of fireL) l.intensity = 1600 * (l.userData.on || 0) * (0.85 + Math.random() * 0.3);
  perf.fill = perf.fill * 0.9 + (performance.now() - t0) * 0.1;
  edgeMist.material.uniforms.uT.value = reduce ? 0 : performance.now() / 1000;
  terrainLod(); treesFrame(real);
  renderer.render(scene, cam);
}

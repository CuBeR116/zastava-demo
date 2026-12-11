"use strict";
/* Поля пути: орда к крепости (обычная и загонная), приманка, обозы и склады; пересчёт по кадрам. */

const NBX = [1, -1, 0, 0, 1, 1, -1, -1], NBZ = [0, 0, 1, -1, 1, -1, 1, -1], NBW = [10, 10, 10, 10, 14, 14, 14, 14], RX = new Int8Array(NC), RZ = new Int8Array(NC);
/* Очереди поля пути: у пересчёта по кадрам (startJob, D2) — свои (10.12.2026, зависание: «пока улучшал домики жителей»).
   Были общие: задание ночи или каменоломни шло по кадрам, а мгновенный пересчёт между кадрами (стройка, улучшение)
   опустошал его очереди — задание при следующем шаге крутилось без конца (pend > 0, а очереди пусты). */
const BKT_SYNC = Array.from({ length: BK }, () => []), BKT_JOB = Array.from({ length: BK }, () => []);

/* Разлив по клеткам — общий для обоза, складов, приманки, секторов и дорог (06.12.2026; было пять копий).
   Дейкстра с целыми ценами: очередь — корзины по расстоянию (Q[d % NQ]), клетки — по 8 соседям, угол срезать можно,
   только если обе боковые клетки проходимы.
     D     — расстояния; заранее залить «бесконечностью» (её же тип: Int32 — 0x3fffffff, Uint16 — 65535);
     from  — стартовые клетки (им ставится 0);
     W     — вес клетки, байт: 0 — нельзя, 1 — вдвое дешевле (дорога), 2 — обычно, 4 — вдвое дороже (лес).
             Шаг в клетку t стоит NBW[k] × W[t] / 2 (NBW: 10 прямо, 14 вкось). Вес — массивом, а не функцией: так
             в 3 раза быстрее (проверено: 12 мс против 36 на поле обоза 1024 × 1024), а обоз пересчитывают при каждой стройке;
     opt.max     — дальше этого расстояния не идти;
     opt.stop(c) — остановиться на клетке: вернётся её номер (дорога нашла цель);
     opt.seen(t, c) — t впервые или короче достигнута из c (до записи D[t]): номер сектора, откуда пришли.
   Возвращает клетку остановки или -1. Путь орды (flowGen) — свой цикл: у него цена стен сверху и счёт по кадрам. */
const SPREAD_Q = Array.from({ length: 64 }, () => []);
const SPW = new Uint8Array(NC);   // общий массив весов: каждый, кто зовёт spread, заполняет его перед вызовом
function spread(D, from, W, opt = {}) {
  const max = opt.max ?? Infinity, stop = opt.stop, seen = opt.seen, Q = SPREAD_Q, NQ = Q.length;
  for (const q of Q) q.length = 0;
  let pend = 0;
  for (const c of from) { D[c] = 0; Q[0].push(c); pend++; }
  for (let cur = 0; pend > 0; cur++) {
    const q = Q[cur % NQ];
    while (q.length) {
      const c = q.pop(); pend--;
      if (D[c] !== cur) continue;   // клетка уже нашлась короче — старая запись в корзине
      if (stop && stop(c)) return c;
      for (let k = 0; k < 8; k++) {
        const dx = NBX[k], dz = NBZ[k], t = c + dz * GW + dx, w = W[t];
        if (!w) continue;
        if (k > 3 && (!W[c + dx] || !W[c + dz * GW])) continue;   // вкось — не срезая угол
        const nd = cur + ((NBW[k] * w) >> 1);
        if (nd > max || nd >= D[t]) continue;
        if (seen) seen(t, c);
        D[t] = nd; Q[nd % NQ].push(t); pend++;
      }
    }
  }
  return -1;
}
/* Стартовые клетки у стен постройки: соседние по сторонам, не занятые постройкой и проходимые. */
function besideOf(b, ok) {
  const out = [];
  for (const c of b.cells) for (let k = 0; k < 4; k++) { const t = c + NBZ[k] * GW + NBX[k]; if (!BID[t] && ok(t)) out.push(t); }
  return out;
}
/* Стартовые клетки вокруг крепости: кольцо в клетку за её стеной. */
function aroundKeep(ok) {
  const out = [];
  for (let z = CZ - KEEP.r - 1; z <= CZ + KEEP.r + 1; z++) for (let x = CX - KEEP.r - 1; x <= CX + KEEP.r + 1; x++) {
    const c = z * GW + x; if (ok(c) && !inKeep(x, z)) out.push(c); }
  return out;
}
// путь к крепости; уступает кадру (yield) каждые ~8 тыс. шагов; лес — вдвое дороже; стены — проходимы, но дорого: обойти, если обход короче
function* flowGen(D, FX, FZ, COST, first) {
  const INF = 0x3fffffff; D.fill(INF); let pend = 0, ops = 0;
  const BKT = D === D2 ? BKT_JOB : BKT_SYNC;
  for (const q of BKT) q.length = 0;
  for (let z = CZ - KEEP.r - 1; z <= CZ + KEEP.r + 1; z++) for (let x = CX - KEEP.r - 1; x <= CX + KEEP.r + 1; x++) { const c = z * GW + x;
    if (PASS[c] && !inKeep(x, z)) { D[c] = 0; BKT[0].push(c); pend++; } }
  // страховка: круг по всем очередям без единой клетки при pend > 0 — счёт сбит; выходим, а не крутимся (и в журнал)
  for (let cur = 0, idle = 0; pend > 0; cur++) { const q = BKT[cur % BK];
    if (!q.length) { if (++idle > BK) { if (typeof logErr === "function") logErr("path", "поле пути: очереди пусты при pend " + pend); break; } continue; } idle = 0;
    while (q.length) { const c = q.pop(); pend--; if (D[c] !== cur) continue; if (++ops % 8192 === 0) yield;
      for (let k = 0; k < 8; k++) { const dx = NBX[k], dz = NBZ[k], t = c + dz * GW + dx; if (!PASS[t] || FOR[t]) continue;   // лес — не путь (06.12.2026)
        if (k > 3 && (!PASS[c + dx] || FOR[c + dx] || PCOST[c + dx] || !PASS[c + dz * GW] || FOR[c + dz * GW] || PCOST[c + dz * GW])) continue;   // без срезов углов мимо стен, скал и леса
        // свой круг: подъём (насыпь, край ямы) дороже — орда ищет кратчайший путь по длине и подъёму (sim/forma.js)
        const nd = cur + NBW[k] + COST[t] + (FGOF ? fClimbCost(c, t) : 0); if (nd < D[t]) { D[t] = nd; BKT[nd % BK].push(t); pend++; } } } }
  yield; if (first) pruneSealed();
  for (let z = 1; z < GH - 1; z++) { if (z % 48 === 0) yield;
    for (let x = 1; x < GW - 1; x++) { const c = z * GW + x; RX[c] = RZ[c] = 0; if (!PASS[c]) continue;
    let best = D[c], bx = 0, bz = 0;
    for (let k = 0; k < 8; k++) { const dx = NBX[k], dz = NBZ[k], t = c + dz * GW + dx; if (!PASS[t] || D[t] >= best) continue;
      if (k > 3 && (!PASS[c + dx] || PCOST[c + dx] || !PASS[c + dz * GW] || PCOST[c + dz * GW])) continue; best = D[t]; bx = dx; bz = dz; }
    if (!bx && !bz && D[c] === 0) { bx = Math.sign(CX - x); bz = Math.sign(CZ - z); }   // у стен крепости — прямо к ней
    const l = Math.hypot(bx, bz) || 1; RX[c] = Math.round(127 * bx / l); RZ[c] = Math.round(127 * bz / l); } }
  for (let z = 1; z < GH - 1; z++) { if (z % 48 === 0) yield;
    for (let x = 1; x < GW - 1; x++) { const c = z * GW + x; if (!PASS[c]) { FX[c] = FZ[c] = 0; continue; }
    let sx = 0, sz = 0;
    for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) { const t = c + dz * GW + dx; if (PASS[t]) { sx += RX[t]; sz += RZ[t]; } }
    const l = Math.hypot(sx, sz) || 1, ux = sx / l, uz = sz / l;   // RX — в долях 127, поэтому и порог ×127
    if (l < 1.5 * 127 || !PASS[(z + Math.round(uz * 1.4)) * GW + x + Math.round(ux * 1.4)]) { FX[c] = RX[c];
      FZ[c] = RZ[c]; } else { FX[c] = Math.round(ux * 127);
      FZ[c] = Math.round(uz * 127); } } }
}
/* Твари не ходят сквозь лес (автор 06.12.2026: «игрок вырубает лес и тем самым сам открывает проходы»): путь орды — только
   по открытой земле; луг за лесом без прохода — тварям недоступен, пока его не прорубят. Наглухо отрезанное (скалами,
   ямами) — закрываем, как раньше, но считаем по земле вместе с лесом: иначе лес и луга за ним стали бы «непроходимыми» и
   для стройки. */
function pruneSealed() {
  const R = new Uint8Array(NC), st = [];
  for (let z = CZ - KEEP.r - 1; z <= CZ + KEEP.r + 1; z++) for (let x = CX - KEEP.r - 1; x <= CX + KEEP.r + 1; x++) { const c = z * GW + x;
    if (PASS[c] && !inKeep(x, z)) { R[c] = 1; st.push(c); } }
  while (st.length) { const c = st.pop(); for (let k = 0; k < 4; k++) { const t = c + NBZ[k] * GW + NBX[k]; if (!R[t] && PASS[t]) { R[t] = 1; st.push(t); } } }
  for (let c = 0; c < NC; c++) if (PASS[c] && !R[c]) PASS[c] = 0;
}
const reachable = c => DIST[c] < 0x3fffffff;   // твари дойдут отсюда до крепости
function flowField(D, FX, FZ, COST, first) { const g = flowGen(D, FX, FZ, COST, first); while (!g.next().done); }
let bigDirty = false, terrainDirty = false;
/* Ночью стены ломаются: путь пересчитывается целиком, но по кадрам (~5 мс на кадр) в запасных массивах; готово — подмена.
   Первая брешь в замкнутом кольце укорачивает путь почти всему полю — частичный пересчёт тут не помогает (проверено:
   192 тыс. клеток, 172 мс). Пока задание идёт, твари идут прежним путём — это доли секунды. Днём стройка считает сразу. */
const D2 = new Int32Array(NC), FX2 = new Int8Array(NC), FZ2 = new Int8Array(NC);
let job = null, jobAgain = false;
function startJob() { if (job) { jobAgain = true; return; } job = { big: false, t0: performance.now(), gen: flowGen(D2, FX2, FZ2, PCOST, false) }; }
function runJob(budget) { if (!job) return; const t0 = performance.now();
  while (performance.now() - t0 < budget) { if (!job.gen.next().done) continue;
    if (!job.big) { DIST.set(D2);
      FLX.set(FX2);
      FLZ.set(FZ2);
      computeLure();
      job = { big: true, t0: job.t0, gen: flowGen(D2, FX2, FZ2, WCOST, false) };
      continue; }
    FLXB.set(FX2); FLZB.set(FZ2); perf.job = performance.now() - job.t0; job = null; bigDirty = false;
    if (jobAgain) { jobAgain = false; startJob(); } return; } }
// мгновенный пересчёт посреди задания по кадрам: задание считает по старой земле — после него ещё одно (startJob)
function computeFlow(first) { const t0 = performance.now(); if (job) jobAgain = true;
  flowField(DIST, FLX, FLZ, PCOST, first);
  computeLure();
  computeCart();
  perf.flow = performance.now() - t0;
  bigDirty = true; }
/* Приманка: расстояние до живой клетки постройки — не дальше LURE_R, сквозь стены не идёт. LD = 65535 — приманки нет. */
const LD = new Uint16Array(NC), LFX = new Int8Array(NC), LFZ = new Int8Array(NC), LINF = 65535;
const lureOk = c => PASS[c] && !PCOST[c] && !FOR[c];
function computeLure() {
  LD.fill(LINF);
  const from = [], touched = [];
  for (const b of BLDS) if (!b.gone && SUP[b.kind].lure && !b.closed /* закрытая на ночь — не тянет */) for (const c of b.cells) if (PALHP[c] > 0)
    for (let k = 0; k < 8; k++) { const t = c + NBZ[k] * GW + NBX[k];
      if (lureOk(t) && LD[t] !== 0) { LD[t] = 0;
        const l = Math.hypot(NBX[k], NBZ[k]);
        LFX[t] = Math.round(-127 * NBX[k] / l);
        LFZ[t] = Math.round(-127 * NBZ[k] / l);
        from.push(t);
        touched.push(t); } }
  for (let c = 0; c < NC; c++) SPW[c] = lureOk(c) ? 2 : 0;
  spread(LD, from, SPW, { max: LURE_R * 10, seen: t => { if (LD[t] === LINF) touched.push(t); } });
  for (const c of touched) { if (!LD[c]) continue;   // направление — к соседу ближе к постройке
    let best = LD[c], bx = 0, bz = 0;
    for (let k = 0; k < 8; k++) { const t = c + NBZ[k] * GW + NBX[k]; if (LD[t] < best) { best = LD[t]; bx = NBX[k]; bz = NBZ[k]; } }
    const l = Math.hypot(bx, bz) || 1; LFX[c] = Math.round(127 * bx / l); LFZ[c] = Math.round(127 * bz / l); }
}
/* Путь обоза: к крепости по открытой земле и дорогам, сквозь свои ворота; стены, лес, скалы и постройки — нет. */
const CINF = 65535, CD = new Uint16Array(NC);   // по 2 байта: дальше 6,5 тыс. клеток пути обоз не ездит
const cartOk = c => PASS[c] && !FOR[c] && (PALHP[c] <= 0 || PALT[c] === 1);
let cartVer = 0;   // меняется с каждым пересчётом поля обоза — жителям пора заново искать пути (sim/folk.js)
function computeCart() {
  cartVer++;
  for (let c = 0; c < NC; c++) SPW[c] = cartOk(c) ? (ROAD[c] ? 1 : 2) : 0;   // дорога — вдвое дешевле: обоз её выбирает
  CD.fill(CINF); spread(CD, aroundKeep(cartOk), SPW);
  for (const b of BLDS) {
    if (b.gone && b.sd) b.sd = null;   // разбитый склад — его поле (2 МБ) отпустить
    if (b.kind !== "store" || b.gone) continue;
    const F = b.sd || (b.sd = new Uint16Array(NC));   // поле пути к складу — от клеток у его стен
    F.fill(CINF); spread(F, besideOf(b, cartOk), SPW);
  }
}
function doorOf(b) { let best = -1, bd = CINF;   // откуда выходит обоз: соседняя с постройкой клетка, ближайшая к крепости или складу по пути обоза
  const F = [CD, ...BLDS.filter(s => s.kind === "store" && !s.gone && s.sd && s !== b).map(s => s.sd)];
  for (const c of b.cells) for (let k = 0; k < 4; k++) { const t = c + NBZ[k] * GW + NBX[k];
    if (BID[t]) continue;
    let d = CINF;
    for (const f of F) if (f[t] < d) d = f[t];
    if (d >= bd) continue;
    bd = d;
    best = t; }
  return bd < CINF ? best : -1; }
function computeBig() { const t0 = performance.now();
  flowField(scrI(0, 0), FLXB, FLZB, WCOST, false);
  perf.flowB = performance.now() - t0;
  bigDirty = false; }

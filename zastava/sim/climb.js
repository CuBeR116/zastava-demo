"use strict";
/* Перелезание: высота стен, ступени, куча тел. */

/* Перелезание (автор 04.12.2026: «чтобы орда могла друг на друга залезать и через стены проходить… не разрешать стены, а
   перелезать + ломать»; «потом игроку дадим прокачивать высоту стен — и орда в 100 000 будет лезть»). Куча — из тел: мелкая,
   упёршись в стену, грызёт или ложится в кучу (CLIMB.join в секунду) — выбывает из орды, клетка перед стеной поднимается на
   CLIMB.body; куча расползается конусом (склон не круче CLIMB.slope на клетку). Куча у стены достала до верха — мелкие лезут
   по ней, ползут поверху (CLIMB.slow) и спрыгивают внутрь. Загонные не лезут — ломают. Куча горит: тела — топливо, огонь
   сжигает её (CLIMB.burn в секунду). Так высота стены — это сколько тел надо положить: частокол — десятки, 10 м — около
   10 тысяч, 20 м — порядка 100 тысяч (конус у ровной стены; в узком ущелье — меньше, склоны держат кучу).
   Высота (автор 04.12.2026: «высоту сделаем прокачиваемой, до 10–20 метров… не просто высокая стена, а ступенчатая»,
   рисунок — отвес снаружи, уступы внутрь): толстая каменная стена поднимается кнопкой «Выше» по HEIGHT_M; внешний слой —
   полная высота, следующие внутрь — STEP_K (уступы); на каждом уступе зубцы. Числа — ПРЕДЛОЖЕНО, подбирать на ночах. */
const CLIMB = { join: 0.25, body: 0.8, slope: 2.5, burn: 4, slow: 0.4 }, WALL_HT = [0, 5.6, 6.6, 7.6, 8.2], GATE_HT = 6.8; let WALL_HK = 1;
/* Потолок — 10 м, и толщина растёт с высотой (автор 04.12.2026: «срежем до 10 метров, но ширину стены увеличь тоже, чтобы было
   видно, что материал выдержит такую высоту»): толщина — около четверти высоты (WALL_T): 3 м — 4 слоя (0,8 м), 5 м — 6,
   8 м — 10, 10 м — 13 (2,6 м). «Выше» сама наращивает слои внутрь, к крепости, и берёт за них, как за стену того же уровня
   плюс подъём; упёрлись в постройку, скалу или край зоны — дальше не наращивает. Уступы — три ступени по всей толщине. */
const HEIGHT_M = [0, 3, 5, 8, 10], RAISE_STONE = [0, 0.5, 0.5, 1, 1],   // за клетку: толщина и так множит цену (10 м — 13 слоёв)
  STEP_K = [1, 0.62, 0.3];
const WALL_T = h => Math.max(2, Math.round(HEIGHT_M[h] * CM / 4));
const PHL = new Uint8Array(NC), PLAY = new Uint8Array(NC);   // уровень высоты клетки стены; слой от внешней стороны (0 — внешний)
// недостроенная стена (PRISE, sim/crews.js) — ниже: доля высоты
const wallFace = c => (PALT[c] ? GATE_HT : PHL[c] ? HEIGHT_M[PHL[c]] * CM : WALL_HT[PTIER[c] || 1]) * (PRISE[c] || 1);
const wallHt = c => wallFace(c) * (PHL[c] ? STEP_K[Math.min(2, Math.floor(PLAY[c] * 3 / WALL_T(PHL[c])))] : 1) * WALL_HK;
/* Слой толстой стены от внешней стороны: внешняя — где открытая соседняя клетка дальше от крепости. */
function wallLayers() { const q = [];
  for (const c of PALS) { if (!(PALHP[c] > 0) || PALT[c] || !PWIDE[c]) continue;
    PLAY[c] = 9;
    const x = c % GW, z = (c / GW) | 0, r = Math.hypot(x - CX, z - CZ);
    for (let k = 0; k < 4; k++) { const t = c + NBZ[k] * GW + NBX[k]; if (PALHP[t] > 0 && PALT[t] !== 2) continue;
      if (Math.hypot(x + NBX[k] - CX, z + NBZ[k] - CZ) > r) { PLAY[c] = 0; q.push(c); break; } } }
  for (let h = 0; h < q.length; h++) { const c = q[h];
    for (let k = 0; k < 4; k++) { const t = c + NBZ[k] * GW + NBX[k]; if (PLAY[t] === 9) { PLAY[t] = PLAY[c] + 1; q.push(t); } } }
  for (const c of PALS) if (PLAY[c] === 9) PLAY[c] = 0; }
const HEAP = new Float32Array(NC), INHEAP = new Uint8Array(NC); let heapL = [], heapAcc = 0, climbed = 0, climbSaid = -1;
function heapAdd(c) { HEAP[c] += CLIMB.body; if (!INHEAP[c]) { INHEAP[c] = 1; heapL.push(c); } }
function heapTick(dt) { const add = [];
  for (let pass = 0; pass < 2; pass++) for (const c of pass ? heapL.concat(add) : heapL) {
    if (!pass) { if (FIRE[c] > 0) HEAP[c] = Math.max(0, HEAP[c] - CLIMB.burn * dt); else if (HEAP[c] > 2) { FUEL[c] = Math.max(FUEL[c], 150);
        BURNT[c] = 0; } }   // тела — топливо
    for (let k = 0; k < 4; k++) { const t = c + NBZ[k] * GW + NBX[k];
      if (!PASS[t] || PALHP[t] > 0) continue;
      const d = HEAP[c] - HEAP[t] - CLIMB.slope;
      if (d <= 0) continue;
      const m = d / 3; HEAP[c] -= m; HEAP[t] += m; if (!INHEAP[t]) { INHEAP[t] = 1; add.push(t); } } }
  heapL = heapL.concat(add).filter(c => { if (HEAP[c] > 0.05) return true; HEAP[c] = 0; INHEAP[c] = 0; return false; }); }

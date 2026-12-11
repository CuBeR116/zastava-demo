"use strict";
/* Дороги к аванпостам, вырубка леса. */

/* ---------- частокол ---------- */
const okPal = c => c >= 0 && c < NC && PASS[c] && !BID[c];   // в лесу — можно: под бревно рубят просеку (иначе лесопилку на опушке не обнести)
/* ===================== ДОРОГИ =====================
   Решено автором 05.12.2026 («дороги между аванпостами будут тянуться, по ним обозы будут ходить; дороги до складов и зданий
   пока не надо — просто дороги между аванпостами и главной крепостью»). Поставили аванпост — от его стен до ближайшей
   дороги или до крепости прокладывается дорога (ROAD, шириной ROADS.w) — там, где проедет обоз: открытая земля и свои
   ворота, не сквозь лес, скалы и стену. Так из аванпостов растёт сеть. Путь обоза по дороге — вдвое дешевле (обозы её
   выбирают), едут по ней в ROADS.speed раза быстрее. Стену поперёк дороги ставят воротами (как было). Нет пути — дороги нет,
   подсказка. Дороги — в сохранении (run.roads). Числа — ПРЕДЛОЖЕНО. */
const ROADS = { speed: 1.6 };
/* что было под дорогой (цвет земли, трава, топливо) — вернуть, когда дорогу убирают (roadsRedo) */
const ROAD_WAS = new Map();
function roadCell(c, quiet) { if (ROAD[c]) return;
  { const o = fo(c), k = TUFT[c] >= 0 ? TUFT[c] * 3 : -1;
    ROAD_WAS.set(c, [floorData[o], floorData[o + 1], floorData[o + 2], FUEL0[c], k < 0 ? 0 : GR.S[k], k < 0 ? 0 : GR.S[k + 1], k < 0 ? 0 : GR.S[k + 2]]); }
  ROAD[c] = 1; FUEL0[c] = FUEL[c] = 0;
  if (!quiet) (run.roads || (run.roads = [])).push(c);
  const n = hash(c % GW, (c / GW) | 0, 41) - 0.5; tint(c, [128 + 22 * n, 106 + 16 * n, 80 + 8 * n], 0.85);
  if (TUFT[c] >= 0) { const k = TUFT[c] * 3; GR.S[k] = GR.S[k + 1] = GR.S[k + 2] = 0; grassDirty = true; } }   // трава под дорогой — вытоптана
// quiet — без звука и подсказок: сеть перекладывают заново (roadsRedo)
function roadFor(b, quiet) {
  computeCart();
  const P = scrI(1, -1);   // откуда пришли — по нему назад, от цели к аванпосту
  for (let c = 0; c < NC; c++) SPW[c] = cartOk(c) && !BID[c] ? 2 : 0;   // дорогу ищем кратчайшую, сквозь постройки — нет
  const hit = spread(scrI(0, 0x3fffffff), besideOf(b, cartOk), SPW, { stop: c => ROAD[c] === 1 || CD[c] === 0, seen: (t, c) => { P[t] = c; } });
  if (hit < 0) { if (quiet) return 0;
    hint("<b>Дороги к аванпосту нет:</b> обозу не проехать — путь закрыт стеной без ворот, лесом или скалами. Поставьте ворота («Ворота»).");
    return 0; }
  let len = 0; for (let c = hit; c >= 0; c = P[c]) { len++; roadCell(c);
    for (let k = 0; k < 8; k++) { const t = c + NBZ[k] * GW + NBX[k]; if (!BID[t] && cartOk(t)) roadCell(t); } }   // шириной в три клетки (0,6 м)
  computeCart();
  if (quiet) return len;
  SND.play("place_base");
  setTimeout(() => hint(`<b>Дорога к аванпосту проложена:</b> ${fmt1(len / CM)} м. По дороге обозы едут быстрее.`), 50);
  return len; }
/* Сеть дорог заново (автор 09.12.2026: «когда перемещаю аванпост, дороги не перестраиваются»): аванпост перенесли или
   снесли — проложенные игроком дороги (run.roads) убираются, земля под ними возвращается, и от каждого стоящего аванпоста
   дорога тянется снова, ближние к крепости первыми (сеть растёт от крепости). Дороги самой карты не трогаются. */
function roadsRedo() { if (!run) return;
  for (const c of run.roads || []) { const w = ROAD_WAS.get(c); ROAD[c] = 0; if (!w) continue;
    const o = fo(c); floorData[o] = w[0]; floorData[o + 1] = w[1]; floorData[o + 2] = w[2];
    FUEL0[c] = w[3]; FUEL[c] = BURNT[c] ? 0 : w[3];
    if (TUFT[c] >= 0) { const k = TUFT[c] * 3; GR.S[k] = w[4]; GR.S[k + 1] = w[5]; GR.S[k + 2] = w[6]; grassDirty = true; }
    ROAD_WAS.delete(c); }
  run.roads = []; floorDirty = true;
  const d2 = b => (b.x0 + b.size / 2 - CX) ** 2 + (b.z0 + b.size / 2 - CZ) ** 2;
  const posts = BLDS.filter(b => b.kind === "outpost" && !b.gone).sort((a, b) => d2(a) - d2(b));
  let cut = 0; for (const b of posts) if (!roadFor(b, true)) cut++;
  computeCart();
  if (cut) hint("<b>Дороги к аванпосту нет:</b> обозу не проехать — путь закрыт стеной без ворот, лесом или скалами. Поставьте ворота («Ворота»)."); }
// run.cut — вырубка для сохранения; вырубка: пни и щепа; дерево блока — в другую клетку леса или пень (render/trees.js)
function clearForest(c) { if (FOR[c] && run) (run.cut || (run.cut = [])).push(c);
  FOR[c] = 0;
  CAN[c] = 0;
  KT[c] = 0;
  FUEL0[c] = FUEL[c] = 0;
  treeGone(c, 6);
  shBroke.push(c);
  tint(c, [74, 60, 44], 0.7); }
/* Лес сгорел (07.12.2026): клетка — гарь, проходима; дерево блока — обгорелый обломок. Лишает игрока дерева: лесопилка
   рубит только живой лес. run.burnt — для сохранения. Путь орды пересчитывается (ночью — по кадрам). */
function burnForest(c, quiet) { if (!FOR[c]) return;
  if (!quiet && run) (run.burnt || (run.burnt = [])).push(c);
  FOR[c] = 0;
  CAN[c] = 0;
  KT[c] = 0;
  treeGone(c, 4);
  shBroke.push(c);
  flowDirty = true;
  tint(c, [26, 21, 22], 0.85); }
/* Камень кончается (автор 06.12.2026: «сможем сделать, что камень пропадает, когда его добывают?»): каменоломня за обоз
   выбирает SUP.quarry.mine клеток скалы в радиусе reach, ближние первыми; скала становится проходимой землёй (щебень) —
   орде и обозам путь пересчитывается, тень и рельеф — на месте. Стены ущелий на краях карты (gorgeCell = 1) не трогаем:
   это узкие проходы обороны. run.mined — выработка для сохранения. Числа — ПРЕДЛОЖЕНО. */
let gorgeOf = null;   // ущелья этой карты — для проверки «стена ущелья»
function minable(c) { const x = c % GW, z = (c / GW) | 0;
  if (KT[c] !== 1 || x < 2 || z < 2 || x >= GW - 2 || z >= GH - 2) return false;
  if (!gorgeOf || gorgeOf.seed !== run.seed) gorgeOf = { seed: run.seed, g: edgeGorges(run.seed) };
  return gorgeCell(x, z, run.seed, gorgeOf.g) !== 1; }
/* добыча по виду: рудник — только жила (ORE), каменоломня — только простая скала (автор 10.12.2026: «свои камни» для рудника) */
const rockFor = kind => kind === "mine" ? c => minable(c) && ORE[c] === 1 : c => minable(c) && !ORE[c];
/* Рудные жилы (VEIN, data/balance.js): после секторов (нужны логова), до рельефа (цвет). Зерно — клетка скалы; жила растёт
   по соседним клеткам скалы ближе к зерну, до VEIN.n. */
function placeOre(seed) { ORE.fill(0); const R = rng(seed + 777), veins = [];
  const grow = c0 => { const q = [c0], seen = new Set([c0]), x0 = c0 % GW, z0 = (c0 / GW) | 0; let k = 0;
    while (q.length && k < VEIN.n) { const c = q.shift(); ORE[c] = 1; k++;
      for (let j = 0; j < 8; j++) { const t = c + NBZ[j] * GW + NBX[j]; if (seen.has(t)) continue; seen.add(t);
        if (KT[t] === 1 && minable(t) && Math.hypot(t % GW - x0, ((t / GW) | 0) - z0) <= VEIN.r) q.push(t); } }
    veins.push([x0, z0]); };
  const far = (x, z) => veins.every(([a, b]) => Math.hypot(a - x, b - z) >= VEIN.gap);
  // Б — у логов: ближайшая к логову скала в радиусе lairR
  const lairs = SECS.map((q, i) => [i, q]).filter(([i, q]) => i && q.area >= 200).sort((a, b) => a[1].d - b[1].d);
  lairs.forEach(([i, L], j) => { if (j % VEIN.lairEvery !== 1) return; let best = -1, bd = VEIN.lairR * VEIN.lairR;
    for (let z = L.z - VEIN.lairR; z <= L.z + VEIN.lairR; z++) for (let x = L.x - VEIN.lairR; x <= L.x + VEIN.lairR; x++) { const c = z * GW + x;
      if (c < 0 || c >= NC || KT[c] !== 1 || !minable(c)) continue; const d = (x - L.x) ** 2 + (z - L.z) ** 2; if (d < bd) { bd = d; best = c; } }
    if (best >= 0 && !ORE[best]) grow(best); });
  // А — на земле, подальше от крепости
  for (let t = 0, n = 0; t < 4000 && n < VEIN.open; t++) { const a = R() * 6.2832, r = VEIN.dMin + R() * (VEIN.dMax - VEIN.dMin), x = Math.round(CX + Math.cos(a) * r), z = Math.round(CZ + Math.sin(a) * r), c = z * GW + x;
    if (x < 2 || z < 2 || x >= GW - 2 || z >= GH - 2 || KT[c] !== 1 || ORE[c] || !minable(c) || !far(x, z)) continue; grow(c); n++; }
  return veins; }
function rockNear(b, take) { const ok = rockFor(b.kind); const cx = b.x0 + b.size / 2, cz = b.z0 + b.size / 2, R = (SUP[b.kind] && SUP[b.kind].reach) || SUP.quarry.reach, out = [];
  for (let z = Math.floor(cz - R); z <= cz + R; z++) for (let x = Math.floor(cx - R); x <= cx + R; x++) {
    if (x < 1 || z < 1 || x >= GW - 1 || z >= GH - 1) continue;
    const c = z * GW + x, d = (x + 0.5 - cx) ** 2 + (z + 0.5 - cz) ** 2; if (d <= R * R && ok(c)) out.push([d, c]); }
  if (take) { out.sort((a, b) => a[0] - b[0]); return out.slice(0, take).map(v => v[1]); } return out.length; }
function mineRock(c, quiet) {
  if (!quiet && run) (run.mined || (run.mined = [])).push(c);
  KT[c] = 0; PASS[c] = 1; HT[c] = 0; CAN[c] = 0; const ore = ORE[c]; ORE[c] = 0;
  terrainDirty = true; tMark(c); shBroke.push(c);
  tint(c, ore ? [120, 82, 62] : [128, 118, 104], 0.75); }   // щебень; от жилы — рыжий
/* Яма карты засыпана «Ровно» (автор 10.12.2026: «почему тут не могу дыру закрыть? Говорит — здесь и так ровно»): клетка
   ямы (KT 7, непроходима) становится землёй — проходимой и для стройки, и для тварей. Засыпанные — в сохранении (run.filled). */
function fillPit(c, quiet) { if (KT[c] !== 7) return false;
  if (!quiet && run) (run.filled || (run.filled = [])).push(c);
  KT[c] = 0; PASS[c] = 1; HT[c] = 0; CAN[c] = 0;
  { const o = fo(c); floorData[o + 3] = 255; floorDirty = true; }
  // рельеф перестроится сам (sim/forma.js: fTerr — не чаще раза в 0,4 с), а не только утром
  terrainDirty = true; tMark(c); shBroke.push(c); if (typeof fTerr !== "undefined") fTerr = true;
  tint(c, [92, 74, 56], 0.8); return true; }   // свежая насыпь
function mineAfter() { computeCart(); startJob(); shadowRepair(); }   // скалы ушли — путь обозам и орде заново (орде — по кадрам), тень — полосой
const bAlive = b => { let a = 0; for (const c of b.cells) if (PALHP[c] > 0) a++; return a; };
// меньше 60 % клеток — постройка разрушена
const bStands = b => bAlive(b) >= 0.6 * b.total;
/* Стройка — час игры (автор 09.12.2026: «пусть здания строятся 1 игровой час»): у новой постройки b.rise — доля готовности
   0…1 (поля нет — готова; растёт в riseStep, sim/build.js). Пока строится — стоит, но не работает: bWorks ложно. Там, где
   «не работает» значит «разрушена» (отчёты, звук развала, потери жителей), смотрят bStands. */
const bRising = b => b.rise !== undefined;
// работает: цела и достроена
const bWorks = b => bStands(b) && !bRising(b);
function forestNear(b, take) { const cx = b.x0 + b.size / 2, cz = b.z0 + b.size / 2, R = SUP.saw.reach, out = [];
  for (let z = Math.floor(cz - R); z <= cz + R; z++) for (let x = Math.floor(cx - R); x <= cx + R; x++) { if (x < 1 || z < 1 || x >= GW - 1 || z >= GH - 1) continue;
    const c = z * GW + x, d = (x + 0.5 - cx) ** 2 + (z + 0.5 - cz) ** 2; if (FOR[c] && PASS[c] && d <= R * R) out.push([d, c]); }
  if (take) { out.sort((a, b) => a[0] - b[0]); return out.slice(0, take).map(v => v[1]); } return out.length; }

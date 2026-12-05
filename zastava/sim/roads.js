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
function roadCell(c, quiet) { if (ROAD[c]) return; ROAD[c] = 1; FUEL0[c] = FUEL[c] = 0;
  if (!quiet) (run.roads || (run.roads = [])).push(c);
  const n = hash(c % GW, (c / GW) | 0, 41) - 0.5; tint(c, [128 + 22 * n, 106 + 16 * n, 80 + 8 * n], 0.85);
  if (TUFT[c] >= 0) { const k = TUFT[c] * 3; GR.S[k] = GR.S[k + 1] = GR.S[k + 2] = 0; grassDirty = true; } }   // трава под дорогой — вытоптана
function roadFor(b) {
  computeCart();
  const P = scrI(1, -1);   // откуда пришли — по нему назад, от цели к аванпосту
  for (let c = 0; c < NC; c++) SPW[c] = cartOk(c) && !BID[c] ? 2 : 0;   // дорогу ищем кратчайшую, сквозь постройки — нет
  const hit = spread(scrI(0, 0x3fffffff), besideOf(b, cartOk), SPW, { stop: c => ROAD[c] === 1 || CD[c] === 0, seen: (t, c) => { P[t] = c; } });
  if (hit < 0) { hint("<b>Дороги к аванпосту нет:</b> обозу не проехать — путь закрыт стеной без ворот, лесом или скалами. Поставьте ворота («Ворота»).");
    return 0; }
  let len = 0; for (let c = hit; c >= 0; c = P[c]) { len++; roadCell(c);
    for (let k = 0; k < 8; k++) { const t = c + NBZ[k] * GW + NBX[k]; if (!BID[t] && cartOk(t)) roadCell(t); } }   // шириной в три клетки (0,6 м)
  computeCart();
  SND.play("place_base");
  setTimeout(() => hint(`<b>Дорога к аванпосту проложена:</b> ${fmt1(len / CM)} м. По дороге обозы едут быстрее.`), 50);
  return len; }
function clearForest(c) { if (FOR[c] && run) (run.cut || (run.cut = [])).push(c);
  FOR[c] = 0;
  CAN[c] = 0;
  KT[c] = 0;
  terrainDirty = true;
  tMark(c);
  tint(c, [74, 60, 44], 0.7); }   // run.cut — вырубка для сохранения   // вырубка: пни и щепа
/* Камень кончается (автор 06.12.2026: «сможем сделать, что камень пропадает, когда его добывают?»): каменоломня за обоз
   выбирает SUP.quarry.mine клеток скалы в радиусе reach, ближние первыми; скала становится проходимой землёй (щебень) —
   орде и обозам путь пересчитывается, тень и рельеф — на месте. Стены ущелий на краях карты (gorgeCell = 1) не трогаем:
   это узкие проходы обороны. run.mined — выработка для сохранения. Числа — ПРЕДЛОЖЕНО. */
let gorgeOf = null;   // ущелья этой карты — для проверки «стена ущелья»
function minable(c) { const x = c % GW, z = (c / GW) | 0;
  if (KT[c] !== 1 || x < 2 || z < 2 || x >= GW - 2 || z >= GH - 2) return false;
  if (!gorgeOf || gorgeOf.seed !== run.seed) gorgeOf = { seed: run.seed, g: edgeGorges(run.seed) };
  return gorgeCell(x, z, run.seed, gorgeOf.g) !== 1; }
function rockNear(b, take) { const cx = b.x0 + b.size / 2, cz = b.z0 + b.size / 2, R = SUP.quarry.reach, out = [];
  for (let z = Math.floor(cz - R); z <= cz + R; z++) for (let x = Math.floor(cx - R); x <= cx + R; x++) {
    if (x < 1 || z < 1 || x >= GW - 1 || z >= GH - 1) continue;
    const c = z * GW + x, d = (x + 0.5 - cx) ** 2 + (z + 0.5 - cz) ** 2; if (d <= R * R && minable(c)) out.push([d, c]); }
  if (take) { out.sort((a, b) => a[0] - b[0]); return out.slice(0, take).map(v => v[1]); } return out.length; }
function mineRock(c, quiet) {
  if (!quiet && run) (run.mined || (run.mined = [])).push(c);
  KT[c] = 0; PASS[c] = 1; HT[c] = 0; CAN[c] = 0;
  terrainDirty = true; tMark(c); shBroke.push(c);
  tint(c, [128, 118, 104], 0.75); }   // щебень
function mineAfter() { computeCart(); startJob(); shadowRepair(); }   // скалы ушли — путь обозам и орде заново (орде — по кадрам), тень — полосой
const bAlive = b => { let a = 0; for (const c of b.cells) if (PALHP[c] > 0) a++; return a; };
const bWorks = b => bAlive(b) >= 0.6 * b.total;   // меньше 60 % клеток — постройка разрушена и не работает
function forestNear(b, take) { const cx = b.x0 + b.size / 2, cz = b.z0 + b.size / 2, R = SUP.saw.reach, out = [];
  for (let z = Math.floor(cz - R); z <= cz + R; z++) for (let x = Math.floor(cx - R); x <= cx + R; x++) { if (x < 1 || z < 1 || x >= GW - 1 || z >= GH - 1) continue;
    const c = z * GW + x, d = (x + 0.5 - cx) ** 2 + (z + 0.5 - cz) ** 2; if (FOR[c] && PASS[c] && d <= R * R) out.push([d, c]); }
  if (take) { out.sort((a, b) => a[0] - b[0]); return out.slice(0, take).map(v => v[1]); } return out.length; }

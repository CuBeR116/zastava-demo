"use strict";
/* Клетки поля: массивы по клетке (проход, высота, лес, стены, огонь…), общие временные буферы. */

// KT: 0 открытая земля, 1 скала, 2 лес (проходим, кроны сверху), 6 крепость, 7 яма (непроходима, под землю)
// ORE: 1 — клетка скалы — рудная жила (sim/roads.js, placeOre): её берёт только рудник, каменоломня — только простую скалу
const ORE = new Uint8Array(NC);
const PASS = new Uint8Array(NC), HT = new Uint8Array(NC), KT = new Uint8Array(NC), CAN = new Uint8Array(NC), FOR = new Uint8Array(NC), ROAD = new Uint8Array(NC);
const FUEL0 = new Uint8Array(NC), FUEL = new Uint8Array(NC), FIRE = new Float32Array(NC), BURNT = new Uint8Array(NC), PALHP = new Float32Array(NC), PALT = new Uint8Array(NC);
/* Направления пути — по байту на ось (−127…127 = −1…1), а не по 4: ужатие данных 05.12.2026; читать — ×I127. */
const I127 = 1 / 127;
const DIST = new Int32Array(NC), FLX = new Int8Array(NC), FLZ = new Int8Array(NC), FLOOR0 = new Uint8Array(NC * 4);
let SPAWN = [], DF, DR, sides = [];
const NB = [[1,0,10],[-1,0,10],[0,1,10],[0,-1,10],[1,1,14],[1,-1,14],[-1,1,14],[-1,-1,14]], BK = 2048;   // BK больше самого дорогого шага пути
const inKeep = (x, z) => Math.abs(x - CX) <= KEEP.r && Math.abs(z - CZ) <= KEEP.r;
const PTIER = new Uint8Array(NC);   // уровень стены в клетке (1–4); у ворот — 0
/* Толстая стена — настоящая стена (автор 04.12.2026, фото крепостной стены с ходом и зубцами: «стены сделать не столбами, а
   реальными стенами; если выбирают расширенный вариант — строится деревянная стена»): клетка, поставленная штрихом в 2–3 слоя,
   рисуется сплошным телом с ходом поверху, по открытому краю — зубцы через один (дерево — колья с заточкой и венцы; камень —
   кладка с зубцами). Одинарная — частокол, как была. Высота хода + зубец = высота стены для перелезания (wallHt). */
const PWIDE = new Uint8Array(NC);
const maxHp = c => PALT[c] === 2 ? bHp(BLDS[BID[c] - 1]) : PALT[c] ? GATEP.hp : TIERS[PTIER[c] || 1].hp;
const palCost = c => PALT[c] === 2 ? BCELL_COST : costOfHp(maxHp(c) / WALL_K);   // постройку орда обходит: грызёт, только если тянется к ней
/* Постройки снабжения: BID — номер постройки в клетке (с 1; остаётся и на разрушенной клетке, чтобы её можно было починить). */
const BID = new Uint16Array(NC), BLDS = [];
/* WCOST — для загонной: самая дорогая стена в 3 × 3 вокруг клетки (0 — тут проходит). Пересчитывается вокруг изменённой. */
/* PCOST — цена самой клетки для мелких (0 — стены нет). Обе таблицы готовы заранее: поиск пути их только читает. */
// расстояние «большого» пути не храним — нужны только направления
const PCOST = new Uint16Array(NC), WCOST = new Uint16Array(NC), FLXB = new Int8Array(NC), FLZB = new Int8Array(NC);

/* Временные массивы — общие (оптимизация 05.12.2026): прокладка дороги, сектора, размытие дорог раньше заводили по 4–8 МБ на
   каждый вызов, и куча росла до сборки мусора. Теперь — два буфера на всю игру, по очереди; вид (Int32 / Float32) — тот, что нужен. */
// третий — пятно толпы
const SCRB = [new ArrayBuffer(NC * 4), new ArrayBuffer(NC * 4), new ArrayBuffer(NC * 4)], SCRF = SCRB.map(b => new Float32Array(b));
const scrI = (i, v) => new Int32Array(SCRB[i]).fill(v), scrF = (i, v) => new Float32Array(SCRB[i]).fill(v);
function chamfer(src) {
  const d = new Float32Array(NC); for (let c = 0; c < NC; c++) d[c] = src(c) ? 0 : 99;
  for (let z = 1; z < GH; z++) for (let x = 1; x < GW - 1; x++) { const c = z * GW + x;
    if (d[c]) d[c] = Math.min(d[c], d[c - 1] + 1, d[c - GW] + 1, d[c - GW - 1] + 1.41, d[c - GW + 1] + 1.41); }
  for (let z = GH - 2; z >= 0; z--) for (let x = GW - 2; x > 0; x--) { const c = z * GW + x;
    if (d[c]) d[c] = Math.min(d[c], d[c + 1] + 1, d[c + GW] + 1, d[c + GW + 1] + 1.41, d[c + GW - 1] + 1.41); }
  return d;
}

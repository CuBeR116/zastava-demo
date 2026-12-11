"use strict";
/* Состояние партии: забег (run), фаза, твари (X, Z, HP…), огонь, снаряды — общее для всех частей. */

/* ===================== ЗАБЕГ И НОЧЬ ===================== */
let run, phase = "day", dayLeft = 0, N = 0, n = 0, pending = 0, spawnAcc = 0, X, Z, HP, SPD, KIND, BRN, SRC, ROT;
// свой круг (sim/forma.js): заморожена (с), оглушена (с), тащит ладонь (номер удара), задета катком (номер), плывёт, мокрая (с),
// в смоле (с), скользит по льду (скорость по осям, клеток в секунду; NaN — упёрлась, идёт шагом)
let FRZ, STN, CAR, HIT, SW, WET, TARD, SLX, SLZ;
/* круги днём (автор 08.12.2026: «кнопку, чтобы и днём можно было заклинание пустить»): круг в руке — касание поля бьёт
   (ui/tools.js, sim/mages.js) */
let dayCast = false;
// «Ровно» на «в дело» (автор 09.12.2026): выбран жетон выравнивания, а не круг из руки
let dayLevel = false;
/* Только для картинки (render/draw.js): где тварь нарисована (сглажено — без дрожи от толчков толпы), куда смотрит морда
   (цель поворота) и такт шага (по пройденному пути). NaN — нарисовать сразу на месте. */
let RPX, RPZ, RPY, RTG, GPH;
// перемотка подхода (MARCH): есть ли тварь в освещённой части (sim/horde.js, move) и текущий множитель времени ночи
let marchLit = true, marchK = 1;
const DEN = new Uint16Array(NC), HOT = new Uint8Array(NC);
let fireList = [], newFire = [], fireAcc = 0, guardAcc = 0, flowDirty = false, flowAcc = 0, mages = [], ward, shots = [], booms = [], keepHP, atKeep = 0, kills, spent, time = 0, sel = 0, speed = 1, wheat = 0, meat = 0, wood = 0, stone = 0, tool = "wall";
let PALS = [], palDirty = true, grassDirty = true;
const TUFT = new Int32Array(NC);
const D_MAX = 6000, DX = new Float32Array(D_MAX), DY = new Float32Array(D_MAX), DZ = new Float32Array(D_MAX), DVX = new Float32Array(D_MAX), DVY = new Float32Array(D_MAX), DVZ = new Float32Array(D_MAX),
  DL = new Float32Array(D_MAX), DT = new Float32Array(D_MAX), DS = new Float32Array(D_MAX), DCR = new Float32Array(D_MAX), DCG = new Float32Array(D_MAX), DCB = new Float32Array(D_MAX);
let dn = 0;
const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
const sidesRu = () => sides.map(s => SIDE_RU[s]).join(sides.length > 2 ? ", " : " и ").replace(/, ([^,]+)$/, " и $1");

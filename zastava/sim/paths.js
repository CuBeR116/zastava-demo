"use strict";
/* Тропы и мостовые: город виден по тому, где ходят жители. */

/* ===================== ТРОПЫ =====================
   Автор 09.12.2026: «А мы можем сделать, чтобы игра превращалась в город? Например, между домами тропинки появлялись например
   дощатые. А между улучшенными домами уже каменные.» Из вариантов выбрал А: «Лучше вариант А. Обозы и так быстрые, а жителей
   ускорять не за чем. Просто чтобы игрок видел плоды своего труда».
   Только картинка: на путь, скорость и ресурсы не влияет.
   - где жители и бригады проходят, земля копит шаги (PWEAR); набралось PATHS.wear проходов — клетка становится тропой (PATHL);
   - чем выложена — по городу рядом (PNEAR: до PATHS.near клеток от постройки жилого района): вне города — утоптанная земля;
     у домов I ступени и прочих городских построек — дощатый настил, доски поперёк хода; у улучшенных домов (II ступень и выше),
     рынка и банка — каменная мостовая. Дома улучшили — тропа перекладывается выше при следующем проходе, ниже не опускается;
   - на дороге, под стеной, постройкой и в лесу троп нет;
   - в сохранении — run.paths (клетка × 8 + вид, по порядку: поздняя запись перекрывает раннюю).
   Числа — ПРЕДЛОЖЕНО. */
const PATHS = { wear: 5, near: 14, square: 4 };
// шаги по клетке; вид тропы (0 — нет, 1 — земля, 2 — доски, ход вдоль z, 3 — доски, ход вдоль x, 4 — камень); город рядом (0, 1, 2)
const PWEAR = new Uint8Array(NC), PATHL = new Uint8Array(NC), PNEAR = new Uint8Array(NC);
let pathSig = "", pathT = 0;
const PATH_RANK = [0, 1, 2, 2, 3];
// город рядом: какие постройки дают мостовую, какие — настил
const PATH_STONE = { market: 1, bank: 1 };
function pathNear() { if (!run) return;
  let sig = "";
  for (const b of BLDS) if (!b.gone && CITY_KINDS.includes(b.kind) && bWorks(b)) sig += b.kind + b.x0 + "," + b.z0 + "," + bLv(b) + ";";
  if (sig === pathSig) return;
  pathSig = sig; PNEAR.fill(0); const R = PATHS.near;
  /* площадь у рынка (09.12.2026): кругом рынка — мостовая PATHS.square клеток шириной, сразу, без хождения */
  for (const b of BLDS) { if (b.gone || b.kind !== "market" || !bWorks(b)) continue; const P = PATHS.square;
    for (let z = b.z0 - P; z < b.z0 + b.size + P; z++) for (let x = b.x0 - P; x < b.x0 + b.size + P; x++) { const c = z * GW + x;
      if (c < 0 || c >= NC || PATHL[c] === 4 || !PASS[c] || ROAD[c] || BID[c] || PALHP[c] > 0 || FOR[c]) continue; pathSet(c, 4, false); } }
  for (const b of BLDS) { if (b.gone || !CITY_KINDS.includes(b.kind) || !bWorks(b)) continue;
    const v = PATH_STONE[b.kind] || (b.kind === "house" && bLv(b) >= 2) ? 2 : 1;
    for (let z = Math.max(0, b.z0 - R); z < Math.min(GH, b.z0 + b.size + R); z++) for (let x = Math.max(0, b.x0 - R); x < Math.min(GW, b.x0 + b.size + R); x++) {
      const c = z * GW + x; if (PNEAR[c] < v) PNEAR[c] = v; } } }
/* житель или строитель вошёл в клетку c, идя по (ux, uz) */
function pathCell(c, ux, uz) { if (c < 0 || c >= NC || !PASS[c] || ROAD[c] || BID[c] || PALHP[c] > 0 || FOR[c]) return;
  if (PWEAR[c] < 255) PWEAR[c]++;
  if (PWEAR[c] < PATHS.wear) return;
  const n = PNEAR[c], v = n >= 2 ? 4 : n === 1 ? (Math.abs(ux) > Math.abs(uz) ? 3 : 2) : 1;
  if (PATH_RANK[PATHL[c]] >= PATH_RANK[v]) return;
  pathSet(c, v, false); }
/* покрасить землю клетки под тропу: земля — бурая; доски — по две клетки, тон доски свой, шов темнее; камень — булыжник 2 × 2
   вразбежку, стык темнее */
function pathSet(c, v, quiet) { PATHL[c] = v; const x = c % GW, z = (c / GW) | 0;
  let col;
  if (v === 1) { const n = hash(x, z, 61); col = [112 + 16 * n, 92 + 12 * n, 66 + 8 * n]; }
  else if (v === 4) { const bx = x >> 1, bz = (z + (bx & 1)) >> 1, n = hash(bx, bz, 62), joint = (x & 1) === 0 && ((z + (bx & 1)) & 1) === 0 ? 0.72 : 1;
    col = [(128 + 36 * n) * joint, (122 + 32 * n) * joint, (114 + 28 * n) * joint]; }
  else { const a = v === 2 ? z : x, n = hash(a >> 1, 7, 63), seam = (a & 1) === 1 ? 0.78 : 1;
    col = [(150 + 30 * n) * seam, (108 + 22 * n) * seam, (66 + 14 * n) * seam]; }
  tint(c, col, 0.88);
  // трава на тропе вытоптана
  if (TUFT[c] >= 0) { const k = TUFT[c] * 3; GR.S[k] = GR.S[k + 1] = GR.S[k + 2] = 0; grassDirty = true; }
  if (!quiet && run) (run.paths || (run.paths = [])).push(c * 8 + v); }
// шаги ходока: w.pc — прежняя клетка; раз в секунду — город рядом заново (дома строят и улучшают)
function pathWalk(w, x, z, ux, uz) { const c = (z | 0) * GW + (x | 0); if (c === w.pc) return; w.pc = c; pathCell(c, ux, uz); }
function pathTick(real) { if ((pathT += real) < 1) return; pathT = 0; pathNear(); }
// после загрузки — тропы как были (sim/save.js, restoreField); новая партия — с чистой земли (sim/run.js)
function pathLoad() { PWEAR.fill(0); PATHL.fill(0); pathSig = "";
  for (const e of (run && run.paths) || []) pathSet(Math.floor(e / 8), e % 8, true); }

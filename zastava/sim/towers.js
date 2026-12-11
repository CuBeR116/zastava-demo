"use strict";
/* Башня на стене: лучники стрелкового двора на площадке. */

/* Автор 08.12.2026: «башни строить — куда можно лучников поставить» (вариант «башня на стене»). Своих бойцов у башни нет:
   в её окне поднимают лучников ближайшего стрелкового двора без башни (у двора b.post — башня). Лучники на целой башне
   стреляют с площадки — дальше (SUP.wtower.reachK, +0,1 за уровень башни), твари их не ранят (как стрелка на вышке);
   башню разбили — лучники снова стреляют со двора. Стрельба — sim/squads.js, место — sim/build.js spotOf, модель — wallTower(n). */
const towerOf = y => y && y.post && !y.post.gone && y.post.kind === "wtower" ? y.post : null;
// башня двора, если она цела
const towerUp = y => { const t = towerOf(y); return t && bWorks(t) ? t : null; };
const towerYard = t => BLDS.find(y => y.kind === "archer" && !y.gone && y.post === t) || null;
const towerMen = t => { const y = towerYard(t); return y ? Math.min(SUP.wtower.seats, menOf(y)) : 0; };
const towerReachK = t => SUP.wtower.reachK + 0.1 * (bLv(t) - 1);
const WT_VOX = {};
const wtowerVox = n => WT_VOX[n] || (WT_VOX[n] = voxWallTower(n));
/* поднять лучников: ближайший стрелковый двор без башни; отдаёт текст подсказки */
function towerPost(t) { const cx = t.x0 + t.size / 2, cz = t.z0 + t.size / 2;
  const ys = BLDS.filter(y => y.kind === "archer" && !y.gone && !towerOf(y)).sort((a, b) => Math.hypot(a.x0 - cx, a.z0 - cz) - Math.hypot(b.x0 - cx, b.z0 - cz));
  if (!ys.length) return BLDS.some(y => y.kind === "archer" && !y.gone) ? "Все лучники уже на башнях." : "Лучников нет: караульню на II уровне сделайте стрелковым двором.";
  ys[0].post = t; return `Лучники поднялись на башню: ${menOf(ys[0])}.`; }
function towerFree(t) { const y = towerYard(t); if (y) y.post = null; }

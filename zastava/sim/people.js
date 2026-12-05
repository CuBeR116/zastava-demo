"use strict";
/* Жители: дома, места, работники по постройкам, потери. */

/* ===================== ЖИТЕЛИ =====================
   Решено автором 05.12.2026 (застава растёт в укреплённый город, шаг 1 плана — ДИЗАЙН, «Укреплённый город»): «жители для работы,
   солдаты, кухня, ферма — строить дома»; «жители тоже едят еду, баланс поправим потом». Как устроено [числа — ПРЕДЛОЖЕНО]:
   - мест: крепость POP.keep + целые дома (beds × уровень); на старте в городе POP.start человек;
   - днём каждый час приходит POP.perHour переселенец, пока есть места и пшеница;
   - работа: постройки снабжения и столовая берут WORK работников, гарнизоны — солдат (men) из жителей; людей раздают по
     порядку постройки; недобор — постройка слабее (обоз × доля работников; столовая — только полная; гарнизон — столько бойцов,
     сколько людей); свободные — сидят без дела;
   - еда: каждый не-солдат съедает POP.eat пшеницы за еду (солдат кормит гарнизон, как раньше); не хватило — голодны:
     переселенцы не идут, обозы ×POP.hungryK до следующей еды;
   - ночью: люди по домам и на ночной смене; разбили дом — гибнут жильцы сверх оставшихся мест; разбили постройку снабжения
     (не закрытую на ночь) — гибнут её работники; пал боец — гибнет житель (смену даёт тот же гарнизон из оставшихся). Итог
     ночи — сколько уцелело. */
const POP = { keep: 8, start: 8, perHour: 1, eat: 0.25, hungryK: 0.7 }, WORK = { saw: 2, quarry: 3, farm: 2, hunt: 1, pasture: 2, canteen: 2, bakery: 2, smithy: 2 };
const bedsOf = b => SUP.house.beds * lvMul(b);
const popCap = () => { let c = POP.keep;
  for (const b of BLDS) if (b.kind === "house" && !b.gone && bWorks(b)) c += bedsOf(b);
  return Math.round(c); };
const needOf = b => WORK[b.kind] || (SUP[b.kind].men ? b.hired || 0 : 0);   // гарнизон — столько, сколько нанято за медяки (sim/coins.js)
const staffK = b => { const nd = WORK[b.kind]; return nd ? (b.staff || 0) / nd : 1; };
let popIdle = 0, popSoldiers = 0;
function staffAll() { if (!run) return; let free = run.pop || 0; popSoldiers = 0;
  { let need = 0; for (const b of BLDS) if (!b.gone) need += needOf(b); coinHire(free - need); }   // недостающих — нанять, пока есть медяки и свободные
  for (const b of BLDS) { if (b.gone) { b.staff = 0; continue; } const nd = needOf(b); b.staff = Math.min(nd, free); free -= b.staff;
    if (SUP[b.kind].men) { popSoldiers += b.staff;
      const mh = manHpOf(b);
      if (b.ghp > b.staff * mh) b.ghp = b.staff * mh; } }   // меньше людей — меньше бойцов
  popIdle = free; }
function popLose(n, where) { n = Math.min(n, run.pop || 0);
  if (n <= 0) return 0;
  run.pop -= n;
  run.popLost[where] = (run.popLost[where] || 0) + n;
  staffAll();
  popHudT = 0;
  return n; }
let popHudT = 0;   // шапка с жителями ночью — не чаще раза в 0,5 с (бойцы гибнут пачками)

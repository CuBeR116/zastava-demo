"use strict";
/* Еда и голод. */

/* ---------- еда: предел, а не запас ---------- */
/* Еда — запас (03.12.2026): foodUse — сколько пшеницы уйдёт за одну еду (маги и гарнизоны), foodCap — сколько её на складе.
   Кто служит — решает последняя еда (b.fed): поел — служит; новая постройка ест со следующей еды (или поздним ужином в «К бою»). */
let foodCap = 0, foodUse = 0;
function food() { foodUse = SQUAD.length * FOOD.mage;
  for (const b of BLDS) if (!b.gone && SUP[b.kind].eats) foodUse += SUP[b.kind].eats;
  if (run) foodUse += Math.ceil(Math.max(0, (run.pop || 0) - popSoldiers) * POP.eat - 1e-9);
  foodCap = wheat; }
/* Еда части дня p (0 — завтрак, 1 — обед, 2 — ужин): крепость даёт FOOD.keep пшеницы, первыми едят маги (пшеница, к ней —
   мясо, если есть), за ними гарнизоны по порядку постройки; кому не хватило пшеницы — голоден (гарнизон не служит, у мага
   нет прибавки сытости). Мясо за всеми тремя едами дня у всех магов — вкусный стол: к ночи этер ×1,1 (toNight). */
function meal(p) { if (FOOD.keep) addRes("food", FOOD.keep);
  let ate = 0, ateM = 0, meatAll = true; const hungry = [], hungryM = [], kl = kitchenLv();   // мясо — только из столовой
  mages.forEach((m, i) => { const w = wheat >= FOOD.mage;
    if (w) { wheat -= FOOD.mage; ate += FOOD.mage; } else { hungryM.push(m.name); run.heroes[i].missToday = (run.heroes[i].missToday || 0) + 1; }
    const mt = w && kl > 0 && meat >= FOOD.meatMage; if (mt) { meat -= FOOD.meatMage; ateM += FOOD.meatMage; } else meatAll = false;
    mealHero(run.heroes[i], w, mt); });
  for (const b of BLDS) { if (b.gone || !SUP[b.kind].eats) continue;
    const e = SUP[b.kind].eats;
    b.fed = wheat >= e;
    if (b.fed) { wheat -= e; ate += e; } else hungry.push(SUP[b.kind].ru.toLowerCase()); }
  run.meatMeals = (p === 0 ? 0 : run.meatMeals || 0) + (meatAll ? 1 : 0); run.meatAll = run.meatMeals >= 3;
  staffAll();
  const civ = Math.max(0, (run.pop || 0) - popSoldiers), need = Math.ceil(civ * POP.eat * breadK() - 1e-9);   // пекарня — едят меньше (sim/coins.js)   // жители (кроме солдат — их кормит гарнизон)
  const popAte = Math.min(need, Math.floor(wheat)); wheat -= popAte; ate += popAte; run.popHungry = popAte < need;
  food(); return { ate, ateM, hungry, hungryM, raw: !kl && meat >= FOOD.meatMage, popAte, popHungry: run.popHungry, civ }; }
const foodLine = () => `пшеница ${fmt(wheat)} (за одну еду уходит ${foodUse}; крепость еды не даёт — нужна ферма), мясо ${fmt(meat)}${meat >= SQUAD.length * FOOD.meatMage ? "" : ` — к вкусной еде нужно ${SQUAD.length * FOOD.meatMage}`}${kitchenLv() ? "" : " (готовят в столовой — её нет)"}`;
/* ---------- вышки и караульни ---------- */
/* Голод (автор 03.12.2026: «если гарнизон не поел, сначала все характеристики падают на 30 % и над ним — иконка с
   перечёркнутой едой»; потом: «первая ночь — стата падает на 30 %, а следующая ночь — никто не выступает»). Счёт — по ночам:
   гарнизон вышел в ночь голодным (не поел в последнюю еду и не досталось позднего ужина) — b.hn += 1, поел — b.hn = 0
   (toNight). Первая голодная ночь подряд — урон, частота ударов, дальность и лечение ×HUNGER_K; вторая и дальше — не выходит.
   b.fed: true — поел, false — не досталось, undefined — ещё не было еды (построен после неё). */
const HUNGER_K = 0.7, MAGE_HUNGER = 0.1;   // гарнизон — ×0,7 в первую голодную ночь; маг — −10 % запаса этера за еду без пшеницы
const hungerK = b => ((b.hn || 0) >= 2 ? 0 : b.hn === 1 ? HUNGER_K : 1);
const hungerSev = b => phase === "day" ? (b.fed === false ? (b.hn || 0) + 1 : 0) : (b.hn || 0);   // днём — какой будет эта ночь, если не накормить
/* Тварь за стеной бойцов не ранит (04.12.2026: вышка в клетке за частоколом теряла арбалетчика от тварей, что грызли стену
   снаружи, и замолкала до утра — «застава не спавнит защитников»). От твари к ближней точке постройки: на пути целая стена или
   чужая постройка — не достаёт. */
function walledOff(b, x, z) { const own = BID[b.cells[0]], px = clamp(x, b.x0, b.x0 + b.size - 0.01), pz = clamp(z, b.z0, b.z0 + b.size - 0.01), l = Math.hypot(px - x, pz - z);
  for (let t = 0.5; t < l; t += 0.5) { const c = ((z + (pz - z) * t / l) | 0) * GW + ((x + (px - x) * t / l) | 0);
    if (PALHP[c] > 0 && BID[c] !== own) return true; }
  return false; }

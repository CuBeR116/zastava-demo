"use strict";
/* Медяки (автор 06.12.2026: «введём валюту — медяки: тратить на наём солдат, а не просто спавн бесплатно; одно здание —
   до 10 воинов; солдатам — тренировочные полигоны»; «рынок в районе жителей — доп. налоги; банк — чем больше охватывает
   домов, тем больше налога»). Как устроено [числа — ПРЕДЛОЖЕНО]:
   - приток: налог с жителей за ужином — COIN.tax с каждого, кто не солдат; дом в круге рынка платит больше (market.k), в
     круге банка — больше тем, чем больше домов банк охватывает (bank.per за дом, не выше bank.max);
   - наём: солдат — житель + плата hire (вид); здание держит want бойцов (игрок задаёт в окне постройки, до SUP.men) — пока
     хватает медяков и свободных жителей, недостающих нанимают сами; павший не возвращается сам — его место нанимают заново;
   - жалованье: за ужином wage с каждого нанятого; не хватило — уходят в жители (с последних зданий), пока не хватит;
   - полигон: отряды ближнего боя (караульня, щитоносцы, копейщики), чьё здание в его круге, днём каждый час копят опыт
     (xp); звание: ветераны (RANK.xp[1]) и закалённые (RANK.xp[2]) — бойцы крепче и бьют сильнее; новобранец разбавляет
     опыт отряда; полигон за ужином берёт плату upkeep, не заплатили — на следующий день не учит;
   - рынок ещё и манит переселенцев: пока цел хоть один — их приходит на market.settlers в час больше. */
const COIN = {
  start: 60, tax: 1,
  hire: { hut: 10, spear: 20, shield: 30, archer: 15, tower: 8, fire: 25, ice: 25, earth: 25, air: 25 },
  wage: { hut: 1, spear: 2, shield: 3, archer: 2, tower: 1, fire: 2, ice: 2, earth: 2, air: 2 },
  want: { hut: 3, spear: 5, shield: 5 },   // сколько бойцов здание просит сразу после постройки
  market: { k: 0.5, settlers: 1 }, bank: { per: 0.06, max: 0.6 },
  drill: { upkeep: 6 },
  /* (06.12.2026, автор: «таверна, пекарня, кузница давай, и рынок новые баффы»):
     таверна — наём в её круге дешевле (hireK), переселенцев +settlers в час;
     пекарня — с работниками: из той же пшеницы жители сыты дольше — едят ×(1 − eatCut) за каждую (не больше max двух);
     кузница — с работниками: гарнизоны в её круге получают меньше урона (armorK);
     рынок — торговля: продать или купить 10 единиц за медяки (trade: [продать, купить]). */
  /* таверна и пиво с вином (автор 08.12.2026: «Для таверны нужно пиво, вино»; что она за них даёт — ПРЕДЛОЖЕНО, вариант
     «без пива закрыта»): таверне нужен трактирщик (WORK.tavern) и пиво на складе — за ужином берёт beer; есть пиво — открыта:
     наём дешевле и переселенцы, как раньше; есть ещё и вино (wine за ужином) — дома её района и круга платят налога
     на wineTax больше. Пива нет — закрыта, ничего не даёт. */
  tavern: { hireK: 0.7, settlers: 1, beer: 2, wine: 2, wineTax: 0.25 }, bakery: { eatCut: 0.25, max: 2 }, smithy: { armorK: 0.8 },
  // пиво и вино — тоже товар рынка: лишнее продают (08.12.2026, ПРЕДЛОЖЕНО)
  // травы — тоже товар (автор 08.12.2026: «Товар на рынок тоже нормально»); цена — ПРЕДЛОЖЕНО
  trade: { wood: [3, 8], stone: [4, 10], food: [4, 10], meat: [6, 15], beer: [8, 20], wine: [12, 30], herbs: [5, 12] },
};
/* Ступени домов (автор 08.12.2026: «Улучшение дома дает не количество людей, а больше налогов»; «Если хочешь улучшить дома,
   то надо дать ресурсы более дорогие»): уровень дома — его ступень I–III. Мест столько же (bedsOf), налог с каждого жильца
   ×HOUSE.tax[ступень − 1]; жильцы селятся сначала в лучшие дома (taxSplit). Цена следующей ступени — HOUSE.up[ступень]:
   товары цепочек — пиво на II, вино на III (до цепочек было дерево и камень: 30 + 15 и 60 + 40). Как и прочие
   постройки, дом не выше уровня крепости.
   Дом II и III ступени пьёт (HOUSE.drink за ужином, если в нём живут): II — пиво, III — пиво и вино. Товара на складе нет —
   в эти сутки дом платит как ступенью ниже (III без вина — как II, без пива — как I); сама ступень остаётся
   [вариант «налог падает» — ПРЕДЛОЖЕНО; другие: откат ступени через двое суток, или товар нужен только на улучшение].
   Числа — ПРЕДЛОЖЕНО. */
/* 10.12.2026 (автор: «новые дома постоянно пиво и вино потребляют, а не один раз»): пьют весь день — каждые every часов дня
   дом II и III ступени берёт со склада свою кружку (drinkHour, из coinHour), а не одну за ужином; над домом — «−1 пиво».
   Не хватило хоть раз за день — за ужином платит, как ступенью ниже (h.cap), утром снова пробует. Таверны — по-прежнему
   за ужином. Числа — ПРЕДЛОЖЕНО: при дне в 14 часов — 3–4 кружки на дом. */
const HOUSE = { tax: [1, 2, 3], up: [null, { wood: 20, beer: 10 }, { stone: 30, wine: 10 }], drink: [null, { beer: 1 }, { beer: 1, wine: 1 }], every: 4 };
// час дня: дома пьют (живут в нём — taxSplit); h.sip — доля кружки, h.cap — ступень, до которой хватило сегодня
function drinkHour() { if (!run) return; const live = taxSplit().by, used = { beer: 0, wine: 0 };
  for (const [h, [k]] of live) { const t = bLv(h); if (!(k > 0) || t < 2) continue;
    h.sip = (h.sip || 0) + 1 / HOUSE.every; if (h.sip < 1 - 1e-9) continue; h.sip -= 1;
    let got = t;
    for (const r in HOUSE.drink[t - 1]) { const q = HOUSE.drink[t - 1][r];
      if (getRes(r) >= q) { setRes(r, getRes(r) - q); used[r] += q; } else got = Math.min(got, r === "beer" ? 1 : 2); }
    if (got < t) h.cap = Math.min(h.cap ?? t, got);
    if (typeof UI !== "undefined" && UI.floatAt) UI.floatAt(h.x0 + h.size / 2, h.z0 + h.size / 2,
      Object.keys(HOUSE.drink[t - 1]).map(r => got >= (r === "beer" ? 2 : 3) ? `−${HOUSE.drink[t - 1][r]}<img src="${ICON[r]}" alt="">` : `<b class="bad">нет</b><img src="${ICON[r]}" alt="">`).join(" "), 0); }
  if (used.beer || used.wine) normStock();
  return used; }
/* Кто что выпьет за ужином при нынешнем запасе: дома — лучшие первыми (только жилые), потом таверны. Отдаёт
   { eff: дом → ступень, по которой он заплатит, tav: таверна → { beer, wine }, beer, wine — сколько уйдёт }. */
function drinkPlan(live) { let beer = getRes("beer"), wine = getRes("wine"); const eff = new Map(), tav = new Map();
  // дома выпили днём (drinkHour): ступень сегодня — до той, на которую хватило
  for (const [h] of live) eff.set(h, Math.min(bLv(h), h.cap ?? bLv(h)));
  for (const o of BLDS) { if (o.kind !== "tavern" || o.gone || !staffed(o)) continue;
    const b = beer >= COIN.tavern.beer; if (b) beer -= COIN.tavern.beer;
    const w = b && wine >= COIN.tavern.wine; if (w) wine -= COIN.tavern.wine;
    tav.set(o, { beer: b, wine: w }); }
  return { eff, tav, beer: getRes("beer") - beer, wine: getRes("wine") - wine }; }
/* сколько пива и вина нужно городу за ужином: жилые дома II и III ступени и таверны с трактирщиком (шапка — ui/hud.js) */
function drinkNeed() { const need = { beer: 0, wine: 0 }, per = Math.floor(DAY_H / HOUSE.every);
  // дом пьёт весь день: кружек за день — per
  for (const [h, [k]] of taxSplit().by) if (k > 0) for (const r in HOUSE.drink[bLv(h) - 1] || {}) need[r] += HOUSE.drink[bLv(h) - 1][r] * per;
  for (const o of BLDS) if (o.kind === "tavern" && !o.gone && staffed(o)) { need.beer += COIN.tavern.beer; need.wine += COIN.tavern.wine; }
  return need; }
/* таверна открыта: цела, с трактирщиком, и на складе есть пиво на вечер; с вином — ещё и налог */
const tavernOpen = o => o.kind === "tavern" && staffed(o) && getRes("beer") >= COIN.tavern.beer;
const tavernWine = o => tavernOpen(o) && getRes("wine") >= COIN.tavern.wine;
const RANK = { xp: [0, 8, 24], hp: [1, 1.25, 1.5], dmg: [1, 1.2, 1.4], ru: ["новобранцы", "ветераны", "закалённые"] };
let copper = 0;

/* круг охвата городской постройки растёт с уровнем: ×1, ×1,25, ×1,5 (как зона аванпоста) */
const civR = o => SUP[o.kind].reach * [1, 1.25, 1.5][bLv(o) - 1];
const inCiv = (o, b) => (o.x0 + o.size / 2 - b.x0 - b.size / 2) ** 2 + (o.z0 + o.size / 2 - b.z0 - b.size / 2) ** 2 <= civR(o) ** 2;
const rankOf = b => (b.xp || 0) >= RANK.xp[2] ? 2 : (b.xp || 0) >= RANK.xp[1] ? 1 : 0;
const manHpOf = b => SUP[b.kind].manHp * LV.hp[bLv(b) - 1] * RANK.hp[rankOf(b)];   // здоровье бойца: вид × уровень × звание
const hireOf = b => Math.round((COIN.hire[b.kind] || 10) * (coverOf(b, "tavern") ? COIN.tavern.hireK : 1)), wageOf = b => COIN.wage[b.kind] || 1;
const staffed = o => !o.gone && bWorks(o) && (o.staff || 0) >= (WORK[o.kind] || 0);   // работников полный набор
/* пекарня: сколько от прежнего едят жители (×0,75 за одну, ×0,5 за две и больше) */
const breadCut = o => COIN.bakery.eatCut + 0.05 * (bLv(o) - 1);   // уровень пекарни: 25 → 30 → 35 %
const breadK = () => 1 - Math.min(0.5, BLDS.filter(o => o.kind === "bakery" && staffed(o)).reduce((a, o) => a + breadCut(o), 0));   // вместе — не больше половины
/* кузница: урон по гарнизону в её круге ×armorK */
// и весь свой военный район (08.12.2026, sim/districts.js)
/* Доспех отрядов (автор 08.12.2026: «Шкуры да, давай добавим. Пока игрок железо не нашел, нужно что-то для воинов»; железо —
   на доспех бойцам [ПРЕДЛОЖЕНО]): отряд у кузницы с кузнецами носит железо, пока оно есть на складе, — урон по нему
   ×COIN.smithy.armorK (как раньше давала сама кузница); железа нет, но рядом кожевня с работниками и есть кожа — лёгкий доспех,
   урон ×GEAR.leatherK. За ужином каждый отряд в доспехе берёт GEAR.day своего материала (починка). Числа — ПРЕДЛОЖЕНО. */
const GEAR = { leatherK: 0.9, day: 1 };
const gearNear = (b, kind) => BLDS.some(o => o.kind === kind && staffed(o) && (inCiv(o, b) || sameMil(o, b)));
const gearOf = b => gearNear(b, "smithy") && getRes("iron") >= GEAR.day ? "iron" : gearNear(b, "tannery") && getRes("leather") >= GEAR.day ? "leather" : null;
const forgeK = b => { const g = gearOf(b); return g === "iron" ? COIN.smithy.armorK : g === "leather" ? GEAR.leatherK : 1; };
// лазарет с травами лечит быстрее (HERBS, data/balance.js)
const herbK = () => getRes("herbs") >= HERBS.infirmary ? HERBS.healK : 1;
/* сколько товаров цепочек нужно городу за ужином — для списка товаров в шапке (ui/hud.js): пиво и вино (drinkNeed), травы
   лазаретам, железо и кожа отрядам */
function goodsNeed() { const need = { ...drinkNeed(), herbs: 0, iron: 0, leather: 0 };
  for (const b of BLDS) { if (b.gone) continue;
    if (b.kind === "infirmary" && bWorks(b)) need.herbs += HERBS.infirmary;
    if (SUP[b.kind].men && (b.hired || 0) > 0) { if (gearNear(b, "smithy")) need.iron += GEAR.day; else if (gearNear(b, "tannery")) need.leather += GEAR.day; } }
  return need; }
/* ужин: отряды чинят доспех, лазареты берут травы; отдаёт, сколько чего ушло */
function gearSupper() { const used = { iron: 0, leather: 0, herbs: 0 };
  for (const b of BLDS) { if (b.gone) continue;
    if (SUP[b.kind].men && (b.hired || 0) > 0) { const g = gearOf(b); if (g) { setRes(g, getRes(g) - GEAR.day); used[g] += GEAR.day; } }
    if (b.kind === "infirmary" && bWorks(b) && getRes("herbs") >= HERBS.infirmary) { setRes("herbs", getRes("herbs") - HERBS.infirmary); used.herbs += HERBS.infirmary; } }
  normStock(); return used; }
/* торговля на рынке: продать или купить 10 единиц ресурса r; отдаёт текст подсказки */
function tradeRes(r, buy) { const [sell, cost] = COIN.trade[r], nm = RES_GEN[r];
  if (!BLDS.some(o => o.kind === "market" && !o.gone && bWorks(o))) return "Рынок разрушен — торговли нет.";
  if (buy) { if (copper < cost) return `Не хватает медяков: нужно ${cost}.`; if (getRes(r) + 10 > capOf(r)) return `Некуда класть ${nm}: запас полон — постройте склад.`;
    copper -= cost; addRes(r, 10); return `Куплено 10 ${nm} за ${cost} медяков.`; }
  if (getRes(r) < 10) return `Продать нечего: ${nm} меньше 10.`;
  setRes(r, getRes(r) - 10); copper += sell; return `Продано 10 ${nm} за ${sell} медяков.`; }
/* рынок и банк охватывают ещё и весь свой жилой район (автор 08.12.2026, районы — sim/districts.js) */
// таверна — тоже на весь свой район (её вино поднимает налог домов района)
const civCover = (o, b) => inCiv(o, b) || ((o.kind === "market" || o.kind === "bank" || o.kind === "tavern") && sameCity(o, b));
// таверна в счёт — только открытая (с пивом): закрытая наём не удешевляет
const coverOf = (b, kind) => BLDS.some(o => o.kind === kind && !o.gone && bWorks(o) && (kind !== "tavern" || tavernOpen(o)) && civCover(o, b));
/* Сколько домов в круге банка — от этого его надбавка */
const bankHouses = o => BLDS.filter(h => h.kind === "house" && !h.gone && bWorks(h) && civCover(o, h)).length;
/* Налог с одного жителя этого дома: основа × ступень × (1 + рынок + лучший банк + вино таверны); tier — ступень, по которой
   дом платит сегодня (drinkPlan), без неё — его собственная */
function taxK(h, tier) {
  if (h === "keep") return 1;
  let k = 1 + (coverOf(h, "market") ? COIN.market.k : 0) + (BLDS.some(o => !o.gone && tavernWine(o) && civCover(o, h)) ? COIN.tavern.wineTax : 0), bk = 0;
  for (const o of BLDS) if (o.kind === "bank" && !o.gone && bWorks(o) && civCover(o, h))
    bk = Math.max(bk, Math.min(COIN.bank.max, COIN.bank.per * bankHouses(o)));
  // ступень дома множит всё: основа × ступень × (1 + рынок + банк + вино)
  return (k + bk) * HOUSE.tax[(tier || bLv(h)) - 1];
}
/* Кто сколько платит за день: жители по местам — сначала в дома лучшей ступени, при равной — по порядку постройки,
   остальные — в крепости; солдаты не платят. Отдаёт { by: дом → [жильцов, налог], keep: налог живущих в крепости }. */
function taxSplit() {
  let left = Math.max(0, (run.pop || 0) - popSoldiers); const by = new Map();
  const hs = BLDS.filter(h => h.kind === "house" && !h.gone && bWorks(h)).sort((a, b) => bLv(b) - bLv(a));
  for (const h of hs) { const k = Math.min(left, Math.round(bedsOf(h))); by.set(h, [k, 0]); left -= k; }
  // налог — по ступени, на которую сегодня хватает пива и вина (drinkPlan)
  const plan = drinkPlan(by);
  for (const [h, v] of by) { v[1] = v[0] * COIN.tax * taxK(h, plan.eff.get(h)); v[2] = plan.eff.get(h); }
  return { by, keep: left * COIN.tax, plan };
}
function taxDay(t = taxSplit()) { let sum = t.keep;
  for (const [, v] of t.by.values()) sum += v;
  return Math.round(sum);
}
// ступень, по которой дом заплатит сегодня (ниже своей — не хватает пива или вина)
const houseEff = h => { const v = taxSplit().by.get(h); return v && v[2] ? v[2] : bLv(h); };
// налог одного дома за день (сколько в нём жильцов — taxSplit)
const houseTax = h => { const v = taxSplit().by.get(h); return v ? v[1] : 0; };
/* какой дом района улучшать следующим: целый, самой низкой ступени (лист района, ui/district.js) */
const houseNext = d => d.bs.filter(b => b.kind === "house" && !b.gone && bWorks(b) && bLv(b) < 3).sort((a, b) => bLv(a) - bLv(b))[0] || null;
const wagesDay = () => BLDS.reduce((a, b) => a + (!b.gone && SUP[b.kind].men ? (b.hired || 0) * wageOf(b) : 0), 0);
const drillsDay = () => BLDS.filter(b => b.kind === "drill" && !b.gone && bWorks(b)).length * COIN.drill.upkeep;

/* Наём: недостающих до want — пока хватает медяков и свободных жителей. Зовётся из staffAll (до раздачи людей). */
function coinHire(free) {
  let got = 0;
  for (const b of BLDS) { const S = SUP[b.kind]; if (b.gone || !S.men) continue;
    if (b.want === undefined) b.want = Math.min(S.men, COIN.want[b.kind] ?? S.men);
    if (b.hired === undefined) b.hired = 0;
    /* Нанятый сразу в строю (автор 09.12.2026: «снял с меня 60 медяков после того, как все умерли. Но солдат всё ещё 0»):
       раньше наём только прибавлял счёт нанятых, а здоровье отряда (b.ghp) днём не росло до следующего утра — медяки ушли,
       бойцов нет. Теперь каждый, кто встал в отряд, приходит со своим здоровьем (staffAll, sim/people.js). В разрушенную и строящуюся постройку не нанимают —
       держать бойцов негде. Ночью — по одному раз в RESPAWN с на здание (прежняя задержка пополнения): платят за вышедшего. */
    if (!bWorks(b)) continue;
    while (b.hired < b.want && copper >= hireOf(b) && free > 0 && (phase !== "night" || (b.hireT || 0) <= time)) {
      copper -= hireOf(b); free--; got++; b.hireSpent = (b.hireSpent || 0) + hireOf(b);
      b.xp = (b.xp || 0) * b.hired / (b.hired + 1);   // новобранец разбавляет опыт отряда
      b.hired++;
      if (phase === "night") b.hireT = time + RESPAWN; } }
  /* наём виден (автор 08.12.2026: «продал мясо — монет меньше; налоги не идут»): медяки молча уходили на добор бойцов —
     над зданием «−N нанят», в подсказке — кто и за сколько */
  if (got && typeof UI !== "undefined" && UI.floatAt && run) { const said = [];
    for (const b of BLDS) if (b.hireSpent) { UI.floatAt(b.x0 + b.size / 2, b.z0 + b.size / 2, `−${b.hireSpent}<img src="${ICON.coin}" alt="медяков"> наём`, 0);
      said.push(`${SUP[b.kind].ru.toLowerCase()} −${b.hireSpent}`); b.hireSpent = 0; }
    if (said.length && typeof hint === "function") hint(`<b>Наняты бойцы:</b> ${said.join(", ")} медяков. Сколько держать бойцов — в окне здания.`); }
  return got;
}
/* Час дня: опыт отрядам у полигона (полигон оплачен) */
function coinHour() { drinkHour();
  const drills = BLDS.filter(o => o.kind === "drill" && !o.gone && bWorks(o) && !o.unpaid);
  if (!drills.length) return;
  for (const b of BLDS) { if (b.gone || !SQUAD_MELEE.has(b.kind) || !(b.hired > 0) || b.expo != null) continue;
    if (drills.some(o => inCiv(o, b) || sameMil(o, b))) {
      const r0 = rankOf(b); b.xp = (b.xp || 0) + 1;
      if (rankOf(b) > r0) { gInit(b); UI.floatAt(b.x0 + b.size / 2, b.z0 + b.size / 2, `${SUP[b.kind].ru}: ${RANK.ru[rankOf(b)]}`, 0); SND.play("upgrade"); } } }
}
/* Ужин: налог, жалованье, плата полигонам. Не хватило на жалованье — уходят с последних зданий. Отдаёт строку итога. */
function coinSupper() {
  /* дома и таверны пьют (ступени домов, выше): налог — по тому, кому хватило; потом товар списывается со склада */
  const split = taxSplit(), tax = taxDay(split), dr = split.plan; copper += tax;
  let dry = 0; for (const [h, v] of split.by) if (v[0] > 0 && v[2] < bLv(h)) dry++;
  // таверны пьют за ужином (дома — днём, drinkHour); у домов день заново
  if (dr.beer) setRes("beer", getRes("beer") - dr.beer); if (dr.wine) setRes("wine", getRes("wine") - dr.wine); normStock();
  for (const [h] of split.by) delete h.cap;
  const gear = gearSupper();
  let wages = wagesDay(), left = 0;
  if (wages > copper) {
    for (let i = BLDS.length - 1; i >= 0 && wages > copper; i--) { const b = BLDS[i]; if (b.gone || !SUP[b.kind].men) continue;
      while (b.hired > 0 && wages > copper) { logGuard(b, "жалованье", b.hired, b.hired - 1); b.hired--; b.want = Math.min(b.want, b.hired); wages -= wageOf(b); left++; } }
    staffAll();
  }
  copper -= wages;
  let drill = 0;
  for (const o of BLDS) if (o.kind === "drill" && !o.gone && bWorks(o)) { o.unpaid = copper < COIN.drill.upkeep; if (!o.unpaid) { copper -= COIN.drill.upkeep; drill += COIN.drill.upkeep; } }
  return `медяки: налог +${tax}${wages ? `, жалованье −${wages}` : ""}${drill ? `, полигон −${drill}` : ""}${left ? ` — <b class="bad">нечем платить: ушли ${left} солд.</b>` : ""}`
    + `${(ol => ol ? `; ${ol}` : "")(overLine())}`
    + `${gear.iron || gear.leather || gear.herbs ? `; на доспех и лазарет: ${["iron", "leather", "herbs"].filter(r => gear[r]).map(r => `${RES_GEN[r]} ${gear[r]}`).join(", ")}` : ""}`
    + `${dr.beer || dr.wine ? `; выпито: ${[dr.beer ? `пива ${dr.beer}` : "", dr.wine ? `вина ${dr.wine}` : ""].filter(Boolean).join(", ")}` : ""}${dry ? ` — <b class="bad">домам не хватило пива или вина: ${dry} — заплатили как ступенью ниже</b>` : ""}`;
}

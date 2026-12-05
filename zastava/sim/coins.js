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
  tavern: { hireK: 0.7, settlers: 1 }, bakery: { eatCut: 0.25, max: 2 }, smithy: { armorK: 0.8 },
  trade: { wood: [3, 8], stone: [4, 10], food: [4, 10], meat: [6, 15] },
};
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
const forgeK = b => BLDS.some(o => o.kind === "smithy" && staffed(o) && inCiv(o, b)) ? COIN.smithy.armorK : 1;
/* торговля на рынке: продать или купить 10 единиц ресурса r; отдаёт текст подсказки */
function tradeRes(r, buy) { const [sell, cost] = COIN.trade[r], nm = { wood: "дерева", stone: "камня", food: "пшеницы", meat: "мяса" }[r];
  if (!BLDS.some(o => o.kind === "market" && !o.gone && bWorks(o))) return "Рынок разрушен — торговли нет.";
  if (buy) { if (copper < cost) return `Не хватает медяков: нужно ${cost}.`; if (getRes(r) + 10 > capOf(r)) return `Некуда класть ${nm}: запас полон — постройте склад.`;
    copper -= cost; addRes(r, 10); return `Куплено 10 ${nm} за ${cost} медяков.`; }
  if (getRes(r) < 10) return `Продать нечего: ${nm} меньше 10.`;
  setRes(r, getRes(r) - 10); copper += sell; return `Продано 10 ${nm} за ${sell} медяков.`; }
const coverOf = (b, kind) => BLDS.some(o => o.kind === kind && !o.gone && bWorks(o) && inCiv(o, b));
/* Сколько домов в круге банка — от этого его надбавка */
const bankHouses = o => BLDS.filter(h => h.kind === "house" && !h.gone && bWorks(h) && inCiv(o, h)).length;
/* Налог с одного жителя этого дома: основа × (1 + рынок + лучший банк) */
function taxK(h) {
  if (h === "keep") return 1;
  let k = 1 + (coverOf(h, "market") ? COIN.market.k : 0), bk = 0;
  for (const o of BLDS) if (o.kind === "bank" && !o.gone && bWorks(o) && inCiv(o, h))
    bk = Math.max(bk, Math.min(COIN.bank.max, COIN.bank.per * bankHouses(o)));
  return k + bk;
}
/* Налог за день: жители по местам (дома по порядку, остальные — в крепости), солдаты не платят */
function taxDay() {
  let left = Math.max(0, (run.pop || 0) - popSoldiers), sum = 0;
  for (const h of BLDS) { if (h.kind !== "house" || h.gone || !bWorks(h) || left <= 0) continue;
    const k = Math.min(left, Math.round(bedsOf(h))); sum += k * COIN.tax * taxK(h); left -= k; }
  sum += left * COIN.tax;
  return Math.round(sum);
}
const wagesDay = () => BLDS.reduce((a, b) => a + (!b.gone && SUP[b.kind].men ? (b.hired || 0) * wageOf(b) : 0), 0);
const drillsDay = () => BLDS.filter(b => b.kind === "drill" && !b.gone && bWorks(b)).length * COIN.drill.upkeep;

/* Наём: недостающих до want — пока хватает медяков и свободных жителей. Зовётся из staffAll (до раздачи людей). */
function coinHire(free) {
  let got = 0;
  for (const b of BLDS) { const S = SUP[b.kind]; if (b.gone || !S.men) continue;
    if (b.want === undefined) b.want = Math.min(S.men, COIN.want[b.kind] ?? S.men);
    if (b.hired === undefined) b.hired = 0;
    while (b.hired < b.want && copper >= hireOf(b) && free > 0) {
      copper -= hireOf(b); free--; got++;
      b.xp = (b.xp || 0) * b.hired / (b.hired + 1);   // новобранец разбавляет опыт отряда
      b.hired++; } }
  return got;
}
/* Час дня: опыт отрядам у полигона (полигон оплачен) */
function coinHour() {
  const drills = BLDS.filter(o => o.kind === "drill" && !o.gone && bWorks(o) && !o.unpaid);
  if (!drills.length) return;
  for (const b of BLDS) { if (b.gone || !SQUAD_MELEE.has(b.kind) || !(b.hired > 0) || b.expo != null) continue;
    if (drills.some(o => inCiv(o, b))) {
      const r0 = rankOf(b); b.xp = (b.xp || 0) + 1;
      if (rankOf(b) > r0) { gInit(b); UI.floatAt(b.x0 + b.size / 2, b.z0 + b.size / 2, `${SUP[b.kind].ru}: ${RANK.ru[rankOf(b)]}`, 0); SND.play("upgrade"); } } }
}
/* Ужин: налог, жалованье, плата полигонам. Не хватило на жалованье — уходят с последних зданий. Отдаёт строку итога. */
function coinSupper() {
  const tax = taxDay(); copper += tax;
  let wages = wagesDay(), left = 0;
  if (wages > copper) {
    for (let i = BLDS.length - 1; i >= 0 && wages > copper; i--) { const b = BLDS[i]; if (b.gone || !SUP[b.kind].men) continue;
      while (b.hired > 0 && wages > copper) { b.hired--; b.want = Math.min(b.want, b.hired); wages -= wageOf(b); left++; } }
    staffAll();
  }
  copper -= wages;
  let drill = 0;
  for (const o of BLDS) if (o.kind === "drill" && !o.gone && bWorks(o)) { o.unpaid = copper < COIN.drill.upkeep; if (!o.unpaid) { copper -= COIN.drill.upkeep; drill += COIN.drill.upkeep; } }
  return `медяки: налог +${tax}${wages ? `, жалованье −${wages}` : ""}${drill ? `, полигон −${drill}` : ""}${left ? ` — <b class="bad">нечем платить: ушли ${left} солд.</b>` : ""}`;
}

"use strict";
/* Сколько даёт постройка — подписи и отчёты. */

/* Сколько даёт за сутки (автор 03.12.2026: «что сколько даёт — дерево от столько до столько»). Днём — наверняка (14 обозов);
   ночью — «до», если дойдут все 10 двойных, «от» — сколько довезли прошлой ночью (твари бьют обозы; новая постройка — от нуля);
   закрыта на ночь — ночью ноль. Разрушена, отрезана, лес вокруг кончился — ноль совсем. */
/* с районами (08.12.2026): что даёт постройка — то, что даёт её район (sim/districts.js); числа — на весь район */
const canHaul = b => !b.gone && !!distOf(b) && canHaulD(distOf(b));
const dayLeftH = () => run && run.plan ? DAY_PART_H.slice(run.plan.done || 0).reduce((a, h) => a + h, 0) : DAY_H;   // часов дня впереди
// груз района в час с работниками и голодом — как в haulD
const distHour = (d, night) => distLoad(d, night) * (d.bs.length > 1 ? distStaffK(d) : staffK(d.bs[0])) * (run && run.popHungry ? POP.hungryK : 1) * coldK();
const dayFullD = d => SUP[d.kind].res && canHaulD(d) ? Math.floor(dayLeftH() * distHour(d, false) + 1e-9) : 0;
const nightFullD = d => SUP[d.kind].res && canHaulD(d) ? Math.floor(NIGHT_H * NIGHT_K * distHour(d, true) + 1e-9) : 0;
const dayFull = b => distOf(b) ? dayFullD(distOf(b)) : 0;
const nightFull = b => distOf(b) ? nightFullD(distOf(b)) : 0;
const whyNone = b => distOf(b) ? distWhy(distOf(b)) : "";
const RES_RU = { wood: "Дерево", stone: "Камень", food: "Пшеница", meat: "Мясо", hops: "Хмель", grape: "Виноград", beer: "Пиво", wine: "Вино",
  herbs: "Травы", hide: "Шкуры", leather: "Кожа", ore: "Руда", coal: "Уголь", iron: "Железо", tar: "Смола" };
// «сколько чего»: родительный падеж — для строк итога
const RES_GEN = { wood: "дерева", stone: "камня", food: "пшеницы", meat: "мяса", hops: "хмеля", grape: "винограда", beer: "пива", wine: "вина",
  herbs: "трав", hide: "шкур", leather: "кожи", ore: "руды", coal: "угля", iron: "железа", tar: "смолы" };
const rangeTxt = (lo, hi) => lo === hi ? `+${fmt(hi)}` : `+${fmt(lo)}–${fmt(hi)}`;
// довезено прошлой ночью — по всем постройкам района
const nightLoD = d => { const got = d.bs.reduce((a, b) => a + (b.lastGot || 0), 0), any = d.bs.some(b => b.lastGot != null); return any ? Math.min(nightFullD(d), got) : 0; };
const nightLo = b => distOf(b) ? nightLoD(distOf(b)) : 0;
/* над постройкой по касанию: что даёт днём и ночью */
function popYield(b) { const S = SUP[b.kind];
  if (S.res) { const d = distOf(b), who = distBig(d) ? `${DIST_RU[d.g]} (${d.bs.length}) · ` : "";
    if (!canHaul(b)) return `${who}${RES_RU[S.res]}: 0 — ${whyNone(b)}`;
    // хмель и виноград — без обоза, в переработку района (sim/areas.js): сколько в час
    if (INNER_RES[S.res]) return `${who}<img src="${ICON[S.res]}" alt="${RES_RU[S.res]}">+${fmt1(distHour(d, false))}/ч → <img src="${ICON[S.res === "hops" ? "b_brewery" : "b_winery"] || ICON[S.res === "hops" ? "beer" : "wine"]}" alt="${S.res === "hops" ? "в пивоварню" : "в винодельню"}">`;
    const nf = nightFull(b);
    return `${who}${RES_RU[S.res]}: днём +${fmt(dayFull(b))}, ночью ${b.closed && !distBig(d) ? "закрыта" : `${rangeTxt(nightLo(b), nf)} (×${NIGHT_K})`}`; }
  // дом: налог за сутки и сколько в нём жильцов — значками (ступени домов, sim/coins.js)
  if (b.kind === "house") { const v = taxSplit().by.get(b) || [0, 0];
    return `<img src="${ICON.coin}" alt="налог за сутки">+${fmt1(v[1])} <img src="${ICON.people}" alt="жильцов">${v[0]}/${bedsOf(b)}`; }
  if (S.eats) return `Ест ${S.eats} пшеницы за каждую еду${hungerSev(b) >= 2 ? ` — <b>${phase === "day" ? "не накормите — этой ночью не выйдет" : "вторая голодная ночь: не вышел"}</b>` : hungerSev(b) === 1 ? ` — <b>голоден: ${phase === "day" ? "этой ночью" : "ночью"} всё ×0,7</b>` : ""}`;
  return ""; }
function incomeOf(r) { let lo = 0, hi = 0;
  for (const D of districts()) { if (SUP[D.kind].res !== r) continue; const d = dayFullD(D); hi += d + nightFullD(D); lo += d + nightLoD(D); }
  return [lo, hi]; }
/* сколько ресурса идёт в час днём (автор 08.12.2026: «в приросте показывать, сколько дерева в час идёт») — обоз в час
   с каждой работающей постройки, с учётом работников и голода, как в haul (sim/supply.js) */
function perHourOf(r) { let h = 0;
  for (const d of districts()) if (SUP[d.kind].res === r && canHaulD(d)) h += distHour(d, false);
  return Math.round(h * 10) / 10; }
/* в листе стройки, до постройки: от дневного (ночные обозы разбиты) до полного за сутки */
function yieldOf(k) { const S = SUP[k]; if (!S) return null; const y = 1 + ACAD.yield;
  // мастерская на месте (углежог): «4 дерева → 1 уголь + 1 смола в час» значками
  if (S.make && S.make.by) { const M = S.make, [r0, q0] = Object.entries(M.in)[0], [rb, qb] = Object.entries(M.by)[0];
    return { r: M.out, txt: `${q0}<img src="${ICON[r0]}" alt="">→${M.load}`, unit: `+${qb}<img src="${ICON[rb]}" alt="">/ч` }; }
  if (k === "saw") { const l = S.load * y;
    return { r: S.res, txt: `1–${Math.round(l * 2)}`, unit: "/ч" }; }   // обоз от густоты леса: редкий — 1, чаща — вдвое
  if (S.res) { const l = Math.round(S.load * y);
    // мясо — от леса или пастбища: может и не быть
    // переработка: сколько сырья на единицу товара — «2 хмеля → 1 пиво в час»
    if (S.from) return { r: S.res, txt: `${S.rate}<img src="${ICON[S.from]}" alt="${RES_GEN[S.from]}">→${l}`, unit: "/ч" };
    return { r: S.res, txt: `${S.hunt || k === "pasture" ? 0 : fmt(DAY_H * l)}–${fmt(DAY_H * l + NIGHT_H * NIGHT_K * l)}` }; }
  return null; }
function supplyReport() { food();
  // по районам: у района из нескольких — одна строка на весь район
  const L = districts().filter(d => SUP[d.kind].res).map(d => { const S = SUP[d.kind], bs = d.bs.filter(b => !b.gone), all = Math.floor(NIGHT_H * NIGHT_K * distLoad(d, true) + 1e-9);
    const sum = f => bs.reduce((a, b) => a + (b[f] || 0), 0), big = bs.length > 1, b0 = bs[0];
    const why = !bs.some(b => bWorks(b)) ? bs.some(b => bRising(b) && bStands(b)) ? "строится" : (big ? "все разрушены — почините («Улучшить»)" : "разрушена — почините («Улучшить»)") : bs.every(b => b.cut || !bWorks(b)) && bs.some(b => b.cut) ? "отрезана — обозу нет пути к крепости" : bs.some(b => b.idle) ? (d.g === "mine" ? `руда ${big ? "в границе района" : "вокруг"} выработана — ставьте рудник у других скал` : d.g === "quarry" ? `камень ${big ? "в границе района" : "вокруг"} кончился — ставьте у других скал` : `лес ${big ? "в границе района" : "вокруг"} кончился — ставьте дальше`) : "";
    const closed = bs.every(b => b.closed);
    return `${big ? `${DIST_RU[d.g]} (${bs.length})` : S.ru}: днём ${sum("dayGot")}, ночью ${closed ? "закрыт" + (big ? "" : "а") : `довезено ${sum("got")} из ${all}`} ${S.resRu}${sum("lost") ? `, разбито обозов: ${sum("lost")}` : ""}${why ? ` — ${why}` : ""}`; });
  const ruined = BLDS.filter(b => !b.gone && !SUP[b.kind].res && !bStands(b)).map(b => SUP[b.kind].ru.toLowerCase()), hungry = BLDS.filter(b => !b.gone && SUP[b.kind].eats && b.fed === false).length;
  // проданное на рынке — отдельно (sim/stores.js, overflow); пропало — только без рынка
  const sold = overLine();
  const full = (sold ? ` Склады полны — ${sold}.` : "") + (RES4.some(r => lostFull[r]) ? ` Склады полны, рынка нет — не влезло: ${RES4.filter(r => lostFull[r]).map(r => `${lostFull[r]} ${RES_GEN[r]}`).join(", ")}.` : "");
  // счёт пропавшего — с нуля (утро обнуляет дерево, камень, пшеницу и мясо само — sim/night.js; товары цепочек — здесь)
  for (const r of RES4) if (!["wood", "stone", "food", "meat"].includes(r)) lostFull[r] = 0;
  return (L.length ? L.join("; ") + "." + full : "Построек снабжения нет — дерево, камень и еда не придут.") + ` ${foodLine()[0].toUpperCase() + foodLine().slice(1)}${hungry ? `, голодны (первая ночь — всё ×0,7, вторая подряд — не выйдут): ${hungry}` : ""}.${ruined.length ? ` Разрушены: ${ruined.join(", ")} — почините («Улучшить»).` : ""}`; }

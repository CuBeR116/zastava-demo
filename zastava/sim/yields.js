"use strict";
/* Сколько даёт постройка — подписи и отчёты. */

/* Сколько даёт за сутки (автор 03.12.2026: «что сколько даёт — дерево от столько до столько»). Днём — наверняка (14 обозов);
   ночью — «до», если дойдут все 10 двойных, «от» — сколько довезли прошлой ночью (твари бьют обозы; новая постройка — от нуля);
   закрыта на ночь — ночью ноль. Разрушена, отрезана, лес вокруг кончился — ноль совсем. */
const canHaul = b => !b.gone && bWorks(b) && doorOf(b) >= 0 && (b.kind !== "saw" || forestNear(b) > 0);
const dayLeftH = () => run && run.plan ? DAY_PART_H.slice(run.plan.done || 0).reduce((a, h) => a + h, 0) : DAY_H;   // часов дня впереди
const dayFull = b => SUP[b.kind].res && canHaul(b) ? dayLeftH() * loadOf(b) : 0;
const nightFull = b => SUP[b.kind].res && canHaul(b) && !b.closed ? NIGHT_H * NIGHT_K * loadOf(b) : 0;
const whyNone = b => !bWorks(b) ? "разрушена" : doorOf(b) < 0 ? "обозу нет пути" : b.kind === "saw" && !forestNear(b) ? "лес вокруг кончился" : WORK[b.kind] && !(b.staff > 0) ? "нет работников — нужен дом" : "";
const RES_RU = { wood: "Дерево", stone: "Камень", food: "Пшеница", meat: "Мясо" };
const rangeTxt = (lo, hi) => lo === hi ? `+${fmt(hi)}` : `+${fmt(lo)}–${fmt(hi)}`;
const nightLo = b => b.lastGot != null ? Math.min(nightFull(b), b.lastGot) : 0;
/* над постройкой по касанию: что даёт днём и ночью */
function popYield(b) { const S = SUP[b.kind];
  if (S.res) { if (!canHaul(b)) return `${RES_RU[S.res]}: 0 — ${whyNone(b)}`;
    const nf = nightFull(b);
    return `${RES_RU[S.res]}: днём +${fmt(dayFull(b))}, ночью ${b.closed ? "закрыта" : `${rangeTxt(nightLo(b), nf)} (×${NIGHT_K})`}`; }
  if (S.eats) return `Ест ${S.eats} пшеницы за каждую еду${hungerSev(b) >= 2 ? ` — <b>${phase === "day" ? "не накормите — этой ночью не выйдет" : "вторая голодная ночь: не вышел"}</b>` : hungerSev(b) === 1 ? ` — <b>голоден: ${phase === "day" ? "этой ночью" : "ночью"} всё ×0,7</b>` : ""}`;
  return ""; }
function incomeOf(r) { let lo = 0, hi = 0;
  for (const b of BLDS) { if (b.gone || SUP[b.kind].res !== r) continue; const d = dayFull(b); hi += d + nightFull(b); lo += d + nightLo(b); }
  return [lo, hi]; }
/* в листе стройки, до постройки: от дневного (ночные обозы разбиты) до полного за сутки */
function yieldOf(k) { const S = SUP[k]; if (!S) return null; const y = 1 + ACAD.yield;
  if (k === "saw") { const l = S.load * y;
    return { r: S.res, txt: `1–${Math.round(l * 2)}`, unit: "/ч" }; }   // обоз от густоты леса: редкий — 1, чаща — вдвое
  if (S.res) { const l = Math.round(S.load * y);
    // мясо — от леса или пастбища: может и не быть
    return { r: S.res, txt: `${S.hunt || k === "pasture" ? 0 : fmt(DAY_H * l)}–${fmt(DAY_H * l + NIGHT_H * NIGHT_K * l)}` }; }
  return null; }
function supplyReport() { food();
  const L = BLDS.filter(b => !b.gone && SUP[b.kind].res).map(b => { const S = SUP[b.kind], all = NIGHT_H * NIGHT_K * loadOf(b);
    const why = !bWorks(b) ? "разрушена — почините («Улучшить»)" : b.cut ? "отрезана — обозу нет пути к крепости" : b.idle ? (b.kind === "quarry" ? "камень вокруг кончился — снесите и ставьте у других скал" : "лес вокруг кончился — снесите и ставьте дальше") : "";
    return `${S.ru}: днём ${b.dayGot || 0}, ночью ${b.closed ? "закрыта" : `довезено ${b.got} из ${all}`} ${S.resRu}${b.lost ? `, разбито обозов: ${b.lost}` : ""}${why ? ` — ${why}` : ""}`; });
  const ruined = BLDS.filter(b => !b.gone && !SUP[b.kind].res && !bWorks(b)).map(b => SUP[b.kind].ru.toLowerCase()), hungry = BLDS.filter(b => !b.gone && SUP[b.kind].eats && b.fed === false).length;
  const full = lostFull.wood || lostFull.stone || lostFull.food || lostFull.meat ? ` Склады полны — не влезло: ${[["wood", "дерева"], ["stone", "камня"], ["food", "пшеницы"], ["meat", "мяса"]].filter(([r]) => lostFull[r]).map(([r, w]) => `${lostFull[r]} ${w}`).join(", ")}.` : "";
  return (L.length ? L.join("; ") + "." + full : "Построек снабжения нет — дерево, камень и еда не придут.") + ` ${foodLine()[0].toUpperCase() + foodLine().slice(1)}${hungry ? `, голодны (первая ночь — всё ×0,7, вторая подряд — не выйдут): ${hungry}` : ""}.${ruined.length ? ` Разрушены: ${ruined.join(", ")} — почините («Улучшить»).` : ""}`; }

"use strict";
/* Ресурсы и склады: запасы, вместимость, доставка в ближайший склад с местом. */

/* Предел запаса (решено автором 02.12.2026: «склад увеличивает максимальный объём ресурсов; разрушат — игрок теряет ресурсы,
   это стимул держать склады близко, за тремя стенами»). Крепость держит CAP_KEEP, каждый целый склад — ещё CAP_STORE
   (×1,5 / ×2 по уровню). Сверх предела довезённое пропадает (в итоге ночи — сколько не влезло). Запас сверх крепости лежит
   по складам пропорционально их пределу; склад разбили — пропадает его доля [моя трактовка «теряет ресурсы»; открыто:
   может, всё]. Числа — ПРЕДЛОЖЕНО. */
// еда — тоже на складах (03.12.2026)
// сырьё и товары цепочек (08.12.2026): хмель, виноград, пиво, вино — тоже запас на складах; пределы — ПРЕДЛОЖЕНО
const CAP_KEEP = { wood: 300, stone: 200, food: 60, meat: 30, hops: 40, grape: 40, beer: 30, wine: 30, herbs: 40, hide: 30, leather: 20, ore: 40, coal: 40, iron: 20, tar: 20 },
  CAP_STORE = { ...CAP_KEEP };
const storeCap = (b, r) => CAP_STORE[r] * LV.mul[bLv(b) - 1];
const capOf = r => { let c = CAP_KEEP[r]; for (const b of BLDS) if (b.kind === "store" && !b.gone && bWorks(b)) c += storeCap(b, r); return c; };
const lostFull = { wood: 0, stone: 0, food: 0, meat: 0, hops: 0, grape: 0, beer: 0, wine: 0, herbs: 0, hide: 0, leather: 0, ore: 0, coal: 0, iron: 0, tar: 0 };
/* запас сырья и товаров цепочек (автор 08.12.2026: вино и пиво): дерево, камень, пшеница и мясо — свои переменные, как были */
// + травы, шкуры и кожа, руда, уголь, железо, смола (автор 08.12.2026)
const GOODS = { hops: 0, grape: 0, beer: 0, wine: 0, herbs: 0, hide: 0, leather: 0, ore: 0, coal: 0, iron: 0, tar: 0 };
const getRes = r => r === "wood" ? wood : r === "stone" ? stone : r === "food" ? wheat : r === "meat" ? meat : GOODS[r] || 0;
const setRes = (r, v) => { if (r === "wood") wood = v; else if (r === "stone") stone = v; else if (r === "food") wheat = v; else if (r === "meat") meat = v; else GOODS[r] = v; };
// цена — набор ресурсов { wood, stone, … }: хватает ли на неё и списать (ступени домов — sim/coins.js)
const canPay = c => Object.keys(c).every(r => getRes(r) >= c[r]);
const payRes = c => { for (const r in c) setRes(r, getRes(r) - c[r]); };
/* Лишнее — на рынок (автор 09.12.2026: «И сделай, что лишнее не пропадает, а продается на рынке»): что не влезло на склады
   (и скрытый запас хмеля и винограда сверх предела, sim/areas.js), продаётся по цене рынка — COIN.trade[r][0] за 10, у товаров
   без торговли — OVER_SELL [ПРЕДЛОЖЕНО], — пока цел хоть один рынок; рынка нет — пропадает, как раньше (lostFull). Медяки —
   сразу, дробь копится (run.overAcc); сколько чего продано — run.overSold, итог — за ужином (coinSupper) и утром (supplyReport). */
const OVER_SELL = { hops: 2, grape: 2, hide: 4, leather: 8, ore: 3, coal: 3, iron: 10, tar: 5 };
const overPrice = r => ((typeof COIN !== "undefined" && COIN.trade[r] && COIN.trade[r][0]) || OVER_SELL[r] || 0) / 10;
const marketUp = () => BLDS.some(o => o.kind === "market" && !o.gone && bWorks(o));
function overflow(r, n) { if (!(n > 0)) return;
  if (!run || !marketUp() || !overPrice(r)) { lostFull[r] = (lostFull[r] || 0) + n; return; }
  const acc = (run.overAcc || 0) + n * overPrice(r), w = Math.floor(acc + 1e-9); run.overAcc = acc - w; copper += w;
  run.overCoin = (run.overCoin || 0) + w; run.overSold = run.overSold || {}; run.overSold[r] = (run.overSold[r] || 0) + n; }
// «продано на рынке: 12 дерева, 3 пива — +5 медяков»; после — счёт с нуля
function overLine() { const s = run && run.overSold; if (!s || !Object.keys(s).length) return "";
  const t = `лишнее продано на рынке: ${Object.keys(s).map(r => `${s[r]} ${RES_GEN[r] || r}`).join(", ")} — +${run.overCoin || 0} медяков`;
  run.overSold = {}; run.overCoin = 0; return t; }
function addRes(r, n) { const cur = getRes(r), got = Math.max(0, Math.min(n, capOf(r) - cur));
  setRes(r, cur + got);
  overflow(r, n - got);
  return got; }
/* Склады — свой запас (автор 05.12.2026: «обозы везут в ближайший склад; если он заполнен — ввезут в следующий»): у склада
   b.stock — что в нём лежит; в крепости — остальное (весь запас минус склады), предел крепости — CAP_KEEP. Обоз везёт в
   ближайший по пути обоза склад (крепость — тоже склад), где для его груза есть место; полон — в следующий; места нет нигде —
   пропало. Ночью обоз едет к выбранному складу (у склада своё поле пути, b.sd). Тратится запас сначала из крепости, потом
   из складов (normStock). Разбили склад — пропадает ровно то, что в нём лежало. */
// все запасы (имя — с тех пор, как их было четыре; с 08.12.2026 — ещё хмель, виноград, пиво, вино)
const RES4 = ["wood", "stone", "food", "meat", "hops", "grape", "beer", "wine", "herbs", "hide", "leather", "ore", "coal", "iron", "tar"];
const stockOf = (b, r) => (b.stock && b.stock[r]) || 0;
const storesOk = () => BLDS.filter(b => b.kind === "store" && !b.gone && bWorks(b));
const keepStock = r => getRes(r) - storesOk().reduce((a, b) => a + stockOf(b, r), 0);
function normStock() { for (const r of RES4) { let over = -keepStock(r);
    if (over <= 1e-9) continue;   // потратили больше, чем было в крепости, — берём со складов, с полных
  for (const b of storesOk().sort((a, c) => stockOf(c, r) - stockOf(a, r))) { const t = Math.min(over, stockOf(b, r));
    b.stock[r] -= t;
    over -= t;
    if (over <= 1e-9) break; } } }
function destsFrom(d) { const out = d >= 0 && CD[d] < CINF ? [{ b: null, dist: CD[d] }] : [];
  for (const b of storesOk()) if (b.sd && d >= 0 && b.sd[d] < CINF) out.push({ b, dist: b.sd[d] });
  if (!out.length) out.push({ b: null, dist: 0 }); return out.sort((a, c) => a.dist - c.dist); }
const freeAt = (o, r) => Math.max(0, o.b ? storeCap(o.b, r) - stockOf(o.b, r) : CAP_KEEP[r] - keepStock(r));
function deliver(d, r, load) { normStock(); let left = load, got = 0;   // d — клетка, откуда считать близость
  // с мясом приходят шкуры (HIDE): доля копится в run.hideAcc, целые — тем же обозом
  if (r === "meat" && run) { const a = (run.hideAcc || 0) + load * HIDE.perMeat, n = Math.floor(a + 1e-9); run.hideAcc = a - n; if (n > 0) deliver(d, "hide", n); }
  for (const o of destsFrom(d)) { const t = Math.min(Math.floor(freeAt(o, r) + 1e-9), left); if (t <= 0) continue;
    if (o.b) { o.b.stock = o.b.stock || {}; o.b.stock[r] = stockOf(o.b, r) + t; }
    setRes(r, getRes(r) + t);
    got += t;
    left -= t;
    if (left <= 0) break; }
  overflow(r, left); return got; }
const destFor = (d, r) => { normStock(); const o = destsFrom(d).find(q => freeAt(q, r) >= 1); return o ? o.b : null; };
function storeTick() { for (const b of BLDS) { if (b.kind !== "store" || b.gone) continue; const ok = bWorks(b);
  if (b.ok !== false && !ok) { const lost = {};   // склад только что разбит — пропадает его доля запаса сверх крепости
    for (const r of RES4) { lost[r] = Math.round(stockOf(b, r));
      setRes(r, Math.max(0, getRes(r) - stockOf(b, r)));
      if (b.stock) b.stock[r] = 0; }   // что лежало в нём — то и пропало (05.12.2026)
    for (let j = 0; j < 16; j++) debris(b.x0 + Math.random() * b.size, 2 + Math.random() * 3, b.z0 + Math.random() * b.size, (Math.random() - 0.5) * 10, 6 + Math.random() * 6, (Math.random() - 0.5) * 10, 0.6, 1.2, Math.random() < 0.5 ? L3(150, 104, 62) : L3(180, 176, 190));
    hint(`<b>Склад разбит:</b> пропало ${lost.wood} дерева, ${lost.stone} камня${lost.food || lost.meat ? `, ${lost.food} пшеницы и ${lost.meat} мяса` : ""}. Предел запаса ниже, пока его не починят.`);
    updateHud(); }
  b.ok = ok; } }

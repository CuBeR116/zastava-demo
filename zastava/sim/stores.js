"use strict";
/* Ресурсы и склады: запасы, вместимость, доставка в ближайший склад с местом. */

/* Предел запаса (решено автором 02.12.2026: «склад увеличивает максимальный объём ресурсов; разрушат — игрок теряет ресурсы,
   это стимул держать склады близко, за тремя стенами»). Крепость держит CAP_KEEP, каждый целый склад — ещё CAP_STORE
   (×1,5 / ×2 по уровню). Сверх предела довезённое пропадает (в итоге ночи — сколько не влезло). Запас сверх крепости лежит
   по складам пропорционально их пределу; склад разбили — пропадает его доля [моя трактовка «теряет ресурсы»; открыто:
   может, всё]. Числа — ПРЕДЛОЖЕНО. */
// еда — тоже на складах (03.12.2026)
const CAP_KEEP = { wood: 300, stone: 200, food: 60, meat: 30 }, CAP_STORE = { wood: 300, stone: 200, food: 60, meat: 30 };
const storeCap = (b, r) => CAP_STORE[r] * LV.mul[bLv(b) - 1];
const capOf = r => { let c = CAP_KEEP[r]; for (const b of BLDS) if (b.kind === "store" && !b.gone && bWorks(b)) c += storeCap(b, r); return c; };
const lostFull = { wood: 0, stone: 0, food: 0, meat: 0 };
const getRes = r => r === "wood" ? wood : r === "stone" ? stone : r === "food" ? wheat : meat;
const setRes = (r, v) => { if (r === "wood") wood = v; else if (r === "stone") stone = v; else if (r === "food") wheat = v; else meat = v; };
function addRes(r, n) { const cur = getRes(r), got = Math.max(0, Math.min(n, capOf(r) - cur));
  setRes(r, cur + got);
  lostFull[r] += n - got;
  return got; }
/* Склады — свой запас (автор 05.12.2026: «обозы везут в ближайший склад; если он заполнен — ввезут в следующий»): у склада
   b.stock — что в нём лежит; в крепости — остальное (весь запас минус склады), предел крепости — CAP_KEEP. Обоз везёт в
   ближайший по пути обоза склад (крепость — тоже склад), где для его груза есть место; полон — в следующий; места нет нигде —
   пропало. Ночью обоз едет к выбранному складу (у склада своё поле пути, b.sd). Тратится запас сначала из крепости, потом
   из складов (normStock). Разбили склад — пропадает ровно то, что в нём лежало. */
const RES4 = ["wood", "stone", "food", "meat"];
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
  for (const o of destsFrom(d)) { const t = Math.min(Math.floor(freeAt(o, r) + 1e-9), left); if (t <= 0) continue;
    if (o.b) { o.b.stock = o.b.stock || {}; o.b.stock[r] = stockOf(o.b, r) + t; }
    setRes(r, getRes(r) + t);
    got += t;
    left -= t;
    if (left <= 0) break; }
  lostFull[r] += left; return got; }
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

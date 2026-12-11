"use strict";
/* Обозы: рейсы днём и ночью, доставка. */

/* ---------- зима: тепло углём и дровами (WINTER, data/balance.js) ---------- */
// тепла в час (в дровах): крепость и целые дома
// в лютый мороз — ×WXF.heat (sim/weather.js)
const heatNeed = () => (WINTER.keep + BLDS.reduce((a, b) => a + (b.kind === "house" && !b.gone && bWorks(b) ? WINTER.house : 0), 0)) * WXF.heat;
// угля кузницам на час работы — его на тепло не берут (кузница не встаёт молча; автор 11.12.2026)
const smithCoal = () => BLDS.reduce((a, b) => { const M = SUP[b.kind].make;
  return a + (M && M.in.coal && !b.gone && staffed(b) ? M.in.coal * Math.round(M.load * lvMul(b)) : 0); }, 0);
const heatCoalFree = () => Math.max(0, Math.floor(getRes("coal") - smithCoal() + 1e-9));
/* сколько уйдёт в час сейчас: уголь есть сверх кузницы — топят углём (coalK угля за дрова), нет — дровами; для шапки и окон */
function heatPlan() { const need = heatNeed(), coal = heatCoalFree() >= 1 || (run && run.heatBank > 0);
  return { need, coal: coal ? need * WINTER.coalK : 0, wood: coal ? 0 : need, smith: smithCoal() }; }
/* прошло hrs часов зимы: сперва уголь сверх нужд кузницы — кусками, тепло куска копится (run.heatBank); недостающее — дровами
   (дробь копится в run.heatAcc); не хватило дров — мёрзнут (run.cold). run.heatDay, run.heatDayC — сколько дерева и угля сожгли
   с прошлого итога части дня. Не зима — ничего. */
function heatHours(hrs) { if (!run || !winterOn()) { if (run) run.cold = false; return 0; } let burnt = 0, coal = 0;
  for (let h = 0; h < hrs; h++) { let need = heatNeed(), bank = run.heatBank || 0;
    while (bank < need - 1e-9 && heatCoalFree() >= 1) { setRes("coal", getRes("coal") - 1); coal++; bank += 1 / WINTER.coalK; }
    const fromBank = Math.min(bank, need); run.heatBank = bank - fromBank; need -= fromBank;
    const acc = (run.heatAcc || 0) + need, n = Math.floor(acc + 1e-9); run.heatAcc = acc - n;
    if (wood >= n) { wood -= n; burnt += n; run.cold = false; } else { burnt += wood; wood = 0; run.cold = true; } }
  if (burnt || coal) normStock(); run.heatDay = (run.heatDay || 0) + burnt; run.heatDayC = (run.heatDayC || 0) + coal; return burnt; }
/* мастерские (make у постройки: кузница — железо из руды и угля, кожевня — кожа из шкур; 08.12.2026): работают на месте, без
   обозов — каждый час суток, пока есть работники, сырьё на складе и место под товар; сырья нет — b.noIn */
function craftHours(hrs) { if (!run) return;
  for (const b of BLDS) { const M = SUP[b.kind].make; if (!M || b.gone) continue; b.noIn = false;
    for (let h = 0; h < hrs && staffed(b); h++) {
      let n = Math.min(Math.round(M.load * lvMul(b)), Math.floor(capOf(M.out) - getRes(M.out) + 1e-9));
      for (const r in M.in) n = Math.min(n, Math.floor(getRes(r) / M.in[r] + 1e-9));
      if (n <= 0) { b.noIn = Object.keys(M.in).some(r => getRes(r) < M.in[r]); break; }
      for (const r in M.in) setRes(r, getRes(r) - n * M.in[r]);
      addRes(M.out, n); b.made = (b.made || 0) + n;
      // попутный товар (углежог: смола вместе с углём)
      for (const r in M.by || {}) addRes(r, n * M.by[r]); } }
  normStock(); }
// час города: погода, тепло зимой и мастерские — и днём (partHaul), и ночью (supply, finishSupply)
function cityHours(hrs) { wxHours(hrs); heatHours(hrs); craftHours(hrs); }
// мёрзнут — обозы слабее (как голод)
const coldK = () => run && run.cold && winterOn() ? WINTER.coldK : 1;
/* ---------- обозы ---------- */
let carts = [], foodAcc = 0;
/* Сутки — 24 часа: день 14, ночь 10 (решено автором 03.12.2026). Обоз уходит каждый час: днём тварей нет — все 14 доходят,
   их засчитывают разом, когда нажали «К бою»; ночью 10 обозов идут под ордой и везут вдвое (ночная смена — чтобы постройку было
   выгодно не закрывать на ночь). Часы ночи — по стрелке часов: доля перебитых тварей (nightProg). Закрытая на ночь (b.closed) —
   ночью обозов не шлёт и тварей не тянет; днём работает как обычно. */
const DAY_H = 14, NIGHT_H = 10, NIGHT_K = 2;
const nightProg = () => N ? clamp(1 - (pending + n) / N, 0, 1) : 0;
/* Обозы — от района (sim/districts.js, автор 08.12.2026): груз за час — общий на район, обоз везёт не больше DISTR.cap,
   лишнее — следующими обозами; одиночная постройка — район из одной. Почему не везёт — у построек b.down, b.idle, b.cut. */
function sendCart(d) { for (const b of d.bs) if (!b.gone && !b.closed) b.sent++;
  const h = haulD(d, true); if (!h) return 0;
  const ks = distCarts(h);
  // ночью — к ближайшему складу с местом
  for (const k of ks) { k.dest = destFor((k.z | 0) * GW + (k.x | 0), k.res); carts.push(k); }
  return ks.length; }
/* День — три части (решено автором 03.12.2026: «каждую часть дня по одному скипать, и ресурсы будет давать»): утро 4 ч,
   день 5 ч, вечер 5 ч — всего DAY_H. «Дальше» пропускает текущую часть: её обозы доходят (днём тварей нет), дела магов
   этого отрезка в силе; над каждой постройкой всплывает зелёное «+N». «К бою» доигрывает остаток дня. */
const DAY_PART_H = [4, 5, 5];
// «+N» — над районом (у района из нескольких — над серединой)
function partHaul(hrs) { const got = []; cityHours(hrs); run.heatNH = 0;   // тепло зимой и мастерские за эти часы дня; счёт часов ночи — с нуля
  for (const d of districts()) { if (!SUP[d.kind].res) continue; let g = 0;
  for (let h = 0; h < hrs; h++) { const k = haulD(d, false);
    // в ближайший склад с местом
    if (k) { const c = k.doors[0][1]; deliver(c, k.res, k.load); g += k.load; } }
  const L = distLead(d, false); if (L) L.dayGot = (L.dayGot || 0) + g;
  if (g) got.push([distBig(d) ? distAnchor(d) : d.bs[0], g]); } return got; }
const plusHtml = (g, r) => `+${fmt(g)}<img src="${ICON[r]}" alt="">`;
function supply(dt) {
  const pr = nightProg();
  // зима: тепло по часам ночи (часы ночи — по стрелке, как рейсы обозов)
  { const nh = Math.min(NIGHT_H, Math.floor(pr * NIGHT_H + 1e-9)); if (nh > (run.heatNH || 0)) { cityHours(nh - (run.heatNH || 0)); run.heatNH = nh; } }
  // по рейсу района на каждый час ночи (обозов — сколько нужно под груз)
  for (const d of districts()) { const L = SUP[d.kind].res && distLead(d, true); if (!L || L.sent >= NIGHT_H) continue;
    if (pr >= L.sent / NIGHT_H && sendCart(d)) SND.play("cart_go", { at: [d.cx, d.cz] }); }
  for (const k of carts) { const c = (k.z | 0) * GW + (k.x | 0);
    let near = 0;
    // толпа рядом рвёт обоз: каждая мелкая — CART.bite в секунду, загонная — вчетверо
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) near += DEN[c + j * GW + i];
    k.hp -= near * CART.bite * dt;
    if (k.hp <= 0) { k.dead = true;
      k.b.lost++;
      SND.play("cart_break", { at: [k.x, k.z] });
      for (let j = 0; j < 10; j++) debris(k.x, 1.5, k.z, (Math.random() - 0.5) * 10, 5 + Math.random() * 8, (Math.random() - 0.5) * 10, 0.6, 0.6, k.res === "wood" ? L3(150, 100, 60) : L3(170, 165, 160));
      continue; }
    if (k.dest && (k.dest.gone || !bWorks(k.dest) || !k.dest.sd)) k.dest = null;   // склад разбили — к крепости
    const F = k.dest ? k.dest.sd : CD;
    if (F[c] === 0) { k.dead = true;
      deliver(c, k.res, k.load);
      k.b.got += k.load;
      UI.floatAt(k.x, k.z, plusHtml(k.load, k.res));
      SND.play("keep_gate");
      continue; }   // ночной обоз дошёл — «+N» у склада или крепости
    let best = F[c], tx_ = k.x, tz_ = k.z;
    for (let q = 0; q < 8; q++) { const t = c + NBZ[q] * GW + NBX[q];
      if (F[t] < best) { best = F[t]; tx_ = t % GW + 0.5; tz_ = ((t / GW) | 0) + 0.5; } }
    const dx = tx_ - k.x, dz = tz_ - k.z, l = Math.hypot(dx, dz);
    if (l > 1e-6) { const m = Math.min(l, CART.v * (ROAD[c] ? ROADS.speed : 1) * dt);
      k.x += dx / l * m;
      k.z += dz / l * m;
      k.ux = dx / l;
      k.uz = dz / l; } }   // по дороге — быстрее
  carts = carts.filter(k => !k.dead); }
function finishSupply() {   // ночь кончилась: оставшиеся рейсы и обозы в пути доходят — тварей больше нет
  // зима: тепло за оставшиеся часы ночи
  if ((run.heatNH || 0) < NIGHT_H) { cityHours(NIGHT_H - (run.heatNH || 0)); run.heatNH = NIGHT_H; }
  for (const k of carts) { deliver((k.z | 0) * GW + (k.x | 0), k.res, k.load); k.b.got += k.load; } carts = [];
  for (const d of districts()) { const L = SUP[d.kind].res && distLead(d, true); if (!L) continue;
    while (L.sent < NIGHT_H) { const n = sendCart(d);
      for (const k of carts.splice(carts.length - n, n)) { deliver((k.z | 0) * GW + (k.x | 0), k.res, k.load); k.b.got += k.load; } } } }

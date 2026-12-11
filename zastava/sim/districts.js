"use strict";
/* Районы: лесопилки, каменоломни, большая ферма, жилой район — из построек, рядом стоящих (не хранятся, выводятся). */

/* ===================== РАЙОНЫ =====================
   Решено автором 08.12.2026 («чтобы игрок не путался, какое здание за что отвечает»):
   - лесопилки, чьи круги рубки (reach) касаются или перекрываются, — один район лесопилок; каменоломни — так же, свой район.
     Граница района — объединение кругов; лес (скала) берётся по всей границе, ближний к постройкам первым; скорости
     складываются; лесопилке в глубине района не надо стоять у леса; район простаивает, только когда лес кончился во всей
     границе. Густота леса (sawK) — по всей границе;
   - фермы рядом (зазор между участками не больше DISTR.farmGap) сливаются в одну большую ферму: выход ×DISTR.farmMul[n−1]
     (2 — ×2,3, 3 — ×3,6, 4 — ×5; дальше — по +1 за ферму, без надбавки); работников — по WORK.farm на каждую;
   - работники — общие на район: людей не хватило — весь район работает на долю (staffK);
   - обоз везёт не больше DISTR.cap: район шлёт за час столько обозов, сколько нужно под груз;
   - жилой район: дома и городские постройки (CITY_KINDS), круг size/2 + DISTR.cityPad вокруг каждой; касаются — один район.
     Рынок и банк охватывают весь свой район (и свой круг, как раньше). Касание района — лист «есть / добавить» (ui/district.js).
   - скотные дворы рядом (как фермы, зазор не больше farmGap) — один большой скотный двор: выход ×farmMul, как у фермы;
     пастбище — общее: доля свободной земли по объединению кругов graze (автор 08.12.2026: «пастбище тоже объединить»);
   - охотники, чьи круги reach касаются, — общие угодья: дичь живёт на территории, рядом стоящие делят одну
     (автор 08.12.2026: «если они рядом — прироста нет, ведь дичи больше не станет в округе»). Угодья — объединение
     кругов: территорий t = площадь / площадь одного круга; груз = средний охотник × min(n, t) × min(1, лес / (250 · t)).
     Прежний запрет «охотник ближе apart — нельзя» снят: ставить можно, прибавки нет;
   - военный район (автор 08.12.2026: «для военных целей так же — кузница, полигон, караульная, лазарет»): караульни (и их
     виды II уровня — щитоносцы, копейщики, лучники), кузница, полигон, лазарет — круги, как у жилого района. Кузница,
     полигон и лазарет действуют на весь свой район (и на свой круг, как раньше). Касание района — лист, как у жилого.
   Числа — ПРЕДЛОЖЕНО. */
/* cityPad 6 → 10 клеток (2 м; автор 08.12.2026: «у районов маленькие границы — здания не влезают») */
const DISTR = { cap: 12, farmGap: 6, farmMul: [1, 2.3, 3.6, 5], cityPad: 10 };
// плотницкая — в жилом районе: дерево не жжёт, строители — жители (09.12.2026, ПРЕДЛОЖЕНО)
const CITY_KINDS = ["house", "market", "bank", "tavern", "bakery", "carp"];
// кожевня — тоже военный район: кожа идёт отрядам (08.12.2026)
const MIL_KINDS = ["hut", "drill", "smithy", "infirmary", "tannery"];
// ферма хмеля и виноградник — свои большие фермы: сливаются только фермы одной культуры (CROPS, data/balance.js; 08.12.2026)
// рудник — как каменоломня: район по кругам выработки, скала в границе кончается (ROCK_G; автор 08.12.2026)
const ROCK_G = { quarry: 1, mine: 1 };
const DIST_OF = { saw: "saw", quarry: "quarry", mine: "mine", farm: "farm", hops: "hops", vine: "vine", herb: "herb", tannery: "mil", pasture: "pasture", hunt: "hunt", house: "city", market: "city", bank: "city", tavern: "city", bakery: "city", carp: "city",
  hut: "mil", shield: "mil", spear: "mil", archer: "mil", drill: "mil", smithy: "mil", infirmary: "mil" };
const DIST_RU = { saw: "Район лесопилок", quarry: "Район каменоломен", mine: "Район рудников", farm: "Большая ферма", hops: "Большая ферма хмеля", vine: "Большой виноградник", herb: "Большая ферма трав", pasture: "Большой скотный двор", hunt: "Охотничьи угодья", city: "Жилой район", mil: "Военный район" };
// большая ферма: множитель выхода за n ферм
const farmMulOf = n => n <= 0 ? 0 : n <= DISTR.farmMul.length ? DISTR.farmMul[n - 1] : DISTR.farmMul[DISTR.farmMul.length - 1] + (n - DISTR.farmMul.length);
const bCx = b => b.x0 + b.size / 2;
const bCz = b => b.z0 + b.size / 2;
const cityR = b => b.size / 2 + DISTR.cityPad;
const reachOfKind = k => k === "saw" ? SUP.saw.reach : ROCK_G[k] ? SUP[k].reach : k === "hunt" ? SUP.hunt.reach : k === "pasture" ? SUP.pasture.graze : 0;
// клеток в одном круге радиуса R (как считает distScan) — мера одной территории охотника
const circleCells = R => { let n = 0; for (let z = -Math.ceil(R); z <= R; z++) for (let x = -Math.ceil(R); x <= R; x++) if ((x + 0.5) ** 2 + (z + 0.5) ** 2 <= R * R) n++; return n; };
let huntCircle = 0;
/* касаются ли две постройки одной группы */
function distTouch(g, a, b) {
  if (g === "saw" || ROCK_G[g] || g === "hunt") { const R = reachOfKind(g); return Math.hypot(bCx(a) - bCx(b), bCz(a) - bCz(b)) <= 2 * R; }
  if (CROPS[g] || g === "pasture") { const gx = Math.abs(bCx(a) - bCx(b)) - (a.size + b.size) / 2, gz = Math.abs(bCz(a) - bCz(b)) - (a.size + b.size) / 2;
    return Math.max(gx, gz) <= DISTR.farmGap; }
  return Math.hypot(bCx(a) - bCx(b), bCz(a) - bCz(b)) <= cityR(a) + cityR(b); }
let distCache = [], distSig = null;
const DIST_B = new WeakMap();
// постройка взята из листа жилого района: ставить только внутри его границы ({ b — постройка района, kind }; ui/district.js)
let distPlace = null;
/* Районы — пересчёт, когда постройки сменились (сигнатура: вид и место живых). Район: { g, kind, bs, cx, cz, key }. */
function districts() {
  let sig = "";
  for (const b of BLDS) if (!b.gone && (DIST_OF[b.kind] || SUP[b.kind].res)) sig += b.kind + b.x0 + "," + b.z0 + ";";
  if (sig === distSig) return distCache;
  distSig = sig; distCache = [];
  const live = BLDS.filter(b => !b.gone && (DIST_OF[b.kind] || SUP[b.kind].res));
  const par = live.map((_, i) => i), find = i => par[i] === i ? i : (par[i] = find(par[i]));
  for (let i = 0; i < live.length; i++) { const g = DIST_OF[live[i].kind]; if (!g) continue;
    for (let j = i + 1; j < live.length; j++) if (DIST_OF[live[j].kind] === g && distTouch(g, live[i], live[j])) par[find(j)] = find(i); }
  const by = new Map();
  live.forEach((b, i) => { const r = find(i); if (!by.has(r)) by.set(r, []); by.get(r).push(b); });
  for (const bs of by.values()) { const g = DIST_OF[bs[0].kind] || bs[0].kind;
    const d = { g, kind: bs[0].kind, bs, cx: bs.reduce((a, b) => a + bCx(b), 0) / bs.length, cz: bs.reduce((a, b) => a + bCz(b), 0) / bs.length, key: "d" + BLDS.indexOf(bs[0]) };
    for (const b of bs) DIST_B.set(b, d);
    distCache.push(d); }
  return distCache; }
const distOf = b => { districts(); return DIST_B.get(b) || null; };
// район из нескольких — с общей границей и значком в середине
const distBig = d => d && d.bs.filter(b => !b.gone).length > 1;
/* Клетки границы района (лес или скала) — объединение кругов reach; один проход по каждой клетке. take — сколько взять,
   ближние к постройкам района первыми; без take — { n, area } (сколько и площадь границы). */
let dStamp = null, dTick = 0;
function distScan(d, test, take, from) { const R = reachOfKind(d.g), out = []; let n = 0, area = 0;
  if (!dStamp) dStamp = new Uint32Array(NC);
  if (++dTick >= 0xfffffff0) { dStamp.fill(0); dTick = 1; }
  const bs = d.bs.filter(b => !b.gone), src = from || bs;
  for (const b of bs) { const cx = bCx(b), cz = bCz(b);
    for (let z = Math.floor(cz - R); z <= cz + R; z++) for (let x = Math.floor(cx - R); x <= cx + R; x++) {
      if (x < 1 || z < 1 || x >= GW - 1 || z >= GH - 1) continue;
      const c = z * GW + x; if (dStamp[c] === dTick || (x + 0.5 - cx) ** 2 + (z + 0.5 - cz) ** 2 > R * R) continue;
      dStamp[c] = dTick; area++;
      if (!test(c)) continue; n++;
      if (take) { let m = 1e9; for (const o of src) m = Math.min(m, (x + 0.5 - bCx(o)) ** 2 + (z + 0.5 - bCz(o)) ** 2); out.push([m, c]); } } }
  if (take) { out.sort((a, b) => a[0] - b[0]); return out.slice(0, take).map(v => v[1]); }
  return { n, area }; }
const isWood = c => FOR[c] && PASS[c];
/* пастбище: свободная земля — без леса, скал, стен и чужих построек (свои дворы района — пастбище, как у одного freeAround) */
const grazeTest = d => { const ids = new Set(d.bs.map(b => BLDS.indexOf(b) + 1)); return c => PASS[c] && !FOR[c] && (!PALHP[c] || ids.has(BID[c])); };
/* что в границе: лес, скала, лес для дичи, свободная земля (кэш на полсекунды — для подписей; обоз считает заново) */
function distStock(d, fresh) { const T = { saw: isWood, quarry: rockFor("quarry"), mine: rockFor("mine"), hunt: c => FOR[c], pasture: null }; if (!(d.g in T)) return null;
  const t = performance.now();
  if (!fresh && d.stockT && t - d.stockT < 500) return d.stock;
  d.stockT = t; return d.stock = distScan(d, T[d.g] || grazeTest(d)); }
/* густота леса по границе района: как sawK у одной лесопилки */
const distSawK = d => { const s = distStock(d); return s && s.area ? Math.min(2, s.n / s.area / SAW_DENSE) : 0; };
/* Груз района за час (дневной, до работников и голода). night — без закрытых на ночь; over — { b, lv }: если бы b была
   уровня lv (для «Улучшить»). Лесопилка: груз каждой — от густоты леса по всей границе, не меньше 1, пока лес есть. */
// virt — постройка, которую ещё несут (distWith): считается целой
// ферма после смены культуры сеет (b.sow часов) — в груз не идёт (08.12.2026)
// DIST_SKIP — постройки, что сейчас работают от этера (haulD): в груз от леса и скал не идут
let DIST_SKIP = null;
function distLoad(d, night, over) { const bs = d.bs.filter(b => !b.gone && (b.virt || bWorks(b)) && (!night || !b.closed) && !(b.sow > 0) && !(DIST_SKIP && DIST_SKIP.has(b))); if (!bs.length) return 0;
  const lvOf = b => over && over.b === b ? over.lv : bLv(b), base = b => SUP[b.kind].load * LV.mul[lvOf(b) - 1] * (1 + ACAD.yield);
  if (d.g === "saw") { const k = distSawK(d); if (k <= 0) return 0;
    return bs.reduce((a, b) => a + Math.max(1, Math.round(base(b) * k)), 0); }
  if (ROCK_G[d.g]) return distStock(d).n ? bs.reduce((a, b) => a + Math.round(base(b)), 0) : 0;
  // большая ферма — дробно (1 пшеница × 2,3 = 2,3 в час): доля копится от часа к часу (haulD, b.acc)
  if (CROPS[d.g]) { const sum = bs.reduce((a, b) => a + base(b), 0); return sum * farmMulOf(bs.length) / bs.length; }
  // большой скотный двор — надбавка как у фермы, пастбище — общее (70 % свободной земли — полное)
  if (d.g === "pasture") { const s = distStock(d), sum = bs.reduce((a, b) => a + base(b), 0);
    return s.area ? sum * farmMulOf(bs.length) / bs.length * Math.min(1, s.n / s.area / 0.7) : 0; }
  // угодья: дичь — на территории; охотники рядом делят одну (250 клеток леса на территорию — дичи вдоволь)
  if (d.g === "hunt") { const s = distStock(d); if (!s.area) return 0; if (!huntCircle) huntCircle = circleCells(SUP.hunt.reach);
    const t = s.area / huntCircle, n = bs.length, avg = bs.reduce((a, b) => a + base(b), 0) / n;
    return avg * Math.min(n, t) * Math.min(1, s.n / (250 * t)); }
  return bs.reduce((a, b) => a + loadOf(over && over.b === b ? { ...b, lv: over.lv } : b), 0); }
/* Работники района: сколько есть из нужных — общая доля (1 — полный набор) */
function distStaffK(d) { let need = 0, got = 0;
  for (const b of d.bs) if (!b.gone) { need += WORK[b.kind] || 0; got += b.staff || 0; }
  return need ? got / need : 1; }
const distNeed = d => d.bs.reduce((a, b) => a + (b.gone ? 0 : WORK[b.kind] || 0), 0);
const distStaff = d => d.bs.reduce((a, b) => a + (b.gone ? 0 : b.staff || 0), 0);
/* откуда выходит обоз района: дверь работающей постройки, ближайшая к крепости по пути обоза */
function distDoors(d, night) { const out = [];
  for (const b of d.bs) { if (b.gone || !bWorks(b) || (night && b.closed)) continue; const c = doorOf(b); if (c >= 0) out.push([b, c]); }
  return out; }
/* Груз за час: { load, doors } или null (и почему — у построек района b.down, b.idle, b.cut, b.noHands) */
function haulD(d, night) { const bs = d.bs.filter(b => !b.gone && (!night || !b.closed)); if (!bs.length) return null;
  const ok = bs.filter(b => bWorks(b)); for (const b of bs) if (!bStands(b)) b.down++;
  // час посева прошёл (смена культуры — ui/popup.js)
  for (const b of ok) if (b.sow > 0) b.sow--;
  if (!ok.length) return null;
  // хмель и виноград — без обоза, прямо в переработку своего района (sim/areas.js, автор 09.12.2026)
  if (INNER_RES[SUP[d.kind].res]) return innerHaul(d, ok, night);
  // IV у взятого источника этера (sim/ether.js): эти — из этера, без вырубки и выработки и без простоя; остальные — как были
  const eth = etherOk(d, ok), nat = eth.length ? ok.filter(b => !eth.includes(b)) : ok;
  if (d.g === "saw" || ROCK_G[d.g]) { if (!distStock(d, true).n && !eth.length) { for (const b of ok) b.idle = true; return null; } }
  // дичи или пастбища нет — простой
  if ((d.g === "hunt" || d.g === "pasture") && distLoad(d, night) <= 0 && !eth.length) { for (const b of ok) b.idle = true; return null; }
  const doors = distDoors(d, night); if (!doors.length) { for (const b of ok) b.cut = true; return null; }
  // зимой без дров жители мёрзнут — обозы слабее (coldK, sim/supply.js)
  const k = (d.bs.length > 1 ? distStaffK(d) : staffK(d.bs[0])) * (run.popHungry ? POP.hungryK : 1) * coldK();
  if (k <= 0) { for (const b of ok) b.noHands = true; return null; }
  /* груз — дробью: доля обоза (недобор работников, большая ферма) не теряется, а копится у головной постройки (b.acc) */
  // от леса, скал, дичи — только постройки без этера (DIST_SKIP); этер — свой груз
  DIST_SKIP = eth.length ? new Set(eth) : null; const natL = distLoad(d, night); DIST_SKIP = null; const ethL = etherLoad(eth);
  const raw = (natL + ethL) * (night ? NIGHT_K : 1) * k; if (raw <= 0) { for (const b of ok) b.noHands = true; return null; }
  const L = distLead(d, night), acc = (L.acc || 0) + raw; let load = Math.floor(acc + 1e-9); L.acc = acc - load;
  if (load <= 0) return null;
  /* переработка (пивоварня, винодельня; 08.12.2026): на единицу товара — rate сырья со склада; сырья меньше — груз меньше,
     нет совсем — стоит (b.noIn) */
  // хмель и виноград — из своего скрытого запаса (b.inp), потом со склада (sim/areas.js)
  { const S = SUP[d.kind]; if (S.from) { const inner = INNER_RES[S.from], can = Math.floor((inner ? innerHave(ok, S.from) : getRes(S.from)) / S.rate + 1e-9), room = Math.floor(capOf(S.res) - getRes(S.res) + 1e-9);
      // склад товара полон — сырьё не тратим (b.full)
      for (const b of ok) { b.noIn = can <= 0; b.full = can > 0 && room <= 0; }
      if (can <= 0 || room <= 0) { L.acc = 0; return null; }
      load = Math.min(load, can, room); let need = load * S.rate;
      if (inner) for (const b of ok) { const t = Math.min(need, b.inp || 0); b.inp = (b.inp || 0) - t; need -= t; }
      if (need > 0) setRes(S.from, getRes(S.from) - need); normStock(); } }
  // вырубка и выработка — по всей границе: fell (mine) каждой работающей, ближние к постройкам первыми
  // от этера — не рубят и не выламывают; этер источников — за свою долю груза
  if (d.g === "saw" && nat.length) { for (const c of distScan(d, isWood, nat.reduce((a, b) => a + SUP.saw.fell, 0), ok)) clearForest(c); mineAfter(); d.stockT = 0; }
  if (ROCK_G[d.g] && nat.length) { for (const c of distScan(d, rockFor(d.g), nat.reduce((a, b) => a + SUP[b.kind].mine, 0), ok)) mineRock(c); mineAfter(); d.stockT = 0; }
  if (ethL > 0) etherDrain(load * ethL / (natL + ethL) * ETHSRC.per);
  for (const b of ok) { b.idle = false; b.cut = false; b.noHands = false; }
  return { load, doors, res: SUP[d.kind].res }; }
/* груз — на обозы не больше DISTR.cap: поровну, по дверям построек района по кругу */
function distCarts(h) { const n = Math.max(1, Math.ceil(h.load / DISTR.cap)), out = [];
  for (let i = 0; i < n; i++) { const [b, c] = h.doors[i % h.doors.length], load = Math.floor(h.load / n) + (i < h.load % n ? 1 : 0);
    if (load > 0) out.push({ b, x: c % GW + 0.5, z: ((c / GW) | 0) + 0.5, hp: CART.hp, load, res: h.res }); }
  return out; }
// головная постройка района — у неё счёт рейсов ночи (sent); закрытые на ночь не в счёт
const distLead = (d, night) => d.bs.find(b => !b.gone && (!night || !b.closed)) || null;
// точка для «+N» над районом — та же постройка, что держит значок района (distHub)
const distAnchor = d => distHub(d) || d.bs[0];
/* Можно ли сейчас возить: есть целая постройка, путь обоза и лес (скала) в границе */
/* хмель (виноград) идёт этой переработке: работающая ферма в одном районе с ней везёт ей сырьё (innerHaul). Запас у
   пивоварни тут же уходит в пиво, поэтому «есть ли сейчас 2 хмеля» — плохая мерка: метка краснела, хотя пиво шло
   (автор 10.12.2026: «почему пивной и винный район показываются красным уведомлением?») */
const innerFed = d => { const r = SUP[d.kind].from; if (!INNER_RES[r]) return false;
  return BLDS.some(f => !f.gone && bWorks(f) && SUP[f.kind].res === r && innerConsumers([f], r).some(o => d.bs.includes(o)) && distLoad(distOf(f), false) > 0); };
function canHaulD(d) { if (!d.bs.some(b => !b.gone && bWorks(b))) return false;
  // хмель и виноград — без обоза: нужна переработка в районе, путь обоза не нужен
  if (INNER_RES[SUP[d.kind].res]) return distLoad(d, false) > 0 && innerConsumers(d.bs.filter(b => !b.gone && bWorks(b)), SUP[d.kind].res).length > 0;
  if (!distDoors(d, false).length) return false;
  if (d.g === "saw" || ROCK_G[d.g]) return distStock(d).n > 0;
  if (CROPS[d.g]) return distLoad(d, false) > 0;
  // переработке нужно сырьё на складе
  if (SUP[d.kind].from && ((INNER_RES[SUP[d.kind].from] ? innerHave(d.bs, SUP[d.kind].from) < SUP[d.kind].rate && !innerFed(d) : getRes(SUP[d.kind].from) < SUP[d.kind].rate) || getRes(SUP[d.kind].res) >= capOf(SUP[d.kind].res))) return false;
  return distLoad(d, false) > 0; }
function distWhy(d) { const b0 = d.bs.find(b => !b.gone);
  // строится (sim/roads.js, bRising) — не «разрушена»
  if (!d.bs.some(b => !b.gone && bWorks(b))) return d.bs.some(b => !b.gone && bRising(b) && bStands(b)) ? "строится" : d.bs.length > 1 ? "все разрушены" : "разрушена";
  if (INNER_RES[SUP[d.kind].res] && !(distLoad(d, false) > 0)) return "сеют новую культуру";
  if (INNER_RES[SUP[d.kind].res] && !innerConsumers(d.bs.filter(b => !b.gone && bWorks(b)), SUP[d.kind].res).length) return SUP[d.kind].res === "hops" ? "нет пивоварни в районе — поставьте рядом" : "нет винодельни в районе — поставьте рядом";
  if (!distDoors(d, false).length) return "обозу нет пути";
  if ((d.g === "saw" || ROCK_G[d.g]) && !distStock(d).n) return d.g === "saw" ? "лес в границе кончился" : d.g === "mine" ? "жила выработана — ставьте рудник у другой рыжей жилы" : "камень в границе кончился";
  if (d.g === "hunt" && !(distLoad(d, false) > 0)) return "дичи нет — мало леса вокруг";
  if (d.g === "pasture" && !(distLoad(d, false) > 0)) return "пастбища нет — вокруг лес, скалы или постройки";
  if (CROPS[d.g] && !(distLoad(d, false) > 0)) return "сеют новую культуру";
  if (SUP[d.kind].from && INNER_RES[SUP[d.kind].from] && innerHave(d.bs, SUP[d.kind].from) < SUP[d.kind].rate && !innerFed(d)) return SUP[d.kind].from === "hops" ? "нет хмеля — нужна ферма хмеля рядом" : "нет винограда — нужен виноградник рядом";
  // хмель и виноград — не со склада, а с фермы района (innerFed): про склад не пишем
  if (SUP[d.kind].from && !INNER_RES[SUP[d.kind].from] && getRes(SUP[d.kind].from) < SUP[d.kind].rate) return `нет ${RES_GEN[SUP[d.kind].from]} на складе`;
  if (SUP[d.kind].from && getRes(SUP[d.kind].res) >= capOf(SUP[d.kind].res)) return `склад ${RES_GEN[SUP[d.kind].res]} полон`;
  if (b0 && WORK[b0.kind] && !(distStaff(d) > 0)) return "нет работников — нужен дом";
  return ""; }
/* Жилой район: точка внутри границы (объединение кругов) */
const inCity = (d, x, z) => d.bs.some(b => !b.gone && Math.hypot(x - bCx(b), z - bCz(b)) <= cityR(b));
/* участок x0, z0, стороной B касается границы района (ближняя к постройке района точка участка — в её круге): новая постройка
   встаёт краем на границу и сама её расширяет — её круг заходит на круг района, значит она в районе */
const cityTouch = (d, x0, z0, B) => d.bs.some(b => !b.gone && Math.hypot(clamp(bCx(b), x0, x0 + B) - bCx(b), clamp(bCz(b), z0, z0 + B) - bCz(b)) <= cityR(b));
// жилой или военный район под точкой (у них лист по касанию)
const cityAt = (x, z) => districts().find(d => (d.g === "city" || d.g === "mil") && inCity(d, x, z)) || null;
// одна ли жилая округа у двух построек (рынок и банк охватывают весь свой район)
const sameCity = (a, b) => { const d = distOf(a); return !!d && d.g === "city" && d === distOf(b); };
// один ли военный район (кузница, полигон, лазарет действуют на весь свой район)
const sameMil = (a, b) => { const d = distOf(a); return !!d && d.g === "mil" && d === distOf(b); };
/* точка на границе района по направлению ang от середины — для значков услуг */
function cityEdge(d, ang) { const ux = Math.cos(ang), uz = Math.sin(ang); let r = 0;
  for (let s = 0; s < 400 && inCity(d, d.cx + ux * r, d.cz + uz * r); s++) r += 1;
  return [d.cx + ux * r, d.cz + uz * r]; }
/* район, каким он станет, если поставить kind углом в (x0, z0): соседние районы той же группы + она; null — ни с кем */
function distWith(kind, x0, z0, self) { const g = DIST_OF[kind]; if (!g) return null;
  const me = { kind, x0, z0, size: SUP[kind].size, cells: [], total: 1, lv: self ? self.lv : 1, virt: true };
  const near = districts().filter(d => d.g === g && d.bs.some(b => b !== self && !b.gone && distTouch(g, me, b)));
  if (!near.length) return null;
  return { g, kind, near, bs: [...near.flatMap(d => d.bs.filter(b => b !== self && !b.gone)), me] }; }
/* подпись, пока несут постройку: войдёт ли в район и что изменится */
function distJoinNote(kind, x0, z0, self) { const g = DIST_OF[kind]; if (!g || g === "city") return "";
  const d = distWith(kind, x0, z0, self); if (!d) return "";
  const n = d.bs.length;
  if (CROPS[g]) return ` · <b>${DIST_RU[g].toLowerCase()} из ${n}: ×${fmt1(farmMulOf(n))}</b>`;
  if (g === "pasture") { const s = distStock(d, true); return ` · <b>большой скотный двор из ${n}: ×${fmt1(farmMulOf(n))}, пастбище ${s.area ? Math.round(s.n / s.area * 100) : 0} %</b>`; }
  // угодья общие: сколько мяса в час было у соседей и сколько станет со всеми вместе
  if (g === "hunt") { const was = d.near.reduce((a, q) => a + distLoad(q, false), 0), now = distLoad(d, false);
    return ` · <b>угодья общие: мяса в час ${fmt1(was)} → ${fmt1(now)}</b>`; }
  // военный и прочие районы без запаса (distStock — null): только «войдёт в район» (автор 08.12.2026: падало на полигоне)
  if (g !== "saw" && !ROCK_G[g]) return ` · <b>войдёт в ${DIST_RU[g].toLowerCase()} (${n})</b>`;
  const st = distStock(d, true), what = g === "saw" ? `лес в границе ${st.area ? Math.round(st.n / st.area * 100) : 0} %` : `скал в границе ${st.n}`;
  return ` · <b>войдёт в ${DIST_RU[g].toLowerCase()} (${n}): ${what}</b>`; }
/* лесопилка и каменоломня у района: лес (скала) нужен в границе района, а не у неё самой */
// пастбище большого двора — доля свободной земли по общей границе (для spotOf)
const distGrazeFrac = (kind, x0, z0, self) => { const d = kind === "pasture" && distWith(kind, x0, z0, self); if (!d) return 0; const s = distStock(d, true); return s.area ? s.n / s.area : 0; };
const distHasStock = (kind, x0, z0, self) => { const d = (kind === "saw" || ROCK_G[kind]) && distWith(kind, x0, z0, self); return !!d && distStock(d, true).n > 0; };
/* Значки районов днём (ui: prodSpots): у района снабжения из нескольких — значок дела в середине (серый с красной меткой,
   если не работает); у жилого района — жители в середине и значки услуг (рынок, банк, таверна, пекарня) на границе. */
const CITY_SVC = ["market", "bank", "tavern", "bakery", "carp"], MIL_SVC = ["smithy", "drill", "infirmary", "tannery"];
// значок района — над постройкой района, ближайшей к его середине (середина может прийтись на крепость или чужой район)
const distHub = d => d.bs.filter(b => !b.gone).reduce((a, b) => !a || (bCx(b) - d.cx) ** 2 + (bCz(b) - d.cz) ** 2 < (bCx(a) - d.cx) ** 2 + (bCz(a) - d.cz) ** 2 ? b : a, null);
function distSpots() { const out = [];
  for (const d of districts()) { if (!distBig(d)) continue;
    const h = distHub(d), at = h && VOXM[h.kind] ? { x: bCx(h), z: bCz(h), y: vTop(voxOf(h)) + 3, scr: pinOver(h) } : { x: d.cx, z: d.cz, y: 14 };
    // жилой — жители в середине, военный — щит стражи; услуги — значками на границе
    if (d.g === "city" || d.g === "mil") { out.push({ id: "c" + d.key, ...at, icon: d.g === "city" ? ICON.people : "./ui/r_guard.webp", off: false, dist: true });
      const kinds = (d.g === "city" ? CITY_SVC : MIL_SVC).filter(k => d.bs.some(b => b.kind === k && !b.gone));
      kinds.forEach((k, i) => { const [x, z] = cityEdge(d, -Math.PI / 2 + (i - (kinds.length - 1) / 2) * 0.6), ok = d.bs.some(b => b.kind === k && !b.gone && bWorks(b));
        out.push({ id: "c" + d.key + k, x, z, y: 3, icon: ICON["b_" + k] || ICON[TOOLS[k].art], off: !ok, svc: true }); });
      continue; }
    if (!PROD_ICON[d.kind]) continue;
    out.push({ id: "d" + d.key, ...at, icon: ICON[PROD_ICON[d.kind]], off: !canHaulD(d), dist: true }); }
  return out; }

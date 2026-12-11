"use strict";
/* Районы, нарисованные игроком: граница линией, как стена; растёт вместе со зданиями; переработка — только в районе. */

/* ===================== НАРИСОВАННЫЕ РАЙОНЫ =====================
   Автор 09.12.2026: «у нас же зданий уже много. А если нам сделать, что игрок рисует границы районов? Винный район, пивной
   район. И при клике на район, сразу показывает, какие здания можно построить»; «Я бы взял 1 и 2. Рисуешь, и границы растут
   вместе со зданиями»; «Здания цепочки я бы разрешил строить только базовые. Например, ферма. И по ней уже остальные
   достают»; «Жилой и военный тоже рисуем, но, как сейчас, она может расширяться от других зданий и менять его
   специальность»; «Рисуем как стену давай». Как устроено [числа и список типов — ПРЕДЛОЖЕНО]:
   - район: тип (AREA_T) и контуры — замкнутые линии, проведённые пальцем, как стена (run.areas, хранится в сохранении).
     Лист стройки, раздел «Районы»: плитка типа — в руку; палец обводит место, отпустили — линия замыкается, внутри — район.
     Обвод, начатый внутри района того же типа, добавляет ему контур; «Снести» по району убирает контур под пальцем;
   - граница растёт вместе со зданиями: постройка его типа, что касается района (или другой его постройки), входит в него,
     граница охватывает её кругом size/2 + DISTR.cityPad — как у жилого района;
   - базовые постройки цепочек (ферма хмеля, виноградник, рудник, охотник, скотный двор, ферма трав) ставят где угодно, из
     общего листа; каждая сама держит район своей цепочки вокруг себя (areaOfBase), даже без обвода;
   - переработку (AREA_DERIVED: пивоварня, винодельня, углежог, кожевня) — только в районе своей цепочки: в общем листе
     стройки её нет, её берут из листа района (касание района или земли у базовой постройки), ставят у его границы;
   - специальность района меняют в его листе — ряд значков типов (моя трактовка «менять его специальность»: вручную;
     постройки другого типа остаются, но из района выпадают);
   - выгоды от района, кроме порядка, пока нет [открыто: например, сырьё внутри района идёт в переработку без обоза].
   Авто-районы (sim/districts.js: слияние ферм, общие работники, лист жилого и военного) — как были, рисованные — слой над ними. */
// pts — точек в контуре не больше (шейдер: всего AREA.vmax на район), minA — меньше этой площади (клеток) обвод не считается
const AREA = { pts: 32, vmax: 96, polys: 3, minA: 150, step: 1.5 };
// тип → название, цвет границы, значок (ключ ICON), какие постройки в нём
const AREA_T = {
  city: { ru: "Жилой район", col: [0.98, 0.62, 0.42], icon: "b_house", kinds: ["house", "market", "bank", "tavern", "bakery", "carp"] },
  mil: { ru: "Военный район", col: [0.9, 0.34, 0.3], icon: "b_hut", kinds: ["hut", "drill", "smithy", "infirmary", "tannery"] },
  food: { ru: "Хлебный район", col: [0.86, 0.68, 0.3], icon: "food", kinds: ["farm", "pasture", "canteen", "bakery"] },
  wine: { ru: "Винный район", col: [0.66, 0.36, 0.62], icon: "wine", kinds: ["vine", "winery"] },
  beer: { ru: "Пивной район", col: [0.62, 0.78, 0.32], icon: "beer", kinds: ["hops", "brewery"] },
  iron: { ru: "Рудный район", col: [0.76, 0.6, 0.48], icon: "iron", kinds: ["mine", "smithy"] },
  // углежог жжёт дерево — у лесопилки (09.12.2026)
  wood: { ru: "Лесной район", col: [0.55, 0.85, 0.35], icon: "wood", kinds: ["saw", "coaler"] },
  leather: { ru: "Кожевенный район", col: [0.74, 0.5, 0.3], icon: "leather", kinds: ["hunt", "pasture", "tannery"] },
  herb: { ru: "Травяной район", col: [0.5, 0.82, 0.5], icon: "herbs", kinds: ["herb", "infirmary"] } };
// переработка — только в районе своей цепочки; базовая постройка цепочки — сама держит её район
const AREA_DERIVED = { brewery: "beer", winery: "wine", coaler: "wood", tannery: "leather" };
const AREA_BASE = { hops: "beer", vine: "wine", mine: "iron", hunt: "leather", pasture: "leather", herb: "herb", saw: "wood" };
// виды гарнизона II уровня — в военном районе, как караульня
const areaKindOk = (t, k) => AREA_T[t].kinds.includes(k) || (t === "mil" && SPEC.hut.includes(k));
const areas = () => (run ? run.areas || (run.areas = []) : []);
// инструмент в руке «a_<тип>» — обвод района
const areaTool = k => typeof k === "string" && k.startsWith("a_") && AREA_T[k.slice(2)] ? k.slice(2) : null;
/* --- геометрия контура --- */
function inPoly(P, x, z) { let c = false;
  for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const [xi, zi] = P[i], [xj, zj] = P[j];
    if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) c = !c; }
  return c; }
function polyDist(P, x, z) { let d = 1e9;
  for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const [ax, az] = P[j], [bx, bz] = P[i], ex = bx - ax, ez = bz - az, l = ex * ex + ez * ez;
    const t = l ? Math.max(0, Math.min(1, ((x - ax) * ex + (z - az) * ez) / l)) : 0; d = Math.min(d, Math.hypot(x - ax - ex * t, z - az - ez * t)); }
  return d; }
const polyArea = P => Math.abs(P.reduce((s, [x, z], i) => { const [x2, z2] = P[(i + 1) % P.length]; return s + x * z2 - x2 * z; }, 0)) / 2;
// постройка (x0, z0, сторона B) касается контура: середина или угол внутри, или край контура проходит через участок
const rectInPoly = (P, x0, z0, B) => [[x0, z0], [x0 + B, z0], [x0, z0 + B], [x0 + B, z0 + B], [x0 + B / 2, z0 + B / 2]].some(([x, z]) => inPoly(P, x, z)) || polyDist(P, x0 + B / 2, z0 + B / 2) <= B * 0.71;
const rectDist = (x0, z0, B, x, z) => Math.hypot(Math.max(x0 - x, 0, x - x0 - B), Math.max(z0 - z, 0, z - z0 - B));
/* контур из пути пальца: точки не ближе AREA.step, прорежены до AREA.pts */
function polyOf(path) { if (path.length < 3) return null; let P = path;
  if (P.length > AREA.pts) { const k = P.length / AREA.pts; P = Array.from({ length: AREA.pts }, (_, i) => P[Math.floor(i * k)]); }
  return P.map(([x, z]) => [Math.round(x * 10) / 10, Math.round(z * 10) / 10]); }
/* --- состав района --- */
/* Постройки района: его типа, касаются контура или уже вошедших (круг cityR) — по цепочке. У района от базовой постройки
   (a.base) — начиная с неё. Кэш — по подписи построек и контуров. */
function areaMembers(a) { const sig = BLDS.length + ":" + BLDS.filter(b => b.gone).length + ":" + a.t + ":" + (a.v || 0) + ":" + BLDS.reduce((s, b) => s + (b.gone ? 0 : b.x0 * 3 + b.z0), 0);
  if (a._sig === sig && a._m) return a._m;
  const cand = BLDS.filter(b => !b.gone && areaKindOk(a.t, b.kind)), out = a.base && !a.base.gone ? [a.base] : [];
  let grew = true;
  while (grew) { grew = false;
    for (const b of cand) { if (out.includes(b)) continue;
      if ((a.ps || []).some(P => rectInPoly(P, b.x0, b.z0, b.size)) || out.some(o => rectDist(b.x0, b.z0, b.size, bCx(o), bCz(o)) <= cityR(o))) { out.push(b); grew = true; } } }
  for (const [k, v] of [["_m", out], ["_sig", sig]]) Object.defineProperty(a, k, { value: v, writable: true, enumerable: false, configurable: true });
  return out; }
const areaCircles = a => areaMembers(a).map(b => [bCx(b), bCz(b), cityR(b)]);
const inArea = (a, x, z) => (a.ps || []).some(P => inPoly(P, x, z)) || areaCircles(a).some(([cx, cz, r]) => Math.hypot(x - cx, z - cz) <= r);
// район от базовой постройки цепочки: не хранится, считается на касание (её круг и то, что к ней примкнуло)
const areaOfBase = b => ({ t: AREA_BASE[b.kind], base: b, ps: [], virt: true });
/* район под точкой: нарисованный — первым; иначе — у базовой постройки цепочки, в чей круг попали (её цепочки нарисованного
   района там нет) */
function areaAt(x, z) { const a = areas().find(q => inArea(q, x, z)); if (a) return a;
  const b = BLDS.find(o => !o.gone && AREA_BASE[o.kind] && Math.hypot(x - bCx(o), z - bCz(o)) <= cityR(o));
  if (!b) return null; return areas().find(q => q.t === AREA_BASE[b.kind] && areaMembers(q).includes(b)) || areaOfBase(b); }
// участок постройки касается района: внутри контура, или у круга его постройки
const areaTouch = (a, x0, z0, B) => (a.ps || []).some(P => rectInPoly(P, x0, z0, B)) || areaCircles(a).some(([cx, cz, r]) => rectDist(x0, z0, B, cx, cz) <= r);
// все районы, где можно поставить переработку вида k: нарисованные его типа и районы базовых построек его цепочки
const areasFor = k => { const t = AREA_DERIVED[k]; if (!t) return [];
  return [...areas().filter(a => a.t === t), ...BLDS.filter(b => !b.gone && AREA_BASE[b.kind] === t).map(areaOfBase)]; };
// середина района — для значка
function areaMid(a) { const pts = [...(a.ps || []).flat(), ...areaCircles(a).map(([x, z]) => [x, z])]; if (!pts.length) return [CX, CZ];
  return [pts.reduce((s, q) => s + q[0], 0) / pts.length, pts.reduce((s, q) => s + q[1], 0) / pts.length]; }
/* --- обвод пальцем (sim/walls.js, brushAt / endStroke) --- */
/* первая точка выбирает: внутри района того же типа — добавить ему контур, иначе — новый район; пока ведут — контур
   виден замкнутым (render/areas.js рисует st.area) */
function areaPaint(st, x, z) { const t = areaTool(st.tool); if (!t) return;
  if (!st.area) { const host = areas().find(a => a.t === t && inArea(a, x, z) && (a.ps || []).length < AREA.polys);
    st.area = host || { t, ps: [] }; st.path = []; if (!host) { areas().push(st.area); st.fresh = true; }
    st.area.ps.push(st.path); }
  const L = st.path[st.path.length - 1];
  if (L && Math.hypot(x - L[0], z - L[1]) < AREA.step) return;
  st.path.push([x, z]); st.area.v = (st.area.v || 0) + 1; st.put = st.path.length; }
/* отпустили: контур замыкается и прореживается; слишком мал — снимается */
function areaEnd(st) { const a = st.area; if (!a) return; const i = a.ps.indexOf(st.path), P = polyOf(st.path);
  if (!P || polyArea(P) < AREA.minA) { a.ps.splice(i, 1); if (!a.ps.length && st.fresh) run.areas = areas().filter(q => q !== a);
    a.v = (a.v || 0) + 1; return "small"; }
  a.ps[i] = P; a.v = (a.v || 0) + 1; return st.fresh ? "new" : "grow"; }
/* «Снести» по району: контур, внутри которого палец, пропадает; район без контуров и без построек — весь */
function areaErase(x, z) { let n = 0;
  for (const a of areas()) { const k = a.ps.length; a.ps = a.ps.filter(P => !inPoly(P, x, z)); if (a.ps.length !== k) { n += k - a.ps.length; a.v = (a.v || 0) + 1; } }
  if (n) run.areas = areas().filter(a => a.ps.length || areaMembers(a).length);
  return n; }
function areaRemove(a) { run.areas = areas().filter(q => q !== a); }
/* --- сырьё внутри района (автор 09.12.2026: «Для районов сделаем, что при цепочке в одном районе, не надо обозами тащить.
   Все внутри»; «Давай уберем хмель и виноград со склада. А мы можем скрытый параметр держать просто, который не показываем?») ---
   Хмель и виноград (INNER_RES) не едут обозом и не лежат на складе: каждый час (днём и ночью) ферма отдаёт урожай пивоварне
   или винодельне своего района — скрытый запас b.inp у переработки, не больше INNER.cap [ПРЕДЛОЖЕНО]; лишнее — на рынок (overflow).
   Переработки в районе нет — ферма стоит («нет пивоварни в районе»). Район — нарисованный, где оба, или район самой фермы
   (areaOfBase). Переработка берёт сначала свой b.inp, потом склад (хмель и виноград из сохранений до 09.12.2026). */
const INNER_RES = { hops: 1, grape: 1 }, INNER = { cap: 20 };
// переработка сырья res, что в одном районе с постройками bs
function innerConsumers(bs, res) { const out = new Set();
  for (const b of bs) { const as = [...areas().filter(a => areaMembers(a).includes(b)), ...(AREA_BASE[b.kind] ? [areaOfBase(b)] : [])];
    for (const a of as) for (const o of areaMembers(a)) if (!o.gone && bWorks(o) && SUP[o.kind].from === res) out.add(o); }
  return [...out]; }
// скрытый запас сырья у переработки района d (её b.inp) и на складе (старые сохранения)
const innerHave = (bs, res) => bs.reduce((s, b) => s + (b.inp || 0), 0) + getRes(res);
/* час фермы «внутри района»: груз — как обоз (работники, голод, холод, дробь копится), но не в обоз — в b.inp переработки */
function innerHaul(d, ok, night) { const res = SUP[d.kind].res, cons = innerConsumers(ok, res);
  for (const b of ok) { b.noOut = !cons.length; b.cut = false; }
  if (!cons.length) return null;
  const k = (d.bs.length > 1 ? distStaffK(d) : staffK(d.bs[0])) * (run.popHungry ? POP.hungryK : 1) * coldK();
  if (k <= 0) { for (const b of ok) b.noHands = true; return null; }
  const L = distLead(d, night), acc = (L.acc || 0) + distLoad(d, night) * (night ? NIGHT_K : 1) * k; let n = Math.floor(acc + 1e-9); L.acc = acc - n;
  for (const b of ok) { b.idle = false; b.noHands = false; }
  // поровну, по кругу, кому есть куда
  for (let i = 0; n > 0 && cons.some(o => (o.inp || 0) < INNER.cap); i++) { const o = cons[i % cons.length]; if ((o.inp || 0) < INNER.cap) { o.inp = (o.inp || 0) + 1; n--; } }
  // запас у переработки полон — лишнее на рынок (sim/stores.js, overflow)
  if (n > 0) overflow(res, n);
  return null; }
// сменить специальность района (лист района): постройки другого типа из него выпадают, его контуры остаются
function areaRetype(a, t) { if (!AREA_T[t] || a.t === t) return; a.t = t; a.v = (a.v || 0) + 1; }

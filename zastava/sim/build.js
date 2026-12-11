"use strict";
/* Стройка: можно ли поставить, сетка, перенос, износ, починка, снос, оплата. */

/* Можно ли поставить постройку kind углом в (x0, z0): ошибка словами или клетки. self — переносимая постройка: свои клетки не мешают. */
function spotOf(kind, x0, z0, self) { const S = SUP[kind], B = S.size, cells = [], me = self ? BLDS.indexOf(self) + 1 : -1; ensureZone();
  if (kind === "outpost") { const s = secAt(x0 + B / 2, z0 + B / 2);
    if (s > 0 && !secOpen(s)) return { err: "Сектор не очищен: коснитесь его пустой рукой и отправьте отряды в поход — потом ставьте аванпост.", cells: [] }; }
  // аванпост не опирается на свою же зону
  const Z = self && self.kind === "outpost" ? (grab && grab.b === self && grab.zone ? grab.zone : zoneOf(self)) : ZONE;
  /* Аванпосту хватает, чтобы его круг коснулся зоны краем (решено автором 03.12.2026: «ставить там, где его края касаются
     разрешённой зоны»; уточнено по кадру — края круга будущей зоны): сам он может стоять и за зоной. Остальным постройкам —
     вся площадь внутри зоны. */
  const OUT = kind === "outpost";
  // башня на стене: клетки каменной стены (грубый камень и выше) под ней можно, их нужно не меньше S.onWall
  let onWall = 0;
  for (let j = 0; j < B; j++) for (let i = 0; i < B; i++) { const x = x0 + i, z = z0 + j;
    if (x < 2 || z < 2 || x >= GW - 2 || z >= GH - 2) return { err: "Слишком близко к краю поля." };
    const c = z * GW + x; if (Math.max(Math.abs(x - CX), Math.abs(z - CZ)) <= KEEP.r + 3) return { err: "Слишком близко к крепости." };
    const wallCell = kind === "wtower" && !BID[c] && PALHP[c] > 0 && PALT[c] === 0 && PTIER[c] >= 2; if (wallCell) onWall++;
    if (!PASS[c] || (BID[c] ? BID[c] !== me : PALHP[c] && !wallCell)) return { err: kind === "wtower" ? "Башня встаёт на каменную стену — ворота, частокол и постройки под ней не годятся." : "Здесь не встать: нужна земля без стен, скал и других построек." };
    if (!OUT && !Z[c]) return { err: "За краем зоны стройки — поставьте аванпост ближе." };
    cells.push(c); }
  /* из листа нарисованного района — только у его границы; переработку цепочки — только в районе её цепочки (автор 09.12.2026:
     «Здания цепочки я бы разрешил строить только базовые… И по ней уже остальные достают»; sim/areas.js) */
  if (distPlace && distPlace.area && distPlace.kind === kind && tool === kind && !self && !areaTouch(distPlace.area, x0, z0, B))
    return { err: "Поставьте у границы района — хотя бы краем на неё." };
  /* кожевня — ещё и в военном районе, у казарм (автор 09.12.2026: «Он не ставится в военном районе»): лист военного района
     её предлагает (MIL_SVC), а кожа идёт отрядам */
  const milOk = kind === "tannery" && (districts().some(d => d.g === "mil" && cityTouch(d, x0, z0, B)) || areas().some(a => a.t === "mil" && areaTouch(a, x0, z0, B)));
  if (AREA_DERIVED[kind] && !milOk && !areasFor(kind).some(a => areaTouch(a, x0, z0, B)))
    return { err: `${S.ru} — только в районе: ${kind === "tannery" ? "военный, " : ""}${AREA_T[AREA_DERIVED[kind]].ru.toLowerCase()} или у ${AREA_DERIVED[kind] === "beer" ? "фермы хмеля" : AREA_DERIVED[kind] === "wine" ? "виноградника" : AREA_DERIVED[kind] === "wood" ? "лесопилки" : "охотника или скотного двора"}. Коснитесь района — там она в листе.` };
  // из листа жилого района — только внутри его границы (08.12.2026)
  if (distPlace && distPlace.kind === kind && tool === kind && !self) { const d = distOf(distPlace.b);
    // хватает коснуться границы краем (08.12.2026): середина внутри — большим постройкам часто негде
    if (d && !cityTouch(d, x0, z0, B)) return { err: "Поставьте у границы района — хотя бы краем на неё." }; }
  if (kind === "wtower" && onWall < S.onWall) return { err: `Башню ставят на каменную стену (грубый камень и выше): под ней нужно не меньше ${S.onWall} клеток стены.` };
  if (OUT) { const R = self ? zoneR(self) : SUP.outpost.zone, cx = x0 + B / 2, cz = z0 + B / 2, R2 = R * R;
    let touch = false;   // круг — тот же, что рисуется при стройке
    for (let z = Math.max(0, Math.floor(cz - R)); z <= Math.min(GH - 1, Math.ceil(cz + R)) && !touch; z++)
      for (let x = Math.max(0, Math.floor(cx - R)); x <= Math.min(GW - 1, Math.ceil(cx + R)); x++) if (Z[z * GW + x] && (x + 0.5 - cx) ** 2 + (z + 0.5 - cz) ** 2 <= R2) { touch = true;
        break; }
    if (!touch) return { err: "Круг аванпоста должен хотя бы краем коснуться зоны стройки — ближе к ней." }; }
  // у района лесопилок лес нужен в границе района (08.12.2026)
  if (kind === "saw" && forestNear({ x0, z0, size: B }) < 80 && !distHasStock(kind, x0, z0, self)) return { err: "Рядом мало леса — лесопилку ставят на опушке." };
  // у большого скотного двора пастбище общее — считаем по общей границе (08.12.2026)
  if (kind === "pasture" && freeAround(x0 + B / 2, z0 + B / 2, S.graze) < 0.45 && distGrazeFrac(kind, x0, z0, self) < 0.45) return { err: "Скоту нужно пастбище: вокруг мало свободной земли — лес, скалы или постройки." };
  /* охотник рядом с охотником — можно (автор 08.12.2026): угодья общие, дичи не прибавится (sim/districts.js);
     прежний запрет apart снят */
  if (kind === "hunt" && woodsAround(x0 + B / 2, z0 + B / 2, S.reach) < 60) return { err: "Охотнику нужен лес рядом — дичь живёт в лесу." };
  /* каменоломня и рудник — где угодно (автор 10.12.2026: «разрешим камнеломни и рудники где угодно ставить и сразу показывать
     радиус захвата ресурсов»): без скалы (жилы) в круге — стоят без дела; круг и запас видны, пока несут (render/draw.js,
     подпись — sim/daytime.js) */
  return { cells }; }
/* Перенос днём (решено автором 02.12.2026: «зажать по строению — и начинаешь перемещать»): бесплатно, побитые клетки
   переезжают как были, под новым местом лес сводится, как при стройке. Ночью постройки стоят на местах. Цена — ПРЕДЛОЖЕНО. */
/* Круг, где лесопилка валит лес (SUP.saw.reach от середины): штрихи по окружности поверх крон и скал — виден и в лесу. */
function sawRing(x0, z0, B, col) { ringAt(x0 + B / 2, z0 + B / 2, SUP.saw.reach, col); }
function moveBuilding(b, x0, z0) { if (x0 === b.x0 && z0 === b.z0) return null;
  // башня на стене стоит в линии стены — перенос оставил бы пролом
  if (b.kind === "wtower") return "Башню на стене не переносят — снесите и поставьте на другую стену."; const sp = spotOf(b.kind, x0, z0, b); if (sp.err) return sp.err;
  const id = BLDS.indexOf(b) + 1, hp = b.cells.map(c => PALHP[c]), ox = b.x0, oz = b.z0;
  for (const c of b.cells) { BID[c] = 0; PALT[c] = 0; PALHP[c] = 0; FUEL[c] = FUEL0[c]; }
  for (const c of b.cells) wallChanged(c);
  let felled = 0;
  sp.cells.forEach((c, k) => { if (FOR[c]) { clearForest(c); felled++; } BID[c] = id; PALT[c] = 2; PTIER[c] = 0; PALHP[c] = hp[k]; if (hp[k] > 0) PALS.push(c); });
  for (const c of sp.cells) wallChanged(c);
  b.x0 = x0; b.z0 = z0; b.cells = sp.cells; palDirty = true; if (b.kind === "outpost") zoneDirty = true;
  // перенос — MOVE_K от времени стройки (data/balance.js): b.from — откуда летят блоки (render/buildings.js)
  if (!bRising(b)) { b.rise = 0; b.riseK = 1 / MOVE_K; b.from = [ox, oz]; b.rq = crewNum(); }
  if (terrainDirty) { buildTerrain(run.seed); terrainDirty = false; }
  computeFlow(false); computeBig(); computeShadows(LIGHT.L); food();
  // аванпост переехал — дороги к нему и от него прокладываются заново (sim/roads.js)
  if (b.kind === "outpost") roadsRedo();
  felledWood(b, felled);
  return null; }
/* Сетка построек (автор 05.12.2026: «сетку для строительства, чтобы удобнее было строить»; «только во время стройки… не всю карту,
   а вокруг перемещаемого здания»): постройки встают по сетке шагом SNAP клеток (0,4 м) — все размеры построек чётные, встают
   ровно; сетка привязана к крепости (её угол — на чётной клетке), город растёт ровными рядами. Стены и ворота — свободным штрихом.
   Линии сетки видны только пятном вокруг постройки, которую несут (gridMesh). */
const SNAP = 2, snapC = v => SNAP * Math.round(v / SNAP);
/* Дома встают рядом, улицей (автор 09.12.2026: «все варианты» — дома стена к стене): дом, поднесённый к другому дому на ряд
   почти вплотную (до ROW_PULL клеток), притягивается к нему боком на той же линии; модель дома тогда тянет стену до края
   участка (rowNb, render/buildings.js). Нельзя там встать — остаётся, где несли. ПРЕДЛОЖЕНО. */
const ROW_PULL = 3;
function rowSnap(kind, x0, z0, self) { if (kind !== "house") return [x0, z0];
  let best = null, bd = Infinity;
  for (const o of BLDS) { if (o === self || o.gone || o.kind !== "house" || Math.abs(o.z0 - z0) > ROW_PULL) continue;
    for (const nx of [o.x0 - o.size, o.x0 + o.size]) { const d = Math.abs(nx - x0) + Math.abs(o.z0 - z0); if (Math.abs(nx - x0) <= ROW_PULL && d < bd) { bd = d; best = [nx, o.z0]; } } }
  if (!best || (best[0] === x0 && best[1] === z0) || spotOf(kind, best[0], best[1], self).err) return [x0, z0];
  return best; }
function placeBuilding(kind, gx, gz) { const S = SUP[kind], B = S.size, [x0, z0] = rowSnap(kind, snapC(gx - B / 2), snapC(gz - B / 2));
  if (wood < S.wood || stone < S.stone) return `Не хватает: ${S.ru.toLowerCase()} стоит ${S.wood} дерева, а есть ${wood}.`;
  const sp = spotOf(kind, x0, z0); if (sp.err) return sp.err; const cells = sp.cells;
  // rise — стройка: доля готовности, час игры (riseStep)
  const b = { kind, x0, z0, size: B, cells, total: cells.length, cd: 0, fed: true, sent: 0, t: 0, got: 0, lost: 0, cut: false, idle: false, down: 0, rise: 0, rq: crewNum() };
  BLDS.push(b); const id = BLDS.length; if (kind === "outpost") zoneDirty = true; gInit(b);
  // клетка стены под башней уже в PALS — второй раз не кладём; высота и толщина стены — сброс
  let felled = 0;
  for (const c of cells) { if (FOR[c]) { clearForest(c); felled++; } if (!(PALHP[c] > 0)) PALS.push(c); BID[c] = id; PALT[c] = 2; PTIER[c] = 0; PHL[c] = 0; PWIDE[c] = 0; PALHP[c] = S.hp; }
  for (const c of cells) wallChanged(c);
  wood -= S.wood; stone -= S.stone; palDirty = true;
  felledWood(b, felled); return null; }
/* Ход стройки: идёт игровым временем — днём и ночью, на паузе стоит. Достроили — постройка включается: еда, зона аванпоста,
   пути обозов к новому складу, шапка. */
/* Скорость — бригады на стройке (crewK, sim/crews.js): без бригады стройка ждёт в очереди. */
function riseStep(dt) { let done = false; const crews = crewAssign();
  for (const b of BLDS) { if (b.rise === undefined || b.gone) continue; b.rise += dt / (HOUR_S * BUILD_H) * (b.riseK || 1) * crewK(b, crews);
    if (b.rise >= 1) { delete b.rise; delete b.riseK; delete b.from; done = true; if (b.kind === "outpost") zoneDirty = true; } }
  // куски стен — той же очередью (sim/crews.js)
  wallStep(dt, crews);
  if (done) { computeCart(); food(); palDirty = true; updateHud(); } }
// лес под постройкой свели сразу — дерева с него BUILD_FELL от груза лесопилки (data/balance.js)
function felledWood(b, felled) { const g = felled ? addRes("wood", Math.round(felled * SUP.saw.load / SUP.saw.fell * BUILD_FELL)) : 0;
  if (g > 0 && typeof UI !== "undefined" && UI.floatAt) UI.floatAt(b.x0 + b.size / 2, b.z0 + b.size / 2, plusHtml(g, "wood"), 0); }
/* Износ, починка и возврат (решено автором 02.12.2026): износ — доля потерянной прочности постройки (снесённая клетка — вся
   её прочность). Починить — цена стройки × износ. Удалить — цена стройки за вычетом 70 % от износа: целая возвращает всё
   («часто тыкал не туда»), разбитая в ноль — 30 %. Вложенное в улучшения не возвращается [предложено]. */
const wearOf = b => { const H = bHp(b);
  let hp = 0;
  for (const c of b.cells) hp += Math.max(0, Math.min(H, PALHP[c]));
  return 1 - hp / (H * b.total); };
const repairCost = b => { const S = SUP[b.kind], w = wearOf(b);
  return { wood: Math.ceil(S.wood * w - 1e-9), stone: Math.ceil(S.stone * w - 1e-9) }; };
const refundOf = b => { const S = SUP[b.kind], k = 1 - 0.7 * wearOf(b); return { wood: Math.round(S.wood * k), stone: Math.round(S.stone * k) }; };
function eraseBuilding(b, st) { const r = refundOf(b), bw = r.wood, bs = r.stone;
  // аванпост снесли — после сноса сеть дорог перекладывается без него (sim/roads.js)
  if (b.kind === "outpost") { zoneDirty = true; setTimeout(roadsRedo, 0); }
  wood += bw; stone += bs; st.got += bw; st.gotS = (st.gotS || 0) + bs; b.gone = true;
  for (const c of b.cells) { BID[c] = 0; PALT[c] = 0; PALHP[c] = 0; FUEL[c] = FUEL0[c]; }
  for (const c of b.cells) wallChanged(c); palDirty = true;
  SND.play("bld_erase", { at: [b.x0 + b.size / 2, b.z0 + b.size / 2] });
  for (let j = 0; j < 12; j++) debris(b.x0 + Math.random() * b.size, 2 + Math.random() * 4, b.z0 + Math.random() * b.size, (Math.random() - 0.5) * 8, 5 + Math.random() * 6, (Math.random() - 0.5) * 8, 1, 0.4, L3(120, 84, 52)); }
function repairBuilding(b, st) { const H = bHp(b); if (wearOf(b) <= 1e-6) return; const cost = repairCost(b);   // цена — по износу
  if (wood < cost.wood || stone < cost.stone) { st.lack = true; return; }
  wood -= cost.wood; stone -= cost.stone; st.fixed = (st.fixed || 0) + 1; SND.play("repair", { at: [b.x0 + b.size / 2, b.z0 + b.size / 2] });
  for (const c of b.cells) { if (PALHP[c] <= 0) PALS.push(c); PALT[c] = 2; PALHP[c] = H; }
  for (const c of b.cells) wallChanged(c); palDirty = true; }
/* Дробная цена стен (04.12.2026): штрих копит долг (st.owe), списывает целыми; хватает — пока целым числом покрыт весь долг.
   В конце штриха (settle) остаток долга — вверх, возврат сноса — до целого. Так клетка за полбревна не даёт выгоды на сносе. */
// железо — у окованной стены (09.12.2026)
const PAY_RES = ["wood", "stone", "iron"];
function pay(st, cost) { const o = st.owe || (st.owe = { wood: 0, stone: 0, iron: 0 });
  for (const r of PAY_RES) if (Math.ceil((o[r] || 0) + (cost[r] || 0) - 1e-9) > getRes(r)) return false;
  for (const r of PAY_RES) { o[r] = (o[r] || 0) + (cost[r] || 0); const w = Math.floor(o[r] + 1e-9); if (w > 0) { setRes(r, getRes(r) - w); o[r] -= w; } }
  return true; }
function settle(st) { if (st.owe) for (const r of PAY_RES) { const w = Math.ceil((st.owe[r] || 0) - 1e-9);
    if (w > 0) setRes(r, getRes(r) - w);
    st.owe[r] = 0; }
  if (st.back) { for (const r of PAY_RES) setRes(r, getRes(r) + Math.round(st.back[r] || 0)); st.back = null; } }

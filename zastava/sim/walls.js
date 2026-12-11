"use strict";
/* Стены: штрих, ворота, высота и толщина, кисть сноса, поломка ночью. */

function wallChanged(c) { const x0 = c % GW, z0 = (c / GW) | 0; PCOST[c] = PALHP[c] > 0 ? palCost(c) : 0;
  for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) { const x = x0 + dx, z = z0 + dz;
    if (x < 1 || z < 1 || x >= GW - 1 || z >= GH - 1) continue;
    const t = z * GW + x; let m = 0;
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const u = t + j * GW + i; if (PCOST[u] > m) m = PCOST[u]; }
    WCOST[t] = m; } }
/* Толщина стены (автор 04.12.2026: «если игрок захочет 2–3 слоя — по экрану надо елозить»): штрих кладёт квадрат WALL_W × WALL_W
   клеток под пальцем; переключатель — кружок у кнопки «Стена». */
// pickOpen — открыто меню выбора («h» высота, «th» толщина)   // WALL_LV — уровень высоты новой стены (0 — обычная; 1–4 — HEIGHT_M, сразу камень и толщина по высоте)
let WALL_W = 1, WALL_LV = 0, pickOpen = null, pickT = 0;
/* Материал новой стены и цель улучшения (автор 08.12.2026: «нажимаешь на стену в меню построек — меню, из какого материала
   сделать; при улучшении — до какого уровня повышать»; лист — ui/wall-pick.js). WALL_TIER — ступень новой стены (1 частокол …
   4 окованная), UP_TO — до какой ступени поднимает «Улучшить» (0 — на одну). Цена — как частокол и подъёмы по ступеням
   (tierCost): снос возвращает ровно потраченное (spentOn). */
let WALL_TIER = 1, UP_TO = 0;
// железо — у окованной (TIERS[4].iron, 09.12.2026)
const tierCost = (from, to) => { let w = 0, s = 0, i = 0; for (let t = from + 1; t <= to; t++) { w += TIERS[t].wood; s += TIERS[t].stone; i += TIERS[t].iron || 0; } return { wood: w, stone: s, iron: i }; };
/* Значки толщины и высоты (рисуются кодом, в тон кнопок): толщина — 1–3 бревна в разрезе; высота — профиль стены уступами. */
const thickSvg = w => `<svg viewBox="0 0 24 20" aria-hidden="true">${Array.from({ length: w }, (_, j) => `<path d="M${12 - w * 3.5 + j * 7 + 0.5} 19V7l3-4 3 4v12z" fill="#a8845a" stroke="#2a1d14" stroke-width="1.3" stroke-linejoin="round"/>`).join("")}</svg>`;
// ./ui/w_th1..3, w_h0..4 (Codex), до загрузки — SVG
const wIcon = (kind, v) => ICON[`w_${kind}${v}`] ? `<img src="${ICON[`w_${kind}${v}`]}" alt="">` : kind === "th" ? thickSvg(v) : highSvg(v);
const highSvg = h => { if (!h) return `<svg viewBox="0 0 24 20" aria-hidden="true"><path d="M5 19v-6h14v6z" fill="#a8845a" stroke="#2a1d14" stroke-width="1.3"/><path d="M5 13v-2h3v2m3 0v-2h3v2m3 0v-2h2v2" fill="none" stroke="#2a1d14" stroke-width="1.2"/></svg>`;
  const t = 18 - 15 * HEIGHT_M[h] / HEIGHT_M[HEIGHT_M.length - 1], m = 19 - (19 - t) * 0.62, l = 19 - (19 - t) * 0.3;
  return `<svg viewBox="0 0 24 20" aria-hidden="true"><path d="M3 19V${l}h5V${m}h5V${t}h8v${19 - t}z" fill="#b8b2a6" stroke="#2a1d14" stroke-width="1.3" stroke-linejoin="round"/><path d="M13 ${t}v-1.5h2V${t}m2 0v-1.5h2V${t}" fill="none" stroke="#2a1d14" stroke-width="1.1"/></svg>`; };
function wallSq(c, fn) { const a = -((WALL_W - 1) >> 1), x0 = c % GW, z0 = (c / GW) | 0;
  for (let dz = a; dz < a + WALL_W; dz++) for (let dx = a; dx < a + WALL_W; dx++) { const x = x0 + dx, z = z0 + dz;
    if (x < 1 || z < 1 || x >= GW - 1 || z >= GH - 1) continue;
    fn(z * GW + x); } }
/* Стена ведётся пальцем: клетки под штрихом, без щелей по диагонали. На дороге встают ворота (дороже, прочнее). Снос — кистью
   под палец (ERASE_PX): дерево возвращается полностью (днём стены целые). Путь орды пересчитывается, когда палец отпущен. */
function trace(a, b) { const ax = a % GW + 0.5, az = ((a / GW) | 0) + 0.5, dx = b % GW + 0.5 - ax, dz = ((b / GW) | 0) + 0.5 - az, l = Math.hypot(dx, dz), out = [];
  let last = a;
  for (let t = 0.25; t <= l + 1e-6; t += 0.25) { const x = Math.floor(ax + dx * t / l), z = Math.floor(az + dz * t / l), c = z * GW + x;
    if (c === last) continue;
    if ((last % GW) !== x && ((last / GW) | 0) !== z) out.push(((last / GW) | 0) * GW + x);   // без щелей по диагонали
    out.push(c); last = c; }
  return out; }
/* Ворота штрихом (дорог нет — ворота сами не встают): на пустой земле — новые, на стене — переделывает её в ворота. */
/* ворота — кусок бригадой (автор 09.12.2026, sim/crews.js): штрих размечает, платится по ходу стройки */
function putGate(c, st) {
  if ((PALT[c] === 1 && PALHP[c] > 0) || PPIECE[c]) return; const wall = PALHP[c] > 0 && PALT[c] === 0;
  if (!wall && !okPal(c)) { st.skip++; return; } ensureZone(); if (!ZONE[c]) { st.out = (st.out || 0) + 1; return; }
  // лес под разметкой сводят сразу, как прежде под стеной: фундамент виден
  if (FOR[c]) clearForest(c);
  wallPlan(st, c, "gate", { wood: Math.max(0, GATEP.wood - (wall ? spentOn(c).wood : 0)) }, 1 / WALLB.gate);
  SND.play("gate_put", { at: [c % GW, (c / GW) | 0] }); }
/* стена — кусок бригадой (автор 09.12.2026: «Стены и частоколы давай тоже бригадой… кусками»; sim/crews.js): штрих размечает
   клетки, цена и время — по материалу и высоте, платится по ходу стройки */
function putLog(c, st) {
  if (PALHP[c] || PPIECE[c]) return;
  if (!okPal(c)) { st.skip++; return; }
  ensureZone();
  if (!ZONE[c]) { st.out = (st.out || 0) + 1; return; }   // за краем зоны — нет
  // высокая — сразу камень и подъём
  // ступень — выбранный материал; высокая — не ниже грубого камня
  const gate = ROAD[c] ? 1 : 0, hh = gate ? 0 : WALL_LV, rs = RAISE_STONE.slice(1, hh + 1).reduce((a, b) => a + b, 0), tr = gate ? 0 : Math.max(WALL_TIER, hh ? 2 : 1), tc = tierCost(0, tr);
  // лес под разметкой сводят сразу, как прежде под стеной: фундамент виден (автор 09.12.2026)
  if (FOR[c]) clearForest(c);
  // высота — уровни подъёма сверх времени материала; толстая и высокая нарастает внутрь в конце куска (wallDone)
  wallPlan(st, c, "wall", gate ? { wood: GATEP.wood } : { wood: tc.wood, stone: tc.stone + rs, iron: tc.iron },
    gate ? 1 / WALLB.gate : 1 / WALLB.perH[Math.max(1, WALL_TIER, hh ? 2 : 1)] + hh / WALLB.raise, { gate, tr: Math.max(WALL_TIER, WALL_LV ? 2 : 1), hh: WALL_LV, wide: WALL_W > 1 || WALL_LV ? 1 : 0 });
  // под пальцем частые: лимит в zastava-audio.js
  SND.play(gate ? "gate_put" : "wall_put", { at: [c % GW, (c / GW) | 0] }); }
const spentOn = c => { if (PALT[c]) return { wood: GATEP.wood, stone: 0 };
  let w = 0, st = 0, ir = 0;
  for (let t = 1; t <= PTIER[c]; t++) { w += TIERS[t].wood; st += TIERS[t].stone; ir += TIERS[t].iron || 0; }
  for (let h = 1; h <= PHL[c]; h++) st += RAISE_STONE[h];
  return { wood: w, stone: st, iron: ir }; };
function upgradeAround(c, st) { brushCells(c, st.r, t => { if (BID[t]) { const b = BLDS[BID[t] - 1];
      if (!st.done.has(-BID[t])) { st.done.add(-BID[t]); repairBuilding(b, st); }
      return; }
  // до выбранной ступени (UP_TO) за один проход — цена всех ступеней по пути; уже выше или вровень — пропуск
  // бригадой, кусками (sim/crews.js): клетка держит прежнюю ступень, пока кусок не встанет; клетка уже в куске — пропуск
  // выше камня, что открыл Главный корпус Академии (wallCapTier, sim/meta.js), не поднять
  if (PALHP[t] && !PALT[t] && PTIER[t] >= wallCapTier() && PTIER[t] < WALL_MAX) st.capped = (st.capped || 0) + 1;
  if (!PALHP[t] || PALT[t] || PTIER[t] >= wallCapTier() || st.done.has(t) || PPIECE[t]) return; const to = Math.min(wallCapTier(), UP_TO ? UP_TO : PTIER[t] + 1);
  if (to <= PTIER[t]) { st.even = (st.even || 0) + 1; return; } st.done.add(t);
  wallPlan(st, t, "up", tierCost(PTIER[t], to), 1 / WALLB.perH[to], { to }); st.top = Math.max(st.top || 0, to);
  SND.play(["", "", "wall_up_stone", "wall_up_hewn", "wall_up_iron"][to], { at: [t % GW, (t / GW) | 0] }); }); }
function raiseAround(c, st) { brushCells(c, st.r, t => { if (!PALHP[t] || PALT[t] || st.done.has(t)) return;
    st.done.add(t);   // «Выше»: толстая каменная — на уровень
  if (!PWIDE[t]) { st.thin = (st.thin || 0) + 1; return; }
  if (PTIER[t] < 2) { st.wood = (st.wood || 0) + 1; return; }
  // выше, чем открыл Главный корпус (wallCapH), не поднять
  if (PHL[t] >= Math.min(HEIGHT_M.length - 1, wallCapH())) { st.top = PHL[t]; if (PHL[t] < HEIGHT_M.length - 1) st.capped = (st.capped || 0) + 1; return; }
  // бригадой, кусками (sim/crews.js): подъём и нарастание внутрь — в конце куска
  if (PPIECE[t]) return;
  wallPlan(st, t, "raise", { stone: RAISE_STONE[PHL[t] + 1] }, 1 / WALLB.raise); st.top = Math.max(st.top || 0, PHL[t] + 1);
  SND.play("wall_up_stone", { at: [t % GW, (t / GW) | 0] }); }); }
/* Нарастить толстую стену внутрь до WALL_T(h) слоёв от внешней стороны: по прямой к крепости, без щелей по диагонали.
   Новая клетка — того же уровня камня и высоты (цена — как стена + подъём); своя клетка ниже — поднять до h. */
function thickenIn(c, h, st) { wallLayers(); const need = WALL_T(h) - 1 - PLAY[c]; if (need <= 0) return;
  const x = c % GW, z = (c / GW) | 0, l = Math.hypot(CX - x, CZ - z) || 1, ux = (CX - x) / l, uz = (CZ - z) / l, tr = PTIER[c]; ensureZone();
  const base = spentOn(c); let last = c;
  for (let k = 1; k <= need; k++) { const nx = Math.round(x + ux * k), nz = Math.round(z + uz * k), t = nz * GW + nx; if (t === last) continue;
    for (const u of trace(last, t)) { if (st.done.has(u)) continue; st.done.add(u);
      if (PALHP[u] > 0) { if (PALT[u] || !PWIDE[u] || PHL[u] >= h || PTIER[u] < 2) continue;
        let cost = 0;
        for (let j = PHL[u] + 1; j <= h; j++) cost += RAISE_STONE[j];
        if (!pay(st, { stone: cost })) { st.lack = true; return; } PHL[u] = h; st.thick = (st.thick || 0) + 1; palDirty = true; continue; }
      if (!okPal(u) || !ZONE[u] || KT[u] === 1) return;   // постройка, скала, край зоны — дальше нет
      if (!pay(st, base)) { st.lack = true; return; } if (FOR[u]) clearForest(u);
      PALT[u] = 0;
      PTIER[u] = tr;
      PALHP[u] = maxHp(u);
      PWIDE[u] = 1;
      PHL[u] = h;
      PALS.push(u);
      wallChanged(u);
      st.thick = (st.thick || 0) + 1;
      palDirty = true; }
    last = t; } }
function brushCells(c, R, fn) { const x0 = c % GW, z0 = (c / GW) | 0, Ri = Math.ceil(R);
  for (let dz = -Ri; dz <= Ri; dz++) for (let dx = -Ri; dx <= Ri; dx++) { if (dx * dx + dz * dz > R * R) continue;
    const x = x0 + dx, z = z0 + dz;
    if (x < 0 || z < 0 || x >= GW || z >= GH) continue;
    fn(z * GW + x); } }
const ERASE_PX = 15;   // кисть сноса — радиус в пикселях экрана: под палец при любом приближении
const brushR = () => Math.max(1, ERASE_PX * dist * 2 * Math.tan(cam.fov * Math.PI / 360) / canvas.clientHeight);
/* Снос возвращает потраченное: дерево и камень всех уровней, по доле уцелевшей прочности (днём после ночи стена бывает побита). */
function eraseAround(c, st) { brushCells(c, st.r, t => { if (BID[t]) { const b = BLDS[BID[t] - 1]; if (!b.gone) eraseBuilding(b, st); return; }
  // клетка в куске бригады (sim/crews.js): разметку снимают даром, начатую — сносят как стену
  if (PPIECE[t] && wallUnplan(t)) { st.unplan = (st.unplan || 0) + 1; return; }
  if (!PALHP[t]) return;
  // возврат копится дробно, зачисляется в конце штриха (settle)
  const k = PALHP[t] / maxHp(t), sp = spentOn(t), bk = st.back || (st.back = { wood: 0, stone: 0, iron: 0 });
  const g0 = Math.round(bk.wood), s0 = Math.round(bk.stone); bk.wood += sp.wood * k; bk.stone += sp.stone * k; bk.iron = (bk.iron || 0) + (sp.iron || 0) * k;
  st.got += Math.round(bk.wood) - g0; st.gotS = (st.gotS || 0) + Math.round(bk.stone) - s0; const stoneWall = PTIER[t] >= 2;
  PALHP[t] = 0;
  PALT[t] = 0;
  PTIER[t] = 0;
  PHL[t] = 0;
  FUEL[t] = FUEL0[t];
  palDirty = true;
  wallChanged(t);
  SND.play(stoneWall ? "erase_stone" : "erase_wood", { at: [t % GW, (t / GW) | 0] });
  for (let j = 0; j < 2; j++) debris(t % GW + 0.5, 1 + Math.random() * 3, ((t / GW) | 0) + 0.5, (Math.random() - 0.5) * 6, 4 + Math.random() * 5, (Math.random() - 0.5) * 6, 0.7, 0.3, stoneWall ? L3(150, 140, 130) : L3(120, 84, 52)); }); }
function brushAt(cx, cy) { const g = groundAt(cx, cy); if (!g || !stroke) return; const x = Math.floor(g[0]), z = Math.floor(g[1]);
  if (x < 1 || z < 1 || x >= GW - 1 || z >= GH - 1) return;
  const c = z * GW + x;
  // обвод района — как стена: путь пальца (sim/areas.js)
  if (areaTool(stroke.tool)) { areaPaint(stroke, g[0], g[1]); hint(`<b>${AREA_T[areaTool(stroke.tool)].ru}:</b> обведите место — отпустите, линия замкнётся.`); return; }
  if (SUP[stroke.tool]) { if (stroke.last < 0) { stroke.err = placeBuilding(stroke.tool, g[0], g[1]); stroke.put = stroke.err ? 0 : 1; }
    stroke.last = c;
    stroke.at = g;
    return; }   // постройка — одним касанием
  const cells = stroke.last < 0 ? [c] : trace(stroke.last, c); stroke.last = c; stroke.at = g;
  for (const t of cells) stroke.tool === "wall" ? wallSq(t, c => putLog(c, stroke)) : stroke.tool === "gate" ? putGate(t, stroke) : stroke.tool === "up" ? upgradeAround(t, stroke) : stroke.tool === "raise" ? raiseAround(t, stroke) : eraseAround(t, stroke);
  hint(stroke.tool === "wall" ? `<b>Стена${WALL_LV ? ` ${HEIGHT_M[WALL_LV]} м` : ""}:</b> ${fmt1(stroke.put / CM / WALL_W)} м${WALL_W > 1 ? ` в ${WALL_W} слоя` : ""} · дерева ${wood}${WALL_LV ? ` · камня ${stone}` : ""}${stroke.lack ? " — не хватает" : ""}`
    : stroke.tool === "up" ? `<b>Улучшение:</b> клеток ${stroke.put} · камня ${stone}${UP_TO >= 4 ? ` · железа ${fmt(getRes("iron"))}` : ""}${stroke.lack ? " — не хватает" : ""}`
    : stroke.tool === "raise" ? `<b>Выше:</b> клеток ${stroke.put}${stroke.top ? ` · до ${HEIGHT_M[stroke.top]} м` : ""} · камня ${stone}${stroke.lack ? " — не хватает" : ""}` : `<b>Снос:</b> дерево +${stroke.got}, камень +${stroke.gotS || 0}`); }
function endStroke() { const st = stroke; stroke = null; if (!st) return; settle(st);
  // куски стены бригадой — штрих дорисован, можно строить (sim/crews.js)
  wallClose(st);
  // обвод района: замкнуть; мал — снять (sim/areas.js); район остаётся в руке — можно обвести ещё
  if (areaTool(st.tool)) { const r = areaEnd(st), T = AREA_T[areaTool(st.tool)];
    SND.play(r === "small" ? "bad_spot" : "place_base");
    hint(r === "small" ? `<b>${T.ru}:</b> слишком мал — обведите место побольше.` : `<b>${T.ru}</b> ${r === "new" ? "размечен" : "расширен"}. Касание района пустой рукой — что в нём построить.`);
    renderTools(); return; }
  if (terrainDirty) { buildTerrain(run.seed); terrainDirty = false; }
  if (st.tool === "outpost" && !st.err && BLDS.length) roadFor(BLDS[BLDS.length - 1]);   // аванпост — дорога к сети
  if (st.put || st.got || st.gotS || st.fixed || st.thick) { computeFlow(false); computeShadows(LIGHT.L); }
  renderTools();
  if (SUP[st.tool] && st.err && tool === st.tool) { tool = null; renderTools(); }   // касанием не встала — стройка снята (05.12.2026)
  if (SUP[st.tool]) { if (st.err) SND.play(/^Не хватает/.test(st.err) ? "lack" : "bad_spot"); else { SND.play("place_base");
      setTimeout(() => SND.play("bld_" + st.tool), 110); } }   // бревно легло + голос постройки
  else if (st.lack) SND.play("lack");
  if (SUP[st.tool]) { const S = SUP[st.tool], b = BLDS[BLDS.length - 1];
    if (!st.err && st.tool === "pasture") { food();
      hint(`Скотный двор поставлен: ${bStats(b, 1)}. ${doorOf(b) < 0 ? "<b>Пока нет пути обоза</b> — еда не придёт." : ""} ${foodLine()[0].toUpperCase() + foodLine().slice(1)}.`);
      return; }
    if (!st.err && st.tool === "trophy") { hint(`Ловчий двор поставлен: трофеи с тварей в круге ${fmt1(SUP.trophy.reach / CM)} м — круг отмечен. Тянет тварей.`);
      return; }
    if (!st.err && st.tool === "camp") { hint(`Костёр разожжён: тьма отступила на ${fmt1(SUP.camp.sight / CM)} м; в круге света ${fmt1(SUP.camp.light / CM)} м по тварям бьют сильнее, а их приход — сигнал гарнизонам.`);
      return; }
    if (!st.err && st.tool === "shrine") { hint(`Святилище поставлено: ночью магам вернётся этер — ${fmt1(SUP.shrine.regen * 100)} % предела в секунду.`);
      return; }
    if (!st.err && st.tool === "hunt") { food();
      hint(`Дом охотника поставлен: ${bStats(b, 1)}. ${doorOf(b) < 0 ? "<b>Пока нет пути обоза</b> — еда не придёт." : ""} ${foodLine()[0].toUpperCase() + foodLine().slice(1)}.`);
      return; }
    if (!st.err && st.tool === "tar") { hint(`Смоляная яма поставлена. Ночью коснитесь её — синий огонь ${fmt1(SUP.tar.tarR / CM)} м на ${fmt1(SUP.tar.burn)} с; круг отмечен.`);
      return; }
    if (!st.err && st.tool === "store") { hint(`Склад поставлен: предел запаса — ${fmt(capOf("wood"))} дерева и ${fmt(capOf("stone"))} камня. Разобьют — пропадёт его доля: держите за стенами.`);
      updateHud();
      return; }
    if (!st.err && st.tool === "house") { staffAll();
      hint(`Дом поставлен: +${SUP.house.beds} мест. В городе ${run.pop} жителей из ${popCap()}; днём каждый час приходит переселенец, пока есть места и пшеница.`);
      updateHud();
      return; }
    if (!st.err && st.tool === "outpost") { hint(`Аванпост поставлен: зона стройки раздалась кругом ${fmt1(SUP.outpost.zone / CM)} м. Дерева ${wood}, камня ${stone}.`);
      return; }
    if (!st.err && !S.res) { food();
      hint(`${S.ru}: поставлено. ${S.eats ? `Ест ${S.eats} пшеницы за каждую еду (завтрак, обед, ужин) — поест со следующей; не хватит пшеницы — голоден: первая ночь ×0,7, вторая подряд — не выйдет; нужна ферма. ` : ""}Пшеница: ${fmt(wheat)}, за одну еду уходит ${foodUse}. Дерева осталось ${wood}.`);
      return; }
    hint(st.err ? st.err : `${S.ru} поставлена. ${doorOf(b) < 0 ? "<b>Отрезана:</b> обозу не проехать к крепости — нужна открытая земля и ворота в стене («Ворота»)." : `Обоз — каждый час: днём ${DAY_H} по ${loadOf(b)} ${S.resRu}, ночью ${NIGHT_H} по ${loadOf(b) * NIGHT_K} под ордой; путь обоза отмечен огоньками.`}${st.tool === "saw" ? ` Рубит лес только в круге ${fmt1(S.reach / CM)} м — он отмечен.` : ""} Дерева осталось ${wood}.`);
    return; }
  // стены бригадой (sim/crews.js): штрих разметил куски — строят по очереди, платится по ходу
  if (st.pn && ["wall", "gate", "up", "raise"].includes(st.tool)) { const what = { wall: `Стена: ${fmt1(st.put / CM / Math.max(1, WALL_W))} м`, gate: `Ворота: ${fmt1(st.put / CM)} м`, up: `Улучшение: ${st.put} клеток`, raise: `Выше: ${st.put} клеток` }[st.tool];
    hint(`<b>${what}</b> — кусков ${st.pn}: строят бригады по очереди, ${st.tool === "wall" || st.tool === "gate" ? "дерево" : "камень"} уходит по ходу стройки. Над ждущим куском — молоток и номер.${st.out ? " За краем зоны не строят." : ""}`);
    return; }
  if (st.tool === "gate") { hint(st.put ? `Ворота: ${fmt1(st.put / CM)} м — обозы пройдут здесь.${st.out ? " За краем зоны не ставят." : ""}${st.lack ? " Дерева не хватило." : ""} Дерева осталось ${wood}.`
    : st.lack ? `Ворота — ${GATEP.wood} дерева за клетку, дерева не хватает.` : "Ведите по стене или по земле — встанут ворота."); return; }
  if (st.tool === "wall") hint(st.put ? `Стена: ${fmt1(st.put / CM / WALL_W)} м${WALL_LV ? ` высотой ${HEIGHT_M[WALL_LV]} м, камень уступами, толщина ${fmt1(WALL_T(WALL_LV) / CM)} м${st.thick ? ` (наросло внутрь ${st.thick} клеток)` : ""}; камня осталось ${stone}` : ""}${WALL_W > 1 ? ` в ${WALL_W} слоя` : ""}${st.skip ? " — скалы и крепость пропущены" : ""}${st.out ? " — за краем зоны не строят: нужен аванпост" : ""}${st.lack ? " — дерева не хватило" : ""}. Дерева осталось ${wood}.`
    : st.out ? "За краем зоны стройки стену не ставят — поставьте аванпост ближе."
    : st.lack ? "Дерева не хватает — снесите лишнее кнопкой «Снести», дерево вернётся." : "Стену не ставят на скалах, на крепости и на постройках.");
  else if (st.tool === "raise") hint(st.put ? `Стена выше: ${st.put} клеток${st.top ? ` — до ${HEIGHT_M[st.top]} м снаружи, внутрь — уступами; толщина — ${fmt1(WALL_T(st.top) / CM)} м` : ""}${st.thick ? `, наращено внутрь ${st.thick} клеток` : ""}${st.lack ? " — камня не хватило" : ""}. Камня осталось ${stone}.`
    : st.lack ? `Камня не хватает: следующий уровень — ${RAISE_STONE.slice(1).map((v, k) => `${HEIGHT_M[k + 1]} м — ${fmt1(v)}`).join(", ")} камня за клетку, и столько же за каждую клетку, на которую стена нарастает внутрь.`
    : st.thin ? "Выше поднимается только толстая стена — 2–3 слоя (кружок «×1/×2/×3» у кнопки «Стена»)."
    : st.wood ? "Дерево выше не поднять — сначала камень: «Улучшить»." : st.capped ? `Выше ${HEIGHT_M[st.top]} м — Главный корпус Академии.` : st.top ? `Выше некуда: ${HEIGHT_M[st.top]} м.` : "Ведите по толстой каменной стене: каждый проход поднимает её на уровень.");
  else if (st.tool === "up" && st.fixed) hint(`Починено построек: ${st.fixed}${st.lack ? " — на остальное дерева не хватило" : ""}. Дерева осталось ${wood}.`);
  else if (st.tool === "up") hint(st.put ? `Улучшено клеток стены: ${st.put}${st.top ? ` — до «${TIERS[st.top].ru}»` : ""}${st.lack ? " — камня не хватило" : ""}. Камня осталось ${stone}.`
    : st.lack ? `Камня не хватает: следующий уровень — ${TIERS.slice(2).map(t => `${t.ru.toLowerCase()} ${fmt1(t.stone)}`).join(", ")} камня за клетку.`
    : st.capped ? `Выше «${TIERS[wallCapTier()].ru}» — Главный корпус Академии.` : st.even && UP_TO ? `Стена уже «${TIERS[UP_TO].ru}» или выше.` : "Ведите по стене: каждый проход поднимает её на уровень (ворота не улучшаются).");
  else hint(st.got || st.gotS ? `Снесено: дерево +${st.got}, камень +${st.gotS || 0}. Всего дерева ${wood}, камня ${stone}.` : "Здесь нечего сносить: ведите по стене."); }
function breakPal(c) { const stoneWall = PTIER[c] >= 2;
  // звук пролома — по материалу; постройка рухнула — обвал (раз)
  { const at = [c % GW, (c / GW) | 0], b = PALT[c] === 2 && BID[c] ? BLDS[BID[c] - 1] : null;
    SND.play(PTIER[c] >= 4 ? "wall_break_iron" : stoneWall ? "wall_break_stone" : "wall_break_wood", { at });
    if (b && !b.ruinS) { PALHP[c] = 0; if (!bStands(b)) { b.ruinS = true; SND.play(b.kind === "store" ? "store_ruin" : "bld_ruin", { at });
      // разбили ночью: добывалка — набег заново, твари могут свить гнездо (sim/vidy.js)
      if (phase === "night") vidyRuin(b);
      if (phase === "night") { let lost = 0;   // жители: дом — сверх оставшихся мест; постройка снабжения на ночной смене — её работники
        if (b.kind === "house") lost = popLose((run.pop || 0) - popCap(), "home");
        else if (WORK[b.kind] && !b.closed) lost = popLose(b.staff || 0, "work");
        if (lost) { UI.floatAt(b.x0 + b.size / 2, b.z0 + b.size / 2, `<b class="bad">−${lost} жит.</b>`, 0); updateHud(); } } } } }
  PALHP[c] = 0; if (PALT[c] !== 2) PALT[c] = 0; PTIER[c] = 0; PHL[c] = 0; palDirty = true; wallChanged(c);
  if (phase === "night") { startJob(); shBroke.push(c); } else flowDirty = true; tint(c, stoneWall ? [70, 66, 62] : [40, 30, 24], 0.6);
  for (let j = 0; j < 6; j++) debris(c % GW + 0.5, 1 + Math.random() * 3, ((c / GW) | 0) + 0.5, (Math.random() - 0.5) * 10, 6 + Math.random() * 8, (Math.random() - 0.5) * 10, 1.2, 0.35, stoneWall ? L3(150, 140, 130) : L3(120, 84, 52)); }

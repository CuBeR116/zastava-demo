"use strict";
/* Шапка и кнопки инструментов. */

/* жетоны кругов из руки: ночной ряд и «в дело» днём (ui/tools.js) */
function handToks() { return run.hand.map((name, i) => { const s = LIB[name];
  const old = ICON[s.fire ? "fire" : "shard"], au = s.icon || artUrl(s.art);   /* рисунок вещество × форма; нет листа для вещества — прежний значок */
  return `<button type="button" class="n-tok${s.art && s.art.moving ? " mv" : ""}${au ? " art" : ""}" style="--tier:${TIER_COL[s.tier] || "#0b0a09"};--mc:${(s.art && MAT_COL[s.art.mat]) || "#0000"}" data-i="${i}" aria-pressed="${i === sel && !(phase === "day" && dayLevel)}" title="${s.name} · ${fmt(s.cost)} Э${s.tar ? ` · смола ${s.tar}` : ""}" aria-label="${s.name}, ${fmt(s.cost)} этера"><img src="${au || old}" alt="" onerror="this.onerror=null;this.src='${old}'"><span>${fmt(s.cost)}</span></button>`; }).join(""); }
function renderTools() {
  renderSquad(); $("tools").style.display = phase === "day" ? "none" : "";
  if (phase === "day") { renderPicked(); $("tools").innerHTML = "";
    renderFab();
    $("bar").innerHTML = "";
    UI.renderClock();
    return; }   // «К бою» — сургуч у часов дня в углу поля (./zastava-ui.js); под полем днём — только полоса выбранного
  UI.renderClock();
  renderFab();
  closeBuild();
  /* ночь — один ряд (автор 03.12.2026: «UI для ночи по образцу дня»): пауза, круглые жетоны кругов (значок и цена, имя —
     в подсказке), скорость; счёт тварей — один, сверху посередине; обозы — делениями на часах */
  $("tools").innerHTML = `<button type="button" class="n-round" id="pause" aria-pressed="${paused}" aria-label="${paused ? "Продолжить" : "Пауза"}"><img src="${paused ? ICON.play : ICON.pause}" alt=""></button>`
    + handToks()
    + `<button type="button" class="n-round sq" id="speed" aria-label="Скорость">×${speed}</button>`;
  $("bar").innerHTML = "";
  $("pause").onclick = () => { paused = !paused; SND.play(paused ? "pause_in" : "pause_out"); SND.pause(paused); renderTools(); };
  $("speed").onclick = () => { speed = speed === 1 ? 2 : speed === 2 ? 4 : 1;
    SND.play("speed", { v: speed === 1 ? 0 : speed === 2 ? 1 : 2 });
    $("speed").textContent = "×" + speed; }; }
$("tools").addEventListener("click", e => { const t = e.target.closest("[data-t]");
  if (t) { tool = tool === t.dataset.t ? null : t.dataset.t; renderTools(); return; }
  const b = e.target.closest("[data-i]"); if (!b || b.disabled) return; sel = +b.dataset.i; SND.play("token"); renderTools(); spellHint(); });
/* Товары цепочек — выпадающим списком (автор 08.12.2026: «Такие цепочки товаров, под выпадающим списком хранить надо будет. Они
   не так важны, не надо будет их постоянно показывать наверное»): в шапке — кнопка-сундук, по касанию под шапкой — список:
   значок и число, мелко — предел склада; красным — на ужин не хватает; чего ещё не было — бледным. Слова — в подсказке.
   Касание мимо — закрыть. Постоянные ресурсы (дерево, камень, пшеница, мясо, медяки, жители) остаются в шапке. */
// хмеля и винограда нет: они не на складе — сразу в переработку своего района (sim/areas.js, автор 09.12.2026)
const GOODS_LIST = ["beer", "wine", "herbs", "hide", "leather", "ore", "coal", "iron", "tar"];
const GDS = { el: null };
function goodsPaint() { if (!GDS.el || !GDS.el.classList.contains("on")) return; const need = goodsNeed(), day = phase === "day";
  /* уголь зимой (11.12.2026): куда уходит — кузнице на час (её не трогают) и на тепло домов; значок зимы и расход в час */
  const hp = winterOn() ? heatPlan() : null;
  GDS.el.innerHTML = GOODS_LIST.map(r => { const v = getRes(r), ph = day ? perHourOf(r) : 0, nd = need[r] || 0, hc = r === "coal" && hp ? hp.coal : 0;
    const tip = `${RES_RU[r].toLowerCase()}: ${fmt(v)} из ${fmt(capOf(r))}${ph ? `, обозами +${fmt1(ph)} в час` : ""}${nd ? `; за ужином нужно ${nd}` : ""}`
      + (r === "coal" && hp ? `; кузнице оставляют ${fmt(hp.smith)} на час, на тепло домов −${fmt1(hc)} в час${hc ? "" : " (угля сверх кузницы нет — топят дровами)"}` : "");
    const ic = ICON.winter ? `<img class="ic" src="${ICON.winter}" alt="зима">` : "❄";
    return `<span class="gd-it${nd > v ? " lack" : ""}${v || ph ? "" : " zero"}" title="${tip}" aria-label="${tip}"><img src="${ICON[r]}" alt=""><b>${fmt(v)}</b><small>/${fmt(capOf(r))}</small>${hc ? `<em class="inc neg">${ic}−${fmt1(hc)}/ч</em>` : ""}</span>`; }).join(""); }
function goodsOpen(on) { const btn = $("rGoods"); if (!btn) return;
  if (!GDS.el) { if (on === false) return; GDS.el = document.createElement("div"); GDS.el.id = "goodsPanel"; GDS.el.setAttribute("role", "dialog"); GDS.el.setAttribute("aria-label", "Товары");
    document.body.appendChild(GDS.el);
    addEventListener("pointerdown", e => { if (GDS.el.classList.contains("on") && !GDS.el.contains(e.target) && !btn.contains(e.target)) goodsOpen(false); }, true); }
  const open = on === undefined ? !GDS.el.classList.contains("on") : !!on;
  if (open) { const r = document.querySelector(".n-top").getBoundingClientRect(); GDS.el.style.top = Math.round(r.bottom + 4) + "px"; }
  GDS.el.classList.toggle("on", open); btn.setAttribute("aria-expanded", open); if (open) goodsPaint(); }
if ($("rGoods")) $("rGoods").addEventListener("click", () => { SND.play(GDS.el && GDS.el.classList.contains("on") ? "tools_close" : "tools_open"); goodsOpen(); });
function updateHud() {
  const day = phase === "day";
  $("night").textContent = `${biomeOf().ru} · ${day ? "день" : "ночь"} ${run.night + 1} · ${waveOf(run.night) >= 0 ? `волна ${waveOf(run.night) + 1} из ${NIGHTS.length}` : `орда через ${toWave(run.night)} сут.`} · ${skyOf(phase, run.night).ru}${sides.length ? ` · с ${sidesRu()}` : ""}`;
  $("rDay").querySelector("img").src = day ? ICON.sun : ICON.moon;
  $("rDay").querySelector("span").textContent = run.night + 1;   // только номер — сколько всего, не показываем (автор 02.12.2026)
  $("rDay").style.display = "none";   // номер дня — на часах, и днём и ночью (автор 02.12.2026)
  document.querySelector(".n-top").classList.add("ready");
  document.querySelector(".n-top").classList.toggle("night", !day);
  { const kb = $("keepBar"), kh = Math.max(0, keepHP);   // крепость — над крепостью, только ночью: днём её не бьют (keepBarTick ставит на место)
    kb.hidden = day;
    kb.querySelector("u").style.width = (100 * kh / keepMax()) + "%";
    kb.querySelector("b").textContent = fmt(kh);
    kb.classList.toggle("low", kh < keepMax() * 0.3); }
  for (const [id, r, v] of [["rWood", "wood", wood], ["rStone", "stone", stone]]) { const cap = capOf(r);
    // сверх предела склада довезённое пропадает — считаем, сколько влезет, и красим оранжевым
    const [lo, hi] = day ? incomeOf(r) : [0, 0], free = Math.max(0, cap - v), lim = hi > free, ph = day ? perHourOf(r) : 0;
  /* столбик узкий: днём под запасом — прирост в час (автор 08.12.2026), иначе предел; до утра и предел — в подсказке;
     упёрлось в предел склада — прирост оранжевый */
  /* зима (08.12.2026): у дерева прирост — уже за вычетом тепла, со снежинкой; уходит больше, чем везут, — красным */
  // топят углём (heatPlan, sim/supply.js) — с дерева тепло не уходит, расход угля — в списке товаров
  const heat = day && r === "wood" && winterOn() ? heatPlan().wood : 0, net = ph - heat;
  $(id).querySelector("span").innerHTML = `${fmt(v)}${ph || heat ? `<em class="inc${lim ? " lim" : ""}${net < 0 ? " neg" : ""}">${heat ? (ICON.winter ? `<img class="ic" src="${ICON.winter}" alt="зима">` : "❄") : ""}${net < 0 ? "−" : "+"}${fmt1(Math.abs(net))}/ч</em>` : `<small>/${fmt(cap)}</small>`}`;
  $(id).title = `${r === "wood" ? "дерево" : "камень"}: ${fmt(v)} из ${fmt(cap)}${ph ? `, +${fmt1(ph)} в час` : ""}${heat ? `, зима: на тепло −${fmt1(heat)} в час${run.cold ? " — дров нет, жители мёрзнут" : ""}` : ""}${r === "wood" && day && winterOn() && !heat ? ", зима: дома топят углём" : ""}${hi ? `, до утра привезут ${rangeTxt(Math.min(lo, free), Math.min(hi, free))}` : ""}`; /* предел складов — всегда (автор 02.12.2026); днём под ним — сколько привезут за сутки (03.12.2026) */
  $(id).classList.toggle("full", v >= cap); }
  wxHud();   // погода — значок и часы (render/weather.js)
  food();   // еда — запас: в шапке — сколько есть и предел склада, как у дерева и камня (03.12.2026)
  /* жители (автор 08.12.2026: «сколько нужно жителей для всех зданий суммарно, сколько сейчас»): в шапке — сколько есть / сколько
     нужно всем постройкам и гарнизонам; не хватает — «нужно» красным; мест в домах — в подсказке */
  staffAll(); normStock(); { const cap = popCap(), pop = run.pop || 0; let need = 0; for (const b of BLDS) if (!b.gone) need += needOf(b);
    $("rPop").querySelector("span").innerHTML = `${fmt(pop)}<small${pop < need ? ' class="short"' : ""}>/${fmt(need)}</small>`;
    $("rPop").title = `жители: ${pop} в городе, нужно постройкам ${need}${pop < need ? ` — не хватает ${need - pop}` : ""}, мест ${cap}; работают ${(run.pop || 0) - popIdle - popSoldiers}, солдат ${popSoldiers}, без дела ${popIdle}${run.popHungry ? " — голодны: переселенцы не идут" : ""}`;
    if (run.cold && winterOn()) $("rPop").title += " — мёрзнут: дров нет, обозы слабее, переселенцы не идут";
    $("rPop").classList.toggle("lack", !!run.popHungry || !!(run.cold && winterOn())); }
  { const tax = taxDay(), out = wagesDay() + drillsDay();   // медяки и что будет за ужином (sim/coins.js)
    $("rCoin").querySelector("span").innerHTML = fmt(copper);
    $("rCoin").title = `медяки: ${fmt(copper)}; за ужином налог +${tax}, жалованье и полигоны −${out}`; $("rCoin").classList.toggle("lack", out > copper + tax); }
  $("rMeat").querySelector("span").innerHTML = `${fmt(meat)}<small>/${fmt(capOf("meat"))}</small>`;
  $("rMeat").classList.toggle("ok", meat >= SQUAD.length * FOOD.meatMage && kitchenLv() > 0);   // хватит на следующую еду всем магам — золотым
  $("rFood").querySelector("span").innerHTML = `${fmt(wheat)}<small>/${fmt(capOf("food"))}</small>`;
  $("rFood").classList.toggle("low", wheat < foodUse || BLDS.some(b => !b.gone && SUP[b.kind].eats && b.fed === false));
  /* товары цепочек — выпадающим списком (ниже, goodsPaint): кнопка-сундук видна, когда цепочки начаты — есть товар или постройка,
     что его делает; красная — чего-то не хватает на ужин. Страница из старого кэша — без кнопки: шапка как была. */
  { const g = $("rGoods"); if (g) { const on = GOODS_LIST.some(r => getRes(r) > 0) || BLDS.some(b => !b.gone && b.kind === "smithy") || BLDS.some(b => !b.gone && (SUP[b.kind].from || SUP[b.kind].make || b.kind === "mine" || (CROPS[b.kind] && b.kind !== "farm")));
      g.hidden = !on; if (!on) goodsOpen(false);
      if (on) { const need = goodsNeed(); g.classList.toggle("lack", GOODS_LIST.some(r => (need[r] || 0) > getRes(r))); goodsPaint();
        /* на кнопке — железо (автор 09.12.2026: «железо оставить. Но, куда засунуть вот железо, чтобы по UI влез»): оно идёт на
           стены, башни и доспех — его видно всегда, как дерево и камень; ▾ — касание раскрывает весь список. Пока железа нет и
           кузницы нет — сундук, как раньше */
        const ir = getRes("iron") > 0 || BLDS.some(b => !b.gone && b.kind === "smithy"), html = ir ? `<img src="${ICON.iron}" alt=""><b>${fmt(getRes("iron"))}</b><i aria-hidden="true">▾</i>` : `<img src="${ICON.chest}" alt="">`;
        if (g.dataset.h !== html) { g.innerHTML = html; g.dataset.h = html; }
        g.classList.toggle("iron", ir); g.title = ir ? `железо: ${fmt(getRes("iron"))} из ${fmt(capOf("iron"))}; касание — все товары` : "товары"; } } }
  if (day) { $("big").textContent = `день ${run.night + 1}`; $("sub").textContent = `ночью — ${fmt(N)} тварей с ${sidesRu()}`; }
  else { $("big").innerHTML = `<img src="${ICON.skull}" alt="тварей">${fmt(n + pending)}`;
    // перемотка подхода — значком (автор 08.12.2026: интерфейс — минимум текста; значок r_march — Codex)
    $("sub").innerHTML = `${pending ? `в лесу ещё ${fmt(pending)}` : "все вышли"}${marchK > 1.5 ? ` <img class="sub-ico" src="./ui/r_march.webp" alt="твари на подходе" title="Твари на подходе — время ×${MARCH.k}">×${MARCH.k}` : ""}${atKeep > 0 ? ` · грызут крепость: ${fmt(atKeep)} в с` : ""}${dawnQ > 5 && n && !pending ? ` <img class="sub-ico" src="${ICON.sun}" alt="до рассвета" title="Крепость не грызут — рассвет через ${Math.ceil(DAWN.quiet - dawnQ)} с: выжившие уйдут к следующей орде">${Math.ceil(DAWN.quiet - dawnQ)}` : ""}${BURNS.length ? ` <img class="sub-ico" src="${ICON.fire}" alt="горит построек" title="Горит построек; тушат — ${blazeBusy()} из ${blazeCrews()} бригад">${BURNS.length}` : ""}`;
    if ($("bLeft")) { $("bLeft").textContent = fmt(n + pending); $("bCarts").textContent = carts.length; } updateSquad(); }
  $("gate").textContent = ""; $("pend").textContent = "";
  $("kills").innerHTML = day ? "" : [["огонь", 0], ["взрывы", 1], ["копья", 2], ["страж", 3], ["с крепости", 4], ["вышки", 5], ["караульни", 6], ["смола", 7], ["лучники", 8], ["башни стихий", 9], ["жители", 11]].filter(([, i]) => kills[i]).map(([w, i]) => `${w} <b>${fmt(kills[i])}</b>`).join("<br>");
  $("perf").textContent = `${fmt(perf.fps)} к/с · шаг ${fmt1(perf.sim)} мс · путь ${fmt(perf.flow)} мс${job ? " · считает…" : ""} · ${fmt(perf.tris / 1000)} тыс. треуг.`;
  /* кнопка может пережить круг: книга (formaSync) меняет руку раньше, чем перерисованы кнопки, — такую просто гасим */
  if (!day) $("tools").querySelectorAll("[data-i]").forEach(b => { const sp = LIB[run.hand[+b.dataset.i]]; b.disabled = !sp || !mages.some(m => !m.off && m.E >= sp.cost); });
  buildAfford();
  UI.update();
}
$("oOpts").addEventListener("click", e => { const b = e.target.closest(".opt"); if (!b) return;
  if (b.dataset.a === "new") { SND.play("new_run"); saveDel(); return newRun(); }
  if (b.dataset.a === "acad") { SND.play("parch_open"); return openAcademy(); }
  SND.play(/^Круг/.test(REWARDS[+b.dataset.r].name) ? "reward_spell" : "seal"); REWARDS[+b.dataset.r].apply(run); run.night++; startNight(); });
$("menu").addEventListener("click", () => { SND.play($("help").classList.contains("on") ? "parch_close" : "parch_open");
  $("help").classList.toggle("on"); });
$("compass").addEventListener("click", () => { SND.play("compass"); yaw = 0; placeCam(); });
$("helpClose").addEventListener("click", () => $("help").classList.remove("on"));
$("again").addEventListener("click", () => { $("help").classList.remove("on"); saveDel(); newRun(); });

/* Полоса крепости над крепостью (автор 06.12.2026: «а если здоровье крепости будет над самой крепостью?»): каждый кадр — точка
   над верхом замка на экран; ушла из кадра (или за камеру) — полоса у края, на линии от середины экрана к крепости, стрелка —
   к ней; нажать — камера к крепости. Сверху и снизу края — отступы под шапку поля, часы и жетоны. */
const KEEP_BAR_Y = KEEP.h + 14, KEEP_EDGE = { top: 100, bottom: 160, side: 22 };
function keepBarTick() { const kb = $("keepBar"); if (kb.hidden) return;
  uiV.set(CX + 0.5, KEEP_BAR_Y, CZ + 0.5).project(cam);
  const W = canvas.clientWidth, H = canvas.clientHeight, behind = uiV.z > 1;
  let x = (uiV.x + 1) / 2 * W, y = (1 - uiV.y) / 2 * H;
  if (behind) { x = W - x; y = H - y; }   // за камерой — проекция зеркалится
  const hw = kb.offsetWidth / 2 + KEEP_EDGE.side, x0 = hw, x1 = W - hw, y0 = KEEP_EDGE.top, y1 = H - KEEP_EDGE.bottom;
  const out = behind || x < x0 || x > x1 || y < y0 + 20 || y > y1;
  kb.classList.toggle("edge", out);
  if (out) { const cx = W / 2, cy = (y0 + y1) / 2, dx = x - cx, dy = y - cy;
    const k = Math.min(dx ? (dx > 0 ? x1 - cx : cx - x0) / Math.abs(dx) : 1e9, dy ? (dy > 0 ? y1 - cy : cy - y0) / Math.abs(dy) : 1e9);
    x = cx + dx * k; y = cy + dy * k;
    const an = Math.atan2(dy, dx), ux = Math.cos(an), uy = Math.sin(an), a = kb.offsetWidth / 2, b = kb.offsetHeight / 2,
      R = 1 / Math.hypot(ux / a, uy / b) + 9;   // до края плашки (эллипс) по направлению к крепости и ещё немного
    kb.querySelector(".ar").style.transform = `translate(-50%,-50%) translate(${(ux * R).toFixed(1)}px,${(uy * R).toFixed(1)}px) rotate(${an}rad)`; }
  kb.style.left = x.toFixed(1) + "px"; kb.style.top = y.toFixed(1) + "px"; }
$("keepBar").addEventListener("click", () => { tx = CX + 0.5; tz = CZ + 0.5; placeCam(); keepBarTick(); });

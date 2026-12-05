"use strict";
/* Шапка и кнопки инструментов. */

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
    + run.hand.map((name, i) => { const s = LIB[name];
    const old = ICON[s.fire ? "fire" : "shard"], au = artUrl(s.art);   /* рисунок вещество × форма; нет листа для вещества — прежний значок */
    return `<button type="button" class="n-tok${s.art && s.art.moving ? " mv" : ""}${au ? " art" : ""}" style="--tier:${TIER_COL[s.tier] || "#0b0a09"};--mc:${(s.art && MAT_COL[s.art.mat]) || "#0000"}" data-i="${i}" aria-pressed="${i === sel}" title="${s.name} · ${fmt(s.cost)} Э" aria-label="${s.name}, ${fmt(s.cost)} этера"><img src="${au || old}" alt="" onerror="this.onerror=null;this.src='${old}'"><span>${fmt(s.cost)}</span></button>`; }).join("")
    + `<button type="button" class="n-round sq" id="speed" aria-label="Скорость">×${speed}</button>`;
  $("bar").innerHTML = "";
  $("pause").onclick = () => { paused = !paused; SND.play(paused ? "pause_in" : "pause_out"); SND.pause(paused); renderTools(); };
  $("speed").onclick = () => { speed = speed === 1 ? 2 : speed === 2 ? 4 : 1;
    SND.play("speed", { v: speed === 1 ? 0 : speed === 2 ? 1 : 2 });
    $("speed").textContent = "×" + speed; }; }
$("tools").addEventListener("click", e => { const t = e.target.closest("[data-t]");
  if (t) { tool = tool === t.dataset.t ? null : t.dataset.t; renderTools(); return; }
  const b = e.target.closest("[data-i]"); if (!b || b.disabled) return; sel = +b.dataset.i; SND.play("token"); renderTools(); spellHint(); });
function updateHud() {
  const day = phase === "day";
  $("night").textContent = `Чаща · ${day ? "день" : "ночь"} ${run.night + 1} · ${waveOf(run.night) >= 0 ? `волна ${waveOf(run.night) + 1} из ${NIGHTS.length}` : `орда через ${toWave(run.night) + 1} сут.`} · ${skyOf(phase, run.night).ru}${sides.length ? ` · с ${sidesRu()}` : ""}`;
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
    const [lo, hi] = day ? incomeOf(r) : [0, 0], free = Math.max(0, cap - v), lim = hi > free;
  // столбик узкий: есть привоз до утра — он вместо предела (предел — в подсказке; упёрлось в предел — привоз оранжевый)
  $(id).querySelector("span").innerHTML = `${fmt(v)}${hi ? `<em class="inc${lim ? " lim" : ""}">${rangeTxt(Math.min(lo, free), Math.min(hi, free))}</em>` : `<small>/${fmt(cap)}</small>`}`;
  $(id).title = `${r === "wood" ? "дерево" : "камень"}: ${fmt(v)} из ${fmt(cap)}${hi ? `, до утра привезут ${rangeTxt(Math.min(lo, free), Math.min(hi, free))}` : ""}`; /* предел складов — всегда (автор 02.12.2026); днём под ним — сколько привезут за сутки (03.12.2026) */
  $(id).classList.toggle("full", v >= cap); }
  food();   // еда — запас: в шапке — сколько есть и предел склада, как у дерева и камня (03.12.2026)
  staffAll(); normStock(); { const cap = popCap(); $("rPop").querySelector("span").innerHTML = `${fmt(run.pop || 0)}<small>/${fmt(cap)}</small>`;
    $("rPop").title = `жители: ${run.pop || 0} в городе, мест ${cap}; работают ${(run.pop || 0) - popIdle - popSoldiers}, солдат ${popSoldiers}, без дела ${popIdle}${run.popHungry ? " — голодны: переселенцы не идут" : ""}`;
    $("rPop").classList.toggle("lack", !!run.popHungry); }
  { const tax = taxDay(), out = wagesDay() + drillsDay();   // медяки и что будет за ужином (sim/coins.js)
    $("rCoin").querySelector("span").innerHTML = fmt(copper);
    $("rCoin").title = `медяки: ${fmt(copper)}; за ужином налог +${tax}, жалованье и полигоны −${out}`; $("rCoin").classList.toggle("lack", out > copper + tax); }
  $("rMeat").querySelector("span").innerHTML = `${fmt(meat)}<small>/${fmt(capOf("meat"))}</small>`;
  $("rMeat").classList.toggle("ok", meat >= SQUAD.length * FOOD.meatMage && kitchenLv() > 0);   // хватит на следующую еду всем магам — золотым
  $("rFood").querySelector("span").innerHTML = `${fmt(wheat)}<small>/${fmt(capOf("food"))}</small>`;
  $("rFood").classList.toggle("low", wheat < foodUse || BLDS.some(b => !b.gone && SUP[b.kind].eats && b.fed === false));
  if (day) { $("big").textContent = `день ${run.night + 1}`; $("sub").textContent = `ночью — ${fmt(N)} тварей с ${sidesRu()}`; }
  else { $("big").innerHTML = `<img src="${ICON.skull}" alt="тварей">${fmt(n + pending)}`;
    $("sub").textContent = `${pending ? `в лесу ещё ${fmt(pending)}` : "все вышли"}${atKeep > 0 ? ` · грызут крепость: ${fmt(atKeep)} в с` : ""}`;
    if ($("bLeft")) { $("bLeft").textContent = fmt(n + pending); $("bCarts").textContent = carts.length; } updateSquad(); }
  $("gate").textContent = ""; $("pend").textContent = "";
  $("kills").innerHTML = day ? "" : [["огонь", 0], ["взрывы", 1], ["копья", 2], ["страж", 3], ["с крепости", 4], ["вышки", 5], ["караульни", 6], ["смола", 7], ["лучники", 8], ["башни стихий", 9]].filter(([, i]) => kills[i]).map(([w, i]) => `${w} <b>${fmt(kills[i])}</b>`).join("<br>");
  $("perf").textContent = `${fmt(perf.fps)} к/с · шаг ${fmt1(perf.sim)} мс · путь ${fmt(perf.flow)} мс${job ? " · считает…" : ""} · ${fmt(perf.tris / 1000)} тыс. треуг.`;
  if (!day) $("tools").querySelectorAll("[data-i]").forEach(b => { b.disabled = !mages.some(m => !m.off && m.E >= LIB[run.hand[+b.dataset.i]].cost); });
  UI.update();
}
$("oOpts").addEventListener("click", e => { const b = e.target.closest(".opt"); if (!b) return;
  if (b.dataset.a === "new") { SND.play("new_run"); saveDel(); return newRun(); }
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

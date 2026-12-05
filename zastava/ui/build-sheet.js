"use strict";
/* Нижний лист стройки. */

/* Стройка — нижний лист (см. renderBuild). Днём под полем ничего нет: выбранное — кнопкой с ценой в углу поля. */
/* Значки построек и стен в меню стройки (автор 03.12.2026: «иконки для зданий, через Codex»): гравюрой по макету, Codex
   перерисовал воксельные модели (лист — «Значки — лист моделей.html»), режет ../../Арты/Оборона — значки построек 2026-12-03/вырезать.py
   в ./ui/b_<постройка>.webp. Догрузилась картинка — она заменяет SVG-заглушку везде, где берут ICON[t.art]. */
for (const k of ["outpost", "camp", "shrine", "saw", "quarry", "farm", "hunt", "pasture", "canteen", "store", "trophy", "tower", "hut",
  "archer", "shield", "infirmary", "tar", "fire", "ice", "earth", "air", "wall", "gate", "up", "erase", "house", "market", "bank", "drill", "tavern", "bakery", "smithy"]) {
  const im = new Image(), url = `./ui/b_${k}.webp`;
  im.onload = () => { ICON["b_" + k] = url;
    if (TOOLS[k]) TOOLS[k].art = "b_" + k;
    clearTimeout(bIconT);
    bIconT = setTimeout(() => { if (typeof renderTools === "function" && run) renderTools(); }, 50); };
  im.src = url; }
var bIconT = 0;
/* Значки толщины и высоты стены (Codex, 04.12.2026; режет ../../Арты/Оборона — значки стен 2026-12-04/вырезать.py общим
   масштабом на группу, по низу — разница толщин и высот видна): ./ui/w_th1..3, w_h0..4; до загрузки — SVG. */
for (const k of ["th1", "th2", "th3", "h0", "h1", "h2", "h3", "h4"]) { const im = new Image(), url = `./ui/w_${k}.webp`;
  im.onload = () => { ICON["w_" + k] = url;
    clearTimeout(bIconT);
    bIconT = setTimeout(() => { if (typeof renderFab === "function" && run && !pickOpen) renderFab(); }, 50); };
  im.src = url; }
/* Значки ресурсов и счётчиков шапки (автор 03.12.2026: «иконки для ресурсов»): дерево, камень, еда, этер, крепость,
   убитые, обоз — Codex в том же стиле, ./ui/r_<ключ ICON>.png. Догрузилась — заменяет SVG в ICON и в уже стоящих <img data-i>. */
// people — жители (Codex, 05.12.2026)   // + кнопки: строить, отмена, камера
for (const k of ["wood", "stone", "food", "meat", "coin", "people", "vial", "tower", "skull", "cart", "hammer", "cancel", "hand", "fork"]) {
  const im = new Image(), url = `./ui/r_${k}.webp`;
  im.onload = () => { ICON[k] = url; document.querySelectorAll(`img[data-i="${k}"]`).forEach(i => { i.src = url; });
    clearTimeout(bIconT);
    bIconT = setTimeout(() => { if (typeof renderTools === "function" && run) { renderTools();
        renderSquad();
        updateHud();
        if (typeof renderFab === "function") renderFab(); } }, 50); };
  im.src = url; }
// щитоносцы, лучники, маги стихий — вид вышки и караульни на II уровне (SPEC)
const SECTIONS = [["Застава", ["outpost", "camp", "shrine"]], ["Город", ["house", "market", "bank", "tavern", "bakery"]], ["Стены", ["wall", "gate", "up", "raise", "erase"]], ["Снабжение", ["saw", "quarry", "farm", "hunt", "pasture", "canteen", "store"]], ["Добыча с тварей", ["trophy"]], ["Стража", ["tower", "hut", "drill", "smithy", "infirmary", "tar"]]];
const EXTRA_INFO = {
  wall: () => `прочность клетки ${fmt(TIERS[1].hp)}; улучшением — до ${fmt(TIERS[WALL_MAX].hp)}`,
  up: () => `стен в заставе: ${PALS.filter(c => PALHP[c] > 0 && PALT[c] !== 2).length} клеток`,
  gate: () => `прочность клетки ${GATEP.hp}`,
  erase: () => "", };
function builtLine(k) { const bs = BLDS.filter(b => !b.gone && b.kind === k); if (!bs.length) return ["", false];
  const bad = bs.filter(b => !bWorks(b)).length, hungry = bs.filter(b => SUP[k].eats && b.fed === false).length, cut = bs.filter(b => SUP[k].res && doorOf(b) < 0).length;
  return [`стоит: ${bs.length}${bad ? ` · разрушено: ${bad}` : ""}${hungry ? ` · без еды: ${hungry}` : ""}${cut ? ` · отрезано: ${cut}` : ""}`, bad || hungry || cut]; }
/* Нижний лист стройки: вкладка — раздел (первый раз — тот, где последнее выбранное, дальше — тот, что открывали),
   плитка — значок, название, цена, в углу —
   сколько уже стоит (красным — если что-то разрушено, без еды или отрезано). Описание — подсказкой, когда взяли в руку. */
/* значки разделов — из готовых рисунков игры (автор 04.12.2026); выбранный раздел помнится, пока игра открыта */
const TAB_ICON = { "Застава": "r_banner", "Стены": "b_wall", "Снабжение": "r_wood", "Добыча с тварей": "r_skull", "Стража": "r_guard" };
let buildTab = null;
function renderBuild(flip = "") { if (!$("build").classList.contains("on")) return;
  if (buildTab === null) buildTab = Math.max(0, SECTIONS.findIndex(([, ks]) => ks.includes(lastTool)));
  const [, ks] = SECTIONS[buildTab];
  /* высота листа одна для всех разделов (автор 03.12.2026): рядов — сколько у самого длинного раздела */
  const cols = matchMedia("(min-width:480px)").matches ? 4 : 3, rows = Math.max(...SECTIONS.map(([, s]) => Math.ceil(s.length / cols)));
  $("build").innerHTML = `<div class="b-grip" aria-hidden="true"></div><header class="b-head"><div class="b-tabs" role="tablist">`
    + SECTIONS.map(([name], i) => `<button type="button" class="b-tab" role="tab" data-tab="${i}" aria-selected="${i === buildTab}" aria-label="${name}" title="${name}">${TAB_ICON[name] ? `<img src="./ui/${TAB_ICON[name]}.webp" alt="">` : name}</button>`).join("")
    + `</div><button type="button" class="n-x" id="bClose" aria-label="Закрыть">✕</button></header><div class="b-body"><div class="b-grid${flip ? " flip-" + flip : ""}" role="tabpanel" style="min-height:${rows * 100 + (rows - 1) * 6}px">`
    + ks.map(k => { const t = TOOLS[k], pr = t.price(), poor = pr.some(([r, v]) => typeof v === "number" && v > have(r));
        const [line, bad] = SUP[k] ? builtLine(k) : ["", false], n = SUP[k] ? BLDS.filter(b => !b.gone && b.kind === k).length : 0;
        return `<button type="button" class="b-card${poor ? " poor" : ""}" data-t="${k}" aria-pressed="${tool === k}" aria-label="${t.ru}${line ? ": " + line : ""}"><img src="${ICON[t.art]}" alt="">`
          + `${n ? `<span class="b-n${bad ? " bad" : ""}">×${n}</span>` : ""}<b>${t.ru}</b><span class="b-pr">${costHtml(pr)}</span>`
          + `${(yl => yl ? `<span class="b-y">${yl.txt}<img src="${ICON[yl.r]}" alt="${yl.r === "food" ? "еда" : yl.r === "wood" ? "дерево" : "камень"}">${yl.unit || (yl.r === "food" ? "" : "/сутки")}</span>` : "")(yieldOf(k))}</button>`; }).join("") + `</div></div>`;
  $("bClose").onclick = closeBuild;
}
function openBuild() { SND.play("tools_open"); $("build").classList.add("on"); food(); renderBuild(); loadSketches(); }
function closeBuild() { if ($("build").classList.contains("on")) SND.play("tools_close");
  $("build").classList.remove("on");
  $("build").innerHTML = ""; }

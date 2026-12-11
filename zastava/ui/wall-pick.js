"use strict";
/* Лист выбора материала стены и цели улучшения. */

/* Автор 08.12.2026: «нажимаешь на стену в меню построек — появляется меню, из какого материала сделать; при улучшении — выбираешь,
   до какого уровня повышать». Касание плитки «Стена» или «Улучшить» в листе стройки — этот лист в том же нижнем окне:
   плитка — ступень (значок, название, цена за клетку, прочность); выбрал — инструмент в руке (WALL_TIER, UP_TO — sim/walls.js).
   Минимум текста: значок, имя ступени, числа. Значки ступеней — кодом (SVG в тон кнопок), пока нет рисованных. */
const TIER_SVG = [null,
  // частокол — заострённые брёвна
  `<svg viewBox="0 0 40 32" aria-hidden="true">${[4, 12, 20, 28].map(x => `<path d="M${x} 31V9l4-6 4 6v22z" fill="#a8845a" stroke="#2a1d14" stroke-width="1.4" stroke-linejoin="round"/>`).join("")}<path d="M3 17h34M3 24h34" stroke="#5a4028" stroke-width="2"/></svg>`,
  // грубый камень — неровная кладка
  `<svg viewBox="0 0 40 32" aria-hidden="true"><path d="M3 31V9l5-3 7 2 6-3 7 2 9-1v25z" fill="#9a948a" stroke="#2a1d14" stroke-width="1.4" stroke-linejoin="round"/><path d="M3 17l9 1 8-2 9 2 8-1M3 24l6 1 10-1 7 2 11-1M12 18l-1 6M20 16l1 8M29 18l-2 7M8 7l2 10M21 6l-1 10M30 6l1 11" fill="none" stroke="#2a1d14" stroke-width="1.1"/></svg>`,
  // тёсаный камень — ровные ряды
  `<svg viewBox="0 0 40 32" aria-hidden="true"><path d="M3 31V6h34v25z" fill="#b8b2a6" stroke="#2a1d14" stroke-width="1.4"/><path d="M3 12.5h34M3 19h34M3 25.5h34M14 6v6.5M26 6v6.5M9 12.5V19M20 12.5V19M31 12.5V19M14 19v6.5M26 19v6.5M9 25.5V31M20 25.5V31M31 25.5V31" stroke="#2a1d14" stroke-width="1.1"/></svg>`,
  // окованная — тёсаный камень с железными полосами и заклёпками
  `<svg viewBox="0 0 40 32" aria-hidden="true"><path d="M3 31V6h34v25z" fill="#a8a29a" stroke="#2a1d14" stroke-width="1.4"/><path d="M3 12.5h34M3 25.5h34M14 6v6.5M26 6v6.5M14 25.5V31M26 25.5V31" stroke="#2a1d14" stroke-width="1.1"/><rect x="3" y="15" width="34" height="7" fill="#4a4a52" stroke="#1a1a1e" stroke-width="1.2"/>${[7, 15, 23, 31].map(x => `<circle cx="${x + 1}" cy="18.5" r="1.4" fill="#c8c8d0"/>`).join("")}</svg>`];
/* рисованные значки ступеней (Codex, 08.12.2026; режет «Арты/Оборона — значки материалов стен 2026-12-08/вырезать.py» в ./ui/w_t1..4):
   догрузились — заменяют SVG в листе; выбранный материал — значком на кнопке «Стена» у поля и плитке */
for (let t = 1; t <= 4; t++) { const im = new Image(), url = `./ui/w_t${t}.webp`; im.onload = () => { ICON["w_t" + t] = url; }; im.src = url; }
const tierIcon = t => ICON["w_t" + t] ? `<img src="${ICON["w_t" + t]}" alt="">` : TIER_SVG[t];
// и железо — у окованной (09.12.2026)
const wallChips = c => costHtml([["wood", c.wood], ["stone", c.stone], ["iron", c.iron || 0]].filter(([, v]) => v > 0));
function openWallPick(kind) { SND.play("page"); renderWallPick(kind); }
function renderWallPick(kind) { const up = kind === "up", from = up ? 2 : 1, cur = up ? UP_TO : WALL_TIER;
  const cards = [];
  for (let t = from; t <= WALL_MAX; t++) { const c = up ? null : tierCost(0, t), lo = up ? TIERS[t].stone : 0, hi = up ? tierCost(1, t).stone : 0;
    // улучшение — от одной последней ступени до всех от частокола; стройка — цена клетки сразу этой ступенью
    const ir = TIERS[t].iron || 0, price = up ? costHtml([["stone", lo === hi ? fmt1(hi) : `${fmt1(lo)}–${fmt1(hi)}`], ...(ir ? [["iron", fmt1(ir)]] : [])]) : wallChips(c),
      poor = up ? stone < lo || getRes("iron") < ir : wood < c.wood || stone < c.stone || getRes("iron") < (c.iron || 0);
    // выше открытого Главным корпусом Академии — замок (wallCapTier, sim/meta.js)
    const lock = t > wallCapTier();
    cards.push(`<button type="button" class="b-card wp-card${poor ? " poor" : ""}${lock ? " ac-lock" : ""}" data-wt="${t}" aria-pressed="${cur === t}" aria-label="${TIERS[t].ru}"${lock ? ' disabled title="Главный корпус Академии"' : ""}>${tierIcon(t)}<b>${TIERS[t].ru}</b>`
      + `<span class="b-pr">${price}</span><span class="wp-hp" title="прочность клетки"><img src="./ui/r_guard.webp" alt="прочность">${fmt(TIERS[t].hp)}</span></button>`); }
  $("build").innerHTML = `<div class="b-grip" aria-hidden="true"></div><header class="b-head"><b class="cty-title">${up ? "Улучшить до" : "Стена"}</b>`
    + `<button type="button" class="n-x" id="bClose" aria-label="Закрыть">✕</button></header><div class="b-body"><div class="b-grid">${cards.join("")}</div></div>`;
  $("bClose").onclick = closeBuild;
  $("build").querySelectorAll("[data-wt]").forEach(el => { el.onclick = e => { e.stopPropagation(); const t = +el.dataset.wt; if (el.disabled) return;
    if (up) UP_TO = t; else { WALL_TIER = t; if (ICON["w_t" + t]) TOOLS.wall.art = "w_t" + t; }
    closeBuild(); setTool(kind); renderFab();
    hint(up ? `<b>Улучшить до «${TIERS[t].ru}»</b> — ведите по стене.` : `<b>${TIERS[t].ru}</b> — ведите пальцем.`); }; }); }
/* касание плиток «Стена» и «Улучшить» в листе стройки — сначала выбор (до ui/about.js, который открыл бы описание) */
$("build").addEventListener("click", e => { const c = e.target.closest(".b-card[data-t]"); if (!c || (c.dataset.t !== "wall" && c.dataset.t !== "up")) return;
  e.stopImmediatePropagation(); openWallPick(c.dataset.t); }, true);

"use strict";
/* Нарисованные районы: раздел «Районы» в листе стройки и лист района по касанию (sim/areas.js). */

/* Раздел «Районы» (автор 09.12.2026: «Рисуем как стену давай»): плитка типа — в руку, палец обводит место, как стену. */
for (const t in AREA_T) TOOLS["a_" + t] = { ru: AREA_T[t].ru, art: AREA_T[t].icon, price: () => [],
  about: `Обведите место пальцем, как стену: отпустите — линия замкнётся, внутри — ${AREA_T[t].ru.toLowerCase()}. Касание района — что в нём можно построить. Граница растёт сама, когда рядом встают его здания.` };
SECTIONS.splice(1, 0, ["Районы", Object.keys(AREA_T).map(t => "a_" + t)]);
// значок вкладки — Codex 09.12.2026 (t_areas)
TAB_ICON["Районы"] = "t_areas";

/* Лист района (автор 09.12.2026: «при клике на район, сразу показывает, какие здания можно построить»): касание пустой земли
   в районе днём пустой рукой (act, sim/mages.js) — что в нём стоит (значок и число), специальность (ряд значков типов — у
   нарисованного), что можно добавить — только здания его типа, переработка цепочки — только отсюда. Плитку тянут на поле
   или касаются — в руку; ставится только у границы района (spotOf, distPlace.area). Минимум текста — слова в подсказках. */
function openArea(x, z) { if (phase !== "day") return false; const a = areaAt(x, z); if (!a) return false;
  SND.play("tools_open"); $("build").classList.add("on"); renderArea(a); return true; }
function renderArea(a) { const T = AREA_T[a.t], ms = areaMembers(a), add = T.kinds.filter(k => TOOLS[k] && SUP[k]);
  const cnt = k => ms.filter(b => b.kind === k || (k === "hut" && SPEC.hut.includes(b.kind))).length;
  const inside = T.kinds.filter(k => cnt(k)).map(k => cityStat([bIcon(k)], cnt(k), `${SUP[k].ru}: ${cnt(k)}`)).join("");
  $("build").innerHTML = `<div class="b-grip" aria-hidden="true"></div><header class="b-head"><img class="ar-ico" src="${ICON[T.icon]}" alt=""><b class="cty-title">${T.ru}</b>`
    + (a.virt ? "" : `<button type="button" class="n-x ar-del" id="arDel" aria-label="Убрать границу района" title="Убрать границу района: постройки останутся"><img src="${ICON.pick}" alt=""></button>`)
    + `<button type="button" class="n-x" id="bClose" aria-label="Закрыть">✕</button></header><div class="b-body">`
    + (inside ? `<div class="cty-stats">${inside}</div>` : "")
    // специальность — только у нарисованного (район базовой постройки — её цепочки)
    + (a.virt ? "" : `<div class="ar-types" role="radiogroup" aria-label="Специальность района">${Object.keys(AREA_T).map(t => `<button type="button" class="ar-t" data-at="${t}" role="radio" aria-checked="${t === a.t}" title="${AREA_T[t].ru}" aria-label="${AREA_T[t].ru}"><img src="${ICON[AREA_T[t].icon]}" alt=""></button>`).join("")}</div>`)
    + `<div class="b-grid">` + add.map(k => { const t = TOOLS[k], pr = t.price(), poor = pr.some(([r, v]) => typeof v === "number" && v > have(r));
      return `<button type="button" class="b-card${poor ? " poor" : ""}" data-t="${k}" data-area="1" aria-label="${t.ru}"><img src="${ICON[t.art]}" alt="">${cnt(k) ? `<span class="b-n">×${cnt(k)}</span>` : ""}<b>${t.ru}</b><span class="b-pr">${costHtml(pr)}</span></button>`; }).join("")
    + `</div></div>`;
  $("bClose").onclick = closeBuild;
  if ($("arDel")) $("arDel").onclick = () => { areaRemove(a); SND.play("bld_erase"); closeBuild(); hint(`<b>${T.ru}:</b> граница убрана, постройки остались.`); };
  $("build").querySelectorAll("[data-at]").forEach(el => { el.onclick = () => { if (el.dataset.at === a.t) return; areaRetype(a, el.dataset.at); SND.play("token"); renderArea(a);
    hint(`Район — теперь <b>${AREA_T[a.t].ru.toLowerCase()}</b>.`); }; });
  $("build").querySelectorAll("[data-area]").forEach(c => { const k = c.dataset.t;
    // до ui/drag.js (он слушает лист): взятая отсюда постройка — только к границе этого района
    c.onpointerdown = () => { distPlace = { area: a, kind: k }; };
    // касание — описание, строят — перетаскиванием (автор 10.12.2026, как в ui/district.js)
    c.onclick = e => { e.stopPropagation(); distPlace = { area: a, kind: k }; openAbout(k, c); }; }); }

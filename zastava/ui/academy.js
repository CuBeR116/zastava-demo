"use strict";
/* Экран Академии между забегами (08.12.2026; макет — артефакт «Застава — экран Академии», решения — «ДИЗАЙН — игра.md»).
   Вся Академия сверху готовым кадром (не живое 3D — бережём слабые телефоны), лес кругом уходит за края экрана (автор 08.12.2026):
   палец двигает, два пальца и +/− приближают.
   Меток нет — как при стройке (автор 08.12.2026): касание здания — золотая обводка по силуэту, табличка с названием, карточка
   снизу; кадр сам сдвигается, чтобы здание осталось над карточкой. Кадр, силуэты и их рамки — tools/academy_shots.py
   (prototypes/ui/academy/), значки-печати в шапке карточки — Codex. Правила и запас меты — sim/meta.js.
   Ворота → путь по материку → сборы (бочонки) → «Выступить»; общежитие — снаряжение; лавка — покупка вещей. */

const AC_DIR = "ui/academy/", AC_K = 1.25;
const AC = { el: null, scr: "map", sel: null, hero: "linea", v: { s: 1, x: 0, y: 0 }, map: null, alpha: {}, pts: new Map(), dist: 0, dragged: false };

function acBuild() {
  const el = document.createElement("div"); el.id = "academy"; el.className = "ac"; el.hidden = true;
  el.innerHTML = `<header class="ac-top"><b class="ac-t">Академия</b><div class="ac-res" id="acRes"></div></header>
<div class="ac-view" id="acView">
  <div class="ac-map" id="acMap"><img src="${AC_DIR}akad.webp" alt="Академия сверху: корпус, архив, общежития, склад, лавка, хоздвор, площадки, арена, загон, ворота" draggable="false"></div>
  <img class="ac-sel" id="acSel" alt="" draggable="false"><div class="ac-tag" id="acTag"></div>
  <div class="ac-zoom"><button type="button" data-z="1" aria-label="Приблизить">+</button><button type="button" data-z="-1" aria-label="Отдалить">−</button></div>
  <div class="ac-hint" id="acHint">коснитесь здания · палец — двигать · два — приблизить</div>
  <div class="ac-card" id="acCard" hidden></div>
  <div class="ac-loot" id="acLoot" hidden></div>
</div>
<div class="ac-page" id="acPage" hidden></div>
<div class="ac-bar" id="acBar" hidden></div>`;
  $("app").appendChild(el); AC.el = el;
  fetch(AC_DIR + "map.json").then(r => r.json()).then(m => { AC.map = m; Object.assign($("acMap").style, { width: m.w + "px", height: m.h + "px" }); acFit0(); acDraw();
    for (const id in m.boxes) { const im = new Image(); im.onload = () => { try { const c = document.createElement("canvas"); c.width = im.width; c.height = im.height;
      const g = c.getContext("2d"); g.drawImage(im, 0, 0); AC.alpha[id] = { w: im.width, h: im.height, d: g.getImageData(0, 0, im.width, im.height).data }; } catch (e) { /* file:// — касание по рамке */ } };
      im.src = AC_DIR + "s_" + id + ".webp"; } }).catch(() => hint("Академия: нет prototypes/ui/academy/map.json — python tools/academy_shots.py"));
  const view = $("acView");
  view.addEventListener("pointerdown", e => { if (e.target.closest(".ac-card,.ac-zoom,.ac-loot")) return;
    AC.pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (AC.pts.size === 1) { AC.dist = 0; AC.dragged = false; } });
  view.addEventListener("pointermove", e => { const o = AC.pts.get(e.pointerId); if (!o) return;
    const r = view.getBoundingClientRect(); AC.pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (AC.pts.size === 1) { const dx = e.clientX - o.x, dy = e.clientY - o.y; AC.dist += Math.abs(dx) + Math.abs(dy); if (AC.dist > 8) AC.dragged = true;
      AC.v = acFit({ s: AC.v.s, x: AC.v.x + dx, y: AC.v.y + dy }); acDraw(); }
    else { const q = [...AC.pts.entries()].find(([k]) => k !== e.pointerId)[1], d0 = Math.hypot(o.x - q.x, o.y - q.y), d1 = Math.hypot(e.clientX - q.x, e.clientY - q.y);
      AC.dragged = true; if (d0 > 0) acZoom(d1 / d0, (e.clientX + q.x) / 2 - r.left, (e.clientY + q.y) / 2 - r.top); } });
  const up = e => { if (!AC.pts.has(e.pointerId)) return; AC.pts.delete(e.pointerId);
    if (e.type === "pointerup" && !AC.pts.size && !AC.dragged) { const r = view.getBoundingClientRect(); acTap(e.clientX - r.left, e.clientY - r.top); } };
  view.addEventListener("pointerup", up); view.addEventListener("pointercancel", up); view.addEventListener("pointerleave", up);
  view.addEventListener("wheel", e => { e.preventDefault(); const r = view.getBoundingClientRect(); acZoom(Math.pow(1.0015, -e.deltaY), e.clientX - r.left, e.clientY - r.top); }, { passive: false });
  el.addEventListener("click", acClick);
  addEventListener("resize", () => { if (!el.hidden && AC.map) { AC.v = acFit(AC.v); acDraw(); } });
}

/* ---------- кадр: сдвиг и масштаб ---------- */
const acVW = () => $("acView").clientWidth, acVH = () => $("acView").clientHeight;
// с начала — вся Академия по ширине, кадр посередине (лес уходит за верх и низ экрана — кадр вертикальный, tools/academy_shots.py)
function acFit0() { if (!AC.map) return; const s = acVW() / AC.map.w; AC.v = acFit({ s, x: 0, y: (acVH() - AC.map.h * s) / 2 }); }
// loose — выбрано здание: снизу карточка, кадр можно поднять выше, чтобы здание осталось над ней
function acFit(v, loose = !!AC.sel) { if (!AC.map) return v; const VW = acVW(), VH = acVH(), s0 = VW / AC.map.w;
  const s = clamp(v.s, s0, 2), w = AC.map.w * s, h = AC.map.h * s;
  const y = !loose ? (h <= VH ? (VH - h) / 2 : clamp(v.y, VH - h, 0)) : (h <= VH ? clamp(v.y, 200 - h, (VH - h) / 2) : clamp(v.y, VH - h - 120, 0));
  return { s, x: w <= VW ? (VW - w) / 2 : clamp(v.x, VW - w, 0), y }; }
function acZoom(f, cx, cy) { const v = AC.v, s = clamp(v.s * f, acVW() / AC.map.w, 2), q = s / v.s;
  AC.v = acFit({ s, x: cx - (cx - v.x) * q, y: cy - (cy - v.y) * q }); acDraw(); }
function acDraw() { if (!AC.map) return; const v = AC.v;
  $("acMap").style.transform = `translate(${v.x}px,${v.y}px) scale(${v.s})`;
  const sel = $("acSel"), tag = $("acTag"), b = AC.sel && AC.map.boxes[AC.sel];
  sel.hidden = tag.hidden = !b; if (!b) return;
  const l = v.x + b[0] * v.s, t = v.y + b[1] * v.s, w = b[2] * v.s;
  Object.assign(sel.style, { left: l + "px", top: t + "px", width: w + "px", height: b[3] * v.s + "px" });
  if (!sel.src.endsWith("s_" + AC.sel + ".webp")) sel.src = AC_DIR + "s_" + AC.sel + ".webp";
  tag.textContent = AC_BLD[AC.sel].name;
  Object.assign(tag.style, { left: clamp(l + w / 2, 70, acVW() - 70) + "px", top: Math.max(34, t - 4) + "px" }); }
/* касание: здание под пальцем — по силуэту (непрозрачный пиксель), из нескольких — меньшее; без силуэтов — по рамке */
function acTap(px, py) { if (!AC.map || AC.scr !== "map") return; const v = AC.v, ix = (px - v.x) / v.s, iy = (py - v.y) / v.s;
  let best = null, ba = Infinity;
  for (const id in AC.map.boxes) { const b = AC.map.boxes[id]; if (ix < b[0] || iy < b[1] || ix > b[0] + b[2] || iy > b[1] + b[3]) continue;
    const a = AC.alpha[id]; if (a) { const sx = Math.floor((ix - b[0]) * AC_K), sy = Math.floor((iy - b[1]) * AC_K);
      if (sx < 0 || sy < 0 || sx >= a.w || sy >= a.h || a.d[(sy * a.w + sx) * 4 + 3] < 40) continue; }
    if (b[2] * b[3] < ba) { ba = b[2] * b[3]; best = id; } }
  if (!best) { if (AC.sel) acSelect(null); return; }
  acSelect(best); }
function acSelect(id) { AC.sel = id; AC.msg = "";
  if (id) { const b = AC.map.boxes[id], s = AC.v.s; SND.play("parch_open");
    AC.v = acFit({ s, x: acVW() / 2 - (b[0] + b[2] / 2) * s, y: 210 - (b[1] + b[3] / 2) * s }, true); }
  else { SND.play("parch_close"); AC.v = acFit(AC.v, false); }
  acDraw(); acRender(); }

/* ---------- разметка ---------- */
const acCost = c => Object.keys(c).map(k => `<span class="ac-chip${META.res[k] >= c[k] ? "" : " lack"}">${fmt(c[k])} ${META_RES[k]}</span>`).join("");
const acIco = id => `ui/academy/ac_${id}.webp`;
function acRender() {
  $("acRes").innerHTML = Object.keys(META_RES).map(k => `<span class="ac-r"><b>${fmt(META.res[k])}</b><small>${META_RES[k]}</small></span>`).join("");
  const onMap = AC.scr === "map";
  $("acPage").hidden = $("acBar").hidden = onMap; $("acView").hidden = !onMap; $("acHint").hidden = !onMap || !!AC.sel;
  const card = $("acCard"), B = AC.sel && AC_BLD[AC.sel];
  card.hidden = !onMap || !B;
  if (onMap && B) card.innerHTML = acCardHtml(AC.sel, B);
  const loot = $("acLoot"), L = META.loot; loot.hidden = !onMap || !L || L.seen;
  if (!loot.hidden) loot.innerHTML = acLootHtml(L);
  // ткань пути: прокрутка — как была; впервые — к выбранной точке
  const cl0 = $("acCloth"), sx = cl0 ? cl0.scrollLeft : null;
  if (!onMap) { $("acPage").innerHTML = AC.scr === "karta" ? acKarta() : AC.scr === "sbory" ? acSbory() : AC.scr === "snar" ? acSnar() : acLavka();
    const cl = $("acCloth"); if (cl) { const on = cl.querySelector(".ac-pt.on"); cl.scrollLeft = sx !== null ? sx : on ? parseFloat(on.style.left) - cl.clientWidth / 2 : 0; }
    const go = { karta: "Дальше — сборы", sbory: "Выступить", snar: "Готово", lavka: "В общежитие — надеть" }[AC.scr];
    $("acBar").innerHTML = `<button type="button" class="ac-back" data-a="back">Назад</button><button type="button" class="ac-go" data-a="next">${go}</button>`; }
  acDoll(); }
// ветки со значками уровней (Арты/Академия — значки прокачек 2026-12-11, вырезать.py)
const AC_ICONS = new Set(["archive", "walls", "start", "garrison", "store", "yard"]);
// Архив — по стихии на уровень: значок вещества мастерской (ui/forma/x_*), остальные — свой лист
const acLvIcon = (key, i) => key === "archive" ? `ui/forma/x_${META_ARCH[i].mats[0]}.webp` : `${AC_DIR}u_${key}${i}.webp`;
function acCardHtml(id, B) {
  let body = "";
  if (B.tracks) body = B.tracks.map(([key, title]) => { const L = META.lvl[key], r = metaRow(key), ok = metaCan(r[2]);
    // постройка забега (Главный корпус): три значка уровней, открытые — ярко; что даст следующий, цена, «Открыть»
    if (key.startsWith("b_")) { const k = key.slice(2);
      return `<div class="ac-tr ac-blv"><div class="ac-lvs">${[1, 2, 3, 4].map(i => `<img src="./ui/l_${k}${i}.webp" alt="${ROMAN[i]}"${i > L ? ' class="shut"' : ""}>`).join("")}</div>`
        + `<div class="ac-tt">${title} · открыт ${ROMAN[L]}</div>`
        + (r[2] ? `<div>${r[1]}</div><div class="ac-row">${acCost(r[2])}<button type="button" class="ac-up" data-up="${key}"${ok ? "" : " disabled"}>${ok ? "Открыть " + ROMAN[L + 1] : "Мало сырья"}</button></div>`
          : `<div class="ac-max">Открыты все уровни.</div>`) + `</div>`; }
    // значки уровней ветки (Codex, 11.12.2026; ui/academy/u_<ветка><ур>): открытые — ярко, следующие — серым
    const lvs = AC_ICONS.has(key) ? `<div class="ac-lvs${META_TRACKS[key].length > 5 ? " many" : ""}">${META_TRACKS[key].map((_, i) => `<img src="${acLvIcon(key, i + 1)}" alt="${i + 1}"${i + 1 > L ? ' class="shut"' : ""}>`).join("")}</div>` : "";
    return `<div class="ac-tr">${lvs}${title ? `<div class="ac-tt">${title} · ур. ${L}</div>` : ""}<div><b>Сейчас:</b> ${r[0]}</div>`
      + (r[2] ? `<div><b>Ур. ${L + 1}:</b> ${r[1]}</div><div class="ac-row">${acCost(r[2])}<button type="button" class="ac-up" data-up="${key}"${ok ? "" : " disabled"}>${ok ? "Улучшить" : "Мало сырья"}</button></div>`
        : `<div class="ac-max">Высший уровень.</div>`) + `</div>`; }).join("");
  if (B.stock) { const bar = META_MIX.filter(x => META.barrels[x.id]).map(x => `${x.name.toLowerCase()} ${META.barrels[x.id]}`).join(", ");
    body += `<p class="ac-note"><b>Лежит:</b> ${Object.keys(META_RES).map(k => `${META_RES[k]} ${fmt(META.res[k])}`).join(", ")}; бочонки: ${bar || "нет"}. Предел — ${fmt(metaCap())} каждого сырья.</p>`; }
  if (B.shut) body += `<p class="ac-tr"><b>Пока закрыто.</b> ${B.shut}</p>`;
  if (B.act && !B.tracks) body += `<p class="ac-note">${B.act[1]}</p>`;
  if (B.act) body += `<button type="button" class="ac-act" data-act="${id}">${B.act[0]}</button>`;
  if (AC.msg) body += `<p class="ac-msg">${AC.msg}</p>`;
  return `<div class="ac-head">${AC_BLD[id] && !B.shut ? `<img src="${acIco(id)}" alt="">` : `<span class="ac-dot"></span>`}<div><h3>${B.name}</h3><small>${B.what}</small></div>`
    + `<button type="button" class="ac-x" data-a="close" aria-label="Закрыть">×</button></div>${body}`; }
function acLootHtml(L) { const list = o => Object.keys(o).map(k => `${META_RES[k] || (META_MIX.find(x => x.id === k) || {}).name} ${fmt(o[k])}`).join(", ");
  return `<h3>${L.won ? "Забег пройден" : "Крепость пала"}</h3><p>${(META_MAPS[L.map] || META_MAPS[0]).name}. Привезли в Академию: ${list(L.got) || "ничего"}.</p>`
    + (Object.keys(L.lost).length ? `<p>Не влезло на склад: ${list(L.lost)} — улучшите склад.</p>` : "")
    + (Object.keys(L.mix).length ? `<p>Хоздвор сварил: ${Object.keys(L.mix).map(k => `${META_MIX.find(x => x.id === k).name.toLowerCase()} ${L.mix[k]}`).join(", ")}.</p>` : "")
    + (L.back ? `<p>Вернулось пороха: ${L.back}.</p>` : "")
    + `<button type="button" class="ac-act" data-a="lootok">Хорошо</button>`; }
/* Путь по материку — на ткани Кальдена (автор 11.12.2026: «глобальная карта уже есть, найти надо только»; «да, перенеси»):
   основа — «Арты/Глобальная карта — 2026-12-04/_основа» (1536 × 1024), точки — META_MAPS x, y (sim/meta.js); от Академии
   пунктиром по порядку пути, на север — через Академию (сухой путь один — Сельгар). Пройденные — киноварь, открытые — золото,
   дальше — под тенью. Ткань — по высоте листа, по ширине — пальцем. Касание открытой точки — выбрать путь; под тканью — что
   за место: местность (data/biomes.js), сила волн. */
const KALDEN = { w: 1536, h: 1024, acad: [679, 377] };
function acKarta() { const H = Math.min(440, Math.round(innerHeight * 0.5)), k = H / KALDEN.h, W = Math.round(KALDEN.w * k);
  const P = META_MAPS.map(m => [m.x * k, m.y * k]), A = [KALDEN.acad[0] * k, KALDEN.acad[1] * k], lit = META_MAPS.map((_, i) => metaMapOpen(i));
  // пунктир пути: Академия → точки по порядку; из южной точки в северную — через Академию
  let d = `M${A[0]},${A[1]}`; P.forEach(([x, y], i) => { if (i && y < A[1] && P[i - 1][1] > A[1]) d += ` L${A[0]},${A[1]}`; d += ` L${x},${y}`; });
  // тень: открыто вокруг Академии и открытых точек
  const holes = [[...A, 170 * k], ...P.filter((_, i) => lit[i]).map(([x, y]) => [x, y, 150 * k])].map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="url(#acHole)"/>`).join("");
  const svg = `<svg class="ac-cl-svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}"><defs><radialGradient id="acHole"><stop offset="0.5" stop-color="#000"/><stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient>`
    + `<mask id="acShade"><rect width="${W}" height="${H}" fill="#fff"/>${holes}</mask></defs><rect width="${W}" height="${H}" fill="#0c0a08" opacity="0.7" mask="url(#acShade)"/>`
    + `<path d="${d}" fill="none" stroke="#f0d27a" stroke-width="3" stroke-dasharray="1 7" stroke-linecap="round"/></svg>`;
  const pts = META_MAPS.map((m, i) => { const [x, y] = P[i], st = META.done[i] ? "done" : lit[i] ? "open" : "shut";
    return `<button type="button" class="ac-pt ${st}${META.map === i ? " on" : ""}" data-map="${i}" style="left:${x}px;top:${y}px" aria-label="${m.name}"${lit[i] ? "" : " disabled"}>${i + 1}</button>`; }).join("");
  const M = META_MAPS[META.map] || META_MAPS[0], B = BIOMES[M.biome] || BIOMES.les;
  return `<h2>Путь по материку</h2><div class="ac-cloth" id="acCloth"><div class="ac-cl-in" style="width:${W}px;height:${H}px"><img src="${AC_DIR}kalden.webp" alt="Кальден" width="${W}" height="${H}">${svg}`
    + `<span class="ac-acad" style="left:${A[0]}px;top:${A[1]}px" title="Академия"></span>${pts}</div></div>`
    + `<div class="ac-ptc"><span class="ac-n">${META.map + 1}</span><div><b>${M.name}</b><small>${B.ru} · тварей ×${fmt1(M.k)}${META.done[META.map] ? " · пройдена" : ""}</small><p>${M.note}</p></div></div>`; }
function acSbory() { const slots = metaSlots(), kinds = META_MIX.filter(x => META.take[x.id] > 0).length, yl = META.lvl.yard;
  return `<h2>Сборы в дорогу</h2><p class="ac-sub">Путь: ${META_MAPS[META.map].name}. Бочонки — запас магов на весь забег: в мастерской порох тратит их. Что не сожгли — вернётся на склад.</p>`
    + META_MIX.map(x => { const have = META.barrels[x.id] || 0, t = META.take[x.id] || 0, open = yl >= x.need;
      return `<div class="ac-bar-i${open ? "" : " shut"}"><div><b>${x.name}</b><small>${open ? x.note : "откроет хоздвор, уровень " + x.need}</small></div>`
        + `<button type="button" data-take="${x.id}" data-d="-1" aria-label="Меньше"${t > 0 ? "" : " disabled"}>−</button><span>${t} / ${have}</span>`
        + `<button type="button" data-take="${x.id}" data-d="1" aria-label="Больше"${open && t < have && (t > 0 || kinds < slots) ? "" : " disabled"}>+</button></div>`; }).join("")
; }
function acHeroes() { return `<div class="ac-heroes">${META_HEROES.filter(h => SQUAD.some(s => s[0] === h[1])).map(([id, name]) =>
  `<button type="button" class="ac-hero${AC.hero === id ? " on" : ""}" data-hero="${id}"><img src="ui/portraits/${id}/neutral.webp" alt=""><span>${name}</span></button>`).join("")}</div>`; }
/* Снаряжение (автор 11.12.2026: «героиня на полный рост, как в РПГ, снаряжение надо выдавать»; «посох, мантия, браслет, кольца
   (2 шт), может шляпа»; «сундук да, ещё анимация открывающегося сундука»): героиня в полный рост, вокруг — семь слотов значками
   (пустой — бледный образ вещи), ниже — сундук: касание — три кадра крышки, вещи выезжают сеткой. Касание вещи — надеть
   (у другой — забрать, на ней — снять); касание полного слота — снять, пустого — сундук с вещами под этот слот. Что вещь
   делает — строкой под сундуком после касания и в подсказке. Картинки — Codex: ui/academy/hero_<героиня>, it_<вещь>, chest1–3. */
const acIt = id => `${AC_DIR}it_${id}.webp`;
function acSnar() { const H = AC.hero, eq = META.eq[H] || {}, fit = AC.slot ? META_ITEMS.filter(i => META_SLOT_OF[i.slot].includes(AC.slot)) : META_ITEMS;
  const mine = fit.filter(i => META.owned[i.id]);
  const slot = k => { const it = META_ITEMS.find(i => i.id === eq[k]), ph = META_ITEMS.find(i => META_SLOT_OF[i.slot].includes(k));
    return `<button type="button" class="eq-slot s-${k}${it ? " full" : ""}${AC.slot === k ? " on" : ""}" data-slot="${k}" title="${META_SLOTS[k]}${it ? `: ${it.name} — ${it.effect}` : ""}" aria-label="${META_SLOTS[k]}">`
      + (it ? `<img src="${acIt(it.id)}" alt="${it.name}">` : `<img class="ghost" src="${acIt(ph.id)}" alt="">`) + `</button>`; };
  return `<h2>Снаряжение</h2>${acHeroes()}<div class="eq-doll"><img class="eq-body" src="${AC_DIR}hero_${H}.webp" alt="" onerror="this.onerror=null;this.src='ui/portraits/${H}/neutral.webp'">${Object.keys(META_SLOTS).map(slot).join("")}</div>`
    + `<div class="eq-chest"><button type="button" class="eq-box" data-a="chest" aria-label="${AC.chest ? "Закрыть сундук" : "Открыть сундук"}"><img src="${AC_DIR}chest${AC.chest ? 3 : 1}.webp" alt=""></button>`
    + (AC.chest ? `<div class="eq-grid">${mine.length ? mine.map((it, n) => { const w = metaWhere(it.id), me = w && w[0] === H;
        return `<button type="button" class="eq-it${me ? " on" : ""}" data-wear="${it.id}" style="--n:${n}" title="${it.name} — ${it.effect}" aria-label="${it.name}"><img src="${acIt(it.id)}" alt="">`
          + (w && !me ? `<img class="who" src="ui/portraits/${w[0]}/neutral.webp" alt="">` : "") + `</button>`; }).join("")
        : `<p class="ac-empty">${AC.slot ? `Для слота «${META_SLOTS[AC.slot]}» вещей нет.` : "Сундук пуст."}</p><button type="button" class="ac-act" data-a="tolavka">В лавку</button>`}</div>` : "")
    + `</div>` + (AC.msg ? `<p class="eq-msg">${AC.msg}</p>` : ""); }
/* Героиня в кубиках (автор 11.12.2026: «а может персонажей в воксели показывать? Ведь снаряжение давать и самим скинам надо
   будет»): lib/doll.js — своя сцена в кукле, надетое — кубиками на модели, палец крутит. Холст один на всё окно: страница
   перерисовывается, а он переезжает в новую куклу. Пока модель грузится или без WebGL — картинка Codex (hero_<героиня>). */
function acDoll() { const box = AC.scr === "snar" && !AC.el.hidden ? document.querySelector("#acPage .eq-doll") : null;
  if (!box) { if (AC.doll) { dollClose(AC.doll); AC.doll = null; } return; }
  if (!AC.doll) { const el = document.createElement("div"); el.className = "eq-vox";
    try { AC.doll = dollMount(el, { yaw: 0.3 }); AC.doll.box = el; } catch (e) { AC.doll = null; return; } }
  box.prepend(AC.doll.box);
  if (AC.doll.ok === AC.hero) box.classList.add("vox");
  const H = AC.hero;
  dollShow(AC.doll, H, META.eq[H] || {}).then(() => { if (AC.doll && AC.hero === H) { AC.doll.ok = H; box.classList.add("vox"); } }).catch(() => {}); }
/* сундук: крышка — три кадра (закрыт, приоткрыт, распахнут), потом вещи выезжают по одной (--n в CSS) */
function acChest() { const b = document.querySelector(".eq-box"), img = b && b.querySelector("img");
  if (AC.chest) { AC.chest = false; AC.slot = null; SND.play("page"); return acRender(); }
  if (!img || matchMedia("(prefers-reduced-motion:reduce)").matches) { AC.chest = true; SND.play("lift"); return acRender(); }
  SND.play("lift"); b.classList.add("bump"); img.src = AC_DIR + "chest2.webp";
  setTimeout(() => { img.src = AC_DIR + "chest3.webp"; }, 150);
  setTimeout(() => { AC.chest = true; SND.play("token"); acRender(); }, 330); }
/* Лавка (автор 11.12.2026: «лавка нужна, с UI»): под полосатым навесом — полки, на них вещи значками; купленное — с галочкой и
   бледнее; касание — снизу карточка вещи: слот, имя, что делает, цена, «Купить». */
function acLavka() { const sel = META_ITEMS.find(i => i.id === AC.ware);
  return `<div class="ac-awning"></div><h2>Лавка</h2><div class="lv-shelf">${META_ITEMS.map(it => { const own = !!META.owned[it.id];
      return `<button type="button" class="lv-w${own ? " own" : ""}${AC.ware === it.id ? " on" : ""}${!own && !metaCan(it.cost) ? " poor" : ""}" data-ware="${it.id}" title="${it.name} — ${it.effect}" aria-label="${it.name}">`
        + `<img src="${acIt(it.id)}" alt="">${own ? `<i class="lv-ok" aria-hidden="true">✓</i>` : ""}</button>`; }).join("")}</div>`
    + (sel ? `<div class="lv-info"><img src="${acIt(sel.id)}" alt=""><div><small>${META_SLOTS[META_SLOT_OF[sel.slot][0]]}</small><b>${sel.name}</b><p>${sel.effect}</p><div class="ac-row">${acCost(sel.cost)}</div></div>`
      + `<button type="button" class="ac-up" data-buy="${sel.id}"${META.owned[sel.id] || !metaCan(sel.cost) ? " disabled" : ""}>${META.owned[sel.id] ? "В сундуке" : metaCan(sel.cost) ? "Купить" : "Мало"}</button></div>` : ""); }

/* ---------- нажатия ---------- */
function acClick(e) { const b = e.target.closest("button"); if (!b || b.disabled) return; const d = b.dataset;
  if (d.z) return acZoom(d.z > 0 ? 1.6 : 1 / 1.6, acVW() / 2, acVH() / 2);
  if (d.a === "close") return acSelect(null);
  if (d.a === "lootok") { META.loot.seen = true; metaSave(); SND.play("seal"); return acRender(); }
  if (d.up) { if (metaUpgrade(d.up)) SND.play("upgrade"); else SND.play("lack"); return acRender(); }
  if (d.act) { const B = AC_BLD[d.act];
    if (B.go === "polygon") { const u = new URL(location.href); u.searchParams.set("полигон", ""); location.href = u.href; return; }
    if (B.go === "forma") return acForma();
    // сундук — закрытым, выбор слота и вещи лавки — с нуля
    if (B.go) { AC.scr = B.go; AC.sel = null; AC.chest = false; AC.slot = null; AC.ware = null; AC.msg = ""; SND.play("page"); acDraw(); return acRender(); }
    AC.msg = B.act[1]; return acRender(); }
  if (d.map !== undefined) { META.map = +d.map; metaSave(); SND.play("page"); return acRender(); }
  if (d.take) { const n = (META.take[d.take] || 0) + +d.d; META.take[d.take] = Math.max(0, n); metaSave(); SND.play("token"); return acRender(); }
  if (d.hero) { AC.hero = d.hero; AC.msg = ""; SND.play("page"); return acRender(); }
  if (d.wear) { const it = META_ITEMS.find(i => i.id === d.wear); metaWear(AC.hero, d.wear); const w = metaWhere(d.wear);
    AC.msg = w && w[0] === AC.hero ? `<b>${it.name}</b> — ${it.effect}` : `${it.name} — снята`; SND.play(w ? "seal" : "page"); return acRender(); }
  if (d.slot) { const id = (META.eq[AC.hero] || {})[d.slot];
    if (id) { metaUnwear(AC.hero, d.slot); AC.msg = `${META_ITEMS.find(i => i.id === id).name} — снята`; AC.slot = null; SND.play("page"); return acRender(); }
    // пустой слот — сундук с вещами под него
    AC.slot = AC.slot === d.slot ? null : d.slot; AC.msg = ""; if (!AC.chest) return acChest(); SND.play("page"); return acRender(); }
  if (d.ware) { AC.ware = d.ware; SND.play("page"); return acRender(); }
  if (d.a === "chest") return acChest();
  if (d.buy) { if (metaBuy(d.buy)) SND.play("seal"); else SND.play("lack"); return acRender(); }
  if (d.a === "tolavka") { AC.scr = "lavka"; SND.play("page"); return acRender(); }
  if (d.a === "back") { AC.scr = AC.scr === "sbory" ? "karta" : "map"; SND.play("page"); acRender(); return acDraw(); }
  if (d.a === "next") { if (AC.scr === "karta") AC.scr = "sbory"; else if (AC.scr === "lavka") AC.scr = "snar"; else if (AC.scr === "sbory") return acDepart(); else AC.scr = "map";
    SND.play("page"); acRender(); return acDraw(); } }
/* «Выступить»: взятые бочонки уходят из склада в дорогу (META.carry), карта пути — текущей; мета ложится на забег, новый забег */
function acDepart() {
  META.carry = {}; for (const x of META_MIX) { const t = Math.min(META.take[x.id] || 0, META.barrels[x.id] || 0); if (t) { META.carry[x.id] = t; META.barrels[x.id] -= t; } }
  META.take = {}; META.cur = META.map; if (META.loot) META.loot.seen = true; metaSave(); metaApply();
  closeAcademy(); SND.play("new_run"); saveDel(); newRun(); }

/* «Рисовать круг» в Архиве (11.12.2026): мастерская своего круга поверх Академии, книга — Архива (META.book); закрыли — книга
   назад в Архив, у забега — своя (sim/meta.js metaBook) */
function acForma() { const keep = run.forma; run.forma = META.book ? JSON.parse(JSON.stringify(META.book)) : formaNew();
  FUI.acad = () => { META.book = JSON.parse(JSON.stringify(run.forma)); metaSave(); run.forma = keep; formaSync(); SND.play("seal"); acRender(); };
  formaOpen(true); }
function openAcademy() { if (!AC.el) acBuild(); $("over").classList.remove("on");
  AC.scr = "map"; AC.sel = null; AC.msg = ""; AC.el.hidden = false; paused = true;
  if (AC.map) acFit0(); acDraw(); acRender(); }
function closeAcademy() { if (AC.el) { AC.el.hidden = true; acDoll(); } }

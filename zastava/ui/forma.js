"use strict";
/* Мастерская своего круга — холст (перенос панели пробы «Форма — рисунок», 07.12.2026); прицел ночью. */

/* Раскладка — вариант «Б» автора (07.12.2026): всё главное на одном экране телефона, без прокрутки. Сверху — заголовок,
   «?» (пояснение) и ✕; холст на всю ширину; под ним ряд значков: кисть, ластик, заливка, толще, отменить, очистить,
   «ещё». Дальше — вещество (цвет кисти) кружками-значками, движение — четыре кнопки, сила (и дальность, если движение
   не «сверху» и не «вал»), внизу под большим пальцем — «Собрать — N этера». В «ещё» (лист снизу) — заготовки, размер
   холста по рангу (студент 8 × 8 … хранитель 24, ПРЕДЛОЖЕНО — потом откроет мета), разбор цены.
   Цепочки из трёх шагов больше нет (автор 07.12.2026: «цепочку можем убрать, у нас сейчас объединённый») — вещества
   смешивают в одном рисунке. Рисунок — run.forma.slots[0] (сохранение — вместе с забегом). */
/* зеркало убрано из инструментов (автор 07.12.2026) — рисунок не отражается */
const FUI = { el: null, cur: 0, tool: "brush", thick: false, mirror: false, undo: {}, paint: false, last: null };
/* отмена — своя у каждого круга книги */
const fUndo = () => FUI.undo[fSlot(FUI.cur).id] || (FUI.undo[fSlot(FUI.cur).id] = []);
const fSlot = i => run.forma.slots[i];
const fDraft = i => fStep(fSlot(i), run.forma.rank);
const fBuilt = i => fSlot(i).b ? fStep(fSlot(i).b, run.forma.rank) : null;
/* вещество шага — цвет кисти (смесь, 07.12.2026): сменить кисть — не значит изменить собранный рисунок */
const fDirty = i => { const q = fSlot(i), b = q.b; return !b || b.d !== q.d || b.mot !== q.mot || b.pow !== q.pow || b.range !== q.range; };
const fBrush = () => fMi(fSlot(FUI.cur).mat);
/* значки веществ (адрес — от страницы, поэтому в style кнопки, а не в zastava.css): свой цвет и силуэт у каждого, в стиле
   значков ресурсов игры (Codex, 07.12.2026: автор — бронзовые «слишком одинаковые», глянцевые Carbon — «не в стиле игры»);
   исходник и нарезка — Арты/Оборона — вещества мастерской 2026-12-07 (codex/лист.png, вырезать_v2.py). */
const FM_ICON = { stone: "forma/x_stone", water: "forma/x_water", fire: "forma/x_fire", cold: "forma/x_cold", tar: "forma/x_tar", grow: "forma/x_grow", wind: "forma/x_wind", powder: "forma/x_powder", bolt: "forma/x_bolt" };
/* значки инструментов — линией, цвет кнопки */
const FM_SVG = p => `<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
const FM_TOOLS = [
  ["brush", "кисть", '<path d="M4 20l1.2-4.6L16 4.6a2 2 0 0 1 2.8 0l.6.6a2 2 0 0 1 0 2.8L8.6 18.8z"/><path d="M14 6.6l3.4 3.4"/>'],
  ["erase", "ластик", '<path d="M8.5 19.5L3.6 14.6a1.8 1.8 0 0 1 0-2.6L12 3.6a1.8 1.8 0 0 1 2.6 0l5.8 5.8a1.8 1.8 0 0 1 0 2.6l-8 7.5z"/><path d="M8 9l7 7M8.5 19.5H20"/>'],
  ["fill", "заливка", '<path d="M5 11l7-7 7 7-7 7z"/><path d="M5 11h14"/><path d="M20 15.5c0 1.4-.9 2.5-1.5 2.5s-1.5-1.1-1.5-2.5S18.5 12 18.5 12 20 14.1 20 15.5z"/>'],
  ["thick", "толще", '<circle cx="6.5" cy="12" r="1.6" fill="currentColor"/><circle cx="15.5" cy="12" r="4.6" fill="currentColor"/>'],
  ["undo", "отменить", '<path d="M9 14L4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/>'],
  ["clear", "очистить", '<path d="M4 7h16M10 11v6M14 11v6M5.5 7l1 13h11l1-13M9 7V4h6v3"/>'],
  ["more", "ещё", '<rect x="4" y="4" width="6.5" height="6.5" rx="1"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="1"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="1"/><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1"/>'],
];
/* значки инструментов и движений — рисованные, стиль А (Codex, 07.12.2026; ui/forma/t_*.webp, m_*.webp; линейные SVG выше —
   прежние, остались про запас) */
const FM_TOOL_IMG = { brush: "t_brush", erase: "t_erase", fill: "t_fill", thick: "t_thick", undo: "t_undo", clear: "t_clear", more: "t_more" };
const FM_MOT_SVG = { drop: '<path d="M12 3v13M6.5 11L12 16.5 17.5 11"/><path d="M5 20.5h14"/>',
  wall: '<path d="M3 20.5h18"/><path d="M5 20.5V13h4v7.5M10 20.5V9h4v11.5M15 20.5V13h4v7.5"/><path d="M12 6.5V2.5M9.8 4.5L12 2.3l2.2 2.2"/>',
  sweep: '<path d="M3 12h15M13 6.5L18.5 12 13 17.5"/><path d="M21 5v14"/>',
  roll: '<circle cx="12" cy="12" r="7.5"/><circle cx="12" cy="12" r="2.2"/><path d="M12 4.5v5M12 14.5v5"/>' };
/* ночью мастерская — только на полигоне кругов (?полигон): игра на паузе, пока она открыта */
/* Кнопка «круг» открывает книгу кругов (автор 07.12.2026: «книга → редактор»): карточки кругов — круг из Конструктора, имя, цена,
   «в руку» (до F_HAND); касание карточки — редактор этого круга; «＋ Новый круг». Из редактора «‹» — назад к книге. */
/* acad — открыта из Архива Академии (ui/academy.js acForma): между забегами, поверх экрана Академии, книга — Архива */
function formaOpen(acad) { if (!acad && phase !== "day" && !(POLIGON && phase === "night")) return; FUI.wasPaused = paused; if (phase === "night" && !acad) paused = true;
  if (!run.forma) run.forma = formaNew(); fBook(run.forma); formaSync();
  if (!FUI.el) { FUI.el = document.createElement("div"); FUI.el.id = "forma"; FUI.el.setAttribute("role", "dialog"); FUI.el.setAttribute("aria-modal", "true"); FUI.el.setAttribute("aria-label", "Книга кругов");
    document.body.appendChild(FUI.el); fBuildDom(); }
  FUI.el.classList.toggle("acad", !!acad);
  setTimeout(() => krugApi().catch(() => {}), 600); FUI.el.classList.add("on", "book"); FUI.el.classList.remove("more", "note"); SND.play("tools_open"); fRenderBook(); }
function formaClose() { if (!FUI.el) return; krugHide(); FUI.el.classList.remove("on"); formaSync();
  // из Академии — книга назад в Архив, забег — своей (acForma)
  if (FUI.acad) { const f = FUI.acad; FUI.acad = null; FUI.el.classList.remove("acad"); f(); return; }
  if (phase === "night") { paused = !!FUI.wasPaused; const q = fSlot(FUI.cur), at = q ? run.hand.indexOf(formaKey(q)) : -1; sel = at >= 0 ? at : 0; spellHint(); }
  renderTools(); }
/* открыть круг i в редакторе */
function fEdit(i) { FUI.cur = run.forma.cur = i; krugHide(); FUI.el.classList.remove("book", "more", "note"); fRenderAll(); }
/* назад к книге: собранное — в руку и LIB */
function fBack() { krugHide(); formaSync(); FUI.el.classList.add("book"); FUI.el.classList.remove("more", "note"); fRenderBook(); }
const fInHand = () => run.forma.slots.filter(q => q.hand && q.b).length;
function fBuildDom() {
  FUI.el.innerHTML = `<div class="fm-book" id="fmBook">
    <div class="fm-head"><h3>Книга кругов</h3><button type="button" class="fm-ic" id="fbX" aria-label="Закрыть">✕</button></div>
    <p class="fb-sub" id="fbSub"></p>
    <div class="fb-grid" id="fbGrid"></div>
  </div><div class="fm-in">
    <div class="fm-head"><button type="button" class="fm-ic" id="fmBack" aria-label="К книге кругов">‹</button><h3 id="fmName" title="Переименовать"></h3><button type="button" class="fm-ic" id="fmQ" aria-label="Как это работает" aria-expanded="false">?</button><button type="button" class="fm-ic" id="fmX" aria-label="Закрыть">✕</button></div>
    <p class="fm-note" id="fmNote">Нарисуйте очертание, выберите движение и нажмите «Собрать» — на поле бьёт только собранный круг. Вещество — цвет кисти: в одном рисунке их можно смешивать, каждая клетка бьёт своим; чем больше разных, тем дороже круг. Что выйдет из смеси — проверяйте на поле. Камень — яма, вода заливает и течёт вниз, огонь горит, пока есть чему, холод морозит, смола вязкая, рост сажает лес, ветер — вихрь, порох лежит и ждёт огня, молния бьёт ближайших. Сверху — падает в точку; вал — встаёт из земли (камень — земляной вал, холод — ледяная стена); сметает — тащит толпу; катится — давит, пока хватает силы. Верх рисунка смотрит к орде. Ночью круги книги, отмеченные «в руку» (до четырёх), — жетоны в руке магов: касание поля — удар, зажать — прицел. Имя круга — касание по заголовку.</p>
    <div class="fm-holst"><div class="fm-up">↑ к орде</div><canvas id="fmHolst" aria-label="Холст очертания"></canvas></div>
    <div class="fm-tools" id="fmTools">${FM_TOOLS.map(([k, nm, p]) => `<button type="button" data-t="${k}" aria-label="${nm}"><img src="./ui/forma/${FM_TOOL_IMG[k]}.webp" alt=""><small>${nm}</small></button>`).join("")}</div>
    <div class="fm-lab" id="fmMatL"></div>
    <div class="fm-mats" id="fmMats">${Object.entries(F_MATS).map(([k, m]) => `<button type="button" data-m="${k}" style="--c:${m.hex}"><i style="background-image:url(./ui/${FM_ICON[k] || ""}.webp),var(--g)"></i><small>${m.name}</small></button>`).join("")}</div>
    <div class="fm-mots" id="fmMots">${Object.entries(F_MOTS).map(([k, m]) => `<button type="button" data-o="${k}"><img src="./ui/forma/m_${k}.webp" alt=""><span>${m.name}</span><small>${m.sub}</small></button>`).join("")}</div>
    <div class="fm-sls"><label class="fm-sl">Сила <output id="fmPowO"></output><input type="range" id="fmPow" min="0.5" max="3" step="0.25"></label>
      <label class="fm-sl" id="fmRangeW">Дальность <output id="fmRangeO"></output><input type="range" id="fmRange" min="8" max="70" step="2"></label></div>
    <div class="fm-gap"></div>
    <button type="button" class="fm-build" id="fmBuild">Собрать</button>
    <div class="fm-more" id="fmMore" role="dialog" aria-label="Ещё">
      <div class="fm-head"><h4>Заготовки</h4><button type="button" class="fm-ic" id="fmMoreX" aria-label="Закрыть">✕</button></div>
      <div class="fm-pre" id="fmPre">${Object.keys(F_SHAPES).map(k => `<button type="button" data-p="${k}" aria-label="${k}"><canvas width="96" height="96"></canvas><small>${k}</small></button>`).join("")}</div>
      <div class="fm-lab">Размер холста</div>
      <div class="fm-rank" id="fmRank" role="radiogroup" aria-label="Размер холста">${F_RANKS.map(([nm, N]) => `<button type="button" role="radio" data-n="${N}">${N} × ${N}<small>${nm}</small></button>`).join("")}</div>
      <div class="fm-cost" id="fmCost"></div>
      <div class="fm-bookops"><button type="button" id="fmCopy">Копия круга</button><button type="button" id="fmDel">Удалить круг</button></div>
    </div>
  </div>`;
  const $f = id => FUI.el.querySelector("#" + id);
  $f("fmX").onclick = formaClose; $f("fbX").onclick = formaClose; $f("fmBack").onclick = fBack;
  $f("fmName").onclick = () => { const q = fSlot(FUI.cur), v = prompt("Имя круга", q.name); if (v && v.trim()) { q.name = v.trim().slice(0, 28); fRenderAll(); } };
  $f("fbGrid").onclick = e => { const h = e.target.closest("[data-hand]"), o = e.target.closest("[data-open]"), F = run.forma;
    if (h) { const q = F.slots.find(x => x.id === +h.dataset.hand); if (!q) return;
      if (!q.b) { hint("Круг не собран — откройте и нажмите «Собрать»."); return; }
      if (!q.hand && fInHand() >= F_HAND) { hint(`В руке уже ${F_HAND} круга — уберите один.`); return; }
      q.hand = !q.hand; SND.play("token"); formaSync(); fRenderBook(); return; }
    if (o) { const i = F.slots.findIndex(x => x.id === +o.dataset.open); if (i >= 0) { SND.play("page"); fEdit(i); } return; }
    if (e.target.closest("#fbNew")) { const N = F.rank, mat = (fSlot(FUI.cur) || {}).mat || "fire";
      F.slots.push({ id: F.nextId++, name: `Круг ${F.slots.length + 1}`, d: "0".repeat(N * N), mat, mot: "drop", pow: 1, range: 36, b: null, hand: false });
      SND.play("page"); fEdit(F.slots.length - 1); } };
  $f("fmCopy").onclick = () => { const F = run.forma, q = fSlot(FUI.cur), c = JSON.parse(JSON.stringify(q));
    Object.assign(c, { id: F.nextId++, name: (q.name + " — копия").slice(0, 28), hand: false }); F.slots.splice(FUI.cur + 1, 0, c); fEdit(FUI.cur + 1); hint(`<b>${c.name}</b> — правьте и собирайте.`); };
  $f("fmDel").onclick = () => { const F = run.forma, q = fSlot(FUI.cur);
    if (!confirm(`Удалить круг «${q.name}»? Его не вернуть.`)) return;
    F.slots.splice(FUI.cur, 1); FUI.cur = 0; delete FUI.undo[q.id]; fBack(); };
  $f("fmQ").onclick = () => { const on = FUI.el.classList.toggle("note"); $f("fmQ").setAttribute("aria-expanded", on); };
  $f("fmMoreX").onclick = () => { FUI.el.classList.remove("more"); fRenderTools(); };
  $f("fmTools").onclick = e => { const b = e.target.closest("[data-t]"); if (!b) return; const t = b.dataset.t;
    if (t === "thick") FUI.thick = !FUI.thick;
    else if (t === "undo") { const u = fUndo(); if (!u.length) { hint("Отменять нечего."); return; } fSlot(FUI.cur).d = u.pop(); fChanged(); return; }
    else if (t === "clear") { fPushUndo(); fCrumple(); fSlot(FUI.cur).d = "0".repeat(run.forma.rank ** 2); fChanged(); return; }
    else if (t === "more") { FUI.el.classList.toggle("more"); fRenderMore(); }
    else FUI.tool = t;
    fRenderTools(); };
  $f("fmPre").onclick = e => { const b = e.target.closest("[data-p]"); if (!b) return; fPushUndo(); fSlot(FUI.cur).d = fEnc(fShape(b.dataset.p, run.forma.rank, fBrush())); FUI.el.classList.remove("more"); fRenderTools(); fChanged(); };
  $f("fmMats").onclick = e => { const b = e.target.closest("[data-m]"); if (b) { fSlot(FUI.cur).mat = b.dataset.m; fRenderAll(); } };
  $f("fmMots").onclick = e => { const b = e.target.closest("[data-o]"); if (b) { fSlot(FUI.cur).mot = b.dataset.o; fRenderAll(); } };
  $f("fmPow").oninput = e => { fSlot(FUI.cur).pow = +e.target.value; fRenderCost(); $f("fmPowO").textContent = "×" + fmt1(+e.target.value); };
  $f("fmRange").oninput = e => { fSlot(FUI.cur).range = +e.target.value; fRenderCost(); $f("fmRangeO").textContent = e.target.value + " кл."; };
  /* размер холста (автор 07.12.2026: «в кнопке ещё добавим размер холста»): 8 … 24 клеток — по рангу, ПРЕДЛОЖЕНО — откроет мета;
     рисунок остаётся по центру */
  $f("fmRank").onclick = e => { const b = e.target.closest("[data-n]"); if (!b) return; const N = +b.dataset.n, N0 = run.forma.rank; if (N === N0) return;
    const fit = str => { const d0 = fDec(str, N0, "stone"), d = new Uint8Array(N * N), o = (N - N0) / 2;
      for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) { const r0 = r - o, c0 = c - o; if (r0 >= 0 && c0 >= 0 && r0 < N0 && c0 < N0 && Number.isInteger(r0) && Number.isInteger(c0)) d[r * N + c] = d0[r0 * N0 + c0]; }
      return fEnc(d); };
    for (const q of run.forma.slots) { q.d = fit(q.d); if (q.b) q.b.d = fit(q.b.d); }
    FUI.undo = {}; run.forma.rank = N; fRenderAll(); };
  $f("fmBuild").onclick = () => { const q = fSlot(FUI.cur), c = costOf(fDraft(FUI.cur)); if (!c.cells) { hint("Холст пуст."); return; }
    // вещество или движение, что Архив Академии ещё не открыл (рисунок заготовки или старая книга), — не собрать
    { const bad = fDraft(FUI.cur).mats.filter(k => !formaMatOk(k)); if (bad.length || !formaMotOk(q.mot)) { SND.play("cast_fail");
      hint(`<b>Не собрать:</b> ${[...bad.map(k => F_MATS[k].name.toLowerCase()), ...(formaMotOk(q.mot) ? [] : [F_MOTS[q.mot].name.toLowerCase()])].join(", ")} — откроет Архив Академии.`); return; } }
    q.b = { d: q.d, mat: q.mat, mot: q.mot, pow: q.pow, range: q.range }; const put = !q.hand && fInHand() < F_HAND; if (put) q.hand = true;
    SND.play("place_base"); fRenderAll(); formaSync();
    /* собранный круг — кругом из Конструктора, рисуется (ui/forma-krug.js) */
    { const s = fDraft(FUI.cur); krugShow(s, `<b>${q.name} — собран</b><br>${s.mats.map(k => F_MATS[k].name.toLowerCase()).join(", ")} · ${F_MOTS[q.mot].name.toLowerCase()} · ${c.cost} этера`); }
    hint(`<b>${q.name} собран:</b> ${fShort(fDraft(FUI.cur))}${q.mot === "wall" ? "" : " · " + F_MOTS[q.mot].sub}, ${c.cost} этера. ${q.hand ? (put ? "Положен в руку — ночью жетон." : "В руке.") : `Не в руке: в руке уже ${F_HAND}.`}`); };
  const hc = $f("fmHolst");
  const rcOf = e => { const r = hc.getBoundingClientRect(), N = run.forma.rank; return [clamp(Math.floor((e.clientY - r.top) / r.height * N), 0, N - 1), clamp(Math.floor((e.clientX - r.left) / r.width * N), 0, N - 1)]; };
  hc.addEventListener("pointerdown", e => { hc.setPointerCapture(e.pointerId); fPushUndo(); const [r, c] = rcOf(e);
    if (FUI.tool === "fill") { fFlood(r, c); fChanged(); return; }
    FUI.paint = true; FUI.last = [r, c]; fSetCells([[r, c]], FUI.tool === "erase" ? 0 : fBrush()); fDrawHolst(); });
  hc.addEventListener("pointermove", e => { if (!FUI.paint) return; const [r, c] = rcOf(e), [r0, c0] = FUI.last, m = Math.max(Math.abs(r - r0), Math.abs(c - c0)), pts = [];
    for (let i = 1; i <= m; i++) pts.push([Math.round(r0 + (r - r0) * i / m), Math.round(c0 + (c - c0) * i / m)]);
    fSetCells(pts, FUI.tool === "erase" ? 0 : fBrush()); FUI.last = [r, c]; fDrawHolst(); });
  const endPaint = () => { if (!FUI.paint) return; FUI.paint = false; fChanged(); };
  hc.addEventListener("pointerup", endPaint); hc.addEventListener("pointercancel", endPaint);
  new ResizeObserver(fDrawHolst).observe(hc); }
function fPushUndo() { const u = fUndo(); u.push(fSlot(FUI.cur).d); if (u.length > 40) u.shift(); }
function fSetCells(pts, v) { const q = fSlot(FUI.cur), N = run.forma.rank, d = fDec(q.d, N, q.mat), h = FUI.thick ? 1 : 0;
  for (const [r, c] of pts) for (let dr = -h; dr <= h; dr++) for (let dc = -h; dc <= h; dc++) { const rr = r + dr, cc = c + dc; if (rr < 0 || cc < 0 || rr >= N || cc >= N) continue;
    d[rr * N + cc] = v; if (FUI.mirror) d[rr * N + (N - 1 - cc)] = v; }
  q.d = fEnc(d); }
/* заливка: пустое или чужое вещество — кистью; своё же — стереть */
function fFlood(r, c) { const q = fSlot(FUI.cur), N = run.forma.rank, d = fDec(q.d, N, q.mat), t = d[r * N + c], b = fBrush(), v = t === b ? 0 : b, st = [[r, c]];
  if (FUI.mirror) st.push([r, N - 1 - c]);
  while (st.length) { const [a, b] = st.pop(); if (a < 0 || b < 0 || a >= N || b >= N || d[a * N + b] !== t) continue; d[a * N + b] = v; st.push([a + 1, b], [a - 1, b], [a, b + 1], [a, b - 1]); }
  q.d = fEnc(d); }
function fDrawHolst() { const hc = FUI.el && FUI.el.querySelector("#fmHolst"); if (!hc) return; const w = hc.getBoundingClientRect().width; if (!w) return;
  const px = Math.round(w * (devicePixelRatio || 1)); if (hc.width !== px) hc.width = hc.height = px;
  const sh = fSheetImg(); if (sh) fPaintSheet(hc.getContext("2d"), fDraft(FUI.cur), px, sh); else fPaint(hc.getContext("2d"), fDraft(FUI.cur), px, true, false); }
/* Холст — сам потрёпанный лист (автор 07.12.2026: «будто игрок в пергаменте рисует тоже»): тот же лист, что ляжет под круг
   (KRUG_SHEETS, ui/forma-krug.js), чуть крупнее холста — рваные края за рамкой; сетка — едва видным карандашом; клетки —
   краской цвета вещества умножением (заломы и пятна видны сквозь неё), у каждой клетки чуть своя густота и чернильный край. */
FUI.sheet = (Math.random() * 4) | 0; FUI.sheets = [];
function fSheetImg() { if (typeof KRUG_SHEETS === "undefined") return null; const i = FUI.sheet % KRUG_SHEETS.length;
  if (!FUI.sheets[i]) { const im = new Image(); im.onload = () => fDrawHolst(); im.src = KRUG_SHEETS[i]; FUI.sheets[i] = im; }
  const im = FUI.sheets[i]; return im.complete && im.naturalWidth ? im : null; }
function fPaintSheet(ctx, s, px, im) { const N = s.N, cs = px / N, k = 1.07, o = px * (1 - k) / 2;
  ctx.globalCompositeOperation = "source-over"; ctx.fillStyle = "#c9b48a"; ctx.fillRect(0, 0, px, px);
  ctx.drawImage(im, o, o, px * k, px * k);
  ctx.strokeStyle = "rgba(70,48,22,.16)"; ctx.lineWidth = 1; ctx.beginPath();
  for (let i = 1; i < N; i++) { const v = Math.round(i * cs) + 0.5; ctx.moveTo(v, 0); ctx.lineTo(v, px); ctx.moveTo(0, v); ctx.lineTo(px, v); } ctx.stroke();
  ctx.strokeStyle = "rgba(70,48,22,.4)"; ctx.beginPath(); ctx.moveTo(px / 2 - cs * 0.6, px / 2); ctx.lineTo(px / 2 + cs * 0.6, px / 2); ctx.moveTo(px / 2, px / 2 - cs * 0.6); ctx.lineTo(px / 2, px / 2 + cs * 0.6); ctx.stroke();
  ctx.globalCompositeOperation = "multiply";
  for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) { const v = s.d[r * N + c]; if (!v) continue;
    const x = Math.floor(c * cs), y = Math.floor(r * cs), w = Math.ceil(cs), j = ((r * 73 + c * 151) % 17) / 17;
    ctx.globalAlpha = 0.78 + 0.2 * j; ctx.fillStyle = F_MATS[fKey(v)].hex; ctx.fillRect(x + 0.5, y + 0.5, w - 1, w - 1);
    ctx.globalAlpha = 0.5; ctx.strokeStyle = "#2a1a0c"; ctx.lineWidth = Math.max(1, cs * 0.06); ctx.strokeRect(x + 1, y + 1, w - 2, w - 2); }
  ctx.globalAlpha = 1; ctx.globalCompositeOperation = "source-over"; }
/* «Очистить» (автор 07.12.2026: «быстрая анимация, как старый лист комкается и выкидывается»): снимок листа поверх холста
   сминается (сжимается в неровный многоугольник), становится комком (значок «очистить») и летит вниз-вбок; под ним — новый
   чистый лист другого вида. Без анимации (prefers-reduced-motion) — сразу новый лист. */
function fCrumple() { const hc = FUI.el.querySelector("#fmHolst"), holst = hc.parentElement;
  const n = typeof KRUG_SHEETS === "undefined" ? 4 : KRUG_SHEETS.length; FUI.sheet = (FUI.sheet + 1 + ((Math.random() * (n - 1)) | 0)) % n;
  if (matchMedia("(prefers-reduced-motion: reduce)").matches || !hc.width) return;
  const snap = document.createElement("canvas"); snap.width = hc.width; snap.height = hc.height; snap.getContext("2d").drawImage(hc, 0, 0); snap.className = "cr-sheet";
  const w = document.createElement("div"); w.className = "fm-crumple"; w.setAttribute("aria-hidden", "true");
  Object.assign(w.style, { top: hc.offsetTop + "px", left: hc.offsetLeft + "px", width: hc.offsetWidth + "px", height: hc.offsetHeight + "px" });
  const ball = new Image(); ball.src = "./ui/forma/t_clear.webp"; ball.className = "cr-ball"; ball.alt = "";
  w.append(snap, ball); holst.appendChild(w); SND.play("page");
  hc.classList.remove("cr-new"); void hc.offsetWidth; hc.classList.add("cr-new");
  setTimeout(() => { w.remove(); hc.classList.remove("cr-new"); }, 950); }
/* цена в «ещё» и на кнопке: черновик — «Собрать — N», собран и не менялся — «Собран — N» */
function fRenderCost() { const s = fDraft(FUI.cur), c = costOf(s), dt_ = fDirty(FUI.cur), b = fBuilt(FUI.cur), cb = b && costOf(b);
  FUI.el.querySelector("#fmCost").innerHTML = (c.cells ? `Круг${dt_ ? ", черновик" : ""}: <b>${c.cost}</b> этера
    <p>Объём ${c.cells} кл. × край ×${fmt1(c.edge)} × ${s.mats.length > 1 ? "вещества, в среднем" : F_MATS[s.mat].name.toLowerCase()} ×${fmt1(c.k)} × ${F_MOTS[s.mot].sub} ×${fmt1(F_MOTS[s.mot].k)} × сила ×${fmt1(s.pow)} × 0,8${c.kinds > 1 ? ` × смесь из ${c.kinds} ×${fmt1(c.mix)}` : ""}</p>` : "Холст пуст — нарисуйте очертание или возьмите заготовку.")
    + `<p>Собран: ${cb && cb.cells ? `${fShort(b)} · ${F_MOTS[b.mot].sub} — ${cb.cost} этера за удар` : "ничего"}.</p>`;
  const bb = FUI.el.querySelector("#fmBuild"); bb.disabled = !c.cells || !dt_;
  const tn = fTarNeed(s), tarS = tn ? ` · ${tn} <small>смолы</small>` : "";
  bb.innerHTML = !c.cells ? "Холст пуст" : dt_ ? `Собрать — ${c.cost} <small>этера</small>${tarS}` : `Собран — ${c.cost} <small>этера</small>${tarS}`; }
function fRenderTools() { FUI.el.querySelectorAll("#fmTools [data-t]").forEach(b => { const t = b.dataset.t;
  const on = t === "thick" ? FUI.thick : t === "more" ? FUI.el.classList.contains("more") : t === FUI.tool;
  if (["undo", "clear"].includes(t)) b.removeAttribute("aria-pressed"); else b.setAttribute("aria-pressed", on); }); }
function fRenderMore() { const $f = id => FUI.el.querySelector("#" + id);
  FUI.el.querySelectorAll("#fmPre [data-p]").forEach(b => { const N = run.forma.rank; fPaint(b.querySelector("canvas").getContext("2d"), { N, d: fShape(b.dataset.p, N, fBrush()) }, 96, false, false); });
  // холст больше, чем открыл Архив Академии, — замок (formaRankOk)
  FUI.el.querySelectorAll("#fmRank [data-n]").forEach(b => { b.setAttribute("aria-checked", +b.dataset.n === run.forma.rank); const ok = formaRankOk(+b.dataset.n); b.disabled = !ok; b.classList.toggle("fm-lock", !ok); }); }
/* Книга кругов: карточка — круг из Конструктора чернилами (собран) или рисунок (черновик), имя, что делает, цена, «в руку». */
FUI.thumb = {};
function fRenderBook() { const F = run.forma, $f = id => FUI.el.querySelector("#" + id), inH = fInHand();
  $f("fbSub").innerHTML = `В руке <b>${inH} из ${F_HAND}</b> — их маги возьмут в ночь. Касание круга — открыть и править.`;
  $f("fbGrid").innerHTML = F.slots.map(q => { const L = LIB[formaKey(q)], s = fStep(q.b || q, F.rank), c = costOf(s);
    const what = !c.cells ? "пустой лист" : `${s.mats.map(k => F_MATS[k].name.toLowerCase()).join(", ")} · ${F_MOTS[s.mot].name.toLowerCase()}`;
    return `<div class="fb-card${q.hand && q.b ? " hand" : ""}${q.b ? "" : " draft"}"><button type="button" class="fb-open" data-open="${q.id}" aria-label="Открыть ${q.name}">`
      + `<span class="fb-img" data-th="${q.id}"></span><b>${q.name}</b><small>${what}</small><small class="fb-cost">${q.b ? (L ? L.cost + " этера" : "") : "не собран"}</small></button>`
      + `<button type="button" class="fb-hand" data-hand="${q.id}" aria-pressed="${!!(q.hand && q.b)}">${q.hand && q.b ? "✓ в руке" : "в руку"}</button></div>`; }).join("")
    + `<button type="button" class="fb-card fb-new" id="fbNew"><span aria-hidden="true">＋</span>Новый круг</button>`;
  /* картинки: собранный — круг из Конструктора (кэш по виду), черновик — рисунок */
  for (const q of F.slots) { const box = $f("fbGrid").querySelector(`[data-th="${q.id}"]`); if (!box) continue;
    const s = fStep(q.b || q, F.rank), sig = F.rank + "|" + (q.b ? q.b.d + q.b.mot + q.b.pow : "");
    if (!q.b || !costOf(s).cells) { const cv = document.createElement("canvas"); cv.width = cv.height = 120; fPaint(cv.getContext("2d"), s, 120, false, true); box.appendChild(cv); continue; }
    const have = FUI.thumb[q.id]; if (have && have.sig === sig && have.url) { box.innerHTML = `<img src="${have.url}" alt="">`; continue; }
    FUI.thumb[q.id] = { sig }; krugSVG(s, KRUG_INK, 600, 1.6).then(txt => new Promise(ok => { const img = new Image(), u = URL.createObjectURL(new Blob([txt], { type: "image/svg+xml" }));
      img.onload = () => { const cv = document.createElement("canvas"); cv.width = cv.height = 240; cv.getContext("2d").drawImage(img, 0, 0, 240, 240); URL.revokeObjectURL(u); ok(cv.toDataURL()); }; img.src = u; }))
      .then(url => { if (FUI.thumb[q.id].sig !== sig) return; FUI.thumb[q.id].url = url; const b2 = FUI.el.querySelector(`[data-th="${q.id}"]`); if (b2) b2.innerHTML = `<img src="${url}" alt="">`; })
      .catch(() => {}); } }
function fRenderAll() { const q = fSlot(FUI.cur), $f = id => FUI.el.querySelector("#" + id); $f("fmName").textContent = q.name;
  fDrawHolst(); fRenderCost(); fRenderTools(); fRenderMore();
  FUI.el.querySelectorAll("#fmMats [data-m]").forEach(b => b.setAttribute("aria-pressed", q.mat === b.dataset.m));
  FUI.el.querySelectorAll("#fmMots [data-o]").forEach(b => b.setAttribute("aria-pressed", q.mot === b.dataset.o));
  /* Архив Академии открывает вещества и движения (formaMatOk, formaMotOk — sim/meta.js): закрытое — серым с замком, что
     откроет — в подсказке; порох — бочонки из запасов: число на значке (ряд «Запасы» — его ячейка) */
  FUI.el.querySelectorAll("#fmMats [data-m]").forEach(b => { const k = b.dataset.m, ok = formaMatOk(k); b.disabled = !ok; b.classList.toggle("fm-lock", !ok);
    b.title = ok ? "" : k === "powder" ? "Хоздвор Академии" : `Архив Академии, уровень ${metaArchAt(k)}`;
    // из Архива Академии — бочонки на складе Академии
    if (k === "powder") { if (MG.on) b.dataset.n = FUI.acad ? META.barrels.powder || 0 : run.powder || 0; else delete b.dataset.n; } });
  FUI.el.querySelectorAll("#fmMots [data-o]").forEach(b => { const ok = formaMotOk(b.dataset.o); b.disabled = !ok; b.classList.toggle("fm-lock", !ok);
    b.title = ok ? "" : `Архив Академии, уровень ${metaArchAt(b.dataset.o, true)}`; });
  const s = fDraft(FUI.cur), nm = k => F_MATS[k].name.toLowerCase();
  $f("fmMatL").innerHTML = `Кисть · <b>${F_MATS[q.mat].name}</b>${s.mats.length > 1 ? ` · смесь ×${fmt1(F_MIX ** (s.mats.length - 1))}: ${s.mats.map(nm).join(", ")}` : s.mats.length ? ` · рисунок → ${fShort(s)}` : ""}`;
  /* описания под движениями больше нет (автор 07.12.2026: «нижний текст можно убрать полностью»): что делают вещества,
     движения и смесь — в «?» */
  $f("fmPow").value = q.pow; $f("fmPowO").textContent = "×" + fmt1(q.pow); $f("fmRange").value = q.range; $f("fmRangeO").textContent = q.range + " кл.";
  $f("fmRangeW").style.display = q.mot === "drop" || q.mot === "wall" ? "none" : ""; }
const fChanged = () => { krugHide(); fDrawHolst(); fRenderCost(); };

/* ---------- прицел ночью ---------- */
/* «Свой круг» в руке: касание — удар (верх рисунка — от крепости); зажать поле (HOLD_MS) и вести палец — верх рисунка туда,
   куда ведёте, отпустить — удар. Пока целитесь — где ляжет первый шаг и путь ладони или колеса, огоньками. */
// днём — когда круг в руке («в дело», ui/tools.js)
const fAimOn = () => (phase === "night" || (phase === "day" && dayCast && !dayLevel)) && !!formaSel();
function fAimStart(cx, cy) { const g = groundAt(cx, cy); if (!g) return false; const L = formaSel(), s = L && L.chain[0]; if (!s) return false;
  fAim = { s, x: g[0], z: g[1], dir: fDefDir(g[0], g[1]), sx: cx, sy: cy };
  if (navigator.vibrate) navigator.vibrate(15);
  hint("<b>Прицел:</b> ведите палец — куда смотрит верх рисунка; отпустите — удар."); return true; }
function fAimMove(cx, cy) { if (!fAim || Math.hypot(cx - fAim.sx, cy - fAim.sy) < 16) return; const g = groundAt(cx, cy); if (!g) return;
  const dx = g[0] - fAim.x, dz = g[1] - fAim.z, l = Math.hypot(dx, dz); if (l > 1) fAim.dir = [dx / l, dz / l]; }
function fAimEnd(cast) { const a = fAim; fAim = null; if (cast && a) act(a.x, a.z, a.dir); }

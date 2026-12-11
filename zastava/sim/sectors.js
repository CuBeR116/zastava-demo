"use strict";
/* Сектора и логова: спящие твари, походы отрядов на зачистку, лист сектора. */

/* ===================== СЕКТОРА =====================
   Шаг 3 плана «Укреплённый город» (решено автором 05.12.2026: вариант В — «нажимают на сектор, смотрят, сколько там врагов, и
   нанимают плюсиком… игрок вручную не управляет, а командует»; «сектора — через аванпосты»). Карта делится на сектора: от
   точек-семян волной по проходимой земле (лес — вдвое дороже), так что гряды, ущелья и ямы сами становятся границами; сектор
   крепости (0) — вся поляна в SAFE клеток. В каждом другом секторе — логово спящих тварей у его семени: тем больше, чем
   дальше от крепости (SLEEP). Днём твари лежат (рисуются как орда, но не ходят); подошёл отряд — бьются с ним. Очищен —
   в нём можно ставить аванпост (зона стройки — по-прежнему от аванпостов). Числа — ПРЕДЛОЖЕНО. */
const SEC = new Int16Array(NC).fill(-1), SEC_D = 90, SLEEP = { base: 10, k: 80, bigEvery: 12 };
let SECS = [], SECB = [];
function buildSectors(seed) { const R = rng(seed + 900), seeds = [[CX, CZ]];
  for (let t = 0; t < 16000 && seeds.length < 160; t++) { const x = 10 + ((R() * (GW - 20)) | 0), z = 10 + ((R() * (GH - 20)) | 0), c = z * GW + x;
    if (!PASS[c] || FOR[c] || Math.hypot(x - CX, z - CZ) < SAFE + 40) continue;
    if (seeds.some(([sx, sz]) => (sx - x) ** 2 + (sz - z) ** 2 < SEC_D * SEC_D)) continue; seeds.push([x, z]); }
  /* клетка — сектору того зерна, до которого ближе по земле (лес — вдвое дальше) */
  const from = []; SEC.fill(-1);
  for (let c = 0; c < NC; c++) if (PASS[c] && Math.hypot(c % GW - CX, ((c / GW) | 0) - CZ) < SAFE) { SEC[c] = 0;
    from.push(c); }   // поляна крепости — сектор 0
  seeds.forEach(([x, z], i) => { if (!i) return; const c = z * GW + x; SEC[c] = i; from.push(c); });
  for (let c = 0; c < NC; c++) SPW[c] = PASS[c] ? (FOR[c] ? 4 : 2) : 0;
  spread(scrI(0, 0x3fffffff), from, SPW, { seen: (t, c) => { SEC[t] = SEC[c]; } });
  SECS = seeds.map(([x, z], i) => ({ x, z, d: Math.hypot(x - CX, z - CZ), area: 0 })); SECB = SECS.map(() => []);
  for (let c = 0; c < NC; c++) { const s = SEC[c]; if (s < 0) continue; SECS[s].area++;
    for (let k = 0; k < 4; k++) { const t = c + NBZ[k] * GW + NBX[k];
      if (t >= 0 && t < NC && SEC[t] >= 0 && SEC[t] !== s) { SECB[s].push(c); break; } } }
  return SECS.map((q, i) => { if (!i || q.area < 200) return { cleared: true, left: 0, bigs: 0 };
    const left = Math.round(SLEEP.base + SLEEP.k * Math.pow(q.d / (GW / 2), 1.4));
    return { cleared: false, left, bigs: Math.floor(left / SLEEP.bigEvery) }; }); }
const secAt = (x, z) => { const c = (z | 0) * GW + (x | 0); return c >= 0 && c < NC ? SEC[c] : -1; };
const secOpen = s => s === 0 || !!(run && run.sectors && run.sectors[s] && run.sectors[s].cleared);
/* Логово днём: спящих кладут в массивы тварей (не ходят: днём move() не зовут), SECI — их сектор; перед ночью — сколько
   осталось — назад в run.sectors, массивы — орде. */
let SECI = new Int16Array(1);
const sleepTotal = () => run && run.sectors ? run.sectors.reduce((a, q) => a + (q.cleared ? 0 : q.left), 0) : 0;
function placeSleepers() { n = 0; const R = rng(run.seed + 31 * (run.night + 1));
  run.sectors.forEach((q, s) => { if (q.cleared || !q.left) return; const L = SECS[s];
    for (let j = 0; j < q.left; j++) { let x = L.x + 0.5, z = L.z + 0.5;
      for (let t = 0; t < 24; t++) { const a = R() * 6.283, r = 3 + R() * 16, xx = L.x + Math.cos(a) * r, zz = L.z + Math.sin(a) * r;
        if (secAt(xx, zz) === s && PASS[(zz | 0) * GW + (xx | 0)]) { x = xx; z = zz; break; } }
      const i = n++, big = j < q.bigs;
      X[i] = x;
      Z[i] = z;
      KIND[i] = big ? 1 : 0;
      HP[i] = big ? BIG_HP : T_HP;
      SPD[i] = 0;
      BRN[i] = 0;
      SRC[i] = 1;
      ROT[i] = R() * 6.283;
      if (RPX) { RPX[i] = NaN; GPH[i] = R() * 6.283; }
      SECI[i] = s; } }); }
function saveSleepers() { if (!run.sectors) return; const cnt = run.sectors.map(() => 0), big = run.sectors.map(() => 0);
  for (let i = 0; i < n; i++) { const s = SECI[i]; if (s > 0 && HP[i] > 0) { cnt[s]++; if (KIND[i]) big[s]++; } }
  run.sectors.forEach((q, s) => { if (q.cleared) return; q.left = cnt[s]; q.bigs = big[s]; if (!q.left) q.cleared = true; });
  for (const e of expos.slice()) expoEnd(e, null); n = 0; SECI.fill(-1); }
/* Поход (вариант В): лист сектора — сколько тварей, «−» / «+» отрядов, «В поход». Отряды ближнего боя (ополченцы караульни,
   щитоносцы, копейщики) — ближайшие к логову свободные; флаг — в логово (поправить можно пальцем). Очищен — домой; к сумеркам
   (последний час дня) — домой; пали все — поход сорван. Днём в походе бьются, как ночью (guards), убитые лежат — их убирает sleepTick. */
let expos = [], secSel = -1, expoT = 0;
/* Сила отряда в «отрядах новобранцев» (автор 06.12.2026: «разрешить посылать меньше, когда воины прокачаны, — меньше, но
   сильнее»): удар × здоровье бойца (уровень, звание, кузница) × доля бойцов; щитоносцы не бьют — держат, им половина.
   Логово — твари + особые за восьмерых; один отряд новобранцев берёт EXPO_K таких. Прогон 06.12.2026 (поход трёх отрядов:
   караульня, копейщики, щитоносцы): новобранцы — 131 тварь с потерей четверти, 300 — не берут; 2-й уровень, ветераны — 300;
   3-й, закалённые (сила 6,7) — 800 и 1000 с потерей половины. Отсюда EXPO_K = 65: «нужно» — с потерями до четверти. */
const EXPO_K = 65, SQ_KIND = { hut: 1, spear: 1, shield: 0.5 };
const sqPow = b => (SQ_KIND[b.kind] || 1) * lvMul(b) * RANK.dmg[rankOf(b)] * manHpOf(b) / SUP[b.kind].manHp / (forgeK(b) || 1) * menOf(b) / SUP[b.kind].men;
const lairPow = q => (q.left + q.bigs * 8) / EXPO_K;
/* свободные — сильные первыми (равные — ближние): «−» оставляет в походе самых сильных */
const freeSquads = s => { const L = SECS[s], dd = b => Math.hypot(b.x0 - L.x, b.z0 - L.z);
  return BLDS.filter(b => !b.gone && SQUAD_MELEE.has(b.kind) && bWorks(b) && menOf(b) > 0 && b.expo == null)
  .sort((a, b) => sqPow(b) - sqPow(a) || dd(a) - dd(b)); };
/* сколько нужно: сильнейших своих — пока не наберётся сила логова; своих не хватает — добавить новобранцами */
function recSquads(q, free) { let need = lairPow(q), k = 0;
  for (const b of free) { if (need <= 0) break; need -= sqPow(b); k++; }
  return Math.max(1, k + (need > 0 ? Math.ceil(need) : 0)); }
/* Сбор перед боем (автор 10.12.2026: «гарнизон, который отправляешь зачищать, — перед тем, как начать сражение, пусть
   соберутся вместе»): отряды сперва идут к месту сбора — на самом пути от их казарм к логову (по земле обоза, сквозь свои
   ворота), за EXPO_RALLY.d клеток пути до логова; пока собираются, на тварей не бросаются (b.rally, lib/zastava-squads.js).
   Все дошли (в EXPO_RALLY.r клеток) или ждут отстающих дольше EXPO_RALLY.wait с — идут на логово вместе. Один отряд — без
   сбора. Числа — ПРЕДЛОЖЕНО. */
const EXPO_RALLY = { d: 34, r: 7, wait: 45 };
function rallyAt(L, sq) { const D = scrI(0, 0x3fffffff);
  for (let c = 0; c < NC; c++) SPW[c] = cartOk(c) ? 2 : 0;
  const c0 = L.z * GW + L.x; if (!SPW[c0]) return null;
  spread(D, [c0], SPW);
  // от выхода первой казармы — вниз по расстоянию до логова, пока не останется d клеток
  let c = doorOf(sq[0]); if (c < 0 || D[c] >= 0x3fffffff) return null;
  for (let guard = 0; D[c] > EXPO_RALLY.d * 10 && guard < 4000; guard++) { let best = c;
    for (let k = 0; k < 8; k++) { const t = c + NBZ[k] * GW + NBX[k]; if (D[t] < D[best]) best = t; }
    if (best === c) break; c = best; }
  return [c % GW, (c / GW) | 0]; }
function expoStart(s, k) { const sq = freeSquads(s).slice(0, k); if (!sq.length) return; const L = SECS[s], e = { s, blds: sq, t: 0 };
  e.rally = sq.length > 1 ? rallyAt(L, sq) : null;
  for (const b of sq) { b.expo = s; b.rally = !!e.rally; b.flag = e.rally ? [...e.rally] : [L.x, L.z]; if (b.sq) { b.sq.path = null; b.sq.t = 0; } }
  expos.push(e);
  SND.play("flag_put");
  hint(e.rally ? `<b>В поход:</b> ${sq.length} отряда собираются у логова — тварей там ${run.sectors[s].left}. Соберутся — пойдут вместе.`
    : `<b>В поход:</b> ${sq.length === 1 ? "отряд идёт" : `${sq.length} отряда идут`} к логову — тварей там ${run.sectors[s].left}. Очистят — вернутся; к сумеркам — тоже.`); }
// сбор: все живые отряды у места сбора (или ждали дольше wait) — флаги на логово
// ждут отстающих не дольше wait с — с той поры, как к месту сбора подошёл первый (дальний поход не обрывает сбор в пути)
function expoRally(e) { if (!e.rally) return;
  const live = e.blds.filter(b => !b.gone && bWorks(b) && menOf(b) > 0), at = b => b.sq && Math.hypot(b.sq.x - e.rally[0], b.sq.z - e.rally[1]) <= EXPO_RALLY.r;
  if (live.some(at)) e.t += 0.5;
  const met = live.every(at);
  if (!met && e.t < EXPO_RALLY.wait) return;
  const L = SECS[e.s]; e.rally = null;
  for (const b of e.blds) b.rally = false;
  for (const b of live) { b.flag = [L.x, L.z]; if (b.sq) { b.sq.path = null; b.sq.t = 0; } }
  SND.play("squad_charge", { at: [L.x, L.z] });
  hint(`<b>Отряды собрались</b> — вместе на логово.`); }
function expoEnd(e, why) { expos = expos.filter(q => q !== e); for (const b of e.blds) b.rally = false;
  for (const b of e.blds) if (b.expo === e.s) { b.expo = null; SQ.clearFlag(b); }
  if (why) hint(why); }
function sleepTick() { for (let i = n - 1; i >= 0; i--) if (HP[i] <= 0) kill(i); }
function expoTick(dt) { if ((expoT += dt) < 0.5) return; expoT = 0;
  for (const e of expos.slice()) { expoRally(e); let alive = 0; for (let i = 0; i < n; i++) if (SECI[i] === e.s && HP[i] > 0) alive++;
    const q = run.sectors[e.s]; q.left = alive;
    if (!alive) { q.cleared = true;
      q.bigs = 0;
      zoneDirty = true;
      SND.play("night_won");
      expoEnd(e, `<b>Сектор очищен.</b> Отряды возвращаются. Здесь теперь можно ставить аванпост.`);
      continue; }
    if (e.blds.every(b => b.gone || !bWorks(b) || menOf(b) <= 0 || b.kind === "shield")) {   // щитоносцы одни не бьют — стояли бы до сумерек
      expoEnd(e, `<b>Поход сорван</b> — ${e.blds.some(b => b.kind === "shield" && menOf(b) > 0) ? "бить некому: остались одни щитоносцы" : "отряды пали"}. В логове осталось ${alive}.`);
      continue; }
    if ((run.plan.hours || 0) >= DAY_H - 1) expoEnd(e, `<b>Смеркается</b> — отряды возвращаются. В логове осталось ${alive}.`); } }
function openSector(x, z) { const s = secAt(x, z); if (s < 0) return;
  /* свой сектор (поляна крепости и очищенные) — касание ничего не открывает и не подсказывает (автор 10.12.2026: «убери клик
     по своему сектору вообще, он лишний»); открытый лист логова — закрывается */
  if (s === 0 || run.sectors[s].cleared) { if ($("secSheet").classList.contains("on")) closeSector(); return; }
  const q = run.sectors[s]; secSel = s;
  const free = freeSquads(s), rec = recSquads(q, free); let k = Math.min(rec, Math.max(1, free.length));
  /* Лист — пергамент (вариант А, автор 06.12.2026): крестик вместо «Закрыть»; схема сектора тушью (render/sketch.js,
     автор: «кликают на сектор — открывается пергамент со всей краткой информацией и схемой»); три плашки — твари, особые
     (загонные), отряды «нужно / выбрано» (выбрано меньше — красным, хватает — зелёным); ниже выбор отрядов, под числом —
     сколько свободно. Пергамент разворачивается снизу вверх, как свиток. */
  const el = $("secSheet");
  el.classList.remove("on"); void el.offsetWidth;   // заново — чтобы свиток развернулся и для соседнего логова
  const mapW = Math.min(1100, Math.round((Math.min(560, innerWidth) - 32) * Math.min(2, devicePixelRatio || 1)));
  const map = sectorSketch(s, mapW);   // схема — один раз: «− +» её не перерисовывают
  const res = sectorRes(s);
  const draw = () => {
    const sel = free.length ? k : 0;
    el.innerHTML = `<button type="button" class="sc-x" id="scX" aria-label="Закрыть">×</button>`
      + `<h3>Логово</h3><div class="sc-d">${fmt1(SECS[s].d / CM)} м от крепости</div><div class="sc-map" id="scMap"></div>`
      + `<div class="sc-res" title="что даст сектор, когда его очистят"><span><img src="./ui/r_wood.webp" alt="дерева">${res.wood ? `≈ ${fmt(res.wood)}` : "нет"}</span>`
      + `<span><img src="./ui/r_stone.webp" alt="камня">${res.stone ? `≈ ${fmt(res.stone)}` : "нет"}</span></div>`
      + `<div class="sc-st"><span class="sc-ch" title="тварей"><img src="./ui/r_skull.webp" alt="тварей">~${q.left}</span>`
      + (q.bigs ? `<span class="sc-ch" title="особых — загонных"><img src="./ui/r_elite.webp" alt="особых">${q.bigs}</span>` : "")
      + `<span class="sc-ch" title="отрядов: нужно / выбрано"><img src="./ui/r_guard.webp" alt="отрядов">${rec}<small>&thinsp;/&thinsp;</small>`
      + `<i class="${sel >= rec ? "ok" : "lack"}">${sel}</i></span></div>`
      + (free.length
        ? `<div class="sc-row"><button type="button" class="sc-pm" id="scM" aria-label="меньше">−</button>`
          + `<b class="sc-k">${k}<small>из ${free.length}</small></b><button type="button" class="sc-pm" id="scP" aria-label="больше">+</button>`
          + `<button type="button" class="sc-go" id="scGo">В поход</button></div>`
        : `<div class="sc-none">свободно 0</div>`);
    if (free.length) {
      $("scM").onclick = () => { k = Math.max(1, k - 1); draw(); };
      $("scP").onclick = () => { k = Math.min(free.length, k + 1); draw(); };
      $("scGo").onclick = () => { closeSector(); expoStart(s, k); };
    }
    $("scX").onclick = closeSector;
    $("scMap").appendChild(map);
  };
  draw(); el.classList.add("on"); rollOpen(el); SND.play("parch_open");
  focusSector(s);   // камера — к логову, вокруг темнеет, граница сектора — линией (ui/focus.js)
}
/* Что даст сектор, когда его очистят (автор 06.12.2026: «сколько там примерно ресурсов: столько дерева, камня»).
   Дерево — запас леса: лесопилка за обоз валит SUP.saw.fell клеток и везёт SUP.saw.load, в густом лесу — до вдвое больше
   (sawK); густоту берём по сектору. Камень — так же: каменоломня за обоз выбирает SUP.quarry.mine клеток скалы и везёт
   SUP.quarry.load (стены ущелий на краях не в счёт — их не добывают). */
function sectorRes(s) {
  const A = sectorArea(s); let forest = 0, rock = 0, all = 0;
  for (let z = A.z0; z <= A.z1; z++) for (let x = A.x0; x <= A.x1; x++) if (A.has(x, z)) { all++; const c = z * GW + x, t = KT[c]; if (t === 2) forest++; else if (t === 1 && minable(c)) rock++; }
  const dense = Math.max(1, Math.min(2, forest / Math.max(1, all) / SAW_DENSE));
  const wood = Math.round(forest / SUP.saw.fell * SUP.saw.load * dense / 10) * 10;
  const stone = rock >= 8 ? Math.round(rock / SUP.quarry.mine * SUP.quarry.load / 10) * 10 : 0;
  return { wood, stone, forest, rock };
}
/* Сектор как область (06.12.2026): свои клетки и всё, что ими окружено. Сектора разливаются только по проходимой земле,
   поэтому скалы и ямы посреди сектора ничьи — без этого граница обводила бы каждую скалу дыркой. Снаружи — всё, куда
   можно дойти от края рамки, не заходя в сектор (хребет между секторами остаётся снаружи). M[i] = 1 — внутри.
   Рамка — по границе сектора с запасом pad клеток. */
function sectorArea(s, pad = 0) {
  let x0 = GW, x1 = 0, z0 = GH, z1 = 0;
  for (const c of SECB[s]) { const x = c % GW, z = (c / GW) | 0; x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
  x0 = Math.max(0, x0 - pad - 1); z0 = Math.max(0, z0 - pad - 1); x1 = Math.min(GW - 1, x1 + pad + 1); z1 = Math.min(GH - 1, z1 + pad + 1);
  const w = x1 - x0 + 1, h = z1 - z0 + 1, M = new Uint8Array(w * h).fill(1), st = [];
  const out = (i, c) => { if (M[i] && SEC[c] !== s) { M[i] = 0; st.push(i); } };   // заливка «снаружи» от края рамки
  for (let x = 0; x < w; x++) { out(x, z0 * GW + x0 + x); out((h - 1) * w + x, z1 * GW + x0 + x); }
  for (let z = 0; z < h; z++) { out(z * w, (z0 + z) * GW + x0); out(z * w + w - 1, (z0 + z) * GW + x1); }
  while (st.length) {
    const i = st.pop(), x = i % w, z = (i / w) | 0, c = (z0 + z) * GW + x0 + x;
    if (x > 0) out(i - 1, c - 1); if (x < w - 1) out(i + 1, c + 1); if (z > 0) out(i - w, c - GW); if (z < h - 1) out(i + w, c + GW);
  }
  return { x0, z0, x1, z1, w, h, M, has: (x, z) => x >= x0 && x <= x1 && z >= z0 && z <= z1 && M[(z - z0) * w + (x - x0)] === 1 };
}
/* Свиток (автор 06.12.2026: «пергамент раскрывается»): валик лежит внизу и катится вверх, за ним разворачивается лист;
   закрыли — скатывается обратно. Валик — отдельно от листа (#secRod), иначе его обрезала бы маска разворота. */
const ROLL_S = 0.42;
function rollOpen(el) {
  const r = el.getBoundingClientRect(), rod = $("secRod");
  rod.style.left = r.left - 10 + "px"; rod.style.width = r.width + 20 + "px";
  rod.style.transition = "none"; rod.style.top = r.bottom - 14 + "px"; rod.classList.add("on"); void rod.offsetWidth;
  rod.style.transition = reduce ? "none" : `top ${ROLL_S}s cubic-bezier(.2,.8,.3,1)`; rod.style.top = r.top - 11 + "px";
}
function closeSector() {
  const el = $("secSheet"), rod = $("secRod"), open = el.classList.contains("on");
  secSel = -1; unfocus();
  if (!open || reduce) { el.classList.remove("on", "off"); rod.classList.remove("on"); return; }
  const r = el.getBoundingClientRect();
  el.classList.add("off"); rod.style.transition = "top .26s ease-in"; rod.style.top = r.bottom - 14 + "px";
  setTimeout(() => { el.classList.remove("on", "off"); rod.classList.remove("on"); }, 260);
}
{ const el = document.createElement("div");
  el.id = "secSheet";
  el.setAttribute("role", "dialog");
  el.setAttribute("aria-label", "Логово в секторе");
  document.getElementById("app").appendChild(el);
  const rod = document.createElement("div"); rod.id = "secRod"; rod.setAttribute("aria-hidden", "true");
  document.getElementById("app").appendChild(rod);
  const st = document.createElement("style");
  st.textContent = `#secSheet{position:fixed;left:0;right:0;bottom:0;z-index:11;display:none;flex-direction:column;gap:8px;max-width:560px;margin:0 auto;
  padding:14px 16px calc(16px + env(safe-area-inset-bottom));color:var(--ink);background:url(./ui/parchment.jpg) center/cover,var(--parch);
  border-top:3px solid #6b4a2a;border-radius:16px 16px 0 0;box-shadow:0 -8px 20px #000a}
#secSheet.on{display:flex;animation:scUnroll .42s cubic-bezier(.2,.8,.3,1)}#secSheet.off{animation:scRoll .26s ease-in forwards}
@keyframes scUnroll{from{clip-path:inset(100% 0 0 0)}to{clip-path:inset(0 0 0 0)}}
@keyframes scRoll{from{clip-path:inset(0 0 0 0)}to{clip-path:inset(100% 0 0 0)}}
@media (prefers-reduced-motion:reduce){#secSheet.on,#secSheet.off{animation:none}}
#secRod{position:fixed;z-index:12;height:22px;border-radius:11px;display:none;pointer-events:none;
  background:linear-gradient(#2a170b,#6e4826 28%,#b48a5a 48%,#7a5230 70%,#2a170b);box-shadow:0 4px 8px #000a}
#secRod.on{display:block}
#secRod:before,#secRod:after{content:"";position:absolute;top:-4px;width:16px;height:30px;border-radius:8px;
  background:radial-gradient(circle at 40% 30%,#9a6a3a,#3a200e 75%);box-shadow:0 2px 4px #0008}
#secRod:before{left:-10px}#secRod:after{right:-10px}
.sc-res{display:flex;justify-content:center;gap:22px;font:400 20px var(--f-display);color:var(--ink);margin:-2px 0 2px}
.sc-res span{display:inline-flex;align-items:center;gap:5px}.sc-res img{width:28px;height:28px}
.sc-map{display:flex;justify-content:center;margin:2px 0}
.sc-map canvas{display:block;max-width:100%;max-height:40vh;width:auto;height:auto;border-radius:4px;border:1px solid #6b4a2a88;
  box-shadow:inset 0 0 0 3px #d8c39a,0 1px 3px #0004}
#secSheet h3{margin:0;font:400 23px var(--f-display);color:var(--ink)}
#secSheet p{margin:0 2px 4px;font:13px/1.3 var(--f-ui);color:#4a3826}#secSheet p b{color:var(--ink)}
.sc-d{margin-top:-6px;font:14px var(--f-ui);color:#5a4630}
.sc-x{position:absolute;top:14px;right:14px;width:38px;height:38px;border-radius:50%;border:1.5px solid #4a3220;
  background:radial-gradient(circle at 40% 35%,#eadcb8,#cdb98d);box-shadow:inset 0 0 0 3px #eadcb8,inset 0 0 0 4px #4a322066;
  font:400 24px/1 var(--f-display);color:#3a2a1a}
.sc-st{display:flex;gap:8px;margin:4px 0}
.sc-ch{flex:1;display:flex;align-items:center;justify-content:center;gap:5px;padding:7px 0;border-radius:10px;background:#0000000f;
  border:1px solid #6b4a2a55;font:400 26px var(--f-display);color:var(--ink)}
.sc-ch img{width:38px;height:38px}.sc-ch small{font:15px var(--f-ui);color:#5a4630}.sc-ch i{font-style:normal}
.sc-ch i.lack{color:#9b2318}.sc-ch i.ok{color:#3d6b1e}
.sc-row{display:flex;align-items:center;gap:10px}
.sc-pm{width:54px;height:54px;flex:none;border-radius:50%;border:2px solid #4a3220;color:var(--ink);font:400 30px/1 var(--f-display);
  background:radial-gradient(circle at 40% 35%,#efe2c0,#cdb98d 80%);box-shadow:inset 0 0 0 4px #e6d6b0,inset 0 0 0 5px #4a322088,0 2px 3px #0003}
.sc-pm:active,.sc-go:active,.sc-x:active{transform:translateY(1px);filter:brightness(.95)}
.sc-k{min-width:44px;text-align:center;font:400 32px/1 var(--f-display);color:var(--ink)}
.sc-k small{display:block;font:12px var(--f-ui);color:#5a4630;margin-top:2px}
.sc-go{flex:1;position:relative;min-height:56px;padding-left:34px;font:400 23px var(--f-display);color:#8a2318;border-radius:10px;
  border:2px solid #8a2a1a;background:linear-gradient(#f0e3c2,#d6c296);box-shadow:inset 0 0 0 4px #eee0bd,inset 0 0 0 5px #8a2a1a77,0 2px 4px #0004}
.sc-go:before{content:"";position:absolute;left:12px;top:50%;width:30px;height:30px;margin-top:-15px;border-radius:50%;
  background:radial-gradient(circle at 38% 32%,var(--seal-hi),var(--seal) 62%,#4a100c);box-shadow:0 1px 2px #0006,inset 0 0 0 3px #00000022}
.sc-none{font:14px var(--f-ui);color:#5a4630;padding:6px 2px}`;
  document.head.appendChild(st); }

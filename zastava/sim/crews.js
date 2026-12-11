"use strict";
/* Бригады строителей: очередь стройки, кто где строит, скорость. */

/* ===================== БРИГАДЫ =====================
   Решено автором 09.12.2026: «Крепость дает 1 бригаду, но скорость строительства 50%.» «А бригада дает уже все 100%. А если
   2 бригады строят одно здание, то скорость 180%. 3 бригады 250%. То есть убывающая полезность. И при этом одновременное
   строительство дает.» Бригаду даёт плотницкая (SUP.carp; автор: «здание строителей/плотников», «тоже работяги»).
   «И сделаем, что видно, что работяги идут и стучат молотком по зданию» — фигурки: render/crews.js.
   Как устроено:
   - стройка и перенос (b.rise) встают в очередь по порядку (b.rq — номер, run.rqN — счётчик); стены и частокол — сразу, как были;
   - стройка без бригады ждёт: стоит на своей доле, над ней — молоток и номер в очереди (crewSpots);
   - бригада держится своей стройки, пока та не встанет; новая стройка берёт свободную бригаду, нет свободной — ту, что
     помогает на чужой стройке (бригада крепости уходит первой); бригад больше, чем строек, — лишние подходят к начатым,
     до CREW.max на здание, ранние — первыми;
   - скорость стройки — сумма бригад на ней, сильнейшая — целиком, вторая — ×0,8, третья — ×0,7 (1 · 1,8 · 2,5 у автора).
   ПРЕДЛОЖЕНО (09.12.2026, ответа автора пока нет):
   - одна плотницкая — одна бригада из WORK.carp жителей; неполная — слабее (сила — доля работников), пустая — бригады нет;
   - бригада крепости на одном здании с плотницкими — тоже по убыванию: её 0,5 идёт той же лестницей
     (крепость + плотницкая — 1 + 0,5 · 0,8 = 140 %); её люди — из крепости, жителей не берут (CREW.keepMen фигурок);
   - пока стройка идёт, бригады работают и ночью (как было: стройка шла игровым временем). */
const CREW = { keepK: 0.5, ladder: [1, 0.8, 0.7], max: 3, keepMen: 3,
  // уровень плотницкой — сила её бригады: I — 100 % (автор), II и III — ×1,25 и ×1,5 (ПРЕДЛОЖЕНО 10.12.2026: на кнопке «Улучшить» было «удар NaN»)
  carpLv: [1, 1.25, 1.5] };
// бригада крепости: на какой стройке (постройка или null)
let crewKeepAt = null;
// бригады: крепость и каждая работающая плотницкая с людьми; at — стройка, base — откуда идут
function crewList() { const out = [{ id: "keep", k: CREW.keepK, base: "keep", men: CREW.keepMen, at: crewKeepAt }];
  // staff ещё не раздан (сразу после загрузки, staffAll) — считаем полной, чтобы бригада не бросила стройку
  for (const b of BLDS) { const st = b.staff === undefined ? WORK.carp : b.staff;
    if (b.kind === "carp" && !b.gone && bWorks(b) && st > 0) out.push({ id: b, k: Math.min(1, st / (WORK.carp || 1)) * CREW.carpLv[bLv(b) - 1], base: b, men: st, at: b.crewAt || null }); }
  return out; }
// множитель до сотых, с запятой: 1,25 (fmt1 округлил бы до 1,3)
const fmt2 = v => String(Math.round(v * 100) / 100).replace(".", ",");
const crewSet = (c, at) => { c.at = at; if (c.id === "keep") crewKeepAt = at; else c.id.crewAt = at; };
// стройки по очереди: раньше поставленная — раньше; куски стен — в той же очереди (wallSites)
const crewSites = () => BLDS.filter(b => !b.gone && bRising(b)).concat(wallSites()).sort((a, b) => (a.rq || 0) - (b.rq || 0));
const crewNum = () => (run.rqN = (run.rqN || 0) + 1);
/* Назначить бригады (каждый шаг: дёшево — построек сотни, строек единицы). Бригада держится своей стройки. */
function crewAssign() { if (!run) return [];
  const sites = crewSites(), crews = crewList(), on = new Map(sites.map(s => [s, []]));
  // плотницкая снесена, перенесена или опустела — её прежняя метка не держит стройку
  for (const b of BLDS) if (b.kind === "carp" && b.crewAt && !crews.some(c => c.id === b)) b.crewAt = null;
  for (const c of crews) { const l = c.at && on.get(c.at);
    if (!l || l.length >= CREW.max) { crewSet(c, null); continue; }
    l.push(c); }
  const free = crews.filter(c => !c.at), waiting = () => sites.filter(s => !on.get(s).length);
  const put = (c, s) => { crewSet(c, s); on.get(s).push(c); };
  // 1) ждущие стройки — свободным бригадам: плотницкие (сильнее) первыми
  free.sort((a, b) => b.k - a.k);
  for (const s of waiting()) { const c = free.shift(); if (!c) break; put(c, s); }
  // 2) ждут, а свободных нет — снять помощника с общей стройки: крепость первой, потом слабейшего
  for (const s of waiting()) { let pick = null, from = null;
    for (const t of sites) { const l = on.get(t); if (l.length < 2) continue;
      for (const c of l) if (!pick || (c.id === "keep") > (pick.id === "keep") || ((c.id === "keep") === (pick.id === "keep") && c.k < pick.k)) { pick = c; from = l; } }
    if (!pick) break;
    from.splice(from.indexOf(pick), 1); put(pick, s); }
  // 3) лишние бригады — к начатым, где их меньше; ранние стройки первыми
  for (const c of free) { let best = null;
    for (const s of sites) { const n = on.get(s).length; if (n < CREW.max && (!best || n < on.get(best).length)) best = s; }
    if (!best) break;
    put(c, best); }
  return crews; }
// бригады на стройке b
const crewOn = (b, crews = crewList()) => crews.filter(c => c.at === b);
/* скорость стройки: сильнейшая бригада — целиком, дальше по лестнице CREW.ladder; без бригады — 0 (ждёт) */
function crewK(b, crews) { const ks = crewOn(b, crews).map(c => c.k).sort((p, q) => q - p);
  let k = 0;
  ks.forEach((v, i) => { k += v * (CREW.ladder[i] || 0); });
  return k; }
// номер в очереди у ждущей стройки (1 — следующая), 0 — строится
function crewQueue(b, crews = crewList()) { if (!(isPiece(b) || bRising(b)) || crewOn(b, crews).length) return 0;
  let i = 0;
  for (const s of crewSites()) { if (!crewOn(s, crews).length) i++; if (s === b) return i; }
  return 0; }
/* значок над ждущей стройкой: молоток и номер в очереди (днём, в prodSpots — main.js); кусок стены без ресурсов — значок
   нехватающего ресурса с красной меткой */
function crewSpots() { if (!run) return []; const crews = crewList(), out = [];
  let i = 0;
  for (const s of crewSites()) { if (crewOn(s, crews).length || (grab && grab.b === s) || (!isPiece(s) && !VOXM[s.kind])) continue;
    out.push({ id: isPiece(s) ? "qw" + s.id : "q" + BLDS.indexOf(s), x: s.x0 + s.size / 2, z: s.z0 + s.size / 2, y: 6, icon: ICON.hammer, txt: ++i, off: false }); }
  for (const P of run.wq || []) if (P.lack) { const r = PAY_RES.find(q => (P.cost[q] || 0) > 0 && getRes(q) < 1) || "wood";
    out.push({ id: "qx" + P.id, x: P.x0 + P.size / 2, z: P.z0 + P.size / 2, y: 6, icon: ICON[r], off: true }); }
  return out; }
/* сохранение: у плотницкой — место её стройки, у крепости — тоже (sim/save.js) */
// стройка бригады для сохранения: постройка — место, кусок стены — ["w", номер]
const crewAtOf = s => !s || s.gone ? null : isPiece(s) ? (run.wq && run.wq.includes(s) ? ["w", s.id] : null) : BLDS.includes(s) ? [s.x0, s.z0] : null;
const crewAtSave = b => b && b.crewAt ? crewAtOf(b.crewAt) : null;
const crewKeepSave = () => crewAtOf(crewKeepAt);
function crewLoad(S) { const at = p => !p ? null : p[0] === "w" ? crewPiece(p[1]) : BLDS.find(t => !t.gone && t.x0 === p[0] && t.z0 === p[1]) || null;
  crewKeepAt = at(S.crewKeep);
  for (const b of BLDS) if (b.crewAtXZ !== undefined) { b.crewAt = at(b.crewAtXZ); delete b.crewAtXZ; } }

/* ===================== СТРОИТЕЛИ НА ПОЛЕ =====================
   Автор 09.12.2026: «И сделаем, что видно, что работяги идут и стучат молотком по зданию». Люди бригады выходят от своей
   плотницкой (бригада крепости — от крепости), идут по земле обоза (folkPath, как жители), встают вокруг стройки лицом к ней
   и стучат молотками; стройка встала — уходят назад, и плотники снова ходят как жители (sim/folk.js). Видны и ночью, пока стройка
   идёт. Удар — в конце такта руки (CREW_HIT.rate тактов в секунду, шейдер жителей); вблизи — стук (repair), с него летит щепа.
   Кубики стройки падают, пока стройка движется, — то есть пока у неё бригада (render/buildings.js); молоток в звуках блоков
   там же убран, когда стучат рабочие. Числа — ПРЕДЛОЖЕНО. */
const CREW_HIT = { rate: 1.25, walk: 1.4, gap: 0.12 };
// бригада (крепость "keep" или плотницкая) → люди на поле
const CREW_MEN = new Map();
let crewKnock = 0;
// плотники этой плотницкой сейчас на поле
const crewOut = b => { const m = CREW_MEN.get(b); return !!m && m.length > 0; };
// сколько людей стучит у стройки b
const crewMenAt = b => { let n = 0; for (const men of CREW_MEN.values()) for (const m of men) if (m.work && m.goal === b) n++; return n; };
/* место у стройки: клетка рядом со стенами, по золотому углу от середины — люди встают вразброс, не в кучу */
function crewSlot(site, k) { if (isPiece(site)) return wallSlot(site, k);
  const cells = besideOf(site, cartOk), cx = site.x0 + site.size / 2, cz = site.z0 + site.size / 2;
  if (!cells.length) return -1;
  const a = k * 2.39996, ux = Math.sin(a), uz = Math.cos(a);
  let best = cells[0], bd = -Infinity;
  for (const c of cells) { const dx = c % GW + 0.5 - cx, dz = ((c / GW) | 0) + 0.5 - cz, d = (dx * ux + dz * uz) / (Math.hypot(dx, dz) || 1); if (d > bd) { bd = d; best = c; } }
  return best; }
/* место у куска стены: вдоль куска вразброс (доля k · 0,618), рядом с его клеткой, на стороне ближе к крепости */
function wallSlot(P, k) { const live = P.cells.filter(c => c >= 0); if (!live.length) return -1;
  const j0 = Math.floor(((k * 0.618034) % 1) * live.length);
  for (let d = 0; d < live.length; d++) { const c = live[(j0 + d) % live.length]; let best = -1, bd = Infinity;
    for (let q = 0; q < 4; q++) { const t = c + NBZ[q] * GW + NBX[q]; if (BID[t] || !cartOk(t) || PPIECE[t]) continue;
      const dd = (t % GW - CX) ** 2 + (((t / GW) | 0) - CZ) ** 2; if (dd < bd) { bd = dd; best = t; } }
    if (best >= 0) return best; }
  return -1; }
function crewMenTick(real) {
  if (!run) { CREW_MEN.clear(); return; }
  const crews = crewList(), go = paused ? 0 : real * speed * FOLK.walk * CREW_HIT.walk, T = FOLK_T.value, far = dist * Math.sin(pitch) > FOLK_FAR, live = new Set();
  let budget = 4;
  for (const c of crews) { live.add(c.id); let men = CREW_MEN.get(c.id);
    if (!men) { if (!c.at) continue; men = []; CREW_MEN.set(c.id, men); }
    // людей столько, сколько в бригаде; новые выходят из дверей своей плотницкой или крепости
    while (c.at && men.length < c.men) { const i = men.length, k = (c.id === "keep" ? 0 : 7 + BLDS.indexOf(c.id) * 5) + i;
      men.push({ k, ph: hash(k, 3, 57), woman: hash(k, 6, 57) < 0.35, cell: folkDoor(c.base, folkCenter(c.at)), goal: null, path: null, p: 0, work: false, cyc: -1 }); }
    if (men.length > c.men) men.length = c.men;
    const goal = c.at || c.base;
    for (let j = men.length - 1; j >= 0; j--) { const m = men[j];
      if (m.goal !== goal && budget > 0) { budget--;
        // к стройке — на своё место у стен, домой — к двери
        const to = c.at ? crewSlot(c.at, m.k) : folkDoor(c.base, folkCenter(m.goal && m.goal !== "keep" ? m.goal : c.base));
        m.goal = goal; m.work = false; m.path = to >= 0 ? folkPath(m.cell, to) : null; m.p = 0;
        if (!m.path || m.path.length < 2) { m.path = null; if (to >= 0) m.cell = to; } }
      if (m.goal !== goal) continue;
      if (m.path) { m.p += go;
        if (m.p >= m.path.length - 1) { m.cell = m.path[m.path.length - 1]; m.path = null; } }
      // дошёл до дома — ушёл внутрь
      if (!m.path && !c.at) { men.splice(j, 1); continue; }
      m.work = !m.path && !!c.at; }
    if (!men.length && !c.at) CREW_MEN.delete(c.id); }
  for (const id of CREW_MEN.keys()) if (!live.has(id)) CREW_MEN.delete(id);
  // рисуем; удар молотка вблизи — стук и щепа
  for (const [id, men] of CREW_MEN) { const col = FOLK_COL.carp;
    for (const m of men) { let x, z, ang, amp = paused ? 0 : 0.55;
      if (m.path) { const i = Math.min(m.path.length - 2, Math.floor(m.p)), f = m.p - i, c0 = m.path[i], c1 = m.path[i + 1], dx = c1 % GW - c0 % GW, dz = ((c1 / GW) | 0) - ((c0 / GW) | 0);
        x = c0 % GW + dx * f + 0.5; z = ((c0 / GW) | 0) + dz * f + 0.5; ang = Math.atan2(dx, dz);
        // шаги строителей — тоже в тропы (sim/paths.js)
        if (go > 0) pathWalk(m, x, z, dx, dz); }
      else { const s = m.goal && m.goal !== "keep" ? m.goal : null; x = m.cell % GW + 0.5; z = ((m.cell / GW) | 0) + 0.5;
        if (!s || !m.work) continue;
        let cx = s.x0 + s.size / 2, cz = s.z0 + s.size / 2;
        // кусок стены — лицом к ближней его клетке
        if (isPiece(s)) { let bd = Infinity; for (const c of s.cells) if (c >= 0) { const qx = c % GW + 0.5, qz = ((c / GW) | 0) + 0.5, d = (qx - x) ** 2 + (qz - z) ** 2; if (d < bd) { bd = d; cx = qx; cz = qz; } } }
        const l = Math.hypot(cx - x, cz - z) || 1;
        // вплотную к стене, лицом к ней
        x += (cx - x) / l * (isPiece(s) ? 0.3 : 0.5); z += (cz - z) / l * (isPiece(s) ? 0.3 : 0.5); ang = Math.atan2(cx - x, cz - z); amp = -1;
        const cyc = Math.floor(T * CREW_HIT.rate + m.ph);
        if (cyc !== m.cyc) { const hit = m.cyc >= 0 && !paused; m.cyc = cyc;
          if (hit && dist < RISE_HEAR.dist && Math.hypot(cx - tx, cz - tz) < dist * 0.6) {
            const hx = x + Math.sin(ang) * 1.1, hz = z + Math.cos(ang) * 1.1;
            if (!reduce) for (let q = 0; q < 2; q++) debris(hx, 1.2, hz, (Math.random() - 0.5) * 4, 3 + Math.random() * 3, (Math.random() - 0.5) * 4, 0.22, 0.5, L3(196, 160, 110));
            if (time > crewKnock) { crewKnock = time + CREW_HIT.gap + Math.random() * 0.1;
              SND.play("repair", { at: [cx, cz], rate: 0.9 + Math.random() * 0.35, vol: -6 - 18 * clamp((dist - RISE_HEAR.full) / (RISE_HEAR.dist - RISE_HEAR.full), 0, 1) }); } } } }
      if (x < VIEW.x0 || x > VIEW.x1 || z < VIEW.z0 || z > VIEW.z1) continue;
      if (far) { FL.put(x, 0, z, 1.2, 3.2, 1.2, ...L3(col[0], col[1], col[2])); continue; }
      folkDraw(x, z, ang, col, m.ph, amp, "carp", m.woman); } } }

/* ===================== СТЕНЫ БРИГАДОЙ =====================
   Автор 09.12.2026: «Стены и частоколы давай тоже бригадой. Но, пусть они кусками сразу строят, а не каждую стену отдельно».
   Из предложенных вариантов он выбрал (09.12.2026): «1. Давай А. Чтобы недостроенное тоже считалось стеной, но, слабее и меньше
   по высоте»; время — «Да, думаю, такое время строительство нормально»; «3. Да, вариант А»; улучшение, «Выше» и ворота — бригадой
   («4. Да, подходит»); «5. Давай по мере стройки. Вариант Б. Игрок планирует стену и она строится. Это лучше, чем ждать, пока
   ресурсы появятся»; «6. Да, очередь по тому, как игрок их расставил».
   Как устроено:
   - штрих стены, ворот, «Улучшить» и «Выше» не ставит клетки, а размечает куски по WALLB.piece клеток подряд вдоль штриха; кусок —
     стройка в общей очереди с постройками (run.wq, номер rq). До начала — колышки на земле, тварей не держит;
   - бригада взялась — клетки куска сразу становятся стеной, но низкой и слабой: высота и прочность — доля f = f0 + (1 − f0) · ход
     (PRISE); растут с ходом. Низкую стену орда и перелезает легче (wallFace, sim/climb.js);
   - платится по ходу: каждый шаг — доля цены куска (pay, дробный долг — piece.owe). Не хватает — кусок ждёт (значок ресурса
     с красной меткой), бригада уходит на другие стройки и вернётся, когда на складе наберётся на WALLB.resume куска;
   - «Улучшить»: клетки держат прежнюю ступень, пока кусок не встанет; «Выше»: подъём и нарастание внутрь (thickenIn) — в конце
     куска, нарастание платится тогда же, как раньше; снос и починка построек — сразу, без бригады.
   Числа — ПРЕДЛОЖЕНО (09.12.2026), время автор принял: клеток в час одной бригадой (100 %) — частокол 100, грубый камень 60,
   тёсаный 40, окованная 30; ворота 60; «Выше» — 40 за уровень; бригада крепости — вдвое дольше. */
const WALLB = { piece: 50, perH: [0, 100, 60, 40, 30], gate: 60, raise: 40, f0: 0.15, resume: 0.1, quant: 0.05, repathMs: 1500 };
/* Путь орды, обозов и тени после куска — не сразу, а не чаще раза в WALLB.repathMs (зависание 09.12.2026: «Я купил дерево и
   снова всё зависло»): полный пересчёт — 140 мс на ПК, на телефоне в разы дольше, а куски начинаются и встают по нескольку в
   секунду — кадр на ×4 доходил до 0,8 с на ПК. Ночью — по кадрам (flowDirty → startJob), как пролом стены. */
let wallPathNeed = false, wallShadeNeed = false, wallPathAt = 0;
function wallRepath(shade) { wallPathNeed = true; if (shade) wallShadeNeed = true; }
function wallRepathTick() { if (!wallPathNeed) return;
  if (phase === "night") { wallPathNeed = false; flowDirty = true; return; }
  const now = performance.now(); if (now - wallPathAt < WALLB.repathMs) return;
  wallPathAt = now; wallPathNeed = false; computeFlow(false);
  if (wallShadeNeed) { wallShadeNeed = false; computeShadows(LIGHT.L); } }
// доля высоты и прочности недостроенной клетки стены (0 — клетка не строится); номер куска клетки (0 — не в куске)
const PRISE = new Float32Array(NC), PPIECE = new Int32Array(NC);
const wbF = p => WALLB.f0 + (1 - WALLB.f0) * Math.min(1, p);
const crewPiece = id => run && run.wq ? run.wq.find(P => P.id === id) || null : null;
// стройка — кусок стены (а не постройка)
const isPiece = s => !!(s && s.wall);
const WALL_RU = { wall: "стена", gate: "ворота", up: "улучшение стены", raise: "стена выше" };
const siteRu = s => isPiece(s) ? WALL_RU[s.kind] : SUP[s.kind].ru.toLowerCase();
/* разметить клетку c в кусок штриха st; o — что строить, cost — цена клетки, h — часы одной бригадой */
function wallPlan(st, c, kind, cost, h, o = {}) { const ps = st.pieces || (st.pieces = {}), q = run.wq || (run.wq = []);
  let P = ps[kind];
  /* кусок, что ещё рисуют, бригада не берёт (open): иначе свободная бригада начинала его под пальцем, и дорисованные после
     начала клетки не строились — стена вставала кусочками (баг 10.12.2026: «рядом с ним стена ставится поштучно, а не
     фундаментом»). Кусок закрывается, когда набрал WALLB.piece клеток или палец отпустили (wallClose в endStroke). */
  if (!P || P.cells.length >= WALLB.piece || P.f !== undefined) { if (P) P.open = false; run.wqN = (run.wqN || 0) + 1;
    P = ps[kind] = { id: run.wqN, wall: 1, kind, rq: crewNum(), cells: [], gate: [], to: [], tr: o.tr || 0, hh: o.hh || 0, wide: o.wide || 0,
      p: 0, h: 0, cost: { wood: 0, stone: 0, iron: 0 }, owe: null, lack: false, open: true, bx0: c % GW, bz0: (c / GW) | 0, bx1: c % GW, bz1: (c / GW) | 0, x0: c % GW, z0: (c / GW) | 0, size: 1 };
    q.push(P); st.pn = (st.pn || 0) + 1; }
  P.cells.push(c); P.gate.push(o.gate ? 1 : 0); P.to.push(o.to || 0); PPIECE[c] = P.id;
  for (const r of PAY_RES) P.cost[r] += cost[r] || 0;
  P.h += h;
  const x = c % GW, z = (c / GW) | 0;
  // рамка куска; x0, z0, size — квадрат вокруг её середины: середина — x0 + size / 2, как у постройки
  P.bx0 = Math.min(P.bx0, x); P.bz0 = Math.min(P.bz0, z); P.bx1 = Math.max(P.bx1, x); P.bz1 = Math.max(P.bz1, z);
  P.size = Math.max(P.bx1 - P.bx0, P.bz1 - P.bz0) + 1; P.x0 = (P.bx0 + P.bx1 + 1) / 2 - P.size / 2; P.z0 = (P.bz0 + P.bz1 + 1) / 2 - P.size / 2;
  st.put++; palDirty = true; }
// куски, что ещё строятся; ждущий без ресурсов возвращается в очередь, когда на складе хватит на WALLB.resume куска
function wallSites() { const out = [];
  for (const P of (run && run.wq) || []) { if (P.lack) { const k = Math.min(WALLB.resume, 1 - P.p);
      if (PAY_RES.every(r => getRes(r) >= Math.ceil((P.cost[r] || 0) * k + ((P.owe && P.owe[r]) || 0) - 1e-9))) P.lack = false; }
    if (!P.lack && !P.open) out.push(P); }
  return out; }
// палец отпустили — куски штриха можно строить
function wallClose(st) { if (st && st.pieces) for (const k in st.pieces) st.pieces[k].open = false; }
/* кусок начали: клетки — стеной, низкой и слабой (wall, gate); улучшение и подъём держат клетки как были до конца */
function wallStart(P) { const f = wbF(0);
  if (P.kind === "wall" || P.kind === "gate") { ensureZone();
    P.cells.forEach((c, i) => { if (c < 0) return;
      const was = PALHP[c] > 0 && PALT[c] === 0, gate = P.kind === "gate" || P.gate[i];
      if (P.kind === "wall" ? PALHP[c] > 0 || !okPal(c) : (PALT[c] === 1 && PALHP[c] > 0) || (!was && !okPal(c))) { PPIECE[c] = 0; P.cells[i] = -1; return; }
      if (FOR[c]) clearForest(c);
      if (!was) PALS.push(c);
      PALT[c] = gate ? 1 : 0; PTIER[c] = gate ? 0 : P.tr;
      if (P.kind === "wall") { PHL[c] = gate ? 0 : P.hh; PWIDE[c] = gate ? 0 : P.wide; }
      PALHP[c] = maxHp(c) * f; PRISE[c] = f; wallChanged(c); });
    palDirty = true; wallRepath(false); }
  P.f = f; }
// кусок растёт: прочность и высота клеток — за долей хода; перерисовка — шагами WALLB.quant, а не каждый кадр
function wallGrow(P) { const f = wbF(P.p), df = f - (P.f || f);
  if (P.kind === "wall" || P.kind === "gate") for (const c of P.cells) { if (c < 0 || !PRISE[c]) continue;
    if (PALHP[c] > 0) PALHP[c] = Math.min(maxHp(c) * f, PALHP[c] + maxHp(c) * df);
    PRISE[c] = f; }
  if (Math.floor(f / WALLB.quant) !== Math.floor((P.f || f) / WALLB.quant)) palDirty = true;
  P.f = f; }
function wallDone(P) { const st = { done: new Set(), put: 0 }, cx = P.x0 + P.size / 2, cz = P.z0 + P.size / 2;
  P.cells.forEach((c, i) => { if (c < 0) return; PPIECE[c] = 0;
    if (P.kind === "wall" || P.kind === "gate") { if (PRISE[c] && PALHP[c] > 0) PALHP[c] = Math.min(maxHp(c), PALHP[c] + maxHp(c) * (1 - (P.f || 1)));
      PRISE[c] = 0;
      if (P.kind === "wall" && P.hh && !P.gate[i] && PALHP[c] > 0) thickenIn(c, P.hh, st); }
    else if (P.kind === "up") { if (PALHP[c] > 0 && !PALT[c] && PTIER[c] < P.to[i]) { PTIER[c] = P.to[i]; PALHP[c] = TIERS[P.to[i]].hp; wallChanged(c); } }
    else if (P.kind === "raise") { if (PALHP[c] > 0 && !PALT[c] && PWIDE[c] && PTIER[c] >= 2 && PHL[c] < HEIGHT_M.length - 1) { PHL[c]++; thickenIn(c, PHL[c], st); } } });
  settle(P); settle(st);
  { const i = run.wq.indexOf(P); if (i >= 0) run.wq.splice(i, 1); }
  palDirty = true;
  wallRepath(true);
  SND.play(P.kind === "up" || P.kind === "raise" || P.tr >= 2 ? "wall_up_stone" : P.kind === "gate" ? "gate_put" : "wall_put", { at: [cx, cz] }); }
/* шаг кусков (из riseStep): ход — бригадами, плата — долей цены за шаг */
function wallStep(dt, crews) { wallRepathTick(); if (!run || !run.wq || !run.wq.length) return;
  for (const P of run.wq.slice()) { const k = crewK(P, crews); if (!k || P.lack) continue;
    const dp = Math.min(1 - P.p, dt / (HOUR_S * Math.max(1e-6, P.h)) * k), c = {};
    for (const r of PAY_RES) c[r] = (P.cost[r] || 0) * dp;
    if (!pay(P, c)) { P.lack = true; continue; }
    if (!P.p && P.f === undefined) wallStart(P);
    P.p += dp; wallGrow(P);
    if (P.p >= 1 - 1e-9) wallDone(P); } }
/* снос клетки из куска: неначатый — клетку снимают с разметки; начатый — дальше сносит обычный снос (возврат — по прочности),
   кусок теряет клетку; цена и время куска — по оставшимся клеткам. true — клетка была только разметкой. */
function wallUnplan(t) { const P = crewPiece(PPIECE[t]); PPIECE[t] = 0; if (!P) return false;
  const i = P.cells.indexOf(t); if (i < 0) return false;
  const live = P.cells.filter(c => c >= 0).length, k = live > 1 ? (live - 1) / live : 0, plan = !P.p && P.f === undefined;
  P.cells[i] = -1; PRISE[t] = 0; P.h *= k; for (const r of PAY_RES) P.cost[r] *= k;
  if (!k) { settle(P); const j = run.wq.indexOf(P); if (j >= 0) run.wq.splice(j, 1); }
  palDirty = true;
  return plan && (P.kind === "wall" || P.kind === "gate"); }
// стройка кусков после загрузки: номера клеток, доля высоты начатых (сами клетки стен — в сохранении стен)
function wallLoad() { PRISE.fill(0); PPIECE.fill(0);
  // штрих, сохранённый посреди рисования, — уже не рисуют
  for (const P of (run && run.wq) || []) P.open = false;
  for (const P of (run && run.wq) || []) for (const c of P.cells) if (c >= 0) { PPIECE[c] = P.id;
    if ((P.kind === "wall" || P.kind === "gate") && P.f !== undefined && PALHP[c] > 0) PRISE[c] = P.f; } }
// клеток в разметке (ещё не начатых) — для счёта стены в обучении демо (debug.js)
const wallPlanned = () => ((run && run.wq) || []).reduce((a, P) => a + (P.f === undefined && (P.kind === "wall" || P.kind === "gate") ? P.cells.filter(c => c >= 0).length : 0), 0);

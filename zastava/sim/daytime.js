"use strict";
/* День по часам: части дня, тренировки, еда героинь, «Дальше». */

/* «Дальше»: если в этой части у кого-то тренировка — сначала «Позаниматься?» (мини-игра с одной героиней за бонус), потом часть
   проходит. Игра — по делу: запас этера (сеть сосудов) — «На износ» / «Ведение потока», отработка (скорость сбора) — «Сбор на такт» /
   «Наполни узел» (design/stat_games.py), чередуются по дням. */
const prodOff = b => { const t = performance.now();
  if (b.offT && t - b.offT < 500) return b.off;   // не даёт ли сейчас — пересчёт раз в полсекунды (лес вокруг, путь обоза)
  b.offT = t;
  // столовая бледная — мяса на всех нет
  return b.off = SUP[b.kind].res ? !canHaul(b) : !bWorks(b) || (b.kind === "farm" && doorOf(b) < 0) || (b.kind === "canteen" && meat < SQUAD.length * FOOD.meatMage); };
/* Сколько даст на этом месте — подпись над постройкой, пока её несут из листа стройки или переносят (автор 03.12.2026:
   «сколько дерева в час будет добывать, чтобы игрок понимал, куда выгоднее ставить»). Обоз в час — один и тот же, место решает,
   сколько он проработает: лесопилка — сколько часов хватит леса в её круге; охотник — дичь от леса вокруг; скотный двор — пастбище. */
// войдёт ли в район — подписью в конце (08.12.2026)
function placeYield(kind, x0, z0, b0) { const S = SUP[kind];
  if (!S) return "";
  const note = distJoinNote(kind, x0, z0, b0), t = placeYield0(kind, x0, z0, b0);
  // в районе своё «леса нет» не в счёт — лес берётся по всей границе
  if (note && /^<b class="bad">/.test(t)) return note.slice(3);
  return t + note; }
function placeYield0(kind, x0, z0, b0) { const S = SUP[kind];
  const b = { ...(b0 || {}), kind, x0, z0, size: S.size, lv: b0 ? b0.lv : 1 }, y = 1 + ACAD.yield;
  const img = r => `<img src="${ICON[r]}" alt="">`;
  if (S.res) { const l = loadOf(b), base = `+${l}${img(S.res)}/ч · ночью +${l * NIGHT_K}`;
    if (S.hunt) return `${base} · дичь — лес вокруг ${Math.round(gameOf(b) * 100)} %`;   // мясо — от леса или пастбища вокруг
    if (kind === "pasture") return `${base} · пастбище ${Math.round(grazeOf(b) * 100)} %`;
    // рудник — тоже по скале в своём круге: на сколько часов хватит руды
    if (kind === "mine") { const r = rockNear(b); if (!r) return `<b class="bad">рудной жилы рядом нет — встанет без дела</b>`;
      const h = Math.floor(r / S.mine); return `${base} · <b class="${h < 24 ? "bad" : ""}">руды на ${h} ч</b>`; }
    if (kind === "quarry") { const r = rockNear(b); if (!r) return `<b class="bad">скал рядом нет — встанет без дела</b>`;
      const h = Math.floor(r / S.mine); return `${base} · <b class="${h < 24 ? "bad" : ""}">камня на ${h} ч</b>`; }   // запас — сколько часов
    // переработка: на что работает — сырьё со склада
    if (S.from) return `${base} · берёт ${S.rate}${img(S.from)} на 1${img(S.res)}`;
    if (kind !== "saw") return base;
    const f = forestNear(b); if (!f) return `<b class="bad">леса нет — встанет без дела</b>`;
    const h = Math.floor(f / S.fell), d = Math.round(sawDensity(b) * 100);
    return `${base} · лес ${d} % · <b class="${h < 24 ? "bad" : ""}">на ${h} ч</b>`; }   // густота решает обоз, запас — сколько часов
  return ""; }
function placeInfo() { const it = drag && drag.on && drag.nx != null ? { k: drag.k, nx: drag.nx, nz: drag.nz, err: drag.err, o: drag }
    : grab ? { k: grab.b.kind, nx: grab.nx, nz: grab.nz, err: grab.err, o: grab, b: grab.b } : null;
  if (!it || !VOXM[it.k]) return null; const key = it.nx + "," + it.nz;
  if (it.o.ylKey !== key) { it.o.ylKey = key; it.o.yl = placeYield(it.k, it.nx, it.nz, it.b); }   // считаем, только когда сдвинули на клетку
  if (!it.o.yl) return null; const B = SUP[it.k].size;
  return { x: it.nx + B / 2, z: it.nz + B / 2, y: vTop(VOXM[it.k]) + 5, html: it.o.yl, err: !!it.err }; }
// столовая — вилка и нож (автор 04.12.2026: «в меню — здание, днём над зданием — вилка с ножом»)   // что даёт постройка — значок над ней днём
const PROD_ICON = { saw: "wood", quarry: "stone", farm: "food", hunt: "meat", pasture: "meat", shrine: "vial", trophy: "skull", canteen: "fork",
  hops: "hops", vine: "grape", brewery: "beer", winery: "wine", herb: "herbs", mine: "ore", coaler: "coal" };   // смоляная яма смолу больше не варит (09.12.2026) — без значка
/* Мини-игры к делам (автор 11.12.2026: «мини-игры добавить к тем 2 занятиям, чтобы однообразно не было… давай все варианты
   попробуем»): к двум прежним на дело — по четыре новых (prototypes/mg-new/). Какая сегодня — по кругу списка со сдвигом по
   дню, части дня и героине: у одной героини день ото дня игра меняется, у двух в один час — разные. */
// «Капли этера» и «Круг под натиском» сняты (автор 11.12.2026: «Капли Этера убрать. Они скучные… Круг под натиском давай тоже уберём»)
const MG_FOR = { train: ["На износ", "Ведение потока", "Новое русло", "Почки сети", "Две ладони"],
  drill: ["Сбор на такт", "Наполни узел", "Начерти круг", "Связка узлов", "Знаки по местам"] };
// шаг по дням — длина списка минус один: взаимно прост с длиной, за столько дней героиня пройдёт все игры дела
const mgPick = (act, p, i = 0) => { const L = MG_FOR[act]; return L ? L[((run.night || 0) * (L.length - 1) + p + i) % L.length] : ""; };
/* «Дальше» (автор 04.12.2026): часы снизу выезжают в середину, стрелки быстро бегут, добыча части считается под ними; потом —
   «Позаниматься?» с героинями, у кого в этой части тренировка (выбранная в «Делах» «с вами» — первой). Время и добыча идут
   сразу (pass), дела магов, еда и итог — после ответа (settlePart), как и раньше: сначала дело, потом еда. */
let lapsing = false;
function nextPart() { if (lapsing || phase !== "day" || run.plan.done >= DAY_PART_H.length) return; const p = run.plan.done;
  const cands = mages.map((m, i) => ({ i, name: m.name, col: m.col, act: run.plan.plan[i][p] }))
    .filter(c => !run.plan.sleep[c.i] && c.act !== "rest" && mages[c.i].E + 1e-6 >= COST * mages[c.i].max && (run.heroes[c.i].mood ?? 60) >= MOOD.refuse).map(   /* нет этера на тренировку — играть не с кем (COST, 03.12.2026) */c => ({ ...c, game: mgPick(c.act, p, c.i) }));
  const wm = run.plan.withMe && run.plan.withMe[p], planned = cands.find(c => c.i === wm);   // в «Делах» выбрано «… с вами» — первой в вопросе
  if (planned) cands.sort((a, b) => (b === planned) - (a === planned));
  let got = [];
  lapsing = true; SND.play("day_next");   // песочные часы перевернули
  UI.lapse({ part: p, hrs: DAY_PART_H[p], cands, planned: planned ? planned.i : null,
    pass: () => { got = partHaul(DAY_PART_H[p]); run.plan.done = p + 1; lightTo(daySky(p + 1, run.night));
      if (terrainDirty) { buildTerrain(run.seed); terrainDirty = false; }
      got.forEach(([b, g], j) => UI.floatAt(b.x0 + b.size / 2, b.z0 + b.size / 2, plusHtml(g, SUP[b.kind].res), j * 140)); resSnd(got);
      updateHud(); return gotSum(got); },
    done: (who, mul) => { lapsing = false; settlePart(p, got, false, who, mul); } }); }
const gotSum = got => { const sum = Object.fromEntries(RES4.map(r => [r, 0])); for (const [b, g] of got) sum[SUP[b.kind].res] += g; return sum; };
// «дерево +12, пиво +3» — что привезли за часть дня, для строки итога
const gotLine = sum => RES4.filter(r => sum[r]).map(r => `${RES_RU[r].toLowerCase()} +${sum[r]}`).join(", ");
// «+N» над постройками — не больше 4 звуков подряд
const resSnd = got => got.slice(0, 4).forEach(([b], j) => setTimeout(() => SND.play("res_" + SUP[b.kind].res, { at: [b.x0 + b.size / 2, b.z0 + b.size / 2] }), j * 140));
function skipPart(silent, who = -1, mul = 1) { if (phase !== "day" || run.plan.done >= DAY_PART_H.length) return;
  const p = run.plan.done, got = partHaul(DAY_PART_H[p]);
  run.plan.done = p + 1;
  if (!silent) lightTo(daySky(p + 1, run.night));   // свет и тени — под новую часть дня (молча — «К бою» доигрывает день, следом ночь)
  if (terrainDirty) { buildTerrain(run.seed); terrainDirty = false; }   // лесопилки свели лес
  if (!silent) { SND.play("day_next");
    resSnd(got);
    got.forEach(([b, g], j) => UI.floatAt(b.x0 + b.size / 2, b.z0 + b.size / 2, plusHtml(g, SUP[b.kind].res), j * 140)); }
  settlePart(p, got, silent, who, mul); }
function settlePart(p, got, silent, who = -1, mul = 1) {
  // дело отрезка — в силе; с кем играли — ×итог игры
  // оберег из лавки Академии — настроение не ниже 30 (metaMoodFloor, sim/meta.js)
  mages.forEach((m, i) => { applySlot(run.heroes[i], run.plan.plan[i][p], m, CS[SQUAD[i][1]].G, m.kW0, i === who ? mul : 1, i === who); metaMoodFloor(i, run.heroes[i]); });   /* с кем играли — и «занятие вместе» для настроения */
  if (who >= 0 && !silent) { const m = mages[who]; UI.floatAt(CX + 0.5, CZ + 0.5, `${m.name} ×${String(mul).replace(".", ",")}`, 0); }
  const ml = meal(p);   // завтрак, обед, ужин — по части дня (03.12.2026)
  // удар в котёл: 1, 2, 3 раза; пусто — глухо
  if (!silent) { setTimeout(() => SND.play(ml.hungryM.length || ml.hungry.length ? "meal_empty" : "meal", { v: p }), 700);
    if (p === 2 && run.meatAll) setTimeout(() => SND.play("meal_tasty"), 2100); }
  if (!silent) { const sum = gotSum(got);
    // кто ничего не дал и почему
    const idle = BLDS.filter(b => !b.gone && SUP[b.kind].res && !got.some(([q]) => q === b)).map(b => `${SUP[b.kind].ru.toLowerCase()} — ${whyNone(b) || "ничего"}`);
    const lesson = who >= 0 ? ` ${mages[who].name}: ${run.plan.plan[who][p] === "train" ? "запас этера" : "отработка"} ×${String(mul).replace(".", ",")}.` : "";
    const meals = ` ${["Завтрак", "Обед", "Ужин"][p]}: съели ${ml.ate} пшеницы${ml.ateM ? ` и ${ml.ateM} мяса` : ""}${ml.raw ? " (мясо есть, но готовить негде — нужна столовая)" : ""}${ml.hungryM.length ? ` — <b>не хватило магам:</b> ${ml.hungryM.join(", ")} (запас этера на ночь −10 % за еду)` : ""}${ml.hungry.length ? ` — <b>не хватило гарнизонам:</b> ${ml.hungry.join(", ")} (голодная ночь — всё ×0,7, вторая подряд — не выйдут)` : ""}.`;
    hint(`${["Утро прошло", "День прошёл", "Вечер прошёл"][p]}${gotLine(sum) ? `: ${gotLine(sum)}` : ""}.${meals}${lesson}${idle.length ? ` Без добычи: ${idle.join("; ")}.` : ""}${run.plan.done >= DAY_PART_H.length ? " Вечер позади — внизу «К бою»." : ""}`); }
  renderTools(); updateHud(); }
/* ===================== ДЕНЬ ИДЁТ САМ =====================
   Решено автором 04.12.2026 («день идёт, ведь часы есть… указать персонажам, что сейчас качайся, а сейчас спи… пока день идёт,
   можно поменять поручение»; «1 раз заняться с персонажем — на целый день даёт прирост»), собрано 05.12.2026. Игровой час —
   HOUR_S секунд (на ×1; пауза и ×2/×4 — кнопкой времени у часов), день — DAY_H часов с 6:00. Каждый час: обоз от каждой
   постройки (днём тварей нет — доходят все), дело героини — долей своей части (1/4 или 1/5: за часть — как прежний отрезок),
   в конце части — завтрак, обед или ужин и итог части. Дело части можно сменить в «Делах» на ходу — действует со следующего
   часа. Перед первым часом тренировки героини — «Позаниматься?» (раз в день на героиню; выбрано «с вами» — игра сразу):
   итог игры — множитель на все её тренировки дня, ×1 … ×2; пока открыт вопрос или игра — часы стоят. Конец вечера — ночь.
   Расписание по часам в данных — по частям (утро, день, вечер); почасовой редактор — следующим шагом. Числа — ПРЕДЛОЖЕНО. */
// час — 16 с на ×1 (было 8; автор 06.12.2026: «длительность суток в 2 раза — слишком быстро третья ночь пришла»)
const HOUR_S = 16, DAY_T0 = 6, PART_END = DAY_PART_H.map((h, k) => DAY_PART_H.slice(0, k + 1).reduce((a, b) => a + b, 0));
const partOfHour = h => PART_END.findIndex(e => h < e);
let dayClock = 0, partGot = [], nightSoon = false;   // dayClock — дробная часть текущего часа (0–1)
const dayHour = () => (run && run.plan ? (run.plan.hours || 0) + dayClock : 0);   // часов дня прошло — для стрелок
function dayTick(dt) { const d = run.plan;
  if (!d || lapsing || UI.busy() || (window.zastava && window.zastava.timeHeld && window.zastava.timeHeld())) return;
  /* день уже весь (сейв «перед ночью» хранит 20:00 — продолжили его): ночь наступает сама, иначе часы стояли намертво
     (автор 08.12.2026: «солдаты двигаются, но часы на месте стоят») */
  if ((d.hours || 0) >= DAY_H) { if (!nightSoon) { nightSoon = true; setTimeout(() => { nightSoon = false; if (phase === "day" && !UI.busy()) toNight(); }, 600); } return; }
  if (askTrain()) return;   // спросили «Позаниматься?» — часы стоят до ответа
  dayClock += dt / HOUR_S; if (dayClock < 1) return; dayClock = 0; hourTick(false);
  if (d.hours >= DAY_H) setTimeout(() => { if (phase === "day" && !UI.busy()) { hint("<b>Смеркается</b> — орда выходит из леса.");
      toNight(); } }, 600); }
/* Перед часом: у кого он тренировочный и сегодня ещё не спрашивали — «Позаниматься?». Выбрано «с вами» — игра сразу. */
function askTrain() { const d = run.plan, h = d.hours || 0, p = partOfHour(h); if (p < 0) return false;
  const cands = mages.map((m, i) => ({ i, name: m.name, col: m.col, act: d.plan[i][p] }))
    .filter(c => !d.asked[c.i] && !d.sleep[c.i] && c.act !== "rest" && mages[c.i].E + 1e-6 >= COST / DAY_PART_H[p] * mages[c.i].max && (run.heroes[c.i].mood ?? 60) >= MOOD.refuse)
    .map(c => ({ ...c, game: mgPick(c.act, p, c.i) }));
  if (!cands.length) return false;
  cands.forEach(c => { d.asked[c.i] = true; });
  const done = (who, mul) => { if (who < 0) return; d.mul[who] = mul; d.played[who] = true; withYou(run.heroes[who]);
    UI.floatAt(CX + 0.5, CZ + 0.5, `${mages[who].name} ×${String(mul).replace(".", ",")}`, 0);
    hint(`<b>${mages[who].name}</b>: тренировки сегодня ×${String(mul).replace(".", ",")}.`); renderTools(); };
  const wm = d.withMe && d.withMe[p], planned = cands.find(c => c.i === wm);
  if (planned) UI.trainWith(planned, done); else UI.trainAsk(cands, `${String(DAY_T0 + h).padStart(2, "0")}:00`, done);
  return true; }
/* Прошёл час: обозы, дела героинь долей части, в конце части — еда и итог. silent — «К бою» доигрывает день без шума. */
function hourTick(silent) { const d = run.plan, h = d.hours || 0; if (h >= DAY_H) return; const p = partOfHour(h);
  const got = partHaul(1);
  { const cap = popCap();
    const mk = (BLDS.some(o => o.kind === "market" && !o.gone && bWorks(o)) ? COIN.market.settlers : 0)   // рынок и таверна манят переселенцев
      + (BLDS.some(o => !o.gone && tavernOpen(o)) ? COIN.tavern.settlers : 0);   // таверна — только открытая, с пивом (sim/coins.js)
    // зимой без дров (run.cold) переселенцы не идут, как и к голодным
    if (!run.popHungry && !(run.cold && winterOn()) && wheat > 0 && run.pop < cap) { const k = Math.min(POP.perHour + mk, cap - run.pop);
      run.pop += k;
      staffAll();   // переселенцы — пока есть места и пшеница
      if (!silent) UI.floatAt(CX + 0.5, CZ + 0.5, `+${k} житель`, 0); } }
  mages.forEach((m, i) => { applyHour(run.heroes[i], d.sleep[i] ? "rest" : d.plan[i][p], m, CS[SQUAD[i][1]].G, m.kW0, d.mul[i] || 1, 1 / DAY_PART_H[p]); metaMoodFloor(i, run.heroes[i]); });
  etherHour();   // этер сам по часу (sim/mages.js)
  coinHour();   // полигон: опыт отрядам
  d.hours = h + 1; dayClock = 0; partGot = partGot.concat(got);
  if (!silent) { got.forEach(([b, g], j) => UI.floatAt(b.x0 + b.size / 2, b.z0 + b.size / 2, plusHtml(g, SUP[b.kind].res), j * 90));
    SND.play("day_hour") || SND.play("clock_close"); }   // тик часов каждый час (автор 05.12.2026); пока нет своего day_hour — щелчок часов
  if (d.hours === PART_END[p]) {   // часть дня прошла — еда и итог, свет под новую часть
    const all = partGot; partGot = []; d.done = p + 1;
    if (!silent) lightTo(daySky(p + 1, run.night));
    if (terrainDirty) { buildTerrain(run.seed); terrainDirty = false; }   // лесопилки свели лес
    if (!silent) { SND.play("day_next"); resSnd(all); }
    settleMeal(p, all, silent); }
  else if (!silent) { updateHud(); UI.renderClock(); }
  if (!silent) saveRun(); }   // сохранение — каждый час дня
function settleMeal(p, got, silent) {   // еда части и итог (то же, что было в settlePart, без дел — их исполняют часы)
  const ml = meal(p), coins = p === 2 ? coinSupper() : "";   // за ужином — налог, жалованье, полигон (sim/coins.js)
  // зима: сколько дерева ушло на тепло за эту часть дня (и за ночь — в итоге утра)
  // уголь от углежога (11.12.2026) — отдельно: сколько его ушло на тепло вместо дров
  const heat = winterOn() ? ` Зима: на тепло ушло ${fmt(run.heatDay || 0)} дерева${run.heatDayC ? ` и ${fmt(run.heatDayC)} угля` : ""}${run.cold ? " — <b class=\"bad\">дров нет, жители мёрзнут: обозы ×" + String(WINTER.coldK).replace(".", ",") + ", переселенцы не идут</b>" : ""}.` : ""; run.heatDay = 0; run.heatDayC = 0;
  if (!silent) { setTimeout(() => SND.play(ml.hungryM.length || ml.hungry.length ? "meal_empty" : "meal", { v: p }), 700);
    if (p === 2 && run.meatAll) setTimeout(() => SND.play("meal_tasty"), 2100);
    const sum = gotSum(got);
    const meals = ` ${["Завтрак", "Обед", "Ужин"][p]}: съели ${ml.ate} пшеницы${ml.ateM ? ` и ${ml.ateM} мяса` : ""}${ml.raw ? " (мясо есть, но готовить негде — нужна столовая)" : ""}${ml.hungryM.length ? ` — <b>не хватило магам:</b> ${ml.hungryM.join(", ")} (запас этера на ночь −10 % за еду)` : ""}${ml.hungry.length ? ` — <b>не хватило гарнизонам:</b> ${ml.hungry.join(", ")} (голодная ночь — всё ×0,7, вторая подряд — не выйдут)` : ""}.`;
    hint(`${["Утро прошло", "День прошёл", "Вечер прошёл"][p]}${gotLine(sum) ? `: ${gotLine(sum)}` : ""}.${meals}${coins ? ` ${coins[0].toUpperCase() + coins.slice(1)}.` : ""}${heat}`); }
  renderTools(); updateHud(); }

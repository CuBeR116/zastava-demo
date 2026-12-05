"use strict";
/* Ночь: начало (волна или стаи), переход в ночь, конец ночи и награды. */

function startNight() {
  const k = run.night, seed = run.seed + k * 7919;
  for (const c of fireList) { FIRE[c] = 0; BURNT[c] = 1; } fireList = []; newFire = [];   // к утру всё догорело
  for (const c of heapL) { HEAP[c] = 0; INHEAP[c] = 0; } heapL = []; climbed = 0;   // кучи у стен — к утру убраны
  if (terrainDirty) { buildTerrain(run.seed); terrainDirty = false; }   // лес, сведённый лесопилками за ночь
  zoneDirty = true;   // за ночь аванпост могли разбить
  for (const b of BLDS) if (b.kind === "tar") { b.used = false; b.fireT = 0; }   // смолу заливают утром
  for (const b of BLDS) if (SUP[b.kind].men) { b.gmax = gMax(b); b.ghp = b.gmax; }   // утром гарнизоны полные
  job = null;
  jobAgain = false;
  computeFlow(false);
  computeBig();
  carts = [];
  if (LIGHT.L) computeShadows(LIGHT.L);   // за ночь стены побились — тени заново
  for (const b of BLDS) Object.assign(b, { lastGot: b.sent ? b.got : b.lastGot, dayGot: 0, sent: 0, t: 0, got: 0, lost: 0, cut: false, idle: false, down: 0, cd: 0, ruinS: false });
  food();   // ruinS — звук обвала уже был; lastGot — довезено прошлой ночью (для «от … до» в шапке)
  { const w = waveOf(k); run.packs = [];
    if (w >= 0) { sides = pickSides(w, seed); SPAWN = spawnCells(); }
    else { sides = []; SPAWN = [];   // тихая ночь — стаи из ближних логов
      // стаи — только из логов, до которых есть путь: лес тварям не путь (прорубили к логову дорогу — жди оттуда)
      const near = run.sectors.map((q, s) => ({ q, s })).filter(o => o.s && !o.q.cleared && o.q.left > 0 && reachable(SECS[o.s].z * GW + SECS[o.s].x))
        .sort((a, b) => SECS[a.s].d - SECS[b.s].d).slice(0, PACK.near);
      for (const { q, s } of near) { const m = Math.max(1, Math.round(q.left * PACK.k)); run.packs.push({ s, m }); const L = SECS[s];
        for (let dz = -8; dz <= 8; dz++) for (let dx = -8; dx <= 8; dx++) { const c = (L.z + dz) * GW + L.x + dx;
          if (c >= 0 && c < NC && PASS[c] && !FOR[c] && SEC[c] === s && reachable(c)) SPAWN.push(c); } } } }
  N = waveOf(k) >= 0 ? NIGHTS[waveOf(k)] : run.packs.reduce((a, p) => a + p.m, 0);
  n = 0;
  pending = N;
  spawnAcc = 0;
  const SL = sleepTotal();   // днём в массивах — спящие логова (SL), ночью — орда
  X = new Float64Array(N + SL);
  Z = new Float64Array(N + SL);
  HP = new Float32Array(N + SL);
  SPD = new Float32Array(N + SL);
  KIND = new Uint8Array(N + SL);
  BRN = new Float32Array(N + SL);
  SRC = new Uint8Array(N + SL);
  ROT = new Float32Array(N + SL).fill(NaN);
  SECI = new Int16Array(N + SL).fill(-1);
  expos = []; placeSleepers();
  /* этер не восполняется сам к ночи (дела из td-noch, 02.12.2026): что осталось с ночи — на утро, вернёт только отдых днём;
     запас растёт от тренировок «запас этера», сбор — от «отработки» (./zastava-day.js) */
  mages = SQUAD.map(([name, id, col], i) => { const c = CS[id], h = run.heroes[i], max = (c.ml + h.ml) * c.G, E = h.E == null ? max : Math.min(max, h.E);
    return { name, col, rank: id, ml0: c.ml, E, max, kW0: c.flow * c.G, kW: c.flow * c.G * (1 + DRILL_K * h.drill), x: CX + 0.5 + SPOTS[i][0], z: CZ + 0.5 + SPOTS[i][1], y: KEEP.h + 7, busy: 0, dur: 0, job: null, obj: mageObj[i], off: false }; });
  for (const o of mageObj) if (o) o.visible = true;   // проспавшие ночь — снова на крепости
  ward = { E: run.wardE, max: run.wardE, kW: WARD.kW, x: CX + 0.5 + SPOTS[3][0], z: CZ + 0.5 + SPOTS[3][1], y: KEEP.h + 3, busy: 0, dur: 0, job: null };
  addRes("wood", run.wood);
  addRes("stone", run.stone);
  lostFull.wood = lostFull.stone = lostFull.food = lostFull.meat = 0;
  palDirty = true;
  shots = [];
  booms = [];
  dn = 0;
  tool = null;
  stroke = null;   // утром рука пуста — палец двигает поле (кнопки «камера» больше нет, 03.12.2026)
  trophyYards = BLDS.filter(b => b.kind === "trophy" && !b.gone && bWorks(b)); for (const b of trophyYards) b.night = b.tro || 0;
  run.meatMeals = 0;
  run.meatAll = false;
  // еда — три раза в день, по частям (meal); вкусный стол — к ночи этер +10 %, без пшеницы — запас этера меньше (toNight)
  run.heroes.forEach(h => { h.missToday = 0; });
  keepHP = keepMax(); atKeep = 0; kills = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0]; guardAcc = 0; spent = 0; time = 0;
  phase = "day"; dayLeft = DAY_S; sel = 0; paused = false; $("over").classList.remove("on"); lightTo(daySky(0, k), !LIGHT.cur);
  fitCam(); SQ.reset();   // утром отряды — у своих зданий
  run.plan = freshPlan(run.heroes, run.plan); dayClock = 0; partGot = []; UI.morning();   // дела магов на день: по умолчанию — отдых; без сил — спит весь день
  SND.night(false); SND.stopLoops(1); SA.reset();   // звук: ночь стихла; часы и колокол заставки дня — в zastava-ui.js (dayIntro), под стрелки
  renderTools(); renderSquad(); hintDay(); updateHud();
}
function toNight() { if (phase !== "day") return; if (bigDirty) computeBig();
  while ((run.plan.hours || 0) < DAY_H) hourTick(true);
  saveRun();   // вечер — сохранён: закрыли посреди ночи — ночь заново отсюда
  run.popStart = run.pop; run.popLost = {};   // итог ночи — сколько жителей уцелело
  saveSleepers(); closeSector();   // логова — назад в сектора, массивы — орде
  for (const p of run.packs || []) { const q = run.sectors[p.s];
    q.left = Math.max(0, q.left - p.m);
    if (!q.left) q.cleared = true; }   // стаи вышли из логов   // «К бою» доигрывает остаток дня по часам: обозы, дела магов, еда
  for (const b of BLDS) { if (b.gone || !SUP[b.kind].eats || b.fed === true) continue;
    const e = SUP[b.kind].eats;
    if (wheat >= e) { wheat -= e; b.fed = true; } }   // поздний ужин: построенные после ужина и голодные — если пшеница есть
  // голодных ночей подряд: вторая — не выходит
  for (const b of BLDS) if (!b.gone && SUP[b.kind].eats) { b.hn = b.fed === false ? (b.hn || 0) + 1 : 0;
    if (SUP[b.kind].men && b.hn === 1) { b.gmax = gMax(b) * HUNGER_K;
      b.ghp = Math.min(b.ghp, b.gmax); } }   // и здоровье бойцов ×0,7 (автор 03.12.2026); утром — снова полные
  /* Голодный маг (автор 03.12.2026: «у магов макс запас этера будет резаться, если не покормили»): за каждую еду дня без
     пшеницы — запас этера на ночь ×(1 − MAGE_HUNGER), до −30 % за день без еды; что сверх запаса — уходит. Утром запас
     снова от сети сосудов (как вкусный стол ×1,1 — только на ночь). Числа — ПРЕДЛОЖЕНО. */
  const hungryMages = [];
  mages.forEach((m, i) => { const miss = run.heroes[i].missToday || 0; if (!miss) return; const k = 1 - MAGE_HUNGER * miss;
    m.max *= k; m.E = Math.min(m.E, m.max); hungryMages.push(`${m.name} −${Math.round((1 - k) * 100)} %`); });
  if (run.meatAll) { const t = SUP.canteen.tasty[Math.max(1, kitchenLv()) - 1];
    for (const m of mages) { m.max *= t; m.E = Math.min(m.max, m.E * t); } }   // вкусный стол — мясо за всеми тремя едами: этер +10 % на ночь
  food(); if (hungryMages.length) setTimeout(() => hint(`<b>Голодны:</b> запас этера на ночь — ${hungryMages.join(", ")}.`), 0);
  /* ночью спит (автор 03.12.2026: «ночью можно отправить персонажа спать, если он не нужен»): на поле не выходит */
  mages.forEach((m, i) => { m.off = (run.plan.night || [])[i] === "sleep"; if (m.obj) m.obj.visible = !m.off; });
  computeFlow(false);   // закрытые на ночь перестали тянуть тварей
  phase = "night";
  lightTo(skyOf("night", run.night));
  nightStat = { t0: performance.now(), min: 999 };
  logRec("nightStart", { night: run.night + 1, N, sides, horde: HORDE, logs: PALS.length, blds: BLDS.filter(b => !b.gone).map(b => b.kind) });
  if (stroke) endStroke();
  if (grab) endGrab(false);
  closeInfo();
  renderTools();
  spellHint();
  SND.play("to_battle");
  SND.sting("m_to_battle");
  setTimeout(() => SND.night(true, waveOf(run.night) === NIGHTS.length - 1), 2500);   // «К бою»: печать, рог, ворота; ночная музыка слоями
  sides.forEach((s, i) => setTimeout(() => SND.play("horde_howl"), 3200 + i * 1100)); }   // вой орды — по стороне прихода
const REWARDS = [
  ...EXTRA.map(name => ({ name: `Круг «${name}»`, about: () => { const s = LIB[name];
    return `в руку: ${fmt(s.cost)} Э, ⌀ ${fmt1(reachM(s) * 2)} м`; }, ok: r => !r.hand.includes(name), apply: r => r.hand.push(name) })),
  { name: "Брёвна", about: () => "+30 дерева каждое утро", ok: () => true, apply: r => { r.wood += 30; } },
  { name: "Камень", about: () => "+30 камня каждое утро", ok: () => true, apply: r => { r.stone += 30; } },
  { name: "Кристаллы для стража", about: () => "источник стража +2 000 Э", ok: () => true, apply: r => { r.wardE += 2000; } }
];
function endNight(won) {
  logRec("nightEnd", { night: run.night + 1, won, N, secs: nightStat ? Math.round((performance.now() - nightStat.t0) / 1000) : 0, kills: kills.slice(), keep: Math.round(keepHP), spent: Math.round(spent), logs: PALS.filter(c => PALHP[c] > 0).length });
  logFlush(false);
  phase = "over"; const all = kills.reduce((a, b) => a + b, 0); run.killed += all;
  // что осталось этера — на утро; ночь утомляет; проспала — сон (zastava-day.js)
  mages.forEach((m, i) => afterNight(run.heroes[i], m.E, m.max, m.off));
  if (won) finishSupply(); run.report = supplyReport();
  const wv = waveOf(run.night);
  if (won && wv < 0) { SND.stopLoops(0.8); SND.night(false); SND.play("night_won");   // тихая ночь — без итога и награды, сразу утро
    const stray = N;
    run.night++;
    startNight();
    setTimeout(() => hint(`<b>Ночь прошла${stray ? `: стаи из логов — ${fmt(stray)} тварей, отбиты` : " тихо"}.</b> ${toWave(run.night) ? `Орда — через ${toWave(run.night) + 1} ${toWave(run.night) + 1 < 5 ? "суток" : "суток"}.` : "<b>Этой ночью — орда.</b>"}`), 4300);
    return; }
  { const runWon = won && wv === NIGHTS.length - 1; SND.stopLoops(0.8); SND.night(false);   // ночь стихла; итог — звук и короткая музыка
    SND.play(!won ? "keep_fell" : runWon ? "run_won" : "night_won");
    setTimeout(() => SND.sting(!won ? "m_night_lost" : runWon ? "m_run_won" : "m_night_won"), !won ? 1800 : 1000); }
  const stat = `<p>Убито ${fmt(all)} из ${fmt(N)}: огнём ${fmt(kills[0])}, взрывами ${fmt(kills[1])}, копьями ${fmt(kills[2])}, стражем ${fmt(kills[3])}, с крепости ${fmt(kills[4])}, вышками ${fmt(kills[5])}, караульнями ${fmt(kills[6])}, смолой ${fmt(kills[7])}, лучниками ${fmt(kills[8])}, башнями стихий ${fmt(kills[9])}.</p><p>Этера отряда ушло ${fmt(spent)} Э.</p><p><b>Жители:</b> уцелело ${fmt(run.pop)} из ${fmt(run.popStart ?? run.pop)}${Object.values(run.popLost || {}).some(Boolean) ? ` — погибли${run.popLost.home ? `: в домах ${run.popLost.home}` : ""}${run.popLost.work ? `${run.popLost.home ? "," : ":"} на ночной смене ${run.popLost.work}` : ""}${run.popLost.guard ? `${run.popLost.home || run.popLost.work ? "," : ":"} в гарнизонах ${run.popLost.guard}` : ""}` : " — никто не погиб"}.</p><p><b>Снабжение:</b> ${run.report}</p>${run.trophies ? `<p><b>Ловчий двор:</b> трофеев за забег ${fmt(Math.floor(run.trophies + 1e-6))}${run.fangs ? `, из них клыков загонных — ${fmt(run.fangs)}` : ""}. Их повезут в Академию.</p>` : ""}`;
  const opts = $("oOpts"); opts.innerHTML = "";
  if (!won || wv === NIGHTS.length - 1) saveDel();   // партия кончилась — сохранение стёрто
  if (!won) { $("oTitle").textContent = "Крепость пала";
    $("oText").innerHTML = `<p>Забег окончен на ночи ${run.night + 1}. Всего убито ${fmt(run.killed)}.</p>` + stat;
    opts.innerHTML = `<button type="button" class="opt" data-a="new"><b>Новый забег</b><small>знания остаются, сила — нет</small></button>`; }
  else if (wv === NIGHTS.length - 1) { $("oTitle").textContent = "Забег пройден";
    $("oText").innerHTML = `<p>Все ${NIGHTS.length} волны орды выдержаны за ${run.night + 1} суток. Всего убито ${fmt(run.killed)}.</p>` + stat;
    opts.innerHTML = `<button type="button" class="opt" data-a="new"><b>Новый забег</b><small>другая застава, те же правила</small></button>`; }
  else { $("oTitle").textContent = `Волна ${wv + 1} из ${NIGHTS.length} выдержана`;
    $("oText").innerHTML = stat + `<p>Этер сам не вернётся: днём дайте магам отдых — часы дня слева вверху. Выберите одно:</p>`;
    const pool = REWARDS.filter(r => r.ok(run)).sort(() => Math.random() - 0.5).slice(0, 3);
    opts.innerHTML = pool.map(r => `<button type="button" class="opt" data-r="${REWARDS.indexOf(r)}"><b>${r.name}</b><small>${r.about()}</small></button>`).join(""); }
  $("over").classList.add("on");
}

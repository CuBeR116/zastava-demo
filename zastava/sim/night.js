"use strict";
/* Ночь: начало (волна или стаи), переход в ночь, конец ночи и награды. */

/* Стая тихой ночи выходит не из самого логова, а на своём пути к городу (автор 08.12.2026: «маленькую орду, которая между
   ночами ходит, спавнить рядом — сейчас бегут долго 15 особей»): от логова по потоку к крепости до точки в PACK.reach клетках
   от ближайшего своего — крепости, постройки, стены. Свет у крепости широкий (до ~90 клеток), край темноты — почти у логов,
   поэтому мера — от построек, а не от света. Путь не дошёл — из логова, как раньше. */
function packSpawnAt(L) { const T = [[CX + 0.5, CZ + 0.5]], R2 = PACK.reach * PACK.reach;
  for (const b of BLDS) if (!b.gone) T.push([b.x0 + b.size / 2, b.z0 + b.size / 2]);
  // стены — каждую третью клетку (их тысячи; на 30 клеток хватает)
  for (let j = 0; j < PALS.length; j += 3) { const c = PALS[j]; if (PALHP[c] > 0) T.push([c % GW + 0.5, ((c / GW) | 0) + 0.5]); }
  let x = L.x + 0.5, z = L.z + 0.5;
  for (let k = 0; k < 4000; k++) { const c = (z | 0) * GW + (x | 0);
    if (k % 3 === 0) for (const t of T) if ((t[0] - x) ** 2 + (t[1] - z) ** 2 <= R2) return c;
    const fx = FLX[c] * I127, fz = FLZ[c] * I127;
    if (!fx && !fz) break;
    x += fx * 0.7; z += fz * 0.7; }
  return L.z * GW + L.x; }
/* Клетки выхода стаи вокруг точки p: открытые, откуда твари дойдут до крепости; у кромки леса — выходят из леса, а не из
   пустого места. s ≥ 0 — стая выходит из самого логова: только клетки его сектора. */
function packCells(p, s) { const px = p % GW, pz = (p / GW) | 0, all = [], edge = [];
  for (let dz = -8; dz <= 8; dz++) for (let dx = -8; dx <= 8; dx++) { const c = (pz + dz) * GW + px + dx;
    if (c < GW || c >= NC - GW || !PASS[c] || FOR[c] || (s >= 0 && SEC[c] !== s) || !reachable(c)) continue;
    all.push(c); if (FOR[c - 1] || FOR[c + 1] || FOR[c - GW] || FOR[c + GW]) edge.push(c); }
  return edge.length >= 6 ? edge : all; }
/* Малые передовые (меньше VAN.near) — у города: с каждой стороны орды от клетки её выхода у края карты по потоку к крепости
   до PACK.reach клеток от своего (как стая логова, packSpawnAt). */
function vanNearCells(seed) { const R = rng(seed + 311), out = [];
  for (const sd of sides) { const cs = spawnCells([sd]); if (!cs.length) continue;
    const c0 = cs[(R() * cs.length) | 0];
    for (const c of packCells(packSpawnAt({ x: c0 % GW, z: (c0 / GW) | 0 }), -1)) out.push(c); }
  return out; }
// сколько передовых орды этой ночью (без стай логов) — для меток у края и подписей
let vanN = 0;
/* Рассвет (DAWN, data/balance.js): dawnQ — сколько секунд подряд все вышли и крепость не грызут. Светает — выжившие
   уходят к следующей орде (run.carry), run.dawnLeft — сколько ушло этой ночью. */
let dawnQ = 0;
function dawnBreak() { const m = n; run.carry = (run.carry || 0) + m; run.dawnLeft = m; n = 0; SND.play("night_won"); }
/* Проба «удары» (UDARY, data/balance.js): total тварей — тремя ударами. Первый — с первой стороны орды, второй — с другой
   стороны (следующая по жребию ночи, откуда есть выход), третий — со всех сторон орды и с этой другой разом. Источники
   ударов — в SPAWNQ; второй и третий ждут (hold), пока их не выпустит strikeTick. sides — все стороны ночи (метки, огни). */
let STRIKES = [], strikeI = 0, strikeT = 0;
function strikePlan(total, sseed) { const R = rng(sseed + 78), all = ["N", "E", "S", "W"], A = [sides[0]];
  for (let i = all.length - 1; i > 0; i--) { const j = (R() * (i + 1)) | 0; [all[i], all[j]] = [all[j], all[i]]; }
  const other = all.find(s => !sides.includes(s) && spawnCells([s]).length) || sides[1] || sides[0];
  const B = [other], C = [...new Set([...sides, other])], n1 = Math.round(total * STRIKE.share[0]), n2 = Math.round(total * STRIKE.share[1]);
  STRIKES = [[A, n1], [B, n2], [C, total - n1 - n2]].map(([sd, m], i) => ({ sides: sd, n: m, q: { cells: spawnCells(sd), left: m, hold: i > 0 } }));
  strikeI = 0; strikeT = 0; sides = C;
  for (const s of STRIKES) { SPAWNQ.push(s.q); for (const c of s.q.cells) SPAWN.push(c); } }
function strikeTick(dt) { const cur = STRIKES[strikeI], nx = STRIKES[strikeI + 1]; if (!nx || cur.q.left > 0) return;
  strikeT += dt;
  if (strikeT < STRIKE.pause && n > 0) return;
  strikeI++; strikeT = 0; nx.q.hold = false; strikeSay(strikeI); }
function strikeSay(i) { const s = STRIKES[i];
  hint(`<b>Удар ${i + 1} из ${STRIKES.length}</b> — с ${s.sides.map(q => SIDE_RU[q]).join(" и ")}: ${fmt(s.n)}.`);
  s.sides.forEach((q, j) => setTimeout(() => SND.play("horde_howl"), 400 + j * 1100)); }
// подпись метки у края: номера ударов с этой стороны и сколько в каждом придёт отсюда
const strikeMark = sd => STRIKES.map((s, i) => s.sides.includes(sd) ? `${"①②③"[i]}${fmt(Math.round(s.n / s.sides.length))}` : "").filter(Boolean).join(" ");
// для подсказки дня
const strikeRu = () => STRIKES.length ? ` Придут тремя ударами: ${STRIKES.map((s, i) => `${"①②③"[i]} с ${s.sides.map(q => SIDE_RU[q]).join(" и ")} — ${fmt(s.n)}`).join(", ")}.` : "";
function startNight() {
  const k = run.night, seed = run.seed + k * 7919;
  for (const c of fireList) { FIRE[c] = 0; BURNT[c] = 1; burnForest(c); } fireList = []; newFire = [];   // к утру всё догорело, горевший лес — гарь
  for (const c of heapL) { HEAP[c] = 0; INHEAP[c] = 0; } heapL = []; climbed = 0;   // кучи у стен — к утру убраны
  if (terrainDirty) { buildTerrain(run.seed); terrainDirty = false; }   // лес, сведённый лесопилками за ночь
  zoneDirty = true;   // за ночь аванпост могли разбить
  blazeMorning();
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
  { const w = waveOf(k), cyc = cycOf(k); run.packs = []; SPAWNQ = []; vanN = 0; STRIKES = [];
    if (w >= 0) { sides = pickSides(w, seed); SPAWN = spawnCells(); if (UDARY && SPAWN.length) { SPAWN = []; strikePlan(NIGHTS[w] + (run.carry || 0), seed); } }
    else { SPAWN = [];
      /* передовые орды цикла (VAN, data/balance.js) — с её стороны: зерно сторон — от ночи орды, так что орда придёт оттуда
         же, откуда шли передовые. Малые выходят у города, на пути орды; от VAN.near — с края карты. Выйти неоткуда — их нет. */
      sides = cyc < NIGHTS.length ? pickSides(cyc, run.seed + (WAVE_DAYS[cyc] - 1) * 7919) : [];
      const van = sides.length ? vanOf(k) : 0, vc = !van ? [] : van >= VAN.near ? spawnCells() : vanNearCells(seed);
      if (vc.length && UDARY && van >= VAN.near) { vanN = van; strikePlan(van, seed); }
      // ночь затишья (van 0) — сторона орды всё равно видна (метки у края, огни), выйти неоткуда — сторон нет
      else if (vc.length) { vanN = van; SPAWNQ.push({ cells: vc, left: van }); for (const c of vc) SPAWN.push(c); } else if (van) sides = [];
      // стаи логов — сверх передовых; только из логов, до которых есть путь: лес тварям не путь (прорубили к логову дорогу — жди оттуда)
      const near = run.sectors.map((q, s) => ({ q, s })).filter(o => o.s && !o.q.cleared && o.q.left > 0 && reachable(SECS[o.s].z * GW + SECS[o.s].x))
        .sort((a, b) => SECS[a.s].d - SECS[b.s].d).slice(0, PACK.near);
      for (const { q, s } of near) { const m = Math.max(1, Math.round(q.left * PACK.k)), L = SECS[s];
        const p = packSpawnAt(L), cells = packCells(p, p === L.z * GW + L.x ? s : -1);
        // выйти негде — стая этой ночью сидит в логове
        if (!cells.length) continue;
        run.packs.push({ s, m }); SPAWNQ.push({ cells, left: m }); for (const c of cells) SPAWN.push(c); } } }
  // в ночь орды — и недобитые прошлых ночей (рассвет, DAWN)
  N = waveOf(k) >= 0 ? NIGHTS[waveOf(k)] + (run.carry || 0) : vanN + run.packs.reduce((a, p) => a + p.m, 0);
  n = 0;
  pending = N;
  spawnAcc = 0;
  // днём в массивах — спящие логова (SL), ночью — орда; +16 — запас под тех, кто выходит сверх счёта (гнёзда, матка, большие твари)
  const SL = sleepTotal() + 16;
  X = new Float64Array(N + SL);
  Z = new Float64Array(N + SL);
  HP = new Float32Array(N + SL);
  SPD = new Float32Array(N + SL);
  KIND = new Uint8Array(N + SL);
  BRN = new Float32Array(N + SL);
  SRC = new Uint8Array(N + SL);
  GRP = new Uint8Array(N + SL); HMUL = new Float32Array(N + SL).fill(1); HPD = new Float32Array(N + SL); herdAt = -1e9;
  // вид, таймер и цель вида (sim/vidy.js); утро — подкопы засыпаны, стена не горит
  VID = new Uint8Array(N + SL); VT = new Float32Array(N + SL); VA = new Int16Array(N + SL); vidyMorning();
  ROT = new Float32Array(N + SL).fill(NaN);
  SECI = new Int16Array(N + SL).fill(-1);
  FRZ = new Float32Array(N + SL); STN = new Float32Array(N + SL); CAR = new Int32Array(N + SL); HIT = new Int32Array(N + SL); SW = new Uint8Array(N + SL); WET = new Float32Array(N + SL);
  TARD = new Float32Array(N + SL); SLX = new Float32Array(N + SL); SLZ = new Float32Array(N + SL);
  RPX = new Float32Array(N + SL).fill(NaN); RPZ = new Float32Array(N + SL); RPY = new Float32Array(N + SL); RTG = new Float32Array(N + SL).fill(NaN); GPH = new Float32Array(N + SL);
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
  dayCast = false;
  stroke = null;   // утром рука пуста — палец двигает поле (кнопки «камера» больше нет, 03.12.2026)
  trophyYards = BLDS.filter(b => b.kind === "trophy" && !b.gone && bWorks(b)); for (const b of trophyYards) b.night = b.tro || 0;
  run.meatMeals = 0;
  run.meatAll = false;
  // еда — три раза в день, по частям (meal); вкусный стол — к ночи этер +10 %, без пшеницы — запас этера меньше (toNight)
  run.heroes.forEach(h => { h.missToday = 0; });
  keepHP = keepMax(); atKeep = 0; kills = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]; guardAcc = 0; spent = 0; time = 0;
  phase = "day"; dayLeft = DAY_S; sel = 0; paused = false; $("over").classList.remove("on"); lightTo(daySky(0, k), !LIGHT.cur);
  fitCam(); SQ.reset();   // утром отряды — у своих зданий
  formaMorning(); formaSync();   // свой круг: удары в полёте — сняты, лес подрос; жетон в руке — по собранному
  run.plan = freshPlan(run.heroes, run.plan); dayClock = 0; partGot = []; UI.morning();   // дела магов на день: по умолчанию — отдых; без сил — спит весь день
  SND.night(false); SND.stopLoops(1); SA.reset();   // звук: ночь стихла; часы и колокол заставки дня — в zastava-ui.js (dayIntro), под стрелки
  renderTools(); renderSquad(); hintDay(); updateHud();
}
function toNight() { if (phase !== "day") return; mageHour = 0; dayCast = false; fAim = null; if (bigDirty) computeBig();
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
  mages.forEach((m, i) => { m.off = (run.plan.night || [])[i] === "sleep"; m.woke = false; if (m.obj) m.obj.visible = !m.off; });
  computeFlow(false);   // закрытые на ночь перестали тянуть тварей
  // днём крепость не бьют: в ночь — с полной прочностью своего уровня (улучшили днём или продолжили сохранение — тоже)
  keepHP = keepMax();
  phase = "night";
  // рассвет: счёт заново; в ночь орды недобитые вышли вместе с ней — счёт обнулён (N их уже включает)
  dawnQ = 0; run.dawnLeft = 0; if (waveOf(run.night) >= 0) run.carry = 0;
  // виды тварей этой ночи, поле набега, новые — подсказкой (sim/vidy.js)
  vidyDusk();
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
  // вой орды — по стороне прихода; горстку передовых (меньше VAN.near) не объявляет
  if (STRIKES.length) setTimeout(() => strikeSay(0), 3200);
  else if (waveOf(run.night) >= 0 || vanN >= VAN.near) sides.forEach((s, i) => setTimeout(() => SND.play("horde_howl"), 3200 + i * 1100)); }
/* награды кругами библиотеки сняты вместе с ними (07.12.2026); чем награждать кругами книги — автор ещё решает */
const REWARDS = [
  { name: "Брёвна", about: () => "+30 дерева каждое утро", ok: () => true, apply: r => { r.wood += 30; } },
  { name: "Камень", about: () => "+30 камня каждое утро", ok: () => true, apply: r => { r.stone += 30; } },
  { name: "Кристаллы для стража", about: () => "источник стража +2 000 Э", ok: () => true, apply: r => { r.wardE += 2000; } }
];
function endNight(won) {
  logRec("nightEnd", { night: run.night + 1, won, N, secs: nightStat ? Math.round((performance.now() - nightStat.t0) / 1000) : 0, kills: kills.slice(), keep: Math.round(keepHP), spent: Math.round(spent), logs: PALS.filter(c => PALHP[c] > 0).length });
  logFlush(false);
  phase = "over"; const all = kills.reduce((a, b) => a + b, 0); run.killed += all;
  // что осталось этера — на утро; ночь утомляет; проспала — сон (zastava-day.js)
  // вещи героинь из лавки Академии — после ночи (metaAfterNight, sim/meta.js)
  mages.forEach((m, i) => { const h = run.heroes[i], t0 = h.tire, s0 = h.sat; afterNight(h, m.E, m.max, m.off); metaAfterNight(i, h, t0, s0); });
  if (won) finishSupply(); run.report = supplyReport();
  const wv = waveOf(run.night);
  // ночь передовых — без итога и награды, сразу утро
  if (won && wv < 0) { SND.stopLoops(0.8); SND.night(false); SND.play("night_won");
    const stray = N - (run.dawnLeft || 0), left = run.dawnLeft || 0;
    run.night++;
    startNight();
    setTimeout(() => hint(`<b>Ночь прошла${stray ? `: отбито ${fmt(stray)} тварей` : " тихо"}.</b> ${left ? `На рассвете ${fmt(left)} ушли в лес — придут с ордой. ` : ""}${toWave(run.night) ? `Орда — через ${toWave(run.night)} ${toWave(run.night) === 1 ? "сутки" : "суток"}.` : "<b>Этой ночью — орда.</b>"}`), 4300);
    return; }
  { const runWon = won && wv === NIGHTS.length - 1; SND.stopLoops(0.8); SND.night(false);   // ночь стихла; итог — звук и короткая музыка
    SND.play(!won ? "keep_fell" : runWon ? "run_won" : "night_won");
    setTimeout(() => SND.sting(!won ? "m_night_lost" : runWon ? "m_run_won" : "m_night_won"), !won ? 1800 : 1000); }
  /* итог — значками с числом (автор 10.12.2026: «что за полотно текста, когда ночь заканчивается? целая статья»): убито из
     скольких, три главных убийцы, жители, этер, ушедшие на рассвете, обозы, трофеи; подробности — в подсказке значка */
  const KSRC = [["огнём", "fire"], ["взрывами", "shard"], ["копьями", "fork"], ["стражем", "tower"], ["с крепости", "stonewall"], ["вышками", "bow"],
    ["караульнями", "hut"], ["смолой", "tar"], ["лучниками", "bow"], ["башнями стихий", "elfire"], ["своим кругом", "vial"], ["жителями", "people"]];
  const chip = (icon, txt, title, bad) => `<span class="o-chip${bad ? " bad" : ""}" title="${title}"><img src="${ICON[icon]}" alt="">${txt}</span>`;
  const lost = run.popLost || {}, lostN = (lost.home || 0) + (lost.work || 0) + (lost.guard || 0) + (lost.fire || 0);
  const top = kills.map((k, i) => [k, i]).filter(([k]) => k > 0).sort((x, y) => y[0] - x[0]).slice(0, 3);
  const stat = `<div class="o-chips">`
    + chip("skull", `${fmt(all)}<small>/${fmt(N)}</small>`, `убито ${fmt(all)} из ${fmt(N)}: ` + KSRC.map(([ru], i) => kills[i] ? `${ru} ${fmt(kills[i])}` : "").filter(Boolean).join(", "))
    + top.map(([k, i]) => chip(KSRC[i][1], fmt(k), `${KSRC[i][0]}: ${fmt(k)}`)).join("")
    + chip("people", `${fmt(run.pop)}<small>/${fmt(run.popStart ?? run.pop)}</small>`, `жители: уцелело ${fmt(run.pop)} из ${fmt(run.popStart ?? run.pop)}${lostN ? ` — погибли: в домах ${lost.home || 0}, на смене ${lost.work || 0}, в гарнизонах ${lost.guard || 0}${lost.fire ? `, в пожаре ${lost.fire}` : ""}` : ""}`, lostN > 0)
    + chip("vial", `−${fmt(spent)}`, `этера отряда ушло ${fmt(spent)} Э`)
    + (run.dawnLeft ? chip("leaf", `↩${fmt(run.dawnLeft)}`, `на рассвете ${fmt(run.dawnLeft)} ушли в лес — придут со следующей ордой`, true) : "")
    + chip("cart", "", "снабжение: " + String(run.report || "").replace(/<[^>]+>/g, "").replace(/"/g, "'"))
    + (run.trophies ? chip("chest", fmt(Math.floor(run.trophies + 1e-6)), `трофеев за забег${run.fangs ? `, из них клыков ${fmt(run.fangs)}` : ""} — повезут в Академию`) : "")
    + `</div>`;
  const opts = $("oOpts"); opts.innerHTML = "";
  if (!won || wv === NIGHTS.length - 1) saveDel();   // партия кончилась — сохранение стёрто
  /* забег окончен — добыча едет в Академию (sim/meta.js), кнопка — «В Академию» (кроме демо и полигона: там как было) */
  const toAcad = !DEMO && !POLIGON && (!won || wv === NIGHTS.length - 1);
  if (toAcad) metaRunEnd(won, { wood, stone });
  if (!won) { $("oTitle").textContent = "Крепость пала";
    $("oText").innerHTML = `<p>Забег окончен на ночи ${run.night + 1}. Всего убито ${fmt(run.killed)}.</p>` + stat;
    opts.innerHTML = toAcad ? `<button type="button" class="opt" data-a="acad"><b>В Академию</b><small>трофеи — в Академию; потом — новый путь</small></button>`
      : `<button type="button" class="opt" data-a="new"><b>Новый забег</b><small>знания остаются, сила — нет</small></button>`; }
  else if (wv === NIGHTS.length - 1) { $("oTitle").textContent = "Забег пройден";
    $("oText").innerHTML = `<p>Все ${NIGHTS.length} волны орды выдержаны за ${run.night + 1} суток. Всего убито ${fmt(run.killed)}.</p>` + stat;
    opts.innerHTML = toAcad ? `<button type="button" class="opt" data-a="acad"><b>В Академию</b><small>добыча и трофеи — в Академию</small></button>`
      : `<button type="button" class="opt" data-a="new"><b>Новый забег</b><small>другая застава, те же правила</small></button>`; }
  else { $("oTitle").textContent = `Волна ${wv + 1} из ${NIGHTS.length} выдержана`;
    $("oText").innerHTML = stat;
    const pool = REWARDS.filter(r => r.ok(run)).sort(() => Math.random() - 0.5).slice(0, 3);
    opts.innerHTML = pool.map(r => `<button type="button" class="opt" data-r="${REWARDS.indexOf(r)}"><b>${r.name}</b><small>${r.about()}</small></button>`).join(""); }
  $("over").classList.add("on");
}

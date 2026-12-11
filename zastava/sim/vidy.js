"use strict";
/* Виды тварей (VIDY, NEST, WALLFIRE в data/balance.js; автор 03–04.12.2026, сделано 11.12.2026): вид каждой твари и расписание
   по ночам, взрывы смоляных и огонь по стене, подкопы, камни метателей, поле набега красных гончих, гнёзда в разбитых постройках.
   Движение по виду — в move (sim/horde.js), он зовёт отсюда; урон по видам — там, где бьют (sim/mages.js, sim/squads.js,
   sim/forma.js); картинка — render/draw.js. */

// вид твари (0 — обычная), таймер вида и цель (метатель: постройка + 1)
let VID = new Uint8Array(1), VT = new Float32Array(1), VA = new Int16Array(1);
// ключ вида по номеру
const VKEY = [""];
for (const k in VIDY) VKEY[VIDY[k].id] = k;
const VN = VKEY.length;
/* Защита по видам — битами: 1 — круги гаснут (маги, страж, башни стихий, свой круг); 2 — в воздухе (бойцы, камни с крепости,
   трава и смола не достают); 4 — не горит; 8 — огонь не вредит вовсе (трава, пожар, круги с огнём, смоляная яма, взрыв смоляной) */
const VIMM = new Uint8Array(VN);
VIMM[VIDY.eater.id] = 1;
VIMM[VIDY.fly.id] = 1 | 2 | 4;
VIMM[VIDY.wet.id] = 4;
VIMM[VIDY.fire.id] = 4 | 8;
VIMM[VIDY.ignit.id] = 4 | 8;
VIMM[VIDY.silencer.id] = 1;
// строй (STROY) не держат: у быстрых, летучих и стоящих свой ход
const VFREE = new Uint8Array(VN);
VFREE[VIDY.red.id] = VFREE[VIDY.fly.id] = VFREE[VIDY.throw.id] = VFREE[VIDY.ignit.id] = VFREE[VIDY.climb.id] = VFREE[VIDY.fall.id] = 1;
// особенности местности забега (VIDY_LAND, data/balance.js)
const landOf = () => VIDY_LAND[(run && run.biome) || "les"] || VIDY_LAND.les;
// выключенные адресом (?виды=-red,-fly)
const VOFF = new Set((VIDY_Q || "").split(",").filter(s => s[0] === "-").map(s => s.slice(1)));
// ?виды=все — все с первой ночи; можно с выключенными: ?виды=все,-ignit
const VIDY_ALL = (VIDY_Q || "").split(",").includes("все");
// вид (или "nest") идёт ночью после суток k
// вид местности (land) — только в своей местности, и при ?виды=все тоже
const vidyOn = (key, k) => VIDY_Q !== "0" && !VOFF.has(key) && !(VIDY[key] && VIDY[key].land && (!run || run.biome !== VIDY[key].land))
  && (VIDY_ALL || k + 1 >= (key === "nest" ? NEST.from : VIDY[key].from));

/* ---------- сколько каких за ночь ---------- */
// VLEFT — сколько тварей вида ещё выйдет этой ночью; вид выпадает вперемешку, ровно столько за ночь
const VLEFT = new Int32Array(VN); let vLeftSum = 0;
// mul местности: доля и потолок старых видов (0 — не водятся)
const vidyCount = (key, k, total) => { if (!vidyOn(key, k)) return 0; const m = landOf().mul[key] ?? 1;
  return Math.min(Math.round(VIDY[key].max * m), Math.round((total - Math.floor(total / BIG_EVERY)) * VIDY[key].share * m)); };
function vidyPlan(k, total) { VLEFT.fill(0); vLeftSum = 0;
  for (const key in VIDY) { const m = vidyCount(key, k, total); VLEFT[VIDY[key].id] = m; vLeftSum += m; } }
// вид новой мелкой твари (spawn): доля — сколько вида осталось из ещё не вышедших
function vidyPick() { if (!vLeftSum) return 0; let r = Math.random() * Math.max(pending, vLeftSum);
  for (let v = 1; v < VN; v++) { if (r < VLEFT[v]) { VLEFT[v]--; vLeftSum--; return v; } r -= VLEFT[v]; }
  return 0; }
// вид — твари i: здоровье и скорость вида
function vidySet(i, v) { VID[i] = v; VT[i] = 0; VA[i] = 0; if (!v) return;
  const V = VIDY[VKEY[v]]; HP[i] = V.hp; SPD[i] *= V.spd; }
// для подсказки дня: новые этой ночью (ещё не встречались в забеге)
function vidyNew(k, total) { const seen = (run && run.vidSeen) || {}; return Object.keys(VIDY).filter(key => !seen[key] && vidyCount(key, k, total) > 0); }
const vIcon = key => `<img class="ic" src="${ICON["v_" + key] || ICON.skull}" alt="">`;
const vidyDayRu = () => { const nw = vidyNew(run.night, N); return nw.length ? `<b>Новые твари этой ночью:</b> ${nw.map(k => vIcon(k) + VIDY[k].ru).join(", ")}. ` : ""; };
// скрытную видно: свет костра (LIT), огонь рядом (HOT), горит сама; c — клетка твари
// зарытая в песке (VA 1, пустыня) не видна вовсе
const vSeen = (i, c) => VID[i] !== 4 || (VA[i] !== 1 && (BRN[i] > 0 || LIT[c] > 0 || HOT[c] > 0));

/* ---------- взрыв смоляной ---------- */
/* Два взрыва (проверено 11.12: вспышка у стены, что жгла и соседей, запускала пожар по толпе — 2155 из 3000 сгорели сами, то есть
   смоляные помогали обороне): у стены (wall) — вспыхивает сама и поджигает стену и постройку, тварей рядом не трогает; в толпе —
   подожжённая раньше (огнём игрока, kill в sim/horde.js) — взрыв жжёт соседей и траву. Урон тварям — следующим шагом по клеткам
   (BOOMC): один проход move, без перебора всех тварей на каждый взрыв (их на 150 000 — тысячи). boomN копит взрывы шага
   парами [клетка, урон], boomSwap в начале move переносит их в BOOMC. */
const BOOMC = new Float32Array(NC); let boomL = [], boomN = [];
function boomSwap() { for (const c of boomL) BOOMC[c] = 0; boomL = [];
  for (let k = 0; k < boomN.length; k += 2) { const c = boomN[k]; if (!BOOMC[c]) boomL.push(c); BOOMC[c] = Math.max(BOOMC[c], boomN[k + 1]); }
  boomN = []; }
function tarBoom(x, z, wall) { const V = VIDY.tar, r = V.r, hit = new Set(); let wallHit = false;
  for (let zz = Math.floor(z - r); zz <= z + r; zz++) for (let xx = Math.floor(x - r); xx <= x + r; xx++) {
    if (xx < 1 || zz < 1 || xx >= GW - 1 || zz >= GH - 1) continue;
    const d2 = (xx + 0.5 - x) ** 2 + (zz + 0.5 - z) ** 2; if (d2 > r * r) continue;
    const c = zz * GW + xx; if (!wall) boomN.push(c, V.boom);
    // стену и постройку — вплотную (1,5 клетки): дерево загорается, камень — только урон
    if (d2 > 2.25) continue;
    if (PALHP[c] > 0) { wallHit = true;
      if (PALT[c] === 2) { const b = BID[c] ? BLDS[BID[c] - 1] : null; if (b && !hit.has(b)) { hit.add(b); blazeStart(b); } }
      else wallFire(c);
      if ((PALHP[c] -= V.wall) <= 0) breakPal(c); }
    else if (!wall) ignite(c); }
  if (wallHit) alertAt("tar", x, z);
  for (let j = 0; j < 10; j++) { const a = Math.random() * 6.283, s = 4 + Math.random() * 8;
    debris(x, 0.8, z, Math.cos(a) * s, 6 + Math.random() * 10, Math.sin(a) * s, 0.35, 0.5, Math.random() < 0.5 ? [1, 0.5, 0.1] : [0.2, 0.12, 0.08]); }
  SND.many("fire_boom", null, { at: [x, z] });
  if (!vSaid("tarWall") && wallHit) hint("<b>Смоляные вспыхнули у стены.</b> Частокол и ворота горят и огонь идёт по ним дальше; камень не горит. Жгите смоляных раньше — подальше от стен."); }

/* ---------- огонь по стене (WALLFIRE) ---------- */
const WFIRE = new Float32Array(NC); let wfL = [];
// горит только дерево: частокол и ворота (камень — нет, постройки горят своим пожаром, BLAZE)
/* Тушит вода «Своего круга» (автор 11.12.2026: «добавь ещё возможность потушить стены заклинанием воды. Здания мы уже можем
   тушить»): воды в восьми клетках вокруг горящей клетки стены больше WALLFIRE.water — гаснет сразу и wet секунд мокрая, не
   загорается (как постройка, blazeWater в sim/fire.js; на саму клетку стены вода не ложится — твёрдая). WWET — до какого времени мокрая. */
const WWET = new Float32Array(NC); let wwSaidT = -1e9;
function wallWater(c) { if (!FWAT) return 0; let w = 0;
  for (let k = 0; k < 8; k++) { const t = c + NBZ[k] * GW + NBX[k]; if (FWAT[t] > 0.05 && !FICE[t]) w += FWAT[t]; }
  return w; }
function wallFire(c) { if (WFIRE[c] > 0 || !(PALHP[c] > 0) || PALT[c] === 2 || PTIER[c] > 1 || time < WWET[c] || wallWater(c) >= WALLFIRE.water) return; WFIRE[c] = WALLFIRE.burnS; wfL.push(c); }
function wallFireTick(dt) { if (!wfL.length) return; const cur = wfL; wfL = [];
  for (const c of cur) { if (!(PALHP[c] > 0) || (WFIRE[c] -= dt) <= 0) { WFIRE[c] = 0; continue; }
    // вода рядом — потушено, мокрая
    if (wallWater(c) >= WALLFIRE.water) { WFIRE[c] = 0; WWET[c] = time + WALLFIRE.wet;
      if (time - wwSaidT > 1) { wwSaidT = time; UI.floatAt(c % GW + 0.5, ((c / GW) | 0) + 0.5, `<b>потушено</b>`, 0); SND.play("night_won"); }
      if (!vSaid("wallWater")) hint("<b>Вода потушила стену.</b> Мокрая стена какое-то время не загорается."); continue; }
    if ((PALHP[c] -= maxHp(c) * WALLFIRE.hp / WALLFIRE.burnS * dt) <= 0) { WFIRE[c] = 0; breakPal(c); continue; }
    for (let k = 0; k < 4; k++) { const t = c + NBZ[k] * GW + NBX[k];
      // в дождь и снег огонь по мокрой, заснеженной стене ползёт реже (WXF.spreadK, sim/weather.js)
      if (PALHP[t] > 0 && PALT[t] !== 2 && Math.random() < WALLFIRE.spread * WXF.spreadK * dt) wallFire(t);
      // куча тел у горящей стены занимается
      else if (HEAP[t] > 0.5 && Math.random() < 0.2 * dt) ignite(t); }
    wfL.push(c); } }

/* ---------- огненная у стены ---------- */
// коснулась стены: частокол и ворота в r клеток вокруг загораются (камень — нет); снова — не раньше every с (VT — когда можно)
function fireRing(i, x, z) { const V = VIDY.fire; if (VT[i] > time) return; VT[i] = time + V.every; let lit = 0;
  for (let zz = Math.floor(z - V.r); zz <= z + V.r; zz++) for (let xx = Math.floor(x - V.r); xx <= x + V.r; xx++) {
    if (xx < 1 || zz < 1 || xx >= GW - 1 || zz >= GH - 1 || (xx + 0.5 - x) ** 2 + (zz + 0.5 - z) ** 2 > V.r * V.r) continue;
    const c = zz * GW + xx; if (PALHP[c] > 0 && PALT[c] !== 2 && PTIER[c] <= 1 && !(WFIRE[c] > 0)) { wallFire(c); lit++; } }
  if (!lit) return;
  alertAt("fire", x, z); SND.many("burn_catch", null, { at: [x, z] });
  if (!vSaid("fireWall")) hint(`${vIcon("fire")}<b>Огненные твари жгут частокол касанием.</b> Огонь им не вредит; камень не горит — стены из камня их держат.`); }

/* ---------- подкоп ---------- */
// DIG — накопано под клеткой стены (секунд одного копателя), TUN — подкоп готов: подкопщики проходят под ней
const DIG = new Float32Array(NC), TUN = new Uint8Array(NC); let digL = [];
// в пустыне песок — роют в landOf().dig раз быстрее
const digNeed = c => VIDY.dig.need * (PTIER[c] >= 2 ? VIDY.dig.stone : 1) / (landOf().dig || 1);
/* пустыня: из подкопа t (копали из клетки c) выходят не у стены, а дальше — сквозь все слои стены и ещё на out клеток по той же
   прямой, пока земля свободна */
function sandOut(t, c) { const L = landOf(); if (!L.out) return t;
  const dx = Math.sign(t % GW - c % GW), dz = Math.sign(((t / GW) | 0) - ((c / GW) | 0)); if (!dx && !dz) return t;
  let u = t, k = 0;
  while (PALHP[u] > 0 && k++ < 20) u += dz * GW + dx;
  for (let j = 0; j < L.out; j++) { const v = u + dz * GW + dx; if (!PASS[v] || PALHP[v] > 0 || BID[v]) break; u = v; }
  return PALHP[u] > 0 ? t : u; }
/* копатель у клетки стены c, сам в клетке cur. Готовый подкоп рядом и ближе к крепости — лезет в него (возвращает клетку подкопа).
   Иначе копает толпой (автор 03.12.2026: «один слой стены копают толпой»): в то место рядом, где накопано больше всего, —
   иначе 12 копателей рыли 16 клеток по одной и за 20 с не прошли ни одной (проверено 11.12). */
function digAt(c, dt, cur) {
  for (let k = 0; k < 8; k++) { const t = cur + NBZ[k] * GW + NBX[k]; if (TUN[t] && PALHP[t] > 0 && DIST[t] < DIST[cur] - 6) return t; }
  for (let k = 0; k < 8; k++) { const t = c + NBZ[k] * GW + NBX[k]; if (PALHP[t] > 0 && PALT[t] !== 2 && !TUN[t] && DIG[t] > DIG[c]) c = t; }
  if (!DIG[c]) digL.push(c); DIG[c] += dt;
  if (!TUN[c] && DIG[c] >= digNeed(c)) { TUN[c] = 1;
    if (!vSaid("dig")) hint("<b>Подкоп!</b> Подкопщики прошли под стену. Толстую стену копают слой за слоем — каждый заново."); }
  alertAt("dig", c % GW + 0.5, ((c / GW) | 0) + 0.5); return -1; }

/* ---------- метатель ---------- */
let ROCKS = [];
/* цель метателя в досягаемости: постройка + 1, 0 — нет. Крепость — не цель (проверено 11.12: 4 метателя снимали с неё 30 в с
   мимо потолка KEEP.max; 60 на большой орде — 600 в с): «бьёт по постройкам»; построек в досягаемости нет — идёт, как все */
function throwFind(x, z) { let R = VIDY.throw.range;
  // каньон: у гряды (скала в 2 клетках) — бьёт дальше (VIDY_LAND.canyon.ridge)
  if (landOf().ridge) { const c0 = (z | 0) * GW + (x | 0); let rk = false;
    for (let dz = -2; dz <= 2 && !rk; dz++) for (let dx = -2; dx <= 2; dx++) if (KT[c0 + dz * GW + dx] === 1) { rk = true; break; }
    if (rk) R *= landOf().ridge; }
  let best = 0, bd = Infinity;
  for (let j = 0; j < BLDS.length; j++) { const b = BLDS[j]; if (b.gone || !bStands(b)) continue;
    const d = Math.hypot(b.x0 + b.size / 2 - x, b.z0 + b.size / 2 - z) - b.size / 2; if (d < R && d < bd) { bd = d; best = j + 1; } }
  return best; }
// метатель: цель в досягаемости — стоит и кидает (true), иначе идёт
function throwStep(i, x, z, dt) { if ((VT[i] -= dt) > 0) return VA[i] !== 0;
  let t = throwFind(x, z); VA[i] = t;
  if (!t) { VT[i] = 0.5; return false; }
  const V = VIDY.throw; VT[i] = V.every * (0.8 + Math.random() * 0.4);
  const b = BLDS[t - 1], live = b.cells.filter(c => PALHP[c] > 0), c = live[(Math.random() * live.length) | 0], tx_ = c % GW + 0.5, tz_ = ((c / GW) | 0) + 0.5;
  ROCKS.push({ x0: x, z0: z, tx: tx_, tz: tz_, t: 0, T: V.fly, b: t });
  SND.many("keep_stones", null, { at: [x, z] });
  return true; }
function rocksTick(dt) { if (!ROCKS.length) return;
  for (const r of ROCKS) { if ((r.t += dt) < r.T) continue; r.done = true; const V = VIDY.throw;
    for (let j = 0; j < 6; j++) debris(r.tx, 1, r.tz, (Math.random() - 0.5) * 10, 4 + Math.random() * 6, (Math.random() - 0.5) * 10, 0.4, 0.5, L3(130, 120, 110));
    SND.many("wall_hit_stone", null, { at: [r.tx, r.tz] });
    const b = BLDS[r.b - 1]; if (!b || b.gone) continue;
    alertAt("rock", r.tx, r.tz);
    for (const c of b.cells) if (PALHP[c] > 0 && (c % GW + 0.5 - r.tx) ** 2 + (((c / GW) | 0) + 0.5 - r.tz) ** 2 < 4 && (PALHP[c] -= V.dmg) <= 0) breakPal(c); }
  ROCKS = ROCKS.filter(r => !r.done);
  if (!vSaid("throw")) hint("<b>Метатели бьют камнями по постройкам</b> — издалека, дальше вышек. Достают их лучники на башне, страж и круги магов."); }

/* ---------- поле набега красных гончих ---------- */
/* RAD — расстояние до добывалки (постройка с res, целая), не сквозь стены; RFX, RFZ — куда идти. Пересчёт — к ночи и когда
   добывалку разбили (не чаще раза в 3 с): разлив по всей карте ~30–60 мс. */
const RAD = new Uint16Array(NC).fill(LINF), RFX = new Int8Array(NC), RFZ = new Int8Array(NC); let raidDirty = false, raidAt = -1e9;
// по открытой земле: в лес с поля твари не заходят (can в sim/horde.js)
const raidOk = c => PASS[c] && !PCOST[c] && !FOR[c] && !(PALHP[c] > 0);
function computeRaid() { raidDirty = false; raidAt = time; RAD.fill(LINF); const from = [];
  for (const b of BLDS) { if (b.gone || !SUP[b.kind].res || !bStands(b)) continue;
    for (const c of b.cells) if (PALHP[c] > 0) for (let k = 0; k < 4; k++) { const t = c + NBZ[k] * GW + NBX[k];
      if (!raidOk(t) || !RAD[t]) continue; RAD[t] = 0; RFX[t] = -127 * NBX[k]; RFZ[t] = -127 * NBZ[k]; from.push(t); } }
  if (!from.length) return;
  for (let c = 0; c < NC; c++) SPW[c] = raidOk(c) ? 2 : 0;
  spread(RAD, from, SPW, { max: 65000 });
  for (let c = GW + 1; c < NC - GW - 1; c++) { const d = RAD[c]; if (!d || d === LINF) continue;
    let best = d, bx = 0, bz = 0;
    for (let k = 0; k < 8; k++) { const t = c + NBZ[k] * GW + NBX[k]; if (RAD[t] < best) { best = RAD[t]; bx = NBX[k]; bz = NBZ[k]; } }
    const l = Math.hypot(bx, bz) || 1; RFX[c] = Math.round(127 * bx / l); RFZ[c] = Math.round(127 * bz / l); } }
// куда идёт красная гончая: обоз ближе cartR — к нему (и рвёт его), иначе по полю набега; false — набега нет, идёт как все
let RDX = 0, RDZ = 0;
function redDir(x, z, c, dt) { const V = VIDY.red; let bk = null, bd = V.cartR * V.cartR;
  for (const k of carts) { const d = (k.x - x) ** 2 + (k.z - z) ** 2;
    // обоз — только по эту сторону стен (до него есть поле набега)
    if (d < bd && RAD[(k.z | 0) * GW + (k.x | 0)] !== LINF) { bd = d; bk = k; } }
  if (bk) { const l = Math.sqrt(bd) || 1; RDX = (bk.x - x) / l; RDZ = (bk.z - z) / l; if (bd < 2.25) bk.hp -= V.cartBite * dt; return true; }
  if (RAD[c] === LINF) return false;
  RDX = RFX[c] * I127; RDZ = RFZ[c] * I127; return true; }

/* ---------- гнездо в разбитой постройке ---------- */
let NESTS = [];
// постройку разбили ночью (breakPal, sim/walls.js): добывалка — набег заново; твари вьют гнездо
function vidyRuin(b) { if (SUP[b.kind].res) raidDirty = true;
  if (!run || !vidyOn("nest", run.night) || b.nest || NESTS.filter(q => q.nest && q.nest.night === run.night).length >= NEST.per || Math.random() >= NEST.chance) return;
  b.nest = { hp: NEST.hp, age: 0, t: 0, out: 0, night: run.night }; NESTS.push(b);
  SND.play("bld_ruin", { at: [b.x0 + b.size / 2, b.z0 + b.size / 2] });
  // фраза обучения (автор 04.12.2026, ДИЗАЙН — «Гнездо в разбитой постройке»)
  if (!vSaid("nest")) hint(`${vIcon("nest")}<b>Твари гнездятся в разрушенном — сожгите гнездо, пока оно не выросло.</b> Огнём рядом или смолой; починка постройки тоже его убирает.`); }
/* новая тварь сверх выхода орды (гнездо, матка, большая тварь): мелкая, в точке x, z; −1 — места в массивах нет (запас — в
   startNight, sim/night.js). N растёт: счёт ночи и рассвет её видят */
function tvSpawn(x, z) { if (n >= X.length) return -1; const i = n++;
  X[i] = x; Z[i] = z; BRN[i] = 0; SRC[i] = 1; GRP[i] = 255; HMUL[i] = 1; HPD[i] = 0; SECI[i] = -1; ROT[i] = NaN;
  FRZ[i] = STN[i] = 0; CAR[i] = HIT[i] = 0; SW[i] = 0; WET[i] = 0; TARD[i] = SLX[i] = SLZ[i] = 0; RPX[i] = RTG[i] = NaN; GPH[i] = Math.random() * 6.283;
  KIND[i] = 0; HP[i] = T_HP; SPD[i] = CM * (T_SPD[0] + T_SPD[1]) / 2; vidySet(i, 0); N++;
  return i; }
// новая тварь у гнезда — на свободной клетке рядом с постройкой
function nestSpawn(b) { const cs = besideOf(b, c => PASS[c] && !(PALHP[c] > 0)); if (!cs.length) return false;
  const c = cs[(Math.random() * cs.length) | 0]; return tvSpawn(c % GW + 0.5, ((c / GW) | 0) + 0.5) >= 0; }
function nestTick(dt) { if (!NESTS.length) return;
  for (const b of NESTS) { const q = b.nest; if (!q) continue;
    // починили или снесли — гнезда нет
    if (b.gone || bStands(b)) { b.nest = null; continue; }
    const cx = b.x0 + b.size / 2, cz = b.z0 + b.size / 2;
    // горит: огонь в клетках вокруг, пожар постройки, смоляная яма рядом
    if ((q.bt = (q.bt || 0) + dt) >= 0.5) { let f = 0;
      for (let z = b.z0 - 1; z <= b.z0 + b.size; z++) for (let x = b.x0 - 1; x <= b.x0 + b.size; x++) if (FIRE[z * GW + x] > 0) f++;
      let k = Math.min(1, f / 3) + (b.burn ? 1 : 0);
      for (const t of BLDS) if (t.kind === "tar" && t.fireT > 0 && (t.x0 + t.size / 2 - cx) ** 2 + (t.z0 + t.size / 2 - cz) ** 2 < (SUP.tar.tarR + b.size / 2) ** 2) k += 1;
      if (k > 0 && (q.hp -= NEST.burn * k * q.bt) <= 0) { b.nest = null; SND.play("burn_die", { at: [cx, cz] }); UI.floatAt(cx, cz, `<b>гнездо сожжено</b>`, 0);
        for (let j = 0; j < 12; j++) debris(cx, 1, cz, (Math.random() - 0.5) * 10, 4 + Math.random() * 8, (Math.random() - 0.5) * 10, 0.5, 0.8, [0.9, 0.4, 0.1]);
        q.bt = 0; continue; }
      q.bt = 0; }
    if (phase !== "night") continue;
    alertAt("nest", cx, cz);
    // гнездо растёт: выпускает всё чаще
    q.age += dt;
    if ((q.t += dt) >= Math.max(NEST.min, NEST.every / (1 + q.age / NEST.grow)) && q.out < NEST.max) { q.t = 0; if (nestSpawn(b)) q.out++; } }
  NESTS = NESTS.filter(b => b.nest); }

/* ---------- твари местностей ---------- */
// поджигатель (степь): раз в every с — огонь в сухой траве под собой (ignite сам не жжёт стены, мокрое и гарь)
function ignitStep(i, c) { const V = VIDY.ignit; if (VT[i] > time) return; VT[i] = time + V.every;
  if ((X[i] - CX) ** 2 + (Z[i] - CZ) ** 2 < V.near * V.near && FUEL[c] && FIRE[c] <= 0) { ignite(c); if (FIRE[c] > 0) { FIRO[c] = 1; firoOn = true; } } }
/* Огонь поджигателей — огонь тварей (проверено 11.12: огонь травы по правилу «свой огонь свои постройки не жжёт» не трогал ни
   домов, ни частокола — поджигатели городу ничем не грозили). FIRO — клетка горит огнём, начатым поджигателем: метка переходит на
   соседнюю загоревшуюся клетку; такой огонь рядом поджигает постройку (BLAZE) и частокол (WALLFIRE). Огонь игрока — по-прежнему нет. */
const FIRO = new Uint8Array(NC); let firoOn = false, firoT = 0;
function firoTick(dt) { if (!firoOn) return; let any = false;
  for (const c of fireList) { if (FIRE[c] <= 0) { FIRO[c] = 0; continue; } if (FIRO[c]) { any = true; continue; }
    for (let k = 0; k < 4; k++) { const t = c + NBZ[k] * GW + NBX[k]; if (FIRO[t] && FIRE[t] > 0) { FIRO[c] = 1; any = true; break; } } }
  if ((firoT += dt) >= 0.5) { firoT = 0; const hot = t => FIRO[t] && FIRE[t] > 0;
    for (const b of BLDS) { if (b.gone || b.burn) continue; let h = false;
      for (let k = -1; k <= b.size && !h; k++) for (const t of [(b.z0 - 1) * GW + b.x0 + k, (b.z0 + b.size) * GW + b.x0 + k, (b.z0 + k) * GW + b.x0 - 1, (b.z0 + k) * GW + b.x0 + b.size]) if (t >= 0 && t < NC && hot(t)) { h = true; break; }
      if (h && Math.random() < 0.5) blazeStart(b); }
    for (const c of PALS) { if (!(PALHP[c] > 0) || PALT[c] === 2 || WFIRE[c] > 0) continue;
      if (hot(c - 1) || hot(c + 1) || hot(c - GW) || hot(c + GW)) wallFire(c); } }
  if (!any) firoOn = false; }
// морозная (снег): раз в 0,5 с гасит огонь вокруг — траву, стену, пожар постройки; костёр рядом гаснет на cold с
let campCold = false;
function frostStep(i, x, z) { if (VT[i] > time) return; VT[i] = time + 0.5; const V = VIDY.frost, R = V.r;
  for (let zz = Math.floor(z - R); zz <= z + R; zz++) for (let xx = Math.floor(x - R); xx <= x + R; xx++) { if (xx < 0 || zz < 0 || xx >= GW || zz >= GH) continue;
    const c = zz * GW + xx; if (FIRE[c] > 0) FIRE[c] = 0; if (WFIRE[c] > 0) { WFIRE[c] = 0; WWET[c] = time + WALLFIRE.wet; } }
  for (const b of BURNS) if (b.burn && Math.hypot(b.x0 + b.size / 2 - x, b.z0 + b.size / 2 - z) < R + b.size / 2) { b.burn = false; b.ext = 0; b.wetT = time + BLAZE.wet; }
  for (const b of BLDS) if (b.kind === "camp" && !b.gone && !(b.coldT > time) && Math.hypot(b.x0 + b.size / 2 - x, b.z0 + b.size / 2 - z) < V.camp + b.size / 2) {
    b.coldT = time + V.cold; campCold = true; visDirty = true; alertAt("frost", b.x0 + b.size / 2, b.z0 + b.size / 2);
    if (!vSaid("frostCamp")) hint(`${vIcon("frost")}<b>Морозные погасили костёр.</b> Света нет, пока не уйдут: скрытных не видно, стрелки бьют вслепую.`); } }
// костёр снова горит, когда холод прошёл
function campColdTick() { if (!campCold) return; campCold = false;
  for (const b of BLDS) if (b.coldT) { if (b.coldT > time) campCold = true; else { b.coldT = 0; visDirty = true; } } }
// зарытая скрытная (пустыня): встаёт, когда рядом в 5 × 5 клетках не меньше crowd тварей
function buryCrowd(c) { let k = 0; for (let dz = -2; dz <= 2; dz++) for (let dx = -2; dx <= 2; dx++) k += DEN[c + dz * GW + dx]; return k; }
/* обвальщик (каньон): у гряды — роет скалу толпой (в то место рядом, где нарыто больше; DIG, как подкоп), обвал — rockFall.
   Возвращает true, если роет (стоит). */
let fallN = 0, rubL = [];
function fallStep(i, c, dt) { const V = VIDY.fall; if (fallN >= V.per) return false; let s = -1;
  for (let k = 0; k < 8; k++) { const t = c + NBZ[k] * GW + NBX[k]; if (KT[t] === 1 && !PASS[t] && (s < 0 || DIG[t] > DIG[s])) s = t; }
  if (s < 0) return false;
  if (!DIG[s]) digL.push(s); DIG[s] += dt; alertAt("fall", s % GW + 0.5, ((s / GW) | 0) + 0.5);
  if (DIG[s] >= V.need) rockFall(s, c);
  return true; }
/* обвал: скалы в r клетках от s уходят (проход в гряде — навсегда, как выработка рудника, run.mined), камни ложатся на pile клеток
   свободной земли у обвальщика (c) — к утру завал разобран. Путь орде и обозам — заново. */
function rockFall(s, c) { const V = VIDY.fall, sx = s % GW, sz = (s / GW) | 0; fallN++;
  for (let dz = -2; dz <= 2; dz++) for (let dx = -2; dx <= 2; dx++) { const t = s + dz * GW + dx; if (dx * dx + dz * dz <= V.r * V.r && KT[t] === 1 && !PASS[t]) { DIG[t] = 0; mineRock(t); } }
  const q = [c], seen = new Set(q); let put = 0;
  for (let h = 0; h < q.length && put < V.pile && h < 200; h++) { const u = q[h];
    if (PASS[u] && !(PALHP[u] > 0) && !BID[u] && !inKeep(u % GW, (u / GW) | 0) && Math.hypot(u % GW - sx, ((u / GW) | 0) - sz) > V.r + 0.5) {
      KT[u] = 1; PASS[u] = 0; HT[u] = 6; CAN[u] = 0; rubL.push(u); terrainDirty = true; tMark(u); shBroke.push(u); tint(u, [150, 96, 70], 0.6); put++; }
    for (let k = 0; k < 4; k++) { const t = u + NBZ[k] * GW + NBX[k]; if (!seen.has(t) && t > GW && t < NC - GW) { seen.add(t); q.push(t); } } }
  if (typeof fTerr !== "undefined") fTerr = true;
  computeCart(); startJob(); bigDirty = true;
  for (let j = 0; j < 14; j++) debris(sx + 0.5, 4, sz + 0.5, (Math.random() - 0.5) * 12, 4 + Math.random() * 8, (Math.random() - 0.5) * 12, 0.7, 0.8, L3(170, 100, 70));
  SND.play("wall_break_stone", { at: [sx, sz] }); alertAt("fall", sx + 0.5, sz + 0.5);
  if (!vSaid("fall")) hint(`${vIcon("fall")}<b>Обвал!</b> Обвальщики прорыли гряду: в ней проход, а камни завалили дорогу рядом. К утру завал разберут, проход останется.`); }

/* ---------- по ночам ---------- */
// раз за забег: подсказка о виде (run.vidSaid)
const vSaid = key => { if (!run) return true; const s = run.vidSaid || (run.vidSaid = {}); if (s[key]) return true; s[key] = 1; return false; };
// утро (startNight): подкопы засыпаны, стена не горит, камни упали
function vidyMorning() { for (const c of digL) { DIG[c] = 0; TUN[c] = 0; } digL = [];
  for (const c of wfL) WFIRE[c] = 0; wfL = []; WWET.fill(0);
  for (const c of boomL) BOOMC[c] = 0; boomL = []; boomN = []; ROCKS = [];
  // завалы обвальщиков разобраны, костры снова горят
  for (const u of rubL) { KT[u] = 0; PASS[u] = 1; HT[u] = 0; terrainDirty = true; tMark(u); } if (rubL.length) { computeCart(); computeFlow(false); } rubL = []; fallN = 0;
  for (const b of BLDS) b.coldT = 0; campCold = false; FIRO.fill(0); firoOn = false; }
// вечер (toNight): сколько каких этой ночью; поле набега; гнёзда снова выпускают; новые виды — подсказкой
function vidyDusk() { vidyPlan(run.night, N);
  // большие твари этой ночи (sim/boss.js)
  bossPlan(run.night);
  for (const b of NESTS) if (b.nest) { b.nest.out = 0; b.nest.t = 0; }
  if (VLEFT[VIDY.red.id]) computeRaid();
  const nw = Object.keys(VIDY).filter(k => VLEFT[VIDY[k].id] > 0 && !(run.vidSeen && run.vidSeen[k]));
  if (!nw.length) return;
  run.vidSeen = run.vidSeen || {}; for (const k of nw) run.vidSeen[k] = 1;
  setTimeout(() => hint(nw.map(k => `${vIcon(k)}<b>${VIDY[k].one.split(" — ")[0]}</b> — ${VIDY[k].one.split(" — ").slice(1).join(" — ")}`).join("<br>")), 6500); }
// шаг ночи (sim/step.js)
function vidyTick(dt) { wallFireTick(dt); rocksTick(dt); campColdTick(); firoTick(dt); bossSpawnTick();
  if (raidDirty && time - raidAt > 3) computeRaid(); }

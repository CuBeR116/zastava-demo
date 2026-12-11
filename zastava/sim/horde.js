"use strict";
/* Орда: появление, смерть, движение тварей. */

/* Откуда идёт волна: со своей стороны — у кромки открытой земли, ближней к краю карты, откуда до крепости есть путь
   (06.12.2026: лес тварям не путь — у самого края карты лесная кайма, выходят из неё у ущелий и лугов). */
function spawnCells(from = sides) { const out = [], edgeOf = (sd, x, z) => sd === "N" ? z : sd === "S" ? GH - 1 - z : sd === "W" ? x : GW - 1 - x;
  for (const sd of from) { let lo = 1e9;
    for (let c = 0; c < NC; c++) if (PASS[c] && !FOR[c] && reachable(c)) lo = Math.min(lo, edgeOf(sd, c % GW, (c / GW) | 0));
    for (let c = 0; c < NC; c++) if (PASS[c] && !FOR[c] && reachable(c) && edgeOf(sd, c % GW, (c / GW) | 0) <= lo + 24) out.push(c); }
  return out; }

/* ---------- твари ---------- */
/* Несколько источников за ночь (08.12.2026: передовые орды и стаи логов, sim/night.js): у каждого свой счёт left и свои клетки
   выхода cells; стая выходит из случайного ещё не пустого. В ночь орды очередь пуста — всё из SPAWN, как раньше. */
let SPAWNQ = [];
function spawn(dt) {
  if (!pending || !SPAWN.length) return;
  if (STRIKES.length) strikeTick(dt);
  // hold — удар ещё не объявлен (проба «удары»): его твари ждут за краем
  const live = SPAWNQ.filter(q => q.left > 0 && !q.hold), src = live.length ? live[(Math.random() * live.length) | 0] : null, cells = src ? src.cells : SPAWN;
  if (!src && SPAWNQ.some(q => q.left > 0)) return;
  spawnAcc += dt * Math.max(80, N / (MASSA.on ? MASSA.rate : 60));
  /* стаей (HORDE_PACK): ждём, пока накопится на стаю (или остаток), и выпускаем её разом из одной точки в круге */
  // проба «масса» (MASSA, data/balance.js): валами покрупнее и поплотнее, скорость у всех одна
  const MP = MASSA.on ? MASSA : HORDE_PACK;
  const G = Math.min(pending, src ? src.left : pending, Math.max(HORDE_PACK.min, Math.min(MP.max, Math.round(N / MP.div))));
  if (spawnAcc < G) return;
  spawnAcc -= G;
  const c0 = cells[(Math.random() * cells.length) | 0], x0 = c0 % GW + 0.5, z0 = ((c0 / GW) | 0) + 0.5, R = 2 + Math.sqrt(G / (Math.PI * MP.dens));
  const v0 = MASSA.on ? (T_SPD[0] + T_SPD[1]) / 2 : T_SPD[0] + Math.random() * (T_SPD[1] - T_SPD[0]);
  // строй (STROY): группа — ближний к точке выхода край карты и источник
  const ex = [((c0 / GW) | 0), GH - 1 - ((c0 / GW) | 0), c0 % GW, GW - 1 - c0 % GW], gid = Math.min(255, ex.indexOf(Math.min(...ex)) + 4 * (src ? SPAWNQ.indexOf(src) + 1 : 0));
  for (let g = 0, tries = 0; g < G && pending && tries < G * 6; tries++) {
    const a = Math.random() * 6.2832, r = R * Math.sqrt(Math.random()) * (1 + tries / G * 0.3), x = x0 + Math.cos(a) * r, z = z0 + Math.sin(a) * r;
    if (x < 1 || z < 1 || x >= GW - 1 || z >= GH - 1) continue;
    const c = (z | 0) * GW + (x | 0); if (!PASS[c] || FOR[c] || DEN[c] > 3 || !reachable(c)) continue;
    DEN[c]++; g++;
    const i = n++; pending--; if (src) src.left--; X[i] = x; Z[i] = z; BRN[i] = 0; SRC[i] = 1; GRP[i] = gid; HMUL[i] = 1; HPD[i] = 0;
    FRZ[i] = STN[i] = 0; CAR[i] = HIT[i] = 0; SW[i] = 0; WET[i] = 0; TARD[i] = SLX[i] = SLZ[i] = 0; RPX[i] = RTG[i] = NaN; GPH[i] = Math.random() * 6.283;
    const big = (N - pending) % BIG_EVERY === 0; KIND[i] = big ? 1 : 0; HP[i] = big ? BIG_HP : T_HP;
    SPD[i] = CM * (big ? BIG_SPD : v0 * (1 + (Math.random() - 0.5) * 2 * MP.spd));
    // вид (VIDY, sim/vidy.js): у мелких — по расписанию ночи
    vidySet(i, big ? 0 : vidyPick()); }
}
function remove(i) { const j = --n;
  SECI[i] = SECI[j];
  ROT[i] = ROT[j];
  X[i] = X[j];
  Z[i] = Z[j];
  HP[i] = HP[j];
  SPD[i] = SPD[j];
  KIND[i] = KIND[j];
  BRN[i] = BRN[j];
  SRC[i] = SRC[j];
  GRP[i] = GRP[j];
  HMUL[i] = HMUL[j];
  HPD[i] = HPD[j];
  VID[i] = VID[j];
  VT[i] = VT[j];
  VA[i] = VA[j];
  if (RPX) { RPX[i] = RPX[j]; RPZ[i] = RPZ[j]; RPY[i] = RPY[j]; RTG[i] = RTG[j]; GPH[i] = GPH[j]; }
  if (FRZ) { FRZ[i] = FRZ[j]; STN[i] = STN[j]; CAR[i] = CAR[j]; HIT[i] = HIT[j]; SW[i] = SW[j]; WET[i] = WET[j]; TARD[i] = TARD[j]; SLX[i] = SLX[j]; SLZ[i] = SLZ[j]; } }
const BODY = [L3(46, 24, 62), L3(58, 30, 74), L3(38, 20, 52)], BIGB = L3(30, 16, 40), CORPSE = [40, 22, 44];
function kill(i) {
  // горящая смоляная — взрывается (VIDY.tar, sim/vidy.js)
  if (VID[i] === 3 && BRN[i] > 0) tarBoom(X[i], Z[i]);
  // большая тварь: матка — выводок слабеет (sim/boss.js)
  if (VID[i] >= 16) bossDeath(i);
  if (trophyYards.length) for (const b of trophyYards) { const dx = X[i] - b.x0 - b.size / 2, dz = Z[i] - b.z0 - b.size / 2;
    if (dx * dx + dz * dz < SUP.trophy.reach ** 2) { const t = (KIND[i] ? 3 : 0.15) * lvMul(b);
      b.tro = (b.tro || 0) + t;
      run.trophies = (run.trophies || 0) + t;
      if (KIND[i]) { run.fangs = (run.fangs || 0) + 1; SND.play("trophy_fang"); }
      break; } }   // ловчий двор
  { const at = [X[i], Z[i]];
    // гибнут десятками — пачками
    if (KIND[i]) SND.play("die_big", { at }); else SND.many(BRN[i] > 0 ? "burn_die" : "die_small", "die_pack", { at }); }
  kills[SRC[i]]++; const c = (Z[i] | 0) * GW + (X[i] | 0);
  if (BRN[i] > 0) { BURNT[c] = 0; FUEL[c] = Math.max(FUEL[c], 150); ignite(c); }   // горящая туша — тоже топливо: догорает и поджигает соседей
  if (SRC[i] === 0) tint(c, [28, 22, 22], 0.5); else { tint(c, CORPSE, 0.45);
    if (SRC[i] <= 2 && dn < D_MAX - 4) { const b = BODY[i % 3];
      for (let j = 0; j < (KIND[i] ? 6 : 2); j++) debris(X[i], 0.5, Z[i], (Math.random() - 0.5) * 14, 5 + Math.random() * 12, (Math.random() - 0.5) * 14, 0.45, 1.2, b); } }
  remove(i);
}
/* Загонная упёрлась в узкую щель: грызёт бревно у щели — ближайшее к точке перед мордой. Так щель расширяется до прохода. */
function bigBite(t, x, z, fx, fz) { const ax = x + fx * 1.6, az = z + fz * 1.6, x0 = t % GW, z0 = (t / GW) | 0; let best = -1, bd = 1e9;
  for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const u = (z0 + j) * GW + x0 + i; if (PALHP[u] <= 0) continue;
    const d = (x0 + i + 0.5 - ax) ** 2 + (z0 + j + 0.5 - az) ** 2; if (d < bd) { bd = d; best = u; } }
  return best; }
const KEEP_ZONE = KEEP.r + 2.5;
const nearKeep = (x, z) => Math.max(Math.abs(x - CX - 0.5), Math.abs(z - CZ - 0.5)) <= KEEP_ZONE;
let simTick = 0;
// тревоги со стрелкой (render/heat.js, alertAt): до 4 разных мест за шаг (дальше 24 клеток друг от друга)
const alNote = (A, x, z) => { if (A.length >= 4) return; for (const q of A) if ((q[0] - x) ** 2 + (q[1] - z) ** 2 < 576) return; A.push([x, z]); };
/* Проба «масса» — сбор перед броском (MASSA.gap, wait, rush): в gap клетках от своих стен и построек твари останавливаются и
   копятся — толпа расползается вдоль этой черты; набрался вал (0,8 вала выхода или 0,6 живых) или прошло wait секунд —
   бросок: rush секунд черта открыта, идут все разом. Потом копится следующий вал. Тех, кого тянет приманка, черта не держит.
   MGD — поле «близко к своему»: 0 — далеко, иначе расстояние + 1; пересчёт раз в 2 с ночи (стены ломают). */
const MGD = new Uint8Array(NC);
let mgAt = -1e9, mgT = 0, mgRush = 0, mgG = 0;
function massaField() { MGD.fill(0); const q = aroundKeep(c => PASS[c]);
  for (const c of PALS) if (PALHP[c] > 0) q.push(c);
  for (const c of q) MGD[c] = 1;
  for (let h = 0; h < q.length; h++) { const c = q[h], d = MGD[c]; if (d > MASSA.gap) continue;
    for (let k = 0; k < 4; k++) { const t = c + NBZ[k] * GW + NBX[k]; if (t < 0 || t >= NC || MGD[t] || !PASS[t]) continue; MGD[t] = d + 1; q.push(t); } } }
/* Строй (STROY, data/balance.js): GRP — группа твари (spawn); HLO и HHI — граница передних и отставших группы по DIST (−1 и 1e12 —
   не держать), HSP — разброс группы от головы (5 %) до хвоста (95 %) в клетках, HCN — сколько в ней идёт строем, HNR — сколько
   уже у черты. HGD — поле «близко к своему» (стены, постройки, крепость ближе STROY.near): там строя нет. Гистограмма — HB корзин
   между ближней и дальней тварью группы, два прохода по тварям без сортировки. HMUL — множитель скорости твари до следующего
   пересчёта: третий проход здесь, а не в move (там — одно чтение; проверка каждой твари в move на 150 000 — +0,5 мс на шаг). */
let GRP = new Uint8Array(1), HMUL = new Float32Array(1), HPD = new Float32Array(1), herdAt = -1e9;
const HB = 128, HGD = new Uint8Array(NC), HLO = new Float64Array(256), HHI = new Float64Array(256), HSP = new Float32Array(256), HCN = new Int32Array(256), HNR = new Int32Array(256),
  HMN = new Float64Array(256), HMX = new Float64Array(256), HBIN = new Int32Array(256 * HB),
  /* ход ядра группы (между долями lo и hi прошлого пересчёта) — сколько DIST в секунду оно проходит на деле: HPD — DIST твари на
     прошлом пересчёте (0 — не было), HC0, HC1 — границы ядра, HVS и HVN — сумма и счёт, HV — средний. Именно ход, а не SPD:
     в толпе тварь идёт вдвое медленнее своей скорости (теснота впереди), свободная голова — в полную (проверено 10.12: ночь
     20 000, на 42 с ядро 2,7 клетки в секунду при SPD 5,6) — по SPD придержанная голова всё равно уходила вперёд. */
  HC0 = new Float64Array(256), HC1 = new Float64Array(256).fill(1e12), HVS = new Float64Array(256), HVN = new Int32Array(256), HV = new Float32Array(256);
// не держит строй: загонная, тянет приманка, у своего, без пути
// и виды со своим ходом (VFREE, sim/vidy.js: красные гончие, летучие, метатели)
const herdFree = (i, c) => KIND[i] || VFREE[VID[i]] || LD[c] !== LINF || HGD[c] || DIST[c] >= 0x3fffffff;
function herdTick() { const dT = time - herdAt; herdAt = time; const vOk = dT > 0.05 && dT < 3;
  HGD.fill(0); const q = aroundKeep(c => PASS[c]);
  for (const c of PALS) if (PALHP[c] > 0) q.push(c);
  for (const c of q) HGD[c] = 1;
  for (let h = 0; h < q.length; h++) { const c = q[h], d = HGD[c]; if (d > STROY.near) continue;
    for (let k = 0; k < 4; k++) { const t = c + NBZ[k] * GW + NBX[k]; if (t < 0 || t >= NC || HGD[t] || !PASS[t]) continue; HGD[t] = d + 1; q.push(t); } }
  HCN.fill(0); HNR.fill(0); HMN.fill(Infinity); HMX.fill(-Infinity); HBIN.fill(0); HVS.fill(0); HVN.fill(0);
  for (let i = 0; i < n; i++) { const c = (Z[i] | 0) * GW + (X[i] | 0), g = GRP[i];
    if (herdFree(i, c)) { if (!KIND[i] && HGD[c]) HNR[g]++; HPD[i] = 0; continue; }
    const d = DIST[c]; HCN[g]++; if (d < HMN[g]) HMN[g] = d; if (d > HMX[g]) HMX[g] = d;
    // путь пересчитали (сломали стену) — DIST скачет: такие шаги не в счёт
    if (vOk && HPD[i] > 0 && d >= HC0[g] && d <= HC1[g]) { const v = (HPD[i] - d) / dT; if (v > -200 && v < 400) { HVS[g] += v; HVN[g]++; } }
    HPD[i] = d; }
  for (let i = 0; i < n; i++) { const c = (Z[i] | 0) * GW + (X[i] | 0); if (herdFree(i, c)) continue;
    const g = GRP[i], w = (HMX[g] - HMN[g]) / HB || 1; HBIN[g * HB + Math.min(HB - 1, ((DIST[c] - HMN[g]) / w) | 0)]++; }
  for (let g = 0; g < 256; g++) { HLO[g] = -1; HHI[g] = 1e12; HSP[g] = 0; HV[g] = HVN[g] ? HVS[g] / HVN[g] : 0; HC0[g] = 0; HC1[g] = 1e12; if (!HCN[g]) continue;
    const w = (HMX[g] - HMN[g]) / HB || 1, at = p => { const k = p * HCN[g]; for (let b = 0, s = 0; b < HB; b++) { s += HBIN[g * HB + b]; if (s >= k) return HMN[g] + (b + 1) * w; } return HMX[g]; };
    HSP[g] = (at(0.95) - at(0.05)) / 10; HC0[g] = at(STROY.lo); HC1[g] = at(STROY.hi); if (HCN[g] + HNR[g] < STROY.min || HVN[g] < 10) continue;
    // дошла до черты доля go — передних больше не держат, только подтягивают хвост; держат — оторвавшихся больше чем на gap клеток
    if (HNR[g] < STROY.go * (HCN[g] + HNR[g])) HLO[g] = at(STROY.lo) - STROY.gap * 10;
    HHI[g] = at(STROY.hi); }
  // оторвавшийся вперёд ждёт, отставший нагоняет
  const r = 1 / (STROY.ramp * 10), kf = STROY.fast - 1;
  // загонная в счёт строя не идёт и не нагоняет, но вперёд строя не уходит (иначе обгоняла придержанную голову: проверено 10.12)
  for (let i = 0; i < n; i++) { const c = (Z[i] | 0) * GW + (X[i] | 0), big = KIND[i]; if (big ? LD[c] !== LINF || HGD[c] || DIST[c] >= 0x3fffffff : herdFree(i, c)) { HMUL[i] = 1; continue; }
    // впереди — не быстрее хода ядра × k (не ниже slow от своей; голова на свободной дороге идёт со своей скоростью): не уходит вперёд и не запирает колонну
    const g = GRP[i], d = DIST[c]; HMUL[i] = d < HLO[g] ? 1 - Math.min(1, (HLO[g] - d) * r) * (1 - Math.min(1, Math.max(STROY.slow, HV[g] * STROY.k / (10 * SPD[i]))))
      : d > HHI[g] && !big ? 1 + Math.min(1, (d - HHI[g]) * r) * kf : 1; } }
function move(dt) {
  DEN.fill(0); HOT.fill(0);
  if (STROY.on && (time - herdAt > STROY.every || time < herdAt)) herdTick();
  // проба «масса»: черта сбора; малые ночи (меньше VAN.near) идут без сбора
  if (time < mgAt) { mgAt = -1e9; mgT = mgRush = mgG = 0; }
  const MH = MASSA.on && MASSA.wait > 0 && N >= VAN.near; let mgB = 0, mgIn = 0;
  if (MH) { if (time - mgAt > 2) { massaField(); mgAt = time; } if (mgRush > 0) mgRush -= dt; }
  const hold = MH && mgRush <= 0;
  // огонь поджигателей (FIRO, sim/vidy.js) орду не поджигает и не жжёт: иначе степной пожар выкашивал свою орду (11.12: 2555 из 3000)
  for (const c of fireList) if (!FIRO[c]) HOT[c] = 2;
  // взрывы смоляных прошлого шага — в BOOMC (sim/vidy.js); горящая стена толпу не поджигает (иначе пожар по всей толпе у стены)
  boomSwap(); const boomOn = boomL.length > 0;
  // глушители этого шага — заново (bossStep, sim/boss.js)
  SIL.length = 0;
  for (let i = 0; i < n; i++) { const c = (Z[i] | 0) * GW + (X[i] | 0); DEN[c] += KIND[i] ? 4 : 1; if (BRN[i] > 0 && HOT[c] < 250) HOT[c]++; if (MH && MGD[c]) mgIn++; }
  if ((heapAcc += dt) >= 0.1) { heapTick(heapAcc); heapAcc = 0; }   // куча у стен — от плотности этого шага
  // проба «масса»: расталкивание, торможение о передних, укус стены, охота лечь в кучу, боковой снос; урон крепости — по сторонам
  const PK = MASSA.on ? MASSA.pk : 3.5, AH = MASSA.on ? MASSA.ahead : 0.35, BT = MASSA.on ? MASSA.bite : 1, JN = CLIMB.join * (MASSA.on ? MASSA.join : 1), LN = MASSA.on ? MASSA.lane : 0, pressF = [0, 0, 0, 0];
  // где лезут на стену и где грызут постройку — для тревог со стрелкой
  const alCl = [], alBt = [];
  const JIT = 3.5; let press = 0, biteW = 0, biteS = 0; simTick++;   // biteW/biteS — сколько грызут дерево и камень (звук)
  /* Уровень детализации (решено автором 02.12.2026: «100 000 сразу»; по журналу A53 — упор в процессор, в этот цикл): тварь
     у кадра (до 40 клеток за краем) или когда камера далеко — шаг через раз с двойным временем; дальше за кадром — каждый
     4-й шаг с учетверённым; горящих и стоящих в огне — всегда каждый шаг. В кадре — каждый шаг. */
  const vx0 = VIEW.x0, vx1 = VIEW.x1, vz0 = VIEW.z0, vz1 = VIEW.z1, allHalf = VIEW.far, FAR = 40;
  let lit = false;   // есть ли тварь в освещённой части карты (для перемотки подхода, MARCH)
  for (let i = n - 1; i >= 0; i--) {
    let x = X[i], z = Z[i]; const xi = x | 0, zi = z | 0, c = zi * GW + xi;
    if (!lit && VIS[c] >= 51) lit = true;
    // вид твари (VIDY, sim/vidy.js); взрыв смоляной рядом — урон и огонь (летучих и огненных не достаёт, мокрые не горят; в дождь не поджигает — WXF.creCatch)
    const vd = VID[i];
    if (boomOn && BOOMC[c] > 0 && !(VIMM[vd] & 10)) { HP[i] -= BOOMC[c]; SRC[i] = 0; if (!(VIMM[vd] & 4) && WXF.creCatch > 0) BRN[i] = BURN.dur; }
    let dt2 = dt;
    if ((allHalf || x < vx0 || x > vx1 || z < vz0 || z > vz1) && BRN[i] <= 0 && (FIRE[c] <= 0 || FIRO[c]) && HP[i] > 0 && vd < 16) {
      if (x < vx0 - FAR || x > vx1 + FAR || z < vz0 - FAR || z > vz1 + FAR) { if (((i + simTick) & 3) !== 0) continue; dt2 = dt * 4; }
      else { if ((i ^ simTick) & 1) continue; dt2 = dt * 2; } }
    // большая тварь (sim/boss.js): свой счёт урона, матка рожает, прыгун прыгает
    if (vd >= 16) { if (bossStep(i, x, z, c, dt2)) { if (HP[i] <= 0) kill(i); continue; } }
    // летучая: напрямик к крепости над стенами и лесом; огонь травы её не достаёт
    if (vd === 7) { if (HP[i] <= 0) { kill(i); continue; }
      if (nearKeep(x, z)) { const ax = x - CX - 0.5, az = z - CZ - 0.5; press += KEEP.dps; pressF[Math.abs(ax) > Math.abs(az) ? (ax > 0 ? 0 : 1) : az > 0 ? 2 : 3] += KEEP.dps; }
      else { const dx = CX + 0.5 - x, dz = CZ + 0.5 - z, l = Math.hypot(dx, dz) || 1, s = Math.min(l, SPD[i] * dt2); X[i] = x + dx / l * s; Z[i] = z + dz / l * s; }
      continue; }
    // мокрая: не горит и тушит траву под собой; мокрая всегда — холод своего круга держит её дольше (sim/forma.js)
    if (vd === 2) { if (FIRE[c] > 0) FIRE[c] = 0; BRN[i] = 0; if (WET[i] < 1) WET[i] = 1; }
    // огненной (VIDY.fire, VIMM 8) огонь не вредит; не загораются огненные и мокрые (VIMM 4)
    if (FIRE[c] > 0 && !(VIMM[vd] & 8) && !FIRO[c]) { HP[i] -= FIRE_DPS * dt; BRN[i] = BURN.dur; SRC[i] = 0; }
    if (BRN[i] > 0) { BRN[i] -= dt; HP[i] -= BURN.dps * dt; if (FUEL[c] && FIRE[c] <= 0 && Math.random() < 1.2 * dt) ignite(c); }
    else if (!KIND[i] && !(VIMM[vd] & 4)) { const hot = HOT[c] + HOT[c - 1] + HOT[c + 1] + HOT[c - GW] + HOT[c + GW];
      // в дождь твари друг друга не поджигают (WXF.creCatch, sim/weather.js; автор 11.12.2026)
      if (hot && Math.random() < CATCH * hot * WXF.creCatch * dt) { BRN[i] = BURN.dur; SRC[i] = 0; SND.many("burn_catch", null, { at: [x, z] }); } }
    // смоляная загорелась — через fuse секунд взрыв в толпе (kill взрывает), в огне — сразу
    if (vd === 3 && BRN[i] > 0 && (FIRE[c] > 0 || BRN[i] <= BURN.dur - VIDY.tar.fuse)) HP[i] = 0;
    if (HP[i] <= 0) { kill(i); continue; }
    /* твари местностей (VIDY_LAND, sim/vidy.js): поджигатель жжёт траву под собой, морозная гасит огонь вокруг, ледяную холод не
       держит, а огонь бьёт вдвое; обвальщик у гряды роет скалу (стоит) */
    if (vd >= 10) { if (vd === 10) ignitStep(i, c); else if (vd === 12) frostStep(i, x, z);
      else if (vd === 13) { FRZ[i] = 0; if (FIRE[c] > 0 || BRN[i] > 0) HP[i] -= ((FIRE[c] > 0 ? FIRE_DPS : 0) + (BRN[i] > 0 ? BURN.dps : 0)) * (VIDY.icy.fire - 1) * dt; }
      else if (vd === 15 && fallStep(i, c, dt2)) continue; }
    // пустыня: скрытная у стен зарывается в песок и встаёт, когда подошла толпа (или через wait с)
    if (vd === 4 && VA[i] !== 2 && landOf().bury) { const LB = landOf().bury;
      if (VA[i] === 1) { if (time > VT[i] || buryCrowd(c) >= LB.crowd) VA[i] = 2; else continue; }
      else if (HGD[c] && HGD[c] <= LB.near) { VA[i] = 1; VT[i] = time + LB.wait; continue; } }
    // метатель: цель в досягаемости — стоит и кидает камни (sim/vidy.js)
    if (vd === 6 && throwStep(i, x, z, dt2)) continue;
    const big = KIND[i], lure = LD[c] !== LINF;
    let fx = (lure ? LFX[c] : big ? FLXB[c] : FLX[c]) * I127, fz = (lure ? LFZ[c] : big ? FLZB[c] : FLZ[c]) * I127;
    // красная гончая: к обозу рядом или по полю набега к добывалке (sim/vidy.js)
    if (vd === 1 && redDir(x, z, c, dt2)) { fx = RDX; fz = RDZ; }
    // скалолаз (каньон): к крепости напрямик, через гряды
    const cl = vd === 14;
    if (cl) { const dx = CX + 0.5 - x, dz = CZ + 0.5 - z, l = Math.hypot(dx, dz) || 1; fx = dx / l; fz = dz / l; }
    const ahead = DEN[((z + fz * 1.3) | 0) * GW + ((x + fx * 1.3) | 0)];
    // строй (STROY.crowd): идущих строем вдали от своего теснота впереди тормозит слабее — колонна течёт, а не стоит в очереди (HPD > 0 — в строю)
    let sp = SPD[i] / (ahead > 1 ? 1 + AH * (STROY.on && HPD[i] > 0 ? STROY.crowd : 1) * (ahead - 1) : 1); if (BRN[i] > 0) sp *= 1.4; if (FOR[c]) sp *= FOREST_SLOW;
    // строй (STROY): множитель — из herdTick
    if (STROY.on) sp *= HMUL[i];
    // ледяная по льду — быстрее; скалолаз на скале — медленнее
    if (vd === 13 && FICE && FICE[c]) sp *= VIDY.icy.ice; else if (cl && KT[c] === 1) sp *= VIDY.climb.rock;
    // свой круг: вода, смола, лёд, оглушение, ладонь; подъём на насыпь — медленно, и роют её (sim/forma.js)
    if (FGOF) { const k = fCreature(i, c, dt2); if (HP[i] <= 0) { kill(i); continue; } if (!k) continue; sp *= k;
      const t = ((z + fz * 0.8) | 0) * GW + ((x + fx * 0.8) | 0); if (t !== c) sp *= fClimb(i, c, t, dt2); }
    // подкопщик в подкопе (TUN, sim/vidy.js) — под стеной, а не на ней
    const dg = vd === 5, tun = dg && TUN[c] > 0;
    const onW = !big && !tun && PALHP[c] > 0 && PALT[c] !== 2, hc = HEAP[c];   // на стене — ползёт поверху; с кучи — лезет на стену
    if (onW) sp *= CLIMB.slow; else if (tun) sp *= VIDY.dig.slow;
    // свой ряд (проба «масса»): снос поперёк пути, у каждой твари свой — от −LN до +LN клеток в секунду; у стен и крепости — нет
    const ln = LN && !lure && DIST[c] > 60 && DEN[c] > 1 ? LN * Math.min(1, (DEN[c] - 1) / MASSA.crowd) * (((i * 0.6180339887) % 1) * 2 - 1) : 0;
    const vx = fx * sp - fz * ln + (DEN[c - 1] - DEN[c + 1]) * PK + (Math.random() - 0.5) * JIT, vz = fz * sp + fx * ln + (DEN[c - GW] - DEN[c + GW]) * PK + (Math.random() - 0.5) * JIT;
    const nx = x + vx * dt2, nz = z + vz * dt2; let bite = -1;
    // загонной — только туда, где по сторонам нет брёвен
    const can = t => t === c || (!(hold && !lure && MGD[t] && !MGD[c] && ++mgB) && (PASS[t] || (cl && KT[t] === 1)) && (!FOR[t] || FOR[c] || cl) && (!PALHP[t] ? (!big || !WCOST[t] || WCOST[c]) : PALT[t] !== 2 && (onW || (dg && TUN[t] > 0) || (!big && hc > 0 && hc >= wallHt(t) - 0.4))));
    const cx = zi * GW + (nx | 0); if (can(cx)) x = nx; else if (PALHP[cx]) bite = cx; else if (big && WCOST[cx]) bite = bigBite(cx, x, z, fx, fz);
    const cz = (nz | 0) * GW + (x | 0);
    if (can(cz)) z = nz; else if (bite < 0 && PALHP[cz]) bite = cz; else if (bite < 0 && big && WCOST[cz]) bite = bigBite(cz, x, z, fx, fz);
    // смоляная у стены или постройки — вспыхивает (не в счёт убитых); подкопщик у стены копает, а не грызёт и не ложится в кучу
    if (bite >= 0 && vd === 3) { tarBoom(x, z, true); remove(i); continue; }
    // таран: не грызёт, а бьёт — раз в несколько секунд сносит кусок (sim/boss.js)
    if (bite >= 0 && vd === 16) { ramHit(i, bite); X[i] = x; Z[i] = z; continue; }
    // огненная у стены — частокол вокруг загорается, сама грызёт дальше (sim/vidy.js)
    if (bite >= 0 && vd === 9 && PALT[bite] !== 2) fireRing(i, x, z);
    if (bite >= 0 && dg && PALT[bite] !== 2) { const t = digAt(bite, dt2, c);
      // готовый подкоп рядом — лезет в него
      // в пустыне — выходят дальше, за стеной (sandOut)
      if (t >= 0) { const u = sandOut(t, c); x = u % GW + 0.5; z = ((u / GW) | 0) + 0.5; }
      X[i] = x; Z[i] = z; continue; }
    if (bite >= 0 && !big && PALT[bite] !== 2 && hc < wallHt(bite) - 0.4 && Math.random() < JN * dt2) { heapAdd(c);
      run.heaped = (run.heaped || 0) + 1;
      remove(i);
      continue; }   // легла в кучу
    if (bite >= 0) { if (PTIER[bite] >= 2) biteS++; else biteW++;
      // жители отбиваются (DEFEND, data/balance.js): грызут постройку — бьют её люди, и сами гибнут
      if (PALT[bite] === 2 && BID[bite]) { const bb = BLDS[BID[bite] - 1], men = !bWorks(bb) ? 0 : bb.kind === "house" ? (run.pop > 0 ? DEFEND.house : 0) : WORK[bb.kind] && !bb.closed ? bb.staff || 0 : 0;
        // удары жителей — на всех, кто грызёт эту постройку (сколько грызло прошлый шаг, DOMINO)
        bb.bt = (bb.bt || 0) + 1; alNote(alBt, bb.x0 + bb.size / 2, bb.z0 + bb.size / 2);
        if (men > 0) { HP[i] -= DEFEND.per * men / Math.max(1, bb.btp || 1) * dt2; SRC[i] = 11;
          if (Math.random() < DEFEND.risk * (big ? 4 : 1) * dt2 && popLose(1, bb.kind === "house" ? "home" : "work")) UI.floatAt(bb.x0 + bb.size / 2, bb.z0 + bb.size / 2, `<b class="bad">−1 жит.</b>`, 0); } }
      // постройку — быстрее стены (DOMINO)
      PALHP[bite] -= (KIND[i] ? KEEP.bigDps : KEEP.dps) * BT * (PALT[bite] === 2 ? DOMINO.bite : 1) * dt2;
      if (PALHP[bite] <= 0) breakPal(bite); }
    if (!onW && !big && hc > 0 && PALHP[(z | 0) * GW + (x | 0)] > 0) { climbed++; alNote(alCl, x, z); }   // залезла на стену
    /* проба «пожар» (BLAZE, sim/fire.js): тварь вплотную к постройке — может её поджечь (проверено 09.12: перелезшие стену
       идут мимо домов прямо к крепости и построек не грызут — поджог только при укусе не случался ни разу) */
    // своё гнездо (sim/vidy.js) твари не поджигают
    if (BLAZE.on) { const t = BID[c - 1] || BID[c + 1] || BID[c - GW] || BID[c + GW]; if (t && !BLDS[t - 1].nest && Math.random() < BLAZE.catchK * WXF.catchK * dt2) blazeStart(BLDS[t - 1]); }
    X[i] = x; Z[i] = z;
    // красные гончие крепость не трогают
    if (vd !== 1 && nearKeep(x, z)) { const d = KIND[i] ? KEEP.bigDps : KEEP.dps, ax = x - CX - 0.5, az = z - CZ - 0.5; press += d;
      pressF[Math.abs(ax) > Math.abs(az) ? (ax > 0 ? 0 : 1) : az > 0 ? 2 : 3] += d; }
  }
  marchLit = lit;
  for (const q of alCl) alertAt("climb", q[0], q[1]);
  for (const q of alBt) alertAt("bite", q[0], q[1]);
  for (const b of BLDS) { b.btp = b.bt || 0; b.bt = 0; }
  if (MH) { mgG = Math.max(mgG * 0.9, mgB / 2);
    if (hold) { if (mgG >= 1) mgT += dt; const G = Math.max(HORDE_PACK.min, Math.min(MASSA.max, Math.round(N / MASSA.div)));
      if (mgG >= Math.max(1, Math.min(G * 0.8, (n - mgIn) * 0.6)) || mgT >= MASSA.wait) { if (mgG >= 40) SND.play("horde_howl"); mgRush = MASSA.rush; mgT = 0; mgG = 0; } } }
  atKeep = MASSA.on ? pressF.reduce((a, v) => a + Math.min(v, KEEP.max), 0) : Math.min(press, KEEP.max); keepHP -= atKeep * dt; SA.biteW = biteW; SA.biteS = biteS;
  if (climbed && climbSaid !== run.night) { climbSaid = run.night;
    hint("<b>Твари лезут по головам через стену.</b> Где их скопилось много, куча дорастает до верха — выше стена, выше нужна куча. Загонные не лезут, а ломают; огонь по куче жжёт всех разом."); }
  if (press > 0 && (guardAcc += GUARDS * dt) >= 1) { guardAcc -= 1;   // стража на крепости: камень в первый ряд, без этера
    // летучих камень не достаёт
    for (let i = n - 1; i >= 0; i--) if (VID[i] !== 7 && nearKeep(X[i], Z[i])) { HP[i] -= 40 * (VID[i] === 11 ? VIDY.shell.arrow : 1);
      SRC[i] = 4;
      SND.play("keep_stones", { at: [X[i], Z[i]] });
      debris(X[i], 3, Z[i], 0, -4, 0, 0.6, 0.4, L3(150, 140, 130));
      break; } }
}

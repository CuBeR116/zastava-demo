"use strict";
/* Орда: появление, смерть, движение тварей. */

/* Откуда идёт волна: со своей стороны — у кромки открытой земли, ближней к краю карты, откуда до крепости есть путь
   (06.12.2026: лес тварям не путь — у самого края карты лесная кайма, выходят из неё у ущелий и лугов). */
function spawnCells() { const out = [], edgeOf = (sd, x, z) => sd === "N" ? z : sd === "S" ? GH - 1 - z : sd === "W" ? x : GW - 1 - x;
  for (const sd of sides) { let lo = 1e9;
    for (let c = 0; c < NC; c++) if (PASS[c] && !FOR[c] && reachable(c)) lo = Math.min(lo, edgeOf(sd, c % GW, (c / GW) | 0));
    for (let c = 0; c < NC; c++) if (PASS[c] && !FOR[c] && reachable(c) && edgeOf(sd, c % GW, (c / GW) | 0) <= lo + 24) out.push(c); }
  return out; }

/* ---------- твари ---------- */
function spawn(dt) {
  if (!pending || !SPAWN.length) return;
  spawnAcc += dt * Math.max(80, N / 60);
  while (spawnAcc >= 1 && pending) { spawnAcc--;
    const c = SPAWN[(Math.random() * SPAWN.length) | 0]; if (DEN[c] > 1) continue;
    const i = n++; pending--; X[i] = c % GW + Math.random(); Z[i] = ((c / GW) | 0) + Math.random(); BRN[i] = 0; SRC[i] = 1;
    const big = (N - pending) % BIG_EVERY === 0; KIND[i] = big ? 1 : 0; HP[i] = big ? BIG_HP : T_HP;
    SPD[i] = CM * (big ? BIG_SPD : T_SPD[0] + Math.random() * (T_SPD[1] - T_SPD[0])); }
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
  SRC[i] = SRC[j]; }
const BODY = [L3(46, 24, 62), L3(58, 30, 74), L3(38, 20, 52)], BIGB = L3(30, 16, 40), CORPSE = [40, 22, 44];
function kill(i) {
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
function move(dt) {
  DEN.fill(0); HOT.fill(0);
  for (const c of fireList) HOT[c] = 2;
  for (let i = 0; i < n; i++) { const c = (Z[i] | 0) * GW + (X[i] | 0); DEN[c] += KIND[i] ? 4 : 1; if (BRN[i] > 0 && HOT[c] < 250) HOT[c]++; }
  if ((heapAcc += dt) >= 0.1) { heapTick(heapAcc); heapAcc = 0; }   // куча у стен — от плотности этого шага
  const PK = 3.5, JIT = 3.5; let press = 0, biteW = 0, biteS = 0; simTick++;   // biteW/biteS — сколько грызут дерево и камень (звук)
  /* Уровень детализации (решено автором 02.12.2026: «100 000 сразу»; по журналу A53 — упор в процессор, в этот цикл): тварь
     у кадра (до 40 клеток за краем) или когда камера далеко — шаг через раз с двойным временем; дальше за кадром — каждый
     4-й шаг с учетверённым; горящих и стоящих в огне — всегда каждый шаг. В кадре — каждый шаг. */
  const vx0 = VIEW.x0, vx1 = VIEW.x1, vz0 = VIEW.z0, vz1 = VIEW.z1, allHalf = VIEW.far, FAR = 40;
  for (let i = n - 1; i >= 0; i--) {
    let x = X[i], z = Z[i]; const xi = x | 0, zi = z | 0, c = zi * GW + xi;
    let dt2 = dt;
    if ((allHalf || x < vx0 || x > vx1 || z < vz0 || z > vz1) && BRN[i] <= 0 && FIRE[c] <= 0 && HP[i] > 0) {
      if (x < vx0 - FAR || x > vx1 + FAR || z < vz0 - FAR || z > vz1 + FAR) { if (((i + simTick) & 3) !== 0) continue; dt2 = dt * 4; }
      else { if ((i ^ simTick) & 1) continue; dt2 = dt * 2; } }
    if (FIRE[c] > 0) { HP[i] -= FIRE_DPS * dt; BRN[i] = BURN.dur; SRC[i] = 0; }
    if (BRN[i] > 0) { BRN[i] -= dt; HP[i] -= BURN.dps * dt; if (FUEL[c] && FIRE[c] <= 0 && Math.random() < 1.2 * dt) ignite(c); }
    else if (!KIND[i]) { const hot = HOT[c] + HOT[c - 1] + HOT[c + 1] + HOT[c - GW] + HOT[c + GW];
      if (hot && Math.random() < CATCH * hot * dt) { BRN[i] = BURN.dur; SRC[i] = 0; SND.many("burn_catch", null, { at: [x, z] }); } }
    if (HP[i] <= 0) { kill(i); continue; }
    const big = KIND[i], lure = LD[c] !== LINF, fx = (lure ? LFX[c] : big ? FLXB[c] : FLX[c]) * I127, fz = (lure ? LFZ[c] : big ? FLZB[c] : FLZ[c]) * I127, ahead = DEN[((z + fz * 1.3) | 0) * GW + ((x + fx * 1.3) | 0)];
    let sp = SPD[i] / (ahead > 1 ? 1 + 0.35 * (ahead - 1) : 1); if (BRN[i] > 0) sp *= 1.4; if (FOR[c]) sp *= FOREST_SLOW;
    const onW = !big && PALHP[c] > 0 && PALT[c] !== 2, hc = HEAP[c];   // на стене — ползёт поверху; с кучи — лезет на стену
    if (onW) sp *= CLIMB.slow;
    const vx = fx * sp + (DEN[c - 1] - DEN[c + 1]) * PK + (Math.random() - 0.5) * JIT, vz = fz * sp + (DEN[c - GW] - DEN[c + GW]) * PK + (Math.random() - 0.5) * JIT;
    const nx = x + vx * dt2, nz = z + vz * dt2; let bite = -1;
    // загонной — только туда, где по сторонам нет брёвен
    const can = t => t === c || (PASS[t] && (!FOR[t] || FOR[c]) && (!PALHP[t] ? (!big || !WCOST[t] || WCOST[c]) : PALT[t] !== 2 && (onW || (!big && hc > 0 && hc >= wallHt(t) - 0.4))));
    const cx = zi * GW + (nx | 0); if (can(cx)) x = nx; else if (PALHP[cx]) bite = cx; else if (big && WCOST[cx]) bite = bigBite(cx, x, z, fx, fz);
    const cz = (nz | 0) * GW + (x | 0);
    if (can(cz)) z = nz; else if (bite < 0 && PALHP[cz]) bite = cz; else if (bite < 0 && big && WCOST[cz]) bite = bigBite(cz, x, z, fx, fz);
    if (bite >= 0 && !big && PALT[bite] !== 2 && hc < wallHt(bite) - 0.4 && Math.random() < CLIMB.join * dt2) { heapAdd(c);
      run.heaped = (run.heaped || 0) + 1;
      remove(i);
      continue; }   // легла в кучу
    if (bite >= 0) { if (PTIER[bite] >= 2) biteS++; else biteW++;
      PALHP[bite] -= (KIND[i] ? KEEP.bigDps : KEEP.dps) * dt2;
      if (PALHP[bite] <= 0) breakPal(bite); }
    if (!onW && !big && hc > 0 && PALHP[(z | 0) * GW + (x | 0)] > 0) climbed++;   // залезла на стену
    X[i] = x; Z[i] = z;
    if (nearKeep(x, z)) press += KIND[i] ? KEEP.bigDps : KEEP.dps;
  }
  atKeep = Math.min(press, KEEP.max); keepHP -= atKeep * dt; SA.biteW = biteW; SA.biteS = biteS;
  if (climbed && climbSaid !== run.night) { climbSaid = run.night;
    hint("<b>Твари лезут по головам через стену.</b> Где их скопилось много, куча дорастает до верха — выше стена, выше нужна куча. Загонные не лезут, а ломают; огонь по куче жжёт всех разом."); }
  if (press > 0 && (guardAcc += GUARDS * dt) >= 1) { guardAcc -= 1;   // стража на крепости: камень в первый ряд, без этера
    for (let i = n - 1; i >= 0; i--) if (nearKeep(X[i], Z[i])) { HP[i] -= 40;
      SRC[i] = 4;
      SND.play("keep_stones", { at: [X[i], Z[i]] });
      debris(X[i], 3, Z[i], 0, -4, 0, 0.6, 0.4, L3(150, 140, 130));
      break; } }
}

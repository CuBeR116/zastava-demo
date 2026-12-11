"use strict";
/* Большие твари (автор 11.12.2026: «На которых игрок должен будет всё внимание отдавать»; выбрал таран, матку, глушителя, прыгуна;
   «и среди передовых»). Числа — VIDY.ram|queen|silencer|jumper и BOSS (data/balance.js). Большая тварь — KIND 1 (путь, укусы,
   трофеи — как у загонной), вид VID 16–19, в VA — номер в BOSSD (её состояние: здоровье прошлого шага, таймеры, прыжок).
   Зовёт move (sim/horde.js): bossStep — до огня и проверки смерти; ramHit — у стены. Картинка и полоса здоровья — render/vidy.js. */

const BOSSD = new Map(); let bossId = 0, bossQ = [], bossNextT = 0;
// глушители этого шага: [x, z] — круги рядом гаснут (sim/mages.js, sim/forma.js)
const SIL = [];
const silenced = (x, z) => { for (const p of SIL) if ((p[0] - x) ** 2 + (p[1] - z) ** 2 < VIDY.silencer.r ** 2) return true; return false; };
// урон игрока: огонь, круги магов (взрыв, копьё), смоляная яма, свой круг; остальное — сама оборона
const BOSS_PLAYER = new Set([0, 1, 2, 7, 10]);

// план ночи k (зовёт vidyDusk): в ночь орды — её список; в последние van ночей перед ордой — её первая, ослабленная
function bossPlan(k) { bossQ = []; BOSSD.clear(); bossNextT = 0; SIL.length = 0;
  if (VIDY_Q === "0") return;
  const q = new URLSearchParams(location.search).get("босс");
  if (q) { for (const key of q.split(",")) if (VIDY[key] && VIDY[key].boss) bossQ.push({ key, weak: false }); return; }
  const L = DEMO ? BOSS.demo : BOSS.full, w = waveOf(k), cyc = cycOf(k);
  if (w >= 0) { for (const key of L[Math.min(w, L.length - 1)] || []) if (!VOFF.has(key)) bossQ.push({ key, weak: false }); return; }
  const left = toWave(k);
  if (cyc < NIGHTS.length && left > 0 && left <= BOSS.van && vanOf(k) > 0) { const key = (L[Math.min(cyc, L.length - 1)] || [])[0];
    if (key && !VOFF.has(key)) bossQ.push({ key, weak: true }); } }
// выход: когда вышла доля BOSS.at ночи (или все), по одной раз в 8 с, из клетки выхода орды
function bossSpawnTick() { if (!bossQ.length || phase !== "night" || time < bossNextT || !SPAWN.length) return;
  if (pending > 0 && N - pending < BOSS.at * N) return;
  const q = bossQ.shift(); bossNextT = time + 8;
  const c = SPAWN[(Math.random() * SPAWN.length) | 0], i = tvSpawn(c % GW + 0.5, ((c / GW) | 0) + 0.5); if (i < 0) return;
  const V = VIDY[q.key], hp = V.hp * (q.weak ? BOSS.weak : 1);
  KIND[i] = 1; HP[i] = hp; SPD[i] = CM * V.spd * 1.5; VID[i] = V.id; VA[i] = ++bossId;
  BOSSD.set(bossId, { key: q.key, weak: q.weak, hp, max: hp, x: X[i], z: Z[i], t: time + (V.every || 0), open: 0, st: 0, out: 0 });
  SND.play("horde_howl"); alertAt(q.key, X[i], Z[i]);
  const said = vSaid("boss_" + q.key);
  hint(`${vIcon(q.key)}<b>Большая тварь: ${V.ru}${q.weak ? " (молодая)" : ""}.</b> ${said ? "" : V.one}`); }

// здоровье большой твари: урон обороны — только BOSS.auto («поцарапают»), урон игрока — свой множитель вида
function bossHurt(i, o, vd) { const d = o.hp - HP[i];
  if (d > 0) { const pl = BOSS_PLAYER.has(SRC[i]); let k = pl ? 1 : BOSS.auto;
    // таран: по открытой спине ×back, по броне ×armor; глушителя берут и стрелы, и бойцы; прыгуна в приседе — ×crouch
    if (vd === 16 && pl) k = o.open > time ? VIDY.ram.back : VIDY.ram.armor;
    else if (vd === 18 && !pl) k = 1;
    else if (vd === 19 && pl && o.st === 1) k = VIDY.jumper.crouch;
    HP[i] = o.hp - d * k; }
  o.hp = HP[i]; }
/* шаг большой твари: true — сама двинулась или стоит (move дальше не ведёт) */
function bossStep(i, x, z, c, dt) { const vd = VID[i], o = BOSSD.get(VA[i]); if (!o) return false;
  bossHurt(i, o, vd); o.x = x; o.z = z;
  if ((o.at = (o.at || 0) - dt) <= 0) { o.at = 0.5; alertAt(o.key, x, z); }
  if (vd === 18) { SIL.push([x, z]); return false; }
  if (vd === 17) { const V = VIDY.queen; if (time >= o.t && o.out < V.brood) { o.t = time + V.every;
      const a = Math.random() * 6.283, j = tvSpawn(x + Math.cos(a) * 2, z + Math.sin(a) * 2); if (j >= 0) { VA[j] = -VA[i]; o.out++; } }
    return false; }
  if (vd === 19) return jumpStep(i, o, x, z);
  return false; }
// таран у стены или постройки (move, вместо укуса): раз в every с — удар, всё в hitR клетках рухнуло, спина открыта open с
function ramHit(i, bite) { const o = BOSSD.get(VA[i]), V = VIDY.ram; if (!o || time < o.t) return; o.t = time + V.every; o.open = time + V.open;
  const bx = bite % GW, bz = (bite / GW) | 0;
  for (let dz = -2; dz <= 2; dz++) for (let dx = -2; dx <= 2; dx++) { const t = bite + dz * GW + dx; if (dx * dx + dz * dz <= V.hitR * V.hitR && PALHP[t] > 0) breakPal(t); }
  for (let j = 0; j < 16; j++) debris(bx + 0.5, 3, bz + 0.5, (Math.random() - 0.5) * 16, 5 + Math.random() * 10, (Math.random() - 0.5) * 16, 0.8, 0.8, L3(140, 120, 100));
  SND.play("wall_break_stone", { at: [bx, bz] }); SND.play("die_big", { at: [bx, bz] }); }
/* прыгун: 0 — идёт; 1 — присел (warn с, место падения видно); 2 — летит (fly с, через всё); 3 — оглушён щитоносцами */
function jumpStep(i, o, x, z) { const V = VIDY.jumper;
  if (o.st === 0) { if (time < o.t) return false; o.t = time + 1;
    let best = null, bd = V.reach * V.reach;
    for (const b of BLDS) { if (b.gone || !bStands(b)) continue; const cx = b.x0 + b.size / 2, cz = b.z0 + b.size / 2, d = (cx - x) ** 2 + (cz - z) ** 2;
      if (d < bd && d > 64) { bd = d; best = [cx, cz]; } }
    if (!best) return false;
    o.st = 1; o.tx = best[0]; o.tz = best[1]; o.t2 = time + V.warn; alertAt("jumper", o.tx, o.tz);
    if (!vSaid("jumpWarn")) hint(`${vIcon("jumper")}<b>Прыгун присел</b> — красный круг: туда упадёт. Щитоносцев туда флагом — удержат; бейте его, пока сидит.`);
    return true; }
  if (o.st === 1) { if (time >= o.t2) { o.st = 2; o.fx = x; o.fz = z; o.f0 = time; SND.play("gust", { at: [x, z] }); } return true; }
  if (o.st === 2) { const k = (time - o.f0) / V.fly;
    if (k < 1) { X[i] = o.fx + (o.tx - o.fx) * k; Z[i] = o.fz + (o.tz - o.fz) * k; return true; }
    X[i] = o.tx; Z[i] = o.tz; o.st = 0; o.t = time + V.every;
    // щитоносцы у места падения — удержали
    const held = BLDS.some(b => b.kind === "shield" && !b.gone && menOf(b) > 0 && Math.hypot((sqOut(b) ? b.sq.x : b.x0 + b.size / 2) - o.tx, (sqOut(b) ? b.sq.z : b.z0 + b.size / 2) - o.tz) < V.r + 3);
    if (held) { o.st = 3; o.t3 = time + V.stun; HP[i] -= o.max * V.stunHp; o.hp = HP[i]; SND.play("spear_big", { at: [o.tx, o.tz] });
      UI.floatAt(o.tx, o.tz, `<b>удержали!</b>`, 0); return true; }
    for (const b of BLDS) { if (b.gone || Math.hypot(b.x0 + b.size / 2 - o.tx, b.z0 + b.size / 2 - o.tz) > V.r + b.size / 2) continue;
      for (const c of b.cells) if (PALHP[c] > 0 && Math.hypot(c % GW + 0.5 - o.tx, ((c / GW) | 0) + 0.5 - o.tz) < V.r && (PALHP[c] -= V.dmg) <= 0) breakPal(c); }
    for (let j = 0; j < 20; j++) { const a = Math.random() * 6.283; debris(o.tx, 0.5, o.tz, Math.cos(a) * 14, 4 + Math.random() * 8, Math.sin(a) * 14, 0.6, 0.7, L3(120, 100, 80)); }
    SND.play("bld_ruin", { at: [o.tx, o.tz] }); computeFlow(false); return true; }
  if (time >= o.t3) o.st = 0;
  return true; }
// смерть большой твари (kill): матка — выводок слабеет; подсказка
function bossDeath(i) { const o = BOSSD.get(VA[i]); if (!o) return; BOSSD.delete(VA[i]);
  if (VID[i] === 17) { const V = VIDY.queen, id = -VA[i]; let k = 0;
    for (let j = 0; j < n; j++) if (VA[j] === id && VID[j] === 0) { HP[j] *= V.weak; SPD[j] *= V.weak; k++; }
    if (k) UI.floatAt(X[i], Z[i], `<b>выводок слабеет: ${k}</b>`, 0); }
  SND.play("night_won"); hint(`${vIcon(o.key)}<b>${VIDY[o.key].ru[0].toUpperCase() + VIDY[o.key].ru.slice(1)} убит${o.key === "queen" ? "а" : ""}.</b>`); }

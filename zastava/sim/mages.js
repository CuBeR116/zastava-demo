"use strict";
/* Маги: выбор круга, броски, взрывы, Страж; святилище. */

/* ---------- круги ---------- */
// шляпа и браслет из когтей из лавки Академии — сбор быстрее (metaCastK, sim/meta.js)
const castS = (s, m) => (s.cost / m.kW + s.formS) * metaCastK(mages.indexOf(m));
// днём круг берёт тот, кто не спит весь день (run.plan.sleep)
const mageUp = (m, i) => !m.off && !(phase === "day" && run.plan && run.plan.sleep && run.plan.sleep[i]);
function pickMage(s) { let best = null;
  // цена — своя у героини: посох и жезл из лавки Академии (metaCost, sim/meta.js)
  mages.forEach((m, i) => { if (mageUp(m, i) && !m.job && m.E >= metaCost(s, i) && (!best || castS(s, m) < castS(s, best))) best = m; });
  return best; }
/* Святилище: ночью этер магам; поток голубых искр от святилища к крепости, пока кто-то из магов не полон. */
let shrineK = 0;
/* Этер сам по себе (автор 08.12.2026: «чтобы у персонажей этер восстанавливался раз в час»): каждый игровой час днём (hourTick)
   героиня получает MAGE_REGEN своего предела. Число — ПРЕДЛОЖЕНО.
   Ночью сам не идёт (автор 08.12.2026: «Убираем 10% этера ночью. Ночью, если есть травы, принимают их и восстанавливают»):
   etherNightTick только считает часы ночи (по доле перебитых, как колокол крепости); травы как ресурс города делает сессия
   цепочек — списывать их и звать etherHour здесь, за каждый прошедший час. */
const MAGE_REGEN = 0.1;
let mageHour = 0;
/* Разбудить мага ночью (автор 09.12.2026: «дадим возможность игроку разбудить магов ночью. Это даст минус к настроению, но
   спасать будет в критические моменты»): касание спящей в ночной колонке (lib/zastava-ui.js) — сначала подсказка с ценой
   (ask), второе касание — будит: маг выходит на крепость со своим вечерним этером, настроение падает (wakeHero), ночь ему
   считается как на стене — сна и его этера к утру нет (afterNight смотрит m.off). План ночи не меняется: завтра снова спит. */
function wakeMage(i, ask) { const m = mages[i]; if (phase !== "night" || !m || !m.off || (run.plan.night || [])[i] !== "sleep") return false;
  if (ask) { hint(`<b>${m.name} спит.</b> Коснитесь ещё раз — разбудить: настроение −${wakeCost(run.heroes[i])}, сон пропадёт.`); return false; }
  m.off = false; m.woke = true; if (m.obj) m.obj.visible = true; wakeHero(run.heroes[i]);
  SND.play("night_wall"); hint(`<b>${m.name}</b> на стене.`); UI.nightMages(); updateHud(); renderTools(); return true; }
function etherHour(k = 1) { for (const m of mages) if (!m.off) m.E = Math.min(m.max, m.E + m.max * MAGE_REGEN * k); }
// за кадр может пройти и несколько часов ночи (перебили пачку)
/* травы (автор 08.12.2026: «Ночью, если есть травы, принимают их и восстанавливают»): за каждый прошедший час ночи героини в строю
   принимают по HERBS.mage трав (доля копится в run.herbAcc) — и этер идёт, как днём (etherHour); трав на час не хватило —
   этера в этот час нет. Число — ПРЕДЛОЖЕНО (data/balance.js). */
function etherNightTick() { const h = Math.floor(NIGHT_H * nightProg() + 1e-6); if (h <= mageHour) return;
  for (let k = mageHour; k < h; k++) { const acc = (run.herbAcc || 0) + mages.filter(m => !m.off).length * HERBS.mage, n = Math.floor(acc + 1e-9);
    if (getRes("herbs") >= Math.max(1, n) && acc > 0) { setRes("herbs", getRes("herbs") - n); run.herbAcc = acc - n; etherHour(1); } else run.herbAcc = 0; }
  normStock(); mageHour = h; }
function shrineTick(dt) { etherNightTick(); shrineK = 0; for (const b of BLDS) if (b.kind === "shrine" && !b.gone && bWorks(b)) shrineK += SUP.shrine.regen * lvMul(b);
  // ладанка из лавки Академии — хозяйке вдвое (metaShrineK)
  if (shrineK) mages.forEach((m, i) => { if (!m.off) m.E = Math.min(m.max, m.E + m.max * shrineK * metaShrineK(i) * dt); }); }
let trophyYards = [];   // целые ловчие дворы — пересчёт раз в секунду
function act(x, z, dir) {
  // в границе жилого района — его лист (08.12.2026); в нарисованном районе — его лист первым (ui/area.js, 09.12.2026)
  if (phase === "day" && !dayCast) { if (!tool && !openArea(x, z) && !openCity(x, z)) openSector(x, z); return; }   // днём поле рисуют штрихом (brushAt); пустой рукой касание — лист сектора
  if (phase !== "night" && phase !== "day") return;
  if (phase === "night") for (const b of BLDS) if (b.kind === "tar" && !b.gone && Math.hypot(x - b.x0 - b.size / 2, z - b.z0 - b.size / 2) < b.size * 0.9) { igniteTar(b);
    return; }   // касание смоляной ямы — поджог
  // «Ровно» — выровнять землю (sim/forma.js), днём с «в дело»
  if (phase === "day" && dayLevel) { levelAct(x, z); return; }
  const s = LIB[run.hand[sel]]; if (!s) return;
  if (s.forma && !s.chain.length) { hint("<b>Свой круг</b> не собран — днём в мастерской нарисуйте и нажмите «Собрать круг»."); return; }
  // круг со смолой берёт её со склада города (sim/forma.js, fTarNeed)
  const tarN = s.tar && !POLIGON ? s.tar : 0;
  // порох — бочонки из запасов Академии, взятые в забег (run.powder; sim/meta.js fPowNeed); без меты — даром, как раньше
  const powN = s.powder && MG.on ? s.powder : 0;
  if (powN && (run.powder || 0) < powN) { SND.play("cast_fail"); hint(`<b>Нет пороха:</b> ${powN} бочонков на «${s.name}», в запасах ${run.powder || 0}.`); return; }
  if (tarN && !canPay({ tar: tarN })) { SND.play("cast_fail"); hint(`<b>Нет смолы:</b> <img src="${ICON.tar}" alt="смола" class="ic">${tarN} на «${s.name}», на складе ${fmt(getRes("tar"))}.`); return; }
  const m = pickMage(s);
  SND.play(m ? "cast_take" : "cast_fail");   // маг взял круг / круг рассыпался
  if (!m) { hint(!mages.some(mageUp) ? (phase === "day" ? "Все маги спят." : "Все маги спят — сегодня бьют стража и постройки.") : mages.some((q, i) => mageUp(q, i) && q.E >= s.cost) ? "Все собирают круги — подождите." : `На «${s.name}» ни у кого не хватает этера.`);
    return; }
  // свой круг — верх рисунка: от крепости к точке или куда вели пальцем при прицеле (dir)
  if (tarN) { payRes({ tar: tarN }); updateHud(); }
  if (powN) run.powder -= powN;
  const cost = metaCost(s, mages.indexOf(m));
  m.E -= cost; if (phase === "night") spent += cost; m.dur = m.busy = castS(s, m); m.job = { s, x, z, dir: dir || fDefDir(x, z) }; renderSquad();
  if (phase === "day" && paused) hint("<b>Пауза</b> — круг соберут, когда пойдёт время.");
}
/* «Ровно»: маг собирает, как круг; цена — по объёму земли под пятном (formaLevelPlan) */
function levelAct(x, z) { const L = formaLevelPlan(x, z);
  if (!L.cells.length || (L.vol < 0.5 && L.wet < 0.05)) { SND.play("cast_fail"); hint("Здесь и так ровно."); return; }
  const s = { name: "Ровно", cost: L.cost, formS: FORMA.formS, level: true }, m = pickMage(s);
  SND.play(m ? "cast_take" : "cast_fail");
  if (!m) { hint(!mages.some(mageUp) ? "Все маги спят." : mages.some((q, i) => mageUp(q, i) && q.E >= s.cost) ? "Все собирают круги — подождите." : `На выравнивание нужно ${fmt(s.cost)} Э — ни у кого нет.`); return; }
  m.E -= s.cost; m.dur = m.busy = castS(s, m); m.job = { s, x, z }; renderSquad();
  hint(`<b>Ровно</b> · ${fmt(s.cost)} Э${paused ? " — соберут, когда пойдёт время" : ""}.`); }
/* Копьё и град летят с крепости вниз, к точке касания, дальше — низом. Высота на пути: y0·(1 − пройдено/до цели).
   Задевают тварей, когда ниже 2,6; сквозь свои стены проходят, кроны и скалы останавливают ниже своей высоты. */
const blocks = (c, y) => KT[c] !== 6 && (!PASS[c] || CAN[c]) && y < HT[c] + CAN[c];   // свои стены удар пропускают (решено автором 02.12.2026)
function launch(from, s, tx_, tz_, src) {
  const dx = tx_ - from.x, dz = tz_ - from.z, d = Math.hypot(dx, dz) || 1;
  if (s.kind === "area") shots.push({ k: "area", s, x0: from.x, y0: from.y, z0: from.z, tx: tx_, tz: tz_, t: 0, T: d / CM / s.v, arc: d * 0.22, src });
  else shots.push({ k: "pierce", s, x: from.x, z: from.z, y: from.y, y0: from.y, aim: Math.max(4, d), trav: 0, ux: dx / d, uz: dz / d, v: s.v * CM, E: s.hp, left: WARD.range * WXF.range * CM * 1.6, src });
}
function debris(x, y, z, vx, vy, vz, size, life, col) { if (dn >= D_MAX) return; const k = dn++;
  DX[k] = x;
  DY[k] = y;
  DZ[k] = z;
  DVX[k] = vx;
  DVY[k] = vy;
  DVZ[k] = vz;
  DS[k] = size;
  DL[k] = DT[k] = life;
  DCR[k] = col[0];
  DCG[k] = col[1];
  DCB[k] = col[2]; }
function blast(x, z, s, src) {
  // у глушителя круг гаснет (sim/boss.js)
  if (silenced(x, z)) { for (let j = 0; j < 10; j++) debris(x, 1, z, (Math.random() - 0.5) * 6, 3 + Math.random() * 4, (Math.random() - 0.5) * 6, 0.4, 0.6, [0.3, 1, 0.9]); return; }
  const r = reachM(s) * CM, r2 = (r + 0.6) ** 2, ri2 = Math.max(r, 2) ** 2;   // убивает в своём объёме; огонь поджигает шерсть чуть шире — как траву
  SND.play(src === 3 ? "hail" : src === 9 ? (s.fire ? "tower_fire" : "tower_earth") : s.form === "native" ? "whirl" : /волна/i.test(s.name || "") ? "wave_boom"
    // звук попадания по кругу: страж — град, башня, смерч, волна, дождь, шар
    : /дождь/i.test(s.name || "") ? "rain_boom" : s.fire ? "fire_boom" : "pierce_end", { at: [x, z], vol: src === 3 ? -5 : s.fire && src !== 9 ? clamp((r - 1.5) * 1.2, -3, 3) : 0,
      // страж (автор 10.12.2026: «атаки стража начинают раздражать по звуку»): град тише, тон гуляет — не один и тот же стук
      rate: src === 3 ? 0.85 + Math.random() * 0.3 : undefined });
  for (let i = 0; i < n; i++) { const dx = X[i] - x, dz = Z[i] - z, d2 = dx * dx + dz * dz;
    // круг гаснет на этероеде и не достаёт летучих (VIMM, sim/vidy.js); мокрые не горят
    // огненным круг с огнём не вредит
    if (HP[i] <= 0 || VIMM[VID[i]] & 1 || (s.fire && VIMM[VID[i]] & 8)) continue;
    const wet = VIMM[VID[i]] & 4;
    // ледяную круг с огнём бьёт сильнее (VIDY.icy)
    if (d2 <= r2) { HP[i] -= s.hp * (LIT[(Z[i] | 0) * GW + (X[i] | 0)] ? LIGHT_K : 1) * (s.fire && VID[i] === 13 ? VIDY.icy.fire : 1); SRC[i] = src; if (s.fire && !wet) BRN[i] = BURN.dur; }
    else if (s.fire && d2 <= ri2 && !KIND[i] && !wet) { BRN[i] = BURN.dur; SRC[i] = 0; } }
  if (s.fire) { const ri = Math.max(r, 2); for (let zz = Math.floor(z - ri); zz <= z + ri; zz++) for (let xx = Math.floor(x - ri); xx <= x + ri; xx++)
    if (xx >= 0 && zz >= 0 && xx < GW && zz < GH && (xx + 0.5 - x) ** 2 + (zz + 0.5 - z) ** 2 <= ri * ri) ignite(zz * GW + xx); }
  booms.push({ x, z, r: Math.max(r, 1.5), t: 0, T: s.form === "native" ? 1.4 : 0.7, fire: s.fire, whirl: s.form === "native" });
  flashL.position.set(x, 6, z); flashL.intensity = s.fire ? 2500 + r * 300 : 900;
  const cnt = Math.min(140, 18 + r * 10);
  for (let j = 0; j < cnt; j++) { const a = Math.random() * 6.283, v = 6 + Math.random() * 14 + r * 0.8;
    debris(x + Math.cos(a) * r * 0.5, 0.5, z + Math.sin(a) * r * 0.5, Math.cos(a) * v, 8 + Math.random() * 16, Math.sin(a) * v, 0.3 + Math.random() * 0.5, 0.6 + Math.random() * 0.8,
      s.fire ? (Math.random() < 0.5 ? [1, 0.55, 0.12] : [1, 0.82, 0.35]) : L3(160, 148, 134)); }
}
function pierceStep(sh, dt) {
  const len = sh.v * dt, x0 = sh.x, z0 = sh.z, x1 = x0 + sh.ux * len, z1 = z0 + sh.uz * len;
  sh.trav += len; const y = Math.max(0.6, sh.y0 * (1 - sh.trav / sh.aim)); sh.y = y;
  if (y < 2.6) { const minx = Math.min(x0, x1) - 2, maxx = Math.max(x0, x1) + 2, minz = Math.min(z0, z1) - 2, maxz = Math.max(z0, z1) + 2;
    for (let i = 0; i < n && sh.E > 0; i++) { const px = X[i], pz = Z[i];
      if (px < minx || px > maxx || pz < minz || pz > maxz) continue;
      const t = clamp(((px - x0) * sh.ux + (pz - z0) * sh.uz) / len, 0, 1), ex = x0 + sh.ux * len * t - px, ez = z0 + sh.uz * len * t - pz, rr = KIND[i] ? 1.6 : 0.9;
      if (HP[i] > 0 && ex * ex + ez * ez <= rr * rr) { const h = HP[i];
        /* копьё круга (маг, страж, башня стихий) на этероеде гаснет, летучих не достаёт; стрелы и болты (src 5, 8) берут всех */
        if (sh.s && sh.s.fire && VIMM[VID[i]] & 8) continue;
        if (VIMM[VID[i]] & 1 && sh.src !== 5 && sh.src !== 8) { if (VID[i] === 8) { sh.E = 0; debris(px, 1.2, pz, 0, 4, 0, 0.5, 0.5, [0.3, 1, 0.9]); } continue; }
        // панцирного стрела и болт почти не берут (VIDY.shell, пустыня)
        HP[i] -= sh.E * (LIT[(Z[i] | 0) * GW + (X[i] | 0)] ? LIGHT_K : 1) * (VID[i] === 11 && (sh.src === 5 || sh.src === 8) ? VIDY.shell.arrow : 1);
        sh.E -= h;
        SRC[i] = sh.src;
        // мёртвых (ещё не убранных) не считать: иначе копьё не тратит силу
        if (sh.src !== 8) SND.many(sh.src === 5 ? "bolt_hit" : "pierce_hit", null, { at: [px, pz] }); } } }
  sh.x = x1; sh.z = z1; sh.left -= len;
  // копьё круга у глушителя гаснет; стрелы и болты — нет
  if (sh.src !== 5 && sh.src !== 8 && SIL.length && silenced(x1, z1)) { sh.done = true; debris(x1, Math.max(0.8, y), z1, 0, 3, 0, 0.5, 0.5, [0.3, 1, 0.9]); return; }
  const inside = x1 > 0 && z1 > 0 && x1 < GW && z1 < GH, c = inside ? (z1 | 0) * GW + (x1 | 0) : -1;
  if (sh.E <= 0 || sh.left <= 0 || !inside || blocks(c, y)) { sh.done = true;
    if (inside && (sh.src === 2 || sh.src === 9)) SND.play("pierce_end", { at: [x1, z1] });
    if (inside) for (let j = 0; j < 8; j++) debris(x1, Math.max(0.8, y), z1, (Math.random() - 0.5) * 10, 3 + Math.random() * 6, (Math.random() - 0.5) * 10, 0.3, 0.4, L3(170, 160, 146)); }
}
function lineClear(fx, fz, y0, tx_, tz_) { const dx = tx_ - fx, dz = tz_ - fz, l = Math.max(4, Math.hypot(dx, dz));
  for (let t = 1; t < l; t += 0.8) { const c = ((fz + dz * t / l) | 0) * GW + ((fx + dx * t / l) | 0);
    if (blocks(c, Math.max(0.6, y0 * (1 - t / l)))) return false; }
  return true; }
function wardTarget() {   // страж бьёт тех, кто ближе всех к крепости по пути и кого видно сверху
  // в песчаную бурю видно ближе — ×WXF.range (sim/weather.js)
  const cand = [], R2 = (WARD.range * WXF.range * CM) ** 2;
  for (let i = 0; i < n; i++) { const ex = X[i] - ward.x, ez = Z[i] - ward.z;
    if (ex * ex + ez * ez > R2) continue;
    // этероед и летучая кругу не по зубам, скрытную во тьме не видно (sim/vidy.js)
    const cc = (Z[i] | 0) * GW + (X[i] | 0); if (VIMM[VID[i]] & 1 || !vSeen(i, cc) || (SIL.length && silenced(X[i], Z[i]))) continue;
    const d = DIST[cc];
    if (cand.length < 10) cand.push([d, i]); else if (d < cand[9][0]) cand[9] = [d, i]; else continue; cand.sort((a, b) => a[0] - b[0]); }
  for (const [, i] of cand) if (lineClear(ward.x, ward.z, ward.y, X[i], Z[i])) return [X[i], Z[i]];
  return null;
}
function mageJobs(dt) {
  for (const m of mages) if (m.job && (m.busy -= dt) <= 0) { if (m.job.s.level) { formaLevelCast(m.job); m.job = null; continue; }
    if (m.job.s.forma) { formaCast(m.job); m.job = null; continue; }
    SND.play(m.job.s.fire ? "fire_launch" : "pierce_launch");
    launch(m, m.job.s, m.job.x, m.job.z, m.job.s.kind === "area" ? 1 : 2);
    m.job = null; } }
function casters(dt) { mageJobs(dt);
  if (ward.job && (ward.busy -= dt) <= 0) { launch(ward, WARD_SP, ward.job.x, ward.job.z, 3); ward.job = null; }
  if (!ward.job && ward.E >= WARD_SP.cost) { const t = wardTarget();
    if (t) { ward.E -= WARD_SP.cost; ward.dur = ward.busy = castS(WARD_SP, ward); ward.job = { x: t[0], z: t[1] }; } }
  shotsTick(dt);
}
function shotsTick(dt) {
  for (const sh of shots) {
    if (sh.k === "area") { sh.t += dt; if (sh.t >= sh.T) { sh.done = true; blast(sh.tx, sh.tz, sh.s, sh.src); } }
    else { const steps = Math.ceil(sh.v * dt / 1.5); for (let k = 0; k < steps && !sh.done; k++) pierceStep(sh, dt / steps); } }
  shots = shots.filter(s => !s.done);
}
/* Круги днём (автор 08.12.2026: «кнопку, чтобы и днём можно было заклинание пустить. Например, хочу сжечь лес»): кнопка
   «в дело» в углу поля (ui/tools.js) — круг в руке, касание поля — удар, как ночью; этер тратится так же (возвращается по
   часам, MAGE_REGEN). Днём идёт то же, что ночью: маг собирает круг, удар летит, вода и смола текут, огонь ползёт по траве
   и лесу. На паузе дня всё это стоит вместе с часами.
   Спящих в логовах (sim/sectors.js, те же массивы тварей) дневные круги не берут (автор 08.12.2026: «спящие в логове урон
   не получают днём от заклинаний»): на время шага магии тварей в массивах будто нет — ни удар, ни огонь, ни ладонь их не
   трогают; логова выбивает только поход. */
function dayMagic(dt) { const sleepers = n; n = 0;
  try { mageJobs(dt); shotsTick(dt); formaTick(dt);
    fireAcc += dt; while (fireAcc >= 0.1) { fireAcc -= 0.1; fireTick(); } }
  finally { n = sleepers; }
  if (shBroke.length && (shAcc += dt) > 0.3) { shAcc = 0; shadowRepair(); } }

"use strict";
/* Огонь и смоляная яма. */

/* ---------- огонь ---------- */
/* Свой огонь свои постройки не жжёт (решено автором 02.12.2026: «иначе никак не защититься»): клетка со стеной не загорается. */
/* Лес горит (07.12.2026, перенос из пробы «Форма — рисунок»): дерево горит 5–9 с, темнеет, пламя поднимается до крон
   (render/draw.js); на соседний лес огонь перекидывается медленнее, чем по сухой траве (FIRE_FOREST.spread за 0,1 с против
   0,33; в пробе — 0,8 в секунду), — пожар сам ползёт по лесу. Сгорело — гарь и обгорелый обломок (burnForest, sim/roads.js), путь орды открыт.
   Числа — ПРЕДЛОЖЕНО. */
// автор 07.12.2026: «давай замедлим пожар леса» — 0,08 → 0,015: за 90 с от поджога сгорает ≈ 2 тыс. клеток леса вместо ≈ 15 тыс.;
// при 0,01 пожар местами гаснет сам
const FIRE_FOREST = { t0: 5, t1: 4, fuel: 3, spread: 0.015 };
// погода (sim/weather.js): трава под дождём, мокрая и под снегом не загорается — wxIgnite
function ignite(c) { if (FUEL[c] && FIRE[c] <= 0 && !BURNT[c] && !PALHP[c] && wxIgnite(c)) {
    FIRE[c] = FOR[c] ? FIRE_FOREST.t0 + Math.random() * FIRE_FOREST.t1 : 1.2 + Math.random() * 1.6; newFire.push(c);
    if (FOR[c]) treeTouch(c); } }
function fireTick() {
  const keep = [];
  for (const c of fireList) { if (FIRE[c] <= 0) continue;
    const wood_ = FOR[c];
    FIRE[c] -= 0.1; FUEL[c] = Math.max(0, FUEL[c] - (PALHP[c] ? 5 : wood_ ? FIRE_FOREST.fuel : FTAR && FTAR[c] > 0.05 ? 0 : 12));
    /* погода: на траве и голой земле под дождём и снегом огонь гаснет в WXF.fireOut раз быстрее (и огонь своего круга); погас
       так — трава цела, не гарь */
    let doused = false;
    if (WXF.fireOut > 1 && !wxFuel(c)) { FIRE[c] -= 0.1 * (WXF.fireOut - 1); doused = FIRE[c] <= 0 && FUEL[c] > 0; }
    if (FGOF) fFireCell(c, 0.1);   // свой круг: смола горит долго и зажигает соседнюю, вода гасит (sim/forma.js)
    // на лес и кучу тел огонь перекидывается реже в дождь и снег (wxSpread)
    const x = c % GW, z = (c / GW) | 0, sp = t => Math.random() < (FOR[t] ? FIRE_FOREST.spread : 0.33) * wxSpread(t);
    if (x > 0 && sp(c - 1)) ignite(c - 1); if (x < GW - 1 && sp(c + 1)) ignite(c + 1);
    if (z > 0 && sp(c - GW)) ignite(c - GW); if (z < GH - 1 && sp(c + GW)) ignite(c + GW);
    if (doused && FIRE[c] <= 0) { FIRE[c] = 0; continue; }
    if (FIRE[c] <= 0 || !FUEL[c]) { FIRE[c] = 0;
      FUEL[c] = 0;
      BURNT[c] = 1;
      tint(c, [26, 21, 22], 0.85);
      if (wood_) burnForest(c);
      if (TUFT[c] >= 0) { const k = TUFT[c] * 3; GR.S[k] = GR.S[k + 1] = GR.S[k + 2] = 0; grassDirty = true; } }
    else keep.push(c); }
  fireList = keep.concat(newFire); newFire = [];
}
/* Проба «пожар» (BLAZE, data/balance.js): горят постройки, поджигают их твари. BURNS — горящие сейчас; у постройки burn —
   горит, ext — сколько секунд ещё тушат. */
let BURNS = [], blazeSaid = -1;
/* вода «Своего круга» (FWAT, sim/forma.js) в клетках вокруг постройки: на сами клетки постройки вода не ложится — твёрдые */
function blazeWater(b) { if (!FWAT) return 0; const s = b.size; let w = 0;
  for (let k = -1; k <= s; k++) for (const c of [(b.z0 - 1) * GW + b.x0 + k, (b.z0 + s) * GW + b.x0 + k, (b.z0 + k) * GW + b.x0 - 1, (b.z0 + k) * GW + b.x0 + s])
    if (c >= 0 && c < NC && FWAT[c] > 0.05 && !FICE[c]) w += FWAT[c];
  return w; }
function blazeStart(b) { if (!BLAZE.on || b.burn || b.gone || !bAlive(b) || time < (b.wetT || 0) || blazeWater(b) >= BLAZE.water) return;
  b.burn = true; b.ext = 0; BURNS.push(b);
  SND.play("tar_ignite", { at: [b.x0 + b.size / 2, b.z0 + b.size / 2] });
  if (blazeSaid !== run.night) { blazeSaid = run.night;
    hint(`<b>Пожар!</b> Твари подожгли постройку — огонь перекинется на соседние. Коснитесь горящей — жители тушат (по ${BLAZE.crew} на бригаду).`); } }
const blazeCrews = () => Math.max(1, Math.floor(popIdle / BLAZE.crew)), blazeBusy = () => BURNS.filter(b => b.ext > 0).length;
function blazeDouse(b) { if (!b.burn) return false;
  if (b.ext > 0) { hint("Эту уже тушат."); return true; }
  if (blazeBusy() >= blazeCrews()) { SND.play("cast_fail"); hint(`<b>Все бригады заняты</b> (${blazeCrews()}): свободных жителей ${popIdle}.`); return true; }
  b.ext = BLAZE.extS; SND.play("flag_put"); UI.floatAt(b.x0 + b.size / 2, b.z0 + b.size / 2, `<b>тушат</b>`, 0); return true; }
// зазор между постройками в клетках (0 — касаются)
const bGap = (a, b) => Math.max(0, Math.max(a.x0, b.x0) - Math.min(a.x0 + a.size, b.x0 + b.size), Math.max(a.z0, b.z0) - Math.min(a.z0 + a.size, b.z0 + b.size));
function blazeTick(dt) { if (!BURNS.length) return;
  for (const b of BURNS.slice()) {
    if (b.gone || !bAlive(b)) { b.burn = false; b.ext = 0; continue; }
    // вода своего круга — тушит сразу
    if (blazeWater(b) >= BLAZE.water) { b.burn = false; b.ext = 0; b.wetT = time + BLAZE.wet; SND.play("night_won");
      UI.floatAt(b.x0 + b.size / 2, b.z0 + b.size / 2, `<b>потушено</b>`, 0); continue; }
    if (b.ext > 0 && (b.ext -= dt) <= 0) { b.burn = false; b.ext = 0; b.wetT = time + BLAZE.wet; SND.play("night_won"); continue; }
    const k = (b.ext > 0 ? 0.3 : 1) * WXF.burnK, H = bHp(b) / BLAZE.burnS * k * dt, works = bWorks(b), cap0 = popCap();
    for (const c of b.cells) if (PALHP[c] > 0 && (PALHP[c] -= H) <= 0) breakPal(c);
    /* сгоревший дом уносит своих жильцов — долю жителей по его местам (breakPal убивает только тех, кому не хватило мест,
       а мест обычно с запасом: проверено 09.12 — сгорели 4 дома из 16, не погиб никто) */
    if (works && !bWorks(b) && b.kind === "house") { const lost = popLose(Math.round((run.pop || 0) * bedsOf(b) / Math.max(1, cap0)), "fire");
      if (lost) { UI.floatAt(b.x0 + b.size / 2, b.z0 + b.size / 2, `<b class="bad">−${lost} жит.</b>`, 0); updateHud(); } }
    if (b.ext > 0) continue;
    // соседние постройки; в дождь и снег (мокрые и заснеженные крыши) — реже и горят медленнее (WXF, sim/weather.js)
    for (const o of BLDS) if (o !== b && !o.burn && !o.gone && bGap(b, o) <= BLAZE.spreadR && Math.random() < BLAZE.spreadK * WXF.spreadK * dt) blazeStart(o);
    // трава вокруг: клетка на краю постройки, на 1–2 клетки наружу
    if (Math.random() < 3 * dt) { const s = b.size, e = (Math.random() * 4) | 0, t = (Math.random() * s) | 0, o = 1 + ((Math.random() * 2) | 0);
      const x = e === 0 ? b.x0 - o : e === 1 ? b.x0 + s - 1 + o : b.x0 + t, z = e === 2 ? b.z0 - o : e === 3 ? b.z0 + s - 1 + o : b.z0 + t;
      if (x > 0 && z > 0 && x < GW - 1 && z < GH - 1) ignite(z * GW + x); } }
  BURNS = BURNS.filter(b => b.burn); }
// к утру всё потушено
function blazeMorning() { for (const b of BLDS) { b.burn = false; b.ext = 0; b.wetT = 0; } BURNS = []; }
/* Смоляная яма: поджог, синий огонь, урон. */
const tarTime = b => SUP.tar.burn * lvMul(b);
function igniteTar(b) { if (!bWorks(b) || b.used) SND.play("cast_fail");
  if (!bWorks(b)) { hint("<b>Смоляная яма</b> разбита — не горит."); return; }
  if (b.used) { hint("<b>Смоляная яма</b> уже горела этой ночью — смолу зальют утром."); return; }
  b.used = true; b.fireT = tarTime(b); SND.play("tar_ignite", { at: [b.x0 + b.size / 2, b.z0 + b.size / 2] });
  hint(`<b>Смола вспыхнула:</b> синий огонь ${fmt1(SUP.tar.tarR / CM)} м на ${fmt1(tarTime(b))} с.`); }
function tarTick(dt) { for (const b of BLDS) { if (b.kind !== "tar" || b.gone || !(b.fireT > 0)) continue; b.fireT -= dt;
  const cx = b.x0 + b.size / 2, cz = b.z0 + b.size / 2, R2 = SUP.tar.tarR ** 2, d = SUP.tar.dps * dt;
  for (let i = 0; i < n; i++) { const dx = X[i] - cx, dz = Z[i] - cz; if (dx * dx + dz * dz < R2 && HP[i] > 0 && !(VIMM[VID[i]] & 10)) { HP[i] -= d; SRC[i] = 7; } } } }

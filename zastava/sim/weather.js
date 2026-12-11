"use strict";
/* Погода: ясно, дождь (с грозой), снег, жара, песчаная буря, лютый мороз — смена по часам, мокрая земля, снег на земле и что
   погода делает с огнём, водой, порохом и стрельбой (WEATHER, data/balance.js). */

/* Состояние — в забеге (сохраняется вместе с run): run.wx = { k — "clear" | "rain" | "snow" | "heat" | "sand" | "frost", h — сколько
   часов ещё (до события или до его конца), sh — часов ещё у зимнего снега или ясной, hv — сильные осадки, st — часов ещё грозы
   (внутри дождя), wet — земля мокрая 0…1, snow — снега на земле 0…1, ev — ближайшее или идущее событие [час начала, час конца,
   вид] от начала забега }. Проверка — WEATHER.q (?погода=…) или окно «?». */
const WX_RU = { clear: "ясно", rain: "дождь", snow: "снег", heat: "жара", sand: "песчаная буря", frost: "лютый мороз" };
// снега на земле не меньше: зимой — snowMin, в снежной пустоши — свой (data/biomes.js)
const wxSnowMin = () => winterOn() ? Math.max(WEATHER.snowMin, biomeOf().snow || 0) : 0;
const wxRnd = ([a, b]) => Math.round(a + Math.random() * (b - a));
// час забега: сутки — 24 часа с 6:00 первого дня (день DAY_H, ночь NIGHT_H; sim/supply.js)
const wxNow = () => !run ? 0 : run.night * 24 + (phase === "night" ? DAY_H + (run.heatNH || 0) : (run.plan && run.plan.hours) || 0);
// какие события бывают: зимой — только мороз, иначе — по местности (BIOMES.*.wx, data/biomes.js)
const wxEvList = () => winterOn() ? { frost: 1 } : biomeOf().wx || { rain: 1 };
function wxPick(W) { let s = 0; for (const k in W) s += W[k]; let r = Math.random() * s;
  for (const k in W) if ((r -= W[k]) < 0) return k; return Object.keys(W)[0]; }
/* события — по расписанию забега (WEATHER.rainPlan): первое — с утра дня first, идёт evDays суток; следующее — через gap суток
   после конца прошлого; вид — по весам местности */
function wxPlan(w, t) { const R = WEATHER.rainPlan, W = wxEvList();
  const mk = s => { const k = wxPick(W); return [s, s + wxRnd(WEATHER.evDays[k]) * 24, k]; };
  // сохранение до грозы и жары (11.12.2026): w.rain — дожди
  if (w.rain) { w.ev = [w.rain[0], w.rain[1], "rain"]; delete w.rain; }
  // не начавшееся событие, которого здесь не бывает (зима началась) — заново
  if (w.ev && !W[w.ev[2]] && t < w.ev[0]) w.ev = mk(w.ev[0]);
  if (!w.ev) w.ev = mk((wxRnd(R.first) - 1) * 24);
  while (t >= w.ev[1]) w.ev = mk(w.ev[1] + wxRnd(R.gap) * 24); }
const wxHeavy = () => Math.random() < WEATHER.heavyK ? 1 : 0;
/* погода на час t: идёт событие — оно (в дождь сила иногда меняется, иногда начинается гроза), нет — зимой снег по часам
   (кончилась ясная — снег с вероятностью snowK, после снега — ясно), иначе ясно */
function wxStep(w, t) { wxPlan(w, t); const on = t >= w.ev[0], ek = on ? w.ev[2] : null;
  if (ek === "rain") { if (w.k !== "rain") w.hv = wxHeavy(); else if (Math.random() < 0.15) w.hv = wxHeavy();
    if (w.st > 0) w.st--; else if (Math.random() < WEATHER.stormK) { w.st = wxRnd(WEATHER.stormH); w.hv = 1; } }
  else w.st = 0;
  if (ek) { if (ek !== "rain") w.hv = 0; w.k = ek; }
  else if (winterOn()) { if (w.k !== "snow" && w.k !== "clear") { w.k = "clear"; w.sh = 0; }
    if (!(--w.sh > 0)) { w.k = w.k === "clear" && Math.random() < WEATHER.snowK ? "snow" : "clear"; w.sh = wxRnd(WEATHER.hours[w.k]); w.hv = w.k === "snow" ? wxHeavy() : 0; } }
  else { w.k = "clear"; w.hv = 0; }
  w.h = on ? w.ev[1] - t : w.ev[0] - t; }
function wxState() { if (!run) return null;
  if (!run.wx) run.wx = { k: "clear", h: WEATHER.firstH, sh: WEATHER.firstH, hv: 0, st: 0, wet: 0, snow: wxSnowMin() };
  // сохранение до 11.12.2026 (дождь по часам) и до грозы — события по расписанию с этого часа
  if (!run.wx.ev) wxStep(run.wx, wxNow());
  return run.wx; }
// погода сейчас: держат из проверки — она (гроза — это дождь с молниями, wxStorm)
const wxKind = () => { const q = WEATHER.q; return q ? (q === "storm" ? "rain" : q) : run && run.wx ? run.wx.k : "clear"; };
const wxStorm = () => WEATHER.q ? WEATHER.q === "storm" : !!(run && run.wx && run.wx.k === "rain" && run.wx.st > 0);
// часов ещё у того, что идёт: снег и зимняя ясная — свои часы, остальное — до конца события или до него
const wxLeft = w => w.k === "snow" || (w.k === "clear" && winterOn()) ? w.sh || 0 : w.st > 0 ? w.st : w.h;
const wxDays = h => Math.max(1, Math.round(h / 24));
const WX_SOON = {
  rain: "дожди", heat: "жара", sand: "песчаная буря", frost: "лютый мороз" };
const WX_WHY = {
  rain: "Порох отсыреет, огонь будет гаснуть, лес — гореть еле-еле.",
  heat: "Трава, лес и постройки вспыхнут легче; вода высохнет, лёд будет таять.",
  sand: "Вышки, лучники и маги будут бить ближе; песок засыплет лужи, смолу и порох.",
  frost: "Тепла домам — вдвое; любая вода замёрзнет и не растает." };
const WX_NOW = {
  rain: "Порох отсырел и не рвётся, огонь на земле гаснет.",
  heat: "Огонь сильнее, вода высыхает, лёд тает втрое быстрее.",
  sand: "Стрелки и маги бьют на 40 % ближе; разложенное на земле засыпает песком.",
  frost: "Вода сразу замерзает и не тает; дров и угля на тепло — вдвое." };
/* прошло hrs часов (cityHours, sim/supply.js — и днём, и ночью): погода сменяется, земля сохнет, снег ложится и тает, песок
   засыпает разложенное; за сутки до события и когда оно пошло — подсказка */
function wxHours(hrs) { const w = wxState(); if (!w) return; const t0 = wxNow(), st0 = w.st;
  for (let h = 0; h < hrs; h++) {
    if (!WEATHER.q) wxStep(w, t0 + h + 1);
    const k = wxKind();
    w.wet = k === "rain" ? 1 : k === "heat" ? 0 : Math.max(0, w.wet - 1 / WEATHER.dryH);
    const floor = wxSnowMin();
    if (k === "snow") w.snow = Math.min(1, w.snow + 1 / WEATHER.snowH);
    else w.snow = Math.max(floor, w.snow - (k === "rain" ? 3 : k === "heat" ? 4 : 1) / WEATHER.meltH);
    // песчаная буря: за каждый час разложенного на земле — вдвое меньше
    if (k === "sand") wxBury(0, 0.5, true); }
  wxApply();
  // полярные: сменились (утром) — подсказка, на сколько суток
  { const p = polarOf(); if (p && w.polar !== p) { w.polar = p; const d = polarLeft();
      hint(p === "day" ? `<b>Полярный день</b> — ${d} сут. светло, даже ночью: орду видно целиком.` : `<b>Полярная ночь</b> — ${d} сут. темно, даже днём.`); } }
  if (WEATHER.q || !w.ev) return;
  if (w.st > 0 && !(st0 > 0)) hint(`<b>Гроза</b> — ${w.st} ч. Ночью молнии бьют в орду, в лес и в постройки; вышка рядом примет удар на себя. Своя молния — сильнее.`);
  const ek = w.ev[2], days = wxDays(w.ev[1] - w.ev[0]), on = wxNow() >= w.ev[0];
  if (!on && w.ev[0] - wxNow() <= 24 && w.said !== w.ev[0]) { w.said = w.ev[0];
    hint(`<b>Через ${w.ev[0] - wxNow()} ч — ${WX_SOON[ek]}, на ${days} сут.</b> ${WX_WHY[ek]}`); }
  if (on && w.saidR !== w.ev[0]) { w.saidR = w.ev[0];
    hint(`<b>${ek === "rain" ? "Пошли дожди" : WX_RU[ek][0].toUpperCase() + WX_RU[ek].slice(1)}</b> — ещё ${w.ev[1] - wxNow()} ч. ${WX_NOW[ek]}`); } }
/* Множители на сейчас — пересчёт раз в час и каждый кадр (горячие места — огонь, твари, стрельба — берут готовое из WXF):
   ground — насколько земля не даёт гореть траве (1 — не загорится и гаснет: дождь, мокрая, снег от 0,3), grass, forest, heap, tar —
   множитель распространения огня, creCatch — твари поджигают друг друга (в дождь — нет), catchK, spreadK, burnK — постройки (BLAZE),
   range — дальность стрельбы (буря), bolt — своя молния (гроза), heat — тепла домам (мороз). */
const WXF = { ground: 0, grass: 1, forest: 1, heap: 1, tar: 1, fireOut: 1, creCatch: 1, catchK: 1, spreadK: 1, burnK: 1, range: 1, bolt: 1, heat: 1 };
const wxPar = k => k === "clear" ? null : WEATHER[k];
function wxApply() { const w = wxState(), k = wxKind(), R = wxPar(k);
  const snow = w ? w.snow : 0, wet = w ? w.wet : 0;
  WXF.ground = Math.min(1, Math.max(k === "rain" ? 1 : 0, k === "heat" ? 0 : wet, snow / 0.3));
  // снег на земле — и без снегопада лес и постройки под ним горят хуже (как в снегопад, по доле снега); у жары, бури и мороза — свои
  const S = WEATHER.snow, sk = R ? 1 : Math.min(1, snow);
  const pick = f => R && R[f] != null ? R[f] : 1 + (S[f] - 1) * (R ? Math.min(1, snow) : sk);
  for (const f of ["forest", "heap", "tar", "creCatch", "catchK", "spreadK", "burnK"]) WXF[f] = pick(f);
  WXF.fireOut = Math.max(k === "sand" ? R.fireOut : 1, WXF.ground >= 1 ? (k === "rain" ? R : S).fireOut : 1);
  WXF.grass = R && R.grass || 1; WXF.range = R && R.range || 1; WXF.heat = R && R.heat || 1;
  WXF.bolt = wxStorm() ? WEATHER.storm.bolt : 1; }
/* трава и голая земля под дождём, мокрая или под снегом не загораются (подсыхает — загорается с долей сухости); лес, куча тел,
   смола и порох — своё топливо, их — множителем распространения (fireTick) */
const wxFuel = c => FOR[c] || HEAP[c] > 0.3 || (FTAR && FTAR[c] > 0.05);
const wxIgnite = c => WXF.ground <= 0 || wxFuel(c) || Math.random() >= WXF.ground;
// множитель распространения огня на клетку c
const wxSpread = c => FOR[c] ? WXF.forest : HEAP[c] > 0.3 ? WXF.heap : WXF.grass;
/* Подпись погоды для шапки и подсказки: значок и часы; подсказка — словами */
const WX_TIP = {
  rain: "порох отсырел и не рвётся; трава и земля не горят, огонь на них гаснет; лес горит медленно; горящие твари не поджигают соседних",
  heat: "трава, лес и постройки горят в полтора раза сильнее, твари поджигают друг друга чаще; лужи высыхают, лёд тает втрое быстрее",
  sand: "вышки, лучники и маги бьют на 40 % ближе; песок засыпает воду, смолу и порох на земле; огонь на голой земле гаснет",
  frost: "вода сразу замерзает и не тает — скользко, сковывает; тепла домам вдвое; лес горит хуже" };
function wxTip() { const w = wxState(), k = wxKind(); if (!w) return "";
  const hrs = WEATHER.q ? "" : ` ещё ${wxLeft(w)} ч`, storm = wxStorm();
  const base = `${storm ? "гроза" : WX_RU[k]}${w.hv && k !== "clear" && !storm ? ", сильный" : ""}${hrs}`;
  const fire = storm ? "ночью молнии бьют в орду, лес и постройки — вышка рядом берёт удар на себя; своя молния в полтора раза сильнее; " + WX_TIP.rain
    : WX_TIP[k] ? WX_TIP[k]
    : k === "snow" || w.snow >= 0.3 ? "под снегом трава не горит; лес и постройки горят хуже"
    : w.wet > 0 ? `земля мокрая — трава горит плохо, высохнет через ${Math.ceil(w.wet * WEATHER.dryH)} ч` : "";
  const soon = wxSoon();
  return (soon ? `${WX_RU[k]}; через ${soon} ч — ${WX_SOON[w.ev[2]]} на ${wxDays(w.ev[1] - w.ev[0])} сут.` : base) + (fire ? ` — ${fire}` : ""); }
// событие скоро (за сутки) — сколько часов до него; иначе 0
const wxSoon = () => { const w = run && run.wx; if (WEATHER.q || !w || !w.ev) return 0; const d = w.ev[0] - wxNow(); return d > 0 && d <= 24 ? d : 0; };
/* Полярные дни и ночи (снежная пустошь, BIOMES.snow.polar): по len суток — «day» (светло и ночью: небо дня, тьмы нет, твари видны
   целиком), потом столько же — «night» (темно и днём: небо ночи, тьма ночная). Часы суток, орда и работа — как обычно. "" — нет. */
const polarOf = () => { const P = biomeOf().polar; if (!P || !run) return ""; return POLAR_Q || (Math.floor(run.night / P.len) % 2 === 0 ? "day" : "night"); };
// сколько суток ещё (с сегодняшними)
const polarLeft = () => { const P = biomeOf().polar; return P && run ? P.len - run.night % P.len : 0; };
// порох в дождь отсырел — не рвётся (sim/forma.js: fPowIgnite, бомба, вихрь)
const wxPowderWet = () => wxKind() === "rain";
/* Песок засыпает разложенное своим кругом на земле (буря): воды, смолы и пороха в каждой клетке — ×mul и −sub; лёд не трогает;
   flow — пересчитать путь тварей (раз в час; ночью каждую секунду — дорого, лужи и так уходят в fWaterStep) */
function wxBury(sub, mul, flow) { if (typeof FWAT === "undefined" || !FWAT) return;
  for (const i of fWL) if (!FICE[i]) FWAT[i] = Math.max(0, FWAT[i] * mul - sub);
  for (const i of fTL) FTAR[i] = Math.max(0, FTAR[i] * mul - sub);
  for (const c of [...fPWS]) { FPOW[c] = FPOW[c] * mul - sub; if (FPOW[c] <= 0.02) { FPOW[c] = 0; fPWS.delete(c); } }
  if (flow) flowDirty = true; }
/* Ночью (step, sim/step.js): в бурю песок засыпает раз в секунду; в грозу — молния с неба раз в every секунд:
   в орду (horde) — по твари и до hits ближайших к ней (без цепи по мокрым); в постройку (bld) — вышка в reach клеток
   берёт удар на себя (громоотвод: только урон), без неё — урон и пожар с WXF.catchK; иначе — в лес (загорается). */
let wxBoltT = 3, wxBuryT = 0;
function wxNightTick(dt) { if (POLIGON) return; const k = wxKind();
  if (k === "sand" && (wxBuryT += dt) >= 1) { wxBury(WEATHER.sand.bury * wxBuryT, 1); wxBuryT = 0; }
  if (!wxStorm() || (wxBoltT -= dt) > 0) return;
  const S = WEATHER.storm, r = Math.random(); wxBoltT = S.every[0] + Math.random() * (S.every[1] - S.every[0]);
  // разряд считает по слоям своего круга (вода, лёд, пар) — завести их, если кругом ещё не били
  formaLand();
  if (r < S.horde && n > 0) for (let a = 0; a < 8; a++) { const i = (Math.random() * n) | 0; if (!(HP[i] > 0)) continue;
    const x = X[i], z = Z[i], c = (z | 0) * GW + (x | 0), R2 = S.R * S.R, near = [];
    for (let j = 0; j < n; j++) { if (!(HP[j] > 0)) continue; const d = (X[j] - x) ** 2 + (Z[j] - z) ** 2; if (d <= R2) near.push([d, j]); }
    near.sort((p, q) => p[0] - q[0]);
    for (const [, j] of near.slice(0, S.hits)) { if (VIMM[VID[j]] & 1) continue; HP[j] -= T_HP * S.dmg * (KIND[j] ? 0.5 : 1); SRC[j] = 0; STN[j] = Math.max(STN[j], 0.6); if (TARD[j] > 0) BRN[j] = BURN.dur; }
    const y = fCreY(c); fBoltLine(x, y + 40, z, x, y + 0.8, z); fBoltSpark(c); SND.play("bolt_hit", { at: [x, z] }); wxThunder(x, z, 1); return; }
  if (r < S.horde + S.bld) { const L = BLDS.filter(b => !b.gone && !b.nest && bAlive(b)); if (L.length) {
    const b = L[(Math.random() * L.length) | 0], bx = b.x0 + b.size / 2, bz = b.z0 + b.size / 2; let rod = null, rd = S.reach * S.reach;
    for (const o of L) { if (!SUP[o.kind] || !SUP[o.kind].perch) continue; const d = (o.x0 + o.size / 2 - bx) ** 2 + (o.z0 + o.size / 2 - bz) ** 2; if (d <= rd) { rd = d; rod = o; } }
    const t = rod || b, tx = t.x0 + t.size / 2, tz = t.z0 + t.size / 2, top = fTop(fCell(tx, tz)) + (rod ? 16 : 7), H = bHp(t) * S.bldDmg;
    fBoltLine(tx, top + 40, tz, tx, top, tz);
    for (const c of t.cells) if (PALHP[c] > 0 && (PALHP[c] -= H) <= 0) breakPal(c);
    if (!rod && BLAZE.on && Math.random() < WXF.catchK) blazeStart(t);
    UI.floatAt(tx, tz, rod ? `<b>молния — в вышку</b>` : `<b class="bad">молния</b>`, 0);
    SND.play("bolt_hit", { at: [tx, tz] }); wxThunder(tx, tz, 1); return; } }
  for (let a = 0; a < 30; a++) { const c = fCell(1 + Math.random() * (GW - 2), 1 + Math.random() * (GH - 2)); if (!FOR[c]) continue;
    const x = c % GW + 0.5, z = ((c / GW) | 0) + 0.5; fBoltLine(x, fTop(c) + CAN[c] + 40, z, x, fTop(c) + CAN[c], z);
    BURNT[c] = 0; FUEL[c] = Math.max(FUEL[c], 255); ignite(c); SND.play("bolt_hit", { at: [x, z] }); wxThunder(x, z, 0.7); return; } }

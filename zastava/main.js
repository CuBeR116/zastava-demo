"use strict";
/* Кадр игры и запуск: интерфейс, демо, движок, сохранение, первый кадр. */

let last = 0, hudT = 0, fpsN = 0, fpsT = 0;
function frame(now) {
  const real = Math.min(0.05, (now - (last || now)) / 1000); last = now;
  perf.simLast = 0;
  if (phase !== "over" && !paused) { const t0 = performance.now();
    /* перемотка подхода (MARCH, data/balance.js): ночью, пока ни одна тварь не дошла до освещённого, — быстрее; набор и сброс плавные */
    const mWant = phase === "night" && !marchLit && (n || pending) ? MARCH.k : 1;
    marchK += (mWant - marchK) * Math.min(1, real / MARCH.ramp * 3);
    if (Math.abs(marchK - mWant) < 0.02) marchK = mWant;
    let dt = real * speed * marchK;
    while (dt > 1e-4) { const d = Math.min(dt, 1 / 30); step(d); dt -= d; }
    perf.simLast = performance.now() - t0;
    perf.sim = perf.sim * 0.9 + perf.simLast * 0.1; }
  runJob(clamp(12 - perf.simLast - perf.fill, 1.5, 5));   // пересчёт пути, если идёт: сколько осталось от кадра, от 1,5 до 5 мс
  if (!paused) windTick(real);
  focusTick(real); flingTick(real); folkTick(real); lightStep(real); wxFrame(real); draw(real); logTick(real); UI.tick(); audioTick(real); keepBarTick();
  fpsN++; if ((fpsT += real) >= 1) { perf.fps = fpsN / fpsT; fpsN = 0; fpsT = 0; }
  if ((hudT += real) > 0.2) { hudT = 0; updateHud(); }
  requestAnimationFrame(frame);
}
/* Облегчённый интерфейс (./zastava-ui.js): ему — только чтение состояния и «К бою». */
const uiV = new THREE.Vector3();
/* Значок над постройкой (автор 03.12.2026: «иконка дерева — над зданием, а не в стороне и ниже»): модель стоит на участке не по
   центру, а сверху подъём на пару метров почти не сдвигает точку на экране — значок садился сбоку на крышу. Теперь — по рамке
   самой модели: восемь углов на экран, значок — над самой высокой точкой, по ширине — над серединой крыши, при любом повороте камеры. */
function vBox(M) { if (!M.box) { const W = M.W, D = M.D, v = M.grid.v, a = [1e9, 1e9, 1e9], c = [-1, -1, -1];
    for (let i = 0; i < v.length; i++) if (v[i]) { const x = i % W, z = ((i / W) | 0) % D, y = (i / (W * D)) | 0;
      a[0] = Math.min(a[0], x);
      a[1] = Math.min(a[1], y);
      a[2] = Math.min(a[2], z);
      c[0] = Math.max(c[0], x);
      c[1] = Math.max(c[1], y);
      c[2] = Math.max(c[2], z); }
    M.box = [a[0] * VOXS, a[1] * VOXS, a[2] * VOXS, (c[0] + 1) * VOXS, (c[1] + 1) * VOXS, (c[2] + 1) * VOXS]; } return M.box; }
function pinOver(b) { const [x0, y0, z0, x1, y1, z1] = vBox(voxOf(b)), W = canvas.clientWidth, H = canvas.clientHeight;
  let t = 1e9, l = 1e9, r = -1e9, behind = false;
  for (const x of [x0, x1]) for (const y of [y0, y1]) for (const z of [z0, z1]) { uiV.set(b.x0 + x, y, b.z0 + z).project(cam);
    if (uiV.z > 1) behind = true;
    const sx = (uiV.x + 1) / 2 * W; t = Math.min(t, (1 - uiV.y) / 2 * H); l = Math.min(l, sx); r = Math.max(r, sx); }
  /* по ширине — середина рамки на экране (автор 04.12.2026: «иконка не над зданием, а куда-то налево»): точка над центром на высоте
     крыши у края экрана уезжает перспективой наружу — значок садился над левым краем здания */
  return [(l + r) / 2, t - 4, behind]; }
const UI = initUI({ $, icon: k => ICON[k], phase: () => phase, dayN: () => run.night + 1, N: () => N, edgeN: () => waveOf(run.night) >= 0 ? N : vanN, sideTxt: s => STRIKES.length ? strikeMark(s) : "", sides: () => sides,
  sidePoint: s => s === "N" ? [CX + 0.5, 4] : s === "S" ? [CX + 0.5, GH - 4] : s === "W" ? [4, CZ + 0.5] : [GW - 4, CZ + 0.5],
  project: (x, z, y = 0) => { uiV.set(x, y, z).project(cam);
    return [(uiV.x + 1) / 2 * canvas.clientWidth, (1 - uiV.y) / 2 * canvas.clientHeight, uiV.z > 1]; },
  mages: () => mages, wake: (i, ask) => wakeMage(i, ask), ward: () => ward, heroes: () => run.heroes, day: () => (run && run.plan) || null, G0: i => CS[SQUAD[i][1]].G, toNight, skip: () => nextPart(), partH: p => DAY_PART_H[p], hour: () => dayHour(), hourS: () => HOUR_S, t0: () => DAY_T0,
  resume: () => { if (!paused) return; paused = false; SND.pause(false); renderTools(); },   // обучение демо: время пошло
  paused: () => paused, pause: () => { paused = !paused; SND.play(paused ? "pause_in" : "pause_out"); SND.pause(paused); UI.renderClock(true); },
  speed: () => speed, cycleSpeed: () => { speed = speed === 1 ? 2 : speed === 2 ? 4 : 1;
    SND.play("speed", { v: speed === 1 ? 0 : speed === 2 ? 1 : 2 });
    UI.renderClock(true);
    return speed; }, mgMul, placeInfo, mgFor: (act, p, i) => mgPick(act, p, i),
  /* днём над добывающими постройками — значок того, что они дают (автор 03.12.2026: «пока игроки не знают, какое здание что
     делает»); бледный — сейчас не даёт (разрушена, нет пути, лес кончился) */
  // голодные гарнизоны — перечёркнутая пшеница, днём и ночью
  hungrySpots: () => BLDS.filter(b => !b.gone && SUP[b.kind].eats && hungerSev(b) > 0 && VOXM[b.kind] && !(grab && grab.b === b)).map(b => ({ id: b, x: b.x0 + b.size / 2, z: b.z0 + b.size / 2, y: vTop(voxOf(b)) + 3, scr: pinOver(b), icon: ICON.food, sev: hungerSev(b) }))
    // проба «пожар»: над горящей — пламя (тушат — бледнее)
    .concat(BURNS.filter(b => !b.gone && VOXM[b.kind]).map(b => ({ id: "fire" + BLDS.indexOf(b), x: b.x0 + b.size / 2, z: b.z0 + b.size / 2, y: vTop(voxOf(b)) + 3, scr: pinOver(b), icon: ICON.fire, sev: 0, fire: b.ext > 0 ? 1 : 2 }))),
  prodSpots: () => [...(phase === "day" && run.sectors ? run.sectors.map((q, s) => q.cleared || !q.left ? null : { id: "s" + s, x: SECS[s].x + 0.5, z: SECS[s].z + 0.5, y: 4, icon: ICON.skull, txt: q.left, off: false }).filter(Boolean) : []),
    ...BLDS.filter(b => !b.gone && PROD_ICON[b.kind] && VOXM[b.kind] && !(grab && grab.b === b) && !(SUP[b.kind].res && distBig(distOf(b)))).map(b => ({ id: b, x: b.x0 + b.size / 2, z: b.z0 + b.size / 2, y: vTop(voxOf(b)) + 3, scr: pinOver(b),
    icon: ICON[PROD_ICON[b.kind]], off: prodOff(b) })), ...distSpots(), ...areaSpots(), ...crewSpots()],
  prog: () => N ? Math.min(1, Math.max(0, 1 - (pending + n) / N)) : 0, nightT: () => time });   // стрелки часов: доля перебитых, время ночи
// проверка отрядов
window.zastava.squads = () => BLDS.filter(b => !b.gone && b.sq).map(b => ({ kind: b.kind, at: [+b.sq.x.toFixed(1), +b.sq.z.toFixed(1)], home: b.sq.home, flag: b.flag, foe: b.sq.foe, path: b.sq.path ? b.sq.path.length - b.sq.pi : 0, men: menOf(b), hp: Math.round(b.ghp) }));
window.zastava.setFlag = (i, x, z) => { const b = BLDS[i];
  if (x === undefined) { SQ.clearFlag(b); return "убран"; }
  const h = SQ.homeOf(b);
  if (!SQ.pathTo(h[0], h[1], x + 0.5, z + 0.5)) return "не дойти";
  b.flag = [x, z];
  if (b.sq) { b.sq.path = null; b.sq.t = 0; }
  return "ok"; };
window.zastava.wind = (g, s) => { if (g !== undefined) { WIND.tg = WIND.g = WIND.g1 = g; WIND.t = s ?? 6; }
  return { g: +WIND.g.toFixed(2), gust: WIND.gust, t: +WIND.t.toFixed(1) }; };   // проверка ветра: задать порыв на s секунд
window.zastava.ui = UI;window.zastava.heroes = () => run.heroes; window.zastava.plan = () => run.plan;   // проверка дел
// модификаторы проверки в окне «?»
window.zastava.dayN = () => run.night + 1; window.zastava.sides = () => sides.slice(); window.zastava.N = () => N; window.zastava.sideRu = k => SIDE_RU[k]; window.zastava.nights = () => DAYS(); window.zastava.waveTonight = () => waveOf(run.night) >= 0; window.zastava.waveEvery = () => WAVE_EVERY; window.zastava.isDemo = () => DEMO;
// рост по ночам (08.12.2026): орда цикла, сколько суток до неё, сколько идёт с края этой ночью, расписание ночей
window.zastava.hordeN = () => NIGHTS[Math.min(NIGHTS.length - 1, cycOf(run.night))]; window.zastava.toWave = () => toWave(run.night); window.zastava.edgeN = () => waveOf(run.night) >= 0 ? N : vanN;
window.zastava.plan10 = (m = DAYS()) => Array.from({ length: m }, (_, k) => waveOf(k) >= 0 ? NIGHTS[waveOf(k)] : vanOf(k));
window.zastava.strikes = () => STRIKES.map((s, i) => ({ sides: s.sides.join(""), n: s.n, left: s.q.left, hold: !!s.q.hold, now: i === strikeI }));
/* проба «масса»: числа на ходу (zastava.massa({ pk: 8 })) и замер толпы в кольце r0…r1 клеток от крепости: сколько, ширина фронта
   поперёк хода (4 σ) и глубина вдоль хода, в клетках */
window.zastava.massa = o => Object.assign(MASSA, o || {});
// строй (STROY): числа на ходу и группы — сколько строем, сколько у черты, разброс от головы до хвоста в клетках
window.zastava.herd = o => { Object.assign(STROY, o || {}); const out = [];
  for (let g = 0; g < 256; g++) if (HCN[g] || HNR[g]) out.push({ g, n: HCN[g], near: HNR[g], spread: +HSP[g].toFixed(1), lo: HLO[g], hi: HHI[g] });
  return out; };
// проба «пожар»: горящие и бригады; поджечь постройку i — для проверки
window.zastava.blaze = i => { if (i !== undefined && BLDS[i]) blazeStart(BLDS[i]); return { burning: BURNS.map(b => [b.kind, BLDS.indexOf(b), bAlive(b) + "/" + b.total, +(b.ext || 0).toFixed(1)]), crews: blazeCrews(), busy: blazeBusy(), idle: popIdle, pop: run.pop }; };
window.zastava.douse = i => blazeDouse(BLDS[i]);
// погода (11.12.2026): держать k — "rain" | "snow" | "clear" (null — сама, по часам); h — прогнать часов; что сейчас и множители огня
window.zastava.weather = (k, h) => { if (k !== undefined) WEATHER.q = k || null; if (h) wxHours(h); wxApply(); updateHud();
  return { ...wxState(), now: wxKind(), fire: { ...WXF }, heat: winterOn() ? heatPlan() : null, coal: getRes("coal"), wood }; };
// рассвет и недобитые: сколько секунд тихо, сколько ушло этой ночью, сколько придёт с ордой
window.zastava.dawn = () => ({ quiet: +dawnQ.toFixed(1), left: run.dawnLeft || 0, carry: run.carry || 0 });
window.zastava.rally = () => ({ hold: MASSA.on && mgRush <= 0, gathered: Math.round(mgG), t: +mgT.toFixed(1), rush: +Math.max(0, mgRush).toFixed(1) });
window.zastava.spread = (r0, r1) => { let m = 0, sx = 0, sz = 0; const P = [];
  for (let i = 0; i < n; i++) { const dx = X[i] - CX - 0.5, dz = Z[i] - CZ - 0.5, r = Math.hypot(dx, dz); if (r < r0 || r > r1) continue; m++; sx += dx; sz += dz; P.push(dx, dz); }
  if (m < 3) return { m };
  const l = Math.hypot(sx, sz) || 1, ux = sx / l, uz = sz / l; let a = 0, a2 = 0, b = 0, b2 = 0;
  for (let k = 0; k < P.length; k += 2) { const t = P[k] * -uz + P[k + 1] * ux, u = P[k] * ux + P[k + 1] * uz; a += t; a2 += t * t; b += u; b2 += u * u; }
  return { m, width: Math.round(4 * Math.sqrt(Math.max(0, a2 / m - (a / m) ** 2))), depth: Math.round(4 * Math.sqrt(Math.max(0, b2 / m - (b / m) ** 2))) }; };
initMods(window.zastava);
// демо: обучение и конец демо
if (DEMO && !POLIGON) import(new URL("zastava/lib/zastava-demo.js", document.baseURI).href).then(m => { window.zastava.demo = m.initDemo(window.zastava); });
(async () => {
  const eng = await loadEngine();
  for (const s of eng.sp) { const t = TUNE[s.name]; if (t) { s.rK = t.rK || 1; s.cost *= t.costK || 1; } LIB[s.name] = s; }
  CS = eng.cs;
  WARD_SP = LIB[WARD_SPELL];
  $("src").textContent = eng.live ? "живые числа" : "снимок 01.12.2026";
  // ?дерево=N&камень=N&еда=N — запас на старте, склад крепости — не меньше (окно «?», 05.12.2026)
  { const q0 = new URLSearchParams(location.search);
    for (const [k, r] of [["дерево", "wood"], ["камень", "stone"], ["еда", "food"]]) { const v = Math.round(+q0.get(k) || 0);
      if (v > 0) { START_RES[r] = v; CAP_KEEP[r] = Math.max(CAP_KEEP[r], v); } } }
  resize(); newRun(); logDevice();
  /* есть сохранение — продолжить? Пока игрок не ответил, партия не сохраняется (saveHold, sim/save.js): при запуске игра уже
     держит новую пустую партию, и она затёрла бы сохранение, стоит свернуть вкладку или перезагрузить страницу (автор
     09.12.2026: «А куда мой сейв делся? У меня 6 день был»). Прежнее сохранение при запуске кладётся в запасной ключ
     (SAVE_KEY + "_prev"), если оно не раньше запасного по суткам и часу; ?сейв=прошлый — вернуть запасное. */
  if (!POLIGON && !/[?&](день|ночь|day|night|бой)(=|&|$)/.test(decodeURIComponent(location.search))) { const prog = S => S && S.run ? S.run.night * 100 + ((S.run.plan && S.run.plan.hours) || 0) : -1;
    /* ?сейв=save-….json — сохранение с ПК (10.12.2026: загрузка упала, и недогруженная партия сохранилась поверх — вернуть
       копию, что пришла в журнал при запуске; файлы — logs/ на ПК, собирает tools/zastava_log_report.py --save) */
    const svQ = new URLSearchParams(location.search).get("сейв") || "", svFile = /^save-[\w-]+\.json$/.test(svQ) ? svQ : "";
    const back = svQ === "прошлый" ? idb.get(SAVE_KEY + "_prev").then(P => P && idb.put(SAVE_KEY, P)).catch(() => {})
      : svFile ? fetch("/logs/" + svFile).then(r => r.ok ? r.json() : null).then(P => P && P.run && idb.put(SAVE_KEY, P)).catch(() => {}) : Promise.resolve();
    back.then(() => Promise.all([idb.get(SAVE_KEY), idb.get(SAVE_KEY + "_prev").catch(() => null)])).then(([S, P]) => {
    if (!S || S.v !== SAVE_V || S.map !== MAPN || !S.run) { saveHold = false; return; }
    if (prog(S) >= prog(P)) idb.put(SAVE_KEY + "_prev", S).catch(() => {});
    // пока выбирают — без заставки дня (lib/zastava-ui.js, dayIntro); успела начаться — убрать
    window.zastavaIntroHold = true; document.querySelectorAll(".dayin").forEach(e => e.remove());
    const el = $("secSheet"), h = String(DAY_T0 + ((S.run.plan && S.run.plan.hours) || 0)).padStart(2, "0");
    // продолжили — заставка дня с часом партии; новая партия — заставка первого дня
    const ask = () => { el.innerHTML = `<h3>Продолжить партию?</h3><p>Сутки ${S.run.night + 1}, ${h}:00 · жителей ${S.run.pop || 0} · построек ${S.blds.length}. Сохранено ${new Date(S.at).toLocaleString("ru-RU", { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" })}.</p>`
        + `<div class="sc-row"><button type="button" class="sc-go" id="svGo">Продолжить</button></div><button type="button" class="mg-skip" id="svNew">Новая партия</button>`;
      el.classList.remove("off"); el.classList.add("on");
      /* загрузка (автор 10.12.2026: «нажимаешь — и игра виснет на секунду»): партия поднимается около секунды одним куском
         (рельеф, постройки, стены, пути) — сперва завеса с крутящейся печатью, через два кадра — сама загрузка, потом завеса
         тает. Без завесы нажатие выглядело как зависание */
      $("svGo").onclick = () => { done(); const v = document.createElement("div"); v.className = "loadVeil"; v.setAttribute("role", "status"); v.setAttribute("aria-label", "Загрузка партии");
        v.innerHTML = "<i></i>"; document.body.appendChild(v);
        requestAnimationFrame(() => requestAnimationFrame(() => { try { newRun(S); }
          /* загрузка упала — недогруженную партию не сохранять поверх (10.12.2026: так пропали уровень крепости, медяки и
             посаженный лес); ошибка уже в журнале (core/log.js) */
          catch (e) { saveHold = true; hint("<b>Сохранение не загрузилось целиком</b> — игра его не трогает. Напишите, что случилось: ошибка в журнале."); throw e; }
          finally { v.classList.add("off"); setTimeout(() => v.remove(), 400); } })); };
      $("svNew").onclick = () => { done(); saveDel(); UI.morning(); }; };
    // вопрос закрыли, не ответив (лист сектора — то же окно), — задаётся снова
    const iv = setInterval(() => { if (!el.classList.contains("on") || !$("svGo")) ask(); }, 1000);
    const done = () => { clearInterval(iv); saveAskStop = null; if ($("svGo")) el.classList.remove("on"); window.zastavaIntroHold = false; saveHold = false; };
    saveAskStop = done; ask(); }).catch(() => { saveHold = false; }); }
  else saveHold = false;
  // ?ночь=5 или ?день=5 — сразу на пятые сутки (проверка нагрузки на телефоне)
  const q = new URLSearchParams(location.search), jump = +(q.get("ночь") || q.get("день") || q.get("night") || q.get("day") || 0);
  if (jump > 1 && jump <= DAYS()) { run.night = jump - 1; wood += 300; stone += 300; startNight(); }
  if (q.has("бой") || POLIGON) toNight();
  /* полигон кругов: сразу ночь, в руке — свой круг */
  if (POLIGON) { formaSync(); sel = 0; renderTools();
    setTimeout(() => hint("<b>Полигон кругов.</b> Орда идёт без конца, этер магов полон, крепость не падает. Справа внизу ✎ — мастерская (игра на паузе): нарисуйте, соберите — и коснитесь поля своим кругом. Время — кнопка слева внизу."), 400); }   // ?бой — сразу ночь, без дня (окно «?», 03.12.2026)
  /* Загрузилась игра — пауза (автор 05.12.2026: «когда игра грузится, паузу ставить»): время дня не уходит, пока грузятся
     картинки и звук и пока игрок осматривается; идёт с касания кнопки времени (ночью — кнопки паузы). В обучении демо пауза
     снимается сама на шаге «время идёт» (window.zastava.resume). */
  paused = true; renderTools();
  // ?академия — сразу экран Академии (проверка меты; sim/meta.js, ui/academy.js)
  if (q.has("академия") && !DEMO) openAcademy();
  setTimeout(() => { if (paused && !(window.zastava.timeHeld && window.zastava.timeHeld())) hint(phase === "day" ? "<b>Пауза</b> — время стоит. Коснитесь часов слева внизу, чтобы пошло." : "<b>Пауза</b> — коснитесь кнопки слева внизу, чтобы бой пошёл."); }, 4600);
  requestAnimationFrame(frame);
})();

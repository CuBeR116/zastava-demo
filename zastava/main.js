"use strict";
/* Кадр игры и запуск: интерфейс, демо, движок, сохранение, первый кадр. */

let last = 0, hudT = 0, fpsN = 0, fpsT = 0;
function frame(now) {
  const real = Math.min(0.05, (now - (last || now)) / 1000); last = now;
  perf.simLast = 0;
  if (phase !== "over" && !paused) { const t0 = performance.now();
    let dt = real * speed;
    while (dt > 1e-4) { const d = Math.min(dt, 1 / 30); step(d); dt -= d; }
    perf.simLast = performance.now() - t0;
    perf.sim = perf.sim * 0.9 + perf.simLast * 0.1; }
  runJob(clamp(12 - perf.simLast - perf.fill, 1.5, 5));   // пересчёт пути, если идёт: сколько осталось от кадра, от 1,5 до 5 мс
  if (!paused) windTick(real);
  focusTick(real); folkTick(real); lightStep(real); draw(real); logTick(real); UI.tick(); audioTick(real); keepBarTick();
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
function pinOver(b) { const [x0, y0, z0, x1, y1, z1] = vBox(VOXM[b.kind]), W = canvas.clientWidth, H = canvas.clientHeight;
  let t = 1e9, l = 1e9, r = -1e9, behind = false;
  for (const x of [x0, x1]) for (const y of [y0, y1]) for (const z of [z0, z1]) { uiV.set(b.x0 + x, y, b.z0 + z).project(cam);
    if (uiV.z > 1) behind = true;
    const sx = (uiV.x + 1) / 2 * W; t = Math.min(t, (1 - uiV.y) / 2 * H); l = Math.min(l, sx); r = Math.max(r, sx); }
  /* по ширине — середина рамки на экране (автор 04.12.2026: «иконка не над зданием, а куда-то налево»): точка над центром на высоте
     крыши у края экрана уезжает перспективой наружу — значок садился над левым краем здания */
  return [(l + r) / 2, t - 4, behind]; }
const UI = initUI({ $, icon: k => ICON[k], phase: () => phase, dayN: () => run.night + 1, N: () => N, sides: () => sides,
  sidePoint: s => s === "N" ? [CX + 0.5, 4] : s === "S" ? [CX + 0.5, GH - 4] : s === "W" ? [4, CZ + 0.5] : [GW - 4, CZ + 0.5],
  project: (x, z, y = 0) => { uiV.set(x, y, z).project(cam);
    return [(uiV.x + 1) / 2 * canvas.clientWidth, (1 - uiV.y) / 2 * canvas.clientHeight, uiV.z > 1]; },
  mages: () => mages, ward: () => ward, heroes: () => run.heroes, day: () => (run && run.plan) || null, G0: i => CS[SQUAD[i][1]].G, toNight, skip: () => nextPart(), partH: p => DAY_PART_H[p], hour: () => dayHour(), hourS: () => HOUR_S, t0: () => DAY_T0,
  resume: () => { if (!paused) return; paused = false; SND.pause(false); renderTools(); },   // обучение демо: время пошло
  paused: () => paused, pause: () => { paused = !paused; SND.play(paused ? "pause_in" : "pause_out"); SND.pause(paused); UI.renderClock(true); },
  speed: () => speed, cycleSpeed: () => { speed = speed === 1 ? 2 : speed === 2 ? 4 : 1;
    SND.play("speed", { v: speed === 1 ? 0 : speed === 2 ? 1 : 2 });
    UI.renderClock(true);
    return speed; }, mgMul, placeInfo, mgFor: (act, p) => MG_FOR[act] ? MG_FOR[act][(run.night + p) % 2] : "",
  /* днём над добывающими постройками — значок того, что они дают (автор 03.12.2026: «пока игроки не знают, какое здание что
     делает»); бледный — сейчас не даёт (разрушена, нет пути, лес кончился) */
  // голодные гарнизоны — перечёркнутая пшеница, днём и ночью
  hungrySpots: () => BLDS.filter(b => !b.gone && SUP[b.kind].eats && hungerSev(b) > 0 && VOXM[b.kind] && !(grab && grab.b === b)).map(b => ({ id: b, x: b.x0 + b.size / 2, z: b.z0 + b.size / 2, y: vTop(VOXM[b.kind]) + 3, scr: pinOver(b), icon: ICON.food, sev: hungerSev(b) })),
  prodSpots: () => [...(phase === "day" && run.sectors ? run.sectors.map((q, s) => q.cleared || !q.left ? null : { id: "s" + s, x: SECS[s].x + 0.5, z: SECS[s].z + 0.5, y: 4, icon: ICON.skull, txt: q.left, off: false }).filter(Boolean) : []),
    ...BLDS.filter(b => !b.gone && PROD_ICON[b.kind] && VOXM[b.kind] && !(grab && grab.b === b)).map(b => ({ id: b, x: b.x0 + b.size / 2, z: b.z0 + b.size / 2, y: vTop(VOXM[b.kind]) + 3, scr: pinOver(b),
    icon: ICON[PROD_ICON[b.kind]], off: prodOff(b) }))],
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
window.zastava.dayN = () => run.night + 1; window.zastava.sides = () => sides.slice(); window.zastava.N = () => N; window.zastava.sideRu = k => SIDE_RU[k]; window.zastava.nights = () => DAYS(); window.zastava.waveTonight = () => waveOf(run.night) >= 0; window.zastava.waveEvery = () => WAVE_EVERY; window.zastava.isDemo = () => DEMO; initMods(window.zastava);
// демо: обучение и конец демо
if (DEMO) import(new URL("zastava/lib/zastava-demo.js", document.baseURI).href).then(m => { window.zastava.demo = m.initDemo(window.zastava); });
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
  // есть сохранение — продолжить?
  if (!/[?&](день|ночь|day|night|бой)(=|&|$)/.test(decodeURIComponent(location.search))) idb.get(SAVE_KEY).then(S => {
    if (!S || S.v !== SAVE_V || S.map !== MAPN || !S.run) return;
    const el = $("secSheet"), h = String(DAY_T0 + ((S.run.plan && S.run.plan.hours) || 0)).padStart(2, "0");
    el.innerHTML = `<h3>Продолжить партию?</h3><p>Сутки ${S.run.night + 1}, ${h}:00 · жителей ${S.run.pop || 0} · построек ${S.blds.length}. Сохранено ${new Date(S.at).toLocaleString("ru-RU", { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" })}.</p>`
      + `<div class="sc-row"><button type="button" class="sc-go" id="svGo">Продолжить</button></div><button type="button" class="mg-skip" id="svNew">Новая партия</button>`;
    el.classList.add("on");
    $("svGo").onclick = () => { el.classList.remove("on"); newRun(S); };
    $("svNew").onclick = () => { el.classList.remove("on"); saveDel(); }; }).catch(() => {});
  // ?ночь=5 или ?день=5 — сразу на пятые сутки (проверка нагрузки на телефоне)
  const q = new URLSearchParams(location.search), jump = +(q.get("ночь") || q.get("день") || q.get("night") || q.get("day") || 0);
  if (jump > 1 && jump <= DAYS()) { run.night = jump - 1; wood += 300; stone += 300; startNight(); }
  if (q.has("бой")) toNight();   // ?бой — сразу ночь, без дня (окно «?», 03.12.2026)
  /* Загрузилась игра — пауза (автор 05.12.2026: «когда игра грузится, паузу ставить»): время дня не уходит, пока грузятся
     картинки и звук и пока игрок осматривается; идёт с касания кнопки времени (ночью — кнопки паузы). В обучении демо пауза
     снимается сама на шаге «время идёт» (window.zastava.resume). */
  paused = true; renderTools();
  setTimeout(() => { if (paused && !(window.zastava.timeHeld && window.zastava.timeHeld())) hint(phase === "day" ? "<b>Пауза</b> — время стоит. Коснитесь часов слева внизу, чтобы пошло." : "<b>Пауза</b> — коснитесь кнопки слева внизу, чтобы бой пошёл."); }, 4600);
  requestAnimationFrame(frame);
})();

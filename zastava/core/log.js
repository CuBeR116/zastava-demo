"use strict";
/* Статистика с устройств на ПК автора (zastava_log_server.py); ошибки и зависания — со стеком и последними действиями. */

/* ===================== ЖУРНАЛ НА ПК ===================== */
/* Статистика с устройств — на ПК автора (решено автором 02.12.2026: «с разных устройств буду тестить, а логи собираем тут»).
   Страница, открытая с tools/zastava_log_server.py, шлёт POST /log: в начале — устройство (видеокарта, ядра, память, экран),
   каждые 2 с ночью (10 с днём) — кадры (средние и 95-й процентиль времени кадра), тварей на поле и в кадре, огонь, шаг,
   отрисовка, пересчёт пути; в конце ночи — итог; ошибки страницы. Пачками раз в 10 с и при уходе со страницы.
   Нет сервера журнала (открыто иначе) — после трёх неудач молчит. Имя устройства — ?кто=A53 (запоминается). */
const LOG = (() => { const q = new URLSearchParams(location.search), ls = (k, v) => { try { if (v !== undefined) localStorage.setItem(k, v);
      return localStorage.getItem(k); } catch (e) { return v || null; } };
  const dev = ls("zastava-dev") || ls("zastava-dev", Math.random().toString(36).slice(2, 8)), who = q.get("кто") ? ls("zastava-who", q.get("кто")) : ls("zastava-who") || "";
  return { sid: Math.random().toString(36).slice(2, 10), dev, who, queue: [], fails: 0, off: location.protocol === "file:", frames: [], t: 0 }; })();
function logRec(t, o) { if (LOG.off) return;
  LOG.queue.push({ t, sid: LOG.sid, dev: LOG.dev, who: LOG.who, at: Math.round(performance.now()), ...o });
  if (LOG.queue.length > 400) LOG.queue.splice(0, LOG.queue.length - 400); }
function logFlush(beacon) { if (LOG.off || !LOG.queue.length) return; const body = JSON.stringify(LOG.queue); LOG.queue = [];
  if (beacon && navigator.sendBeacon) { navigator.sendBeacon("/log", body); return; }
  fetch("/log", { method: "POST", body, keepalive: body.length < 60000, headers: { "Content-Type": "application/json" } })
    .then(r => { if (!r.ok) throw 0; LOG.fails = 0; }).catch(() => { if (++LOG.fails >= 3) LOG.off = true; }); }
// при запуске (main.js): устройство в журнал, обёртки ключевых функций, сторож зависаний
function logDevice() { logWrap(); logDog(); setTimeout(logSaveSend, 3000); let gpu = "";
  // картинка пропала (чёрный экран: видеокарта сбросила контекст)
  try { renderer.domElement.addEventListener("webglcontextlost", () => logErr("webgl", "контекст WebGL потерян — чёрный экран")); } catch (e) {}
  try { const gl = renderer.getContext(), ext = gl.getExtension("WEBGL_debug_renderer_info");
    gpu = ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER); } catch (e) {}
  logRec("start", { ua: navigator.userAgent, gpu, cores: navigator.hardwareConcurrency || 0, mem: navigator.deviceMemory || 0, scr: [screen.width, screen.height], view: [innerWidth, innerHeight], dpr: devicePixelRatio,
    px: renderer.getPixelRatio(), url: location.search, horde: HORDE, engine: $("src").textContent }); }
function logSample() { const f = LOG.frames.slice().sort((a, b) => a - b), p95 = f.length ? f[Math.min(f.length - 1, Math.floor(f.length * 0.95))] : 0, avg = f.length ? f.reduce((a, b) => a + b, 0) / f.length : 0;
  LOG.frames = [];
  logRec("s", { ph: phase, night: run.night + 1, n, pending, vis: perf.vis || 0, mass: +massInfo.k.toFixed(2), hid: massInfo.hid, mms: +massInfo.ms.toFixed(1), fires: fireList.length, fps: +(avg ? 1000 / avg : 0).toFixed(1), p95: +p95.toFixed(1),
    sim: +perf.sim.toFixed(2), fill: +perf.fill.toFixed(2), flow: Math.round(perf.flow), job: !!job, dist: Math.round(dist), speed, keep: Math.round(phase === "night" ? keepHP : keepMax()), keepLv, carts: carts.length, tris: perf.tris, paused }); }
function logTick(real) { LOG.frames.push(real * 1000); if (LOG.frames.length > 600) LOG.frames.shift(); logBeat(real);
  LOG.t += real; const every = phase === "night" ? 2 : 10; if (LOG.t >= every) { LOG.t = 0; logSample(); }
  if ((LOG.flushT = (LOG.flushT || 0) + real) >= 10) { LOG.flushT = 0; logFlush(false); } }
addEventListener("pagehide", () => logFlush(true)); document.addEventListener("visibilitychange", () => { if (document.visibilityState === "hidden") logFlush(true); });
/* ===================== ОШИБКИ И ЗАВИСАНИЯ =====================
   Автор 09.12.2026: «если возникают ошибки или ещё что, в логи писать. Сейчас поймал софтлок: игра вообще перестала
   реагировать и даже страницу нельзя перезагрузить». Что пишется (в тот же logs/zastava-ДАТА.jsonl на ПК):
   - err — ошибка страницы, отвергнутое обещание или console.error: текст, стек, фаза, сутки и последние действия (crumbs);
     после ошибки журнал уходит на ПК через полсекунды, а не через 10 с — следом может случиться падение;
   - hang — страница не отвечает дольше LOG_DOG.ms: пишет сторож — фоновый поток (Web Worker), он живёт, когда главный
     поток встал. В записи: последние действия игрока и вызовы (crumbs), где застряли (stack — какие из отмеченных функций
     не вернулись), и состояние из последнего «пульса» (фаза, сутки, пауза, твари). При первом зависании сторож сам читает
     сохранение партии из IndexedDB и шлёт его кусками (save_dump) — по нему зависание можно повторить; собрать файл:
     python tools/zastava_log_report.py --save;
   - hang_end — отвисла: сколько стояла (долгая загрузка на слабом телефоне — тоже сюда, не путать с зависанием);
   - crumbs — новые отметки раз в 3 с: если вкладка падает целиком (кончилась память), сторож умирает с ней — след остаётся;
   - err webgl — пропала картинка (видеокарта сбросила контекст).
   Отметки (logMark) — касания (что нажали), клавиши и вход в ключевые функции игры (logWrap в logDevice): стройка,
   перенос, снос, ночь, утро, сохранение, загрузка партии. Частые (шаг, кадр, пересчёт пути) — только в «стек», без отметок.
   Сторож включается с первым пульсом кадра (загрузку не считает) и молчит, пока вкладка скрыта (кадры там стоят). */
const LOG_DOG = { ms: 6000, part: 120000, crumbs: 40 };
LOG.crumbs = [];
function logMark(s, o) { const c = [Math.round(performance.now()), String(s).slice(0, 60)];
  if (o !== undefined) c.push(typeof o === "string" ? o.slice(0, 80) : JSON.stringify(o).slice(0, 80));
  LOG.crumbs.push(c); if (LOG.crumbs.length > LOG_DOG.crumbs) LOG.crumbs.shift();
  if (LOG.dog) try { LOG.dog.postMessage({ crumb: c }); } catch (e) {} }
let logErrN = 0; const logErrSeen = new Map();
function logErr(kind, msg, stack, extra) { msg = String(msg || "").slice(0, 300);
  const seen = (logErrSeen.get(msg) || 0) + 1; logErrSeen.set(msg, seen);
  if (seen > 3 || ++logErrN > 60) return;   // одна и та же — не больше трёх раз; всего — не больше 60 за сессию
  logRec("err", { kind, msg, stack: String(stack || "").slice(0, 900), ph: typeof phase !== "undefined" ? phase : "", night: typeof run !== "undefined" && run ? run.night + 1 : 0,
    paused: typeof paused !== "undefined" ? paused : null, crumbs: LOG.crumbs.slice(-12), ...extra });
  logMark("err:" + kind, msg);
  clearTimeout(LOG.errT); LOG.errT = setTimeout(() => logFlush(false), 500); }
addEventListener("error", e => logErr("error", e.message || e, e.error && e.error.stack, { src: (e.filename || "").split("/").pop(), line: e.lineno || 0, col: e.colno || 0 }));
addEventListener("unhandledrejection", e => { const r = e.reason; logErr("promise", r && r.message || r, r && r.stack); });
{ const ce = console.error.bind(console);
  console.error = (...a) => { try { logErr("console", a.map(x => x && x.message ? x.message : typeof x === "object" ? JSON.stringify(x) : String(x)).join(" "), a.find(x => x && x.stack) && a.find(x => x && x.stack).stack); } catch (e) {}
    ce(...a); }; }
// касания и клавиши — что нажали последним
function logTap(e) { const t = e.target && e.target.closest ? e.target.closest("button,[data-t],[data-i],[data-a],[data-k],[id],canvas") || e.target : e.target; if (!t || !t.tagName) return;
  const d = t.dataset || {}, txt = (t.getAttribute && (t.getAttribute("aria-label") || t.title)) || (t.textContent || "").trim();
  logMark(e.type === "keydown" ? "key " + e.key : "tap " + t.tagName.toLowerCase() + (t.id ? "#" + t.id : "") + (t.classList && t.classList[0] ? "." + t.classList[0] : "")
    + Object.entries(d).slice(0, 2).map(([k, v]) => `[${k}=${String(v).slice(0, 12)}]`).join(""), e.type === "keydown" || t.tagName === "CANVAS" ? undefined : txt.slice(0, 30)); }
addEventListener("pointerdown", logTap, true); addEventListener("keydown", logTap, true);
/* Ключевые функции — отметка на входе и время, если долго (> 40 мс); частые — только «стек» для сторожа. Функции объявлены
   в общей области (function …): обёртка подменяет глобальное имя, вызовы из всех файлов идут через неё. */
const LOG_KEY = ["newRun", "restoreField", "saveRun", "toNight", "startNight", "endNight", "nextPart", "hourTick", "placeBuilding", "moveBuilding",
  "eraseBuilding", "roadsRedo", "roadFor", "wakeMage", "formaOpen", "openBuild", "openSector", "expoStart", "buildTerrain"];
// бригады и стены бригадой (sim/crews.js): wallStep, crewMenTick, crewAssign
// 10.12.2026: зависание в начале ночи — «стек» был пуст (не в шаге и не в отрисовке): отмечен кадр целиком, всё, что он
// зовёт, и таймеры; сторож считает вызовы с последнего пульса — цикл, что зовёт отмеченную функцию снова и снова, виден по числу
const LOG_HOT = ["frame", "step", "draw", "computeFlow", "computeBig", "computeCart", "riseStep", "staffAll", "voxBuildings", "wallStep", "crewMenTick", "crewAssign",
  "folkTick", "animalsTick", "focusTick", "flingTick", "lightStep", "audioTick", "keepBarTick", "spawn", "move"];
function logWrap() { if (LOG.wrapped) return; LOG.wrapped = true;
  for (const [names, key] of [[LOG_KEY, true], [LOG_HOT, false]]) for (const nm of names) { const f = window[nm]; if (typeof f !== "function" || f.__log) continue;
    const w = function (...a) { if (key) logMark("→" + nm); const dog = LOG.dog, t0 = performance.now();
      if (dog) try { dog.postMessage({ in: nm }); } catch (e) {}
      try { return f.apply(this, a); }
      finally { if (dog) try { dog.postMessage({ out: nm }); } catch (e) {}
        const ms = performance.now() - t0; if (key && ms > 40) logMark("←" + nm, Math.round(ms) + " мс"); } };
    w.__log = true;
    try { window[nm] = w; } catch (e) {} }
  // таймеры: обратный вызов — в «стек» с меткой (имя или начало текста функции)
  const st0 = window.setTimeout;
  window.setTimeout = function (fn, ms, ...a) { if (typeof fn !== "function") return st0(fn, ms, ...a);
    const nm = "таймер " + (fn.name || String(fn).replace(/\s+/g, " ").slice(0, 50));
    return st0(function () { const dog = LOG.dog; if (dog) try { dog.postMessage({ in: nm }); } catch (e) {}
      try { return fn.apply(this, arguments); } finally { if (dog) try { dog.postMessage({ out: nm }); } catch (e) {} } }, ms, ...a); };
  // UI.tick — метод, не глобальное имя
  if (typeof UI !== "undefined" && UI.tick && !UI.tick.__log) { const f = UI.tick;
    UI.tick = function (...a) { const dog = LOG.dog; if (dog) try { dog.postMessage({ in: "UI.tick" }); } catch (e) {}
      try { return f.apply(this, a); } finally { if (dog) try { dog.postMessage({ out: "UI.tick" }); } catch (e) {} } }; UI.tick.__log = true; } }
const LOG_DOG_SRC = `let url = "", key = "", meta = {}, last = 0, vis = true, armed = false, hung = 0, dumped = false, crumbs = [], fresh = [], st = {}, stack = [], calls = {};
const send = b => { const body = JSON.stringify(b); return fetch(url, { method: "POST", body, keepalive: body.length < 60000, headers: { "Content-Type": "application/json" } }).catch(() => {}); };
onmessage = e => { const d = e.data;
  if (d.init) { url = d.url; key = d.key; meta = d.meta; return; }
  if (d.in) { stack.push(d.in); if (stack.length > 30) stack.shift(); calls[d.in] = (calls[d.in] || 0) + 1; return; }
  if (d.out) { const i = stack.lastIndexOf(d.out); if (i >= 0) stack.splice(i, 1); return; }
  if (d.crumb) { crumbs.push(d.crumb); fresh.push(d.crumb); if (crumbs.length > ${LOG_DOG.crumbs}) crumbs.shift(); return; }
  if (d.vis !== undefined) { vis = d.vis; last = Date.now(); return; }
  if (d.hb) { last = Date.now(); armed = true; st = d.st || st; calls = {};
    if (hung) { send([{ t: "hang_end", ...meta, ms: last - hung, stack: stack.slice(), crumbs: crumbs.slice(-10) }]); hung = 0; } } };
setInterval(() => { if (!armed || !vis || hung) return; const now = Date.now(); if (now - last < ${LOG_DOG.ms}) return; hung = last;
  send([{ t: "hang", ...meta, after: now - last, st, stack: stack.slice(), calls, crumbs: crumbs.slice() }]); if (!dumped) { dumped = true; dump(); } }, 1000);
// след действий — на ПК раз в 3 с: если вкладка падает целиком (кончилась память — чёрный экран), сторож умирает с ней
setInterval(() => { if (!fresh.length || !url) return; send([{ t: "crumbs", ...meta, st, crumbs: fresh }]); fresh = []; }, 3000);
// сохранение партии — из той же базы, что у игры; базы нет — не создаём (иначе игра не создала бы своё хранилище)
function dump() { try { const r = indexedDB.open("zastava");
  r.onupgradeneeded = () => { try { r.transaction.abort(); } catch (e) {} };
  r.onsuccess = () => { try { const db = r.result; if (!db.objectStoreNames.contains("save")) return;
    const q = db.transaction("save", "readonly").objectStore("save").get(key);
    q.onsuccess = async () => { const s = q.result; if (!s) return; const txt = JSON.stringify(s), id = Math.random().toString(36).slice(2, 8), of = Math.ceil(txt.length / ${LOG_DOG.part});
      for (let k = 0; k < of; k++) await send([{ t: "save_dump", ...meta, id, k, of, key, part: txt.slice(k * ${LOG_DOG.part}, (k + 1) * ${LOG_DOG.part}) }]); }; } catch (e) {} }; } catch (e) {} }`;
function logDog() { if (LOG.off || LOG.dog || typeof Worker === "undefined") return;
  try { LOG.dog = new Worker(URL.createObjectURL(new Blob([LOG_DOG_SRC], { type: "text/javascript" })));
    LOG.dog.postMessage({ init: 1, url: new URL("/log", location.href).href, key: typeof SAVE_KEY !== "undefined" ? SAVE_KEY : "full", meta: { sid: LOG.sid, dev: LOG.dev, who: LOG.who } });
    for (const c of LOG.crumbs) LOG.dog.postMessage({ crumb: c }); } catch (e) { LOG.dog = null; } }
document.addEventListener("visibilitychange", () => { if (LOG.dog) LOG.dog.postMessage({ vis: document.visibilityState === "visible" }); });
/* Сохранение партии — на ПК при запуске страницы (10.12.2026: при зависании вкладка падает раньше, чем сторож успевает его
   прочесть). Раз на каждое новое сохранение (по времени сохранения, помнит устройство), кусками save_dump; собрать —
   python tools/zastava_log_report.py --save. Игра сохраняется и перед ночью — так приходит ровно тот вечер, где зависло. */
function logSaveSend() { if (LOG.off || typeof idb === "undefined") return;
  idb.get(SAVE_KEY).then(S => { if (!S || !S.at) return; let was = null; try { was = localStorage.getItem("zastava-sent-at"); } catch (e) {}
    if (String(S.at) === was) return;
    const txt = JSON.stringify(S), id = "s" + S.at.toString(36), of = Math.ceil(txt.length / LOG_DOG.part);
    (async () => { for (let k = 0; k < of; k++) { const ok = await fetch("/log", { method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify([{ t: "save_dump", sid: LOG.sid, dev: LOG.dev, who: LOG.who, why: "start", id, k, of, key: SAVE_KEY, part: txt.slice(k * LOG_DOG.part, (k + 1) * LOG_DOG.part) }]) }).then(r => r.ok, () => false);
        if (!ok) return; }
      try { localStorage.setItem("zastava-sent-at", String(S.at)); } catch (e) {} })(); }).catch(() => {}); }
/* Боец гарнизона пропал — в журнал с причиной (10.12.2026, автор: «опять вышка арбалетчика умерла сразу, а здание даже не
   тронули»; повторить не вышло): why — укус (squads), нет жителей (staffAll), жалованье (coinSupper); голод — отдельно. */
function logGuard(b, why, from, to) { if (LOG.off || !b) return; const at = [Math.round(b.x0 + b.size / 2), Math.round(b.z0 + b.size / 2)];
  logRec("guard", { kind: b.kind, why, from, to, at, ph: phase, night: run ? run.night + 1 : 0, hp: Math.round(100 * bAlive(b) / b.total), pop: run ? run.pop : 0 });
  logMark("боец: " + b.kind + " " + why, from + "→" + to); }
// пульс сторожу — из кадра (logTick), раз в 0,25 с
function logBeat(real) { if (!LOG.dog || (LOG.hbT = (LOG.hbT || 0) + real) < 0.25) return; LOG.hbT = 0;
  try { LOG.dog.postMessage({ hb: 1, st: { ph: phase, night: run ? run.night + 1 : 0, paused, speed, n, pending } }); } catch (e) {} }

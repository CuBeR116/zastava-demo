"use strict";
/* Статистика с устройств на ПК автора (zastava_log_server.py). */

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
function logDevice() { let gpu = "";
  try { const gl = renderer.getContext(), ext = gl.getExtension("WEBGL_debug_renderer_info");
    gpu = ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER); } catch (e) {}
  logRec("start", { ua: navigator.userAgent, gpu, cores: navigator.hardwareConcurrency || 0, mem: navigator.deviceMemory || 0, scr: [screen.width, screen.height], view: [innerWidth, innerHeight], dpr: devicePixelRatio,
    px: renderer.getPixelRatio(), url: location.search, horde: HORDE, engine: $("src").textContent }); }
function logSample() { const f = LOG.frames.slice().sort((a, b) => a - b), p95 = f.length ? f[Math.min(f.length - 1, Math.floor(f.length * 0.95))] : 0, avg = f.length ? f.reduce((a, b) => a + b, 0) / f.length : 0;
  LOG.frames = [];
  logRec("s", { ph: phase, night: run.night + 1, n, pending, vis: perf.vis || 0, mass: +massInfo.k.toFixed(2), hid: massInfo.hid, mms: +massInfo.ms.toFixed(1), fires: fireList.length, fps: +(avg ? 1000 / avg : 0).toFixed(1), p95: +p95.toFixed(1),
    sim: +perf.sim.toFixed(2), fill: +perf.fill.toFixed(2), flow: Math.round(perf.flow), job: !!job, dist: Math.round(dist), speed, keep: Math.round(phase === "night" ? keepHP : keepMax()), keepLv, carts: carts.length, tris: perf.tris, paused }); }
function logTick(real) { LOG.frames.push(real * 1000); if (LOG.frames.length > 600) LOG.frames.shift();
  LOG.t += real; const every = phase === "night" ? 2 : 10; if (LOG.t >= every) { LOG.t = 0; logSample(); }
  if ((LOG.flushT = (LOG.flushT || 0) + real) >= 10) { LOG.flushT = 0; logFlush(false); } }
addEventListener("pagehide", () => logFlush(true)); document.addEventListener("visibilitychange", () => { if (document.visibilityState === "hidden") logFlush(true); });
addEventListener("error", e => logRec("err", { msg: String(e.message || e), src: (e.filename || "").split("/").pop(), line: e.lineno || 0 }));

"use strict";
/* Касания и мышь: штрих стены, перенос, зажатие постройки, клавиши на ПК. */

/* Днём с выбранной кнопкой («Стена», «Снести») один палец рисует по полю; камера — двумя пальцами (щипок — приближение)
   или правой кнопкой мыши. Без выбранной кнопки и ночью один палец двигает камеру, касание — действие. */
const ptrs = new Map(); let gesture = null, stroke = null, grab = null;
/* Второй палец, пока постройка в руке (перенос или из листа стройки), двигает поле (автор 06.12.2026: «если хочешь
   переместить здание чуть подальше — надо поднять, поставить, переместить экран, повторить»); постройка остаётся над
   первым пальцем и едет вместе с полем под ним. */
let panPtr = null;
/* Зажать постройку днём (HOLD_MS, палец почти на месте) — она берётся и едет за пальцем; отпустить — встаёт, если место годится,
   иначе возвращается. Пока не ясно, зажим это или штрих, кнопка-инструмент ждёт: сдвинули палец — начинается её штрих
   с точки касания, быстро отпустили — срабатывает как касание. */
const HOLD_MS = 380;
const bldAt = (cx, cy) => { const g = groundAt(cx, cy); if (!g) return null; const x = Math.floor(g[0]), z = Math.floor(g[1]);
  const id = x >= 0 && z >= 0 && x < GW && z < GH ? BID[z * GW + x] : 0, b = id ? BLDS[id - 1] : null; return b && !b.gone ? { b, g } : null; };
const startStroke = (cx, cy) => { stroke = { tool, last: -1, put: 0, got: 0, skip: 0, lack: false, at: null, r: brushR(), done: new Set() };
  brushAt(cx, cy); };
/* перенос — как стройка из листа (автор 06.12.2026): постройка над пальцем на LIFT_PX, серединой, — палец её не закрывает */
function grabMove(cx, cy) { hotCancel(cx, cy); grab.cx = cx; grab.cy = cy; const g = groundAt(cx, cy - LIFT_PX); if (!g) return; const B = grab.b.size;
  // дом — к соседу в ряд (rowSnap, sim/build.js)
  const [nx, nz] = rowSnap(grab.b.kind, snapC(g[0] - B / 2), snapC(g[1] - B / 2), grab.b); if (nx === grab.nx && nz === grab.nz) return;
  grab.nx = nx; grab.nz = nz; const sp = spotOf(grab.b.kind, nx, nz, grab.b); grab.err = sp.err || null;
  hint(`<b>Перенос — ${SUP[grab.b.kind].ru.toLowerCase()}:</b> ${grab.err ? grab.err : "отпустите — встанет здесь."}`); }
function endGrab(drop) { const gb = grab; grab = null; if (!gb) return;
  const S = SUP[gb.b.kind], err = drop && !gb.err ? moveBuilding(gb.b, gb.nx, gb.nz) : gb.err;
  SND.play(!drop ? "drop_cancel" : err ? "bad_spot" : "move_put", { at: [gb.b.x0 + gb.b.size / 2, gb.b.z0 + gb.b.size / 2] });
  if (!drop) hint(`${S.ru}: перенос отменён.`);
  else if (err) hint(`${S.ru} осталась на месте: ${err[0].toLowerCase() + err.slice(1)}`);
  else if (gb.nx === gb.b.x0 && gb.nz === gb.b.z0 && (gb.nx !== gb.x0 || gb.nz !== gb.z0)) hint(`${S.ru} перенесена.${S.res ? doorOf(gb.b) < 0 ? " <b>Отрезана:</b> обозу не проехать к крепости." : " Путь обоза — огоньками." : ""}`);
  else hint(`${S.ru} на прежнем месте.`); renderTools(); }
canvas.addEventListener("contextmenu", e => e.preventDefault());
canvas.addEventListener("pointerdown", e => {
  flingStop();   // касание останавливает поле, катящееся по инерции
  if ((grab || drag) && !panPtr && !ptrs.has(e.pointerId)) {   // постройка в руке — второй палец двигает поле
    canvas.setPointerCapture(e.pointerId); panPtr = { id: e.pointerId, x: e.clientX, y: e.clientY }; e.preventDefault(); return; }
  /* флаг гарнизона под пальцем — берётся сразу, днём и ночью (автор 04.12.2026: «во время сражения переставлять флаг») */
  if (e.button === 0 && !ptrs.size && !grab && !drag && !SQ.dragging()) { const fb = SQ.flagAt(e.clientX, e.clientY);
    if (fb) { if (popOf) closeInfo(); e.preventDefault(); SQ.startFlag(fb, e); return; } }
  canvas.setPointerCapture(e.pointerId); ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (popOf) closeInfo();
  // правая кнопка — только камера, не касание
  if (ptrs.size === 1) { gesture = { t: performance.now(), x: e.clientX, y: e.clientY, moved: 0, multi: e.button !== 0 };
    const on = phase === "day" && !dayCast && e.button === 0 ? bldAt(e.clientX, e.clientY) : null;
    if (on) { const gs = gesture; gs.hold = { b: on.b, g: on.g, tool, cx: e.clientX, cy: e.clientY };
      setTimeout(() => { if (gesture !== gs || !gs.hold || ptrs.size !== 1 || phase !== "day") return; const h = gs.hold; gs.hold = null;
        grab = { b: h.b, id: [...ptrs.keys()][0], x0: h.b.x0, z0: h.b.z0, nx: h.b.x0, nz: h.b.z0, err: null };
        if (h.b.kind === "outpost") grab.zone = zoneOf(h.b);
        { const p = ptrs.get(grab.id); grabMove(p.x, p.y); }   // сразу поднять над пальцем
        if (navigator.vibrate) navigator.vibrate(15);
        SND.play("lift");
        renderFab();
        hint(`<b>Перенос — ${SUP[h.b.kind].ru.toLowerCase()}:</b> ведите пальцем, отпустите на новом месте; вторым пальцем — двигать поле; над ✕ — отмена.`); }, HOLD_MS); }
    // крепость: касание — карточка
    else if (phase === "day" && !dayCast && e.button === 0 && keepAt(e.clientX, e.clientY)) gesture.hold = { keep: true, tool, cx: e.clientX, cy: e.clientY };
    else if (phase === "day" && tool && e.button === 0) startStroke(e.clientX, e.clientY);
    // днём круг в руке («в дело», ui/tools.js): касание — удар, зажать поле — прицел своего круга, как ночью
    else if (phase === "day" && dayCast && e.button === 0) { if (fAimOn()) { const gs = gesture, cx = e.clientX, cy = e.clientY;
        setTimeout(() => { if (gesture !== gs || gs.moved >= 10 || ptrs.size !== 1 || !fAimOn()) return; fAimStart(cx, cy); }, HOLD_MS); } }
    else if (phase === "night" && e.button === 0) { const nb = bldAt(e.clientX, e.clientY);   // ночью зажать казарму с отрядом — флаг в руке
      if (nb && SQUAD_MELEE.has(nb.b.kind)) { const gs = gesture, id = e.pointerId;
        setTimeout(() => { if (gesture !== gs || gs.moved >= 10 || ptrs.size !== 1 || phase !== "night") return;
          ptrs.delete(id);
          gesture = null;
          if (navigator.vibrate) navigator.vibrate(15);
          SQ.startFlag(nb.b, e); }, HOLD_MS); }
      // «Свой круг» в руке: зажать поле — прицел (ui/forma.js)
      else if (fAimOn()) { const gs = gesture, cx = e.clientX, cy = e.clientY;
        setTimeout(() => { if (gesture !== gs || gs.moved >= 10 || ptrs.size !== 1 || !fAimOn()) return; fAimStart(cx, cy); }, HOLD_MS); } } }
  else { gesture = { ...(gesture || {}), multi: true, hold: null }; if (stroke) endStroke(); if (grab) endGrab(false); if (fAim) fAimEnd(false); } });
canvas.addEventListener("pointermove", e => {
  if (panPtr && e.pointerId === panPtr.id) { panBy(e.clientX - panPtr.x, e.clientY - panPtr.y); panPtr.x = e.clientX; panPtr.y = e.clientY; placeCam();
    if (grab && grab.cx != null) { const was = [grab.nx, grab.nz]; grab.nx = null; grabMove(grab.cx, grab.cy);   // поле уехало — постройка снова над пальцем
      if (grab.nx == null) [grab.nx, grab.nz] = was; }
    if (drag && drag.cx != null) { drag.nx = null; dragAt(drag.cx, drag.cy); }
    return; }
  const p = ptrs.get(e.pointerId); if (!p) return;
  if (fAim && ptrs.size === 1) { fAimMove(e.clientX, e.clientY); p.x = e.clientX; p.y = e.clientY; return; }   // прицел своего круга
  if (grab && ptrs.size === 1) { grabMove(e.clientX, e.clientY); p.x = e.clientX; p.y = e.clientY; return; }
  // сдвинули раньше зажима — это штрих или камера
  if (gesture && gesture.hold && ptrs.size === 1 && Math.abs(e.clientX - gesture.hold.cx) + Math.abs(e.clientY - gesture.hold.cy) > 10) {
    const h = gesture.hold; gesture.hold = null; if (h.tool && h.tool === tool) { startStroke(h.cx, h.cy); p.x = h.cx; p.y = h.cy; } }
  if (gesture && gesture.hold) return;
  if (stroke && ptrs.size === 1) { brushAt(e.clientX, e.clientY); p.x = e.clientX; p.y = e.clientY; return; }
  if (ptrs.size === 1) { panBy(e.clientX - p.x, e.clientY - p.y);
    if (gesture && !gesture.multi) flingNote(e.clientX - p.x, e.clientY - p.y);
    if (gesture) gesture.moved += Math.abs(e.clientX - p.x) + Math.abs(e.clientY - p.y); }
  else if (ptrs.size === 2) {   // два пальца: щипок — приближение, поворот пальцев — поворот камеры, сдвиг середины — сдвиг поля
    const [a, b] = [...ptrs.values()], d0 = Math.hypot(a.x - b.x, a.y - b.y), an0 = Math.atan2(b.y - a.y, b.x - a.x), mx0 = (a.x + b.x) / 2, my0 = (a.y + b.y) / 2;
    p.x = e.clientX; p.y = e.clientY;
    const [c, d] = [...ptrs.values()], d1 = Math.hypot(c.x - d.x, c.y - d.y), an1 = Math.atan2(d.y - c.y, d.x - c.x);
    if (d0 > 0 && d1 > 0) dist *= d0 / d1;
    let da = an1 - an0; if (da > Math.PI) da -= 2 * Math.PI; if (da < -Math.PI) da += 2 * Math.PI; yaw += da;
    panBy((c.x + d.x) / 2 - mx0, (c.y + d.y) / 2 - my0); }
  p.x = e.clientX; p.y = e.clientY; placeCam(); });
const endPtr = e => { if (panPtr && e.pointerId === panPtr.id) { panPtr = null; return; }
  if (!ptrs.has(e.pointerId)) return; ptrs.delete(e.pointerId);
  if (fAim) { fAimEnd(e.type === "pointerup" && !ptrs.size); if (!ptrs.size) gesture = null; return; }   // отпустили прицел — удар
  if (grab) { endGrab(e.type === "pointerup" && !overCancel(e.clientX, e.clientY));
    if (!ptrs.size) gesture = null;
    return; }   // отпустили над ✕ — перенос отменён
  if (gesture && gesture.hold && !ptrs.size) { const h = gesture.hold; gesture.hold = null;   // быстрое касание постройки или крепости
    // снос и починка — штрихом, как раньше
    if (!h.keep && h.tool && h.tool === tool && (tool === "erase" || tool === "up" || tool === "raise")) startStroke(h.cx, h.cy);
    else { openInfo(h.keep ? null : h.b); gesture = null; return; } }
  if (stroke) endStroke();
  // отпустили поле на ходу — катится по инерции (ui/camera.js)
  else if (!ptrs.size && gesture && !gesture.multi && gesture.moved >= 10 && e.type === "pointerup") flingStart();
  else if (!ptrs.size && gesture && !gesture.multi && gesture.moved < 10 && performance.now() - gesture.t < 500) tap(e.clientX, e.clientY);
  if (!ptrs.size) gesture = null; };
canvas.addEventListener("pointerup", endPtr); canvas.addEventListener("pointercancel", endPtr);
canvas.addEventListener("wheel", e => { e.preventDefault(); dist *= Math.pow(1.0015, e.deltaY); placeCam(); }, { passive: false });
/* На ПК: Q и E — поворот, R — север снова вверху. */
addEventListener("keydown", e => { if (e.target.closest && e.target.closest("input,textarea")) return; const k = e.key.toLowerCase();
  if (k === "q" || k === "й") { yaw -= 0.2;
    placeCam(); } else if (k === "e" || k === "у") { yaw += 0.2; placeCam(); } else if (k === "r" || k === "к") { yaw = 0; placeCam(); } });
const ray = new THREE.Raycaster(), ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), hitV = new THREE.Vector3();
function groundAt(cx, cy) { const r = canvas.getBoundingClientRect();
  ray.setFromCamera(new THREE.Vector2((cx - r.left) / r.width * 2 - 1, -((cy - r.top) / r.height) * 2 + 1), cam);
  return ray.ray.intersectPlane(ground, hitV) ? [hitV.x, hitV.z] : null; }
// ночью касание здания с отрядом — окно найма (ui/popup.js), мимо — круг
/* проба «пожар»: горящая постройка под пальцем — по экрану, а не по земле: касание крыши высокого дома попадает в землю за ним.
   Ближайшая к пальцу из горящих — по значку над крышей или по середине дома, в BLAZE_PX пикселях. */
const BLAZE_PX = 44;
function blazeAt(cx, cy) { const r = canvas.getBoundingClientRect(); let best = null, bd = BLAZE_PX * BLAZE_PX;
  for (const b of BURNS) { if (b.gone) continue; const h = VOXM[b.kind] ? vTop(voxOf(b)) : 4, pts = [UI_PROJ(b.x0 + b.size / 2, b.z0 + b.size / 2, h * 0.5)];
    if (VOXM[b.kind]) pts.push(pinOver(b));
    for (const [x, y, behind] of pts) { if (behind) continue; const d = (r.left + x - cx) ** 2 + (r.top + y - cy) ** 2; if (d < bd) { bd = d; best = b; } } }
  return best; }
const UI_PROJ = (x, z, y) => { const v = new THREE.Vector3(x, y, z).project(cam); return [(v.x + 1) / 2 * canvas.clientWidth, (1 - v.y) / 2 * canvas.clientHeight, v.z > 1]; };
// проба «пожар»: ночью касание горящей постройки — тушить (sim/fire.js)
function tap(cx, cy) { if (phase === "night") { const fb = BLAZE.on && BURNS.length ? blazeAt(cx, cy) : null; if (fb && blazeDouse(fb)) return;
    const on = bldAt(cx, cy); if (on && nightHire(on.b)) { openInfo(on.b); return; } }
  const g = groundAt(cx, cy); if (g) act(g[0], g[1]); }

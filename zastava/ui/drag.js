"use strict";
/* Перетаскивание постройки из листа на поле. */

/* Карточку постройки можно вытянуть из окна на поле (решено автором 02.12.2026: «зажимаешь, тянешь в сторону — меню закрывается
   и можно построить»): зажать карточку (DRAG_MS) и повести — или сразу потянуть вбок; окно закрывается, постройка едет над
   пальцем (выше на LIFT_PX, чтобы палец её не закрывал), рамка зелёная или красная, у лесопилки — круг рубки; отпустить на
   поле — строится, как касанием; на панели или не годится — не строится, но остаётся в руке. Быстрое касание — как раньше. */
const DRAG_MS = 300, LIFT_PX = 70;
// облик — по местности забега (dressed, render/buildings.js)
function ghostOf(kind) { const M = dressed(VOXM[kind], kind), gk = kind + biomeKey(); if (!M) return null; if (ghosts[gk]) return ghosts[gk];
  const g = new THREE.Group(), r = meshGrid(stateGrid(M, {}), undefined, M.pal);
  g.add(new THREE.Mesh(voxGeo(r.lit), voxLit)); if (r.glow.idx.length) g.add(new THREE.Mesh(voxGeo(r.glow), voxGlow));
  for (const p of M.parts) { const pr = meshGrid(partGrid(p), p.local, M.pal), pg = new THREE.Group();
    pg.position.set(p.pivot[0] * VOXS, p.pivot[1] * VOXS, p.pivot[2] * VOXS);
    pg.add(new THREE.Mesh(voxGeo(pr.lit), voxLit));
    if (pr.glow.idx.length) pg.add(new THREE.Mesh(voxGeo(pr.glow), voxGlow));
    g.add(pg); }
  g.visible = false; scene.add(g); return ghosts[gk] = g; }
function dragAt(cx, cy) { hotCancel(cx, cy); drag.cx = cx; drag.cy = cy;
  const k = drag.k, S = SUP[k], B = S.size, g = document.elementFromPoint(cx, cy) === canvas ? groundAt(cx, cy - LIFT_PX) : null;
  drag.on = !!g; if (!g) { drag.nx = null; hint(`<b>${S.ru}:</b> ведите на поле.`); return; }
  // дом — к соседу в ряд (rowSnap, sim/build.js)
  const [nx, nz] = rowSnap(k, snapC(g[0] - B / 2), snapC(g[1] - B / 2)); if (nx === drag.nx && nz === drag.nz) return; drag.nx = nx; drag.nz = nz;
  drag.err = wood < S.wood || stone < S.stone ? `не хватает: стоит ${S.wood} дерева, а есть ${wood}.` : spotOf(k, nx, nz).err || null;
  hint(`<b>${S.ru}:</b> ${drag.err ? drag.err : "отпустите — построится здесь."}`); }
function dragStart(e) { const k = pend.k;
  pend = null;
  drag = { k, id: e.pointerId, nx: null, nz: null, err: null, on: false };   // id — палец с постройкой; второй двигает поле (ui/input.js)
  SND.play("lift");
  closeBuild();
  setTool(k);
  if (navigator.vibrate) navigator.vibrate(15);
  dragAt(e.clientX, e.clientY); }
function dragEnd(ok) { const d = drag; drag = null;
  /* не встала — стройка снимается целиком: рука пуста, кнопка отмены и подсветка зоны уходят (автор 05.12.2026: «режим
     строительства не полностью снимается» — раньше постройка оставалась в руке) */
  if (!ok || !d.on) { tool = null; hint(`<b>${TOOLS[d.k].ru}</b> — не построено.`); renderTools(); return; }
  const B = SUP[d.k].size; stroke = { tool: d.k, last: 0, put: 0, got: 0, skip: 0, lack: false, at: null, done: new Set() };
  stroke.err = placeBuilding(d.k, d.nx + B / 2, d.nz + B / 2); stroke.put = stroke.err ? 0 : 1; const placed = !stroke.err; endStroke();
  tool = null; renderTools(); }   // и построили, и не встала — рука пуста (05.12.2026: не встала — тоже, причина — в подсказке)
$("build").addEventListener("pointerdown", e => { const c = e.target.closest(".b-card[data-t]");
  if (!c || !SUP[c.dataset.t] || phase !== "day") return;
  const p = pend = { k: c.dataset.t, x: e.clientX, y: e.clientY, id: e.pointerId, held: false, card: c };
  setTimeout(() => { if (pend === p) { p.held = true; c.classList.add("lift"); if (navigator.vibrate) navigator.vibrate(10); } }, DRAG_MS); });
// зажатую карточку тянут, а не листают окно
$("build").addEventListener("touchmove", e => { if (pend && pend.held) e.preventDefault(); }, { passive: false });
addEventListener("pointermove", e => { if (drag) { if (e.pointerId === drag.id) dragAt(e.clientX, e.clientY); return; } if (!pend || e.pointerId !== pend.id) return;
  const dx = e.clientX - pend.x, dy = e.clientY - pend.y;
  if (pend.held ? Math.hypot(dx, dy) > 8 : Math.hypot(dx, dy) > 16 && dy < 8) dragStart(e);   // из нижнего листа тянут к полю: вверх, вбок, наискосок
  else if (!pend.held && dy > 16) { pend.card.classList.remove("lift"); pend = null; } });   // вниз — передумали
addEventListener("pointerup", e => { if (drag && e.pointerId !== drag.id) return;   // отпустили палец, что двигал поле
  if (drag) { if (overCancel(e.clientX, e.clientY)) { const k = drag.k;
      drag = null;
      SND.play("drop_cancel");
      setTool(null);
      hint(`${TOOLS[k].ru}: стройка отменена.`);
      return; }   // отпустили над ✕
    dragAt(e.clientX, e.clientY); dragEnd(true); return; } if (pend) { pend.card.classList.remove("lift"); pend = null; } });
addEventListener("pointercancel", e => { if (drag && e.pointerId !== drag.id) return; if (drag) dragEnd(false); if (pend) { pend.card.classList.remove("lift"); pend = null; } });

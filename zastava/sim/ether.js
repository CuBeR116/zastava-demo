"use strict";
/* Источники этера и IV уровень ресурсных построек. */

/* Автор 11.12.2026: «может 3 уровень прокачки или 4 уровень сможет сам генерировать себе ресурсы с помощью этера? Игрок
   находит источник этера, и этот источник тратится, чтобы ресурсы создавать с нуля»; «в мета-прокачке надо прокачать, а в
   самой заставе крепость 3 уровня позволяет улучшать здание до 4 уровня»; «это ещё задел на пустынную карту или степи».
   Источник — голубые кристаллы на земле: у дальних логов и на дальней земле. Взят — когда он в зоне стройки (крепость или
   аванпост, sim/zone.js): дотянуть зону аванпостом — значит отвоевать. Ресурсные постройки IV берут этер со всех взятых
   источников и делают свою добычу с нуля: лесопилка не рубит лес, каменоломня не трогает скалы, без леса, дичи и пастбища
   не простаивают (sim/districts.js, haulD). По канону Конструктора «создать» вещество — вдвое дороже, чем двигать: единица
   добычи стоит ETHSRC.per этера источника. Иссякли источники — IV работает как III (×2,5 от I, но от леса и скал).
   Источников в файлах книги нет — МОЯ ДОГАДКА (канон книги для заставы не обязателен). Числа — ПРЕДЛОЖЕНО. */
const ETHSRC = { n: 4, open: 2, cap: 3000, per: 6, dMin: 160, dMax: 420, lairR: 60, gap: 120 };
/* run.ether — [{ x, z, left, max }]: в сохранении вместе с забегом; новый забег — заново по зерну (sim/run.js) */
function placeEther(seed) { const R = rng(seed + 991), out = [];
  const okCell = (x, z) => { if (x < 4 || z < 4 || x >= GW - 4 || z >= GH - 4) return false; const c = z * GW + x; return PASS[c] && !FOR[c] && KT[c] === 0 && !ORE[c]; };
  const far = (x, z) => Math.hypot(x - CX, z - CZ) >= ETHSRC.dMin && out.every(s => Math.hypot(s.x - x, s.z - z) >= ETHSRC.gap);
  // у логов — дальних первыми (чтобы взять, идти к тварям)
  const lairs = SECS.map((q, i) => [i, q]).filter(([i, q]) => i && q.area >= 200).sort((a, b) => b[1].d - a[1].d);
  for (const [, L] of lairs) { if (out.length >= ETHSRC.n - ETHSRC.open) break;
    for (let t = 0; t < 80; t++) { const a = R() * 6.2832, r = 10 + R() * ETHSRC.lairR, x = Math.round(L.x + Math.cos(a) * r), z = Math.round(L.z + Math.sin(a) * r);
      if (okCell(x, z) && far(x, z)) { out.push({ x, z, left: ETHSRC.cap, max: ETHSRC.cap }); break; } } }
  // на дальней земле
  for (let t = 0; t < 4000 && out.length < ETHSRC.n; t++) { const a = R() * 6.2832, r = ETHSRC.dMin + R() * (ETHSRC.dMax - ETHSRC.dMin);
    const x = Math.round(CX + Math.cos(a) * r), z = Math.round(CZ + Math.sin(a) * r);
    if (okCell(x, z) && far(x, z)) out.push({ x, z, left: ETHSRC.cap, max: ETHSRC.cap }); }
  return out; }
/* взят — живой и в зоне стройки */
function etherTaken(s) { ensureZone(); return s.left > 0 && !!ZONE[(s.z | 0) * GW + (s.x | 0)]; }
const etherPool = () => (run && run.ether ? run.ether.reduce((a, s) => a + (etherTaken(s) ? s.left : 0), 0) : 0);
/* сколько этера ушло на добычу — со взятых источников, с самого полного */
function etherDrain(e) { if (!run || !run.ether || e <= 0) return;
  for (const s of run.ether.filter(etherTaken).sort((a, b) => b.left - a.left)) { const t = Math.min(s.left, e); s.left -= t; e -= t;
    if (s.left <= 0) { s.left = 0; hint(`<b>Источник этера иссяк.</b> Постройки IV снова берут лес и скалы.`); SND.play("cast_fail", { at: [s.x, s.z] }); }
    if (e <= 0) break; } }
/* постройки района, что работают от этера: IV, ресурсные (Главный корпус), пока во взятых источниках есть на обоз */
function etherOk(d, ok) { if (!run || !run.ether || !run.ether.length) return []; const iv = ok.filter(b => bLv(b) >= 4 && META_BLV[b.kind]);
  return iv.length && etherPool() >= ETHSRC.per ? iv : []; }
/* их груз за час — от уровня, без густоты леса, дичи и пастбища (как распиловка у полного леса) */
const etherLoad = bs => bs.reduce((a, b) => a + SUP[b.kind].load * LV.mul[bLv(b) - 1] * (1 + ACAD.yield), 0);

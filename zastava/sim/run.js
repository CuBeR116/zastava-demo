"use strict";
/* Новая партия: поле, крепость, стартовые ресурсы, маги. */

/* Забег — одна застава на все ночи (как в td-noch): карта, стены с их уровнями и повреждениями, постройки, гарь и туши остаются;
   крепость к утру чинят. Дерево и камень — стартовый запас и то, что довезли обозы (run.wood, run.stone — прибавка наград). */
function newRun(S) { run = S ? { ...S.run, cut: [] } : { night: 0, hand: [...START_HAND], wood: 0, stone: 0, brush: 0, wardE: WARD.E, killed: 0, seed: (Math.random() * 1e9) | 0, report: "", heroes: SQUAD.map(newHero), plan: null, pop: POP.start, popLost: {} };
  const seed = run.seed;
  buildMap(genLayout(seed), seed, run.brush);
  { const secs = buildSectors(seed); if (!S || !run.sectors || run.sectors.length !== secs.length) run.sectors = secs; }
  expos = [];   // сектора и логова (05.12.2026); из сохранения — свои
  buildTerrain(seed, true);   // новое поле — все куски
  floorData.set(FLOOR0); floorDirty = true; FUEL.set(FUEL0); FIRE.fill(0); BURNT.fill(0); fireList = []; newFire = [];
  GR.n = 0; TUFT.fill(-1);
  // стебли: тонкие и светлые, чтобы не путать с тварями
  for (let c = 0; c < NC; c++) if (FUEL0[c] && hash(c, 1, 31) < 0.7) { const x = c % GW, z = (c / GW) | 0, h = hash(x, z, 17), q = hash(x, z, 23);
    TUFT[c] = GR.n; const col = q > 0.66 ? L3(196, 176, 96) : q > 0.33 ? L3(168, 150, 80) : L3(140, 128, 70);
    GR.put(x + 0.15 + h * 0.5, 0, z + 0.15 + q * 0.5, 0.22, 0.7 + q * 1.4, 0.22, ...col); }
  grassDirty = true;
  PALS = []; carts = []; keepLv = 1; wood = START_RES.wood; stone = START_RES.stone; wheat = START_RES.food; meat = START_RES.meat; copper = COIN.start;
  if (!S) { placeRing(); startNight(); return; }
  restoreField(S); const plan = S.run.plan; startNight();   // утро тех же суток — потом то, что было днём
  run.plan = plan; dayClock = S.dayClock || 0; wood = S.res.wood; stone = S.res.stone; wheat = S.res.wheat; meat = S.res.meat; copper = S.res.copper ?? COIN.start; keepLv = S.keepLv || 1;
  (S.mages || []).forEach((o, i) => { if (mages[i]) Object.assign(mages[i], o); });
  lightTo(daySky(plan.done || 0, run.night), true);
  staffAll();
  paused = true;
  renderTools();
  updateHud();
  // продолжили — на паузе, как при загрузке
  hint(`<b>Партия продолжена:</b> сутки ${run.night + 1}, ${String(DAY_T0 + (plan.hours || 0)).padStart(2, "0")}:00.`); }

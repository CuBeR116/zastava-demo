"use strict";
/* Шаг симуляции (кадр игры). */

/* ===================== ШАГ ===================== */
const PROF = { move: 0, sup: 0, cast: 0, fire: 0 };
function step(dt) {
  time += dt; SQ.tick(dt); riseStep(dt);
  // гнёзда в разбитых постройках: горят и днём, выпускают тварей ночью (sim/vidy.js)
  nestTick(dt);
  if (phase === "day") { dayTick(dt); if (expos.length) { guards(dt); sleepTick(); expoTick(dt); } dayMagic(dt); }   // поход днём — бой отрядов с логовом
  else if (phase === "night" && run.popLost && (popHudT += dt) > 0.5 && popHudT < 1) { popHudT = 1;
    updateHud(); }   // погибли жители — шапка обновилась   // отряды гарнизонов: днём гуляют у зданий, ночью — к флагу и на тварей
  /* День не кончается сам: ночь — только по кнопке «К бою» (решено автором 02.12.2026). */
  if (phase === "night") {
    let t0 = performance.now();
    spawn(dt);
    // виды тварей: горящая стена, камни метателей, поле набега (sim/vidy.js)
    vidyTick(dt);
    tarTick(dt);
    if (BLAZE.on) blazeTick(dt);
    shrineTick(dt);
    campTick(dt);
    move(dt);
    formaTick(dt);   // свой круг: удары, вода и смола текут, лёд тает, лес растёт
    // погода ночью: молнии грозы, песок бури (sim/weather.js)
    wxNightTick(dt);
    if (POLIGON) formaPoligon();
    PROF.move += performance.now() - t0;
    t0 = performance.now();
    supply(dt);
    guards(dt);
    PROF.sup += performance.now() - t0;
    if ((foodAcc += dt) > 1) { foodAcc = 0;
      food();
      trophyYards = BLDS.filter(b => b.kind === "trophy" && !b.gone && bWorks(b)); }   // ферму разорили — стража голодает
    fireAcc += dt; while (fireAcc >= 0.1) { fireAcc -= 0.1; fireTick(); }
    if (flowDirty) { flowDirty = false; startJob(); }   // ночью — только по кадрам
    if (shBroke.length && (shAcc += dt) > 0.3) { shAcc = 0; shadowRepair(); }   // тень за сломанным — полосой, раз в 0,3 с
    { const t1 = performance.now(); casters(dt); PROF.cast += performance.now() - t1; }
    // рассвет (DAWN): все вышли, крепость не грызут quiet секунд — светает, выжившие уходят к следующей орде
    if (!POLIGON && !pending && n && keepHP > 0) { dawnQ = atKeep > 0 || n > Math.max(DAWN.few, N * DAWN.share) ? 0 : dawnQ + dt; if (dawnQ >= DAWN.quiet) dawnBreak(); }
    if (keepHP <= 0) endNight(false); else if (!pending && !n) endNight(true);
  }
  for (let k = dn - 1; k >= 0; k--) { DL[k] -= dt; if (DL[k] <= 0 || DY[k] < -1) { const j = --dn;
      DX[k] = DX[j];
      DY[k] = DY[j];
      DZ[k] = DZ[j];
      DVX[k] = DVX[j];
      DVY[k] = DVY[j];
      DVZ[k] = DVZ[j];
      DL[k] = DL[j];
      DT[k] = DT[j];
      DS[k] = DS[j];
      DCR[k] = DCR[j];
      DCG[k] = DCG[j];
      DCB[k] = DCB[j];
      continue; }
    DVY[k] -= 49 * dt; DX[k] += DVX[k] * dt; DY[k] += DVY[k] * dt; DZ[k] += DVZ[k] * dt;
    if (DY[k] < 0) { DY[k] = 0; DVY[k] *= -0.3; DVX[k] *= 0.5; DVZ[k] *= 0.5; } }
  for (const b of booms) b.t += dt; booms = booms.filter(b => b.t < b.T);
  flashL.intensity *= Math.exp(-dt * 7);
}

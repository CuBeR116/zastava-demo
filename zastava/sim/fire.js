"use strict";
/* Огонь и смоляная яма. */

/* ---------- огонь ---------- */
/* Свой огонь свои постройки не жжёт (решено автором 02.12.2026: «иначе никак не защититься»): клетка со стеной не загорается. */
function ignite(c) { if (FUEL[c] && FIRE[c] <= 0 && !BURNT[c] && !PALHP[c]) { FIRE[c] = 1.2 + Math.random() * 1.6; newFire.push(c); } }
function fireTick() {
  const keep = [];
  for (const c of fireList) { if (FIRE[c] <= 0) continue;
    FIRE[c] -= 0.1; FUEL[c] = Math.max(0, FUEL[c] - (PALHP[c] ? 5 : 12));
    const x = c % GW, z = (c / GW) | 0;
    if (x > 0 && Math.random() < 0.33) ignite(c - 1); if (x < GW - 1 && Math.random() < 0.33) ignite(c + 1);
    if (z > 0 && Math.random() < 0.33) ignite(c - GW); if (z < GH - 1 && Math.random() < 0.33) ignite(c + GW);
    if (FIRE[c] <= 0 || !FUEL[c]) { FIRE[c] = 0;
      FUEL[c] = 0;
      BURNT[c] = 1;
      tint(c, [26, 21, 22], 0.85);
      if (TUFT[c] >= 0) { const k = TUFT[c] * 3; GR.S[k] = GR.S[k + 1] = GR.S[k + 2] = 0; grassDirty = true; } }
    else keep.push(c); }
  fireList = keep.concat(newFire); newFire = [];
}
/* Смоляная яма: поджог, синий огонь, урон. */
const tarTime = b => SUP.tar.burn * lvMul(b);
function igniteTar(b) { if (!bWorks(b) || b.used) SND.play("cast_fail");
  if (!bWorks(b)) { hint("<b>Смоляная яма</b> разбита — не горит."); return; }
  if (b.used) { hint("<b>Смоляная яма</b> уже горела этой ночью — смолу зальют утром."); return; }
  b.used = true; b.fireT = tarTime(b); SND.play("tar_ignite", { at: [b.x0 + b.size / 2, b.z0 + b.size / 2] });
  hint(`<b>Смола вспыхнула:</b> синий огонь ${fmt1(SUP.tar.tarR / CM)} м на ${fmt1(tarTime(b))} с.`); }
function tarTick(dt) { for (const b of BLDS) { if (b.kind !== "tar" || b.gone || !(b.fireT > 0)) continue; b.fireT -= dt;
  const cx = b.x0 + b.size / 2, cz = b.z0 + b.size / 2, R2 = SUP.tar.tarR ** 2, d = SUP.tar.dps * dt;
  for (let i = 0; i < n; i++) { const dx = X[i] - cx, dz = Z[i] - cz; if (dx * dx + dz * dz < R2 && HP[i] > 0) { HP[i] -= d; SRC[i] = 7; } } } }

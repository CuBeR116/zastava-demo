"use strict";
/* Звуки по состоянию игры. */

let nightStat = null;

/* ===================== ЗВУК: фон, петли и музыка по состоянию (04.12.2026) ===================== */
/* Раз в 0,25 с: петли (лес, работа построек, орда, грызут стены и крепость, огонь, сбор кругов) — громкость от того, что
   происходит и насколько близко камера; ночная музыка — слои по событиям; разовые сигналы: час ночи, все вышли, крепость
   ниже 30 %. Разовые звуки событий — вызовы SND.play в местах событий (список: audio/«ЗВУКИ — список.md»). */
const AMB_KIND = { saw: "lp_saw", quarry: "lp_quarry", farm: "lp_farm", pasture: "lp_pasture", hunt: "lp_hunt", canteen: "lp_canteen", camp: "lp_camp", shrine: "lp_shrine", tar: "lp_tar",
  /* город и дворы (автор 06.12.2026: «приближаешь экран к зданиям — звук соответствующий у здания»); набор town */
  house: "lp_house", market: "lp_market", bank: "lp_bank", tavern: "lp_tavern", bakery: "lp_bakery", smithy: "lp_smithy",
  drill: "lp_drill", store: "lp_store", hut: "lp_barracks", shield: "lp_barracks", spear: "lp_barracks", archer: "lp_archer",
  trophy: "lp_trophy", infirmary: "lp_infirmary", outpost: "lp_outpost" };
const AMB_NIGHT = new Set(["camp", "shrine", "tar"]);   // ночью работают только они; святилище — только ночью
const AMB_LOOPS = [...new Set(Object.values(AMB_KIND))];
const AMB_RANK = [1, 0.55, 0.35];   // здание в центре — в полный голос, второе и третье — тише (не каша на плотной застройке)
function audioTick(real) { if ((SA.t += real) < 0.25 || !run) return; SA.t = 0;
  const night = phase === "night", day = phase === "day", near = clamp((420 - dist) / 260, 0, 1), done = dayPart(), sky = Math.min(run.night, 4);
  // лес вокруг
  ["lp_day_morning", "lp_day_noon", "lp_day_evening"].forEach((k, i) => SND.loopVol(k, k, day && Math.min(2, done) === i ? 0.8 : 0, { fade: 1.5 }));
  if (day && done === 0 && (SA.bird = (SA.bird ?? 3) - 0.25) <= 0) { SA.bird = 8 + Math.random() * 12;
    SND.play("bird_call", { vol: -2 * (1 - near) }); }   // птицы утром — изредка (автор 04.12.2026)
  SND.wind(WIND.g * (0.75 + 0.25 * (1 - near)));   // ветер — тот же порыв, что качает траву и кроны; камера выше — чуть громче
  SND.loopVol("lp_night_quiet", "lp_night_quiet", night ? 0.7 : 0, { fade: 2 });
  SND.loopVol("lp_night_fog", "lp_night_fog", night && sky === 2 ? 0.8 : 0, { fade: 2 });
  SND.loopVol("lp_night_blood", "lp_night_blood", night && sky === 4 ? 0.8 : 0, { fade: 2 });
  /* работа построек (06.12.2026): слышно то, к чему приблизили камеру. Расстояние — от центра кадра до края здания; радиус
     слуха R сужается с наездом (камера у самой стены — только эта постройка, выше — квартал). Ближайшая постройка каждого
     вида, звучат до трёх видов: первый — в полный голос, второй и третий — тише (AMB_RANK), а заметно тише первого —
     молчат. Камера выше 420 — near = 0, все петли построек уходят. */
  const kv = {}, R = clamp(dist * 0.3, 24, 90);
  for (const b of BLDS) { const k = AMB_KIND[b.kind];
    if (!k || b.gone || !bWorks(b) || (night ? !AMB_NIGHT.has(b.kind) : b.kind === "shrine")) continue;
    const d = Math.max(0, Math.hypot(b.x0 + b.size / 2 - tx, b.z0 + b.size / 2 - tz) - b.size / 2), v = near / (1 + (d / R) ** 2);
    if (!(kv[k] >= v)) kv[k] = v; }
  const top = Object.entries(kv).sort((a, b) => b[1] - a[1]).filter((e, i, a) => i < 3 && e[1] >= 0.2 * a[0][1] && e[1] > 0.03);
  const amb = Object.fromEntries(top.map((e, i) => [e[0], e[1] * AMB_RANK[i]]));
  for (const k of AMB_LOOPS) SND.loopVol(k, k, amb[k] || 0, { fade: 0.6 });
  /* ночь: орда, грызут, огонь, бой у гарнизонов, сбор кругов, смола */
  SND.loopVol("lp_horde_far", "lp_horde_far", night ? clamp(n / 600, 0, 1) * (0.5 + 0.5 * (1 - near)) : 0, { fade: 1 });
  SND.loopVol("lp_horde_near", "lp_horde_near", night ? clamp((perf.vis || 0) / 120, 0, 1) * near : 0);
  SND.loopVol("lp_gnaw_wood", "lp_gnaw_wood", night ? clamp(SA.biteW / 30, 0, 1) * (0.4 + 0.6 * near) : 0);
  SND.loopVol("lp_gnaw_stone", "lp_gnaw_stone", night ? clamp(SA.biteS / 30, 0, 1) * (0.4 + 0.6 * near) : 0);
  SND.loopVol("lp_gnaw_keep", "lp_gnaw_keep", night ? clamp(atKeep / KEEP.max * 2, 0, 1) : 0);
  SND.loopVol("lp_grass_fire", "lp_grass_fire", night ? clamp(fireList.length / 150, 0, 1) * (0.3 + 0.7 * near) : 0);
  SND.loopVol("lp_garrison_fight", "lp_garrison_fight", night ? clamp(SA.fight / 40, 0, 1) * (0.3 + 0.7 * near) : 0); SA.fight = 0;
  const g = night && mages.find(m => m.job);
  SND.loopVol("lp_gather_fire", "lp_gather_fire", g && g.job.s.fire ? 0.7 : 0, { fade: 0.15 });
  SND.loopVol("lp_gather_earth", "lp_gather_earth", g && !g.job.s.fire ? 0.7 : 0, { fade: 0.15 });
  SND.loopVol("lp_tar_fire", "lp_tar_fire", night && BLDS.some(b => b.kind === "tar" && b.fireT > 0) ? 1 : 0, { fade: 0.3 });
  SND.loopVol("lp_infirmary_n", "lp_infirmary", night && BLDS.some(b => b.healT > 0) ? 0.6 * near : 0);   // свой ключ: днём lp_infirmary ведёт AMB_KIND
  SND.loopVol("lp_squad_idle", "lp_squad_idle", day && BLDS.some(b => !b.gone && SQUAD_MELEE.has(b.kind)) ? 0.5 * near : 0);
  SND.loopVol("lp_cart", "lp_cart", night && carts.length ? 0.4 * near : 0);
  /* музыка: днём — по части дня; ночью — слои по событиям */
  if (day) SND.music(["m_morning", "m_day", "m_evening", "m_evening"][Math.min(3, done)]);
  if (night) {
    const h = Math.floor(NIGHT_H * nightProg() + 1e-6); if (h > SA.hour) { SA.hour = h; SND.play("night_hour"); }   // час ночи — колокол крепости
    if (!pending && n > 0 && !SA.allOut) { SA.allOut = true; SND.play("all_out"); }
    const low = keepHP < keepMax() * 0.3; if (low && !SA.low) SND.play("keep_alarm"); SA.low = low;   // набат
    SND.layer("m_night_horde", clamp(n / Math.max(1, N * 0.25), 0, 1));
    SND.layer("m_night_siege", clamp((SA.biteW + SA.biteS) / 25 + atKeep / 10, 0, 1));
    SND.layer("m_night_final", pending ? 0 : 1); SND.layer("m_danger", low ? 1 : 0); } }

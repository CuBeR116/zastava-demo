"use strict";
/* Небо и солнце по части дня, свет огня. */

/* Днём небо — по части дня, а не по номеру дня (автор 03.12.2026: «на "Дальше" свет не меняется с тенями»; раньше пятому
   дню весь день доставался «багровый закат»): утро — восход, день — полдень (каждый третий день пасмурно), вечер — вечернее
   солнце, вечер пролистан (ждёт «К бою») — багровый закат. Ночь — по-прежнему своё небо у каждой ночи. */
const dayPart = () => (run && run.plan && run.plan.done) || 0;
const daySky = (done, k) => SKY.day[[0, k % 3 === 2 ? 2 : 1, 3, 4][Math.min(done, 3)]];
/* Полярные (снежная пустошь, polarOf в sim/weather.js): в полярный день ночью — небо белой ночи (низкое солнце), в полярную ночь
   днём — небо ночи с зеленоватым отсветом. Подменяет и lightTo: часть дня и ночь просят своё небо, полярные — своё. Числа — на глаз. */
SKY.polar = { day: { ru: "полярный день", sh: 0.45, sky: 0xd6cde0, gnd: 0x54483e, hemi: 1.7, sun: 0xffb48c, sunI: 2.3, az: 0, el: 7, mist: 0x9a8e98 },
  night: { ru: "полярная ночь", sh: 0.18, sky: 0x5c7a98, gnd: 0x141822, hemi: 1.25, sun: 0xa8d0ff, sunI: 1.05, az: 160, el: 30, mist: 0x262c3a } };
function polarSky(L) { const p = typeof polarOf === "function" ? polarOf() : "";
  return p === "day" && SKY.night.includes(L) ? SKY.polar.day : p === "night" && SKY.day.includes(L) ? SKY.polar.night : L; }
const skyOf = (ph, k) => polarSky(ph === "day" ? daySky(dayPart(), k) : SKY.night[Math.min(k, 4)]);
/* светило в переходе идёт по дуге неба: азимут — коротким путём, высота — прямо, разгон и торможение за все 3 с (а не «большая
   часть пути за первую секунду», как у цветов) — тени ползут равномерно */
const azEl = p => { const dx = p.x - CX, dz = p.z - CZ;
  return [Math.atan2(dx, -dz) * 180 / Math.PI, Math.atan2(p.y, Math.hypot(dx, dz)) * 180 / Math.PI]; };
function sunDir(L) { const a = L.az * Math.PI / 180, e = L.el * Math.PI / 180, R = 500;
  return [CX + Math.cos(e) * Math.sin(a) * R, Math.sin(e) * R, CZ - Math.cos(e) * Math.cos(a) * R]; }
function lightTo(L, now) { L = polarSky(L); SHG.from = shadowMat.opacity;
  LIGHT.Lto = L;
  LIGHT.swapped = false;
  if (now || !LIGHT.L) { LIGHT.L = L; computeShadows(L); LIGHT.swapped = true; }
  const T = { sky: new THREE.Color(L.sky), gnd: new THREE.Color(L.gnd), hemi: L.hemi, sun: new THREE.Color(L.sun), sunI: L.sunI, pos: new THREE.Vector3(...sunDir(L)), mist: new THREE.Color(L.mist) };
  if (now || !LIGHT.cur) LIGHT.cur = { sky: T.sky.clone(), gnd: T.gnd.clone(), hemi: T.hemi, sun: T.sun.clone(), sunI: T.sunI, pos: T.pos.clone(), mist: T.mist.clone() };
  LIGHT.to = T; LIGHT.k = now ? 1 : 0; LIGHT.ae0 = azEl(LIGHT.cur.pos); LIGHT.ae1 = [L.az, L.el]; applyLight(); shadowOpacity(); }
function applyLight() { const c = LIGHT.cur;
  hemi.color.copy(c.sky);
  hemi.groundColor.copy(c.gnd);
  hemi.intensity = c.hemi;
  moon.color.copy(c.sun);
  moon.intensity = c.sunI;
  moon.position.copy(c.pos); scene.background.copy(c.mist); scene.fog.color.copy(c.mist); edgeMist.material.uniforms.uCol.value.copy(c.mist); }
function shadowOpacity() { const k = LIGHT.k;
  if (SHG.ok) { const to = (LIGHT.Lto || LIGHT.L); shadowMat.opacity = to ? SHG.from + (to.sh - SHG.from) * k : 0; return; }
  shadowMat.opacity = LIGHT.swapped ? (LIGHT.Lto || LIGHT.L).sh * (LIGHT.k >= 1 ? 1 : Math.max(0, 2 * k - 1)) : (LIGHT.L ? LIGHT.L.sh * Math.max(0, 1 - 2 * k) : 0); }
function lightStep(real) { if (!LIGHT.to || LIGHT.k >= 1) { shadowOpacity(); return; }
  if (!LIGHT.swapped && LIGHT.k >= 0.5) { LIGHT.L = LIGHT.Lto; if (!SHG.ok) computeShadows(LIGHT.L); LIGHT.swapped = true; }
  if (SHG.ok) SHG.need = true;   // светило движется — тени за ним
  const a = 1 - Math.exp(-real * 1.6); LIGHT.k = Math.min(1, LIGHT.k + real / 3);
  const c = LIGHT.cur, t = LIGHT.to, f = LIGHT.k >= 1 ? 1 : a;
  c.sky.lerp(t.sky, f);
  c.gnd.lerp(t.gnd, f);
  c.sun.lerp(t.sun, f);
  c.mist.lerp(t.mist, f);
  if (LIGHT.ae0) { const e = LIGHT.k * LIGHT.k * (3 - 2 * LIGHT.k), [a0, e0] = LIGHT.ae0, [a1, e1] = LIGHT.ae1, da = ((a1 - a0) % 360 + 540) % 360 - 180;
    c.pos.set(...sunDir({ az: a0 + da * e, el: e0 + (e1 - e0) * e })); } else c.pos.lerp(t.pos, f);
  c.hemi += (t.hemi - c.hemi) * f; c.sunI += (t.sunI - c.sunI) * f; applyLight(); if (SHG.ok) shadowOpacity(); }   // густота тени — по ходу перехода
const fireL = [0, 1, 2].map(() => { const l = new THREE.PointLight(0xff8a3d, 0, 80, 1.3); scene.add(l); return l; });
const flashL = new THREE.PointLight(0xffc27a, 0, 110, 1.3); scene.add(flashL);

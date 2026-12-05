"use strict";
/* Фокус на логове (автор 06.12.2026: «при клике на рейд экран фокусируется на этом месте, приближается, остальная часть
   затемняется или схематической становится; весь фокус на новом месте, где показаны чёткие границы»).
   Камера летит к сектору и приближается так, чтобы он целиком встал над листом логова; всё вне сектора — тусклое и
   бесцветное, граница — светлой линией. Рисует тот же шейдер, что тьму (lib/zastava-dark.js): по клетке каждой поверхности,
   поэтому линия лежит точно по земле. Закрыли лист — камера возвращается туда, где была. Числа — ПРЕДЛОЖЕНО. */
const FOCUS = { on: false, s: -1, k: 0, want: 0, back: null, fly: null, data: null, tex: null };
const FOCUS_FLY = 0.7;      // секунд на полёт камеры
const FOCUS_FADE = 0.45;    // секунд на затемнение вокруг

/* Маска: R — вне сектора (тускнеет), G — граница (светлая линия в три клетки, 0,6 м). Сектор — с окружёнными скалами и
   ямами (sectorArea). Строки — снизу вверх, как у тьмы. */
function focusMask(s) {
  if (!FOCUS.tex) {
    FOCUS.data = new Uint8Array(NC * 2);
    FOCUS.tex = new THREE.DataTexture(FOCUS.data, GW, GH, THREE.RGFormat);
    FOCUS.tex.magFilter = FOCUS.tex.minFilter = THREE.LinearFilter; FOCUS.tex.generateMipmaps = false;
    darkFx.uniforms.uFocusTex.value = FOCUS.tex;
  }
  const D = FOCUS.data, A = sectorArea(s), pix = (x, z) => ((GH - 1 - z) * GW + x) * 2;
  for (let i = 0; i < NC * 2; i += 2) { D[i] = 255; D[i + 1] = 0; }
  for (let z = A.z0; z <= A.z1; z++) for (let x = A.x0; x <= A.x1; x++) {
    if (!A.has(x, z)) continue;
    D[pix(x, z)] = 0;
    if (A.has(x - 1, z) && A.has(x + 1, z) && A.has(x, z - 1) && A.has(x, z + 1)) continue;   // не край
    for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
      const xx = x + dx, zz = z + dz; if (xx >= 0 && zz >= 0 && xx < GW && zz < GH) D[pix(xx, zz) + 1] = 255; }
  }
  FOCUS.tex.needsUpdate = true;
}

/* Куда смотреть и с какой высоты: углы сектора проецируем через камеру и подбираем высоту и сдвиг, пока сектор не встанет
   целиком в открытую часть экрана — между шапкой и листом логова (его высоту меряем), посередине её. */
const FOCUS_TOP = 0.1;      // сверху — шапка ресурсов (доля высоты экрана)
const focusCam = new THREE.PerspectiveCamera();
function focusFit(T, d, pts) {   // где окажутся точки на экране (доли: 0 — верх/лево, 1 — низ/право) при взгляде в T с высоты d
  focusCam.copy(cam);
  const P = pitchAt(d), back = d * Math.cos(P), sy = Math.sin(yaw), cy = Math.cos(yaw);
  focusCam.position.set(T.x + sy * back, d * Math.sin(P), T.z + cy * back); focusCam.lookAt(T.x, 0, T.z); focusCam.updateMatrixWorld();
  let x0 = 1, x1 = 0, y0 = 1, y1 = 0; const v = new THREE.Vector3();
  for (const [x, z] of pts) { v.set(x, 0, z).project(focusCam); const fx = (v.x + 1) / 2, fy = (1 - v.y) / 2;
    x0 = Math.min(x0, fx); x1 = Math.max(x1, fx); y0 = Math.min(y0, fy); y1 = Math.max(y1, fy); }
  return { x0, x1, y0, y1 };
}
function focusView(s) {
  let x0 = GW, x1 = 0, z0 = GH, z1 = 0;
  for (const c of SECB[s]) {
    const x = c % GW, z = (c / GW) | 0;
    if (x < x0) x0 = x; if (x > x1) x1 = x; if (z < z0) z0 = z; if (z > z1) z1 = z; }
  const pts = [[x0, z0], [x1, z0], [x0, z1], [x1, z1]];
  const sheet = clamp($("secSheet").offsetHeight / Math.max(1, $("stage").clientHeight), 0.2, 0.6);
  const top = FOCUS_TOP, bot = 1 - sheet - 0.03, mid = (top + bot) / 2, avail = bot - top;
  const sy = Math.sin(yaw), cy = Math.cos(yaw), T = { x: (x0 + x1) / 2, z: (z0 + z1) / 2 };
  let d = clamp(Math.max(x1 - x0, z1 - z0) * 1.6, camMin, 1500);
  for (let i = 0; i < 40; i++) {
    const f = focusFit(T, d, pts), h = f.y1 - f.y0, w = f.x1 - f.x0, e = viewExtent(d);
    // по высоте: сектор должен войти с запасом; по сторонам — тоже
    if (h > avail * 0.94 || w > 0.94) d *= 1.06; else if (h < avail * 0.78 && w < 0.8 && d > camMin) d = Math.max(camMin, d * 0.96);
    // середину сектора — в середину открытой части: к камере — выше на экране, вправо — вдоль оси «вправо»
    const depth = e.zNear - e.zFar, dy = (f.y0 + f.y1) / 2 - mid, dx = (f.x0 + f.x1) / 2 - 0.5;
    T.x += sy * dy * depth * 0.6 + cy * dx * e.hw * 1.2; T.z += cy * dy * depth * 0.6 - sy * dx * e.hw * 1.2;
  }
  return { tx: T.x, tz: T.z, dist: d };
}

function flyTo(to) { FOCUS.fly = { from: { tx, tz, dist }, to, t: reduce ? 1 : 0 }; }

function focusSector(s) {
  if (!FOCUS.on) FOCUS.back = { tx, tz, dist };   // куда вернуться — только с первого логова, не с соседнего
  FOCUS.on = true; FOCUS.s = s; FOCUS.want = 1;
  focusMask(s); flyTo(focusView(s));
}
function unfocus() {
  if (!FOCUS.on) return;
  FOCUS.on = false; FOCUS.s = -1; FOCUS.want = 0;
  if (FOCUS.back) flyTo(FOCUS.back);
  FOCUS.back = null;
}

/* Каждый кадр: полёт камеры (плавный старт и посадка; высота — по степени, на глаз ровнее) и затемнение. */
function focusTick(real) {
  const f = FOCUS.fly;
  if (f) {
    f.t = Math.min(1, f.t + real / FOCUS_FLY);
    const k = f.t * f.t * (3 - 2 * f.t);
    tx = f.from.tx + (f.to.tx - f.from.tx) * k; tz = f.from.tz + (f.to.tz - f.from.tz) * k;
    dist = f.from.dist * Math.pow(f.to.dist / f.from.dist, k);
    placeCam();
    if (f.t >= 1) FOCUS.fly = null;
  }
  if (FOCUS.k !== FOCUS.want) {
    const step = reduce ? 1 : real / FOCUS_FADE;
    FOCUS.k = FOCUS.want > FOCUS.k ? Math.min(FOCUS.want, FOCUS.k + step) : Math.max(FOCUS.want, FOCUS.k - step);
    darkFx.uniforms.uFocusK.value = FOCUS.k;
  }
}

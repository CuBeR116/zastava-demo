"use strict";
/* Камера: угол, приближение, сдвиг, край карты. */

/* ===================== КАМЕРА ===================== */
let tx = CX, tz = CZ, dist = 520, yaw = 0; const PITCH = 0.98;
/* Угол камеры (автор 04.12.2026: «ракурс оставить на высоте как есть, а при приближении наоборот угол падает под горизонт»):
   с высоты — прежние 56°; ближе PITCH_D камера плавно ложится до PITCH_LO (~32°) у самой земли. Нижний край — чтобы горизонт
   не входил в кадр: дальний край кадра остаётся на земле (PITCH_LO > половины угла обзора). Числа — ПРЕДЛОЖЕНО. */
const PITCH_LO = 0.56, PITCH_D = 260;
const pitchAt = d => { const t = clamp((d - 50) / (PITCH_D - 50), 0, 1); return PITCH_LO + (PITCH - PITCH_LO) * t * t * (3 - 2 * t); };
let pitch = PITCH;   // yaw — поворот камеры вокруг точки взгляда (решено автором 02.12.2026: «двумя пальцами хватаешь экран и крутишь»)
/* Что в кадре (прямоугольник на земле) и далеко ли камера: за кадром тварей не рисуют и считают через шаг (см. move). */
const VIEW = { x0: 0, x1: GW, z0: 0, z1: GH, far: false };
/* Что видно на земле при такой высоте камеры: ближний и дальний край кадра (по z от точки взгляда) и полуширина у дальнего края. */
function viewExtent(d) { const P = pitchAt(d), v = cam.fov * Math.PI / 360, h = d * Math.sin(P), back = d * Math.cos(P), far = P - v;
  const zNear = back - h / Math.tan(P + v), zFar = Math.max(back - h / Math.tan(far), back - scene.fog.far), hw = (h / Math.sin(far)) * Math.tan(v) * cam.aspect;
  return { zNear, zFar, hw }; }
/* Камера и край карты (решено автором 02.12.2026: сначала «не пускает дальше прорисованной части», потом «экран может выходить
   на 50 % за границу»): середина кадра — не дальше края поля, так что за картой — не больше половины экрана, там мгла.
   Отдаление — пока кадр не больше двух полей. */
let camMin = 50;   // ближе не пускаем; отладка — zastava.camMin(v)
function placeCam() { dist = clamp(dist, camMin, 1500);
  for (let i = 0; i < 60; i++) { const e = viewExtent(dist); if (e.hw <= GW && e.zNear - e.zFar <= 2 * GH) break; dist *= 0.96; }
  tx = clamp(tx, 0, GW); tz = clamp(tz, 0, GH); pitch = pitchAt(dist);
  scene.fog.near = dist * 0.9 + 150; scene.fog.far = dist * 2.2 + 500;   // туман — от высоты камеры: издали видно всё поле
  /* кадр на земле — трапеция; с поворотом берём описанный вокруг неё прямоугольник (для отсечки тварей за кадром) */
  const v = viewExtent(dist), sy = Math.sin(yaw), cy = Math.cos(yaw), xs = [], zs = [];
  for (const [b, r] of [[v.zFar, -v.hw], [v.zFar, v.hw], [v.zNear, -v.hw], [v.zNear, v.hw]]) { xs.push(tx + sy * b + cy * r);
    zs.push(tz + cy * b - sy * r); }
  VIEW.x0 = Math.min(...xs) - 4; VIEW.x1 = Math.max(...xs) + 4; VIEW.z0 = Math.min(...zs) - 4; VIEW.z1 = Math.max(...zs) + 4; VIEW.far = dist > 650;
  const back = dist * Math.cos(pitch); cam.position.set(tx + sy * back, dist * Math.sin(pitch), tz + cy * back); cam.lookAt(tx, 0, tz);
  const cp = $("compass");
  if (cp) { cp.style.display = Math.abs(Math.atan2(sy, cy)) > 0.03 ? "" : "none"; cp.firstElementChild.style.transform = `rotate(${yaw}rad)`; }
  SND.listener(tx, tz, dist); }   // звук тише вдали от центра кадра
/* Сдвиг поля пальцем с учётом поворота: вправо по экрану — вдоль «правой» оси камеры, вниз — к камере. */
function panBy(dx, dy) { const k = dist * 2 * Math.tan(cam.fov * Math.PI / 360) / canvas.clientHeight, sy = Math.sin(yaw), cy = Math.cos(yaw), a = dx * k, b = dy * k / Math.sin(pitch);
  tx -= cy * a + sy * b; tz -= -sy * a + cy * b; }
function fitCam() { tx = CX + 0.5;
  tz = CZ + 0.5;
  dist = Math.max(300, 2 * (CLEAR + 12) / (2 * Math.tan(cam.fov * Math.PI / 360) * cam.aspect));
  placeCam(); }   // вся поляна по ширине
function resize() { const r = $("stage").getBoundingClientRect();
  renderer.setSize(r.width, r.height, false);
  cam.aspect = r.width / r.height;
  cam.updateProjectionMatrix();
  gMat.uniforms.uScale.value = renderer.getDrawingBufferSize(new THREE.Vector2()).y / (2 * Math.tan(cam.fov * Math.PI / 360)); placeCam(); }
new ResizeObserver(resize).observe($("stage"));
/* Инерция сдвига (автор 07.12.2026: «когда экран перемещается, он плавно останавливается. По инерции»): пока палец ведёт
   поле, копим скорость в пикселях экрана; отпустили на ходу — поле катится дальше и гаснет. Новое касание, щипок или облёт
   камеры её гасят. FLING_K — как быстро гаснет (путь после отпускания ≈ скорость / FLING_K), числа — ПРЕДЛОЖЕНО. */
const FLING = { vx: 0, vy: 0, t: 0, on: false }, FLING_K = 4.5, FLING_MAX = 5000;
function flingNote(dx, dy) { const now = performance.now(), dt = now - FLING.t; FLING.t = now;
  if (dt <= 0) return;
  const vx = dx / dt * 1000, vy = dy / dt * 1000;
  // после паузы — заново, иначе сглаживаем рывки касаний
  if (dt > 100) { FLING.vx = vx; FLING.vy = vy; } else { FLING.vx = FLING.vx * 0.6 + vx * 0.4; FLING.vy = FLING.vy * 0.6 + vy * 0.4; } }
function flingStop() { FLING.on = false; FLING.vx = FLING.vy = 0; FLING.t = 0; }
/* Отпустили палец: палец замер перед отпусканием (>90 мс без движения) или вёл медленно — без инерции. */
function flingStart() { const sp = Math.hypot(FLING.vx, FLING.vy);
  if (!FLING.t || performance.now() - FLING.t > 90 || sp < 150) { flingStop(); return; }
  if (sp > FLING_MAX) { FLING.vx *= FLING_MAX / sp; FLING.vy *= FLING_MAX / sp; }
  FLING.on = true; }
function flingTick(real) { if (!FLING.on) return;
  if (typeof FOCUS !== "undefined" && FOCUS.fly) { flingStop(); return; }
  panBy(FLING.vx * real, FLING.vy * real); placeCam();
  const k = Math.exp(-FLING_K * real); FLING.vx *= k; FLING.vy *= k;
  if (Math.hypot(FLING.vx, FLING.vy) < 15) flingStop(); }

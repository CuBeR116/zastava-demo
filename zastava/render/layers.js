"use strict";
/* Слои кубиков (стены, кучи, трава…), светящиеся точки, видимость и тьма. */

// [вид][кадр шага]
/* Твари вблизи — гранёные миниатюры (TVARI_F, 07.12.2026; прежние воксельные TVARI — voxTvLayer, не рисуются): слой на вид.
   Тела в грудах у стен (HEAP_BODIES) — свой лёгкий слой VFH ниже: груда вблизи собрана из тел, а не из столбиков. */
const HEAP_BODIES = matchMedia("(pointer: coarse)").matches ? 1500 : 4000;
const VF = [facetTvLayer(TVARI_F[0], VOX.max, L3(46, 24, 62), FACET_HIP[0], 0.45), facetTvLayer(TVARI_F[1], VOX.max, L3(30, 16, 40), FACET_HIP[1], 1.0)];
/* Красная гончая (VIDY.red, автор 03.12.2026: «чтобы видно было, что они из общей массы быстрее бегут»): та же гончая, но тело
   длиннее (×1,35) и ниже (×0,7), на бегу не подпрыгивает — стелется (VF[2], bob 0). */
{ const M = TVARI_F[0], R = { ...M, pos: M.pos.map((v, k) => k % 3 === 0 ? v * 1.35 : k % 3 === 1 ? v * 0.7 : v) };
  VF.push(facetTvLayer(R, VOX.max, L3(46, 24, 62), FACET_HIP[0] * 0.7, 0.45, 0)); }
const HL = layer(20000, true);   // холмы тел у стен (перелезание)
// тела в грудах — лёгкой гончей (TVARI_HEAP, ../vox-tvari.js): 500 треугольников на тело в куче — лишний миллион в кадре
const VFH = facetTvLayer(TVARI_HEAP.m, HEAP_BODIES, L3(46, 24, 62), TVARI_HEAP.hip, 0.45);
// большие твари (sim/boss.js) — загонная ×2,2, свой слой VF[3]
{ const M = TVARI_F[1], K = 2.2; VF.push(facetTvLayer({ ...M, pos: M.pos.map(v => v * K) }, 64, L3(30, 16, 40), FACET_HIP[1] * K, 1.0 * K)); }
/* Свои модели видов (TVARI_K, ../vox-tvari.js; автор 11.12.2026 «перерисовать тварей», концепты — «Арты/Оборона — концепты тварей
   2026-12-11»): слой на вид, VKL[вид]. Оттенок 1 — цвета модели (ref [1, 1, 1]: экземпляр передаёт множитель, render/vidy.js vMul).
   Большие (16–19) — ×2,2, как прежний слой больших. Запас: частые — VOX.max, редкие — меньше. */
const VKL = [];
for (const v in TVARI_K) { const K = TVARI_K[v], s = v >= 16 ? 2.2 : 1, M = s === 1 ? K.m : { ...K.m, pos: K.m.pos.map(q => q * s) };
  VKL[v] = facetTvLayer(M, v >= 16 ? 16 : [6, 8, 15].includes(+v) ? 400 : VOX.max, [1, 1, 1], K.hip * s, K.len * s); }
// части видов тварей (render/draw.js): крылья летучих, земля подкопов, гнёзда
const VXL = layer(12000, true);
const CT = layer(400, true), CR = crLayer(MAXN), GR = layer(30000, true, true), PL = layer(60000, true), UN = layer(Math.ceil(MAXN / 3) + 30000, false);
const GMAX = 4000, gPos = new Float32Array(GMAX * 3), gCol = new Float32Array(GMAX * 3), gSize = new Float32Array(GMAX);
const gGeo = new THREE.BufferGeometry();
gGeo.setAttribute("position", new THREE.BufferAttribute(gPos, 3).setUsage(THREE.DynamicDrawUsage));
gGeo.setAttribute("aColor", new THREE.BufferAttribute(gCol, 3).setUsage(THREE.DynamicDrawUsage));
gGeo.setAttribute("aSize", new THREE.BufferAttribute(gSize, 1).setUsage(THREE.DynamicDrawUsage));
const gMat = new THREE.ShaderMaterial({ uniforms: { uScale: { value: 400 } }, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true,
  vertexShader: "attribute float aSize; attribute vec3 aColor; uniform float uScale; varying vec3 vC; void main(){ vC = aColor; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_PointSize = min(900.0, aSize * uScale / -mv.z); gl_Position = projectionMatrix * mv; }",
  fragmentShader: "varying vec3 vC; void main(){ float r = length(gl_PointCoord - 0.5) * 2.0; float a = max(0.0, 1.0 - r); gl_FragColor = vec4(vC * a * a, 1.0); }" });
const glow = new THREE.Points(gGeo, gMat); glow.frustumCulled = false; glow.renderOrder = 11; scene.add(glow);   // огни видны и во тьме
/* Тьма (решено автором 02.12.2026: «карта тёмная там, где нет ни построек, ни отрядов»): видно вокруг крепости, построек,
   стен и сильнее всего — вокруг костров; дальше — темнота: тёмный слой над картой (выше крон и скал), края мягкие. Тварей
   во тьме не рисуем — они выходят из темноты; огни (пожар, искры) видны и там. Днём тьма слабее, ночью гуще.
   LIT — круг света костров: по тварям в нём удары ×LIGHT_K. Пересчёт — при смене стен и построек, не чаще раза в секунду. */
const VIS = new Uint8Array(NC),   // видимость 0…255 (было 0…1 дробным)
      LIT = new Uint8Array(NC), LIGHT_K = 1.25; let visDirty = true, visT = 9;
// один канал — тьма (zastava-dark.js читает .r)
const darkData = new Uint8Array(NC), darkTex = new THREE.DataTexture(darkData, GW, GH, THREE.RedFormat);
darkTex.magFilter = THREE.LinearFilter; darkTex.minFilter = THREE.LinearFilter; darkTex.generateMipmaps = false;
/* Тьма (туман войны) там, где нет построек и бойцов. Днём светлее, чем ночью (автор 03.12.2026: «днём мир светлее»:
   было 0,6 → 0,22), но не пропадает (06.12.2026: «туман войны чуть темнее — днём не видно»: 0,22 → 0,45). */
// тьма вне видимости ночью — 0,7 (было 0,85; автор 10.12.2026: «ночью карта очень тёмная»)
const DARK_DAY = 0.45, DARK_NIGHT = 0.7;
const darkPlane = new THREE.Mesh(new THREE.PlaneGeometry(GW, GH).rotateX(-Math.PI / 2).translate(GW / 2, 26, GH / 2), new THREE.MeshBasicMaterial({ map: darkTex, transparent: true, depthWrite: false, color: 0x07060b, opacity: DARK_DAY }));
// 03.12.2026: тьма — по клетке каждой поверхности, а не плоскостью над картой (вблизи плоскость съезжала на полэкрана) — zastava-dark.js
darkPlane.renderOrder = 9; const darkFx = installDark(THREE, scene, darkPlane, GW, GH);   // darkFx.uniforms — и фокус на логове (ui/focus.js)
let gn = 0;
const gput = (x, y, z, s, r, g, b) => { if (gn >= GMAX) return;
  const k = gn * 3;
  gPos[k] = x;
  gPos[k + 1] = y;
  gPos[k + 2] = z;
  gCol[k] = r;
  gCol[k + 1] = g;
  gCol[k + 2] = b;
  gSize[gn++] = s; };

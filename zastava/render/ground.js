"use strict";
/* Земля: текстура пола, окраска клеток (tint), ветер, материал рельефа. */

const floorData = new Uint8Array(NC * 4), floorTex = new THREE.DataTexture(floorData, GW, GH, THREE.RGBAFormat);
floorTex.magFilter = THREE.NearestFilter; floorTex.minFilter = THREE.LinearFilter; floorTex.generateMipmaps = false; floorTex.colorSpace = THREE.SRGBColorSpace;
// ямы — прозрачные клетки земли
scene.add(new THREE.Mesh(new THREE.PlaneGeometry(GW, GH).rotateX(-Math.PI / 2).translate(GW / 2, 0, GH / 2), new THREE.MeshLambertMaterial({ map: floorTex, alphaTest: 0.5 })));
// дно ям
scene.add(new THREE.Mesh(new THREE.PlaneGeometry(GW, GH).rotateX(-Math.PI / 2).translate(GW / 2, -PIT_D, GH / 2), new THREE.MeshBasicMaterial({ color: 0x07060a })));
let floorDirty = true;
const fo = c => ((GH - 1 - ((c / GW) | 0)) * GW + (c % GW)) * 4;
function tint(c, t, k) { const o = fo(c); for (let j = 0; j < 3; j++) floorData[o + j] = floorData[o + j] * (1 - k) + t[j] * k; floorDirty = true; }

/* Ветер (решено автором 04.12.2026: «будто трава и деревья под ветер двигаются… звук ветра — и колышется всё, и
   остановилось»). Одна сила порыва WIND.g (0…1) на всё: тишь 5–12 с, порыв 2,5–5 с. От неё — наклон стеблей травы
   (слой GR), лёгкий крен и светлые полосы по кронам леса (рельеф, aWind), гул и шелест (SND.wind). По полю катится
   волна (~50 клеток, ~18 клеток/с) — порыв идёт полосами; стих — всё стоит. Только картинка: на огонь, путь и бой
   ветер не влияет. «Уменьшить движение» в системе — трава и кроны стоят, звук остаётся. */
const WIND = { g: 0.05, g1: 0.05, tg: 0.05, gust: false, t: 4, a: 0, ta: 0 }; WIND.a = WIND.ta = Math.random() * 6.283;
const WINDU = { uWind: { value: 0 }, uWDir: { value: new THREE.Vector2(1, 0) }, uWTime: { value: 0 } };
function windTick(real) {
  if ((WIND.t -= real) <= 0) { WIND.gust = !WIND.gust;
    if (WIND.gust) { WIND.tg = 0.55 + Math.random() * 0.45; WIND.t = 2.5 + Math.random() * 2.5; }
    else { WIND.tg = 0.03 + Math.random() * 0.07;
      WIND.t = 5 + Math.random() * 7;
      WIND.ta += (Math.random() - 0.5) * 0.8; } }   // между порывами ветер чуть меняет сторону
  /* 04.12.2026 (автор: «анимация прерывается посередине, и по новой деревья начинают двигаться»): сторона ветра раньше
     менялась разом, пока кроны ещё клонились после порыва, — рывок вбок; теперь поворачивает за ~3 с. Сила — через два
     сглаживания подряд: порыв набирается и стихает плавной дугой, без излома в начале и в конце. */
  WIND.a += (WIND.ta - WIND.a) * Math.min(1, real / 3);
  const up = WIND.tg > WIND.g1, k = Math.min(1, real / (up ? 0.7 : 1.1));   // налетает быстрее, чем стихает
  WIND.g1 += (WIND.tg - WIND.g1) * k; WIND.g += (WIND.g1 - WIND.g) * k;
  WINDU.uWind.value = reduce ? 0 : WIND.g; WINDU.uWDir.value.set(Math.cos(WIND.a), Math.sin(WIND.a)); WINDU.uWTime.value += real; }
const terrainMat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
terrainMat.onBeforeCompile = sh => { Object.assign(sh.uniforms, WINDU);   // кроны: крен по высоте (земля стоит) и светлая полоса порыва
  sh.vertexShader = "attribute float aWind;\nuniform float uWind, uWTime;\nuniform vec2 uWDir;\nvarying float vWB;\n" + sh.vertexShader.replace("#include <begin_vertex>", `#include <begin_vertex>
  vWB = 0.0;
  if (aWind > 0.5) { float k = clamp(position.y / 9.0, 0.0, 1.0), s = sin(dot(position.xz, uWDir) * 0.12 - uWTime * 2.2);
    float lean = uWind * (0.5 + 0.5 * s) + uWind * 0.15 * sin(uWTime * 3.1 + position.x * 0.7 + position.z * 0.9);
    transformed.xz += uWDir * lean * k * 0.6; vWB = uWind * 0.6 * smoothstep(0.3, 1.0, s) * k; }`);
  sh.fragmentShader = "varying float vWB;\n" + sh.fragmentShader.replace("#include <color_fragment>", "#include <color_fragment>\n  diffuseColor.rgb *= 1.0 + vWB;"); };
terrainMat.customProgramCacheKey = () => "terrain-wind";   // свой ключ: обёртка тьмы (zastava-dark.js) иначе склеит программы

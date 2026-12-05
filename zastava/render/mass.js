"use strict";
/* Орда издали — «желе» плотности. */

/* Орда издали — масса, «желе» (решено автором 02.12.2026: «если камера далеко и юнитов много — объединить в общую массу,
   как желе, а при зуме уже выстраивается»; «издали одиночных видно по отдельности, размер высчитывать»).
   Плотность толпы (DEN) сглаживается пятном 5 × 5 клеток; где в среднем больше MASS_T твари на клетку — масса: её рисует
   одна сетка над полем (высота — от плотности: чем гуще, тем толще вал), шевеление и мокрый блеск — в шейдере, глаза
   россыпью, горящая толпа тлеет (канал жара). Твари внутри массы не рисуются; одиночки и редкие кучки — кубиками на
   любом зуме. Переход — по высоте камеры: до MASS_D0 массы нет, к MASS_D1 она вырастает, твари в ней прячутся с 35 %.
   Счёт и бой каждой твари — прежние: меняется только то, как толпа нарисована. Карта — 1 МБ в видеокарту, раз в 0,1 с,
   и только когда масса включена. */
const MASS_T = 0.55, MASS_D0 = 220, MASS_D1 = 320;
const massData = new Uint8Array(NC * 2), massTex = new THREE.DataTexture(massData, GW, GH, THREE.RGFormat);   // два канала: плотность и жар
massTex.magFilter = THREE.LinearFilter; massTex.minFilter = THREE.LinearFilter; massTex.generateMipmaps = false;
const SMA = new Float32Array(NC);   // DV, SMT, SMU — временные пятна, в общих буферах (SCRF), не свои
const massU = { uMass: { value: massTex }, uK: { value: 0 }, uT: { value: MASS_T }, uTime: { value: 0 } };
const massMat = new THREE.MeshLambertMaterial({ color: 0xffffff });
massMat.onBeforeCompile = sh => { Object.assign(sh.uniforms, massU);
  const pre = `uniform sampler2D uMass; uniform float uK, uT, uTime;
float mDen(vec2 w) { return texture2D(uMass, vec2(w.x / ${GW}.0, 1.0 - w.y / ${GH}.0)).r * 4.25; }
float mH(float d) { return uK * (0.12 + min(2.6, 1.15 * sqrt(max(0.0, d - uT * 0.5)))); }
varying vec2 vW;
`;
  sh.vertexShader = pre + sh.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\nvW = position.xz; float d0 = mDen(vW); transformed.y += d0 < uT * 0.6 ? -1.0 : mH(d0);");
  sh.fragmentShader = pre + `float mHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
/* комки — спины тварей: в каждой ячейке (0,9 клетки) кочка со своим местом, ходит по кругу со своей скоростью */
float mLump(vec2 w) { vec2 p = w * 1.1, b = floor(p); float h = 0.0;
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) { vec2 g = b + vec2(float(i), float(j)); float r = mHash(g), r2 = mHash(g + 7.3);
    vec2 c = g + 0.5 + 0.28 * vec2(sin(uTime * (1.5 + r * 2.0) + r * 6.3), cos(uTime * (1.3 + r2 * 2.0) + r2 * 6.3));
    float d = dot(p - c, p - c); h = max(h, 1.0 - d / 0.55); }
  return 0.32 * max(h, 0.0); }
float mSurf(vec2 w) { return mH(mDen(w)) + mLump(w) * uK; }
` + sh.fragmentShader
    .replace("vec4 diffuseColor = vec4( diffuse, opacity );", `float dm = mDen(vW); if (dm < uT || uK <= 0.001) discard;
  float crest = clamp(mLump(vW) * 3.2, 0.0, 1.0);
  vec4 diffuseColor = vec4(mix(vec3(0.014, 0.005, 0.026), vec3(0.05, 0.016, 0.08), crest), 1.0);   // тон тварей (BODY, линейный): во впадинах темнее, на спинах — как сами твари (решено автором 03.12.2026: «ближе к тварям»)`)
    .replace("#include <normal_fragment_begin>", `#include <normal_fragment_begin>
  { float e = 0.35; vec3 nw = normalize(vec3(mSurf(vW - vec2(e, 0.0)) - mSurf(vW + vec2(e, 0.0)), 2.0 * e, mSurf(vW - vec2(0.0, e)) - mSurf(vW + vec2(0.0, e))));
    normal = normalize((viewMatrix * vec4(nw, 0.0)).xyz); }`)
    .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
  { vec2 g = floor(vW * 1.1); float r = mHash(g + 3.1); vec2 q = fract(vW * 1.1) - 0.5;
    float eye = step(r, 0.06 * clamp(dm, 0.0, 2.0)) * step(0.1, fract(uTime * 0.35 + r * 9.0))   // глаза парами, реже, моргают
      * max(step(length(q - vec2(-0.13, 0.0)), 0.075), step(length(q - vec2(0.13, 0.0)), 0.075));
    float heat = texture2D(uMass, vec2(vW.x / ${GW}.0, 1.0 - vW.y / ${GH}.0)).g;
    float fl = 0.75 + 0.25 * sin(uTime * 13.0 + vW.x * 3.1 + vW.y * 2.3);
    vec3 Vr = normalize(vViewPosition); float rim = pow(1.0 - max(0.0, dot(normal, Vr)), 3.0);
    totalEmissiveRadiance += eye * vec3(0.95, 0.66, 1.0) * 1.6 + heat * fl * vec3(1.0, 0.42, 0.1) * 1.4 + rim * vec3(0.2, 0.08, 0.36) * uK;   // кайма — масса читается на тёмной земле
    #if NUM_DIR_LIGHTS > 0
    vec3 V = normalize(vViewPosition); float sp = pow(max(0.0, dot(normal, normalize(directionalLights[0].direction + V))), 28.0);
    totalEmissiveRadiance += sp * 0.2 * directionalLights[0].color;   // мокрый блеск под луной
    #endif
  }`); };
const massMesh = new THREE.Mesh(new THREE.PlaneGeometry(GW, GH, 256, 256).rotateX(-Math.PI / 2).translate(GW / 2, 0, GH / 2), massMat);
massMesh.frustumCulled = false; massMesh.visible = false; scene.add(massMesh);
let massT = 9, massOn = false; const massInfo = { k: 0, cells: 0, hid: 0, ms: 0 };
// заливки не нужно: каждый проход пишет всё, что потом читает
function massUpdate() { const t0 = performance.now(), m = 6, DV = SCRF[0], SMT = SCRF[1], SMU = SCRF[2];
  const x0 = Math.max(2, (VIEW.x0 | 0) - m), x1 = Math.min(GW - 3, (VIEW.x1 | 0) + m), z0 = Math.max(2, (VIEW.z0 | 0) - m), z1 = Math.min(GH - 3, (VIEW.z1 | 0) + m);
  massData.fill(0); SMA.fill(0);
  /* 04.12.2026 (автор: «вблизи врагов не видел, а издали видел, как они сгрызли стены сверху»): масса — только из тех тварей,
     что видны и поодиночке (во тьме одиночек не рисуем, VIS < 0,2 — горящих видно), иначе издали желе показывало толпу,
     которой вблизи нет. На клетках стен и построек массы нет: пятно 5 × 5 переносило её через частокол, и стена издали
     казалась сгрызенной сверху. */
  for (let z = z0 - 2; z <= z1 + 2; z++) for (let x = x0 - 2; x <= x1 + 2; x++) { const c = z * GW + x; DV[c] = VIS[c] >= 51 || HOT[c] ? DEN[c] : 0; }
  for (let z = z0 - 2; z <= z1 + 2; z++) for (let x = x0; x <= x1; x++) { const c = z * GW + x;   // пятно 5 × 5: сначала вдоль x
    SMT[c] = (DV[c - 2] + DV[c - 1] + DV[c] + DV[c + 1] + DV[c + 2]) * 0.2;
    SMU[c] = (HOT[c - 2] + HOT[c - 1] + HOT[c] + HOT[c + 1] + HOT[c + 2]) * 0.2; }
  let cells = 0;
  for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) { const c = z * GW + x, G2 = 2 * GW;   // потом вдоль z
    const d = (SMT[c - G2] + SMT[c - GW] + SMT[c] + SMT[c + GW] + SMT[c + G2]) * 0.2, h = (SMU[c - G2] + SMU[c - GW] + SMU[c] + SMU[c + GW] + SMU[c + G2]) * 0.2;
    if (PALHP[c] > 0) continue;   // стена, постройка — массу не рисуем, твари у неё видны кубиками
    SMA[c] = d; if (d < MASS_T * 0.5) continue; if (d >= MASS_T) cells++;
    const o = fo(c) >> 1; massData[o] = Math.min(255, d * 60); massData[o + 1] = Math.min(255, h * 90); }
  massTex.needsUpdate = true; massInfo.cells = cells; massInfo.ms = performance.now() - t0; }

"use strict";
/* Тепловой след последних тварей; сетка стройки. */

/* Тепловой след (автор 04.12.2026: «когда остаётся мало тварей, надо тепловую карту показывать, где они сейчас»): под конец
   ночи — все вышли из леса и живых не больше HEAT_N — поверх поля светятся размытые пятна там, где твари. Сквозь лес и тьму:
   глубину не проверяет, тьма (zastava-dark.js) свои ShaderMaterial не трогает. Сетка HG × HG грубая (клетка — 8 клеток поля,
   1,6 м), пятно — два прохода размытия 5 × 5 и мягкая смена за 0,6 с: видно, где примерно, а не каждую тварь. Порог — ПРЕДЛОЖЕНО. */
const HG = 64, HB = GW / HG, HEAT = new Float32Array(HG * HG), HEA = new Float32Array(HG * HG), HEB = new Float32Array(HG * HG);
const heatData = new Uint8Array(HG * HG * 4), heatTex = new THREE.DataTexture(heatData, HG, HG, THREE.RGBAFormat);
heatTex.magFilter = heatTex.minFilter = THREE.LinearFilter; heatTex.generateMipmaps = false;
const heatU = { uHeat: { value: heatTex }, uK: { value: 0 }, uTime: { value: 0 } };
const gridU = { uC: { value: new THREE.Vector2() }, uR: { value: 20 }, uBad: { value: 0 } };
const gridMesh = new THREE.Mesh(new THREE.PlaneGeometry(GW, GH).rotateX(-Math.PI / 2).translate(GW / 2, 0.08, GH / 2), new THREE.ShaderMaterial({
  uniforms: gridU, transparent: true, depthWrite: false,
  vertexShader: "varying vec2 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xz; gl_Position = projectionMatrix * viewMatrix * w; }",
  fragmentShader: `uniform vec2 uC; uniform float uR; uniform float uBad; varying vec2 vW;
    void main(){ vec2 f = fract(vW / ${SNAP.toFixed(1)}); vec2 e = min(f, 1.0 - f) * ${SNAP.toFixed(1)}; float d = min(e.x, e.y);
      float line = 1.0 - smoothstep(0.03, 0.11, d); float fade = 1.0 - smoothstep(uR * 0.45, uR, length(vW - uC));
      float a = line * fade * 0.5; if (a < 0.01) discard;
      gl_FragColor = vec4(mix(vec3(0.96, 0.92, 0.78), vec3(1.0, 0.45, 0.35), uBad), a); }` }));
gridMesh.frustumCulled = false; gridMesh.visible = false; gridMesh.renderOrder = 3; scene.add(gridMesh);
const heatMesh = new THREE.Mesh(new THREE.PlaneGeometry(GW, GH).rotateX(-Math.PI / 2).translate(GW / 2, 0.6, GH / 2), new THREE.ShaderMaterial({
  uniforms: heatU, transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending,
  vertexShader: "varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
  fragmentShader: `uniform sampler2D uHeat; uniform float uK, uTime; varying vec2 vUv;
    void main(){ float h = texture2D(uHeat, vUv).r; if (h < 0.02) discard;
      float ring = smoothstep(0.0, 0.08, abs(fract(h * 3.0 - uTime * 0.6) - 0.5) - 0.38);   // бегущие изолинии — читается как «тепло», а не как пятно краски
      vec3 c = mix(vec3(0.75, 0.08, 0.02), vec3(1.0, 0.75, 0.25), smoothstep(0.3, 0.9, h));
      float a = smoothstep(0.03, 0.6, h) * 0.75 * (0.6 + 0.4 * ring) * (0.8 + 0.2 * sin(uTime * 3.0)) * uK;
      gl_FragColor = vec4(c * a, 1.0); }` }));
heatMesh.frustumCulled = false; heatMesh.visible = false; heatMesh.renderOrder = 12; scene.add(heatMesh);
const HEAT_N = () => Math.max(30, Math.min(80, Math.round(N * 0.01)));   // 3000 тварей — 30, 6000 — 60, 10 000 и больше — 80
let heatK = 0, heatT = 9, heatSaid = -1;
function heatTick(real) {
  const on = phase === "night" && !pending && n > 0 && n <= HEAT_N();
  heatK = clamp(heatK + (on ? 1 : -1) * real / 1.2, 0, 1); heatMesh.visible = heatK > 0; heatU.uK.value = heatK; heatU.uTime.value += real;
  if (on && heatSaid !== run.night) { heatSaid = run.night;
    hint(`Тварей осталось ${fmt(n)} — где они, видно по тепловому следу на поле. Отдалите камеру, чтобы найти всех.`); }
  if (!heatK || (heatT += real) < 0.2) return; heatT = 0;
  HEA.fill(0);
  for (let i = 0; i < n; i++) { const bx = Math.min(HG - 1, (X[i] / HB) | 0), bz = Math.min(HG - 1, (Z[i] / HB) | 0);
    HEA[bz * HG + bx] += KIND[i] ? 2 : 1; }
  for (let pass = 0; pass < 2; pass++) {   // размытие 5 × 5: вдоль x в HEB, вдоль z обратно в HEA
    for (let z = 0; z < HG; z++) for (let x = 0; x < HG; x++) { let s = 0;
      for (let d = -2; d <= 2; d++) { const xx = x + d; if (xx >= 0 && xx < HG) s += HEA[z * HG + xx]; }
      HEB[z * HG + x] = s * 0.2; }
    for (let z = 0; z < HG; z++) for (let x = 0; x < HG; x++) { let s = 0;
      for (let d = -2; d <= 2; d++) { const zz = z + d; if (zz >= 0 && zz < HG) s += HEB[zz * HG + x]; }
      HEA[z * HG + x] = s * 0.2; } }
  const k = on ? 0.35 : 0;   // гаснет — пятна тают, а не прыгают
  for (let c = 0; c < HG * HG; c++) { HEAT[c] += ((on ? 1 - Math.exp(-HEA[c] * 12) : 0) - HEAT[c]) * (on ? k : 0.2);
    const z = (c / HG) | 0, x = c % HG, o = ((HG - 1 - z) * HG + x) * 4; heatData[o] = HEAT[c] * 255; }
  heatTex.needsUpdate = true; }

"use strict";
/* Тени: на процессоре и на видеокарте, починка тени у сломанной стены. */

/* Тени «обманом» (решено автором 02.12.2026: «якобы тень от солнца, чтобы добавить объём, а по сути — картинка»): по высотам
   (скалы, кроны, крепость, стены, постройки) и направлению солнца или луны считается, какая земля в тени, — один раз, когда
   сменилось небо или стройка; это картинка-маска на земле (тёмный полупрозрачный слой чуть выше земли). Проход — вдоль луча
   к светилу: в каждую клетку переносится «высота тени» от соседней ближе к светилу, минус подъём луча на шаг. */
const SHA = new Float32Array(NC), SHH = new Float32Array(NC), shadowData = new Uint8Array(NC * 4);
const shadowTex = new THREE.DataTexture(shadowData, GW, GH, THREE.RGBAFormat); shadowTex.magFilter = THREE.LinearFilter; shadowTex.minFilter = THREE.LinearFilter; shadowTex.generateMipmaps = false;
// на видеокарте — map: shRT.texture (ниже)
const shadowMat = new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false, opacity: 0, fog: true });
const shadowPlane = new THREE.Mesh(new THREE.PlaneGeometry(GW, GH).rotateX(-Math.PI / 2).translate(GW / 2, 0.06, GH / 2), shadowMat); shadowPlane.renderOrder = 1; scene.add(shadowPlane);
const WALL_H = [0, 5.8, 6.6, 8.2, 9];
function occluderH(c) { let h = KT[c] === 7 ? 0 : HT[c] + CAN[c];
  if (PALHP[c] > 0) { const t = PALT[c];
    // поднятая стена — тень по её высоте
    h = Math.max(h, t === 2 ? (BLDS[BID[c] - 1].kind === "tower" ? 13 : CROPS[BLDS[BID[c] - 1].kind] ? 1.2 : 7) : t === 1 ? 6.2 * (PRISE[c] || 1) : PHL[c] ? wallHt(c) : WALL_H[PTIER[c] || 1] * (PRISE[c] || 1)); }
  return h; }
/* Проход вдоль луча: SH — как идёт свет (к светилу по земле, ведущая ось, шаг по ведущей, сдвиг по второй, падение высоты
   луча за шаг). Общий для полного пересчёта и для починки полосы за сломанной стеной. */
const SH = { tr: 0, tg: 0, tb: 0, L: null };
function shSetup(L) { const a = L.az * Math.PI / 180, tanE = Math.tan(Math.max(4, L.el) * Math.PI / 180), sx = Math.sin(a), sz = -Math.cos(a), xMajor = Math.abs(sx) >= Math.abs(sz);
  const step = Math.sign(xMajor ? sx : sz), t = xMajor ? sz / Math.abs(sx) : sx / Math.abs(sz);
  const tint = new THREE.Color(L.sky).multiplyScalar(0.025);   // тень — почти чёрная, с оттенком неба (светлее — читается как дымка)
  Object.assign(SH, { L, tanE, xMajor, step, t, drop: tanE * Math.hypot(1, t), tr: Math.round(tint.r * 255), tg: Math.round(tint.g * 255), tb: Math.round(tint.b * 255) }); }
const shS = c => Math.max(SHH[c], SHA[c]);
function shSamp(x, z) { if (x < 0 || z < 0 || x > GW - 1 || z > GH - 1) return 0;
  const x0 = Math.floor(x), z0 = Math.floor(z), fx = x - x0, fz = z - z0, x1 = Math.min(GW - 1, x0 + 1), z1 = Math.min(GH - 1, z0 + 1);
  return (shS(z0 * GW + x0) * (1 - fx) + shS(z0 * GW + x1) * fx) * (1 - fz) + (shS(z1 * GW + x0) * (1 - fx) + shS(z1 * GW + x1) * fx) * fz; }
function shCell(x, z) { const c = z * GW + x;
  SHA[c] = Math.max(0, (SH.xMajor ? shSamp(x + SH.step, z + SH.t) : shSamp(x + SH.t, z + SH.step)) - SH.drop);
  const o = fo(c), d = SHA[c] - SHH[c], k = SHH[c] > 0.5 ? 0 : clamp(d / 1.8, 0, 1);   // тень — только на земле
  shadowData[o] = SH.tr; shadowData[o + 1] = SH.tg; shadowData[o + 2] = SH.tb; shadowData[o + 3] = Math.round(k * 255); }
function cpuShadows(L) { if (!L) return; const t0 = performance.now(); shSetup(L); shBroke.length = 0;
  for (let c = 0; c < NC; c++) SHH[c] = occluderH(c);
  if (SH.xMajor) { for (let x = SH.step > 0 ? GW - 1 : 0; x >= 0 && x < GW; x -= SH.step) for (let z = 0; z < GH; z++) shCell(x, z); }
  else { for (let z = SH.step > 0 ? GH - 1 : 0; z >= 0 && z < GH; z -= SH.step) for (let x = 0; x < GW; x++) shCell(x, z); }
  shadowTex.needsUpdate = true; perf.shadow = performance.now() - t0; }
/* Тени на видеокарте (автор 03.12.2026: «чтобы тень плавно перемещалась, но не забывая телефоны — мы тени сделали хитростью»).
   Та же хитрость — тень картинкой-маской на земле, — но считает её видеокарта: карта высот заслонов (occluderH, байт на клетку,
   ×7) лежит текстурой, отдельный проход на каждую клетку шагает к светилу (64 шага по 1 клетке, 32 по 2, 16 по 4 — до
   192; крупный шаг дальше — гребёнка на кончиках длинных теней) и берёт
   max(высота − подъём луча) — как cpuShadows. Проход идёт, только когда светило движется (≈3 с на «Дальше» и смену дня и
   ночи) или сломалась стена; в остальное время маска лежит готовая. Солнце в переходе идёт по небу плавно — тени ползут за ним.
   Нет WebGL2 — старый путь на процессоре: маска меняется скачком посреди перехода. */
const SHG = { ok: renderer.capabilities.isWebGL2, need: false, n: 0, from: 0, ms: 0,
  // в переходе — маска каждый кадр на ПК, раз в 3 кадра на телефоне (≈20 раз в секунду), на больших картах — ещё реже вдвое
  every: (GW * GH > 300000 ? 2 : 1) * (matchMedia("(pointer: coarse)").matches ? 3 : 1) };
const shHData = new Uint8Array(NC), shHTex = new THREE.DataTexture(shHData, GW, GH, THREE.RedFormat);
shHTex.magFilter = THREE.LinearFilter; shHTex.minFilter = THREE.LinearFilter; shHTex.generateMipmaps = false;
const shRT = new THREE.WebGLRenderTarget(GW, GH, { depthBuffer: false, generateMipmaps: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
const shPassMat = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false,
  uniforms: { uH: { value: shHTex }, uSize: { value: new THREE.Vector2(GW, GH) }, uDir: { value: new THREE.Vector2(0, -1) }, uTan: { value: 0.5 }, uTint: { value: new THREE.Color() } },
  vertexShader: "varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }",
  fragmentShader: `uniform sampler2D uH; uniform vec2 uSize, uDir; uniform float uTan; uniform vec3 uTint; varying vec2 vUv;
    float H(vec2 p) { if (p.x < 0.0 || p.y < 0.0 || p.x > uSize.x || p.y > uSize.y) return 0.0; return texture2D(uH, p / uSize).r * (255.0 / 7.0); }
    void main() {
      vec2 p = vec2(vUv.x * uSize.x, (1.0 - vUv.y) * uSize.y);   // клетка поля: плоскость тени повёрнута, z растёт вниз по v
      float own = H(p), m = 0.0, d = 0.0;
      for (int i = 0; i < 112; i++) { d += i < 64 ? 1.0 : (i < 96 ? 2.0 : 4.0); m = max(m, H(p + uDir * d) - d * uTan); }
      float k = own > 0.5 ? 0.0 : clamp((m - own) / 1.8, 0.0, 1.0);   // тень — только на земле
      gl_FragColor = vec4(uTint, k);
    }` });
const shPassScene = new THREE.Scene(), shPassCam = new THREE.Camera(); shPassScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), shPassMat));
function shHeights(list) { if (list) { for (const c of list) shHData[c] = Math.min(255, Math.round(occluderH(c) * 7)); }
  else for (let c = 0; c < NC; c++) shHData[c] = Math.min(255, Math.round(occluderH(c) * 7)); shHTex.needsUpdate = true; }
function gpuShadows() {   // направление и тон — от светила, каким оно сейчас стоит (в переходе — промежуточное)
  const t0 = performance.now(), c = LIGHT.cur; if (!c) return;
  const dx = c.pos.x - CX, dz = c.pos.z - CZ, dy = Math.max(1e-3, c.pos.y), l = Math.hypot(dx, dz) || 1;
  shPassMat.uniforms.uDir.value.set(dx / l, dz / l); shPassMat.uniforms.uTan.value = Math.max(Math.tan(4 * Math.PI / 180), dy / l);
  shPassMat.uniforms.uTint.value.copy(c.sky).multiplyScalar(0.025);
  const prev = renderer.getRenderTarget(); renderer.setRenderTarget(shRT); renderer.render(shPassScene, shPassCam); renderer.setRenderTarget(prev);
  SHG.ms = performance.now() - t0; }
if (SHG.ok) { shadowMat.map = shRT.texture; shadowMat.needsUpdate = true; }
function computeShadows(L) { if (!SHG.ok) return cpuShadows(L);
  shBroke.length = 0;
  const t0 = performance.now();
  shHeights();
  SHG.need = true;
  perf.shadow = performance.now() - t0; }
/* Ночью ломаются стены и постройки (решено автором 02.12.2026: «какой размер стены сломали, столько тень срезать»): пересчёт —
   только полоса за сломанной клеткой по ходу света: длина — сколько тянется тень от самой высокой стены, ширина ±4 клетки
   (сдвиг луча по второй оси). Выше по лучу ничего не меняется, дальше полосы тень от этой клетки не доходит. */
const shBroke = []; let shTexDirty = false;
function shadowRepair() { if (SHG.ok) { shHeights(shBroke); shBroke.length = 0; SHG.need = true; return; }
  if (!shBroke.length || !SH.L) { shBroke.length = 0; return; }
  const t0 = performance.now(), len = Math.ceil(14 / SH.drop) + 3;   // 14 — выше самой высокой постройки (вышка 13)
  for (const c of shBroke) SHH[c] = occluderH(c);
  const uOf = c => SH.xMajor ? c % GW : (c / GW) | 0;
  shBroke.sort((p, q) => SH.step * (uOf(q) - uOf(p)));   // ближние к светилу — первыми: полосы ниже по лучу берут уже свежие значения
  for (const c of shBroke) { const u0 = SH.xMajor ? c % GW : (c / GW) | 0, v0 = SH.xMajor ? (c / GW) | 0 : c % GW, UMAX = SH.xMajor ? GW : GH, VMAX = SH.xMajor ? GH : GW;
    for (let k = 0; k <= len; k++) { const u = u0 - SH.step * k; if (u < 0 || u >= UMAX) break; const vc = v0 - SH.t * k;
      for (let v = Math.floor(vc) - 4; v <= Math.ceil(vc) + 4; v++) { if (v < 0 || v >= VMAX) continue; SH.xMajor ? shCell(u, v) : shCell(v, u); } } }
  shBroke.length = 0; shTexDirty = true; perf.shRepair = performance.now() - t0; }

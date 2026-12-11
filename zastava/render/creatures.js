"use strict";
/* Твари: слои кубиков, текстура, воксельные модели вблизи. */

// Слой вокселей: один куб, у каждого экземпляра — место, размер и цвет. Один вызов отрисовки на слой.
const BOX = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0);
function patch(m, wind) { m.onBeforeCompile = sh => {
  sh.vertexShader = "attribute vec3 aPos;\nattribute vec3 aSize;\nattribute vec3 aCol;\nvarying vec3 vCol;\n" + sh.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\ntransformed = transformed * aSize + aPos;\nvCol = aCol;");
  sh.fragmentShader = "varying vec3 vCol;\n" + sh.fragmentShader.replace("vec4 diffuseColor = vec4( diffuse, opacity );", "vec4 diffuseColor = vec4( diffuse * vCol, opacity );");
  if (wind) { Object.assign(sh.uniforms, WINDU);   // трава: верх стебля клонится по ветру, низ стоит; на гребне волны стебли светлее
    sh.vertexShader = "uniform float uWind, uWTime;\nuniform vec2 uWDir;\n" + sh.vertexShader.replace("vCol = aCol;", `vCol = aCol;
  { vec2 wp = aPos.xz; float s = sin(dot(wp, uWDir) * 0.12 - uWTime * 2.2), ph = fract(sin(dot(floor(wp * 2.0), vec2(12.9898, 78.233))) * 43758.5453) * 6.283;
    float lean = uWind * (0.55 + 0.45 * s) + uWind * 0.3 * sin(uWTime * 5.0 + ph);
    transformed.xz += uWDir * lean * position.y * aSize.y * 0.38; vCol *= 1.0 + uWind * 0.35 * smoothstep(0.4, 1.0, s); }`); } };
  if (wind) m.customProgramCacheKey = () => "layer-wind";   // свой ключ: иначе программа слипнется с другими слоями (zastava-dark.js)
  return m; }
function layer(max, lit, wind) {
  const g = new THREE.InstancedBufferGeometry();
  g.setIndex(BOX.getIndex());
  g.setAttribute("position", BOX.getAttribute("position"));
  g.setAttribute("normal", BOX.getAttribute("normal"));
  const mk = () => { const a = new THREE.InstancedBufferAttribute(new Float32Array(max * 3), 3); a.setUsage(THREE.DynamicDrawUsage); return a; };
  const P = mk(), S = mk(), C = mk(); g.setAttribute("aPos", P); g.setAttribute("aSize", S); g.setAttribute("aCol", C); g.instanceCount = 0;
  const mesh = new THREE.Mesh(g, patch(lit ? new THREE.MeshLambertMaterial() : new THREE.MeshBasicMaterial(), wind));
  mesh.frustumCulled = false;
  scene.add(mesh);
  return { max, P: P.array, S: S.array, C: C.array, n: 0,
    put(x, y, z, sx, sy, sz, r, gg, b) { if (this.n >= max) return; const k = this.n++ * 3, p = this.P, s = this.S, c = this.C;
      p[k] = x; p[k + 1] = y; p[k + 2] = z; s[k] = sx; s[k + 1] = sy; s[k + 2] = sz; c[k] = r; c[k + 1] = gg; c[k + 2] = b; },
    flush() { g.instanceCount = this.n;
      for (const a of [P, S, C]) { a.clearUpdateRanges(); a.addUpdateRange(0, Math.max(3, this.n * 3)); a.needsUpdate = true; } } };
}
const MAXN = Math.max(...NIGHTS);
/* Твари — с текстурой (автор 03.12.2026: «для тварей текстуры»): кубик повёрнут мордой по ходу (aRot.x — угол), грани берут
   плитку атласа ./ui/tvari.webp (Codex, режет ../../Арты/Оборона — текстуры тварей): 4 × 2 — морда, бок, зад, спина; строка —
   мелкая и загонная (aRot.y). Цвет экземпляра (BODY, горение) умножается на узор плитки, делённый на её средний цвет (uMean):
   оттенок и толпа-масса прежние, узор поверх. Глаза в атласе — альфа 0,5: светятся сами. Одна текстура, одна выборка на пиксель;
   до загрузки атлас — белый пиксель, твари — прежние кубики. */
const TV = { tex: new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1), mean: [new THREE.Vector3(1, 1, 1), new THREE.Vector3(1, 1, 1)], ok: false };
TV.tex.needsUpdate = true;
function crLayer(max) {
  const g = new THREE.InstancedBufferGeometry();
  g.setIndex(BOX.getIndex());
  for (const k of ["position", "normal", "uv"]) g.setAttribute(k, BOX.getAttribute(k));
  const mk = n => { const a = new THREE.InstancedBufferAttribute(new Float32Array(max * n), n); a.setUsage(THREE.DynamicDrawUsage); return a; };
  const P = mk(3), S = mk(3), C = mk(3), R = mk(2);
  g.setAttribute("aPos", P);
  g.setAttribute("aSize", S);
  g.setAttribute("aCol", C);
  g.setAttribute("aRot", R);
  g.instanceCount = 0;
  const m = new THREE.MeshLambertMaterial(), U = { uTv: { value: TV.tex }, uMean: { value: TV.mean }, uLift: { value: 0 } };   // uLift — ночью тело чуть светится (TV_SEE, render/heat.js)
  m.onBeforeCompile = sh => { Object.assign(sh.uniforms, U);
    sh.vertexShader = "attribute vec3 aPos;\nattribute vec3 aSize;\nattribute vec3 aCol;\nattribute vec2 aRot;\nvarying vec3 vCol;\nvarying vec2 vTv;\nvarying float vKind;\n" + sh.vertexShader
      .replace("#include <beginnormal_vertex>", "vec3 objectNormal = vec3(cos(aRot.x) * normal.x - sin(aRot.x) * normal.z, normal.y, sin(aRot.x) * normal.x + cos(aRot.x) * normal.z);")
      .replace("#include <begin_vertex>", `vec3 q = position * aSize; float rc = cos(aRot.x), rs = sin(aRot.x);
  vec3 transformed = vec3(rc * q.x - rs * q.z, q.y, rs * q.x + rc * q.z) + aPos; vCol = aCol; vKind = aRot.y;
  float face = normal.x > 0.5 ? 0.0 : normal.x < -0.5 ? 2.0 : normal.y > 0.5 ? 3.0 : 1.0;   // +x — морда, −x — зад, верх — спина, бока и низ — бок
  vec2 fuv = normal.y > 0.5 ? uv.yx : uv; fuv = 0.125 + fuv * 0.75;                       // спина — гребнем вдоль хода; в ячейке 64 px плитка 48 и поля по 8
  vTv = (vec2(face, 1.0 - aRot.y) + fuv) / vec2(4.0, 2.0);`);
    sh.fragmentShader = "uniform sampler2D uTv;\nuniform vec3 uMean[2];\nuniform float uLift;\nvarying vec3 vCol;\nvarying vec2 vTv;\nvarying float vKind;\n" + sh.fragmentShader
      .replace("vec4 diffuseColor = vec4( diffuse, opacity );", `vec4 tvx = texture2D(uTv, vTv); float glow = clamp((1.0 - tvx.a) * 2.0, 0.0, 1.0);
  vec4 diffuseColor = vec4(vCol * tvx.rgb / (vKind > 0.5 ? uMean[1] : uMean[0]) * (1.0 - glow), 1.0);`)
      .replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\n  totalEmissiveRadiance += tvx.rgb * glow * 1.6 + (vCol * 2.0 + vec3(0.05, 0.02, 0.06)) * uLift;"); };
  const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; scene.add(mesh);
  return { max, U, P: P.array, S: S.array, C: C.array, R: R.array, n: 0,
    put(x, y, z, sx, sy, sz, r, gg, b, a, kind) { if (this.n >= max) return; const i = this.n++, k = i * 3, p = this.P, s = this.S, c = this.C;
      p[k] = x;
      p[k + 1] = y;
      p[k + 2] = z;
      s[k] = sx;
      s[k + 1] = sy;
      s[k + 2] = sz;
      c[k] = r;
      c[k + 1] = gg;
      c[k + 2] = b;
      this.R[i * 2] = a;
      this.R[i * 2 + 1] = kind; },
    flush() { g.instanceCount = this.n;
      for (const [a, w] of [[P, 3], [S, 3], [C, 3], [R, 2]]) { a.clearUpdateRanges();
        a.addUpdateRange(0, Math.max(w, this.n * w));
        a.needsUpdate = true; } } };
}
{ const im = new Image(); im.onload = () => {   // средний цвет каждой строки атласа (без глаз) — в линейном, как BODY
    const cv = document.createElement("canvas"); cv.width = im.width; cv.height = im.height; const cx = cv.getContext("2d"); cx.drawImage(im, 0, 0);
    const d = cx.getImageData(0, 0, im.width, im.height).data, W = im.width, H = im.height;
    for (let r = 0; r < 2; r++) { const sum = [0, 0, 0]; let cnt = 0;
      for (let y = r * H / 2; y < (r + 1) * H / 2; y++) for (let x = 0; x < W; x++) { const o = (y * W + x) * 4;
        if (d[o + 3] < 200) continue;
        for (let j = 0; j < 3; j++) sum[j] += s2l(d[o + j]);
        cnt++; }
      TV.mean[r].set(sum[0] / cnt, sum[1] / cnt, sum[2] / cnt); }
    const t = new THREE.Texture(im);
    t.colorSpace = THREE.SRGBColorSpace;
    t.magFilter = THREE.NearestFilter;
    t.minFilter = THREE.LinearMipmapLinearFilter;
    t.premultiplyAlpha = false;
    t.needsUpdate = true;
    TV.tex = t; CR.U.uTv.value = t; TV.ok = true; };
  im.src = "./ui/tvari.webp"; }
/* (07.12.2026: вблизи теперь гранёные — facetTvLayer ниже; воксельный слой не рисуется, оставлен для сравнения.)
   Воксельные твари (автор 03.12.2026: «сделать воксельными — сейчас прямоугольники»): модели ./vox-tvari.js — гончая и
   загонная, по два кадра шага. Слой на вид и кадр: экземпляр — место, поворот, оттенок (aCol / uRef — тот же оттенок BODY или
   горения, что у кубика). Вблизи центра кадра — модели, дальше и сверх лимита — кубики с текстурой (crLayer), издали — масса.
   Лимит моделей в кадре — VOX.max (сенсорный экран 1200, ПК 4000; ~500 треугольников модель); радиус VOX.r подстраивается
   каждый кадр, чтобы моделей было около лимита. */
const VOX = { max: matchMedia("(pointer: coarse)").matches ? 1200 : 4000, r: 60, d: 260, n: 0 };
function voxTvLayer(M, max, ref) {
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(M.pos, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(M.nor, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(M.col, 3));
  g.setAttribute("aGlow", new THREE.Float32BufferAttribute(M.glow, 1));
  g.setIndex(M.idx);
  const mk = n => { const a = new THREE.InstancedBufferAttribute(new Float32Array(max * n), n); a.setUsage(THREE.DynamicDrawUsage); return a; };
  const P = mk(3), C = mk(3), R = mk(1); g.setAttribute("aPos", P); g.setAttribute("aCol", C); g.setAttribute("aRot", R); g.instanceCount = 0;
  const m = new THREE.MeshLambertMaterial({ vertexColors: true });
  m.onBeforeCompile = sh => { sh.uniforms.uRef = { value: new THREE.Vector3(...ref) };
    sh.vertexShader = "attribute vec3 aPos;\nattribute vec3 aCol;\nattribute float aRot;\nattribute float aGlow;\nuniform vec3 uRef;\nvarying float vGlow;\n" + sh.vertexShader
      .replace("#include <beginnormal_vertex>", "vec3 objectNormal = vec3(cos(aRot) * normal.x - sin(aRot) * normal.z, normal.y, sin(aRot) * normal.x + cos(aRot) * normal.z);")
      .replace("#include <begin_vertex>", "float rc = cos(aRot), rs = sin(aRot);\n  vec3 transformed = vec3(rc * position.x - rs * position.z, position.y, rs * position.x + rc * position.z) + aPos; vGlow = aGlow;")
      .replace("#include <color_vertex>", "#include <color_vertex>\n  if (aGlow < 0.5) vColor.rgb = min(vColor.rgb * aCol / uRef, aCol * 2.5);   // горящая: кость не выбеливается");
    sh.fragmentShader = "varying float vGlow;\n" + sh.fragmentShader
      .replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\n  totalEmissiveRadiance += diffuseColor.rgb * vGlow * 0.9; diffuseColor.rgb *= 1.0 - vGlow;"); };
  const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; scene.add(mesh);
  return { max, n: 0, P: P.array, C: C.array, R: R.array,
    put(x, y, z, r, gg, b, a) { if (this.n >= this.max) return false;
      const i = this.n++, k = i * 3;
      this.P[k] = x;
      this.P[k + 1] = y;
      this.P[k + 2] = z;
      this.C[k] = r;
      this.C[k + 1] = gg;
      this.C[k + 2] = b;
      this.R[i] = a;
      return true; },
    flush() { g.instanceCount = this.n;
      for (const [a, w] of [[P, 3], [C, 3], [R, 1]]) { a.clearUpdateRanges();
        a.addUpdateRange(0, Math.max(w, this.n * w));
        a.needsUpdate = true; } } };
}
/* Гранёные твари (07.12.2026, как жители — ../vox-tvari.js, TVARI_F): слой на вид, кадров шага нет — лапы качает шейдер.
   Экземпляр: место, оттенок (как у вокселей: aCol / uRef), aRot = (поворот, наклон, размах шага, такт). Наклон — морда вверх
   (> 0) или вниз: тварь лезет на груду или стену, мёртвые в груде лежат кто как; тело поднимается, чтобы хвост не ушёл в землю.
   Размах — 0, если стоит или мёртвая. Такт копит render/draw.js по пройденному пути (автор 08.12.2026: «твари какие-то
   дёрганные» — лапы бежали с постоянной частотой и у стоящих); на каждом шаге тело плавно приподнимается. */
// bob — подъём тела на шаге (красная гончая стелется: 0)
function facetTvLayer(M, max, ref, hip, len, bob = 1) {
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(M.pos, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(M.col, 3));
  g.setAttribute("aGlow", new THREE.Float32BufferAttribute(M.glow, 1));
  g.setAttribute("aLimb", new THREE.Float32BufferAttribute(M.limb, 1));
  g.setIndex(M.idx);
  const mk = n => { const a = new THREE.InstancedBufferAttribute(new Float32Array(max * n), n); a.setUsage(THREE.DynamicDrawUsage); return a; };
  const P = mk(3), C = mk(3), R = mk(4); g.setAttribute("aPos", P); g.setAttribute("aCol", C); g.setAttribute("aRot", R); g.instanceCount = 0;
  const m = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
  m.onBeforeCompile = sh => { sh.uniforms.uRef = { value: new THREE.Vector3(...ref) };
    sh.vertexShader = "attribute vec3 aPos;\nattribute vec3 aCol;\nattribute vec4 aRot;\nattribute float aGlow;\nattribute float aLimb;\nuniform vec3 uRef;\nvarying float vGlow;\n" + sh.vertexShader
      .replace("#include <begin_vertex>", `vec3 q = position;
  // шаг: лапа сдвигается вперёд-назад тем сильнее, чем ниже бедра (сдвиг вместо поворота — без точки поворота у каждой лапы)
  if (aLimb > 0.5) { float side = (aLimb < 1.5 || aLimb > 3.5) ? 1.0 : -1.0;
    float s = sin(aRot.w) * side * aRot.z;
    q.x += (${hip.toFixed(3)} - q.y) * s * 0.45; }
  // на каждом шаге (дважды за такт) тело чуть приподнимается — плавно, без удара о землю
  q.y += (0.5 - 0.5 * cos(2.0 * aRot.w)) * aRot.z * ${(len * 0.08 * bob).toFixed(3)};
  // наклон вокруг поперечной оси, тело поднято на половину длины × sin наклона
  float pc = cos(aRot.y), ps = sin(aRot.y);
  q = vec3(q.x * pc - q.y * ps, q.x * ps + q.y * pc + abs(ps) * ${len.toFixed(3)}, q.z);
  float rc = cos(aRot.x), rs = sin(aRot.x);
  vec3 transformed = vec3(rc * q.x - rs * q.z, q.y, rs * q.x + rc * q.z) + aPos; vGlow = aGlow;`)
      .replace("#include <color_vertex>", "#include <color_vertex>\n  if (aGlow < 0.5) vColor.rgb = min(vColor.rgb * aCol / uRef, aCol * 2.5);");
    sh.fragmentShader = "varying float vGlow;\n" + sh.fragmentShader
      .replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\n  totalEmissiveRadiance += diffuseColor.rgb * vGlow * 0.9; diffuseColor.rgb *= 1.0 - vGlow;"); };
  m.customProgramCacheKey = () => "tvari-facet-" + hip + "-" + len + "-" + bob;
  const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; scene.add(mesh);
  return { max, n: 0, P: P.array, C: C.array, R: R.array,
    put(x, y, z, r, gg, b, a, pitch = 0, walk = 1, ph = 0) { if (this.n >= this.max) return false;
      const i = this.n++, k = i * 3, k4 = i * 4;
      this.P[k] = x;
      this.P[k + 1] = y;
      this.P[k + 2] = z;
      this.C[k] = r;
      this.C[k + 1] = gg;
      this.C[k + 2] = b;
      this.R[k4] = a;
      this.R[k4 + 1] = pitch;
      this.R[k4 + 2] = walk;
      this.R[k4 + 3] = ph;
      return true; },
    flush() { g.instanceCount = this.n;
      for (const [a, w] of [[P, 3], [C, 3], [R, 4]]) { a.clearUpdateRanges();
        a.addUpdateRange(0, Math.max(w, this.n * w));
        a.needsUpdate = true; } } };
}

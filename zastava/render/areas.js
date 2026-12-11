"use strict";
/* Граница нарисованного района (sim/areas.js): контуры и круги его построек — одно пятно с контуром, своим цветом. */

/* Шейдер — как у авто-районов (render/districts.js, distMat): гладкое объединение фигур, заливка и контур; фигуры здесь —
   многоугольники (контуры, что обвёл палец; расстояние со знаком до многоугольника) и круги построек района. Днём —
   заливка и контур, ночью — бледный контур; второй слой — контур поверх леса и построек. Пока палец ведёт — контур уже
   замкнут: видно, что попадёт в район. */
const AR_V = AREA.vmax, AR_P = AREA.polys, AR_C = 32;
const areaUni = () => ({ uV: { value: Array.from({ length: AR_V }, () => new THREE.Vector2()) }, uPs: { value: new Int32Array(AR_P) }, uPl: { value: new Int32Array(AR_P) },
  uNP: { value: 0 }, uC: { value: Array.from({ length: AR_C }, () => new THREE.Vector3()) }, uNC: { value: 0 }, uA: { value: 1 } });
const areaMat = (col, U, top) => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: !top, uniforms: U,
  vertexShader: "varying vec2 vW; void main() { vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xz; gl_Position = projectionMatrix * viewMatrix * w; }",
  fragmentShader: `uniform vec2 uV[${AR_V}]; uniform int uPs[${AR_P}]; uniform int uPl[${AR_P}]; uniform int uNP; uniform vec3 uC[${AR_C}]; uniform int uNC; uniform float uA; varying vec2 vW;
    float sm(float a, float b) { float h = clamp(0.5 + 0.5 * (b - a) / 4.0, 0.0, 1.0); return mix(b, a, h) - 4.0 * h * (1.0 - h); }
    void main() { float f = 1e5;
      for (int k = 0; k < ${AR_P}; k++) { if (k >= uNP) break; int s = uPs[k], n = uPl[k];
        vec2 v0 = uV[s]; float d = dot(vW - v0, vW - v0), sg = 1.0;
        for (int i = 0; i < ${AR_V}; i++) { if (i >= n) break; int j = i == 0 ? n - 1 : i - 1; vec2 vi = uV[s + i], vj = uV[s + j];
          vec2 e = vj - vi, w = vW - vi, b = w - e * clamp(dot(w, e) / max(dot(e, e), 1e-6), 0.0, 1.0); d = min(d, dot(b, b));
          bvec3 c = bvec3(vW.y >= vi.y, vW.y < vj.y, e.x * w.y > e.y * w.x); if (all(c) || all(not(c))) sg = -sg; }
        f = sm(f, sg * sqrt(d)); }
      for (int i = 0; i < ${AR_C}; i++) { if (i >= uNC) break; f = sm(f, length(vW - uC[i].xy) - uC[i].z); }
      float edge = 1.0 - smoothstep(0.35, 1.1, abs(f + 0.5)), fill = f < 0.0 ? ${top ? "0.0" : "0.14"} : 0.0;
      // контур — пунктиром «по колышкам», как размеченная граница
      float dash = ${top ? "1.0" : "0.75 + 0.25 * step(0.5, fract((vW.x + vW.y) * 0.35))"};
      float a = max(edge * dash * ${top ? "0.45" : "0.9"}, fill * uA); if (a < 0.01) discard;
      gl_FragColor = vec4(${col.map(v => v.toFixed(2)).join(",")}, a * (uA < 1.0 ? 0.6 : 1.0)); }` });
const areaMeshes = new Map();   // район → меш
// контур для шейдера — не больше AREA.pts точек (пока палец ведёт, точек больше)
const arThin = P => P.length <= AREA.pts ? P : Array.from({ length: AREA.pts }, (_, i) => P[Math.floor(i * P.length / AREA.pts)]);
function areaDraw() { const seen = new Set(), day = phase === "day";
  if (run) for (const a of areas()) { const ps = (a.ps || []).filter(P => P.length >= 2).slice(0, AR_P).map(arThin), cs = areaCircles(a).slice(0, AR_C);
    if (!ps.length && !cs.length) continue; seen.add(a);
    let m = areaMeshes.get(a);
    if (m && m.userData.t !== a.t) { areaDrop(a, m); m = null; }   // сменили специальность — другой цвет
    if (!m) { const U = areaUni(), col = AREA_T[a.t].col, geo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
      m = new THREE.Mesh(geo, areaMat(col, U, false)); m.renderOrder = 2; m.frustumCulled = false; m.userData.t = a.t; scene.add(m);
      const t = new THREE.Mesh(geo, areaMat(col, U, true)); t.renderOrder = 40; t.frustumCulled = false; m.add(t); areaMeshes.set(a, m); }
    const U = m.material.uniforms; let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9, s = 0;
    const box = (x, z, r) => { x0 = Math.min(x0, x - r); x1 = Math.max(x1, x + r); z0 = Math.min(z0, z - r); z1 = Math.max(z1, z + r); };
    ps.forEach((P, k) => { U.uPs.value[k] = s; U.uPl.value[k] = P.length; for (const [x, z] of P) { U.uV.value[s++].set(x, z); box(x, z, 0); } });
    U.uNP.value = ps.length;
    cs.forEach(([x, z, r], i) => { U.uC.value[i].set(x, z, r); box(x, z, r); }); U.uNC.value = cs.length; U.uA.value = day ? 1 : 0.35;
    m.position.set((x0 + x1) / 2, 0.62, (z0 + z1) / 2); m.scale.set(x1 - x0 + 12, 1, z1 - z0 + 12); m.visible = true; }
  for (const [a, m] of areaMeshes) if (!seen.has(a)) areaDrop(a, m); }
function areaDrop(a, m) { scene.remove(m); m.geometry.dispose(); m.material.dispose(); for (const t of m.children) t.material.dispose(); areaMeshes.delete(a); }
/* авто-район жилой или военный (render/districts.js), все постройки которого — в нарисованном районе того же типа: его контур
   не рисуют — граница одна (сессия районов 09.12.2026: автор 08.12 просил убрать двойную границу) */
const areaHidesDist = d => (d.g === "city" || d.g === "mil") && areas().some(a => a.t === d.g && (a.ps || []).length && d.bs.every(b => b.gone || areaMembers(a).includes(b)));
/* значок типа в середине района — днём (main.js, prodSpots) */
// жилой и военный, в чьих домах уже стоит значок авто-района (жители, щит стражи), — своего значка не ставят
const areaSpots = () => phase !== "day" ? [] : areas().filter(a => (a.ps || []).some(P => P.length > 2) && !districts().some(d => d.g === a.t && distBig(d) && areaHidesDist(d))).map((a, i) => { const [x, z] = areaMid(a);
  return { id: "ar" + i + a.t, x, z, y: 4, icon: ICON[AREA_T[a.t].icon], off: false, dist: true }; });

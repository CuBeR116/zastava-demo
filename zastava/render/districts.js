"use strict";
/* Граница района на земле: залитое пятно с контуром по объединению зон (как круг под отрядами, lib/zastava-squads.js). */

/* Автор 08.12.2026: «под районом — общая граница, как зона у отрядов». Одна плоскость на район, рамка — по нему; в шейдере —
   гладкий минимум расстояний до фигур района: круги рубки (лесопилки, каменоломни), круги вокруг домов (жилой район),
   скруглённые участки (ферма). Большая ферма — общее поле бороздами и ограда по краю: выглядит одной фермой.
   Видно днём; ночью — только контур, бледнее. Числа — ПРЕДЛОЖЕНО. */
const DIST_SH = 48;
const DIST_LOOK = {
  saw: { col: [0.55, 0.85, 0.35], k: 6, fill: 0.08, w: 1.0 },
  quarry: { col: [0.78, 0.8, 0.9], k: 6, fill: 0.09, w: 1.0 },
  // район рудников — круг выработки, рыжий, как руда (08.12.2026)
  mine: { col: [0.86, 0.56, 0.32], k: 6, fill: 0.09, w: 1.0 },
  // большая ферма — изгородь настоящая, генератором загона (penFence), здесь только поле бороздами
  farm: { col: [0.86, 0.68, 0.3], k: 0.5, fill: 0.55, w: 0.9, furrow: 1, noEdge: 1 },
  // большая ферма хмеля и большой виноградник — то же поле бороздами, зелёное и винное (08.12.2026)
  hops: { col: [0.5, 0.66, 0.3], k: 0.5, fill: 0.55, w: 0.9, furrow: 1, noEdge: 1 },
  vine: { col: [0.5, 0.42, 0.36], k: 0.5, fill: 0.55, w: 0.9, furrow: 1, noEdge: 1 },
  herb: { col: [0.56, 0.74, 0.46], k: 0.5, fill: 0.55, w: 0.9, furrow: 1, noEdge: 1 },
  /* большой скотный двор — общий выгон травой; изгородь — настоящая, генератором загона (penFence), здесь без контура;
     угодья охотников — круги, как у лесопилок */
  pasture: { col: [0.5, 0.74, 0.32], k: 0.5, fill: 0.4, w: 0.9, noEdge: 1 },
  hunt: { col: [0.8, 0.56, 0.34], k: 6, fill: 0.07, w: 1.0 },
  city: { col: [0.98, 0.62, 0.42], k: 4, fill: 0.12, w: 0.8 },
  // военный район — красным, как флаги отрядов
  mil: { col: [0.9, 0.34, 0.3], k: 4, fill: 0.1, w: 0.8 } };
/* top — контур поверх крон и построек (без заливки, бледнее): граница видна и в чаще; uniforms — общие с земляным */
const distUni = () => ({ uS: { value: Array.from({ length: DIST_SH }, () => new THREE.Vector4()) }, uR: { value: new Float32Array(DIST_SH) }, uN: { value: 0 }, uA: { value: 1 } });
const distMat = (look, U, top) => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: !top,
  uniforms: U,
  vertexShader: "varying vec2 vW; void main() { vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xz; gl_Position = projectionMatrix * viewMatrix * w; }",
  fragmentShader: `uniform vec4 uS[${DIST_SH}]; uniform float uR[${DIST_SH}]; uniform int uN; uniform float uA; varying vec2 vW;
    void main() { float f = 1e5;
      for (int i = 0; i < ${DIST_SH}; i++) { if (i >= uN) break;
        vec2 q = abs(vW - uS[i].xy) - uS[i].zw; float d = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - uR[i];
        float h = clamp(0.5 + 0.5 * (d - f) / ${look.k.toFixed(1)}, 0.0, 1.0); f = mix(d, f, h) - ${look.k.toFixed(1)} * h * (1.0 - h); }
      float edge = ${look.noEdge ? "0.0" : `1.0 - smoothstep(${(look.w * 0.3).toFixed(2)}, ${look.w.toFixed(2)}, abs(f + 0.5))`};
      float fill = f < 0.0 ? ${top ? "0.0" : look.fill.toFixed(2)} : 0.0;
      vec3 col = vec3(${look.col.map(v => v.toFixed(2)).join(",")});
      ${look.furrow ? `if (f < 0.0) { float s = 0.5 + 0.5 * sin(vW.x * 1.6); col = mix(col * 0.72, col, s); }` : ""}
      ${look.fence ? `// ограда — тёмным деревом по краю
      col = mix(col, vec3(0.36, 0.24, 0.13), edge);` : ""}
      float a = max(edge * ${top ? "0.4" : "0.85"}, fill * uA); if (a < 0.01) discard;
      gl_FragColor = vec4(col, a * (uA < 1.0 ? 0.6 : 1.0)); }` });
const distMeshes = new Map();   // ключ района → меш
function distShapes(d) { const out = [];
  for (const b of d.bs) { if (b.gone) continue; const cx = b.x0 + b.size / 2, cz = b.z0 + b.size / 2;
    if (d.g === "saw" || ROCK_G[d.g] || d.g === "hunt") out.push([cx, cz, 0, 0, reachOfKind(d.g)]);
    else if (CROPS[d.g] || d.g === "pasture") out.push([cx, cz, b.size / 2, b.size / 2, DISTR.farmGap / 2]);
    else out.push([cx, cz, 0, 0, cityR(b)]); }
  return out.slice(0, DIST_SH); }
function distDraw(real) { const seen = new Set(), day = phase === "day"; penDraw(real || 0);
  if (run) for (const d of districts()) { const look = DIST_LOOK[d.g]; if (!look) continue;
    // одиночная ферма и одиночный дом — без границы; лесопилка и каменоломня — круг рубки и одна
    if ((CROPS[d.g] || d.g === "city" || d.g === "mil" || d.g === "pasture" || d.g === "hunt") && !distBig(d)) continue;
    // жилой и военный целиком в нарисованном районе — его граница одна, своей не рисуем (автор 08.12.2026: «двойную границу уберём»; render/areas.js)
    if (areaHidesDist(d)) continue;
    const sh = distShapes(d); if (!sh.length) continue;
    const key = d.g + ":" + d.key; seen.add(key);
    let m = distMeshes.get(key);
    if (!m) { const U = distUni(), geo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
      m = new THREE.Mesh(geo, distMat(look, U, false)); m.renderOrder = 2; m.frustumCulled = false; scene.add(m);
      // ферма — ограда видна и так; лесопилкам, каменоломням и жилому району — контур поверх
      if (!CROPS[d.g] && d.g !== "pasture") { const t = new THREE.Mesh(geo, distMat(look, U, true)); t.renderOrder = 40; t.frustumCulled = false; m.add(t); }
      distMeshes.set(key, m); }
    const U = m.material.uniforms; let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
    sh.forEach(([x, z, hx, hz, r], i) => { U.uS.value[i].set(x, z, hx, hz); U.uR.value[i] = r;
      x0 = Math.min(x0, x - hx - r); x1 = Math.max(x1, x + hx + r); z0 = Math.min(z0, z - hz - r); z1 = Math.max(z1, z + hz + r); });
    U.uN.value = sh.length; U.uA.value = day ? 1 : 0.35;
    const pad = look.k + 2; m.position.set((x0 + x1) / 2, 0.6, (z0 + z1) / 2); m.scale.set(x1 - x0 + 2 * pad, 1, z1 - z0 + 2 * pad); m.visible = true; }
  for (const [key, m] of distMeshes) if (!seen.has(key)) { scene.remove(m); m.geometry.dispose(); m.material.dispose(); for (const t of m.children) t.material.dispose(); distMeshes.delete(key); } }

/* ===================== ЗАГОН СКОТНОГО ДВОРА =====================
   Автор 08.12.2026: «динамический генератор, который зоны с пастбищами сам перестроит и объединит; животные в загоне двигались».
   - Генератор загона: у большого скотного двора (sim/districts.js) модели дворов — без своей изгороди (pasture(lv, { fence: false })),
     общая изгородь — столбы и две жерди по краю объединения участков (каждый расширен на farmGap/2, как заливка выгона).
     Пересобирается сама, когда двор поставили, снесли, перенесли или улучшили (подпись — места и уровни). Где край
     загона уходит в лес, скалу, стену или чужую постройку — изгороди нет.
   - Стадо: у каждого целого двора — свои овцы и коровы (I — 5 и 2, со II — 6 и 3, как было в модели), ходят по загону: к
     случайной точке, постоят, дальше. Загон одиночного двора — его участок ниже хлева; у большого — весь общий загон,
     кроме полос хлевов и стогов. Модели дворов — без запечённых животных (pasture(lv, { beasts: false })). */
const PEN = { step: 0.625, post: 2, wait: [1, 5], v: { sheep: 0.7, cow: 0.5 }, herd: [[5, 2], [6, 3], [6, 3]], barn: 8.2 };
const PEN_VOX = {};
// модель двора: без запечённых животных; в большом дворе — и без своей изгороди
function voxPastureOf(b) { const lv = bLv(b), big = distBig(distOf(b)), k = "pasture" + lv + (big ? "o" : "");
  return PEN_VOX[k] || (PEN_VOX[k] = voxPasture(lv, { fence: !big, beasts: false })); }
// большая ферма: участок без своей изгороди и фонарей
// ферма хмеля и виноградник — та же модель с другой культурой (vox-houses.js, farm(lv, { crop }))
function voxFarmOpen(b) { const k = b.kind + bLv(b) + "o"; return PEN_VOX[k] || (PEN_VOX[k] = voxFarm(bLv(b), { fence: false, crop: CROPS[b.kind] })); }
const penPad = () => DISTR.farmGap / 2;
/* Соседние загоны (автор 08.12.2026: «объединил ферму мяса и пшеницы — забор странно задвоился»): полосы шириной pad за участками
   у соседей перекрываются. Полоса, где сходятся два больших загона, отходит тому, чей первый участок построен раньше: у
   него там изгородь-перегородка, у позднего — ни изгороди, ни пшеницы, ни скота. Одиночные ферма и двор держат полосу pad
   вокруг себя — к ним общая изгородь не подходит (у них своя). blk — участки, чьи полосы заняты. */
const penBlk = (blk, x, z) => blk.some(o => penSdf(o, x, z, penPad()) < 0.2);
const PEN_BLK = new Map();   // ключ большого загона → blk
// расстояние до края участка двора, расширенного на pad (скруглённый прямоугольник; < 0 — внутри)
const penSdf = (o, x, z, pad) => { const qx = Math.abs(x - bCx(o)) - o.size / 2, qz = Math.abs(z - bCz(o)) - o.size / 2;
  return Math.hypot(Math.max(qx, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qz), 0) - pad; };
/* точка по краю участка o (расширенного на pad) на длине s: [x, z, касательная x, z] — стороны и скруглённые углы по кругу */
function penEdgeAt(o, s, pad) { const h = o.size / 2, cx = bCx(o), cz = bCz(o), L = 2 * h, A = Math.PI / 2 * pad;
  const seg = [[cx - h, cz - h - pad, 1, 0], null, [cx + h + pad, cz - h, 0, 1], null, [cx + h, cz + h + pad, -1, 0], null, [cx - h - pad, cz + h, 0, -1], null];
  const arcs = [[cx + h, cz - h, -Math.PI / 2], [cx + h, cz + h, 0], [cx - h, cz + h, Math.PI / 2], [cx - h, cz - h, Math.PI]];
  for (let i = 0; i < 4; i++) { if (s <= L) { const [x, z, tx, tz] = seg[i * 2]; return [x + tx * s, z + tz * s, tx, tz]; } s -= L;
    if (s <= A) { const [ax, az, a0] = arcs[i], a = a0 + s / pad; return [ax + Math.cos(a) * pad, az + Math.sin(a) * pad, -Math.sin(a), Math.cos(a)]; } s -= A; }
  return [cx - h, cz - h - pad, 1, 0]; }
/* изгородь загона: [столбы, жерди] — точки по краю объединения; где край внутри соседнего участка или клетка занята — пропуск */
function penFence(ms, blk) { const pad = penPad(), ids = new Set(ms.map(o => BLDS.indexOf(o) + 1)), posts = [], rails = [];
  for (const o of ms) { const per = 4 * o.size + 2 * Math.PI * pad;
    for (let s = 0, i = 0; s < per; s += PEN.step, i++) { const [x, z, tx, tz] = penEdgeAt(o, s, pad);
      if (ms.some(q => q !== o && penSdf(q, x, z, pad) < 0.2) || penBlk(blk, x, z)) continue;
      const c = (z | 0) * GW + (x | 0);
      if (!PASS[c] || FOR[c] || (BID[c] && !ids.has(BID[c])) || (PALHP[c] > 0 && !BID[c])) continue;
      if (i % PEN.post === 0) posts.push([x, z]);
      rails.push([x, z, Math.atan2(-tz, tx)]); } }
  return [posts, rails]; }
// цвета — из палитры моделей (vox-houses.js PAL: 7 — тёмное дерево столбов, 8 — жерди)
const penMat = { post: new THREE.MeshLambertMaterial({ color: 0x463228 }), rail: new THREE.MeshLambertMaterial({ color: 0x644834 }) };
const penGeo = { post: new THREE.BoxGeometry(0.25, 1.25, 0.25).translate(0, 0.625, 0), rail: new THREE.BoxGeometry(PEN.step + 0.06, 0.2, 0.14) };
const penFences = new Map();   // ключ большого двора → { sig, grp }
const penM4 = new THREE.Matrix4(), penQ = new THREE.Quaternion(), penP = new THREE.Vector3(), penS = new THREE.Vector3(1, 1, 1), penUp = new THREE.Vector3(0, 1, 0);
/* общее поле большой фермы: клетки внутри общей изгороди, но вне участков — пшеница рядами вдоль z, как поле в модели фермы
   (на клетку — ряд 0,75 и борозда 0,25; высота кусками по 2 клетки); на занятых клетках (лес, скала, стена, постройка) — не растёт */
function penWheat(ms, blk) { const pad = penPad(), out = []; let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
  for (const o of ms) { x0 = Math.min(x0, o.x0 - pad); x1 = Math.max(x1, o.x0 + o.size + pad); z0 = Math.min(z0, o.z0 - pad); z1 = Math.max(z1, o.z0 + o.size + pad); }
  for (let z = Math.floor(z0); z < z1; z++) for (let x = Math.floor(x0); x < x1; x++) { const px = x + 0.5, pz = z + 0.5;
    if (!ms.some(o => penSdf(o, px, pz, pad) < -0.8) || ms.some(o => px > o.x0 - 0.3 && px < o.x0 + o.size + 0.3 && pz > o.z0 - 0.3 && pz < o.z0 + o.size + 0.3)) continue;
    const c = z * GW + x; if (!PASS[c] || FOR[c] || BID[c] || PALHP[c] > 0 || penBlk(blk, px, pz)) continue;
    out.push([x + 0.375, pz, 0.75 + Math.floor(hash01(x, z >> 1) * 3) * 0.25, hash01(x, (z >> 1) + 7) < 0.3]); }
  return out; }
const hash01 = (a, b) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };
/* колосья — цвета палитры модели фермы: стебли 33 в тени у земли, колос 32 сверху (как пшеница поля); оттенок куска — множителем */
const WHEAT_COL = [new THREE.Color(1, 1, 1), new THREE.Color(0.86, 0.86, 0.86)];
// поле между участками у хмеля и винограда — те же ряды, перекрашенные в зелёный и винный
const CROP_TINT = { hops: [0.5, 0.86, 0.42], grape: [0.5, 0.52, 0.42], herbs: [0.6, 0.9, 0.56] };
function penBuildFence(ms, blk) { const [posts, rails] = penFence(ms, blk), grp = new THREE.Group();
  if (CROPS[ms[0].kind]) { const W = penWheat(ms, blk), tint = CROP_TINT[CROPS[ms[0].kind]], tc = new THREE.Color(); if (W.length) { const M = new THREE.InstancedMesh(PEN_WHEAT, penBeastMat, W.length);
    W.forEach(([x, z, h, light], i) => { penP.set(x, 0, z); penQ.identity(); penS.set(1, h, 1); penM4.compose(penP, penQ, penS); M.setMatrixAt(i, penM4);
      M.setColorAt(i, tint ? tc.setRGB(tint[0], tint[1], tint[2]).multiplyScalar(light ? 0.86 : 1) : WHEAT_COL[light ? 1 : 0]); });
    penS.set(1, 1, 1); M.frustumCulled = false; grp.add(M); } }
  const P = new THREE.InstancedMesh(penGeo.post, penMat.post, Math.max(1, posts.length));
  posts.forEach(([x, z], i) => { penP.set(x, 0, z); penQ.identity(); penM4.compose(penP, penQ, penS); P.setMatrixAt(i, penM4); }); P.count = posts.length;
  const R = new THREE.InstancedMesh(penGeo.rail, penMat.rail, Math.max(1, rails.length * 2)); let n = 0;
  for (const [x, z, a] of rails) for (const y of [0.55, 1.05]) { penP.set(x, y, z); penQ.setFromAxisAngle(penUp, a); penM4.compose(penP, penQ, penS); R.setMatrixAt(n++, penM4); }
  R.count = n; for (const m of [P, R]) { m.frustumCulled = false; grp.add(m); } scene.add(grp); return grp; }
/* --- стадо: фигурки из брусков (в вокселях модели: VOXS на воксель), тело вдоль +x --- */
function penBeastGeo(parts) { const pos = [], nor = [], col = [], idx = [];
  for (const [x0, y0, z0, x1, y1, z1, hex] of parts) { const g = new THREE.BoxGeometry((x1 - x0) * VOXS, (y1 - y0) * VOXS, (z1 - z0) * VOXS).translate((x0 + x1) / 2 * VOXS, (y0 + y1) / 2 * VOXS, (z0 + z1) / 2 * VOXS);
    const c = new THREE.Color(hex), b = pos.length / 3, P = g.getAttribute("position"), N = g.getAttribute("normal");
    for (let i = 0; i < P.count; i++) { pos.push(P.getX(i), P.getY(i), P.getZ(i)); nor.push(N.getX(i), N.getY(i), N.getZ(i)); col.push(c.r, c.g, c.b); }
    for (const i of g.getIndex().array) idx.push(b + i); g.dispose(); }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); return g; }
// овца: шерсть, тёмная морда и ноги; корова: бурая с пятнами, светлые рога — по модели двора (vox-houses.js pasture)
const PEN_BEAST = {
  sheep: penBeastGeo([[-2.5, 1, -1.5, 2.5, 4, 1.5, 0xecd8ac], [-1.5, 3.6, -1, 1, 4.4, 1, 0xd8c49a], [2.5, 2, -1, 4.5, 4, 1, 0x463228],
    [-2.2, 0, -1.3, -1.4, 1, -0.5, 0x463228], [1.4, 0, -1.3, 2.2, 1, -0.5, 0x463228], [-2.2, 0, 0.5, -1.4, 1, 1.3, 0x463228], [1.4, 0, 0.5, 2.2, 1, 1.3, 0x463228]]),
  cow: penBeastGeo([[-4, 2, -2, 4, 6, 2, 0x967860], [-2, 5.2, -2.05, 1, 6.05, 0.5, 0xecd8ac], [0.5, 2.5, 0.8, 2.5, 4.5, 2.05, 0xecd8ac], [4, 3, -1, 7, 6, 1, 0x86684e],
    [5, 6, -1, 5.8, 6.8, -0.4, 0xecd8ac], [5, 6, 0.4, 5.8, 6.8, 1, 0xecd8ac],
    [-3.6, 0, -1.7, -2.8, 2, -0.9, 0x463228], [2.8, 0, -1.7, 3.6, 2, -0.9, 0x463228], [-3.6, 0, 0.9, -2.8, 2, 1.7, 0x463228], [2.8, 0, 0.9, 3.6, 2, 1.7, 0x463228]]) };
const penBeastMat = new THREE.MeshLambertMaterial({ vertexColors: true });
// ряд пшеницы на клетку: 3 × 4 вокселя, высота 4 (масштаб по y — высота куска)
const PEN_WHEAT = penBeastGeo([[-1.5, 0, -2, 1.5, 1.6, 2, 0x6e5628], [-1.5, 1.6, -2, 1.5, 3.2, 2, 0xb0924a], [-1.5, 3.2, -2, 1.5, 4, 2, 0xd6b65c]]);
const PEN_MAX = { sheep: 600, cow: 300 }, penMesh = {};
for (const k of ["sheep", "cow"]) { const m = new THREE.InstancedMesh(PEN_BEAST[k], penBeastMat, PEN_MAX[k]); m.count = 0; m.frustumCulled = false; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); scene.add(m); penMesh[k] = m; }
const HERD = new Map();   // двор → [{ k, x, z, tx, tz, a, wait }]
// дворы загона: весь большой двор или один
const penOf = b => { const d = distOf(b); return d && distBig(d) ? d.bs.filter(o => !o.gone && o.kind === "pasture") : [b]; };
/* можно ли животному стоять здесь: внутри изгороди, не в полосе хлева и стогов (верх участка) и не в колодце (III уровень:
   воксели 50–58 × 43–51 модели — клетки 12,5–14,5 × 10,7–12,8) */
const penWell = (o, x, z) => bLv(o) === 3 && x > o.x0 + 12 && x < o.x0 + 15 && z > o.z0 + 10.3 && z < o.z0 + 13.2;
function inPen(ms, x, z, blk) { if (blk && penBlk(blk, x, z)) return false; if (ms.length === 1) { const o = ms[0]; return x > o.x0 + 1 && x < o.x0 + o.size - 1 && z > o.z0 + PEN.barn && z < o.z0 + o.size - 0.9 && !penWell(o, x, z); }
  let ok = false; for (const o of ms) { if (x > o.x0 - 0.5 && x < o.x0 + o.size + 0.5 && z > o.z0 - 0.5 && z < o.z0 + PEN.barn) return false; if (penWell(o, x, z)) return false; if (penSdf(o, x, z, penPad()) < -0.9) ok = true; }
  return ok; }
function penPick(ms, blk) { let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; const p = penPad();
  for (const o of ms) { x0 = Math.min(x0, o.x0 - p); x1 = Math.max(x1, o.x0 + o.size + p); z0 = Math.min(z0, o.z0 - p); z1 = Math.max(z1, o.z0 + o.size + p); }
  for (let t = 0; t < 30; t++) { const x = x0 + Math.random() * (x1 - x0), z = z0 + Math.random() * (z1 - z0); if (inPen(ms, x, z, blk)) return [x, z]; }
  return null; }
function penDraw(real) { const n = { sheep: 0, cow: 0 }, seen = new Set();
  // изгородь больших дворов — пересборка по подписи (места и уровни)
  const fseen = new Set();
  /* большой скотный двор и большая ферма — по порядку постройки (полоса на стыке — раннему); подпись — места и уровни всех
     ферм и дворов и число построек: сдвинули соседа — перестраиваются все */
  const pens = run ? districts().filter(d => (d.g === "pasture" || CROPS[d.g]) && distBig(d)).map(d => ({ d, ms: d.bs.filter(o => !o.gone), ord: BLDS.indexOf(d.bs[0]) })).sort((a, c) => a.ord - c.ord) : [];
  const singles = run ? BLDS.filter(o => !o.gone && (CROPS[o.kind] || o.kind === "pasture") && !distBig(distOf(o))) : [];
  // в подписи — и вид: сменили культуру — загоны и поля пересобираются
  const sig = BLDS.filter(o => !o.gone && (CROPS[o.kind] || o.kind === "pasture")).map(o => o.kind + o.x0 + "," + o.z0 + "," + bLv(o)).join(";") + "|" + BLDS.length;
  pens.forEach((p, i) => { const blk = [...pens.slice(0, i).flatMap(q => q.ms), ...singles]; PEN_BLK.set(p.d.key, blk);
    fseen.add(p.d.key); let f = penFences.get(p.d.key);
    if (f && f.sig !== sig) { scene.remove(f.grp); f.grp.traverse(q => { if (q.isInstancedMesh) q.dispose(); }); f = null; }
    if (!f) penFences.set(p.d.key, f = { sig, grp: penBuildFence(p.ms, blk) }); });
  for (const [k, f] of penFences) if (!fseen.has(k)) { scene.remove(f.grp); f.grp.traverse(q => { if (q.isInstancedMesh) q.dispose(); }); penFences.delete(k); }
  if (run) for (const b of BLDS) { if (b.gone || b.kind !== "pasture") continue; seen.add(b);
    // перенос — стадо прячется, разбитый двор — скота нет
    if ((grab && grab.b === b) || !bWorks(b)) continue;
    const ms = penOf(b), want = PEN.herd[bLv(b) - 1], blk = ms.length > 1 ? PEN_BLK.get(distOf(b).key) || [] : null; let h = HERD.get(b);
    if (!h || h.sig !== ms.map(o => o.x0 + "," + o.z0).join(";") + "|" + bLv(b)) { h = []; h.sig = ms.map(o => o.x0 + "," + o.z0).join(";") + "|" + bLv(b); HERD.set(b, h);
      want.forEach((cnt, i) => { for (let j = 0; j < cnt; j++) { const p = penPick([b], blk) || penPick(ms, blk); if (p) h.push({ k: i ? "cow" : "sheep", x: p[0], z: p[1], tx: p[0], tz: p[1], a: Math.random() * 6.28, wait: Math.random() * 3 }); } }); }
    for (const q of h) { if (n[q.k] >= PEN_MAX[q.k]) continue;
      const dx = q.tx - q.x, dz = q.tz - q.z, l = Math.hypot(dx, dz); let mv = false;
      if (q.wait > 0) q.wait -= real;
      else if (l < 0.15) { q.wait = PEN.wait[0] + Math.random() * (PEN.wait[1] - PEN.wait[0]); const p = penPick(ms, blk); if (p) { q.tx = p[0]; q.tz = p[1]; } }
      else { const s = Math.min(l, PEN.v[q.k] * real), nx = q.x + dx / l * s, nz = q.z + dz / l * s;
        if (inPen(ms, nx, nz, blk)) { q.x = nx; q.z = nz; mv = true; } else { const p = penPick(ms, blk); if (p) { q.tx = p[0]; q.tz = p[1]; } }
        // поворот к цели — плавно
        let da = Math.atan2(-dz, dx) - q.a; da -= Math.round(da / (2 * Math.PI)) * 2 * Math.PI; q.a += da * Math.min(1, real * 4); }
      const bob = mv ? Math.abs(Math.sin(performance.now() / 120 + q.x)) * 0.06 : 0;
      penP.set(q.x, bob, q.z); penQ.setFromAxisAngle(penUp, q.a); penM4.compose(penP, penQ, penS); penMesh[q.k].setMatrixAt(n[q.k]++, penM4); } }
  for (const b of HERD.keys()) if (!seen.has(b)) HERD.delete(b);
  for (const k in penMesh) { penMesh[k].count = n[k]; penMesh[k].instanceMatrix.needsUpdate = true; } }


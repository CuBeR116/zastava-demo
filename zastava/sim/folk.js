"use strict";
/* Жители ходят (автор 06.12.2026, по Songs of Syx: «будто поселенцы бегают туда-сюда, работа, дом»).
   Только видимая жизнь: числа жителей, работников и еды — прежние (sim/people.js), фигурки их лишь показывают.
   - кто где: у жителя дом (дома по порядку, кому не хватило мест — крепость) и работа — постройка, куда его взял
     staffAll (солдат не рисуем: их показывают отряды); без работы — гуляет между домом и площадью у крепости;
   - день по часам игры: утром из дома на работу (с 6 до 7:30 — у каждого своё время), днём изредка бегут с поручением
     к крепости и обратно (с мешком), вечером (с 18:30) — домой; ночью все по домам, на поле никого;
   - пути — по земле обоза (сквозь свои ворота, мимо стен, леса и скал), A*; путь запоминается до перемен стройки
     (cartVer — меняется в computeCart);
   - фигурка — миниатюра с гранями (../vox-folk.js; вариант 1 автора: «красиво и лаконично, но чтобы телефоны не умирали»;
     кубики вышли «как Стив из Майнкрафта» — заменены): мужчина и женщина, ~100 треугольников, рост ≈ 3,2 клетки; рубаха — цвет ремесла; шаг (ноги и руки) считает видеокарта; все жители одной
     моделью — одна отрисовка; под ногами — пятно; камера высоко — вместо фигурки кубик. Числа — ПРЕДЛОЖЕНО. */
const FOLK = { cap: 150, walk: 9, list: [], sig: "", t: 0, paths: new Map(), ver: -1 };
const FOLK_COL = { saw: [92, 112, 62], quarry: [120, 116, 110], farm: [196, 168, 92], hunt: [70, 96, 58], pasture: [150, 120, 84],
  canteen: [226, 220, 204], idle: [96, 110, 140] };
const FL = layer(FOLK.cap, true);   // издали — кубик вместо фигурки
const FOLK_FAR = 380;                  // выше этой высоты камеры — кубики

/* Фигурки: одна InstancedMesh на модель. Вершины: aShirt — рубаха (берёт цвет жителя), aLimb — часть (шаг качает ноги и
   руки вокруг бедра и плеча); у жителя aWalk = (такт, размах): стоит — размах 0. */
const FOLK_T = { value: 0 };
const folkMat = new THREE.MeshLambertMaterial({ vertexColors: true });
folkMat.onBeforeCompile = sh => {
  sh.uniforms.uFolkT = FOLK_T;
  sh.vertexShader = "attribute float aShirt; attribute float aLimb; attribute vec2 aWalk; uniform float uFolkT;\n" + sh.vertexShader
    .replace("#include <begin_vertex>", `#include <begin_vertex>
    if (aLimb > 0.5) {
      float arm = aLimb > 2.5 ? 1.0 : 0.0, left = (aLimb < 1.5 || (aLimb > 2.5 && aLimb < 3.5)) ? 1.0 : -1.0;
      float a = sin(uFolkT * 9.0 + aWalk.x) * aWalk.y * left * (arm > 0.5 ? -0.7 : 1.0);
      float py = arm > 0.5 ? ${FOLK_PIV.shoulder.toFixed(3)} : ${FOLK_PIV.hip.toFixed(3)};
      float yy = transformed.y - py, zz = transformed.z;
      transformed.y = py + yy * cos(a) - zz * sin(a); transformed.z = yy * sin(a) + zz * cos(a);
    }`)
    .replace("#include <color_vertex>", `vColor = vec3(1.0); vColor *= color;
    #ifdef USE_INSTANCING_COLOR
      vColor *= mix(vec3(1.0), instanceColor.xyz, aShirt);
    #endif`);
};
folkMat.customProgramCacheKey = () => "folk";
const FOLK_M = (() => { const M = folkModels(), mk = m => {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(m.pos, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(m.nor, 3));
    g.setAttribute("color", new THREE.Float32BufferAttribute(m.col, 3)); g.setAttribute("aShirt", new THREE.Float32BufferAttribute(m.shirt, 1));
    g.setAttribute("aLimb", new THREE.Float32BufferAttribute(m.limb, 1)); g.setIndex(m.idx);
    const walk = new THREE.InstancedBufferAttribute(new Float32Array(FOLK.cap * 2), 2); walk.setUsage(THREE.DynamicDrawUsage); g.setAttribute("aWalk", walk);
    const mesh = new THREE.InstancedMesh(g, folkMat, FOLK.cap); mesh.count = 0; mesh.frustumCulled = false;
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); mesh.setColorAt(0, new THREE.Color(1, 1, 1)); scene.add(mesh);
    return { mesh, walk, n: 0 }; };
  return { man: mk(M.man), woman: mk(M.woman), tris: M.man.tris };
})();
/* пятно под ногами — плоский круг, полупрозрачный */
const FOLK_SH = (() => { const m = new THREE.InstancedMesh(new THREE.CircleGeometry(0.85, 10).rotateX(-Math.PI / 2),
  new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.28, depthWrite: false }), FOLK.cap);
  m.count = 0; m.frustumCulled = false; m.renderOrder = 2; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); scene.add(m); return m; })();
const folkMtx = new THREE.Matrix4(), folkQ = new THREE.Quaternion(), folkUp = new THREE.Vector3(0, 1, 0), folkPos = new THREE.Vector3(), folkOne = new THREE.Vector3(1, 1, 1), folkCol = new THREE.Color();

/* ---------- кто где живёт и работает ---------- */
function folkRoster() {
  const pop = Math.min(FOLK.cap, run.pop || 0), homes = [], jobs = [];
  for (const b of BLDS) if (b.kind === "house" && !b.gone && bWorks(b)) for (let i = 0; i < Math.round(bedsOf(b)); i++) homes.push(b);
  for (const b of BLDS) if (!b.gone && !SUP[b.kind].men && WORK[b.kind]) for (let i = 0; i < (b.staff || 0); i++) jobs.push(b);
  const old = FOLK.list, out = [];
  for (let i = 0; i < pop; i++) {
    const home = homes[i] || "keep", job = jobs[i] || null, o = old[i];
    out.push(o && o.home === home && o.job === job ? o : { i, home, job, at: "home", path: null, p: 0, sack: false,
      start: 6 + hash(i, 1, 91) * 1.5, end: 18.5 + hash(i, 2, 91) * 1.2, every: 1.6 + hash(i, 3, 91) * 2, phase: hash(i, 4, 91) });
  }
  FOLK.list = out;
}

/* ---------- двери и пути ---------- */
const folkCenter = w => w === "keep" ? [CX + 0.5, CZ + 0.5] : [w.x0 + w.size / 2, w.z0 + w.size / 2];
function folkDoor(w, toward) {   // клетка у стены, ближайшая к цели
  const cells = w === "keep" ? aroundKeep(cartOk) : besideOf(w, cartOk);
  let best = -1, bd = Infinity;
  for (const c of cells) { const d = (c % GW - toward[0]) ** 2 + (((c / GW) | 0) - toward[1]) ** 2; if (d < bd) { bd = d; best = c; } }
  return best;
}
/* A* по земле обоза: 8 соседей, вкось — не срезая угол; дальше lim раскрытий — пути нет */
function folkPath(a, b, lim = 40000) {
  if (a < 0 || b < 0) return null;
  const key = a * NC + b; if (FOLK.paths.has(key)) return FOLK.paths.get(key);
  const bx = b % GW, bz = (b / GW) | 0, h = c => { const dx = Math.abs(c % GW - bx), dz = Math.abs(((c / GW) | 0) - bz); return 10 * (dx + dz) - 6 * Math.min(dx, dz); };
  const g = new Map([[a, 0]]), from = new Map(), heap = [[h(a), a]];
  const push = e => { heap.push(e); let i = heap.length - 1; while (i) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } };
  const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let i = 0;
    for (;;) { const l = 2 * i + 1, r = l + 1; let m = i; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (r < heap.length && heap[r][0] < heap[m][0]) m = r; if (m === i) break; [heap[m], heap[i]] = [heap[i], heap[m]]; i = m; } }
    return top; };
  let found = false;
  for (let n = 0; heap.length && n < lim; n++) {
    const [, c] = pop(); if (c === b) { found = true; break; }
    const gc = g.get(c);
    for (let k = 0; k < 8; k++) {
      const t = c + NBZ[k] * GW + NBX[k]; if (!cartOk(t) || BID[t]) continue;
      if (k > 3 && (!cartOk(c + NBX[k]) || !cartOk(c + NBZ[k] * GW))) continue;
      const ng = gc + NBW[k]; if (ng >= (g.get(t) ?? Infinity)) continue;
      g.set(t, ng); from.set(t, c); push([ng + h(t), t]);
    }
  }
  let path = null;
  if (found) { path = [b]; for (let c = b; c !== a; ) { c = from.get(c); path.push(c); } path.reverse(); }
  FOLK.paths.set(key, path);
  return path;
}

/* ---------- где житель должен быть в час h ---------- */
function folkWant(w, h) {
  if (h < w.start || h >= w.end) return "home";
  if (!w.job) return Math.floor(h / 2.5 + w.phase * 3) % 2 ? "keep" : "home";   // без работы — гуляет к площади и обратно
  const k = (h - w.start) / w.every + w.phase; return k % 1 < 0.22 && h > w.start + 1 ? "keep" : "job";   // поручение — к крепости
}
const folkPlace = (w, where) => where === "home" ? w.home : where === "job" ? w.job : "keep";

/* ---------- шаг и отрисовка (из кадра) ---------- */
function folkTick(real) {
  FL.n = 0; FOLK_M.man.n = FOLK_M.woman.n = 0; let shN = 0;
  if (!run || phase !== "day") { if (FOLK.list.length) for (const w of FOLK.list) { w.at = "home"; w.path = null; } folkFlush(0); return; }
  if (FOLK.ver !== cartVer) { FOLK.ver = cartVer; FOLK.paths.clear(); }   // стройка поменялась — пути заново
  const sig = `${run.pop}|${BLDS.length}|${BLDS.reduce((a, b) => a + (b.staff || 0) + (b.gone ? 100 : 0), 0)}`;
  if (sig !== FOLK.sig) { FOLK.sig = sig; folkRoster(); }
  const h = DAY_T0 + dayHour(), go = paused ? 0 : real * speed * FOLK.walk, time = performance.now() / 1000;
  const far = dist * Math.sin(pitch) > FOLK_FAR;
  if (!paused && !reduce) FOLK_T.value = time;
  let budget = 6;   // новых путей за кадр — не больше (A* — доли мс, но жителей может прибыть много сразу)
  for (const w of FOLK.list) {
    const want = folkWant(w, h);
    if (!w.path && want !== w.at && budget > 0) {   // пора идти
      const A = folkPlace(w, w.at), B = folkPlace(w, want);
      if (!A || !B) { w.at = want; continue; }
      budget--;
      const pa = folkDoor(A, folkCenter(B)), pb = folkDoor(B, folkCenter(A)), path = folkPath(pa, pb);
      if (!path || path.length < 2) { w.at = want; continue; }   // дойти нельзя — считаем, что уже там
      w.path = path; w.p = 0; w.to = want; w.sack = want === "keep" && !!w.job || (w.at === "keep" && !!w.job);
    }
    if (!w.path) continue;
    w.p += go;
    if (w.p >= w.path.length - 1) { w.at = w.to; w.path = null; continue; }
    const i = Math.floor(w.p), f = w.p - i, c0 = w.path[i], c1 = w.path[i + 1];
    let x = c0 % GW + (c1 % GW - c0 % GW) * f + 0.5, z = ((c0 / GW) | 0) + (((c1 / GW) | 0) - ((c0 / GW) | 0)) * f + 0.5;
    const col = FOLK_COL[w.job ? w.job.kind : "idle"] || FOLK_COL.idle;
    const dx = (c1 % GW) - (c0 % GW), dz = ((c1 / GW) | 0) - ((c0 / GW) | 0);
    const side = (hash(w.i, 5, 91) - 0.5) * 1.6 / (Math.hypot(dx, dz) || 1);   // у каждого своя сторона дороги — не след в след
    x += -dz * side; z += dx * side;
    if (x < VIEW.x0 || x > VIEW.x1 || z < VIEW.z0 || z > VIEW.z1) continue;   // за кадром не рисуем
    if (far) { FL.put(x, 0, z, 1.2, 3.2, 1.2, ...L3(col[0], col[1], col[2])); continue; }   // издали — кубик
    const M = hash(w.i, 6, 91) < 0.45 ? FOLK_M.woman : FOLK_M.man, k = M.n++;
    folkPos.set(x, 0, z); folkQ.setFromAxisAngle(folkUp, Math.atan2(dx, dz)); folkMtx.compose(folkPos, folkQ, folkOne);
    M.mesh.setMatrixAt(k, folkMtx); folkCol.setRGB(...L3(col[0], col[1], col[2])); M.mesh.setColorAt(k, folkCol);
    M.walk.array[k * 2] = w.i * 1.7; M.walk.array[k * 2 + 1] = paused ? 0 : 0.55;
    folkPos.y = 0.06; folkMtx.compose(folkPos, folkQ, folkOne); FOLK_SH.setMatrixAt(shN++, folkMtx);
    if (w.sack) { const l = Math.hypot(dx, dz) || 1; FL.put(x - dx / l * 0.55, 1.5, z - dz / l * 0.55, 0.6, 0.7, 0.45, ...L3(150, 118, 76)); }   // мешок за спиной
  }
  folkFlush(shN);
}
function folkFlush(shN) {
  for (const M of [FOLK_M.man, FOLK_M.woman]) { M.mesh.count = M.n; M.mesh.instanceMatrix.needsUpdate = true;
    if (M.mesh.instanceColor) M.mesh.instanceColor.needsUpdate = true; M.walk.needsUpdate = true; }
  FOLK_SH.count = shN; FOLK_SH.instanceMatrix.needsUpdate = true;
  FL.flush();
}

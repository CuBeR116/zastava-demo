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
  canteen: [226, 220, 204], idle: [96, 110, 140],
  // цепочки (08.12.2026): хмелевод, виноградарь, пивовар, винодел
  hops: [110, 140, 70], vine: [112, 84, 120], brewery: [200, 150, 70], winery: [128, 50, 62],
  herb: [120, 170, 110], mine: [96, 92, 100], coaler: [58, 54, 52], tar: [70, 52, 40], tannery: [150, 104, 62],
  // плотник (09.12.2026): рыжая рубаха — ПРЕДЛОЖЕНО
  carp: [176, 92, 48] };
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
      // стучит молотком (aWalk.y < 0, sim/crews.js): ноги стоят, правая рука медленно вверх и быстро вниз — удар в конце такта, левая придерживает
      if (aWalk.y < 0.0) { float s = fract(uFolkT * ${CREW_HIT.rate.toFixed(3)} + aWalk.x), u = s < 0.7 ? s / 0.7 : 1.0 - (s - 0.7) / 0.3;
        a = aLimb > 3.5 ? -0.9 - 1.5 * u * u * (3.0 - 2.0 * u) : arm > 0.5 ? -0.7 : 0.0; }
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
  return { man: mk(M.man), woman: mk(M.woman), tris: M.man.tris, mk };
})();
/* Предмет профессии — свой меш тех же частей (../vox-folk.js, folkProps): рисуется поверх фигурки с тем же местом и шагом
   (09.12.2026). Какой у кого — FOLK_PROF по месту работы; бригады строителей — молоток и фартук. ПРЕДЛОЖЕНО, ждёт слова автора. */
const FOLK_P = (() => { const P = folkProps(), out = {};
  for (const k in P) { P[k].shirt = P[k].shirt || []; out[k] = FOLK_M.mk(P[k]); }
  return out; })();
const FOLK_PROF = { carp: "carp", saw: "axe", quarry: "pick", mine: "pick", farm: "hat", hops: "hat", vine: "hat", herb: "hat" };
let folkShN = 0;
/* одна фигурка: место, поворот, цвет рубахи, такт и размах шага (меньше нуля — стучит молотком), предмет профессии */
function folkDraw(x, z, ang, col, ph, amp, prof, woman) { const M = woman ? FOLK_M.woman : FOLK_M.man; if (M.n >= FOLK.cap) return;
  const k = M.n++;
  folkPos.set(x, 0, z); folkQ.setFromAxisAngle(folkUp, ang); folkMtx.compose(folkPos, folkQ, folkOne);
  M.mesh.setMatrixAt(k, folkMtx); folkCol.setRGB(...L3(col[0], col[1], col[2])); M.mesh.setColorAt(k, folkCol);
  M.walk.array[k * 2] = ph; M.walk.array[k * 2 + 1] = amp;
  const P = prof && FOLK_P[prof];
  if (P && P.n < FOLK.cap) { const j = P.n++; P.mesh.setMatrixAt(j, folkMtx); P.walk.array[j * 2] = ph; P.walk.array[j * 2 + 1] = amp; }
  folkPos.y = 0.06; folkMtx.compose(folkPos, folkQ, folkOne); if (folkShN < FOLK.cap) FOLK_SH.setMatrixAt(folkShN++, folkMtx); }
/* пятно под ногами — плоский круг, полупрозрачный */
const FOLK_SH = (() => { const m = new THREE.InstancedMesh(new THREE.CircleGeometry(0.85, 10).rotateX(-Math.PI / 2),
  new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.28, depthWrite: false }), FOLK.cap);
  m.count = 0; m.frustumCulled = false; m.renderOrder = 2; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); scene.add(m); return m; })();
const folkMtx = new THREE.Matrix4(), folkQ = new THREE.Quaternion(), folkUp = new THREE.Vector3(0, 1, 0), folkPos = new THREE.Vector3(), folkOne = new THREE.Vector3(1, 1, 1), folkCol = new THREE.Color();

/* ---------- кто где живёт и работает ----------
   Селятся у работы (автор 09.12.2026, «А и Б»): работник — в ближний к своей работе дом со свободным местом, кто без работы —
   в оставшиеся места по порядку; так у лесопилок складываются дома лесорубов, у ферм — фермеров. Ремесло дома — у кого из жильцов
   больше (FOLK_TRADE); облик двора меняется утром (b.fProf, folkTick), чтобы не мигал. Только картинка: места и налог считает
   sim/people.js и sim/coins.js по-прежнему. */
const FOLK_TRADE = { saw: "wood", coaler: "wood", quarry: "mine", mine: "mine", farm: "farm", hops: "farm", vine: "farm", herb: "farm", pasture: "farm",
  carp: "carp", hunt: "hunt", tannery: "hunt" };
const bCtr = b => [b.x0 + b.size / 2, b.z0 + b.size / 2];
function folkRoster() {
  const pop = Math.min(FOLK.cap, run.pop || 0), houses = BLDS.filter(b => b.kind === "house" && !b.gone && bWorks(b)), jobs = [];
  const free = houses.map(b => Math.round(bedsOf(b))), hc = houses.map(bCtr);
  for (const b of BLDS) if (!b.gone && !SUP[b.kind].men && WORK[b.kind]) for (let i = 0; i < (b.staff || 0); i++) jobs.push(b);
  // работнику — ближний к работе дом со свободным местом
  const nearHome = j => { const [jx, jz] = bCtr(j); let best = -1, bd = Infinity;
    for (let k = 0; k < houses.length; k++) { if (!free[k]) continue; const d = (hc[k][0] - jx) ** 2 + (hc[k][1] - jz) ** 2; if (d < bd) { bd = d; best = k; } }
    if (best < 0) return "keep"; free[best]--; return houses[best]; };
  const pairs = [];
  for (let i = 0; i < pop; i++) { const job = jobs[i] || null; pairs.push([job ? nearHome(job) : null, job]); }
  let hk = 0;
  for (const p of pairs) if (!p[0]) { while (hk < houses.length && !free[hk]) hk++; if (hk < houses.length) { free[hk]--; p[0] = houses[hk]; } else p[0] = "keep"; }
  // рынок — у дома ближний (поручения и гулянье — туда, а не к крепости)
  const mkts = BLDS.filter(b => b.kind === "market" && !b.gone && bWorks(b));
  const mktOf = h => { if (!mkts.length) return null; const [x, z] = h === "keep" ? [CX, CZ] : bCtr(h); let best = null, bd = Infinity;
    for (const m of mkts) { const [mx, mz] = bCtr(m), d = (mx - x) ** 2 + (mz - z) ** 2; if (d < bd) { bd = d; best = m; } } return best; };
  const old = FOLK.list, out = [], tally = new Map();
  for (const h of houses) { h.fN = 0; tally.set(h, {}); }
  for (let i = 0; i < pop; i++) {
    const [home, job] = pairs[i], o = old[i];
    if (home !== "keep") { home.fN++; const t = job && FOLK_TRADE[job.kind]; if (t) { const m = tally.get(home); m[t] = (m[t] || 0) + 1; } }
    const w = o && o.home === home && o.job === job ? o : { i, home, job, at: "home", path: null, p: 0, sack: false,
      start: 6 + hash(i, 1, 91) * 1.5, end: 18.5 + hash(i, 2, 91) * 1.2, every: 1.6 + hash(i, 3, 91) * 2, phase: hash(i, 4, 91) };
    w.mkt = mktOf(home); out.push(w);
  }
  // ремесло дома: у кого больше; первое — сразу, дальше — утром (folkTick)
  for (const h of houses) { const m = tally.get(h); let best = "", bn = 0; for (const t in m) if (m[t] > bn) { bn = m[t]; best = t; }
    h.fProfNow = best; if (h.fProf === undefined) h.fProf = best; }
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
// поручения и гулянье — на рынок, если он есть (площадь, 09.12.2026), иначе к крепости
const folkPlace = (w, where) => where === "home" ? w.home : where === "job" ? w.job : w.mkt && !w.mkt.gone ? w.mkt : "keep";

/* ---------- шаг и отрисовка (из кадра) ---------- */
function folkTick(real) {
  FL.n = 0; FOLK_M.man.n = FOLK_M.woman.n = 0; folkShN = 0;
  for (const k in FOLK_P) FOLK_P[k].n = 0;
  // бригады строителей — и днём, и ночью, пока стройка идёт (sim/crews.js)
  if (!run || phase !== "day") { if (FOLK.list.length) for (const w of FOLK.list) { w.at = "home"; w.path = null; } crewMenTick(real); animalsTick(real); folkFlush(); return; }
  if (FOLK.ver !== cartVer) { FOLK.ver = cartVer; FOLK.paths.clear(); }   // стройка поменялась — пути заново
  const sig = `${run.pop}|${BLDS.length}|${BLDS.reduce((a, b) => a + (b.staff || 0) + (b.gone ? 100 : 0), 0)}`;
  if (sig !== FOLK.sig) { FOLK.sig = sig; folkRoster(); }
  // утро нового дня — дворы домов по ремеслу жильцов (облик, render/buildings.js)
  if (FOLK.day !== run.night) { FOLK.day = run.night; for (const b of BLDS) if (b.kind === "house" && b.fProfNow !== undefined) b.fProf = b.fProfNow; }
  const h = DAY_T0 + dayHour(), go = paused ? 0 : real * speed * FOLK.walk, time = performance.now() / 1000;
  // город рядом для троп — раз в секунду (sim/paths.js)
  pathTick(real);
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
    // плотник ушёл с бригадой на стройку — его рисует бригада (crewMenTick)
    if (w.job && w.job.kind === "carp" && crewOut(w.job)) continue;
    w.p += go;
    if (w.p >= w.path.length - 1) { w.at = w.to; w.path = null; continue; }
    const i = Math.floor(w.p), f = w.p - i, c0 = w.path[i], c1 = w.path[i + 1];
    let x = c0 % GW + (c1 % GW - c0 % GW) * f + 0.5, z = ((c0 / GW) | 0) + (((c1 / GW) | 0) - ((c0 / GW) | 0)) * f + 0.5;
    const col = FOLK_COL[w.job ? w.job.kind : "idle"] || FOLK_COL.idle;
    const dx = (c1 % GW) - (c0 % GW), dz = ((c1 / GW) | 0) - ((c0 / GW) | 0);
    const side = (hash(w.i, 5, 91) - 0.5) * 1.6 / (Math.hypot(dx, dz) || 1);   // у каждого своя сторона дороги — не след в след
    x += -dz * side; z += dx * side;
    // шаги — в тропы (sim/paths.js)
    if (go > 0) pathWalk(w, x, z, dx, dz);
    if (x < VIEW.x0 || x > VIEW.x1 || z < VIEW.z0 || z > VIEW.z1) continue;   // за кадром не рисуем
    if (far) { FL.put(x, 0, z, 1.2, 3.2, 1.2, ...L3(col[0], col[1], col[2])); continue; }   // издали — кубик
    folkDraw(x, z, Math.atan2(dx, dz), col, w.i * 1.7, paused ? 0 : 0.55, FOLK_PROF[w.job ? w.job.kind : ""], hash(w.i, 6, 91) < 0.45);
    if (w.sack) { const l = Math.hypot(dx, dz) || 1; FL.put(x - dx / l * 0.55, 1.5, z - dz / l * 0.55, 0.6, 0.7, 0.45, ...L3(150, 118, 76)); }   // мешок за спиной
  }
  crewMenTick(real);
  // живность: куры, собака, кошка
  animalsTick(real);
  folkFlush();
}
function folkFlush() {
  for (const M of [FOLK_M.man, FOLK_M.woman, ...Object.values(FOLK_P)]) { M.mesh.count = M.n; M.mesh.instanceMatrix.needsUpdate = true;
    if (M.mesh.instanceColor) M.mesh.instanceColor.needsUpdate = true; M.walk.needsUpdate = true; }
  FOLK_SH.count = folkShN; FOLK_SH.instanceMatrix.needsUpdate = true;
  FL.flush();
}

/* ---------- живность (09.12.2026, «все варианты»: город оживает) ----------
   Куры — у фермерских домов (ремесло двора farm), по ANIM.hens на двор: бродят в палисаднике и клюют; днём. Собака — у крепости,
   бегает вокруг; днём. Кошка — на коньке крыши жилого дома, ходит по нему; и ночью. Только картинка, кубиками одного слоя.
   Числа — ПРЕДЛОЖЕНО. */
const ANIM = { hens: 3, cap: 240 }, AN = layer(ANIM.cap, true), ANL = { list: [], sig: "" };
function animTarget(a) { if (a.k === "hen") { const b = a.b; a.tx = b.x0 + 1.2 + Math.random() * (b.size - 2.4); a.tz = b.z0 + 5.4 + Math.random() * 1.1; }
  else if (a.k === "dog") { const r = KEEP.r + 4 + Math.random() * 8, t = Math.random() * 6.283; a.tx = CX + 0.5 + Math.cos(t) * r; a.tz = CZ + 0.5 + Math.sin(t) * r; }
  else { const b = a.b; a.tx = b.x0 + 1.5 + Math.random() * (b.size - 3); a.tz = a.z; }
  a.wait = 0.6 + Math.random() * (a.k === "cat" ? 6 : 2.5); }
function animalsTick(real) { AN.n = 0; if (!run) { AN.flush(); return; }
  const day = phase === "day", farms = [], homes = [];
  for (const b of BLDS) if (b.kind === "house" && !b.gone && bWorks(b)) { if (b.fProf === "farm") farms.push(b); if (b.fN > 0) homes.push(b); }
  const sig = farms.map(b => b.x0 + "," + b.z0).join(";") + "|" + (homes[0] ? homes[0].x0 + "," + homes[0].z0 : "");
  if (sig !== ANL.sig) { ANL.sig = sig; ANL.list = [];
    for (const b of farms) for (let i = 0; i < ANIM.hens; i++) { const a = { k: "hen", b, x: b.x0 + 2 + i * 2, z: b.z0 + 6 }; animTarget(a); ANL.list.push(a); }
    ANL.list.push({ k: "dog", x: CX + KEEP.r + 6, z: CZ + 2, tx: CX + KEEP.r + 6, tz: CZ + 2, wait: 1 });
    // конёк — вдоль x на середине глубины дома (dwelling: z 4…21 вокселя), высота по ступени
    if (homes.length) { const b = homes[(hash(homes.length, 2, 71) * homes.length) | 0]; ANL.list.push({ k: "cat", b, x: b.x0 + 4, z: b.z0 + 3.1, tx: b.x0 + 4, tz: b.z0 + 3.1, y: (bLv(b) >= 3 ? 26 : 19) * VOXS, wait: 2 }); } }
  const go = paused ? 0 : real * speed, far = dist * Math.sin(pitch) > FOLK_FAR, T = FOLK_T.value;
  for (const a of ANL.list) { if (a.k !== "cat" && !day) continue;
    if (a.b && a.b.gone) continue;
    const sp = a.k === "dog" ? 3 : a.k === "hen" ? 0.9 : 0.5, dx = a.tx - a.x, dz = a.tz - a.z, l = Math.hypot(dx, dz);
    let moving = false;
    if (go > 0) { if ((a.wait -= go) <= 0) { if (l < 0.1) animTarget(a); else { const s = Math.min(l, sp * go); a.x += dx / l * s; a.z += dz / l * s; moving = true; } } }
    if (a.x < VIEW.x0 || a.x > VIEW.x1 || a.z < VIEW.z0 || a.z > VIEW.z1 || far) continue;
    const ax = Math.abs(dx) > Math.abs(dz), ux = l > 0.01 ? dx / l : 0, uz = l > 0.01 ? dz / l : 1;
    if (a.k === "hen") { const peck = !moving && Math.sin(T * 7 + a.x * 3) > 0.6 ? 0.12 : 0;
      AN.put(a.x, 0, a.z, 0.42, 0.36, 0.42, ...L3(232, 226, 210));
      AN.put(a.x + ux * 0.26, 0.3 - peck, a.z + uz * 0.26, 0.2, 0.2, 0.2, ...L3(232, 226, 210));
      AN.put(a.x + ux * 0.26, 0.5 - peck, a.z + uz * 0.26, 0.08, 0.1, 0.12, ...L3(200, 40, 36)); }
    else if (a.k === "dog") { const bob = moving ? Math.abs(Math.sin(T * 12)) * 0.08 : 0;
      AN.put(a.x, 0.28 + bob, a.z, ax ? 1 : 0.5, 0.45, ax ? 0.5 : 1, ...L3(122, 84, 52));
      AN.put(a.x + (ax ? Math.sign(dx) * 0.6 : 0), 0.55 + bob, a.z + (ax ? 0 : Math.sign(dz || 1) * 0.6), 0.42, 0.4, 0.42, ...L3(106, 72, 44));
      for (const [ox, oz] of [[-0.3, -0.18], [0.3, -0.18], [-0.3, 0.18], [0.3, 0.18]]) AN.put(a.x + (ax ? ox : oz), 0, a.z + (ax ? oz : ox), 0.14, 0.3 + bob, 0.14, ...L3(92, 62, 40)); }
    else { AN.put(a.x, a.y, a.z, 0.6, 0.32, 0.3, ...L3(196, 120, 60)); AN.put(a.x + (dx >= 0 ? 0.32 : -0.32), a.y + 0.2, a.z, 0.26, 0.26, 0.26, ...L3(196, 120, 60));
      AN.put(a.x + (dx >= 0 ? -0.36 : 0.36), a.y + 0.25, a.z, 0.08, 0.4, 0.08, ...L3(176, 104, 50)); } }
  AN.flush(); }

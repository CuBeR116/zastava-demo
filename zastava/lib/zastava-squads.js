/* Отряды гарнизонов на поле (автор 04.12.2026: «защитники могут через ворота выйти навстречу врагам?» — выбраны варианты
   «флаг» и «сами»: «если игрок не указал, сами вокруг гуляют; а если поставил флаг — там собираются; флаг — перетаскиванием»).

   Выходят бойцы ближнего боя: ополченцы караульни, щитоносцы, копейщики (MELEE). Лучники и маги стреляют из зданий.
   Отряд — одна точка на поле (sq.x, sq.z), бойцы стоят вокруг неё кругом; сколько их видно — столько живых (menOf).
   Бой считает страница (guards): удар, укус тварей и щит — от точки отряда, а не от здания.

   Без флага отряд гуляет вокруг своего здания (PATROL клеток) и идёт на тварь, если она ближе ALARM клеток к зданию.
   С флагом — стоит у флага и идёт на тварь в LEASH клетках от флага. Путь — по земле: через свои ворота можно, сквозь
   стену и постройки — нет (поиск в ширину в окне вокруг пути, клетки — как у тварей, лес проходим). Тварь не достать
   (за стеной без ворот) — отряд её не ждёт и выбирает другую. Числа — ПРЕДЛОЖЕНО. */

import { soldierModels, FOLK_PIV } from "../../vox-folk.js";   // солдаты-миниатюры (06.12.2026)

export const MELEE = new Set(["hut", "shield", "spear"]);
const V = 12, PATROL = 25, ALARM = 60, LEASH = 30, FLAG_R = 75, BOX = 470;   // скорость, клеток в секунду (2,4 м/с); радиусы — в клетках (5 на метр)
/* BOX — полуокно поиска пути: было 170 (путь не длиннее ~68 м), и до логова дальше ~60 м от казармы отряд не доходил вовсе
   (06.12.2026); логова лежат до ~140 м от крепости — окно 470 даёт 188 м. Длинный путь — один раз на поход (до флага),
   у логова (EXPO_NEAR) — короткие пути к тварям. */
const EXPO_NEAR = 60;
const FLAG_COL = { hut: 0xb8a07a, shield: 0xa8262a, spear: 0x3f7a34 };

export function initSquads(G) {
  const { THREE, scene, GW, GH, PASS, PALHP, PALT, BID } = G;
  /* свои ворота — проход, но только на тварь, к флагу и домой; гуляют — по свою сторону стены (gates = false) */
  const walk = (c, gates = true) => c >= 0 && c < GW * GH && PASS[c] && (!(PALHP[c] > 0) || (gates && PALT[c] === 1));
  const cx = b => b.x0 + b.size / 2, cz = b => b.z0 + b.size / 2;

  /* дом отряда — клетка у стены здания: ближняя к флагу, без флага — к крепости */
  function homeOf(b) { const key = b.x0 + "," + b.z0 + "," + (b.flag ? b.flag.join(",") : "");
    if (b.sq && b.sq.hk === key) return b.sq.home;
    const to = b.flag || G.center; let best = null, bd = 1e9;
    for (let k = -1; k <= b.size; k++) for (const [x, z] of [[b.x0 + k, b.z0 - 1], [b.x0 + k, b.z0 + b.size], [b.x0 - 1, b.z0 + k], [b.x0 + b.size, b.z0 + k]]) {
      if (x < 1 || z < 1 || x >= GW - 1 || z >= GH - 1 || !walk(z * GW + x)) continue;
      const d = (x - to[0]) ** 2 + (z - to[1]) ** 2;
      if (d < bd) { bd = d; best = [x + 0.5, z + 0.5]; } }
    if (!best) best = [cx(b), b.z0 + b.size + 0.5];
    if (b.sq) b.sq.hk = key; return best; }

  /* поиск пути в ширину (8 соседей, углы не срезаем) в окне вокруг начала и цели; путь — центры клеток от начала к цели */
  let prev = new Int32Array(1), seen = new Uint32Array(1), stamp = 0, Q = new Int32Array(1);   // растут по самому большому окну
  function pathTo(x0, z0, x1, z1, gates = true) { const sx = x0 | 0, sz = z0 | 0, tx = x1 | 0, tz = z1 | 0;
    const half = Math.min(BOX, Math.max(Math.abs(tx - sx), Math.abs(tz - sz)) / 2 + 30), mx = (sx + tx) / 2, mz = (sz + tz) / 2;
    const bx0 = Math.max(0, Math.floor(mx - half)), bz0 = Math.max(0, Math.floor(mz - half)), bx1 = Math.min(GW - 1, Math.ceil(mx + half)), bz1 = Math.min(GH - 1, Math.ceil(mz + half));
    const W = bx1 - bx0 + 1, H = bz1 - bz0 + 1;
    if (sx < bx0 || sx > bx1 || sz < bz0 || sz > bz1 || tx < bx0 || tx > bx1 || tz < bz0 || tz > bz1) return null;
    if (prev.length < W * H) { prev = new Int32Array(W * H); seen = new Uint32Array(W * H); Q = new Int32Array(W * H + 8); stamp = 0; }
    if (++stamp > 4e9) { seen.fill(0); stamp = 1; }
    const li = (x, z) => (z - bz0) * W + (x - bx0), s = li(sx, sz), t = li(tx, tz); let qh = 0, qt = 0; Q[qt++] = s; seen[s] = stamp; prev[s] = -1;
    while (qh < qt) { const i = Q[qh++]; if (i === t) break; const x = i % W + bx0, z = ((i / W) | 0) + bz0;
      for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) { if (!dx && !dz) continue;
        const nx = x + dx, nz = z + dz;
        if (nx < bx0 || nx > bx1 || nz < bz0 || nz > bz1) continue;
        const j = li(nx, nz);
        if (seen[j] === stamp || !walk(nz * GW + nx, gates)) continue;
        if (dx && dz && (!walk(z * GW + nx, gates) || !walk(nz * GW + x, gates))) continue;
        seen[j] = stamp; prev[j] = i; if (qt < Q.length) Q[qt++] = j; } }
    if (seen[t] !== stamp) return null;
    const out = []; for (let i = t; i !== -1; i = prev[i]) out.push([i % W + bx0 + 0.5, ((i / W) | 0) + bz0 + 0.5]);
    return out.reverse(); }

  function goTo(sq, x, z, gates = true) { const p = pathTo(sq.x, sq.z, x, z, gates); sq.path = p; sq.pi = 1; sq.gx = x; sq.gz = z; return !!p; }

  /* шаг отряда: выбрать цель (тварь, флаг, прогулка), пройти по пути */
  function tick(dt) { const night = G.phase() === "night", crAll = G.cr(); let moved = false;
    for (const b of G.blds()) { if (b.gone) continue;
      let cr = night || b.expo != null ? crAll : null;   // днём бьются только в походе на логово (05.12.2026)
      if (!MELEE.has(b.kind)) { if (b.flag) b.flag = null; b.sq = null; continue; }
      const home = homeOf(b);
      if (!b.sq) { b.sq = { x: home[0], z: home[1], home, path: null, pi: 0, t: 0, face: 0, foe: -1, hk: b.sq?.hk }; homeOf(b); }
      const sq = b.sq; sq.home = home;
      if (!G.active(b)) { sq.x = home[0]; sq.z = home[1]; sq.path = null; sq.foe = -1; continue; }   // пали, голод, разбито — сидят дома
      if ((sq.t -= dt) <= 0) { sq.t = 0.4 + Math.random() * 0.2;
        const an = b.flag ? [b.flag[0] + 0.5, b.flag[1] + 0.5] : [cx(b), cz(b)], R = b.expo != null ? 26 : b.flag ? LEASH : ALARM, R2 = R * R;
        let foe = -1, fd = R2;
        /* в походе — всё логово, где бы ни были его твари: ближайшая к отряду (06.12.2026: щитоносцы отжимают тварей, и
           при поиске до 5 м от флага выдавленные за край так и оставались — логово не очищалось, отряды стояли до сумерек) */
        if (cr && b.expo != null) { fd = Infinity;
          // ещё в пути — к флагу, твари — у логова; собираются перед боем (b.rally, sim/sectors.js) — тоже только к флагу
          if (b.rally || Math.hypot(sq.x - an[0], sq.z - an[1]) > EXPO_NEAR) cr = null; }
        if (cr && b.expo != null) {
          for (let i = 0; i < cr.n; i++) { if (cr.HP[i] <= 0 || i === sq.skip || cr.SECI[i] !== b.expo) continue;
            const dx = cr.X[i] - sq.x, dz = cr.Z[i] - sq.z, d = dx * dx + dz * dz;
            if (d < fd) { fd = d; foe = i; } } }
        else if (cr) for (let i = 0; i < cr.n; i++) { if (cr.HP[i] <= 0 || i === sq.skip) continue;
          const dx = cr.X[i] - an[0], dz = cr.Z[i] - an[1], d = dx * dx + dz * dz;
          if (d < fd) { fd = d; foe = i; } }
        sq.foe = foe;
        if (foe >= 0) { const near = Math.hypot(cr.X[foe] - sq.x, cr.Z[foe] - sq.z) < G.reach(b) * 0.7;
          if (near) sq.path = null; else if (!sq.path || Math.hypot(cr.X[foe] - sq.gx, cr.Z[foe] - sq.gz) > 3) { if (!goTo(sq, cr.X[foe], cr.Z[foe])) { sq.skip = foe;
              sq.foe = -1; } } }
        if (sq.foe < 0) { sq.skip = sq.skip >= 0 && Math.random() < 0.2 ? -1 : sq.skip;   // недостижимую тварь иногда пробуем снова
          if (b.flag) { const fx = b.flag[0] + 0.5, fz = b.flag[1] + 0.5;
            if (Math.hypot(sq.x - fx, sq.z - fz) > 2 && (!sq.path || sq.gx !== fx || sq.gz !== fz) && !goTo(sq, fx, fz)) sq.t = 2; }   // нет пути — не искать его каждые 0,4 с
          else if (!sq.path) { if ((sq.idle = (sq.idle || 0) - 1) <= 0) { sq.idle = 3 + Math.random() * 6;   // постояли — к новой точке у здания
            if (!pathTo(sq.x, sq.z, home[0], home[1], false)) goTo(sq, home[0], home[1]);   // после вылазки — сначала назад, через ворота
            else for (let k = 0; k < 8; k++) { const a = Math.random() * 2 * Math.PI, r = b.size / 2 + 4 + Math.random() * PATROL, x = cx(b) + Math.cos(a) * r, z = cz(b) + Math.sin(a) * r, c = (z | 0) * GW + (x | 0);
              if (x > 1 && z > 1 && x < GW - 1 && z < GH - 1 && walk(c, false) && goTo(sq, x, z, false)) break; } } } } }
      if (sq.path && sq.pi < sq.path.length) { let left = V * dt * (sq.foe >= 0 ? 1 : 0.5);   // на прогулке — шагом
        while (left > 0 && sq.pi < sq.path.length) { const [px, pz] = sq.path[sq.pi], dx = px - sq.x, dz = pz - sq.z, d = Math.hypot(dx, dz);
          if (d <= left) { sq.x = px; sq.z = pz; left -= d; sq.pi++; } else { sq.x += dx / d * left; sq.z += dz / d * left; left = 0; }
          if (d > 0.01) sq.face = Math.atan2(dx, dz); }
        moved = true; if (sq.pi >= sq.path.length) sq.path = null; }
      if (cr && sq.foe >= 0 && cr.HP[sq.foe] > 0 && !sq.path) sq.face = Math.atan2(cr.X[sq.foe] - sq.x, cr.Z[sq.foe] - sq.z); }
    if (moved && (visAcc += dt) > 1) { visAcc = 0; G.visDirty(); } }
  let visAcc = 0;

  /* ---------- фигурки: солдаты-миниатюры (06.12.2026, автор: «всех наземных — как жителей, просто в доспехах, с оружием»;
     было — копии латника-Стража). Модели — ../../vox-folk.js (soldierModels): ополченец с топором и щитком, щитоносец с
     большим щитом и мечом, копейщик с копьём; котта — цвет отряда. Анимация — в шейдере, как шаг жителей:
       aWalk = (такт, размах) — шаг ногами и руками (руки с оружием и щитом — вполсилы);
       aAtk = (фаза удара 0…1, сила) — у каждого вида свой удар: рубка топором сверху вниз, толчок щитом, выпад копьём.
     Бьёт отряд, что дерётся с тварью и стоит (не в пути); у каждого бойца свой такт, чтобы не хором. ---------- */
  const MAXF = 240, SOLD = soldierModels(), ATK_T = { hut: 0.95, shield: 1.15, spear: 0.8 };   // сек на удар (вид)
  const STYLE = { hut: 0, shield: 1, spear: 2 }, solT = { value: 0 };
  const solMat = style => { const m = new THREE.MeshLambertMaterial({ vertexColors: true });
    m.onBeforeCompile = sh => { sh.uniforms.uSolT = solT;
      sh.vertexShader = "attribute float aShirt; attribute float aLimb; attribute vec2 aWalk; attribute vec2 aAtk; uniform float uSolT;\n"
        + "float sm(float a, float b, float x) { return smoothstep(a, b, x); }\n" + sh.vertexShader
        .replace("#include <begin_vertex>", `#include <begin_vertex>
        {
          float sw = sin(uSolT * 9.0 + aWalk.x) * aWalk.y, t = aAtk.x, on = aAtk.y;
          float hip = ${FOLK_PIV.hip.toFixed(3)}, sh = ${FOLK_PIV.shoulder.toFixed(3)};
          float a = 0.0, dz = 0.0, py = hip;
          if (aLimb > 0.5 && aLimb < 2.5) a = sw * (aLimb < 1.5 ? 1.0 : -1.0);   // ноги
          if (aLimb > 2.5) { py = sh; a = -sw * (aLimb < 3.5 ? 1.0 : -1.0) * 0.45;   // руки — вполсилы
            if (${style} == 0 && aLimb > 3.5) {   // топор: замах над головой, рубка, назад
              float up = sm(0.0, 0.45, t) * (1.0 - sm(0.45, 0.6, t)), down = sm(0.45, 0.6, t) * (1.0 - sm(0.6, 1.0, t));
              a += on * (-2.6 * up - 0.6 * down); }
            if (${style} == 1 && aLimb < 3.5) dz += on * (-0.25 * sm(0.0, 0.25, t) * (1.0 - sm(0.25, 0.35, t)) + 0.65 * sm(0.25, 0.38, t) * (1.0 - sm(0.45, 1.0, t)));   // толчок щитом
            if (${style} == 2 && aLimb > 3.5) dz += on * (-0.5 * sm(0.0, 0.3, t) * (1.0 - sm(0.3, 0.42, t)) + 1.1 * sm(0.3, 0.42, t) * (1.0 - sm(0.5, 1.0, t)));   // выпад копьём
          }
          if (a != 0.0) { float yy = transformed.y - py, zz = transformed.z;
            transformed.y = py + yy * cos(a) - zz * sin(a); transformed.z = yy * sin(a) + zz * cos(a); }
          transformed.z += dz;
        }`)
        .replace("#include <color_vertex>", `vColor = vec3(1.0); vColor *= color;
        #ifdef USE_INSTANCING_COLOR
          vColor *= mix(vec3(1.0), instanceColor.xyz, aShirt);
        #endif`); };
    m.customProgramCacheKey = () => "soldier" + style; return m; };
  const solMesh = {};
  for (const kind of ["hut", "shield", "spear"]) { const d = SOLD[kind], g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(d.pos, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(d.nor, 3));
    g.setAttribute("color", new THREE.Float32BufferAttribute(d.col, 3)); g.setAttribute("aShirt", new THREE.Float32BufferAttribute(d.shirt, 1));
    g.setAttribute("aLimb", new THREE.Float32BufferAttribute(d.limb, 1)); g.setIndex(d.idx);
    const walk = new THREE.InstancedBufferAttribute(new Float32Array(MAXF * 2), 2), atk = new THREE.InstancedBufferAttribute(new Float32Array(MAXF * 2), 2);
    walk.setUsage(THREE.DynamicDrawUsage); atk.setUsage(THREE.DynamicDrawUsage); g.setAttribute("aWalk", walk); g.setAttribute("aAtk", atk);
    const m = new THREE.InstancedMesh(g, solMat(STYLE[kind]), MAXF); m.count = 0; m.frustumCulled = false; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    m.setColorAt(0, new THREE.Color(1, 1, 1)); scene.add(m); solMesh[kind] = { m, walk, atk, n: 0 }; }
  const TINT = { hut: new THREE.Color(0.62, 0.5, 0.32), shield: new THREE.Color(0.5, 0.06, 0.05), spear: new THREE.Color(0.12, 0.3, 0.1) };   // котта — цвет флага отряда

  /* Круг под отрядом (автор 06.12.2026: «зелёный круг под отрядами, чтобы видно среди жителей; два отряда рядом — круг
     объединяется»): одна плоскость под всеми отрядами, рамка — по ним; в шейдере — гладкий минимум расстояний до кругов
     отрядов (smin): рядом стоящие сливаются в одно пятно с общим контуром. До RING_N отрядов. Числа — ПРЕДЛОЖЕНО. */
  const RING_N = 24, RING_R = 3.4, RING_K = 2.5;
  const ringU = { uS: { value: Array.from({ length: RING_N }, () => new THREE.Vector3()) }, uN: { value: 0 } };
  const ringMesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
    uniforms: ringU, transparent: true, depthWrite: false,
    vertexShader: "varying vec2 vW; void main() { vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xz; gl_Position = projectionMatrix * viewMatrix * w; }",
    fragmentShader: `uniform vec3 uS[${RING_N}]; uniform int uN; varying vec2 vW;
      void main() { float f = 1e5;
        for (int i = 0; i < ${RING_N}; i++) { if (i >= uN) break; float d = length(vW - uS[i].xy) - uS[i].z;
          float h = clamp(0.5 + 0.5 * (d - f) / ${RING_K.toFixed(1)}, 0.0, 1.0); f = mix(d, f, h) - ${RING_K.toFixed(1)} * h * (1.0 - h); }
        float edge = 1.0 - smoothstep(0.18, 0.55, abs(f + 0.3)), fill = f < 0.0 ? 0.16 : 0.0;
        float a = max(edge * 0.85, fill); if (a < 0.01) discard;
        gl_FragColor = vec4(0.42, 0.9, 0.38, a); }` }));
  ringMesh.renderOrder = 3; ringMesh.frustumCulled = false; ringMesh.visible = false; scene.add(ringMesh);
  const mtx = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), pos = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1);
  const flagGeo = { pole: new THREE.BoxGeometry(0.35, 9, 0.35).translate(0, 4.5, 0), cloth: new THREE.BoxGeometry(3.2, 2.2, 0.15).translate(1.75, 7.6, 0) }, flags = new Map();
  function flagObj(b) { let f = flags.get(b); if (f && f.kind === b.kind) return f; if (f) { scene.remove(f.g); flags.delete(b); }
    const g = new THREE.Group();
    g.add(new THREE.Mesh(flagGeo.pole, new THREE.MeshLambertMaterial({ color: 0x5a4028 })));
    g.add(new THREE.Mesh(flagGeo.cloth, new THREE.MeshLambertMaterial({ color: FLAG_COL[b.kind] || 0xb8a07a })));
    scene.add(g); f = { g, kind: b.kind }; flags.set(b, f); return f; }
  const ghost = (() => { const g = new THREE.Group(), m = new THREE.MeshBasicMaterial({ color: 0x7ad068, transparent: true, opacity: 0.85, depthTest: false });
    g.add(new THREE.Mesh(flagGeo.pole, m));
    g.add(new THREE.Mesh(flagGeo.cloth, m));
    const ring = new THREE.Mesh(new THREE.RingGeometry(FLAG_R - 0.8, FLAG_R, 96).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.35, depthWrite: false }));
    g.renderOrder = ring.renderOrder = 20; g.visible = ring.visible = false; scene.add(g); scene.add(ring); return { g, m, ring }; })();

  function draw(real, time) {
    for (const k in solMesh) solMesh[k].n = 0;
    if (!G.reduce()) solT.value = time;
    let rn = 0, rx0 = 1e9, rx1 = -1e9, rz0 = 1e9, rz1 = -1e9;
    for (const b of G.blds()) { if (b.gone || !b.sq || !MELEE.has(b.kind)) continue;
      const men = G.active(b) || G.phase() === "day" ? G.men(b) : 0, sq = b.sq;
      if (men > 0 && rn < RING_N) { ringU.uS.value[rn++].set(sq.x, sq.z, RING_R);   // круг под отрядом
        rx0 = Math.min(rx0, sq.x); rx1 = Math.max(rx1, sq.x); rz0 = Math.min(rz0, sq.z); rz1 = Math.max(rz1, sq.z); }
      const S = solMesh[b.kind], fight = !sq.path && sq.foe >= 0;   // бьёт — стоит у твари
      for (let i = 0; i < men && S.n < MAXF; i++) { const k = S.n++, a = sq.face + i * 2.4, r = i ? 1.4 + 0.5 * (i % 2) : 0;
        pos.set(sq.x + Math.sin(a) * r, 0, sq.z + Math.cos(a) * r); q.setFromAxisAngle(up, sq.face); mtx.compose(pos, q, one);
        S.m.setMatrixAt(k, mtx); S.m.setColorAt(k, TINT[b.kind]);
        S.walk.array[k * 2] = i * 1.9 + b.x0; S.walk.array[k * 2 + 1] = sq.path && !G.reduce() ? 0.55 : 0;
        const per = ATK_T[b.kind], ph = ((time + i * 0.37 + b.z0 * 0.01) / per) % 1;
        S.atk.array[k * 2] = ph; S.atk.array[k * 2 + 1] = fight && !G.reduce() ? 1 : 0; } }
    for (const k in solMesh) { const S = solMesh[k]; S.m.count = S.n; S.m.instanceMatrix.needsUpdate = true;
      if (S.m.instanceColor) S.m.instanceColor.needsUpdate = true; S.walk.needsUpdate = true; S.atk.needsUpdate = true; }
    ringU.uN.value = rn; ringMesh.visible = rn > 0;
    if (rn) { const m = RING_R + RING_K + 2; ringMesh.position.set((rx0 + rx1) / 2, 0.15, (rz0 + rz1) / 2); ringMesh.scale.set(rx1 - rx0 + 2 * m, 1, rz1 - rz0 + 2 * m); }
    const live = new Set();
    for (const b of G.blds()) if (!b.gone && b.flag && MELEE.has(b.kind)) { const f = flagObj(b);
      live.add(b);
      f.g.position.set(b.flag[0] + 0.5, 0, b.flag[1] + 0.5);
      f.g.children[1].rotation.y = G.reduce() ? 0 : Math.sin(time * 2 + b.x0) * 0.25; }
    for (const [b, f] of flags) if (!live.has(b)) { scene.remove(f.g); flags.delete(b); } }

  /* ---------- флаг перетаскиванием: зажали «Флаг» в окне постройки — флаг едет над пальцем; отпустили на поле в круге
     FLAG_R от здания, на земле, куда отряд дойдёт, — встал; иначе — подсказка, флаг прежний ---------- */
  let fd = null;
  const flagErr = (b, x, z) => { if (x < 1 || z < 1 || x >= GW - 1 || z >= GH - 1) return "за краем поля";
    if (Math.hypot(x + 0.5 - cx(b), z + 0.5 - cz(b)) > FLAG_R) return `дальше ${FLAG_R / 5} м от здания`;
    if (!walk(z * GW + x) || PALHP[z * GW + x] > 0) return "здесь стена, ворота, постройка или скала";
    const h = homeOf(b); return pathTo(h[0], h[1], x + 0.5, z + 0.5) ? null : "отряд сюда не дойдёт — нужны ворота"; };
  const ownAt = (b, x, z) => x >= b.x0 && z >= b.z0 && x < b.x0 + b.size && z < b.z0 + b.size;   // флаг на своё здание — убрать
  function flagMove(e) { if (!fd) return; const g = G.ground(e.clientX, e.clientY - 40); if (!g) { ghost.g.visible = false; fd.at = null; return; }
    const x = g[0] | 0, z = g[1] | 0;
    if (fd.at && fd.at[0] === x && fd.at[1] === z) return;
    fd.at = [x, z];
    fd.home = ownAt(fd.b, x, z);
    fd.err = fd.home ? null : flagErr(fd.b, x, z);
    ghost.g.visible = true; ghost.g.position.set(x + 0.5, 0, z + 0.5); ghost.m.color.set(fd.home ? 0xe0b040 : fd.err ? 0xd04a3a : 0x7ad068);
    G.hint(`<b>Флаг:</b> ${fd.home ? "отпустите на здании — флаг убрать, отряд снова гуляет у здания." : fd.err ? fd.err + "." : "отпустите — отряд соберётся здесь."}`); }
  function flagUp(e) { if (!fd) return; flagMove(e); const d = fd; fd = null; ghost.g.visible = ghost.ring.visible = false;
    removeEventListener("pointermove", flagMove); removeEventListener("pointerup", flagUp); removeEventListener("pointercancel", flagCancel);
    const snd = (n) => { const S = window.zastavaAudio; if (S) S.play(n); };   // звук флага (zastava-audio.js)
    if (d.at && d.home) { if (d.b.flag) { clearFlag(d.b);
        snd("flag_pull");
        G.hint("Флаг убран: отряд снова гуляет у здания."); } else G.hint("Флаг не поставлен.");
      return; }
    if (!d.at || d.err) { snd("bad_spot");
      G.hint(`Флаг не поставлен${d.err ? ": " + d.err : ""}${d.b.flag ? " — остался на прежнем месте" : ""}.`);
      return; }
    d.b.flag = d.at;
    if (d.b.sq) { d.b.sq.path = null; d.b.sq.t = 0; }
    snd("flag_put");
    G.hint(`Флаг поставлен: отряд ${G.phase() === "night" ? "идёт к нему" : "ночью соберётся у него"} и бьёт тварей в ${LEASH / 5} м вокруг. Перенести — тяните сам флаг; убрать — на здание.`); }
  function flagCancel() { if (!fd) return;
    fd = null;
    ghost.g.visible = ghost.ring.visible = false;
    removeEventListener("pointermove", flagMove);
    removeEventListener("pointerup", flagUp); }
  function startFlag(b, e) { fd = { b, at: null, err: null }; ghost.ring.visible = true; ghost.ring.position.set(cx(b), 0.3, cz(b));
    addEventListener("pointermove", flagMove); addEventListener("pointerup", flagUp); addEventListener("pointercancel", flagCancel);
    G.hint(`<b>Флаг:</b> ведите на поле — в круге ${FLAG_R / 5} м от здания${b.flag ? "; на само здание — убрать" : ""}.`); }
  function clearFlag(b) { b.flag = null; if (b.sq) { b.sq.path = null; b.sq.t = 0; } }
  /* флаг под пальцем (автор 04.12.2026: «во время сражения переставлять флаг гарнизона»): касание у шеста или полотнища
     (до HIT px на экране) — флаг берётся сразу, днём и ночью; чей — того здания */
  const HIT = 26;
  function flagAt(px, py) { let best = null, bd = HIT * HIT;
    for (const b of G.blds()) { if (b.gone || !b.flag || !MELEE.has(b.kind)) continue;
      for (const y of [1.5, 4.5, 7.5]) { const s = G.toScreen(b.flag[0] + 0.5 + (y > 7 ? 1.5 : 0), y, b.flag[1] + 0.5);
        if (!s) continue;
        const d = (s[0] - px) ** 2 + (s[1] - py) ** 2;
        if (d < bd) { bd = d; best = b; } } }
    return best; }

  /* утро и начало ночи: отряды — у своих зданий */
  function reset() { for (const b of G.blds()) if (b.sq) { const h = homeOf(b);
      Object.assign(b.sq, { x: h[0], z: h[1], path: null, foe: -1, skip: -1, t: 0 }); } }
  const spots = () => { const out = [];
    for (const b of G.blds()) if (!b.gone && b.sq && MELEE.has(b.kind) && G.active(b)) out.push([b.sq.x, b.sq.z]);
    return out; };
  return { tick, draw, startFlag, clearFlag, flagAt, dragging: () => !!fd, reset, spots, homeOf, pathTo, FLAG_R };
}

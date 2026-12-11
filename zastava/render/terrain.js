"use strict";
/* Рельеф кусками 64 × 64: подробная и упрощённая копии, пересборка тронутых кусков. */

/* Рельеф кусками (оптимизация, автор 05.12.2026: «давай пока 1 и 2… просто не показываем то, что не видно, но храним в
   оперативе информацию, что должно быть»). Данные клеток — как были; рисуется рельеф кусками TCH × TCH клеток: кусок вне кадра
   видеокарта пропускает целиком (отсечка по его рамке — сама three.js). У каждого куска две копии: подробная (как было:
   клетка 0,2 м; кроны леса с 07.12.2026 не в рельефе — деревья рисует render/trees.js) и упрощённая (2 × 2 клетки — одна, по самой высокой; ям нет — издали это меньше
   пикселя). Ближе TLOD.near к центру кадра и пока камера не выше TLOD.cam — подробная, иначе упрощённая. Вырубка
   пересобирает только свои куски (tDirty) с соседями, а не всю карту. Числа — ПРЕДЛОЖЕНО. */
const TCH = 64, TNX = Math.ceil(GW / TCH), TNZ = Math.ceil(GH / TCH), TLOD = { near: 200, cam: 380 };
let tChunks = new Array(TNX * TNZ).fill(null), tDirty = new Set(), tSeed = 0;
const tChunkOf = (x, z) => x < 0 || z < 0 || x >= GW || z >= GH ? -1 : ((z / TCH) | 0) * TNX + ((x / TCH) | 0);
function tMark(c) { const x = c % GW, z = (c / GW) | 0;   // клетка изменилась — её кусок и соседние (грани и блоки крон 3 × 3 смотрят за край)
  for (const [dx, dz] of [[0, 0], [3, 0], [-3, 0], [0, 3], [0, -3], [3, 3], [-3, -3], [3, -3], [-3, 3]]) { const k = tChunkOf(x + dx, z + dz);
    if (k >= 0) tDirty.add(k); } }
function tFree() { this.array = null; }
/* Сжать готовую геометрию (07.12.2026, автор: «проверь потребление ОЗУ и подумай, как его уменьшить»): нормали — байтом
   (Int8, нормированные), цвета — 16 бит на канал (8 дали бы ступени в тёмном); после загрузки на видеокарту копию в JS
   отпустить. Рамки считаются до этого: потом массивов нет. Только для геометрии, которую никто не читает после сборки. */
function geoSlim(g) { const n = g.getAttribute("normal"), c = g.getAttribute("color");
  if (n && n.array instanceof Float32Array) g.setAttribute("normal", new THREE.BufferAttribute(Int8Array.from(n.array, v => Math.round(clamp(v, -1, 1) * 127)), n.itemSize, true));
  if (c && c.array instanceof Float32Array) g.setAttribute("color", new THREE.BufferAttribute(Uint16Array.from(c.array, v => Math.round(clamp(v, 0, 1) * 65535)), c.itemSize, true));
  if (!g.boundingSphere) g.computeBoundingSphere();
  if (!g.boundingBox) g.computeBoundingBox();
  for (const at of [...Object.values(g.attributes), g.index]) if (at) at.onUpload(tFree);
  return g; }
function tBuf() { const B = { pos: [], nor: [], col: [], idx: [], wnd: [], qw: 0 };
  B.quad = (q, n, ca, cb) => { const v = B.pos.length / 3;
    for (let j = 0; j < 12; j++) B.pos.push(q[j]);
    for (let k = 0; k < 4; k++) { B.nor.push(n[0], n[1], n[2]);
      const c = k === 0 || k === 3 ? ca : cb;
      B.col.push(c[0], c[1], c[2]);
      B.wnd.push(B.qw); }
    B.idx.push(v, v + 1, v + 2, v, v + 2, v + 3); };
  B.mesh = () => { if (!B.idx.length) return null; const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(B.pos, 3));
    // память (07.12.2026): нормаль граней — ±1 по осям, хватает байта; цвет — 16 бит на канал; ветер — 0/1 байтом (40 → 22 байта на вершину)
    geo.setAttribute("normal", new THREE.BufferAttribute(Int8Array.from(B.nor, v => v * 127), 3, true));
    geo.setAttribute("color", new THREE.BufferAttribute(Uint16Array.from(B.col, v => Math.round(clamp(v, 0, 1) * 65535)), 3, true));
    geo.setAttribute("aWind", new THREE.BufferAttribute(Uint8Array.from(B.wnd), 1));
    const vn = B.pos.length / 3;
    geo.setIndex(new THREE.BufferAttribute(vn < 65536 ? new Uint16Array(B.idx) : new Uint32Array(B.idx), 1));
    geo.computeBoundingSphere();
    // ушло на видеокарту — копию в памяти JS отпустить (рельеф лучами не трогаем)
    for (const at of [...Object.values(geo.attributes), geo.index]) at.onUpload(tFree);
    const m = new THREE.Mesh(geo, terrainMat); m.userData.tris = B.idx.length / 3; return m; };
  return B; }
/* Подробная копия куска — только рядом с камерой (07.12.2026, память): раньше её строили для всех 256 кусков карты 1024
   сразу, и её массивы (~60 МБ) лежали в памяти, пока кусок не попадёт в кадр; на видеокарте копились все, куда смотрели.
   Теперь подробную строит terrainLod, когда кусок рядом (до 4 за кадр), и выбрасывает, когда он ушёл дальше TLOD.near × 1,35.
   wantFine не задан — как было у куска (пересборка тронутого). */
function buildChunk(k, wantFine) { const seed = tSeed, old = tChunks[k];
  if (wantFine === undefined) wantFine = !!(old && old.fine);
  if (old) for (const m of [old.fine, old.coarse]) if (m) { scene.remove(m); m.geometry.dispose(); }
  const cx = k % TNX, cz = (k / TNX) | 0, X0 = cx * TCH, Z0 = cz * TCH, X1 = Math.min(GW, X0 + TCH), Z1 = Math.min(GH, Z0 + TCH);
  // свой круг (sim/forma.js): ямы и насыпи — сдвиг земли FGOF, в клетках; скалы и крепость — по HT
  const H2 = c => HT[c] ? HT[c] : FGOF ? FGOF[c] : 0;
  const DUG = hexL("#76543a"), DUG2 = hexL("#4f3726"), RAISE = hexL("#9a774a");
  /* Скалы — как в пробе «Форма — рисунок» (автор 07.12.2026: «скалы тоже перенеси, выглядят отлично»): верх — светлый камень
     #9b978d, тем светлее, чем выше уступ; бока — тёмный #5f5c57; у каждой клетки свой тон (±9 %). Форма — уступами (mapgen). */
  // цвет скал — по местности (data/biomes.js): песчаник пустыни, красный камень каньона, серо-синий в снегу
  const RK = hexL(biomeOf().rockTop), RKS = hexL(biomeOf().rockSide);
  const rockSv = c => 0.9 + 0.18 * hash(c % GW, (c / GW) | 0, seed + 61);
  const topCol = (c, x, z) => { const n = fbm(x, z, 3, 41) - 0.5, t = KT[c];
    if (t === 1) { const k = rockSv(c) * clamp(0.8 + 0.017 * HT[c], 0.8, 1.2);
      // рудная жила (ORE) — рыжая, с тёмными и ржавыми прожилками: видна издалека (10.12.2026)
      if (ORE[c]) { const h = hash(x >> 1, z >> 1, seed + 71); return h < 0.35 ? L3(168 * k, 92 * k, 54 * k) : h < 0.55 ? L3(92 * k, 62 * k, 52 * k) : L3(142 * k, 104 * k, 80 * k); }
      return [RK[0] * k, RK[1] * k, RK[2] * k]; }
    if (t === 6) return HT[c] > KEEP.h ? L3(150, 138, 126) : L3(122 + 14 * n, 110 + 12 * n, 104);
    if (FGOF && FGOF[c] && !HT[c]) { const g = FGOF[c], k = 0.9 + 0.18 * hash(x, z, seed + 63); const q = g > 0 ? RAISE : g < -2 ? DUG2 : DUG; return [q[0] * k, q[1] * k, q[2] * k]; }   // насыпь, дно ямы
    if (DF[c] <= 1.5) return L3(154, 136, 116);
    if (DF[c] <= 3) return L3(112, 99, 90);
    return L3(96 + 18 * n, 88 + 15 * n, 72 + 10 * n); };
  const sideCol = (c, y, top) => { const t = KT[c], kk = 0.55 + 0.45 * (y / Math.max(1, top));
    if (t === 1) { const k = rockSv(c) * (0.85 + 0.15 * y / Math.max(1, top));
      if (ORE[c]) { const h = hash(c % GW, y, (c / GW) | 0); return h < 0.3 ? L3(150 * k, 80 * k, 48 * k) : L3(112 * k, 82 * k, 66 * k); }
      return [RKS[0] * k, RKS[1] * k, RKS[2] * k]; }
    const base = t === 6 ? [108, 98, 94] : FGOF && !HT[c] ? [75, 57, 41] : [92, 81, 82];
    return L3(base[0] * kk, base[1] * kk, base[2] * kk); };
  const pitCol = y => L3(60 + 20 * (1 + y / PIT_D), 48 + 16 * (1 + y / PIT_D), 44 + 10 * (1 + y / PIT_D));   // стенка ямы: земля, книзу темнее
  /* подробная — как прежний рельеф, только в границах куска */
  const F = tBuf(), quad = F.quad;
  if (wantFine) for (let z = Z0; z < Z1; z++) for (let x = X0; x < X1; x++) {
    const c = z * GW + x, h = H2(c); F.qw = 0;
    if (KT[c] === 7) { const ca = pitCol(-PIT_D), cb = pitCol(0);   // стенки ямы — от края вниз, лицом внутрь
      if (x + 1 < GW && KT[c + 1] !== 7) quad([x + 1, -PIT_D, z + 1, x + 1, 0, z + 1, x + 1, 0, z, x + 1, -PIT_D, z], [-1, 0, 0], ca, cb);
      if (x > 0 && KT[c - 1] !== 7) quad([x, -PIT_D, z, x, 0, z, x, 0, z + 1, x, -PIT_D, z + 1], [1, 0, 0], ca, cb);
      if (z + 1 < GH && KT[c + GW] !== 7) quad([x, -PIT_D, z + 1, x, 0, z + 1, x + 1, 0, z + 1, x + 1, -PIT_D, z + 1], [0, 0, -1], ca, cb);
      if (z > 0 && KT[c - GW] !== 7) quad([x + 1, -PIT_D, z, x + 1, 0, z, x, 0, z, x, -PIT_D, z], [0, 0, 1], ca, cb);
      continue; }
    if (KT[c] === 6 || (!h && !FGOF)) continue;   // крепость — мелким вокселем (keepVox), в рельеф не входит; высоты HT для теней и пути остаются
    // земля на нуле — пол (render/ground.js); у края своей ямы — только стенка вниз
    if (h) quad([x, h, z, x, h, z + 1, x + 1, h, z + 1, x + 1, h, z], [0, 1, 0], topCol(c, x, z), topCol(c, x, z));
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + dx, nz = z + dz;
      if (nx < 0 || nz < 0 || nx >= GW || nz >= GH) continue;
      const nh = H2(nz * GW + nx); if (nh >= h) continue;
      const y0 = nh, y1 = h, ca = sideCol(c, y0 + 0.01, h), cb = sideCol(c, y1 - 0.01, h);
      if (dx === 1) quad([x + 1, y0, z, x + 1, y1, z, x + 1, y1, z + 1, x + 1, y0, z + 1], [1, 0, 0], ca, cb);
      else if (dx === -1) quad([x, y0, z + 1, x, y1, z + 1, x, y1, z, x, y0, z], [-1, 0, 0], ca, cb);
      else if (dz === 1) quad([x + 1, y0, z + 1, x + 1, y1, z + 1, x, y1, z + 1, x, y0, z + 1], [0, 0, 1], ca, cb);
      else quad([x, y0, z, x, y1, z, x + 1, y1, z, x + 1, y0, z], [0, 0, -1], ca, cb); }
  }
  /* упрощённая — 2 × 2 клетки одной, по самой высокой; ямы и крепость — нет */
  const G = tBuf(), q2 = G.quad, S2 = 2;
  const sup = (x, z) => { let h = 0, rc = -1; if (x < 0 || z < 0 || x >= GW || z >= GH) return [0, -1];
    for (let j = 0; j < S2; j++) for (let i = 0; i < S2; i++) { const xx = x + i, zz = z + j;
      if (xx >= GW || zz >= GH) continue;
      const c = zz * GW + xx;
      if (KT[c] === 7 || KT[c] === 6) continue;
      const v = H2(c);
      if (v > h) { h = v; rc = c; } }
    return [h, rc]; };
  for (let z = Z0; z < Z1; z += S2) for (let x = X0; x < X1; x += S2) { const [h, c] = sup(x, z); if (!h) continue;
    const tc = topCol(c, x, z); q2([x, h, z, x, h, z + S2, x + S2, h, z + S2, x + S2, h, z], [0, 1, 0], tc, tc);
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nh = sup(x + dx * S2, z + dz * S2)[0]; if (nh >= h) continue;
      const y0 = nh, y1 = h, ca = sideCol(c, y0 + 0.01, h), cb = sideCol(c, y1 - 0.01, h), e = S2;
      if (dx === 1) q2([x + e, y0, z, x + e, y1, z, x + e, y1, z + e, x + e, y0, z + e], [1, 0, 0], ca, cb);
      else if (dx === -1) q2([x, y0, z + e, x, y1, z + e, x, y1, z, x, y0, z], [-1, 0, 0], ca, cb);
      else if (dz === 1) q2([x + e, y0, z + e, x + e, y1, z + e, x, y1, z + e, x, y0, z + e], [0, 0, 1], ca, cb);
      else q2([x, y0, z, x, y1, z, x + e, y1, z, x + e, y0, z], [0, 0, -1], ca, cb); } }
  const fine = wantFine ? F.mesh() : null, coarse = G.mesh();
  if (fine) scene.add(fine); if (coarse) { coarse.visible = !fine; scene.add(coarse); }
  tChunks[k] = { fine, coarse, cx: (X0 + X1) / 2, cz: (Z0 + Z1) / 2, far: !fine, noFine: wantFine && !fine }; }
function buildTerrain(seed, full) { tSeed = seed;   // full — вся карта заново (новое поле); иначе — только тронутые куски
  if (full || !tChunks.some(Boolean)) { tDirty.clear(); for (let k = 0; k < tChunks.length; k++) buildChunk(k); treesInit(); }
  else { for (const k of tDirty) buildChunk(k); tDirty.clear(); }
  perf.tris = tChunks.reduce((a, t) => a + (t && t.fine ? t.fine.userData.tris : 0), 0);
  perf.trisC = tChunks.reduce((a, t) => a + (t && t.coarse ? t.coarse.userData.tris : 0), 0); }
/* какую копию куска рисовать; подробную — построить, когда кусок рядом, и выбросить, когда ушёл далеко (с запасом — без дрожи) */
function terrainLod() { const hi = dist * Math.sin(pitch) > TLOD.cam, N2 = TLOD.near * TLOD.near, F2 = N2 * 1.35 * 1.35; let built = 0;
  for (let k = 0; k < tChunks.length; k++) { let t = tChunks[k]; if (!t) continue; const d2 = (t.cx - tx) ** 2 + (t.cz - tz) ** 2, far = hi || d2 > N2;
    if (!far && !t.fine && !t.noFine && built < 4) { buildChunk(k, true); built++; t = tChunks[k]; }
    if (t.fine && (hi || d2 > F2)) { scene.remove(t.fine); t.fine.geometry.dispose(); t.fine = null; }
    const fineOn = !far && !!t.fine; if (t.fine) t.fine.visible = fineOn; if (t.coarse) t.coarse.visible = !fineOn; t.far = !fineOn; } }

"use strict";
/* Рельеф кусками 64 × 64: подробная и упрощённая копии, пересборка тронутых кусков. */

/* Рельеф кусками (оптимизация, автор 05.12.2026: «давай пока 1 и 2… просто не показываем то, что не видно, но храним в
   оперативе информацию, что должно быть»). Данные клеток — как были; рисуется рельеф кусками TCH × TCH клеток: кусок вне кадра
   видеокарта пропускает целиком (отсечка по его рамке — сама three.js). У каждого куска две копии: подробная (как было:
   клетка 0,2 м, кроны леса — блоками 3 × 3) и упрощённая (2 × 2 клетки — одна, по самой высокой; ям нет — издали это меньше
   пикселя). Ближе TLOD.near к центру кадра и пока камера не выше TLOD.cam — подробная, иначе упрощённая. Вырубка
   пересобирает только свои куски (tDirty) с соседями, а не всю карту. Числа — ПРЕДЛОЖЕНО. */
const TCH = 64, TNX = Math.ceil(GW / TCH), TNZ = Math.ceil(GH / TCH), TLOD = { near: 200, cam: 380 };
let tChunks = new Array(TNX * TNZ).fill(null), tDirty = new Set(), tSeed = 0;
const tChunkOf = (x, z) => x < 0 || z < 0 || x >= GW || z >= GH ? -1 : ((z / TCH) | 0) * TNX + ((x / TCH) | 0);
function tMark(c) { const x = c % GW, z = (c / GW) | 0;   // клетка изменилась — её кусок и соседние (грани и блоки крон 3 × 3 смотрят за край)
  for (const [dx, dz] of [[0, 0], [3, 0], [-3, 0], [0, 3], [0, -3], [3, 3], [-3, -3], [3, -3], [-3, 3]]) { const k = tChunkOf(x + dx, z + dz);
    if (k >= 0) tDirty.add(k); } }
function tFree() { this.array = null; }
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
    geo.setAttribute("normal", new THREE.Float32BufferAttribute(B.nor, 3));
    geo.setAttribute("color", new THREE.Float32BufferAttribute(B.col, 3));
    geo.setAttribute("aWind", new THREE.Float32BufferAttribute(B.wnd, 1));
    const vn = B.pos.length / 3;
    geo.setIndex(new THREE.BufferAttribute(vn < 65536 ? new Uint16Array(B.idx) : new Uint32Array(B.idx), 1));
    geo.computeBoundingSphere();
    // ушло на видеокарту — копию в памяти JS отпустить (рельеф лучами не трогаем)
    for (const at of [...Object.values(geo.attributes), geo.index]) at.onUpload(tFree);
    const m = new THREE.Mesh(geo, terrainMat); m.userData.tris = B.idx.length / 3; return m; };
  return B; }
function buildChunk(k) { const seed = tSeed, old = tChunks[k];
  if (old) for (const m of [old.fine, old.coarse]) if (m) { scene.remove(m); m.geometry.dispose(); }
  const cx = k % TNX, cz = (k / TNX) | 0, X0 = cx * TCH, Z0 = cz * TCH, X1 = Math.min(GW, X0 + TCH), Z1 = Math.min(GH, Z0 + TCH);
  const H2 = c => HT[c] + CAN[c];
  const topCol = (c, x, z) => { const n = fbm(x, z, 3, 41) - 0.5, t = KT[c];
    if (t === 2) { const hb = hash((x / 3) | 0, (z / 3) | 0, seed + 21), hc = hash((x / 3) | 0, (z / 3) | 0, seed + 29);
      return L3(30 + 26 * hc + 10 * hb, 48 + 26 * hc + 12 * hb, 38 + 8 * hb); }
    if (t === 6) return HT[c] > KEEP.h ? L3(150, 138, 126) : L3(122 + 14 * n, 110 + 12 * n, 104);
    if (DF[c] <= 1.5) return L3(154, 136, 116);
    if (DF[c] <= 3) return L3(112, 99, 90);
    return L3(96 + 18 * n, 88 + 15 * n, 72 + 10 * n); };
  const sideCol = (c, y, top) => { const t = KT[c], kk = 0.55 + 0.45 * (y / Math.max(1, top));
    const base = t === 2 ? (y < 3 ? [46, 34, 28] : [28, 42, 32]) : t === 6 ? [108, 98, 94] : [92, 81, 82];
    return L3(base[0] * kk, base[1] * kk, base[2] * kk); };
  const whole = (x, z) => { const bx = x - x % 3, bz = z - z % 3, h = H2(bz * GW + bx); if (bx + 2 >= GW || bz + 2 >= GH || !h) return 0;
    for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) { const c = (bz + j) * GW + bx + i; if (KT[c] !== 2 || H2(c) !== h) return 0; }
    return h; };
  const pitCol = y => L3(60 + 20 * (1 + y / PIT_D), 48 + 16 * (1 + y / PIT_D), 44 + 10 * (1 + y / PIT_D));   // стенка ямы: земля, книзу темнее
  /* подробная — как прежний рельеф, только в границах куска */
  const F = tBuf(), quad = F.quad;
  for (let z = Z0; z < Z1; z++) for (let x = X0; x < X1; x++) {
    const c = z * GW + x, h = H2(c); F.qw = 0;
    if (KT[c] === 7) { const ca = pitCol(-PIT_D), cb = pitCol(0);   // стенки ямы — от края вниз, лицом внутрь
      if (x + 1 < GW && KT[c + 1] !== 7) quad([x + 1, -PIT_D, z + 1, x + 1, 0, z + 1, x + 1, 0, z, x + 1, -PIT_D, z], [-1, 0, 0], ca, cb);
      if (x > 0 && KT[c - 1] !== 7) quad([x, -PIT_D, z, x, 0, z, x, 0, z + 1, x, -PIT_D, z + 1], [1, 0, 0], ca, cb);
      if (z + 1 < GH && KT[c + GW] !== 7) quad([x, -PIT_D, z + 1, x, 0, z + 1, x + 1, 0, z + 1, x + 1, -PIT_D, z + 1], [0, 0, -1], ca, cb);
      if (z > 0 && KT[c - GW] !== 7) quad([x + 1, -PIT_D, z, x + 1, 0, z, x, 0, z, x, -PIT_D, z], [0, 0, 1], ca, cb);
      continue; }
    if (!h || KT[c] === 6) continue;   // крепость — мелким вокселем (keepVox), в рельеф не входит; высоты HT для теней и пути остаются
    const blk = KT[c] === 2 && whole(x, z); F.qw = KT[c] === 2 ? 1 : 0;
    if (!blk) quad([x, h, z, x, h, z + 1, x + 1, h, z + 1, x + 1, h, z], [0, 1, 0], topCol(c, x, z), topCol(c, x, z));
    else if (x % 3 === 0 && z % 3 === 0) quad([x, h, z, x, h, z + 3, x + 3, h, z + 3, x + 3, h, z], [0, 1, 0], topCol(c, x, z), topCol(c, x, z));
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
  for (let z = Z0; z < Z1; z += S2) for (let x = X0; x < X1; x += S2) { const [h, c] = sup(x, z); if (!h) continue; G.qw = KT[c] === 2 ? 1 : 0;
    const tc = topCol(c, x, z); q2([x, h, z, x, h, z + S2, x + S2, h, z + S2, x + S2, h, z], [0, 1, 0], tc, tc);
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nh = sup(x + dx * S2, z + dz * S2)[0]; if (nh >= h) continue;
      const y0 = nh, y1 = h, ca = sideCol(c, y0 + 0.01, h), cb = sideCol(c, y1 - 0.01, h), e = S2;
      if (dx === 1) q2([x + e, y0, z, x + e, y1, z, x + e, y1, z + e, x + e, y0, z + e], [1, 0, 0], ca, cb);
      else if (dx === -1) q2([x, y0, z + e, x, y1, z + e, x, y1, z, x, y0, z], [-1, 0, 0], ca, cb);
      else if (dz === 1) q2([x + e, y0, z + e, x + e, y1, z + e, x, y1, z + e, x, y0, z + e], [0, 0, 1], ca, cb);
      else q2([x, y0, z, x, y1, z, x + e, y1, z, x + e, y0, z], [0, 0, -1], ca, cb); } }
  const fine = F.mesh(), coarse = G.mesh();
  if (fine) scene.add(fine); if (coarse) { coarse.visible = false; scene.add(coarse); }
  tChunks[k] = { fine, coarse, cx: (X0 + X1) / 2, cz: (Z0 + Z1) / 2, far: false }; }
function buildTerrain(seed, full) { tSeed = seed;   // full — вся карта заново (новое поле); иначе — только тронутые куски
  if (full || !tChunks.some(Boolean)) { tDirty.clear(); for (let k = 0; k < tChunks.length; k++) buildChunk(k); }
  else { for (const k of tDirty) buildChunk(k); tDirty.clear(); }
  perf.tris = tChunks.reduce((a, t) => a + (t && t.fine ? t.fine.userData.tris : 0), 0);
  perf.trisC = tChunks.reduce((a, t) => a + (t && t.coarse ? t.coarse.userData.tris : 0), 0); }
function terrainLod() { const hi = dist * Math.sin(pitch) > TLOD.cam, N2 = TLOD.near * TLOD.near;   // какую копию куска рисовать
  for (const t of tChunks) { if (!t) continue; const far = hi || (t.cx - tx) ** 2 + (t.cz - tz) ** 2 > N2; if (far === t.far) continue;
    t.far = far; if (t.fine) t.fine.visible = !far || !t.coarse; if (t.coarse) t.coarse.visible = far; } }

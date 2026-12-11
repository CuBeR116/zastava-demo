"use strict";
/* window.zastava — крючки для проверок из консоли и тестов. */

// для проверки из консоли: window.zastava.night() — сразу в ночь, .speed(4)
window.zastava = { night: toNight,
  terrain: () => { let fine = 0, coarse = 0, drawn = 0, inFrame = 0;
    // рельеф кусками: сколько чего видно
    const fr = new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
    for (const t of tChunks) { if (!t) continue;
      const m = t.far && t.coarse ? t.coarse : t.fine;
      if (!m) continue;
      if (t.far) coarse++; else fine++;
      if (fr.intersectsObject(m)) { inFrame++; drawn += m.userData.tris; } }
    return { chunks: tChunks.length,
      fine,
      coarse,
      inFrame,
      drawn,
      trisAll: perf.tris,
      trisCoarse: perf.trisC,
      calls: renderer.info.render.calls,
      frameTris: renderer.info.render.triangles }; },
  tBench: () => { const t0 = performance.now();
    buildTerrain(run.seed, true);
    const a = performance.now() - t0;
    tMark(CZ * GW + CX + 40);
    const t1 = performance.now();
    buildTerrain(run.seed);
    return { full: Math.round(a), one: Math.round(performance.now() - t1) }; },
  camAt: (d, p) => { if (d) dist = d; if (p != null) pitch = p; placeCam(); return { dist, pitch, h: dist * Math.sin(pitch) }; },
roads: () => (run.roads || []).length,
outpostRoad: (x, z) => { const e = placeBuilding("outpost", x, z);
  if (e) return e;
  const b = BLDS[BLDS.length - 1];
  const L = roadFor(b);
  computeFlow(false);
  return L; },
saveSum: () => { const S = snapshot();
  return { day: S.run.night + 1,
    hour: S.run.plan && S.run.plan.hours,
    walls: S.walls.length,
    blds: S.blds.map(b => b.kind).join(","),
    cut: S.cut.length,
    pop: S.run.pop,
    res: S.res,
    lairs: S.run.sectors.filter(q => !q.cleared).length,
    bytes: JSON.stringify(S).length }; },
saveNow: () => saveRun(),
stores: () => { normStock();
  return { keep: Object.fromEntries(RES4.map(r => [r, Math.round(keepStock(r))])),
    stores: storesOk().map(b => ({ x0: b.x0, z0: b.z0, stock: { ...(b.stock || {}) }, sd: !!b.sd })) }; },
secs: () => run.sectors.map((q, s) => ({ s, x: SECS[s].x, z: SECS[s].z, d: Math.round(SECS[s].d), area: SECS[s].area, ...q })),
openSec: (x, z) => openSector(x, z),
expo: (s, k) => expoStart(s, k),
expos: () => expos.map(e => ({ s: e.s, n: e.blds.length, sq: e.blds.map(b => b.sq ? [Math.round(b.sq.x), Math.round(b.sq.z), menOf(b)] : null) })),
nAlive: () => n,
hold: (k, x, z) => { if (!k) { drag = null; renderTools(); return; }
  const B = SUP[k].size;
  drag = { k, nx: snapC(x - B / 2), nz: snapC(z - B / 2), err: null, on: true };
  drag.err = spotOf(k, drag.nx, drag.nz).err || null;
  tool = k;
  renderTools();
  return [drag.nx, drag.nz, drag.err]; },   // проверка: постройка «в руке» над (x, z) — сетка вокруг
resume: () => { if (!paused) return; paused = false; SND.pause(false); renderTools(); },
sim: (dt, k) => { for (let j = 0; j < k; j++) step(dt); },   // проверка без кадров (скрытая вкладка): k шагов по dt
  tvs: (r0, r1) => { const out = [];
    for (let i = 0; i < n && out.length < 12; i++) { const r = Math.hypot(X[i] - CX - 0.5, Z[i] - CZ - 0.5);
      if (r < r0 || r > r1) continue;
      const c = (Z[i] | 0) * GW + (X[i] | 0);
    out.push({ x: +X[i].toFixed(2),
      z: +Z[i].toFixed(2),
      r: +r.toFixed(1),
      wall: PALHP[c] > 0,
      fx: +(FLX[c] * I127).toFixed(2),
      fz: +(FLZ[c] * I127).toFixed(2),
      lure: LD[c] !== LINF,
      d: DIST[c],
      den: DEN[c],
      heap: +HEAP[c].toFixed(1),
      spd: +SPD[i].toFixed(1) }); }
    return out; },
  wide: (x0, z0, x1, z1, w, tr, hl) => { const keep = WALL_W;
    WALL_W = w;
    for (const c of trace(z0 * GW + x0, z1 * GW + x1)) wallSq(c, t => { if (PALHP[t] || !PASS[t]) return;
      PALT[t] = 0;
      PTIER[t] = tr || 1;
      PALHP[t] = maxHp(t);
      PWIDE[t] = w > 1 ? 1 : 0;
      PHL[t] = w > 1 && (tr || 1) >= 2 ? hl || 0 : 0;
      PALS.push(t);
      wallChanged(t); });
    WALL_W = keep;
    palDirty = true;
    computeFlow(false);
    computeBig();
    return PALS.length; },   // проверка: отрезок стены в w слоёв уровня tr
  raise: (x0, z0, x1, z1, times) => { const out = [];
    for (let j = 0; j < (times || 1); j++) { const st = { tool: "raise", r: 1.2, done: new Set(), put: 0, got: 0, skip: 0, lack: false };
    for (const c of trace(z0 * GW + x0, z1 * GW + x1)) raiseAround(c, st);
    settle(st);
    out.push({ put: st.put, thick: st.thick || 0, top: st.top, lack: st.lack, thin: st.thin, wood: st.wood }); }
    computeFlow(false); computeBig(); return out; },   // проверка: «Выше» штрихом по отрезку, times проходов
  climb: (hk) => { if (hk) WALL_HK = hk;
    let m = 0;
    for (const c of heapL) m = Math.max(m, HEAP[c]);
    return { heaps: heapL.length, max: +m.toFixed(2), climbed, heaped: run.heaped || 0, hk: WALL_HK, n }; },
  thin: k => { pending = 0; while (n > k) remove(n - 1); return n; },
  // метки последних тварей: кучки [x, z, сколько], порог; fly(i) — полёт камеры к кучке i
  // тревоги со стрелкой: [вид, x, z, сек]
  alerts: () => ALERTS.map(a => [a.k, Math.round(a.x), Math.round(a.z), +a.t.toFixed(1)]),
  strays: i => { if (i !== undefined && strayCl[i]) strayFly(strayCl[i].x, strayCl[i].z); return { lim: STRAY_N(), n, pending, cl: strayCl.map(c => [Math.round(c.x), Math.round(c.z), c.m]), cam: [Math.round(tx), Math.round(tz), Math.round(dist)] }; },
  popInfo: b => openInfo(b),
  popClose: () => closeInfo(),
  massPeak: () => { let b = 0, c0 = 0;
    for (let c = 0; c < NC; c++) if (SMA[c] > b) { b = SMA[c]; c0 = c; }
    return [c0 % GW, (c0 / GW) | 0, +b.toFixed(2)]; },
  mass: () => ({ k: +massInfo.k.toFixed(2), cells: massInfo.cells, hid: massInfo.hid, vis: perf.vis, ms: +massInfo.ms.toFixed(2) }),
  shadowMs: () => perf.shadow.toFixed(1),
  shRepairMs: () => perf.shRepair.toFixed(2),
  /* тени на видеокарте: сверка с процессорным расчётом (доля клеток, где маска разошлась) и время прохода с ожиданием видеокарты */
  shadowCompare: () => { if (!SHG.ok) return "нет WebGL2";
    gpuShadows();
    const px = new Uint8Array(GW * GH * 4);
    renderer.readRenderTargetPixels(shRT, 0, 0, GW, GH, px);
    const L = { az: 0, el: 0, sky: LIGHT.cur.sky.getHex() }, dx = LIGHT.cur.pos.x - CX, dz = LIGHT.cur.pos.z - CZ;
    L.az = Math.atan2(dx, -dz) * 180 / Math.PI;
    L.el = Math.atan2(LIGHT.cur.pos.y, Math.hypot(dx, dz)) * 180 / Math.PI;
    cpuShadows(L);
    let diff = 0, big = 0, on = 0;
    for (let c = 0; c < NC; c++) { const o = fo(c), a = shadowData[o + 3], g = px[o + 3];
      if (a > 128) on++;
      const d = Math.abs(a - g);
      if (d > 40) diff++;
      if (d > 160) big++; }
    return { cells: NC, shadowCpu: on, diff40: diff, diff160: big, share: +(diff / Math.max(1, on)).toFixed(3) }; },
  shadowSrc: cpu => { if (cpu) { cpuShadows(SH.L || LIGHT.L); shadowMat.map = shadowTex; } else if (SHG.ok) shadowMat.map = shRT.texture;
    shadowMat.needsUpdate = true;
    return cpu ? "процессор" : "видеокарта"; },   // сравнить на глаз
  shadowMasks: (x0, z0, w) => { const px = new Uint8Array(GW * GH * 4);
    renderer.readRenderTargetPixels(shRT, 0, 0, GW, GH, px);
    const g = [], c_ = [];   // участок w × w: маска видеокарты и процессора (после shadowCompare)
    for (let z = z0; z < z0 + w; z++) for (let x = x0; x < x0 + w; x++) { const o = fo(z * GW + x); g.push(px[o + 3]); c_.push(shadowData[o + 3]); }
    return { g, c: c_, h: Array.from({ length: w * w }, (_, i) => occluderH((z0 + ((i / w) | 0)) * GW + x0 + i % w) > 0.5 ? 1 : 0) }; },
  shadowState: () => ({ ok: SHG.ok,
    need: SHG.need,
    n: SHG.n,
    ms: +SHG.ms.toFixed(2),
    k: +LIGHT.k.toFixed(3),
    dir: shPassMat.uniforms.uDir.value.toArray().map(v => +v.toFixed(3)),
    tan: +shPassMat.uniforms.uTan.value.toFixed(3),
    op: +shadowMat.opacity.toFixed(3),
    map: shadowMat.map === shRT.texture ? "rt" : "cpu" }),
  shadowBench: n => { if (!SHG.ok) return "нет WebGL2";
    const gl = renderer.getContext();
    gl.finish();
    const t0 = performance.now();
    for (let i = 0; i < n; i++) gpuShadows();
    gl.finish();
    return +((performance.now() - t0) / n).toFixed(2); },
  shadowCpuMs: () => { const t0 = performance.now();
    cpuShadows(SH.L || LIGHT.L);
    const ms = performance.now() - t0;
    if (SHG.ok) SHG.need = true;
    return +ms.toFixed(1); },
  shadowCheck: () => { const a = shadowData.slice();
    computeShadows(SH.L);
    let diff = 0, big = 0;
    for (let i = 3; i < a.length; i += 4) { const d = Math.abs(a[i] - shadowData[i]); if (d > 2) diff++; if (d > 40) big++; }
    return { diff, big }; },
  shadowAt: (x, z) => shadowData[fo((z | 0) * GW + (x | 0)) + 3],
  shOp: () => shadowMat.opacity,
  sky: (ph, k) => { lightTo(skyOf(ph, k), true); },
  grade: k => { if (k !== undefined) renderer.toneMappingExposure = k; return renderer.toneMappingExposure; },
  yaw: v => { if (v !== undefined) { yaw = v; placeCam(); } return yaw; },
  _cam: cam,
  _mist: edgeMist,
  _THREE: THREE,
  give: (w, st) => { wood += w; stone += st; renderTools(); },
  hand: names => { if (names) { run.hand = names.filter(n => LIB[n]); sel = 0; renderTools(); }
    return run.hand.map(n => [n, LIB[n].art, LIB[n].tier]); },   // проверка значков кругов
  render: () => { updateHud(); draw(0); },
  camMin: v => { camMin = v; },
  vox: () => ({ ...VOX }),
  look: (x, z, d) => { tx = x; tz = z; dist = d; placeCam(); },
  toScreen: (x, z) => { const v = new THREE.Vector3(x, 0, z).project(cam), r = canvas.getBoundingClientRect();
    return [r.left + (v.x + 1) / 2 * r.width, r.top + (1 - v.y) / 2 * r.height]; },
  wallAt: (x, z) => PALHP[(z | 0) * GW + (x | 0)],
  tool: () => tool,
  wood: () => wood,
  jump: k => { run.night = k; startNight(); },
  front: () => { let b = -1, d = 1e9;
    for (let i = 0; i < n; i++) { const v = DIST[(Z[i] | 0) * GW + (X[i] | 0)]; if (v < d) { d = v; b = i; } }
    return b < 0 ? null : [X[b], Z[b], d]; },
  speed: v => { speed = v; if ($("speed")) $("speed").textContent = "×" + v; },
  act,
  hint: () => $("hint").textContent,
  state: () => ({ phase,
    n,
    pending,
    keepHP,
    kills,
    perf,
    // размеченная стена тоже в счёт: её строит бригада (sim/crews.js) — обучение демо не ждёт стройки
    logs: PALS.filter(c => PALHP[c] > 0).length + wallPlanned(),
    wood,
    stone,
    fires: fireList.length,
    mages: mages.map(m => Math.round(m.E)) }),
  setTool,
  openBuild,
  closeBuild,
  lastTool: () => lastTool,
  build: (k, x, z) => { const e = placeBuilding(k, x, z);
    if (terrainDirty) { buildTerrain(run.seed); terrainDirty = false; }
    computeFlow(false);
    computeBig();
    renderTools();
    return e || "ok"; },
  blds: () => BLDS.filter(b => !b.gone).map(b => ({ kind: b.kind,
    at: [b.x0, b.z0],
    alive: bAlive(b) + "/" + b.total,
    door: doorOf(b),
    sent: b.sent,
    got: b.got,
    lost: b.lost,
    cut: b.cut,
    idle: b.idle,
    down: b.down,
    forest: b.kind === "saw" ? forestNear(b) : null })),
  prof: () => { const o = { ...PROF }; for (const k in PROF) PROF[k] = 0; return o; },
  log: () => ({ dev: LOG.dev, who: LOG.who, off: LOG.off, queued: LOG.queue.length, fails: LOG.fails }), logFlush,
  carts: () => carts.length,
  vis: (x, z) => [Math.round(VIS[(z | 0) * GW + (x | 0)] / 2.55) / 100, LIT[(z | 0) * GW + (x | 0)]],   // проверка тьмы и света
  dbgB: () => BLDS.filter(b => !b.gone).map(b => [b.kind, b.fed, bWorks(b), Math.round(b.ghp || 0), b.x0, b.z0]),
  garrison: () => BLDS.filter(b => SUP[b.kind].men && !b.gone).map(b => [b.kind, Math.round(b.ghp), Math.round(b.gmax), menOf(b)]),
  hurtG: k => { for (const b of BLDS) if (SUP[b.kind].men) b.ghp *= k; },   // проверка гарнизонов
  trophies: () => [run.trophies || 0, run.fangs || 0],
  killAt: (x, z, big) => { const i = n++;
    X[i] = x;
    Z[i] = z;
    HP[i] = 0;
    KIND[i] = big ? 1 : 0;
    SRC[i] = 2;
    BRN[i] = 0;
    kill(i);
    return run.trophies; },   // проверка ловчего двора
  tvAt: (x, z, big, burn, go, vid) => { if (n >= N) return -1;
    const i = n++;
    X[i] = x;
    Z[i] = z;
    HP[i] = big ? BIG_HP : T_HP;
    SPD[i] = go ? CM * (big ? BIG_SPD : T_SPD[0] + Math.random() * (T_SPD[1] - T_SPD[0])) : 0;
    KIND[i] = big ? 1 : 0;
    BRN[i] = burn ? 99 : 0;
    SRC[i] = 1;
    ROT[i] = NaN;
    // вид (VIDY.*.id): здоровье и скорость вида
    RPX[i] = RTG[i] = NaN; HMUL[i] = 1; HPD[i] = 0; GRP[i] = 255; SECI[i] = -1; FRZ[i] = STN[i] = WET[i] = TARD[i] = 0; CAR[i] = HIT[i] = 0; vidySet(i, vid || 0);
    return i; },   // осмотр текстур тварей
  /* виды тварей (sim/vidy.js): сколько живых каждого вида, сколько ещё выйдет, гнёзда, горящая стена, подкопы, камни в полёте */
  vidy: () => { const alive = {}; for (let i = 0; i < n; i++) if (VID[i]) { const k = VKEY[VID[i]]; alive[k] = (alive[k] || 0) + 1; }
    const left = {}; for (let v = 1; v < VN; v++) if (VLEFT[v]) left[VKEY[v]] = VLEFT[v];
    return { alive, left, nests: NESTS.map(b => [b.kind, Math.round(b.nest.hp), b.nest.out]), wallFire: wfL.length, dig: digL.length, tun: digL.filter(c => TUN[c]).length, rocks: ROCKS.length }; },
  vidyRuin: i => vidyRuin(BLDS[i]), raid: () => (computeRaid(), RAD.filter(d => d !== LINF).length),
  mageE: () => mages.map(m => [Math.round(m.E), Math.round(m.max)]),
  drain: k => { for (const m of mages) m.E *= k; },
  tasty: () => tastyOf(),   // проверка святилища и дичи
  tarFire: i => { const b = BLDS.filter(q => q.kind === "tar")[i || 0]; if (b) igniteTar(b); return b ? b.fireT : null; },   // проверка смоляной ямы
  cap: r => capOf(r), addRes: (r, n) => addRes(r, n), setRes: (r, v) => { setRes(r, v); updateHud(); },   // проверка складов
  zone: (x, z) => (ensureZone(), ZONE[(z | 0) * GW + (x | 0)]), zoneEdgeN: () => (ensureZone(), zoneEdge.length),   // проверка зоны стройки
  info: b => openInfo(b === "keep" ? null : BLDS[b]), keepLv: () => keepLv, lv: i => bLv(BLDS[i]),   // проверка уровней
  tierSectors: () => { for (const c of PALS) { if (PALT[c] || PALHP[c] <= 0) continue;
      const a = Math.atan2(((c / GW) | 0) - CZ, c % GW - CX), t = 1 + (((a + Math.PI) / (Math.PI / 2)) | 0) % 4;
      PTIER[c] = t;
      PALHP[c] = TIERS[t].hp;
      wallChanged(c); }
    palDirty = true;
    return PALS.length; },   // проверка: четыре уровня стен по четвертям кольца
  keepHit: v => { keepHP = Math.max(1, keepHP - v); return [Math.round(keepHP), keepLevel]; },   // проверка осыпания замка
  breakB: (kind, frac) => { for (const b of BLDS) if (b.kind === kind && !b.gone) for (const c of b.cells) if (Math.random() < frac) breakPal(c);
    computeFlow(false); },   // проверка проломов
  voxTris: () => { let t = 0;
    for (const v of VOXB.values()) v.grp.traverse(o => { if (o.geometry && o.geometry.index) t += o.geometry.index.count / 3; });
    return t; },
  /* проверка частичного пересчёта: сравнить с полным на тех же стенах */
  checkFlow: () => { while (job) runJob(50);
    const a = DIST.slice(), b = FLXB.slice();
    flowField(DIST, FLX, FLZ, PCOST, false);
    flowField(scrI(0, 0), FLXB, FLZB, WCOST, false);
    let d1 = 0, d2 = 0;
    for (let c = 0; c < NC; c++) { if (a[c] !== DIST[c]) d1++; if (b[c] !== FLXB[c]) d2++; }
    return { diffSmall: d1, diffBig: d2 }; },
    food: () => (food(), [foodUse, foodCap, BLDS.filter(b => !b.gone && SUP[b.kind].eats).map(b => b.kind + (b.fed ? '+' : '-'))]),
    cartsInfo: () => carts.map(k => [Math.round(k.x), Math.round(k.z), Math.round(k.hp), CD[(k.z | 0) * GW + (k.x | 0)]]),
    report: () => run.report,
    lureAt: (x, z) => LD[(z | 0) * GW + (x | 0)],
    cartAt: (x, z) => CD[(z | 0) * GW + (x | 0)],
  kt: (x, z) => KT[(z | 0) * GW + (x | 0)],
  forAt: (x, z) => FOR[(z | 0) * GW + (x | 0)],
  cutAt: (x, z) => { const c = (z | 0) * GW + (x | 0); if (PALHP[c]) { breakPal(c); computeFlow(false); computeBig(); } },
  inside: r => { let s = 0, b = 0;
    for (let i = 0; i < n; i++) if (Math.hypot(X[i] - CX - 0.5, Z[i] - CZ - 0.5) < r) KIND[i] ? b++ : s++;
    return [s, b]; },
  tierAt: (x, z) => PTIER[(z | 0) * GW + (x | 0)],
  wcostAt: (x, z) => WCOST[(z | 0) * GW + (x | 0)],
  bigs: () => { const out = []; for (let i = 0; i < n; i++) if (KIND[i]) out.push([+X[i].toFixed(1), +Z[i].toFixed(1)]); return out; },
  probe: (cx, cz, w) => { /* ставит отрезок частокола поперёк дороги с щелью шириной w клеток посредине — для проверки */ const cells = [];
    for (let x = cx - 12; x <= cx + 12; x++) if (Math.abs(x - cx) > (w - 1) / 2 || !w) cells.push(cz * GW + x);
    for (const c of cells) if (PASS[c] && !PALHP[c]) { PALT[c] = 0; PTIER[c] = 1; PALHP[c] = maxHp(c); PALS.push(c); wallChanged(c); }
    palDirty = true;
    computeFlow(false);
    computeBig(); },
  bench: k => { let s = 0, d = 0;
    for (let j = 0; j < k && phase === "night"; j++) { let t = performance.now();
      step(1 / 30);
      runJob(5);
      s += performance.now() - t;
      t = performance.now();
      draw(1 / 30);
      d += performance.now() - t; }
    return { step: s / k, draw: d / k }; } };

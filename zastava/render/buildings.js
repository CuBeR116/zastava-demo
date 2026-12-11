"use strict";
/* Постройки и замок мелким вокселем, призраки при переносе. */

/* Постройки из мелкого вокселя (02.12.2026, облик — лист Codex, выбор автора; модель — vox-houses.js). Пока лесопилка.
   Меш — склейка граней с затенением в углах; пересобирается, только когда меняется состояние клеток (снесена или побита —
   по четвертям прочности), не чаще раза в 0,3 с. Снесённая клетка — пролом до цоколя. Топчак и пила крутятся, пока лесопилка
   работает; ночью окна, фонари и факелы светят. Каменоломня, ферма, вышка и караульня — с 02.12.2026; огонь жаровни
   мерцает. Сгоревшая (stateGrid burnt) — в пробе, в игре постройки пока не горят. */
const VOXM = { house: voxDwelling(), saw: voxSawmill(), quarry: voxQuarry(), farm: voxFarm(), tower: voxTower(), hut: voxHut(), outpost: voxOutpost(), store: voxStore(), tar: voxTar(), shrine: voxShrine(), hunt: voxHunt(), pasture: voxPasture(), trophy: voxTrophy(), archer: voxArcher(), shield: voxShield(), spear: voxShield(true), fire: voxEl("fire"), ice: voxEl("ice"), earth: voxEl("earth"), air: voxEl("air"), infirmary: voxInf(), camp: voxCamp(), canteen: voxCanteen(), market: voxMarket(), bank: voxBank(), drill: voxDrill(), tavern: voxTavern(), bakery: voxBakery(), smithy: voxSmithy() }, voxLit = new THREE.MeshLambertMaterial({ vertexColors: true }), voxGlow = new THREE.MeshBasicMaterial({ vertexColors: true });
/* Уровни I–III ресурсных построек — свой облик на каждом (08.12.2026, решено автором: «чтобы они отличались визуально»; правило —
   vox-houses.js, «уровни ресурсных построек»). Модель уровня строится при первом показе; у прочих построек — одна модель на все. */
const VOX_LV = { saw: voxSawmill, quarry: voxQuarry, farm: voxFarm, hunt: voxHunt, pasture: voxPasture,
  // ферма хмеля и виноградник — модель фермы с другой культурой на поле (08.12.2026)
  hops: lv => voxFarm(lv, { crop: "hops" }), vine: lv => voxFarm(lv, { crop: "grape" }), herb: lv => voxFarm(lv, { crop: "herbs" }) }, VOXL = {};
VOXM.hops = VOX_LV.hops(1); VOXM.vine = VOX_LV.vine(1); VOXM.herb = VOX_LV.herb(1);
// рудник, углежог и кожевня — пока обликом каменоломни, костра и дома охотника (заглушки; размеры участков те же)
VOXM.mine = VOXM.quarry; VOXM.coaler = VOXM.camp; VOXM.tannery = VOXM.hunt;
// пивоварня и винодельня — пока обликом пекарни и таверны (заглушки до своих моделей; размеры участков те же)
VOXM.brewery = VOXM.bakery; VOXM.winery = VOXM.tavern;
// плотницкая — своя модель кодом (09.12.2026, sim/crews.js)
VOXM.carp = voxCarp();
// скотный двор — своя модель: без запечённых животных, в большом дворе без своей изгороди (render/districts.js, 08.12.2026)
// большая ферма — участки без своей изгороди (render/districts.js, 08.12.2026)
/* Облик дома (09.12.2026, «чтобы игрок видел плоды своего труда»; модель — dwelling(o) в vox-houses.js): ступень, главное ремесло
   жильцов (b.fProf — утром, sim/folk.js), живут ли (b.fN), соседи-дома вплотную слева и справа (ряд — rowSnap, sim/build.js).
   Каждый облик собирается один раз (VOXL); смена облика дома перестраивает его меш — не больше HOUSE_SWAP домов за кадр
   (voxBuildings), чтобы утро с новыми ремёслами не встало рывком на телефоне. */
const HOUSE_SWAP = 2;
const rowNb = (b, dir) => BLDS.some(h => h !== b && h.kind === "house" && !h.gone && h.z0 === b.z0 && h.x0 === b.x0 + dir * b.size);
const houseLook = b => [bLv(b), b.fProf || "", b.fN > 0 ? 1 : 0, rowNb(b, -1) ? 1 : 0, rowNb(b, 1) ? 1 : 0].join(",");
// облик дома ещё и по местности забега (галерея, навес, сени — dwelling(o.biome))
function houseVox(b) { const k = b.vKey || (b.vKey = houseLook(b)), bi = biomeKey(), hk = "h" + bi + "," + k; if (VOXL[hk]) return VOXL[hk];
  const [lv, prof, lived, jw, je] = k.split(",");
  return VOXL[hk] = voxDwelling({ lv: +lv, prof: prof || null, lived: lived === "1", joinW: jw === "1", joinE: je === "1", biome: bi }); }
/* Облик по местности (11.12.2026, автор: «Летние постройки у нас более открытые же. А зимние более утепленные, а у степных, с защитой
   от ветра наверное»; выбран набор деталей поверх общих моделей — dress в ../vox-houses.js): каждая модель одевается под местность
   забега один раз при первом показе (DRESSED — по местности, ключ — сама модель); башни на стене, башни стихий, святилище, трофеи,
   костры и смола — как есть. Тёплым постройкам (DRESS_WARM) в снегах ставится труба с дымом. Меш — с палитрой местности (M.pal). */
const DRESS_SKIP = new Set(["wtower", "fire", "ice", "earth", "air", "shrine", "trophy", "camp", "coaler", "tar"]);
const DRESS_WARM = new Set(["saw", "hunt", "store", "infirmary", "canteen", "tavern", "bakery", "smithy", "bank", "carp", "shield", "spear", "farm", "hops", "vine", "herb", "pasture", "brewery", "winery", "tannery", "market"]);
const DRESSED = {};
const biomeKey = () => (typeof run !== "undefined" && run && BIOMES[run.biome] ? run.biome : "les");
function dressed(M, kind) { if (!M || DRESS_SKIP.has(kind)) return M; const bi = biomeKey(), c = DRESSED[bi] || (DRESSED[bi] = new WeakMap());
  let D = c.get(M); if (!D) c.set(M, D = voxDress(M, bi, { doors: kind !== "house", chimney: DRESS_WARM.has(kind) })); return D; }
function voxOf(b) { return dressed(voxOf0(b), b.kind); }
function voxOf0(b) { if (b.kind === "pasture") return voxPastureOf(b);
  if (b.kind === "house") return houseVox(b);
  // башня на стене — с лучниками на площадке (sim/towers.js)
  if (b.kind === "wtower") return wtowerVox(towerMen(b));
  // стрелковый двор, чьи лучники на башне, — помост пуст
  if (b.kind === "archer" && towerOf(b)) return WT_VOX.yard || (WT_VOX.yard = voxArcher({ men: false }));
  if (CROPS[b.kind] && distBig(distOf(b))) return voxFarmOpen(b);
  const f = VOX_LV[b.kind], lv = bLv(b); if (!f || lv === 1) return VOXM[b.kind];
  const k = b.kind + lv; return VOXL[k] || (VOXL[k] = f(lv)); }
const voxGeo = a => { const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(a.pos, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(a.nor, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(a.col, 3)); g.setIndex(a.idx); return geoSlim(g); };
const ghosts = {}; let pend = null, drag = null;   // вытягивание постройки из окна стройки — см. ghostOf
/* Главный замок — мелким вокселем (02.12.2026): 17 × 17 клеток, площадка на высоте KEEP.h, маги на ней по SPOTS.
   Осыпается ночью по прочности (решено автором 02.12.2026): уровень 0–4 — каждые 20 % потерянной; пять мешей считаются
   при загрузке (~0,2 с на ПК), в бою только переключаются — без рывка; новый уровень — град обломков с парапета.
   Утром прочность снова полная — замок целый. */
/* Облик по уровню крепости (10.12.2026, автор: «у улучшенной крепости внешний вид такой же»; модель — castle(lv) в
   ../vox-houses.js): пять мешей разрушения — на каждый уровень свои, считаются при первом показе уровня (~0,2 с: при
   загрузке — для уровня партии, при улучшении — для нового). */
let KEEPM = null, keepRuinM = [], keepLvShown = 0; const keepVox = new THREE.Group(), KEEP_LVM = {};
function keepModel(lv) { if (KEEP_LVM[lv]) return KEEP_LVM[lv]; const M = voxCastle(lv), ruins = [];
  for (let l = 0; l <= 4; l++) { const r = meshGrid(ruinGrid(M, l, KEEP.h * VOXP)), g = new THREE.Group();
    g.add(new THREE.Mesh(voxGeo(r.lit), voxLit));
    if (r.glow.idx.length) g.add(new THREE.Mesh(voxGeo(r.glow), voxGlow));
    g.visible = false;
    keepVox.add(g);
    ruins.push(g); }
  return KEEP_LVM[lv] = { M, ruins }; }
let keepLevel = 0;
function keepShow() { const lv = clamp(keepLv || 1, 1, 3); if (lv === keepLvShown) return;
  if (keepLvShown) for (const g of KEEP_LVM[keepLvShown].ruins) g.visible = false;
  const k = keepModel(lv); KEEPM = k.M; keepRuinM = k.ruins; keepLvShown = lv; keepRuinM.forEach((g, i) => { g.visible = i === keepLevel; }); }
keepShow();
keepVox.position.set(CX - KEEP.r, 0, CZ - KEEP.r); scene.add(keepVox);
function keepRuin() { keepShow(); const lv = phase === "night" && keepHP !== undefined ? clamp(Math.floor((1 - keepHP / keepMax()) * 5), 0, 4) : 0;
  if (lv === keepLevel) return;
  if (lv > keepLevel) SND.play("keep_crumble", { v: lv - 1 });   // крепость осыпается: ступень 1…4
  // обломки с парапета
  if (lv > keepLevel) for (let j = 0; j < 25 * (lv - keepLevel); j++) { const a = Math.random() * 2 * Math.PI, r = KEEP.r + 0.5;
    debris(CX + 0.5 + Math.cos(a) * r, KEEP.h + Math.random() * 2, CZ + 0.5 + Math.sin(a) * r, Math.cos(a) * (3 + Math.random() * 6), 4 + Math.random() * 6, Math.sin(a) * (3 + Math.random() * 6), 0.3 + Math.random() * 0.35, 1.6, L3(96, 88, 102)); }
  keepRuinM[keepLevel].visible = false; keepRuinM[lv].visible = true; keepLevel = lv; }
const VOXB = new Map();   // постройка → { grp, lit, glow, parts, sig, t }
/* Стройка по блокам (автор 09.12.2026: «здания не мгновенно появляются, а блок за блоком в воксельном варианте»): у новой
   постройки грани меша идут снизу вверх (riseSort: по высоте, внутри слоя — вразброс), и показывается их растущая доля
   (drawRange) — доска за доской, слой за слоем; на место каждой грани сверху падает кубик её цвета (riseTick). Подвижные части (пила, лук) встают в конце.
   Ход — b.rise, час игры (BUILD_H, data/balance.js; riseStep, sim/build.js): на паузе стройка стоит, пока строится — не работает. */
// нижняя доля видна сразу — поставленную на паузе постройку видно, хоть время и стоит
const RISE_MIN = 0.06, RISE_HEAR = { dist: 220, full: 110 }; let riseKnock = 0;
/* Блок падает на своё место (автор 09.12.2026: «чтобы блоки, которые появляются, ставились на те места, которые идут на
   строительство. И разные звуки при размещении блоков»): кубик цвета грани вылетает над местом будущей грани за RISE_FALL.t
   секунд игры до её появления и падает ровно на него (высота — по тяжести обломков, 49: h = 49·t²/2); грань встаёт, когда
   кубик долетел. Кубиков — не больше RISE_FALL.rate в секунду игры на постройку (на большой — через грань). Звук — по
   веществу вставшей грани: дерево — бревно (wall_put), камень — кладка (wall_up_stone, wall_up_hewn), изредка молоток
   (repair); тон чуть гуляет. Числа — ПРЕДЛОЖЕНО. */
const RISE_FALL = { t: 0.32, rate: 30, hammer: 0.1 };
/* Перенос (MOVE_K, data/balance.js): на старом месте остаётся двойник постройки (ghostMake) — те же грани в том же порядке;
   грань пропадает там, когда её кубик вылетел, и встаёт на новом месте, когда он долетел. Кубик летит дугой RISE_MOVE.t
   секунд игры (по дальности: от min до max, speed клеток в секунду); кубиков вдвое гуще, чем при стройке. ПРЕДЛОЖЕНО. */
const RISE_MOVE = { min: 0.45, max: 1.1, speed: 70, rate: 60 };
/* грань — четыре вершины и шесть индексов подряд (meshGrid); порядок граней — по нижней кромке, с разбросом в полтора слоя.
   a.q — середины и цвета граней в этом порядке: массивы меша после выгрузки в видеопамять освобождаются (geoSlim) */
function riseSort(a) { const n = a.idx.length / 6, key = new Float32Array(n), ord = new Uint32Array(n);
  for (let q = 0; q < n; q++) { const v0 = a.idx[q * 6] * 3; let y = 1e9;
    for (let k = 0; k < 4; k++) y = Math.min(y, a.pos[v0 + k * 3 + 1]);
    // разброс — от номера грани, не случайный: у двойника на старом месте порядок тот же
    const j = Math.sin(q * 12.9898) * 43758.5453; key[q] = y + (j - Math.floor(j)) * VOXS * 1.5; ord[q] = q; }
  ord.sort((p, q) => key[p] - key[q]);
  const idx = new Array(a.idx.length), P = new Float32Array(n * 3), C = new Float32Array(n * 3);
  for (let q = 0; q < n; q++) { const o = ord[q], v0 = a.idx[o * 6] * 3;
    for (let k = 0; k < 6; k++) idx[q * 6 + k] = a.idx[o * 6 + k];
    for (let j = 0; j < 3; j++) { let sp = 0, sc = 0;
      for (let k = 0; k < 4; k++) { sp += a.pos[v0 + k * 3 + j]; sc += a.col[v0 + k * 3 + j]; }
      P[q * 3 + j] = sp / 4; C[q * 3 + j] = sc / 4; } }
  a.idx = idx; a.q = { p: P, c: C, n }; return a; }
function ghostDrop(v) { if (!v.ghost) return; scene.remove(v.ghost.grp); v.ghost.grp.traverse(o => { if (o.geometry) o.geometry.dispose(); }); v.ghost = null; }
// двойник на старом месте: меш той же постройки в том же состоянии и порядке граней
function ghostMake(b, v, M) { const B = b.size, sig = v.sig, r = meshGrid(smokeCut(M, stateGrid(M, { dead: (i, j) => sig[j * B + i] === "x", shade: (i, j) => +sig[j * B + i] || 0 })), undefined, M.pal);
  const g = { grp: new THREE.Group(), lit: null, glow: null, T: clamp(Math.hypot(b.x0 - b.from[0], b.z0 - b.from[1]) / RISE_MOVE.speed, RISE_MOVE.min, RISE_MOVE.max) };
  for (const k of ["lit", "glow"]) { riseSort(r[k]); if (r[k].idx.length) { g[k] = new THREE.Mesh(voxGeo(r[k]), k === "lit" ? voxLit : voxGlow); g.grp.add(g[k]); } }
  g.grp.position.set(b.from[0], 0, b.from[1]); scene.add(g.grp); v.ghost = g; }
function riseTick(b, v) { const on = bRising(b) && !reduce, B = b.size;
  if (!on) { ghostDrop(v); if (v.rising) { v.rising = false; v.riseQ = null; v.riseN = v.riseS = undefined; for (const k of ["lit", "glow"]) if (v[k]) v[k].geometry.setDrawRange(0, Infinity); }
    return false; }
  v.rising = true; const fOf = r => RISE_MIN + (1 - RISE_MIN) * Math.min(1, r), f = fOf(b.rise);
  for (const k of ["lit", "glow"]) if (v[k]) v[k].geometry.setDrawRange(0, Math.floor(v[k].geometry.index.count / 6 * f) * 6);
  const Q = v.riseQ; if (!Q || !Q.n) return true;
  // кубики — для граней, что встанут через T секунд игры: вылетают сейчас; T — падение при стройке, перелёт при переносе
  const G = v.ghost, T = G ? G.T : RISE_FALL.t, per = HOUR_S * BUILD_H / (b.riseK || 1), ahead = fOf(b.rise + T / per), to = Math.floor(Q.n * ahead);
  const stride = Math.max(1, Math.ceil(Q.n / per / (G ? RISE_MOVE.rate : RISE_FALL.rate)));
  if (v.riseN === undefined || to < v.riseN) v.riseN = to;
  const h = 49 * T * T / 2, size = Math.max(0.3, VOXS * 1.5), fx = G ? b.from[0] - b.x0 : 0, fz = G ? b.from[1] - b.z0 : 0;
  for (let q = Math.max(v.riseN, to - 12 * stride); q < to; q++) if (q % stride === 0) { const x = b.x0 + Q.p[q * 3], y = Q.p[q * 3 + 1], z = b.z0 + Q.p[q * 3 + 2];
    // цвет ярче: обломок темнеет, пока летит (render/draw.js)
    const col = [Math.min(1, Q.c[q * 3] * 1.6), Math.min(1, Q.c[q * 3 + 1] * 1.6), Math.min(1, Q.c[q * 3 + 2] * 1.6)];
    // перенос: с того же места на старой постройке, дугой — тяжесть обломков 49, за T прилетает ровно на место
    if (G) debris(x + fx, y, z + fz, -fx / T, 49 * T / 2, -fz / T, size, T, col); else debris(x, y + h, z, 0, 0, 0, size, T, col); }
  v.riseN = to;
  // двойник: видны грани, чьи кубики ещё не вылетели
  if (G) for (const k of ["lit", "glow"]) if (G[k]) G[k].geometry.setDrawRange(Math.floor(G[k].geometry.index.count / 6 * ahead) * 6, Infinity);
  /* звук — когда грань встала, и только когда камера приближена к стройке (автор 09.12.2026: «слышно было только если приблизил
     экран к нему»): камера ниже RISE_HEAR.dist и стройка в кадре у его середины; от RISE_HEAR.dist до RISE_HEAR.full звук
     нарастает с тихого до полного (обычный вид — 520, ближе 50 не пускает). Один звук на все стройки разом, не чаще 0,16–0,36 с. */
  // молоток в звуках блоков — только пока рабочие не стучат сами (sim/crews.js, crewMenTick): дважды не стучит
  const now = Math.floor(Q.n * f), cx = b.x0 + B / 2, cz = b.z0 + B / 2;
  if (v.riseS !== undefined && now > v.riseS && time > riseKnock && dist < RISE_HEAR.dist && Math.hypot(cx - tx, cz - tz) < dist * 0.6) { riseKnock = time + 0.16 + Math.random() * 0.2;
    const q = now - 1, r = Q.c[q * 3], g = Q.c[q * 3 + 1], bl = Q.c[q * 3 + 2], mx = Math.max(r, g, bl), stoneQ = (mx - Math.min(r, g, bl)) / (mx + 1e-6) < 0.22;
    const name = Math.random() < (crewMenAt(b) ? 0 : RISE_FALL.hammer) ? "repair" : stoneQ ? (Math.random() < 0.5 ? "wall_up_stone" : "wall_up_hewn") : "wall_put";
    SND.play(name, { at: [cx, cz], rate: 0.85 + Math.random() * 0.4, vol: -3 - 18 * clamp((dist - RISE_HEAR.full) / (RISE_HEAR.dist - RISE_HEAR.full), 0, 1) }); }
  v.riseS = now;
  return true; }
/* Дым из трубы — живой (автор 09.12.2026: «можем ли анимировать дым с дымохода?»): в моделях дым запечён тремя кубиками над
   трубой (цвет 60 палитры — только дым; 30 — того же цвета тёсаный камень, его не трогать; ../vox-houses.js). В игре эти кубики из меша убираются (smokeCut), а над трубой поднимаются
   клубы — кубики, что растут, сносятся ветром и тают (voxSmoke, зовётся из draw до выгрузки слоя UN). Дымит только
   работающая постройка: строящаяся, разрушенная, простаивающая и закрытая на ночь — нет. Идёт игровым временем: на паузе
   стоит. Без движения (reduce) — дым остаётся запечённым. Числа — ПРЕДЛОЖЕНО. */
const SMOKE = { pal: 60, shades: 64, n: 5, T: 3.4, rise: 7, drift: 2.4, sway: 0.35, size: 2.2, grow: 1.5, night: 0.4 };
// кубики дыма модели и трубы: труба — нижний ряд каждой кучки дыма (кучки — по соседству в плане)
function smokeOf(M) { if (M.smoke) return M.smoke; const g = M.grid, vox = [], src = [];
  if (g) for (let y = 0; y < g.H; y++) for (let z = 0; z < g.D; z++) for (let x = 0; x < g.W; x++) if (g.get(x, y, z) % SMOKE.shades === SMOKE.pal) vox.push([x, y, z]);
  for (const [x, y, z] of vox) { let c = src.find(q => Math.abs(q.x0 - x) <= 6 && Math.abs(q.z0 - z) <= 6);
    if (!c) src.push(c = { x0: x, z0: z, y: y, sx: 0, sz: 0, n: 0 });
    if (y === c.y) { c.sx += x + 0.5; c.sz += z + 0.5; c.n++; } }
  return M.smoke = { vox, src: src.map(c => [c.sx / c.n * VOXS, c.y * VOXS, c.sz / c.n * VOXS]) }; }
function smokeCut(M, g) { if (!reduce) for (const [x, y, z] of smokeOf(M).vox) g.set(x, y, z, 0); return g; }
function voxSmoke() { if (reduce) return; const dim = phase === "night" ? SMOKE.night : 1;
  for (const [b, v] of VOXB) { const S = smokeOf(v.M).src; if (!S.length || b.gone || !bWorks(b) || b.idle || (phase === "night" && b.closed) || (grab && grab.b === b)) continue;
    // у каждой постройки свой сдвиг — трубы не дымят в такт
    const ph = (b.x0 * 0.37 + b.z0 * 0.61) % 1;
    for (const [sx, sy, sz] of S) for (let k = 0; k < SMOKE.n; k++) { const p = (time / SMOKE.T + k / SMOKE.n + ph) % 1;
      // клуб: всплывает, растёт, сносится ветром; у трубы появляется, наверху тает
      const sz_ = VOXS * SMOKE.size * (1 + SMOKE.grow * p) * Math.min(1, p / 0.08) * Math.min(1, (1 - p) / 0.25), c = (0.74 - 0.2 * p) * dim;
      const x = b.x0 + sx + SMOKE.drift * p * p + Math.sin(time * 1.3 + k * 2.1 + ph * 6) * SMOKE.sway * p, z = b.z0 + sz + Math.cos(time * 1.1 + k * 1.7 + ph * 6) * SMOKE.sway * p;
      UN.put(x - sz_ / 2, sy + SMOKE.rise * p, z - sz_ / 2, sz_, sz_, sz_, c, c, c * 1.02); } } }
function voxSig(b) { const H = bHp(b); let s = "";
  for (let j = 0; j < b.size; j++) for (let i = 0; i < b.size; i++) { const hp = PALHP[(b.z0 + j) * GW + b.x0 + i];
    s += hp <= 0 ? "x" : hp >= H * 0.8 ? "0" : hp >= H * 0.55 ? "1" : hp >= H * 0.3 ? "2" : "3"; }
  return s; }
function voxBuildings(real) {
  const seen = new Set();
  let swaps = 0;
  for (const b of BLDS) { if (b.kind === "house" && !b.gone && swaps < HOUSE_SWAP) { const k = houseLook(b); if (k !== b.vKey) { if (b.vKey) swaps++; b.vKey = k; } }
    const M = voxOf(b); if (!M || b.gone) continue; seen.add(b);
    let v = VOXB.get(b);
    // улучшили — облик другого уровня: старый меш долой, новый соберётся ниже
    if (v && v.M !== M) { ghostDrop(v); scene.remove(v.grp); v.grp.traverse(o => { if (o.geometry) o.geometry.dispose(); }); VOXB.delete(b); v = null; }
    if (!v) { v = { M, grp: new THREE.Group(), lit: null, glow: null, parts: [], sig: "", t: 9 }; scene.add(v.grp);
      for (const p of M.parts) { const r = meshGrid(partGrid(p), p.local, M.pal), pg = new THREE.Group();
        pg.position.set(p.pivot[0] * VOXS, p.pivot[1] * VOXS, p.pivot[2] * VOXS);
        pg.add(new THREE.Mesh(voxGeo(r.lit), voxLit));
        if (r.glow.idx.length) pg.add(new THREE.Mesh(voxGeo(r.glow), voxGlow));
        v.grp.add(pg);
        v.parts.push([pg, p]); }
      VOXB.set(b, v); }
    // стройка или перенос начались при готовом меше — пересобрать с гранями по порядку; двойник — на старом месте
    if (bRising(b) && !reduce && !v.riseQ) { v.sig = ""; v.t = 9; }
    const held = grab && grab.b === b;
    v.grp.position.set(held ? grab.nx : b.x0, held ? 0.8 + 0.15 * Math.sin(time * 8) : 0, held ? grab.nz : b.z0);   // в руке — приподнята
    const B = b.size; v.t += real;
    if (v.t > 0.3) { const sig = voxSig(b); if (sig !== v.sig) { v.sig = sig; v.t = 0;
      const r = meshGrid(smokeCut(M, stateGrid(M, { dead: (i, j) => sig[j * B + i] === "x", shade: (i, j) => +sig[j * B + i] || 0 })), undefined, M.pal);
      // новая постройка встаёт по блокам — грани по порядку снизу вверх
      if (bRising(b) && !reduce) { v.riseQ = riseSort(r.lit).q; riseSort(r.glow); ghostDrop(v); if (b.from) ghostMake(b, v, M); }
      for (const k of ["lit", "glow"]) { if (v[k]) { v.grp.remove(v[k]); v[k].geometry.dispose(); v[k] = null; }
        if (r[k].idx.length) { v[k] = new THREE.Mesh(voxGeo(r[k]), k === "lit" ? voxLit : voxGlow); v.grp.add(v[k]); } } } }
    const works = bWorks(b) && !b.idle, rising = riseTick(b, v);
    for (const [pg, p] of v.parts) { pg.visible = !rising && v.sig[p.cell[1] * B + p.cell[0]] !== "x"; if (!pg.visible || !works || reduce) continue;
      if (p.name === "bow" && b.aim !== undefined) { let d = b.aim - pg.rotation.y;
        d -= Math.round(d / (2 * Math.PI)) * 2 * Math.PI;
        pg.rotation.y += d * Math.min(1, real * 8); }   // к цели
      else pg.rotation[["x", "y", "z"][p.axis]] += real * p.speed; }
    if (phase === "night" && works) for (const [x, y, z, s, fire] of M.lights) { const i = Math.min(B - 1, (x / VOXP) | 0), j = Math.min(B - 1, (z / VOXP) | 0);
      if (v.sig[j * B + i] === "x") continue; const f = fire === "fire" && !reduce ? 0.8 + Math.random() * 0.4 : 1;   // огонь жаровни мерцает
      if (fire === "ether") gput(b.x0 + x * VOXS, y * VOXS, b.z0 + z * VOXS, 6 * s, 0.08, 0.28, 0.55); else gput(b.x0 + x * VOXS, y * VOXS, b.z0 + z * VOXS, 5 * s * f, 0.32 * f, (fire ? 0.15 : 0.18) * f, 0.06 * f); } }
  for (const [b, v] of VOXB) if (!seen.has(b)) { ghostDrop(v); scene.remove(v.grp);
    v.grp.traverse(o => { if (o.geometry) o.geometry.dispose(); });
    VOXB.delete(b); }
  keepRuin();
  // источники этера — кристаллы (render/ether.js)
  etherDraw();
  // окна, фонари и факелы замка
  if (phase === "night") for (const [x, y, z, s, fire] of KEEPM.lights) { const f = fire && !reduce ? 0.8 + Math.random() * 0.4 : 1;
    gput(CX - KEEP.r + x * VOXS, y * VOXS, CZ - KEEP.r + z * VOXS, 5 * s * f, 0.32 * f, (fire ? 0.15 : 0.18) * f, 0.06 * f); }
  voxGlow.color.setScalar(phase === "night" ? 1 : 0.4); }

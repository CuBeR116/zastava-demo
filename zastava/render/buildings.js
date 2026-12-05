"use strict";
/* Постройки и замок мелким вокселем, призраки при переносе. */

/* Постройки из мелкого вокселя (02.12.2026, облик — лист Codex, выбор автора; модель — vox-houses.js). Пока лесопилка.
   Меш — склейка граней с затенением в углах; пересобирается, только когда меняется состояние клеток (снесена или побита —
   по четвертям прочности), не чаще раза в 0,3 с. Снесённая клетка — пролом до цоколя. Топчак и пила крутятся, пока лесопилка
   работает; ночью окна, фонари и факелы светят. Каменоломня, ферма, вышка и караульня — с 02.12.2026; огонь жаровни
   мерцает. Сгоревшая (stateGrid burnt) — в пробе, в игре постройки пока не горят. */
const VOXM = { house: voxDwelling(), saw: voxSawmill(), quarry: voxQuarry(), farm: voxFarm(), tower: voxTower(), hut: voxHut(), outpost: voxOutpost(), store: voxStore(), tar: voxTar(), shrine: voxShrine(), hunt: voxHunt(), pasture: voxPasture(), trophy: voxTrophy(), archer: voxArcher(), shield: voxShield(), spear: voxShield(true), fire: voxEl("fire"), ice: voxEl("ice"), earth: voxEl("earth"), air: voxEl("air"), infirmary: voxInf(), camp: voxCamp(), canteen: voxCanteen(), market: voxMarket(), bank: voxBank(), drill: voxDrill(), tavern: voxTavern(), bakery: voxBakery(), smithy: voxSmithy() }, voxLit = new THREE.MeshLambertMaterial({ vertexColors: true }), voxGlow = new THREE.MeshBasicMaterial({ vertexColors: true });
const voxGeo = a => { const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(a.pos, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(a.nor, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(a.col, 3)); g.setIndex(a.idx); return g; };
const ghosts = {}; let pend = null, drag = null;   // вытягивание постройки из окна стройки — см. ghostOf
/* Главный замок — мелким вокселем (02.12.2026): 17 × 17 клеток, площадка на высоте KEEP.h, маги на ней по SPOTS.
   Осыпается ночью по прочности (решено автором 02.12.2026): уровень 0–4 — каждые 20 % потерянной; пять мешей считаются
   при загрузке (~0,2 с на ПК), в бою только переключаются — без рывка; новый уровень — град обломков с парапета.
   Утром прочность снова полная — замок целый. */
const KEEPM = voxCastle(), keepVox = new THREE.Group(), keepRuinM = [];
for (let l = 0; l <= 4; l++) { const r = meshGrid(ruinGrid(KEEPM, l, KEEP.h * VOXP)), g = new THREE.Group();
  g.add(new THREE.Mesh(voxGeo(r.lit), voxLit));
  if (r.glow.idx.length) g.add(new THREE.Mesh(voxGeo(r.glow), voxGlow));
  g.visible = !l;
  keepVox.add(g);
  keepRuinM.push(g); }
keepVox.position.set(CX - KEEP.r, 0, CZ - KEEP.r); scene.add(keepVox);
let keepLevel = 0;
function keepRuin() { const lv = phase === "night" && keepHP !== undefined ? clamp(Math.floor((1 - keepHP / keepMax()) * 5), 0, 4) : 0;
  if (lv === keepLevel) return;
  if (lv > keepLevel) SND.play("keep_crumble", { v: lv - 1 });   // крепость осыпается: ступень 1…4
  // обломки с парапета
  if (lv > keepLevel) for (let j = 0; j < 25 * (lv - keepLevel); j++) { const a = Math.random() * 2 * Math.PI, r = KEEP.r + 0.5;
    debris(CX + 0.5 + Math.cos(a) * r, KEEP.h + Math.random() * 2, CZ + 0.5 + Math.sin(a) * r, Math.cos(a) * (3 + Math.random() * 6), 4 + Math.random() * 6, Math.sin(a) * (3 + Math.random() * 6), 0.3 + Math.random() * 0.35, 1.6, L3(96, 88, 102)); }
  keepRuinM[keepLevel].visible = false; keepRuinM[lv].visible = true; keepLevel = lv; }
const VOXB = new Map();   // постройка → { grp, lit, glow, parts, sig, t }
function voxSig(b) { const H = bHp(b); let s = "";
  for (let j = 0; j < b.size; j++) for (let i = 0; i < b.size; i++) { const hp = PALHP[(b.z0 + j) * GW + b.x0 + i];
    s += hp <= 0 ? "x" : hp >= H * 0.8 ? "0" : hp >= H * 0.55 ? "1" : hp >= H * 0.3 ? "2" : "3"; }
  return s; }
function voxBuildings(real) {
  const seen = new Set();
  for (const b of BLDS) { const M = VOXM[b.kind]; if (!M || b.gone) continue; seen.add(b);
    let v = VOXB.get(b);
    if (!v) { v = { grp: new THREE.Group(), lit: null, glow: null, parts: [], sig: "", t: 9 }; scene.add(v.grp);
      for (const p of M.parts) { const r = meshGrid(partGrid(p), p.local), pg = new THREE.Group();
        pg.position.set(p.pivot[0] * VOXS, p.pivot[1] * VOXS, p.pivot[2] * VOXS);
        pg.add(new THREE.Mesh(voxGeo(r.lit), voxLit));
        if (r.glow.idx.length) pg.add(new THREE.Mesh(voxGeo(r.glow), voxGlow));
        v.grp.add(pg);
        v.parts.push([pg, p]); }
      VOXB.set(b, v); }
    const held = grab && grab.b === b;
    v.grp.position.set(held ? grab.nx : b.x0, held ? 0.8 + 0.15 * Math.sin(time * 8) : 0, held ? grab.nz : b.z0);   // в руке — приподнята
    const B = b.size; v.t += real;
    if (v.t > 0.3) { const sig = voxSig(b); if (sig !== v.sig) { v.sig = sig; v.t = 0;
      const r = meshGrid(stateGrid(M, { dead: (i, j) => sig[j * B + i] === "x", shade: (i, j) => +sig[j * B + i] || 0 }));
      for (const k of ["lit", "glow"]) { if (v[k]) { v.grp.remove(v[k]); v[k].geometry.dispose(); v[k] = null; }
        if (r[k].idx.length) { v[k] = new THREE.Mesh(voxGeo(r[k]), k === "lit" ? voxLit : voxGlow); v.grp.add(v[k]); } } } }
    const works = bWorks(b) && !b.idle;
    for (const [pg, p] of v.parts) { pg.visible = v.sig[p.cell[1] * B + p.cell[0]] !== "x"; if (!pg.visible || !works || reduce) continue;
      if (p.name === "bow" && b.aim !== undefined) { let d = b.aim - pg.rotation.y;
        d -= Math.round(d / (2 * Math.PI)) * 2 * Math.PI;
        pg.rotation.y += d * Math.min(1, real * 8); }   // к цели
      else pg.rotation[["x", "y", "z"][p.axis]] += real * p.speed; }
    if (phase === "night" && works) for (const [x, y, z, s, fire] of M.lights) { const i = Math.min(B - 1, (x / VOXP) | 0), j = Math.min(B - 1, (z / VOXP) | 0);
      if (v.sig[j * B + i] === "x") continue; const f = fire === "fire" && !reduce ? 0.8 + Math.random() * 0.4 : 1;   // огонь жаровни мерцает
      if (fire === "ether") gput(b.x0 + x * VOXS, y * VOXS, b.z0 + z * VOXS, 6 * s, 0.08, 0.28, 0.55); else gput(b.x0 + x * VOXS, y * VOXS, b.z0 + z * VOXS, 5 * s * f, 0.32 * f, (fire ? 0.15 : 0.18) * f, 0.06 * f); } }
  for (const [b, v] of VOXB) if (!seen.has(b)) { scene.remove(v.grp);
    v.grp.traverse(o => { if (o.geometry) o.geometry.dispose(); });
    VOXB.delete(b); }
  keepRuin();
  // окна, фонари и факелы замка
  if (phase === "night") for (const [x, y, z, s, fire] of KEEPM.lights) { const f = fire && !reduce ? 0.8 + Math.random() * 0.4 : 1;
    gput(CX - KEEP.r + x * VOXS, y * VOXS, CZ - KEEP.r + z * VOXS, 5 * s * f, 0.32 * f, (fire ? 0.15 : 0.18) * f, 0.06 * f); }
  voxGlow.color.setScalar(phase === "night" ? 1 : 0.4); }

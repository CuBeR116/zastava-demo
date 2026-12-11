"use strict";
/* Зона стройки, обзор и тьма, костёр. */

/* Зона стройки (решено автором 02.12.2026: «при стройке показывать, где можно строить; аванпост показывает, докуда сможет»):
   круг вокруг крепости (ZONE_KEEP) и вокруг каждого целого аванпоста (zone × 1 / 1,25 / 1,5 по уровню). Круги сливаются
   плавно: где круг аванпоста касается края зоны, граница не обрывается, а раздаётся на треть–половину радиуса (гладкое
   объединение расстояний, ZONE_K — его ширина). Стены и постройки — только внутри. Пересчёт — при стройке, сносе, переносе
   и улучшении аванпоста и утром (за ночь аванпост могли разбить). */
const ZONE_KEEP = 75, ZONE_K = 0.8;
let ZONE = new Uint8Array(NC), zoneEdge = [], zoneDirty = true;
const zoneR = b => SUP.outpost.zone * [1, 1.25, 1.5][bLv(b) - 1];
function zoneOf(excl) { const Z = new Uint8Array(NC), src = [[CX + 0.5, CZ + 0.5, ZONE_KEEP]];
  for (const b of BLDS) if (b.kind === "outpost" && !b.gone && b !== excl && bStands(b)) src.push([b.x0 + b.size / 2, b.z0 + b.size / 2, zoneR(b)]);
  let x0 = GW, x1 = 0, z0 = GH, z1 = 0;
  for (const [x, z, r] of src) { const m = r * 1.4;
    x0 = Math.min(x0, x - m);
    x1 = Math.max(x1, x + m);
    z0 = Math.min(z0, z - m);
    z1 = Math.max(z1, z + m); }
  x0 = Math.max(0, x0 | 0); z0 = Math.max(0, z0 | 0); x1 = Math.min(GW - 1, Math.ceil(x1)); z1 = Math.min(GH - 1, Math.ceil(z1));
  for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) { let f = 1e9;
    for (const [sx, sz, r] of src) { const d = Math.hypot(x + 0.5 - sx, z + 0.5 - sz) - r, k = ZONE_K * Math.min(r, SUP.outpost.zone);
      if (f > 1e8) { f = d; continue; } const h = Math.max(k - Math.abs(f - d), 0) / k; f = Math.min(f, d) - h * h * k / 4; }   // гладкий минимум
    if (f <= 0) Z[z * GW + x] = 1; }
  return Z; }
/* Зона на земле — светло-зелёным (решено автором 02.12.2026: «зону показывать тем, что земля светло-зелёная под ней»):
   прозрачный слой над землёй, внутри — лёгкая заливка, по краю — плотнее. Виден, когда в руке стройка, тянут или переносят
   постройку, открыты кнопки над ней. */
const zoneData = new Uint8Array(NC * 4), zoneTex = new THREE.DataTexture(zoneData, GW, GH, THREE.RGBAFormat);
zoneTex.magFilter = THREE.LinearFilter; zoneTex.minFilter = THREE.LinearFilter; zoneTex.generateMipmaps = false; zoneTex.colorSpace = THREE.SRGBColorSpace;
const zonePlane = new THREE.Mesh(new THREE.PlaneGeometry(GW, GH).rotateX(-Math.PI / 2).translate(GW / 2, 0.08, GH / 2),
  new THREE.MeshBasicMaterial({ map: zoneTex, transparent: true, depthWrite: false }));
zonePlane.renderOrder = 2; zonePlane.visible = false; scene.add(zonePlane);
function ensureZone() { if (!zoneDirty) return; zoneDirty = false; ZONE = zoneOf(null); zoneEdge = [];
  for (let z = 1; z < GH - 1; z++) for (let x = 1; x < GW - 1; x++) { const c = z * GW + x;
    if (ZONE[c] && (!ZONE[c - 1] || !ZONE[c + 1] || !ZONE[c - GW] || !ZONE[c + GW])) zoneEdge.push(c); }
  zoneData.fill(0);
  for (let c = 0; c < NC; c++) if (ZONE[c]) { const o = ((GH - 1 - ((c / GW) | 0)) * GW + (c % GW)) * 4;
    zoneData[o] = 150;
    zoneData[o + 1] = 230;
    zoneData[o + 2] = 120;
    zoneData[o + 3] = 46; }
  for (const c of zoneEdge) { const o = ((GH - 1 - ((c / GW) | 0)) * GW + (c % GW)) * 4;
    zoneData[o] = 190;
    zoneData[o + 1] = 255;
    zoneData[o + 2] = 160;
    zoneData[o + 3] = 150; }
  zoneTex.needsUpdate = true; }
function ringAt(cx, cz, R, col) { const n = Math.round(2 * Math.PI * R / 1.6);
  for (let k = 0; k < n; k++) { const a = k / n * 2 * Math.PI, x = cx + Math.cos(a) * R, z = cz + Math.sin(a) * R, xi = x | 0, zi = z | 0;
    if (xi < 0 || zi < 0 || xi >= GW || zi >= GH) continue; const c = zi * GW + xi;
    UN.put(x - 0.45, HT[c] + CAN[c] + 0.05, z - 0.45, 0.9, 0.25, 0.9, ...col); } }
const campLight = b => SUP.camp.light * (1 + 0.25 * (bLv(b) - 1)), campSight = b => SUP.camp.sight * (1 + 0.25 * (bLv(b) - 1));
const sightOf = b => b.kind === "camp" ? campSight(b) : b.kind === "outpost" ? 55 : b.size / 2 + 18;
function computeVis() { VIS.fill(0); LIT.fill(0);
  const add = (cx, cz, R, lit) => { const F = 10;
    for (let z = Math.max(0, Math.floor(cz - R)); z <= Math.min(GH - 1, Math.ceil(cz + R)); z++) for (let x = Math.max(0, Math.floor(cx - R)); x <= Math.min(GW - 1, Math.ceil(cx + R)); x++) {
    const d = Math.hypot(x + 0.5 - cx, z + 0.5 - cz);
    if (d > R) continue;
    const c = z * GW + x, v = Math.min(255, Math.round(255 * (R - d) / F));
    if (v > VIS[c]) VIS[c] = v;
    if (lit && d < lit) LIT[c] = 1; } };
  add(CX + 0.5, CZ + 0.5, 95, 0);
  for (const b of BLDS) if (!b.gone) add(b.x0 + b.size / 2, b.z0 + b.size / 2, sightOf(b), b.kind === "camp" && bWorks(b) && !(b.coldT > time) ? campLight(b) : 0);
  for (const c of PALS) if (PALHP[c] > 0 && PALT[c] !== 2) add(c % GW + 0.5, ((c / GW) | 0) + 0.5, 9, 0);
  for (const [x, z] of SQ.spots()) add(x, z, 16, 0);   // отряд в поле видит вокруг себя
  for (let c = 0; c < NC; c++) darkData[(GH - 1 - ((c / GW) | 0)) * GW + (c % GW)] = 255 - VIS[c];
  darkTex.needsUpdate = true; }
/* Сигнал костра: твари вошли в круг света — жаровня вспыхивает, гарнизоны в круге sight 10 с бьют на треть чаще. */
function campTick(dt) { for (const b of BLDS) { if (b.kind !== "camp" || b.gone || !bWorks(b)) continue;
    if (b.alarmT > 0) b.alarmT -= dt;
    if ((b.ct = (b.ct || 0) - dt) > 0) continue;
    b.ct = 0.5;
    const cx = b.x0 + b.size / 2, cz = b.z0 + b.size / 2, L2 = campLight(b) ** 2;
    let seen = false;
    for (let i = 0; i < n && !seen; i++) { const dx = X[i] - cx, dz = Z[i] - cz; if (dx * dx + dz * dz < L2 && HP[i] > 0) seen = true; }
    if (seen && !(b.alarmT > 0)) { b.alarmT = 10;
      SND.play("camp_horn", { at: [cx, cz] });
      hint(`<b>Сигнал у костра:</b> твари на подходе — гарнизоны рядом 10 с бьют чаще.`);
      const S2 = campSight(b) ** 2;
      for (const o of BLDS) if (SUP[o.kind].men && !o.gone && (o.x0 + o.size / 2 - cx) ** 2 + (o.z0 + o.size / 2 - cz) ** 2 < S2) o.alertT = 10; } } }

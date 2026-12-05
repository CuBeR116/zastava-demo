"use strict";
/* Маги и Страж — фигурки; отряды (zastava-squads.js). */

// маги — на углах крепости, страж — на четвёртом
const ETHER = 0x7fd4ff, SPOTS = [[-5, -5], [5, -5], [-5, 5], [5, 5]];
const ringMat = () => new THREE.MeshBasicMaterial({ color: ETHER, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
/* Маги и Страж — фигурки из мелкого вокселя (02.12.2026, облик — лист Codex, выбор автора; модель — vox-mages.js).
   Две позы: покой и сбор круга (пока маг собирает — поза сбора, кольцо этера над головой). Стоят лицом наружу, на сборе —
   поворачиваются к цели. Светящиеся акценты (огонёк, медь, кристалл, руны) днём приглушены, как окна построек. */
function figureObj(M, at) { const g = new THREE.Group(), pose = {};
  for (const k of ["idle", "cast"]) { const p = new THREE.Group();
    p.add(new THREE.Mesh(voxGeo(M[k].lit), voxLit));
    if (M[k].glow.idx.length) p.add(new THREE.Mesh(voxGeo(M[k].glow), voxGlow));
    p.visible = k === "idle"; g.add(p); pose[k] = p; }
  g.position.set(CX + 0.5 + at[0], KEEP.h, CZ + 0.5 + at[1]);
  g.rotation.y = Math.atan2(at[0], at[1]);
  scene.add(g);
  return { g, pose, face: g.rotation.y, lights: { idle: M.idle.lights, cast: M.cast.lights } }; }
function figurePose(o, job, real) { const cast = !!job; o.pose.idle.visible = !cast; o.pose.cast.visible = cast;
  const want = job ? Math.atan2(job.x - o.g.position.x, job.z - o.g.position.z) : o.face;
  let d = want - o.g.rotation.y;
  d -= Math.round(d / (2 * Math.PI)) * 2 * Math.PI;
  o.g.rotation.y += reduce ? d : d * Math.min(1, real * 6);
  if (phase !== "night" || !o.lights) return;
  const a = o.g.rotation.y, c = Math.cos(a), s = Math.sin(a), P = o.g.position;   // ночью акцент светится: огонёк, медь, кристалл, руны
  for (const [x, y, z, k, col] of o.lights[cast ? "cast" : "idle"]) { const f = reduce ? 1 : 0.85 + Math.random() * 0.3;
    gput(P.x + x * c + z * s, P.y + y, P.z - x * s + z * c, 5 * k * f, col[0] * f, col[1] * f, col[2] * f); } }
const mageObj = SQUAD.map(([name], i) => { const o = figureObj(mageMeshes(name), SPOTS[i]);
  const ring = new THREE.Mesh(new THREE.RingGeometry(2.4, 3.2, 32).rotateX(-Math.PI / 2), ringMat());
  ring.position.y = 11.5;
  ring.visible = false;
  o.g.add(ring);
  o.ring = ring;
  return o; });
const wardObj = figureObj(guardMesh(), SPOTS[3]);
/* отряды гарнизонов в поле — ./zastava-squads.js; фигурка бойца — латник Стража */
const SQ = initSquads({ THREE, scene, GW, GH, PASS, PALHP, PALT, BID, center: [CX + 0.5, CZ + 0.5], figure: guardMesh().idle, voxGeo, voxLit, voxGlow,
  phase: () => phase, blds: () => BLDS, cr: () => ({ X, Z, HP, KIND, SECI, n }), men: b => menOf(b), reach: b => sqReach(b),
  active: b => bWorks(b) && b.ghp > 0 && hungerK(b) > 0, visDirty: () => { visDirty = true; }, ground: (x, y) => groundAt(x, y),
  toScreen: (x, y, z) => { const v = new THREE.Vector3(x, y, z).project(cam);
    if (v.z > 1) return null;
    const r = canvas.getBoundingClientRect();
    return [r.left + (v.x + 1) / 2 * r.width, r.top + (1 - v.y) / 2 * r.height]; }, hint: h => hint(h), reduce: () => reduce });
const wardRing = new THREE.Mesh(new THREE.RingGeometry(1.6, 2.2, 24).rotateX(-Math.PI / 2), ringMat()); wardRing.position.set(CX + 0.5 + SPOTS[3][0], KEEP.h + 1, CZ + 0.5 + SPOTS[3][1]); scene.add(wardRing);

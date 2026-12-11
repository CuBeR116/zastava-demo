"use strict";
/* Источники этера на поле: голубые кристаллы (sim/ether.js). */

/* Кристаллы — гранёные столбики из земли, гроздью: голубая сердцевина светится сама, края темнее. Взятый источник (в зоне
   стройки) ночью светит ярче; гроздь мельчает с тем, что осталось; иссякший — серые обломки. Меш — один на источник, строится
   при первом показе (новый забег — заново). */
const ETH_CORE = new THREE.MeshBasicMaterial({ color: 0x7fd4ff }), ETH_EDGE = new THREE.MeshLambertMaterial({ color: 0x4690e6 }),
  ETH_DEAD = new THREE.MeshLambertMaterial({ color: 0x5a5866 });
const ETH_GEO = new THREE.CylinderGeometry(0, 1, 1, 5).translate(0, 0.5, 0), ETH_BASE = new THREE.CylinderGeometry(1, 1.15, 1, 5).translate(0, 0.5, 0);
let ethMesh = [], ethSeed = null;
function etherBuild() { for (const m of ethMesh) scene.remove(m.g); ethMesh = []; ethSeed = run.seed;
  for (const s of run.ether || []) { const g = new THREE.Group(), R = rng((s.x * 73856093) ^ (s.z * 19349663)), parts = [];
    for (let k = 0; k < 7; k++) { const a = R() * 6.2832, r = k ? 1.2 + R() * 2.6 : 0, h = k ? 3 + R() * 4 : 8, w = 0.7 + R() * 0.6;
      const tip = new THREE.Mesh(ETH_GEO, ETH_CORE), base = new THREE.Mesh(ETH_BASE, ETH_EDGE);
      for (const m of [tip, base]) { m.position.set(Math.cos(a) * r, 0, Math.sin(a) * r); m.rotation.set((R() - 0.5) * 0.5, R() * 6.28, (R() - 0.5) * 0.5); }
      base.scale.set(w, h * 0.55, w); tip.scale.set(w, h, w); tip.position.y = h * 0.5; g.add(base, tip); parts.push(tip, base); }
    g.position.set(s.x + 0.5, 0, s.z + 0.5); scene.add(g); ethMesh.push({ g, s, parts, k: -1 }); } }
function etherDraw() { if (!run || !run.ether) return; if (ethSeed !== run.seed || ethMesh.length !== run.ether.length) etherBuild();
  for (const m of ethMesh) { const s = m.s, k = s.left > 0 ? 0.45 + 0.55 * s.left / s.max : 0.35;
    if (Math.abs(k - m.k) > 0.01) { m.k = k; m.g.scale.setScalar(k); if (s.left <= 0) for (const p of m.parts) p.material = ETH_DEAD; }
    // ночью светится; взятый — ярче
    if (phase === "night" && s.left > 0) { const t = etherTaken(s) ? 1 : 0.5, f = reduce ? 1 : 0.85 + 0.15 * Math.sin(time * 2 + s.x);
      gput(s.x + 0.5, 4 * k, s.z + 0.5, 9 * k * t * f, 0.08, 0.28, 0.55); } }
  ETH_CORE.color.setHex(phase === "night" ? 0x9fe0ff : 0x7fd4ff); }

"use strict";
/* Картинка видов тварей (VIDY, sim/vidy.js; цвета — «ДИЗАЙН — игра.md», «Виды тварей», [предложено] 03.12.2026): оттенок тела
   по виду, крылья летучих, след красной гончей, земля подкопов, гнёзда, камни метателей, огонь по стене. Зовёт render/draw.js. */

// линейные цвета видов: [вид] — оттенок тела (умножается на узор модели, как BODY)
const VCOL = [null, L3(178, 26, 20), L3(26, 64, 40), L3(22, 18, 16), L3(118, 108, 138), L3(96, 68, 42), L3(84, 78, 72), L3(64, 42, 78), L3(236, 242, 240), L3(236, 104, 24),
  // местности: поджигатель, панцирный, морозный, ледяной, скалолаз, обвальщик
  L3(118, 42, 22), L3(196, 156, 96), L3(52, 84, 150), L3(186, 226, 244), L3(150, 72, 44), L3(112, 86, 74)];
// скрытные на снегу — белые (VIDY_LAND.snow.white)
const VWHITE = L3(228, 234, 240);
const VTAR = L3(150, 58, 12), VWING = L3(44, 30, 56), VDIRT = L3(92, 70, 48), VHOLE = L3(30, 22, 18), VNEST = L3(46, 30, 34), VTWIG = L3(92, 66, 44), VEGG = L3(190, 120, 230);
// общий массив под цвет — put копирует сразу
const VBC = [0, 0, 0];
function vBody(v, i) { const c = VCOL[v];
  // мокрая — блеск: короткая вспышка на спине у каждой в свой миг
  if (v === 2) { const g = 1 + 2.2 * Math.max(0, Math.sin(time * 2.6 + i * 1.7)) ** 12; VBC[0] = c[0] * g; VBC[1] = c[1] * g; VBC[2] = c[2] * g * 1.1; return VBC; }
  // смоляная — рыжие прожилки тлеют: оттенок дышит от чёрного к рыжему
  if (v === 3) { const k = 0.18 + 0.16 * Math.sin(time * 2.2 + i * 2.3); for (let j = 0; j < 3; j++) VBC[j] = c[j] + (VTAR[j] - c[j]) * k; return VBC; }
  if (v === 4 && run && run.biome === "snow") return VWHITE;
  // огненная — шкура из пламени: мерцает от рыжего к жёлтому
  if (v === 9) { const k = 0.5 + 0.5 * Math.sin(time * 9 + i * 1.3); VBC[0] = c[0] * (1.1 + 0.4 * k); VBC[1] = c[1] * (1 + 1.2 * k); VBC[2] = c[2]; return VBC; }
  return c; }
/* множитель цвета своей модели вида (слой VKL с оттенком 1): горит — тон огня, мокрая — блеск, смоляная — тлеет, огненная —
   мерцает, скрытная на снегу — светлее (белая) */
const VM1 = [1, 1, 1], VMB = [0, 0, 0];
function vMul(v, i, burning) { if (burning) { const k = (i + (frameN >> 1)) & 1; VMB[0] = 1.6; VMB[1] = 0.7 + 0.2 * k; VMB[2] = 0.35; return VMB; }
  if (v === 2) { const g = 1 + 1.8 * Math.max(0, Math.sin(time * 2.6 + i * 1.7)) ** 12; VMB[0] = VMB[1] = g; VMB[2] = g * 1.1; return VMB; }
  if (v === 3) { const k = 0.5 + 0.5 * Math.sin(time * 2.2 + i * 2.3); VMB[0] = 1 + 0.5 * k; VMB[1] = 1 + 0.2 * k; VMB[2] = 1; return VMB; }
  if (v === 9) { const k = 0.5 + 0.5 * Math.sin(time * 9 + i * 1.3); VMB[0] = 1.05 + 0.25 * k; VMB[1] = 1 + 0.4 * k; VMB[2] = 1; return VMB; }
  if (v === 4 && run && run.biome === "snow") { VMB[0] = 1.25; VMB[1] = 1.3; VMB[2] = 1.32; return VMB; }
  return VM1; }
// крылья летучей: две плоские перепонки по бокам, машут
function vWings(qx, py, qz, a, i) { const f = Math.sin(time * 14 + i * 1.3), px = -Math.sin(a), pz = Math.cos(a), y = py + 0.45 + 0.22 * f;
  for (const s of [-1, 1]) VXL.put(qx - 0.5 + px * s * 0.55, y + 0.12 * f * f, qz - 0.5 + pz * s * 0.55, 0.55, 0.06, 0.55, ...VWING); }
// след красной гончей: три тающих красных кубика позади (при «меньше движения» не рисуется — render/draw.js)
function vTrail(qx, qz, a) { const bx = -Math.cos(a), bz = -Math.sin(a);
  for (let k = 1; k <= 3; k++) { const s = 0.62 - 0.14 * k; UN.put(qx - 0.5 + bx * 0.55 * k, 0.2, qz - 0.5 + bz * 0.55 * k, s, s * 0.5, s, 0.9 - 0.2 * k, 0.06, 0.03); } }
function vidyDraw(x0, x1, z0, z1) { const inV = (x, z) => x >= x0 && x <= x1 && z >= z0 && z <= z1;
  bossDraw();
  // подкопы: земля у стены растёт с подкопом, готовый — тёмная нора
  for (const c of digL) { const x = c % GW, z = (c / GW) | 0; if (!DIG[c] || !inV(x, z)) continue;
    const k = Math.min(1, DIG[c] / digNeed(c));
    VXL.put(x, 0, z, 1.3, 0.2 + 0.7 * k, 1.3, ...VDIRT);
    if (TUN[c]) VXL.put(x, 0.02, z, 0.7, 0.3, 0.7, ...VHOLE); }
  // гнёзда: тёмный ком из веток и тел, в нём светятся яйца
  for (const b of NESTS) { if (!b.nest) continue; const cx = b.x0 + b.size / 2, cz = b.z0 + b.size / 2; if (!inV(cx, cz)) continue;
    // ком — из комков веток и тел разной высоты вокруг середины; растёт с возрастом гнезда (g)
    const g = Math.min(1, 0.4 + b.nest.age / (NEST.grow * 3)), r = b.size * 0.28 * g, hT = 0.5 + 0.9 * g;
    for (let j = 0; j < 9; j++) { const a = j * 2.4 + b.x0, rr = r * (0.2 + 0.6 * ((j * 0.37) % 1)), w = r * (0.45 + 0.35 * ((j * 0.61) % 1));
      VXL.put(cx - 0.5 + Math.cos(a) * rr, 0, cz - 0.5 + Math.sin(a) * rr, w, hT * (0.5 + 0.5 * ((j * 0.73) % 1)), w, ...(j % 3 ? VNEST : VTWIG)); }
    for (let j = 0; j < 4; j++) { const t = j * 1.57 + b.x0, ex = cx - 0.5 + Math.cos(t) * r * 0.35, ez = cz - 0.5 + Math.sin(t) * r * 0.35;
      VXL.put(ex, hT * 0.75, ez, 0.35, 0.45, 0.35, ...VEGG); gput(ex, hT + 0.3, ez, 3, 0.25, 0.08, 0.35 * (0.7 + 0.3 * Math.sin(time * 3 + j))); } }
  // камни метателей — по дуге
  for (const r of ROCKS) { const k = r.t / r.T, x = r.x0 + (r.tx - r.x0) * k, z = r.z0 + (r.tz - r.z0) * k, y = 1.5 + Math.sin(k * Math.PI) * 14;
    UN.put(x - 0.85, y, z - 0.85, 0.7, 0.7, 0.7, 0.32, 0.3, 0.28); }
  // огонь по стене (смоляные): языки по высоте стены и свет
  for (let j = 0; j < wfL.length; j++) { const c = wfL[j], x = c % GW, z = (c / GW) | 0; if (!inV(x, z)) continue;
    // языки шире бревна (иначе прячутся в нём), два на клетку: у низа и выше по стене до верха
    const h = wallHt(c);
    for (let k = 0; k < 2; k++) { const f = FIREC[(Math.random() * 4) | 0], w = 1.1 + Math.random() * 0.5;
      UN.put(x - 0.5 + (Math.random() - 0.5) * 0.6, k ? h * (0.3 + 0.6 * Math.random()) : Math.random() * h * 0.3, z - 0.5 + (Math.random() - 0.5) * 0.6, w, 0.8 + Math.random() * 2.4, w, ...f); }
    gput(x, h * 0.6, z, 12, 0.26, 0.1, 0.02); } }

/* ---------- большие твари (sim/boss.js) ---------- */
const BCOL = { ram: L3(84, 80, 88), queen: L3(126, 58, 150), silencer: L3(232, 240, 238), jumper: L3(160, 64, 40) };
// тело: загонная ×2,2 (VF[3]); прыгун в полёте — по дуге; таран с открытой спиной — спина горит
function bossBody(i, qx, qz, a, walk, ph, burning) { const o = BOSSD.get(VA[i]); if (!o) return; const V = VIDY.jumper;
  let y = 0; if (o.key === "jumper" && o.st === 2) { const k = Math.min(1, (time - o.f0) / V.fly); y = Math.sin(k * Math.PI) * 18; }
  if (o.key === "jumper" && o.st === 1) y = -0.4;
  const c = burning ? BURNC[frameN & 1] : BCOL[o.key];
  // своя модель (VKL); горит — тоном огня
  VKL[VID[i]].put(qx - 2.4, y, qz - 2.4, ...(burning ? vMul(0, i, true) : VM1), a, 0, o.key === "jumper" && o.st > 0 ? 0 : walk, ph);
  if (o.key === "ram" && o.open > time) { const k = 0.6 + 0.4 * Math.sin(time * 12); gput(qx - Math.cos(a) * 1.5, 4.5, qz - Math.sin(a) * 1.5, 16, 0.5 * k, 0.22 * k, 0.03); }
  if (o.key === "silencer") gput(qx, 3, qz, 14, 0.03, 0.3, 0.28);
  // матку в толпе видно только вблизи — над ней светится, когда камера ближе 120
  if (o.key === "queen" && dist < 120) gput(qx, 5, qz, 12, 0.3, 0.06, 0.4); }
const bossRing = (x, z, r, col, m) => { for (let k = 0; k < m; k++) { const t = k / m * 6.283 + time * 0.4; UN.put(x - 0.5 + Math.cos(t) * r, 0.15, z - 0.5 + Math.sin(t) * r, 0.6, 0.15, 0.6, ...col); } };
// кольцо глушителя, круг падения прыгуна; полоса здоровья сверху (касание — камера к твари)
function bossDraw() { for (const o of BOSSD.values()) {
    if (o.key === "silencer") bossRing(o.x, o.z, VIDY.silencer.r, [0.1, 0.55, 0.5], 48);
    if (o.key === "jumper" && o.st >= 1 && o.st <= 2) { const p = 0.5 + 0.5 * Math.sin(time * 10); bossRing(o.tx, o.tz, VIDY.jumper.r, [0.9 * p + 0.1, 0.08, 0.05], 28); bossRing(o.tx, o.tz, VIDY.jumper.r * 0.5, [0.9 * p + 0.1, 0.08, 0.05], 16); } }
  bossHud(); }
const bossBox = document.createElement("div"); bossBox.className = "bossbar"; (document.getElementById("stage") || document.getElementById("app")).appendChild(bossBox);
{ const st = document.createElement("style");
  st.textContent = `.bossbar{position:absolute;top:64px;right:8px;z-index:9;display:flex;flex-direction:column;gap:4px;pointer-events:auto}
.bossbar span{display:flex;align-items:center;gap:5px;padding:2px 6px 2px 3px;border-radius:12px;background:#2a1410e0;border:1.5px solid #d07050;cursor:pointer;font:700 12px var(--f-ui,system-ui);color:#ffe2d2}
.bossbar img{width:24px;height:24px}.bossbar i{display:block;width:44px;height:7px;border-radius:4px;background:#00000080;overflow:hidden}.bossbar i b{display:block;height:100%;background:linear-gradient(90deg,#ff5a3a,#ffb04a)}`;
  document.head.appendChild(st); }
bossBox.addEventListener("pointerdown", e => { const el = e.target.closest("span[data-b]"); if (!el) return; e.stopPropagation(); e.preventDefault();
  const o = BOSSD.get(+el.dataset.b); if (o) strayFly(o.x, o.z); });
let bossKey = "";
function bossHud() { const L = phase === "night" ? [...BOSSD.entries()] : [];
  const key = L.map(([id, o]) => id + ":" + Math.round(10 * o.hp / o.max)).join(",");
  if (key === bossKey) return; bossKey = key;
  bossBox.innerHTML = L.map(([id, o]) => `<span data-b="${id}" title="${VIDY[o.key].ru} — коснитесь, камера к ней"><img src="${ICON["v_" + o.key] || ICON.skull}" alt="${VIDY[o.key].ru}"><i><b style="width:${Math.max(0, Math.round(100 * o.hp / o.max))}%"></b></i></span>`).join(""); }

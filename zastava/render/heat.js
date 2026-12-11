"use strict";
/* Метки последних тварей, глаза во тьме и видимость тварей; сетка стройки. */

const gridU = { uC: { value: new THREE.Vector2() }, uR: { value: 20 }, uBad: { value: 0 } };
const gridMesh = new THREE.Mesh(new THREE.PlaneGeometry(GW, GH).rotateX(-Math.PI / 2).translate(GW / 2, 0.08, GH / 2), new THREE.ShaderMaterial({
  uniforms: gridU, transparent: true, depthWrite: false,
  vertexShader: "varying vec2 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xz; gl_Position = projectionMatrix * viewMatrix * w; }",
  fragmentShader: `uniform vec2 uC; uniform float uR; uniform float uBad; varying vec2 vW;
    void main(){ vec2 f = fract(vW / ${SNAP.toFixed(1)}); vec2 e = min(f, 1.0 - f) * ${SNAP.toFixed(1)}; float d = min(e.x, e.y);
      float line = 1.0 - smoothstep(0.03, 0.11, d); float fade = 1.0 - smoothstep(uR * 0.45, uR, length(vW - uC));
      float a = line * fade * 0.5; if (a < 0.01) discard;
      gl_FragColor = vec4(mix(vec3(0.96, 0.92, 0.78), vec3(1.0, 0.45, 0.35), uBad), a); }` }));
gridMesh.frustumCulled = false; gridMesh.visible = false; gridMesh.renderOrder = 3; scene.add(gridMesh);
/* Метки последних тварей (автор 10.12.2026: «Маленькие, одиночные твари почти невидимы ни с компа, ни с тлф»; «Давай уберем
   тепловую карту и 3 вариант попробуем» — тепловой след 04.12.2026 снят). Под конец ночи — все вышли и живых не больше STRAY_N() —
   твари собираются в кучки (в STRAY.r клеток друг от друга); над кучкой — череп с числом, кучка за краем экрана — та же метка
   у края со стрелкой в её сторону. Касание метки — камера летит к кучке за STRAY.fly с и опускается не выше STRAY.d.
   Меток — не больше STRAY.max (самые большие кучки). Числа — ПРЕДЛОЖЕНО. */
/* Видимость тварей (автор 10.12.2026, демо 30 минут: «Ночью тварей не видно. Темно прям»):
   - px / bigPx — не меньше стольких пикселей на экране: вблизи тварь своего размера, издали кубик растёт (до max раз);
   - lift — ночью тело чуть светится (своё свечение поверх тьмы на земле);
   - во тьме (за светом построек) тварь не рисуют — там видны её глаза: две алые точки поверх темноты, не меньше eyePx пикселей,
     не больше eyes штук за кадр (дальше — через одну). Числа — ПРЕДЛОЖЕНО. */
const TV_SEE = { px: 4, bigPx: 7, max: 6, lift: 0.8, eyePx: 3, eyes: 20000, eyeK: 0.45 };
const EYE_P = new Float32Array(TV_SEE.eyes * 3), EYE_S = new Float32Array(TV_SEE.eyes), eyeGeo = new THREE.BufferGeometry();
eyeGeo.setAttribute("position", new THREE.BufferAttribute(EYE_P, 3).setUsage(THREE.DynamicDrawUsage));
eyeGeo.setAttribute("aSize", new THREE.BufferAttribute(EYE_S, 1).setUsage(THREE.DynamicDrawUsage));
// uK — яркость глаз: толпа во тьме не должна сливаться в огненные реки (было 1 — сливалась)
const eyeU = { uScale: { value: 400 }, uMin: { value: 4 }, uK: { value: 0.45 } };
const eyeMesh = new THREE.Points(eyeGeo, new THREE.ShaderMaterial({ uniforms: eyeU, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true,
  vertexShader: "attribute float aSize; uniform float uScale, uMin; void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_PointSize = clamp(aSize * uScale / -mv.z, uMin, 40.0); gl_Position = projectionMatrix * mv; }",
  fragmentShader: "uniform float uK; void main(){ vec2 p = gl_PointCoord - 0.5; float e = min(length(p - vec2(-0.2, 0.0)), length(p - vec2(0.2, 0.0))); float a = 1.0 - smoothstep(0.08, 0.2, e); if (a < 0.02) discard; gl_FragColor = vec4(vec3(1.0, 0.22, 0.1) * a * uK, 1.0); }" }));
eyeMesh.frustumCulled = false; eyeMesh.renderOrder = 11; scene.add(eyeMesh);   // поверх тьмы (9) и мглы у края (10), как огни
let eyeN = 0;
// глаза твари во тьме (render/draw.js, цикл тварей)
const eyePut = (x, z, big) => { if (eyeN >= TV_SEE.eyes) return; const k = eyeN * 3; EYE_P[k] = x; EYE_P[k + 1] = big ? 1.4 : 0.6; EYE_P[k + 2] = z; EYE_S[eyeN++] = big ? 2 : 0.9; };
// перед циклом тварей: размер кубика под экран, свечение тела, глаза — заново
function seePrep() { const ppc = canvas.clientHeight / (2 * dist * Math.tan(cam.fov * Math.PI / 360));
  TV_SEE.s = clamp(TV_SEE.px / (0.9 * ppc), 1, TV_SEE.max); TV_SEE.sb = clamp(TV_SEE.bigPx / (2.2 * ppc), 1, TV_SEE.max);
  CR.U.uLift.value = phase === "night" ? TV_SEE.lift : 0; eyeN = 0;
  const dpr = renderer.getPixelRatio(); eyeU.uScale.value = canvas.clientHeight * dpr / (2 * Math.tan(cam.fov * Math.PI / 360)); eyeU.uMin.value = TV_SEE.eyePx * dpr; eyeU.uK.value = TV_SEE.eyeK; }
function seeFlush() { eyeGeo.setDrawRange(0, eyeN); eyeGeo.attributes.position.needsUpdate = true; eyeGeo.attributes.aSize.needsUpdate = true; eyeMesh.visible = eyeN > 0; }
const STRAY = { r: 14, max: 8, fly: 0.6, d: 200 };
// метки ближе стольких пикселей на экране сливаются в одну (у края в одну сторону ложились друг на друга)
const STRAY_PX = 40;
// 3000 тварей — 30, 6000 — 60, 10 000 и больше — 80 (порог прежнего теплового следа)
const STRAY_N = () => Math.max(30, Math.min(80, Math.round(N * 0.01)));
let strayT = 9, straySaid = -1, strayCl = [], strayFlyS = null;
const strayBox = document.createElement("div");
strayBox.className = "strays";
document.getElementById("app").appendChild(strayBox);
{ const st = document.createElement("style");
  st.textContent = `.strays span{position:fixed;z-index:9;display:flex;align-items:center;gap:3px;padding:2px 9px 2px 5px;transform:translate(-50%,-50%);
  border-radius:14px;border:1.5px solid #ffb59a;color:#ffe9dc;font:700 14px var(--f-ui,system-ui);white-space:nowrap;cursor:pointer;
  background:radial-gradient(circle at 40% 35%,#7a2a22,#3a0d0a 75%);box-shadow:0 0 10px #ff5a3a88,0 2px 5px #000b;animation:strayP 1s ease-in-out infinite alternate}
.strays img{width:20px;height:20px}
.strays i{display:inline-block;width:0;height:0;border-left:6px solid transparent;border-right:6px solid transparent;border-bottom:9px solid #ffb59a}
@keyframes strayP{to{box-shadow:0 0 18px #ff7a4acc,0 2px 5px #000b}}
.strays span.al{background:radial-gradient(circle at 40% 35%,#8a6a1a,#3a2608 75%);border-color:#ffd88a;box-shadow:0 0 10px #ffc04a88,0 2px 5px #000b}
.strays span.al i{border-bottom-color:#ffd88a}
@media (prefers-reduced-motion:reduce){.strays span{animation:none}}`;
  document.head.appendChild(st); }
// касание метки — к кучке (поле под меткой касание не получает)
strayBox.addEventListener("pointerdown", e => { const el = e.target.closest("span[data-i]"); if (!el) return;
  e.stopPropagation(); e.preventDefault(); const c = strayItems[+el.dataset.i]; if (c) strayFly(c.x, c.z); });
function strayFly(x, z) { strayFlyS = { x0: tx, z0: tz, d0: dist, x1: x, z1: z, d1: Math.min(dist, STRAY.d), t: 0 }; SND.play("token"); }
const strayV = new THREE.Vector3();
/* Тревоги со стрелкой (автор 10.12.2026: «Есть уведомления, что твари стены перелезут сейчас, но нет стрелки, а где. И если
   грызут здания, то тоже нет уведомления»): где твари лезут на стену (climb) и где грызут постройку (bite) — метка над местом,
   за краем экрана — у края со стрелкой; касание — камера туда. Одно место (в ALERT.r клеток) — одна метка: пока там лезут или
   грызут, она держится, затихло — гаснет через ALERT.life с. Меток тревоги — не больше ALERT.max. Отмечает move (sim/horde.js).
   Числа — ПРЕДЛОЖЕНО. */
const ALERT = { life: 6, r: 24, max: 6 };
// тревоги видов тварей (sim/vidy.js): гнездо, подкоп, камни метателей, смоляные подожгли стену — значок вида и подпись
const AL_IC = { nest: "v_nest", dig: "v_dig", rock: "v_throw", tar: "v_tar", fire: "v_fire", frost: "v_frost", fall: "v_fall", ram: "v_ram", queen: "v_queen", silencer: "v_silencer", jumper: "v_jumper" }, AL_RU = { nest: "гнездо тварей", dig: "подкоп под стену", rock: "метатели бьют постройку", tar: "смоляные подожгли стену", fire: "огненные жгут частокол", frost: "морозные погасили костёр", fall: "обвальщики роют гряду", ram: "таран", queen: "матка", silencer: "глушитель", jumper: "прыгун" };
let ALERTS = [], biteSaid = -1, strayItems = [];
function alertAt(k, x, z) { if (phase !== "night") return;
  const a = ALERTS.find(q => q.k === k && (q.x - x) ** 2 + (q.z - z) ** 2 < ALERT.r * ALERT.r);
  if (a) { a.t = ALERT.life; return; }
  if (ALERTS.length >= ALERT.max) return;
  ALERTS.push({ k, x, z, t: ALERT.life });
  if (k === "bite" && biteSaid !== run.night) { biteSaid = run.night;
    hint("<b>Твари грызут постройку.</b> Где — метка, за краем экрана — стрелка у края; коснитесь — камера туда."); } }
function strayTick(real) {
  if (strayFlyS) { const f = strayFlyS, k0 = (f.t = Math.min(1, f.t + real / STRAY.fly)), k = k0 * k0 * (3 - 2 * k0);
    tx = f.x0 + (f.x1 - f.x0) * k; tz = f.z0 + (f.z1 - f.z0) * k; dist = f.d0 + (f.d1 - f.d0) * k; placeCam();
    if (f.t >= 1) strayFlyS = null; }
  const on = phase === "night" && !pending && n > 0 && n <= STRAY_N();
  if (!on) strayCl = [];
  else { if (straySaid !== run.night) { straySaid = run.night;
      hint(`<b>Тварей осталось ${fmt(n)}.</b> Над ними — метки с черепом; коснитесь метки у края — камера полетит к ним.`); }
    // кучки — раз в 0,25 с: тварь — в первую кучку ближе STRAY.r, иначе новая; середина — среднее
    if ((strayT += real) >= 0.25) { strayT = 0; const cl = [], R2 = STRAY.r * STRAY.r;
      for (let i = 0; i < n; i++) { let c = null;
        for (const q of cl) if ((q.x - X[i]) ** 2 + (q.z - Z[i]) ** 2 < R2) { c = q; break; }
        if (!c) { c = { x: X[i], z: Z[i], sx: 0, sz: 0, m: 0 }; cl.push(c); }
        c.sx += X[i]; c.sz += Z[i]; c.m++; }
      for (const c of cl) { c.x = c.sx / c.m; c.z = c.sz / c.m; }
      strayCl = cl.sort((a, b) => b.m - a.m).slice(0, STRAY.max); } }
  // тревоги гаснут; днём их нет
  if (phase !== "night") ALERTS = []; else { for (const a of ALERTS) a.t -= real; ALERTS = ALERTS.filter(a => a.t > 0); }
  strayItems = strayCl.map(c => ({ x: c.x, z: c.z, m: c.m, ic: ICON.skull, k: "s" }))
    .concat(ALERTS.map(a => ({ x: a.x, z: a.z, m: 0, ic: a.k === "climb" ? ICON.palisade : AL_IC[a.k] ? ICON[AL_IC[a.k]] || ICON.house : ICON.house, k: a.k })));
  if (!strayItems.length) { if (strayBox.childElementCount) strayBox.innerHTML = ""; return; }
  // каждый кадр — на экран; сверху шапка, снизу часы и кнопки — туда метки не ставим
  const r = canvas.getBoundingClientRect(), W = r.width, H = r.height, cx = W / 2, cy = H / 2, mx = 40, myT = 70, myB = 150;
  // колонка магов: днём .mgl, ночью .mgn — какая видна
  const mgEl = [...document.querySelectorAll(".mgn, .mgl")].find(e => e.getBoundingClientRect().width), mgR = mgEl && mgEl.getBoundingClientRect();
  const P = strayItems.map((c, i) => { strayV.set(c.x, 3, c.z).project(cam);
    let x = (strayV.x + 1) / 2 * W, y = (1 - strayV.y) / 2 * H, ang = 0; const behind = strayV.z > 1;
    if (behind) { x = 2 * cx - x; y = 2 * cy - y; }
    const inside = !behind && x > mx && x < W - mx && y > myT && y < H - myB;
    if (!inside) { const dx = x - cx, dy = y - cy, kx = dx > 0 ? (W - mx - cx) / dx : dx < 0 ? (mx - cx) / dx : Infinity, ky = dy > 0 ? (H - myB - cy) / dy : dy < 0 ? (myT - cy) / dy : Infinity, k = Math.min(kx, ky);
      x = cx + dx * k; y = cy + dy * k; ang = Math.atan2(dy, dx) * 180 / Math.PI + 90; }
    // слева сверху — колонка магов: метку — из-под неё (как метки стороны орды, lib/zastava-ui.js)
    if (mgR && mgR.width && x < mgR.right - r.left + 30 && y < mgR.bottom - r.top + 14) { if (y <= myT + 1) x = mgR.right - r.left + 30; else y = mgR.bottom - r.top + 14; }
    return { i, x, y, ang, inside, m: c.m, ic: c.ic, k: c.k }; });
  // метки одного вида ближе STRAY_PX на экране — одна (у черепов — общее число); полёт — к первой (самой большой кучке)
  const G = [];
  for (const p of P) { const g = G.find(q => q.k === p.k && (q.x - p.x) ** 2 + (q.y - p.y) ** 2 < STRAY_PX * STRAY_PX); if (g) g.m += p.m; else G.push({ ...p }); }
  // метки разного вида в одном месте — одна под другой, а не поверх
  for (let j = 1; j < G.length; j++) for (let q = 0; q < j; q++) if (Math.abs(G[q].x - G[j].x) < 44 && Math.abs(G[q].y - G[j].y) < 30) G[j].y = G[q].y + 32;
  while (strayBox.children.length < G.length) strayBox.appendChild(document.createElement("span"));
  while (strayBox.children.length > G.length) strayBox.lastChild.remove();
  G.forEach((g, j) => { const el = strayBox.children[j], key = `${g.k}|${g.inside ? "" : g.ang.toFixed(0)}|${g.m}`;
    if (el.dataset.k !== key) { el.dataset.k = key; el.classList.toggle("al", g.k !== "s");
      el.innerHTML = `${g.inside ? "" : `<i style="transform:rotate(${g.ang.toFixed(0)}deg)"></i>`}<img src="${g.ic}" alt="${g.k === "s" ? "тварей" : g.k === "climb" ? "лезут на стену" : AL_RU[g.k] || "грызут постройку"}">${g.m || ""}`;
      el.title = g.k === "climb" ? "твари лезут на стену — коснитесь, камера туда" : g.k === "bite" ? "твари грызут постройку — коснитесь, камера туда" : AL_RU[g.k] ? AL_RU[g.k] + " — коснитесь, камера туда"
        : g.inside ? `здесь тварей: ${g.m}` : `тварей: ${g.m} — коснитесь, камера полетит к ним`; }
    el.dataset.i = g.i;
    el.style.left = (r.left + g.x).toFixed(0) + "px"; el.style.top = (r.top + g.y).toFixed(0) + "px"; }); }

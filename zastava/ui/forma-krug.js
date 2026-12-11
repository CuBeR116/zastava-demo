"use strict";
/* Собранный круг — кругом из Конструктора автора, с анимацией: как он рисуется (автор 07.12.2026: «когда игрок соберёт
   заклинание, покажется заклинание из моего конструктора с анимацией, как он рисуется»).
   Рисует сам Конструктор: его код (копия — data/konstruktor.html, обновлять python tools/sync_konstruktor.py) грузится один
   раз и считается в песочнице без страницы — как в Арты/Новелла/_инструменты/круги/gen_spells.mjs: интерфейсу Конструктора
   подставлена заглушка, берутся только состояние S и svg(). Знаки круга — хэш узлов, поэтому круг — запись именно этого
   заклинания: другой рисунок, вещество, сила — другие знаки.

   Узлы — из шага мастерской, по образцам движка (engine/magic.js: «Иней», «Огненный шар», «Каменный шип»…), ПРЕДЛОЖЕНО:
   - камень — земля, твёрдая, 1500 кг/м³, «двигать» (яма и вал — земля, сдвинутая с места, не созданная); масса — клетки
     рисунка × 0,2 × 0,2 м × глубина ямы (0,3 + 0,3 × сила) м;
   - вода — вода, жидкая, «создать», 20 °C; объём — как в игре: клетки × 0,04 м² × (0,3 + 0,3 × сила) м;
   - огонь — пламя 900 °C, «создать» (как «Огненный шар»); объём — клетки × 0,04 м² × 0,4 м;
   - холод — вода при −20 °C, «создать» (как «Иней»): тонкий слой, клетки × 0,04 м² × 0,05 м;
   - смола — МОЯ ДОГАДКА, в каноне смолы нет («круг пишет только стихии»): земля в жидкой фазе, 1050 кг/м³, «создать»;
   - рост — эфир «связать» со ступенью «живое сложное» (дерево; как LIFE в движке), круг — ступени 4;
   - движение — воздух «двигать» со скоростью (сверху — 15 м/с, ладонь — 19, шар — 15 + 2 × сила; вал — без узла:
     земля встаёт сама), плюс эфир «связать» и служебные узлы (земля 1 кг «разделить») до 3, 5 или 7 узлов.
   Форма вещества: сверху — естественная, вал и ладонь — пластина, шар — сфера (оболочка — «оболочка»). */
const KRUG = { api: null, wait: null };
/* код Конструктора — один раз, лениво; заглушка на любые обращения к странице */
function krugApi() {
  if (KRUG.api) return Promise.resolve(KRUG.api);
  if (KRUG.wait) return KRUG.wait;
  KRUG.wait = fetch("zastava/data/konstruktor.html").then(r => r.text()).then(html => {
    const code = html.slice(html.indexOf("<script>") + 8, html.lastIndexOf("</script>"));
    const stub = () => new Proxy(function () {}, {
      get: (t, k) => (k === Symbol.toPrimitive ? () => "" : k === "value" ? "" : k === "classList" ? { toggle() {}, add() {}, remove() {}, contains() { return false; } } : stub()),
      set: () => true, apply: () => stub() });
    const names = ["document", "window", "localStorage", "navigator", "Blob", "URL", "FileReader", "setTimeout", "setInterval", "requestAnimationFrame",
      "alert", "confirm", "prompt", "addEventListener", "getComputedStyle", "matchMedia", "Image", "location", "history"];
    const f = new window.Function(...names, code + "\n;return { S, svg };");
    KRUG.api = f(...names.map(() => stub()));
    return KRUG.api; }).catch(e => { KRUG.wait = null; throw e; });
  return KRUG.wait; }
/* узлы Конструктора из шага мастерской (s — fStep) */
function krugNodes(s) {
  const N = s.N, cnt = {}, shell = s.mot === "roll" ? fShell(s) : null, p = s.pow, A = 0.04;
  for (const v of s.d) if (v) { const k = fKey(v); cnt[k] = (cnt[k] || 0) + 1; }
  const formOf = k => s.mot === "roll" ? (k === shell ? "shell" : "sphere") : s.mot === "drop" ? "native" : "sheet";
  const r3 = x => +x.toPrecision(3), out = [];
  for (const k of s.mats) { const c = cnt[k], f = formOf(k);
    if (k === "stone") out.push({ material: "earth", mass: r3(c * A * (0.3 + 0.3 * p) * 1500), density: 1500, volume: "auto", temp: 20, phase: "solid", form: f, action: "move", speed: 0 });
    else if (k === "water") out.push({ material: "water", mass: r3(c * A * (0.3 + 0.3 * p) * 1000), density: 1000, volume: "auto", temp: 20, phase: "liquid", form: f, action: "create", speed: 0 });
    else if (k === "fire") { const L = r3(c * A * 0.4 * 1000), rho = +(353 / (900 + 273.15)).toPrecision(3);
      out.push({ material: "fire", volume: L, density: rho, mass: r3(L * rho / 1000), temp: 900, phase: "native", form: f, action: "create", speed: 0 }); }
    else if (k === "cold") out.push({ material: "water", mass: r3(c * A * 0.05 * 917), density: 917, volume: "auto", temp: -20, phase: "solid", form: f, action: "create", speed: 0 });
    else if (k === "tar") out.push({ material: "earth", mass: r3(c * A * (0.2 + 0.2 * p) * 1050), density: 1050, volume: "auto", temp: 20, phase: "liquid", form: f, action: "create", speed: 0 });
    /* порох — готовое из запаса: земля «двигать», ρ насыпью ~950 — МОЯ ДОГАДКА */
    else if (k === "powder") out.push({ material: "earth", mass: r3(c * A * (0.2 + 0.2 * p) * 950), density: 950, volume: "auto", temp: 20, phase: "solid", form: f, action: "move", speed: 0 });
    /* молния — воздух в фазе плазмы, «создать», острием — МОЯ ДОГАДКА: такой стихии в Конструкторе нет */
    else if (k === "bolt") out.push({ material: "air", mass: r3(c * A * 0.02 * 1.2), density: 1.2, volume: "auto", temp: 20, phase: "plasma", form: "spike", action: "create", speed: 0 });
    else if (k === "grow") out.push({ material: "ether", mass: 0.1, density: 100, volume: "auto", temp: 20, phase: "native", form: "native", action: "bind", speed: 0 });
    /* ветер — воздух «двигать»: столб над рисунком (клетки × 0,04 м² × 2 м), 20 м/с — МОЯ ДОГАДКА по образцу «Порыва» в движке */
    else if (k === "wind") out.push({ material: "air", mass: r3(c * A * 2 * 1.2), density: 1.2, volume: "auto", temp: 20, phase: "gas", form: s.mot === "wall" ? "sheet" : "stream", action: "move", speed: 20 }); }
  const v = s.mot === "drop" ? 15 : s.mot === "sweep" ? 19 : s.mot === "roll" ? 15 + 2 * p : 0;
  if (v) out.push({ material: "air", mass: 1, density: 1.2, volume: "auto", temp: 20, phase: "gas", form: "native", action: "move", speed: +v.toFixed(1) });
  out.push({ material: "ether", mass: 0.1, density: 100, volume: "auto", temp: 20, phase: "native", form: "native", action: "bind", speed: 0 });
  const size = out.length <= 3 ? 3 : out.length <= 5 ? 5 : out.length <= 7 ? 7 : 8;
  while (out.length < size) out.push({ material: "earth", mass: 1, density: 1500, volume: "auto", temp: 20, phase: "solid", form: "native", action: "split", speed: 0 });
  return { slots: out.slice(0, 8), size: Math.min(8, size), tier: s.mats.includes("grow") ? 4 : 0 }; }
/* SVG круга этого шага: color — цвет линий (чернила на холсте, этер в поле), size — сторона в пикселях */
/* stroke — толщина линий Конструктора: в поле круг мелкий, линии толще, чтобы не терялись */
async function krugSVG(s, color, size, stroke) { const K = await krugApi(), { slots, size: nodes, tier } = krugNodes(s);
  Object.assign(K.S, { nodes, tier, alpha: true, glow: false, size: size || 900, rot: 0, orderOK: true, repack: false, color: color || "#7fd4ff", stroke: stroke || 1 });
  K.S.slots.splice(0, K.S.slots.length, ...slots); while (K.S.slots.length < 8) K.S.slots.push(null);
  return K.svg(); }
/* Показ на холсте (автор 07.12.2026: «будто круг на холсте чертится»): поверх клеток рисунка — круг чернилами по тому же
   пергаменту, клетки бледнеют. Слоями: опорная геометрия, кольца, украшения, пояс, хорды, знаки узлов по одному, ядро;
   линии — пером (stroke-dashoffset), заливки и надписи проявляются. Касание — дорисовать сразу; ещё касание — назад к рисунку. */
const KRUG_INK = "#2b1608";
/* Лист под круг (автор 07.12.2026: «холст будто с изгибами, слегка порванный — поле боя, пергаменты первые попавшиеся»;
   «потом — чистые для академии»): потрёпанные листы от Codex (ui/forma/list_N.webp, нарезка — Арты/Оборона — листы под круг
   2026-12-07), тот же, что под рисунком на холсте (FUI.sheet); чернила ложатся умножением — заломы и пятна видны сквозь линии.
   Листа нет — ровный пергамент из CSS. */
const KRUG_SHEETS = [1, 2, 3, 4].map(i => `./ui/forma/list_${i}.webp`);
/* лист — тот же, на котором рисовали (FUI.sheet, ui/forma.js): круг чертится поверх рисунка на том же пергаменте */
function krugSheet(box) { const url = KRUG_SHEETS[(FUI.sheet || 0) % KRUG_SHEETS.length], img = new Image();
  box.classList.remove("sheet"); box.style.backgroundImage = "";
  img.onload = () => { box.style.backgroundImage = `url("${url}")`; box.classList.add("sheet"); }; img.src = url; }
async function krugShow(s, caption) { const holst = FUI.el.querySelector(".fm-holst"), cv = holst.querySelector("canvas");
  let box = holst.querySelector(".fk-holst");
  if (!box) { box = document.createElement("div"); box.className = "fk-holst"; box.setAttribute("role", "img");
    box.innerHTML = `<div class="fk-art"></div><p class="fk-cap"></p>`; holst.appendChild(box);
    box.addEventListener("click", () => { if (!box.classList.contains("done")) { box.classList.add("done"); return; } krugHide(); }); }
  Object.assign(box.style, { top: cv.offsetTop + "px", left: cv.offsetLeft + "px", width: cv.offsetWidth + "px", height: cv.offsetHeight + "px" });
  box.setAttribute("aria-label", caption.replace(/<[^>]+>/g, " "));
  box.querySelector(".fk-cap").innerHTML = caption + '<small>коснитесь — к рисунку</small>'; box.classList.remove("done"); box.classList.add("on"); cv.classList.add("fk-dim"); krugSheet(box);
  const art = box.querySelector(".fk-art"); art.innerHTML = "";
  let txt; try { txt = await krugSVG(s, KRUG_INK, 900); } catch (e) { console.warn("круг из Конструктора", e); krugHide(); return; }
  if (!box.classList.contains("on")) return;
  art.innerHTML = txt; const sv = art.querySelector("svg"); if (!sv) return;
  sv.removeAttribute("width"); sv.removeAttribute("height");
  const ORDER = ["construction", "rings", "ornament", "band", "web", "nodes", "core"], T0 = { construction: 0, rings: 0.35, ornament: 0.9, band: 1.3, web: 1.7, nodes: 2.1, core: 2.9 },
    DUR = { construction: 0.7, rings: 0.8, ornament: 0.8, band: 0.7, web: 0.8, nodes: 0.9, core: 0.7 };
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  for (const id of ORDER) { const g = sv.querySelector(`g#${id}`); if (!g) continue;
    const els = [...g.querySelectorAll("path,circle,ellipse,line,polyline,polygon,rect,text")], n = els.length;
    els.forEach((el, i) => { const t = T0[id] + (id === "nodes" ? i / Math.max(1, n) * DUR[id] : Math.random() * DUR[id] * 0.6), cs = getComputedStyle(el);
      const stroked = cs.stroke && cs.stroke !== "none" && el.tagName !== "text";
      if (stroked && el.getTotalLength && !still) { let L = 0; try { L = el.getTotalLength(); } catch (e) {}
        if (L > 0) { el.style.strokeDasharray = L; el.style.strokeDashoffset = L; el.style.setProperty("--fk-d", t + "s"); el.classList.add("fk-pen");
          if (cs.fill && cs.fill !== "none") el.classList.add("fk-fill"); return; } }
      el.style.setProperty("--fk-d", t + "s"); el.classList.add("fk-fade"); }); }
  requestAnimationFrame(() => requestAnimationFrame(() => sv.classList.add("go")));
  setTimeout(() => box.classList.add("done"), 4200); }
function krugHide() { const holst = FUI.el && FUI.el.querySelector(".fm-holst"); if (!holst) return;
  const box = holst.querySelector(".fk-holst"); if (box) { box.classList.remove("on", "done"); box.querySelector(".fk-art").innerHTML = ""; }
  const cv = holst.querySelector("canvas"); if (cv) cv.classList.remove("fk-dim"); }

/* ---------- круг в поле ---------- */
/* Собранный круг хранится вместе с заклинанием (автор 07.12.2026: «сам именно круг сохраним, персонаж чтобы кастовал его»):
   из собранного шага (run.forma.slots[0].b — он и в сохранении) круг считается заново тем же Конструктором — знаки те же,
   картинку хранить не нужно. Текстура этерного цвета: пока маг собирает «Свой круг» — она над ним вместо простого кольца,
   растёт и вращается; удар лёг — тот же круг вспыхивает на земле в точке удара и гаснет. */
/* круги книги: у каждого своя текстура (FK3.tex[ключ круга]); пересчитывается, когда круг пересобран (FK3.sig) */
const FK3 = { sig: {}, tex: {}, flash: null, t0: 0 };
function krugPrepare(s, ck) { if (!s || typeof THREE === "undefined") return; ck = ck || "one"; const key = s.mot + "|" + s.pow + "|" + Array.from(s.d).join("");
  if (FK3.sig[ck] === key) return; FK3.sig[ck] = key;
  krugSVG(s, "#7fd4ff", 1024, 2.6).then(txt => new Promise((ok, no) => { const img = new Image(), url = URL.createObjectURL(new Blob([txt], { type: "image/svg+xml" }));
    img.onload = () => { const c = document.createElement("canvas"); c.width = c.height = 1024; c.getContext("2d").drawImage(img, 0, 0, 1024, 1024); URL.revokeObjectURL(url); ok(c); };
    img.onerror = e => { URL.revokeObjectURL(url); no(e); }; img.src = url; }))
    .then(c => { if (FK3.sig[ck] !== key) return; const t = new THREE.CanvasTexture(c); if ("SRGBColorSpace" in THREE) t.colorSpace = THREE.SRGBColorSpace;
      const old = FK3.tex[ck]; FK3.tex[ck] = t; if (old) old.dispose(); })
    .catch(e => console.warn("круг в поле", e)); }
const krugMat = () => new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
/* поставить на материал текстуру круга ck */
const krugUse = (mat, ck) => { const t = FK3.tex[ck]; if (!t) return false; if (mat.map !== t) { mat.map = t; mat.needsUpdate = true; } return true; };
/* над магом, пока собирает (из render/draw.js, каждый кадр); true — круг показан, простое кольцо не нужно */
function krugMage(m, time) { const o = m.obj; if (!o) return false;
  if (!(m.job && m.job.s && m.job.s.forma && FK3.tex[m.job.s.key])) { if (o.krug) o.krug.visible = false; return false; }
  if (!o.krug) { o.krug = new THREE.Mesh(new THREE.PlaneGeometry(20, 20).rotateX(-Math.PI / 2), krugMat()); o.krug.position.y = 13; o.g.add(o.krug); }
  krugUse(o.krug.material, m.job.s.key);
  const k = m.dur ? clamp(1 - m.busy / m.dur, 0, 1) : 1; o.krug.visible = true;
  o.krug.scale.setScalar(0.35 + 0.65 * k); o.krug.rotation.y = time * 0.7; o.krug.material.opacity = 0.25 + 0.75 * k; return true; }
/* вспышка на земле в точке удара (из formaCast); s — первый шаг: круг по размеру рисунка */
function krugFlash(x, z, dir, s, ck) { if (typeof THREE === "undefined" || !FK3.tex[ck]) return;
  if (!FK3.flash) { FK3.flash = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), krugMat()); scene.add(FK3.flash); }
  krugUse(FK3.flash.material, ck);
  const c = fCell(x, z), R = (s ? s.N : 16) * 1.5; FK3.flash.position.set(x, fTop(c) + 0.6, z); FK3.flash.rotation.y = Math.atan2(dir[0], dir[1]);
  FK3.flash.userData.R = R; FK3.flash.visible = true; FK3.t0 = performance.now(); }
/* каждый кадр (из formaDraw): вспышка разгорается и гаснет за 1,6 с */
function krugFlashTick() { const f = FK3.flash; if (!f || !f.visible) return; const t = (performance.now() - FK3.t0) / 1000;
  if (t > 1.6) { f.visible = false; return; }
  f.material.opacity = t < 0.25 ? t / 0.25 : Math.max(0, 1 - (t - 0.25) / 1.35); f.scale.setScalar(f.userData.R * (0.85 + 0.2 * Math.min(1, t / 1.6))); }

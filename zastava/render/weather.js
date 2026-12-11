"use strict";
/* Погода на экране: капли, снежинки и песок вокруг кадра, свет и мгла, мокрая земля и снег на земле и крышах, вспышки молний,
   слой поверх экрана (иней, капли на стекле, марево жары, песок), звук, значок в шапке.
   Правила погоды — sim/weather.js, числа — WEATHER в data/balance.js. */

/* Осадки — одна сетка точек (WEATHER.drops), падают в шейдере: процессор каждый кадр их не трогает, только униформы. Точки
   лежат в коробке вокруг центра кадра шириной по отдалению камеры и заворачиваются по краям — куда ни веди камеру, вокруг
   идёт дождь. Дождь — тонкая черта по экрану, снег — мягкая точка, качается и падает медленно, песок — мелкая точка, несётся
   вбок; ночью тусклее. Свой ShaderMaterial — тьма карты (zastava-dark.js) его не трогает, как огни. Снег на земле и крышах,
   мокрая земля — униформы uWxSnow и uWxWet в той же обёртке тьмы: по наклону поверхности, без новых проходов по экрану (телефоны). */
const WXV = { rain: 0, snow: 0, wet: 0, cover: 0, hv: 0, sndT: 0, storm: 0, heat: 0, sand: 0, frost: 0, flash: 0, flashT: 4, crackT: 8 };   // что видно сейчас: идёт плавно к погоде
const wxGeo = new THREE.BufferGeometry();
{ const N = WEATHER.drops, p = new Float32Array(N * 3), id = new Float32Array(N);
  for (let i = 0; i < N; i++) { p[i * 3] = Math.random(); p[i * 3 + 1] = Math.random(); p[i * 3 + 2] = Math.random(); id[i] = i / N; }
  wxGeo.setAttribute("position", new THREE.BufferAttribute(p, 3)); wxGeo.setAttribute("aId", new THREE.BufferAttribute(id, 1)); }
const wxU = { uC: { value: new THREE.Vector2() }, uBox: { value: new THREE.Vector3(200, 100, 200) }, uT: { value: 0 }, uSnow: { value: 0 }, uSand: { value: 0 }, uAmt: { value: 0 },
  uSize: { value: 1 }, uScale: { value: 400 }, uDrift: { value: new THREE.Vector2() }, uLit: { value: 1 } };
const wxMat = new THREE.ShaderMaterial({ uniforms: wxU, transparent: true, depthWrite: false,
  vertexShader: `attribute float aId; uniform vec2 uC, uDrift; uniform vec3 uBox; uniform float uT, uSnow, uSand, uAmt, uSize, uScale; varying float vA;
    void main() { vA = step(aId, uAmt);
      vec3 p = position * uBox; float fall = mix(mix(70.0, 9.0, uSnow), 3.0, uSand) * (0.85 + 0.3 * fract(aId * 97.0));
      p.y = mod(p.y - uT * fall, uBox.y);
      vec2 o = uC - uBox.xz * 0.5, xz = p.xz + uDrift * uT * (0.7 + 0.6 * fract(aId * 53.0)) + uSnow * 1.5 * vec2(sin(uT * 1.3 + aId * 40.0), cos(uT * 1.1 + aId * 31.0));
      p.xz = o + mod(xz - o, uBox.xz);
      vec4 mv = modelViewMatrix * vec4(p, 1.0);
      gl_PointSize = vA * min(64.0, uSize * uScale / -mv.z); gl_Position = projectionMatrix * mv; }`,
  fragmentShader: `uniform float uSnow, uSand, uLit; varying float vA;
    void main() { if (vA < 0.5) discard; vec2 q = gl_PointCoord - 0.5; float a;
      if (uSnow > 0.5 || uSand > 0.5) a = smoothstep(0.5, 0.15, length(q)) * mix(0.9, 0.7, uSand);
      else a = smoothstep(0.09, 0.0, abs(q.x)) * smoothstep(0.5, 0.15, abs(q.y)) * 0.5;
      if (a < 0.02) discard;
      vec3 c = uSand > 0.5 ? vec3(0.80, 0.64, 0.42) : mix(vec3(0.72, 0.78, 0.88), vec3(0.95, 0.97, 1.0), uSnow);
      gl_FragColor = vec4(c * uLit, a); }` });
const wxPts = new THREE.Points(wxGeo, wxMat); wxPts.frustumCulled = false; wxPts.renderOrder = 12; wxPts.visible = false; scene.add(wxPts);
const wxCol = new THREE.Color(), wxLum = c => 0.3 * c.r + 0.59 * c.g + 0.11 * c.b;
const WX_MIST = { rain: new THREE.Color(WEATHER.rain.mist), snow: new THREE.Color(WEATHER.snow.mist), storm: new THREE.Color(WEATHER.storm.mist),
  heat: new THREE.Color(WEATHER.heat.mist), sand: new THREE.Color(WEATHER.sand.mist), frost: new THREE.Color(WEATHER.frost.mist) };

/* ---------- слой поверх экрана (автор 11.12.2026: «экран с такими же эффектами. Будто экран замерзает») ----------
   Над картой, под шапкой и кнопками, касания не ловит. Картинки слоя рисуются один раз на 2D-холсте, когда погода впервые
   их требует; дальше — только прозрачность и сдвиг (transform: телефон двигает слой без перерисовки).
   иней — кристаллы от краёв к середине; мороз набегает к середине (маска по --r), снегопад даёт иней по углам;
   капли — по стеклу в дождь и грозу, медленно стекают; марево — тёплая дымка снизу и дрожь полос в жару;
   песок — бурая дымка и несущиеся песчинки; вспышка — молния. «Уменьшить движение» — слои стоят. */
const WXS = (() => { const st = document.getElementById("stage"), gl = document.getElementById("gl"); if (!st || !gl) return null;
  const d = document.createElement("div"); d.className = "wx-scr"; d.setAttribute("aria-hidden", "true");
  d.innerHTML = `<i class="wx-heat"><b></b></i><i class="wx-sand"><b></b></i><i class="wx-drops"><b></b></i><i class="wx-frost"></i><i class="wx-flash"></i>`;
  gl.after(d); const q = s => d.querySelector(s);
  return { heat: q(".wx-heat"), sand: q(".wx-sand"), drops: q(".wx-drops"), frost: q(".wx-frost"), flash: q(".wx-flash"), op: {}, r: -1, made: {} }; })();
/* иней: ветки кристаллов растут от краёв внутрь (рекурсией), к середине — прозрачно; 2D-холст один раз */
function wxFrostArt() { const W = 640, H = 640, c = document.createElement("canvas"); c.width = W; c.height = H; const g = c.getContext("2d");
  g.lineCap = "round";
  // pass 0 — синеватая тень под веткой (видно и на белом снегу), pass 1 — сама ветка, светлая
  let pass = 0, q = 1;
  // свой случай с зерном: тень и свет одной ветки — одинаковые
  const rnd = () => (q = (q * 16807) % 2147483647) / 2147483647;
  const fern = (x, y, a, len, w, depth) => { if (depth <= 0 || len < 3) return;
    const x1 = x + Math.cos(a) * len, y1 = y + Math.sin(a) * len;
    g.strokeStyle = pass ? `rgba(244,250,255,${0.3 + 0.14 * depth / 5})` : `rgba(70,110,150,${0.10 + 0.05 * depth / 5})`;
    g.lineWidth = pass ? w : w * 2.6; g.beginPath(); g.moveTo(x, y); g.lineTo(x1, y1); g.stroke();
    // отростки по обе стороны через равные шаги — как у морозного узора
    for (let t = 0.3; t < 1; t += 0.22) { const bx = x + (x1 - x) * t, by = y + (y1 - y) * t, bl = len * (0.42 - 0.18 * t);
      fern(bx, by, a + 0.95, bl, w * 0.6, depth - 1); fern(bx, by, a - 0.95, bl, w * 0.6, depth - 1); }
    fern(x1, y1, a + (rnd() - 0.5) * 0.5, len * 0.62, w * 0.8, depth - 1); };
  const roots = [];
  for (let k = 0; k < 84; k++) { const side = k % 4, u = Math.random(), d = Math.random() ** 2 * 60;
    const x = side === 0 ? u * W : side === 1 ? W - d : side === 2 ? u * W : d, y = side === 0 ? d : side === 1 ? u * H : side === 2 ? H - d : u * H;
    roots.push([x, y, Math.atan2(H / 2 - y, W / 2 - x) + (Math.random() - 0.5) * 1.3, 40 + Math.random() * 80, 1.8 + Math.random() * 1.2, 1 + ((Math.random() * 2e9) | 0)]); }
  // ветки — дважды тем же случаем: тень, потом свет
  for (pass = 0; pass < 2; pass++) for (const [x, y, a, l, w, sd] of roots) { q = sd; fern(x, y, a, l, w, 4); }
  // изморозь — мелкие блёстки гуще у краёв
  for (let k = 0; k < 2600; k++) { const x = Math.random() * W, y = Math.random() * H, e = Math.min(x, y, W - x, H - y) / (W / 2);
    if (Math.random() < e * 1.6) continue; g.fillStyle = `rgba(240,248,255,${0.12 + Math.random() * 0.3})`; g.fillRect(x, y, 1 + Math.random() * 2, 1 + Math.random() * 2); }
  // молочная дымка по краям и прозрачная середина
  g.globalCompositeOperation = "destination-over";
  const rg = g.createRadialGradient(W / 2, H / 2, W * 0.22, W / 2, H / 2, W * 0.72); rg.addColorStop(0, "rgba(220,236,250,0)"); rg.addColorStop(0.6, "rgba(200,224,246,0.32)"); rg.addColorStop(1, "rgba(206,228,250,0.78)");
  g.fillStyle = rg; g.fillRect(0, 0, W, H);
  // сам холст — в слой, без перевода в картинку (PNG такого узора — 1,5 МБ и 0,1 с на ПК)
  return c; }
/* капли на стекле: круглые, со светлым бликом сверху и тёмной кромкой снизу (преломление), и редкие дорожки стекания */
function wxDropArt() { const W = 384, H = 768, c = document.createElement("canvas"); c.width = W; c.height = H; const g = c.getContext("2d");
  for (let k = 0; k < 55; k++) { const x = Math.random() * W, y = Math.random() * H, r = 2 + Math.random() ** 2 * 9;
    if (Math.random() < 0.3) { g.strokeStyle = "rgba(200,215,235,0.10)"; g.lineWidth = r * 0.5; g.beginPath(); g.moveTo(x, y - r * (4 + Math.random() * 10)); g.lineTo(x, y); g.stroke(); }
    const b = g.createRadialGradient(x - r * 0.3, y - r * 0.35, r * 0.1, x, y, r);
    b.addColorStop(0, "rgba(245,250,255,0.55)"); b.addColorStop(0.45, "rgba(190,205,225,0.16)"); b.addColorStop(0.85, "rgba(40,48,60,0.32)"); b.addColorStop(1, "rgba(40,48,60,0)");
    g.fillStyle = b; g.beginPath(); g.arc(x, y, r, 0, 6.283); g.fill(); }
  return c.toDataURL(); }
/* песчинки: короткие косые чёрточки в цветах песка — несутся вбок */
function wxSandArt() { const W = 512, H = 512, c = document.createElement("canvas"); c.width = W; c.height = H; const g = c.getContext("2d");
  for (let k = 0; k < 1400; k++) { const x = Math.random() * W, y = Math.random() * H, l = 4 + Math.random() * 22, s = Math.random();
    g.strokeStyle = `rgba(${206 + 30 * s | 0},${164 + 30 * s | 0},${104 + 20 * s | 0},${0.3 + Math.random() * 0.45})`; g.lineWidth = 1 + Math.random() * 1.8;
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + l, y + l * 0.12); g.stroke(); }
  return c.toDataURL(); }
// иней — холстом в слой; капли и песок — мелкой картинкой фоном (она повторяется плиткой)
const WX_ART = { frost: wxFrostArt, drops: wxDropArt, sand: wxSandArt };
// прозрачность слоя: меняется — пишем; ноль — слой скрыт (не стоит телефону ничего); картинку — при первом показе
function wxOp(k, v) { if (!WXS) return; v = Math.round(v * 100) / 100; if (WXS.op[k] === v) return; WXS.op[k] = v;
  if (v > 0 && WX_ART[k] && !WXS.made[k]) { WXS.made[k] = 1; const a = WX_ART[k]();
    if (a instanceof HTMLCanvasElement) WXS[k].appendChild(a); else WXS[k].querySelector("b").style.backgroundImage = `url(${a})`; }
  WXS[k].style.opacity = v; WXS[k].style.visibility = v > 0 ? "visible" : "hidden"; }
// молния: вспышка по экрану и гром — рядом с кадром громче (sim/weather.js — молния грозы, render — дальние зарницы днём)
function wxThunder(x, z, k) { WXV.flash = Math.max(WXV.flash, k);
  const near = Math.hypot(x - tx, z - tz) < (typeof dist === "number" ? dist * 0.8 : 200);
  setTimeout(() => SND.play(near ? "thunder_near" : "thunder_far"), near ? 120 : 600 + Math.random() * 900); }
/* кадр (main.js, после света): множители, плавный переход, осадки вокруг камеры, свет и мгла, слой экрана, звук */
function wxFrame(real) { if (!run) return; wxApply();
  const w = wxState(), k = wxKind(), storm = wxStorm(), f = 1 - Math.exp(-real / 1.5), hv = k !== "clear" && (w.hv || WEATHER.q) ? 1 : 0.55;
  const to = (key, v, s = 1) => { WXV[key] += (v - WXV[key]) * f * s; };
  to("rain", k === "rain" ? hv : 0); to("snow", k === "snow" ? hv : 0); to("storm", storm ? 1 : 0);
  to("heat", k === "heat" ? 1 : 0, 0.5); to("sand", k === "sand" ? 1 : 0); to("frost", k === "frost" ? 1 : 0, 0.15);
  to("wet", Math.max(w.wet, k === "rain" ? 1 : 0)); to("cover", Math.max(w.snow, k === "snow" ? 0.35 : 0), 0.5);
  WXV.hv = hv;
  // земля и крыши: мокрые — под снегом не видно
  darkFx.uniforms.uWxWet.value = WXV.wet * (1 - Math.min(1, WXV.cover * 1.5)); darkFx.uniforms.uWxSnow.value = WXV.cover;
  // жара — теплее и выжженнее, буря — бурая пыль на всём (тот же проход, zastava-dark.js)
  darkFx.uniforms.uWxHeat.value = WXV.heat; darkFx.uniforms.uWxDust.value = WXV.sand;
  const snowy = WXV.snow > WXV.rain && WXV.snow > WXV.sand, sandy = WXV.sand > WXV.rain && WXV.sand > WXV.snow;
  const amt = Math.max(WXV.rain, WXV.snow, WXV.sand) * (reduce ? 0.4 : 1);
  wxPts.visible = amt > 0.01;
  if (wxPts.visible) { const d = typeof dist === "number" ? dist : 300;
    wxU.uC.value.set(tx, tz); wxU.uBox.value.set(clamp(d * 1.3, 60, 760), clamp(d * 0.55, 30, 320), clamp(d * 1.3, 60, 760));
    wxU.uT.value += reduce ? real * 0.5 : real; wxU.uSnow.value = snowy ? 1 : 0; wxU.uSand.value = sandy ? 1 : 0; wxU.uAmt.value = amt;
    wxU.uSize.value = (snowy ? 0.6 : sandy ? 0.9 : 2.4) * clamp(d / 160, 1, 4);
    wxU.uScale.value = renderer.domElement.height / (2 * Math.tan(cam.fov * Math.PI / 360));
    const wd = (snowy ? 3 : sandy ? 34 : 6) * (0.2 + WIND.g) * (1 + WXV.storm); wxU.uDrift.value.set(Math.cos(WIND.a) * wd, Math.sin(WIND.a) * wd);
    wxU.uLit.value = LIGHT.cur ? clamp(LIGHT.cur.hemi / 2, 0.35, 1) : 1; }
  // буря и гроза — ветер всё время сильный (трава, кроны, частицы)
  if (WXV.sand > 0.3 || WXV.storm > 0.3) WIND.tg = Math.max(WIND.tg, 0.6 + 0.3 * Math.max(WXV.sand, WXV.storm));
  // зарницы днём в грозу (ночью — молнии с ударом, sim/weather.js)
  if (storm && phase !== "night" && (WXV.flashT -= real) <= 0) { WXV.flashT = 5 + Math.random() * 9; wxThunder(tx + 400, tz, 0.5); }
  WXV.flash = Math.max(0, WXV.flash - real * 3.5);
  // свет: дождь и гроза — пасмурно и тускло, снег — светлее дождя, буря — бурая мгла, жара — ярче и теплее, мороз — ясно и сине
  if (LIGHT.cur) { const c = LIGHT.cur, P = WEATHER, wr = WXV.rain, ws = WXV.snow;
    const lk = 1 + (P.rain.light - 1) * wr + (P.snow.light - 1) * ws + (P.storm.light - P.rain.light) * WXV.storm * wr
      + (P.heat.light - 1) * WXV.heat + (P.sand.light - 1) * WXV.sand + (P.frost.light - 1) * WXV.frost;
    hemi.intensity = c.hemi * (0.5 + 0.5 * lk) + WXV.flash * 2.2; moon.intensity = c.sunI * lk + WXV.flash * 1.5;
    wxCol.copy(c.mist);
    const ks = ["rain", "snow", "heat", "sand", "frost"], m = Math.min(1, wr + ws + WXV.heat + WXV.sand + WXV.frost);
    if (m > 0.005) { let top = "rain"; for (const q of ks) if (WXV[q] > WXV[top]) top = q;
      if (top === "rain" && WXV.storm > 0.5) top = "storm";
      const t = WX_MIST[top], kL = wxLum(c.mist) / Math.max(1e-3, wxLum(t));
      // жара и мороз — оттенок той же яркости; буря — темнее и гуще
      wxCol.lerp(t.clone().multiplyScalar(top === "sand" ? Math.min(kL, 1.1) : kL), (top === "sand" ? 0.85 : top === "heat" || top === "frost" ? 0.35 : 0.7) * m); }
    if (WXV.flash > 0) wxCol.lerp(new THREE.Color(0xd8e0f0), Math.min(0.5, WXV.flash * 0.4));
    scene.background.copy(wxCol); scene.fog.color.copy(wxCol); edgeMist.material.uniforms.uCol.value.copy(wxCol);
    shadowOpacity(); shadowMat.opacity *= 1 + (P.rain.sh - 1) * wr + (P.snow.sh - 1) * ws + (P.storm.sh - P.rain.sh) * WXV.storm * wr
      + (P.heat.sh - 1) * WXV.heat + (P.sand.sh - 1) * WXV.sand + (P.frost.sh - 1) * WXV.frost; }
  // буря: мгла ближе — видно до середины кадра и чуть дальше (тот же расчёт, что в ui/camera.js, и подтяжка к кадру)
  if (WXV.sand > 0.005 && typeof dist === "number") { const s = WXV.sand;
    scene.fog.near = (dist * 0.9 + 150) * (1 - s) + dist * 0.55 * s; scene.fog.far = (dist * 2.2 + 500) * (1 - s) + dist * 1.6 * s; }
  // слой экрана: иней — в мороз (и чуть по углам в снегопад), капли — в дождь, марево — в жару, песок — в бурю, вспышка
  if (WXS) { const fr = Math.max(WXV.frost, WXV.snow * 0.3);
    wxOp("frost", Math.min(1, fr * 1.15));
    // мороз набегает к середине: прозрачная середина сужается (--r) — шагом, чтобы не перерисовывать каждый кадр
    const r = Math.round((62 - 36 * WXV.frost) * 2) / 2; if (r !== WXS.r) { WXS.r = r; WXS.frost.style.setProperty("--r", r + "%"); }
    wxOp("drops", Math.min(0.85, WXV.rain * (0.55 + 0.3 * WXV.storm))); wxOp("heat", WXV.heat * 0.9); wxOp("sand", WXV.sand);
    wxOp("flash", Math.min(0.7, WXV.flash * 0.55)); }
  // звук — раз в 0,25 с: мелкий дождь или ливень, капли по кровле вблизи построек; гроза — шторм; снег — зимний ветер, сильный —
  // метель; буря — шторм; мороз — тихий зимний ветер и треск льда
  if ((WXV.sndT += real) >= 0.25) { const dt = WXV.sndT; WXV.sndT = 0; const near = clamp((420 - (typeof dist === "number" ? dist : 420)) / 260, 0, 1), heavy = WXV.hv > 0.9;
    SND.loopVol("lp_rain_light", "lp_rain_light", heavy ? 0 : WXV.rain * 1.4, { fade: 1.5 });
    SND.loopVol("lp_rain_heavy", "lp_rain_heavy", heavy ? WXV.rain * 0.9 : 0, { fade: 1.5 });
    SND.loopVol("lp_rain_roof", "lp_rain_roof", WXV.rain * near * 0.8, { fade: 1 });
    SND.loopVol("lp_storm_wind", "lp_storm_wind", Math.max(WXV.storm * 0.6, WXV.sand * 1.1), { fade: 2 });
    SND.loopVol("lp_winter_wind", "lp_winter_wind", heavy ? WXV.frost * 0.5 : Math.max(WXV.snow * 1.2, WXV.frost * 0.5), { fade: 2 });
    SND.loopVol("lp_blizzard", "lp_blizzard", heavy ? WXV.snow * 0.8 : 0, { fade: 2 });
    if (WXV.frost > 0.5 && (WXV.crackT -= dt) <= 0) { WXV.crackT = 7 + Math.random() * 14; SND.play("frost_crack"); } } }
/* шапка: значок погоды и сколько ещё (от суток — в сутках: «3д»); за сутки до события — бледный значок его и часы до него;
   держат из проверки — без чисел. Подсказка — словами (wxTip, sim/weather.js) */
const WX_IC = { rain: "wx_rain", snow: "wx_snow", heat: "wx_heat", sand: "wx_sand", frost: "wx_frost" };
function wxHud() { const el = $("rWx"); if (!el || !run) return; const k = wxKind(), w = wxState(), soon = wxSoon();
  // ясно: солнце днём и луна ночью; полярные (sim/weather.js) — солнце и ночью, луна и днём
  const pol = polarOf(), sunUp = pol ? pol === "day" : phase === "day";
  const ik = wxStorm() ? "wx_storm" : soon ? WX_IC[w.ev[2]] : WX_IC[k];
  const ic = ik ? ICON[ik] : sunUp ? ICON.sun : ICON.moon, img = el.querySelector("img");
  if (img.getAttribute("src") !== ic) img.src = ic;
  const h = soon || wxLeft(w), num = WEATHER.q || (k === "clear" && !soon) ? "" : h >= 24 ? `${Math.round(h / 24)}д` : `${h}ч`;
  el.querySelector("b").textContent = num;
  el.classList.toggle("soon", !!soon);
  // после дождя, пока сохнет, — капля у значка
  el.classList.toggle("wet", k === "clear" && !soon && w.wet > 0);
  const t = wxTip() + (pol ? ` · ${pol === "day" ? "полярный день" : "полярная ночь"} ещё ${polarLeft()} сут.` : ""); if (el.title !== t) { el.title = t; el.setAttribute("aria-label", "Погода: " + t); } }

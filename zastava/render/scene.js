"use strict";
/* Сцена three.js: рендерер, камера, мгла за краем, небо и свет. */

/* ===================== СЦЕНА ===================== */
const perf = { shadow: 0, shRepair: 0, job: 0, simLast: 0, flow: 0, flowB: 0, sim: 0, fill: 0, tris: 0, fps: 0 };
const canvas = $("gl");
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: "high-performance" });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
/* Контраст (автор 03.12.2026: «карту слегка контрастней»): S-кривая в конце шейдера каждого материала — отдельного прохода по
   экрану нет (телефоны). Кривая — в экранной яркости s: s + k·4·s(1−s)(s − 0,3): тени ниже 0,3 глубже, светлое ярче, чёрное
   и белое на месте (монотонна до k ≈ 0,35); насыщенность растёт вместе с k. k — renderer.toneMappingExposure (0 — как было). */
THREE.ShaderChunk.tonemapping_pars_fragment = THREE.ShaderChunk.tonemapping_pars_fragment.replace("vec3 CustomToneMapping( vec3 color ) { return color; }",
  `vec3 CustomToneMapping( vec3 color ) { float k = toneMappingExposure; vec3 s = pow(clamp(color, 0.0, 1.0), vec3(0.4545));
    s += k * 4.0 * s * (1.0 - s) * (s - 0.3); float l = dot(s, vec3(0.299, 0.587, 0.114)); s = l + (s - l) * (1.0 + 1.2 * k);
    return pow(max(s, 0.0), vec3(2.2)); }`);
renderer.toneMapping = THREE.CustomToneMapping; renderer.toneMappingExposure = 0.25;
/* Мгла за краем поля (решено автором 02.12.2026: «игрок видит не обрубок, а туман, который сгущается»): над картой — плоскость
   выше крон и скал, прозрачная в середине и густеющая к краю и за ним; шевелится шумом. Фон и дальний туман — того же цвета. */
const MIST = 0x433c4f;   // светлее ночной земли — читается как туман, а не как дыра
const scene = new THREE.Scene(); scene.background = new THREE.Color(MIST); scene.fog = new THREE.Fog(MIST, 650, 1250);
const MIST_Y = 27, MARGIN = 26;   // высота мглы над землёй; MARGIN — сколько клеток за краем камера может показать (там мгла уже сплошная)
const edgeMist = new THREE.Mesh(new THREE.PlaneGeometry(GW * 6, GH * 6).rotateX(-Math.PI / 2).translate(GW / 2, MIST_Y, GH / 2),
  new THREE.ShaderMaterial({ transparent: true, depthWrite: false,
    uniforms: { uT: { value: 0 }, uCol: { value: new THREE.Color(MIST) }, uSize: { value: new THREE.Vector2(GW, GH) } },
    vertexShader: "varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }",
    fragmentShader: `uniform float uT; uniform vec3 uCol; uniform vec2 uSize; varying vec3 vW;
      float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(h(i), h(i + vec2(1.0, 0.0)), f.x), mix(h(i + vec2(0.0, 1.0)), h(i + vec2(1.0, 1.0)), f.x), f.y); }
      void main(){
        vec2 vP = (cameraPosition + (vW - cameraPosition) * (cameraPosition.y / (cameraPosition.y - vW.y))).xz;   // земля под взглядом сквозь мглу
        vec2 d = max(-vP, vP - uSize); float edge = max(d.x, d.y);   // < 0 — внутри поля (минус расстояние до края), > 0 — за краем
        float m = n(vP * 0.025 + vec2(uT * 0.06, uT * 0.035)) * 0.6 + n(vP * 0.07 - vec2(uT * 0.05, -uT * 0.02)) * 0.4;
        float a = smoothstep(-72.0, 2.0, edge + (m - 0.5) * 30.0);   // редеет за ~14 м до края, у края и за ним — сплошная
        gl_FragColor = vec4(uCol * (0.8 + 0.45 * m), a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` }));
edgeMist.renderOrder = 10; edgeMist.frustumCulled = false; scene.add(edgeMist);
const cam = new THREE.PerspectiveCamera(42, 1, 2, 4000);
/* Свет — солнце днём, луна ночью, у каждого дня своё небо (решено автором 02.12.2026: «освещение лунное и солнца, в разные дни»).
   Небо (hemi: свет сверху и отражённый снизу), светило (направленный свет: цвет, сила, азимут от севера по часовой, высота),
   цвет мглы и фона. Смена — плавно, за пару секунд: утром — к дневному, по «К бою» — к ночному. Числа — на глаз.
   03.12.2026 (автор: «днём мир светлее»): дневным свет неба ×1,4, солнце ×1,15; тьма днём — DARK_DAY (0,22 вместо 0,6). */
const SKY = {
  day: [
    { ru: "утро", sh: 0.55, sky: 0xcdd6f0, gnd: 0x4a4034, hemi: 1.75, sun: 0xffc896, sunI: 2.76, az: 95, el: 18, mist: 0x8e8c98 },
    { ru: "ясный полдень", sh: 0.42, sky: 0xd8e2f8, gnd: 0x5a4c3a, hemi: 2.03, sun: 0xfff2dc, sunI: 3.33, az: 175, el: 62, mist: 0x9a9ea8 },
    { ru: "пасмурно", sh: 0.1, sky: 0xaeb2ba, gnd: 0x4e4a44, hemi: 2.67, sun: 0xd4d8e0, sunI: 0.92, az: 200, el: 45, mist: 0x7e8188 },
    { ru: "вечер", sh: 0.55, sky: 0xa898b8, gnd: 0x4a3426, hemi: 1.55, sun: 0xff9452, sunI: 2.64, az: 262, el: 13, mist: 0x7a6870 },
    { ru: "багровый закат", sh: 0.55, sky: 0x9a7888, gnd: 0x46302a, hemi: 1.81, sun: 0xff6a40, sunI: 2.3, az: 250, el: 9, mist: 0x6a4850 } ],
  night: [
    { ru: "полная луна", sh: 0.32, sky: 0x7880b8, gnd: 0x1a1624, hemi: 0.85, sun: 0xc4d0ff, sunI: 1.35, az: 140, el: 48, mist: 0x2c2838 },
    { ru: "убывающая луна", sh: 0.26, sky: 0x6a6aa0, gnd: 0x16121e, hemi: 0.75, sun: 0xb4c0ee, sunI: 1.0, az: 205, el: 38, mist: 0x282434 },
    { ru: "туманная ночь", sh: 0.08, sky: 0x7a7a90, gnd: 0x1a1820, hemi: 0.9, sun: 0xa4acc4, sunI: 0.5, az: 220, el: 34, mist: 0x363442 },
    { ru: "тонкий месяц", sh: 0.16, sky: 0x50508a, gnd: 0x100e1a, hemi: 0.6, sun: 0x96a4dc, sunI: 0.55, az: 252, el: 24, mist: 0x1e1a2a },
    { ru: "кровавая луна", sh: 0.28, sky: 0x6a5a78, gnd: 0x1c1018, hemi: 0.75, sun: 0xe0705a, sunI: 1.0, az: 118, el: 34, mist: 0x30202a } ] };
/* ночи светлее (автор 10.12.2026: «ночью карта очень тёмная, что нельзя даже солдатами управлять… может, вообще
   переделать, чтобы светлее было?»): свет неба ×1,45, луна ×1,3 — ночь остаётся синей и лунной, но поле читается.
   Тьма вне видимости — DARK_NIGHT (render/layers.js). Числа — ПРЕДЛОЖЕНО. */
for (const s of SKY.night) { s.hemi *= 1.45; s.sunI *= 1.3; }
const hemi = new THREE.HemisphereLight(0x9a8ccc, 0x251a30, 1.6); scene.add(hemi);
const moon = new THREE.DirectionalLight(0xcfd6ff, 2.1); moon.position.set(CX - 220, 400, CZ - 190); moon.target.position.set(CX, 0, CZ); scene.add(moon, moon.target);
const LIGHT = { cur: null, to: null, k: 1, L: null, Lto: null, swapped: true };

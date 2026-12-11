/* Тьма по месту на карте (03.12.2026). Было: тёмная плоскость на высоте 26 клеток над картой. Камера наклонена, поэтому
   плоскость и земля под ней расходятся на 26 × ctg(наклона) ≈ 17 клеток — у отдалённой камеры это 4 % экрана, у близкой —
   почти половина: твари (они видны по клетке на земле, VIS ≥ 0,2) вблизи «выходили из светлой зоны», издали — из темноты
   (автор: «при приближении как будто из светлой зоны появляются, при отдалении — из темноты»).
   Стало: та же маска (darkTex, непрозрачность и цвет плоскости), но каждая поверхность темнеет по своей клетке x, z — в
   шейдере встроенных материалов (Lambert, Basic…) после тумана. Плоскость в сцену больше не кладём, её материал — только
   хранилище непрозрачности (её плавно меняет кадр) и цвета. Не трогаем: свои ShaderMaterial (огни, мгла за краем), и то,
   что рисовалось поверх плоскости (renderOrder > 9) — как было. */

export function installDark(THREE, scene, plane, GW, GH) {
  const U = {
    uDarkTex: { value: plane.material.map },
    uDarkCol: { value: plane.material.color },
    uDarkSize: { value: new THREE.Vector2(GW, GH) },
    uDarkK: { get value() { return plane.visible === false ? 0 : plane.material.opacity; } },
    // фокус на логове (06.12.2026, ui/focus.js): R — вне сектора (тускнеет и теряет цвет), G — граница (светлая линия)
    uFocusTex: { value: null },
    uFocusK: { value: 0 },
    // погода (11.12.2026, render/weather.js): снег на земле и крышах 0…1, мокрая земля 0…1
    uWxSnow: { value: 0 },
    uWxWet: { value: 0 },
    // жара 0…1 — всё теплее и выжженнее; буря 0…1 — всё под бурой пылью (11.12.2026)
    uWxHeat: { value: 0 },
    uWxDust: { value: 0 },
  };
  /* Погода (11.12.2026): до света — снег ложится на всё, что смотрит вверх (земля, крыши, кроны, верх стен), пятнами по клеткам;
     мокрое — темнее и насыщеннее. Только у материалов с нормалью (Lambert и др.); твари, масса орды и жители — без погоды
     (у них свои униформы uTv, uRef, uMass, uFolkT): белая спина у тварей читалась бы как другой вид. */
  const WX = "\n{ float wUp = dot(normal, normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz));"
    + " if (uWxWet > 0.0) { float w = uWxWet * smoothstep(0.2, 0.7, wUp); diffuseColor.rgb = mix(diffuseColor.rgb, pow(diffuseColor.rgb, vec3(1.35)) * 0.72, w); }"
    + " if (uWxSnow > 0.0) { float sn = fract(sin(dot(floor(vDarkUV * 1.5), vec2(12.9898, 78.233))) * 43758.5453);"
    + " float s = smoothstep(0.45, 0.8, wUp) * clamp(uWxSnow * 1.6 - sn * 0.6, 0.0, 1.0); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.46, 0.49, 0.56), s); }"
    + " if (uWxHeat > 0.0) diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.16, 1.04, 0.80) + vec3(0.03, 0.02, 0.0), uWxHeat);"
    + " if (uWxDust > 0.0) diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.50, 0.38, 0.24), uWxDust * 0.35 * smoothstep(0.0, 0.6, wUp)); }";
  const noWx = u => !!(u.uTv || u.uRef || u.uMass || u.uFolkT);
  const VERT = "\nvDarkUV = (transpose(mat3(viewMatrix)) * (mvPosition.xyz - viewMatrix[3].xyz)).xz;";
  const FRAG = "\n{ vec2 dUV = vec2(vDarkUV.x / uDarkSize.x, 1.0 - vDarkUV.y / uDarkSize.y);"
    + " float dA = uDarkK * texture2D(uDarkTex, clamp(dUV, 0.0, 1.0)).r; vec2 fo = vec2(0.0);"
    + " if (uFocusK > 0.0) { fo = texture2D(uFocusTex, clamp(dUV, 0.0, 1.0)).rg; dA *= 1.0 - uFocusK * (1.0 - fo.r) * 0.65; }"
    + " gl_FragColor.rgb = mix(gl_FragColor.rgb, uDarkCol, dA);"
    + " if (uFocusK > 0.0) { float gr = dot(gl_FragColor.rgb, vec3(0.3, 0.59, 0.11));"
    + " gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(gr * 0.42 + 0.015), uFocusK * fo.r * 0.88);"
    + " gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(1.0, 0.8, 0.42), uFocusK * fo.g); } }";
  // в фокусе (06.12.2026): тьма внутри выбранного сектора — на треть, снаружи — серо и тускло, граница — светлой линией
  // маска тьмы — один канал, .r (ужатие данных 05.12.2026; было RGBA и .a)
  const done = new WeakSet();
  function patch(m) {
    if (done.has(m)) return; done.add(m);
    if (m.isShaderMaterial || m.isRawShaderMaterial || m.isPointsMaterial || m.isLineBasicMaterial || m.isSpriteMaterial) return;
    /* ключ — только свой у материала: у Material.prototype.customProgramCacheKey он — текст onBeforeCompile, то есть уже
       нашей обёртки, одинаковой у всех, и замок, твари, слои кубиков слипались в одну программу (замок был чёрным, 03.12.2026) */
    const prev = m.onBeforeCompile, prevKey = Object.prototype.hasOwnProperty.call(m, "customProgramCacheKey") ? m.customProgramCacheKey : null;
    m.onBeforeCompile = function (sh, r) {
      if (prev) prev.call(this, sh, r);
      if (!sh.vertexShader.includes("#include <fog_vertex>") || !sh.fragmentShader.includes("#include <fog_fragment>")) return;
      Object.assign(sh.uniforms, U);
      sh.vertexShader = "varying vec2 vDarkUV;\n" + sh.vertexShader.replace("#include <fog_vertex>", "#include <fog_vertex>" + VERT);
      sh.fragmentShader = "uniform sampler2D uDarkTex; uniform vec3 uDarkCol; uniform vec2 uDarkSize; uniform float uDarkK; uniform sampler2D uFocusTex; uniform float uFocusK; varying vec2 vDarkUV;\n"
        + sh.fragmentShader.replace("#include <fog_fragment>", "#include <fog_fragment>" + FRAG);
      if (!noWx(sh.uniforms) && sh.fragmentShader.includes("#include <normal_fragment_maps>"))
        sh.fragmentShader = "uniform float uWxSnow; uniform float uWxWet; uniform float uWxHeat; uniform float uWxDust;\n" + sh.fragmentShader.replace("#include <normal_fragment_maps>", "#include <normal_fragment_maps>" + WX);
    };
    // программы кэшируются по тексту onBeforeCompile: без своего ключа обёртки разных материалов слиплись бы в одну
    const base = prev ? prev.toString() : "";
    m.customProgramCacheKey = function () { return (prevKey ? prevKey.call(this) : base) + "|dark"; };
    m.needsUpdate = true;
  }
  function sweep() {
    scene.traverse(o => {
      if (!o.material || o === plane || (o.renderOrder | 0) > 9) return;
      if (Array.isArray(o.material)) o.material.forEach(patch); else patch(o.material);
    });
  }
  sweep();
  // постройки, твари, огонь появляются позже — новые материалы подхватываем раз в полсекунды (обход сцены — доли мс)
  setInterval(sweep, 500);
  return { sweep, uniforms: U };
}

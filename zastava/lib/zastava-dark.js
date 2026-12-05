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
  };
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

"use strict";
/* Местность карты (автор 11.12.2026: «Давай ещё 4 вида карт. Степи, пустынный, снежная пустошь, каньон»). Прежняя карта — «чаща».
   Местность — одна на забег (run.biome, едет в сохранении): по ней core/mapgen.js строит поле (лес, трава, скалы, гряды), а
   render/terrain.js, render/trees.js, sim/run.js красят землю, скалы, деревья и траву. Откуда берётся: ?местность=степь|пустыня|
   снег|каньон|чаща (проверка, окно «?» → «Проверка»), иначе — поле biome у карты пути (META_MAPS, sim/meta.js), иначе чаща.
   Числа (все — ПРЕДЛОЖЕНО):
   grove — насколько реже рощи (прибавка к порогу шума; 0 — как в чаще), band — ширина чащи по краю поля (доля), dry — сухая трава
   (прибавка к порогу; −1 — травы нет вовсе), rock — отдельные скалы (прибавка; больше — чаще), ridgeZ / ridgeW / gap — гряды: в
   какой доле поля, толщина, разрывы (больше gap — меньше проходов), ridgeH — высота гряды в клетках (12 — как в чаще), tree —
   виды деревьев: доли видов 0 и 1 и редкого (3) среди основного (2) — модели у каждой местности свои (render/trees.js, TREE_SETS), rain — бывают ли дожди, winter — зима весь забег (тепло домам —
   WINTER), snow — снега на земле не меньше, polar — полярные дни и ночи (автор 11.12.2026, только снежная пустошь: «5 дней светло,
   даже ночью. 5 дней темно, даже днём»): по len суток — сначала светло, потом темно; часы суток прежние (sim/weather.js, polarOf).
   wx — какие погодные события бывают и как часто (вес): rain — дожди (с грозами внутри), heat — жара, sand — песчаная буря,
   frost — лютый мороз (зимой в любой местности — только он; WEATHER, data/balance.js).
   Земля — ground(x, z, n, n2, m): цвет клетки по шуму. */
const BIOMES = {
  les: { ru: "Чаща", grove: 0, band: 1, dry: 0, rock: 0, ridgeZ: 0, ridgeW: 0, gap: 0.66, ridgeH: 12, tree: [0.35, 0.25, 0.04], rain: true, wx: { rain: 3, heat: 1 },
    rockTop: "#9b978d", rockSide: "#5f5c57", tuft: null },
  // степь: открыто, рощи редкие, сухой ковыль всюду — пожар бежит по степи; скал мало, дерева мало
  step: { ru: "Степь", grove: 0.17, band: 0.35, dry: 0.4, rock: -0.05, ridgeZ: -0.15, ridgeW: 0, gap: 0.66, ridgeH: 10, tree: [0.25, 0.2, 0.2], rain: true, wx: { rain: 2, heat: 2 },
    rockTop: "#a49c86", rockSide: "#66604f", tuft: [[200, 188, 132], [172, 160, 110], [146, 138, 94]],
    ground: (x, z, n, n2, m) => m < 0.35 ? [96 + 14 * n, 110 + 12 * n, 66 + 8 * n] : m > 0.62 ? [152 + 14 * n + 6 * n2, 144 + 12 * n, 102 + 8 * n] : [128 + 16 * n + 6 * n2, 128 + 14 * n, 86 + 8 * n] },
  // пустыня: песок и дюны, рощи — редкие оазисы, травы нет — пожару нечем идти, дождей нет; скалы песчаника
  desert: { ru: "Пустыня", grove: 0.27, band: 0.12, dry: -1, rock: 0.02, ridgeZ: 0, ridgeW: 0.005, gap: 0.66, ridgeH: 12, tree: [0.35, 0.3, 0.2], rain: false, wx: { heat: 2, sand: 3 },
    rockTop: "#c9a476", rockSide: "#8a6446", tuft: null,
    ground: (x, z, n, n2, m) => { const d = Math.sin((x * 0.11 + z * 0.05) + fbm(x, z, 30, 7) * 6) * 0.5 + 0.5;   // гребни дюн
      return [196 + 18 * n - 22 * d + 6 * n2, 170 + 14 * n - 20 * d, 118 + 10 * n - 16 * d]; } },
  // снежная пустошь: зима весь забег (дрова и уголь на тепло), ели, снег на земле; трава под снегом не горит
  snow: { ru: "Снежная пустошь", grove: 0.08, band: 0.7, dry: -1, rock: 0.01, ridgeZ: 0, ridgeW: 0, gap: 0.66, ridgeH: 12, tree: [0.45, 0.4, 0.5], rain: false, wx: { frost: 1 },
    winter: true, snow: 0.85, polar: { len: 5 }, rockTop: "#a7abb3", rockSide: "#62666e", tuft: null,
    ground: (x, z, n, n2, m) => m < 0.3 ? [150 + 12 * n, 156 + 12 * n, 166 + 10 * n] : [196 + 16 * n + 6 * n2, 202 + 14 * n, 212 + 10 * n] },
  // каньон: красные гряды по всему полю — коридоры и узкие проходы; много камня, мало леса
  canyon: { ru: "Каньон", grove: 0.14, band: 0.35, dry: -0.1, rock: 0.04, ridgeZ: 0.6, ridgeW: 0.045, gap: 0.78, ridgeH: 20, tree: [0.4, 0.25, 0.3], rain: true, wx: { rain: 2, heat: 2 },
    rockTop: "#b86a4c", rockSide: "#70402e", tuft: [[176, 140, 92], [150, 118, 78], [128, 100, 66]],
    ground: (x, z, n, n2, m) => m < 0.4 ? [150 + 14 * n, 92 + 10 * n, 60 + 8 * n] : m > 0.62 ? [184 + 14 * n + 6 * n2, 136 + 12 * n, 92 + 8 * n] : [166 + 16 * n, 110 + 12 * n, 72 + 8 * n] },
};
// ?поляр=день|ночь — держать полярный день или ночь (проверка; только где они есть)
const POLAR_Q = { "день": "day", "ночь": "night" }[new URLSearchParams(location.search).get("поляр")] || null;
// имена в адресе и в окне «Проверка»
const BIOME_Q = { "чаща": "les", "степь": "step", "пустыня": "desert", "снег": "snow", "каньон": "canyon", les: "les", step: "step", desert: "desert", snow: "snow", canyon: "canyon" };
const biomeOf = () => BIOMES[(typeof run !== "undefined" && run && run.biome) || "les"] || BIOMES.les;
// местность нового забега: адрес, карта пути, чаща
function biomePick() { const q = BIOME_Q[new URLSearchParams(location.search).get("местность")];
  if (q) return q; const M = typeof META_MAPS !== "undefined" && typeof META !== "undefined" ? META_MAPS[META.cur] : null;
  return M && BIOMES[M.biome] && !DEMO && !POLIGON ? M.biome : "les"; }

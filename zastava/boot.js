/* Запуск заставы (06.12.2026). Код игры — обычные скрипты с одной общей областью видимости (их имена видны друг
   другу), разложенные по папкам: core/ — поле и пути, data/ — числа, sim/ — правила, render/ — картинка, ui/ — интерфейс.
   Этот модуль берёт three.js и модули-соседи (import), кладёт их в общую область и подгружает скрипты по порядку FILES.
   Порядок важен: что выполняется при загрузке файла, может брать только из файлов выше. Проверка — node tools/zastava_check.mjs. */
import * as THREE from "https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js";
import { mageMeshes, guardMesh } from "../vox-mages.js";
import { TVARI } from "../vox-tvari.js";
import { installDark } from "./lib/zastava-dark.js";
import { initMods } from "./lib/zastava-mods.js";
import { initSquads, MELEE as SQUAD_MELEE } from "./lib/zastava-squads.js";
import { sawmill as voxSawmill, quarry as voxQuarry, farm as voxFarm, tower as voxTower, guardhouse as voxHut, castle as voxCastle, outpost as voxOutpost, storehouse as voxStore, tarPit as voxTar, shrine as voxShrine, hunterLodge as voxHunt, dwelling as voxDwelling, pasture as voxPasture, trophyYard as voxTrophy, archeryYard as voxArcher, campfire as voxCamp, shieldHall as voxShield, elementTower as voxEl, infirmary as voxInf, canteen as voxCanteen, market as voxMarket, bank as voxBank, drillYard as voxDrill, tavern as voxTavern, bakery as voxBakery, smithy as voxSmithy, ruinGrid, stateGrid, partGrid, meshGrid, VS as VOXS, PER as VOXP } from "../vox-houses.js";
import { spellArt, artUrl, TIER_COL, MAT_COL } from "./lib/zastava-spellart.js";
import { newHero, freshPlan, applySlot, applyHour, withYou, afterNight, mealHero, DRILL_K, COST, MOOD, SLOT_RU, mgMul } from "./lib/zastava-day.js";
import { initUI } from "./lib/zastava-ui.js";
import { initAudio } from "./lib/zastava-audio.js";
import { folkModels, FOLK_PIV } from "../vox-folk.js";

Object.assign(globalThis, {   // имена из import — в общую область, скрипты берут их как свои
  THREE, mageMeshes, guardMesh, TVARI, installDark, initMods, initSquads, SQUAD_MELEE, voxSawmill, voxQuarry,
  voxFarm, voxTower, voxHut, voxCastle, voxOutpost, voxStore, voxTar, voxShrine, voxHunt, voxDwelling, voxPasture,
  voxTrophy, voxArcher, voxCamp, voxShield, voxEl, voxInf, voxCanteen, voxMarket, voxBank, voxDrill, voxTavern, voxBakery, voxSmithy, ruinGrid, stateGrid, partGrid, meshGrid,
  VOXS, VOXP, spellArt, artUrl, TIER_COL, MAT_COL, newHero, freshPlan, applySlot, applyHour, withYou, afterNight,
  mealHero, DRILL_K, COST, MOOD, SLOT_RU, mgMul, initUI, initAudio, folkModels, FOLK_PIV,
});

const FILES = [
  "core/env.js",
  "data/engine-snapshot.js",
  "data/balance.js",
  "core/grid.js",
  "core/state.js",
  "core/path.js",
  "core/mapgen.js",
  "sim/stores.js",
  "sim/people.js",
  "sim/coins.js",
  "sim/sectors.js",
  "render/scene.js",
  "render/shadows.js",
  "render/sky.js",
  "render/ground.js",
  "render/terrain.js",
  "render/creatures.js",
  "render/layers.js",
  "render/buildings.js",
  "render/figures.js",
  "ui/camera.js",
  "ui/focus.js",
  "ui/input.js",
  "sim/engine.js",
  "sim/run.js",
  "sim/save.js",
  "sim/night.js",
  "sim/roads.js",
  "sim/zone.js",
  "sim/build.js",
  "sim/walls.js",
  "sim/horde.js",
  "sim/climb.js",
  "sim/fire.js",
  "sim/mages.js",
  "sim/food.js",
  "sim/squads.js",
  "sim/supply.js",
  "sim/daytime.js",
  "sim/folk.js",
  "sim/yields.js",
  "sim/step.js",
  "render/mass.js",
  "render/heat.js",
  "render/draw.js",
  "render/sketch.js",
  "ui/icons.js",
  "ui/tools.js",
  "ui/build-sheet.js",
  "ui/about.js",
  "ui/popup.js",
  "ui/drag.js",
  "ui/hud.js",
  "core/log.js",
  "ui/sound.js",
  "debug.js",
  "main.js",
];

/* Все сразу, но выполняются по порядку (async = false): качаются параллельно — на телефоне это быстрее, чем по одному. */
const base = new URL(".", import.meta.url);
for (const f of FILES) {
  const s = document.createElement("script");
  s.src = new URL(f, base).href; s.async = false;
  s.onerror = () => { document.body.insertAdjacentHTML("beforeend", `<p style="position:fixed;inset:auto 0 0 0;background:#400;color:#fff;padding:8px;z-index:99">Не загрузился ${f}</p>`); };
  document.head.appendChild(s);
}

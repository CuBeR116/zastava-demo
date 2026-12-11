"use strict";
/* Мета между забегами — Академия (решения автора 08.12.2026, «ДИЗАЙН — игра.md», раздел «Академия между забегами»):
   постоянная база из зданий; качается сырьём, привезённым из забега. Здесь — запас меты (в памяти устройства, отдельно от
   сохранения партии), что качает каждое здание, вещи лавки, составные, путь по материку; что достаётся из забега и что
   мета меняет в следующем забеге. Экран — ui/academy.js. Числа и списки — ПРЕДЛОЖЕНО, автор их не сверял. */

const META_KEY = "zastava-meta", META_V = 1;
// сырьё Академии: из забега — дерево и камень со складов, кости, кожа и когти — трофеи ловчего двора
const META_RES = { wood: "дерево", stone: "камень", bone: "кости", hide: "кожа", claw: "когти" };
/* Ветки зданий: уровни с 1; строка уровня — [что есть сейчас, что даст следующий, цена следующего]. */
const META_TRACKS = {
  archive: [
    ["огонь; сверху и катится; холст до 16 × 16", "камень; движение «вал»", { claw: 4, hide: 2, stone: 40 }],
    ["огонь, камень; сверху, катится, вал", "вода", { claw: 6, hide: 3, stone: 60 }],
    ["огонь, камень, вода", "холод; движение «сметает»", { claw: 8, hide: 4, stone: 80 }],
    ["четыре вещества; четыре движения", "ветер; холст до 24 × 24", { claw: 10, hide: 6, stone: 100 }],
    ["пять веществ; холст до 24 × 24", "смола", { claw: 13, hide: 8, stone: 130 }],
    ["шесть веществ", "рост", { claw: 16, hide: 10, stone: 160 }],
    ["семь веществ", "молния", { claw: 20, hide: 12, stone: 200 }],
    ["все вещества и движения; холст до 24 × 24", "", null]],
  walls: [
    ["частокол; обычная высота; до 2 слоёв", "грубый камень; до 3 м; 3 слоя", { wood: 60, stone: 80 }],
    ["грубый камень; до 3 м; 3 слоя", "тёсаный камень; до 5 м", { stone: 160 }],
    ["тёсаный камень; до 5 м; 3 слоя", "окованная; до 8 м", { stone: 260, claw: 4 }],
    ["окованная; до 8 м; 3 слоя", "до 10 м", { stone: 380, claw: 8 }],
    ["окованная; до 10 м; 3 слоя", "", null]],
  start: [
    ["в забег — 80 дерева, 40 камня, 40 пшеницы", "160 дерева, 80 камня, 60 пшеницы", { wood: 100, stone: 40 }],
    ["160 дерева, 80 камня, 60 пшеницы", "260 дерева, 140 камня, 80 пшеницы", { wood: 200, stone: 100 }],
    ["260 дерева, 140 камня, 80 пшеницы", "400 дерева, 220 камня, 100 пшеницы", { wood: 320, stone: 180 }],
    ["400 дерева, 220 камня, 100 пшеницы", "", null]],
  garrison: [
    ["караульня и вышка", "лучники — караульню можно сделать стрелковым двором", { bone: 15, hide: 6, wood: 80 }],
    ["караульня, вышка, лучники", "копейщики", { bone: 25, hide: 8, wood: 120 }],
    ["караульня, вышка, лучники, копейщики", "щитоносцы; вышку можно сделать башней стихии", { bone: 40, hide: 12, wood: 160 }],
    ["все отряды и башни стихий", "", null]],
  store: [
    ["до 600 каждого сырья", "до 1 000 сырья", { wood: 120, stone: 60 }],
    ["до 1 000 сырья", "до 1 600 сырья", { wood: 200, stone: 120 }],
    ["до 1 600 сырья", "до 2 400 сырья", { wood: 300, stone: 200 }],
    ["до 2 400 каждого сырья", "", null]],
  yard: [
    ["котлы холодные — составных нет", "порох: 2 бочонка за забег", { bone: 20, wood: 120 }],
    ["порох — 2 бочонка за забег", "порох — 3 бочонка", { bone: 30, wood: 180, hide: 4 }],
    ["порох — 3 бочонка за забег", "порох — 4 бочонка", { bone: 45, wood: 240, hide: 8 }],
    ["порох — 4 бочонка за забег", "", null]] };
/* Главный корпус — улучшения построек (решено автором 08.12.2026: «пусть пока он выступает за улучшения зданий… 3 уровня…
   зданий для прокачки возьмем пока ресурсные»). У каждой ресурсной постройки своя ветка: в забеге её можно поднять только до
   открытого здесь уровня; облик уровня свой (vox-houses.js, значки ui/l_<постройка><ур>, чертежи ui/s_<постройка><ур>).
   Прочие постройки в забеге — как без Академии, по уровню крепости. Цены — ПРЕДЛОЖЕНО. */
const META_BLV = { saw: "Лесопилка", quarry: "Каменоломня", farm: "Ферма", hunt: "Дом охотника", pasture: "Скотный двор" };
const META_BLV_COST = {
  saw: [{ wood: 80, stone: 40 }, { wood: 180, stone: 110 }, { wood: 300, stone: 200, claw: 6 }],
  quarry: [{ wood: 90, stone: 30 }, { wood: 200, stone: 90 }, { wood: 320, stone: 180, claw: 6 }],
  farm: [{ wood: 70, stone: 30 }, { wood: 160, stone: 90, bone: 10 }, { wood: 280, stone: 180, claw: 6 }],
  hunt: [{ wood: 60, bone: 10 }, { wood: 150, bone: 25, hide: 4 }, { wood: 260, bone: 40, claw: 6 }],
  pasture: [{ wood: 70, stone: 20, bone: 6 }, { wood: 170, stone: 80, hide: 4 }, { wood: 280, stone: 160, claw: 6 }] };
/* IV (автор 11.12.2026: «в мета-прокачке надо прокачать, а в самой заставе крепость 3 уровня позволяет улучшать здание до
   4 уровня»): добыча ×2,5 и этер взятых источников — добыча с нуля (sim/ether.js) */
for (const k in META_BLV) META_TRACKS["b_" + k] = [
  ["в забеге — только I уровень", "II: каменный цоколь, крыша тёсом; добыча ×1,5", META_BLV_COST[k][0]],
  ["в забеге — до II уровня", "III: камень и фахверк, сланец; добыча ×2", META_BLV_COST[k][1]],
  ["в забеге — до III уровня", "IV: этер источников — добыча с нуля; ×2,5", META_BLV_COST[k][2]],
  ["в забеге — до IV уровня", "", null]];
const META_CAP = [0, 600, 1000, 1600, 2400];   // склад: предел каждого сырья по уровню
/* Шаг 2 (автор 11.12.2026: «да, доделывать») — что ветки дают в забеге. Уровни копятся: строка — что прибавляет уровень.
   Архив — вещества и движения мастерской и размер холста (F_MATS: «мета их потом откроет по одному»; старт — огонь, как у
   «Огненного шара»); порох — не знание, а бочонки хоздвора («Запасы»). Стены — до какого камня, высоты (HEIGHT_M) и
   толщины (слоёв); гарнизон — какие виды даёт улучшение караульни и вышки (SPEC); задел — стартовый запас забега. ПРЕДЛОЖЕНО. */
// стихии — по одной на уровень (автор 11.12.2026: «на счёт архива — давай там стихии по одному открывать»)
const META_ARCH = [null,
  { mats: ["fire"], mots: ["drop", "roll"], rank: 16 },
  { mats: ["stone"], mots: ["wall"], rank: 16 },
  { mats: ["water"], mots: [], rank: 16 },
  { mats: ["cold"], mots: ["sweep"], rank: 16 },
  { mats: ["wind"], mots: [], rank: 24 },
  { mats: ["tar"], mots: [], rank: 24 },
  { mats: ["grow"], mots: [], rank: 24 },
  { mats: ["bolt"], mots: [], rank: 24 }];
/* стены на старте — только частокол (автор 11.12.2026: «стену только деревянную оставим пока. Потом игрок увидит, что есть
   огненные твари, с иммунитетом к огню, которые при касании жгут стену по кругу. Это даст ему стимул») */
const META_WALL = [null, { tier: 1, h: 0, w: 2 }, { tier: 2, h: 1, w: 3 }, { tier: 3, h: 2, w: 3 }, { tier: 4, h: 3, w: 3 }, { tier: 4, h: 4, w: 3 }];
const META_SPEC = [null, [], ["archer"], ["spear"], ["shield", "fire", "ice", "earth", "air"]];
const META_START = [null, { wood: 80, stone: 40, food: 40 }, { wood: 160, stone: 80, food: 60 }, { wood: 260, stone: 140, food: 80 }, { wood: 400, stone: 220, food: 100 }];
// порох: бочонок — на столько клеток пороха в рисунке × сила (как смола со склада, sim/forma.js F_TAR_CELLS); ПРЕДЛОЖЕНО
const META_POW_CELLS = 40;
/* Здания на экране: id → ветки (с названием, если веток две), что за место. Касание здания — карточка. */
const AC_BLD = {
  archive: { name: "Архив", what: "книга кругов: вещества, движения, холст", tracks: [["archive", ""]], go: "forma",
    act: ["Рисовать круг", "Книга кругов — одна на все забеги: что нарисовано здесь, берётся в забег; нарисованное в забеге возвращается сюда."] },
  main: { name: "Главный корпус", what: "улучшения построек и стен забега", tracks: [...Object.keys(META_BLV).map(k => ["b_" + k, META_BLV[k]]), ["walls", "Стены"], ["start", "Задел"]] },
  arena: { name: "Арена", what: "гарнизон: отряды и башни", tracks: [["garrison", ""]] },
  store: { name: "Склад", what: "ресурсы: сырьё и бочонки", tracks: [["store", ""]], stock: true },
  yard: { name: "Хоздвор", what: "варка составных", tracks: [["yard", ""]] },
  train: { name: "Тренировочные площадки", what: "проверка кругов", go: "polygon", act: ["На полигон",
    "Полигон: ночь без конца, этер полон, ничего не тратится и не копится. Проверить свой круг на толпе тварей до забега."] },
  gate: { name: "Ворота", what: "выход из Академии", go: "karta", act: ["В путь", "Путь по материку: выбрать следующую карту, собрать бочонки в дорогу и выступить."] },
  snar: { name: "Общежитие", what: "снаряжение героинь", go: "snar", act: ["Снаряжение", "Переодеть героинь: посох, мантия, оберег. Вещи — из сундука; новые покупают в лавке."] },
  shop: { name: "Лавка", what: "вещи для героинь", go: "lavka", act: ["Войти в лавку", "Склянки, мантии, обереги — за трофеи с тварей. Купленное ложится в сундук."] },
  stables: { name: "Стойла призванных", what: "призыв", shut: "существо, что атакует и защищается." },
  pen: { name: "Загон опасных", what: "пойманные твари", shut: "изучать тварей — что их берёт." } };
/* Вещи лавки — не запас и не скорость сбора (их качают в забеге), а сторона. Слоты — как в RPG (автор 11.12.2026: «посох,
   мантия, браслет, кольца (2 шт), может шляпа»; «героиня на полный рост, как в РПГ, снаряжение надо выдавать»): шляпа, посох,
   мантия, оберег, браслет, два кольца. Вещь покупается раз, носит её одна героиня. fx — что делает в забеге: cut — дешевле
   доля веществ (all — все круги), cast — сбор быстрее, tire — ночь утомляет меньше, sat — сытость за ночь медленнее, mood —
   настроение не ниже, shrine — святилище сильнее (sim/mages.js, sim/night.js, sim/daytime.js). Всё — ПРЕДЛОЖЕНО. */
const META_SLOTS = { head: "Шляпа", hand: "Посох", body: "Мантия", neck: "Оберег", wrist: "Браслет", ring1: "Кольцо", ring2: "Кольцо" };
// вид вещи → слоты, куда её можно надеть (кольцо — в любое из двух)
const META_SLOT_OF = { head: ["head"], hand: ["hand"], body: ["body"], neck: ["neck"], wrist: ["wrist"], ring: ["ring1", "ring2"] };
const META_ITEMS = [
  { id: "oak", slot: "hand", name: "Посох из обожжённого дуба", effect: "огонь дешевле на 10 %", fx: { cut: { fire: 0.1 } }, cost: { bone: 12, claw: 3 } },
  { id: "hook", slot: "hand", name: "Жезл с костяным крюком", effect: "камень и смола дешевле на 10 %", fx: { cut: { stone: 0.1, tar: 0.1 } }, cost: { bone: 14, hide: 2 } },
  { id: "icestaff", slot: "hand", name: "Посох со льдистым стеклом", effect: "вода и холод дешевле на 10 %", fx: { cut: { water: 0.1, cold: 0.1 } }, cost: { bone: 14, claw: 3, stone: 30 } },
  { id: "hat", slot: "head", name: "Широкополая шляпа", effect: "сбор круга быстрее на 10 %", fx: { cast: 0.1 }, cost: { hide: 4, bone: 8 } },
  { id: "hood", slot: "head", name: "Капюшон из шкуры", effect: "ночь на поле утомляет на 15 % меньше", fx: { tire: 0.15 }, cost: { hide: 5, claw: 1 } },
  { id: "tarcoat", slot: "body", name: "Мантия с пропиткой", effect: "ночь на поле утомляет на треть меньше", fx: { tire: 1 / 3 }, cost: { hide: 6, bone: 6 } },
  { id: "cloak", slot: "body", name: "Дорожный плащ", effect: "за ночь сытость падает вдвое медленнее", fx: { sat: 0.5 }, cost: { hide: 5, wood: 40 } },
  { id: "fang", slot: "neck", name: "Оберег из клыка", effect: "настроение не опускается ниже 30", fx: { mood: 30 }, cost: { claw: 4, bone: 4 } },
  { id: "dust", slot: "neck", name: "Ладанка с этерной пылью", effect: "святилище наполняет её хозяйку вдвое быстрее", fx: { shrine: 2 }, cost: { claw: 6, stone: 40 } },
  { id: "copper", slot: "wrist", name: "Медный браслет со знаками", effect: "все круги дешевле на 5 %", fx: { cut: { all: 0.05 } }, cost: { bone: 10, stone: 30 } },
  { id: "clawband", slot: "wrist", name: "Браслет из когтей", effect: "сбор круга быстрее на 8 %", fx: { cast: 0.08 }, cost: { claw: 5, hide: 2 } },
  { id: "spark", slot: "ring", name: "Кольцо с искрой", effect: "огонь дешевле на 5 %", fx: { cut: { fire: 0.05 } }, cost: { claw: 3, bone: 6 } },
  { id: "river", slot: "ring", name: "Кольцо из речного камня", effect: "камень и вода дешевле на 5 %", fx: { cut: { stone: 0.05, water: 0.05 } }, cost: { stone: 40, bone: 4 } },
  { id: "silver", slot: "ring", name: "Серебряное кольцо", effect: "настроение не опускается ниже 20", fx: { mood: 20 }, cost: { bone: 10, hide: 2 } },
  { id: "ethring", slot: "ring", name: "Кольцо из этерного кристалла", effect: "святилище наполняет её хозяйку в полтора раза быстрее", fx: { shrine: 1.5 }, cost: { claw: 8, stone: 30 } }];
const META_HEROES = [["linea", "Линея", "Линеи"], ["erein", "Эрейн", "Эрейн"], ["velaina", "Велайна", "Велайны"]];
/* Составные: открывает уровень хоздвора (need), сколько бочонков за забег при уровне хоздвора. Смола — не здесь: её варит
   смоляная яма в заставе (автор 08.12.2026: «смолу давай только в заставе делать»); угля, масла и клея в мастерской нет —
   из хоздвора пока только порох (11.12.2026). */
const META_MIX = [
  { id: "powder", name: "Порох", need: 2, per: [0, 0, 2, 3, 4], note: "лежит и ждёт огня; в мастерской — ряд «Запасы»" }];
/* Путь по материку: чем дальше от Сельгара, тем больше тварей (k — множитель волн) и меньше места (tight — чаща по краю
   шире, рощ и скал больше: core/mapgen.js). Следующая открывается, когда пройдена прошлая. */
/* Местности по материку (автор 11.12.2026: «раскидай карты по материку»; data/biomes.js): опушка — чаща, холмы — степь, дальше —
   пески (вставлены третьими), ущелье — каньон, край материка — снежная пустошь. Сохранения до этого — mapsV (metaLoad). */
const META_MAPS = [
  { name: "Опушка у Сельгара", x: 601, y: 429, k: 1, tight: 0, biome: "les", note: "волны как сейчас" },
  { name: "Степные холмы", x: 662, y: 482, k: 1.5, tight: 0.35, biome: "step", note: "тварей ×1,5; степь — сухая трава горит, леса мало" },
  { name: "Пески", x: 612, y: 786, k: 1.75, tight: 0.5, biome: "desert", note: "тварей ×1,75; пустыня — дерева почти нет, дождей нет" },
  { name: "Красное ущелье", x: 352, y: 690, k: 2, tight: 0.7, biome: "canyon", note: "тварей ×2; каньон — коридоры в скалах" },
  { name: "Край материка", x: 751, y: 86, k: 3, tight: 1, biome: "snow", note: "тварей ×3; снежная пустошь — зима весь забег" }];
/* x, y — точка на ткани Кальдена (1536 × 1024, «Арты/Глобальная карта — 2026-12-04/_основа», ui/academy/kalden): опушка —
   у южного подножия Сельгара, холмы — сухая равнина Деня, пески — сухой юг Деня, ущелье — западная горная дуга, край —
   тундра у северного моря (на север путь один — через Академию). Места — по «ГЕОГРАФИЯ — записка.md» (11.12.2026). */
const META_MAPS_V = 2;

function metaFresh() { return { v: META_V, res: { wood: 0, stone: 0, bone: 0, hide: 0, claw: 0 },
  lvl: { archive: 1, walls: 1, start: 1, garrison: 1, store: 1, yard: 1, b_saw: 1, b_quarry: 1, b_farm: 1, b_hunt: 1, b_pasture: 1 }, owned: {}, eq: { linea: {}, erein: {}, velaina: {} },
  barrels: {}, take: {}, carry: {}, map: 0, cur: 0, done: [], runs: 0, loot: null, mapsV: META_MAPS_V }; }
function metaLoad() { try { const m = JSON.parse(localStorage.getItem(META_KEY) || "null");
  if (m && m.v === META_V) { const f = metaFresh(), lvl = { ...f.lvl, ...m.lvl };
    // до 08.12.2026 допуск был один на все постройки (lvl.build) — переносится на каждую ресурсную
    if (lvl.build) { for (const k in META_BLV) lvl["b_" + k] = Math.max(lvl["b_" + k], Math.min(3, lvl.build)); delete lvl.build; }
    // Архив до 11.12.2026 — пять уровней, теперь четыре; бочонки смолы, угля, масла — их больше нет
    lvl.archive = Math.min(lvl.archive, META_TRACKS.archive.length);
    for (const o of [m.barrels, m.take, m.carry]) if (o) for (const k in o) if (!META_MIX.some(x => x.id === k)) delete o[k];
    // пески вставлены третьими (11.12.2026): карты с третьей — на одну дальше; пройденное ущелье открывает и пески
    if ((m.mapsV || 1) < 2) { const sh = i => i >= 2 ? i + 1 : i; m.map = sh(m.map || 0); m.cur = sh(m.cur || 0); if (m.loot) m.loot.map = sh(m.loot.map || 0);
      const d = m.done || []; m.done = [d[0], d[1], d[2], d[2], d[3]]; m.mapsV = META_MAPS_V; }
    return { ...f, ...m, res: { ...f.res, ...m.res }, lvl, eq: { ...f.eq, ...m.eq } }; } } catch (e) { /* нет памяти — с нуля */ }
  return metaFresh(); }
const META = metaLoad();
function metaSave() { try { localStorage.setItem(META_KEY, JSON.stringify(META)); } catch (e) { /* память недоступна — мета живёт до перезагрузки */ } }
// ?сырьё=N — проверка: сырья Академии не меньше N каждого
{ const v = Math.round(+new URLSearchParams(location.search).get("сырьё") || 0);
  if (v > 0) { for (const k in META.res) META.res[k] = Math.max(META.res[k], v); metaSave(); } }

const metaRow = key => META_TRACKS[key][Math.min(META.lvl[key], META_TRACKS[key].length) - 1];
const metaCan = cost => !!cost && Object.keys(cost).every(k => META.res[k] >= cost[k]);
const metaCap = () => META_CAP[Math.min(META.lvl.store, META_CAP.length - 1)];
const metaSlots = () => Math.min(4, META.lvl.store + 1);   // сколько видов бочонков брать в дорогу
function metaUpgrade(key) { const c = metaRow(key)[2]; if (!metaCan(c)) return false;
  for (const k in c) META.res[k] -= c[k]; META.lvl[key]++; metaSave(); return true; }
function metaBuy(id) { const it = META_ITEMS.find(i => i.id === id); if (!it || META.owned[id] || !metaCan(it.cost)) return false;
  for (const k in it.cost) META.res[k] -= it.cost[k]; META.owned[id] = true; metaSave(); return true; }
// кто носит вещь id: [героиня, слот] или null
function metaWhere(id) { for (const h in META.eq) for (const sl in META.eq[h]) if (META.eq[h][sl] === id) return [h, sl]; return null; }
const metaWho = id => { const w = metaWhere(id); return w ? w[0] : null; };
/* надеть вещь на героиню (или снять, если уже на ней); у другой — забрать; кольцо — в свободный слот кольца, нет свободного —
   вместо первого. slot — в какой слот (касание слота на кукле) */
function metaWear(hero, id, slot) { const it = META_ITEMS.find(i => i.id === id); if (!it) return; const w = metaWhere(id), eq = META.eq[hero] || (META.eq[hero] = {});
  if (w && w[0] === hero && (!slot || slot === w[1])) { eq[w[1]] = null; metaSave(); return; }
  if (w) META.eq[w[0]][w[1]] = null;
  const ok = META_SLOT_OF[it.slot]; const sl = slot && ok.includes(slot) ? slot : ok.find(k => !eq[k]) || ok[0];
  eq[sl] = id; metaSave(); }
// снять со слота
function metaUnwear(hero, slot) { if (META.eq[hero]) { META.eq[hero][slot] = null; metaSave(); } }
const metaMapOpen = i => i === 0 || !!META.done[i - 1];

/* Конец забега: что везут в Академию (ПРЕДЛОЖЕНО). Выстояли все волны — дерево и камень со складов и трофеи; пала крепость —
   только трофеи ловчего двора. Трофеи: кости — по счёту трофеев, кожа — пятая часть, когти — клыки загонных. Склад Академии
   держит не больше своего предела. Хоздвор за забег варит свои бочонки. Пройденная карта открывает следующую. */
function metaRunEnd(won, res) { const tr = Math.floor((run && run.trophies) || 0), got = { bone: tr, hide: Math.floor(tr / 5), claw: (run && run.fangs) || 0 };
  if (won) { got.wood = Math.floor(res.wood || 0); got.stone = Math.floor(res.stone || 0); }
  const cap = metaCap(), loot = { won, map: META.cur, got: {}, lost: {}, mix: {} };
  for (const k in got) { const room = Math.max(0, cap - META.res[k]), put = Math.min(room, got[k]);
    if (got[k] > 0) loot.got[k] = put; if (got[k] > put) loot.lost[k] = got[k] - put; META.res[k] += put; }
  for (const x of META_MIX) { const n = x.per[Math.min(META.lvl.yard, x.per.length - 1)]; if (n) { META.barrels[x.id] = (META.barrels[x.id] || 0) + n; loot.mix[x.id] = n; } }
  if (won) META.done[META.cur] = true;
  // книга кругов — назад в Архив; несожжённый порох — на склад
  if (run && run.forma) META.book = JSON.parse(JSON.stringify(run.forma));
  if (run && run.powder > 0) { META.barrels.powder = (META.barrels.powder || 0) + run.powder; loot.back = run.powder; run.powder = 0; }
  META.carry = {}; META.runs++; META.loot = loot; metaSave(); return loot; }

/* Что мета меняет в забеге: допуск уровней ресурсных построек — по Главному корпусу; волны и теснота — по карте пути (шаг 1,
   08.12.2026); стены, гарнизон, задел, вещества Архива, порох из запасов, вещи героинь (шаг 2, 11.12.2026). MG — что легло
   на этот забег; в демо и на полигоне мета не вмешивается (MG.on — нет, всё открыто, как раньше). С ?допуск в адресе
   уровни построек — по нему. */
const META_NIGHTS0 = NIGHTS.slice(), META_START0 = { ...START_RES };
const MG = { on: false, wall: null, spec: null, arch: null, tight: 0 };
// вещества, движения и холст, что открыл Архив уровня lvl (уровни копятся)
function metaArch(lvl) { const o = { mats: new Set(), mots: new Set(), rank: 8 };
  for (let i = 1; i <= Math.min(lvl, META_ARCH.length - 1); i++) { const a = META_ARCH[i]; a.mats.forEach(k => o.mats.add(k)); a.mots.forEach(k => o.mots.add(k)); o.rank = Math.max(o.rank, a.rank); }
  return o; }
// на каком уровне Архива открывается вещество или движение (для замка в мастерской)
const metaArchAt = (k, mot) => { for (let i = 1; i < META_ARCH.length; i++) if ((mot ? META_ARCH[i].mots : META_ARCH[i].mats).includes(k)) return i; return 0; };
function metaApply() { MG.on = !DEMO && !POLIGON; if (!MG.on) return;
  if (!new URLSearchParams(location.search).has("допуск")) for (const k in META_BLV) ACAD.kind[k] = Math.min(4, META.lvl["b_" + k] || 1);
  const M = META_MAPS[META.cur] || META_MAPS[0], L = META.lvl;
  for (let i = 0; i < NIGHTS.length; i++) NIGHTS[i] = Math.round(META_NIGHTS0[i] * M.k);
  MG.tight = M.tight || 0;
  MG.wall = META_WALL[Math.min(L.walls, META_WALL.length - 1)];
  MG.spec = new Set(); for (let i = 1; i <= Math.min(L.garrison, META_SPEC.length - 1); i++) META_SPEC[i].forEach(k => MG.spec.add(k));
  MG.arch = metaArch(L.archive);
  const st = META_START[Math.min(L.start || 1, META_START.length - 1)];
  START_RES.wood = st.wood; START_RES.stone = st.stone; START_RES.food = st.food; }
metaApply();
/* Гарнизон: вид улучшения караульни и вышки (SPEC) открыт Ареной */
const metaSpecOk = k => !MG.on || !MG.spec || MG.spec.has(k);
const metaSpecAt = k => { for (let i = 1; i < META_SPEC.length; i++) if (META_SPEC[i].includes(k)) return i; return 0; };
/* Стены: до какого камня (TIERS), высоты (HEIGHT_M) и толщины (слоёв) — Главный корпус */
const wallCapTier = () => MG.on && MG.wall ? Math.min(WALL_MAX, MG.wall.tier) : WALL_MAX;
const wallCapH = () => MG.on && MG.wall ? MG.wall.h : HEIGHT_M.length - 1;
const wallCapW = () => MG.on && MG.wall ? MG.wall.w : 3;
/* Мастерская: открыто ли вещество / движение / холст (Архив); порох — из запасов (бочонки хоздвора, run.powder) */
function formaMatOk(k) { if (!MG.on) return true;
  if (k === "powder") return META.lvl.yard >= 2 || !!(run && run.powder > 0);
  return !MG.arch || MG.arch.mats.has(k); }
const formaMotOk = k => !MG.on || !MG.arch || MG.arch.mots.has(k);
const formaRankOk = N => !MG.on || !MG.arch || N <= MG.arch.rank;
// бочонков пороха на круг: по META_POW_CELLS клеток пороха × сила, не меньше 1 (как смола, sim/forma.js fTarNeed)
function fPowNeed(s) { if (!s || !s.d) return 0; const pi = fMi("powder"); let k = 0; for (let j = 0; j < s.d.length; j++) if (s.d[j] === pi) k++;
  return k ? Math.max(1, Math.ceil(k * s.pow / META_POW_CELLS)) : 0; }
/* Книга кругов — в Архиве (11.12.2026): одна на все забеги. Новый забег берёт её копию (sim/run.js), конец забега кладёт
   книгу обратно (metaRunEnd) — нарисованное в забеге не пропадает; «Рисовать круг» в Архиве открывает её же. */
const metaBook = () => (MG.on && META.book ? JSON.parse(JSON.stringify(META.book)) : null);

/* Вещи героинь в забеге (автор 08.12.2026: покупка в Академии; действие — ПРЕДЛОЖЕНО). i — порядок SQUAD (Линея, Эрейн, Велайна). */
function metaWears(i, id) { if (!MG.on) return false; const sq = SQUAD[i], h = sq && META_HEROES.find(x => x[1] === sq[0]);
  return !!h && Object.values(META.eq[h[0]] || {}).includes(id); }
// fx всех вещей на героине i (массив)
function metaFx(i) { if (!MG.on) return []; const sq = SQUAD[i], h = sq && META_HEROES.find(x => x[1] === sq[0]); if (!h) return [];
  return Object.values(META.eq[h[0]] || {}).map(id => (META_ITEMS.find(t => t.id === id) || {}).fx).filter(Boolean); }
// сбор круга: доля времени (шляпа, браслет из когтей), не меньше 0,6
const metaCastK = i => Math.max(0.6, 1 - metaFx(i).reduce((a, f) => a + (f.cast || 0), 0));
/* посох из обожжённого дуба — огонь на 10 % дешевле; жезл с крюком — камень и смола: доля этих веществ в цене круга
   (по весу k, как costOf) — на 10 % меньше. Только свой круг: у «Ровно» и библиотечных веществ нет. */
function metaCost(s, i) { const c = s.cost; if (!MG.on || !s.forma || !s.chain || !s.chain[0]) return c;
  const fx = metaFx(i).filter(f => f.cut); if (!fx.length) return c;
  // доля каждого вещества в цене (по весу k, как costOf) × скидка вещей на него; all — на весь круг
  let all = 0, cut = 0; for (const v of s.chain[0].d) { if (!v) continue; const k = fKey(v), w = F_MATS[k].k; all += w;
    for (const f of fx) cut += w * ((f.cut[k] || 0) + (f.cut.all || 0)); }
  return all ? Math.max(1, Math.round(c * (1 - Math.min(0.5, cut / all)))) : c; }
// оберег, серебряное кольцо — настроение не ниже своего
const metaMoodFloor = (i, h) => { const m = metaFx(i).reduce((a, f) => Math.max(a, f.mood || 0), 0); if (m && h.mood < m) h.mood = m; };
/* после ночи (sim/night.js, afterNight): мантия с пропиткой — ночная усталость на треть меньше; дорожный плащ — сытость за
   ночь падает вдвое медленнее; оберег — настроение не ниже 30 */
function metaAfterNight(i, h, tire0, sat0) { if (!MG.on) return; const fx = metaFx(i);
  const t = fx.reduce((a, f) => a * (1 - (f.tire || 0)), 1), sk = fx.reduce((a, f) => a * (f.sat || 1), 1);
  if (t < 1 && h.tire > tire0) h.tire = tire0 + (h.tire - tire0) * t;
  if (sk < 1 && h.sat < sat0) h.sat = sat0 - (sat0 - h.sat) * sk;
  metaMoodFloor(i, h); }
// ладанка с этерной пылью, кольцо из этерного кристалла — святилище наполняет хозяйку быстрее
const metaShrineK = i => metaFx(i).reduce((a, f) => a * (f.shrine || 1), 1);

"use strict";
/* Свой круг — форма удара рисунком (перенос пробы «Форма — рисунок», 07.12.2026): вещества, движения, цепочка шагов,
   земля меняется насовсем, путь орды с подъёмом, рост леса. Холст и мастерская — ui/forma.js. */

/* Решено автором 06–07.12.2026 (ДИЗАЙН — игра.md, «Мета между партиями — идеи»): форму удара игрок рисует сам; днём в
   мастерской — холст, ночью круг кладут касанием; на поле бьёт только собранный круг. Вещества (камень-яма, вода,
   огонь, холод, смола, рост) и движения (сверху, вал, сметает, катится) — как в пробе; мета их потом откроет по одному.
   Рука магов (моё решение, ПРЕДЛОЖЕНО): собранная цепочка — один жетон «Свой круг» рядом с библиотечными кругами, а не
   вместо них. Цена жетона — сумма собранных шагов (costOf); маг берётся тот же, что для любого круга (pickMage): у кого
   хватает этера и кто соберёт быстрее; сбор — цена / поток мага + 0,3 с. Касание — шаги бьют по очереди в одну точку через
   0,75 с; верх рисунка смотрит от крепости к точке (к орде); зажать поле — прицел: ведите палец, куда смотрит верх.
   Числа — из пробы, ПРЕДЛОЖЕНО. Масштаб тот же: тварь — клетка, урон — от T_HP 10, как в пробе.
   07.12.2026 автор: насыпь — не вещество, а движение «Вал» («по факту ставит стену из земли или льда»), и вал — из любого
   вещества: камень — земляной вал, холод — ледяная стена (тает в воду), вода — вал воды (сразу растекается), огонь — стена
   огня (горит долго, не держит), смола — смоляной вал (оплывает в лужу), рост — живая изгородь. Старые шаги «насыпь» — камень · вал. */
const FORMA_NAME = "Свой круг", FORMA = { gap: 0.75, formS: 0.3, src: 10 };
/* Цены веществ за клетку — по канону Конструктора (ELEM_COST: земля 1, вода 1,5, воздух 2, огонь 3; автор 08.12.2026: «по формуле
   держать огонь горячим дорого; чуть огня, но много смолы или дерева — огонь долго горит, и это дешевле»; выбран «канон цен +
   горит по топливу»): камень и смола (земля) ×1, вода и холод (вода) ×1,5, ветер ×2, огонь ×3, рост — ×1,5 (живое в каноне
   дороже — ступенью; ПРЕДЛОЖЕНО). Огонь без топлива гаснет за пару секунд; клетка со смолой горит, пока смола не выгорит
   (fFireCell), лес — своим ходом (sim/fire.js). Поэтому «искра + много смолы» дешевле чистого огня и горит дольше. */
const F_MATS = {
  stone: { name: "Камень", short: "яма", ws: "земляной вал", hex: "#9a7b58", k: 1.0, dmg: 1.3,
    w: "Земляной вал по рисунку. Твари лезут через него медленно и роют, пока не сроют до прежней земли.",
    d: "Земля проседает по рисунку: сверху — яма с валом по краю, колесом — борозда, ладонью — сгребает землю и насыпает в конце пути." },
  water: { name: "Вода", short: "вода", ws: "вал воды", hex: "#4d9de0", k: 1.5, dmg: 0.25,
    w: "Вал воды по рисунку — не держит: сразу растекается вниз и собирается в ямах; заморозьте, пока стоит, — будет ледяная стена.",
    d: "Заливает и течёт вниз, собирается в ямах. Твари плывут медленно и тонут в глубокой. Заморозьте, пока плывут, — вмёрзнут, а в глубокой воде насмерть." },
  fire: { name: "Огонь", short: "огонь", ws: "стена огня", hex: "#ff8c2e", k: 3.0, dmg: 1.0,
    w: "Стена огня по рисунку: горит вдвое дольше удара сверху, но не держит — орда идёт сквозь и горит. Лес и смолу поджигает.",
    d: "Самое дорогое вещество. Без топлива гаснет за пару секунд; на смоле и в лесу горит, пока есть чем гореть, — искра со смолой дешевле и дольше. Орда огня не боится. Воду выпаривает, лёд растапливает." },
  cold: { name: "Холод", short: "холод", ws: "ледяная стена", hex: "#c6e8ff", k: 1.5, dmg: 0.3,
    w: "Ледяная стена по рисунку. Не роют — лезут медленно. Через полминуты тает: вода стекает в ямы, на ровном уходит в землю; огонь топит сразу.",
    d: "Замораживает тварей и воду. Кто плыл — вмерзает. Замёрзший ров держит, как мост, пока лёд не растает." },
  tar: { name: "Смола", short: "смола", ws: "смоляной вал", hex: "#5a3d26", k: 1.0, dmg: 0.1,
    w: "Смоляной вал по рисунку — не держит: за несколько секунд оплывает в широкую лужу, в ней твари вязнут втрое медленнее. Подожгите — горит долго и жарко.",
    d: "Дешёвое топливо. Густо течёт вниз и копится в ямах; в смоле твари вязнут втрое медленнее. Подожгите хоть искрой — горит, пока не выгорит: смолы больше — горит дольше, огонь бежит по всей луже." },
  grow: { name: "Рост", short: "лес", ws: "изгородь", hex: "#5aa84a", k: 1.5, dmg: 0,
    w: "Живая изгородь по рисунку: лес встаёт почти взрослым. Лес — не путь тварям; горит, если поджечь.",
    d: "Сажает лес по рисунку — только на земле: не на скалах, не в воде, не в смоле и не под постройками. Растёт сам; на пепле вдвое быстрее, у воды тоже быстрее; за день подрастает. Лес — не путь тварям, и огонь бежит по нему сам." },
  /* Ветер (автор 07.12.2026: «давай ещё стихию ветер; ветер плюс камни — торнадо с камнями; огонь + ветер + смола — синий смерч,
     и так далее»): ветер в рисунке делает удар вихрем — остальные вещества рисунка его начинка (fVortex); «вал» из ветра —
     стена ветра, отбрасывает тварей к орде. Цена воздуха — ×2 к земле, как в Конструкторе. ПРЕДЛОЖЕНО. */
  wind: { name: "Ветер", short: "вихрь", ws: "стена ветра", hex: "#bfd9d6", k: 2.0, dmg: 0.4,
    w: "Стена ветра по рисунку: несколько секунд дует к орде — твари, что лезут через неё, отлетают назад.",
    d: "Вихрь: затягивает тварей и кружит, потом отбрасывает оглушёнными. Другие вещества рисунка — его начинка." },
  /* Порох (автор 08.12.2026: «надо бы расширить арсенал для экспериментов… смерч и камни… а если докинуть туда порох и огонь?
     смерч кидает свои камни во все стороны; полёт фантазии»). Составное, как смола: потом — из «Запасов» Академии, пока —
     кистью; цена как у земли (×1: этер только кладёт готовое). Есть ли порох в мире книги — не знаю; ПРЕДЛОЖЕНО. Лежит, не
     течёт; вода мочит насовсем; огонь, жар калёных камней и горящий сосед поджигают — клетки вспыхивают цепочкой (дорожка —
     фитиль) и бьют вокруг; в яме заперт — сильнее и рвёт землю камнями. В каменном шаре — бомба, в вихре с огнём — взрыв. */
  powder: { name: "Порох", short: "порох", ws: "пороховая дорожка", hex: "#4a4744", k: 1.0, dmg: 0.05,
    w: "Пороховая дорожка по рисунку. Лежит и ждёт огня.",
    d: "Лежит, где упал, не течёт и ждёт огня; вода мочит его насовсем." },
  /* Молния (автор 08.12.2026: «сама по себе слабая; брызнуть лужу воды и молнию — уже хорошо; шар с водой и молнией — тоже
     лучше; смерч с водой и молнией, который бьёт всех врагов и всё поджигает ударами — вот такие эксперименты нужны»). В
     Конструкторе такой стихии нет — ближе всего воздух в фазе плазмы; цена — как воздух, ×2. МОЯ ДОГАДКА; числа — ПРЕДЛОЖЕНО.
     На земле не лежит: разряд (fBoltStrike) с запасом урона по числу клеток. Сам бьёт до трёх ближайших и гаснет; вода и грязь
     проводят — всем, кто в одной луже; мокрые твари (WET) берут вдвое и передают соседним мокрым; дерево рядом притягивает удар
     на себя; куда ударила — поджигает траву, лес, смолу, порох. Игроку про связки не говорим: «мы даём простор». */
  bolt: { name: "Молния", short: "молния", ws: "грозовая черта", hex: "#e8d44a", k: 2.0, dmg: 0.05,
    w: "Грозовая черта по рисунку: несколько секунд бьёт разрядами тех, кто на ней.",
    d: "Разряд в точку: бьёт двух-трёх ближайших и гаснет. На земле не остаётся." },
};
for (const m of Object.values(F_MATS)) m.lin = hexL(m.hex);
const F_MOTS = {
  drop: { name: "Сверху", sub: "молот", k: 1.0, d: "Падает в точку касания: кого накрыло — полный удар, вокруг на три клетки — сбиты с ног." },
  wall: { name: "Вал", sub: "стена", k: 1.2, d: "Встаёт из земли по рисунку в точке касания; кто стоял на рисунке — сбит с ног." },
  sweep: { name: "Сметает", sub: "ладонь", k: 1.4, d: "Скользит от точки касания и тащит толпу перед собой, пока хватает силы, потом бросает её оглушённой." },
  roll: { name: "Катится", sub: "колесо", k: 1.2, d: "Рисунок — вид сверху на тело: круг — шар, прямоугольник — каток. Катится и давит, пока хватает силы: каждая тварь отнимает силу, под горку разгоняется, в гору и в воде тормозит; валит лес." },
};
const F_RANKS = [["Студент", 8], ["Выпускник", 12], ["Инструктор", 16], ["Хранитель", 24]];
const F_SHAPES = {
  "Шар": (u, v) => (u - 0.5) ** 2 + (v - 0.5) ** 2 <= 0.38 ** 2,
  "Молот": (u, v) => u >= 0.08 && u <= 0.92 && v >= 0.3 && v <= 0.68,
  "Копьё": (u, v, N) => (v > 0.3 && v < 0.96 && Math.abs(u - 0.5) <= Math.max(0.5 / N + 0.01, 0.045)) || (v >= 0.04 && v <= 0.32 && Math.abs(u - 0.5) <= (v - 0.04) / 0.28 * 0.15 + 0.5 / N),
  "Коса": (u, v) => Math.hypot(u - 0.5, v - 0.9) <= 0.62 && Math.hypot(u - 0.5, v - 1.15) > 0.72,
  "Ладонь": (u, v) => {
    if (u >= 0.2 && u <= 0.8 && v >= 0.46 && v <= 0.92) return true;
    for (let i = 0; i < 4; i++) { const a = 0.2 + i * 0.155; if (u >= a && u <= a + 0.115 && v >= (i === 0 || i === 3 ? 0.2 : 0.1) && v <= 0.47) return true; }
    const ax = 0.8, ay = 0.62, bx = 0.97, by = 0.38, t = clamp(((u - ax) * (bx - ax) + (v - ay) * (by - ay)) / ((bx - ax) ** 2 + (by - ay) ** 2), 0, 1);
    return Math.hypot(u - ax - t * (bx - ax), v - ay - t * (by - ay)) <= 0.065; },
  "Кольцо": (u, v) => { const d = Math.hypot(u - 0.5, v - 0.5); return d >= 0.27 && d <= 0.42; },
  "Полоса": (u, v) => Math.abs(v - 0.5) <= 0.07,
};
/* Смесь веществ в одном шаге (автор 07.12.2026: «разрешим объединять в одно заклинание несколько стихий… даст волю
   фантазиям»): у каждой клетки рисунка — своё вещество, вещество в мастерской — цвет кисти. Кольцо камнем, внутри огонь
   и смола — шар-оболочка, раскалывается и разбрызгивает начинку; сверху огонь и смола — смола ложится, огонь её поджигает.
   d — индекс вещества + 1 (0 — пусто); строкой — буква на клетку (F_CODE), старое «1» — вещество шага (fMigrate). */
const F_KEYS = Object.keys(F_MATS);
const F_CODE = { stone: "k", water: "v", fire: "o", cold: "h", tar: "s", grow: "r", wind: "w", powder: "p", bolt: "m" };
const F_UNCODE = {}; F_KEYS.forEach((k, i) => { F_UNCODE[F_CODE[k]] = i + 1; });
const fMi = key => Math.max(1, F_KEYS.indexOf(key) + 1);
const fKey = mi => F_KEYS[mi - 1] || "stone";
function fShape(name, N, mi) { const d = new Uint8Array(N * N), f = F_SHAPES[name], v = mi || 1;
  for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) d[r * N + c] = f((c + 0.5) / N, (r + 0.5) / N, N) ? v : 0;
  return d; }
const fEnc = d => Array.from(d, v => v ? F_CODE[fKey(v)] : "0").join("");
const fDec = (s, N, mat) => Uint8Array.from(String(s || "").padEnd(N * N, "0").slice(0, N * N), ch => ch === "0" ? 0 : ch === "1" ? fMi(mat || "stone") : F_UNCODE[ch] || 0);
/* какие вещества в рисунке, по убыванию числа клеток */
function fMatsOf(d) { const cnt = new Array(F_KEYS.length + 1).fill(0); for (const v of d) if (v) cnt[v]++;
  return F_KEYS.map((k, i) => [k, cnt[i + 1]]).filter(a => a[1]).sort((a, b) => b[1] - a[1]).map(a => a[0]); }

/* ---------- цена ---------- */
/* Цена = Σ по клеткам (вещество клетки) × край × движение × сила × 0,8 × смесь; «край» — насколько рисунок изрезан против круга
   той же площади. Смесь (автор 07.12.2026: «сделай смесь дороже — чем больше разных, тем дороже общий»): каждое следующее
   вещество в рисунке — ×F_MIX ко всей цене, хоть одна клетка: 2 — ×1,5, 3 — ×2,25, 4 — ×3,4, все 7 — ×11,4. С ценами веществ
   по канону (08.12.2026) шар в 120 клеток: камень — ~105 этера, чистый огонь — ~320, 10 клеток огня и 110 смолы — ~210 и горит
   десятки секунд. Линея: запас 1900, поток 100. Числа — ПРЕДЛОЖЕНО. */
const F_MIX = 1.5;
function costOf(s) { const N = s.N, d = s.d; let cells = 0, per = 0, ks = 0; const seen = new Set();
  for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) { const v = d[r * N + c]; if (!v) continue; cells++; ks += F_MATS[fKey(v)].k; seen.add(v);
    if (r === 0 || !d[(r - 1) * N + c]) per++; if (r === N - 1 || !d[(r + 1) * N + c]) per++;
    if (c === 0 || !d[r * N + c - 1]) per++; if (c === N - 1 || !d[r * N + c + 1]) per++; }
  if (!cells) return { cells: 0, edge: 1, k: 1, kinds: 0, mix: 1, cost: 0 };
  const edge = Math.max(1, per / (2 * Math.sqrt(Math.PI * cells)) / 1.128), kinds = seen.size, mix = F_MIX ** (kinds - 1);
  return { cells, edge, k: ks / cells, kinds, mix, cost: Math.round(ks * edge * F_MOTS[s.mot].k * s.pow * 0.8 * mix) }; }

/* Смола — ресурс города (автор 08.12.2026: «Смолу давай только в заставе делать. А круги со смолой будут тратить саму
   смолу»): смоляная яма варит её из дерева (sim/stores.js, getRes("tar")). Круг со смолой берёт со склада по 1 на
   F_TAR_CELLS клеток смолы в рисунке × сила, не меньше 1; не хватает — круг не собирается (sim/mages.js, act). На полигоне
   не списывается. Число — ПРЕДЛОЖЕНО: рисунок с полосой смолы в ~90 клеток при силе 1 — 5 смолы, яма даёт 1 в час. */
const F_TAR_CELLS = 20;
function fTarNeed(s) { if (!s || !s.d) return 0; const ti = fMi("tar"); let k = 0; for (let j = 0; j < s.d.length; j++) if (s.d[j] === ti) k++;
  return k ? Math.max(1, Math.ceil(k * s.pow / F_TAR_CELLS)) : 0; }

/* «Ровно» (автор 09.12.2026: «как можно в заклинаниях добавить, чтобы дыры в земле закрыть? То есть вал, но чтобы
   выравнивание»; «поставим его на кнопке „В дело“. Игрок в него нажимает, и тыкает и туда летит заклинание, которое
   выравнивает»). Готовое заклинание, не рисунок: в круге F_LEVEL.R клеток земля становится вровень (FGOF → 0) — ямы
   засыпает, валы срезает; стены, постройки, скалы не трогает. Что было в яме — вода и смола — вытесняется на кольцо
   за краем пятна и растекается, лёд ломается в воду, порох, грязь, калёные камни и мёрзлая корка засыпаны. Цена — по
   объёму: base + k × сумма |FGOF| по клеткам. Только днём, с кнопки «в дело». Всё — ПРЕДЛОЖЕНО: R 8 клеток (1,6 м)
   накрывает яму каменного круга с валом по краю (замер 09.12: яма в 131 клетку, глубина 3, вал 1 — 186 этера). */
const F_LEVEL = { R: 8, base: 20, k: 0.5, T: 0.7 };
function formaLevelPlan(x, z) { formaLand(); const cx = x | 0, cz = z | 0, R = F_LEVEL.R, cells = []; let vol = 0, wet = 0;
  for (let dz = -R; dz <= R; dz++) for (let dx = -R; dx <= R; dx++) { const xx = cx + dx, zz = cz + dz;
    if (dx * dx + dz * dz > R * R || xx < 0 || zz < 0 || xx >= GW || zz >= GH) continue; const c = zz * GW + xx;
    // яма карты (KT 7) — засыпается (fillPit, sim/roads.js), в цене — во всю глубину PIT_D (10.12.2026)
    if (KT[c] === 7) { cells.push(c); vol += PIT_D; continue; }
    if (fSolid(c)) continue;
    cells.push(c); vol += Math.abs(FGOF[c]); wet += FWAT[c] + FTAR[c]; }
  return { cells, vol, wet, cost: Math.round(F_LEVEL.base + F_LEVEL.k * vol) }; }
/* маг собрал — ком земли падает на пятно (вид — как удар сверху) */
function formaLevelCast(job) { const cells = formaLevelPlan(job.x, job.z).cells, si = fMi("stone"); if (!cells.length) return;
  fEffects.push({ k: "drop", lvl: true, id: ++fSeq, t: 0, T: F_LEVEL.T, cells, mats: cells.map(() => si), x: job.x, z: job.z, s: { pow: 1 } }); }
function fLevel(e) { const cells = e.cells, inn = new Set(cells), R = F_LEVEL.R + 2, cx = e.x | 0, cz = e.z | 0; let w = 0, t = 0;
  let pits = 0;
  for (const c of cells) { if (KT[c] === 7) { if (fillPit(c)) pits++; continue; }
    if (fSolid(c)) continue;
    if (FICE[c]) { FICE[c] = 0; flowDirty = true; }
    w += FWAT[c]; t += FTAR[c]; FWAT[c] = 0; FTAR[c] = 0; FIRE[c] = 0; FMUD[c] = 0; FHOT[c] = 0;
    if (FFZ[c] > 0) FFZ[c] = 0;
    if (FPOW[c] > 0) { FPOW[c] = 0; fPWS.delete(c); }
    if (FGOF[c] !== 0) fGround(c, 0); }
  // вода и смола из ямы — на кольцо за краем, дальше растекаются сами
  if (w > 0.01 || t > 0.01) { const ring = [];
    for (let dz = -R; dz <= R; dz++) for (let dx = -R; dx <= R; dx++) { const xx = cx + dx, zz = cz + dz;
      if (dx * dx + dz * dz > R * R || xx < 0 || zz < 0 || xx >= GW || zz >= GH) continue; const c = zz * GW + xx; if (!inn.has(c) && !fSolid(c)) ring.push(c); }
    for (const c of ring) { if (w > 0.01) { FWAT[c] += w / ring.length; fWet(c); } if (t > 0.01) { FTAR[c] += t / ring.length; fTarry(c); } } }
  // засыпали яму — путь орде и обозам заново, тень — как у выработанной скалы
  if (pits) { if (phase === "night") { computeCart(); startJob(); } else { computeFlow(false); } shadowRepair(); }
  fBurst(cells, "wall", Math.min(200, cells.length), 6); SND.play("tower_earth", { at: [e.x, e.z] }); }

/* ---------- мастерская: шаги в забеге ---------- */
/* Книга кругов (автор 07.12.2026: «готовые круги убрать и заменить на готовые из конструктора»; «книга → редактор»;
   «в руку — выбранные, до 4»). run.forma — книга (в сохранении вместе с run): ранг холста (общий), круги slots — у каждого
   id, имя, черновик (d строкой букв веществ, mat — кисть, движение, сила, дальность), собранный круг b (или null) и hand —
   в руке ли ночью. Библиотечных кругов движка в руке больше нет: в руке — до F_HAND собранных кругов книги (LIB["forma:id"]).
   Стартовый круг — «Огненный шар» (автор: «я бы дал только огонь», порядок стихий — ещё решает). */
const F_HAND = 4;
/* стартовый «Огненный шар» — шар поменьше (r 0,26 листа): огонь дорогой (×3), цена — как у прежнего библиотечного (~190) */
function formaNew() { const N = 16, d = new Uint8Array(N * N); for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) if (Math.hypot((c + 0.5) / N - 0.5, (r + 0.5) / N - 0.5) <= 0.26) d[r * N + c] = fMi("fire");
  const s = { id: 1, name: "Огненный шар", d: fEnc(d), mat: "fire", mot: "roll", pow: 1, range: 36, hand: true };
  s.b = { d: s.d, mat: s.mat, mot: s.mot, pow: s.pow, range: s.range };
  return { rank: N, cur: 0, nextId: 2, slots: [s] }; }
/* сохранения до книги: шаг 1 — «Свой круг» в руке, шаги 2–3 старой цепочки — кругами книги, не в руке */
function fBook(F) { if (!F.nextId) F.nextId = 1;
  F.slots.forEach((q, i) => { if (!q.id) { q.id = F.nextId++; if (!q.name) q.name = i ? `Круг ${i + 1}` : "Свой круг"; if (q.hand === undefined) q.hand = i === 0; delete q.on; }
    if (q.id >= F.nextId) F.nextId = q.id + 1; }); return F; }
const formaKey = q => "forma:" + q.id;
/* шаг «насыпь» из сохранений до 07.12.2026 — камень · вал; рисунок «0101» — буквами вещества шага */
function fMigrate(q) { if (!q) return q; if (q.mat === "raise") { q.mat = "stone"; q.mot = "wall"; }
  if (q.d && /^[01]+$/.test(q.d) && q.d.includes("1")) q.d = q.d.replace(/1/g, F_CODE[F_MATS[q.mat] ? q.mat : "stone"]);
  return q; }
/* что выходит из шага одним словом: яма, вода… или земляной вал, ледяная стена…; смесь — через «+» */
const fShort1 = (m, mot) => mot === "wall" ? F_MATS[m].ws : F_MATS[m].short;
/* Подпись смеси — только что в рисунке, через «+». Что из смеси выйдет (синий смерч, пар, бомба…), игроку не говорим — автор
   08.12.2026: «убери подсказки, мы даём простор»; «мы не будем говорить игроку о таких идеях… чтобы игрок сидел и выдумывал». */
const fShort = s => { const ms = s.mats && s.mats.length ? s.mats : [s.mat]; return ms.map(m => fShort1(m, s.mot)).join(" + "); };
/* шаг для ночи: mat — вещество большинства клеток, mats — все по убыванию */
const fStep = (q, N) => { fMigrate(q); const d = fDec(q.d, N, q.mat), mats = fMatsOf(d);
  return { N, d, mats, mat: mats[0] || (F_MATS[q.mat] ? q.mat : "stone"), mot: F_MOTS[q.mot] ? q.mot : "drop", pow: clamp(+q.pow || 1, 0.5, 3), range: clamp(+q.range || 36, 8, 70) }; };
/* Круги книги — в LIB (ключ «forma:id»: имя, шаг, цена, значок — рисунок) и в руку — отмеченные hand, до F_HAND по порядку
   книги. Удалённые из книги — из LIB. Значок — рисунок на круге пергамента; в поле — круг из Конструктора (krugPrepare). */
function formaSync() { if (!run) return; if (!run.forma) run.forma = formaNew(); const F = fBook(run.forma), keys = new Set();
  for (const q of F.slots) { fMigrate(q); fMigrate(q.b); if (!q.b) continue; const s = fStep(q.b, F.rank), c = costOf(s); if (!c.cells) continue;
    const key = formaKey(q); keys.add(key); s.key = key;
    const L = LIB[key] || (LIB[key] = { key, forma: true, kind: "forma", art: null, tier: "school", hp: 0, formS: FORMA.formS });
    // порох — бочонками из запасов Академии (sim/meta.js fPowNeed)
    L.name = q.name; L.chain = [s]; L.cost = Math.max(1, c.cost); L.tar = fTarNeed(s); L.powder = fPowNeed(s);
    const ik = F.rank + "|" + q.b.d; if (L.ik !== ik && typeof document !== "undefined") { const cv = document.createElement("canvas"); cv.width = cv.height = 64;
      fPaint(cv.getContext("2d"), s, 64, false, true); L.icon = cv.toDataURL(); L.ik = ik; }
    if (typeof krugPrepare === "function") krugPrepare(s, key); }
  for (const k of Object.keys(LIB)) if (k.startsWith("forma:") && !keys.has(k)) delete LIB[k];
  run.hand = F.slots.filter(q => q.hand && keys.has(formaKey(q))).slice(0, F_HAND).map(formaKey);
  if (sel >= run.hand.length) sel = 0; }
/* выбранный в руке круг книги (или null) */
const formaSel = () => { const s = run && LIB[run.hand[sel]]; return s && s.forma ? s : null; };
/* рисунок шага на холсте: пергамент, сетка, клетки цветом своего вещества (round — для значка: круг пергамента) */
function fPaint(ctx, s, px, grid, round) { const N = s.N, cs = px / N;
  ctx.clearRect(0, 0, px, px);
  if (round) { ctx.save(); ctx.beginPath(); ctx.arc(px / 2, px / 2, px / 2, 0, Math.PI * 2); ctx.clip(); }
  const g = ctx.createRadialGradient(px / 2, px / 2, px * 0.1, px / 2, px / 2, px * 0.75); g.addColorStop(0, "#d8c7a0"); g.addColorStop(1, "#b49a70");
  ctx.fillStyle = g; ctx.fillRect(0, 0, px, px);
  if (grid) { ctx.strokeStyle = "rgba(80,58,30,.2)"; ctx.lineWidth = 1; ctx.beginPath();
    for (let i = 1; i < N; i++) { const v = Math.round(i * cs) + 0.5; ctx.moveTo(v, 0); ctx.lineTo(v, px); ctx.moveTo(0, v); ctx.lineTo(px, v); } ctx.stroke();
    ctx.strokeStyle = "rgba(80,58,30,.45)"; ctx.beginPath(); ctx.moveTo(px / 2 - cs * 0.6, px / 2); ctx.lineTo(px / 2 + cs * 0.6, px / 2); ctx.moveTo(px / 2, px / 2 - cs * 0.6); ctx.lineTo(px / 2, px / 2 + cs * 0.6); ctx.stroke(); }
  for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) { const v = s.d[r * N + c]; if (!v) continue;
    ctx.fillStyle = "#24190f"; ctx.fillRect(Math.floor(c * cs), Math.floor(r * cs), Math.ceil(cs), Math.ceil(cs));
    ctx.fillStyle = F_MATS[fKey(v)].hex; ctx.fillRect(Math.floor(c * cs) + 1, Math.floor(r * cs) + 1, Math.ceil(cs) - 2, Math.ceil(cs) - 2); }
  if (round) ctx.restore(); }

/* ---------- земля, вода, смола, лёд ---------- */
/* Массивы по клеткам заводятся при первом своём круге (до него — ни байта): FGOF — сдвиг земли (яма −, насыпь +; в клетках,
   0,2 м), FWAT — глубина воды, FTAR — смолы, FICE — лёд (FICT — сколько ему таять). Вода и смола текут только по списку
   мокрых клеток (fWL, fTL) — не по всему полю: на 1024 его миллион клеток. FASH — пепел (удобрение) — всегда. */
let FGOF = null, FWAT = null, FTAR = null, FICE = null, FICT = null, FDW = null, FMK = null, FMR = null, FINW = null, FINT = null, FMAT = null, FBLUE = null;
/* реакции смеси (08.12.2026): грязь, мороз смолы и грязи (сколько держится), жар калёных камней, порох — по клеткам */
let FMUD = null, FFZ = null, FHOT = null, FPOW = null;
let fWL = [], fTL = [], fStamp = 1, fTerr = false, fTerrT = 0, fAcc = 0, fGrowT = 0;
const FASH = new Uint8Array(NC), fGrow = new Set();
function formaLand() { if (FGOF) return;
  FGOF = new Float32Array(NC); FWAT = new Float32Array(NC); FTAR = new Float32Array(NC); FICE = new Uint8Array(NC); FICT = new Float32Array(NC);
  FDW = new Float32Array(NC); FMK = new Int32Array(NC); FMR = new Int32Array(NC); FINW = new Uint8Array(NC); FINT = new Uint8Array(NC);
  /* вещество клетки под ударом (вместе с отметкой FMK): смесь бьёт каждая клетка своим */
  FMAT = new Uint8Array(NC);
  /* синий огонь синего смерча (огонь + смола + ветер) — клетка горит синим, пока горит (render/draw.js) */
  FBLUE = new Uint8Array(NC);
  FMUD = new Uint8Array(NC); FFZ = new Float32Array(NC); FHOT = new Float32Array(NC); FPOW = new Float32Array(NC); }
const F_N4 = [1, -1, GW, -GW];
const fSolid = c => !PASS[c] || PALHP[c] > 0 || BID[c] > 0 || KT[c] === 1 || KT[c] === 6 || KT[c] === 7;
/* мёрзлая смола держит высоту, как лёд */
const fHardTar = c => FFZ[c] > 0 && FTAR[c] > 0.05 ? FTAR[c] : 0;
const fSurf = c => FGOF ? FGOF[c] + (FICE[c] ? FWAT[c] : 0) + fHardTar(c) : 0;
const fTop = c => FGOF ? FGOF[c] + FWAT[c] + FTAR[c] : 0;
const fCell = (x, z) => (clamp(z, 0, GH - 0.001) | 0) * GW + (clamp(x, 0, GW - 0.001) | 0);
/* земля клетки поменялась: рельеф куска — заново, в яме земля — дыра (дно рисует рельеф), путь орды — заново */
function fGround(c, v) { FGOF[c] = v; const o = fo(c); floorData[o + 3] = v < -0.05 || KT[c] === 7 ? 0 : 255; floorDirty = true; tMark(c); fTerr = true; flowDirty = true; }
/* вода мочит порох насовсем */
function fWet(c) { if (FPOW[c] > 0) { FPOW[c] = 0; fPWS.delete(c); } if (!FINW[c]) { FINW[c] = 1; fWL.push(c); } }
function fTarry(c) { if (!FINT[c]) { FINT[c] = 1; fTL.push(c); } FUEL[c] = 255; BURNT[c] = 0; }
function fWaterStep(dt) { if (!fWL.length) return; const rate = Math.min(1, dt * 14), n0 = fWL.length;
  for (let h = 0; h < n0; h++) { const i = fWL[h], w = FWAT[i]; if (w <= 0.001 || FICE[i]) continue;
    const x = i % GW, z = (i / GW) | 0, s = FGOF[i] + w; let tot = 0, d0 = 0, d1 = 0, d2 = 0, d3 = 0;
    for (let q = 0; q < 4; q++) { if ((q === 0 && x === GW - 1) || (q === 1 && x === 0) || (q === 2 && z === GH - 1) || (q === 3 && z === 0)) continue;
      const j = i + F_N4[q]; if (FICE[j] || fSolid(j)) continue; const dd = s - FGOF[j] - FWAT[j];
      if (dd > 0) { tot += dd; if (q === 0) d0 = dd; else if (q === 1) d1 = dd; else if (q === 2) d2 = dd; else d3 = dd; } }
    if (!tot) continue;
    const mv = Math.min(w, tot * 0.5) * rate; FDW[i] -= mv;
    if (d0) { FDW[i + 1] += mv * d0 / tot; fWet(i + 1); } if (d1) { FDW[i - 1] += mv * d1 / tot; fWet(i - 1); }
    if (d2) { FDW[i + GW] += mv * d2 / tot; fWet(i + GW); } if (d3) { FDW[i - GW] += mv * d3 / tot; fWet(i - GW); } }
  const keep = [];
  /* погода (sim/weather.js, ПРЕДЛОЖЕНО 11.12.2026): в дождь лужи не уходят в землю; лёд в снегопад и на снегу тает вдвое медленнее,
     в дождь — в полтора раза быстрее; в жару лужи высыхают (evap), лёд тает ×melt; в лютый мороз вода за ~2 с сама схватывается
     льдом на ice секунд, не тает и в мёрзлую землю не уходит (проба 11.12: лужа 5×5 на ровном — 35 клеток льда, держатся) */
  const wk = wxKind(), frost = wk === "frost", soak = wk === "rain" || frost ? 0 : wk === "heat" ? WEATHER.heat.evap : 0.004,
    melt = frost ? 0 : wk === "heat" ? WEATHER.heat.melt : wk === "rain" ? 1.5 : wk === "snow" || (run && run.wx && run.wx.snow >= 0.3) ? 0.5 : 1;
  for (const i of fWL) { let w = FWAT[i] + FDW[i] - soak * dt; FDW[i] = 0; if (w < 0.03 && !FICE[i]) w = 0; FWAT[i] = Math.max(0, w);
    if (frost && w > 0.05 && !FICE[i] && Math.random() < dt * 0.5) { FICE[i] = 1; FICT[i] = WEATHER.frost.ice; flowDirty = true; }
    if (FICE[i]) { FICT[i] -= dt * melt; if (FICT[i] <= 0 || FWAT[i] < 0.04) { FICE[i] = 0; flowDirty = true; } }
    if (FWAT[i] > 0 || FICE[i]) keep.push(i); else FINW[i] = 0; }
  fWL = keep; }
function fTarStep(dt) { if (!fTL.length) return; const rate = Math.min(1, dt * 3), n0 = fTL.length;
  for (let h = 0; h < n0; h++) { const i = fTL[h], w = FTAR[i]; if (w <= 0.001) continue;
    if (FFZ[i] > 0) continue;
    const x = i % GW, z = (i / GW) | 0, s = FGOF[i] + FWAT[i] + w; let tot = 0; const dd4 = [0, 0, 0, 0];
    for (let q = 0; q < 4; q++) { if ((q === 0 && x === GW - 1) || (q === 1 && x === 0) || (q === 2 && z === GH - 1) || (q === 3 && z === 0)) continue;
      const j = i + F_N4[q]; if (fSolid(j)) continue; const dd = s - FGOF[j] - FWAT[j] - FTAR[j]; if (dd > 0.05) { dd4[q] = dd; tot += dd; } }
    if (!tot) continue;
    const mv = Math.min(w, tot * 0.5) * rate; FDW[i] -= mv;
    for (let q = 0; q < 4; q++) if (dd4[q] > 0) { const j = i + F_N4[q]; FDW[j] += mv * dd4[q] / tot; fTarry(j); } }
  const keep = [];
  for (const i of fTL) { const w = FTAR[i] + FDW[i]; FDW[i] = 0; FTAR[i] = w < 0.02 ? 0 : w; if (FTAR[i] > 0) keep.push(i); else FINT[i] = 0; }
  fTL = keep; }
/* огонь по клетке от своего круга: смола — долгий жаркий, лес — пожар, лёд тает, вода выкипает, земля горит недолго */
function fFire(c, dur) { if (FIRE[c] <= 0) newFire.push(c); if (FBLUE) FBLUE[c] = 0; FIRE[c] = Math.max(FIRE[c], dur); FUEL[c] = Math.max(FUEL[c], 255); }
/* порох — вспыхнет; мёрзлая смола и грязь — оттают (мокрая грязь не горит — сохнет); вода — пар, он обжигает (fSteamAcc) */
function fireAt(c, dur, evap) { if (fSolid(c)) return;
  if (FPOW[c] > 0.05) fPowIgnite(c);
  if (FFZ[c] > 0) { FFZ[c] = 0; flowDirty = true; }
  if (FTAR[c] > 0.05) { fFire(c, dur * 2.5); return; }
  if (FMUD[c]) { fDry(c); return; }
  if (FOR[c] && FWAT[c] <= 0.3 && !FICE[c]) { BURNT[c] = 0; FUEL[c] = Math.max(FUEL[c], 255); ignite(c); return; }
  if (FICE[c]) { FICE[c] = 0; flowDirty = true; fSteam(c, 3); return; }
  if (FWAT[c] > 0.05) { FWAT[c] = Math.max(0, FWAT[c] - 1 - evap); fSteam(c, 2); fSteamAcc.push(c); if (FWAT[c] > 0.3) return; }
  fFire(c, dur); }
/* огонь в клетке горит (из fireTick, раз в 0,1 с): смола сгорает и зажигает соседнюю смолу, вода гасит и выкипает */
/* смола — топливо: клетка горит, пока смола не выгорит (0,035 за секунду; лужа растекается и горит вся — удар сверху «искра +
   110 клеток смолы» силой ×1,5 горит ~25 с против 2–3 с у чистого огня; смоляной вал — дольше) */
function fFireCell(c, d) { if (FTAR[c] > 0.05) { FTAR[c] = Math.max(0, FTAR[c] - 0.035 * d); FUEL[c] = 255; FIRE[c] = Math.max(FIRE[c], 0.3);
    /* синий огонь бежит по смоле синим */
    // в дождь огонь бежит по смоле слабее — ×WXF.tar (0,7; ПРЕДЛОЖЕНО 11.12.2026, автор не подтвердил)
    for (const o of F_N4) { const j = c + o; if (j >= 0 && j < NC && FTAR[j] > 0.05 && FIRE[j] <= 0 && Math.random() < 4 * d * WXF.tar) { fFire(j, 12); if (FBLUE && FBLUE[c]) FBLUE[j] = 1; } } }
  if (FWAT[c] > 0.05 && !FICE[c]) { FWAT[c] = Math.max(0, FWAT[c] - 1.2 * d); if (Math.random() < 0.05) fSteam(c, 1); if (FWAT[c] > 0.6 && FTAR[c] <= 0.05) FIRE[c] = 0; }
  /* огонь топит мёрзлую смолу и поджигает порох рядом — пороховая дорожка горит от любого огня, хоть от лесного пожара */
  if (FFZ[c] > 0) { FFZ[c] = 0; flowDirty = true; }
  for (const o of F_N4) { const j = c + o; if (j >= 0 && j < NC && FPOW[j] > 0.05) fPowIgnite(j); } }
/* мороз: гасит огонь и жар (калёные камни — паром); вода — лёд; смола — твёрдая корка, грязь — твёрдая земля, насыпь — мёрзлый вал,
   его не роют (FFZ — сколько держится) */
function freezeAt(c, p) { if (FIRE[c] > 0) FIRE[c] = 0.01; if (FHOT[c] > 0) { FHOT[c] = 0; fSteam(c, 1); return; }
  if (FWAT[c] > 0.05) { FICE[c] = 1; FICT[c] = 18 + 8 * p; fWet(c); flowDirty = true; }
  /* в дождь земля мокрая — холод сковывает её тонким скользким льдом и без лужи (ПРЕДЛОЖЕНО 11.12.2026: дождь толкает к льду) */
  else if (wxKind() === "rain" && !fSolid(c) && !FOR[c] && !(FTAR[c] > 0.05) && !FMUD[c]) { FWAT[c] = Math.max(FWAT[c], 0.15); FICE[c] = 1; FICT[c] = 18 + 8 * p; fWet(c); flowDirty = true; }
  if (FTAR[c] > 0.05 || FMUD[c] || FGOF[c] > 0.05) { if (!(FFZ[c] > 0)) fFS.add(c); FFZ[c] = Math.max(FFZ[c], 20 + 8 * p); flowDirty = true; } }
function fSteam(c, m) { const x = c % GW + 0.5, z = ((c / GW) | 0) + 0.5; for (let j = 0; j < m; j++) gput(x + Math.random() - 0.5, fTop(c) + 1, z + Math.random() - 0.5, 4, 0.3, 0.32, 0.34); }

/* ---------- реакции смеси: пар, грязь, калёные камни, мёрзлая смола, порох, осколки ---------- */
/* Автор 08.12.2026 выбрал все четыре реакции из предложенных и добавил порох («полёт фантазии»). Канон Конструктора пишет только
   стихии, составное — результат; что из чего выходит — по физике, МОЯ ДОГАДКА; числа — ПРЕДЛОЖЕНО.
   Пар: огонь по воде — облако 4 с, обжигает тех, кто внутри; тепло огня ушло в пар — не поджигает.
   Грязь: земля и вода одного удара рядом — грязь: вязнут вчетверо (сильнее воды), не тонут, не течёт; мороз — твёрдая земля,
   огонь и жар — сушат; за день высыхает.
   Калёные камни: земля рядом с огнём одного удара держит жар 10 + 5 × сила с (камень копит тепло — огонь без топлива не пропадает
   зря): жжёт тех, кто стоит и лезет, поджигает смолу и порох, воду выпаривает; холод гасит.
   Мёрзлая смола: холод на смоле — твёрдая корка: не течёт, не вяжет, держит высоту (смоляной вал + холод — стена), твари крошат её
   быстрее земли; оттаивает за 20 + 8 × сила с, огонь растапливает и поджигает.
   Порох: огонь — вспышка клетки и соседей через 0,05 с (дорожка — фитиль); в яме заперт — сильнее и швыряет камни.
   Вторая пачка скрытых связок (автор 08.12.2026 на список предложенного: «давай все наверное»); правила — МОЯ ДОГАДКА, числа — ПРЕДЛОЖЕНО:
   «В смоле» (TARD): тварь, прошедшая смолу, вымазана 12 с; от огня, жара, искры молнии, взрыва и горящего соседа вспыхивает сразу —
   факел: бежит, роняет горящую смолу и поджигает тех, кто рядом.
   Замёрзшую (FRZ) камень раскалывает: удар сверху, ладонь и осколки — урон втрое, взрыв — вдвое; каменный шар тратит на таких вчетверо
   меньше силы и почти не тормозит.
   Паровая бомба: каменный шар, внутри вода и огонь — котёл без клапана: встал — рвёт паром (слабее пороха, не поджигает), оболочка —
   осколками, над местом — облако пара; пар мочит.
   Скользкий лёд: тварь на льду едет прямо, как вошла, и свернуть не может; упёрлась — дальше шагом. Шар по льду не теряет ход.
   Стена ветра несёт по ветру огонь, пар и порох, а на льду сдувает и тварей.
   Мёрзлый земляной вал: холод по насыпи — её не роют, пока не оттает (FFZ, как у смолы и грязи).
   Пар проводит молнию, как вода; высокая земля рядом (вал, край ямы) забирает разряд, как дерево. */
const fSteamAcc = [], fMS = new Set(), fFS = new Set(), fHS = new Set(), fPWS = new Set(), fPQS = new Set();
let fPQ = [], fBlasts = [], fShards = [], fFlash = [], fBolts = [];
/* факелы этого шага (x, z, время — для рисования) и капли горящей смолы за ними (клетка, когда вспыхнет) */
let fTorch = [], fDrip = [];
const F_N8 = [1, -1, GW, -GW, GW + 1, GW - 1, -GW + 1, -GW - 1];
function fMud(c) { if (fSolid(c) || FMUD[c]) return; FMUD[c] = 1; fMS.add(c); FWAT[c] = Math.max(0, FWAT[c] - 1.2); if (FPOW[c]) { FPOW[c] = 0; fPWS.delete(c); } }
function fDry(c) { if (!FMUD[c]) return; FMUD[c] = 0; fMS.delete(c); fSteam(c, 1); }
function fHeat(c, t) { if (fSolid(c)) return; if (!(FHOT[c] > 0)) fHS.add(c); FHOT[c] = Math.max(FHOT[c], t); }
/* земля рядом с водой того же удара — грязь (и вода рядом с землёй), рядом с огнём — калёная; 8 соседей, mk — отметка удара */
function fMixCast(cells, p, mk) { const si = fMi("stone"), wi = fMi("water"), oi = fMi("fire");
  for (const c of cells) { const m = FMAT[c]; if (m !== si && m !== wi) continue; let nw = false, nf = false, ns = false;
    for (const o of F_N8) { const j = c + o; if (j < 0 || j >= NC || Math.abs((j % GW) - (c % GW)) > 1 || FMK[j] !== mk) continue; const q = FMAT[j];
      if (q === wi) nw = true; else if (q === oi) nf = true; else if (q === si) ns = true; }
    if (m === si) { if (nw) fMud(c); if (nf) fHeat(c, 10 + 5 * p); } else if (ns) fMud(c); } }
/* пар: клетки, где огонь попал по воде за этот кадр, — одним облаком (облако моложе 0,3 с — дополняется) */
function fSteamFlush() { if (!fSteamAcc.length) return; const cells = fSteamAcc.splice(0), last = fEffects[fEffects.length - 1];
  if (last && last.k === "steam" && last.t < 0.3) { for (const c of cells) last.cells.push(c); last.acc = 9; return; }
  fEffects.push({ k: "steam", id: ++fSeq, t: 0, T: 4, dps: 5, cells, mk: 0, acc: 9, box: null }); SND.play("frost_pulse", { at: [cells[0] % GW, (cells[0] / GW) | 0] }); }
function fSteamTick(e, dt) { e.t += dt;
  if ((e.acc += dt) > 0.5) { e.acc = 0; e.mk = ++fStamp; for (const c of e.cells) { FMK[c] = e.mk; for (const o of F_N8) { const j = c + o; if (j >= 0 && j < NC) FMK[j] = e.mk; } } e.box = fBox(e.cells); }
  const [x0, x1, z0, z1] = e.box;
  for (let i = 0; i < n; i++) { const x = X[i], z = Z[i]; if (x < x0 - 1 || x > x1 + 1 || z < z0 - 1 || z > z1 + 1 || FMK[(z | 0) * GW + (x | 0)] !== e.mk) continue; fHit(i, e.dps * dt * (KIND[i] ? 0.5 : 1)); WET[i] = Math.max(WET[i], 5); }
  return e.t >= e.T; }
function fSteamDraw(e, time) { const k = Math.max(0, Math.min(1, e.t / 0.3, (e.T - e.t) / 1.2)), st = Math.max(1, (e.cells.length / 70) | 0);
  for (let j = 0; j < e.cells.length; j += st) { const c = e.cells[j], f = (time * 0.5 + j * 0.37) % 1, y = fTop(c) + 0.4 + f * 5, x = c % GW + 0.5 + Math.sin(j + time) * 0.7, z = ((c / GW) | 0) + 0.5 + Math.cos(j * 1.3 + time) * 0.7;
    gput(x, y, z, (3 + 4 * f) * k, 0.5 * k, 0.52 * k, 0.55 * k);
    if (j % 2 === 0) { const s = (1.2 + 1.4 * f) * k; UN.put(x - s / 2, y, z - s / 2, s, s, s, 0.86, 0.89, 0.92); } } }
/* жар калёных камней: остывает; поджигает смолу и порох, сушит грязь, топит лёд, выпаривает воду (и сам остывает быстрее) */
function fHotTick(dt) { if (!fHS.size) return;
  for (const c of fHS) { FHOT[c] -= dt; if (FHOT[c] <= 0) { FHOT[c] = 0; fHS.delete(c); continue; }
    if (FTAR[c] > 0.05 && FIRE[c] <= 0) fFire(c, 12); if (FPOW[c] > 0.05) fPowIgnite(c);
    if (FMUD[c]) { fDry(c); FHOT[c] -= 2; }
    if (FICE[c]) { FICE[c] = 0; flowDirty = true; fSteam(c, 1); FHOT[c] -= 2; }
    else if (FWAT[c] > 0.05) { FWAT[c] = Math.max(0, FWAT[c] - 1.5 * dt); FHOT[c] -= 2 * dt; if (Math.random() < 3 * dt) fSteam(c, 1); } } }
/* мороз смолы и грязи держится FFZ секунд, потом оттаивает: смола снова течёт и вяжет, путь — заново */
function fFrostTick(dt) { if (!fFS.size) return;
  for (const c of fFS) { FFZ[c] -= dt; if (FFZ[c] <= 0 || (!(FTAR[c] > 0.05) && !FMUD[c] && !(FGOF[c] > 0.05))) { FFZ[c] = 0; fFS.delete(c); flowDirty = true; } } }
/* порох: поджечь клетку — в очередь; вспыхнет через d с и подожжёт 8 соседей (дорожка горит ~20 клеток в секунду) */
// в дождь порох отсырел — не вспыхивает ни от чего (wxPowderWet, sim/weather.js; автор 11.12.2026: «у игрока не работает порох»)
function fPowIgnite(c, d) { if (!(FPOW[c] > 0.05) || fPQS.has(c) || wxPowderWet()) return; fPQS.add(c); fPQ.push({ c, t: fSimT + (d || 0.05) }); }
function fPowTick() { if (!fPQ.length) return; const now = fSimT, keep = [];
  for (const q of fPQ) { if (q.t > now) { keep.push(q); continue; } const c = q.c, a = FPOW[c]; fPQS.delete(c); if (!(a > 0.05)) continue; FPOW[c] = 0; fPWS.delete(c);
    /* в яме (ниже земли на полклетки) порох заперт — бьёт в полтора раза сильнее и швыряет камни из стенок */
    const pit = FGOF[c] < -0.5, x = c % GW + 0.5, z = ((c / GW) | 0) + 0.5;
    fBlast(x, z, 1.8 + 0.2 * a, (2.5 + 1.5 * a) * (pit ? 1.6 : 1), 1.5 + 0.5 * a);
    if (pit && Math.random() < 0.5) fShardsOut(x, z, 0.5, 2, 4, 8, false);
    fireAt(c, 1, 0);
    for (const o of F_N8) { const j = c + o; if (j >= 0 && j < NC && Math.abs((j % GW) - (c % GW)) <= 1) fPowIgnite(j, 0.05); } }
  fPQ = keep; }
/* взрыв: r — радиус в клетках, dmg — урон в середине (к краю — вполовину), push — отброс; копятся за кадр, бьют одним проходом;
   st — паровой (белая вспышка, смолу на тварях не поджигает). Замёрзших раскалывает (урон вдвое), на льду — уносит скользить. */
function fBlast(x, z, r, dmg, push, st) { fBlasts.push({ x, z, r, dmg, push, st }); if (fFlash.length < 300) fFlash.push({ x, z, r, t: 0, st }); }
function fBlastFlush() { if (!fBlasts.length) return; let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
  for (const b of fBlasts) { x0 = Math.min(x0, b.x - b.r); x1 = Math.max(x1, b.x + b.r); z0 = Math.min(z0, b.z - b.r); z1 = Math.max(z1, b.z + b.r); }
  for (let i = 0; i < n; i++) { const x = X[i], z = Z[i]; if (x < x0 || x > x1 || z < z0 || z > z1 || HP[i] <= 0) continue; let px = 0, pz = 0, hit = false;
    for (const b of fBlasts) { const dx = x - b.x, dz = z - b.z, d2 = dx * dx + dz * dz; if (d2 > b.r * b.r) continue; const d = Math.sqrt(d2) || 0.01, f = 1 - d / b.r;
      fHit(i, b.dmg * (0.5 + 0.5 * f) * (KIND[i] ? 0.5 : 1) * (FRZ[i] > 0 ? 2 : 1)); px += dx / d * b.push * f; pz += dz / d * b.push * f; hit = true;
      if (!b.st && TARD[i] > 0) BRN[i] = BURN.dur; }
    if (hit) { const k = KIND[i] ? 0.3 : 1; X[i] = clamp(x + px * k, 1, GW - 1.01); Z[i] = clamp(z + pz * k, 1, GH - 1.01); STN[i] = Math.max(STN[i], 0.8);
      if (FRZ[i] > 0) fShatter(i); if (FICE[(Z[i] | 0) * GW + (X[i] | 0)]) { SLX[i] = px * 4; SLZ[i] = pz * 4; } } }
  SND.play("fire_boom", { at: [fBlasts[0].x, fBlasts[0].z] });
  for (let j = 0; j < Math.min(40, fBlasts.length * 3); j++) { const q = fBlasts[(Math.random() * fBlasts.length) | 0], a = Math.random() * 6.283, v = 3 + Math.random() * 6;
    debris(q.x, fTop(fCell(q.x, q.z)) + 0.5, q.z, Math.cos(a) * v, 4 + Math.random() * 6, Math.sin(a) * v, 0.4 + Math.random() * 0.4, 0.9, L3(40, 38, 36)); }
  fBlasts = []; }
/* Осколки: камни летят от точки во все стороны — cnt штук, скорость v…1,7v, урон dmg; бьют до двух тварей по пути (загонная —
   останавливает), валят дерево, в которое попали; падают на землю, в стену или постройку (постройкам урона нет). hot — калёные:
   где упали, там жар. */
function fShardsOut(x, z, y, cnt, dmg, v, hot) { for (let j = 0; j < cnt && fShards.length < 400; j++) { const a = Math.random() * 6.283, s = v * (1 + 0.7 * Math.random());
    fShards.push({ x, y: fTop(fCell(x, z)) + y, z, vx: Math.cos(a) * s, vy: 3 + Math.random() * 6, vz: Math.sin(a) * s, dmg, left: 2, hot: !!hot, hit: [] }); } }
function fShardTick(dt) { if (!fShards.length) return; const map = new Map(); let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
  for (let j = fShards.length - 1; j >= 0; j--) { const s = fShards[j]; s.vy -= 22 * dt; s.x += s.vx * dt; s.y += s.vy * dt; s.z += s.vz * dt;
    const c = fCell(s.x, s.z), out = s.x < 1 || s.z < 1 || s.x > GW - 2 || s.z > GH - 2, top = out ? 0 : fTop(c);
    if (!out && FOR[c] && s.y - top < 5) { fFell(c, 255); s.left = 0; }
    if (out || s.left <= 0 || fSolid(c) || s.y <= top) { if (!out) { debris(s.x, top + 0.3, s.z, s.vx * 0.15, 2, s.vz * 0.15, 0.35, 0.7, L3(150, 140, 125)); if (s.hot) fHeat(c, 4); } fShards.splice(j, 1); continue; }
    /* низко над землёй — по тварям */
    if (s.y - top < 2.2) { map.set(c, s); x0 = Math.min(x0, s.x); x1 = Math.max(x1, s.x); z0 = Math.min(z0, s.z); z1 = Math.max(z1, s.z); } }
  if (!map.size) return;
  for (let i = 0; i < n; i++) { const x = X[i], z = Z[i]; if (x < x0 - 1 || x > x1 + 1 || z < z0 - 1 || z > z1 + 1 || HP[i] <= 0) continue; const s = map.get((z | 0) * GW + (x | 0));
    if (!s || s.left <= 0 || s.hit.includes(i)) continue; s.hit.push(i); fStoneHit(i, s.dmg); if (s.hot && TARD[i] > 0) BRN[i] = BURN.dur; s.left -= KIND[i] ? 2 : 1; STN[i] = Math.max(STN[i], 0.5); } }
/* ---------- молния ---------- */
/* Разряд. cells — клетки молнии; pool — запас урона (на рисунок — 6 × сила за клетку); on — бить и тех, кто стоит на самих клетках
   (грозовая черта). Кому достаётся:
   1) проводник — вода (не лёд), грязь (не мёрзлая) и облако пара под клетками молнии и рядом, заливкой по соседям: все, кто в этой луже;
   2) нет проводника — до трёх ближайших к середине; но если рядом дерево — удар уходит в него (дерево загорается), тварям ничего;
      высокая земля рядом (вал, край ямы от клетки высотой) — то же: разряд уходит в землю;
   3) от каждого задетого — дальше по мокрым (WET) в трёх клетках, цепочкой.
   Потолок на тварь — 8 × сила, мокрой — вдвое, и запасу она стоит вчетверо меньше; запас делится, если на всех не хватает. Куда ударило — искра: трава, лес,
   смола, порох загораются. */
function fBoltSpark(c) { if (fSolid(c)) return; if (FPOW[c] > 0.05) fPowIgnite(c); if (FTAR[c] > 0.05) fireAt(c, 2, 0); else if (!(FWAT[c] > 0.05) && !FMUD[c]) ignite(c); }
function fBoltLine(x0, y0, z0, x1, y1, z1) { if (fBolts.length < 80) fBolts.push({ x0, y0, z0, x1, y1, z1, t: 0, s: (Math.random() * 1000) | 0 }); }
/* в грозу разряд сильнее — запас и потолок ×WXF.bolt (sim/weather.js) */
function fBoltStrike(cells, p, pool, on) { if (!cells.length || pool <= 0) return 0; pool *= WXF.bolt; p *= WXF.bolt;
  let SS = null; for (const q of fEffects) if (q.k === "steam") { if (!SS) SS = new Set(); for (const c of q.cells) SS.add(c); }
  const cap = 8 * p, mk = ++fStamp, st = [], cond = c => (FWAT[c] > 0.05 && !FICE[c]) || (FMUD[c] && !(FFZ[c] > 0)) || (SS !== null && SS.has(c));
  let [x0, x1, z0, z1] = fBox(cells); const mx = (x0 + x1) / 2, mz = (z0 + z1) / 2;
  for (const c of cells) { if ((on || cond(c)) && FMK[c] !== mk) { FMK[c] = mk; if (cond(c)) st.push(c); }
    for (const o of F_N4) { const j = c + o; if (j >= 0 && j < NC && Math.abs((j % GW) - (c % GW)) <= 1 && cond(j) && FMK[j] !== mk) { FMK[j] = mk; st.push(j); } } }
  for (let h = 0; h < st.length && st.length < 3000; h++) { const c = st[h], x = c % GW, z = (c / GW) | 0; if (x < x0) x0 = x; if (x + 1 > x1) x1 = x + 1; if (z < z0) z0 = z; if (z + 1 > z1) z1 = z + 1;
    for (const o of F_N4) { const j = c + o; if (j < 0 || j >= NC || Math.abs((j % GW) - x) > 1 || FMK[j] === mk || !cond(j)) continue; FMK[j] = mk; st.push(j); } }
  /* твари поблизости (до 900) и те из них, кто в проводнике или на черте */
  const L = [], V = [], seen = new Set();
  for (let i = 0; i < n && L.length < 900; i++) { const x = X[i], z = Z[i]; if (x < x0 - 12 || x > x1 + 12 || z < z0 - 12 || z > z1 + 12 || HP[i] <= 0) continue; L.push(i);
    if (FMK[(z | 0) * GW + (x | 0)] === mk) { V.push(i); seen.add(i); } }
  if (!V.length) {
    /* дерево выше твари: молния бьёт в него */
    for (let k = 0; k < cells.length; k += 3) { const c = cells[k], cx = c % GW, cz = (c / GW) | 0;
      for (let dz = -3; dz <= 3; dz += 3) for (let dx = -3; dx <= 3; dx += 3) { const xx = cx + dx, zz = cz + dz; if (xx < 0 || zz < 0 || xx >= GW || zz >= GH) continue; const t = zz * GW + xx;
        if (FOR[t]) { fBoltLine(xx + 0.5, fTop(t) + 30, zz + 0.5, xx + 0.5, fTop(t) + CAN[t], zz + 0.5); BURNT[t] = 0; FUEL[t] = Math.max(FUEL[t], 255); ignite(t); SND.play("bolt_hit", { at: [xx, zz] }); return 0; } } }
    /* земля заземляет: вал или край ямы рядом забирает разряд */
    for (let k = 0; k < cells.length; k += 2) { const c = cells[k], cx = c % GW, cz = (c / GW) | 0;
      for (let dz = -2; dz <= 2; dz += 2) for (let dx = -2; dx <= 2; dx += 2) { const xx = cx + dx, zz = cz + dz; if (xx < 0 || zz < 0 || xx >= GW || zz >= GH) continue; const t = zz * GW + xx;
        if (FGOF[t] >= 1 && !fSolid(t)) { fBoltLine(xx + 0.5, fTop(t) + 30, zz + 0.5, xx + 0.5, fTop(t), zz + 0.5); fBurst([t], "wall", 6, 4); SND.play("bolt_hit", { at: [xx, zz] }); return 0; } } }
    const near = L.map(i => [(X[i] - mx) ** 2 + (Z[i] - mz) ** 2, i]).filter(a => a[0] < (Math.max(x1 - x0, z1 - z0) / 2 + 4) ** 2).sort((a, b) => a[0] - b[0]).slice(0, 3);
    for (const a of near) { V.push(a[1]); seen.add(a[1]); } }
  const direct = V.length;
  /* цепочка по мокрым */
  for (let h = 0; h < V.length && V.length < 400; h++) { const v = V[h], vx = X[v], vz = Z[v];
    for (const u of L) { if (seen.has(u) || !(WET[u] > 0)) continue; const dx = X[u] - vx, dz = Z[u] - vz; if (dx * dx + dz * dz > 9) continue; seen.add(u); V.push(u); if (h >= direct || V.length - direct <= 24) fBoltLine(vx, fCreY((vz | 0) * GW + (vx | 0)) + 0.8, vz, X[u], fCreY((Z[u] | 0) * GW + (X[u] | 0)) + 0.8, Z[u]); } }
  if (!V.length) { const c = cells[(cells.length / 2) | 0]; fBoltLine(mx, fTop(c) + 30, mz, mx, fTop(c), mz); fBoltSpark(c); SND.play("bolt_hit", { at: [mx, mz] }); return 0; }
  /* мокрая стоит запасу вчетверо меньше (сухая шкура — плохой проводник, разряд уходит в воздух): на мокрую толпу его хватает вчетверо дальше */
  let W = 0; for (const i of V) W += WET[i] > 0 ? 0.25 : 1;
  const f = Math.min(1, pool / (cap * W)); let k = 0;
  for (const i of V) { const c = (Z[i] | 0) * GW + (X[i] | 0); fHit(i, cap * (WET[i] > 0 ? 2 : 1) * f * (KIND[i] ? 0.5 : 1)); STN[i] = Math.max(STN[i], 0.4); if (TARD[i] > 0) BRN[i] = BURN.dur;
    if (k < Math.min(direct, 8)) { const y = fCreY(c); fBoltLine(X[i] + (Math.random() - 0.5) * 3, y + 30, Z[i] + (Math.random() - 0.5) * 3, X[i], y + 0.8, Z[i]); fBoltSpark(c); } k++; }
  SND.play("bolt_hit", { at: [mx, mz] });
  return V.length; }
/* грозовая черта («вал» с молнией): T секунд, раз в 0,4 с — разряд по тем, кто на клетках молнии */
function fBoltWallTick(e, dt) { e.t += dt; if (!e.cells.length) return true;
  if ((e.acc = (e.acc || 0) + dt) >= 0.4) { e.acc = 0; fBoltStrike(e.cells, e.s.pow, e.cells.length * 1.2 * e.s.pow, true); }
  return e.t >= e.T; }
function fBoltWallDraw(e, time) { const k = Math.min(1, e.t / 0.3, (e.T - e.t) / 0.8); if (!e.cells.length) return;
  for (let j = 0; j < 30; j++) { const c = e.cells[(j * 7919 + ((time * 14) | 0) * 13) % e.cells.length]; gput(c % GW + 0.5, fTop(c) + 0.4 + Math.random() * 1.5, ((c / GW) | 0) + 0.5, 1.6 * k, 0.9 * k, 0.85 * k, 0.4 * k); } }
/* бомба: каменный шар с порохом внутри встал (огонь внутри — фитиль) или прокатился по огню — рвётся: удар по кругу, оболочка — осколками */
function fBomb(e) { const p = e.s.pow, cx = e.x0 + e.fx * e.trav, cz = e.z0 + e.fz * e.trav, pi = fMi("powder"), si = fMi("stone"); let pc = 0, sc = 0;
  for (const v of e.s.d) { if (v === pi) pc++; else if (v === si) sc++; }
  fBlast(cx, cz, e.Ra + 2 + Math.sqrt(pc) * 0.6, Math.min(60, 6 + 0.25 * pc * p), 3 + 1.5 * p);
  fShardsOut(cx, cz, e.Ra, Math.min(90, Math.round(sc * 0.6)), 6 * p, 15, e.hot);
  for (let j = 0; j < 24; j++) { const a = Math.random() * 6.283, r = Math.sqrt(Math.random()) * e.Ra; fireAt(fCell(cx + Math.cos(a) * r, cz + Math.sin(a) * r), 1.5, p * 0.5); } }
/* паровая бомба: каменный шар, внутри вода и огонь — котёл без клапана. Встал — рвёт паром: удар слабее порохового и не поджигает,
   оболочка — осколками, над местом — облако пара (обжигает и мочит). Клетка огня кипятит две клетки воды; лишняя вода выльется лужей.
   Замер 08.12.2026: с ударом 3 + 0,12 × пар бомба за 639 Э убивала 52–77 из 150 — меньше простого каменного шара за 189 Э (97); удар поднят. */
function fSteamBomb(e) { const p = e.s.pow, cx = e.x0 + e.fx * e.trav, cz = e.z0 + e.fz * e.trav, wi = fMi("water"), oi = fMi("fire"), si = fMi("stone"); let wc = 0, fc = 0, sc = 0;
  for (const v of e.s.d) { if (v === wi) wc++; else if (v === oi) fc++; else if (v === si) sc++; }
  const k = Math.min(wc, fc * 2), R = e.Ra + 1.5 + Math.sqrt(k) * 0.45, cells = [];
  /* котёл рвёт сильно (в середине — до 40), но отбрасывает слабо: кто выжил, остаётся в облаке */
  fBlast(cx, cz, R, Math.min(40, 5 + 0.3 * k * p), 1 + 0.5 * p, true);
  fShardsOut(cx, cz, e.Ra, Math.min(60, Math.round(sc * 0.4)), 4 * p, 12, false);
  for (let z = Math.floor(cz - R); z <= cz + R; z++) for (let x = Math.floor(cx - R); x <= cx + R; x++) { const d2 = (x + 0.5 - cx) ** 2 + (z + 0.5 - cz) ** 2;
    if (x < 1 || z < 1 || x > GW - 2 || z > GH - 2 || d2 > R * R) continue; const c = z * GW + x; if (fSolid(c)) continue; cells.push(c);
    if (wc > k && d2 <= e.Ra * e.Ra) { FWAT[c] += 0.4; fWet(c); } }
  if (cells.length) fEffects.push({ k: "steam", id: ++fSeq, t: 0, T: 4 + p, dps: 5, cells, mk: 0, acc: 9, box: null }); }

/* ---------- лес: посадить и вырастить ---------- */
/* Посадить: только на земле — не скала, не вода и лёд, не смола, не постройка. Пепел (гарь) — удобрение ×2, вода рядом —
   ×1,3. Посаженный лес — тварям не путь, как любой лес. Рост блока дерева — TG (render/trees.js), 1…255. */
function fPlant(c, g) { if (fSolid(c) || FICE[c] || FWAT[c] > 0.3 || FTAR[c] > 0.1) return;
  if (BURNT[c]) FASH[c] = 1;
  const was = FOR[c]; FOR[c] = 1; KT[c] = 2; FUEL0[c] = FUEL[c] = 255; BURNT[c] = 0; FIRE[c] = 0;
  const b = tBlockOf(c);
  if (TK[b] === 255 || TK[b] >= 4) { const bx = b % TBW, bz = (b / TBW) | 0, h = hash(b, 14, tSeed + 7);
    TA[b] = ((((c / GW) | 0) - bz * TB) * 3) + (c % GW - bx * TB); TK[b] = treeKind(b, h);
    THT[b] = 7 + ((hash(b, 17, tSeed) * 7) | 0); TG[b] = Math.max(1, Math.round(g * 255)); }
  else if (TK[b] <= 3 && TG[b] < 255) TG[b] = Math.max(TG[b], Math.round(g * 255));
  CAN[c] = THT[b];
  if (TG[b] < 255) fGrow.add(b);
  treeTouch(c);
  if (!was) { flowDirty = true; tint(c, [22, 26, 18], 0.6); (run.planted || (run.planted = [])).push(c); } }
const F_NEARW = [[3, 0], [-3, 0], [0, 3], [0, -3], [2, 2], [-2, 2], [2, -2], [-2, -2]];
function fNearWater(c) { if (!FWAT) return false; const x = c % GW, z = (c / GW) | 0;
  for (const [dx, dz] of F_NEARW) { const xx = x + dx, zz = z + dz; if (xx >= 0 && zz >= 0 && xx < GW && zz < GH && FWAT[zz * GW + xx] > 0.3) return true; } return false; }
/* Рост: ночью — за ~3 мин до взрослого, за день — +0,5 (утром). Пепел ×2, вода рядом ×1,3. */
function fGrowTick(dt, day) { if (!fGrow.size) return;
  for (const b of fGrow) { if (TK[b] > 3) { fGrow.delete(b); continue; } const c = tCellOf(b); if (FIRE[c] > 0) continue;
    let k = FASH[c] ? 2 : 1; if (fNearWater(c)) k *= 1.3;
    TG[b] = Math.min(255, Math.round(TG[b] + (day ? 0.5 : dt / 180) * 255 * k + (day ? 0 : 0.5)));
    treeTouch(c);
    if (TG[b] >= 255) { fGrow.delete(b); if (FASH[c]) { FASH[c] = 0; tint(c, [22, 26, 18], 0.8); } } } }
/* шар и каток валят лес (поваленное — пень и бревно); каменная и земляная ладонь выворачивает с корнем */
function fFell(c, kind) { if (!FOR[c]) return; (run.cut || (run.cut = [])).push(c);
  FOR[c] = 0; CAN[c] = 0; KT[c] = 0; FUEL0[c] = FUEL[c] = 0; treeGone(c, kind); shBroke.push(c); flowDirty = true; tint(c, [74, 60, 44], 0.6); }

/* ---------- удар: отпечаток рисунка на земле ---------- */
/* Клетки рисунка вокруг точки: верх рисунка — по (fx, fz); outM — вещество каждой клетки (индекс + 1), если нужно. */
function fMask(s, cx, cz, fx, fz, out, outM) { const N = s.N, D = s.d, rx = -fz, rz = fx, R = Math.ceil(N * 0.75) + 1; out.length = 0; if (outM) outM.length = 0;
  for (let z = Math.max(0, Math.floor(cz - R)); z <= Math.min(GH - 1, Math.ceil(cz + R)); z++)
    for (let x = Math.max(0, Math.floor(cx - R)); x <= Math.min(GW - 1, Math.ceil(cx + R)); x++) {
      const px = x + 0.5 - cx, pz = z + 0.5 - cz, f = px * fx + pz * fz, sd = px * rx + pz * rz, r = Math.floor(N / 2 - f), c = Math.floor(sd + N / 2);
      if (r >= 0 && r < N && c >= 0 && c < N && D[r * N + c]) { out.push(z * GW + x); if (outM) outM.push(D[r * N + c]); } }
  return out; }
/* Катящееся тело: рисунок — вид сверху; каждый столбец рисунка (поперёк хода) — круг с поперечником во всю длину столбца. */
function fRollBody(s) { const N = s.N, D = s.d, col = new Array(N).fill(null); let Ra = 0.5;
  for (let c = 0; c < N; c++) { let a = -1, b = -1; for (let r = 0; r < N; r++) if (D[r * N + c]) { if (a < 0) a = r; b = r; }
    if (a >= 0) { const R = (b - a + 1) / 2; col[c] = { f: N / 2 - (a + b + 1) / 2, R }; Ra = Math.max(Ra, R); } }
  const inC = (q, g, o) => !!q && g * g + o * o <= q.R * q.R, vox = [], U = Math.ceil(Ra * 2);
  for (let c = 0; c < N; c++) { const q = col[c]; if (!q) continue; const L = Math.round(q.R * 2);
    for (let k = 0; k < L; k++) { const g = k + 0.5 - q.R, wf = q.f + g;
      for (let j = 0; j < U; j++) { const o = j + 0.5 - Ra; if (!inC(q, g, o)) continue;
        const open = nb => { const p = col[nb]; return !(p && inC(p, wf - p.f, o)); };
        if (!inC(q, g + 1, o) || !inC(q, g - 1, o) || !inC(q, g, o + 1) || !inC(q, g, o - 1) || open(c - 1) || open(c + 1))
          vox.push(c - N / 2 + 0.5, wf, o, Math.atan2(o, g)); } } }
  return { vox, Ra }; }
/* Оболочка рисунка — вещество большинства клеток по краю (у клетки пустой сосед или край холста): шар и каток катятся
   оболочкой, начинка (клетки другого вещества) разбрызгивается, когда тело встанет или расколется. */
function fShell(s) { const N = s.N, D = s.d, cnt = new Array(F_KEYS.length + 1).fill(0);
  for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) { const v = D[r * N + c]; if (!v) continue;
    if (r === 0 || c === 0 || r === N - 1 || c === N - 1 || !D[(r - 1) * N + c] || !D[(r + 1) * N + c] || !D[r * N + c - 1] || !D[r * N + c + 1]) cnt[v]++; }
  let b = 0; for (let v = 1; v < cnt.length; v++) if (cnt[v] > cnt[b]) b = v;
  return b ? fKey(b) : s.mat; }
let fEffects = [], fQueue = [], fSeq = 1, fSimT = 0, fAim = null, fRoutesL = [], fRouteT = 9;
/* Маг собрал «Свой круг» — шаги цепочки в очередь: по очереди в одну точку через FORMA.gap. */
function formaCast(job) { formaLand(); const ch = job.s.chain || []; krugFlash(job.x, job.z, job.dir, ch[0], job.s.key);
  ch.forEach((s, i) => fQueue.push({ at: fSimT + i * FORMA.gap, s, x: job.x, z: job.z, fx: job.dir[0], fz: job.dir[1] }));
  SND.play("cast_take"); }
/* верх рисунка по умолчанию — от крепости к точке (к орде) */
function fDefDir(x, z) { const dx = x - CX - 0.5, dz = z - CZ - 0.5, l = Math.hypot(dx, dz); return l < 2 ? [0, -1] : [dx / l, dz / l]; }
function fExec(q) { const s = q.s, id = ++fSeq;
  if (s.mats && s.mats.includes("wind") && s.mot !== "wall") { fEffects.push(fVortex(s, q, id)); SND.play("gust", { at: [q.x, q.z] }); return; }
  if (s.mot === "wall" && s.mats && s.mats.includes("wind")) { const mats = [], cells = fMask(s, q.x, q.z, q.fx, q.fz, [], mats), wi = fMi("wind");
    fEffects.push({ k: "wwall", id, s, t: 0, T: 5 + 2 * s.pow, fx: q.fx, fz: q.fz, cells: cells.filter((c, j) => mats[j] === wi), mats: [] }); SND.play("gust", { at: [q.x, q.z] }); }
  if (s.mot === "wall" && s.mats && s.mats.includes("bolt")) { const mats = [], cells = fMask(s, q.x, q.z, q.fx, q.fz, [], mats), bi = fMi("bolt");
    fEffects.push({ k: "bwall", id, s, t: 0, T: 5 + 2 * s.pow, cells: cells.filter((c, j) => mats[j] === bi), mats: [] }); }
  if (s.mot === "drop" || s.mot === "wall") { const mats = []; fEffects.push({ k: s.mot, id, s, t: 0, T: s.mot === "wall" ? 0.35 : 0.5, cells: fMask(s, q.x, q.z, q.fx, q.fz, [], mats), mats }); return; }
  const e = { k: s.mot, id, s, x0: q.x, z0: q.z, fx: q.fx, fz: q.fz, trav: 0, range: s.range, v: s.mot === "roll" ? 15 + 2 * s.pow : 19,
    E: costOf(s).cells * 6 * s.pow, cells: [], mats: [], seen: new Set(), vol: 0, mk: 0, gy: fSurf(fCell(q.x, q.z)), shell: s.mot === "roll" ? fShell(s) : s.mat };
  /* каменная оболочка: с огнём внутри — калёное ядро (горячий след), с порохом — бомба (огонь внутри — фитиль: рвётся, встав;
     без огня — рвётся, если прокатится по огню; иначе встал — порох высыпается), с водой и огнём — паровая бомба (жар уходит в воду:
     след не горячий) */
  if (s.mot === "roll") { Object.assign(e, fRollBody(s)); const core = s.mats.filter(m => m !== e.shell);
    // в дождь порох в оболочке отсырел — не бомба, а простой каменный шар
    e.bomb = e.shell === "stone" && core.includes("powder") && !wxPowderWet(); e.steamb = e.shell === "stone" && !e.bomb && core.includes("fire") && core.includes("water");
    e.hot = e.shell === "stone" && core.includes("fire") && !e.steamb; }
  fEffects.push(e); }
/* m — вещество или "wall" (брызги земляного вала: земля и дёрн) */
function fBurst(cells, m, cnt, up) { if (!cells.length) return; const col = (F_MATS[m] || F_MATS.stone).lin, dug = L3(118, 84, 58), grass = L3(95, 128, 59), soil = L3(75, 57, 41);
  for (let j = 0; j < cnt && dn < D_MAX - 4; j++) { const c = cells[(Math.random() * cells.length) | 0], x = c % GW + Math.random(), z = ((c / GW) | 0) + Math.random(), a = Math.random() * 6.283, v = 2 + Math.random() * 6;
    const cc = m === "stone" ? (Math.random() < 0.5 ? dug : grass) : m === "wall" ? (Math.random() < 0.5 ? dug : soil) : col;
    debris(x, fTop(c) + 0.4, z, Math.cos(a) * v, up + Math.random() * up, Math.sin(a) * v, 0.35 + Math.random() * 0.4, 0.7 + Math.random() * 0.7, cc); } }
/* тварь в рамке клеток (быстрый отсев на 100 тыс. тварей) */
const fBox = cells => { let x0 = 1e9, x1 = -1, z0 = 1e9, z1 = -1; for (const c of cells) { const x = c % GW, z = (c / GW) | 0; if (x < x0) x0 = x; if (x > x1) x1 = x; if (z < z0) z0 = z; if (z > z1) z1 = z; } return [x0, x1 + 1, z0, z1 + 1]; };
// свой круг гаснет на этероеде и не достаёт летучих (VIMM, sim/vidy.js)
function fHit(i, dmg) { if (HP[i] <= 0 || VIMM[VID[i]] & 1 || (SIL.length && silenced(X[i], Z[i]))) return; HP[i] -= dmg; SRC[i] = FORMA.src; }
/* замёрзшую тварь камень раскалывает: лёд — в крошку, урон камня втрое */
function fShatter(i) { FRZ[i] = 0; if (dn < D_MAX - 8) { const y = fCreY((Z[i] | 0) * GW + (X[i] | 0)) + 0.8;
    for (let j = 0; j < 3; j++) debris(X[i], y, Z[i], (Math.random() - 0.5) * 8, 3 + Math.random() * 5, (Math.random() - 0.5) * 8, 0.3, 0.6, F_ICE); }
  SND.many("hail", null, { at: [X[i], Z[i]] }); }
function fStoneHit(i, dmg) { if (FRZ[i] > 0 && HP[i] > 0) { fShatter(i); dmg *= 3; } fHit(i, dmg); }
/* клетки удара — отметкой FMK и веществом FMAT */
function fStampCells(cells, mats) { const mk = ++fStamp; for (let j = 0; j < cells.length; j++) { FMK[cells[j]] = mk; FMAT[cells[j]] = mats[j]; } return mk; }
/* Смесь по веществам, в порядке, в каком ложатся: земля, лес, вода, смола, потом огонь (поджигает смолу) и холод (морозит воду). */
const F_ORDER = ["stone", "grow", "water", "tar", "powder", "fire", "cold", "bolt", "wind"];
function fGroups(cells, mats) { const g = {}; for (let j = 0; j < cells.length; j++) { const k = fKey(mats[j]); (g[k] || (g[k] = [])).push(cells[j]); }
  return F_ORDER.filter(k => g[k]).map(k => [k, g[k]]); }
/* огонь у своих клеток поджигает смолу и порох, по воде — пар; холод морозит воду, смолу, грязь и гасит жар — смесь работает и через соседей */
function fMixTouch(m, cells, p) { if (m !== "fire" && m !== "cold") return;
  for (const c of cells) for (const o of F_N4) { const j = c + o; if (j < 0 || j >= NC || Math.abs((j % GW) - (c % GW)) > 1) continue;
    if (m === "fire") { if (FTAR[j] > 0.05) fireAt(j, 4 + 2 * p, p); else if (FPOW[j] > 0.05) fPowIgnite(j); else if (FWAT[j] > 0.05 && !FICE[j]) { FWAT[j] = Math.max(0, FWAT[j] - 0.5); fSteamAcc.push(j); } }
    else if ((FWAT[j] > 0.05 && !FICE[j]) || FTAR[j] > 0.05 || FMUD[j] || FHOT[j] > 0 || FGOF[j] > 0.05) freezeAt(j, p); } }
/* порох ложится, где упал (в глубокой воде — намок) */
function fPowLay(c, a) { if (fSolid(c) || FWAT[c] > 0.3 || FMUD[c]) return; FPOW[c] += a; fPWS.add(c); }
/* земля под ударом сверху — одно вещество на свои клетки (mk — отметка всех клеток удара: вал по краю ямы — снаружи рисунка) */
function fLandDrop(m, cells, p, mk) { const at = { at: [cells[0] % GW, (cells[0] / GW) | 0] };
  if (m === "grow") { for (const c of cells) fPlant(c, 0.12 + 0.18 * p); fBurst(cells, m, Math.min(120, cells.length), 4); SND.play("place_base"); }
  else if (m === "stone") { const dep = Math.round((1.5 + 1.5 * p) * 2) / 2, rim = Math.round(Math.min(1.5, dep * 0.3) * 2) / 2, rr = ++fStamp;
    for (const c of cells) if (!fSolid(c)) { if (FOR[c]) fFell(c, 255); FIRE[c] = 0; fGround(c, Math.max(-12, FGOF[c] - dep)); }
    if (rim > 0) for (const c of cells) for (const o of F_N4) { const j = c + o; if (j < 0 || j >= NC || FMK[j] === mk || fSolid(j) || FMR[j] === rr) continue;
      if (Math.abs((j % GW) - (c % GW)) > 1) continue; FMR[j] = rr; fGround(j, FGOF[j] + rim); }
    fBurst(cells, m, Math.min(260, cells.length * 1.6), 9); SND.play("tower_earth", at); }
  /* воды — столько же, сколько выбивает яма той же силы: заполняет вровень */
  else if (m === "water") { for (const c of cells) if (!fSolid(c)) { if (FICE[c]) FICE[c] = 0; FWAT[c] += 1.5 + 1.5 * p; FIRE[c] = 0; fWet(c); } fBurst(cells, m, Math.min(220, cells.length * 1.4), 6); SND.play("rain_boom", at); }
  else if (m === "fire") { for (const c of cells) fireAt(c, 1.5 + 0.7 * p, p); fBurst(cells, m, Math.min(200, cells.length), 6); SND.play("fire_boom", at); }
  else if (m === "tar") { for (const c of cells) if (!fSolid(c)) { FTAR[c] += 1 + p; fTarry(c); } fBurst(cells, m, Math.min(120, cells.length), 4); }
  else if (m === "powder") { for (const c of cells) fPowLay(c, 1 + p); fBurst(cells, m, Math.min(80, cells.length), 3); }
  else if (m === "cold") { for (const c of cells) freezeAt(c, p); fBurst(cells, m, Math.min(160, cells.length), 3); SND.play("hail", at); }
  else if (m === "bolt") fBoltStrike(cells, p, cells.length * 6 * p);
  fMixTouch(m, cells, p); }
/* Удар сверху: кого накрыло — урон веществом своей клетки (холод — заморозка), вокруг на три клетки — сбиты с ног (лес не бьёт). */
function fImpact(e, kf) { const s = e.s, p = s.pow, cells = e.cells, mats = e.mats; if (!cells.length) return; kf = kf || 1;
  const mk = fStampCells(cells, mats), rk = ++fStamp, gi = fMi("grow"), bi = fMi("bolt");
  for (let j = 0; j < cells.length; j++) { if (mats[j] === gi || mats[j] === bi) continue; const c = cells[j], x = c % GW, z = (c / GW) | 0;
    for (let dz = -3; dz <= 3; dz++) for (let dx = -3; dx <= 3; dx++) { const xx = x + dx, zz = z + dz; if (xx >= 0 && zz >= 0 && xx < GW && zz < GH && dx * dx + dz * dz <= 10) FMR[zz * GW + xx] = rk; } }
  const [bx0, bx1, bz0, bz1] = fBox(cells);
  for (let i = 0; i < n; i++) { const x = X[i], z = Z[i]; if (x < bx0 - 4 || x > bx1 + 4 || z < bz0 - 4 || z > bz1 + 4) continue; const c = (z | 0) * GW + (x | 0);
    /* вода мочит (WET); мокрую холод держит в полтора раза дольше; смола мажет (TARD); камень замёрзшую раскалывает */
    if (FMK[c] === mk) { const m = fKey(FMAT[c]), d = 14 * p * kf * F_MATS[m].dmg; if (d > 0) (m === "stone" ? fStoneHit : fHit)(i, d * (KIND[i] ? 0.5 : 1));
      if (m === "cold") FRZ[i] = (2 + 1.5 * p) * (WET[i] > 0 ? 1.5 : 1); else if (m === "water") WET[i] = 6; else if (m === "tar") TARD[i] = 12; }
    else if (FMR[c] === rk) STN[i] = Math.max(STN[i], 1.2 + 0.6 * p); }
  for (const [m, cs] of fGroups(cells, mats)) fLandDrop(m, cs, p, mk);
  fMixCast(cells, p, mk); }
/* Вал встал (движение «Вал»): высота как у ямы той же силы; кто стоял на рисунке — сбит с ног (холод — вмёрз). Смесь — каждая
   клетка своим: кольцо земли со смолой внутри — смоляной пруд в земляной ограде. */
function fRaise(e) { const s = e.s, p = s.pow, cells = e.cells, mats = e.mats; if (!cells.length) return;
  const h = Math.round((1.5 + 1.5 * p) * 2) / 2, mk = fStampCells(cells, mats);
  const [bx0, bx1, bz0, bz1] = fBox(cells);
  for (let i = 0; i < n; i++) { const x = X[i], z = Z[i], c = (z | 0) * GW + (x | 0); if (x < bx0 || x > bx1 || z < bz0 || z > bz1 || FMK[c] !== mk) continue;
    if (fKey(FMAT[c]) === "cold") FRZ[i] = Math.max(FRZ[i], 3 + 1.5 * p); else STN[i] = Math.max(STN[i], 1.5 + 0.5 * p); }
  for (const [m, cs] of fGroups(cells, mats)) { const at = { at: [cs[0] % GW, (cs[0] / GW) | 0] };
    if (m === "stone") { for (const c of cs) if (!fSolid(c)) { if (FOR[c]) fFell(c, 255); FWAT[c] = 0; FICE[c] = 0; FIRE[c] = 0; FTAR[c] = 0; fGround(c, FGOF[c] + h); }
      fBurst(cs, "wall", Math.min(200, cs.length), 7); SND.play("tower_earth", at); }
    /* лёд — столб замёрзшей воды над землёй: тает (FICT) — и вода растекается */
    else if (m === "cold") { for (const c of cs) if (!fSolid(c)) { if (FOR[c]) fFell(c, 255); FIRE[c] = 0; FTAR[c] = 0; FWAT[c] = Math.max(FWAT[c], 0) + h; FICE[c] = 1; FICT[c] = 24 + 8 * p; fWet(c); }
      flowDirty = true; fBurst(cs, m, Math.min(160, cs.length), 5); SND.play("hail", at); }
    else if (m === "water") { for (const c of cs) if (!fSolid(c)) { if (FICE[c]) FICE[c] = 0; FWAT[c] += h; FIRE[c] = 0; fWet(c); } fBurst(cs, m, Math.min(220, cs.length * 1.4), 8); SND.play("rain_boom", at); }
    else if (m === "fire") { for (const c of cs) fireAt(c, 3 + 1.4 * p, p); fBurst(cs, m, Math.min(200, cs.length), 8); SND.play("fire_boom", at); }
    else if (m === "tar") { for (const c of cs) if (!fSolid(c)) { FTAR[c] += h; fTarry(c); } fBurst(cs, m, Math.min(120, cs.length), 5); }
    else if (m === "powder") { for (const c of cs) fPowLay(c, 1 + p); fBurst(cs, m, Math.min(80, cs.length), 3); }
    else if (m === "grow") { for (const c of cs) fPlant(c, Math.min(1, 0.45 + 0.25 * p)); fBurst(cs, m, Math.min(120, cs.length), 5); SND.play("place_base"); }
    fMixTouch(m, cs, p); }
  fMixCast(cells, p, mk); }
/* след ладони или тела по клетке: m — вещество этой клетки рисунка (ладонь) или оболочки (шар, каток) */
function fTrail(e, c, m) { const p = e.s.pow; if (fSolid(c)) return;
  if (FOR[c] && m !== "grow" && (e.k === "roll" || m === "stone")) { fFell(c, e.k === "roll" ? 5 : 255);
    if (e.k === "roll") { e.v -= 0.04; e.E -= 2; debris(c % GW + 0.5, fSurf(c) + 2, ((c / GW) | 0) + 0.5, (Math.random() - 0.5) * 5, 5 + Math.random() * 6, (Math.random() - 0.5) * 5, 0.3, 0.8, TP.wood); } }
  if (m === "stone") { const nt = Math.max(-12, Math.round((FGOF[c] - 0.5 * p) * 2) / 2); e.vol += FGOF[c] - nt; fGround(c, nt); }
  else if (m === "water") { if (FICE[c]) FICE[c] = 0; FWAT[c] += 0.3 * p; FIRE[c] = 0; fWet(c); }
  else if (m === "fire") fireAt(c, 1.2 + 0.6 * p, p * 0.5);
  else if (m === "tar") { FTAR[c] += 0.3 * p; fTarry(c); }
  else if (m === "grow") fPlant(c, 0.1 * p);
  else if (m === "powder") fPowLay(c, 0.4 * p);
  else if (m === "cold") freezeAt(c, p);
  /* калёное ядро: каменная оболочка с огнём внутри — след горячий */
  if (e.hot) fHeat(c, 5 + 2 * p); }
/* Конец пути. Ладонь бросает толпу оглушённой и вываливает, что сгребла и что несла (каждая клетка — своё вещество).
   Шар и каток встали — раскалываются: начинка (всё, что не оболочка) ложится, как удар сверху вполсилы. */
function fFinish(e) { const p = e.s.pow;
  if (e.k === "sweep") { const cold = e.mats.includes(fMi("cold")), wet = e.mats.includes(fMi("water")), tar = e.mats.includes(fMi("tar"));
    for (let i = 0; i < n; i++) if (CAR[i] === e.id) { CAR[i] = 0; STN[i] = 1.5 + 0.5 * p; if (wet) WET[i] = 6; if (tar) TARD[i] = 12; if (cold) FRZ[i] = (2 + p) * (wet ? 1.5 : 1); }
    const cs = [], ms = []; e.cells.forEach((c, j) => { if (!fSolid(c)) { cs.push(c); ms.push(e.mats[j]); } });
    for (const [m, g] of fGroups(cs, ms)) {
      if (m === "stone" && e.vol > 0) { const add = Math.min(4, e.vol / g.length); for (const c of g) fGround(c, Math.round((FGOF[c] + add) * 2) / 2); }
      else if (m === "water") { for (const c of g) { FWAT[c] += 0.8 + p; fWet(c); } }
      else if (m === "tar") { for (const c of g) { FTAR[c] += 0.8 + p; fTarry(c); } }
      else if (m === "grow") { for (const c of g) fPlant(c, 0.12 + 0.18 * p); }
      else if (m === "powder") { for (const c of g) fPowLay(c, 0.8 + p); }
      else if (m === "bolt") fBoltStrike(g, p, g.length * 6 * p);
      fMixTouch(m, g, p); fBurst(g, m, Math.min(150, g.length), 6); }
    fMixCast(cs, p, fStampCells(cs, ms)); return; }
  if (e.k === "roll") { if (e.bomb && (e.lit || e.s.mats.includes("fire"))) { fBomb(e); return; }
    if (e.steamb) { fSteamBomb(e); return; }
    const si = fMi(e.shell), cs = [], ms = []; e.cells.forEach((c, j) => { if (e.mats[j] !== si) { cs.push(c); ms.push(e.mats[j]); } });
    fBurst(e.cells, e.shell, 60, 6);
    if (cs.length) { fImpact({ s: { pow: p * 0.6 }, cells: cs, mats: ms }, 0.5); SND.play("tower_earth", { at: [cs[0] % GW, (cs[0] / GW) | 0] }); } return; }
  fBurst(e.cells, e.s.mat, 40, 5); }
function fStepEffects(dt) {
  for (let j = fEffects.length - 1; j >= 0; j--) { const e = fEffects[j]; let done = false;
    if (e.k === "vortex") done = fVortexTick(e, dt);
    else if (e.k === "wwall") done = fWindWallTick(e, dt);
    else if (e.k === "steam") done = fSteamTick(e, dt);
    else if (e.k === "bwall") done = fBoltWallTick(e, dt);
    else if (e.k === "drop" || e.k === "wall") { e.t += dt; if (e.t >= e.T) { e.k === "wall" ? fRaise(e) : e.lvl ? fLevel(e) : fImpact(e); done = true; } }
    else {
      /* каток и шар: склон разгоняет и тормозит; стенка выше оси — удар и стоп; в воде вязнет */
      if (e.k === "roll") {
        const px = e.x0 + e.fx * e.trav, pz = e.z0 + e.fz * e.trav, wc = fCell(px, pz), here = fSurf(wc), rise = fSurf(fCell(px + e.fx * 1.5, pz + e.fz * 1.5)) - here;
        if (rise > e.Ra + 0.5 || fSolid(fCell(px + e.fx * 1.5, pz + e.fz * 1.5))) done = true;
        /* лёд скользкий: шар не теряет ход, и путь по льду почти не в счёт дальности */
        e.ice = FICE[wc] === 1;
        e.v = Math.min(32, e.v + (-rise / 1.5 * 10 - (e.ice ? 0 : 0.6)) * dt); if (FWAT[wc] > 0.5 && !FICE[wc]) e.v -= 12 * dt;
        if (e.v < 0.6) done = true;
        if (e.bomb && FIRE[wc] > 0) { e.lit = true; done = true; }
        e.gy += (here - e.gy) * Math.min(1, dt * 10); }
      const st = done ? 0 : e.v * dt; e.trav += st; if (e.ice) e.range += st * 0.8; const cx = e.x0 + e.fx * e.trav, cz = e.z0 + e.fz * e.trav;
      done = done || e.trav >= e.range || cx < 0 || cz < 0 || cx >= GW || cz >= GH;
      if (!done) {
        fMask(e.s, cx, cz, e.fx, e.fz, e.cells, e.mats); e.mk = fStampCells(e.cells, e.mats);
        for (let q = 0; q < e.cells.length; q++) { const c = e.cells[q]; if (!e.seen.has(c)) { e.seen.add(c); fTrail(e, c, e.k === "roll" ? e.shell : fKey(e.mats[q])); } }
        const md = F_MATS[e.shell].dmg, p = e.s.pow, [bx0, bx1, bz0, bz1] = fBox(e.cells);
        if (e.k === "sweep") { for (let i = 0; i < n; i++) { if (CAR[i] !== e.id) { if (e.E <= 0) continue; const x = X[i], z = Z[i], c = (z | 0) * GW + (x | 0);
              if (x < bx0 || x > bx1 || z < bz0 || z > bz1 || FMK[c] !== e.mk) continue; CAR[i] = e.id; { const m = fKey(FMAT[c]); (m === "stone" ? fStoneHit : fHit)(i, 3 * p * F_MATS[m].dmg); if (m === "tar") TARD[i] = 12; } e.E -= KIND[i] ? 40 : 10; }
            X[i] = clamp(X[i] + e.fx * st, 1, GW - 1.01); Z[i] = clamp(Z[i] + e.fz * st, 1, GH - 1.01); }
          if (e.E <= 0) { e.full = (e.full || 0) + dt; if (e.full > 0.6) done = true; } }
        else { for (let i = 0; i < n && e.E > 0; i++) { if (HIT[i] === e.id) continue; const x = X[i], z = Z[i];
            if (x < bx0 || x > bx1 || z < bz0 || z > bz1 || FMK[(z | 0) * GW + (x | 0)] !== e.mk) continue; HIT[i] = e.id;
            if (e.shell === "cold") { FRZ[i] = 2 + 1.5 * p; e.E -= 4; }
            /* каменный шар замёрзших раскалывает: тратит на них вчетверо меньше силы и почти не тормозит; смоляной — мажет */
            else { const h = Math.max(0, HP[i]), sh = e.shell === "stone" && FRZ[i] > 0; if (sh) fShatter(i); fHit(i, e.E * md); e.E -= sh ? h * 0.25 : h; e.v -= h * (sh ? 0.002 : 0.008);
              if (e.shell === "tar") TARD[i] = 12; } }
          if (e.E <= 0) done = true; }
        if (Math.random() < 0.5) fBurst(e.cells, e.shell, 3, 3); } }
    if (done) { if (e.k === "vortex") fVortexEnd(e); else if (e.k !== "drop" && e.k !== "wall" && e.k !== "wwall" && e.k !== "steam" && e.k !== "bwall") fFinish(e); fEffects.splice(j, 1); } } }

/* ---------- ветер: вихрь и стена ветра ---------- */
/* Вихрь (fExec, если в рисунке есть ветер): радиус — от площади рисунка, сила затягивания — от доли ветра, начинка — доли
   прочих веществ. «Сверху» — стоит в точке, «сметает» — идёт по прямой быстро, «катится» — медленно и дольше. Внутри твари
   кружатся и не идут (STN), получают урон начинкой: камень ×1,3, огонь ×1, огонь со смолой — синий, ×3; раз в 0,2 с вихрь
   меняет землю под собой: камень валит лес, огонь поджигает (синий — смолой, горит долго), вода брызжет и тушит, холод
   морозит, рост сеет поросль по краю, смола без огня — разбрызгивается. Конец — отбрасывает всех оглушёнными (холод — вмёрзшими).
   Числа — ПРЕДЛОЖЕНО. */
function fVortex(s, q, id) { const cnt = {}; let C = 0;
  for (const v of s.d) if (v) { const k = fKey(v); cnt[k] = (cnt[k] || 0) + 1; C++; }
  const pf = {}; for (const k in cnt) pf[k] = cnt[k] / C;
  const p = s.pow, wk = pf.wind || 0, R = clamp(Math.sqrt(C / Math.PI) * (0.9 + 0.2 * p), 3, 16);
  const v = s.mot === "sweep" ? 12 : s.mot === "roll" ? 6 : 0, T = (s.mot === "drop" ? 3 + 1.5 * p : v ? s.range / v : 4) * (0.6 + 0.8 * wk);
  /* Тепло огня уходит в воду (пар) и в холод — сначала вода, потом холод; горит только остаток (08.12.2026: раньше урон огня и воды
     складывался — против физики). Земля с водой — грязь, земля с огнём — калёные камни; порох с огнём — взрыв через 0,7 с. */
  const fi = pf.fire || 0, sw = Math.min(fi, pf.water || 0), sc = Math.min(fi - sw, pf.cold || 0), fe = fi - sw - sc;
  const ef = { fire: fe, water: (pf.water || 0) - sw, cold: (pf.cold || 0) - sc, steam: sw + sc, mud: Math.min(pf.stone || 0, (pf.water || 0) - sw),
    // в дождь порох в вихре отсырел — не рвётся, только сеется (wxPowderWet)
    hot: fe > 0 ? pf.stone || 0 : 0, powder: wxPowderWet() ? 0 : pf.powder || 0 };
  return { k: "vortex", id, s, x0: q.x, z0: q.z, fx: q.fx, fz: q.fz, cx: q.x, cz: q.z, trav: 0, v, range: s.range, t: 0, T: Math.max(1.5, T), R, pf, wk, ef,
    blue: !!(fe > 0 && pf.tar), boomAt: ef.powder && fe > 0 ? 0.7 : 0, acc: 0, caught: new Set(), cells: [], mats: [] }; }
function fVortexTick(e, dt) { const p = e.s.pow, pf = e.pf, ef = e.ef, R = e.R, R2 = R * R;
  e.t += dt; if (e.v) { e.trav = Math.min(e.range, e.trav + e.v * dt); e.cx = e.x0 + e.fx * e.trav; e.cz = e.z0 + e.fz * e.trav; }
  if (e.cx < 1 || e.cz < 1 || e.cx > GW - 2 || e.cz > GH - 2) return true;
  /* порох в воздухе: свой огонь (через 0,7 с) или огонь под вихрем — взрыв, вихрь кончается */
  if (ef.powder && ((e.boomAt && e.t >= e.boomAt) || FIRE[fCell(e.cx, e.cz)] > 0)) { fVortexBoom(e); return true; }
  /* твари: затянуть к оси и закружить; урон — начинкой (пар — 0,8 огня). Сам ветер почти не бьёт (0,05; до 08.12.2026 было 0,4 — голый
     вихрь за 5 с убивал всех пойманных, и начинка ничего не решала): он держит и швыряет, убивает то, что в нём летит. */
  const dps = 10 * p * (0.05 * e.wk + 1.3 * (pf.stone || 0) + (e.blue ? 3 * (ef.fire + (pf.tar || 0)) : ef.fire) + 0.25 * ef.water + 0.3 * ef.cold + 0.8 * ef.steam);
  const pull = (2 + 6 * e.wk) * dt, swirl = (5 + 5 * e.wk) * dt;
  /* гроза: раз в 0,35 с — разряд в случайную тварь в 1,6 радиуса (дальше, чем затягивает); вода вихря мочит всех там же */
  const bolt = pf.bolt && (e.bacc = (e.bacc || 0) + dt) >= 0.35, RB = R * 1.6, RB2 = RB * RB; let bt = -1, bn = 0; if (bolt) e.bacc = 0;
  for (let i = 0; i < n; i++) { const dx = X[i] - e.cx, dz = Z[i] - e.cz;
    if (bolt && Math.abs(dx) <= RB && Math.abs(dz) <= RB && dx * dx + dz * dz <= RB2 && HP[i] > 0) { if (ef.water > 0) WET[i] = 5; if (Math.random() * ++bn < 1) bt = i; }
    if (Math.abs(dx) > R || Math.abs(dz) > R) continue; const d2 = dx * dx + dz * dz; if (d2 > R2) continue;
    const d = Math.sqrt(d2) || 0.01; e.caught.add(i); STN[i] = Math.max(STN[i], 0.3); if (ef.water > 0) WET[i] = 5; if (pf.tar) TARD[i] = 12;
    X[i] = clamp(X[i] - dx / d * Math.min(d * 0.5, pull) - dz / d * swirl + e.fx * e.v * dt, 1, GW - 1.01); Z[i] = clamp(Z[i] - dz / d * Math.min(d * 0.5, pull) + dx / d * swirl + e.fz * e.v * dt, 1, GH - 1.01);
    if (dps > 0) fHit(i, dps * dt * (KIND[i] ? 0.5 : 1)); }
  if (bolt) { const c = bt >= 0 ? (Z[bt] | 0) * GW + (X[bt] | 0) : fCell(e.cx + (Math.random() - 0.5) * RB, e.cz + (Math.random() - 0.5) * RB); fBoltStrike([c], p, 100 * p * pf.bolt, bt >= 0); if (bt < 0) fBoltSpark(c); }
  /* земля под вихрем — раз в 0,2 с, случайные клетки круга */
  if ((e.acc += dt) >= 0.2) { e.acc = 0; const k = Math.ceil(R * 1.5);
    for (let j = 0; j < k; j++) { const a = Math.random() * 6.283, r = Math.sqrt(Math.random()) * R, c = fCell(e.cx + Math.cos(a) * r, e.cz + Math.sin(a) * r); if (fSolid(c)) continue;
      if (pf.stone && FOR[c] && Math.random() < pf.stone * 2) fFell(c, 255);
      if (ef.fire && Math.random() < ef.fire * 1.5 + (e.blue ? 0.3 : 0)) { if (e.blue) { FTAR[c] += 0.25; fTarry(c); fFire(c, 10 + 5 * p); FBLUE[c] = 1; } else fireAt(c, 3 + 1.5 * p, p * 0.5); }
      else if (pf.tar && !ef.fire && Math.random() < pf.tar) { FTAR[c] += 0.3; fTarry(c); }
      if (ef.water && Math.random() < ef.water * 1.5) { if (FICE[c]) FICE[c] = 0; FWAT[c] += 0.25 * p; FIRE[c] = 0; fWet(c); }
      if (ef.cold && Math.random() < ef.cold * 1.5) freezeAt(c, p);
      if (ef.mud && Math.random() < ef.mud * 1.5) fMud(c);
      if (ef.hot && Math.random() < ef.hot) fHeat(c, 6 + 3 * p);
      if (ef.powder && !ef.fire && Math.random() < ef.powder) fPowLay(c, 0.4);
      if (pf.grow && r > R * 0.6 && Math.random() < pf.grow) fPlant(c, 0.1 + 0.1 * p); }
    if (pf.stone && Math.random() < 0.8) { const a = Math.random() * 6.283; debris(e.cx + Math.cos(a) * R * 0.7, 2 + Math.random() * 6, e.cz + Math.sin(a) * R * 0.7, -Math.sin(a) * 9, 4 + Math.random() * 5, Math.cos(a) * 9, 0.5, 0.9, L3(150, 140, 125)); } }
  return e.t >= e.T || (e.v && e.trav >= e.range && e.t > 0.5); }
/* взрыв вихря с порохом: порох в воздухе вспыхнул разом — удар по всему кругу и отброс; камни вихря летят во все стороны осколками */
function fVortexBoom(e) { e.boomed = true; const p = e.s.pow, pf = e.pf, R = e.R;
  fBlast(e.cx, e.cz, R * 1.4, 10 * p * (1 + 3 * e.ef.powder), 3 + 2 * p);
  if (pf.stone) fShardsOut(e.cx, e.cz, 3, Math.round(12 + 60 * pf.stone), 6 * p, 16, e.ef.hot > 0);
  for (let j = 0; j < 30; j++) { const a = Math.random() * 6.283, r = Math.sqrt(Math.random()) * R; fireAt(fCell(e.cx + Math.cos(a) * r, e.cz + Math.sin(a) * r), 1.5, p * 0.5); } }
/* конец вихря: пойманных — отбросить от оси и оглушить (холод — вморозить); каменный — швыряет свои камни во все стороны */
function fVortexEnd(e) { const p = e.s.pow;
  if (e.pf.stone && !e.boomed) fShardsOut(e.cx, e.cz, 3, Math.round(30 * e.pf.stone), 4 * p, 9, e.ef.hot > 0);
  for (const i of e.caught) { if (HP[i] <= 0) continue; const dx = X[i] - e.cx, dz = Z[i] - e.cz, d = Math.hypot(dx, dz) || 1, f = 2 + 2 * p;
    X[i] = clamp(X[i] + dx / d * f, 1, GW - 1.01); Z[i] = clamp(Z[i] + dz / d * f, 1, GH - 1.01); STN[i] = Math.max(STN[i], 1 + 0.5 * p); if (e.pf.cold) FRZ[i] = Math.max(FRZ[i], 2 + p);
    if (FICE[(Z[i] | 0) * GW + (X[i] | 0)]) { SLX[i] = dx / d * f * 3; SLZ[i] = dz / d * f * 3; } } }
/* как рисовать: спираль огоньков цвета начинки, у каменного — летящие глыбы, у синего — синее пламя */
function fVortexDraw(e, time) { const R = e.R, H = 14 + R * 2, pf = e.pf, y0 = fTop(fCell(e.cx, e.cz)), fade = Math.min(1, e.t / 0.4, (e.T - e.t) / 0.6 + 0.2);
  const col = e.blue ? [0.35, 0.65, 1] : pf.bolt ? [0.45, 0.42, 0.6] : e.ef.steam > e.ef.fire ? [0.9, 0.92, 0.95] : e.ef.mud ? [0.4, 0.3, 0.2] : pf.powder ? [0.3, 0.29, 0.28] : pf.fire ? FIREC[1] : pf.water ? [0.35, 0.6, 0.95] : pf.cold ? [0.85, 0.95, 1] : pf.grow ? [0.45, 0.8, 0.35] : pf.tar ? [0.3, 0.2, 0.12] : [0.72, 0.84, 0.82];
  for (let j = 0; j < 150; j++) { const f = j / 150, a = time * (7 - 3 * f) + j * 0.9, r = R * (0.2 + 0.9 * f) * (0.8 + 0.2 * Math.sin(j * 1.7)), x = e.cx + Math.cos(a) * r, z = e.cz + Math.sin(a) * r, y = y0 + 0.5 + f * H;
    const k = (0.5 + 0.5 * Math.sin(j * 2.3 + time * 3)) * fade, w = j % 3 === 0 ? [0.72, 0.84, 0.82] : col;
    gput(x, y, z, (3.5 + 4 * f) * k, w[0] * k, w[1] * k, w[2] * k);
    /* сама воронка — бледные хлопья по спирали, видны и издали */
    if (j % 2 === 0) UN.put(x - 0.35, y, z - 0.35, 0.7, 0.7, 0.7, ...(j % 4 === 0 ? col : [0.62, 0.72, 0.7]).map(v => v * (0.6 + 0.4 * k))); }
  if (pf.stone) for (let j = 0; j < 30; j++) { const a = time * 5 + j * 0.45, r = R * (0.4 + 0.5 * ((j * 7) % 5) / 5), x = e.cx + Math.cos(a) * r, z = e.cz + Math.sin(a) * r, y = y0 + 1 + (j / 30) * H * 0.8;
    UN.put(x - 0.5, y, z - 0.5, 1, 1, 1, 0.55 * fade, 0.52 * fade, 0.47 * fade); }
  if (e.blue || e.ef.fire > 0) for (let j = 0; j < 24; j++) { const a = Math.random() * 6.283, r = Math.sqrt(Math.random()) * R * 0.8, h = (0.6 + Math.random() * 2.4) * fade;
    const c = e.blue ? [[0.45, 0.75, 1], [0.3, 0.55, 1], [0.6, 0.85, 1]][j % 3] : FIREC[j % 4]; UN.put(e.cx + Math.cos(a) * r - 0.4, y0, e.cz + Math.sin(a) * r - 0.4, 0.8, h, 0.8, ...c); } }
/* Стена ветра («вал» с ветром): клетки ветра дуют к орде (верх рисунка) T секунд — тварь на клетке или рядом отлетает назад */
/* полоса ветра: от каждой клетки ветра — луч по ветру, от двух клеток за стеной до 8 + 4 × сила клеток перед ней (до первой преграды);
   next — куда сдувает из клетки */
function fWindRays(e) { const reach = Math.round(8 + 4 * e.s.pow), rays = [], next = new Map();
  for (const c of e.cells) { const x = c % GW + 0.5, z = ((c / GW) | 0) + 0.5, ray = [];
    for (let k = -2; k <= reach; k++) { const xx = x + e.fx * k, zz = z + e.fz * k; if (xx < 1 || zz < 1 || xx > GW - 2 || zz > GH - 2) break; const t = fCell(xx, zz);
      if (fSolid(t)) { if (k > 0) break; continue; }
      const a = ray[ray.length - 1]; if (t === a) continue; if (a !== undefined && !next.has(a)) next.set(a, t); ray.push(t); }
    rays.push(ray); }
  e.rays = rays; e.next = next; e.rbox = next.size ? fBox([...next.keys()]) : [0, 0, 0, 0]; }
function fWindWallTick(e, dt) { e.t += dt; if (!e.cells.length) return true; const p = e.s.pow;
  if (!e.mk || (e.acc = (e.acc || 0) + dt) > 0.5) { e.acc = 0; e.mk = ++fStamp; for (const c of e.cells) for (const o of [0, 1, -1, GW, -GW]) { const j = c + o; if (j >= 0 && j < NC) FMK[j] = e.mk; } e.box = fBox(e.cells); }
  const [x0, x1, z0, z1] = e.box, sp = (4 + 2 * p) * dt;
  for (let i = 0; i < n; i++) { const x = X[i], z = Z[i]; if (x < x0 - 1 || x > x1 + 1 || z < z0 - 1 || z > z1 + 1) continue; if (FMK[(z | 0) * GW + (x | 0)] !== e.mk) continue;
    X[i] = clamp(x + e.fx * sp, 1, GW - 1.01); Z[i] = clamp(z + e.fz * sp, 1, GH - 1.01); STN[i] = Math.max(STN[i], 0.25); }
  /* Ветер несёт: раз в 0,25 с огонь, пар и порох в полосе ветра сдвигаются на клетку по ветру (фронт пламени идёт на орду и по голой
     земле); на льду в этой полосе сдувает и тварей — скользят, пока лёд не кончится. */
  if ((e.wacc = (e.wacc || 0) + dt) >= 0.25) { e.wacc = 0; if (!e.rays) fWindRays(e);
    const ig = [], mv = [], seen = new Set();
    for (const ray of e.rays) for (let k = ray.length - 2; k >= 0; k--) { const a = ray[k], b = ray[k + 1];
      if (FIRE[a] > 0.15 && FIRE[b] <= 0) ig.push(b);
      if (FPOW[a] > 0.05 && !seen.has(a) && !fPQS.has(a)) { seen.add(a); mv.push(a, b, FPOW[a]); } }
    for (const b of ig) if (FIRE[b] <= 0) fireAt(b, 1.2, 0);
    for (let j = 0; j < mv.length; j += 3) { FPOW[mv[j]] = 0; fPWS.delete(mv[j]); }
    for (let j = 0; j < mv.length; j += 3) fPowLay(mv[j + 1], mv[j + 2]);
    for (const q of fEffects) if (q.k === "steam") { let m = false; for (let j = 0; j < q.cells.length; j++) { const t = e.next.get(q.cells[j]); if (t !== undefined) { q.cells[j] = t; m = true; } } if (m) q.acc = 9; }
    const [rx0, rx1, rz0, rz1] = e.rbox, sv = 8 + 4 * p;
    for (let i = 0; i < n; i++) { const x = X[i], z = Z[i]; if (x < rx0 || x > rx1 || z < rz0 || z > rz1) continue; const c = (z | 0) * GW + (x | 0);
      if (FICE[c] && e.next.has(c)) { SLX[i] = e.fx * sv; SLZ[i] = e.fz * sv; } } }
  return e.t >= e.T; }
function fWindWallDraw(e, time) { const k = Math.min(1, e.t / 0.3, (e.T - e.t) / 0.8); if (!e.cells.length) return;
  for (let j = 0; j < 40; j++) { const c = e.cells[(j * 7919 + ((time * 20) | 0)) % e.cells.length], f = ((time * 1.5 + j * 0.13) % 1), y = fTop(c) + 0.5 + f * 6;
    gput(c % GW + 0.5 + e.fx * f * 2, y, ((c / GW) | 0) + 0.5 + e.fz * f * 2, 2.5 * k * (1 - f), 0.6 * k, 0.75 * k, 0.75 * k); } }

/* ---------- ночь: шаг ---------- */
function formaTick(dt) { if (!FGOF) return; fSimT += dt;
  for (let i = fQueue.length - 1; i >= 0; i--) if (fQueue[i].at <= fSimT) { const q = fQueue[i]; fQueue.splice(i, 1); fExec(q); }
  fStepEffects(dt);
  fSteamFlush(); fPowTick(); fBlastFlush(); fShardTick(dt); fHotTick(dt); fFrostTick(dt);
  for (let j = fFlash.length - 1; j >= 0; j--) if ((fFlash[j].t += dt) > 0.4) fFlash.splice(j, 1);
  for (let j = fBolts.length - 1; j >= 0; j--) if ((fBolts[j].t += dt) > 0.22) fBolts.splice(j, 1);
  /* факелы — только с последнего шага орды; капля горящей смолы вспыхивает через 0,3 с, когда факел уже убежал */
  if (fTorch.length) { const keep = []; for (let j = 0; j < fTorch.length; j += 3) if (fSimT - fTorch[j + 2] < dt * 1.5) keep.push(fTorch[j], fTorch[j + 1], fTorch[j + 2]); fTorch = keep; }
  if (fDrip.length) { const keep = []; for (let j = 0; j < fDrip.length; j += 2) { const c = fDrip[j]; if (fDrip[j + 1] > fSimT) keep.push(c, fDrip[j + 1]); else if (FTAR[c] > 0.05 && FIRE[c] <= 0) fFire(c, 2.5); } fDrip = keep; }
  fWaterStep(dt / 2); fWaterStep(dt / 2); fTarStep(dt);
  if ((fGrowT += dt) > 0.5) { fGrowTick(fGrowT, false); fGrowT = 0; }
  // рельеф ям и насыпей — кусками, не чаще раза в 0,4 с
  if (fTerr && (fTerrT += dt) > 0.4) { fTerr = false; fTerrT = 0; buildTerrain(run.seed); terrainDirty = false; } }
/* Полигон кругов (?полигон, data/balance.js): каждый кадр ночи — этер магов полон, крепость цела; тварей меньше 60 % —
   из мест выхода идут ещё (массивы — на N, как в обычной волне), так что ночь сама не кончается. */
function formaPoligon() { for (const m of mages) if (!m.off) m.E = m.max;
  keepHP = keepMax(); if (!pending && n < N * 0.6) pending = N - n; }
/* утро: этер полон, лес подрос, земля — как была (вода не уходит, лёд держится до оттепели) */
/* за день грязь высохла, жар остыл, мёрзлое оттаяло; порох лежит, где лежал */
function formaMorning() { fEffects = []; fQueue = []; fAim = null; if (FBLUE) FBLUE.fill(0); if (FGOF) for (let i = 0; i < n; i++) { CAR[i] = 0; FRZ[i] = 0; STN[i] = 0; WET[i] = 0; TARD[i] = 0; SLX[i] = 0; SLZ[i] = 0; }
  fBolts = []; fTorch = []; fDrip = [];
  for (const c of fMS) FMUD[c] = 0; for (const c of fHS) FHOT[c] = 0; for (const c of fFS) FFZ[c] = 0; if (fFS.size) flowDirty = true;
  fMS.clear(); fHS.clear(); fFS.clear(); fPQS.clear(); fPQ = []; fBlasts = []; fShards = []; fFlash = []; fSteamAcc.length = 0;
  fGrowTick(0, true); }

/* ---------- твари ---------- */
/* Что свой круг делает с тварью на её клетке (из move): вязнет в воде и смоле, тонет в глубокой, вмерзает, если плыла,
   когда замёрзло; оглушена или заморожена — стоит; тащит ладонь — не идёт сама. Вернёт множитель скорости (0 — стоит). */
function fCreature(i, c, dt) {
  const wd = FICE[c] ? 0 : FWAT[c];
  if (wd > 1.2) { HP[i] -= 1.6 * dt; SRC[i] = FORMA.src; }
  /* калёные камни жгут: в начале ~3,75 в секунду при силе 1, остывая — меньше */
  if (FHOT[c] > 0) { HP[i] -= 0.25 * FHOT[c] * dt; SRC[i] = FORMA.src; }
  if (FICE[c] && SW[i]) { if (FWAT[c] > 1.2) { HP[i] = 0; SRC[i] = FORMA.src; } else FRZ[i] = Math.max(FRZ[i], FICT[c]); }
  SW[i] = wd > 0.7 ? 1 : 0;
  /* мокрая: в воде — пока там и ещё 4 с; от удара водой — 6 с (fImpact) */
  if (wd > 0.05) WET[i] = Math.max(WET[i], 4); else if (WET[i] > 0) WET[i] -= dt;
  // в дождь мокрые все, кто под небом (ПРЕДЛОЖЕНО 11.12.2026): молния бьёт их сильнее, холод держит дольше
  if (WXF.ground >= 1 && wxKind() === "rain" && WET[i] < 1) WET[i] = 1;
  /* в смоле: вымазана 12 с после лужи. Вспыхивает от жара камней сразу, от огня и горящих рядом — за треть секунды (сухая — в десятки
     раз реже). Загорелась — факел: греет соседей втрое сильнее обычной горящей и роняет горящую смолу (вспыхнет за её спиной). */
  if (FTAR[c] > 0.3 && !(FFZ[c] > 0)) TARD[i] = 12;
  else if (TARD[i] > 0) { TARD[i] -= dt;
    if (BRN[i] > 0) { if (HOT[c] < 245) HOT[c] += 6; if (fTorch.length < 450) fTorch.push(X[i], Z[i], fSimT);
      if (Math.random() < 4 * dt && !fSolid(c) && !(FWAT[c] > 0.05)) { FTAR[c] += 0.08; fTarry(c); fDrip.push(c, fSimT + 0.3); } }
    // в дождь от горящих соседей не вспыхивает и вымазанная (WXF.creCatch); от калёных камней — да
    else if (FHOT[c] > 0 || (Math.random() < 3 * dt * WXF.creCatch && HOT[c] + HOT[c - 1] + HOT[c + 1] + HOT[c - GW] + HOT[c + GW] > 0)) { BRN[i] = BURN.dur; SRC[i] = 0; } }
  if (FRZ[i] > 0) { FRZ[i] -= dt; return 0; }
  /* Скользкий лёд: тварь едет прямо — как шла, когда ступила на лёд (или куда её швырнуло: ветер, взрыв, вихрь), в 1,2 раза быстрее
     шага, и свернуть не может, пока лёд не кончится. Упёрлась (стена, лес, подъём) — дальше по этому льду шагом (SLX = NaN). */
  if (FICE[c] && !CAR[i]) { let sx = SLX[i], sz = SLZ[i];
    if (sx === sx) {
      if (!sx && !sz && STN[i] <= 0) { const big = KIND[i], lure = LD[c] !== LINF, v = I127 * SPD[i] * 1.2;
        sx = (lure ? LFX[c] : big ? FLXB[c] : FLX[c]) * v; sz = (lure ? LFZ[c] : big ? FLZB[c] : FLZ[c]) * v; }
      if (sx || sz) { const nx = clamp(X[i] + sx * dt, 1, GW - 1.01), nz = clamp(Z[i] + sz * dt, 1, GH - 1.01), t = (nz | 0) * GW + (nx | 0), h = fCell((X[i] + nx) / 2, (Z[i] + nz) / 2), ok = q => q === c || (!fSolid(q) && !FOR[q] && fSurf(q) - fSurf(c) <= 0.6);
        if (ok(t) && ok(h)) { X[i] = nx; Z[i] = nz; SLX[i] = sx; SLZ[i] = sz; if (STN[i] > 0) STN[i] -= dt; return 0; }
        SLX[i] = NaN; SLZ[i] = 0; STN[i] = Math.max(STN[i], 0.4); } } }
  else if (SLX[i] !== 0 || SLZ[i] !== 0) { SLX[i] = 0; SLZ[i] = 0; }
  if (STN[i] > 0) { STN[i] -= dt; return 0; }
  if (CAR[i]) return 0;
  let k = 1; if (wd > 0.25) k *= 0.45; if (FTAR[c] > 0.3 && !(FFZ[c] > 0)) k *= 0.33; if (FMUD[c] && !(FFZ[c] > 0)) k *= 0.25; if (FICE[c]) k *= 0.35;
  return k; }
/* Упёрлась в насыпь от заклинания — лезет медленно и роет её до прежней земли; природную землю и камень не роет. */
function fClimb(i, c, t, dt) { const dh = fSurf(t) - fSurf(c); if (dh <= 0.6) return 1;
  /* мёрзлую смолу крошат быстрее земли */
  if (fHardTar(t) > 0) { FTAR[t] = Math.max(0, FTAR[t] - 0.08 * dt * (KIND[i] ? 4 : 1)); flowDirty = true;
    if (Math.random() < dt * 1.5) debris(t % GW + 0.5, fSurf(t), ((t / GW) | 0) + 0.5, (Math.random() - 0.5) * 3, 3 + Math.random() * 3, (Math.random() - 0.5) * 3, 0.3, 0.6, F_TARC); }
  /* мёрзлый вал не роют — только лезут, пока не оттает */
  else if (FGOF[t] > 0.05 && !fSolid(t) && !(FFZ[t] > 0)) { FGOF[t] = Math.max(0, FGOF[t] - 0.05 * dt * (KIND[i] ? 4 : 1)); tMark(t); fTerr = true; flowDirty = true;
    if (Math.random() < dt * 1.5) debris(t % GW + 0.5, fSurf(t), ((t / GW) | 0) + 0.5, (Math.random() - 0.5) * 3, 3 + Math.random() * 3, (Math.random() - 0.5) * 3, 0.3, 0.6, F_MATS.stone.lin); }
  return Math.max(0.1, 0.5 / dh); }
/* высота твари: плывёт — по воде, иначе — по земле (яма ниже, насыпь и лёд выше) */
const fCreY = c => { const wd = FICE[c] ? 0 : FWAT[c]; return wd > 0.7 ? FGOF[c] + wd - 0.55 : fSurf(c); };

/* ---------- путь орды: подъём ---------- */
/* Кратчайший путь (автор 07.12.2026: «твари выбирают самый короткий маршрут — это можно использовать»): длина плюс подъём;
   огонь, вода и смола путь не меняют — твари лезут в них и вязнут. Шаг из t в c (к крепости) дороже на подъём:
   (высота c − высота t) × 50 при подъёме больше 0,6 клетки (как в пробе: ×5 на клетку пути). Лёд — мост. */
const fClimbCost = (c, t) => { const dh = fSurf(c) - fSurf(t); return dh > 0.6 ? Math.min(600, (dh * 50) | 0) : 0; };

/* ---------- рисование ---------- */
const F_WAT = hexL("#3f88d0"), F_WATD = hexL("#1d4c8c"), F_ICE = hexL("#d6eefa"), F_TARC = hexL("#2a1c13");
/* мёрзлая смола — чёрный глянец с синевой, грязь — бурая, мёрзлая грязь — серая, порох — тёмно-серый */
const F_TARF = hexL("#151820"), F_MUD = hexL("#7a5a3a"), F_MUDF = hexL("#8a8276"), F_POWC = hexL("#3b3a38");
const FWL_L = layer(40000, true), FTL_L = layer(30000, true);
const fCol = m => m === "fire" ? FIREC[1] : F_MATS[m].lin;
function formaDraw(time) { FWL_L.n = 0; FTL_L.n = 0; krugFlashTick();
  if (FGOF) {
    const cx0 = VIEW.x0, cx1 = VIEW.x1, cz0 = VIEW.z0, cz1 = VIEW.z1;
    for (const i of fWL) { const w = FWAT[i]; if (w < 0.04) continue; const x = i % GW, z = (i / GW) | 0; if (x < cx0 || x > cx1 || z < cz0 || z > cz1) continue;
      if (FICE[i]) { const v = 0.93 + 0.1 * hash(x, z, 5); FWL_L.put(x, FGOF[i], z, 1, w + 0.05, 1, F_ICE[0] * v, F_ICE[1] * v, F_ICE[2] * v); }
      else { const f = clamp(w / 3, 0, 1); FWL_L.put(x, FGOF[i], z, 1, w, 1, F_WAT[0] + (F_WATD[0] - F_WAT[0]) * f, F_WAT[1] + (F_WATD[1] - F_WAT[1]) * f, F_WAT[2] + (F_WATD[2] - F_WAT[2]) * f); } }
    for (const i of fTL) { const w = FTAR[i]; if (w < 0.04) continue; const x = i % GW, z = (i / GW) | 0; if (x < cx0 || x > cx1 || z < cz0 || z > cz1) continue;
      const fz = FFZ[i] > 0, cc = fz ? F_TARF : F_TARC, v = (fz ? 0.9 + 0.6 * hash(x, z, 9) : 0.85 + 0.3 * hash(x, z, 7)); FTL_L.put(x, FGOF[i] + FWAT[i], z, 1, w, 1, cc[0] * v, cc[1] * v, cc[2] * v); }
    for (const i of fMS) { const x = i % GW, z = (i / GW) | 0; if (x < cx0 || x > cx1 || z < cz0 || z > cz1) continue;
      const cc = FFZ[i] > 0 ? F_MUDF : F_MUD, v = 0.85 + 0.3 * hash(x, z, 11); FWL_L.put(x, FGOF[i], z, 1, 0.22, 1, cc[0] * v, cc[1] * v, cc[2] * v); }
    for (const i of fPWS) { const x = i % GW, z = (i / GW) | 0; if (x < cx0 || x > cx1 || z < cz0 || z > cz1) continue;
      const v = 0.8 + 0.4 * hash(x, z, 13); FTL_L.put(x, fTop(i), z, 1, 0.1 + Math.min(0.3, FPOW[i] * 0.08), 1, F_POWC[0] * v, F_POWC[1] * v, F_POWC[2] * v); }
    /* мёрзлый вал — иней поверх насыпи */
    for (const i of fFS) { if (!(FGOF[i] > 0.05) || FMUD[i] || FTAR[i] > 0.05) continue; const x = i % GW, z = (i / GW) | 0; if (x < cx0 || x > cx1 || z < cz0 || z > cz1) continue;
      const v = 0.85 + 0.2 * hash(x, z, 19); FWL_L.put(x, FGOF[i], z, 1, 0.1, 1, F_ICE[0] * v, F_ICE[1] * v, F_ICE[2] * v); }
    /* факелы: тварь в смоле горит — пламя выше роста и свет */
    for (let j = 0; j < fTorch.length; j += 3) { const x = fTorch[j], z = fTorch[j + 1], y = fCreY(fCell(x, z)), col = FIREC[(j / 3) % 4 | 0];
      UN.put(x - 0.3, y + 0.5, z - 0.3, 0.6, 1.4 + Math.random() * 1.4, 0.6, ...col); if (j % 6 === 0) gput(x, y + 1.6, z, 3.2, 0.9, 0.45, 0.1); }
    /* калёные камни: красная корка и жар над ней, гаснут, остывая */
    for (const i of fHS) { const x = i % GW, z = (i / GW) | 0; if (x < cx0 || x > cx1 || z < cz0 || z > cz1) continue; const k = Math.min(1, FHOT[i] / 8), m = 0.7 + 0.3 * Math.sin(time * 4 + hash(x, z, 17) * 6.283);
      FTL_L.put(x, fTop(i), z, 1, 0.06, 1, 0.25 + 0.55 * k * m, 0.08 + 0.12 * k, 0.04); if ((i & 1) === 0) gput(x + 0.5, fTop(i) + 0.4, z + 0.5, 1 + 1.6 * k, 0.8 * k * m, 0.22 * k, 0.05 * k); }
    for (const s of fShards) { const c = s.hot ? [0.85, 0.3, 0.1] : [0.6, 0.57, 0.52]; UN.put(s.x - 0.35, s.y, s.z - 0.35, 0.7, 0.7, 0.7, ...c); }
    /* молния: сплошная ломаная из мелких светлых кубиков — пять изломов, меняются каждые 0,07 с; вспышка у конца */
    for (const b of fBolts) { const k = 1 - b.t / 0.22, len = Math.hypot(b.x1 - b.x0, b.y1 - b.y0, b.z1 - b.z0), N = clamp(Math.round(len / 0.6), 6, 48), jit = Math.min(2.2, len * 0.09), w = 0.3 + 0.25 * k, fr = (b.t / 0.07) | 0;
      const off = (q, ax) => q <= 0 || q >= 5 ? 0 : (hash(q + ax * 7, fr, b.s) - 0.5) * 2 * jit;
      for (let j = 0; j <= N; j++) { const f = j / N, u = f * 5, q = Math.floor(u), g = u - q, x = b.x0 + (b.x1 - b.x0) * f + off(q, 0) * (1 - g) + off(q + 1, 0) * g, y = b.y0 + (b.y1 - b.y0) * f, z = b.z0 + (b.z1 - b.z0) * f + off(q, 1) * (1 - g) + off(q + 1, 1) * g;
        UN.put(x - w / 2, y - w / 2, z - w / 2, w, w + len / N, w, 1, 0.98, 0.82); if (j % 6 === 0) gput(x, y, z, 2.4 * k, 0.7 * k, 0.68 * k, 1 * k); }
      gput(b.x1, b.y1, b.z1, 5 * k, 1 * k, 0.95 * k, 0.7 * k); }
    for (const f of fFlash) { const k = 1 - f.t / 0.4; gput(f.x, fTop(fCell(f.x, f.z)) + 1 + f.t * 4, f.z, f.r * 3 * k, (f.st ? 0.8 : 1) * k, (f.st ? 0.85 : 0.72) * k, (f.st ? 0.9 : 0.32) * k); }
    /* удары в полёте: молот падает, ладонь скользит, тело катится (полосы крутятся — видно, что катится) */
    /* смесь — каждая клетка своим цветом; шар и каток — цветом оболочки */
    for (const e of fEffects) { const cm = j => fCol(fKey(e.mats[j]));
      if (e.k === "vortex") { fVortexDraw(e, time); continue; }
      if (e.k === "wwall") { fWindWallDraw(e, time); continue; }
      if (e.k === "steam") { fSteamDraw(e, time); continue; }
      if (e.k === "bwall") { fBoltWallDraw(e, time); continue; }
      if (e.k === "drop") { const f = e.t / e.T, lift = 34 * (1 - f) ** 2;
        e.cells.forEach((c, j) => UN.put(c % GW + 0.02, fTop(c) + 0.2 + lift, ((c / GW) | 0) + 0.02, 0.96, 1.8, 0.96, ...cm(j))); }
      else if (e.k === "wall") { const f = Math.min(1, e.t / e.T);
        e.cells.forEach((c, j) => UN.put(c % GW + 0.02, fTop(c) - 0.4, ((c / GW) | 0) + 0.02, 0.96, 0.4 + 2.6 * f, 0.96, ...cm(j))); }
      else if (e.k === "roll") { const col = e.shell === "stone" ? L3(189, 179, 162) : fCol(e.shell); const th = e.trav / Math.max(1, e.Ra), cx = e.x0 + e.fx * e.trav, cz = e.z0 + e.fz * e.trav, rx = -e.fz, rz = e.fx, cy = e.gy + e.Ra - 0.5, V = e.vox;
        for (let i = 0; i < V.length; i += 4) { const m = Math.floor((V[i + 3] + th) / (Math.PI / 4)) & 1 ? 1 : 0.55;
          UN.put(cx + e.fx * V[i + 1] + rx * V[i] - 0.5, cy + V[i + 2], cz + e.fz * V[i + 1] + rz * V[i] - 0.5, 1, 1, 1, col[0] * m, col[1] * m, col[2] * m); } }
      else e.cells.forEach((c, j) => UN.put(c % GW + 0.02, fTop(c), ((c / GW) | 0) + 0.02, 0.96, 2.6, 0.96, ...cm(j))); } }
  FWL_L.flush(); FTL_L.flush();
  /* прицел: где ляжет первый шаг (огоньками цвета вещества) и путь ладони или колеса */
  if (fAim && fAim.s) { const s = fAim.s, mats = [], cells = fMask(s, fAim.x, fAim.z, fAim.dir[0], fAim.dir[1], [], mats), st = Math.max(1, (cells.length / 300) | 0);
    for (let j = 0; j < cells.length; j += st) { const c = cells[j], col = F_MATS[fKey(mats[j])].lin; gput(c % GW + 0.5, fTop(c) + 0.6, ((c / GW) | 0) + 0.5, 3, col[0] * 0.45, col[1] * 0.45, col[2] * 0.45); }
    for (const q of (formaSel() || {}).chain || []) if (q.mot === "sweep" || q.mot === "roll") for (let t = 3; t <= q.range; t += 3) gput(fAim.x + fAim.dir[0] * t, 1.2, fAim.z + fAim.dir[1] * t, 2.2, 0.5, 0.42, 0.2); }
  /* кратчайший путь орды — жёлтыми огоньками, пока в руке «Свой круг»: где ставить ловушки */
  if (phase === "night" && formaSel()) { if ((fRouteT += 1 / 60) > 1) { fRouteT = 0; fRoutes(); }
    for (let j = 0; j < fRoutesL.length; j++) { const c = fRoutesL[j], m = 0.4 + 0.6 * Math.max(0, Math.sin(time * 5 - j * 0.35));
      gput(c % GW + 0.5, fTop(c) + 1.4, ((c / GW) | 0) + 0.5, 2.4, 0.9 * m, 0.7 * m, 0.15 * m); } } }
/* путь орды от мест выхода — по полю пути (FLX, FLZ), по 600 шагов, огонёк — через 3 клетки */
function fRoutes() { fRoutesL = []; const from = [];
  for (let k = 0; k < 4 && SPAWN.length; k++) from.push(SPAWN[(k * 7919 + 13) % SPAWN.length]);
  for (let i = 0; i < Math.min(n, 3); i++) from.push(((Z[(i * 977) % n] | 0) * GW + (X[(i * 977) % n] | 0)));
  for (let c of from) for (let s = 0; s < 600 && reachable(c) && DIST[c] > 0; s++) { if (s % 3 === 0) fRoutesL.push(c);
    const fx = FLX[c], fz = FLZ[c], nx = Math.abs(fx) > 50 ? Math.sign(fx) : 0, nz = Math.abs(fz) > 50 ? Math.sign(fz) : 0; if (!nx && !nz) break; c += nz * GW + nx; } }

/* ---------- сохранение ---------- */
/* Земля, вода, смола, лёд — клетками, где не ноль; посаженный лес — клетками и ростом. */
/* порох (p) — тоже: лежит до следующей ночи */
function formaSave() { if (!FGOF) return null; const c = [], g = [], w = [], t = [], ice = [], p = [];
  for (let i = 0; i < NC; i++) if (FGOF[i] || FWAT[i] || FTAR[i] || FPOW[i]) { c.push(i); g.push(Math.round(FGOF[i] * 100) / 100); w.push(Math.round(FWAT[i] * 100) / 100); t.push(Math.round(FTAR[i] * 100) / 100); ice.push(FICE[i] ? Math.round(FICT[i]) : 0); p.push(Math.round(FPOW[i] * 100) / 100); }
  const grow = []; for (const b of fGrow) grow.push(b, TG[b]);
  return { c, g, w, t, ice, p, grow }; }
function formaLoad(L, planted) {
  /* массивы земли кругов — до посадки (10.12.2026: сохранение с посаженным лесом падало на загрузке — fPlant смотрит FICE,
     FWAT, а они создаются formaLand; загрузка обрывалась, утро не наступало, и днём стояли твари логов с чистой карты) */
  formaLand();
  for (const c of planted || []) if (!FOR[c]) fPlant(c, 1);
  if (L) { formaLand();
    L.c.forEach((i, k) => { if (L.g[k]) fGround(i, L.g[k]); FWAT[i] = L.w[k]; FTAR[i] = L.t[k]; if (FWAT[i] || L.ice[k]) fWet(i); if (FTAR[i]) fTarry(i); if (L.ice[k]) { FICE[i] = 1; FICT[i] = L.ice[k]; } if (L.p && L.p[k]) { FPOW[i] = L.p[k]; fPWS.add(i); } });
    for (let k = 0; k < (L.grow || []).length; k += 2) { TG[L.grow[k]] = L.grow[k + 1]; fGrow.add(L.grow[k]); } }
  if (fTerr) { fTerr = false; buildTerrain(run.seed); terrainDirty = false; } }
/* новый забег — земля как с генерации */
function formaReset() { fEffects = []; fQueue = []; fAim = null; fGrow.clear(); FASH.fill(0);
  if (FGOF) { FGOF.fill(0); FWAT.fill(0); FTAR.fill(0); FICE.fill(0); FINW.fill(0); FINT.fill(0); FMUD.fill(0); FFZ.fill(0); FHOT.fill(0); FPOW.fill(0); } fWL = []; fTL = []; fTerr = false;
  fMS.clear(); fHS.clear(); fFS.clear(); fPWS.clear(); fPQS.clear(); fPQ = []; fBlasts = []; fShards = []; fFlash = []; fBolts = []; fTorch = []; fDrip = []; fSteamAcc.length = 0; }

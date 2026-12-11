/* День заставы в вокселях — дела магов. Перенос game/fortday.js из td-noch (решено автором 01.12.2026; перенос в воксели —
   02.12.2026, автор: «из td-noch забрать наработки»). Ночь наступает только по кнопке «К бою» (решено автором 02.12.2026).

   У каждого мага в дне три отрезка — утро, день, вечер; на каждый одно дело:
   - отдых — возвращает этер: пятую часть запаса за отрезок (REST);
   - запас этера — растит сам запас (сеть сосудов) и тратит этер (COST);
   - отработка кругов — круги собираются быстрее и тратит этер (COST).
   Тренировки тратят этер (автор 03.12.2026: «запас этера и отработка кругов будут тратить этер… если персонажа гоняли две
   части суток, сон восстановит только 70–80 % затраченного, остальное — едой»). COST = 0,13 запаса за отрезок — ПРЕДЛОЖЕНО:
   две тренировки — 26 % запаса, отрезок отдыха возвращает 20 % — это 77 % затраченного; недостающие ~6 % — вкусный стол
   (дичь всем магам — этер ×1,1 к ночи, в «Заставе»). Не хватает этера на отрезок — маг его пропускает: ни пользы, ни усталости.
   Дела — план: считается, когда наступает ночь. Этер больше не восполняется сам к каждой ночи: что маг потратил ночью,
   то вернёт только отдых днём (и вкусный стол). Загнал мага тренировками — к ночи он пуст.

   Усталость 0–100 (как в td-noch): отрезок тренировки её копит, ночь на поле — тоже, отрезок отдыха снимает. Встретил утро
   без сил (100) — весь день спит: отрезки заперты на отдых.

   Не перенесено (нет в вокселях): настроение и срывы (game/mood.js), площадка магов как предел тренировок, арена бойцов,
   сладости столовой, «вернуться в утро». Числа — ПРЕДЛОЖЕНО (как в td-noch); DRILL_K — моё: в td-noch отработка растит
   освоение кругов, здесь освоения нет, и она прямо ускоряет сбор.

   Чистый JS, без three.js: состояние мага забега — { E, ml, drill, tire }, план дня — { plan: [[act ×3] на мага], sleep }. */
export const SLOTS = 3, SLOT_RU = ["утро", "день", "вечер"];
export const ACTS = { rest: "отдых", train: "запас этера", drill: "отработка кругов" };
export const ACT_ORDER = ["rest", "train", "drill"];
export const REST = 0.2;                                  // доля запаса за отрезок отдыха (td-noch: REST.base)
export const TRAIN_ML = 2;                                // мл сети сосудов за отрезок (td-noch)
export const COST = 0.13;                                 // этер на отрезок тренировки, доля запаса — ПРЕДЛОЖЕНО (см. выше)
export const DRILL_K = 0.04;                              // сбор быстрее на 4 % за отрезок отработки, до конца забега
export const TIRE = { slot: 25, night: 40, rest: 35, max: 100 };

/* Сытость (автор 03.12.2026: «сытость обязательно»). Канон (engine/magic.js, CASTERS): этер восполняется из еды сверх обычной —
   студенту 1 500 ккал в сутки, выпускнику 2 000; этер синтезируется из съеденного. Здесь — шкала 0–100 (ПРЕДЛОЖЕНО, числа тоже):
   тренировка жжёт 15, отдых 5, ночь на поле 20. Еда — три раза в день (завтрак, обед, ужин; автор 03.12.2026: «еда тратится на
   каждую часть суток, ночью кушать не надо»): пшеница +14, с мясом +24 (за день — +42 / +72, как прежний утренний стол +40 / +70);
   не досталось пшеницы — ничего. Голодна (ниже 30) — отдых возвращает вдвое меньше этера, настроение за ночь ниже. */
export const SAT = { slot: 15, rest: 5, night: 20, table: 14, tasty: 24, hungry: 30, restMul: 0.5, max: 100 };   // table, tasty — за одну еду
/* Настроение (автор 03.12.2026: «настроение надо») — из td-noch (game/mood.js, game/fortday.js), с характером и срывом:
   0–100, с 60; отрезок тренировки −6, день без тренировок +3, занятие вместе с игроком (мини-игра) +5, вкусный стол +4,
   легла уставшей (усталость к ночи от 60) −8, от 85 — −15, голодна — −5. Польза тренировок — ×moodMul; ниже 15 — обижена,
   тренироваться не станет (отрезок пропущен). Числа — как в td-noch (ПРЕДЛОЖЕНО там же). Сладости столовой и близость не
   перенесены (нет столовой и медяков). */
export const MOOD = { start: 60, slot: -6, restDay: 3, together: 5, tasty: 4, hungry: -5, refuse: 15, night: [[85, -15], [60, -8]], wake: -12 };
export const TEMPER = {   // game/mood.js — сверено там с «Голоса_POV.md» и карточками; Велайна — догадка оттуда же
  "Линея":   { down: 1.5, up: 1.5, together: 1 },
  "Эрейн":   { down: 0.5, up: 0.8, together: 1.8, brk: { at: 35, drop: 25, slow: 0.35, until: 55 } },
  "Велайна": { down: 0.6, up: 0.8, together: 1 }
};
const T0 = { down: 1, up: 1, together: 1 };
export const moodMul = mood => (mood >= 80 ? 1.15 : mood >= 50 ? 1 : mood >= 30 ? 0.85 : 0.7);
export const moodWord = (mood, broken = false) => (broken ? "сорвалась" : mood >= 80 ? "в духе" : mood >= 50 ? "спокойна" : mood >= 30 ? "не в духе"
  : mood >= MOOD.refuse ? "хмурится" : "обижена");
export const satWord = sat => (sat >= 70 ? "сыта" : sat >= SAT.hungry ? "проголодалась" : "голодна");
/* Сдвиг настроения с характером и срывом (game/mood.js: shiftMood + checkBreak). Мутирует h. */
function shiftMood(h, d) {
  const t = TEMPER[h.who] || T0, b = t.brk;
  h.mood = clamp(h.mood + (d < 0 ? d * t.down : d * t.up * (b && h.broken ? b.slow : 1)), 0, 100);
  if (b && !h.broken && h.mood < b.at) { h.mood = clamp(h.mood - b.drop, 0, 100); h.broken = true; }
  else if (b && h.broken && h.mood >= b.until) h.broken = false;
}
/* Уровень (game/stats.js, levelOf): по базовому запасу этера, Э — студент 1-й, выпускник 11-й. В td-noch общий уровень — ещё
   из памяти, интеллекта и скорости; в вокселях их нет, поэтому пока — только запас. Школа — специальность (game/state.js). */
export const levelOf = capE => Math.max(1, Math.min(100, 1 + Math.floor(Math.sqrt(Math.max(0, capE - 1900) / 17))));
export const SCHOOL = { "Линея": null, "Эрейн": "согласованность", "Велайна": "направленное действие" };

/* Маг забега: E — этер на утро (null — полный), ml — прибавка сети за тренировки, drill — отрезков отработки, tire — усталость,
   sat — сытость, mood — настроение, broken — сорвалась, worked — тренировалась сегодня; who — имя (для характера). */
export const newHero = sq => ({ E: null, ml: 0, drill: 0, tire: 0, sat: SAT.max, mood: MOOD.start, broken: false, worked: false, who: Array.isArray(sq) ? sq[0] : null });
/* Еда (завтрак, обед или ужин): wheat — досталась пшеница, meat — к ней мясо. Мутирует h. Настроение от вкусной еды —
   треть прежнего «вкусного стола» за каждую (за день — как раньше). */
export function mealHero(h, wheat, meat) { if (!wheat) return;
  h.sat = clamp((h.sat ?? SAT.max) + (meat ? SAT.tasty : SAT.table), 0, SAT.max);
  if (meat) shiftMood(h, MOOD.tasty / 3); }
/* done — сколько частей дня уже прошло (0–3): день листают по частям кнопкой «Дальше» (решено автором 03.12.2026),
   дело отрезка исполняется, когда его часть прошла; «К бою» доигрывает остаток дня. */
/* withMe[k] — с кем из магов игрок сам занимается в части k (мини-игра до ×2; одна на часть дня — решено автором 03.12.2026) */
/* День идёт сам (решено автором 04.12.2026, «День по часам», ДИЗАЙН): hours — сколько часов дня прошло (0–14), часы
   исполняются по одному; mul[i] — множитель тренировок героини на весь день от мини-игры (×1 … ×2), played[i] — уже играли,
   asked[i] — уже спрашивали «Позаниматься?» сегодня (раз в день на героиню). */
/* План дня. prev — вчерашний: дела героинь (отрезки дня и ночь) переходят изо дня в день (автор 06.12.2026: «пусть список
   дел сохраняется изо дня в день: дал Линее два куска тренироваться, а два спать»); «с вами», «играли», «спросили» —
   разовые, каждый день заново. Без сил — спит весь день, но её дела остаются на следующий. */
export const freshPlan = (heroes, prev) => ({
  plan: heroes.map((_, i) => prev && prev.plan && prev.plan[i] && prev.plan[i].length === SLOTS ? prev.plan[i].slice() : Array(SLOTS).fill("rest")),
  sleep: heroes.map(h => h.tire >= TIRE.max), done: 0, withMe: Array(SLOTS).fill(null),
  night: heroes.map((_, i) => (prev && prev.night && prev.night[i]) || "wall"), hours: 0, mul: heroes.map(() => 1),
  played: heroes.map(() => false), asked: heroes.map(() => false) });
/* Занималась вместе с игроком (мини-игра) — настроение, раз в день. Мутирует h. */
export const withYou = h => shiftMood(h, MOOD.together);
/* Разбудили среди ночи (автор 09.12.2026: «разбудить магов ночью. Это даст минус к настроению, но спасать будет в критические
   моменты»): настроение падает на MOOD.wake (с характером, как любой сдвиг). Число — ПРЕДЛОЖЕНО. */
export const wakeHero = h => shiftMood(h, MOOD.wake);
// сколько настроения снимет побудка у этой героини — с её характером (для подсказки)
export const wakeCost = h => Math.round(-MOOD.wake * (TEMPER[h.who] || T0).down);
/* Ночь — четвёртая четверть часов под портретом (автор 03.12.2026: «часы с 4 разделами: утро, день, вечер, ночь; ночью можно
   отправить персонажа спать, если он не нужен ночью»): «на стене» (по умолчанию) — выходит на поле, как раньше; «сон» — на поле
   не выходит (кругов не собирает), к утру этер +SLEEP_K × отрезок отдыха (голодна — вдвое меньше), усталость снимается, как
   отдыхом, а не копится; сытость — как за отдых. Числа — ПРЕДЛОЖЕНО (1,5 отдыха — моё). */
export const NIGHT_RU = { wall: "на стене", sleep: "сон" }, NIGHT_ORDER = ["wall", "sleep"];
export const SLEEP_K = 1.5;
export function setNight(day, i, v) {
  if (!NIGHT_RU[v]) return "такого нет";
  if (!day.night) day.night = day.plan.map(() => "wall");
  day.night[i] = v; return null;
}
/* Что даст сон к утру: этер (от этера и запаса к ночи, сытости к ночи) и усталость утром. */
export const sleepGain = (E, max, sat) => Math.max(0, Math.min(max - E, REST * SLEEP_K * max * (sat < SAT.hungry ? SAT.restMul : 1)));
/* Выбрать дело отрезка (меню в «Делах», автор 03.12.2026: «при клике на действие — меню, что выбрать персонажу»).
   me — заниматься вместе с игроком (мини-игра): в этой части только с одним магом, прежний выбор переходит к этому. */
export function setSlot(day, i, k, act, me = false) {
  if (day.sleep[i]) return "без сил — спит весь день";
  if (k < (day.done || 0)) return `${SLOT_RU[k]} уже прошло`;
  if (!ACTS[act]) return "такого дела нет";
  day.plan[i][k] = act;
  if (!day.withMe) day.withMe = Array(SLOTS).fill(null);
  if (me && act !== "rest") day.withMe[k] = i;
  else if (day.withMe[k] === i) day.withMe[k] = null;
  return null;
}
const count = (acts, a) => acts.filter(x => x === a).length;
const clampT = v => Math.max(0, Math.min(TIRE.max, v));
function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }

/* Сменить дело на отрезке k у мага i по кругу: отдых → запас → отработка. Возвращает причину отказа или null. */
export function cycleSlot(day, i, k) {
  if (day.sleep[i]) return "без сил — спит весь день";
  if (k < (day.done || 0)) return `${SLOT_RU[k]} уже прошло`;
  const a = day.plan[i][k];
  day.plan[i][k] = ACT_ORDER[(ACT_ORDER.indexOf(a) + 1) % ACT_ORDER.length];
  return null;
}
/* Что будет к ночи: E и max — этер мага сейчас и его запас; G — мл → этер (CS[...].G); acts — оставшиеся отрезки дня.
   Отрезки — по порядку (утро → вечер): отдых возвращает REST запаса (голодна — вдвое меньше), тренировка сначала платит COST
   запаса; не хватило этера или обижена — пропуск. Польза тренировки — × mul (мини-игра) × moodMul (настроение утра).
   spent — сколько этера уйдёт, back — сколько вернёт отдых, short — номера отрезков (в acts), где тренировки не будет,
   why[k] — почему, de[k] — этер отрезка (+ вернул, − потратил). me[k] — отрезок вместе с игроком (мини-игра). */
// mul — множитель тренировки от мини-игры (×1 … ×2), без игры — 1; w — доля отрезка (час — 1/часов части)
export function forecast(h, acts, E, max, G, mul = 1, me = [], w = 1) {
  let e = E, mx = max, trains = 0, drills = 0, rests = 0, spent = 0, back = 0; const short = [], de = [], why = [];
  const m = { mood: h.mood ?? MOOD.start, broken: !!h.broken, who: h.who }, mm = moodMul(m.mood);
  let sat = h.sat ?? SAT.max;
  acts.forEach((a, k) => {
    if (a === "rest") { const add = Math.max(0, Math.min(mx - e, REST * w * mx * (sat < SAT.hungry ? SAT.restMul : 1)));
      e += add;
      back += add;
      rests++;
      de[k] = add;
      sat -= SAT.rest * w;
      return; }
    const c = COST * w * mx;
    if (m.mood < MOOD.refuse) { short.push(k); de[k] = 0; why[k] = "обижена"; sat -= SAT.rest * w; return; }
    if (e + 1e-6 < c) { short.push(k); de[k] = 0; why[k] = "мало этера"; sat -= SAT.rest * w; return; }
    e -= c; spent += c; de[k] = -c; sat -= SAT.slot * w;
    const g = mul * mm * w;
    if (a === "train") { trains += g; mx += TRAIN_ML * G * g; } else drills += g;
    shiftMood(m, MOOD.slot * w); if (me[k]) shiftMood(m, MOOD.together);
  });
  const tire = clampT(h.tire + ((acts.length - rests - short.length) * TIRE.slot - rests * TIRE.rest) * w);   // усталость от игры не зависит
  return { E0: E, E: e, max0: max, max: mx, tire0: h.tire, tire, tireNight: clampT(tire + TIRE.night), spent, back, short, why, de, trains,
           drill: h.drill + drills, faster: Math.round((h.drill + drills) * DRILL_K * 100),
           sat0: h.sat ?? SAT.max, sat: clamp(sat, 0, SAT.max), mood0: h.mood ?? MOOD.start, mood: m.mood, broken: m.broken, mm };
}
/* Прошла часть дня: дело её отрезка в силе (applyDay на один отрезок). */
export const applySlot = (h, act, mage, G, kW0, mul = 1, me = false) => applyDay(h, [act], mage, G, kW0, mul, [me]);
/* Прошёл час дня: дело его части — долей w (1 / часов части); за целую часть — ровно как прежний отрезок. */
export const applyHour = (h, act, mage, G, kW0, mul, w) => applyDay(h, [act], mage, G, kW0, mul, [false], w);
/* Мини-игра → множитель тренировки (решено автором 03.12.2026: «А» — дело по плану, мини-игра по желанию за бонус, с одной
   героиней за часть дня). q — итог игры, как в game/minigames.js: безупречная обычная игра ≈ 1; у тренировок «На износ» и
   «Ведение потока» — { units, zone, rip }. ×0,5 (не вышло) … ×2 (отлично) — ПРЕДЛОЖЕНО. */
/* С 05.12.2026 (день идёт сам; ДИЗАЙН, «День по часам»): игра — раз в день на героиню, итог — на все её тренировки дня, и ниже ×1
   не опускает (иначе плохая партия отнимает прокачку — мини-игры перестанут открывать): ×1 … ×2, безупречная игра — ×2. */
export function mgMul(q) {
  const v = typeof q === "number" ? q : q && typeof q === "object" ? (q.zone || 0) * Math.min(1, (q.units || 0) / 6) * 2 * (q.rip ? 0.5 : 1) : 0;
  return Math.round(Math.max(1, Math.min(2, 1 + v)) * 10) / 10;
}
/* Наступила ночь: план в силе. Мутирует мага на поле (E, max, kW) и мага забега (ml, drill, tire). kW0 — сбор без отработки. */
export function applyDay(h, acts, mage, G, kW0, mul = 1, me = [], w = 1) {
  const f = forecast(h, acts, mage.E, mage.max, G, mul, me, w);
  h.ml += f.trains * TRAIN_ML; h.drill = f.drill; h.tire = f.tire;   // f.trains — уже с mul, настроением и без пропущенных отрезков
  h.sat = f.sat; h.mood = f.mood; h.broken = f.broken; if (f.spent > 0) h.worked = true;
  mage.max = f.max; mage.E = f.E; mage.kW = kW0 * (1 + DRILL_K * h.drill);
}
/* Ночь кончилась: что осталось — на утро; ночь на поле утомляет и жжёт сытость. Настроение: легла уставшей — ниже, день без
   тренировок — выше, голодна — ниже (game/mood.js: nightMood). Усталость «к ночи» — та, с которой маг вышел на поле. */
export function afterNight(h, E, max = Infinity, sleep = false) {   // sleep — ночь проспала (не на стене): этер и отдых, как выше
  if (sleep) {
    if (!h.worked) shiftMood(h, MOOD.restDay);   // легла уставшей — но выспалась: штрафа за ночь нет
    const sat = h.sat ?? SAT.max;
    h.E = Math.min(max, E + sleepGain(E, max, sat)); h.sat = clamp(sat - SAT.rest, 0, SAT.max); if (h.sat < SAT.hungry) shiftMood(h, MOOD.hungry);
    h.tire = clampT(h.tire - TIRE.rest); h.worked = false; return;
  }
  const hit = (MOOD.night.find(([at]) => h.tire >= at) || [0, 0])[1];
  if (hit) shiftMood(h, hit); else if (!h.worked) shiftMood(h, MOOD.restDay);
  h.sat = clamp((h.sat ?? SAT.max) - SAT.night, 0, SAT.max); if (h.sat < SAT.hungry) shiftMood(h, MOOD.hungry);
  h.E = E; h.tire = clampT(h.tire + TIRE.night); h.worked = false;
}

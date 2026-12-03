/* Решатель боя: удар против защиты, по физике. Чистые функции.
   Удар и защита — результаты решателя кругов (pkgSolve / parSolve): у них есть obj и total.
   Урон — та же шкала, что damageOf: 0,1 за джоуль удара, 0,4 за кДж тепла, 100 = смерть.

   Защита:
   - уклониться — получается, если полёт дольше 0,9 с; иначе удар вскользь (половина);
   - круг — только если успевает собраться: цена / проток ≤ окно (сбор чужого круга + полёт);
     • движущийся газ (ветер) сдувает газ и пламя целиком; у камня срывает пламя, камень долетает;
     • движущаяся вода гасит жар (до ~2 600 кДж на кг), массу не держит;
     • встречный твёрдый снаряд сбивает, если его импульс ≥ 60% чужого; газ пролетает насквозь;
     • неподвижная преграда (стена) закрывает 0,5 м²: камень держит 180 Дж на см толщины,
       лёд 120, вода почти ничего; жар камень и лёд гасят целиком, вода — до своей ёмкости,
       а выкипевшая у лица вода обжигает паром.
   Числа прочности и порогов — ПРЕДЛОЖЕНО (как в прототипе дуэли), крутить на тестах. */
import { damageOf, stateOf } from "./magic.js";

export const DIST_M = 20;
export const DODGE_S = 0.9;
export const COVER_M2 = 0.5;
export const CAP_J_PER_CM = { stone: 180, ice: 120, wood: 150, mud: 20, water: 0.5 };   // wood — живые лозы (ступень 4); трава вчетверо слабее
export const WATER_KJ_KG = 4.19 * 80 + 2257;   // нагреть до 100° и выкипятить
const BOIL_KJ_KG = 4.19 * 80, VAP = 2257;

/* Земле нужно сформироваться, собраться: к сбору по этеру добавляется время на её массу —
   растёт медленнее массы (√кг). Огню, воде и воздуху не нужно. ПРЕДЛОЖЕНО, не канон. */
export const EARTH_FORM_K = 0.7;
export const formSeconds = R => {
  const kg = ((R.obj && R.obj.parts) || []).filter(p => p.m === "earth").reduce((a, p) => a + p.kg, 0);
  return kg > 0 ? EARTH_FORM_K * Math.sqrt(kg) : 0;
};
export const castSeconds = (R, flowKW) => (flowKW > 0 ? R.total / flowKW + formSeconds(R) : Infinity);
export const flightSeconds = obj => (obj.v > 0 ? DIST_M / obj.v : Infinity);

/* Из чего сделана преграда: камень, лёд, грязь, вода, газ, пламя. */
function barrierKind(o) {
  const st = stateOf(o);
  if (st === "living") return "wood";
  if (st === "flame") return "flame";
  if (st === "gas") return "gas";
  if (st === "mud") return "mud";
  if (st === "liquid") return "water";
  if (o.subs.includes("water")) return "ice";
  return "stone";
}

/* От чего можно уйти целиком, а от чего только частично.
   null — направленное (шип, шар, струя небольшого объёма): уклон целиком, если полёт долгий.
   Число — доля урона, от которой можно уйти: огонь 0,5; объём от 50 л — 0,3; от 500 л (смерч) — 0,15.
   ПРЕДЛОЖЕНО. */
export const AREA_L = 50, HUGE_L = 500;
export function dodgeCover(A, d = damageOf(A)) {
  if (d.st === "flame" || A.hasFire) return 0.5;
  if (A.volTot >= HUGE_L) return 0.15;
  if (A.volTot >= AREA_L || A.form === "sheet" || A.form === "shell") return 0.3;
  return null;
}

/* resolve(удар, защита, { flowA, flowD }) → { hp, notes, defended, window, flight, castD } */
export function resolve(atk, def, { flowA = 100, flowD = 100, dodgeS = DODGE_S } = {}) {
  const A = atk.obj, d = damageOf(A), notes = [];
  if (!A.v) return { hp: 0, notes: ["Круг никуда не летит — урона нет."], defended: true, window: 0, flight: Infinity };
  const flight = flightSeconds(A), window = castSeconds(atk, flowA) + flight;
  let ke = d.keEff, heat = d.flameQ + d.hot, cold = d.cold, scald = 0, burn = d.burn;
  let castD = 0, defended = false;

  if (def.kind === "dodge") {
    const area = dodgeCover(A, d);
    if (area !== null) {
      // площадное: огонь, большой объём, смерч — уйти можно только частично
      const cut = area * (flight >= dodgeS ? 1 : 0.5);
      ke *= 1 - cut; heat *= 1 - cut; cold *= 1 - cut;
      notes.push(`${d.st === "flame" || A.hasFire ? "Огонь накрывает площадь" : `Слишком большой объём (${Math.round(A.volTot)} л)`} — уйти удалось лишь от ${Math.round(cut * 100)}%.`);
    } else if (flight >= dodgeS) { ke = heat = cold = 0; burn = 0; defended = true; notes.push(`Полёт ${flight.toFixed(1)} с — успели уйти с линии.`); }
    else { ke *= 0.5; heat *= 0.5; cold *= 0.5; notes.push(`Полёт всего ${flight.toFixed(1)} с — удар пришёлся вскользь.`); }
  } else if (def.kind === "circle") {
    const D = def.R.obj;
    castD = flowD === Infinity ? 0 : castSeconds(def.R, flowD);   // Infinity — время уже проверено окном боя
    if (castD > window) {
      notes.push(`Защита собирается ${castD.toFixed(1)} с, а окно — ${window.toFixed(1)} с: не успели.`);
    } else if (!D.massTot) {
      notes.push("В защитном круге нет вещества — он ничего не остановил.");
    } else if (D.v > 0) {
      const kind = barrierKind(D), aSt = d.st;
      if (kind === "gas") {
        if (aSt === "gas" || aSt === "flame") { ke = heat = cold = 0; burn = 0; defended = true; notes.push("Ветер сдул газ и пламя целиком."); }
        else { if (D.v >= 10 && d.flameQ) { heat -= d.flameQ; notes.push("Ветер сорвал пламя."); } notes.push("Тяжёлое ветром не отвести — удар долетел."); }
      } else if (kind === "water" || kind === "mud") {
        const cap = D.massTot * WATER_KJ_KG, absorbed = Math.min(heat, cap);
        heat -= absorbed;
        if (aSt === "gas" || aSt === "flame") { ke = 0; if (heat <= 0.5) { burn = 0; defended = true; } }
        notes.push(absorbed > 0 ? `Встречная вода погасила ${Math.round(absorbed)} кДж жара.` : "Встречная вода ничего не погасила.");
        if (aSt !== "gas" && aSt !== "flame") notes.push("Массу вода не держит — удар долетел.");
      } else {
        if (d.st === "gas" || d.st === "flame") notes.push("Снаряд пролетел сквозь газ — пламя летит дальше.");
        else {
          const pD = D.massTot * D.v, pA = A.massTot * A.v, f = Math.min(1, pD / (0.6 * pA));
          ke *= 1 - f; heat *= 1 - f; cold *= 1 - f;
          if (f >= 1) { burn = 0; defended = true; notes.push(`Импульс ${pD.toFixed(0)} против ${pA.toFixed(0)} кг·м/с — снаряды разлетелись.`); }
          else notes.push(`Импульса мало (${pD.toFixed(0)} из нужных ${(0.6 * pA).toFixed(0)}) — снаряд только отклонился.`);
        }
      }
    } else {
      const kind = barrierKind(D), cm = D.volTot / (COVER_M2 * 10);
      if (kind === "gas" || kind === "flame") notes.push("Неподвижный газ — не преграда.");
      else if (kind === "wood") {
        // живое: держит удар как гибкое дерево, жар гасит водой в стеблях — шипит паром, но не горит
        const cap = CAP_J_PER_CM.wood * (D.ord >= 4 ? 1 : 0.25) * cm, keIn = ke;
        const waterKg = (D.parts || []).filter(p => p.m === "water").reduce((a, p) => a + p.kg, 0);
        const absorbed = Math.min(heat, waterKg * WATER_KJ_KG);
        ke = Math.max(0, ke - cap); heat -= absorbed;
        if (absorbed > 0.5) notes.push(`Живые стебли зашипели паром и забрали ${Math.round(absorbed)} кДж жара.`);
        notes.push(ke === 0 ? `Живая стена ${cm.toFixed(1)} см спружинила и удержала удар.` : `Стена из лоз держит ~${Math.round(cap)} Дж, а удар ${Math.round(keIn)} — прорвана.`);
        if (ke <= 0.5 && heat <= 0.5 && cold <= 0.5) { burn = 0; defended = true; }
      } else {
        const cap = (CAP_J_PER_CM[kind] || 0) * cm, keIn = ke;
        ke = Math.max(0, ke - cap);
        if (kind === "stone" || kind === "ice") {
          if (ke === 0) { heat = 0; cold = 0; burn = 0; defended = true; notes.push(`Стена ${cm.toFixed(1)} см выдержала удар.`); }
          else { notes.push(`Стена держит ~${Math.round(cap)} Дж, а удар ${Math.round(keIn * 1)} — пробита.`); if (d.flameQ) heat -= d.flameQ; }
        } else {
          const absorbed = Math.min(heat, D.massTot * WATER_KJ_KG);
          const steamKg = Math.max(0, absorbed - D.massTot * BOIL_KJ_KG) / VAP;
          scald = 0.3 * steamKg * VAP; heat -= absorbed;
          if (absorbed > 0) notes.push(steamKg > 0.001 ? `Вода выкипела у лица (${Math.round(steamKg * 1000)} г) — обожгло паром.` : `Вода забрала ${Math.round(absorbed)} кДж жара.`);
          if (keIn > 1) notes.push("Вода массу почти не держит.");
          if (ke <= 0.5 && heat <= 0.5 && cold <= 0.5) { burn = 0; defended = true; }
        }
      }
    }
  } else notes.push("Защиты не было.");

  if (heat <= 0.5 && cold <= 0.5) burn = 0;
  const hp = Math.max(0, ke) * 0.1 + Math.max(0, heat) * 0.4 + Math.max(0, cold) * 0.4 + scald * 0.4 + burn;
  const parts = { ke: Math.max(0, ke), heat: Math.max(0, heat), cold: Math.max(0, cold), scald, burn };
  return { hp, notes, defended: defended && hp < 1, window, flight, castD, parts };
}

/* ===================== СТАТУСЫ ===================== */
/* Что остаётся после удара — тоже из физики, а не из названия круга: самодельный круг
   вешает статусы так же, как библиотечный. Длительность — в боевых секундах.
   dps — урон в секунду; flow — множитель протока (сбор медленнее); dodge — сколько секунд
   полёта прибавить к нужному для уклонения; noDodge — не уклониться; blind — знаки не прочитать.
   Числа — ПРЕДЛОЖЕНО, крутить на тестах. */
export const FX = {
  burning: { name: "горит",        dur: 6,  dps: 2.5,  about: "горит одежда: 2,5 в секунду. Сбить — ход «Ждать» или вода" },
  bleed:   { name: "кровотечение", dur: 8,  dps: 1, max: 3, about: "1 в секунду за каждую рану, до трёх ран" },
  scorch:  { name: "ожог",         dur: 8,  flow: 0.8, about: "обожжены руки: круги собираются на 20% медленнее" },
  stun:    { name: "оглушение",    dur: 3,  flow: 0.5, about: "звенит в голове: сбор вдвое медленнее" },
  wet:     { name: "мокрый",       dur: 15, about: "мокрое не горит, зато холод бьёт в полтора раза сильнее" },
  chill:   { name: "озноб",        dur: 8,  dodge: 0.4, about: "ноги деревенеют: уклониться труднее" },
  choke:   { name: "удушье",       dur: 4,  dps: 1, flow: 0.8, about: "нечем дышать: 1 в секунду, сбор медленнее" },
  blind:   { name: "ослеплён",     dur: 5,  dodge: 0.3, blind: true, about: "знаков не видно, уклоняться труднее" },
  rooted:  { name: "скован",       dur: 4,  noDodge: true, about: "ноги схвачены: не уклониться" },
  slick:   { name: "гололёд",      dur: 8,  dodge: 0.6, about: "лёд под ногами: уклониться труднее" },
  mire:    { name: "трясина",      dur: 8,  dodge: 0.6, flow: 0.9, about: "ноги вязнут в грязи" },
  regen:   { name: "регенерация",  dur: 10, hps: 2, good: true, about: "живая ткань врастает в рану: здоровье возвращается" }
};
export const SLOW_V = 12;   // медленнее — уже не снаряд, а то, что стелется под ноги и хватает

/* statusesOf(объект удара, урон damageOf, части урона после защиты, доля дошедшего урона) → [id] */
export function statusesOf(A, d, parts, ratio) {
  if (!A.v || ratio <= 0.05) return [];
  const out = [], st = d.st, has = m => A.subs.includes(m);
  const keHp = parts.ke * 0.1, heatHp = (parts.heat + parts.scald) * 0.4, coldHp = parts.cold * 0.4;
  if (parts.burn > 0) out.push("burning");
  if (st === "living" && A.form === "spike" && keHp >= 5) out.push("bleed");      // терн
  if (st === "solid") {
    if (A.form === "spike" && keHp >= 5) out.push("bleed");
    else if (A.form !== "spike" && A.form !== "stream" && keHp >= 10) out.push("stun");
  }
  if (heatHp >= 6) out.push("scorch");
  if ((st === "liquid" || st === "mud") && has("water")) out.push("wet");
  if (coldHp >= 3) out.push("chill");
  if (st === "gas" && A.volTot >= 20 && (A.subs.length > 1 || A.subs[0] !== "air" || A.T > 100)) out.push("choke");
  if ((has("earth") && has("air")) || (st === "flame" && A.T >= 1500)) out.push("blind");
  if (A.v <= SLOW_V) {
    const icy = has("water") && A.T < 0, earthy = has("earth") && (st === "solid" || st === "mud");
    if (A.form === "stream" && (icy || earthy || st === "living")) out.push("rooted");
    if (A.form === "sheet" && st === "living") out.push("rooted");                // ковёр лоз хватает за ноги
    if (A.form === "sheet" && icy && st === "solid") out.push("slick");
    if (A.form === "sheet" && st === "mud") out.push("mire");
  }
  return [...new Set(out)];
}

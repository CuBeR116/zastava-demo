"use strict";
/* Кнопки над постройкой: «Улучшить», «Удалить», что даёт. */

/* Кнопки над постройкой по касанию днём (решено автором 02.12.2026: «нажимаешь на лесопилку — над ней вылезают 2 кнопки,
   улучшить и удалить; рядом с „улучшить“ — сколько стоит и сколько прироста»). У крепости — только «Улучшить»
   (решено автором: «нажимает на крепость — там кнопка „Улучшить“, как и у строений»). Почему нельзя — словами под кнопкой.
   «Удалить» — со второго нажатия: первое спрашивает «Точно?», через 3 с сбрасывается. Касание поля — закрыть. */
let popOf = null, popDel = 0;   // постройка или "keep"; время первого нажатия «Удалить»
const ROMAN = ["", "I", "II", "III", "IV"];
function bUpWhy(b) { const lv = bLv(b), c = bUpCost(b);
  // IV — у ресурсных (META_BLV): крепость III разрешает IV, этер — sim/ether.js
  if (lv >= (META_BLV[b.kind] ? 4 : 3)) return "высший уровень";
  if (lv >= acadCap(b.kind)) return `в Академии открыт ${ROMAN[acadCap(b.kind)]} уровень — выше откроет Главный корпус`;
  if (keepLv < Math.min(3, lv + 1)) return `сначала крепость до ${ROMAN[Math.min(3, lv + 1)]}`;
  if (bRising(b)) return "ещё строится";
  if (!bWorks(b)) return "сначала почините";
  if (!canPay(c)) return "не хватает";
  return null; }
/* Торговля на рынке (06.12.2026): по 10 единиц — продать за медяки или купить. */
function tradeHtml() { const R = [["wood", "дерево"], ["stone", "камень"], ["food", "пшеница"], ["meat", "мясо"], ["beer", "пиво"], ["wine", "вино"], ["herbs", "травы"]];
  return `<div class="pop-b off pop-trade"><b>Торговля · по 10</b>` + R.map(([r, nm]) => { const [sell, buy] = COIN.trade[r];
    return `<span class="pt-row"><img src="${ICON[r]}" alt="${nm}"><button type="button" class="pt-b" data-trade="${r}:s"${getRes(r) < 10 ? " disabled" : ""}>продать +${sell}</button>`
      + `<button type="button" class="pt-b" data-trade="${r}:b"${copper < buy ? " disabled" : ""}>купить −${buy}</button></span>`; }).join("")
    + `<small>медяков ${fmt(copper)}</small></div>`; }
/* Наём (06.12.2026): «− N +» — сколько бойцов держать; нанятые/нужно; плата за наём и жалованье; звание отряда. */
function hireHtml(b) { const S = SUP[b.kind], r = rankOf(b), nx = RANK.xp[r + 1];
  return `<div class="pop-b off pop-hire"><b>Отряд ${b.hired || 0}/${b.want ?? 0}</b><span class="ph-row">`
    + `<button type="button" class="ph-pm" id="pHm" aria-label="меньше">−</button><i>${b.want ?? 0}</i><button type="button" class="ph-pm" id="pHp" aria-label="больше"${(b.want ?? 0) >= S.men ? " disabled" : ""}>+</button>`
    + `</span><small>наём ${hireOf(b)}<img src="${ICON.coin}" alt="медяков"> · жалованье ${wageOf(b)}<img src="${ICON.coin}" alt="медяков">/день · до ${S.men}</small>`
    + (SQUAD_MELEE.has(b.kind) ? `<small>${RANK.ru[r]}${nx ? ` · опыт ${Math.floor(b.xp || 0)}/${nx}` : ""}</small>` : "") + `</div>`; }
function bStats(b, lv) { const s0 = bStats0(b, lv), nd = needOf(b);
  if (b.kind === "store") { normStock();
    // что в нём (05.12.2026)
    return `${s0} · лежит: ${[["wood", "дерева"], ["stone", "камня"], ["food", "пшеницы"], ["meat", "мяса"]].map(([r, w]) => `${fmt(stockOf(b, r))}/${fmt(storeCap(b, r))} ${w}`).join(", ")}`; }
  // ступень дома: мест столько же, налог больше (08.12.2026)
  if (b.kind === "house") return `${fmt(SUP.house.beds)} мест, налог ×${HOUSE.tax[lv - 1]}; в городе ${fmt(run.pop || 0)} из ${fmt(popCap())}`;
  // у района — работники района (в s0)
  if (SUP[b.kind].res && distBig(distOf(b))) return s0;
  return nd ? `${s0} · ${SUP[b.kind].men ? "солдат" : "работников"} ${fmt(b.staff ?? 0)} из ${nd}` : s0; }   // жители — кто занят (05.12.2026)
function bStats0(b, lv) { const S = SUP[b.kind], m = LV.mul[lv - 1], y = 1 + ACAD.yield, R = fmt1(S.range * (1 + 0.15 * (lv - 1)) / CM);
  /* район (08.12.2026): обоз в час — общий на весь район, работники — тоже */
  if (S.res && distBig(distOf(b))) { const d = distOf(b), n = d.bs.filter(o => !o.gone).length, l = distLoad(d, false, { b, lv });
    const pct = s => s && s.area ? Math.round(s.n / s.area * 100) : 0;
    const what = d.g === "saw" ? ` · лес в границе ${pct(distStock(d))} %` : CROPS[d.g] ? ` · ×${fmt1(farmMulOf(n))} к ${n} фермам`
      : d.g === "pasture" ? ` · ×${fmt1(farmMulOf(n))} к ${n} дворам, пастбище ${pct(distStock(d))} %` : d.g === "hunt" ? " · угодья общие: рядом стоящие делят дичь" : "";
    return `${DIST_RU[d.g]} из ${n}: в час днём ${fmt1(l)} ${S.resRu}, ночью ${fmt1(l * NIGHT_K)} — обозами до ${DISTR.cap}${what} · работников ${fmt(distStaff(d))} из ${distNeed(d)}`; }
  // переработка: что берёт со склада и сколько его там
  if (S.from) { const l = loadOf({ ...b, lv });
    // хмель и виноград — скрытый запас у самой переработки (sim/areas.js): сколько его
    if (INNER_RES[S.from]) return `обоз каждый час: днём ${l} ${S.resRu}, ночью ${l * NIGHT_K}; на 1 — ${S.rate} ${RES_GEN[S.from]} с ферм района, без обоза (в запасе ${fmt(b.inp || 0)} из ${INNER.cap})`;
    return `обоз каждый час: днём ${l} ${S.resRu}, ночью ${l * NIGHT_K}; на 1 — ${S.rate} ${RES_GEN[S.from]} со склада (там ${fmt(getRes(S.from))})`; }
  if (S.res) { const l = loadOf({ ...b, lv });
    return `обоз каждый час: днём ${l} ${S.resRu}, ночью ${l * NIGHT_K}${b.kind === "saw" ? ` (лес вокруг ${Math.round(sawDensity(b) * 100)} %)` : S.hunt ? ` (дичь — лес вокруг ${Math.round(gameOf(b) * 100)} %)` : b.kind === "pasture" ? ` (пастбище ${Math.round(grazeOf(b) * 100)} %)` : ""}`; }
  if (b.kind === "camp") return `свет ${fmt1(S.light * (1 + 0.25 * (lv - 1)) / CM)} м: удары по тварям ×${LIGHT_K}; разгоняет тьму на ${fmt1(S.sight * (1 + 0.25 * (lv - 1)) / CM)} м; сигнал гарнизонам; тепло — зимой`;
  // лазарет: с травами на складе — быстрее (08.12.2026)
  if (b.kind === "infirmary") return `лечит бойцов в ${fmt1(S.reach / CM)} м: ${fmt1(S.heal * m * herbK())} здоровья в секунду${herbK() > 1 ? " (с травами)" : ` — с травами ×${String(HERBS.healK).replace(".", ",")}: за ужином берёт ${HERBS.infirmary}`}`;
  // плотницкая: бригада, её сила и где строит (sim/crews.js)
  if (b.kind === "carp") { const c = crewList().find(o => o.id === b);
    return c ? `бригада: ${c.men} из ${WORK.carp} плотников, сила ×${fmt2(c.k)}${c.at ? ` — строит: ${siteRu(c.at)}` : " — свободна"}` : `бригады нет: нужны плотники (${WORK.carp})`; }
  if (b.kind === "canteen") return `готовит мясо: вкусный стол — этер магам на ночь +${Math.round((S.tasty[lv - 1] - 1) * 100)} %`;
  if (b.kind === "archer" && towerOf(b)) return `${S.men} лучников на башне: стрела ${Math.round(S.arrow * m)} раз в ${fmt1(S.every / m)} с, ${fmt1(S.range * (1 + 0.15 * (lv - 1)) * towerReachK(towerOf(b)) / CM)} м`;
  if (b.kind === "archer") return `${S.men} лучников: стрела ${Math.round(S.arrow * m)} раз в ${fmt1(S.every / m)} с, ${R} м; бойцы ${Math.round(S.manHp * LV.hp[lv - 1])}`;
  if (b.kind === "spear") return `${S.men} копейщиков: удар ${Math.round(S.blow * m)} раз в ${fmt1(S.every / m)} с, ${R} м, загонной ×${S.bigK}, сбивают с хода; бойцы ${Math.round(S.manHp * LV.hp[lv - 1])}`;
  if (b.kind === "shield") return `${S.men} щитоносцев держат тварей в ${fmt1(S.hold / CM)} м; броня ×${S.armor}; бойцы ${Math.round(S.manHp * LV.hp[lv - 1])}`;
  if (S.el) return { fire: `огненный шар раз в ${fmt1(S.every / m)} с, ${R} м`, ice: `замедляет тварей в ${R} м раз в ${fmt1(S.every / m)} с`, earth: `каменный шип ×${fmt1(m)} раз в ${fmt1(S.every / m)} с, ${R} м`, air: `отбрасывает тварей на ${fmt1(S.push * m / CM)} м в ${R} м` }[S.el];
  if (b.kind === "outpost") return `зона стройки ${fmt1(SUP.outpost.zone * [1, 1.25, 1.5][lv - 1] / CM)} м`;
  if (S.store) return `запас +${Math.round(CAP_STORE.wood * m)} дерева, +${Math.round(CAP_STORE.stone * m)} камня, +${Math.round(CAP_STORE.food * m)} пшеницы, +${Math.round(CAP_STORE.meat * m)} мяса`;
  if (b.kind === "tar") return `синий огонь ${fmt1(S.tarR / CM)} м на ${fmt1(S.burn * m)} с`;
  if (b.kind === "market") { const n = BLDS.filter(h => h.kind === "house" && !h.gone && coverOf(h, "market")).length;
    return `дома в круге ${fmt1(civR(b) / CM)} м платят налог ×${fmt1(1 + COIN.market.k)} (сейчас домов ${n}); переселенцев +${COIN.market.settlers} в час`; }
  if (b.kind === "bank") { const n = bankHouses(b); return `дома в круге ${fmt1(civR(b) / CM)} м: налог +${Math.round(Math.min(COIN.bank.max, COIN.bank.per * n) * 100)} % (домов ${n}, по +${Math.round(COIN.bank.per * 100)} % за дом, до +${Math.round(COIN.bank.max * 100)} %)`; }
  // таверна: открыта, пока есть трактирщик и пиво на вечер; с вином — налог района (08.12.2026)
  if (b.kind === "tavern") return `${tavernOpen(b) ? "открыта" : `<b class="bad">закрыта — ${staffed(b) ? `нет пива (нужно ${COIN.tavern.beer} на вечер)` : "нет трактирщика"}</b>`}: наём в круге ${fmt1(civR(b) / CM)} м ×${COIN.tavern.hireK}; переселенцев +${COIN.tavern.settlers} в час; за ужином берёт ${COIN.tavern.beer} пива`
    + `; с вином (${COIN.tavern.wine} за ужином) — налог домов района +${Math.round(COIN.tavern.wineTax * 100)} %${tavernWine(b) ? "" : " — вина нет"}`;
  if (b.kind === "bakery") return `жители едят пшеницы ×${fmt1(breadK())} (пекарен с работниками: ${BLDS.filter(o => o.kind === "bakery" && staffed(o)).length})`;
  // мастерские (08.12.2026): что плавят и из чего, сколько сырья на складе; доспех — пока есть материал
  // углежог: уголь и смола из дерева (без доспеха — это у кузницы и кожевни)
  if (S.make && S.make.by) { const M = S.make, [r0, q0] = Object.entries(M.in)[0];
    return `${RES_RU[M.out].toLowerCase()} ${Math.round(M.load * m)} и ${Object.keys(M.by).map(r => `${RES_RU[r].toLowerCase()} ${Math.round(M.by[r] * M.load * m)}`).join(", ")} в час из ${q0} ${RES_GEN[r0]} (на складе ${fmt(getRes(r0))})${staffed(b) ? getRes(r0) < q0 ? " — <b class=\"bad\">нет дерева</b>" : "" : " — <b class=\"bad\">нет работника</b>"}, на месте, без обоза`; }
  if (S.make) { const M = S.make, ins = Object.keys(M.in).map(r => `${M.in[r]} ${RES_GEN[r]} (на складе ${fmt(getRes(r))})`).join(" и "), gear = M.out, kk = gear === "iron" ? COIN.smithy.armorK : GEAR.leatherK;
    return `${RES_RU[gear].toLowerCase()}: ${Math.round(M.load * m)} в час из ${ins}${staffed(b) ? Object.keys(M.in).some(r => getRes(r) < M.in[r]) ? ` — <b class="bad">нет ${Object.keys(M.in).filter(r => getRes(r) < M.in[r]).map(r => RES_GEN[r]).join(" и ")}${M.in.coal && getRes("coal") < M.in.coal ? ": уголь жжёт углежог у лесопилки" : ""}</b>` : "" : " — <b class=\"bad\">нет работников</b>"}; отряды в круге ${fmt1(civR(b) / CM)} м и в районе: урон по ним ×${String(kk).replace(".", ",")}, пока есть ${RES_RU[gear].toLowerCase()} (на складе ${fmt(getRes(gear))}; за ужином — ${GEAR.day} на отряд)`; }
  if (b.kind === "drill") return `отряды в круге ${fmt1(civR(b) / CM)} м копят опыт днём; ${COIN.drill.upkeep} медяков за день${b.unpaid ? " — <b class=\"bad\">не оплачен</b>" : ""}`;
  if (b.kind === "shrine") return `ночью этер магам +${fmt1(S.regen * m * 100)} % в секунду`;
  if (b.kind === "trophy") return `трофеи с тварей в круге ${fmt1(S.reach / CM)} м ×${fmt1(m)}; собрано ${fmt(Math.floor((b.tro || 0) + 1e-6))}`;
  if (b.kind === "tower") return `болт раз в ${fmt1(S.every / m)} с, дальность ${R} м`;
  if (b.kind === "wtower") return `лучников ${towerMen(b)} из ${S.seats} · дальность ×${fmt1(SUP.wtower.reachK + 0.1 * (lv - 1))}`;
  if (b.kind === "house") return `${fmt1(S.beds)} мест, налог ×${HOUSE.tax[lv - 1]}`;
  return `удар ${Math.round(S.blow * m)}, дальность ${R} м`; }
function gainOf(b, lv) { const S = SUP[b.kind], a = LV.mul[lv - 1], z = LV.mul[lv], y = 1 + ACAD.yield;   // прирост: было → станет
  if (S.res && distOf(b)) return `в час ${fmt1(distLoad(distOf(b), false, { b, lv }))} → ${fmt1(distLoad(distOf(b), false, { b, lv: lv + 1 }))} ${S.resRu}`;
  if (S.res) return `обоз ${loadOf({ ...b, lv })} → ${loadOf({ ...b, lv: lv + 1 })} ${S.resRu}`;   // у лесопилки — с густотой леса
  if (b.kind === "camp") return `свет ${fmt1(S.light * (1 + 0.25 * (lv - 1)) / CM)} → ${fmt1(S.light * (1 + 0.25 * lv) / CM)} м`;
  if (b.kind === "infirmary") return `лечение ${fmt1(S.heal * a)} → ${fmt1(S.heal * z)} в с`;
  if (b.kind === "canteen") return `вкусный стол +${Math.round((S.tasty[lv - 1] - 1) * 100)} → +${Math.round((S.tasty[lv] - 1) * 100)} %`;
  if (S.men && b.kind !== "tower" && b.kind !== "hut") return `сила ×${fmt1(a)} → ×${fmt1(z)}, бойцы ${Math.round(S.manHp * LV.hp[lv - 1])} → ${Math.round(S.manHp * LV.hp[lv])}`;
  if (S.store) return `запас +${Math.round(CAP_STORE.wood * a)} → +${Math.round(CAP_STORE.wood * z)} дерева`;
  if (b.kind === "tar") return `огонь ${fmt1(S.burn * a)} → ${fmt1(S.burn * z)} с`;
  if (b.kind === "shrine") return `этер ${fmt1(S.regen * a * 100)} → ${fmt1(S.regen * z * 100)} % в с`;
  if (b.kind === "trophy") return `трофеи ×${fmt1(a)} → ×${fmt1(z)}`;
  if (b.kind === "outpost") { const r = [1, 1.25, 1.5];
    return `зона ${fmt1(SUP.outpost.zone * r[lv - 1] / CM)} → ${fmt1(SUP.outpost.zone * r[lv] / CM)} м`; }
  if (["market", "bank", "tavern", "smithy", "drill", "tannery"].includes(b.kind)) { const r = [1, 1.25, 1.5];   // городские — круг охвата
    return `круг ${fmt1(S.reach * r[lv - 1] / CM)} → ${fmt1(S.reach * r[lv] / CM)} м`; }
  // плотницкая — сила бригады (sim/crews.js, CREW.carpLv)
  if (b.kind === "carp") return `бригада ×${fmt2(CREW.carpLv[lv - 1])} → ×${fmt2(CREW.carpLv[lv])}`;
  if (b.kind === "bakery") return `экономия зерна ${Math.round(breadCut({ ...b, lv }) * 100)} → ${Math.round(breadCut({ ...b, lv: lv + 1 }) * 100)} %`;
  if (b.kind === "tower") return `выстрел раз в ${fmt1(S.every / a)} → ${fmt1(S.every / z)} с`;
  // дом — ступень: налог с жильца значком (автор 08.12.2026: «не количество людей, а больше налогов»)
  if (b.kind === "house") return `<img src="${ICON.coin}" alt="налог с жильца">×${HOUSE.tax[lv - 1]} → ×${HOUSE.tax[lv]}`;
  if (b.kind === "wtower") return `дальность ×${fmt1(S.reachK + 0.1 * (lv - 1))} → ×${fmt1(S.reachK + 0.1 * lv)}`;
  return `удар ${Math.round(S.blow * a)} → ${Math.round(S.blow * z)}`; }
// цена значками: дерево — всегда, остальное — если есть в цене; чего не хватает — красным
const chips = c => [...("wood" in c ? ["wood"] : []), ...Object.keys(c).filter(r => r !== "wood" && c[r])].map(r => `<span class="n-cost${getRes(r) < (c[r] || 0) ? " lack" : ""}"><img src="${ICON[r]}" alt="${(RES_RU[r] || r).toLowerCase()}">${c[r] || 0}</span>`).join("");
let popT = 0;
/* ночью — только у зданий с отрядом и только наём (автор 08.12.2026: «почему ночью солдаты не нанимаются?» — окно ночью не
   открывалось вовсе, «+» было не нажать; добор павших шёл сам). Стройка, снос, улучшение — днём. */
const nightHire = b => phase === "night" && b && b !== "keep" && !!SUP[b.kind].men;
function openInfo(b) { if (phase !== "day" && !nightHire(b)) return; const p = $("pop"), again = popOf !== (b || "keep"); popOf = b || "keep"; popDel = 0; renderPop();
  clearTimeout(popT);
  p.classList.remove("out");
  if (again) { p.classList.remove("on", "in"); void p.offsetWidth; }   // другая постройка — меню вырастает заново
  p.classList.add("on", "in");
  popPos();
  popT = setTimeout(() => p.classList.remove("in"), 450); }   // перерисовка после нажатия — без повторного въезда кнопок
function closeInfo() { const p = $("pop"); if (!popOf) return; popOf = null; clearTimeout(popT);
  if (!p.classList.contains("on")) return;
  p.classList.remove("in");
  p.classList.add("out");
  popT = setTimeout(() => p.classList.remove("on", "out"), 150); }
function vTop(M) { if (M.top === undefined) { M.top = 0;
    for (let i = 0; i < M.grid.v.length; i++) if (M.grid.v[i]) M.top = Math.max(M.top, (i / (M.W * M.D)) | 0); }
  return (M.top + 1) * VOXS; }
const popV = new THREE.Vector3();
function popPos() { if (!popOf) return; const r = canvas.getBoundingClientRect(), sr = $("stage").getBoundingClientRect(), p = $("pop");
  if (popOf === "keep") popV.set(CX + 0.5, KEEP.h + 10, CZ + 0.5); else popV.set(popOf.x0 + popOf.size / 2, vTop(voxOf(popOf)) + 1, popOf.z0 + popOf.size / 2);
  popV.project(cam); const w = p.offsetWidth / 2 + 6;
  p.style.left = clamp(r.left - sr.left + (popV.x + 1) / 2 * r.width, w, sr.width - w) + "px";
  p.style.top = clamp(r.top - sr.top + (1 - popV.y) / 2 * r.height, p.offsetHeight + 6, sr.height - 6) + "px"; }
/* На I уровне у вышки и караульни вместо «Улучшить» — выбор вида (SPEC): кнопка на вид — что делает, цена; почему нельзя — снизу */
function specWhy(b, k) { const c = specCost(k), w = bUpWhy(b);
  // вид гарнизона открывает Арена Академии (sim/meta.js, metaSpecOk)
  if (!metaSpecOk(k)) return `откроет Арена Академии, уровень ${metaSpecAt(k)}`;
  if (w && w !== "не хватает") return w;
  return canPay(c) ? null : "не хватает"; }
function specHtml(b) { return `<div class="pop-t pop-y">II уровень — выберите вид</div>` + SPEC[b.kind].map(k => { const why = specWhy(b, k);
  return `<button type="button" class="pop-b" data-spec="${k}"${why ? " disabled" : ""}><b>${SPEC_RU[k]}</b>${chips(specCost(k))}<span class="gain">${bStats({ ...b, kind: k }, 2)}</span>${why ? `<small>${why[0].toUpperCase() + why.slice(1)}</small>` : ""}</button>`; }).join(""); }
/* «Улучшить» коротко (автор 04.12.2026: «просто стоимость и прирост зелёными цифрами»): у добычи — сколько прибавит за сутки
   (день и ночь, обоз × часы) со значком ресурса; у остальных — «было → станет». Нельзя из-за крепости — значками:
   башня с её уровнем → башня с нужным («иконка главной крепости 1, а нужна 2») */
function upGain(b, lv) { const S = SUP[b.kind]; if (!S.res) return gainOf(b, lv);
  // прибавка — всему району (у лесопилки — от густоты леса по границе района)
  const D = distOf(b), d = (D ? distLoad(D, false, { b, lv: lv + 1 }) - distLoad(D, false, { b, lv }) : loadOf({ ...b, lv: lv + 1 }) - loadOf({ ...b, lv })) * (DAY_H + NIGHT_H * NIGHT_K);
  return `<b>+${fmt(Math.round(d))}</b><img src="${ICON[S.res]}" alt="${RES_RU[S.res]}"> в сутки`; }
const whyHtml = (b, why) => b !== "keep" && keepLv < Math.min(3, bLv(b) + 1) && /^сначала крепость/.test(why)
  ? `<span class="need" title="${why}"><i><img src="./ui/r_tower.webp" alt="крепость">${ROMAN[keepLv]}</i>→<i class="ok"><img src="./ui/r_tower.webp" alt="нужна">${ROMAN[Math.min(3, bLv(b) + 1)]}</i></span>`
  : `<small>${why[0].toUpperCase() + why.slice(1)}</small>`;
function renderPop() { if (!popOf) return;
  if (phase === "night") { if (!nightHire(popOf)) { closeInfo(); return; } const b = popOf;
    $("pop").innerHTML = `<div class="pop-t">${SUP[b.kind].ru} · ${ROMAN[bLv(b)]}</div>` + hireHtml(b);
    if ($("pHm")) $("pHm").onclick = () => { b.want = Math.max(0, b.want - 1); if (b.hired > b.want) b.hired = b.want; staffAll(); updateHud(); renderPop(); popPos(); };
    if ($("pHp")) $("pHp").onclick = () => { if (b.want >= SUP[b.kind].men) return; b.want++; staffAll(); updateHud();
      if (b.hired < b.want) hint(copper < hireOf(b) ? `Нанять не на что: нужно ${hireOf(b)} медяков.` : "Свободных жителей нет — нанять некого.");
      else { SND.play("man_respawn"); UI.floatAt(b.x0 + b.size / 2, b.z0 + b.size / 2, `−${hireOf(b)} медяков`, 0); }
      renderPop(); popPos(); };
    return; }
  let title, cost = null, gain = "", why = null, del = null, fix = null, fixWhy = null;
  if (popOf === "keep") { const c = KEEP_UP[keepLv]; title = `Крепость · ${ROMAN[keepLv]}`;
    if (c) { cost = c;
      gain = `прочность ${fmt(keepMax())} → ${fmt(KEEP.hp * LV.keepHp[keepLv])}, постройки до ${ROMAN[keepLv + 1]}`;
      why = wood < c.wood || stone < c.stone ? "не хватает" : null; } }
  else { const b = popOf, S = SUP[b.kind], lv = bLv(b), w = wearOf(b);
    title = `${S.ru} · ${ROMAN[lv]}${w > 0.005 ? ` · износ ${Math.round(w * 100)} %` : ""}`;
    if (lv < 3) { cost = bUpCost(b); gain = upGain(b, lv); why = bUpWhy(b); }
    if (w > 0.005) { fix = repairCost(b); fixWhy = wood < fix.wood || stone < fix.stone ? "Не хватает" : null; }
    del = refundOf(b); }
  const confirm = popDel && performance.now() - popDel < 3000;
  // IV — этер взятых источников (sim/ether.js): значок и сколько осталось
  const yl = (popOf !== "keep" ? popYield(popOf) : "") + (popOf !== "keep" && bLv(popOf) >= 4 && META_BLV[popOf.kind] ? ` · <img src="${ICON.vial}" alt="этер источников" title="этер взятых источников" style="width:16px;height:16px;vertical-align:-3px">${fmt(etherPool())}` : "");
  const spec = popOf !== "keep" && bLv(popOf) === 1 && SPEC[popOf.kind];
  $("pop").innerHTML = `<div class="pop-t">${title}</div>${yl ? `<div class="pop-t pop-y">${yl}</div>` : ""}`
    // у ресурсных — значок следующего уровня: облик меняется (08.12.2026)
    + (spec ? specHtml(popOf) : cost ? `<button type="button" class="pop-b" id="pUp"${why ? " disabled" : ""}>${popOf !== "keep" && META_BLV[popOf.kind] ? `<img class="pop-lv" src="./ui/l_${popOf.kind}${bLv(popOf) + 1}.webp" alt="${ROMAN[bLv(popOf) + 1]}">` : ""}<b>Улучшить</b>${chips(cost)}<span class="gain">${gain}</span>${why ? whyHtml(popOf, why) : ""}</button>`
      : `<div class="pop-b off"><b>Высший уровень</b></div>`)
    + (popOf !== "keep" && CROPS[popOf.kind] ? cropHtml(popOf) : "")
    + (popOf !== "keep" && popOf.kind === "wtower" ? towerHtml(popOf) : "")
    + (popOf !== "keep" ? copyHtml(popOf) : "")
    + (popOf !== "keep" && popOf.kind === "market" ? tradeHtml() : "")   // торговля (06.12.2026)
    + (popOf !== "keep" && SUP[popOf.kind].men ? hireHtml(popOf) : "")   // наём за медяки (06.12.2026, sim/coins.js)
    + (fix ? `<button type="button" class="pop-b" id="pFix"${fixWhy ? " disabled" : ""}><b>Починить</b>${chips(fix)}${fixWhy ? `<small>${fixWhy}</small>` : ""}</button>` : "")
    + (popOf !== "keep" && SQUAD_MELEE.has(popOf.kind) ? `<button type="button" class="pop-b" id="pFlag" style="touch-action:none"><b>${popOf.flag ? "Перенести флаг" : "Флаг"}</b><small style="color:#5a4020">${popOf.flag ? "тяните на поле — отряд соберётся там" : "тяните на поле — отряд соберётся там; без флага гуляет у здания"}</small></button>`
      // отряд в поле (./zastava-squads.js)
      + (popOf.flag ? `<button type="button" class="pop-b del" id="pUnflag"><b>Убрать флаг</b><small>отряд снова гуляет у здания</small></button>` : "") : "")
    // ночная смена: держать открытой выгодно (решено автором 03.12.2026)
    + (popOf !== "keep" && SUP[popOf.kind].res ? `<button type="button" class="pop-b del" id="pShut"><b>${popOf.closed ? "Работать ночью" : "Закрыть на ночь"}</b></button>` : "")
    + (del ? `<button type="button" class="pop-b del" id="pDel"><b>${confirm ? "Точно снести?" : "Снести"}</b><span class="rf">+${del.wood}<img src="${ICON.wood}" alt="дерево">${del.stone ? ` +${del.stone}<img src="${ICON.stone}" alt="камень">` : ""}</span></button>` : "");
  $("pop").querySelectorAll("[data-trade]").forEach(el => { el.onclick = () => { const [r, how] = el.dataset.trade.split(":");
    hint(tradeRes(r, how === "b")); SND.play("res_" + (r === "food" ? "food" : r)); updateHud(); renderPop(); popPos(); }; });
  if ($("pHm")) $("pHm").onclick = () => { const b = popOf; b.want = Math.max(0, b.want - 1); if (b.hired > b.want) b.hired = b.want; staffAll(); updateHud(); renderPop(); popPos(); };
  if ($("pHp")) $("pHp").onclick = () => { const b = popOf, S = SUP[b.kind]; if (b.want >= S.men) return;
    b.want++; staffAll(); updateHud();
    if (b.hired < b.want) hint(copper < hireOf(b) ? `Нанять не на что: нужно ${hireOf(b)} медяков.` : "Свободных жителей нет — нанять некого: постройте дом.");
    else { SND.play("man_respawn"); UI.floatAt(b.x0 + b.size / 2, b.z0 + b.size / 2, `−${hireOf(b)} медяков`, 0); }
    renderPop(); popPos(); };
  $("pop").querySelectorAll("[data-setcrop]").forEach(el => { el.onclick = () => setCrop(popOf, el.dataset.setcrop); });
  if ($("pShut")) $("pShut").onclick = () => { const b = popOf;
    b.closed = !b.closed;
    SND.play(b.closed ? "shut_close" : "shut_open");
    computeFlow(false);
    updateHud();
    hint(`${SUP[b.kind].ru}: ${b.closed ? "закрыта на ночь — днём работает, ночью обозов нет и тварей не тянет" : `ночью работает — обозы вдвое, но тянет тварей`}.`);
    renderPop();
    popPos(); };
  if (cost && !why && !spec) $("pUp").onclick = () => upgradeInfo();
  if ($("pCopy") && !$("pCopy").disabled) copyBind($("pCopy"), popOf);
  if ($("pPost")) $("pPost").onclick = () => { const t = popOf; if (towerYard(t)) { towerFree(t); hint("Лучники спустились во двор."); } else hint(towerPost(t)); SND.play("upgrade"); renderPop(); popPos(); };
  if ($("pFlag")) $("pFlag").onpointerdown = e => { const b = popOf; e.preventDefault(); closeInfo(); SQ.startFlag(b, e); };
  if ($("pUnflag")) $("pUnflag").onclick = () => { const b = popOf;
    SQ.clearFlag(b);
    SND.play("flag_pull");
    hint(`${SUP[b.kind].ru}: флаг убран — отряд гуляет у здания.`);
    renderPop();
    popPos(); };
  if (spec) $("pop").querySelectorAll("[data-spec]").forEach(el => { if (!el.disabled) el.onclick = () => upgradeInfo(el.dataset.spec); });
  if (fix && !fixWhy) $("pFix").onclick = () => { const b = popOf, st = {};
    repairBuilding(b, st);
    computeFlow(false);
    food();
    renderTools();
    updateHud();
    hint(`${SUP[b.kind].ru} починена.`);
    renderPop();
    popPos(); };
  if (del) $("pDel").onclick = () => { if (!popDel || performance.now() - popDel > 3000) { popDel = performance.now();
      SND.play("del_ask");
      renderPop();
      popPos();
      setTimeout(() => { if (popOf && popDel && performance.now() - popDel >= 3000) { popDel = 0; renderPop(); popPos(); } }, 3100); return; }
    deleteInfo(); }; }
/* «Построить копию» (автор 08.12.2026): такая же постройка, I уровня — касание кладёт её в руку (коснитесь поля), тянуть
   с кнопки — сразу на поле, как плитку из листа стройки (ui/drag.js: pend → dragStart). У гарнизона II–III уровня копия —
   его основа (караульня, вышка): вид выбирают на II уровне. */
/* башня на стене: поднять лучников ближайшего двора или снять их (значки: двор лучников и стрелка) */
function towerHtml(t) { const y = towerYard(t), free = BLDS.some(o => o.kind === "archer" && !o.gone && !towerOf(o));
  return `<button type="button" class="pop-b" id="pPost"${!y && !free ? " disabled" : ""}><b>${y ? "Снять лучников" : "Поднять лучников"}</b>`
    + `<span class="gain"><img src="${ICON.b_archer || ICON.people}" alt="лучники">${y ? `${towerMen(t)} ↓` : "↑"}</span>${!y && !free ? "<small>Нет свободного стрелкового двора</small>" : ""}</button>`; }
const copyKind = b => Object.keys(SPEC).find(k => SPEC[k].includes(b.kind)) || b.kind;
function copyHtml(b) { const k = copyKind(b); if (!TOOLS[k] || !SUP[k]) return ""; const S = SUP[k], poor = wood < S.wood || stone < S.stone;
  return `<button type="button" class="pop-b" id="pCopy" style="touch-action:none"${poor ? " disabled" : ""}><b>Построить копию</b>${chips({ wood: S.wood, stone: S.stone })}${poor ? "<small>Не хватает</small>" : ""}</button>`; }
function copyBind(el, b) { const k = copyKind(b);
  // held — тянуть в любую сторону, и вниз тоже (окно над постройкой; в листе стройки вниз — «передумали»)
  el.onpointerdown = e => { pend = { k, x: e.clientX, y: e.clientY, id: e.pointerId, held: true, card: el };
    // потянули — окно постройки закрывается, постройка едет за пальцем
    const mv = () => { if (drag) { closeInfo(); removeEventListener("pointermove", mv); } };
    addEventListener("pointermove", mv); addEventListener("pointerup", () => removeEventListener("pointermove", mv), { once: true }); };
  el.onclick = () => { closeInfo(); setTool(k); SND.play("lift"); hint(`<b>${SUP[k].ru}</b> — в руке: коснитесь поля.`); }; }
/* Культура фермы — в её окне (автор 08.12.2026: «выбирает, какие ресурсы там выращивать»; смена потом — ПРЕДЛОЖЕНО):
   три кружка — пшеница, хмель, виноград; сменили — ферма SOW_H часов сеет и урожая не даёт, потом возит новое.
   Вид постройки меняется (CROPS): большая ферма — только из ферм одной культуры. */
function cropHtml(b) { return `<div class="pop-b off pop-crop">` + Object.keys(CROPS).map(k => `<button type="button" class="pc-b" data-setcrop="${k}" aria-pressed="${k === b.kind}" title="${CROP_RU[k]}" aria-label="культура: ${CROP_RU[k]}"><img src="${ICON[CROPS[k]]}" alt=""></button>`).join("")
  + (b.sow > 0 ? `<small title="сеют новую культуру: урожай — через ${b.sow} ч">⏳ ${b.sow} ч</small>` : "") + `</div>`; }
function setCrop(b, k) { if (!CROPS[k] || b.kind === k) return;
  b.kind = k; b.sow = SOW_H; b.acc = 0; b.idle = false; b.offT = 0;
  food(); SND.play("upgrade");
  hint(`<b>${SUP[k].ru}</b>: сеют ${CROP_RU[k]} — урожай через ${SOW_H} ч.`);
  renderTools(); updateHud(); renderPop(); popPos(); }
function upgradeInfo(spec) {
  if (spec && popOf !== "keep") { const b = popOf, c = specCost(spec), o = bHp(b), was = SUP[b.kind].ru; payRes(c);
    b.kind = spec; b.lv = 2; b.gmax = 0; gInit(b); b.cd = 0; b.aim = undefined; const k = bHp(b) / o;   // бойцы нового вида — полным составом
    const v = VOXB.get(b);
    if (v) { scene.remove(v.grp); v.grp.traverse(q => { if (q.geometry) q.geometry.dispose(); }); VOXB.delete(b); }   // модель — нового вида
    for (const cc of b.cells) if (PALHP[cc] > 0) { PALHP[cc] *= k; wallChanged(cc); } palDirty = true; computeFlow(false); food();
    SND.play("spec_" + spec);
    hint(`${was} → <b>${SUP[spec].ru}</b> (II): ${bStats(b, 2)}.`);
    renderTools();
    updateHud();
    renderPop();
    popPos();
    return; }
  /* прочность — сразу под новый уровень (автор 10.12.2026: «улучшил крепость, и теперь у него не максимальное здоровье»):
     раньше полной она становилась только утром, а до утра оставалась прежняя */
  if (popOf === "keep") { const c = KEEP_UP[keepLv], was = keepMax(); wood -= c.wood; stone -= c.stone; keepLv++; keepHP = Math.min(keepMax(), (keepHP ?? was) + keepMax() - was);
    SND.play("keep_up");
    hint(`Крепость улучшена до ${ROMAN[keepLv]}: прочность ${fmt(keepMax())}, постройки — до ${ROMAN[keepLv]} уровня.`); }
  else bUpgrade(popOf);
  renderTools(); updateHud(); renderPop(); popPos(); }
/* постройка — на уровень выше: плата, прочность клеток в рост; зовут окно постройки и лист района (ui/district.js) */
function bUpgrade(b) { const c = bUpCost(b), o = bHp(b);
  payRes(c);
  b.lv = bLv(b) + 1;
  const k = bHp(b) / o;
  if (b.kind === "outpost") zoneDirty = true;
  gInit(b);
  for (const cc of b.cells) if (PALHP[cc] > 0) { PALHP[cc] *= k; wallChanged(cc); } palDirty = true; computeFlow(false); food();
  SND.play("upgrade"); hint(b.kind === "house" ? `Дом — ступень ${ROMAN[b.lv]}: ${bStats(b, b.lv)}.` : `${SUP[b.kind].ru} улучшена до ${ROMAN[b.lv]}: ${bStats(b, b.lv)}.`); }
function deleteInfo() { const b = popOf, S = SUP[b.kind], st = { got: 0, gotS: 0 }; closeInfo(); eraseBuilding(b, st);
  if (terrainDirty) { buildTerrain(run.seed); terrainDirty = false; }
  computeFlow(false);
  computeBig();
  computeShadows(LIGHT.L);
  food();
  renderTools();
  updateHud();
  hint(`${S.ru} снесена: дерево +${st.got}${st.gotS ? `, камень +${st.gotS}` : ""}. Дерева ${wood}, камня ${stone}.`); }
const keepAt = (cx, cy) => { const g = groundAt(cx, cy); return !!g && inKeep(Math.floor(g[0]), Math.floor(g[1])); };

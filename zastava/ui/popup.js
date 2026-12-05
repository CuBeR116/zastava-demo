"use strict";
/* Кнопки над постройкой: «Улучшить», «Удалить», что даёт. */

/* Кнопки над постройкой по касанию днём (решено автором 02.12.2026: «нажимаешь на лесопилку — над ней вылезают 2 кнопки,
   улучшить и удалить; рядом с „улучшить“ — сколько стоит и сколько прироста»). У крепости — только «Улучшить»
   (решено автором: «нажимает на крепость — там кнопка „Улучшить“, как и у строений»). Почему нельзя — словами под кнопкой.
   «Удалить» — со второго нажатия: первое спрашивает «Точно?», через 3 с сбрасывается. Касание поля — закрыть. */
let popOf = null, popDel = 0;   // постройка или "keep"; время первого нажатия «Удалить»
const ROMAN = ["", "I", "II", "III"];
function bUpWhy(b) { const lv = bLv(b), c = bUpCost(b);
  if (lv >= 3) return "высший уровень";
  if (lv >= ACAD.cap) return `в Академии открыто до ${ROMAN[ACAD.cap]}`;
  if (lv >= keepLv) return `сначала крепость до ${ROMAN[lv + 1]}`;
  if (!bWorks(b)) return "сначала почините";
  if (wood < c.wood || stone < c.stone) return "не хватает";
  return null; }
/* Торговля на рынке (06.12.2026): по 10 единиц — продать за медяки или купить. */
function tradeHtml() { const R = [["wood", "дерево"], ["stone", "камень"], ["food", "пшеница"], ["meat", "мясо"]];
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
  if (b.kind === "house") return `${fmt(SUP.house.beds * LV.mul[lv - 1])} мест; в городе ${fmt(run.pop || 0)} из ${fmt(popCap())}`;
  return nd ? `${s0} · ${SUP[b.kind].men ? "солдат" : "работников"} ${fmt(b.staff ?? 0)} из ${nd}` : s0; }   // жители — кто занят (05.12.2026)
function bStats0(b, lv) { const S = SUP[b.kind], m = LV.mul[lv - 1], y = 1 + ACAD.yield, R = fmt1(S.range * (1 + 0.15 * (lv - 1)) / CM);
  if (S.res) { const l = loadOf({ ...b, lv });
    return `обоз каждый час: днём ${l} ${S.resRu}, ночью ${l * NIGHT_K}${b.kind === "saw" ? ` (лес вокруг ${Math.round(sawDensity(b) * 100)} %)` : S.hunt ? ` (дичь — лес вокруг ${Math.round(gameOf(b) * 100)} %)` : b.kind === "pasture" ? ` (пастбище ${Math.round(grazeOf(b) * 100)} %)` : ""}`; }
  if (b.kind === "camp") return `свет ${fmt1(S.light * (1 + 0.25 * (lv - 1)) / CM)} м: удары по тварям ×${LIGHT_K}; разгоняет тьму на ${fmt1(S.sight * (1 + 0.25 * (lv - 1)) / CM)} м; сигнал гарнизонам; тепло — зимой`;
  if (b.kind === "infirmary") return `лечит бойцов в ${fmt1(S.reach / CM)} м: ${fmt1(S.heal * m)} здоровья в секунду`;
  if (b.kind === "canteen") return `готовит мясо: вкусный стол — этер магам на ночь +${Math.round((S.tasty[lv - 1] - 1) * 100)} %`;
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
  if (b.kind === "tavern") return `наём в круге ${fmt1(civR(b) / CM)} м ×${COIN.tavern.hireK}; переселенцев +${COIN.tavern.settlers} в час`;
  if (b.kind === "bakery") return `жители едят пшеницы ×${fmt1(breadK())} (пекарен с работниками: ${BLDS.filter(o => o.kind === "bakery" && staffed(o)).length})`;
  if (b.kind === "smithy") return `гарнизоны в круге ${fmt1(civR(b) / CM)} м: урон по ним ×${COIN.smithy.armorK}${staffed(b) ? "" : " — <b class=\"bad\">нет кузнецов</b>"}`;
  if (b.kind === "drill") return `отряды в круге ${fmt1(civR(b) / CM)} м копят опыт днём; ${COIN.drill.upkeep} медяков за день${b.unpaid ? " — <b class=\"bad\">не оплачен</b>" : ""}`;
  if (b.kind === "shrine") return `ночью этер магам +${fmt1(S.regen * m * 100)} % в секунду`;
  if (b.kind === "trophy") return `трофеи с тварей в круге ${fmt1(S.reach / CM)} м ×${fmt1(m)}; собрано ${fmt(Math.floor((b.tro || 0) + 1e-6))}`;
  if (b.kind === "tower") return `болт раз в ${fmt1(S.every / m)} с, дальность ${R} м`;
  return `удар ${Math.round(S.blow * m)}, дальность ${R} м`; }
function gainOf(b, lv) { const S = SUP[b.kind], a = LV.mul[lv - 1], z = LV.mul[lv], y = 1 + ACAD.yield;   // прирост: было → станет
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
  if (["market", "bank", "tavern", "smithy", "drill"].includes(b.kind)) { const r = [1, 1.25, 1.5];   // городские — круг охвата
    return `круг ${fmt1(S.reach * r[lv - 1] / CM)} → ${fmt1(S.reach * r[lv] / CM)} м`; }
  if (b.kind === "bakery") return `экономия зерна ${Math.round(breadCut({ ...b, lv }) * 100)} → ${Math.round(breadCut({ ...b, lv: lv + 1 }) * 100)} %`;
  if (b.kind === "tower") return `выстрел раз в ${fmt1(S.every / a)} → ${fmt1(S.every / z)} с`;
  return `удар ${Math.round(S.blow * a)} → ${Math.round(S.blow * z)}`; }
const chips = c => `<span class="n-cost"><img src="${ICON.wood}" alt="дерево">${c.wood}</span>${c.stone ? `<span class="n-cost"><img src="${ICON.stone}" alt="камень">${c.stone}</span>` : ""}`;
let popT = 0;
function openInfo(b) { if (phase !== "day") return; const p = $("pop"), again = popOf !== (b || "keep"); popOf = b || "keep"; popDel = 0; renderPop();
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
  if (popOf === "keep") popV.set(CX + 0.5, KEEP.h + 10, CZ + 0.5); else popV.set(popOf.x0 + popOf.size / 2, vTop(VOXM[popOf.kind]) + 1, popOf.z0 + popOf.size / 2);
  popV.project(cam); const w = p.offsetWidth / 2 + 6;
  p.style.left = clamp(r.left - sr.left + (popV.x + 1) / 2 * r.width, w, sr.width - w) + "px";
  p.style.top = clamp(r.top - sr.top + (1 - popV.y) / 2 * r.height, p.offsetHeight + 6, sr.height - 6) + "px"; }
/* На I уровне у вышки и караульни вместо «Улучшить» — выбор вида (SPEC): кнопка на вид — что делает, цена; почему нельзя — снизу */
function specWhy(b, k) { const c = specCost(k), w = bUpWhy(b);
  if (w && w !== "не хватает") return w;
  return wood < c.wood || stone < c.stone ? "не хватает" : null; }
function specHtml(b) { return `<div class="pop-t pop-y">II уровень — выберите вид</div>` + SPEC[b.kind].map(k => { const why = specWhy(b, k);
  return `<button type="button" class="pop-b" data-spec="${k}"${why ? " disabled" : ""}><b>${SPEC_RU[k]}</b>${chips(specCost(k))}<span class="gain">${bStats({ ...b, kind: k }, 2)}</span>${why ? `<small>${why[0].toUpperCase() + why.slice(1)}</small>` : ""}</button>`; }).join(""); }
/* «Улучшить» коротко (автор 04.12.2026: «просто стоимость и прирост зелёными цифрами»): у добычи — сколько прибавит за сутки
   (день и ночь, обоз × часы) со значком ресурса; у остальных — «было → станет». Нельзя из-за крепости — значками:
   башня с её уровнем → башня с нужным («иконка главной крепости 1, а нужна 2») */
function upGain(b, lv) { const S = SUP[b.kind]; if (!S.res) return gainOf(b, lv);
  const d = (loadOf({ ...b, lv: lv + 1 }) - loadOf({ ...b, lv })) * (DAY_H + NIGHT_H * NIGHT_K);
  return `<b>+${fmt(Math.round(d))}</b><img src="${ICON[S.res]}" alt="${RES_RU[S.res]}"> в сутки`; }
const whyHtml = (b, why) => b !== "keep" && bLv(b) >= keepLv && /^сначала крепость/.test(why)
  ? `<span class="need" title="${why}"><i><img src="./ui/r_tower.webp" alt="крепость">${ROMAN[keepLv]}</i>→<i class="ok"><img src="./ui/r_tower.webp" alt="нужна">${ROMAN[bLv(b) + 1]}</i></span>`
  : `<small>${why[0].toUpperCase() + why.slice(1)}</small>`;
function renderPop() { if (!popOf) return; let title, cost = null, gain = "", why = null, del = null, fix = null, fixWhy = null;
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
  const yl = popOf !== "keep" ? popYield(popOf) : "";
  const spec = popOf !== "keep" && bLv(popOf) === 1 && SPEC[popOf.kind];
  $("pop").innerHTML = `<div class="pop-t">${title}</div>${yl ? `<div class="pop-t pop-y">${yl}</div>` : ""}`
    + (spec ? specHtml(popOf) : cost ? `<button type="button" class="pop-b" id="pUp"${why ? " disabled" : ""}><b>Улучшить</b>${chips(cost)}<span class="gain">${gain}</span>${why ? whyHtml(popOf, why) : ""}</button>`
      : `<div class="pop-b off"><b>Высший уровень</b></div>`)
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
  if ($("pShut")) $("pShut").onclick = () => { const b = popOf;
    b.closed = !b.closed;
    SND.play(b.closed ? "shut_close" : "shut_open");
    computeFlow(false);
    updateHud();
    hint(`${SUP[b.kind].ru}: ${b.closed ? "закрыта на ночь — днём работает, ночью обозов нет и тварей не тянет" : `ночью работает — обозы вдвое, но тянет тварей`}.`);
    renderPop();
    popPos(); };
  if (cost && !why && !spec) $("pUp").onclick = () => upgradeInfo();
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
function upgradeInfo(spec) {
  if (spec && popOf !== "keep") { const b = popOf, c = specCost(spec), o = bHp(b), was = SUP[b.kind].ru; wood -= c.wood; stone -= c.stone;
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
  if (popOf === "keep") { const c = KEEP_UP[keepLv]; wood -= c.wood; stone -= c.stone; keepLv++;
    SND.play("keep_up");
    hint(`Крепость улучшена до ${ROMAN[keepLv]}: прочность ${fmt(keepMax())}, постройки — до ${ROMAN[Math.min(keepLv, ACAD.cap)]} уровня.`); }
  else { const b = popOf, c = bUpCost(b), o = bHp(b);
    wood -= c.wood;
    stone -= c.stone;
    b.lv = bLv(b) + 1;
    const k = bHp(b) / o;
    if (b.kind === "outpost") zoneDirty = true;
    gInit(b);
    for (const cc of b.cells) if (PALHP[cc] > 0) { PALHP[cc] *= k; wallChanged(cc); } palDirty = true; computeFlow(false); food();
    SND.play("upgrade"); hint(`${SUP[b.kind].ru} улучшена до ${ROMAN[b.lv]}: ${bStats(b, b.lv)}.`); }
  renderTools(); updateHud(); renderPop(); popPos(); }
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

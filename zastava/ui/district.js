"use strict";
/* Лист жилого района: что в нём есть и что ещё можно добавить. */

/* Автор 08.12.2026: «касание района — лист: что в районе есть и что ещё можно добавить (только то, что у игрока открыто);
   выбрал — ставишь внутри границы района». Касание пустой земли в границе жилого района днём пустой рукой (act в
   sim/mages.js) — этот лист в нижнем окне стройки. Плитку тянут на поле, как в листе стройки (ui/drag.js: .b-card[data-t]),
   или касаются — постройка в руку; ставится только внутри границы района (spotOf, distPlace).
   Минимум текста (автор 08.12.2026: «вместо полотна текста — иконками»): что есть — значок и число, слова — в подсказке. */
function cityOpen(k) { return !!TOOLS[k] && !!SUP[k]; }
function openCity(x, z) { if (phase !== "day") return false; const d = cityAt(x, z); if (!d || !distBig(d)) return false;
  SND.play("tools_open"); $("build").classList.add("on"); renderCity(d); return true; }
/* значок и число; tip — словами для подсказки и чтения с экрана */
const cityStat = (icons, val, tip) => `<span class="cty-st" title="${tip}" aria-label="${tip}">${icons.map(i => `<img src="${i}" alt="">`).join("")}<b>${val}</b></span>`;
const bIcon = k => ICON["b_" + k] || ICON[TOOLS[k].art];
// гарнизоны караульни: сама караульня и её виды II уровня
const GARRISON = new Set(["hut", ...SPEC.hut]);
/* военный район: отряды (здания и бойцы), кузница — урон по гарнизонам, полигон — опыт в час, лазарет — лечение */
function milStats(d) { const bs = d.bs.filter(b => !b.gone), gs = bs.filter(b => GARRISON.has(b.kind)), men = gs.reduce((a, b) => a + menOf(b), 0);
  const out = [cityStat([bIcon("hut")], gs.length, `отрядов: ${gs.length}`), cityStat(["./ui/r_guard.webp"], men, `бойцов: ${men}`)];
  /* доспех отрядов (08.12.2026): железо из кузницы — ×0,8, кожа из кожевни — ×0,9; материала нет — значком с красным «0» */
  { const sm = bs.some(b => b.kind === "smithy" && staffed(b)), tn = bs.some(b => b.kind === "tannery" && staffed(b));
    if (sm && getRes("iron") >= GEAR.day) out.push(cityStat([ICON.iron, "./ui/r_guard.webp"], `×${fmt1(COIN.smithy.armorK)}`, `железный доспех: урон по отрядам района ×${fmt1(COIN.smithy.armorK)}; за ужином — ${GEAR.day} железа на отряд`));
    else if (tn && getRes("leather") >= GEAR.day) out.push(cityStat([ICON.leather, "./ui/r_guard.webp"], `×${fmt1(GEAR.leatherK)}`, `кожаный доспех: урон по отрядам района ×${fmt1(GEAR.leatherK)}; за ужином — ${GEAR.day} кожи на отряд`));
    else if (sm || tn) out.push(`<span class="cty-st cty-off" title="доспеха нет: ${sm ? "нет железа — нужны руда и уголь" : "нет кожи — нужны шкуры"}" aria-label="доспеха нет"><img src="${sm ? ICON.iron : ICON.leather}" alt=""><img src="./ui/r_guard.webp" alt=""><b>0</b></span>`); }
  if (bs.some(b => b.kind === "drill" && bWorks(b) && !b.unpaid)) out.push(cityStat([bIcon("drill")], "+1/ч", "полигон: отряды района копят опыт днём, +1 в час"));
  const inf = bs.filter(b => b.kind === "infirmary" && bWorks(b));
  if (inf.length) { const h = Math.max(...inf.map(b => SUP.infirmary.heal * lvMul(b))) * herbK(); out.push(cityStat([bIcon("infirmary")], `+${fmt1(h)}/с`, `лазарет: лечит бойцов района, +${fmt1(h)} здоровья в секунду`)); }
  return out.join(""); }
function cityStats(d) { if (d.g === "mil") return milStats(d); const bs = d.bs.filter(b => !b.gone), houses = bs.filter(b => b.kind === "house" && bWorks(b));
  const beds = Math.round(houses.reduce((a, b) => a + bedsOf(b), 0)), out = [cityStat([bIcon("house")], houses.length, `домов: ${houses.length}`), cityStat([ICON.people], fmt(beds), `мест для жителей: ${fmt(beds)}`)];
  // налог района за сутки (ступени домов, рынок, банк — sim/coins.js)
  { const sp = taxSplit(), tax = Math.round(houses.reduce((a, b) => a + (sp.by.get(b) || [0, 0])[1], 0));
    out.push(cityStat([ICON.coin], `+${fmt(tax)}`, `налог района за сутки: +${fmt(tax)} медяков`)); }
  const bk = bs.filter(b => b.kind === "bank" && bWorks(b));
  if (bs.some(b => b.kind === "market" && bWorks(b))) out.push(cityStat([bIcon("market"), ICON.coin], `×${fmt1(1 + COIN.market.k)}`, `рынок: налог ×${fmt1(1 + COIN.market.k)} со всех домов района`));
  if (bk.length) { const p = Math.round(Math.max(...bk.map(o => Math.min(COIN.bank.max, COIN.bank.per * bankHouses(o)))) * 100);
    out.push(cityStat([bIcon("bank"), ICON.coin], `+${p} %`, `банк: налог +${p} %`)); }
  /* таверна (08.12.2026): открыта, пока есть пиво и трактирщик, — переселенцы; с вином — налог района; закрыта — значком пива «0» */
  { const tv = bs.filter(b => b.kind === "tavern" && bWorks(b));
    if (tv.some(tavernOpen)) out.push(cityStat([bIcon("tavern"), ICON.people], `+${COIN.tavern.settlers}/ч`, `таверна открыта: переселенцев +${COIN.tavern.settlers} в час, наём дешевле; за ужином берёт ${COIN.tavern.beer} пива`));
    else if (tv.length) out.push(`<span class="cty-st cty-off" title="таверна закрыта: ${tv.some(staffed) ? `нет пива — нужно ${COIN.tavern.beer} на вечер` : "нет трактирщика — нужен житель"}" aria-label="таверна закрыта"><img src="${bIcon("tavern")}" alt=""><img src="${tv.some(staffed) ? ICON.beer : ICON.people}" alt=""><b>0</b></span>`);
    if (tv.some(tavernWine)) out.push(cityStat([bIcon("tavern"), ICON.wine], `+${Math.round(COIN.tavern.wineTax * 100)} %`, `таверна с вином: налог домов района +${Math.round(COIN.tavern.wineTax * 100)} %; за ужином берёт ${COIN.tavern.wine} вина`)); }
  if (bs.some(b => b.kind === "bakery" && staffed(b))) out.push(cityStat([bIcon("bakery"), ICON.food], `×${fmt1(breadK())}`, `пекарня: жители едят пшеницы ×${fmt1(breadK())}`));
  return out.join(""); }
/* Ступени домов в листе района (автор 08.12.2026: «Улучшение дома дает не количество людей, а больше налогов»; в жилом районе
   улучшение — через окно района, значками): сколько домов каждой ступени — значок дома, ступень и число; кнопка — следующий
   дом (самой низкой ступени) на ступень выше: стрелка «I → II», налог с жильца «×1 → ×2», цена. Почему нельзя — значками
   крепости (whyHtml) или словом в подсказке. */
function tiersHtml(d) { const hs = d.bs.filter(b => b.kind === "house" && !b.gone && bWorks(b)); if (!hs.length) return "";
  const cnt = [1, 2, 3].map(t => hs.filter(b => bLv(b) === t).length), h = houseNext(d);
  // кому сегодня не хватает пива или вина — платит ступенью ниже: число красным
  const dry = [1, 2, 3].map(t => hs.filter(b => bLv(b) === t && houseEff(b) < t).length);
  const row = cnt.map((n, i) => n ? `<span class="cty-st cty-tier${dry[i] ? " cty-off" : ""}" title="домов ${ROMAN[i + 1]} ступени: ${n}; налог с жильца ×${HOUSE.tax[i]}${i ? `; за ужином пьёт ${i === 1 ? "1 пиво" : "1 пиво и 1 вино"}` : ""}${dry[i] ? ` — ${dry[i]} не хватает: платят ступенью ниже` : ""}" aria-label="домов ${ROMAN[i + 1]} ступени: ${n}"><img src="${bIcon("house")}" alt=""><i>${ROMAN[i + 1]}</i><b>${n}</b></span>` : "").join("");
  if (!h) return `<div class="cty-tiers">${row}</div>`;
  const lv = bLv(h), c = bUpCost(h), why = bUpWhy(h);
  return `<div class="cty-tiers">${row}<button type="button" class="cty-up" id="cUp"${why ? " disabled" : ""} title="Улучшить дом до ${ROMAN[lv + 1]} ступени: налог с жильца ×${HOUSE.tax[lv - 1]} → ×${HOUSE.tax[lv]}${why ? " — " + why : ""}" aria-label="Улучшить дом до ${ROMAN[lv + 1]} ступени${why ? ": " + why : ""}">`
    + `<img src="${bIcon("house")}" alt=""><b>${ROMAN[lv]}→${ROMAN[lv + 1]}</b><span class="gain"><img src="${ICON.coin}" alt="налог с жильца">×${HOUSE.tax[lv - 1]}→×${HOUSE.tax[lv]}</span>${chips(c)}`
    + `${why && why !== "не хватает" ? whyHtml(h, why) : ""}</button></div>`; }
// военный район — те же лист и правила; плитки — караульня, полигон, кузница, лазарет (виды караульни — улучшением)
function renderCity(d) { const bs = d.bs.filter(b => !b.gone), cnt = k => bs.filter(b => k === "hut" ? GARRISON.has(b.kind) : b.kind === k).length;
  const add = (d.g === "mil" ? MIL_KINDS : CITY_KINDS).filter(cityOpen);
  $("build").innerHTML = `<div class="b-grip" aria-hidden="true"></div><header class="b-head"><b class="cty-title">${DIST_RU[d.g]}</b>`
    + `<button type="button" class="n-x" id="bClose" aria-label="Закрыть">✕</button></header><div class="b-body">`
    + `<div class="cty-stats">${cityStats(d)}</div>`
    + (d.g === "city" ? tiersHtml(d) : "")
    + `<div class="b-grid">` + add.map(k => { const t = TOOLS[k], pr = t.price(), poor = pr.some(([r, v]) => typeof v === "number" && v > have(r));
      return `<button type="button" class="b-card${poor ? " poor" : ""}" data-t="${k}" data-city="1" aria-label="${t.ru}"><img src="${ICON[t.art]}" alt="">${cnt(k) ? `<span class="b-n">×${cnt(k)}</span>` : ""}<b>${t.ru}</b><span class="b-pr">${costHtml(pr)}</span></button>`; }).join("")
    + `</div></div>`;
  $("bClose").onclick = closeBuild;
  // улучшить дом района: самый низкой ступени; лист остаётся открытым — можно жать подряд
  if ($("cUp") && !$("cUp").disabled) $("cUp").onclick = () => { const h = houseNext(d); if (!h || bUpWhy(h)) return;
    bUpgrade(h); UI.floatAt(bCx(h), bCz(h), `${ROMAN[bLv(h)]} <img src="${ICON.coin}" alt="налог">×${HOUSE.tax[bLv(h) - 1]}`, 0);
    renderTools(); updateHud(); renderCity(d); };
  $("build").querySelectorAll("[data-city]").forEach(c => { const k = c.dataset.t;
    // до ui/drag.js (он слушает лист): взятая отсюда постройка — только в границу этого района
    c.onpointerdown = () => { distPlace = { b: bs[0], kind: k }; };
    /* касание — описание, как в листе стройки; строят — только перетаскиванием на поле (автор 10.12.2026: «когда нажимаешь на
       район и выбираешь здание, при клике выходит описание здания. А строить, как раньше, только при перетаскивании») */
    c.onclick = e => { e.stopPropagation(); distPlace = { b: bs[0], kind: k }; openAbout(k, c); }; }); }

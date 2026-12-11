"use strict";
/* Инструменты: кнопки, меню высоты и толщины, подсказки, отряды. */

/* Плитки дня — сетка 4 × 2, как в макете: стены и снос, снабжение, стража. */
const TOOLS = {
  // цена клетки — выбранный материал (WALL_TIER, ui/wall-pick.js) и высота
  wall: { ru: "Стена", art: "palisade", price: () => { const tr = Math.max(WALL_TIER, WALL_LV ? 2 : 1), tc = tierCost(0, tr), st = tc.stone + RAISE_STONE.slice(1, WALL_LV + 1).reduce((a, b) => a + b, 0);
    return [["wood", tc.wood], ...(st ? [["stone", st]] : []), ...(tc.iron ? [["iron", tc.iron]] : [])]; }, about: "Ведите пальцем — встанет частокол, в лесу — с просекой: полбревна дерева за клетку (0,2 м). Толщина — кружок «×1/×2/×3» у кнопки «Стена». Проход для обозов — «Ворота». Высота — кружок над ним: обычная, 3, 5, 8, 10 м — сразу камень, уступами, толщина нарастает сама." },
  gate: { ru: "Ворота", art: "gate", price: () => [["wood", GATEP.wood]], about: "Ведите по стене или по земле — встанут ворота: обозы проходят, твари — нет. Прочнее частокола." },
  // до выбранной ступени: от одной последней ступени до всех от частокола
  up: { ru: "Улучшить", art: "stonewall", price: () => { if (!UP_TO) return [["stone", "1–2,5"]]; const lo = TIERS[UP_TO].stone, hi = tierCost(1, UP_TO).stone; return [["stone", lo === hi ? fmt1(hi) : `${fmt1(lo)}–${fmt1(hi)}`], ...(TIERS[UP_TO].iron ? [["iron", fmt1(TIERS[UP_TO].iron)]] : [])]; }, about: "Ведите по стене — уровень выше: грубый камень 1, тёсаный 1,5, окованная 2,5 камня и 0,2 железа за клетку (0,2 м). Разрушенную постройку — чинит за дерево." },
  raise: { ru: "Выше", art: "stonewall", price: () => [["stone", "0,5–1"]], about: "Ведите по толстой каменной стене — выше на уровень: 3, 5, 8, 10 м снаружи, внутрь — уступами. Камня за клетку: 0,5, 0,5, 1, 1. Выше — толще: стена сама нарастает внутрь до четверти высоты (10 м — 2,6 м толщиной), новые слои — за камень, как стена. Чем выше стена, тем больше тел твари положат в кучу, чтобы перелезть." },
  erase: { ru: "Снести", art: "pick", price: () => [], about: "Ведите по стенам и постройкам — снесёт; дерево и камень вернутся по уцелевшему." },
  saw: { art: "saw", about: "Касанием у леса. Обоз каждый час: днём 14 — доходят все; ночью 10, вдвое больше — под ордой. Груз — от густоты леса в её круге: редкий — 1 дерево, обычный — 2, чаща — до 4; лес вырубают — груз падает. Ночью тянет тварей, если к ней есть путь без стен; можно закрыть на ночь." },
  quarry: { art: "quarry", about: "Касанием у скал. Обоз каждый час: днём 14 по 3 камня — доходят все; ночью 10 по 6 — под ордой. Ночью тянет тварей, если к ней есть путь без стен; можно закрыть на ночь." },
  wtower: { art: "watch", about: "Касанием на каменной стене (грубый камень и выше): встанет в линию стены. Своих бойцов нет — в окне башни поднимите лучников стрелкового двора: с высоты стреляют дальше, твари их не ранят, пока башня цела." },
  tower: { art: "watch", about: "Касанием на открытой земле. Арбалетчик: болт раз в 1,5 с в 12 м, пробивает ряд. Ест 1 еды. На II уровне — маг огня, льда, земли или ветра." },
  hut: { art: "hut", about: "Касанием на открытой земле. Трое бойцов: три удара в секунду в 8 м. Ест 3 еды. На II уровне — щитоносцы, копейщики или лучники." },
  spear: { art: "shieldi", about: "Пять копейщиков бьют ближнюю тварь в 4,4 м, загонную — втрое и первой, и сбивают с хода. Ест 3 еды." },
  market: { art: "store", about: "Касанием на открытой земле рядом с домами. Дома в круге 9 м платят налог в полтора раза больше; пока рынок цел, переселенцев приходит на одного в час больше, а всё, что не влезло на склады, продаётся здесь за медяки." },
  bank: { art: "store", about: "Касанием на открытой земле рядом с домами. Дома в круге 11 м платят больше налога: +6 % за каждый дом в круге, до +60 %." },
  tavern: { art: "store", about: "Касанием на открытой земле. Нужны трактирщик и пиво: за ужином берёт 2 пива со склада. Пока пиво есть — наём в казармах в круге 10 м на треть дешевле и переселенцев на одного в час больше. Есть ещё и вино (2 за ужином) — дома района платят налога на четверть больше. Без пива закрыта." },
  bakery: { art: "fork", about: "Касанием на открытой земле. Двое работников пекут хлеб: жители сыты дольше и едят на четверть меньше пшеницы (две пекарни — вдвое меньше)." },
  // плотницкая (09.12.2026): бригада строителей, sim/crews.js
  carp: { art: "hammer", about: "Касанием на открытой земле, в жилом районе. Четверо плотников — бригада строителей: стройка и перенос идут вдвое быстрее, чем одной бригадой крепости, и сразу на двух местах. Две бригады на одном здании — ×1,8, три — ×2,5. Без бригады стройка ждёт в очереди — над ней молоток и номер." },
  smithy: { art: "hut", about: "Касанием на открытой земле у казарм. Двое кузнецов плавят железо: 2 руды и 1 уголь со склада — 1 железо в час. Пока железо есть, отряды в круге 9 м и в своём районе носят железный доспех — урон по ним на пятую часть меньше; за ужином отряд берёт 1 железо." },
  drill: { art: "hut", about: "Касанием на открытой земле у казарм. Отряды, чья казарма в круге 8 м, днём каждый час копят опыт: с 8 ч — ветераны, с 24 ч — закалённые (крепче и бьют сильнее). 6 медяков за день." },
  shrine: { art: "shard", about: "Касанием на открытой земле. Ночью возвращает магам этер — 0,15 % предела в секунду; поток виден голубыми искрами к крепости." },
  house: { art: "house", about: "Касанием на открытой земле. 5 мест для жителей: днём каждый час приходит переселенец, пока есть места и пшеница. Улучшение — ступень выше: мест столько же, налог с жильцов ×2 и ×3. Жители работают в лесопилке, каменоломне, на ферме, у охотника, на скотном дворе и в столовой и идут в солдаты. Едят пшеницу. Ночью спят по домам — разбили дом, гибнут его жильцы." },
  camp: { art: "camp", about: "Касанием на открытой земле. Разгоняет тьму; в круге света 8 м твари получают удары ×1,25; твари вошли в свет — сигнал, гарнизоны рядом 10 с бьют чаще. Тепло — зимой." },
  archer: { art: "bow", about: "Касанием на открытой земле. Четыре лучника: стрела 12 раз в 1,2 с, по цели на лучника, 14 м. Ест 2 еды." },
  shield: { art: "shieldi", about: "Касанием у ворот или пролома. Пять щитоносцев держат тварей в 1,6 м — живая стена; бьют слабо, броня. Ест 3 еды." },
  fire: { art: "elfire", about: "Касанием на открытой земле. Маг огня: огненный шар раз в 2,5 с, 12 м, поджигает траву. Ест 2 еды." },
  ice: { art: "elice", about: "Касанием на открытой земле. Маг льда: замедляет всех тварей в 9 м, раз в 1,5 с. Ест 2 еды." },
  earth: { art: "elearth", about: "Касанием на открытой земле. Маг земли: каменный шип раз в 2 с, 14 м, пробивает ряд. Ест 2 еды." },
  air: { art: "elair", about: "Касанием на открытой земле. Маг ветра: отбрасывает тварей в 6 м на 1,6 м, раз в 2,5 с. Ест 2 еды." },
  infirmary: { art: "leaf", about: "Касанием на открытой земле. Лечит бойцов гарнизонов в 12 м, пока держат оборону. Ест 1 еды. С травами на складе лечит в полтора раза быстрее; за ужином берёт 2 травы." },
  pasture: { art: "farm", about: "Касанием на свободной земле. Обоз мяса каждый час — от пастбища вокруг (без леса, скал и построек). Мясо к каждой еде всем магам (готовят в столовой) — вкусный стол. Тянет тварей." },
  trophy: { art: "skull", about: "Касанием на открытой земле. Трофеи с тварей, убитых в круге 12 м: мелкая — понемногу, загонная — клык. Трофеи — плата Академии. Тянет тварей." },
  canteen: { art: "fork", about: "Касанием на открытой земле. Здесь готовят мясо: без столовой его не едят. Мясо к каждой еде всем магам — вкусный стол, этер на ночь +10 % (II — +15, III — +20). Запах кухни тянет тварей." },
  hunt: { art: "hunt", about: "Касанием у леса. Обоз дичи (мясо) каждый час — от леса вокруг. Мясо к каждой еде всем магам (готовят в столовой) — вкусный стол, этер +10 % на ночь. Охотники рядом делят угодья — дичи не прибавится." },
  tar: { art: "fire", about: "Касанием на открытой земле. Ночью коснитесь ямы — синий огонь в круге 3 м на 8 с, жжёт тварей сильнее обычного. Одна вспышка за ночь, утром смолу зальют. Смолу для кругов варит углежог." },
  store: { art: "store", about: "Касанием на открытой земле. Предел запаса +300 дерева и +200 камня. Тянет тварей; разобьют — его доля запаса пропадёт: держите за стенами." },
  outpost: { art: "tower", about: "Ставится там, где его круг хотя бы краем касается зоны стройки. Раздвигает зону стройки кругом 9 м; где круг касается края зоны — сливается с ней." },
  farm: { art: "farm", about: "Касанием на открытой земле. Обоз пшеницы каждый час, если к ней есть путь обоза: ею едят маги и гарнизоны три раза в день. Тянет тварей — обнесите стеной." },
  // культуры и цепочки (08.12.2026): значки — заглушки сырья и товара, до своих рисунков построек
  hops: { art: "hops", about: "Ферма с хмелем: каждый час хмель уходит в пивоварню своего района — без обоза и склада; нет пивоварни рядом — ферма стоит. Тянет тварей — обнесите стеной." },
  vine: { art: "grape", about: "Ферма с виноградом: каждый час виноград уходит в винодельню своего района — без обоза и склада; нет винодельни рядом — ферма стоит. Тянет тварей — обнесите стеной." },
  herb: { art: "herbs", about: "Ферма с травами: обоз трав каждый час. Травы берёт лазарет — лечит бойцов в полтора раза быстрее; ночью героини принимают их и возвращают этер; лишнее продают на рынке. Тянет тварей — обнесите стеной." },
  mine: { art: "ore", about: "Касанием у скал. Трое рудокопов: обоз руды каждый час, пока в его круге есть скала, — руда кончается, новый рудник ставят у других скал. Руду с углём кузница плавит в железо. Ночью тянет тварей, если к нему есть путь без стен." },
  coaler: { art: "coal", about: "Только у лесопилки. Углежог жжёт дерево: 4 дерева со склада — 1 уголь и 1 смола в час, прямо на склад, без обоза. Уголь нужен кузнице и кругам, зимой — топить дома (1 уголь греет как 5 дерева), смола — кругам." },
  tannery: { art: "leather", about: "Касанием на открытой земле у казарм. Двое кожевников делают кожу из шкур: 2 шкуры — 1 кожа в час. Шкуры приходят с мясом от охотника и скотного двора. Отряды района носят кожаный доспех — урон по ним на десятую меньше; за ужином отряд берёт 1 кожу." },
  brewery: { art: "beer", about: "Касанием на открытой земле. Только в районе фермы хмеля. Двое пивоваров варят пиво из хмеля своего района: 2 хмеля — 1 пиво, обоз пива каждый час. Пиво пьют дома II ступени и таверна; на нём улучшают дома; лишнее продают на рынке." },
  winery: { art: "wine", about: "Касанием на открытой земле. Только в районе виноградника. Трое виноделов давят вино из винограда своего района: 2 винограда — 1 вино, обоз вина каждый час. Вино пьют дома III ступени и таверна; на нём улучшают дома; лишнее продают на рынке." } };
for (const k of Object.keys(SUP)) Object.assign(TOOLS[k], { ru: SUP[k].ru, price: () => [["wood", SUP[k].wood], ...(SUP[k].stone ? [["stone", SUP[k].stone]] : [])] });
// виды гарнизона — не стройкой, а улучшением (SPEC)
// порядок прежних инструментов (новые постройки цепочек — только в листе стройки)
const TOOL_ORDER = ["wall", "gate", "up", "raise", "erase", "house", "market", "bank", "tavern", "bakery", "carp", "drill", "smithy", "outpost", "camp", "shrine", "store", "hunt", "pasture", "canteen", "trophy", "infirmary", "tar", "saw", "quarry", "tower", "hut", "farm"];
const have = r => getRes(r);
const costHtml = (pr, small) => pr.map(([r, v]) => `<span class="n-cost${typeof v === "number" && v > have(r) ? " lack" : ""}"><img src="${ICON[r]}" alt="${(RES_RU[r] || r).toLowerCase()}">${typeof v === "number" ? fmt1(v) : v}</span>`).join("");
let paused = false, lastTool = "wall";
function setTool(t) { tool = t; if (t) { lastTool = t; dayCast = false; } renderTools(); }
/* Угол поля днём (решено автором 03.12.2026): кнопки «камера» нет — пустая рука двигает поле одним пальцем. Над молотом — только
   «Стена» (остальное строят перетаскиванием из листа — видно, сколько даст): касание — взять, ещё касание — положить. Пока что-то
   в руке или постройку тащат — молот становится ✕: касание — положить; отпустить над ним тащимую постройку — отменить стройку
   (или перенос). */
function renderFab() { const f = $("fab");
  /* полигон кругов: ночью — только мастерская своего круга */
  if (phase !== "day") { f.innerHTML = POLIGON && phase === "night" ? `<button type="button" class="fab-forma" id="fForma" aria-label="Мастерская: свой круг"><img src="./ui/forma/fab_krug.webp" alt=""><small>круг</small></button>` : "";
    if ($("fForma")) $("fForma").onclick = formaOpen; return; }
  const W = TOOLS.wall, pr = W.price(), carry = !!(drag || grab), busy = carry || !!tool;
  // мастерская своего круга (ui/forma.js) — над «Стеной»
  /* значки «круга» и «в дело» — рисованные, Codex 08.12.2026 (ui/forma/fab_*.webp; оригиналы — Арты/Оборона — значки кнопок круга 2026-12-08) */
  /* «в дело» — круг днём (автор 08.12.2026: «кнопку, чтобы и днём можно было заклинание пустить»; sim/mages.js, dayMagic):
     нажата — слева жетоны кругов из руки, касание поля — удар; что-то взяли в руку — круг убран */
  if (busy) dayCast = false;
  const cast = `<div class="fab-cast">${dayCast ? `<div class="fab-toks" id="fToks"><button type="button" class="n-tok art" data-lv="1" aria-pressed="${dayLevel}" title="Ровно" aria-label="Ровно: засыпать ямы, срезать валы"><img src="./ui/forma/fab_level.webp" alt=""></button>${handToks()}</div>` : ""}<button type="button" class="fab-go" id="fCast" aria-pressed="${dayCast}" aria-label="${dayCast ? "Убрать круг из руки" : "Круг в дело: ударить днём"}"><img src="./ui/forma/fab_go.webp" alt=""><small>в дело</small></button></div>`;
  f.innerHTML = cast + `<button type="button" class="fab-forma" id="fForma" aria-label="Мастерская: свой круг"><img src="./ui/forma/fab_krug.webp" alt=""><small>круг</small></button><div class="fab-wall"><button type="button" class="fab-hi" id="fHigh" aria-label="Высота стены: ${WALL_LV ? HEIGHT_M[WALL_LV] + " м" : "обычная"} — коснитесь, чтобы сменить">${wIcon("h", WALL_LV)}<small>${WALL_LV ? HEIGHT_M[WALL_LV] + " м" : "обычн."}</small></button><div class="fab-pick" id="fPick"></div><button type="button" class="fab-th" id="fThick" aria-label="Толщина стены: ${WALL_W} ${WALL_W === 1 ? "слой" : "слоя"} — коснитесь, чтобы сменить">${wIcon("th", WALL_W)}<small>×${WALL_W}</small></button><button type="button" class="fab-last" id="fLast" aria-pressed="${tool === "wall"}" aria-label="Стена: ${tool === "wall" ? "положить" : "взять — ведите пальцем по полю"}"><img src="${ICON[W.art]}" alt=""><small>${W.ru}</small>${pr.length ? `<span class="fab-cost">${costHtml(pr)}</span>` : ""}</button></div>`
    + (busy ? `<button type="button" class="fab-build fab-x" id="fBuild" aria-label="${carry ? "Отменить: отпустите постройку здесь" : "Положить — пустая рука двигает поле"}">${ICON.cancel ? `<img src="${ICON.cancel}" alt="">` : `<span class="x" aria-hidden="true">✕</span>`}<small>${carry ? "отмена" : "положить"}</small></button>`
      : `<button type="button" class="fab-build" id="fBuild" aria-label="Строить: что построить"><img src="${ICON.hammer}" alt=""><small>строить</small></button>`);
  $("fForma").onclick = formaOpen;
  $("fCast").onclick = () => { dayCast = !dayCast; SND.play(dayCast ? "tools_open" : "put_down"); if (dayCast) { tool = null; dayLevel = true; if (!LIB[run.hand[sel]]) sel = 0; }
    renderTools(); if (dayCast) levelHint(); else hint("В руке пусто — палец двигает поле."); };
  // первый жетон — «Ровно» (по умолчанию, автор 09.12.2026), дальше — круги из руки
  if ($("fToks")) $("fToks").onclick = e => { if (e.target.closest("[data-lv]")) { dayLevel = true; SND.play("token"); renderTools(); levelHint(); return; }
    const b = e.target.closest("[data-i]"); if (!b) return; dayLevel = false; sel = +b.dataset.i; SND.play("token"); renderTools(); spellHint(); };
  $("fLast").onclick = () => { SND.play(tool === "wall" ? "put_down" : "take_wall"); setTool(tool === "wall" ? null : "wall"); };
  pickOpen = null;
  $("fHigh").onclick = e => { e.stopPropagation(); openPick("h"); };
  $("fThick").onclick = e => { e.stopPropagation(); openPick("th"); };
  $("fBuild").onclick = busy ? () => { if (!carry) { setTool(null); hint("В руке пусто — палец двигает поле."); } } : openBuild; }
/* Меню выбора высоты и толщины: ряд влево от кружка; ближний к кружку выезжает первым (--k — номер от кружка). */
function setWallH(h) { WALL_LV = h;
  hint(h ? `<b>Стена ${HEIGHT_M[h]} м</b> — сразу грубый камень, уступами внутрь; толщина ${fmt1(WALL_T(h) / CM)} м: стена сама нарастёт к крепости — оставьте место. За метр длины ~${fmt(CM * WALL_T(h) * (TIERS[2].stone + RAISE_STONE.slice(1, h + 1).reduce((a, b) => a + b, 0)))} камня и ${fmt(CM * WALL_T(h) * TIERS[1].wood)} дерева.`
  : "<b>Стена обычной высоты</b> — частокол; поднять потом — «Выше»."); }
function setWallW(w) { WALL_W = w;
  hint(`<b>Стена в ${WALL_W} ${WALL_W === 1 ? "слой" : "слоя"}</b> — ${fmt1(WALL_W / CM)} м толщиной; дерева ${fmt1(TIERS[1].wood * WALL_W * CM)} за метр.`); }
function openPick(kind) { const el = $("fPick"); if (!el) return; if (pickOpen === kind) { closePick(); return; }
  clearTimeout(pickT); const vals = kind === "h" ? HEIGHT_M.map((_, k) => k) : [1, 2, 3], cur = kind === "h" ? WALL_LV : WALL_W, n = vals.length;
  pickOpen = kind; el.className = "fab-pick " + (kind === "h" ? "hi" : "th"); SND.play("tools_open");
  $("fHigh").classList.toggle("open", kind === "h"); $("fThick").classList.toggle("open", kind === "th");
  el.innerHTML = vals.map((v, j) => `<button type="button" data-v="${v}" style="--k:${n - 1 - j}" aria-pressed="${v === cur}" aria-label="${kind === "h" ? (v ? `Высота ${HEIGHT_M[v]} м` : "Обычная высота") : `Толщина: ${v} ${v === 1 ? "слой" : "слоя"}`}">${wIcon(kind, v)}<small>${kind === "h" ? (v ? HEIGHT_M[v] + " м" : "обычн.") : "×" + v}</small></button>`).join("");
  // выше и толще открытого Главным корпусом Академии — замок (wallCapH, wallCapW — sim/meta.js)
  el.querySelectorAll("button").forEach(b => { const v0 = +b.dataset.v; if (v0 > (kind === "h" ? wallCapH() : wallCapW())) { b.disabled = true; b.classList.add("ac-lock"); b.title = "Главный корпус Академии"; }
    b.onclick = e => { e.stopPropagation(); if (b.disabled) return;
      const v = +b.dataset.v;
      SND.play("thick");
      kind === "h" ? setWallH(v) : setWallW(v);
      closePick(true); }; });
  void el.offsetWidth; el.classList.add("on"); }
function closePick(changed) { const el = $("fPick"); if (!pickOpen || !el) return; pickOpen = null; el.classList.remove("on");
  for (const id of ["fHigh", "fThick"]) $(id) && $(id).classList.remove("open");
  clearTimeout(pickT); pickT = setTimeout(() => { if (changed) renderFab(); else if (!pickOpen && $("fPick")) $("fPick").innerHTML = ""; }, 260); }
// касание мимо — закрыть
document.addEventListener("pointerdown", e => { if (pickOpen && !e.target.closest("#fPick, #fHigh, #fThick")) closePick(); }, true);
/* над ✕ ли палец (с запасом 10 px) — отпустить там тащимую постройку значит отменить */
const overCancel = (x, y) => { const b = $("fBuild");
  if (!b || !b.classList.contains("fab-x")) return false;
  const r = b.getBoundingClientRect();
  return x >= r.left - 10 && x <= r.right + 10 && y >= r.top - 10 && y <= r.bottom + 10; };
const hotCancel = (x, y) => { const b = $("fBuild"); if (b) b.classList.toggle("hot", overCancel(x, y)); };
function hint(h) { $("hint").innerHTML = h; UI.toast(h); }   // подсказка всплывает над полем и гаснет (#hint скрыт, его читает window.zastava.hint)
/* вводная — только первые два дня; отчёт о снабжении — всегда */
function hintDay() { hint(`${vidyDayRu()}${waveOf(run.night) >= 0 ? `<b>Этой ночью — орда:</b> ${fmt(N)} тварей${run.carry ? ` (из них ${fmt(run.carry)} — недобитые прошлых ночей)` : ""}, волна ${waveOf(run.night) + 1} из ${NIGHTS.length}.${strikeRu()} ` : `<b>Орда — через ${toWave(run.night)} ${toWave(run.night) === 1 ? "сутки" : "суток"}${sides.length ? ` с ${sidesRu()}` : ""}${run.carry ? `, с ней — ${fmt(run.carry)} недобитых` : ""}.</b> ${N ? `Этой ночью — ${fmt(N)} тварей: ${[vanN ? "её передовые" : "", run.packs.length ? "стаи из логов" : ""].filter(Boolean).join(" и ")}.${strikeRu()}` : "Этой ночью — тихо."} `}${run.night < 2 && !DEMO ? "Ночью придут оттуда, где красные метки у края. Слева сверху — маги и их дела на день (касание — изменить), часы — внизу посередине. Слева от них — время: день идёт сам (касание — пауза, «×1» — скорость), обозы приходят каждый час, в 20:00 — ночь. Справа — «Стена» и молот: лист стройки, здания тяните на поле. Пустая рука — палец двигает поле." : ""}${run.report ? ` <b>Прошлой ночью:</b> ${run.report}` : ""}`.trim()); }
const levelHint = () => hint("<b>Ровно</b> — коснитесь поля: ямы засыплет, валы срежет.");
function spellHint() { const s = LIB[run.hand[sel]]; if (!s) return; const m = pickMage(s) || mages.reduce((a, b) => (b.kW > a.kW ? b : a));
  if (s.forma) { hint(`<b>${s.name}</b> · ${fmt(s.cost)} Э${s.tar ? ` · ${s.tar}<img src="${ICON.tar}" alt="смолы" class="ic">` : ""} · сбор ${fmt1(castS(s, m))} с (${m.name}) · ${s.chain.map(q => fShort(q) + (q.mot === "wall" ? "" : " · " + F_MOTS[q.mot].sub)).join(" → ") || "не собран"}. Коснитесь поля — верх рисунка от крепости; зажмите — прицел.${phase === "night" ? " Жёлтые огоньки — путь орды." : ""}`); return; }
  hint(`<b>${s.name}</b> · ${fmt(s.cost)} Э · сбор ${fmt1(castS(s, m))} с (${m.name}) · ${s.kind === "area" ? `⌀ ${fmt1(reachM(s) * 2)} м${s.fire ? ", поджигает траву и тварей" : ""}` : `пробивает ряд до ${fmt(s.hp / T_HP)} тварей, сквозь свои стены`}. Коснитесь поля.`); }
function renderSquad() {
  const night = phase !== "day";
  $("squad").style.display = "none";
  $("picked").style.display = "none";   // полосы выбранного больше нет; маги ночью — колонкой слева сверху (./zastava-ui.js, 03.12.2026)
  document.querySelector(".n-bot").style.display = night ? "" : "none";   // днём под полем пусто — поле до низа экрана
  if (!night) return;
  $("squad").innerHTML = [...mages.map(m => `<div class="n-mage" style="border-left:4px solid ${m.col}"><b>${m.name}</b><small></small><div class="n-vial"><img src="${ICON.vial}" alt=""><i><u></u></i></div></div>`),
    `<div class="n-mage" style="border-left:4px solid #8a857c"><b>Страж</b><small></small><div class="n-vial"><img src="${ICON.vial}" alt=""><i><u></u></i></div></div>`].join("");
  updateSquad(); }
function updateSquad() { const cards = $("squad").querySelectorAll(".n-mage");
  [...mages, ward].forEach((m, i) => { const el = cards[i]; if (!el) return;
  el.classList.toggle("cast", !!m.job); el.querySelector("u").style.width = (m.E / m.max * 100).toFixed(1) + "%";
  el.querySelector("small").textContent = m === ward ? `${fmt(m.E)} Э` : m.job ? `сбор ${fmt1(Math.max(0, m.busy))} с` : `${fmt(m.E)} Э`; }); }
function renderPicked() { const t = tool && TOOLS[tool];
  $("picked").innerHTML = t ? `<img src="${ICON[t.art]}" alt=""><div><b>${t.ru}</b>${costHtml(t.price())}<p>${t.about}</p></div><span class="more" aria-hidden="true">›</span>`
    : `<img src="${ICON.hand}" alt=""><div><b>Камера</b><p>Один палец двигает поле; двумя — приблизить и повернуть. «Строить» в углу поля — что построить.</p></div><span class="more" aria-hidden="true">›</span>`; }

/* Демо заставы для телефонов (03.12.2026, автор: «собрать демо: первые ночи и обучение»).
   Включается ?демо в адресе или <html data-demo> (сборка tools/build_zastava_demo.py). В самой заставе от демо — три ночи вместо
   пяти (NIGHTS) и без длинной вводной первых дней; всё остальное — здесь: обучение шагами поверх поля, советы второго и третьего
   дня, экран конца демо. Состояние читается через window.zastava (как проверки из консоли), игру модуль не трогает — только
   подсвечивает кнопки и переписывает итоговую карточку забега. Обучение пройдено — запоминается (localStorage); ?обучение —
   показать снова. Тексты и выбор шагов — моё, автор не смотрел. */

const LS = "zastava-demo-tut";
const ls = (v) => { try { if (v === null) localStorage.removeItem(LS); else if (v !== undefined) localStorage.setItem(LS, v);
    return localStorage.getItem(LS); } catch (e) { return null; } };

const CSS = `
.dm-ring{position:fixed;z-index:39;pointer-events:none;border:2px solid var(--flame,#e8a94a);border-radius:12px;
  box-shadow:0 0 0 3px #0008,0 0 18px 4px #e8a94a88;animation:dmPulse 1.3s ease-in-out infinite;transition:left .15s,top .15s,width .15s,height .15s}
@keyframes dmPulse{50%{box-shadow:0 0 0 3px #0008,0 0 26px 9px #e8a94acc}}
.dm-card{position:fixed;left:50%;translate:-50% 0;z-index:40;width:min(360px,calc(100vw - 20px));box-sizing:border-box;padding:10px 12px 9px;
  color:var(--ink,#24190f);font:15px/1.3 var(--f-ui,"Alegreya Sans",system-ui,sans-serif);border:1px solid #3a2a18;border-radius:4px;
  background:radial-gradient(ellipse at 35% 25%,#e2d2ad,var(--parch,#cdbb94) 60%,#b9a57c);box-shadow:inset 0 0 12px #5a40208c,0 6px 18px #000c;
  animation:dmIn .25s ease-out}
@keyframes dmIn{from{opacity:0;transform:translateY(8px)}}
.dm-card h3{margin:0 0 4px;font:400 21px/1.05 var(--f-display,"Forum",Georgia,serif)}
.dm-card p{margin:0}
.dm-card .dm-row{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-top:8px}
.dm-card .dm-skip{background:none;border:0;padding:6px 0;color:#5a4630;font:13px var(--f-ui,system-ui);text-decoration:underline;cursor:pointer}
.dm-card .dm-n{font-size:12px;color:#6a563c}
.dm-card .dm-go{min-width:96px;min-height:40px;padding:6px 14px;border:1px solid #2a0c08;border-radius:20px;cursor:pointer;
  color:#f3e2c0;font:400 18px/1 var(--f-display,"Forum",serif);background:radial-gradient(circle at 40% 35%,var(--seal-hi,#a8322a),var(--seal,#7a1d16) 70%);
  box-shadow:inset 0 1px 0 #ffffff33,0 2px 4px #0009}
.dm-card .dm-wait{font-size:12.5px;color:#6a3a1c;font-style:italic}
.dm-lock #bClose,.dm-lockd #dClose{visibility:hidden}
.dm-lockd2 #dDone{opacity:.35}
@media (prefers-reduced-motion:reduce){.dm-ring,.dm-card{animation:none}}
.dm-end p.dm-lead{font-size:15px}
`;

/* Шаги. when — где шаг уместен; done — что игрок должен сделать (без него — кнопка); s0 — снимок на начале шага.
   Если шаг стал неуместен (например, ночь началась раньше), берём первый следующий уместный. */
/* цель в «Делах» (04.12.2026 «Дела» — часы: маленькие в карточке → крупные #ddBig → выбор #dpick): открыт выбор — нужная
   строка («с вами ×2» у тренировок), выбрана — «Принять»; открыты крупные часы — жетон нужной части дня; иначе — маленькие
   часы Линеи в карточке */
const bigSlot = (k) => document.querySelector(`#ddBig.on .dd-s.s${k} .dd-t`);
const smallDial = () => document.querySelector('#dela.on .d-card .dd[data-i="0"]') || document.querySelector("#dela.on .d-card .dd");
function delaTarget(k, act, me = true) {
  const pk = document.querySelector("#dpick.on");
  if (pk) { const o = pk.querySelector(act === "rest" || !me ? `.dp-o[data-a="${act}"]` : `.dp-me[data-a="${act}"]`);
    return o && !o.classList.contains("on") ? o : pk.querySelector("#dpOk"); }
  if (document.querySelector("#ddBig.on")) return bigSlot(k) || document.querySelector("#ddBig.on .dd");
  return smallDial() || document.querySelector(".mgl");
}
const day1 = (s) => s.day === 1 && s.phase === "day" && !s.over;
const STEPS = [
  { id: "hello", when: day1, title: "Застава", btn: "Начать", full: true,
    text: "Днём строите и готовитесь, ночью из леса идут твари — с каждой ночью больше, на седьмую — первая орда. Удержите крепость в центре. Демо — первые три орды." },
  { id: "pan", when: day1, wait: "проведите пальцем по полю", btn: "Дальше",
    text: "Пустая рука двигает поле: проведите по нему пальцем. Двумя пальцами — приблизить и повернуть.",
    done: (s, s0) => s.camMove(s0) },
  { id: "threat", when: day1, target: ".thr span", btn: "Понятно",
    /* текст — автора (03.12.2026), сторона и число — из игры: красные метки у края */
    /* 08.12.2026 — рост по ночам: орда — на пятую ночь, этой ночью — её передовые (дополнено мной, автор не смотрел) */
    text: (s) => s.toWave ? `Ваша разведка доложила, что с ${s.sidesRu} через ${s.toWave} ${s.toWave === 1 ? "сутки" : "суток"} прибудет орда численностью около ${s.hordeN} особей. Этой ночью — её передовые: около ${s.perSide}.`
      : `Ваша разведка доложила, что с ${s.sidesRu} прибудет орда численностью около ${s.perSide} особей.` },
  /* сначала лесопилка, потом стена: длинный штрих стены съедает всё стартовое дерево (80), и на лесопилку (20) не хватает */
  /* подсветка по очереди (автор 03.12.2026): молот → вкладка «Снабжение» → плитка «Лесопилка»; лист стройки на этом шаге
     не закрыть (✕, Esc и касание поля глушатся) — уходит он сам, когда лесопилку берут в руку */
  { id: "build", when: day1, wait: "поставьте лесопилку", lockSheet: true,
    target: () => {
      const sheet = document.querySelector("#build.on");
      if (!sheet) { const b = document.querySelector("#fBuild");
        return b && b.classList.contains("fab-x") ? null : b; }   // лесопилка уже в руке — подсвечивать нечего, ставят на поле
      const tab = [...sheet.querySelectorAll(".b-tab")].find((t) => t.textContent.trim() === "Снабжение");
      return tab && tab.getAttribute("aria-selected") !== "true" ? tab : sheet.querySelector('[data-t="saw"]');
    },
    text: "Подготовьтесь к обороне. Первым делом снабдите крепость древесиной. Зажмите лесопилку и поставьте её рядом с лесом.",
    done: (s) => s.blds.some((b) => b.kind === "saw") },
  { id: "wall", when: day1, target: "#fLast", wait: "ведите пальцем — встанет стена",
    // текст автора (03.12.2026)
    text: "Теперь подумайте о защите. Постройте небольшую стену вокруг лесопилки. Стену можно снести через меню строительства.",
    done: (s, s0) => s.logs >= s0.logs + 10 },
  /* постройку можно двигать, сносить и закрывать на ночь (текст автора, 03.12.2026); рамка — на значке добычи над лесопилкой */
  { id: "moveBld", when: day1, target: ".yi > span:not(.hg)", btn: "Понятно",
    text: "Уже построенные здания можно переместить, если зажать их пальцем. Если нажать на здание один раз, его можно снести или закрыть на ночь. Ночью древесины поступает в два раза больше, но это привлекает внимание тварей." },
  /* дела Линеи на день (автор 03.12.2026: «показать игроку, чтобы он дал Линее поручения на день; показать обе мини-игры,
     а последнее занятие — дать Линее спать»): утро — запас этера с вами, день — отработка с вами (две разные мини-игры
     на «Дальше»), вечер — отдых. Окно «Дела» на этих шагах не закрыть, кроме «Готово» на последнем. */
  { id: "mages", when: (s) => day1(s) && s.part === 0, target: ".mgl", wait: "коснитесь колонки",
    text: "В углу указаны заклинатели, которых вы взяли на вылазку. Сейчас с вами только Линея. Выберите ей занятия на весь день.",   // текст автора
    done: (s) => s.dela },
  { id: "slot0", when: (s) => day1(s) && s.part === 0, lockDela: true, inDela: true, wait: "утро: запас этера с вами",
    target: () => delaTarget(0, "train"),
    text: "Коснитесь часов Линеи — они откроются крупно. Утро: коснитесь утра и выберите «Запас этера» — «с вами ×2»: вы займётесь с Линеей вместе, и мини-игра умножит пользу всех её тренировок за день — до двух раз. Потом «Принять».",
    done: (s) => s.L[0] === "train" && s.wm[0] === 0 && !s.pick },
  { id: "slot1", when: (s) => day1(s) && s.part === 0, lockDela: true, inDela: true, wait: "день: отработка",
    target: () => delaTarget(1, "drill", false),
    text: "День. Теперь «Отработка кругов»: после неё Линея собирает круги быстрее. Мини-игра с героиней — одна на день, её итог умножит и утро, и день.",
    done: (s) => s.L[1] === "drill" && !s.pick },
  { id: "slot2", when: (s) => day1(s) && s.part === 0 && s.L[2] === "rest", lockDela: true, inDela: true, btn: "Понятно",
    target: () => bigSlot(2) || smallDial(),
    text: "Вечером пусть Линея спит: отдых вернёт ей этер к ночи. Тренировки этер тратят, а без него ночью не будет кругов." },
  { id: "slot2rest", when: (s) => day1(s) && s.part === 0 && s.L[2] !== "rest", lockDela: true, inDela: true, wait: "вечер: отдых",
    target: () => delaTarget(2, "rest"),
    text: "Вечером пусть Линея спит: коснитесь вечера, выберите «Отдых» и «Принять». Отдых вернёт ей этер к ночи.",
    done: (s) => s.L[2] === "rest" && !s.pick },
  { id: "delaDone", when: (s) => day1(s) && s.dela, lockDela: true, allowDone: true, inDela: true, wait: "закройте дела",
    target: () => (document.querySelector("#ddBig.on") ? null : document.querySelector("#dDone")),   // крупные часы сворачивают касанием мимо них
    text: "План на день готов. Коснитесь мимо часов, чтобы их свернуть, потом «Готово» — закрыть дела; план виден в колонке слева.",
    done: (s) => !s.dela },
  /* еда и особая еда (автор 03.12.2026: «показать игроку, как работает еда и особая еда»); числа — из заставы: FOOD, MAGE_HUNGER,
     вкусный стол (meatAll) — этер ×1,1 на ночь */
  { id: "food", when: (s) => day1(s) && !s.dela, target: "#rFood", btn: "Понятно",
    text: "Пшеница — еда. Линея ест трижды в день: за завтраком, обедом и ужином, по одной. Пропустит еду — к ночи у неё на 10 % меньше этера. Пшеницу возит ферма." },
  { id: "meat", when: (s) => day1(s) && !s.dela, target: "#rMeat", btn: "Понятно",
    text: "Мясо — особая еда. Если мясо было за каждой едой дня, ночью у Линеи на 10 % больше этера. Мясо добывают дом охотника у леса и скотный двор на просторе." },
  /* день идёт сам (05.12.2026): до этого шага часы первого дня стоят (timeHeld) — обучение не торопит */
  { id: "next", when: (s) => day1(s) && s.part < 3, target: "#time", wait: "время пошло",
    text: "Время теперь идёт само: утро, день, вечер. Каждый час обозы привозят добычу, Линея занимается по плану. Сейчас откроется мини-игра — сыграйте и нажмите «Закончить». Касание часов — пауза, «×1» — скорость.",
    done: (s) => s.part >= 3 },
  { id: "go", when: day1, target: "#go", wait: "начните ночь",
    text: "Вечер прошёл — в 20:00 ночь наступает сама.",
    done: (s) => s.phase === "night" },
  { id: "cast", when: (s) => s.day === 1 && s.phase === "night", target: "#tools .n-tok", wait: "коснитесь поля у тварей",
    text: "Ночь. Внизу — круги магов. Выберите круг и коснитесь поля у тварей: свободный маг соберёт его и бросит. Страж с градом бьёт сам.",
    done: (s, s0) => s.E < s0.E - 1 },
  { id: "pace", when: (s) => s.day === 1 && s.phase === "night", target: "#speed", btn: "В бой", auto: 12,
    text: "Пауза — слева внизу, скорость — справа. Ночь кончится, когда падёт последняя тварь. Падёт крепость — забег окончен." },
  { id: "reward", when: (s) => s.day === 1 && s.over && !s.final, target: "#oOpts", top: true, wait: "выберите награду",
    text: "Ночь выдержана. Выберите одну награду — она будет действовать до конца забега.",
    done: (s) => s.day >= 2 },
  { id: "supply", when: (s) => s.day === 2 && s.phase === "day" && !s.over, title: "День второй", btn: "Понятно",
    text: "Обозы ходят и ночью — по часу, с двойным грузом. Твари тянутся к лесопилке и разбирают её: обнесите её стеной, а для обоза оставьте ворота (лист стройки → «Стены»)." },
  { id: "guard", when: (s) => s.day === 2 && s.phase === "day" && !s.over, target: "#rFood", btn: "Понятно",
    text: "Вышка и караульня бьют тварей рядом с собой, но едят пшеницу, как и Линея. Не хватит — гарнизон голоден и бьёт слабее. Поставьте ферму." },
  { id: "last", when: (s) => s.wave && s.phase === "day" && !s.over, title: "Этой ночью — орда", btn: "Понятно",
    text: "Передовые шли с той же стороны — теперь идёт сама орда. Проверьте стены там, где красные метки, и дайте Линее отдохнуть. После орды — передышка, и счёт пойдёт заново, к орде больше." },
];

const GO = STEPS.findIndex((q) => q.id === "go"), REWARD = STEPS.findIndex((q) => q.id === "reward");

export function initDemo(Z) {
  const $ = (s) => document.querySelector(s);
  const st = document.createElement("style"); st.textContent = CSS; document.head.appendChild(st);
  document.title = "Застава — демо";
  const help = $("#help li"); if (help) help.innerHTML = help.innerHTML.replace("Забег — четыре орды: ночи 7, 15, 20 и 25.", "Демо — три орды: ночи 7, 15 и 20.");

  const ring = document.createElement("div"); ring.className = "dm-ring"; ring.hidden = true;
  const card = document.createElement("div");
  card.className = "dm-card";
  card.hidden = true;
  card.setAttribute("role", "dialog");
  card.setAttribute("aria-live", "polite");
  document.body.append(ring, card);

  if (new URLSearchParams(location.search).has("обучение")) ls(null);
  let on = ls() !== "done", idx = 0, s0 = null, shownAt = 0, lastDay = 0;
  const NEXT = STEPS.findIndex((q) => q.id === "next");
  /* первый день обучения: часы стоят до шага «время идёт»; продолженная партия (window.zastavaRestored, sim/run.js) — не держим:
     обучение не помнит, где остановилось, и время вставало намертво (автор 08.12.2026: «сейв с паузы не снимается») */
  Z.timeHeld = () => on && idx < NEXT && Z.dayN() === 1 && !window.zastavaRestored;
  const trace = [];   // для проверки: window.zastava.demo.trace()
  const mark = (why) => { trace.push(`${why}:${(STEPS[idx] || {}).id || idx}`); if (trace.length > 60) trace.shift(); };

  const camPos = () => { const c = Z._cam; return c ? [c.position.x, c.position.y, c.position.z, c.quaternion.w] : [0, 0, 0, 0]; };
  function snap() {
    const S = Z.state(), plan = Z.plan() || {}, over = !!$("#over.on");
    const cp = camPos();
    const sides = Z.sides ? Z.sides() : [], N = Z.N ? Z.N() : 0;
    return { sidesRu: sides.map((q) => Z.sideRu(q)).join(sides.length > 2 ? ", " : " и ").replace(/, ([^,]+)$/, " и $1") || "края",
      perSide: Math.round((Z.edgeN ? Z.edgeN() : N) / Math.max(1, sides.length)).toLocaleString("ru-RU"),
      toWave: Z.toWave ? Z.toWave() : 0, hordeN: (Z.hordeN ? Z.hordeN() : N).toLocaleString("ru-RU"),
      phase: S.phase, day: Z.dayN(), wave: !!(Z.waveTonight && Z.waveTonight()), part: plan.done || 0, logs: S.logs, blds: Z.blds(), E: (S.mages || []).reduce((a, b) => a + b, 0),
      over, final: over && !!$('#oOpts [data-a="new"]'), cam: cp,
      dela: !!$("#dela.on"), pick: !!$("#dpick.on"), L: (plan.plan && plan.plan[0]) || [], wm: plan.withMe || [],
      camMove: (o) => Math.hypot(cp[0] - o.cam[0], cp[1] - o.cam[1], cp[2] - o.cam[2]) > 3 || Math.abs(cp[3] - o.cam[3]) > 0.01 };
  }

  function finish() { mark("finish"); on = false; ls("done"); hide(); }
  function hide() { card.hidden = true; ring.hidden = true; }
  function show(step, i) {
    s0 = snap(); shownAt = performance.now(); { const S = window.zastavaAudio; if (S) S.play("tut_show"); }   // звук карточки обучения
    if (step.id === "next" && Z.resume) Z.resume();   // игра грузится на паузе (05.12.2026) — на этом шаге время пошло само
    card.innerHTML = `${step.title ? `<h3>${step.title}</h3>` : ""}<p>${typeof step.text === "function" ? step.text(s0) : step.text}</p><div class="dm-row">`
      + `<button type="button" class="dm-skip">Пропустить обучение</button>`
      + (step.btn ? `<button type="button" class="dm-go">${step.btn}</button>` : `<span class="dm-wait">${step.wait || ""}</span>`)
      + `</div>`;
    card.querySelector(".dm-skip").onclick = finish;
    const go = card.querySelector(".dm-go");
    if (go) go.onclick = () => { if (step.full) fullscreen(); advance(); };
    card.hidden = false;
  }
  function advance() { mark("done"); idx++; s0 = null; hide(); { const S = window.zastavaAudio; if (S) S.play("tut_ok"); } }

  /* на Android — во весь экран по первому касанию «Начать» (браузерная строка съедает поле); на iPhone — «На экран Домой» */
  function fullscreen() {
    const d = document.documentElement;
    if (matchMedia("(display-mode: standalone)").matches || !d.requestFullscreen || !/Android/i.test(navigator.userAgent)) return;
    d.requestFullscreen({ navigationUI: "hide" }).then(() => screen.orientation && screen.orientation.lock && screen.orientation.lock("portrait").catch(() => {})).catch(() => {});
  }

  function place(step) {
    const el = typeof step.target === "function" ? step.target()
      : step.target && [...document.querySelectorAll(step.target)].find((e) => e.getClientRects().length && e.getBoundingClientRect().width > 0);
    const hid = step.hideWith && $(step.hideWith);
    let tr = null;
    if (el && !hid) {
      tr = el.getBoundingClientRect(); const p = 5;
      Object.assign(ring.style, { left: tr.left - p + "px", top: tr.top - p + "px", width: tr.width + 2 * p + "px", height: tr.height + 2 * p + "px" });
      ring.hidden = false;
    } else ring.hidden = true;
    // карточка — подальше от подсвеченного: цель внизу — карточка под шапкой и колонкой магов, цель вверху — над часами
    const head = $("header"), col = [...document.querySelectorAll(".mgl,.mgn")].find((e) => e.getClientRects().length && e.getBoundingClientRect().height > 0);
    const topY = Math.max(head ? head.getBoundingClientRect().bottom : 0, col && !step.top ? col.getBoundingClientRect().bottom : 0) + 8;
    const foot = step.inDela && $("#dela.on .d-foot");
    if (foot) { card.style.top = "";
      card.style.bottom = innerHeight - foot.getBoundingClientRect().top + 8 + "px";
      return; }   // в «Делах» — над «Готово»
    const low = step.top || !tr || tr.top + tr.height / 2 > innerHeight * 0.45;
    if (low) { card.style.top = (step.top ? (head ? head.getBoundingClientRect().bottom + 8 : 8) : topY) + "px"; card.style.bottom = ""; }
    else { card.style.top = ""; card.style.bottom = Math.max(150, innerHeight * 0.2) + "px"; }
  }

  function tick() {
    if (!on || !Z.state) return;
    let s; try { s = snap(); } catch (e) { return; }
    if ($("#mgWin.on") || $("#mgAsk.on") || $("#lapse.on")) { hide(); return; }   // идёт мини-игра — не мешаем; после неё шаг покажется снова
    if (s.day < lastDay || (lastDay === 1 && s.day === 1 && s.phase === "day" && idx > GO)) {   // новый забег
      idx = idx > GO ? REWARD : 0; s0 = null; hide();   // до первой ночи не дошли — обучение с начала; дошли — дневные шаги не повторяем
    }
    lastDay = s.day;
    if (idx >= STEPS.length) return finish();
    let step = STEPS[idx];
    if (!step.when(s)) {   // шаг стал неуместен — первый следующий уместный, если он есть; нет — ждём
      const j = STEPS.findIndex((q, k) => k > idx && q.when(s));
      if (j < 0) { hide(); s0 = null; return; }
      idx = j; s0 = null; step = STEPS[idx]; mark("jump");
    }
    if (!s0 || card.hidden) show(step, idx);
    if (step.done && step.done(s, s0)) return advance();
    if (step.auto && performance.now() - shownAt > step.auto * 1000) return advance();
    place(step);
  }

  /* конец демо: итог забега (пали или выдержали все ночи) — своя карточка поверх той же */
  const over = $("#over");
  new MutationObserver(() => {
    const ot = $("#oText");   // в итоге ночи застава ещё пишет «часы дня слева вверху» — часы давно внизу, слева — дела магов
    if (ot && ot.innerHTML.includes("часы дня слева вверху")) ot.innerHTML = ot.innerHTML.replace("часы дня слева вверху", "дела магов слева вверху");
    const opts = $("#oOpts"); if (!over.classList.contains("on") || !opts || !opts.querySelector('[data-a="new"]') || opts.dataset.demo) return;
    opts.dataset.demo = "1";
    const won = !/пала/i.test($("#oTitle").textContent);
    $("#oTitle").textContent = won ? "Демо пройдено" : "Крепость пала";
    const text = $("#oText"), first = text.querySelector("p");
    if (first) first.outerHTML = won
      ? `<p class="dm-lead"><b>Три орды выдержаны.</b> Это конец демо: дальше — сезон на большой карте, орда сильнее и разнообразнее.</p>`
      : `<p class="dm-lead">Забег окончен на ночи ${Z.dayN()} из ${Z.nights ? Z.nights() : 15}. Новая застава — другая карта; ночи те же.</p>`;
    over.querySelector(".n-card").classList.add("dm-end");
    opts.innerHTML = `<button type="button" class="opt" data-a="new"><b>Ещё раз</b><small>другая застава, те же три орды</small></button>`
      + `<button type="button" class="opt" id="dmTut"><b>Обучение заново</b><small>с подсказками с первого шага</small></button>`;
    $("#dmTut").onclick = (e) => { e.stopPropagation(); ls(null); on = true; idx = 0; s0 = null; lastDay = 0; $("#again").click(); };
  }).observe(over, { attributes: true, attributeFilter: ["class"], childList: true, subtree: true });

  /* лист стройки на шаге с lockSheet не закрывается: глушим ✕, Esc и касание поля (у заставы на них closeBuild) — раньше её
     обработчиков, на фазе захвата у window */
  const locked = () => on && !card.hidden && STEPS[idx] && STEPS[idx].lockSheet && $("#build.on");
  addEventListener("pointerdown", (e) => { if (locked() && e.target.closest && e.target.closest("#stage")) { e.stopPropagation();
      e.preventDefault(); } }, true);
  addEventListener("click", (e) => { if (locked() && e.target.closest && e.target.closest("#bClose")) { e.stopPropagation();
      e.preventDefault(); } }, true);
  addEventListener("keydown", (e) => { if ((locked() || lockedDela()) && e.key === "Escape" && !$("#dpick.on")) e.stopImmediatePropagation(); }, true);
  /* «Дела» на шагах с lockDela не закрыть: ✕ скрыт, «Готово» — только на шаге allowDone */
  const lockedDela = () => on && !card.hidden && STEPS[idx] && STEPS[idx].lockDela && $("#dela.on") ? (STEPS[idx].allowDone ? 1 : 2) : 0;
  addEventListener("click", (e) => { const L = lockedDela(); if (!L || !e.target.closest) return;
    if (e.target.closest("#dClose") || (L === 2 && e.target.closest("#dDone"))) { e.stopPropagation(); e.preventDefault(); } }, true);

  /* мини-игры — 3D из ветки main (автор 03.12.2026: «мини-игры лучше возьми с рабочей ветки main»): окно мини-игры заставы
     (zastava-ui.js, playGame) грузит плоскую «Мини-игра — X.html» — в демо подменяем на ./mg3d/?id=… (tools/build_mg3d.mjs).
     Итог шлётся тем же сообщением { zastavaMg, q }, множитель — тот же mgMul. */
  const MG3D = { "На износ": "strain", "Ведение потока": "vein", "Сбор на такт": "beat", "Наполни узел": "fill",
    "Эхо круга": "echo", "Что выйдет?": "outcome", "Проведи поток": "flow", "Утечка": "leak" };
  const mgWin = $("#mgWin");
  if (mgWin) new MutationObserver(() => {
    const fr = mgWin.querySelector("iframe"); if (!fr || fr.dataset.mg3d) return;
    const m = decodeURIComponent(fr.getAttribute("src") || "").match(/Мини-игра — (.+)\.html/), id = m && MG3D[m[1]];
    if (id) { fr.dataset.mg3d = id; fr.src = `./mg3d/index.html?id=${id}`; }
  }).observe(mgWin, { childList: true, subtree: true });

  setInterval(tick, 250);
  (function loop() { if (on && !card.hidden && idx < STEPS.length) place(STEPS[idx]);
    document.body.classList.toggle("dm-lock", !!locked());
    const LD = lockedDela();
    document.body.classList.toggle("dm-lockd", LD > 0);
    document.body.classList.toggle("dm-lockd2", LD === 2);
    requestAnimationFrame(loop); })();
  return { trace: () => trace.slice(), reset: () => { ls(null); on = true; idx = 0; s0 = null; }, step: () => (STEPS[idx] || {}).id, on: () => on };
}

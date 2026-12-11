/* Модификаторы проверки в окне «?» (автор 03.12.2026: «когда жмёшь вопросик — выбрать: какой день, сколько тварей
   запустить, какой день начать, идентификатор устройства для метрик; то, что уже делали, но и в демо»).
   Это те же параметры адреса, что и раньше, только кнопками: ?день=N (начать с суток N), ?бой (сразу ночь, без дня),
   ?твари=N (столько тварей каждую ночь), ?орда=N (последняя ночь полной заставы), ?карта=512|768|1024. Имя устройства
   для журнала (?кто=) — в localStorage «zastava-who», в адрес не пишется. «Запустить» перезагружает страницу с ними —
   заставу нужно строить заново (поле, массивы тварей), поэтому так, а не на ходу. Прочие параметры адреса
   (демо, music-off, отладка…) сохраняются. Работает и в демо: там ночей три. */

// волна — орда каждые N суток (автор 05.12.2026: «в демо — в настройках самому выбирать»)   // дерево/камень/еда — стартовый запас (автор 05.12.2026: «в настройках демо поставить себе ресурсы — стены проверить»)
// полигон — полигон кругов (автор 07.12.2026: «флаг в настройках демо — пойти в полигон, потестить, как работают круги»)
const KEYS = ["день", "ночь", "day", "night", "бой", "твари", "орда", "карта", "кто", "дерево", "камень", "еда", "волна", "полигон", "удары", "масса", "пожар", "строй", "зима", "погода", "виды", "местность"];

/* Запоминаются на устройстве (автор 04.12.2026: «чтобы настройки демо сохранялись в localStorage и не надо было каждый раз
   вводить их»). «Запустить» кладёт выбранное в localStorage «zastava-mods», «Как обычно» — стирает. Открыли адрес без этих
   параметров — подставляем сохранённые в адрес без перезагрузки (history.replaceState): модуль импортирован до тела заставы,
   а она читает location.search уже после него. Параметры, явно набранные в адресе, главнее сохранённых. */
const SAVED = "zastava-mods";
try {
  const cur = new URLSearchParams(location.search), saved = localStorage.getItem(SAVED);
  if (saved && !KEYS.some(k => cur.has(k))) {
    new URLSearchParams(saved).forEach((v, k) => { if (KEYS.includes(k)) cur.set(k, v); });
    history.replaceState(history.state, "", location.pathname + ("?" + cur.toString()).replace(/=(?=&|$)/g, "") + location.hash);
  }
} catch (e) {}

/* время правки самых свежих файлов игры на сервере (HEAD, мимо кэша) — сейчас и при загрузке страницы */
const VER_FILES = ["zastava/ui/forma.js", "zastava/zastava.css", "zastava/sim/forma.js", "zastava/ui/forma-krug.js", "zastava/lib/zastava-mods.js"];
const verNow = () => Promise.all(VER_FILES.map(f => fetch(new URL(f, document.baseURI), { method: "HEAD", cache: "no-store" })
  .then(r => Date.parse(r.headers.get("Last-Modified") || "") || 0).catch(() => 0))).then(ts => Math.max(...ts));
const VER0 = verNow();

export function initMods(z) {
  const card = document.querySelector("#help .n-card"); if (!card || card.querySelector(".zm")) return;
  const q = new URLSearchParams(location.search), nights = z.nights ? z.nights() : 5, demo = !!z.isDemo?.();
  const ls = (k, v) => { try { if (v !== undefined) { if (v) localStorage.setItem(k, v); else localStorage.removeItem(k); }
      return localStorage.getItem(k) || ""; } catch (e) { return v || ""; } };
  const day = Math.min(nights, Math.max(1, +(q.get("день") || q.get("ночь") || q.get("day") || q.get("night") || 1)));
  const mapN = q.get("карта") || "1024";   // по умолчанию 1024 (05.12.2026)

  const st = document.createElement("style");
  st.textContent = `.zm{margin:0 0 10px;padding:8px 10px 10px;border:1px solid #6a5030;border-radius:3px;background:#0000000f}
.zm h3{margin:0 0 6px;font:400 18px var(--f-display)}
.zm label{display:grid;grid-template-columns:118px 1fr;align-items:center;gap:6px;margin:5px 0;font-size:13px}
.zm input,.zm select{min-height:34px;padding:2px 8px;font:14px var(--f-data, inherit);color:var(--ink);background:#efe3c6;border:1px solid #6a5030;border-radius:3px}
.zm .zm-row{display:flex;gap:4px}.zm .zm-row button{flex:1;min-height:34px;font-size:13px;color:var(--ink);background:#efe3c6;border:1px solid #6a5030;border-radius:3px}
.zm .zm-row button.on{color:var(--bone);background:linear-gradient(#2a2622,#1d1a17);border-color:#0b0a09}
.zm small{display:block;margin-top:2px;font-size:11.5px;color:#5a4020}
.zm .opts{grid-template-columns:1fr 1fr}
.zm .zm-ver{margin:-2px 0 6px}.zm .zm-upd{margin-left:6px;min-height:30px;padding:0 10px;font-size:13px;color:var(--bone);background:linear-gradient(#7a1d16,#4e110c);border:1px solid #2a0806;border-radius:3px}
body:has(#help.on) .dm-card,body:has(#help.on) .dm-ring{display:none}`;   // карточка обучения демо не закрывает окно «?»
  document.head.appendChild(st);

  const box = document.createElement("div"); box.className = "zm";
  box.innerHTML = `<h3>Проверка</h3><small class="zm-ver" id="zmVer"></small>
<label>Начать с суток<select id="zmDay">${Array.from({ length: nights }, (_, i) => `<option value="${i + 1}"${i + 1 === day ? " selected" : ""}>${i + 1}</option>`).join("")}</select></label>
<label>Музыка<span class="zm-row zm-mus"><button type="button" data-a="0">играет</button><button type="button" data-a="1">выключить</button></span></label>
<label>Звуки<span class="zm-row zm-sfx"><button type="button" data-a="0">есть</button><button type="button" data-a="1">выключить</button></span></label>
<label>Полигон кругов<span class="zm-row zm-pg"><button type="button" data-g="0">нет</button><button type="button" data-g="1">пойти</button></span></label>
<label>Начать<span class="zm-row zm-st"><button type="button" data-v="0">днём</button><button type="button" data-v="1">сразу ночью</button></span></label>
<label>Тварей за ночь<input id="zmN" type="number" inputmode="numeric" min="100" max="150000" step="500" placeholder="как обычно" value="${q.get("твари") || ""}"></label>
${demo ? "" : `<label>Последняя ночь<input id="zmH" type="number" inputmode="numeric" min="1000" max="150000" step="5000" placeholder="50 000" value="${q.get("орда") || ""}"></label>`}
<label>Карта<select id="zmMap">${["512", "768", "1024"].map(v => `<option${v === mapN ? " selected" : ""}>${v}</option>`).join("")}</select></label>
<label>Орды<select id="zmWave">${[0, 1, 2, 3, 4, 5, 7].map(v => `<option value="${v}"${v === (+(q.get("волна")) || 0) ? " selected" : ""}>${v ? `каждые ${v} ${v === 1 ? "сутки" : "суток"}` : "ночи 7, 15, 20, 25"}</option>`).join("")}</select></label>
<label>Пожар от прорыва<span class="zm-row zm-bz"><button type="button" data-z="0">нет</button><button type="button" data-z="1">есть</button></span></label>
<label>Виды тварей<span class="zm-row zm-vd"><button type="button" data-d="0">нет</button><button type="button" data-d="1">по ночам</button><button type="button" data-d="2">все сразу</button></span></label>
<label>Строй орды<span class="zm-row zm-hd"><button type="button" data-h="0">нет</button><button type="button" data-h="1">есть</button></span></label>
<label>Орда массой<span class="zm-row zm-ms"><button type="button" data-m="0">нет</button><button type="button" data-m="1">проба</button></span></label>
<label>Удары по очереди<span class="zm-row zm-ud"><button type="button" data-u="0">нет</button><button type="button" data-u="1">проба</button></span></label>
<label>Зима<span class="zm-row zm-wi"><button type="button" data-w="0">нет</button><button type="button" data-w="1">да</button></span></label>
<label>Местность<span class="zm-row zm-bi"><button type="button" data-b="">чаща</button><button type="button" data-b="степь">степь</button><button type="button" data-b="пустыня">пустыня</button><button type="button" data-b="снег">снег</button><button type="button" data-b="каньон">каньон</button></span></label>
<label>Погода<span class="zm-row zm-wx"><button type="button" data-x="">сама</button><button type="button" data-x="ясно">ясно</button><button type="button" data-x="дождь">дождь</button><button type="button" data-x="снег">снег</button><button type="button" data-x="гроза">гроза</button><button type="button" data-x="жара">жара</button><button type="button" data-x="буря">буря</button><button type="button" data-x="мороз">мороз</button></span></label>
<label>Дерево на старте<input id="zmWood" type="number" inputmode="numeric" min="0" max="100000" step="100" placeholder="80" value="${q.get("дерево") || ""}"></label>
<label>Камень на старте<input id="zmStone" type="number" inputmode="numeric" min="0" max="100000" step="100" placeholder="40" value="${q.get("камень") || ""}"></label>
<label>Еда на старте<input id="zmFood" type="number" inputmode="numeric" min="0" max="10000" step="50" placeholder="40" value="${q.get("еда") || ""}"></label>
<label>Устройство<input id="zmWho" type="text" maxlength="24" placeholder="например A53" value="${q.get("кто") || ls("zastava-who")}"></label>
<small>Музыка и звуки выключаются сразу и запоминаются на этом устройстве. Полигон кругов — сразу ночь, орда без конца, этер полон, крепость не падает, мастерская своего круга — ночью (✎ справа внизу); партию не сохраняет. Тварей за ночь — для всех ночей (пусто — по ночам как обычно). Запас на старте — столько дерева, камня, еды (склад крепости вмещает столько же; пусто — как обычно). Устройство — подпись в журнале метрик на ПК. Выбранное запоминается на этом устройстве до «Как обычно».</small>
<div class="opts"><button type="button" class="opt" id="zmGo"><b>Запустить</b><small>заново с этими</small></button><button type="button" class="opt" id="zmReset"><b>Как обычно</b><small>сбросить и заново</small></button></div>`;
  card.insertBefore(box, card.querySelector("h2")?.nextSibling || card.firstChild);
  /* какая версия загружена (автор 07.12.2026: «на телефоне обновление не встало»): время правки файлов игры на сервере —
     при загрузке страницы (VER0) и сейчас, мимо кэша; на сервере новее — кнопка «Обновить» перезагружает страницу */
  { const p2 = n => String(n).padStart(2, "0"), fm = t => { const d = new Date(t); return `${p2(d.getDate())}.${p2(d.getMonth() + 1)} ${p2(d.getHours())}:${p2(d.getMinutes())}`; };
    const el = box.querySelector("#zmVer"), show = () => verNow().then(t => { if (!t) { el.textContent = ""; return; }
      VER0.then(t0 => { if (t0 && t > t0 + 1000) { el.innerHTML = `На ПК правки новее — от ${fm(t)}, а загружено от ${fm(t0)}. <button type="button" class="zm-upd">Обновить</button>`;
          el.querySelector(".zm-upd").onclick = () => location.reload(); }
        else el.textContent = `Загружена последняя версия — файлы от ${fm(t)}.`; }); });
    show(); document.getElementById("menu")?.addEventListener("click", show); }

  let fight = q.has("бой") ? 1 : 0, pg = q.has("полигон") ? 1 : 0;
  const seg = box.querySelectorAll(".zm-st button"), paint = () => seg.forEach(b => b.classList.toggle("on", +b.dataset.v === fight));
  seg.forEach(b => b.addEventListener("click", () => { fight = +b.dataset.v; paint(); })); paint();
  const sg = box.querySelectorAll(".zm-pg button"), paintG = () => sg.forEach(b => b.classList.toggle("on", +b.dataset.g === pg));
  sg.forEach(b => b.addEventListener("click", () => { pg = +b.dataset.g; paintG(); })); paintG();
  // проба «удары» (08.12.2026): ночь тремя ударами по очереди с разных сторон — ?удары
  let ud = q.has("удары") ? 1 : 0;
  // проба «масса» (08.12.2026): ширина орды растёт с числом — ?масса
  let ms = q.has("масса") ? 1 : 0;
  // проба «пожар» (09.12.2026): прорыв поджигает постройки — ?пожар
  // пожар в игре всегда с 10.12.2026: «нет» — ?пожар=0
  let bz = q.get("пожар") === "0" ? 0 : 1;
  const sz = box.querySelectorAll(".zm-bz button"), paintZ = () => sz.forEach(b => b.classList.toggle("on", +b.dataset.z === bz));
  sz.forEach(b => b.addEventListener("click", () => { bz = +b.dataset.z; paintZ(); })); paintZ();
  const sm = box.querySelectorAll(".zm-ms button"), paintM = () => sm.forEach(b => b.classList.toggle("on", +b.dataset.m === ms));
  sm.forEach(b => b.addEventListener("click", () => { ms = +b.dataset.m; paintM(); })); paintM();
  const su = box.querySelectorAll(".zm-ud button"), paintU = () => su.forEach(b => b.classList.toggle("on", +b.dataset.u === ud));
  su.forEach(b => b.addEventListener("click", () => { ud = +b.dataset.u; paintU(); })); paintU();
  // зима (08.12.2026): каждый час город жжёт дерево на тепло — ?зима (data/balance.js, WINTER)
  let wi = q.has("зима") ? 1 : 0;
  // строй орды (10.12.2026): передние ждут, отставшие нагоняют — в игре всегда, «нет» — ?строй=0
  // виды тварей (11.12.2026, sim/vidy.js): по ночам — как обычно; «нет» — ?виды=0, «все сразу» — ?виды=все (с первой ночи)
  let vd = q.get("виды") === "0" ? 0 : q.get("виды") === "все" ? 2 : 1;
  const svd = box.querySelectorAll(".zm-vd button"), paintV = () => svd.forEach(b => b.classList.toggle("on", +b.dataset.d === vd));
  svd.forEach(b => b.addEventListener("click", () => { vd = +b.dataset.d; paintV(); })); paintV();
  let hd = q.get("строй") === "0" ? 0 : 1;
  const shd = box.querySelectorAll(".zm-hd button"), paintH = () => shd.forEach(b => b.classList.toggle("on", +b.dataset.h === hd));
  shd.forEach(b => b.addEventListener("click", () => { hd = +b.dataset.h; paintH(); })); paintH();
  const sw = box.querySelectorAll(".zm-wi button"), paintW = () => sw.forEach(b => b.classList.toggle("on", +b.dataset.w === wi));
  sw.forEach(b => b.addEventListener("click", () => { wi = +b.dataset.w; paintW(); })); paintW();
  // погода (11.12.2026): «сама» — меняется по часам; ясно, дождь, снег, гроза, жара, буря, мороз — держать (?погода=…, data/balance.js, WEATHER)
  let wx = q.get("погода") || "";
  const swx = box.querySelectorAll(".zm-wx button"), paintX = () => swx.forEach(b => b.classList.toggle("on", b.dataset.x === wx));
  swx.forEach(b => b.addEventListener("click", () => { wx = b.dataset.x; paintX(); })); paintX();
  // местность (11.12.2026): чаща, степь, пустыня, снежная пустошь, каньон — ?местность=… (data/biomes.js); новая партия
  let bi = q.get("местность") || "";
  const sbi = box.querySelectorAll(".zm-bi button"), paintB = () => sbi.forEach(b => b.classList.toggle("on", b.dataset.b === bi));
  sbi.forEach(b => b.addEventListener("click", () => { bi = b.dataset.b; paintB(); })); paintB();
  /* музыка и звуки — сразу, без «Запустить»; запоминаются на устройстве (SND.setMuted, zastava-audio.js) */
  const S = () => window.zastavaAudio;
  for (const [cls, key] of [["zm-mus", "music"], ["zm-sfx", "sfx"]]) { const bs = box.querySelectorAll(`.${cls} button`);
    const paintA = () => { const m = S() ? S().muted()[key] : false; bs.forEach(b => b.classList.toggle("on", +b.dataset.a === (m ? 1 : 0))); };
    bs.forEach(b => b.addEventListener("click", () => { if (S()) S().setMuted({ [key]: +b.dataset.a === 1 }); paintA(); })); paintA();
    document.getElementById("menu")?.addEventListener("click", paintA); }

  const go = (reset) => {
    const u = new URL(location.href), p = u.searchParams; KEYS.forEach(k => p.delete(k));
    if (!reset) {
      const d = +box.querySelector("#zmDay").value, n = Math.round(+box.querySelector("#zmN").value || 0), h = Math.round(+(box.querySelector("#zmH")?.value) || 0), m = box.querySelector("#zmMap")?.value || "1024";
      if (d > 1) p.set("день", d); if (fight) p.set("бой", ""); if (pg) p.set("полигон", ""); if (ud) p.set("удары", ""); if (ms) p.set("масса", ""); if (!bz) p.set("пожар", "0"); if (!hd) p.set("строй", "0"); if (vd !== 1) p.set("виды", vd ? "все" : "0"); if (wx) p.set("погода", wx); if (bi) p.set("местность", bi); if (wi) p.set("зима", "");
      if (n > 0) p.set("твари", Math.min(150000, Math.max(100, n)));
      if (h > 0) p.set("орда", Math.min(150000, Math.max(1000, h)));
      if (m !== "1024") p.set("карта", m);
      { const w = +box.querySelector("#zmWave").value; if (w) p.set("волна", w); }
      for (const [id, k, mx] of [["zmWood", "дерево", 100000], ["zmStone", "камень", 100000], ["zmFood", "еда", 10000]]) { const v = Math.round(+box.querySelector("#" + id).value || 0);
        if (v > 0) p.set(k, Math.min(mx, v)); }
    }
    ls("zastava-who", reset ? undefined : box.querySelector("#zmWho").value.trim());
    const keep = new URLSearchParams(); KEYS.forEach(k => { if (p.has(k)) keep.set(k, p.get(k)); });
    ls(SAVED, reset ? "" : keep.toString());   // пусто — стереть: «Как обычно» и «Запустить» без изменений одинаково ничего не хранят
    location.href = u.toString().replace(/=(?=&|$)/g, "");   // ?бой, а не ?бой=
  };
  box.querySelector("#zmGo").addEventListener("click", () => go(false));
  box.querySelector("#zmReset").addEventListener("click", () => go(true));
}

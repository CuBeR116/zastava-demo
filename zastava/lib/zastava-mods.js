/* Модификаторы проверки в окне «?» (автор 03.12.2026: «когда жмёшь вопросик — выбрать: какой день, сколько тварей
   запустить, какой день начать, идентификатор устройства для метрик; то, что уже делали, но и в демо»).
   Это те же параметры адреса, что и раньше, только кнопками: ?день=N (начать с суток N), ?бой (сразу ночь, без дня),
   ?твари=N (столько тварей каждую ночь), ?орда=N (последняя ночь полной заставы), ?карта=512|768|1024. Имя устройства
   для журнала (?кто=) — в localStorage «zastava-who», в адрес не пишется. «Запустить» перезагружает страницу с ними —
   заставу нужно строить заново (поле, массивы тварей), поэтому так, а не на ходу. Прочие параметры адреса
   (демо, music-off, отладка…) сохраняются. Работает и в демо: там ночей три. */

// волна — орда каждые N суток (автор 05.12.2026: «в демо — в настройках самому выбирать»)   // дерево/камень/еда — стартовый запас (автор 05.12.2026: «в настройках демо поставить себе ресурсы — стены проверить»)
const KEYS = ["день", "ночь", "day", "night", "бой", "твари", "орда", "карта", "кто", "дерево", "камень", "еда", "волна"];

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
body:has(#help.on) .dm-card,body:has(#help.on) .dm-ring{display:none}`;   // карточка обучения демо не закрывает окно «?»
  document.head.appendChild(st);

  const box = document.createElement("div"); box.className = "zm";
  box.innerHTML = `<h3>Проверка</h3>
<label>Начать с суток<select id="zmDay">${Array.from({ length: nights }, (_, i) => `<option value="${i + 1}"${i + 1 === day ? " selected" : ""}>${i + 1}</option>`).join("")}</select></label>
<label>Начать<span class="zm-row"><button type="button" data-v="0">днём</button><button type="button" data-v="1">сразу ночью</button></span></label>
<label>Тварей за ночь<input id="zmN" type="number" inputmode="numeric" min="100" max="150000" step="500" placeholder="как обычно" value="${q.get("твари") || ""}"></label>
${demo ? "" : `<label>Последняя ночь<input id="zmH" type="number" inputmode="numeric" min="1000" max="150000" step="5000" placeholder="50 000" value="${q.get("орда") || ""}"></label>`}
<label>Карта<select id="zmMap">${["512", "768", "1024"].map(v => `<option${v === mapN ? " selected" : ""}>${v}</option>`).join("")}</select></label>
<label>Орда каждые<select id="zmWave">${[1, 2, 3, 4, 5, 7].map(v => `<option value="${v}"${v === (+(q.get("волна")) || 3) ? " selected" : ""}>${v} ${v === 1 ? "сутки" : v < 5 ? "суток" : "суток"}</option>`).join("")}</select></label>
<label>Дерево на старте<input id="zmWood" type="number" inputmode="numeric" min="0" max="100000" step="100" placeholder="80" value="${q.get("дерево") || ""}"></label>
<label>Камень на старте<input id="zmStone" type="number" inputmode="numeric" min="0" max="100000" step="100" placeholder="40" value="${q.get("камень") || ""}"></label>
<label>Еда на старте<input id="zmFood" type="number" inputmode="numeric" min="0" max="10000" step="50" placeholder="40" value="${q.get("еда") || ""}"></label>
<label>Устройство<input id="zmWho" type="text" maxlength="24" placeholder="например A53" value="${q.get("кто") || ls("zastava-who")}"></label>
<small>Тварей за ночь — для всех ночей (пусто — по ночам как обычно). Запас на старте — столько дерева, камня, еды (склад крепости вмещает столько же; пусто — как обычно). Устройство — подпись в журнале метрик на ПК. Выбранное запоминается на этом устройстве до «Как обычно».</small>
<div class="opts"><button type="button" class="opt" id="zmGo"><b>Запустить</b><small>заново с этими</small></button><button type="button" class="opt" id="zmReset"><b>Как обычно</b><small>сбросить и заново</small></button></div>`;
  card.insertBefore(box, card.querySelector("h2")?.nextSibling || card.firstChild);

  let fight = q.has("бой") ? 1 : 0;
  const seg = box.querySelectorAll(".zm-row button"), paint = () => seg.forEach(b => b.classList.toggle("on", +b.dataset.v === fight));
  seg.forEach(b => b.addEventListener("click", () => { fight = +b.dataset.v; paint(); })); paint();

  const go = (reset) => {
    const u = new URL(location.href), p = u.searchParams; KEYS.forEach(k => p.delete(k));
    if (!reset) {
      const d = +box.querySelector("#zmDay").value, n = Math.round(+box.querySelector("#zmN").value || 0), h = Math.round(+(box.querySelector("#zmH")?.value) || 0), m = box.querySelector("#zmMap")?.value || "1024";
      if (d > 1) p.set("день", d); if (fight) p.set("бой", "");
      if (n > 0) p.set("твари", Math.min(150000, Math.max(100, n)));
      if (h > 0) p.set("орда", Math.min(150000, Math.max(1000, h)));
      if (m !== "1024") p.set("карта", m);
      { const w = +box.querySelector("#zmWave").value; if (w && w !== 3) p.set("волна", w); }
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

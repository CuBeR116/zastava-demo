"use strict";
/* Настройки звука (автор 07.12.2026: «регулятор громкости музыки и эффектов; будет иконка настроек справа сверху»):
   шестерёнка в шапке справа — под шапкой лист с двумя ползунками, 0…100 %. Громкость — SND.setVolume (lib/zastava-audio.js):
   запоминается на устройстве, 0 — выключено (то же, что «Музыка / Звуки: выключить» в окне «?»). Касание мимо листа — закрыть. */
const SET = { el: null };
function settingsOpen(on) { const btn = $("setBtn");
  if (!SET.el) { SET.el = document.createElement("div"); SET.el.id = "setPanel"; SET.el.setAttribute("role", "dialog"); SET.el.setAttribute("aria-label", "Громкость");
    SET.el.innerHTML = `<div class="sp-head"><b>Звук</b><button type="button" class="sp-x" id="spX" aria-label="Закрыть">✕</button></div>
      <label class="sp-row">Музыка <output id="spMusO"></output><input type="range" id="spMus" min="0" max="100" step="5"></label>
      <label class="sp-row">Эффекты <output id="spSfxO"></output><input type="range" id="spSfx" min="0" max="100" step="5"></label>
      <small>0 — выключено. Запоминается на этом устройстве.</small>`;
    document.body.appendChild(SET.el);
    $("spX").onclick = () => settingsOpen(false);
    $("spMus").oninput = e => { SND.setVolume({ music: +e.target.value / 100 }); settingsPaint(); };
    $("spSfx").oninput = e => { SND.setVolume({ sfx: +e.target.value / 100 }); settingsPaint(); };
    /* отпустили ползунок эффектов — короткий звук, чтобы услышать уровень */
    $("spSfx").onchange = () => SND.play("page");
    addEventListener("pointerdown", e => { if (SET.el.classList.contains("on") && !SET.el.contains(e.target) && !btn.contains(e.target)) settingsOpen(false); }, true); }
  const open = on === undefined ? !SET.el.classList.contains("on") : !!on;
  if (open) { const r = document.querySelector(".n-top").getBoundingClientRect(); SET.el.style.top = Math.round(r.bottom + 4) + "px"; settingsPaint(); }
  SET.el.classList.toggle("on", open); btn.setAttribute("aria-expanded", open); }
function settingsPaint() { const v = SND.volume ? SND.volume() : { music: 1, sfx: 1 };
  for (const [k, id] of [["music", "spMus"], ["sfx", "spSfx"]]) { const p = Math.round(v[k] * 100); $(id).value = p; $(id + "O").textContent = p ? p + " %" : "выкл"; } }
$("setBtn").addEventListener("click", () => settingsOpen());

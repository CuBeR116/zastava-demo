/* Интерфейс заставы — облегчённый (автор 02.12.2026: «минималистичным, но читаемым»; ночь — только по кнопке):
   - откуда придут — метка у края поля: стрелка и число (вместо «с севера» в трёх местах);
   - крупное «день N» — несколько секунд утром, потом гаснет;
   - подсказки всплывают над полем и гаснут (раньше — постоянный абзац под полем); вводная — только первые два дня;
   - часы дня внизу посередине поля (03.12: перенесены вниз, под палец; 02.12 — со стрелками, видны и ночью): три отрезка
     (утро, день, вечер) с точками дел магов, ночь — сверху; касание днём — окно «Дела» (дела магов из td-noch,
     ./zastava-day.js); сургуч с луной «К бою» — отдельно слева внизу;
   - строка отладки (к/с, мс) — только с ?отладка в адресе.
   Модуль не знает о three.js и о поле: всё берёт через G (см. initUI). */
import { SLOTS, SLOT_RU, ACTS, REST, COST, TRAIN_ML, DRILL_K, TIRE, SAT, cycleSlot, setSlot, forecast, moodWord, satWord, levelOf, SCHOOL } from "./zastava-day.js";
import { faceOf, faceUrl, FACE_RU } from "./zastava-faces.js";   // портреты магов в «Делах» по усталости
/* Лицо — сначала по настроению (перенесено 03.12.2026, zastava-day.js), потом по усталости (faceOf): сорвалась — плачет,
   обижена — злится, хмурится и «не в духе» — свои лица; иначе — как было (усталость, сон, свежесть). */
/* Подгонка портретов (автор 03.12.2026): Велайна смотрела влево — отражена, чтобы все смотрели направо (прядь в каноне —
   «спереди», без стороны). Эрейн была срезана по макушке — портреты пересобраны из полных кадров v4_codex
   («Арты/Портреты — тёмное фэнтези, тест 2026-12-02/в игру — Эрейн из полного кадра.py»), сдвиг больше не нужен. */
const PF = { "Велайна": "pf-velaina" };
/* k 0…1 — насколько плохо настроение: туман появляется сразу заметным (0,4) и густеет до 0,95, подбираясь к лицу */
const fogOf = k => k <= 0 ? "" : `<i class="d-fog" style="opacity:${(0.4 + 0.55 * k).toFixed(2)};transform:scale(${(1.25 - 0.25 * k).toFixed(2)})"></i>`;
const moodFace = (f, sleep) => sleep ? "sleep_deprived" : f.broken ? "cry" : f.mood0 < 15 ? "angry" : f.mood0 < 30 ? "frown" : f.mood0 < 50 ? "flat" : faceOf(f, sleep);

const ink = "#1a120c", bone = "#d8c9a6";
const svgUrl = body => "data:image/svg+xml;utf8," + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 60 60">${body}</svg>`);
/* Значки дел — тем же почерком, что значки заставы. */
const ACT_ICON = {
  rest: svgUrl(`<g stroke="${ink}" stroke-width="2.5" stroke-linejoin="round"><path d="M6 46V20h6v14h40v12z" fill="#7a5a3a"/><path d="M12 34V26h14v8z" fill="${bone}"/><path d="M26 34V24h26v10z" fill="#8a3a2a"/></g><path d="M6 46v6M52 46v6" stroke="${ink}" stroke-width="4"/><text x="40" y="18" font-size="14" font-family="serif" fill="${bone}">z</text>`),
  train: svgUrl(`<path d="M24 8h12v12l10 22a8 8 0 0 1-7 12H21a8 8 0 0 1-7-12l10-22z" fill="#2a3a40" stroke="${bone}" stroke-width="2.5"/><path d="M17 38h26l3 6a6 6 0 0 1-5 8H19a6 6 0 0 1-5-8z" fill="#5fc8e0"/><path d="M30 14v-8M26 9l4-4 4 4" stroke="#5fc8e0" stroke-width="3" fill="none" stroke-linecap="round"/>`),
  drill: svgUrl(`<circle cx="30" cy="30" r="21" fill="none" stroke="#e8c45a" stroke-width="3"/><circle cx="30" cy="30" r="12" fill="none" stroke="#e8c45a" stroke-width="2"/><g fill="#e8c45a" stroke="${ink}" stroke-width="1.5"><circle cx="30" cy="9" r="4"/><circle cx="48" cy="40" r="4"/><circle cx="12" cy="40" r="4"/></g><path d="M30 9 48 40H12z" fill="none" stroke="#e8c45a" stroke-width="1.5"/>`),
};
const ACT_COL = { rest: "#2a2722", train: "#5fc6d8", drill: "#f2d16a" };   // на часах: тёмная — отдых, голубая — запас, золотая — отработка
const fmt = v => Math.round(v).toLocaleString("ru-RU");

const CSS = `
.n-sub{display:none}
.hud{transition:opacity .8s}.hud.gone{opacity:0}
.perf{display:none}.dbg .perf{display:block}
#hint{display:none}
.toast{position:absolute;left:8px;right:8px;bottom:138px;z-index:3;display:flex;justify-content:center;pointer-events:none}
.toast p{margin:0;max-width:440px;padding:7px 11px;font:13px/1.32 var(--f-ui);color:var(--bone);background:#141311e8;border:1px solid #3a342c;border-radius:4px;
  box-shadow:0 3px 10px #000a;opacity:0;transform:translateY(6px);transition:opacity .25s,transform .25s}
.toast p.on{opacity:1;transform:none}.toast b{color:var(--flame);font-weight:500}
.thr{position:absolute;inset:0;pointer-events:none;z-index:1}
.thr span{position:absolute;display:flex;align-items:center;gap:3px;padding:2px 8px 2px 4px;transform:translate(-50%,-50%);white-space:nowrap;
  font:12px var(--f-data);color:#ffd9c9;background:#5e1a17dd;border:1px solid #d0573f;border-radius:10px;box-shadow:0 0 10px #c0392b66}
.thr i{display:inline-block;width:0;height:0;border-left:5px solid transparent;border-right:5px solid transparent;border-bottom:8px solid #ffb59a}
.ck{position:absolute;left:50%;bottom:10px;transform:translateX(-50%);z-index:2}   /* часы — внизу посередине, между «Дальше» и стройкой (автор 03.12.2026: «перемести вниз, посередине») */
@media (max-width:389px){.ck-dial{width:96px!important;height:96px!important}}
.ck-dial{position:relative;display:block;width:112px;height:112px;padding:0;border:0;background:none;border-radius:50%;filter:drop-shadow(0 3px 6px #000c)}
.ck-dial>*{position:absolute;inset:0;width:100%;height:100%;display:block;pointer-events:none}
.ck-dots svg,.ck-ticks svg{display:block;width:100%;height:100%}
.ck-hand{transform-origin:50% 50%;filter:drop-shadow(0 0 .7px #f1e6c8) drop-shadow(0 1px 1px #000)}
.ck-num{display:flex;align-items:center;justify-content:center;font:400 17px/1 Forum,Georgia,serif;color:#f1e6c8;text-shadow:0 1px 2px #000}
.ck-num b{display:flex;align-items:center;justify-content:center;width:26px;height:26px;border-radius:50%;font-weight:400;
  background:radial-gradient(circle at 40% 35%,#3a3631,#151311 70%);border:2px solid #7d6a44;box-shadow:0 1px 3px #000}
.ck-dial.img .ck-num b{background:none;border:0;box-shadow:none}
.ck-med{transform:scale(.4);transition:opacity .9s}   /* медальон оси: радиус 0,4 от радиуса часов — шире оси (0,27), до кольца точек дел (0,43–0,62) */
.ck-med.moon,.ck-dial.night .ck-med.sun{opacity:0}.ck-dial.night .ck-med.moon{opacity:1}
.ck-dial.med .ck-num{font-size:17px}
.cgo{position:absolute;left:8px;bottom:16px;z-index:2}
.ck-go{min-height:46px;display:flex;align-items:center;gap:6px;padding:0 14px 0 12px;color:#f3e3cf;border-radius:23px;
  background:radial-gradient(circle at 30% 30%,var(--seal-hi),var(--seal) 65%,#4a100c);border:2px solid #0b0a09;box-shadow:inset 0 1px 0 #c8584c88,0 3px 8px #000c;font:400 16px/1 var(--f-display)}
.ck-go img{width:20px;height:20px}.ck-go small{display:block;font:10.5px var(--f-data);color:#f0c9b8}
.cgo{display:flex;gap:6px;align-items:center}
.ck-next{min-height:46px;display:flex;align-items:center;gap:5px;padding:0 12px;color:var(--bone);border-radius:23px;font:400 16px/1 var(--f-display);
  background:radial-gradient(circle at 40% 32%,#3a3631,#1c1a17 70%);border:2px solid #0b0a09;box-shadow:inset 0 1px 0 var(--rivet),0 3px 8px #000c}
.ck-next small{display:block;font:10.5px var(--f-data);color:#b8a98a}.ck-next i{font-style:normal;font-size:20px;color:var(--flame)}
/* «+N» — добыча всплывает над постройкой и гаснет (автор 03.12.2026: «зелёным плюсиком вверх проходит ресурс, сколько дошло») */
.fl{position:absolute;z-index:2;pointer-events:none;display:flex;align-items:center;gap:2px;transform:translate(-50%,-50%);white-space:nowrap;
  font:500 21px var(--f-data);color:#8fe36a;text-shadow:0 1px 0 #000,0 0 6px #000,0 0 2px #000;animation:flUp 2s ease-out forwards}
.fl img{width:20px;height:20px;filter:drop-shadow(0 1px 1px #000)}
@keyframes flUp{0%{opacity:0;transform:translate(-50%,-30%) scale(.7)}12%{opacity:1;transform:translate(-50%,-70%) scale(1.15)}22%{transform:translate(-50%,-90%) scale(1)}70%{opacity:1;transform:translate(-50%,-210%)}100%{opacity:0;transform:translate(-50%,-280%)}}
@media (prefers-reduced-motion:reduce){.fl{animation-duration:2.2s;animation-name:flFade}@keyframes flFade{0%,70%{opacity:1}100%{opacity:0}}}
.pl{position:absolute;z-index:3;display:none;transform:translate(-50%,-100%);pointer-events:none;white-space:nowrap;align-items:center;gap:3px;
  padding:4px 9px;font:500 13px var(--f-data);color:#9be37a;background:#141311ee;border:1px solid #4a6a3a;border-radius:12px;box-shadow:0 3px 10px #000c}
.pl img{width:16px;height:16px;vertical-align:-3px}.pl b{font-weight:500;color:inherit}.pl .bad{color:#ff8a70}
.pl.err{border-color:#7a2a20;color:#d8c9a6;opacity:.85}
.mgl{position:absolute;left:6px;top:6px;z-index:2;display:none;flex-direction:column;gap:4px;padding:5px 6px;border:1px solid #3a342c;border-radius:10px;background:#141311cc;box-shadow:0 2px 8px #000a}
.mgl-on .mgl{display:flex}.mgl:empty{display:none}
.mgl-r{display:flex;align-items:center;gap:4px}
.mgl-a{width:34px;height:34px;display:flex;align-items:center;justify-content:center;border-radius:6px;border:2px solid;overflow:hidden;font:400 16px/1 var(--f-display);font-style:normal;background:#24211d}
.mgl-a img{width:100%;height:100%;object-fit:cover;object-position:50% 18%;transform:scale(1.25);transform-origin:50% 20%}   /* портрет — крупно лицо */
.mgl-c{width:24px;height:24px;display:flex;align-items:center;justify-content:center;border-radius:5px;background:#24211d;border:1px solid #0b0a09}
.mgl-c img{width:22px;height:22px}.mgl-c u{display:block;width:14px;height:14px;border-radius:3px}
.mgl-c.now{outline:2px solid #f1e6c8;outline-offset:1px}.mgl-c.past{opacity:.4}
.mgl-z{font:12px var(--f-data);color:#8a7f6a;padding:0 4px}
/* Ночь (автор 03.12.2026: «теперь UI для ночи» — по образцу дня): маги — колонкой слева сверху: портрет с настроением,
   этер числом и полосой, вокруг портрета — кольцо сбора круга; этера нет — портрет тусклый; Страж — башней внизу колонки.
   Твари — один счётчик посередине сверху. Круги — ряд круглых жетонов внизу, пауза и скорость — по краям ряда. */
.mgn{position:absolute;left:6px;top:6px;z-index:2;display:none;flex-direction:column;gap:5px;padding:5px 6px;border:1px solid #3a342c;border-radius:10px;background:#141311cc;box-shadow:0 2px 8px #000a;pointer-events:none}
.night-on .mgn{display:flex}
.mgn-r{display:flex;align-items:center;gap:5px}
.mgn-a{position:relative;width:34px;height:34px;flex:none;padding:2px;border-radius:8px;background:conic-gradient(#7fe6ff calc(var(--p,0) * 360deg),var(--c) 0);box-shadow:0 0 calc(var(--p,0) * 10px) #4fe3ff}
.mgn-a img,.mgn-a b{display:block;width:100%;height:100%;border-radius:6px;object-fit:cover;object-position:50% 18%;background:#24211d}
.mgn-a b{display:flex;align-items:center;justify-content:center;font:400 16px/1 var(--f-display);color:var(--c)}
.mgn-a img.pf-velaina{transform:scaleX(-1)}
.mgn-r.low .mgn-a img,.mgn-r.low .mgn-a b{filter:grayscale(.8) brightness(.55)}
.mgn-e{display:flex;flex-direction:column;gap:2px;min-width:46px}
.mgn-e b{font:600 11px/1 var(--f-data);color:#e8dcc0;text-shadow:0 1px 1px #000}
.mgn-e i{position:relative;display:block;height:5px;border-radius:2px;background:#0b0a09;box-shadow:inset 0 0 0 1px #000,0 0 0 1px #3a342c}
.mgn-e u{position:absolute;left:0;top:0;bottom:0;border-radius:2px;background:url(./ui/bars/ether.webp) 0 50%/auto 100% repeat-x}
.mgn-r.ward .mgn-a{background:conic-gradient(#7fe6ff calc(var(--p,0) * 360deg),#8a857c 0)}
.mgn-r.ward .mgn-a img{object-fit:contain;padding:3px;box-sizing:border-box}
.night-on .hud{left:50%;transform:translateX(-50%);top:6px;text-align:center;padding:3px 12px 4px;border-radius:12px;border:1px solid #3a342c;background:#141311cc;box-shadow:0 2px 8px #000a}
.night-on .hud b{display:inline-flex;align-items:center;gap:5px;font:400 22px/1 var(--f-display)}.night-on .hud b img{width:20px;height:20px}
.night-on .hud span{font-size:10.5px}
.night-on .kills{top:58px}
.mgl-on .hud{display:none}   /* днём «день N» — заставкой посередине (dayIntro), в углу его нет; ночью угол — счёт тварей */   /* крупное «день N» — правее колонки магов */
.n-compass{left:auto!important;right:10px}   /* компас — справа вверху: слева колонка магов */
/* Заставка нового дня (автор 03.12.2026): затемнение, «день N» с подписью проявляется ниже середины и поднимается в центр;
   под ним часы — часовая медленно доходит до рассвета, номер дня перелистывается (4 → 5); касание — пропустить */
.dayin{position:absolute;inset:0;z-index:20;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:18px;padding:0 16px;
  background:#05060acc;opacity:0;transition:opacity .5s;pointer-events:auto;cursor:pointer}
.dayin.on{opacity:1}.dayin.out{opacity:0;transition:opacity .6s}
.di-txt{text-align:center;opacity:0;transform:translateY(48px);transition:opacity 1s ease-out,transform 1.1s cubic-bezier(.2,.8,.3,1)}
.dayin.in .di-txt{opacity:1;transform:none}
.di-txt b{display:block;font:400 clamp(44px,13vw,64px)/1 var(--f-display);color:var(--bone);text-shadow:0 2px 12px #000}
.di-txt span{display:block;margin-top:8px;font:14px/1.35 var(--f-data);color:#c9b48e;text-shadow:0 1px 4px #000}
.di-ck{width:150px!important;height:150px!important;opacity:0;transform:scale(.92);transition:opacity .7s .35s,transform .9s .35s cubic-bezier(.2,.8,.3,1)}
.dayin.in .di-ck{opacity:1;transform:none}
.di-ck .ck-num{font-size:24px}.di-ck .ck-num b{width:36px;height:36px}
.di-ck .ck-num b.flip{animation:diFlip .5s ease-in-out}
@keyframes diFlip{0%{transform:scaleY(1)}45%{transform:scaleY(0)}55%{transform:scaleY(0)}100%{transform:scaleY(1)}}
@media (prefers-reduced-motion:reduce){.di-txt,.di-ck{transform:none!important;transition:opacity .4s}}
.yi{position:absolute;inset:0;pointer-events:none;z-index:1}
.yi span{position:absolute;width:30px;height:30px;transform:translate(-50%,-100%);display:flex;align-items:center;justify-content:center;border-radius:50% 50% 50% 4px;
  background:radial-gradient(circle at 40% 35%,#e2d2ad,var(--parch) 60%,var(--parch-2));border:1.5px solid #3a2a18;box-shadow:0 2px 5px #000b;rotate:-45deg}
.yi span img{width:20px;height:20px;rotate:45deg}
.yi span.off{filter:grayscale(1) brightness(.6);opacity:.7}
/* голодный гарнизон (автор 03.12.2026): над ним — перечёркнутая пшеница, днём и ночью; булавка тёмно-красная */
.yi span.hg{background:radial-gradient(circle at 40% 35%,#7a2a22,#4a120e 70%);border-color:#1a0806;box-shadow:0 0 8px #c0392b99,0 2px 5px #000b}
.yi span.hg img{filter:grayscale(.3) brightness(.9)}
.yi span.hg2{background:radial-gradient(circle at 40% 35%,#3a1410,#120404 70%);animation:hg2 1.1s ease-in-out infinite}   /* вторая голодная ночь — не выйдет */
@keyframes hg2{0%,100%{box-shadow:0 0 4px #c0392b66,0 2px 5px #000b}50%{box-shadow:0 0 14px #ff3a2acc,0 2px 5px #000b}}
@media (prefers-reduced-motion:reduce){.yi span.hg2{animation:none;box-shadow:0 0 10px #ff3a2acc}}
.yi span.hg::after{content:"";position:absolute;left:50%;top:50%;width:26px;height:3px;border-radius:2px;background:#ff5a4a;box-shadow:0 0 0 1px #2a0806;transform:translate(-50%,-50%) rotate(90deg)}
#dpickBg{position:fixed;inset:0;z-index:11;display:none;background:#05060a;opacity:0;transition:opacity .22s}#dpickBg.on{display:block}#dpickBg.vis{opacity:.6}
#dpick{position:fixed;left:50%;top:50%;z-index:12;display:none;flex-direction:column;gap:6px;width:min(92vw,380px);padding:10px;
  background:linear-gradient(#22201c,#141311);border:2px solid var(--iron-hi);border-radius:12px;box-shadow:0 10px 30px #000e;
  transform:translate(-50%,-50%);opacity:1;transition:transform .26s cubic-bezier(.2,.9,.3,1.15),opacity .2s}
#dpick.from{transform:translate(calc(-50% + var(--fx,0px)),calc(-50% + var(--fy,0px))) scale(.2);opacity:0;transition:transform .22s ease-in,opacity .2s}   /* растёт из нажатой клетки и уходит в неё */
@media (prefers-reduced-motion:reduce){#dpick,#dpick.from{transition:opacity .15s}#dpick.from{transform:translate(-50%,-50%)}}
.dp-f{display:flex;gap:6px;margin-top:2px}.dp-f>*{flex:1;min-height:46px}
.dp-ok{color:#f3e3cf;border:2px solid #0b0a09;border-radius:4px;font:400 16px var(--f-display);background:radial-gradient(circle at 35% 30%,var(--seal-hi),var(--seal) 65%,#4a100c);box-shadow:inset 0 1px 0 #c8584c88}
#dpick.on{display:flex}#dpick h3{margin:0 2px 2px;font:400 19px var(--f-display);color:var(--bone)}
.dp-o{display:flex;align-items:center;gap:8px;min-height:50px;padding:5px 10px;text-align:left;color:var(--bone);border:1px solid #0b0a09;border-radius:4px;
  background:linear-gradient(#2a2622,#1d1a17);box-shadow:inset 0 1px 0 var(--iron-hi)}
.dp-o img{width:30px;height:30px;flex:none}.dp-o span{flex:1;min-width:0}.dp-o b{display:block;font:400 16px/1.15 var(--f-display)}.dp-o small{display:block;font:11.5px var(--f-ui);color:#b8a98a}
.dp-o .d-fx{justify-content:flex-start;margin-top:2px;font-size:12.5px;gap:1px 10px}.dp-o .d-fx img{height:13px!important}
#dpick h3 small{float:right;margin-top:4px;font:12px var(--f-data);color:#8fe36a}
.dp-r{display:flex;gap:6px}.dp-r .dp-o{flex:1;min-width:0}
.dp-me{flex:none;width:64px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:0;color:#b8a98a;border:1px solid #0b0a09;border-radius:4px;
  background:linear-gradient(#2a2622,#1d1a17);box-shadow:inset 0 1px 0 var(--iron-hi)}
.dp-me small{font:10.5px var(--f-ui)}.dp-me b{font:500 17px var(--f-data);color:#8fe36a}
.dp-me.on{color:var(--ink);border-color:#3a2a18;background:radial-gradient(ellipse at 30% 30%,#ddcca6,var(--parch) 55%,var(--parch-2));outline:2px solid var(--flame);outline-offset:-1px}.dp-me.on b{color:#2f5a1e}
.dp-o.on{outline:2px solid var(--flame);outline-offset:-1px}
.d-me{display:block;margin-top:2px;font:600 9.5px var(--f-data);font-style:normal;color:#8fe36a}
.d-slot.past{opacity:.45;filter:saturate(.5)}
/* «Позаниматься?» — на «Дальше», если в этой части у кого-то тренировка (решено автором 03.12.2026: мини-игра по желанию
   за бонус, с одной героиней за часть дня) */
#mgAsk{position:fixed;left:0;right:0;bottom:0;z-index:11;display:none;flex-direction:column;gap:6px;max-width:560px;margin:0 auto;padding:10px 10px calc(12px + env(safe-area-inset-bottom));
  background:linear-gradient(#22201c,#141311);border-top:2px solid var(--iron-hi);border-radius:14px 14px 0 0;box-shadow:0 -6px 18px #000c}
#mgAsk.on{display:flex}#mgAsk h3{margin:0 2px 2px;font:400 19px var(--f-display);color:var(--bone)}#mgAsk p{margin:0 2px 4px;font:12.5px/1.3 var(--f-ui);color:#b8a98a}
.mg-pick{display:flex;align-items:center;gap:8px;min-height:52px;padding:6px 10px;text-align:left;color:var(--ink);border:1px solid #3a2a18;border-radius:4px;
  background:radial-gradient(ellipse at 30% 30%,#ddcca6,var(--parch) 55%,var(--parch-2));box-shadow:inset 0 0 10px #5a40208c}
.mg-pick img{width:30px;height:30px}.mg-pick b{font:400 17px var(--f-display)}.mg-pick small{display:block;font:12px var(--f-ui);color:#3a2a1a}.mg-pick i{margin-left:auto;font:400 13px var(--f-data);font-style:normal;color:#2f5a1e}
.mg-skip{min-height:46px;color:var(--bone);background:linear-gradient(#2a2622,#1d1a17);border:1px solid #0b0a09;border-radius:4px;box-shadow:inset 0 1px 0 var(--iron-hi);font:400 15px var(--f-display)}
#mgWin{position:fixed;inset:0;z-index:12;display:none;flex-direction:column;max-width:560px;margin:0 auto;background:#070a14}
#mgWin.on{display:flex}#mgWin iframe{flex:1;width:100%;border:0;background:#070a14}
#mgWin .b-head b{font:400 18px var(--f-display);color:var(--bone)}#mgWin .b-head small{display:block;font:11.5px var(--f-data);color:#b8a98a}
#mgWin .mg-out{margin-left:auto;font:500 16px var(--f-data);color:#8fe36a}
/* окно «Дела» (автор 03.12.2026: «заголовок и крестик не смотрятся, окно сплошь серое»): шапка — железная балка, как верхняя
   шапка игры; фон — тёплый свет сверху, тень к краям и мелкая фактура камня */
#dela{position:fixed;inset:0;z-index:10;display:none;flex-direction:column;max-width:560px;margin:0 auto;
  background:radial-gradient(ellipse 120% 70% at 50% 0%,#3a3128 0%,#211d18 45%,#0f0e0c 100%);box-shadow:inset 0 0 60px #000c}
#dela::before{content:"";position:absolute;inset:0;pointer-events:none;opacity:.35;mix-blend-mode:overlay;
  background:url("data:image/svg+xml;utf8,%3Csvg xmlns='http://www.w3.org/2000/svg' width='160' height='160'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.9' numOctaves='3' stitchTiles='stitch'/%3E%3CfeColorMatrix values='0 0 0 0 .5 0 0 0 0 .45 0 0 0 0 .38 0 0 0 .9 0'/%3E%3C/filter%3E%3Crect width='160' height='160' filter='url(%23n)'/%3E%3C/svg%3E")}
#dela.on{display:flex}
#dela>*{position:relative}
.d-head{display:flex;align-items:center;gap:10px;padding:8px 10px 8px 14px;min-height:60px;background:linear-gradient(#2e2b27,#1a1816);
  border-bottom:2px solid #0b0a09;box-shadow:inset 0 1px 0 var(--iron-hi),0 3px 10px #000a}
.d-head h2{margin:0;flex:1;font:400 26px/1 var(--f-display);color:var(--bone);text-shadow:0 1px 3px #000}
.d-head h2 small{display:block;margin-top:3px;font:12px var(--f-data);color:#b8a98a;text-shadow:none}
.d-x{flex:none;width:42px;height:42px;padding:0;display:flex;align-items:center;justify-content:center;border-radius:50%;color:var(--bone);font:400 20px/1 var(--f-display);
  background:radial-gradient(circle at 40% 32%,#3a3631,#1c1a17 70%);border:2px solid #0b0a09;box-shadow:inset 0 1px 0 var(--rivet),0 2px 6px #000c}
#dela .b-body{flex:1;min-height:0;overflow-y:auto;padding:10px 10px 6px}
.d-foot{flex:none;display:flex;padding:8px 10px calc(10px + env(safe-area-inset-bottom));background:linear-gradient(#0f0e0c00,#0f0e0c 40%)}
.d-foot .dp-ok{flex:1;min-height:50px;font-size:18px}
.d-card{margin:0 0 8px;padding:8px 10px;color:var(--ink);border:1px solid #3a2a18;border-radius:3px;background:radial-gradient(ellipse at 40% 30%,#d9c8a1,var(--parch) 60%,var(--parch-2));box-shadow:inset 0 0 10px #5a40208c}
.d-card h3{margin:0 0 4px;font:400 19px/1.1 var(--f-display);display:flex;align-items:baseline;gap:8px}
.d-card.f{display:flex;gap:10px;align-items:flex-start}.d-main{flex:1;min-width:0}
.d-face{flex:none;position:relative;width:78px;height:78px;margin-top:2px;border:2px solid #2a1d12;outline:1px solid var(--c);border-radius:3px;overflow:hidden;background:#141210;box-shadow:0 2px 6px #0008,inset 0 0 0 1px #000}
.d-left{flex:none;width:78px;display:flex;flex-direction:column;gap:5px}
.d-st{display:flex;flex-direction:column;gap:1px;padding:4px 5px;border-radius:3px;background:#3a2a1814;box-shadow:inset 0 0 0 1px #3a2a1830}
.d-st p{margin:0;display:flex;align-items:baseline;gap:3px;font:10.5px/1.25 var(--f-data);color:#6a5030;white-space:nowrap}
.d-st b{margin-left:auto;font-weight:700;color:#2a1d12}.d-st em{font-style:normal;color:#2f7a1e;font-size:9.5px;margin-left:1px}.d-st small{font-size:9px;color:#8a7050}
.d-st .rk{justify-content:center;margin-top:1px;font:italic 10.5px/1.15 var(--f-ui);color:#5a4020;white-space:normal;text-align:center}
/* сытость и настроение — значок и полоса, без слов (автор 03.12.2026: «иконку еды… и настроению тоже, чтобы текст убрать»);
   слово — в подсказке и для чтения с экрана */
.d-st .bw{align-items:center;gap:4px;margin:2px 0}.d-st .bw img{flex:none;width:15px;height:15px;object-fit:contain;filter:drop-shadow(0 1px 1px #0006)}
.d-st .bw i{position:relative;display:block;flex:1;height:7px;margin:0 6px 0 4px;background:#14110e}
/* полосы в стиле этера (автор 03.12.2026: «плашки с едой и настроением стилизовать»): та же железная рамка с костяными
   торцами (ui/bars/frame.webp), тоньше; заливки нарисовал Codex — мёд (сытость) и розовое свечное (настроение) */
.d-st .bw i::before{content:"";position:absolute;inset:-3px -6px;border-style:solid;border-width:0 7px;border-image:url(./ui/bars/frame.webp) 0 62 fill/0 7px stretch;pointer-events:none}
.d-st .bw img.cnd{width:16px;height:25px;object-fit:contain;object-position:50% 100%;margin-top:-4px}
.d-st .bw:has(img.cnd){align-items:flex-end}.d-st .bw img.cnd+i{margin-bottom:7px}   /* полоса — на уровне подсвечника, а не посреди высокой свечи */   /* свеча — на холсте с запасом вверх: растёт, не сдвигая полосу */
.d-st .md.brk u{background:url(./ui/bars/mood.webp) 0 50%/auto 100% repeat-x;filter:grayscale(1) brightness(.75)}
.d-st .bw u,.d-st .bw s{position:absolute;top:0;bottom:0;left:0}.d-st .bw s{opacity:.4}
.d-st .sat u,.d-st .sat s{background:url(./ui/bars/sat.webp) 0 50%/auto 100% repeat-x}.d-st .md u,.d-st .md s{background:url(./ui/bars/mood.webp) 0 50%/auto 100% repeat-x}
/* туман у портрета (автор 03.12.2026: «чем хуже настроение, тем гуще туман по бокам»): картина Codex, чёрное — прозрачно
   (screen); плотность — fogOf() в коде: от настроения 75 (нет) до 0 и срыва (полный), гуще — и ближе к лицу */
.d-fog{position:absolute;inset:0;pointer-events:none;background:url(./ui/fog.webp) center/cover;mix-blend-mode:screen;transition:opacity .5s,transform .5s}
.d-face img.pf-velaina{transform:scaleX(-1)}.mgl-a img.pf-velaina{transform:scale(-1.25,1.25)}
.d-face img{display:block;width:100%;height:100%;object-fit:cover}
.d-face em{position:absolute;left:0;right:0;bottom:0;padding:1px 2px;font:9.5px/1.3 var(--f-data);font-style:normal;text-align:center;color:#e8dcc0;background:linear-gradient(#0000,#000c 45%)}
.d-card h3 small{margin-left:auto;font:11.5px var(--f-data);color:#5a4020}
.d-row{display:flex;align-items:center;gap:6px;font:12px var(--f-data);color:#3a2a1a;margin:2px 0}
.d-row img{width:16px;height:16px}
/* плашки этера и усталости (Codex 03.12.2026, ./ui/bars/): рамка — железо с костяными торцами, тянется по середине (border-image);
   у <i> прозрачная рамка = отступы до жёлоба, поэтому проценты заливки считаются от жёлоба, а сама рамка — в ::before */
.d-row .d-ic{width:16px;height:19px;object-fit:contain;flex:none;filter:drop-shadow(0 1px 1px #0006)}
.d-row i{flex:1;min-width:0;height:22px;box-sizing:border-box;border:solid transparent;border-width:5px 12px;position:relative;background:none}
.d-row i::before{content:"";position:absolute;inset:-5px -12px;border-style:solid;border-width:0 14px;border-image:url(./ui/bars/frame.webp) 0 62 fill/0 14px stretch;pointer-events:none}
/* цифры — поверх плашки, светлым по тёмному жёлобу: сейчас → к вечеру, мелко — запас или ночь */
.d-val{position:absolute;inset:-5px -12px;z-index:1;display:flex;align-items:center;justify-content:center;gap:4px;pointer-events:none;white-space:nowrap;
  font:600 11px/1 var(--f-data);color:#f6ead0;letter-spacing:.02em;text-shadow:0 0 2px #000,0 1px 2px #000,0 0 4px #000c;
  background:none}
/* подложка под числами (автор 03.12.2026: «задний фон для циферок, чтобы текст не плыл») — тёмная плашка по размеру текста */
/* плашка — параллелограмм (автор 03.12.2026: «овал на параллелограм»), наклон — в ::before, чтобы цифры стояли прямо */
/* потом (автор 03.12.2026): «штриховка явнее, края уходят в opacity — переходят в задний фон полноценно»: тёмная середина под
   цифрами, поверх — косая штриховка этерным цветом, слева и справа плашка растворяется в полосе (mask), без рамки */
.d-pill{display:inline-flex;align-items:center;gap:4px;padding:2px 34px;font-weight:600;position:relative;isolation:isolate}
.d-pill::before{content:"";position:absolute;inset:-1px 0;z-index:-1;transform:skewX(-20deg);
  background:repeating-linear-gradient(-60deg,#7eeaff59 0 1.6px,#0000 1.6px 4.6px),linear-gradient(90deg,#0a0908 0%,#0d0b09f2 50%,#0a0908 100%);
  -webkit-mask-image:linear-gradient(90deg,#0000,#000 24%,#000 76%,#0000);mask-image:linear-gradient(90deg,#0000,#000 24%,#000 76%,#0000)}
.d-val em{font-style:normal;color:#e8c45a}.d-val small{font-size:9.5px;font-weight:400;color:#cdbf9f;margin-left:2px}
.d-row i u,.d-row i s{position:absolute;top:0;bottom:0;text-decoration:none;background:url(./ui/bars/ether.webp) 0 50%/auto 100% repeat-x;box-shadow:0 0 4px #4fe3ff66}
/* прирост и убыль этера за день — прозрачностью (автор 03.12.2026: «не через параллелограмм — прозрачностью»; штриховка снята):
   та же заливка этера, прирост — полупрозрачный за сплошным, убыль — сплошное тает до прозрачного в той части, что уйдёт */
.d-row:not(.t) i s{background:url(./ui/bars/ether.webp) 0 50%/auto 100% repeat-x;opacity:.42;box-shadow:none}
/* без шва (автор 03.12.2026: «что за полоска у этера справа?» — картинка заливки уже полосы, повтор давал тёмную черту):
   одна картинка на весь жёлоб, узор привязан к жёлобу — заливка и прирост его обрезают, а не сжимают */
.d-row:not(.t) i u{background-repeat:no-repeat;background-size:calc(10000% / max(var(--f, 100), .1)) 100%}
.d-row:not(.t) i s{background-repeat:no-repeat;background-size:calc(10000% / max(var(--w, 100), .1)) 100%;background-position:calc(var(--l, 0) / max(100 - var(--w, 0), .1) * 100%) 50%}
.d-row i u{left:0}.d-row i s{background-image:url(./ui/bars/ether_forecast.webp);box-shadow:none}
.d-row.t i{display:flex;gap:1px}
.d-row.t i b{flex:1;position:relative;background:url(./ui/bars/seg_off.webp) 0 0/100% 100%}
.d-row.t i b u{inset:0;background:url(./ui/bars/seg_on.webp) 0 0/100% 100%;clip-path:inset(0 calc(100% - var(--p) * 100%) 0 0);box-shadow:none}
.d-row.t i b s{inset:0;background:url(./ui/bars/seg_on.webp) 0 0/100% 100%;clip-path:inset(0 calc(100% - var(--b) * 100%) 0 calc(var(--a) * 100%));box-shadow:none}
.d-row.t i b s.up{animation:tirePulse 1.1s ease-in-out infinite}.d-row.t i b s.dn{opacity:.3;filter:grayscale(.6)}
@keyframes tirePulse{0%,100%{opacity:.25;filter:brightness(1)}50%{opacity:1;filter:brightness(1.35) drop-shadow(0 0 3px #ff6a40)}}
@media (prefers-reduced-motion:reduce){.d-row.t i b s.up{animation:none;opacity:.6}}
.d-pill .up{color:#8fe36a;margin-left:-1px}.d-pill .sl{color:#8a7f6a;margin:0 1px}
.d-slots{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px;margin-top:6px}
.d-slot{min-height:62px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:1px;padding:3px;color:var(--bone);
  background:linear-gradient(#2a2622,#1d1a17);border:1px solid #0b0a09;border-radius:3px;box-shadow:inset 0 1px 0 var(--iron-hi)}
.d-slot small{font:10.5px var(--f-data);color:#a8997c}.d-slot b{font:400 13.5px/1.05 var(--f-display);text-align:center}.d-slot img{width:28px;height:28px}
.d-slot:disabled{opacity:.55}
/* клетки дел — рамка и цвет по делу (автор 03.12.2026: «рамки и цвета подобрать»): отдых — лунно-сизый, запас этера —
   бирюзовый, отработка — золотой; полоска цвета сверху, значок в кольце того же цвета; текущая часть дня — рамкой цвета дела */
.d-slot{position:relative;overflow:hidden;border-radius:6px;border:1px solid #120f0b;--ac:#8f9bc9;--t1:#2a2930;--t2:#18171c;
  background:linear-gradient(180deg,var(--t1),var(--t2));box-shadow:inset 0 1px 0 #ffffff12,inset 0 0 0 1px #0008,0 2px 4px #0007}
.d-slot.a-train{--ac:#5fd0e6;--t1:#1d3136;--t2:#121b1e}.d-slot.a-drill{--ac:#e8c45a;--t1:#33291a;--t2:#1d170f}
.d-slot::before{content:"";position:absolute;left:0;right:0;top:0;height:3px;background:var(--ac);opacity:.85;box-shadow:0 0 6px var(--ac)}
.d-slot>img{border-radius:50%;padding:2px;background:radial-gradient(circle,#0000 55%,#00000080);box-shadow:0 0 0 1.5px color-mix(in srgb,var(--ac) 70%,transparent),0 0 8px color-mix(in srgb,var(--ac) 35%,transparent)}
.d-slot b{color:color-mix(in srgb,var(--ac) 35%,#f1e6c8)}
/* без подписей (автор 03.12.2026: «убрать текст названия в занятиях»): дело — по значку и цвету, название — в подсказке и в меню.
   Часть дня — фоном клетки (автор 03.12.2026: значок солнца на маленьких экранах наезжал на значок дела — «задний фон под время
   суток»): утро — синева с розово-золотым рассветом слева внизу, день — ясная лазурь с солнцем сверху, вечер — лилово-багровый
   закат справа внизу; внизу тёмная полоса земли — под строкой «что даст». Цвет дела — полоска сверху, кольцо значка, рамка. */
.d-slot{min-height:66px;padding-top:8px}.d-slot>img{width:34px;height:34px;margin:-2px 0 5px}   /* значок выше, от строки «что даст» — отступ (автор 03.12.2026) */
/* небо — картины Codex (03.12.2026, ./ui/sky/, исходники и нарезка — «Арты/Оборона — небо дел 2026-12-03/»): одна застава
   на холме, меняется свет; утро прижато влево (солнце у левого края), вечер — вправо; сверху лёгкое затемнение и тёмная земля
   внизу — под значком и цифрами */
.d-slot.p0,.d-slot.p1,.d-slot.p2{background:linear-gradient(0deg,#0b0a0cd9 0,#0b0a0c66 28%,#0000 50%,#0b0a0c40 100%),var(--sky)}
.d-slot.p0{--sky:url(./ui/sky/morning.webp) 0% 100%/cover,#3e3a56}
.d-slot.p1{--sky:url(./ui/sky/day.webp) 50% 100%/cover,#24506e}
.d-slot.p2{--sky:url(./ui/sky/evening.webp) 100% 100%/cover,#4a1f3c}
.d-slot.now{border-color:var(--ac);box-shadow:inset 0 1px 0 #ffffff12,0 0 0 1px var(--ac),0 0 10px color-mix(in srgb,var(--ac) 45%,transparent)}
.d-fx{display:flex;flex-wrap:wrap;justify-content:center;gap:1px 6px;margin-top:2px;font:600 9.5px/1.15 var(--f-data);white-space:nowrap}
.d-fx i{font-style:normal;display:inline-flex;align-items:center;gap:2px}.d-fx img{width:auto!important;height:10px!important}
.d-fx .e.c{color:#ff8a7a}.d-fx .e.c img{filter:hue-rotate(160deg) saturate(1.4)}   /* цена этером — красным флаконом */
.d-short{font:600 10px var(--f-data);font-style:normal;color:#ff8a7a;margin-top:2px}.d-slot.short>img{opacity:.45;filter:grayscale(.7)}
.d-pill .dn{color:#ff8a7a;margin-left:-1px}
.d-row:not(.t) i s.loss{opacity:.28;filter:saturate(.6)}   /* убудет за день — бледнее прироста */
.d-fx .e{color:#6fe0f2}.d-fx .e.dr{color:#f2d16a}.d-fx .t{color:#e07a5f}.d-fx .t.ok{color:#9fcf7a}
.d-note{margin:4px 2px 0;font:12px/1.35 var(--f-ui);color:#b8a98a}.d-note b{color:var(--flame);font-weight:500}
.d-why{font:11.5px var(--f-ui);color:#8a1d14;margin-top:4px}
`;

/* Часы дня: круг 100×100, ночь сверху (120°), утро → день → вечер по часовой; в каждом отрезке — по точке на мага:
   заливка — дело, обводка — цвет мага; спит весь день — тёмная точка. */
const pt = (deg, r) => { const a = deg * Math.PI / 180; return [50 + r * Math.sin(a), 50 - r * Math.cos(a)]; };
const arc = (a0, a1, r, fill) => { const [x0, y0] = pt(a0, r), [x1, y1] = pt(a1, r);
  return `<path d="M50 50L${x0.toFixed(1)} ${y0.toFixed(1)}A${r} ${r} 0 ${a1 - a0 > 180 ? 1 : 0} 1 ${x1.toFixed(1)} ${y1.toFixed(1)}Z" fill="${fill}"/>`; };
/* Слои часов (автор 02.12.2026: «в стиле макета, со стрелками», в левом верхнем углу): циферблат — картинка Carbon
   (./ui/clock_dial.png; нет её — простой SVG), поверх — точки дел, стрелки (картинки-квадраты с осью в центре,
   остриём вверх — ./ui/clock_hour.png, ./ui/clock_min.png), над ними ось-бляха (./ui/clock_hub.png) и номер дня. */
const ACT_ART = k => `./ui/act_${k}.png`;   // жетоны занятий (Carbon, бриф 3)
const ART = { act_rest: ACT_ART("rest"), act_train: ACT_ART("train"), act_drill: ACT_ART("drill"), act_sleep: ACT_ART("sleep"), dial: "./ui/clock_dial.png", hub: "./ui/clock_hub.png", sun: "./ui/clock_sun.png", moon: "./ui/clock_moon.png", hour: "./ui/clock_hour.png", min: "./ui/clock_min.png" }, artOk = {};   // режет ../../Арты/Оборона — часы 2026-12-02/вырезать.py
const SECT = [[60, 140, "#b98a3a"], [140, 220, "#a4752e"], [220, 300, "#7e4e26"]];   // утро, день, вечер; ночь — от −60 до 60
function faceSvg() {
  const R = 42; let s = `<svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="47" fill="#1c1a17" stroke="#7d6a44" stroke-width="3"/>`;
  s += arc(-60, 60, R, "#2c2645");
  SECT.forEach(([a0, a1, f]) => { s += arc(a0, a1, R, f); });
  for (const a of [-60, 60, 140, 220]) { const [x, y] = pt(a, R); s += `<line x1="50" y1="50" x2="${x.toFixed(1)}" y2="${y.toFixed(1)}" stroke="#1c1a17" stroke-width="2"/>`; }
  const [mx, my] = pt(0, 34); s += `<path d="M${mx + 3} ${my - 6}a7 7 0 1 0 4 11 5.5 5.5 0 1 1-4-11z" fill="#d9d2f2"/>`;
  return s + `</svg>`;
}
/* Кружки дел на часах: жетон занятия (./ui/act_*.png, Carbon по макету: кровать, склянка, круг с циркулем, сон без сил;
   нет картинки — заливка цветом), поверх — обводка цветом мага; без сил — пунктир. */
/* Десять часов ночи — десять обозов: деления у обода ночного сектора (каждые 12°); прошедшие — золотые. */
function ticksSvg(lit) {
  let s = `<svg viewBox="0 0 100 100" aria-hidden="true">`;
  for (let k = 1; k < 10; k++) { const a = 300 + 12 * k, [x0, y0] = pt(a, 39.5), [x1, y1] = pt(a, 43), on = k <= lit;
    s += `<line x1="${x0.toFixed(1)}" y1="${y0.toFixed(1)}" x2="${x1.toFixed(1)}" y2="${y1.toFixed(1)}" stroke="#0b0a09" stroke-width="2.6" stroke-linecap="round"/>`
      + `<line x1="${x0.toFixed(1)}" y1="${y0.toFixed(1)}" x2="${x1.toFixed(1)}" y2="${y1.toFixed(1)}" stroke="${on ? "#f2d16a" : "#9a95a8"}" stroke-width="1.3" stroke-linecap="round"/>`; }
  return s + `</svg>`;
}
function dotsSvg(day, cols) {
  let s = `<svg viewBox="0 0 100 100" aria-hidden="true">`; const n = cols.length, R = 5.2;
  SECT.forEach(([a0, a1], k) => { const mid = (a0 + a1) / 2;
    for (let i = 0; i < n; i++) { const [x, y] = pt(mid + (i - (n - 1) / 2) * 24, 28), act = day.sleep[i] ? "sleep" : day.plan[i][k];
      const X = x.toFixed(1), Y = y.toFixed(1);
      s += artOk["act_" + act] ? `<image href="${ACT_ART(act)}" x="${(x - R).toFixed(1)}" y="${(y - R).toFixed(1)}" width="${2 * R}" height="${2 * R}"/>`
        : `<circle cx="${X}" cy="${Y}" r="${R}" fill="${act === "sleep" ? "#000a" : ACT_COL[act]}"/>`;
      s += `<circle cx="${X}" cy="${Y}" r="${R}" fill="none" stroke="${cols[i]}" stroke-width="1.5"${act === "sleep" ? ` stroke-dasharray="2 1.6"` : ""}/>`; } });
  return s + `</svg>`;
}
const handSvg = (len, w, tip) => `<svg viewBox="0 0 100 100" aria-hidden="true"><path d="M50 58L${50 - w} 50L${50 - w * 0.6} ${50 - len + tip}L50 ${50 - len}L${50 + w * 0.6} ${50 - len + tip}L${50 + w} 50Z" fill="#2a2622" stroke="#d8c9a6" stroke-width="1.3" stroke-linejoin="round"/><circle cx="50" cy="50" r="${w + 1}" fill="#2a2622" stroke="#d8c9a6" stroke-width="1.3"/></svg>`;
const handEl = (k, cls) => artOk[k] ? `<img class="ck-hand ${cls}" src="${ART[k]}" alt="">` : `<div class="ck-hand ${cls}">${k === "hour" ? handSvg(27, 3.4, 9) : handSvg(40, 2.2, 7)}</div>`;

/* G — что интерфейсу нужно от поля:
   $, icon(name) — значок заставы; phase() — "day" | "night" | "over"; dayN(), N() — тварей этой ночью; sides() — ["N", …];
   sidePoint(side) — [x, z] клетки поля, откуда идут; project(x, z) — [sx, sy, behind] в пикселях поля;
   mages() — маги на поле { name, col, E, max }; heroes() — маги забега; day() — план дня; G0(i) — мл → этер мага i;
   toNight() — начать ночь; firstDays() — показывать ли вводную. */
export function initUI(G) {
  const $ = G.$, stage = $("stage");
  const st = document.createElement("style"); st.textContent = CSS; document.head.appendChild(st);
  if (/(^|[?&])(отладка|debug)/.test(decodeURIComponent(location.search))) stage.classList.add("dbg");
  const thr = document.createElement("div"); thr.className = "thr"; stage.appendChild(thr);
  const toastBox = document.createElement("div"); toastBox.className = "toast"; toastBox.setAttribute("aria-live", "polite");
  toastBox.innerHTML = "<p></p>"; stage.appendChild(toastBox); const toastP = toastBox.firstChild;
  const ck = document.createElement("div"); ck.className = "ck"; stage.appendChild(ck);
  const cgo = document.createElement("div"); cgo.className = "cgo"; stage.appendChild(cgo);   // «К бою» — сургуч слева внизу, под большим пальцем
  for (const k in ART) { const im = new Image(); im.onload = () => { artOk[k] = true; lastClock = ""; renderClock(); }; im.src = ART[k]; }
    const dela = document.createElement("div"); dela.id = "dela"; dela.setAttribute("role", "dialog"); dela.setAttribute("aria-modal", "true"); dela.setAttribute("aria-label", "Дела магов");
  $("app").appendChild(dela);
  let morningAt = 0, toastT = 0, lastClock = "";

  function toast(h) {
    clearTimeout(toastT); if (!h) { toastP.classList.remove("on"); return; }
    toastP.innerHTML = h; toastP.classList.add("on");
    const len = toastP.textContent.length; toastT = setTimeout(() => toastP.classList.remove("on"), Math.min(9000, 2500 + len * 45));
  }
  /* Часы собираются один раз (и заново — когда догрузилась картинка), дальше меняются только точки, номер,
     медальон и подпись: так стрелки доворачивают плавно, а солнце и луна сменяются затуханием. */
  let artKey = "";
  function buildClock() {
    artKey = Object.keys(artOk).sort().join();
    const med = artOk.sun && artOk.moon ? `<img class="ck-med sun" src="${ART.sun}" alt=""><img class="ck-med moon" src="${ART.moon}" alt="">`
      : artOk.hub ? `<img src="${ART.hub}" alt="">` : "";
    ck.innerHTML = `<button type="button" class="ck-dial${artOk.dial ? " img" : ""}${artOk.sun && artOk.moon ? " med" : ""}" id="ckDial">`
      + (artOk.dial ? `<img src="${ART.dial}" alt="">` : faceSvg()) + `<span class="ck-ticks"></span><span class="ck-dots"></span>`
      + handEl("hour", "ck-h") + handEl("min", "ck-m") + med + `<span class="ck-num"><b></b></span></button>`;
    $("ckDial").onclick = () => G.phase() === "day" ? openDela() : toast("Ночью дела не меняют — план дня уже в силе. Утром — новый.");
  }
  /* Маги колонкой слева сверху (автор 03.12.2026: «список магов с их занятиями слева наверху, чтобы в часах их не было»):
     строка на мага — кружок с буквой в его цвете и три клетки дел (утро, день, вечер); текущая часть обведена, прошедшие
     бледнее; без сил — «спит». Касание — окно «Дела». Ночью скрыта: маги — карточками внизу. */
  const mgl = document.createElement("button"); mgl.type = "button"; mgl.className = "mgl"; stage.appendChild(mgl);
  mgl.onclick = () => G.phase() === "day" ? openDela() : null;
  function renderMages(d, day, free) {
    stage.classList.toggle("mgl-on", day); if (!day) { mgl.innerHTML = ""; return; }
    const done = d.done || 0;
    mgl.setAttribute("aria-label", `Дела магов на день${free ? " — все отдыхают" : ""}. Касание — изменить`);
    /* портрет мага с его настроением (тот же, что в «Делах», zastava-faces.js), без подписи (автор 03.12.2026); нет картинки — буква */
    const hs = G.heroes();
    mgl.innerHTML = G.mages().map((m, i) => { const f = forecast(hs[i], d.plan[i].slice(done), m.E, m.max, G.G0(i)), face = moodFace(f, d.sleep[i]), fu = faceUrl(m.name, face);
      return `<span class="mgl-r"><i class="mgl-a" style="border-color:${m.col};color:${m.col}" title="${m.name} — ${FACE_RU[face]}">${fu ? `<img class="${PF[m.name] || ""}" src="${fu}" alt="${m.name}" onerror="this.replaceWith('${m.name[0]}')">` : m.name[0]}</i>`
      + (d.sleep[i] ? `<span class="mgl-z">спит</span>` : d.plan[i].map((a, k) => `<span class="mgl-c${k === done ? " now" : k < done ? " past" : ""}" title="${SLOT_RU[k]}: ${ACTS[a]}">`
        + (artOk["act_" + a] ? `<img src="${ACT_ART(a)}" alt="">` : `<u style="background:${ACT_COL[a]}"></u>`) + `</span>`).join("")) + `</span>`; }).join("");
  }
  const mgn = document.createElement("div"); mgn.className = "mgn"; mgn.setAttribute("aria-label", "Маги: этер и сбор круга"); stage.appendChild(mgn);
  /* ночная колонка: строится раз в ночь (nightMages), каждый кадр HUD — только кольцо, число и полоса (nightTick) */
  function nightMages() {
    const hs = G.heroes(), w = G.ward && G.ward();
    mgn.innerHTML = G.mages().map((m, i) => { const h = hs[i] || {}, f = { mood0: h.mood ?? 60, broken: !!h.broken, tire0: h.tire || 0, tireNight: h.tire || 0 },
        face = moodFace(f, false), fu = faceUrl(m.name, face);
      return `<span class="mgn-r" style="--c:${m.col}" title="${m.name}"><i class="mgn-a">${fu ? `<img class="${PF[m.name] || ""}" src="${fu}" alt="${m.name}">` : `<b>${m.name[0]}</b>`}</i><span class="mgn-e"><b></b><i><u></u></i></span></span>`; }).join("")
      + (w ? `<span class="mgn-r ward" title="Страж — бьёт сам, кто ближе к крепости"><i class="mgn-a"><img src="./ui/r_tower.png" alt="Страж"></i><span class="mgn-e"><b></b><i><u></u></i></span></span>` : "");
    nightTick();
  }
  function nightTick() {
    if (!stage.classList.contains("night-on")) return;
    const rows = mgn.querySelectorAll(".mgn-r"), w = G.ward && G.ward();
    [...G.mages(), ...(w ? [w] : [])].forEach((m, i) => { const r = rows[i]; if (!r) return;
      const p = m.job && m.dur > 0 ? Math.max(0, Math.min(1, 1 - m.busy / m.dur)) : 0;
      r.style.setProperty("--p", p.toFixed(3)); r.classList.toggle("low", m.E < 50);
      r.querySelector("b").textContent = fmt(m.E); r.querySelector("u").style.width = (100 * Math.max(0, m.E) / m.max).toFixed(1) + "%"; });
  }
  function renderClock() {
    const ph = G.phase(), day = ph === "day";
    if (!G.day()) return;   // картинки часов догрузились раньше, чем начался забег
    const d = G.day(), cols = G.mages().map(m => m.col), key = ph + G.dayN() + JSON.stringify(d) + G.N() + Object.keys(artOk).join();
    if (key === lastClock) return; lastClock = key;
    const free = d.plan.every(p => p.every(a => a === "rest"));
    /* внизу — одна кнопка (решено автором 03.12.2026): пока день не прошёл — «Дальше» (пропустить утро, день, вечер),
       после вечера на её месте — «К бою» */
    const done = d.done || 0, PART = ["утро", "день", "вечер"];
    cgo.innerHTML = !day ? "" : done < 3
      ? `<button type="button" class="ck-next" id="next" aria-label="Дальше: пропустить ${PART[done]}"><span>Дальше<small>${PART[done]}, ${G.partH(done)} ч</small></span><i aria-hidden="true">›</i></button>`
      : `<button type="button" class="ck-go" id="go"><img src="${G.icon("moon")}" alt=""><span>К бою<small>${fmt(G.N())}</small></span></button>`;
    if (day && done < 3) $("next").onclick = () => { closeDela(); G.skip(); };
    else if (day) $("go").onclick = () => { closeDela(); G.toNight(); };
    const fresh = Object.keys(artOk).sort().join() !== artKey || !ck.firstChild;
    if (fresh) buildClock();
    const dial = $("ckDial");
    dial.setAttribute("aria-label", day ? `Часы: день ${G.dayN()}, ${done < 3 ? PART[done] : "вечер прошёл"}. Касание — дела магов` : "Часы: идёт ночь");
    dial.classList.toggle("night", !day);
    dial.querySelector(".ck-dots").innerHTML = "";   // дела магов — не на часах, а колонкой слева сверху (автор 03.12.2026)
    renderMages(d, day, free);
    dial.querySelector(".ck-num b").textContent = G.dayN();
    hands(true);
  }
  /* Стрелки — по часам суток (автор 03.12.2026: «ночь — 10 часов, 10 обозов; часы под обозы, но чтобы стрелки двигались»).
     Сутки с рассвета: утро, день, вечер (часы частей — G.partH), потом ночь NIGHT_H часов. Часовая идёт по своему сектору
     (утро 60–140°, день 140–220°, вечер 220–300°, ночь 300–420°), минутная — круг за час: днём на «Дальше» прокручивает
     столько кругов, сколько часов в части, ночью круг — один обоз (час ночи — доля перебитых тварей, G.prog()).
     Стрелки не прыгают: каждый кадр догоняют цель плавно и только вперёд. */
  const NIGHT_H = 10;
  let hourD = null, minD = 0, lastT = 0, litN = -1;
  function clockTarget() {
    const d = G.day() || {}, done = d.done || 0, ph = [0, 1, 2].map(p => G.partH(p)), dayH = ph[0] + ph[1] + ph[2];
    const SEG = [[0, ph[0], 60, 140], [ph[0], ph[0] + ph[1], 140, 220], [ph[0] + ph[1], dayH, 220, 300], [dayH, dayH + NIGHT_H, 300, 420]];
    /* днём — треть текущей части, а не её начало (автор 03.12.2026: на границе секторов часовая сливается с линией, а минутная
       на целом часе стоит ровно на 12 — на луне циферблата, её не видно); вечер пролистан — ближе к концу вечера, до «К бою» */
    const start = ph.slice(0, done).reduce((a, b) => a + b, 0);
    const hrs = G.phase() !== "day" ? dayH + NIGHT_H * G.prog() : done < 3 ? start + ph[done] / 3 : dayH - ph[2] / 6;
    const [h0, h1, a0, a1] = SEG.find(q => hrs <= q[1]) || SEG[3];
    const turn = (G.dayN() - 1);   // сутки назад — полный круг часовой и 24 круга минутной
    /* минутная днём — на целом часе, ровно на 12 (автор 03.12.2026: «на 12», как к концу заставки дня) */
    const minH = G.phase() !== "day" ? hrs : Math.round(hrs);
    /* часовая днём — ровно на 3, 6, 9 (автор 03.12.2026: «чтобы часы показывали время ровно: 12, 3, 6, 9»): утро — 3 (90°),
       день — 6 (180°), вечер — 9 (270°), вечер пролистан — 10 (300°, граница ночи); ночью идёт по ночному сектору к 12 и дальше */
    if (G.phase() === "day") return { hour: turn * 360 + [90, 180, 270, 300][Math.min(3, done)], min: (turn * (dayH + NIGHT_H) + minH) * 360 };
    return { hour: turn * 360 + a0 + (a1 - a0) * (h1 > h0 ? (hrs - h0) / (h1 - h0) : 0), min: (turn * (dayH + NIGHT_H) + minH) * 360 };
  }
  function hands(force) {
    const h = ck.querySelector(".ck-h"), m = ck.querySelector(".ck-m"); if (!h) return;
    const t = clockTarget(), now = performance.now(), dt = Math.min(0.1, (now - (lastT || now)) / 1000); lastT = now;
    if (hourD === null || t.hour < hourD - 0.5 || t.min < minD - 0.5) { hourD = t.hour; minD = t.min; }   // новый забег — сразу на место
    else { const k = 1 - Math.exp(-dt * 4); hourD += (t.hour - hourD) * k; minD += (t.min - minD) * k;
      if (t.hour - hourD < 0.05) hourD = t.hour; if (t.min - minD < 0.05) minD = t.min; }
    h.style.transform = `rotate(${hourD.toFixed(2)}deg)`; m.style.transform = `rotate(${minD.toFixed(2)}deg)`;
    const lit = G.phase() !== "day" ? Math.floor(NIGHT_H * G.prog() + 1e-6) : 0;   // сколько ночных часов (обозов) прошло
    if (lit !== litN || force) { litN = lit; const tk = ck.querySelector(".ck-ticks"); if (tk) tk.innerHTML = ticksSvg(lit); }
  }
  /* Что даёт дело за отрезок — под его названием: этер (флакон) и усталость (гиря). Отдых — доля запаса этим магом в этерах. */
  function actFx(a, m, i, de) {   // de — этер этого отрезка по прогнозу дня (отдых у полного не вернёт ничего); нет — по запасу
    const e = a === "rest" ? `+${fmt(de != null ? de : REST * m.max)}` : a === "train" ? `+${fmt(TRAIN_ML * G.G0(i))} запас` : `+${Math.round(DRILL_K * 100)} % сбор`;
    const t = a === "rest" ? `−${TIRE.rest}` : `+${TIRE.slot}`, vial = `<img src="./ui/bars/icon_vial.webp" alt="">`, wt = `<i class="t${a === "rest" ? " ok" : ""}"><img src="./ui/bars/icon_weight.webp" alt="">${t}</i>`;
    if (a === "rest") return `<span class="d-fx"><i class="e">${vial}${e}</i>${wt}</span>`;
    /* тренировка тратит этер (автор 03.12.2026): сначала цена — флакон красным, потом польза */
    return `<span class="d-fx"><i class="e c" title="тратит этер">${vial}−${fmt(de != null ? -de : COST * m.max)}</i>${wt}<i class="e${a === "drill" ? " dr" : ""}">${e}</i></span>`;
  }
  /* Характеристики под портретом (автор 03.12.2026: «под портретами — текущие характеристики»; потом: «сытость обязательно,
     настроение надо, сеть не надо — макс запас уже виден, сбор надо, ранг — вместе с прокачкой, уровень со специальностью»).
     Сбор — скорость каста, Э/с (поток × G × отработку); зелёным — прибавка дня. Сытость и настроение — словом и полоской,
     к вечеру — бледнее (полупрозрачный хвост, как этер). Уровень и школа — справа от имени. Ранг — внизу (до прокачки). */
  const bar = (cls, v0, v1, max = 100) => { const a = Math.max(0, Math.min(1, v0 / max)), b = Math.max(0, Math.min(1, v1 / max));
    return `<i class="${cls}"><u style="width:${(Math.min(a, b) * 100).toFixed(0)}%"></u><s style="left:${(Math.min(a, b) * 100).toFixed(0)}%;width:${(Math.abs(b - a) * 100).toFixed(0)}%"></s></i>`; };
  /* значок настроения — выбирается (автор 03.12.2026: «сердце не будет смотреться как влюблённость? — закажи все три»):
     heart, candle, mask, cloud; для сравнения — ?mood=candle в адресе */
  const MOOD_ICON = (["heart", "candle", "mask", "cloud"].includes(new URLSearchParams(location.search).get("mood")) && new URLSearchParams(location.search).get("mood")) || "candle";   // выбрана свеча (автор 03.12.2026)
  /* Свеча растёт с настроением (автор 03.12.2026: «чем лучше настроение, тем выше свеча»): кадры mood_candle_0..5 — от огарка
     до высокой (нарезка — «Арты/Оборона — значок настроения 2026-12-03/вырезать.py»), срыв — погасшая с дымком. */
  const moodIcon = (mood, broken) => MOOD_ICON !== "candle" ? `<img src="./ui/mood_${MOOD_ICON}${broken ? "_broken" : ""}.png" alt="">`
    : `<img class="cnd" src="./ui/mood_candle_${broken ? "broken" : Math.max(0, Math.min(5, Math.floor(mood / 100 * 6)))}.png" alt="">`;
  function statsOf(m, h, f, i) {
    const kW1 = m.kW0 * (1 + DRILL_K * f.drill);
    const up = (a, b) => Math.round(b - a) > 0 ? `<em>+${fmt(b - a)}</em>` : "";
    return `<div class="d-st">`
      + `<p title="сбор этера — скорость каста: столько этера в секунду маг вливает в круг; отработка кругов ускоряет">сбор<b>${fmt(m.kW)}${up(m.kW, kW1)}</b><small>Э/с</small></p>`
      + `<p class="bw" role="img" aria-label="сытость: ${satWord(f.sat0)}" title="${satWord(f.sat0)}: сытость ${Math.round(f.sat0)} из ${SAT.max}, к вечеру ${Math.round(f.sat)}: тренировка жжёт ${SAT.slot}, отдых ${SAT.rest}, ночь ${SAT.night}; еда три раза в день — пшеница +${SAT.table}, с мясом +${SAT.tasty}. Голодна (ниже ${SAT.hungry}) — отдых возвращает вдвое меньше этера"><img src="./ui/r_meat.png" alt="">${bar("sat", f.sat0, f.sat)}</p>`
      + `<p class="bw" role="img" aria-label="настроение: ${moodWord(f.mood0, !!h.broken)}" title="${moodWord(f.mood0, !!h.broken)}: настроение ${Math.round(f.mood0)} из 100, к вечеру ${Math.round(f.mood)}; польза тренировок ×${String(f.mm).replace(".", ",")}; ниже 15 — обижена и не тренируется${h.broken ? "; сорвалась — всё хорошее действует втрое слабее, пока не отойдёт" : ""}">${moodIcon(f.mood0, !!h.broken)}${h.broken ? `<i class="md brk"><u style="width:100%"></u></i>` : bar("md", f.mood0, f.mood)}</p>`   /* срыв — полоса целиком серая (автор 03.12.2026) */
      + `<p class="rk" title="специализация — школа (game/state.js); у кого нет — с 10-го уровня экзамен и выбор">${SCHOOL[m.name] || "без школы"}</p>` + `</div>`;   /* ранг убран, вместо него — специализация (автор 03.12.2026) */
  }
  function renderDela() {
    if (!dela.classList.contains("on")) return;
    const d = G.day(), ms = G.mages(), hs = G.heroes();
    const cards = ms.map((m, i) => {
      const h = hs[i], dn = d.done || 0, f = forecast(h, d.plan[i].slice(dn), m.E, m.max, G.G0(i), 1, d.plan[i].slice(dn).map((_, j) => (d.withMe || [])[dn + j] === i)), sleep = d.sleep[i];   // прошедшие части уже в силе; «с вами» — занятие вместе
      const eNow = 100 * f.E0 / f.max, eEve = 100 * f.E / f.max;
      const face = moodFace(f, sleep), fu = faceUrl(m.name, face);
      return `<div class="d-card${fu ? " f" : ""}" style="border-left:5px solid ${m.col}">`
        + (fu ? `<div class="d-left"><div class="d-face" style="--c:${m.col}" title="${m.name} — ${FACE_RU[face]}"><img class="${PF[m.name] || ""}" src="${fu}" alt="${m.name} — ${FACE_RU[face]}" onerror="this.parentNode.remove()">${fogOf(h.broken ? 1 : Math.max(0, Math.min(1, (75 - f.mood0) / 75)))}</div>${statsOf(m, h, f, i)}</div>` : "")
        + `<div class="d-main"><h3>${m.name}<small title="уровень — по запасу этера (как в td-noch, game/stats.js)">ур. ${levelOf(((m.ml0 || 0) + h.ml) * G.G0(i))}</small></h3>`   /* «сбор быстрее на N %» — теперь в характеристиках под портретом (сбор, Э/с) */
        + `<div class="d-row"><img class="d-ic" src="./ui/bars/icon_vial.webp" alt="этер"><i>${eEve >= eNow ? `<s style="left:${eNow.toFixed(1)}%;width:${(eEve - eNow).toFixed(1)}%;--l:${eNow.toFixed(1)};--w:${(eEve - eNow).toFixed(1)}"></s><u style="width:${eNow.toFixed(1)}%;--f:${eNow.toFixed(1)}"></u>` : `<u style="width:${eEve.toFixed(1)}%;--f:${eEve.toFixed(1)}"></u><s class="loss" style="left:${eEve.toFixed(1)}%;width:${(eNow - eEve).toFixed(1)}%;--l:${eEve.toFixed(1)};--w:${(eNow - eEve).toFixed(1)}"></s>`}<span class="d-val" title="этер сейчас / запас; зелёным — сколько прибавит день, красным — сколько убудет (тренировки тратят этер)"><b class="d-pill">${fmt(f.E0)}${Math.round(f.E - f.E0) > 0 ? `<em class="up">+${fmt(f.E - f.E0)}</em>` : Math.round(f.E0 - f.E) > 0 ? `<em class="dn">−${fmt(f.E0 - f.E)}</em>` : ""}<span class="sl">/</span>${fmt(f.max)}</b></span></i></div>`   // автор 03.12.2026: «текущее / макс; прирост — текущее +80 / макс»
        + `<div class="d-row t"><img class="d-ic" src="./ui/bars/icon_weight.webp" alt="усталость"><i title="усталость: пульсирует — сколько прибавит день, бледное — сколько снимет отдых">${[0, 1, 2, 3, 4].map(k => { const c = v => Math.max(0, Math.min(1, v / 20 - k)), a = c(f.tire0), b = c(f.tire);
          /* без чисел (автор 03.12.2026): сплошное — что останется; прибавка за день пульсирует; что снимет отдых — бледно */
          return `<b><u style="--p:${Math.min(a, b).toFixed(2)}"></u>${b > a ? `<s class="up" style="--a:${a.toFixed(2)};--b:${b.toFixed(2)}"></s>` : a > b ? `<s class="dn" style="--a:${b.toFixed(2)};--b:${a.toFixed(2)}"></s>` : ""}</b>`; }).join("")}</i></div>`
        + `<div class="d-slots">${d.plan[i].map((a, k) => { const short = f.short.includes(k - (d.done || 0)); return `<button type="button" class="d-slot a-${a} p${k}${short ? " short" : ""}${k < (d.done || 0) ? " past" : k === (d.done || 0) && !sleep ? " now" : ""}" data-i="${i}" data-k="${k}" title="${SLOT_RU[k]}: ${ACTS[a]}" aria-label="${SLOT_RU[k]}: ${ACTS[a]}"${sleep || k < (d.done || 0) ? " disabled" : ""}><img src="${artOk["act_" + a] ? ACT_ART(a) : ACT_ICON[a]}" alt="">${short ? `<em class="d-short">${f.why[k - (d.done || 0)] || "мало этера"}</em>` : actFx(a, m, i, k >= (d.done || 0) ? f.de[k - (d.done || 0)] : null)}${(d.withMe || [])[k] === i ? `<em class="d-me">с вами ×2</em>` : ""}</button>`; }).join("")}</div>`
        + (sleep ? `<div class="d-why">Без сил — спит весь день.</div>` : f.tireNight >= TIRE.max ? `<div class="d-why">После ночи будет без сил и завтра проспит весь день.</div>` : "")
        + `</div></div>`; }).join("");
    const part = (d.done || 0) < 3 ? SLOT_RU[d.done || 0] : "вечер прошёл";
    dela.innerHTML = `<div class="d-head"><h2>Дела<small>день ${G.dayN()} · ${part}</small></h2><button type="button" class="d-x" id="dClose" aria-label="Закрыть">✕</button></div>`
      + `<div class="b-body">${cards}</div><div class="d-foot"><button type="button" class="dp-ok" id="dDone">Готово</button></div>`;   // закрыть — и снизу, под большим пальцем   // пояснение абзацем снято (автор 03.12.2026: «чтобы UI говорил, что сколько даёт») — польза дела подписана на самом отрезке (actFx)
    $("dClose").onclick = closeDela; $("dDone").onclick = closeDela;
  }
  /* Меню выбора дела (автор 03.12.2026: «при клике на действие — меню, что выбрать персонажу»): касание отрезка — лист снизу
     с делами и их пользой; у тренировок — «… с вами»: игрок занимается сам, мини-игра до ×2 (одна героиня на часть дня —
     выбор переходит от прежней). На «Дальше» её игра откроется сразу. */
  /* Окно — посередине экрана (автор 03.12.2026: «рука игрока уже посередине — он тянулся к занятию»), вырастает из нажатой
     клетки; касание строки только выбирает, «Принять» — применяет, «Отмена» и касание затемнения — закрыть без изменений. */
  const pickBg = document.createElement("div"); pickBg.id = "dpickBg"; $("app").appendChild(pickBg);
  const pick = document.createElement("div"); pick.id = "dpick"; pick.setAttribute("role", "dialog"); pick.setAttribute("aria-label", "Чем занять"); $("app").appendChild(pick);
  let pickT = 0;
  function showPick(from) {   // from — прямоугольник нажатой клетки: окно растёт из неё
    clearTimeout(pickT); const vw = innerWidth, vh = innerHeight;
    pick.style.setProperty("--fx", (from ? from.left + from.width / 2 - vw / 2 : 0).toFixed(0) + "px");
    pick.style.setProperty("--fy", (from ? from.top + from.height / 2 - vh / 2 : 0).toFixed(0) + "px");
    pick.classList.add("on", "from"); pickBg.classList.add("on");
    requestAnimationFrame(() => requestAnimationFrame(() => { pick.classList.remove("from"); pickBg.classList.add("vis"); }));
  }
  function hidePick() { if (!pick.classList.contains("on")) return; pick.classList.add("from"); pickBg.classList.remove("vis");
    pickT = setTimeout(() => { pick.classList.remove("on", "from"); pickBg.classList.remove("on"); }, 230); }
  pickBg.onclick = hidePick;
  function openPick(i, k, from) {
    const d = G.day(), ms = G.mages(), m = ms[i], cur = d.plan[i][k], wm = d.withMe || [], me = wm[k] === i, other = wm[k] != null && wm[k] !== i ? ms[wm[k]].name : null;
    /* три строки (автор 03.12.2026: «объединить, минималистично»): строка — дело само; у тренировок справа «с вами ×2» —
       то же дело, но вы занимаетесь вместе (мини-игра; название — в подсказке кнопки) */
    const opt = act => { const on = cur === act && !me, onMe = cur === act && me, tr = act !== "rest";
      return `<div class="dp-r"><button type="button" class="dp-o${on ? " on" : ""}" data-a="${act}"><img src="${artOk["act_" + act] ? ACT_ART(act) : ACT_ICON[act]}" alt="">`
        + `<span><b>${ACTS[act]}</b>${actFx(act, m, i)}</span></button>`
        + (tr ? `<button type="button" class="dp-me${onMe ? " on" : ""}" data-a="${act}" data-me="1" title="Заниматься вместе: мини-игра «${G.mgFor(act, k)}», от ×0,5 до ×2" aria-label="${ACTS[act]} — с вами, мини-игра до ×2"><small>с вами</small><b>×2</b></button>` : "")
        + `</div>`; };
    pick.innerHTML = `<h3>${m.name} · ${SLOT_RU[k]}${other ? `<small>с вами сейчас: ${other}</small>` : ""}</h3>` + opt("rest") + opt("train") + opt("drill")
      + `<div class="dp-f"><button type="button" class="mg-skip" id="dpNo">Отмена</button><button type="button" class="dp-ok" id="dpOk">Принять</button></div>`;
    let sel = { act: cur, me };   // выбор до «Принять»
    const mark = () => pick.querySelectorAll(".dp-o, .dp-me").forEach(b => b.classList.toggle("on", b.dataset.a === sel.act && !!b.dataset.me === sel.me));
    showPick(from);
    pick.onclick = e => { const b = e.target.closest(".dp-o, .dp-me");
      if (b) { sel = { act: b.dataset.a, me: !!b.dataset.me }; mark(); return; }
      if (e.target.closest("#dpNo")) return hidePick();
      if (e.target.closest("#dpOk")) { const why = setSlot(G.day(), i, k, sel.act, sel.me); if (why) toast(why); hidePick(); renderDela(); renderClock(); } };
  }
  dela.addEventListener("click", e => { const b = e.target.closest(".d-slot"); if (!b || b.disabled) return; openPick(+b.dataset.i, +b.dataset.k, b.getBoundingClientRect()); });
  function openDela() { if (G.phase() !== "day") return; dela.classList.add("on"); renderDela(); }
  function closeDela() { dela.classList.remove("on"); }
  addEventListener("keydown", e => { if (e.key !== "Escape") return; if (pick.classList.contains("on")) hidePick(); else if (dela.classList.contains("on")) closeDela(); });

  /* метки угрозы: днём — по метке на сторону, у края поля, если сама сторона за кадром */
  function tick() {
    const day = G.phase() === "day", sides = day ? G.sides() : [];
    hands(false);
    prodTick(day);
    while (thr.children.length < sides.length) thr.appendChild(document.createElement("span"));
    while (thr.children.length > sides.length) thr.lastChild.remove();
    if (!sides.length) return;
    const W = stage.clientWidth, H = stage.clientHeight, cx = W / 2, cy = H / 2, per = Math.round(G.N() / sides.length);
    const mx = 46, myT = 34, myB = 136;   // снизу — часы и кнопки, туда не ставим
    sides.forEach((s, i) => { const el = thr.children[i], [wx, wz] = G.sidePoint(s); let [x, y, behind] = G.project(wx, wz);
      if (behind) { x = 2 * cx - x; y = 2 * cy - y; }
      let dx = x - cx, dy = y - cy;
      const inside = !behind && x > mx && x < W - mx && y > myT && y < H - myB;
      if (!inside) { const kx = dx > 0 ? (W - mx - cx) / dx : dx < 0 ? (mx - cx) / dx : Infinity, ky = dy > 0 ? (H - myB - cy) / dy : dy < 0 ? (myT - cy) / dy : Infinity, k = Math.min(kx, ky);
        x = cx + dx * k; y = cy + dy * k; }
      const mr = mgl.getBoundingClientRect(), sr = stage.getBoundingClientRect(), mw = mr.right - sr.left + 30, mh = mr.bottom - sr.top + 14;   // слева сверху — колонка магов
      if (mr.width && x < mw && y < mh) { if (y <= myT + 1) x = mw; else y = mh; }
      const ang = Math.atan2(dy, dx) * 180 / Math.PI + 90, txt = `<i style="transform:rotate(${ang.toFixed(0)}deg)"></i>${fmt(per)}`;
      if (el.innerHTML !== txt) el.innerHTML = txt;
      el.style.left = x.toFixed(0) + "px"; el.style.top = y.toFixed(0) + "px"; });
  }
  function update() {
    const day = G.phase() === "day", night = !day && G.phase() === "night";
    if (night !== stage.classList.contains("night-on")) { stage.classList.toggle("night-on", night); if (night) nightMages(); else mgn.innerHTML = ""; }
    nightTick();
    document.querySelector(".hud").classList.toggle("gone", day);   // «день N» днём — заставкой посередине, а не в углу
    renderClock();
  }
  function morning() { morningAt = performance.now(); lastClock = ""; closeDela(); renderClock(); setTimeout(dayIntro, 30); }   // текст «день N» пишет updateHud — чуть позже
  /* Заставка нового дня: см. .dayin в CSS. Часовая — из глубокой ночи (330°) к утру — ровно на 3 (450°). */
  let introT = [];
  function dayIntro() {
    introT.forEach(clearTimeout); introT = []; const old = stage.querySelector(".dayin"); if (old) old.remove();
    const n = G.dayN(), big = ($("big") && $("big").textContent) || `день ${n}`, sub = ($("sub") && $("sub").textContent) || "";
    const med = artOk.sun && artOk.moon ? `<img class="ck-med sun" src="${ART.sun}" alt=""><img class="ck-med moon" src="${ART.moon}" alt="">` : artOk.hub ? `<img src="${ART.hub}" alt="">` : "";
    const el = document.createElement("div"); el.className = "dayin"; el.setAttribute("role", "status"); el.setAttribute("aria-label", `${big}. ${sub}`);
    el.innerHTML = `<div class="di-txt"><b>${big}</b>${sub ? `<span>${sub}</span>` : ""}</div>`
      + `<div class="ck-dial di-ck night${artOk.dial ? " img" : ""}${artOk.sun && artOk.moon ? " med" : ""}">${artOk.dial ? `<img src="${ART.dial}" alt="">` : faceSvg()}`
      + handEl("hour", "di-h") + handEl("min", "di-m") + med + `<span class="ck-num"><b>${n > 1 ? n - 1 : n}</b></span></div>`;
    stage.appendChild(el);
    const h = el.querySelector(".di-h"), m = el.querySelector(".di-m"); h.style.transform = "rotate(330deg)"; m.style.transform = "rotate(180deg)";
    const at = (ms, f) => introT.push(setTimeout(f, ms));
    const close = () => { introT.forEach(clearTimeout); introT = []; el.classList.add("out"); setTimeout(() => el.remove(), 650); };
    el.onclick = close;
    at(20, () => el.classList.add("on"));
    at(80, () => el.classList.add("in"));
    at(600, () => { h.style.transition = "transform 1.8s cubic-bezier(.45,0,.3,1)"; h.style.transform = "rotate(450deg)";   /* ровно на 3 — утро (03.12.2026) */
      m.style.transition = h.style.transition; m.style.transform = "rotate(1080deg)"; });   // минутная — те же 1,8 с, три круга и ровно на 12 (автор 03.12.2026: «под конец 12 часов, как и нижние часы»)   // стрелка «пробивает» рассвет и встаёт на треть утра (60° + ⅓ × 80°), а не на границе секторов — там она сливается с линией (автор 03.12.2026)
    at(2350, () => { el.querySelector(".di-ck").classList.remove("night");   // луна на оси сменяется солнцем
      if (n > 1) { const b = el.querySelector(".ck-num b"); b.classList.add("flip"); setTimeout(() => { b.textContent = n; }, 230); } });   // 4 → 5
    at(4000, close);
  }
  /* «+N» над точкой поля: wx, wz — клетка; html — число и значок; delay — мс (несколько построек — не разом) */
  function floatAt(wx, wz, html, delay = 0) {
    setTimeout(() => { const [x, y, behind] = G.project(wx, wz); if (behind) return;
      const el = document.createElement("div"); el.className = "fl"; el.innerHTML = html;
      el.style.left = x.toFixed(0) + "px"; el.style.top = y.toFixed(0) + "px"; stage.appendChild(el);
      el.addEventListener("animationend", () => el.remove()); }, delay);
  }
  /* Значки добычи над постройками днём (автор 03.12.2026): что даёт здание — дерево, камень, еда, этер, трофеи. Ночью скрыты. */
  const yi = document.createElement("div"); yi.className = "yi"; stage.appendChild(yi);
  const yiEl = new Map(), hgEl = new Map();
  /* подпись «сколько даст здесь» над постройкой, которую несут (placeInfo в HTML) */
  const pl = document.createElement("div"); pl.className = "pl"; stage.appendChild(pl); let plHtml = "";
  function placeTick() { const pi = G.placeInfo ? G.placeInfo() : null;
    if (!pi) { pl.style.display = "none"; plHtml = ""; return; }
    const [x, y, behind] = G.project(pi.x, pi.z, pi.y); if (behind) { pl.style.display = "none"; return; }
    if (pi.html !== plHtml) { pl.innerHTML = pi.html; plHtml = pi.html; }
    pl.classList.toggle("err", pi.err); pl.style.display = "flex"; pl.style.left = x.toFixed(0) + "px"; pl.style.top = y.toFixed(0) + "px"; }
  function prodTick(day) {
    placeTick();
    const spots = day && G.prodSpots ? G.prodSpots() : [], seen = new Set();
    for (const s of spots) { seen.add(s.id); let el = yiEl.get(s.id);
      if (!el) { el = document.createElement("span"); el.innerHTML = `<img src="${s.icon}" alt="">`; yi.appendChild(el); yiEl.set(s.id, el); }
      const [x, y, behind] = s.scr || G.project(s.x, s.z, s.y);   // scr — над рамкой модели (pinOver в HTML)
      el.style.display = behind ? "none" : ""; el.classList.toggle("off", s.off);
      el.style.left = x.toFixed(0) + "px"; el.style.top = y.toFixed(0) + "px"; }
    for (const [id, el] of yiEl) if (!seen.has(id)) { el.remove(); yiEl.delete(id); }
    const hs = G.hungrySpots ? G.hungrySpots() : [], hseen = new Set();   // голодные гарнизоны — и днём, и ночью
    for (const s of hs) { hseen.add(s.id); let el = hgEl.get(s.id);
      if (!el) { el = document.createElement("span"); el.className = "hg"; el.innerHTML = `<img src="${s.icon}" alt="голоден">`; yi.appendChild(el); hgEl.set(s.id, el); }
      el.classList.toggle("hg2", s.sev >= 2); el.title = s.sev >= 2 ? "вторая голодная ночь — не выйдет" : "голоден: ночью всё ×0,7";
      const [x, y, behind] = s.scr || G.project(s.x, s.z, s.y);   // scr — над рамкой модели (pinOver в HTML)
      el.style.display = behind ? "none" : ""; el.style.left = x.toFixed(0) + "px"; el.style.top = y.toFixed(0) + "px"; }
    for (const [id, el] of hgEl) if (!hseen.has(id)) { el.remove(); hgEl.delete(id); }
  }
  /* «Позаниматься?»: cands — [{ i, name, col, act, game }]; done(i, mul) — с кем играли (−1 — ни с кем) и множитель */
  const ask = document.createElement("div"); ask.id = "mgAsk"; ask.setAttribute("role", "dialog"); ask.setAttribute("aria-label", "Позаниматься с героиней?"); $("app").appendChild(ask);
  const win = document.createElement("div"); win.id = "mgWin"; win.setAttribute("role", "dialog"); win.setAttribute("aria-label", "Мини-игра"); $("app").appendChild(win);
  let mgCur = null;
  function trainAsk(cands, part, done) {
    ask.innerHTML = `<h3>Позаниматься? · ${part}</h3><p>Можно с одной героиней: мини-игра умножит её тренировку — от ×0,5, если не выйдет, до ×2. Остальные тренируются по плану.</p>`
      + cands.map((c, j) => `<button type="button" class="mg-pick" data-j="${j}" style="border-left:5px solid ${c.col}"><img src="${artOk["act_" + c.act] ? ACT_ART(c.act) : ACT_ICON[c.act]}" alt=""><span><b>${c.name}</b><small>${ACTS[c.act]} · «${c.game}»</small></span><i>×0,5–2</i></button>`).join("")
      + `<button type="button" class="mg-skip" id="mgNo">Пропустить — все по плану</button>`;
    ask.classList.add("on");
    ask.onclick = e => { const b = e.target.closest("[data-j]"); if (b) { ask.classList.remove("on"); playGame(cands[+b.dataset.j], done); }
      else if (e.target.closest("#mgNo")) { ask.classList.remove("on"); done(-1, 1); } };
  }
  function playGame(c, done) {
    mgCur = { c, done, out: false };
    win.innerHTML = `<div class="b-head"><span><b>${c.name} · ${ACTS[c.act]}</b><small>доиграйте и нажмите «Закончить» — итог засчитается</small></span><span class="mg-out" id="mgOut"></span>`
      + `<button type="button" class="n-x" id="mgClose" aria-label="Без бонуса — закрыть">✕</button></div><iframe src="./${encodeURIComponent("Мини-игра — " + c.game)}.html" title="${c.game}"></iframe>`;
    win.classList.add("on");
    $("mgClose").onclick = () => finish(1, false);
  }
  function finish(mul, played) { if (!mgCur) return; const { c, done } = mgCur; mgCur = null; win.classList.remove("on"); win.innerHTML = ""; done(played ? c.i : -1, played ? mul : 1); }
  addEventListener("message", e => { if (e.origin !== location.origin || !e.data || !e.data.zastavaMg || !mgCur || mgCur.out) return;
    const mul = G.mgMul(e.data.q); mgCur.out = true; $("mgOut").textContent = `×${String(mul).replace(".", ",")}`;
    setTimeout(() => finish(mul, true), 1600); });   // итог видно полторы секунды — и назад на поле
  addEventListener("keydown", e => { if (e.key !== "Escape") return; if (win.classList.contains("on")) finish(1, false); else if (ask.classList.contains("on")) { ask.classList.remove("on"); } });
  return { toast, tick, update, morning, renderClock, openDela, closeDela, renderDela, floatAt, trainAsk, trainWith: playGame, nightMages, nightTick };
}

/* Интерфейс заставы — облегчённый (автор 02.12.2026: «минималистичным, но читаемым»; ночь — только по кнопке):
   - откуда придут — метка у края поля: стрелка и число (вместо «с севера» в трёх местах);
   - крупное «день N» — несколько секунд утром, потом гаснет;
   - подсказки всплывают над полем и гаснут (раньше — постоянный абзац под полем); вводная — только первые два дня;
   - часы дня внизу посередине поля (03.12: перенесены вниз, под палец; 02.12 — со стрелками, видны и ночью): три отрезка
     (утро, день, вечер) с точками дел магов, ночь — сверху; касание днём — окно «Дела» (дела магов из td-noch,
     ./zastava-day.js); сургуч с луной «К бою» — отдельно слева внизу;
   - строка отладки (к/с, мс) — только с ?отладка в адресе.
   Модуль не знает о three.js и о поле: всё берёт через G (см. initUI). */
import { SLOTS, SLOT_RU, ACTS, REST, COST, TRAIN_ML, DRILL_K, TIRE, SAT, cycleSlot, setSlot, forecast, moodWord, satWord, levelOf, SCHOOL, NIGHT_RU, NIGHT_ORDER, setNight, sleepGain } from "./zastava-day.js";
import { faceOf, faceUrl, FACE_RU } from "./zastava-faces.js";   // портреты магов в «Делах» по усталости
const SND_ = (n, o) => { const S = window.zastavaAudio; if (S) S.play(n, o); };   // звук (zastava-audio.js, 04.12.2026); нет модуля — молча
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
.mgl-c.n{background:#18223d}.mgl-c.n img.tw{width:18px;height:18px;object-fit:contain}
.mgn-r.off{opacity:.4;filter:grayscale(.7);pointer-events:auto;cursor:pointer}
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
.n-compass{left:auto!important;right:8px;top:8px!important}   /* компас — в правом верхнем углу поля (автор 05.12.2026); слева колонка магов */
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
.yi span{position:absolute;width:30px;height:30px;transform:translate(-50%,calc(-50% - 21px)) rotate(-45deg);display:flex;align-items:center;justify-content:center;border-radius:50% 50% 50% 4px;
  background:radial-gradient(circle at 40% 35%,#e2d2ad,var(--parch) 60%,var(--parch-2));border:1.5px solid #3a2a18;box-shadow:0 2px 5px #000b}   /* острие капли — ровно в точке над зданием (автор 04.12.2026: «иконка ушла налево»): поворот был отдельным rotate — сдвиг вверх поворачивался вместе с каплей и уводил её влево; теперь сдвиг после поворота: центр на 15√2 ≈ 21 px выше точки */
.yi span img{width:20px;height:20px;rotate:45deg}
.yi span.off{filter:grayscale(1) brightness(.6);opacity:.7}
/* не работает — серый с красной меткой (районы, 08.12.2026): метка — отдельным кружком, не серая */
.yi span.off{filter:none;opacity:1}
.yi span.off img{filter:grayscale(1) brightness(.6);opacity:.75}
.yi span.off::after{content:"";position:absolute;right:-3px;top:-3px;width:10px;height:10px;border-radius:50%;background:#d0362a;border:1.5px solid #2a0805;rotate:45deg}
.yi span.dist{width:38px;height:38px;transform:translate(-50%,calc(-50% - 27px)) rotate(-45deg);border-width:2px}
.yi span.dist img{width:26px;height:26px}
.yi span.svc{width:26px;height:26px;transform:translate(-50%,calc(-50% - 18px)) rotate(-45deg)}
.yi span.svc img{width:18px;height:18px}
/* голодный гарнизон (автор 03.12.2026): над ним — перечёркнутая пшеница, днём и ночью; булавка тёмно-красная */
.yi span.hg.hgf{background:radial-gradient(circle at 40% 35%,#e8a94a,#a0391c 70%);box-shadow:0 0 12px #ff8a3acc,0 2px 5px #000b;animation:hgFire .5s ease-in-out infinite alternate}
.yi span.hg.hgf::after{display:none}.yi span.hg.hgx{filter:saturate(.4) brightness(.8);animation:none}
@keyframes hgFire{to{box-shadow:0 0 20px #ffb04acc,0 2px 5px #000b}}
.yi span.hg{background:radial-gradient(circle at 40% 35%,#7a2a22,#4a120e 70%);border-color:#1a0806;box-shadow:0 0 8px #c0392b99,0 2px 5px #000b}
.yi span.hg img{filter:grayscale(.3) brightness(.9)}
.yi span.hg2{background:radial-gradient(circle at 40% 35%,#3a1410,#120404 70%);animation:hg2 1.1s ease-in-out infinite}   /* вторая голодная ночь — не выйдет */
@keyframes hg2{0%,100%{box-shadow:0 0 4px #c0392b66,0 2px 5px #000b}50%{box-shadow:0 0 14px #ff3a2acc,0 2px 5px #000b}}
@media (prefers-reduced-motion:reduce){.yi span.hg2{animation:none;box-shadow:0 0 10px #ff3a2acc}}
.yi span.hg::after{content:"";position:absolute;left:50%;top:50%;width:26px;height:3px;border-radius:2px;background:#ff5a4a;box-shadow:0 0 0 1px #2a0806;transform:translate(-50%,-50%) rotate(90deg)}
#dpickBg{position:fixed;inset:0;z-index:13;display:none;background:#05060a;opacity:0;transition:opacity .22s}#dpickBg.on{display:block}#dpickBg.vis{opacity:.6}
#dpick{position:fixed;left:50%;top:50%;z-index:14;display:none;flex-direction:column;gap:6px;width:min(92vw,380px);padding:10px;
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
.yi span.lair{width:auto;min-width:30px;height:26px;padding:0 8px 0 4px;gap:3px;border-radius:13px;transform:translate(-50%,calc(-50% - 21px));background:radial-gradient(circle at 40% 35%,#5a2622,#2a0e0c 70%);border-color:#140605}.yi span.lair img{rotate:0deg;width:18px;height:18px}.yi .lair b{font:400 13px var(--f-data);color:#f0c9b8;text-shadow:0 1px 2px #000}   /* логово — плашка «череп + число», не капля */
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
/* Старт занятия «с вами» (автор 04.12.2026, вариант В): ячейка героини в колонке магов вздрагивает и раскрывается кругом
   в окно игры — тем же языком, что сектор часов в «Делах»; поверх игры — общий экран старта: жетон дела, кто и когда,
   правило одной строкой, «Коснитесь, чтобы начать». Касание убирает экран и сразу запускает игру («Начать» внутри неё). */
#mgWin{transition:clip-path .45s cubic-bezier(.5,0,.25,1),opacity .2s}
#mgWin.from{clip-path:circle(13px at var(--cx,50%) var(--cy,50%));opacity:0}
#mgWin.on:not(.from){clip-path:circle(150% at var(--cx,50%) var(--cy,50%))}
#mgWin.out{opacity:0}
.mgl-c.go{animation:mglGo .2s ease-out both}
@keyframes mglGo{50%{transform:scale(1.45);box-shadow:0 0 12px #f1e6c8}to{transform:scale(1.2)}}
.mg-body{position:relative;flex:1;display:flex;min-height:0}
.mg-st{position:absolute;inset:0;z-index:1;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:8px;padding:20px 24px 40px;border:0;cursor:pointer;
  color:var(--bone);text-align:center;background:radial-gradient(circle at 50% 38%,color-mix(in srgb,var(--sk) 42%,#070a14),#070a14 72%);transition:opacity .25s,transform .25s}
.mg-st.go{opacity:0;transform:scale(1.08);pointer-events:none}
.mg-tok{width:104px;height:104px;margin-bottom:6px;border-radius:50%;box-shadow:0 0 0 4px var(--ac),0 0 26px color-mix(in srgb,var(--ac) 60%,transparent),0 4px 10px #000c;animation:mgTok .45s .3s cubic-bezier(.2,.9,.3,1.5) both}
.mg-tok img{display:block;width:100%;height:100%;border-radius:50%}
@keyframes mgTok{from{transform:scale(.3);opacity:0}to{transform:none;opacity:1}}
.mg-st b{font:400 26px/1.1 var(--f-display)}.mg-st small{font:13px var(--f-ui);color:#d8c9a6}
.mg-st p{max-width:320px;margin:6px 0 0;font:14.5px/1.35 var(--f-ui);color:#efe3c8}.mg-st i{font:500 13px var(--f-data);font-style:normal;color:#8fe36a}
.mg-st em{margin-top:18px;font:400 17px var(--f-display);font-style:normal;color:#fff6d8;animation:mgTap 1.4s ease-in-out infinite}
@keyframes mgTap{0%,100%{opacity:.55}50%{opacity:1}}
/* «Дальше» — смена части дня (автор 04.12.2026): часы снизу выезжают в середину и крупнеют, стрелки бегут, под ними
   считается добыча; потом — «Позаниматься?». Поле притемнено; касание мимо кнопок проматывает счёт. */
.ck{transition:transform .42s cubic-bezier(.2,.9,.3,1.1)}
.ck.mid{z-index:9;pointer-events:none;transform:translate(-50%,var(--dy,0px)) scale(2)}
.cgo{transition:opacity .2s}.cgo.hide{opacity:0;pointer-events:none}
/* день идёт сам (05.12.2026): столбик слева внизу — «К бою» (начать ночь раньше) над кнопкой времени: время дня, пауза касанием,
   скорость — плашкой справа (×1 → ×2 → ×4) */
.cgo.day{flex-direction:column;align-items:flex-start;gap:6px}
.ck-go.sm{min-height:34px;width:112px;justify-content:center;padding:0 10px;border-radius:17px}.ck-go.sm img{width:16px;height:16px}.ck-go.sm span{font-size:14px}
/* вариант А (автор 05.12.2026): капсула той же ширины, что «К бою», — слева пауза, справа скорость, между ними черта;
   каждая половина ~56 px — не промахнуться. Часа нет: его показывают часы посередине */
.ck-time{position:relative;width:112px;min-width:0;min-height:44px;padding:0;gap:0;overflow:hidden;justify-content:stretch}
.ck-time .pz,.ck-time .tsp{flex:1;align-self:stretch;width:auto;height:auto;display:flex;align-items:center;justify-content:center}
.ck-time .pz{font-size:17px}.ck-time .tsp{border-left:1px solid #4a443b;font:400 16px/1 var(--f-display);color:var(--bone)}.ck-time .tsp.on{color:#f0c070}.ck-time .pz{color:var(--flame)}
.ck-time.paused b{opacity:.55}.ck-time.paused .pz{color:#9fd08a}
.ck-spd{position:absolute;right:-10px;top:-9px;min-width:30px;height:22px;padding:0 6px;border-radius:11px;background:#141311ee;border:1px solid #4a443b;color:var(--bone);font:11px/20px var(--f-data);cursor:pointer}
.ck-spd.on{border-color:var(--flame);color:#f0c070}
#lapse{position:absolute;inset:0;z-index:8;display:none;background:#05060a00;transition:background-color .35s}
#lapse.on{display:block}#lapse.vis{background:#05060aa8}
.lp-box{position:absolute;left:50%;top:calc(40% + 122px);width:min(92%,380px);transform:translateX(-50%);display:flex;flex-direction:column;align-items:center;gap:8px;
  opacity:0;transition:opacity .25s}
#lapse.vis .lp-box{opacity:1}
.lp-h{font:400 21px var(--f-display);color:var(--bone);text-shadow:0 1px 3px #000}.lp-h small{font:12px var(--f-data);color:#b8a98a;margin-left:6px}
.lp-g{display:flex;flex-wrap:wrap;justify-content:center;gap:4px 16px;min-height:30px}
.lp-g span{display:flex;align-items:center;gap:3px;font:500 22px var(--f-data);color:#8fe36a;text-shadow:0 1px 0 #000,0 0 6px #000;animation:lpIn .3s cubic-bezier(.2,.9,.3,1.5) both}
.lp-g span img{width:24px;height:24px;filter:drop-shadow(0 1px 1px #000)}.lp-g em{font:13px var(--f-ui);font-style:normal;color:#8a7f6a}
@keyframes lpIn{from{opacity:0;transform:translateY(8px) scale(.7)}to{opacity:1;transform:none}}
.lp-a{display:flex;flex-direction:column;gap:6px;align-self:stretch}
.lp-a h3{margin:6px 2px 0;font:400 18px var(--f-display);color:var(--bone)}.lp-a h3 small{display:block;font:12px var(--f-ui);color:#b8a98a}
.lp-a>*{animation:lpIn .3s cubic-bezier(.2,.9,.3,1.3) both}.lp-a>*:nth-child(2){animation-delay:.05s}.lp-a>*:nth-child(3){animation-delay:.1s}.lp-a>*:nth-child(4){animation-delay:.15s}.lp-a>*:nth-child(5){animation-delay:.2s}
.lp-c.on{outline:2px solid var(--flame);outline-offset:-1px}.lp-c .mg-tag{margin-left:auto;font:500 11px var(--f-data);color:#7a2a10}
@media (prefers-reduced-motion:reduce){.ck,.ck.mid{transition:none}.lp-g span,.lp-a>*{animation:none}}
@media (prefers-reduced-motion:reduce){#mgWin{transition:opacity .2s}#mgWin.from{clip-path:none;opacity:0}.mgl-c.go,.mg-tok,.mg-st em{animation:none}}
/* окно «Дела» (автор 03.12.2026: «заголовок и крестик не смотрятся, окно сплошь серое»): шапка — железная балка, как верхняя
   шапка игры; фон — тёплый свет сверху, тень к краям и мелкая фактура камня */
#dela{position:fixed;inset:0;z-index:10;display:none;flex-direction:column;max-width:560px;margin:0 auto;
  background:radial-gradient(ellipse 120% 70% at 50% 0%,#3a3128 0%,#211d18 45%,#0f0e0c 100%);box-shadow:inset 0 0 60px #000c}
#dela::before{content:"";position:absolute;inset:0;pointer-events:none;opacity:.35;mix-blend-mode:overlay;
  background:url("data:image/svg+xml;utf8,%3Csvg xmlns='http://www.w3.org/2000/svg' width='160' height='160'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.9' numOctaves='3' stitchTiles='stitch'/%3E%3CfeColorMatrix values='0 0 0 0 .5 0 0 0 0 .45 0 0 0 0 .38 0 0 0 .9 0'/%3E%3C/filter%3E%3Crect width='160' height='160' filter='url(%23n)'/%3E%3C/svg%3E")}
#dela.on{display:flex}
#dela{transition:opacity .26s ease-out,transform .3s cubic-bezier(.2,.9,.3,1)}#dela.from{opacity:0;transform:translateY(28px)}
#dela.closing{transition:opacity .2s ease-in,transform .2s ease-in}#dela.closing.from{transform:translateY(18px)}
#dela.pop .d-card{animation:dCard .34s cubic-bezier(.2,.9,.3,1.12) both}
#dela.pop .d-card:nth-child(1){animation-delay:.06s}#dela.pop .d-card:nth-child(2){animation-delay:.12s}#dela.pop .d-card:nth-child(3){animation-delay:.18s}
#dela.pop .d-card:nth-child(4){animation-delay:.24s}#dela.pop .d-card:nth-child(n+5){animation-delay:.3s}
#dela.pop .d-card .dd{animation:dDial .5s cubic-bezier(.2,.9,.3,1.2) both;animation-delay:inherit}
@keyframes dCard{from{opacity:0;transform:translateX(26px)}to{opacity:1;transform:none}}
@keyframes dDial{from{transform:rotate(-70deg) scale(.6)}to{transform:none}}
@media (prefers-reduced-motion:reduce){#dela,#dela.closing{transition:opacity .15s}#dela.from,#dela.closing.from{transform:none}#dela.pop .d-card,#dela.pop .d-card .dd{animation:none}}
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
/* часть дня — цветом сектора часов (автор 03.12.2026: картины неба с телефона «не очень», «как цвет от часов»): утро — светлый
   пергамент (сектор «3»), день — песок («6»), вечер — терракота («9»); цвет сверху, под значком, книзу уходит в тёмное —
   под строкой «что даст» цифры читаются. Картины неба (./ui/sky/) лежат, но не используются. */
.d-slot.p0,.d-slot.p1,.d-slot.p2{background:radial-gradient(120% 70% at 50% 0,#fff3 0,#0000 60%),
  linear-gradient(180deg,var(--sky) 0,var(--sky) 34%,color-mix(in srgb,var(--sky) 45%,#120e0a) 56%,#120e0a 80%);
  border-color:color-mix(in srgb,var(--sky) 30%,#120f0b)}
.d-slot.p0{--sky:#d6bf8c}.d-slot.p1{--sky:#b39765}.d-slot.p2{--sky:#a2633a}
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
/* Часы героя (автор 03.12.2026: «часы с 4 разделами под персонажем: утро, день, вечер, ночь»; «круглые; под аватаром»):
   четверти — как на главных часах: ночь сверху (12), утро справа (3), день снизу (6), вечер слева (9); цвет — сектора часов.
   В четверти — жетон дела в кольце цвета дела; текущая часть — светлым кольцом (стрелка наезжала на жетоны — снята; время
   и так на главных часах); прошедшие — тусклые. Касание четверти — меню. */
.d-left{width:86px}.d-face{width:86px;height:86px}
/* часы героя — как главные (автор 03.12.2026: «часы такими же, как часы на главной по дизайну»): тот же циферблат Carbon
   (./ui/clock_dial.webp: зубчатый железный обод, спицы с заклёпками, ночь сверху на 120°, утро, день, вечер — по 80°), в центре —
   медальон солнца (./ui/clock_sun.webp). Жетон дела — в середине своего сектора, поверх рисунка сектора. Четверти для касания —
   секторы циферблата (clip-path по углам, до обода); прошедшие затемнены. */
.dd{position:relative;width:86px;height:86px;flex:none;border-radius:50%;background:url(./ui/clock_dial4.webp) center/100% 100% no-repeat;filter:drop-shadow(0 2px 3px #0009)}
.dd-s{position:absolute;inset:0;padding:0;border:0;border-radius:0;background:none;cursor:pointer;--ac:#8f9bc9}
.dd-t{position:absolute;width:24px;height:24px;transform:translate(-50%,-50%);pointer-events:none}
.dd-t img{display:block;width:100%;height:100%;border-radius:50%;box-shadow:0 0 0 1.5px var(--ac),0 0 6px color-mix(in srgb,var(--ac) 50%,transparent),0 1px 3px #000c}
.dd-t img.tw{border-radius:4px;box-shadow:none;filter:drop-shadow(0 0 2px var(--ac)) drop-shadow(0 1px 1px #000)}
.dd-s.a-train{--ac:#5fd0e6}.dd-s.a-drill{--ac:#e8c45a}.dd-s.a-wall{--ac:#e09a5a}.dd-s.a-sleep{--ac:#b3a8f0}
.dd-s.past{background:#0b0906a6;cursor:default}.dd-s.past .dd-t{filter:saturate(.4) brightness(.7)}.dd-s.short .dd-t img{filter:grayscale(.8) brightness(.7)}
.dd-s.now .dd-t img{box-shadow:0 0 0 2px #fff6d8,0 0 8px var(--ac),0 1px 3px #000c}
.dd-s:disabled{cursor:default}
.dd-bd{z-index:2}.dd-t b{position:absolute;right:-7px;top:-6px;font:700 8.5px/1 var(--f-data);padding:1.5px 2.5px;border-radius:6px}
.dd-me{color:#1d1508;background:#8fe36a;box-shadow:0 0 0 1px #1d1508}.dd-no{color:#fff;background:#c0392b;box-shadow:0 0 0 1px #1d1508}
.dd-hub{position:absolute;left:50%;top:50%;width:30%;height:30%;transform:translate(-50%,-50%);pointer-events:none;border-radius:50%}
.dd-hub img{display:block;width:100%;height:100%}
/* сытость и настроение — рядом, в одну строку под усталостью (автор 03.12.2026: «голод, настроение под этером и усталостью»;
   «не будет ли перебор 4 плашки» — поэтому две короткие в ряд, а не две во всю ширину) */
/* сытость и настроение во всю ширину (автор 03.12.2026) — та же рамка, что у этера, заливки Codex — мёд и свечное; срыв — серая */
.d-row.fd i u,.d-row.fd i s{background-image:url(./ui/bars/sat.webp);box-shadow:none}.d-row.md i u,.d-row.md i s{background-image:url(./ui/bars/mood.webp);box-shadow:none}
.d-row.md.brk i u{filter:grayscale(1) brightness(.75)}
.d-row img.cnd{width:16px;height:25px;object-fit:contain;object-position:50% 100%;margin:-6px 0 0;flex:none;filter:drop-shadow(0 1px 1px #0006)}
/* вариант «А — ростер» (автор 03.12.2026): в строку — портрет 64, полосы, часы 80 справа */
.d-card.f{align-items:center;gap:8px;padding:7px 8px}.d-left{width:64px}.d-face{width:64px;height:64px;margin:0}
.dd{width:80px;height:80px;margin:0 3px 0 2px;cursor:pointer}.dd-t{width:18px;height:18px}   /* жетоны меньше (автор 03.12.2026) */
.d-card .dd-s{pointer-events:none}   /* в карточке часы — одна кнопка: касание открывает их крупно */
.d-card .dd-t b{font-size:7.5px;padding:1px 2px;right:-6px;top:-5px}
.d-card .dd-t b.dd-me{width:6px;height:6px;padding:0;border-radius:50%;right:-2px;top:-1px}   /* занятие с вами — точкой */
/* часы крупно — поверх окна дел, под меню выбора */
#ddBig{position:fixed;inset:0;z-index:11;display:none;align-items:center;justify-content:center;background:#05060ab8;padding:12px}
#ddBig.on{display:flex}
#ddBig{transition:background-color .28s}#ddBig.from{background-color:#05060a00}
#ddBig .dd{transform:translate(0,0) scale(1) rotate(var(--rot,0deg));transition:transform .34s cubic-bezier(.2,.9,.3,1.12),opacity .2s}
#ddBig.from .dd{transform:translate(var(--fx,0),var(--fy,0)) scale(var(--fs,.25)) rotate(0deg)}   /* переезжает из карточки в середину, без доворота (автор 04.12.2026) */
.d-card .dd.away{visibility:hidden}   /* пока часы крупно — в карточке их нет: они «ушли» на передний план */
#ddBig.notr,#ddBig.notr .dd{transition:none!important}
#ddBig.closing .dd{transition-duration:.22s;transition-timing-function:cubic-bezier(.5,0,.75,.3)}
#ddBig.closing.from .dd{opacity:.4}
#ddBig.pop .dd-t,#ddBig.pop .dd-mid{animation:ddPop .32s cubic-bezier(.2,.9,.3,1.5) both}
#ddBig.pop .dd-s.s3 .dd-t{animation-delay:.16s}#ddBig.pop .dd-s.s0 .dd-t{animation-delay:.21s}#ddBig.pop .dd-s.s1 .dd-t{animation-delay:.26s}
#ddBig.pop .dd-s.s2 .dd-t{animation-delay:.31s}#ddBig.pop .dd-mid{animation-delay:.1s}
@keyframes ddPop{from{transform:translate(-50%,-50%) scale(0);opacity:0}to{transform:translate(-50%,-50%) scale(1);opacity:1}}
/* выбор дела — в том же окне (автор 04.12.2026): нажатый сектор раздувается, часы уходят в него и гаснут, на их месте —
   список; после выбора список сжимается обратно в жетон, часы возвращаются, новый жетон всплывает */
/* сначала циферблат поворачивается — выбранная часть встаёт наверх (автор 04.12.2026), жетоны при этом остаются стоймя;
   потом приближается к ней: точка жетона наверху (0,295 стороны от центра) стоит на месте — сдвиг 0,295 × (1,8 − 1) = 23,6 % */
#ddBig.turn .dd{pointer-events:none;transition:transform .32s cubic-bezier(.5,0,.25,1),opacity .2s}
#ddBig .dd-t img,#ddBig .dd-mid img{transform:rotate(calc(-1 * var(--rot,0deg)));transition:transform .32s cubic-bezier(.5,0,.25,1)}
#ddBig.zoom .dd{transform:translate(0,23.6%) scale(1.8) rotate(var(--rot,0deg));opacity:0;pointer-events:none;transition:transform .3s cubic-bezier(.45,0,.7,.4),opacity .26s ease-in}
#ddBig .dd-t.just{animation:ddPop .36s cubic-bezier(.2,.9,.3,1.6) both;animation-delay:var(--jd,.2s)}
#dpick.inbig{border-top:4px solid var(--sk,var(--iron-hi))}
@media (prefers-reduced-motion:reduce){#ddBig .dd,#ddBig.turn .dd{transform:none;transition:opacity .15s}#ddBig.from .dd,#ddBig.zoom .dd{transform:none;opacity:0}#ddBig .dd-t img,#ddBig .dd-mid img{transform:none}#ddBig.pop .dd-t,#ddBig.pop .dd-mid,#ddBig .dd-t.just{animation:none}}
.ddb-p{display:flex;flex-direction:column;align-items:center;gap:12px;width:min(94vw,400px);padding:14px 14px 12px;border:1px solid #3a2a18;border-radius:6px;
  background:radial-gradient(ellipse at 40% 25%,#d9c8a1,var(--parch) 60%,var(--parch-2));box-shadow:inset 0 0 12px #5a40208c,0 10px 30px #000c;color:var(--ink)}
.ddb-h{align-self:stretch;display:flex;align-items:center;gap:10px}
.ddb-f{flex:none;width:48px;height:48px;border:2px solid #2a1d12;outline:1px solid var(--c);border-radius:3px;overflow:hidden;background:#141210}
.ddb-f img{display:block;width:100%;height:100%;object-fit:cover}.ddb-f img.pf-velaina{transform:scaleX(-1)}
.ddb-h h3{margin:0;font:400 22px/1.1 var(--f-display)}.ddb-h h3 small{display:block;font:12px var(--f-ui);color:#6a5030;margin-top:2px}
#ddBig .dd{width:min(86vw,360px);height:min(86vw,360px);margin:0}#ddBig .dd-t{width:21%;height:21%}   /* жетоны крупнее (автор 03.12.2026) */
.dd-mid{position:absolute;left:50%;top:50%;width:25%;height:25%;transform:translate(-50%,-50%);border-radius:50%;z-index:1;   /* касание по кружку — мимо секторов, ничего не открывает */
  box-shadow:0 0 0 3px #1c1a17,0 0 0 5.5px #6f7276,0 0 0 7px #1c1a17,0 3px 8px #000c}
.dd-mid img{display:block;width:100%;height:100%}
#ddBig .dd-t img{box-shadow:0 0 0 3px var(--ac),0 0 12px color-mix(in srgb,var(--ac) 55%,transparent),0 2px 5px #000c}
#ddBig .dd-s.now .dd-t img{box-shadow:0 0 0 3.5px #fff6d8,0 0 14px var(--ac),0 2px 5px #000c}
#ddBig .dd-t img.tw,#ddBig .dd-s.now .dd-t img.tw{box-shadow:none;filter:drop-shadow(0 0 4px var(--ac)) drop-shadow(0 2px 2px #000)}   /* башня — без кольца, как в карточке */
#ddBig .dd-t b{font-size:12px;padding:2px 4px;border-radius:8px;right:-3px;top:-1px}   /* «×2» — вплотную к жетону (автор 03.12.2026) */
.ddb-l{align-self:stretch;display:grid;grid-template-columns:1fr 1fr;gap:4px 12px}
.ddb-l p{margin:0;display:flex;align-items:center;gap:6px;font:12.5px var(--f-ui);color:#5a4020}.ddb-l p span{margin-left:auto;font-weight:600;color:#2a1d12}
.ddb-l p b{flex:none;width:10px;height:10px;border-radius:2px;box-shadow:0 0 0 1px #0008}.ddb-l p.past{opacity:.45}.ddb-l p.now span{color:#7a2a10}
.ddb-p .dp-ok{align-self:stretch;min-height:46px}
.d-card.f .d-pill{padding:2px 24px}   /* полоса этера уже — плашка чисел без широких краёв */
.d-card .d-nm{margin:3px 0 0;display:block;text-align:center;font:400 15px/1.05 var(--f-display);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.d-card .d-nm small{display:block;margin:1px 0 0;font:10.5px var(--f-data);color:#5a4020}
.d-card.f .d-row{margin:1px 0}.d-kw{margin:3px 0 0}
.d-mini{gap:5px;margin:4px 0 0}.d-mini .bw img{width:14px;height:14px}.d-mini .bw img.cnd{width:13px;height:21px;margin-top:-7px}
.d-mini .bw i{margin:0 6px 0 12px}
/* края по вертикали (автор 03.12.2026: «плашки по вертикали одинаковы»): значки — колонкой 16 px, как флакон этера; рамка полосы
   выступает на 6 px за жёлоб, поэтому отступ слева 12 = зазор 6 + выступ 6 — левая рамка усталости под левой рамкой этера,
   справа 6 — правая рамка настроения под правой этера */
.d-mini .bw{gap:0}.d-mini .bw img,.d-mini .bw img.cnd{width:16px;object-fit:contain}
.d-mini .bw,.d-mini .bw:has(img.cnd){align-items:center}.d-mini .bw img.cnd+i{margin-bottom:0}   /* настроение — на одной высоте с соседями (автор 03.12.2026: «ушла вверх»): свеча не поднимает полосу */
.d-st .tr u,.d-st .tr s{position:absolute;top:0;bottom:0;background:url(./ui/bars/seg_on.webp) 0 50%/auto 100% repeat-x}
.d-st .tr s.up{animation:tirePulse 1.1s ease-in-out infinite}.d-st .tr s.dn{opacity:.3;filter:grayscale(.6)}
.d-pair{flex-direction:row;gap:8px;padding:0;background:none;box-shadow:none;margin:1px 0 2px}.d-pair .bw{flex:1;min-width:0;margin:0}
.d-pair .bw img.cnd{margin-top:-8px}
.d-kw{margin:0 0 3px;font:10.5px var(--f-data);color:#6a5030}.d-kw b{color:#2a1d12}.d-kw em{font-style:normal;color:#2f7a1e}.d-kw i{font:italic 10.5px var(--f-ui);color:#5a4020}
`;

/* Часы дня: круг 100×100, ночь сверху (120°), утро → день → вечер по часовой; в каждом отрезке — по точке на мага:
   заливка — дело, обводка — цвет мага; спит весь день — тёмная точка. */
const pt = (deg, r) => { const a = deg * Math.PI / 180; return [50 + r * Math.sin(a), 50 - r * Math.cos(a)]; };
const arc = (a0, a1, r, fill) => { const [x0, y0] = pt(a0, r), [x1, y1] = pt(a1, r);
  return `<path d="M50 50L${x0.toFixed(1)} ${y0.toFixed(1)}A${r} ${r} 0 ${a1 - a0 > 180 ? 1 : 0} 1 ${x1.toFixed(1)} ${y1.toFixed(1)}Z" fill="${fill}"/>`; };
/* Слои часов (автор 02.12.2026: «в стиле макета, со стрелками», в левом верхнем углу): циферблат — картинка Carbon
   (./ui/clock_dial.webp; нет её — простой SVG), поверх — точки дел, стрелки (картинки-квадраты с осью в центре,
   остриём вверх — ./ui/clock_hour.webp, ./ui/clock_min.webp), над ними ось-бляха (./ui/clock_hub.webp) и номер дня. */
const ACT_ART = k => `./ui/act_${k}.webp`;   // жетоны занятий (Carbon, бриф 3)
// режет ../../Арты/Оборона — часы 2026-12-02/вырезать.py
const ART = { act_rest: ACT_ART("rest"), act_train: ACT_ART("train"), act_drill: ACT_ART("drill"), act_sleep: ACT_ART("sleep"), dial: "./ui/clock_dial.webp", hub: "./ui/clock_hub.webp", sun: "./ui/clock_sun.webp", moon: "./ui/clock_moon.webp", hour: "./ui/clock_hour.webp", min: "./ui/clock_min.webp" }, artOk = {};
const SECT = [[60, 140, "#b98a3a"], [140, 220, "#a4752e"], [220, 300, "#7e4e26"]];   // утро, день, вечер; ночь — от −60 до 60
function faceSvg() {
  const R = 42;
  let s = `<svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="47" fill="#1c1a17" stroke="#7d6a44" stroke-width="3"/>`;
  s += arc(-60, 60, R, "#2c2645");
  SECT.forEach(([a0, a1, f]) => { s += arc(a0, a1, R, f); });
  for (const a of [-60, 60, 140, 220]) { const [x, y] = pt(a, R);
    s += `<line x1="50" y1="50" x2="${x.toFixed(1)}" y2="${y.toFixed(1)}" stroke="#1c1a17" stroke-width="2"/>`; }
  const [mx, my] = pt(0, 34); s += `<path d="M${mx + 3} ${my - 6}a7 7 0 1 0 4 11 5.5 5.5 0 1 1-4-11z" fill="#d9d2f2"/>`;
  return s + `</svg>`;
}
/* Кружки дел на часах: жетон занятия (./ui/act_*.webp, Carbon по макету: кровать, склянка, круг с циркулем, сон без сил;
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
    const dela = document.createElement("div");
    dela.id = "dela";
    dela.setAttribute("role", "dialog");
    dela.setAttribute("aria-modal", "true");
    dela.setAttribute("aria-label", "Дела магов");
  $("app").appendChild(dela);
  let morningAt = 0, toastT = 0, lastClock = "";
  /* часы героя (дела на сутки): цвета секторов, ночь героя — «на стене» или «сон», жетон дела */
  const SKY = ["#d6bf8c", "#b39765", "#a2633a", "#18223d"], PART4 = [...SLOT_RU, "ночь"];
  const nightOf = (d, i) => (d.night || [])[i] || "wall";
  const actImg = a => a === "wall" ? `<img class="tw" src="./ui/r_tower.webp" alt="">` : `<img src="${artOk["act_" + a] ? ACT_ART(a) : ACT_ICON[a]}" alt="">`;
  // ночной сон — кровать с луной (жетон отдыха; автор 08.12.2026: «у нас уже есть иконка сна»); лицо на подушке — только «спит без сил»
  const nightImg = v => actImg(v === "sleep" ? "rest" : v);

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
        + (artOk["act_" + a] ? `<img src="${ACT_ART(a)}" alt="">` : `<u style="background:${ACT_COL[a]}"></u>`) + `</span>`).join(""))
      + `<span class="mgl-c n${done >= 3 ? " now" : ""}" title="ночь: ${NIGHT_RU[nightOf(d, i)]}">${nightImg(nightOf(d, i))}</span>` + `</span>`; }).join("");
  }
  const mgn = document.createElement("div"); mgn.className = "mgn"; mgn.setAttribute("aria-label", "Маги: этер и сбор круга"); stage.appendChild(mgn);
  /* ночная колонка: строится раз в ночь (nightMages), каждый кадр HUD — только кольцо, число и полоса (nightTick) */
  function nightMages() {
    const hs = G.heroes(), w = G.ward && G.ward();
    mgn.innerHTML = G.mages().map((m, i) => { const h = hs[i] || {}, f = { mood0: h.mood ?? 60, broken: !!h.broken, tire0: h.tire || 0, tireNight: h.tire || 0 },
        face = moodFace(f, false), fu = faceUrl(m.name, face);
      // спит по плану ночи, пока не разбудили (m.woke, sim/mages.js)
      const off = nightOf(G.day() || {}, i) === "sleep" && !m.woke;
      return `<span class="mgn-r${off ? " off" : ""}" style="--c:${m.col}" title="${m.name}${off ? " — спит; коснитесь, чтобы разбудить" : ""}"><i class="mgn-a">${fu ? `<img class="${PF[m.name] || ""}" src="${fu}" alt="${m.name}">` : `<b>${m.name[0]}</b>`}</i><span class="mgn-e"><b></b><i><u></u></i></span></span>`; }).join("")
      + (w ? `<span class="mgn-r ward" title="Страж — бьёт сам, кто ближе к крепости"><i class="mgn-a"><img src="./ui/r_tower.webp" alt="Страж"></i><span class="mgn-e"><b></b><i><u></u></i></span></span>` : "");
    nightTick();
  }
  /* спящую можно разбудить (автор 09.12.2026): первое касание — подсказка с ценой, второе за 4 с — будит (G.wake) */
  let wakeI = -1, wakeT = 0;
  mgn.addEventListener("click", e => { const r = e.target.closest(".mgn-r.off"); if (!r || !G.wake) return;
    const i = [...mgn.querySelectorAll(".mgn-r")].indexOf(r), again = wakeI === i && performance.now() - wakeT < 4000;
    wakeI = again ? -1 : i; wakeT = performance.now(); G.wake(i, !again); });
  function nightTick() {
    if (!stage.classList.contains("night-on")) return;
    const rows = mgn.querySelectorAll(".mgn-r"), w = G.ward && G.ward();
    [...G.mages(), ...(w ? [w] : [])].forEach((m, i) => { const r = rows[i]; if (!r) return;
      const p = m.job && m.dur > 0 ? Math.max(0, Math.min(1, 1 - m.busy / m.dur)) : 0;
      r.style.setProperty("--p", p.toFixed(3)); r.classList.toggle("low", m.E < 50);
      r.querySelector("b").textContent = fmt(m.E); r.querySelector("u").style.width = (100 * Math.max(0, m.E) / m.max).toFixed(1) + "%"; });
  }
  function renderClock(force) {
    const ph = G.phase(), day = ph === "day";
    if (!G.day()) return;   // картинки часов догрузились раньше, чем начался забег
    if (force) lastClock = "";
    const d = G.day(), cols = G.mages().map(m => m.col), key = ph + G.dayN() + JSON.stringify(d) + G.N() + Object.keys(artOk).join() + G.paused() + G.speed();
    if (key === lastClock) return; lastClock = key;
    const free = d.plan.every(p => p.every(a => a === "rest"));
    /* внизу — одна кнопка (решено автором 03.12.2026): пока день не прошёл — «Дальше» (пропустить утро, день, вечер),
       после вечера на её месте — «К бою» */
    const done = d.done || 0, PART = ["утро", "день", "вечер"];
    /* день идёт сам (05.12.2026): «Дальше» больше нет — время дня с паузой и скоростью, «К бою» — в любой момент дня */
    const hh = Math.min(G.t0() + (d.hours || 0), 24), pz = G.paused(), sp = G.speed();
    cgo.classList.toggle("day", day);
    /* «К бою» убран (автор 05.12.2026: «перемотка на ночь не нужна — орда теперь не обязательно каждую ночь»): ночь — по часам */
    cgo.innerHTML = !day ? "" : `<button type="button" class="ck-next ck-time${pz ? " paused" : ""}" id="time" aria-label="${String(hh).padStart(2, "0")}:00, ${done < 3 ? PART[done] : "сумерки"}. ${pz ? "Время стоит — коснитесь, чтобы пошло" : "Время идёт — коснитесь для паузы"}">`
      + `<i class="pz" aria-hidden="true">${pz ? "▶" : "❚❚"}</i>`
      + `<span class="tsp${sp > 1 ? " on" : ""}" id="tspd" role="button" aria-label="Скорость времени ×${sp}">×${sp}</span></button>`;
    if (day) {
      $("time").onclick = e => { if (e.target.closest("#tspd")) { G.cycleSpeed(); return; } G.pause(); }; }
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
    const hrs = G.phase() !== "day" ? dayH + NIGHT_H * G.prog() : Math.min(dayH, G.hour());   // день идёт сам — стрелки по часам дня
    const [h0, h1, a0, a1] = SEG.find(q => hrs <= q[1]) || SEG[3];
    const turn = (G.dayN() - 1);   // сутки назад — полный круг часовой и 24 круга минутной
    /* минутная днём — на целом часе, ровно на 12 (автор 03.12.2026: «на 12», как к концу заставки дня) */
    const minH = hrs;
    /* часовая днём — ровно на 3, 6, 9 (автор 03.12.2026: «чтобы часы показывали время ровно: 12, 3, 6, 9»): утро — 3 (90°),
       день — 6 (180°), вечер — 9 (270°), вечер пролистан — 10 (300°, граница ночи); ночью идёт по ночному сектору к 12 и дальше */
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
  // выбрана свеча (автор 03.12.2026)
  const MOOD_ICON = (["heart", "candle", "mask", "cloud"].includes(new URLSearchParams(location.search).get("mood")) && new URLSearchParams(location.search).get("mood")) || "candle";
  /* Свеча растёт с настроением (автор 03.12.2026: «чем лучше настроение, тем выше свеча»): кадры mood_candle_0..5 — от огарка
     до высокой (нарезка — «Арты/Оборона — значок настроения 2026-12-03/вырезать.py»), срыв — погасшая с дымком. */
  const moodIcon = (mood, broken) => MOOD_ICON !== "candle" ? `<img src="./ui/mood_${MOOD_ICON}${broken ? "_broken" : ""}.webp" alt="">`
    : `<img class="cnd" src="./ui/mood_candle_${broken ? "broken" : Math.max(0, Math.min(5, Math.floor(mood / 100 * 6)))}.webp" alt="">`;
  /* Под усталостью — сытость и настроение, две в ряд (автор 03.12.2026; раньше — три с усталостью). Было: под этером
     — три короткие полосы в ряд (вариант «А — ростер» по Darkest Dungeon и базе Arknights, автор 03.12.2026: «собирай
     А»):
     усталость, сытость, настроение — значок и полоса в тонкой рамке; хвост — изменение за день (усталость растёт — пульсирует,
     убывает — бледно), числа и слова — в подсказке. Ниже — сбор и школа. */
  const tbar = (v0, v1) => { const a = Math.max(0, Math.min(100, v0)), b = Math.max(0, Math.min(100, v1)), lo = Math.min(a, b), w = Math.abs(b - a);
    return `<i class="tr"><u style="width:${lo.toFixed(0)}%"></u>${w > 0.5 ? `<s class="${b > a ? "up" : "dn"}" style="left:${lo.toFixed(0)}%;width:${w.toFixed(0)}%"></s>` : ""}</i>`; };
  function statsOf(m, h, f, i) {
    const kW1 = m.kW0 * (1 + DRILL_K * f.drill);
    const up = (a, b) => Math.round(b - a) > 0 ? `<em>+${fmt(b - a)}</em>` : "";
    return `<div class="d-st d-pair d-mini">`
      + `<p class="bw" role="img" aria-label="сытость: ${satWord(f.sat0)}" title="${satWord(f.sat0)}: сытость ${Math.round(f.sat0)} из ${SAT.max}, к вечеру ${Math.round(f.sat)}: тренировка жжёт ${SAT.slot}, отдых ${SAT.rest}, ночь ${SAT.night}; еда три раза в день — пшеница +${SAT.table}, с мясом +${SAT.tasty}. Голодна (ниже ${SAT.hungry}) — отдых возвращает вдвое меньше этера"><img src="./ui/r_meat.webp" alt="">${bar("sat", f.sat0, f.sat)}</p>`
      + `<p class="bw" role="img" aria-label="настроение: ${moodWord(f.mood0, !!h.broken)}" title="${moodWord(f.mood0, !!h.broken)}: настроение ${Math.round(f.mood0)} из 100, к вечеру ${Math.round(f.mood)}; польза тренировок ×${String(f.mm).replace(".", ",")}; ниже 15 — обижена и не тренируется${h.broken ? "; сорвалась — всё хорошее действует втрое слабее, пока не отойдёт" : ""}">${moodIcon(f.mood0, !!h.broken)}${h.broken ? `<i class="md brk"><u style="width:100%"></u></i>` : bar("md", f.mood0, f.mood)}</p>`
      + `</div><p class="d-kw" title="сбор этера — скорость каста: столько этера в секунду маг вливает в круг; отработка кругов ускоряет. Специализация — школа; у кого нет — с 10-го уровня экзамен и выбор">сбор <b>${fmt(m.kW)}</b>${up(m.kW, kW1)} Э/с · <i>${SCHOOL[m.name] || "без школы"}</i></p>`;
  }
  /* Часы героя и сводка (автор 03.12.2026). k: 0 утро, 1 день, 2 вечер, 3 ночь. */
  /* секторы: утро 45–135°, день 135–225°, вечер 225–315°, ночь 315–405° (от 12 по часовой); у главных часов — 60/140/220/300 */
  const DSEC = [[45, 135], [135, 225], [225, 315], [315, 405]], DFACE = 0.88, DTOK = 0.56;   /* сектор — до внутреннего края обода, крупные жетоны не срезаются */   /* четыре равных (автор 03.12.2026) — циферблат clock_dial4.png */
  const dpt = (deg, r) => { const a = deg * Math.PI / 180; return [50 + 50 * r * Math.sin(a), 50 - 50 * r * Math.cos(a)]; };
  const dclip = ([a0, a1]) => { const p = ["50% 50%"];
    for (let a = a0; a <= a1 + 1e-6; a += 10) { const [x, y] = dpt(a, DFACE); p.push(`${x.toFixed(1)}% ${y.toFixed(1)}%`); }
    return `clip-path:polygon(${p.join(",")})`; };
  function dialOf(i, d, sleep, f, big = false) {   // big — крупные часы: жетоны дальше от центра, в центре — кружок текущей части
    const dn = d.done || 0, nt = nightOf(d, i);
    const sec = [0, 1, 2, 3].map(k => { const a = k === 3 ? nt : sleep ? "sleep" : d.plan[i][k], past = k < 3 && k < dn, now = k === Math.min(dn, 3) && !(sleep && k < 3);
      const short = k < 3 && !past && f.short.includes(k - dn), name = k === 3 ? NIGHT_RU[nt] : sleep ? "спит без сил" : ACTS[a];
      const me = k < 3 && (d.withMe || [])[k] === i, why = short ? ` — ${f.why[k - dn] || "мало этера"}` : "", lab = `${PART4[k]}: ${name}${why}${me ? ", с вами ×2" : ""}`;
      const [x, y] = dpt((DSEC[k][0] + DSEC[k][1]) / 2, big ? 0.59 : DTOK);
      return `<button type="button" class="dd-s s${k} a-${a}${past ? " past" : ""}${now ? " now" : ""}${short ? " short" : ""}" data-i="${i}" data-k="${k}" style="${dclip(DSEC[k])}" title="${lab}" aria-label="${lab}"${past || (sleep && k < 3) ? " disabled" : ""}>`
        + `<span class="dd-t" style="left:${x.toFixed(1)}%;top:${y.toFixed(1)}%">${k === 3 ? nightImg(a) : actImg(a)}</span></button>`
        + (me || short ? `<span class="dd-t dd-bd" style="left:${x.toFixed(1)}%;top:${y.toFixed(1)}%">${me ? `<b class="dd-me">${big ? "×2" : ""}</b>` : ""}${short ? `<b class="dd-no">!</b>` : ""}</span>` : ""); }).join("");   /* в карточке «×2» — точкой без текста (автор 03.12.2026) */   /* метки — поверх, вне сектора: край сектора их не режет */
    const mid = big ? `<span class="dd-mid" title="сейчас: ${dn < 3 ? PART4[dn] : "вечер прошёл, впереди ночь"}"><img src="./ui/part_${Math.min(dn, 3)}.webp" alt=""></span>` : "";   /* кружок текущей части суток (автор 03.12.2026) — рисунок, снятый с сектора */
    return `<div class="dd" data-i="${i}" role="group" aria-label="Дела на сутки — касание: часы крупно">${sec}${mid}</div>`;   /* солнце в центре убрано (автор 03.12.2026) — ось циферблата как есть */
  }
  function renderDela() {
    if (!dela.classList.contains("on")) return;
    const d = G.day(), ms = G.mages(), hs = G.heroes();
    const cards = ms.map((m, i) => {
      // прошедшие части уже в силе; «с вами» — занятие вместе
      const h = hs[i], dn = d.done || 0, f = forecast(h, d.plan[i].slice(dn), m.E, m.max, G.G0(i), 1, d.plan[i].slice(dn).map((_, j) => (d.withMe || [])[dn + j] === i)), sleep = d.sleep[i];
      const eNow = 100 * f.E0 / f.max, eEve = 100 * f.E / f.max;
      const face = moodFace(f, sleep), fu = faceUrl(m.name, face);
      return `<div class="d-card f" style="border-left:5px solid ${m.col}">`
        + `<div class="d-left">${fu ? `<div class="d-face" style="--c:${m.col}" title="${m.name} — ${FACE_RU[face]}"><img class="${PF[m.name] || ""}" src="${fu}" alt="${m.name} — ${FACE_RU[face]}" onerror="this.parentNode.remove()">${fogOf(h.broken ? 1 : Math.max(0, Math.min(1, (75 - f.mood0) / 75)))}</div>` : ""}<h3 class="d-nm">${m.name}<small title="уровень — по запасу этера (как в td-noch, game/stats.js)">ур. ${levelOf(((m.ml0 || 0) + h.ml) * G.G0(i))}</small></h3></div>`   /* имя и уровень — под портретом (автор 03.12.2026) */
        + `<div class="d-main">`   /* «сбор быстрее на N %» — теперь в характеристиках под портретом (сбор, Э/с) */
        // автор 03.12.2026: «текущее / макс; прирост — текущее +80 / макс»
        + `<div class="d-row"><img class="d-ic" src="./ui/bars/icon_vial.webp" alt="этер"><i>${eEve >= eNow ? `<s style="left:${eNow.toFixed(1)}%;width:${(eEve - eNow).toFixed(1)}%;--l:${eNow.toFixed(1)};--w:${(eEve - eNow).toFixed(1)}"></s><u style="width:${eNow.toFixed(1)}%;--f:${eNow.toFixed(1)}"></u>` : `<u style="width:${eEve.toFixed(1)}%;--f:${eEve.toFixed(1)}"></u><s class="loss" style="left:${eEve.toFixed(1)}%;width:${(eNow - eEve).toFixed(1)}%;--l:${eEve.toFixed(1)};--w:${(eNow - eEve).toFixed(1)}"></s>`}<span class="d-val" title="этер сейчас / запас; зелёным — сколько прибавит день, красным — сколько убудет (тренировки тратят этер)"><b class="d-pill">${fmt(f.E0)}${Math.round(f.E - f.E0) > 0 ? `<em class="up">+${fmt(f.E - f.E0)}</em>` : Math.round(f.E0 - f.E) > 0 ? `<em class="dn">−${fmt(f.E0 - f.E)}</em>` : ""}<span class="sl">/</span>${fmt(f.max)}</b></span></i></div>`
        + `<div class="d-row t"><img class="d-ic" src="./ui/bars/icon_weight.webp" alt="усталость"><i title="усталость ${Math.round(f.tire0)} из 100, к вечеру ${Math.round(f.tire)}: пульсирует — сколько прибавит день, бледное — сколько снимет отдых; 100 — утром без сил, день сна">${[0, 1, 2, 3, 4].map(k => { const c = v => Math.max(0, Math.min(1, v / 20 - k)), a = c(f.tire0), b = c(f.tire);
          return `<b><u style="--p:${Math.min(a, b).toFixed(2)}"></u>${b > a ? `<s class="up" style="--a:${a.toFixed(2)};--b:${b.toFixed(2)}"></s>` : a > b ? `<s class="dn" style="--a:${b.toFixed(2)};--b:${a.toFixed(2)}"></s>` : ""}</b>`; }).join("")}</i></div>`   /* усталость — во всю ширину, делениями (автор 03.12.2026) */
        + statsOf(m, h, f, i)   /* сводка «что даст» по частям снята (автор 03.12.2026: «усталость и т. д. и так показывается плашками») */
        + (sleep ? `<div class="d-why">Без сил — спит весь день.</div>` : nightOf(d, i) === "wall" && f.tireNight >= TIRE.max ? `<div class="d-why">После ночи будет без сил и завтра проспит весь день.</div>` : "")
        + `</div>${dialOf(i, d, sleep, f)}</div>`; }).join("");   /* часы — справа, под большим пальцем (вариант «А — ростер», автор 03.12.2026) */
    const part = (d.done || 0) < 3 ? SLOT_RU[d.done || 0] : "вечер прошёл";
    dela.innerHTML = `<div class="d-head"><h2>Дела<small>день ${G.dayN()} · ${part}</small></h2><button type="button" class="d-x" id="dClose" aria-label="Закрыть">✕</button></div>`
      // закрыть — и снизу, под большим пальцем   // пояснение абзацем снято (автор 03.12.2026: «чтобы UI говорил, что сколько даёт») — польза дела подписана на самом отрезке (actFx)
      + `<div class="b-body">${cards}</div><div class="d-foot"><button type="button" class="dp-ok" id="dDone">Готово</button></div>`;
    $("dClose").onclick = closeDela; $("dDone").onclick = closeDela;
    renderBig();   // крупные часы открыты — обновить после выбора
  }
  /* Меню выбора дела (автор 03.12.2026: «при клике на действие — меню, что выбрать персонажу»): касание отрезка — лист снизу
     с делами и их пользой; у тренировок — «… с вами»: игрок занимается сам, мини-игра до ×2 (одна героиня на часть дня —
     выбор переходит от прежней). На «Дальше» её игра откроется сразу. */
  /* Окно — посередине экрана (автор 03.12.2026: «рука игрока уже посередине — он тянулся к занятию»), вырастает из нажатой
     клетки; касание строки только выбирает, «Принять» — применяет, «Отмена» и касание затемнения — закрыть без изменений. */
  const pickBg = document.createElement("div"); pickBg.id = "dpickBg"; $("app").appendChild(pickBg);
  const pick = document.createElement("div");
  pick.id = "dpick";
  pick.setAttribute("role", "dialog");
  pick.setAttribute("aria-label", "Чем занять");
  $("app").appendChild(pick);
  let pickT = 0, pickWait = false, turnT = 0;
  const RM = matchMedia("(prefers-reduced-motion: reduce)");
  const turnOf = k => ((540 - (DSEC[k][0] + DSEC[k][1]) / 2) % 360) - 180;   // поворот, после которого часть k — наверху (кратчайший)
  function showPick(from, k) {   // from — прямоугольник нажатой клетки: окно растёт из неё; k — часть суток (цвет полосы сверху)
    clearTimeout(pickT); clearTimeout(turnT); const inBig = big.classList.contains("on");
    pick.classList.toggle("inbig", inBig); if (k != null) pick.style.setProperty("--sk", SKY[k]);
    pickBg.classList.add("on");   // в крупных часах — прозрачное: второе затемнение не нужно, но касание мимо ловит
    const go = r => { pickWait = false; const vw = innerWidth, vh = innerHeight;
      pick.style.setProperty("--fx", (r ? r.left + r.width / 2 - vw / 2 : 0).toFixed(0) + "px");
      pick.style.setProperty("--fy", (r ? r.top + r.height / 2 - vh / 2 : 0).toFixed(0) + "px");
      if (inBig) big.classList.add("zoom");   // часы приближаются к выбранной части и гаснут, список растёт из её жетона
      pick.classList.add("on", "from");
      requestAnimationFrame(() => requestAnimationFrame(() => { pick.classList.remove("from"); if (!inBig) pickBg.classList.add("vis"); })); };
    if (!inBig || k == null) return go(from);
    /* одно окно (автор 04.12.2026): сначала циферблат поворачивается — выбранная часть встаёт наверх, потом приближается */
    const dd = big.querySelector(".dd"), o = big.getBoundingClientRect(), w = dd.offsetWidth, tw = w * 0.21;
    // жетон наверху, после поворота
    const top = { left: o.left + dd.offsetLeft + w / 2 - tw / 2, top: o.top + dd.offsetTop + w * (0.5 - 0.295) - tw / 2, width: tw, height: tw };
    const rot = turnOf(k); big.classList.add("turn"); big.style.setProperty("--rot", rot + "deg");
    pickWait = true;
    pickT = setTimeout(() => go(top), RM.matches || !rot ? 0 : 320);   // поворот быстрее на 30 % (автор 04.12.2026: «игроку надоест»)
  }
  function unturn() {   // крупные часы — назад: из приближения, потом поворот обратно
    clearTimeout(turnT); big.classList.remove("zoom"); big.style.setProperty("--rot", "0deg");
    turnT = setTimeout(() => big.classList.remove("turn"), 330);
  }
  function hidePick(k) {   // k — что поменяли: этот жетон всплывёт в вернувшихся часах
    if (!pick.classList.contains("on") && !pickWait) return;
    clearTimeout(pickT); pickWait = false; pick.classList.add("from"); pickBg.classList.remove("vis");
    if (big.classList.contains("turn")) {
      const zoomed = big.classList.contains("zoom"), rot = parseFloat(big.style.getPropertyValue("--rot")) || 0, back = RM.matches ? 0 : (zoomed ? 0.3 : 0) + (rot ? 0.32 : 0);
      const t = k != null && big.querySelector(`.dd-s.s${k} .dd-t`);
      if (t) { t.style.setProperty("--jd", back.toFixed(2) + "s"); t.classList.add("just"); }   // новый жетон — когда часы встанут
      void big.offsetWidth; big.classList.remove("zoom");   // часы — назад (и новые после перерисовки — тоже с переходом)
      clearTimeout(turnT); turnT = setTimeout(unturn, zoomed && !RM.matches ? 300 : 0);
    }
    pickT = setTimeout(() => { pick.classList.remove("on", "from"); pickBg.classList.remove("on"); }, 230); }
  pickBg.onclick = () => hidePick();
  function openPick(i, k, from) { SND_("parch_open");
    const d = G.day(), ms = G.mages(), m = ms[i], cur = d.plan[i][k], wm = d.withMe || [], me = wm[k] === i, other = wm[k] != null && wm[k] !== i ? ms[wm[k]].name : null;
    /* три строки (автор 03.12.2026: «объединить, минималистично»): строка — дело само; у тренировок справа «с вами ×2» —
       то же дело, но вы занимаетесь вместе (мини-игра; название — в подсказке кнопки) */
    const opt = act => { const on = cur === act && !me, onMe = cur === act && me, tr = act !== "rest";
      return `<div class="dp-r"><button type="button" class="dp-o${on ? " on" : ""}" data-a="${act}"><img src="${artOk["act_" + act] ? ACT_ART(act) : ACT_ICON[act]}" alt="">`
        + `<span><b>${ACTS[act]}</b>${actFx(act, m, i)}</span></button>`
        + (tr ? `<button type="button" class="dp-me${onMe ? " on" : ""}" data-a="${act}" data-me="1" title="Заниматься вместе: мини-игра «${G.mgFor(act, k, i)}», от ×0,5 до ×2" aria-label="${ACTS[act]} — с вами, мини-игра до ×2"><small>с вами</small><b>×2</b></button>` : "")
        + `</div>`; };
    pick.innerHTML = `<h3>${m.name} · ${SLOT_RU[k]}${other ? `<small>с вами сейчас: ${other}</small>` : ""}</h3>` + opt("rest") + opt("train") + opt("drill")
      + `<div class="dp-f"><button type="button" class="mg-skip" id="dpNo">Отмена</button><button type="button" class="dp-ok" id="dpOk">Принять</button></div>`;
    let sel = { act: cur, me };   // выбор до «Принять»
    const mark = () => pick.querySelectorAll(".dp-o, .dp-me").forEach(b => b.classList.toggle("on", b.dataset.a === sel.act && !!b.dataset.me === sel.me));
    showPick(from, k);
    pick.onclick = e => { const b = e.target.closest(".dp-o, .dp-me");
      if (b) { sel = { act: b.dataset.a, me: !!b.dataset.me }; SND_("pen"); mark(); return; }
      if (e.target.closest("#dpNo")) { SND_("cancel"); return hidePick(); }
      if (e.target.closest("#dpOk")) { SND_("seal");
        const why = setSlot(G.day(), i, k, sel.act, sel.me);
        if (why) toast(why);
        renderDela();
        renderClock();
        hidePick(k); } };   // сначала перерисовка — часы возвращаются уже с новым жетоном
  }
  /* Часы крупно (автор 03.12.2026: «руками выбирать занятия в циферблатах сложно — при клике часы открываются на весь экран»):
     касание маленьких часов в карточке — те же часы во весь экран, касание сектора там — меню дела (как раньше). */
  const big = document.createElement("div");
  big.id = "ddBig";
  big.setAttribute("role", "dialog");
  big.setAttribute("aria-modal", "true");
  $("app").appendChild(big);
  let bigI = null;
  function renderBig() {
    if (bigI == null) return;
    const i = bigI, d = G.day(), m = G.mages()[i], h = G.heroes()[i], dn = d.done || 0, sleep = d.sleep[i];
    const f = forecast(h, d.plan[i].slice(dn), m.E, m.max, G.G0(i), 1, d.plan[i].slice(dn).map((_, j) => (d.withMe || [])[dn + j] === i));
    big.setAttribute("aria-label", `${m.name}: дела на сутки — касание мимо часов закрывает`);
    big.innerHTML = dialOf(i, d, sleep, f, true);
    // в карточке их нет, пока они крупно (автор 04.12.2026)   /* только часы, без панели, портрета, подписей и кнопки (автор 03.12.2026: «оставь только часы, без заднего фона») */
    dela.querySelectorAll(".d-card .dd").forEach((e, j) => e.classList.toggle("away", j === i));
  }
  /* Появление и уход (автор 03.12.2026: «анимации появления и убирания часов»): часы вырастают из маленьких в карточке
     с доворотом, фон темнеет, жетоны и кружок части всплывают по очереди; уходят — сжимаются обратно в свою карточку. */
  let bigT = 0;
  function bigFrom(i) {   // где маленькие часы этой героини: сдвиг центра и масштаб относительно крупных
    const sm = dela.querySelectorAll(".d-card .dd")[i], bg = big.querySelector(".dd"); if (!sm || !bg) return;
    // offset* — без transform: место крупных часов в покое
    const a = sm.getBoundingClientRect(), o = big.getBoundingClientRect(), w = bg.offsetWidth;
    const bx = o.left + bg.offsetLeft + w / 2, by = o.top + bg.offsetTop + bg.offsetHeight / 2;
    big.style.setProperty("--fx", (a.left + a.width / 2 - bx).toFixed(1) + "px");
    big.style.setProperty("--fy", (a.top + a.height / 2 - by).toFixed(1) + "px");
    big.style.setProperty("--fs", (a.width / w).toFixed(3));
  }
  function openBig(i) { SND_("clock_open");
    clearTimeout(bigT); bigI = i; renderBig();
    clearTimeout(turnT);
    big.classList.remove("closing", "zoom", "turn");
    big.style.setProperty("--rot", "0deg");
    big.classList.add("on", "notr");
    bigFrom(i);   // сначала место, без переходов —
    big.classList.add("from", "pop"); void big.offsetWidth; big.classList.remove("notr");   // иначе первый раз вырастали из центра
    requestAnimationFrame(() => requestAnimationFrame(() => big.classList.remove("from")));
    bigT = setTimeout(() => big.classList.remove("pop"), 700);   // после выбора дела жетоны не всплывают заново
  }
  function closeBig() {
    if (!big.classList.contains("on")) { bigI = null; return; } SND_("clock_close");
    clearTimeout(bigT); const i = bigI; bigI = null; if (i != null) bigFrom(i);
    clearTimeout(pickT); clearTimeout(turnT); if (pickWait) { pickWait = false; pickBg.classList.remove("on"); }
    big.classList.remove("pop", "zoom", "turn"); big.style.setProperty("--rot", "0deg"); big.classList.add("closing", "from");
    bigT = setTimeout(() => { big.classList.remove("on", "from", "closing");
      // маленькие часы — на место, когда крупные в них ушли
      dela.querySelectorAll(".d-card .dd.away").forEach(e => e.classList.remove("away")); }, 240);
  }
  big.addEventListener("click", e => { if (!e.target.closest(".dd")) return closeBig();
    const b = e.target.closest(".dd-s"); if (!b || b.disabled) return; const k = +b.dataset.k, t = b.querySelector(".dd-t");
    (k === 3 ? openNight : openPick)(+b.dataset.i, k, (t || b).getBoundingClientRect()); });
  dela.addEventListener("click", e => { const dd = e.target.closest(".dd"); if (dd) openBig(+dd.dataset.i); });
  /* Ночь героя — два варианта (автор 03.12.2026: «ночью можно отправить спать, если не нужен ночью») */
  function openNight(i, k, from) { SND_("parch_open");
    const d = G.day(), m = G.mages()[i], h = G.heroes()[i], dn = d.done || 0, f = forecast(h, d.plan[i].slice(dn), m.E, m.max, G.G0(i)), cur = nightOf(d, i);
    const vial = `<img src="./ui/bars/icon_vial.webp" alt="">`, wt = (t, ok) => `<i class="t${ok ? " ok" : ""}"><img src="./ui/bars/icon_weight.webp" alt="">${t}</i>`;
    const fx = { wall: `<span class="d-fx"><i class="nt">собирает круги</i>${wt(`+${TIRE.night}`)}</span>`,
      sleep: `<span class="d-fx"><i class="e" title="к утру">${vial}+${fmt(sleepGain(f.E, f.max, f.sat))}</i>${wt(`−${TIRE.rest}`, true)}<i class="nt">на поле не выйдет</i></span>` };
    pick.innerHTML = `<h3>${m.name} · ночь</h3>` + NIGHT_ORDER.map(v => `<div class="dp-r"><button type="button" class="dp-o${cur === v ? " on" : ""}" data-n="${v}">${nightImg(v)}<span><b>${v === "wall" ? "На стене" : "Сон"}</b>${fx[v]}</span></button></div>`).join("")
      + `<div class="dp-f"><button type="button" class="mg-skip" id="dpNo">Отмена</button><button type="button" class="dp-ok" id="dpOk">Принять</button></div>`;
    let sel = cur; showPick(from, k);
    pick.onclick = e => { const b = e.target.closest(".dp-o");
      if (b) { sel = b.dataset.n; SND_("pen"); pick.querySelectorAll(".dp-o").forEach(x => x.classList.toggle("on", x.dataset.n === sel)); return; }
      if (e.target.closest("#dpNo")) { SND_("cancel"); return hidePick(); }
      if (e.target.closest("#dpOk")) { SND_(sel === "sleep" ? "night_sleep" : "night_wall");
        const why = setNight(G.day(), i, sel);
        if (why) toast(why);
        renderDela();
        renderClock();
        hidePick(k); } };
  }
  /* Окно дел — с анимацией (автор 03.12.2026: «список дел, который открывается из главного экрана, тоже анимировать»):
     выезжает снизу и проявляется, карточки героинь въезжают по очереди; уходит — вниз с затуханием. */
  let delaT = 0;
  function openDela() {
    if (G.phase() !== "day") return; if (!dela.classList.contains("on")) SND_("parch_open");
    clearTimeout(delaT); dela.classList.remove("closing");
    const was = dela.classList.contains("on"); dela.classList.add("on", "pop"); renderDela();
    if (!was) { dela.classList.add("from");
      void dela.offsetWidth;
      requestAnimationFrame(() => requestAnimationFrame(() => dela.classList.remove("from"))); }
    delaT = setTimeout(() => dela.classList.remove("pop"), 800);   // перерисовка после выбора — без повторного въезда
  }
  function closeDela() {
    closeBig(); if (!dela.classList.contains("on") || dela.classList.contains("closing")) return; SND_("parch_close");
    clearTimeout(delaT); dela.classList.remove("pop"); dela.classList.add("closing", "from");
    delaT = setTimeout(() => dela.classList.remove("on", "from", "closing"), 220);
  }
  addEventListener("keydown", e => { if (e.key !== "Escape") return;
    if (pick.classList.contains("on")) hidePick(); else if (big.classList.contains("on")) closeBig(); else if (dela.classList.contains("on")) closeDela(); });

  /* метки угрозы: днём — по метке на сторону, у края поля, если сама сторона за кадром */
  function tick() {
    const day = G.phase() === "day", sides = day ? G.sides() : [];
    hands(false);
    prodTick(day);
    while (thr.children.length < sides.length) thr.appendChild(document.createElement("span"));
    while (thr.children.length > sides.length) thr.lastChild.remove();
    if (!sides.length) return;
    const W = stage.clientWidth, H = stage.clientHeight, cx = W / 2, cy = H / 2, per = Math.round((G.edgeN ? G.edgeN() : G.N()) / sides.length);   // у края — только те, кто идёт с края (без стай логов)
    const mx = 46, myT = 34, myB = 136;   // снизу — часы и кнопки, туда не ставим
    sides.forEach((s, i) => { const el = thr.children[i], [wx, wz] = G.sidePoint(s); let [x, y, behind] = G.project(wx, wz);
      if (behind) { x = 2 * cx - x; y = 2 * cy - y; }
      let dx = x - cx, dy = y - cy;
      const inside = !behind && x > mx && x < W - mx && y > myT && y < H - myB;
      if (!inside) { const kx = dx > 0 ? (W - mx - cx) / dx : dx < 0 ? (mx - cx) / dx : Infinity, ky = dy > 0 ? (H - myB - cy) / dy : dy < 0 ? (myT - cy) / dy : Infinity, k = Math.min(kx, ky);
        x = cx + dx * k; y = cy + dy * k; }
      // слева сверху — колонка магов
      const mr = mgl.getBoundingClientRect(), sr = stage.getBoundingClientRect(), mw = mr.right - sr.left + 30, mh = mr.bottom - sr.top + 14;
      if (mr.width && x < mw && y < mh) { if (y <= myT + 1) x = mw; else y = mh; }
      const ang = Math.atan2(dy, dx) * 180 / Math.PI + 90, txt = `<i style="transform:rotate(${ang.toFixed(0)}deg)"></i>${(G.sideTxt && G.sideTxt(s)) || (per ? fmt(per) : "")}`;
      if (el.innerHTML !== txt) el.innerHTML = txt;
      el.style.left = x.toFixed(0) + "px"; el.style.top = y.toFixed(0) + "px"; });
  }
  function update() {
    const day = G.phase() === "day", night = !day && G.phase() === "night";
    if (night !== stage.classList.contains("night-on")) { stage.classList.toggle("night-on", night);
      if (night) nightMages(); else mgn.innerHTML = ""; }
    nightTick();
    document.querySelector(".hud").classList.toggle("gone", day);   // «день N» днём — заставкой посередине, а не в углу
    renderClock();
  }
  function morning() { morningAt = performance.now();
    lastClock = "";
    closeDela();
    renderClock();
    setTimeout(dayIntro, 30); }   // текст «день N» пишет updateHud — чуть позже
  /* Заставка нового дня: см. .dayin в CSS. Часовая — из глубокой ночи (330°) к 6:00 — началу утра (420° = 60°, там
     же, где часы игры в 6:00; автор 05.12.2026: «поставь начальные часы тоже на 6 утра»). */
  let introT = [];
  let introWait = false;
  function dayIntro() {
    /* звук на телефоне — только после первого касания (правило браузеров): заставка ждёт его, иначе первый день беззвучен
       (автор 04.12.2026: «запускаю демо — часы крутятся, звука нет»); в демо касание — «Начать» на первой карточке */
    const S = window.zastavaAudio;
    if (S && !S.unlocked()) { if (!introWait) { introWait = true; S.whenUnlocked(() => { introWait = false; dayIntro(); }); } return; }
    /* открыт выбор «Продолжить партию? / Новая партия» — заставки нет (автор 08.12.2026: «убери часы в начале игры»): после выбора
       её запускают заново (main.js) — уже с днём и часом партии */
    if (window.zastavaIntroHold) return;
    introT.forEach(clearTimeout); introT = []; const old = stage.querySelector(".dayin"); if (old) old.remove();
    const n = G.dayN(), big = ($("big") && $("big").textContent) || `день ${n}`, sub = ($("sub") && $("sub").textContent) || "";
    const med = artOk.sun && artOk.moon ? `<img class="ck-med sun" src="${ART.sun}" alt=""><img class="ck-med moon" src="${ART.moon}" alt="">` : artOk.hub ? `<img src="${ART.hub}" alt="">` : "";
    const el = document.createElement("div");
    el.className = "dayin";
    el.setAttribute("role", "status");
    el.setAttribute("aria-label", `${big}. ${sub}`);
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
    at(550, () => SND_("day_intro"));   // звук: 1,8 с часового хода под кручение стрелок, удар колокола — на смене луны солнцем (2,35 с)
    at(600, () => { h.style.transition = "transform 1.8s cubic-bezier(.45,0,.3,1)";
      /* 6:00 — начало утра, как часы игры (05.12.2026); продолжили сохранённую партию — к её часу (автор 08.12.2026),
         та же цель, что у часов внизу, в пределах суток после 330° */
      { const t = clockTarget().hour - (G.dayN() - 1) * 360; h.style.transform = `rotate(${(t < 330 ? t + 360 : t).toFixed(1)}deg)`; }
      m.style.transition = h.style.transition;
      // минутная — те же 1,8 с, три круга и ровно на 12 (автор 03.12.2026: «под конец 12 часов, как и нижние часы»)   // стрелка «пробивает» рассвет и встаёт на треть утра (60° + ⅓ × 80°), а не на границе секторов — там она сливается с линией (автор 03.12.2026)
      m.style.transform = "rotate(1080deg)"; });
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
      // район — крупнее (dist), услуга жилого района на его границе — мельче (svc); 08.12.2026
      if (!el) { el = document.createElement("span"); el.innerHTML = `<img src="${s.icon}" alt="">`; el.classList.toggle("dist", !!s.dist); el.classList.toggle("svc", !!s.svc); yi.appendChild(el); yiEl.set(s.id, el); }
      if (s.txt != null && el.dataset.t !== String(s.txt)) { el.dataset.t = String(s.txt);
        el.classList.add("lair");
        el.innerHTML = `<img src="${s.icon}" alt=""><b>${s.txt}</b>`; }   // логово: череп и сколько тварей (05.12.2026)
      const [x, y, behind] = s.scr || G.project(s.x, s.z, s.y);   // scr — над рамкой модели (pinOver в HTML)
      el.style.display = behind ? "none" : ""; el.classList.toggle("off", s.off);
      el.style.left = x.toFixed(0) + "px"; el.style.top = y.toFixed(0) + "px"; }
    for (const [id, el] of yiEl) if (!seen.has(id)) { el.remove(); yiEl.delete(id); }
    const hs = G.hungrySpots ? G.hungrySpots() : [], hseen = new Set();   // голодные гарнизоны — и днём, и ночью
    for (const s of hs) { hseen.add(s.id); let el = hgEl.get(s.id);
      if (!el) { el = document.createElement("span");
        el.className = "hg";
        el.innerHTML = `<img src="${s.icon}" alt="голоден">`;
        yi.appendChild(el);
        hgEl.set(s.id, el); }
      el.classList.toggle("hg2", s.sev >= 2); el.title = s.sev >= 2 ? "вторая голодная ночь — не выйдет" : "голоден: ночью всё ×0,7";
      // проба «пожар»: горит (fire 2) или тушат (fire 1)
      el.classList.toggle("hgf", !!s.fire); el.classList.toggle("hgx", s.fire === 1); if (s.fire) el.title = s.fire === 1 ? "тушат" : "горит — коснитесь, чтобы тушить";
      const [x, y, behind] = s.scr || G.project(s.x, s.z, s.y);   // scr — над рамкой модели (pinOver в HTML)
      el.style.display = behind ? "none" : ""; el.style.left = x.toFixed(0) + "px"; el.style.top = y.toFixed(0) + "px"; }
    for (const [id, el] of hgEl) if (!hseen.has(id)) { el.remove(); hgEl.delete(id); }
  }
  /* «Позаниматься?»: cands — [{ i, name, col, act, game }]; done(i, mul) — с кем играли (−1 — ни с кем) и множитель */
  const ask = document.createElement("div");
  ask.id = "mgAsk";
  ask.setAttribute("role", "dialog");
  ask.setAttribute("aria-label", "Позаниматься с героиней?");
  $("app").appendChild(ask);
  const win = document.createElement("div");
  win.id = "mgWin";
  win.setAttribute("role", "dialog");
  win.setAttribute("aria-label", "Мини-игра");
  $("app").appendChild(win);
  let mgCur = null;
  function trainAsk(cands, part, done) { SND_("parch_open");
    ask.innerHTML = `<h3>Позаниматься? · ${part}</h3><p>Мини-игра с героиней задаст множитель на все её тренировки сегодня — от ×1 до ×2. Раз в день на героиню. Пока решаете — время стоит.</p>`
      + cands.map((c, j) => `<button type="button" class="mg-pick" data-j="${j}" style="border-left:5px solid ${c.col}"><img src="${artOk["act_" + c.act] ? ACT_ART(c.act) : ACT_ICON[c.act]}" alt=""><span><b>${c.name}</b><small>${ACTS[c.act]} · «${c.game}»</small></span><i>×1–2</i></button>`).join("")
      + `<button type="button" class="mg-skip" id="mgNo">Пропустить — все по плану</button>`;
    ask.classList.add("on");
    ask.onclick = e => { const b = e.target.closest("[data-j]"); if (b) { ask.classList.remove("on"); playGame(cands[+b.dataset.j], done); }
      else if (e.target.closest("#mgNo")) { ask.classList.remove("on"); done(-1, 1); } };
  }
  /* правило мини-игры одной строкой — для экрана старта (полное — внутри игры) */
  const MG_RULE = { "На износ": "Жмите — этер вокруг неё растёт. Засветился жёлтым или красным — не жмите: перебор ранит.",
    "Ведение потока": "Ведите искру по сосудам влево-вправо. Задели стенку — этер утекает впустую.",
    "Сбор на такт": "Жмите, когда огонёк в подсвеченном окне. Чем больше попаданий подряд, тем выше итог.",
    "Наполни узел": "Держите узел и отпустите, когда этер дойдёт до метки.",
    // новые (11.12.2026, prototypes/mg-new/)
    "Новое русло": "Ведите пальцем русло от запертого сосуда — чем длиннее, тем больше. Не успели — сосуд рвётся.",
    "Почки сети": "Коснитесь почки, когда золотое кольцо ляжет на неё, — ветвь растёт. Прозевали — засохла.",
    "Две ладони": "Двумя пальцами тяните сгусток этера, держите ширину в светлом коридоре. Дёрнули — рвётся.",
    "Начерти круг": "Обведите круг одним движением — ровно, целиком и через узлы.",
    "Связка узлов": "Одной линией по номерам, от «1». Чужой узел — связка рвётся.",
    "Знаки по местам": "Смахните знак из ядра к узлу его стихии." };
  const AC = { train: "#5fd0e6", drill: "#e8c45a" };
  let winT = 0;
  function playGame(c, done, at) {   // at — точка, откуда раскрыться (середина часов после «Дальше»); нет — ячейка героини
    clearTimeout(winT); mgCur = { c, done, out: false }; SND_("mg_door"); mgAmb(true);
    const p = Math.min(2, (G.day() || {}).done || 0);
    win.innerHTML = `<div class="b-head"><span><b>${c.name} · ${ACTS[c.act]}</b><small>доиграйте и нажмите «Закончить» — итог засчитается</small></span><span class="mg-out" id="mgOut"></span>`
      + `<button type="button" class="n-x" id="mgClose" aria-label="Без бонуса — закрыть">✕</button></div>`
      + `<div class="mg-body"><iframe src="./${encodeURIComponent("Мини-игра — " + c.game)}.html#${encodeURIComponent(c.name)}" title="${c.game}"></iframe>`
      + `<button type="button" class="mg-st" id="mgSt" style="--sk:${SKY[p]};--ac:${AC[c.act] || c.col}"><span class="mg-tok">${actImg(c.act)}</span>`
      + `<b>${c.game}</b><small>${c.name} · ${SLOT_RU[p]} · ${ACTS[c.act]} · с вами</small>${MG_RULE[c.game] ? `<p>${MG_RULE[c.game]}</p>` : ""}<i>итог — от ×1 до ×2 на все тренировки сегодня</i><em>Коснитесь, чтобы начать</em></button></div>`;
    $("mgClose").onclick = () => finish(1, false);
    /* «Начать» внутри игры; у «Наполни узел» его нет — она ждёт касания узла. Пустой about:blank до загрузки тоже «complete» —
       поэтому ждём своё событие load, а не readyState */
    const fr = win.querySelector("iframe"); let loaded = false, want = false;
    // 3D-игры демо (mg3d) — data-id
    const go = (n = 0) => { const d = fr.contentDocument, b = d && (d.getElementById("go") || d.querySelector('[data-id="go"]'));
      // доска 3D-игры может собраться позже load
      if (b) { if (b.classList.contains("start")) b.click(); } else if (n < 20) setTimeout(() => go(n + 1), 150); };
    fr.addEventListener("load", () => { loaded = true; if (want) go(); }, { once: true });
    $("mgSt").onclick = () => { const st = $("mgSt");
      if (!st || st.classList.contains("go")) return;
      st.classList.add("go");
      setTimeout(() => st.remove(), 260);
      want = true; if (loaded) go(); };
    /* раскрывается из ячейки героини в колонке магов: она вздрагивает, потом круг от неё растёт на весь экран */
    const cell = mgl.querySelectorAll(".mgl-r")[c.i]?.querySelector(".mgl-c.now"), rm = matchMedia("(prefers-reduced-motion: reduce)").matches;
    win.classList.remove("out"); win.classList.add("on", "from");
    const o = win.getBoundingClientRect(), r = cell && cell.getBoundingClientRect(), pt = at || (r ? [r.left + r.width / 2, r.top + r.height / 2] : null);
    win.style.setProperty("--cx", (pt ? pt[0] - o.left : o.width / 2).toFixed(0) + "px");
    win.style.setProperty("--cy", (pt ? pt[1] - o.top : o.height / 2).toFixed(0) + "px");
    const pulse = cell && !at && !rm; if (pulse) cell.classList.add("go");
    winT = setTimeout(() => { win.classList.remove("from"); if (cell) cell.classList.remove("go"); }, pulse ? 200 : 30);
  }
  /* свой эмбиент мини-игр (автор 04.12.2026): зал — жаровни, камень, ветер за воротами — и тёмная подложка; застава снаружи
     затихает (SND.focus). Звуки самих игр зовёт игра из iframe — window.parent.zastavaAudio, петли «mg_…» */
  function mgAmb(on) { const S = window.zastavaAudio; if (!S || !S.focus) return; S.focus(on); if (!on) return;
    const go = () => { if (!mgCur) return;
      S.loopVol("mg_hall", "lp_mg_hall", 1, { fade: 1 });
      S.loopVol("mg_pad", "lp_mg_pad", 0.8, { fade: 2.5 }); };
    const p = S.loadSet("mg"); if (p && p.then) p.then(go); else go(); }
  function finish(mul, played) { if (!mgCur) return; const { c, done } = mgCur; mgCur = null; clearTimeout(winT); SND_("mg_door"); mgAmb(false);
    win.classList.add("out");
    winT = setTimeout(() => { win.classList.remove("on", "out", "from"); win.innerHTML = ""; }, 210);   // гаснет, поле — уже с итогом
    done(played ? c.i : -1, played ? mul : 1); }
  addEventListener("message", e => { if (e.origin !== location.origin || !e.data || !e.data.zastavaMg || !mgCur || mgCur.out) return;
    const mul = G.mgMul(e.data.q);
    mgCur.out = true;
    SND_(mul >= 1.5 ? "mg_high" : "mg_low");
    $("mgOut").textContent = `×${String(mul).replace(".", ",")}`;
    setTimeout(() => finish(mul, true), 1600); });   // итог видно полторы секунды — и назад на поле
  addEventListener("keydown", e => { if (e.key !== "Escape") return;
    if (win.classList.contains("on")) finish(1, false); else if (ask.classList.contains("on")) { ask.classList.remove("on"); } });
  /* «Дальше» — смена части дня (автор 04.12.2026): o = { part, hrs, cands, planned, pass() → добыча { wood, stone, food, meat },
     done(who, mul) }. Часы — в середину, pass() двигает время (стрелки бегут сами, к новой цели), добыча считается от нуля;
     потом «Позаниматься?» — игра раскрывается из часов; ответ — часы назад вниз и done(). Касание мимо кнопок проматывает. */
  const lap = document.createElement("div"); lap.id = "lapse"; stage.appendChild(lap);
  let lapO = null, lapT = [], lapStage = 0;   // 0 — едут, 1 — счёт, 2 — вопрос
  const withName = n => /я$/.test(n) ? n.slice(0, -1) + "ей" : /а$/.test(n) ? n.slice(0, -1) + "ой" : n;   // «с Линеей», «с Лиарой», «с Эрейн»
  const RES_ORDER = ["wood", "stone", "food", "meat"];
  function lapse(o) {
    lapT.forEach(clearTimeout); lapT = []; lapO = o; lapStage = 0;
    const rm = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const sr = stage.getBoundingClientRect(), cr = ck.getBoundingClientRect();
    ck.style.setProperty("--dy", (sr.top + sr.height * 0.4 - (cr.top + cr.height / 2)).toFixed(0) + "px");
    ck.classList.add("mid"); cgo.classList.add("hide");
    lap.innerHTML = `<div class="lp-box"><div class="lp-h">${["Утро", "День", "Вечер"][o.part]}<small>${o.hrs} ч</small></div><div class="lp-g"></div><div class="lp-a"></div></div>`;
    lap.classList.add("on"); requestAnimationFrame(() => requestAnimationFrame(() => lap.classList.add("vis")));
    lapT.push(setTimeout(lapPass, rm ? 0 : 420));
  }
  function lapPass() {
    if (!lapO || lapStage > 0) return; lapStage = 1;
    const sum = lapO.pass(); renderClock();   // время пошло — стрелки побегут к новой части
    const g = lap.querySelector(".lp-g"), got = RES_ORDER.filter(r => sum[r] > 0);
    g.innerHTML = got.length ? got.map((r, j) => `<span style="animation-delay:${(j * 0.12).toFixed(2)}s">+<b data-n="${sum[r]}">0</b><img src="${G.icon(r)}" alt=""></span>`).join("") : `<em>добычи не было</em>`;
    const t0 = performance.now(), dur = 1100, bs = [...g.querySelectorAll("b")];
    const step = () => { if (lapStage !== 1) return; const k = Math.min(1, (performance.now() - t0) / dur), e = 1 - Math.pow(1 - k, 3);
      bs.forEach(b => b.textContent = fmt(Math.round(+b.dataset.n * e))); if (k < 1) requestAnimationFrame(step); };
    requestAnimationFrame(step);
    lapT.push(setTimeout(lapAsk, matchMedia("(prefers-reduced-motion: reduce)").matches ? 300 : 1400));
  }
  function lapAsk() {
    if (!lapO || lapStage > 1) return; lapStage = 2;
    lap.querySelectorAll(".lp-g b").forEach(b => b.textContent = fmt(+b.dataset.n));   // промотали — сразу итог
    const o = lapO, a = lap.querySelector(".lp-a");
    if (!o.cands.length) { lapT.push(setTimeout(() => lapEnd(-1, 1), 900)); return; }   // тренировок нет — часы сами назад
    const p = o.part;
    a.innerHTML = `<h3>Позаниматься?<small>Мини-игра умножит тренировку героини — от ×0,5 до ×2. Остальные — по плану.</small></h3>`
      + o.cands.map((c, j) => `<button type="button" class="mg-pick lp-c${c.i === o.planned ? " on" : ""}" data-j="${j}" style="border-left:5px solid ${c.col}">${actImg(c.act)}<span><b>С ${withName(c.name)}</b><small>${ACTS[c.act]} · «${c.game}»</small></span>${c.i === o.planned ? `<i class="mg-tag">в плане</i>` : `<i>×0,5–2</i>`}</button>`).join("")
      + `<button type="button" class="mg-skip" id="lpNo">Без меня — все по плану</button>`;
    a.onclick = e => { const b = e.target.closest("[data-j]");
      if (b) { const c = o.cands[+b.dataset.j], r = ck.getBoundingClientRect(); a.onclick = null;
        playGame(c, (who, mul) => lapEnd(who, mul), [r.left + r.width / 2, r.top + r.height / 2]); }
      else if (e.target.closest("#lpNo")) { a.onclick = null; lapEnd(-1, 1); } };
  }
  function lapEnd(who, mul) {
    if (!lapO) return; const o = lapO; lapO = null; lapT.forEach(clearTimeout); lapT = []; lapStage = 3;
    ck.classList.remove("mid"); cgo.classList.remove("hide"); lap.classList.remove("vis");
    lapT.push(setTimeout(() => { lap.classList.remove("on"); lap.innerHTML = ""; }, 360));
    o.done(who, mul);
  }
  lap.addEventListener("click", e => { if (e.target.closest("button")) return;   // касание мимо — проматывает: счёт сразу, потом вопрос
    if (lapStage === 0) { lapT.forEach(clearTimeout); lapT = []; lapPass(); }
    else if (lapStage === 1) { lapT.forEach(clearTimeout); lapT = []; lapAsk(); }
    else if (lapStage === 2 && lapO && !lapO.cands.length) lapEnd(-1, 1); });
  const busy = () => ask.classList.contains("on") || !!mgCur || !!lapO;   // вопрос, игра или «Дальше» — часы дня стоят
  return { busy, toast, tick, update, morning, renderClock, openDela, closeDela, renderDela, floatAt, trainAsk, trainWith: playGame, lapse, nightMages, nightTick };
}

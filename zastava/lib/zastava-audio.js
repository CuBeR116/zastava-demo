/* Звук и музыка заставы (04.12.2026). Звуки — три набора mp3 (./audio/game/: day, night, mg; карта — sprites.json,
   собирает tools/sfx/build_sprites.py), каждый грузится одним запросом и раскодируется один раз. Музыка днём — потоком
   (<audio>, в памяти не лежит), ночью — основа и четыре слоя раскодированы и идут с одной точки, громкость слоя
   ведёт игра. Список событий, где звучат и как часто — prototypes/audio/«ЗВУКИ — список.md».

   const SND = initAudio();          // создать один раз; звук включится с первым касанием (правило браузеров)
   SND.play("wall_put")             // разовый звук; вариант — случайный без повтора подряд; лимиты частоты — LIMIT
   SND.play("fire_boom", { at: [x, z], vol: -3 })   // at — клетка поля: тише вдали от центра кадра
   SND.many("die_small", "die_pack", { at })        // частые: за 0,1 с копятся, 1–2 — по одному, больше — «пачкой»
   SND.loopVol("horde_far", "lp_horde_far", 0.6)    // петля под ключом: громкость 0…1, плавно; 0 — затихает и стоит
   SND.listener(tx, tz, dist)       // центр кадра и высота камеры — для громкости по месту
   SND.music("m_day")               // дневной трек, переход 3 с; SND.music(null) — тишина
   SND.night(true, last) / SND.layer("m_night_horde", 0.8) / SND.night(false)   // ночная музыка слоями
   SND.sting("m_to_battle")         // вставка поверх (музыка на время приглушается)
   SND.pause(true|false)            // пауза: звуки глохнут, музыка тише
   SND.focus(true|false)            // мини-игра открыта: застава снаружи и музыка затихают, петли «mg_…» и набор mg — в полный голос;
                                    // focus(false) гасит все петли «mg_…» (игра в iframe зовёт window.parent.zastavaAudio)
   SND.loopVol(key, name, v, { rate })   // rate — тон петли (плавно), для налива и давления в мини-играх
   Выключить: ?music-off=1, ?sfx-off=1 в адресе или SND.setMuted({ music, sfx }) — запоминается на устройстве.
   Громкость (автор 07.12.2026: «регулятор громкости музыки и эффектов, иконка настроек справа сверху» — ui/settings.js):
   SND.setVolume({ music, sfx }) 0…1, запоминается на устройстве; 0 — то же, что выключить, больше 0 — включает. */

const QS = new URLSearchParams(location.search);
const LS = (k, v) => { try { if (v !== undefined) { if (v) localStorage.setItem(k, "1"); else localStorage.removeItem(k); }
    return localStorage.getItem(k) === "1"; } catch (e) { return false; } };
const dbGain = db => Math.pow(10, db / 20);

/* Частота и число голосов (строки списка с пометкой «лимит»): gap — не чаще раза в gap с, max — одновременно. */
/* hail — град стража: не чаще раза в 2,2 с и по одному (было 0,4 с и по два — звук в 1,6 с шёл сплошным гулом; автор
   10.12.2026: «атаки стража начинают раздражать по звуку») */
const LIMIT = {
  wall_put: [0.07, 3], gate_put: [0.1, 2], wall_up_stone: [0.09, 3], wall_up_hewn: [0.09, 3], wall_up_iron: [0.09, 3],
  erase_wood: [0.07, 3], erase_stone: [0.07, 3], lack: [0.5, 1], bad_spot: [0.4, 1], res_wood: [0.12, 4], res_stone: [0.12, 4],
  res_food: [0.12, 4], res_meat: [0.12, 4], die_small: [0.04, 4], die_pack: [0.15, 2], die_big: [0.25, 2], burn_catch: [0.12, 2],
  burn_die: [0.1, 3], pierce_hit: [0.05, 3], hut_hit: [0.15, 3], spear_hit: [0.15, 3], spear_big: [0.3, 2], bolt: [0.12, 3],
  bolt_hit: [0.08, 3], volley: [0.3, 2], wall_break_wood: [0.12, 3], wall_break_stone: [0.12, 3], wall_break_iron: [0.15, 2],
  keep_stones: [0.3, 2], fire_boom: [0.06, 4], tower_fire: [0.3, 2], tower_earth: [0.3, 2], frost_pulse: [0.5, 1], gust: [0.5, 1],
  man_down: [0.3, 2], cast_fail: [0.5, 1], hail: [2.2, 1], beat_hit: [0.05, 2], strain_push: [0.05, 2], horde_howl: [1.0, 2],
  camp_horn: [3, 1], cart_go: [0.5, 1], cart_break: [0.3, 2], bld_ruin: [0.4, 2], trophy_fang: [0.2, 2], squad_charge: [0.6, 2],
  speed: [0.05, 1], token: [0.05, 1], page: [0.05, 2], pen: [0.05, 2] };
const DEF_LIMIT = [0.03, 4], MAX_VOICES = 16;

export function initAudio({ base = "./audio/game/", rate = 32000 } = {}) {
  let ac = null, master, sfxBus, musBus, pauseF, map = null;
  const sets = new Map(), last = new Map(), voices = [], loops = new Map(), pend = new Map();
  /* ?music-off и ?sfx-off выключают и без «=1» (автор 07.12.2026: «music off, sfx off ставлю — всё равно играет»: в адресе было
     без значения); «=0» — не выключать */
  const offQ = k => QS.has(k) && QS.get(k) !== "0";
  let muteMus = offQ("music-off") || LS("zastava-music-off"), muteSfx = offQ("sfx-off") || LS("zastava-sfx-off");
  const LSV = (k, d) => { try { const v = localStorage.getItem(k); return v == null ? d : Math.max(0, Math.min(1, +v)); } catch (e) { return d; } };
  let volMus = LSV("zastava-music-vol", 1), volSfx = LSV("zastava-sfx-vol", 1), pausedA = false, stingOn = false;
  /* уровень шин: музыка — 0,8 (пауза 0,4, мини-игра 0,25, под заставкой 0,35), звуки — 1 (пауза 0,5); × громкость; выключено — 0 */
  const musLv = () => muteMus ? 0 : volMus * (stingOn ? 0.35 : pausedA ? 0.4 : focus ? 0.25 : 0.8);
  const sfxLv = () => muteSfx ? 0 : volSfx * (pausedA ? 0.5 : 1);
  const busTo = tc => { if (!ac) return; musBus.gain.setTargetAtTime(musLv(), ac.currentTime, tc); sfxBus.gain.setTargetAtTime(sfxLv(), ac.currentTime, tc); };
  const L = { x: 0, z: 0, dist: 500 };
  // карту — всегда сверять с сервером (дёшево: 304); наборы и музыка — с меткой версии ?v= (build_sprites.py)
  const ready = fetch(base + "sprites.json", { cache: "no-cache" }).then(r => r.json()).then(j => (map = j)).catch(e => { console.warn("звуки: нет sprites.json", e); });

  function ctx() {
    if (ac) return ac;
    const C = window.AudioContext || window.webkitAudioContext; if (!C) return null;
    try { ac = new C({ sampleRate: rate }); } catch (e) { ac = new C(); }   // 32 кГц — вдвое меньше памяти; телефону хватает
    master = ac.createGain(); master.gain.value = 0.9; master.connect(ac.destination);
    pauseF = ac.createBiquadFilter(); pauseF.type = "lowpass"; pauseF.frequency.value = 20000; pauseF.connect(master);
    sfxBus = ac.createGain(); sfxBus.gain.value = sfxLv(); sfxBus.connect(pauseF);
    musBus = ac.createGain(); musBus.gain.value = musLv(); musBus.connect(master);
    return ac;
  }
  /* Браузер даёт звук только после касания. Дневной набор грузим и раскодируем сразу (это можно и до касания), чтобы к
     первому касанию звуки были готовы; первое касание будит контекст, следом ночной набор. Кто ждёт звука (заставка первого
     дня) — SND.whenUnlocked(fn): вызовется, когда звук разрешён (сразу, если уже). */
  const waiters = [];
  const API = !!(window.AudioContext || window.webkitAudioContext);
  const unlocked = () => !API || (!!ac && ac.state === "running");   // звука нет вовсе — не ждать
  const fire = () => { while (waiters.length) { try { waiters.shift()(); } catch (e) { console.warn(e); } } };
  // ждут касания и готового набора дня (не дольше 4 с после касания)
  const check = () => { if (!API || (unlocked() && (!map || bufOf("day") || check.late))) fire(); };
  const unlock = () => { const c = ctx(); if (!c) return; const p = c.state === "suspended" ? c.resume() : Promise.resolve();
    p.then(() => { check(); setTimeout(() => { check.late = true; check(); }, 4000); });
    ready.then(() => { setReady("day");
      setTimeout(() => setReady("night"), 4000);
      setTimeout(() => setReady("weather"), 9000);   // погода (птицы утром) — последней
      setTimeout(() => setReady("town"), 6000);   // работа построек города и дворов (06.12.2026) — после ночного набора
      setTimeout(() => setReady("mg"), 12000);   // мини-игры: к первой тренировке — уже раскодирован (иначе первые звуки игры молчат)
      const t = cur && tracks.get(cur); if (t && t.el.paused) t.el.play().catch(() => {}); }); };   // музыку, заказанную до касания, — запустить
  for (const ev of ["pointerdown", "keydown", "touchend"]) addEventListener(ev, unlock, { capture: true, passive: true });
  ready.then(() => { if (ctx()) { setReady("day");
      sets.get("day").then(() => setTimeout(check, 0));
      check(); } });   // набор дня — заранее; где звук разрешён без касания (ПК) — сразу

  function loadSet(name) {
    if (sets.has(name)) return sets.get(name);
    const p = ready.then(() => {
      const s = map && map.sets[name]; if (!s || !ctx()) return null;
      return fetch(base + s.file).then(r => r.arrayBuffer()).then(a => new Promise((ok, no) => ac.decodeAudioData(a, ok, no)));
    }).catch(e => { console.warn("звуки: набор", name, e); sets.delete(name); return null; });
    sets.set(name, p); return p;
  }
  const bufOf = name => { const p = sets.get(name); return p && p.done ? p.buf : null; };
  function setReady(name) { const p = loadSet(name);
    if (!p.hooked) { p.hooked = true; p.then(b => { p.done = true; p.buf = b; }); }
    return bufOf(name); }

  function spatial(at) {
    if (!at) return 1;
    const d = Math.hypot(at[0] - L.x, at[1] - L.z), R = Math.max(40, L.dist * 0.55);
    const near = Math.min(1.25, 320 / Math.max(120, L.dist));   // камера близко — громче, далеко — тише и ровнее
    return near / (1 + (d / R) * (d / R));
  }
  function pickVar(name, n, v) {
    if (v != null) return Math.max(0, Math.min(n - 1, v));
    if (n === 1) return 0;
    const prev = last.get(name + ":v"); let k = (Math.random() * n) | 0; if (k === prev) k = (k + 1) % n;
    last.set(name + ":v", k); return k;
  }

  /* разовый звук */
  function play(name, o = {}) {
    if (muteSfx || !map) return null;
    const S = map.sounds[name]; if (!S || !ctx() || ac.state !== "running") return null;
    const buf = setReady(S.set); if (!buf) return null;
    const now = ac.currentTime, [gap, max] = LIMIT[name] || DEF_LIMIT;
    if (now - (last.get(name) || -9) < gap) return null;
    const mine = voices.filter(q => q.name === name && q.end > now); if (mine.length >= max) return null;
    const g0 = dbGain((S.vol || 0) + 6 + (o.vol || 0)) * spatial(o.at) * (focus && S.set !== "mg" ? 0.3 : 1);
    if (g0 < 0.015) return null;   // вдали — не тратим голос
    for (let i = voices.length - 1; i >= 0; i--) if (voices[i].end <= now) voices.splice(i, 1);
    if (voices.length >= MAX_VOICES) { voices.sort((a, b) => a.g - b.g);
      const q = voices.shift();
      if (q.g > g0) { voices.unshift(q); return null; }
      try { q.src.stop(); } catch (e) {} }
    last.set(name, now);
    const [t0, dur] = S.v[pickVar(name, S.v.length, o.v)], off = map.sets[S.set].offset || 0;
    const src = ac.createBufferSource(); src.buffer = buf; if (o.rate) src.playbackRate.value = o.rate;
    const g = ac.createGain(); g.gain.value = g0; src.connect(g); g.connect(sfxBus);
    src.start(now, t0 + off, dur); const end = now + dur / (o.rate || 1);
    voices.push({ name, src, g: g0, end }); return src;
  }

  /* частые события пачками: за 0,1 с копим, потом один звук — одиночный или «пачка», громкость — от числа */
  function many(name, pack, o = {}) {
    let p = pend.get(name);
    if (!p) { p = { n: 0, at: null, sx: 0, sz: 0 };
      pend.set(name, p);
      setTimeout(() => { pend.delete(name); const at = p.at ? [p.sx / p.n, p.sz / p.n] : null;
      if (p.n <= 2 || !pack) { play(name, { at }); if (p.n === 2) setTimeout(() => play(name, { at }), 45); }
      else play(pack, { at, vol: Math.min(4, 2.5 * Math.log2(p.n / 3)) }); }, 100); }
    p.n++; if (o.at) { p.at = true; p.sx += o.at[0]; p.sz += o.at[1]; }
  }

  /* петли под ключом: громкость ведёт игра; затихла — стоит, не тратит процессор */
  function loopVol(key, name, v, o = {}) {
    if (!map || !ctx() || ac.state !== "running") return;
    let L0 = loops.get(key);
    if (!L0) {
      if (v <= 0.001 || muteSfx) return; const S = map.sounds[name]; if (!S) return; const buf = setReady(S.set); if (!buf) return;
      const [t0, dur] = S.v[pickVar(name, S.v.length, o.v)], off = map.sets[S.set].offset || 0;
      const src = ac.createBufferSource();
      src.buffer = buf;
      src.loop = true;
      src.loopStart = t0 + off;
      src.loopEnd = t0 + off + dur;
      if (o.rate) src.playbackRate.value = o.rate;
      const g = ac.createGain(); g.gain.value = 0; src.connect(g); g.connect(sfxBus); src.start(ac.currentTime, t0 + off + Math.random() * dur * 0.9);
      L0 = { src, g, base: dbGain((S.vol || 0) + 6), v: 0, stopT: 0 }; loops.set(key, L0);
    }
    const t = ac.currentTime; L0.g.gain.setTargetAtTime(L0.base * Math.max(0, Math.min(1.5, v)) * focusK(key), t, o.fade || 0.35); L0.v = v;
    if (o.rate) L0.src.playbackRate.setTargetAtTime(Math.max(0.5, Math.min(2, o.rate)), t, 0.06);
    if (v <= 0.001) { if (!L0.stopT) L0.stopT = setTimeout(() => { if (L0.v <= 0.001) { try { L0.src.stop(); } catch (e) {}
          loops.delete(key); } }, 2500); }
    else if (L0.stopT) { clearTimeout(L0.stopT); L0.stopT = 0; }
  }
  function stopLoops(fade = 0.5) { for (const k of [...loops.keys()]) loopVol(k, null, 0, { fade }); }

  /* ---------- музыка ---------- */
  const tracks = new Map(); let cur = null;
  function trackEl(name) {
    let t = tracks.get(name); if (t) return t;
    const M = map && map.music[name]; if (!M || !ctx()) return null;
    const el = new Audio(base + M.file); el.loop = M.loop; el.preload = "auto"; el.crossOrigin = "anonymous";
    const src = ac.createMediaElementSource(el), g = ac.createGain(); g.gain.value = 0; src.connect(g); g.connect(musBus);
    t = { el, g, M }; tracks.set(name, t); return t;
  }
  function music(name, fade = 3) {
    if (!map || !ctx()) { ready.then(() => { if (name && ac) music(name, fade); }); return; }
    if (cur === name) return; if (muteMus) { cur = name; return; }   // музыка выключена — не грузим
    const t0 = ac.currentTime;
    if (cur) { const o = tracks.get(cur);
      if (o) { o.g.gain.setTargetAtTime(0, t0, fade / 3);
        const el = o.el;
        setTimeout(() => { if (cur !== o.M.name) el.pause(); }, fade * 1000 + 300); } }
    cur = name; if (!name) return;
    const t = trackEl(name); if (!t) return; t.M.name = name;
    if (t.el.paused) t.el.play().catch(() => {});
    t.g.gain.setTargetAtTime(dbGain(t.M.vol + 10), t0, fade / 3);
  }
  /* ночь: основа и слои — раскодированы, стартуют с одной точки и идут вместе */
  const NL = ["m_night_horde", "m_night_siege", "m_night_final", "m_danger"]; let night = null;
  async function nightOn(on, lastNight = false) {
    if (!ctx() || !map) return;
    if (!on) { if (night) { const n = night;
        night = null;
        const t = ac.currentTime;
        for (const s of n.st) s.g.gain.setTargetAtTime(0, t, 1.2);
        setTimeout(() => n.st.forEach(s => { try { s.src.stop(); } catch (e) {} }), 5000); }
      return; }
    if (night || muteMus) return; music(null, 2);
    const names = [lastNight && map.music.m_last_night ? "m_last_night" : "m_night_base", ...NL].filter(n => map.music[n]);
    const me = night = { st: [], want: {} };
    const bufs = await Promise.all(names.map(n => fetch(base + map.music[n].file).then(r => r.arrayBuffer()).then(a => new Promise((ok, no) => ac.decodeAudioData(a, ok, no))).catch(() => null)));
    if (night !== me) return;
    const t = ac.currentTime + 0.1;
    names.forEach((n, i) => { if (!bufs[i]) return;
      const src = ac.createBufferSource();
      src.buffer = bufs[i];
      src.loop = true;
      const g = ac.createGain();
      g.gain.value = 0; src.connect(g); g.connect(musBus); src.start(t); const base0 = dbGain(map.music[n].vol + 10);
      g.gain.setTargetAtTime(i === 0 ? base0 : base0 * (me.want[n] || 0), t, 1.0); me.st.push({ n, src, g, base: base0 }); });
  }
  function layer(name, v) { if (!night) return;
    night.want[name] = v;
    const s = night.st.find(q => q.n === name);
    if (s) s.g.gain.setTargetAtTime(s.base * Math.max(0, Math.min(1, v)), ac.currentTime, 0.8); }
  function sting(name) {
    if (muteMus || !map || !ctx()) return; const M = map.music[name]; if (!M) return;
    const el = new Audio(base + M.file);
    const src = ac.createMediaElementSource(el), g = ac.createGain();
    g.gain.value = dbGain(M.vol + 10) * volMus;
    src.connect(g);
    g.connect(master);
    stingOn = true; busTo(0.2); el.play().catch(() => {});
    el.onended = () => { stingOn = false; busTo(1.0); src.disconnect(); };
  }

  /* Ветер (04.12.2026): синтез, не запись — идёт за порывом кадра (SND.wind(0…1)); от той же силы качаются трава и кроны.
     Гул — бурый шум через полосу (порыв поднимает её выше и громче), шелест листвы — белый шум выше 2,4 кГц, только на
     порыве. Через шину звуков: «звуки выкл.» и пауза глушат и его. */
  let windN = null;
  function wind(v) {
    if (!ac || ac.state !== "running") return;
    const x = Math.max(0, Math.min(1, v));
    if (!windN) { if (muteSfx || x <= 0.001) return;
      const noise = brown => { const len = ac.sampleRate * 4, b = ac.createBuffer(1, len, ac.sampleRate), d = b.getChannelData(0); let br = 0;
        for (let i = 0; i < len; i++) { const w = Math.random() * 2 - 1; if (brown) { br = (br + 0.02 * w) / 1.02; d[i] = br * 3.5; } else d[i] = w; }
        if (brown) { const dr = d[len - 1] - d[0]; for (let i = 0; i < len; i++) d[i] -= dr * i / len; }   // шов петли без щелчка
        const s = ac.createBufferSource(); s.buffer = b; s.loop = true; return s; };
      const roar = noise(true), rust = noise(false), bp = ac.createBiquadFilter(), hp = ac.createBiquadFilter(), gR = ac.createGain(), gL = ac.createGain();
      bp.type = "bandpass"; bp.frequency.value = 260; bp.Q.value = 0.8; hp.type = "highpass"; hp.frequency.value = 2400;
      gR.gain.value = 0; gL.gain.value = 0;
      roar.connect(bp); bp.connect(gR); gR.connect(sfxBus); rust.connect(hp); hp.connect(gL); gL.connect(sfxBus);
      roar.start(); rust.start(); windN = { bp, gR, gL };
    }
    const t = ac.currentTime;
    const wk = focus ? 0.15 : 1;   // мини-игра открыта — ветер снаружи за стенами зала
    windN.gR.gain.setTargetAtTime((0.03 + 0.5 * x) * wk, t, 0.4);
    windN.bp.frequency.setTargetAtTime(220 + 480 * x, t, 0.5);
    windN.gL.gain.setTargetAtTime(0.035 * x * x * wk, t, 0.3);
  }
  /* Мини-игра (04.12.2026, автор: «звуки в самих мини-играх и свой ambient»): пока окно игры открыто, застава снаружи
     (петли без приставки «mg_», ветер, разовые звуки не из набора mg) — на 15–30 %, музыка — тише; эмбиент зала и звуки
     игры — петли «mg_…» и набор mg — в полный голос. Закрыли — все петли «mg_…» гаснут, застава возвращается. */
  let focus = false;
  const focusK = key => (focus && !String(key).startsWith("mg_") ? 0.15 : 1);
  function setFocus(on) {
    focus = !!on; setReady("mg"); if (!ac) return; const t = ac.currentTime;
    for (const [k, L0] of loops) { if (!on && k.startsWith("mg_")) loopVol(k, null, 0, { fade: 0.4 }); else L0.g.gain.setTargetAtTime(L0.base * Math.max(0, Math.min(1.5, L0.v)) * focusK(k), t, 0.5); }
    busTo(0.6);
  }
  function pause(on) {
    if (!ac) return; const t = ac.currentTime;
    pausedA = !!on; pauseF.frequency.setTargetAtTime(on ? 500 : 20000, t, 0.15); busTo(0.2);
  }
  function setMuted({ music: m, sfx: s } = {}) {
    if (m !== undefined) { muteMus = !!m;
      LS("zastava-music-off", muteMus);
      if (!muteMus) cur = null; }   // включили — следующий тик игры закажет трек заново
    if (s !== undefined) { muteSfx = !!s; LS("zastava-sfx-off", muteSfx); if (muteSfx) stopLoops(0.2); }
    /* включили, а громкость была в нуле — вернуть полную */
    if (m === false && volMus <= 0.001) { volMus = 1; try { localStorage.removeItem("zastava-music-vol"); } catch (e) {} }
    if (s === false && volSfx <= 0.001) { volSfx = 1; try { localStorage.removeItem("zastava-sfx-vol"); } catch (e) {} }
    busTo(0.2);
  }
  /* громкость 0…1: 0 — выключить (музыку тогда и не грузим), больше 0 — включить и поставить уровень */
  function setVolume({ music: m, sfx: s } = {}) {
    const keep = (k, v) => { try { localStorage.setItem(k, String(Math.round(v * 100) / 100)); } catch (e) {} };
    if (m !== undefined) { const v = Math.max(0, Math.min(1, +m || 0));
      if (v <= 0.001) setMuted({ music: true }); else { volMus = v; keep("zastava-music-vol", v); if (muteMus) setMuted({ music: false }); } }
    if (s !== undefined) { const v = Math.max(0, Math.min(1, +s || 0));
      if (v <= 0.001) setMuted({ sfx: true }); else { volSfx = v; keep("zastava-sfx-vol", v); if (muteSfx) setMuted({ sfx: false }); } }
    busTo(0.1);
  }
  const SND = { play, many, loopVol, stopLoops, music, night: nightOn, layer, sting, pause, setMuted, setVolume, loadSet, wind, focus: setFocus,
    volume: () => ({ music: muteMus ? 0 : volMus, sfx: muteSfx ? 0 : volSfx }),
    listener: (x, z, d) => { L.x = x;
      L.z = z;
      L.dist = d; }, unlocked, whenUnlocked: fn => { waiters.push(fn);
      check(); }, muted: () => ({ music: muteMus, sfx: muteSfx }),
    stats: () => ({ state: ac && ac.state, rate: ac && ac.sampleRate, sets: [...sets.keys()].filter(k => sets.get(k).done), voices: voices.filter(v => v.end > (ac ? ac.currentTime : 0)).length, loops: [...loops.keys()], music: cur, night: !!night }) };
  window.zastavaAudio = SND;
  return SND;
}

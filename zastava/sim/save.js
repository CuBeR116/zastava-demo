"use strict";
/* Сохранение партии в IndexedDB и восстановление. */

/* ===================== СОХРАНЕНИЕ =====================
   Решено автором 05.12.2026 («игра будет сохраняться — партия в 40 минут, лучше сохранять прогресс»; «давай сохранения»).
   Карту не храним — строим заново по зерну и накладываем изменения: вырубку (run.cut), стены (клетка, вид, уровень, толщина,
   высота, прочность), постройки (вид, место, уровень, закрыта, флаг, запас склада, прочность клеток), сектора и логова,
   жителей, героинь, ресурсы, сутки и час. Сохраняем днём: каждый час, перед ночью и когда вкладка уходит в фон; ночь не
   сохраняется — закрыли посреди боя, ночь начнётся заново с вечера. Конец партии (пала крепость или пройдена) и «Новый
   забег» — стирают. Хранилище — IndexedDB «zastava», ключ — демо или полная; карта другого размера — сохранение не берём. */
const SAVE_V = 1, SAVE_KEY = DEMO ? "demo" : "full";
const idb = (() => { let p = null;
  const open = () => p || (p = new Promise((res, rej) => { const r = indexedDB.open("zastava", 1);
    r.onupgradeneeded = () => r.result.createObjectStore("save");
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error); }));
  const tx = (mode, f) => open().then(db => new Promise((res, rej) => { const t = db.transaction("save", mode), q = f(t.objectStore("save"));
    t.oncomplete = () => res(q && q.result);
    t.onerror = () => rej(t.error); }));
  return { get: k => tx("readonly", st => st.get(k)), put: (k, v) => tx("readwrite", st => st.put(v, k)), del: k => tx("readwrite", st => st.delete(k)) }; })();
function syncLairs() { if (!run || !run.sectors || phase !== "day") return; const cnt = run.sectors.map(() => 0), big = run.sectors.map(() => 0);
  for (let i = 0; i < n; i++) { const q = SECI[i]; if (q > 0 && HP[i] > 0) { cnt[q]++; if (KIND[i]) big[q]++; } }
  run.sectors.forEach((q, i) => { if (!q.cleared && i) { q.left = cnt[i]; q.bigs = big[i]; } }); }
function snapshot() { syncLairs(); normStock();
  const walls = [];
  for (const c of PALS) if (PALHP[c] > 0 && PALT[c] !== 2) walls.push([c, PALT[c], PTIER[c], PWIDE[c], PHL[c], Math.round(PALHP[c])]);
  const blds = BLDS.filter(b => !b.gone).map(b => ({ kind: b.kind, x0: b.x0, z0: b.z0, lv: b.lv || 1, closed: !!b.closed, flag: b.expo == null ? b.flag || null : null, stock: b.stock || null, hn: b.hn || 0, tro: b.tro || 0, rise: b.rise, riseK: b.riseK, rq: b.rq, crew: crewAtSave(b), want: b.want, hired: b.hired, xp: b.xp || 0, sow: b.sow || 0, inp: b.inp || 0, post: towerOf(b) ? [b.post.x0, b.post.z0] : null, hp: b.cells.map(c => Math.round(PALHP[c])) }));
  const { cut, mined, burnt, ...r } = run;
  return { v: SAVE_V, map: MAPN, at: Date.now(), run: JSON.parse(JSON.stringify(r)), cut: cut || [], burnt: burnt || [], mined: mined || [], res: { wood, stone, wheat, meat, copper, goods: { ...GOODS } }, land: formaSave(), crewKeep: crewKeepSave(), keepLv, dayClock, walls, blds, mages: mages.map(m => ({ E: m.E, max: m.max, kW: m.kW })) }; }
let saveBusy = false;
/* saveHold — при запуске, пока не прочли сохранение и игрок не ответил «Продолжить / Новая партия» (main.js): писать нельзя —
   в run пустая новая партия, она затёрла бы сохранённую. saveAskStop — убрать вопрос (ответили или стёрли сохранение). */
let saveHold = true, saveAskStop = null;
/* полигон кругов — не партия: сохранение не трогает */
function saveRun() { if (!run || phase !== "day" || saveBusy || POLIGON || saveHold) return;
  let S;
  try { S = snapshot(); } catch (e) { console.warn("сохранение", e); return; }
  saveBusy = true; idb.put(SAVE_KEY, S).catch(e => console.warn("сохранение", e)).finally(() => { saveBusy = false; }); }
// стёрли сохранение (новая партия, конец партии) — вопрос о нём больше не нужен, дальше партия сохраняется
function saveDel() { if (saveAskStop) saveAskStop(); saveHold = false; idb.del(SAVE_KEY).catch(() => {}); }
function restoreField(S) {
  for (const c of S.cut || []) if (FOR[c]) clearForest(c);
  for (const c of S.burnt || []) if (FOR[c]) { burnForest(c); FUEL[c] = 0; BURNT[c] = 1; }   // гарь — как была
  run.mined = S.mined || [];
  for (const c of run.mined) if (KT[c] === 1) mineRock(c, true);
  // засыпанные ямы (fillPit, 10.12.2026) — в run.filled, сохраняются вместе с run
  for (const c of run.filled || []) fillPit(c, true);   // выработанные скалы — как были (06.12.2026)
  for (const c of run.roads || []) roadCell(c, true);   // дороги — как были
  // тропы и мостовые — как были (sim/paths.js)
  pathLoad();
  for (const o of S.blds || []) { const Sp = SUP[o.kind]; if (!Sp) continue; const B = Sp.size, cells = [];
    for (let j = 0; j < B; j++) for (let i = 0; i < B; i++) cells.push((o.z0 + j) * GW + o.x0 + i);
    const b = { kind: o.kind, x0: o.x0, z0: o.z0, size: B, cells, total: cells.length, cd: 0, fed: true, sent: 0, t: 0, got: 0, lost: 0, cut: false, idle: false, down: 0, lv: o.lv, closed: o.closed, flag: o.flag, stock: o.stock || undefined, hn: o.hn, tro: o.tro, want: o.want, hired: o.hired, xp: o.xp || 0, sow: o.sow || 0, inp: o.inp || 0, postAt: o.post || null };
    // стройка не кончилась — достраивается после загрузки
    if (o.rise >= 0 && o.rise < 1) { b.rise = o.rise; if (o.riseK) b.riseK = o.riseK; }
    // очередь и бригады (sim/crews.js): номер в очереди, у плотницкой — её стройка (место найдём, когда встанут все)
    if (o.rq) b.rq = o.rq; if (o.crew) b.crewAtXZ = o.crew;
    BLDS.push(b); const id = BLDS.length;
    cells.forEach((c, k) => { if (FOR[c]) clearForest(c);
      BID[c] = id;
      PALT[c] = 2;
      PTIER[c] = 0;
      PALHP[c] = o.hp ? o.hp[k] : bHp(b);
      if (PALHP[c] > 0) PALS.push(c); });
    for (const c of cells) wallChanged(c); gInit(b); if (!bStands(b)) b.ruinS = true; }
  // лучники на башне на стене — найти башню по месту (sim/towers.js)
  crewLoad(S);
  for (const b of BLDS) if (b.postAt) { b.post = BLDS.find(t => t.kind === "wtower" && t.x0 === b.postAt[0] && t.z0 === b.postAt[1]) || null; delete b.postAt; }
  for (const [c, t, tr, wd, hl, hp] of S.walls || []) { PALT[c] = t; PTIER[c] = tr; PWIDE[c] = wd; PHL[c] = hl; PALHP[c] = hp; PALS.push(c); }
  // куски стен бригадой: разметка и высота недостроенных (sim/crews.js)
  wallLoad();
  for (const c of PALS) wallChanged(c); zoneDirty = true; palDirty = true;
  { const pl = run.planted || []; run.planted = []; formaLoad(S.land, pl); } }   // свой круг: ямы, насыпи, вода, смола, посаженный лес
addEventListener("visibilitychange", () => { if (document.visibilityState === "hidden") saveRun(); });
addEventListener("pagehide", () => saveRun());

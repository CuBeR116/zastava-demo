"use strict";
/* Движок магии: загрузка /engine (или снимок), настройка кругов. */

/* ===================== КРУГИ ИЗ ДВИЖКА ===================== */
async function loadEngine() {
  try {
    const eng = new URL(document.querySelector('meta[name="zastava-engine"]').content, document.baseURI).href;   // /engine/, в демо — ./engine/
    const [S, Mg, C] = await Promise.all(["spells", "magic", "combat"].map(m => import(eng + m + ".js")));
    const sp = [...START_HAND, ...EXTRA, WARD_SPELL].map(name => { const c = S.spell(name), R = Mg.pkgSolve(c.nodes, c.nodes.length), o = R.obj, d = Mg.damageOf(o);
      return { name, cost: R.total, hp: d.hp, st: d.st, form: o.form, L: o.volTot, v: o.v, fire: d.st === "flame" || !!o.hasFire || o.T >= 300, kind: C.dodgeCover(o, d) !== null ? "area" : "pierce", formS: C.formSeconds(R), art: spellArt(c.nodes), tier: c.tier }; });
    const cs = {}; for (const c of Mg.CASTERS) cs[c.id] = { ml: c.ml, flow: c.flow, G: c.G };
    return { sp, cs, live: true };
  } catch (e) { return { sp: SNAP_SP, cs: SNAP_C, live: false }; }
}
const reachM = s => Math.max(0.15, s.form === "sheet" ? Math.sqrt(s.L / 1000 / 0.01 / Math.PI) : Math.cbrt(3 * s.L / 1000 / (4 * Math.PI))) * (s.rK || 1);
/* Настройка поверх движка (автор 03.12.2026, демо с одной Линеей: «увеличить радиус взрыва у базового заклинания и слегка
   уменьшить его потребление»): rK — множитель радиуса взрыва, costK — цены. Только в демо; движок и канон формул не трогаем.
   Числа — моё: ×3 радиус (0,15 → 0,45 м), ×0,85 цена (187 → 159 Э). */
const TUNE = DEMO ? { "Огненный шар": { rK: 3, costK: 0.85 } } : {};
let LIB = {}, CS = {}, WARD_SP;

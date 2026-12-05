"use strict";
/* Маги: выбор круга, броски, взрывы, Страж; святилище. */

/* ---------- круги ---------- */
const castS = (s, m) => s.cost / m.kW + s.formS;
function pickMage(s) { let best = null;
  for (const m of mages) if (!m.off && !m.job && m.E >= s.cost && (!best || castS(s, m) < castS(s, best))) best = m;
  return best; }
/* Святилище: ночью этер магам; поток голубых искр от святилища к крепости, пока кто-то из магов не полон. */
let shrineK = 0;
function shrineTick(dt) { shrineK = 0; for (const b of BLDS) if (b.kind === "shrine" && !b.gone && bWorks(b)) shrineK += SUP.shrine.regen * lvMul(b);
  if (shrineK) for (const m of mages) if (!m.off) m.E = Math.min(m.max, m.E + m.max * shrineK * dt); }
let trophyYards = [];   // целые ловчие дворы — пересчёт раз в секунду
function act(x, z) {
  if (phase === "day") { if (!tool) openSector(x, z); return; }   // днём поле рисуют штрихом (brushAt); пустой рукой касание — лист сектора
  if (phase !== "night") return;
  for (const b of BLDS) if (b.kind === "tar" && !b.gone && Math.hypot(x - b.x0 - b.size / 2, z - b.z0 - b.size / 2) < b.size * 0.9) { igniteTar(b);
    return; }   // касание смоляной ямы — поджог
  const s = LIB[run.hand[sel]]; if (!s) return;
  const m = pickMage(s);
  SND.play(m ? "cast_take" : "cast_fail");   // маг взял круг / круг рассыпался
  if (!m) { hint(mages.every(q => q.off) ? "Все маги спят — сегодня бьют стража и постройки." : mages.some(q => !q.off && q.E >= s.cost) ? "Все собирают круги — подождите." : `На «${s.name}» ни у кого не хватает этера.`);
    return; }
  m.E -= s.cost; spent += s.cost; m.dur = m.busy = castS(s, m); m.job = { s, x, z }; renderSquad();
}
/* Копьё и град летят с крепости вниз, к точке касания, дальше — низом. Высота на пути: y0·(1 − пройдено/до цели).
   Задевают тварей, когда ниже 2,6; сквозь свои стены проходят, кроны и скалы останавливают ниже своей высоты. */
const blocks = (c, y) => KT[c] !== 6 && (!PASS[c] || CAN[c]) && y < HT[c] + CAN[c];   // свои стены удар пропускают (решено автором 02.12.2026)
function launch(from, s, tx_, tz_, src) {
  const dx = tx_ - from.x, dz = tz_ - from.z, d = Math.hypot(dx, dz) || 1;
  if (s.kind === "area") shots.push({ k: "area", s, x0: from.x, y0: from.y, z0: from.z, tx: tx_, tz: tz_, t: 0, T: d / CM / s.v, arc: d * 0.22, src });
  else shots.push({ k: "pierce", s, x: from.x, z: from.z, y: from.y, y0: from.y, aim: Math.max(4, d), trav: 0, ux: dx / d, uz: dz / d, v: s.v * CM, E: s.hp, left: WARD.range * CM * 1.6, src });
}
function debris(x, y, z, vx, vy, vz, size, life, col) { if (dn >= D_MAX) return; const k = dn++;
  DX[k] = x;
  DY[k] = y;
  DZ[k] = z;
  DVX[k] = vx;
  DVY[k] = vy;
  DVZ[k] = vz;
  DS[k] = size;
  DL[k] = DT[k] = life;
  DCR[k] = col[0];
  DCG[k] = col[1];
  DCB[k] = col[2]; }
function blast(x, z, s, src) {
  const r = reachM(s) * CM, r2 = (r + 0.6) ** 2, ri2 = Math.max(r, 2) ** 2;   // убивает в своём объёме; огонь поджигает шерсть чуть шире — как траву
  SND.play(src === 3 ? "hail" : src === 9 ? (s.fire ? "tower_fire" : "tower_earth") : s.form === "native" ? "whirl" : /волна/i.test(s.name || "") ? "wave_boom"
    // звук попадания по кругу: страж — град, башня, смерч, волна, дождь, шар
    : /дождь/i.test(s.name || "") ? "rain_boom" : s.fire ? "fire_boom" : "pierce_end", { at: [x, z], vol: s.fire && src !== 9 ? clamp((r - 1.5) * 1.2, -3, 3) : 0 });
  for (let i = 0; i < n; i++) { const dx = X[i] - x, dz = Z[i] - z, d2 = dx * dx + dz * dz;
    if (HP[i] <= 0) continue;
    if (d2 <= r2) { HP[i] -= s.hp * (LIT[(Z[i] | 0) * GW + (X[i] | 0)] ? LIGHT_K : 1); SRC[i] = src; if (s.fire) BRN[i] = BURN.dur; }
    else if (s.fire && d2 <= ri2 && !KIND[i]) { BRN[i] = BURN.dur; SRC[i] = 0; } }
  if (s.fire) { const ri = Math.max(r, 2); for (let zz = Math.floor(z - ri); zz <= z + ri; zz++) for (let xx = Math.floor(x - ri); xx <= x + ri; xx++)
    if (xx >= 0 && zz >= 0 && xx < GW && zz < GH && (xx + 0.5 - x) ** 2 + (zz + 0.5 - z) ** 2 <= ri * ri) ignite(zz * GW + xx); }
  booms.push({ x, z, r: Math.max(r, 1.5), t: 0, T: s.form === "native" ? 1.4 : 0.7, fire: s.fire, whirl: s.form === "native" });
  flashL.position.set(x, 6, z); flashL.intensity = s.fire ? 2500 + r * 300 : 900;
  const cnt = Math.min(140, 18 + r * 10);
  for (let j = 0; j < cnt; j++) { const a = Math.random() * 6.283, v = 6 + Math.random() * 14 + r * 0.8;
    debris(x + Math.cos(a) * r * 0.5, 0.5, z + Math.sin(a) * r * 0.5, Math.cos(a) * v, 8 + Math.random() * 16, Math.sin(a) * v, 0.3 + Math.random() * 0.5, 0.6 + Math.random() * 0.8,
      s.fire ? (Math.random() < 0.5 ? [1, 0.55, 0.12] : [1, 0.82, 0.35]) : L3(160, 148, 134)); }
}
function pierceStep(sh, dt) {
  const len = sh.v * dt, x0 = sh.x, z0 = sh.z, x1 = x0 + sh.ux * len, z1 = z0 + sh.uz * len;
  sh.trav += len; const y = Math.max(0.6, sh.y0 * (1 - sh.trav / sh.aim)); sh.y = y;
  if (y < 2.6) { const minx = Math.min(x0, x1) - 2, maxx = Math.max(x0, x1) + 2, minz = Math.min(z0, z1) - 2, maxz = Math.max(z0, z1) + 2;
    for (let i = 0; i < n && sh.E > 0; i++) { const px = X[i], pz = Z[i];
      if (px < minx || px > maxx || pz < minz || pz > maxz) continue;
      const t = clamp(((px - x0) * sh.ux + (pz - z0) * sh.uz) / len, 0, 1), ex = x0 + sh.ux * len * t - px, ez = z0 + sh.uz * len * t - pz, rr = KIND[i] ? 1.6 : 0.9;
      if (HP[i] > 0 && ex * ex + ez * ez <= rr * rr) { const h = HP[i];
        HP[i] -= sh.E * (LIT[(Z[i] | 0) * GW + (X[i] | 0)] ? LIGHT_K : 1);
        sh.E -= h;
        SRC[i] = sh.src;
        // мёртвых (ещё не убранных) не считать: иначе копьё не тратит силу
        if (sh.src !== 8) SND.many(sh.src === 5 ? "bolt_hit" : "pierce_hit", null, { at: [px, pz] }); } } }
  sh.x = x1; sh.z = z1; sh.left -= len;
  const inside = x1 > 0 && z1 > 0 && x1 < GW && z1 < GH, c = inside ? (z1 | 0) * GW + (x1 | 0) : -1;
  if (sh.E <= 0 || sh.left <= 0 || !inside || blocks(c, y)) { sh.done = true;
    if (inside && (sh.src === 2 || sh.src === 9)) SND.play("pierce_end", { at: [x1, z1] });
    if (inside) for (let j = 0; j < 8; j++) debris(x1, Math.max(0.8, y), z1, (Math.random() - 0.5) * 10, 3 + Math.random() * 6, (Math.random() - 0.5) * 10, 0.3, 0.4, L3(170, 160, 146)); }
}
function lineClear(fx, fz, y0, tx_, tz_) { const dx = tx_ - fx, dz = tz_ - fz, l = Math.max(4, Math.hypot(dx, dz));
  for (let t = 1; t < l; t += 0.8) { const c = ((fz + dz * t / l) | 0) * GW + ((fx + dx * t / l) | 0);
    if (blocks(c, Math.max(0.6, y0 * (1 - t / l)))) return false; }
  return true; }
function wardTarget() {   // страж бьёт тех, кто ближе всех к крепости по пути и кого видно сверху
  const cand = [], R2 = (WARD.range * CM) ** 2;
  for (let i = 0; i < n; i++) { const ex = X[i] - ward.x, ez = Z[i] - ward.z;
    if (ex * ex + ez * ez > R2) continue;
    const d = DIST[(Z[i] | 0) * GW + (X[i] | 0)];
    if (cand.length < 10) cand.push([d, i]); else if (d < cand[9][0]) cand[9] = [d, i]; else continue; cand.sort((a, b) => a[0] - b[0]); }
  for (const [, i] of cand) if (lineClear(ward.x, ward.z, ward.y, X[i], Z[i])) return [X[i], Z[i]];
  return null;
}
function casters(dt) {
  for (const m of mages) if (m.job && (m.busy -= dt) <= 0) { SND.play(m.job.s.fire ? "fire_launch" : "pierce_launch");
    launch(m, m.job.s, m.job.x, m.job.z, m.job.s.kind === "area" ? 1 : 2);
    m.job = null; }
  if (ward.job && (ward.busy -= dt) <= 0) { launch(ward, WARD_SP, ward.job.x, ward.job.z, 3); ward.job = null; }
  if (!ward.job && ward.E >= WARD_SP.cost) { const t = wardTarget();
    if (t) { ward.E -= WARD_SP.cost; ward.dur = ward.busy = castS(WARD_SP, ward); ward.job = { x: t[0], z: t[1] }; } }
  for (const sh of shots) {
    if (sh.k === "area") { sh.t += dt; if (sh.t >= sh.T) { sh.done = true; blast(sh.tx, sh.tz, sh.s, sh.src); } }
    else { const steps = Math.ceil(sh.v * dt / 1.5); for (let k = 0; k < steps && !sh.done; k++) pierceStep(sh, dt / steps); } }
  shots = shots.filter(s => !s.done);
}

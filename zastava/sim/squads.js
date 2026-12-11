"use strict";
/* Гарнизоны и отряды в бою. */

/* Отряд в поле (./zastava-squads.js, автор 04.12.2026): у ополченцев, щитоносцев и копейщиков бой — от точки отряда: укус,
   удар, щит. Достают бойцы на SQ_REACH клеток (+15 % за уровень); между отрядом и тварью целая стена — не достают оба. */
const SQ_REACH = { hut: 7, shield: 6, spear: 10 };
const sqOut = b => SQUAD_MELEE.has(b.kind) && b.sq;
const sqReach = b => Math.min(rangeOf(b), SQ_REACH[b.kind] * (1 + 0.15 * (bLv(b) - 1)));
function walledPt(x0, z0, x, z) { const l = Math.hypot(x - x0, z - z0);
  for (let t = 0.5; t < l - 0.5; t += 0.5) { const c = ((z0 + (z - z0) * t / l) | 0) * GW + ((x0 + (x - x0) * t / l) | 0);
    if (PALHP[c] > 0) return true; }
  return false; }
function guards(dt) { let t = 0;
  for (const b of BLDS) { const S = SUP[b.kind]; if (b.gone || !S.men || !bWorks(b)) continue;
    if ((b.ct = (b.ct || 0) - dt) <= 0) { b.ct = 0.25;
      const o = sqOut(b), cx = o ? b.sq.x : b.x0 + b.size / 2, cz = o ? b.sq.z : b.z0 + b.size / 2, C = (o ? 1.5 : b.size / 2) + (S.hold || 2.5), C2 = C * C;
      let near = 0;   // твари вплотную ранят бойцов
      for (let i = 0; i < n; i++) { const dx = X[i] - cx, dz = Z[i] - cz;
        if (dx * dx + dz * dz < C2 && HP[i] > 0 && !(o ? walledPt(cx, cz, X[i], Z[i]) : walledOff(b, X[i], Z[i]))) near += VIMM[VID[i]] & 2 ? 0 : KIND[i] ? 4 : VID[i] === 12 ? VIDY.frost.bite : 1; }
      // стрелок на вышке (perch) недосягаем: твари грызут саму вышку, не его
      // лучники на целой башне на стене — тоже недосягаемы (sim/towers.js)
      if (near && b.ghp > 0 && !S.perch && !(b.kind === "archer" && towerUp(b))) { const m0 = menOf(b);
        b.ghp = Math.max(0, b.ghp - near * BITE * 0.25 * (S.armor || 1) * forgeK(b));   // кузница рядом — броня
        const m1 = menOf(b);
        if (m1 < m0) { logGuard(b, "укус", m0, m1); SND.play("man_down", { at: [cx, cz] }); popLose(m0 - m1, "guard"); b.hired = Math.max(0, (b.hired || 0) - (m0 - m1)); }   // павший — нанятый меньше
        SA.fight += near; } }   // боец пал — железо о землю
    /* Пополнение (автор 04.12.2026: «гарнизон спавнит защитников, пока здание цело; умер — на респавн 10 секунд, пока здание
       не разрушено»): боец пал — через RESPAWN с из здания выходит новый, с полным здоровьем; по одному. Здание разрушено
       (bWorks) — пополнения нет до починки или утра. Вторая голодная ночь — гарнизон не выходит, и пополнения нет. */
    { const mh = manHpOf(b), slots = Math.ceil(b.gmax / mh - 1e-9);
      if (menOf(b) < Math.min(slots, b.staff ?? slots) && hungerK(b) > 0) { if ((b.rsp = (b.rsp || 0) + dt) >= RESPAWN) { b.rsp = 0;
          b.ghp = Math.min(b.gmax, b.ghp + mh);
          SND.play("man_respawn", { at: [b.x0 + b.size / 2, b.z0 + b.size / 2] }); } } else b.rsp = 0; }
    if (b.kind === "infirmary") continue; }
  for (const b of BLDS) { if (b.kind !== "infirmary" || b.gone || !bWorks(b) || !hungerK(b)) continue;
    const cx = b.x0 + b.size / 2, cz = b.z0 + b.size / 2, R2 = SUP.infirmary.reach ** 2;   // лазарет лечит бойцов рядом
    // и весь свой военный район (08.12.2026, sim/districts.js); с травами на складе — быстрее (herbK, sim/coins.js)
    for (const o of BLDS) if (SUP[o.kind].men && !o.gone && o.ghp > 0 && o.ghp < o.gmax && ((o.x0 + o.size / 2 - cx) ** 2 + (o.z0 + o.size / 2 - cz) ** 2 < R2 || sameMil(b, o))) { o.ghp = Math.min(o.gmax, o.ghp + SUP.infirmary.heal * lvMul(b) * hungerK(b) * herbK() * dt);
      o.healT = 0.5; } }
  for (const b of BLDS) { const S = SUP[b.kind];
    if (b.alertT > 0) b.alertT -= dt;
    // вторая голодная ночь — не выходит
    if (b.gone || !S.men || !bWorks(b) || !(b.ghp > 0) || !hungerK(b) || (b.cd -= dt * (b.alertT > 0 ? 1.33 : 1)) > 0) continue;
    const men = menOf(b), share = men / S.men, hk = hungerK(b), pw = lvMul(b) * hk * RANK.dmg[rankOf(b)];   // первая голодная ночь — всё ×0,7: урон, частота, дальность
    // лучники на башне на стене стреляют с её площадки и дальше (sim/towers.js)
    const tp = b.kind === "archer" ? towerUp(b) : null;
    const o = sqOut(b), cx = tp ? tp.x0 + tp.size / 2 : o ? b.sq.x : b.x0 + b.size / 2, cz = tp ? tp.z0 + tp.size / 2 : o ? b.sq.z : b.z0 + b.size / 2, R = (o ? sqReach(b) : rangeOf(b) * (tp ? towerReachK(tp) : 1)) * hk, R2 = R * R;
    let best = -1, bd = R2;
    /* цель по виду (sim/vidy.js): летучих бьют только стрелки (вышка, лучники); этероеда башня стихий не берёт (круг гаснет);
       скрытную во тьме стрелки и башни не видят */
    const shoot = b.kind === "tower" || b.kind === "archer", elem = b.kind === "fire" || b.kind === "earth";
    for (let i = 0; i < n; i++) { const dx = X[i] - cx, dz = Z[i] - cz, d = dx * dx + dz * dz;
      if (d < bd && HP[i] > 0 && !(o && walledPt(cx, cz, X[i], Z[i]))) { const v = VID[i];
        if (v && ((v === 7 && !shoot) || (v === 8 && elem) || ((shoot || elem) && !vSeen(i, (Z[i] | 0) * GW + (X[i] | 0))))) continue;
        bd = d; best = i; } }
    if (b.kind === "shield") { b.cd = S.every / hk;
      const C = (o ? 1.5 : b.size / 2) + S.hold * share * hk;   // щитоносцы: живая стена — твари в круге отжаты к его краю
      for (let i = 0; i < n; i++) { const dx = X[i] - cx, dz = Z[i] - cz, d = Math.hypot(dx, dz);
        if (d < C && d > 0.01 && !(VIMM[VID[i]] & 2)) { const nx = cx + dx / d * C, nz = cz + dz / d * C, c = (nz | 0) * GW + (nx | 0);
          if (c >= 0 && c < NC && PASS[c] && !PALHP[c]) { X[i] = nx; Z[i] = nz; } } }
      continue; }
    if (b.kind === "ice" || b.kind === "air") { b.cd = S.every / pw; let hit = 0;   // лёд — замедляет всех в круге, ветер — отбрасывает
      for (let i = 0; i < n; i++) { const dx = X[i] - cx, dz = Z[i] - cz, d2 = dx * dx + dz * dz; if (d2 >= R2 || HP[i] <= 0 || VIMM[VID[i]] & 1 || (b.kind === "ice" && VID[i] === 13)) continue; hit++;
        // мокрые — ко льду слабы (VIDY.wet.ice)
        const wk = b.kind === "ice" && VID[i] === 2 ? VIDY.wet.ice : 1;
        if (b.kind === "ice") { const lo = CM * (KIND[i] ? BIG_SPD : T_SPD[0]) * 0.35;
          SPD[i] = Math.max(lo / wk, SPD[i] * (1 - Math.min(0.8, 0.4 * hk * wk)));
          HP[i] -= 3 * pw * wk;
          SRC[i] = 9;
          if (Math.random() < 0.04) debris(X[i], 1, Z[i], 0, 3, 0, 0.4, 0.6, L3(170, 220, 255)); }
        else { const d = Math.sqrt(d2) || 1, k = S.push * pw, nx = X[i] + dx / d * k, nz = Z[i] + dz / d * k, c = (nz | 0) * GW + (nx | 0);
          if (c >= 0 && c < NC && PASS[c] && !PALHP[c]) { X[i] = nx; Z[i] = nz; }
          HP[i] -= 5 * pw;
          SRC[i] = 9; } }
      if (hit) SND.play(b.kind === "ice" ? "frost_pulse" : "gust", { at: [cx, cz] });
      if (hit) for (let j = 0; j < 8; j++) { const a = j / 8 * 2 * Math.PI;
        debris(cx + Math.cos(a) * R * 0.5, 2, cz + Math.sin(a) * R * 0.5, Math.cos(a) * 12, 3, Math.sin(a) * 12, 0.5, 0.5, b.kind === "ice" ? L3(170, 220, 255) : L3(220, 220, 230)); }
      if (!hit) b.cd = 0.3; continue; }
    if (best < 0) { b.cd = 0.3; continue; } b.cd = S.every / pw;
    if (b.kind === "spear") { if (!KIND[best]) { let bb = R2;
        for (let i = 0; i < n; i++) { if (!KIND[i] || HP[i] <= 0) continue;
          const dx = X[i] - cx, dz = Z[i] - cz, d = dx * dx + dz * dz;
          if (d < bb) { bb = d; best = i; } } }   // копейщики: загонную в круге — первой
      HP[best] -= S.blow * pw * share * (KIND[best] ? S.bigK : 1);
      SRC[best] = 6;
      SND.play(KIND[best] ? "spear_big" : "spear_hit", { at: [X[best], Z[best]] });
      SPD[best] = Math.max(CM * (KIND[best] ? BIG_SPD : T_SPD[0]) / 3, SPD[best] * S.slow);
      debris(X[best], 1.5, Z[best], (Math.random() - 0.5) * 6, 5, (Math.random() - 0.5) * 6, 0.4, 0.3, L3(200, 200, 210)); continue; }
    if (b.kind === "archer") { const tg = [best];
      for (let i = 0; i < n && tg.length < men; i++) { const dx = X[i] - cx, dz = Z[i] - cz;
        if (i !== best && dx * dx + dz * dz < R2 && HP[i] > 0 && Math.random() < 0.3) tg.push(i); }   // лучники: по стреле на бойца
      SND.play("volley", { at: [cx, cz] });
      for (const i of tg) launch({ x: cx, z: cz, y: tp ? 9 : 4 }, { kind: "pierce", hp: S.arrow * pw, v: 50 }, X[i], Z[i], 8);
      continue; }
    if (b.kind === "fire" || b.kind === "earth") { const sp = LIB[b.kind === "fire" ? "Огненный шар" : "Каменный шип"];
      if (sp) launch({ x: cx, z: cz, y: 12 }, b.kind === "earth" ? { ...sp, hp: sp.hp * pw } : hk < 1 ? { ...sp, hp: sp.hp * hk } : sp, X[best], Z[best], 9);
      continue; }   // маг стихии — круг из движка
    if (b.kind === "tower") { b.aim = Math.atan2(X[best] - cx, Z[best] - cz);
      SND.play("bolt", { at: [cx, cz] });
      // арбалет на вышке поворачивается к цели   // арбалетчик: болт сверху, пробивает ряд
      launch({ x: cx, z: cz, y: 11 }, hk < 1 ? { ...BOLT, hp: BOLT.hp * hk } : BOLT, X[best], Z[best], 5); }
    else { HP[best] -= S.blow * pw * share;
      SRC[best] = 6;
      SND.play("hut_hit", { at: [X[best], Z[best]] });
      // боец караульни: удар по ближней
      debris(X[best], 1, Z[best], (Math.random() - 0.5) * 6, 4, (Math.random() - 0.5) * 6, 0.4, 0.3, L3(220, 210, 190)); }
  } }

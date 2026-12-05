"use strict";
/* Стройка: можно ли поставить, сетка, перенос, износ, починка, снос, оплата. */

/* Можно ли поставить постройку kind углом в (x0, z0): ошибка словами или клетки. self — переносимая постройка: свои клетки не мешают. */
function spotOf(kind, x0, z0, self) { const S = SUP[kind], B = S.size, cells = [], me = self ? BLDS.indexOf(self) + 1 : -1; ensureZone();
  if (kind === "outpost") { const s = secAt(x0 + B / 2, z0 + B / 2);
    if (s > 0 && !secOpen(s)) return { err: "Сектор не очищен: коснитесь его пустой рукой и отправьте отряды в поход — потом ставьте аванпост.", cells: [] }; }
  // аванпост не опирается на свою же зону
  const Z = self && self.kind === "outpost" ? (grab && grab.b === self && grab.zone ? grab.zone : zoneOf(self)) : ZONE;
  /* Аванпосту хватает, чтобы его круг коснулся зоны краем (решено автором 03.12.2026: «ставить там, где его края касаются
     разрешённой зоны»; уточнено по кадру — края круга будущей зоны): сам он может стоять и за зоной. Остальным постройкам —
     вся площадь внутри зоны. */
  const OUT = kind === "outpost";
  for (let j = 0; j < B; j++) for (let i = 0; i < B; i++) { const x = x0 + i, z = z0 + j;
    if (x < 2 || z < 2 || x >= GW - 2 || z >= GH - 2) return { err: "Слишком близко к краю поля." };
    const c = z * GW + x; if (Math.max(Math.abs(x - CX), Math.abs(z - CZ)) <= KEEP.r + 3) return { err: "Слишком близко к крепости." };
    if (!PASS[c] || (BID[c] ? BID[c] !== me : PALHP[c])) return { err: "Здесь не встать: нужна земля без стен, скал и других построек." };
    if (!OUT && !Z[c]) return { err: "За краем зоны стройки — поставьте аванпост ближе." };
    if (FOR[c] && (!S.res || kind === "saw")) return { err: kind === "saw" ? "Лесопилку ставят на открытой земле у опушки: лес под ней не рубят — рубит в своём круге." : `${S.ru} — на открытой земле: на поляне или вырубке.` };
    cells.push(c); }
  if (OUT) { const R = self ? zoneR(self) : SUP.outpost.zone, cx = x0 + B / 2, cz = z0 + B / 2, R2 = R * R;
    let touch = false;   // круг — тот же, что рисуется при стройке
    for (let z = Math.max(0, Math.floor(cz - R)); z <= Math.min(GH - 1, Math.ceil(cz + R)) && !touch; z++)
      for (let x = Math.max(0, Math.floor(cx - R)); x <= Math.min(GW - 1, Math.ceil(cx + R)); x++) if (Z[z * GW + x] && (x + 0.5 - cx) ** 2 + (z + 0.5 - cz) ** 2 <= R2) { touch = true;
        break; }
    if (!touch) return { err: "Круг аванпоста должен хотя бы краем коснуться зоны стройки — ближе к ней." }; }
  if (kind === "saw" && forestNear({ x0, z0, size: B }) < 80) return { err: "Рядом мало леса — лесопилку ставят на опушке." };
  if (kind === "pasture" && freeAround(x0 + B / 2, z0 + B / 2, S.graze) < 0.45) return { err: "Скоту нужно пастбище: вокруг мало свободной земли — лес, скалы или постройки." };
  if (kind === "hunt") { const cx = x0 + B / 2, cz = z0 + B / 2;
    if (woodsAround(cx, cz, S.reach) < 60) return { err: "Охотнику нужен лес рядом — дичь живёт в лесу." };
    for (const o of BLDS) if (o.kind === "hunt" && !o.gone && o !== self && Math.hypot(o.x0 + o.size / 2 - cx, o.z0 + o.size / 2 - cz) < S.apart) return { err: `Рядом уже охотник — дичи на двоих не хватит: нужно ${fmt1(S.apart / CM)} м между ними.` }; }
  if (kind === "quarry") { let rock = 0;
    for (let z = z0 - 4; z < z0 + B + 4; z++) for (let x = x0 - 4; x < x0 + B + 4; x++) if (KT[z * GW + x] === 1) rock++;
    if (rock < 8) return { err: "Рядом нет скал — каменоломню ставят у камня." }; }
  return { cells }; }
/* Перенос днём (решено автором 02.12.2026: «зажать по строению — и начинаешь перемещать»): бесплатно, побитые клетки
   переезжают как были, под новым местом лес сводится, как при стройке. Ночью постройки стоят на местах. Цена — ПРЕДЛОЖЕНО. */
/* Круг, где лесопилка валит лес (SUP.saw.reach от середины): штрихи по окружности поверх крон и скал — виден и в лесу. */
function sawRing(x0, z0, B, col) { ringAt(x0 + B / 2, z0 + B / 2, SUP.saw.reach, col); }
function moveBuilding(b, x0, z0) { if (x0 === b.x0 && z0 === b.z0) return null; const sp = spotOf(b.kind, x0, z0, b); if (sp.err) return sp.err;
  const id = BLDS.indexOf(b) + 1, hp = b.cells.map(c => PALHP[c]);
  for (const c of b.cells) { BID[c] = 0; PALT[c] = 0; PALHP[c] = 0; FUEL[c] = FUEL0[c]; }
  for (const c of b.cells) wallChanged(c);
  sp.cells.forEach((c, k) => { if (FOR[c]) clearForest(c); BID[c] = id; PALT[c] = 2; PTIER[c] = 0; PALHP[c] = hp[k]; if (hp[k] > 0) PALS.push(c); });
  for (const c of sp.cells) wallChanged(c);
  b.x0 = x0; b.z0 = z0; b.cells = sp.cells; palDirty = true; if (b.kind === "outpost") zoneDirty = true;
  if (terrainDirty) { buildTerrain(run.seed); terrainDirty = false; }
  computeFlow(false); computeBig(); computeShadows(LIGHT.L); food(); return null; }
/* Сетка построек (автор 05.12.2026: «сетку для строительства, чтобы удобнее было строить»; «только во время стройки… не всю карту,
   а вокруг перемещаемого здания»): постройки встают по сетке шагом SNAP клеток (0,4 м) — все размеры построек чётные, встают
   ровно; сетка привязана к крепости (её угол — на чётной клетке), город растёт ровными рядами. Стены и ворота — свободным штрихом.
   Линии сетки видны только пятном вокруг постройки, которую несут (gridMesh). */
const SNAP = 2, snapC = v => SNAP * Math.round(v / SNAP);
function placeBuilding(kind, gx, gz) { const S = SUP[kind], B = S.size, x0 = snapC(gx - B / 2), z0 = snapC(gz - B / 2);
  if (wood < S.wood || stone < S.stone) return `Не хватает: ${S.ru.toLowerCase()} стоит ${S.wood} дерева, а есть ${wood}.`;
  const sp = spotOf(kind, x0, z0); if (sp.err) return sp.err; const cells = sp.cells;
  const b = { kind, x0, z0, size: B, cells, total: cells.length, cd: 0, fed: true, sent: 0, t: 0, got: 0, lost: 0, cut: false, idle: false, down: 0 };
  BLDS.push(b); const id = BLDS.length; if (kind === "outpost") zoneDirty = true; gInit(b);
  for (const c of cells) { if (FOR[c]) clearForest(c); BID[c] = id; PALT[c] = 2; PTIER[c] = 0; PALHP[c] = S.hp; PALS.push(c); }
  for (const c of cells) wallChanged(c);
  wood -= S.wood; stone -= S.stone; palDirty = true; return null; }
/* Износ, починка и возврат (решено автором 02.12.2026): износ — доля потерянной прочности постройки (снесённая клетка — вся
   её прочность). Починить — цена стройки × износ. Удалить — цена стройки за вычетом 70 % от износа: целая возвращает всё
   («часто тыкал не туда»), разбитая в ноль — 30 %. Вложенное в улучшения не возвращается [предложено]. */
const wearOf = b => { const H = bHp(b);
  let hp = 0;
  for (const c of b.cells) hp += Math.max(0, Math.min(H, PALHP[c]));
  return 1 - hp / (H * b.total); };
const repairCost = b => { const S = SUP[b.kind], w = wearOf(b);
  return { wood: Math.ceil(S.wood * w - 1e-9), stone: Math.ceil(S.stone * w - 1e-9) }; };
const refundOf = b => { const S = SUP[b.kind], k = 1 - 0.7 * wearOf(b); return { wood: Math.round(S.wood * k), stone: Math.round(S.stone * k) }; };
function eraseBuilding(b, st) { const r = refundOf(b), bw = r.wood, bs = r.stone; if (b.kind === "outpost") zoneDirty = true;
  wood += bw; stone += bs; st.got += bw; st.gotS = (st.gotS || 0) + bs; b.gone = true;
  for (const c of b.cells) { BID[c] = 0; PALT[c] = 0; PALHP[c] = 0; FUEL[c] = FUEL0[c]; }
  for (const c of b.cells) wallChanged(c); palDirty = true;
  SND.play("bld_erase", { at: [b.x0 + b.size / 2, b.z0 + b.size / 2] });
  for (let j = 0; j < 12; j++) debris(b.x0 + Math.random() * b.size, 2 + Math.random() * 4, b.z0 + Math.random() * b.size, (Math.random() - 0.5) * 8, 5 + Math.random() * 6, (Math.random() - 0.5) * 8, 1, 0.4, L3(120, 84, 52)); }
function repairBuilding(b, st) { const H = bHp(b); if (wearOf(b) <= 1e-6) return; const cost = repairCost(b);   // цена — по износу
  if (wood < cost.wood || stone < cost.stone) { st.lack = true; return; }
  wood -= cost.wood; stone -= cost.stone; st.fixed = (st.fixed || 0) + 1; SND.play("repair", { at: [b.x0 + b.size / 2, b.z0 + b.size / 2] });
  for (const c of b.cells) { if (PALHP[c] <= 0) PALS.push(c); PALT[c] = 2; PALHP[c] = H; }
  for (const c of b.cells) wallChanged(c); palDirty = true; }
/* Дробная цена стен (04.12.2026): штрих копит долг (st.owe), списывает целыми; хватает — пока целым числом покрыт весь долг.
   В конце штриха (settle) остаток долга — вверх, возврат сноса — до целого. Так клетка за полбревна не даёт выгоды на сносе. */
function pay(st, cost) { const o = st.owe || (st.owe = { wood: 0, stone: 0 });
  for (const r of ["wood", "stone"]) if (Math.ceil(o[r] + (cost[r] || 0) - 1e-9) > getRes(r)) return false;
  for (const r of ["wood", "stone"]) { o[r] += cost[r] || 0; const w = Math.floor(o[r] + 1e-9); if (w > 0) { setRes(r, getRes(r) - w); o[r] -= w; } }
  return true; }
function settle(st) { if (st.owe) for (const r of ["wood", "stone"]) { const w = Math.ceil(st.owe[r] - 1e-9);
    if (w > 0) setRes(r, getRes(r) - w);
    st.owe[r] = 0; }
  if (st.back) { for (const r of ["wood", "stone"]) setRes(r, getRes(r) + Math.round(st.back[r])); st.back = null; } }

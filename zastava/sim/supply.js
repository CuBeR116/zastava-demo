"use strict";
/* Обозы: рейсы днём и ночью, доставка. */

/* ---------- обозы ---------- */
let carts = [], foodAcc = 0;
/* Сутки — 24 часа: день 14, ночь 10 (решено автором 03.12.2026). Обоз уходит каждый час: днём тварей нет — все 14 доходят,
   их засчитывают разом, когда нажали «К бою»; ночью 10 обозов идут под ордой и везут вдвое (ночная смена — чтобы постройку было
   выгодно не закрывать на ночь). Часы ночи — по стрелке часов: доля перебитых тварей (nightProg). Закрытая на ночь (b.closed) —
   ночью обозов не шлёт и тварей не тянет; днём работает как обычно. */
const DAY_H = 14, NIGHT_H = 10, NIGHT_K = 2;
const nightProg = () => N ? clamp(1 - (pending + n) / N, 0, 1) : 0;
function haul(b, night) { const S = SUP[b.kind];   // один обоз: груз или null (и почему — b.down, b.idle, b.cut)
  if (!bWorks(b)) { b.down++; return null; }
  if (b.kind === "saw") { const f = forestNear(b, S.fell); if (!f.length) { b.idle = true; return null; } for (const c of f) clearForest(c); mineAfter(); }   // вырубка открывает путь — обозам и орде заново
  if (b.kind === "quarry") { const f = rockNear(b, S.mine); if (!f.length) { b.idle = true; return null; } for (const c of f) mineRock(c); mineAfter(); }
  const d = doorOf(b); if (d < 0) { b.cut = true; return null; }
  const k = staffK(b) * (run.popHungry ? POP.hungryK : 1); if (k <= 0) { b.noHands = true; return null; }   // работников нет — обоз не идёт
  const load = Math.round(loadOf(b) * (night ? NIGHT_K : 1) * k); if (load <= 0) { b.noHands = true; return null; }
  return { b, x: d % GW + 0.5, z: ((d / GW) | 0) + 0.5, hp: CART.hp, load, res: S.res }; }
function sendCart(b) { b.sent++;
  const k = haul(b, true);
  if (k) { k.dest = destFor((k.z | 0) * GW + (k.x | 0), k.res); carts.push(k); } }   // ночью — к ближайшему складу с местом
/* День — три части (решено автором 03.12.2026: «каждую часть дня по одному скипать, и ресурсы будет давать»): утро 4 ч,
   день 5 ч, вечер 5 ч — всего DAY_H. «Дальше» пропускает текущую часть: её обозы доходят (днём тварей нет), дела магов
   этого отрезка в силе; над каждой постройкой всплывает зелёное «+N». «К бою» доигрывает остаток дня. */
const DAY_PART_H = [4, 5, 5];
function partHaul(hrs) { const got = []; for (const b of BLDS) { if (b.gone || !SUP[b.kind].res) continue; let g = 0;
  for (let h = 0; h < hrs; h++) { const k = haul(b, false);
    if (k) { deliver((k.z | 0) * GW + (k.x | 0), k.res, k.load); g += k.load; } }   // в ближайший склад с местом
  b.dayGot = (b.dayGot || 0) + g; if (g) got.push([b, g]); } return got; }
const plusHtml = (g, r) => `+${fmt(g)}<img src="${ICON[r]}" alt="">`;
function supply(dt) {
  const pr = nightProg();
  for (const b of BLDS) { if (b.gone || !SUP[b.kind].res || b.closed || b.sent >= NIGHT_H) continue;
    if (pr >= b.sent / NIGHT_H) { sendCart(b);
      SND.play("cart_go", { at: [b.x0 + b.size / 2, b.z0 + b.size / 2] }); } }   // по обозу на каждый час ночи
  for (const k of carts) { const c = (k.z | 0) * GW + (k.x | 0);
    let near = 0;
    // толпа рядом рвёт обоз: каждая мелкая — CART.bite в секунду, загонная — вчетверо
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) near += DEN[c + j * GW + i];
    k.hp -= near * CART.bite * dt;
    if (k.hp <= 0) { k.dead = true;
      k.b.lost++;
      SND.play("cart_break", { at: [k.x, k.z] });
      for (let j = 0; j < 10; j++) debris(k.x, 1.5, k.z, (Math.random() - 0.5) * 10, 5 + Math.random() * 8, (Math.random() - 0.5) * 10, 0.6, 0.6, k.res === "wood" ? L3(150, 100, 60) : L3(170, 165, 160));
      continue; }
    if (k.dest && (k.dest.gone || !bWorks(k.dest) || !k.dest.sd)) k.dest = null;   // склад разбили — к крепости
    const F = k.dest ? k.dest.sd : CD;
    if (F[c] === 0) { k.dead = true;
      deliver(c, k.res, k.load);
      k.b.got += k.load;
      UI.floatAt(k.x, k.z, plusHtml(k.load, k.res));
      SND.play("keep_gate");
      continue; }   // ночной обоз дошёл — «+N» у склада или крепости
    let best = F[c], tx_ = k.x, tz_ = k.z;
    for (let q = 0; q < 8; q++) { const t = c + NBZ[q] * GW + NBX[q];
      if (F[t] < best) { best = F[t]; tx_ = t % GW + 0.5; tz_ = ((t / GW) | 0) + 0.5; } }
    const dx = tx_ - k.x, dz = tz_ - k.z, l = Math.hypot(dx, dz);
    if (l > 1e-6) { const m = Math.min(l, CART.v * (ROAD[c] ? ROADS.speed : 1) * dt);
      k.x += dx / l * m;
      k.z += dz / l * m;
      k.ux = dx / l;
      k.uz = dz / l; } }   // по дороге — быстрее
  carts = carts.filter(k => !k.dead); }
function finishSupply() {   // ночь кончилась: оставшиеся рейсы и обозы в пути доходят — тварей больше нет
  for (const k of carts) { deliver((k.z | 0) * GW + (k.x | 0), k.res, k.load); k.b.got += k.load; } carts = [];
  for (const b of BLDS) { if (b.gone || !SUP[b.kind].res || b.closed) continue;
    while (b.sent < NIGHT_H) { sendCart(b);
      const k = carts.pop();
      if (k) { deliver((k.z | 0) * GW + (k.x | 0), k.res, k.load); b.got += k.load; } } } }

/* Твари из мелкого вокселя (автор 03.12.2026: «сделать воксельными — сейчас прямоугольники»). Модель смотрит вдоль +x
   (морда), ось y — вверх, центр по x и z — в нуле, низ — y = 0; единица — клетка поля. Два кадра шага: лапы по диагонали
   переставлены (передняя левая с задней правой). Цвета — sRGB; в игре умножаются на оттенок экземпляра (BODY, горение).
   mesh(model, кадр) -> { pos, nor, col, glow, idx } — грани между вокселями убраны, одноцветные — склеены (жадно). */

const C = {
  f1: [46, 24, 62], f2: [58, 30, 74], f3: [38, 20, 52], f4: [70, 38, 88],   // шерсть мелкой
  b1: [30, 16, 40], b2: [40, 21, 52], b3: [24, 12, 32],                      // шкура загонной
  belly: [28, 14, 36], mouth: [16, 6, 16], bone: [200, 188, 168], boneD: [150, 138, 120],
  eye: [236, 200, 255], eyeR: [255, 120, 150],
};
const GLOW = new Set(["eye", "eyeR"]);
const hash = (x, y, z) => { let h = (x * 374761393 + y * 668265263 + z * 2147483647) | 0; h = (h ^ (h >>> 13)) * 1274126177; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };

class Grid {
  constructor(W, H, D) { this.W = W; this.H = H; this.D = D; this.v = new Array(W * H * D).fill(null); }
  get(x, y, z) { return x < 0 || y < 0 || z < 0 || x >= this.W || y >= this.H || z >= this.D ? null : this.v[(y * this.D + z) * this.W + x]; }
  set(x, y, z, c) { if (x >= 0 && y >= 0 && z >= 0 && x < this.W && y < this.H && z < this.D) this.v[(y * this.D + z) * this.W + x] = c; }
  box(x0, y0, z0, x1, y1, z1, c) { for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) this.set(x, y, z, typeof c === "function" ? c(x, y, z) : c); }
}

/* Мелкая — лохматая гончая: 12 × 10 × 8 вокселей по 0,08 (≈ 0,96 × 0,8 × 0,64 клетки). */
function hound(step) {
  const g = new Grid(12, 10, 8), fur = (x, y, z) => { const h = hash(x >> 1, y >> 1, z >> 2); return h < 0.2 ? "f3" : h < 0.4 ? "f2" : "f1"; };   // пятна 2 × 2 — склеиваются
  const legs = [[8, 1], [8, 5], [1, 1], [1, 5]];                     // передняя левая, передняя правая, задняя левая, задняя правая
  legs.forEach(([x, z], k) => { const dx = step ? ((k === 0 || k === 3) ? 1 : -1) : 0; g.box(x + dx, 0, z, x + dx + 1, 2, z + 1, "f3"); });
  g.box(1, 3, 1, 9, 6, 6, fur);                                        // туловище
  g.box(2, 3, 2, 8, 3, 5, "belly");                                    // брюхо
  for (let x = 1; x <= 9; x++) for (const z of [0, 7]) for (let y = 4; y <= 6; y++) if (hash(x, y, z) < 0.2) g.set(x, y, z, "f2");   // клочья по бокам
  for (let x = 1; x <= 9; x++) for (let z = 1; z <= 6; z++) if (hash(x, 7, z) < 0.18) g.set(x, 7, z, "f1");                         // клочья по спине
  for (const x of [2, 4, 6, 8]) g.box(x, 7, 3, x, 7, 4, "bone");      // костяной гребень
  g.box(9, 4, 2, 11, 8, 5, fur);                                       // голова
  g.box(11, 4, 2, 11, 5, 5, "mouth");                                  // пасть
  g.set(11, 5, 2, "bone"); g.set(11, 5, 5, "bone"); g.set(11, 4, 3, "bone"); g.set(11, 4, 4, "bone");   // клыки
  g.set(11, 7, 2, "eye"); g.set(11, 7, 5, "eye");                      // глаза
  g.set(9, 9, 2, "f3"); g.set(9, 9, 5, "f3");                          // уши
  g.box(0, 5, 3, 0, 6, 4, "f2"); g.set(0, 4, 3, "f3");                 // облезлый хвост
  return { g, vs: 0.08 };
}

/* Загонная — тяжёлая, в костяной броне: 14 × 12 × 10 вокселей по 0,16 (≈ 2,24 × 1,92 × 1,6 клетки). */
function brute(step) {
  const g = new Grid(14, 12, 10), hide = (x, y, z) => { const h = hash(x >> 1, y >> 1, z >> 2); return h < 0.25 ? "b3" : h < 0.45 ? "b2" : "b1"; };
  const legs = [[9, 1], [9, 6], [2, 1], [2, 6]];
  legs.forEach(([x, z], k) => { const dx = step ? ((k === 0 || k === 3) ? 1 : -1) : 0; g.box(x + dx, 0, z, x + dx + 2, 3, z + 2, "b3"); g.box(x + dx, 0, z, x + dx + 2, 0, z + 2, "boneD"); });   // ноги, копыта
  g.box(1, 4, 1, 11, 9, 8, hide);                                      // туловище
  g.box(2, 4, 2, 10, 4, 7, "belly");
  for (let x = 2; x <= 10; x += 3) { g.box(x, 10, 2, x + 1, 10, 7, "bone"); g.box(x, 10, 2, x + 1, 10, 2, "boneD"); g.box(x, 10, 7, x + 1, 10, 7, "boneD"); }   // пластины по спине
  for (const x of [3, 6, 9]) g.box(x, 11, 4, x, 11, 5, "bone");       // шипы
  for (let x = 2; x <= 9; x += 3) for (const z of [0, 9]) g.box(x, 6, z, x + 1, 8, z, (x2, y) => y === 8 ? "boneD" : "bone");   // пластины по бокам
  g.box(11, 5, 2, 13, 10, 7, hide);                                    // голова
  g.box(13, 9, 2, 13, 10, 7, "bone"); g.box(12, 10, 3, 12, 10, 6, "bone");   // костяной лоб
  g.box(13, 5, 3, 13, 6, 6, "mouth");
  g.set(13, 8, 3, "eyeR"); g.set(13, 8, 6, "eyeR");                    // глаза
  for (const z of [2, 7]) { g.box(13, 4, z, 13, 6, z, "bone"); g.set(12, 3, z, "bone"); }   // бивни вниз
  g.box(0, 7, 4, 0, 8, 5, "b2");                                       // обрубок хвоста
  return { g, vs: 0.16 };
}

const s2l = v => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };

function mesh({ g, vs }) {
  const out = { pos: [], nor: [], col: [], glow: [], idx: [] }, dims = [g.W, g.H, g.D], ox = g.W / 2, oz = g.D / 2;
  const solid = p => g.get(p[0], p[1], p[2]) !== null;
  for (let d = 0; d < 3; d++) { const u = (d + 1) % 3, v = (d + 2) % 3, U = dims[u], V = dims[v], p = [0, 0, 0], q = [0, 0, 0];
    for (const s of [1, -1]) for (let x = 0; x < dims[d]; x++) {
      const mask = new Array(U * V).fill(null);
      for (let j = 0; j < V; j++) for (let i = 0; i < U; i++) { p[d] = x; p[u] = i; p[v] = j; const a = g.get(p[0], p[1], p[2]); if (!a) continue;
        q[0] = p[0]; q[1] = p[1]; q[2] = p[2]; q[d] += s; if (!solid(q)) mask[j * U + i] = a; }
      for (let j = 0; j < V; j++) for (let i = 0; i < U; ) { const m = mask[j * U + i]; if (!m) { i++; continue; }
        let w = 1; while (i + w < U && mask[j * U + i + w] === m) w++;
        let h = 1; grow: while (j + h < V) { for (let k = 0; k < w; k++) if (mask[(j + h) * U + i + k] !== m) break grow; h++; }
        for (let jj = 0; jj < h; jj++) for (let k = 0; k < w; k++) mask[(j + jj) * U + i + k] = null;
        const plane = x + (s > 0 ? 1 : 0), n0 = out.pos.length / 3, nrm = [0, 0, 0]; nrm[d] = s;
        const shade = d === 1 && s < 0 ? 0.6 : 1, c = C[m].map(t => s2l(t) * shade), gl = GLOW.has(m) ? 1 : 0;
        for (const [cu, cv] of [[i, j], [i + w, j], [i + w, j + h], [i, j + h]]) { const c3 = [0, 0, 0]; c3[d] = plane; c3[u] = cu; c3[v] = cv;
          out.pos.push((c3[0] - ox) * vs, c3[1] * vs, (c3[2] - oz) * vs); out.nor.push(...nrm); out.col.push(...c); out.glow.push(gl); }
        const tri = s > 0 ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2];
        for (const t of tri) out.idx.push(n0 + t);
        i += w; } } }
  return out;
}

/* [вид][кадр]: вид 0 — мелкая, 1 — загонная */
export const TVARI = [[mesh(hound(0)), mesh(hound(1))], [mesh(brute(0)), mesh(brute(1))]];

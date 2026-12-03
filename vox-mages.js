/* Маги заставы из мелкого вокселя (02.12.2026) — точные копии листа Codex (решено автором 02.12.2026: «а прям копии таких
   сможем сделать?» — «да», затем «делаем всех четверых копиями в 70 кубиков»). Лист: Арты/Оборона — маги 2026-12-02/
   codex_1_sostav — Эрейн каре.png (книга, Яндекс.Диск); облик на листе — по концептам автора и карточке Велайны;
   Страж — гарнизонный латник со щитом-скрижалью (выбор автора по листу).
   Путь: лист -> вид спереди и со спины -> Tripo multiview (HD v3.1) -> tools/vox_from_glb.py -> vox-<имя>.js (кубики своей
   палитрой; лицо — чистой маской, как на листе; огонёк, кристалл и руны светятся). Масштаб общий: рост на листе ×
   70 / 393 (Линея — 70 кубиков), кубик V = 0,1 м — поэтому Велайна выше всех, как на листе.
   Позы сбора у копий нет (на листе её нет): Линея, Велайна и Страж в сборе стоят как в покое, у Эрейн между ладоней
   сходятся медные кольца (дорисованы поверх копии). Лицо — к +z. Без three.js: отдаёт массивы, геометрию собирает страница.
   Прежние фигуры кодом (до копий) — в истории сессии; здесь не держим. */
import LINEYA from "./vox-lineya.js";
import EREIN from "./vox-erein.js";
import VELAINA from "./vox-velaina.js";
import GUARD from "./vox-guard.js";
export const V = 0.1;

const W = 64, H = 112, D = 72, CX = 32, CZ = 24;   // сетка фигуры; ступни — в (CX, 0, CZ)
const s2l = v => { v /= 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
class Grid {
  constructor() { this.v = new Uint8Array(W * H * D); this.L = []; }
  in(x, y, z) { return x >= 0 && y >= 0 && z >= 0 && x < W && y < H && z < D; }
  get(x, y, z) { return this.in(x, y, z) ? this.v[(y * D + z) * W + x] : 0; }
  set(x, y, z, c) { if (c && this.in(x, y, z)) this.v[(y * D + z) * W + x] = c; }
  /* кольцо в плоскости: u, v — оси плоскости (0 x, 1 y, 2 z) */
  ring(c, r, u, v, col) { const n = Math.ceil(r * 12);
    for (let i = 0; i <= n; i++) { const a = 2 * Math.PI * i / n, p = [c[0], c[1], c[2]]; p[u] += Math.cos(a) * r; p[v] += Math.sin(a) * r;
      this.set(Math.round(p[0]), Math.round(p[1]), Math.round(p[2]), typeof col === "function" ? col(a) : col); } }
  light(x, y, z, k, col) { this.L.push([x, y, z, k, col]); }
}

/* Копия из модуля vox-<имя>.js: кубики в сетку фигуры (ступни — в CX, CZ), своя палитра; свет — в середину светящихся
   кубиков, цвета их же. */
function fromData(M) { const g = new Grid(), b = atob(M.vox), glow = new Set(M.glow); let sx = 0, sy = 0, sz = 0, n = 0;
  for (let i = 0; i < b.length; i += 4) { const x = b.charCodeAt(i) - M.cx + CX, y = b.charCodeAt(i + 1), z = b.charCodeAt(i + 2) - M.cz + CZ, c = b.charCodeAt(i + 3);
    g.set(x, y, z, c); if (glow.has(c)) { sx += x; sy += y; sz += z; n++; } }
  g.pal = M.pal.map(c => c.slice()); g.glowSet = glow;
  if (n) { const gc = [...glow].map(i => M.pal[i - 1]), col = [0, 1, 2].map(k => gc.reduce((s, c) => s + c[k], 0) / gc.length / 255 * 0.34);
    g.light(sx / n + 0.5, sy / n + 0.5, sz / n + 0.5, 1, col); }
  return g; }
/* Эрейн в сборе: медные кольца сходятся перед грудью (переупаковка — сливает чужие круги). */
function ereinCast() { const g = fromData(EREIN), n = g.pal.length; g.pal.push([255, 176, 96], [255, 222, 160]); g.glowSet = new Set([...g.glowSet, n + 1, n + 2]);
  const yc = Math.round(EREIN.H * 0.55); let zf = 0; for (let z = 0; z < D; z++) for (let x = CX - 3; x <= CX + 3; x++) if (g.get(x, yc, z)) zf = Math.max(zf, z);
  const c = [CX, yc, zf + 5];
  g.ring(c, 7, 0, 1, a => (Math.sin(a * 6) > 0.6 ? n + 2 : n + 1)); g.ring(c, 5.4, 1, 2, n + 1); g.ring([c[0] + 2, c[1], c[2]], 3.6, 0, 2, n + 2);
  g.light(c[0], c[1], c[2], 1.3, [0.3, 0.17, 0.08]); return g; }

/* ---------- меш: склейка граней с затенением в углах (как в vox-houses.js, со своей палитрой) ---------- */
const AO = [0.45, 0.65, 0.83, 1];
function mesh(g) { const LN = g.lin, GL = g.glowSet;
  const out = { lit: { pos: [], nor: [], col: [], idx: [] }, glow: { pos: [], nor: [], col: [], idx: [] } };
  const dims = [W, H, D], origin = [CX, 0, CZ], vox = g.v, at = (x, y, z) => (x >= 0 && y >= 0 && z >= 0 && x < W && y < H && z < D ? vox[(y * D + z) * W + x] : 0);
  const solid = p => at(p[0], p[1], p[2]) !== 0;
  const lo = [W, H, D], hi = [0, 0, 0];   // обход — только по занятой части сетки
  for (let y = 0; y < H; y++) for (let z = 0; z < D; z++) for (let x = 0, o = (y * D + z) * W; x < W; x++) if (vox[o + x]) {
    if (x < lo[0]) lo[0] = x; if (x >= hi[0]) hi[0] = x + 1; if (y < lo[1]) lo[1] = y; if (y >= hi[1]) hi[1] = y + 1; if (z < lo[2]) lo[2] = z; if (z >= hi[2]) hi[2] = z + 1; }
  for (let d = 0; d < 3; d++) { const u = (d + 1) % 3, v = (d + 2) % 3, U = dims[u], VV = dims[v], mask = new Int32Array(U * VV), p = [0, 0, 0], q = [0, 0, 0], t = [0, 0, 0];
    for (const s of [1, -1]) for (let x = lo[d]; x < hi[d]; x++) { mask.fill(0); let any = false;
      for (let j = lo[v]; j < hi[v]; j++) for (let i = lo[u]; i < hi[u]; i++) { p[d] = x; p[u] = i; p[v] = j; const a = at(p[0], p[1], p[2]); if (!a) continue;
        q[0] = p[0]; q[1] = p[1]; q[2] = p[2]; q[d] += s; if (solid(q)) continue;
        let ao = 255;
        if (!GL.has(a)) { ao = 0; for (let k = 0; k < 4; k++) { const du = (k === 1 || k === 2) ? 1 : -1, dv = k >= 2 ? 1 : -1;
          t[0] = q[0]; t[1] = q[1]; t[2] = q[2]; t[u] += du; const s1 = solid(t); t[u] -= du; t[v] += dv; const s2 = solid(t); t[u] += du; const cn = solid(t);
          ao |= (s1 && s2 ? 0 : 3 - (s1 + s2 + cn)) << (k * 2); } }
        mask[j * U + i] = (a << 8 | ao) + 1; any = true; }
      if (!any) continue;
      for (let j = lo[v]; j < hi[v]; j++) for (let i = lo[u]; i < hi[u]; ) { const m = mask[j * U + i]; if (!m) { i++; continue; }
        let w = 1; while (i + w < hi[u] && mask[j * U + i + w] === m) w++;
        let h = 1; grow: while (j + h < hi[v]) { for (let k = 0; k < w; k++) if (mask[(j + h) * U + i + k] !== m) break grow; h++; }
        for (let jj = 0; jj < h; jj++) for (let k = 0; k < w; k++) mask[(j + jj) * U + i + k] = 0;
        const key = (m - 1) >> 8, ao = (m - 1) & 255, glow = GL.has(key), tgt = glow ? out.glow : out.lit, base = LN[key];
        const plane = x + (s > 0 ? 1 : 0), corner = (cu, cv) => { const c = [0, 0, 0]; c[d] = plane; c[u] = cu; c[v] = cv; return [(c[0] - origin[0]) * V, (c[1] - origin[1]) * V, (c[2] - origin[2]) * V]; };
        const cs = [[i, j], [i + w, j], [i + w, j + h], [i, j + h]], aos = [0, 1, 2, 3].map(k => (ao >> (k * 2)) & 3), n0 = tgt.pos.length / 3, nrm = [0, 0, 0]; nrm[d] = s;
        for (let k = 0; k < 4; k++) { tgt.pos.push(...corner(...cs[k])); tgt.nor.push(...nrm); const f = glow ? 1 : AO[aos[k]]; tgt.col.push(base[0] * f, base[1] * f, base[2] * f); }
        const tri = aos[0] + aos[2] < aos[1] + aos[3] ? [0, 1, 3, 1, 2, 3] : [0, 1, 2, 0, 2, 3];
        if (s < 0) for (let k = 0; k < 6; k += 3) { const tt = tri[k + 1]; tri[k + 1] = tri[k + 2]; tri[k + 2] = tt; }
        for (const tt of tri) tgt.idx.push(n0 + tt);
        i += w; } } }
  return out; }

/* Свет акцента: [x, y, z] в метрах от ступней, сила, цвет — ночью страница ставит туда мягкое свечение. */
const pose = g => { g.lin = [null, ...g.pal.map(c => c.map(s2l))]; return Object.assign(mesh(g), { lights: g.L.map(([x, y, z, k, col]) => [(x - CX) * V, y * V, (z - CZ) * V, k, col]) }); };
/* Позы каждого: { idle, cast } — меши { lit, glow, lights } в метрах, ступни в (0, 0, 0), лицо к +z. */
const DATA = { "Линея": LINEYA, "Эрейн": EREIN, "Велайна": VELAINA };
export function mageMeshes(name) { const M = DATA[name]; if (!M) return null; const idle = pose(fromData(M)); return { idle, cast: name === "Эрейн" ? pose(ereinCast()) : idle }; }
export function guardMesh() { const m = pose(fromData(GUARD)); return { idle: m, cast: m }; }

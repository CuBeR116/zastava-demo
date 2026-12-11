/* Кукла снаряжения в кубиках (11.12.2026, автор: «а может персонажей в воксели показывать? Ведь снаряжение давать и самим
   скинам надо будет»). Героини — копии моделей Tripo в 180 кубиков по росту (prototypes/vox/; делала сессия облика в _проба-зал/vox/),
   вещи — кубики кодом поверх модели: шляпа и капюшон по голове, посох в руку (посох модели снимается), мантия по спине,
   оберег на грудь, браслет на запястье, кольца на пальцы. Своя WebGL-сцена в окне «Снаряжение»: рисует, пока окно открыто,
   тянуть пальцем — поворот. Тело склеивается в меш один раз на героиню (и раз без посоха), каждая вещь — свой маленький меш. */
import * as THREE from "https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js";

// модели героинь: строками, чтобы сборка демо (tools/build_zastava_demo.py) нашла и увезла файлы
const SRC = {
  linea: () => import("../../vox/linea.js"),
  erein: () => import("../../vox/erein.js"),
  velaina: () => import("../../vox/velaina.js"),
};
const AO = [0.45, 0.65, 0.83, 1];
// мягкое затенение — лицо и кисти: ступенек много, с полным затенением лицо темнеет (как в зале мини-игр)
const AO_SOFT = [0.72, 0.84, 0.93, 1];
const s2l = v => { v /= 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };

/* Сетка кубиков: 0 — пусто, иначе номер цвета палитры (с 1) */
class Grid {
  constructor(W, H, D) { Object.assign(this, { W, H, D }); this.v = new Uint8Array(W * H * D); }
  in(x, y, z) { return x >= 0 && y >= 0 && z >= 0 && x < this.W && y < this.H && z < this.D; }
  get(x, y, z) { return this.in(x, y, z) ? this.v[(y * this.D + z) * this.W + x] : 0; }
  set(x, y, z, c) { if (this.in(x, y, z)) this.v[(y * this.D + z) * this.W + x] = c; }
}

/* Склейка граней (жадная) с затенением в углах — копия meshGrid зала мини-игр (_проба-зал/voxhall3d.js) с мягким затенением.
   o — начало сетки в кубиках (кубик o лежит в мировой 0), V — размер кубика, pal — sRGB [r,g,b] по номерам с 1. */
function meshGrid(G, { V, o, pal, glow = new Set(), soft = new Set() }) {
  const lin = [null, ...pal.map(c => c.map(s2l))];
  const { W, H, D, v } = G, dims = [W, H, D];
  const at = (x, y, z) => (x >= 0 && y >= 0 && z >= 0 && x < W && y < H && z < D ? v[(y * D + z) * W + x] : 0);
  const buf = () => ({ pos: [], nor: [], col: [], idx: [] });
  const out = { lit: buf(), glow: buf() };
  const p = [0, 0, 0], q = [0, 0, 0], t = [0, 0, 0];
  const solid = a => (at(a[0], a[1], a[2]) ? 1 : 0);
  for (let d = 0; d < 3; d++) {
    const u = (d + 1) % 3, w = (d + 2) % 3, U = dims[u], VV = dims[w], mask = new Int32Array(U * VV);
    for (const s of [1, -1]) for (let x = 0; x < dims[d]; x++) {
      mask.fill(0);
      let any = false;
      for (let j = 0; j < VV; j++) for (let i = 0; i < U; i++) {
        p[d] = x; p[u] = i; p[w] = j;
        const a = at(p[0], p[1], p[2]);
        if (!a) continue;
        q[0] = p[0]; q[1] = p[1]; q[2] = p[2]; q[d] += s;
        if (solid(q)) continue;
        let ao = 255;
        if (!glow.has(a)) {
          ao = 0;
          for (let k = 0; k < 4; k++) {
            const du = k === 1 || k === 2 ? 1 : -1, dv = k >= 2 ? 1 : -1;
            t[0] = q[0]; t[1] = q[1]; t[2] = q[2];
            t[u] += du; const s1 = solid(t); t[u] -= du; t[w] += dv; const s2 = solid(t); t[u] += du; const cn = solid(t);
            ao |= (s1 && s2 ? 0 : 3 - (s1 + s2 + cn)) << (k * 2);
          }
        }
        mask[j * U + i] = ((a << 8) | ao) + 1;
        any = true;
      }
      if (!any) continue;
      for (let j = 0; j < VV; j++) for (let i = 0; i < U; ) {
        const m = mask[j * U + i];
        if (!m) { i++; continue; }
        let wd = 1;
        while (i + wd < U && mask[j * U + i + wd] === m) wd++;
        let h = 1;
        grow: while (j + h < VV) { for (let k = 0; k < wd; k++) if (mask[(j + h) * U + i + k] !== m) break grow; h++; }
        for (let jj = 0; jj < h; jj++) for (let k = 0; k < wd; k++) mask[(j + jj) * U + i + k] = 0;
        const key = (m - 1) >> 8, ao = (m - 1) & 255, isGlow = glow.has(key), tg = isGlow ? out.glow : out.lit, base = lin[key];
        const plane = x + (s > 0 ? 1 : 0);
        const cs = [[i, j], [i + wd, j], [i + wd, j + h], [i, j + h]], n0 = tg.pos.length / 3, nrm = [0, 0, 0];
        nrm[d] = s;
        const aos = [0, 1, 2, 3].map(k => (ao >> (k * 2)) & 3);
        for (let k = 0; k < 4; k++) {
          const c = [0, 0, 0]; c[d] = plane; c[u] = cs[k][0]; c[w] = cs[k][1];
          tg.pos.push((c[0] - o[0]) * V, (c[1] - o[1]) * V, (c[2] - o[2]) * V);
          tg.nor.push(nrm[0], nrm[1], nrm[2]);
          const f = isGlow ? 1 : (soft.has(key) ? AO_SOFT : AO)[aos[k]];
          tg.col.push(base[0] * f, base[1] * f, base[2] * f);
        }
        const tri = aos[0] + aos[2] < aos[1] + aos[3] ? [0, 1, 3, 1, 2, 3] : [0, 1, 2, 0, 2, 3];
        if (s < 0) for (let k = 0; k < 6; k += 3) { const tt = tri[k + 1]; tri[k + 1] = tri[k + 2]; tri[k + 2] = tt; }
        for (const tt of tri) tg.idx.push(n0 + tt);
        i += wd;
      }
    }
  }
  const geo = b => {
    if (!b.idx.length) return null;
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(b.pos, 3));
    g.setAttribute("normal", new THREE.Float32BufferAttribute(b.nor, 3));
    g.setAttribute("color", new THREE.Float32BufferAttribute(b.col, 3));
    g.setIndex(b.idx);
    g.computeBoundingSphere();
    return g;
  };
  return { lit: geo(out.lit), glow: geo(out.glow) };
}

/* Точки героинь в кубиках модели (x — вправо от зрителя, y — вверх, z — к зрителю: лицо смотрит на +z). Сняты по срезам
   сеток 11.12.2026. head — центр черепа [x, z]; face — перед лица по z, fw — полуширина лица (вырез капюшона); top — макушка;
   hat — [поля шляпы y, радиус полей, радиус тульи]; neck — низ шеи; sh — верх плеч; hem — низ длинной мантии;
   half — полуширина мантии у плеч и у подола; chest — куда висит оберег [x, y]; R, L — кисти [x, y, z] (R — правая, с посохом);
   hairTo — докуда волосы висят по спине (плащ ложится под них); staff — посох модели: древко — круг радиуса r вокруг ax [x, z] ниже y, навершие — x ≤ x1 и z ≥ z0 выше y. */
const ANCH = {
  linea: { head: [46, 33], face: 45, fw: 13, top: 173, hat: [158, 27, 14], neck: 121, sh: 120, hem: 16, half: [17, 29], chest: [46, 97], hairTo: 92,
    R: [15, 110, 52], L: [67, 62, 39], staff: { ax: [15.5, 50.5], r: 6, y: 146, x1: 31, z0: 40 } },
  erein: { head: [32, 24], face: 36, fw: 12, top: 171, hat: [156, 24, 13], neck: 128, sh: 128, hem: 18, half: [17, 27], chest: [32, 113], hairTo: 118,
    R: [10, 68, 27], L: [52, 66, 37], staff: null },
  velaina: { head: [46, 43], face: 57, fw: 15, top: 192, hat: [179, 28, 15], neck: 152, sh: 150, hem: 6, half: [20, 32], chest: [46, 127],
    R: [19, 112, 72], L: [63, 70, 60], staff: { ax: [18.5, 72.5], r: 6, y: 140, x1: 34, z0: 63 } },
};

/* Героиня: сетка из модуля (base64: x, y, z, цвет по 4 байта), раз на сессию */
const HERO = {};
async function hero(id) {
  if (HERO[id]) return HERO[id];
  const F = (await SRC[id]()).default, g = new Grid(F.W, F.H, F.D), b = atob(F.vox);
  for (let i = 0; i < b.length; i += 4) g.set(b.charCodeAt(i), b.charCodeAt(i + 1), b.charCodeAt(i + 2), b.charCodeAt(i + 3));
  const h = (HERO[id] = { id, F, g, a: ANCH[id], soft: new Set(F.soft || []), glow: new Set(F.glow || []), mesh: {}, base: {}, items: {} });
  h.staff = staffMask(h);
  return h;
}

/* Посох модели — кубики древка и навершия; кисть, что его держит, остаётся */
function staffMask(h) {
  const s = h.a.staff;
  if (!s) return null;
  const { g, soft } = h, m = new Uint8Array(g.v.length), [rx, ry, rz] = h.a.R;
  for (let y = 0; y < g.H; y++) for (let z = 0; z < g.D; z++) for (let x = 0; x < g.W; x++) {
    const i = (y * g.D + z) * g.W + x, c = g.v[i];
    if (!c) continue;
    const inS = y < s.y ? (x - s.ax[0]) ** 2 + (z - s.ax[1]) ** 2 <= s.r * s.r : x <= s.x1 && z >= s.z0;
    if (inS && !(soft.has(c) && (x - rx) ** 2 + (y - ry) ** 2 + (z - rz) ** 2 <= 144)) m[i] = 1;
  }
  return m;
}

/* Тело в нужном виде: "s" — без своего посоха (в руке другой), "h" — волосы над полями шляпы убраны (их прячет шляпа) */
function baseGrid(h, key) {
  if (h.base[key]) return h.base[key];
  if (!key) return (h.base[key] = h.g);
  const g0 = h.g, g = new Grid(g0.W, g0.H, g0.D), st = h.staff;
  g.v.set(g0.v);
  if (key.includes("s") && st) for (let i = 0; i < st.length; i++) if (st[i]) g.v[i] = 0;
  if (key.includes("h")) {
    const [by, br] = h.a.hat, [hx, hz] = h.a.head, R2 = (br + 6) ** 2;
    for (let y = by; y < g.H; y++) for (let z = 0; z < g.D; z++) for (let x = 0; x < g.W; x++) {
      const i = (y * g.D + z) * g.W + x;
      if (g.v[i] && !(st && st[i]) && (x - hx) ** 2 + (z - hz) ** 2 <= R2) g.v[i] = 0;
    }
  }
  return (h.base[key] = g);
}

// тело без посоха — по нему меряем спину, грудь и запястья
const bodyGrid = h => baseGrid(h, h.staff ? "s" : "");
// самый задний и самый передний кубик тела в столбце (x, y) — null, если пусто
function backZ(g, x, y) { for (let z = 0; z < g.D; z++) if (g.get(x, y, z)) return z; return null; }
function frontZ(g, x, y) { for (let z = g.D - 1; z >= 0; z--) if (g.get(x, y, z)) return z; return null; }

/* Вещь — кубики в координатах модели (могут выходить за её сетку): своя палитра, светящиеся номера; на тело не ложится */
class Item {
  constructor(solid) { this.m = new Map(); this.pal = []; this.glow = new Set(); this.ix = new Map(); this.solid = solid; }
  c(rgb, glow = false) {
    const k = rgb.join() + (glow ? "g" : "");
    let i = this.ix.get(k);
    if (!i) { this.pal.push(rgb); i = this.pal.length; this.ix.set(k, i); if (glow) this.glow.add(i); }
    return i;
  }
  key(x, y, z) { return ((x + 256) * 1024 + (y + 256)) * 1024 + (z + 256); }
  set(x, y, z, c) { x = Math.round(x); y = Math.round(y); z = Math.round(z); if (!this.solid(x, y, z)) this.m.set(this.key(x, y, z), c); }
  has(x, y, z) { return this.m.has(this.key(x, y, z)); }
  // склейка в меш: сетка по рамке вещи, начало — так, чтобы кубик модели (cx, 0, cz) лёг в мировой 0
  mesh(F, V) {
    if (!this.m.size) return null;
    let x0 = 1e9, y0 = 1e9, z0 = 1e9, x1 = -1e9, y1 = -1e9, z1 = -1e9;
    const pts = [];
    for (const [k, c] of this.m) {
      const z = (k % 1024) - 256, y = (Math.floor(k / 1024) % 1024) - 256, x = Math.floor(k / 1048576) - 256;
      pts.push(x, y, z, c);
      x0 = Math.min(x0, x); y0 = Math.min(y0, y); z0 = Math.min(z0, z); x1 = Math.max(x1, x); y1 = Math.max(y1, y); z1 = Math.max(z1, z);
    }
    const G = new Grid(x1 - x0 + 1, y1 - y0 + 1, z1 - z0 + 1);
    for (let i = 0; i < pts.length; i += 4) G.set(pts[i] - x0, pts[i + 1] - y0, pts[i + 2] - z0, pts[i + 3]);
    // затенение мягкое: оболочка плаща и капюшона идёт ступеньками, с полным затенением — пятнами
    return meshGrid(G, { V, o: [F.cx - x0, -y0, F.cz - z0], pal: this.pal, glow: this.glow, soft: new Set(this.pal.map((_, i) => i + 1)) });
  }
}

// постоянный «шум» по клетке — для неровных краёв и меха (одинаковый при каждой сборке)
const hash = (x, y, z) => { let t = (x * 374761393 + y * 668265263 + z * 2147483647) | 0; t = Math.imul(t ^ (t >>> 13), 1274126177); return ((t ^ (t >>> 16)) >>> 0) / 4294967296; };
const pick = (arr, x, y, z) => arr[Math.floor(hash(x, y, z) * arr.length)];

/* ── Посохи: древко через кисть R (там, где был посох модели, или через пустую кисть), навершие — по вещи ── */
function staffAxis(h) { const s = h.a.staff; return s ? s.ax : [h.a.R[0], h.a.R[2]]; }
function pole(I, ax, az, y0, y1, r, col, wob = 0) {
  for (let y = y0; y <= y1; y++) {
    const ox = wob ? Math.sin(y / 23) * wob : 0, oz = wob ? Math.cos(y / 31) * wob * 0.7 : 0;
    const rr = typeof r === "function" ? r(y) : r, R = Math.ceil(rr);
    for (let dz = -R; dz <= R; dz++) for (let dx = -R; dx <= R; dx++) if (dx * dx + dz * dz <= rr * rr + 0.3)
      I.set(ax + ox + dx, y, az + oz + dz, typeof col === "function" ? col(dx, y, dz) : col);
  }
}
function staffOak(I, h) {
  const [ax, az] = staffAxis(h), top = h.a.top + 4;
  const wood = [I.c([74, 50, 35]), I.c([62, 41, 29]), I.c([88, 60, 41])], hot = I.c([255, 118, 44], true), core = I.c([255, 196, 96], true);
  // древко кривое, с наростами через каждые ~25 кубиков
  pole(I, ax, az, 1, top, y => (y % 26 < 3 ? 3.1 : 2.2), (dx, y, dz) => pick(wood, dx, y, dz), 1.2);
  // навершие: три сучка обнимают уголь
  const cx = ax + Math.sin(top / 23) * 1.2, cz = az + Math.cos(top / 31) * 0.84;
  for (let k = 0; k < 3; k++) {
    const a0 = (k / 3) * Math.PI * 2 + 0.4;
    for (let t = 0; t <= 1; t += 0.05) {
      const rad = 2 + Math.sin(t * Math.PI) * 4.5, y = top - 2 + t * 13;
      pole(I, cx + Math.cos(a0 + t * 0.9) * rad, cz + Math.sin(a0 + t * 0.9) * rad, Math.round(y), Math.round(y), 1.1, wood[k % 3]);
    }
  }
  for (let dy = -3; dy <= 3; dy++) for (let dz = -3; dz <= 3; dz++) for (let dx = -3; dx <= 3; dx++) {
    const d = dx * dx + dy * dy * 0.8 + dz * dz;
    if (d <= 9) I.set(cx + dx, top + 6 + dy, cz + dz, d <= 3 ? core : hot);
  }
}
function staffHook(I, h) {
  const [ax, az] = staffAxis(h), top = h.a.top - 2, gy = h.a.R[1];
  const wood = I.c([92, 62, 40]), wood2 = I.c([78, 52, 34]), wrap = [I.c([146, 92, 54]), I.c([104, 64, 38])], bone = [I.c([224, 212, 186]), I.c([198, 184, 154])];
  pole(I, ax, az, 1, top - 16, 2.2, (dx, y, dz) => (y % 9 === 0 ? wood2 : wood));
  // обмотка рукояти — у кисти
  pole(I, ax, az, gy - 14, gy + 12, 2.8, (dx, y, dz) => wrap[Math.floor((y + dx) / 2) & 1]);
  // костяная часть и крюк наружу (от головы)
  pole(I, ax, az, top - 16, top, 2, (dx, y, dz) => bone[(y >> 2) & 1]);
  const dir = ax < h.a.head[0] ? -1 : 1, R = 7.5;
  for (let t = 0; t <= 1; t += 0.012) {
    const th = Math.PI * (1 - t * 1.35), x = ax + dir * (R + R * Math.cos(th)), y = top + R * Math.sin(th), w = 1.9 - t * 1.1;
    for (let dz = -2; dz <= 2; dz++) for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++)
      if (dx * dx + dy * dy + dz * dz <= w * w + 0.4) I.set(x + dx, y + dy, az + dz, bone[0]);
  }
}
function staffIce(I, h) {
  const [ax, az] = staffAxis(h), top = h.a.top + 2;
  const wood = [I.c([198, 174, 134]), I.c([178, 154, 116])], cop = I.c([186, 108, 66]), cop2 = I.c([150, 84, 52]);
  const ice = I.c([174, 224, 246]), iceD = I.c([120, 188, 226]), glow = I.c([150, 232, 255], true);
  pole(I, ax, az, 1, top, 2, (dx, y, dz) => (y % 22 < 2 ? cop : wood[(y >> 3) & 1]));
  pole(I, ax, az, top - 4, top, 2.8, cop2);
  // четыре медных прута держат кристалл
  for (let k = 0; k < 4; k++) {
    const a0 = (k / 4) * Math.PI * 2 + Math.PI / 4;
    for (let t = 0; t <= 1; t += 0.06) {
      const rad = 2.5 + Math.sin(t * Math.PI) * 4, y = top + t * 16;
      I.set(ax + Math.cos(a0) * rad, y, az + Math.sin(a0) * rad, cop);
    }
  }
  // кристалл — ромб, сердцевина светится
  const cy = top + 9;
  for (let dy = -9; dy <= 9; dy++) { const r = 4 * (1 - Math.abs(dy) / 9.5);
    for (let dz = -4; dz <= 4; dz++) for (let dx = -4; dx <= 4; dx++) { const d = Math.abs(dx) + Math.abs(dz);
      if (d <= r * 1.3) I.set(ax + dx, cy + dy, az + dz, d <= r * 0.6 ? glow : (dx + dy) % 3 ? ice : iceD); } }
}

/* ── Голова ── */
function hat(I, h) {
  const [by, br, cr] = h.a.hat, [hx, hz] = h.a.head;
  const felt = [I.c([72, 62, 56]), I.c([60, 52, 47]), I.c([84, 72, 64])], band = I.c([124, 76, 44]), band2 = I.c([98, 58, 34]), buckle = I.c([182, 134, 76]);
  // поля: широкие, край рваный и чуть опущен
  for (let dz = -br; dz <= br; dz++) for (let dx = -br; dx <= br; dx++) {
    const r = Math.hypot(dx, dz), edge = br - (hash(hx + dx, 0, hz + dz) < 0.3 ? 1 : 0);
    if (r > edge) continue;
    const y = by - (r > br - 6 ? 1 : 0);
    I.set(hx + dx, y, hz + dz, pick(felt, dx, y, dz));
    if (r < br - 4) I.set(hx + dx, y + 1, hz + dz, felt[0]);
  }
  // тулья: цилиндр, потом конус, макушка заломлена назад и вбок
  for (let k = 0; k <= 40; k++) {
    const y = by + 2 + k, r = k < 13 ? cr : Math.max(0.8, cr * (1 - (k - 13) / 29)), bend = k > 22 ? ((k - 22) / 18) ** 2 : 0;
    const cx = hx + bend * 4, cz = hz - bend * 12, R = Math.ceil(r) + 1;
    for (let dz = -R; dz <= R; dz++) for (let dx = -R; dx <= R; dx++) {
      const d = Math.hypot(dx, dz);
      if (d > r + 0.3 || (d < r - 2.2 && k < 40)) continue;
      const onBand = k >= 1 && k <= 4;
      I.set(cx + dx, y, cz + dz, onBand ? (dz > r - 2 && Math.abs(dx) <= 2 ? buckle : k === 1 || k === 4 ? band2 : band) : pick(felt, dx, y, dz));
    }
  }
}
// расстояние (по кубикам, 26 соседей) от тела в коробке — для капюшона и мехового воротника
function distField(h, x0, x1, y0, y1, z0, z1, maxD, src = null) {
  const g = bodyGrid(h), W = x1 - x0 + 1, H = y1 - y0 + 1, D = z1 - z0 + 1, d = new Uint8Array(W * H * D).fill(255), q = [];
  for (let y = 0; y < H; y++) for (let z = 0; z < D; z++) for (let x = 0; x < W; x++) {
    const c = g.get(x + x0, y + y0, z + z0);
    if (c && (!src || src(x + x0, y + y0, z + z0, c))) { d[(y * D + z) * W + x] = 0; q.push(x, y, z); }
  }
  for (let i = 0; i < q.length; i += 3) {
    const x = q[i], y = q[i + 1], z = q[i + 2], n = d[(y * D + z) * W + x] + 1;
    if (n > maxD) continue;
    for (let dy = -1; dy <= 1; dy++) for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
      const X = x + dx, Y = y + dy, Z = z + dz;
      if (X < 0 || Y < 0 || Z < 0 || X >= W || Y >= H || Z >= D) continue;
      const j = (Y * D + Z) * W + X;
      if (d[j] > n) { d[j] = n; q.push(X, Y, Z); }
    }
  }
  return (x, y, z) => (x < x0 || y < y0 || z < z0 || x > x1 || y > y1 || z > z1 ? 255 : d[((y - y0) * D + (z - z0)) * W + (x - x0)]);
}
function hood(I, h) {
  const a = h.a, [hx, hz] = a.head, y0 = a.sh - 14, y1 = a.top + 10;
  const x0 = hx - 48, x1 = hx + 48, z0 = hz - 48, z1 = a.face + 12, R = 5;
  // сглаживание: раздуть голову на R, потом сжать на R — кудри и щели заплывают; оболочка капюшона — 1–2 кубика снаружи
  const d1 = distField(h, x0, x1, y0, y1, z0, z1, R + 1);
  const W = x1 - x0 + 1, H = y1 - y0 + 1, D = z1 - z0 + 1, d2 = new Uint8Array(W * H * D).fill(255), q = [];
  for (let y = 0; y < H; y++) for (let z = 0; z < D; z++) for (let x = 0; x < W; x++)
    if (d1(x + x0, y + y0, z + z0) > R) { d2[(y * D + z) * W + x] = 0; q.push(x, y, z); }
  for (let i = 0; i < q.length; i += 3) {
    const x = q[i], y = q[i + 1], z = q[i + 2], n = d2[(y * D + z) * W + x] + 1;
    if (n > R) continue;
    for (let dy = -1; dy <= 1; dy++) for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
      const X = x + dx, Y = y + dy, Z = z + dz;
      if (X < 0 || Y < 0 || Z < 0 || X >= W || Y >= H || Z >= D) continue;
      const j = (Y * D + Z) * W + X;
      if (d2[j] > n) { d2[j] = n; q.push(X, Y, Z); }
    }
  }
  const out = (x, y, z) => d2[((y - y0) * D + (z - z0)) * W + (x - x0)];
  const hide = [I.c([112, 82, 56]), I.c([102, 74, 50])], fur = [I.c([150, 124, 96]), I.c([136, 112, 86])], fur2 = I.c([166, 142, 114]), bone = I.c([226, 214, 188]);
  // вырез лица — овал от шеи до лба
  const yc = (a.neck + a.hat[0] + 3) / 2, hh = (a.hat[0] + 3 - a.neck) / 2 + 3;
  const oval = (x, y, k) => ((x - hx) / (a.fw + k)) ** 2 + ((y - yc) / (hh + k)) ** 2;
  for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) {
    const collar = y < a.neck - 3;
    if (collar) {
      // меховая пелерина по плечам, низ — рваной бахромой (не по рукам)
      const d = d1(x, y, z), fringe = a.sh - 12 - (hash(x >> 1, 0, z >> 1) < 0.45 ? 3 : 0);
      if (d < 1 || d > 3 || (d === 3 && hash(x, y, z) > 0.3) || Math.abs(x - hx) > a.half[0] + 6 || y < fringe) continue;
      I.set(x, y, z, fur[((x >> 2) + (y >> 1)) & 1]);
      continue;
    }
    const o = out(x, y, z);
    if (o < 1 || o > 2) continue;
    const front = z > a.face - 9;
    if (front && oval(x, y, 0) <= 1) continue;
    // край выреза — мех
    const ruff = front && oval(x, y, 4) <= 1;
    I.set(x, y, z, ruff ? (hash(x, y, z) < 0.3 ? fur2 : fur[(x + y) & 1]) : hide[(y >> 3) & 1]);
  }
  // костяная застёжка воротника
  const g = bodyGrid(h), fz = frontZ(g, hx, a.sh - 6);
  if (fz != null) for (let dy = -2; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) I.set(hx + dx, a.sh - 6 + dy, fz + 3, bone);
}

/* ── Мантия и плащ: висит от плеч за спиной, внизу расходится; к плечам — пелерина, спереди — застёжка ── */
function cape(I, h, { len, col, trim, clasp, hoodDown }, eq = {}) {
  // под капюшоном пелерины нет — плечи закрывает его меховой воротник, откинутого капюшона тоже нет
  const underHood = eq.head === "hood";
  if (underHood) hoodDown = false;
  const a = h.a, g = bodyGrid(h), [hx, hz] = a.head, top = a.sh, bot = Math.round(a.hem + (a.sh - a.hem) * (1 - len));
  // волосы по спине — сверху плаща: их цвета (с макушки) ниже шеи до hairTo не считаем телом
  const hairC = new Set();
  if (a.hairTo != null) for (let y = a.top - 6; y <= a.top; y++) for (let z = 0; z < g.D; z++) for (let x = 0; x < g.W; x++) { const c = g.get(x, y, z); if (c && !h.soft.has(c)) hairC.add(c); }
  const src = (x, y, z, c) => !h.soft.has(c) && !(y >= (a.hairTo ?? 1e9) && y < a.neck && hairC.has(c));
  const x0 = hx - a.half[1] - 14, x1 = hx + a.half[1] + 14, z0 = -16, z1 = g.D + 8, y0 = bot - 1, y1 = top + 6;
  const dist = distField(h, x0, x1, y0, y1, z0, z1, 7, src);
  // задний край волос в столбце: плащ, что оказался бы поверх волос, не рисуем — он под ними
  const hairB = (x, y) => { if (a.hairTo == null || y < a.hairTo || y >= a.neck + 30) return null;
    for (let z = 0; z < g.D; z++) { const c = g.get(x, y, z); if (c && hairC.has(c)) return z; } return null; };
  // середина тела по глубине в каждой строке — плащ закрывает то, что сзади неё (и бока)
  const mid = {};
  for (let y = y0; y <= y1; y++) { let lo = 1e9, hi = -1e9;
    for (let x = hx - a.half[0]; x <= hx + a.half[0]; x++) for (let z = 0; z < g.D; z++) { const c = g.get(x, y, z); if (c && src(x, y, z, c)) { lo = Math.min(lo, z); hi = Math.max(hi, z); } }
    mid[y] = lo <= hi ? (lo + hi) / 2 : mid[y - 1] ?? hz; }
  for (let y = y0; y <= y1; y++) {
    const t = Math.max(0, Math.min(1, (top - y) / Math.max(1, top - bot))), pel = y > top - 12;
    // книзу ткань отходит от тела — подол расходится
    const inner = pel ? 1 : 2 + Math.floor(t * 4), outer = inner + 1;
    for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) {
      const d = dist(x, y, z);
      if (d < inner || d > outer || y < bot) continue;
      if (pel) { if (underHood || (Math.abs(x - hx) < 7 && (y > top - 2 || z > mid[y]))) continue; }
      else if (z > mid[y] + 2) continue;
      const hb = hairB(x, y);
      if (hb != null && z <= hb + 3) continue;
      const fold = ((x + 64) % 8) < 3;
      I.set(x, y, z, y - bot < 3 || y === top - 12 ? trim : col[fold ? 1 : 0]);
    }
  }
  // застёжка
  const fz = frontZ(g, hx, top - 4);
  if (fz != null) for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) if (dx * dx + dy * dy <= 5) I.set(hx + dx, top - 4 + dy, fz + 4, clasp);
  // откинутый капюшон на спине
  if (hoodDown) { let bz = 1e9; for (let x = hx - 6; x <= hx + 6; x++) { const b = backZ(g, x, top - 8); if (b != null) bz = Math.min(bz, b); }
    if (bz === 1e9) bz = hz - 20;
    for (let dy = -9; dy <= 5; dy++) for (let dz = -7; dz <= 0; dz++) for (let dx = -11; dx <= 11; dx++) {
      const e = (dx / 11) ** 2 + (dy / 9) ** 2 + (dz / 7) ** 2;
      if (e <= 1 && e > 0.5) I.set(hx + dx, top - 8 + dy, bz - 4 + dz, col[e > 0.8 ? 0 : 1]);
    } }
}

/* ── Оберег: шнурок от шеи на грудь и подвеска ── */
function neckCord(I, h, cord, bead) {
  const a = h.a, g = bodyGrid(h), [cx, cy] = a.chest, [hx] = a.head;
  for (const side of [-1, 1]) for (let t = 0; t <= 1; t += 0.01) {
    const x = Math.round(hx + side * 9 * (1 - t) + (cx - hx) * t), y = Math.round(a.neck - 1 + (cy + 3 - a.neck + 1) * t * (2 - t));
    const fz = frontZ(g, x, y);
    if (fz == null) continue;
    I.set(x, y, fz + 1, bead && t > 0.55 && Math.round(t * 100) % 9 < 3 ? bead : cord);
  }
  return frontZ(g, cx, cy) ?? a.face;
}
function fang(I, h) {
  const [cx, cy] = h.a.chest, fz = neckCord(I, h, I.c([110, 66, 40]), I.c([204, 152, 110]));
  const bone = I.c([236, 226, 204]), root = I.c([170, 150, 120]);
  for (let k = 0; k < 9; k++) { const w = k < 3 ? 1 : 0, y = cy - k, z = fz + 2 + Math.round((k / 9) ** 2 * 2);
    for (let dx = -w; dx <= w; dx++) I.set(cx + dx, y, z, k < 2 ? root : bone); I.set(cx, y, z - 1, bone); }
}
function dust(I, h) {
  const [cx, cy] = h.a.chest, fz = neckCord(I, h, I.c([150, 112, 80]), I.c([110, 80, 56]));
  const glass = I.c([168, 196, 198]), glow = I.c([90, 236, 246], true), cap = I.c([176, 112, 70]);
  for (let y = cy - 8; y <= cy; y++) for (let dz = 0; dz <= 3; dz++) for (let dx = -2; dx <= 2; dx++) {
    const edge = Math.abs(dx) === 2 || dz === 0 || dz === 3;
    I.set(cx + dx, y, fz + 1 + dz, y >= cy - 1 ? cap : edge && !(dz === 3 && Math.abs(dx) < 2 && y < cy - 2) ? glass : glow);
  }
}

/* ── Кисти: браслет — у края рукава, кольцо — дужка на пальцах и камень ── */
function handInfo(h, P) {
  const g = bodyGrid(h), [px, py, pz] = P, skin = [], cuff = [];
  for (let y = py - 14; y <= py + 14; y++) for (let z = pz - 14; z <= pz + 14; z++) for (let x = px - 14; x <= px + 14; x++) {
    const c = g.get(x, y, z);
    if (!c || !h.soft.has(c) || (x - px) ** 2 + (y - py) ** 2 + (z - pz) ** 2 > 196) continue;
    skin.push([x, y, z]);
    let edge = false;
    for (let dy = -1; dy <= 1 && !edge; dy++) for (let dz = -1; dz <= 1 && !edge; dz++) for (let dx = -1; dx <= 1 && !edge; dx++) {
      const n = g.get(x + dx, y + dy, z + dz);
      if (n && !h.soft.has(n)) edge = true;
    }
    if (edge) cuff.push([x, y, z]);
  }
  // кубики кожи у рукава — где запястье; если рукава рядом нет — верх кисти
  const ref = cuff.length > 4 ? cuff : skin.filter(v => v[1] >= Math.max(...skin.map(s => s[1])) - 1);
  const dC = v => Math.min(...ref.map(c => Math.abs(c[0] - v[0]) + Math.abs(c[1] - v[1]) + Math.abs(c[2] - v[2])));
  for (const v of skin) v.push(dC(v));
  return { skin, far: Math.max(...skin.map(v => v[3])) };
}
function around(I, h, vox, c, glowAt) {
  const g = bodyGrid(h);
  for (const [x, y, z] of vox) for (const [dx, dy, dz] of [[1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1], [0, 1, 0], [0, -1, 0]])
    if (!g.get(x + dx, y + dy, z + dz)) I.set(x + dx, y + dy, z + dz, typeof c === "function" ? c(x + dx, y + dy, z + dz) : c);
}
function bracelet(I, h, id) {
  const { skin } = handInfo(h, h.a.R), band = skin.filter(v => v[3] <= 3);
  if (id === "copper") { const cu = I.c([200, 120, 80]), cu2 = I.c([166, 94, 60]), sign = I.c([112, 60, 40]);
    around(I, h, band, (x, y, z) => (hash(x, y, z) < 0.18 ? sign : (x + z) % 2 ? cu : cu2)); }
  else { const lea = I.c([110, 72, 46]), claw = I.c([72, 68, 66]), claw2 = I.c([118, 110, 102]);
    around(I, h, band, lea);
    // когти — торчат наружу через один
    const cx = band.reduce((s, v) => s + v[0], 0) / band.length, cz = band.reduce((s, v) => s + v[2], 0) / band.length;
    band.forEach(([x, y, z], i) => { if (i % 5) return; const dx = Math.sign(Math.round(x - cx)), dz = Math.sign(Math.round(z - cz));
      for (let k = 2; k <= 4; k++) I.set(x + dx * k, y - (k - 2), z + dz * k, k === 4 ? claw2 : claw); }); }
}
function ring(I, h, id, P) {
  const { skin, far } = handInfo(h, P), lv = Math.round(far * 0.7), band = skin.filter(v => Math.abs(v[3] - lv) <= 0.5);
  if (!band.length) return;
  // самый передний кубик на уровне пальцев — туда камень, дужка — рядом
  const f = band.reduce((m, v) => (v[2] > m[2] ? v : m), band[0]), near = band.filter(v => Math.abs(v[0] - f[0]) + Math.abs(v[2] - f[2]) <= 3);
  const metal = { spark: [96, 92, 90], river: [118, 134, 140], silver: [214, 216, 224], ethring: [192, 196, 206] }[id];
  around(I, h, near, I.c(metal));
  const gem = { spark: I.c([255, 142, 52], true), river: I.c([96, 140, 160]), silver: I.c([236, 238, 244]), ethring: I.c([120, 226, 252], true) }[id];
  I.set(f[0], f[1], f[2] + 2, gem);
  if (id === "spark" || id === "ethring") I.set(f[0], f[1] + 1, f[2] + 2, gem);
}

const BUILD = {
  oak: staffOak, hook: staffHook, icestaff: staffIce, hat, hood,
  tarcoat: (I, h, eq) => cape(I, h, { len: 1, col: [I.c([104, 62, 36]), I.c([84, 48, 28])], trim: I.c([62, 36, 22]), clasp: I.c([182, 134, 76]), hoodDown: true }, eq),
  cloak: (I, h, eq) => cape(I, h, { len: 0.62, col: [I.c([98, 110, 78]), I.c([82, 94, 64])], trim: I.c([70, 80, 54]), clasp: I.c([200, 154, 74]), hoodDown: true }, eq),
  fang, dust, copper: (I, h) => bracelet(I, h, "copper"), clawband: (I, h) => bracelet(I, h, "clawband"),
};

/* Меш вещи на героине (с учётом вида тела key); кольца — ring1 на левой, ring2 на правой */
function itemMesh(h, slot, id, key, eq) {
  // плащ зависит от капюшона (пелерина под ним не нужна)
  const k = `${slot}:${id}:${key}` + (slot === "body" && eq.head === "hood" ? ":hood" : "");
  if (k in h.items) return h.items[k];
  const g = baseGrid(h, key), I = new Item((x, y, z) => g.get(x, y, z) !== 0);
  if (slot === "ring1" || slot === "ring2") ring(I, h, id, slot === "ring1" ? h.a.L : h.a.R);
  else if (BUILD[id]) BUILD[id](I, h, eq);
  return (h.items[k] = I.mesh(h.F, 1 / 180));
}

/* Сцена куклы в элементе el: свой холст, свет как в заставе днём, тянуть — поворот вокруг вертикали */
export function dollMount(el, { yaw = 0.35, spin = true, ortho = false } = {}) {
  const cv = document.createElement("canvas");
  cv.className = "doll-cv";
  el.appendChild(cv);
  const ren = new THREE.WebGLRenderer({ canvas: cv, antialias: true, alpha: true, preserveDrawingBuffer: !!ortho });
  ren.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  const scene = new THREE.Scene();
  // свет почти белый: тёплый перекрашивает одежду в рыжий (11.12.2026)
  scene.add(new THREE.HemisphereLight(0xf4f1ec, 0x4a4038, 1.25));
  const sun = new THREE.DirectionalLight(0xfff4e6, 1.7);
  sun.position.set(1.2, 2.2, 2.4);
  scene.add(sun);
  const rim = new THREE.DirectionalLight(0xb4c6ff, 0.6);
  rim.position.set(-2, 1.4, -2);
  scene.add(rim);
  const cam = ortho ? new THREE.OrthographicCamera(-0.6, 0.6, 0.6, -0.6, 0.01, 20) : new THREE.PerspectiveCamera(24, 1, 0.1, 20);
  const root = new THREE.Group();
  scene.add(root);
  const litMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, metalness: 0 });
  const glowMat = new THREE.MeshBasicMaterial({ vertexColors: true });
  const S = { el, cv, ren, scene, cam, root, yaw, spin, ortho, dead: false, id: null, eq: {}, H: 1, drag: null, t0: performance.now() };
  const fit = () => {
    const w = el.clientWidth || 300, h = el.clientHeight || 400;
    ren.setSize(w, h, false);
    const a = w / h, top = S.H * 0.56;
    if (ortho) Object.assign(cam, { left: -top * a, right: top * a, top, bottom: -top }), cam.position.set(0, S.H * 0.5, 4), cam.lookAt(0, S.H * 0.5, 0);
    else { cam.aspect = a; const dist = (S.H * 0.58) / Math.tan(THREE.MathUtils.degToRad(cam.fov / 2)) / Math.min(1, a * 1.6); cam.position.set(0, S.H * 0.52, dist); cam.lookAt(0, S.H * 0.48, 0); }
    cam.updateProjectionMatrix();
  };
  S.fit = fit;
  // тянуть — поворот; касание без сдвига отдаём странице (слоты, сундук)
  cv.addEventListener("pointerdown", e => { S.drag = { x: e.clientX, yaw: S.yaw }; S.spin = false; });
  window.addEventListener("pointermove", S.mv = e => { if (S.drag) S.yaw = S.drag.yaw + (e.clientX - S.drag.x) * 0.012; });
  window.addEventListener("pointerup", S.up = () => { S.drag = null; });
  window.addEventListener("pointercancel", S.up);
  const loop = () => {
    if (S.dead) return;
    // без касания — медленный поворот туда-обратно, чтобы видно было и спину с мантией
    if (S.spin) S.yaw = yaw + Math.sin((performance.now() - S.t0) / 2600) * 0.75;
    root.rotation.y = S.yaw;
    ren.render(scene, cam);
    if (!ortho) S.raf = requestAnimationFrame(loop);
  };
  S.draw = () => { fit(); if (ortho) loop(); };
  S.ro = new ResizeObserver(() => S.draw());
  S.ro.observe(el);
  S.mats = { litMat, glowMat };
  fit();
  if (!ortho) loop();
  return S;
}

/* Показать героиню id в снаряжении eq ({слот: вещь}) */
export async function dollShow(S, id, eq = {}) {
  S.id = id; S.eq = { ...eq };
  const h = await hero(id);
  if (S.dead || S.id !== id) return;
  const { F } = h, V = 1 / 180, key = (eq.hand && h.staff ? "s" : "") + (eq.head === "hat" ? "h" : "");
  if (!h.mesh[key]) h.mesh[key] = meshGrid(baseGrid(h, key), { V, o: [F.cx, 0, F.cz], pal: F.pal, glow: h.glow, soft: h.soft });
  while (S.root.children.length) S.root.remove(S.root.children[0]);
  const add = m => { if (m) for (const geo of [m.lit, m.glow]) if (geo) S.root.add(new THREE.Mesh(geo, geo === m.glow ? S.mats.glowMat : S.mats.litMat)); };
  add(h.mesh[key]);
  for (const slot in eq) if (eq[slot]) add(itemMesh(h, slot, eq[slot], key, eq));
  // рост кадра — по самой высокой вещи (шляпа, посох)
  let top = F.H * V;
  for (const m of S.root.children) { m.geometry.computeBoundingBox(); top = Math.max(top, m.geometry.boundingBox.max.y); }
  S.H = top;
  S.draw();
}

export function dollClose(S) {
  if (!S || S.dead) return;
  S.dead = true;
  cancelAnimationFrame(S.raf);
  S.ro.disconnect();
  window.removeEventListener("pointermove", S.mv);
  window.removeEventListener("pointerup", S.up);
  window.removeEventListener("pointercancel", S.up);
  S.ren.dispose();
  S.cv.remove();
}

// для проверок (страница «Снаряжение — воксели»): сетка героини и её размеры
export const dollHero = hero;
export { Grid, meshGrid };

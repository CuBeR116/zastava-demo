/* Постройки заставы из мелкого вокселя (02.12.2026). Облик автор выбрал по листу Codex:
   Арты/Оборона — постройки 2026-12-02/codex_2_lesopilka.png (книга, Яндекс.Диск).
   Клетка поля — 1 м = PER мелких кубиков по VS м. Модель — сетка номеров палитры; меш считается один раз на состояние:
   склейка граней (greedy) и затенение в углах (AO) в цвете вершин — в кадре это ничего не стоит.
   Без three.js: отдаёт массивы, геометрию собирает страница. */
export const VS = 0.25, PER = 4;

/* Палитра — sRGB. Тёмное фэнтези: лиловый камень и крыша, тёмное дерево каркаса, светлые свежие брёвна — акцент лесопилки. */
export const PAL = [null,
  [104, 96, 116], [92, 85, 106], [120, 112, 130], [70, 64, 80],        // 1–4 камень цоколя (три тона), тёмный шов
  [116, 102, 128], [104, 92, 118],                                       // 5–6 штукатурка
  [70, 50, 40], [100, 72, 52], [128, 94, 64], [114, 82, 56],             // 7 тёмный брус, 8 дерево, 9–10 доски
  [114, 98, 132], [100, 86, 118], [140, 124, 154], [74, 62, 88],         // 11–12 черепица, 13 светлый край, 14 конёк и причелины
  [212, 186, 140], [194, 168, 124], [236, 216, 172], [122, 90, 62],      // 15–16 бревно, 17 торец, 18 кора
  [190, 188, 202], [124, 122, 138], [58, 56, 66],                        // 19 диск пилы, 20 тёмный пояс диска, 21 железо
  [255, 172, 84], [255, 204, 128], [200, 172, 112], [84, 58, 42],        // 22 окно, 23 фонарь, 24 опилки, 25 дверь
  [40, 36, 46], [34, 29, 31], [48, 40, 40], [255, 110, 40],              // 26 сажа в трубе, 27–28 уголь, 29 тлеющее
  [204, 200, 212], [168, 164, 182],                                      // 30–31 тёсаный камень (свежий срез) — акцент каменоломни
  [214, 182, 92], [176, 146, 70], [104, 138, 72], [76, 104, 56],         // 32–33 пшеница, 34–35 зелень грядок — акцент фермы
  [72, 52, 40], [56, 41, 33], [198, 168, 92], [136, 164, 98],            // 36–37 пашня и борозда, 38 сено, 39 светлая капуста
  [156, 40, 44], [112, 28, 34], [255, 150, 52], [255, 216, 124],        // 40–41 красное полотнище — флаг вышки; 42–43 огонь жаровни
  [127, 212, 255], [70, 140, 230], [150, 120, 96], [96, 66, 52],        // 44–45 этер (светится) — святилище; 46–47 шкура — охотник
  [196, 124, 64], [132, 78, 42]];                                        // 48–49 медь — монеты банка (06.12.2026)
/* Ключ кубика в сетке состояния = номер палитры + SH × тень (0–3): палитра — до SH цветов, ключ — до 255. */
const SH = 64;
export const GLOW = new Set([22, 23, 42, 43, 44]); const GLOW0 = GLOW;   // светятся сами — ночью тёплые точки на лиловом
const WOOD = new Set([7, 8, 9, 10, 15, 16, 17, 18, 24, 25, 38]), ROOF = new Set([11, 12, 13, 14]), STONE = new Set([1, 2, 3, 4, 26, 30, 31]);
const PLASTER = new Set([5, 6]), CROP = new Set([32, 33, 34, 35, 39, 40, 41]);

const hash = (x, y, z) => { let h = (x * 374761393 + y * 668265263 + z * 2147483647) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };

export class Grid {
  constructor(W, H, D) { this.W = W; this.H = H; this.D = D; this.v = new Uint16Array(W * H * D); }
  in(x, y, z) { return x >= 0 && y >= 0 && z >= 0 && x < this.W && y < this.H && z < this.D; }
  get(x, y, z) { return this.in(x, y, z) ? this.v[(y * this.D + z) * this.W + x] : 0; }
  set(x, y, z, c) { if (this.in(x, y, z)) this.v[(y * this.D + z) * this.W + x] = c; }
  /* заливка [x0, x1) × [y0, y1) × [z0, z1); c — номер или функция (x, y, z) → номер (0 — пусто, undefined — не трогать) */
  box(x0, y0, z0, x1, y1, z1, c) { const f = typeof c === "function";
    for (let y = y0; y < y1; y++) for (let z = z0; z < z1; z++) for (let x = x0; x < x1; x++) { const v = f ? c(x, y, z) : c; if (v !== undefined) this.set(x, y, z, v); } }
}

/* ---------- лесопилка: 12 × 12 клеток = 48 × 48 кубиков; лицо — к +z (к камере) ---------- */
export function sawmill() {
  const W = 48, H = 40, D = 48, g = new Grid(W, H, D);
  const HX0 = 5, HX1 = 24, SX1 = 41, Z0 = 8, Z1 = 30, EAVE = 17;   // дом [5, 24), навес [24, 41), глубина [8, 30), карниз
  const stone = (x, y, z) => { const r = hash(Math.floor((x + (y & 1) * 2) / 4), y >> 1, Math.floor((z + (y & 1) * 2) / 4)); return r < 0.4 ? 1 : r < 0.75 ? 2 : 3; };
  const plank = (k, salt) => (hash(k, salt, 7) < 0.5 ? 9 : 10);

  g.box(HX0 - 1, 0, Z0 - 1, SX1 + 1, 3, Z1 + 1, stone);                                    // цоколь
  g.box(HX0 - 1, 2, Z0 - 1, SX1 + 1, 3, Z1 + 1, (x, y, z) => (x === HX0 - 1 || x === SX1 || z === Z0 - 1 || z === Z1) ? 3 : undefined);   // светлый верхний ряд

  // дом: штукатурка пятнами, каркас из тёмного бруса
  const wall = (x, y, z) => { const edgeX = x === HX0 || x === HX1 - 1, edgeZ = z === Z0 || z === Z1 - 1;
    if (!edgeX && !edgeZ) return 0;
    const post = (edgeX && edgeZ) || (edgeZ && (x === 11 || x === 17)) || (edgeX && z === 19) || y === 3 || y === 10 || y === EAVE - 1;
    if (post) return 7;
    return hash(x >> 2, y >> 2, z >> 2) < 0.5 ? 5 : 6; };
  g.box(HX0, 3, Z0, HX1, EAVE, Z1, wall);
  g.box(HX0 + 1, 3, Z0 + 1, HX1 - 1, 4, Z1 - 1, 8);                                          // пол
  g.box(HX0 - 1, 3, Z0 - 1, HX0 + 1, EAVE, Z0 + 1, 7); g.box(HX0 - 1, 3, Z1 - 1, HX0 + 1, EAVE, Z1 + 1, 7);   // угловые столбы толще — тень в стыке
  g.box(HX1 - 2, 3, Z1 - 1, HX1, EAVE, Z1 + 1, 7);
  // окна (свет) с подоконником и дверь
  const win = (x0, y0, z0, x1, y1, z1) => { g.box(x0, y0, z0, x1, y1, z1, 22); };
  win(7, 11, Z1 - 1, 10, 14, Z1); g.box(6, 10, Z1, 11, 11, Z1 + 1, 7);
  win(19, 11, Z1 - 1, 21, 14, Z1); g.box(18, 10, Z1, 22, 11, Z1 + 1, 7);
  win(HX0, 11, 13, HX0 + 1, 14, 16); g.box(HX0 - 1, 10, 12, HX0, 11, 17, 7);
  win(HX0, 11, 22, HX0 + 1, 14, 25); g.box(HX0 - 1, 10, 21, HX0, 11, 26, 7);
  g.box(13, 3, Z1 - 1, 16, 10, Z1, 25); g.box(13, 6, Z1 - 1, 16, 7, Z1, 21); g.box(12, 10, Z1 - 1, 17, 11, Z1 + 1, 7);

  // навес: пол из досок, задняя стена, столбы, обвязка, укосины
  g.box(HX1, 3, Z0, SX1, 4, Z1, (x) => plank(x >> 1, 1));
  g.box(HX1, 4, Z0, SX1, EAVE, Z0 + 1, (x) => plank(x >> 1, 2));
  for (const [x, z] of [[SX1 - 2, Z1 - 2], [SX1 - 2, Z0], [31, Z1 - 2]]) g.box(x, 4, z, x + 2, EAVE, z + 2, 7);
  g.box(HX1, EAVE - 1, Z1 - 2, SX1, EAVE, Z1, 7); g.box(SX1 - 2, EAVE - 1, Z0, SX1, EAVE, Z1, 7);
  for (let k = 0; k < 4; k++) { g.set(SX1 - 3 - k, EAVE - 2 - k, Z1 - 1, 7); g.set(SX1 - 3 - k, EAVE - 2 - k, Z1 - 2, 7);
    g.set(30 - k, EAVE - 2 - k, Z1 - 1, 7); g.set(33 + k, EAVE - 2 - k, Z1 - 1, 7); }
  g.box(SX1 - 2, 4, Z0 + 2, SX1 - 1, 7, Z1 - 2, 7);                                          // нижняя жердь сбоку

  // крыша: конёк вдоль x, скаты к ±z по ступеньке, свес по 2 кубика
  const RZ0 = Z0 - 3, RZ1 = Z1 + 3, RX0 = HX0 - 2, RX1 = SX1 + 2, half = (RZ1 - RZ0 - 1) / 2;
  for (let z = RZ0; z < RZ1; z++) { const d = Math.min(z - RZ0, RZ1 - 1 - z), y = EAVE - 1 + d, top = d >= Math.floor(half);
    for (let x = RX0; x < RX1; x++) { const row = d >> 1, barge = x === RX0 || x === RX1 - 1;
      const c = top ? 14 : barge ? 14 : d === 0 ? 13 : hash(Math.floor((x + row * 2) / 3), row, 3) < 0.18 ? 13 : (row & 1 ? 11 : 12);
      g.set(x, y, z, c); g.set(x, y + 1, z, c); } }
  // фронтон дома — штукатурка с окошком; фронтон навеса — открытая ферма
  for (let z = Z0; z < Z1; z++) { const d = Math.min(z - RZ0, RZ1 - 1 - z), y1 = EAVE - 1 + d;
    for (let y = EAVE; y < y1; y++) g.set(HX0, y, z, hash(HX0, y >> 2, z >> 2) < 0.5 ? 5 : 6);
    g.set(SX1 - 1, EAVE, z, 7); }
  g.box(HX0 - 1, EAVE, 17, HX0 + 1, EAVE + 2, 21, 22); g.box(HX0 - 1, EAVE - 1, 16, HX0, EAVE, 22, 7);
  g.box(SX1 - 1, EAVE, 18, SX1, EAVE + Math.floor(half) - 2, 20, 7);                          // стойка фермы
  for (let k = 0; k < 6; k++) { g.set(SX1 - 1, EAVE + k, 18 - k, 7); g.set(SX1 - 1, EAVE + k, 19 + k, 7); }
  for (const z of [Z0, Z1 - 1]) { const d = Math.min(z - RZ0, RZ1 - 1 - z); g.box(HX0, EAVE, z, HX1, EAVE - 1 + d, z + 1, 7); }   // стены дома — до крыши, без щели под свесом

  // труба — камень сквозь крышу, сажа сверху
  g.box(8, 3, 11, 12, 37, 15, stone); g.box(8, 35, 11, 12, 37, 15, 3); g.box(9, 36, 12, 11, 37, 14, 26);

  // станок пилы: стол, бревно на столе, прорезь под диск
  for (const x of [26, 37]) for (const z of [16, 21]) g.box(x, 4, z, x + 1, 8, z + 1, 7);
  g.box(25, 8, 15, 39, 9, 23, 8);
  g.box(25, 9, 17, 39, 11, 20, (x) => (x === 25 || x === 38 ? 17 : hash(x >> 2, 0, 1) < 0.5 ? 15 : 16));
  g.box(26, 8, 18, 39, 11, 19, 0);

  // штабель брёвен у навеса: вдоль z, торцы — к камере
  const log = (x, y) => { for (let z = 33; z < 46; z++) g.box(x, y, z, x + 2, y + 2, z + 1, z === 45 ? 17 : z === 33 ? 18 : (hash(x, y, 5) < 0.5 ? 15 : 16)); };
  for (const x of [30, 33, 36, 39, 42]) log(x, 0);
  for (const x of [31, 34, 37, 40]) log(x + 1, 2);
  for (const x of [33, 36, 39]) log(x + 1, 4);

  // ступени с цоколя навеса, фонарь на обвязке
  g.box(27, 0, Z1 + 1, 34, 2, Z1 + 2, 3); g.box(27, 0, Z1 + 2, 34, 1, Z1 + 3, 2);
  g.box(34, 13, Z1, 35, 15, Z1 + 1, 21); g.box(33, 11, Z1, 36, 13, Z1 + 2, 23);

  // опилки у станка
  for (let z = Z1 + 1; z < 40; z++) for (let x = 20; x < 30; x++) { const d = Math.hypot(x - 26, z - Z1 - 2); if (!g.get(x, 0, z) && hash(x, 9, z) < 0.55 - d * 0.07) g.set(x, 0, z, 24); }

  /* движущиеся части: топчак у стены дома (вместо водяного колеса — реки у опушки нет) и диск пилы */
  const wheel = new Grid(4, 21, 21), R = 9.6;
  for (let y = 0; y < 21; y++) for (let z = 0; z < 21; z++) { const dy = y - 10, dz = z - 10, r = Math.hypot(dy, dz), a = Math.atan2(dy, dz);
    const spoke = Math.abs(Math.sin(a * 4)) * r < 0.9, paddle = r > 7.2 && Math.abs(Math.sin(a * 6)) * r < 0.8;
    for (let x = 0; x < 4; x++) { const side = x === 0 || x === 3;
      if (r < 1.6) wheel.set(x, y, z, 21);
      else if (side && r >= 7.6 && r < R) wheel.set(x, y, z, 8);
      else if (side && spoke && r < 7.6) wheel.set(x, y, z, 7);
      else if (paddle && r < R + 0.6) wheel.set(x, y, z, 9); } }
  g.box(0, 10, 18, HX0 - 1, 12, 20, 21);                                                      // ось в стену
  const blade = new Grid(11, 11, 1);
  for (let y = 0; y < 11; y++) for (let x = 0; x < 11; x++) { const dx = x - 5, dy = y - 5, r = Math.hypot(dx, dy), a = Math.atan2(dy, dx);
    if (r < 1.5) blade.set(x, y, 0, 21); else if (r < 3.6) blade.set(x, y, 0, 19); else if (r < 4.6) blade.set(x, y, 0, 20);
    else if (r < 5.6 && Math.sin(a * 9) > 0) blade.set(x, y, 0, 19); }

  return { W, H, D, grid: g,
    parts: [{ name: "wheel", grid: wheel, pivot: [1.5 + 0.5, 11, 19], local: [2, 10.5, 10.5], axis: 0, speed: 0.7, cell: [0, 4] },
            { name: "blade", grid: blade, pivot: [32.5, 10.5, 18.5], local: [5.5, 5.5, 0.5], axis: 2, speed: 7, cell: [8, 4] }],
    lights: [[8.5, 12.5, Z1 + 0.5, 1], [20, 12.5, Z1 + 0.5, 1], [34.5, 12, Z1 + 1, 1.4], [HX0 - 0.5, 12.5, 14.5, 0.8], [HX0 - 0.5, 12.5, 23.5, 0.8]] };
}

/* ---------- каменоломня: 12 × 12 клеток; по листу Codex — круглая яма уступами, ограда с факелами, кран с воротом, телеги ---------- */
export function quarry() {
  const W = 48, H = 36, D = 48, g = new Grid(W, H, D);
  const CX = 18, CZ = 20, R = 14.5;                                     // яма: середина и радиус в кубиках
  const rough = (x, y, z) => { const r = hash(Math.floor((x + (y & 1) * 2) / 3), y >> 1, Math.floor((z + (y & 1) * 2) / 3)); return r < 0.4 ? 1 : r < 0.75 ? 2 : 3; };
  const cut = (x, y, z) => (hash(x >> 2, y >> 1, z >> 2) < 0.55 ? 31 : 30);   // свежий срез — светлыми плитами
  // уступы: край из бутового камня, внутрь — ступени тёсаного, дно — щебень
  for (let z = 0; z < D; z++) for (let x = 0; x < W; x++) { const d = R - Math.hypot(x + 0.5 - CX, z + 0.5 - CZ); if (d < 0) continue;
    if (d < 3) g.box(x, 0, z, x + 1, 7, z + 1, (xx, y, zz) => (y === 6 ? 3 : rough(xx, y, zz)));
    else if (d < 6) g.box(x, 0, z, x + 1, 5, z + 1, cut);
    else if (d < 9) g.box(x, 0, z, x + 1, 3, z + 1, cut);
    else g.set(x, 0, z, hash(x, 2, z) < 0.3 ? 4 : hash(x, 3, z) < 0.5 ? 2 : 1); }
  // глыбы на дне и в работе
  const block = (x, y, z, w, h, d) => g.box(x, y, z, x + w, y + h, z + d, (xx, yy) => (yy === y + h - 1 ? 30 : 31));
  block(12, 1, 15, 4, 3, 4); block(17, 1, 23, 5, 3, 4); block(13, 1, 24, 3, 2, 3);
  // ограда по краю: столбы, две жерди; факелы на четырёх столбах
  const RF = R + 1.5, posts = 22;
  for (let k = 0; k < posts; k++) { const a = k / posts * 2 * Math.PI, x = Math.round(CX - 0.5 + Math.cos(a) * RF), z = Math.round(CZ - 0.5 + Math.sin(a) * RF);
    if (x < 0 || z < 0 || x >= W || z >= D || (x > 28 && z > 14 && z < 28)) continue;   // справа — проём под кран
    const torch = k % 6 === 0; g.box(x, 0, z, x + 1, torch ? 9 : 6, z + 1, 7); if (torch) { g.set(x, 9, z, 21); g.box(x, 10, z, x + 1, 12, z + 1, 23); } }
  for (let k = 0; k < 160; k++) { const a = k / 160 * 2 * Math.PI, x = Math.floor(CX + Math.cos(a) * RF), z = Math.floor(CZ + Math.sin(a) * RF);
    if (x < 0 || z < 0 || x >= W || z >= D || (x > 28 && z > 14 && z < 28)) continue; for (const y of [3, 5]) if (!g.get(x, y, z)) g.set(x, y, z, 8); }
  // кран: две А-рамы, балка-стрела над ямой, ворот наверху (крутится), канат, глыба на крюке
  for (const z of [16, 28]) { g.box(37, 0, z, 39, 27, z + 1, 7); g.box(44, 0, z, 46, 27, z + 1, 7);
    for (let k = 0; k < 6; k++) g.set(38 + k, 20 - k, z, 7); g.box(37, 26, z, 46, 27, z + 1, 7); }
  g.box(37, 26, 16, 39, 27, 29, 7); g.box(44, 26, 16, 46, 27, 29, 7);
  g.box(20, 27, 21, 46, 29, 24, 8); g.box(19, 27, 21, 20, 29, 24, 7);                       // стрела
  for (let k = 0; k < 10; k++) g.box(37 - k, 17 + k, 21, 38 - k, 18 + k, 24, 7);          // укосина под стрелой
  g.box(41, 19, 17, 42, 24, 18, 7); g.box(41, 19, 27, 42, 24, 28, 7);                       // стойки ворота
  g.box(23, 13, 22, 24, 27, 23, 18);                                                        // канат
  g.box(22, 12, 21, 25, 13, 24, 21); block(21, 8, 20, 5, 4, 5);                              // крюк и глыба
  g.box(24, 26, 22, 41, 27, 23, 18);                                                        // канат под стрелой к вороту
  // телеги с тёсаным камнем и штабель у края
  const cart = (x0, z0) => { for (const [x, z] of [[x0, z0], [x0 + 6, z0], [x0, z0 + 5], [x0 + 6, z0 + 5]]) g.box(x, 0, z, x + 1, 2, z + 1, 21);
    g.box(x0, 2, z0, x0 + 7, 3, z0 + 6, 8); g.box(x0, 3, z0, x0 + 7, 4, z0 + 6, (x, y, z) => (x === x0 || x === x0 + 6 || z === z0 || z === z0 + 5 ? 9 : undefined));
    block(x0 + 1, 3, z0 + 1, 5, 3, 4); };
  cart(8, 39); cart(20, 40);
  block(34, 0, 33, 4, 3, 4); block(39, 0, 33, 4, 3, 4); block(34, 0, 38, 4, 3, 4); block(39, 0, 38, 4, 3, 4); block(36, 3, 35, 4, 3, 4); block(37, 3, 40, 4, 3, 3);
  // щебень вокруг
  for (let z = 0; z < D; z++) for (let x = 0; x < W; x++) if (!g.get(x, 0, z) && hash(x, 7, z) < 0.07) g.set(x, 0, z, hash(x, 8, z) < 0.5 ? 31 : 2);

  const drum = new Grid(7, 7, 9);
  for (let y = 0; y < 7; y++) for (let x = 0; x < 7; x++) { const r = Math.hypot(x - 3, y - 3);
    for (let z = 0; z < 9; z++) { const end = z === 0 || z === 8;
      if (end && (r < 3.6 && (Math.abs(x - 3) < 0.6 || Math.abs(y - 3) < 0.6))) drum.set(x, y, z, 7);   // крестовины-рукояти
      else if (!end && r < 2.4) drum.set(x, y, z, z === 4 ? 18 : 8); } }
  return { W, H, D, grid: g,
    parts: [{ name: "drum", grid: drum, pivot: [41.5, 22.5, 22.5], local: [3.5, 3.5, 4.5], axis: 2, speed: 1.4, cell: [10, 5] }],
    lights: [] .concat((() => { const L = []; for (let k = 0; k < posts; k += 6) { const a = k / posts * 2 * Math.PI, x = Math.round(CX - 0.5 + Math.cos(a) * RF), z = Math.round(CZ - 0.5 + Math.sin(a) * RF);
      if (x < 0 || z < 0 || x >= W || z >= D || (x > 28 && z > 14 && z < 28)) continue; L.push([x + 0.5, 11, z + 0.5, 1]); } return L; })()) };
}

/* ---------- ферма: 20 × 20 клеток = 80 × 80 кубиков; по листу Codex — амбар из досок под лиловой крышей, навес с сеном,
   огороженное поле: пшеница, капуста, свежая пашня; фонари у ворот, дым из трубы, флюгер на коньке ---------- */
export function farm() {
  const W = 80, H = 46, D = 80, g = new Grid(W, H, D);
  const HX0 = 16, HX1 = 56, Z0 = 8, Z1 = 26, EAVE = 15;
  const stone = (x, y, z) => { const r = hash(Math.floor((x + (y & 1) * 2) / 4), y >> 1, Math.floor((z + (y & 1) * 2) / 4)); return r < 0.4 ? 1 : r < 0.75 ? 2 : 3; };
  g.box(HX0 - 1, 0, Z0 - 1, HX1 + 1, 3, Z1 + 1, stone);                                       // цоколь
  // амбар: стены из вертикальных досок, тёмный каркас
  g.box(HX0, 3, Z0, HX1, EAVE, Z1, (x, y, z) => { const eX = x === HX0 || x === HX1 - 1, eZ = z === Z0 || z === Z1 - 1; if (!eX && !eZ) return 0;
    if ((eX && eZ) || (eZ && (x - HX0) % 8 === 0) || (eX && (z === 17)) || y === 3 || y === 9 || y === EAVE - 1) return 7;
    return hash(eZ ? x : z, 0, 11) < 0.5 ? 9 : 10; });
  g.box(HX0 + 1, 3, Z0 + 1, HX1 - 1, 4, Z1 - 1, 8);
  const RZ0 = Z0 - 3, RZ1 = Z1 + 3, half = (RZ1 - RZ0 - 1) / 2;
  for (const z of [Z0, Z1 - 1]) { const d = Math.min(z - RZ0, RZ1 - 1 - z); g.box(HX0, EAVE, z, HX1, EAVE - 1 + d, z + 1, 7); }
  for (const x of [HX0, HX1 - 1]) for (let z = Z0; z < Z1; z++) { const d = Math.min(z - RZ0, RZ1 - 1 - z); for (let y = EAVE; y < EAVE - 1 + d; y++) g.set(x, y, z, hash(z, 0, 11) < 0.5 ? 9 : 10); }
  for (let z = RZ0; z < RZ1; z++) { const d = Math.min(z - RZ0, RZ1 - 1 - z), y = EAVE - 1 + d, top = d >= Math.floor(half);
    for (let x = HX0 - 2; x < HX1 + 2; x++) { const row = d >> 1, barge = x === HX0 - 2 || x === HX1 + 1;
      const c = top || barge ? 14 : d === 0 ? 13 : hash(Math.floor((x + row * 2) / 3), row, 5) < 0.18 ? 13 : (row & 1 ? 11 : 12);
      g.set(x, y, z, c); g.set(x, y + 1, z, c); } }
  // ворота амбара с косой связью, окна, слуховое окно на фронтоне
  g.box(32, 3, Z1 - 1, 40, 13, Z1, 25); g.box(35, 3, Z1 - 1, 37, 13, Z1, 7); for (let k = 0; k < 8; k++) g.set(32 + k, 4 + k, Z1, 7);
  g.box(31, 13, Z1 - 1, 41, 14, Z1 + 1, 7);
  for (const x of [20, 46]) { g.box(x, 9, Z1 - 1, x + 3, 12, Z1, 22); g.box(x - 1, 8, Z1, x + 4, 9, Z1 + 1, 7); }
  g.box(HX0, 9, 15, HX0 + 1, 12, 19, 22); g.box(HX1 - 1, EAVE + 1, 15, HX1, EAVE + 4, 19, 22);
  // труба и дым
  g.box(48, 3, 12, 52, 30, 16, stone); g.box(49, 29, 13, 51, 30, 15, 26);
  for (const [x, y, z, s] of [[49, 32, 13, 2], [50, 35, 12, 2], [48, 38, 12, 3], [49, 42, 11, 2]]) g.box(x, y, z, x + s, y + s, z + s, 30);
  // навес слева: столбы, скат, сено внутри
  for (const z of [12, 25]) g.box(6, 0, z, 7, 12, z + 1, 7);
  for (let x = 4; x < HX0; x++) g.box(x, 10 + ((x - 4) >> 2), 10, x + 1, 11 + ((x - 4) >> 2), 28, x === 4 ? 14 : (x & 1 ? 11 : 12));
  const bale = (x, y, z, w = 4, h = 3, d = 3) => g.box(x, y, z, x + w, y + h, z + d, (xx, yy, zz) => (yy === y + h - 1 || hash(xx, yy, zz) < 0.2 ? 38 : 24));
  bale(8, 0, 13); bale(8, 0, 17); bale(8, 0, 21); bale(9, 3, 15); bale(9, 3, 19);
  bale(58, 0, 18); bale(62, 0, 18); bale(58, 0, 22); bale(62, 0, 22); bale(60, 3, 20);
  g.box(27, 0, 27, 30, 3, 30, (x) => (x & 1 ? 9 : 10)); g.box(42, 0, 27, 45, 3, 30, (x) => (x & 1 ? 9 : 10)); g.box(43, 3, 28, 45, 5, 30, 10);   // ящики у ворот

  // поле за изгородью: пашня, пшеница слева, капуста справа сзади, свежие всходы справа спереди; дорожка к воротам
  const FX0 = 3, FX1 = 77, FZ0 = 31, FZ1 = 77, PX0 = 36, PX1 = 44;
  for (let z = FZ0; z < FZ1; z++) for (let x = FX0; x < FX1; x++) { if (x >= PX0 && x < PX1) { if (hash(x, 5, z) < 0.25) g.set(x, 0, z, 2); continue; }
    const furrow = x < PX0 ? (x - FX0) % 4 === 3 : (x - PX1) % 4 === 3; g.set(x, 0, z, furrow ? 37 : 36);
    if (furrow) continue;
    if (x < PX0) { const zb = z >> 3, h = 3 + Math.floor(hash(x >> 1, 1, zb) * 3);                // пшеница: ровными кусками по 8 — грани склеиваются
      for (let y = 1; y <= h; y++) g.set(x, y, z, y === h ? (hash(x >> 1, 2, zb) < 0.3 ? 33 : 32) : 33); }
    else if (z < 56) { const cx = (x - PX1) % 4, cz = (z - FZ0) % 4; if (cz < 3 && cx < 3) {             // капуста кочанами 3 × 3
      const top = cx === 1 && cz === 1; g.set(x, 1, z, top ? 39 : 35); if (top) g.set(x, 2, z, 34); } }
    else if (hash(x, 2, z) < 0.3) g.set(x, 1, z, 34); }                                              // всходы
  // изгородь: столбы через 6, две жерди; ворота посередине спереди с фонарями; фонари по углам
  const post = (x, z, hgt = 6) => g.box(x, 0, z, x + 1, hgt, z + 1, 7);
  for (let x = FX0 - 1; x <= FX1; x++) for (const z of [FZ0 - 1, FZ1]) { const gate = z === FZ1 && x >= PX0 && x < PX1; if (gate) continue;
    if ((x - FX0 + 1) % 6 === 0) post(x, z); for (const y of [2, 4]) if (!g.get(x, y, z)) g.set(x, y, z, 8); }
  for (let z = FZ0 - 1; z <= FZ1; z++) for (const x of [FX0 - 1, FX1]) { if ((z - FZ0 + 1) % 6 === 0) post(x, z); for (const y of [2, 4]) if (!g.get(x, y, z)) g.set(x, y, z, 8); }
  const lamps = [[PX0 - 1, FZ1], [PX1, FZ1], [FX0 - 1, FZ1], [FX1, FZ1], [FX0 - 1, FZ0 - 1], [FX1, FZ0 - 1]];
  for (const [x, z] of lamps) { post(x, z, 9); g.set(x, 9, z, 21); g.box(x, 10, z, x + 1, 12, z + 1, 23); }

  // флюгер на коньке (крутится): стрелка на шесте
  const ridgeY = EAVE - 1 + Math.floor(half) + 2;
  g.box(36, ridgeY, 17, 37, ridgeY + 4, 18, 21);
  const vane = new Grid(9, 3, 1);
  for (let x = 0; x < 9; x++) vane.set(x, 1, 0, 21); vane.set(7, 0, 0, 21); vane.set(7, 2, 0, 21); vane.set(0, 0, 0, 9); vane.set(0, 2, 0, 9); vane.set(1, 0, 0, 9); vane.set(1, 2, 0, 9);
  return { W, H, D, grid: g,
    parts: [{ name: "vane", grid: vane, pivot: [36.5, ridgeY + 5.5, 17.5], local: [4.5, 1.5, 0.5], axis: 1, speed: 0.35, cell: [9, 4] }],
    lights: [[21.5, 10.5, Z1 + 0.5, 1], [47.5, 10.5, Z1 + 0.5, 1], ...lamps.map(([x, z]) => [x + 0.5, 11, z + 0.5, 1.1])] };
}

/* ---------- вышка: 8 × 8 клеток = 32 × 32 кубика; по листу Codex — каменная башня, нависающий парапет с зубцами,
   арбалет на станке наверху (поворачивается), факелы по углам, красный флаг, бойницы светятся ---------- */
export function tower() {
  const W = 32, H = 64, D = 32, g = new Grid(W, H, D);
  const stone = (x, y, z) => { const r = hash(Math.floor((x + (y & 1) * 2) / 3), y >> 1, Math.floor((z + (y & 1) * 2) / 3)); return r < 0.4 ? 1 : r < 0.75 ? 2 : 3; };
  const S0 = 7, S1 = 25, TOP = 40;                                                      // ствол [7, 25) — 4,5 м, площадка на 10 м
  g.box(5, 0, 5, 27, 3, 27, stone); g.box(5, 2, 5, 27, 3, 27, (x, y, z) => (x === 5 || x === 26 || z === 5 || z === 26 ? 3 : undefined));
  g.box(S0, 3, S0, S1, TOP, S1, (x, y, z) => { const eX = x === S0 || x === S1 - 1, eZ = z === S0 || z === S1 - 1;
    if (!(x <= S0 + 1 || x >= S1 - 2 || z <= S0 + 1 || z >= S1 - 2)) return 0;               // стены в два кубика
    if (eX && eZ) return (y >> 1) & 1 ? 3 : 2;                                               // угловая кладка — через ряд светлее
    return stone(x, y, z); });
  g.box(S0 - 1, 20, S0 - 1, S1 + 1, 21, S1 + 1, (x, y, z) => (x === S0 - 1 || x === S1 || z === S0 - 1 || z === S1 ? 4 : undefined));   // пояс
  g.box(S0 + 2, 3, S0 + 2, S1 - 2, 4, S1 - 2, 8);
  // дверь с аркой, бойницы (светятся) на всех сторонах
  g.box(13, 3, S1 - 2, 19, 11, S1, 25); g.box(14, 11, S1 - 2, 18, 12, S1, 25); g.box(12, 3, S1 - 1, 13, 12, S1, 3); g.box(19, 3, S1 - 1, 20, 12, S1, 3); g.box(13, 12, S1 - 1, 19, 13, S1, 3);
  g.box(13, 6, S1, 19, 7, S1 + 1, 21);
  for (const y of [16, 27]) { g.box(15, y, S1 - 2, 17, y + 4, S1, 22); g.box(15, y, S0, 17, y + 4, S0 + 2, 22); g.box(S0, y + 2, 15, S0 + 2, y + 6, 17, 22); g.box(S1 - 2, y + 2, 15, S1, y + 6, 17, 22); }
  // парапет: кронштейны, настил, зубцы через два
  for (let k = S0; k < S1; k += 3) for (const [x, z] of [[k, S0 - 1], [k, S1], [S0 - 1, k], [S1, k]]) g.box(x, TOP - 3, z, x + 1, TOP, z + 1, 7);
  g.box(4, TOP, 4, 28, TOP + 2, 28, (x, y, z) => (y === TOP + 1 ? ((x >> 1) & 1 ? 9 : 10) : stone(x, y, z)));   // настил досками
  g.box(4, TOP + 2, 4, 28, TOP + 6, 28, (x, y, z) => { const edge = x === 4 || x === 27 || z === 4 || z === 27; if (!edge) return undefined;
    const t = x === 4 || x === 27 ? z : x; if (y >= TOP + 4 && ((t >> 1) & 1)) return undefined; return stone(x, y, z); });
  // факелы по углам площадки
  const torches = [[5, 5], [26, 5], [5, 26], [26, 26]];
  for (const [x, z] of torches) { g.box(x, TOP + 6, z, x + 1, TOP + 8, z + 1, 7); g.box(x, TOP + 8, z, x + 1, TOP + 10, z + 1, 23); }
  // флаг на древке
  g.box(7, TOP + 2, 7, 8, TOP + 20, 8, 21);
  for (let x = 8; x < 16; x++) for (let y = TOP + 13; y < TOP + 19; y++) { const tail = x >= 14 && (y === TOP + 15 || y === TOP + 16); if (!tail) g.set(x, y, 7, (y + (x >> 1)) & 1 ? 40 : 41); }
  // станок арбалета: тумба посередине
  g.box(15, TOP + 2, 15, 17, TOP + 5, 17, 7);
  const bow = new Grid(15, 4, 13);
  for (let z = 0; z < 13; z++) { bow.set(7, 1, z, 8); bow.set(7, 2, z, z > 9 ? 17 : z > 1 ? 9 : 8); }          // ложе и болт
  for (let x = 0; x < 15; x++) { const dx = Math.abs(x - 7), z = 10 - Math.round(dx * dx / 14); bow.set(x, 2, z, 7); if (dx > 5) bow.set(x, 3, z, 7); }   // дуга
  for (let x = 1; x < 14; x++) if (Math.abs(x - 7) > 1) bow.set(x, 2, 4 + Math.round(Math.abs(x - 7) * 0.4), 24);  // тетива
  bow.set(7, 0, 6, 21); bow.set(7, 0, 7, 21);
  return { W, H, D, grid: g,
    parts: [{ name: "bow", grid: bow, pivot: [16, TOP + 5, 16], local: [7.5, 0, 6.5], axis: 1, speed: 0.4, cell: [4, 4] }],
    lights: [[16, 18, S1 + 0.5, 0.8], [16, 29, S1 + 0.5, 0.8], ...torches.map(([x, z]) => [x + 0.5, TOP + 9, z + 0.5, 1.1])] };
}

/* ---------- караульня: 12 × 12 клеток; по листу Codex — каменный дом под лиловой крышей, две приземистые башенки с зубцами
   по углам фасада, между ними — тяжёлые двустворчатые ворота, жаровня у входа (огонь мерцает), стойка с копьями,
   красные полотнища на башенках (цвет стражи, как флаг вышки) ---------- */
export function guardhouse() {
  const W = 48, H = 36, D = 48, g = new Grid(W, H, D);
  const stone = (x, y, z) => { const r = hash(Math.floor((x + (y & 1) * 2) / 3), y >> 1, Math.floor((z + (y & 1) * 2) / 3)); return r < 0.4 ? 1 : r < 0.75 ? 2 : 3; };
  const X0 = 10, X1 = 38, Z0 = 9, Z1 = 31, EAVE = 15, RZ0 = 6, RZ1 = 34;
  g.box(X0 - 2, 0, Z0 - 2, X1 + 2, 3, Z1 + 1, stone);
  g.box(X0, 3, Z0, X1, EAVE, Z1, (x, y, z) => (x === X0 || x === X1 - 1 || z === Z0 || z === Z1 - 1 ? stone(x, y, z) : 0));
  g.box(X0 + 1, 3, Z0 + 1, X1 - 1, 4, Z1 - 1, 8);
  for (const z of [Z0, Z1 - 1]) { const d = Math.min(z - RZ0, RZ1 - 1 - z); g.box(X0, EAVE, z, X1, EAVE - 1 + d, z + 1, stone); }
  for (const x of [X0, X1 - 1]) for (let z = Z0; z < Z1; z++) { const d = Math.min(z - RZ0, RZ1 - 1 - z); for (let y = EAVE; y < EAVE - 1 + d; y++) g.set(x, y, z, stone(x, y, z)); }
  const half = (RZ1 - RZ0 - 1) / 2;
  for (let z = RZ0; z < RZ1; z++) { const d = Math.min(z - RZ0, RZ1 - 1 - z), y = EAVE - 1 + d, top = d >= Math.floor(half);
    for (let x = X0 - 2; x < X1 + 2; x++) { const row = d >> 1, barge = x === X0 - 2 || x === X1 + 1;
      const c = top || barge ? 14 : d === 0 ? 13 : hash(Math.floor((x + row * 2) / 3), row, 9) < 0.18 ? 13 : (row & 1 ? 11 : 12);
      g.set(x, y, z, c); g.set(x, y + 1, z, c); } }
  g.box(30, 3, 14, 34, 30, 18, stone); g.box(31, 29, 15, 33, 30, 17, 26);                   // труба
  // башенки по углам фасада: камень, зубцы через два, бойницы, красные полотнища
  const turret = (x0) => { const x1 = x0 + 9, z0 = 24, z1 = 35;
    g.box(x0, 0, z0, x1, 21, z1, (x, y, z) => (x === x0 || x === x1 - 1 || z === z0 || z === z1 - 1 || y < 3 || y === 20 ? ((x === x0 || x === x1 - 1) && (z === z0 || z === z1 - 1) ? ((y >> 1) & 1 ? 3 : 2) : stone(x, y, z)) : 0));
    g.box(x0, 21, z0, x1, 24, z1, (x, y, z) => { const e = x === x0 || x === x1 - 1 || z === z0 || z === z1 - 1; if (!e) return undefined; const t = x === x0 || x === x1 - 1 ? z : x; return y >= 22 && ((t >> 1) & 1) ? undefined : stone(x, y, z); });
    g.box(x0 + 4, 12, z1 - 1, x0 + 5, 16, z1, 22);                                            // бойница
    for (let x = x0 + 2; x < x0 + 7; x++) for (let y = 4; y < 11; y++) { const notch = y === 4 && x === x0 + 4; if (!notch) g.set(x, y, z1, (x + y) & 1 ? 40 : 41); }   // полотнище
    g.box(x0 + 1, 11, z1, x0 + 8, 12, z1 + 1, 7); };
  turret(4); turret(35);
  // ворота: две створки, железные полосы, каменная арка; окна между воротами и башенками
  g.box(19, 3, Z1 - 1, 29, 13, Z1, 25); g.box(23, 3, Z1 - 1, 25, 13, Z1, 7); for (const y of [6, 10]) g.box(19, y, Z1, 29, y + 1, Z1 + 1, 21);
  g.box(18, 3, Z1, 19, 14, Z1 + 1, 3); g.box(29, 3, Z1, 30, 14, Z1 + 1, 3); g.box(18, 13, Z1, 30, 15, Z1 + 1, 3);
  g.box(19, 0, Z1 + 1, 29, 1, Z1 + 3, 3);                                                   // порог
  for (const x of [14, 32]) { g.box(x, 8, Z1 - 1, x + 2, 12, Z1, 22); g.box(x - 1, 7, Z1, x + 3, 8, Z1 + 1, 7); }
  // жаровня справа от ворот: ножки, чаша, огонь горкой
  for (const [x, z] of [[30, 37], [33, 37], [30, 40], [33, 40]]) g.box(x, 0, z, x + 1, 3, z + 1, 21);
  g.box(29, 3, 36, 35, 4, 42, 21); g.box(29, 4, 36, 35, 5, 42, (x, y, z) => (x === 29 || x === 34 || z === 36 || z === 41 ? 21 : 29));
  g.box(30, 5, 37, 34, 7, 41, 42); g.box(31, 7, 38, 33, 9, 40, 43); g.set(32, 9, 39, 43);
  // стойка с копьями слева от ворот
  g.box(13, 0, 37, 14, 7, 38, 7); g.box(19, 0, 37, 20, 7, 38, 7); g.box(13, 5, 37, 20, 6, 38, 7);
  for (const x of [14, 16, 18]) { g.box(x, 0, 38, x + 1, 11, 39, 8); g.box(x, 11, 38, x + 1, 13, 39, 19); }
  g.box(21, 0, 37, 25, 3, 40, (x) => (x & 1 ? 9 : 10));                                    // ящик
  return { W, H, D, grid: g, parts: [],
    lights: [[15, 10, Z1 + 0.5, 0.9], [33, 10, Z1 + 0.5, 0.9], [8.5, 14, 35.5, 0.7], [39.5, 14, 35.5, 0.7], [32, 8, 39, 1.8, "fire"]] };
}

/* ---------- святилище этера: 8 × 8 клеток (решено автором 02.12.2026: ночью понемногу возвращает магам этер, днём после ночи —
   быстрее). Круглая каменная площадка с кольцом светящихся знаков, четыре стоячих камня, посередине — тёсаный столп
   с парящим кристаллом этера (крутится). Цвет — этер, голубой, как кольца магов. ---------- */
export function shrine() {
  const W = 32, H = 40, D = 32, g = new Grid(W, H, D);
  for (let z = 0; z < D; z++) for (let x = 0; x < W; x++) { const r = Math.hypot(x + 0.5 - 16, z + 0.5 - 16); if (r > 13.5) continue;
    g.box(x, 0, z, x + 1, r > 12.5 ? 2 : 1, z + 1, (xx, y) => (r > 12.5 ? (y === 1 ? 3 : 2) : hash(x >> 1, 4, z >> 1) < 0.5 ? 2 : 1));
    const a = Math.atan2(z + 0.5 - 16, x + 0.5 - 16); if (r > 9.6 && r < 10.6 && Math.sin(a * 12) > 0.2) g.set(x, 1, z, 44); }   // кольцо знаков
  for (const [x, z] of [[5, 5], [26, 5], [5, 26], [26, 26]]) g.box(x - 1, 1, z - 1, x + 2, 12 + ((x + z) % 3), z + 2, (xx, y) => (y > 9 ? 3 : hash(xx, y, 2) < 0.5 ? 1 : 2));
  g.box(14, 1, 14, 18, 3, 18, 3); g.box(15, 3, 15, 17, 18, 17, (x, y) => (y % 5 === 0 ? 31 : 30)); g.box(14, 18, 14, 18, 19, 18, 31);   // столп
  const crystal = new Grid(5, 9, 5);
  for (let y = 0; y < 9; y++) { const w = y < 4 ? y * 0.6 : (8 - y) * 0.5; for (let z = 0; z < 5; z++) for (let x = 0; x < 5; x++) if (Math.abs(x - 2) <= w && Math.abs(z - 2) <= w) crystal.set(x, y, z, Math.abs(x - 2) + Math.abs(z - 2) < w ? 44 : 45); }
  return { W, H, D, grid: g, parts: [{ name: "crystal", grid: crystal, pivot: [16, 25, 16], local: [2.5, 4.5, 2.5], axis: 1, speed: 0.8, cell: [4, 4] }],
    lights: [[16, 25, 16, 2, "ether"], [5.5, 13, 5.5, 0.5, "ether"], [26.5, 13, 26.5, 0.5, "ether"]] };
}

/* ---------- дом охотника: 8 × 8 клеток (решено автором 02.12.2026: условие — охотники не рядом друг с другом; дичь — вкусная еда).
   Бревенчатая изба под тёмной кровлей, рога над дверью, рама со шкурами, поленница, дымок. ---------- */
export function hunterLodge() {
  const W = 32, H = 30, D = 32, g = new Grid(W, H, D);
  const X0 = 6, X1 = 22, Z0 = 6, Z1 = 18, EAVE = 10, RZ0 = Z0 - 2, RZ1 = Z1 + 2;
  g.box(X0, 0, Z0, X1, EAVE, Z1, (x, y, z) => { const e = x === X0 || x === X1 - 1 || z === Z0 || z === Z1 - 1; if (!e) return 4; return (y & 1) ? 18 : 8; });   // брёвна венцами
  for (const [x, z] of [[X0 - 1, Z0 - 1], [X1, Z0 - 1], [X0 - 1, Z1], [X1, Z1]]) g.box(x, 0, z, x + 1, EAVE, z + 1, (xx, y) => ((y & 1) ? 17 : 18));   // торцы брёвен на углах
  for (const z of [Z0, Z1 - 1]) { const d = Math.min(z - RZ0, RZ1 - 1 - z); g.box(X0, EAVE, z, X1, EAVE - 1 + d, z + 1, 18); }
  for (const x of [X0, X1 - 1]) for (let z = Z0; z < Z1; z++) { const d = Math.min(z - RZ0, RZ1 - 1 - z); for (let y = EAVE; y < EAVE - 1 + d; y++) g.set(x, y, z, 8); }
  for (let z = RZ0; z < RZ1; z++) { const d = Math.min(z - RZ0, RZ1 - 1 - z), y = EAVE - 1 + d; for (let x = X0 - 2; x < X1 + 2; x++) { const c = d >= 7 ? 14 : (d >> 1) & 1 ? 12 : 14; g.set(x, y, z, c); g.set(x, y + 1, z, c); } }
  g.box(12, 0, Z1 - 1, 16, 7, Z1, 25); g.box(18, 4, Z1 - 1, 20, 7, Z1, 22);                                         // дверь, окно
  for (let k = 0; k < 4; k++) { g.set(11 - k, 8 + k, Z1, 17); g.set(16 + k, 8 + k, Z1, 17); if (k === 2) { g.set(10 - k, 10, Z1, 17); g.set(17 + k, 10, Z1, 17); } }   // рога над дверью
  g.box(16, 10, 9, 18, 18, 11, 1); for (const [x, y, z] of [[16, 19, 9], [17, 21, 10], [16, 23, 9]]) g.box(x, y, z, x + 2, y + 2, z + 2, 30);   // труба и дымок
  // рама со шкурами слева, поленница справа
  g.box(1, 0, 20, 2, 9, 21, 7); g.box(5, 0, 20, 6, 9, 21, 7); g.box(1, 8, 20, 6, 9, 21, 7); g.box(2, 3, 20, 5, 8, 21, (x, y) => (y > 6 || x === 3 ? 47 : 46));
  g.box(23, 0, 21, 30, 3, 25, (x, y, z) => (z === 24 ? 17 : (x + y) & 1 ? 18 : 8)); g.box(24, 3, 21, 29, 4, 25, (x, y, z) => (z === 24 ? 17 : 18));
  return { W, H, D, grid: g, parts: [], lights: [[19, 5.5, Z1 + 0.5, 0.8]] };
}

/* ---------- жилой дом: 8 × 8 клеток (автор 05.12.2026: «жители для работы, солдаты… это значит строить дома»). Каркас из тёмного
   бруса и штукатурка, лиловая черепица, дверь и два тёплых окна, труба с дымком, за плетнём — грядка. ---------- */
export function dwelling() {
  const W = 32, H = 30, D = 32, g = new Grid(W, H, D);
  const X0 = 5, X1 = 25, Z0 = 6, Z1 = 19, EAVE = 10, RZ0 = Z0 - 2, RZ1 = Z1 + 2;
  g.box(X0, 0, Z0, X1, EAVE, Z1, (x, y, z) => { const e = x === X0 || x === X1 - 1 || z === Z0 || z === Z1 - 1; if (!e) return 4;
    const post = (x === X0 || x === X1 - 1) && (z === Z0 || z === Z1 - 1) || ((x - X0) % 5 === 0 && (z === Z0 || z === Z1 - 1));
    return y === 0 ? 1 : post || y === EAVE - 1 || y === 5 ? 7 : 5; });                                                        // цоколь, брус каркаса, штукатурка
  for (const z of [Z0, Z1 - 1]) { const d = Math.min(z - RZ0, RZ1 - 1 - z); g.box(X0, EAVE, z, X1, EAVE - 1 + d, z + 1, 5); }   // фронтоны
  for (let z = RZ0; z < RZ1; z++) { const d = Math.min(z - RZ0, RZ1 - 1 - z), y = EAVE - 1 + d; for (let x = X0 - 2; x < X1 + 2; x++) { const c = d >= 7 ? 14 : (d >> 1) & 1 ? 11 : 12; g.set(x, y, z, c); g.set(x, y + 1, z, c); } }
  g.box(13, 0, Z1 - 1, 17, 7, Z1, 25);                                                                                       // дверь
  g.box(7, 4, Z1 - 1, 10, 7, Z1, 22); g.box(20, 4, Z1 - 1, 23, 7, Z1, 22);                                                     // окна светятся
  g.box(19, 10, 9, 21, 19, 11, 1); for (const [x, y, z] of [[19, 20, 9], [20, 22, 10], [19, 24, 9]]) g.box(x, y, z, x + 2, y + 2, z + 2, 30);   // труба и дымок
  for (let x = 4; x < 27; x += 2) g.box(x, 0, 27, x + 1, 3, 28, 7); g.box(4, 2, 27, 27, 3, 28, 8);                          // плетень
  for (let z = 22; z < 27; z++) for (let x = 6; x < 24; x++) { const row = (x - 6) % 3 === 2; g.set(x, 0, z, row ? 37 : 36); if (!row && hash(x, 7, z) < 0.55) g.set(x, 1, z, hash(x, 8, z) < 0.35 ? 39 : 34); }   // грядка
  return { W, H, D, grid: g, parts: [], lights: [[8.5, 5.5, Z1 + 0.5, 0.7], [21.5, 5.5, Z1 + 0.5, 0.7]] };
}

/* ---------- скотный двор: 16 × 16 клеток (решено автором 02.12.2026: ферма животных — вкусная еда; ферме нужны трава и место).
   Пастбище за изгородью, в углу — хлев под лиловой крышей, стог сена, корыто; овцы и коровы. ---------- */
export function pasture() {
  const W = 64, H = 26, D = 64, g = new Grid(W, H, D);
  // изгородь по краю, ворота спереди
  for (let k = 2; k < 62; k++) for (const [x, z] of [[k, 2], [k, 61], [2, k], [61, k]]) { if (z === 61 && x >= 28 && x < 36) continue;
    if (k % 5 === 2) g.box(x, 0, z, x + 1, 5, z + 1, 7); for (const y of [2, 4]) if (!g.get(x, y, z)) g.set(x, y, z, 8); }
  for (const x of [27, 36]) { g.box(x, 0, 61, x + 1, 8, 62, 7); g.box(x, 8, 61, x + 1, 10, 62, 23); }
  // хлев: стены досками, лиловая крыша, открытый проём
  const X0 = 6, X1 = 26, Z0 = 5, Z1 = 19, EAVE = 9, RZ0 = Z0 - 2, RZ1 = Z1 + 2;
  g.box(X0, 0, Z0, X1, EAVE, Z1, (x, y, z) => { const e = x === X0 || x === X1 - 1 || z === Z0 || z === Z1 - 1; if (!e) return 0; if (z === Z1 - 1 && x > 11 && x < 20 && y < 7) return 0;
    return (x === X0 || x === X1 - 1) && (z === Z0 || z === Z1 - 1) || y === EAVE - 1 ? 7 : hash(e && (z === Z0 || z === Z1 - 1) ? x : z, 1, 19) < 0.5 ? 9 : 10; });
  g.box(X0 + 1, 0, Z0 + 1, X1 - 1, 1, Z1 - 1, 38);
  for (const z of [Z0, Z1 - 1]) { const d = Math.min(z - RZ0, RZ1 - 1 - z); g.box(X0, EAVE, z, X1, EAVE - 1 + d, z + 1, 7); }
  for (let z = RZ0; z < RZ1; z++) { const d = Math.min(z - RZ0, RZ1 - 1 - z), y = EAVE - 1 + d; for (let x = X0 - 2; x < X1 + 2; x++) { const c = d >= 8 ? 14 : (d >> 1) & 1 ? 11 : 12; g.set(x, y, z, c); g.set(x, y + 1, z, c); } }
  // стог, корыто
  for (let y = 0; y < 8; y++) { const r = 4.5 - Math.abs(y - 2) * 0.6; for (let z = 0; z < 12; z++) for (let x = 0; x < 12; x++) if (Math.hypot(x - 5.5, z - 5.5) < r) g.set(44 + x, y, 6 + z, hash(x, y, z) < 0.3 ? 24 : 38); }
  g.box(34, 0, 26, 46, 2, 29, (x, y, z) => (y === 1 && z === 27 && x > 34 && x < 45 ? 45 : 8));
  // животные: овцы (белая шерсть, тёмная морда) и коровы (бурые с пятнами)
  const sheep = (x, z, f) => { g.box(x, 1, z, x + 5, 4, z + 3, (xx, y, zz) => (hash(xx, y, zz) < 0.25 ? 3 : 17)); for (const [dx, dz] of [[0, 0], [4, 0], [0, 2], [4, 2]]) g.set(x + dx, 0, z + dz, 7);
    g.box(f > 0 ? x + 5 : x - 2, 2, z, f > 0 ? x + 7 : x, 4, z + 3, 7); };
  const cow = (x, z) => { g.box(x, 2, z, x + 8, 6, z + 4, (xx, y, zz) => (hash(xx >> 1, y >> 1, zz) < 0.3 ? 17 : 46)); for (const [dx, dz] of [[0, 0], [7, 0], [0, 3], [7, 3]]) g.box(x + dx, 0, z + dz, x + dx + 1, 2, z + dz + 1, 47);
    g.box(x + 8, 3, z + 1, x + 11, 6, z + 3, 46); g.set(x + 9, 6, z + 1, 17); g.set(x + 9, 6, z + 2, 17); };
  sheep(10, 30, 1); sheep(18, 36, -1); sheep(12, 44, 1); sheep(24, 48, 1); sheep(40, 40, -1); cow(36, 46); cow(46, 32);
  return { W, H, D, grid: g, parts: [], lights: [[27.5, 9, 61.5, 1], [36.5, 9, 61.5, 1]] };
}

/* ---------- ловчий двор: 10 × 10 клеток (решено автором 02.12.2026: награда с врагов). Двор за частоколом: рамы со шкурами
   тварей, кости грудами, посередине — шест с черепом загонной твари (рога, глаза тлеют), котёл для вытопки, факелы. ---------- */
export function trophyYard() {
  const W = 40, H = 40, D = 40, g = new Grid(W, H, D);
  for (let z = 2; z < 38; z++) for (let x = 2; x < 38; x++) { const e = x === 2 || x === 37 || z === 2 || z === 37; if (!e) { if (hash(x >> 1, 5, z >> 1) < 0.5) g.set(x, 0, z, 37); continue; }
    if (z === 37 && x >= 17 && x < 23) continue; const h = 8 + Math.floor(hash(x, 6, z) * 3); g.box(x, 0, z, x + 1, h, z + 1, (xx, y) => (y === h - 1 ? 17 : y === 5 ? 7 : hash(x, 7, z) < 0.5 ? 8 : 18)); }
  for (const x of [16, 23]) { g.box(x, 0, 37, x + 1, 11, 38, 7); g.set(x, 11, 37, 21); g.box(x, 12, 37, x + 1, 14, 38, 23); }
  // шест с черепом: рога, тлеющие глаза
  g.box(19, 0, 19, 21, 20, 21, 7);
  g.box(17, 20, 18, 23, 25, 23, (x, y, z) => (z === 22 && y === 22 && (x === 18 || x === 21) ? 42 : z === 22 && y === 20 && x > 17 && x < 22 ? 4 : 17));
  for (let k = 0; k < 7; k++) { g.set(16 - (k >> 1), 25 + k, 20, 30); g.set(23 + (k >> 1), 25 + k, 20, 30); if (k > 3) { g.set(15 - k + 3, 28, 20, 30); g.set(24 + k - 3, 28, 20, 30); } }
  // рамы со шкурами, кости, котёл
  for (const [x0, z0] of [[5, 6], [28, 6]]) { g.box(x0, 0, z0, x0 + 1, 10, z0 + 1, 7); g.box(x0 + 6, 0, z0, x0 + 7, 10, z0 + 1, 7); g.box(x0, 9, z0, x0 + 7, 10, z0 + 1, 7);
    g.box(x0 + 1, 3, z0, x0 + 6, 9, z0 + 1, (x, y) => (y > 7 || ((x + y) & 3) === 0 ? 47 : 46)); }
  for (const [x, z, n] of [[6, 26, 10], [28, 28, 8]]) for (let k = 0; k < n; k++) { const bx = x + Math.floor(hash(k, 1, x) * 6), bz = z + Math.floor(hash(k, 2, z) * 5), by = Math.floor(hash(k, 3, x) * 2); g.box(bx, by, bz, bx + 3, by + 1, bz + 1, k % 3 ? 17 : 30); }
  g.box(13, 0, 28, 18, 4, 33, (x, y, z) => (y === 3 && x > 13 && x < 17 && z > 28 && z < 32 ? 26 : 21)); g.box(14, 4, 29, 17, 5, 32, 29);
  return { W, H, D, grid: g, parts: [], lights: [[16.5, 13, 37.5, 1, "fire"], [23.5, 13, 37.5, 1, "fire"], [20, 22, 22.5, 0.6, "fire"]] };
}

/* ---------- гарнизоны (решено автором 02.12.2026: «здания разных гарнизонов — лучники, маги разных стихий, щитоносцы»;
   лазарет — для солдат гарнизона). Фигурка бойца — ноги, туловище цвета отряда, голова, у лучника — лук. ---------- */
function soldier(g, x, z, y0, body, f = 1, gear = 0) {
  g.box(x, y0, z, x + 1, y0 + 4, z + 1, 7); g.box(x + 2, y0, z, x + 3, y0 + 4, z + 1, 7);         // ноги
  g.box(x, y0 + 4, z, x + 3, y0 + 10, z + 2, body); g.box(x, y0 + 9, z, x + 3, y0 + 10, z + 2, 21);  // туловище, пояс
  g.box(x, y0 + 10, z, x + 3, y0 + 13, z + 2, 16); g.box(x, y0 + 13, z, x + 3, y0 + 14, z + 2, 21);  // голова, шлем
  if (gear === 1) for (let k = 0; k < 9; k++) g.set(f > 0 ? x + 3 : x - 1, y0 + 4 + k, z + (k > 1 && k < 7 ? 2 : 1), 8);   // лук
  if (gear === 2) g.box(f > 0 ? x - 1 : x + 3, y0 + 3, z - 1, f > 0 ? x : x + 4, y0 + 10, z + 3, (xx, y, zz) => (y === y0 + 6 || zz === z + 1 ? 40 : 21));   // щит
  if (gear === 3) { const sx = f > 0 ? x + 3 : x - 1; g.box(sx, y0 + 1, z + 1, sx + 1, y0 + 17, z + 2, 8); g.box(sx, y0 + 17, z + 1, sx + 1, y0 + 20, z + 2, 19); }   // копьё выше головы, наконечник
}
export function archeryYard() {   // стрелковый двор: 12 × 12 — помост с лучниками, мишени, стойка стрел
  const W = 48, H = 30, D = 48, g = new Grid(W, H, D);
  for (let z = 2; z < 46; z++) for (let x = 2; x < 46; x++) { const e = x === 2 || x === 45 || z === 2 || z === 45; if (!e) { if (hash(x >> 1, 3, z >> 1) < 0.4) g.set(x, 0, z, 37); continue; } if (z === 45 && x >= 20 && x < 28) continue;
    if ((x + z) % 4 === 0) g.box(x, 0, z, x + 1, 6, z + 1, 7); for (const y of [2, 4]) if (!g.get(x, y, z)) g.set(x, y, z, 8); }
  g.box(8, 0, 10, 40, 6, 20, (x, y, z) => (y === 5 ? ((x >> 1) & 1 ? 9 : 10) : (x % 6 === 2 && (z === 10 || z === 19)) ? 7 : undefined));   // помост
  g.box(8, 6, 10, 40, 8, 11, (x, y) => (x % 3 === 0 ? 7 : undefined)); g.box(8, 7, 10, 40, 8, 11, 8);   // перила
  for (let k = 0; k < 4; k++) soldier(g, 11 + k * 7, 14, 6, 34, 1, 1);
  for (const [x, z] of [[10, 34], [22, 36], [34, 33]]) { g.box(x + 1, 0, z, x + 2, 5, z + 1, 7); for (let y = 0; y < 6; y++) for (let dx = 0; dx < 6; dx++) { const r = Math.hypot(dx - 2.5, y - 2.5); if (r < 3) g.set(x - 1 + dx, 4 + y, z, r < 1 ? 40 : r < 2 ? 38 : 24); } }   // мишени
  g.box(40, 0, 26, 42, 8, 27, 7); for (let k = 0; k < 5; k++) g.box(40, 6, 27 + k, 42, 7, 28 + k, k & 1 ? 8 : 18);   // стойка стрел
  for (const x of [19, 28]) { g.box(x, 0, 45, x + 1, 9, 46, 7); g.box(x, 9, 45, x + 1, 11, 46, 23); }
  return { W, H, D, grid: g, parts: [], lights: [[19.5, 10, 45.5, 1, "fire"], [28.5, 10, 45.5, 1, "fire"]] };
}
/* ---------- город (06.12.2026; значки — Codex, «Оборона — медяки и город»): рынок, банк, тренировочный полигон ---------- */
/* рынок: 12 × 12 — мощёная площадка, два прилавка под полосатыми навесами (бордовый и охра), корзины, мешки, бочки */
export function market() {
  const W = 48, H = 26, D = 48, g = new Grid(W, H, D);
  for (let z = 3; z < 45; z++) for (let x = 3; x < 45; x++) g.set(x, 0, z, hash(x >> 1, 9, z >> 1) < 0.5 ? 1 : 3);   // мостовая
  const stall = (x0, z0, cA, cB) => {
    for (const [x, z] of [[x0, z0], [x0 + 15, z0], [x0, z0 + 10], [x0 + 15, z0 + 10]]) g.box(x, 1, z, x + 1, 13, z + 1, 7);   // столбы
    g.box(x0, 1, z0 + 7, x0 + 16, 6, z0 + 11, (x, y, z) => (y === 5 ? 9 : z === z0 + 10 ? 8 : undefined));                    // прилавок
    for (let z = z0 - 1; z < z0 + 12; z++) { const y = 13 + Math.floor((z0 + 11 - z) / 3); for (let x = x0 - 1; x < x0 + 17; x++) g.set(x, y, z, ((x - x0) >> 1) & 1 ? cA : 15); }   // навес полосами
    for (let k = 0; k < 4; k++) { const bx = x0 + 1 + k * 4; g.box(bx, 6, z0 + 7, bx + 3, 8, z0 + 10, 8); g.box(bx, 8, z0 + 8, bx + 3, 9, z0 + 10, [cB, 32, 39, 34][k]); }   // корзины с товаром
  };
  stall(4, 6, 40, 40); stall(27, 6, 32, 33);
  for (const [x, z] of [[8, 30], [12, 32]]) { g.box(x, 1, z, x + 3, 4, z + 3, 17); g.box(x + 1, 4, z + 1, x + 2, 5, z + 2, 18); }   // мешки
  for (const [x, z] of [[34, 30], [38, 31]]) g.box(x, 1, z, x + 4, 7, z + 4, (xx, y) => (y === 2 || y === 5 ? 21 : 8));             // бочки
  return { W, H, D, grid: g, parts: [], lights: [[12, 11, 18, 0.6], [35, 11, 18, 0.6]] };
}
/* банк: 10 × 10 — каменный дом казначея, окованная дверь, медная монета-знак на фронтоне, сундук у входа */
export function bank() {
  const W = 40, H = 34, D = 40, g = new Grid(W, H, D);
  const stone = (x, y, z) => { const r = hash(Math.floor((x + (y & 1) * 2) / 3), y >> 1, Math.floor((z + (y & 1) * 2) / 3)); return r < 0.4 ? 1 : r < 0.75 ? 2 : 3; };
  const X0 = 5, X1 = 35, Z0 = 6, Z1 = 26, EAVE = 14, RZ0 = Z0 - 2, RZ1 = Z1 + 2;
  g.box(X0, 0, Z0, X1, EAVE, Z1, (x, y, z) => (x === X0 || x === X1 - 1 || z === Z0 || z === Z1 - 1 ? stone(x, y, z) : 4));
  for (const z of [Z0, Z1 - 1]) { const d = Math.min(z - RZ0, RZ1 - 1 - z); g.box(X0, EAVE, z, X1, EAVE - 1 + d, z + 1, stone); }
  for (let z = RZ0; z < RZ1; z++) { const d = Math.min(z - RZ0, RZ1 - 1 - z), y = EAVE - 1 + d; for (let x = X0 - 2; x < X1 + 2; x++) { const c = d >= 11 ? 14 : (d >> 1) & 1 ? 40 : 41; g.set(x, y, z, c); g.set(x, y + 1, z, c); } }   // крыша — бордовая черепица
  g.box(16, 0, Z1 - 1, 24, 10, Z1, (x, y) => (y === 3 || y === 7 ? 21 : 25)); g.box(15, 10, Z1 - 1, 25, 11, Z1 + 1, 30);        // дверь с оковкой, перемычка
  g.box(8, 5, Z1 - 1, 11, 9, Z1, 22); g.box(29, 5, Z1 - 1, 32, 9, Z1, 22);                                                       // окна
  for (let y = 0; y < 7; y++) for (let x = 0; x < 7; x++) { const r = Math.hypot(x - 3, y - 3); if (r < 3.4) g.set(17 + x, 15 + y, Z1, x >= 2 && x <= 4 && y >= 2 && y <= 4 ? 0 : r > 2.6 ? 49 : 48); }   // монета-знак
  g.box(25, 0, Z1 + 2, 32, 5, Z1 + 7, (x, y, z) => (y === 3 ? 21 : y === 4 ? 9 : 8)); g.box(28, 2, Z1 + 7, 29, 4, Z1 + 8, 48);   // сундук с медным замком
  g.box(29, EAVE + 2, 11, 31, EAVE + 9, 13, 1);                                                                                  // труба
  return { W, H, D, grid: g, parts: [], lights: [[9.5, 7, Z1 + 0.5, 0.7], [30.5, 7, Z1 + 0.5, 0.7]] };
}
/* тренировочный полигон: 12 × 12 — утоптанный двор за низким частоколом, соломенные чучела на столбах, стойка с копьями */
export function drillYard() {
  const W = 48, H = 26, D = 48, g = new Grid(W, H, D);
  for (let z = 2; z < 46; z++) for (let x = 2; x < 46; x++) { const e = x === 2 || x === 45 || z === 2 || z === 45;
    if (!e) { g.set(x, 0, z, hash(x >> 1, 4, z >> 1) < 0.6 ? 36 : 37); continue; }
    if (z === 45 && x >= 20 && x < 28) continue;
    if ((x + z) % 5 === 0) g.box(x, 0, z, x + 1, 6, z + 1, 7); for (const y of [2, 4]) if (!g.get(x, y, z)) g.set(x, y, z, 8); }
  const dummy = (x, z) => { g.box(x, 1, z, x + 1, 9, z + 1, 7);                                                                // столб
    g.box(x - 2, 6, z - 1, x + 3, 12, z + 2, (xx, y, zz) => (y === 9 && (zz === z - 1 || zz === z + 1) ? 7 : hash(xx, y, zz) < 0.3 ? 33 : 38));   // соломенное тело, перевязь
    g.box(x - 1, 12, z - 1, x + 2, 15, z + 2, 38); g.box(x - 5, 9, z, x + 6, 10, z + 1, 7); };                                 // голова, руки-перекладина
  dummy(14, 18); dummy(30, 26);
  g.box(36, 0, 8, 42, 1, 10, 7); for (let k = 0; k < 4; k++) { const x = 37 + k * 1.5 | 0; g.box(x, 1, 8, x + 1, 17, 9, 8); g.box(x, 17, 8, x + 1, 20, 9, 19); }   // стойка с копьями
  g.box(36, 8, 8, 42, 9, 9, 7);
  for (const x of [19, 28]) { g.box(x, 0, 45, x + 1, 9, 46, 7); g.box(x, 9, 45, x + 1, 11, 46, 23); }                          // ворота с фонарями
  return { W, H, D, grid: g, parts: [], lights: [[19.5, 10, 45.5, 1, "fire"], [28.5, 10, 45.5, 1, "fire"]] };
}

/* таверна: 10 × 10 — двухэтажный фахверк, вывеска-кружка на кронштейне, бочки и скамья у входа, тёплые окна */
export function tavern() {
  const W = 40, H = 40, D = 40, g = new Grid(W, H, D);
  const X0 = 5, X1 = 35, Z0 = 6, Z1 = 24, EAVE = 18, RZ0 = Z0 - 2, RZ1 = Z1 + 2;
  g.box(X0, 0, Z0, X1, EAVE, Z1, (x, y, z) => { const e = x === X0 || x === X1 - 1 || z === Z0 || z === Z1 - 1; if (!e) return 4;
    const post = (x - X0) % 6 === 0 || x === X1 - 1 || z === Z0 || z === Z1 - 1 && (x - X0) % 6 === 0;
    return y < 2 ? 1 : y === 9 || y === EAVE - 1 || (post && (z === Z0 || z === Z1 - 1 || x === X0 || x === X1 - 1) && (x - X0) % 6 === 0) ? 7 : 5; });
  for (const z of [Z0, Z1 - 1]) { const d = Math.min(z - RZ0, RZ1 - 1 - z); g.box(X0, EAVE, z, X1, EAVE - 1 + d, z + 1, 5); }
  for (let z = RZ0; z < RZ1; z++) { const d = Math.min(z - RZ0, RZ1 - 1 - z), y = EAVE - 1 + d; for (let x = X0 - 2; x < X1 + 2; x++) { const c = d >= 10 ? 14 : (d >> 1) & 1 ? 11 : 12; g.set(x, y, z, c); g.set(x, y + 1, z, c); } }
  g.box(16, 0, Z1 - 1, 22, 8, Z1, 25);                                                                                          // дверь
  for (const x of [8, 27]) { g.box(x, 3, Z1 - 1, x + 4, 7, Z1, 22); g.box(x, 12, Z1 - 1, x + 4, 16, Z1, 22); } g.box(17, 12, Z1 - 1, 21, 16, Z1, 22);   // окна
  g.box(24, 10, Z1, 25, 11, Z1 + 5, 21); g.box(23, 6, Z1 + 3, 27, 10, Z1 + 5, (x, y) => (y === 9 ? 17 : x === 26 && y > 6 && y < 9 ? 21 : 32));   // кронштейн и кружка
  for (const [x, z] of [[6, Z1 + 3], [10, Z1 + 4]]) g.box(x, 0, z, x + 3, 5, z + 3, (xx, y) => (y === 1 || y === 3 ? 21 : 8));      // бочки
  g.box(28, 2, Z1 + 3, 34, 3, Z1 + 5, 9); for (const x of [28, 33]) g.box(x, 0, Z1 + 3, x + 1, 2, Z1 + 5, 7);                       // скамья
  return { W, H, D, grid: g, parts: [], lights: [[10, 5, Z1 + 0.5, 0.7], [29, 5, Z1 + 0.5, 0.7], [19, 14, Z1 + 0.5, 0.6]] };
}
/* пекарня: 8 × 8 — каменный дом, круглая хлебная печь с трубой сбоку, лоток с караваями и корзина у входа */
export function bakery() {
  const W = 32, H = 30, D = 32, g = new Grid(W, H, D);
  const stone = (x, y, z) => { const r = hash(Math.floor((x + (y & 1) * 2) / 3), y >> 1, Math.floor((z + (y & 1) * 2) / 3)); return r < 0.4 ? 1 : r < 0.75 ? 2 : 3; };
  const X0 = 3, X1 = 21, Z0 = 6, Z1 = 20, EAVE = 10, RZ0 = Z0 - 2, RZ1 = Z1 + 2;
  g.box(X0, 0, Z0, X1, EAVE, Z1, (x, y, z) => (x === X0 || x === X1 - 1 || z === Z0 || z === Z1 - 1 ? stone(x, y, z) : 4));
  for (const z of [Z0, Z1 - 1]) { const d = Math.min(z - RZ0, RZ1 - 1 - z); g.box(X0, EAVE, z, X1, EAVE - 1 + d, z + 1, stone); }
  for (let z = RZ0; z < RZ1; z++) { const d = Math.min(z - RZ0, RZ1 - 1 - z), y = EAVE - 1 + d; for (let x = X0 - 2; x < X1 + 2; x++) { const c = d >= 8 ? 14 : (d >> 1) & 1 ? 11 : 12; g.set(x, y, z, c); g.set(x, y + 1, z, c); } }
  g.box(9, 0, Z1 - 1, 14, 7, Z1, 25); g.box(15, 3, Z1 - 1, 18, 6, Z1, 22);
  for (let y = 0; y < 9; y++) for (let z = 8; z < 20; z++) for (let x = 21; x < 30; x++) { const r = Math.hypot(x - 25, (y - 1) * 1.1, z - 14); if (r < 5.2 - y * 0.15) g.set(x, y, z, y === 1 && z === 19 && x > 23 && x < 27 ? 29 : r > 4.4 - y * 0.15 ? stone(x, y, z) : 26); }   // печь, зев тлеет
  g.box(24, 8, 13, 27, 17, 16, stone);                                                                                          // труба
  g.box(4, 2, Z1 + 2, 12, 3, Z1 + 6, 9); for (const x of [4, 11]) g.box(x, 0, Z1 + 2, x + 1, 2, Z1 + 6, 7);                        // лоток
  for (const [x, z] of [[5, Z1 + 3], [8, Z1 + 4], [10, Z1 + 2]]) g.box(x, 3, z, x + 2, 4, z + 2, 32);                              // караваи
  g.box(14, 0, Z1 + 3, 18, 3, Z1 + 7, (x, y) => (y === 2 ? 33 : 8));                                                             // корзина с хлебом
  return { W, H, D, grid: g, parts: [], lights: [[25, 2, 19.5, 1, "fire"], [16.5, 5, Z1 + 0.5, 0.6]] };
}
/* кузница: 10 × 10 — навес на столбах, горн с огнём, наковальня с молотом, шлемы и щиты на стене */
export function smithy() {
  const W = 40, H = 30, D = 40, g = new Grid(W, H, D);
  const X0 = 5, X1 = 35, Z0 = 6, Z1 = 28, EAVE = 13;
  for (let z = Z0; z < Z1; z++) for (let x = X0; x < X1; x++) g.set(x, 0, z, hash(x >> 1, 6, z >> 1) < 0.5 ? 36 : 4);              // утоптанный пол
  for (const [x, z] of [[X0, Z0], [X1 - 1, Z0], [X0, Z1 - 1], [X1 - 1, Z1 - 1], [20, Z1 - 1]]) g.box(x, 1, z, x + 1, EAVE, z + 1, 7);   // столбы
  g.box(X0, 1, Z0, X1, EAVE, Z0 + 1, (x, y) => (y === 6 ? 7 : hash(x, y, 5) < 0.5 ? 9 : 10));                                    // задняя стена
  for (let z = Z0 - 1; z < Z1 + 2; z++) { const y = EAVE + Math.floor((Z1 + 1 - z) / 4); for (let x = X0 - 1; x < X1 + 1; x++) g.set(x, y, z, (x >> 1) & 1 ? 11 : 12); }   // односкатная крыша
  g.box(8, 1, 8, 16, 6, 15, (x, y, z) => (y === 5 && x > 9 && x < 15 && z > 9 && z < 14 ? 29 : 1)); g.box(10, 6, 10, 14, 7, 13, 43);   // горн и огонь
  g.box(11, 6, 8, 13, 22, 10, 2);                                                                                                // труба горна
  g.box(22, 1, 16, 25, 4, 18, 21); g.box(21, 4, 15, 27, 6, 19, 21); g.box(24, 6, 16, 25, 7, 18, 8); g.box(23, 7, 16, 27, 8, 17, 21);   // наковальня и молот
  for (const x of [20, 25, 30]) { g.box(x, 7, Z0 + 1, x + 3, 10, Z0 + 3, 20); g.box(x, 10, Z0 + 1, x + 3, 11, Z0 + 2, 21); }       // шлемы на стене
  for (let y = 0; y < 5; y++) for (let dx = 0; dx < 5; dx++) { const r = Math.hypot(dx - 2, y - 2); if (r < 2.6) g.set(29 + dx, 2 + y, Z0 + 1, r < 1 ? 21 : 40); }   // щит
  g.box(28, 0, 22, 31, 4, 25, (x, y) => (y === 1 || y === 3 ? 21 : 8));                                                          // бочка с водой
  return { W, H, D, grid: g, parts: [], lights: [[12, 7, 11.5, 1.2, "fire"]] };
}

/* казарма щитоносцев: 12 × 12 — каменный дом, щиты на стенах, строй щитоносцев у дверей. spear — казарма копейщиков
   (04.12.2026, вид караульни на II уровне): тот же дом, на стенах — скрещённые копья, строй с копьями, знамя зелёное */
export function shieldHall(spear = false) {
  const W = 48, H = 30, D = 48, g = new Grid(W, H, D);
  const stone = (x, y, z) => { const r = hash(Math.floor((x + (y & 1) * 2) / 3), y >> 1, Math.floor((z + (y & 1) * 2) / 3)); return r < 0.4 ? 1 : r < 0.75 ? 2 : 3; };
  const X0 = 6, X1 = 42, Z0 = 6, Z1 = 24, EAVE = 13, RZ0 = Z0 - 2, RZ1 = Z1 + 2;
  g.box(X0, 0, Z0, X1, EAVE, Z1, (x, y, z) => (x === X0 || x === X1 - 1 || z === Z0 || z === Z1 - 1 ? stone(x, y, z) : 4));
  for (const z of [Z0, Z1 - 1]) { const d = Math.min(z - RZ0, RZ1 - 1 - z); g.box(X0, EAVE, z, X1, EAVE - 1 + d, z + 1, stone); }
  for (let z = RZ0; z < RZ1; z++) { const d = Math.min(z - RZ0, RZ1 - 1 - z), y = EAVE - 1 + d; for (let x = X0 - 2; x < X1 + 2; x++) { const c = d >= 10 ? 14 : (d >> 1) & 1 ? 11 : 12; g.set(x, y, z, c); g.set(x, y + 1, z, c); } }
  g.box(20, 0, Z1 - 1, 28, 9, Z1, 25); g.box(19, 9, Z1 - 1, 29, 10, Z1 + 1, 3);
  if (spear) for (const x of [11, 35]) for (let k = 0; k < 9; k++) { g.set(x - 4 + k, 3 + k, Z1, 8); g.set(x + 4 - k, 3 + k, Z1, 8); if (k > 6) { g.set(x - 4 + k, 3 + k, Z1, 19); g.set(x + 4 - k, 3 + k, Z1, 19); } }   // скрещённые копья
  else for (const x of [9, 14, 32, 37]) for (let y = 0; y < 5; y++) for (let dx = 0; dx < 5; dx++) { const r = Math.hypot(dx - 2, y - 2); if (r < 2.6) g.set(x + dx - 2, 5 + y, Z1, r < 1 ? 21 : (dx + y) & 1 ? 40 : 41); }   // щиты на стене
  for (let k = 0; k < 5; k++) soldier(g, 10 + k * 6, 31, 0, spear ? 34 : 2, 1, spear ? 3 : 2);
  g.box(44, 0, 30, 45, 16, 31, 7); for (let x = 37; x < 44; x++) for (let y = 11; y < 16; y++) if (!(x < 39 && y === 13)) g.set(x, y, 30, spear ? ((x + y) & 1 ? 34 : 35) : (x + y) & 1 ? 40 : 41);   // знамя
  return { W, H, D, grid: g, parts: [], lights: [[20, 8, Z1 + 0.5, 1], [28, 8, Z1 + 0.5, 1]] };
}
/* башня стихии: 8 × 8 — тонкая каменная башня, наверху маг и кристалл цвета стихии (огонь, лёд — светятся; земля, ветер — нет) */
export function elementTower(el) {
  const W = 32, H = 64, D = 32, g = new Grid(W, H, D), C = { fire: [42, 43, 29], ice: [44, 45, 44], earth: [34, 35, 31], air: [17, 30, 17] }[el];
  const stone = (x, y, z) => { const r = hash(Math.floor((x + (y & 1) * 2) / 3), y >> 1, Math.floor((z + (y & 1) * 2) / 3)); return r < 0.4 ? 1 : r < 0.75 ? 2 : 3; };
  for (let y = 0; y < 40; y++) { const r = y < 4 ? 8 : 6.2 - y * 0.03; for (let z = 0; z < D; z++) for (let x = 0; x < W; x++) { const d = Math.hypot(x + 0.5 - 16, z + 0.5 - 16); if (d < r) g.set(x, y, z, d > r - 1.5 ? (y % 9 === 8 ? 4 : stone(x, y, z)) : 4); } }
  for (const y of [14, 26]) g.box(15, y, 21, 17, y + 4, 22, 22);
  g.box(13, 0, 21, 19, 7, 22, 25);
  for (let z = 7; z < 25; z++) for (let x = 7; x < 25; x++) { const d = Math.hypot(x + 0.5 - 16, z + 0.5 - 16); if (d < 9) { g.set(x, 40, z, d > 8 ? 3 : ((x >> 1) & 1 ? 9 : 10)); if (d > 8 && ((Math.atan2(z - 16, x - 16) * 6 / Math.PI + 12) | 0) % 2) g.set(x, 41, z, 3); } }
  soldier(g, 12, 15, 41, C[0] === 42 ? 41 : C[0] === 44 ? 45 : C[0] === 34 ? 35 : 3, 1, 0);
  for (let y = 0; y < 9; y++) { const w = y < 4 ? y * 0.7 : (8 - y) * 0.6; for (let z = 0; z < 5; z++) for (let x = 0; x < 5; x++) if (Math.abs(x - 2) <= w && Math.abs(z - 2) <= w) g.set(17 + x, 46 + y, 16 + z, Math.abs(x - 2) + Math.abs(z - 2) < w ? C[0] : C[1]); }
  g.box(19, 41, 18, 20, 46, 19, 7);
  return { W, H, D, grid: g, parts: [], lights: el === "fire" ? [[19.5, 50, 18.5, 1.4, "fire"]] : el === "ice" ? [[19.5, 50, 18.5, 1.4, "ether"]] : [[16, 16, 21.5, 0.6]] };
}
export function infirmary() {   // лазарет: 10 × 10 — светлый дом с травами, лежанки под навесом, грядка трав, знамя с листом
  const W = 40, H = 30, D = 40, g = new Grid(W, H, D);
  const X0 = 6, X1 = 30, Z0 = 6, Z1 = 20, EAVE = 11, RZ0 = Z0 - 2, RZ1 = Z1 + 2;
  g.box(X0, 0, Z0, X1, EAVE, Z1, (x, y, z) => { const e = x === X0 || x === X1 - 1 || z === Z0 || z === Z1 - 1; if (!e) return 4; return (x === X0 || x === X1 - 1) && (z === Z0 || z === Z1 - 1) || y === 0 || y === EAVE - 1 ? 7 : 5; });
  for (const z of [Z0, Z1 - 1]) { const d = Math.min(z - RZ0, RZ1 - 1 - z); g.box(X0, EAVE, z, X1, EAVE - 1 + d, z + 1, 5); }
  for (let z = RZ0; z < RZ1; z++) { const d = Math.min(z - RZ0, RZ1 - 1 - z), y = EAVE - 1 + d; for (let x = X0 - 2; x < X1 + 2; x++) { const c = d >= 8 ? 14 : (d >> 1) & 1 ? 11 : 12; g.set(x, y, z, c); g.set(x, y + 1, z, c); } }
  g.box(16, 0, Z1 - 1, 20, 8, Z1, 25); g.box(10, 5, Z1 - 1, 13, 8, Z1, 22); g.box(23, 5, Z1 - 1, 26, 8, Z1, 22);
  for (let x = X0; x < X1; x += 3) g.box(x, 8, Z1, x + 1, 10, Z1 + 1, (xx, y) => (y === 9 ? 34 : 35));   // пучки трав под стрехой
  g.box(30, 0, 8, 31, 8, 9, 7); g.box(37, 0, 8, 38, 8, 9, 7); g.box(30, 0, 18, 31, 8, 19, 7); g.box(37, 0, 18, 38, 8, 19, 7); g.box(29, 8, 7, 39, 9, 20, 9);   // навес
  for (const z of [10, 15]) { g.box(31, 1, z, 37, 2, z + 3, 8); g.box(31, 2, z, 37, 3, z + 3, 17); g.box(31, 3, z, 33, 4, z + 3, 5); }   // лежанки
  for (let z = 26; z < 36; z++) for (let x = 6; x < 22; x++) { const row = (x - 6) % 3 === 2; g.set(x, 0, z, row ? 37 : 36); if (!row && hash(x, 4, z) < 0.6) g.set(x, 1, z, hash(x, 5, z) < 0.4 ? 39 : 34); }   // грядка трав
  g.box(26, 0, 30, 27, 14, 31, 7); for (let x = 27; x < 33; x++) for (let y = 9; y < 14; y++) g.set(x, y, 30, (x === 29 || x === 30) && y > 9 && y < 13 ? 34 : 17);   // знамя с листом
  return { W, H, D, grid: g, parts: [], lights: [[11.5, 6.5, Z1 + 0.5, 0.8], [24.5, 6.5, Z1 + 0.5, 0.8]] };
}

/* ---------- столовая: 12 × 12 клеток (автор 04.12.2026: «надо где-то кормить»). Трапезная под лиловой крышей — каркас
   и штукатурка, окна светятся, труба дымит; справа навес с двумя длинными столами и лавками, на столах миски; перед входом —
   котёл на треноге над огнём (тёплая точка ночью), бочки и мешки с зерном. ---------- */
export function canteen() {
  const W = 48, H = 34, D = 48, g = new Grid(W, H, D);
  const stone = (x, y, z) => { const r = hash(Math.floor((x + (y & 1) * 2) / 4), y >> 1, Math.floor((z + (y & 1) * 2) / 4)); return r < 0.4 ? 1 : r < 0.75 ? 2 : 3; };
  const X0 = 4, X1 = 28, Z0 = 6, Z1 = 26, EAVE = 13, RZ0 = Z0 - 2, RZ1 = Z1 + 2;
  g.box(X0 - 1, 0, Z0 - 1, X1 + 1, 2, Z1 + 1, stone);                                                     // цоколь
  g.box(X0, 2, Z0, X1, EAVE, Z1, (x, y, z) => { const eX = x === X0 || x === X1 - 1, eZ = z === Z0 || z === Z1 - 1; if (!eX && !eZ) return 4;
    if ((eX && eZ) || (eZ && (x - X0) % 6 === 0) || (eX && (z - Z0) % 5 === 0) || y === 2 || y === 7 || y === EAVE - 1) return 7;
    return hash(x >> 2, y >> 2, z >> 2) < 0.5 ? 5 : 6; });
  for (const z of [Z0, Z1 - 1]) { const d = Math.min(z - RZ0, RZ1 - 1 - z); g.box(X0, EAVE, z, X1, EAVE - 1 + d, z + 1, 5); }
  for (const x of [X0, X1 - 1]) for (let z = Z0; z < Z1; z++) { const d = Math.min(z - RZ0, RZ1 - 1 - z); for (let y = EAVE; y < EAVE - 1 + d; y++) g.set(x, y, z, 5); }
  for (let z = RZ0; z < RZ1; z++) { const d = Math.min(z - RZ0, RZ1 - 1 - z), y = EAVE - 1 + d;
    for (let x = X0 - 2; x < X1 + 2; x++) { const c = d >= 10 ? 14 : x === X0 - 2 || x === X1 + 1 ? 14 : d === 0 ? 13 : (d >> 1) & 1 ? 11 : 12; g.set(x, y, z, c); g.set(x, y + 1, z, c); } }
  g.box(13, 2, Z1 - 1, 19, 10, Z1, 25); g.box(15, 2, Z1 - 1, 17, 10, Z1, 7);                              // двустворчатая дверь
  for (const x of [7, 22]) g.box(x, 4, Z1 - 1, x + 3, 7, Z1, 22);                                          // окна спереди
  for (const z of [11, 18]) g.box(X1 - 1, 4, z, X1, 7, z + 3, 22);                                          // окна к навесу
  g.box(8, 14, 12, 11, 25, 15, stone); g.box(8, 25, 12, 11, 26, 15, 26);                                    // труба кухни
  for (const [x, y, z] of [[8, 27, 12], [9, 29, 13], [8, 31, 12]]) g.box(x, y, z, x + 2, y + 2, z + 2, 30); // дым
  g.box(12, 10, Z1, 20, 12, Z1 + 1, 8); g.box(15, 10, Z1 + 1, 17, 12, Z1 + 2, 38);                        // вывеска с караваем
  // навес с длинными столами и лавками
  for (const [x, z] of [[30, 6], [45, 6], [30, 25], [45, 25]]) g.box(x, 0, z, x + 1, 11, z + 1, 7);
  g.box(29, 11, 5, 47, 12, 27, (x, y, z) => ((z & 3) === 0 ? 7 : x & 1 ? 9 : 10));
  for (const z0 of [9, 18]) {
    for (const [x, z] of [[32, z0], [43, z0], [32, z0 + 2], [43, z0 + 2]]) g.box(x, 0, z, x + 1, 3, z + 1, 7);
    g.box(31, 3, z0, 45, 4, z0 + 3, 8);                                                                     // столешница
    for (let x = 32; x < 44; x += 3) g.set(x, 4, z0 + 1, hash(x, 4, z0) < 0.5 ? 21 : 38);                  // миски и хлеб
    for (const z of [z0 - 2, z0 + 4]) { g.box(31, 0, z, 32, 2, z + 1, 7); g.box(44, 0, z, 45, 2, z + 1, 7); g.box(31, 2, z, 45, 3, z + 1, 9); }   // лавки
  }
  // котёл на треноге над огнём перед входом
  const CXo = 24, CZo = 36;
  for (const [dx, dz] of [[-4, -3], [4, -3], [0, 4]]) for (let k = 0; k < 12; k++) { const t = k / 11; g.set(Math.round(CXo + dx * (1 - t)), k, Math.round(CZo + dz * (1 - t)), 7); }
  g.box(CXo - 3, 0, CZo - 3, CXo + 3, 1, CZo + 3, (x, y, z) => (Math.hypot(x + 0.5 - CXo, z + 0.5 - CZo) < 2.2 ? 28 : hash(x, 1, z) < 0.5 ? 1 : undefined));
  g.box(CXo - 1, 1, CZo - 1, CXo + 1, 3, CZo + 1, (x, y) => (y === 2 ? 43 : 42));                             // огонь
  g.box(CXo - 2, 3, CZo - 2, CXo + 2, 7, CZo + 2, (x, y, z) => (y === 6 && x > CXo - 2 && x < CXo + 1 && z > CZo - 2 && z < CZo + 1 ? 38 : 21));   // котёл с кашей
  g.box(CXo, 7, CZo, CXo + 1, 11, CZo + 1, 21);                                                             // цепь
  // бочки и мешки
  const barrel = (x, z) => { for (let y = 0; y < 5; y++) for (let dz = 0; dz < 3; dz++) for (let dx = 0; dx < 3; dx++) if (!(dx !== 1 && dz !== 1 && (y === 0 || y === 4))) g.set(x + dx, y, z + dz, y === 1 || y === 3 ? 21 : 8); };
  barrel(5, 31); barrel(9, 31); barrel(7, 35);
  for (const [x, z] of [[34, 32], [38, 32], [36, 36]]) g.box(x, 0, z, x + 3, 3, z + 3, (xx, y) => (y === 2 && xx === x + 1 ? 32 : 38));
  return { W, H, D, grid: g, parts: [], lights: [[8.5, 5.5, Z1 + 0.5, 0.8], [23.5, 5.5, Z1 + 0.5, 0.8], [CXo, 3, CZo, 1.4, "fire"]] };
}

/* ---------- костёр: 6 × 6 клеток (решено автором 02.12.2026: разгоняет тьму и туман; свет, тепло и сигнал).
   Каменное кольцо с огнём, брёвна-скамьи вокруг, рядом — шест с сигнальной жаровней (видна издалека). ---------- */
export function campfire() {
  const W = 24, H = 34, D = 24, g = new Grid(W, H, D);
  for (let z = 0; z < D; z++) for (let x = 0; x < W; x++) { const r = Math.hypot(x + 0.5 - 12, z + 0.5 - 12);
    if (r < 11 && hash(x >> 1, 2, z >> 1) < 0.6) g.set(x, 0, z, 37);                                   // утоптанная земля
    if (r > 3.4 && r < 5) g.box(x, 0, z, x + 1, 2, z + 1, (xx, y) => (y === 1 ? 3 : hash(x, y, z) < 0.5 ? 1 : 2)); }   // камни
  g.box(10, 0, 10, 14, 1, 14, 28); g.box(9, 1, 11, 15, 2, 13, 18); g.box(11, 1, 9, 13, 2, 15, 18);   // угли и поленья крестом
  for (let y = 2; y < 8; y++) { const w = (8 - y) * 0.55; for (let z = 9; z < 15; z++) for (let x = 9; x < 15; x++) if (Math.abs(x - 11.5) <= w && Math.abs(z - 11.5) <= w && hash(x, y, z) < 0.85) g.set(x, y, z, y > 5 || Math.abs(x - 11.5) + Math.abs(z - 11.5) < w ? 43 : 42); }   // пламя
  for (const [x0, z0, along] of [[4, 2, 1], [4, 20, 1], [1, 6, 0], [21, 6, 0]]) for (let k = 0; k < 10; k++) { const x = along ? x0 + k + 2 : x0, z = along ? z0 : z0 + k; g.box(x, 0, z, x + 2, 2, z + 2, k === 0 || k === 9 ? 17 : 18); }   // скамьи
  g.box(20, 0, 20, 21, 26, 21, 7); g.box(18, 26, 18, 23, 27, 23, 21);                                // шест, жаровня
  g.box(18, 27, 18, 23, 28, 23, (x, y, z) => (x === 18 || x === 22 || z === 18 || z === 22 ? 21 : 43)); g.box(19, 28, 19, 22, 30, 22, 42);
  return { W, H, D, grid: g, parts: [], lights: [[12, 5, 12, 2.2, "fire"], [20.5, 29, 20.5, 1.2, "fire"]] };
}

/* ---------- смоляная яма: 6 × 6 клеток (решено автором 02.12.2026: поджог даёт синий огонь, он жжёт тварей сильнее обычного).
   Каменный сруб с чёрной смолой, над ним — тренога с котлом, рядом бочки смолы и факел для поджога. ---------- */
export function tarPit() {
  const W = 24, H = 22, D = 24, g = new Grid(W, H, D);
  const stone = (x, y, z) => { const r = hash(x >> 1, y, z >> 1); return r < 0.4 ? 1 : r < 0.75 ? 2 : 3; };
  for (let z = 2; z < 22; z++) for (let x = 2; x < 22; x++) { const d = Math.max(Math.abs(x - 11.5), Math.abs(z - 11.5));
    if (d > 9.5) continue; if (d > 7.5) g.box(x, 0, z, x + 1, 3, z + 1, (xx, y) => (y === 2 ? 3 : stone(xx, y, z)));   // каменный борт
    else g.set(x, 0, z, hash(x >> 1, 9, z >> 1) < 0.15 ? 28 : 26); }                                                // смола
  for (const [x, z] of [[6, 6], [17, 6], [11, 17]]) for (let k = 0; k < 15; k++) { const t = k / 14, px = Math.round(x + (11.5 - x) * t), pz = Math.round(z + (11.5 - z) * t); g.set(px, 1 + k, pz, 7); }   // тренога
  g.box(10, 9, 10, 14, 13, 14, (x, y, z) => (y === 9 || x === 10 || x === 13 || z === 10 || z === 13 ? 21 : 26)); g.box(11, 13, 11, 13, 15, 13, 18);   // котёл и цепь
  for (const [x, z] of [[1, 20], [4, 21], [20, 1]]) for (let y = 0; y < 4; y++) for (let dz = 0; dz < 3; dz++) for (let dx = 0; dx < 3; dx++) if (!(dx !== 1 && dz !== 1 && (y === 0 || y === 3))) g.set(x + dx, y, z + dz, y === 1 ? 21 : 27);
  g.box(21, 0, 20, 22, 6, 21, 7); g.box(21, 6, 20, 22, 8, 21, 23);                                                  // факел
  return { W, H, D, grid: g, parts: [], lights: [[21.5, 7, 20.5, 0.8, "fire"]] };
}

/* ---------- склад: 12 × 12 клеток (решено автором 02.12.2026: поднимает предел запаса; разрушили — запас в нём пропал).
   Длинный амбар на каменном цоколе, широкие ворота, над ними — балка-таль с ящиком на канате; перед складом — ящики,
   бочки с железными обручами, брёвна и тёсаный камень: видно, что тут лежит добро. ---------- */
export function storehouse() {
  const W = 48, H = 34, D = 48, g = new Grid(W, H, D);
  const stone = (x, y, z) => { const r = hash(Math.floor((x + (y & 1) * 2) / 4), y >> 1, Math.floor((z + (y & 1) * 2) / 4)); return r < 0.4 ? 1 : r < 0.75 ? 2 : 3; };
  const X0 = 6, X1 = 42, Z0 = 8, Z1 = 28, EAVE = 14, RZ0 = Z0 - 3, RZ1 = Z1 + 3, half = (RZ1 - RZ0 - 1) / 2;
  g.box(X0 - 1, 0, Z0 - 1, X1 + 1, 3, Z1 + 1, stone);
  g.box(X0, 3, Z0, X1, EAVE, Z1, (x, y, z) => { const eX = x === X0 || x === X1 - 1, eZ = z === Z0 || z === Z1 - 1; if (!eX && !eZ) return 4;
    if ((eX && eZ) || (eZ && (x - X0) % 6 === 0) || (eX && (z - Z0) % 7 === 0) || y === 3 || y === EAVE - 1) return 7; return hash(eZ ? x : z, 0, 13) < 0.5 ? 9 : 10; });
  for (const z of [Z0, Z1 - 1]) { const d = Math.min(z - RZ0, RZ1 - 1 - z); g.box(X0, EAVE, z, X1, EAVE - 1 + d, z + 1, 7); }
  for (const x of [X0, X1 - 1]) for (let z = Z0; z < Z1; z++) { const d = Math.min(z - RZ0, RZ1 - 1 - z); for (let y = EAVE; y < EAVE - 1 + d; y++) g.set(x, y, z, hash(z, 0, 13) < 0.5 ? 9 : 10); }
  for (let z = RZ0; z < RZ1; z++) { const d = Math.min(z - RZ0, RZ1 - 1 - z), y = EAVE - 1 + d, top = d >= Math.floor(half);
    for (let x = X0 - 2; x < X1 + 2; x++) { const row = d >> 1, barge = x === X0 - 2 || x === X1 + 1;
      g.set(x, y, z, top || barge ? 14 : d === 0 ? 13 : hash(Math.floor((x + row * 2) / 3), row, 17) < 0.18 ? 13 : (row & 1 ? 11 : 12)); g.set(x, y + 1, z, top || barge ? 14 : (row & 1 ? 11 : 12)); } }
  // ворота, фонари, таль с ящиком
  g.box(18, 3, Z1 - 1, 30, 12, Z1, 25); g.box(23, 3, Z1 - 1, 25, 12, Z1, 7); for (const y of [5, 9]) g.box(18, y, Z1, 30, y + 1, Z1 + 1, 21);
  g.box(17, 12, Z1 - 1, 31, 13, Z1 + 1, 7);
  for (const x of [15, 32]) { g.box(x, 9, Z1, x + 1, 10, Z1 + 1, 21); g.box(x, 7, Z1, x + 1, 9, Z1 + 2, 23); }
  g.box(23, 21, Z1 - 1, 25, 23, Z1 + 5, 7); g.box(23, 15, Z1 + 3, 24, 21, Z1 + 4, 18);
  g.box(21, 11, Z1 + 2, 26, 15, Z1 + 6, (x, y, z) => (x === 21 || x === 25 || y === 11 || y === 14 ? 7 : (x & 1 ? 9 : 10)));
  // добро перед складом: ящики, бочки, брёвна, камень
  const crate = (x, y, z, s = 4) => g.box(x, y, z, x + s, y + s, z + s, (xx, yy, zz) => ((xx === x || xx === x + s - 1) && (yy === y || yy === y + s - 1)) || ((zz === z || zz === z + s - 1) && (yy === y || yy === y + s - 1)) ? 7 : ((xx + zz) & 1 ? 9 : 10));
  crate(4, 0, 32); crate(8, 0, 32); crate(5, 4, 33); crate(4, 0, 37);
  const barrel = (x, z) => { for (let y = 0; y < 5; y++) for (let dz = 0; dz < 3; dz++) for (let dx = 0; dx < 3; dx++) if (!(dx !== 1 && dz !== 1 && (y === 0 || y === 4))) g.set(x + dx, y, z + dz, y === 1 || y === 3 ? 21 : 8); };
  barrel(34, 32); barrel(38, 32); barrel(36, 36); barrel(41, 36);
  for (const [x, y] of [[12, 0], [15, 0], [13, 2]]) g.box(x, y, 40, x + 2, y + 2, 46, (xx, yy, zz) => (zz === 45 ? 17 : 15));
  g.box(26, 0, 38, 30, 3, 42, (x, y) => (y === 2 ? 30 : 31)); g.box(31, 0, 39, 34, 2, 42, 31);
  return { W, H, D, grid: g, parts: [], lights: [[15.5, 8, Z1 + 1.5, 1], [32.5, 8, Z1 + 1.5, 1]] };
}

/* ---------- аванпост: 8 × 8 клеток = 32 × 32 кубика (решено автором 02.12.2026: «аванпост нужен» — расширяет зону стройки).
   Частокол квадратом с воротами и факелами, внутри — каменная башенка с дощатой площадкой, лиловым шатром и красным флагом
   (цвет стражи), окна светятся. ---------- */
export function outpost() {
  const W = 32, H = 56, D = 32, g = new Grid(W, H, D);
  const stone = (x, y, z) => { const r = hash(Math.floor((x + (y & 1) * 2) / 3), y >> 1, Math.floor((z + (y & 1) * 2) / 3)); return r < 0.4 ? 1 : r < 0.75 ? 2 : 3; };
  g.box(2, 0, 2, 30, 1, 30, (x, y, z) => (hash(x >> 1, 3, z >> 1) < 0.5 ? 36 : 37));                 // утоптанная земля
  // частокол квадратом: брёвна с заточкой, обвязка; ворота спереди, по сторонам — факелы
  for (let z = 2; z < 30; z++) for (let x = 2; x < 30; x++) { const edge = x === 2 || x === 29 || z === 2 || z === 29; if (!edge) continue;
    if (z === 29 && x >= 13 && x < 19) continue; const hgt = 9 + Math.floor(hash(x, 5, z) * 3);
    g.box(x, 1, z, x + 1, hgt, z + 1, (xx, y) => (y === hgt - 1 ? 17 : y === 6 ? 7 : hash(x, 6, z) < 0.5 ? 8 : 18)); }
  for (const x of [12, 19]) { g.box(x, 1, 29, x + 1, 13, 30, 7); g.set(x, 13, 29, 21); g.box(x, 14, 29, x + 1, 16, 30, 23); }
  g.box(12, 11, 29, 20, 12, 30, 7);                                                                   // перекладина ворот
  // башенка: камень, пояс, окна; площадка шире; шатёр; флаг
  g.box(11, 1, 9, 21, 30, 19, (x, y, z) => (x === 11 || x === 20 || z === 9 || z === 18 ? ((x === 11 || x === 20) && (z === 9 || z === 18) ? ((y >> 1) & 1 ? 3 : 2) : stone(x, y, z)) : 4));
  g.box(10, 16, 8, 22, 17, 20, (x, y, z) => (x === 10 || x === 21 || z === 8 || z === 19 ? 4 : undefined));
  for (const y of [10, 21]) { g.box(15, y, 18, 17, y + 3, 19, 22); g.box(11, y, 13, 12, y + 3, 15, 22); g.box(20, y, 13, 21, y + 3, 15, 22); }
  g.box(14, 1, 18, 18, 7, 19, 25);                                                                    // дверь
  g.box(9, 30, 7, 23, 32, 21, (x, y, z) => (y === 31 ? ((x >> 1) & 1 ? 9 : 10) : 7));               // площадка
  for (let k = 0; k < 7; k++) g.box(9 + k, 32 + k, 7 + k, 23 - k, 33 + k, 21 - k, (x, y, z) => { const e = x === 9 + k || x === 22 - k || z === 7 + k || z === 20 - k; return e ? (k === 0 ? 13 : ((x + z + k) & 1 ? 11 : 12)) : undefined; });
  g.box(16, 39, 14, 17, 54, 15, 21);
  for (let x = 17; x < 24; x++) for (let y = 48; y < 53; y++) if (!(x >= 22 && y === 50)) g.set(x, y, 14, (x + y) & 1 ? 40 : 41);
  return { W, H, D, grid: g, parts: [], lights: [[12.5, 15, 29.5, 1, "fire"], [19.5, 15, 29.5, 1, "fire"], [16, 11.5, 18.5, 0.7], [16, 22.5, 18.5, 0.7]] };
}

/* ---------- главный замок (крепость): 17 × 17 клеток = 68 × 68 кубиков, площадка на высоте 16 клеток — там стоят маги (KEEP.h).
   Тяжёлая башня-донжон с откосом у основания, два пояса, зубчатый парапет, сзади — две угловые башни с шатрами и флагом,
   спереди — круглые бастионы с факелами, ворота с аркой и лестницей, красные знамёна по сторонам ворот, окна светятся.
   Места магов (±5 клеток от середины) на площадке свободны. ---------- */
export function castle() {
  const W = 68, H = 100, D = 68, g = new Grid(W, H, D), TOP = 64;
  const stone = (x, y, z) => { const r = hash(Math.floor((x + (y & 1) * 2) / 4), y >> 1, Math.floor((z + (y & 1) * 2) / 4)); return r < 0.4 ? 1 : r < 0.75 ? 2 : 3; };
  // откос у основания: ступенями внутрь до стены
  for (let y = 0; y < 8; y++) { const k = y >> 1; g.box(k, y, k, W - k, y + 1, D - k, (x, yy, z) => (x === k || x === W - 1 - k || z === k || z === D - 1 - k ? (yy === 7 ? 3 : stone(x, yy, z)) : 4)); }   // внутри — сплошное: нет невидимых граней
  // стены донжона [4, 64) до площадки; угловая кладка светлее через ряд
  g.box(4, 8, 4, 64, TOP - 2, 64, (x, y, z) => { const eX = x === 4 || x === 63, eZ = z === 4 || z === 63; if (!(x <= 5 || x >= 62 || z <= 5 || z >= 62)) return 4;
    if ((x <= 6 || x >= 61) && (z <= 6 || z >= 61) && (eX || eZ)) return (y >> 1) & 1 ? 3 : 2; return stone(x, y, z); });
  for (const y of [32, TOP - 4]) g.box(3, y, 3, 65, y + 1, 65, (x, yy, z) => (x === 3 || x === 64 || z === 3 || z === 64 ? 4 : undefined));   // пояса
  // площадка: плиты, парапет с зубцами по краю
  g.box(4, TOP - 2, 4, 64, TOP, 64, (x, y, z) => (y === TOP - 1 ? (hash(x >> 2, 9, z >> 2) < 0.15 ? 3 : hash(x >> 2, 8, z >> 2) < 0.3 ? 1 : 2) : stone(x, y, z))   /* плиты — вразнобой, не шахматкой */);
  g.box(3, TOP, 3, 65, TOP + 6, 65, (x, y, z) => { const e = x === 3 || x === 64 || z === 3 || z === 64; if (!e) return undefined; const t = x === 3 || x === 64 ? z : x;
    return y >= TOP + 3 && ((t >> 1) % 3 === 1) ? undefined : stone(x, y, z); });
  for (let k = 5; k < 64; k += 4) for (const [x, z] of [[k, 2], [k, 65], [2, k], [65, k]]) g.box(x, TOP - 3, z, x + 1, TOP, z + 1, 7);   // кронштейны
  // задние угловые башни с шатрами и флагом
  const tower = (x0, z0) => { g.box(x0, TOP - 2, z0, x0 + 14, TOP + 16, z0 + 14, (x, y, z) => (x === x0 || x === x0 + 13 || z === z0 || z === z0 + 13 || y < TOP ? ((x === x0 || x === x0 + 13) && (z === z0 || z === z0 + 13) ? ((y >> 1) & 1 ? 3 : 2) : stone(x, y, z)) : 4));
    g.box(x0 + 6, TOP + 6, z0 + 13, x0 + 8, TOP + 10, z0 + 14, 22);
    for (let k = 0; k < 9; k++) g.box(x0 - 1 + k, TOP + 16 + k, z0 - 1 + k, x0 + 15 - k, TOP + 17 + k, z0 + 15 - k, (x, y, z) => { const e = x === x0 - 1 + k || x === x0 + 14 - k || z === z0 - 1 + k || z === z0 + 14 - k;
      return e ? (k === 0 ? 13 : ((x + z + k) & 1 ? 11 : 12)) : undefined; });
    return [x0 + 7, z0 + 7]; };
  const tl = tower(0, 0); tower(54, 0);
  g.box(tl[0], TOP + 25, tl[1], tl[0] + 1, TOP + 34, tl[1] + 1, 21);
  for (let x = tl[0] + 1; x < tl[0] + 9; x++) for (let y = TOP + 29; y < TOP + 34; y++) if (!(x >= tl[0] + 7 && y === TOP + 31)) g.set(x, y, tl[1], (x + y) & 1 ? 40 : 41);
  // передние бастионы — круглые, в уровень парапета, с факелами
  for (const [cx, cz] of [[7, 61], [61, 61]]) { for (let z = cz - 7; z <= cz + 7; z++) for (let x = cx - 7; x <= cx + 7; x++) { const r = Math.hypot(x - cx, z - cz); if (r > 7.2 || x < 0 || z < 0 || x >= W || z >= D) continue;
      g.box(x, 0, z, x + 1, TOP + 2, z + 1, (xx, y) => (y === TOP + 1 && (r <= 5.8 || ((Math.atan2(z - cz, x - cx) * 4 / Math.PI + 8) | 0) % 2) ? undefined : y === TOP ? (r > 5.8 ? stone(xx, y, z) : 3) : r > 5.8 ? stone(xx, y, z) : 4)); }
    g.box(cx, TOP + 2, cz, cx + 1, TOP + 5, cz + 1, 7); g.box(cx, TOP + 5, cz, cx + 1, TOP + 7, cz + 1, 23); }
  // ворота: арка, створки с полосами, лестница вниз
  g.box(26, 8, 62, 42, 30, 64, 25); g.box(33, 8, 62, 35, 30, 64, 7); for (const y of [14, 22]) g.box(26, y, 64, 42, y + 1, 65, 21);
  for (let x = 24; x < 44; x++) { const dx = Math.abs(x - 33.5), top = 30 + Math.max(0, 3 - Math.floor(dx * dx / 30)); g.box(x, x < 26 || x >= 42 ? 8 : top, 63, x + 1, top + 2, 65, 3); }
  for (let k = 0; k < 8; k++) g.box(24, 0, 64 + (k >> 1), 44, 8 - k, 65 + (k >> 1), k & 1 ? 2 : 3);
  for (const x of [22, 45]) { g.box(x, 18, 64, x + 1, 20, 65, 21); g.box(x, 16, 64, x + 1, 18, 66, 23); }   // фонари у ворот
  // знамёна по сторонам ворот
  for (const x0 of [14, 50]) { for (let x = x0; x < x0 + 4; x++) for (let y = 36; y < 58; y++) { const tail = y < 38 && (x === x0 + 1 || x === x0 + 2); if (!tail) g.set(x, y, 64, (y >> 1) & 1 ? 40 : 41); }
    g.box(x0 - 1, 58, 64, x0 + 5, 59, 65, 7); }
  // окна: два ряда на каждой стороне
  for (const y of [38, 50]) for (const k of [20, 30, 38, 46]) { if (y === 38 && (k === 30 || k === 38)) continue;
    g.box(k, y, 63, k + 2, y + 5, 64, 22); g.box(k, y, 4, k + 2, y + 5, 5, 22); g.box(4, y, k, 5, y + 5, k + 2, 22); g.box(63, y, k, 64, y + 5, k + 2, 22); }
  const lights = [[7.5, TOP + 6, 61.5, 1.3, "fire"], [61.5, TOP + 6, 61.5, 1.3, "fire"], [22.5, 17, 65.5, 1], [45.5, 17, 65.5, 1]];
  for (const y of [40, 52]) for (const k of [21, 47]) lights.push([k, y, 64.5, 0.8]);
  return { W, H, D, grid: g, parts: [], lights };
}

/* ---------- состояние: снесённые клетки, побитые, сожжённая ---------- */
/* dead(ci, cj) — клетка снесена: остаётся низ цоколя и щепа; shade(ci, cj) — 0..3, чем больше, тем темнее (побита);
   burnt — сгорела: крыша и доски почти ушли, брус — уголь, камень — в саже. Ключ кубика = номер палитры + SH × тень. */
export function stateGrid(m, { dead = () => false, shade = () => 0, burnt = false } = {}) {
  const s = m.grid, g = new Grid(s.W, s.H, s.D);
  for (let y = 0; y < s.H; y++) for (let z = 0; z < s.D; z++) for (let x = 0; x < s.W; x++) {
    let c = s.get(x, y, z); const ci = (x / PER) | 0, cj = (z / PER) | 0;
    if (dead(ci, cj)) { if (y < 2 && c && STONE.has(c)) g.set(x, y, z, c + 2 * SH);
      else if (y === 0 && hash(x >> 1, 4, z >> 1) < 0.22) g.set(x, y, z, (hash(x, 1, z) < 0.5 ? 9 : 15) + 2 * SH);
      continue; }
    if (!c) continue;
    if (burnt) { const r = hash(x >> 1, y >> 1, z >> 1), e = hash(x, y, z);   // выгорает кусками по 2 кубика, а не пылью
      if (ROOF.has(c)) { if (c !== 14 || r < 0.6) continue; c = 27; }                       // крыша ушла, от конька — обрывки
      else if (c === 9 || c === 10 || c === 24 || c === 15 || c === 16 || c === 17 || c === 18) { if (r < 0.75 || y > 3) continue; c = e < 0.12 ? 29 : 28; }
      else if (WOOD.has(c)) { if (y > 8 && r < 0.3) continue; c = e < 0.05 ? 29 : 27; }    // каркас стоит углём, верх местами обломан
      else if (GLOW.has(c)) continue;
      else if (PLASTER.has(c)) { if (r < 0.8 || y > 9) continue; c = 26; }
      else if (STONE.has(c)) { g.set(x, y, z, c + 3 * SH); continue; }
      else if (CROP.has(c)) { if (r < 0.7) continue; c = 28; } }
    g.set(x, y, z, c + SH * shade(ci, cj)); }
  return g;
}
/* Осыпание замка (02.12.2026): у крепости одна прочность на всех, поэтому не клетки, а уровни 0–4 (каждые 20 % потерянной
   прочности). Куски по 4 кубика выбиты по шуму: зубцы и парапет — первыми, стены — снаружи, реже; шатры и флаг — тоже;
   на стенах копоть, чем ниже прочность, тем темнее; на откосе у основания — осыпь. top — высота площадки в кубиках. */
export function ruinGrid(m, level, top) {
  const s = m.grid, g = new Grid(s.W, s.H, s.D), SHL = [0, 0, 1, 1, 2][level] | 0;
  for (let y = 0; y < s.H; y++) for (let z = 0; z < s.D; z++) for (let x = 0; x < s.W; x++) { let c = s.get(x, y, z); if (!c) continue;
    if (level) { const ch = hash(x >> 2, y >> 2, z >> 2), outer = x < 7 || z < 7 || x >= s.W - 7 || z >= s.D - 7;
      const p = y >= top + 14 ? 0.12 * level : y >= top - 2 ? (outer ? 0.16 * level : 0) : y >= 8 && outer ? 0.045 * level : 0;
      if (ch < p && !(y < top && !outer)) continue;
      if (STONE.has(c) && outer && y < top && hash(x >> 2, (y >> 2) + 50, z >> 2) < 0.03 * level) c = 4;     // копоть — пятнами по стенам, не крапом
      if (CROP.has(c) && hash(x, y + 70, z) < 0.18 * level) continue; }                                         // знамёна рвутся
    g.set(x, y, z, c + SH * SHL); }
  if (level) for (let z = 0; z < s.D; z++) for (let x = 0; x < s.W; x++) { const e = Math.min(x, z, s.W - 1 - x, s.D - 1 - z); if (e > 3) continue;   // осыпь на откосе
    if (hash(x >> 1, 90, z >> 1) < 0.07 * level) { let y = 0; while (y < s.H && g.get(x, y, z)) y++; g.set(x, y, z, (hash(x, 91, z) < 0.5 ? 2 : 3) + SH * SHL); } }
  return g;
}
export function partGrid(p, { burnt = false } = {}) {
  if (!burnt) return p.grid; const s = p.grid, g = new Grid(s.W, s.H, s.D);
  for (let i = 0; i < s.v.length; i++) { const c = s.v[i]; if (c) g.v[i] = WOOD.has(c) ? 27 : c === 19 || c === 20 ? 28 : c; } return g;
}

/* ---------- меш: склейка граней с затенением в углах ---------- */
const s2l = v => { v /= 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
const LIN = PAL.map(c => c && c.map(s2l));
const SHADE = [1, 0.78, 0.6, 0.45], AO = [0.42, 0.62, 0.81, 1];
const colorOf0 = key => colorOf(key);
export function colorOf(key) { const p = key % SH, sh = (key / SH) | 0, c = LIN[p]; const k = SHADE[sh]; return [c[0] * k, c[1] * k, c[2] * k]; }

/* origin — сдвиг в кубиках (для частей — их ось), итог в метрах. lit — освещаемые грани, glow — светящиеся (без затенения). */
/* P — своя палитра (Академия, vox-academy.js): { col: key → [r, g, b] линейные, glow: Set номеров }; без неё — палитра заставы. */
export function meshGrid(g, origin = [0, 0, 0], P = null) {
  const GLOW = P ? P.glow : GLOW0, colorOf = P ? P.col : colorOf0;
  const out = { lit: { pos: [], nor: [], col: [], idx: [] }, glow: { pos: [], nor: [], col: [], idx: [] } };
  const dims = [g.W, g.H, g.D], solid = (p) => g.get(p[0], p[1], p[2]) !== 0;
  for (let d = 0; d < 3; d++) { const u = (d + 1) % 3, v = (d + 2) % 3, U = dims[u], V = dims[v];
    const mask = new Int32Array(U * V), p = [0, 0, 0], q = [0, 0, 0];
    for (const s of [1, -1]) for (let x = 0; x < dims[d]; x++) {
      mask.fill(0);
      for (let j = 0; j < V; j++) for (let i = 0; i < U; i++) {
        p[d] = x; p[u] = i; p[v] = j; const a = g.get(p[0], p[1], p[2]); if (!a) continue;
        q[0] = p[0]; q[1] = p[1]; q[2] = p[2]; q[d] += s; if (solid(q)) continue;
        const pal = a % SH, glow = GLOW.has(pal);
        let ao = 0;
        if (!glow) for (let k = 0; k < 4; k++) { const du = (k === 1 || k === 2) ? 1 : -1, dv = k >= 2 ? 1 : -1;
          const t = [q[0], q[1], q[2]]; t[u] += du; const s1 = solid(t); t[u] -= du; t[v] += dv; const s2 = solid(t); t[u] += du; const cn = solid(t);
          ao |= (s1 && s2 ? 0 : 3 - (s1 + s2 + cn)) << (k * 2); }
        else ao = 255;
        mask[j * U + i] = ((a & 255) << 8 | ao) + 1; }
      for (let j = 0; j < V; j++) for (let i = 0; i < U; ) { const m = mask[j * U + i]; if (!m) { i++; continue; }
        let w = 1; while (i + w < U && mask[j * U + i + w] === m) w++;
        let h = 1; grow: while (j + h < V) { for (let k = 0; k < w; k++) if (mask[(j + h) * U + i + k] !== m) break grow; h++; }
        for (let jj = 0; jj < h; jj++) for (let k = 0; k < w; k++) mask[(j + jj) * U + i + k] = 0;
        const key = (m - 1) >> 8, ao = (m - 1) & 255, tgt = GLOW.has(key % SH) ? out.glow : out.lit, base = colorOf(key);
        const plane = x + (s > 0 ? 1 : 0), corner = (cu, cv) => { const c = [0, 0, 0]; c[d] = plane; c[u] = cu; c[v] = cv; return [(c[0] - origin[0]) * VS, (c[1] - origin[1]) * VS, (c[2] - origin[2]) * VS]; };
        const cs = [[i, j], [i + w, j], [i + w, j + h], [i, j + h]], aos = [0, 1, 2, 3].map(k => (ao >> (k * 2)) & 3);
        const n0 = tgt.pos.length / 3, nrm = [0, 0, 0]; nrm[d] = s;
        for (let k = 0; k < 4; k++) { tgt.pos.push(...corner(...cs[k])); tgt.nor.push(...nrm); const f = tgt === out.glow ? 1 : AO[aos[k]]; tgt.col.push(base[0] * f, base[1] * f, base[2] * f); }
        const flip = aos[0] + aos[2] < aos[1] + aos[3];
        const tri = flip ? [0, 1, 3, 1, 2, 3] : [0, 1, 2, 0, 2, 3];
        if (s < 0) for (let k = 0; k < 6; k += 3) { const t = tri[k + 1]; tri[k + 1] = tri[k + 2]; tri[k + 2] = t; }
        for (const t of tri) tgt.idx.push(n0 + t);
        i += w; } } }
  return out;
}

"use strict";
/* Основа: звук (SND), размер карты и крепости, мелкие помощники ($, fmt, clamp, шум fbm, цвета L3). */

const SND = initAudio({ base: "./audio/game/" });   // звук — с первого касания; ?music-off=1 / ?sfx-off=1 — выключить
const SA = {   // состояние звука для audioTick: укусы стен, бой у гарнизонов, час ночи, «все вышли», набат
   t: 0, biteW: 0, biteS: 0, fight: 0, hour: 0, allOut: false, low: false, reset() { this.hour = 0;
     this.allOut = false;
     this.low = false;
     this.fight = 0; } };
/* Дыра по размеру (решено автором 02.12.2026 как шаг 2): мелкой твари (0,2 м) хватит щели в одно бревно; загонной (0,44 м)
   нужен проход в три клетки — пока по сторонам щели стоят брёвна, она грызёт их. */

/* ===================== СЕТКА ===================== */
// Клетка = воксель = 0,2 м (CM клеток на метр). Поле 64 × 64 м, крепость — в середине.
/* Размер карты — ?карта=768 или 1024 в адресе: замер под «сезон» (решено автором 02.12.2026: одна большая карта надолго). */
// по умолчанию 1024 — и в демо (автор 05.12.2026: «пока 1024; как все шаги доделаем — посмотрим память и подумаем над оптимизацией»); было: демо — всегда 512
const MAPN = [512, 768, 1024].includes(+new URLSearchParams(location.search).get("карта")) ? +new URLSearchParams(location.search).get("карта") : 1024;
// ~102 × 102 м (было 64 × 64; решено автором 02.12.2026: «большие размеры, как в TAB»)
const GW = MAPN, GH = MAPN, CM = 5, NC = GW * GH, CX = MAPN / 2, CZ = MAPN / 2;
const KEEP = { r: 8, h: 16, hp: 5000, dps: 1, bigDps: 6, max: 40 };   // крепость 3,4 × 3,4 м; первый ряд грызёт её, как ворота «Натиска»
// CLEAR — что камера показывает утром; SAFE — вокруг крепости без скал и ям; PIT_D — глубина ямы
const CLEAR = 110, RING = 40, SAFE = RING + 24, PIT_D = 7;
const SIDE_V = { N: [0, -1], E: [1, 0], S: [0, 1], W: [-1, 0] }, SIDE_RU = { N: "севера", E: "востока", S: "юга", W: "запада" };
const $ = id => document.getElementById(id);
const fmt = v => Math.round(v).toLocaleString("ru-RU");
const fmt1 = v => v.toLocaleString("ru-RU", { maximumFractionDigits: 1 });
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
function hash(x, y, s) { let h = (x * 374761393 + y * 668265263 + s * 982451653) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
function vnoise(x, y, sc, s) { x /= sc;
  y /= sc;
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi, u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const a = hash(xi, yi, s), b = hash(xi + 1, yi, s), c = hash(xi, yi + 1, s), d = hash(xi + 1, yi + 1, s), top = a + (b - a) * u;
  return top + (c + (d - c) * u - top) * v; }
const fbm = (x, y, sc, s) => vnoise(x, y, sc, s) * 0.65 + vnoise(x, y, sc / 2.3, s + 9) * 0.35;
const rng = s => () => { s = (s + 0x6D2B79F5) | 0;
  let t = Math.imul(s ^ (s >>> 15), 1 | s);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const s2l = v => (v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
// цвет → линейный; день и ночь даёт свет (LIGHT), а не запечённый ночной тон
const L3 = (r, g, b) => [s2l(clamp(r, 0, 255)), s2l(clamp(g, 0, 255)), s2l(clamp(b, 0, 255))];
const hexL = hex => { const c = new THREE.Color(hex); return [c.r, c.g, c.b]; };

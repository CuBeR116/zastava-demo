/* Знаки-сигнатуры, v2: у каждой стихии свой почерк.
   Знак = рамка + 2–5 штрихов из словаря стихии (+ зеркало) + метки.
   Всё выбирает хэш ключа узла: один изменившийся параметр — совсем другой знак,
   но почерк стихии сохраняется. Возвращает SVG-разметку строкой (<g>…</g>).
   Координаты штрихов — в единицах знака: x ∈ [-1, 1], y ∈ [-1.4, 1.4]. */

const SALT = "ETER/PLANETARY-SCHEMA/VII/4096";

function hash64(str) {
  let h = 0xcbf29ce484222325n; const pr = 0x100000001b3n;
  for (let i = 0; i < str.length; i++) { h ^= BigInt(str.charCodeAt(i)); h = BigInt.asUintN(64, h * pr); }
  h ^= h >> 33n; h = BigInt.asUintN(64, h * 0xff51afd7ed558ccdn); h ^= h >> 33n;
  h = BigInt.asUintN(64, h * 0xc4ceb9fe1a85ec53n); h ^= h >> 33n;
  return BigInt.asUintN(64, h);
}
function rngFrom(h) {
  let a = (Number(h & 0xffffffffn) ^ Number(h >> 32n)) >>> 0;
  return () => { let t = a += 0x6D2B79F5; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}

/* Почерки: рамки, штрихи, метки, толщина, сколько штрихов, можно ли зеркалить. */
const HANDS = {
  earth: {
    weight: 1.25, cap: "butt", join: "miter", count: [2, 4], mirror: true, mark: "square",
    frames: ["M-1 -1.4H1V1.4H-1Z", "M-1 1.4V-1.4H1V1.4", "M-1.1 1.4H1.1", "M-1 -1.4H1M-1 1.4H1", ""],
    strokes: ["M-1 -1H1", "M-1 0H1", "M-1 1H1", "M-0.6 -0.5H0.6", "M-0.6 0.5H0.6", "M0 -1.4V1.4", "M-0.5 -1V1", "M0.5 -1V1",
      "M-1 -1V0H0", "M1 1V0H0", "M-1 1H-0.3V0H0.3V-1H1", "M-0.5 -0.5H0.5V0.5H-0.5Z", "M-1 0.5H-0.5V1.2", "M0.2 -1.2V-0.6H1", "M-0.8 -0.2H-0.2V0.6"],
    marks: [[-0.5, -0.75], [0.5, -0.75], [0, 0.25], [-0.5, 0.75], [0.5, 0.75], [0, -0.25]]
  },
  water: {
    weight: 1, cap: "round", join: "round", count: [2, 4], mirror: true, mark: "dot",
    frames: ["M0 -1.4C0.95 -0.2 0.95 1.3 0 1.3C-0.95 1.3 -0.95 -0.2 0 -1.4Z", "M-1.1 1.3Q-0.55 0.9 0 1.3Q0.55 1.7 1.1 1.3", "M-1 -1.2Q0 1.8 1 -1.2", "", ""],
    strokes: ["M-1 -0.8C-0.5 -1.3 0.5 -0.3 1 -0.8", "M-1 0C-0.5 -0.5 0.5 0.5 1 0", "M-1 0.8C-0.5 0.3 0.5 1.3 1 0.8", "M0 -1.3C0.9 -0.7 -0.9 0.7 0 1.3",
      "M-0.8 -1Q-1.2 0 -0.8 1", "M0.8 -1Q1.2 0 0.8 1", "M-0.6 0.2A0.6 0.6 0 0 0 0.6 0.2", "M-0.9 -0.3Q-0.45 -0.8 0 -0.3Q0.45 0.2 0.9 -0.3",
      "M0.3 -1.2Q-0.6 -0.4 0.2 0.3", "M-0.2 0.6Q0.6 1 0.1 1.3", "M-1 0.4Q0 1.2 1 0.4", "M-0.4 -0.4A0.4 0.4 0 1 0 0.4 -0.4"],
    marks: [[0, -0.5], [-0.45, 0.35], [0.45, 0.35], [0, 0.9], [-0.6, -0.9], [0.6, -0.9]]
  },
  air: {
    weight: 0.75, cap: "round", join: "round", count: [3, 5], mirror: true, mark: "ring",
    frames: ["", "", "M-1.1 1.3Q-0.8 -1 1.1 -1.3", "M0.8 -0.8A1 1 0 1 0 0.8 0.8"],
    strokes: ["M-1 1.2L1 -1.2", "M-1 -0.6H0.4Q1 -0.6 0.8 -1.1", "M-1 0.2H0.6Q1.1 0.2 0.9 0.7", "M-0.8 1H0.2",
      "M-0.2 -1.2Q0.6 -1.3 0.5 -0.6Q0.4 -0.1 -0.1 -0.3", "M0.7 0.6Q-0.2 0.4 0 1.1Q0.2 1.4 0.6 1.2", "M-1 -1.2L0.2 0",
      "M-0.6 -0.2H0.6M-0.3 0.15H0.9", "M1 -1Q0 -0.4 -0.6 0.4", "M-0.9 0.7Q0 0.2 0.9 0.9", "M-0.9 -1H-0.1"],
    marks: [[0.7, -0.3], [-0.6, 0.5], [0.2, 1.1], [-0.3, -0.8]]
  },
  fire: {
    weight: 1.05, cap: "butt", join: "miter", count: [2, 4], mirror: true, mark: "diamond",
    frames: ["M0 -1.4L1.1 1.3H-1.1Z", "M0 -1.4Q1 0 0.6 0.8Q0 1.6 -0.6 0.8Q-1 0 0 -1.4Z", "M-1.1 1.3H1.1", ""],
    strokes: ["M-0.6 1.2L-0.2 0.4L0.1 0.9L0.4 0L0.6 0.6", "M-0.7 0L0 -0.8L0.7 0", "M-0.5 0.6L0 -0.1L0.5 0.6", "M0 1.3Q-0.9 0.3 0 -1.3",
      "M0 1.3Q0.9 0.3 0 -1.3", "M-0.8 1.2L-0.55 0.2", "M0.8 1.2L0.55 0.2", "M-0.4 -0.6L0 -1.4L0.4 -0.6",
      "M-1 0.6L-0.5 -0.2L0 0.4L0.5 -0.2L1 0.6", "M0 0.2V1.3", "M-0.3 0.9Q0 0.4 0.3 0.9", "M-0.9 -0.6L-0.5 -1L-0.1 -0.6"],
    marks: [[0, 0.55], [-0.5, 0.95], [0.5, 0.95], [0, -0.4]]
  },
  ether: {
    weight: 0.95, cap: "round", join: "round", count: [2, 4], mirror: false, mark: "ring",
    frames: ["M-1.1 0A1.1 1.1 0 1 0 1.1 0A1.1 1.1 0 1 0 -1.1 0",
      "M-1.1 0A1.1 1.1 0 1 0 1.1 0A1.1 1.1 0 1 0 -1.1 0M-0.85 0A0.85 0.85 0 1 0 0.85 0A0.85 0.85 0 1 0 -0.85 0",
      "M0 -1.4L1.1 0L0 1.4L-1.1 0Z", ""],
    strokes: ["M-0.7 -0.7L0.7 0.7M0.7 -0.7L-0.7 0.7", "M0 -1.1V1.1", "M-1.1 0H1.1", "M-0.6 -0.6A0.85 0.85 0 0 1 0.6 -0.6",
      "M-0.6 0.6A0.85 0.85 0 0 0 0.6 0.6", "M-0.35 0A0.35 0.35 0 1 0 0.35 0A0.35 0.35 0 1 0 -0.35 0", "M0 -0.8L0.7 0.45H-0.7Z",
      "M0 -1.1V-0.6M0 0.6V1.1M-1.1 0H-0.6M0.6 0H1.1", "M-0.8 -0.4H0.8M-0.8 0.4H0.8", "M0 -0.4L0.4 0L0 0.4L-0.4 0Z"],
    marks: [[0, -0.75], [0, 0.75], [-0.75, 0], [0.75, 0]]
  },
  _: {
    weight: 0.85, cap: "round", join: "round", count: [2, 3], mirror: true, mark: "dot",
    frames: ["M-0.9 -1.3V1.3", "M-1 -1.3H1", ""],
    strokes: ["M-0.6 -0.8H0.6", "M-0.6 0H0.6", "M-0.6 0.8H0.6", "M0 -1.2V1.2", "M-0.6 -0.8L0.6 0.8", "M-0.6 0.8L0.6 -0.8",
      "M-0.6 -0.4Q0 -1 0.6 -0.4", "M-0.6 0.4Q0 1 0.6 0.4"],
    marks: [[0, -0.4], [0, 0.4], [-0.6, 1.1], [0.6, 1.1]]
  }
};

function markSVG(kind, x, y, r, col, w) {
  const X = x.toFixed(3), Y = y.toFixed(3), R = r.toFixed(3);
  if (kind === "square") return `<rect x="${(x - r).toFixed(3)}" y="${(y - r).toFixed(3)}" width="${(2 * r).toFixed(3)}" height="${(2 * r).toFixed(3)}" fill="${col}" stroke="none"/>`;
  if (kind === "diamond") return `<path d="M${X} ${(y - r * 1.3).toFixed(3)}L${(x + r).toFixed(3)} ${Y}L${X} ${(y + r * 1.3).toFixed(3)}L${(x - r).toFixed(3)} ${Y}Z" fill="${col}" stroke="none"/>`;
  if (kind === "ring") return `<circle cx="${X}" cy="${Y}" r="${R}" fill="none" stroke="${col}" stroke-width="${w}" vector-effect="non-scaling-stroke"/>`;
  return `<circle cx="${X}" cy="${Y}" r="${R}" fill="${col}" stroke="none"/>`;
}

/* glyph(ключ, размер в px, цвет, почерк) → <g>…</g>, центр в (0, 0). */
function glyph(key, size, col, hand) {
  const H = HANDS[hand] || HANDS._;
  const rnd = rngFrom(hash64(SALT + "|" + key));
  const pick = arr => arr[Math.floor(rnd() * arr.length)];
  const U = size * 0.3;
  const w = Math.max(1, size * 0.07) * H.weight, wThin = w * 0.72;

  const frame = pick(H.frames);
  const k = H.count[0] + Math.floor(rnd() * (H.count[1] - H.count[0] + 1));
  const idx = [...H.strokes.keys()];
  for (let i = idx.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [idx[i], idx[j]] = [idx[j], idx[i]]; }
  const strokes = idx.slice(0, k).map(i => H.strokes[i]);
  const flip = H.mirror && rnd() < 0.5;
  const nMarks = Math.floor(rnd() * 3);
  const marks = [...H.marks].sort(() => rnd() - 0.5).slice(0, nMarks);

  let o = `<g transform="scale(${(flip ? -U : U).toFixed(3)} ${U.toFixed(3)})" fill="none" stroke="${col}" stroke-linecap="${H.cap}" stroke-linejoin="${H.join}">`;
  if (frame) o += `<path d="${frame}" stroke-width="${wThin.toFixed(2)}" vector-effect="non-scaling-stroke" opacity="0.85"/>`;
  strokes.forEach(d => { o += `<path d="${d}" stroke-width="${w.toFixed(2)}" vector-effect="non-scaling-stroke"/>`; });
  marks.forEach(([x, y]) => { o += markSVG(H.mark, x, y, 0.13, col, wThin.toFixed(2)); });
  return o + "</g>";
}

/* Ключ узла для знака: пакет и параметр дают разные сигнатуры. */
// ступень порядка дописывается, только если она есть: старые знаки не меняются
function nodeKey(n) { return (n.pkg ? `PKG|${n.m}|${n.amt.L ?? ""}|${n.amt.kg ?? ""}|${n.T}|${n.form}|${n.act}|${n.v}` : `PAR|${n.kind}|${n.v ?? ""}|${n.amt?.L ?? n.L ?? ""}|${n.amt?.kg ?? n.kg ?? ""}|${n.pct ?? ""}`) + (n.ord ? `|O${n.ord}` : ""); }

export { SALT, hash64, glyph, nodeKey, HANDS };

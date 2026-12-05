/* Значок круга — по двум осям (автор 03.12.2026: «иконок для заклинаний надо много — ведь много комбинаций; если упорядочить,
   сгруппировать, можно что-то получить»). Круг в каноне — пакеты: вещество, форма, действие, температура, скорость
   (engine/magic.js, P). Значок = вещество главного пакета (с температурой) × форма; рисунков 8 × 6 = 48 — хватает на все
   148 кругов библиотеки и на любые круги игрока из конструктора. Поверх — кодом: след полёта и кольцо редкости.
   Рисунки — ./ui/spells/<вещество>_<форма>.webp (Codex, листами по веществу; нарезка — «Арты/Оборона — значки кругов …»). */
export const MATS = { fire: "огонь", water: "вода", ice: "лёд", steam: "пар", stone: "камень", lava: "лава", air: "воздух", life: "живое", ether: "эфир" };
export const FORMS = { native: "без формы", sphere: "шар", stream: "поток", sheet: "пласт", shell: "оболочка", spike: "шип" };
/* цвет вещества — свечение вокруг чеканки (у воды и пара отсвет в углублениях слабый — кодом его видно сразу) */
export const MAT_COL = { fire: "#ff8a3d", water: "#4a9bff", ice: "#a8ecff", steam: "#f4d6e4", stone: "#c9a25e", lava: "#ff3d1f", air: "#9fe0d6", life: "#74d862", ether: "#7fe6ff" };
export const TIER_COL = { common: "#6b6356", school: "#b0773a", rare: "#c8ccd2", archive: "#e8c45a", legend: "#b47ad6" };
/* nodes — узлы круга (engine/spells.js). Главный пакет — первый: в библиотеке он всегда то, что круг делает. */
export function spellArt(nodes) {
  const pk = (nodes || []).filter(n => n && n.pkg); const main = pk[0];
  if (!main) return null;
  const life = pk.some(n => n.ord != null);
  const mat = life ? "life" : main.m === "water" ? (main.T <= 0 ? "ice" : main.T >= 100 ? "steam" : "water")
    : main.m === "earth" ? (main.T >= 800 ? "lava" : "stone") : main.m === "fire" ? "fire" : main.m === "air" ? "air" : "ether";
  const f = pk.find(n => n.form && n.form !== "native");
  return { mat, form: f ? f.form : "native", moving: pk.some(n => (n.v || 0) > 0) };
}
/* Стиль — чеканка по бронзе с отсветом цвета вещества (автор 03.12.2026: «Б с цветом вещества»; пробы — в папке листов). */
export const artUrl = a => a ? `./ui/spells/${a.mat}_${a.form}.webp` : null;

/* Библиотека готовых кругов — доноры, из которых игрок собирает своё.
   Больше сотни кругов пяти уровней редкости. Редкость — не сила, а то, где круг найти:
   - обычный   — бытовые, их знает любой; приходят с занятий;
   - школьный  — то, чему учит Академия; занятия;
   - редкий    — старые книги; библиотека;
   - архивный  — чистые, без лишних узлов; архив (нужен этап «Пакеты»);
   - легендарный — круги уровня Хранителей; архив, редкая находка.
   Чем выше редкость, тем меньше в круге служебных узлов «по привычке» и тем он дороже.
   Пустых мест в круге не бывает (решение автора 06.10.2026): где узлов не хватало до 3/5/7 — служебный узел.
   Цена от этого не меняется — множитель 1,2ⁿ берётся по размеру круга, а служебный узел ничего не делает.
   Набор и названия — ПРЕДЛОЖЕНО, НЕ КАНОН: цены считает движок, тут только узлы. */
import { P, SERVICE as sv, LIFE, LIB } from "./magic.js";

export const TIERS = {
  common:  { name: "обычный",     where: "знают все — приходит с занятий" },
  school:  { name: "школьный",    where: "учат в Академии — занятия" },
  rare:    { name: "редкий",      where: "старые книги — библиотека" },
  archive: { name: "архивный",    where: "архив, нужен этап «Пакеты»" },
  legend:  { name: "легендарный", where: "архив, редкая находка" }
};
export const TIER_ORDER = ["common", "school", "rare", "archive", "legend"];

const mv = v => P("air", {}, 20, "native", "move", v);
const eth = () => P("ether", {}, 20, "native", "bind");
// живое: вода + земля, этер со ступенью порядка (3 — трава и мох, 4 — лоза и дерево)
const grass = () => LIFE(3), vine = () => LIFE(4);
const S = (name, tier, note, nodes) => ({ name, tier, note, nodes });
const LIB_TIER = { "Огненный шар": "school", "Водяной хлыст": "school", "Каменный шип": "school", "Горн": "school",
                   "Земляной вал": "school", "Иней": "common", "Порыв": "common", "Чай": "common" };

const MORE = [
  /* ---------- обычные: быт ---------- */
  S("Огниво", "common", "растопка", [P("fire", { L: 0.5 }, 600, "native", "create"), sv(), sv()]),
  S("Свеча", "common", "огонёк на ладони", [P("fire", { L: 0.2 }, 800, "native", "create"), eth(), sv()]),
  S("Факел", "common", "свет в дорогу", [P("fire", { L: 2 }, 900, "native", "create"), eth(), sv()]),
  S("Умывание", "common", "вода для лица", [P("water", { L: 2 }, 20, "native", "create"), sv(), sv()]),
  S("Тёплая вода", "common", "банный день", [P("water", { L: 3 }, 40, "native", "create"), sv(), sv()]),
  S("Котёл", "common", "кипяток для стирки", [P("water", { L: 1 }, 100, "native", "create"), sv(), sv()]),
  S("Погреб", "common", "лёд для продуктов", [P("water", { L: 0.5 }, -3, "native", "create"), sv(), sv()]),
  S("Сушилка", "common", "тёплый воздух", [P("air", { L: 200 }, 60, "native", "hold"), mv(3), sv()]),
  S("Веер", "common", "прохлада", [P("air", { L: 100 }, 20, "native", "hold"), mv(8), sv()]),
  S("Выбивалка", "common", "пыль из ковра", [P("air", { L: 300 }, 20, "native", "hold"), mv(15), sv(), sv(), sv()]),
  S("Рыхление", "common", "огородный", [P("earth", { kg: 20 }, 20, "native", "hold"), sv(), sv()]),
  S("Камешек", "common", "детская забава", [P("earth", { kg: 0.2 }, 20, "sphere", "create"), mv(10), eth(), sv(), sv()]),
  S("Брызги", "common", "шутка", [P("water", { L: 0.3 }, 20, "stream", "create"), mv(10), sv()]),
  S("Грелка", "common", "горячий камень в постель", [P("earth", { kg: 2 }, 60, "native", "hold"), sv(), sv()]),
  S("Полив", "common", "огородный", [P("water", { L: 10 }, 20, "native", "create"), mv(5), sv()]),
  S("Роса", "common", "туман над грядкой", [P("water", { L: 0.5 }, 20, "native", "create"), P("air", { L: 50 }, 20, "native", "hold"), sv()]),
  S("Жаровня", "common", "угли для мяса", [P("fire", { L: 3 }, 700, "native", "create"), P("earth", { kg: 1 }, 300, "native", "hold"), sv(), sv(), sv()]),
  S("Снежок", "common", "детская забава", [P("water", { L: 0.5 }, -2, "sphere", "create"), mv(12), eth(), sv(), sv()]),
  S("Пригоршня", "common", "вода в ладони", [P("water", { L: 0.2 }, 20, "native", "create"), eth(), sv()]),
  S("Парус", "common", "ветер для лодки", [P("air", { L: 2000 }, 20, "native", "hold"), mv(6), sv()]),
  S("Замес", "common", "глина для печника", [P("earth", { kg: 3 }, 20, "native", "hold"), P("water", { L: 1 }, 20, "native", "create"), sv(), sv(), sv()]),
  S("Травка", "common", "садовый: живое на час не держится, зато дёшево", [P("earth", { kg: 0.3 }, 20, "native", "hold"), P("water", { L: 0.2 }, 20, "native", "create"), grass()]),
  S("Росток", "common", "садовый: побег лозы", [P("earth", { kg: 0.2 }, 20, "stream", "hold"), P("water", { L: 0.1 }, 20, "native", "create"), vine(), sv(), sv()]),
  S("Лужа", "common", "шутка: мокрые ноги", [P("water", { L: 2 }, 20, "sheet", "create"), mv(4), sv()]),

  /* ---------- боевые на 3 узла: первое, что попадает в руки (ПРЕДЛОЖЕНО) ---------- */
  S("Камушек", "common", "боевой на 3 узла: камень в лоб", [P("earth", { kg: 0.3 }, 20, "sphere", "create"), mv(25), eth()]),
  S("Водяной шарик", "common", "боевой на 3 узла: мокро и обидно", [P("water", { L: 0.4 }, 20, "sphere", "create"), mv(25), eth()]),
  S("Искра", "common", "боевой на 3 узла: поджигает одежду", [P("fire", { L: 1 }, 800, "sphere", "create"), mv(20), eth()]),
  S("Комок грязи", "common", "на 3 узла: грязь под ноги", [P("earth", { kg: 0.6 }, 20, "native", "hold"), P("water", { L: 0.3 }, 20, "native", "create"), mv(8)]),
  S("Песок в глаза", "common", "на 3 узла: пыль в лицо — ослепляет", [P("earth", { kg: 0.2 }, 20, "native", "hold"), P("air", { L: 40 }, 20, "native", "hold"), mv(14)]),
  S("Щиток", "common", "защитный на 3 узла: тонкая земляная стенка", [P("earth", { kg: 15 }, 20, "sheet", "hold"), eth(), sv()]),
  S("Земляная игла", "school", "боевой на 3 узла: тяжёлое острие", [P("earth", { kg: 1 }, 20, "spike", "create"), mv(30), eth()]),
  S("Огненный дротик", "school", "боевой на 3 узла: огонь копьём", [P("fire", { L: 2 }, 1000, "spike", "create"), mv(28), eth()]),
  S("Ледяная крошка", "school", "боевой на 3 узла: осколки льда", [P("water", { L: 0.3 }, -6, "spike", "create"), mv(30), eth()]),
  S("Подсечка", "school", "на 3 узла: земля хватает за ноги", [P("earth", { kg: 2 }, 20, "stream", "hold"), mv(6), eth()]),
  S("Водяной щит", "school", "защитный на 3 узла: стена воды", [P("water", { L: 15 }, 20, "sheet", "create"), eth(), sv()]),

  /* ---------- школьные: Академия ---------- */
  S("Ледяная игла", "school", "боевой", [P("water", { L: 0.3 }, -8, "spike", "create"), mv(35), eth(), sv(), sv()]),
  S("Ледяной шар", "school", "боевой", [P("water", { L: 0.5 }, -6, "sphere", "create"), mv(22), eth(), sv(), sv()]),
  S("Огненная стрела", "school", "боевой", [P("fire", { L: 3 }, 1100, "stream", "create"), mv(30), eth(), sv(), sv()]),
  S("Водяная завеса", "school", "защитный: стена воды", [P("water", { L: 20 }, 20, "sheet", "create"), eth(), sv(), sv(), sv()]),
  S("Каменная стена", "school", "защитный", [P("earth", { kg: 30 }, 20, "sheet", "hold"), eth(), sv(), sv(), sv()]),
  S("Песчаный щит", "school", "защитный: быстрый", [P("earth", { kg: 10 }, 20, "sheet", "hold"), eth(), sv(), sv(), sv()]),
  S("Мёрзлый щит", "school", "защитный: мёрзлая земля — лёд коркой, земля телом", [P("earth", { kg: 10 }, -1, "sheet", "hold"), P("water", { L: 0.3 }, -1, "native", "create"), eth(), sv(), sv()]),
  S("Встречный ветер", "school", "защитный: сдувает пламя", [P("air", { L: 800 }, 20, "native", "hold"), mv(18), sv(), sv(), sv()]),
  S("Пращный камень", "school", "боевой", [P("earth", { kg: 1 }, 20, "sphere", "create"), mv(25), eth(), sv(), sv()]),
  S("Струя кипятка", "school", "боевой", [P("water", { L: 0.5 }, 100, "stream", "create"), mv(18), eth(), sv(), sv()]),
  S("Огненная волна", "school", "боевой, по площади", [P("fire", { L: 20 }, 800, "sheet", "create"), mv(10), eth(), sv(), sv()]),
  S("Грязевой ком", "school", "боевой", [P("earth", { kg: 2 }, 20, "sphere", "hold"), P("water", { L: 1 }, 20, "native", "create"), mv(15), eth(), sv()]),
  S("Пылевая завеса", "school", "слепит", [P("earth", { kg: 0.5 }, 20, "native", "hold"), P("air", { L: 300 }, 20, "native", "hold"), mv(8), sv(), sv()]),
  S("Клуб пара", "school", "боевой: душит и обжигает", [P("water", { L: 0.2 }, 110, "native", "create"), mv(10), eth()]),
  S("Земляной кулак", "school", "боевой: оглушает", [P("earth", { kg: 5 }, 20, "sphere", "hold"), mv(15), eth(), sv(), sv()]),
  S("Тушение", "school", "защитный: гасит огонь", [P("water", { L: 5 }, 20, "stream", "create"), mv(10), sv(), sv(), sv()]),
  S("Ледяной панцирь", "rare", "защитный", [P("water", { L: 2 }, -9, "shell", "create"), eth(), sv(), sv(), sv()]),
  S("Каменный панцирь", "school", "защитный", [P("earth", { kg: 20 }, 20, "shell", "hold"), eth(), sv(), sv(), sv()]),
  S("Морозный порыв", "school", "боевой: студит", [P("air", { L: 300 }, -50, "native", "hold"), mv(15), sv(), sv(), sv()]),
  S("Раскалённый камень", "school", "боевой", [P("earth", { kg: 0.5 }, 500, "sphere", "create"), mv(20), eth(), sv(), sv()]),
  S("Сосулька", "school", "боевой", [P("water", { L: 0.5 }, -4, "spike", "create"), mv(25), eth(), sv(), sv()]),
  S("Огненный вихрь", "school", "боевой, по площади", [P("fire", { L: 5 }, 900, "native", "create"), P("air", { L: 200 }, 20, "native", "hold"), mv(12), sv(), sv()]),
  S("Воздушный кулак", "school", "боевой: толчок", [P("air", { L: 100 }, 20, "sphere", "hold"), mv(30), eth(), sv(), sv()]),
  S("Земляные путы", "school", "сковывает: плеть земли хватает за ноги", [P("earth", { kg: 3 }, 20, "stream", "hold"), mv(8), eth(), sv(), sv()]),
  S("Лоза", "school", "живая: хватает за ноги", [P("earth", { kg: 2 }, 20, "stream", "hold"), P("water", { L: 1 }, 20, "native", "create"), mv(8), vine(), sv()]),
  S("Моховой ковёр", "school", "живое под ноги: мягко, но держит", [P("earth", { kg: 3 }, 20, "sheet", "hold"), P("water", { L: 2 }, 20, "native", "create"), mv(6), grass(), sv()]),
  S("Гололёд", "school", "лёд под ноги противнику", [P("water", { L: 1 }, -1, "sheet", "create"), mv(8), eth()]),
  S("Дымовая завеса", "school", "дым: слепит и душит", [P("earth", { kg: 0.3 }, 20, "native", "hold"), P("fire", { L: 3 }, 600, "native", "create"), P("air", { L: 300 }, 20, "native", "hold"), mv(6), sv()]),

  /* ---------- редкие: библиотека ---------- */
  S("Кипящий шар", "rare", "боевой", [P("water", { L: 2 }, 100, "sphere", "create"), mv(18), eth(), sv(), sv()]),
  S("Лавовый плевок", "rare", "боевой", [P("earth", { kg: 0.5 }, 1300, "sphere", "create"), mv(15), eth(), sv(), sv()]),
  S("Ледяное копьё", "rare", "боевой", [P("water", { L: 1 }, -7, "spike", "create"), mv(30), eth(), sv(), sv()]),
  S("Белое пламя", "rare", "боевой", [P("fire", { L: 5 }, 1600, "sphere", "create"), mv(15), eth(), sv(), sv()]),
  S("Стена огня", "rare", "боевой: медленно, по площади", [P("fire", { L: 30 }, 900, "sheet", "create"), mv(6), eth(), sv(), sv()]),
  S("Грязевая стена", "rare", "защитный", [P("earth", { kg: 20 }, 20, "sheet", "hold"), P("water", { L: 10 }, 20, "native", "create"), eth(), sv(), sv()]),
  S("Базальтовая плита", "rare", "защитный: тяжёлая плита, вдвое толще вала", [P("earth", { kg: 120 }, 20, "sheet", "hold"), eth(), sv(), sv(), sv()]),
  S("Ледяной вал", "rare", "защитный", [P("water", { L: 5 }, -2, "sheet", "create"), eth(), sv(), sv(), sv()]),
  S("Мёрзлая стена", "rare", "защитный: мёрзлая земля, ледяной барьер подешевле", [P("earth", { kg: 25 }, -2, "sheet", "hold"), P("water", { L: 1 }, -2, "native", "create"), eth(), sv(), sv()]),
  S("Удушливый пар", "rare", "боевой: душит", [P("water", { L: 0.5 }, 150, "native", "create"), mv(8), eth()]),
  S("Пыльный вихрь", "rare", "слепит", [P("earth", { kg: 2 }, 20, "native", "hold"), P("air", { L: 1000 }, 20, "native", "hold"), mv(15), sv(), sv()]),
  S("Кипящая грязь", "rare", "боевой", [P("earth", { kg: 3 }, 100, "sphere", "hold"), P("water", { L: 2 }, 100, "native", "create"), mv(12), eth(), sv()]),
  S("Мёрзлая глыба", "rare", "боевой: оглушает", [P("earth", { kg: 3 }, -5, "sphere", "hold"), P("water", { L: 1 }, -5, "native", "create"), mv(20), eth(), sv()]),
  S("Град", "rare", "боевой: быстрый", [P("water", { L: 0.2 }, -10, "sphere", "create"), mv(40), eth(), sv(), sv()]),
  S("Огненный поток", "rare", "боевой", [P("fire", { L: 10 }, 1000, "stream", "create"), mv(20), eth(), sv(), sv()]),
  S("Раскалённое копьё", "rare", "боевой", [P("earth", { kg: 1 }, 700, "spike", "create"), mv(25), eth(), sv(), sv()]),
  S("Ледяной ветер", "rare", "боевой: студит", [P("air", { L: 1000 }, -50, "native", "hold"), mv(15), sv(), sv(), sv()]),
  S("Жидкий воздух", "rare", "боевой: лютый холод", [P("air", { kg: 0.5 }, -200, "sphere", "create"), mv(15), eth(), sv(), sv()]),
  S("Тяжёлый порыв", "rare", "защитный: сдувает пламя", [P("air", { L: 3000 }, 20, "native", "hold"), mv(30), sv(), sv(), sv()]),
  S("Шип на излёте", "rare", "боевой: быстрый", [P("earth", { kg: 1 }, 20, "spike", "create"), mv(45), eth(), sv(), sv()]),
  S("Каменный град", "rare", "боевой: быстрый", [P("earth", { kg: 0.3 }, 20, "sphere", "create"), mv(45), eth(), sv(), sv()]),
  S("Водяной молот", "rare", "боевой: оглушает", [P("water", { L: 15 }, 20, "sphere", "create"), mv(15), eth(), sv(), sv()]),
  S("Огненный змей", "rare", "боевой: раскалённый воздух с пламенем — жжёт и душит", [P("fire", { L: 8 }, 1000, "stream", "create"), P("air", { L: 300 }, 400, "native", "hold"), mv(18), eth(), sv()]),
  S("Каменные плети", "rare", "сковывает и бьёт: плеть из камня", [P("earth", { kg: 6 }, 20, "stream", "hold"), mv(10), eth(), sv(), sv()]),
  S("Хватающие лозы", "rare", "живые: сковывают и бьют", [P("earth", { kg: 5 }, 20, "stream", "hold"), P("water", { L: 3 }, 20, "native", "create"), mv(10), vine(), sv()]),
  S("Терновник", "rare", "живой: шипы ранят", [P("earth", { kg: 1.5 }, 20, "spike", "hold"), P("water", { L: 1 }, 20, "native", "create"), mv(22), vine(), sv()]),
  S("Стена лоз", "rare", "защитный: живая стена, жар гасит паром", [P("earth", { kg: 25 }, 20, "sheet", "hold"), P("water", { L: 15 }, 20, "native", "create"), vine(), sv(), sv()]),
  S("Ледяные оковы", "rare", "сковывает и студит", [P("water", { L: 1 }, -3, "stream", "create"), mv(8), eth()]),
  S("Трясина", "rare", "грязь под ноги: вязнут", [P("earth", { kg: 10 }, 20, "sheet", "hold"), P("water", { L: 5 }, 20, "native", "create"), mv(6), eth(), sv()]),
  S("Вспышка", "rare", "слепит", [P("fire", { L: 1 }, 2000, "sphere", "create"), mv(30), eth()]),
  S("Едкий дым", "rare", "слепит и душит, по площади", [P("earth", { kg: 1 }, 20, "native", "hold"), P("fire", { L: 10 }, 700, "native", "create"), P("air", { L: 1000 }, 20, "native", "hold"), mv(10), sv()]),
  S("Каменный элементаль", "rare", "элементаль: тело из камня бьёт, пока держит этер", [P("earth", { kg: 20 }, 20, "shell", "hold"), mv(10), eth()]),
  S("Водяной элементаль", "rare", "элементаль: мочит и толкает", [P("water", { L: 30 }, 20, "shell", "create"), mv(10), eth()]),

  /* ---------- архивные: чистые круги ---------- */
  S("Лавовый поток", "archive", "боевой", [P("earth", { kg: 5 }, 1300, "stream", "create"), mv(12), eth()]),
  S("Морозная мгла", "archive", "боевой: студит и душит", [P("water", { L: 2 }, -5, "native", "create"), P("air", { L: 1500 }, -50, "native", "hold"), mv(20)]),
  S("Огненный смерч", "archive", "боевой, по площади: настоящий огненный вихрь", [P("fire", { L: 20 }, 1200, "native", "create"), P("air", { L: 2000 }, 500, "native", "hold"), mv(15)]),
  S("Каменная лавина", "archive", "боевой, по площади", [P("earth", { kg: 100 }, 20, "native", "hold"), mv(8), eth()]),
  S("Водяной вал", "archive", "боевой, по площади", [P("water", { L: 100 }, 20, "sheet", "create"), mv(10), eth()]),
  S("Крепость", "archive", "защитный: каменная скорлупа", [P("earth", { kg: 200 }, 20, "shell", "hold"), eth(), sv()]),
  S("Ледяной бастион", "archive", "защитный", [P("water", { L: 20 }, -1, "shell", "create"), eth(), sv()]),
  S("Ледяная твердь", "archive", "защитный: толща мёрзлой земли", [P("earth", { kg: 60 }, -3, "shell", "hold"), P("water", { L: 3 }, -3, "native", "create"), eth()]),
  S("Белая игла", "archive", "боевой: быстрый", [P("fire", { L: 2 }, 2500, "stream", "create"), mv(40), eth()]),
  S("Испарённый камень", "archive", "боевой: каменный пар", [P("earth", { kg: 0.2 }, 3500, "native", "create"), mv(10), eth()]),
  S("Кипящий вал", "archive", "боевой, по площади", [P("water", { L: 15 }, 100, "sheet", "create"), mv(8), eth()]),
  S("Пылевая буря", "archive", "слепит, по площади", [P("earth", { kg: 10 }, 20, "native", "hold"), P("air", { L: 5000 }, 20, "native", "hold"), mv(20)]),
  S("Тяжёлое копьё", "archive", "боевой", [P("earth", { kg: 6 }, 20, "spike", "create"), mv(30), eth()]),
  S("Обжигающий ветер", "archive", "боевой: жар", [P("air", { L: 2000 }, 500, "native", "hold"), mv(15), sv()]),
  S("Ледяной клинок", "archive", "боевой: быстрый", [P("water", { L: 1 }, -10, "spike", "create"), mv(45), eth()]),
  S("Магма", "archive", "боевой: медленно", [P("earth", { kg: 3 }, 1250, "sphere", "create"), mv(8), eth()]),
  S("Огненный дождь", "archive", "боевой, по площади", [P("fire", { L: 50 }, 900, "sheet", "create"), mv(12), eth()]),
  S("Встречный вал", "archive", "защитный: гасит жар", [P("water", { L: 40 }, 20, "sheet", "create"), mv(12), sv()]),
  S("Топь", "archive", "защитный: грязевая стена", [P("earth", { kg: 50 }, 20, "sheet", "hold"), P("water", { L: 30 }, 20, "native", "create"), eth()]),
  S("Огненный элементаль", "archive", "элементаль: поджигает", [P("fire", { L: 50 }, 900, "shell", "create"), mv(8), eth()]),
  S("Воздушный элементаль", "archive", "элементаль: быстрый, сдувает", [P("air", { L: 3000 }, 20, "shell", "hold"), mv(25), eth()]),
  S("Ледяной элементаль", "archive", "элементаль: студит и оглушает", [P("water", { L: 3 }, -4, "shell", "create"), mv(12), eth()]),
  S("Грязевой элементаль", "archive", "элементаль: мочит, вязнет", [P("earth", { kg: 20 }, 20, "shell", "hold"), P("water", { L: 10 }, 20, "native", "create"), mv(8), eth(), sv()]),
  S("Древесный элементаль", "archive", "элементаль: живое тело из лоз", [P("earth", { kg: 20 }, 20, "shell", "hold"), P("water", { L: 10 }, 20, "native", "create"), mv(8), vine(), sv()]),
  S("Живая изгородь", "archive", "защитный: толстая стена лоз", [P("earth", { kg: 80 }, 20, "sheet", "hold"), P("water", { L: 40 }, 20, "native", "create"), vine()]),
  S("Ледяное поле", "archive", "широкий лёд под ноги", [P("water", { L: 4 }, -6, "sheet", "create"), mv(6), eth()]),
  S("Каменная колючая плеть", "archive", "сковывает: тяжёлая каменная плеть", [P("earth", { kg: 10 }, 20, "stream", "hold"), mv(12), eth()]),

  /* ---------- лечебные: живая ткань при температуре тела (ПРЕДЛОЖЕНО) ---------- */
  S("Затянуть рану", "common", "лечебный: живая ткань врастает в царапины и порезы — только поверхностные раны",
    [P("water", { L: 0.1 }, 36, "native", "create"), P("earth", { kg: 0.1 }, 36, "native", "hold"), vine()]),
  S("Живая повязка", "school", "лечебный: закрывает рану плотнее — поверхностные раны",
    [P("water", { L: 0.15 }, 36, "native", "create"), P("earth", { kg: 0.15 }, 36, "native", "hold"), vine()]),
  S("Сращивание", "rare", "лечебный: сращивает раны средней тяжести",
    [P("water", { L: 0.25 }, 37, "native", "create"), P("earth", { kg: 0.25 }, 37, "native", "hold"), vine(), sv(), sv()]),
  S("Круг семи узлов", "archive", "лечебный: тяжёлые раны — только круг на семь узлов",
    [P("water", { L: 0.5 }, 37, "native", "create"), P("earth", { kg: 0.5 }, 37, "native", "hold"), vine(), sv(), sv(), sv(), sv()]),

  /* ---------- легендарные: уровень Хранителей ---------- */
  S("Смерч", "legend", "как у Хранителей", [P("air", { L: 80000 }, 20, "native", "hold"), mv(40), eth()]),
  S("Огненная буря", "legend", "по площади", [P("fire", { L: 3000 }, 1500, "native", "create"), P("air", { L: 30000 }, 20, "native", "hold"), mv(20)]),
  S("Лавина", "legend", "по площади", [P("earth", { kg: 5000 }, 20, "native", "hold"), mv(10), eth()]),
  S("Потоп", "legend", "по площади", [P("water", { L: 4000 }, 20, "sheet", "create"), mv(12), eth()]),
  S("Ледник", "legend", "защитный", [P("water", { L: 100 }, -10, "shell", "create"), eth(), sv()]),
  S("Скальный бастион", "legend", "защитный", [P("earth", { kg: 3000 }, 20, "shell", "hold"), eth(), sv()]),
  S("Солнечное копьё", "legend", "боевой: копьё жидкого камня", [P("earth", { kg: 20 }, 2500, "spike", "create"), mv(40), eth()]),
  S("Извержение", "legend", "по площади", [P("earth", { kg: 40 }, 1300, "native", "create"), mv(8), eth()]),
  S("Белая стужа", "legend", "лютый холод, по площади", [P("air", { kg: 10 }, -200, "sheet", "create"), mv(10), eth()]),
  S("Гейзер", "legend", "пар под давлением", [P("water", { L: 20 }, 200, "stream", "create"), mv(20), eth()]),
  S("Пробуждённая чаща", "legend", "лозы на всё поле", [P("earth", { kg: 500 }, 20, "sheet", "hold"), P("water", { L: 250 }, 20, "native", "create"), mv(5), vine(), sv()]),
  S("Лавовый элементаль", "legend", "элементаль: жидкий камень", [P("earth", { kg: 30 }, 1300, "shell", "create"), mv(8), eth()]),
  S("Дыхание вулкана", "legend", "дым и пепел на всё поле", [P("earth", { kg: 20 }, 20, "native", "hold"), P("fire", { L: 1500 }, 900, "native", "create"), P("air", { L: 40000 }, 20, "native", "hold"), mv(15), sv()])
];

export const SPELLS = [...LIB.map(c => ({ ...c, tier: LIB_TIER[c.name] || "common" })), ...MORE];
export const spell = name => SPELLS.find(c => c.name === name);
export const byTier = tier => SPELLS.filter(c => c.tier === tier);

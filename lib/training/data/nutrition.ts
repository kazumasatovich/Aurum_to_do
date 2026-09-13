export type MealId = 'breakfast' | 'snack' | 'lunch' | 'dinner'

export interface MealTime {
  id: MealId
  name: string
  hint: string
}

export interface FoodItem {
  id: string
  meal: MealId
  name: string
  /** Порция в граммах (или штуках/мл — см. unit). */
  amount: number
  unit: 'г' | 'мл' | 'шт'
  kcal: number
  protein: number
  fat: number
  carbs: number
  /** Персиковым в таблице отмечено добавленное к текущему рациону. */
  added?: boolean
}

export const MEALS: MealTime[] = [
  { id: 'breakfast', name: 'Завтрак', hint: 'Белок и медленные углеводы после сна' },
  { id: 'snack', name: 'Перекус', hint: 'Между завтраком и обедом' },
  { id: 'lunch', name: 'Обед', hint: 'Основной приём, за 1,5-2 часа до тренировки' },
  { id: 'dinner', name: 'Ужин', hint: 'Добираешь белок и калории' },
]

export const RATION: FoodItem[] = [
  { id: 'cottage', meal: 'breakfast', name: 'Творог 5%', amount: 100, unit: 'г', kcal: 121, protein: 16.7, fat: 5, carbs: 1.8 },
  { id: 'peanut', meal: 'breakfast', name: 'Арахисовая паста', amount: 40, unit: 'г', kcal: 238, protein: 9.6, fat: 20, carbs: 6.4 },
  { id: 'oats', meal: 'breakfast', name: 'Овсянка сухая', amount: 100, unit: 'г', kcal: 380, protein: 13, fat: 6.2, carbs: 60, added: true },
  { id: 'rye', meal: 'snack', name: 'Ржаной хлеб', amount: 40, unit: 'г', kcal: 68, protein: 2.6, fat: 0.5, carbs: 13.6 },
  { id: 'lard', meal: 'snack', name: 'Сало', amount: 20, unit: 'г', kcal: 159, protein: 0.5, fat: 17.4, carbs: 0 },
  { id: 'banana', meal: 'snack', name: 'Банан', amount: 120, unit: 'г', kcal: 107, protein: 0.9, fat: 0.2, carbs: 25 },
  { id: 'veggies', meal: 'lunch', name: 'Смесь 8 овощей', amount: 200, unit: 'г', kcal: 70, protein: 3.4, fat: 0.6, carbs: 12 },
  { id: 'chicken', meal: 'lunch', name: 'Куриная грудка', amount: 150, unit: 'г', kcal: 248, protein: 46.5, fat: 5.4, carbs: 0 },
  { id: 'rice', meal: 'lunch', name: 'Рис варёный', amount: 400, unit: 'г', kcal: 520, protein: 10.8, fat: 1.6, carbs: 112 },
  { id: 'eggs', meal: 'dinner', name: 'Яйца С0', amount: 5, unit: 'шт', kcal: 471, protein: 40, fat: 33, carbs: 2.3 },
  { id: 'milk', meal: 'dinner', name: 'Молоко 2,5%', amount: 300, unit: 'мл', kcal: 157, protein: 8.7, fat: 7.5, carbs: 14.1 },
  { id: 'pasta', meal: 'dinner', name: 'Макароны сухие', amount: 150, unit: 'г', kcal: 522, protein: 15.9, fat: 1.7, carbs: 105 },
]

export const RATION_NOTE =
  'Овсянка увеличена с 60 до 100 г, молоко уменьшено с 400 до 300 мл.'

/** Исходные данные из листа «Питание» — можно поменять в настройках. */
export const DEFAULT_BODY = {
  weightKg: 72.2,
  bodyFatPct: 14,
  heightCm: 172,
  activityFactor: 1.5,
  surplusPct: 12,
}

export interface EnergyBalance {
  leanMass: number
  bmr: number
  maintenance: number
  target: number
}

/** Кэтч-Макардл: точнее обычных формул, когда известен процент жира. */
export function energyBalance(
  weightKg: number,
  bodyFatPct: number,
  activityFactor: number,
  surplusPct: number,
): EnergyBalance {
  const leanMass = weightKg * (1 - bodyFatPct / 100)
  const bmr = 370 + 21.6 * leanMass
  const maintenance = bmr * activityFactor
  const target = maintenance * (1 + surplusPct / 100)
  return { leanMass, bmr, maintenance, target }
}

export interface Macros {
  kcal: number
  protein: number
  fat: number
  carbs: number
}

export function sumMacros(items: FoodItem[]): Macros {
  return items.reduce(
    (acc, f) => ({
      kcal: acc.kcal + f.kcal,
      protein: acc.protein + f.protein,
      fat: acc.fat + f.fat,
      carbs: acc.carbs + f.carbs,
    }),
    { kcal: 0, protein: 0, fat: 0, carbs: 0 },
  )
}

export const NUTRITION_RULES = [
  {
    title: 'Темп набора',
    text: '+0,2-0,35 кг в неделю. Быстрее — растёт в основном жир, а не мышца.',
  },
  {
    title: 'Как взвешиваться',
    text: 'Каждое утро натощак. Смотри на среднее за неделю, не на отдельный день: колебания воды до ±1,5 кг.',
  },
  {
    title: 'Вес стоит две недели',
    text: 'Добавь 150-200 ккал — проще всего 50 г риса или 30 г овсянки.',
  },
  {
    title: 'Растёт быстрее 0,5 кг',
    text: 'Убери 150 ккал. Скорее всего, набирается жир.',
  },
  {
    title: 'Белок',
    text: 'Раздели на четыре приёма по 35-45 г. Разовая доза важнее общей суммы для синтеза белка.',
  },
  {
    title: 'Вокруг тренировки',
    text: 'Банан и рис или овсянка за 1,5-2 часа до. После — обычный приём пищи, «анаболическое окно» это миф.',
  },
  {
    title: 'Клетчатка',
    text: '200 г овощей маловато при таком количестве углеводов. Добавь ещё 200 г овощей или салат к ужину — на калораж почти не влияет.',
  },
  {
    title: 'Вода',
    text: '2,5-3 литра в день. При приёме креатина обязательно.',
  },
  {
    title: 'Что не трогать',
    text: 'Набор продуктов хороший: творог, яйца, грудка, рис, макароны. Не усложняй, набирай калории объёмом привычной еды.',
  },
]

/** Целевой недельный прирост веса тела, кг. */
export const GAIN_RATE = { min: 0.2, max: 0.35 }

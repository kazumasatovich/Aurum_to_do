export type MuscleId =
  | 'chest'
  | 'back'
  | 'quads'
  | 'hams'
  | 'deltsSide'
  | 'deltsFront'
  | 'deltsRear'
  | 'biceps'
  | 'triceps'
  | 'calves'

export interface Muscle {
  id: MuscleId
  name: string
  short: string
  /** Целевой недельный объём прямых рабочих подходов (из листа «Объём по группам»). */
  min: number
  max: number
}

export const MUSCLES: Muscle[] = [
  { id: 'chest', name: 'Грудь', short: 'Грудь', min: 12, max: 20 },
  { id: 'back', name: 'Широчайшие и спина', short: 'Спина', min: 14, max: 22 },
  { id: 'quads', name: 'Квадрицепс', short: 'Квадры', min: 10, max: 18 },
  { id: 'hams', name: 'Бицепс бедра и ягодицы', short: 'Задняя', min: 8, max: 14 },
  { id: 'deltsSide', name: 'Средние дельты', short: 'Средние', min: 8, max: 16 },
  { id: 'deltsFront', name: 'Передние дельты', short: 'Передние', min: 0, max: 8 },
  { id: 'deltsRear', name: 'Задние дельты', short: 'Задние', min: 6, max: 12 },
  { id: 'biceps', name: 'Бицепс', short: 'Бицепс', min: 6, max: 12 },
  { id: 'triceps', name: 'Трицепс', short: 'Трицепс', min: 6, max: 12 },
  { id: 'calves', name: 'Икры', short: 'Икры', min: 4, max: 10 },
]

export const MUSCLE_BY_ID = Object.fromEntries(MUSCLES.map((m) => [m.id, m])) as Record<
  MuscleId,
  Muscle
>

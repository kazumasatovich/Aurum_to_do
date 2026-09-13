// Домен мезоцикла — перенесён из vibecode/massanabor (src/lib/training.ts) без изменений логики.
import type { Exercise, DayId } from './data/program'
import { DAY_ORDER, PROGRAM } from './data/program'
import { weekPlan, MESOCYCLE_WEEKS } from './data/mesocycle'
import type { MuscleId } from './data/muscles'
import type { TrainingSet as SetEntry, TrainingSession as Session, TrainingSettings as AppSettings } from '@/lib/db/types'
import { daysBetween, todayISO } from '@/lib/domain/dates'

/* ── План на неделю ────────────────────────────────────────── */

/** Сколько подходов делать на этой неделе: базовые + добавки, на разгрузке — половина. */
export function plannedSets(ex: Exercise, week: number): number {
  const wk = weekPlan(week)
  const withExtra = ex.order <= wk.extraSetsUpTo ? ex.sets + 1 : ex.sets
  const scaled = Math.floor(withExtra * wk.setMultiplier)
  return Math.max(1, scaled)
}

/** RIR этой недели для трека упражнения. */
export function plannedRir(ex: Exercise, week: number): number {
  const wk = weekPlan(week)
  return ex.rirTrack === 'base' ? wk.rirBase : wk.rirIso
}

/** Шаг прибавки веса: низ тела +5 кг, верх +2,5 кг. */
export function weightStep(ex: Exercise): number {
  return ex.lower ? 5 : 2.5
}

export function roundToStep(value: number, step: number): number {
  return Math.round(value / step) * step
}

/* ── Двойная прогрессия ────────────────────────────────────── */

export interface LastPerformance {
  date: string
  week: number
  weight: number | null
  reps: number[]
}

export interface WeightSuggestion {
  weight: number | null
  /** Короткое объяснение, откуда взялся вес. */
  reason: string
  /** true — на этой тренировке вес растёт. */
  bumped: boolean
  last: LastPerformance | null
}

/**
 * Двойная прогрессия из плана: сначала растут повторы внутри диапазона,
 * и только когда верх диапазона взят во всех подходах — растёт вес.
 */
export function suggestWeight(
  ex: Exercise,
  history: LastPerformance[],
  week: number,
  /** Свой стартовый вес из настроек — перекрывает значение из плана. */
  startOverride?: number | null,
): WeightSuggestion {
  const wk = weekPlan(week)
  // Разгрузочные тренировки не участвуют в прогрессии — иначе лёгкий вес станет рабочим.
  const meaningful = history.filter((h) => !weekPlan(h.week).isDeload && h.weight !== null)
  const last = meaningful[0] ?? null

  if (!last || last.weight === null) {
    const start = startOverride ?? ex.startWeight
    const custom = startOverride !== undefined && startOverride !== null
    return {
      weight: start,
      reason:
        start === null
          ? 'Подбери вес по ощущению под нужный RIR'
          : custom
            ? 'Твой стартовый вес'
            : 'Стартовый вес из плана',
      bumped: false,
      last: null,
    }
  }

  if (wk.isDeload) {
    return {
      weight: roundToStep(last.weight * 0.65, 2.5),
      reason: 'Разгрузка: 60-70% от рабочего веса',
      bumped: false,
      last,
    }
  }

  const target = plannedSets(ex, last.week)
  const topReached =
    last.reps.length >= target && last.reps.every((r) => r >= ex.repMax)

  if (topReached) {
    const step = weightStep(ex)
    return {
      weight: last.weight + step,
      reason: `Верх диапазона взят во всех подходах → +${fmtKg(step)} кг`,
      bumped: true,
      last,
    }
  }

  return {
    weight: last.weight,
    reason: `Прошлый раз ${last.reps.join('/')} — добавь по повтору`,
    bumped: false,
    last,
  }
}

function fmtKg(n: number): string {
  return Number.isInteger(n) ? String(n) : String(n).replace('.', ',')
}

/** Оценочный максимум по Эпли — контрольная точка без теста 1ПМ. */
export function epley(weight: number, reps: number): number {
  return weight * (1 + reps / 30)
}

/** Лучший оценочный 1ПМ среди подходов. */
export function bestE1RM(sets: { weight: number | null; reps: number | null }[]): number | null {
  let best: number | null = null
  for (const s of sets) {
    if (s.weight === null || s.reps === null || s.reps <= 0) continue
    const v = epley(s.weight, s.reps)
    if (best === null || v > best) best = v
  }
  return best
}

/** Тоннаж подхода: вес × повторы. Для подтягиваний вес добавочный, это осознанное упрощение. */
export function tonnage(sets: { weight: number | null; reps: number | null; done: 0 | 1 }[]): number {
  return sets.reduce(
    (acc, s) => (s.done && s.weight !== null && s.reps !== null ? acc + s.weight * s.reps : acc),
    0,
  )
}

/* ── Недельный объём по группам ────────────────────────────── */

const EXERCISE_INDEX = new Map(
  PROGRAM.flatMap((d) => d.exercises).map((e) => [e.id, e] as const),
)

/** Считает выполненные прямые рабочие подходы по мышечным группам. */
export function volumeByMuscle(sets: SetEntry[]): Record<MuscleId, number> {
  const acc = {} as Record<MuscleId, number>
  for (const s of sets) {
    if (!s.done) continue
    const ex = EXERCISE_INDEX.get(s.exerciseId)
    if (!ex) continue
    for (const m of ex.muscles) acc[m] = (acc[m] ?? 0) + 1
  }
  return acc
}

/** Плановый недельный объём: три дня A+B+C на заданной неделе. */
export function plannedVolumeByMuscle(week: number): Record<MuscleId, number> {
  const acc = {} as Record<MuscleId, number>
  for (const day of PROGRAM) {
    for (const ex of day.exercises) {
      const n = plannedSets(ex, week)
      for (const m of ex.muscles) acc[m] = (acc[m] ?? 0) + n
    }
  }
  return acc
}

export type VolumeStatus = 'low' | 'ok' | 'high'

export function volumeStatus(value: number, min: number, max: number): VolumeStatus {
  if (value < min) return 'low'
  if (value > max) return 'high'
  return 'ok'
}

/* ── Где мы в цикле ────────────────────────────────────────── */

/** План рассчитан на три тренировки в неделю: A → B → C. */
export const SESSIONS_PER_WEEK = 3

/**
 * Номер недели мезоцикла — по числу проведённых тренировок, а не по календарю.
 * Пропущенная неделя не должна перескакивать через объём, который ещё не выполнен:
 * недели в этом плане различаются количеством подходов, а не датами.
 */
export function currentWeek(settings: AppSettings, sessions: Session[]): number {
  const done = sessions.filter(
    (s) => s.finishedAt !== null && s.date >= settings.cycleStart,
  ).length
  return Math.min(Math.floor(done / SESSIONS_PER_WEEK) + 1, MESOCYCLE_WEEKS)
}

/** Сколько тренировок осталось до перехода на следующую неделю. */
export function sessionsToNextWeek(settings: AppSettings, sessions: Session[]): number {
  const done = sessions.filter(
    (s) => s.finishedAt !== null && s.date >= settings.cycleStart,
  ).length
  return SESSIONS_PER_WEEK - (done % SESSIONS_PER_WEEK)
}

/** Сколько дней осталось до конца мезоцикла. */
export function daysLeftInCycle(settings: AppSettings, iso: string = todayISO()): number {
  const diff = daysBetween(settings.cycleStart, iso)
  return Math.max(0, MESOCYCLE_WEEKS * 7 - diff)
}

/** Следующий день ротации после последней завершённой тренировки. */
export function nextDayId(finished: Session[]): DayId {
  const last = finished
    .filter((s) => s.finishedAt)
    .sort((a, b) => (b.finishedAt ?? 0) - (a.finishedAt ?? 0))[0]
  if (!last) return 'A'
  return DAY_ORDER[(DAY_ORDER.indexOf(last.day) + 1) % DAY_ORDER.length]
}

/** Ожидаемые даты тренировок на неделю вперёд по расписанию из настроек. */
export function upcomingDates(settings: AppSettings, from: Date, count: number): string[] {
  const out: string[] = []
  const cursor = new Date(from)
  let guard = 0
  while (out.length < count && guard < 90) {
    const wd = cursor.getDay() === 0 ? 7 : cursor.getDay()
    if (settings.trainingDays.includes(wd)) {
      const y = cursor.getFullYear()
      const m = String(cursor.getMonth() + 1).padStart(2, '0')
      const d = String(cursor.getDate()).padStart(2, '0')
      out.push(`${y}-${m}-${d}`)
    }
    cursor.setDate(cursor.getDate() + 1)
    guard++
  }
  return out
}

/** Суммарное число рабочих подходов в дне на заданной неделе. */
export function daySetCount(dayId: DayId, week: number): number {
  const day = PROGRAM.find((d) => d.id === dayId)
  if (!day) return 0
  return day.exercises.reduce((acc, ex) => acc + plannedSets(ex, week), 0)
}

/**
 * Первое упражнение пары в суперсете: после него отдыха нет,
 * сразу идёт парное движение, и только потом отдых.
 */
export function isFirstOfSuperset(ex: Exercise): boolean {
  return ex.supersetWith !== undefined && ex.supersetWith > ex.order
}

/** Отдых после подхода: у первого упражнения суперсета его нет. */
export function restAfterSet(ex: Exercise): number {
  return isFirstOfSuperset(ex) ? 0 : ex.restSec
}

/** Грубая оценка длительности тренировки: подходы × (отдых + ~40 сек работы). */
export function dayDurationMin(dayId: DayId, week: number): number {
  const day = PROGRAM.find((d) => d.id === dayId)
  if (!day) return 0
  let sec = 0
  for (const ex of day.exercises) {
    const n = plannedSets(ex, week)
    sec += n * (restAfterSet(ex) + 40)
  }
  return Math.round(sec / 60)
}

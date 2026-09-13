import type { TrainingSession as Session, TrainingSet as SetEntry } from '@/lib/db/types'
import type { LastPerformance } from './training'

/**
 * История по каждому упражнению из завершённых тренировок,
 * от самой свежей к старым — на этом строится двойная прогрессия.
 */
export function buildHistory(
  sessions: Session[],
  sets: SetEntry[],
): Map<string, LastPerformance[]> {
  const finished = sessions.filter((s) => s.finishedAt !== null)
  const byId = new Map(finished.map((s) => [s.id, s]))

  // exerciseId → sessionId → выполненные подходы
  const grouped = new Map<string, Map<number, SetEntry[]>>()
  for (const set of sets) {
    if (!set.done || !byId.has(set.sessionId)) continue
    let perExercise = grouped.get(set.exerciseId)
    if (!perExercise) {
      perExercise = new Map()
      grouped.set(set.exerciseId, perExercise)
    }
    const list = perExercise.get(set.sessionId)
    if (list) list.push(set)
    else perExercise.set(set.sessionId, [set])
  }

  const out = new Map<string, LastPerformance[]>()
  for (const [exerciseId, perSession] of grouped) {
    const entries: LastPerformance[] = []
    for (const [sessionId, list] of perSession) {
      const session = byId.get(sessionId)!
      const ordered = [...list].sort((a, b) => a.setIndex - b.setIndex)
      entries.push({
        date: session.date,
        week: session.week,
        weight: workingWeight(ordered),
        reps: ordered.map((s) => s.reps ?? 0),
      })
    }
    entries.sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0))
    out.set(exerciseId, entries)
  }
  return out
}

/**
 * Рабочий вес подхода — самый частый среди выполненных.
 * При равной частоте берём больший: разминочный лёгкий подход не должен
 * стать основанием для прогрессии.
 */
function workingWeight(sets: SetEntry[]): number | null {
  const counts = new Map<number, number>()
  for (const s of sets) {
    if (s.weight === null) continue
    counts.set(s.weight, (counts.get(s.weight) ?? 0) + 1)
  }
  if (counts.size === 0) return null
  let best: number | null = null
  let bestCount = 0
  for (const [weight, count] of counts) {
    if (count > bestCount || (count === bestCount && best !== null && weight > best)) {
      best = weight
      bestCount = count
    }
  }
  return best
}

/** Даты тренировок в виде множества — для календаря. */
export function trainedDates(sessions: Session[]): Set<string> {
  return new Set(sessions.filter((s) => s.finishedAt !== null).map((s) => s.date))
}

/** Скользящее среднее — сглаживает колебания воды в весе тела. */
export function movingAverage(values: number[], window: number): (number | null)[] {
  return values.map((_, i) => {
    const from = Math.max(0, i - window + 1)
    const slice = values.slice(from, i + 1)
    if (slice.length < Math.min(window, 2)) return null
    return slice.reduce((a, b) => a + b, 0) / slice.length
  })
}

/** Группировка ISO-дат по неделям мезоцикла относительно старта. */
export function weekIndexOf(cycleStart: string, iso: string): number {
  const a = new Date(cycleStart).getTime()
  const b = new Date(iso).getTime()
  return Math.floor((b - a) / (7 * 86_400_000)) + 1
}

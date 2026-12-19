import type { Lifter } from '../models/Lifter'
import type { Attempt } from '../models/Competition'

export interface ActiveRound {
  lift: 'squat' | 'bench' | 'deadlift'
  attempt: 'attempt1' | 'attempt2' | 'attempt3'
}

export function parseActiveRound(value: string): ActiveRound | undefined {
  const match = /^(squat|bench|deadlift)-(attempt[123])$/.exec(value)
  return match ? { lift: match[1] as ActiveRound['lift'], attempt: match[2] as ActiveRound['attempt'] } : undefined
}

function validWeight(attempt?: Attempt): number {
  return attempt?.weight != null && Number.isFinite(attempt.weight) && attempt.weight > 0 ? attempt.weight : Infinity
}

/** Stable fallback preserves existing order when old records have no entry time. */
export function compareActiveRound(a: Lifter, b: Lifter, round: ActiveRound): number {
  const status = Number(a.status !== 'active') - Number(b.status !== 'active')
  if (status) return status
  const left = a.allAttemptResults?.[round.lift]?.[round.attempt]
  const right = b.allAttemptResults?.[round.lift]?.[round.attempt]
  const weight = validWeight(left) - validWeight(right)
  if (weight && !Number.isNaN(weight)) return weight
  const time = (attempt?: Attempt) => {
    const value = attempt?.submittedAt ?? attempt?.enteredAt
    return value != null && Number.isFinite(value) && value > 0 ? value : Infinity
  }
  const order = time(left) - time(right)
  if (order && !Number.isNaN(order)) return order
  const entered = (left?.enteredAt ?? Infinity) - (right?.enteredAt ?? Infinity)
  return Number.isNaN(entered) ? 0 : entered
}

/** A weight change is a new submission; typing within one edit uses the same time. */
export function recordAttemptEntry(attempt: Attempt, weight: number | null, enteredAt: number): void {
  if (attempt.weight === weight) return
  attempt.weight = weight
  delete attempt.submittedAt
  if (weight !== null && Number.isFinite(weight) && weight > 0) attempt.enteredAt = enteredAt
  else delete attempt.enteredAt
}

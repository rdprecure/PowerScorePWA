import { describe, expect, it } from 'vitest'
import { compareActiveRound, parseActiveRound, recordAttemptEntry } from './activeRound'
import type { Lifter } from '../models/Lifter'
import type { Attempt } from '../models/Competition'

const round = { lift: 'squat', attempt: 'attempt2' } as const
function lifter(id: number, attempt: Partial<Attempt> = {}, status = 'active'): Lifter {
  return { id, status, allAttemptResults: { squat: { attempt2: { weight: null, status: 'unspecified', ...attempt } } } } as Lifter
}

describe('active round order', () => {
  it('sorts by selected attempt weight rather than lifter number or result', () => {
    const rows = [lifter(1, { weight: 300 }), lifter(2, { weight: 200, status: 'good' }), lifter(3, { weight: 250 })]
    expect(rows.sort((a, b) => compareActiveRound(a, b, round)).map(row => row.id)).toEqual([2, 3, 1])
  })
  it('uses clerk time when present and entry time as fallback', () => {
    const rows = [lifter(1, { weight: 200, enteredAt: 30 }), lifter(2, { weight: 200, submittedAt: 10, enteredAt: 40 }), lifter(3, { weight: 200, enteredAt: 20 })]
    expect(rows.sort((a, b) => compareActiveRound(a, b, round)).map(row => row.id)).toEqual([2, 3, 1])
  })
  it('keeps unknown ties stable and moves missing weights and noncompeting lifters down', () => {
    const rows = [lifter(1, { weight: 100 }, 'bombed'), lifter(2), lifter(8, { weight: 200 }), lifter(3, { weight: 200 }), lifter(4, { weight: 50 }, 'scratched'), lifter(5, { weight: 60 }, 'disqualified')]
    expect(rows.sort((a, b) => compareActiveRound(a, b, round)).map(row => row.id)).toEqual([8, 3, 2, 4, 5, 1])
  })
  it('validates round selection', () => {
    expect(parseActiveRound('bench-attempt3')).toEqual({ lift: 'bench', attempt: 'attempt3' })
    expect(parseActiveRound('squat-attempt4')).toBeUndefined()
    expect(parseActiveRound('')).toBeUndefined()
  })
  it('tracks changed submissions without resetting unchanged weights and clears timing on deletion', () => {
    const attempt: Attempt = { weight: 200, status: 'unspecified', submittedAt: 10, enteredAt: 20 }
    recordAttemptEntry(attempt, 200, 30)
    expect(attempt.submittedAt).toBe(10)
    recordAttemptEntry(attempt, 205, 40)
    expect(attempt.enteredAt).toBe(40)
    expect(attempt.submittedAt).toBeUndefined()
    recordAttemptEntry(attempt, 210, 40)
    expect(attempt.enteredAt).toBe(40)
    recordAttemptEntry(attempt, null, 50)
    expect(attempt.enteredAt).toBeUndefined()
  })
})

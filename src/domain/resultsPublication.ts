import type { ResultEntryMode } from '../models/Competition'
import type { CompetitionProgressLifter, CompetitionProgressLift, CompetitionProgressAttemptKey } from './competitionProgress'
import { isAttemptResultMissing, isBestLiftResultMissing } from './competitionMissingResults'

/** Full-division checks, independent of visible rows and the review toggle. */
export function getResultsPublicationIssues<T extends CompetitionProgressLifter>(
  lifters: readonly T[],
  divisionId: number,
  mode: ResultEntryMode,
): { lifter: T; lift: CompetitionProgressLift; attempt?: CompetitionProgressAttemptKey }[] {
  const issues: { lifter: T; lift: CompetitionProgressLift; attempt?: CompetitionProgressAttemptKey }[] = []
  const lifts = ['squat', 'bench', 'deadlift'] as const
  const attempts = ['attempt1', 'attempt2', 'attempt3'] as const
  for (const lifter of lifters) {
    if (lifter.divisionId !== divisionId || lifter.status !== 'active') continue
    for (const lift of lifts) {
      if (mode === 'all-attempts') {
        for (const attempt of attempts) {
          if (isAttemptResultMissing(lifter, lift, attempt, true)) issues.push({ lifter, lift, attempt })
        }
      } else if (isBestLiftResultMissing(lifter, lift, true)) {
        issues.push({ lifter, lift })
      }
    }
  }
  return issues
}

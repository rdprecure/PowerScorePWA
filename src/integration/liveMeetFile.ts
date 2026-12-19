import { getTeamDeductionTotal, supportsTeamDeductions, type DivisionTeamDeductions } from '../domain/teamDeductions'
import type { MeetState } from '../models/MeetState'
import { getResultsPublicationIssues } from '../domain/resultsPublication'
import { getDivisionRules } from '../rules/divisionRules'
import { getBestLift } from '../scoring/bestLift'
import { getBestLifterGroup } from '../scoring/bestLifterGroup'
import { getBodyWeightCoefficient } from '../scoring/coefficient'
import { scoreDivision } from '../scoring/divisionScoring'
import { rankTeamStandings } from '../scoring/teamStandings'
import { getLiveMeetCompFlag, getLiveMeetDestination, LIVE_MEETS_PCID } from './liveMeets'

/** Creates a complete, immutable-in-flight snapshot of one legacy LiveMeets division. */
export function buildLiveMeetFile(
  meet: { state: MeetState; divisionTeams: DivisionTeamDeductions[] },
  divisionId: number,
): string {
  return buildDivisionFile(meet, divisionId, false)
}

/** Website-importable results attachment, containing only the selected division. */
export function buildRegionalDirectorFile(
  meet: { state: MeetState; divisionTeams: DivisionTeamDeductions[] },
  divisionId: number,
): string {
  if (getResultsPublicationIssues(meet.state.lifters, divisionId, meet.state.meet.resultEntryMode).length) {
    throw new Error('Review results: complete missing entries and use 5-pound increments before exporting.')
  }
  return buildDivisionFile(meet, divisionId, true)
}

function buildDivisionFile(
  meet: { state: MeetState; divisionTeams: DivisionTeamDeductions[] },
  divisionId: number,
  regional: boolean,
): string {
  const { state } = meet
  const division = state.divisions.find(item => item.id === divisionId)
  if (!division || (!regional && !getLiveMeetDestination(division.ruleSet))) throw new Error(regional ? 'Choose a division before exporting.' : 'Choose a THSPA or THSWPA division for LiveMeets.')
  if (regional && !state.lifters.some(lifter => lifter.divisionId === divisionId)) throw new Error('Add lifters to this division before exporting.')
  if (regional && (division.ruleSet === 'THSPA' || division.ruleSet === 'THSWPA')) {
    const inferredGirls = /girl|women|thswpa/i.test(`${division.name} ${state.meet.name}`)
    if (inferredGirls !== (division.ruleSet === 'THSWPA')) {
      throw new Error('The website determines gender from the meet and division names. Girls divisions must include Girls or THSWPA in the name; boys meet and division names must not contain Girls, Women, or THSWPA.')
    }
  }
  const rules = getDivisionRules(division)
  const date = state.meet.date
  const parsed = new Date(`${date}T00:00:00Z`)
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !Number.isFinite(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== date) {
    throw new Error('Enter a valid meet date before publishing.')
  }
  if (!state.meet.name.trim() || !division.name.trim()) throw new Error('Meet and division names are required for LiveMeets.')
  const prefix = [`${parsed.getUTCMonth() + 1}/${parsed.getUTCDate()}/${parsed.getUTCFullYear()}`, state.meet.name, state.meet.location, state.meet.region ?? 0]
  const divisionPrefix = [...prefix, division.name]
  const lifters = state.lifters.filter(lifter => lifter.divisionId === divisionId).map(lifter => {
    const events = ['squat', 'bench', 'deadlift'] as const
    const failed = events.some(event => state.meet.resultEntryMode === 'all-attempts'
      ? lifter.allAttemptResults?.[event] !== undefined && Object.values(lifter.allAttemptResults[event]).every(attempt => attempt.status === 'bad')
      : (lifter.bestLiftResults?.[event] ?? 0) < 0)
    const status = lifter.status === 'active' && failed ? 'bombed' : lifter.status
    const lifts = events.map(event => state.meet.resultEntryMode === 'all-attempts'
      ? lifter.allAttemptResults?.[event] ? getBestLift(lifter.allAttemptResults[event]) : 0
      : Math.max(0, lifter.bestLiftResults?.[event] ?? 0))
    const total = lifts.reduce((sum, weight) => sum + weight, 0)
    const coefficient = getBodyWeightCoefficient(lifter.bodyWeight ?? 0, rules.coefficient)
    const team = state.teams.find(item => item.id === lifter.teamId)
    if (lifter.teamId !== null && !team) throw new Error(`Missing team for lifter ${lifter.lifterNumber}.`)
    if (lifter.weightClass !== null && !rules.weightClasses.some(item => item.name === lifter.weightClass)) throw new Error(`Invalid weight class for lifter ${lifter.lifterNumber}.`)
    return { lifter, lifts, total, coefficient, status, failed, team }
  })
  const placements = new Map(scoreDivision(lifters.filter(row => row.lifter.weightClass !== null).map(row => ({
    ...row.lifter, status: row.status, total: row.total,
    bodyWeight: row.lifter.bodyWeight ?? Infinity, weightClass: row.lifter.weightClass!,
    tieGroup: `${row.total}:${row.lifter.bodyWeight}`,
  })), rules).map(row => [row.id, row.place ?? 0]))
  const teamIds = new Set(meet.divisionTeams.filter(link => link.divisionId === divisionId).map(link => link.teamId))
  lifters.forEach(row => { if (row.team) teamIds.add(row.team.id) })
  const teams = state.teams.filter(team => teamIds.has(team.id)).map(team => {
    const counts = Array<number>(10).fill(0)
    const classes = Array<number>(15).fill(0)
    const points: number[] = []
    let coefficientTotal = 0
    const eligible = lifters.filter(row => row.team?.id === team.id && !team.isBTeam && !row.lifter.isExtraLifter && !row.lifter.isGuest && row.status === 'active' && row.total > 0)
      .sort((a, b) => (placements.get(a.lifter.id) ?? 0) - (placements.get(b.lifter.id) ?? 0) || (a.lifter.bodyWeight ?? Infinity) - (b.lifter.bodyWeight ?? Infinity) || a.lifter.lifterNumber - b.lifter.lifterNumber)
    for (const row of eligible) {
      const place = placements.get(row.lifter.id) ?? 0
      const point = rules.individualPoints[place - 1] ?? 0
      const classIndex = rules.weightClasses.findIndex(item => item.name === row.lifter.weightClass)
      if (point <= 0 || classIndex < 0 || points.length >= rules.teamScoring.maxScoringLifters || classes[classIndex] >= rules.teamScoring.maxScoringLiftersPerClass) continue
      counts[place - 1]++
      classes[classIndex]++
      points.push(point)
      coefficientTotal += row.total * row.coefficient
    }
    return { team, counts, classes, points, coefficientTotal, totalPoints: points.reduce((sum, point) => sum + point, 0), average: points.length ? Number((coefficientTotal / points.length).toFixed(6)) : 0 }
  })
  const hasDeductions = supportsTeamDeductions(division.ruleSet) && teams.some(row => getTeamDeductionTotal(meet.divisionTeams, divisionId, row.team.id) > 0)
  const earnedPoints = new Map(teams.map(row => [row.team.id, row.totalPoints]))
  if (hasDeductions) {
    for (const row of teams) row.totalPoints -= getTeamDeductionTotal(meet.divisionTeams, divisionId, row.team.id)
  }
  const standings = new Map(rankTeamStandings(teams.filter(row => !hasDeductions || earnedPoints.get(row.team.id)! > 0 || getTeamDeductionTotal(meet.divisionTeams, divisionId, row.team.id) > 0).map(row => ({ id: row.team.id, totalPoints: row.totalPoints, placeCounts: row.counts, allOtherPlaceCount: 0, averageCoefficientTotal: row.average })), rules.teamStandings, hasDeductions).map(row => [row.id, row]))
  const records: unknown[][] = [['Version', 'PML 6'], ['PCID', LIVE_MEETS_PCID], ['Meet', ...prefix], ['Division', ...divisionPrefix]]
  for (const row of teams) {
    const standing = standings.get(row.team.id) ?? { place: null, tied: false }
    records.push(['Team', ...divisionPrefix, row.team.name, row.team.region ?? '', row.team.classification ?? '', row.team.isBTeam ?? false,
      standing.place ?? 0, standing.tied, hasDeductions ? `${earnedPoints.get(row.team.id)} earned - ${getTeamDeductionTotal(meet.divisionTeams, divisionId, row.team.id)} deductions = ${row.totalPoints} points` : row.points.length ? `${row.points.join('+')}=${row.totalPoints} points` : '0 points',
      ...row.counts, 0, row.coefficientTotal, row.average, row.totalPoints, row.points.length, ...row.classes])
  }
  for (const row of lifters) {
    const { lifter, coefficient } = row
    records.push(['Lifter', ...divisionPrefix, row.team?.name ?? '', lifter.lastName, lifter.firstName, lifter.lifterNumber,
      lifter.bodyWeight ?? 0, coefficient, lifter.weightClass ?? '', getBestLifterGroup(lifter.weightClass ?? '', rules.weightClasses, rules.bestLifter.groups), lifter.grade ?? '',
      lifter.isExtraLifter || (row.team?.isBTeam ?? false), lifter.isGuest, lifter.equipmentType === 'unequipped',
      ...row.lifts, row.total, placements.get(lifter.id) ?? 0, ...row.lifts.map(weight => weight * coefficient), row.total * coefficient, getLiveMeetCompFlag(row.status, row.failed)])
  }
  const outputRecords = regional ? [
    ['PSM 6'], ['web data begin'],
    ['Meet', ...prefix, ...Array<string>(46).fill('')],
    ...records.slice(3).map((record, index) => {
      // Website records omit the host region outside the Meet record.
      const result = [...record.slice(0, 4), ...record.slice(5)]
      if (record[0] === 'Lifter') {
        const team = lifters[index - teams.length - 1].team
        // Website lifters have team region/division instead of lifter number.
        result.splice(8, 1)
        result.splice(6, 0, team?.region ?? '', team?.classification ?? '')
      }
      return result
    }),
    ['web data end'],
  ] : records
  return outputRecords.map(record => record.map(value => {
    if (typeof value === 'number' && !Number.isFinite(value)) throw new Error('LiveMeets cannot publish invalid numeric values.')
    const text = typeof value === 'boolean' ? value ? 'True' : 'False' : String(value)
    if (/[\t\r\n\0]/.test(text)) throw new Error('Remove tabs or line breaks from meet, division, team, and lifter fields before publishing.')
    return text
  }).join('\t')).join('\r\n') + '\r\n'
}

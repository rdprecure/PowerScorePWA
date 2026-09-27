import type { MeetState } from '../models/MeetState'
import { getDivisionRules } from '../rules/divisionRules'
import { getBestLift } from '../scoring/bestLift'
import { getBestLifterGroup } from '../scoring/bestLifterGroup'
import { getBodyWeightCoefficient } from '../scoring/coefficient'
import { scoreDivision } from '../scoring/divisionScoring'
import { rankTeamStandings } from '../scoring/teamStandings'
import { getLiveMeetCompFlag, getLiveMeetDestination, LIVE_MEETS_PCID } from './liveMeets'

/** Creates a complete, immutable-in-flight snapshot of one legacy LiveMeets division. */
export function buildLiveMeetFile(
  meet: { state: MeetState; divisionTeams: { divisionId: number; teamId: number }[] },
  divisionId: number,
): string {
  const { state } = meet
  const division = state.divisions.find(item => item.id === divisionId)
  if (!division || !getLiveMeetDestination(division.ruleSet)) throw new Error('Choose a THSPA or THSWPA division for LiveMeets.')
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
  const standings = new Map(rankTeamStandings(teams.map(row => ({ id: row.team.id, totalPoints: row.totalPoints, placeCounts: row.counts, allOtherPlaceCount: 0, averageCoefficientTotal: row.average })), rules.teamStandings).map(row => [row.id, row]))
  const records: unknown[][] = [['Version', 'PML 6'], ['PCID', LIVE_MEETS_PCID], ['Meet', ...prefix], ['Division', ...divisionPrefix]]
  for (const row of teams) {
    const standing = standings.get(row.team.id)!
    records.push(['Team', ...divisionPrefix, row.team.name, row.team.region ?? '', row.team.classification ?? '', row.team.isBTeam ?? false,
      standing.place ?? 0, standing.tied, row.points.length ? `${row.points.join('+')}=${row.totalPoints} points` : '0 points',
      ...row.counts, 0, row.coefficientTotal, row.average, row.totalPoints, row.points.length, ...row.classes])
  }
  for (const row of lifters) {
    const { lifter, coefficient } = row
    records.push(['Lifter', ...divisionPrefix, row.team?.name ?? '', lifter.lastName, lifter.firstName, lifter.lifterNumber,
      lifter.bodyWeight ?? 0, coefficient, lifter.weightClass ?? '', getBestLifterGroup(lifter.weightClass ?? '', rules.weightClasses, rules.bestLifter.groups), lifter.grade ?? '',
      lifter.isExtraLifter || (row.team?.isBTeam ?? false), lifter.isGuest, lifter.equipmentType === 'unequipped',
      ...row.lifts, row.total, placements.get(lifter.id) ?? 0, ...row.lifts.map(weight => weight * coefficient), row.total * coefficient, getLiveMeetCompFlag(row.status, row.failed)])
  }
  return records.map(record => record.map(value => {
    if (typeof value === 'number' && !Number.isFinite(value)) throw new Error('LiveMeets cannot publish invalid numeric values.')
    const text = typeof value === 'boolean' ? value ? 'True' : 'False' : String(value)
    if (/[\t\r\n\0]/.test(text)) throw new Error('Remove tabs or line breaks from meet, division, team, and lifter fields before publishing.')
    return text
  }).join('\t')).join('\r\n') + '\r\n'
}

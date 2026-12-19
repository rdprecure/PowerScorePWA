import type { DivisionRuleSet } from '../models/Division'
import type { TeamStanding } from './standings'
import { rankTeamStandings } from '../scoring/teamStandings'
import { NMAA_TEAM_STANDINGS } from '../rules/nmaa'

export interface TeamDeduction { points: number; reason: string }
export interface DivisionTeamDeductions {
  divisionId: number
  teamId: number
  deductions?: TeamDeduction[]
}
export function supportsTeamDeductions(ruleSet?: DivisionRuleSet): boolean {
  return ruleSet === 'NMAA_BOYS' || ruleSet === 'NMAA_GIRLS'
}
export function validateTeamDeductions(value: unknown): asserts value is TeamDeduction[] | undefined {
  if (value === undefined) return
  if (!Array.isArray(value) || value.some(item => !item || typeof item !== 'object' ||
    typeof item.points !== 'number' || !Number.isFinite(item.points) || item.points <= 0 ||
    typeof item.reason !== 'string' || !item.reason.trim())) {
    throw new Error('Each team deduction requires a positive point amount and a reason.')
  }
  if (!Number.isFinite(value.reduce((sum, item) => sum + item.points, 0))) {
    throw new Error('The team deduction total is too large.')
  }
}
export function getTeamDeductionTotal(links: readonly DivisionTeamDeductions[], divisionId: number, teamId: number): number {
  return links.filter(link => link.divisionId === divisionId && link.teamId === teamId)
    .reduce((total, link) => total + (link.deductions ?? []).reduce((sum, item) => sum + item.points, 0), 0)
}
export function applyTeamDeductions(
  standings: readonly TeamStanding[], links: readonly DivisionTeamDeductions[],
  divisionId: number, ruleSet?: DivisionRuleSet,
): TeamStanding[] {
  if (!supportsTeamDeductions(ruleSet)) return [...standings]
  const rows = new Map(standings.map(row => [row.teamId, { ...row }]))
  for (const link of links) {
    if (link.divisionId !== divisionId || !link.deductions?.length || rows.has(link.teamId)) continue
    rows.set(link.teamId, { teamId: link.teamId, firsts: 0, seconds: 0, thirds: 0, fourths: 0, fifths: 0, totalPoints: 0, place: 0 })
  }
  const adjusted = [...rows.values()].map(row => {
    const deductionPoints = getTeamDeductionTotal(links, divisionId, row.teamId)
    return { ...row, earnedPoints: row.totalPoints, deductionPoints, totalPoints: row.totalPoints - deductionPoints }
  })
  const ranked = rankTeamStandings(adjusted.map(row => ({
    id: row.teamId, totalPoints: row.totalPoints,
    placeCounts: [row.firsts, row.seconds, row.thirds, row.fourths, row.fifths], allOtherPlaceCount: 0,
  })), NMAA_TEAM_STANDINGS, true)
  return ranked.map(result => ({ ...adjusted.find(row => row.teamId === result.id)!, place: result.place! }))
}

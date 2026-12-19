import { describe, expect, it } from 'vitest'
import { applyTeamDeductions, getTeamDeductionTotal, validateTeamDeductions } from './teamDeductions'
import type { TeamStanding } from './standings'

const row = (teamId: number, totalPoints: number, firsts = 0): TeamStanding => ({ teamId, totalPoints, firsts, seconds: 0, thirds: 0, fourths: 0, fifths: 0, place: teamId })
const link = (teamId: number, points: number, divisionId = 1) => ({ teamId, divisionId, deductions: [{ points, reason: 'Unsportsmanlike conduct' }] })

describe('NMAA team deductions', () => {
  it('subtracts multiple deductions only for the team in the selected division', () => {
    const links = [link(1, 3), link(1, 2), link(1, 20, 2), link(2, 1)]
    expect(getTeamDeductionTotal(links, 1, 1)).toBe(5)
    const original = [row(1, 7, 1), row(2, 5)]
    const adjusted = applyTeamDeductions(original, links, 1, 'NMAA_BOYS')
    expect(adjusted.map(item => [item.teamId, item.earnedPoints, item.deductionPoints, item.totalPoints, item.place])).toEqual([[2, 5, 1, 4, 1], [1, 7, 5, 2, 2]])
    expect(original[0].totalPoints).toBe(7)
  })
  it('ranks zero and negative scores including teams with deductions but no points', () => {
    const adjusted = applyTeamDeductions([row(1, 7, 1), row(2, 5)], [link(1, 7), link(2, 8), link(3, 2)], 1, 'NMAA_GIRLS')
    expect(adjusted.map(item => [item.teamId, item.totalPoints, item.place])).toEqual([[1, 0, 1], [3, -2, 2], [2, -3, 3]])
  })
  it('uses NMAA place-count tie breakers after deducting points and preserves true ties', () => {
    const adjusted = applyTeamDeductions([row(1, 7, 1), row(2, 5), row(3, 5)], [link(1, 2)], 1, 'NMAA_BOYS')
    expect(adjusted.map(item => [item.teamId, item.place])).toEqual([[1, 1], [2, 2], [3, 2]])
  })
  it('does not apply deductions to Texas divisions or other divisions', () => {
    const original = [row(1, 7, 1)]
    expect(applyTeamDeductions(original, [link(1, 3)], 1, 'THSPA')).toEqual(original)
    expect(applyTeamDeductions(original, [link(1, 3)], 2, 'NMAA_BOYS')[0].totalPoints).toBe(7)
  })
  it('accepts old files and valid serialized deductions but rejects malformed entries', () => {
    expect(() => validateTeamDeductions(undefined)).not.toThrow()
    expect(() => validateTeamDeductions(JSON.parse(JSON.stringify(link(1, 3).deductions)))).not.toThrow()
    for (const value of [null, {}, [{ points: -1, reason: 'Bad' }], [{ points: 0, reason: 'Bad' }], [{ points: Infinity, reason: 'Bad' }], [{ points: 3, reason: ' ' }], [{ points: '3', reason: 'Bad' }]]) {
      expect(() => validateTeamDeductions(value)).toThrow()
    }
  })
})

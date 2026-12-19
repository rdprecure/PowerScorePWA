import { describe, expect, it } from 'vitest'
import type { Lifter } from '../models/Lifter'
import type { MeetState } from '../models/MeetState'
import { buildLiveMeetFile, buildRegionalDirectorFile } from './liveMeetFile'

describe('regional director website export', () => {
  const complete = () => fixture([lifter(1, { bestLiftResults: { squat: 200, bench: 150, deadlift: 250 } })])
  it('matches website field positions and omits other divisions', () => {
    const meet = complete()
    meet.state.meet.region = 3
    const before = JSON.stringify(meet)
    const rows = buildRegionalDirectorFile(meet, 1).trimEnd().split('\r\n').map(line => line.split('\t'))
    expect(rows.map(row => [row[0], row.length])).toEqual([
      ['PSM 6', 1], ['web data begin', 1], ['Meet', 51], ['Division', 5], ['Team', 42], ['Lifter', 28], ['web data end', 1],
    ])
    expect(rows[2].slice(1, 5)).toEqual(['9/23/2026', 'Invitational', 'Gym', '3'])
    expect(rows[3][4]).toBe('Boys')
    expect(rows[4].slice(5, 9)).toEqual(['School', '1', '4A', 'False'])
    expect(rows[5].slice(5, 11)).toEqual(['School', '1', '4A', 'Last', 'First1', '110'])
    expect(rows[5].slice(18, 23)).toEqual(['200', '150', '250', '600', '1'])
    expect(JSON.stringify(meet)).toBe(before)
  })
  it('blocks incomplete and non-five-pound results, but exempts scratched lifters', () => {
    expect(() => buildRegionalDirectorFile(fixture(), 1)).toThrow('Review results')
    const meet = complete()
    meet.state.lifters[0].bestLiftResults!.squat = 201
    expect(() => buildRegionalDirectorFile(meet, 1)).toThrow('Review results')
    meet.state.lifters[0].status = 'scratched'
    expect(() => buildRegionalDirectorFile(meet, 1)).not.toThrow()
  })
  it('exports negative NMAA final points and keeps division deductions isolated', () => {
    const base = complete()
    base.state.divisions[0].ruleSet = 'NMAA_BOYS'
    const meet = { ...base, divisionTeams: [
      { divisionId: 1, teamId: 1, deductions: [{ points: 10, reason: 'Conduct' }] },
      { divisionId: 2, teamId: 1, deductions: [{ points: 100, reason: 'Other division' }] },
    ] }
    const before = JSON.stringify(meet)
    const rows = buildRegionalDirectorFile(meet, 1).trimEnd().split('\r\n').map(line => line.split('\t'))
    const team = rows.find(row => row[0] === 'Team')!
    expect(team[9]).toBe('1')
    expect(team[11]).toBe('7 earned - 10 deductions = -3 points')
    expect(team[25]).toBe('-3')
    expect(rows.find(row => row[0] === 'Lifter')![21]).toBe('600')
    expect(JSON.stringify(meet)).toBe(before)
  })
  it('supports NMAA and prevents website gender misclassification for THSWPA', () => {
    const meet = complete()
    meet.state.divisions[0].ruleSet = 'NMAA_BOYS'
    expect(buildRegionalDirectorFile(meet, 1)).toContain('web data begin')
    meet.state.divisions[0].ruleSet = 'THSWPA'
    expect(() => buildRegionalDirectorFile(meet, 1)).toThrow('gender')
  })
})

function lifter(id: number, changes: Partial<Lifter> = {}): Lifter {
  return { id, lifterNumber: id, divisionId: 1, teamId: 1, firstName: `First${id}`, lastName: 'Last', bodyWeight: 110,
    weightClass: '114', weightClassSource: 'manual', equipmentType: 'equipped', age: null, grade: 12,
    status: 'active', isGuest: false, isExtraLifter: false, declaredDeadliftOpener: null,
    bestLiftResults: { squat: 200 - id, bench: null, deadlift: null }, ...changes }
}
function fixture(lifters = [lifter(1)]) {
  const state: MeetState = {
    meet: { id: 'meet', name: 'Invitational', date: '2026-09-23', location: 'Gym', resultEntryMode: 'best-lift-only' },
    divisions: [{ id: 1, meetId: 'meet', name: 'Boys', ruleSet: 'THSPA' }, { id: 2, meetId: 'meet', name: 'Girls', ruleSet: 'THSWPA' }],
    teams: [{ id: 1, meetId: 'meet', name: 'School', region: '1', classification: '4A' }, { id: 2, meetId: 'meet', name: 'Other', region: null, classification: null }], lifters,
  }
  return { state, divisionTeams: [{ divisionId: 1, teamId: 1 }, { divisionId: 2, teamId: 2 }] }
}
function records(meet: ReturnType<typeof fixture>) { return buildLiveMeetFile(meet, 1).trimEnd().split('\r\n').map(line => line.split('\t')) }

describe('LiveMeets division file', () => {
  it('includes the host meet region in every data record', () => {
    const meet = fixture()
    meet.state.meet.region = 3
    expect(records(meet).slice(2).map(row => row[4])).toEqual(['3', '3', '3', '3'])
  })
  it('writes exact legacy record lengths and only the target division without mutation', () => {
    const meet = fixture([lifter(1), lifter(2, { divisionId: 2, teamId: 2 })])
    const before = JSON.stringify(meet)
    const rows = records(meet)
    expect(rows.map(row => [row[0], row.length])).toEqual([['Version', 2], ['PCID', 2], ['Meet', 5], ['Division', 6], ['Team', 43], ['Lifter', 28]])
    expect(rows[2]).toEqual(['Meet', '9/23/2026', 'Invitational', 'Gym', '0'])
    expect(rows[4][12]).toBe('7=7 points')
    expect(rows[4].slice(26, 30)).toEqual(['7', '1', '1', '0'])
    expect(rows[5].slice(18, 23)).toEqual(['199', '0', '0', '199', '1'])
    expect(Number(rows[4][24])).toBeCloseTo(Number(rows[5][26]))
    expect(JSON.stringify(meet)).toBe(before)
  })
  it('enforces the per-class cap and excludes extra and guest lifters from team totals', () => {
    const rows = records(fixture([lifter(1), lifter(2), lifter(3), lifter(4), lifter(5, { isExtraLifter: true }), lifter(6, { isGuest: true })]))
    expect(rows[4][12]).toBe('7+5+3=15 points')
    expect(rows[4][27]).toBe('3')
    expect(rows[4][28]).toBe('3')
    expect(rows[4][23]).toBe('0')
  })
  it('exports B teams without team points and keeps individual places', () => {
    const meet = fixture()
    meet.state.teams[0].isBTeam = true
    const rows = records(meet)
    expect(rows[4].slice(9, 13)).toEqual(['True', '0', 'False', '0 points'])
    expect(rows[5][15]).toBe('True')
    expect(rows[5][22]).toBe('1')
  })
  it('preserves true ties and selects lower body weights first for the scoring cap', () => {
    const rows = records(fixture([1, 2, 3, 4].map(id => lifter(id, { bodyWeight: 114 - id, bestLiftResults: { squat: 200, bench: null, deadlift: null } }))))
    expect(rows[4][12]).toBe('7+5+3=15 points')
    const tied = records(fixture([lifter(1), lifter(2, { bestLiftResults: { squat: 199, bench: null, deadlift: null } })]))
    expect(tied.filter(row => row[0] === 'Lifter').map(row => row[22])).toEqual(['1', '1'])
  })
  it('exports all-attempt best lifts and failed-attempt BO while preserving SC and DQ', () => {
    const meet = fixture([lifter(1), lifter(2, { status: 'scratched' }), lifter(3, { status: 'disqualified' })])
    meet.state.meet.resultEntryMode = 'all-attempts'
    for (const item of meet.state.lifters) item.allAttemptResults = {
      squat: { attempt1: { weight: 200, status: 'bad' }, attempt2: { weight: 200, status: 'bad' }, attempt3: { weight: 200, status: 'bad' } },
      bench: { attempt1: { weight: 100, status: 'good' }, attempt2: { weight: 110, status: 'bad' }, attempt3: { weight: null, status: 'unspecified' } },
      deadlift: { attempt1: { weight: null, status: 'unspecified' }, attempt2: { weight: null, status: 'unspecified' }, attempt3: { weight: null, status: 'unspecified' } },
    }
    const rows = records(meet).filter(row => row[0] === 'Lifter')
    expect(rows.map(row => row[27])).toEqual(['4', '2', '3'])
    expect(rows[0].slice(18, 23)).toEqual(['0', '100', '0', '100', '0'])
  })
  it('rejects unsupported divisions, malformed dates and unsafe record contents', () => {
    const meet = fixture()
    meet.state.divisions[0].ruleSet = 'NMAA_BOYS'
    expect(() => records(meet)).toThrow('THSPA')
    meet.state.divisions[0].ruleSet = 'THSPA'
    meet.state.meet.date = '2026-02-30'
    expect(() => records(meet)).toThrow('date')
    meet.state.meet.date = '2026-09-23'
    meet.state.lifters[0].lastName = 'Bad\tName'
    expect(() => records(meet)).toThrow('tabs')
  })
  it('limits a team to twelve scorers across classes', () => {
    const meet = fixture(['114', '123', '132', '148', '165'].flatMap((weightClass, group) =>
      [1, 2, 3].map(offset => lifter(group * 3 + offset, { weightClass }))))
    const team = records(meet)[4]
    expect(team[27]).toBe('12')
    expect(team.slice(28).reduce((sum, count) => sum + Number(count), 0)).toBe(12)
    expect(team[26]).toBe('66')
  })
  it('supports THSWPA and exports registered empty teams', () => {
    const meet = fixture([])
    meet.state.divisions[0].ruleSet = 'THSWPA'
    const rows = records(meet)
    expect(rows).toHaveLength(5)
    expect(rows[4]).toHaveLength(43)
    expect(rows[4][12]).toBe('0 points')
    expect(rows[4].slice(24).every(value => value === '0')).toBe(true)
  })
})

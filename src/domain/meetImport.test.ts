import { describe, expect, it } from 'vitest'
import type { MeetState } from '../models/MeetState'
import { prepareImportedMeetState } from './meetImport'

function state(name: string, id = 'original'): MeetState {
  return {
    meet: { id, name, date: '2026-12-19', location: 'Gym', resultEntryMode: 'best-lift-only' },
    divisions: [{ id: 1, meetId: id, name: 'Boys', ruleSet: 'THSPA' }],
    teams: [{ id: 1, meetId: id, name: 'School', region: null, classification: null }],
    lifters: [],
  }
}

describe('imported meet names', () => {
  it('preserves a unique name and identity', () => {
    const incoming = state('Invitational')
    expect(prepareImportedMeetState(incoming, [state('Other')], () => 'new')).toBe(incoming)
  })
  it('creates an independent copy without changing the original data', () => {
    const incoming = state('Invitational')
    const before = JSON.stringify(incoming)
    const copy = prepareImportedMeetState(incoming, [incoming], () => 'new')
    expect(copy.meet.name).toBe('Invitational copy 1')
    expect(copy.meet.id).toBe('new')
    expect(copy.divisions[0].meetId).toBe('new')
    expect(copy.teams[0].meetId).toBe('new')
    expect(JSON.stringify(incoming)).toBe(before)
  })
  it('uses the next available suffix regardless of capitalization or surrounding spaces', () => {
    const copy = prepareImportedMeetState(state('Invitational'), [state(' INVITATIONAL '), state('Invitational copy 1'), state('Invitational COPY 2')], () => 'new')
    expect(copy.meet.name).toBe('Invitational copy 3')
  })
  it('increments an existing copy suffix when that name already exists', () => {
    const copy = prepareImportedMeetState(state('Invitational copy 1'), [state('Invitational copy 1')], () => 'new')
    expect(copy.meet.name).toBe('Invitational copy 2')
  })
  it('avoids existing internal IDs for the copy', () => {
    const ids = ['original', 'new']
    const copy = prepareImportedMeetState(state('Invitational'), [state('Invitational')], () => ids.shift()!)
    expect(copy.meet.id).toBe('new')
  })
})

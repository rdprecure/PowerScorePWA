import type { MeetState } from '../models/MeetState'

/** Keep name collisions as independent meets, including repeated backup imports. */
export function prepareImportedMeetState(
  state: MeetState,
  existing: readonly MeetState[],
  createId: () => string,
): MeetState {
  const normalize = (name: string) => name.trim().toLowerCase()
  const names = new Set(existing.map(item => normalize(item.meet.name)))
  if (!names.has(normalize(state.meet.name))) return state

  const base = state.meet.name.trim().replace(/ copy \d+$/i, '')
  let number = 1
  while (names.has(normalize(`${base} copy ${number}`))) number += 1
  let id = createId()
  while (existing.some(item => item.meet.id === id)) id = createId()

  return {
    ...state,
    meet: { ...state.meet, id, name: `${base} copy ${number}` },
    divisions: state.divisions.map(division => ({ ...division, meetId: id })),
    teams: state.teams.map(team => ({ ...team, meetId: id })),
  }
}

import type {
  ResultEntryMode,
} from './Competition'

export interface Meet {
  id: string
  name: string
  date: string
  location: string
  /** Host region; absent in older saved meets. */
  region?: number | null
  resultEntryMode: ResultEntryMode
  /** 8-character authorization code shared with PlatformManager stations. */
  platformMeetId?: string
}

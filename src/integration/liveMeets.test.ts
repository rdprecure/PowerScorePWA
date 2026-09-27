import { afterEach, describe, expect, test, vi } from 'vitest'
import { LIVE_MEETS_PCID, getLiveMeetCompFlag, getLiveMeetDestination, buildLiveMeetUploadRequest, uploadLiveMeet } from './liveMeets'

afterEach(() => vi.unstubAllGlobals())

describe('LiveMeets legacy field values', () => {
  test('routes by rule set and excludes both NMAA divisions', () => {
    expect(getLiveMeetDestination('THSPA')?.url).toBe('https://thspa.us/PowerScore.asmx')
    expect(getLiveMeetDestination('THSWPA')?.url).toBe('https://thswpa.com/PowerScore.asmx')
    expect(getLiveMeetDestination('NMAA_BOYS')).toBeUndefined()
    expect(getLiveMeetDestination('NMAA_GIRLS')).toBeUndefined()
    expect(getLiveMeetDestination(undefined)).toBeUndefined()
  })

  test('builds UTF-8 base64 SOAP uploads with the correct association namespace', () => {
    const file = 'Version\tPML 6\r\nDivision\tEspañola & School\r\n'
    const request = buildLiveMeetUploadRequest('THSWPA', file, 'meet_division_1.pmx')
    expect(request.action).toBe('http://thswpa.com/webservices/UploadLiveMeet')
    expect(request.body).toContain('<UploadLiveMeet xmlns="http://thswpa.com/webservices/">')
    const base64 = request.body.match(/<f>(.*?)<\/f>/)?.[1] ?? ''
    expect(new TextDecoder().decode(Uint8Array.from(atob(base64), c => c.charCodeAt(0)))).toBe(file)
  })

  test('rejects unsupported associations, unsafe filenames, and empty uploads', () => {
    expect(() => buildLiveMeetUploadRequest('NMAA_BOYS', 'data', 'meet.pmx')).toThrow('only')
    expect(() => buildLiveMeetUploadRequest('THSPA', 'data', '../meet.pmx')).toThrow('filename')
    expect(() => buildLiveMeetUploadRequest('THSPA', '', 'meet.pmx')).toThrow('empty')
  })

  test('reports HTTP failures without retries or embedded credentials', async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: false, status: 401 })
    vi.stubGlobal('fetch', fetchMock)
    await expect(uploadLiveMeet('THSPA', 'data', 'meet.pmx')).rejects.toThrow('HTTP 401')
    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(fetchMock).toHaveBeenCalledWith('https://thspa.us/PowerScore.asmx', expect.objectContaining({
      method: 'POST', credentials: 'omit',
      headers: { 'Content-Type': 'text/xml; charset=utf-8', SOAPAction: '"http://thspa.us/webservices/UploadLiveMeet"' },
    }))
  })
  test('uses a twelve-digit PCID placeholder', () => {
    expect(LIVE_MEETS_PCID).toMatch(/^\d{12}$/)
  })

  test('maps competition status to legacy numeric flags', () => {
    expect(getLiveMeetCompFlag('active')).toBe(0)
    expect(getLiveMeetCompFlag('bombed')).toBe(1)
    expect(getLiveMeetCompFlag('scratched')).toBe(2)
    expect(getLiveMeetCompFlag('disqualified')).toBe(3)
  })

  test('uses flag 4 for attempt-derived bomb-outs without overriding SC or DQ', () => {
    expect(getLiveMeetCompFlag('bombed', true)).toBe(4)
    expect(getLiveMeetCompFlag('scratched', true)).toBe(2)
    expect(getLiveMeetCompFlag('disqualified', true)).toBe(3)
  })
})

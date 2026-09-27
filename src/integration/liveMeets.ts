import type { LifterStatus } from '../models/LifterStatus'
import type { DivisionRuleSet } from '../models/Division'

export function getLiveMeetDestination(ruleSet: DivisionRuleSet | undefined) {
  switch (ruleSet) {
    case 'THSPA': return {
      url: 'https://thspa.us/PowerScore.asmx',
      namespace: 'http://thspa.us/webservices/',
    }
    case 'THSWPA': return {
      url: 'https://thswpa.com/PowerScore.asmx',
      namespace: 'http://thswpa.com/webservices/',
    }
    default: return undefined
  }
}

export function buildLiveMeetUploadRequest(ruleSet: DivisionRuleSet | undefined, file: string, fileName: string) {
  const destination = getLiveMeetDestination(ruleSet)
  if (destination === undefined) throw new Error('LiveMeets is supported only for THSPA and THSWPA divisions.')
  if (!/^[a-zA-Z0-9_-]+\.pmx$/.test(fileName)) throw new Error('Invalid LiveMeets upload filename.')
  if (file.trim() === '') throw new Error('Cannot upload an empty LiveMeets file.')
  const bytes = new TextEncoder().encode(file)
  let binary = ''
  for (const byte of bytes) binary += String.fromCharCode(byte)
  return {
    url: destination.url,
    action: `${destination.namespace}UploadLiveMeet`,
    body: `<?xml version="1.0" encoding="utf-8"?>
<soap:Envelope xmlns:soap="http://schemas.xmlsoap.org/soap/envelope/">
  <soap:Body>
    <UploadLiveMeet xmlns="${destination.namespace}">
      <f>${btoa(binary)}</f>
      <fileName>${fileName}</fileName>
    </UploadLiveMeet>
  </soap:Body>
</soap:Envelope>`,
  }
}

/** Sends one already-serialized division snapshot; never retries automatically. */
export async function uploadLiveMeet(ruleSet: DivisionRuleSet | undefined, file: string, fileName: string): Promise<void> {
  const request = buildLiveMeetUploadRequest(ruleSet, file, fileName)
  const response = await fetch(request.url, {
    method: 'POST',
    credentials: 'omit',
    headers: {
      'Content-Type': 'text/xml; charset=utf-8',
      SOAPAction: `"${request.action}"`,
    },
    body: request.body,
    signal: AbortSignal.timeout(30000),
  })
  if (!response.ok) throw new Error(`LiveMeets returned HTTP ${response.status}.`)
  const xml = new DOMParser().parseFromString(await response.text(), 'application/xml')
  const result = xml.getElementsByTagNameNS('*', 'UploadLiveMeetResult')[0]?.textContent?.trim()
  if (xml.querySelector('parsererror') !== null || xml.getElementsByTagNameNS('*', 'Fault').length > 0 || result === undefined) {
    throw new Error('LiveMeets returned an invalid upload response.')
  }
  if (result.toLowerCase() !== 'ok') throw new Error(result || 'LiveMeets did not confirm the upload.')
}

// Required by the legacy file layout, but no longer used as publishing identity.
export const LIVE_MEETS_PCID = '100000000000'

export function getLiveMeetCompFlag(
  status: LifterStatus,
  bombedByFailedAttempts = false,
): number {
  switch (status) {
    case 'active': return 0
    case 'bombed': return bombedByFailedAttempts ? 4 : 1
    case 'scratched': return 2
    case 'disqualified': return 3
  }
}

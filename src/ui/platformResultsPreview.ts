import type { PlatformManagerSubmission } from '../integration/platformManager'

/** Preview the actual file rows without importing results or changing file state. */
export function showPlatformResultsPreview(
  filename: string,
  load: () => Promise<PlatformManagerSubmission>,
  lifterNames: ReadonlyMap<number, string>,
): void {
  const dialog = document.createElement('dialog')
  dialog.className = 'platform-results-dialog platform-results-preview'
  dialog.setAttribute('aria-labelledby', 'platformPreviewTitle')
  dialog.addEventListener('keydown', event => event.stopPropagation())
  dialog.innerHTML = `<div class="platform-results-dialog-content">
    <div class="platform-results-dialog-header">
      <div><strong id="platformPreviewTitle">Platform Results Preview</strong><span class="preview-filename"></span></div>
      <button type="button" class="compact-button secondary-button">Close</button>
    </div>
    <p class="platform-results-help preview-details"></p>
    <p class="preview-status" role="status">Loading results...</p>
    <div class="platform-results-table-wrap" hidden>
      <table class="platform-results-table platform-preview-grid">
        <thead><tr><th>Platform</th><th aria-sort="ascending"><button type="button" class="preview-sort-button" data-preview-sort="number">Lifter # <span aria-hidden="true">&#9650;</span></button></th><th aria-sort="none"><button type="button" class="preview-sort-button" data-preview-sort="name">Registered Lifter <span aria-hidden="true"></span></button></th><th data-preview-lift-heading>Attempt</th><th>Lifter Status</th></tr></thead>
        <tbody></tbody>
      </table>
    </div>
  </div>`
  dialog.querySelector('.preview-filename')!.textContent = filename
  dialog.querySelector('button')!.onclick = () => dialog.close()
  dialog.addEventListener('close', () => dialog.remove())
  document.body.append(dialog)
  dialog.showModal()

  void (async () => {
    try {
      const { descriptor, rows } = await load()
      if (!dialog.isConnected) return
      dialog.querySelector('.preview-details')!.textContent =
        `${descriptor.lift[0].toUpperCase()}${descriptor.lift.slice(1)} / ${descriptor.mode === 'best-lifts' ? 'Best Lifts' : `Round ${descriptor.round}`} / ${rows.length} lifter(s). Read-only preview. Names are from current registration.`
      dialog.querySelector('[data-preview-lift-heading]')!.textContent = descriptor.mode === 'best-lifts' ? 'Best Lift' : 'Attempt'
      const body = dialog.querySelector('tbody')!
      let sortColumn: 'number' | 'name' = 'number'
      let ascending = true
      const renderRows = () => {
        const sortedRows = [...rows].sort((a, b) => {
          const comparison = sortColumn === 'number'
            ? a.lifterNumber - b.lifterNumber
            : (lifterNames.get(a.lifterNumber) ?? 'Not registered').localeCompare(
              lifterNames.get(b.lifterNumber) ?? 'Not registered', undefined, { sensitivity: 'base', numeric: true }
            )
          return comparison === 0 ? a.lifterNumber - b.lifterNumber : ascending ? comparison : -comparison
        })
        body.replaceChildren()
        for (const row of sortedRows) {
          const tr = document.createElement('tr')
          const status = { active: 'Active', bombed: 'BO', scratched: 'SC', disqualified: 'DQ' }[row.status]
          const result = { good: 'Good', bad: 'Bad', unspecified: 'Unspecified' }[row.result]
          const values = [row.platform, row.lifterNumber, lifterNames.get(row.lifterNumber) ?? 'Not registered',
            row.weight, status]
          values.forEach((value, index) => {
            const td = document.createElement('td')
            td.textContent = String(value)
            if (index === 3) {
              td.className = `preview-result-${row.result}`
              td.title = result
              td.setAttribute('aria-label', `${row.weight}, ${result}`)
            }
            tr.append(td)
          })
          body.append(tr)
        }
        dialog.querySelectorAll<HTMLButtonElement>('[data-preview-sort]').forEach(button => {
          const active = button.dataset.previewSort === sortColumn
          button.closest('th')!.setAttribute('aria-sort', active ? ascending ? 'ascending' : 'descending' : 'none')
          button.querySelector('span')!.textContent = active ? ascending ? '\u25b2' : '\u25bc' : ''
        })
      }
      dialog.querySelectorAll<HTMLButtonElement>('[data-preview-sort]').forEach(button => {
        button.addEventListener('click', () => {
          const column = button.dataset.previewSort as 'number' | 'name'
          ascending = column === sortColumn ? !ascending : true
          sortColumn = column
          renderRows()
        })
      })
      renderRows()
      dialog.querySelector('.preview-status')!.textContent = rows.length ? '' : 'This file contains no result rows.'
      dialog.querySelector<HTMLElement>('.platform-results-table-wrap')!.hidden = false
    } catch (error) {
      if (!dialog.isConnected) return
      const status = dialog.querySelector('.preview-status')!
      status.setAttribute('role', 'alert')
      status.textContent = `Unable to preview this file: ${error instanceof Error ? error.message : 'Unknown error.'}`
    }
  })()
}

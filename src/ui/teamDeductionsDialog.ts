import { validateTeamDeductions, type TeamDeduction } from '../domain/teamDeductions'

export function showTeamDeductionsDialog(teamName: string, divisionName: string, current: readonly TeamDeduction[], save: (items: TeamDeduction[]) => void): void {
  const dialog = document.createElement('dialog')
  dialog.className = 'team-deductions-dialog'
  dialog.setAttribute('aria-labelledby', 'teamDeductionsTitle')
  dialog.addEventListener('keydown', event => event.stopPropagation())
  dialog.innerHTML = `<form>
    <h2 id="teamDeductionsTitle">Team Deductions</h2>
    <p class="deduction-team"></p>
    <p>Enter positive points to subtract from this team's score in this division.</p>
    <div class="deduction-rows"></div>
    <button type="button" class="compact-button" data-add>+ Add deduction</button>
    <p class="deduction-error" role="alert"></p>
    <div class="meet-id-actions"><button type="submit" class="primary-action">Save</button>
    <button type="button" class="compact-button" data-cancel>Cancel</button></div>
  </form>`
  dialog.querySelector('.deduction-team')!.textContent = `${teamName} - ${divisionName}`
  const rows = dialog.querySelector('.deduction-rows')!
  const add = (item?: TeamDeduction) => {
    const row = document.createElement('div')
    row.className = 'deduction-row'
    row.innerHTML = `<label>Points<input type="number" step="any" min="0" required data-points></label>
      <label>Reason<input type="text" required data-reason></label>
      <button type="button" class="compact-button" aria-label="Remove deduction">Remove</button>`
    const points = row.querySelector<HTMLInputElement>('[data-points]')!
    const reason = row.querySelector<HTMLInputElement>('[data-reason]')!
    points.value = item ? String(item.points) : ''
    reason.value = item?.reason ?? ''
    row.querySelector('button')!.onclick = () => { row.remove(); dialog.querySelector<HTMLButtonElement>('[data-add]')!.focus() }
    rows.append(row)
    if (!item) points.focus()
  }
  current.forEach(add)
  dialog.querySelector<HTMLButtonElement>('[data-add]')!.onclick = () => add()
  dialog.querySelector<HTMLButtonElement>('[data-cancel]')!.onclick = () => dialog.close()
  dialog.addEventListener('close', () => dialog.remove())
  dialog.querySelector('form')!.onsubmit = event => {
    event.preventDefault()
    const items = Array.from(rows.children, row => ({
      points: Number(row.querySelector<HTMLInputElement>('[data-points]')!.value),
      reason: row.querySelector<HTMLInputElement>('[data-reason]')!.value.trim(),
    }))
    try { validateTeamDeductions(items) } catch (error) {
      dialog.querySelector('.deduction-error')!.textContent = (error as Error).message
      return
    }
    save(items)
    dialog.close()
  }
  document.body.append(dialog)
  dialog.showModal()
}

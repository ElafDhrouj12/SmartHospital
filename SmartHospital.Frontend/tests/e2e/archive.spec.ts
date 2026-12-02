import { test, expect, type APIRequestContext } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import path from 'node:path'
import { submitStaffLogin } from './loginHelper'

const localConfig = path.resolve(
  process.cwd(), '../SmartHospital.Backend/src/SmartHospital.API/appsettings.Development.local.json'
)
const staff = JSON.parse(readFileSync(localConfig, 'utf-8')).DevStaffAccounts as
  { Role: string; Email: string; Password: string }[]
const apiBase = 'http://localhost:5128'
let createdId: string | null = null

async function staffToken(request: APIRequestContext, role: string): Promise<string> {
  const account = staff.find(entry => entry.Role === role)
  if (!account) throw new Error('Missing local test staff role: ' + role)
  let response = await request.post(apiBase + '/api/auth/login', {
    data: { email: account.Email, password: account.Password }
  })
  if (response.status() === 429) {
    await new Promise(resolve => setTimeout(resolve, 62000))
    response = await request.post(apiBase + '/api/auth/login', {
      data: { email: account.Email, password: account.Password }
    })
  }
  expect(response.status()).toBe(200)
  const result = await response.json() as { accessToken: string }
  return result.accessToken
}

test.afterEach(() => {
  if (!createdId || !/^[0-9a-fA-F-]{36}$/.test(createdId)) return
  execFileSync('sqlcmd', [
    '-S', '.\\SSQL', '-d', 'SmartHospitalDevelopmentDb', '-E', '-b', '-Q',
    `DELETE FROM dbo.PatientArchiveEvents WHERE PatientId = '${createdId}'; DELETE FROM dbo.Patients WHERE Id = '${createdId}';`
  ], { stdio: 'pipe', timeout: 20000 })
  createdId = null
})

test('Admin Archive View: search, view, edit, restore; demo registry remains visible', async ({ page, request }) => {
  test.setTimeout(180000)
  const doctorToken = await staffToken(request, 'Doctor')
  const adminToken = await staffToken(request, 'Admin')
  const unique = crypto.randomUUID().replaceAll('-', '').slice(0, 11)
  const patientName = 'E2E Archive ' + unique
  const phone = '555-' + unique
  const created = await request.post(apiBase + '/api/patients', {
    headers: { Authorization: 'Bearer ' + doctorToken },
    data: { fullName: patientName, dateOfBirth: '1991-03-02', gender: 'Female',
      phone, address: 'Fictional E2E address', emergencyContactName: 'Test Contact',
      emergencyContactPhone: '202-555-0190' }
  })
  expect(created.status()).toBe(201)
  const patient = await created.json() as { id: string; rowVersion: string }
  createdId = patient.id
  const archived = await request.post(apiBase + '/api/patients/' + createdId + '/archive', {
    headers: { Authorization: 'Bearer ' + adminToken },
    data: { rowVersion: patient.rowVersion }
  })
  expect(archived.status()).toBe(204)

  const admin = staff.find(item => item.Role === 'Admin')!
  await page.goto('/')
  await page.locator('input[type="email"]').fill(admin.Email)
  await page.locator('input[type="password"]').fill(admin.Password)
  await submitStaffLogin(page)
  await expect(page.getByRole('heading', { name: 'Hospital Overview' })).toBeVisible()

  await page.getByRole('navigation', { name: 'Hospital navigation' })
    .getByRole('link', { name: 'Archive View' }).click()
  await expect(page.getByRole('heading', { name: 'Archived patient records' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Table' })).toHaveAttribute('aria-pressed','true')
  await expect(page.getByRole('table')).toBeVisible()
  await page.getByRole('button', { name: 'Cards' }).click()
  await expect(page.getByRole('table')).toHaveCount(0)
  await expect(page.locator('article').first()).toBeVisible()
  await page.locator('article').first().getByRole('button',{name:'Details'}).click()
  await expect(page.getByRole('dialog',{name:'Archived patient details'})).toBeVisible()
  await page.getByRole('dialog',{name:'Archived patient details'}).getByRole('button',{name:'Close'}).click()
  await page.getByRole('button', { name: 'Table' }).click()
  await expect(page.getByRole('table')).toBeVisible()
  await page.getByRole('textbox', { name: 'Search archived patients by name or phone' }).fill(phone)
  await expect(page.getByText(patientName)).toBeVisible()
  await page.getByRole('button', { name: 'Details' }).click()
  await expect(page.getByRole('dialog', { name: 'Archived patient details' })
    .getByText(patientName)).toBeVisible()

  await page.getByRole('dialog', { name: 'Archived patient details' })
    .getByRole('button', { name: 'Edit archived data' }).click()
  const editForm = page.getByRole('dialog', { name: 'Edit patient details' })
  const correctedName = 'E2E Archive Corrected ' + unique
  await editForm.locator('input').first().fill(correctedName)
  await editForm.getByRole('button', { name: 'Save changes' }).click()
  await expect(page.getByText('Archived patient details have been saved.')).toBeVisible()
  await expect(page.getByRole('dialog', { name: 'Archived patient details' })
    .getByText(correctedName)).toBeVisible()

  page.once('dialog', dialog => void dialog.accept())
  await page.getByRole('dialog', { name: 'Archived patient details' })
    .getByRole('button', { name: 'Unarchive patient' }).click()
  await expect(page.getByText('Patient restored to the active registry.')).toBeVisible()
  await expect(page.getByText('There are no archived patients matching your search.')).toBeVisible()

  await expect(page.getByRole('navigation', { name: 'Hospital navigation' })
    .getByRole('link', { name: 'Active View' })).toHaveCount(0)
  await page.getByRole('link', { name: 'Back to Patients' }).click()
  await expect(page).toHaveURL(/\/patients$/)
  await expect(page.getByRole('heading', { name: 'Patient registry' })).toBeVisible()
  await page.getByRole('textbox', { name: 'Search by patient name or phone' }).fill(phone)
  await expect(page.getByText(correctedName)).toBeVisible()
  await page.getByRole('button', { name: 'Details' }).click()
  await page.getByRole('dialog', { name: 'Patient details' })
    .getByRole('button', { name: 'Edit patient details' }).click()
  const patientEditor = page.getByRole('dialog', { name: 'Edit patient details' })
  const updatedName = 'E2E Active Corrected ' + unique
  await patientEditor.locator('input').first().fill(updatedName)
  await patientEditor.getByRole('button', { name: 'Save changes' }).click()
  await expect(page.getByText('Patient details updated.')).toBeVisible()
  await expect(page.getByRole('dialog', { name: 'Patient details' }).getByText(updatedName)).toBeVisible()
  await page.getByRole('dialog', { name: 'Patient details' }).getByRole('button', { name: 'Close' }).click()
  // Redirect old bookmarks without rendering a duplicate Active View page.
  await page.evaluate(() => { window.history.pushState({}, '', '/active'); window.dispatchEvent(new PopStateEvent('popstate')) })
  await expect(page).toHaveURL(/\/patients$/)
  await expect(page.getByRole('heading', { name: 'Patient registry' })).toBeVisible()
  await page.getByRole('textbox', { name: 'Search by patient name or phone' }).fill('DEMO - Layla Hassan')
  await expect(page.getByText('DEMO - Layla Hassan')).toBeVisible()
})

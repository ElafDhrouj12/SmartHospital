import { test, expect } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import path from 'node:path'
import { submitStaffLogin } from './loginHelper'

const localConfig = path.resolve(
  process.cwd(), '../SmartHospital.Backend/src/SmartHospital.API/appsettings.Development.local.json'
)
const staff = JSON.parse(readFileSync(localConfig, 'utf-8')).DevStaffAccounts as
  { Role: string; Email: string; Password: string }[]
const doctor = staff.find(account => account.Role === 'Doctor')
if (!doctor) throw new Error('No local development Doctor configured')

const unique = crypto.randomUUID().replaceAll('-', '').slice(0, 12)
const phone = '555' + unique
const originalName = 'UI E2E ' + unique
const correctedName = 'UI E2E Corrected ' + unique

let temporaryPatientId: string | null = null
test.afterEach(() => {
  // Only remove fictional patient created by this test, not any existing patient record.
  const sql = `DELETE FROM dbo.PatientArchiveEvents WHERE PatientId IN (SELECT Id FROM dbo.Patients WHERE Phone = '${phone}' AND FullName LIKE 'UI E2E%'); DELETE FROM dbo.Patients WHERE Phone = '${phone}' AND FullName LIKE 'UI E2E%';`
  execFileSync('sqlcmd', [
    '-S', '.\\SSQL', '-d', 'SmartHospitalDevelopmentDb', '-E', '-b', '-Q', sql
  ], { stdio: 'pipe', timeout: 15000 })
  if (temporaryPatientId && /^[0-9a-fA-F-]{36}$/.test(temporaryPatientId)) {
    execFileSync('sqlcmd', [
      '-S', '.\\SSQL', '-d', 'SmartHospitalDevelopmentDb', '-E', '-b', '-Q',
      `DELETE FROM dbo.PatientArchiveEvents WHERE PatientId = '${temporaryPatientId}'; DELETE FROM dbo.Patients WHERE Id = '${temporaryPatientId}';`
    ], { stdio: 'pipe', timeout: 15000 })
  }
  temporaryPatientId = null
})

test('Doctor login, create and edit patient, then switch to Arabic RTL', async ({ page }) => {
  test.setTimeout(180000)
  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'Staff sign in' })).toBeVisible()
  await page.locator('input[type="email"]').fill(doctor!.Email)
  await page.locator('input[type="password"]').fill(doctor!.Password)
  await submitStaffLogin(page)

  await expect(page.getByRole('heading', { name: 'Hospital Overview' })).toBeVisible()
  await page.getByRole('navigation', { name: 'Hospital navigation' }).getByRole('link', { name: 'Patients' }).click()
  await expect(page.getByRole('heading', { name: 'Patient registry' })).toBeVisible()
  await expect(page.getByRole('table')).toBeVisible()
  await page.getByRole('button', { name: 'Cards' }).click()
  await expect(page.getByRole('table')).toHaveCount(0)
  await expect(page.locator('article').first()).toBeVisible()
  await page.getByRole('button', { name: 'Table' }).click()
  await expect(page.getByRole('table')).toBeVisible()
  await page.getByRole('button', { name: 'Register patient' }).click()

  const form = page.getByRole('dialog', { name: 'Register patient' })
  await form.locator('input').first().fill(originalName)
  await form.locator('input[type="tel"]').first().fill(phone)
  await form.getByRole('button', { name: 'Save patient' }).click()
  await expect(page.getByText('Patient registered successfully.')).toBeVisible()

  const detail = page.getByRole('dialog', { name: 'Patient details' })
  await expect(detail.getByText(originalName)).toBeVisible()
  await detail.getByRole('button', { name: 'Edit patient details' }).click()
  const editForm = page.getByRole('dialog', { name: 'Edit patient details' })
  await editForm.locator('input').first().fill(correctedName)
  await editForm.getByRole('button', { name: 'Save changes' }).click()
  await expect(page.getByText('Patient details updated.')).toBeVisible()
  await expect(page.getByRole('dialog', { name: 'Patient details' }).getByText(correctedName)).toBeVisible()

  const afterEdit = page.getByRole('dialog', { name: 'Patient details' })
  await expect(afterEdit.getByRole('button', { name: 'Archive profile' })).toHaveCount(0)
  await expect(page.getByRole('navigation', { name: 'Hospital navigation' }).getByRole('link', { name: 'Archive View' })).toHaveCount(0)
  await afterEdit.getByRole('button', { name: 'Close' }).click()
  await page.getByRole('button', { name: 'Language' }).click()
  await expect(page.locator('html')).toHaveAttribute('lang', 'ar')
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl')
})

test('Receptionist can search and register patients but cannot edit existing profiles or access archive', async ({ page }) => {
  test.setTimeout(180000)
  const receptionist = staff.find(account => account.Role === 'Receptionist')
  if (!receptionist) throw new Error('No local development Receptionist configured')
  await page.goto('/')
  await page.locator('input[type="email"]').fill(receptionist.Email)
  await page.locator('input[type="password"]').fill(receptionist.Password)
  await submitStaffLogin(page)
  await expect(page.getByRole('heading', { name: 'Hospital Overview' })).toBeVisible()
  await page.getByRole('navigation', { name: 'Hospital navigation' })
    .getByRole('link', { name: 'Patients' }).click()
  await expect(page.getByRole('heading', { name: 'Patient registry' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Register patient' })).toBeVisible()
  await expect(page.getByRole('navigation', { name: 'Hospital navigation' })
    .getByRole('link', { name: 'Archive View' })).toHaveCount(0)
  // SPA route redirects /active into the ordinary patient registry, including for non-admins.
  await page.evaluate(() => { window.history.pushState({}, '', '/active'); window.dispatchEvent(new PopStateEvent('popstate')) })
  await expect(page).toHaveURL(/\/patients$/)
  await expect(page.getByRole('heading', { name: 'Patient registry' })).toBeVisible()
  await page.evaluate(() => { window.history.pushState({}, '', '/archive'); window.dispatchEvent(new PopStateEvent('popstate')) })
  await expect(page.getByText('Only administrators may access the patient archive.')).toBeVisible()
  await page.getByRole('navigation', { name: 'Hospital navigation' })
    .getByRole('link', { name: 'Patients' }).click()
  await expect(page.getByRole('link', { name: 'Archived patients' })).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Register patient' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Unidentified emergency patient' })).toHaveCount(0)
  await page.getByRole('textbox', { name: 'Search by patient name or phone' }).fill('E2E-NotFound')
  await expect(page.getByText('No registered patients match your search.')).toBeVisible()
})

test('Nurse completes a temporary patient and Admin archives it without losing read access', async ({ page }) => {
  test.setTimeout(180000)
  const nurse = staff.find(account => account.Role === 'Nurse')
  const admin = staff.find(account => account.Role === 'Admin')
  if (!nurse || !admin) throw new Error('Missing nurse/admin development accounts')

  await page.goto('/')
  await page.locator('input[type="email"]').fill(nurse.Email)
  await page.locator('input[type="password"]').fill(nurse.Password)
  await submitStaffLogin(page)
  await page.getByRole('navigation', { name: 'Hospital navigation' }).getByRole('link', { name: 'Patients' }).click()

  page.once('dialog', dialog => void dialog.accept())
  await page.getByRole('button', { name: 'Unidentified emergency patient' }).click()
  await expect(page.getByText('Temporary emergency patient created. Complete identity when known.')).toBeVisible()
  const details = page.getByRole('dialog', { name: 'Patient details' })
  temporaryPatientId = await details.getAttribute('data-patient-id')
  expect(temporaryPatientId).toMatch(/^[0-9a-fA-F-]{36}$/)

  await details.getByRole('button', { name: 'Complete identification' }).click()
  const form = page.getByRole('dialog', { name: 'Edit patient details' })
  await form.locator('input').first().fill('UI E2E Identified ' + unique)
  await form.locator('input[type="tel"]').first().fill(phone)
  await form.locator('input[type="checkbox"]').check()
  await form.getByRole('button', { name: 'Save changes' }).click()
  await expect(page.getByText('Patient identification completed.')).toBeVisible()
  await expect(page.getByRole('dialog', { name: 'Patient details' })
    .getByText('UI E2E Identified ' + unique)).toBeVisible()
  await expect(page.getByRole('dialog', { name: 'Patient details' }).getByRole('button', { name: 'Archive profile' })).toHaveCount(0)
  await page.getByRole('dialog', { name: 'Patient details' })
    .getByRole('button', { name: 'Close' }).click()

  // Separate tab: avoid stale Nurse requests affecting the Admin session.
  const adminPage = await page.context().newPage()
  await adminPage.goto('/')
  await adminPage.locator('input[type="email"]').fill(admin.Email)
  await adminPage.locator('input[type="password"]').fill(admin.Password)
  await submitStaffLogin(adminPage)
  await expect(adminPage.getByRole('heading', { name: 'Hospital Overview' })).toBeVisible()
  await adminPage.getByRole('navigation', { name: 'Hospital navigation' })
    .getByRole('link', { name: 'Patients' }).click()
  await adminPage.getByRole('textbox', { name: 'Search by patient name or phone' }).fill(phone)
  await expect(adminPage.getByText('UI E2E Identified ' + unique)).toBeVisible()
  await adminPage.getByRole('button', { name: 'Details' }).click()

  adminPage.once('dialog', dialog => void dialog.accept())
  await adminPage.getByRole('dialog', { name: 'Patient details' })
    .getByRole('button', { name: 'Archive profile' }).click()
  await expect(adminPage.getByText('Patient archived. Existing history has been preserved.')).toBeVisible()

  await adminPage.getByRole('link', { name: 'Archived patients' }).click()
  await adminPage.getByRole('textbox', { name: 'Search archived patients by name or phone' }).fill(phone)
  await expect(adminPage.getByText('UI E2E Identified ' + unique)).toBeVisible()
  await adminPage.getByRole('button', { name: 'Details' }).click()
  await expect(adminPage.getByRole('dialog', { name: 'Archived patient details' })
    .getByText('Archived', { exact: true })).toBeVisible()
})

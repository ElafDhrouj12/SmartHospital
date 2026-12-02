import { expect, test } from '@playwright/test'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { submitStaffLogin } from './loginHelper'

const accounts = JSON.parse(readFileSync(path.resolve(
  process.cwd(), '../SmartHospital.Backend/src/SmartHospital.API/appsettings.Development.local.json'
), 'utf8')).DevStaffAccounts as { Role:string; Email:string; Password:string }[]

test('Admin sees Staff, sample rooms and beds, and toggles entered-password visibility', async ({ page }) => {
  test.setTimeout(90000)
  const admin = accounts.find(x => x.Role === 'Admin')!
  await page.goto('/')
  await page.locator('input[type="email"]').fill(admin.Email)
  await page.locator('input[type="password"]').fill(admin.Password)
  await page.getByRole('button',{name:'Show password'}).click()
  await expect(page.locator('input[autocomplete="current-password"]')).toHaveAttribute('type','text')
  await page.getByRole('button',{name:'Hide password'}).click()
  await expect(page.locator('input[autocomplete="current-password"]')).toHaveAttribute('type','password')
  await submitStaffLogin(page)

  const navigation = page.getByRole('navigation',{name:'Hospital navigation'})
  await navigation.getByRole('link',{name:'Staff',exact:true}).click()
  await expect(page.getByRole('heading',{name:'Staff',level:2})).toBeVisible()
  await expect(page.getByRole('table')).toBeVisible()
  await expect(page.getByText('Demo',{exact:true}).first()).toBeVisible()
  await page.getByRole('button',{name:'Cards'}).click()
  await expect(page.getByRole('table')).toHaveCount(0)
  await expect(page.locator('article').first()).toBeVisible()
  await page.locator('article').first().getByRole('button',{name:'Details'}).click()
  await expect(page.getByRole('dialog',{name:'Staff profile'})).toBeVisible()
  await page.getByRole('dialog',{name:'Staff profile'}).getByRole('button',{name:'Close'}).click()
  await page.getByRole('button',{name:'Table'}).click()
  await expect(page.getByRole('table')).toBeVisible()
  await page.getByRole('button',{name:'Details'}).first().click()
  const staffDetails=page.getByRole('dialog',{name:'Staff profile'})
  await expect(staffDetails.getByText('Saved passwords cannot be viewed; use Reset password to assign a new one.')).toBeVisible()
  await staffDetails.getByRole('button',{name:'Close'}).click()
  await page.getByRole('button',{name:'Add staff account'}).click()
  const dialog = page.getByRole('dialog',{name:'Add staff account'})
  await dialog.getByLabel('New password').fill('DemoSecure!123456')
  await dialog.getByRole('button',{name:'Show password'}).click()
  await expect(dialog.getByLabel('New password')).toHaveAttribute('type','text')
  await dialog.getByRole('button',{name:'Hide password'}).click()
  await expect(dialog.getByLabel('New password')).toHaveAttribute('type','password')
  await dialog.getByRole('button',{name:'Close'}).click()

  await navigation.getByRole('link',{name:'Departments'}).click()
  await expect(page.getByText('DEMO - Emergency',{exact:true})).toBeVisible()
  await navigation.getByRole('link',{name:'Rooms'}).click()
  await expect(page.getByRole('heading',{name:'ER-01'})).toBeVisible()
  await expect(page.getByRole('button',{name:'Add room'})).toBeVisible()
  await navigation.getByRole('link',{name:'Beds'}).click()
  await expect(page.getByRole('heading',{name:'BED-01'}).first()).toBeVisible()
  await expect(page.getByRole('button',{name:'Add bed'})).toBeVisible()
})

test('Doctor cannot access facility management navigation',async ({page})=>{
  test.setTimeout(90000)
  const doctor = accounts.find(x => x.Role === 'Doctor')!
  await page.goto('/')
  await page.locator('input[type="email"]').fill(doctor.Email)
  await page.locator('input[type="password"]').fill(doctor.Password)
  await submitStaffLogin(page)
  const navigation = page.getByRole('navigation',{name:'Hospital navigation'})
  await expect(navigation.getByRole('link',{name:'Departments'})).toHaveCount(0)
  await expect(navigation.getByRole('link',{name:'Rooms'})).toHaveCount(0)
  await expect(navigation.getByRole('link',{name:'Beds'})).toHaveCount(0)
  await page.evaluate(() => { window.history.pushState({},'', '/rooms'); window.dispatchEvent(new PopStateEvent('popstate')) })
  await expect(page.getByText('Only administrators may manage departments, rooms and beds.')).toBeVisible()
})

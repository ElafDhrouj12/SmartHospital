import { test, expect } from '@playwright/test'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { submitStaffLogin } from './loginHelper'

const accounts=JSON.parse(readFileSync(path.resolve(process.cwd(),
  '../SmartHospital.Backend/src/SmartHospital.API/appsettings.Development.local.json'),'utf8'))
  .DevStaffAccounts as {Role:string;Email:string;Password:string}[]

test('Admin can switch light/dark and browse every Archive View category',async({page})=>{
  test.setTimeout(120000)
  const admin=accounts.find(x=>x.Role==='Admin')!
  await page.goto('/')
  await page.getByRole('button',{name:'Dark mode'}).click()
  await expect(page.locator('html')).toHaveAttribute('data-theme','dark')
  const loginSurface=await page.locator('div.bg-white').first().evaluate(el=>getComputedStyle(el).backgroundColor)
  expect(loginSurface).not.toBe('rgb(255, 255, 255)')
  await page.locator('input[type="email"]').fill(admin.Email)
  await page.locator('input[type="password"]').fill(admin.Password)
  await submitStaffLogin(page)
  const navigation=page.getByRole('navigation',{name:'Hospital navigation'})
  await expect(page.locator('html')).toHaveAttribute('data-theme','dark')
  await navigation.getByRole('link',{name:'Archive View'}).click()
  const tabs=page.getByRole('navigation',{name:'Archive record categories'})
  for(const name of ['Staff','Doctors','Nurses','Departments','Rooms','Beds']){
    await tabs.getByRole('button',{name,exact:true}).click()
    await expect(tabs.getByRole('button',{name,exact:true})).toHaveAttribute('aria-current','page')
    await expect(page.getByRole('button',{name:'Table'})).toBeVisible()
    await page.getByRole('button',{name:'Cards'}).click()
    await expect(page.getByRole('button',{name:'Cards'})).toHaveAttribute('aria-pressed','true')
  }
  await tabs.getByRole('button',{name:'Patients'}).click()
  await expect(page.getByRole('heading',{name:'Archived patient records'})).toBeVisible()
  await page.getByRole('button',{name:'Light mode'}).click()
  await expect(page.locator('html')).toHaveAttribute('data-theme','light')
  const lightSurface=await page.locator('aside.bg-white').evaluate(el=>getComputedStyle(el).backgroundColor)
  expect(lightSurface).toBe('rgb(255, 255, 255)')
  await page.reload()
  await expect(page.locator('html')).toHaveAttribute('data-theme','light')
})

test('Admin role filter, suite details, and department-scoped rooms/beds',async({page})=>{
  test.setTimeout(120000)
  const admin=accounts.find(x=>x.Role==='Admin')!
  await page.goto('/')
  await page.locator('input[type="email"]').fill(admin.Email)
  await page.locator('input[type="password"]').fill(admin.Password)
  await submitStaffLogin(page)
  const navigation=page.getByRole('navigation',{name:'Hospital navigation'})

  await navigation.getByRole('link',{name:'Staff',exact:true}).click()
  await page.getByRole('combobox',{name:'Filter by role'}).selectOption('Doctor')
  await expect(page.getByRole('table')).toBeVisible()
  const filteredRoles=await page.locator('tbody tr td:nth-child(2)').allTextContents()
  expect(filteredRoles.length).toBeGreaterThan(0)
  expect(filteredRoles.every(value=>value.trim()==='Doctor')).toBeTruthy()
  await page.getByRole('combobox',{name:'Filter by role'}).selectOption('Nurse')
  const nurseRoles=await page.locator('tbody tr td:nth-child(2)').allTextContents()
  expect(nurseRoles.length).toBeGreaterThan(0)
  expect(nurseRoles.every(value=>value.trim()==='Nurse')).toBeTruthy()

  await navigation.getByRole('link',{name:'Rooms'}).click()
  await page.getByRole('combobox',{name:'Filter by department'}).selectOption({label:'DEMO - General Medicine'})
  const suite=page.locator('article').filter({hasText:'GM-102'})
  await expect(suite).toBeVisible()
  await expect(suite.getByText('Suite:')).toBeVisible()
  await expect(suite.getByText('Yes',{exact:true})).toBeVisible()
  await expect(page.locator('article').filter({hasText:'ER-01'})).toHaveCount(0)
  await page.getByRole('button',{name:'Add room'}).click()
  await expect(page.getByRole('dialog').getByLabel('Suite')).toBeVisible()
  await page.getByRole('dialog').getByRole('button',{name:'Close'}).click()

  await navigation.getByRole('link',{name:'Beds'}).click()
  await page.getByRole('combobox',{name:'Filter by department'}).selectOption({label:'DEMO - Emergency'})
  await expect(page.locator('article').filter({hasText:'ER-01'}).first()).toBeVisible()
  await expect(page.locator('article').filter({hasText:'GM-102'})).toHaveCount(0)
  await expect(page.locator('article').first().getByText('DEMO - Emergency')).toBeVisible()
})

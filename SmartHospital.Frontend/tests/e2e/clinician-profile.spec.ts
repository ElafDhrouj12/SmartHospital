import {test,expect} from '@playwright/test'
import {readFileSync} from 'node:fs'
import path from 'node:path'
import {submitStaffLogin} from './loginHelper'

const accounts=JSON.parse(readFileSync(path.resolve(process.cwd(),
 '../SmartHospital.Backend/src/SmartHospital.API/appsettings.Development.local.json'),'utf8'))
 .DevStaffAccounts as {Role:string;Email:string;Password:string}[]

async function login(page:import('@playwright/test').Page,role:string){
 const account=accounts.find(x=>x.Role===role)!
 await page.goto('/')
 await page.locator('input[type="email"]').fill(account.Email)
 await page.locator('input[type="password"]').fill(account.Password)
 await submitStaffLogin(page)
 await expect(page.getByRole('heading',{name:'Hospital Overview'})).toBeVisible()
}

for(const role of ['Doctor','Nurse']){
 test(`${role} sees own shifts, referred cases, treated cases and leave request`,async({page})=>{
  await login(page,role)
  if(role==='Doctor')await expect(page.getByRole('navigation',{name:'Hospital navigation'}).getByRole('link',{name:'Case Referrals'})).toHaveCount(0)
  await page.getByRole('navigation',{name:'Hospital navigation'}).getByRole('link',{name:'My Profile'}).click()
  const tabs=page.getByRole('tablist',{name:'Profile tabs'})
  await expect(tabs.getByRole('tab',{name:'My shifts'})).toBeVisible()
  await expect(tabs.getByRole('tab',{name:'Referred cases'})).toBeVisible()
  await expect(tabs.getByRole('tab',{name:'Treated cases'})).toBeVisible()
  await tabs.getByRole('tab',{name:'Referred cases'}).click()
  await expect(tabs.getByRole('tab',{name:'Referred cases'})).toHaveAttribute('aria-selected','true')
  await expect(page.getByRole('heading',{name:'Request leave'})).toHaveCount(0)
  await tabs.getByRole('tab',{name:'Treated cases'}).click()
  await expect(tabs.getByRole('tab',{name:'Treated cases'})).toHaveAttribute('aria-selected','true')
  await expect(page.getByRole('heading',{name:'Request leave'})).toHaveCount(0)
  await tabs.getByRole('tab',{name:'My shifts'}).click()
  await expect(page.getByRole('heading',{name:'Request leave'})).toHaveCount(0)
  await expect(page.getByRole('button',{name:'Submit leave request'})).toHaveCount(0)
  await expect(tabs.getByRole('tab')).toHaveCount(4)
  await expect(tabs.getByRole('tab',{name:'Clinical profile'})).toHaveCount(0)
  await tabs.getByRole('tab',{name:'Request leave'}).click()
  await expect(tabs.getByRole('tab',{name:'Request leave'})).toHaveAttribute('aria-selected','true')
  await expect(page.getByRole('heading',{name:'Request leave'})).toBeVisible()
  await expect(page.getByRole('button',{name:'Submit leave request'})).toBeVisible()
 })
}

test('Admin can manage referrals and nurse shifts',async({page})=>{
 test.setTimeout(140000)
 await login(page,'Admin')
 const nav=page.getByRole('navigation',{name:'Hospital navigation'})
 await nav.getByRole('link',{name:'Case Referrals'}).click()
 await expect(page.getByRole('heading',{name:'Refer a patient case'})).toBeVisible()
 await expect(page.getByRole('heading',{name:'Nurse shift management'})).toBeVisible()
 await expect(page.getByRole('button',{name:'Assign case and notify'})).toBeVisible()
})

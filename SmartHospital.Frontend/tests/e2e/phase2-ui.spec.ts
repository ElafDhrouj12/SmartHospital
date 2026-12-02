import {test,expect} from '@playwright/test'
import {readFileSync} from 'node:fs'
import path from 'node:path'
import {submitStaffLogin} from './loginHelper'

const accounts=JSON.parse(readFileSync(path.resolve(process.cwd(),
  '../SmartHospital.Backend/src/SmartHospital.API/appsettings.Development.local.json'),'utf8'))
  .DevStaffAccounts as {Role:string;Email:string;Password:string}[]

async function signIn(page:import('@playwright/test').Page,role:string){
  const account=accounts.find(x=>x.Role===role)!
  await page.goto('/')
  await page.locator('input[type="email"]').fill(account.Email)
  await page.locator('input[type="password"]').fill(account.Password)
  await submitStaffLogin(page)
  await expect(page.getByRole('heading',{name:'Hospital Overview'})).toBeVisible()
}

test('Admin opens leave review, scheduling, profile and notification inbox',async({page})=>{
  test.setTimeout(140000)
  await signIn(page,'Admin')
  const nav=page.getByRole('navigation',{name:'Hospital navigation'})
  await expect(nav.getByRole('link',{name:'My Profile'})).toBeVisible()
  await expect(nav.getByRole('link',{name:'Leave Requests'})).toBeVisible()
  await expect(nav.getByRole('link',{name:'Doctor Scheduling'})).toBeVisible()
  await page.getByRole('button',{name:'Notifications'}).click()
  await expect(page.getByRole('dialog',{name:'Notifications'})).toBeVisible()
  await page.getByRole('dialog',{name:'Notifications'}).getByRole('button',{name:'Close'}).click()
  await nav.getByRole('link',{name:'My Profile'}).click()
  await expect(page.getByRole('heading',{name:'My Profile',level:2})).toBeVisible()
  await expect(page.getByRole('button',{name:'Submit leave request'})).toBeVisible()
  await nav.getByRole('link',{name:'Leave Requests'}).click()
  await expect(page.getByRole('heading',{name:'Leave Requests',level:2})).toBeVisible()
  await nav.getByRole('link',{name:'Doctor Scheduling'}).click()
  await expect(page.getByRole('heading',{name:'Doctor Scheduling',level:2})).toBeVisible()
  await expect(page.getByRole('combobox',{name:'Select doctor'})).toBeVisible()
  await page.getByRole('combobox',{name:'Select doctor'}).selectOption({index:1})
  await expect(page.getByRole('heading',{name:/Weekly shifts/})).toBeVisible()
  await expect(page.getByRole('button',{name:'Add shift'})).toBeVisible()
})

test('Doctor can submit personal leave but cannot access Admin approvals',async({page})=>{
  test.setTimeout(140000)
  await signIn(page,'Doctor')
  const nav=page.getByRole('navigation',{name:'Hospital navigation'})
  await expect(nav.getByRole('link',{name:'Leave Requests'})).toHaveCount(0)
  await expect(nav.getByRole('link',{name:'Staff',exact:true})).toHaveCount(0)
  await nav.getByRole('link',{name:'My Profile'}).click()
  await expect(page.getByRole('heading',{name:'My Profile',level:2})).toBeVisible()
  await expect(page.getByRole('textbox',{name:'Reason for leave'})).toHaveCount(0)
  await page.getByRole('tablist',{name:'Profile tabs'}).getByRole('tab',{name:'Request leave'}).click()
  await expect(page.getByRole('textbox',{name:'Reason for leave'})).toBeVisible()
  await nav.getByRole('link',{name:'Doctor Scheduling'}).click()
  await expect(page.getByRole('button',{name:'Add shift'})).toHaveCount(0)
  await page.evaluate(()=>{window.history.pushState({},'', '/leave');window.dispatchEvent(new PopStateEvent('popstate'))})
  await expect(page.getByRole('alert')).toBeVisible()
})

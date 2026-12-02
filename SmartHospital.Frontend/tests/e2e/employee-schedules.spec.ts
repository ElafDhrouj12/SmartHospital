import {test,expect} from '@playwright/test'
import {readFileSync} from 'node:fs'
import path from 'node:path'
import {submitStaffLogin} from './loginHelper'
const accounts=JSON.parse(readFileSync(path.resolve(process.cwd(),'../SmartHospital.Backend/src/SmartHospital.API/appsettings.Development.local.json'),'utf8')).DevStaffAccounts as {Role:string;Email:string;Password:string}[]
test('Admin schedules by role and submits valid TimeOnly values',async({page})=>{
 const a=accounts.find(x=>x.Role==='Admin')!
 await page.goto('/')
 await page.locator('input[type=email]').fill(a.Email)
 await page.locator('input[type=password]').fill(a.Password)
 await submitStaffLogin(page)
 await page.getByRole('navigation',{name:'Hospital navigation'}).getByRole('link',{name:'Doctor Scheduling'}).click()
 const panel=page.getByRole('region',{name:'Employee working hours'})
 for(const [name,single] of [['Doctors','doctor'],['Nurses','nurse'],['Receptionists','receptionist'],['Administrators','administrator']]){
  await panel.getByRole('tab',{name:new RegExp('^'+name)}).click()
  await expect(panel.getByRole('heading',{name:'Add a work schedule for '+name.toLowerCase()})).toBeVisible()
  const select=panel.getByRole('combobox',{name:'Select '+single})
  await expect(select.locator('option').nth(1)).toBeAttached()
 }
 await panel.getByRole('combobox',{name:'Select administrator'}).selectOption({index:1})
 const add=panel.getByRole('button',{name:'Add working hours'})
 await expect(add).toBeEnabled()
 const uid=await panel.getByRole('combobox',{name:'Select administrator'}).inputValue()
 // Use a free interval from the displayed schedule; clean up only the created record.
 const occupied=await panel.locator('div.flex.flex-wrap.items-center.gap-3').allTextContents()
 const days=['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday']
 const day=days.findIndex(d=>!occupied.some(x=>x.startsWith(d)))
 test.skip(day<0,'No completely free day in selected test schedule')
 await panel.getByRole('combobox',{name:'Weekday'}).selectOption(String(day))
 await panel.locator('input[type=time]').nth(0).fill('06:11')
 await panel.locator('input[type=time]').nth(1).fill('06:22')
 const pending=page.waitForResponse(r=>r.url().endsWith('/api/employee-shifts/'+uid)&&r.request().method()==='POST')
 await add.click()
 const response=await pending
 expect(response.status()).toBe(200)
 const body=await response.json()
 try {
  expect(response.request().postDataJSON()).toMatchObject({startTime:'06:11:00',endTime:'06:22:00'})
  await expect(panel.getByText(/06:11.*06:22/)).toBeVisible()
 } finally {
  const headers=await response.request().allHeaders()
  const result=await page.request.delete(response.url()+'/'+body.id,{headers:{authorization:headers.authorization},params:{rowVersion:body.rowVersion}})
  expect(result.status()).toBe(204)
 }
})

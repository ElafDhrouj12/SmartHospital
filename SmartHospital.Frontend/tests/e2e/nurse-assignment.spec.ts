import {test,expect} from '@playwright/test'
import {readFileSync} from 'node:fs'
import path from 'node:path'
const accounts=JSON.parse(readFileSync(path.resolve(process.cwd(),'../SmartHospital.Backend/src/SmartHospital.API/appsettings.Development.local.json'),'utf8')).DevStaffAccounts as {Role:string;Email:string}[]
test('Admin assigns nurse to department and doctor; nurse sees assignment',async({page,browser})=>{
 await page.goto('/')
 await page.getByRole('region',{name:'Development quick login'}).getByRole('button',{name:'Admin',exact:true}).click()
 await expect(page.getByRole('heading',{name:'Hospital Overview'})).toBeVisible()
 await page.getByRole('navigation',{name:'Hospital navigation'}).getByRole('link',{name:'Doctor Scheduling'}).click()
 const panel=page.getByRole('region',{name:'Employee working hours'})
 await panel.getByRole('tab',{name:/^Nurses/}).click()
 const nurse=panel.getByRole('combobox',{name:'Select nurse'})
 await expect(nurse.locator('option').nth(1)).toBeAttached()
 const opts=await nurse.locator('option').evaluateAll(xs=>xs.slice(1).map(x=>({id:(x as HTMLOptionElement).value,name:x.textContent??''})))
 const staffResponse=await page.request.get('http://localhost:5128/api/staff')
 expect(staffResponse.status()).toBe(401)
 const target=opts.find(x=>x.name.toLowerCase().includes('nurse'))??opts[0]
 await nurse.selectOption(target.id)
 const add=panel.getByRole('button',{name:'Add working hours'})
 await expect(add).toBeEnabled()
 const dept=panel.getByRole('combobox',{name:'Department',exact:true})
 const doc=panel.getByRole('combobox',{name:'Supervising doctor'})
 await expect(dept.locator('option').nth(1)).toBeAttached()
 let selected=false
 const depOptions=await dept.locator('option').evaluateAll(xs=>xs.slice(1).map(x=>(x as HTMLOptionElement).value))
 for(const id of depOptions){
  await dept.selectOption(id)
  if(await doc.locator('option').count()>1){await doc.selectOption({index:1});selected=true;break}
 }
 test.skip(!selected,'No active doctor linked to a department')
 const departmentName=await dept.locator('option:checked').textContent()
 const doctorName=await doc.locator('option:checked').textContent()
 const occupied=await panel.locator('div.flex.flex-wrap.items-center.gap-3').allTextContents()
 const days=['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday']
 const day=days.findIndex(d=>!occupied.some(x=>x.startsWith(d)))
 test.skip(day<0,'No free day')
 await panel.getByRole('combobox',{name:'Weekday'}).selectOption(String(day))
 await panel.locator('input[type=time]').nth(0).fill('06:31')
 await panel.locator('input[type=time]').nth(1).fill('06:42')
 const pending=page.waitForResponse(r=>r.url().endsWith('/api/employee-shifts/'+target.id)&&r.request().method()==='POST')
 await add.click()
 const response=await pending
 expect(response.status()).toBe(200)
 const body=await response.json()
 const headers=await response.request().allHeaders()
 try{
  expect(body.departmentName).toBe(departmentName)
  expect(body.doctorName).toBe(doctorName)
  await expect(panel.getByText(/06:31.*06:42/)).toBeVisible()
  const context=await browser.newContext()
  try{
   const p=await context.newPage()
   await p.goto('http://127.0.0.1:5173/')
   const login=p.waitForResponse(r=>r.url().endsWith('/api/auth/dev-login')&&r.request().method()==='POST')
   await p.getByRole('region',{name:'Development quick login'}).getByRole('button',{name:'Nurse',exact:true}).click()
   const session=await (await login).json()
   const me=await p.request.get('http://localhost:5128/api/auth/me',{headers:{authorization:'Bearer '+session.accessToken}})
   if((await me.json()).id===target.id){
    await p.getByRole('navigation',{name:'Hospital navigation'}).getByRole('link',{name:'My Profile'}).click()
    await expect(p.getByText(/06:31.*06:42/)).toBeVisible()
    await expect(p.getByText('Department: '+departmentName,{exact:false})).toBeVisible()
   }else{
    const mine=await p.request.get('http://localhost:5128/api/employee-shifts/mine',{headers:{authorization:'Bearer '+session.accessToken}})
    expect((await mine.json()).some((x:{id:string})=>x.id===body.id)).toBe(false)
   }
  }finally{await context.close()}
 }finally{
  expect((await page.request.delete(response.url()+'/'+body.id,{headers:{authorization:headers.authorization},params:{rowVersion:body.rowVersion}})).status()).toBe(204)
 }
})

import {test,expect} from '@playwright/test'
import {readFileSync} from 'node:fs'
import path from 'node:path'
const accounts=JSON.parse(readFileSync(path.resolve(process.cwd(),'../SmartHospital.Backend/src/SmartHospital.API/appsettings.Development.local.json'),'utf8')).DevStaffAccounts as {Role:string;Email:string;Password:string}[]
test('Role-specific fields and receptionist notification',async({page})=>{
 test.setTimeout(100000)
 const base='http://localhost:5128'
 await page.goto('/')
 const logged=page.waitForResponse(r=>r.url().endsWith('/api/auth/dev-login')&&r.request().method()==='POST')
 await page.getByRole('region',{name:'Development quick login'}).getByRole('button',{name:'Admin',exact:true}).click()
 const adminResponse=await logged
 expect(adminResponse.status()).toBe(200)
 const admin={authorization:'Bearer '+(await adminResponse.json()).accessToken}
 await page.getByRole('navigation',{name:'Hospital navigation'}).getByRole('link',{name:'Doctor Scheduling'}).click()
 const panel=page.getByRole('region',{name:'Employee working hours'})
 for(const [category,single,department,supervisor] of [['Doctors','doctor',1,0],['Nurses','nurse',1,1],['Receptionists','receptionist',0,0]] as const){
  await panel.getByRole('tab',{name:new RegExp('^'+category)}).click()
  const select=panel.getByRole('combobox',{name:'Select '+single})
  await expect(select.locator('option').nth(1)).toBeAttached()
  await select.selectOption({index:1})
  await expect(panel.getByRole('combobox',{name:'Department',exact:true})).toHaveCount(department)
  await expect(panel.getByRole('combobox',{name:'Supervising doctor'})).toHaveCount(supervisor)
 }
 const account=accounts.find(a=>a.Role==='Receptionist')!
 const login=await page.request.post(base+'/api/auth/login',{data:{email:account.Email,password:account.Password}})
 expect(login.status()).toBe(200)
 const own={authorization:'Bearer '+(await login.json()).accessToken}
 const me=await (await page.request.get(base+'/api/auth/me',{headers:own})).json()
 const url=base+'/api/employee-shifts/'+me.id
 const existing=await (await page.request.get(url,{headers:admin})).json()
 let slot:{dayOfWeek:number;startTime:string;endTime:string}|undefined
 for(let day=0;day<7&&!slot;day++)for(let hour=1;hour<23&&!slot;hour++){
  const startTime=String(hour).padStart(2,'0')+':23:00',endTime=String(hour).padStart(2,'0')+':33:00'
  if(!existing.some((x:any)=>x.dayOfWeek===day&&x.startTime<endTime&&x.endTime>startTime))slot={dayOfWeek:day,startTime,endTime}
 }
 expect(slot).toBeTruthy()
 const res=await page.request.post(url,{headers:admin,data:slot})
 expect(res.status()).toBe(200)
 const shift=await res.json()
 try{
  const notifications=await page.request.get(base+'/api/scheduling/notifications',{headers:own})
  expect(notifications.status()).toBe(200)
  expect((await notifications.json()).some((x:any)=>x.relatedEntityId===shift.id&&x.type==='WorkScheduleAdded')).toBe(true)
  const personal=await page.request.get(base+'/api/employee-shifts/mine',{headers:own})
  expect((await personal.json()).some((x:any)=>x.id===shift.id)).toBe(true)
 }finally{
  expect((await page.request.delete(url+'/'+shift.id,{headers:admin,params:{rowVersion:shift.rowVersion}})).status()).toBe(204)
 }
})

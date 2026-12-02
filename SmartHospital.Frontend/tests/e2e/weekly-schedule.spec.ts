import {test,expect} from '@playwright/test'
test('Weekly editor saves two days, notes, edits, removals and private notifications',async({page,browser})=>{
 const base='http://localhost:5128'
 await page.goto('/')
 const login=page.waitForResponse(r=>r.url().endsWith('/api/auth/dev-login')&&r.request().method()==='POST')
 await page.getByRole('region',{name:'Development quick login'}).getByRole('button',{name:'Admin',exact:true}).click()
 const response=await login;expect(response.status()).toBe(200)
 const session=await response.json();const auth={authorization:'Bearer '+session.accessToken}
 const me=await (await page.request.get(base+'/api/auth/me',{headers:auth})).json()
 const url=base+'/api/employee-shifts/'+me.id
 const original=await (await page.request.get(url,{headers:auth})).json()
 const free=[0,1,2,3,4,5,6].filter(d=>!original.some((x:any)=>x.dayOfWeek===d))
 expect(free.length).toBeGreaterThanOrEqual(2)
 const days=['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday']
 await page.getByRole('navigation',{name:'Hospital navigation'}).getByRole('link',{name:'Doctor Scheduling'}).click()
 const panel=page.getByRole('region',{name:'Employee working hours'})
 await panel.getByRole('tab',{name:/^Administrators/}).click()
 const select=panel.getByRole('combobox',{name:'Select administrator'})
 await expect(select.locator('option').nth(1)).toBeAttached()
 await select.selectOption(me.id)
 const a=panel.getByRole('region',{name:days[free[0]],exact:true})
 const b=panel.getByRole('region',{name:days[free[1]],exact:true})
 await a.getByRole('button',{name:'Add shift'}).click()
 await b.getByRole('button',{name:'Add shift'}).click()
 await a.getByRole('textbox',{name:'Notes (optional)'}).fill('Weekly E2E note')
 let ids:string[]=[]
 async function save(){
  const pending=page.waitForResponse(r=>r.url()===url+'/week'&&r.request().method()==='PUT')
  await panel.getByRole('button',{name:'Save weekly schedule'}).click()
  const res=await pending;expect(res.status(),await res.text()).toBe(200)
  await expect(panel.getByRole('status')).toContainText('Weekly schedule saved')
  return res.json()
 }
 try{
  const first=await save()
  const added=first.filter((x:any)=>!original.some((o:any)=>o.id===x.id))
  ids=added.map((x:any)=>x.id);expect(ids.length).toBe(2)
  expect(added.find((x:any)=>x.dayOfWeek===free[0]).notes).toBe('Weekly E2E note')
  expect(added.find((x:any)=>x.dayOfWeek===free[1]).notes).toBeNull()
  await a.getByRole('textbox',{name:'Notes (optional)'}).fill('Updated weekly note')
  await b.getByRole('button',{name:'Remove shift'}).click()
  const second=await save()
  expect(second.find((x:any)=>x.id===ids[0])?.notes??second.find((x:any)=>x.dayOfWeek===free[0])?.notes).toBe('Updated weekly note')
  expect(second.some((x:any)=>x.dayOfWeek===free[1])).toBe(false)
  const inbox=await (await page.request.get(base+'/api/scheduling/notifications',{headers:auth})).json()
  for(const type of ['WorkScheduleAdded','WorkScheduleUpdated','WorkScheduleRemoved'])expect(inbox.some((x:any)=>ids.includes(x.relatedEntityId)&&x.type===type)).toBe(true)
  await page.getByRole('navigation',{name:'Hospital navigation'}).getByRole('link',{name:'My Profile'}).click()
  const schedule=page.getByRole('region',{name:'My weekly work schedule'})
  await expect(schedule.getByText('Updated weekly note')).toBeVisible()
  await expect(schedule.getByRole('heading',{name:days[free[1]],exact:true})).toHaveCount(0)
  await expect(schedule.getByRole('heading',{name:days[free[0]],exact:true})).toBeVisible()
 }finally{
  const latest=await (await page.request.get(url,{headers:auth})).json()
  for(const x of latest.filter((x:any)=>ids.includes(x.id)||(!original.some((o:any)=>o.id===x.id)&&x.notes?.includes('weekly note')))){
   await page.request.delete(url+'/'+x.id,{headers:auth,params:{rowVersion:x.rowVersion}})
  }
 }
})

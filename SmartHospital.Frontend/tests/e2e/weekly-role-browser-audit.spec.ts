import {test,expect,type Page} from '@playwright/test'
import {readFileSync} from 'node:fs'
import path from 'node:path'
test('Weekly editor and employee profiles in separate browsers for all three staff roles',async({browser,request})=>{
 test.setTimeout(180000)
 const base='http://localhost:5128'
 const accounts=JSON.parse(readFileSync(path.resolve(process.cwd(),'../SmartHospital.Backend/src/SmartHospital.API/appsettings.Development.local.json'),'utf8')).DevStaffAccounts as {Role:string;Email:string;Password:string}[]
 const contexts:any[]=[],cleanup:{uid:string,id:string}[]=[]
 async function login(role:string){
  const a=accounts.find(x=>x.Role===role)!
  const ctx=await browser.newContext();contexts.push(ctx);const page=await ctx.newPage()
  await page.goto('http://127.0.0.1:5173/')
  await page.locator('input[type=email]').fill(a.Email)
  await page.locator('input[autocomplete=current-password]').fill(a.Password)
  async function submit(){
   const p=page.waitForResponse(r=>r.url().endsWith('/api/auth/login')&&r.request().method()==='POST')
   await page.getByRole('button',{name:'Sign in',exact:true}).click();return p
  }
  let r=await submit();if(r.status()===429){await page.waitForTimeout(62000);r=await submit()}
  expect(r.status(),role+' login').toBe(200);const token=(await r.json()).accessToken,headers={authorization:'Bearer '+token}
  const me=await request.get(base+'/api/auth/me',{headers});expect(me.status()).toBe(200)
  await expect(page.getByRole('navigation',{name:'Hospital navigation'})).toBeVisible()
  return {page,headers,...await me.json(),role}
 }
 let admin:any
 async function get(p:string,headers=admin.headers){const r=await request.get(base+p,{headers});expect(r.status()).toBe(200);return r.json()}
 try{
  admin=await login('Admin')
  const users=[];for(const role of ['Doctor','Nurse','Receptionist'])users.push(await login(role))
  const doctors=await get('/api/doctors'),deps=await get('/api/departments')
  const doctor=doctors.find((x:any)=>x.userId===users[0].id&&x.isActive)
  const dep=doctor.departments.find((x:any)=>deps.some((d:any)=>d.id===x.departmentId&&d.isActive))
  expect(dep).toBeTruthy()
  const days=['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday']
  await admin.page.getByRole('navigation',{name:'Hospital navigation'}).getByRole('link',{name:'Doctor Scheduling'}).click()
  const panel=admin.page.getByRole('region',{name:'Employee working hours'})
  for(const u of users){
   await u.page.getByRole('navigation',{name:'Hospital navigation'}).getByRole('link',{name:'My Profile'}).click()
   await expect(u.page.getByRole('region',{name:'My weekly work schedule'})).toBeVisible()
   await u.page.getByRole('button',{name:'Notifications',exact:true}).click()
   await expect(u.page.getByRole('dialog',{name:'Notifications'})).toBeVisible()
  }
  for(const u of users){
   const url='/api/employee-shifts/'+u.id,old=await get(url)
   const day=days.findIndex((_,i)=>!old.some((x:any)=>x.dayOfWeek===i))
   expect(day,u.role+' blank day needed to avoid touching existing shifts').toBeGreaterThanOrEqual(0)
   const schedule=u.page.getByRole('region',{name:'My weekly work schedule'})
   await expect(schedule.getByRole('heading',{name:days[day],exact:true})).toHaveCount(0)
   const category=u.role==='Receptionist'?'Receptionists':u.role+'s'
   await panel.getByRole('tab',{name:new RegExp('^'+category)}).click()
   const select=panel.getByRole('combobox',{name:'Select '+u.role.toLowerCase()})
   await expect(select.locator('option[value="'+u.id+'"]')).toBeAttached()
   await select.selectOption(u.id)
   const region=panel.getByRole('region',{name:days[day],exact:true})
   await region.getByRole('button',{name:'Add shift'}).click()
   const note='QA browser '+u.role+' '+Date.now()
   await region.getByRole('textbox',{name:'Notes (optional)'}).fill(note)
   if(u.role!=='Receptionist'){
    const ds=region.getByRole('combobox',{name:'Department',exact:true})
    await expect(ds.locator('option[value="'+dep.departmentId+'"]')).toBeAttached()
    await ds.selectOption(dep.departmentId)
   }else await expect(region.getByRole('combobox',{name:'Department',exact:true})).toHaveCount(0)
   if(u.role==='Nurse'){
    const ds=region.getByRole('combobox',{name:'Supervising doctor'})
    await expect(ds.locator('option[value="'+doctor.id+'"]')).toBeAttached()
    await ds.selectOption(doctor.id)
   }else await expect(region.getByRole('combobox',{name:'Supervising doctor'})).toHaveCount(0)
   async function save(){
    const p=admin.page.waitForResponse((r:any)=>r.url().endsWith(url+'/week')&&r.request().method()==='PUT')
    await panel.getByRole('button',{name:'Save weekly schedule'}).click()
    const res=await p;expect(res.status(),await res.text()).toBe(200);return res.json()
   }
   const rows=await save(),item=rows.find((x:any)=>x.notes===note);expect(item).toBeTruthy();cleanup.push({uid:u.id,id:item.id})
   await expect(schedule.getByText(note,{exact:false})).toBeVisible({timeout:8000})
   await expect(schedule.getByRole('heading',{name:days[day],exact:true})).toBeVisible()
   const article=u.page.getByRole('dialog',{name:'Notifications'}).locator('article')
   await expect(article.filter({hasText:'New work schedule'}).first()).toBeVisible()
   console.log('PASS browser weekly save, live personal profile and notification inbox: '+u.role)
   await region.getByRole('textbox',{name:'Notes (optional)'}).fill(note+' edited')
   await save()
   await expect(schedule.getByText(note+' edited',{exact:false})).toBeVisible({timeout:8000})
   await region.getByRole('button',{name:'Remove shift'}).click();await save()
   await expect(schedule.getByRole('heading',{name:days[day],exact:true})).toHaveCount(0,{timeout:8000})
   console.log('PASS browser edit, removal and hidden unscheduled day: '+u.role)
  }
 }finally{
  if(admin)for(const x of cleanup){const rows=await get('/api/employee-shifts/'+x.uid);const item=rows.find((s:any)=>s.id===x.id);if(item)await request.delete(base+'/api/employee-shifts/'+x.uid+'/'+x.id,{headers:admin.headers,params:{rowVersion:item.rowVersion}})}
  for(const ctx of contexts)await ctx.close()
 }
})

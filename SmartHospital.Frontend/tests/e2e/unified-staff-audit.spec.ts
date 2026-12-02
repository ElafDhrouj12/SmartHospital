import {test,expect,type Page} from '@playwright/test'
import {readFileSync} from 'node:fs'
import path from 'node:path'
test.use({actionTimeout:10000,navigationTimeout:15000})
test('Staff-only creation, default weekly assignments, private clinical profiles and emergency routing',async({browser,request})=>{
 test.skip(process.env.SMART_HOSPITAL_STAFF_QA!=='1','Requires explicitly started isolated staff QA servers')
 test.setTimeout(240000)
 const base='http://localhost:5138',site='http://127.0.0.1:5183'
 const cfg=JSON.parse(readFileSync(path.join(process.env.TEMP!,'SmartHospital-StaffQA-20261125/src/SmartHospital.API/appsettings.Development.local.json'),'utf8'))
 expect(cfg.ConnectionStrings.SmartHospitalDb).toContain('SmartHospitalStaffQA_20261125')
 const ctxs:any[]=[],suffix=Date.now(),password='FictionalQA#'+suffix+'aA'
 const roles=['Doctor','Nurse','Receptionist'] as const
 async function login(email:string,pw:string){
  const ctx=await browser.newContext();ctxs.push(ctx);const page=await ctx.newPage();await page.goto(site)
  await page.locator('input[type=email]').fill(email);await page.locator('input[autocomplete=current-password]').fill(pw)
  const submit=async()=>{const p=page.waitForResponse(r=>r.url()===base+'/api/auth/login'&&r.request().method()==='POST');await page.getByRole('button',{name:'Sign in',exact:true}).click();return p}
  let r=await submit();if(r.status()===429){await page.waitForTimeout(62000);r=await submit()}
  expect(r.status()).toBe(200);await expect(page.getByRole('navigation',{name:'Hospital navigation'})).toBeVisible()
  return {page,headers:{authorization:'Bearer '+(await r.json()).accessToken}}
 }
 async function call(method:string,url:string,u:any,data?:any,status=200){const r=await request.fetch(base+url,{method,headers:u.headers,...(data===undefined?{}:{data})});expect(r.status(),method+' '+url+' '+(await r.text()).slice(0,400)).toBe(status);return r.status()===204?null:r.json()}
 async function nav(p:Page,route:string){await p.getByRole('navigation',{name:'Hospital navigation'}).locator('a[href="'+route+'"]').click()}
 async function response(p:Page,url:string,method:string,action:()=>Promise<void>,status=200){const pending=p.waitForResponse(r=>r.url()===base+url&&r.request().method()===method);await action();const r=await pending;expect(r.status(),await r.text()).toBe(status);return r.json()}
 try{
  const account=cfg.DevStaffAccounts.find((a:any)=>a.Role==='Admin'),admin=await login(account.Email,account.Password)
  const deps=await call('GET','/api/departments',admin),er=deps.find((d:any)=>d.name==='Emergency Department')??deps.find((d:any)=>d.name==='Emergency')??deps.find((d:any)=>d.name==='DEMO - Emergency'),ward=deps.find((d:any)=>d.name==='DEMO - General Medicine')
  expect(er&&ward).toBeTruthy()
  const rejected=await request.post(base+'/api/staff',{headers:admin.headers,data:{fullName:'QA invalid doctor',email:'invalid-'+suffix+'@example.test',password,role:'Doctor'}});expect(rejected.status()).toBe(400)
  expect((await call('GET','/api/staff',admin)).some((x:any)=>x.email==='invalid-'+suffix+'@example.test')).toBe(false)
  console.log('PASS missing specialty rejected without creating account')
  const users:Record<string,any>={}
  for(const role of roles){
   await nav(admin.page,'/staff')
   await admin.page.getByRole('button',{name:'Add staff account'}).click()
   const dialog=admin.page.getByRole('dialog',{name:'Add staff account'})
   const name='QA '+role+' '+suffix,email=role.toLowerCase()+'-'+suffix+'@example.test'
   await dialog.getByLabel('Full name',{exact:true}).fill(name)
   await dialog.locator('input[type=email]').fill(email)
   await dialog.getByRole('combobox').selectOption(role)
   if(role==='Doctor')await dialog.getByLabel('Specialty',{exact:true}).fill('Emergency Medicine')
   else await expect(dialog.getByLabel('Specialty',{exact:true})).toHaveCount(0)
   await dialog.getByLabel('New password',{exact:true}).fill(password)
   const created=await response(admin.page,'/api/staff','POST',()=>dialog.getByRole('button',{name:'Save',exact:true}).click(),201)
   users[role]={...created,email,name}
   const profile=await call('GET','/api/staff/'+created.id+'/profile',admin)
   expect(profile.account.role).toBe(role);expect(profile.shifts).toEqual([]);expect(profile.cases).toEqual([])
   if(role==='Doctor'){expect(profile.specialty).toBe('Emergency Medicine');const d=(await call('GET','/api/doctors',admin)).find((x:any)=>x.userId===created.id);expect(d).toBeTruthy();expect(d.departments).toEqual([]);users[role].clinical=d}
   if(role==='Nurse'){const n=(await call('GET','/api/nurses',admin)).find((x:any)=>x.userId===created.id);expect(n).toBeTruthy();expect(n.departmentId).toBeNull();users[role].clinical=n}
   console.log('PASS Staff UI auto profile: '+role)
  }
  const dr=users.Doctor.clinical,nr=users.Nurse.clinical
  for(const [url,data] of [['/api/doctors',{userId:users.Doctor.id,specialty:'Other'}],['/api/nurses',{userId:users.Nurse.id,departmentId:er.id}],['/api/doctors/'+dr.id+'/departments/'+er.id,undefined]] as const){
   const r=await request.post(base+url,{headers:admin.headers,...(data?{data}:{})});expect(r.status(),url).toBe(400)
  }
  const directNurse=await request.put(base+'/api/nurses/'+nr.id,{headers:admin.headers,data:{id:nr.id,departmentId:er.id,isActive:true,rowVersion:nr.rowVersion}});expect(directNurse.status()).toBe(400)
  console.log('PASS direct profile creation and department assignment rejected')
  for(const route of ['/doctors','/nurses']){await nav(admin.page,route);await expect(admin.page.getByRole('button',{name:/add profile/i})).toHaveCount(0);await expect(admin.page.getByRole('link',{name:'Open Staff'})).toBeVisible()}
  await nav(admin.page,'/scheduling');const panel=admin.page.getByRole('region',{name:'Employee working hours'})
  for(const role of roles){
   const u=users[role],cat=role==='Receptionist'?'Receptionists':role+'s'
   await panel.getByRole('tab',{name:new RegExp('^'+cat)}).click()
   await panel.getByRole('combobox',{name:'Select '+role.toLowerCase()}).selectOption(u.id)
   const day=panel.getByRole('region',{name:'Monday',exact:true})
   await day.getByRole('button',{name:'Add shift'}).click()
   await expect(day.getByLabel('Start time (UTC)')).toHaveValue('08:00');await expect(day.getByLabel('End time (UTC)')).toHaveValue('16:00');await expect(day.getByRole('combobox',{name:'Department',exact:true})).toHaveValue(er.id)
   if(role==='Nurse')await day.getByRole('combobox',{name:'Supervising doctor',exact:true}).selectOption(dr.id)
   await day.getByLabel('Notes (optional)').fill('QA '+role+' shift')
   const rows=await response(admin.page,'/api/employee-shifts/'+u.id+'/week','PUT',()=>panel.getByRole('button',{name:'Save weekly schedule'}).click())
   expect(rows).toHaveLength(1);expect(rows[0]).toMatchObject({departmentId:er.id,dayOfWeek:1,startTime:'08:00:00',endTime:'16:00:00'})
   expect((await call('GET','/api/staff/'+u.id+'/profile',admin)).shifts[0].departmentId).toBe(er.id)
   console.log('PASS weekly defaults, assignment and profile: '+role)
  }
  const doc=(await call('GET','/api/doctors',admin)).find((x:any)=>x.id===dr.id)
  expect(doc.departments.map((d:any)=>d.departmentId)).toEqual([er.id])
  for(const role of roles){const u=users[role];Object.assign(u,await login(u.email,password));const rows=await call('GET','/api/employee-shifts/mine',u);expect(rows[0].departmentId).toBe(er.id)
   expect((await call('GET','/api/scheduling/notifications',u)).some((n:any)=>n.type==='WorkScheduleAdded'&&n.relatedEntityId===rows[0].id)).toBe(true)
   for(const [method,url,data] of [['POST','/api/staff',{fullName:'blocked',email:'blocked@example.test',password,role:'Nurse'}],['PUT','/api/employee-shifts/'+u.id+'/week',{original:[],shifts:[]}],['GET','/api/staff/'+users.Doctor.id+'/profile',undefined]] as const){const r=await request.fetch(base+url,{method,headers:u.headers,...(data?{data}:{})});expect(r.status()).toBe(403)}
   await nav(u.page,'/profile');await expect(u.page.getByRole('region',{name:'My weekly work schedule'})).toContainText('QA '+role+' shift')
   console.log('PASS personal schedule, notification and admin-only security: '+role)
  }
  // Complete a fictional case using only assignments created in Scheduling.
  const name='QA Unified Patient '+suffix,patient=await call('POST','/api/patients',users.Receptionist,{fullName:name,isEmergency:true,confirmPossibleDuplicate:true},201)
  const queue=await call('GET','/api/emergency',users.Doctor),item=queue.find((x:any)=>x.patientId===patient.id);expect(item).toBeTruthy()
  for(const role of ['Doctor','Nurse']){await expect(users[role].page.getByRole('alertdialog',{name:'Emergency alert'})).toBeVisible({timeout:10000});await users[role].page.getByRole('alertdialog').getByRole('button',{name:'Acknowledge'}).click()}
  await expect(users.Receptionist.page.getByRole('alertdialog')).toHaveCount(0)
  console.log('PASS emergency routing from saved schedule only')
  await call('POST','/api/emergency/'+item.id+'/claim',users.Nurse)
  await call('POST','/api/emergency/'+item.id+'/assessment',users.Nurse,{condition:'QA nursing case detail '+suffix,priority:3,pulse:82,systolicBp:118,diastolicBp:76,respiratoryRate:16,temperatureC:36.8,oxygenPercent:98})
  const beds=await call('GET','/api/emergency/beds/'+ward.id,users.Doctor);expect(beds.length).toBeGreaterThan(0)
  const referred=await call('POST','/api/emergency/'+item.id+'/refer',users.Doctor,{departmentId:ward.id,clinicalNotes:'QA physician case detail '+suffix,requiresAdmission:true,bedId:beds[0].bedId,expectedDischargeUtc:null})
  expect(referred.admissionId).toBeTruthy()
  await call('POST','/api/emergency/admissions/'+referred.admissionId+'/discharge',users.Doctor,{notes:'QA discharge detail '+suffix})
  console.log('PASS emergency clinical workflow after scheduling changes')
  for(const role of roles){
   const u=users[role],profile=await call('GET','/api/staff/'+u.id+'/profile',admin)
   await nav(admin.page,'/staff');await admin.page.getByLabel('Search by name, email or role').fill(u.email)
   await admin.page.getByRole('button',{name:'View profile',exact:true}).click()
   const dialog=admin.page.getByRole('dialog',{name:'Staff profile'})
   await expect(dialog.getByRole('tabpanel')).toContainText('QA '+role+' shift')
   if(role==='Receptionist'){expect(profile.cases).toEqual([]);await expect(dialog.getByRole('tab',{name:'Clinical cases'})).toHaveCount(0)}
   else{
    const note=(role==='Doctor'?'QA physician case detail ':'QA nursing case detail ')+suffix
    expect(profile.cases.some((c:any)=>c.patientId===patient.id&&c.notes===note)).toBe(true)
    await dialog.getByRole('tab',{name:'Clinical cases'}).click()
    const detail=dialog.locator('details').filter({hasText:name}).filter({hasText:note});await detail.locator('summary').click()
    await expect(detail.getByText(note,{exact:true})).toBeVisible()
    if(role==='Nurse')await expect(detail.getByText('98',{exact:true})).toBeVisible()
   }
   await dialog.getByRole('button',{name:'Close',exact:true}).click()
   console.log('PASS administrator role-specific profile and case details: '+role)
  }
  for(const role of roles){
   const u=users[role],url='/api/employee-shifts/'+u.id
   const old=await call('GET',url,admin),shift=old[0]
   const changed=await call('PUT',url+'/week',admin,{original:[{id:shift.id,rowVersion:shift.rowVersion}],shifts:[{...shift,notes:'QA updated '+role,startTime:'09:00:00',endTime:'17:00:00',departmentId:role==='Receptionist'?ward.id:er.id}]})
   expect(changed[0].startTime).toBe('09:00:00');expect(changed[0].endTime).toBe('17:00:00')
   if(role==='Receptionist')expect(changed[0].departmentId).toBe(ward.id)
   await expect(u.page.getByRole('region',{name:'My weekly work schedule'})).toContainText('QA updated '+role,{timeout:10000})
   expect((await call('GET','/api/scheduling/notifications',u)).some((n:any)=>n.type==='WorkScheduleUpdated'&&n.relatedEntityId===shift.id)).toBe(true)
   for(const other of roles.filter(x=>x!==role))expect((await call('GET','/api/scheduling/notifications',users[other])).some((n:any)=>n.relatedEntityId===shift.id)).toBe(false)
   console.log('PASS update schedule, live profile and notification isolation: '+role)
  }
  const doctorShifts=await call('GET','/api/employee-shifts/'+users.Doctor.id,admin)
  const blocked=await request.put(base+'/api/employee-shifts/'+users.Doctor.id+'/week',{headers:admin.headers,data:{original:doctorShifts.map((x:any)=>({id:x.id,rowVersion:x.rowVersion})),shifts:[]}})
  expect(blocked.status()).toBe(400)
  console.log('PASS cannot remove doctor assignment with dependent nurse shift')
  for(const role of ['Nurse','Doctor','Receptionist']){
   const u=users[role],url='/api/employee-shifts/'+u.id,current=await call('GET',url,admin)
   await call('PUT',url+'/week',admin,{original:current.map((x:any)=>({id:x.id,rowVersion:x.rowVersion})),shifts:[]})
   await expect(u.page.getByRole('region',{name:'My weekly work schedule'})).toContainText('No shifts assigned yet.',{timeout:10000})
   expect((await call('GET','/api/scheduling/notifications',u)).some((n:any)=>n.type==='WorkScheduleRemoved'&&n.relatedEntityId===current[0].id)).toBe(true)
   if(role!=='Receptionist')expect((await call('GET','/api/emergency',u)).length).toBe(0)
   console.log('PASS removal, live profile and revoked assignment: '+role)
  }
 }finally{await Promise.allSettled(ctxs.map(c=>c.close()))}
})

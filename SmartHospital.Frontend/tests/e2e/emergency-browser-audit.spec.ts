import {test,expect,type Page} from '@playwright/test'
import {readFileSync} from 'node:fs'
import path from 'node:path'
test.use({actionTimeout:10000,navigationTimeout:15000})
test('Emergency registration, central alert, assessment, nurse tasks, referral, admission and discharge in real browsers',async({browser,request})=>{
 test.skip(process.env.SMART_HOSPITAL_EMERGENCY_QA!=='1','Requires the isolated QA API and frontend')
 test.setTimeout(240000)
 const base='http://localhost:5138',site='http://127.0.0.1:5183'
 const cfg=JSON.parse(readFileSync(path.join(process.env.TEMP!,'SmartHospital-EmergencyQA-20261124/src/SmartHospital.API/appsettings.Development.local.json'),'utf8'))
 expect(cfg.ConnectionStrings.SmartHospitalDb).toContain('SmartHospitalEmergencyQA_20261124')
 const contexts:any[]=[]
 async function login(role:string){
  const account=cfg.DevStaffAccounts.find((a:any)=>a.Role===role)
  const ctx=await browser.newContext();contexts.push(ctx);const page=await ctx.newPage();page.setDefaultTimeout(10000);console.log('LOGIN START '+role)
  await page.goto(site)
  await page.locator('input[type=email]').fill(account.Email)
  await page.locator('input[autocomplete=current-password]').fill(account.Password)
  async function submit(){const p=page.waitForResponse(r=>r.url()===base+'/api/auth/login'&&r.request().method()==='POST');await page.getByRole('button',{name:'Sign in',exact:true}).click();return p}
  let r=await submit();if(r.status()===429){console.log('Login rate limit: waiting for window reset');await page.waitForTimeout(62000);r=await submit()}
  expect(r.status()).toBe(200);const headers={authorization:'Bearer '+(await r.json()).accessToken}
  await expect(page.getByRole('navigation',{name:'Hospital navigation'})).toBeVisible()
  console.log('PASS login UI: '+role);return {page,headers,role}
 }
 async function get(p:string,u:any){const r=await request.get(base+p,{headers:u.headers});expect(r.status(),p).toBe(200);return r.json()}
 async function clearAlerts(u:any){
  for(const n of await get('/api/scheduling/notifications',u))if(n.type==='EmergencyArrival'&&!n.isRead)await request.post(base+'/api/scheduling/notifications/'+n.id+'/read',{headers:u.headers})
 }
 async function nav(p:Page,route:string){await p.getByRole('navigation',{name:'Hospital navigation'}).locator('a[href="'+route+'"]').click()}
 async function waitResult(p:Page,route:string,method:string,action:()=>Promise<void>,status=200){const pending=p.waitForResponse(r=>r.url().includes(base+route)&&r.request().method()===method);await action();const r=await pending;expect(r.status(),await r.text()).toBe(status);return r.json()}
 try{
  const reception=await login('Receptionist'),nurse=await login('Nurse'),doctor=await login('Doctor')
  for(const u of [nurse,doctor]){
   console.log('PREP notifications '+u.role);await clearAlerts(u)
   // Persisted alerts from prior fictional cases may be cached. Acknowledge any displayed ones.
   for(let i=0;i<40;i++){const a=u.page.getByRole('alertdialog');if(!await a.isVisible())break;await a.getByRole('button',{name:'Acknowledge'}).click()}
   await u.page.getByRole('button',{name:'Notifications',exact:true}).click()
   await expect(u.page.getByRole('dialog',{name:'Notifications'})).toBeVisible()
   await expect(u.page.getByRole('dialog',{name:'Notifications'})).toContainText(/connected/i)
   await u.page.getByRole('dialog',{name:'Notifications'}).getByRole('button',{name:'Close',exact:true}).click();console.log('PASS browser connected '+u.role)
  }
  const name='QA Browser Emergency '+Date.now()
  console.log('START registration');await nav(reception.page,'/patients')
  await reception.page.getByRole('button',{name:'Register patient',exact:true}).click()
  let form=reception.page.getByRole('dialog',{name:'Register patient'})
  await form.getByLabel(/patient name|full name/i).fill(name)
  await form.getByRole('checkbox',{name:'Emergency case'}).check()
  await form.getByLabel('Chief complaint (optional)').fill('Fictional browser emergency')
  const patient=await waitResult(reception.page,'/api/patients','POST',()=>form.getByRole('button',{name:/save patient/i}).click(),201)
  console.log('PASS receptionist emergency registration UI')
  for(const u of [nurse,doctor]){
   const alert=u.page.getByRole('alertdialog',{name:'Emergency alert'})
   await expect(alert).toBeVisible({timeout:8000})
   await expect(alert).toContainText('Emergency patient arrived')
   await alert.getByRole('link',{name:'Open emergency case'}).click()
   await expect(u.page.getByRole('heading',{name:'Emergency queue'})).toBeVisible()
   console.log('PASS central live emergency alert: '+u.role)
  }
  await expect(reception.page.getByRole('alertdialog')).toHaveCount(0)
  const queue=await get('/api/emergency',doctor),item=queue.find((x:any)=>x.patientId===patient.id)
  expect(item).toBeTruthy()
  const card=(u:any)=>u.page.locator('[data-case-id="'+item.id+'"]')
  await waitResult(nurse.page,'/api/emergency/'+item.id+'/claim','POST',()=>card(nurse).getByRole('button',{name:'Claim assessment'}).click())
  form=card(nurse).getByRole('form',{name:'Nursing assessment'})
  await form.getByLabel('Patient condition').fill('Fictional nursing assessment in browser')
  await form.getByLabel('Triage priority').selectOption('3')
  for(const [label,value] of [['Heart rate (bpm)','82'],['Systolic BP (mmHg)','118'],['Diastolic BP (mmHg)','76'],['Respiratory rate','16'],['Temperature (°C)','36.8'],['Oxygen saturation (%)','98']])await form.getByLabel(label,{exact:true}).fill(value)
  await waitResult(nurse.page,'/api/emergency/'+item.id+'/assessment','POST',()=>form.getByRole('button',{name:'Save assessment'}).click())
  console.log('PASS nurse claim and six vital signs UI')
  await nav(nurse.page,'/profile')
  await nurse.page.getByRole('tab',{name:'My Tasks',exact:true}).click()
  const tasks=nurse.page.getByRole('region',{name:'My nursing tasks'})
  const task=tasks.locator('details').filter({hasText:name});await task.locator('summary').click()
  await expect(task.getByText('Fictional nursing assessment in browser')).toBeVisible()
  await expect(task.getByText('98',{exact:true})).toBeVisible()
  console.log('PASS nurse profile task details UI')
  await expect(card(doctor)).toContainText('Fictional nursing assessment in browser')
  form=card(doctor).getByRole('form',{name:'Physician referral'})
  const deps=await get('/api/departments',doctor),ward=deps.find((d:any)=>d.name==='DEMO - General Medicine')
  expect(ward).toBeTruthy()
  const free=await get('/api/emergency/beds/'+ward.id,doctor);expect(free.length).toBeGreaterThan(0);const bed=free[0]
  await form.getByLabel('Clinical notes').fill(('QA physician browser referral '+name))
  await form.getByLabel('Referral department').selectOption(ward.id)
  await form.getByRole('checkbox',{name:'Requires admission'}).check()
  await form.getByLabel('Available room').selectOption(bed.roomId)
  await form.getByLabel('Available bed').selectOption(bed.bedId)
  const tomorrow=new Date(Date.now()+86400000);const local=new Date(tomorrow.getTime()-tomorrow.getTimezoneOffset()*60000).toISOString().slice(0,16)
  await form.getByLabel('Expected discharge (optional, local time)').fill(local)
  const referred=await waitResult(doctor.page,'/api/emergency/'+item.id+'/refer','POST',()=>form.getByRole('button',{name:'Confirm admission'}).click())
  expect(referred.admissionId).toBeTruthy()
  expect((await get('/api/emergency/beds/'+ward.id,doctor)).some((b:any)=>b.bedId===bed.bedId)).toBe(false)
  console.log('PASS physician referral UI, room/bed selection and optional date')
  await expect(doctor.page.locator('p').filter({hasText:'QA physician browser referral '+name})).toBeVisible()
  await nav(doctor.page,'/admissions')
  const admission=doctor.page.locator('[data-admission-id="'+referred.admissionId+'"]')
  await expect(admission).toBeVisible()
  await expect(admission).toContainText(name)
  await expect(admission).toContainText(bed.bedLabel)
  const apiAdmission=(await get('/api/emergency/admissions?discharged=false',doctor)).find((a:any)=>a.id===referred.admissionId)
  expect(apiAdmission.expectedDischargeUtc).toBeTruthy()
  await admission.getByRole('button',{name:'Discharge patient'}).click()
  await admission.getByLabel('Discharge notes').fill('QA browser discharge completed')
  await waitResult(doctor.page,'/api/emergency/admissions/'+referred.admissionId+'/discharge','POST',()=>admission.getByRole('button',{name:'Confirm discharge'}).click())
  await expect(admission).toHaveCount(0)
  await nav(doctor.page,'/discharges')
  const discharged=doctor.page.locator('[data-admission-id="'+referred.admissionId+'"]')
  await expect(discharged).toContainText('QA browser discharge completed')
  expect((await get('/api/emergency/beds/'+ward.id,doctor)).some((b:any)=>b.bedId===bed.bedId)).toBe(true)
  console.log('PASS admission list, discharge history and bed release UI')
  await nav(doctor.page,'/profile')
  await doctor.page.getByRole('tab',{name:'Treated cases',exact:true}).click()
  await expect(doctor.page.locator('p').filter({hasText:'QA physician browser referral '+name})).toBeVisible()
  console.log('PASS physician clinical log UI')
 }finally{await Promise.allSettled(contexts.map(c=>c.close()))}
})

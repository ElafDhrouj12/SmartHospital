import {test,expect,type Page} from '@playwright/test'
import {readFileSync} from 'node:fs'
import path from 'node:path'
test.use({actionTimeout:10000,navigationTimeout:15000})
test('Clinical report, repeat vital signs, nurse-only allocation, private images, progress and discharge',async({browser,request})=>{
 test.skip(process.env.SMART_HOSPITAL_REPORT_QA!=='1','Requires isolated report QA servers')
 test.setTimeout(240000)
 const base='http://localhost:5138',site='http://127.0.0.1:5183'
 const cfg=JSON.parse(readFileSync(path.join(process.env.TEMP!,'SmartHospital-ReportQA-20261125/src/SmartHospital.API/appsettings.Development.local.json'),'utf8'))
 expect(cfg.ConnectionStrings.SmartHospitalDb).toContain('SmartHospitalReportQA_20261125')
 const contexts:any[]=[],suffix=Date.now(),password='FictionalQA#'+suffix+'aA'
 const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aHioAAAAASUVORK5CYII=','base64')
 async function login(email:string,pw:string){
  const ctx=await browser.newContext();contexts.push(ctx);const page=await ctx.newPage();await page.goto(site)
  await page.locator('input[type=email]').fill(email);await page.locator('input[autocomplete=current-password]').fill(pw)
  const submit=async()=>{const p=page.waitForResponse(r=>r.url()===base+'/api/auth/login'&&r.request().method()==='POST');await page.getByRole('button',{name:'Sign in',exact:true}).click();return p}
  let r=await submit();if(r.status()===429){await page.waitForTimeout(62000);r=await submit()}
  expect(r.status()).toBe(200);await expect(page.getByRole('navigation',{name:'Hospital navigation'})).toBeVisible()
  return {page,headers:{authorization:'Bearer '+(await r.json()).accessToken}}
 }
 async function call(method:string,url:string,u:any,data?:any,status=200){const r=await request.fetch(base+url,{method,headers:u.headers,...(data===undefined?{}:{data})});expect(r.status(),method+' '+url+' '+(await r.text()).slice(0,400)).toBe(status);return (await r.text()).trim()?r.json():null}
 async function nav(p:Page,route:string){await p.getByRole('navigation',{name:'Hospital navigation'}).locator('a[href="'+route+'"]').click()}
 async function result(p:Page,url:string,action:()=>Promise<void>,status=200){const pending=p.waitForResponse(r=>r.url()===base+url&&r.request().method()==='POST');await action();const r=await pending;expect(r.status(),await r.text()).toBe(status);return r.json()}
 const notice=async(u:any,id:string,type:string)=>expect((await call('GET','/api/scheduling/notifications',u)).some((n:any)=>n.relatedEntityId===id&&n.type===type)).toBe(true)
 try{
  const a=cfg.DevStaffAccounts.find((x:any)=>x.Role==='Admin'),admin=await login(a.Email,a.Password)
  const deps=await call('GET','/api/departments',admin),er=deps.find((x:any)=>x.name==='DEMO - Emergency'),ward=deps.find((x:any)=>x.name==='DEMO - General Medicine')
  expect(er&&ward).toBeTruthy()
  const users:Record<string,any>={}
  for(const [key,role] of [['doctor','Doctor'],['nurse','Nurse'],['other','Nurse'],['reception','Receptionist']]){
   const email=key+'-'+suffix+'@example.test',u=await call('POST','/api/staff',admin,{fullName:'QA '+key+' '+suffix,email,password,role,specialty:role==='Doctor'?'Emergency Medicine':null},201)
   const profile=role==='Doctor'?(await call('GET','/api/doctors',admin)).find((x:any)=>x.userId===u.id):null
   users[key]={...u,email,profile}
   await call('PUT','/api/employee-shifts/'+u.id+'/week',admin,{original:[],shifts:[{dayOfWeek:1,startTime:'08:00:00',endTime:'16:00:00',departmentId:er.id,doctorId:role==='Nurse'?users.doctor.profile.id:null,notes:'QA report shift'}]})
  }
  for(const key of ['doctor','nurse','other','reception'])Object.assign(users[key],await login(users[key].email,password))
  const {doctor,nurse,other,reception}=users
  for(const u of [doctor,nurse,other]){await nav(u.page,'/emergency');await expect(u.page.getByRole('heading',{name:'Emergency queue'})).toBeVisible()}
  const name='QA Report Patient '+suffix
  const p=await call('POST','/api/patients',reception,{fullName:name,isEmergency:true,confirmPossibleDuplicate:true},201)
  const item=(await call('GET','/api/emergency',doctor)).find((x:any)=>x.patientId===p.id);expect(item).toBeTruthy()
  const id=item.id,url='/api/emergency/'+id,card=(u:any)=>u.page.locator('[data-case-id="'+id+'"]')
  for(const u of [doctor,nurse,other]){const alert=u.page.getByRole('alertdialog');await expect(alert).toBeVisible();await alert.getByRole('button',{name:'Acknowledge'}).click();await expect(card(u)).toBeVisible()}
  await expect(card(doctor).getByRole('button',{name:'Vital signs',exact:true})).toHaveCount(0)
  await result(nurse.page,url+'/claim',()=>card(nurse).getByRole('button',{name:'Vital signs',exact:true}).click())
  async function assess(u:any,pulse:string,notes:string){
   const f=card(u).getByRole('form',{name:'Nursing assessment'});await f.getByLabel('Patient condition').fill(notes);await f.getByRole('combobox').selectOption('3')
   for(const [label,v] of [['Heart rate (bpm)',pulse],['Systolic BP (mmHg)','118'],['Diastolic BP (mmHg)','76'],['Respiratory rate','16'],['Temperature (°C)','36.8'],['Oxygen saturation (%)','98']])await f.getByLabel(label,{exact:true}).fill(v)
   await result(u.page,url+'/assessment',()=>f.getByRole('button',{name:'Save assessment'}).click())
  }
  await assess(nurse,'82','Initial QA measurements')
  await expect(card(doctor)).toContainText('Initial QA measurements')
  console.log('PASS Vital signs button and physician view')
    await expect(card(doctor).getByText('Initial QA measurements',{exact:true})).toHaveCount(1)
  await expect(card(doctor).getByText('Vital signs history',{exact:true})).toHaveCount(0)
  const icon=card(doctor).getByRole('button',{name:'Vital signs',exact:true})
  await expect(icon).toBeVisible()
  await icon.click()
  let recheck=card(doctor).getByRole('form',{name:'Request re-examination'})
  await recheck.getByLabel('Message to nurses (optional)').fill('Not sent')
  await recheck.getByRole('button',{name:'Cancel'}).click()
  expect((await call('GET','/api/emergency',doctor)).find((x:any)=>x.id===id).reassessmentRequestedAtUtc).toBeNull()
  await icon.click()
  recheck=card(doctor).getByRole('form',{name:'Request re-examination'})
  const message='Please repeat pulse and blood pressure for QA '+suffix
  await recheck.getByLabel('Message to nurses (optional)').fill(message)
  await result(doctor.page,url+'/reassessment',()=>recheck.getByRole('button',{name:'Send request'}).click())
  await expect(icon).toBeDisabled()
  for(const u of [nurse,other])expect((await call('GET','/api/emergency',u)).find((x:any)=>x.id===id).reassessmentReason).toBe(message)
  for(const u of [nurse,other]){await notice(u,id,'EmergencyReassessmentRequested');const alert=u.page.getByRole('alertdialog');await expect(alert).toContainText('Vital signs re-examination requested');await alert.getByRole('button',{name:'Acknowledge'}).click();await expect(card(u)).toContainText(message)}
  await result(other.page,url+'/reassessment/claim',()=>card(other).getByRole('button',{name:'Vital signs',exact:true}).click())
  await call('POST',url+'/reassessment/claim',nurse,undefined,409)
  await assess(other,'88','Repeat QA measurements')
  await expect(card(doctor)).toContainText('Repeat QA measurements')
  const history=await call('GET',url+'/assessments',doctor);expect(history.map((x:any)=>x.pulse)).toEqual([88,82])
  console.log('PASS reassessment alerts to all emergency nurses, exclusive claim and preserved history')
  await card(doctor).getByRole('button',{name:'Report',exact:true}).click()
  const form=card(doctor).getByRole('form',{name:'Case description'})
  await form.getByLabel('Detailed case description').fill('Fictional injury report '+suffix)
  await form.getByRole('textbox',{name:'Injuries and locations',exact:true}).fill('Left forearm and right ankle')
    await form.getByLabel('Attach case images').setInputFiles({name:'case-before-save.png',mimeType:'image/png',buffer:png})
  await form.getByLabel('Attach injury and radiology images').setInputFiles({name:'injury-before-save.png',mimeType:'image/png',buffer:png})
  await form.getByRole('checkbox',{name:'Requires admission'}).check()
  await result(doctor.page,url+'/report',()=>form.getByRole('button',{name:'Save report'}).click())
  const report=card(doctor).getByRole('region',{name:'Clinical report'})
    await expect(report).toContainText('Waiting for bed allocation')
  const caseSection=report.getByRole('region',{name:'Case description section'})
  const injurySection=report.getByRole('region',{name:'Injuries and locations section'})
  await expect(caseSection.getByRole('button',{name:'case-before-save.png'})).toBeVisible()
  await expect(injurySection.getByRole('button',{name:'injury-before-save.png'})).toBeVisible()
  await expect(caseSection.getByRole('button',{name:'injury-before-save.png'})).toHaveCount(0)
  const initialImages=(await call('GET',url+'/report',doctor)).images
  expect(initialImages.find((x:any)=>x.fileName==='case-before-save.png').section).toBe('CaseDescription')
  expect(initialImages.find((x:any)=>x.fileName==='injury-before-save.png').section).toBe('Injuries')
  console.log('PASS distinct report subsections with text and images selected before saving')
  await notice(other,id,'EmergencyBedAllocationRequested')
  expect((await call('GET','/api/scheduling/notifications',nurse)).some((n:any)=>n.relatedEntityId===id&&n.type==='EmergencyBedAllocationRequested')).toBe(false)
  const alert=other.page.getByRole('alertdialog');await expect(alert).toContainText('Hospital admission requested');await alert.getByRole('button',{name:'Acknowledge'}).click()
  await expect(card(nurse).getByRole('form',{name:'Allocate hospital bed'})).toHaveCount(0)
  console.log('PASS physician report and admission notification only to latest assessing nurse')
  const beds=await call('GET','/api/emergency/beds/'+ward.id,other),bed=beds[0];expect(bed).toBeTruthy()
  await call('POST',url+'/allocate',doctor,{departmentId:ward.id,bedId:bed.bedId},403)
  await call('POST',url+'/allocate',nurse,{departmentId:ward.id,bedId:bed.bedId},403)
  await call('POST',url+'/refer',doctor,{departmentId:ward.id,clinicalNotes:'legacy',requiresAdmission:true,bedId:bed.bedId},400)
  const alloc=card(other).getByRole('form',{name:'Allocate hospital bed'})
  await alloc.getByRole('combobox',{name:'Hospital ward'}).selectOption(ward.id)
  await alloc.getByRole('combobox',{name:'Available room'}).selectOption(bed.roomId)
  await alloc.getByRole('combobox',{name:'Available bed'}).selectOption(bed.bedId)
  await result(other.page,url+'/allocate',()=>alloc.getByRole('button',{name:'Confirm bed allocation'}).click())
  await expect(report).toContainText(bed.bedLabel)
  expect((await call('GET','/api/emergency/beds/'+ward.id,other)).some((x:any)=>x.bedId===bed.bedId)).toBe(false)
  console.log('PASS nurse-only bed allocation and occupied bed exclusion')
  await result(doctor.page,url+'/images',()=>report.getByLabel('Upload radiology image').setInputFiles({name:'radiology-qa.png',mimeType:'image/png',buffer:png}))
  await expect(report.getByRole('button',{name:'radiology-qa.png'})).toBeVisible()
  let data=await call('GET',url+'/report',doctor),image=data.images.find((x:any)=>x.fileName==='radiology-qa.png')
  const img=await request.get(base+url+'/images/'+image.id,{headers:doctor.headers});expect(img.status()).toBe(200);expect(await img.body()).toEqual(png);expect(img.headers()['cache-control']).toContain('no-store')
  for(const u of [nurse,other,reception])expect((await request.get(base+url+'/images/'+image.id,{headers:u.headers})).status()).toBe(403)
  expect((await request.get(base+url+'/images/'+image.id)).status()).toBe(401)
  const bad=await request.post(base+url+'/images',{headers:doctor.headers,multipart:{file:{name:'invalid.png',mimeType:'image/png',buffer:Buffer.from('not a real image')}}});expect(bad.status()).toBe(400)
  console.log('PASS private radiology upload/download, content validation and access control')
  await report.getByLabel('Progress report',{exact:true}).fill('QA treatment progress '+suffix)
  await report.getByLabel('Attach progress images').setInputFiles({name:'progress-before-save.png',mimeType:'image/png',buffer:png})
  await result(doctor.page,url+'/progress',()=>report.getByRole('button',{name:'Add progress report'}).click())
  await expect(report).toContainText('QA treatment progress '+suffix)
  await expect(report.getByRole('button',{name:'progress-before-save.png'})).toBeVisible()
  await result(doctor.page,url+'/images',()=>report.getByLabel('Upload progress image').setInputFiles({name:'progress-qa.png',mimeType:'image/png',buffer:png}))
  data=await call('GET',url+'/report',doctor);expect(data.progress).toHaveLength(1);expect(data.images.some((x:any)=>x.progressId===data.progress[0].id&&x.section==='TreatmentProgress'&&x.fileName==='progress-before-save.png')).toBe(true)
  console.log('PASS treatment progress entry and linked image')
  await report.getByLabel('Discharge notes').fill('QA discharge completed')
  await result(doctor.page,url+'/report/discharge',()=>report.getByRole('button',{name:'Confirm discharge'}).click())
  await doctor.page.getByRole('button',{name:'Discharged cases'}).click()
  await expect(card(doctor)).toBeVisible()
  if(!await card(doctor).getByRole('region',{name:'Clinical report'}).isVisible())await card(doctor).getByRole('button',{name:'Report',exact:true}).click()
  await expect(card(doctor).getByRole('region',{name:'Clinical report'}).getByRole('status')).toHaveText('Discharged')
  expect((await call('GET','/api/emergency/beds/'+ward.id,other)).some((x:any)=>x.bedId===bed.bedId)).toBe(true)
  await call('POST',url+'/progress',doctor,{notes:'late entry'},409)
  await call('POST',url+'/reassessment',doctor,{reason:'late recheck'},409)
  console.log('PASS discharge status, report history, bed release and closed-case safeguards')
 }finally{await Promise.allSettled(contexts.map(c=>c.close()))}
})

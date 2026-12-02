import {test,expect} from '@playwright/test'
import {HubConnectionBuilder} from '@microsoft/signalr'
import {readFileSync} from 'node:fs'
import path from 'node:path'
test('Emergency API workflow in isolated QA database',async({request})=>{
 test.skip(process.env.SMART_HOSPITAL_EMERGENCY_QA!=='1','Requires the explicitly started isolated QA database and API on port 5138')
 test.setTimeout(120000)
 const base='http://localhost:5138'
 const accounts=JSON.parse(readFileSync(path.join(process.env.TEMP!,'SmartHospital-EmergencyQA-20261124/src/SmartHospital.API/appsettings.Development.local.json'),'utf8'))
 const connection=accounts.ConnectionStrings.SmartHospitalDb as string
 expect(connection).toContain('SmartHospitalEmergencyQA_20261124')
 const hubs:any[]=[],events:Record<string,any[]>={}
 const failures:string[]=[]
 async function check(name:string,fn:()=>Promise<void>){
  try{await fn();console.log('PASS '+name)}
  catch(e){failures.push(name);console.log('FAIL '+name+': '+String(e).slice(0,600))}
 }
 async function login(role:string,account?:{Email:string;Password:string}){
  const a=account??accounts.DevStaffAccounts.find((a:any)=>a.Role===role)
  let res=await request.post(base+'/api/auth/login',{data:{email:a.Email,password:a.Password}})
  if(res.status()===429){console.log('Login rate limit; waiting for existing one-minute window');await new Promise(resolve=>setTimeout(resolve,61000));res=await request.post(base+'/api/auth/login',{data:{email:a.Email,password:a.Password}})}
  expect(res.status(),role+' login').toBe(200)
  const token=(await res.json()).accessToken,headers={authorization:'Bearer '+token}
  const me=await request.get(base+'/api/auth/me',{headers});expect(me.status()).toBe(200)
  return {role,token,headers,...await me.json()}
 }
 async function call(method:string,url:string,u:any,data?:any,status=200){
  const r=await request.fetch(base+url,{method,headers:u.headers,...(data===undefined?{}:{data})})
  const body=await r.text();expect(r.status(),method+' '+url+' '+body.slice(0,600)).toBe(status)
  return body?JSON.parse(body):null
 }
 const admin=await login('Admin'),reception=await login('Receptionist'),doctor=await login('Doctor'),nurse=await login('Nurse')
 try{
  const deps=await call('GET','/api/departments',admin)
  const er=deps.find((d:any)=>d.name==='DEMO - Emergency'),ward=deps.find((d:any)=>d.name==='DEMO - General Medicine')
  expect(er&&ward).toBeTruthy()
  let doctors=await call('GET','/api/doctors',admin)
  let dp=doctors.find((x:any)=>x.userId===doctor.id)
  if(!dp)dp=await call('POST','/api/doctors',admin,{userId:doctor.id,specialty:'Emergency Medicine'})
  for(const dep of [er,ward])if(!dp.departments.some((d:any)=>d.departmentId===dep.id))dp=await call('POST','/api/doctors/'+dp.id+'/departments/'+dep.id,admin)
  const nurses=await call('GET','/api/nurses',admin)
  let np=nurses.find((x:any)=>x.userId===nurse.id)
  if(!np)np=await call('POST','/api/nurses',admin,{userId:nurse.id,departmentId:er.id})
  else if(np.departmentId!==er.id)np=await call('PUT','/api/nurses/'+np.id,admin,{id:np.id,departmentId:er.id,isActive:true,rowVersion:np.rowVersion})
  const otherEmail='qa.nurse.'+Date.now()+'@example.test',otherPassword='QA!TestNurse#'+Date.now()
  const otherStaff=await call('POST','/api/staff',admin,{fullName:'QA Second Nurse',email:otherEmail,password:otherPassword,role:'Nurse'},201)
  await call('POST','/api/nurses',admin,{userId:otherStaff.id,departmentId:er.id})
  const nurse2=await login('Nurse',{Email:otherEmail,Password:otherPassword})
  for(const u of [reception,doctor,nurse,nurse2]){
   events[u.id]=[]
   const hub=new HubConnectionBuilder().withUrl(base+'/hubs/hospital',{accessTokenFactory:()=>u.token}).build()
   hub.on('HospitalNotification',(n:any)=>events[u.id].push(n))
   await hub.start();hubs.push(hub)
  }
  const vitals={condition:'Fictional test assessment',priority:3,pulse:82,systolicBp:118,diastolicBp:76,respiratoryRate:16,temperatureC:36.8,oxygenPercent:98}
  let p:any,e:any,second:any,third:any,admission:any,bed:any
  async function arrival(label:string){
   const patient=await call('POST','/api/patients',reception,{fullName:'QA Emergency '+label+' '+Date.now(),dateOfBirth:'1990-01-01',gender:'Male',confirmPossibleDuplicate:true,isEmergency:true,chiefComplaint:'Fictional QA case'},201)
   const list=await call('GET','/api/emergency',doctor)
   const item=list.find((x:any)=>x.patientId===patient.id);expect(item).toBeTruthy();expect(item.status).toBe('Waiting')
   return {patient,item}
  }
  async function ready(label:string){
   const a=await arrival(label)
   await call('POST','/api/emergency/'+a.item.id+'/claim',nurse)
   await call('POST','/api/emergency/'+a.item.id+'/assessment',nurse,vitals)
   return a.item
  }
  await check('Reception creates ordinary patient without emergency case',async()=>{
   const x=await call('POST','/api/patients',reception,{fullName:'QA Ordinary '+Date.now(),confirmPossibleDuplicate:true,isEmergency:false},201)
   expect((await call('GET','/api/emergency',doctor)).some((v:any)=>v.patientId===x.id)).toBe(false)
  })
  await check('Emergency registration and queue',async()=>{const a=await arrival('A');p=a.patient;e=a.item})
  if(e){
   await check('Live emergency alert to all emergency staff, not reception',async()=>{
    for(const u of [doctor,nurse,nurse2])await expect.poll(()=>events[u.id].some(n=>n.type==='EmergencyArrival'&&n.relatedEntityId===e.id),{timeout:5000}).toBe(true)
    expect(events[reception.id].some(n=>n.relatedEntityId===e.id)).toBe(false)
   })
   await check('Duplicate emergency rejected',async()=>{await call('POST','/api/emergency/arrival',reception,{patientId:p.id},409)})
   await check('Unauthorized receptionist cannot claim',async()=>{await call('POST','/api/emergency/'+e.id+'/claim',reception,undefined,403)})
   await check('Nurse claims case; second nurse cannot claim',async()=>{
    await call('POST','/api/emergency/'+e.id+'/claim',nurse)
    await call('POST','/api/emergency/'+e.id+'/claim',nurse2,undefined,409)
   })
   await check('Nursing validation rejects invalid oxygen level',async()=>{await call('POST','/api/emergency/'+e.id+'/assessment',nurse,{...vitals,oxygenPercent:120},400)})
   await check('Wrong nurse cannot submit',async()=>{await call('POST','/api/emergency/'+e.id+'/assessment',nurse2,vitals,409)})
   await check('Save nursing assessment and all six vital signs',async()=>{
    await call('POST','/api/emergency/'+e.id+'/assessment',nurse,vitals)
    const a=(await call('GET','/api/emergency',doctor)).find((x:any)=>x.id===e.id)
    expect(a.status).toBe('Assigned');expect(a.assessment).toMatchObject({priority:vitals.priority,notes:vitals.condition,pulse:82,systolicBp:118,diastolicBp:76,respiratoryRate:16,temperatureC:36.8,oxygenPercent:98})
   })
   await check('Nurse own task history and isolation',async()=>{
    const rows=await call('GET','/api/emergency/tasks',nurse)
    expect(rows.find((x:any)=>x.caseId===e.id)).toMatchObject({notes:vitals.condition,pulse:82,oxygenPercent:98})
    expect((await call('GET','/api/emergency/tasks',nurse2)).some((x:any)=>x.caseId===e.id)).toBe(false)
   })
   await check('Physician gets live assessment-ready notification',async()=>{
    await expect.poll(()=>events[doctor.id].some(n=>n.type==='EmergencyAssessmentReady'&&n.relatedEntityId===e.id),{timeout:5000}).toBe(true)
   })
   await check('Available room and bed list',async()=>{const beds=await call('GET','/api/emergency/beds/'+ward.id,doctor);expect(beds.length).toBeGreaterThan(1);bed=beds[0];expect(bed.roomId&&bed.roomName&&bed.bedId).toBeTruthy()})
   if(bed)await check('Physician referral, admission and optional future discharge',async()=>{
    const expected=new Date(Date.now()+86400000).toISOString()
    const result=await call('POST','/api/emergency/'+e.id+'/refer',doctor,{departmentId:ward.id,clinicalNotes:'QA physician referral',requiresAdmission:true,bedId:bed.bedId,expectedDischargeUtc:expected})
    expect(result.status).toBe('Admitted');expect(result.admissionId).toBeTruthy();admission=result.admissionId
    expect((await call('GET','/api/emergency/beds/'+ward.id,doctor)).some((x:any)=>x.bedId===bed.bedId)).toBe(false)
   })
   if(admission)await check('Admission listing and expected discharge persistence',async()=>{
    const a=(await call('GET','/api/emergency/admissions?discharged=false',doctor)).find((x:any)=>x.id===admission)
    expect(a).toBeTruthy();expect(a.expectedDischargeUtc).toBeTruthy()
   })
  }
  await check('Prepare two cases for concurrent bed allocation',async()=>{second=await ready('B');third=await ready('C')})
  if(second&&third&&bed){
   await check('Discharge releases occupied bed',async()=>{
    expect(admission).toBeTruthy()
    await call('POST','/api/emergency/admissions/'+admission+'/discharge',doctor,{notes:'QA actual discharge'})
    expect((await call('GET','/api/emergency/beds/'+ward.id,doctor)).some((x:any)=>x.bedId===bed.bedId)).toBe(true)
    await call('POST','/api/emergency/admissions/'+admission+'/discharge',doctor,{notes:'duplicate'},409)
   })
   await check('Concurrent allocation cannot admit two patients to same bed',async()=>{
    const input={departmentId:ward.id,clinicalNotes:'QA concurrent admission',requiresAdmission:true,bedId:bed.bedId,expectedDischargeUtc:null}
    const r=await Promise.all([second,third].map(x=>request.post(base+'/api/emergency/'+x.id+'/refer',{headers:doctor.headers,data:input})))
    const statuses=r.map(x=>x.status());console.log('CONCURRENT_HTTP='+statuses.join(','))
    expect(statuses.filter(s=>s===200).length).toBe(1)
    expect(statuses.filter(s=>s===409).length).toBe(1)
   })
  }
  await check('Referral without inpatient admission',async()=>{
   const x=await ready('D');const r=await call('POST','/api/emergency/'+x.id+'/refer',doctor,{departmentId:ward.id,clinicalNotes:'QA outpatient referral',requiresAdmission:false})
   expect(r.admissionId??null).toBeNull()
  })
  await check('Physician clinical activity saved',async()=>{
   const r=await call('GET','/api/doctors/'+dp.id+'/activities',doctor)
   expect(r.some((x:any)=>x.activityType==='EmergencyReferral')).toBe(true)
  })
 }finally{for(const hub of hubs)await hub.stop()}
 expect(failures,failures.join(', ')).toEqual([])
})

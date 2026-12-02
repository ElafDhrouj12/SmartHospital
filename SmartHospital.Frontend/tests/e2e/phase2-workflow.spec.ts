import {test,expect} from '@playwright/test'
import {readFileSync} from 'node:fs'
import path from 'node:path'

const cfg=JSON.parse(readFileSync(path.resolve(process.cwd(),
 '../SmartHospital.Backend/src/SmartHospital.API/appsettings.Development.local.json'),'utf8'))
const admin=cfg.DevStaffAccounts.find((x:{Role:string})=>x.Role==='Admin')
const url='http://localhost:5128'
const password='DemoSecure!123456'

test('Admin schedules a QA doctor, resolves leave duty conflict, and notifies employee',async({request})=>{
 test.setTimeout(160000)
 async function login(email:string,pass:string){
   let r=await request.post(url+'/api/auth/login',{data:{email,password:pass}})
   if(r.status()===429){await new Promise(resolve=>setTimeout(resolve,62000));r=await request.post(url+'/api/auth/login',{data:{email,password:pass}})}
   expect(r.status()).toBe(200)
   return {Authorization:'Bearer '+(await r.json()).accessToken}
 }
 const adminAuth=await login(admin.Email,admin.Password)
 const nonce=crypto.randomUUID().replaceAll('-','').slice(0,10)
 const email='qa-phase2-browser-'+nonce+'@smarthospital.local'
 const account=await request.post(url+'/api/staff',{headers:adminAuth,data:{
   fullName:'QA Phase2 Doctor '+nonce,email,password,role:'Doctor'
 }})
 expect(account.status()).toBe(201)
 const userId=(await account.json()).id as string
 let doctorId=''
 let doctorVersion=''
 try{
   const doctorAuth=await login(email,password)
   const profile=await request.post(url+'/api/doctors',{headers:adminAuth,data:{userId,specialty:'QA Emergency Medicine'}})
   expect(profile.status()).toBe(200)
   const doctor=await profile.json() as {id:string;rowVersion:string}
   doctorId=doctor.id;doctorVersion=doctor.rowVersion
   const departments=await (await request.get(url+'/api/departments',{headers:adminAuth})).json() as {id:string;name:string}[]
   const departmentId=departments.find(d=>d.name==='DEMO - Emergency')!.id
   expect((await request.post(url+`/api/doctors/${doctorId}/departments/${departmentId}`,{headers:adminAuth})).status()).toBe(200)
   const day=new Date()
   day.setUTCDate(day.getUTCDate()+21)
   const dutyDate=day.toISOString().slice(0,10)
   const weekday=day.getUTCDay()
   const shiftBody={doctorId,dayOfWeek:weekday,startTime:'08:00:00',endTime:'18:00:00'}
   expect((await request.post(url+`/api/scheduling/doctors/${doctorId}/shifts`,{headers:adminAuth,data:shiftBody})).status()).toBe(200)
   expect((await request.post(url+`/api/scheduling/doctors/${doctorId}/shifts`,{headers:adminAuth,data:shiftBody})).status()).toBe(409)
   const dutyBody={doctorId,departmentId,dutyDate,startTime:'10:00:00',endTime:'12:00:00',dutyType:'Emergency'}
   const dutyResponse=await request.post(url+'/api/scheduling/duties',{headers:adminAuth,data:dutyBody})
   expect(dutyResponse.status()).toBe(200)
   const duty=await dutyResponse.json() as {id:string;rowVersion:string}
   expect((await request.post(url+'/api/scheduling/duties',{headers:adminAuth,data:dutyBody})).status()).toBe(409)
   const startUtc=dutyDate+'T09:00:00Z',endUtc=dutyDate+'T13:00:00Z'
   const submitted=await request.post(url+'/api/scheduling/leave',{headers:doctorAuth,data:{
     startUtc,endUtc,leaveType:'Vacation',reason:'Fictional QA coverage verification'
   }})
   expect(submitted.status()).toBe(200)
   const leave=await submitted.json() as {id:string;rowVersion:string}
   const notices=await (await request.get(url+'/api/scheduling/notifications',{headers:adminAuth})).json() as {relatedEntityId:string;type:string;targetPath:string}[]
   const message=notices.find(n=>n.relatedEntityId===leave.id)
   expect(message?.type).toBe('LeaveConflict')
   expect(message?.targetPath).toBe('/leave?request='+leave.id)
   const conflicts=await request.get(url+`/api/scheduling/leave/${leave.id}/conflicts`,{headers:adminAuth})
   expect(conflicts.status()).toBe(200)
   const state=await conflicts.json() as {dutyConflicts:number;appointmentChecksAvailable:boolean}
   expect(state.dutyConflicts).toBe(1)
   expect(state.appointmentChecksAvailable).toBe(false)
   const reviewUrl=url+`/api/scheduling/leave/${leave.id}/review`
   expect((await request.post(reviewUrl,{headers:adminAuth,data:{decision:'Approved',rowVersion:leave.rowVersion}})).status()).toBe(409)
   expect((await request.delete(url+`/api/scheduling/duties/${duty.id}`,{
     headers:adminAuth,params:{rowVersion:duty.rowVersion}})).status()).toBe(204)
   const approved=await request.post(reviewUrl,{headers:adminAuth,data:{decision:'Approved',rowVersion:leave.rowVersion}})
   expect(approved.status()).toBe(200)
   expect((await approved.json()).status).toBe('Approved')
   const availability=await request.get(url+`/api/scheduling/doctors/${doctorId}/availability`,{headers:doctorAuth,
     params:{startUtc:dutyDate+'T10:00:00Z',endUtc:dutyDate+'T11:00:00Z'}})
   expect(availability.status()).toBe(200)
   expect((await availability.json()).scheduleEligible).toBe(false)
   const ownNotices=await (await request.get(url+'/api/scheduling/notifications',{headers:doctorAuth})).json() as {relatedEntityId:string;type:string}[]
   expect(ownNotices.some(x=>x.relatedEntityId===leave.id&&x.type==='LeaveApproved')).toBe(true)
 }finally{
   if(doctorId)await request.delete(url+`/api/archive-catalog/doctors/${doctorId}`,{
     headers:adminAuth,params:{rowVersion:doctorVersion}})
   await request.delete(url+`/api/archive-catalog/staff/${userId}`,{headers:adminAuth})
 }
})

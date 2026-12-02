import {test,expect} from '@playwright/test'
import {HubConnectionBuilder} from '@microsoft/signalr'
import {readFileSync} from 'node:fs'
import path from 'node:path'
test('Weekly saves for doctor, nurse and receptionist; live SignalR delivery and account isolation',async({request})=>{
 test.setTimeout(180000)
 const base='http://localhost:5128', origin='http://127.0.0.1:5173'
 const accounts=JSON.parse(readFileSync(path.resolve(process.cwd(),'../SmartHospital.Backend/src/SmartHospital.API/appsettings.Development.local.json'),'utf8')).DevStaffAccounts as {Role:string;Email:string;Password:string}[]
 const users:any[]=[]
 const hubs:any[]=[]
 const events:Record<string,any[]>={}
 const cleanup:{uid:string,id:string}[]=[]
 async function login(role:string){
  const account=accounts.find(a=>a.Role===role)
  const attempt=()=>account?request.post(base+'/api/auth/login',{data:{email:account.Email,password:account.Password}}):request.post(base+'/api/auth/dev-login',{headers:{origin,'X-Development-Login':'1'},data:{role}})
  let res=await attempt()
  if(res.status()===429){console.log('Login rate limit: waiting for window reset');await new Promise(resolve=>setTimeout(resolve,62000));res=await attempt()}
  expect(res.status(),role+' login').toBe(200)
  const token=(await res.json()).accessToken, headers={authorization:'Bearer '+token}
  const me=await request.get(base+'/api/auth/me',{headers});expect(me.status()).toBe(200)
  return {role,token,headers,...await me.json()}
 }
 const admin=await login('Admin')
 async function get(p:string,headers=admin.headers){const r=await request.get(base+p,{headers});expect(r.status(),p).toBe(200);return r.json()}
 const original=(x:any)=>({id:x.id,rowVersion:x.rowVersion})
 const entry=(x:any)=>({id:x.id,rowVersion:x.rowVersion,dayOfWeek:x.dayOfWeek,startTime:x.startTime,endTime:x.endTime,departmentId:x.departmentId??null,doctorId:x.doctorId??null,notes:x.notes??null})
 try{
  for(const role of ['Doctor','Nurse','Receptionist']){
   const u=await login(role);users.push(u);events[u.id]=[]
   const hub=new HubConnectionBuilder().withUrl(base+'/hubs/hospital',{accessTokenFactory:()=>u.token}).build()
   hub.on('HospitalNotification',(n:any)=>events[u.id].push(n))
   await hub.start();hubs.push(hub)
   console.log('PASS SignalR connected: '+role)
  }
  const doctors=await get('/api/doctors'),nurses=await get('/api/nurses'),deps=await get('/api/departments')
  const doctor=doctors.find((x:any)=>x.userId===users[0].id&&x.isActive)
  const nurse=nurses.find((x:any)=>x.userId===users[1].id&&x.isActive)
  expect(doctor,'demo doctor profile').toBeTruthy();expect(nurse,'demo nurse profile').toBeTruthy()
  const dep=doctor.departments.find((x:any)=>deps.some((d:any)=>d.id===x.departmentId&&d.isActive))
  expect(dep,'active doctor department').toBeTruthy()
  for(const u of users){
   const url='/api/employee-shifts/'+u.id,old=await get(url)
   let slot:any
   for(let day=0;day<7&&!slot;day++)for(let h=1;h<23&&!slot;h++){
    const startTime=String(h).padStart(2,'0')+':41:00',endTime=String(h).padStart(2,'0')+':51:00'
    if(!old.some((x:any)=>x.dayOfWeek===day&&x.startTime<endTime&&x.endTime>startTime))slot={dayOfWeek:day,startTime,endTime}
   }
   expect(slot,u.role+' free slot').toBeTruthy()
   const note='QA weekly live '+u.role+' '+Date.now()
   const r=await request.put(base+url+'/week',{headers:admin.headers,data:{original:old.map(original),shifts:[...old.map(entry),{...slot,departmentId:u.role==='Receptionist'?null:dep.departmentId,doctorId:u.role==='Nurse'?doctor.id:null,notes:note}]}})
   expect(r.status(),u.role+' '+await r.text()).toBe(200)
   let current=await r.json(),item=current.find((x:any)=>x.notes===note)
   expect(item).toBeTruthy();cleanup.push({uid:u.id,id:item.id})
   expect((await get('/api/employee-shifts/mine',u.headers)).some((x:any)=>x.id===item.id&&x.notes===note)).toBe(true)
   console.log('PASS weekly save and personal schedule: '+u.role)
   const has=(id:string,type:string)=>events[id].some(n=>n?.relatedEntityId===item.id&&n?.type===type)
   await expect.poll(()=>has(u.id,'WorkScheduleAdded'),{timeout:5000}).toBe(true)
   console.log('PASS live added: '+u.role)
   for(const other of users.filter(x=>x.id!==u.id)){
    expect(has(other.id,'WorkScheduleAdded')).toBe(false)
    expect((await get('/api/scheduling/notifications',other.headers)).some((x:any)=>x.relatedEntityId===item.id)).toBe(false)
   }
   console.log('PASS notification isolation: '+u.role)
   const upd=await request.put(base+url+'/week',{headers:admin.headers,data:{original:current.map(original),shifts:current.map((x:any)=>({...entry(x),notes:x.id===item.id?note+' edited':x.notes}))}})
   expect(upd.status(),await upd.text()).toBe(200);current=await upd.json();item=current.find((x:any)=>x.id===item.id)
   expect(item.notes).toBe(note+' edited')
   await expect.poll(()=>has(u.id,'WorkScheduleUpdated'),{timeout:5000}).toBe(true)
   console.log('PASS live updated: '+u.role)
   const del=await request.put(base+url+'/week',{headers:admin.headers,data:{original:current.map(original),shifts:current.filter((x:any)=>x.id!==item.id).map(entry)}})
   expect(del.status(),await del.text()).toBe(200)
   await expect.poll(()=>has(u.id,'WorkScheduleRemoved'),{timeout:5000}).toBe(true)
   expect((await get('/api/employee-shifts/mine',u.headers)).some((x:any)=>x.id===item.id)).toBe(false)
   for(const other of users.filter(x=>x.id!==u.id)){expect(has(other.id,'WorkScheduleUpdated')).toBe(false);expect(has(other.id,'WorkScheduleRemoved')).toBe(false)}
   console.log('PASS live removed and isolation: '+u.role)
  }
 }finally{
  for(const hub of hubs)await hub.stop()
  for(const x of cleanup){const latest=await get('/api/employee-shifts/'+x.uid);const item=latest.find((s:any)=>s.id===x.id);if(item)await request.delete(base+'/api/employee-shifts/'+x.uid+'/'+x.id,{headers:admin.headers,params:{rowVersion:item.rowVersion}})}
 }
})

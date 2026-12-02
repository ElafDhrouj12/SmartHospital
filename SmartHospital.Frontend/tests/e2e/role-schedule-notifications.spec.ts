import {test,expect} from '@playwright/test'
test('Role-specific shifts are saved and notifications reach the assigned employee',async({page})=>{
 const base='http://localhost:5128'
 const origin='http://127.0.0.1:5173'
 async function login(role:string){
  const r=await page.request.post(base+'/api/auth/dev-login',{headers:{origin,'X-Development-Login':'1'},data:{role}})
  expect(r.status()).toBe(200)
  return {authorization:'Bearer '+(await r.json()).accessToken}
 }
 const admin=await login('Admin')
 const get=async(path:string,headers=admin)=>{const r=await page.request.get(base+path,{headers});expect(r.status()).toBe(200);return r.json()}
 const staff=await get('/api/staff')
 const doctors=await get('/api/doctors')
 const nurses=await get('/api/nurses')
 const departments=await get('/api/departments')
 const doctor=doctors.find((d:any)=>d.isActive&&d.departments.some((x:any)=>departments.some((y:any)=>y.id===x.departmentId&&y.isActive)))
 expect(doctor).toBeTruthy()
 const dep=doctor.departments.find((x:any)=>departments.some((y:any)=>y.id===x.departmentId&&y.isActive))
 const nurse=nurses.find((n:any)=>n.isActive&&staff.some((s:any)=>s.id===n.userId&&s.isActive&&s.role==='Nurse'))
 const receptionist=staff.find((s:any)=>s.role==='Receptionist'&&s.isActive)
 expect(nurse).toBeTruthy();expect(receptionist).toBeTruthy()
 for(const target of [{uid:doctor.userId,role:'Doctor',departmentId:dep.departmentId,doctorId:null},{uid:nurse.userId,role:'Nurse',departmentId:dep.departmentId,doctorId:doctor.id},{uid:receptionist.id,role:'Receptionist',departmentId:null,doctorId:null}]){
  const path='/api/employee-shifts/'+target.uid
  const existing=await get(path)
  let slot:{dayOfWeek:number;startTime:string;endTime:string}|undefined
  for(let day=0;day<7&&!slot;day++)for(let hour=1;hour<23&&!slot;hour++){
   const startTime=String(hour).padStart(2,'0')+':07:00',endTime=String(hour).padStart(2,'0')+':17:00'
   if(!existing.some((x:any)=>x.dayOfWeek===day&&x.startTime<endTime&&x.endTime>startTime))slot={dayOfWeek:day,startTime,endTime}
  }
  expect(slot).toBeTruthy()
  if(target.role!=='Receptionist'){
   const invalid=await page.request.post(base+path,{headers:admin,data:{...slot}})
   expect(invalid.status()).toBe(400)
  }
  const created=await page.request.post(base+path,{headers:admin,data:{...slot,departmentId:target.departmentId,doctorId:target.doctorId}})
  expect(created.status(),target.role+': '+await created.text()).toBe(200)
  const item=await created.json()
  try{
   expect(item.departmentId??null).toBe(target.departmentId)
   expect(item.doctorId??null).toBe(target.doctorId)
   if(target.role!=='Receptionist'){
    const own=await login(target.role)
    const me=await get('/api/auth/me',own)
    if(me.id===target.uid){
     expect((await get('/api/employee-shifts/mine',own)).some((x:any)=>x.id===item.id)).toBe(true)
     expect((await get('/api/scheduling/notifications',own)).some((x:any)=>x.relatedEntityId===item.id&&x.type==='WorkScheduleAdded')).toBe(true)
    }
   }
  }finally{
   const removed=await page.request.delete(base+path+'/'+item.id,{headers:admin,params:{rowVersion:item.rowVersion}})
   expect(removed.status()).toBe(204)
  }
 }
})

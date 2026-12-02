import {useState,type FormEvent} from 'react'
import {useQuery,useQueryClient} from '@tanstack/react-query'
import {useTranslation} from 'react-i18next'
import {CalendarClock,Plus,Trash2} from 'lucide-react'
import {useAuth} from '../../app/AuthStore'
import {listDoctors,listDepartments} from './staffApi'
import {type Duty,addShift,addDuty,removeShift,removeDuty,getShifts,getDuties} from './schedulingApi'
import {getStaffError} from './staffUi'
import EmployeeSchedules from './EmployeeSchedules'
import {useSearchParams} from 'react-router-dom'

const days=['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday']
const input='mt-2 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm'
export default function DoctorSchedulingPage(){
 const {session}=useAuth();const {t}=useTranslation();const qc=useQueryClient()
 const [params]=useSearchParams()
 const admin=session?.roles.includes('Admin')===true
 const doctors=useQuery({queryKey:['staff-doctors'],queryFn:listDoctors})
 const depts=useQuery({queryKey:['staff-departments'],queryFn:listDepartments,enabled:admin})
 const [doctorId,setDoctorId]=useState('')
 const [day,setDay]=useState(1)
 const [start,setStart]=useState('08:00')
 const [end,setEnd]=useState('16:00')
 const [dutyDate,setDutyDate]=useState('')
 const [departmentId,setDepartmentId]=useState('')
 const [dutyType,setDutyType]=useState<'Emergency'|'Outpatient'>('Emergency')
 const [busy,setBusy]=useState(false)
 const [error,setError]=useState('');const [notice,setNotice]=useState('')
 const doctor=doctors.data?.find(x=>x.id===doctorId)
 const shifts=useQuery({queryKey:['schedules',doctorId],queryFn:()=>getShifts(doctorId),enabled:!!doctorId})
 const duties=useQuery({queryKey:['duties'],queryFn:()=>getDuties()})
 const doctorDuties=(duties.data??[]).filter(x=>!doctorId||x.doctorId===doctorId)
 async function perform(operation:()=>Promise<unknown>){
   setBusy(true);setError('');setNotice('')
   try{await operation();await Promise.all([qc.invalidateQueries({queryKey:['schedules']}),qc.invalidateQueries({queryKey:['employee-shifts']}),qc.invalidateQueries({queryKey:['duties']}),qc.invalidateQueries({queryKey:['leave-conflicts']})]);setNotice(t('staffSaved'))}
   catch(e){setError(getStaffError(e,t('staffSaveFailed')))}
   finally{setBusy(false)}
 }
 function createShift(e:FormEvent){
  e.preventDefault()
  if(!doctorId)return
  void perform(()=>addShift(doctorId,day,start,end))
 }
 function createDuty(e:FormEvent){
   e.preventDefault();if(!doctorId||!departmentId||!dutyDate)return
   void perform(()=>addDuty({doctorId,departmentId,dutyDate,startTime:start,endTime:end,dutyType}))
 }
 return <div className="space-y-5">
  <header className="rounded-3xl border border-blue-100 bg-gradient-to-r from-blue-50 to-white p-7">
   <div className="flex items-center gap-3"><CalendarClock size={29} className="text-blue-700"/><div>
    <h2 className="text-xl font-bold">{t('doctorScheduling')}</h2><p className="mt-1 text-sm text-slate-500">{t('scheduleIntro')}</p>
   </div></div>
  </header>
  {admin&&<EmployeeSchedules initialCategory={params.get("category")==="Nurse"?"Nurse":params.get("category")==="Receptionist"?"Receptionist":params.get("category")==="Admin"?"Admin":"Doctor"} initialEmployee={params.get("employee")??""}/>}
  {error&&<p role="alert" className="rounded-xl bg-red-50 p-4 text-red-700">{error}</p>}
  {notice&&<p role="status" className="rounded-xl bg-emerald-50 p-4 text-emerald-700">{notice}</p>}
  <section className="rounded-3xl border border-slate-100 bg-white p-6 shadow-sm">
   {admin&&<h3 className="mb-3 font-bold">{t('dutyBoard')}</h3>}
   <label className="block max-w-lg text-sm font-semibold">{t('selectDoctor')}
    <select aria-label={admin?"Select doctor for duty":t('selectDoctor')} value={doctorId} onChange={e=>setDoctorId(e.target.value)} className={input}>
     <option value="">{t('chooseDoctor')}</option>
     {(doctors.data??[]).filter(d=>admin||d.email===session?.email).map(d=><option key={d.id} value={d.id}>{d.fullName}</option>)}
    </select>
   </label>
  </section>
  {!admin&&doctor&&<section className="rounded-3xl border border-slate-100 bg-white p-6 shadow-sm">
   <h3 className="mb-5 text-lg font-bold">{t('shifts')} — {doctor.fullName}</h3>
   <div className="overflow-x-auto"><table className="w-full min-w-[500px] text-sm">
    <thead><tr className="border-b text-slate-500"><th className="py-3 text-start">{t('weekDay')}</th><th className="text-start">{t('startTime')}</th><th className="text-start">{t('endTime')}</th><th className="text-start">{t('action')}</th></tr></thead>
    <tbody>{(shifts.data??[]).map(x=><tr key={x.id} className="border-b border-slate-100">
     <td className="py-3">{days[x.dayOfWeek]}</td><td>{x.startTime}</td><td>{x.endTime}</td>
     <td>{admin&&<button disabled={busy} onClick={()=>{if(window.confirm(t('confirmArchiveShift')))void perform(()=>removeShift(x))}} className="text-red-700"><Trash2 size={17}/></button>}</td>
    </tr>)}</tbody>
   </table></div>
   {admin&&<form onSubmit={createShift} className="mt-6 flex flex-wrap items-end gap-3">
    <label className="text-sm">{t('weekDay')}<select value={day} onChange={e=>setDay(Number(e.target.value))} className={input}>
      {days.map((value,index)=><option key={value} value={index}>{value}</option>)}</select></label>
    <label className="text-sm">{t('startTime')}<input type="time" required value={start} onChange={e=>setStart(e.target.value)} className={input}/></label>
    <label className="text-sm">{t('endTime')}<input type="time" required value={end} onChange={e=>setEnd(e.target.value)} className={input}/></label>
    <button disabled={busy} className="inline-flex items-center gap-1 rounded-xl bg-blue-600 px-4 py-3 text-sm font-semibold text-white disabled:opacity-40"><Plus size={16}/>{t('addShift')}</button>
   </form>}
  </section>}
  <section className="rounded-3xl border border-slate-100 bg-white p-6 shadow-sm">
   <h3 className="mb-5 text-lg font-bold">{t('dutyBoard')}</h3>
   {!doctorDuties.length?<p className="text-sm text-slate-500">{t('noDuties')}</p>:
    <div className="overflow-x-auto"><table className="w-full min-w-[680px] text-sm">
     <thead><tr className="border-b text-slate-500"><th className="py-3 text-start">{t('dutyDate')}</th><th className="text-start">{t('selectDoctor')}</th><th className="text-start">{t('staffDepartment')}</th><th className="text-start">{t('dutyType')}</th><th className="text-start">{t('startTime')}</th><th className="text-start">{t('action')}</th></tr></thead>
     <tbody>{doctorDuties.map((x:Duty)=><tr key={x.id} className="border-b border-slate-100">
      <td className="py-3">{x.dutyDate}</td><td>{doctors.data?.find(d=>d.id===x.doctorId)?.fullName||'—'}</td>
      <td>{depts.data?.find(d=>d.id===x.departmentId)?.name||'—'}</td><td>{x.dutyType}</td><td>{x.startTime}–{x.endTime}</td>
      <td>{admin&&<button disabled={busy} onClick={()=>{if(window.confirm(t('confirmRemoveDuty')))void perform(()=>removeDuty(x))}} className="text-red-700"><Trash2 size={17}/></button>}</td>
     </tr>)}</tbody>
    </table></div>}
   {admin&&doctor&&<form onSubmit={createDuty} className="mt-6 grid gap-3 border-t border-slate-100 pt-5 md:grid-cols-3">
    <label className="text-sm">{t('dutyDate')}<input aria-label={t('dutyDate')} required type="date" value={dutyDate} onChange={e=>setDutyDate(e.target.value)} className={input}/></label>
    <label className="text-sm">{t('staffDepartment')}<select aria-label={t('staffDepartment')} required value={departmentId} onChange={e=>setDepartmentId(e.target.value)} className={input}>
     <option value="">{t('chooseDepartment')}</option>
     {doctor.departments.filter(m=>depts.data?.some(d=>d.id===m.departmentId&&d.isActive)).map(m=><option key={m.departmentId} value={m.departmentId}>{m.name}</option>)}
    </select></label>
    <label className="text-sm">{t('dutyType')}<select value={dutyType} onChange={e=>setDutyType(e.target.value as 'Emergency'|'Outpatient')} className={input}>
     <option>Emergency</option><option>Outpatient</option></select></label>
    <p className="text-xs text-slate-500 md:col-span-3">{t('workEligibility')}</p>
    <button disabled={busy} className="rounded-xl bg-blue-600 px-4 py-3 text-sm font-semibold text-white disabled:opacity-40">{t('addDuty')}</button>
   </form>}
  </section>
 </div>
}

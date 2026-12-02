import {useState,type FormEvent} from 'react'
import {useQuery,useQueryClient} from '@tanstack/react-query'
import {useTranslation} from 'react-i18next'
import {useAuth} from '../../app/AuthStore'
import {getPatients} from '../patients/patientApi'
import {listDoctors,listNurses} from './staffApi'
import {allStaffCases,referStaffCase} from './staffCasesApi'
import {getStaffError} from './staffUi'
import {Link} from 'react-router-dom'

const field='mt-2 w-full rounded-xl border border-slate-200 bg-white p-3 text-sm'
export default function CaseAssignmentPage(){
 const {session}=useAuth();const {i18n}=useTranslation()
 const admin=session?.roles.includes('Admin')===true
 const qc=useQueryClient()
 const [search,setSearch]=useState('')
 const [patient,setPatient]=useState('')
 const [assignee,setAssignee]=useState('')
 const [reason,setReason]=useState('')
 const [busy,setBusy]=useState(false)
 const [error,setError]=useState('')
 const [message,setMessage]=useState('')
 const patients=useQuery({queryKey:['referral-patients',search],queryFn:()=>getPatients(search,1,false),
   enabled:admin&&search.trim().length>=2})
 const doctors=useQuery({queryKey:['staff-doctors'],queryFn:listDoctors,enabled:admin})
 const nurses=useQuery({queryKey:['staff-nurses'],queryFn:listNurses,enabled:admin})
 const referrals=useQuery({queryKey:['all-staff-cases'],queryFn:allStaffCases,enabled:admin})
 const ar=i18n.language.startsWith('ar')
 const tr=(en:string,arabic:string)=>ar?arabic:en
 async function run(action:()=>Promise<unknown>){
  setBusy(true);setError('');setMessage('')
  try{await action();setMessage(tr('Saved successfully.','تم الحفظ بنجاح.'))}
  catch(e){setError(getStaffError(e,tr('Operation failed.','فشلت العملية.')))}
  finally{setBusy(false)}
 }
 async function assign(e:FormEvent){
  e.preventDefault()
  await run(async()=>{
   await referStaffCase(patient,assignee,reason)
   await qc.invalidateQueries({queryKey:['all-staff-cases']})
   setPatient('');setSearch('');setReason('')
  })
 }
 if(!admin)return <p role="alert">{tr('Admin only.','للأدمن فقط.')}</p>
 const staff=[
  ...(doctors.data??[]).filter(x=>x.isActive).map(x=>({id:x.userId,label:x.fullName+' — Doctor'})),
  ...(nurses.data??[]).filter(x=>x.isActive).map(x=>({id:x.userId,label:x.fullName+' — Nurse'}))
 ]
 return <div className="space-y-6">
  <section className="rounded-3xl border border-slate-100 bg-white p-6">
   <h2 className="text-xl font-bold">{tr('Refer a patient case','إحالة حالة مريض')}</h2>
   <p className="mt-2 text-sm text-slate-500">{tr('Assign a real registered patient to an active doctor or nurse. The recipient receives a private notification.','إحالة مريض مسجل إلى دكتور أو ممرضة فعّالين مع إرسال إشعار خاص.')}</p>
   {error&&<p role="alert" className="mt-4 text-red-700">{error}</p>}
   {message&&<p role="status" className="mt-4 text-emerald-700">{message}</p>}
   <form onSubmit={e=>void assign(e)} className="mt-5 grid gap-4 md:grid-cols-2">
    <label className="text-sm font-semibold">{tr('Search patient','البحث عن مريض')}
     <input className={field} value={search} onChange={e=>{setSearch(e.target.value);setPatient('')}} placeholder={tr('Patient name','اسم المريض')}/></label>
    <label className="text-sm font-semibold">{tr('Patient','المريض')}
     <select className={field} value={patient} onChange={e=>setPatient(e.target.value)} required>
      <option value="">{tr('Choose patient','اختر المريض')}</option>
      {(patients.data?.items??[]).map(x=><option key={x.id} value={x.id}>{x.fullName}</option>)}
     </select></label>
    <label className="text-sm font-semibold">{tr('Assign to','إحالة إلى')}
     <select className={field} value={assignee} onChange={e=>setAssignee(e.target.value)} required>
      <option value="">{tr('Choose doctor or nurse','اختر الدكتور أو الممرضة')}</option>
      {staff.map(x=><option value={x.id} key={x.id}>{x.label}</option>)}
     </select></label>
    <label className="text-sm font-semibold md:col-span-2">{tr('Referral reason','سبب الإحالة')}
     <textarea className={field} maxLength={1000} rows={3} value={reason} onChange={e=>setReason(e.target.value)} required/></label>
    <button disabled={busy} className="rounded-xl bg-blue-600 px-5 py-3 font-semibold text-white disabled:opacity-40">
     {tr('Assign case and notify','إحالة الحالة وإرسال إشعار')}</button>
   </form>
  </section>
  <section className="rounded-3xl border border-slate-100 bg-white p-6">
   <h3 className="text-lg font-bold">{tr('Referral registry','سجل الإحالات')}</h3>
   {referrals.isPending?<p>{tr('Loading…','جار التحميل…')}</p>:referrals.isError?<p role="alert">{tr('Unable to load referrals.','تعذّر تحميل الإحالات.')}</p>:
   <div className="mt-4 space-y-2">{referrals.data?.length?referrals.data.map(x=><article key={x.id} className="rounded-xl border border-slate-200 p-4 text-sm">
     <p className="font-semibold">{x.patientName} → {x.assigneeName} ({x.assigneeRole})</p>
     <p className="mt-1">{x.reason}</p>
     <p className="mt-1 text-slate-500">{x.status} · {new Date(x.createdAt).toLocaleString()}</p>
     {x.treatmentNotes&&<p className="mt-2 rounded-lg bg-slate-50 p-2">{x.treatmentNotes}</p>}
    </article>):<p className="text-sm text-slate-500">{tr('No referrals yet.','لا توجد إحالات بعد.')}</p>}</div>}
  </section>
  <section className="rounded-3xl border border-slate-100 bg-white p-6">
   <h3 className="text-lg font-bold">{tr('Nurse shift management','إدارة دوام الممرضات')}</h3>
   <Link className="mt-3 inline-block text-sm font-semibold text-blue-700" to="/scheduling?category=Nurse">{tr("Manage nurse assignments in Scheduling","إدارة مناوبات التمريض في الجدولة")}</Link>
  </section>
 </div>
}

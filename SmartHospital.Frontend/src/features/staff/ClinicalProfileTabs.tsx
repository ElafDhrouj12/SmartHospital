import {useState,type ReactNode} from 'react'
import {useQuery,useQueryClient} from '@tanstack/react-query'
import {useSearchParams} from 'react-router-dom'
import {useTranslation} from 'react-i18next'
import {ClipboardList,CheckCircle2,X} from 'lucide-react'
import {useAuth} from '../../app/AuthStore'
import {listDoctors} from './staffApi'
import {MyWorkSchedule} from './EmployeeSchedules'
import {NurseTasks} from '../emergency/EmergencyPages'
import {myStaffCases,caseDetails,completeStaffCase,type StaffCase} from './staffCasesApi'
import {listDoctorActivities} from './facilitiesApi'
import {getStaffError} from './staffUi'

type Tab='schedule'|'referred'|'treated'|'leave'|'tasks'
export default function ClinicalProfileTabs({leaveContent}:{leaveContent:ReactNode}){
 const {session}=useAuth();const {t,i18n}=useTranslation()
 const qc=useQueryClient()
 const [params,setParams]=useSearchParams()
 const [tab,setTab]=useState<Tab>(params.has('case')?'referred':'schedule')
 const [notes,setNotes]=useState('')
 const [error,setError]=useState('')
 const [busy,setBusy]=useState(false)
 const doctorRole=session?.roles.includes('Doctor')===true
 const nurseRole=session?.roles.includes('Nurse')===true
 const doctors=useQuery({queryKey:['staff-doctors'],queryFn:listDoctors,enabled:doctorRole})
 const doctor=doctors.data?.find(x=>x.email.toLowerCase()===session?.email.toLowerCase())
 const previousActivity=useQuery({queryKey:['doctor-activity',doctor?.id],
   queryFn:()=>listDoctorActivities(doctor!.id),enabled:!!doctor&&tab==='treated'})
 const caseId=params.get('case')
 const activeTab=caseId?(params.get('tab')==='treated'?'treated':'referred'):tab
 const cases=useQuery({queryKey:['my-staff-cases',activeTab],
   queryFn:()=>myStaffCases(activeTab==='treated'?'Treated':'Referred'),
   enabled:(doctorRole||nurseRole)&&(activeTab==='referred'||activeTab==='treated')})
 const selected=useQuery({queryKey:['staff-case-detail',caseId],
   queryFn:()=>caseDetails(caseId!),enabled:!!caseId&&(doctorRole||nurseRole)})
 if(!doctorRole&&!nurseRole)return null
 const arabic=i18n.language.startsWith('ar')
 function close(){setParams(existing=>{const next=new URLSearchParams(existing);next.delete('case');return next});setError('');setNotes('')}
 async function markTreated(record:StaffCase){
   if(!notes.trim())return
   setBusy(true);setError('')
   try{
     await completeStaffCase(record,notes)
     await qc.invalidateQueries({queryKey:['my-staff-cases']})
     await qc.invalidateQueries({queryKey:['staff-case-detail',record.id]})
     close();setTab('treated')
   }catch(err){setError(getStaffError(err,t('staffSaveFailed')))}
   finally{setBusy(false)}
 }
 const label=(key:string,en:string,ar:string)=>t(key,{defaultValue:arabic?ar:en})
 return <div className="space-y-4">
  <div role="tablist" aria-label="Profile tabs" className="flex flex-wrap gap-2">
   {((nurseRole?['schedule','referred','treated','leave','tasks']:['schedule','referred','treated','leave']) as Tab[]).map(key=><button type="button" role="tab" aria-selected={activeTab===key}
     key={key} onClick={()=>{close();setTab(key)}}
     className={`rounded-xl border px-4 py-2 text-sm font-semibold ${activeTab===key?'border-blue-600 bg-blue-600 text-white':'border-slate-200 bg-white text-slate-700'}`}>
     {key==='tasks'?(arabic?'مهامي':'My Tasks'):key==='schedule'?label('profileShifts','My shifts','دوامي'):key==='referred'
     ?label('referredCases','Referred cases','الحالات المحوّلة إليّ')
     :key==='treated'?label('treatedCases','Treated cases','الحالات التي عالجتها'):t('requestLeave')}
    </button>)}
  </div>
  {activeTab==='tasks'&&nurseRole&&<div role="tabpanel"><NurseTasks/></div>}
  {activeTab==='leave'&&<div role="tabpanel">{leaveContent}</div>}
  {activeTab==='schedule'&&<div role="tabpanel"><MyWorkSchedule/></div>}
  {(activeTab==='referred'||activeTab==='treated')&&<div role="tabpanel" className="rounded-3xl border border-slate-100 bg-white p-6 shadow-sm">
    {cases.isPending?<p>{t('staffLoading')}</p>:cases.isError?<p role="alert">{t('staffSaveFailed')}</p>:
     !cases.data?.length?<p className="text-sm text-slate-500">{activeTab==='referred'
     ?label('noReferredCases','No cases referred to you yet.','لا توجد حالات محوّلة إليك حالياً.')
     :label('noTreatedCases','No treated cases recorded yet.','لا توجد حالات معالجة مسجلة بعد.')}</p>:
     <div className="space-y-3">{cases.data?.map(record=><article key={record.id}
        className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 p-4">
       <div><p className="font-semibold">{record.patientName}</p>
         <p className="mt-1 text-sm text-slate-500">{record.reason}</p>
         <p className="mt-1 text-xs text-slate-400">{new Date(record.createdAt).toLocaleString()}</p></div>
       <button type="button" onClick={()=>setParams({case:record.id,tab:activeTab})}
         className="inline-flex items-center gap-2 rounded-xl border border-blue-200 px-4 py-2 text-sm font-semibold text-blue-700">
         <ClipboardList size={16}/>{label('viewCaseDetails','View details','تفاصيل الحالة')}</button>
     </article>)}</div>}
  </div>}
  {activeTab==='treated'&&doctor&&<div className="mt-6 border-t border-slate-100 pt-5">
    <h4 className="mb-3 font-semibold">{label('previousDoctorActivity','Previous examinations and treatments','الفحوصات والعلاجات السابقة')}</h4>
    {previousActivity.isPending?<p>{t('staffLoading')}</p>:previousActivity.isError?<p role="alert">{t('staffSaveFailed')}</p>:
      !previousActivity.data?.length?<p className="text-sm text-slate-500">{label('noPreviousActivity','No previous activities recorded.','لا توجد أنشطة سابقة.')}</p>:
      <div className="space-y-2">{previousActivity.data.map(x=><article key={x.id} className="rounded-xl border border-slate-200 p-4 text-sm">
         <p className="font-semibold">{x.patientName} — {x.activityType}: {x.title}</p>
         <p className="mt-1 text-xs text-slate-500">{new Date(x.performedAt).toLocaleString()}</p>
         {x.notes&&<p className="mt-2">{x.notes}</p>}
      </article>)}</div>}
  </div>}
  {!!caseId&&<div role="dialog" aria-label={label('caseDetails','Case details','تفاصيل الحالة')}
    className="mt-5 rounded-2xl border border-blue-200 bg-blue-50/30 p-5">
    <div className="mb-4 flex justify-between gap-3"><h4 className="font-bold">{label('caseDetails','Case details','تفاصيل الحالة')}</h4>
      <button type="button" aria-label={t('close')} onClick={close}><X size={18}/></button></div>
    {selected.isPending?<p>{t('staffLoading')}</p>:selected.isError?<p role="alert">{label('caseAccessDenied','Case not found or access denied.','الحالة غير موجودة أو لا تملك صلاحية الوصول.')}</p>:
    selected.data&&<>
      <p className="font-semibold">{selected.data.patientName}</p>
      <p className="mt-2 text-sm"><strong>{label('referralReason','Reason','سبب الإحالة')}:</strong> {selected.data.reason}</p>
      <p className="mt-2 text-sm"><strong>{label('caseStatus','Status','الحالة')}:</strong> {selected.data.status}</p>
      <p className="mt-2 text-sm"><strong>{label('assignedTo','Assigned to','المكلّف')}:</strong> {selected.data.assigneeName}</p>
      <p className="mt-2 text-sm">{new Date(selected.data.createdAt).toLocaleString()}</p>
      {selected.data.treatmentNotes&&<p className="mt-3 rounded-lg bg-white p-3 text-sm">{selected.data.treatmentNotes}</p>}
      {error&&<p role="alert" className="mt-3 text-sm text-red-700">{error}</p>}
      {selected.data.status==='Referred'&&<div className="mt-4 space-y-3">
       <label className="block text-sm font-semibold">{label('treatmentNotes','Treatment notes','تفاصيل العلاج')}
        <textarea aria-label={label('treatmentNotes','Treatment notes','تفاصيل العلاج')} value={notes}
         maxLength={2000} onChange={e=>setNotes(e.target.value)}
         className="mt-2 w-full rounded-xl border border-slate-200 bg-white p-3" rows={3}/></label>
       <button type="button" disabled={busy||!notes.trim()} onClick={()=>void markTreated(selected.data)}
        className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-40">
        <CheckCircle2 size={17}/>{label('markCaseTreated','Mark as treated','تسجيل معالجة الحالة')}</button>
      </div>}
    </>}
  </div>}
 </div>
}

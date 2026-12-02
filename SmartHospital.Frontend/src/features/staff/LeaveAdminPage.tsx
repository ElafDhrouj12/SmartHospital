import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { AlertTriangle, CalendarCheck2, Check, X } from 'lucide-react'
import { useAuth } from '../../app/AuthStore'
import { getAdminLeave, getLeaveConflicts, reviewLeave, type Leave } from './schedulingApi'
import { getStaffError } from './staffUi'

export default function LeaveAdminPage(){
 const {session}=useAuth();const {t}=useTranslation();const qc=useQueryClient()
 const [params,setParams]=useSearchParams()
 const [error,setError]=useState('');const [notice,setNotice]=useState('')
 const [note,setNote]=useState('');const [busy,setBusy]=useState(false)
 const admin=session?.roles.includes('Admin')===true
 const selectedId=params.get('request')
 const requests=useQuery({queryKey:['admin-leave'],queryFn:getAdminLeave,enabled:admin})
 const selected=requests.data?.find(x=>x.id===selectedId)??null
 const conflicts=useQuery({queryKey:['leave-conflicts',selectedId],
   queryFn:()=>getLeaveConflicts(selectedId!),enabled:admin&&!!selectedId&&selected?.status==='Pending'})
 async function decide(leave:Leave,decision:'Approved'|'Rejected'){
   if(!window.confirm(decision==='Approved'?'Approve this leave request?':'Reject this leave request?'))return
   setBusy(true);setError('');setNotice('')
   try{
     await reviewLeave(leave.id,decision,leave.rowVersion,note)
     await Promise.all([qc.invalidateQueries({queryKey:['admin-leave']}),qc.invalidateQueries({queryKey:['my-leave']}),qc.invalidateQueries({queryKey:['notifications']})])
     setParams({});setNote('');setNotice(t('staffSaved'))
   }catch(e){setError(getStaffError(e,t('staffSaveFailed')))}
   finally{setBusy(false)}
 }
 if(!admin)return <p role="alert" className="rounded-2xl bg-white p-8 text-red-700">{t('staffAdminOnly')}</p>
 return <div className="space-y-5">
   <header className="rounded-3xl border border-blue-100 bg-gradient-to-r from-blue-50 to-white p-7">
     <div className="flex items-center gap-3"><CalendarCheck2 size={28} className="text-blue-700"/>
       <div><h2 className="text-xl font-bold">{t('leaveRequests')}</h2><p className="mt-1 text-sm text-slate-500">{t('archiveHubIntro')}</p></div>
     </div>
   </header>
   {error&&<p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}
   {notice&&<p role="status" className="rounded-xl bg-emerald-50 p-3 text-sm text-emerald-700">{notice}</p>}
   <section className="rounded-3xl border border-slate-100 bg-white p-6 shadow-sm">
     {requests.isPending?<p>{t('staffLoading')}</p>:requests.isError?<p role="alert">{t('staffSaveFailed')}</p>:
     !requests.data?.length?<p>{t('noLeave')}</p>:
     <div className="overflow-x-auto"><table className="w-full min-w-[760px] text-sm">
       <thead><tr className="border-b border-slate-200 text-slate-500">
         {[t('patientName'),t('leaveType'),t('leaveStart'),t('leaveEnd'),t('leaveStatus'),t('action')].map(x=><th key={x} className="py-3 text-start">{x}</th>)}
       </tr></thead>
       <tbody>{requests.data.map(x=><tr key={x.id} className="border-b border-slate-100">
         <td className="py-4 font-semibold">{x.employeeName}</td>
         <td>{x.leaveType}<p className="max-w-[220px] break-words text-xs text-slate-500">{x.reason}</p></td>
         <td>{new Date(x.startUtc).toLocaleString()}</td><td>{new Date(x.endUtc).toLocaleString()}</td>
         <td>{x.status}</td>
         <td><button onClick={()=>setParams({request:x.id})} className="font-semibold text-blue-600">{t('leaveReview')}</button></td>
       </tr>)}</tbody>
     </table></div>}
   </section>
   {selected&&<section role="dialog" aria-label={t('leaveReview')} className="rounded-3xl border border-blue-200 bg-white p-6 shadow-sm">
     <div className="mb-4 flex justify-between"><h3 className="text-lg font-bold">{t('leaveReview')}: {selected.employeeName}</h3>
       <button aria-label={t('close')} onClick={()=>setParams({})}><X size={20}/></button>
     </div>
     <p className="mb-4 text-sm">{selected.leaveType}: {selected.reason}</p>
     {selected.status==='Pending'&&<>
       <div className="mb-4 rounded-xl border border-amber-200 bg-amber-50 p-4">
         <h4 className="flex items-center gap-2 font-semibold text-amber-800"><AlertTriangle size={17}/>{t('conflictDuties')}</h4>
         {conflicts.isPending?<p className="mt-2">{t('staffLoading')}</p>:conflicts.isError?<p role="alert">{t('staffSaveFailed')}</p>:
          <div className="space-y-2">
           <p className="text-sm">{conflicts.data?.dutyConflicts??0} {t('conflictDuties')}</p>
           {conflicts.data?.duties.map(duty=><div key={duty.id} className="text-sm">
             {duty.dutyDate} · {duty.startTime}–{duty.endTime} · {duty.dutyType}
             <Link className="ms-3 font-semibold text-blue-700 underline" to="/scheduling">{t('dutyBoard')}</Link>
           </div>)}
           {(conflicts.data?.dutyConflicts??0)>0&&<p className="text-sm font-semibold text-amber-800">{t('resolveDutyFirst')}</p>}
          </div>}
       </div>
       <p className="mb-4 rounded-xl bg-blue-50 p-4 text-sm text-blue-800">{t('noAppointmentsYet')}</p>
       <label className="mb-4 block text-sm font-medium">{t('leaveReviewNote')}
         <textarea className="mt-2 w-full rounded-xl border p-3" maxLength={1000} rows={2} value={note} onChange={e=>setNote(e.target.value)}/></label>
       <div className="flex flex-wrap gap-3">
         <button disabled={busy||conflicts.isPending||conflicts.isError||(conflicts.data?.dutyConflicts??0)>0}
           onClick={()=>void decide(selected,'Approved')} className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-40">
           <Check size={16}/>{t('approveLeave')}</button>
         <button disabled={busy} onClick={()=>void decide(selected,'Rejected')}
           className="rounded-xl border border-red-200 px-4 py-2.5 text-sm font-semibold text-red-700">{t('rejectLeave')}</button>
       </div>
     </>}
     {selected.status!=='Pending'&&<p className="text-sm">{selected.status} · {selected.reviewNote||'—'}</p>}
   </section>}
 </div>
}

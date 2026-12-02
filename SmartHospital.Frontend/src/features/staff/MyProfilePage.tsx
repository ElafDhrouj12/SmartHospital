import { useState, type FormEvent } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { CalendarDays, Send, UserRound } from 'lucide-react'
import { useAuth } from '../../app/AuthStore'
import { getMyLeave, submitLeave } from './schedulingApi'
import { getStaffError } from './staffUi'
import ClinicalProfileTabs from './ClinicalProfileTabs'
import {MyWorkSchedule} from './EmployeeSchedules'

const types=['Vacation','SickLeave','Personal','Other']
const input='mt-2 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm'
export default function MyProfilePage(){
  const {session}=useAuth()
  const {t}=useTranslation()
  const qc=useQueryClient()
  const [personalTab,setPersonalTab]=useState<"schedule"|"leave">("schedule")
  const [start,setStart]=useState('')
  const [end,setEnd]=useState('')
  const [leaveType,setType]=useState('Vacation')
  const [reason,setReason]=useState('')
  const [error,setError]=useState('')
  const [notice,setNotice]=useState('')
  const [busy,setBusy]=useState(false)
  const clinicalRole=!!session?.roles.some(role=>role==='Doctor'||role==='Nurse')
  const query=useQuery({queryKey:['my-leave'],queryFn:getMyLeave})
  async function save(event:FormEvent){
    event.preventDefault();setBusy(true);setError('');setNotice('')
    try{
      if(!start||!end||new Date(start)>=new Date(end))throw new Error('Leave end must be after start.')
      await submitLeave({startUtc:new Date(start).toISOString(),endUtc:new Date(end).toISOString(),leaveType,reason})
      await qc.invalidateQueries({queryKey:['my-leave']})
      setStart('');setEnd('');setReason('');setNotice(t('staffSaved'))
    }catch(e){setError(getStaffError(e,t('staffSaveFailed')))}
    finally{setBusy(false)}
  }
  const leaveContent=<div className="space-y-5">
    <section className="rounded-3xl border border-slate-100 bg-white p-6 shadow-sm">
      <h3 className="mb-4 flex items-center gap-2 text-lg font-bold"><CalendarDays size={22}/>{t('requestLeave')}</h3>
      <p className="mb-5 text-sm text-slate-500">Select dates in your local timezone. The API stores UTC instants.</p>
      {error&&<p role="alert" className="mb-4 rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}
      {notice&&<p role="status" className="mb-4 rounded-xl bg-emerald-50 p-3 text-sm text-emerald-700">{notice}</p>}
      <form onSubmit={e=>void save(e)} className="grid gap-4 md:grid-cols-2">
        <label className="block text-sm font-semibold">{t('leaveStart')}
          <input aria-label={t('leaveStart')} required type="datetime-local" className={input} value={start} onChange={e=>setStart(e.target.value)}/></label>
        <label className="block text-sm font-semibold">{t('leaveEnd')}
          <input aria-label={t('leaveEnd')} required type="datetime-local" className={input} value={end} onChange={e=>setEnd(e.target.value)}/></label>
        <label className="block text-sm font-semibold">{t('leaveType')}
          <select aria-label={t('leaveType')} value={leaveType} onChange={e=>setType(e.target.value)} className={input}>
            {types.map(type=><option key={type}>{type}</option>)}</select></label>
        <label className="block text-sm font-semibold md:col-span-2">{t('leaveReason')}
          <textarea aria-label={t('leaveReason')} required maxLength={1000} rows={3}
            className={input} value={reason} onChange={e=>setReason(e.target.value)}/></label>
        <button type="submit" disabled={busy} className="inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-5 py-3 font-semibold text-white disabled:opacity-40">
          <Send size={18}/>{t('submitRequest')}</button>
      </form>
    </section>
    <section className="rounded-3xl border border-slate-100 bg-white p-6 shadow-sm">
      <h3 className="mb-5 text-lg font-bold">{t('personalLeave')}</h3>
      {query.isPending?<p>{t('staffLoading')}</p>:query.isError?<p role="alert">{t('staffSaveFailed')}</p>:
      !query.data?.length?<p className="text-sm text-slate-500">{t('noLeave')}</p>:
      <div className="overflow-x-auto"><table className="w-full min-w-[630px] text-sm">
        <thead><tr className="border-b text-slate-500"><th className="py-3 text-start">{t('leaveType')}</th><th className="text-start">{t('leaveStart')}</th><th className="text-start">{t('leaveEnd')}</th><th className="text-start">{t('leaveStatus')}</th></tr></thead>
        <tbody>{query.data.map(x=><tr key={x.id} className="border-b border-slate-100">
          <td className="py-4">{x.leaveType}<p className="text-xs text-slate-500">{x.reason}</p></td>
          <td>{new Date(x.startUtc).toLocaleString()}</td><td>{new Date(x.endUtc).toLocaleString()}</td>
          <td><span className="rounded-full bg-blue-50 px-3 py-1 text-blue-700">{x.status}</span>
            {x.reviewNote&&<p className="mt-2 text-xs text-slate-500">{x.reviewNote}</p>}</td>
        </tr>)}</tbody>
      </table></div>}
    </section>
  </div>
  return <div className="space-y-5">
    <header className="rounded-3xl border border-blue-100 bg-gradient-to-r from-blue-50 to-white p-7">
      <div className="flex items-center gap-3"><UserRound className="text-blue-700" size={30}/><div>
        <h2 className="text-xl font-bold">{t('myProfile')}</h2>
        <p className="mt-1 text-sm text-slate-500">{session?.fullName} · {session?.email} · {session?.roles.join(', ')}</p>
      </div></div>
    </header>
    {clinicalRole?<ClinicalProfileTabs leaveContent={leaveContent}/>:session?.roles.includes("Receptionist")?<MyWorkSchedule/>:<><div role="tablist" aria-label="Profile tabs" className="flex gap-2">{(["schedule","leave"] as const).map(x=><button key={x} role="tab" aria-selected={personalTab===x} onClick={()=>setPersonalTab(x)} className={`rounded-xl border px-4 py-2 text-sm font-semibold ${personalTab===x?"bg-blue-600 text-white":"bg-white"}`}>{x==="schedule"?t("profileShifts",{defaultValue:"My shifts"}):t("requestLeave")}</button>)}</div><div role="tabpanel">{personalTab==="schedule"?<MyWorkSchedule/>:leaveContent}</div></>}
  </div>
}

import { useState, type FormEvent } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Activity, ClipboardPlus, Search, Stethoscope, X } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { type Doctor } from './staffApi'
import { getPatients } from '../patients/patientApi'
import { addDoctorActivity, listDoctorActivities } from './facilitiesApi'
import { getStaffError } from './staffUi'

export default function DoctorProfilePanel({ doctor, onClose }: {doctor:Doctor;onClose:()=>void}) {
  const { t }=useTranslation()
  const qc=useQueryClient()
  const [newActivity,setNewActivity]=useState(false)
  const [search,setSearch]=useState('')
  const [patientId,setPatientId]=useState('')
  const [type,setType]=useState('Examination')
  const [title,setTitle]=useState('')
  const [notes,setNotes]=useState('')
  const [performedAt,setPerformedAt]=useState(()=>new Date(Date.now()-60000).toISOString().slice(0,16))
  const [error,setError]=useState('')
  const [busy,setBusy]=useState(false)
  const activity=useQuery({queryKey:['doctor-activity',doctor.id],queryFn:()=>listDoctorActivities(doctor.id)})
  const patients=useQuery({queryKey:['doctor-profile-patient-search',search],
    queryFn:()=>getPatients(search,1,false),enabled:newActivity&&search.trim().length>=2})
  async function submit(e:FormEvent) {
    e.preventDefault();setError('');setBusy(true)
    try{
      await addDoctorActivity(doctor.id,patientId,type,title,notes,new Date(performedAt).toISOString())
      await qc.invalidateQueries({queryKey:['doctor-activity',doctor.id]})
      setNewActivity(false);setTitle('');setNotes('');setPatientId('');setSearch('')
    }catch(err){setError(getStaffError(err,t('staffSaveFailed')))}
    finally{setBusy(false)}
  }
  return <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-3">
    <section role="dialog" aria-modal="true" aria-label={t('doctorFullProfile')}
      className="max-h-[94vh] w-full max-w-3xl overflow-y-auto rounded-3xl bg-white p-6 shadow-2xl md:p-8">
      <div className="mb-6 flex items-start gap-4">
        <span className="rounded-2xl bg-blue-100 p-4 text-blue-700"><Stethoscope size={25}/></span>
        <div className="min-w-0 flex-1">
          <h3 className="text-xl font-bold">{doctor.fullName}</h3>
          <p className="mt-1 text-sm text-slate-500">{doctor.email}</p>
          <p className="mt-1 text-sm font-semibold text-blue-700">{doctor.specialty}</p>
          <span className="mt-2 inline-flex rounded-full bg-emerald-50 px-3 py-1 text-xs text-emerald-700">
            {doctor.isActive?t('staffActive'):t('staffInactive')}
          </span>
        </div>
        <button aria-label={t('close')} onClick={onClose} className="rounded-xl p-2 hover:bg-slate-100"><X size={22}/></button>
      </div>
      <div className="rounded-2xl border border-slate-100 bg-slate-50 p-4 text-sm">
        <p className="font-semibold">{t('staffAssignments')}</p>
        <div className="mt-2 flex flex-wrap gap-2">{doctor.departments.length?
          doctor.departments.map(x=><span key={x.departmentId} className="rounded-lg bg-white px-3 py-1.5 text-blue-700">{x.name}</span>):
          <span className="text-slate-500">{t('staffNotAssigned')}</span>}</div>
      </div>
      <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
        <div><h4 className="flex items-center gap-2 text-lg font-bold"><Activity size={21}/>{t('doctorWorkHistory')}</h4>
          <p className="mt-1 text-xs text-slate-500">{t('doctorActivityNote')}</p></div>
        <button onClick={()=>{setNewActivity(v=>!v);setError('')}}
          className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-3 text-sm font-semibold text-white">
          <ClipboardPlus size={17}/>{t('doctorLogActivity')}</button>
      </div>
      {newActivity&&<form onSubmit={e=>void submit(e)} className="mt-4 space-y-4 rounded-2xl border border-blue-100 bg-blue-50/40 p-5">
        {error&&<p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}
        <label className="block text-sm font-semibold">{t('doctorFindPatient')}
          <span className="mt-2 flex items-center gap-2 rounded-xl border bg-white px-3 py-2"><Search size={17}/>
            <input value={search} onChange={e=>{setSearch(e.target.value);setPatientId('')}}
              className="w-full outline-none" placeholder={t('searchPatients')}/>
          </span>
        </label>
        {search.length>=2&&<label className="block text-sm font-semibold">{t('doctorSelectPatient')}
          <select required value={patientId} onChange={e=>setPatientId(e.target.value)}
            className="mt-2 w-full rounded-xl border bg-white px-3 py-2.5">
            <option value="">{t('doctorSelectPatient')}</option>
            {(patients.data?.items??[]).map(p=><option key={p.id} value={p.id}>{p.fullName} — {p.phone||p.id.slice(0,8)}</option>)}
          </select>
          {patients.data?.items.length===0&&<span className="mt-1 block text-xs text-amber-700">{t('doctorNoPatients')}</span>}
        </label>}
        <label className="block text-sm font-semibold">{t('doctorActivityType')}
          <select value={type} onChange={e=>setType(e.target.value)} className="mt-2 w-full rounded-xl border px-3 py-2.5">
            {['Examination','Consultation','Procedure','Surgery','Other'].map(x=><option key={x} value={x}>{x}</option>)}
          </select></label>
        <label className="block text-sm font-semibold">{t('doctorActivityTitle')}
          <input required maxLength={180} value={title} onChange={e=>setTitle(e.target.value)}
            className="mt-2 w-full rounded-xl border px-3 py-2.5"/></label>
        <label className="block text-sm font-semibold">{t('doctorActivityDate')}
          <input type="datetime-local" required value={performedAt}
            onChange={e=>setPerformedAt(e.target.value)} className="mt-2 w-full rounded-xl border px-3 py-2.5"/></label>
        <label className="block text-sm font-semibold">{t('doctorActivityNotes')}
          <textarea maxLength={2000} value={notes} onChange={e=>setNotes(e.target.value)}
            rows={3} className="mt-2 w-full rounded-xl border px-3 py-2.5"/></label>
        <button type="submit" disabled={!patientId||busy}
          className="rounded-xl bg-blue-700 px-5 py-3 text-sm font-semibold text-white disabled:opacity-40">
          {busy?'…':t('staffSave')}</button>
      </form>}
      <div className="mt-5 space-y-3">
        {activity.isPending?<p className="py-5 text-slate-500">{t('staffLoading')}</p>:
          activity.isError?<p role="alert" className="text-red-700">{t('staffSaveFailed')}</p>:
          activity.data?.length===0?<p className="rounded-2xl border border-dashed p-6 text-center text-sm text-slate-500">{t('doctorNoActivity')}</p>:
          activity.data?.map(x=><article key={x.id} className="rounded-2xl border border-slate-200 p-4">
            <div className="flex flex-wrap justify-between gap-2"><h5 className="font-bold">{x.title}</h5>
              <time className="text-xs text-slate-500">{new Date(x.performedAt).toLocaleString()}</time></div>
            <p className="mt-1 text-xs font-semibold text-blue-700">{x.activityType}</p>
            <p className="mt-2 text-sm">{t('doctorPatient')}: <strong>{x.patientName}</strong></p>
            {x.notes&&<p className="mt-2 text-sm text-slate-500">{x.notes}</p>}
          </article>)}
      </div>
    </section>
  </div>
}

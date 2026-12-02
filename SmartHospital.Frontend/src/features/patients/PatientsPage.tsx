import { useState } from 'react'
import { NavLink } from 'react-router-dom'
import axios from 'axios'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { Archive, ClipboardEdit, Plus, Search, ShieldCheck, UserRound, UsersRound, X } from 'lucide-react'
import { useAuth } from '../../app/AuthStore'
import PatientForm from './PatientForm'
import RecordViewToggle, { DemoBadge } from '../../components/RecordViewToggle'
import { isDemoPatient, type RecordView } from '../../components/demoRecords'
import {
  type Patient, getPatients, getPatient, createTemporaryPatient, archivePatient
} from './patientApi'

export default function PatientsPage() {
  const { t } = useTranslation()
  const { session } = useAuth()
  const qc = useQueryClient()
  const roles = session?.roles ?? []
  const canRead = roles.some(role => ['Admin', 'Receptionist', 'Doctor', 'Nurse'].includes(role))
  const canRegister = roles.some(role => role === 'Doctor' || role === 'Nurse' || role === 'Receptionist')
  const canEdit = roles.some(role => role === 'Admin' || role === 'Doctor' || role === 'Nurse')
  const canTemporary = roles.includes('Nurse')
  const canArchive = roles.includes('Admin')
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const [view, setView] = useState<RecordView>('table')
  const [editing, setEditing] = useState<Patient | 'new' | null>(null)
  const [selected, setSelected] = useState<Patient | null>(null)
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')

  const patients = useQuery({
    queryKey: ['patients', search, page],
    queryFn: () => getPatients(search, page, false),
    enabled: canRead,
  })
  const temporary = useMutation({
    mutationFn: createTemporaryPatient,
    onSuccess: async (patient) => {
      setSelected(patient)
      setNotice(t('temporaryCreated'))
      await qc.invalidateQueries({ queryKey: ['patients'] })
    },
    onError: () => setError(t('patientSaveError')),
  })
  const archive = useMutation({
    mutationFn: archivePatient,
    onSuccess: async () => {
      setSelected(null)
      setNotice(t('archived'))
      await qc.invalidateQueries({ queryKey: ['patients'] })
    },
    onError: (err) => setError(axios.isAxiosError(err) && err.response?.status === 409 ? t('conflict') : t('patientSaveError'))
  })

  async function openExisting(id: string) {
    setEditing(null)
    try { setSelected(await getPatient(id)) }
    catch { setError(t('patientSaveError')) }
  }
  function patientSaved(patient: Patient) {
    setEditing(null)
    setSelected(patient)
    setNotice(t(editing === 'new' ? 'patientCreated' : editing?.isTemporary && !patient.isTemporary ? 'completedIdentity' : 'updated'))
    setError('')
    void qc.invalidateQueries({ queryKey: ['patients'] })
  }

  if (!canRead) return <div className="rounded-3xl border border-amber-100 bg-white p-8 text-amber-700">
    <ShieldCheck className="mb-3" size={28}/>{t('notPermitted')}
  </div>

  const pages = Math.max(1, Math.ceil((patients.data?.totalCount ?? 0) / 10))

  return <div className="space-y-6">
    <div className="flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-blue-100 bg-gradient-to-r from-blue-50 to-white p-6 md:p-7">
      <div className="flex items-center gap-4">
        <span className="rounded-2xl bg-blue-600 p-3 text-white"><UsersRound size={26}/></span>
        <div><h2 className="text-xl font-bold text-slate-800">{t('patientRegistry')}</h2>
        <p className="mt-1 max-w-xl text-sm leading-6 text-slate-500">{t('patientHelp')}</p></div>
      </div>
      <div className="flex flex-wrap gap-2">
        {canTemporary && <button disabled={temporary.isPending} onClick={()=>{if(window.confirm(t('temporaryHint'))){setNotice('');setError('');temporary.mutate()}}}
          className="flex items-center gap-2 rounded-xl border border-amber-300 bg-white px-4 py-3 text-sm font-semibold text-amber-800 hover:bg-amber-50 disabled:opacity-50">
          <UserRound size={17}/>{t('temporaryPatient')}
        </button>}
        {canRegister && <button onClick={()=>{setEditing('new');setSelected(null);setError('');setNotice('')}}
          className="flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-3 text-sm font-semibold text-white hover:bg-blue-700">
          <Plus size={17}/>{t('newPatient')}
        </button>}
        {!canEdit && !canRegister && <span className="rounded-xl border border-blue-100 bg-blue-50 px-4 py-3 text-xs font-semibold text-blue-700">{t('readonly')}</span>}
      </div>
    </div>

    {notice && <div role="status" className="rounded-xl border border-emerald-100 bg-emerald-50 p-4 text-sm font-semibold text-emerald-700">{notice}</div>}
    {error && <div role="alert" className="rounded-xl border border-red-100 bg-red-50 p-4 text-sm text-red-700">{error}</div>}

    <section className="rounded-3xl border border-slate-100 bg-white p-6 shadow-sm md:p-7">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div><h3 className="text-lg font-bold text-slate-800">{t('patientList')}</h3>
          <p className="mt-1 text-xs text-slate-400">{t('totalRecords')}: {patients.data?.totalCount ?? '—'}</p>
        </div>
        <div className="flex w-full flex-wrap items-center gap-3 md:w-auto">
          {roles.includes('Admin') && <>

            <NavLink to="/archive" className="rounded-xl border border-slate-200 px-4 py-3 text-sm font-semibold text-slate-600 hover:bg-slate-50">
              {t('archivedPatients')}
            </NavLink>
          </>}
          <RecordViewToggle value={view} onChange={setView}/>
          <label className="flex min-w-0 flex-1 items-center gap-2 rounded-xl border border-slate-200 px-4 py-3 md:w-72 md:flex-none">
            <Search size={17} className="shrink-0 text-slate-400"/>
            <input className="w-full text-sm outline-none" aria-label={t('searchPatients')}
              placeholder={t('searchPatients')} value={search}
              onChange={e=>{setSearch(e.target.value);setPage(1)}}/>
          </label>
        </div>
      </div>
      <p className="mt-4 text-xs text-slate-500">{t('demoRecordsNote')}</p>
      <div className="mt-6 overflow-x-auto">
        {patients.isPending ? <p className="py-12 text-center text-sm text-slate-500">{t('loadingPatients')}</p> :
          patients.isError ? <p role="alert" className="py-12 text-center text-sm text-red-600">{t('statusOffline')}</p> :
          patients.data.items.length === 0 ? <div className="flex flex-col items-center gap-3 py-12 text-sm text-slate-500"><UserRound size={33}/>{t('noPatients')}</div> :
          view === 'table' ? <table className="w-full min-w-[680px] text-sm">
            <thead><tr className="border-b border-slate-100 text-slate-400">
              {[t('patientName'),t('patientStatus'),t('dateOfBirth'),t('phone'),t('createdAt'),t('action')].map(label=>
                <th className="py-3 text-start font-medium" key={label}>{label}</th>)}
            </tr></thead>
            <tbody>{patients.data.items.map(patient=>
              <tr key={patient.id} className="border-b border-slate-50 text-slate-600">
                <td className="py-4 font-semibold text-slate-800"><span className="inline-flex flex-wrap items-center gap-2">{patient.fullName}{isDemoPatient(patient.fullName)&&<DemoBadge/>}</span></td>
                <td className="py-4">{patient.isArchived ?
                  <span className="rounded-full bg-slate-100 px-3 py-1 text-xs">{t('patientArchived')}</span> :
                  patient.isTemporary ? <span className="rounded-full bg-amber-50 px-3 py-1 text-xs text-amber-700">{t('temporaryLabel')}</span> : '—'}</td>
                <td className="py-4">{patient.dateOfBirth || '—'}</td>
                <td className="py-4" dir="ltr">{patient.phone || '—'}</td>
                <td className="py-4">{new Date(patient.createdAt).toLocaleDateString()}</td>
                <td className="py-4"><button className="font-semibold text-blue-600 hover:underline" onClick={()=>{setSelected(patient);setError('')}}>{t('action')}</button></td>
              </tr>)}</tbody>
          </table> : <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {patients.data.items.map(patient=><article key={patient.id} className="flex flex-col rounded-2xl border border-slate-200 p-5 shadow-sm">
              <div className="mb-3 flex items-start gap-3"><span className="rounded-xl bg-blue-50 p-2 text-blue-700"><UserRound size={21}/></span>
                <div className="min-w-0 flex-1"><h4 className="flex flex-wrap items-center gap-2 font-semibold text-slate-800">{patient.fullName}{isDemoPatient(patient.fullName)&&<DemoBadge/>}</h4>
                  <p className="mt-1 text-xs text-slate-500" dir="ltr">{patient.phone||'—'}</p></div>
                {patient.isTemporary&&<span className="rounded-full bg-amber-50 px-2 py-1 text-xs text-amber-700">{t('temporaryLabel')}</span>}
              </div>
              <div className="space-y-2 border-t border-slate-100 pt-3 text-sm"><p>{t('dateOfBirth')}: {patient.dateOfBirth||'—'}</p>
                <p>{t('createdAt')}: {new Date(patient.createdAt).toLocaleDateString()}</p></div>
              <button className="mt-4 self-start font-semibold text-blue-600 hover:underline" onClick={()=>{setSelected(patient);setError('')}}>{t('action')}</button>
            </article>)}
          </div>}
      </div>
      {pages > 1 && <div className="mt-6 flex items-center justify-end gap-3 text-sm">
        <button disabled={page<=1} onClick={()=>setPage(p=>p-1)}
          className="rounded-xl border border-slate-200 px-3 py-2 disabled:opacity-30">{t('previousPage')}</button>
        <span>{t('page')} {page}/{pages}</span>
        <button disabled={page>=pages} onClick={()=>setPage(p=>p+1)}
          className="rounded-xl border border-slate-200 px-3 py-2 disabled:opacity-30">{t('nextPage')}</button>
      </div>}
    </section>

    {editing && <PatientForm key={editing==='new' ? 'new' : editing.id}
      original={editing==='new' ? undefined : editing}
      onClose={()=>setEditing(null)} onSaved={patientSaved} onOpenExisting={id=>void openExisting(id)}/>}

    {selected && !editing && <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-3">
      <section role="dialog" aria-modal="true" aria-label={t('patientDetails')} data-patient-id={selected.id}
        className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-3xl bg-white p-7 shadow-2xl">
        <div className="mb-5 flex items-center justify-between">
          <h3 className="text-xl font-bold text-slate-800">{t('patientDetails')}</h3>
          <button className="rounded-lg p-2 hover:bg-slate-100" onClick={()=>setSelected(null)} aria-label={t('close')}><X size={22}/></button>
        </div>
        <div className="mb-4 flex flex-wrap gap-2">
          {selected.isTemporary && <span className="rounded-full bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-700">{t('temporaryLabel')}</span>}
          {selected.isArchived && <span className="rounded-full bg-slate-100 px-3 py-2 text-xs font-semibold text-slate-600">{t('patientArchived')}</span>}
          {isDemoPatient(selected.fullName)&&<DemoBadge/>}
        </div>
        {[
          [t('patientName'), selected.fullName],
          [t('dateOfBirth'), selected.dateOfBirth],
          [t('gender'), selected.gender],
          [t('phone'), selected.phone],
          [t('address'), selected.address],
          [t('emergencyContact'), selected.emergencyContactName],
          [t('emergencyPhone'), selected.emergencyContactPhone],
        ].map(([label, value])=>
          <div key={label} className="flex justify-between gap-4 border-b border-slate-100 py-3 text-sm">
            <span className="text-slate-500">{label}</span><span className="font-medium text-slate-800">{value || '—'}</span>
          </div>)}
        <div className="mt-5 flex flex-wrap justify-end gap-2">
          {canEdit && !selected.isArchived && <button onClick={()=>{setEditing(selected);setSelected(null)}}
            className="flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-3 text-sm font-semibold text-white hover:bg-blue-700">
            <ClipboardEdit size={16}/>{t(selected.isTemporary ? 'completeIdentity' : 'editPatient')}</button>}
          {canArchive && !selected.isArchived &&
            <button disabled={archive.isPending} onClick={()=>{
              if (window.confirm(t('archiveConfirm'))) archive.mutate(selected)
            }} className="flex items-center gap-2 rounded-xl border border-red-200 px-4 py-3 text-sm font-semibold text-red-700 hover:bg-red-50 disabled:opacity-50">
              <Archive size={16}/>{archive.isPending ? t('archiving') : t('archivePatient')}</button>}
        </div>
      </section>
    </div>}
  </div>
}

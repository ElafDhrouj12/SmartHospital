import { useState } from 'react'
import { NavLink } from 'react-router-dom'
import axios from 'axios'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { Archive, ArchiveRestore, ArrowLeft, ClipboardEdit, Eye, Search, ShieldAlert, UserRound, X } from 'lucide-react'
import { useAuth } from '../../app/AuthStore'
import PatientForm from './PatientForm'
import RecordViewToggle, { DemoBadge } from '../../components/RecordViewToggle'
import { isDemoPatient, type RecordView } from '../../components/demoRecords'
import {
  type Patient, type PossibleDuplicate, getArchivedPatients, getPatient, restoreArchivedPatient
} from './patientApi'

/** Admin-only management of archived patients; all active profiles live in PatientsPage. */
export default function ArchiveViewPage() {
  const { t } = useTranslation()
  const { session } = useAuth()
  const queryClient = useQueryClient()
  const admin = session?.roles.includes('Admin') === true
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const [view, setView] = useState<RecordView>('table')
  const [selected, setSelected] = useState<Patient | null>(null)
  const [editing, setEditing] = useState<Patient | null>(null)
  const [duplicates, setDuplicates] = useState<PossibleDuplicate[]>([])
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  const records = useQuery({
    queryKey: ['admin-archive', search, page],
    queryFn: () => getArchivedPatients(search, page),
    enabled: admin
  })

  async function refreshLists() {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['admin-archive'] }),
      queryClient.invalidateQueries({ queryKey: ['patients'] })
    ])
  }

  const restore = useMutation({
    mutationFn: ({ patient, confirm }: { patient: Patient; confirm: boolean }) =>
      restoreArchivedPatient(patient, confirm),
    onSuccess: async () => {
      setSelected(null)
      setDuplicates([])
      setError('')
      setSuccess(t('archiveRestoredSuccess'))
      await refreshLists()
    },
    onError: err => {
      if (axios.isAxiosError(err) && err.response?.status === 409 &&
        err.response.data?.code === 'PossibleDuplicate') {
        setDuplicates(err.response.data.matches ?? [])
        setError(t('archiveRestoreDuplicate'))
      } else if (axios.isAxiosError(err) && err.response?.status === 409) {
        setError(t('conflict'))
      } else {
        setError(t('archiveActionFailed'))
      }
    }
  })

  function openRecord(patient: Patient) {
    setSelected(patient)
    setEditing(null)
    setDuplicates([])
    setError('')
    setSuccess('')
  }

  function saved(patient: Patient) {
    setEditing(null)
    setSelected(patient)
    setError('')
    setDuplicates([])
    setSuccess(t('archiveSavedSuccess'))
    void refreshLists()
  }

  function restoreWithConfirmation(patient: Patient) {
    openRecord(patient)
    if (window.confirm(t('archiveRestoreConfirm')))
      restore.mutate({ patient, confirm: false })
  }

  async function refreshDetails(patient: Patient) {
    try {
      setSelected(await getPatient(patient.id, true))
      setError('')
      setDuplicates([])
    } catch {
      setError(t('archiveActionFailed'))
    }
  }

  if (!admin) return <section role="alert" className="rounded-3xl border border-rose-100 bg-white p-10 text-rose-700">
    <ShieldAlert size={30} className="mb-3"/>
    <h2 className="text-lg font-bold">{t('archiveNotAllowed')}</h2>
  </section>

  const pages = Math.max(1, Math.ceil((records.data?.totalCount ?? 0) / 10))

  return <div className="space-y-6">
    <header className="rounded-3xl border border-blue-100 bg-gradient-to-r from-blue-50 via-white to-slate-50 p-6 md:p-8">
      <div className="flex flex-wrap items-center gap-4">
        <span className="rounded-2xl bg-blue-600 p-4 text-white"><Archive size={27}/></span>
        <div className="flex-1">
          <h2 className="text-xl font-extrabold text-slate-800">{t('archiveView')}</h2>
          <p className="mt-1 max-w-xl text-sm leading-6 text-slate-500">{t('archiveDescription')}</p>
        </div>
        <span className="rounded-full border border-blue-100 bg-white px-3 py-2 text-xs font-bold text-blue-700">{t('archiveAdminOnly')}</span>
      </div>
      <NavLink to="/patients"
        className="mt-5 inline-flex items-center gap-2 rounded-xl border border-blue-200 bg-white px-4 py-3 text-sm font-semibold text-blue-700 hover:bg-blue-50">
        <ArrowLeft size={17}/>{t('backToPatients')}
      </NavLink>
    </header>

    {success && <p role="status" className="rounded-xl border border-emerald-100 bg-emerald-50 p-4 text-sm font-semibold text-emerald-700">{success}</p>}
    {error && !selected && <p role="alert" className="rounded-xl border border-red-100 bg-red-50 p-4 text-sm text-red-700">{error}</p>}

    <section className="rounded-3xl border border-slate-100 bg-white p-5 shadow-sm md:p-7">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div><h3 className="text-lg font-bold text-slate-800">{t('archiveRecords')}</h3>
          <p className="mt-1 text-xs text-slate-400">{t('totalRecords')}: {records.data?.totalCount ?? '—'}</p>
        </div>
        <div className="flex w-full flex-wrap items-center gap-3 md:w-auto">
        <RecordViewToggle value={view} onChange={setView}/>
        <label className="flex min-w-0 flex-1 items-center gap-3 rounded-xl border border-slate-200 px-4 py-3 md:w-80 md:flex-none">
          <Search size={18} className="shrink-0 text-slate-400"/>
          <input aria-label={t('archiveSearch')} placeholder={t('archiveSearch')}
            className="min-w-0 flex-1 text-sm outline-none"
            value={search} onChange={event => { setSearch(event.target.value); setPage(1) }}/>
        </label>
        </div>
      </div>
      <p className="mb-4 text-xs text-slate-500">{t('demoRecordsNote')}</p>
      {records.isPending ? <p className="py-16 text-center text-slate-500">{t('loadingPatients')}</p>
        : records.isError ? <p role="alert" className="py-16 text-center text-red-600">{t('archiveActionFailed')}</p>
        : records.data.items.length === 0 ? <div className="flex flex-col items-center gap-4 py-16 text-center text-sm text-slate-500">
            <UserRound size={32} className="text-slate-300"/>{t('archiveEmpty')}
          </div>
        : view === 'table' ? <div className="overflow-x-auto">
          <table className="w-full min-w-[750px] text-sm">
            <thead><tr className="border-b border-slate-100 text-slate-400">
              {[t('patientName'),t('patientStatus'),t('dateOfBirth'),t('phone'),t('archiveDate'),t('action')].map(label=>
                <th key={label} className="py-3 text-start font-medium">{label}</th>)}
            </tr></thead>
            <tbody>{records.data.items.map(patient => <tr key={patient.id} className="border-b border-slate-50 text-slate-600">
              <td className="py-4"><span className="inline-flex items-center gap-2 font-semibold text-slate-800">
                {patient.fullName}{isDemoPatient(patient.fullName) && <DemoBadge/>}</span></td>
              <td className="py-4"><span className="rounded-full bg-amber-50 px-3 py-1 text-xs text-amber-700">{t('patientArchived')}</span></td>
              <td className="py-4">{patient.dateOfBirth || '—'}</td>
              <td className="py-4" dir="ltr">{patient.phone || '—'}</td>
              <td className="py-4">{patient.archivedAt ? new Date(patient.archivedAt).toLocaleDateString() : '—'}</td>
              <td className="py-4">
                <div className="flex flex-wrap items-center gap-3">
                  <button className="font-semibold text-blue-600 hover:underline" onClick={()=>openRecord(patient)}>{t('action')}</button>
                  <button className="font-semibold text-slate-600 hover:underline" onClick={()=>{openRecord(patient);setEditing(patient)}}>{t('archiveEdit')}</button>
                  <button disabled={restore.isPending} onClick={()=>restoreWithConfirmation(patient)}
                    className="font-semibold text-emerald-700 hover:underline disabled:opacity-40">{t('archiveRestore')}</button>
                </div>
              </td>
            </tr>)}</tbody>
          </table>
        </div>
        : <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {records.data.items.map(patient => <article key={patient.id}
            className="flex min-w-0 flex-col rounded-2xl border border-slate-200 bg-gradient-to-b from-white to-slate-50/60 p-5 transition hover:border-blue-200 hover:shadow-md">
            <div className="mb-4 flex items-start gap-3">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-blue-100 text-blue-700"><UserRound size={22}/></span>
              <div className="min-w-0 flex-1">
                <h4 className="flex flex-wrap items-center gap-2 font-bold text-slate-800" title={patient.fullName}>{patient.fullName}{isDemoPatient(patient.fullName) && <DemoBadge/>}</h4>
                <span className="text-xs text-slate-500">{patient.phone || '—'}</span>
              </div>
              <span className="rounded-full bg-amber-50 px-2.5 py-1 text-[11px] font-semibold text-amber-700">{t('patientArchived')}</span>
            </div>
            <dl className="space-y-3 border-t border-slate-100 pt-4 text-sm">
              <div className="flex justify-between gap-2"><dt className="text-slate-500">{t('dateOfBirth')}</dt>
                <dd className="font-medium text-slate-700">{patient.dateOfBirth || '—'}</dd></div>
              <div className="flex justify-between gap-2"><dt className="text-slate-500">{t('archiveDate')}</dt>
                <dd className="font-medium text-slate-700">{patient.archivedAt ? new Date(patient.archivedAt).toLocaleDateString() : '—'}</dd></div>
            </dl>
            <div className="mt-auto flex flex-wrap gap-2 pt-5">
              <button onClick={() => openRecord(patient)} className="inline-flex items-center gap-2 rounded-xl border border-blue-200 px-3 py-2 text-sm font-semibold text-blue-700 hover:bg-blue-50">
                <Eye size={16}/>{t('action')}</button>
              <button onClick={() => { openRecord(patient); setEditing(patient) }} className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-100">
                <ClipboardEdit size={16}/>{t('archiveEdit')}</button>
              <button disabled={restore.isPending} onClick={() => restoreWithConfirmation(patient)}
                className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-3 py-2 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-50">
                <ArchiveRestore size={16}/>{t('archiveRestore')}</button>
            </div>
          </article>)}
        </div>}
      {pages > 1 && <div className="mt-6 flex items-center justify-end gap-3 border-t border-slate-100 pt-5 text-sm">
        <button className="rounded-xl border px-3 py-2 disabled:opacity-30" disabled={page <= 1}
          onClick={() => setPage(value => value - 1)}>{t('previousPage')}</button>
        <span>{t('page')} {page}/{pages}</span>
        <button className="rounded-xl border px-3 py-2 disabled:opacity-30" disabled={page >= pages}
          onClick={() => setPage(value => value + 1)}>{t('nextPage')}</button>
      </div>}
    </section>

    {editing && <PatientForm key={editing.id} original={editing} archivedMode
      onClose={() => setEditing(null)} onSaved={saved}
      onOpenExisting={() => setEditing(null)}/>}

    {selected && !editing && <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-3">
      <section role="dialog" aria-modal="true" aria-label={t('archivePatientDetails')}
        className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-3xl bg-white p-7 shadow-2xl">
        <div className="mb-5 flex items-center justify-between">
          <h3 className="text-xl font-bold text-slate-800">{t('archivePatientDetails')}</h3>
          <button aria-label={t('close')} className="rounded-lg p-2 hover:bg-slate-100"
            onClick={() => {setSelected(null);setError('');setDuplicates([])}}><X size={22}/></button>
        </div>
        <div className="mb-4 flex flex-wrap gap-2"><span className="inline-flex rounded-full bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-700">{t('patientArchived')}</span>{isDemoPatient(selected.fullName) && <DemoBadge/>}</div>
        {[
          [t('patientName'), selected.fullName],
          [t('dateOfBirth'), selected.dateOfBirth],
          [t('gender'), selected.gender],
          [t('phone'), selected.phone],
          [t('address'), selected.address],
          [t('emergencyContact'), selected.emergencyContactName],
          [t('emergencyPhone'), selected.emergencyContactPhone],
          [t('archiveDate'), selected.archivedAt],
        ].map(([label, value]) => <div key={label} className="flex justify-between gap-4 border-b border-slate-100 py-3 text-sm">
          <span className="text-slate-500">{label}</span>
          <span className="text-end font-medium text-slate-800">{value || '—'}</span>
        </div>)}
        {!!duplicates.length && <div className="mt-5 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          <p className="mb-3 font-bold">{t('archiveRestoreDuplicate')}</p>
          {duplicates.map(match => <p key={match.id} className="py-1">
            {match.fullName} · {match.phone || '—'} · {match.dateOfBirth || '—'}
          </p>)}
          <button disabled={restore.isPending} className="mt-3 rounded-xl border border-amber-300 px-4 py-2 font-semibold hover:bg-amber-100"
            onClick={() => restore.mutate({ patient: selected, confirm: true })}>{t('archiveRestoreAnyway')}</button>
        </div>}
        {error && <p role="alert" className="mt-4 rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}
        <div className="mt-6 flex flex-wrap justify-end gap-2">
          <button onClick={() => void refreshDetails(selected)}
            className="rounded-xl border border-slate-200 px-4 py-3 text-sm font-semibold text-slate-600">{t('refreshPatient')}</button>
          <button onClick={() => {setEditing(selected);setError('');setDuplicates([])}}
            className="inline-flex items-center gap-2 rounded-xl border border-blue-200 px-4 py-3 text-sm font-semibold text-blue-700">
            <ClipboardEdit size={17}/>{t('archiveEdit')}</button>
          <button disabled={restore.isPending} onClick={() => {
            if(window.confirm(t('archiveRestoreConfirm'))) restore.mutate({patient: selected,confirm: false})
          }} className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-3 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-50">
            <ArchiveRestore size={17}/>{t('archiveRestore')}</button>
        </div>
      </section>
    </div>}
  </div>
}

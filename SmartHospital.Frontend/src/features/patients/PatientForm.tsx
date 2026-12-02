import { useState, type FormEvent } from 'react'
import axios from 'axios'
import { useTranslation } from 'react-i18next'
import { AlertTriangle, Check, Search, ShieldCheck, X } from 'lucide-react'
import {
  type Patient, type PatientFields, type PossibleDuplicate, type DuplicateConflict,
  emptyFields, fieldsFrom, savePatient, searchPossibleDuplicates, updateArchivedPatient
} from './patientApi'

type Props = {
  original?: Patient | null
  archivedMode?: boolean
  onClose: () => void
  onSaved: (patient: Patient) => void
  onOpenExisting: (id: string) => void
}

export default function PatientForm({ original, archivedMode = false, onClose, onSaved, onOpenExisting }: Props) {
  const { t, i18n } = useTranslation()
  const ar = i18n.language.startsWith('ar')
  const [isEmergency,setIsEmergency]=useState(false)
  const [chiefComplaint,setChiefComplaint]=useState('')
  const [form, setForm] = useState<PatientFields>(original ? fieldsFrom(original) : { ...emptyFields })
  const [completeTemporary, setCompleteTemporary] = useState(false)
  const [matches, setMatches] = useState<PossibleDuplicate[]>([])
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  const editing = Boolean(original)

  function update(key: keyof PatientFields, value: string) {
    setForm(p => ({ ...p, [key]: value }))
    setMatches([])
    setError('')
  }
  function validate() {
    if (!form.fullName.trim()) return t('nameMissing')
    if (form.fullName.trim().length > 150) return t('createFailed')
    if (form.dateOfBirth && form.dateOfBirth > new Date().toISOString().slice(0, 10))
      return t('invalidDate')
    if (completeTemporary && form.fullName.trim().toLowerCase().startsWith('unidentified patient'))
      return t('temporaryCannotComplete')
    return ''
  }
  async function submit(confirm = false) {
    const validationError = validate()
    if (validationError) { setError(validationError); return }
    setPending(true)
    setError('')
    try {
      const result = archivedMode && original
        ? await updateArchivedPatient(form, original)
        : await savePatient(form, original, completeTemporary, confirm, isEmergency, chiefComplaint)
      onSaved(result)
    } catch (err) {
      if (axios.isAxiosError<DuplicateConflict>(err) &&
          err.response?.status === 409 && err.response.data?.code === 'PossibleDuplicate') {
        setMatches(err.response.data.matches || [])
        setError(t('confirmDuplicate'))
      } else if (axios.isAxiosError(err) && err.response?.status === 409) {
        setError(t('conflict'))
      } else {
        setError(t('patientSaveError'))
      }
    } finally { setPending(false) }
  }
  async function checkDuplicates() {
    setPending(true)
    setError('')
    try {
      const result = await searchPossibleDuplicates(form, original?.id)
      setMatches(result)
      if (result.length) setError(t('confirmDuplicate'))
    } catch { setError(t('patientSaveError')) }
    finally { setPending(false) }
  }

  const fields: { key: keyof PatientFields; label: string; type?: string; maxLength?: number }[] = [
    { key: 'fullName', label: t('patientName'), maxLength: 150 },
    { key: 'dateOfBirth', label: t('dateOfBirth'), type: 'date' },
    { key: 'phone', label: t('phone'), type: 'tel', maxLength: 30 },
    { key: 'address', label: t('address'), maxLength: 300 },
    { key: 'emergencyContactName', label: t('emergencyContact'), maxLength: 150 },
    { key: 'emergencyContactPhone', label: t('emergencyPhone'), type: 'tel', maxLength: 30 },
  ]

  return <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-3">
    <section role="dialog" aria-modal="true" aria-label={t(editing ? 'editPatient' : 'newPatient')}
      className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-3xl bg-white p-6 shadow-2xl md:p-8">
      <div className="mb-5 flex items-center justify-between">
        <h2 className="text-xl font-bold text-slate-800">{t(editing ? 'editPatient' : 'newPatient')}</h2>
        <button onClick={onClose} aria-label={t('close')} className="rounded-lg p-2 hover:bg-slate-100"><X size={22}/></button>
      </div>
      <p className="mb-6 rounded-xl bg-blue-50 p-4 text-sm text-blue-700">{t(archivedMode ? 'archiveEditInfo' : 'patientHelp')}</p>
      <form onSubmit={(event: FormEvent) => { event.preventDefault(); void submit() }} className="space-y-5">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {fields.slice(0,2).map(field =>
            <label key={field.key} className="block text-sm font-semibold text-slate-700">
              <span className="mb-2 block">{field.label}{field.key === 'fullName' && ' *'}</span>
              <input type={field.type || 'text'} required={field.key === 'fullName'}
                maxLength={field.maxLength}
                max={field.type === 'date' ? new Date().toISOString().slice(0,10) : undefined}
                value={form[field.key]} onChange={e=>update(field.key, e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3 py-3 font-normal outline-none focus:border-blue-500"/>
            </label>)}
          <label className="block text-sm font-semibold text-slate-700">
            <span className="mb-2 block">{t('gender')}</span>
            <select value={form.gender} onChange={e=>update('gender', e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-3 py-3 font-normal">
              <option value="">{t('selectGender')}</option>
              <option value="Male">{t('male')}</option><option value="Female">{t('female')}</option>
              <option value="Other">{t('other')}</option><option value="Unspecified">{t('unspecified')}</option>
            </select>
          </label>
          {fields.slice(2).map(field =>
            <label key={field.key} className="block text-sm font-semibold text-slate-700">
              <span className="mb-2 block">{field.label}</span>
              <input type={field.type || 'text'} maxLength={field.maxLength}
                value={form[field.key]} onChange={e=>update(field.key, e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3 py-3 font-normal outline-none focus:border-blue-500"/>
            </label>)}
        </div>

        {!editing&&!archivedMode&&<div className="space-y-3 rounded-xl border border-red-200 bg-red-50 p-4">
          <label className="flex items-center gap-3 font-semibold text-red-800"><input type="checkbox" checked={isEmergency} onChange={e=>setIsEmergency(e.target.checked)}/><AlertTriangle size={18}/>{ar?'حالة طوارئ':'Emergency case'}</label>
          {isEmergency&&<label className="block text-sm">{ar?'سبب الحضور (اختياري)':'Chief complaint (optional)'}<textarea maxLength={500} rows={2} value={chiefComplaint} onChange={e=>setChiefComplaint(e.target.value)} className="mt-2 w-full rounded-xl border bg-white p-3"/></label>}
          <p className="text-xs text-red-700">{ar?'سيتم إشعار فريق الطوارئ عند الحفظ.':'Emergency staff will be notified after successful registration.'}</p>
        </div>}
        {!archivedMode && original?.isTemporary && <label className="flex cursor-pointer items-center gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
          <input type="checkbox" checked={completeTemporary} onChange={e=>setCompleteTemporary(e.target.checked)}
            className="h-4 w-4" />
          <span><strong>{t('completeIdentity')}</strong><span className="mt-1 block text-xs">{t('stillTemporary')}</span></span>
        </label>}

        {!!matches.length && <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4">
          <div className="mb-2 flex items-center gap-2 font-bold text-amber-900"><AlertTriangle size={19}/>{t('duplicateNotice')}</div>
          <p className="mb-3 text-xs leading-6 text-amber-800">{t('duplicateHint')}</p>
          <div className="space-y-2">
            {matches.map(match => <div key={match.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-100 bg-white px-3 py-3 text-sm">
              <div><strong className="block">{match.fullName}</strong>
                <span className="text-xs text-slate-500">{match.dateOfBirth || '—'} · {match.phone || '—'}</span>
              </div>
              <button type="button" className="font-semibold text-blue-700 hover:underline" onClick={()=>onOpenExisting(match.id)}>{t('useExisting')}</button>
            </div>)}
          </div>
          <button type="button" disabled={pending}
            className="mt-4 rounded-xl border border-amber-300 px-4 py-2 text-sm font-semibold text-amber-900 hover:bg-amber-100 disabled:opacity-50"
            onClick={()=>void submit(true)}>{t('registerAnyway')}</button>
        </div>}
        {error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}
        <div className="flex flex-wrap justify-end gap-2 border-t border-slate-100 pt-5">
          {!archivedMode && <button type="button" disabled={pending} onClick={()=>void checkDuplicates()}
            className="flex items-center gap-2 rounded-xl border border-blue-200 px-4 py-3 text-sm font-semibold text-blue-700 disabled:opacity-40">
            <Search size={16}/>{t('checkDuplicate')}</button>}
          <button type="button" onClick={onClose} className="rounded-xl border border-slate-200 px-4 py-3 text-sm font-semibold text-slate-600">{t('cancel')}</button>
          <button type="submit" disabled={pending}
            className="flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-3 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50">
            {pending ? t('registeringPatient') : <><Check size={16}/>{t(editing ? 'updatePatient' : 'registerPatient')}</>}
          </button>
        </div>
      </form>
      <p className="mt-5 flex items-center gap-2 text-xs text-slate-400"><ShieldCheck size={15}/>{t(archivedMode ? 'archiveAdminOnly' : 'patientWriteStaff')}</p>
    </section>
  </div>
}
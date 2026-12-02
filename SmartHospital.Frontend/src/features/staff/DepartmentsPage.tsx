import { useState, type FormEvent } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { Building2, Pencil, Plus, Trash2, X } from 'lucide-react'
import { useAuth } from '../../app/AuthStore'
import { type Department, createDepartment, listDepartments, updateDepartment, deleteDepartment } from './staffApi'
import { getStaffError } from './staffUi'

export default function DepartmentsPage() {
  const { t } = useTranslation()
  const { session } = useAuth()
  const admin = session?.roles.includes('Admin') === true
  const qc = useQueryClient()
  const { data=[], isPending, isError } = useQuery({queryKey:['staff-departments'],queryFn:listDepartments,enabled:admin})
  const [editing, setEditing] = useState<Department | null | 'new'>(null)
  const [name,setName] = useState('')
  const [description,setDescription] = useState('')
  const [enabled,setEnabled] = useState(true)
  const [busy,setBusy] = useState(false)
  const [error,setError] = useState('')
  const [notice,setNotice] = useState('')

  function open(x: Department | 'new') {
    setEditing(x);setName(x==='new'?'':x.name);setDescription(x==='new'?'':x.description??'')
    setEnabled(x==='new'?true:x.isActive);setError('');setNotice('')
  }
  async function save(e:FormEvent) {
    e.preventDefault();setBusy(true);setError('')
    try {
      if (editing==='new') await createDepartment(name,description)
      else if (editing) await updateDepartment(editing,{name,description,isActive:enabled})
      await qc.invalidateQueries({queryKey:['staff-departments']})
      setEditing(null);setNotice(t('staffSaved'))
    }catch(err){setError(getStaffError(err,t('staffSaveFailed')))}
    finally{setBusy(false)}
  }
  if(!admin) return <p role="alert" className="rounded-2xl bg-white p-8 text-red-700">{t('facilityAdminOnly')}</p>
  return <div className="space-y-5">
    <section className="flex flex-wrap items-center gap-4 rounded-3xl border border-blue-100 bg-gradient-to-r from-blue-50 to-white p-7">
      <span className="rounded-2xl bg-blue-600 p-3 text-white"><Building2 size={27}/></span>
      <div className="flex-1"><h2 className="text-xl font-extrabold">{t('departments')}</h2>
        <p className="mt-1 text-sm text-slate-500">{t('staffDepartmentsIntro')}</p></div>
      {admin && <button onClick={()=>open('new')} className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-3 text-sm font-semibold text-white"><Plus size={18}/>{t('staffAddDepartment')}</button>}
    </section>
    {notice && <p role="status" className="rounded-xl bg-emerald-50 p-4 text-emerald-700">{notice}</p>}
    <section className="rounded-3xl border border-slate-100 bg-white p-6 shadow-sm">
      {isPending ? t('staffLoading') : isError ? <p role="alert">{t('staffSaveFailed')}</p> :
      data.length===0 ? <p className="text-sm text-slate-500">{t('staffEmpty')}</p> :
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {data.map(x=><article key={x.id} className="rounded-2xl border border-slate-200 p-5">
          <div className="flex justify-between gap-2"><h3 className="font-bold">{x.name}</h3>
            <span className={x.isActive?'text-sm text-emerald-700':'text-sm text-amber-700'}>{t(x.isActive?'staffActive':'staffInactive')}</span></div>
          <p className="mt-3 text-sm text-slate-500">{x.description || '—'}</p>
          {admin && <div className="mt-5 flex gap-2">
            <button onClick={()=>open(x)} className="inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-sm"><Pencil size={15}/>{t('edit')}</button>
            <button disabled={busy} onClick={()=>{
              if(!window.confirm(t('facilityDeleteConfirm')))return
              setError('');setNotice('');setBusy(true)
              void deleteDepartment(x).then(()=>qc.invalidateQueries({queryKey:['staff-departments']}))
                .then(()=>setNotice(t('staffSaved')))
                .catch(err=>setError(getStaffError(err,t('staffSaveFailed'))))
                .finally(()=>setBusy(false))
            }} className="inline-flex items-center gap-1.5 rounded-xl border border-red-200 px-3 py-2 text-sm text-red-700 disabled:opacity-40"><Trash2 size={15}/>{t('facilityDelete')}</button>
          </div>}
        </article>)}
      </div>}
    </section>
    {editing && <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
      <section role="dialog" aria-modal="true" aria-label={t(editing==='new'?'staffAddDepartment':'staffEditDepartment')} className="w-full max-w-lg rounded-3xl bg-white p-7">
        <div className="mb-6 flex items-center justify-between"><h3 className="text-xl font-bold">{t(editing==='new'?'staffAddDepartment':'staffEditDepartment')}</h3>
          <button aria-label={t('close')} onClick={()=>setEditing(null)}><X size={20}/></button></div>
        {error && <p role="alert" className="mb-4 rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}
        <form onSubmit={e=>void save(e)} className="space-y-4">
          <label className="block text-sm font-semibold">{t('staffDepartmentName')}
            <input required maxLength={120} value={name} onChange={e=>setName(e.target.value)} className="mt-2 w-full rounded-xl border px-3 py-2.5"/></label>
          <label className="block text-sm font-semibold">{t('staffDescription')}
            <textarea maxLength={500} value={description} onChange={e=>setDescription(e.target.value)} className="mt-2 w-full rounded-xl border px-3 py-2.5" rows={3}/></label>
          {editing!=='new' && <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={enabled} onChange={e=>setEnabled(e.target.checked)}/>{t('staffActive')}</label>}
          <div className="flex justify-end gap-2 pt-3"><button type="button" onClick={()=>setEditing(null)} className="rounded-xl border px-4 py-2.5">{t('cancel')}</button>
            <button disabled={busy} className="rounded-xl bg-blue-600 px-5 py-2.5 font-bold text-white disabled:opacity-50">{busy?'…':t('staffSave')}</button></div>
        </form>
      </section>
    </div>}
  </div>
}

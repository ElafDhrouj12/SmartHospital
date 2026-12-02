import { useState, type FormEvent } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { KeyRound, Pencil, Plus, Search, ShieldCheck, UserRound, X } from 'lucide-react'
import { useAuth } from '../../app/AuthStore'
import PasswordField from './PasswordField'
import AdminStaffProfile from './AdminStaffProfile'

import { type StaffAccount, type StaffRole, changeStaffRole, createStaff, listStaff, listDoctors, listNurses, resetStaffPassword, updateStaff } from './staffApi'
import { getStaffError } from './staffUi'
import { archiveRecord } from './archiveApi'
import RecordViewToggle, { DemoBadge } from '../../components/RecordViewToggle'
import { isDemoStaff, type RecordView } from '../../components/demoRecords'

type Action = 'create' | 'edit' | 'password' | 'role'
const roles: StaffRole[] = ['Admin', 'Receptionist', 'Doctor', 'Nurse']
const inputClass = 'mt-1 w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm focus:border-blue-400 focus:outline-none'

export default function StaffAccountsPage() {
  const { t } = useTranslation()
  const { session } = useAuth()
  const qc = useQueryClient()
  const admin = session?.roles.includes('Admin') === true
  const [search, setSearch] = useState('')
  const [roleFilter,setRoleFilter]=useState('')
  const [view, setView] = useState<RecordView>('table')
  const [selected, setSelected] = useState<StaffAccount | null>(null)
  const [page, setPage] = useState(1)
  const [action, setAction] = useState<Action | null>(null)
  const [target, setTarget] = useState<StaffAccount | null>(null)
  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [specialty,setSpecialty]=useState('')
  const [role, setRole] = useState<StaffRole>('Doctor')
  const [enabled, setEnabled] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const query = useQuery({queryKey:['staff-accounts'],queryFn:()=>listStaff(),enabled:admin})
  const doctors = useQuery({queryKey:['staff-doctors'],queryFn:listDoctors,enabled:admin}).data ?? []
  const nurses = useQuery({queryKey:['staff-nurses'],queryFn:listNurses,enabled:admin}).data ?? []
  const rows = (query.data ?? []).filter(x =>
    (!roleFilter || x.role===roleFilter) &&
    (x.fullName + ' ' + x.email + ' ' + x.role).toLowerCase().includes(search.toLowerCase()))

  const pages = Math.max(1, Math.ceil(rows.length / 10))
  const visibleRows = rows.slice((page - 1) * 10, page * 10)

  async function archiveStaff(account:StaffAccount) {
    if(!window.confirm(t('archiveConfirmDeleteItem')))return
    setError('');setNotice('');setBusy(true)
    try{
      await archiveRecord('staff',account.id)
      await qc.invalidateQueries({queryKey:['staff-accounts']})
      await qc.invalidateQueries({queryKey:['archive-catalog']})
      setNotice(t('staffSaved'))
    }catch(e){setError(getStaffError(e,t('staffSaveFailed')))}
    finally{setBusy(false)}
  }

  function open(mode: Action, account: StaffAccount | null = null) {
    setAction(mode); setTarget(account); setSelected(null); setError(''); setNotice('')
    setFullName(account?.fullName ?? ''); setEmail(account?.email ?? '')
    setPassword('');setSpecialty(account?doctors.find(d=>d.userId===account.id)?.specialty??'':''); setRole(account?.role ?? 'Doctor'); setEnabled(account?.isActive ?? true)
  }

  async function save(e: FormEvent) {
    e.preventDefault()
    setBusy(true); setError('')
    try {
      if (action === 'create') await createStaff({fullName,email,password,role,specialty:role==='Doctor'?specialty:undefined})
      else if (target && action === 'edit') await updateStaff(target.id,fullName,enabled,target.role==='Doctor'?specialty:undefined)
      else if (target && action === 'role') await changeStaffRole(target.id,role,role==='Doctor'?specialty:undefined)
      else if (target && action === 'password') await resetStaffPassword(target.id,password)
      await qc.invalidateQueries({queryKey:['staff-accounts']})
      await Promise.all([qc.invalidateQueries({queryKey:['staff-doctors']}),qc.invalidateQueries({queryKey:['staff-nurses']})]);setAction(null); setNotice(t('staffSaved'))
    } catch (err) {setError(getStaffError(err,t('staffSaveFailed')))}
    finally {setBusy(false)}
  }

  if (!admin) return <p role="alert" className="rounded-2xl bg-white p-6 text-red-700">{t('staffAdminOnly')}</p>
  return <div className="space-y-5">
    <section className="rounded-3xl border border-blue-100 bg-gradient-to-r from-blue-50 to-white p-7">
      <div className="flex flex-wrap items-center gap-4">
        <span className="rounded-2xl bg-blue-600 p-3 text-white"><ShieldCheck size={27}/></span>
        <div className="flex-1"><h2 className="text-xl font-extrabold">{t('staffAccounts')}</h2>
          <p className="mt-1 text-sm text-slate-500">{t('staffAccountsIntro')}</p></div>
        <button onClick={()=>open('create')} className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-3 text-sm font-semibold text-white"><Plus size={18}/>{t('staffAddAccount')}</button>
      </div>
    </section>
    {notice && <p role="status" className="rounded-xl bg-emerald-50 p-4 text-emerald-700">{notice}</p>}
    <section className="rounded-3xl border border-slate-100 bg-white p-6 shadow-sm">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
      <label className="flex w-full max-w-lg items-center gap-3 rounded-xl border border-slate-200 px-4 py-3">
        <Search size={18} className="text-slate-400"/>
        <input aria-label={t('staffSearch')} value={search} onChange={e=>{setSearch(e.target.value);setPage(1)}}
          placeholder={t('staffSearch')} className="w-full text-sm outline-none"/>
      </label>
      <select aria-label={t('filterRole')} value={roleFilter} onChange={e=>{setRoleFilter(e.target.value);setPage(1)}} className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm">
        <option value="">{t('allRoles')}</option>
        {roles.map(r=><option key={r} value={r}>{r}</option>)}
      </select>
      <RecordViewToggle value={view} onChange={setView}/>
      </div>
      <p className="mb-5 text-xs text-slate-500">{t('demoRecordsNote')} · {t('staffRecords')}: {rows.length}</p>
      {query.isPending ? <p>{t('staffLoading')}</p> : query.isError ? <p role="alert">{t('staffSaveFailed')}</p>
      : rows.length === 0 ? <p>{t('staffEmpty')}</p> :
      view === 'table' ? <div className="overflow-x-auto">
        <table className="w-full min-w-[780px] text-sm">
          <thead><tr className="border-b border-slate-100 text-slate-400">
            {[t('patientName'),t('staffRole'),t('email'),t('patientStatus'),t('action')].map(x=>
              <th className="py-3 text-start font-medium" key={x}>{x}</th>)}
          </tr></thead>
          <tbody>{visibleRows.map(x=><tr key={x.id} className="border-b border-slate-50 text-slate-600">
            <td className="py-4"><span className="inline-flex flex-wrap items-center gap-2 font-semibold text-slate-800">
              {x.fullName}{isDemoStaff(x.email)&&<DemoBadge/>}</span></td>
            <td className="py-4">{x.role}</td>
            <td className="py-4" dir="ltr">{x.email}</td>
            <td className="py-4"><span className={x.isActive?'rounded-full bg-emerald-50 px-3 py-1 text-xs text-emerald-700':'rounded-full bg-amber-50 px-3 py-1 text-xs text-amber-700'}>{t(x.isActive?'staffActive':'staffInactive')}</span></td>
            <td className="py-4"><div className="flex flex-wrap gap-3">
              <button className="font-semibold text-blue-600 hover:underline" onClick={()=>setSelected(x)}>{t('viewProfile',{defaultValue:'View profile'})}</button>
              <button className="font-semibold text-slate-600 hover:underline" onClick={()=>open('edit',x)}>{t('edit')}</button>
              <button className="font-semibold text-slate-600 hover:underline" onClick={()=>open('role',x)}>{t('staffChangeRole')}</button>
              <button className="font-semibold text-slate-600 hover:underline" onClick={()=>open('password',x)}>{t('staffResetPassword')}</button>
              {x.isActive&&<button disabled={busy} className="font-semibold text-red-600 hover:underline disabled:opacity-40" onClick={()=>void archiveStaff(x)}>{t('archiveItem')}</button>}
            </div></td>
          </tr>)}</tbody>
        </table>
      </div> :
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {visibleRows.map(x=><article key={x.id} className="rounded-2xl border border-slate-200 p-5">
          <div className="flex items-start gap-3"><UserRound size={24} className="text-blue-600"/>
            <div className="min-w-0 flex-1"><h3 className="flex flex-wrap items-center gap-2 font-bold">{x.fullName}{isDemoStaff(x.email)&&<DemoBadge/>}</h3>
              <p className="break-all text-sm text-slate-500">{x.email}</p></div></div>
          <div className="mt-3 flex flex-wrap gap-2 text-xs font-semibold">
            <span className="rounded-full bg-blue-50 px-3 py-1 text-blue-700">{x.role}</span>
            <span className={x.isActive ? 'rounded-full bg-emerald-50 px-3 py-1 text-emerald-700' : 'rounded-full bg-amber-50 px-3 py-1 text-amber-700'}>{t(x.isActive?'staffActive':'staffInactive')}</span>
          </div>
          <div className="mt-3 space-y-1 text-xs text-slate-500">
            <p>{t('staffPasswordProtected')}</p>
            {doctors.filter(d=>d.userId===x.id).map(d=><p key={d.id}>
              {t('staffSpecialty')}: {d.specialty} Â· {d.departments.map(dept=>dept.name).join(', ')||'â€”'}
              
            </p>)}
            {nurses.filter(n=>n.userId===x.id).map(n=><p key={n.id}>
              {t('staffDepartment')}: {n.departmentName||'â€”'}
            </p>)}
          </div>
          <div className="mt-5 flex flex-wrap gap-2 border-t border-slate-100 pt-4">
            <button onClick={()=>setSelected(x)} className="rounded-lg border px-3 py-2 text-xs font-semibold">{t('action')}</button>
            <button onClick={()=>open('edit',x)} className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-semibold"><Pencil size={14}/>{t('edit')}</button>
            <button onClick={()=>open('role',x)} className="rounded-lg border px-3 py-2 text-xs font-semibold">{t('staffChangeRole')}</button>
            <button onClick={()=>open('password',x)} className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-semibold"><KeyRound size={14}/>{t('staffResetPassword')}</button>
            {x.isActive&&<button disabled={busy} onClick={()=>void archiveStaff(x)} className="rounded-lg border border-red-200 px-3 py-2 text-xs font-semibold text-red-700">{t('archiveItem')}</button>}
          </div>
        </article>)}
      </div>}
      {pages>1&&<div className="mt-6 flex items-center justify-end gap-3 text-sm">
        <button disabled={page<=1} onClick={()=>setPage(x=>x-1)} className="rounded-xl border px-3 py-2 disabled:opacity-30">{t('previousPage')}</button>
        <span>{t('page')} {page}/{pages}</span>
        <button disabled={page>=pages} onClick={()=>setPage(x=>x+1)} className="rounded-xl border px-3 py-2 disabled:opacity-30">{t('nextPage')}</button>
      </div>}
    </section>
    {selected && !action && <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
      <section role="dialog" aria-modal="true" aria-label={t('staffDirectoryDetails')} className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-3xl bg-white p-7 shadow-2xl">
        <div className="mb-5 flex items-center justify-between"><h3 className="text-xl font-bold">{t('staffDetails')}</h3>
          <button aria-label={t('close')} onClick={()=>setSelected(null)} className="rounded-lg p-2 hover:bg-slate-100"><X size={20}/></button></div>
        <div className="mb-4 flex flex-wrap gap-2">{isDemoStaff(selected.email)&&<DemoBadge/>}
          <span className="rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-700">{selected.role}</span>
          <span className="rounded-full bg-slate-100 px-3 py-1 text-xs">{t(selected.isActive?'staffActive':'staffInactive')}</span></div>
        {[[t('patientName'),selected.fullName],[t('email'),selected.email],[t('staffRole'),selected.role]].map(([label,value])=><div key={label} className="flex justify-between gap-4 border-b border-slate-100 py-3 text-sm"><span className="text-slate-500">{label}</span><span className="break-all text-end font-medium">{value}</span></div>)}
        <p className="mt-4 text-xs text-slate-500">{t('staffPasswordNotVisible')}</p>
        <AdminStaffProfile key={selected.id} userId={selected.id}/>
        {doctors.filter(d=>d.userId===selected.id).map(d=><div key={d.id} className="mt-4 text-sm"><p>{t('staffSpecialty')}: <strong>{d.specialty}</strong></p><p>{t('staffAssignments')}: {d.departments.map(dep=>dep.name).join(', ')||'—'}</p></div>)}
        {nurses.filter(n=>n.userId===selected.id).map(n=><p key={n.id} className="mt-4 text-sm">{t('staffDepartment')}: {n.departmentName||'—'}</p>)}
        <div className="mt-6 flex flex-wrap justify-end gap-2"><button onClick={()=>open('edit',selected)} className="rounded-xl border px-4 py-2 text-sm font-semibold">{t('edit')}</button>
          <button onClick={()=>open('role',selected)} className="rounded-xl border px-4 py-2 text-sm font-semibold">{t('staffChangeRole')}</button>
          <button onClick={()=>open('password',selected)} className="rounded-xl bg-blue-600 px-4 py-2 text-sm font-semibold text-white">{t('staffResetPassword')}</button>
          {selected.isActive&&<button disabled={busy} onClick={()=>{setSelected(null);void archiveStaff(selected)}} className="rounded-xl border border-red-200 px-4 py-2 text-sm font-semibold text-red-700">{t('archiveItem')}</button>}</div>
      </section>
    </div>}
    {action && <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
      <section role="dialog" aria-modal="true" aria-label={t(action==='create'?'staffAddAccount':action==='password'?'staffResetPassword':action==='role'?'staffChangeRole':'staffEditAccount')}
        className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-3xl bg-white p-7 shadow-xl">
        <div className="mb-5 flex items-center justify-between">
          <h3 className="text-xl font-bold">{t(action==='create'?'staffAddAccount':action==='password'?'staffResetPassword':action==='role'?'staffChangeRole':'staffEditAccount')}</h3>
          <button aria-label={t('close')} onClick={()=>setAction(null)}><X size={20}/></button>
        </div>
        {error && <p role="alert" className="mb-4 rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}
        <form onSubmit={e=>void save(e)} className="space-y-4">
          {(action==='create'||action==='edit') && <label className="block text-sm font-semibold">{t('patientName')}
            <input required maxLength={150} className={inputClass} value={fullName} onChange={e=>setFullName(e.target.value)}/></label>}
          {action==='create' && <label className="block text-sm font-semibold">{t('email')}
            <input type="email" required className={inputClass} value={email} onChange={e=>setEmail(e.target.value)}/></label>}
          {(action==='create'||action==='role') && <label className="block text-sm font-semibold">{t('staffRole')}
            <select value={role} className={inputClass} onChange={e=>setRole(e.target.value as StaffRole)}>
              {roles.map(x=><option key={x}>{x}</option>)}
            </select></label>}
          {(action==='create'||action==='role'||action==='edit')&&role==='Doctor'&&<label className="block text-sm font-semibold">{t('staffSpecialty')}<input required maxLength={140} className={inputClass} value={specialty} onChange={e=>setSpecialty(e.target.value)}/></label>}
          {(action==='create'||action==='password') && <PasswordField
            label={t('staffNewPassword')} value={password} onChange={setPassword}
            inputClass={inputClass}/>}
          {action==='edit' && <label className="flex items-center gap-3 text-sm font-semibold">
            <input type="checkbox" checked={enabled} onChange={e=>setEnabled(e.target.checked)}/>{t('staffActive')}</label>}
          {action==='role' && <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-800">{t('staffRoleWarning')}</p>}
          <div className="flex justify-end gap-3 pt-3">
            <button type="button" onClick={()=>setAction(null)} className="rounded-xl border px-4 py-2.5 text-sm">{t('cancel')}</button>
            <button disabled={busy} type="submit" className="rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-bold text-white disabled:opacity-50">{busy?'…':t('staffSave')}</button>
          </div>
        </form>
      </section>
    </div>}
  </div>
}

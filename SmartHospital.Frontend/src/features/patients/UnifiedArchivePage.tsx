import { useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { Archive, ArchiveRestore, Search } from 'lucide-react'
import { useAuth } from '../../app/AuthStore'
import RecordViewToggle, { DemoBadge } from '../../components/RecordViewToggle'
import type { RecordView } from '../../components/demoRecords'
import ArchiveViewPage from './ArchiveViewPage'
import { type ArchiveCategory, type ArchiveItem, listArchived, restoreRecord } from '../staff/archiveApi'
import { getStaffError } from '../staff/staffUi'

type Tab = 'patients' | ArchiveCategory
const tabs: Tab[] = ['patients','staff','doctors','nurses','departments','rooms','beds']

function ArchivedCategory({category}:{category: ArchiveCategory}) {
  const {t}=useTranslation()
  const qc=useQueryClient()
  const [view,setView]=useState<RecordView>('table')
  const [search,setSearch]=useState('')
  const [busy,setBusy]=useState(false)
  const [error,setError]=useState('')
  const [notice,setNotice]=useState('')
  const query=useQuery({queryKey:['archive-catalog',category],queryFn:()=>listArchived(category)})
  const rows=(query.data??[]).filter(x=>(x.name+' '+x.detail).toLowerCase().includes(search.toLowerCase()))

  async function restore(item:ArchiveItem) {
    if(!window.confirm(t('archiveConfirmRestoreItem')))return
    setError('');setNotice('');setBusy(true)
    try{
      await restoreRecord(category,item)
      await Promise.all([
        qc.invalidateQueries({queryKey:['archive-catalog']}),
        qc.invalidateQueries({queryKey:['staff-accounts']}),
        qc.invalidateQueries({queryKey:['staff-departments']}),
        qc.invalidateQueries({queryKey:['staff-doctors']}),
        qc.invalidateQueries({queryKey:['staff-nurses']}),
        qc.invalidateQueries({queryKey:['facility-rooms']}),
        qc.invalidateQueries({queryKey:['facility-beds']})
      ])
      setNotice(t('archiveRestoredSuccess'))
    }catch(e){setError(getStaffError(e,t('archiveActionFailed')))}
    finally{setBusy(false)}
  }
  const isDemo=(item:ArchiveItem)=> item.name.trim().startsWith('DEMO -') || /^(admin|doctor|nurse|reception)\.demo@smarthospital\.local$/i.test(item.detail.trim())

  function restoreButton(item:ArchiveItem) {
    return <button disabled={busy} onClick={()=>void restore(item)}
      className="inline-flex items-center gap-2 rounded-xl border border-emerald-300 px-3 py-2 text-sm font-semibold text-emerald-700 disabled:opacity-40">
      <ArchiveRestore size={16}/>{item.inactive?t('archiveReactivate'):t('archiveRestore')}
    </button>
  }

  return <section className="rounded-3xl border border-slate-100 bg-white p-5 shadow-sm md:p-7">
    <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
      <div><h3 className="text-lg font-bold">{t(category==='staff'?'staffAccounts':category)}</h3>
        <p className="mt-1 text-xs text-slate-500">{t('totalRecords')}: {rows.length}</p></div>
      <div className="flex flex-wrap items-center gap-3">
        <RecordViewToggle value={view} onChange={setView}/>
        <label className="flex items-center gap-2 rounded-xl border px-3 py-2.5">
          <Search size={17}/><input aria-label={t('archiveSearch')} value={search}
            onChange={e=>setSearch(e.target.value)} className="w-52 max-w-full bg-transparent text-sm outline-none" placeholder={t('archiveSearch')}/>
        </label>
      </div>
    </div>
    <p className="mb-4 text-sm text-slate-500">{t('archiveCategoryExplanation')}</p>
    {notice&&<p role="status" className="mb-4 rounded-xl bg-emerald-50 p-3 text-sm text-emerald-700">{notice}</p>}
    {error&&<p role="alert" className="mb-4 rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}
    {query.isPending?<p>{t('staffLoading')}</p>:query.isError?<p role="alert">{t('archiveActionFailed')}</p>
     : rows.length===0?<p className="py-12 text-center text-slate-500">{t('archiveCategoryEmpty')}</p>
     : view==='table'?<div className="overflow-x-auto"><table className="w-full min-w-[670px] text-sm">
       <thead><tr className="border-b border-slate-100 text-slate-400"><th className="py-3 text-start">{t('patientName')}</th>
         <th className="py-3 text-start">{t('staffDetails')}</th><th className="py-3 text-start">{t('archiveDate')}</th><th className="py-3 text-start">{t('action')}</th>
       </tr></thead>
       <tbody>{rows.map(item=><tr key={item.id} className="border-b border-slate-100">
         <td className="py-4 font-semibold"><span className="inline-flex items-center gap-2">{item.name}{isDemo(item)&&<DemoBadge/>}</span></td>
         <td className="py-4">{item.detail||'—'}</td>
         <td className="py-4">{item.archivedAt?new Date(item.archivedAt).toLocaleDateString():t('staffInactive')}</td>
         <td className="py-4">{restoreButton(item)}</td>
       </tr>)}</tbody>
     </table></div>
     :<div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{rows.map(item=><article key={item.id} className="rounded-2xl border border-slate-200 p-5">
        <h4 className="flex flex-wrap items-center gap-2 font-semibold">{item.name}{isDemo(item)&&<DemoBadge/>}</h4>
        <p className="mt-2 text-sm text-slate-500">{item.detail}</p>
        <p className="mt-2 text-xs text-slate-400">{item.archivedAt?new Date(item.archivedAt).toLocaleDateString():t('staffInactive')}</p>
        <div className="mt-4">{restoreButton(item)}</div>
      </article>)}</div>}
  </section>
}

export default function UnifiedArchivePage() {
  const {t}=useTranslation()
  const {session}=useAuth()
  const [tab,setTab]=useState<Tab>('patients')
  if(!session?.roles.includes('Admin'))
    return <section role="alert" className="rounded-2xl bg-white p-8 text-red-700">{t('archiveNotAllowed')}</section>
  return <div className="space-y-5">
    <section className="rounded-3xl border border-blue-100 bg-gradient-to-r from-blue-50 to-white p-6">
      <div className="flex items-center gap-3"><Archive size={25} className="text-blue-600"/>
        <div><h2 className="text-xl font-bold">{t('archiveView')}</h2>
          <p className="mt-1 text-sm text-slate-500">{t('archiveHubIntro')}</p></div></div>
      <nav aria-label={t('archiveCategories')} className="mt-5 flex flex-wrap gap-2">
        {tabs.map(name=><button type="button" key={name}
          aria-current={tab===name?'page':undefined}
          onClick={()=>setTab(name)}
          className={`rounded-xl border px-4 py-2 text-sm font-semibold ${tab===name?'border-blue-600 bg-blue-600 text-white':'border-slate-200 bg-white text-slate-600'}`}>
          {t(name==='patients'?'patients':name==='staff'?'staffAccounts':name)}
        </button>)}
      </nav>
    </section>
    {tab==='patients'?<ArchiveViewPage/>:<ArchivedCategory key={tab} category={tab}/>}
    <p className="text-xs text-slate-500">{t('archiveClinicalHistoryProtection')}</p>
  </div>
}

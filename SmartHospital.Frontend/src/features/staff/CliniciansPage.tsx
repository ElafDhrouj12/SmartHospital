import {useState} from 'react'
import {useSearchParams,Link} from 'react-router-dom'
import {useQuery} from '@tanstack/react-query'
import {useTranslation} from 'react-i18next'
import {Search,Stethoscope,UserRound,X} from 'lucide-react'
import {useAuth} from '../../app/AuthStore'
import {listDoctors,listNurses,type Doctor,type Nurse} from './staffApi'
import AdminStaffProfile from './AdminStaffProfile'
export default function CliniciansPage({kind}:{kind:'doctors'|'nurses'}){
 const {t,i18n}=useTranslation(),{session}=useAuth(),[params,setParams]=useSearchParams(),[search,setSearch]=useState('')
 const admin=session?.roles.includes('Admin')===true,ar=i18n.language.startsWith('ar'),l=(en:string,a:string)=>ar?a:en
 const doctorMode=kind==='doctors'
 const doctors=useQuery({queryKey:['staff-doctors'],queryFn:listDoctors,enabled:doctorMode})
 const nurses=useQuery({queryKey:['staff-nurses'],queryFn:listNurses,enabled:!doctorMode})
 const q=doctorMode?doctors:nurses,records: (Doctor|Nurse)[]=q.data??[]
 const selected=admin?records.find(x=>x.id===params.get('profile')):undefined
 const rows=records.filter(x=>(x.fullName+' '+x.email+('specialty' in x?' '+x.specialty:'')).toLowerCase().includes(search.toLowerCase()))
 return <div className="space-y-5">
 <section className="flex flex-wrap items-center gap-4 rounded-3xl border border-blue-100 bg-gradient-to-r from-blue-50 to-white p-7">
 <span className="rounded-2xl bg-blue-600 p-3 text-white">{doctorMode?<Stethoscope size={27}/>:<UserRound size={27}/>}</span>
 <div className="flex-1"><h2 className="text-xl font-extrabold">{t(kind)}</h2><p className="mt-1 text-sm text-slate-500">{l('Staff accounts are created in Staff. Departments and shifts are managed in Scheduling.','إضافة الموظفين من قسم الموظفين وإدارة الأقسام والمناوبات من الجدولة.')}</p></div>
 {admin&&<><Link to="/staff" className="rounded-xl border px-4 py-2 text-sm font-semibold">{l('Open Staff','فتح الموظفين')}</Link><Link to={'/scheduling?category='+(doctorMode?'Doctor':'Nurse')} className="rounded-xl bg-blue-600 px-4 py-2 text-sm font-semibold text-white">{l('Open Scheduling','فتح الجدولة')}</Link></>}
 </section>
 <section className="rounded-3xl border bg-white p-6">
 <label className="mb-5 flex max-w-md items-center gap-3 rounded-xl border px-4 py-3"><Search size={18}/><input aria-label={t('staffSearch')} value={search} onChange={e=>setSearch(e.target.value)} className="w-full text-sm outline-none" placeholder={t('staffSearch')}/></label>
 {q.isPending?<p>{t('staffLoading')}</p>:q.isError?<p role="alert">{t('staffSaveFailed')}</p>:!rows.length?<p>{t('staffEmpty')}</p>:<div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{rows.map(x=><article key={x.id} className="rounded-2xl border p-5"><h3 className="font-bold">{x.fullName}</h3><p className="text-sm text-slate-500 break-all">{x.email}</p><p className="mt-2 text-sm">{t(x.isActive?'staffActive':'staffInactive')}</p>{'specialty' in x&&<p className="text-sm font-semibold text-blue-700">{x.specialty}</p>}{'departments' in x&&<p className="mt-2 text-xs">{x.departments.map(d=>d.name).join(', ')||l('Not assigned','غير محدد')}</p>}{admin&&<button onClick={()=>setParams({profile:x.id})} className="mt-4 rounded-xl border px-3 py-2 text-sm font-semibold text-blue-700">{l('View profile','عرض الملف الشخصي')}</button>}</article>)}</div>}
 </section>
 {selected&&<div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4"><section role="dialog" aria-modal="true" aria-label={l('Employee profile','ملف الموظف')} className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-3xl bg-white p-6"><div className="flex justify-between"><h3 className="text-lg font-bold">{selected.fullName}</h3><button aria-label={t('close')} onClick={()=>setParams({})}><X/></button></div><AdminStaffProfile key={selected.userId} userId={selected.userId}/></section></div>}
 </div>
}

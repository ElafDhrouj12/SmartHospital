import {useState} from 'react'
import {useQuery} from '@tanstack/react-query'
import {useTranslation} from 'react-i18next'
import {Link} from 'react-router-dom'
import {CalendarDays,ClipboardList} from 'lucide-react'
import {api} from '../../services/api'
import type {StaffAccount} from './staffApi'
type Shift={id:string;dayOfWeek:number;startTime:string;endTime:string;departmentName?:string|null;doctorName?:string|null;notes?:string|null}
type Case={id:string;patientId:string;patientName:string;kind:string;status:string;description:string|null;notes:string|null;recordedAtUtc:string;priority:number|null;pulse:number|null;systolicBp:number|null;diastolicBp:number|null;respiratoryRate:number|null;temperatureC:number|null;oxygenPercent:number|null}
type Profile={account:StaffAccount;specialty:string|null;shifts:Shift[];cases:Case[]}
export default function AdminStaffProfile({userId}:{userId:string}){
 const {i18n}=useTranslation(),ar=i18n.language.startsWith('ar')
 const l=(en:string,arabic:string)=>ar?arabic:en
 const [tab,setTab]=useState<'schedule'|'cases'>('schedule')
 const q=useQuery({queryKey:['admin-staff-profile',userId],queryFn:async()=>(await api.get<Profile>('/api/staff/'+userId+'/profile')).data,refetchOnMount:'always'})
 if(q.isPending)return <p>{l('Loading profile…','جاري تحميل الملف الشخصي…')}</p>
 if(q.isError)return <p role="alert">{l('Could not load employee profile.','تعذر تحميل الملف الشخصي.')}</p>
 const p=q.data,clinical=p.account.role==='Doctor'||p.account.role==='Nurse'
 const days=['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday']
 const arDays=['الأحد','الاثنين','الثلاثاء','الأربعاء','الخميس','الجمعة','السبت']
 return <div className="mt-5 space-y-4" aria-label={l('Employee profile','ملف الموظف')}>
 {p.specialty&&<p className="text-sm font-semibold">{l('Medical specialty','الاختصاص الطبي')}: {p.specialty}</p>}
 <div role="tablist" aria-label={l('Employee profile tabs','تبويبات ملف الموظف')} className="flex flex-wrap gap-2">
 <button type="button" role="tab" aria-selected={tab==='schedule'||!clinical} onClick={()=>setTab('schedule')} className={'rounded-xl border px-3 py-2 text-sm '+(tab==='schedule'?'bg-blue-600 text-white':'')}>{l('Work schedule','جدول الدوام')}</button>
 {clinical&&<button type="button" role="tab" aria-selected={tab==='cases'} onClick={()=>setTab('cases')} className={'rounded-xl border px-3 py-2 text-sm '+(tab==='cases'?'bg-blue-600 text-white':'')}>{l('Clinical cases','الحالات الطبية')}</button>}
 </div>
 {(tab==='schedule'||!clinical)?<section role="tabpanel" className="space-y-3">
 <h4 className="flex items-center gap-2 font-bold"><CalendarDays size={18}/>{l('Weekly work schedule','جدول الدوام الأسبوعي')}</h4>
 {!p.shifts.length?<p className="text-sm text-slate-500">{l('No shifts assigned yet.','لم يتم تحديد الدوام بعد.')}</p>:days.map((day,i)=>({day,i,shifts:p.shifts.filter(x=>x.dayOfWeek===i)})).filter(x=>x.shifts.length).map(({day,i,shifts})=><article className="rounded-xl border p-3" key={day}><h5 className="font-semibold">{(ar?arDays:days)[i]}</h5>{shifts.map(x=><div className="mt-2 border-t pt-2 text-sm" key={x.id}><p>{x.startTime.slice(0,5)} – {x.endTime.slice(0,5)} UTC</p>{x.departmentName&&<p>{l('Department','القسم')}: {x.departmentName}</p>}{x.doctorName&&<p>{l('Supervising doctor','الطبيب المشرف')}: {x.doctorName}</p>}{x.notes&&<p className="whitespace-pre-wrap break-words">{x.notes}</p>}</div>)}</article>)}
 <Link to={'/scheduling?category='+encodeURIComponent(p.account.role)+'&employee='+userId} className="inline-block rounded-xl bg-blue-50 px-3 py-2 text-sm font-semibold text-blue-700">{l('Manage in Scheduling','إدارة الدوام من الجدولة')}</Link>
 </section>:<section role="tabpanel" className="space-y-3"><h4 className="flex items-center gap-2 font-bold"><ClipboardList size={18}/>{l('Clinical case history','سجل الحالات الطبية')}</h4>
 {!p.cases.length?<p className="text-sm text-slate-500">{l('No recorded cases.','لا توجد حالات مسجلة.')}</p>:p.cases.map(c=><details key={c.kind+c.id} className="rounded-xl border p-3"><summary className="cursor-pointer font-semibold text-sm">{c.patientName} · {c.kind} · {c.status}</summary><div className="mt-3 space-y-2 text-sm"><p className="text-slate-500">{new Date(c.recordedAtUtc).toLocaleString()}</p>{c.description&&<p className="whitespace-pre-wrap">{c.description}</p>}{c.notes&&<p className="whitespace-pre-wrap break-words">{c.notes}</p>}{c.priority!=null&&<dl className="grid grid-cols-2 gap-2 rounded-xl bg-slate-50 p-3">{[[l('Priority','الأولوية'),c.priority],[l('Pulse','النبض'),c.pulse],[l('Systolic BP','الضغط الانقباضي'),c.systolicBp],[l('Diastolic BP','الضغط الانبساطي'),c.diastolicBp],[l('Respiratory rate','معدل التنفس'),c.respiratoryRate],[l('Temperature','الحرارة'),c.temperatureC],[l('Oxygen saturation','تشبع الأكسجين'),c.oxygenPercent]].map(([label,value])=><div key={String(label)}><dt className="text-slate-500">{label}</dt><dd>{value??'—'}</dd></div>)}</dl>}</div></details>)}
 </section>}
 </div>
}

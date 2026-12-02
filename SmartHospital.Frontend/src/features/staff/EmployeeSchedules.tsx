import {useState,type FormEvent} from 'react'
import {useQuery,useQueryClient} from '@tanstack/react-query'
import {useTranslation} from 'react-i18next'
import {api} from '../../services/api'
import {useAuth} from '../../app/AuthStore'
import {listStaff,listDoctors,listDepartments,type StaffRole} from './staffApi'
import {apiTime} from './scheduleTime'
import {Stethoscope,HeartPulse,Headset,ShieldCheck,Plus,Trash2,CalendarDays} from 'lucide-react'
import {getStaffError} from './staffUi'
type Shift={id:string;dayOfWeek:number;startTime:string;endTime:string;rowVersion:string;departmentId?:string|null;departmentName?:string|null;doctorId?:string|null;doctorName?:string|null;notes?:string|null}
type Draft=Omit<Shift,'id'|'rowVersion'>&{id:string|null;rowVersion:string|null;key:string}
const days=['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday']
const arDays=['الأحد','الاثنين','الثلاثاء','الأربعاء','الخميس','الجمعة','السبت']
const input='mt-1 w-full rounded-xl border border-slate-200 bg-white p-2 text-sm'
const url='/api/employee-shifts'
const mins=(v:string)=>Number(v.slice(0,2))*60+Number(v.slice(3,5))
const hours=(n:number)=>Number((n/60).toFixed(2))
const duration=(x:{startTime:string;endTime:string})=>Math.max(0,mins(x.endTime)-mins(x.startTime))
const toDraft=(x:Shift):Draft=>({...x,key:x.id,startTime:x.startTime.slice(0,5),endTime:x.endTime.slice(0,5)})
const newDraft=(dayOfWeek:number,departmentId:string|null=null):Draft=>({key:crypto.randomUUID(),id:null,rowVersion:null,dayOfWeek,startTime:'08:00',endTime:'16:00',departmentId,doctorId:null,notes:''})
export function MyWorkSchedule(){
 const {session}=useAuth();const {i18n,t}=useTranslation()
 const ar=i18n.language.startsWith('ar');const l=(en:string,arabic:string)=>ar?arabic:en
 const q=useQuery({queryKey:['employee-shifts','mine',session?.email],queryFn:async()=>(await api.get<Shift[]>(url+'/mine')).data,refetchOnMount:'always',refetchInterval:30000})
 return <section className="rounded-3xl border border-slate-100 bg-white p-6 shadow-sm" aria-label={l('My weekly work schedule','جدول دوامي الأسبوعي')}>
 <h3 className="mb-4 font-bold">{l('Weekly work schedule','جدول الدوام الأسبوعي')}</h3>
 {q.isPending?<p>{t('staffLoading')}</p>:q.isError?<p role="alert">{t('staffSaveFailed')}</p>:!q.data.length?<p className="text-sm text-slate-500">{l('No shifts assigned yet.','لم يتم تحديد أي مناوبات بعد.')}</p>:<>
 <p className="mb-4 text-sm text-slate-500">{l('Weekly total','إجمالي الأسبوع')}: {hours(q.data.reduce((sum,x)=>sum+duration(x),0))} h · UTC</p>
 <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
 {days.map((day,i)=>({day,i,shifts:q.data.filter(x=>x.dayOfWeek===i)})).filter(x=>x.shifts.length>0).map(({day,i,shifts})=><article key={day} className="rounded-xl border border-slate-200 p-4"><h4 className="font-semibold">{(ar?arDays:days)[i]}</h4>
 {shifts.map(x=><div key={x.id} className="mt-2 border-t border-slate-100 pt-2 text-sm"><p>{x.startTime.slice(0,5)} – {x.endTime.slice(0,5)} UTC · {hours(duration(x))} h</p>
 {(session?.roles.includes('Doctor')||session?.roles.includes('Receptionist'))&&<p className="mt-1 text-xs text-slate-600">{l('Department','القسم')}: {x.departmentName??l('Not assigned yet','غير محدد')}</p>}
 {session?.roles.includes('Nurse')&&<p className="mt-1 text-xs text-slate-600">{l('Department','القسم')}: {x.departmentName??l('Not assigned yet','غير محدد')}<br/>{l('Supervising doctor','الطبيب المشرف')}: {x.doctorName??l('Not assigned yet','غير محدد')}</p>}
 {x.notes&&<p className="mt-2 whitespace-pre-wrap break-words rounded-lg bg-slate-50 p-2 text-xs"><strong>{l('Notes','ملاحظات')}: </strong>{x.notes}</p>}</div>)}</article>)}
 </div></>}
 </section>
}
export default function EmployeeSchedules({initialCategory='Doctor',initialEmployee=''}:{initialCategory?:StaffRole;initialEmployee?:string}={}){
 const {session}=useAuth();const {i18n,t}=useTranslation()
 const ar=i18n.language.startsWith('ar');const l=(en:string,arabic:string)=>ar?arabic:en
 const admin=session?.roles.includes('Admin')===true
 const staff=useQuery({queryKey:['staff-accounts'],queryFn:()=>listStaff(),enabled:admin})
 const [category,setCategory]=useState<StaffRole>(initialCategory)
 const [uid,setUid]=useState(initialEmployee)
 const categories=[{role:'Doctor',name:'Doctors',ar:'الأطباء',single:'doctor',arSingle:'طبيب',icon:Stethoscope},{role:'Nurse',name:'Nurses',ar:'الممرضون',single:'nurse',arSingle:'ممرض',icon:HeartPulse},{role:'Receptionist',name:'Receptionists',ar:'موظفو الاستقبال',single:'receptionist',arSingle:'موظف استقبال',icon:Headset},{role:'Admin',name:'Administrators',ar:'المسؤولون',single:'administrator',arSingle:'مسؤول',icon:ShieldCheck}] as const
 const current=categories.find(x=>x.role===category)!
 const employees=staff.data?.filter(x=>x.isActive&&x.role===category)??[]
 const shifts=useQuery({queryKey:['employee-shifts',uid],queryFn:async()=>(await api.get<Shift[]>(url+'/'+uid)).data,enabled:admin&&!!uid,staleTime:0})
 if(!admin)return null
 return <section aria-label="Employee working hours" className="rounded-3xl border border-slate-100 bg-white p-6 shadow-sm space-y-4">
 <h3 className="text-lg font-bold">{l('Employee working hours','ساعات عمل الموظفين')}</h3>
 <p className="text-sm text-slate-500">{l('Set the entire recurring week at once. Leave unassigned days blank. All times are UTC.','حدد جدول الأسبوع المتكرر دفعة واحدة. اترك الأيام غير المخصصة فارغة. جميع الأوقات بتوقيت UTC.')}</p>
 <div role="tablist" aria-label="Employee categories" className="grid grid-cols-2 gap-3 lg:grid-cols-4">{categories.map(c=><button type="button" role="tab" aria-selected={category===c.role} key={c.role} onClick={()=>{setCategory(c.role);setUid('')}} className={`flex items-center gap-3 rounded-2xl border p-4 text-start font-semibold ${category===c.role?'border-blue-600 bg-blue-50 text-blue-700':'border-slate-200 bg-white text-slate-700'}`}><c.icon size={21}/><span>{l(c.name,c.ar)}<span className="block text-xs font-normal">{staff.data?.filter(x=>x.isActive&&x.role===c.role).length??0} {l('active','نشط')}</span></span></button>)}</div>
 <h4 className="font-bold text-slate-800">{l(`Add a work schedule for ${current.name.toLowerCase()}`,`إضافة جدول عمل ${current.ar}`)}</h4>
 <label className="block max-w-lg text-sm font-semibold">{l(`Select ${current.single}`,`اختر ${current.arSingle}`)}<select className={input} value={uid} onChange={e=>setUid(e.target.value)}><option value="">{l('Choose employee','اختر الموظف')}</option>{employees.map(x=><option key={x.id} value={x.id}>{x.fullName}</option>)}</select></label>
 {staff.isError&&<p role="alert">{t('staffSaveFailed')}</p>}
 {uid&&(shifts.isPending?<p>{t('staffLoading')}</p>:shifts.isError?<p role="alert">{t('staffSaveFailed')}</p>:<WeekEditor key={uid} uid={uid} category={category} initial={shifts.data}/>)}
 </section>
}
function WeekEditor({uid,category,initial}:{uid:string;category:StaffRole;initial:Shift[]}){
 const {i18n,t}=useTranslation();const qc=useQueryClient()
 const ar=i18n.language.startsWith('ar');const l=(en:string,arabic:string)=>ar?arabic:en
 const clinical=category==='Doctor'||category==='Nurse'
 const needsDepartment=clinical||category==='Receptionist'
 const departments=useQuery({queryKey:['staff-departments'],queryFn:listDepartments,enabled:needsDepartment})
 const doctors=useQuery({queryKey:['staff-doctors'],queryFn:listDoctors,enabled:clinical})

 const availableDepartments=departments.data?.filter(x=>x.isActive)??[]
 const emergency=availableDepartments.find(x=>x.name==='Emergency Department')??availableDepartments.find(x=>x.name==='Emergency')??availableDepartments.find(x=>x.name==='DEMO - Emergency')
 const [original,setOriginal]=useState(initial)
 const [drafts,setDrafts]=useState<Draft[]>(()=>initial.map(toDraft))
 const [busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState('')
 const update=(key:string,patch:Partial<Draft>)=>{setDrafts(rows=>rows.map(x=>x.key===key?{...x,...patch}:x));setNotice('')}
 const remove=(key:string)=>{setDrafts(rows=>rows.filter(x=>x.key!==key));setNotice('')}
 async function save(e:FormEvent){
  e.preventDefault();setError('');setNotice('')
  for(const x of drafts){
   if(!x.startTime||!x.endTime||x.startTime>=x.endTime){setError(l('Each assigned shift must have valid same-day hours.','يجب تحديد ساعات صحيحة لكل مناوبة.'));return}
   const old=original.find(o=>o.id===x.id)
   const unchanged=old&&old.startTime.slice(0,5)===x.startTime&&old.endTime.slice(0,5)===x.endTime&&(old.departmentId??null)===(x.departmentId??null)&&(old.doctorId??null)===(x.doctorId??null)&&(old.notes??'')===(x.notes??'')
   if(!unchanged&&needsDepartment&&!x.departmentId){setError(l('Choose a department for every clinical shift.','اختر قسماً لكل مناوبة طبية.'));return}
   if(!unchanged&&category==='Nurse'&&!x.doctorId){setError(l('Choose a supervising doctor for every nurse shift.','اختر طبيباً مشرفاً لكل مناوبة تمريض.'));return}
  }
  setBusy(true)
  try{
   const {data}=await api.put<Shift[]>(url+'/'+uid+'/week',{original:original.map(x=>({id:x.id,rowVersion:x.rowVersion})),shifts:drafts.map(x=>({id:x.id,rowVersion:x.rowVersion,dayOfWeek:x.dayOfWeek,startTime:apiTime(x.startTime),endTime:apiTime(x.endTime),departmentId:needsDepartment?x.departmentId??null:null,doctorId:category==='Nurse'?x.doctorId??null:null,notes:x.notes??null}))})
   setOriginal(data);setDrafts(data.map(toDraft));qc.setQueryData(['employee-shifts',uid],data)
   void qc.invalidateQueries({queryKey:['employee-shifts','mine']});void qc.invalidateQueries({queryKey:['schedules']});void qc.invalidateQueries({queryKey:['staff-doctors']});void qc.invalidateQueries({queryKey:['staff-nurses']});void qc.invalidateQueries({queryKey:['admin-staff-profile',uid]})
   setNotice(l('Weekly schedule saved. Employees are notified of changes.','تم حفظ الجدول الأسبوعي وإشعار الموظف بالتغييرات.'))
  }catch(e){setError(getStaffError(e,t('staffSaveFailed')))}finally{setBusy(false)}
 }
 return <form onSubmit={save} className="space-y-4">
 <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-blue-50 p-3"><span className="flex items-center gap-2 text-sm font-semibold"><CalendarDays size={18}/>{l('Weekly schedule','الجدول الأسبوعي')}</span><span className="text-sm">{l('Total','الإجمالي')}: <strong>{hours(drafts.reduce((sum,x)=>sum+duration(x),0))} h</strong> · {drafts.length} {l('shifts','مناوبات')}</span></div>
 <fieldset disabled={busy} className="space-y-3">
 {days.map((day,i)=><section key={day} aria-label={day} className="rounded-2xl border border-slate-200 p-4">
 <div className="flex items-center justify-between gap-2"><h5 className="font-semibold">{(ar?arDays:days)[i]}</h5><button type="button" disabled={needsDepartment&&departments.isPending} onClick={()=>{setDrafts(rows=>[...rows,newDraft(i,needsDepartment?emergency?.id??null:null)]);setNotice('')}} className="flex items-center gap-1 text-sm font-semibold text-blue-700"><Plus size={16}/>{l('Add shift','إضافة مناوبة')}</button></div>
 {!drafts.some(x=>x.dayOfWeek===i)&&<p className="mt-2 text-sm text-slate-400">{l('Unscheduled','بدون مناوبة')}</p>}
 {drafts.filter(x=>x.dayOfWeek===i).map(x=><div key={x.key} className="mt-3 grid gap-3 rounded-xl bg-slate-50 p-3 md:grid-cols-2 xl:grid-cols-4">
 <label className="text-sm">{t('startTime')}<input type="time" required className={input} value={x.startTime} onChange={e=>update(x.key,{startTime:e.target.value})}/></label>
 <label className="text-sm">{t('endTime')}<input type="time" required className={input} value={x.endTime} onChange={e=>update(x.key,{endTime:e.target.value})}/></label>
 {needsDepartment&&<label className="text-sm">{l('Department','القسم')}<select className={input} value={x.departmentId??''} onChange={e=>update(x.key,{departmentId:e.target.value||null,doctorId:null})}><option value="">{l('Choose department','اختر القسم')}</option>{x.departmentId&&!availableDepartments.some(d=>d.id===x.departmentId)&&<option value={x.departmentId}>{x.departmentName??l('Existing department','القسم الحالي')}</option>}{availableDepartments.map(d=><option key={d.id} value={d.id}>{d.name}</option>)}</select></label>}
 {category==='Nurse'&&<label className="text-sm">{l('Supervising doctor','الطبيب المشرف')}<select className={input} disabled={!x.departmentId} value={x.doctorId??''} onChange={e=>update(x.key,{doctorId:e.target.value||null})}><option value="">{l('Choose doctor','اختر الطبيب')}</option>{x.doctorId&&!doctors.data?.some(d=>d.id===x.doctorId&&d.isActive&&d.departments.some(m=>m.departmentId===x.departmentId))&&<option value={x.doctorId}>{x.doctorName??l('Existing doctor','الطبيب الحالي')}</option>}{doctors.data?.filter(d=>d.isActive&&d.departments.some(m=>m.departmentId===x.departmentId)).map(d=><option key={d.id} value={d.id}>{d.fullName}</option>)}</select></label>}
 <label className="text-sm md:col-span-2 xl:col-span-4">{l('Notes (optional)','ملاحظات (اختياري)')}<textarea className={input} rows={2} maxLength={1000} value={x.notes??''} onChange={e=>update(x.key,{notes:e.target.value})}/></label>
 <div className="flex items-center justify-between md:col-span-2 xl:col-span-4"><span className="text-xs text-slate-500">{hours(duration(x))} h</span><button type="button" onClick={()=>remove(x.key)} className="flex items-center gap-1 text-sm text-red-700"><Trash2 size={15}/>{l('Remove shift','حذف المناوبة')}</button></div>
 </div>)}</section>)}
 </fieldset>
 {clinical&&(departments.isError||doctors.isError)&&<p role="alert">{t('staffSaveFailed')}</p>}
 {error&&<p role="alert" className="text-red-700">{error}</p>}{notice&&<p role="status" className="text-emerald-700">{notice}</p>}
 <div className="flex flex-wrap gap-3"><button type="submit" disabled={busy||(needsDepartment&&(departments.isPending||departments.isError))||(clinical&&(doctors.isPending||doctors.isError))} className="rounded-xl bg-blue-600 px-5 py-3 text-sm font-semibold text-white disabled:opacity-50">{busy?l('Saving…','جار الحفظ…'):l('Save weekly schedule','حفظ الجدول الأسبوعي')}</button><button type="button" disabled={busy} onClick={()=>{setDrafts(original.map(toDraft));setError('');setNotice('')}} className="rounded-xl border px-4 py-3 text-sm">{l('Reset unsaved changes','إلغاء التغييرات غير المحفوظة')}</button></div>
 </form>
}

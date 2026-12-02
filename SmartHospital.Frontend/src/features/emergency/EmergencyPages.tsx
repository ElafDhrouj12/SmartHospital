import ClinicalReport,{BedAllocation} from './ClinicalReport'
import {useState,type FormEvent} from 'react'
import {useQuery,useQueryClient} from '@tanstack/react-query'
import {useTranslation} from 'react-i18next'
import {useSearchParams} from 'react-router-dom'
import {AlertTriangle,HeartPulse,BedDouble,ClipboardList,RefreshCw} from 'lucide-react'
import {api} from '../../services/api'
import {useAuth} from '../../app/AuthStore'

import {getStaffError} from '../staff/staffUi'

type Vital={priority:number;notes:string;assessedAtUtc:string;pulse:number|null;systolicBp:number|null;diastolicBp:number|null;respiratoryRate:number|null;temperatureC:number|null;oxygenPercent:number|null}
type EmergencyCase={id:string;patientId:string;patientName:string;status:string;chiefComplaint:string|null;arrivalTimeUtc:string;assignedNurseUserId:string|null;assignedDoctorId:string|null;isMyTask:boolean;assessment:Vital|null;reassessmentRequestedAtUtc:string|null;reassessmentReason:string|null;reassessmentClaimed:boolean;isMyReassessment:boolean;hasReport:boolean;isDischarged:boolean;awaitingBed:boolean;canAllocate:boolean}
type Task=Vital&{id:string;caseId:string;patientName:string}

type Referral={id:string;patientName:string;departmentName:string;status:string;clinicalNotes:string;referredAtUtc:string}
type Admission={id:string;patientName:string;departmentName:string;roomName:string;bedLabel:string;admittedAtUtc:string;expectedDischargeUtc:string|null;dischargedAtUtc:string|null;dischargeNotes:string|null;canDischarge:boolean}
const root='/api/emergency'
const box='rounded-2xl border border-slate-200 bg-white p-5 shadow-sm'
const input='mt-1 block w-full rounded-xl border border-slate-200 bg-white p-2.5 text-sm'
const button='rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50'
const small='rounded-xl border border-slate-200 px-3 py-2 text-sm font-semibold'
const stamp=(v:string|null|undefined)=>v?new Date(/[zZ]|[+-]\d\d:\d\d$/.test(v)?v:v+'Z').toLocaleString():'—'
const fields=[
 ['pulse','Heart rate (bpm)','النبض (نبضة/دقيقة)',0,350,1],
 ['systolicBp','Systolic BP (mmHg)','الضغط الانقباضي',0,350,1],
 ['diastolicBp','Diastolic BP (mmHg)','الضغط الانبساطي',0,250,1],
 ['respiratoryRate','Respiratory rate','معدل التنفس',0,150,1],
 ['temperatureC','Temperature (°C)','الحرارة (°C)',20,50,0.1],
 ['oxygenPercent','Oxygen saturation (%)','تشبع الأكسجين (%)',0,100,1],
] as const
function useLabels(){const {i18n}=useTranslation();return (en:string,ar:string)=>i18n.language.startsWith('ar')?ar:en}
function useWorkflow(){const qc=useQueryClient();return async()=>{await Promise.all([qc.invalidateQueries({queryKey:['emergency']}),qc.invalidateQueries({queryKey:['notifications']}),qc.invalidateQueries({queryKey:['doctor-activity']}),qc.invalidateQueries({queryKey:['beds']})])}}
function statusLabel(s:string,l:ReturnType<typeof useLabels>){return ({Waiting:l('Waiting','بانتظار التقييم'),UnderAssessment:l('Under assessment','قيد التقييم'),Assigned:l('Ready for physician','جاهزة للطبيب'),InTreatment:l('In treatment','قيد العلاج'),Admitted:l('Admitted','تم الإدخال'),Discharged:l('Referred without admission','محولة دون إدخال'),Cancelled:l('Cancelled','ملغاة')} as Record<string,string>)[s]??s}
function VitalDetails({v}:{v:Vital}){const l=useLabels();return <div className="space-y-3 rounded-xl bg-slate-50 p-4 text-sm">
 <div className="flex flex-wrap justify-between gap-2"><strong>{l('Nursing assessment','التقييم التمريضي')}</strong><span>{l('Priority','الأولوية')}: {v.priority} · {stamp(v.assessedAtUtc)}</span></div>
 <p className="whitespace-pre-wrap break-words">{v.notes}</p>
 <dl className="grid grid-cols-2 gap-3 md:grid-cols-3">{fields.map(([key,en,ar])=><div key={key}><dt className="text-xs text-slate-500">{l(en,ar)}</dt><dd className="font-semibold">{v[key]??'—'}</dd></div>)}</dl>
 </div>}
function AssessmentForm({item,onDone}:{item:EmergencyCase;onDone:()=>void}){const l=useLabels();const refresh=useWorkflow();const [condition,setCondition]=useState(''),[priority,setPriority]=useState(''),[values,setValues]=useState<Record<string,string>>({}),[error,setError]=useState(''),[busy,setBusy]=useState(false)
 async function save(e:FormEvent){e.preventDefault();setError('');setBusy(true);try{await api.post(root+'/'+item.id+'/assessment',{condition:condition.trim(),priority:Number(priority),...Object.fromEntries(fields.map(([k])=>[k,values[k]?.trim()?Number(values[k]):null]))});await refresh();onDone()}catch(e){setError(getStaffError(e,l('Could not save assessment.','تعذر حفظ التقييم.')))}finally{setBusy(false)}}
 return <form onSubmit={save} aria-label={l('Nursing assessment','التقييم التمريضي')} className="mt-4 space-y-3 rounded-xl border border-blue-200 p-4">
 <label className="block text-sm font-semibold">{l('Patient condition','وصف حالة المريض')}<textarea required maxLength={1000} rows={3} className={input} value={condition} onChange={e=>setCondition(e.target.value)}/></label>
 <label className="block text-sm font-semibold">{l('Triage priority','أولوية الفرز')}<select required className={input} value={priority} onChange={e=>setPriority(e.target.value)}><option value="">{l('Select priority','اختر الأولوية')}</option>{[1,2,3,4,5].map(x=><option key={x} value={x}>{x}</option>)}</select></label>
 <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{fields.map(([k,en,ar,min,max,step])=><label key={k} className="text-sm font-medium">{l(en,ar)}<input type="number" min={min} max={max} step={step} value={values[k]??''} onChange={e=>setValues(old=>({...old,[k]:e.target.value}))} className={input}/></label>)}</div>
 {error&&<p role="alert" className="text-sm text-red-700">{error}</p>}
 <button className={button} disabled={busy||!condition.trim()||!priority}>{l('Save assessment','حفظ التقييم')}</button>
 </form>
}
function AssessmentHistory({id}:{id:string}){const l=useLabels();const q=useQuery({queryKey:['emergency','assessments',id],queryFn:async()=>(await api.get<(Vital&{id:string;nurseName:string})[]>(root+'/'+id+'/assessments')).data});return <div className="mt-3 space-y-3">{q.isPending?<p>{l('Loading…','جاري التحميل…')}</p>:q.isError?<p role="alert">{l('Unable to load measurements.','تعذر تحميل القياسات.')}</p>:q.data.map(v=><section key={v.id}><p className="text-sm font-semibold">{v.nurseName}</p><VitalDetails v={v}/></section>)}</div>}
export default function EmergencyPage(){const l=useLabels();const {session}=useAuth();const refresh=useWorkflow();const [params]=useSearchParams();const [error,setError]=useState(''),[notice,setNotice]=useState(''),[busy,setBusy]=useState<string|null>(null),[openPanel,setOpenPanel]=useState<Record<string,string>>({}),[history,setHistory]=useState(false),[messages,setMessages]=useState<Record<string,string>>({}),[expandedVitals,setExpandedVitals]=useState<Record<string,boolean>>({})
 const role=session?.roles??[],nurse=role.includes('Nurse'),doctor=role.includes('Doctor')
 const cases=useQuery({queryKey:['emergency','queue'],queryFn:async()=>(await api.get<EmergencyCase[]>(root)).data,refetchInterval:10000})
 const referrals=useQuery({queryKey:['emergency','referrals'],queryFn:async()=>(await api.get<Referral[]>(root+'/referrals')).data,enabled:doctor||nurse||role.includes('Admin'),refetchInterval:10000})
 const focus=params.get('case')
 const rows=[...(cases.data??[])].filter(x=>history?x.isDischarged:!x.isDischarged).sort((a,b)=>Number(b.id===focus)-Number(a.id===focus)||(a.assessment?.priority??6)-(b.assessment?.priority??6)||a.arrivalTimeUtc.localeCompare(b.arrivalTimeUtc))
 async function claim(item:EmergencyCase){setBusy(item.id);setError('');try{if(item.reassessmentRequestedAtUtc&&!item.isMyReassessment&&!item.reassessmentClaimed)await api.post(root+'/'+item.id+'/reassessment/claim');else if(item.status==='Waiting')await api.post(root+'/'+item.id+'/claim');await refresh();setOpenPanel(p=>({...p,[item.id]:'vitals'}))}catch(e){setError(getStaffError(e,l('Cannot claim this case.','تعذر استلام الحالة.')));await refresh()}finally{setBusy(null)}}
 async function recheck(id:string){setBusy(id);setError('');try{await api.post(root+'/'+id+'/reassessment',{reason:messages[id]?.trim()||null});await refresh();setMessages(p=>({...p,[id]:''}));setNotice(l('Re-examination requested.','تم طلب إعادة الفحص.'))}catch(e){setError(getStaffError(e,l('Unable to request re-examination.','تعذر طلب إعادة الفحص.')))}finally{setBusy(null)}}
 function toggle(id:string,panel:string){setOpenPanel(p=>({...p,[id]:p[id]===panel?'':panel}))}
 return <div className="space-y-5"> <div className="flex gap-2"><button className={small} aria-pressed={!history} onClick={()=>setHistory(false)}>{l('Active cases','الحالات النشطة')}</button><button className={small} aria-pressed={history} onClick={()=>setHistory(true)}>{l('Discharged cases','الحالات الخارجة')}</button></div>
 <section className={box+' flex flex-wrap items-center justify-between gap-3'}><div><h2 className="flex items-center gap-2 text-xl font-bold"><HeartPulse className="text-red-600"/>{l('Emergency queue','قائمة الطوارئ')}</h2><p className="mt-1 text-sm text-slate-500">{l('New arrivals, nursing assessments and physician referrals.','الحالات الجديدة والتقييمات التمريضية وإحالات الأطباء.')}</p></div><button type="button" className={small} onClick={()=>void refresh()}><RefreshCw size={15} className="inline me-1"/>{l('Refresh','تحديث')}</button></section>
 {error&&<p role="alert" className="rounded-xl bg-red-50 p-3 text-red-700">{error}</p>}
 {notice&&<p role="status" className="rounded-xl bg-emerald-50 p-3 text-emerald-700">{notice}</p>}
 {cases.isPending?<p>{l('Loading cases…','جاري تحميل الحالات…')}</p>:cases.isError?<p role="alert" className="text-red-700">{getStaffError(cases.error,l('Unable to load emergency cases.','تعذر تحميل حالات الطوارئ.'))}</p>:!rows.length?<p className={box}>{l('No active emergency cases in your accessible queue.','لا توجد حالات طوارئ نشطة ضمن قائمتك.')}</p>:rows.map(item=><article key={item.id} data-case-id={item.id} className={box+(item.id===focus?' ring-2 ring-red-400':'')}>
 <header className="mb-3 flex flex-wrap items-start justify-between gap-2"><div><div className="flex flex-wrap items-center gap-2"><h3 className="text-lg font-bold">{item.patientName}</h3>
 {nurse&&<button type="button" className={small} disabled={busy===item.id} onClick={()=>{if(!item.isDischarged&&(item.status==='Waiting'||(item.reassessmentRequestedAtUtc&&!item.reassessmentClaimed)))void claim(item);else toggle(item.id,'vitals')}}>{l('Vital signs','العلامات الحيوية')}</button>}
 {doctor&&<button type="button" className={small} onClick={()=>toggle(item.id,'report')}>{l('Report','التقرير')}</button>}
 {doctor&&item.assessment&&<button type="button" aria-label={l('Vital signs','العلامات الحيوية')} title={l('Vital signs','طلب إعادة الفحص')} aria-expanded={!!expandedVitals[item.id]} className={small+' inline-flex items-center gap-2 text-blue-700'} onClick={()=>setExpandedVitals(p=>({...p,[item.id]:!p[item.id]}))}><HeartPulse size={18}/>{l('Vital signs','العلامات الحيوية')}</button>}
 </div><p className="text-xs text-slate-500">{stamp(item.arrivalTimeUtc)}</p></div><span className="rounded-full bg-amber-50 px-3 py-1 text-sm font-semibold text-amber-800">{item.isDischarged?l("Discharged","تم الخروج"):item.awaitingBed?l("Waiting for bed","بانتظار السرير"):statusLabel(item.status,l)}</span></header>
 {item.chiefComplaint&&<p className="mb-3 whitespace-pre-wrap text-sm">{item.chiefComplaint}</p>}
 {item.assessment&&(!doctor||expandedVitals[item.id])&&<VitalDetails v={item.assessment}/>}
 {item.reassessmentRequestedAtUtc&&<p className="mt-2 text-sm font-semibold text-amber-700">{l('Vital signs re-examination pending','إعادة فحص العلامات الحيوية قيد الانتظار')}{item.reassessmentReason&&' · '+item.reassessmentReason}</p>}
 {nurse&&openPanel[item.id]==='vitals'&&<div className="space-y-3">
 {(item.status==='UnderAssessment'&&item.isMyTask||item.reassessmentRequestedAtUtc&&item.isMyReassessment)&&!item.isDischarged?<AssessmentForm key={item.id+(item.reassessmentRequestedAtUtc??'initial')} item={item} onDone={()=>{setOpenPanel(p=>({...p,[item.id]:''}));setNotice(l('Assessment saved.','تم حفظ التقييم.'))}}/>:<p className="text-sm text-slate-500">{l('Previous measurements are shown below. Another examination requires a physician request.','القياسات السابقة أدناه. إعادة الفحص تحتاج طلباً من الطبيب.')}</p>}
 <AssessmentHistory id={item.id}/></div>}
 {doctor&&item.assessment&&!item.isDischarged&&expandedVitals[item.id]&&!item.reassessmentRequestedAtUtc&&<form aria-label={l('Request re-examination','طلب إعادة الفحص')} className="mt-3 space-y-3 rounded-xl border border-blue-200 bg-blue-50/40 p-4" onSubmit={e=>{e.preventDefault();void recheck(item.id)}}>
 <h4 className="font-semibold">{l('Request re-examination of vital signs','طلب إعادة تسجيل العلامات الحيوية')}</h4>
 <p className="text-sm text-slate-600">{l('Emergency nurses will receive a notification.','سيتلقى ممرضو الطوارئ إشعاراً بالطلب.')}</p>
 <label className="block text-sm font-medium">{l('Message to nurses (optional)','رسالة للممرضين (اختيارية)')}<textarea rows={3} maxLength={1000} className={input} value={messages[item.id]??''} onChange={e=>setMessages(p=>({...p,[item.id]:e.target.value}))}/></label>
 <div className="flex flex-wrap gap-2"><button className={button} disabled={busy===item.id||!!item.reassessmentRequestedAtUtc}>{l('Send request','إرسال الطلب')}</button><button type="button" className={small} onClick={()=>{setMessages(p=>({...p,[item.id]:''}));setExpandedVitals(p=>({...p,[item.id]:false}))}}>{l('Cancel','إلغاء')}</button></div>
 </form>}
 {nurse&&item.canAllocate&&<BedAllocation id={item.id} onDone={()=>setNotice(l('Bed allocated.','تم تخصيص السرير.'))}/>}
 {doctor&&openPanel[item.id]==='report'&&<ClinicalReport id={item.id} hasReport={item.hasReport} ready={item.status==='Assigned'&&!item.reassessmentRequestedAtUtc} onDone={()=>setNotice(l('Report updated.','تم تحديث التقرير.'))}/>}
 </article>)}
 {(doctor||nurse||role.includes('Admin'))&&<section className={box}><h2 className="mb-3 flex items-center gap-2 font-bold"><ClipboardList size={20}/>{l('Department referrals','إحالات الأقسام')}</h2>
 {referrals.isPending?<p>{l('Loading…','جاري التحميل…')}</p>:referrals.isError?<p role="alert">{l('Could not load referrals.','تعذر تحميل الإحالات.')}</p>:!referrals.data?.length?<p className="text-sm text-slate-500">{l('No referrals yet.','لا توجد إحالات بعد.')}</p>:<div className="space-y-3">{referrals.data.map(r=><article key={r.id} className="rounded-xl border p-3 text-sm"><strong>{r.patientName}</strong><p>{r.departmentName} · {statusLabel(r.status,l)} · {stamp(r.referredAtUtc)}</p><p className="mt-2 whitespace-pre-wrap break-words">{r.clinicalNotes}</p></article>)}</div>}
 </section>}
 </div>
}
export function NurseTasks(){const l=useLabels();const q=useQuery({queryKey:['emergency','tasks'],queryFn:async()=>(await api.get<Task[]>(root+'/tasks')).data});return <section className={box} aria-label={l('My nursing tasks','مهامي التمريضية')}><h3 className="mb-4 font-bold">{l('Completed nursing assessments','التقييمات التمريضية المنجزة')}</h3>{q.isPending?<p>{l('Loading…','جاري التحميل…')}</p>:q.isError?<p role="alert">{l('Could not load tasks.','تعذر تحميل المهام.')}</p>:!q.data?.length?<p>{l('No completed assessments yet.','لا توجد تقييمات مكتملة.')}</p>:<div className="space-y-3">{q.data.map(v=><details className="rounded-xl border p-4" key={v.id}><summary className="cursor-pointer font-semibold">{v.patientName} · {stamp(v.assessedAtUtc)}</summary><div className="mt-3"><VitalDetails v={v}/></div></details>)}</div>}</section>}
export function AdmissionsPage({discharged=false}:{discharged?:boolean}){const l=useLabels();const {session}=useAuth();const refresh=useWorkflow();const [selected,setSelected]=useState<string|null>(null),[notes,setNotes]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState('')
 const allowed=session?.roles.some(r=>['Admin','Doctor','Nurse'].includes(r))===true
 const q=useQuery({queryKey:['emergency','admissions',discharged],queryFn:async()=>(await api.get<Admission[]>(root+'/admissions',{params:{discharged}})).data,enabled:allowed,refetchInterval:10000})
 async function release(e:FormEvent,id:string){e.preventDefault();setBusy(true);setError('');setNotice('');try{await api.post(root+'/admissions/'+id+'/discharge',{notes:notes.trim()});setSelected(null);setNotes('');await refresh();setNotice(l('Patient discharged; bed released.','تم خروج المريض وتحرير السرير.'))}catch(e){setError(getStaffError(e,l('Discharge failed.','تعذر تسجيل الخروج.')))}finally{setBusy(false)}}
 if(!allowed)return <p role="alert" className={box}>{l('You do not have access to this page.','ليس لديك صلاحية الوصول.')}</p>
 return <section className={box+' space-y-4'}><header className="flex items-center gap-2"><BedDouble/><h2 className="text-xl font-bold">{discharged?l('Discharge history','سجل الخروج'):l('Active admissions','الإدخالات النشطة')}</h2></header>
 {error&&<p role="alert" className="text-red-700">{error}</p>}{notice&&<p role="status" className="text-emerald-700">{notice}</p>}
 {q.isPending?<p>{l('Loading…','جاري التحميل…')}</p>:q.isError?<p role="alert" className="text-red-700"><AlertTriangle className="inline me-2"/>{getStaffError(q.error,l('Unable to load admissions.','تعذر تحميل الإدخالات.'))}</p>:!q.data?.length?<p className="text-sm text-slate-500">{l('No records found.','لا توجد سجلات.')}</p>:q.data.map(a=><article key={a.id} data-admission-id={a.id} className="rounded-xl border p-4"><h3 className="font-bold">{a.patientName}</h3><dl className="my-3 grid gap-2 text-sm sm:grid-cols-2 md:grid-cols-3"><div><dt className="text-slate-500">{l('Department','القسم')}</dt><dd>{a.departmentName}</dd></div><div><dt className="text-slate-500">{l('Room / bed','الغرفة / السرير')}</dt><dd>{a.roomName} / {a.bedLabel}</dd></div><div><dt className="text-slate-500">{l('Admitted','وقت الإدخال')}</dt><dd>{stamp(a.admittedAtUtc)}</dd></div><div><dt className="text-slate-500">{l('Expected discharge','الخروج المتوقع')}</dt><dd>{a.expectedDischargeUtc?stamp(a.expectedDischargeUtc):l('Not specified','غير محدد')}</dd></div>{discharged&&<div><dt className="text-slate-500">{l('Actual discharge','الخروج الفعلي')}</dt><dd>{stamp(a.dischargedAtUtc)}</dd></div>}</dl>
 {a.dischargeNotes&&<p className="whitespace-pre-wrap text-sm">{a.dischargeNotes}</p>}
 {!discharged&&a.canDischarge&&(selected===a.id?<form onSubmit={e=>void release(e,a.id)} className="space-y-3"><label className="block text-sm">{l('Discharge notes','ملاحظات الخروج')}<textarea required maxLength={2000} className={input} value={notes} onChange={e=>setNotes(e.target.value)}/></label><p className="text-sm text-amber-700">{l('Confirm only when the patient actually leaves. This releases the bed immediately.','أكّد عند خروج المريض فعلياً فقط. سيتم تحرير السرير فوراً.')}</p><div className="flex gap-2"><button className={button} disabled={busy||!notes.trim()}>{l('Confirm discharge','تأكيد الخروج')}</button><button type="button" className={small} disabled={busy} onClick={()=>setSelected(null)}>{l('Cancel','إلغاء')}</button></div></form>:<button type="button" className={button} onClick={()=>{setSelected(a.id);setNotes('');setError('')}}>{l('Discharge patient','إخراج المريض')}</button>)}
 </article>)}
 </section>
}

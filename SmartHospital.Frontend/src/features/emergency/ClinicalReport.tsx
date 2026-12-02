import {useState,type FormEvent} from 'react'
import {Plus,Trash2} from 'lucide-react'
import {useQuery,useQueryClient} from '@tanstack/react-query'
import {useTranslation} from 'react-i18next'
import {api} from '../../services/api'
import {listDepartments} from '../staff/staffApi'
import {getStaffError} from '../staff/staffUi'
const root='/api/emergency'
const input='mt-1 block w-full rounded-xl border p-2.5 text-sm'
const btn='rounded-xl bg-blue-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50'
const secondary='rounded-xl border px-3 py-2 text-sm font-semibold'
const panel='mt-3 space-y-3 rounded-xl border p-4'
function useL(){const {i18n}=useTranslation();return (e:string,a:string)=>i18n.language.startsWith('ar')?a:e}
function useRefresh(){const qc=useQueryClient();return async()=>{await qc.invalidateQueries({queryKey:['emergency']});await qc.invalidateQueries({queryKey:['notifications']})}}
type ImageSection="CaseDescription"|"Injuries"|"TreatmentProgress"
type Image={id:string;progressId:string|null;fileName:string;section:ImageSection;conditionNumber:number|null}
type PendingImage={file:File;section:ImageSection;progressId?:string;conditionNumber?:number}
type Progress={id:string;notes:string;createdAt:string;doctorName:string}
type Report={id:string;description:string;injuryLocations:string;conditions:{number:number;description:string;createdAt:string}[];requiresAdmission:boolean;expectedDischargeUtc:string|null;progress:Progress[];images:Image[];isDischarged:boolean;canEdit:boolean;admission:null|{id:string;departmentName:string;roomName:string;bedLabel:string;admittedAtUtc:string;dischargedAtUtc:string|null;dischargeNotes:string|null}}
const stamp=(v:string)=>new Date(/[zZ]|[+-]\d\d:\d\d$/.test(v)?v:v+'Z').toLocaleString()
export function BedAllocation({id,onDone}:{id:string;onDone:()=>void}){
 const l=useL(),refresh=useRefresh(),[dept,setDept]=useState(''),[room,setRoom]=useState(''),[bed,setBed]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState('')
 const departments=useQuery({queryKey:['staff-departments'],queryFn:listDepartments})
 const q=useQuery({queryKey:['emergency','beds',dept],queryFn:async()=>(await api.get<{roomId:string;roomName:string;bedId:string;bedLabel:string}[]>(root+'/beds/'+dept)).data,enabled:!!dept,refetchInterval:10000})
 const rooms=Array.from(new Map(q.data?.map(b=>[b.roomId,b.roomName])??[]))
 async function save(e:FormEvent){e.preventDefault();setBusy(true);setError('');try{await api.post(root+'/'+id+'/allocate',{departmentId:dept,bedId:bed});await refresh();onDone()}catch(e){setError(getStaffError(e,'Bed allocation failed.'));void q.refetch()}finally{setBusy(false)}}
 return <form aria-label={l('Allocate hospital bed','تخصيص سرير')} className={panel} onSubmit={save}><h4 className="font-bold">{l('Admission requested by physician','طلب إدخال من الطبيب')}</h4>
 <label className="block text-sm">{l('Hospital ward','قسم الإقامة')}<select required className={input} value={dept} onChange={e=>{setDept(e.target.value);setRoom('');setBed('')}}><option value="">{l('Select ward','اختر القسم')}</option>{departments.data?.filter(d=>d.isActive).map(d=><option key={d.id} value={d.id}>{d.name}</option>)}</select></label>
 <label className="block text-sm">{l('Available room','الغرفة المتاحة')}<select required className={input} disabled={!dept} value={room} onChange={e=>{setRoom(e.target.value);setBed('')}}><option value="">{l('Select room','اختر الغرفة')}</option>{rooms.map(([id,name])=><option key={id} value={id}>{name}</option>)}</select></label>
 <label className="block text-sm">{l('Available bed','السرير المتاح')}<select required className={input} disabled={!room} value={bed} onChange={e=>setBed(e.target.value)}><option value="">{l('Select bed','اختر السرير')}</option>{q.data?.filter(b=>b.roomId===room).map(b=><option value={b.bedId} key={b.bedId}>{b.bedLabel}</option>)}</select></label>
 {dept&&q.isSuccess&&!rooms.length&&<p>{l('No available beds.','لا توجد أسرّة متاحة.')}</p>}{(q.isError||departments.isError)&&<p role="alert">{l('Unable to load available beds or wards.','تعذر تحميل الأقسام والأسرّة.')}</p>}
 {error&&<p role="alert" className="text-red-700">{error}</p>}<button disabled={busy||!q.data?.some(b=>b.bedId===bed&&b.roomId===room)} className={btn}>{l('Confirm bed allocation','تأكيد تخصيص السرير')}</button></form>
}
type Draft={key:number;description:string;files:File[]}
export default function ClinicalReport({id,hasReport,ready,onDone}:{id:string;hasReport:boolean;ready:boolean;onDone:()=>void}){
 const l=useL(),refresh=useRefresh(),[admit,setAdmit]=useState(false),[expected,setExpected]=useState(''),[notes,setNotes]=useState(''),[discharge,setDischarge]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState('')
 const [drafts,setDrafts]=useState<Draft[]>(hasReport?[]:[{key:1,description:'',files:[]}]),[nextKey,setNextKey]=useState(2),[progressFiles,setProgressFiles]=useState<File[]>([]),[retry,setRetry]=useState<PendingImage[]>([])
 const q=useQuery({queryKey:['emergency','report',id],queryFn:async()=>(await api.get<Report>(root+'/'+id+'/report')).data,enabled:hasReport})
 const existing=hasReport&&q.data?1+q.data.conditions.length:0
 const total=existing+drafts.length
 const card='space-y-3 rounded-2xl border border-slate-200 bg-white p-4'
 async function perform(fn:()=>Promise<unknown>){setBusy(true);setError('');try{await fn();await refresh();onDone()}catch(e){setError(getStaffError(e,l('Could not save changes.','\u062a\u0639\u0630\u0631 \u0627\u0644\u062d\u0641\u0638.')));await refresh()}finally{setBusy(false)}}
 function valid(files:File[],already=0){if(files.some(f=>!['image/png','image/jpeg'].includes(f.type)||f.size>5*1024*1024||f.size<8))throw new Error('Select PNG or JPEG images no larger than 5 MB.');if(files.length+already>20)throw new Error('Maximum 20 images per report.')}
 async function uploadBatch(items:PendingImage[]){
  const failed:PendingImage[]=[]
  for(const item of items){try{const form=new FormData();form.append('file',item.file);form.append('section',item.section);if(item.progressId)form.append('progressId',item.progressId);if(item.conditionNumber!=null)form.append('conditionNumber',String(item.conditionNumber));await api.post(root+'/'+id+'/images',form)}catch{failed.push(item)}}
  setRetry(failed);if(failed.length)setError('Text saved. Retry the remaining attachments below.')
 }
 async function download(img:Image){try{const response=await api.get(root+'/'+id+'/images/'+img.id,{responseType:'blob'});const url=URL.createObjectURL(response.data);const a=document.createElement('a');a.href=url;a.download=img.fileName;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)}catch(e){setError(getStaffError(e,'Unable to download image.'))}}
 function picker(label:string,files:File[],setFiles:(f:File[])=>void){return <div className="space-y-2"><label className="block rounded-xl border border-dashed border-slate-300 bg-slate-50 p-3 text-sm font-medium">{label}<input type="file" aria-label={label} accept="image/png,image/jpeg" multiple disabled={busy} className={input} onChange={e=>{const next=Array.from(e.target.files??[]);try{valid(next);setFiles(next);setError('')}catch(ex){setError((ex as Error).message)}e.target.value=''}}/><span className="block text-xs text-slate-500">PNG/JPEG · 5 MB per image</span></label>{files.map((f,i)=><div className="flex items-center justify-between gap-2 rounded-lg bg-slate-100 px-3 py-2 text-sm" key={i}><span className="break-all">{f.name}</span><button type="button" className="text-red-700" disabled={busy} onClick={()=>setFiles(files.filter((_,j)=>i!==j))}>{l('Remove','\u0625\u0632\u0627\u0644\u0629')}</button></div>)}</div>}
 function attached(section:ImageSection,number?:number,progressId?:string){
  const imgs=q.data?.images.filter(i=>section==='TreatmentProgress'?i.section===section&&i.progressId===progressId:!i.progressId&&(i.section==='CaseDescription'||i.section==='Injuries')&&(i.conditionNumber??1)===number)??[]
  return <div className="space-y-2">{imgs.map(i=><button className={secondary+' me-2'} type="button" key={i.id} onClick={()=>void download(i)}>{i.fileName}</button>)}
  {q.data?.canEdit&&<label className="block text-sm font-medium">{l('Add images','\u0625\u0636\u0627\u0641\u0629 \u0635\u0648\u0631')}<input aria-label={number!=null?'Upload image for condition '+number:'Upload progress image'} type="file" accept="image/png,image/jpeg" multiple disabled={busy||retry.length>0} className={input} onChange={e=>{const files=Array.from(e.target.files??[]);e.target.value='';if(files.length)void perform(async()=>{valid(files,q.data?.images.length??0);await uploadBatch(files.map(file=>({file,section,progressId,conditionNumber:number})))})}}/></label>}</div>
 }
 function change(key:number,patch:Partial<Draft>){setDrafts(rows=>rows.map(x=>x.key===key?{...x,...patch}:x))}
 function add(){if(total>=15)return;setDrafts(rows=>[...rows,{key:nextKey,description:'',files:[]}]);setNextKey(x=>x+1)}
 const title=(n:number)=>l('Condition description','\u0648\u0635\u0641 \u0627\u0644\u062d\u0627\u0644\u0629')+' '+n
 const retryPanel=retry.length>0&&<div className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm"><strong>Attachments pending upload</strong><p>{retry.map(x=>x.file.name).join(', ')}</p><div className="mt-2 flex gap-2"><button type="button" className={btn} disabled={busy} onClick={()=>void perform(()=>uploadBatch(retry))}>Retry attachments</button><button type="button" className={secondary} disabled={busy} onClick={()=>{setRetry([]);setError('')}}>Discard pending attachments</button></div></div>
 async function saveConditions(){await perform(async()=>{
  const base=existing;const all=drafts.flatMap(x=>x.files);valid(all,q.data?.images.length??0)
  if(!hasReport){await api.post(root+'/'+id+'/report',{description:drafts[0].description,injuryLocations:'',additionalConditions:drafts.slice(1).map(x=>x.description),requiresAdmission:admit,expectedDischargeUtc:admit&&expected?new Date(expected).toISOString():null})}
  else await api.post(root+'/'+id+'/conditions',{existingCount:base,descriptions:drafts.map(x=>x.description)})
  await uploadBatch(drafts.flatMap((x,i)=>x.files.map(file=>({file,section:'CaseDescription' as const,conditionNumber:base+i+1}))))
  setDrafts([])
 })}
 if(hasReport&&q.isPending)return <p>Loading report...</p>
 if(hasReport&&q.isError)return <p role="alert">Unable to load report.</p>
 const r=hasReport?q.data:undefined
 const canAdd=(!hasReport||r?.canEdit)&&total<15
 return <section aria-label={l('Clinical report','\u0627\u0644\u062a\u0642\u0631\u064a\u0631 \u0627\u0644\u0637\u0628\u064a')} className={panel}>
 <header className="flex items-center justify-between gap-2"><div><h3 className="text-lg font-bold">{l('Clinical report','\u0627\u0644\u062a\u0642\u0631\u064a\u0631 \u0627\u0644\u0637\u0628\u064a')}</h3><p className="text-xs text-slate-500">{total} / 15 {l('condition descriptions','\u0648\u0635\u0641 \u062d\u0627\u0644\u0629')}</p></div>
 {(!hasReport||r?.canEdit)&&<button type="button" aria-label={l('Add condition description','\u0625\u0636\u0627\u0641\u0629 \u0648\u0635\u0641 \u062d\u0627\u0644\u0629')} title="Add condition description" className={btn+' p-2'} disabled={!canAdd||busy||retry.length>0} onClick={add}><Plus size={22}/></button>}</header>
 {total===15&&<p className="text-xs text-slate-500">{l('Maximum of 15 descriptions reached.','\u062a\u0645 \u0628\u0644\u0648\u063a \u0627\u0644\u062d\u062f \u0627\u0644\u0623\u0642\u0635\u0649.')}</p>}
 {error&&<p role="alert" className="text-red-700">{error}</p>}{retryPanel}
 {r&&[{number:1,description:r.description},...r.conditions].map(c=><section aria-label={title(c.number)} className={card} key={c.number}><h4 className="font-bold">{title(c.number)}</h4><p className="whitespace-pre-wrap break-words">{c.description}</p>{c.number===1&&r.injuryLocations&&<p className="whitespace-pre-wrap break-words">{r.injuryLocations}</p>}{attached('CaseDescription',c.number)}</section>)}
 {(!hasReport||drafts.length>0)&&<form aria-label="Condition descriptions" className="space-y-3" onSubmit={e=>{e.preventDefault();void saveConditions()}}>
 {drafts.map((d,i)=>{const n=existing+i+1;return <section aria-label={title(n)} className={card} key={d.key}><div className="flex justify-between items-center"><h4 className="font-bold">{title(n)}</h4>{(hasReport||i>0)&&<button type="button" className="text-slate-500" aria-label={'Remove condition description '+n} disabled={busy} onClick={()=>setDrafts(rows=>rows.filter(x=>x.key!==d.key))}><Trash2 size={18}/></button>}</div>
 <label className="block text-sm">{title(n)}<textarea required maxLength={4000} rows={4} className={input} value={d.description} onChange={e=>change(d.key,{description:e.target.value})}/></label>{picker('Attach images for condition '+n,d.files,files=>change(d.key,{files}))}</section>})}
 {!hasReport&&<section className={card}><h4 className="font-bold">Admission decision</h4><label className="flex items-center gap-2"><input type="checkbox" checked={admit} onChange={e=>setAdmit(e.target.checked)}/>{l('Requires admission','\u064a\u062d\u062a\u0627\u062c \u0625\u0644\u0649 \u0625\u0642\u0627\u0645\u0629')}</label>{admit&&<label className="block text-sm">Expected discharge (optional)<input type="datetime-local" value={expected} className={input} onChange={e=>setExpected(e.target.value)}/></label>}</section>}
 {!hasReport&&!ready&&<p className="text-sm text-amber-700">Complete vital signs and pending re-examination first.</p>}
 <button disabled={busy||retry.length>0||(!hasReport&&!ready)||drafts.length===0||drafts.some(x=>!x.description.trim())} className={btn}>{hasReport?l('Save descriptions','\u062d\u0641\u0638 \u0627\u0644\u0623\u0648\u0635\u0627\u0641'):l('Save report','\u062d\u0641\u0638 \u0627\u0644\u062a\u0642\u0631\u064a\u0631')}</button></form>}
 {r&&<section aria-label="Treatment period section" className={card}><h4 className="font-bold">{l('Treatment period','\u0641\u062a\u0631\u0629 \u0627\u0644\u0639\u0644\u0627\u062c')}</h4>
 <p role="status" className="rounded-lg bg-slate-100 p-2 font-semibold">{r.isDischarged?l('Discharged','\u062a\u0645 \u0627\u0644\u062e\u0631\u0648\u062c'):r.requiresAdmission&&!r.admission?'Waiting for bed allocation':'Under treatment'}</p>
 {r.admission&&<p>{r.admission.departmentName} / {r.admission.roomName} / {r.admission.bedLabel}{r.admission.dischargedAtUtc&&' · '+stamp(r.admission.dischargedAtUtc)}</p>}
 {r.expectedDischargeUtc&&<p>Expected discharge: {stamp(r.expectedDischargeUtc)}</p>}{r.admission?.dischargeNotes&&<p>{r.admission.dischargeNotes}</p>}
 {r.progress.map(p=><article key={p.id} className="rounded-xl border p-3"><p className="text-xs text-slate-500">{p.doctorName} · {stamp(p.createdAt)}</p><p className="whitespace-pre-wrap my-2">{p.notes}</p>{attached('TreatmentProgress',undefined,p.id)}</article>)}
 {r.canEdit&&<><form className="space-y-3 rounded-xl bg-slate-50 p-3" onSubmit={e=>{e.preventDefault();void perform(async()=>{valid(progressFiles,r.images.length);const p=await api.post<{id:string}>(root+'/'+id+'/progress',{notes});setNotes('');await uploadBatch(progressFiles.map(file=>({file,section:'TreatmentProgress',progressId:p.data.id})));setProgressFiles([])})}}><label className="block text-sm">Progress report<textarea required maxLength={4000} rows={4} className={input} value={notes} onChange={e=>setNotes(e.target.value)}/></label>{picker('Attach progress images',progressFiles,setProgressFiles)}<button className={btn} disabled={busy||retry.length>0}>Add progress report</button></form>
 {(!r.requiresAdmission||r.admission)&&<form className="space-y-2" onSubmit={e=>{e.preventDefault();void perform(()=>api.post(root+'/'+id+'/report/discharge',{notes:discharge}))}}><label className="block text-sm">Discharge notes<textarea required maxLength={2000} className={input} value={discharge} onChange={e=>setDischarge(e.target.value)}/></label><button disabled={busy||retry.length>0||drafts.length>0} className={btn}>Confirm discharge</button></form>}</>}</section>}
 </section>
}
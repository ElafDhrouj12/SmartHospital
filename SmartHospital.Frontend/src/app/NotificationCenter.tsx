import { useEffect, useState } from 'react'
import { HubConnectionBuilder, type HubConnection } from '@microsoft/signalr'
import { useQuery,useQueryClient } from '@tanstack/react-query'
import { Bell,Check,X,AlertTriangle } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useAuth } from './AuthStore'
import { api } from '../services/api'
import { getNotifications,markNotificationRead } from '../features/staff/schedulingApi'

export default function NotificationCenter(){
 const {session}=useAuth();const {t,i18n}=useTranslation();const qc=useQueryClient()
 const [open,setOpen]=useState(false)
 const [connected,setConnected]=useState(false)
 const [dismissed,setDismissed]=useState<string[]>([])
 const ar=i18n.language.startsWith('ar')
 const notifications=useQuery({queryKey:['notifications'],queryFn:getNotifications,enabled:!!session,refetchInterval:30000})
 const unread=(notifications.data??[]).filter(x=>!x.isRead).length
 const alert=(notifications.data??[]).find(x=>['EmergencyArrival','EmergencyReassessmentRequested','EmergencyBedAllocationRequested'].includes(x.type)&&!x.isRead&&!dismissed.includes(x.id))

 useEffect(()=>{
  if(!session)return
  let disposed=false
  const base=(api.defaults.baseURL||'http://localhost:5128').replace(/\/$/,'')
  const connection:HubConnection=new HubConnectionBuilder()
    .withUrl(base+'/hubs/hospital',{accessTokenFactory:()=>session.token})
    .withAutomaticReconnect()
    .build()
  connection.on('HospitalNotification',()=>{void qc.invalidateQueries({queryKey:['notifications']});void qc.invalidateQueries({queryKey:['employee-shifts','mine']});void qc.invalidateQueries({queryKey:['emergency']})})
  connection.onreconnected(()=>{setConnected(true);void qc.invalidateQueries({queryKey:['notifications']})})
  connection.onreconnecting(()=>setConnected(false))
  connection.onclose(()=>setConnected(false))
  void connection.start().then(()=>{if(!disposed){setConnected(true);void qc.invalidateQueries({queryKey:['notifications']})}})
    .catch(()=>{if(!disposed)setConnected(false)})
  return ()=>{disposed=true;setConnected(false);void connection.stop()}
 },[session,qc])

 async function mark(id:string){
   try{await markNotificationRead(id);await qc.invalidateQueries({queryKey:['notifications']})}
   catch{/* Persisted inbox stays visible; retry on next click. */}
 }
 return <div className="relative">
  {alert&&<div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/60 p-4">
   <section role="alertdialog" aria-modal="true" aria-label={ar?'تنبيه طوارئ':'Emergency alert'} className="w-full max-w-md space-y-4 rounded-3xl bg-white p-7 text-center shadow-2xl">
    <AlertTriangle className="mx-auto text-red-600" size={48}/>
    <h2 className="text-2xl font-bold text-red-700">{alert.type==='EmergencyReassessmentRequested'?(ar?'طلب إعادة فحص العلامات الحيوية':alert.title):alert.type==='EmergencyBedAllocationRequested'?(ar?'طلب تخصيص سرير':alert.title):(ar?'وصول حالة طوارئ':'Emergency patient arrived')}</h2>
    <p className="text-sm text-slate-600">{alert.type==='EmergencyReassessmentRequested'?(ar?'طلب الطبيب إعادة القياسات. افتح الحالة للاطلاع على الرسالة المرفقة إن وجدت.':alert.message):alert.type==='EmergencyBedAllocationRequested'?(ar?'طلب الطبيب تخصيص سرير للمريض.':alert.message):(ar?'هناك مريض جديد يحتاج إلى تقييم في قسم الطوارئ.':'A new patient requires assessment in the Emergency Department.')}</p>
    <Link to={'/emergency?case='+encodeURIComponent(alert.relatedEntityId??'')} className="block rounded-xl bg-red-600 p-3 font-semibold text-white" onClick={()=>{setDismissed(x=>[...x,alert.id]);void mark(alert.id)}}>{ar?'فتح حالة الطوارئ':'Open emergency case'}</Link>
    <button type="button" className="w-full rounded-xl border p-3 text-sm" onClick={()=>{setDismissed(x=>[...x,alert.id]);void mark(alert.id)}}>{ar?'تم الاطلاع':'Acknowledge'}</button>
   </section>
  </div>}
  <button type="button" aria-label={t('notificationsTitle')} title={t('notificationsTitle')}
    onClick={()=>setOpen(x=>!x)}
    className="relative rounded-xl border border-slate-200 bg-white p-2.5 text-slate-600">
    <Bell size={20}/>
    {!!unread&&<span className="absolute -end-1 -top-1 rounded-full bg-red-600 px-1.5 py-0.5 text-[10px] font-bold text-white">{unread>99?'99+':unread}</span>}
  </button>
  {open&&<div role="dialog" aria-label={t('notificationsTitle')}
    className="absolute end-0 top-full z-50 mt-3 max-h-[430px] w-[min(90vw,360px)] overflow-y-auto rounded-2xl border border-slate-200 bg-white p-4 shadow-xl">
    <div className="mb-2 flex items-center justify-between">
      <h3 className="font-bold">{t('notificationsTitle')}</h3>
      <button aria-label={t('close')} onClick={()=>setOpen(false)}><X size={18}/></button>
    </div>
    <p className="mb-3 text-[11px] text-slate-500">{t(connected?'realTimeConnected':'realTimeOffline')}</p>
    {notifications.isPending?<p className="text-sm">{t('staffLoading')}</p>:
    notifications.isError?<p role="alert" className="text-sm text-red-700">{t('staffSaveFailed')}</p>:
    notifications.data?.length===0?<p className="py-5 text-sm text-slate-500">{t('notificationEmpty')}</p>:
    <div className="space-y-2">{notifications.data?.map(n=><article key={n.id} className={`rounded-xl border p-3 text-sm ${n.isRead?'border-slate-100':'border-blue-200 bg-blue-50'}`}>
      <p className="font-semibold">{n.title}</p><p className="mt-1 text-xs text-slate-500">{n.message}</p>
      <p className="mt-1 text-[11px] text-slate-400">{new Date(n.createdAtUtc).toLocaleString()}</p>
      <div className="mt-3 flex gap-3 text-xs">
        {n.targetPath?.startsWith('/')&&<Link className="font-semibold text-blue-700" to={n.targetPath}
         onClick={()=>{setOpen(false);if(!n.isRead)void mark(n.id)}}>{t('action')}</Link>}
        {!n.isRead&&<button type="button" onClick={()=>void mark(n.id)}
         className="inline-flex items-center gap-1 font-semibold text-emerald-700"><Check size={13}/>{t('markAsRead')}</button>}
      </div>
    </article>)}</div>}
  </div>}
 </div>
}

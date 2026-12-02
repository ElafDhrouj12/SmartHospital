import { useState, type FormEvent } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { BedDouble, Building2, Pencil, Plus, Search, Trash2, X } from 'lucide-react'
import { useAuth } from '../../app/AuthStore'
import { getStaffError } from './staffUi'
import { listDepartments } from './staffApi'
import {
  type Room, type Bed, listRooms, listBeds, createRoom, updateRoom, deleteRoom,
  createBed, updateBed, deleteBed
} from './facilitiesApi'

export default function FacilitiesPage({ kind }: { kind:'rooms'|'beds' }) {
  const { t }=useTranslation()
  const { session }=useAuth()
  const qc=useQueryClient()
  const admin=session?.roles.includes('Admin')===true
  const isRoom=kind==='rooms'
  const [search,setSearch]=useState('')
  const [departmentFilter,setDepartmentFilter]=useState('')
  const [suite,setSuite]=useState(false)
  const [editing,setEditing]=useState<Room|Bed|'new'|null>(null)
  const [departmentId,setDepartmentId]=useState('')
  const [roomId,setRoomId]=useState('')
  const [name,setName]=useState('')
  const [capacity,setCapacity]=useState(2)
  const [status,setStatus]=useState<'Available'|'Maintenance'>('Available')
  const [enabled,setEnabled]=useState(true)
  const [error,setError]=useState('')
  const [notice,setNotice]=useState('')
  const [busy,setBusy]=useState(false)
  const depts=useQuery({queryKey:['staff-departments'],queryFn:listDepartments,enabled:admin})
  const rooms=useQuery({queryKey:['facility-rooms'],queryFn:listRooms,enabled:admin})
  const beds=useQuery({queryKey:['facility-beds'],queryFn:listBeds,enabled:admin&&!isRoom})
  const current=isRoom?rooms:beds
  const items:(Room|Bed)[]=current.data??[]
  const visible=items.filter(x=>x.departmentId===departmentFilter || !departmentFilter)
    .filter(x=>(('name' in x?x.name:x.label)+' '+x.departmentName+
    ' '+('roomName' in x?x.roomName:'')).toLowerCase().includes(search.toLowerCase()))
  const roomOptions=rooms.data??[]
  const departmentOptions=depts.data??[]

  function open(x:Room|Bed|'new') {
    setEditing(x);setError('');setNotice('')
    setName(x==='new'?'':'name' in x?x.name:x.label)
    setDepartmentId(x==='new'?'':'departmentId' in x?x.departmentId:'')
    setRoomId(x==='new'?'':'roomId' in x?x.roomId:x.id)
    setCapacity(x==='new'?2:'capacity' in x?x.capacity:2)
    setSuite(x!=='new'&&'capacity' in x?x.isSuite:false)
    setEnabled(x==='new'?true:'isActive' in x?x.isActive:true)
    setStatus(x==='new'||'capacity' in x?'Available':x.status==='Maintenance'?'Maintenance':'Available')
  }
  async function refresh() {
    await Promise.all([
      qc.invalidateQueries({queryKey:['staff-departments']}),
      qc.invalidateQueries({queryKey:['facility-rooms']}),
      qc.invalidateQueries({queryKey:['facility-beds']})
    ])
  }
  async function perform(fn:()=>Promise<unknown>,close=true) {
    setBusy(true);setError('')
    try{
      await fn();await refresh()
      if(close)setEditing(null)
      setNotice(t('staffSaved'))
    }catch(e){setError(getStaffError(e,t('staffSaveFailed')))}
    finally{setBusy(false)}
  }
  function save(e:FormEvent) {
    e.preventDefault()
    if(editing==='new') {
      if(isRoom)void perform(()=>createRoom(departmentId,name,capacity,suite))
      else void perform(()=>createBed(roomId,name,status))
    }else if(editing){
      if(isRoom&&'capacity' in editing)void perform(()=>updateRoom(editing,name,capacity,enabled,suite))
      if(!isRoom&&'status' in editing)void perform(()=>updateBed(editing,name,status))
    }
  }
  function remove(x:Room|Bed) {
    if(!window.confirm(t('facilityDeleteConfirm')))return
    setError('');setNotice('')
    void perform(()=> 'capacity' in x?deleteRoom(x):deleteBed(x),false)
  }

  if(!admin)return <section role="alert" className="rounded-3xl border bg-white p-8 text-red-700">{t('facilityAdminOnly')}</section>
  return <div className="space-y-5">
    <header className="rounded-3xl border border-blue-100 bg-gradient-to-r from-blue-50 to-white p-7">
      <div className="flex flex-wrap items-center gap-4">
        <span className="rounded-2xl bg-blue-600 p-3 text-white">{isRoom?<Building2 size={27}/>:<BedDouble size={27}/>}</span>
        <div className="flex-1"><h2 className="text-xl font-extrabold">{t(kind)}</h2>
          <p className="mt-1 text-sm text-slate-500">{t(isRoom?'facilityRoomsIntro':'facilityBedsIntro')}</p></div>
        <button onClick={()=>open('new')} className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-3 text-sm font-semibold text-white">
          <Plus size={18}/>{t(isRoom?'facilityAddRoom':'facilityAddBed')}
        </button>
      </div>
      <p className="mt-4 text-xs text-slate-500">{t('facilityDemoNote')}</p>
    </header>
    {notice&&<p role="status" className="rounded-xl bg-emerald-50 p-4 text-emerald-700">{notice}</p>}
    {error&&!editing&&<p role="alert" className="rounded-xl bg-red-50 p-4 text-red-700">{error}</p>}
    <section className="rounded-3xl border border-slate-100 bg-white p-6 shadow-sm">
      <div className="mb-5 flex flex-wrap gap-3">
      <label className="flex max-w-sm flex-1 items-center gap-2 rounded-xl border px-4 py-3">
        <Search size={18} className="text-slate-400"/>
        <input aria-label={t('staffSearch')} value={search} onChange={e=>setSearch(e.target.value)}
          placeholder={t('staffSearch')} className="w-full text-sm outline-none"/></label>
      <select aria-label={t('filterDepartment')} value={departmentFilter} onChange={e=>setDepartmentFilter(e.target.value)} className="rounded-xl border px-4 py-3 text-sm">
        <option value="">{t('allDepartments')}</option>
        {departmentOptions.map(x=><option key={x.id} value={x.id}>{x.name}</option>)}
      </select>
      </div>
      {current.isPending?<p>{t('staffLoading')}</p>:current.isError?<p role="alert">{t('staffSaveFailed')}</p>
      :visible.length===0?<p className="py-8 text-sm text-slate-500">{t('staffEmpty')}</p>
      :<div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {visible.map(item=><article key={item.id} className="rounded-2xl border border-slate-200 p-5">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-bold">{'name' in item?item.name:item.label}</h3>
            <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
              'capacity' in item?(item.isActive?'bg-emerald-50 text-emerald-700':'bg-amber-50 text-amber-700')
                :item.status==='Available'?'bg-emerald-50 text-emerald-700':'bg-amber-50 text-amber-700'
            }`}>{'capacity' in item?t(item.isActive?'staffActive':'staffInactive'):t('bedStatus'+item.status)}</span>
          </div>
          <p className="mt-2 text-sm text-slate-500">{item.departmentName}</p>
          {'capacity' in item?
            <div className="mt-3 space-y-1 text-sm"><p>{t('facilityCapacity')}: <strong>{item.bedCount}/{item.capacity}</strong></p>
              <p>{t('roomSuite')}: <strong>{t(item.isSuite?'yes':'no')}</strong></p></div>
            :<p className="mt-3 text-sm">{t('facilityRoom')}: <strong>{item.roomName}</strong></p>}
          <div className="mt-5 flex gap-2 border-t border-slate-100 pt-4">
            <button onClick={()=>open(item)} className="inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-sm"><Pencil size={15}/>{t('edit')}</button>
            <button disabled={busy} onClick={()=>remove(item)} className="inline-flex items-center gap-1.5 rounded-xl border border-red-200 px-3 py-2 text-sm text-red-700 disabled:opacity-40"><Trash2 size={15}/>{t('facilityDelete')}</button>
          </div>
        </article>)}
      </div>}
    </section>
    {editing&&<div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
      <section role="dialog" aria-modal="true" aria-label={t('staffSave')}
        className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-3xl bg-white p-7">
        <div className="mb-5 flex items-center justify-between"><h3 className="text-xl font-bold">{t(editing==='new'?isRoom?'facilityAddRoom':'facilityAddBed':'staffSave')}</h3>
          <button aria-label={t('close')} onClick={()=>setEditing(null)}><X size={20}/></button></div>
        {error&&<p role="alert" className="mb-4 rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}
        <form onSubmit={save} className="space-y-4">
          {editing==='new' && (isRoom?
          <label className="block text-sm font-semibold">{t('staffDepartment')}
            <select required value={departmentId} onChange={e=>setDepartmentId(e.target.value)}
              className="mt-2 w-full rounded-xl border px-3 py-2.5">
              <option value="">{t('staffChooseDepartment')}</option>
              {departmentOptions.filter(x=>x.isActive).map(x=><option key={x.id} value={x.id}>{x.name}</option>)}
            </select></label>:
          <label className="block text-sm font-semibold">{t('facilityRoom')}
            <select required value={roomId} onChange={e=>setRoomId(e.target.value)}
              className="mt-2 w-full rounded-xl border px-3 py-2.5">
              <option value="">{t('facilityChooseRoom')}</option>
              {roomOptions.filter(x=>x.isActive&&x.bedCount<x.capacity).map(x=>
                <option key={x.id} value={x.id}>{x.departmentName} / {x.name}</option>)}
            </select></label>)}
          <label className="block text-sm font-semibold">{t(isRoom?'facilityRoomName':'facilityBedLabel')}
            <input required maxLength={isRoom?70:50} value={name} onChange={e=>setName(e.target.value)}
              className="mt-2 w-full rounded-xl border px-3 py-2.5"/></label>
          {isRoom&&<label className="flex items-center gap-2 text-sm font-semibold"><input type="checkbox" checked={suite} onChange={e=>setSuite(e.target.checked)}/>{t('roomSuite')}</label>}
          {isRoom?<label className="block text-sm font-semibold">{t('facilityCapacity')}
            <input type="number" required min={1} max={30} value={capacity} onChange={e=>setCapacity(Number(e.target.value))}
              className="mt-2 w-full rounded-xl border px-3 py-2.5"/></label>:
          <label className="block text-sm font-semibold">{t('facilityStatus')}
            <select value={status} onChange={e=>setStatus(e.target.value as 'Available'|'Maintenance')}
              className="mt-2 w-full rounded-xl border px-3 py-2.5">
              <option value="Available">{t('bedStatusAvailable')}</option>
              <option value="Maintenance">{t('bedStatusMaintenance')}</option>
            </select></label>}
          {isRoom&&editing!=='new'&&<label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={enabled} onChange={e=>setEnabled(e.target.checked)}/>{t('staffActive')}</label>}
          <div className="flex justify-end gap-3 border-t pt-4">
            <button type="button" onClick={()=>setEditing(null)} className="rounded-xl border px-4 py-2.5">{t('cancel')}</button>
            <button type="submit" disabled={busy} className="rounded-xl bg-blue-600 px-5 py-2.5 font-bold text-white disabled:opacity-50">{busy?'…':t('staffSave')}</button>
          </div>
        </form>
      </section>
    </div>}
  </div>
}

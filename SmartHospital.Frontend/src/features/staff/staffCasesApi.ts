import {apiTime} from './scheduleTime'
import {api} from '../../services/api'

export type StaffCase={
 id:string;patientId:string;patientName:string;assignedToUserId:string;
 assigneeName:string;assigneeRole:string;reason:string;status:'Referred'|'Treated';
 treatmentNotes:string|null;createdAt:string;completedAtUtc:string|null;rowVersion:string
}
export type NurseShift={id:string;nurseId:string;dayOfWeek:number;startTime:string;endTime:string;rowVersion:string}
export const myStaffCases=async(status:'Referred'|'Treated'|'All')=>
 (await api.get<StaffCase[]>('/api/staff-cases/mine',{params:{status}})).data
export const caseDetails=async(id:string)=>
 (await api.get<StaffCase>(`/api/staff-cases/${id}`)).data
export const completeStaffCase=async(x:StaffCase,notes:string)=>
 (await api.post<StaffCase>(`/api/staff-cases/${x.id}/complete`,
  {treatmentNotes:notes,rowVersion:x.rowVersion})).data
export const allStaffCases=async()=>
 (await api.get<StaffCase[]>('/api/staff-cases')).data
export const referStaffCase=async(patientId:string,assignedToUserId:string,reason:string)=>
 (await api.post<StaffCase>('/api/staff-cases',{patientId,assignedToUserId,reason})).data
export const nurseShifts=async(id:string)=>
 (await api.get<NurseShift[]>(`/api/staff-cases/nurses/${id}/shifts`)).data
export const addNurseShift=async(nurseId:string,dayOfWeek:number,startTime:string,endTime:string)=>
 (await api.post<NurseShift>(`/api/staff-cases/nurses/${nurseId}/shifts`,{nurseId,dayOfWeek,startTime:apiTime(startTime),endTime:apiTime(endTime)})).data

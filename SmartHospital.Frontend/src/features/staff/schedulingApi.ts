import {apiTime} from './scheduleTime'
import { api } from '../../services/api'

export type Shift = {id:string;doctorId:string;dayOfWeek:number;startTime:string;endTime:string;isActive:boolean;rowVersion:string}
export type Duty = {id:string;doctorId:string;departmentId:string;dutyDate:string;startTime:string;endTime:string;dutyType:'Emergency'|'Outpatient';rowVersion:string}
export type Leave = {id:string;employeeUserId:string;employeeName:string;startUtc:string;endUtc:string;leaveType:string;reason:string;status:'Pending'|'Approved'|'Rejected';reviewedByUserId:string|null;reviewedAtUtc:string|null;reviewNote:string|null;rowVersion:string}
export type LeaveConflict = {leaveRequestId:string;dutyConflicts:number;appointmentChecksAvailable:boolean;duties:Duty[]}
export type HospitalNotification = {id:string;recipientUserId:string;type:string;title:string;message:string;targetPath:string|null;relatedEntityId:string|null;isRead:boolean;createdAtUtc:string}

export const getShifts = async(doctorId:string):Promise<Shift[]> =>
 (await api.get<Shift[]>(`/api/scheduling/doctors/${doctorId}/shifts`)).data
export const addShift = async(doctorId:string,dayOfWeek:number,startTime:string,endTime:string):Promise<Shift> =>
 (await api.post<Shift>(`/api/scheduling/doctors/${doctorId}/shifts`,{doctorId,dayOfWeek,startTime:apiTime(startTime),endTime:apiTime(endTime)})).data
export const updateShift = async(shift:Shift):Promise<Shift> =>
 (await api.put<Shift>(`/api/scheduling/doctors/${shift.doctorId}/shifts/${shift.id}`,{...shift,startTime:apiTime(shift.startTime),endTime:apiTime(shift.endTime)})).data
export const removeShift = async(shift:Shift) => api.delete(`/api/scheduling/doctors/${shift.doctorId}/shifts/${shift.id}`,{params:{rowVersion:shift.rowVersion}})
export const getDuties = async(date?:string):Promise<Duty[]> =>
 (await api.get<Duty[]>('/api/scheduling/duties',{params:date?{date}:{}})).data
export const addDuty = async(input:Omit<Duty,'id'|'rowVersion'>):Promise<Duty> =>
 (await api.post<Duty>('/api/scheduling/duties',{...input,startTime:apiTime(input.startTime),endTime:apiTime(input.endTime)})).data
export const removeDuty = async(duty:Duty) => api.delete(`/api/scheduling/duties/${duty.id}`,{params:{rowVersion:duty.rowVersion}})
export const getMyLeave = async():Promise<Leave[]> => (await api.get<Leave[]>('/api/scheduling/leave')).data
export const getAdminLeave = async():Promise<Leave[]> => (await api.get<Leave[]>('/api/scheduling/leave/admin')).data
export const submitLeave = async(input:{startUtc:string;endUtc:string;leaveType:string;reason:string}):Promise<Leave> =>
 (await api.post<Leave>('/api/scheduling/leave',input)).data
export const getLeaveConflicts = async(id:string):Promise<LeaveConflict> =>
 (await api.get<LeaveConflict>(`/api/scheduling/leave/${id}/conflicts`)).data
export const reviewLeave = async(id:string,decision:'Approved'|'Rejected',rowVersion:string,reviewNote:string) =>
 (await api.post<Leave>(`/api/scheduling/leave/${id}/review`,{decision,rowVersion,reviewNote})).data
export const getNotifications = async():Promise<HospitalNotification[]> =>
 (await api.get<HospitalNotification[]>('/api/scheduling/notifications')).data
export const markNotificationRead = async(id:string) =>
 api.post(`/api/scheduling/notifications/${id}/read`)
export const doctorAvailability = async(doctorId:string,startUtc:string,endUtc:string) =>
 (await api.get<{scheduleEligible:boolean;reason:string;appointmentChecksAvailable:boolean}>(`/api/scheduling/doctors/${doctorId}/availability`,{params:{startUtc,endUtc}})).data

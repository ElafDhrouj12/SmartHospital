import { api } from '../../services/api'

export type Room = {
  id:string; departmentId:string;departmentName:string;name:string;
  capacity:number;bedCount:number;isActive:boolean;isSuite:boolean;rowVersion:string
}
export type Bed = {
  id:string;roomId:string;roomName:string;departmentId:string;departmentName:string;
  label:string;status:'Available'|'Maintenance'|'Occupied';rowVersion:string
}
export type DoctorActivity = {
  id:string;doctorId:string;patientId:string;patientName:string;activityType:string;
  title:string;notes:string|null;performedAt:string;createdAt:string;recordedByUserId:string
}
export const listRooms=async():Promise<Room[]> => (await api.get<Room[]>('/api/rooms')).data
export const listBeds=async():Promise<Bed[]> => (await api.get<Bed[]>('/api/beds')).data
export const createRoom=async(departmentId:string,name:string,capacity:number,isSuite:boolean) =>
  (await api.post<Room>('/api/rooms',{departmentId,name,capacity,isSuite})).data
export const updateRoom=async(room:Room,name:string,capacity:number,isActive:boolean,isSuite:boolean) =>
  (await api.put<Room>(`/api/rooms/${room.id}`,{
    id:room.id,name,capacity,isActive,isSuite,rowVersion:room.rowVersion
  })).data
export const deleteRoom=async(room:Room) =>
  api.delete(`/api/rooms/${room.id}`,{params:{rowVersion:room.rowVersion}})
export const createBed=async(roomId:string,label:string,status:'Available'|'Maintenance') =>
  (await api.post<Bed>('/api/beds',{roomId,label,status})).data
export const updateBed=async(bed:Bed,label:string,status:'Available'|'Maintenance') =>
  (await api.put<Bed>(`/api/beds/${bed.id}`,{id:bed.id,label,status,rowVersion:bed.rowVersion})).data
export const deleteBed=async(bed:Bed) =>
  api.delete(`/api/beds/${bed.id}`,{params:{rowVersion:bed.rowVersion}})
export const listDoctorActivities=async(doctorId:string):Promise<DoctorActivity[]> =>
  (await api.get<DoctorActivity[]>(`/api/doctors/${doctorId}/activities`)).data
export const addDoctorActivity=async(doctorId:string,patientId:string,activityType:string,
  title:string,notes:string,performedAt:string) =>
  (await api.post<DoctorActivity>(`/api/doctors/${doctorId}/activities`,{
    doctorId,patientId,activityType,title,notes,performedAt
  })).data

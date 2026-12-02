import { api } from '../../services/api'

export type StaffRole = 'Admin' | 'Doctor' | 'Nurse' | 'Receptionist'
export type StaffAccount = {
  id: string; fullName: string; email: string; role: StaffRole; isActive: boolean
}
export type Department = {
  id: string; name: string; description: string | null; isActive: boolean; rowVersion: string
}
export type Membership = { departmentId: string; name: string }
export type Doctor = {
  id: string; userId: string; fullName: string; email: string; specialty: string
  isActive: boolean; rowVersion: string; departments: Membership[]
}
export type Nurse = {
  id: string; userId: string; fullName: string; email: string; departmentId: string | null
  departmentName: string | null; isActive: boolean; rowVersion: string
}

export async function listStaff(search = ''): Promise<StaffAccount[]> {
  return (await api.get<StaffAccount[]>('/api/staff', { params: { search } })).data
}
export async function createStaff(values: { fullName: string; email: string; password: string; role: StaffRole; specialty?: string }) {
  return (await api.post<StaffAccount>('/api/staff', values)).data
}
export async function updateStaff(id: string, fullName: string, isActive: boolean, specialty?:string) {
  return (await api.put<StaffAccount>(`/api/staff/${id}`, { id, fullName, isActive, specialty })).data
}
export async function changeStaffRole(id: string, role: StaffRole, specialty?: string) {
  return (await api.put<StaffAccount>(`/api/staff/${id}/role`, { id, role, specialty })).data
}
export async function resetStaffPassword(id: string, newPassword: string) {
  await api.post(`/api/staff/${id}/reset-password`, { id, newPassword })
}

export async function listDepartments(): Promise<Department[]> {
  return (await api.get<Department[]>('/api/departments')).data
}
export async function createDepartment(name: string, description: string) {
  return (await api.post<Department>('/api/departments', { name, description })).data
}
export async function updateDepartment(x: Department, values: {
  name: string; description: string; isActive: boolean
}) {
  return (await api.put<Department>(`/api/departments/${x.id}`, {
    id: x.id, ...values, rowVersion: x.rowVersion
  })).data
}

export async function deleteDepartment(dept: Department) {
  await api.delete(`/api/departments/${dept.id}`, { params: { rowVersion: dept.rowVersion } })
}

export async function listDoctors(): Promise<Doctor[]> {
  return (await api.get<Doctor[]>('/api/doctors')).data
}
export async function createDoctor(userId: string, specialty: string) {
  return (await api.post<Doctor>('/api/doctors', { userId, specialty })).data
}
export async function updateDoctor(x: Doctor, specialty: string, isActive: boolean) {
  return (await api.put<Doctor>(`/api/doctors/${x.id}`, {
    id: x.id, specialty, isActive, rowVersion: x.rowVersion
  })).data
}
export async function assignDoctorDepartment(doctorId: string, departmentId: string) {
  return (await api.post<Doctor>(`/api/doctors/${doctorId}/departments/${departmentId}`)).data
}
export async function removeDoctorDepartment(doctorId: string, departmentId: string) {
  return (await api.delete<Doctor>(`/api/doctors/${doctorId}/departments/${departmentId}`)).data
}

export async function listNurses(): Promise<Nurse[]> {
  return (await api.get<Nurse[]>('/api/nurses')).data
}
export async function createNurse(userId: string, departmentId: string | null) {
  return (await api.post<Nurse>('/api/nurses', { userId, departmentId })).data
}
export async function updateNurse(x: Nurse, departmentId: string | null, isActive: boolean) {
  return (await api.put<Nurse>(`/api/nurses/${x.id}`, {
    id: x.id, departmentId, isActive, rowVersion: x.rowVersion
  })).data
}

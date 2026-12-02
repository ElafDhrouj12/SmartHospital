import { api } from '../../services/api'

export type Patient = {
  id: string
  fullName: string
  dateOfBirth: string | null
  gender: string | null
  phone: string | null
  address: string | null
  emergencyContactName: string | null
  emergencyContactPhone: string | null
  createdAt: string
  createdByUserId: string
  updatedAt: string | null
  archivedAt: string | null
  isTemporary: boolean
  isArchived: boolean
  rowVersion: string
}
export type PagedPatients = { items: Patient[]; totalCount: number; page: number; pageSize: number }
export type PossibleDuplicate = {
  id: string; fullName: string; dateOfBirth: string | null
  phone: string | null; isTemporary: boolean
}
export type DuplicateConflict = {
  code: string
  message: string
  matches: PossibleDuplicate[]
}
export type PatientFields = {
  fullName: string; dateOfBirth: string; gender: string; phone: string
  address: string; emergencyContactName: string; emergencyContactPhone: string
}

export const emptyFields: PatientFields = {
  fullName: '', dateOfBirth: '', gender: '', phone: '',
  address: '', emergencyContactName: '', emergencyContactPhone: ''
}
export function fieldsFrom(patient: Patient): PatientFields {
  return {
    fullName: patient.fullName,
    dateOfBirth: patient.dateOfBirth ?? '',
    gender: patient.gender ?? '',
    phone: patient.phone ?? '',
    address: patient.address ?? '',
    emergencyContactName: patient.emergencyContactName ?? '',
    emergencyContactPhone: patient.emergencyContactPhone ?? '',
  }
}
export async function getPatients(search: string, page: number, archived: boolean): Promise<PagedPatients> {
  const { data } = await api.get<PagedPatients>('/api/patients', {
    params: { search, page, archived, pageSize: 10 }
  })
  return data
}
export async function getPatient(id: string, archived = false): Promise<Patient> {
  return (await api.get<Patient>(`/api/patients/${id}`, { params: { includeArchived: archived } })).data
}
export async function savePatient(
  values: PatientFields, original?: Patient | null,
  completeTemporary = false, confirmPossibleDuplicate = false, isEmergency = false, chiefComplaint = ""
): Promise<Patient> {
  const payload = {
    ...values,
    dateOfBirth: values.dateOfBirth || null,
    confirmPossibleDuplicate,
    ...(original ? { id: original.id, rowVersion: original.rowVersion, completeTemporary } : {isEmergency, chiefComplaint: isEmergency ? chiefComplaint : null})
  }
  const response = original
    ? await api.put<Patient>(`/api/patients/${original.id}`, payload)
    : await api.post<Patient>('/api/patients', payload)
  return response.data
}
export async function createTemporaryPatient(): Promise<Patient> {
  return (await api.post<Patient>('/api/patients/temporary')).data
}
export async function archivePatient(patient: Patient): Promise<void> {
  await api.post(`/api/patients/${patient.id}/archive`, { rowVersion: patient.rowVersion })
}
export async function searchPossibleDuplicates(
  values: PatientFields, excludePatientId?: string
): Promise<PossibleDuplicate[]> {
  return (await api.get<PossibleDuplicate[]>('/api/patients/possible-duplicates', {
    params: {
      fullName: values.fullName,
      dateOfBirth: values.dateOfBirth || undefined,
      phone: values.phone,
      excludePatientId
    }
  })).data
}

export async function getArchivedPatients(search: string, page: number): Promise<PagedPatients> {
  return (await api.get<PagedPatients>('/api/archive/patients', {
    params: { search, page, pageSize: 10 }
  })).data
}

export async function updateArchivedPatient(values: PatientFields, original: Patient): Promise<Patient> {
  return (await api.put<Patient>(`/api/archive/patients/${original.id}`, {
    ...values, dateOfBirth: values.dateOfBirth || null,
    id: original.id, rowVersion: original.rowVersion
  })).data
}

export async function restoreArchivedPatient(patient: Patient, confirmPossibleDuplicate = false): Promise<Patient> {
  return (await api.post<Patient>(`/api/archive/patients/${patient.id}/restore`, {
    rowVersion: patient.rowVersion, confirmPossibleDuplicate
  })).data
}

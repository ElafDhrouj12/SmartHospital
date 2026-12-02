export type RecordView = 'table' | 'cards'

export function isDemoPatient(name: string): boolean {
  return name.trimStart().toUpperCase().startsWith('DEMO - ')
}

export function isDemoStaff(email: string): boolean {
  return /^(admin|doctor|nurse|reception)\.demo@smarthospital\.local$/i.test(email.trim())
}

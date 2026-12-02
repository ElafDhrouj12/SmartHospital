import { api } from '../../services/api'

export type ArchiveCategory = 'staff' | 'doctors' | 'nurses' | 'departments' | 'rooms' | 'beds'
export type ArchiveItem = {
  id: string
  name: string
  detail: string
  category: ArchiveCategory
  archivedAt: string | null
  inactive: boolean
  rowVersion: string | null
}
export async function listArchived(category: ArchiveCategory): Promise<ArchiveItem[]> {
  return (await api.get<ArchiveItem[]>(`/api/archive-catalog/${category}`)).data
}
export async function archiveRecord(category: ArchiveCategory, id: string, rowVersion?: string | null) {
  await api.delete(`/api/archive-catalog/${category}/${id}`, {params:{rowVersion:rowVersion || undefined}})
}
export async function restoreRecord(category: ArchiveCategory, item: ArchiveItem) {
  await api.post(`/api/archive-catalog/${category}/${item.id}/restore`, {rowVersion:item.rowVersion})
}

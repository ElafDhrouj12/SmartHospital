import axios from 'axios'

export const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || 'http://localhost:5128',
  timeout: 10000,
})

export type SystemStatus = {
  service: string
  status: string
  checkedAt: string
}

export async function getSystemStatus(): Promise<SystemStatus> {
  const { data } = await api.get<SystemStatus>('/api/system/status')
  return data
}

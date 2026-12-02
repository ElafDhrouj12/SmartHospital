import axios from 'axios'

export function getStaffError(error: unknown, fallback: string): string {
  if (axios.isAxiosError(error)) {
    const body = error.response?.data as { detail?: string; title?: string; message?: string; errors?: Record<string,string[]> } | undefined
    const messages=Object.values(body?.errors??{}).flat().filter(Boolean);
    if(messages.length)return messages.join(" ");
    return body?.detail || body?.message || body?.title || fallback
  }
  return fallback
}

import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { api } from '../services/api'
import { AuthContext, type AuthContextValue, type StaffSession } from './AuthStore'

type LoginResponse = {
  accessToken: string; fullName: string; email: string; roles: string[]
}

export function AuthProvider({ children }: { children: ReactNode }) {
  // Tokens stay only in memory, never localStorage/sessionStorage.
  const [session, setSession] = useState<StaffSession | null>(null)
  const qc = useQueryClient()

  useEffect(() => {
    const interceptor = api.interceptors.response.use(
      response => response,
      error => {
        if (error?.response?.status === 401 && !String(error?.config?.url || '').includes('/auth/login') && !String(error?.config?.url || '').includes('/auth/dev-login')) {
          delete api.defaults.headers.common.Authorization
          setSession(null)
          qc.clear()
        }
        return Promise.reject(error)
      }
    )
    return () => api.interceptors.response.eject(interceptor)
  }, [qc])

  const value = useMemo<AuthContextValue>(() => ({
    session,
    async login(email, password) {
      const { data } = await api.post<LoginResponse>('/api/auth/login', { email, password })
      api.defaults.headers.common.Authorization = `Bearer ${data.accessToken}`
      setSession({ token: data.accessToken, fullName: data.fullName, email: data.email, roles: data.roles })
    },
    async quickLogin(role) {
      if (!import.meta.env.DEV) throw new Error('Development login is disabled.')
      const {data} = await api.post<LoginResponse>('/api/auth/dev-login', {role}, {headers:{'X-Development-Login':'1'}})
      qc.clear()
      api.defaults.headers.common.Authorization = `Bearer ${data.accessToken}`
      setSession({token:data.accessToken,fullName:data.fullName,email:data.email,roles:data.roles})
    },
    logout() {
      delete api.defaults.headers.common.Authorization
      qc.clear()
      setSession(null)
    }
  }), [session, qc])

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
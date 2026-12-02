import { createContext, useContext } from 'react'

export type StaffSession = {
  token: string; fullName: string; email: string; roles: string[]
}
export type AuthContextValue = {
  session: StaffSession | null
  login: (email: string, password: string) => Promise<void>
  quickLogin: (role: "Admin" | "Doctor" | "Nurse") => Promise<void>
  logout: () => void
}
export const AuthContext = createContext<AuthContextValue | null>(null)

export function useAuth() {
  const context = useContext(AuthContext)
  if (!context) throw new Error('Missing AuthProvider')
  return context
}
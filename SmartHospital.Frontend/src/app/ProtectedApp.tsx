import { useAuth } from './AuthStore'
import App from '../App'
import LoginPage from '../features/auth/LoginPage'

export default function ProtectedApp() {
  const { session } = useAuth()
  return session ? <App /> : <LoginPage />
}
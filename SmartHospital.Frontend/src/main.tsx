import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import './app/i18n'
import './app/patientTranslations'
import './app/staffTranslations'
import './app/facilityTranslations'
import './app/recordViewTranslations'
import './app/archiveThemeTranslations'
import './app/phase2Translations'
import './app/profileCaseTranslations'
import './index.css'
import { AuthProvider } from './app/AuthProvider'
import ProtectedApp from './app/ProtectedApp'

const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: 1, refetchOnWindowFocus: false } },
})
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <AuthProvider><ProtectedApp /></AuthProvider>
      </BrowserRouter>
    </QueryClientProvider>
  </StrictMode>,
)

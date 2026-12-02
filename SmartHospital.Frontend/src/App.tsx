import { useEffect, useState } from 'react'
import { NavLink, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import {
  Activity, ArrowUpRight, Archive, BedDouble, Building2, CalendarDays, CalendarClock, CalendarCheck2, CircleUserRound,
  CheckCircle2, ChevronRight, ClipboardList, FileHeart, HeartPulse,
  Hospital, LayoutDashboard, Menu, Moon, Search, ShieldCheck, Stethoscope, Sun,
  UsersRound, UserRoundPlus, X, type LucideIcon,
} from 'lucide-react'
import { getSystemStatus } from './services/api'
import PatientsPage from './features/patients/PatientsPage'
import UnifiedArchivePage from './features/patients/UnifiedArchivePage'
import StaffAccountsPage from './features/staff/StaffAccountsPage'
import DepartmentsPage from './features/staff/DepartmentsPage'
import CliniciansPage from './features/staff/CliniciansPage'
import FacilitiesPage from './features/staff/FacilitiesPage'
import MyProfilePage from './features/staff/MyProfilePage'
import LeaveAdminPage from './features/staff/LeaveAdminPage'
import DoctorSchedulingPage from './features/staff/DoctorSchedulingPage'
import CaseAssignmentPage from './features/staff/CaseAssignmentPage'
import NotificationCenter from './app/NotificationCenter'
import EmergencyPage, {AdmissionsPage} from './features/emergency/EmergencyPages'
import { useAuth } from './app/AuthStore'

type NavItem = { key: string; path: string; icon: LucideIcon; group: 'main' | 'clinical' | 'facilities' }

const navigation: NavItem[] = [
  { key: 'dashboard', path: '/', icon: LayoutDashboard, group: 'main' },
  { key: 'patients', path: '/patients', icon: UsersRound, group: 'main' },
  { key: 'archiveView', path: '/archive', icon: Archive, group: 'main' },
  { key: 'staffAccounts', path: '/staff', icon: ShieldCheck, group: 'main' },
  { key: 'myProfile', path: '/profile', icon: CircleUserRound, group: 'main' },
  { key: 'leaveRequests', path: '/leave', icon: CalendarCheck2, group: 'main' },
  { key: 'doctorScheduling', path: '/scheduling', icon: CalendarClock, group: 'clinical' },
  { key: 'caseReferrals', path: '/referrals', icon: ClipboardList, group: 'clinical' },
  { key: 'appointments', path: '/appointments', icon: CalendarDays, group: 'main' },
  { key: 'emergency', path: '/emergency', icon: HeartPulse, group: 'main' },
  { key: 'admissions', path: '/admissions', icon: ClipboardList, group: 'main' },
  { key: 'discharges', path: '/discharges', icon: FileHeart, group: 'main' },
  { key: 'doctors', path: '/doctors', icon: Stethoscope, group: 'clinical' },
  { key: 'nurses', path: '/nurses', icon: UserRoundPlus, group: 'clinical' },
  { key: 'surgeries', path: '/surgeries', icon: Activity, group: 'clinical' },
  { key: 'departments', path: '/departments', icon: Building2, group: 'facilities' },
  { key: 'rooms', path: '/rooms', icon: Hospital, group: 'facilities' },
  { key: 'beds', path: '/beds', icon: BedDouble, group: 'facilities' },
]

function StatusPill() {
  const { t } = useTranslation()
  const { data, isPending, isError } = useQuery({
    queryKey: ['backend-status'],
    queryFn: getSystemStatus,
    refetchInterval: 30000,
  })
  const ok = !isError && data?.status === 'ok'
  return (
    <span className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-semibold ${ok ? 'border-emerald-100 bg-emerald-50 text-emerald-700' : 'border-amber-100 bg-amber-50 text-amber-700'}`}>
      <span className={`h-2 w-2 rounded-full ${ok ? 'bg-emerald-500' : 'bg-amber-400'}`} />
      {isPending ? t('statusChecking') : ok ? t('statusActive') : t('statusOffline')}
    </span>
  )
}

function Placeholder({ item }: { item: NavItem }) {
  const { t } = useTranslation()
  const Icon = item.icon
  return (
    <section className="overflow-hidden rounded-3xl border border-slate-100 bg-white p-7 shadow-sm md:p-12">
      <div className="mb-6 inline-flex h-16 w-16 items-center justify-center rounded-2xl bg-blue-50 text-blue-600">
        <Icon size={30} strokeWidth={1.8} />
      </div>
      <div className="mb-2 text-xs font-semibold uppercase tracking-widest text-blue-600">{t('setupOnly')}</div>
      <h2 className="mb-3 text-2xl font-bold text-slate-800">{t(item.key)}</h2>
      <p className="max-w-xl text-slate-500">{t('pendingText')}</p>
      <div className="mt-8 inline-flex items-center gap-2 rounded-xl border border-blue-100 bg-blue-50 px-4 py-3 text-sm text-blue-700">
        <ShieldCheck size={18} />{t('noFakeData')}
      </div>
    </section>
  )
}

function Dashboard() {
  const { t } = useTranslation()
  const shortcutKeys = ['patients', 'appointments', 'emergency', 'admissions']
  return (
    <div className="space-y-6">
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-blue-700 via-blue-600 to-cyan-500 p-7 text-white shadow-lg shadow-blue-200/50 md:p-9">
        <div className="pointer-events-none absolute -end-12 -top-20 h-64 w-64 rounded-full border-[42px] border-white/10" />
        <div className="pointer-events-none absolute end-28 -bottom-28 h-56 w-56 rounded-full border-[28px] border-white/10" />
        <span className="inline-flex items-center gap-2 rounded-full bg-white/15 px-3 py-1.5 text-xs font-medium backdrop-blur">
          <CheckCircle2 size={14} /> {t('setupOnly')}
        </span>
        <h2 className="relative mt-5 max-w-xl text-2xl font-bold leading-tight md:text-3xl">{t('foundationHeading')}</h2>
        <p className="relative mt-3 max-w-2xl text-sm leading-7 text-blue-50/90">{t('foundationText')}</p>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <div className="rounded-2xl border border-slate-100 bg-white p-5 shadow-sm">
          <span className="mb-4 inline-flex rounded-xl bg-blue-50 p-3 text-blue-600"><ShieldCheck size={22}/></span>
          <h3 className="font-semibold text-slate-800">{t('architecture')}</h3>
          <p className="mt-1 text-sm leading-6 text-slate-500">{t('architectureNote')}</p>
        </div>
        <div className="rounded-2xl border border-slate-100 bg-white p-5 shadow-sm">
          <span className="mb-4 inline-flex rounded-xl bg-emerald-50 p-3 text-emerald-600"><Building2 size={22}/></span>
          <h3 className="font-semibold text-slate-800">{t('database')}</h3>
          <p className="mt-1 text-sm leading-6 text-slate-500">{t('databaseNote')}</p>
        </div>
        <div className="rounded-2xl border border-slate-100 bg-white p-5 shadow-sm">
          <span className="mb-4 inline-flex rounded-xl bg-violet-50 p-3 text-violet-600"><Activity size={22}/></span>
          <h3 className="font-semibold text-slate-800">{t('apiLabel')}</h3>
          <div className="mt-2"><StatusPill /></div>
        </div>
      </div>

      <div className="rounded-3xl border border-slate-100 bg-white p-6 shadow-sm md:p-7">
        <div className="mb-6 flex flex-wrap items-start justify-between gap-3">
          <div><h3 className="text-lg font-bold text-slate-800">{t('coreModules')}</h3>
          <p className="mt-1 text-sm text-slate-500">{t('modulesHint')}</p></div>
          <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-500">{t('selectFeature')}</span>
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {shortcutKeys.map((key) => {
            const item = navigation.find(n => n.key === key)!
            const Icon = item.icon
            return <NavLink key={key} to={item.path} className="group flex items-center gap-3 rounded-2xl border border-slate-100 bg-slate-50/70 p-4 transition hover:border-blue-200 hover:bg-blue-50">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white text-blue-600 shadow-sm"><Icon size={21}/></span>
              <span className="min-w-0 flex-1 text-sm font-semibold text-slate-700">{t(key)}</span>
              <ArrowUpRight size={16} className="text-slate-400 transition group-hover:text-blue-600"/>
            </NavLink>
          })}
        </div>
      </div>

      <div className="rounded-3xl border border-slate-100 bg-white p-6 shadow-sm md:p-7">
        <h3 className="text-lg font-bold text-slate-800">{t('plan')}</h3>
        <div className="mt-5 space-y-4">
          <div className="flex items-center gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-emerald-50 text-emerald-600"><CheckCircle2 size={20}/></span>
            <span className="flex-1 text-sm font-medium text-slate-700">{t('firstStep')}</span>
            <span className="text-xs font-semibold text-emerald-600">{t('ready')}</span>
          </div>
          <div className="h-px bg-slate-100" />
          <div className="flex items-center gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-blue-50 text-blue-600"><ChevronRight size={20}/></span>
            <span className="flex-1 text-sm font-medium text-slate-700">{t('secondStep')}</span>
            <span className="text-xs text-slate-500">{t('next')}</span>
          </div>
        </div>
      </div>
    </div>
  )
}

export default function App() {
  const { t, i18n } = useTranslation()
  const { session, logout } = useAuth()
  const { pathname } = useLocation()
  const [menuOpen, setMenuOpen] = useState(false)
  const [theme, setTheme] = useState<'light'|'dark'>(() => localStorage.getItem('smarthospital_theme')==='dark'?'dark':'light')
  useEffect(()=>{
    document.documentElement.dataset.theme=theme
    localStorage.setItem('smarthospital_theme',theme)
  },[theme])
  const active = navigation.find(i => i.path === pathname)
  const rtl = i18n.language === 'ar'

  useEffect(() => {
    document.documentElement.lang = rtl ? 'ar' : 'en'
    document.documentElement.dir = rtl ? 'rtl' : 'ltr'
    localStorage.setItem('hospital_language', rtl ? 'ar' : 'en')
  }, [rtl])

  function switchLanguage() {
    void i18n.changeLanguage(rtl ? 'en' : 'ar')
  }

  return (
    <div className="min-h-screen bg-[#f5f8fc] text-slate-800">
      {menuOpen && <button type="button" aria-label={t('closeMenu')} className="fixed inset-0 z-30 bg-slate-950/40 lg:hidden" onClick={() => setMenuOpen(false)}/>}
      <aside className={`fixed inset-y-0 start-0 z-40 flex w-64 flex-col border-e border-slate-100 bg-white shadow-sm transition-transform lg:translate-x-0 ${menuOpen ? 'translate-x-0' : rtl ? 'translate-x-full lg:translate-x-0' : '-translate-x-full lg:translate-x-0'}`}>
        <div className="flex h-21 items-center gap-3 border-b border-slate-100 px-5">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-blue-600 text-white shadow-md shadow-blue-200"><Hospital size={25}/></div>
          <div className="min-w-0"><h1 className="truncate text-lg font-extrabold tracking-tight text-slate-800">{t('appName')}</h1><p className="truncate text-xs text-slate-400">{t('workspace')}</p></div>
          <button className="ms-auto text-slate-500 lg:hidden" onClick={() => setMenuOpen(false)} aria-label={t('closeMenu')}><X size={20}/></button>
        </div>
        <nav aria-label="Hospital navigation" className="flex-1 space-y-5 overflow-y-auto px-3 py-5">
          {(['main', 'clinical', 'facilities'] as const).map(group => (
            <div key={group}>
              <div className="px-4 pb-2 text-[10px] font-bold uppercase tracking-[.15em] text-slate-400">{t(group === 'main' ? 'primary' : group === 'clinical' ? 'clinical' : 'occupancy')}</div>
              <div className="space-y-1">
                {navigation.filter(item => item.group === group && (item.key!=='doctorScheduling'||session?.roles.some(role=>role==='Doctor'||role==='Admin')) && (!['archiveView','staffAccounts','leaveRequests','caseReferrals','departments','rooms','beds'].includes(item.key) || session?.roles.includes('Admin'))).map(item => {
                  const Icon = item.icon
                  return <NavLink key={item.key} to={item.path} onClick={() => setMenuOpen(false)} className={({ isActive }) => `flex items-center gap-3 rounded-xl px-4 py-2.5 text-sm font-medium transition ${isActive ? 'bg-blue-50 text-blue-700' : 'text-slate-500 hover:bg-slate-50 hover:text-slate-800'}`}>
                    <Icon size={19} strokeWidth={1.9}/><span className="flex-1">{t(item.key)}</span>
                  </NavLink>
                })}
              </div>
            </div>
          ))}
        </nav>
        <div className="m-3 rounded-2xl bg-slate-50 p-4 text-xs text-slate-500"><div className="mb-1 flex items-center gap-2 font-semibold text-slate-700"><ShieldCheck size={16}/>{t('staff')}</div>{t('version')}</div>
      </aside>

      <div className={`min-w-0 ${rtl ? 'lg:mr-64' : 'lg:ml-64'}`}>
        <header className="sticky top-0 z-20 flex h-20 items-center justify-between gap-3 border-b border-slate-100 bg-white/95 px-5 backdrop-blur md:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <button className="rounded-lg p-2 text-slate-600 hover:bg-slate-50 lg:hidden" onClick={() => setMenuOpen(true)} aria-label={t('menu')}><Menu size={22}/></button>
            <div><p className="text-xs text-slate-400">{t('staff')}</p><p className="truncate font-bold text-slate-800">{active ? t(active.key) : t('dashboard')}</p></div>
          </div>
          <div className="flex items-center gap-2 md:gap-4">
            <span className="hidden md:inline-flex"><StatusPill /></span>
            <button type="button" onClick={()=>setTheme(v=>v==='light'?'dark':'light')}
              aria-label={theme==='light'?t('darkMode'):t('lightMode')} title={theme==='light'?t('darkMode'):t('lightMode')}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-600">
              {theme==='light'?<Moon size={18}/>:<Sun size={18}/>}<span className="hidden sm:inline">{t(theme==='light'?'darkMode':'lightMode')}</span>
            </button>
            <button onClick={switchLanguage} className="rounded-xl border border-slate-200 px-3 py-2 text-sm font-bold text-slate-600 transition hover:bg-slate-50" aria-label={t('language')}>{rtl ? 'EN' : 'العربية'}</button>
            <span className="hidden h-6 w-px bg-slate-200 sm:block" />
            <NotificationCenter/>
            <div className="hidden text-end md:block"><div className="text-xs font-semibold">{session?.fullName}</div><div className="text-[11px] text-slate-400">{session?.roles.join(", ")}</div></div><button onClick={logout} title={t("signOut")} aria-label={t("signOut")} className="rounded-xl bg-slate-100 px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-200">{t("signOut")}</button>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1480px] px-5 py-7 md:px-8 md:py-9">
          <div className="mb-7 flex flex-wrap items-start justify-between gap-4">
            <div><div className="mb-2 text-xs font-semibold uppercase tracking-widest text-blue-600">{t('workspace')}</div><h1 className="text-2xl font-extrabold tracking-tight text-slate-800 md:text-3xl">{pathname === '/' ? t('overview') : t(active?.key || 'dashboard')}</h1><p className="mt-2 max-w-2xl text-sm text-slate-500">{t('description')}</p></div>
            <div className="hidden items-center gap-2 rounded-xl border border-slate-100 bg-white px-4 py-2 text-sm text-slate-400 shadow-sm md:flex"><Search size={16}/><span>{t('setupOnly')}</span></div>
          </div>
          <Routes>
            <Route path="/" element={<Dashboard />} />
            <Route path="/patients" element={<PatientsPage />} />
            <Route path="/active" element={<Navigate to="/patients" replace />} />
            <Route path="/archive" element={<UnifiedArchivePage />} />
            <Route path="/staff" element={<StaffAccountsPage />} />
            <Route path="/profile" element={<MyProfilePage />} />
            <Route path="/leave" element={<LeaveAdminPage />} />
            <Route path="/scheduling" element={<DoctorSchedulingPage />} />
            <Route path="/referrals" element={<CaseAssignmentPage />} />
            <Route path="/departments" element={<DepartmentsPage />} />
            <Route path="/doctors" element={<CliniciansPage kind="doctors" />} />
            <Route path="/nurses" element={<CliniciansPage kind="nurses" />} />
            <Route path="/rooms" element={<FacilitiesPage kind="rooms" />} />
            <Route path="/beds" element={<FacilitiesPage kind="beds" />} />
            <Route path="/emergency" element={<EmergencyPage/>} />
            <Route path="/admissions" element={<AdmissionsPage key="active"/>} />
            <Route path="/discharges" element={<AdmissionsPage key="discharged" discharged/>} />
            {navigation.filter(item => item.path !== '/' && item.path !== '/patients' && item.path !== '/archive' && item.path !== '/staff' && item.path !== '/profile' && item.path !== '/leave' && item.path !== '/scheduling' && item.path !== '/referrals' && item.path !== '/departments' && item.path !== '/doctors' && item.path !== '/nurses' && item.path !== '/rooms' && item.path !== '/beds' && item.path !== '/emergency' && item.path !== '/admissions' && item.path !== '/discharges').map(item => <Route key={item.key} path={item.path} element={<Placeholder item={item} />} />)}
            <Route path="*" element={<Dashboard />} />
          </Routes>
        </main>
      </div>
    </div>
  )
}

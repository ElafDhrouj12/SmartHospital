import { useEffect, useState, type FormEvent } from 'react'
import { Activity, Eye, EyeOff, Hospital, LockKeyhole, Mail, ShieldCheck, Sun, Moon, Stethoscope, HeartPulse } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { useAuth } from '../../app/AuthStore'

export default function LoginPage() {
  const { t, i18n } = useTranslation()
  const { login, quickLogin } = useAuth()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [theme,setTheme]=useState<'light'|'dark'>(()=>localStorage.getItem('smarthospital_theme')==='dark'?'dark':'light')
  useEffect(()=>{document.documentElement.dataset.theme=theme;localStorage.setItem('smarthospital_theme',theme)},[theme])
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')

  const rtl = i18n.language === 'ar'
  useEffect(() => {
    document.documentElement.lang = rtl ? 'ar' : 'en'
    document.documentElement.dir = rtl ? 'rtl' : 'ltr'
    localStorage.setItem('hospital_language', rtl ? 'ar' : 'en')
  }, [rtl])

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setPending(true)
    setError('')
    try {
      await login(email.trim(), password)
    } catch {
      setError(t('loginFailed'))
    } finally {
      setPending(false)
    }
  }

  async function enterTestAccount(role: 'Admin'|'Doctor'|'Nurse') {
    setPending(true); setError('')
    try { await quickLogin(role) }
    catch { setError(rtl?'تعذر تسجيل الدخول التجريبي. تحقق من تشغيل الخادم وحساب الاختبار.':'Test login failed. Check the development server and test account, or use normal sign in.') }
    finally { setPending(false) }
  }

  return <div className="flex min-h-screen items-center justify-center bg-[#f4f8fc] px-5 py-8">
    <div className="fixed end-6 top-6 flex gap-2">
      <button type="button" aria-label={theme==='light'?t('darkMode'):t('lightMode')}
        onClick={()=>setTheme(v=>v==='light'?'dark':'light')}
        className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 font-semibold text-slate-700 shadow-sm">
        {theme==='light'?<Moon size={18}/>:<Sun size={18}/>}
      </button>
      <button className="rounded-xl border border-slate-200 bg-white px-4 py-2 font-semibold text-slate-700 shadow-sm"
        onClick={() => void i18n.changeLanguage(rtl ? 'en' : 'ar')}>{rtl ? 'EN' : 'العربية'}</button>
    </div>
    <div className="w-full max-w-[440px] overflow-hidden rounded-3xl border border-slate-100 bg-white p-8 shadow-xl shadow-blue-100/50 md:p-10">
      <div className="mb-7 inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-600 text-white shadow-lg shadow-blue-100">
        <Hospital size={29}/>
      </div>
      <div className="mb-2 text-xs font-bold uppercase tracking-widest text-blue-600">{t('appName')}</div>
      <h1 className="mb-2 text-3xl font-extrabold tracking-tight text-slate-800">{t('signIn')}</h1>
      <p className="mb-8 text-sm text-slate-500">{t('signInIntro')}</p>

      <form onSubmit={(event) => void submit(event)} className="space-y-5">
        <label className="block space-y-2">
          <span className="block text-sm font-semibold text-slate-700">{t('email')}</span>
          <span className="flex items-center gap-3 rounded-xl border border-slate-200 px-4 focus-within:border-blue-500">
            <Mail size={18} className="text-slate-400"/>
            <input className="h-12 min-w-0 flex-1 outline-none placeholder:text-slate-400" type="email" autoComplete="username" required
              value={email} onChange={e => setEmail(e.target.value)} placeholder="name@hospital.local" />
          </span>
        </label>
        <label className="block space-y-2">
          <span className="block text-sm font-semibold text-slate-700">{t('password')}</span>
          <span className="flex items-center gap-3 rounded-xl border border-slate-200 px-4 focus-within:border-blue-500">
            <LockKeyhole size={18} className="text-slate-400"/>
            <input className="h-12 min-w-0 flex-1 outline-none" type={showPassword ? "text" : "password"} autoComplete="current-password" required
              value={password} onChange={e => setPassword(e.target.value)} />
            <button type="button" aria-label={showPassword ? "Hide password" : "Show password"}
              aria-pressed={showPassword} title={showPassword ? "Hide password" : "Show password"}
              onClick={() => setShowPassword(value => !value)} className="p-2 text-slate-500 hover:text-blue-700">
              {showPassword ? <EyeOff size={20}/> : <Eye size={20}/>}
            </button>
          </span>
        </label>
        {error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}
        <button disabled={pending} type="submit" className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-blue-600 font-semibold text-white transition hover:bg-blue-700 disabled:opacity-60">
          {pending ? t('signingIn') : t('signInButton')}
        </button>
      </form>
      {import.meta.env.DEV && <section className="mt-6 space-y-3 rounded-2xl border border-dashed border-blue-200 bg-blue-50/50 p-4" aria-label="Development quick login">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-bold text-slate-700">{rtl?'دخول سريع للاختبار':'Quick test login'}</h2>
          <span className="rounded-full bg-amber-100 px-2 py-1 text-xs font-semibold text-amber-800">{rtl?'للتطوير فقط':'Dev only'}</span>
        </div>
        <p className="text-xs text-slate-500">{rtl?'اختر حساباً تجريبياً لتسجيل الدخول مباشرة.':'Choose a test account to sign in without typing credentials.'}</p>
        <div className="grid grid-cols-3 gap-2">
          {([{role:'Admin',label:'Admin',ar:'مسؤول',Icon:ShieldCheck},{role:'Doctor',label:'Doctor',ar:'طبيب',Icon:Stethoscope},{role:'Nurse',label:'Nurse',ar:'ممرض',Icon:HeartPulse}] as const).map(({role,label,ar,Icon})=><button key={role} type="button" disabled={pending} onClick={()=>void enterTestAccount(role)} className="flex flex-col items-center gap-2 rounded-xl border border-blue-200 bg-white px-2 py-3 text-sm font-semibold text-blue-700 hover:bg-blue-100 disabled:opacity-50"><Icon size={22}/>{rtl?ar:label}</button>)}
        </div>
      </section>}
      <div className="mt-8 flex items-start gap-3 rounded-2xl bg-slate-50 p-4 text-sm text-slate-500">
        <ShieldCheck size={20} className="shrink-0 text-emerald-600"/>
        <span>{t('staffOnly')}</span>
      </div>
      <div className="mt-5 flex items-center justify-center gap-2 text-xs text-slate-400"><Activity size={15}/>{t('version')}</div>
    </div>
  </div>
}

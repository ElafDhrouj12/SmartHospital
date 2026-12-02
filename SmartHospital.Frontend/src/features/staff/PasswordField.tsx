import { useState } from 'react'
import { Eye, EyeOff } from 'lucide-react'

type Props = {
  value: string
  onChange: (value: string) => void
  label: string
  autoComplete?: string
  inputClass?: string
  minLength?: number
}
export default function PasswordField({
  value, onChange, label, autoComplete = 'new-password',
  inputClass = 'w-full rounded-xl border px-4 py-3 text-sm',
  minLength = 12
}: Props) {
  const [visible, setVisible] = useState(false)
  return <label className="block text-sm font-semibold">
    {label}
    <span className="relative mt-2 block">
      <input aria-label={label} type={visible ? 'text' : 'password'} required
        minLength={minLength} autoComplete={autoComplete}
        value={value} onChange={event => onChange(event.target.value)}
        className={`${inputClass} pe-12`}/>
      <button type="button" aria-label={visible ? 'Hide password' : 'Show password'}
        aria-pressed={visible} title={visible ? 'Hide password' : 'Show password'}
        onClick={() => setVisible(previous => !previous)}
        className="absolute end-1 top-1/2 -translate-y-1/2 rounded-lg p-2 text-slate-500 hover:bg-slate-100">
        {visible ? <EyeOff size={19}/> : <Eye size={19}/>}
      </button>
    </span>
  </label>
}

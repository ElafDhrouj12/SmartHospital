import { LayoutGrid, List } from 'lucide-react'
import { useTranslation } from 'react-i18next'

import type { RecordView } from './demoRecords'

export function DemoBadge() {
  const { t } = useTranslation()
  return <span title={t('demoExplanation')} className="inline-flex shrink-0 items-center rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-700">
    {t('demoBadge')}
  </span>
}

export default function RecordViewToggle({ value, onChange }: {
  value: RecordView
  onChange: (view: RecordView) => void
}) {
  const { t } = useTranslation()
  return <div role="group" aria-label={t('recordDisplay')} className="inline-flex shrink-0 rounded-xl border border-slate-200 bg-slate-50 p-1">
    <button type="button" aria-label={t('tableView')} aria-pressed={value === 'table'}
      onClick={() => onChange('table')}
      className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition ${value === 'table' ? 'bg-white text-blue-700 shadow-sm' : 'text-slate-500 hover:bg-white'}`}>
      <List size={16}/>{t('tableView')}
    </button>
    <button type="button" aria-label={t('cardView')} aria-pressed={value === 'cards'}
      onClick={() => onChange('cards')}
      className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition ${value === 'cards' ? 'bg-white text-blue-700 shadow-sm' : 'text-slate-500 hover:bg-white'}`}>
      <LayoutGrid size={16}/>{t('cardView')}
    </button>
  </div>
}

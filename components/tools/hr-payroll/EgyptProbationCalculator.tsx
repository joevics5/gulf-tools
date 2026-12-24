'use client'

import { useState } from 'react'
import { useLocale, useTranslations } from 'next-intl'

type Props = { locale: string }

// Egypt Labour Law (Law 14 of 2025), Art. 90: probation may not exceed three months and may be used only once with the
// same employer (English translation of the law; Wuzzuf and NPI Egypt summaries agree). The last day counts the start date as day one.
export const PROBATION_MONTHS = 3

export function addMonthsUTC(iso: string, months: number): Date {
  const [y, m, d] = iso.split('-').map(Number)
  const target = new Date(Date.UTC(y, m - 1 + months, 1))
  const last = new Date(Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0)).getUTCDate()
  target.setUTCDate(Math.min(d, last))
  return target
}

export function probationLastDay(startIso: string, months: number = PROBATION_MONTHS): Date {
  const end = addMonthsUTC(startIso, Math.min(PROBATION_MONTHS, Math.max(1, months)))
  end.setUTCDate(end.getUTCDate() - 1)
  return end
}

export default function EgyptProbationCalculator(_props: Props) {
  const t = useTranslations('tool')
  const locale = useLocale()
  const [start, setStart] = useState('')
  const [len, setLen] = useState('3')
  const [result, setResult] = useState<{ end: Date; months: number } | null>(null)

  const fmtDate = (d: Date) => new Intl.DateTimeFormat(`${locale}-EG-u-nu-latn`, { dateStyle: 'long', timeZone: 'UTC' }).format(d)
  const field =
    'w-full px-4 py-3 border border-gray-200 rounded-xl text-gray-900 bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-transparent transition'

  return (
    <div className="space-y-6">
      <div>
        <label className="block text-sm font-semibold text-gray-700 mb-1.5">{t('labels.start')}</label>
        <input type="date" value={start} onChange={e => setStart(e.target.value)} className={field} />
      </div>

      <div>
        <label className="block text-sm font-semibold text-gray-700 mb-1.5">{t('labels.length')}</label>
        <select value={len} onChange={e => setLen(e.target.value)} className={field}>
          {[1, 2, 3].map(n => <option key={n} value={n}>{t('labels.monthsN', { n })}</option>)}
        </select>
        <p className="text-xs text-gray-500 mt-1">{t('labels.lengthHint')}</p>
      </div>

      <div className="flex gap-3">
        <button onClick={() => { if (start) { const m = parseInt(len, 10) || PROBATION_MONTHS; setResult({ end: probationLastDay(start, m), months: Math.min(PROBATION_MONTHS, m) }) } }} className="flex-1 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold py-3 px-6 rounded-xl transition-colors">{t('labels.calculate')}</button>
        <button onClick={() => { setStart(''); setLen('3'); setResult(null) }} className="px-6 py-3 border border-gray-200 text-gray-600 hover:bg-gray-50 font-semibold rounded-xl transition-colors">{t('labels.reset')}</button>
      </div>

      {result && (
        <div className="bg-gray-50 rounded-2xl p-6 space-y-4 border border-gray-100">
          <h3 className="font-bold text-gray-900">{t('labels.results')}</h3>
          <div className="bg-emerald-600 rounded-xl p-4 text-white">
            <div className="text-sm opacity-80 mb-1">{t('labels.lastDay')}</div>
            <div className="text-3xl font-black">{fmtDate(result.end)}</div>
          </div>
          <div className="flex items-center justify-between gap-4">
            <span className="text-sm text-gray-600">{t('labels.maxLength')}</span>
            <span className="text-sm font-semibold text-gray-900">{t('labels.months')}</span>
          </div>
          <div className="flex items-center justify-between gap-4">
            <span className="text-sm text-gray-600">{t('labels.length')}</span>
            <span className="text-sm font-semibold text-gray-900">{t('labels.monthsN', { n: result.months })}</span>
          </div>
          <p className="text-xs text-gray-500">{t('notes.rules')}</p>
          <p className="text-xs text-gray-500">{t('notes.disclaimer')}</p>
        </div>
      )}
    </div>
  )
}

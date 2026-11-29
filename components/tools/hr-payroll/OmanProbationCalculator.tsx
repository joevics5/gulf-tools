'use client'

import { useState } from 'react'
import { useLocale, useTranslations } from 'next-intl'

type Props = { locale: string }

// Oman Labour Law (Royal Decree 53/2023), Art. 37: probation of at most 3 months for monthly-paid workers and 2 months
// for others, once per employer; either side may end it with 7 days' notice.
// The last day here counts the start date as day one (assumption).
export const PROBATION_MONTHS_MONTHLY = 3
export const PROBATION_MONTHS_OTHER = 2
export const PROBATION_NOTICE_DAYS = 7

export function addMonthsUTC(iso: string, months: number): Date {
  const [y, m, d] = iso.split('-').map(Number)
  const target = new Date(Date.UTC(y, m - 1 + months, 1))
  const last = new Date(Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0)).getUTCDate()
  target.setUTCDate(Math.min(d, last))
  return target
}

export function probationLastDay(startIso: string, monthlyPaid: boolean): Date {
  const end = addMonthsUTC(startIso, monthlyPaid ? PROBATION_MONTHS_MONTHLY : PROBATION_MONTHS_OTHER)
  end.setUTCDate(end.getUTCDate() - 1)
  return end
}

export default function OmanProbationCalculator(_props: Props) {
  const t = useTranslations('tool')
  const locale = useLocale()
  const [start, setStart] = useState('')
  const [monthly, setMonthly] = useState(true)
  const [result, setResult] = useState<{ last: Date; months: number } | null>(null)

  const fmtDate = (d: Date) => new Intl.DateTimeFormat(`${locale}-OM-u-nu-latn`, { dateStyle: 'long', timeZone: 'UTC' }).format(d)
  const field =
    'w-full px-4 py-3 border border-gray-200 rounded-xl text-gray-900 bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-transparent transition'
  const label = 'block text-sm font-semibold text-gray-700 mb-1.5'

  function calculate() {
    if (!start) return
    setResult({ last: probationLastDay(start, monthly), months: monthly ? PROBATION_MONTHS_MONTHLY : PROBATION_MONTHS_OTHER })
  }

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className={label}>{t('labels.start')}</label>
          <input type="date" value={start} onChange={e => setStart(e.target.value)} className={field} />
        </div>
        <div>
          <label className={label}>{t('labels.payType')}</label>
          <select value={monthly ? 'monthly' : 'other'} onChange={e => setMonthly(e.target.value === 'monthly')} className={field}>
            <option value="monthly">{t('payTypes.monthly')}</option>
            <option value="other">{t('payTypes.other')}</option>
          </select>
        </div>
      </div>

      <div className="flex gap-3">
        <button onClick={calculate} className="flex-1 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold py-3 px-6 rounded-xl transition-colors">{t('labels.calculate')}</button>
        <button onClick={() => { setStart(''); setMonthly(true); setResult(null) }} className="px-6 py-3 border border-gray-200 text-gray-600 hover:bg-gray-50 font-semibold rounded-xl transition-colors">{t('labels.reset')}</button>
      </div>

      {result && (
        <div className="bg-gray-50 rounded-2xl p-6 space-y-4 border border-gray-100">
          <h3 className="font-bold text-gray-900">{t('labels.results')}</h3>
          <div className="bg-emerald-600 rounded-xl p-4 text-white">
            <div className="text-sm opacity-80 mb-1">{t('labels.lastDay')}</div>
            <div className="text-3xl font-black">{fmtDate(result.last)}</div>
          </div>
          <div className="space-y-3">
            <Row label={t('labels.maxLength')} value={t('labels.months', { n: String(result.months) })} />
            <Row label={t('labels.endNotice')} value={`${PROBATION_NOTICE_DAYS} ${t('labels.daysUnit')}`} />
          </div>
          <p className="text-xs text-gray-500">{t('notes.rules')}</p>
          <p className="text-xs text-gray-500">{t('notes.disclaimer')}</p>
        </div>
      )}
    </div>
  )
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-4">
      <span className="text-sm text-gray-600">{label}</span>
      <span className="text-sm font-semibold text-gray-900">{value}</span>
    </div>
  )
}

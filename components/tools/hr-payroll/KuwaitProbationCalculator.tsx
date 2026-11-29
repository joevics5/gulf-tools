'use client'

import { useState } from 'react'
import { useLocale, useTranslations } from 'next-intl'

type Props = { locale: string }

// Kuwait Labour Law (Law 6 of 2010, private sector): probation of at most 100 working days (RemotePeople, Asanify,
// DLA Piper and the law's explanatory memorandum agree on the cap). The sources do not define how days are counted, so
// this tool counts working days by skipping the worker's weekly rest days only and counts the start date as day one.
// Public holidays and leave are not excluded (assumption stated on the page).
export const PROBATION_WORKING_DAYS = 100
export type RestDays = 'fri' | 'friSat'

export function probationEnd(startIso: string, rest: RestDays, workingDays = PROBATION_WORKING_DAYS): { last: Date; calendarDays: number } {
  const [y, m, d] = startIso.split('-').map(Number)
  const day = new Date(Date.UTC(y, m - 1, d))
  const isRest = (dt: Date) => {
    const w = dt.getUTCDay() // 0 Sun ... 5 Fri 6 Sat
    return rest === 'fri' ? w === 5 : w === 5 || w === 6
  }
  let counted = 0
  let calendarDays = 0
  while (true) {
    calendarDays++
    if (!isRest(day)) counted++
    if (counted === workingDays) break
    day.setUTCDate(day.getUTCDate() + 1)
  }
  return { last: day, calendarDays }
}

export default function KuwaitProbationCalculator(_props: Props) {
  const t = useTranslations('tool')
  const locale = useLocale()
  const [start, setStart] = useState('')
  const [rest, setRest] = useState<RestDays>('fri')
  const [result, setResult] = useState<{ last: Date; calendarDays: number } | null>(null)

  const fmtDate = (d: Date) => new Intl.DateTimeFormat(`${locale}-KW-u-nu-latn`, { dateStyle: 'long', timeZone: 'UTC' }).format(d)
  const field =
    'w-full px-4 py-3 border border-gray-200 rounded-xl text-gray-900 bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-transparent transition'
  const label = 'block text-sm font-semibold text-gray-700 mb-1.5'

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className={label}>{t('labels.start')}</label>
          <input type="date" value={start} onChange={e => setStart(e.target.value)} className={field} />
        </div>
        <div>
          <label className={label}>{t('labels.rest')}</label>
          <select value={rest} onChange={e => setRest(e.target.value as RestDays)} className={field}>
            <option value="fri">{t('rest.fri')}</option>
            <option value="friSat">{t('rest.friSat')}</option>
          </select>
        </div>
      </div>

      <div className="flex gap-3">
        <button onClick={() => { if (start) setResult(probationEnd(start, rest)) }} className="flex-1 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold py-3 px-6 rounded-xl transition-colors">{t('labels.calculate')}</button>
        <button onClick={() => { setStart(''); setRest('fri'); setResult(null) }} className="px-6 py-3 border border-gray-200 text-gray-600 hover:bg-gray-50 font-semibold rounded-xl transition-colors">{t('labels.reset')}</button>
      </div>

      {result && (
        <div className="bg-gray-50 rounded-2xl p-6 space-y-4 border border-gray-100">
          <h3 className="font-bold text-gray-900">{t('labels.results')}</h3>
          <div className="bg-emerald-600 rounded-xl p-4 text-white">
            <div className="text-sm opacity-80 mb-1">{t('labels.lastDay')}</div>
            <div className="text-3xl font-black">{fmtDate(result.last)}</div>
          </div>
          <div className="space-y-3">
            <Row label={t('labels.maxLength')} value={`${PROBATION_WORKING_DAYS} ${t('labels.workingDays')}`} />
            <Row label={t('labels.calendarDays')} value={`${result.calendarDays} ${t('labels.daysUnit')}`} />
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

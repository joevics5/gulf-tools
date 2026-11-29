'use client'

import { useState } from 'react'
import { useTranslations } from 'next-intl'

type Props = { locale: string }

// Oman Personal Income Tax Law (Royal Decree 56/2025), published 30 June 2025, in force from 1 January 2028:
// 5% on income above a fixed OMR 42,000 a year, after exemptions, costs and losses. Residents (over 183 days in a tax year)
// are taxed on worldwide income. Executive regulations (details of exemptions and limits) were still pending when this was
// written, so exemptions are entered by the user rather than guessed.
// Sources: PwC, KPMG, EY and Deloitte summaries of the law.
export const PIT = { rate: 0.05, threshold: 42000, startYear: 2028 } as const

export type OmanTaxResult = { gross: number; afterThreshold: number; taxable: number; tax: number; monthlyTax: number; effective: number }

export function calcOmanIncomeTax(annualGross: number, annualExemptions: number): OmanTaxResult {
  const afterThreshold = Math.max(0, annualGross - PIT.threshold)
  const taxable = Math.max(0, afterThreshold - Math.max(0, annualExemptions))
  const tax = taxable * PIT.rate
  return { gross: annualGross, afterThreshold, taxable, tax, monthlyTax: tax / 12, effective: annualGross > 0 ? tax / annualGross : 0 }
}

const omr = (n: number) => `OMR ${n.toLocaleString('en-US', { minimumFractionDigits: 3, maximumFractionDigits: 3 })}`

export default function OmanIncomeTaxCalculator(_props: Props) {
  const t = useTranslations('tool')
  const [amount, setAmount] = useState('')
  const [period, setPeriod] = useState<'annual' | 'monthly'>('annual')
  const [exempt, setExempt] = useState('')
  const [result, setResult] = useState<OmanTaxResult | null>(null)

  function calculate() {
    const a = parseFloat(amount)
    if (!(a > 0)) return
    const annual = period === 'monthly' ? a * 12 : a
    setResult(calcOmanIncomeTax(annual, parseFloat(exempt) || 0))
  }
  function reset() { setAmount(''); setExempt(''); setPeriod('annual'); setResult(null) }

  const field =
    'w-full px-4 py-3 border border-gray-200 rounded-xl text-gray-900 bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-transparent transition'
  const label = 'block text-sm font-semibold text-gray-700 mb-1.5'

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className={label}>{t('labels.period')}</label>
          <select value={period} onChange={e => setPeriod(e.target.value as 'annual' | 'monthly')} className={field}>
            <option value="annual">{t('periods.annual')}</option>
            <option value="monthly">{t('periods.monthly')}</option>
          </select>
        </div>
        <div>
          <label className={label}>{t('labels.income')}</label>
          <input type="number" min="0" step="0.001" inputMode="decimal" value={amount} onChange={e => setAmount(e.target.value)} placeholder={t('labels.enterAmount')} className={field} />
          <p className="text-xs text-gray-500 mt-1">{t('labels.incomeHint')}</p>
        </div>
        <div className="sm:col-span-2">
          <label className={label}>{t('labels.exemptions')}</label>
          <input type="number" min="0" step="0.001" inputMode="decimal" value={exempt} onChange={e => setExempt(e.target.value)} placeholder="0" className={field} />
          <p className="text-xs text-gray-500 mt-1">{t('labels.exemptionsHint')}</p>
        </div>
      </div>

      <div className="flex gap-3">
        <button onClick={calculate} className="flex-1 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold py-3 px-6 rounded-xl transition-colors">{t('labels.calculate')}</button>
        <button onClick={reset} className="px-6 py-3 border border-gray-200 text-gray-600 hover:bg-gray-50 font-semibold rounded-xl transition-colors">{t('labels.reset')}</button>
      </div>

      {result && (
        <div className="bg-gray-50 rounded-2xl p-6 space-y-4 border border-gray-100">
          <h3 className="font-bold text-gray-900">{t('labels.results')}</h3>
          <div className="bg-emerald-600 rounded-xl p-4 text-white">
            <div className="text-sm opacity-80 mb-1">{t('labels.annualTax')}</div>
            <div className="text-3xl font-black">{omr(result.tax)}</div>
          </div>
          {result.afterThreshold === 0 && <p className="text-sm text-emerald-700">{t('notes.belowThreshold', { threshold: PIT.threshold.toLocaleString('en-US') })}</p>}
          <div className="space-y-3">
            <Row label={t('labels.gross')} value={omr(result.gross)} />
            <Row label={t('labels.afterThreshold', { threshold: PIT.threshold.toLocaleString('en-US') })} value={omr(result.afterThreshold)} />
            <Row label={t('labels.taxable')} value={omr(result.taxable)} />
            <Row label={t('labels.monthlyTax')} value={omr(result.monthlyTax)} />
            <Row label={t('labels.effective')} value={`${(result.effective * 100).toFixed(2)}%`} />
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

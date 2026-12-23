'use client'

import { useMemo, useState } from 'react'
import { useTranslations } from 'next-intl'

type Props = { locale: string }

// ─── Rules ────────────────────────────────────────────────────────────────────
// Labour Law 36/2012 art. 116: leaving indemnity of half a month's wage per year for the first three years
// and one month's wage per later year; part years pro rata. No minimum service and no reduction for resignation.
// Since 1 March 2024 (Council of Ministers Resolution 109/2023) the employer pays the SIO 4.2% of wage for
// the first three years of service and 8.4% after; service before that date stays with the employer (art. 116).
// Art. 111(b): dismissal without a lawful reason on an indefinite contract after 3 months = 2 days' wage per
// month of service, minimum 1 month, maximum 12 months. This is on top of the indemnity.
const CUTOFF = new Date(Date.UTC(2024, 2, 1))
const TIER_MONTHS = 36
const LOW = 0.5 / 12
const HIGH = 1 / 12

type Nationality = 'expat' | 'bahraini'
type Reason = 'resignation' | 'end' | 'dismissed' | 'unjust'

function monthsBetween(from: Date, to: Date): number {
  const y = to.getUTCFullYear() - from.getUTCFullYear()
  const m = to.getUTCMonth() - from.getUTCMonth()
  const d = to.getUTCDate() - from.getUTCDate()
  return Math.max(0, y * 12 + m + d / 30)
}

// Months of wage accrued after m months of total service
const accrued = (m: number) => LOW * Math.min(m, TIER_MONTHS) + HIGH * Math.max(m - TIER_MONTHS, 0)

interface Inputs {
  nationality: Nationality
  reason: Reason
  start: string
  end: string
  wage: number
  otherAllowances: number
  countOther: boolean
}

function calculate(i: Inputs) {
  const s = new Date(i.start + 'T00:00:00Z')
  const e = new Date(i.end + 'T00:00:00Z')
  if (isNaN(s.getTime()) || isNaN(e.getTime()) || e <= s) return null
  const months = monthsBetween(s, e)
  const wage = i.wage + (i.countOther ? i.otherAllowances : 0)
  const preEnd = e < CUTOFF ? e : CUTOFF
  const preMonths = s < CUTOFF ? monthsBetween(s, preEnd) : 0
  const employerMonthsOfWage = accrued(preMonths)
  const sioMonthsOfWage = accrued(months) - employerMonthsOfWage
  const employer = employerMonthsOfWage * wage
  const sio = sioMonthsOfWage * (i.wage)
  const total = employer + sio
  const unjustEligible = i.reason === 'unjust' && months > 3
  const unjust = unjustEligible ? Math.min(12, Math.max(1, (2 * months) / 30)) * (i.wage + i.otherAllowances) : 0
  return { months, years: months / 12, preMonths, postMonths: months - preMonths, employer, sio, total, monthsOfWage: accrued(months), unjust, unjustEligible, past3: months > TIER_MONTHS }
}

// ─── UI helpers ───────────────────────────────────────────────────────────────

const card: React.CSSProperties = {
  background: 'var(--color-background-primary)',
  border: '0.5px solid var(--color-border-tertiary)',
  borderRadius: 'var(--border-radius-lg)',
  padding: '16px 20px',
}

function Field({ label, value, onChange, prefix, hint }: {
  label: string; value: string; onChange: (v: string) => void; prefix: string; hint?: string
}) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
      <label style={{ fontSize: 13, fontWeight: 500, color: 'var(--color-text-secondary)' }}>{label}</label>
      <div style={{ display: 'flex', alignItems: 'center', border: '0.5px solid var(--color-border-secondary)', borderRadius: 'var(--border-radius-md)', overflow: 'hidden', background: 'var(--color-background-primary)' }}>
        <span style={{ padding: '0 10px', fontSize: 12, fontWeight: 500, color: 'var(--color-text-tertiary)', borderInlineEnd: '0.5px solid var(--color-border-tertiary)', whiteSpace: 'nowrap' }}>{prefix}</span>
        <input
          type="number" inputMode="decimal" min="0" value={value} placeholder="0"
          onChange={e => onChange(e.target.value)}
          style={{ flex: 1, minWidth: 0, border: 'none', outline: 'none', padding: '9px 12px', fontSize: 14, background: 'transparent', color: 'var(--color-text-primary)' }}
        />
      </div>
      {hint && <span style={{ fontSize: 11, color: 'var(--color-text-tertiary)' }}>{hint}</span>}
    </div>
  )
}

function YesNo({ label, checked, onChange, yes, no, hint }: {
  label: string; checked: boolean; onChange: (v: boolean) => void; yes: string; no: string; hint?: string
}) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
      <span style={{ fontSize: 13, fontWeight: 500, color: 'var(--color-text-secondary)' }}>{label}</span>
      <div style={{ display: 'flex', gap: 6 }}>
        {[{ v: true, text: yes }, { v: false, text: no }].map(o => {
          const active = checked === o.v
          return (
            <button key={String(o.v)} type="button" onClick={() => onChange(o.v)} aria-pressed={active} style={{
              padding: '7px 16px', fontSize: 13, border: '0.5px solid var(--color-border-secondary)',
              borderRadius: 'var(--border-radius-md)', cursor: 'pointer',
              background: active ? 'var(--color-background-primary)' : 'transparent',
              color: active ? 'var(--color-text-primary)' : 'var(--color-text-secondary)',
              fontWeight: active ? 500 : 400, boxShadow: active ? '0 1px 3px rgba(0,0,0,0.08)' : 'none',
            }}>{o.text}</button>
          )
        })}
      </div>
      {hint && <span style={{ fontSize: 11, color: 'var(--color-text-tertiary)' }}>{hint}</span>}
    </div>
  )
}

function Stat({ label, value, sub, accent }: { label: string; value: string; sub?: string; accent?: boolean }) {
  const c = accent ? 'var(--color-text-success)' : 'var(--color-text-primary)'
  const l = accent ? 'var(--color-text-success)' : 'var(--color-text-secondary)'
  return (
    <div style={{ background: accent ? 'var(--color-background-success)' : 'var(--color-background-secondary)', borderRadius: 'var(--border-radius-md)', padding: '14px 16px', display: 'flex', flexDirection: 'column', gap: 4 }}>
      <span style={{ fontSize: 12, color: l }}>{label}</span>
      <span style={{ fontSize: 18, fontWeight: 500, color: c }}>{value}</span>
      {sub && <span style={{ fontSize: 11, color: l }}>{sub}</span>}
    </div>
  )
}

function Row({ label, value, color, bold, indent }: { label: string; value: string; color?: string; bold?: boolean; indent?: boolean }) {
  return (
    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 12, padding: '6px 0', borderBottom: '0.5px solid var(--color-border-tertiary)' }}>
      <span style={{ fontSize: 13, color: 'var(--color-text-secondary)', paddingInlineStart: indent ? 12 : 0 }}>{label}</span>
      <span style={{ fontSize: 13, fontWeight: bold ? 500 : 400, color: color ?? 'var(--color-text-primary)', whiteSpace: 'nowrap' }} dir="ltr">{value}</span>
    </div>
  )
}

function Alert({ variant, children }: { variant: 'info' | 'warning' | 'danger' | 'success'; children: React.ReactNode }) {
  return (
    <div role="status" style={{
      background: `var(--color-background-${variant})`, border: `0.5px solid var(--color-border-${variant})`,
      borderRadius: 'var(--border-radius-md)', padding: '10px 14px', fontSize: 13, color: `var(--color-text-${variant})`,
    }}>{children}</div>
  )
}

function Label({ children }: { children: React.ReactNode }) {
  return <p style={{ fontSize: 12, fontWeight: 500, color: 'var(--color-text-tertiary)', margin: '14px 0 4px' }}>{children}</p>
}

const grid = (min: number): React.CSSProperties => ({ display: 'grid', gridTemplateColumns: `repeat(auto-fit, minmax(${min}px, 1fr))`, gap: 12 })

function Choice<T extends string>({ label, value, onChange, options, hint }: {
  label: string; value: T; onChange: (v: T) => void; options: { v: T; text: string }[]; hint?: string
}) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
      <span style={{ fontSize: 13, fontWeight: 500, color: 'var(--color-text-secondary)' }}>{label}</span>
      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
        {options.map(o => {
          const active = value === o.v
          return (
            <button key={o.v} type="button" onClick={() => onChange(o.v)} aria-pressed={active} style={{
              padding: '7px 14px', fontSize: 13, border: '0.5px solid var(--color-border-secondary)',
              borderRadius: 'var(--border-radius-md)', cursor: 'pointer',
              background: active ? 'var(--color-background-primary)' : 'transparent',
              color: active ? 'var(--color-text-primary)' : 'var(--color-text-secondary)',
              fontWeight: active ? 500 : 400, boxShadow: active ? '0 1px 3px rgba(0,0,0,0.08)' : 'none',
            }}>{o.text}</button>
          )
        })}
      </div>
      {hint && <span style={{ fontSize: 11, color: 'var(--color-text-tertiary)' }}>{hint}</span>}
    </div>
  )
}

// ─── Component ────────────────────────────────────────────────────────────────

export default function BahrainGratuityCalculator(_props: Props) {
  const t = useTranslations('tool')
  const cur = t('currency')
  const bhd = (n: number) => `${cur} ${n.toLocaleString('en-US', { minimumFractionDigits: 3, maximumFractionDigits: 3 })}`

  const [f, setF] = useState({ start: '2021-03-01', end: '2026-03-01', wage: '500', other: '' })
  const [nationality, setNationality] = useState<Nationality>('expat')
  const [reason, setReason] = useState<Reason>('end')
  const [countOther, setCountOther] = useState(false)
  const set = (k: keyof typeof f) => (v: string) => setF(p => ({ ...p, [k]: v }))
  const n = (s: string) => Math.max(0, parseFloat(s) || 0)

  const inputs: Inputs = { nationality, reason, start: f.start, end: f.end, wage: n(f.wage), otherAllowances: n(f.other), countOther }
  const key = JSON.stringify(inputs)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const r = useMemo(() => (inputs.wage > 0 ? calculate(inputs) : null), [key])
  const dateStyle: React.CSSProperties = { border: '0.5px solid var(--color-border-secondary)', borderRadius: 'var(--border-radius-md)', padding: '9px 12px', fontSize: 14, background: 'var(--color-background-primary)', color: 'var(--color-text-primary)', width: '100%', boxSizing: 'border-box' }
  const lab: React.CSSProperties = { fontSize: 13, fontWeight: 500, color: 'var(--color-text-secondary)' }

  return (
    <div style={{ fontFamily: 'var(--font-sans)', display: 'flex', flexDirection: 'column', gap: 20 }}>
      <div style={card}>
        <p style={{ fontSize: 13, fontWeight: 500, color: 'var(--color-text-secondary)', margin: '0 0 14px' }}>{t('sections.details')}</p>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <Choice label={t('labels.nationality')} value={nationality} onChange={setNationality}
            options={[{ v: 'expat', text: t('labels.expat') }, { v: 'bahraini', text: t('labels.bahraini') }]} />
          {nationality === 'bahraini' ? (
            <Alert variant="info">{t('result.bahraini')}</Alert>
          ) : (
            <>
              <div style={grid(170)}>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                  <label style={lab} htmlFor="bh-start">{t('labels.start')}</label>
                  <input id="bh-start" type="date" value={f.start} onChange={e => set('start')(e.target.value)} style={dateStyle} />
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                  <label style={lab} htmlFor="bh-end">{t('labels.end')}</label>
                  <input id="bh-end" type="date" value={f.end} onChange={e => set('end')(e.target.value)} style={dateStyle} />
                </div>
              </div>
              <div style={grid(170)}>
                <Field label={t('labels.wage')} value={f.wage} onChange={set('wage')} prefix={cur} hint={t('labels.wageHint')} />
                <Field label={t('labels.other')} value={f.other} onChange={set('other')} prefix={cur} hint={t('labels.otherHint')} />
              </div>
              {n(f.other) > 0 && (
                <YesNo label={t('labels.countOther')} checked={countOther} onChange={setCountOther} yes={t('labels.yes')} no={t('labels.no')} hint={t('labels.countOtherHint')} />
              )}
              <Choice label={t('labels.reason')} value={reason} onChange={setReason}
                options={[
                  { v: 'end', text: t('labels.reasonEnd') },
                  { v: 'resignation', text: t('labels.reasonResign') },
                  { v: 'dismissed', text: t('labels.reasonDismissed') },
                  { v: 'unjust', text: t('labels.reasonUnjust') },
                ]} hint={t('labels.reasonHint')} />
            </>
          )}
        </div>
      </div>

      {nationality === 'expat' && inputs.wage > 0 && !r && <Alert variant="warning">{t('result.badDates')}</Alert>}

      {nationality === 'expat' && r && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div style={grid(130)}>
            <Stat label={t('result.service')} value={t('result.serviceValue', { years: String(Math.floor(r.months / 12)), months: String(Math.floor(r.months % 12)) })} />
            <Stat label={t('result.monthsOfWage')} value={r.monthsOfWage.toFixed(2)} sub={t('result.monthsOfWageSub')} />
            <Stat label={t('result.total')} value={bhd(r.total)} accent />
          </div>

          <div style={card}>
            <Label>{t('result.split')}</Label>
            <Row label={t('result.employerPart', { months: r.preMonths.toFixed(1) })} value={bhd(r.employer)} />
            <Row label={t('result.sioPart', { months: r.postMonths.toFixed(1) })} value={bhd(r.sio)} />
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, padding: '12px 0 0', marginTop: 8, borderTop: '0.5px solid var(--color-border-secondary)' }}>
              <span style={{ fontSize: 14, fontWeight: 500 }}>{t('result.total')}</span>
              <span style={{ fontSize: 16, fontWeight: 500, color: 'var(--color-text-success)' }} dir="ltr">{bhd(r.total)}</span>
            </div>
            <p style={{ fontSize: 12, color: 'var(--color-text-tertiary)', margin: '8px 0 0' }}>{t('result.splitNote')}</p>
          </div>

          <div style={card}>
            <Label>{t('result.tiers')}</Label>
            <Row label={t('result.tier1')} value={bhd(inputs.wage * 0.5)} />
            <Row label={t('result.tier2')} value={bhd(inputs.wage)} />
            <p style={{ fontSize: 12, color: 'var(--color-text-tertiary)', margin: '8px 0 0' }}>
              {r.past3 ? t('result.past3') : t('result.before3', { months: String(Math.max(0, Math.ceil(TIER_MONTHS - r.months))) })}
            </p>
          </div>

          {reason === 'unjust' && (
            <div style={card}>
              <Label>{t('result.unjustTitle')}</Label>
              {r.unjustEligible ? (
                <>
                  <Row label={t('result.unjustLine')} value={bhd(r.unjust)} bold color="var(--color-text-success)" />
                  <p style={{ fontSize: 12, color: 'var(--color-text-tertiary)', margin: '8px 0 0' }}>{t('result.unjustNote')}</p>
                </>
              ) : (
                <Alert variant="info">{t('result.unjustShort')}</Alert>
              )}
            </div>
          )}

          {reason === 'resignation' && <Alert variant="success">{t('notes.resignation')}</Alert>}
          {reason === 'dismissed' && <Alert variant="info">{t('notes.dismissed')}</Alert>}
          <Alert variant="info">{t('notes.wageBase')}</Alert>
          <p style={{ fontSize: 12, color: 'var(--color-text-tertiary)', margin: 0 }}>{t('notes.claim')}</p>
          <p style={{ fontSize: 12, color: 'var(--color-text-tertiary)', margin: 0 }}>{t('notes.disclaimer')}</p>
        </div>
      )}
    </div>
  )
}

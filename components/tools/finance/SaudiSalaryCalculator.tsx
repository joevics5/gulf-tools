'use client'

import { useMemo, useState } from 'react'
import { useTranslations } from 'next-intl'

type Props = { locale: string }

// ─── Constants ────────────────────────────────────────────────────────────────
// GOSI (Social Insurance Law). Contributory wage = basic + housing, capped at SAR 45,000 a month.
// Saudis already insured before 3 July 2024 (legacy system): employee 9.75% (9% annuities + 0.75% SANED),
// employer 11.75% (9% + 2% occupational hazards + 0.75% SANED).
// Saudis first registered on or after 3 July 2024 (new system): annuities rise 0.5 point a year; 10% from
// 1 July 2026, so employee 10.75% and employer 12.75%. Sources disagree on the July 2026 step: confirm with GOSI.
// Expatriates: 2% occupational hazards, paid by the employer only.
const GOSI_CAP = 45000
const SANED = 0.0075
const HAZARDS = 0.02
const PENSION_LEGACY = 0.09
const PENSION_NEW = 0.10

// Labour Law art. 107: overtime = hourly wage + 50% of the basic hourly wage (150%).
// Monthly-paid staff: hourly rate = basic / 30 / 8.
const OT_RATE = 1.5
const HOURS_MONTH = 240

// Labour Law art. 84-85: half a month per year for the first 5 years, a full month after; resignation
// reduced to 1/3 (2-5 yrs), 2/3 (5-10 yrs), full from 10 yrs. Wage = last actual wage (art. 2).
type Nationality = 'saudi' | 'expat'
type System = 'legacy' | 'new'
type Reason = 'employer' | 'resignation'

interface Inputs {
  nationality: Nationality
  system: System
  basic: number
  housing: number
  transport: number
  other: number
  deductions: number
  otHours: number
  years: number
  reason: Reason
  leaveDays: number
}

function calculate(i: Inputs) {
  const gross = i.basic + i.housing + i.transport + i.other
  const base = Math.min(i.basic + i.housing, GOSI_CAP)
  const capped = i.basic + i.housing > GOSI_CAP
  const saudi = i.nationality === 'saudi'
  const pension = i.system === 'new' ? PENSION_NEW : PENSION_LEGACY
  const employeeRate = saudi ? pension + SANED : 0
  const employerRate = saudi ? pension + SANED + HAZARDS : HAZARDS
  const gosiEmployee = base * employeeRate
  const gosiEmployer = base * employerRate

  const hourly = i.basic / HOURS_MONTH
  const otPay = hourly * i.otHours * OT_RATE
  const net = gross + otPay - gosiEmployee - i.deductions

  // End of service
  const y = i.years
  const wage = gross
  const full = y <= 5 ? 0.5 * wage * y : 0.5 * wage * 5 + wage * (y - 5)
  let share = 1
  if (i.reason === 'resignation') {
    if (y < 2) share = 0
    else if (y < 5) share = 1 / 3
    else if (y < 10) share = 2 / 3
  }
  const eosb = full * share
  const leave = (wage / 30) * i.leaveDays

  return { gross, base, capped, employeeRate, employerRate, gosiEmployee, gosiEmployer, hourly, otPay, net, full, share, eosb, leave, eosbTotal: eosb + leave, employerCost: gross + otPay + gosiEmployer }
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

export default function SaudiSalaryCalculator(_props: Props) {
  const t = useTranslations('tool')
  const cur = t('currency')
  const sar = (n: number) => `${cur} ${n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
  const pc = (n: number) => `${(n * 100).toFixed(2).replace(/\.?0+$/, '')}%`

  const [f, setF] = useState({ basic: '8000', housing: '2000', transport: '', other: '', deductions: '', otHours: '', years: '', leaveDays: '' })
  const [nationality, setNationality] = useState<Nationality>('saudi')
  const [system, setSystem] = useState<System>('legacy')
  const [reason, setReason] = useState<Reason>('employer')
  const set = (k: keyof typeof f) => (v: string) => setF(p => ({ ...p, [k]: v }))
  const n = (s: string) => Math.max(0, parseFloat(s) || 0)

  const inputs: Inputs = {
    nationality, system, reason,
    basic: n(f.basic), housing: n(f.housing), transport: n(f.transport), other: n(f.other),
    deductions: n(f.deductions), otHours: n(f.otHours), years: n(f.years), leaveDays: n(f.leaveDays),
  }
  const key = JSON.stringify(inputs)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const r = useMemo(() => (inputs.basic > 0 ? calculate(inputs) : null), [key])
  const saudi = nationality === 'saudi'

  return (
    <div style={{ fontFamily: 'var(--font-sans)', display: 'flex', flexDirection: 'column', gap: 20 }}>
      <div style={card}>
        <p style={{ fontSize: 13, fontWeight: 500, color: 'var(--color-text-secondary)', margin: '0 0 14px' }}>{t('sections.details')}</p>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={grid(220)}>
            <Choice label={t('labels.nationality')} value={nationality} onChange={setNationality}
              options={[{ v: 'saudi', text: t('labels.saudi') }, { v: 'expat', text: t('labels.expat') }]} />
            {saudi && (
              <Choice label={t('labels.system')} value={system} onChange={setSystem}
                options={[{ v: 'legacy', text: t('labels.legacy') }, { v: 'new', text: t('labels.new') }]} hint={t('labels.systemHint')} />
            )}
          </div>
          <div style={grid(150)}>
            <Field label={t('labels.basic')} value={f.basic} onChange={set('basic')} prefix={cur} hint={t('labels.basicHint')} />
            <Field label={t('labels.housing')} value={f.housing} onChange={set('housing')} prefix={cur} hint={t('labels.housingHint')} />
            <Field label={t('labels.transport')} value={f.transport} onChange={set('transport')} prefix={cur} />
            <Field label={t('labels.other')} value={f.other} onChange={set('other')} prefix={cur} />
            <Field label={t('labels.deductions')} value={f.deductions} onChange={set('deductions')} prefix={cur} hint={t('labels.deductionsHint')} />
          </div>
        </div>
      </div>

      <div style={card}>
        <p style={{ fontSize: 13, fontWeight: 500, color: 'var(--color-text-secondary)', margin: '0 0 4px' }}>{t('sections.optional')}</p>
        <p style={{ fontSize: 12, color: 'var(--color-text-tertiary)', margin: '0 0 14px' }}>{t('sections.optionalHint')}</p>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={grid(150)}>
            <Field label={t('labels.otHours')} value={f.otHours} onChange={set('otHours')} prefix={t('labels.hrs')} hint={t('labels.otHint')} />
            <Field label={t('labels.years')} value={f.years} onChange={set('years')} prefix={t('labels.yrs')} hint={t('labels.yearsHint')} />
            <Field label={t('labels.leaveDays')} value={f.leaveDays} onChange={set('leaveDays')} prefix={t('labels.days')} hint={t('labels.leaveHint')} />
          </div>
          {inputs.years > 0 && (
            <Choice label={t('labels.reason')} value={reason} onChange={setReason}
              options={[{ v: 'employer', text: t('labels.employer') }, { v: 'resignation', text: t('labels.resignation') }]} />
          )}
        </div>
      </div>

      {r && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div style={grid(130)}>
            <Stat label={t('result.gross')} value={sar(r.gross)} />
            <Stat label={t('result.net')} value={sar(r.net)} accent sub={inputs.otHours > 0 ? t('result.withOt') : undefined} />
            <Stat label={t('result.gosiEmployee')} value={sar(r.gosiEmployee)} sub={pc(r.employeeRate)} />
            <Stat label={t('result.annualNet')} value={sar(r.net * 12)} sub={inputs.otHours > 0 ? t('result.annualNote') : undefined} />
          </div>

          <div style={card}>
            <Label>{t('result.earnings')}</Label>
            <Row label={t('result.basic')} value={sar(inputs.basic)} bold />
            {inputs.housing > 0 && <Row indent label={t('labels.housing')} value={sar(inputs.housing)} />}
            {inputs.transport > 0 && <Row indent label={t('labels.transport')} value={sar(inputs.transport)} />}
            {inputs.other > 0 && <Row indent label={t('labels.other')} value={sar(inputs.other)} />}
            <Row label={t('result.gross')} value={sar(r.gross)} bold />
            {inputs.otHours > 0 && (
              <>
                <Row label={t('result.hourly')} value={sar(r.hourly)} />
                <Row label={t('result.otLine', { hours: String(inputs.otHours) })} value={sar(r.otPay)} color="var(--color-text-success)" />
              </>
            )}

            <Label>{t('result.deductionsTitle')}</Label>
            {saudi ? (
              <Row label={t('result.gosiLine', { rate: pc(r.employeeRate) })} value={`− ${sar(r.gosiEmployee)}`} color="var(--color-text-danger)" />
            ) : (
              <Row label={t('result.noGosi')} value={sar(0)} />
            )}
            {inputs.deductions > 0 && <Row label={t('labels.deductions')} value={`− ${sar(inputs.deductions)}`} color="var(--color-text-danger)" />}

            <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, padding: '12px 0 0', marginTop: 8, borderTop: '0.5px solid var(--color-border-secondary)' }}>
              <span style={{ fontSize: 14, fontWeight: 500 }}>{t('result.netTitle')}</span>
              <span style={{ fontSize: 16, fontWeight: 500, color: 'var(--color-text-success)' }} dir="ltr">{sar(r.net)}</span>
            </div>
          </div>

          <div style={card}>
            <Label>{t('result.employerTitle')}</Label>
            <Row label={t('result.gosiBase')} value={sar(r.base)} />
            <Row label={t('result.employerGosi', { rate: pc(r.employerRate) })} value={sar(r.gosiEmployer)} />
            <Row label={t('result.employerCost')} value={sar(r.employerCost)} bold />
            {r.capped && <p style={{ fontSize: 12, color: 'var(--color-text-tertiary)', margin: '8px 0 0' }}>{t('result.capNote')}</p>}
          </div>

          {inputs.years > 0 && (
            <div style={card}>
              <Label>{t('result.eosbTitle')}</Label>
              <Row label={t('result.eosbWage')} value={sar(r.gross)} />
              <Row label={t('result.eosbFull', { years: String(inputs.years) })} value={sar(r.full)} />
              {reason === 'resignation' && (
                r.share === 0
                  ? <Alert variant="warning">{t('result.eosbNone')}</Alert>
                  : <Row label={t('result.eosbShare', { share: r.share === 1 ? t('result.shareFull') : r.share > 0.5 ? t('result.shareTwoThirds') : t('result.shareOneThird') })} value={sar(r.eosb)} />
              )}
              {inputs.leaveDays > 0 && <Row label={t('result.leavePay', { days: String(inputs.leaveDays) })} value={sar(r.leave)} />}
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, padding: '12px 0 0', marginTop: 8, borderTop: '0.5px solid var(--color-border-secondary)' }}>
                <span style={{ fontSize: 14, fontWeight: 500 }}>{t('result.eosbTotal')}</span>
                <span style={{ fontSize: 16, fontWeight: 500, color: 'var(--color-text-success)' }} dir="ltr">{sar(r.eosbTotal)}</span>
              </div>
              <p style={{ fontSize: 12, color: 'var(--color-text-tertiary)', margin: '8px 0 0' }}>{t('result.eosbNote')}</p>
            </div>
          )}

          {saudi && system === 'new' && <Alert variant="info">{t('notes.newSystem')}</Alert>}
          <p style={{ fontSize: 12, color: 'var(--color-text-tertiary)', margin: 0 }}>{t('notes.noTax')}</p>
          <p style={{ fontSize: 12, color: 'var(--color-text-tertiary)', margin: 0 }}>{t('notes.disclaimer')}</p>
        </div>
      )}
    </div>
  )
}

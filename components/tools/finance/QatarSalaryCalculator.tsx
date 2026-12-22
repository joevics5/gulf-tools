'use client'

import { useMemo, useState } from 'react'
import { useTranslations } from 'next-intl'

type Props = { locale: string }

// ─── Constants ────────────────────────────────────────────────────────────────
// Minimum wage: Law No. 17 of 2020 (in force 20 March 2021). Basic QAR 1,000 plus allowances of
// at least QAR 500 housing / QAR 300 food, unless the employer provides them in kind.
const MIN_BASIC = 1000
const MIN_HOUSING = 500
const MIN_FOOD = 300

// Labour Law 14/2004. Overtime on a working day: basic hourly wage + at least 25% (art. 74).
// Night work 9pm-6am: + at least 50%. Weekly rest day worked at the employer's request: basic hourly
// wage + at least 150% (ILO worker guide), plus a 24-hour compensatory rest.
const OT_REGULAR = 1.25
const OT_NIGHT = 1.5
const OT_REST_DAY = 2.5

// Payroll convention for the hourly rate (the law does not fix a divisor)
const WORKING_DAYS_MONTH = 26
const HOURS_PER_DAY = 8
const DAYS_MONTH = 30

// Gratuity (art. 54): at least three weeks' wage per year of service, last basic wage, minimum one year
const EOSB_DAYS_PER_YEAR = 21

// Qatari nationals: state pension under Social Insurance Law 1/2022, employee share 7%.
// Contributory wage assumed = basic + housing allowance, capped at QAR 100,000 a month.
const PENSION_EMPLOYEE_RATE = 0.07
const PENSION_WAGE_CAP = 100000

// ─── Calculation ──────────────────────────────────────────────────────────────

interface Inputs {
  basic: number
  housing: number
  food: number
  transport: number
  other: number
  deductions: number
  accommodationProvided: boolean
  foodProvided: boolean
  qatari: boolean
  regularHours: number
  nightHours: number
  restDayHours: number
  years: number
}

function calculate(i: Inputs) {
  const gross = i.basic + i.housing + i.food + i.transport + i.other
  const hourly = i.basic / WORKING_DAYS_MONTH / HOURS_PER_DAY
  const otRegular = hourly * i.regularHours * OT_REGULAR
  const otNight = hourly * i.nightHours * OT_NIGHT
  const otRest = hourly * i.restDayHours * OT_REST_DAY
  const otTotal = otRegular + otNight + otRest
  const pensionBase = Math.min(i.basic + i.housing, PENSION_WAGE_CAP)
  const pension = i.qatari ? pensionBase * PENSION_EMPLOYEE_RATE : 0
  const net = gross + otTotal - i.deductions - pension
  const dailyRate = i.basic / DAYS_MONTH
  const eosb = i.years >= 1 ? i.years * EOSB_DAYS_PER_YEAR * dailyRate : 0

  // Minimum-wage checks: basic is tested on its own; allowances are tested separately
  const gaps: { key: 'basic' | 'housing' | 'food'; gap: number }[] = []
  if (i.basic < MIN_BASIC) gaps.push({ key: 'basic', gap: MIN_BASIC - i.basic })
  if (!i.accommodationProvided && i.housing < MIN_HOUSING) gaps.push({ key: 'housing', gap: MIN_HOUSING - i.housing })
  if (!i.foodProvided && i.food < MIN_FOOD) gaps.push({ key: 'food', gap: MIN_FOOD - i.food })

  return { gross, hourly, otRegular, otNight, otRest, otTotal, pension, net, dailyRate, eosb, gaps }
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

// ─── Component ────────────────────────────────────────────────────────────────

export default function QatarSalaryCalculator(_props: Props) {
  const t = useTranslations('tool')
  const cur = t('currency')
  const qar = (n: number) => `${cur} ${n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`

  const [f, setF] = useState({
    basic: '8000', housing: '', food: '', transport: '', other: '', deductions: '',
    regularHours: '', nightHours: '', restDayHours: '', years: '',
  })
  const [accommodationProvided, setAccommodation] = useState(false)
  const [foodProvided, setFoodProvided] = useState(false)
  const [qatari, setQatari] = useState(false)
  const set = (k: keyof typeof f) => (v: string) => setF(p => ({ ...p, [k]: v }))
  const n = (s: string) => Math.max(0, parseFloat(s) || 0)

  const inputs: Inputs = {
    basic: n(f.basic), housing: n(f.housing), food: n(f.food), transport: n(f.transport), other: n(f.other),
    deductions: n(f.deductions), accommodationProvided, foodProvided, qatari,
    regularHours: n(f.regularHours), nightHours: n(f.nightHours), restDayHours: n(f.restDayHours), years: n(f.years),
  }
  const key = JSON.stringify(inputs)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const r = useMemo(() => (inputs.basic > 0 ? calculate(inputs) : null), [key])

  const yes = t('labels.yes')
  const no = t('labels.no')
  const hasOt = inputs.regularHours + inputs.nightHours + inputs.restDayHours > 0

  return (
    <div style={{ fontFamily: 'var(--font-sans)', display: 'flex', flexDirection: 'column', gap: 20 }}>
      <div style={card}>
        <p style={{ fontSize: 13, fontWeight: 500, color: 'var(--color-text-secondary)', margin: '0 0 14px' }}>{t('sections.details')}</p>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <Field label={t('labels.basic')} value={f.basic} onChange={set('basic')} prefix={cur} hint={t('labels.basicHint')} />
          <div style={grid(150)}>
            <Field label={t('labels.housing')} value={f.housing} onChange={set('housing')} prefix={cur} />
            <Field label={t('labels.food')} value={f.food} onChange={set('food')} prefix={cur} />
            <Field label={t('labels.transport')} value={f.transport} onChange={set('transport')} prefix={cur} />
            <Field label={t('labels.other')} value={f.other} onChange={set('other')} prefix={cur} />
            <Field label={t('labels.deductions')} value={f.deductions} onChange={set('deductions')} prefix={cur} hint={t('labels.deductionsHint')} />
          </div>
          <div style={grid(170)}>
            <YesNo label={t('labels.accommodationProvided')} checked={accommodationProvided} onChange={setAccommodation} yes={yes} no={no} hint={t('labels.minWageHint')} />
            <YesNo label={t('labels.foodProvided')} checked={foodProvided} onChange={setFoodProvided} yes={yes} no={no} hint={t('labels.minWageHint')} />
            <YesNo label={t('labels.qatari')} checked={qatari} onChange={setQatari} yes={yes} no={no} hint={t('labels.qatariHint')} />
          </div>
        </div>
      </div>

      <div style={card}>
        <p style={{ fontSize: 13, fontWeight: 500, color: 'var(--color-text-secondary)', margin: '0 0 4px' }}>{t('sections.optional')}</p>
        <p style={{ fontSize: 12, color: 'var(--color-text-tertiary)', margin: '0 0 14px' }}>{t('sections.optionalHint')}</p>
        <div style={grid(150)}>
          <Field label={t('labels.regularHours')} value={f.regularHours} onChange={set('regularHours')} prefix={t('labels.hrs')} hint={t('labels.regularHint')} />
          <Field label={t('labels.nightHours')} value={f.nightHours} onChange={set('nightHours')} prefix={t('labels.hrs')} hint={t('labels.nightHint')} />
          <Field label={t('labels.restDayHours')} value={f.restDayHours} onChange={set('restDayHours')} prefix={t('labels.hrs')} hint={t('labels.restDayHint')} />
          <Field label={t('labels.years')} value={f.years} onChange={set('years')} prefix={t('labels.yrs')} hint={t('labels.yearsHint')} />
        </div>
      </div>

      {r && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {r.gaps.length === 0 ? (
            <Alert variant="success">{t('result.minWageOk')}</Alert>
          ) : (
            <Alert variant="danger">
              <strong>{t('result.minWageFail')}</strong>
              <ul style={{ margin: '6px 0 0', paddingInlineStart: 18 }}>
                {r.gaps.map(g => <li key={g.key}>{t(`result.gap_${g.key}`, { amount: qar(g.gap) })}</li>)}
              </ul>
            </Alert>
          )}

          <div style={grid(130)}>
            <Stat label={t('result.basic')} value={qar(inputs.basic)} />
            <Stat label={t('result.gross')} value={qar(r.gross)} />
            <Stat label={t('result.net')} value={qar(r.net)} accent sub={hasOt ? t('result.withOt') : undefined} />
            <Stat label={t('result.annualNet')} value={qar(r.net * 12)} sub={hasOt ? t('result.annualNote') : undefined} />
          </div>

          <div style={card}>
            <Label>{t('result.earnings')}</Label>
            <Row label={t('result.basic')} value={qar(inputs.basic)} bold />
            {inputs.housing > 0 && <Row indent label={t('labels.housing')} value={qar(inputs.housing)} />}
            {inputs.food > 0 && <Row indent label={t('labels.food')} value={qar(inputs.food)} />}
            {inputs.transport > 0 && <Row indent label={t('labels.transport')} value={qar(inputs.transport)} />}
            {inputs.other > 0 && <Row indent label={t('labels.other')} value={qar(inputs.other)} />}
            <Row label={t('result.gross')} value={qar(r.gross)} bold />

            {hasOt && (
              <>
                <Label>{t('result.overtime')}</Label>
                <Row label={t('result.hourly')} value={qar(r.hourly)} />
                {inputs.regularHours > 0 && <Row label={t('result.otRegular', { hours: String(inputs.regularHours) })} value={qar(r.otRegular)} color="var(--color-text-success)" />}
                {inputs.nightHours > 0 && <Row label={t('result.otNight', { hours: String(inputs.nightHours) })} value={qar(r.otNight)} color="var(--color-text-success)" />}
                {inputs.restDayHours > 0 && <Row label={t('result.otRest', { hours: String(inputs.restDayHours) })} value={qar(r.otRest)} color="var(--color-text-success)" />}
                <Row label={t('result.otTotal')} value={qar(r.otTotal)} bold color="var(--color-text-success)" />
              </>
            )}

            {(inputs.deductions > 0 || r.pension > 0) && <Label>{t('result.deductionsTitle')}</Label>}
            {r.pension > 0 && <Row label={t('result.pension')} value={`− ${qar(r.pension)}`} color="var(--color-text-danger)" />}
            {inputs.deductions > 0 && <Row label={t('labels.deductions')} value={`− ${qar(inputs.deductions)}`} color="var(--color-text-danger)" />}

            <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, padding: '12px 0 0', marginTop: 8, borderTop: '0.5px solid var(--color-border-secondary)' }}>
              <span style={{ fontSize: 14, fontWeight: 500 }}>{t('result.netTitle')}</span>
              <span style={{ fontSize: 16, fontWeight: 500, color: 'var(--color-text-success)' }} dir="ltr">{qar(r.net)}</span>
            </div>
          </div>

          <div style={card}>
            <Label>{t('result.ratesTitle')}</Label>
            <Row label={t('result.hourlyBasis')} value={qar(r.hourly)} />
            <Row label={t('result.dailyBasis')} value={qar(r.dailyRate)} />
          </div>

          {inputs.years > 0 && (
            <div style={card}>
              <Label>{t('result.eosbTitle')}</Label>
              {inputs.years < 1 ? (
                <Alert variant="info">{t('result.eosbTooShort')}</Alert>
              ) : (
                <>
                  <Row label={t('result.eosbFormula', { years: String(inputs.years) })} value={qar(r.eosb)} bold color="var(--color-text-success)" />
                  <p style={{ fontSize: 12, color: 'var(--color-text-tertiary)', margin: '8px 0 0' }}>{t('result.eosbNote')}</p>
                </>
              )}
            </div>
          )}

          {qatari && <Alert variant="info">{t('notes.pension')}</Alert>}
          {hasOt && inputs.restDayHours > 0 && <Alert variant="info">{t('notes.restDay')}</Alert>}
          <p style={{ fontSize: 12, color: 'var(--color-text-tertiary)', margin: 0 }}>{t('notes.noTax')}</p>
          <p style={{ fontSize: 12, color: 'var(--color-text-tertiary)', margin: 0 }}>{t('notes.disclaimer')}</p>
        </div>
      )}
    </div>
  )
}

import { useMemo } from 'react'
import { useSearchParams } from 'react-router-dom'
import { IconBook, IconCalendar, IconHeart, IconQuote } from '../components/icons'
import { PageHead } from '../components/ui'
import { togetherSince } from '../lib/dates'
import { useStore } from '../lib/store'
import { CalendarPanel } from './Calendar'
import { HistoryPanel } from './History'
import { QuotesPanel } from './Quotes'

type Tab = 'calendario' | 'historia' | 'frases'
const TABS: { id: Tab; label: string; Icon: () => React.ReactNode }[] = [
  { id: 'calendario', label: 'Calendario', Icon: IconCalendar },
  { id: 'historia', label: 'Historia', Icon: IconBook },
  { id: 'frases', label: 'Frases', Icon: IconQuote },
]

/**
 * "Nosotros": todo lo de la relación en un solo lugar. Lo que viene (calendario), lo vivido
 * (historia) y lo que se dijeron (frases). Las herramientas sueltas viven en "Más".
 */
export function Us() {
  const dates = useStore((s) => s.dates)
  const [params, setParams] = useSearchParams()
  const tab: Tab = TABS.find((t) => t.id === params.get('v'))?.id ?? 'calendario'
  const together = useMemo(() => togetherSince(dates), [dates])

  const setTab = (t: Tab) => setParams(t === 'calendario' ? {} : { v: t }, { replace: true })

  return (
    <>
      <PageHead title="Nosotros" />

      {together && (
        <p className="together-line us-together">
          <IconHeart />
          <span>
            <b>{together.days.toLocaleString('es')} días juntos</b> · desde el{' '}
            {together.since.toLocaleDateString('es', { day: 'numeric', month: 'short', year: 'numeric' }).replace('.', '')}
          </span>
        </p>
      )}

      <div
        className="segmented slider us-tabs"
        role="tablist"
        style={{ ['--i' as string]: TABS.findIndex((t) => t.id === tab), ['--n' as string]: TABS.length }}
      >
        {TABS.map(({ id, label, Icon }) => (
          <button key={id} role="tab" aria-selected={tab === id} className={tab === id ? 'on' : ''} onClick={() => setTab(id)}>
            <Icon />
            {label}
          </button>
        ))}
      </div>

      <div className="view-body" key={tab}>
        {tab === 'calendario' && <CalendarPanel />}
        {tab === 'historia' && <HistoryPanel />}
        {tab === 'frases' && <QuotesPanel />}
      </div>
    </>
  )
}

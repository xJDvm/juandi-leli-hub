import { useMemo } from 'react'
import { useSearchParams } from 'react-router-dom'
import { MoreButton } from '../components/MoreMenu'
import { IconBook, IconCalendar, IconHeart } from '../components/icons'
import { PageHead } from '../components/ui'
import { togetherSince } from '../lib/dates'
import { useStore } from '../lib/store'
import { CalendarPanel } from './Calendar'
import { HistoryPanel } from './History'

type Tab = 'calendario' | 'historia'

/**
 * "Nosotros": dos cosas y nada más. El calendario (lo que viene) y la historia (lo vivido).
 * Lo ocasional (regalos, frases, ruleta, estadísticas, cuenta) está en el menú "Más".
 */
export function Us() {
  const dates = useStore((s) => s.dates)
  const [params, setParams] = useSearchParams()
  const tab: Tab = params.get('v') === 'historia' ? 'historia' : 'calendario'
  const together = useMemo(() => togetherSince(dates), [dates])

  const setTab = (t: Tab) => setParams(t === 'historia' ? { v: 'historia' } : {}, { replace: true })

  return (
    <>
      <PageHead title="Nosotros">
        <MoreButton />
      </PageHead>

      {together && (
        <p className="together-line us-together">
          <IconHeart />
          <span>
            <b>{together.days.toLocaleString('es')} días juntos</b> · desde el{' '}
            {together.since.toLocaleDateString('es', { day: 'numeric', month: 'short', year: 'numeric' }).replace('.', '')}
          </span>
        </p>
      )}

      <div className="segmented slider us-tabs" role="tablist" style={{ ['--i' as string]: tab === 'calendario' ? 0 : 1, ['--n' as string]: 2 }}>
        <button role="tab" aria-selected={tab === 'calendario'} className={tab === 'calendario' ? 'on' : ''} onClick={() => setTab('calendario')}>
          <IconCalendar />
          Calendario
        </button>
        <button role="tab" aria-selected={tab === 'historia'} className={tab === 'historia' ? 'on' : ''} onClick={() => setTab('historia')}>
          <IconBook />
          Historia
        </button>
      </div>

      <div className="view-body" key={tab}>
        {tab === 'calendario' ? <CalendarPanel /> : <HistoryPanel />}
      </div>
    </>
  )
}

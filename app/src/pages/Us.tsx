import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { AccountSheet } from '../components/Account'
import { DateSheet, blankDate } from '../components/DateSheet'
import { IconBook, IconCalendar, IconChart, IconDice, IconGift, IconPlus, IconQuote, IconUser, IconWallet } from '../components/icons'
import { balance, balanceText } from '../lib/money'
import { Empty, PageHead } from '../components/ui'
import { fmtMonth, fmtWeekday, timeline, togetherSince, yearsLabel, type Occurrence } from '../lib/dates'
import { formatDate } from '../lib/format'
import { useStore } from '../lib/store'
import { DATE_KIND_LABEL, PEOPLE, type SpecialDate } from '../lib/types'

/** Atajos cuando aún no hay fechas. */
const STARTERS: Pick<SpecialDate, 'title' | 'kind'>[] = [
  { title: 'Nuestro aniversario', kind: 'aniversario' },
  { title: `Cumple de ${PEOPLE.leli}`, kind: 'cumple' },
  { title: `Cumple de ${PEOPLE.juandi}`, kind: 'cumple' },
]

function DateRow({ o, onOpen }: { o: Occurrence; onOpen: () => void }) {
  const when = o.days === 0 ? 'Hoy' : o.days === 1 ? 'Mañana' : o.days > 0 ? `${o.days} días` : formatDate(o.item.date)
  return (
    <button className={`row${o.days < 0 ? ' past' : ''}`} onClick={onOpen}>
      <span className="date-block">
        <b>{o.on.getDate()}</b>
        <span>{fmtMonth(o.on)}</span>
      </span>
      <span className="row-main">
        <strong>{o.item.title}</strong>
        <span>{o.days >= 0 ? `${yearsLabel(o) ?? DATE_KIND_LABEL[o.item.kind]} · ${fmtWeekday(o.on).toLowerCase()}` : DATE_KIND_LABEL[o.item.kind]}</span>
      </span>
      <span className={`row-end${o.days >= 0 && o.days <= 7 ? ' accent' : ''}`}>{when}</span>
    </button>
  )
}

/** "Nosotros": nuestras fechas, cuánto llevamos y lo demás que es de los dos. */
export function Us() {
  const dates = useStore((s) => s.dates)
  const quotes = useStore((s) => s.quotes)
  const me = useStore((s) => s.me)
  const backend = useStore((s) => s.backend)
  const expenses = useStore((s) => s.expenses)
  const gifts = useStore((s) => s.gifts)
  const moments = useStore((s) => s.moments)
  const [open, setOpen] = useState<{ item: SpecialDate; isNew: boolean } | null>(null)
  const [showPast, setShowPast] = useState(false)
  const [account, setAccount] = useState(false)
  const { upcoming, past } = useMemo(() => timeline(dates), [dates])
  const together = useMemo(() => togetherSince(dates), [dates])

  const add = (partial?: Partial<SpecialDate>) => setOpen({ item: blankDate(partial), isNew: true })
  const view = (item: SpecialDate) => setOpen({ item, isNew: false })

  return (
    <>
      <PageHead title="Nosotros">
        <button className="icon-btn" onClick={() => add()} aria-label="Agregar fecha">
          <IconPlus />
        </button>
      </PageHead>

      {together && (
        <p className="together-line" style={{ margin: '-8px 0 8px' }}>
          <b>{together.days.toLocaleString('es')} días juntos</b> · desde el{' '}
          {together.since.toLocaleDateString('es', { day: 'numeric', month: 'short', year: 'numeric' }).replace('.', '')}
        </p>
      )}

      <section className="section" style={{ marginTop: 16 }}>
        <h2 className="section-title">Fechas</h2>
        {dates.length === 0 ? (
          <Empty
            icon={<IconCalendar />}
            text="Guarden aniversarios, cumpleaños y planes: la app les cuenta cuánto falta."
            action="Agregar nuestro aniversario"
            onAction={() => add(STARTERS[0])}
          />
        ) : (
          <div className="rows">
            {upcoming.map((o) => (
              <DateRow key={o.item.id} o={o} onOpen={() => view(o.item)} />
            ))}
            {showPast && past.map((o) => <DateRow key={o.item.id} o={o} onOpen={() => view(o.item)} />)}
          </div>
        )}
        {past.length > 0 && (
          <button className="link" onClick={() => setShowPast(!showPast)}>
            {showPast ? 'Ocultar las pasadas' : past.length === 1 ? 'Ver 1 pasada' : `Ver ${past.length} pasadas`}
          </button>
        )}
        {dates.length > 0 && dates.length < 3 && (
          <div className="chips" style={{ marginTop: 8 }}>
            {STARTERS.filter((s) => !dates.some((d) => d.title === s.title)).map((s) => (
              <button key={s.title} className="chip" onClick={() => add(s)}>
                <IconPlus /> {s.title}
              </button>
            ))}
          </div>
        )}
      </section>

      <section className="section">
        <h2 className="section-title">Lo nuestro</h2>
        <div className="rows">
          <Link to="/historia" className="row">
            <span className="row-ico">
              <IconBook />
            </span>
            <span className="row-main">
              <strong>Nuestra historia</strong>
              <span>{moments.length ? `${moments.length} ${moments.length === 1 ? 'recuerdo' : 'recuerdos'} y todo lo que han vivido` : 'Todo lo vivido, mes a mes'}</span>
            </span>
            <span className="row-chevron" />
          </Link>
          <Link to="/gastos" className="row">
            <span className="row-ico">
              <IconWallet />
            </span>
            <span className="row-main">
              <strong>Gastos</strong>
              {expenses.length > 0 && <span>{balanceText(balance(expenses), me?.user ?? null)}</span>}
            </span>
            <span className="row-chevron" />
          </Link>
          <Link to="/regalos" className="row">
            <span className="row-ico">
              <IconGift />
            </span>
            <span className="row-main">
              <strong>Ideas de regalo</strong>
              <span>Solo tú las ves</span>
            </span>
            {gifts.filter((g) => g.status === 'idea').length > 0 && <span className="row-end">{gifts.filter((g) => g.status === 'idea').length}</span>}
            <span className="row-chevron" />
          </Link>
          <Link to="/frases" className="row">
            <span className="row-ico">
              <IconQuote />
            </span>
            <span className="row-main">
              <strong>Frases</strong>
            </span>
            <span className="row-end">{quotes.length}</span>
            <span className="row-chevron" />
          </Link>
          <Link to="/ruleta" className="row">
            <span className="row-ico">
              <IconDice />
            </span>
            <span className="row-main">
              <strong>Ruleta</strong>
            </span>
            <span className="row-chevron" />
          </Link>
          <Link to="/stats" className="row">
            <span className="row-ico">
              <IconChart />
            </span>
            <span className="row-main">
              <strong>Estadísticas</strong>
            </span>
            <span className="row-chevron" />
          </Link>
          {me && backend !== 'local' && (
            <button className="row" onClick={() => setAccount(true)}>
              <span className="row-ico">
                <IconUser />
              </span>
              <span className="row-main">
                <strong>Cuenta y avisos</strong>
                <span>{PEOPLE[me.user]} · notificaciones, Face ID</span>
              </span>
              <span className="row-chevron" />
            </button>
          )}
        </div>
      </section>

      {open && <DateSheet key={open.item.id} item={open.item} isNew={open.isNew} onClose={() => setOpen(null)} />}
      {account && <AccountSheet onClose={() => setAccount(false)} />}
    </>
  )
}

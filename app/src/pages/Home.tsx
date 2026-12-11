import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { COUPLE } from '../../couple.config'
import { DateSheet } from '../components/DateSheet'
import { LoveNoteCard, LoveNoteSheet } from '../components/LoveNote'
import { AccountSheet } from '../components/Account'
import { MovieSheet } from '../components/MovieSheet'
import { PLACE_ICON, PlaceSheet } from '../components/PlaceSheet'
import { IconBell, IconCalendar, IconDice, IconFilm, IconHeart, IconList, IconQuote, IconSend, IconStar } from '../components/icons'
import { pushState } from '../lib/push'
import { fmtLong, startOfToday, timeline, togetherSince, yearsLabel } from '../lib/dates'
import { ago } from '../lib/format'
import { useStore } from '../lib/store'
import { PEOPLE, otherOf, type Movie, type Person, type Place, type SpecialDate } from '../lib/types'

const WEEK = 7 * 86_400_000
const todayLabel = () => new Date().toLocaleDateString('es', { weekday: 'long', day: 'numeric', month: 'long' })
/** Mismo número todo el día: la sugerencia no cambia cada vez que se abre la app. */
const dayIndex = () => Math.floor(startOfToday().getTime() / 86_400_000)

function PlaceIcon({ place }: { place: Place }) {
  const Icon = PLACE_ICON[place.kind]
  return <Icon />
}

type Open = { movie: Movie } | { place: Place } | { date: SpecialDate } | null

interface Item {
  key: string
  icon: ReactNode
  accent?: boolean
  text: ReactNode
  sub?: string
  onClick?: () => void
  to?: string
}

/** "Hoy": lo que les toca, no un índice de secciones (la barra de abajo ya lo es). */
export function Home() {
  const movies = useStore((s) => s.movies)
  const quotes = useStore((s) => s.quotes)
  const places = useStore((s) => s.places)
  const dates = useStore((s) => s.dates)
  const me = useStore((s) => s.me)
  const shopping = useStore((s) => s.list)
  const notes = useStore((s) => s.notes)
  const backend = useStore((s) => s.backend)
  const [writing, setWriting] = useState(false)
  const [account, setAccount] = useState(false)
  const [pushHint, setPushHint] = useState(false)

  // Una sola vez: invitar a activar los avisos si este dispositivo aún no los tiene.
  useEffect(() => {
    if (backend !== 'api' || localStorage.getItem('lj:pushhint:v1')) return
    void pushState().then((s) => setPushHint(s === 'off' || s === 'install'))
  }, [backend])
  const closeHint = () => {
    localStorage.setItem('lj:pushhint:v1', '1')
    setPushHint(false)
  }
  const [open, setOpen] = useState<Open>(null)

  const next = useMemo(() => timeline(dates).upcoming[0] ?? null, [dates])
  const together = useMemo(() => togetherSince(dates), [dates])

  const items = useMemo(() => {
    const list: Item[] = []
    const mine = me?.user ?? null
    const other: Person | null = mine ? (mine === 'juandi' ? 'leli' : 'juandi') : null
    const rateKey = mine === 'leli' ? 'ratingLeli' : 'ratingJuandi'

    // 1. Lo que me falta a mí: calificar algo que ya vimos o visitamos.
    if (mine) {
      const unrated = movies
        .filter((m) => m.status === 'vista' && m[rateKey] === null)
        .sort((a, b) => (b.watchedOn ?? '').localeCompare(a.watchedOn ?? ''))[0]
      if (unrated)
        list.push({
          key: `rate-${unrated.id}`,
          icon: <IconStar />,
          accent: true,
          text: (
            <>
              Falta tu nota de <em>{unrated.title}</em>
            </>
          ),
          onClick: () => setOpen({ movie: unrated }),
        })
      const unratedPlace = places.find((p) => p.status === 'fuimos' && p[rateKey] === null)
      if (unratedPlace)
        list.push({
          key: `rate-${unratedPlace.id}`,
          icon: <IconStar />,
          accent: true,
          text: (
            <>
              Falta tu nota de <em>{unratedPlace.name}</em>
            </>
          ),
          onClick: () => setOpen({ place: unratedPlace }),
        })
    }

    // 2. Novedades del otro en la última semana.
    if (other) {
      const recent = Date.now() - WEEK
      const news = [
        ...movies.map((m) => ({ at: m.createdAt, by: m.createdBy, label: m.title, icon: <IconFilm />, open: { movie: m } as Open, to: undefined as string | undefined })),
        ...places.map((p) => ({ at: p.createdAt, by: p.createdBy, label: p.name, icon: <PlaceIcon place={p} />, open: { place: p } as Open, to: undefined as string | undefined })),
        ...dates.map((d) => ({ at: d.createdAt, by: d.createdBy, label: d.title, icon: <IconCalendar />, open: { date: d } as Open, to: undefined as string | undefined })),
        ...quotes.map((q) => ({ at: q.createdAt, by: q.createdBy, label: `“${q.text}”`, icon: <IconQuote />, open: null as Open, to: '/frases' })),
      ]
        .filter((n) => n.by === other && new Date(n.at).getTime() > recent)
        .sort((a, b) => b.at.localeCompare(a.at))
        .slice(0, 3)
      for (const n of news)
        list.push({
          key: `news-${n.at}-${n.label}`,
          icon: n.icon,
          text: (
            <>
              {PEOPLE[other]} agregó <em>{n.label}</em>
            </>
          ),
          sub: ago(n.at),
          onClick: n.open ? () => setOpen(n.open) : undefined,
          to: n.to,
        })
    }

    // La lista compartida, si hay algo pendiente.
    const pending = shopping.filter((i) => !i.done)
    if (pending.length)
      list.push({
        key: 'lista',
        icon: <IconList />,
        text: (
          <>
            En la lista: <em>{pending.slice(0, 2).map((i) => i.text).join(', ')}</em>
            {pending.length > 2 ? ` y ${pending.length - 2} más` : ''}
          </>
        ),
        to: '/lista',
      })

    // 3. Una idea para esta noche y un lugar pendiente (cambian una vez al día).
    const toWatch = movies.filter((m) => m.status !== 'vista')
    const watching = toWatch.find((m) => m.status === 'viendo')
    const tonight = watching ?? toWatch[dayIndex() % Math.max(1, toWatch.length)]
    if (tonight)
      list.push({
        key: `tonight-${tonight.id}`,
        icon: <IconFilm />,
        text: watching ? (
          <>
            Siguen viendo <em>{tonight.title}</em>
          </>
        ) : (
          <>
            ¿Y si ven <em>{tonight.title}</em>?
          </>
        ),
        sub: watching ? undefined : `Una de las ${toWatch.length} por ver`,
        onClick: () => setOpen({ movie: tonight }),
      })
    const toGo = places.filter((p) => p.status === 'por_ir')
    const place = toGo[(dayIndex() + 1) % Math.max(1, toGo.length)]
    if (place) {
      list.push({
        key: `place-${place.id}`,
        icon: <PlaceIcon place={place} />,
        text: (
          <>
            Pendiente: <em>{place.name}</em>
          </>
        ),
        sub: place.area ?? undefined,
        onClick: () => setOpen({ place }),
      })
    }
    if (toWatch.length > 1 || toGo.length > 1)
      list.push({ key: 'decide', icon: <IconDice />, text: '¿No se deciden? Giren la ruleta', to: '/ruleta' })
    return list
  }, [movies, places, dates, quotes, me, shopping])

  const quote = quotes.length ? quotes[dayIndex() % quotes.length] : null
  const unread = me ? notes.find((n) => n.to === me.user && !n.readAt) : undefined

  return (
    <>
      <header style={{ marginBottom: 24 }}>
        <h1 className="title big">{me ? `Hola, ${PEOPLE[me.user]}` : COUPLE.appName}</h1>
        <p className="hello-sub">{todayLabel()}</p>
      </header>

      {unread && <LoveNoteCard note={unread} />}

      {pushHint && (
        <div className="hint">
          <IconBell />
          <span>
            <strong>Activen los avisos</strong>
            Para enterarse cuando el otro agrega algo y no olvidar las fechas.
            <span className="hint-actions">
              <button className="link accent" onClick={() => { closeHint(); setAccount(true) }}>
                Activar
              </button>
              <button className="link" onClick={closeHint}>
                Ahora no
              </button>
            </span>
          </span>
        </div>
      )}

      {next ? (
        <>
          <button className="countdown" onClick={() => setOpen({ date: next.item })}>
            <span className="countdown-label">{next.days === 0 ? 'Es hoy' : 'Faltan'}</span>
            {next.days === 0 ? (
              <span className="countdown-heart">
                <IconHeart />
              </span>
            ) : (
              <span className="countdown-num">
                <b>{next.days}</b>
                <span>{next.days === 1 ? 'día' : 'días'}</span>
              </span>
            )}
            <strong>{next.item.title}</strong>
            <small>{[yearsLabel(next), fmtLong(next.on)].filter(Boolean).join(' · ')}</small>
          </button>
          {together && (
            <p className="together-line">
              <b>{together.days.toLocaleString('es')}</b> días juntos
            </p>
          )}
        </>
      ) : (
        <Link to="/nosotros" className="hint">
          <IconCalendar />
          <span>
            <strong>Agreguen su aniversario</strong>
            La app les cuenta cuánto falta para cada fecha especial.
          </span>
        </Link>
      )}

      {items.length > 0 && (
        <section className="section">
          <h2 className="section-title">Para ustedes</h2>
          <div className="rows feed">
            {items.map((it) => {
              const body = (
                <>
                  <span className={`row-ico${it.accent ? ' accent' : ''}`}>{it.icon}</span>
                  <span className="row-main">
                    <strong>{it.text}</strong>
                    {it.sub && <span>{it.sub}</span>}
                  </span>
                  <span className="row-chevron" />
                </>
              )
              return it.to ? (
                <Link key={it.key} to={it.to} className="row">
                  {body}
                </Link>
              ) : (
                <button key={it.key} className="row" onClick={it.onClick}>
                  {body}
                </button>
              )
            })}
          </div>
        </section>
      )}

      {me && (
        <button className="link send-note" onClick={() => setWriting(true)}>
          <IconSend /> Mandarle un “pensé en ti” a {PEOPLE[otherOf(me.user)]}
        </button>
      )}

      {quote && (
        <Link to="/frases" className="quote-sign">
          {quote.text}
        </Link>
      )}

      {writing && me && <LoveNoteSheet to={otherOf(me.user)} onClose={() => setWriting(false)} />}
      {account && <AccountSheet onClose={() => setAccount(false)} />}

      {open && 'movie' in open && <MovieSheet key={open.movie.id} movie={open.movie} onClose={() => setOpen(null)} />}
      {open && 'place' in open && <PlaceSheet key={open.place.id} place={open.place} onClose={() => setOpen(null)} />}
      {open && 'date' in open && <DateSheet key={open.date.id} item={open.date} isNew={false} onClose={() => setOpen(null)} />}
    </>
  )
}

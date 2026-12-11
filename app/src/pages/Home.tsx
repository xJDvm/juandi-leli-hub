import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { COUPLE } from '../../couple.config'
import { AccountSheet } from '../components/Account'
import { MoreButton } from '../components/MoreMenu'
import { DateSheet, blankDate } from '../components/DateSheet'
import { LoveNoteCard, LoveNoteSheet } from '../components/LoveNote'
import { MomentSheet } from '../components/MomentSheet'
import { MovieSheet } from '../components/MovieSheet'
import { PLACE_ICON, PlaceSheet } from '../components/PlaceSheet'
import { Poster } from '../components/Poster'
import {
  IconBell,
  IconCalendar,
  IconCamera,
  IconCheck,
  IconDice,
  IconFilm,
  IconHeart,
  IconList,
  IconPin,
  IconSend,
  IconShuffle,
  IconStar,
} from '../components/icons'
import { pushState } from '../lib/push'
import { fmtLong, parseDate, startOfToday, timeline, togetherSince, yearsLabel } from '../lib/dates'
import { ago } from '../lib/format'
import { photoUrl } from '../lib/photos'
import { toggleListItem, useStore } from '../lib/store'
import { PEOPLE, otherOf, type Moment, type Movie, type Person, type Photo, type Place, type SpecialDate } from '../lib/types'

const WEEK = 7 * 86_400_000
const todayLabel = () => {
  const s = new Date().toLocaleDateString('es', { weekday: 'long', day: 'numeric', month: 'long' })
  return s.charAt(0).toUpperCase() + s.slice(1)
}
/** Mismo número todo el día: las sugerencias no cambian cada vez que se abre la app. */
const dayIndex = () => Math.floor(startOfToday().getTime() / 86_400_000)
const reduceMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

/** Cuenta desde 0 hasta `to` al aparecer (rápido al principio, suave al final). */
function useCountUp(to: number, ms = 900) {
  const [n, setN] = useState(() => (reduceMotion() ? to : 0))
  useEffect(() => {
    if (reduceMotion()) return setN(to)
    let raf = 0
    const t0 = performance.now()
    const tick = (t: number) => {
      const p = Math.min(1, (t - t0) / ms)
      setN(Math.round(to * (1 - Math.pow(1 - p, 4))))
      if (p < 1) raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [to, ms])
  return n
}

function PlaceIcon({ place }: { place: Place }) {
  const Icon = PLACE_ICON[place.kind]
  return <Icon />
}

type Open =
  | { movie: Movie | null }
  | { place: Place | null }
  | { date: SpecialDate; isNew?: boolean }
  | { moment: Moment }
  | null

interface Item {
  key: string
  icon: ReactNode
  accent?: boolean
  text: ReactNode
  sub?: string
  onClick?: () => void
  to?: string
}

/** "Hoy": lo que les toca, atajos para lo de siempre y un recuerdo. */
export function Home() {
  const movies = useStore((s) => s.movies)
  const quotes = useStore((s) => s.quotes)
  const places = useStore((s) => s.places)
  const dates = useStore((s) => s.dates)
  const moments = useStore((s) => s.moments)
  const photos = useStore((s) => s.photos)
  const me = useStore((s) => s.me)
  const shopping = useStore((s) => s.list)
  const notes = useStore((s) => s.notes)
  const backend = useStore((s) => s.backend)
  const [writing, setWriting] = useState(false)
  const [account, setAccount] = useState(false)
  const [pushHint, setPushHint] = useState(false)
  const [open, setOpen] = useState<Open>(null)
  const [shuffle, setShuffle] = useState(0)

  // Una sola vez: invitar a activar los avisos si este dispositivo aún no los tiene.
  useEffect(() => {
    if (backend !== 'api' || localStorage.getItem('lj:pushhint:v1')) return
    void pushState().then((s) => setPushHint(s === 'off' || s === 'install'))
  }, [backend])
  const closeHint = () => {
    localStorage.setItem('lj:pushhint:v1', '1')
    setPushHint(false)
  }

  const upcoming = useMemo(() => timeline(dates).upcoming.slice(0, 4), [dates])
  const together = useMemo(() => togetherSince(dates), [dates])
  const mine = me?.user ?? null
  const other: Person | null = mine ? otherOf(mine) : null

  // ---------- Pendientes y novedades ----------
  const items = useMemo(() => {
    const list: Item[] = []
    const rateKey = mine === 'leli' ? 'ratingLeli' : 'ratingJuandi'
    if (mine) {
      const unrated = movies.filter((m) => m.status === 'vista' && m[rateKey] === null).sort((a, b) => (b.watchedOn ?? '').localeCompare(a.watchedOn ?? ''))[0]
      if (unrated)
        list.push({ key: `rate-${unrated.id}`, icon: <IconStar />, accent: true, text: <>Falta tu nota de <em>{unrated.title}</em></>, onClick: () => setOpen({ movie: unrated }) })
      const unratedPlace = places.find((p) => p.status === 'fuimos' && p[rateKey] === null)
      if (unratedPlace)
        list.push({ key: `rate-${unratedPlace.id}`, icon: <IconStar />, accent: true, text: <>Falta tu nota de <em>{unratedPlace.name}</em></>, onClick: () => setOpen({ place: unratedPlace }) })
    }
    if (other) {
      const recent = Date.now() - WEEK
      const news = [
        ...movies.map((m) => ({ at: m.createdAt, by: m.createdBy, label: m.title, icon: <IconFilm />, open: { movie: m } as Open })),
        ...places.map((p) => ({ at: p.createdAt, by: p.createdBy, label: p.name, icon: <PlaceIcon place={p} />, open: { place: p } as Open })),
        ...dates.map((d) => ({ at: d.createdAt, by: d.createdBy, label: d.title, icon: <IconCalendar />, open: { date: d } as Open })),
        ...moments.map((m) => ({ at: m.createdAt, by: m.createdBy, label: m.title, icon: <IconCamera />, open: { moment: m } as Open })),
      ]
        .filter((n) => n.by === other && new Date(n.at).getTime() > recent)
        .sort((a, b) => b.at.localeCompare(a.at))
        .slice(0, 3)
      for (const n of news)
        list.push({ key: `news-${n.at}-${n.label}`, icon: n.icon, text: <>{PEOPLE[other]} agregó <em>{n.label}</em></>, sub: ago(n.at), onClick: () => setOpen(n.open) })
    }
    return list
  }, [movies, places, dates, moments, mine, other])

  // ---------- Idea para esta noche ----------
  const toWatch = useMemo(() => movies.filter((m) => m.status !== 'vista'), [movies])
  const watching = toWatch.find((m) => m.status === 'viendo')
  const tonight = shuffle === 0 && watching ? watching : toWatch[(dayIndex() + shuffle) % Math.max(1, toWatch.length)]

  // ---------- Recuerdo: "un día como hoy" o una foto del día ----------
  const memory = useMemo(() => pickMemory(photos, { movies, places, dates, moments }), [photos, movies, places, dates, moments])

  // ---------- Este mes ----------
  const month = useMemo(() => {
    const ym = new Date().toISOString().slice(0, 7)
    return {
      movies: movies.filter((m) => m.watchedOn?.startsWith(ym)).length,
      places: places.filter((p) => p.visitedOn?.startsWith(ym)).length,
      moments: moments.filter((m) => m.happenedOn.startsWith(ym)).length,
    }
  }, [movies, places, moments])

  const pending = shopping.filter((i) => !i.done)
  const quote = quotes.length ? quotes[dayIndex() % quotes.length] : null
  const unread = me ? notes.find((n) => n.to === me.user && !n.readAt) : undefined
  const togetherDays = useCountUp(together?.days ?? 0, 1100)

  return (
    <div className="home">
      <header className="home-head">
        <div className="home-hello">
          <p className="hello-sub">{todayLabel()}</p>
          <h1 className="title big">{me ? `Hola, ${PEOPLE[me.user]}` : COUPLE.appName}</h1>
        </div>
        <div className="home-actions">
          {together && (
            <Link to="/nosotros?v=historia" className="together-pill" aria-label={`${together.days} días juntos`}>
              <IconHeart />
              <b>{togetherDays.toLocaleString('es')}</b>
              <span>días</span>
            </Link>
          )}
          <MoreButton />
        </div>
      </header>

      {unread && <LoveNoteCard note={unread} />}

      {pushHint && (
        <div className="hint card-soft">
          <IconBell />
          <span>
            <strong>Activen los avisos</strong>
            Para enterarse cuando el otro agrega algo y no olvidar las fechas.
            <span className="hint-actions">
              <button className="link accent" onClick={() => (closeHint(), setAccount(true))}>
                Activar
              </button>
              <button className="link" onClick={closeHint}>
                Ahora no
              </button>
            </span>
          </span>
        </div>
      )}

      {/* Lo que viene: deslizable */}
      {upcoming.length > 0 ? (
        <div className="hero-rail" role="list">
          {upcoming.map((o, i) => (
            <HeroCard key={o.item.id} first={i === 0} days={o.days} title={o.item.title} sub={[yearsLabel(o), fmtLong(o.on)].filter(Boolean).join(' · ')} onClick={() => setOpen({ date: o.item })} />
          ))}
          <Link to="/nosotros" className="hero-card more" role="listitem">
            <IconCalendar />
            <strong>Ver calendario</strong>
            <small>Próximas fechas y el mes completo</small>
          </Link>
        </div>
      ) : (
        <button className="hero-card first empty-hero" onClick={() => setOpen({ date: blankDate({ title: 'Nuestro aniversario', kind: 'aniversario' }), isNew: true })}>
          <IconCalendar />
          <strong>Agreguen su aniversario</strong>
          <small>La app les cuenta cuánto falta para cada fecha especial.</small>
        </button>
      )}

      {/* Atajos */}
      <div className="quick">
        <QuickTile icon={<IconFilm />} label="Película" onClick={() => setOpen({ movie: null })} />
        <QuickTile icon={<IconPin />} label="Lugar" onClick={() => setOpen({ place: null })} />
        <QuickTile icon={<IconCalendar />} label="Plan" onClick={() => setOpen({ date: blankDate({ kind: 'plan', repeats: false }), isNew: true })} />
        {me ? <QuickTile icon={<IconSend />} label="Pensé en ti" tone="accent" onClick={() => setWriting(true)} /> : <QuickTile icon={<IconDice />} label="Ruleta" to="/ruleta" />}
      </div>

      {items.length > 0 && (
        <section className="section">
          <h2 className="section-title">Para ti</h2>
          <div className="rows feed stagger">
            {items.map((it, i) => {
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
                <Link key={it.key} to={it.to} className="row" style={{ ['--i' as string]: i }}>
                  {body}
                </Link>
              ) : (
                <button key={it.key} className="row" style={{ ['--i' as string]: i }} onClick={it.onClick}>
                  {body}
                </button>
              )
            })}
          </div>
        </section>
      )}

      {tonight && (
        <section className="section">
          <div className="section-row">
            <h2 className="section-title">{watching && tonight.id === watching.id ? 'Siguen viendo' : 'Para esta noche'}</h2>
            {toWatch.length > 1 && (
              <button className="link small" onClick={() => setShuffle((n) => n + 1)}>
                <IconShuffle /> Otra idea
              </button>
            )}
          </div>
          <button className="tonight" key={tonight.id} onClick={() => setOpen({ movie: tonight })}>
            <Poster movie={tonight} />
            <span className="tonight-info">
              <strong>{tonight.title}</strong>
              <span>{[tonight.year, tonight.recommendedBy.length ? `idea de ${tonight.recommendedBy.map((p) => PEOPLE[p]).join(' y ')}` : null].filter(Boolean).join(' · ')}</span>
              {tonight.overview && <span className="tonight-text">{tonight.overview}</span>}
              <span className="tonight-cta">Ver ficha</span>
            </span>
          </button>
          <Link to="/ruleta" className="link small roulette-link">
            <IconDice /> ¿No se deciden? Giren la ruleta
          </Link>
        </section>
      )}

      <section className="section">
        <div className="section-row">
          <h2 className="section-title">La lista</h2>
          <Link to="/lista" className="link small">
            {pending.length > 4 ? `Ver las ${pending.length}` : 'Abrir'}
          </Link>
        </div>
        {pending.length === 0 ? (
          <Link to="/lista" className="mini-empty">
            <IconList /> Nada pendiente · agregar algo
          </Link>
        ) : (
          <div className="mini-list">
            {pending.slice(0, 4).map((it) => (
              <button key={it.id} className="mini-check" onClick={() => toggleListItem(it)}>
                <span className="check">
                  <IconCheck />
                </span>
                <span>{it.text}</span>
              </button>
            ))}
          </div>
        )}
      </section>

      {memory && (
        <section className="section">
          <h2 className="section-title">{memory.label}</h2>
          <button className="memory" onClick={() => memory.open && setOpen(memory.open)}>
            <img src={photoUrl(memory.photo.id, 'thumb')} alt="" />
            <span className="memory-cap">
              <strong>{memory.title}</strong>
              {memory.sub && <span>{memory.sub}</span>}
            </span>
          </button>
        </section>
      )}

      <section className="section">
        <h2 className="section-title">Este mes</h2>
        <div className="stat-tiles">
          <Link to="/peliculas" className="stat-tile">
            <b>{month.movies}</b>
            <span>{month.movies === 1 ? 'película' : 'películas'}</span>
          </Link>
          <Link to="/lugares" className="stat-tile">
            <b>{month.places}</b>
            <span>{month.places === 1 ? 'lugar' : 'lugares'}</span>
          </Link>
          <Link to="/nosotros?v=historia" className="stat-tile">
            <b>{month.moments}</b>
            <span>{month.moments === 1 ? 'recuerdo' : 'recuerdos'}</span>
          </Link>
        </div>
      </section>

      {quote && (
        <Link to="/frases" className="quote-sign">
          {quote.text}
        </Link>
      )}

      {writing && me && <LoveNoteSheet to={otherOf(me.user)} onClose={() => setWriting(false)} />}
      {account && <AccountSheet onClose={() => setAccount(false)} />}
      {open && 'movie' in open && <MovieSheet key={open.movie?.id ?? 'new'} movie={open.movie} onClose={() => setOpen(null)} />}
      {open && 'place' in open && <PlaceSheet key={open.place?.id ?? 'new'} place={open.place} onClose={() => setOpen(null)} />}
      {open && 'date' in open && <DateSheet key={open.date.id} item={open.date} isNew={!!open.isNew} onClose={() => setOpen(null)} />}
      {open && 'moment' in open && <MomentSheet key={open.moment.id} moment={open.moment} isNew={false} onClose={() => setOpen(null)} />}
    </div>
  )
}

function HeroCard({ first, days, title, sub, onClick }: { first: boolean; days: number; title: string; sub: string; onClick: () => void }) {
  const n = useCountUp(days, first ? 900 : 600)
  return (
    <button className={`hero-card${first ? ' first' : ''}`} role="listitem" onClick={onClick}>
      <span className="hero-label">{days === 0 ? 'Es hoy' : days === 1 ? 'Mañana' : 'Faltan'}</span>
      {days === 0 ? (
        <span className="countdown-heart">
          <IconHeart />
        </span>
      ) : days > 1 ? (
        <span className="countdown-num">
          <b>{n}</b>
          <span>días</span>
        </span>
      ) : null}
      <strong>{title}</strong>
      <small>{sub}</small>
    </button>
  )
}

function QuickTile({ icon, label, onClick, to, tone }: { icon: ReactNode; label: string; onClick?: () => void; to?: string; tone?: 'accent' }) {
  const body = (
    <>
      <span className="quick-ico">{icon}</span>
      <span>{label}</span>
    </>
  )
  return to ? (
    <Link to={to} className={`quick-tile${tone ? ` ${tone}` : ''}`}>
      {body}
    </Link>
  ) : (
    <button className={`quick-tile${tone ? ` ${tone}` : ''}`} onClick={onClick}>
      {body}
    </button>
  )
}

/** Una foto para recordar: primero algo que pasó un día como hoy en otro año; si no, una del día. */
function pickMemory(
  photos: Photo[],
  data: { movies: Movie[]; places: Place[]; dates: SpecialDate[]; moments: Moment[] },
): { photo: Photo; title: string; sub?: string; label: string; open: Open } | null {
  if (!photos.length) return null
  const info = (owner: string): { title: string; on: string | null; open: Open } | null => {
    const [kind, id] = owner.split(':')
    if (kind === 'moment') {
      const m = data.moments.find((x) => x.id === id)
      return m ? { title: m.title, on: m.happenedOn, open: { moment: m } } : null
    }
    if (kind === 'movie') {
      const m = data.movies.find((x) => x.id === id)
      return m ? { title: m.title, on: m.watchedOn, open: { movie: m } } : null
    }
    if (kind === 'place') {
      const p = data.places.find((x) => x.id === id)
      return p ? { title: p.name, on: p.visitedOn, open: { place: p } } : null
    }
    if (kind === 'date') {
      const d = data.dates.find((x) => x.id === id)
      return d ? { title: d.title, on: null, open: { date: d } } : null
    }
    return null
  }
  const now = new Date()
  const md = `${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
  const withInfo = photos.map((p) => ({ p, i: info(p.owner) })).filter((x): x is { p: Photo; i: NonNullable<ReturnType<typeof info>> } => !!x.i)
  if (!withInfo.length) return null
  const sameDay = withInfo.find((x) => x.i.on && x.i.on.slice(5) === md && x.i.on.slice(0, 4) !== String(now.getFullYear()))
  if (sameDay) {
    const years = now.getFullYear() - Number(sameDay.i.on!.slice(0, 4))
    return { photo: sameDay.p, title: sameDay.i.title, sub: years === 1 ? 'Hace un año' : `Hace ${years} años`, label: 'Un día como hoy', open: sameDay.i.open }
  }
  const pick = withInfo[dayIndex() % withInfo.length]
  return {
    photo: pick.p,
    title: pick.i.title,
    sub: pick.i.on ? parseDate(pick.i.on).toLocaleDateString('es', { day: 'numeric', month: 'long', year: 'numeric' }) : undefined,
    label: 'Un recuerdo',
    open: pick.i.open,
  }
}

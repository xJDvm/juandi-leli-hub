import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { DateSheet } from '../components/DateSheet'
import { MomentSheet, blankMoment } from '../components/MomentSheet'
import { MovieSheet } from '../components/MovieSheet'
import { PLACE_ICON, PlaceSheet } from '../components/PlaceSheet'
import { Poster } from '../components/Poster'
import { IconBook, IconCalendar, IconCamera, IconFilm, IconPin, IconPlus, IconQuote } from '../components/icons'
import { Empty, Fab } from '../components/ui'
import { addDays, daysBetween, fmtMonth, occurrencesIn, parseDate, startOfToday, toIso } from '../lib/dates'
import { avg, fmtScore } from '../lib/format'
import { photoUrl } from '../lib/photos'
import { useStore } from '../lib/store'
import { PEOPLE, placeLabel, type Moment, type Movie, type Photo, type Place, type SpecialDate } from '../lib/types'

type Kind = 'movie' | 'place' | 'moment' | 'date' | 'quote'
type Filter = 'all' | Kind
const FILTERS: { id: Filter; label: string }[] = [
  { id: 'all', label: 'Todo' },
  { id: 'movie', label: 'Películas' },
  { id: 'place', label: 'Lugares' },
  { id: 'moment', label: 'Recuerdos' },
  { id: 'date', label: 'Fechas' },
  { id: 'quote', label: 'Frases' },
]

type Open = { movie: Movie } | { place: Place } | { date: SpecialDate } | { moment: Moment; isNew: boolean } | null

interface Entry {
  key: string
  kind: Kind
  on: string // YYYY-MM-DD
  icon: ReactNode
  title: ReactNode
  sub?: string
  owner?: string
  movie?: Movie
  future?: boolean
  open: () => void
}

const monthFmt = new Intl.DateTimeFormat('es', { month: 'long', timeZone: 'UTC' })
const monthName = (ym: string) => {
  const s = monthFmt.format(new Date(`${ym}-01T00:00:00Z`))
  return s.charAt(0).toUpperCase() + s.slice(1)
}

function PlaceIcon({ place }: { place: Place }) {
  const Icon = PLACE_ICON[place.kind]
  return <Icon />
}

/**
 * "Historia" (pestaña de "Nosotros"): todo lo que han vivido en una línea de tiempo animada.
 * Arriba lo que viene; luego "hoy" y hacia abajo el pasado, del más reciente al más antiguo.
 * La línea se va llenando mientras bajan y cada momento entra al aparecer en pantalla.
 */
export function HistoryPanel() {
  const movies = useStore((s) => s.movies)
  const places = useStore((s) => s.places)
  const dates = useStore((s) => s.dates)
  const quotes = useStore((s) => s.quotes)
  const moments = useStore((s) => s.moments)
  const photos = useStore((s) => s.photos)
  const [open, setOpen] = useState<Open>(null)
  const [filter, setFilter] = useState<Filter>('all')
  const navigate = useNavigate()
  const root = useRef<HTMLDivElement>(null)
  const fill = useRef<HTMLDivElement>(null)

  const all = useMemo(() => {
    const today = startOfToday()
    const t = toIso(today)
    const list: Entry[] = []
    for (const m of moments)
      list.push({
        key: `mo-${m.id}`,
        kind: 'moment',
        on: m.happenedOn,
        icon: <IconCamera />,
        title: m.title,
        sub: m.notes ?? undefined,
        owner: `moment:${m.id}`,
        open: () => setOpen({ moment: m, isNew: false }),
      })
    for (const m of movies)
      if (m.status === 'vista' && m.watchedOn) {
        const a = avg([m.ratingJuandi, m.ratingLeli])
        list.push({
          key: `mv-${m.id}`,
          kind: 'movie',
          on: m.watchedOn,
          icon: <IconFilm />,
          title: m.title,
          sub: ['Vimos', a !== null ? `★ ${fmtScore(a)}` : null, placeLabel(m.place) || null].filter(Boolean).join(' · '),
          owner: `movie:${m.id}`,
          movie: m,
          open: () => setOpen({ movie: m }),
        })
      }
    for (const p of places)
      if (p.status === 'fuimos' && p.visitedOn) {
        const a = avg([p.ratingJuandi, p.ratingLeli])
        list.push({
          key: `pl-${p.id}`,
          kind: 'place',
          on: p.visitedOn,
          icon: <PlaceIcon place={p} />,
          title: p.name,
          sub: ['Fuimos', a !== null ? `★ ${fmtScore(a)}` : null, p.area].filter(Boolean).join(' · '),
          owner: `place:${p.id}`,
          open: () => setOpen({ place: p }),
        })
      }
    // Fechas: cada vez que se celebraron (hasta hoy) y lo que viene en los próximos 2 meses.
    for (const d of dates) {
      const from = parseDate(d.date)
      for (const on of occurrencesIn(d, from, addDays(today, 60))) {
        const iso = toIso(on)
        const years = d.repeats ? on.getFullYear() - from.getFullYear() : 0
        if (d.kind === 'cumple' && years === 0) continue // la fecha de nacimiento no es un momento de ustedes
        list.push({
          key: `dt-${d.id}-${iso}`,
          kind: 'date',
          on: iso,
          icon: <IconCalendar />,
          title: d.title,
          sub: years > 0 ? (d.kind === 'cumple' ? `Cumple ${years}` : `${years} ${years === 1 ? 'año' : 'años'}`) : d.repeats ? 'Aquí empezó todo' : 'Plan',
          owner: `date:${d.id}`,
          future: iso > t,
          open: () => setOpen({ date: d }),
        })
      }
    }
    for (const q of quotes)
      if (q.saidOn)
        list.push({
          key: `q-${q.id}`,
          kind: 'quote',
          on: q.saidOn,
          icon: <IconQuote />,
          title: `“${q.text}”`,
          sub: q.saidBy ? (q.saidBy === 'ambos' ? 'Los dos' : PEOPLE[q.saidBy]) : undefined,
          open: () => navigate('/nosotros?v=frases'),
        })
    return list.sort((a, b) => b.on.localeCompare(a.on))
  }, [movies, places, dates, quotes, moments, navigate])

  const list = filter === 'all' ? all : all.filter((e) => e.kind === filter)
  const upcoming = list.filter((e) => e.future).reverse() // la más cercana primero
  const past = list.filter((e) => !e.future)

  const byOwner = useMemo(() => {
    const m = new Map<string, Photo[]>()
    for (const p of photos) m.set(p.owner, [...(m.get(p.owner) ?? []), p])
    return m
  }, [photos])

  const counts = useMemo(
    () => ({
      movie: all.filter((e) => e.kind === 'movie').length,
      place: all.filter((e) => e.kind === 'place').length,
      moment: all.filter((e) => e.kind === 'moment').length,
    }),
    [all],
  )

  // Animación: cada momento entra al verse y la línea se llena con el scroll.
  useEffect(() => {
    const el = root.current
    if (!el) return
    const io = new IntersectionObserver(
      (entries) =>
        entries.forEach((en) => {
          if (en.isIntersecting) {
            en.target.classList.add('in')
            io.unobserve(en.target)
          }
        }),
      { rootMargin: '0px 0px -10% 0px' },
    )
    el.querySelectorAll('.story-node, .story-month').forEach((n) => io.observe(n))

    let raf = 0
    const onScroll = () => {
      cancelAnimationFrame(raf)
      raf = requestAnimationFrame(() => {
        const r = el.getBoundingClientRect()
        const p = Math.min(1, Math.max(0, (window.innerHeight * 0.6 - r.top) / r.height))
        fill.current?.style.setProperty('transform', `scaleY(${p})`)
      })
    }
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => {
      io.disconnect()
      window.removeEventListener('scroll', onScroll)
      cancelAnimationFrame(raf)
    }
  }, [list.length, filter])

  const newMoment = () => setOpen({ moment: blankMoment(), isNew: true })

  // Separadores de año y mes en el pasado.
  const rows: ({ t: 'year'; y: string } | { t: 'month'; ym: string } | { t: 'e'; e: Entry; i: number })[] = []
  let lastY = String(new Date().getFullYear())
  let lastM = ''
  past.forEach((e, i) => {
    const y = e.on.slice(0, 4)
    const ym = e.on.slice(0, 7)
    if (y !== lastY) rows.push({ t: 'year', y })
    if (ym !== lastM) rows.push({ t: 'month', ym })
    lastY = y
    lastM = ym
    rows.push({ t: 'e', e, i })
  })

  return (
    <>
      <div className="story-stats">
        <span>
          <IconFilm /> <b>{counts.movie}</b> películas
        </span>
        <span>
          <IconPin /> <b>{counts.place}</b> lugares
        </span>
        <span>
          <IconCamera /> <b>{counts.moment}</b> recuerdos
        </span>
      </div>

      <div className="chips scroll story-filters">
        {FILTERS.map((f) => (
          <button key={f.id} className={`chip ${filter === f.id ? 'on' : ''}`} onClick={() => setFilter(f.id)}>
            {f.label}
          </button>
        ))}
      </div>

      {list.length === 0 ? (
        <Empty
          icon={<IconBook />}
          text="Aquí se arma solita su historia: lo que vean, a donde vayan y los recuerdos que guarden."
          action="Guardar un recuerdo"
          onAction={newMoment}
        />
      ) : (
        <div className="story" ref={root} key={filter}>
          <div className="story-line">
            <div className="story-fill" ref={fill} />
          </div>

          {upcoming.length > 0 && (
            <>
              <h3 className="story-month in">Lo que viene</h3>
              {upcoming.map((e, i) => (
                <StoryNode key={e.key} e={e} i={i} photos={[]} />
              ))}
            </>
          )}

          <div className="story-today">
            <span>Hoy</span>
          </div>

          {rows.map((r) =>
            r.t === 'year' ? (
              <div key={`y-${r.y}`} className="story-year">
                {r.y}
              </div>
            ) : r.t === 'month' ? (
              <h3 key={`m-${r.ym}`} className="story-month">
                {monthName(r.ym)}
              </h3>
            ) : (
              <StoryNode key={r.e.key} e={r.e} i={r.i} photos={r.e.owner ? (byOwner.get(r.e.owner) ?? []) : []} />
            ),
          )}

          <div className="story-start">
            <span>El comienzo</span>
          </div>
        </div>
      )}

      <Fab label="Guardar un recuerdo" onClick={newMoment}>
        <IconPlus />
      </Fab>

      {open && 'movie' in open && <MovieSheet key={open.movie.id} movie={open.movie} onClose={() => setOpen(null)} />}
      {open && 'place' in open && <PlaceSheet key={open.place.id} place={open.place} onClose={() => setOpen(null)} />}
      {open && 'date' in open && <DateSheet key={open.date.id} item={open.date} isNew={false} onClose={() => setOpen(null)} />}
      {open && 'moment' in open && <MomentSheet key={open.moment.id} moment={open.moment} isNew={open.isNew} onClose={() => setOpen(null)} />}
    </>
  )
}

function StoryNode({ e, i, photos }: { e: Entry; i: number; photos: Photo[] }) {
  const d = parseDate(e.on)
  const left = daysBetween(startOfToday(), d)
  return (
    <button className={`story-node kind-${e.kind}${e.future ? ' future' : ''}`} style={{ ['--i' as string]: i % 4 }} onClick={e.open}>
      <span className="story-badge">{e.icon}</span>
      <span className="story-card">
        {e.movie && <Poster movie={e.movie} className="story-poster" />}
        <span className="story-body">
          <span className="story-date">
            {d.getDate()} {fmtMonth(d)}
            {e.future && ` · en ${left} ${left === 1 ? 'día' : 'días'}`}
          </span>
          <strong>{e.title}</strong>
          {e.sub && <span className="story-sub">{e.sub}</span>}
          {photos.length > 0 && (
            <span className="story-pics">
              {photos.slice(0, 3).map((p) => (
                <img key={p.id} src={photoUrl(p.id, 'thumb')} alt="" loading="lazy" />
              ))}
              {photos.length > 3 && <span>+{photos.length - 3}</span>}
            </span>
          )}
        </span>
      </span>
    </button>
  )
}

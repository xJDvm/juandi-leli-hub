import { useMemo, useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { DateSheet } from '../components/DateSheet'
import { MomentSheet, blankMoment } from '../components/MomentSheet'
import { MovieSheet } from '../components/MovieSheet'
import { PLACE_ICON, PlaceSheet } from '../components/PlaceSheet'
import { IconBook, IconCalendar, IconCamera, IconFilm, IconPlus, IconQuote } from '../components/icons'
import { Empty, PageHead } from '../components/ui'
import { photoUrl } from '../lib/photos'
import { avg, fmtScore, today } from '../lib/format'
import { useStore } from '../lib/store'
import { PEOPLE, type Moment, type Movie, type Place, type SpecialDate, placeLabel } from '../lib/types'

type Open = { movie: Movie } | { place: Place } | { date: SpecialDate } | { moment: Moment; isNew: boolean } | null

interface Entry {
  key: string
  on: string // YYYY-MM-DD
  icon: ReactNode
  title: ReactNode
  sub?: string
  owner?: string
  open: () => void
}

const monthFmt = new Intl.DateTimeFormat('es', { month: 'long', year: 'numeric', timeZone: 'UTC' })
const monthLabel = (ym: string) => {
  const s = monthFmt.format(new Date(`${ym}-01T00:00:00Z`))
  return s.charAt(0).toUpperCase() + s.slice(1)
}

function PlaceIcon({ place }: { place: Place }) {
  const Icon = PLACE_ICON[place.kind]
  return <Icon />
}

/** "Nuestra historia": todo lo vivido en orden, agrupado por mes. */
export function Timeline() {
  const movies = useStore((s) => s.movies)
  const places = useStore((s) => s.places)
  const dates = useStore((s) => s.dates)
  const quotes = useStore((s) => s.quotes)
  const moments = useStore((s) => s.moments)
  const photos = useStore((s) => s.photos)
  const [open, setOpen] = useState<Open>(null)
  const navigate = useNavigate()

  const groups = useMemo(() => {
    const t = today()
    const list: Entry[] = []
    for (const m of moments)
      list.push({
        key: `mo-${m.id}`,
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
          on: m.watchedOn,
          icon: <IconFilm />,
          title: (
            <>
              Vimos <em>{m.title}</em>
            </>
          ),
          sub: [a !== null ? `★ ${fmtScore(a)}` : null, placeLabel(m.place)].filter(Boolean).join(' · ') || undefined,
          owner: `movie:${m.id}`,
          open: () => setOpen({ movie: m }),
        })
      }
    for (const p of places)
      if (p.status === 'fuimos' && p.visitedOn) {
        const a = avg([p.ratingJuandi, p.ratingLeli])
        list.push({
          key: `pl-${p.id}`,
          on: p.visitedOn,
          icon: <PlaceIcon place={p} />,
          title: (
            <>
              Fuimos a <em>{p.name}</em>
            </>
          ),
          sub: [a !== null ? `★ ${fmtScore(a)}` : null, p.area].filter(Boolean).join(' · ') || undefined,
          owner: `place:${p.id}`,
          open: () => setOpen({ place: p }),
        })
      }
    // Planes que ya pasaron y el día en que empezó lo nuestro (no los cumpleaños: esa fecha es el nacimiento).
    for (const d of dates)
      if (d.date <= t && (!d.repeats || d.kind === 'aniversario'))
        list.push({
          key: `dt-${d.id}`,
          on: d.date,
          icon: <IconCalendar />,
          title: d.title,
          sub: d.repeats ? 'Aquí empezó' : undefined,
          owner: `date:${d.id}`,
          open: () => setOpen({ date: d }),
        })
    for (const q of quotes)
      if (q.saidOn)
        list.push({
          key: `q-${q.id}`,
          on: q.saidOn,
          icon: <IconQuote />,
          title: `“${q.text}”`,
          sub: q.saidBy ? (q.saidBy === 'ambos' ? 'Los dos' : PEOPLE[q.saidBy]) : undefined,
          open: () => navigate('/frases'),
        })
    list.sort((a, b) => b.on.localeCompare(a.on))
    const byMonth = new Map<string, Entry[]>()
    for (const e of list) {
      const ym = e.on.slice(0, 7)
      byMonth.set(ym, [...(byMonth.get(ym) ?? []), e])
    }
    return [...byMonth.entries()]
  }, [movies, places, dates, quotes, moments, navigate])

  const thumbs = (owner?: string) => (owner ? photos.filter((p) => p.owner === owner).slice(0, 4) : [])

  return (
    <>
      <PageHead title="Nuestra historia" back>
        <button className="icon-btn" onClick={() => setOpen({ moment: blankMoment(), isNew: true })} aria-label="Guardar un recuerdo">
          <IconPlus />
        </button>
      </PageHead>

      {groups.length === 0 ? (
        <Empty
          icon={<IconBook />}
          text="Aquí se arma solita su historia: lo que vean, a donde vayan y los recuerdos que guarden."
          action="Guardar un recuerdo"
          onAction={() => setOpen({ moment: blankMoment(), isNew: true })}
        />
      ) : (
        groups.map(([ym, entries]) => (
          <section className="section timeline-month" key={ym}>
            <h2 className="section-title">{monthLabel(ym)}</h2>
            <div className="rows feed">
              {entries.map((e) => {
                const pics = thumbs(e.owner)
                return (
                  <button key={e.key} className="row tl-row" onClick={e.open}>
                    <span className="tl-day">{Number(e.on.slice(8, 10))}</span>
                    <span className="row-main">
                      <strong>{e.title}</strong>
                      {e.sub && <span className="tl-sub">{e.sub}</span>}
                      {pics.length > 0 && (
                        <span className="tl-photos">
                          {pics.map((p) => (
                            <img key={p.id} src={photoUrl(p.id)} alt="" loading="lazy" />
                          ))}
                        </span>
                      )}
                    </span>
                    <span className="row-ico">{e.icon}</span>
                  </button>
                )
              })}
            </div>
          </section>
        ))
      )}

      {open && 'movie' in open && <MovieSheet key={open.movie.id} movie={open.movie} onClose={() => setOpen(null)} />}
      {open && 'place' in open && <PlaceSheet key={open.place.id} place={open.place} onClose={() => setOpen(null)} />}
      {open && 'date' in open && <DateSheet key={open.date.id} item={open.date} isNew={false} onClose={() => setOpen(null)} />}
      {open && 'moment' in open && <MomentSheet key={open.moment.id} moment={open.moment} isNew={open.isNew} onClose={() => setOpen(null)} />}
    </>
  )
}

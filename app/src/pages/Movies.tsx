import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { MovieSheet } from '../components/MovieSheet'
import { PosterQueue } from '../components/PosterQueue'
import { Poster, hasImage } from '../components/Poster'
import { IconDice, IconFilm, IconPlus } from '../components/icons'
import { Empty, PageHead } from '../components/ui'
import { avg, fmtScore, formatDate } from '../lib/format'
import { useStore } from '../lib/store'
import type { Movie } from '../lib/types'

type Tab = 'por_ver' | 'vista'

const norm = (s: string) => s.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase()
/** El buscador solo aparece cuando la lista ya es larga. */
const SEARCH_FROM = 12

export function Movies() {
  const movies = useStore((s) => s.movies)
  const [tab, setTab] = useState<Tab>('por_ver')
  const [query, setQuery] = useState('')
  const [open, setOpen] = useState<Movie | null | 'new'>(null)
  const [queue, setQueue] = useState(false)
  const backend = useStore((s) => s.backend)
  const noPoster = movies.filter((m) => !m.posterUrl)

  const { pending, seen } = useMemo(
    () => ({
      pending: movies
        .filter((m) => m.status !== 'vista')
        .sort((a, b) => (a.status === 'viendo' ? -1 : 0) - (b.status === 'viendo' ? -1 : 0) || b.createdAt.localeCompare(a.createdAt)),
      seen: movies.filter((m) => m.status === 'vista').sort((a, b) => (b.watchedOn ?? '').localeCompare(a.watchedOn ?? '')),
    }),
    [movies],
  )

  const all = tab === 'por_ver' ? pending : seen
  const q = norm(query.trim())
  const list = q ? all.filter((m) => norm(m.title).includes(q)) : all

  return (
    <>
      <PageHead title="Películas">
        <Link to="/ruleta?w=movies" className="icon-btn" aria-label="Decidir con la ruleta">
          <IconDice />
        </Link>
        <button className="icon-btn" onClick={() => setOpen('new')} aria-label="Agregar película">
          <IconPlus />
        </button>
      </PageHead>

      <div className="segmented slider" role="tablist" style={{ ['--i' as string]: tab === 'por_ver' ? 0 : 1, ['--n' as string]: 2 }}>
        <button role="tab" aria-selected={tab === 'por_ver'} className={tab === 'por_ver' ? 'on' : ''} onClick={() => setTab('por_ver')}>
          Por ver<span className="count">{pending.length}</span>
        </button>
        <button role="tab" aria-selected={tab === 'vista'} className={tab === 'vista' ? 'on' : ''} onClick={() => setTab('vista')}>
          Vistas<span className="count">{seen.length}</span>
        </button>
      </div>

      {backend === 'api' && noPoster.length > 0 && (
        <button className="link poster-cta" onClick={() => setQueue(true)}>
          {noPoster.length === 1 ? '1 película sin portada' : `${noPoster.length} películas sin portada`} · Agregar portadas
        </button>
      )}

      {all.length > SEARCH_FROM && (
        <input className="input search" type="search" placeholder="Buscar…" value={query} onChange={(e) => setQuery(e.target.value)} />
      )}

      {list.length === 0 ? (
        query ? (
          <Empty text="Nada con ese nombre." />
        ) : tab === 'por_ver' ? (
          <Empty icon={<IconFilm />} text="La lista está vacía. ¿Qué quieren ver?" action="Agregar película" onAction={() => setOpen('new')} />
        ) : (
          <Empty icon={<IconFilm />} text="La primera que vean juntos aparecerá aquí." />
        )
      ) : (
        <div className="grid">
          {list.map((m) => {
            const a = avg([m.ratingJuandi, m.ratingLeli])
            const meta =
              m.status === 'vista' ? [a !== null ? `★ ${fmtScore(a)}` : null, formatDate(m.watchedOn)].filter(Boolean).join(' · ') : null
            return (
              <button key={m.id} className="card" onClick={() => setOpen(m)} aria-label={[m.title, meta].filter(Boolean).join(', ')}>
                <Poster movie={m} badge={m.status === 'viendo' ? 'Viendo' : undefined} />
                {/* En las portadas generadas el título ya está dibujado. */}
                {hasImage(m) && <div className="card-title">{m.title}</div>}
                {meta && <div className="card-meta">{meta}</div>}
              </button>
            )
          })}
        </div>
      )}

      {tab === 'vista' && seen.length > 0 && (
        <div className="foot-link">
          <Link to="/stats" className="link">
            Ver nuestras estadísticas
          </Link>
        </div>
      )}

      {queue && <PosterQueue movies={noPoster} onClose={() => setQueue(false)} />}
      {open && (
        <MovieSheet key={open === 'new' ? 'new' : open.id} movie={open === 'new' ? null : open} initialStatus={tab} onClose={() => setOpen(null)} />
      )}
    </>
  )
}

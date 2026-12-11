import { useRef, useState } from 'react'
import { Sheet } from './Sheet'
import { PosterSearch } from './PosterSearch'
import { notify, saveMovie } from '../lib/store'
import type { Movie } from '../lib/types'

/** Pasa por las películas sin portada, una por una: tocar la correcta o saltar. */
export function PosterQueue({ movies, onClose }: { movies: Movie[]; onClose: () => void }) {
  const [queue] = useState(movies)
  const [i, setI] = useState(0)
  const [done, setDone] = useState(0)
  const closeRef = useRef<(() => void) | null>(null)
  const m = queue[i]

  const next = (added: boolean) => {
    const total = done + (added ? 1 : 0)
    setDone(total)
    if (i + 1 >= queue.length) {
      ;(closeRef.current ?? onClose)()
      notify(total ? `${total} ${total === 1 ? 'portada agregada' : 'portadas agregadas'}` : 'Listo')
    } else setI(i + 1)
  }

  if (!m) return null
  return (
    <Sheet title={`Portadas · ${i + 1} de ${queue.length}`} onClose={onClose} closeRef={closeRef}>
      <p className="poster-queue-title">
        {m.title}
        {m.year && <span className="muted"> · {m.year}</span>}
      </p>
      <PosterSearch
        key={m.id}
        query={m.title}
        movieId={m.id}
        selected={null}
        onPick={(r) => {
          saveMovie({
            ...m,
            posterUrl: r.posterUrl ?? null,
            year: m.year ?? r.year ?? null,
            tmdbId: r.tmdbId ?? m.tmdbId,
            overview: m.overview ?? r.overview ?? null,
          })
          next(true)
        }}
      />
      <div className="sheet-actions">
        <div className="links">
          <button className="link" onClick={() => next(false)}>
            Saltar
          </button>
        </div>
      </div>
    </Sheet>
  )
}

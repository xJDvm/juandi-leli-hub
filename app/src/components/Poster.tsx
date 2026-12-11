import { useState } from 'react'
import type { Movie } from '../lib/types'

/** Mismo título → mismo diseño, para que cada portada sin imagen se reconozca. */
export const hasImage = (m: Movie) => !!m.posterUrl

function variant(title: string) {
  let h = 0
  for (const c of title) h = (h * 31 + c.charCodeAt(0)) >>> 0
  return h % 3
}

export function Poster({ movie, className = '', badge }: { movie: Movie; className?: string; badge?: string }) {
  const [failed, setFailed] = useState(false)
  const [loaded, setLoaded] = useState(false)
  const showImg = movie.posterUrl && !failed
  return (
    <div className={`poster ${className}`}>
      {showImg ? (
        <img
          src={movie.posterUrl!}
          alt=""
          loading="lazy"
          className={loaded ? 'loaded' : ''}
          onLoad={() => setLoaded(true)}
          onError={() => setFailed(true)}
        />
      ) : (
        <div className={`poster-fallback art-${variant(movie.title)}`}>
          <span className="poster-title">{movie.title}</span>
          {movie.year && <span className="poster-year">{movie.year}</span>}
        </div>
      )}
      {badge && <span className="poster-badge">{badge}</span>}
    </div>
  )
}

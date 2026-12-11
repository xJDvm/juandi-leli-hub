import { useEffect, useRef, useState } from 'react'
import { IconCamera } from './icons'
import { photoUrl, uploadPhoto } from '../lib/photos'
import { useStore } from '../lib/store'
import { searchMovies, smallPoster, type TmdbResult } from '../lib/tmdb'

/**
 * Portadas para elegir con un toque, más "Subir foto" (una foto del póster o un pantallazo).
 * onPick recibe solo lo que hay que cambiar en la película.
 */
export function PosterSearch({
  query,
  movieId,
  selected,
  onPick,
}: {
  query: string
  movieId: string
  selected: string | null
  onPick: (patch: Partial<TmdbResult>) => void
}) {
  const backend = useStore((s) => s.backend)
  const [results, setResults] = useState<TmdbResult[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [uploading, setUploading] = useState(false)
  const input = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (query.trim().length < 2) return
    const ctrl = new AbortController()
    // Se espera a que dejen de escribir: Wikipedia limita las búsquedas.
    const t = setTimeout(() => {
      searchMovies(query, ctrl.signal)
        .then((r) => {
          setResults(r)
          setError(null)
        })
        .catch((e) => e.name !== 'AbortError' && setError((e as Error).message))
    }, 650)
    return () => {
      clearTimeout(t)
      ctrl.abort()
    }
  }, [query])

  const upload = async (file: File | undefined) => {
    if (!file) return
    setUploading(true)
    setError(null)
    try {
      const photo = await uploadPhoto(`poster:${movieId}`, file)
      onPick({ posterUrl: photoUrl(photo.id, 'full') })
    } catch (e) {
      setError(e instanceof TypeError ? 'Sin conexión.' : (e as Error).message)
    } finally {
      setUploading(false)
      if (input.current) input.current.value = ''
    }
  }

  if (backend !== 'api') return null

  return (
    <div className="poster-search">
      <div className="poster-picks">
        {results?.map((r) => (
          <button
            type="button"
            key={r.posterUrl}
            className={`poster-pick${selected === r.posterUrl ? ' on' : ''}`}
            onClick={() => onPick(r)}
            aria-label={`${r.title}${r.year ? `, ${r.year}` : ''}`}
          >
            <img src={smallPoster(r.posterUrl!)} alt="" loading="lazy" />
            <span>{r.year ?? r.title}</span>
          </button>
        ))}
        <label className="poster-pick upload">
          {uploading ? <span className="muted small">Subiendo…</span> : <IconCamera />}
          <span>Subir foto</span>
          <input ref={input} type="file" accept="image/*" hidden onChange={(e) => void upload(e.target.files?.[0])} />
        </label>
      </div>
      <p className={error ? 'field-hint' : 'poster-hint'}>
        {error ?? (results === null ? 'Buscando portadas…' : results.length ? 'Toca la portada correcta.' : 'No encontramos portadas: sube una foto del póster.')}
      </p>
    </div>
  )
}

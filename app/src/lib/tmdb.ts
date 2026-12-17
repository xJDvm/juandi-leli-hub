/**
 * Búsqueda de portadas a través de /api/tmdb: TMDB si hay token en Cloudflare (TMDB_TOKEN),
 * si no, Wikipedia (sin clave). Sin API (npm run dev) no se muestra la búsqueda.
 */
import { apiFetch } from './http'

export interface TmdbResult {
  tmdbId: number | null
  title: string
  year: number | null
  overview: string | null
  posterUrl: string | null
}

let available = true

export const tmdbAvailable = () => available

/** Al abrir la app: averigua si hay API, para no mostrar la búsqueda si no. */
export async function probeTmdb() {
  try {
    const res = await apiFetch('tmdb?q=', { redirect: 'manual' })
    available = res.ok && !!res.headers.get('content-type')?.includes('application/json')
  } catch {
    // sin internet: se deja como está
  }
}

export async function searchMovies(query: string, signal?: AbortSignal): Promise<TmdbResult[]> {
  if (!available || query.trim().length < 2) return []
  const res = await apiFetch(`tmdb?q=${encodeURIComponent(query.trim())}`, { signal, redirect: 'manual' })
  if (!res.headers.get('content-type')?.includes('application/json')) {
    available = false // sin API: no volver a intentar en esta sesión
    return []
  }
  const data = await res.json()
  if (!res.ok) throw new Error(data?.error ?? `Error ${res.status}`)
  return (data as { results: TmdbResult[] }).results.filter((r) => r.posterUrl)
}

/** Miniatura para la lista de opciones (TMDB tiene tamaños; Wikipedia ya viene a 500 px). */
export const smallPoster = (url: string) => url.replace('/t/p/w500/', '/t/p/w185/')

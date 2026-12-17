import { API_VERSION, API_VERSION_HEADER } from '../../shared/legacy'

/**
 * Única puerta a /api: cookie de sesión (mismo origen) y la versión del formato. Sin esa
 * cabecera el servidor trataría a la app como una copia antigua (ver shared/legacy.ts).
 */
export function apiFetch(path: string, init: RequestInit = {}): Promise<Response> {
  const headers = new Headers(init.headers)
  headers.set(API_VERSION_HEADER, API_VERSION)
  return fetch(`/api/${path}`, { ...init, headers, credentials: 'same-origin' })
}

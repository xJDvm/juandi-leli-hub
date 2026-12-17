/**
 * Clientes instalados antes de la migración 0009 (ver shared/legacy.ts).
 * Se reconocen porque no mandan `x-api-version: 2`: se les traduce el cuerpo de la petición al
 * formato actual y la respuesta JSON al formato que esperan. Las demás rutas no cambian.
 */
import { API_VERSION, API_VERSION_HEADER, fromLegacy, toLegacy } from '../shared/legacy'

export const isLegacyClient = (request: Request) => request.headers.get(API_VERSION_HEADER) !== API_VERSION

const isJson = (headers: Headers) => headers.get('content-type')?.includes('application/json') ?? false

/** Petición con cuerpo JSON en el formato antiguo → misma petición en el formato actual. */
export async function upgradeRequest(request: Request): Promise<Request> {
  if (request.method === 'GET' || request.method === 'HEAD' || !isJson(request.headers)) return request
  const text = await request.text()
  let body: string = text
  try {
    body = JSON.stringify(fromLegacy(JSON.parse(text)))
  } catch {
    // JSON inválido: se pasa tal cual y la ruta responde el error de siempre.
  }
  const headers = new Headers(request.headers)
  headers.delete('content-length')
  return new Request(request.url, { method: request.method, headers, body })
}

/** Respuesta JSON en el formato actual → formato antiguo. Fotos y otras respuestas no cambian. */
export async function downgradeResponse(response: Response): Promise<Response> {
  if (!isJson(response.headers)) return response
  const data: unknown = await response.json()
  const headers = new Headers(response.headers)
  headers.delete('content-length')
  return new Response(JSON.stringify(toLegacy(data)), { status: response.status, headers })
}

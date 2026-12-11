/**
 * Fotos de recuerdos. Se comprimen en el teléfono (JPEG, 1600 px y miniatura de 480 px) y se suben
 * a R2 por /api/photos. No pasan por la cola: necesitan internet.
 */
import { addPhotoLocal, currentUser, getState, notify, removePhotoLocal } from './store'
import type { Photo } from './types'

export const photoUrl = (id: string, size: 'full' | 'thumb' = 'thumb') => `/api/photos/${id}/${size}`

async function decode(file: File): Promise<ImageBitmap | HTMLImageElement> {
  try {
    return await createImageBitmap(file, { imageOrientation: 'from-image' })
  } catch {
    // Safari viejo: se decodifica con <img>.
    const url = URL.createObjectURL(file)
    try {
      const img = new Image()
      img.src = url
      await img.decode()
      return img
    } finally {
      URL.revokeObjectURL(url)
    }
  }
}

function resize(src: ImageBitmap | HTMLImageElement, max: number, quality: number): Promise<{ blob: Blob; w: number; h: number }> {
  const sw = 'naturalWidth' in src ? src.naturalWidth : src.width
  const sh = 'naturalHeight' in src ? src.naturalHeight : src.height
  const scale = Math.min(1, max / Math.max(sw, sh))
  const w = Math.round(sw * scale)
  const h = Math.round(sh * scale)
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')!
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(src, 0, 0, w, h)
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve({ blob: b, w, h }) : reject(new Error('No se pudo leer la foto'))), 'image/jpeg', quality),
  )
}

export async function uploadPhoto(owner: string, file: File): Promise<Photo> {
  const img = await decode(file)
  const full = await resize(img, 1600, 0.82)
  const thumb = await resize(img, 480, 0.74)
  if ('close' in img) img.close()
  const id = crypto.randomUUID()
  const form = new FormData()
  form.set('owner', owner)
  form.set('width', String(full.w))
  form.set('height', String(full.h))
  form.set('full', full.blob, 'full.jpg')
  form.set('thumb', thumb.blob, 'thumb.jpg')
  const res = await fetch(`/api/photos/${id}`, { method: 'POST', body: form, credentials: 'same-origin' })
  const data = await res.json().catch(() => null)
  if (!res.ok) throw new Error(data?.error ?? `Error ${res.status}`)
  const photo: Photo = data.photo ?? { id, owner, width: full.w, height: full.h, createdBy: currentUser(), createdAt: new Date().toISOString() }
  addPhotoLocal(photo)
  return photo
}

/** Se quita al instante; el borrado real espera unos segundos por si tocan "Deshacer". */
export function deletePhoto(photo: Photo) {
  removePhotoLocal(photo.id)
  let undone = false
  const timer = window.setTimeout(() => {
    if (!undone) void fetch(`/api/photos/${photo.id}`, { method: 'DELETE', credentials: 'same-origin' })
  }, 5500)
  notify('Foto borrada', () => {
    undone = true
    window.clearTimeout(timer)
    addPhotoLocal(photo)
  })
}

export const photosOf = (owner: string) => getState().photos.filter((p) => p.owner === owner)

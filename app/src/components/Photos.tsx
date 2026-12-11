import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { IconCamera, IconClose } from './icons'
import { deletePhoto, photoUrl, uploadPhoto } from '../lib/photos'
import { useStore } from '../lib/store'
import type { Photo } from '../lib/types'

/** Visor a pantalla completa: tocar a los lados para pasar, la X para cerrar. */
function Viewer({ photos, start, onClose }: { photos: Photo[]; start: number; onClose: () => void }) {
  const [i, setI] = useState(start)
  const p = photos[Math.min(i, photos.length - 1)]
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
      if (e.key === 'ArrowRight') setI((x) => Math.min(photos.length - 1, x + 1))
      if (e.key === 'ArrowLeft') setI((x) => Math.max(0, x - 1))
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [photos.length, onClose])
  if (!p) return null
  return createPortal(
    <div className="viewer" role="dialog" aria-label="Foto">
      <img src={photoUrl(p.id, 'full')} alt="" onClick={(e) => {
        const x = e.nativeEvent.offsetX / (e.currentTarget.clientWidth || 1)
        setI((n) => (x > 0.5 ? Math.min(photos.length - 1, n + 1) : Math.max(0, n - 1)))
      }} />
      <div className="viewer-bar">
        <span>{photos.length > 1 ? `${i + 1} de ${photos.length}` : ''}</span>
        <button
          className="link danger"
          onClick={() => {
            onClose()
            deletePhoto(p)
          }}
        >
          Borrar foto
        </button>
        <button className="icon-btn" onClick={onClose} aria-label="Cerrar">
          <IconClose />
        </button>
      </div>
    </div>,
    document.body,
  )
}

/** Fila de fotos de un recuerdo, con el botón para agregar. owner = "movie:<id>"… */
export function PhotoStrip({ owner, title }: { owner: string; title?: string }) {
  const all = useStore((s) => s.photos)
  const backend = useStore((s) => s.backend)
  const photos = all.filter((p) => p.owner === owner)
  const [uploading, setUploading] = useState(0)
  const [error, setError] = useState<string | null>(null)
  const [open, setOpen] = useState<number | null>(null)
  const input = useRef<HTMLInputElement>(null)
  const canAdd = backend === 'api'

  if (!photos.length && !canAdd) return null

  const pick = async (files: FileList | null) => {
    if (!files?.length) return
    setError(null)
    const list = [...files].slice(0, 12 - photos.length)
    setUploading(list.length)
    for (const f of list) {
      try {
        await uploadPhoto(owner, f)
      } catch (e) {
        setError(e instanceof TypeError ? 'Sin conexión: las fotos necesitan internet.' : (e as Error).message)
      }
      setUploading((n) => n - 1)
    }
    if (input.current) input.current.value = ''
  }

  return (
    <div className="photos">
      {title && photos.length > 0 && <h3 className="section-title">{title}</h3>}
      <div className="photo-strip">
        {photos.map((p, i) => (
          <button key={p.id} className="photo-thumb" onClick={() => setOpen(i)} aria-label={`Ver foto ${i + 1}`}>
            <img src={photoUrl(p.id)} alt="" loading="lazy" />
          </button>
        ))}
        {Array.from({ length: uploading }, (_, i) => (
          <span key={`u${i}`} className="photo-thumb uploading" aria-label="Subiendo foto" />
        ))}
        {canAdd && photos.length + uploading < 12 && (
          <label className={`photo-add${photos.length || uploading ? '' : ' wide'}`}>
            <IconCamera />
            {!photos.length && !uploading && <span>Agregar fotos</span>}
            <input ref={input} type="file" accept="image/*" multiple hidden onChange={(e) => void pick(e.target.files)} />
          </label>
        )}
      </div>
      {error && <p className="field-hint">{error}</p>}
      {open !== null && <Viewer photos={photos} start={open} onClose={() => setOpen(null)} />}
    </div>
  )
}

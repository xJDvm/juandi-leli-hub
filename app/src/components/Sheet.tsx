import { useCallback, useEffect, useRef, useState, type PointerEvent, type ReactNode, type RefObject } from 'react'
import { IconClose } from './icons'

const EXIT_MS = 220
const reduceMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

/**
 * Hoja inferior al estilo iOS: entra desde abajo, sale con animación y se puede cerrar
 * arrastrándola hacia abajo desde la barra superior (basta un gesto rápido).
 */
export function Sheet({
  title,
  onClose,
  closeRef,
  children,
}: {
  title: string
  onClose: () => void
  /** Recibe la función que cierra con animación, para usarla al guardar o borrar. */
  closeRef?: RefObject<(() => void) | null>
  children: ReactNode
}) {
  const [closing, setClosing] = useState(false)
  const sheet = useRef<HTMLDivElement>(null)
  const drag = useRef<{ y: number; t: number; dy: number } | null>(null)

  const close = useCallback(() => {
    if (closing) return
    if (reduceMotion()) return onClose()
    setClosing(true)
    window.setTimeout(onClose, EXIT_MS)
  }, [closing, onClose])

  useEffect(() => {
    if (closeRef) closeRef.current = close
  }, [close, closeRef])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && close()
    document.addEventListener('keydown', onKey)
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = prev
    }
  }, [close])

  const onDown = (e: PointerEvent) => {
    if (drag.current || (e.target as HTMLElement).closest('button')) return
    drag.current = { y: e.clientY, t: performance.now(), dy: 0 }
    ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
    sheet.current!.style.transition = 'none'
  }
  const onMove = (e: PointerEvent) => {
    if (!drag.current) return
    const dy = e.clientY - drag.current.y
    drag.current.dy = dy
    // Hacia arriba ofrece resistencia en vez de un tope seco.
    sheet.current!.style.transform = `translateY(${dy > 0 ? dy : dy / 6}px)`
  }
  const onUp = () => {
    const d = drag.current
    if (!d) return
    drag.current = null
    const el = sheet.current!
    el.style.transition = ''
    const velocity = d.dy / (performance.now() - d.t)
    // Al cerrar se conserva la posición arrastrada: la animación de salida parte de ahí.
    if (d.dy > el.offsetHeight * 0.3 || (d.dy > 10 && velocity > 0.5)) close()
    else el.style.transform = ''
  }

  return (
    <div className={`sheet-backdrop${closing ? ' closing' : ''}`} onClick={close}>
      <div ref={sheet} className="sheet" role="dialog" aria-modal="true" aria-label={title} onClick={(e) => e.stopPropagation()}>
        <div className="sheet-drag" onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp}>
          <div className="sheet-grip" />
          <div className="sheet-head">
            <h2>{title}</h2>
            <button className="icon-btn" onClick={close} aria-label="Cerrar">
              <IconClose />
            </button>
          </div>
        </div>
        {children}
      </div>
    </div>
  )
}

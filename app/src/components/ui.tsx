import type { ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { useNavigate } from 'react-router-dom'
import { IconBack } from './icons'
import { dismissToast, useStore } from '../lib/store'

/** Cabecera de página: título (y "volver" a la izquierda en subpáginas) con acciones a la derecha. */
export function PageHead({ title, back, big, children }: { title: string; back?: boolean; big?: boolean; children?: ReactNode }) {
  const navigate = useNavigate()
  return (
    <header className="head">
      {back && (
        <button className="icon-btn back" onClick={() => (window.history.state?.idx > 0 ? navigate(-1) : navigate('/'))} aria-label="Volver">
          <IconBack />
        </button>
      )}
      <h1 className={`title${big ? ' big' : ''}`}>{title}</h1>
      {children && <div className="head-actions">{children}</div>}
    </header>
  )
}

/** Estado vacío: un ícono tenue, una frase y (si aplica) una acción. */
export function Empty({ icon, text, action, onAction }: { icon?: ReactNode; text: string; action?: string; onAction?: () => void }) {
  return (
    <div className="empty">
      {icon}
      <p>{text}</p>
      {action && onAction && (
        <button className="btn ghost" onClick={onAction}>
          {action}
        </button>
      )}
    </div>
  )
}

/** Aviso breve con "Deshacer" (reemplaza a los confirm() al borrar). */
export function Toast() {
  const toast = useStore((s) => s.toast)
  if (!toast) return null
  return (
    <div className="toast" role="status" key={toast.id}>
      <span>{toast.text}</span>
      {toast.undo ? (
        <button
          className="link"
          onClick={() => {
            toast.undo!()
            dismissToast()
          }}
        >
          Deshacer
        </button>
      ) : (
        <button className="link" onClick={dismissToast}>
          OK
        </button>
      )}
    </div>
  )
}

/**
 * Botón flotante para crear. Va en un portal: si quedara dentro de un contenedor animado
 * (las páginas entran con transform), "position: fixed" se movería con él.
 */
export function Fab({ label, onClick, children }: { label: string; onClick: () => void; children: ReactNode }) {
  return createPortal(
    <button className="fab" onClick={onClick} aria-label={label}>
      {children}
    </button>,
    document.body,
  )
}

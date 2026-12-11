import { useRef, useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { AccountSheet } from './Account'
import { Sheet } from './Sheet'
import { IconChart, IconDice, IconGift, IconMore, IconQuote, IconUser } from './icons'
import { useStore } from '../lib/store'
import { PEOPLE } from '../lib/types'

/**
 * Lo que se usa de vez en cuando vive aquí, no en las pestañas: así "Nosotros" y la barra
 * inferior quedan solo con lo de todos los días.
 */
export function MoreButton() {
  const [open, setOpen] = useState(false)
  const [account, setAccount] = useState(false)
  return (
    <>
      <button className="icon-btn more-btn" onClick={() => setOpen(true)} aria-label="Más opciones">
        <IconMore />
      </button>
      {open && (
        <MoreSheet
          onClose={() => setOpen(false)}
          onAccount={() => {
            setOpen(false)
            setAccount(true)
          }}
        />
      )}
      {account && <AccountSheet onClose={() => setAccount(false)} />}
    </>
  )
}

function MoreSheet({ onClose, onAccount }: { onClose: () => void; onAccount: () => void }) {
  const navigate = useNavigate()
  const me = useStore((s) => s.me)
  const backend = useStore((s) => s.backend)
  const gifts = useStore((s) => s.gifts)
  const quotes = useStore((s) => s.quotes)
  const closeRef = useRef<(() => void) | null>(null)
  const go = (to: string) => {
    ;(closeRef.current ?? onClose)()
    window.setTimeout(() => navigate(to), 120)
  }
  const ideas = gifts.filter((g) => g.status === 'idea').length

  const tiles: { icon: ReactNode; label: string; sub: string; run: () => void }[] = [
    { icon: <IconGift />, label: 'Ideas de regalo', sub: ideas ? `${ideas} pendientes · solo tú` : 'Solo tú las ves', run: () => go('/regalos') },
    { icon: <IconQuote />, label: 'Frases', sub: quotes.length ? `${quotes.length} guardadas` : 'Lo que no quieren olvidar', run: () => go('/frases') },
    { icon: <IconDice />, label: 'Ruleta', sub: 'Para decidir cualquier cosa', run: () => go('/ruleta') },
    { icon: <IconChart />, label: 'Estadísticas', sub: 'Sus películas en números', run: () => go('/stats') },
  ]

  return (
    <Sheet title="Más" onClose={onClose} closeRef={closeRef}>
      <div className="more-grid">
        {tiles.map((t, i) => (
          <button key={t.label} className="more-tile" style={{ ['--i' as string]: i }} onClick={t.run}>
            <span className="quick-ico">{t.icon}</span>
            <strong>{t.label}</strong>
            <span>{t.sub}</span>
          </button>
        ))}
      </div>
      {me && backend !== 'local' && (
        <button className="row more-account" onClick={onAccount}>
          <span className="row-ico">
            <IconUser />
          </span>
          <span className="row-main">
            <strong>Cuenta y avisos</strong>
            <span>{PEOPLE[me.user]} · notificaciones, Face ID, cerrar sesión</span>
          </span>
          <span className="row-chevron" />
        </button>
      )}
    </Sheet>
  )
}

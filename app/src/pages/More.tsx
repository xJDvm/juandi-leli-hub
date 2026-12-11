import { useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { AccountSheet } from '../components/Account'
import { IconBell, IconChart, IconDice, IconGift, IconList, IconUser } from '../components/icons'
import { PageHead } from '../components/ui'
import { useStore } from '../lib/store'
import { PEOPLE } from '../lib/types'

interface Item {
  to: string
  icon: ReactNode
  label: string
  sub: string
  badge?: number
}

/**
 * "Más" (pestaña de la barra inferior): las herramientas que no son de todos los días,
 * agrupadas por para qué sirven. Así cada pestaña principal queda con un solo propósito.
 */
export function More() {
  const list = useStore((s) => s.list)
  const gifts = useStore((s) => s.gifts)
  const wheels = useStore((s) => s.wheels)
  const movies = useStore((s) => s.movies)
  const me = useStore((s) => s.me)
  const backend = useStore((s) => s.backend)
  const [account, setAccount] = useState(false)

  const pending = list.filter((i) => !i.done).length
  const ideas = gifts.filter((g) => g.status === 'idea').length
  const seen = movies.filter((m) => m.status === 'vista').length

  const groups: { title: string; items: Item[] }[] = [
    {
      title: 'Para organizarnos',
      items: [
        { to: '/lista', icon: <IconList />, label: 'Lista', sub: pending ? `${pending} por hacer` : 'Todo hecho', badge: pending },
        { to: '/regalos', icon: <IconGift />, label: 'Ideas de regalo', sub: ideas ? `${ideas} ${ideas === 1 ? 'idea' : 'ideas'} · solo tú las ves` : 'Solo tú las ves' },
      ],
    },
    {
      title: 'Para decidir',
      items: [{ to: '/ruleta', icon: <IconDice />, label: 'Ruleta', sub: wheels.length ? `${wheels.length} ${wheels.length === 1 ? 'ruleta guardada' : 'ruletas guardadas'}` : 'Película, lugar o lo que sea' }],
    },
    {
      title: 'Sus números',
      items: [{ to: '/stats', icon: <IconChart />, label: 'Estadísticas', sub: `${seen} ${seen === 1 ? 'película vista' : 'películas vistas'}` }],
    },
  ]

  return (
    <>
      <PageHead title="Más" />

      {groups.map((g, gi) => (
        <section className="section more-group" key={g.title} style={{ ['--i' as string]: gi }}>
          <h2 className="section-title">{g.title}</h2>
          <div className="rows">
            {g.items.map((it) => (
              <Link key={it.to} to={it.to} className="row more-row">
                <span className="more-ico">{it.icon}</span>
                <span className="row-main">
                  <strong>{it.label}</strong>
                  <span>{it.sub}</span>
                </span>
                {!!it.badge && <span className="more-badge">{it.badge}</span>}
                <span className="row-chevron" />
              </Link>
            ))}
          </div>
        </section>
      ))}

      {me && backend !== 'local' && (
        <section className="section more-group" style={{ ['--i' as string]: groups.length }}>
          <h2 className="section-title">Cuenta</h2>
          <div className="rows">
            <button className="row more-row" onClick={() => setAccount(true)}>
              <span className="more-ico">
                <IconUser />
              </span>
              <span className="row-main">
                <strong>{PEOPLE[me.user]}</strong>
                <span>Face ID, dispositivos y cerrar sesión</span>
              </span>
              <span className="row-chevron" />
            </button>
            <button className="row more-row" onClick={() => setAccount(true)}>
              <span className="more-ico">
                <IconBell />
              </span>
              <span className="row-main">
                <strong>Avisos</strong>
                <span>Notificaciones en este teléfono</span>
              </span>
              <span className="row-chevron" />
            </button>
          </div>
        </section>
      )}

      {account && <AccountSheet onClose={() => setAccount(false)} />}
    </>
  )
}

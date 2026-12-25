import { useEffect, type ReactNode } from 'react'
import { BrowserRouter, Link, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { Home } from './pages/Home'
import { Movies } from './pages/Movies'
import { Roulette } from './pages/Roulette'
import { Stats } from './pages/Stats'
import { More } from './pages/More'
import { Us } from './pages/Us'
import { Places } from './pages/Places'
import { List } from './pages/List'
import { Gifts } from './pages/Gifts'
import { IconFilm, IconGrid, IconHeart, IconHeartLine, IconHome, IconPin, type IconProps } from './components/icons'
import { SnowIntro } from './components/Snow'
import { Toast } from './components/ui'
import { EnrollPasskey } from './pages/EnrollPasskey'
import { Login } from './pages/Login'
import { clearError, startSync, useStore } from './lib/store'
import { probeTmdb } from './lib/tmdb'

/** Rutas que se abren desde "Más": mantienen esa pestaña marcada. */
const MORE_ROUTES = ['/mas', '/lista', '/regalos', '/ruleta', '/stats']

const TABS: { to: string; label: string; Icon: (p: IconProps) => ReactNode }[] = [
  { to: '/', label: 'Hoy', Icon: IconHome },
  { to: '/peliculas', label: 'Películas', Icon: IconFilm },
  { to: '/lugares', label: 'Lugares', Icon: IconPin },
  { to: '/nosotros', label: 'Nosotros', Icon: IconHeartLine },
  { to: '/mas', label: 'Más', Icon: IconGrid },
]

function Nav() {
  const { pathname } = useLocation()
  const pending = useStore((s) => s.list.filter((i) => !i.done).length)
  const isActive = (to: string) => (to === '/' ? pathname === '/' : to === '/mas' ? MORE_ROUTES.includes(pathname) : pathname.startsWith(to))
  return (
    <nav className="nav" aria-label="Secciones">
      <div className="nav-inner">
        {TABS.map(({ to, label, Icon }) => {
          const on = isActive(to)
          return (
            <Link key={to} to={to} className={on ? 'active' : ''} aria-current={on ? 'page' : undefined}>
              <span className="nav-ico">
                <Icon weight={on ? 'fill' : 'regular'} />
                {to === '/mas' && pending > 0 && <span className="nav-dot" aria-label={`${pending} pendientes en la lista`} />}
              </span>
              {label}
            </Link>
          )
        })}
      </div>
    </nav>
  )
}

/** Discreto, arriba a la derecha: solo aparece si hay cambios sin enviar o un error. */
function SyncNote() {
  const error = useStore((s) => s.error)
  const pending = useStore((s) => s.pending)
  if (error)
    return (
      <button className="sync-note error" onClick={clearError}>
        No se pudo sincronizar · Cerrar
      </button>
    )
  if (pending > 0) return <p className="sync-note">{pending === 1 ? '1 cambio sin enviar' : `${pending} cambios sin enviar`}</p>
  return null
}

/** Subpáginas (se abren desde otra sección): estas sí entran con un fundido corto. */
const SUB = ['/ruleta', '/stats', '/regalos', '/lista']

function Pages() {
  const { pathname } = useLocation()
  const sub = SUB.includes(pathname)
  return (
    <div className={`page${sub ? ' sub' : ''}`} key={pathname}>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/peliculas" element={<Movies />} />
        <Route path="/lugares" element={<Places />} />
        <Route path="/lista" element={<List />} />
        <Route path="/nosotros" element={<Us />} />
        <Route path="/historia" element={<Navigate to="/nosotros?v=historia" replace />} />
        <Route path="/regalos" element={<Gifts />} />
        <Route path="/gastos" element={<Navigate to="/nosotros" replace />} />
        <Route path="/calendario" element={<Navigate to="/nosotros" replace />} />
        <Route path="/fechas" element={<Navigate to="/nosotros" replace />} />
        <Route path="/ruleta" element={<Roulette />} />
        <Route path="/stats" element={<Stats />} />
        <Route path="/frases" element={<Navigate to="/nosotros?v=frases" replace />} />
        <Route path="/mas" element={<More />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </div>
  )
}

export default function App() {
  const auth = useStore((s) => s.auth)
  const enroll = useStore((s) => s.offerPasskey)

  useEffect(() => {
    startSync()
  }, [])

  useEffect(() => {
    if (auth === 'in') void probeTmdb()
  }, [auth])

  if (auth === 'unknown')
    return (
      <div className="splash" aria-label="Cargando">
        <div className="login-mark">
          <IconHeart />
        </div>
      </div>
    )

  if (auth === 'out') return <Login />
  if (enroll) return <EnrollPasskey />

  return (
    <BrowserRouter>
      <main className="app">
        <SyncNote />
        <Pages />
      </main>
      <Nav />
      <Toast />
      <SnowIntro />
    </BrowserRouter>
  )
}

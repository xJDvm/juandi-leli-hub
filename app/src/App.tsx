import { useEffect } from 'react'
import { BrowserRouter, NavLink, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { Home } from './pages/Home'
import { Movies } from './pages/Movies'
import { Roulette } from './pages/Roulette'
import { Stats } from './pages/Stats'
import { Quotes } from './pages/Quotes'
import { Us } from './pages/Us'
import { Places } from './pages/Places'
import { List } from './pages/List'
import { Timeline } from './pages/Timeline'
import { Gifts } from './pages/Gifts'
import { Calendar } from './pages/Calendar'
import { IconFilm, IconHeart, IconHeartLine, IconHome, IconList, IconPin } from './components/icons'
import { Toast } from './components/ui'
import { EnrollPasskey } from './pages/EnrollPasskey'
import { Login } from './pages/Login'
import { clearError, startSync, useStore } from './lib/store'
import { probeTmdb } from './lib/tmdb'

function Nav() {
  return (
    <nav className="nav" aria-label="Secciones">
      <div className="nav-inner">
        <NavLink to="/" end>
          <IconHome />
          Hoy
        </NavLink>
        <NavLink to="/peliculas">
          <IconFilm />
          Películas
        </NavLink>
        <NavLink to="/lugares">
          <IconPin />
          Lugares
        </NavLink>
        <NavLink to="/lista">
          <IconList />
          Lista
        </NavLink>
        <NavLink to="/nosotros">
          <IconHeartLine />
          Nosotros
        </NavLink>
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
const SUB = ['/ruleta', '/stats', '/frases', '/historia', '/regalos', '/calendario']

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
        <Route path="/historia" element={<Timeline />} />
        <Route path="/regalos" element={<Gifts />} />
        <Route path="/gastos" element={<Navigate to="/nosotros" replace />} />
        <Route path="/calendario" element={<Calendar />} />
        <Route path="/fechas" element={<Navigate to="/calendario" replace />} />
        <Route path="/ruleta" element={<Roulette />} />
        <Route path="/stats" element={<Stats />} />
        <Route path="/frases" element={<Quotes />} />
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
    </BrowserRouter>
  )
}

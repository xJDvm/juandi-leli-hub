import { useMemo, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { MovieSheet } from '../components/MovieSheet'
import { PlaceSheet } from '../components/PlaceSheet'
import { Sheet } from '../components/Sheet'
import { IconClose, IconDice, IconEdit, IconFilm, IconPin, IconPlus } from '../components/icons'
import { Empty, PageHead } from '../components/ui'
import { deleteWheel, saveWheel, useStore } from '../lib/store'
import type { Movie, Place, Wheel } from '../lib/types'

const MOVIES_WHEEL = 'movies'
const PLACES_WHEEL = 'places'
/** Rojo y ladrillo alternos (y un tercer tono si la cantidad es impar); la arena queda para el gajo ganador. */
const COLORS = ['var(--accent)', 'var(--brick)', '#2c1515']
const SPIN_MS = 4200
const reduceMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

interface Option {
  label: string
  movie?: Movie
  place?: Place
}

const short = (s: string, max: number) => (s.length > max ? `${s.slice(0, max - 1)}…` : s)

/** Punto sobre el círculo; el ángulo se mide en grados desde arriba, en sentido horario. */
function point(r: number, deg: number) {
  const rad = (deg * Math.PI) / 180
  return `${(r * Math.sin(rad)).toFixed(2)} ${(-r * Math.cos(rad)).toFixed(2)}`
}

function WheelGraphic({
  options,
  rotation,
  spinning,
  winner,
  onEnd,
}: {
  options: Option[]
  rotation: number
  spinning: boolean
  winner: number | null
  onEnd: () => void
}) {
  const r = 100
  const n = options.length
  const a = 360 / n
  const max = n > 10 ? 9 : n > 6 ? 12 : 15
  const fontSize = n > 10 ? 8 : n > 6 ? 9 : 10
  const color = (i: number) => (n % 2 === 1 && i === n - 1 ? COLORS[2] : COLORS[i % 2])
  return (
    <div className="wheel">
      <div className="wheel-pointer" aria-hidden="true" />
      <svg viewBox="-104 -104 208 208" aria-hidden="true">
        {/* Se gira un grupo interno: girar el <svg> entero desbordaba la página hacia los lados. */}
        <g
          className={`wheel-rot${spinning ? ' spinning' : ''}`}
          style={{ transform: `rotate(${rotation}deg)` }}
          onTransitionEnd={(e) => e.propertyName === 'transform' && onEnd()}
        >
          <circle r="103" fill="var(--surface-2)" />
          {n === 1 ? (
            <circle r={r} fill={COLORS[0]} />
          ) : (
            options.map((_, i) => (
              <path
                key={i}
                className="wheel-slice"
                d={`M0 0 L${point(r, i * a)} A${r} ${r} 0 ${a > 180 ? 1 : 0} 1 ${point(r, (i + 1) * a)} Z`}
                fill={winner === i ? 'var(--text)' : color(i)}
              />
            ))
          )}
          {options.map((o, i) => {
            const mid = n === 1 ? 0 : i * a + a / 2
            // En la mitad izquierda se gira el texto para que no quede de cabeza.
            const flip = mid > 180
            return (
              <text
                key={i}
                transform={flip ? `rotate(${mid + 90}) translate(${-(r - 10)} 0)` : `rotate(${mid - 90}) translate(${r - 10} 0)`}
                textAnchor={flip ? 'start' : 'end'}
                dominantBaseline="central"
                fill={winner === i ? 'var(--bg)' : 'var(--text)'}
                fontSize={fontSize}
                fontWeight={600}
              >
                {short(o.label, max)}
              </text>
            )
          })}
          <circle r="14" fill="var(--bg)" />
        </g>
      </svg>
    </div>
  )
}

function WheelSheet({ wheel, onClose }: { wheel: Wheel | null; onClose: (saved?: Wheel) => void }) {
  const [name, setName] = useState(wheel?.name ?? '')
  const [options, setOptions] = useState<string[]>(wheel?.options ?? [])
  const [draft, setDraft] = useState('')
  const input = useRef<HTMLInputElement>(null)
  const closeRef = useRef<(() => void) | null>(null)
  const onSaved = useRef<Wheel | null>(null)

  const add = () => {
    const v = draft.trim()
    if (v && !options.includes(v)) setOptions([...options, v])
    setDraft('')
    input.current?.focus()
  }

  const save = () => {
    const w: Wheel = {
      id: wheel?.id ?? crypto.randomUUID(),
      name: name.trim(),
      options,
      createdAt: wheel?.createdAt ?? new Date().toISOString(),
    }
    saveWheel(w)
    onSaved.current = w
    closeRef.current?.()
  }

  return (
    <Sheet title={wheel ? 'Editar ruleta' : 'Nueva ruleta'} onClose={() => onClose(onSaved.current ?? undefined)} closeRef={closeRef}>
      <label className="field">
        <span>Pregunta</span>
        <input className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="¿Qué comemos?" autoFocus={!wheel} />
      </label>
      <div className="field">
        <span>Opciones · {options.length}</span>
        <div className="option-add">
          <input
            ref={input}
            className="input"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault()
                add()
              }
            }}
            placeholder="Escribe una opción"
            enterKeyHint="done"
          />
          <button type="button" className="icon-btn solid" onClick={add} disabled={!draft.trim()} aria-label="Agregar opción">
            <IconPlus />
          </button>
        </div>
        {options.length > 0 && (
          <ul className="option-list">
            {options.map((o) => (
              <li key={o}>
                <span>{o}</span>
                <button type="button" onClick={() => setOptions(options.filter((x) => x !== o))} aria-label={`Quitar ${o}`}>
                  <IconClose />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
      <div className="sheet-actions">
        <button className="btn block" onClick={save} disabled={!name.trim() || options.length < 2}>
          {options.length < 2 ? 'Agrega al menos 2 opciones' : wheel ? 'Guardar' : 'Agregar'}
        </button>
        {wheel && (
          <div className="links">
            <button
              type="button"
              className="link danger"
              onClick={() => {
                deleteWheel(wheel.id)
                closeRef.current?.()
              }}
            >
              Borrar ruleta
            </button>
          </div>
        )}
      </div>
    </Sheet>
  )
}

export function Roulette() {
  const movies = useStore((s) => s.movies)
  const places = useStore((s) => s.places)
  const wheels = useStore((s) => s.wheels)
  const [params] = useSearchParams()
  const [selected, setSelected] = useState<string>(params.get('w') === 'places' ? PLACES_WHEEL : MOVIES_WHEEL)
  const [rotation, setRotation] = useState(0)
  const [spinning, setSpinning] = useState(false)
  const [result, setResult] = useState<{ option: Option; index: number } | null>(null)
  const [excluded, setExcluded] = useState<string[]>([])
  const [editing, setEditing] = useState<Wheel | null | 'new'>(null)
  const [openMovie, setOpenMovie] = useState<Movie | null | 'new'>(null)
  const [openPlace, setOpenPlace] = useState<Place | null | 'new'>(null)
  const target = useRef<{ option: Option; index: number } | null>(null)
  const landed = useRef(true)

  const wheel = wheels.find((w) => w.id === selected) ?? null
  const isPlaces = selected === PLACES_WHEEL
  const isMovies = !isPlaces && (selected === MOVIES_WHEEL || !wheel)
  const builtIn = isMovies || isPlaces

  const options: Option[] = useMemo(() => {
    const all: Option[] = isMovies
      ? movies.filter((m) => m.status !== 'vista').map((m) => ({ label: m.title, movie: m }))
      : isPlaces
        ? places.filter((p) => p.status === 'por_ir').map((p) => ({ label: p.name, place: p }))
        : wheel!.options.map((label) => ({ label }))
    return all.filter((o) => !excluded.includes(o.label))
  }, [isMovies, isPlaces, movies, places, wheel, excluded])

  const choose = (id: string) => {
    if (spinning) return
    setSelected(id)
    setResult(null)
    setExcluded([])
  }

  const finish = () => {
    if (landed.current) return
    landed.current = true
    setSpinning(false)
    setResult(target.current)
  }

  const spin = () => {
    if (spinning || options.length < 2) return
    const n = options.length
    const i = Math.floor(Math.random() * n)
    const a = 360 / n
    const jitter = (Math.random() - 0.5) * a * 0.6
    const land = (((360 - (i * a + a / 2 + jitter) - rotation) % 360) + 360) % 360
    target.current = { option: options[i], index: i }
    landed.current = false
    setResult(null)
    setSpinning(true)
    setRotation(rotation + 360 * 5 + land)
    // Si no hay animación (o no llega transitionend), igual se muestra el resultado.
    window.setTimeout(finish, reduceMotion() ? 0 : SPIN_MS + 400)
  }

  const drop = () => {
    if (!result) return
    setExcluded([...excluded, result.option.label])
    setResult(null)
  }

  const picked = result?.option
  const primary = picked?.movie
    ? { label: 'Ver película', run: () => setOpenMovie(picked.movie!) }
    : picked?.place
      ? { label: 'Ver lugar', run: () => setOpenPlace(picked.place!) }
      : { label: result ? 'Girar otra vez' : 'Girar', run: spin }

  return (
    <>
      <PageHead title="Ruleta" back>
        <button className="icon-btn" onClick={() => setEditing('new')} aria-label="Nueva ruleta">
          <IconPlus />
        </button>
      </PageHead>

      <div className="chips scroll" role="tablist" aria-label="Ruletas">
        <button role="tab" aria-selected={isMovies} className={`chip${isMovies ? ' on' : ''}`} onClick={() => choose(MOVIES_WHEEL)}>
          <IconFilm /> ¿Qué vemos?
        </button>
        <button role="tab" aria-selected={isPlaces} className={`chip${isPlaces ? ' on' : ''}`} onClick={() => choose(PLACES_WHEEL)}>
          <IconPin /> ¿A dónde vamos?
        </button>
        {wheels.map((w) => (
          <button key={w.id} role="tab" aria-selected={selected === w.id} className={`chip${selected === w.id ? ' on' : ''}`} onClick={() => choose(w.id)}>
            {w.name}
          </button>
        ))}
      </div>

      <div className="wheel-bar">
        <span>
          {isMovies ? 'Películas por ver' : isPlaces ? 'Lugares por ir' : `${wheel!.options.length} opciones`}
          {excluded.length > 0 && ` · ${excluded.length} fuera`}
        </span>
        {!builtIn && (
          <button className="icon-btn" onClick={() => setEditing(wheel)} aria-label="Editar ruleta">
            <IconEdit />
          </button>
        )}
      </div>

      {options.length < 2 ? (
        excluded.length ? (
          <Empty text="Ya solo queda una opción." action="Volver a poner todas" onAction={() => setExcluded([])} />
        ) : isMovies ? (
          <Empty icon={<IconDice />} text="Necesitan al menos 2 películas por ver para girar." action="Agregar película" onAction={() => setOpenMovie('new')} />
        ) : isPlaces ? (
          <Empty icon={<IconDice />} text="Necesitan al menos 2 lugares por ir para girar." action="Agregar lugar" onAction={() => setOpenPlace('new')} />
        ) : (
          <Empty icon={<IconDice />} text="Agrega al menos 2 opciones para girar." action="Editar ruleta" onAction={() => setEditing(wheel)} />
        )
      ) : (
        <div className="roulette">
          <WheelGraphic key={selected} options={options} rotation={rotation} spinning={spinning} winner={result?.index ?? null} onEnd={finish} />

          <div className="roulette-result" aria-live="polite">
            {picked ? (
              <div className="result-card" key={picked.label}>
                <span>Salió</span>
                <strong>{picked.label}</strong>
              </div>
            ) : (
              <p className="muted">{spinning ? 'Girando…' : `${options.length} opciones`}</p>
            )}
          </div>

          <div className="roulette-actions">
            <button className="btn" onClick={primary.run} disabled={spinning}>
              {primary.label}
            </button>
            {result && (
              <div className="links">
                {(picked?.movie || picked?.place) && (
                  <button className="link" onClick={spin}>
                    Girar otra vez
                  </button>
                )}
                {options.length > 2 && (
                  <button className="link" onClick={drop}>
                    Descartar
                  </button>
                )}
              </div>
            )}
            {excluded.length > 0 && !spinning && !result && (
              <button className="link" onClick={() => setExcluded([])}>
                Volver a poner las {excluded.length} descartadas
              </button>
            )}
          </div>
        </div>
      )}

      {editing && (
        <WheelSheet
          key={editing === 'new' ? 'new' : editing.id}
          wheel={editing === 'new' ? null : editing}
          onClose={(saved) => {
            setEditing(null)
            if (saved) choose(saved.id)
            else if (!builtIn && !wheels.some((w) => w.id === selected)) choose(MOVIES_WHEEL)
          }}
        />
      )}
      {openMovie && <MovieSheet key={openMovie === 'new' ? 'new' : openMovie.id} movie={openMovie === 'new' ? null : openMovie} onClose={() => setOpenMovie(null)} />}
      {openPlace && <PlaceSheet key={openPlace === 'new' ? 'new' : openPlace.id} place={openPlace === 'new' ? null : openPlace} onClose={() => setOpenPlace(null)} />}
    </>
  )
}

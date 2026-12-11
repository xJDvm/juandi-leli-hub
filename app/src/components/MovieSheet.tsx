import { useRef, useState } from 'react'
import { PhotoStrip } from './Photos'
import { Sheet } from './Sheet'
import { Poster } from './Poster'
import { StarInput } from './StarRating'
import { Stars } from './StarRating'
import { PosterSearch } from './PosterSearch'
import { currentUser, deleteMovie, newMovie, saveMovie } from '../lib/store'
import { tmdbAvailable } from '../lib/tmdb'
import { daysAgo, fmtScore, formatDate, today } from '../lib/format'
import { PEOPLE, STATUS_LABEL, WATCH_PLACES, isWatchPlace, placeLabel, type Movie, type MovieStatus, type Person, type SeenBefore } from '../lib/types'

type Mode = 'view' | 'edit' | 'rate'

/** "Vista por los dos" ⇄ dos interruptores por persona. */
const seenHas = (s: SeenBefore, p: Person) => s === 'ambos' || s === p
function toggleSeen(s: SeenBefore, p: Person): SeenBefore {
  const j = p === 'juandi' ? !seenHas(s, 'juandi') : seenHas(s, 'juandi')
  const l = p === 'leli' ? !seenHas(s, 'leli') : seenHas(s, 'leli')
  return j && l ? 'ambos' : j ? 'juandi' : l ? 'leli' : 'nadie'
}

const ideaOf = (rec: Person[]) => (rec.length ? `Idea de ${rec.map((p) => PEOPLE[p]).join(' y ')}` : null)

function ScoreRow({ name, value }: { name: string; value: number | null }) {
  return (
    <div className="score-row">
      <span>{name}</span>
      {value === null ? (
        <span className="muted">Sin nota</span>
      ) : (
        <>
          <Stars value={value} size={16} />
          <b>{fmtScore(value)}</b>
        </>
      )}
    </div>
  )
}

/** Cuándo la vieron: Hoy y Ayer a un toque; "Otro día" abre el calendario. */
export function WhenField({ value, onChange }: { value: string | null; onChange: (v: string | null) => void }) {
  const t = today()
  const y = daysAgo(1)
  const [other, setOther] = useState(!!value && value !== t && value !== y)
  return (
    <div className="field">
      <span>Cuándo la vimos</span>
      <div className="chips">
        <button type="button" className={`chip ${!other && value === t ? 'on' : ''}`} onClick={() => (setOther(false), onChange(t))}>
          Hoy
        </button>
        <button type="button" className={`chip ${!other && value === y ? 'on' : ''}`} onClick={() => (setOther(false), onChange(y))}>
          Ayer
        </button>
        <button type="button" className={`chip ${other ? 'on' : ''}`} onClick={() => setOther(true)}>
          Otro día
        </button>
      </div>
      {other && (
        <input className="input reveal" type="date" max={t} value={value ?? ''} onChange={(e) => onChange(e.target.value || null)} />
      )}
    </div>
  )
}

/** Dónde: Cine, casa de cada uno u "Otro" con texto libre. */
export function WhereField({ value, onChange }: { value: string | null; onChange: (v: string | null) => void }) {
  const [other, setOther] = useState(!!value && !isWatchPlace(value))
  return (
    <div className="field">
      <span>Dónde</span>
      <div className="chips">
        {WATCH_PLACES.map((p) => (
          <button
            type="button"
            key={p.id}
            className={`chip ${!other && value === p.id ? 'on' : ''}`}
            onClick={() => {
              setOther(false)
              onChange(value === p.id ? null : p.id)
            }}
          >
            {p.label}
          </button>
        ))}
        <button
          type="button"
          className={`chip ${other ? 'on' : ''}`}
          onClick={() => {
            setOther(true)
            if (isWatchPlace(value)) onChange(null)
          }}
        >
          Otro
        </button>
      </div>
      {other && (
        <input
          className="input reveal"
          value={value ?? ''}
          placeholder="Ej: donde los papás, avión…"
          onChange={(e) => onChange(e.target.value || null)}
          autoFocus
        />
      )}
    </div>
  )
}

/**
 * Ficha de película. Se abre en lectura; "Ya la vimos" lleva a un paso corto (fecha, lugar y
 * notas) y "Editar" al formulario completo. Para agregar basta el título.
 */
export function MovieSheet({
  movie,
  onClose,
  initialStatus = 'por_ver',
}: {
  movie: Movie | null
  onClose: () => void
  /** Al crear: desde "Vistas" la película nace vista (con cuándo, dónde y notas). */
  initialStatus?: MovieStatus
}) {
  const isNew = movie === null
  const [mode, setMode] = useState<Mode>(isNew ? 'edit' : 'view')
  const [m, setM] = useState<Movie>(() => {
    if (movie) return movie
    const me = currentUser()
    const seen = initialStatus === 'vista'
    return newMovie({ title: '', recommendedBy: me ? [me] : [], status: initialStatus, watchedOn: seen ? today() : null })
  })
  const [searching, setSearching] = useState(isNew && tmdbAvailable())
  const [fullText, setFullText] = useState(false)
  const up = (patch: Partial<Movie>) => setM((prev) => ({ ...prev, ...patch }))
  const closeRef = useRef<(() => void) | null>(null)
  const dismiss = () => (closeRef.current ?? onClose)()

  const toggleRec = (p: Person) =>
    up({ recommendedBy: m.recommendedBy.includes(p) ? m.recommendedBy.filter((x) => x !== p) : [...m.recommendedBy, p] })

  const commit = (next: Movie) => {
    if (!next.title.trim()) return
    dismiss()
    saveMovie({ ...next, title: next.title.trim(), place: next.place?.trim() || null, notes: next.notes?.trim() || null })
  }

  const startRating = () => {
    up({ status: 'vista', watchedOn: m.watchedOn ?? today() })
    setMode('rate')
  }

  const remove = () => {
    dismiss()
    deleteMovie(m.id)
  }

  // ---------- Lectura ----------
  if (mode === 'view') {
    const me = currentUser()
    const missing = m.status === 'vista' && (me ? m[me === 'leli' ? 'ratingLeli' : 'ratingJuandi'] === null : m.ratingJuandi === null || m.ratingLeli === null)
    return (
      <Sheet title={m.title} onClose={onClose} closeRef={closeRef}>
        <div className="detail-hero">
          <Poster movie={m} />
          <div className="detail-info">
            <span className="detail-sub">{[m.year, STATUS_LABEL[m.status]].filter(Boolean).join(' · ')}</span>
            {ideaOf(m.recommendedBy) && <span className="detail-sub">{ideaOf(m.recommendedBy)}</span>}
            {m.overview && (
              <button className={`detail-text${fullText ? '' : ' clamp'}`} onClick={() => setFullText(!fullText)}>
                {m.overview}
              </button>
            )}
          </div>
        </div>

        {m.status === 'vista' && (
          <>
            <div className="scores">
              <ScoreRow name={PEOPLE.juandi} value={m.ratingJuandi} />
              <ScoreRow name={PEOPLE.leli} value={m.ratingLeli} />
            </div>
            {(m.watchedOn || m.place) && (
              <div className="meta-line">
                {m.watchedOn && <span>{formatDate(m.watchedOn)}</span>}
                {m.place && <span>{placeLabel(m.place)}</span>}
              </div>
            )}
          </>
        )}
        {m.notes && <p className="notes">{m.notes}</p>}
        {m.status === 'vista' && <PhotoStrip owner={`movie:${m.id}`} />}

        <div className="sheet-actions">
          {m.status !== 'vista' && (
            <button className="btn block" onClick={startRating}>
              Ya la vimos
            </button>
          )}
          {missing && (
            <button className="btn block" onClick={() => setMode('rate')}>
              Calificar
            </button>
          )}
          <div className="links">
            {m.status === 'por_ver' && (
              <button className="link" onClick={() => commit({ ...m, status: 'viendo' })}>
                La estamos viendo
              </button>
            )}
            <button className="link" onClick={() => setMode('edit')}>
              Editar
            </button>
          </div>
        </div>
      </Sheet>
    )
  }

  // ---------- "Ya la vimos": un solo paso ----------
  if (mode === 'rate') {
    return (
      <Sheet title="¿Qué tal estuvo?" onClose={onClose} closeRef={closeRef}>
        <WhenField value={m.watchedOn} onChange={(v) => up({ watchedOn: v })} />
        <WhereField value={m.place} onChange={(v) => up({ place: v })} />
        <StarInput label={PEOPLE.juandi} value={m.ratingJuandi} onChange={(v) => up({ ratingJuandi: v })} />
        <StarInput label={PEOPLE.leli} value={m.ratingLeli} onChange={(v) => up({ ratingLeli: v })} />
        <div className="sheet-actions">
          <button className="btn block" onClick={() => commit({ ...m, status: 'vista' })}>
            Guardar
          </button>
        </div>
      </Sheet>
    )
  }

  // ---------- Agregar / editar ----------
  return (
    <Sheet title={isNew ? (m.status === 'vista' ? 'Película que vimos' : 'Para ver') : 'Editar'} onClose={onClose} closeRef={closeRef}>
      <label className="field">
        <span>Título</span>
        <input
          className="input"
          value={m.title}
          placeholder="Busca o escribe el título"
          enterKeyHint="done"
          onChange={(e) => {
            up({ title: e.target.value })
            if (tmdbAvailable()) setSearching(true)
          }}
          onKeyDown={(e) => e.key === 'Enter' && isNew && commit(m)}
          autoFocus={isNew}
        />
      </label>

      {searching && (
        <PosterSearch
          query={m.title}
          movieId={m.id}
          selected={m.posterUrl}
          onPick={(r) => {
            // TMDB trae el título y la sinopsis en español; de Wikipedia solo se toma la portada y el año.
            up(
              r.tmdbId
                ? { title: r.title, tmdbId: r.tmdbId, year: r.year, overview: r.overview, posterUrl: r.posterUrl }
                : { posterUrl: r.posterUrl, year: m.year ?? r.year ?? null },
            )
            if (!isNew) setSearching(false)
          }}
        />
      )}

      {!isNew && tmdbAvailable() && !searching && (
        <button type="button" className="link" style={{ marginTop: -8 }} onClick={() => setSearching(true)}>
          {m.posterUrl ? 'Cambiar portada' : 'Agregar portada'}
        </button>
      )}

      {m.status === 'vista' && (
        <div className="reveal">
          <WhenField value={m.watchedOn} onChange={(v) => up({ watchedOn: v })} />
          <WhereField value={m.place} onChange={(v) => up({ place: v })} />
          <StarInput label={PEOPLE.juandi} value={m.ratingJuandi} onChange={(v) => up({ ratingJuandi: v })} />
          <StarInput label={PEOPLE.leli} value={m.ratingLeli} onChange={(v) => up({ ratingLeli: v })} />
          {isNew && (
            <label className="field">
              <span>Notas</span>
              <textarea className="input" value={m.notes ?? ''} placeholder="Lo que pensamos, qué comimos…" onChange={(e) => up({ notes: e.target.value })} />
            </label>
          )}
        </div>
      )}

      <details className="more" open={!isNew && m.status !== 'vista'}>
        <summary>Más detalles</summary>
        <div className="field">
          <span>Estado</span>
          <div className="chips">
            {(Object.keys(STATUS_LABEL) as MovieStatus[]).map((st) => (
              <button
                type="button"
                key={st}
                className={`chip ${m.status === st ? 'on' : ''}`}
                onClick={() => up({ status: st, watchedOn: st === 'vista' && !m.watchedOn ? today() : m.watchedOn })}
              >
                {STATUS_LABEL[st]}
              </button>
            ))}
          </div>
        </div>
        <div className="field">
          <span>Idea de</span>
          <div className="chips">
            {(Object.keys(PEOPLE) as Person[]).map((p) => (
              <button type="button" key={p} className={`chip ${m.recommendedBy.includes(p) ? 'on' : ''}`} onClick={() => toggleRec(p)}>
                {PEOPLE[p]}
              </button>
            ))}
          </div>
        </div>
        <div className="field">
          <span>Ya la había visto</span>
          <div className="chips">
            {(Object.keys(PEOPLE) as Person[]).map((p) => (
              <button type="button" key={p} className={`chip ${seenHas(m.seenBefore, p) ? 'on' : ''}`} onClick={() => up({ seenBefore: toggleSeen(m.seenBefore, p) })}>
                {PEOPLE[p]}
              </button>
            ))}
          </div>
        </div>
        {!(isNew && m.status === 'vista') && (
          <label className="field">
            <span>Notas</span>
            <textarea className="input" value={m.notes ?? ''} placeholder="Lo que pensamos, qué comimos…" onChange={(e) => up({ notes: e.target.value })} />
          </label>
        )}
      </details>

      <div className="sheet-actions">
        <button type="button" className="btn block" onClick={() => commit(m)} disabled={!m.title.trim()}>
          {isNew ? (m.status === 'vista' ? 'Guardar película vista' : 'Agregar a por ver') : 'Guardar'}
        </button>
        {!isNew && (
          <div className="links">
            <button type="button" className="link danger" onClick={remove}>
              Borrar película
            </button>
          </div>
        )}
      </div>
    </Sheet>
  )
}

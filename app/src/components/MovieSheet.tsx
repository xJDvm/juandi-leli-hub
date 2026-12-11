import { useRef, useState } from 'react'
import { PhotoStrip } from './Photos'
import { Sheet } from './Sheet'
import { Poster } from './Poster'
import { StarInput } from './StarRating'
import { Stars } from './StarRating'
import { PosterSearch } from './PosterSearch'
import { currentUser, deleteMovie, newMovie, saveMovie } from '../lib/store'
import { tmdbAvailable } from '../lib/tmdb'
import { fmtScore, formatDate, today } from '../lib/format'
import { PEOPLE, PLACES, STATUS_LABEL, type Movie, type MovieStatus, type Person, type SeenBefore } from '../lib/types'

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

/**
 * Ficha de película. Se abre en lectura; "Ya la vimos" lleva a un paso corto (fecha, lugar y
 * notas) y "Editar" al formulario completo. Para agregar basta el título.
 */
export function MovieSheet({ movie, onClose }: { movie: Movie | null; onClose: () => void }) {
  const isNew = movie === null
  const [mode, setMode] = useState<Mode>(isNew ? 'edit' : 'view')
  const [m, setM] = useState<Movie>(() => {
    if (movie) return movie
    const me = currentUser()
    return newMovie({ title: '', recommendedBy: me ? [me] : [] })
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
                {m.place && <span>{m.place}</span>}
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
        <div>
          <label className="field">
            <span>Cuándo</span>
            <input className="input" type="date" value={m.watchedOn ?? ''} onChange={(e) => up({ watchedOn: e.target.value || null })} />
          </label>
          <div className="field">
            <span>Dónde</span>
            <div className="chips">
              {PLACES.map((p) => (
                <button type="button" key={p} className={`chip ${m.place === p ? 'on' : ''}`} onClick={() => up({ place: m.place === p ? null : p })}>
                  {p}
                </button>
              ))}
            </div>
          </div>
        </div>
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
    <Sheet title={isNew ? 'Nueva película' : 'Editar'} onClose={onClose} closeRef={closeRef}>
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

      {!isNew && m.status === 'vista' && (
        <>
          <div className="row2">
            <label className="field">
              <span>Cuándo</span>
              <input className="input" type="date" value={m.watchedOn ?? ''} onChange={(e) => up({ watchedOn: e.target.value || null })} />
            </label>
            <label className="field">
              <span>Dónde</span>
              <input className="input" list="places" value={m.place ?? ''} placeholder="Cine, casa…" onChange={(e) => up({ place: e.target.value })} />
              <datalist id="places">
                {PLACES.map((p) => (
                  <option key={p} value={p} />
                ))}
              </datalist>
            </label>
          </div>
          <StarInput label={PEOPLE.juandi} value={m.ratingJuandi} onChange={(v) => up({ ratingJuandi: v })} />
          <StarInput label={PEOPLE.leli} value={m.ratingLeli} onChange={(v) => up({ ratingLeli: v })} />
        </>
      )}

      <details className="more" open={!isNew}>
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
        <label className="field">
          <span>Notas</span>
          <textarea className="input" value={m.notes ?? ''} placeholder="Lo que pensamos, qué comimos…" onChange={(e) => up({ notes: e.target.value })} />
        </label>
      </details>

      <div className="sheet-actions">
        <button type="button" className="btn block" onClick={() => commit(m)} disabled={!m.title.trim()}>
          {isNew ? 'Agregar' : 'Guardar'}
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

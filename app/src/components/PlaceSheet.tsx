import { useRef, useState, type ReactNode } from 'react'
import { PhotoStrip } from './Photos'
import { Sheet } from './Sheet'
import { StarInput, Stars } from './StarRating'
import { IconCalendar, IconCup, IconExternal, IconFork, IconGlass, IconPin, IconPlane, IconTree } from './icons'
import { currentUser, deletePlace, newPlace, notify, saveDate, savePlace } from '../lib/store'
import { fmtScore, formatDate, today } from '../lib/format'
import { PEOPLE, PLACE_KIND_LABEL, type Person, type Place, type PlaceKind } from '../lib/types'

export const PLACE_ICON: Record<PlaceKind, () => ReactNode> = {
  restaurante: IconFork,
  cafe: IconCup,
  bar: IconGlass,
  paseo: IconTree,
  viaje: IconPlane,
  otro: IconPin,
}

/** El enlace guardado o, si no hay, una búsqueda en Google Maps con el nombre y la zona. */
export const mapsUrl = (p: Pick<Place, 'name' | 'area' | 'link'>) =>
  p.link ?? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent([p.name, p.area].filter(Boolean).join(', '))}`

type Mode = 'view' | 'edit' | 'visit' | 'plan'

/** El próximo sábado (o hoy si ya es sábado): la fecha más probable para un plan. */
function nextSaturday() {
  const d = new Date()
  d.setDate(d.getDate() + ((6 - d.getDay() + 7) % 7))
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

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

/** Ficha de lugar: se abre en lectura; "Ya fuimos", "Planear" y "Editar" son pasos aparte. */
export function PlaceSheet({ place, onClose }: { place: Place | null; onClose: () => void }) {
  const isNew = place === null
  const [mode, setMode] = useState<Mode>(isNew ? 'edit' : 'view')
  const [p, setP] = useState<Place>(() => {
    if (place) return place
    const me = currentUser()
    return newPlace({ name: '', recommendedBy: me ? [me] : [] })
  })
  const [planOn, setPlanOn] = useState(nextSaturday)
  const up = (patch: Partial<Place>) => setP((prev) => ({ ...prev, ...patch }))
  const closeRef = useRef<(() => void) | null>(null)
  const dismiss = () => (closeRef.current ?? onClose)()
  const linkOk = !p.link?.trim() || /^https?:\/\//i.test(p.link.trim())

  const toggleRec = (who: Person) =>
    up({ recommendedBy: p.recommendedBy.includes(who) ? p.recommendedBy.filter((x) => x !== who) : [...p.recommendedBy, who] })

  const commit = (next: Place) => {
    if (!next.name.trim() || !linkOk) return
    dismiss()
    savePlace({ ...next, name: next.name.trim(), area: next.area?.trim() || null, link: next.link?.trim() || null, notes: next.notes?.trim() || null })
  }

  const remove = () => {
    dismiss()
    deletePlace(p.id)
  }

  const plan = () => {
    if (!planOn) return
    dismiss()
    saveDate({
      id: crypto.randomUUID(),
      title: `Ir a ${p.name}`,
      date: planOn,
      kind: 'plan',
      repeats: false,
      notes: [p.area, p.link].filter(Boolean).join(' · ') || null,
      createdAt: new Date().toISOString(),
    })
    notify('Plan guardado en Nosotros')
  }

  // ---------- Lectura ----------
  if (mode === 'view') {
    const me = currentUser()
    const missing = p.status === 'fuimos' && (me ? p[me === 'leli' ? 'ratingLeli' : 'ratingJuandi'] === null : p.ratingJuandi === null || p.ratingLeli === null)
    const idea = p.recommendedBy.length ? `Idea de ${p.recommendedBy.map((w) => PEOPLE[w]).join(' y ')}` : null
    return (
      <Sheet title={p.name} onClose={onClose} closeRef={closeRef}>
        <div className="meta-line" style={{ marginTop: -4 }}>
          <span>{[PLACE_KIND_LABEL[p.kind], p.area].filter(Boolean).join(' · ')}</span>
          {idea && <span>{idea}</span>}
        </div>
        {p.status === 'fuimos' && (
          <>
            <div className="scores">
              <ScoreRow name={PEOPLE.juandi} value={p.ratingJuandi} />
              <ScoreRow name={PEOPLE.leli} value={p.ratingLeli} />
            </div>
            {p.visitedOn && (
              <div className="meta-line">
                <span>Fueron el {formatDate(p.visitedOn)}</span>
              </div>
            )}
          </>
        )}
        {p.notes && <p className="notes">{p.notes}</p>}
        {p.status === 'fuimos' && <PhotoStrip owner={`place:${p.id}`} />}
        <div className="sheet-actions">
          {p.status === 'por_ir' && (
            <button className="btn block" onClick={() => { up({ status: 'fuimos', visitedOn: p.visitedOn ?? today() }); setMode('visit') }}>
              Ya fuimos
            </button>
          )}
          {missing && (
            <button className="btn block" onClick={() => setMode('visit')}>
              Calificar
            </button>
          )}
          <a className="btn ghost block" href={mapsUrl(p)} target="_blank" rel="noreferrer">
            <IconExternal /> {p.link ? 'Abrir enlace' : 'Abrir en Maps'}
          </a>
          <div className="links">
            {p.status === 'por_ir' && (
              <button className="link" onClick={() => setMode('plan')}>
                <IconCalendar /> Planear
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

  // ---------- Planear: crea una fecha "plan" que aparece en la cuenta regresiva ----------
  if (mode === 'plan') {
    return (
      <Sheet title={`¿Cuándo van a ${p.name}?`} onClose={onClose} closeRef={closeRef}>
        <label className="field">
          <span>Fecha</span>
          <input className="input" type="date" value={planOn} min={today()} onChange={(e) => setPlanOn(e.target.value)} />
        </label>
        <p className="muted small">Aparecerá en Nosotros y en Hoy con la cuenta regresiva.</p>
        <div className="sheet-actions">
          <button className="btn block" onClick={plan} disabled={!planOn}>
            Guardar plan
          </button>
        </div>
      </Sheet>
    )
  }

  // ---------- "Ya fuimos": un solo paso ----------
  if (mode === 'visit') {
    return (
      <Sheet title="¿Qué tal estuvo?" onClose={onClose} closeRef={closeRef}>
        <label className="field">
          <span>Cuándo</span>
          <input className="input" type="date" value={p.visitedOn ?? ''} onChange={(e) => up({ visitedOn: e.target.value || null })} />
        </label>
        <StarInput label={PEOPLE.juandi} value={p.ratingJuandi} onChange={(v) => up({ ratingJuandi: v })} />
        <StarInput label={PEOPLE.leli} value={p.ratingLeli} onChange={(v) => up({ ratingLeli: v })} />
        <div className="sheet-actions">
          <button className="btn block" onClick={() => commit({ ...p, status: 'fuimos' })}>
            Guardar
          </button>
        </div>
      </Sheet>
    )
  }

  // ---------- Agregar / editar ----------
  return (
    <Sheet title={isNew ? 'Nuevo lugar' : 'Editar'} onClose={onClose} closeRef={closeRef}>
      <label className="field">
        <span>Nombre</span>
        <input
          className="input"
          value={p.name}
          onChange={(e) => up({ name: e.target.value })}
          onKeyDown={(e) => e.key === 'Enter' && isNew && commit(p)}
          enterKeyHint="done"
          placeholder="Ese restaurante del que hablamos"
          autoFocus={isNew}
        />
      </label>
      <div className="field">
        <span>Tipo</span>
        <div className="chips scroll">
          {(Object.keys(PLACE_KIND_LABEL) as PlaceKind[]).map((k) => (
            <button type="button" key={k} className={`chip ${p.kind === k ? 'on' : ''}`} onClick={() => up({ kind: k })}>
              {PLACE_KIND_LABEL[k]}
            </button>
          ))}
        </div>
      </div>

      {!isNew && p.status === 'fuimos' && (
        <>
          <label className="field">
            <span>Cuándo fueron</span>
            <input className="input" type="date" value={p.visitedOn ?? ''} onChange={(e) => up({ visitedOn: e.target.value || null })} />
          </label>
          <StarInput label={PEOPLE.juandi} value={p.ratingJuandi} onChange={(v) => up({ ratingJuandi: v })} />
          <StarInput label={PEOPLE.leli} value={p.ratingLeli} onChange={(v) => up({ ratingLeli: v })} />
        </>
      )}

      <details className="more" open={!isNew}>
        <summary>Más detalles</summary>
        <label className="field">
          <span>Zona o ciudad</span>
          <input className="input" value={p.area ?? ''} onChange={(e) => up({ area: e.target.value })} placeholder="Barrio, ciudad…" />
        </label>
        <label className="field">
          <span>Enlace</span>
          <input
            className="input"
            type="url"
            inputMode="url"
            value={p.link ?? ''}
            onChange={(e) => up({ link: e.target.value })}
            placeholder="Maps, Instagram…"
            aria-invalid={!linkOk}
          />
        </label>
        {!linkOk && <p className="field-hint">El enlace debe empezar con https://</p>}
        <div className="field">
          <span>Idea de</span>
          <div className="chips">
            {(Object.keys(PEOPLE) as Person[]).map((who) => (
              <button type="button" key={who} className={`chip ${p.recommendedBy.includes(who) ? 'on' : ''}`} onClick={() => toggleRec(who)}>
                {PEOPLE[who]}
              </button>
            ))}
          </div>
        </div>
        {!isNew && (
          <div className="field">
            <span>Estado</span>
            <div className="chips">
              <button type="button" className={`chip ${p.status === 'por_ir' ? 'on' : ''}`} onClick={() => up({ status: 'por_ir' })}>
                Por ir
              </button>
              <button type="button" className={`chip ${p.status === 'fuimos' ? 'on' : ''}`} onClick={() => up({ status: 'fuimos', visitedOn: p.visitedOn ?? today() })}>
                Ya fuimos
              </button>
            </div>
          </div>
        )}
        <label className="field">
          <span>Notas</span>
          <textarea className="input" value={p.notes ?? ''} placeholder="Qué pedir, horario, si hay que reservar…" onChange={(e) => up({ notes: e.target.value })} />
        </label>
      </details>

      <div className="sheet-actions">
        <button type="button" className="btn block" onClick={() => commit(p)} disabled={!p.name.trim() || !linkOk}>
          {isNew ? 'Agregar' : 'Guardar'}
        </button>
        {!isNew && (
          <div className="links">
            <button type="button" className="link danger" onClick={remove}>
              Borrar lugar
            </button>
          </div>
        )}
      </div>
    </Sheet>
  )
}

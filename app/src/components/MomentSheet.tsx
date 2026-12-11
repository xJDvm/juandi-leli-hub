import { useRef, useState } from 'react'
import { Sheet } from './Sheet'
import { PhotoStrip } from './Photos'
import { fmtFull, parseDate } from '../lib/dates'
import { today } from '../lib/format'
import { deleteMoment, saveMoment } from '../lib/store'
import { PEOPLE, type Moment } from '../lib/types'

export const blankMoment = (): Moment => ({
  id: crypto.randomUUID(),
  title: '',
  happenedOn: today(),
  notes: null,
  createdAt: new Date().toISOString(),
})

/** Un recuerdo: se lee con sus fotos; al crearlo queda abierto para agregarle fotos. */
export function MomentSheet({ moment, isNew, onClose }: { moment: Moment; isNew: boolean; onClose: () => void }) {
  const [editing, setEditing] = useState(isNew)
  const [m, setM] = useState(moment)
  const [created, setCreated] = useState(!isNew)
  const up = (patch: Partial<Moment>) => setM((p) => ({ ...p, ...patch }))
  const closeRef = useRef<(() => void) | null>(null)
  const dismiss = () => (closeRef.current ?? onClose)()

  const save = () => {
    if (!m.title.trim() || !m.happenedOn) return
    const saved = { ...m, title: m.title.trim(), notes: m.notes?.trim() || null }
    saveMoment(saved)
    setM(saved)
    setCreated(true)
    setEditing(false)
  }

  if (!editing) {
    return (
      <Sheet title={m.title} onClose={onClose} closeRef={closeRef}>
        <div className="meta-line" style={{ marginTop: -4 }}>
          <span>{fmtFull(parseDate(m.happenedOn))}</span>
          {m.createdBy && <span>Lo guardó {PEOPLE[m.createdBy]}</span>}
        </div>
        <PhotoStrip owner={`moment:${m.id}`} />
        {m.notes && <p className="notes">{m.notes}</p>}
        <div className="sheet-actions">
          <div className="links">
            <button className="link" onClick={() => setEditing(true)}>
              Editar
            </button>
          </div>
        </div>
      </Sheet>
    )
  }

  return (
    <Sheet title={created ? 'Editar recuerdo' : 'Nuevo recuerdo'} onClose={onClose} closeRef={closeRef}>
      <label className="field">
        <span>Qué pasó</span>
        <input className="input" value={m.title} onChange={(e) => up({ title: e.target.value })} placeholder="Picnic en el parque" autoFocus={!created} />
      </label>
      <label className="field">
        <span>Cuándo</span>
        <input className="input" type="date" value={m.happenedOn} max={today()} onChange={(e) => up({ happenedOn: e.target.value })} />
      </label>
      <label className="field">
        <span>Para recordar</span>
        <textarea className="input" value={m.notes ?? ''} onChange={(e) => up({ notes: e.target.value })} placeholder="Lo que no queremos olvidar…" />
      </label>
      <div className="sheet-actions">
        <button className="btn block" onClick={save} disabled={!m.title.trim() || !m.happenedOn}>
          {created ? 'Guardar' : 'Guardar y agregar fotos'}
        </button>
        {created && (
          <div className="links">
            <button
              className="link danger"
              onClick={() => {
                dismiss()
                deleteMoment(m.id)
              }}
            >
              Borrar recuerdo
            </button>
          </div>
        )}
      </div>
    </Sheet>
  )
}

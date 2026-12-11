import { useRef, useState } from 'react'
import { PhotoStrip } from './Photos'
import { Sheet } from './Sheet'
import { IconCalendar } from './icons'
import { addDays, countdown, downloadIcs, fmtFull, nextSaturday, occurrence, startOfToday, toIso, yearsLabel } from '../lib/dates'
import { formatDateLong } from '../lib/format'
import { deleteDate, saveDate } from '../lib/store'
import { DATE_KIND_LABEL, type DateKind, type SpecialDate } from '../lib/types'

export const blankDate = (partial?: Partial<SpecialDate>): SpecialDate => ({
  id: crypto.randomUUID(),
  title: '',
  date: '',
  kind: 'aniversario',
  repeats: true,
  notes: null,
  createdAt: new Date().toISOString(),
  ...partial,
})

/** Ficha de una fecha: primero se ve (cuánto falta, cuándo cae); editar va aparte. */
export function DateSheet({ item, isNew, onClose }: { item: SpecialDate; isNew: boolean; onClose: () => void }) {
  const [editing, setEditing] = useState(isNew)
  const [d, setD] = useState<SpecialDate>(item)
  const up = (patch: Partial<SpecialDate>) => setD((prev) => ({ ...prev, ...patch }))
  const closeRef = useRef<(() => void) | null>(null)
  const dismiss = () => (closeRef.current ?? onClose)()
  const valid = d.title.trim() && d.date

  // Aniversarios y cumpleaños se repiten; un plan es una sola vez. Solo "Otra" pregunta.
  const setKind = (kind: DateKind) => up({ kind, repeats: kind === 'plan' ? false : kind === 'otro' ? d.repeats : true })

  const save = () => {
    if (!valid) return
    dismiss()
    saveDate({ ...d, title: d.title.trim(), notes: d.notes?.trim() || null })
  }

  const remove = () => {
    dismiss()
    deleteDate(d.id)
  }

  if (!editing) {
    const o = occurrence(item)
    return (
      <Sheet title={item.title} onClose={onClose} closeRef={closeRef}>
        <p className="detail-big">{o.days === 0 ? '¡Es hoy!' : countdown(o.days)}</p>
        <div className="meta-line" style={{ marginTop: 10 }}>
          <span>{o.days >= 0 ? fmtFull(o.on) : formatDateLong(item.date)}</span>
          {yearsLabel(o) && <span>{yearsLabel(o)}</span>}
          <span>{item.repeats ? 'Cada año' : DATE_KIND_LABEL[item.kind]}</span>
        </div>
        {item.notes && <p className="notes">{item.notes}</p>}
        <PhotoStrip owner={`date:${item.id}`} />
        <div className="sheet-actions">
          <button className="btn ghost block" onClick={() => downloadIcs(item)}>
            <IconCalendar /> Añadir al calendario
          </button>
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
    <Sheet title={isNew ? 'Nueva fecha' : 'Editar fecha'} onClose={onClose} closeRef={closeRef}>
      <label className="field">
        <span>Nombre</span>
        <input className="input" value={d.title} onChange={(e) => up({ title: e.target.value })} placeholder={d.kind === 'plan' ? 'Cena, concierto, viaje…' : d.kind === 'cumple' ? 'Cumple de…' : 'Nuestro aniversario'} autoFocus={isNew && !d.title} />
      </label>
      <div className="field">
        <span>Tipo</span>
        <div className="chips">
          {(Object.keys(DATE_KIND_LABEL) as DateKind[]).map((k) => (
            <button type="button" key={k} className={`chip ${d.kind === k ? 'on' : ''}`} onClick={() => setKind(k)}>
              {DATE_KIND_LABEL[k]}
            </button>
          ))}
        </div>
      </div>
      <label className="field">
        <span>{d.kind === 'cumple' ? 'Fecha de nacimiento' : d.repeats ? 'Desde cuándo' : 'Fecha'}</span>
        <input className="input" type="date" value={d.date} onChange={(e) => up({ date: e.target.value })} />
      </label>
      {d.kind === 'plan' && (
        <div className="chips quick-dates">
          {[
            ['Hoy', startOfToday()],
            ['Mañana', addDays(startOfToday(), 1)],
            ['Este sábado', nextSaturday()],
            ['En una semana', addDays(startOfToday(), 7)],
          ].map(([label, on]) => (
            <button type="button" key={label as string} className={`chip ${d.date === toIso(on as Date) ? 'on' : ''}`} onClick={() => up({ date: toIso(on as Date) })}>
              {label as string}
            </button>
          ))}
        </div>
      )}
      {d.kind === 'otro' && (
        <div className="field">
          <span>¿Se repite?</span>
          <div className="segmented slider" style={{ ['--i' as string]: d.repeats ? 0 : 1, ['--n' as string]: 2 }}>
            <button type="button" className={d.repeats ? 'on' : ''} onClick={() => up({ repeats: true })}>
              Cada año
            </button>
            <button type="button" className={!d.repeats ? 'on' : ''} onClick={() => up({ repeats: false })}>
              Una sola vez
            </button>
          </div>
        </div>
      )}
      <details className="more" open={!!d.notes}>
        <summary>Notas</summary>
        <textarea className="input" value={d.notes ?? ''} onChange={(e) => up({ notes: e.target.value })} placeholder="Reservar, comprar regalo…" />
      </details>
      <div className="sheet-actions">
        <button type="button" className="btn block" onClick={save} disabled={!valid}>
          {isNew ? 'Agregar' : 'Guardar'}
        </button>
        {!isNew && (
          <div className="links">
            <button type="button" className="link danger" onClick={remove}>
              Borrar fecha
            </button>
          </div>
        )}
      </div>
    </Sheet>
  )
}

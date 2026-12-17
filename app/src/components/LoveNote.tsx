import { useRef, useState } from 'react'
import { Sheet } from './Sheet'
import { IconHeart } from './icons'
import { ago } from '../lib/format'
import { markNoteRead, notify, sendLoveNote } from '../lib/store'
import { PEOPLE, type LoveNote, type Person } from '../lib/types'

const PRESETS = ['Pensé en ti', 'Te extraño', 'Te amo', '¿Ya comiste?']

/** La nota sin leer del otro, arriba en Hoy, hasta que la marques como vista. */
export function LoveNoteCard({ note }: { note: LoveNote }) {
  return (
    <div className="love-note" role="status">
      <span className="love-note-from">
        <IconHeart /> {PEOPLE[note.from]} pensó en ti · {ago(note.createdAt)}
      </span>
      <p>{note.text}</p>
      <button className="link" onClick={() => markNoteRead(note)}>
        Recibido
      </button>
    </div>
  )
}

export function LoveNoteSheet({ to, onClose }: { to: Person; onClose: () => void }) {
  const [text, setText] = useState('')
  const closeRef = useRef<(() => void) | null>(null)
  const send = (t: string) => {
    if (!t.trim()) return
    ;(closeRef.current ?? onClose)()
    sendLoveNote(t.trim())
    notify(`Le llegará a ${PEOPLE[to]}`)
  }
  return (
    <Sheet title={`Para ${PEOPLE[to]}`} onClose={onClose} closeRef={closeRef}>
      <div className="chips" style={{ marginBottom: 16 }}>
        {PRESETS.map((p) => (
          <button key={p} className="chip" onClick={() => send(p)}>
            {p}
          </button>
        ))}
      </div>
      <label className="field">
        <span>O escribe algo</span>
        <textarea className="input" value={text} maxLength={280} onChange={(e) => setText(e.target.value)} placeholder="Me acordé de ti porque…" />
      </label>
      <div className="sheet-actions">
        <button className="btn block" onClick={() => send(text)} disabled={!text.trim()}>
          Enviar
        </button>
      </div>
    </Sheet>
  )
}

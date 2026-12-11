import { useMemo, useRef, useState } from 'react'
import { Sheet } from '../components/Sheet'
import { IconCheck, IconList } from '../components/icons'
import { Empty, PageHead } from '../components/ui'
import { ago } from '../lib/format'
import { clearDoneItems, currentUser, deleteListItem, saveListItem, toggleListItem, useStore } from '../lib/store'
import { PEOPLE, type ListItem } from '../lib/types'

function EditSheet({ item, onClose }: { item: ListItem; onClose: () => void }) {
  const [text, setText] = useState(item.text)
  const closeRef = useRef<(() => void) | null>(null)
  const dismiss = () => (closeRef.current ?? onClose)()
  return (
    <Sheet title="Editar" onClose={onClose} closeRef={closeRef}>
      <label className="field">
        <span>Qué</span>
        <input className="input" value={text} onChange={(e) => setText(e.target.value)} autoFocus />
      </label>
      {item.createdBy && <p className="muted small">La agregó {PEOPLE[item.createdBy]} · {ago(item.createdAt)}</p>}
      <div className="sheet-actions">
        <button
          className="btn block"
          disabled={!text.trim()}
          onClick={() => {
            dismiss()
            saveListItem({ ...item, text: text.trim() })
          }}
        >
          Guardar
        </button>
        <div className="links">
          <button
            className="link danger"
            onClick={() => {
              dismiss()
              deleteListItem(item.id)
            }}
          >
            Borrar
          </button>
        </div>
      </div>
    </Sheet>
  )
}

/** Lista compartida: escribir y Enter para agregar; tocar el círculo para tachar. */
export function List() {
  const items = useStore((s) => s.list)
  const [draft, setDraft] = useState('')
  const [editing, setEditing] = useState<ListItem | null>(null)
  const [showDone, setShowDone] = useState(false)
  const me = currentUser()

  const { todo, done } = useMemo(
    () => ({
      todo: items.filter((i) => !i.done).sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
      done: items.filter((i) => i.done).sort((a, b) => (b.doneAt ?? '').localeCompare(a.doneAt ?? '')),
    }),
    [items],
  )

  const add = () => {
    // Varias cosas de una vez separadas por coma: "leche, pan, huevos".
    const parts = draft.split(/[,\n]/).map((t) => t.trim()).filter(Boolean)
    parts.reverse().forEach((text) =>
      saveListItem({ id: crypto.randomUUID(), text, done: false, doneAt: null, createdAt: new Date().toISOString() }),
    )
    setDraft('')
  }

  const row = (item: ListItem) => (
    <div key={item.id} className={`check-row${item.done ? ' done' : ''}`}>
      <button className="check" onClick={() => toggleListItem(item)} aria-label={item.done ? `Desmarcar ${item.text}` : `Tachar ${item.text}`} aria-pressed={item.done}>
        {item.done && <IconCheck />}
      </button>
      <button className="check-text" onClick={() => setEditing(item)}>
        {item.text}
        {!item.done && item.createdBy && item.createdBy !== me && <small>{PEOPLE[item.createdBy]}</small>}
      </button>
    </div>
  )

  return (
    <>
      <PageHead title="Lista" back />

      <form
        className="quick-add"
        onSubmit={(e) => {
          e.preventDefault()
          add()
        }}
      >
        <input className="input" value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="Agregar… (leche, pan, pilas)" enterKeyHint="done" aria-label="Agregar a la lista" />
        {draft.trim() && (
          <button className="btn" type="submit">
            Agregar
          </button>
        )}
      </form>

      {todo.length === 0 ? (
        <Empty icon={<IconList />} text={done.length ? 'Todo tachado. Bien ahí.' : 'Lo que haya que comprar o hacer, lo ven los dos al instante.'} />
      ) : (
        <div className="check-list">{todo.map(row)}</div>
      )}

      {done.length > 0 && (
        <section className="section">
          <div className="section-row">
            <button className="link" onClick={() => setShowDone(!showDone)}>
              {showDone ? 'Ocultar tachadas' : `Tachadas (${done.length})`}
            </button>
            {showDone && (
              <button className="link danger" onClick={clearDoneItems}>
                Borrar tachadas
              </button>
            )}
          </div>
          {showDone && <div className="check-list">{done.slice(0, 50).map(row)}</div>}
        </section>
      )}

      {editing && <EditSheet key={editing.id} item={editing} onClose={() => setEditing(null)} />}
    </>
  )
}

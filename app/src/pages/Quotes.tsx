import { useMemo, useRef, useState } from 'react'
import { Sheet } from '../components/Sheet'
import { IconPlus, IconQuote } from '../components/icons'
import { Empty, PageHead } from '../components/ui'
import { formatDate, today } from '../lib/format'
import { currentUser, deleteQuote, saveQuote, useStore } from '../lib/store'
import { PEOPLE, type Quote, type QuoteAuthor } from '../lib/types'

const AUTHORS: Record<QuoteAuthor, string> = { ...PEOPLE, ambos: 'Los dos' }

function QuoteSheet({ quote, onClose }: { quote: Quote | null; onClose: () => void }) {
  const isNew = quote === null
  const [q, setQ] = useState<Quote>(() => {
    if (quote) return quote
    // Casi siempre se guarda lo que dijo la otra persona.
    const me = currentUser()
    return {
      id: crypto.randomUUID(),
      text: '',
      saidBy: me ? (me === 'juandi' ? 'leli' : 'juandi') : null,
      saidOn: today(),
      context: null,
      createdAt: new Date().toISOString(),
    }
  })
  const up = (patch: Partial<Quote>) => setQ((prev) => ({ ...prev, ...patch }))
  const closeRef = useRef<(() => void) | null>(null)
  const dismiss = () => (closeRef.current ?? onClose)()

  const save = () => {
    if (!q.text.trim()) return
    dismiss()
    saveQuote({ ...q, text: q.text.trim(), context: q.context?.trim() || null })
  }

  const remove = () => {
    dismiss()
    deleteQuote(q.id)
  }

  return (
    <Sheet title={isNew ? 'Nueva frase' : 'Editar frase'} onClose={onClose} closeRef={closeRef}>
      <label className="field">
        <span>Frase</span>
        <textarea className="input" value={q.text} onChange={(e) => up({ text: e.target.value })} placeholder="El mundo es un maní" autoFocus={isNew} />
      </label>
      <div className="field">
        <span>¿Quién la dijo?</span>
        <div className="chips">
          {(Object.keys(AUTHORS) as QuoteAuthor[]).map((a) => (
            <button type="button" key={a} className={`chip ${q.saidBy === a ? 'on' : ''}`} onClick={() => up({ saidBy: q.saidBy === a ? null : a })}>
              {AUTHORS[a]}
            </button>
          ))}
        </div>
      </div>
      <details className="more" open={!isNew && !!q.context}>
        <summary>Más detalles</summary>
        <label className="field">
          <span>Fecha</span>
          <input className="input" type="date" value={q.saidOn ?? ''} onChange={(e) => up({ saidOn: e.target.value || null })} />
        </label>
        <label className="field">
          <span>Contexto</span>
          <input className="input" value={q.context ?? ''} onChange={(e) => up({ context: e.target.value })} placeholder="Dónde, por qué…" />
        </label>
      </details>
      <div className="sheet-actions">
        <button type="button" className="btn block" onClick={save} disabled={!q.text.trim()}>
          {isNew ? 'Agregar' : 'Guardar'}
        </button>
        {!isNew && (
          <div className="links">
            <button type="button" className="link danger" onClick={remove}>
              Borrar frase
            </button>
          </div>
        )}
      </div>
    </Sheet>
  )
}

export function Quotes() {
  const quotes = useStore((s) => s.quotes)
  const [open, setOpen] = useState<Quote | null | 'new'>(null)
  const sorted = useMemo(
    () => [...quotes].sort((a, b) => (b.saidOn ?? b.createdAt).localeCompare(a.saidOn ?? a.createdAt)),
    [quotes],
  )

  return (
    <>
      <PageHead title="Frases" back>
        <button className="icon-btn" onClick={() => setOpen('new')} aria-label="Agregar frase">
          <IconPlus />
        </button>
      </PageHead>

      {sorted.length === 0 ? (
        <Empty icon={<IconQuote />} text="Cuando alguno diga algo memorable, guárdenlo aquí." action="Agregar frase" onAction={() => setOpen('new')} />
      ) : (
        <div>
          {sorted.map((q) => {
            const meta = [q.saidBy && AUTHORS[q.saidBy], formatDate(q.saidOn), q.context].filter(Boolean).join(' · ')
            return (
              <button key={q.id} className="quote-item" onClick={() => setOpen(q)}>
                <p className="quote-text">{q.text}</p>
                {meta && <div className="quote-meta">{meta}</div>}
              </button>
            )
          })}
        </div>
      )}

      {open && <QuoteSheet key={open === 'new' ? 'new' : open.id} quote={open === 'new' ? null : open} onClose={() => setOpen(null)} />}
    </>
  )
}

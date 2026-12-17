import { useMemo, useRef, useState } from 'react'
import { Sheet } from '../components/Sheet'
import { IconExternal, IconGift, IconPlus } from '../components/icons'
import { Empty, PageHead } from '../components/ui'
import { countdown, timeline } from '../lib/dates'
import { isHttpUrl } from '../lib/format'
import { currentUser, deleteGift, saveGift, useStore } from '../lib/store'
import { GIFT_STATUS_LABEL, PEOPLE, otherOf, type Gift, type GiftStatus } from '../lib/types'

const blank = (): Gift => ({ id: crypto.randomUUID(), title: '', link: null, price: null, status: 'idea', notes: null, createdAt: new Date().toISOString() })
const host = (url: string | null) => {
  try {
    return url ? new URL(url).hostname.replace(/^www\./, '') : null
  } catch {
    return null
  }
}

function GiftSheet({ gift, isNew, onClose }: { gift: Gift; isNew: boolean; onClose: () => void }) {
  const [g, setG] = useState(gift)
  const up = (patch: Partial<Gift>) => setG((p) => ({ ...p, ...patch }))
  const closeRef = useRef<(() => void) | null>(null)
  const dismiss = () => (closeRef.current ?? onClose)()
  const linkOk = !g.link?.trim() || isHttpUrl(g.link)

  const save = () => {
    if (!g.title.trim() || !linkOk) return
    dismiss()
    saveGift({ ...g, title: g.title.trim(), link: g.link?.trim() || null, price: g.price?.trim() || null, notes: g.notes?.trim() || null })
  }

  return (
    <Sheet title={isNew ? 'Nueva idea' : 'Idea de regalo'} onClose={onClose} closeRef={closeRef}>
      <label className="field">
        <span>Qué</span>
        <input className="input" value={g.title} onChange={(e) => up({ title: e.target.value })} placeholder="Ese libro que mencionó" autoFocus={isNew} />
      </label>
      {!isNew && (
        <div className="field">
          <span>Estado</span>
          <div className="chips">
            {(Object.keys(GIFT_STATUS_LABEL) as GiftStatus[]).map((s) => (
              <button type="button" key={s} className={`chip ${g.status === s ? 'on' : ''}`} onClick={() => up({ status: s })}>
                {GIFT_STATUS_LABEL[s]}
              </button>
            ))}
          </div>
        </div>
      )}
      <details className="more" open={!isNew && !!(g.link || g.price || g.notes)}>
        <summary>Más detalles</summary>
        <label className="field">
          <span>Precio aproximado</span>
          <input className="input" value={g.price ?? ''} onChange={(e) => up({ price: e.target.value })} placeholder="$80.000" />
        </label>
        <label className="field">
          <span>Enlace</span>
          <input className="input" type="url" inputMode="url" value={g.link ?? ''} onChange={(e) => up({ link: e.target.value })} placeholder="Dónde comprarlo" aria-invalid={!linkOk} />
        </label>
        {!linkOk && <p className="field-hint">El enlace debe empezar con https://</p>}
        <label className="field">
          <span>Notas</span>
          <textarea className="input" value={g.notes ?? ''} onChange={(e) => up({ notes: e.target.value })} placeholder="Talla, color, para qué ocasión…" />
        </label>
      </details>
      <div className="sheet-actions">
        <button className="btn block" onClick={save} disabled={!g.title.trim() || !linkOk}>
          {isNew ? 'Agregar' : 'Guardar'}
        </button>
        <div className="links">
          {!isNew && isHttpUrl(g.link) && (
            <a className="link" href={g.link} target="_blank" rel="noreferrer">
              <IconExternal /> Abrir enlace
            </a>
          )}
          {!isNew && (
            <button
              className="link danger"
              onClick={() => {
                dismiss()
                deleteGift(g.id)
              }}
            >
              Borrar
            </button>
          )}
        </div>
      </div>
    </Sheet>
  )
}

/** Ideas de regalo: privadas, el servidor solo se las entrega a quien las escribió. */
export function Gifts() {
  const gifts = useStore((s) => s.gifts)
  const dates = useStore((s) => s.dates)
  const me = currentUser()
  const other = me ? otherOf(me) : null
  const [tab, setTab] = useState<'idea' | 'listo'>('idea')
  const [open, setOpen] = useState<{ gift: Gift; isNew: boolean } | null>(null)

  const occasion = useMemo(() => {
    const name = other ? PEOPLE[other].toLowerCase() : ''
    return timeline(dates).upcoming.find((o) => o.item.kind === 'aniversario' || (o.item.kind === 'cumple' && o.item.title.toLowerCase().includes(name))) ?? null
  }, [dates, other])

  const ideas = gifts.filter((g) => g.status === 'idea').sort((a, b) => b.createdAt.localeCompare(a.createdAt))
  const ready = gifts.filter((g) => g.status !== 'idea').sort((a, b) => b.createdAt.localeCompare(a.createdAt))
  const list = tab === 'idea' ? ideas : ready

  return (
    <>
      <PageHead title="Regalos" back>
        <button className="icon-btn" onClick={() => setOpen({ gift: blank(), isNew: true })} aria-label="Agregar idea">
          <IconPlus />
        </button>
      </PageHead>
      <p className="muted small" style={{ margin: '-12px 0 20px' }}>
        Solo tú las ves{other ? `: ${PEOPLE[other]} no` : ''}.
        {occasion && ` ${occasion.item.title}: ${occasion.days === 0 ? '¡es hoy!' : countdown(occasion.days).toLowerCase()}.`}
      </p>

      {gifts.length > 0 && (
        <div className="segmented slider" role="tablist" style={{ ['--i' as string]: tab === 'idea' ? 0 : 1, ['--n' as string]: 2 }}>
          <button role="tab" aria-selected={tab === 'idea'} className={tab === 'idea' ? 'on' : ''} onClick={() => setTab('idea')}>
            Ideas<span className="count">{ideas.length}</span>
          </button>
          <button role="tab" aria-selected={tab === 'listo'} className={tab === 'listo' ? 'on' : ''} onClick={() => setTab('listo')}>
            Compradas<span className="count">{ready.length}</span>
          </button>
        </div>
      )}

      {list.length === 0 ? (
        <Empty
          icon={<IconGift />}
          text={tab === 'idea' ? `Cuando ${other ? PEOPLE[other] : 'el otro'} mencione algo que le gusta, anótalo aquí.` : 'Lo que ya compraste o regalaste queda aquí.'}
          action={tab === 'idea' ? 'Agregar idea' : undefined}
          onAction={() => setOpen({ gift: blank(), isNew: true })}
        />
      ) : (
        <div className="rows">
          {list.map((g) => (
            <button key={g.id} className="row" onClick={() => setOpen({ gift: g, isNew: false })}>
              <span className="row-main">
                <strong>{g.title}</strong>
                {(g.price || g.link) && <span>{[g.price, host(g.link)].filter(Boolean).join(' · ')}</span>}
              </span>
              {g.status !== 'idea' && <span className="row-end">{GIFT_STATUS_LABEL[g.status]}</span>}
            </button>
          ))}
        </div>
      )}

      {open && <GiftSheet key={open.gift.id} gift={open.gift} isNew={open.isNew} onClose={() => setOpen(null)} />}
    </>
  )
}

import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { PLACE_ICON, PlaceSheet } from '../components/PlaceSheet'
import { IconDice, IconPin, IconPlus } from '../components/icons'
import { Empty, PageHead } from '../components/ui'
import { avg, fmtScore, formatDate } from '../lib/format'
import { useStore } from '../lib/store'
import { PLACE_KIND_LABEL, type Place, type PlaceKind } from '../lib/types'

type Tab = 'por_ir' | 'fuimos'
/** Los filtros por tipo solo aparecen cuando la pestaña ya tiene varios lugares. */
const FILTER_FROM = 6

export function Places() {
  const places = useStore((s) => s.places)
  const [tab, setTab] = useState<Tab>('por_ir')
  const [kind, setKind] = useState<PlaceKind | null>(null)
  const [open, setOpen] = useState<Place | null | 'new'>(null)

  const { toGo, been } = useMemo(
    () => ({
      toGo: places.filter((p) => p.status === 'por_ir').sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
      been: places.filter((p) => p.status === 'fuimos').sort((a, b) => (b.visitedOn ?? '').localeCompare(a.visitedOn ?? '')),
    }),
    [places],
  )

  const all = tab === 'por_ir' ? toGo : been
  const kinds = (Object.keys(PLACE_KIND_LABEL) as PlaceKind[]).filter((k) => all.some((p) => p.kind === k))
  const showFilters = all.length >= FILTER_FROM && kinds.length > 1
  const list = showFilters && kind ? all.filter((p) => p.kind === kind) : all

  const switchTab = (t: Tab) => {
    setTab(t)
    setKind(null)
  }

  return (
    <>
      <PageHead title="Lugares">
        <Link to="/ruleta?w=places" className="icon-btn" aria-label="Decidir con la ruleta">
          <IconDice />
        </Link>
        <button className="icon-btn" onClick={() => setOpen('new')} aria-label="Agregar lugar">
          <IconPlus />
        </button>
      </PageHead>

      <div className="segmented slider" role="tablist" style={{ ['--i' as string]: tab === 'por_ir' ? 0 : 1, ['--n' as string]: 2 }}>
        <button role="tab" aria-selected={tab === 'por_ir'} className={tab === 'por_ir' ? 'on' : ''} onClick={() => switchTab('por_ir')}>
          Por ir<span className="count">{toGo.length}</span>
        </button>
        <button role="tab" aria-selected={tab === 'fuimos'} className={tab === 'fuimos' ? 'on' : ''} onClick={() => switchTab('fuimos')}>
          Ya fuimos<span className="count">{been.length}</span>
        </button>
      </div>

      {showFilters && (
        <div className="chips scroll" style={{ marginBottom: 12 }} aria-label="Filtrar por tipo">
          <button className={`chip${kind === null ? ' on' : ''}`} onClick={() => setKind(null)}>
            Todos
          </button>
          {kinds.map((k) => (
            <button key={k} className={`chip${kind === k ? ' on' : ''}`} onClick={() => setKind(kind === k ? null : k)}>
              {PLACE_KIND_LABEL[k]}
            </button>
          ))}
        </div>
      )}

      {list.length === 0 ? (
        tab === 'por_ir' ? (
          <Empty icon={<IconPin />} text="Anoten ese restaurante, café o viaje que tienen pendiente." action="Agregar lugar" onAction={() => setOpen('new')} />
        ) : (
          <Empty icon={<IconPin />} text="Cuando vayan a uno, márquenlo como “Ya fuimos” y pónganle nota." />
        )
      ) : (
        <div className="rows">
          {list.map((p) => {
            const Icon = PLACE_ICON[p.kind]
            const a = avg([p.ratingJuandi, p.ratingLeli])
            const meta = p.status === 'fuimos' ? [formatDate(p.visitedOn), p.area].filter(Boolean).join(' · ') : p.area
            return (
              <button key={p.id} className="row" onClick={() => setOpen(p)}>
                <span className="row-ico">
                  <Icon />
                </span>
                <span className="row-main">
                  <strong>{p.name}</strong>
                  {meta && <span>{meta}</span>}
                </span>
                {p.status === 'fuimos' && a !== null && <span className="row-end">★ {fmtScore(a)}</span>}
              </button>
            )
          })}
        </div>
      )}

      {open && <PlaceSheet key={open === 'new' ? 'new' : open.id} place={open === 'new' ? null : open} onClose={() => setOpen(null)} />}
    </>
  )
}

import { useEffect, useMemo, useRef, useState, type PointerEvent } from 'react'
import { useSearchParams } from 'react-router-dom'
import { DateSheet, blankDate } from '../components/DateSheet'
import { MomentSheet, blankMoment } from '../components/MomentSheet'
import { IconCalendar, IconCamera, IconChevronLeft, IconChevronRight, IconGrid, IconHeart, IconList, IconPlus, IconTimeline } from '../components/icons'
import { Empty, PageHead } from '../components/ui'
import {
  WEEKDAYS,
  addDays,
  addMonths,
  countdown,
  daysBetween,
  fmtFull,
  fmtMonth,
  fmtMonthYear,
  fmtWeekday,
  occurrencesIn,
  parseDate,
  startOfToday,
  toIso,
  yearsAt,
} from '../lib/dates'
import { photoUrl } from '../lib/photos'
import { useStore } from '../lib/store'
import { DATE_KIND_LABEL, type Moment, type Photo, type SpecialDate } from '../lib/types'

type View = 'proximas' | 'mes' | 'linea'
const VIEWS: { id: View; label: string; Icon: () => React.ReactNode }[] = [
  { id: 'proximas', label: 'Próximas', Icon: IconList },
  { id: 'mes', label: 'Mes', Icon: IconGrid },
  { id: 'linea', label: 'Línea', Icon: IconTimeline },
]

/** Un evento ya ubicado en un día: una fecha especial (en su ocurrencia) o un recuerdo. */
interface Ev {
  key: string
  on: Date
  title: string
  sub: string
  kind: 'date' | 'moment'
  tone: 'accent' | 'sand' | 'soft'
  date?: SpecialDate
  moment?: Moment
}

type Open = { date: SpecialDate; isNew: boolean } | { moment: Moment; isNew: boolean } | null

function eventsBetween(dates: SpecialDate[], moments: Moment[], from: Date, to: Date): Ev[] {
  const out: Ev[] = []
  for (const d of dates)
    for (const on of occurrencesIn(d, from, to)) {
      const y = yearsAt(d, on)
      out.push({
        key: `d-${d.id}-${toIso(on)}`,
        on,
        title: d.title,
        sub: y ? (d.kind === 'cumple' ? `Cumple ${y}` : `${y} ${y === 1 ? 'año' : 'años'}`) : DATE_KIND_LABEL[d.kind],
        kind: 'date',
        tone: d.kind === 'plan' ? 'soft' : 'accent',
        date: d,
      })
    }
  for (const m of moments) {
    const on = parseDate(m.happenedOn)
    if (on >= from && on <= to) out.push({ key: `m-${m.id}`, on, title: m.title, sub: 'Recuerdo', kind: 'moment', tone: 'sand', moment: m })
  }
  return out.sort((a, b) => a.on.getTime() - b.on.getTime())
}

const ownerOf = (e: Ev) => (e.date ? `date:${e.date.id}` : `moment:${e.moment!.id}`)

/** Calendario de los dos: lo que viene, el mes completo y una línea de tiempo con lo vivido. */
export function Calendar() {
  const dates = useStore((s) => s.dates)
  const moments = useStore((s) => s.moments)
  const photos = useStore((s) => s.photos)
  const [params, setParams] = useSearchParams()
  const view = (VIEWS.find((v) => v.id === params.get('v'))?.id ?? 'proximas') as View
  const setView = (v: View) => setParams(v === 'proximas' ? {} : { v }, { replace: true })
  const [open, setOpen] = useState<Open>(null)
  const today = startOfToday()

  const byOwner = useMemo(() => {
    const m = new Map<string, Photo[]>()
    for (const p of photos) m.set(p.owner, [...(m.get(p.owner) ?? []), p])
    return m
  }, [photos])

  // Sugerencias: lo que pasó en las últimas 3 semanas y aún no tiene fotos.
  const suggestions = useMemo(() => {
    const t = startOfToday()
    return eventsBetween(dates, moments, addDays(t, -21), addDays(t, -1))
      .filter((e) => !byOwner.has(ownerOf(e)))
      .reverse()
      .slice(0, 2)
  }, [dates, moments, byOwner])

  const openEv = (e: Ev) => setOpen(e.date ? { date: e.date, isNew: false } : { moment: e.moment!, isNew: false })
  const newDate = (on?: Date) => {
    const future = on && on >= today
    setOpen({ date: blankDate(on ? { date: toIso(on), kind: future ? 'plan' : 'otro', repeats: false } : { kind: 'plan', repeats: false }), isNew: true })
  }
  const newMoment = (on: Date) => setOpen({ moment: { ...blankMoment(), happenedOn: toIso(on) }, isNew: true })

  return (
    <>
      <PageHead title="Calendario" back>
        <button className="icon-btn" onClick={() => newDate()} aria-label="Agregar fecha">
          <IconPlus />
        </button>
      </PageHead>

      <div className="segmented slider view-switch" role="tablist" style={{ ['--i' as string]: VIEWS.findIndex((v) => v.id === view), ['--n' as string]: 3 }}>
        {VIEWS.map(({ id, label, Icon }) => (
          <button key={id} role="tab" aria-selected={view === id} className={view === id ? 'on' : ''} onClick={() => setView(id)}>
            <Icon />
            {label}
          </button>
        ))}
      </div>

      {suggestions.map((e) => (
        <button key={e.key} className="photo-nudge" onClick={() => openEv(e)}>
          <span className="photo-nudge-ico">
            <IconCamera />
          </span>
          <span className="row-main">
            <strong>¿Cómo les fue en {e.title}?</strong>
            <span>
              Fue {daysBetween(e.on, today) === 1 ? 'ayer' : `hace ${daysBetween(e.on, today)} días`} · suban las fotos y quedará en su historia
            </span>
          </span>
          <span className="row-chevron" />
        </button>
      ))}

      <div className="view-body" key={view}>
        {view === 'proximas' && <Upcoming dates={dates} byOwner={byOwner} onOpen={openEv} onAdd={() => newDate()} />}
        {view === 'mes' && <Month dates={dates} moments={moments} byOwner={byOwner} onOpen={openEv} onAddDate={newDate} onAddMoment={newMoment} />}
        {view === 'linea' && <Line dates={dates} moments={moments} byOwner={byOwner} onOpen={openEv} />}
      </div>

      <button className="fab" onClick={() => newDate()} aria-label="Nueva fecha o plan">
        <IconPlus />
      </button>

      {open && 'date' in open && <DateSheet key={open.date.id} item={open.date} isNew={open.isNew} onClose={() => setOpen(null)} />}
      {open && 'moment' in open && <MomentSheet key={open.moment.id} moment={open.moment} isNew={open.isNew} onClose={() => setOpen(null)} />}
    </>
  )
}

// ---------- Próximas ----------
function Upcoming({ dates, byOwner, onOpen, onAdd }: { dates: SpecialDate[]; byOwner: Map<string, Photo[]>; onOpen: (e: Ev) => void; onAdd: () => void }) {
  const today = startOfToday()
  const dayKey = toIso(today)
  const events = useMemo(() => {
    const t = parseDate(dayKey)
    return eventsBetween(dates, [], t, addDays(t, 366))
  }, [dates, dayKey])
  if (!events.length)
    return <Empty icon={<IconCalendar />} text="Nada a la vista. Agreguen un plan, un aniversario o un cumpleaños." action="Agregar fecha" onAction={onAdd} />

  const [first, ...rest] = events
  const groups: [string, Ev[]][] = [
    ['Esta semana', rest.filter((e) => daysBetween(today, e.on) <= 7)],
    ['Este mes', rest.filter((e) => daysBetween(today, e.on) > 7 && daysBetween(today, e.on) <= 31)],
    ['Más adelante', rest.filter((e) => daysBetween(today, e.on) > 31)],
  ]
  const d0 = daysBetween(today, first.on)
  const cover = byOwner.get(ownerOf(first))?.[0]
  return (
    <>
      <button className={`next-card tone-${first.tone}`} onClick={() => onOpen(first)}>
        {cover && <img className="next-card-bg" src={photoUrl(cover.id, 'thumb')} alt="" />}
        <span className="next-card-when">{d0 === 0 ? 'Es hoy' : d0 === 1 ? 'Mañana' : `En ${d0} días`}</span>
        <strong>{first.title}</strong>
        <span className="next-card-sub">
          {fmtFull(first.on)} · {first.sub}
        </span>
        <span className="next-card-bar" style={{ ['--p' as string]: Math.max(0.04, 1 - Math.min(d0, 60) / 60) }} />
      </button>
      {groups.map(([label, list]) =>
        list.length ? (
          <section className="section" key={label}>
            <h2 className="section-title">{label}</h2>
            <div className="rows stagger">
              {list.map((e, i) => (
                <EvRow key={e.key} e={e} i={i} onOpen={() => onOpen(e)} />
              ))}
            </div>
          </section>
        ) : null,
      )}
    </>
  )
}

function EvRow({ e, i, onOpen }: { e: Ev; i: number; onOpen: () => void }) {
  const d = daysBetween(startOfToday(), e.on)
  return (
    <button className="row" style={{ ['--i' as string]: i }} onClick={onOpen}>
      <span className={`date-block tone-${e.tone}`}>
        <b>{e.on.getDate()}</b>
        <span>{fmtMonth(e.on)}</span>
      </span>
      <span className="row-main">
        <strong>{e.title}</strong>
        <span>
          {e.sub} · {fmtWeekday(e.on).toLowerCase()}
        </span>
      </span>
      <span className={`row-end${d >= 0 && d <= 7 ? ' accent' : ''}`}>{d === 0 ? 'Hoy' : d === 1 ? 'Mañana' : d > 0 ? `${d} días` : countdown(d)}</span>
    </button>
  )
}

// ---------- Mes ----------
function Month({
  dates,
  moments,
  byOwner,
  onOpen,
  onAddDate,
  onAddMoment,
}: {
  dates: SpecialDate[]
  moments: Moment[]
  byOwner: Map<string, Photo[]>
  onOpen: (e: Ev) => void
  onAddDate: (on: Date) => void
  onAddMoment: (on: Date) => void
}) {
  const today = startOfToday()
  const [month, setMonth] = useState(() => new Date(today.getFullYear(), today.getMonth(), 1))
  const [dir, setDir] = useState<'next' | 'prev' | null>(null)
  const [selected, setSelected] = useState<Date>(today)
  const swipe = useRef<{ x: number; y: number } | null>(null)

  const go = (n: number) => {
    setDir(n > 0 ? 'next' : 'prev')
    const m = addMonths(month, n)
    setMonth(m)
    setSelected(m.getMonth() === today.getMonth() && m.getFullYear() === today.getFullYear() ? today : m)
  }

  const cells = useMemo(() => {
    const offset = (month.getDay() + 6) % 7
    const start = addDays(month, -offset)
    const weeks = Math.ceil((offset + new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate()) / 7)
    return Array.from({ length: weeks * 7 }, (_, i) => addDays(start, i))
  }, [month])

  const byDay = useMemo(() => {
    const m = new Map<string, Ev[]>()
    for (const e of eventsBetween(dates, moments, cells[0], cells[cells.length - 1])) m.set(toIso(e.on), [...(m.get(toIso(e.on)) ?? []), e])
    return m
  }, [dates, moments, cells])

  const onDown = (e: PointerEvent) => (swipe.current = { x: e.clientX, y: e.clientY })
  const onUp = (e: PointerEvent) => {
    const s = swipe.current
    swipe.current = null
    if (!s) return
    const dx = e.clientX - s.x
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(e.clientY - s.y)) go(dx < 0 ? 1 : -1)
  }

  const dayEvents = byDay.get(toIso(selected)) ?? []
  const isPast = selected < today

  return (
    <>
      <div className="month-head">
        <button className="icon-btn" onClick={() => go(-1)} aria-label="Mes anterior">
          <IconChevronLeft />
        </button>
        <h2 key={toIso(month)} className={`month-title ${dir ?? ''}`}>
          {fmtMonthYear(month)}
        </h2>
        <button className="icon-btn" onClick={() => go(1)} aria-label="Mes siguiente">
          <IconChevronRight />
        </button>
      </div>
      <div className="month-week">
        {WEEKDAYS.map((d) => (
          <span key={d}>{d}</span>
        ))}
      </div>
      <div className={`month-grid ${dir ?? ''}`} key={toIso(month)} onPointerDown={onDown} onPointerUp={onUp} onPointerCancel={() => (swipe.current = null)}>
        {cells.map((d) => {
          const iso = toIso(d)
          const evs = byDay.get(iso) ?? []
          const photo = evs.map((e) => byOwner.get(ownerOf(e))?.[0]).find(Boolean)
          const cls = [
            'day',
            d.getMonth() !== month.getMonth() && 'out',
            iso === toIso(today) && 'today',
            iso === toIso(selected) && 'sel',
            evs.length > 0 && 'has',
            photo && 'photo',
          ]
            .filter(Boolean)
            .join(' ')
          return (
            <button key={iso} className={cls} onClick={() => setSelected(d)} aria-label={`${fmtFull(d)}${evs.length ? `, ${evs.map((e) => e.title).join(', ')}` : ''}`}>
              {photo && <img src={photoUrl(photo.id, 'thumb')} alt="" />}
              <span className="day-n">{d.getDate()}</span>
              {evs.length > 0 && (
                <span className="day-dots">
                  {evs.slice(0, 3).map((e) => (
                    <i key={e.key} className={`tone-${e.tone}`} />
                  ))}
                </span>
              )}
            </button>
          )
        })}
      </div>

      <section className="day-panel" key={toIso(selected)}>
        <h3>{fmtFull(selected)}</h3>
        {dayEvents.length > 0 ? (
          <div className="rows">
            {dayEvents.map((e, i) => (
              <EvRow key={e.key} e={e} i={i} onOpen={() => onOpen(e)} />
            ))}
          </div>
        ) : (
          <p className="muted small">{isPast ? 'Nada guardado este día.' : 'Día libre.'}</p>
        )}
        <div className="chips" style={{ marginTop: 12 }}>
          <button className="chip" onClick={() => onAddDate(selected)}>
            <IconPlus /> {isPast ? 'Fecha especial' : 'Plan este día'}
          </button>
          {selected <= today && (
            <button className="chip" onClick={() => onAddMoment(selected)}>
              <IconHeart /> Recuerdo de este día
            </button>
          )}
        </div>
      </section>
    </>
  )
}

// ---------- Línea de tiempo ----------
function Line({ dates, moments, byOwner, onOpen }: { dates: SpecialDate[]; moments: Moment[]; byOwner: Map<string, Photo[]>; onOpen: (e: Ev) => void }) {
  const today = startOfToday()
  const todayRef = useRef<HTMLDivElement>(null)
  const list = useRef<HTMLDivElement>(null)
  const dayKey = toIso(today)
  const events = useMemo(() => {
    const t = parseDate(dayKey)
    return eventsBetween(dates, moments, addMonths(t, -12), addMonths(t, 13))
  }, [dates, moments, dayKey])

  // Cada nodo entra al hacerse visible; al abrir, la línea se centra en "hoy".
  useEffect(() => {
    const root = list.current
    if (!root) return
    const io = new IntersectionObserver(
      (entries) => entries.forEach((en) => en.isIntersecting && (en.target.classList.add('in'), io.unobserve(en.target))),
      { rootMargin: '0px 0px -8% 0px' },
    )
    root.querySelectorAll('.tl-node').forEach((n) => io.observe(n))
    todayRef.current?.scrollIntoView({ block: 'center' })
    return () => io.disconnect()
  }, [events])

  if (!events.length) return <Empty icon={<IconTimeline />} text="Aquí aparecerán sus fechas y recuerdos, del pasado al futuro." />

  const items: ({ t: 'month'; label: string; key: string } | { t: 'today'; key: string } | { t: 'ev'; e: Ev; key: string })[] = []
  let lastMonth = ''
  let placedToday = false
  for (const e of events) {
    if (!placedToday && e.on >= today) {
      items.push({ t: 'today', key: 'today' })
      placedToday = true
    }
    const ym = `${e.on.getFullYear()}-${e.on.getMonth()}`
    if (ym !== lastMonth) {
      items.push({ t: 'month', label: fmtMonthYear(e.on), key: `m-${ym}` })
      lastMonth = ym
    }
    items.push({ t: 'ev', e, key: e.key })
  }
  if (!placedToday) items.push({ t: 'today', key: 'today' })

  return (
    <div className="tl" ref={list}>
      {items.map((it) =>
        it.t === 'month' ? (
          <h3 key={it.key} className="tl-month">
            {it.label}
          </h3>
        ) : it.t === 'today' ? (
          <div key={it.key} ref={todayRef} className="tl-today">
            <span>Hoy</span>
          </div>
        ) : (
          <TlNode key={it.key} e={it.e} photos={byOwner.get(ownerOf(it.e)) ?? []} onOpen={() => onOpen(it.e)} />
        ),
      )}
    </div>
  )
}

function TlNode({ e, photos, onOpen }: { e: Ev; photos: Photo[]; onOpen: () => void }) {
  const d = daysBetween(startOfToday(), e.on)
  const future = d > 0
  return (
    <button className={`tl-node tone-${e.tone}${future ? ' future' : ''}`} onClick={onOpen}>
      <span className="tl-dot" />
      <span className="tl-card">
        <span className="tl-date">
          {e.on.getDate()} {fmtMonth(e.on)} · {future ? `en ${d} ${d === 1 ? 'día' : 'días'}` : d === 0 ? 'hoy' : fmtWeekday(e.on).toLowerCase()}
        </span>
        <strong>{e.title}</strong>
        <span className="tl-sub">{e.sub}</span>
        {photos.length > 0 && (
          <span className="tl-pics">
            {photos.slice(0, 3).map((p) => (
              <img key={p.id} src={photoUrl(p.id, 'thumb')} alt="" loading="lazy" />
            ))}
            {photos.length > 3 && <span>+{photos.length - 3}</span>}
          </span>
        )}
        {!future && photos.length === 0 && (
          <span className="tl-add">
            <IconCamera /> Agregar fotos
          </span>
        )}
      </span>
    </button>
  )
}

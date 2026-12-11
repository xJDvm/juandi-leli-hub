import { useMemo, useRef, useState } from 'react'
import { Sheet } from '../components/Sheet'
import { IconPlus, IconWallet } from '../components/icons'
import { Empty, PageHead } from '../components/ui'
import { formatDate, today } from '../lib/format'
import { currentUser, deleteExpense, notify, saveExpense, useStore } from '../lib/store'
import { balance, balanceText, money } from '../lib/money'
import { PEOPLE, otherOf, type Expense, type Person, type Split } from '../lib/types'

const digits = (s: string) => Number(s.replace(/\D/g, '').slice(0, 10)) || 0

function ExpenseSheet({ expense, isNew, onClose }: { expense: Expense; isNew: boolean; onClose: () => void }) {
  const [e, setE] = useState(expense)
  const up = (patch: Partial<Expense>) => setE((p) => ({ ...p, ...patch }))
  const closeRef = useRef<(() => void) | null>(null)
  const dismiss = () => (closeRef.current ?? onClose)()
  const valid = e.title.trim() && e.amount > 0 && e.spentOn
  const owes = otherOf(e.paidBy)

  const save = () => {
    if (!valid) return
    dismiss()
    saveExpense({ ...e, title: e.title.trim(), notes: e.notes?.trim() || null })
  }

  return (
    <Sheet title={isNew ? 'Nuevo gasto' : e.kind === 'abono' ? 'Pago' : 'Gasto'} onClose={onClose} closeRef={closeRef}>
      <label className="field">
        <span>Valor</span>
        <input
          className="input amount-input"
          inputMode="numeric"
          value={e.amount ? money(e.amount) : ''}
          onChange={(ev) => up({ amount: digits(ev.target.value) })}
          placeholder="$0"
          autoFocus={isNew}
        />
      </label>
      <label className="field">
        <span>En qué</span>
        <input className="input" value={e.title} onChange={(ev) => up({ title: ev.target.value })} placeholder="Cena, mercado, boletas…" />
      </label>
      <div className="field">
        <span>Pagó</span>
        <div className="chips">
          {(Object.keys(PEOPLE) as Person[]).map((p) => (
            <button type="button" key={p} className={`chip ${e.paidBy === p ? 'on' : ''}`} onClick={() => up({ paidBy: p })}>
              {PEOPLE[p]}
            </button>
          ))}
        </div>
      </div>
      {e.kind === 'gasto' && (
        <div className="field">
          <span>Cómo se divide</span>
          <div className="chips">
            {(['mitad', 'otro'] as Split[]).map((s) => (
              <button type="button" key={s} className={`chip ${e.split === s ? 'on' : ''}`} onClick={() => up({ split: s })}>
                {s === 'mitad' ? 'Mitad y mitad' : `Todo de ${PEOPLE[owes]}`}
              </button>
            ))}
          </div>
        </div>
      )}
      <details className="more" open={!isNew}>
        <summary>Más detalles</summary>
        <label className="field">
          <span>Fecha</span>
          <input className="input" type="date" value={e.spentOn} onChange={(ev) => up({ spentOn: ev.target.value })} />
        </label>
        <label className="field">
          <span>Notas</span>
          <textarea className="input" value={e.notes ?? ''} onChange={(ev) => up({ notes: ev.target.value })} />
        </label>
      </details>
      <div className="sheet-actions">
        <button className="btn block" onClick={save} disabled={!valid}>
          {isNew ? 'Agregar' : 'Guardar'}
        </button>
        {!isNew && (
          <div className="links">
            <button
              className="link danger"
              onClick={() => {
                dismiss()
                deleteExpense(e.id)
              }}
            >
              Borrar
            </button>
          </div>
        )}
      </div>
    </Sheet>
  )
}

const monthFmt = new Intl.DateTimeFormat('es', { month: 'long', year: 'numeric', timeZone: 'UTC' })

export function Expenses() {
  const expenses = useStore((s) => s.expenses)
  const me = currentUser()
  const [open, setOpen] = useState<{ e: Expense; isNew: boolean } | null>(null)
  const net = balance(expenses)

  const months = useMemo(() => {
    const sorted = [...expenses].sort((a, b) => b.spentOn.localeCompare(a.spentOn) || b.createdAt.localeCompare(a.createdAt))
    const map = new Map<string, Expense[]>()
    for (const e of sorted) map.set(e.spentOn.slice(0, 7), [...(map.get(e.spentOn.slice(0, 7)) ?? []), e])
    return [...map.entries()]
  }, [expenses])

  const blank = (): Expense => ({
    id: crypto.randomUUID(),
    title: '',
    amount: 0,
    paidBy: me ?? 'juandi',
    split: 'mitad',
    kind: 'gasto',
    spentOn: today(),
    notes: null,
    createdAt: new Date().toISOString(),
  })

  const settle = () => {
    const debtor: Person = net > 0 ? 'leli' : 'juandi'
    const item: Expense = { ...blank(), title: 'Saldamos cuentas', amount: Math.abs(net), paidBy: debtor, split: 'otro', kind: 'abono' }
    saveExpense(item)
    notify(`${PEOPLE[debtor]} pagó ${money(Math.abs(net))}`, () => deleteExpense(item.id))
  }

  return (
    <>
      <PageHead title="Gastos" back>
        <button className="icon-btn" onClick={() => setOpen({ e: blank(), isNew: true })} aria-label="Agregar gasto">
          <IconPlus />
        </button>
      </PageHead>

      {expenses.length === 0 ? (
        <Empty
          icon={<IconWallet />}
          text="Anoten quién pagó qué y la app lleva la cuenta de quién le debe a quién."
          action="Agregar gasto"
          onAction={() => setOpen({ e: blank(), isNew: true })}
        />
      ) : (
        <>
          <div className="balance">
            <p className="balance-text">{balanceText(net, me)}</p>
            {Math.abs(net) >= 1 && (
              <button className="link accent" onClick={settle}>
                Marcar como pagado
              </button>
            )}
          </div>

          {months.map(([ym, list]) => {
            const total = list.filter((e) => e.kind === 'gasto').reduce((n, e) => n + e.amount, 0)
            const label = monthFmt.format(new Date(`${ym}-01T00:00:00Z`))
            return (
              <section className="section" key={ym}>
                <div className="section-row">
                  <h2 className="section-title" style={{ margin: 0 }}>
                    {label.charAt(0).toUpperCase() + label.slice(1)}
                  </h2>
                  {total > 0 && <span className="muted small">{money(total)}</span>}
                </div>
                <div className="rows">
                  {list.map((e) => (
                    <button key={e.id} className={`row${e.kind === 'abono' ? ' past' : ''}`} onClick={() => setOpen({ e, isNew: false })}>
                      <span className="row-main">
                        <strong>{e.title}</strong>
                        <span>
                          {e.kind === 'abono'
                            ? `${PEOPLE[e.paidBy]} le pagó a ${PEOPLE[otherOf(e.paidBy)]}`
                            : `Pagó ${PEOPLE[e.paidBy]}${e.split === 'otro' ? ` · todo de ${PEOPLE[otherOf(e.paidBy)]}` : ''}`}{' '}
                          · {formatDate(e.spentOn)}
                        </span>
                      </span>
                      <span className="row-end">{money(e.amount)}</span>
                    </button>
                  ))}
                </div>
              </section>
            )
          })}
        </>
      )}

      {open && <ExpenseSheet key={open.e.id} expense={open.e} isNew={open.isNew} onClose={() => setOpen(null)} />}
    </>
  )
}

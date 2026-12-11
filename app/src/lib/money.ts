import { COUPLE } from '../../couple.config'
import { PEOPLE, otherOf, type Expense, type Person } from './types'

export const money = (n: number) => `$${Math.round(n).toLocaleString(COUPLE.moneyLocale)}`

/** Cuánto le debe la persona 2 a la persona 1 (negativo: al revés). */
export function balance(expenses: Expense[]) {
  let net = 0
  for (const e of expenses) {
    const share = e.split === 'mitad' ? e.amount / 2 : e.amount
    net += e.paidBy === 'juandi' ? share : -share
  }
  return Math.round(net)
}

/** "Alex te debe $40.000" desde el punto de vista de quien mira. */
export function balanceText(net: number, me: Person | null) {
  if (Math.abs(net) < 1) return 'Están a paz y salvo'
  const debtor: Person = net > 0 ? 'leli' : 'juandi'
  const creditor = otherOf(debtor)
  const amount = money(Math.abs(net))
  if (me === debtor) return `Le debes ${amount} a ${PEOPLE[creditor]}`
  if (me === creditor) return `${PEOPLE[debtor]} te debe ${amount}`
  return `${PEOPLE[debtor]} le debe ${amount} a ${PEOPLE[creditor]}`
}


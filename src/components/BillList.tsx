import { useState } from 'react'
import type { Bill } from '../api/types'
import { formatRupees } from '../lib/format'
import { methodName } from '../lib/share'
import { message, Problem, useApi, useIsAdmin } from '../ui'
import BillView from './BillView'

const time = (t: string) => new Date(t).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })

export default function BillList({ bills, onChange }: { bills: Bill[]; onChange: () => void }) {
  const api = useApi()
  const admin = useIsAdmin()
  const [open, setOpen] = useState('')
  const [failed, setFailed] = useState({ id: '', text: '' })

  async function cancel(b: Bill) {
    if (!window.confirm(`Cancel bill ${b.number} of ${formatRupees(b.total)}? The pieces go back into stock.`)) return
    try {
      await api.cancelBill(b.id)
      setFailed({ id: '', text: '' })
      onChange()
    } catch (err) {
      setFailed({ id: b.id, text: message(err) })
    }
  }

  return (
    <ul className="lines">
      {bills.map(b => (
        <li key={b.id} className={b.cancelled ? 'off' : undefined}>
          <span><strong>Bill {b.number}</strong> {time(b.time)}</span>
          <span>{formatRupees(b.total)}, {methodName[b.method]}{b.customer && `, ${b.customer}`}, by {b.by}{b.cancelled && `. Cancelled by ${b.cancelledBy}`}</span>
          <button type="button" aria-label={`Show bill ${b.number}`} aria-expanded={open === b.id} onClick={() => setOpen(open === b.id ? '' : b.id)}>{open === b.id ? 'Hide' : 'Show'}</button>
          {admin && !b.cancelled && <button type="button" aria-label={`Cancel bill ${b.number}`} onClick={() => cancel(b)}>Cancel</button>}
          {failed.id === b.id && <Problem text={failed.text} />}
          {open === b.id && <BillView bill={b} />}
        </li>
      ))}
    </ul>
  )
}

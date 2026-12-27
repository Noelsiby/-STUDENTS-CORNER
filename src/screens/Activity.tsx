import { useState } from 'react'
import BillList from '../components/BillList'
import { formatRupees, todayLocal } from '../lib/format'
import { Field, Problem, useApi, useLoad } from '../ui'

const columns = ['Person', 'Bills', 'Cash', 'UPI', 'Credit', 'Old credit collected', 'Lines below price', 'Bills cancelled']

export default function Activity() {
  const api = useApi()
  const [date, setDate] = useState(todayLocal)
  const people = useLoad(() => api.staffActivity(date), [date])
  const bills = useLoad(() => api.billsOn(date), [date])

  return (
    <>
      <h1>Staff activity</h1>
      <Field label="Date" type="date" value={date} onChange={e => e.target.value && setDate(e.target.value)} />
      <Problem text={people.error || bills.error} />
      {people.data && (
        <div className="scroll">
          <table className="ledger">
            <thead><tr>{columns.map(c => <th key={c} scope="col">{c}</th>)}</tr></thead>
            <tbody>
              {people.data.map((p, row) => {
                const cells = [p.name, p.bills, formatRupees(p.cash), formatRupees(p.upi), formatRupees(p.credit), formatRupees(p.collected), p.discounts, p.cancelled]
                return <tr key={row}>{cells.map((v, n) => <td key={columns[n]} data-label={columns[n]} className={n ? 'num' : undefined}>{v}</td>)}</tr>
              })}
            </tbody>
          </table>
        </div>
      )}
      <h2>Bills on this day</h2>
      {bills.data?.length === 0 && <p>No bills on this day.</p>}
      <BillList bills={bills.data ?? []} onChange={() => { bills.reload(); people.reload() }} />
    </>
  )
}

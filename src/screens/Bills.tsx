import { useState } from 'react'
import BillList from '../components/BillList'
import { formatRupees, todayLocal } from '../lib/format'
import { Field, Problem, useApi, useLoad } from '../ui'

export default function Bills() {
  const api = useApi()
  const [date, setDate] = useState(todayLocal)
  const bills = useLoad(() => api.billsOn(date), [date])
  const day = useLoad(() => api.daySummary(date), [date])
  const d = day.data

  return (
    <>
      <h1>Bills</h1>
      <Field label="Date" type="date" value={date} onChange={e => e.target.value && setDate(e.target.value)} />
      <Problem text={bills.error || day.error} />
      {d && (
        <dl className="statement">
          <div><dt>Sold for cash</dt><dd>{formatRupees(d.cash)}</dd></div>
          <div><dt>Sold by UPI</dt><dd>{formatRupees(d.upi)}</dd></div>
          <div><dt>Sold on credit</dt><dd>{formatRupees(d.credit)}</dd></div>
          <div><dt>Old credit paid in cash</dt><dd>{formatRupees(d.paidCash)}</dd></div>
          <div><dt>Old credit paid by UPI</dt><dd>{formatRupees(d.paidUpi)}</dd></div>
          <div className="final"><dt>Cash to have in the drawer</dt><dd>{formatRupees(d.cash + d.paidCash)}</dd></div>
        </dl>
      )}
      {bills.data?.length === 0 && <p>No bills on this day.</p>}
      <BillList bills={bills.data ?? []} onChange={() => { bills.reload(); day.reload() }} />
    </>
  )
}

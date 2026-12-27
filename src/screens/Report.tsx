import { useState } from 'react'
import { formatRupees, monthStart, todayLocal } from '../lib/format'
import { Field, itemLabel, Problem, useApi, useLoad } from '../ui'

export default function Report() {
  const api = useApi()
  const [month, setMonth] = useState(() => todayLocal().slice(0, 7))
  const report = useLoad(() => api.monthReport(monthStart(month)), [month])
  const best = useLoad(() => api.bestSellers(monthStart(month)), [month])
  const r = report.data

  return (
    <>
      <h1>Monthly Report</h1>
      <Field label="Month" type="month" value={month} onChange={e => e.target.value && setMonth(e.target.value)} />
      <Problem text={report.error || best.error} />
      {r && (
        <dl className="statement">
          <div><dt>Total income</dt><dd>{formatRupees(r.totalIncome)}</dd></div>
          <div><dt>Profit on sales</dt><dd>{formatRupees(r.profitOnSales)}</dd></div>
          <div><dt>Expenses</dt><dd>{formatRupees(r.expenses)}</dd></div>
          <div><dt>Customer credit still unpaid</dt><dd>{formatRupees(r.unpaidCredit)}</dd></div>
          <div className={r.finalProfit < 0 ? 'final loss' : 'final'}><dt>Final profit</dt><dd>{r.finalProfit < 0 ? `Loss ${formatRupees(-r.finalProfit)}` : formatRupees(r.finalProfit)}</dd></div>
        </dl>
      )}
      <h2>Best-selling items</h2>
      {best.data?.length === 0 && <p>No sales in this month.</p>}
      <ul className="lines">{best.data?.map(b => <li key={b.itemId}><span>{itemLabel(b)}</span><span>{b.qty} pieces, {formatRupees(b.income)}</span></li>)}</ul>
    </>
  )
}

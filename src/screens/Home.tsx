import { ChartColumn, Package, ReceiptIndianRupee, ShoppingCart, TriangleAlert } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { toCsv } from '../lib/csv'
import { formatRupees, monthStart, todayLocal } from '../lib/format'
import { isLow, itemLabel, message, Problem, useApi, useLoad } from '../ui'

function download(name: string, text: string) {
  const link = document.createElement('a')
  link.href = URL.createObjectURL(new Blob([text], { type: 'text/csv;charset=utf-8' }))
  link.download = name
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 10000)
}

const week = 7 * 24 * 60 * 60 * 1000

const jobs = [
  { to: '/sell', name: 'Sell', tone: 'sell', Icon: ShoppingCart },
  { to: '/stock-in', name: 'Stock In', tone: 'stock', Icon: Package },
  { to: '/expenses', name: 'Expenses', tone: 'expenses', Icon: ReceiptIndianRupee },
  { to: '/report', name: 'Report', tone: 'report', Icon: ChartColumn },
]

export default function Home() {
  const api = useApi()
  const sales = useLoad(() => api.salesOn(todayLocal()))
  const report = useLoad(() => api.monthReport(monthStart(todayLocal())))
  const items = useLoad(() => api.items())
  const backup = useLoad(() => api.lastBackupAt())
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [confirm, setConfirm] = useState(false)

  const low = items.data?.filter(isLow)
  const overdue = backup.data !== undefined && (backup.data === null || Date.now() - new Date(backup.data).getTime() > week)
  const profit = report.data?.finalProfit

  async function done() {
    setError('')
    try {
      await api.markBackup()
      setConfirm(false)
      backup.reload()
    } catch (err) {
      setError(message(err))
    }
  }

  async function save() {
    setBusy(true)
    setError('')
    try {
      const all = await api.exportAll()
      const files = { items: all.items, 'stock-entries': all.stockEntries, sales: all.sales, expenses: all.expenses }
      for (const [name, rows] of Object.entries(files)) download(`students-corner-${name}-${todayLocal()}.csv`, toCsv(rows))
      setConfirm(true)
    } catch (err) {
      setError(message(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <h1 className="sr-only">Home</h1>
      <Problem text={error || sales.error || report.error || items.error || backup.error} />
      <dl className="today">
        <div><dt>Sold today</dt><dd>{sales.data ? formatRupees(sales.data.reduce((s, x) => s + x.qty * x.unitPrice, 0)) : '…'}</dd></div>
        <div className={profit !== undefined && profit < 0 ? 'final loss' : 'final'}><dt>This month after expenses</dt>
          <dd>{profit === undefined ? '…' : profit < 0 ? `Loss ${formatRupees(-profit)}` : formatRupees(profit)}</dd></div>
      </dl>
      <ul className="tiles">
        {jobs.map(({ to, name, tone, Icon }) => (
          <li key={to}><Link to={to} data-tone={tone}><Icon aria-hidden="true" />{name}</Link></li>
        ))}
      </ul>
      <h2>{low && low.length > 0 && <TriangleAlert aria-hidden="true" />}Running low</h2>
      {low?.length === 0 && <p>Nothing is running low.</p>}
      <ul className="lines low-list">{low?.map(i => <li key={i.itemId}><Link to={`/inventory/${i.itemId}`}>{itemLabel(i)}</Link><span>{i.inStock} left</span></li>)}</ul>
      <h2>Backup</h2>
      {overdue && <p className="warn">No backup in the last 7 days. Download one and keep it on a pen drive or online.</p>}
      <button type="button" disabled={busy} onClick={save}>Download backup</button>
      {confirm && (
        <div className="warn">
          <p>4 files were sent to your Downloads folder. If the browser asked to allow several downloads, allow it and download again.</p>
          <button type="button" className="primary" onClick={done}>Yes, all 4 files are saved</button>
        </div>
      )}
    </>
  )
}

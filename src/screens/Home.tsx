import { ChartColumn, Package, ReceiptIndianRupee, ReceiptText, ShoppingCart, TriangleAlert, Truck, Users } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { toCsv } from '../lib/csv'
import { formatRupees, monthStart, todayLocal } from '../lib/format'
import { isLow, itemLabel, message, Problem, useApi, useIsAdmin, useLoad } from '../ui'

function download(name: string, text: string) {
  const link = document.createElement('a')
  link.href = URL.createObjectURL(new Blob([text], { type: 'text/csv;charset=utf-8' }))
  link.download = name
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 10000)
}

const week = 7 * 24 * 60 * 60 * 1000

const adminJobs = [
  { to: '/sell', name: 'Sell', tone: 'sell', Icon: ShoppingCart },
  { to: '/stock-in', name: 'Stock In', tone: 'stock', Icon: Package },
  { to: '/expenses', name: 'Expenses', tone: 'expenses', Icon: ReceiptIndianRupee },
  { to: '/report', name: 'Report', tone: 'report', Icon: ChartColumn },
]
const staffJobs = [
  { to: '/sell', name: 'Sell', tone: 'sell', Icon: ShoppingCart },
  { to: '/customers', name: 'Customers', tone: 'stock', Icon: Users },
  { to: '/bills', name: 'Bills', tone: 'report', Icon: ReceiptText },
  { to: '/reorder', name: 'Reorder', tone: 'expenses', Icon: Truck },
]

const daysAgo = (n: number) => { const d = new Date(); d.setDate(d.getDate() - n); return todayLocal(d) }
const weekday = (date: string) => new Date(`${date}T00:00`).toLocaleDateString('en-IN', { weekday: 'short' })

function Week() {
  const api = useApi()
  const sales = useLoad(() => api.dailySales(daysAgo(6), daysAgo(0)))
  const days = sales.data
  if (!days?.length) return <Problem text={sales.error} />
  const most = Math.max(...days.map(d => d.total), 1)
  return (
    <>
      <h2>Last 7 days</h2>
      <div className="chart" role="img" aria-label={`Sales for the last ${days.length} days: ${days.map(d => `${weekday(d.date)} ${formatRupees(d.total)}`).join(', ')}`}>
        {days.map(d => (
          <div key={d.date}>
            <small>{d.total ? formatRupees(d.total).replace('.00', '') : '0'}</small>
            <span style={{ height: `${(d.total / most) * 100}px` }} />
            <small>{weekday(d.date)}</small>
          </div>
        ))}
      </div>
    </>
  )
}

export default function Home() {
  const api = useApi()
  const admin = useIsAdmin()
  const today = useLoad(() => api.daySummary(todayLocal()))
  const report = useLoad(() => admin ? api.monthReport(monthStart(todayLocal())) : Promise.resolve(null))
  const items = useLoad(() => api.catalog())
  const backup = useLoad(() => admin ? api.lastBackupAt() : Promise.resolve(undefined))
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [confirm, setConfirm] = useState(false)

  const low = items.data?.filter(isLow)
  const overdue = backup.data !== undefined && (backup.data === null || Date.now() - new Date(backup.data).getTime() > week)
  const profit = report.data?.finalProfit
  const sold = today.data && today.data.cash + today.data.upi + today.data.credit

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
      for (const [name, rows] of Object.entries(all)) download(`students-corner-${name === 'stockEntries' ? 'stock-entries' : name}-${todayLocal()}.csv`, toCsv(rows))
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
      <Problem text={error || today.error || report.error || items.error || backup.error} />
      <dl className="today">
        <div><dt>Sold today</dt><dd>{sold === undefined ? '…' : formatRupees(sold)}</dd></div>
        {admin && (
          <div className={profit !== undefined && profit < 0 ? 'final loss' : 'final'}><dt>This month after expenses</dt>
            <dd>{profit === undefined ? '…' : profit < 0 ? `Loss ${formatRupees(-profit)}` : formatRupees(profit)}</dd></div>
        )}
      </dl>
      <ul className="tiles">
        {(admin ? adminJobs : staffJobs).map(({ to, name, tone, Icon }) => (
          <li key={to}><Link to={to} data-tone={tone}><Icon aria-hidden="true" />{name}</Link></li>
        ))}
      </ul>
      <h2>{low && low.length > 0 && <TriangleAlert aria-hidden="true" />}Running low</h2>
      {low?.length === 0 && <p>Nothing is running low.</p>}
      <ul className="lines low-list">{low?.map(i => <li key={i.itemId}><Link to={admin ? `/inventory/${i.itemId}` : '/reorder'}>{itemLabel(i)}</Link><span>{i.inStock} left</span></li>)}</ul>
      {admin && <>
        <Week />
        <h2>Backup</h2>
        {overdue && <p className="warn">No backup in the last 7 days. Download one and keep it on a pen drive or online.</p>}
        <button type="button" disabled={busy} onClick={save}>Download backup</button>
        {confirm && (
          <div className="warn">
            <p>7 files were sent to your Downloads folder. If the browser asked to allow several downloads, allow it and download again.</p>
            <button type="button" className="primary" onClick={done}>Yes, all 7 files are saved</button>
          </div>
        )}
      </>}
    </>
  )
}

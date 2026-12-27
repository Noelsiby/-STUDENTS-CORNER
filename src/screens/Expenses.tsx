import { useRef, useState, type FormEvent } from 'react'
import type { Expense, ExpenseType } from '../api/types'
import { formatRupees, monthStart, todayLocal } from '../lib/format'
import { Field, message, money, Problem, useApi, useLoad } from '../ui'

export const typeNames: Record<ExpenseType, string> = { rent: 'Rent', electricity: 'Electricity', salary: 'Salary', other: 'Other' }

export default function Expenses() {
  const api = useApi()
  const [month, setMonth] = useState(() => todayLocal().slice(0, 7))
  const list = useLoad(() => api.expenses(monthStart(month)), [month])
  const blank = () => ({ id: '', date: todayLocal(), type: 'rent' as ExpenseType, amount: '', note: '' })
  const [form, setForm] = useState(blank)
  const [error, setError] = useState('')
  const newId = useRef(crypto.randomUUID())
  const saving = useRef(false)

  // A changed form is a new request; an expense being edited keeps its own id.
  const change = (patch: Partial<ReturnType<typeof blank>>) => { newId.current = crypto.randomUUID(); setForm(f => ({ ...f, ...patch })) }
  const close = () => { setError(''); newId.current = crypto.randomUUID(); setForm(blank()) }

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (saving.current) return
    if (!(Number(form.amount) > 0)) return setError('Amount must be more than zero')
    saving.current = true
    setError('')
    try {
      await api.saveExpense({ ...form, id: form.id || newId.current, amount: Number(form.amount) })
      newId.current = crypto.randomUUID()
      setMonth(form.date.slice(0, 7))
      setForm(blank())
      list.reload()
    } catch (err) {
      setError(message(err))
    } finally {
      saving.current = false
    }
  }

  async function cancel(x: Expense) {
    if (!window.confirm(`Cancel the ${typeNames[x.type].toLowerCase()} expense of ${formatRupees(x.amount)}?`)) return
    try {
      await api.cancelExpense(x.id)
      list.reload()
    } catch (err) {
      setError(message(err))
    }
  }

  return (
    <>
      <h1>Expenses</h1>
      <form className="form" onSubmit={submit} noValidate>
        <Field label="Date" type="date" value={form.date} onChange={e => change({ date: e.target.value })} />
        <label className="field"><span>Type</span>
          <select value={form.type} onChange={e => change({ type: e.target.value as ExpenseType })}>
            {Object.entries(typeNames).map(([v, n]) => <option key={v} value={v}>{n}</option>)}
          </select>
        </label>
        <Field label="Amount" {...money} value={form.amount} onChange={e => change({ amount: e.target.value })} />
        <Field label="Note" value={form.note} onChange={e => change({ note: e.target.value })} />
        <div className="wide"><Problem text={error || list.error} /><button className="primary">{form.id ? 'Save change' : 'Add expense'}</button> {form.id && <button type="button" onClick={close}>Close</button>}</div>
      </form>
      <Field label="Month" type="month" value={month} onChange={e => e.target.value && setMonth(e.target.value)} />
      {list.data && <p className="total">{`Month total ${formatRupees(list.data.reduce((sum, x) => sum + x.amount, 0))}`}</p>}
      <ul className="lines">
        {list.data?.map(x => (
          <li key={x.id}>
            <span>{x.date}</span>
            <span>{typeNames[x.type]}{x.note && `, ${x.note}`}: {formatRupees(x.amount)}</span>
            <button type="button" onClick={() => setForm({ ...x, amount: String(x.amount) })}>Edit</button>
            <button type="button" onClick={() => cancel(x)}>Cancel</button>
          </li>
        ))}
      </ul>
    </>
  )
}

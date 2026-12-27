import { useRef, useState, type FormEvent } from 'react'
import type { Customer } from '../api/types'
import BillList from '../components/BillList'
import { formatRupees, todayLocal } from '../lib/format'
import { billText, whatsappLink } from '../lib/share'
import { Field, message, money, Problem, useApi, useIsAdmin, useLoad } from '../ui'

function Details({ customer, onChange }: { customer: Customer; onChange: () => void }) {
  const api = useApi()
  const [draft, setDraft] = useState<{ name: string; phone: string }>()
  const [error, setError] = useState('')

  async function submit(e: FormEvent) {
    e.preventDefault()
    setError('')
    try {
      await api.updateCustomer({ id: customer.id, ...draft! })
      setDraft(undefined)
      onChange()
    } catch (err) {
      setError(message(err))
    }
  }

  if (!draft) return <p><button type="button" onClick={() => setDraft({ name: customer.name, phone: customer.phone })}>Change name or phone</button></p>
  return (
    <form className="form" onSubmit={submit}>
      <Field label="Name" value={draft.name} onChange={e => setDraft({ ...draft, name: e.target.value })} />
      <Field label="Phone" type="tel" required={false} value={draft.phone} onChange={e => setDraft({ ...draft, phone: e.target.value })} />
      <div className="wide"><Problem text={error} /><button className="primary">Save customer</button></div>
    </form>
  )
}

function Account({ customer, onChange, onRemoved }: { customer: Customer; onChange: () => void; onRemoved: () => void }) {
  const api = useApi()
  const admin = useIsAdmin()
  const history = useLoad(() => api.customerHistory(customer.id), [customer.id])
  const [amount, setAmount] = useState('')
  const [method, setMethod] = useState<'cash' | 'upi'>('cash')
  const [error, setError] = useState('')
  const requestId = useRef(crypto.randomUUID())
  const saving = useRef(false)
  const reload = () => { history.reload(); onChange() }

  async function run(work: () => Promise<void>) {
    if (saving.current) return
    saving.current = true
    setError('')
    try {
      await work()
      reload()
    } catch (err) {
      setError(message(err))
    } finally {
      saving.current = false
    }
  }

  async function remove() {
    if (!window.confirm(`Remove ${customer.name} from the customer list? Their old bills stay.`)) return
    setError('')
    try {
      await api.removeCustomer(customer.id)
      onRemoved()
    } catch (err) {
      setError(message(err))
    }
  }

  function pay(e: FormEvent) {
    e.preventDefault()
    run(async () => {
      await api.addPayment({ id: requestId.current, customerId: customer.id, amount: Number(amount), method, date: todayLocal() })
      requestId.current = crypto.randomUUID()
      setAmount('')
    })
  }

  const reminder = `STUDENTS CORNER\n${customer.name}, the amount still to pay is ${formatRupees(customer.owed)}. Thank you!`

  return (
    <div className="account">
      {admin && <Details customer={customer} onChange={onChange} />}
      {customer.owed > 0 && <p><a className="button" href={whatsappLink(customer.phone, reminder)} target="_blank" rel="noreferrer">Send reminder on WhatsApp</a></p>}
      <form className="form" onSubmit={pay}>
        <Field label="Amount received" {...money} min="0.01" value={amount} onChange={e => { requestId.current = crypto.randomUUID(); setAmount(e.target.value) }} />
        <label className="field"><span>Paid by</span>
          <select value={method} onChange={e => { requestId.current = crypto.randomUUID(); setMethod(e.target.value as 'cash' | 'upi') }}>
            <option value="cash">Cash</option><option value="upi">UPI</option>
          </select>
        </label>
        <div className="wide"><Problem text={error || history.error} /><button className="primary">Record payment</button></div>
      </form>
      <h2>Payments</h2>
      <ul className="lines">
        {history.data?.payments.map(p => (
          <li key={p.id} className={p.cancelled ? 'off' : undefined}>
            <span>{p.date}</span>
            <span>{formatRupees(p.amount)}, {p.method === 'upi' ? 'UPI' : 'Cash'}, taken by {p.by}{p.cancelled && ' (cancelled)'}</span>
            {admin && !p.cancelled && <button type="button" onClick={() => window.confirm(`Cancel this payment of ${formatRupees(p.amount)}?`) && run(() => api.cancelPayment(p.id))}>Cancel payment</button>}
          </li>
        ))}
      </ul>
      <h2>Bills on credit</h2>
      <BillList bills={history.data?.bills ?? []} onChange={reload} />
      {admin && <p><button type="button" className="danger" onClick={remove}>Remove customer</button></p>}
    </div>
  )
}

export default function Customers() {
  const api = useApi()
  const list = useLoad(() => api.customers())
  const [openId, setOpenId] = useState('')
  const [search, setSearch] = useState('')
  const open = list.data?.find(c => c.id === openId)
  const shown = list.data?.filter(c => `${c.name} ${c.phone}`.toLowerCase().includes(search.trim().toLowerCase()))

  return (
    <>
      <h1>Customers</h1>
      <Problem text={list.error} />
      {open ? (
        <>
          <p><button type="button" onClick={() => setOpenId('')}>All customers</button></p>
          <h2>{open.name}{open.phone && `, ${open.phone}`}</h2>
          <p className="total">To pay {formatRupees(open.owed)}</p>
          <Account key={open.id} customer={open} onChange={list.reload} onRemoved={() => { setOpenId(''); list.reload() }} />
        </>
      ) : (
        <>
          <Field label="Search" type="search" value={search} onChange={e => setSearch(e.target.value)} />
          {list.data?.length === 0 && <p>No customers yet. Choose Credit when selling to add one.</p>}
          <ul className="results">
            {shown?.map(c => (
              <li key={c.id}><button type="button" onClick={() => setOpenId(c.id)}>
                <span>{c.name}{c.phone && `, ${c.phone}`}</span><span>To pay {formatRupees(c.owed)}</span>
              </button></li>
            ))}
          </ul>
        </>
      )}
    </>
  )
}

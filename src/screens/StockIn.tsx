import { useRef, useState, type FormEvent } from 'react'
import Scanner from '../components/Scanner'
import { todayLocal } from '../lib/format'
import { count, Field, itemLabel, message, money, Problem, Saved, useApi, useLoad } from '../ui'

const empty = { category: '', brand: '', name: '', barcode: '', qty: '', cost: '', sell: '' }

export default function StockIn() {
  const api = useApi()
  const items = useLoad(() => api.items())
  const [form, setForm] = useState(empty)
  const [date, setDate] = useState(todayLocal)
  const [chosen, setChosen] = useState('')
  const [error, setError] = useState('')
  const [saved, setSaved] = useState('')
  const [busy, setBusy] = useState(false)
  const requestId = useRef(crypto.randomUUID())
  const saving = useRef(false)

  const change = (patch: Partial<typeof empty>) => {
    requestId.current = crypto.randomUUID()
    setSaved('')
    setForm(f => ({ ...f, ...patch }))
  }
  const bind = (key: keyof typeof empty) => ({ value: form[key], onChange: (e: { target: { value: string } }) => change({ [key]: e.target.value }) })

  function choose(id: string) {
    setChosen(id)
    const i = items.data?.find(x => x.itemId === id)
    change(i ? { category: i.category, brand: i.brand, name: i.name, barcode: i.barcode, cost: String(Math.round(i.avgCost * 100) / 100), sell: String(i.sellPrice) } : empty)
  }

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (saving.current) return
    saving.current = true
    setBusy(true)
    setError('')
    try {
      await api.addStock({ requestId: requestId.current, category: form.category.trim(), brand: form.brand.trim(), name: form.name.trim(), barcode: form.barcode.trim(), qty: Number(form.qty), cost: Number(form.cost), sell: Number(form.sell), date })
      change(empty)
      setChosen('')
      setSaved('Stock added')
      items.reload()
    } catch (err) {
      setError(message(err))
    } finally {
      saving.current = false
      setBusy(false)
    }
  }

  const suggestions = (key: 'category' | 'brand') => [...new Set(items.data?.map(i => i[key]))].map(v => <option key={v} value={v} />)

  return (
    <>
      <h1>Stock In</h1>
      <Problem text={items.error} />
      <form className="form" onSubmit={submit}>
        {/* Locked while saving: the form clears on success and would wipe anything typed meanwhile. */}
        <fieldset className="lock" disabled={busy}>
        <label className="field wide"><span>Existing item</span>
          <select value={chosen} onChange={e => choose(e.target.value)}>
            <option value="">New item</option>
            {items.data?.map(i => <option key={i.itemId} value={i.itemId}>{itemLabel(i)}</option>)}
          </select>
        </label>
        <Field label="Category" required list="categories" {...bind('category')} />
        <Field label="Brand" required list="brands" {...bind('brand')} />
        <Field label="Item name" required {...bind('name')} />
        <Field label="Barcode (optional)" {...bind('barcode')} onKeyDown={e => e.key === 'Enter' && e.preventDefault()} />
        <Scanner onCode={barcode => change({ barcode })} />
        <Field label="Pieces" {...count} {...bind('qty')} />
        <Field label="Cost price per piece" {...money} {...bind('cost')} />
        <Field label="Selling price per piece" {...money} {...bind('sell')} />
        <Field label="Date" type="date" required value={date} onChange={e => { change({}); setDate(e.target.value) }} />
        <datalist id="categories">{suggestions('category')}</datalist>
        <datalist id="brands">{suggestions('brand')}</datalist>
        {form.cost && form.sell && Number(form.sell) < Number(form.cost) && <p className="warn wide">Selling price is below cost</p>}
        </fieldset>
        <div className="wide"><Problem text={error} /><button className="primary" disabled={busy}>{busy ? 'Saving…' : 'Add stock'}</button></div>
      </form>
      <Saved text={saved} />
    </>
  )
}

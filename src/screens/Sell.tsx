import { useRef, useState, type FormEvent } from 'react'
import type { Item } from '../api/types'
import { formatRupees, todayLocal } from '../lib/format'
import { count, Field, itemLabel, message, money, Problem, Saved, useApi, useLoad } from '../ui'

export default function Sell() {
  const api = useApi()
  const items = useLoad(() => api.items())
  const sales = useLoad(() => api.salesOn(todayLocal()))
  const [search, setSearch] = useState('')
  const [pickedId, setPickedId] = useState('')
  const [qty, setQty] = useState('1')
  const [typedPrice, setPrice] = useState<string>()
  const picked = items.data?.find(i => i.itemId === pickedId)
  const price = typedPrice ?? String(picked?.sellPrice ?? '')
  const [error, setError] = useState('')
  const [saved, setSaved] = useState('')
  const [busy, setBusy] = useState(false)
  const requestId = useRef('')
  const saving = useRef(false)
  const searchBox = useRef<HTMLInputElement>(null)

  const fresh = () => { requestId.current = crypto.randomUUID(); setError('') }
  const words = search.toLowerCase().split(/\s+/).filter(Boolean)
  const found = words.length ? items.data?.filter(i => words.every(w => itemLabel(i).toLowerCase().includes(w))).slice(0, 8) : []

  function pick(i: Item) {
    fresh()
    setPickedId(i.itemId)
    setQty('1')
    setPrice(undefined)
    items.reload()
    setSaved('')
  }

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (saving.current || !picked) return
    saving.current = true
    setBusy(true)
    setError('')
    try {
      await api.recordSale({ requestId: requestId.current, itemId: picked.itemId, qty: Number(qty), price: Number(price), date: todayLocal() })
      setPickedId('')
      setSearch('')
      setSaved('Sale saved')
      items.reload()
      sales.reload()
      searchBox.current?.focus()
    } catch (err) {
      setError(message(err))
    } finally {
      saving.current = false
      setBusy(false)
    }
  }

  async function cancel(id: string, what: string) {
    if (!window.confirm(`Cancel the sale of ${what}? The pieces go back into stock.`)) return
    try {
      await api.cancelSale(id)
      items.reload()
      sales.reload()
    } catch (err) {
      setError(message(err))
    }
  }

  const nameOf = (id: string) => { const i = items.data?.find(x => x.itemId === id); return i ? itemLabel(i) : '' }

  return (
    <>
      <h1>Sell</h1>
      <Problem text={items.error || sales.error} />
      <label className="field search"><span>Search item</span>
        <input ref={searchBox} type="search" autoFocus value={search} onChange={e => { setSearch(e.target.value); setPickedId(''); setSaved('') }} />
      </label>
      {!picked && found && found.length > 0 && (
        <ul className="results">
          {found.map(i => (
            <li key={i.itemId}><button type="button" onClick={() => pick(i)}>
              <span>{itemLabel(i)}</span><span>{formatRupees(i.sellPrice)}, {i.inStock} in stock</span>
            </button></li>
          ))}
        </ul>
      )}
      {!picked && words.length > 0 && found?.length === 0 && <p>No item matches. Add it in Stock In first.</p>}
      {picked && (
        <form className="form" onSubmit={submit} noValidate={false}>
          <p className="picked wide">{itemLabel(picked)} <span>{picked.inStock} in stock</span></p>
          <Field label="Pieces" {...count} autoFocus value={qty} onChange={e => { fresh(); setQty(e.target.value) }} />
          <Field label="Price per piece" {...money} value={price} onChange={e => { fresh(); setPrice(e.target.value) }} />
          <p className="total wide">Total {formatRupees(Number(qty) * Number(price))}</p>
          <div className="wide"><Problem text={error} /><button className="primary" disabled={busy}>Save sale</button></div>
        </form>
      )}
      {!picked && <Problem text={error} />}
      <Saved text={saved} />
      <h2>Sold today</h2>
      {sales.data?.length === 0 && <p>No sales yet today.</p>}
      <ul className="lines">
        {sales.data?.slice().reverse().map(s => (
          <li key={s.id}>
            <span>{nameOf(s.itemId)}</span>
            <span>{s.qty} × {formatRupees(s.unitPrice)} = {formatRupees(s.qty * s.unitPrice)}</span>
            <button type="button" onClick={() => cancel(s.id, nameOf(s.itemId))}>Cancel sale</button>
          </li>
        ))}
      </ul>
    </>
  )
}

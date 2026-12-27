import { useContext, useEffect, useRef, useState, type FormEvent } from 'react'
import type { Bill, CatalogItem, Method } from '../api/types'
import BillView from '../components/BillView'
import Scanner from '../components/Scanner'
import { formatRupees, todayLocal } from '../lib/format'
import { methodName } from '../lib/share'
import { count, Field, itemLabel, message, money, Problem, ProfileContext, Saved, useApi, useLoad } from '../ui'

interface Line { itemId: string; qty: string; price?: string }
interface Draft { lines?: Line[]; method?: Method; received?: string; customerId?: string; newCustomer?: { name: string; phone: string }; requestId?: string; newId?: string; unsure?: boolean }

// The unfinished bill is kept while this tab is open, separately for each login.
function readDraft(key: string): Draft {
  try { return JSON.parse(sessionStorage.getItem(key) ?? '{}') } catch { return {} }
}

const lineKey = (name: string, qty: number, price: number) => `${name}|${qty}|${price}`

export default function Sell() {
  const api = useApi()
  const items = useLoad(() => api.catalog())
  const customers = useLoad(() => api.customers())
  const draftKey = `sell-draft:${useContext(ProfileContext)?.userId ?? ''}`
  const [draft] = useState(() => readDraft(draftKey))
  const [search, setSearch] = useState('')
  const [lines, setLines] = useState<Line[]>(draft.lines ?? [])
  const [method, setMethod] = useState<Method>(draft.method ?? 'cash')
  const [received, setReceived] = useState(draft.received ?? '')
  const [customerId, setCustomerId] = useState(draft.customerId ?? '')
  const [newCustomer, setNewCustomer] = useState(draft.newCustomer ?? { name: '', phone: '' })
  const [done, setDone] = useState<Bill>()
  const [saved, setSaved] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  // The request id stays until a bill is saved, so a lost reply can never make a second bill.
  const requestId = useRef(draft.requestId ?? crypto.randomUUID())
  const newId = useRef(draft.newId ?? crypto.randomUUID())
  const unsure = useRef(draft.unsure ?? false)
  const saving = useRef(false)
  const searchBox = useRef<HTMLInputElement>(null)

  const touch = () => { setError(''); setSaved('') }
  const keep = () => sessionStorage.setItem(draftKey, JSON.stringify({ lines, method, received, customerId, newCustomer, requestId: requestId.current, newId: newId.current, unsure: unsure.current }))
  useEffect(keep)
  const words = search.toLowerCase().split(/\s+/).filter(Boolean)
  const found = words.length ? (items.data ?? []).filter(i => words.every(w => `${itemLabel(i)} ${i.barcode}`.toLowerCase().includes(w))).slice(0, 8) : []
  const rows = lines.flatMap(l => {
    const item = items.data?.find(i => i.itemId === l.itemId)
    return item ? [{ ...l, item, price: l.price ?? String(item.sellPrice) }] : []
  })
  const total = Math.round(rows.reduce((sum, r) => sum + Number(r.qty) * Number(r.price), 0) * 100) / 100

  function add(item: CatalogItem) {
    touch()
    setDone(undefined)
    setLines(old => old.some(l => l.itemId === item.itemId)
      ? old.map(l => l.itemId === item.itemId ? { ...l, qty: String(Number(l.qty) + 1) } : l)
      : [...old, { itemId: item.itemId, qty: '1' }])
    setSearch('')
    items.reload()
    searchBox.current?.focus()
  }

  function scanned(code: string) {
    const item = items.data?.find(i => i.barcode && i.barcode === code.trim())
    if (item) return add(item)
    // Empty the box, or the next scan would be joined to this one.
    setSearch('')
    setError(`No item has barcode ${code.trim()}. Add it to the item in Stock In.`)
  }

  function enter() {
    const exact = items.data?.find(i => i.barcode && i.barcode === search.trim())
    if (exact) add(exact)
    // Digits are a barcode: never guess an item from part of one.
    else if (/^\d+$/.test(search.trim())) scanned(search)
    else if (found.length === 1) add(found[0])
  }

  const change = (itemId: string, patch: Partial<Line>) => { touch(); setLines(old => old.map(l => l.itemId === itemId ? { ...l, ...patch } : l)) }

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (saving.current) return
    const name = newCustomer.name.trim()
    if (method === 'credit' && !customerId && !name) return setError('Choose a customer, or type the new customer name')
    saving.current = true
    setBusy(true)
    setError('')
    try {
      let customer = customerId
      if (method === 'credit' && !customer) {
        await api.addCustomer({ id: newId.current, name, phone: newCustomer.phone.trim() })
        customer = newId.current
      }
      keep()
      const id = await api.createBill({
        requestId: requestId.current, method, date: todayLocal(),
        lines: rows.map(r => ({ itemId: r.itemId, qty: Number(r.qty), price: Number(r.price) })),
        ...(method === 'credit' && { customerId: customer }),
        ...(method === 'cash' && received && { received: Number(received) }),
      })
      if (unsure.current) {
        // An earlier try may have reached the shop's records: show what was really saved.
        const stored = await api.getBill(id)
        const sent = rows.map(r => lineKey(itemLabel(r.item), Number(r.qty), Number(r.price))).sort().join()
        unsure.current = false
        if (stored.method !== method || stored.lines.map(l => lineKey(l.name, l.qty, l.price)).sort().join() !== sent) {
          requestId.current = crypto.randomUUID()
          setDone(stored)
          setError(`The earlier try was already saved as bill ${stored.number}, shown below. Check it before saving this one as well.`)
          items.reload()
          return
        }
      }
      setLines([])
      setReceived('')
      setCustomerId('')
      setNewCustomer({ name: '', phone: '' })
      setMethod('cash')
      requestId.current = crypto.randomUUID()
      newId.current = crypto.randomUUID()
      setSaved('Bill saved')
      items.reload()
      customers.reload()
      // The bill is already saved; failing to show it must not look like a failed sale.
      await api.getBill(id).then(setDone, () => {})
      searchBox.current?.focus()
    } catch (err) {
      unsure.current = true
      keep()
      setError(message(err))
      items.reload()
    } finally {
      saving.current = false
      setBusy(false)
    }
  }

  return (
    <>
      <h1>Sell</h1>
      <Problem text={items.error} />
      <label className="field search"><span>Search or scan item</span>
        <input ref={searchBox} type="search" autoFocus value={search}
          onChange={e => { setSearch(e.target.value); setError('') }} onKeyDown={e => e.key === 'Enter' && enter()} />
      </label>
      <Scanner onCode={scanned} />
      {found.length > 0 && (
        <ul className="results">
          {found.map(i => (
            <li key={i.itemId}><button type="button" onClick={() => add(i)}>
              <span>{itemLabel(i)}</span><span>{formatRupees(i.sellPrice)}, {i.inStock} in stock</span>
            </button></li>
          ))}
        </ul>
      )}
      {words.length > 0 && items.data && found.length === 0 && <p>No item matches.</p>}
      {rows.length === 0 && <Problem text={error} />}
      {rows.length > 0 && (
        <form className="form" onSubmit={submit} onKeyDown={e => {
          if (e.key !== 'Enter' || !(e.target instanceof HTMLInputElement)) return
          e.preventDefault()
          searchBox.current?.focus()
        }}>
          <ul className="lines wide">
            {rows.map(r => (
              <li key={r.itemId} className="cart">
                <span><strong>{itemLabel(r.item)}</strong><br />{r.item.inStock} in stock</span>
                <Field label="Pieces" aria-label={`Pieces of ${itemLabel(r.item)}`} {...count} value={r.qty} onChange={e => change(r.itemId, { qty: e.target.value })} />
                <Field label="Price" aria-label={`Price of ${itemLabel(r.item)}`} {...money} value={r.price} onChange={e => change(r.itemId, { price: e.target.value })} />
                <button type="button" aria-label={`Remove ${itemLabel(r.item)}`} onClick={() => { touch(); setLines(old => old.filter(l => l.itemId !== r.itemId)) }}>Remove</button>
              </li>
            ))}
          </ul>
          <p className="total wide">Total {formatRupees(total)}</p>
          <fieldset className="methods wide"><legend>Paid by</legend>
            {(['cash', 'upi', 'credit'] as const).map(m => (
              <label key={m}><input type="radio" name="method" checked={method === m} onChange={() => { touch(); setMethod(m) }} />{methodName[m]}</label>
            ))}
          </fieldset>
          {method === 'cash' && <>
            <Field label="Cash received" {...money} required={false} value={received} onChange={e => { touch(); setReceived(e.target.value) }} />
            {Number(received) >= total && received && <p className="total">Change {formatRupees(Number(received) - total)}</p>}
          </>}
          {method === 'credit' && <>
            <label className="field"><span>Customer</span>
              <select value={customerId} onChange={e => { touch(); setCustomerId(e.target.value) }}>
                <option value="">New customer</option>
                {customers.data?.map(c => <option key={c.id} value={c.id}>{c.name}{c.phone && `, ${c.phone}`}</option>)}
              </select>
            </label>
            {!customerId && <>
              <Field label="New customer name" value={newCustomer.name} onChange={e => { touch(); newId.current = crypto.randomUUID(); setNewCustomer({ ...newCustomer, name: e.target.value }) }} />
              <Field label="Phone" type="tel" value={newCustomer.phone} onChange={e => { touch(); newId.current = crypto.randomUUID(); setNewCustomer({ ...newCustomer, phone: e.target.value }) }} />
            </>}
          </>}
          <div className="wide"><Problem text={error} /><button className="primary" disabled={busy}>Save bill</button></div>
        </form>
      )}
      <Saved text={saved} />
      {done && <BillView bill={done} />}
    </>
  )
}

import { useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import type { Item, Sale, StockEntry } from '../api/types'
import { formatRupees } from '../lib/format'
import { count, Field, itemLabel, message, money, Problem, Saved, useApi, useLoad } from '../ui'

type Editing = { kind: 'sale' | 'entry'; id: string; qty: string; cost: string; price: string; date: string }

function ItemForm({ item, onSaved }: { item: Item; onSaved: () => void }) {
  const api = useApi()
  // Only what the owner typed is kept and sent; everything else follows the latest record.
  const [edits, setEdits] = useState<Partial<Record<'category' | 'brand' | 'name' | 'barcode' | 'sellPrice' | 'lowStock', string>>>({})
  const form = { category: item.category, brand: item.brand, name: item.name, barcode: item.barcode, sellPrice: String(item.sellPrice), lowStock: String(item.lowStock), ...edits }
  const [error, setError] = useState('')
  const [saved, setSaved] = useState('')
  const bind = (key: keyof typeof form) => ({ value: form[key], onChange: (e: { target: { value: string } }) => { setSaved(''); setEdits({ ...edits, [key]: e.target.value }) } })

  async function submit(e: FormEvent) {
    e.preventDefault()
    setError('')
    try {
      const { sellPrice, lowStock, ...names } = edits
      await api.updateItem(item.itemId, { ...names, ...(sellPrice !== undefined && { sellPrice: Number(sellPrice) }), ...(lowStock !== undefined && { lowStock: Number(lowStock) }) })
      setEdits({})
      setSaved('Item saved')
      onSaved()
    } catch (err) {
      setError(message(err))
    }
  }

  return (
    <form className="form" onSubmit={submit}>
      <Field label="Category" required {...bind('category')} />
      <Field label="Brand" required {...bind('brand')} />
      <Field label="Item name" required {...bind('name')} />
      <Field label="Barcode (optional)" {...bind('barcode')} />
      <Field label="Selling price" {...money} {...bind('sellPrice')} />
      <Field label="Running low at" {...count} min={0} {...bind('lowStock')} />
      <div className="wide"><Problem text={error} /><button className="primary">Save item</button><Saved text={saved} /></div>
    </form>
  )
}

export default function ItemHistory() {
  const api = useApi()
  const { itemId = '' } = useParams()
  const items = useLoad(() => api.items(), [itemId])
  const history = useLoad(() => api.history(itemId), [itemId])
  const [editing, setEditing] = useState<Editing>()
  const [error, setError] = useState('')
  const [failed, setFailed] = useState('')
  const navigate = useNavigate()
  const item = items.data?.find(i => i.itemId === itemId)

  // The error is shown on the row whose button was pressed.
  async function run(action: () => Promise<void>, row = '') {
    setError('')
    setFailed(row)
    try {
      await action()
      setEditing(undefined)
      items.reload()
      history.reload()
    } catch (err) {
      setError(message(err))
    }
  }

  function save(e: FormEvent) {
    e.preventDefault()
    const x = editing!
    const change = { qty: Number(x.qty), date: x.date }
    run(() => x.kind === 'sale'
      ? api.updateSale(x.id, change.qty, Number(x.price))
      : api.updateStockEntry(x.id, { ...change, cost: Number(x.cost), sell: Number(x.price) }), x.id)
  }

  const bind = (key: 'qty' | 'cost' | 'price' | 'date') => ({ value: editing![key], onChange: (e: { target: { value: string } }) => setEditing({ ...editing!, [key]: e.target.value }) })

  const editor = (
    <form className="form" onSubmit={save}>
      {editing && <>
        <Field label="Pieces" {...count} {...bind('qty')} />
        {editing.kind === 'entry' && <Field label="Cost price per piece" {...money} {...bind('cost')} />}
        <Field label={editing.kind === 'sale' ? 'Price per piece' : 'Selling price per piece'} {...money} {...bind('price')} />
        {editing.kind === 'entry' && <Field label="Date" type="date" required {...bind('date')} />}
        <div className="wide"><button className="primary">Save change</button> <button type="button" onClick={() => setEditing(undefined)}>Close</button></div>
      </>}
    </form>
  )

  const line = (kind: Editing['kind'], row: StockEntry | Sale) => {
    const what = kind === 'sale' ? 'sale' : 'stock entry'
    const price = 'unitPrice' in row ? row.unitPrice : row.sellPrice
    const cost = 'costPrice' in row ? row.costPrice : 0
    return (
      <li key={row.id}>
        <span>{row.date}</span>
        <span>{row.qty} pieces, {'costPrice' in row ? `cost ${formatRupees(cost)}` : `sold at ${formatRupees(price)}`}</span>
        <button type="button" aria-label={`Edit ${what} of ${row.date}`} onClick={() => setEditing({ kind, id: row.id, qty: String(row.qty), cost: String(cost), price: String(price), date: row.date })}>Edit</button>
        <button type="button" aria-label={`Cancel ${kind === 'sale' ? 'bill' : what} of ${row.date}`} onClick={() => {
          const question = 'billId' in row ? `Cancel the whole bill that has this sale of ${row.date}?` : `Cancel this stock entry of ${row.qty} pieces from ${row.date}?`
          if (window.confirm(question)) run(() => 'billId' in row ? api.cancelBill(row.billId) : api.cancelStockEntry(row.id), row.id)
        }}>{kind === 'sale' ? 'Cancel bill' : 'Cancel'}</button>
        {failed === row.id && <Problem text={error} />}
        {editing?.id === row.id && editor}
      </li>
    )
  }

  return (
    <>
      <p><Link to="/inventory">Back to Inventory</Link></p>
      <h1>{item ? itemLabel(item) : 'Item'}</h1>
      <Problem text={(failed ? '' : error) || items.error || history.error} />
      {item && <ItemForm key={item.itemId} item={item} onSaved={items.reload} />}
      {item && item.inStock === 0 && (
        <p><button type="button" onClick={() => {
          if (window.confirm('Remove this item from the lists? Its old bills are kept.')) run(async () => { await api.removeItem(item.itemId); navigate('/inventory') })
        }}>Remove item</button></p>
      )}
      <h2>Stock received</h2>
      <ul className="lines">{history.data?.entries.map(r => line('entry', r))}</ul>
      <h2>Sales</h2>
      {history.data?.sales.length === 0 && <p>Nothing sold yet.</p>}
      <ul className="lines">{history.data?.sales.map(r => line('sale', r))}</ul>
    </>
  )
}

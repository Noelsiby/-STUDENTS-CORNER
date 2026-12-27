import { useState } from 'react'
import { Link } from 'react-router-dom'
import { formatRupees } from '../lib/format'
import type { CatalogItem, Item } from '../api/types'
import { Field, isLow, itemLabel, Problem, useApi, useIsAdmin, useLoad } from '../ui'

const adminColumns = ['Category', 'Brand', 'Item', 'Pieces bought', 'Cost price', 'Selling price', 'Pieces sold', 'Pieces in stock', 'Total income', 'Profit']
const staffColumns = ['Category', 'Brand', 'Item', 'Selling price', 'Pieces in stock']

export default function Inventory() {
  const api = useApi()
  const admin = useIsAdmin()
  const columns = admin ? adminColumns : staffColumns
  const items = useLoad<CatalogItem[]>(() => admin ? api.items() : api.catalog())
  const [search, setSearch] = useState('')
  const [category, setCategory] = useState('')
  const [brand, setBrand] = useState('')

  const rows = items.data?.filter(i =>
    (!category || i.category === category) && (!brand || i.brand === brand) &&
    `${itemLabel(i)} ${i.barcode}`.toLowerCase().includes(search.trim().toLowerCase()))

  const filter = (label: string, key: 'category' | 'brand', value: string, set: (v: string) => void) => (
    <label className="field"><span>{label}</span>
      <select value={value} onChange={e => set(e.target.value)}>
        <option value="">All</option>
        {[...new Set(items.data?.map(i => i[key]))].sort().map(v => <option key={v}>{v}</option>)}
      </select>
    </label>
  )

  return (
    <>
      <h1>Inventory</h1>
      <Problem text={items.error} />
      <div className="filters">
        <Field label="Search" type="search" value={search} onChange={e => setSearch(e.target.value)} />
        {filter('Category', 'category', category, setCategory)}
        {filter('Brand', 'brand', brand, setBrand)}
      </div>
      {items.data?.length === 0 && <p>No items yet.{admin && <> <Link to="/stock-in">Add your first stock</Link>.</>}</p>}
      {rows && rows.length > 0 && (
        <div className="scroll">
          <table className="ledger">
            <thead><tr>{columns.map(c => <th key={c} scope="col">{c}</th>)}</tr></thead>
            <tbody>
              {rows.map(i => {
                const low = isLow(i) && <span className="low">Running low</span>
                const x = i as Item
                const cells = admin
                  ? [i.category, i.brand, <><Link to={`/inventory/${i.itemId}`}>{i.name}</Link>{low}</>,
                    x.bought, formatRupees(x.avgCost), formatRupees(i.sellPrice), x.sold, i.inStock, formatRupees(x.totalIncome), formatRupees(x.profit)]
                  : [i.category, i.brand, <>{i.name}{low}</>, formatRupees(i.sellPrice), i.inStock]
                return <tr key={i.itemId}>{cells.map((v, n) => <td key={columns[n]} data-label={columns[n]} className={n > 2 ? 'num' : undefined}>{v}</td>)}</tr>
              })}
            </tbody>
          </table>
        </div>
      )}
    </>
  )
}

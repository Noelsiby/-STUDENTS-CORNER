import { useState } from 'react'
import { whatsappLink } from '../lib/share'
import { isLow, itemLabel, Problem, useApi, useLoad } from '../ui'

export default function Reorder() {
  const api = useApi()
  const items = useLoad(() => api.catalog())
  const [typed, setTyped] = useState<Record<string, string>>({})
  const low = items.data?.filter(isLow)
  const qty = (i: { itemId: string; lowStock: number; inStock: number }) => typed[i.itemId] ?? String(Math.max(i.lowStock * 2 - i.inStock, 1))
  const text = ['STUDENTS CORNER order', ...(low ?? []).filter(i => Number(qty(i)) > 0).map(i => `${itemLabel(i)}: ${qty(i)}`)].join('\n')

  return (
    <>
      <h1>Reorder</h1>
      <Problem text={items.error} />
      {low?.length === 0 && <p>Nothing is running low.</p>}
      <ul className="lines">
        {low?.map(i => (
          <li key={i.itemId}>
            <span><strong>{itemLabel(i)}</strong></span>
            <span>{i.inStock} left</span>
            <label className="field order"><span>Order</span>
              <input type="number" min="0" inputMode="numeric" aria-label={`Order ${itemLabel(i)}`} value={qty(i)} onChange={e => setTyped({ ...typed, [i.itemId]: e.target.value })} />
            </label>
          </li>
        ))}
      </ul>
      {low && low.length > 0 && <p><a className="button" href={whatsappLink('', text)} target="_blank" rel="noreferrer">Send on WhatsApp</a></p>}
    </>
  )
}

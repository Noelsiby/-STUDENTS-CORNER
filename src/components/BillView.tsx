import { useRef } from 'react'
import type { Bill } from '../api/types'
import { formatRupees } from '../lib/format'
import { billText, methodName, whatsappLink } from '../lib/share'

export default function BillView({ bill }: { bill: Bill }) {
  const receipt = useRef<HTMLDivElement>(null)

  // Print a copy that is alone on the page, so a long list behind it adds no blank paper.
  function print() {
    document.getElementById('print')?.remove()
    const copy = receipt.current!.cloneNode(true) as HTMLElement
    copy.id = 'print'
    document.body.append(copy)
    window.addEventListener('afterprint', () => copy.remove(), { once: true })
    window.print()
  }

  return (
    <div className="bill">
      <div className="receipt" ref={receipt}>
        <p className="shop">STUDENTS CORNER</p>
        <p><strong>Bill {bill.number}</strong>{bill.cancelled && ' (cancelled)'}<br />{bill.date}{bill.customer && <><br />{bill.customer}</>}</p>
        <ul>
          {bill.lines.map((l, i) => (
            <li key={i}><span>{l.name}</span><span>{l.qty} × {formatRupees(l.price)} = {formatRupees(l.qty * l.price)}</span></li>
          ))}
        </ul>
        <p className="total">Total {formatRupees(bill.total)}</p>
        <p>Paid by {methodName[bill.method]}
          {bill.received != null && bill.received >= bill.total && <>. Received {formatRupees(bill.received)}, change {formatRupees(bill.received - bill.total)}</>}</p>
      </div>
      <p className="actions">
        <button type="button" onClick={print}>Print bill</button>
        <a className="button" href={whatsappLink(bill.phone, billText(bill))} target="_blank" rel="noreferrer">Send on WhatsApp</a>
      </p>
    </div>
  )
}

import type { Bill } from '../api/types'
import { formatRupees } from './format'

export function whatsappLink(phone: string, text: string): string {
  const digits = phone.replace(/\D/g, '').replace(/^0+/, '')
  return `https://wa.me/${digits.length === 10 ? `91${digits}` : digits}?text=${encodeURIComponent(text)}`
}

export const methodName = { cash: 'Cash', upi: 'UPI', credit: 'Credit' } as const

export function billText(b: Bill): string {
  return ['STUDENTS CORNER', `Bill ${b.number}, ${b.date}`, b.customer,
    ...b.lines.map(l => `${l.name}: ${l.qty} x ${formatRupees(l.price)} = ${formatRupees(l.qty * l.price)}`),
    `Total ${formatRupees(b.total)}`, `Paid by ${methodName[b.method]}`, 'Thank you!'].filter(Boolean).join('\n')
}

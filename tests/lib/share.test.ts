import { expect, test } from 'vitest'
import { billText, whatsappLink } from '../../src/lib/share'
import { bill } from '../helpers'

test('whatsapp link adds the India code to a 10 digit number only', () => {
  expect(whatsappLink('98765 43210', 'a b')).toBe('https://wa.me/919876543210?text=a%20b')
  expect(whatsappLink('+91 98765-43210', 'x')).toBe('https://wa.me/919876543210?text=x')
  expect(whatsappLink('09876543210', 'x')).toBe('https://wa.me/919876543210?text=x')
  expect(whatsappLink('', 'x')).toBe('https://wa.me/?text=x')
})

test('bill text has number, lines and total', () => {
  const text = billText(bill())
  for (const part of ['STUDENTS CORNER', 'Bill 7', 'Pen, Cello, Blue', '2 x ₹15.00 = ₹30.00', 'Total ₹30.00']) expect(text).toContain(part)
})

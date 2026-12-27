import { expect, test } from 'vitest'
import { formatRupees, monthStart, todayLocal } from '../../src/lib/format'

test('shows rupees with Indian grouping', () => {
  expect(formatRupees(123456)).toBe('₹1,23,456.00')
  expect(formatRupees(-50.5)).toBe('-₹50.50')
})

test('uses the local date just after midnight', () => {
  expect(todayLocal(new Date(2027, 0, 1, 0, 30))).toBe('2027-01-01')
})

test('finds the first day of a month', () => {
  expect(monthStart('2027-02-28')).toBe('2027-02-01')
})

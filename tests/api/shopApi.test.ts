import { beforeEach, expect, test } from 'vitest'
import { createDemoApi } from '../../src/api/pgliteBackend'
import { friendlyError } from '../../src/api/supabaseBackend'
import type { ShopApi } from '../../src/api/types'

let api: ShopApi
beforeEach(() => { api = createDemoApi() })

const stock = () => ({ requestId: crypto.randomUUID(), category: 'Pen', brand: 'Cello', name: 'Blue', qty: 10, cost: 10, sell: 15, date: '2027-01-05', barcode: '890' })
const sale = (itemId: string, qty: number) => ({ requestId: crypto.randomUUID(), lines: [{ itemId, qty, price: 15 }], method: 'cash' as const, received: 100, date: '2027-01-10' })

test('stock in then a bill, with numbers as numbers', async () => {
  const id = await api.addStock(stock())
  const billId = await api.createBill(sale(id, 4))
  expect((await api.items())[0]).toMatchObject({ itemId: id, inStock: 6, sold: 4, totalIncome: 60, profit: 20, barcode: '890' })
  expect((await api.catalog())[0]).toMatchObject({ itemId: id, inStock: 6, sellPrice: 15 })
  expect(await api.getBill(billId)).toMatchObject({ number: 1, method: 'cash', received: 100, total: 60, lines: [{ qty: 4, price: 15 }] })
  expect((await api.billsOn('2027-01-10')).map(b => b.id)).toEqual([billId])
  expect((await api.history(id)).sales[0]).toMatchObject({ qty: 4, billId, date: '2027-01-10' })
})

test('the demo switches between admin and staff with real access rules', async () => {
  const today = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' })
  const id = await api.addStock(stock())
  expect((await api.profile())?.role).toBe('admin')
  await api.switchDemoRole!('staff')
  expect((await api.profile())?.role).toBe('staff')
  await api.createBill(sale(id, 1))
  expect(await api.items()).toEqual([])
  await expect(api.addStock(stock())).rejects.toThrow('Only the admin')
  await api.switchDemoRole!('admin')
  expect((await api.staffActivity(today)).find(r => r.bills === 1)?.name).toBe('Demo staff')
})

test('credit, payments and day summary', async () => {
  const id = await api.addStock(stock())
  const customer = { id: crypto.randomUUID(), name: 'Anu', phone: '98765 43210' }
  await api.addCustomer(customer)
  await api.createBill({ ...sale(id, 2), method: 'credit', customerId: customer.id })
  await api.addPayment({ id: crypto.randomUUID(), customerId: customer.id, amount: 10, method: 'upi', date: '2027-01-10' })
  expect((await api.customers())[0]).toMatchObject({ name: 'Anu', owed: 20 })
  expect((await api.customerHistory(customer.id)).payments[0]).toMatchObject({ amount: 10, method: 'upi' })
  expect(await api.daySummary('2027-01-10')).toEqual({ cash: 0, upi: 0, credit: 30, paidCash: 0, paidUpi: 10 })
})

test('plain words for database rules, and item names in the backup', async () => {
  const id = await api.addStock(stock())
  await api.addStock({ ...stock(), name: 'Red', barcode: '' })
  await expect(api.updateItem(id, { name: 'Red' })).rejects.toThrow('An item with this category, brand and name already exists')
  await api.createBill(sale(id, 1))
  const all = await api.exportAll()
  expect(all.sales[0]).toMatchObject({ item: 'Pen, Cello, Blue', qty: 1 })
  expect(all.stockEntries[0]).toMatchObject({ item: 'Pen, Cello, Blue' })
})

test('removing items and weekly sales', async () => {
  const id = await api.addStock(stock())
  await api.createBill(sale(id, 10))
  await api.removeItem(id)
  expect(await api.catalog()).toEqual([])
  expect(await api.items()).toEqual([])
  expect((await api.dailySales('2027-01-09', '2027-01-10')).map(d => d.total)).toEqual([0, 150])
})

test('network failures are explained', () => {
  expect(friendlyError('TypeError: Failed to fetch')).toBe('Could not reach the internet. Try again without changing anything. If you change it, check first that it was not already saved.')
  expect(friendlyError('Only 3 in stock')).toBe('Only 3 in stock')
})

test('the demo has no passwords to change', async () => {
  await expect(api.changePassword('a', 'b')).rejects.toThrow('demo has no passwords')
})

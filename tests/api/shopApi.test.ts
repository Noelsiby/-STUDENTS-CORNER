import { beforeEach, expect, test } from 'vitest'
import { createDemoApi } from '../../src/api/pgliteBackend'
import { friendlyError } from '../../src/api/supabaseBackend'
import type { ShopApi } from '../../src/api/types'

let api: ShopApi
beforeEach(async () => { api = createDemoApi() })

const stock = { requestId: crypto.randomUUID(), category: 'Pen', brand: 'Cello', name: 'Blue', qty: 10, cost: 10, sell: 15, date: '2027-01-05' }

test('stock in then sell updates the item, with numbers as numbers', async () => {
  const id = await api.addStock(stock)
  await api.recordSale({ requestId: crypto.randomUUID(), itemId: id, qty: 4, price: 15, date: '2027-01-10' })
  expect((await api.items())[0]).toMatchObject({ itemId: id, inStock: 6, sold: 4, totalIncome: 60, profit: 20, sellPrice: 15, avgCost: 10 })
  expect((await api.salesOn('2027-01-10'))[0]).toMatchObject({ date: '2027-01-10', qty: 4, unitPrice: 15 })
  expect(await api.salesOn('2027-01-11')).toEqual([])
  expect((await api.history(id)).entries[0]).toMatchObject({ date: '2027-01-05', costPrice: 10 })
})

test('database messages reach the screen unchanged', async () => {
  const id = await api.addStock(stock)
  await expect(api.recordSale({ requestId: crypto.randomUUID(), itemId: id, qty: 11, price: 15, date: '2027-01-10' })).rejects.toThrow('Only 10 in stock')
})

test('expenses save once, edit, cancel and feed the month report', async () => {
  const e = { id: crypto.randomUUID(), date: '2027-01-03', type: 'rent' as const, amount: 100, note: '' }
  await api.saveExpense(e)
  await api.saveExpense({ ...e, amount: 80 })
  expect((await api.expenses('2027-01-01')).map(x => x.amount)).toEqual([80])
  expect((await api.monthReport('2027-01-01')).finalProfit).toBe(-80)
  await api.cancelExpense(e.id)
  expect(await api.expenses('2027-01-01')).toEqual([])
})

test('item edits, backup export and backup time', async () => {
  const id = await api.addStock(stock)
  await api.updateItem(id, { category: 'Pens', brand: 'Cello', name: 'Blue gel', sellPrice: 18, lowStock: 2 })
  expect((await api.items())[0]).toMatchObject({ name: 'Blue gel', sellPrice: 18, lowStock: 2 })
  const all = await api.exportAll()
  expect([all.items.length, all.stockEntries.length, all.sales.length, all.expenses.length]).toEqual([1, 1, 0, 0])
  expect(await api.lastBackupAt()).toBeNull()
  await api.markBackup()
  expect(await api.lastBackupAt()).not.toBeNull()
})

test('network failures are explained', () => {
  expect(friendlyError('TypeError: Failed to fetch')).toBe('Could not reach the internet. Try again; it will not be saved twice.')
  expect(friendlyError('Only 3 in stock')).toBe('Only 3 in stock')
})

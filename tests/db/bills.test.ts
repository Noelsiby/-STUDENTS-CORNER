import { randomUUID } from 'node:crypto'
import { beforeEach, expect, test } from 'vitest'
import { PGlite } from '@electric-sql/pglite'
import { ADMIN, STAFF, addStock, bill, count, createTestDb, signIn, summary } from './helpers'

let db: PGlite
let pen: string
let book: string
beforeEach(async () => {
  db = await createTestDb()
  pen = await addStock(db, { qty: 5 })
  book = await addStock(db, { name: 'Book', qty: 2, cost: 30, sell: 40, barcode: '890' })
})
const q = async (sql: string, p: unknown[] = []) => (await db.query<Record<string, any>>(sql, p)).rows

test('a bill saves all its lines together, or none', async () => {
  await expect(bill(db, [{ item_id: pen, qty: 1, price: 15 }, { item_id: book, qty: 3, price: 40 }])).rejects.toThrow('Only 2 in stock')
  expect([await count(db, 'bills'), await count(db, 'sales')]).toEqual([0, 0])
  await bill(db, [{ item_id: pen, qty: 2, price: 15 }, { item_id: book, qty: 1, price: 40 }])
  expect([(await summary(db, pen)).inStock, (await summary(db, book)).inStock]).toEqual([3, 1])
})

test('two lines of one item cannot exceed stock together', async () => {
  await expect(bill(db, [{ item_id: pen, qty: 3, price: 15 }, { item_id: pen, qty: 3, price: 15 }])).rejects.toThrow('Only 5 in stock')
})

test('a bill sent twice is saved once, and an empty bill is refused', async () => {
  const req = randomUUID()
  const line = [{ item_id: pen, qty: 5, price: 15 }]
  expect(await bill(db, line, { req })).toBe(await bill(db, line, { req }))
  expect(await count(db, 'bills')).toBe(1)
  await expect(bill(db, [])).rejects.toThrow('at least one item')
  await expect(bill(db, [{ item_id: book, qty: 1, price: 40 }], { method: 'credit' })).rejects.toThrow()
})

test('day summary, staff activity and unpaid credit add up', async () => {
  const today = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' })
  await signIn(db, STAFF)
  const anu = randomUUID()
  await q('select add_customer($1,$2,$3)', [anu, 'Anu', ''])
  await bill(db, [{ item_id: pen, qty: 1, price: 12 }], { method: 'cash', received: 20 })
  await bill(db, [{ item_id: book, qty: 1, price: 40 }], { method: 'credit', customer: anu })
  await q('select add_payment($1,$2,10,$3,$4)', [randomUUID(), anu, 'cash', today])
  const [day] = await q('select * from day_summary($1)', [today])
  expect([day.cash, day.upi, day.credit, day.paid_cash].map(Number)).toEqual([12, 0, 40, 10])
  await signIn(db, ADMIN)
  const helper = (await q('select * from staff_activity($1)', [today])).find(r => r.name === 'Helper')!
  expect([helper.bills, helper.cash, helper.credit, helper.collected, helper.discounts].map(Number)).toEqual([2, 12, 40, 10, 1])
  expect(Number((await q('select unpaid_credit from month_report($1)', ['2027-01-01']))[0].unpaid_credit)).toBe(30)
  const [{ j }] = await q('select bills_on($1) as j', [today])
  expect(j[0]).toMatchObject({ method: 'credit', customer: 'Anu', by: 'Helper' })
})

test('items are removed only when empty, keep history, and return with new stock', async () => {
  await expect(q('select remove_item($1)', [book])).rejects.toThrow('still has stock')
  await bill(db, [{ item_id: book, qty: 2, price: 40 }])
  await q('select remove_item($1)', [book])
  expect((await q('select item_id from catalog()')).map(r => r.item_id)).toEqual([pen])
  expect(await count(db, 'sales')).toBe(1)
  await addStock(db, { name: 'Book', qty: 1, cost: 30, sell: 40 })
  expect(await q('select * from catalog()')).toHaveLength(2)
})

test('daily sales include days with nothing sold', async () => {
  await bill(db, [{ item_id: pen, qty: 1, price: 15 }], { date: '2027-01-10' })
  const r = await q(`select total from daily_sales('2027-01-09','2027-01-11')`)
  expect(r.map(x => Number(x.total))).toEqual([0, 15, 0])
})

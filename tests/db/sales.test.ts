import { randomUUID } from 'node:crypto'
import { beforeEach, expect, test } from 'vitest'
import { PGlite } from '@electric-sql/pglite'
import { addStock, count, createTestDb, sell, summary } from './helpers'

let db: PGlite
beforeEach(async () => { db = await createTestDb() })

test('average cost', async () => {
  const id = await addStock(db, { qty: 10, cost: 10, sell: 15 })
  await addStock(db, { qty: 10, cost: 20, sell: 25 })
  expect(await summary(db, id)).toMatchObject({ avgCost: 15, sellPrice: 25, inStock: 20 })
})

test('sale keeps its cost', async () => {
  const id = await addStock(db, { qty: 10, cost: 10 })
  const sale = await sell(db, id, 4)
  await addStock(db, { qty: 10, cost: 20 })
  const r = await db.query<{ unit_cost: string }>('select unit_cost from sales where id=$1', [sale])
  expect(Number(r.rows[0].unit_cost)).toBe(10)
  expect(await summary(db, id)).toMatchObject({ totalIncome: 60, profit: 20 })
})

test('oversell refused', async () => {
  const id = await addStock(db, { qty: 3 })
  await expect(sell(db, id, 4)).rejects.toThrow('Only 3 in stock')
  expect((await summary(db, id)).inStock).toBe(3)
})

test('same item ignores case and spaces', async () => {
  await addStock(db, { category: 'Pen', brand: 'Cello', name: 'Blue' })
  await addStock(db, { category: ' pen ', brand: 'CELLO', name: 'blue ' })
  expect(await count(db, 'items')).toBe(1)
})

test('repeat request is saved once', async () => {
  const req = randomUUID()
  const id = await addStock(db, { req })
  expect(await addStock(db, { req })).toBe(id)
  expect(await count(db, 'stock_entries')).toBe(1)
  const saleReq = randomUUID()
  const first = await sell(db, id, 10, 15, '2027-01-10', saleReq)
  expect(await sell(db, id, 10, 15, '2027-01-10', saleReq)).toBe(first)
  expect(await count(db, 'sales')).toBe(1)
})

test('bad values are rejected', async () => {
  for (const bad of [{ qty: 0 }, { qty: -1 }, { cost: -1 }, { sell: -1 }, { category: '  ' }, { brand: '' }, { name: ' ' }])
    await expect(addStock(db, bad)).rejects.toThrow()
  const id = await addStock(db)
  await expect(sell(db, id, 0)).rejects.toThrow()
  await expect(sell(db, id, 1, -1)).rejects.toThrow()
  expect(await count(db, 'items')).toBe(1)
})

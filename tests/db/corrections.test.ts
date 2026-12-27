import { beforeEach, expect, test } from 'vitest'
import { PGlite } from '@electric-sql/pglite'
import { addStock, createTestDb, sell, summary } from './helpers'

let db: PGlite
beforeEach(async () => { db = await createTestDb() })

const entries = async (item: string) =>
  (await db.query<{ id: string }>('select id from stock_entries where item_id=$1 order by seq', [item])).rows

test('correcting cost fixes sold profit', async () => {
  const id = await addStock(db, { qty: 10, cost: 500, sell: 60 })
  await sell(db, id, 2, 60)
  const [e] = await entries(id)
  await db.query('select update_stock_entry($1,10,50,60,$2)', [e.id, '2027-01-05'])
  expect((await summary(db, id)).profit).toBe(20)
})

test('cancel sale returns stock, and sale edits are checked against stock', async () => {
  const id = await addStock(db, { qty: 10 })
  const sale = await sell(db, id, 4)
  await expect(db.query('select update_sale($1,11,15,$2)', [sale, '2027-01-10'])).rejects.toThrow('Only 10 in stock')
  await db.query('select update_sale($1,10,15,$2)', [sale, '2027-01-10'])
  expect((await summary(db, id)).inStock).toBe(0)
  await db.query('select cancel_sale($1)', [sale])
  expect(await summary(db, id)).toMatchObject({ inStock: 10, sold: 0, totalIncome: 0 })
})

test('cancel stock entry that is already sold is refused', async () => {
  const id = await addStock(db, { qty: 5 })
  await sell(db, id, 3)
  const [e] = await entries(id)
  await expect(db.query('select cancel_stock_entry($1)', [e.id])).rejects.toThrow('Stock cannot go below zero')
  expect(await summary(db, id)).toMatchObject({ bought: 5, inStock: 2 })
})

test('cancelling the latest entry restores the earlier selling price', async () => {
  const id = await addStock(db, { sell: 15 })
  await addStock(db, { sell: 25 })
  const [, latest] = await entries(id)
  await db.query('select cancel_stock_entry($1)', [latest.id])
  expect((await summary(db, id)).sellPrice).toBe(15)
})

test('correcting pieces or cost keeps a price set on the item', async () => {
  const id = await addStock(db, { qty: 10, sell: 15 })
  await db.query('update items set sell_price = 18 where id = $1', [id])
  const [e] = await entries(id)
  await db.query('select update_stock_entry($1,12,10,15,$2)', [e.id, '2027-01-05'])
  expect((await summary(db, id)).sellPrice).toBe(18)
})

test('cancelling an entry keeps a price set on the item', async () => {
  const id = await addStock(db, { sell: 15 })
  await addStock(db, { sell: 25 })
  await db.query('update items set sell_price = 30 where id = $1', [id])
  const [, latest] = await entries(id)
  await db.query('select cancel_stock_entry($1)', [latest.id])
  expect((await summary(db, id)).sellPrice).toBe(30)
})

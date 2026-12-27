import { randomUUID } from 'node:crypto'
import { beforeEach, expect, test } from 'vitest'
import { PGlite } from '@electric-sql/pglite'
import { addStock, createTestDb, sell } from './helpers'

let db: PGlite
beforeEach(async () => { db = await createTestDb() })

test('not signed in: everything is refused', async () => {
  const id = await addStock(db)
  await db.exec('set role anon')
  for (const t of ['items', 'stock_entries', 'sales', 'expenses', 'shop_settings', 'item_summary'])
    await expect(db.query(`select * from ${t}`)).rejects.toThrow('permission denied')
  await expect(sell(db, id, 1)).rejects.toThrow('permission denied')
  await expect(addStock(db)).rejects.toThrow('permission denied')
  await expect(db.query('select * from month_report($1)', ['2027-01-01'])).rejects.toThrow('permission denied')
  await expect(db.query('select recalc_item($1)', [id])).rejects.toThrow('permission denied')
  await expect(db.query('select cancel_sale($1)', [randomUUID()])).rejects.toThrow('permission denied')
})

test('signed in: functions work, direct writes to stock and sales are refused', async () => {
  await db.exec('set role authenticated')
  const id = await addStock(db)
  await sell(db, id, 1)
  expect((await db.query('select * from item_summary')).rows).toHaveLength(1)
  await expect(db.query('update sales set unit_price = 0')).rejects.toThrow('permission denied')
  await expect(db.query('delete from sales')).rejects.toThrow('permission denied')
  await expect(db.query('update stock_entries set qty = 99')).rejects.toThrow('permission denied')
  await expect(db.query('update items set avg_cost = 0')).rejects.toThrow('permission denied')
  await expect(db.query(`insert into sales (request_id,item_id,qty,unit_price,sale_date) values ($1,$2,99,1,'2027-01-01')`, [randomUUID(), id])).rejects.toThrow('permission denied')
  await db.query('update items set low_stock = 2, sell_price = 20')
  await db.query(`insert into expenses (expense_date, type, amount) values ('2027-01-01','rent',1)`)
  await db.query('update shop_settings set last_backup_at = now()')
})
